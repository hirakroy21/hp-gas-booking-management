import React from 'react';
import {
  UserPlus,
  Users,
  CheckCircle2,
  Clock,
  Flame,
  Truck,
  PackageCheck,
  History,
  FileSpreadsheet,
  ArrowRight,
} from 'lucide-react';
import {
  BRAND_CONFIGS,
  type BharatPaymentFilter,
  type BharatPaymentSummary,
  type CustomerFilterType,
  type CustomerRecord,
  type DashboardStats,
  type GasBrand,
  type LanguageMode,
  type NavSection,
} from '../types';
import { t, tSplit, type CopyKey } from '../lib/i18n';
import { formatDisplayDate, getBookingCycleStatus } from '../lib/dateUtils';
import { formatInrAmount } from '../lib/bharatBookingUtils';

interface DashboardHomeProps {
  brand: GasBrand;
  lang: LanguageMode;
  todayKolkata: string;
  stats: DashboardStats;
  customers: CustomerRecord[];
  loading: boolean;
  onNavigate: (section: NavSection, filter?: CustomerFilterType) => void;
  onOpenBookModal: (customer: CustomerRecord) => void;
  bharatPaymentSummary?: BharatPaymentSummary;
  onNavigateBharatPayment?: (paymentFilter: BharatPaymentFilter) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  brand,
  lang,
  todayKolkata,
  stats,
  customers,
  loading,
  onNavigate,
  onOpenBookModal,
  bharatPaymentSummary,
  onNavigateBharatPayment,
}) => {
  const brandConfig = BRAND_CONFIGS[brand];
  const readyCustomers = customers
    .filter(
      (c) =>
        getBookingCycleStatus(c.lastBookingDate, c.nextBookingDate, todayKolkata) ===
        'READY_TO_BOOK'
    )
    .slice(0, 6);

  const summaryCards: {
    key: CopyKey;
    value: number;
    tone: string;
    valueTone: string;
    onClick: () => void;
  }[] = [
    {
      key: 'statTotalCustomers',
      value: stats.totalCustomers,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-slate-900',
      onClick: () => onNavigate('customer-list', 'all'),
    },
    {
      key: 'statReadyForBooking',
      value: stats.readyForBooking,
      tone: 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-300',
      valueTone: 'text-emerald-800',
      onClick: () => onNavigate('ready-to-book'),
    },
    {
      key: 'statAlreadyBooked',
      value: stats.alreadyBooked,
      tone: 'bg-amber-50/70 border-amber-200 hover:border-amber-300',
      valueTone: 'text-amber-800',
      onClick: () => onNavigate('already-booked'),
    },
    {
      key: 'statWillTakeYes',
      value: stats.willTakeGasYes,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-[#003B73]',
      onClick: () => onNavigate('customer-list', 'will-take-yes'),
    },
    {
      key: 'statWillTakeNo',
      value: stats.willTakeGasNo,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-slate-700',
      onClick: () => onNavigate('customer-list', 'will-take-no'),
    },
    {
      key: 'statDeliveryPending',
      value: stats.homeDeliveryPending,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-orange-700',
      onClick: () => onNavigate('home-delivery'),
    },
    {
      key: 'statGasDelivered',
      value: stats.gasDelivered,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-emerald-700',
      onClick: () => onNavigate('customer-list', 'gas-delivered'),
    },
    {
      key: 'statGasNotReceived',
      value: stats.gasNotReceived,
      tone: 'bg-white border-slate-200 hover:border-slate-300',
      valueTone: 'text-rose-700',
      onClick: () => onNavigate('gas-received'),
    },
  ];

  const menuActions: {
    section: NavSection;
    labelKey: CopyKey;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }[] = [
    {
      section: 'new-customer',
      labelKey: 'navNewCustomer',
      icon: UserPlus,
      accent: 'bg-[#003B73] text-white',
    },
    {
      section: 'customer-list',
      labelKey: 'navCustomerList',
      icon: Users,
      accent: 'bg-slate-900 text-white',
    },
    {
      section: 'ready-to-book',
      labelKey: 'navReadyToBook',
      icon: CheckCircle2,
      accent: 'bg-emerald-600 text-white',
    },
    {
      section: 'already-booked',
      labelKey: 'navAlreadyBooked',
      icon: Clock,
      accent: 'bg-amber-600 text-white',
    },
    {
      section: 'gas-booking',
      labelKey: 'navGasBooking',
      icon: Flame,
      accent: 'bg-[#D91E2A] text-white',
    },
    {
      section: 'home-delivery',
      labelKey: 'navHomeDelivery',
      icon: Truck,
      accent: 'bg-sky-700 text-white',
    },
    {
      section: 'gas-received',
      labelKey: 'navGasReceived',
      icon: PackageCheck,
      accent: 'bg-teal-700 text-white',
    },
    {
      section: 'booking-history',
      labelKey: 'navBookingHistory',
      icon: History,
      accent: 'bg-indigo-700 text-white',
    },
    {
      section: 'reports',
      labelKey: 'navReports',
      icon: FileSpreadsheet,
      accent: 'bg-slate-700 text-white',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 8 Summary Cards */}
      <section aria-label="Summary Statistics" className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-700">
          {lang === 'bn'
            ? 'লাইভ সারসংক্ষেপ'
            : lang === 'en'
              ? 'Live Summary'
              : 'Live Summary / লাইভ সারসংক্ষেপ'}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {summaryCards.map((card) => {
            const label = tSplit(card.key, lang);
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                className={`text-left rounded-xl border p-4 transition-colors min-h-[104px] flex flex-col justify-between ${card.tone}`}
              >
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                    {label.primary}
                  </p>
                  {label.secondary && (
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                      {label.secondary}
                    </p>
                  )}
                </div>
                <div className="flex items-end justify-between mt-3">
                  {loading ? (
                    <div className="h-8 w-14 rounded bg-slate-200 animate-pulse" />
                  ) : (
                    <span
                      className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${card.valueTone}`}
                    >
                      {card.value}
                    </span>
                  )}
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bharat Gas Only — Live Summary Payment Quantity Counters (calculated by actual cylinder quantity) */}
        {brand === 'bharat' && bharatPaymentSummary && (
          <div className="pt-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-600">
              {lang === 'bn'
                ? 'পেমেন্ট ও বুকিং সিলিন্ডার সংখ্যা (ভারত গ্যাস)'
                : lang === 'en'
                  ? 'Payment Quantity Summary (Cylinders)'
                  : 'Payment Quantity Summary / পেমেন্ট সিলিন্ডার সংখ্যা'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              {[
                {
                  key: 'statTotalBookedQty' as CopyKey,
                  value: bharatPaymentSummary.totalBookedQuantity,
                  subtext:
                    lang === 'bn' ? 'মোট বুক করা সিলিন্ডার' : 'Total booked cylinders',
                  tone: 'bg-sky-50/80 border-sky-200 hover:border-sky-300',
                  valueTone: 'text-[#003B73]',
                  filter: 'all' as BharatPaymentFilter,
                },
                {
                  key: 'statPaymentDoneQty' as CopyKey,
                  value: bharatPaymentSummary.paymentDoneQuantity,
                  subtext: `${lang === 'bn' ? 'প্রাপ্ত' : 'Paid'}: ${formatInrAmount(
                    bharatPaymentSummary.totalPaymentAmount
                  )}`,
                  tone: 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-300',
                  valueTone: 'text-emerald-800',
                  filter: 'paid' as BharatPaymentFilter,
                },
                {
                  key: 'statPaymentDueQty' as CopyKey,
                  value: bharatPaymentSummary.paymentDueQuantity,
                  subtext:
                    lang === 'bn' ? 'পেমেন্ট বাকি (না / পেন্ডিং)' : 'Payment No / Pending',
                  tone: 'bg-rose-50/80 border-rose-200 hover:border-rose-300',
                  valueTone: 'text-rose-800',
                  filter: 'due' as BharatPaymentFilter,
                },
              ].map((card) => {
                const label = tSplit(card.key, lang);
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() =>
                      onNavigateBharatPayment
                        ? onNavigateBharatPayment(card.filter)
                        : onNavigate('customer-list', 'all')
                    }
                    className={`text-left rounded-xl border p-4 transition-colors min-h-[108px] flex flex-col justify-between ${card.tone}`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                        {label.primary}
                      </p>
                      {label.secondary && (
                        <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                          {label.secondary}
                        </p>
                      )}
                    </div>
                    <div className="flex items-end justify-between gap-2 mt-3">
                      {loading ? (
                        <div className="h-8 w-16 rounded bg-slate-200 animate-pulse" />
                      ) : (
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${card.valueTone}`}
                            >
                              {card.value}
                            </span>
                            <span className="text-xs font-semibold text-slate-600">
                              {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                            {card.subtext}
                          </p>
                        </div>
                      )}
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 9 Dashboard Navigation Options */}
      <section aria-label="Quick Actions" className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-700">
          {lang === 'bn'
            ? 'ড্যাশবোর্ড মেনু (৯টি বিকল্প)'
            : lang === 'en'
              ? 'Quick Menu (All 9 Modules)'
              : 'Quick Menu / ড্যাশবোর্ড মেনু'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {menuActions.map((item, idx) => {
            const Icon = item.icon;
            const label = tSplit(item.labelKey, lang);
            return (
              <button
                key={item.section}
                type="button"
                onClick={() => onNavigate(item.section)}
                className="group bg-white border border-slate-200 hover:border-[#003B73]/50 rounded-xl p-4 min-h-[72px] flex items-center gap-3.5 text-left transition-colors"
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono text-slate-400">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {label.primary}
                    </span>
                  </div>
                  {label.secondary && (
                    <p className="text-xs text-slate-600 truncate mt-0.5">
                      {label.secondary}
                    </p>
                  )}
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#003B73] shrink-0 transition-colors" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Ready to Book Queue Preview */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              🟢 {t('statusReadyToBook', lang)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn'
                ? '২৫ দিন পূর্ণ হয়েছে বা নতুন গ্রাহক — সরাসরি বুক গ্যাস চাপুন'
                : 'Customers due for 25-day booking today — tap Book Gas to record immediately.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ready-to-book')}
            className="text-xs sm:text-sm font-semibold text-[#003B73] hover:underline whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'সব দেখুন' : 'View All'} ({stats.readyForBooking})
          </button>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : readyCustomers.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              {customers.length === 0
                ? lang === 'bn'
                  ? 'এখনো কোনো গ্রাহক যোগ করা হয়নি।'
                  : `No customers added yet. Add your first ${brandConfig.brandNameEn} customer to begin.`
                : lang === 'bn'
                  ? 'আজ কোনো গ্রাহকের বুকিং বাকি নেই।'
                  : 'All customers are currently within their 25-day booked cycle.'}
            </p>
            {customers.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('new-customer')}
                className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#003B73] text-white text-sm font-semibold hover:bg-[#002d59]"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('addNewCustomer', lang)}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {readyCustomers.map((customer) => (
              <div
                key={customer.id}
                className="px-5 py-3.5 bg-emerald-50/55 hover:bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-bold text-slate-900 text-sm">
                      {customer.customerName}
                    </span>
                    <span className="text-xs font-mono text-slate-600">
                      #{customer.consumerNumber}
                    </span>
                    {customer.mobileNumber && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-xs font-mono text-slate-600">
                          {customer.mobileNumber}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 mt-1">
                    <span>
                      {tSplit('nextBookingDate', lang).primary}:{' '}
                      <strong className="font-mono text-emerald-800">
                        {customer.nextBookingDate
                          ? formatDisplayDate(customer.nextBookingDate, lang)
                          : lang === 'bn'
                            ? 'আজ প্রস্তুত'
                            : 'Ready Now'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {tSplit('willTakeGas', lang).primary}:{' '}
                      <strong>{customer.willTakeGas ? t('yes', lang) : t('no', lang)}</strong>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBookModal(customer)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5"
                >
                  <Flame className="w-4 h-4" />
                  <span>{tSplit('bookGas', lang).primary}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
