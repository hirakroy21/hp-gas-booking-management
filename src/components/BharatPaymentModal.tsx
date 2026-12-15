import React, { useEffect, useState } from 'react';
import { IndianRupee, X, AlertCircle, CheckCircle2, Calendar, Package } from 'lucide-react';
import type {
  BharatDatewiseBookingRow,
  BharatPaymentInput,
  LanguageMode,
} from '../types';
import { t, tSplit } from '../lib/i18n';
import { formatDisplayDate } from '../lib/dateUtils';

interface BharatPaymentModalProps {
  lang: LanguageMode;
  todayKolkata: string;
  bookingRow: BharatDatewiseBookingRow | null;
  onClose: () => void;
  onSavePayment: (
    bookingRow: BharatDatewiseBookingRow,
    payment: BharatPaymentInput
  ) => Promise<void>;
}

export const BharatPaymentModal: React.FC<BharatPaymentModalProps> = ({
  lang,
  todayKolkata,
  bookingRow,
  onClose,
  onSavePayment,
}) => {
  const [paymentStatus, setPaymentStatus] = useState(false);
  const [paymentAmountStr, setPaymentAmountStr] = useState('0');
  const [paymentDate, setPaymentDate] = useState('');
  const [cylinderQuantity, setCylinderQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (bookingRow) {
      setPaymentStatus(Boolean(bookingRow.paymentStatus));
      setPaymentAmountStr(
        bookingRow.paymentAmount > 0 ? String(bookingRow.paymentAmount) : ''
      );
      setPaymentDate(bookingRow.paymentDate || '');
      setCylinderQuantity(bookingRow.cylinderQuantity || 1);
      setErrorMsg(null);
      setSaving(false);
    }
  }, [bookingRow]);

  if (!bookingRow) return null;

  const handleStatusChange = (nextStatus: boolean) => {
    setPaymentStatus(nextStatus);
    if (nextStatus && !paymentDate) {
      setPaymentDate(todayKolkata);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const trimmedAmount = paymentAmountStr.trim();
    const parsedAmount = trimmedAmount === '' ? 0 : Number(trimmedAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 1_000_000) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক পেমেন্টের পরিমাণ (₹) লিখুন (০ বা তার বেশি)।'
          : 'Please enter a valid non-negative payment amount (₹).'
      );
      return;
    }

    const cleanQty = Math.round(Number(cylinderQuantity));
    if (!Number.isInteger(cleanQty) || cleanQty < 1 || cleanQty > 50) {
      setErrorMsg(
        lang === 'bn'
          ? 'সিলিন্ডার সংখ্যা ১ থেকে ৫০ এর মধ্যে হতে হবে।'
          : 'Cylinder quantity must be a whole number between 1 and 50.'
      );
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSavePayment(bookingRow, {
        paymentStatus,
        paymentAmount: Math.round(parsedAmount * 100) / 100,
        paymentDate: paymentDate.trim(),
        cylinderQuantity: cleanQty,
      });
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(raw.replace(/^VALIDATION:\s*/, ''));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {t('updatePayment', lang)}
              </h2>
              <p className="text-xs text-slate-500 font-mono truncate">
                #{bookingRow.serialNumber} · {bookingRow.customerName} (#{bookingRow.consumerNumber})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Preserved Original Booking Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">
                {lang === 'bn' ? 'বুকিং তারিখ' : 'Booking Date'}
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatDisplayDate(bookingRow.bookingDate, lang === 'bn' ? 'bn' : 'en')} ({bookingRow.bookingDate})
              </span>
            </div>
            {bookingRow.mobileNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">{tSplit('mobileNumber', lang).primary}</span>
                <span className="font-mono font-semibold text-slate-800">
                  {bookingRow.mobileNumber}
                </span>
              </div>
            )}
          </div>

          {/* Payment Status: Yes / No */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('paymentStatus', lang)}
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => handleStatusChange(true)}
                className={`min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  paymentStatus
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                {t('yes', lang)} — {tSplit('paymentCompleted', lang).primary}
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(false)}
                className={`min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                  !paymentStatus
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                {t('no', lang)} — {tSplit('paymentPending', lang).primary}
              </button>
            </div>
          </div>

          {/* Payment Amount (₹) & Cylinder Quantity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-800">
                {t('paymentAmount', lang)}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-sm pointer-events-none">
                  ₹
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step="any"
                  inputMode="decimal"
                  value={paymentAmountStr}
                  onChange={(e) => setPaymentAmountStr(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[46px] pl-8 pr-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-slate-500" />
                <span>{tSplit('cylinderQuantity', lang).primary}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCylinderQuantity((q) => Math.max(1, q - 1))}
                  className="min-w-[44px] min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-base"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={cylinderQuantity}
                  onChange={(e) => {
                    const val = Number.parseInt(e.target.value, 10);
                    setCylinderQuantity(Number.isFinite(val) ? Math.max(1, Math.min(50, val)) : 1);
                  }}
                  className="w-full min-h-[46px] px-2 text-center rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
                />
                <button
                  type="button"
                  onClick={() => setCylinderQuantity((q) => Math.min(50, q + 1))}
                  className="min-w-[44px] min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-base"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Payment Date */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('paymentDate', lang)}</span>
              </label>
              <div className="flex items-center gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPaymentDate(todayKolkata)}
                  className="font-semibold text-[#003B73] hover:underline"
                >
                  {t('todayLabel', lang)}
                </button>
                {paymentDate && (
                  <button
                    type="button"
                    onClick={() => setPaymentDate('')}
                    className="font-semibold text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold"
            >
              {tSplit('cancel', lang).primary}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : t('updatePayment', lang)}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
