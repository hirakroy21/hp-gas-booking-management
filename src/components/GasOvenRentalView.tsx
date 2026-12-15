import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Flame,
  IndianRupee,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  PlusCircle,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { GasOvenRentalInput, GasOvenRentalRecord, LanguageMode } from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import {
  addGasOvenRentalPayment,
  createGasOvenRental,
  deleteGasOvenRental,
  subscribeGasOvenRentals,
  updateGasOvenRental,
} from '../services/extraModulesService';
import { BlueDiamondBannerBackdrop } from './BlueDiamondBannerBackdrop';

interface GasOvenRentalViewProps {
  lang: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  todayKolkata: string;
  displayAccount: string;
  onBackHome: () => void;
  onLogout: () => void;
}

type PaymentStatusFilter = 'all' | 'due' | 'paid';

function formatInr(amount: number): string {
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const GasOvenRentalView: React.FC<GasOvenRentalViewProps> = ({
  lang,
  onLanguageChange,
  todayKolkata,
  displayAccount,
  onBackHome,
  onLogout,
}) => {
  const [records, setRecords] = useState<GasOvenRentalRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Form fields in EXACT required order:
  // 1. Note / Item Details, 2. Customer Name, 3. Mobile Number, 4. Customer Address,
  // 5. Date, 6. Total Amount (₹), 7. Paid Amount (₹), 8. Due Amount (₹) [auto]
  const [note, setNote] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [date, setDate] = useState(todayKolkata);
  const [totalAmountStr, setTotalAmountStr] = useState('');
  const [paidAmountStr, setPaidAmountStr] = useState('');

  const [editingRecord, setEditingRecord] = useState<GasOvenRentalRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Search & status filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>('all');

  // Additional payment modal state
  const [paymentModalRecord, setPaymentModalRecord] = useState<GasOvenRentalRecord | null>(null);
  const [extraPaymentStr, setExtraPaymentStr] = useState('');
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentModalError, setPaymentModalError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<GasOvenRentalRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Feedback banners
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeGasOvenRentals(
      (data) => {
        setRecords(data);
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

  // Keep default date updated when not editing
  useEffect(() => {
    if (!editingRecord && !date) {
      setDate(todayKolkata);
    }
  }, [editingRecord, date, todayKolkata]);

  const parsedTotal = totalAmountStr.trim() === '' ? 0 : Number(totalAmountStr);
  const parsedPaid = paidAmountStr.trim() === '' ? 0 : Number(paidAmountStr);
  const isNegativeAmount =
    (totalAmountStr.trim() !== '' && (!Number.isFinite(parsedTotal) || parsedTotal < 0)) ||
    (paidAmountStr.trim() !== '' && (!Number.isFinite(parsedPaid) || parsedPaid < 0));
  const isOverpayment =
    Number.isFinite(parsedTotal) &&
    Number.isFinite(parsedPaid) &&
    parsedPaid > parsedTotal;
  const calculatedDue =
    Number.isFinite(parsedTotal) && Number.isFinite(parsedPaid)
      ? Math.round(Math.max(0, parsedTotal - parsedPaid) * 100) / 100
      : 0;

  // Overall Summary Cards: Total Amount, Total Paid Amount, Total Due Amount
  const summary = useMemo(() => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let dueCustomersCount = 0;

    for (const r of records) {
      totalAmount += r.totalAmount;
      totalPaid += r.paidAmount;
      totalDue += r.dueAmount;
      if (r.dueAmount > 0) dueCustomersCount += 1;
    }

    return {
      totalAmount: Math.round(totalAmount * 100) / 100,
      totalPaid: Math.round(totalPaid * 100) / 100,
      totalDue: Math.round(totalDue * 100) / 100,
      dueCustomersCount,
      totalRecords: records.length,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter === 'due' && r.dueAmount <= 0) return false;
      if (statusFilter === 'paid' && r.dueAmount > 0) return false;
      if (!q) return true;
      return (
        r.customerName.toLowerCase().includes(q) ||
        r.mobileNumber.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q) ||
        r.customerAddress.toLowerCase().includes(q) ||
        r.date.includes(q)
      );
    });
  }, [records, searchQuery, statusFilter]);

  const resetForm = () => {
    setEditingRecord(null);
    setNote('');
    setCustomerName('');
    setMobileNumber('');
    setCustomerAddress('');
    setDate(todayKolkata);
    setTotalAmountStr('');
    setPaidAmountStr('');
    setErrorMsg(null);
  };

  const handleStartEdit = (record: GasOvenRentalRecord) => {
    setEditingRecord(record);
    setNote(record.note);
    setCustomerName(record.customerName);
    setMobileNumber(record.mobileNumber);
    setCustomerAddress(record.customerAddress);
    setDate(record.date);
    setTotalAmountStr(String(record.totalAmount));
    setPaidAmountStr(String(record.paidAmount));
    setErrorMsg(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!note.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে নোট / পণ্যের বিবরণ লিখুন।'
          : 'Please enter Note / Item Details.'
      );
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে গ্রাহকের নাম লিখুন।'
          : 'Please enter Customer Name.'
      );
      return;
    }
    if (!date) {
      setErrorMsg(
        lang === 'bn' ? 'অনুগ্রহ করে তারিখ নির্বাচন করুন।' : 'Please select a Date.'
      );
      return;
    }
    if (isNegativeAmount) {
      setErrorMsg(
        lang === 'bn'
          ? 'টাকার পরিমাণ ঋণাত্মক (নেগেটিভ) হতে পারবে না।'
          : 'Total Amount and Paid Amount cannot be negative.'
      );
      return;
    }
    if (isOverpayment) {
      setErrorMsg(
        lang === 'bn'
          ? 'প্রদত্ত টাকা মোট টাকার চেয়ে বেশি হতে পারবে না।'
          : 'Paid Amount cannot be greater than Total Amount.'
      );
      return;
    }

    const payload: GasOvenRentalInput = {
      note,
      customerName,
      mobileNumber,
      customerAddress,
      date,
      totalAmount: Number.isFinite(parsedTotal) ? parsedTotal : 0,
      paidAmount: Number.isFinite(parsedPaid) ? parsedPaid : 0,
    };

    setSubmitting(true);
    try {
      if (editingRecord) {
        await updateGasOvenRental(editingRecord.id, payload);
        setSuccessMsg(
          lang === 'bn'
            ? `"${customerName.trim()}" এর Gas Oven ভাড়া তথ্য সফলভাবে আপডেট হয়েছে।`
            : `Updated Gas Oven ভাড়া record for "${customerName.trim()}".`
        );
      } else {
        await createGasOvenRental(payload);
        setSuccessMsg(
          lang === 'bn'
            ? `"${customerName.trim()}" এর Gas Oven ভাড়া রেকর্ড সফলভাবে সংরক্ষিত হয়েছে।`
            : `Saved Gas Oven ভাড়া record for "${customerName.trim()}".`
        );
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddPayment = (record: GasOvenRentalRecord) => {
    setPaymentModalRecord(record);
    setExtraPaymentStr('');
    setPaymentModalError(null);
  };

  const handleConfirmAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalRecord) return;
    setPaymentModalError(null);

    const amount = Number(extraPaymentStr);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentModalError(
        lang === 'bn'
          ? 'সঠিক পেমেন্ট পরিমাণ (₹০ এর বেশি) লিখুন।'
          : 'Please enter a valid payment amount greater than ₹0.'
      );
      return;
    }
    if (amount > paymentModalRecord.dueAmount + 0.001) {
      setPaymentModalError(
        lang === 'bn'
          ? `পেমেন্ট পরিমাণ বাকি টাকা (${formatInr(paymentModalRecord.dueAmount)}) এর বেশি হতে পারবে না।`
          : `Payment cannot exceed the current Due Amount (${formatInr(paymentModalRecord.dueAmount)}).`
      );
      return;
    }

    setPaymentSubmitting(true);
    try {
      const { newDueAmount } = await addGasOvenRentalPayment(
        paymentModalRecord.id,
        amount
      );
      setSuccessMsg(
        lang === 'bn'
          ? `"${paymentModalRecord.customerName}" থেকে ${formatInr(amount)} পেমেন্ট যোগ হয়েছে। বাকি: ${formatInr(newDueAmount)}`
          : `Recorded ${formatInr(amount)} payment for "${paymentModalRecord.customerName}". Remaining due: ${formatInr(newDueAmount)}.`
      );
      setPaymentModalRecord(null);
      setExtraPaymentStr('');
    } catch (err) {
      setPaymentModalError(
        err instanceof Error ? err.message : 'Failed to update payment.'
      );
    } finally {
      setPaymentSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteGasOvenRental(deleteTarget.id);
      if (editingRecord?.id === deleteTarget.id) {
        resetForm();
      }
      setSuccessMsg(
        lang === 'bn'
          ? `"${deleteTarget.customerName}" এর রেকর্ড স্থায়ীভাবে মুছে ফেলা হয়েছে।`
          : `Deleted rental record for "${deleteTarget.customerName}".`
      );
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete record.');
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
                  <Flame className="w-3.5 h-3.5 text-amber-300" />
                  <span>HIRAK GAS STORE</span>
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(2,18,56,0.6)]">
                  Gas Oven ভাড়া
                </h1>
                <p className="text-xs sm:text-sm text-sky-50/95 font-medium drop-shadow-[0_1px_3px_rgba(2,18,56,0.45)]">
                  {lang === 'bn'
                    ? 'গ্রাহকের গ্যাস ওভেন ও সিলিন্ডার ভাড়া, জমা টাকা এবং বাকি হিসাব পরিচালনা করুন'
                    : lang === 'en'
                      ? 'Track customer gas oven & cylinder rentals, item notes, payments, and due balances.'
                      : 'Customer Rental & Payment Register / গ্যাস ওভেন ভাড়া ও বাকি হিসাব'}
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

        {/* Summary Cards: Total Amount (₹), Total Paid Amount (₹), Total Due Amount (₹) */}
        <section aria-label="Gas Oven Rental Summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                {lang === 'bn'
                  ? 'মোট টাকা (₹)'
                  : lang === 'en'
                    ? 'Total Amount (₹)'
                    : 'Total Amount (₹) / মোট টাকা'}
              </span>
              <IndianRupee className="w-4 h-4 text-[#003B73]" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#003B73] font-mono tabular-nums">
              {formatInr(summary.totalAmount)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `মোট ${summary.totalRecords}টি এন্ট্রি`
                : `${summary.totalRecords} total customer record(s)`}
            </p>
          </div>

          <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-800">
                {lang === 'bn'
                  ? 'মোট জমা টাকা (₹)'
                  : lang === 'en'
                    ? 'Total Paid Amount (₹)'
                    : 'Total Paid Amount (₹) / মোট জমা'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {formatInr(summary.totalPaid)}
            </div>
            <p className="mt-1 text-xs text-emerald-700/80">
              {lang === 'bn' ? 'সংগৃহীত পেমেন্ট' : 'Collected payments'}
            </p>
          </div>

          <div className="bg-white border border-red-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-red-800">
                {lang === 'bn'
                  ? 'মোট বাকি টাকা (₹)'
                  : lang === 'en'
                    ? 'Total Due Amount (₹)'
                    : 'Total Due Amount (₹) / মোট বাকি'}
              </span>
              <AlertCircle className="w-4 h-4 text-[#D91E2A]" />
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#D91E2A] font-mono tabular-nums">
              {formatInr(summary.totalDue)}
            </div>
            <p className="mt-1 text-xs text-red-700/80">
              {lang === 'bn'
                ? `${summary.dueCustomersCount} জন গ্রাহকের টাকা বাকি`
                : `${summary.dueCustomersCount} customer(s) with pending due`}
            </p>
          </div>
        </section>

        {/* Customer Entry Form — Exact Requested Field Order (1 through 8) */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {editingRecord
                  ? lang === 'bn'
                    ? 'গ্রাহকের ভাড়া তথ্য এডিট করুন'
                    : 'Edit Customer Rental Entry'
                  : lang === 'bn'
                    ? 'নতুন Gas Oven ভাড়া গ্রাহক ফর্ম'
                    : 'Gas Oven ভাড়া — New Customer Entry Form'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'সমস্ত তথ্য পূরণ করুন — বাকি টাকা (Due Amount) স্বয়ংক্রিয়ভাবে হিসাব হবে।'
                  : 'Fill customer & item details — Due Amount is calculated automatically.'}
              </p>
            </div>
            {editingRecord && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'এডিট বাতিল' : 'Cancel Edit'}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
            {/* 1. Note / Item Details */}
            <div>
              <label
                htmlFor="rental-note"
                className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
              >
                1. Note / Item Details{' '}
                {lang !== 'en' && (
                  <span className="font-medium text-slate-500">(নোট / পণ্যের বিবরণ)</span>
                )}{' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                id="rental-note"
                rows={3}
                required
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: ১টি গ্যাস সিলিন্ডার, ২টি গ্যাস ওভেন, রেগুলেটর ও পাইপ...'
                    : 'e.g., 1 gas cylinder, 2 gas ovens, regulator & pipe...'
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 2. Customer Name */}
              <div>
                <label
                  htmlFor="rental-customer-name"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  2. Customer Name{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(গ্রাহকের নাম)</span>
                  )}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="rental-customer-name"
                  type="text"
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'গ্রাহকের সম্পূর্ণ নাম লিখুন' : 'Enter full customer name'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 3. Mobile Number */}
              <div>
                <label
                  htmlFor="rental-mobile"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  3. Mobile Number{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(মোবাইল নম্বর)</span>
                  )}
                </label>
                <input
                  id="rental-mobile"
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={mobileNumber}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9+\-\s]/g, '');
                    setMobileNumber(cleaned);
                  }}
                  placeholder={lang === 'bn' ? '১০ সংখ্যার মোবাইল নম্বর' : 'Enter mobile number'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>
            </div>

            {/* 4. Customer Address */}
            <div>
              <label
                htmlFor="rental-address"
                className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
              >
                4. Customer Address{' '}
                {lang !== 'en' && (
                  <span className="font-medium text-slate-500">(গ্রাহকের ঠিকানা)</span>
                )}
              </label>
              <textarea
                id="rental-address"
                rows={2}
                maxLength={400}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder={lang === 'bn' ? 'গ্রাম, পাড়া, রাস্তার নাম ও ঠিকানা' : 'Enter customer address'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
              />
            </div>

            {/* 5. Date, 6. Total Amount (₹), 7. Paid Amount (₹), 8. Due Amount (₹) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 5. Date */}
              <div>
                <label
                  htmlFor="rental-date"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  5. Date{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(তারিখ)</span>
                  )}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="rental-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 6. Total Amount (₹) */}
              <div>
                <label
                  htmlFor="rental-total"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  6. Total Amount (₹){' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(মোট টাকা)</span>
                  )}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="rental-total"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={10000000}
                  step="any"
                  required
                  value={totalAmountStr}
                  onChange={(e) => setTotalAmountStr(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 7. Paid Amount (₹) */}
              <div>
                <label
                  htmlFor="rental-paid"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  7. Paid Amount (₹){' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(জমা টাকা)</span>
                  )}
                </label>
                <input
                  id="rental-paid"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 10000000}
                  step="any"
                  value={paidAmountStr}
                  onChange={(e) => setPaidAmountStr(e.target.value)}
                  placeholder="0"
                  className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                    isOverpayment || isNegativeAmount
                      ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                      : 'border-slate-300 focus:ring-[#003B73]/30 focus:border-[#003B73]'
                  }`}
                />
              </div>

              {/* 8. Due Amount (₹) — Auto-Calculated */}
              <div>
                <label
                  htmlFor="rental-due"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                >
                  8. Due Amount (₹){' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(বাকি টাকা)</span>
                  )}
                </label>
                <input
                  id="rental-due"
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={
                    isOverpayment
                      ? 'Overpayment!'
                      : isNegativeAmount
                        ? 'Invalid'
                        : formatInr(calculatedDue)
                  }
                  className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-mono font-extrabold ${
                    isOverpayment || isNegativeAmount
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : calculatedDue > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  }`}
                />
              </div>
            </div>

            {(isOverpayment || isNegativeAmount) && (
              <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isNegativeAmount
                    ? lang === 'bn'
                      ? 'মোট টাকা বা জমা টাকা ০ এর কম হতে পারবে না।'
                      : 'Amounts cannot be negative.'
                    : lang === 'bn'
                      ? 'জমা টাকা মোট টাকার চেয়ে বেশি হতে পারবে না।'
                      : 'Paid Amount cannot exceed Total Amount.'}
                </span>
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting || isNegativeAmount || isOverpayment}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002D5A] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>
                  {submitting
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : editingRecord
                      ? lang === 'bn'
                        ? 'আপডেট সংরক্ষণ করুন'
                        : 'Save Changes'
                      : lang === 'bn'
                        ? 'গ্রাহক রেকর্ড সংরক্ষণ করুন'
                        : 'Save Customer Entry'}
                </span>
              </button>

              <button
                type="button"
                onClick={resetForm}
                disabled={submitting}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors"
              >
                {editingRecord
                  ? lang === 'bn'
                    ? 'বাতিল করুন'
                    : 'Cancel'
                  : lang === 'bn'
                    ? 'রিসেট'
                    : 'Clear Form'}
              </button>
            </div>
          </form>
        </section>

        {/* Searchable Customer Records List */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {lang === 'bn'
                  ? 'Gas Oven ভাড়া গ্রাহক তালিকা'
                  : 'Gas Oven ভাড়া — Customer Records'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? `মোট ${filteredRecords.length}টি রেকর্ড দেখানো হচ্ছে`
                  : `Showing ${filteredRecords.length} of ${records.length} record(s)`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'নাম, মোবাইল, নোট বা তারিখ খুঁজুন...'
                      : 'Search name, mobile, item note, date...'
                  }
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 shrink-0">
                {(
                  [
                    { id: 'all', labelEn: 'All', labelBn: 'সব' },
                    { id: 'due', labelEn: 'Due Pending', labelBn: 'বাকি আছে' },
                    { id: 'paid', labelEn: 'Fully Paid', labelBn: 'পরিশোধিত' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      statusFilter === tab.id
                        ? 'bg-white text-[#003B73] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'bn' ? tab.labelBn : tab.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {lang === 'bn' ? 'রেকর্ড লোড হচ্ছে...' : 'Loading Gas Oven ভাড়া records...'}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">
                {records.length === 0
                  ? lang === 'bn'
                    ? 'এখনো কোনো Gas Oven ভাড়া রেকর্ড যোগ করা হয়নি।'
                    : 'No Gas Oven ভাড়া records added yet.'
                  : lang === 'bn'
                    ? 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো রেকর্ড পাওয়া যায়নি।'
                    : 'No records match your search or filter.'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'উপরের ফর্ম ব্যবহার করে নতুন গ্রাহকের তথ্য যোগ করুন।'
                  : 'Use the Customer Entry Form above to add a record.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Customer Details</th>
                      <th className="px-4 py-3">Note / Item Details</th>
                      <th className="px-4 py-3 text-right">Total (₹)</th>
                      <th className="px-4 py-3 text-right">Paid (₹)</th>
                      <th className="px-4 py-3 text-right">Due (₹)</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRecords.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/80 align-top">
                        <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs font-semibold text-slate-700">
                          {formatDisplayDate(record.date, lang)}
                        </td>
                        <td className="px-4 py-3.5 min-w-[200px]">
                          <div className="font-bold text-slate-900">{record.customerName}</div>
                          {record.mobileNumber && (
                            <div className="text-xs text-slate-600 font-mono flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{record.mobileNumber}</span>
                            </div>
                          )}
                          {record.customerAddress && (
                            <div className="text-xs text-slate-500 flex items-start gap-1 mt-1 whitespace-pre-line">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                              <span>{record.customerAddress}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 max-w-[280px]">
                          <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line break-words">
                            {record.note}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-slate-900 tabular-nums">
                          {formatInr(record.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-emerald-700 tabular-nums">
                          {formatInr(record.paidAmount)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-extrabold tabular-nums">
                          <span
                            className={
                              record.dueAmount > 0 ? 'text-[#D91E2A]' : 'text-emerald-700'
                            }
                          >
                            {formatInr(record.dueAmount)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {record.dueAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleOpenAddPayment(record)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
                              >
                                <PlusCircle className="w-3.5 h-3.5" />
                                <span>{lang === 'bn' ? 'পেমেন্ট যোগ' : 'Add Payment'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleStartEdit(record)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(record)}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards */}
              <div className="lg:hidden divide-y divide-slate-200">
                {filteredRecords.map((record) => (
                  <div key={record.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 break-words">
                          {record.customerName}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-0.5">
                          <span className="font-mono font-semibold">
                            {formatDisplayDate(record.date, lang)}
                          </span>
                          {record.mobileNumber && (
                            <span className="font-mono inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {record.mobileNumber}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-md shrink-0 ${
                          record.dueAmount > 0
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {record.dueAmount > 0
                          ? lang === 'bn'
                            ? 'বাকি আছে'
                            : 'Due'
                          : lang === 'bn'
                            ? 'পরিশোধিত'
                            : 'Paid'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Note / Item Details
                      </div>
                      <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line break-words">
                        {record.note}
                      </p>
                      {record.customerAddress && (
                        <p className="text-xs text-slate-600 pt-1 border-t border-slate-200/80 whitespace-pre-line">
                          <span className="font-semibold text-slate-700">Address: </span>
                          {record.customerAddress}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                        <div className="text-[10px] font-semibold text-slate-500">Total</div>
                        <div className="text-xs sm:text-sm font-mono font-bold text-slate-900 tabular-nums">
                          {formatInr(record.totalAmount)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2">
                        <div className="text-[10px] font-semibold text-emerald-700">Paid</div>
                        <div className="text-xs sm:text-sm font-mono font-bold text-emerald-700 tabular-nums">
                          {formatInr(record.paidAmount)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-red-50/70 border border-red-200 p-2">
                        <div className="text-[10px] font-semibold text-red-700">Due</div>
                        <div className="text-xs sm:text-sm font-mono font-extrabold text-[#D91E2A] tabular-nums">
                          {formatInr(record.dueAmount)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {record.dueAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleOpenAddPayment(record)}
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'পেমেন্ট যোগ' : 'Add Payment'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(record)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(record)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Add Additional Payment Modal */}
      {paymentModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'bn' ? 'অতিরিক্ত পেমেন্ট যোগ করুন' : 'Record Additional Payment'}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModalRecord(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAddPayment} className="p-5 space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs sm:text-sm">
                <div className="font-bold text-slate-900">{paymentModalRecord.customerName}</div>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <div className="text-[11px] text-slate-500">Total</div>
                    <div className="font-mono font-bold text-slate-900">
                      {formatInr(paymentModalRecord.totalAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-emerald-700">Paid</div>
                    <div className="font-mono font-bold text-emerald-700">
                      {formatInr(paymentModalRecord.paidAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-red-700">Current Due</div>
                    <div className="font-mono font-extrabold text-[#D91E2A]">
                      {formatInr(paymentModalRecord.dueAmount)}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="extra-payment-amount"
                    className="text-xs sm:text-sm font-bold text-slate-800"
                  >
                    {lang === 'bn' ? 'নতুন জমার পরিমাণ (₹)' : 'Additional Payment Amount (₹)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setExtraPaymentStr(String(paymentModalRecord.dueAmount))}
                    className="text-xs font-bold text-[#003B73] hover:underline"
                  >
                    {lang === 'bn' ? 'সম্পূর্ণ বাকি দিন' : 'Pay Full Due'}
                  </button>
                </div>
                <input
                  id="extra-payment-amount"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={paymentModalRecord.dueAmount}
                  step="any"
                  required
                  autoFocus
                  value={extraPaymentStr}
                  onChange={(e) => {
                    setExtraPaymentStr(e.target.value);
                    setPaymentModalError(null);
                  }}
                  placeholder={`Max ${paymentModalRecord.dueAmount}`}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {paymentModalError && (
                <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{paymentModalError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalRecord(null)}
                  disabled={paymentSubmitting}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={paymentSubmitting}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {paymentSubmitting
                      ? lang === 'bn'
                        ? 'আপডেট হচ্ছে...'
                        : 'Updating...'
                      : lang === 'bn'
                        ? 'পেমেন্ট সংরক্ষণ করুন'
                        : 'Confirm Payment'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-red-700">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold">
                {lang === 'bn' ? 'রেকর্ড মুছে ফেলার নিশ্চিতকরণ' : 'Confirm Delete Record'}
              </h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                {lang === 'bn'
                  ? `আপনি কি নিশ্চিত যে "${deleteTarget.customerName}" এর Gas Oven ভাড়া রেকর্ডটি স্থায়ীভাবে মুছে ফেলতে চান?`
                  : `Are you sure you want to permanently delete the Gas Oven ভাড়া record for "${deleteTarget.customerName}"?`}
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <div>
                  <span className="font-semibold">Date:</span>{' '}
                  {formatDisplayDate(deleteTarget.date, lang)}
                </div>
                <div>
                  <span className="font-semibold">Total:</span> {formatInr(deleteTarget.totalAmount)}{' '}
                  · <span className="font-semibold">Paid:</span> {formatInr(deleteTarget.paidAmount)}{' '}
                  · <span className="font-semibold text-red-700">Due:</span>{' '}
                  {formatInr(deleteTarget.dueAmount)}
                </div>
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
