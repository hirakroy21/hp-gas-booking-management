import React, { useState, useEffect } from 'react';
import { Save, Trash2, X, Calendar, AlertCircle } from 'lucide-react';
import type { CustomerFormInput, CustomerRecord, LanguageMode } from '../types';
import { t, tSplit } from '../lib/i18n';
import {
  calculateNextBookingDate,
  formatDisplayDate,
  getBookingCycleStatus,
} from '../lib/dateUtils';

interface CustomerFormViewProps {
  lang: LanguageMode;
  todayKolkata: string;
  editingCustomer: CustomerRecord | null;
  asModal?: boolean;
  onSave: (input: CustomerFormInput, editingCustomer: CustomerRecord | null) => Promise<void>;
  onCancel: () => void;
  onRequestDelete?: (customer: CustomerRecord) => void;
}

const DEFAULT_FORM: CustomerFormInput = {
  customerName: '',
  consumerNumber: '',
  mobileNumber: '',
  fullAddress: '',
  lastBookingDate: '',
  willTakeGas: true,
  homeDelivery: false,
  gasDelivered: false,
  customerReceivedGas: false,
};

interface YesNoFieldProps {
  label: string;
  sublabel?: string;
  value: boolean;
  onChange: (val: boolean) => void;
  yesLabel: string;
  noLabel: string;
}

