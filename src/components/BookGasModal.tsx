import React, { useState, useEffect } from 'react';
import { Flame, Calendar, X, AlertCircle, CheckCircle2, IndianRupee } from 'lucide-react';
import type {
  BharatPaymentInput,
  BookingRecord,
  CustomerRecord,
  GasBrand,
  LanguageMode,
} from '../types';
import { t, tSplit } from '../lib/i18n';
import { calculateNextBookingDate, formatDisplayDate } from '../lib/dateUtils';

interface BookGasModalProps {
  brand?: GasBrand;
  lang: LanguageMode;
  todayKolkata: string;
  customer: CustomerRecord | null;
  existingBookings: BookingRecord[];
  onClose: () => void;
  onConfirmBooking: (
    customer: CustomerRecord,
    bookingDate: string,
    notes: string,
    bharatPayment?: BharatPaymentInput
  ) => Promise<void>;
}

export const BookGasModal: React.FC<BookGasModalProps> = ({
  brand = 'hp',
  lang,
  todayKolkata,
  customer,
  existingBookings,
  onClose,
  onConfirmBooking,
}) => {
  const isBharat = brand === 'bharat';
  const [bookingDate, setBookingDate] = useState(todayKolkata);
  const [notes, setNotes] = useState('');
  // Bharat Gas only fields
  const [cylinderQuantity, setCylinderQuantity] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState(false);
  const [paymentAmountStr, setPaymentAmountStr] = useState('');
  const [paymentDate, setPaymentDate] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setBookingDate(todayKolkata);
      setNotes('');
      setCylinderQuantity(1);
      setPaymentStatus(false);
      setPaymentAmountStr('');
      setPaymentDate('');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [customer, todayKolkata]);

  if (!customer) return null;

  const calculatedNext = calculateNextBookingDate(bookingDate);
  const duplicateOnDate = existingBookings.some(
    (b) => b.customerId === customer.id && b.bookingDate === bookingDate
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || duplicateOnDate) return;
    setErrorMsg(null);

    let bharatPayment: BharatPaymentInput | undefined;
    if (isBharat) {
      const trimmedAmount = paymentAmountStr.trim();
      const parsedAmount = trimmedAmount === '' ? 0 : Number(trimmedAmount);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 1_000_000) {
        setErrorMsg(
          lang === 'bn'
            ? 'সঠিক পেমেন্টের পরিমাণ (₹) লিখুন।'
            : 'Please enter a valid non-negative payment amount (₹).'
        );
        return;
      }
      bharatPayment = {
        cylinderQuantity: Math.max(1, Math.min(50, Math.round(cylinderQuantity || 1))),
        paymentStatus,
        paymentAmount: Math.round(parsedAmount * 100) / 100,
        paymentDate: paymentDate.trim(),
      };
    }

    setSubmitting(true);
    try {
      await onConfirmBooking(customer, bookingDate, notes, bharatPayment);
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(raw.replace(/^(DUPLICATE_BOOKING|VALIDATION):\s*/, ''));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg max-h-[94vh] overflow-y-auto bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D91E2A] text-white flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t('bookGas', lang)}
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                {customer.customerName} · #{customer.consumerNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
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

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">{tSplit('mobileNumber', lang).primary}</span>
              <span className="font-mono font-semibold text-slate-800">
                {customer.mobileNumber || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">{tSplit('lastBookingDate', lang).primary}</span>
              <span className="font-mono font-semibold text-slate-800">
                {formatDisplayDate(customer.lastBookingDate, lang)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('selectBookingDate', lang)} <span className="text-red-600">*</span>
            </label>
            <input
              type="date"
              required
              value={bookingDate}
              onChange={(e) => {
                setBookingDate(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          {duplicateOnDate && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                {lang === 'bn'
                  ? `এই গ্রাহকের জন্য ${bookingDate} তারিখে ইতিমধ্যে একটি বুকিং সংরক্ষিত আছে। ডুপ্লিকেট বুকিং প্রতিরোধ করা হয়েছে।`
                  : `A booking for this customer on ${bookingDate} already exists. Duplicate submission is prevented.`}
              </span>
            </div>
          )}

          {/* Auto 25-day preview */}
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>{tSplit('nextBookingDate', lang).primary} (+25 Days)</span>
              </span>
              <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {calculatedNext ? formatDisplayDate(calculatedNext, lang) : '—'}
              </span>
            </div>
            <p className="text-xs text-amber-800">
              🟡 {t('statusAlreadyBooked', lang)} —{' '}
              {lang === 'bn'
                ? 'সংরক্ষণের পর স্ট্যাটাস হলুদ হবে। হোম ডেলিভারি বা প্রাপ্তি স্ট্যাটাস স্বয়ংক্রিয়ভাবে বদলাবে না।'
                : 'Status updates to Yellow automatically. Delivery & receipt flags remain untouched.'}
            </p>
          </div>

          {/* Bharat Gas Only: Payment & Cylinder Quantity Section */}
          {isBharat && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#003B73]">
                <IndianRupee className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? 'ভারত গ্যাস পেমেন্ট ও সিলিন্ডার তথ্য'
                    : 'Bharat Gas Payment & Cylinder Details'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {tSplit('paymentStatus', lang).primary}
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentStatus(true);
                        if (!paymentDate) setPaymentDate(bookingDate || todayKolkata);
                      }}
                      className={`min-h-[38px] rounded-md text-xs font-bold transition-colors ${
                        paymentStatus ? 'bg-emerald-700 text-white' : 'text-slate-700'
                      }`}
                    >
                      {tSplit('yes', lang).primary}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentStatus(false)}
                      className={`min-h-[38px] rounded-md text-xs font-bold transition-colors ${
                        !paymentStatus ? 'bg-rose-700 text-white' : 'text-slate-700'
                      }`}
                    >
                      {tSplit('no', lang).primary}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {tSplit('cylinderQuantity', lang).primary}
                  </label>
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
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {tSplit('paymentAmount', lang).primary}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step="any"
                    inputMode="decimal"
                    value={paymentAmountStr}
                    onChange={(e) => setPaymentAmountStr(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {tSplit('paymentDate', lang).primary}
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('bookingNotes', lang)}
            </label>
            <input
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'যেমন: ফোনে বুক করা হয়েছে, সিলিপ নম্বর ইত্যাদি'
                  : 'e.g. Phone booking, slip ref, remarks'
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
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
              disabled={submitting || duplicateOnDate || !bookingDate}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002d59] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : t('saveBooking', lang)}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
