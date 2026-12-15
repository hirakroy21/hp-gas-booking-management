import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Calendar,
  CheckCircle2,
  Cylinder,
  LogOut,
  Package,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CYLINDER_SIZE_OPTIONS,
  type CylinderSizeKey,
  type CylinderStockEntry,
  type CylinderStockEntryInput,
  type LanguageMode,
} from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import {
  computeCylinderStockBySize,
  createCylinderStockEntry,
  deleteCylinderStockEntry,
  subscribeCylinderStockEntries,
  updateCylinderStockEntry,
} from '../services/extraModulesService';
import { BlueDiamondBannerBackdrop } from './BlueDiamondBannerBackdrop';

interface GasCylinderCalculationViewProps {
  lang: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  todayKolkata: string;
  displayAccount: string;
  onBackHome: () => void;
  onLogout: () => void;
}

type CategoryFilter = 'all' | CylinderSizeKey;

const SIZE_ACCENT: Record<
  CylinderSizeKey,
  { border: string; activeBg: string; badgeBg: string; text: string }
> = {
  '5kg': {
    border: 'border-sky-200 hover:border-sky-400',
    activeBg: 'ring-2 ring-sky-500 border-sky-500 bg-sky-50/40',
    badgeBg: 'bg-sky-100 text-sky-900 border-sky-200',
    text: 'text-sky-800',
  },
  '10kg': {
    border: 'border-indigo-200 hover:border-indigo-400',
    activeBg: 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-50/40',
    badgeBg: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    text: 'text-indigo-800',
  },
  '14.2kg': {
    border: 'border-red-200 hover:border-red-400',
    activeBg: 'ring-2 ring-[#D91E2A] border-[#D91E2A] bg-red-50/40',
    badgeBg: 'bg-red-100 text-red-900 border-red-200',
    text: 'text-[#D91E2A]',
  },
  '19kg': {
    border: 'border-blue-200 hover:border-blue-400',
    activeBg: 'ring-2 ring-[#003B73] border-[#003B73] bg-blue-50/40',
    badgeBg: 'bg-blue-100 text-[#003B73] border-blue-200',
    text: 'text-[#003B73]',
  },
};

function getSizeConfig(size: CylinderSizeKey) {
  return (
    CYLINDER_SIZE_OPTIONS.find((item) => item.key === size) ?? CYLINDER_SIZE_OPTIONS[2]
  );
}

