import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CustomerDueAccount,
  CustomerDueAccountInput,
  CustomerDueAccountSummary,
  CustomerDueAccountUpdateInput,
  CustomerDueMonthlyRow,
  CustomerDueOverallSummary,
  CustomerDueTransaction,
  CustomerDueTransactionInput,
  CustomerDueTransactionType,
  CustomerDueTransactionWithBalance,
} from '../types';

export const CUSTOMER_DUE_ACCOUNTS_COLLECTION = 'customer_due_accounts' as const;
export const CUSTOMER_DUE_TRANSACTIONS_COLLECTION = 'customer_due_transactions' as const;
export const CUSTOMER_DUE_SHOP_ID = 'customer_due_main' as const;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MOBILE_REGEX = /^[0-9+\-\s]*$/;

function requireSignedInUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required. Please sign in again.');
  }
  return uid;
}

export function roundDueCurrency(val: number): number {
  return Math.round(val * 100) / 100;
}

function normalizeTextForDup(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeMobileForDup(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

/**
 * Deterministic chronological sort for a customer's ledger transactions.
 */
export function sortTransactionsChronologically(
  list: CustomerDueTransaction[]
): CustomerDueTransaction[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.isOpeningEntry !== b.isOpeningEntry) return a.isOpeningEntry ? -1 : 1;
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    if (aMs !== bMs) return aMs - bMs;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Computes independent customer ledgers, running balances, and overall live summary.
 * Formula: Current Due = Previous Due + New Due - Payment Received
 */
export function computeCustomerDueLedgers(
  accounts: CustomerDueAccount[],
  transactions: CustomerDueTransaction[]
): {
  summaries: CustomerDueAccountSummary[];
  byCustomerId: Map<string, CustomerDueAccountSummary>;
  overall: CustomerDueOverallSummary;
} {
  const txByCustomer = new Map<string, CustomerDueTransaction[]>();
  for (const tx of transactions) {
    const arr = txByCustomer.get(tx.customerId);
    if (arr) {
      arr.push(tx);
    } else {
      txByCustomer.set(tx.customerId, [tx]);
    }
  }

  const summaries: CustomerDueAccountSummary[] = [];
  const byCustomerId = new Map<string, CustomerDueAccountSummary>();

  let totalOutstandingDue = 0;
  let totalReceivedAll = 0;
  let pendingCustomers = 0;

  for (const account of accounts) {
    const rawList = txByCustomer.get(account.id) ?? [];
    const sorted = sortTransactionsChronologically(rawList);

    let running = 0;
    let totalDueAdded = 0;
    let totalReceived = 0;
    let lastTransactionDate = account.openingDate;

    const withBalance: CustomerDueTransactionWithBalance[] = sorted.map((tx) => {
      if (tx.type === 'due') {
        running = roundDueCurrency(running + tx.amount);
        totalDueAdded = roundDueCurrency(totalDueAdded + tx.amount);
      } else {
        running = roundDueCurrency(running - tx.amount);
        totalReceived = roundDueCurrency(totalReceived + tx.amount);
      }
      if (tx.date > lastTransactionDate) {
        lastTransactionDate = tx.date;
      }
      return {
        ...tx,
        runningBalance: Math.max(0, running),
      };
    });

    const currentDue = roundDueCurrency(Math.max(0, totalDueAdded - totalReceived));
    totalOutstandingDue = roundDueCurrency(totalOutstandingDue + currentDue);
    totalReceivedAll = roundDueCurrency(totalReceivedAll + totalReceived);
    if (currentDue > 0) {
      pendingCustomers += 1;
    }

    const summary: CustomerDueAccountSummary = {
      account,
      totalDueAdded,
      totalReceived,
      currentDue,
      lastTransactionDate,
      transactions: withBalance,
    };

    summaries.push(summary);
    byCustomerId.set(account.id, summary);
  }

  // Sort customers: highest pending due first, then most recent activity, then name
  summaries.sort((a, b) => {
    if (a.currentDue !== b.currentDue) return b.currentDue - a.currentDue;
    if (a.lastTransactionDate !== b.lastTransactionDate) {
      return b.lastTransactionDate.localeCompare(a.lastTransactionDate);
    }
    return a.account.customerName.localeCompare(b.account.customerName);
  });

  return {
    summaries,
    byCustomerId,
    overall: {
      totalOutstandingDue,
      totalReceived: totalReceivedAll,
      totalCustomers: accounts.length,
      pendingCustomers,
    },
  };
}

/**
 * Computes Monthly Customer Due Report with accurate date-based Opening and Closing balances.
 * Accounting Identity: Closing Due = Opening Due + New Due Added - Payment Received
 */
export function computeMonthlyDueReport(
  accounts: CustomerDueAccount[],
  transactions: CustomerDueTransaction[],
  year: number,
  month: number // 1..12
): {
  rows: CustomerDueMonthlyRow[];
  totals: {
    openingDue: number;
    newDueAdded: number;
    paymentReceived: number;
    closingDue: number;
  };
} {
  const monthStr = String(month).padStart(2, '0');
  const monthPrefix = `${year}-${monthStr}`;
  const monthStart = `${monthPrefix}-01`;
  const monthEnd = `${monthPrefix}-31`;

  const txByCustomer = new Map<string, CustomerDueTransaction[]>();
  for (const tx of transactions) {
    const arr = txByCustomer.get(tx.customerId);
    if (arr) arr.push(tx);
    else txByCustomer.set(tx.customerId, [tx]);
  }

  const rows: CustomerDueMonthlyRow[] = [];
  let sumOpening = 0;
  let sumNewDue = 0;
  let sumReceived = 0;
  let sumClosing = 0;

  for (const account of accounts) {
    const customerTxs = sortTransactionsChronologically(txByCustomer.get(account.id) ?? []);

    let priorNet = 0;
    let inMonthOpening = 0;
    let newDueAdded = 0;
    let paymentReceived = 0;
    const monthTransactions: CustomerDueTransaction[] = [];

    for (const tx of customerTxs) {
      if (tx.date < monthStart) {
        priorNet = roundDueCurrency(
          tx.type === 'due' ? priorNet + tx.amount : priorNet - tx.amount
        );
      } else if (tx.date >= monthStart && tx.date <= monthEnd) {
        monthTransactions.push(tx);
        if (tx.type === 'due') {
          if (tx.isOpeningEntry) {
            inMonthOpening = roundDueCurrency(inMonthOpening + tx.amount);
          } else {
            newDueAdded = roundDueCurrency(newDueAdded + tx.amount);
          }
        } else {
          paymentReceived = roundDueCurrency(paymentReceived + tx.amount);
        }
      }
    }

    const openingDue = roundDueCurrency(Math.max(0, priorNet + inMonthOpening));
    const closingDue = roundDueCurrency(
      Math.max(0, openingDue + newDueAdded - paymentReceived)
    );

    const hasActivityOrBalance =
      openingDue > 0 ||
      newDueAdded > 0 ||
      paymentReceived > 0 ||
      closingDue > 0 ||
      monthTransactions.length > 0;

    if (!hasActivityOrBalance) continue;

    rows.push({
      account,
      openingDue,
      newDueAdded,
      paymentReceived,
      closingDue,
      monthTransactions,
    });

    sumOpening = roundDueCurrency(sumOpening + openingDue);
    sumNewDue = roundDueCurrency(sumNewDue + newDueAdded);
    sumReceived = roundDueCurrency(sumReceived + paymentReceived);
    sumClosing = roundDueCurrency(sumClosing + closingDue);
  }

  rows.sort((a, b) => {
    if (a.closingDue !== b.closingDue) return b.closingDue - a.closingDue;
    return a.account.customerName.localeCompare(b.account.customerName);
  });

  return {
    rows,
    totals: {
      openingDue: sumOpening,
      newDueAdded: sumNewDue,
      paymentReceived: sumReceived,
      closingDue: sumClosing,
    },
  };
}

// ============================================================================
// REAL-TIME FIRESTORE SUBSCRIPTIONS
// ============================================================================

export function subscribeCustomerDueAccounts(
  onData: (accounts: CustomerDueAccount[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, CUSTOMER_DUE_ACCOUNTS_COLLECTION),
    where('shopId', '==', CUSTOMER_DUE_SHOP_ID),
    limit(2000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CustomerDueAccount[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          shopId: CUSTOMER_DUE_SHOP_ID,
          customerName: String(data.customerName ?? ''),
          mobileNumber: String(data.mobileNumber ?? ''),
          customerAddress: String(data.customerAddress ?? ''),
          openingDate: String(data.openingDate ?? ''),
          openingNote: String(data.openingNote ?? ''),
          createdByUid: String(data.createdByUid ?? ''),
          updatedByUid: String(data.updatedByUid ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CUSTOMER_DUE_ACCOUNTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCustomerDueTransactions(
  onData: (transactions: CustomerDueTransaction[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION),
    where('shopId', '==', CUSTOMER_DUE_SHOP_ID),
    limit(5000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CustomerDueTransaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawType = String(data.type ?? 'due');
        const type: CustomerDueTransactionType =
          rawType === 'payment' ? 'payment' : 'due';
        return {
          id: d.id,
          shopId: CUSTOMER_DUE_SHOP_ID,
          customerId: String(data.customerId ?? ''),
          type,
          amount: roundDueCurrency(Math.max(0, Number(data.amount ?? 0))),
          date: String(data.date ?? ''),
          note: String(data.note ?? ''),
          isOpeningEntry: Boolean(data.isOpeningEntry),
          createdByUid: String(data.createdByUid ?? ''),
          updatedByUid: String(data.updatedByUid ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(
          error,
          OperationType.LIST,
          CUSTOMER_DUE_TRANSACTIONS_COLLECTION
        );
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// ============================================================================
// CUSTOMER ACCOUNT CRUD (Atomic Opening Due Entry)
// ============================================================================

export async function createCustomerDueAccount(
  input: CustomerDueAccountInput,
  existingAccounts: CustomerDueAccount[]
): Promise<string> {
  const uid = requireSignedInUid();
  const customerName = input.customerName.trim().slice(0, 120);
  const mobileNumber = input.mobileNumber.trim().slice(0, 20);
  const customerAddress = input.customerAddress.trim().slice(0, 400);
  const openingDate = input.date.trim();
  const openingNote = input.note.trim().slice(0, 400);
  const openingDue = roundDueCurrency(Number(input.openingDue || 0));

  if (!customerName) {
    throw new Error('Customer Name is required.');
  }
  if (mobileNumber && !MOBILE_REGEX.test(mobileNumber)) {
    throw new Error('Mobile Number may contain only digits, +, -, and spaces.');
  }
  if (!ISO_DATE_REGEX.test(openingDate)) {
    throw new Error('Please choose a valid Date (YYYY-MM-DD).');
  }
  if (!Number.isFinite(openingDue) || openingDue < 0 || openingDue > 10000000) {
    throw new Error('Opening Due Amount must be a valid non-negative amount.');
  }

  // Duplicate customer safeguard (same name + same mobile number)
  const normName = normalizeTextForDup(customerName);
  const normMobile = normalizeMobileForDup(mobileNumber);
  const dup = existingAccounts.find((acc) => {
    const sameName = normalizeTextForDup(acc.customerName) === normName;
    if (!sameName) return false;
    if (normMobile && normalizeMobileForDup(acc.mobileNumber) === normMobile) {
      return true;
    }
    if (!normMobile && !normalizeMobileForDup(acc.mobileNumber)) {
      return true;
    }
    return false;
  });
  if (dup) {
    throw new Error(
      `Customer "${dup.customerName}"${dup.mobileNumber ? ` (${dup.mobileNumber})` : ''} already exists in Customer Due / বাকি খাতা. Open their account to add due or receive payment.`
    );
  }

  const accountRef = doc(collection(db, CUSTOMER_DUE_ACCOUNTS_COLLECTION));
  const batch = writeBatch(db);

  batch.set(accountRef, {
    shopId: CUSTOMER_DUE_SHOP_ID,
    customerName,
    mobileNumber,
    customerAddress,
    openingDate,
    openingNote,
    createdByUid: uid,
    updatedByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (openingDue > 0) {
    const txRef = doc(collection(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION));
    batch.set(txRef, {
      shopId: CUSTOMER_DUE_SHOP_ID,
      customerId: accountRef.id,
      type: 'due',
      amount: openingDue,
      date: openingDate,
      note: openingNote || 'Opening Due',
      isOpeningEntry: true,
      createdByUid: uid,
      updatedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return accountRef.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${CUSTOMER_DUE_ACCOUNTS_COLLECTION}/${accountRef.id}`
    );
  }
}

export async function updateCustomerDueAccount(
  accountId: string,
  input: CustomerDueAccountUpdateInput
): Promise<void> {
  const uid = requireSignedInUid();
  const customerName = input.customerName.trim().slice(0, 120);
  const mobileNumber = input.mobileNumber.trim().slice(0, 20);
  const customerAddress = input.customerAddress.trim().slice(0, 400);
  const openingDate = input.openingDate.trim();
  const openingNote = input.openingNote.trim().slice(0, 400);

  if (!customerName) {
    throw new Error('Customer Name is required.');
  }
  if (mobileNumber && !MOBILE_REGEX.test(mobileNumber)) {
    throw new Error('Mobile Number may contain only digits, +, -, and spaces.');
  }
  if (!ISO_DATE_REGEX.test(openingDate)) {
    throw new Error('Please choose a valid Date (YYYY-MM-DD).');
  }

  const ref = doc(db, CUSTOMER_DUE_ACCOUNTS_COLLECTION, accountId);

  try {
    await updateDoc(ref, {
      customerName,
      mobileNumber,
      customerAddress,
      openingDate,
      openingNote,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${CUSTOMER_DUE_ACCOUNTS_COLLECTION}/${accountId}`
    );
  }
}

export async function deleteCustomerDueAccountWithHistory(
  accountId: string,
  allTransactions: CustomerDueTransaction[]
): Promise<{ deletedTxCount: number }> {
  requireSignedInUid();
  const customerTxs = allTransactions.filter((tx) => tx.customerId === accountId);

  try {
    // Delete associated transactions in chunks of 400 to stay well under Firestore 500-op batch limit
    const chunkSize = 400;
    for (let i = 0; i < customerTxs.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = customerTxs.slice(i, i + chunkSize);
      for (const tx of slice) {
        batch.delete(doc(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION, tx.id));
      }
      if (i + chunkSize >= customerTxs.length) {
        batch.delete(doc(db, CUSTOMER_DUE_ACCOUNTS_COLLECTION, accountId));
      }
      await batch.commit();
    }

    if (customerTxs.length === 0) {
      await deleteDoc(doc(db, CUSTOMER_DUE_ACCOUNTS_COLLECTION, accountId));
    }

    return { deletedTxCount: customerTxs.length };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${CUSTOMER_DUE_ACCOUNTS_COLLECTION}/${accountId}`
    );
  }
}

// ============================================================================
// TRANSACTION CRUD (Add Due +, Receive Payment -, Edit, Delete)
// ============================================================================

function computeCustomerNetBalance(
  customerId: string,
  transactions: CustomerDueTransaction[]
): number {
  let dueSum = 0;
  let paySum = 0;
  for (const tx of transactions) {
    if (tx.customerId !== customerId) continue;
    if (tx.type === 'due') dueSum = roundDueCurrency(dueSum + tx.amount);
    else paySum = roundDueCurrency(paySum + tx.amount);
  }
  return roundDueCurrency(dueSum - paySum);
}

export async function addCustomerDueTransaction(
  input: CustomerDueTransactionInput,
  existingTransactions: CustomerDueTransaction[]
): Promise<string> {
  const uid = requireSignedInUid();
  const amount = roundDueCurrency(Number(input.amount));
  const date = input.date.trim();
  const note = input.note.trim().slice(0, 400);

  if (!input.customerId) {
    throw new Error('Please select a customer account.');
  }
  if (input.type !== 'due' && input.type !== 'payment') {
    throw new Error('Invalid transaction type.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    throw new Error('Amount must be greater than ₹0.');
  }
  if (!ISO_DATE_REGEX.test(date)) {
    throw new Error('Please select a valid Date (YYYY-MM-DD).');
  }
  if (input.type === 'due' && !note) {
    throw new Error('Please enter a Note / Purpose describing the credit purchase or service.');
  }

  // Strictly prevent negative customer balance
  const currentBalance = computeCustomerNetBalance(input.customerId, existingTransactions);
  if (input.type === 'payment' && amount > currentBalance + 0.001) {
    throw new Error(
      `Payment amount (₹${amount.toLocaleString('en-IN')}) exceeds current outstanding due (₹${Math.max(0, currentBalance).toLocaleString('en-IN')}). Negative due is not allowed.`
    );
  }

  // Prevent accidental duplicate transaction on same customer, date, type, amount & note
  const normNote = normalizeTextForDup(note);
  const duplicateTx = existingTransactions.find(
    (tx) =>
      tx.customerId === input.customerId &&
      tx.type === input.type &&
      tx.date === date &&
      Math.abs(tx.amount - amount) < 0.005 &&
      normalizeTextForDup(tx.note) === normNote
  );
  if (duplicateTx) {
    throw new Error(
      'Duplicate entry prevented: an identical transaction with the same date, amount, and note already exists. Add a distinguishing note if this is a separate transaction.'
    );
  }

  const txRef = doc(collection(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION));

  try {
    await setDoc(txRef, {
      shopId: CUSTOMER_DUE_SHOP_ID,
      customerId: input.customerId,
      type: input.type,
      amount,
      date,
      note,
      isOpeningEntry: Boolean(input.isOpeningEntry),
      createdByUid: uid,
      updatedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return txRef.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${CUSTOMER_DUE_TRANSACTIONS_COLLECTION}/${txRef.id}`
    );
  }
}

export async function updateCustomerDueTransaction(
  transactionId: string,
  input: CustomerDueTransactionInput,
  existingTransactions: CustomerDueTransaction[]
): Promise<void> {
  const uid = requireSignedInUid();
  const amount = roundDueCurrency(Number(input.amount));
  const date = input.date.trim();
  const note = input.note.trim().slice(0, 400);

  if (input.type !== 'due' && input.type !== 'payment') {
    throw new Error('Invalid transaction type.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    throw new Error('Amount must be greater than ₹0.');
  }
  if (!ISO_DATE_REGEX.test(date)) {
    throw new Error('Please select a valid Date (YYYY-MM-DD).');
  }
  if (input.type === 'due' && !note) {
    throw new Error('Please enter a Note / Purpose for this Due entry.');
  }

  // Verify updated customer balance will not become negative
  const simulated = existingTransactions.map((tx) =>
    tx.id === transactionId
      ? {
          ...tx,
          type: input.type,
          amount,
          date,
          note,
          isOpeningEntry: Boolean(input.isOpeningEntry),
        }
      : tx
  );
  const projectedBalance = computeCustomerNetBalance(input.customerId, simulated);
  if (projectedBalance < -0.001) {
    throw new Error(
      `Cannot save change: customer's outstanding due would become negative (₹${projectedBalance.toLocaleString('en-IN')}).`
    );
  }

  // Prevent accidental duplicate against other transactions
  const normNote = normalizeTextForDup(note);
  const dup = existingTransactions.find(
    (tx) =>
      tx.id !== transactionId &&
      tx.customerId === input.customerId &&
      tx.type === input.type &&
      tx.date === date &&
      Math.abs(tx.amount - amount) < 0.005 &&
      normalizeTextForDup(tx.note) === normNote
  );
  if (dup) {
    throw new Error(
      'An identical transaction with the same date, amount, and note already exists for this customer.'
    );
  }

  const ref = doc(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION, transactionId);

  try {
    await updateDoc(ref, {
      type: input.type,
      amount,
      date,
      note,
      isOpeningEntry: Boolean(input.isOpeningEntry),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${CUSTOMER_DUE_TRANSACTIONS_COLLECTION}/${transactionId}`
    );
  }
}

export async function deleteCustomerDueTransaction(
  transaction: CustomerDueTransaction,
  existingTransactions: CustomerDueTransaction[]
): Promise<void> {
  requireSignedInUid();

  const remainingList = existingTransactions.filter((tx) => tx.id !== transaction.id);
  const projectedBalance = computeCustomerNetBalance(
    transaction.customerId,
    remainingList
  );
  if (projectedBalance < -0.001) {
    throw new Error(
      `Cannot delete this Due entry: total received payments would exceed total dues by ₹${Math.abs(projectedBalance).toLocaleString('en-IN')}. Delete or reduce the corresponding payment first.`
    );
  }

  const ref = doc(db, CUSTOMER_DUE_TRANSACTIONS_COLLECTION, transaction.id);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${CUSTOMER_DUE_TRANSACTIONS_COLLECTION}/${transaction.id}`
    );
  }
}
