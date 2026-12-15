import * as XLSX from 'xlsx';
import type {
  BharatDatewiseBookingRow,
  BharatPaymentSummary,
  BookingRecord,
  CustomerRecord,
} from '../types';
import { calculateNextBookingDate, getBookingCycleStatus } from './dateUtils';

export interface BharatDateGroup {
  bookingDate: string;
  items: BharatDatewiseBookingRow[];
  totalQty: number;
  paidQty: number;
  dueQty: number;
  totalAmount: number;
}

export function sanitizeCylinderQty(val: unknown): number {
  const parsed = typeof val === 'number' ? Math.round(val) : Number.parseInt(String(val ?? 1), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 50);
}

export function sanitizePaymentAmount(val: unknown): number {
  const parsed = typeof val === 'number' ? val : Number.parseFloat(String(val ?? 0));
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(Math.round(parsed * 100) / 100, 1_000_000);
}

/**
 * Builds the complete, deduplicated, date-wise Bharat Gas booking list.
 * - Uses every booking record from `bharat_bookings` with its exact original bookingDate & payment details.
 * - Also preserves older Bharat Gas customer records that have a `lastBookingDate` without a `bharat_bookings`
 *   document yet (marked `isLegacyFallback: true`), keyed strictly by `${customerId}_${bookingDate}` so
 *   double counting is mathematically impossible.
 */
export function buildBharatDatewiseBookings(
  customers: CustomerRecord[],
  bookings: BookingRecord[],
  todayKolkata: string
): BharatDatewiseBookingRow[] {
  const customerMap = new Map<string, CustomerRecord>();
  for (const c of customers) {
    customerMap.set(c.id, c);
  }

  const seenKeys = new Set<string>();
  const rawRows: Omit<BharatDatewiseBookingRow, 'serialNumber' | 'dateSerialNumber'>[] = [];

  // 1. All saved Bharat Gas booking records (source of truth)
  for (const b of bookings) {
    const dedupeKey = `${b.customerId}_${b.bookingDate}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const cust = customerMap.get(b.customerId) ?? null;
    const effectiveLastDate = cust ? cust.lastBookingDate : b.bookingDate;
    const effectiveNextDate = cust ? cust.nextBookingDate : b.nextBookingDate;

    rawRows.push({
      id: b.id,
      customerId: b.customerId,
      customerRecord: cust,
      isLegacyFallback: false,
      bookingDate: b.bookingDate,
      nextBookingDate: b.nextBookingDate || calculateNextBookingDate(b.bookingDate),
      customerName: cust ? cust.customerName : b.customerName,
      consumerNumber: cust ? cust.consumerNumber : b.consumerNumber,
      mobileNumber: cust ? cust.mobileNumber : b.mobileNumber,
      fullAddress: cust ? cust.fullAddress : b.fullAddress,
      bookingCycleStatus: getBookingCycleStatus(effectiveLastDate, effectiveNextDate, todayKolkata),
      willTakeGas: cust ? cust.willTakeGas : b.willTakeGas,
      homeDelivery: cust ? cust.homeDelivery : b.homeDelivery,
      gasDelivered: cust ? cust.gasDelivered : false,
      customerReceivedGas: cust ? cust.customerReceivedGas : false,
      notes: b.notes || '',
      cylinderQuantity: sanitizeCylinderQty(b.cylinderQuantity),
      paymentStatus: Boolean(b.paymentStatus),
      paymentAmount: sanitizePaymentAmount(b.paymentAmount),
      paymentDate: typeof b.paymentDate === 'string' ? b.paymentDate : '',
      createdAtMillis: b.createdAt?.toMillis?.() ?? 0,
    });
  }

  // 2. Older Bharat Gas customer records with a lastBookingDate not yet mirrored in bharat_bookings
  for (const c of customers) {
    if (!c.lastBookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(c.lastBookingDate)) continue;
    const dedupeKey = `${c.id}_${c.lastBookingDate}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    rawRows.push({
      id: dedupeKey,
      customerId: c.id,
      customerRecord: c,
      isLegacyFallback: true,
      bookingDate: c.lastBookingDate,
      nextBookingDate: c.nextBookingDate || calculateNextBookingDate(c.lastBookingDate),
      customerName: c.customerName,
      consumerNumber: c.consumerNumber,
      mobileNumber: c.mobileNumber,
      fullAddress: c.fullAddress,
      bookingCycleStatus: getBookingCycleStatus(c.lastBookingDate, c.nextBookingDate, todayKolkata),
      willTakeGas: c.willTakeGas,
      homeDelivery: c.homeDelivery,
      gasDelivered: c.gasDelivered,
      customerReceivedGas: c.customerReceivedGas,
      notes: '',
      cylinderQuantity: 1,
      paymentStatus: false,
      paymentAmount: 0,
      paymentDate: '',
      createdAtMillis: c.createdAt?.toMillis?.() ?? 0,
    });
  }

  // 3. Sort strictly date-wise (newest booking date first), keeping same-date bookings grouped together
  //    in stable chronological/name order so serial numbers remain consistent.
  rawRows.sort((a, b) => {
    if (b.bookingDate !== a.bookingDate) {
      return b.bookingDate.localeCompare(a.bookingDate);
    }
    if (a.createdAtMillis !== b.createdAtMillis && a.createdAtMillis > 0 && b.createdAtMillis > 0) {
      return a.createdAtMillis - b.createdAtMillis;
    }
    const nameCmp = a.customerName.localeCompare(b.customerName);
    if (nameCmp !== 0) return nameCmp;
    return a.consumerNumber.localeCompare(b.consumerNumber);
  });

  // 4. Assign continuous serial numbers and within-date serial numbers
  const dateCounters = new Map<string, number>();
  return rawRows.map((row, idx) => {
    const nextDateSerial = (dateCounters.get(row.bookingDate) ?? 0) + 1;
    dateCounters.set(row.bookingDate, nextDateSerial);
    return {
      ...row,
      serialNumber: idx + 1,
      dateSerialNumber: nextDateSerial,
    };
  });
}

