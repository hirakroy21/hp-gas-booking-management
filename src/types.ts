import type { Timestamp } from 'firebase/firestore';

export type LanguageMode = 'both' | 'bn' | 'en';

export type GasBrand = 'hp' | 'bharat';

export type ShopId = 'hp_gas_main' | 'bharat_gas_main';

export interface BrandConfig {
  id: GasBrand;
  shopId: ShopId;
  storeTitle: string;
  brandNameEn: string;
  brandNameBn: string;
  sidebarTitleEn: string;
  sidebarTitleBn: string;
  filePrefix: string;
  customersCollection: 'customers' | 'bharat_customers';
  consumerIndexCollection: 'consumer_index' | 'bharat_consumer_index';
  bookingsCollection: 'bookings' | 'bharat_bookings';
}

export const BRAND_CONFIGS: Record<GasBrand, BrandConfig> = {
  hp: {
    id: 'hp',
    shopId: 'hp_gas_main',
    storeTitle: 'HIRAK HP GAS STORE',
    brandNameEn: 'HP Gas',
    brandNameBn: 'এইচপি গ্যাস',
    sidebarTitleEn: 'HP Gas Booking',
    sidebarTitleBn: 'এইচপি গ্যাস শপ',
    filePrefix: 'hp-gas',
    customersCollection: 'customers',
    consumerIndexCollection: 'consumer_index',
    bookingsCollection: 'bookings',
  },
  bharat: {
    id: 'bharat',
    shopId: 'bharat_gas_main',
    storeTitle: 'HIRAK BHARAT GAS STORE',
    brandNameEn: 'Bharat Gas',
    brandNameBn: 'ভারত গ্যাস',
    sidebarTitleEn: 'Bharat Gas Booking',
    sidebarTitleBn: 'ভারত গ্যাস শপ',
    filePrefix: 'bharat-gas',
    customersCollection: 'bharat_customers',
    consumerIndexCollection: 'bharat_consumer_index',
    bookingsCollection: 'bharat_bookings',
  },
};

export type NavSection =
  | 'dashboard'
  | 'new-customer'
  | 'customer-list'
  | 'ready-to-book'
  | 'already-booked'
  | 'gas-booking'
  | 'home-delivery'
  | 'gas-received'
  | 'booking-history'
  | 'reports'
  | 'setup';

export type BookingCycleStatus = 'READY_TO_BOOK' | 'ALREADY_BOOKED';

export type CustomerFilterType =
  | 'all'
  | 'ready-to-book'
  | 'already-booked'
  | 'will-take-yes'
  | 'will-take-no'
  | 'home-delivery-pending'
  | 'gas-delivered'
  | 'gas-received'
  | 'gas-not-received';

