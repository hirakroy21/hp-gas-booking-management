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
  createdByUid: string;
  createdAt?: Timestamp | null;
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