/**
 * Calculates Bharat Gas Live Summary payment quantities strictly from actual booked cylinder quantities.
 * Guarantees Payment Done Qty + Payment Due Qty === Total Booked Qty with zero double counting.
 */
export function calculateBharatPaymentSummary(
  rows: BharatDatewiseBookingRow[]
): BharatPaymentSummary {
  let totalBookedQuantity = 0;
  let paymentDoneQuantity = 0;
  let paymentDueQuantity = 0;
  let totalPaymentAmount = 0;

  for (const row of rows) {
    const qty = sanitizeCylinderQty(row.cylinderQuantity);
    totalBookedQuantity += qty;
    if (row.paymentStatus) {
      paymentDoneQuantity += qty;
      totalPaymentAmount += sanitizePaymentAmount(row.paymentAmount);
    } else {
      paymentDueQuantity += qty;
    }
  }

  return {
    totalBookedQuantity,
    paymentDoneQuantity,
    paymentDueQuantity,
    totalPaymentAmount: Math.round(totalPaymentAmount * 100) / 100,
  };
}

/**
 * Groups sorted date-wise Bharat Gas booking rows by bookingDate while preserving same-date ordering.
 */
export function groupBharatBookingsByDate(
  rows: BharatDatewiseBookingRow[]
): BharatDateGroup[] {
  const groupMap = new Map<string, BharatDateGroup>();

  for (const row of rows) {
    let group = groupMap.get(row.bookingDate);
    if (!group) {
      group = {
        bookingDate: row.bookingDate,
        items: [],
        totalQty: 0,
        paidQty: 0,
        dueQty: 0,
        totalAmount: 0,
      };
      groupMap.set(row.bookingDate, group);
    }
    group.items.push(row);
    group.totalQty += row.cylinderQuantity;
    if (row.paymentStatus) {
      group.paidQty += row.cylinderQuantity;
      group.totalAmount = Math.round((group.totalAmount + row.paymentAmount) * 100) / 100;
    } else {
      group.dueQty += row.cylinderQuantity;
    }
  }

  return Array.from(groupMap.values());
}

/**
 * Formats INR currency amount cleanly for display.
 */