export const GasCylinderCalculationView: React.FC<GasCylinderCalculationViewProps> = ({
  lang,
  onLanguageChange,
  todayKolkata,
  displayAccount,
  onBackHome,
  onLogout,
}) => {
  const [entries, setEntries] = useState<CylinderStockEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [cylinderSize, setCylinderSize] = useState<CylinderSizeKey>('14.2kg');
  const [addQtyStr, setAddQtyStr] = useState('');
  const [soldQtyStr, setSoldQtyStr] = useState('');
  const [date, setDate] = useState(todayKolkata);
  const [note, setNote] = useState('');
  const [editingEntry, setEditingEntry] = useState<CylinderStockEntry | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // History filters
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<CylinderStockEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Feedback messages
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeCylinderStockEntries(
      (data) => {
        setEntries(data);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!successMsg) return;
    const timer = window.setTimeout(() => setSuccessMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMsg]);

  useEffect(() => {
    if (!editingEntry && !date) {
      setDate(todayKolkata);
    }
  }, [editingEntry, date, todayKolkata]);

  // Stock calculations per cylinder category
  const stockBySize = useMemo(() => computeCylinderStockBySize(entries), [entries]);

  // Overall totals across all 4 cylinder categories
  const overallSummary = useMemo(() => {
    let totalCylinders = 0;
    let totalSoldOut = 0;
    let remainingCylinders = 0;

    for (const option of CYLINDER_SIZE_OPTIONS) {
      const bucket = stockBySize[option.key];
      totalCylinders += bucket.totalAdded;
      totalSoldOut += bucket.totalSoldOut;
      remainingCylinders += bucket.remaining;
    }

    return {
      totalCylinders,
      totalSoldOut,
      remainingCylinders,
    };
  }, [stockBySize]);

  // Live preview of Remaining Cylinder for selected category (and negative-stock check)
  const parsedAdd = addQtyStr.trim() === '' ? 0 : Number(addQtyStr);
  const parsedSold = soldQtyStr.trim() === '' ? 0 : Number(soldQtyStr);

  const hasInvalidQuantity =
    (addQtyStr.trim() !== '' && (!Number.isInteger(parsedAdd) || parsedAdd < 0)) ||
    (soldQtyStr.trim() !== '' && (!Number.isInteger(parsedSold) || parsedSold < 0));

  const projectedCheck = useMemo(() => {
    const safeAdd = Number.isInteger(parsedAdd) && parsedAdd >= 0 ? parsedAdd : 0;
    const safeSold = Number.isInteger(parsedSold) && parsedSold >= 0 ? parsedSold : 0;

    const baseEntries = editingEntry
      ? entries.filter((item) => item.id !== editingEntry.id)
      : entries;
    const baseBySize = computeCylinderStockBySize(baseEntries);

    const selectedBase = baseBySize[cylinderSize];
    const projectedTotalAdded = selectedBase.totalAdded + safeAdd;
    const projectedTotalSold = selectedBase.totalSoldOut + safeSold;
    const projectedRemaining = projectedTotalAdded - projectedTotalSold;

    // If editing changed cylinderSize, also ensure the old size does not drop below 0
    let oldSizeBecomesNegative = false;
    let oldSizeRemaining = 0;
    if (editingEntry && editingEntry.cylinderSize !== cylinderSize) {
      oldSizeRemaining = baseBySize[editingEntry.cylinderSize].remaining;
      oldSizeBecomesNegative = oldSizeRemaining < 0;
    }

    return {
      currentRemaining: stockBySize[cylinderSize].remaining,
      projectedTotalAdded,
      projectedTotalSold,
      projectedRemaining,
      wouldBeNegative: projectedRemaining < 0 || oldSizeBecomesNegative,
      oldSizeBecomesNegative,
      oldSizeRemaining,
    };
  }, [entries, editingEntry, cylinderSize, parsedAdd, parsedSold, stockBySize]);

  // Date-wise grouped history (newest date first)
  const filteredDateGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.cylinderSize !== categoryFilter) return false;
      if (!q) return true;
      const cfg = getSizeConfig(entry.cylinderSize);
      return (
        entry.date.includes(q) ||
        entry.note.toLowerCase().includes(q) ||
        cfg.labelEn.toLowerCase().includes(q) ||
        cfg.labelBn.toLowerCase().includes(q)
      );
    });

    const groupsMap = new Map<
      string,
      {
        date: string;
        entries: CylinderStockEntry[];
        dayAdded: number;
        daySold: number;
      }
    >();

    for (const entry of filtered) {
      const existing = groupsMap.get(entry.date);
      if (existing) {
        existing.entries.push(entry);
        existing.dayAdded += entry.addQuantity;
        existing.daySold += entry.soldQuantity;
      } else {
        groupsMap.set(entry.date, {
          date: entry.date,
          entries: [entry],
          dayAdded: entry.addQuantity,
          daySold: entry.soldQuantity,
        });
      }
    }

    return Array.from(groupsMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, categoryFilter, searchQuery]);

  const resetForm = (keepSelectedSize = true) => {
    setEditingEntry(null);
    if (!keepSelectedSize) {
      setCylinderSize('14.2kg');
    }
    setAddQtyStr('');
    setSoldQtyStr('');
    setDate(todayKolkata);
    setNote('');
    setErrorMsg(null);
  };

  const handleSelectCategoryCard = (size: CylinderSizeKey) => {
    setCylinderSize(size);
    setCategoryFilter((prev) => (prev === size ? 'all' : size));
  };

  const handleStartEdit = (entry: CylinderStockEntry) => {
    setEditingEntry(entry);
    setCylinderSize(entry.cylinderSize);
    setAddQtyStr(entry.addQuantity > 0 ? String(entry.addQuantity) : '0');
    setSoldQtyStr(entry.soldQuantity > 0 ? String(entry.soldQuantity) : '0');
    setDate(entry.date);
    setNote(entry.note);
    setErrorMsg(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (hasInvalidQuantity) {
      setErrorMsg(
        lang === 'bn'
          ? 'সিলিন্ডারের সংখ্যা ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।'
          : 'Cylinder quantities must be non-negative whole numbers.'
      );
      return;
    }

    const addQuantity = addQtyStr.trim() === '' ? 0 : parsedAdd;
    const soldQuantity = soldQtyStr.trim() === '' ? 0 : parsedSold;

    if (addQuantity + soldQuantity < 1) {
      setErrorMsg(
        lang === 'bn'
          ? 'অন্তত Add Cylinder অথবা Sold / Out Cylinder এ ১ বা তার বেশি সংখ্যা দিন।'
          : 'Enter at least 1 cylinder in Add Cylinder or Sold / Out Cylinder.'
      );
      return;
    }

    if (!date) {
      setErrorMsg(
        lang === 'bn' ? 'অনুগ্রহ করে তারিখ নির্বাচন করুন।' : 'Please choose a Date.'
      );
      return;
    }

    if (projectedCheck.wouldBeNegative) {
      setErrorMsg(
        projectedCheck.oldSizeBecomesNegative && editingEntry
          ? `Cannot change category: remaining stock for ${getSizeConfig(editingEntry.cylinderSize).labelEn} would become negative (${projectedCheck.oldSizeRemaining}).`
          : lang === 'bn'
            ? `${getSizeConfig(cylinderSize).labelBn}-এর অবশিষ্ট স্টক ঋণাত্মক (নেগেটিভ) হতে পারবে না।`
            : `Remaining stock for ${getSizeConfig(cylinderSize).labelEn} cannot become negative.`
      );
      return;
    }

    const payload: CylinderStockEntryInput = {
      cylinderSize,
      addQuantity,
      soldQuantity,
      date,
      note,
    };

    setSubmitting(true);
    try {
      const cfg = getSizeConfig(cylinderSize);
      if (editingEntry) {
        await updateCylinderStockEntry(editingEntry.id, payload, entries);
        setSuccessMsg(
          lang === 'bn'
            ? `${cfg.labelBn} স্টক এন্ট্রি সফলভাবে আপডেট হয়েছে।`
            : `Updated ${cfg.labelEn} stock transaction successfully.`
        );
      } else {
        await createCylinderStockEntry(payload, entries);
        setSuccessMsg(
          lang === 'bn'
            ? `${cfg.labelBn} স্টক এন্ট্রি সফলভাবে সংরক্ষিত হয়েছে।`
            : `Saved ${cfg.labelEn} stock transaction successfully.`
        );
      }
      resetForm(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save cylinder stock entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteCylinderStockEntry(deleteTarget.id, entries);
      if (editingEntry?.id === deleteTarget.id) {
        resetForm(true);
      }
      const cfg = getSizeConfig(deleteTarget.cylinderSize);
      setSuccessMsg(
        lang === 'bn'
          ? `${cfg.labelBn} (${formatDisplayDate(deleteTarget.date, lang)}) স্টক এন্ট্রি মুছে ফেলা হয়েছে।`
          : `Deleted ${cfg.labelEn} stock entry from ${formatDisplayDate(deleteTarget.date, lang)}.`
      );
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete stock entry.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Shared Glossy Blue Diamond Sticky Top Banner */}
      <header className="sticky top-0 z-30 w-full shadow-md no-print">
        <div className="relative overflow-hidden border-b border-sky-300/70">
          <BlueDiamondBannerBackdrop />

          <div className="relative z-10 max-w-6xl mx-auto px-4 pt-3 pb-0 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/20">
              <div className="flex items-center gap-2 text-xs text-sky-100 min-w-0">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="min-h-[32px] px-2.5 rounded-lg border border-white/35 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'হোম পেজ' : 'Home'}</span>
                </button>
                <span aria-hidden="true" className="hidden sm:inline text-sky-200/80">
                  ·
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-cyan-200" />
                  {formatDisplayDate(todayKolkata, lang)}
                </span>
                <span aria-hidden="true" className="hidden md:inline text-sky-200/80">
                  ·
                </span>
                <span className="hidden md:inline truncate font-mono text-sky-100">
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

              <div className="pb-3 sm:pb-4 self-center space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-cyan-100">
                  <Cylinder className="w-3.5 h-3.5 text-cyan-200" />
                  <span>HIRAK GAS STORE</span>
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(2,18,56,0.6)]">
                  Gas Cylinder Calculation
                </h1>
                <p className="text-xs sm:text-sm text-sky-50/95 font-medium drop-shadow-[0_1px_3px_rgba(2,18,56,0.45)]">
                  {lang === 'bn'
                    ? '৫ কেজি, ১০ কেজি, ১৪.২ কেজি ও ১৯ কেজি গ্যাস সিলিন্ডার স্টক ও বিক্রয়ের হিসাব'
                    : lang === 'en'
                      ? 'Automatic cylinder stock tracking for 5 KG, 10 KG, 14.2 KG, and 19 KG gas cylinders.'
                      : '5 KG · 10 KG · 14.2 KG · 19 KG Cylinder Stock & Sales / গ্যাস সিলিন্ডার হিসাব'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Feedback Alerts */}
        {successMsg && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              aria-label="Dismiss success message"
              className="text-emerald-700 hover:text-emerald-900 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="break-words">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error message"
              className="text-red-700 hover:text-red-900 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Overall Cylinder Summary: Total Cylinders, Total Sold / Out, Remaining Cylinders */}
        <section aria-label="Overall Cylinder Stock Summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                {lang === 'bn'
                  ? 'মোট সিলিন্ডার (Total Cylinders)'
                  : lang === 'en'
                    ? 'Total Cylinders'
                    : 'Total Cylinders / মোট সিলিন্ডার'}
              </span>
              <Package className="w-4 h-4 text-[#003B73]" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#003B73] font-mono tabular-nums">
              {overallSummary.totalCylinders.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'bn' ? 'সব ক্যাটাগরির মোট প্রাপ্ত স্টক' : 'Total added across all 4 sizes'}
            </p>
          </div>

          <div className="bg-white border border-amber-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-800">
                {lang === 'bn'
                  ? 'মোট বিক্রি / আউট (Total Sold / Out)'
                  : lang === 'en'
                    ? 'Total Sold / Out'
                    : 'Total Sold / Out / মোট বিক্রি'}
              </span>
              <ArrowUpCircle className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
              {overallSummary.totalSoldOut.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-xs text-amber-800/80">
              {lang === 'bn' ? 'মোট বিক্রিত বা প্রদত্ত সিলিন্ডার' : 'Total cylinders sold or taken out'}
            </p>
          </div>

          <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-800">
                {lang === 'bn'
                  ? 'অবশিষ্ট সিলিন্ডার (Remaining Cylinders)'
                  : lang === 'en'
                    ? 'Remaining Cylinders'
                    : 'Remaining Cylinders / অবশিষ্ট স্টক'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {overallSummary.remainingCylinders.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-xs text-emerald-700/80">
              {lang === 'bn' ? 'বর্তমানে দোকানে উপলব্ধ' : 'Available cylinders in stock'}
            </p>
          </div>
        </section>

        {/* 4 Category Cards: 5 KG, 10 KG, 14.2 KG, 19 KG */}
        <section aria-label="Cylinder Categories" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {lang === 'bn'
                ? 'সিলিন্ডার ক্যাটাগরি অনুযায়ী স্টক (ক্লিক করে ফিল্টার করুন)'
                : 'Stock by Cylinder Size (Click a category to select & filter)'}
            </h2>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs font-bold text-[#003B73] hover:underline"
              >
                {lang === 'bn' ? 'সব ক্যাটাগরি দেখুন' : 'Show All Sizes'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CYLINDER_SIZE_OPTIONS.map((option) => {
              const bucket = stockBySize[option.key];
              const accent = SIZE_ACCENT[option.key];
              const isSelected = categoryFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => handleSelectCategoryCard(option.key)}
                  className={`text-left bg-white border-2 rounded-2xl p-4 transition-all shadow-xs ${
                    isSelected ? accent.activeBg : accent.border
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold px-2 py-0.5 rounded-md border ${accent.badgeBg}`}
                    >
                      {option.shortLabel}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {bucket.entryCount}{' '}
                      {lang === 'bn' ? 'এন্ট্রি' : bucket.entryCount === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  <div className={`mt-2.5 text-sm font-extrabold ${accent.text}`}>
                    {option.labelEn}
                  </div>
                  {lang !== 'en' && (
                    <div className="text-xs text-slate-500">{option.labelBn}</div>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[10px] font-semibold text-slate-500">Total</div>
                      <div className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                        {bucket.totalAdded}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-amber-700">Sold / Out</div>
                      <div className="text-sm font-mono font-bold text-amber-700 tabular-nums">
                        {bucket.totalSoldOut}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-emerald-700">Remaining</div>
                      <div className="text-sm font-mono font-extrabold text-emerald-700 tabular-nums">
                        {bucket.remaining}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cylinder Stock Transaction Form */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {editingEntry
                  ? lang === 'bn'
                    ? 'সিলিন্ডার স্টক এন্ট্রি এডিট করুন'
                    : 'Edit Cylinder Stock Transaction'
                  : lang === 'bn'
                    ? 'নতুন সিলিন্ডার স্টক / বিক্রয় এন্ট্রি'
                    : 'Add Cylinder Stock / Record Sold or Out'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'সিলিন্ডারের ধরন নির্বাচন করে নতুন যোগ বা বিক্রি/আউট লিখুন — অবশিষ্ট স্টক স্বয়ংক্রিয়ভাবে হিসাব হবে।'
                  : 'Select cylinder category and enter Add Cylinder or Sold / Out Cylinder — Remaining Cylinder updates automatically.'}
              </p>
            </div>
            {editingEntry && (
              <button
                type="button"
                onClick={() => resetForm(true)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'এডিট বাতিল' : 'Cancel Edit'}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
            {/* Cylinder Category Selector */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-2">
                {lang === 'bn'
                  ? 'সিলিন্ডার ক্যাটাগরি নির্বাচন করুন'
                  : 'Select Gas Cylinder Category'}{' '}
                <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {CYLINDER_SIZE_OPTIONS.map((option) => {
                  const active = cylinderSize === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setCylinderSize(option.key)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border-2 text-left transition-colors ${
                        active
                          ? 'border-[#003B73] bg-[#003B73] text-white shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-extrabold">{option.labelEn}</div>
                      <div
                        className={`text-[11px] font-mono ${
                          active ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        {lang === 'bn' ? 'অবশিষ্ট' : 'Rem'}: {stockBySize[option.key].remaining}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transaction Inputs: Total Cylinder (display), Add Cylinder, Sold/Out Cylinder, Remaining Cylinder (auto) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Cylinder (Read-Only Calculated) */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  Total Cylinder{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(মোট স্টক)</span>
                  )}
                </label>
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={String(projectedCheck.projectedTotalAdded)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm font-mono font-bold text-slate-800"
                />
              </div>

              {/* Add Cylinder */}
              <div>
                <label
                  htmlFor="cyl-add-qty"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  Add Cylinder{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(নতুন যোগ)</span>
                  )}
                </label>
                <input
                  id="cyl-add-qty"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  step={1}
                  value={addQtyStr}
                  onChange={(e) => setAddQtyStr(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono font-bold text-emerald-800 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* Sold / Out Cylinder */}
              <div>
                <label
                  htmlFor="cyl-sold-qty"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  Sold / Out Cylinder{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(বিক্রি / আউট)</span>
                  )}
                </label>
                <input
                  id="cyl-sold-qty"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  step={1}
                  value={soldQtyStr}
                  onChange={(e) => setSoldQtyStr(e.target.value)}
                  placeholder="0"
                  className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2 text-sm font-mono font-bold text-amber-800 focus:outline-none focus:ring-2 ${
                    projectedCheck.wouldBeNegative
                      ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                      : 'border-slate-300 focus:ring-[#003B73]/30 focus:border-[#003B73]'
                  }`}
                />
              </div>

              {/* Remaining Cylinder (Auto-Calculated) */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  Remaining Cylinder{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(অবশিষ্ট)</span>
                  )}
                </label>
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={
                    projectedCheck.projectedRemaining < 0
                      ? `${projectedCheck.projectedRemaining} (Not allowed)`
                      : String(projectedCheck.projectedRemaining)
                  }
                  className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-mono font-extrabold ${
                    projectedCheck.wouldBeNegative
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  }`}
                />
              </div>
            </div>

            {/* Date and Optional Note */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="cyl-date"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  Date{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(তারিখ)</span>
                  )}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="cyl-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="cyl-note"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  Note{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(ঐচ্ছিক বিবরণ)</span>
                  )}
                </label>
                <input
                  id="cyl-note"
                  type="text"
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ডিস্ট্রিবিউটর থেকে নতুন গাড়ি এসেছে বা দোকানে বিক্রি হয়েছে'
                      : 'Optional transaction details (e.g., new stock delivery, counter sales...)'
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>
            </div>

            {projectedCheck.wouldBeNegative && (
              <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {projectedCheck.oldSizeBecomesNegative && editingEntry
                    ? `Cannot change cylinder size: ${getSizeConfig(editingEntry.cylinderSize).labelEn} remaining stock would become ${projectedCheck.oldSizeRemaining}.`
                    : lang === 'bn'
                      ? `${getSizeConfig(cylinderSize).labelBn}-এর অবশিষ্ট স্টক ০ এর নিচে যেতে পারবে না।`
                      : `Insufficient stock: Remaining Cylinder for ${getSizeConfig(cylinderSize).labelEn} cannot go below 0.`}
                </span>
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting || hasInvalidQuantity || projectedCheck.wouldBeNegative}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002D5A] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>
                  {submitting
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : editingEntry
                      ? lang === 'bn'
                        ? 'আপডেট সংরক্ষণ করুন'
                        : 'Save Changes'
                      : lang === 'bn'
                        ? 'স্টক এন্ট্রি সংরক্ষণ করুন'
                        : 'Save Stock Entry'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => resetForm(true)}
                disabled={submitting}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors"
              >
                {editingEntry
                  ? lang === 'bn'
                    ? 'বাতিল করুন'
                    : 'Cancel'
                  : lang === 'bn'
                    ? 'রিসেট'
                    : 'Clear'}
              </button>
            </div>
          </form>
        </section>

        {/* Date-wise Transaction History */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {lang === 'bn'
                  ? 'তারিখ অনুযায়ী সিলিন্ডার লেনদেনের ইতিহাস'
                  : 'Date-wise Cylinder Transaction History'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? `মোট ${entries.length}টি স্টক লেনদেন সংরক্ষিত`
                  : `${entries.length} total saved stock transaction(s)`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'তারিখ বা নোট খুঁজুন...' : 'Search date, size, note...'}
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    categoryFilter === 'all'
                      ? 'bg-white text-[#003B73] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'bn' ? 'সব' : 'All'}
                </button>
                {CYLINDER_SIZE_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setCategoryFilter(option.key)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      categoryFilter === option.key
                        ? 'bg-white text-[#003B73] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {lang === 'bn' ? 'সিলিন্ডার স্টক লোড হচ্ছে...' : 'Loading cylinder stock history...'}
            </div>
          ) : filteredDateGroups.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">
                {entries.length === 0
                  ? lang === 'bn'
                    ? 'এখনো কোনো সিলিন্ডার স্টক এন্ট্রি যোগ করা হয়নি।'
                    : 'No cylinder stock entries recorded yet.'
                  : lang === 'bn'
                    ? 'এই ফিল্টার অনুযায়ী কোনো লেনদেন পাওয়া যায়নি।'
                    : 'No transactions match your search or category filter.'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'উপরের ফর্ম ব্যবহার করে সিলিন্ডার যোগ বা বিক্রয় রেকর্ড করুন।'
                  : 'Use the form above to add stock or record sold/outgoing cylinders.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredDateGroups.map((group) => (
                <div key={group.date} className="bg-white">
                  <div className="px-4 sm:px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                      <Calendar className="w-4 h-4 text-[#003B73]" />
                      <span className="font-mono">{formatDisplayDate(group.date, lang)}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono font-bold">
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <ArrowDownCircle className="w-3.5 h-3.5" />+{group.dayAdded}
                      </span>
                      <span className="text-amber-700 inline-flex items-center gap-1">
                        <ArrowUpCircle className="w-3.5 h-3.5" />-{group.daySold}
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {group.entries.map((entry) => {
                      const cfg = getSizeConfig(entry.cylinderSize);
                      const accent = SIZE_ACCENT[entry.cylinderSize];
                      return (
                        <div
                          key={entry.id}
                          className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs font-extrabold px-2.5 py-0.5 rounded-md border ${accent.badgeBg}`}
                              >
                                {cfg.labelEn}
                              </span>
                              {entry.addQuantity > 0 && (
                                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Add: +{entry.addQuantity}
                                </span>
                              )}
                              {entry.soldQuantity > 0 && (
                                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                  Sold / Out: -{entry.soldQuantity}
                                </span>
                              )}
                            </div>
                            {entry.note && (
                              <p className="text-xs sm:text-sm text-slate-600 break-words">
                                {entry.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(entry)}
                              className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(entry)}
                              className="min-h-[36px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-red-700">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold">
                {lang === 'bn' ? 'স্টক এন্ট্রি মুছে ফেলার নিশ্চিতকরণ' : 'Confirm Delete Stock Entry'}
              </h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিত যে এই গ্যাস সিলিন্ডার স্টক এন্ট্রিটি স্থায়ীভাবে মুছে ফেলতে চান?'
                  : 'Are you sure you want to permanently delete this cylinder stock transaction?'}
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <div className="font-bold text-slate-900">
                  {getSizeConfig(deleteTarget.cylinderSize).labelEn}
                </div>
                <div>
                  <span className="font-semibold">Date:</span>{' '}
                  {formatDisplayDate(deleteTarget.date, lang)}
                </div>
                <div className="font-mono">
                  Add: +{deleteTarget.addQuantity} · Sold / Out: -{deleteTarget.soldQuantity}
                </div>
                {deleteTarget.note && <div>Note: {deleteTarget.note}</div>}
              </div>
            </div>
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold"
              >
                {deleting
                  ? lang === 'bn'
                    ? 'মুছে ফেলা হচ্ছে...'
                    : 'Deleting...'
                  : lang === 'bn'
                    ? 'স্থায়ীভাবে মুছুন'
                    : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
