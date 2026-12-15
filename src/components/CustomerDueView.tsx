import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  LogOut,
  MapPin,
  MessageCircle,
  MinusCircle,
  Pencil,
  Phone,
  PlusCircle,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CustomerDueAccount,
  CustomerDueAccountSummary,
  CustomerDueTransaction,
  CustomerDueTransactionType,
  LanguageMode,
} from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import {
  addCustomerDueTransaction,
  computeCustomerDueLedgers,
  computeMonthlyDueReport,
  createCustomerDueAccount,
  deleteCustomerDueAccountWithHistory,
  deleteCustomerDueTransaction,
  roundDueCurrency,
  updateCustomerDueAccount,
  updateCustomerDueTransaction,
} from '../services/customerDueService';
import {
  downloadIndividualCustomerHistoryPdf,
  downloadMonthlyDueReportPdf,
  downloadPendingCustomersReportPdf,
} from '../lib/customerDuePdf';
import {
  buildBengaliDueReminderMessage,
  buildBengaliPaymentReceivedMessage,
  buildWhatsAppWebUrl,
  formatIndianWhatsAppPhone,
} from '../lib/whatsappReminder';
import { BlueDiamondBannerBackdrop } from './BlueDiamondBannerBackdrop';

interface CustomerDueViewProps {
  lang: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  todayKolkata: string;
  displayAccount: string;
  accounts: CustomerDueAccount[];
  transactions: CustomerDueTransaction[];
  loading: boolean;
  onBackHome: () => void;
  onLogout: () => void;
}

type DueWorkspaceTab = 'accounts' | 'monthly-reports';
type CustomerStatusFilter = 'all' | 'pending' | 'cleared';

const MONTH_OPTIONS = [
  { value: 1, en: 'January', bn: 'জানুয়ারি' },
  { value: 2, en: 'February', bn: 'ফেব্রুয়ারি' },
  { value: 3, en: 'March', bn: 'মার্চ' },
  { value: 4, en: 'April', bn: 'এপ্রিল' },
  { value: 5, en: 'May', bn: 'মে' },
  { value: 6, en: 'June', bn: 'জুন' },
  { value: 7, en: 'July', bn: 'জুলাই' },
  { value: 8, en: 'August', bn: 'আগস্ট' },
  { value: 9, en: 'September', bn: 'সেপ্টেম্বর' },
  { value: 10, en: 'October', bn: 'অক্টোবর' },
  { value: 11, en: 'November', bn: 'নভেম্বর' },
  { value: 12, en: 'December', bn: 'ডিসেম্বর' },
];

