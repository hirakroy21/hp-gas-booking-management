import React, { useMemo, useState } from 'react';
import {
  Search,
  Calendar,
  IndianRupee,
  Flame,
  History,
  Pencil,
  Trash2,
  Phone,
  MapPin,
  Package,
} from 'lucide-react';
import type {
  BharatDatewiseBookingRow,
  BharatPaymentFilter,
  BharatPaymentSummary,
  CustomerRecord,
  LanguageMode,
} from '../types';
import { t, tSplit } from '../lib/i18n';
import { formatDisplayDate } from '../lib/dateUtils';
import {
  formatInrAmount,
  groupBharatBookingsByDate,
} from '../lib/bharatBookingUtils';
import type { DeleteTargetCustomer } from './DeleteConfirmModal';

interface BharatDatewiseBookingListProps {
  lang: LanguageMode;
  rows: BharatDatewiseBookingRow[];
  summary: BharatPaymentSummary;
  loading: boolean;
  paymentFilter: BharatPaymentFilter;
  onPaymentFilterChange: (filter: BharatPaymentFilter) => void;
  onEditPayment: (row: BharatDatewiseBookingRow) => void;
  onBookGas: (customer: CustomerRecord) => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onDeleteCustomer: (target: DeleteTargetCustomer) => void;
  onViewCustomerHistory: (customer: CustomerRecord) => void;
  onSwitchToAllCustomers: () => void;
}

