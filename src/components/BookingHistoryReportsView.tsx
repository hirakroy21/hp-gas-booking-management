import React, { useMemo, useState, useEffect } from 'react';
import {
  Download,
  Printer,
  Search,
  Calendar,
  FileSpreadsheet,
  IndianRupee,
} from 'lucide-react';
import {
  BRAND_CONFIGS,
  type BharatDatewiseBookingRow,
  type BookingRecord,
  type CustomerRecord,
  type GasBrand,
  type LanguageMode,
} from '../types';
import { t, tSplit } from '../lib/i18n';
import {
  formatDisplayDate,
  getBookingCycleStatus,
  getKolkataYesterday,
  getMonthPrefix,
} from '../lib/dateUtils';
import {
  formatInrAmount,
  sanitizeCylinderQty,
  sanitizePaymentAmount,
} from '../lib/bharatBookingUtils';

type ReportPreset = 'today' | 'yesterday' | 'monthly' | 'custom' | 'customer' | 'all';

interface BookingHistoryReportsViewProps {
  brand: GasBrand;
  mode: 'booking-history' | 'reports';
  lang: LanguageMode;
  todayKolkata: string;
  bookings: BookingRecord[];
  customers: CustomerRecord[];
  loading: boolean;
  preselectedCustomerId?: string | null;
  onClearPreselectedCustomer?: () => void;
  // Bharat Gas only optional handlers
  bharatDatewiseRows?: BharatDatewiseBookingRow[];
  onEditBharatPayment?: (row: BharatDatewiseBookingRow) => void;
  onExportBharatExcel?: () => void;
}

