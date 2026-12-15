import React from 'react';
import { ArrowRight, Calendar, Flame, LogOut } from 'lucide-react';
import type { GasBrand, LanguageMode } from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import { HpLogo } from './HpLogo';
import { BlueDiamondBannerBackdrop } from './BlueDiamondBannerBackdrop';

interface BrandSelectionScreenProps {
  lang: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  todayKolkata: string;
  displayAccount: string;
  onSelectBrand: (brand: GasBrand) => void;
  onLogout: () => void;
}

const BharatLogo: React.FC = () => (
  <div
    className="w-12 h-12 rounded-xl bg-[#005BAC] flex items-center justify-center shrink-0 overflow-hidden shadow-xs"
    aria-hidden="true"
  >
    <svg viewBox="0 0 40 40" className="w-full h-full" fill="none">
      <rect width="40" height="40" rx="10" fill="#005BAC" />
      <path
        d="M20 7C16.2 12.1 12.5 16.5 12.5 22C12.5 26.4 15.9 29.8 20 29.8C24.1 29.8 27.5 26.4 27.5 22C27.5 16.5 23.8 12.1 20 7Z"
        fill="#F59E0B"
      />
      <path
        d="M20 14.5C18.2 17.2 16.5 19.6 16.5 22.3C16.5 24.4 18.1 26.1 20 26.1C21.9 26.1 23.5 24.4 23.5 22.3C23.5 19.6 21.8 17.2 20 14.5Z"
        fill="#FFFFFF"
      />
      <rect x="11" y="32" width="18" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.95" />
    </svg>
  </div>
);

