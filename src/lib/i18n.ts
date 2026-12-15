import type { LanguageMode } from '../types';

export interface BilingualEntry {
  en: string;
  bn: string;
}

export const COPY = {
  appName: { en: 'HP Gas Booking Management', bn: 'এইচপি গ্যাস বুকিং ম্যানেজমেন্ট' },
  appSubtitle: { en: 'Shop Management System', bn: 'গ্যাস শপ পরিচালন ব্যবস্থা' },
  timezoneLabel: { en: 'IST (Asia/Kolkata)', bn: 'ভারতীয় সময় (কলকাতা)' },
  todayLabel: { en: 'Today', bn: 'আজ' },
  logout: { en: 'Logout', bn: 'লগ আউট' },
  login: { en: 'Login', bn: 'লগ ইন' },
  signingIn: { en: 'Signing in...', bn: 'লগ ইন হচ্ছে...' },
  userIdOrMobile: { en: 'User ID or Mobile Number', bn: 'ইউজার আইডি বা মোবাইল নম্বর' },
  password: { en: 'Password', bn: 'পাসওয়ার্ড' },
  loginWithGoogle: { en: 'Sign in with Google', bn: 'গুগল দিয়ে লগ ইন করুন' },
  loginHeading: { en: 'Authorized Shop Login', bn: 'অনুমোদিত শপ লগ ইন' },
  loginSubheading: {
    en: 'Sign in with your User ID / Mobile Number & Password, or authorized Google account.',
    bn: 'আপনার ইউজার আইডি / মোবাইল নম্বর ও পাসওয়ার্ড অথবা অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে লগ ইন করুন।',
  },
  noPublicSignup: {
    en: 'Public registration is disabled. Only authorized shop accounts can access customer records.',
    bn: 'পাবলিক রেজিস্ট্রেশন বন্ধ। শুধুমাত্র অনুমোদিত শপ ব্যবহারকারীরা গ্রাহক তথ্য দেখতে ও পরিচালনা করতে পারবেন।',
  },
  // Navigation & 9 Dashboard Options
  navDashboard: { en: 'Home Dashboard', bn: 'হোম ড্যাশবোর্ড' },
  navNewCustomer: { en: 'New Customer', bn: 'নতুন গ্রাহক' },
  navCustomerList: { en: 'Customer List', bn: 'গ্রাহক তালিকা' },
  navReadyToBook: { en: 'Ready to Book', bn: 'বুকিংয়ের জন্য প্রস্তুত' },
  navAlreadyBooked: { en: 'Already Booked', bn: 'ইতিমধ্যে বুক করা হয়েছে' },
  navGasBooking: { en: 'Gas Booking', bn: 'গ্যাস বুকিং' },
  navHomeDelivery: { en: 'Home Delivery', bn: 'হোম ডেলিভারি' },
  navGasReceived: { en: 'Customer Gas Received', bn: 'গ্রাহক গ্যাস পেয়েছেন' },
  navBookingHistory: { en: 'Booking History', bn: 'বুকিং ইতিহাস' },
  navReports: { en: 'Reports', bn: 'রিপোর্ট' },
  navSetup: { en: 'Authorized Users & Setup', bn: 'অনুমোদিত ব্যবহারকারী ও সেটআপ' },

  // 8 Summary Cards
  statTotalCustomers: { en: 'Total Customers', bn: 'মোট গ্রাহক' },
  statReadyForBooking: { en: 'Ready for Booking', bn: 'বুকিংয়ের জন্য প্রস্তুত' },
  statAlreadyBooked: { en: 'Already Booked', bn: 'ইতিমধ্যে বুক করা হয়েছে' },
  statWillTakeYes: { en: 'Customer Will Take Gas – Yes', bn: 'গ্রাহক গ্যাস নেবেন – হ্যাঁ' },
  statWillTakeNo: { en: 'Customer Will Take Gas – No', bn: 'গ্রাহক গ্যাস নেবেন – না' },
  statDeliveryPending: { en: 'Home Delivery Pending', bn: 'হোম ডেলিভারি বাকি' },
  statGasDelivered: { en: 'Gas Delivered', bn: 'গ্যাস ডেলিভারি হয়েছে' },
  statGasNotReceived: { en: 'Gas Not Received', bn: 'গ্রাহক গ্যাস পাননি' },

  // Customer Form & Columns
  addNewCustomer: { en: 'Add New Customer', bn: 'নতুন গ্রাহক যোগ করুন' },
  editCustomer: { en: 'Edit Customer', bn: 'গ্রাহক সম্পাদনা' },
  deleteCustomer: { en: 'Delete Customer', bn: 'গ্রাহক মুছুন' },
  saveCustomer: { en: 'Save Customer', bn: 'গ্রাহক সংরক্ষণ করুন' },
  updateCustomer: { en: 'Update Customer', bn: 'তথ্য আপডেট করুন' },
  cancel: { en: 'Cancel', bn: 'বাতিল করুন' },
  confirmDelete: { en: 'Confirm Delete', bn: 'মুছে ফেলা নিশ্চিত করুন' },
  customerName: { en: 'Customer Name', bn: 'গ্রাহকের নাম' },
  consumerNumber: { en: 'Consumer Number', bn: 'কনজিউমার নম্বর' },
  mobileNumber: { en: 'Mobile Number', bn: 'মোবাইল নম্বর' },
  fullAddress: { en: 'Full Address', bn: 'সম্পূর্ণ ঠিকানা' },
  lastBookingDate: { en: 'Last Gas Booking Date', bn: 'শেষ গ্যাস বুকিংয়ের তারিখ' },
  nextBookingDate: { en: 'Next Booking Date', bn: 'পরবর্তী বুকিংয়ের তারিখ' },
  nextBookingAuto: { en: 'Automatic (+25 Days)', bn: 'স্বয়ংক্রিয় (+২৫ দিন)' },
  bookingStatus: { en: 'Booking Status', bn: 'বুকিং স্ট্যাটাস' },
  willTakeGas: { en: 'Customer Will Take Gas', bn: 'গ্রাহক গ্যাস নেবেন?' },
  homeDelivery: { en: 'Home Delivery', bn: 'হোম ডেলিভারি' },
  homeDeliveryRequired: { en: 'Home Delivery Required?', bn: 'হোম ডেলিভারি প্রয়োজন?' },
  gasDelivered: { en: 'Gas Delivered?', bn: 'গ্যাস ডেলিভারি হয়েছে?' },
  customerReceivedGas: { en: 'Customer Received Gas?', bn: 'গ্রাহক গ্যাস পেয়েছেন?' },
  yes: { en: 'Yes', bn: 'হ্যাঁ' },
  no: { en: 'No', bn: 'না' },
  edit: { en: 'Edit', bn: 'সম্পাদনা' },
  delete: { en: 'Delete', bn: 'মুছুন' },
  actions: { en: 'Actions', bn: 'কাজ' },
  history: { en: 'History', bn: 'ইতিহাস' },

  // Status Indicators
  statusReadyToBook: { en: 'READY TO BOOK', bn: 'বুকিংয়ের জন্য প্রস্তুত' },
  statusAlreadyBooked: { en: 'ALREADY BOOKED', bn: 'ইতিমধ্যে বুক করা হয়েছে' },
  cycleNotice: {
    en: 'The 25-day interval is only for internal shop reminders, not an official HP Gas eligibility rule.',
    bn: '২৫ দিনের ব্যবধান শুধুমাত্র দোকানের অভ্যন্তরীণ অনুস্মারকের জন্য, এটি সরকারি এইচপি গ্যাসের নিয়ম নয়।',
  },

  // Booking Modal / Workflow
  bookGas: { en: 'Book Gas', bn: 'গ্যাস বুক করুন' },
  selectBookingDate: { en: 'Select Booking Date', bn: 'বুকিংয়ের তারিখ নির্বাচন করুন' },
  saveBooking: { en: 'Save Booking', bn: 'বুকিং সংরক্ষণ করুন' },
  bookingNotes: { en: 'Notes (Optional)', bn: 'মন্তব্য (ঐচ্ছিক)' },
  bookingSaved: { en: 'Gas booking saved successfully.', bn: 'গ্যাস বুকিং সফলভাবে সংরক্ষিত হয়েছে।' },

  // Search & Filters
  searchPlaceholder: {
    en: 'Search by Customer Name, Consumer Number, or Mobile...',
    bn: 'নাম, কনজিউমার নম্বর বা মোবাইল নম্বর দিয়ে খুঁজুন...',
  },
  filterAll: { en: 'All Customers', bn: 'সব গ্রাহক' },
  filterReady: { en: 'Ready to Book', bn: 'বুকিংয়ের জন্য প্রস্তুত' },
  filterBooked: { en: 'Already Booked', bn: 'ইতিমধ্যে বুক করা হয়েছে' },
  filterDeliveryPending: { en: 'Home Delivery Pending', bn: 'হোম ডেলিভারি বাকি' },
  filterGasReceived: { en: 'Gas Received', bn: 'গ্যাস পেয়েছেন' },
  filterGasNotReceived: { en: 'Gas Not Received', bn: 'গ্যাস পাননি' },

  // History & Reports
  todaysBookings: { en: "Today's Bookings", bn: 'আজকের বুকিং' },
  yesterdaysBookings: { en: "Yesterday's Bookings", bn: 'গতকালের বুকিং' },
  monthlyBookings: { en: 'Monthly Bookings', bn: 'মাসিক বুকিং' },
  customDateRange: { en: 'Custom Date Range', bn: 'নির্দিষ্ট তারিখ পরিসীমা' },
  customerBookingHistory: { en: 'Customer Booking History', bn: 'গ্রাহকের বুকিং ইতিহাস' },
  exportCsv: { en: 'Export Excel / CSV', bn: 'এক্সেল / সিএসভি ডাউনলোড' },
  printReport: { en: 'Print Report', bn: 'রিপোর্ট প্রিন্ট করুন' },
  fromDate: { en: 'From Date', bn: 'শুরুর তারিখ' },
  toDate: { en: 'To Date', bn: 'শেষ তারিখ' },
  allBookings: { en: 'All Bookings', bn: 'সকল বুকিং' },

  // Bharat Gas Payment Details & Live Summary Quantities
  statTotalBookedQty: { en: 'Total Booked Quantity', bn: 'মোট বুকিং সিলিন্ডার সংখ্যা' },
  statPaymentDoneQty: { en: 'Payment Done Quantity', bn: 'পেমেন্ট সম্পন্ন সিলিন্ডার' },
  statPaymentDueQty: { en: 'Payment Due Quantity', bn: 'পেমেন্ট বাকি সিলিন্ডার' },
  paymentStatus: { en: 'Payment Status', bn: 'পেমেন্ট স্ট্যাটাস' },
  paymentAmount: { en: 'Payment Amount (₹)', bn: 'পেমেন্টের পরিমাণ (₹)' },
  paymentDate: { en: 'Payment Date', bn: 'পেমেন্টের তারিখ' },
  cylinderQuantity: { en: 'Cylinder Quantity', bn: 'সিলিন্ডার সংখ্যা' },
  paymentCompleted: { en: 'Payment Done', bn: 'পেমেন্ট সম্পন্ন' },
  paymentPending: { en: 'Payment Due', bn: 'পেমেন্ট বাকি' },
  updatePayment: { en: 'Update Payment', bn: 'পেমেন্ট আপডেট' },
  downloadExcel: { en: 'Download Excel (.xlsx)', bn: 'এক্সেল ডাউনলোড (.xlsx)' },
  datewiseBookingList: { en: 'Date-wise Booking List', bn: 'তারিখ অনুযায়ী বুকিং তালিকা' },
  allCustomersMaster: { en: 'All Customers List', bn: 'সকল গ্রাহক তালিকা' },
} as const;

export type CopyKey = keyof typeof COPY;

export function t(key: CopyKey, lang: LanguageMode): string {
  const item = COPY[key];
  if (lang === 'en') return item.en;
  if (lang === 'bn') return item.bn;
  return `${item.en} / ${item.bn}`;
}

export function tSplit(key: CopyKey, lang: LanguageMode): { primary: string; secondary?: string } {
  const item = COPY[key];
  if (lang === 'en') return { primary: item.en };
  if (lang === 'bn') return { primary: item.bn };
  return { primary: item.en, secondary: item.bn };
}
