import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  CheckCircle2,
  Clock,
  Flame,
  Truck,
  PackageCheck,
  History,
  FileSpreadsheet,
  ShieldCheck,
  LogOut,
  X,
  WifiOff,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_OWNER_EMAIL,
  testConnection,
} from './lib/firebase';
import {
  authEmailToDisplayLoginId,
  getBookingCycleStatus,
  getKolkataToday,
} from './lib/dateUtils';
import { t, tSplit, type CopyKey } from './lib/i18n';
import {
  checkUserAuthorization,
  createCustomer,
  deleteBharatCustomerWithHistory,
  deleteCustomer,
  recordGasBooking,
  saveBharatBookingPayment,
  subscribeAuthorizedUsers,
  subscribeBookings,
  subscribeCustomers,
  toggleCustomerFlag,
  updateCustomer,
} from './services/gasService';
import {
  buildBharatDatewiseBookings,
  calculateBharatPaymentSummary,
  exportBharatBookingsToExcel,
} from './lib/bharatBookingUtils';
import {
  BRAND_CONFIGS,
  type AuthorizedUserRecord,
  type BharatDatewiseBookingRow,
  type BharatPaymentFilter,
  type BharatPaymentInput,
  type BookingRecord,
  type CustomerDueAccount,
  type CustomerDueTransaction,
  type CustomerFilterType,
  type CustomerFormInput,
  type CustomerRecord,
  type DashboardStats,
  type GasBrand,
  type LanguageMode,
  type NavSection,
  type StandaloneModule,
} from './types';
import {
  computeCustomerDueLedgers,
  subscribeCustomerDueAccounts,
  subscribeCustomerDueTransactions,
} from './services/customerDueService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HpLogo } from './components/HpLogo';
import { LoginScreen } from './components/LoginScreen';
import { BrandSelectionScreen } from './components/BrandSelectionScreen';
import { DashboardHome } from './components/DashboardHome';
import { CustomerFormView } from './components/CustomerFormModal';
import { CustomerListView } from './components/CustomerListView';
import { BookGasModal } from './components/BookGasModal';
import { BharatPaymentModal } from './components/BharatPaymentModal';
import {
  DeleteConfirmModal,
  type DeleteTargetCustomer,
} from './components/DeleteConfirmModal';
import { BookingHistoryReportsView } from './components/BookingHistoryReportsView';
import { AuthorizedSetupView } from './components/AuthorizedSetupView';
import { SharedStoreHeader } from './components/SharedStoreHeader';
import { CustomerDueView } from './components/CustomerDueView';
import { GasOvenRentalView } from './components/GasOvenRentalView';
import { GasCylinderCalculationView } from './components/GasCylinderCalculationView';

const NAV_ITEMS: {
  id: NavSection;
  labelKey: CopyKey;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { id: 'new-customer', labelKey: 'navNewCustomer', icon: UserPlus },
  { id: 'customer-list', labelKey: 'navCustomerList', icon: Users },
  { id: 'ready-to-book', labelKey: 'navReadyToBook', icon: CheckCircle2 },
  { id: 'already-booked', labelKey: 'navAlreadyBooked', icon: Clock },
  { id: 'gas-booking', labelKey: 'navGasBooking', icon: Flame },
  { id: 'home-delivery', labelKey: 'navHomeDelivery', icon: Truck },
  { id: 'gas-received', labelKey: 'navGasReceived', icon: PackageCheck },
  { id: 'booking-history', labelKey: 'navBookingHistory', icon: History },
  { id: 'reports', labelKey: 'navReports', icon: FileSpreadsheet },
  { id: 'setup', labelKey: 'navSetup', icon: ShieldCheck },
];