export function formatInrAmount(amount: number): string {
  const safe = sanitizePaymentAmount(amount);
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Exports the COMPLETE Bharat Gas date-wise booking list as a standard `.xlsx` workbook
 * compatible with both Microsoft Excel and Google Sheets.
 * Pure read-only export — never modifies or deletes any Firestore records.
 */
export function exportBharatBookingsToExcel(
  customers: CustomerRecord[],
  bookings: BookingRecord[],
  todayKolkata: string
): { exportedCount: number; filename: string } {
  const allRows = buildBharatDatewiseBookings(customers, bookings, todayKolkata);
  const summary = calculateBharatPaymentSummary(allRows);
  const dateGroups = groupBharatBookingsByDate(allRows);

  const workbook = XLSX.utils.book_new();

  // Sheet 1: Complete Date-wise Bharat Gas Customer Booking & Payment List
  const bookingHeaders = [
    'Sl. No.',
    'Date Sl. No.',
    'Booking Date',
    'Next Booking Date (+25 Days)',
    'Customer Name',
    'Consumer Number',
    'Mobile Number',
    'Full Address',
    'Cylinder Quantity',
    'Booking Status',
    'Customer Will Take Gas',
    'Home Delivery',
    'Gas Delivered',
    'Customer Received Gas',
    'Payment Status',
    'Payment Amount (₹)',
    'Payment Date',
    'Notes',
  ];

  const bookingData: (string | number)[][] = [
    bookingHeaders,
    ...allRows.map((r) => [
      r.serialNumber,
      r.dateSerialNumber,
      r.bookingDate,
      r.nextBookingDate,
      r.customerName,
      r.consumerNumber,
      r.mobileNumber || '',
      r.fullAddress || '',
      r.cylinderQuantity,
      r.bookingCycleStatus === 'READY_TO_BOOK' ? 'READY TO BOOK' : 'ALREADY BOOKED',
      r.willTakeGas ? 'Yes' : 'No',
      r.homeDelivery ? 'Yes' : 'No',
      r.gasDelivered ? 'Yes' : 'No',
      r.customerReceivedGas ? 'Yes' : 'No',
      r.paymentStatus ? 'Yes' : 'No',
      r.paymentAmount,
      r.paymentDate || '',
      r.notes || '',
    ]),
  ];

  const bookingsSheet = XLSX.utils.aoa_to_sheet(bookingData);
  bookingsSheet['!cols'] = [
    { wch: 8 },  // Sl. No.
    { wch: 11 }, // Date Sl. No.
    { wch: 14 }, // Booking Date
    { wch: 24 }, // Next Booking Date
    { wch: 24 }, // Customer Name
    { wch: 18 }, // Consumer Number
    { wch: 16 }, // Mobile Number
    { wch: 34 }, // Full Address
    { wch: 16 }, // Cylinder Quantity
    { wch: 16 }, // Booking Status
    { wch: 20 }, // Customer Will Take Gas
    { wch: 14 }, // Home Delivery
    { wch: 14 }, // Gas Delivered
    { wch: 20 }, // Customer Received Gas
    { wch: 15 }, // Payment Status
    { wch: 18 }, // Payment Amount (₹)
    { wch: 14 }, // Payment Date
    { wch: 26 }, // Notes
  ];
  XLSX.utils.book_append_sheet(workbook, bookingsSheet, 'Bharat Gas Bookings');

  // Sheet 2: Live Summary & Date-wise Payment Breakdown
  const summaryData: (string | number)[][] = [
    ['HIRAK BHARAT GAS STORE — LIVE PAYMENT SUMMARY'],
    ['Export Date (Asia/Kolkata)', todayKolkata],
    [],
    ['Metric', 'Value'],
    ['Total Customers', customers.length],
    ['Total Booking Records', allRows.length],
    ['Total Booked Quantity (Cylinders)', summary.totalBookedQuantity],
    ['Payment Done Quantity (Cylinders)', summary.paymentDoneQuantity],
    ['Payment Due Quantity (Cylinders)', summary.paymentDueQuantity],
    ['Total Payment Collected (₹)', summary.totalPaymentAmount],
    [],
    ['DATE-WISE BREAKDOWN'],
    [
      'Booking Date',
      'Booking Entries',
      'Total Booked Qty',
      'Payment Done Qty',
      'Payment Due Qty',
      'Amount Collected (₹)',
    ],
    ...dateGroups.map((g) => [
      g.bookingDate,
      g.items.length,
      g.totalQty,
      g.paidQty,
      g.dueQty,
      g.totalAmount,
    ]),
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
  summarySheet['!cols'] = [
    { wch: 34 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Payment Summary');

  // Sheet 3 (Optional): Bharat Gas Customers without any booking yet (ensures complete record export)
  const bookedCustomerIds = new Set(allRows.map((r) => r.customerId));
  const unbookedCustomers = customers.filter((c) => !bookedCustomerIds.has(c.id));
  if (unbookedCustomers.length > 0) {
    const unbookedData: (string | number)[][] = [
      [
        'Sl. No.',
        'Customer Name',
        'Consumer Number',
        'Mobile Number',
        'Full Address',
        'Booking Status',
        'Customer Will Take Gas',
        'Home Delivery',
        'Gas Delivered',
        'Customer Received Gas',
      ],
      ...unbookedCustomers.map((c, idx) => [
        idx + 1,
        c.customerName,
        c.consumerNumber,
        c.mobileNumber || '',
        c.fullAddress || '',
        'READY TO BOOK',
        c.willTakeGas ? 'Yes' : 'No',
        c.homeDelivery ? 'Yes' : 'No',
        c.gasDelivered ? 'Yes' : 'No',
        c.customerReceivedGas ? 'Yes' : 'No',
      ]),
    ];
    const unbookedSheet = XLSX.utils.aoa_to_sheet(unbookedData);
    unbookedSheet['!cols'] = [
      { wch: 8 },
      { wch: 24 },
      { wch: 18 },
      { wch: 16 },
      { wch: 34 },
      { wch: 16 },
      { wch: 20 },
      { wch: 14 },
      { wch: 14 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, unbookedSheet, 'Unbooked Customers');
  }

  const filename = `hirak-bharat-gas-bookings-${todayKolkata}.xlsx`;
  XLSX.writeFile(workbook, filename, { bookType: 'xlsx' });

  return { exportedCount: allRows.length, filename };
}
