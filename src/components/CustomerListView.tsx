import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Flame,
  Pencil,
  Trash2,
  History,
  Phone,
  MapPin,
  FileSpreadsheet,
  Calendar,
  Users,
} from 'lucide-react';
import {
  BRAND_CONFIGS,
  type BharatDatewiseBookingRow,
  type BharatPaymentFilter,
  type BharatPaymentSummary,
  type CustomerFilterType,
  type CustomerRecord,
  type GasBrand,
  type LanguageMode,
  type NavSection,
} from '../types';
import { t, tSplit } from '../lib/i18n';
import {
  diffCalendarDays,
  formatDisplayDate,
  getBookingCycleStatus,
} from '../lib/dateUtils';
import { BharatDatewiseBookingList } from './BharatDatewiseBookingList';
import type { DeleteTargetCustomer } from './DeleteConfirmModal';

interface CustomerListViewProps {
  brand: GasBrand;
  mode:
    | 'customer-list'
    | 'ready-to-book'
    | 'already-booked'
    | 'gas-booking'
    | 'home-delivery'
    | 'gas-received';
  lang: LanguageMode;
  todayKolkata: string;
  customers: CustomerRecord[];
  loading: boolean;
  activeFilter: CustomerFilterType;
  onFilterChange: (filter: CustomerFilterType) => void;
  onAddNew: () => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onDeleteCustomer: (customer: DeleteTargetCustomer) => void;
  onBookGas: (customer: CustomerRecord) => void;
  onViewCustomerHistory: (customer: CustomerRecord) => void;
  onToggleFlag: (
    customerId: string,
    field: 'willTakeGas' | 'homeDelivery' | 'gasDelivered' | 'customerReceivedGas',
    nextValue: boolean
  ) => Promise<void>;
  onNavigate?: (section: NavSection) => void;
  // Bharat Gas only optional props (unused in HP Gas)
  bharatDatewiseRows?: BharatDatewiseBookingRow[];
  bharatPaymentSummary?: BharatPaymentSummary;
  bharatPaymentFilter?: BharatPaymentFilter;
  onBharatPaymentFilterChange?: (filter: BharatPaymentFilter) => void;
  onEditBharatPayment?: (row: BharatDatewiseBookingRow) => void;
  onExportBharatExcel?: () => void;
  bharatViewPreference?: 'datewise' | 'master';
}

interface InlineYesNoProps {
  value: boolean;
  disabled: boolean;
  yesLabel: string;
  noLabel: string;
  onChange: (val: boolean) => void;
}

const InlineYesNo: React.FC<InlineYesNoProps> = ({
  value,
  disabled,
  yesLabel,
  noLabel,
  onChange,
}) => (
  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 border border-slate-300/60">
    <button
      type="button"
      disabled={disabled}
      onClick={() => !value && onChange(true)}
      className={`min-h-[34px] px-2.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
        value
          ? 'bg-emerald-700 text-white'
          : 'text-slate-700 hover:text-slate-900'
      }`}
    >
      {yesLabel}
    </button>
    <button
      type="button"
      disabled={disabled}
      onClick={() => value && onChange(false)}
      className={`min-h-[34px] px-2.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
        !value
          ? 'bg-slate-800 text-white'
          : 'text-slate-700 hover:text-slate-900'
      }`}
    >
      {noLabel}
    </button>
  </div>
);

