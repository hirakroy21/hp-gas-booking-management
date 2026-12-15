import React, { useState } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import type { CustomerRecord, LanguageMode } from '../types';
import { t, tSplit } from '../lib/i18n';

interface DeleteConfirmModalProps {
  lang: LanguageMode;
  customer: CustomerRecord | null;
  onClose: () => void;
  onConfirmDelete: (customer: CustomerRecord) => Promise<void>;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  lang,
  customer,
  onClose,
  onConfirmDelete,
}) => {
  const [deleting, setDeleting] = useState(false);

  if (!customer) return null;

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirmDelete(customer);
      onClose();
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
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t('confirmDelete', lang)}
            </h2>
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
          </div>
        </div>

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
                : tSplit('deleteCustomer', lang).primary}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