export const BrandSelectionScreen: React.FC<BrandSelectionScreenProps> = ({
  lang,
  onLanguageChange,
  todayKolkata,
  displayAccount,
  onSelectBrand,
  onLogout,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Shared Glossy Blue Diamond Sticky Top Banner */}
      <header className="sticky top-0 z-30 w-full shadow-md">
        <div className="relative overflow-hidden border-b border-sky-300/70">
          <BlueDiamondBannerBackdrop />

          <div className="relative z-10 max-w-6xl mx-auto px-4 pt-3 pb-0 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/20">
              <div className="flex items-center gap-2 text-xs text-sky-100 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                <span className="font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                  {formatDisplayDate(todayKolkata, lang)}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-sky-200/80">
                  ·
                </span>
                <span className="hidden sm:inline truncate font-mono text-sky-100">
                  {displayAccount}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-0.5 p-0.5 bg-[#021B4D]/35 backdrop-blur-sm border border-white/25 rounded-lg">
                  {(['both', 'bn', 'en'] as LanguageMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onLanguageChange(mode)}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                        lang === mode
                          ? 'bg-white text-[#003B73] shadow-xs'
                          : 'text-sky-100 hover:text-white'
                      }`}
                    >
                      {mode === 'both' ? 'EN+বাং' : mode === 'bn' ? 'বাংলা' : 'EN'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[34px] px-3 rounded-lg border border-white/35 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('logout', lang)}</span>
                </button>
              </div>
            </div>

            <div className="pt-2.5 flex items-end gap-4 sm:gap-6">
              <div className="shrink-0 flex items-end self-end select-none">
                <img
                  src="/assets/aistudio/hirak_portrait_cutout.png"
                  alt="HIRAK GAS STORE"
                  referrerPolicy="no-referrer"
                  className="h-24 sm:h-28 lg:h-32 w-auto max-w-none object-contain object-bottom drop-shadow-[0_12px_18px_rgba(1,14,46,0.55)] drop-shadow-[0_2px_6px_rgba(56,189,248,0.35)]"
                />
              </div>

              <div className="pb-3.5 sm:pb-4 self-center space-y-1 min-w-0">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(2,18,56,0.6)]">
                  HIRAK GAS STORE
                </h1>
                <p className="text-xs sm:text-sm text-sky-50/95 font-medium drop-shadow-[0_1px_3px_rgba(2,18,56,0.45)]">
                  {lang === 'bn'
                    ? 'আপনার গ্যাস স্টোর নির্বাচন করুন — এইচপি গ্যাস অথবা ভারত গ্যাস'
                    : lang === 'en'
                      ? 'Select your gas store section to manage customers, bookings, deliveries, and reports.'
                      : 'Select your gas store / আপনার গ্যাস স্টোর নির্বাচন করুন'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Selection Body */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {lang === 'bn'
                ? 'কোন গ্যাস ড্যাশবোর্ড খুলতে চান?'
                : lang === 'en'
                  ? 'Choose Gas Management Dashboard'
                  : 'Choose Gas Dashboard / গ্যাস ড্যাশবোর্ড নির্বাচন করুন'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {lang === 'bn'
                ? 'এইচপি গ্যাস এবং ভারত গ্যাসের সমস্ত গ্রাহক, বুকিং এবং রিপোর্ট সম্পূর্ণ আলাদাভাবে সংরক্ষিত।'
                : 'HP Gas and Bharat Gas maintain completely separate customer lists, 25-day booking cycles, delivery records, and reports.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {/* HP GAS Button Card */}
            <button
              type="button"
              onClick={() => onSelectBrand('hp')}
              className="group text-left bg-white border-2 border-slate-200 hover:border-[#003B73] rounded-2xl p-6 sm:p-8 transition-all shadow-xs hover:shadow-md flex flex-col justify-between min-h-[240px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#003B73]/25"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <HpLogo size="lg" />
                  <span className="text-xs font-semibold text-[#003B73] flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#D91E2A]" />
                    <span>এইচপি গ্যাস</span>
                  </span>
                </div>

                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#003B73] tracking-tight">
                    HP GAS
                  </div>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    HIRAK HP GAS STORE
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                    {lang === 'bn'
                      ? 'সকল বিদ্যমান এইচপি গ্যাস গ্রাহক, ২৫ দিনের স্বয়ংক্রিয় বুকিং, হোম ডেলিভারি ও রিপোর্ট পরিচালনা করুন।'
                      : 'Open your existing HP Gas dashboard with all saved customers, 25-day bookings, delivery tracking, and reports.'}
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-[#003B73]">
                <span>
                  {lang === 'bn'
                    ? 'এইচপি গ্যাস ড্যাশবোর্ড খুলুন'
                    : lang === 'en'
                      ? 'Open HP Gas Dashboard'
                      : 'Open HP Gas / খুলুন'}
                </span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>

            {/* BHARAT GAS Button Card */}
            <button
              type="button"
              onClick={() => onSelectBrand('bharat')}
              className="group text-left bg-white border-2 border-slate-200 hover:border-[#005BAC] rounded-2xl p-6 sm:p-8 transition-all shadow-xs hover:shadow-md flex flex-col justify-between min-h-[240px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#005BAC]/25"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <BharatLogo />
                  <span className="text-xs font-semibold text-[#005BAC] flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    <span>ভারত গ্যাস</span>
                  </span>
                </div>

                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#005BAC] tracking-tight">
                    BHARAT GAS
                  </div>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    HIRAK BHARAT GAS STORE
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                    {lang === 'bn'
                      ? 'ভারত গ্যাসের আলাদা গ্রাহক তালিকা, ২৫ দিনের বুকিং চক্র, হোম ডেলিভারি, গ্যাস প্রাপ্তি ও রিপোর্ট পরিচালনা করুন।'
                      : 'Open the dedicated Bharat Gas dashboard with separate customer records, 25-day bookings, deliveries, and reports.'}
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-[#005BAC]">
                <span>
                  {lang === 'bn'
                    ? 'ভারত গ্যাস ড্যাশবোর্ড খুলুন'
                    : lang === 'en'
                      ? 'Open Bharat Gas Dashboard'
                      : 'Open Bharat Gas / খুলুন'}
                </span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