function MainApp() {
  const [lang, setLang] = useState<LanguageMode>(() => {
    try {
      const saved = localStorage.getItem('hp_gas_lang');
      if (saved === 'both' || saved === 'bn' || saved === 'en') return saved;
    } catch {
      // ignore storage failure
    }
    return 'both';
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);

  const [todayKolkata, setTodayKolkata] = useState<string>(() => getKolkataToday());
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUserRecord[]>([]);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);

  // Live Customer Due / বাকি খাতা state (keeps Home Screen card & module synchronized)
  const [dueAccounts, setDueAccounts] = useState<CustomerDueAccount[]>([]);
  const [dueTransactions, setDueTransactions] = useState<CustomerDueTransaction[]>([]);
  const [dueAccountsLoaded, setDueAccountsLoaded] = useState(false);
  const [dueTransactionsLoaded, setDueTransactionsLoaded] = useState(false);

  const [selectedBrand, setSelectedBrand] = useState<GasBrand | null>(null);
  const [activeStandaloneModule, setActiveStandaloneModule] =
    useState<StandaloneModule | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [customerFilter, setCustomerFilter] = useState<CustomerFilterType>('all');
  const [historyCustomerId, setHistoryCustomerId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [bookingModalCustomer, setBookingModalCustomer] = useState<CustomerRecord | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<DeleteTargetCustomer | null>(null);
  // Bharat Gas only payment state
  const [bharatPaymentFilter, setBharatPaymentFilter] = useState<BharatPaymentFilter>('all');
  const [bharatViewPreference, setBharatViewPreference] = useState<'datewise' | 'master'>('datewise');
  const [editingBharatPayment, setEditingBharatPayment] = useState<BharatDatewiseBookingRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Persist language choice locally (UI preference only)
  const handleLanguageChange = (nextLang: LanguageMode) => {
    setLang(nextLang);
    try {
      localStorage.setItem('hp_gas_lang', nextLang);
    } catch {
      // ignore
    }
  };

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Startup Firestore connectivity check + online/offline listeners
  useEffect(() => {
    testConnection().then((result) => {
      if (!result.online && result.message) {
        setSyncError(result.message);
      }
    });

    const handleOnline = () => {
      setIsOffline(false);
      setSyncError(null);
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automatic Asia/Kolkata local calendar date re-evaluation (on focus, visibility, and every 60s)
  useEffect(() => {
    const refreshDate = () => {
      const latest = getKolkataToday();
      setTodayKolkata((prev) => (prev === latest ? prev : latest));
    };

    const intervalId = window.setInterval(refreshDate, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshDate();
    };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Firebase Authentication & Authorization Gate
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setSyncError(null);

      if (!firebaseUser) {
        setIsAuthorized(false);
        setCheckingAuth(false);
        setAuthReady(true);
        setSelectedBrand(null);
        setActiveStandaloneModule(null);
        setCustomers([]);
        setBookings([]);
        setAuthorizedUsers([]);
        setCustomersLoaded(false);
        setBookingsLoaded(false);
        setDueAccounts([]);
        setDueTransactions([]);
        setDueAccountsLoaded(false);
        setDueTransactionsLoaded(false);
        return;
      }

      const isBootstrappedOwner =
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase() &&
        firebaseUser.emailVerified === true;

      if (isBootstrappedOwner) {
        setIsAuthorized(true);
        setCheckingAuth(false);
        setAuthReady(true);
        return;
      }

      setCheckingAuth(true);
      try {
        const allowed = await checkUserAuthorization(firebaseUser.uid);
        if (!active) return;
        setIsAuthorized(allowed);
      } catch (err) {
        if (!active) return;
        setIsAuthorized(false);
        setSyncError(err instanceof Error ? err.message : 'Unable to verify authorization.');
      } finally {
        if (active) {
          setCheckingAuth(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore Listeners — strictly scoped to the selected gas brand
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !isAuthorized || !selectedBrand) {
      setCustomers([]);
      setBookings([]);
      setCustomersLoaded(false);
      setBookingsLoaded(false);
      return;
    }

    setSyncError(null);
    setCustomers([]);
    setBookings([]);
    setCustomersLoaded(false);
    setBookingsLoaded(false);

    const handleStreamError = (err: Error) => {
      setSyncError(err.message);
    };

    const unsubCustomers = subscribeCustomers(
      selectedBrand,
      (data) => {
        setCustomers(data);
        setCustomersLoaded(true);
      },
      handleStreamError
    );

    const unsubBookings = subscribeBookings(
      selectedBrand,
      (data) => {
        setBookings(data);
        setBookingsLoaded(true);
      },
      handleStreamError
    );

    const unsubUsers = subscribeAuthorizedUsers((data) => {
      setAuthorizedUsers(data);
    }, handleStreamError);

    return () => {
      unsubCustomers();
      unsubBookings();
      unsubUsers();
    };
  }, [authReady, uid, isAuthorized, selectedBrand]);

  // Real-time Customer Due / বাকি খাতা listeners for live Home Screen Total Pending Due & module
  useEffect(() => {
    if (!authReady || !uid || !isAuthorized) {
      setDueAccounts([]);
      setDueTransactions([]);
      setDueAccountsLoaded(false);
      setDueTransactionsLoaded(false);
      return;
    }

    const handleDueStreamError = (err: Error) => {
      setSyncError(err.message);
    };

    const unsubDueAccounts = subscribeCustomerDueAccounts(
      (data) => {
        setDueAccounts(data);
        setDueAccountsLoaded(true);
      },
      handleDueStreamError
    );

    const unsubDueTransactions = subscribeCustomerDueTransactions(
      (data) => {
        setDueTransactions(data);
        setDueTransactionsLoaded(true);
      },
      handleDueStreamError
    );

    return () => {
      unsubDueAccounts();
      unsubDueTransactions();
    };
  }, [authReady, uid, isAuthorized]);

  const customerDueOverall = useMemo(
    () => computeCustomerDueLedgers(dueAccounts, dueTransactions).overall,
    [dueAccounts, dueTransactions]
  );

  // Automatically calculated Dashboard Summary Stats
  const stats: DashboardStats = useMemo(() => {
    let readyForBooking = 0;
    let alreadyBooked = 0;
    let willTakeGasYes = 0;
    let willTakeGasNo = 0;
    let homeDeliveryPending = 0;
    let gasDelivered = 0;
    let gasNotReceived = 0;

    for (const c of customers) {
      const status = getBookingCycleStatus(
        c.lastBookingDate,
        c.nextBookingDate,
        todayKolkata
      );
      if (status === 'READY_TO_BOOK') readyForBooking += 1;
      else alreadyBooked += 1;

      if (c.willTakeGas) willTakeGasYes += 1;
      else willTakeGasNo += 1;

      if (c.homeDelivery && !c.gasDelivered) homeDeliveryPending += 1;
      if (c.gasDelivered) gasDelivered += 1;
      if (!c.customerReceivedGas) gasNotReceived += 1;
    }

    return {
      totalCustomers: customers.length,
      readyForBooking,
      alreadyBooked,
      willTakeGasYes,
      willTakeGasNo,
      homeDeliveryPending,
      gasDelivered,
      gasNotReceived,
    };
  }, [customers, todayKolkata]);

  // Bharat Gas Only: Date-wise booking rows & Live Summary cylinder payment quantities (zero effect on HP Gas)
  const bharatDatewiseRows = useMemo(() => {
    if (selectedBrand !== 'bharat') return [];
    return buildBharatDatewiseBookings(customers, bookings, todayKolkata);
  }, [selectedBrand, customers, bookings, todayKolkata]);

  const bharatPaymentSummary = useMemo(() => {
    if (selectedBrand !== 'bharat') return undefined;
    return calculateBharatPaymentSummary(bharatDatewiseRows);
  }, [selectedBrand, bharatDatewiseRows]);

  const handleNavigate = (section: NavSection, filter?: CustomerFilterType) => {
    setActiveSection(section);
    if (filter) {
      setCustomerFilter(filter);
    } else if (section === 'customer-list' || section === 'gas-booking') {
      setCustomerFilter('all');
    }
    if (section === 'customer-list' && !filter) {
      setBharatPaymentFilter('all');
      setBharatViewPreference('datewise');
    }
    if (section !== 'booking-history' && section !== 'reports') {
      setHistoryCustomerId(null);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateBharatPayment = (paymentFilter: BharatPaymentFilter) => {
    setBharatPaymentFilter(paymentFilter);
    setBharatViewPreference('datewise');
    setCustomerFilter('all');
    setActiveSection('customer-list');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectBrand = (brand: GasBrand) => {
    setActiveStandaloneModule(null);
    setSelectedBrand(brand);
    setActiveSection('dashboard');
    setCustomerFilter('all');
    setBharatPaymentFilter('all');
    setBharatViewPreference('datewise');
    setHistoryCustomerId(null);
    setEditingCustomer(null);
    setBookingModalCustomer(null);
    setDeletingCustomer(null);
    setEditingBharatPayment(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectStandaloneModule = (module: StandaloneModule) => {
    setSelectedBrand(null);
    setActiveStandaloneModule(module);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToBrandSelect = () => {
    setSelectedBrand(null);
    setActiveStandaloneModule(null);
    setActiveSection('dashboard');
    setCustomerFilter('all');
    setBharatPaymentFilter('all');
    setBharatViewPreference('datewise');
    setHistoryCustomerId(null);
    setEditingCustomer(null);
    setBookingModalCustomer(null);
    setDeletingCustomer(null);
    setEditingBharatPayment(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCustomer = async (
    input: CustomerFormInput,
    existing: CustomerRecord | null
  ) => {
    if (!selectedBrand) return;
    if (existing) {
      await updateCustomer(selectedBrand, existing, input);
      setEditingCustomer(null);
      showToast(
        lang === 'bn'
          ? 'গ্রাহকের তথ্য সফলভাবে আপডেট হয়েছে।'
          : 'Customer updated successfully.'
      );
    } else {
      await createCustomer(selectedBrand, input);
      showToast(
        lang === 'bn'
          ? 'নতুন গ্রাহক সফলভাবে সংরক্ষিত হয়েছে।'
          : 'New customer saved successfully.'
      );
      setActiveSection('customer-list');
      setCustomerFilter('all');
    }
  };

  const handleConfirmDelete = async (target: DeleteTargetCustomer) => {
    if (!selectedBrand) return;
    if (selectedBrand === 'bharat') {
      const { deletedBookingsCount } = await deleteBharatCustomerWithHistory({
        id: target.id,
        consumerNumberKey: target.consumerNumberKey,
      });
      if (editingCustomer?.id === target.id) {
        setEditingCustomer(null);
      }
      if (bookingModalCustomer?.id === target.id) {
        setBookingModalCustomer(null);
      }
      if (editingBharatPayment?.customerId === target.id) {
        setEditingBharatPayment(null);
      }
      if (historyCustomerId === target.id) {
        setHistoryCustomerId(null);
      }
      showToast(
        lang === 'bn'
          ? `"${target.customerName}" এবং তার সম্পূর্ণ বুকিং ইতিহাস (${deletedBookingsCount}টি রেকর্ড) স্থায়ীভাবে মুছে ফেলা হয়েছে।`
          : `Permanently deleted "${target.customerName}" and ${deletedBookingsCount} associated booking record(s).`
      );
      return;
    }

    const hpCustomer =
      target.customerRecord ?? customers.find((c) => c.id === target.id);
    if (!hpCustomer) return;

    await deleteCustomer(selectedBrand, hpCustomer);
    if (editingCustomer?.id === hpCustomer.id) {
      setEditingCustomer(null);
    }
    showToast(
      lang === 'bn'
        ? `"${hpCustomer.customerName}" মুছে ফেলা হয়েছে।`
        : `Deleted "${hpCustomer.customerName}".`
    );
  };

  const handleConfirmBooking = async (
    customer: CustomerRecord,
    bookingDate: string,
    notes: string,
    bharatPayment?: BharatPaymentInput
  ) => {
    if (!selectedBrand) return;
    await recordGasBooking(
      selectedBrand,
      customer,
      bookingDate,
      notes,
      selectedBrand === 'bharat' ? bharatPayment : undefined
    );
    showToast(t('bookingSaved', lang));
  };

  const handleSaveBharatPayment = async (
    bookingRow: BharatDatewiseBookingRow,
    payment: BharatPaymentInput
  ) => {
    if (selectedBrand !== 'bharat') return;
    await saveBharatBookingPayment(bookingRow, payment);
    showToast(
      lang === 'bn'
        ? 'পেমেন্ট তথ্য সফলভাবে সংরক্ষিত হয়েছে।'
        : 'Bharat Gas payment details saved successfully.'
    );
  };

  const handleExportBharatExcel = () => {
    if (selectedBrand !== 'bharat') return;
    const { exportedCount, filename } = exportBharatBookingsToExcel(
      customers,
      bookings,
      todayKolkata
    );
    showToast(
      lang === 'bn'
        ? `এক্সেল ডাউনলোড হয়েছে (${exportedCount}টি বুকিং) — ${filename}`
        : `Excel downloaded (${exportedCount} booking records) — ${filename}`
    );
  };

  const handleToggleFlag = async (
    customerId: string,
    field: 'willTakeGas' | 'homeDelivery' | 'gasDelivered' | 'customerReceivedGas',
    nextValue: boolean
  ) => {
    if (!selectedBrand) return;
    try {
      await toggleCustomerFlag(selectedBrand, customerId, field, nextValue);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleViewCustomerHistory = (customer: CustomerRecord) => {
    setHistoryCustomerId(customer.id);
    setActiveSection('booking-history');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (!authReady || checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-4">
        <HpLogo size="lg" />
        <div className="text-center">
          <p className="text-base font-bold text-slate-900">HP Gas Booking Management</p>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'bn' ? 'সংযোগ যাচাই করা হচ্ছে...' : 'Checking authentication...'}
          </p>
        </div>
      </div>
    );
  }

  if (!user || !isAuthorized) {
    return (
      <LoginScreen
        lang={lang}
        setLang={handleLanguageChange}
        unauthorizedUser={user && !isAuthorized ? user : null}
      />
    );
  }

  const displayAccount =
    authEmailToDisplayLoginId(user.email) || user.displayName || 'Authorized User';

  if (activeStandaloneModule === 'customer-due') {
    return (
      <CustomerDueView
        lang={lang}
        onLanguageChange={handleLanguageChange}
        todayKolkata={todayKolkata}
        displayAccount={displayAccount}
        accounts={dueAccounts}
        transactions={dueTransactions}
        loading={!dueAccountsLoaded || !dueTransactionsLoaded}
        onBackHome={handleBackToBrandSelect}
        onLogout={handleLogout}
      />
    );
  }

  if (activeStandaloneModule === 'gas-oven-rental') {
    return (
      <GasOvenRentalView
        lang={lang}
        onLanguageChange={handleLanguageChange}
        todayKolkata={todayKolkata}
        displayAccount={displayAccount}
        onBackHome={handleBackToBrandSelect}
        onLogout={handleLogout}
      />
    );
  }

  if (activeStandaloneModule === 'cylinder-calc') {
    return (
      <GasCylinderCalculationView
        lang={lang}
        onLanguageChange={handleLanguageChange}
        todayKolkata={todayKolkata}
        displayAccount={displayAccount}
        onBackHome={handleBackToBrandSelect}
        onLogout={handleLogout}
      />
    );
  }

  if (!selectedBrand) {
    return (
      <BrandSelectionScreen
        lang={lang}
        onLanguageChange={handleLanguageChange}
        todayKolkata={todayKolkata}
        displayAccount={displayAccount}
        totalPendingDue={customerDueOverall.totalOutstandingDue}
        pendingDueCustomerCount={customerDueOverall.pendingCustomers}
        customerDueLoaded={dueAccountsLoaded && dueTransactionsLoaded}
        onSelectBrand={handleSelectBrand}
        onSelectModule={handleSelectStandaloneModule}
        onLogout={handleLogout}
      />
    );
  }

  const brandConfig = BRAND_CONFIGS[selectedBrand];
  const activeNavItem = NAV_ITEMS.find((i) => i.id === activeSection) ?? NAV_ITEMS[0];

  const mobileBottomTabs: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: lang === 'bn' ? 'হোম' : 'Home', icon: LayoutDashboard },
    { id: 'customer-list', label: lang === 'bn' ? 'গ্রাহক' : 'Customers', icon: Users },
    { id: 'gas-booking', label: lang === 'bn' ? 'বুকিং' : 'Book Gas', icon: Flame },
    { id: 'home-delivery', label: lang === 'bn' ? 'ডেলিভারি' : 'Delivery', icon: Truck },
    { id: 'booking-history', label: lang === 'bn' ? 'ইতিহাস' : 'History', icon: History },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-4 border-b border-slate-200 flex items-center gap-3 shrink-0">
          <HpLogo size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {brandConfig.sidebarTitleEn}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {brandConfig.sidebarTitleBn}
            </div>
          </div>
        </div>

        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={handleBackToBrandSelect}
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'HP / Bharat স্টোর বদলান' : 'Switch HP / Bharat Store'}</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const label = tSplit(item.labelKey, lang);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors ${
                  active
                    ? 'bg-[#003B73] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{label.primary}</div>
                  {label.secondary && (
                    <div
                      className={`text-[11px] truncate ${
                        active ? 'text-sky-200' : 'text-slate-500'
                      }`}
                    >
                      {label.secondary}
                    </div>
                  )}
                </div>
                {item.id === 'ready-to-book' && stats.readyForBooking > 0 && (
                  <span
                    className={`text-xs font-mono font-bold tabular-nums ${
                      active ? 'text-emerald-200' : 'text-emerald-700'
                    }`}
                  >
                    {stats.readyForBooking}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2 shrink-0">
          <div className="px-2 py-1 text-xs">
            <p className="text-slate-500">Signed in</p>
            <p className="font-semibold text-slate-900 truncate font-mono">{displayAccount}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('logout', lang)}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <HpLogo size="sm" />
                <span className="text-sm font-bold text-slate-900 truncate">
                  {brandConfig.sidebarTitleEn}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Menu"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-3 pt-3">
              <button
                type="button"
                onClick={handleBackToBrandSelect}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'HP / Bharat স্টোর বদলান' : 'Switch HP / Bharat Store'}</span>
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const label = tSplit(item.labelKey, lang);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-left ${
                      active
                        ? 'bg-[#003B73] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{label.primary}</div>
                      {label.secondary && (
                        <div
                          className={`text-[11px] truncate ${
                            active ? 'text-sky-200' : 'text-slate-500'
                          }`}
                        >
                          {label.secondary}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-200 space-y-2">
              <div className="px-2 text-xs">
                <p className="text-slate-500">Account</p>
                <p className="font-mono font-semibold text-slate-900 truncate">
                  {displayAccount}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('logout', lang)}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Shared Sticky Store Header (Visible across all pages while scrolling) */}
        <SharedStoreHeader
          brand={selectedBrand}
          lang={lang}
          onLanguageChange={handleLanguageChange}
          todayKolkata={todayKolkata}
          activeLabelKey={activeNavItem.labelKey}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={handleNavigate}
          onBackToBrandSelect={handleBackToBrandSelect}
        />

        {/* Offline / Sync Error Banners */}
        {(isOffline || syncError) && (
          <div className="px-4 sm:px-6 pt-4 space-y-2 no-print">
            {isOffline && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'আপনি বর্তমানে অফলাইনে আছেন। ইন্টারনেট ফিরে এলে পরিবর্তনগুলো স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।'
                    : 'You are currently offline. Changes will sync automatically once internet connectivity returns.'}
                </span>
              </div>
            )}
            {syncError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-900 flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span className="break-words">{syncError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncError(null)}
                  className="text-xs font-semibold text-red-700 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1400px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardHome
              brand={selectedBrand}
              lang={lang}
              todayKolkata={todayKolkata}
              stats={stats}
              customers={customers}
              loading={selectedBrand === 'bharat' ? !customersLoaded || !bookingsLoaded : !customersLoaded}
              onNavigate={handleNavigate}
              onOpenBookModal={(customer) => setBookingModalCustomer(customer)}
              bharatPaymentSummary={selectedBrand === 'bharat' ? bharatPaymentSummary : undefined}
              onNavigateBharatPayment={
                selectedBrand === 'bharat' ? handleNavigateBharatPayment : undefined
              }
            />
          )}

          {activeSection === 'new-customer' && (
            <CustomerFormView
              lang={lang}
              todayKolkata={todayKolkata}
              editingCustomer={null}
              onSave={handleSaveCustomer}
              onCancel={() => handleNavigate('dashboard')}
            />
          )}

          {(activeSection === 'customer-list' ||
            activeSection === 'ready-to-book' ||
            activeSection === 'already-booked' ||
            activeSection === 'gas-booking' ||
            activeSection === 'home-delivery' ||
            activeSection === 'gas-received') && (
            <CustomerListView
              brand={selectedBrand}
              mode={activeSection}
              lang={lang}
              todayKolkata={todayKolkata}
              customers={customers}
              loading={selectedBrand === 'bharat' ? !customersLoaded || !bookingsLoaded : !customersLoaded}
              activeFilter={customerFilter}
              onFilterChange={setCustomerFilter}
              onAddNew={() => handleNavigate('new-customer')}
              onEditCustomer={(c) => setEditingCustomer(c)}
              onDeleteCustomer={(c) => setDeletingCustomer(c)}
              onBookGas={(c) => setBookingModalCustomer(c)}
              onViewCustomerHistory={handleViewCustomerHistory}
              onToggleFlag={handleToggleFlag}
              onNavigate={handleNavigate}
              bharatDatewiseRows={selectedBrand === 'bharat' ? bharatDatewiseRows : undefined}
              bharatPaymentSummary={selectedBrand === 'bharat' ? bharatPaymentSummary : undefined}
              bharatPaymentFilter={bharatPaymentFilter}
              onBharatPaymentFilterChange={setBharatPaymentFilter}
              onEditBharatPayment={
                selectedBrand === 'bharat' ? (row) => setEditingBharatPayment(row) : undefined
              }
              onExportBharatExcel={selectedBrand === 'bharat' ? handleExportBharatExcel : undefined}
              bharatViewPreference={bharatViewPreference}
            />
          )}

          {(activeSection === 'booking-history' || activeSection === 'reports') && (
            <BookingHistoryReportsView
              brand={selectedBrand}
              mode={activeSection}
              lang={lang}
              todayKolkata={todayKolkata}
              bookings={bookings}
              customers={customers}
              loading={!bookingsLoaded}
              preselectedCustomerId={historyCustomerId}
              onClearPreselectedCustomer={() => setHistoryCustomerId(null)}
              bharatDatewiseRows={selectedBrand === 'bharat' ? bharatDatewiseRows : undefined}
              onEditBharatPayment={
                selectedBrand === 'bharat' ? (row) => setEditingBharatPayment(row) : undefined
              }
              onExportBharatExcel={selectedBrand === 'bharat' ? handleExportBharatExcel : undefined}
            />
          )}

          {activeSection === 'setup' && (
            <AuthorizedSetupView
              lang={lang}
              currentUid={user.uid}
              authorizedUsers={authorizedUsers}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center no-print"
      >
        {mobileBottomTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 ${
                active ? 'text-[#003B73]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold leading-none truncate max-w-[64px]">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <CustomerFormView
          lang={lang}
          todayKolkata={todayKolkata}
          editingCustomer={editingCustomer}
          asModal
          onSave={handleSaveCustomer}
          onCancel={() => setEditingCustomer(null)}
          onRequestDelete={(c) => setDeletingCustomer(c)}
        />
      )}

      {/* Book Gas Modal */}
      <BookGasModal
        brand={selectedBrand}
        lang={lang}
        todayKolkata={todayKolkata}
        customer={bookingModalCustomer}
        existingBookings={bookings}
        onClose={() => setBookingModalCustomer(null)}
        onConfirmBooking={handleConfirmBooking}
      />

      {/* Bharat Gas Only: Individual Booking Payment Update Modal */}
      {selectedBrand === 'bharat' && (
        <BharatPaymentModal
          lang={lang}
          todayKolkata={todayKolkata}
          bookingRow={editingBharatPayment}
          onClose={() => setEditingBharatPayment(null)}
          onSavePayment={handleSaveBharatPayment}
        />
      )}

      {/* Delete Customer Confirmation Dialog */}
      <DeleteConfirmModal
        brand={selectedBrand}
        lang={lang}
        customer={deletingCustomer}
        onClose={() => setDeletingCustomer(null)}
        onConfirmDelete={handleConfirmDelete}
      />

      {/* Subtle Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-6 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-semibold max-w-sm no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
