import React from 'react';
import { ArrowLeft, Calendar, Flame, Menu, UserPlus } from 'lucide-react';
import { BRAND_CONFIGS, type GasBrand, type LanguageMode, type NavSection } from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { t, tSplit, type CopyKey } from '../lib/i18n';
import { BlueDiamondBannerBackdrop } from './BlueDiamondBannerBackdrop';

interface SharedStoreHeaderProps {
  brand: GasBrand;
  lang: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  todayKolkata: string;
  activeLabelKey: CopyKey;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection) => void;
  onBackToBrandSelect: () => void;
}

export const SharedStoreHeader: React.FC<SharedStoreHeaderProps> = ({
  brand,
  lang,
  onLanguageChange,
  todayKolkata,
  activeLabelKey,
  onOpenMobileMenu,
  onNavigate,
  onBackToBrandSelect,
}) => {
  const brandConfig = BRAND_CONFIGS[brand];

  return (
    <header className="sticky top-0 z-30 w-full no-print shadow-md">
      <div className="relative overflow-hidden border-b border-sky-300/70">
        <BlueDiamondBannerBackdrop />

        {/* Foreground Content */}
        <div className="relative z-10 max-w-[1400px] mx-auto px-3 pt-2.5 pb-0 sm:px-6 sm:pt-3 lg:px-7">
          {/* Compact Top Utility Row (Mobile Menu + Back to Stores + Active Page + Language Switcher) */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/20">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onOpenMobileMenu}
                aria-label="Open Navigation"
                className="lg:hidden min-w-[36px] min-h-[36px] -ml-1 rounded-lg flex items-center justify-center text-white hover:bg-white/15 shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onBackToBrandSelect}
                className="min-h-[32px] px-2.5 rounded-lg border border-white/35 bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'স্টোর নির্বাচন' : 'Switch Store'}</span>
              </button>
              <span aria-hidden="true" className="text-sky-200/80 text-xs hidden xs:inline">
                ·
              </span>
              <span className="text-xs font-semibold text-white truncate">
                {tSplit(activeLabelKey, lang).primary}
              </span>
              <span aria-hidden="true" className="hidden md:inline text-sky-200/80 text-xs">
                ·
              </span>
              <span className="hidden md:inline-flex items-center gap-1 text-xs text-sky-100 whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-cyan-200" />
                <span className="font-mono tabular-nums font-semibold text-white">
                  {formatDisplayDate(todayKolkata, lang)}
                </span>
                <span aria-hidden="true" className="text-sky-200/80">
                  ·
                </span>
                <span>{t('timezoneLabel', lang)}</span>
              </span>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-[#021B4D]/35 backdrop-blur-sm border border-white/25 rounded-lg shrink-0">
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
          </div>

          {/* Main Banner Row (Existing 3D Transparent Portrait + Store Title + Header Buttons) */}
          <div className="pt-2 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
            <div className="flex items-end gap-3 sm:gap-5 lg:gap-6 min-w-0">
              <div className="shrink-0 flex items-end self-end select-none">
                <img
                  src="/assets/aistudio/hirak_portrait_cutout.png"
                  alt={brandConfig.storeTitle}
                  referrerPolicy="no-referrer"
                  className="h-24 sm:h-28 lg:h-32 w-auto max-w-none object-contain object-bottom drop-shadow-[0_12px_18px_rgba(1,14,46,0.55)] drop-shadow-[0_2px_6px_rgba(56,189,248,0.35)]"
                />
              </div>

              <div className="space-y-1 min-w-0 pb-2.5 sm:pb-3.5 self-center">
                <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(2,18,56,0.6)]">
                  {brandConfig.storeTitle}
                </h1>
                <div className="flex md:hidden flex-wrap items-center gap-x-1.5 text-[11px] text-sky-100">
                  <Calendar className="w-3 h-3 text-cyan-200" />
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {formatDisplayDate(todayKolkata, 'en')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>IST</span>
                </div>
                <p className="hidden md:block text-xs sm:text-sm text-sky-50/95 font-medium max-w-2xl drop-shadow-[0_1px_3px_rgba(2,18,56,0.45)]">
                  {brand === 'bharat'
                    ? lang === 'bn'
                      ? '২৫ দিনের ব্যবধান শুধুমাত্র দোকানের অভ্যন্তরীণ অনুস্মারকের জন্য, এটি সরকারি ভারত গ্যাসের নিয়ম নয়।'
                      : lang === 'en'
                        ? 'The 25-day interval is only for internal shop reminders, not an official Bharat Gas eligibility rule.'
                        : 'The 25-day interval is only for internal shop reminders, not an official Bharat Gas eligibility rule. / ২৫ দিনের ব্যবধান শুধুমাত্র দোকানের অভ্যন্তরীণ অনুস্মারকের জন্য।'
                    : t('cycleNotice', lang)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pb-2.5 sm:pb-3.5 lg:self-center">
              <button
                type="button"
                onClick={() => onNavigate('new-customer')}
                className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-white text-[#003B73] text-xs sm:text-sm font-bold hover:bg-sky-50 transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                <span>{tSplit('addNewCustomer', lang).primary}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gas-booking')}
                className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-white/45 bg-white/15 backdrop-blur-md text-white text-xs sm:text-sm font-semibold hover:bg-white/25 transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shadow-sm"
              >
                <Flame className="w-4 h-4 text-amber-300" />
                <span>{tSplit('navGasBooking', lang).primary}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