export const BharatDatewiseBookingList: React.FC<BharatDatewiseBookingListProps> = ({
  lang,
  rows,
  summary,
  loading,
  paymentFilter,
  onPaymentFilterChange,
  onEditPayment,
  onBookGas,
  onEditCustomer,
  onDeleteCustomer,
  onViewCustomerHistory,
  onSwitchToAllCustomers,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('');

  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    for (const r of rows) {
      dates.add(r.bookingDate);
    }
    return Array.from(dates);
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (selectedDate && row.bookingDate !== selectedDate) return false;
      if (paymentFilter === 'paid' && !row.paymentStatus) return false;
      if (paymentFilter === 'due' && row.paymentStatus) return false;
      if (q) {
        const matches =
          row.customerName.toLowerCase().includes(q) ||
          row.consumerNumber.toLowerCase().includes(q) ||
          row.mobileNumber.toLowerCase().includes(q) ||
          row.fullAddress.toLowerCase().includes(q) ||
          row.bookingDate.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [rows, searchQuery, selectedDate, paymentFilter]);

  const dateGroups = useMemo(
    () => groupBharatBookingsByDate(filteredRows),
    [filteredRows]
  );

  const yesShort = lang === 'bn' ? 'হ্যাঁ' : 'Yes';
  const noShort = lang === 'bn' ? 'না' : 'No';

  return (
    <div className="space-y-4">
      {/* Live Payment Quantity Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-slate-700">
            {tSplit('statTotalBookedQty', lang).primary}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#003B73] mt-1">
            {summary.totalBookedQuantity}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">
              {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
            </span>
          </p>
        </div>
        <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-slate-700">
            {tSplit('statPaymentDoneQty', lang).primary}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
            {summary.paymentDoneQuantity}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">
              {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
            </span>
          </p>
        </div>
        <div className="bg-rose-50/75 border border-rose-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-slate-700">
            {tSplit('statPaymentDueQty', lang).primary}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-800 mt-1">
            {summary.paymentDueQuantity}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">
              {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
            </span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-slate-700">
            {lang === 'bn' ? 'মোট প্রাপ্ত টাকা (₹)' : 'Total Paid Amount (₹)'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatInrAmount(summary.totalPaymentAmount)}
          </p>
        </div>
      </div>

      {/* Search, Date & Payment Status Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder', lang)}
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50/60 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
              <select
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter by booking date"
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-mono text-slate-900"
              >
                <option value="">
                  {lang === 'bn' ? 'সব বুকিং তারিখ' : 'All Booking Dates'} ({availableDates.length})
                </option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs sm:text-sm text-slate-600 font-medium whitespace-nowrap">
              {lang === 'bn' ? 'মোট রেকর্ড:' : 'Showing:'}{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {filteredRows.length}
              </strong>{' '}
              / <span className="font-mono tabular-nums">{rows.length}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {[
            {
              id: 'all' as const,
              label: lang === 'bn' ? 'সকল বুকিং' : 'All Bookings',
            },
            {
              id: 'paid' as const,
              label: `✓ ${tSplit('paymentCompleted', lang).primary} (${yesShort})`,
            },
            {
              id: 'due' as const,
              label: `⏳ ${tSplit('paymentPending', lang).primary} (${noShort})`,
            },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onPaymentFilterChange(btn.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                paymentFilter === btn.id
                  ? btn.id === 'paid'
                    ? 'bg-emerald-700 text-white'
                    : btn.id === 'due'
                      ? 'bg-rose-700 text-white'
                      : 'bg-[#003B73] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Date-wise Grouped Content */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : dateGroups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-800">
            {rows.length === 0
              ? lang === 'bn'
                ? 'এখনো কোনো ভারত গ্যাস বুকিং রেকর্ড নেই।'
                : 'No Bharat Gas booking records yet.'
              : lang === 'bn'
                ? 'নির্বাচিত ফিল্টারে কোনো বুকিং পাওয়া যায়নি।'
                : 'No matching bookings found for this filter.'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {rows.length === 0
              ? lang === 'bn'
                ? 'নতুন গ্রাহক যোগ করে বা "সকল গ্রাহক তালিকা" থেকে গ্যাস বুক করলে এখানে তারিখ অনুযায়ী তালিকা দেখা যাবে।'
                : 'Book gas for a customer from All Customers List or Gas Booking to see date-wise bookings and payment tracking here.'
              : lang === 'bn'
                ? 'অন্য তারিখ, সার্চ বা পেমেন্ট ফিল্টার চেষ্টা করুন।'
                : 'Try clearing the search, date, or payment filter.'}
          </p>
          {rows.length === 0 && (
            <button
              type="button"
              onClick={onSwitchToAllCustomers}
              className="mt-1 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#003B73] text-white text-sm font-semibold hover:bg-[#002d59]"
            >
              <span>{t('allCustomersMaster', lang)}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {dateGroups.map((group) => (
            <section
              key={group.bookingDate}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs"
            >
              {/* Date Group Header */}
              <div className="px-4 sm:px-5 py-3 bg-[#003B73] text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-sky-200 shrink-0" />
                  <h2 className="text-sm sm:text-base font-bold font-mono tracking-tight">
                    {formatDisplayDate(group.bookingDate, lang === 'bn' ? 'bn' : 'en')}{' '}
                    <span className="text-xs font-normal text-sky-200">
                      ({group.bookingDate})
                    </span>
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                  <span className="text-sky-100">
                    {lang === 'bn' ? 'মোট সিলিন্ডার:' : 'Total Qty:'}{' '}
                    <strong className="font-mono text-white">{group.totalQty}</strong>
                  </span>
                  <span className="text-emerald-200">
                    {lang === 'bn' ? 'পেমেন্ট সম্পন্ন:' : 'Paid Qty:'}{' '}
                    <strong className="font-mono text-white">{group.paidQty}</strong>
                  </span>
                  <span className="text-rose-200">
                    {lang === 'bn' ? 'বাকি:' : 'Due Qty:'}{' '}
                    <strong className="font-mono text-white">{group.dueQty}</strong>
                  </span>
                  <span className="text-amber-200 font-mono">
                    {formatInrAmount(group.totalAmount)}
                  </span>
                </div>
              </div>

              {/* Desktop Table for this Date Group */}
              <div className="hidden xl:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Sl.</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('customerName', lang).primary}
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('consumerNumber', lang).primary}
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('mobileNumber', lang).primary}
                      </th>
                      <th className="py-2.5 px-3">{tSplit('fullAddress', lang).primary}</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('nextBookingDate', lang).primary}
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Qty</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('paymentStatus', lang).primary}
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('paymentAmount', lang).primary}
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {tSplit('paymentDate', lang).primary}
                      </th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">
                        {tSplit('actions', lang).primary}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {group.items.map((row) => {
                      const isReady = row.bookingCycleStatus === 'READY_TO_BOOK';
                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors ${
                            row.paymentStatus
                              ? 'bg-emerald-50/40 hover:bg-emerald-50/80'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-3.5 font-mono text-xs font-bold text-slate-600 whitespace-nowrap">
                            <div>#{row.serialNumber}</div>
                            <div className="text-[10px] font-normal text-slate-400">
                              Day #{row.dateSerialNumber}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-bold text-slate-900">{row.customerName}</div>
                            <div className="text-[11px] mt-0.5">
                              {isReady ? (
                                <span className="font-semibold text-emerald-700">
                                  🟢 {tSplit('statusReadyToBook', lang).primary}
                                </span>
                              ) : (
                                <span className="font-semibold text-amber-700">
                                  🟡 {tSplit('statusAlreadyBooked', lang).primary}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {row.consumerNumber}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {row.mobileNumber || '—'}
                          </td>
                          <td
                            className="py-3 px-3 text-xs text-slate-700 max-w-[180px] truncate"
                            title={row.fullAddress}
                          >
                            {row.fullAddress || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {row.nextBookingDate
                              ? formatDisplayDate(
                                  row.nextBookingDate,
                                  lang === 'bn' ? 'bn' : 'en'
                                )
                              : '—'}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-900">
                              {row.cylinderQuantity}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onEditPayment(row)}
                              className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors ${
                                row.paymentStatus
                                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                  : 'bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300'
                              }`}
                            >
                              {row.paymentStatus ? yesShort : noShort}
                            </button>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                            {formatInrAmount(row.paymentAmount)}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {row.paymentDate
                              ? formatDisplayDate(
                                  row.paymentDate,
                                  lang === 'bn' ? 'bn' : 'en'
                                )
                              : '—'}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onEditPayment(row)}
                                className="min-h-[36px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                <span>{lang === 'bn' ? 'পেমেন্ট' : 'Payment'}</span>
                              </button>
                              {row.customerRecord && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onBookGas(row.customerRecord!)}
                                    title={t('bookGas', lang)}
                                    className="min-w-[36px] min-h-[36px] rounded-lg bg-[#003B73] hover:bg-[#002d59] text-white flex items-center justify-center"
                                  >
                                    <Flame className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onViewCustomerHistory(row.customerRecord!)}
                                    title={t('history', lang)}
                                    className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onEditCustomer(row.customerRecord!)}
                                    title={t('edit', lang)}
                                    className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onDeleteCustomer({
                                    id: row.customerId,
                                    customerName: row.customerName,
                                    consumerNumber: row.consumerNumber,
                                    consumerNumberKey: row.customerRecord?.consumerNumberKey,
                                    customerRecord: row.customerRecord,
                                  })
                                }
                                title={t('delete', lang)}
                                aria-label="Delete Customer"
                                className="min-w-[36px] min-h-[36px] rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Cards for this Date Group */}
              <div className="xl:hidden divide-y divide-slate-200">
                {group.items.map((row) => {
                  const isReady = row.bookingCycleStatus === 'READY_TO_BOOK';
                  return (
                    <article
                      key={row.id}
                      className={`p-4 space-y-3 ${
                        row.paymentStatus ? 'bg-emerald-50/35' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              Sl. #{row.serialNumber}
                            </span>
                            <h3 className="text-base font-bold text-slate-900 truncate">
                              {row.customerName}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700 mt-1">
                            <span className="font-mono font-semibold">
                              #{row.consumerNumber}
                            </span>
                            {row.mobileNumber && (
                              <>
                                <span aria-hidden="true">·</span>
                                <a
                                  href={`tel:${row.mobileNumber}`}
                                  className="font-mono inline-flex items-center gap-1 text-[#003B73] font-semibold"
                                >
                                  <Phone className="w-3 h-3" />
                                  {row.mobileNumber}
                                </a>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              isReady ? 'text-emerald-800' : 'text-amber-800'
                            }`}
                          >
                            {isReady
                              ? `🟢 ${tSplit('statusReadyToBook', lang).primary}`
                              : `🟡 ${tSplit('statusAlreadyBooked', lang).primary}`}
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 mt-0.5 inline-flex items-center gap-1">
                            <Package className="w-3 h-3" />
                            <span>
                              {row.cylinderQuantity} {lang === 'bn' ? 'সিলিন্ডার' : 'cyl'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {row.fullAddress && (
                        <p className="text-xs text-slate-700 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          <span>{row.fullAddress}</span>
                        </p>
                      )}

                      {/* Payment Details Panel */}
                      <div
                        className={`rounded-xl border p-3 grid grid-cols-3 gap-2 text-xs ${
                          row.paymentStatus
                            ? 'bg-emerald-50 border-emerald-200'
                            : 'bg-rose-50/70 border-rose-200'
                        }`}
                      >
                        <div>
                          <span className="text-slate-500 block">
                            {tSplit('paymentStatus', lang).primary}
                          </span>
                          <span
                            className={`font-bold text-sm ${
                              row.paymentStatus ? 'text-emerald-800' : 'text-rose-800'
                            }`}
                          >
                            {row.paymentStatus
                              ? `${yesShort} ✓`
                              : `${noShort} (${lang === 'bn' ? 'বাকি' : 'Due'})`}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">
                            {lang === 'bn' ? 'পরিমাণ (₹)' : 'Amount (₹)'}
                          </span>
                          <span className="font-mono font-bold text-sm text-slate-900">
                            {formatInrAmount(row.paymentAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">
                            {tSplit('paymentDate', lang).primary}
                          </span>
                          <span className="font-mono font-semibold text-slate-900">
                            {row.paymentDate
                              ? formatDisplayDate(
                                  row.paymentDate,
                                  lang === 'bn' ? 'bn' : 'en'
                                )
                              : '—'}
                          </span>
                        </div>
                      </div>

                      {/* Existing customer info compact line */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                        <span>
                          {tSplit('nextBookingDate', lang).primary}:{' '}
                          <strong className="font-mono text-slate-800">
                            {row.nextBookingDate
                              ? formatDisplayDate(
                                  row.nextBookingDate,
                                  lang === 'bn' ? 'bn' : 'en'
                                )
                              : '—'}
                          </strong>
                        </span>
                        <span>
                          {tSplit('homeDelivery', lang).primary}:{' '}
                          <strong>{row.homeDelivery ? yesShort : noShort}</strong>
                        </span>
                        <span>
                          {tSplit('gasDelivered', lang).primary}:{' '}
                          <strong>{row.gasDelivered ? yesShort : noShort}</strong>
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onEditPayment(row)}
                          className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-1.5"
                        >
                          <IndianRupee className="w-4 h-4" />
                          <span>{tSplit('updatePayment', lang).primary}</span>
                        </button>
                        {row.customerRecord && (
                          <>
                            <button
                              type="button"
                              onClick={() => onBookGas(row.customerRecord!)}
                              className="min-h-[44px] px-3.5 rounded-xl bg-[#003B73] text-white text-xs font-bold flex items-center gap-1"
                            >
                              <Flame className="w-4 h-4" />
                              <span>{tSplit('bookGas', lang).primary}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCustomer(row.customerRecord!)}
                              aria-label="Edit Customer"
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-700 flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteCustomer({
                              id: row.customerId,
                              customerName: row.customerName,
                              consumerNumber: row.consumerNumber,
                              consumerNumberKey: row.customerRecord?.consumerNumberKey,
                              customerRecord: row.customerRecord,
                            })
                          }
                          aria-label="Delete Customer"
                          title={t('delete', lang)}
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