function escapeCsvCell(value: string | boolean): string {
  const str = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | boolean)[][]): void {
  const bom = '\uFEFF'; // UTF-8 BOM so Bengali renders cleanly in Excel
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([bom + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BookingHistoryReportsView: React.FC<BookingHistoryReportsViewProps> = ({
  brand,
  mode,
  lang,
  todayKolkata,
  bookings,
  customers,
  loading,
  preselectedCustomerId,
  onClearPreselectedCustomer,
  bharatDatewiseRows,
  onEditBharatPayment,
  onExportBharatExcel,
}) => {
  const brandConfig = BRAND_CONFIGS[brand];
  const isBharat = brand === 'bharat';
  const yesterdayKolkata = getKolkataYesterday(todayKolkata);
  const currentMonth = getMonthPrefix(todayKolkata);

  const [preset, setPreset] = useState<ReportPreset>(
    preselectedCustomerId ? 'customer' : mode === 'reports' ? 'today' : 'all'
  );
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [fromDate, setFromDate] = useState(yesterdayKolkata);
  const [toDate, setToDate] = useState(todayKolkata);
  const [selectedCustomerId, setSelectedCustomerId] = useState(preselectedCustomerId || '');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (preselectedCustomerId) {
      setPreset('customer');
      setSelectedCustomerId(preselectedCustomerId);
    }
  }, [preselectedCustomerId]);

  const filteredBookings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return bookings.filter((b) => {
      if (q) {
        const hit =
          b.customerName.toLowerCase().includes(q) ||
          b.consumerNumber.toLowerCase().includes(q) ||
          b.mobileNumber.toLowerCase().includes(q) ||
          b.bookingDate.includes(q);
        if (!hit) return false;
      }

      switch (preset) {
        case 'today':
          return b.bookingDate === todayKolkata;
        case 'yesterday':
          return b.bookingDate === yesterdayKolkata;
        case 'monthly':
          return b.bookingDate.startsWith(selectedMonth);
        case 'custom': {
          if (fromDate && b.bookingDate < fromDate) return false;
          if (toDate && b.bookingDate > toDate) return false;
          return true;
        }
        case 'customer':
          return selectedCustomerId ? b.customerId === selectedCustomerId : true;
        case 'all':
        default:
          return true;
      }
    });
  }, [
    bookings,
    searchTerm,
    preset,
    todayKolkata,
    yesterdayKolkata,
    selectedMonth,
    fromDate,
    toDate,
    selectedCustomerId,
  ]);

  const bharatRowMap = useMemo(() => {
    const map = new Map<string, BharatDatewiseBookingRow>();
    if (bharatDatewiseRows) {
      for (const r of bharatDatewiseRows) {
        map.set(r.id, r);
      }
    }
    return map;
  }, [bharatDatewiseRows]);

  const summary = useMemo(() => {
    const uniqueCustomers = new Set(filteredBookings.map((b) => b.customerId)).size;
    const willTakeYes = filteredBookings.filter((b) => b.willTakeGas).length;
    const homeDeliveryCount = filteredBookings.filter((b) => b.homeDelivery).length;
    let totalCylinders = 0;
    let paidCylinders = 0;
    let dueCylinders = 0;
    let totalPaidAmount = 0;

    for (const b of filteredBookings) {
      const qty = sanitizeCylinderQty(b.cylinderQuantity);
      totalCylinders += qty;
      if (b.paymentStatus) {
        paidCylinders += qty;
        totalPaidAmount += sanitizePaymentAmount(b.paymentAmount);
      } else {
        dueCylinders += qty;
      }
    }

    return {
      totalBookings: filteredBookings.length,
      uniqueCustomers,
      willTakeYes,
      homeDeliveryCount,
      totalCylinders,
      paidCylinders,
      dueCylinders,
      totalPaidAmount: Math.round(totalPaidAmount * 100) / 100,
    };
  }, [filteredBookings]);

  const handleExportBookingsCsv = () => {
    const headers = [
      'Booking Date',
      'Next Booking Date (+25d)',
      'Customer Name',
      'Consumer Number',
      'Mobile Number',
      'Address',
      'Will Take Gas',
      'Home Delivery',
      'Notes',
    ];
    const rows = filteredBookings.map((b) => [
      b.bookingDate,
      b.nextBookingDate,
      b.customerName,
      b.consumerNumber,
      b.mobileNumber,
      b.fullAddress,
      b.willTakeGas,
      b.homeDelivery,
      b.notes,
    ]);
    downloadCsvFile(`${brandConfig.filePrefix}-bookings-${preset}-${todayKolkata}.csv`, headers, rows);
  };

  const handleExportCustomersCsv = () => {
    const headers = [
      'Customer Name',
      'Consumer Number',
      'Mobile Number',
      'Full Address',
      'Last Booking Date',
      'Next Booking Date',
      'Booking Status',
      'Customer Will Take Gas',
      'Home Delivery',
      'Gas Delivered',
      'Customer Received Gas',
    ];
    const rows = customers.map((c) => {
      const status = getBookingCycleStatus(c.lastBookingDate, c.nextBookingDate, todayKolkata);
      return [
        c.customerName,
        c.consumerNumber,
        c.mobileNumber,
        c.fullAddress,
        c.lastBookingDate,
        c.nextBookingDate,
        status === 'READY_TO_BOOK' ? 'READY TO BOOK' : 'ALREADY BOOKED',
        c.willTakeGas,
        c.homeDelivery,
        c.gasDelivered,
        c.customerReceivedGas,
      ];
    });
    downloadCsvFile(`${brandConfig.filePrefix}-customers-${todayKolkata}.csv`, headers, rows);
  };

  const presetTabs: { id: ReportPreset; label: string }[] = [
    { id: 'today', label: tSplit('todaysBookings', lang).primary },
    { id: 'yesterday', label: tSplit('yesterdaysBookings', lang).primary },
    { id: 'monthly', label: tSplit('monthlyBookings', lang).primary },
    { id: 'custom', label: tSplit('customDateRange', lang).primary },
    { id: 'customer', label: tSplit('customerBookingHistory', lang).primary },
    { id: 'all', label: tSplit('allBookings', lang).primary },
  ];

  const activeCustomerObj = customers.find((c) => c.id === selectedCustomerId);

  return (
    <div className="space-y-5 print-full-width">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'reports' ? t('navReports', lang) : t('navBookingHistory', lang)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {lang === 'bn'
              ? 'প্রতিটি বুকিং আলাদাভাবে সংরক্ষিত। তারিখ বা গ্রাহক অনুযায়ী দেখুন, এক্সেল/সিএসভি ডাউনলোড বা প্রিন্ট করুন।'
              : 'Every gas booking is permanently saved. Filter by date or customer, export Excel/CSV, or print reports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
          {isBharat && onExportBharatExcel && (
            <button
              type="button"
              onClick={onExportBharatExcel}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{tSplit('downloadExcel', lang).primary}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportBookingsCsv}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#003B73] hover:bg-[#002d59] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{tSplit('exportCsv', lang).primary}</span>
          </button>
          {mode === 'reports' && (
            <button
              type="button"
              onClick={handleExportCustomersCsv}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>{lang === 'bn' ? 'গ্রাহক তালিকা CSV' : 'Customers CSV'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{tSplit('printReport', lang).primary}</span>
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {presetTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPreset(tab.id);
                if (tab.id !== 'customer' && onClearPreselectedCustomer) {
                  onClearPreselectedCustomer();
                }
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                preset === tab.id
                  ? 'bg-[#003B73] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('searchPlaceholder', lang)}
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 bg-slate-50/60 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          {preset === 'monthly' && (
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900"
              />
            </div>
          )}

          {preset === 'custom' && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {tSplit('fromDate', lang).primary}:
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {tSplit('toDate', lang).primary}:
                </span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900"
                />
              </div>
            </>
          )}

          {preset === 'customer' && (
            <div className="md:col-span-2">
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
              >
                <option value="">
                  {lang === 'bn' ? '— সকল গ্রাহক নির্বাচন করুন —' : '— Select Customer (All) —'}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.customerName} (#{c.consumerNumber}) {c.mobileNumber ? `· ${c.mobileNumber}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b border-slate-300 pb-3 mb-3">
        <h2 className="text-lg font-bold">{brandConfig.storeTitle} — Report</h2>
        <p className="text-xs text-slate-600">
          Filter: {preset.toUpperCase()}
          {preset === 'monthly' ? ` (${selectedMonth})` : ''}
          {preset === 'custom' ? ` (${fromDate} to ${toDate})` : ''}
          {preset === 'customer' && activeCustomerObj
            ? ` (${activeCustomerObj.customerName} #${activeCustomerObj.consumerNumber})`
            : ''}
          {' · '}Generated on {todayKolkata} (Asia/Kolkata)
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-600">
            {lang === 'bn' ? 'মোট বুকিং' : 'Total Bookings'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {summary.totalBookings}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-600">
            {lang === 'bn' ? 'মোট গ্রাহক সংখ্যা' : 'Unique Customers'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#003B73] mt-1">
            {summary.uniqueCustomers}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-600">
            {tSplit('statWillTakeYes', lang).primary}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {summary.willTakeYes}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-600">
            {tSplit('homeDelivery', lang).primary}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-sky-700 mt-1">
            {summary.homeDeliveryCount}
          </p>
        </div>
      </div>

      {/* Bharat Gas Only: Filtered Payment Quantity Summary */}
      {isBharat && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-slate-700">
              {tSplit('statTotalBookedQty', lang).primary}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#003B73] mt-1">
              {summary.totalCylinders}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">
                {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
              </span>
            </p>
          </div>
          <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-slate-700">
              {tSplit('statPaymentDoneQty', lang).primary}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
              {summary.paidCylinders}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">
                ({formatInrAmount(summary.totalPaidAmount)})
              </span>
            </p>
          </div>
          <div className="bg-rose-50/75 border border-rose-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-slate-700">
              {tSplit('statPaymentDueQty', lang).primary}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-rose-800 mt-1">
              {summary.dueCylinders}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">
                {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Bookings Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            {lang === 'bn'
              ? 'নির্বাচিত সময়সীমায় কোনো বুকিং রেকর্ড পাওয়া যায়নি।'
              : 'No booking records found for the selected filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">#</th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {lang === 'bn' ? 'বুকিং তারিখ' : 'Booking Date'}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('nextBookingDate', lang).primary}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('customerName', lang).primary}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('consumerNumber', lang).primary}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('mobileNumber', lang).primary}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('willTakeGas', lang).primary}
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    {tSplit('homeDelivery', lang).primary}
                  </th>
                  {isBharat && (
                    <>
                      <th className="py-3 px-3 whitespace-nowrap text-center">Qty</th>
                      <th className="py-3 px-3 whitespace-nowrap">
                        {tSplit('paymentStatus', lang).primary}
                      </th>
                      <th className="py-3 px-3 whitespace-nowrap">
                        {tSplit('paymentAmount', lang).primary}
                      </th>
                      <th className="py-3 px-3 whitespace-nowrap">
                        {tSplit('paymentDate', lang).primary}
                      </th>
                    </>
                  )}
                  <th className="py-3 px-4">{tSplit('bookingNotes', lang).primary}</th>
                  {isBharat && onEditBharatPayment && (
                    <th className="py-3 px-4 text-right whitespace-nowrap no-print">
                      {tSplit('actions', lang).primary}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredBookings.map((booking, index) => {
                  const rowObj = isBharat ? bharatRowMap.get(booking.id) : undefined;
                  const qty = sanitizeCylinderQty(booking.cylinderQuantity);
                  const isPaid = Boolean(booking.paymentStatus);
                  const paidAmt = sanitizePaymentAmount(booking.paymentAmount);
                  const payDate = booking.paymentDate || '';

                  return (
                    <tr key={booking.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">
                        {index + 1}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {formatDisplayDate(booking.bookingDate, lang === 'bn' ? 'bn' : 'en')}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {formatDisplayDate(booking.nextBookingDate, lang === 'bn' ? 'bn' : 'en')}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {booking.customerName}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {booking.consumerNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {booking.mobileNumber || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                        <span className={booking.willTakeGas ? 'text-emerald-700' : 'text-slate-600'}>
                          {booking.willTakeGas ? t('yes', lang) : t('no', lang)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                        <span className={booking.homeDelivery ? 'text-sky-700' : 'text-slate-600'}>
                          {booking.homeDelivery ? t('yes', lang) : t('no', lang)}
                        </span>
                      </td>
                      {isBharat && (
                        <>
                          <td className="py-3 px-3 font-mono text-xs font-bold text-slate-900 text-center whitespace-nowrap">
                            {qty}
                          </td>
                          <td className="py-3 px-3 text-xs font-bold whitespace-nowrap">
                            <span className={isPaid ? 'text-emerald-700' : 'text-rose-700'}>
                              {isPaid ? t('yes', lang) : t('no', lang)}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                            {formatInrAmount(paidAmt)}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {payDate
                              ? formatDisplayDate(payDate, lang === 'bn' ? 'bn' : 'en')
                              : '—'}
                          </td>
                        </>
                      )}
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                        {booking.notes || '—'}
                      </td>
                      {isBharat && onEditBharatPayment && (
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          {rowObj && (
                            <button
                              type="button"
                              onClick={() => onEditBharatPayment(rowObj)}
                              className="min-h-[34px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <IndianRupee className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'পেমেন্ট' : 'Payment'}</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