export interface CustomerRecord {
  id: string;
  shopId: ShopId;
  customerName: string;
  consumerNumber: string;
  consumerNumberKey: string;
  mobileNumber: string;
  fullAddress: string;
  lastBookingDate: string; // YYYY-MM-DD or ""
  nextBookingDate: string; // YYYY-MM-DD or ""
  willTakeGas: boolean;
  homeDelivery: boolean;
  gasDelivered: boolean;
  customerReceivedGas: boolean;
  createdByUid: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerFormInput {
  customerName: string;
  consumerNumber: string;
  mobileNumber: string;
  fullAddress: string;
  lastBookingDate: string;
  willTakeGas: boolean;
  homeDelivery: boolean;
  gasDelivered: boolean;
  customerReceivedGas: boolean;
}

export interface BookingRecord {
  id: string;
  shopId: ShopId;
  customerId: string;
  customerName: string;
  consumerNumber: string;
  mobileNumber: string;
  fullAddress: string;
  bookingDate: string; // YYYY-MM-DD
  nextBookingDate: string; // YYYY-MM-DD
  willTakeGas: boolean;
  homeDelivery: boolean;
  notes: string;
  // Bharat Gas optional payment & quantity fields (omitted on HP Gas & older records)
  cylinderQuantity?: number;
  paymentStatus?: boolean;
  paymentAmount?: number;
  paymentDate?: string; // YYYY-MM-DD or ""
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedByUid?: string;
  updatedAt?: Timestamp | null;
}

export interface BharatPaymentInput {
  paymentStatus: boolean;
  paymentAmount: number;
  paymentDate: string; // YYYY-MM-DD or ""
  cylinderQuantity: number;
}

export type BharatPaymentFilter = 'all' | 'paid' | 'due';

export interface BharatPaymentSummary {
  totalBookedQuantity: number;
  paymentDoneQuantity: number;
  paymentDueQuantity: number;
  totalPaymentAmount: number;
}

export interface BharatDatewiseBookingRow {
  id: string;
  customerId: string;
  customerRecord: CustomerRecord | null;
  isLegacyFallback: boolean;
  serialNumber: number;
  dateSerialNumber: number;
  bookingDate: string; // YYYY-MM-DD
  nextBookingDate: string; // YYYY-MM-DD
  customerName: string;
  consumerNumber: string;
  mobileNumber: string;
  fullAddress: string;
  bookingCycleStatus: BookingCycleStatus;
  willTakeGas: boolean;
  homeDelivery: boolean;
  gasDelivered: boolean;
  customerReceivedGas: boolean;
  notes: string;
  cylinderQuantity: number;
  paymentStatus: boolean;
  paymentAmount: number;
  paymentDate: string; // YYYY-MM-DD or ""
  createdAtMillis: number;
}

export interface AuthorizedUserRecord {
  id: string;
  shopId: 'hp_gas_main';
  uid: string;
  loginId: string;
  displayName: string;
  addedByUid: string;
  createdAt?: Timestamp | null;
}

export interface DashboardStats {
  totalCustomers: number;
  readyForBooking: number;
  alreadyBooked: number;
  willTakeGasYes: number;
  willTakeGasNo: number;
  homeDeliveryPending: number;
  gasDelivered: number;
  gasNotReceived: number;
}

export type StandaloneModule = 'customer-due' | 'gas-oven-rental' | 'cylinder-calc';

export interface GasOvenRentalRecord {
  id: string;
  shopId: 'gas_oven_rental_main';
  note: string;
  customerName: string;
  mobileNumber: string;
  customerAddress: string;
  date: string; // YYYY-MM-DD
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  createdByUid: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GasOvenRentalInput {
  note: string;
  customerName: string;
  mobileNumber: string;
  customerAddress: string;
  date: string; // YYYY-MM-DD
  totalAmount: number;
  paidAmount: number;
}

export type CylinderSizeKey = '5kg' | '10kg' | '14.2kg' | '19kg';

export interface CylinderSizeConfig {
  key: CylinderSizeKey;
  labelEn: string;
  labelBn: string;
  shortLabel: string;
}

export const CYLINDER_SIZE_OPTIONS: CylinderSizeConfig[] = [
  {
    key: '5kg',
    labelEn: '5 KG Gas Cylinder',
    labelBn: '৫ কেজি গ্যাস সিলিন্ডার',
    shortLabel: '5 KG',
  },
  {
    key: '10kg',
    labelEn: '10 KG Gas Cylinder',
    labelBn: '১০ কেজি গ্যাস সিলিন্ডার',
    shortLabel: '10 KG',
  },
  {
    key: '14.2kg',
    labelEn: '14.2 KG Gas Cylinder',
    labelBn: '১৪.২ কেজি গ্যাস সিলিন্ডার',
    shortLabel: '14.2 KG',
  },
  {
    key: '19kg',
    labelEn: '19 KG Gas Cylinder',
    labelBn: '১৯ কেজি গ্যাস সিলিন্ডার',
    shortLabel: '19 KG',
  },
];

export interface CylinderStockEntry {
  id: string;
  shopId: 'cylinder_stock_main';
  cylinderSize: CylinderSizeKey;
  addQuantity: number;
  soldQuantity: number;
  date: string; // YYYY-MM-DD
  note: string;
  createdByUid: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CylinderStockEntryInput {
  cylinderSize: CylinderSizeKey;
  addQuantity: number;
  soldQuantity: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface CustomerDueAccount {
  id: string;
  shopId: 'customer_due_main';
  customerName: string;
  mobileNumber: string;
  customerAddress: string;
  openingDate: string; // YYYY-MM-DD
  openingNote: string;
  createdByUid: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerDueAccountInput {
  customerName: string;
  mobileNumber: string;
  customerAddress: string;
  openingDue: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface CustomerDueAccountUpdateInput {
  customerName: string;
  mobileNumber: string;
  customerAddress: string;
  openingDate: string; // YYYY-MM-DD
  openingNote: string;
}

export type CustomerDueTransactionType = 'due' | 'payment';

export interface CustomerDueTransaction {
  id: string;
  shopId: 'customer_due_main';
  customerId: string;
  type: CustomerDueTransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  isOpeningEntry: boolean;
  createdByUid: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerDueTransactionInput {
  customerId: string;
  type: CustomerDueTransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  isOpeningEntry?: boolean;
}

export interface CustomerDueTransactionWithBalance extends CustomerDueTransaction {
  runningBalance: number;
}

export interface CustomerDueAccountSummary {
  account: CustomerDueAccount;
  totalDueAdded: number;
  totalReceived: number;
  currentDue: number;
  lastTransactionDate: string;
  transactions: CustomerDueTransactionWithBalance[];
}

export interface CustomerDueOverallSummary {
  totalOutstandingDue: number;
  totalReceived: number;
  totalCustomers: number;
  pendingCustomers: number;
}

export interface CustomerDueMonthlyRow {
  account: CustomerDueAccount;
  openingDue: number;
  newDueAdded: number;
  paymentReceived: number;
  closingDue: number;
  monthTransactions: CustomerDueTransaction[];
}
