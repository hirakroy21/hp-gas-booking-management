import React, { useEffect, useState } from 'react';
import { Trash2, AlertTriangle, AlertCircle } from 'lucide-react';
import type { CustomerRecord, GasBrand, LanguageMode } from '../types';
import { t, tSplit } from '../lib/i18n';

export interface DeleteTargetCustomer {
  id: string;
  customerName: string;
  consumerNumber: string;
  consumerNumberKey?: string;
  customerRecord?: CustomerRecord | null;
}

interface DeleteConfirmModalProps {
  brand?: GasBrand;
  lang: LanguageMode;
  customer: DeleteTargetCustomer | null;
  onClose: () => void;
  onConfirmDelete: (customer: DeleteTargetCustomer) => Promise<void>;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  brand = 'hp',
  lang,
  customer,
  onClose,
  onConfirmDelete,
}) => {
  const isBharat = brand === 'bharat';
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setDeleting(false);
  }, [customer]);

  if (!customer) return null;

  const handleDelete = async () => {
    if (deleting) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      await onConfirmDelete(customer);
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(
        raw ||
          (lang === 'bn'
            ? 'গ্রাহক মুছে ফেলতে ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Failed to delete customer from Firebase. Please try again.')
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              {t('confirmDelete', lang)}
            </h2>
            {isBharat ? (
              <>
                <p className="text-sm font-medium text-slate-800 mt-1">
                  Are you sure you want to permanently delete this customer and all associated booking history?
                </p>
                {lang !== 'en' && (
                  <p className="text-xs text-slate-600 mt-1">
                    আপনি কি নিশ্চিত যে আপনি এই গ্রাহক এবং তার সমস্ত বুকিং ও পেমেন্ট ইতিহাস স্থায়ীভাবে মুছে ফেলতে চান?
                  </p>
                )}
                <div className="mt-2.5 px-3 py-2 rounded-xl bg-red-50/70 border border-red-200 text-xs text-red-900 space-y-0.5">
                  <div className="font-bold truncate">{customer.customerName}</div>
                  <div className="font-mono text-red-800">
                    Consumer #{customer.consumerNumber}
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'bn'
                    ? `আপনি কি নিশ্চিত যে আপনি "${customer.customerName}" (কনজিউমার #${customer.consumerNumber}) গ্রাহককে মুছে ফেলতে চান?`
                    : `Are you sure you want to delete "${customer.customerName}" (Consumer #${customer.consumerNumber})?`}
                </p>
                <p className="text-xs text-slate-500 mt-1.5">
                  {lang === 'bn'
                    ? 'পূর্বের বুকিং ইতিহাস রিপোর্টের জন্য সংরক্ষিত থাকবে।'
                    : 'Previous booking history records will remain preserved for reports.'}
                </p>
              </>
            )}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="break-words">{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold"
          >
            {tSplit('cancel', lang).primary}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D91E2A] hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>
              {deleting
                ? lang === 'bn'
                  ? 'মুছে ফেলা হচ্ছে...'
                  : 'Deleting...'
                : isBharat
                  ? tSplit('confirmDelete', lang).primary
                  : tSplit('deleteCustomer', lang).primary}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