export const CustomerListView: React.FC<CustomerListViewProps> = ({
  brand,
  mode,
  lang,
  todayKolkata,
  customers,
  loading,
  activeFilter,
  onFilterChange,
  onAddNew,
  onEditCustomer,
  onDeleteCustomer,
  onBookGas,
  onViewCustomerHistory,
  onToggleFlag,
  bharatDatewiseRows,
  bharatPaymentSummary,
  bharatPaymentFilter = 'all',
  onBharatPaymentFilterChange,
  onEditBharatPayment,
  onExportBharatExcel,
  bharatViewPreference = 'datewise',
}) => {
  const brandConfig = BRAND_CONFIGS[brand];
  const isBharat = brand === 'bharat';
  const [searchQuery, setSearchQuery] = useState('');
  const [deliverySubFilter, setDeliverySubFilter] = useState<'all' | 'pending' | 'delivered'>('pending');
  const [receivedSubFilter, setReceivedSubFilter] = useState<'all' | 'not-received' | 'received'>('not-received');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [bharatListTab, setBharatListTab] = useState<'datewise' | 'master'>(
    activeFilter !== 'all' ? 'master' : bharatViewPreference
  );

  useEffect(() => {
    if (!isBharat || mode !== 'customer-list') return;
    if (activeFilter !== 'all') {
      setBharatListTab('master');
    } else {
      setBharatListTab(bharatViewPreference);
    }
  }, [isBharat, mode, activeFilter, bharatViewPreference]);

  const handleFlagClick = async (
    customerId: string,
    field: 'willTakeGas' | 'homeDelivery' | 'gasDelivered' | 'customerReceivedGas',
    nextValue: boolean
  ) => {
    const key = `${customerId}:${field}`;
    if (busyKey === key) return;
    setBusyKey(key);
    try {
      await onToggleFlag(customerId, field, nextValue);
    } finally {
      setBusyKey(null);
    }
  };

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return customers.filter((c) => {
      // Search by Customer Name, Consumer Number, Mobile Number
      if (q) {
        const matchesSearch =
          c.customerName.toLowerCase().includes(q) ||
          c.consumerNumber.toLowerCase().includes(q) ||
          c.mobileNumber.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      const cycleStatus = getBookingCycleStatus(
        c.lastBookingDate,
        c.nextBookingDate,
        todayKolkata
      );

      // Mode-level filtering
      if (mode === 'ready-to-book') {
        return cycleStatus === 'READY_TO_BOOK';
      }
      if (mode === 'already-booked') {
        return cycleStatus === 'ALREADY_BOOKED';
      }
      if (mode === 'home-delivery') {
        // Prompt: "If Yes, show the customer in the home delivery list. If No, do not mark as a home delivery customer."
        if (!c.homeDelivery) return false;
        if (deliverySubFilter === 'pending') return !c.gasDelivered;
        if (deliverySubFilter === 'delivered') return c.gasDelivered;
        return true;
      }
      if (mode === 'gas-received') {
        if (receivedSubFilter === 'not-received') return !c.customerReceivedGas;
        if (receivedSubFilter === 'received') return c.customerReceivedGas;
        return true;
      }

      // Customer List / Gas Booking filters
      switch (activeFilter) {
        case 'ready-to-book':
          return cycleStatus === 'READY_TO_BOOK';
        case 'already-booked':
          return cycleStatus === 'ALREADY_BOOKED';
        case 'will-take-yes':
          return c.willTakeGas;
        case 'will-take-no':
          return !c.willTakeGas;
        case 'home-delivery-pending':
          return c.homeDelivery && !c.gasDelivered;
        case 'gas-delivered':
          return c.gasDelivered;
        case 'gas-received':
          return c.customerReceivedGas;
        case 'gas-not-received':
          return !c.customerReceivedGas;
        default:
          return true;
      }
    });
  }, [
    customers,
    searchQuery,
    mode,
    activeFilter,
    deliverySubFilter,
    receivedSubFilter,
    todayKolkata,
  ]);

  const titleMap: Record<typeof mode, string> = {
    'customer-list': t('navCustomerList', lang),
    'ready-to-book': t('navReadyToBook', lang),
    'already-booked': t('navAlreadyBooked', lang),
    'gas-booking': t('navGasBooking', lang),
    'home-delivery': t('navHomeDelivery', lang),
    'gas-received': t('navGasReceived', lang),
  };

  const subtitleMap: Record<typeof mode, string> = {
    'customer-list':
      lang === 'bn'
        ? `সকল ${brandConfig.brandNameBn} গ্রাহক, স্বয়ংক্রিয় ২৫ দিনের স্ট্যাটাস এবং স্বাধীন হ্যাঁ/না বিকল্প।`
        : `All ${brandConfig.brandNameEn} customers with automatic 25-day booking status and independent Yes/No tracking.`,
    'ready-to-book':
      lang === 'bn'
        ? '২৫ দিন পূর্ণ হওয়া গ্রাহকেরা স্বয়ংক্রিয়ভাবে সবুজ রঙে দেখা যাচ্ছে।'
        : 'Customers whose next booking date has arrived (highlighted in light green).',
    'already-booked':
      lang === 'bn'
        ? 'ইতিমধ্যে বুক করা গ্রাহকেরা ২৫ দিন পূর্ণ না হওয়া পর্যন্ত হলুদ রঙে থাকবেন।'
        : 'Customers within their active 25-day cycle (highlighted in light yellow).',
    'gas-booking':
      lang === 'bn'
        ? 'যেকোনো গ্রাহক খুঁজে বের করে সরাসরি "গ্যাস বুক করুন" বোতামে চাপুন।'
        : 'Search any customer and tap Book Gas to record a booking date and recalculate +25 days.',
    'home-delivery':
      lang === 'bn'
        ? 'শুধুমাত্র যাদের হোম ডেলিভারি "হ্যাঁ" করা আছে তাদের তালিকা। বুকিং করলে ডেলিভারি স্বয়ংক্রিয়ভাবে হ্যাঁ হয় না।'
        : 'Showing only customers with Home Delivery = Yes. Update Gas Delivered status independently.',
    'gas-received':
      lang === 'bn'
        ? 'বুকিং ও ডেলিভারি থেকে সম্পূর্ণ আলাদাভাবে গ্রাহক গ্যাস পেয়েছেন কি না তা পরিচালনা করুন।'
        : 'Track whether each customer actually received their cylinder independently of booking & delivery.',
  };

  const listFilterButtons: { id: CustomerFilterType; label: string }[] = [
    { id: 'all', label: tSplit('filterAll', lang).primary },
    { id: 'ready-to-book', label: `🟢 ${tSplit('filterReady', lang).primary}` },
    { id: 'already-booked', label: `🟡 ${tSplit('filterBooked', lang).primary}` },
    { id: 'home-delivery-pending', label: tSplit('filterDeliveryPending', lang).primary },
    { id: 'gas-received', label: tSplit('filterGasReceived', lang).primary },
    { id: 'gas-not-received', label: tSplit('filterGasNotReceived', lang).primary },
  ];

  const yesShort = lang === 'bn' ? 'হ্যাঁ' : 'Yes';
  const noShort = lang === 'bn' ? 'না' : 'No';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{titleMap[mode]}</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">{subtitleMap[mode]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isBharat && onExportBharatExcel && (
            <button
              type="button"
              onClick={onExportBharatExcel}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{tSplit('downloadExcel', lang).primary}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddNew}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002d59] text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tSplit('addNewCustomer', lang).primary}</span>
          </button>
        </div>
      </div>

      {/* Bharat Gas Customer List Mode Switcher (Date-wise Booking & Payment List vs All Customers Master List) */}
      {isBharat && mode === 'customer-list' && bharatDatewiseRows && bharatPaymentSummary && (
        <div className="bg-white border border-slate-200 rounded-2xl p-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setBharatListTab('datewise')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              bharatListTab === 'datewise'
                ? 'bg-[#003B73] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {tSplit('datewiseBookingList', lang).primary} ({bharatDatewiseRows.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setBharatListTab('master')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              bharatListTab === 'master'
                ? 'bg-[#003B73] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {tSplit('allCustomersMaster', lang).primary} ({customers.length})
            </span>
          </button>
        </div>
      )}

      {isBharat &&
      mode === 'customer-list' &&
      bharatListTab === 'datewise' &&
      bharatDatewiseRows &&
      bharatPaymentSummary &&
      onEditBharatPayment &&
      onBharatPaymentFilterChange ? (
        <BharatDatewiseBookingList
          lang={lang}
          rows={bharatDatewiseRows}
          summary={bharatPaymentSummary}
          loading={loading}
          paymentFilter={bharatPaymentFilter}
          onPaymentFilterChange={onBharatPaymentFilterChange}
          onEditPayment={onEditBharatPayment}
          onBookGas={onBookGas}
          onEditCustomer={onEditCustomer}
          onDeleteCustomer={onDeleteCustomer}
          onViewCustomerHistory={onViewCustomerHistory}
          onSwitchToAllCustomers={() => setBharatListTab('master')}
        />
      ) : (
        <>
          {/* Search & Filter Controls */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder', lang)}
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50/60 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="text-xs sm:text-sm text-slate-600 font-medium whitespace-nowrap">
            {lang === 'bn' ? 'মোট ফলাফল:' : 'Showing:'}{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredCustomers.length}
            </strong>{' '}
            / <span className="font-mono tabular-nums">{customers.length}</span>
          </div>
        </div>

        {(mode === 'customer-list' || mode === 'gas-booking') && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {listFilterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => onFilterChange(btn.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeFilter === btn.id
                    ? 'bg-[#003B73] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
            {(activeFilter === 'will-take-yes' ||
              activeFilter === 'will-take-no' ||
              activeFilter === 'gas-delivered') && (
              <button
                type="button"
                onClick={() => onFilterChange('all')}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 text-amber-900 hover:bg-amber-200 whitespace-nowrap"
              >
                Clear Active Filter ×
              </button>
            )}
          </div>
        )}

        {mode === 'home-delivery' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {[
              { id: 'pending' as const, label: t('statDeliveryPending', lang) },
              { id: 'delivered' as const, label: t('statGasDelivered', lang) },
              { id: 'all' as const, label: lang === 'bn' ? 'সকল হোম ডেলিভারি গ্রাহক' : 'All Home Delivery Customers' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDeliverySubFilter(tab.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  deliverySubFilter === tab.id
                    ? 'bg-[#003B73] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'gas-received' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {[
              { id: 'not-received' as const, label: t('filterGasNotReceived', lang) },
              { id: 'received' as const, label: t('filterGasReceived', lang) },
              { id: 'all' as const, label: t('filterAll', lang) },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReceivedSubFilter(tab.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  receivedSubFilter === tab.id
                    ? 'bg-[#003B73] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading / Empty / Data */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-800">
            {lang === 'bn'
              ? 'কোনো গ্রাহক পাওয়া যায়নি।'
              : 'No matching customers found.'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {customers.length === 0
              ? lang === 'bn'
                ? `শুরু করতে আপনার প্রথম ${brandConfig.brandNameBn} গ্রাহক যোগ করুন।`
                : `Add your first ${brandConfig.brandNameEn} customer to start tracking bookings and deliveries.`
              : lang === 'bn'
                ? 'অন্য নাম, কনজিউমার নম্বর বা ফিল্টার চেষ্টা করুন।'
                : 'Try clearing your search or switching to another filter.'}
          </p>
          {customers.length === 0 && (
            <button
              type="button"
              onClick={onAddNew}
              className="mt-1 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#003B73] text-white text-sm font-semibold hover:bg-[#002d59]"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('addNewCustomer', lang)}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden xl:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">{tSplit('customerName', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('consumerNumber', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('mobileNumber', lang).primary}</th>
                    <th className="py-3 px-3">{tSplit('fullAddress', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('lastBookingDate', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('nextBookingDate', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('bookingStatus', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('willTakeGas', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('homeDelivery', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('gasDelivered', lang).primary}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{tSplit('customerReceivedGas', lang).primary}</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">{tSplit('actions', lang).primary}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredCustomers.map((customer) => {
                    const status = getBookingCycleStatus(
                      customer.lastBookingDate,
                      customer.nextBookingDate,
                      todayKolkata
                    );
                    const isReady = status === 'READY_TO_BOOK';
                    const daysDiff = customer.nextBookingDate
                      ? diffCalendarDays(todayKolkata, customer.nextBookingDate)
                      : null;

                    return (
                      <tr
                        key={customer.id}
                        className={`transition-colors ${
                          isReady
                            ? 'bg-emerald-50/85 hover:bg-emerald-100/75'
                            : 'bg-amber-50/85 hover:bg-amber-100/75'
                        }`}
                      >
                        <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {customer.customerName}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {customer.consumerNumber}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {customer.mobileNumber || '—'}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 max-w-[200px] truncate" title={customer.fullAddress}>
                          {customer.fullAddress || '—'}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                          {formatDisplayDate(customer.lastBookingDate, lang === 'bn' ? 'bn' : 'en')}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          <div>
                            {customer.nextBookingDate
                              ? formatDisplayDate(customer.nextBookingDate, lang === 'bn' ? 'bn' : 'en')
                              : '—'}
                          </div>
                          {daysDiff !== null && !isReady && (
                            <div className="text-[11px] font-normal text-amber-800">
                              {daysDiff}d left
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isReady ? (
                            <span className="text-xs font-bold text-emerald-800">
                              🟢 {tSplit('statusReadyToBook', lang).primary}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-amber-800">
                              🟡 {tSplit('statusAlreadyBooked', lang).primary}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <InlineYesNo
                            value={customer.willTakeGas}
                            disabled={busyKey === `${customer.id}:willTakeGas`}
                            yesLabel={yesShort}
                            noLabel={noShort}
                            onChange={(val) => handleFlagClick(customer.id, 'willTakeGas', val)}
                          />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <InlineYesNo
                            value={customer.homeDelivery}
                            disabled={busyKey === `${customer.id}:homeDelivery`}
                            yesLabel={yesShort}
                            noLabel={noShort}
                            onChange={(val) => handleFlagClick(customer.id, 'homeDelivery', val)}
                          />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <InlineYesNo
                            value={customer.gasDelivered}
                            disabled={busyKey === `${customer.id}:gasDelivered`}
                            yesLabel={yesShort}
                            noLabel={noShort}
                            onChange={(val) => handleFlagClick(customer.id, 'gasDelivered', val)}
                          />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <InlineYesNo
                            value={customer.customerReceivedGas}
                            disabled={busyKey === `${customer.id}:customerReceivedGas`}
                            yesLabel={yesShort}
                            noLabel={noShort}
                            onChange={(val) =>
                              handleFlagClick(customer.id, 'customerReceivedGas', val)
                            }
                          />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onBookGas(customer)}
                              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold text-white flex items-center gap-1 transition-colors ${
                                isReady
                                  ? 'bg-emerald-700 hover:bg-emerald-800'
                                  : 'bg-[#003B73] hover:bg-[#002d59]'
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>{tSplit('bookGas', lang).primary}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onViewCustomerHistory(customer)}
                              title={t('history', lang)}
                              aria-label="Booking History"
                              className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
                            >
                              <History className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCustomer(customer)}
                              title={t('edit', lang)}
                              aria-label="Edit Customer"
                              className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomer(customer)}
                              title={t('delete', lang)}
                              aria-label="Delete Customer"
                              className="min-w-[36px] min-h-[36px] rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Card List View */}
          <div className="xl:hidden space-y-3">
            {filteredCustomers.map((customer) => {
              const status = getBookingCycleStatus(
                customer.lastBookingDate,
                customer.nextBookingDate,
                todayKolkata
              );
              const isReady = status === 'READY_TO_BOOK';
              const daysDiff = customer.nextBookingDate
                ? diffCalendarDays(todayKolkata, customer.nextBookingDate)
                : null;

              return (
                <article
                  key={customer.id}
                  className={`rounded-2xl border p-4 space-y-3.5 ${
                    isReady
                      ? 'bg-emerald-50/90 border-emerald-200'
                      : 'bg-amber-50/90 border-amber-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 break-words">
                        {customer.customerName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700 mt-0.5">
                        <span className="font-mono font-semibold">
                          #{customer.consumerNumber}
                        </span>
                        {customer.mobileNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <a
                              href={`tel:${customer.mobileNumber}`}
                              className="font-mono inline-flex items-center gap-1 text-[#003B73] font-semibold"
                            >
                              <Phone className="w-3 h-3" />
                              {customer.mobileNumber}
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-bold ${
                          isReady ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        {isReady
                          ? `🟢 ${tSplit('statusReadyToBook', lang).primary}`
                          : `🟡 ${tSplit('statusAlreadyBooked', lang).primary}`}
                      </div>
                      {daysDiff !== null && !isReady && (
                        <div className="text-[11px] font-mono text-amber-800 mt-0.5">
                          {daysDiff} days left
                        </div>
                      )}
                    </div>
                  </div>

                  {customer.fullAddress && (
                    <p className="text-xs text-slate-700 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                      <span>{customer.fullAddress}</span>
                    </p>
                  )}

                  {/* Dates Strip */}
                  <div className="grid grid-cols-2 gap-2 bg-white/80 rounded-xl p-2.5 border border-slate-200/80 text-xs">
                    <div>
                      <span className="text-slate-500 block">
                        {tSplit('lastBookingDate', lang).primary}
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatDisplayDate(customer.lastBookingDate, lang === 'bn' ? 'bn' : 'en')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {tSplit('nextBookingDate', lang).primary}
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {customer.nextBookingDate
                          ? formatDisplayDate(customer.nextBookingDate, lang === 'bn' ? 'bn' : 'en')
                          : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Independent Yes / No Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex items-center justify-between gap-2 bg-white/80 rounded-xl px-3 py-2 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-800">
                        {tSplit('willTakeGas', lang).primary}
                      </span>
                      <InlineYesNo
                        value={customer.willTakeGas}
                        disabled={busyKey === `${customer.id}:willTakeGas`}
                        yesLabel={yesShort}
                        noLabel={noShort}
                        onChange={(val) => handleFlagClick(customer.id, 'willTakeGas', val)}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-white/80 rounded-xl px-3 py-2 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-800">
                        {tSplit('homeDelivery', lang).primary}
                      </span>
                      <InlineYesNo
                        value={customer.homeDelivery}
                        disabled={busyKey === `${customer.id}:homeDelivery`}
                        yesLabel={yesShort}
                        noLabel={noShort}
                        onChange={(val) => handleFlagClick(customer.id, 'homeDelivery', val)}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-white/80 rounded-xl px-3 py-2 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-800">
                        {tSplit('gasDelivered', lang).primary}
                      </span>
                      <InlineYesNo
                        value={customer.gasDelivered}
                        disabled={busyKey === `${customer.id}:gasDelivered`}
                        yesLabel={yesShort}
                        noLabel={noShort}
                        onChange={(val) => handleFlagClick(customer.id, 'gasDelivered', val)}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-white/80 rounded-xl px-3 py-2 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-800">
                        {tSplit('customerReceivedGas', lang).primary}
                      </span>
                      <InlineYesNo
                        value={customer.customerReceivedGas}
                        disabled={busyKey === `${customer.id}:customerReceivedGas`}
                        yesLabel={yesShort}
                        noLabel={noShort}
                        onChange={(val) =>
                          handleFlagClick(customer.id, 'customerReceivedGas', val)
                        }
                      />
                    </div>
                  </div>

                  {/* Mobile Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onBookGas(customer)}
                      className={`flex-1 min-h-[44px] px-4 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 ${
                        isReady
                          ? 'bg-emerald-700 hover:bg-emerald-800'
                          : 'bg-[#003B73] hover:bg-[#002d59]'
                      }`}
                    >
                      <Flame className="w-4 h-4" />
                      <span>{tSplit('bookGas', lang).primary}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewCustomerHistory(customer)}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1"
                    >
                      <History className="w-4 h-4" />
                      <span>{tSplit('history', lang).primary}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCustomer(customer)}
                      aria-label="Edit"
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-700 flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(customer)}
                      aria-label="Delete"
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-red-200 bg-white text-red-700 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
        </>
      )}
    </div>
  );
};