const YesNoField: React.FC<YesNoFieldProps> = ({
  label,
  sublabel,
  value,
  onChange,
  yesLabel,
  noLabel,
}) => (
  <div className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
    <div>
      <p className="text-sm font-semibold text-slate-900">{label}</p>
      {sublabel && <p className="text-xs text-slate-500 mt-0.5">{sublabel}</p>}
    </div>
    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-lg shrink-0 sm:w-44">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`min-h-[40px] px-3 rounded-md text-xs font-bold transition-colors ${
          value
            ? 'bg-emerald-700 text-white shadow-xs'
            : 'text-slate-700 hover:text-slate-900'
        }`}
      >
        {yesLabel}
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`min-h-[40px] px-3 rounded-md text-xs font-bold transition-colors ${
          !value
            ? 'bg-slate-800 text-white shadow-xs'
            : 'text-slate-700 hover:text-slate-900'
        }`}
      >
        {noLabel}
      </button>
    </div>
  </div>
);

export const CustomerFormView: React.FC<CustomerFormViewProps> = ({
  lang,
  todayKolkata,
  editingCustomer,
  asModal = false,
  onSave,
  onCancel,
  onRequestDelete,
}) => {
  const [form, setForm] = useState<CustomerFormInput>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (editingCustomer) {
      setForm({
        customerName: editingCustomer.customerName,
        consumerNumber: editingCustomer.consumerNumber,
        mobileNumber: editingCustomer.mobileNumber,
        fullAddress: editingCustomer.fullAddress,
        lastBookingDate: editingCustomer.lastBookingDate,
        willTakeGas: editingCustomer.willTakeGas,
        homeDelivery: editingCustomer.homeDelivery,
        gasDelivered: editingCustomer.gasDelivered,
        customerReceivedGas: editingCustomer.customerReceivedGas,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setErrorMsg(null);
  }, [editingCustomer]);

  const computedNextDate = form.lastBookingDate
    ? calculateNextBookingDate(form.lastBookingDate)
    : '';
  const previewStatus = getBookingCycleStatus(
    form.lastBookingDate,
    computedNextDate,
    todayKolkata
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave(form, editingCustomer);
      if (!editingCustomer && !asModal) {
        setForm(DEFAULT_FORM);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(raw.replace(/^(DUPLICATE_CONSUMER|VALIDATION):\s*/, ''));
    } finally {
      setSaving(false);
    }
  };

  const formContent = (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {editingCustomer ? t('editCustomer', lang) : t('addNewCustomer', lang)}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn'
              ? 'কনজিউমার নম্বর অনন্য হওয়া আবশ্যক। পরবর্তী বুকিংয়ের তারিখ স্বয়ংক্রিয়ভাবে ২৫ দিন যোগ হয়ে হিসাব হবে।'
              : 'Consumer Number is required and strictly unique. Next Booking Date auto-calculates (+25 calendar days).'}
          </p>
        </div>
        {asModal && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('customerName', lang)} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder={lang === 'bn' ? 'গ্রাহকের পূর্ণ নাম লিখুন' : 'Enter full customer name'}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('consumerNumber', lang)} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={form.consumerNumber}
              onChange={(e) => setForm({ ...form, consumerNumber: e.target.value })}
              placeholder={lang === 'bn' ? 'যেমন: 6045123456' : 'e.g. 6045123456 (Unique)'}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              {t('mobileNumber', lang)}
            </label>
            <input
              type="tel"
              maxLength={20}
              value={form.mobileNumber}
              onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
              placeholder={lang === 'bn' ? 'যেমন: 9876543210' : 'e.g. 9876543210'}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-slate-800">
                {t('lastBookingDate', lang)}
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, lastBookingDate: todayKolkata })}
                  className="font-semibold text-[#003B73] hover:underline"
                >
                  {t('todayLabel', lang)}
                </button>
                {form.lastBookingDate && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, lastBookingDate: '' })}
                    className="font-semibold text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input
              type="date"
              value={form.lastBookingDate}
              onChange={(e) => setForm({ ...form, lastBookingDate: e.target.value })}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-slate-800">
            {t('fullAddress', lang)}
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={form.fullAddress}
            onChange={(e) => setForm({ ...form, fullAddress: e.target.value })}
            placeholder={
              lang === 'bn'
                ? 'গ্রাম / রাস্তা, পোস্ট, পিন কোড সহ সম্পূর্ণ ঠিকানা'
                : 'Village / Street, Landmark, PIN code'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
          />
        </div>

        {/* Automatic Next Booking Date Preview */}
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            previewStatus === 'READY_TO_BOOK'
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <Calendar className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-700">
                {t('nextBookingDate', lang)} ({t('nextBookingAuto', lang)})
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {computedNextDate
                  ? `${formatDisplayDate(computedNextDate, lang)} (${computedNextDate})`
                  : lang === 'bn'
                    ? 'কোনো পূর্ববর্তী বুকিং তারিখ নেই — এখনই বুকিংয়ের জন্য প্রস্তুত'
                    : 'No prior booking date — Ready to Book immediately'}
              </p>
            </div>
          </div>
          <div className="text-sm font-bold whitespace-nowrap">
            {previewStatus === 'READY_TO_BOOK' ? (
              <span className="text-emerald-800">🟢 {t('statusReadyToBook', lang)}</span>
            ) : (
              <span className="text-amber-800">🟡 {t('statusAlreadyBooked', lang)}</span>
            )}
          </div>
        </div>

        {/* 4 Independent Yes / No Options */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-600">
            {lang === 'bn'
              ? 'স্বতন্ত্র স্ট্যাটাস বিকল্প (প্রতিটি আলাদাভাবে পরিবর্তিত হয়)'
              : 'Independent Status Options (each flag is tracked independently)'}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <YesNoField
              label={tSplit('willTakeGas', lang).primary}
              sublabel={tSplit('willTakeGas', lang).secondary}
              value={form.willTakeGas}
              onChange={(val) => setForm({ ...form, willTakeGas: val })}
              yesLabel={t('yes', lang)}
              noLabel={t('no', lang)}
            />
            <YesNoField
              label={tSplit('homeDeliveryRequired', lang).primary}
              sublabel={tSplit('homeDeliveryRequired', lang).secondary}
              value={form.homeDelivery}
              onChange={(val) => setForm({ ...form, homeDelivery: val })}
              yesLabel={t('yes', lang)}
              noLabel={t('no', lang)}
            />
            <YesNoField
              label={tSplit('gasDelivered', lang).primary}
              sublabel={tSplit('gasDelivered', lang).secondary}
              value={form.gasDelivered}
              onChange={(val) => setForm({ ...form, gasDelivered: val })}
              yesLabel={t('yes', lang)}
              noLabel={t('no', lang)}
            />
            <YesNoField
              label={tSplit('customerReceivedGas', lang).primary}
              sublabel={tSplit('customerReceivedGas', lang).secondary}
              value={form.customerReceivedGas}
              onChange={(val) => setForm({ ...form, customerReceivedGas: val })}
              yesLabel={t('yes', lang)}
              noLabel={t('no', lang)}
            />
          </div>
        </div>

        {/* Form Actions */}
        <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <div>
            {editingCustomer && onRequestDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(editingCustomer)}
                className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>{tSplit('deleteCustomer', lang).primary}</span>
              </button>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold"
            >
              {tSplit('cancel', lang).primary}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002d59] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : editingCustomer
                    ? t('updateCustomer', lang)
                    : t('saveCustomer', lang)}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  if (asModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl">
          {formContent}
        </div>
      </div>
    );
  }

  return <div className="max-w-4xl">{formContent}</div>;
};