function formatInr(amount: number): string {
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

interface WhatsAppReminderPrompt {
  customerId?: string;
  customerName: string;
  mobileNumber: string;
  kind: 'new-customer' | 'due-added' | 'payment-received';
  currentDue: number;
  paymentAmount?: number;
}

export const CustomerDueView: React.FC<CustomerDueViewProps> = ({
  lang,
  onLanguageChange,
  todayKolkata,
  displayAccount,
  accounts,
  transactions,
  loading,
  onBackHome,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<DueWorkspaceTab>('accounts');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerStatusFilter>('all');

  // Monthly Report Month & Year selectors (default current Asia/Kolkata month/year)
  const [reportYear, setReportYear] = useState<number>(() => {
    const y = Number(todayKolkata.slice(0, 4));
    return Number.isFinite(y) && y > 2000 ? y : new Date().getFullYear();
  });
  const [reportMonth, setReportMonth] = useState<number>(() => {
    const m = Number(todayKolkata.slice(5, 7));
    return Number.isFinite(m) && m >= 1 && m <= 12 ? m : new Date().getMonth() + 1;
  });

  // Add / Edit Customer Form Modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDueAccount | null>(null);
  const [formCustomerName, setFormCustomerName] = useState('');
  const [formMobile, setFormMobile] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formOpeningDueStr, setFormOpeningDueStr] = useState('');
  const [formDate, setFormDate] = useState(todayKolkata);
  const [formNote, setFormNote] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);

  // Add Due (+) / Receive Payment (-) / Edit Transaction Modal
  const [txModalState, setTxModalState] = useState<{
    customer: CustomerDueAccountSummary;
    mode: CustomerDueTransactionType;
    editingTx: CustomerDueTransaction | null;
  } | null>(null);
  const [txAmountStr, setTxAmountStr] = useState('');
  const [txDate, setTxDate] = useState(todayKolkata);
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [txModalError, setTxModalError] = useState<string | null>(null);

  // Delete Customer Confirmation Modal
  const [deleteCustomerTarget, setDeleteCustomerTarget] =
    useState<CustomerDueAccountSummary | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState(false);

  // Delete Transaction Confirmation Modal
  const [deleteTxTarget, setDeleteTxTarget] = useState<{
    tx: CustomerDueTransaction;
    customerName: string;
  } | null>(null);
  const [deletingTx, setDeletingTx] = useState(false);

  // Top Feedback Alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [whatsappPrompt, setWhatsappPrompt] = useState<WhatsAppReminderPrompt | null>(
    null
  );

  useEffect(() => {
    if (!successMsg) return;
    const timer = window.setTimeout(() => setSuccessMsg(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMsg]);

  // Compute all ledgers & live overall summary
  const { summaries, byCustomerId, overall } = useMemo(
    () => computeCustomerDueLedgers(accounts, transactions),
    [accounts, transactions]
  );

  const selectedCustomerSummary = selectedCustomerId
    ? byCustomerId.get(selectedCustomerId) ?? null
    : null;

  // Resolve post-save WhatsApp prompt using exact post-save balance and live contact info
  const resolvedWhatsappPrompt = useMemo(() => {
    if (!whatsappPrompt) return null;
    const liveSummary = whatsappPrompt.customerId
      ? byCustomerId.get(whatsappPrompt.customerId)
      : undefined;
    const customerName = liveSummary
      ? liveSummary.account.customerName
      : whatsappPrompt.customerName;
    const mobileNumber = liveSummary
      ? liveSummary.account.mobileNumber
      : whatsappPrompt.mobileNumber;
    const latestDue = whatsappPrompt.currentDue;

    const message =
      whatsappPrompt.kind === 'payment-received' &&
      typeof whatsappPrompt.paymentAmount === 'number'
        ? buildBengaliPaymentReceivedMessage(whatsappPrompt.paymentAmount, latestDue)
        : buildBengaliDueReminderMessage(latestDue);

    const formattedPhone = formatIndianWhatsAppPhone(mobileNumber);
    const whatsappUrl = buildWhatsAppWebUrl(mobileNumber, message);

    return {
      ...whatsappPrompt,
      customerName,
      mobileNumber,
      latestDue,
      message,
      formattedPhone,
      whatsappUrl,
    };
  }, [whatsappPrompt, byCustomerId]);

  // If currently selected customer was deleted, return to list
  useEffect(() => {
    if (selectedCustomerId && !loading && !byCustomerId.has(selectedCustomerId)) {
      setSelectedCustomerId(null);
    }
  }, [selectedCustomerId, loading, byCustomerId]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((s) => {
      if (statusFilter === 'pending' && s.currentDue <= 0) return false;
      if (statusFilter === 'cleared' && s.currentDue > 0) return false;
      if (!q) return true;
      return (
        s.account.customerName.toLowerCase().includes(q) ||
        s.account.mobileNumber.toLowerCase().includes(q) ||
        s.account.customerAddress.toLowerCase().includes(q)
      );
    });
  }, [summaries, searchQuery, statusFilter]);

  // Available years for Monthly Report selector
  const yearOptions = useMemo(() => {
    const currentY = Number(todayKolkata.slice(0, 4)) || new Date().getFullYear();
    const set = new Set<number>([currentY - 1, currentY, currentY + 1]);
    for (const tx of transactions) {
      const y = Number(tx.date.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    }
    for (const acc of accounts) {
      const y = Number(acc.openingDate.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [todayKolkata, transactions, accounts]);

  // Monthly Report computation
  const monthlyReport = useMemo(
    () => computeMonthlyDueReport(accounts, transactions, reportYear, reportMonth),
    [accounts, transactions, reportYear, reportMonth]
  );

  // --- Customer Modal Handlers ---
  const openAddCustomerModal = () => {
    setEditingCustomer(null);
    setFormCustomerName('');
    setFormMobile('');
    setFormAddress('');
    setFormOpeningDueStr('');
    setFormDate(todayKolkata);
    setFormNote('');
    setCustomerFormError(null);
    setCustomerModalOpen(true);
  };

  const openEditCustomerModal = (account: CustomerDueAccount) => {
    setEditingCustomer(account);
    setFormCustomerName(account.customerName);
    setFormMobile(account.mobileNumber);
    setFormAddress(account.customerAddress);
    setFormOpeningDueStr('');
    setFormDate(account.openingDate || todayKolkata);
    setFormNote(account.openingNote);
    setCustomerFormError(null);
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomerFormError(null);
    setErrorMsg(null);

    if (!formCustomerName.trim()) {
      setCustomerFormError(
        lang === 'bn' ? 'অনুগ্রহ করে গ্রাহকের নাম লিখুন।' : 'Please enter Customer Name.'
      );
      return;
    }
    if (!formDate) {
      setCustomerFormError(
        lang === 'bn' ? 'অনুগ্রহ করে তারিখ নির্বাচন করুন।' : 'Please select a Date.'
      );
      return;
    }

    setSavingCustomer(true);
    try {
      if (editingCustomer) {
        await updateCustomerDueAccount(editingCustomer.id, {
          customerName: formCustomerName,
          mobileNumber: formMobile,
          customerAddress: formAddress,
          openingDate: formDate,
          openingNote: formNote,
        });
        setSuccessMsg(
          lang === 'bn'
            ? `"${formCustomerName.trim()}" এর তথ্য সফলভাবে আপডেট হয়েছে।`
            : `Updated customer "${formCustomerName.trim()}" successfully.`
        );
      } else {
        const openingDue =
          formOpeningDueStr.trim() === '' ? 0 : roundDueCurrency(Number(formOpeningDueStr));
        if (!Number.isFinite(openingDue) || openingDue < 0) {
          setCustomerFormError(
            lang === 'bn'
              ? 'Opening Due Amount ঋণাত্মক (নেগেটিভ) হতে পারবে না।'
              : 'Opening Due Amount cannot be negative.'
          );
          setSavingCustomer(false);
          return;
        }

        const newAccountId = await createCustomerDueAccount(
          {
            customerName: formCustomerName,
            mobileNumber: formMobile,
            customerAddress: formAddress,
            openingDue,
            date: formDate,
            note: formNote,
          },
          accounts
        );
        setWhatsappPrompt({
          customerId: newAccountId,
          customerName: formCustomerName.trim(),
          mobileNumber: formMobile.trim(),
          kind: 'new-customer',
          currentDue: openingDue,
        });
        setSuccessMsg(
          lang === 'bn'
            ? `"${formCustomerName.trim()}" বাকি খাতায় সফলভাবে যুক্ত হয়েছে।`
            : `Customer "${formCustomerName.trim()}" saved to Customer Due / বাকি খাতা.`
        );
      }
      setCustomerModalOpen(false);
      setEditingCustomer(null);
    } catch (err) {
      setCustomerFormError(
        err instanceof Error ? err.message : 'Unable to save customer.'
      );
    } finally {
      setSavingCustomer(false);
    }
  };

  // --- Transaction Modal Handlers (Add Due +, Receive Payment -, Edit) ---
  const openTransactionModal = (
    customer: CustomerDueAccountSummary,
    mode: CustomerDueTransactionType,
    editingTx: CustomerDueTransaction | null = null
  ) => {
    setTxModalState({ customer, mode, editingTx });
    setTxAmountStr(editingTx ? String(editingTx.amount) : '');
    setTxDate(editingTx ? editingTx.date : todayKolkata);
    setTxNote(editingTx ? editingTx.note : '');
    setTxModalError(null);
  };

  const txPreview = useMemo(() => {
    if (!txModalState) return null;
    const { customer, mode, editingTx } = txModalState;
    const entered = txAmountStr.trim() === '' ? 0 : roundDueCurrency(Number(txAmountStr));
    const validAmount = Number.isFinite(entered) && entered >= 0;

    // Base current due excluding editingTx (if editing)
    let baseDue = customer.currentDue;
    if (editingTx) {
      baseDue = roundDueCurrency(
        editingTx.type === 'due'
          ? customer.currentDue - editingTx.amount
          : customer.currentDue + editingTx.amount
      );
    }

    const projectedDue = validAmount
      ? roundDueCurrency(mode === 'due' ? baseDue + entered : baseDue - entered)
      : baseDue;

    return {
      previousDue: baseDue,
      entered: validAmount ? entered : 0,
      projectedDue,
      isNegative: projectedDue < -0.001,
    };
  }, [txModalState, txAmountStr]);

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModalState) return;
    setTxModalError(null);
    setErrorMsg(null);

    const { customer, mode, editingTx } = txModalState;
    const amount = roundDueCurrency(Number(txAmountStr));

    if (!Number.isFinite(amount) || amount <= 0) {
      setTxModalError(
        lang === 'bn'
          ? 'সঠিক টাকার পরিমাণ (₹০ এর বেশি) লিখুন।'
          : 'Please enter a valid amount greater than ₹0.'
      );
      return;
    }
    if (!txDate) {
      setTxModalError(
        lang === 'bn' ? 'অনুগ্রহ করে তারিখ নির্বাচন করুন।' : 'Please select a Date.'
      );
      return;
    }
    if (mode === 'due' && !txNote.trim()) {
      setTxModalError(
        lang === 'bn'
          ? 'কী কারণে বাকি হলো তা নোট / বিবরণ ঘরে লিখুন।'
          : 'Please enter a Note / Purpose describing the item or service.'
      );
      return;
    }
    if (txPreview?.isNegative) {
      setTxModalError(
        lang === 'bn'
          ? `পেমেন্ট পরিমাণ বর্তমান বাকি (${formatInr(Math.max(0, txPreview.previousDue))}) এর বেশি হতে পারবে না।`
          : `Resulting due cannot be negative. Maximum receivable payment is ${formatInr(Math.max(0, txPreview.previousDue))}.`
      );
      return;
    }

    setSavingTx(true);
    try {
      if (editingTx) {
        await updateCustomerDueTransaction(
          editingTx.id,
          {
            customerId: customer.account.id,
            type: mode,
            amount,
            date: txDate,
            note: txNote,
            isOpeningEntry: editingTx.isOpeningEntry,
          },
          transactions
        );
        setSuccessMsg(
          lang === 'bn'
            ? `"${customer.account.customerName}" এর লেনদেন সফলভাবে আপডেট হয়েছে।`
            : `Transaction updated for "${customer.account.customerName}". Balances recalculated automatically.`
        );
      } else {
        await addCustomerDueTransaction(
          {
            customerId: customer.account.id,
            type: mode,
            amount,
            date: txDate,
            note: txNote,
            isOpeningEntry: false,
          },
          transactions
        );
        const updatedDue =
          mode === 'due'
            ? roundDueCurrency(customer.currentDue + amount)
            : Math.max(0, roundDueCurrency(customer.currentDue - amount));
        setWhatsappPrompt({
          customerId: customer.account.id,
          customerName: customer.account.customerName,
          mobileNumber: customer.account.mobileNumber,
          kind: mode === 'due' ? 'due-added' : 'payment-received',
          currentDue: updatedDue,
          paymentAmount: mode === 'payment' ? amount : undefined,
        });
        setSuccessMsg(
          mode === 'due'
            ? lang === 'bn'
              ? `"${customer.account.customerName}" এর খাতায় ${formatInr(amount)} নতুন বাকি যোগ হয়েছে।`
              : `Added ${formatInr(amount)} due to "${customer.account.customerName}".`
            : lang === 'bn'
              ? `"${customer.account.customerName}" থেকে ${formatInr(amount)} পেমেন্ট গ্রহণ সফল হয়েছে।`
              : `Received ${formatInr(amount)} payment from "${customer.account.customerName}".`
        );
      }
      setTxModalState(null);
    } catch (err) {
      setTxModalError(
        err instanceof Error ? err.message : 'Unable to save transaction.'
      );
    } finally {
      setSavingTx(false);
    }
  };

  // --- Delete Customer ---
  const handleConfirmDeleteCustomer = async () => {
    if (!deleteCustomerTarget) return;
    setDeletingCustomer(true);
    setErrorMsg(null);
    try {
      const { deletedTxCount } = await deleteCustomerDueAccountWithHistory(
        deleteCustomerTarget.account.id,
        transactions
      );
      if (selectedCustomerId === deleteCustomerTarget.account.id) {
        setSelectedCustomerId(null);
      }
      if (whatsappPrompt?.customerId === deleteCustomerTarget.account.id) {
        setWhatsappPrompt(null);
      }
      setSuccessMsg(
        lang === 'bn'
          ? `"${deleteCustomerTarget.account.customerName}" এবং তার ${deletedTxCount}টি লেনদেন স্থায়ীভাবে মুছে ফেলা হয়েছে।`
          : `Deleted "${deleteCustomerTarget.account.customerName}" and ${deletedTxCount} associated transaction(s).`
      );
      setDeleteCustomerTarget(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete customer account.'
      );
      setDeleteCustomerTarget(null);
    } finally {
      setDeletingCustomer(false);
    }
  };

  // --- Delete Transaction ---
  const handleConfirmDeleteTx = async () => {
    if (!deleteTxTarget) return;
    setDeletingTx(true);
    setErrorMsg(null);
    try {
      await deleteCustomerDueTransaction(deleteTxTarget.tx, transactions);
      setSuccessMsg(
        lang === 'bn'
          ? `"${deleteTxTarget.customerName}" এর লেনদেন মুছে ফেলা হয়েছে এবং বাকি হিসাব পুনরায় গণনা করা হয়েছে।`
          : `Transaction deleted for "${deleteTxTarget.customerName}". Balances recalculated automatically.`
      );
      setDeleteTxTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete transaction.');
      setDeleteTxTarget(null);
    } finally {
      setDeletingTx(false);
    }
  };

  // --- PDF Download Actions ---
  const handleDownloadMonthlyPdf = () => {
    setErrorMsg(null);
    try {
      const filename = downloadMonthlyDueReportPdf({
        year: reportYear,
        month: reportMonth,
        rows: monthlyReport.rows,
        totals: monthlyReport.totals,
        generatedDate: todayKolkata,
      });
      setSuccessMsg(
        lang === 'bn'
          ? `মাসিক রিপোর্ট PDF ডাউনলোড হয়েছে: ${filename}`
          : `Downloaded Monthly Report PDF: ${filename}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate Monthly PDF.');
    }
  };

  const handleDownloadPendingPdf = () => {
    setErrorMsg(null);
    try {
      const filename = downloadPendingCustomersReportPdf({
        summaries,
        generatedDate: todayKolkata,
      });
      setSuccessMsg(
        lang === 'bn'
          ? `সব বাকি গ্রাহকের রিপোর্ট PDF ডাউনলোড হয়েছে: ${filename}`
          : `Downloaded Pending Customers PDF: ${filename}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate Pending PDF.');
    }
  };

  const handleDownloadCustomerPdf = (summary: CustomerDueAccountSummary) => {
    setErrorMsg(null);
    try {
      const filename = downloadIndividualCustomerHistoryPdf({
        summary,
        generatedDate: todayKolkata,
      });
      setSuccessMsg(
        lang === 'bn'
          ? `"${summary.account.customerName}" এর হিস্ট্রি PDF ডাউনলোড হয়েছে: ${filename}`
          : `Downloaded Customer History PDF: ${filename}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate Customer PDF.');
    }
  };

  const activeMonthMeta =
    MONTH_OPTIONS.find((m) => m.value === reportMonth) ?? MONTH_OPTIONS[0];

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

            <div className="pt-2.5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div className="flex items-end gap-4 sm:gap-6 min-w-0">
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
                    <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                    <span>HIRAK GAS STORE</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(2,18,56,0.6)]">
                    Customer Due / বাকি খাতা
                  </h1>
                  <p className="text-xs sm:text-sm text-sky-50/95 font-medium drop-shadow-[0_1px_3px_rgba(2,18,56,0.45)]">
                    {lang === 'bn'
                      ? 'গ্রাহকের বাকি হিসাব, পেমেন্ট গ্রহণ, লেনদেনের ইতিহাস ও মাসিক PDF রিপোর্ট'
                      : lang === 'en'
                        ? 'Track customer credits, payments received, individual account ledgers, and monthly PDF reports.'
                        : 'Customer Credit Ledger, Payments & Monthly Reports / বাকি খাতা ও মাসিক রিপোর্ট'}
                  </p>
                </div>
              </div>

              <div className="pb-3 sm:pb-4 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={openAddCustomerModal}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-[#003B73] hover:bg-sky-50 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন গ্রাহক যোগ করুন' : 'Add Customer'}</span>
                </button>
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
              aria-label="Dismiss"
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
              aria-label="Dismiss"
              className="text-red-700 hover:text-red-900 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Post-Save WhatsApp Reminder Card (shown after New Customer, Add Due, or Receive Payment) */}
        {resolvedWhatsappPrompt && (
          <div
            role="region"
            aria-label="WhatsApp Reminder Ready"
            className="rounded-2xl bg-emerald-50/90 border-2 border-[#128C7E]/35 p-4 sm:p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#0B5D53]">
                    <MessageCircle className="w-4 h-4 text-[#128C7E] shrink-0" />
                    <span>
                      {resolvedWhatsappPrompt.kind === 'payment-received'
                        ? lang === 'bn'
                          ? 'পেমেন্ট সংরক্ষিত হয়েছে — WhatsApp বার্তা পাঠান'
                          : 'Payment Saved — Send WhatsApp Reminder'
                        : resolvedWhatsappPrompt.kind === 'due-added'
                          ? lang === 'bn'
                            ? 'নতুন বাকি যোগ হয়েছে — WhatsApp রিমাইন্ডার পাঠান'
                            : 'Due Added — Send WhatsApp Reminder'
                          : lang === 'bn'
                            ? 'নতুন গ্রাহক সংরক্ষিত হয়েছে — WhatsApp রিমাইন্ডার পাঠান'
                            : 'Customer Saved — Send WhatsApp Reminder'}
                    </span>
                  </span>
                </div>
                <p className="text-xs text-slate-700 font-medium">
                  <span className="font-bold text-slate-900">
                    {resolvedWhatsappPrompt.customerName}
                  </span>
                  {resolvedWhatsappPrompt.formattedPhone ? (
                    <span className="ml-2 font-mono text-slate-600">
                      (+{resolvedWhatsappPrompt.formattedPhone})
                    </span>
                  ) : (
                    <span className="ml-2 text-amber-800 font-semibold">
                      {lang === 'bn'
                        ? 'মোবাইল নম্বর সংরক্ষিত নেই'
                        : 'No valid mobile number saved'}
                    </span>
                  )}
                  <span className="ml-2 font-mono font-bold text-[#D91E2A]">
                    · {lang === 'bn' ? 'বর্তমান বাকি:' : 'Latest Balance:'}{' '}
                    {formatInr(resolvedWhatsappPrompt.latestDue)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappPrompt(null)}
                aria-label="Close WhatsApp Reminder Prompt"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-100 hover:text-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
              {resolvedWhatsappPrompt.message}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <p className="text-[11px] text-slate-600">
                {lang === 'bn'
                  ? 'বাটনে ক্লিক করলে WhatsApp Web খুলবে — বার্তা পাঠাতে WhatsApp-এ Send বাটনে চাপ দিন।'
                  : 'Opens WhatsApp Web with this Bengali message pre-filled — press Send in WhatsApp to deliver.'}
              </p>

              {resolvedWhatsappPrompt.whatsappUrl ? (
                <a
                  href={resolvedWhatsappPrompt.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#128C7E] hover:bg-[#0D7367] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'WhatsApp রিমাইন্ডার পাঠান'
                      : 'Send WhatsApp Reminder'}
                  </span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  title={
                    lang === 'bn'
                      ? 'WhatsApp পাঠাতে গ্রাহকের বৈধ ১০ সংখ্যার মোবাইল নম্বর যোগ করুন'
                      : 'Add a valid 10-digit Indian mobile number to send a WhatsApp reminder'
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-300 text-slate-600 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'মোবাইল নম্বর যোগ করুন'
                      : 'Add Mobile Number First'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 5. Live Customer Due Summary (4 KPI Cards) */}
        <section
          aria-label="Live Customer Due Summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="bg-white border-2 border-red-200 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-red-800">
                {lang === 'bn'
                  ? 'মোট বাকি টাকা'
                  : lang === 'en'
                    ? 'Total Outstanding Due'
                    : 'Total Outstanding Due / মোট বাকি'}
              </span>
              <IndianRupee className="w-4 h-4 text-[#D91E2A] shrink-0" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#D91E2A] font-mono tabular-nums">
              {formatInr(overall.totalOutstandingDue)}
            </div>
            <p className="mt-1 text-[11px] text-red-700/80">
              {lang === 'bn' ? 'সকল গ্রাহকের বর্তমান পাওনা' : 'Total currently receivable'}
            </p>
          </div>

          <div className="bg-white border border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-800">
                {lang === 'bn'
                  ? 'মোট জমা / আদায়'
                  : lang === 'en'
                    ? 'Total Received'
                    : 'Total Received / মোট আদায়'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl lg:text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {formatInr(overall.totalReceived)}
            </div>
            <p className="mt-1 text-[11px] text-emerald-700/80">
              {lang === 'bn' ? 'মোট সংগৃহীত পেমেন্ট' : 'Total payments collected'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                {lang === 'bn'
                  ? 'মোট গ্রাহক'
                  : lang === 'en'
                    ? 'Total Customers'
                    : 'Total Customers / মোট গ্রাহক'}
              </span>
              <Users className="w-4 h-4 text-[#003B73] shrink-0" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#003B73] font-mono tabular-nums">
              {overall.totalCustomers}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {lang === 'bn' ? 'নিবন্ধিত বাকি খাতা গ্রাহক' : 'Registered ledger accounts'}
            </p>
          </div>

          <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-800">
                {lang === 'bn'
                  ? 'বাকি থাকা গ্রাহক'
                  : lang === 'en'
                    ? 'Pending Customers'
                    : 'Pending Customers / বাকি আছে'}
              </span>
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl lg:text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
              {overall.pendingCustomers}
            </div>
            <p className="mt-1 text-[11px] text-amber-800/80">
              {lang === 'bn' ? 'যাদের কাছে টাকা পাওনা আছে' : 'Customers with balance > ₹0'}
            </p>
          </div>
        </section>

        {/* Primary Action & Tab Navigation Bar */}
        <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs self-start">
            <button
              type="button"
              onClick={() => {
                setActiveTab('accounts');
              }}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                activeTab === 'accounts'
                  ? 'bg-[#003B73] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'গ্রাহক তালিকা ও হিসাব' : 'Customer Accounts & History'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('monthly-reports');
                setSelectedCustomerId(null);
              }}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                activeTab === 'monthly-reports'
                  ? 'bg-[#003B73] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'মাসিক রিপোর্ট ও PDF' : 'Monthly Reports & PDF'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddCustomerModal}
              className="min-h-[40px] px-4 rounded-xl bg-[#003B73] hover:bg-[#002D5A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন গ্রাহক' : 'Add Customer'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPendingPdf}
              disabled={overall.pendingCustomers === 0}
              className="min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'বাকি গ্রাহক PDF' : 'Pending Customers PDF'}
              </span>
            </button>
          </div>
        </section>

        {/* ================================================================ */}
        {/* TAB 1A: INDIVIDUAL CUSTOMER ACCOUNT & TRANSACTION HISTORY VIEW   */}
        {/* ================================================================ */}
        {activeTab === 'accounts' && selectedCustomerSummary && (
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'bn' ? 'সব গ্রাহকের তালিকায় ফিরুন' : 'Back to All Customers'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadCustomerPdf(selectedCustomerSummary)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#003B73] hover:bg-[#002D5A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'bn' ? 'গ্রাহক হিস্ট্রি PDF' : 'Download History PDF'}</span>
              </button>
            </div>

            {/* Individual Customer Profile & Prominent Balance Card */}
            <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 break-words">
                      {selectedCustomerSummary.account.customerName}
                    </h2>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${
                        selectedCustomerSummary.currentDue > 0
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {selectedCustomerSummary.currentDue > 0
                        ? lang === 'bn'
                          ? 'বাকি আছে'
                          : 'Due Pending'
                        : lang === 'bn'
                          ? 'পরিশোধিত'
                          : 'Settled'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-600">
                    {selectedCustomerSummary.account.mobileNumber && (
                      <a
                        href={`tel:${selectedCustomerSummary.account.mobileNumber}`}
                        className="font-mono font-semibold text-[#003B73] hover:underline inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-4 h-4 shrink-0" />
                        <span>{selectedCustomerSummary.account.mobileNumber}</span>
                      </a>
                    )}
                    {selectedCustomerSummary.account.customerAddress && (
                      <span className="inline-flex items-start gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span>{selectedCustomerSummary.account.customerAddress}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Current Outstanding Balance */}
                <div className="rounded-2xl bg-red-50/80 border border-red-200 px-5 py-3.5 text-left lg:text-right shrink-0">
                  <div className="text-xs font-bold text-red-800 uppercase tracking-wide">
                    {lang === 'bn'
                      ? 'বর্তমান বাকি (Current Outstanding)'
                      : 'Current Outstanding Balance'}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#D91E2A] font-mono tabular-nums mt-0.5">
                    {formatInr(selectedCustomerSummary.currentDue)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 mt-1">
                    Due (+): {formatInr(selectedCustomerSummary.totalDueAdded)} · Paid (−):{' '}
                    {formatInr(selectedCustomerSummary.totalReceived)}
                  </div>
                </div>
              </div>

              {/* Large Clear Add Due (+) and Receive Payment (-) Buttons + Edit/Delete */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <button
                    type="button"
                    onClick={() => openTransactionModal(selectedCustomerSummary, 'due')}
                    className="flex-1 sm:flex-none min-h-[48px] px-5 py-2.5 rounded-xl bg-[#D91E2A] hover:bg-[#B81621] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <PlusCircle className="w-5 h-5" />
                    <span>{lang === 'bn' ? 'নতুন বাকি যোগ (+)' : 'Add Due (+)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openTransactionModal(selectedCustomerSummary, 'payment')}
                    disabled={selectedCustomerSummary.currentDue <= 0}
                    className="flex-1 sm:flex-none min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <MinusCircle className="w-5 h-5" />
                    <span>
                      {lang === 'bn' ? 'পেমেন্ট গ্রহণ (−)' : 'Receive Payment (−)'}
                    </span>
                  </button>

                  {(() => {
                    const dueMsg = buildBengaliDueReminderMessage(
                      selectedCustomerSummary.currentDue
                    );
                    const waUrl = buildWhatsAppWebUrl(
                      selectedCustomerSummary.account.mobileNumber,
                      dueMsg
                    );
                    return waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={dueMsg}
                        className="flex-1 sm:flex-none min-h-[48px] px-5 py-2.5 rounded-xl bg-[#128C7E] hover:bg-[#0D7367] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <MessageCircle className="w-5 h-5 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'WhatsApp রিমাইন্ডার পাঠান'
                            : 'Send WhatsApp Reminder'}
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title={
                          lang === 'bn'
                            ? 'WhatsApp রিমাইন্ডার পাঠাতে গ্রাহকের মোবাইল নম্বর সংরক্ষণ করুন'
                            : 'Save a valid mobile number for this customer to send a WhatsApp reminder'
                        }
                        className="flex-1 sm:flex-none min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-200 text-slate-500 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed"
                      >
                        <MessageCircle className="w-5 h-5 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'WhatsApp রিমাইন্ডার পাঠান'
                            : 'Send WhatsApp Reminder'}
                        </span>
                      </button>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditCustomerModal(selectedCustomerSummary.account)}
                    className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'এডিট' : 'Edit Info'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteCustomerTarget(selectedCustomerSummary)}
                    className="min-h-[42px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'গ্রাহক মুছুন' : 'Delete Customer'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Transaction Ledger Table / Cards */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'bn'
                      ? 'লেনদেনের ইতিহাস (Transaction History)'
                      : 'Transaction History & Running Balance'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'যেকোনো লেনদেন এডিট বা মুছলে সম্পূর্ণ বাকি হিসাব স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                      : 'Editing or deleting any transaction automatically recalculates all running balances.'}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-slate-600">
                  {selectedCustomerSummary.transactions.length}{' '}
                  {lang === 'bn' ? 'টি লেনদেন' : 'entries'}
                </span>
              </div>

              {selectedCustomerSummary.transactions.length === 0 ? (
                <div className="p-10 text-center space-y-1">
                  <p className="text-sm font-semibold text-slate-700">
                    {lang === 'bn'
                      ? 'এই গ্রাহকের এখনো কোনো লেনদেন নেই।'
                      : 'No transactions recorded yet for this customer.'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'উপরের "নতুন বাকি যোগ (+)" বাটন ব্যবহার করে প্রথম লেনদেন যোগ করুন।'
                      : 'Click "Add Due (+)" above to record a credit transaction.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="px-4 py-3">Transaction Date</th>
                          <th className="px-4 py-3">Note / Purpose</th>
                          <th className="px-4 py-3 text-right">Due Added (+)</th>
                          <th className="px-4 py-3 text-right">Payment Received (−)</th>
                          <th className="px-4 py-3 text-right">Remaining Due</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {selectedCustomerSummary.transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/80 align-top">
                            <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs font-semibold text-slate-700">
                              {formatDisplayDate(tx.date, lang)}
                            </td>
                            <td className="px-4 py-3.5 max-w-[320px]">
                              <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-line break-words">
                                {tx.note ||
                                  (tx.isOpeningEntry
                                    ? 'Opening Due'
                                    : tx.type === 'payment'
                                      ? 'Payment Received'
                                      : 'Due Added')}
                              </div>
                              {tx.isOpeningEntry && (
                                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                  Opening Balance
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-[#D91E2A] tabular-nums">
                              {tx.type === 'due' ? `+ ${formatInr(tx.amount)}` : '—'}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-emerald-700 tabular-nums">
                              {tx.type === 'payment' ? `− ${formatInr(tx.amount)}` : '—'}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-extrabold text-slate-900 tabular-nums">
                              {formatInr(tx.runningBalance)}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openTransactionModal(
                                      selectedCustomerSummary,
                                      tx.type,
                                      tx
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTxTarget({
                                      tx,
                                      customerName:
                                        selectedCustomerSummary.account.customerName,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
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

                  {/* Mobile Transaction Cards */}
                  <div className="md:hidden divide-y divide-slate-200">
                    {selectedCustomerSummary.transactions.map((tx) => (
                      <div key={tx.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-mono font-bold text-slate-700">
                              {formatDisplayDate(tx.date, lang)}
                            </div>
                            <div className="text-sm text-slate-900 mt-0.5 whitespace-pre-line break-words">
                              {tx.note ||
                                (tx.isOpeningEntry
                                  ? 'Opening Due'
                                  : tx.type === 'payment'
                                    ? 'Payment Received'
                                    : 'Due Added')}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className={`text-sm font-mono font-extrabold tabular-nums ${
                                tx.type === 'due' ? 'text-[#D91E2A]' : 'text-emerald-700'
                              }`}
                            >
                              {tx.type === 'due'
                                ? `+ ${formatInr(tx.amount)}`
                                : `− ${formatInr(tx.amount)}`}
                            </div>
                            <div className="text-[11px] font-mono font-bold text-slate-600 mt-0.5">
                              Bal: {formatInr(tx.runningBalance)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              openTransactionModal(selectedCustomerSummary, tx.type, tx)
                            }
                            className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTxTarget({
                                tx,
                                customerName:
                                  selectedCustomerSummary.account.customerName,
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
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
            </div>
          </section>
        )}

        {/* ================================================================ */}
        {/* TAB 1B: ALL CUSTOMERS LIST                                       */}
        {/* ================================================================ */}
        {activeTab === 'accounts' && !selectedCustomerSummary && (
          <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {lang === 'bn'
                    ? 'গ্রাহক বাকি খাতা তালিকা'
                    : 'Customer Due Accounts'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? `মোট ${filteredSummaries.length} জন গ্রাহক দেখানো হচ্ছে`
                    : `Showing ${filteredSummaries.length} of ${summaries.length} customer(s)`}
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
                        ? 'গ্রাহকের নাম বা মোবাইল নম্বর খুঁজুন...'
                        : 'Search by customer name or mobile...'
                    }
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                  />
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 shrink-0">
                  {(
                    [
                      { id: 'all', en: 'All', bn: 'সব' },
                      { id: 'pending', en: 'Pending Due', bn: 'বাকি আছে' },
                      { id: 'cleared', en: 'Settled', bn: 'পরিশোধিত' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStatusFilter(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        statusFilter === item.id
                          ? 'bg-white text-[#003B73] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang === 'bn' ? item.bn : item.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {lang === 'bn'
                  ? 'বাকি খাতার তথ্য লোড হচ্ছে...'
                  : 'Loading Customer Due / বাকি খাতা records...'}
              </div>
            ) : filteredSummaries.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  {summaries.length === 0
                    ? lang === 'bn'
                      ? 'এখনো কোনো বাকি খাতা গ্রাহক যোগ করা হয়নি।'
                      : 'No customers added to Customer Due / বাকি খাতা yet.'
                    : lang === 'bn'
                      ? 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো গ্রাহক পাওয়া যায়নি।'
                      : 'No customers match your search or filter.'}
                </p>
                {summaries.length === 0 && (
                  <button
                    type="button"
                    onClick={openAddCustomerModal}
                    className="min-h-[42px] px-5 rounded-xl bg-[#003B73] hover:bg-[#002D5A] text-white text-sm font-bold inline-flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'প্রথম গ্রাহক যোগ করুন' : 'Add First Customer'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredSummaries.map((item) => (
                  <div
                    key={item.account.id}
                    className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    {/* Customer Info */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedCustomerId(item.account.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedCustomerId(item.account.id);
                        }
                      }}
                      className="min-w-0 flex-1 cursor-pointer space-y-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 hover:text-[#003B73] transition-colors">
                          {item.account.customerName}
                        </h3>
                        <span className="text-[11px] font-mono text-slate-500">
                          ({item.transactions.length}{' '}
                          {lang === 'bn' ? 'লেনদেন' : 'tx'})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        {item.account.mobileNumber && (
                          <span className="font-mono font-semibold inline-flex items-center gap-1 text-slate-800">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {item.account.mobileNumber}
                          </span>
                        )}
                        {item.account.customerAddress && (
                          <span className="inline-flex items-center gap-1 truncate max-w-md">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item.account.customerAddress}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 pt-0.5">
                        Total Due: {formatInr(item.totalDueAdded)} · Received:{' '}
                        <span className="text-emerald-700 font-semibold">
                          {formatInr(item.totalReceived)}
                        </span>
                      </div>
                    </div>

                    {/* Prominent Current Due + Large Add Due / Receive Payment Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                      <div
                        className={`rounded-xl px-4 py-2 border text-left sm:text-right min-w-[140px] ${
                          item.currentDue > 0
                            ? 'bg-red-50 border-red-200'
                            : 'bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-bold uppercase tracking-wide ${
                            item.currentDue > 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {lang === 'bn' ? 'বর্তমান বাকি' : 'Current Due'}
                        </div>
                        <div
                          className={`text-lg sm:text-xl font-mono font-extrabold tabular-nums ${
                            item.currentDue > 0 ? 'text-[#D91E2A]' : 'text-emerald-700'
                          }`}
                        >
                          {formatInr(item.currentDue)}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openTransactionModal(item, 'due')}
                          className="min-h-[42px] px-3.5 rounded-xl bg-[#D91E2A] hover:bg-[#B81621] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'বাকি (+)' : 'Add Due (+)'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openTransactionModal(item, 'payment')}
                          disabled={item.currentDue <= 0}
                          className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MinusCircle className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'জমা (−)' : 'Payment (−)'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedCustomerId(item.account.id)}
                          className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#003B73]" />
                          <span>{lang === 'bn' ? 'হিস্ট্রি' : 'History'}</span>
                        </button>

                        {(() => {
                          const dueMsg = buildBengaliDueReminderMessage(item.currentDue);
                          const waUrl = buildWhatsAppWebUrl(
                            item.account.mobileNumber,
                            dueMsg
                          );
                          return waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={dueMsg}
                              className="col-span-2 sm:col-span-1 min-h-[40px] px-3 rounded-xl bg-[#128C7E] hover:bg-[#0D7367] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'bn'
                                  ? 'WhatsApp রিমাইন্ডার'
                                  : 'Send WhatsApp Reminder'}
                              </span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              title={
                                lang === 'bn'
                                  ? 'WhatsApp পাঠাতে মোবাইল নম্বর যোগ করুন'
                                  : 'Add a valid mobile number to send a WhatsApp reminder'
                              }
                              className="col-span-2 sm:col-span-1 min-h-[40px] px-3 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-not-allowed whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'bn'
                                  ? 'WhatsApp রিমাইন্ডার'
                                  : 'Send WhatsApp Reminder'}
                              </span>
                            </button>
                          );
                        })()}

                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCustomerModal(item.account)}
                            aria-label={`Edit ${item.account.customerName}`}
                            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteCustomerTarget(item)}
                            aria-label={`Delete ${item.account.customerName}`}
                            className="min-h-[40px] min-w-[40px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ================================================================ */}
        {/* TAB 2: MONTHLY REPORTS & PDF DOWNLOAD                            */}
        {/* ================================================================ */}
        {activeTab === 'monthly-reports' && (
          <section className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {lang === 'bn'
                      ? 'মাসিক বাকি রিপোর্ট ও PDF ডাউনলোড'
                      : 'Monthly Customer Due Report & PDF Downloads'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'মাস এবং বছর নির্বাচন করে Opening Due, নতুন বাকি, পেমেন্ট এবং Closing Due দেখুন ও PDF ডাউনলোড করুন।'
                      : 'Select month and year to calculate exact Opening Due, New Due Added, Payment Received, and Closing Due.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="due-report-month"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'মাস (Month)' : 'Month'}
                    </label>
                    <select
                      id="due-report-month"
                      value={reportMonth}
                      onChange={(e) => setReportMonth(Number(e.target.value))}
                      className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                    >
                      {MONTH_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {lang === 'bn' ? m.bn : `${m.en} (${m.bn})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="due-report-year"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'বছর (Year)' : 'Year'}
                    </label>
                    <select
                      id="due-report-year"
                      value={reportYear}
                      onChange={(e) => setReportYear(Number(e.target.value))}
                      className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadMonthlyPdf}
                    className="min-h-[42px] px-4 rounded-xl bg-[#003B73] hover:bg-[#002D5A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs"
                  >
                    <Download className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'মাসিক PDF ডাউনলোড' : 'Download Monthly PDF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPendingPdf}
                    disabled={overall.pendingCustomers === 0}
                    className="min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-800 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {lang === 'bn' ? 'সব বাকি গ্রাহক PDF' : 'All Pending Customers PDF'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Monthly Totals Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <div className="text-[11px] font-bold text-slate-600">Opening Due</div>
                  <div className="text-lg sm:text-xl font-mono font-extrabold text-slate-900 mt-1 tabular-nums">
                    {formatInr(monthlyReport.totals.openingDue)}
                  </div>
                </div>
                <div className="rounded-xl bg-red-50/60 border border-red-200 p-3.5">
                  <div className="text-[11px] font-bold text-red-800">New Due Added (+)</div>
                  <div className="text-lg sm:text-xl font-mono font-extrabold text-[#D91E2A] mt-1 tabular-nums">
                    {formatInr(monthlyReport.totals.newDueAdded)}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                  <div className="text-[11px] font-bold text-emerald-800">
                    Payment Received (−)
                  </div>
                  <div className="text-lg sm:text-xl font-mono font-extrabold text-emerald-700 mt-1 tabular-nums">
                    {formatInr(monthlyReport.totals.paymentReceived)}
                  </div>
                </div>
                <div className="rounded-xl bg-blue-50/80 border border-blue-200 p-3.5">
                  <div className="text-[11px] font-bold text-[#003B73]">
                    Closing Due Balance
                  </div>
                  <div className="text-lg sm:text-xl font-mono font-extrabold text-[#003B73] mt-1 tabular-nums">
                    {formatInr(monthlyReport.totals.closingDue)}
                  </div>
                </div>
              </div>
            </div>

            {/* Monthly Report Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {activeMonthMeta.en} {reportYear} ({activeMonthMeta.bn}) —{' '}
                  {monthlyReport.rows.length}{' '}
                  {lang === 'bn' ? 'জন গ্রাহক' : 'customer(s)'}
                </h3>
              </div>

              {monthlyReport.rows.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">
                  {lang === 'bn'
                    ? `${activeMonthMeta.bn} ${reportYear} মাসে কোনো বাকি বা লেনদেন পাওয়া যায়নি।`
                    : `No due balances or transactions found for ${activeMonthMeta.en} ${reportYear}.`}
                </div>
              ) : (
                <>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="px-4 py-3">Customer Name</th>
                          <th className="px-4 py-3">Mobile Number</th>
                          <th className="px-4 py-3 text-right">Opening Due</th>
                          <th className="px-4 py-3 text-right">New Due Added</th>
                          <th className="px-4 py-3 text-right">Payment Received</th>
                          <th className="px-4 py-3 text-right">Closing Due</th>
                          <th className="px-4 py-3">Transaction Notes & Dates</th>
                          <th className="px-4 py-3 text-right">PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {monthlyReport.rows.map((row) => {
                          const fullSummary = byCustomerId.get(row.account.id);
                          return (
                            <tr key={row.account.id} className="hover:bg-slate-50/70 align-top">
                              <td className="px-4 py-3.5 font-bold text-slate-900">
                                {row.account.customerName}
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-700">
                                {row.account.mobileNumber || '—'}
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-semibold text-slate-800 tabular-nums">
                                {formatInr(row.openingDue)}
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-[#D91E2A] tabular-nums">
                                {formatInr(row.newDueAdded)}
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-emerald-700 tabular-nums">
                                {formatInr(row.paymentReceived)}
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-extrabold text-[#003B73] tabular-nums">
                                {formatInr(row.closingDue)}
                              </td>
                              <td className="px-4 py-3.5 max-w-[300px] text-xs text-slate-700 space-y-1">
                                {row.monthTransactions.length === 0 ? (
                                  <span className="text-slate-400 italic">
                                    Carried forward balance
                                  </span>
                                ) : (
                                  row.monthTransactions.map((tx) => (
                                    <div key={tx.id} className="leading-snug">
                                      <span className="font-mono font-semibold text-slate-600">
                                        {tx.date}
                                      </span>{' '}
                                      <span
                                        className={`font-mono font-bold ${
                                          tx.type === 'due'
                                            ? 'text-[#D91E2A]'
                                            : 'text-emerald-700'
                                        }`}
                                      >
                                        [{tx.type === 'due' ? '+' : '−'}
                                        {formatInr(tx.amount)}]
                                      </span>{' '}
                                      <span>
                                        {tx.note ||
                                          (tx.type === 'payment' ? 'Payment' : 'Due')}
                                      </span>
                                    </div>
                                  ))
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                {fullSummary && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadCustomerPdf(fullSummary)}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#003B73] text-xs font-bold inline-flex items-center gap-1"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>PDF</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Monthly Report Cards */}
                  <div className="lg:hidden divide-y divide-slate-200">
                    {monthlyReport.rows.map((row) => {
                      const fullSummary = byCustomerId.get(row.account.id);
                      return (
                        <div key={row.account.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900">
                                {row.account.customerName}
                              </div>
                              {row.account.mobileNumber && (
                                <div className="text-xs font-mono text-slate-600 mt-0.5">
                                  {row.account.mobileNumber}
                                </div>
                              )}
                            </div>
                            {fullSummary && (
                              <button
                                type="button"
                                onClick={() => handleDownloadCustomerPdf(fullSummary)}
                                className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-[#003B73] text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>History PDF</span>
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                              <div className="text-[10px] font-semibold text-slate-500">
                                Opening
                              </div>
                              <div className="text-xs font-mono font-bold text-slate-900">
                                {formatInr(row.openingDue)}
                              </div>
                            </div>
                            <div className="rounded-lg bg-red-50/70 border border-red-200 p-2">
                              <div className="text-[10px] font-semibold text-red-700">
                                New Due
                              </div>
                              <div className="text-xs font-mono font-bold text-[#D91E2A]">
                                {formatInr(row.newDueAdded)}
                              </div>
                            </div>
                            <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2">
                              <div className="text-[10px] font-semibold text-emerald-700">
                                Received
                              </div>
                              <div className="text-xs font-mono font-bold text-emerald-700">
                                {formatInr(row.paymentReceived)}
                              </div>
                            </div>
                            <div className="rounded-lg bg-blue-50/70 border border-blue-200 p-2">
                              <div className="text-[10px] font-semibold text-[#003B73]">
                                Closing
                              </div>
                              <div className="text-xs font-mono font-extrabold text-[#003B73]">
                                {formatInr(row.closingDue)}
                              </div>
                            </div>
                          </div>

                          {row.monthTransactions.length > 0 && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
                              <div className="text-[10px] font-bold uppercase text-slate-500">
                                Notes & Dates
                              </div>
                              {row.monthTransactions.map((tx) => (
                                <div key={tx.id}>
                                  <span className="font-mono font-semibold text-slate-600">
                                    {tx.date}
                                  </span>{' '}
                                  <span
                                    className={`font-mono font-bold ${
                                      tx.type === 'due'
                                        ? 'text-[#D91E2A]'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    [{tx.type === 'due' ? '+' : '−'}
                                    {formatInr(tx.amount)}]
                                  </span>{' '}
                                  <span className="text-slate-700">
                                    {tx.note || (tx.type === 'payment' ? 'Payment' : 'Due')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </section>
        )}
      </main>

      {/* ================================================================== */}
      {/* MODAL 1: ADD / EDIT CUSTOMER FORM                                  */}
      {/* ================================================================== */}
      {customerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
              <h3 className="text-base font-bold text-slate-900">
                {editingCustomer
                  ? lang === 'bn'
                    ? 'গ্রাহকের তথ্য এডিট করুন'
                    : 'Edit Customer Details'
                  : lang === 'bn'
                    ? 'নতুন বাকি খাতা গ্রাহক যোগ করুন'
                    : 'Add Customer — Customer Due / বাকি খাতা'}
              </h3>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="p-5 space-y-4">
              {/* 1. Customer Name */}
              <div>
                <label
                  htmlFor="due-cust-name"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  1. Customer Name{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(গ্রাহকের নাম)</span>
                  )}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="due-cust-name"
                  type="text"
                  required
                  maxLength={120}
                  autoFocus
                  value={formCustomerName}
                  onChange={(e) => setFormCustomerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'গ্রাহকের নাম লিখুন' : 'Enter customer name'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 2. Mobile Number */}
              <div>
                <label
                  htmlFor="due-cust-mobile"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  2. Mobile Number{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(মোবাইল নম্বর)</span>
                  )}
                </label>
                <input
                  id="due-cust-mobile"
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={formMobile}
                  onChange={(e) =>
                    setFormMobile(e.target.value.replace(/[^0-9+\-\s]/g, ''))
                  }
                  placeholder={lang === 'bn' ? 'মোবাইল নম্বর লিখুন' : 'Enter mobile number'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 3. Customer Address */}
              <div>
                <label
                  htmlFor="due-cust-address"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  3. Customer Address{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(ঠিকানা)</span>
                  )}
                </label>
                <textarea
                  id="due-cust-address"
                  rows={2}
                  maxLength={400}
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder={lang === 'bn' ? 'গ্রাহকের ঠিকানা' : 'Enter customer address'}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* 4. Opening Due Amount (₹) & 5. Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {!editingCustomer && (
                  <div>
                    <label
                      htmlFor="due-opening-amt"
                      className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                    >
                      4. Opening Due Amount (₹){' '}
                      {lang !== 'en' && (
                        <span className="font-medium text-slate-500">(শুরুর বাকি)</span>
                      )}
                    </label>
                    <input
                      id="due-opening-amt"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={10000000}
                      step="any"
                      value={formOpeningDueStr}
                      onChange={(e) => setFormOpeningDueStr(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                    />
                  </div>
                )}

                <div className={editingCustomer ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="due-cust-date"
                    className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                  >
                    {editingCustomer ? '4. Date' : '5. Date'}{' '}
                    {lang !== 'en' && (
                      <span className="font-medium text-slate-500">(তারিখ)</span>
                    )}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="due-cust-date"
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                  />
                </div>
              </div>

              {/* 6. Note / Purpose */}
              <div>
                <label
                  htmlFor="due-cust-note"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  {editingCustomer ? '5. Note / Purpose' : '6. Note / Purpose'}{' '}
                  {lang !== 'en' && (
                    <span className="font-medium text-slate-500">(নোট / বিবরণ)</span>
                  )}
                </label>
                <textarea
                  id="due-cust-note"
                  rows={2}
                  maxLength={400}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: গ্যাস সিলিন্ডার বাকি, ওভেন মেরামত বা অন্যান্য বিবরণ...'
                      : 'e.g., 1 gas cylinder on credit, regulator replacement, opening ledger balance...'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {customerFormError && (
                <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{customerFormError}</span>
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  disabled={savingCustomer}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="min-h-[42px] px-5 rounded-xl bg-[#003B73] hover:bg-[#002D5A] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingCustomer
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : editingCustomer
                        ? lang === 'bn'
                          ? 'আপডেট করুন'
                          : 'Update Customer'
                        : lang === 'bn'
                          ? 'গ্রাহক সংরক্ষণ করুন'
                          : 'Save Customer'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 2: ADD DUE (+) / RECEIVE PAYMENT (−) / EDIT TRANSACTION      */}
      {/* ================================================================== */}
      {txModalState && txPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-auto">
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-2 ${
                txModalState.mode === 'due'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-base">
                {txModalState.mode === 'due' ? (
                  <PlusCircle className="w-5 h-5 text-[#D91E2A]" />
                ) : (
                  <MinusCircle className="w-5 h-5 text-emerald-600" />
                )}
                <span>
                  {txModalState.editingTx
                    ? txModalState.mode === 'due'
                      ? lang === 'bn'
                        ? 'বাকি এন্ট্রি এডিট করুন (+)'
                        : 'Edit Due Entry (+)'
                      : lang === 'bn'
                        ? 'পেমেন্ট এন্ট্রি এডিট করুন (−)'
                        : 'Edit Payment Entry (−)'
                    : txModalState.mode === 'due'
                      ? lang === 'bn'
                        ? 'নতুন বাকি যোগ করুন (+)'
                        : 'Add Due (+)'
                      : lang === 'bn'
                        ? 'পেমেন্ট গ্রহণ করুন (−)'
                        : 'Receive Payment (−)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTxModalState(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="p-5 space-y-4">
              {/* Customer & Live Formula Preview */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <div className="font-bold text-slate-900">
                  {txModalState.customer.account.customerName}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Previous Due</div>
                    <div className="font-mono font-bold text-slate-900 text-sm">
                      {formatInr(Math.max(0, txPreview.previousDue))}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-500">New Current Due</div>
                    <div
                      className={`font-mono font-extrabold text-sm ${
                        txPreview.isNegative
                          ? 'text-red-700'
                          : txPreview.projectedDue > 0
                            ? 'text-[#D91E2A]'
                            : 'text-emerald-700'
                      }`}
                    >
                      {txPreview.isNegative
                        ? 'Invalid (< ₹0)'
                        : formatInr(txPreview.projectedDue)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Amount */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="tx-amount"
                    className="text-xs sm:text-sm font-bold text-slate-800"
                  >
                    {txModalState.mode === 'due'
                      ? lang === 'bn'
                        ? 'নতুন বাকির পরিমাণ (₹)'
                        : 'New Due Amount (₹)'
                      : lang === 'bn'
                        ? 'প্রাপ্ত পেমেন্ট পরিমাণ (₹)'
                        : 'Payment Received Amount (₹)'}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  {txModalState.mode === 'payment' && txPreview.previousDue > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTxAmountStr(String(txPreview.previousDue));
                        setTxModalError(null);
                      }}
                      className="text-xs font-bold text-emerald-700 hover:underline"
                    >
                      {lang === 'bn' ? 'সম্পূর্ণ বাকি নিন' : 'Receive Full Due'}
                    </button>
                  )}
                </div>
                <input
                  id="tx-amount"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={
                    txModalState.mode === 'payment'
                      ? Math.max(0.01, txPreview.previousDue)
                      : 10000000
                  }
                  step="any"
                  required
                  autoFocus
                  value={txAmountStr}
                  onChange={(e) => {
                    setTxAmountStr(e.target.value);
                    setTxModalError(null);
                  }}
                  placeholder="0"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2 text-base font-mono font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* Date */}
              <div>
                <label
                  htmlFor="tx-date"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  {lang === 'bn' ? 'তারিখ (Date)' : 'Date'}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {/* Note / Purpose */}
              <div>
                <label
                  htmlFor="tx-note"
                  className="block text-xs sm:text-sm font-bold text-slate-800 mb-1"
                >
                  {txModalState.mode === 'due'
                    ? lang === 'bn'
                      ? 'নোট / পণ্যের বিবরণ'
                      : 'Note / Purpose (Item or Service)'
                    : lang === 'bn'
                      ? 'নোট (ঐচ্ছিক)'
                      : 'Note (Optional)'}{' '}
                  {txModalState.mode === 'due' && (
                    <span className="text-red-600">*</span>
                  )}
                </label>
                <textarea
                  id="tx-note"
                  rows={2}
                  maxLength={400}
                  required={txModalState.mode === 'due'}
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder={
                    txModalState.mode === 'due'
                      ? lang === 'bn'
                        ? 'গ্রাহক কী নিয়েছে বা কোন পরিষেবা নিয়েছে লিখুন...'
                        : 'Describe what the customer purchased or service provided...'
                      : lang === 'bn'
                        ? 'যেমন: নগদ পেমেন্ট, UPI / PhonePe...'
                        : 'Optional payment note (e.g., Cash, UPI...)'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/30 focus:border-[#003B73]"
                />
              </div>

              {txModalError && (
                <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{txModalError}</span>
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTxModalState(null)}
                  disabled={savingTx}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingTx || txPreview.isNegative}
                  className={`min-h-[42px] px-5 rounded-xl disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
                    txModalState.mode === 'due'
                      ? 'bg-[#D91E2A] hover:bg-[#B81621]'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingTx
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : txModalState.editingTx
                        ? lang === 'bn'
                          ? 'আপডেট সংরক্ষণ'
                          : 'Save Changes'
                        : txModalState.mode === 'due'
                          ? lang === 'bn'
                            ? 'বাকি যোগ করুন'
                            : 'Save Due (+)'
                          : lang === 'bn'
                            ? 'পেমেন্ট সংরক্ষণ'
                            : 'Save Payment (−)'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 3: DELETE CUSTOMER CONFIRMATION                              */}
      {/* ================================================================== */}
      {deleteCustomerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-red-700">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold">
                {lang === 'bn' ? 'গ্রাহক মুছে ফেলার নিশ্চিতকরণ' : 'Delete Customer Account'}
              </h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                {lang === 'bn'
                  ? `আপনি কি নিশ্চিত যে "${deleteCustomerTarget.account.customerName}" এবং তার সমস্ত লেনদেন (${deleteCustomerTarget.transactions.length}টি) স্থায়ীভাবে মুছে ফেলতে চান?`
                  : `Are you sure you want to permanently delete "${deleteCustomerTarget.account.customerName}" and all ${deleteCustomerTarget.transactions.length} associated transaction(s)?`}
              </p>
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900 font-semibold">
                Current Outstanding Balance:{' '}
                <span className="font-mono font-extrabold">
                  {formatInr(deleteCustomerTarget.currentDue)}
                </span>
              </div>
            </div>
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCustomerTarget(null)}
                disabled={deletingCustomer}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCustomer}
                disabled={deletingCustomer}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold"
              >
                {deletingCustomer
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

      {/* ================================================================== */}
      {/* MODAL 4: DELETE TRANSACTION CONFIRMATION                           */}
      {/* ================================================================== */}
      {deleteTxTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-red-700">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold">
                {lang === 'bn' ? 'লেনদেন মুছে ফেলার নিশ্চিতকরণ' : 'Delete Transaction'}
              </h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                {lang === 'bn'
                  ? `আপনি কি নিশ্চিত যে "${deleteTxTarget.customerName}" এর এই লেনদেনটি মুছে ফেলতে চান? বাকি হিসাব স্বয়ংক্রিয়ভাবে পুনরায় গণনা হবে।`
                  : `Are you sure you want to delete this transaction for "${deleteTxTarget.customerName}"? All remaining balances will recalculate automatically.`}
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <div>
                  <span className="font-semibold">Date:</span>{' '}
                  {formatDisplayDate(deleteTxTarget.tx.date, lang)}
                </div>
                <div>
                  <span className="font-semibold">Type:</span>{' '}
                  {deleteTxTarget.tx.type === 'due' ? 'Due Added (+)' : 'Payment Received (−)'}{' '}
                  ·{' '}
                  <span className="font-mono font-bold">
                    {formatInr(deleteTxTarget.tx.amount)}
                  </span>
                </div>
                {deleteTxTarget.tx.note && (
                  <div>
                    <span className="font-semibold">Note:</span> {deleteTxTarget.tx.note}
                  </div>
                )}
              </div>
            </div>
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTxTarget(null)}
                disabled={deletingTx}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTx}
                disabled={deletingTx}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold"
              >
                {deletingTx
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
