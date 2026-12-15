import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CYLINDER_SIZE_OPTIONS,
  type CylinderSizeKey,
  type CylinderStockEntry,
  type CylinderStockEntryInput,
  type GasOvenRentalInput,
  type GasOvenRentalRecord,
} from '../types';

export const GAS_OVEN_RENTALS_COLLECTION = 'gas_oven_rentals' as const;
export const GAS_OVEN_RENTAL_SHOP_ID = 'gas_oven_rental_main' as const;

export const CYLINDER_STOCK_COLLECTION = 'gas_cylinder_stock_entries' as const;
export const CYLINDER_STOCK_SHOP_ID = 'cylinder_stock_main' as const;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MOBILE_REGEX = /^[0-9+\-\s]*$/;
const VALID_CYLINDER_SIZES: CylinderSizeKey[] = ['5kg', '10kg', '14.2kg', '19kg'];

function requireSignedInUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required. Please sign in again.');
  }
  return uid;
}

function roundCurrency(val: number): number {
  return Math.round(val * 100) / 100;
}

function getCylinderLabel(size: CylinderSizeKey): string {
  return CYLINDER_SIZE_OPTIONS.find((item) => item.key === size)?.labelEn ?? size;
}

function validateAndSanitizeRentalInput(input: GasOvenRentalInput) {
  const note = input.note.trim().slice(0, 1000);
  const customerName = input.customerName.trim().slice(0, 120);
  const mobileNumber = input.mobileNumber.trim().slice(0, 20);
  const customerAddress = input.customerAddress.trim().slice(0, 400);
  const date = input.date.trim();

  if (!note) {
    throw new Error('Note / Item Details is required.');
  }
  if (!customerName) {
    throw new Error('Customer Name is required.');
  }
  if (mobileNumber && !MOBILE_REGEX.test(mobileNumber)) {
    throw new Error('Mobile Number may contain only digits, +, -, and spaces.');
  }
  if (!ISO_DATE_REGEX.test(date)) {
    throw new Error('Please choose a valid Date (YYYY-MM-DD).');
  }

  const totalAmount = roundCurrency(Number(input.totalAmount));
  const paidAmount = roundCurrency(Number(input.paidAmount));

  if (!Number.isFinite(totalAmount) || totalAmount < 0 || totalAmount > 10000000) {
    throw new Error('Total Amount must be a valid non-negative number.');
  }
  if (!Number.isFinite(paidAmount) || paidAmount < 0) {
    throw new Error('Paid Amount cannot be negative.');
  }
  if (paidAmount > totalAmount) {
    throw new Error('Paid Amount cannot exceed Total Amount.');
  }

  const dueAmount = roundCurrency(Math.max(0, totalAmount - paidAmount));

  return {
    note,
    customerName,
    mobileNumber,
    customerAddress,
    date,
    totalAmount,
    paidAmount,
    dueAmount,
  };
}

// ============================================================================
// 1. GAS OVEN ভাড়া (Separate Collection: gas_oven_rentals)
// ============================================================================

export function subscribeGasOvenRentals(
  onData: (records: GasOvenRentalRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, GAS_OVEN_RENTALS_COLLECTION),
    where('shopId', '==', GAS_OVEN_RENTAL_SHOP_ID),
    limit(2000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: GasOvenRentalRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const totalAmount = roundCurrency(Number(data.totalAmount ?? 0));
        const paidAmount = roundCurrency(Number(data.paidAmount ?? 0));
        const dueAmount = roundCurrency(
          typeof data.dueAmount === 'number'
            ? Math.max(0, data.dueAmount)
            : Math.max(0, totalAmount - paidAmount)
        );
        return {
          id: d.id,
          shopId: GAS_OVEN_RENTAL_SHOP_ID,
          note: String(data.note ?? ''),
          customerName: String(data.customerName ?? ''),
          mobileNumber: String(data.mobileNumber ?? ''),
          customerAddress: String(data.customerAddress ?? ''),
          date: String(data.date ?? ''),
          totalAmount,
          paidAmount,
          dueAmount,
          createdByUid: String(data.createdByUid ?? ''),
          updatedByUid: String(data.updatedByUid ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });

      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const aMs = a.createdAt?.toMillis?.() ?? 0;
        const bMs = b.createdAt?.toMillis?.() ?? 0;
        if (aMs !== bMs) return bMs - aMs;
        return a.customerName.localeCompare(b.customerName);
      });

      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, GAS_OVEN_RENTALS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createGasOvenRental(input: GasOvenRentalInput): Promise<string> {
  const uid = requireSignedInUid();
  const clean = validateAndSanitizeRentalInput(input);
  const newRef = doc(collection(db, GAS_OVEN_RENTALS_COLLECTION));

  try {
    await setDoc(newRef, {
      shopId: GAS_OVEN_RENTAL_SHOP_ID,
      note: clean.note,
      customerName: clean.customerName,
      mobileNumber: clean.mobileNumber,
      customerAddress: clean.customerAddress,
      date: clean.date,
      totalAmount: clean.totalAmount,
      paidAmount: clean.paidAmount,
      dueAmount: clean.dueAmount,
      createdByUid: uid,
      updatedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${GAS_OVEN_RENTALS_COLLECTION}/${newRef.id}`
    );
  }
}

export async function updateGasOvenRental(
  rentalId: string,
  input: GasOvenRentalInput
): Promise<void> {
  const uid = requireSignedInUid();
  const clean = validateAndSanitizeRentalInput(input);
  const ref = doc(db, GAS_OVEN_RENTALS_COLLECTION, rentalId);

  try {
    await updateDoc(ref, {
      note: clean.note,
      customerName: clean.customerName,
      mobileNumber: clean.mobileNumber,
      customerAddress: clean.customerAddress,
      date: clean.date,
      totalAmount: clean.totalAmount,
      paidAmount: clean.paidAmount,
      dueAmount: clean.dueAmount,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${GAS_OVEN_RENTALS_COLLECTION}/${rentalId}`
    );
  }
}

/**
 * Atomically records an additional payment on an existing Gas Oven ভাড়া customer record.
 * Prevents negative payments and overpayment even across concurrent devices.
 */
export async function addGasOvenRentalPayment(
  rentalId: string,
  additionalAmountRaw: number
): Promise<{ newPaidAmount: number; newDueAmount: number }> {
  const uid = requireSignedInUid();
  const additionalAmount = roundCurrency(Number(additionalAmountRaw));

  if (!Number.isFinite(additionalAmount) || additionalAmount <= 0) {
    throw new Error('Additional payment amount must be greater than ₹0.');
  }

  const ref = doc(db, GAS_OVEN_RENTALS_COLLECTION, rentalId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Customer rental record no longer exists.');
      }

      const data = snap.data();
      const totalAmount = roundCurrency(Number(data.totalAmount ?? 0));
      const currentPaid = roundCurrency(Number(data.paidAmount ?? 0));
      const currentDue = roundCurrency(Math.max(0, totalAmount - currentPaid));

      if (additionalAmount > currentDue + 0.001) {
        throw new Error(
          `Payment of ₹${additionalAmount.toLocaleString('en-IN')} exceeds remaining due of ₹${currentDue.toLocaleString('en-IN')}.`
        );
      }

      const newPaidAmount = roundCurrency(Math.min(totalAmount, currentPaid + additionalAmount));
      const newDueAmount = roundCurrency(Math.max(0, totalAmount - newPaidAmount));

      tx.update(ref, {
        paidAmount: newPaidAmount,
        dueAmount: newDueAmount,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });

      return { newPaidAmount, newDueAmount };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('exceeds remaining due') ||
        error.message.includes('no longer exists') ||
        error.message.includes('greater than'))
    ) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${GAS_OVEN_RENTALS_COLLECTION}/${rentalId}`
    );
  }
}

export async function deleteGasOvenRental(rentalId: string): Promise<void> {
  requireSignedInUid();
  const ref = doc(db, GAS_OVEN_RENTALS_COLLECTION, rentalId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${GAS_OVEN_RENTALS_COLLECTION}/${rentalId}`
    );
  }
}

// ============================================================================
// 2. GAS CYLINDER CALCULATION (Separate Collection: gas_cylinder_stock_entries)
// ============================================================================

export interface CylinderSizeStockSummary {
  size: CylinderSizeKey;
  totalAdded: number;
  totalSoldOut: number;
  remaining: number;
  entryCount: number;
}

export function computeCylinderStockBySize(
  entries: CylinderStockEntry[]
): Record<CylinderSizeKey, CylinderSizeStockSummary> {
  const result: Record<CylinderSizeKey, CylinderSizeStockSummary> = {
    '5kg': { size: '5kg', totalAdded: 0, totalSoldOut: 0, remaining: 0, entryCount: 0 },
    '10kg': { size: '10kg', totalAdded: 0, totalSoldOut: 0, remaining: 0, entryCount: 0 },
    '14.2kg': { size: '14.2kg', totalAdded: 0, totalSoldOut: 0, remaining: 0, entryCount: 0 },
    '19kg': { size: '19kg', totalAdded: 0, totalSoldOut: 0, remaining: 0, entryCount: 0 },
  };

  for (const entry of entries) {
    const bucket = result[entry.cylinderSize];
    if (!bucket) continue;
    bucket.totalAdded += entry.addQuantity;
    bucket.totalSoldOut += entry.soldQuantity;
    bucket.remaining = bucket.totalAdded - bucket.totalSoldOut;
    bucket.entryCount += 1;
  }

  return result;
}

function validateAndSanitizeCylinderEntry(input: CylinderStockEntryInput) {
  if (!VALID_CYLINDER_SIZES.includes(input.cylinderSize)) {
    throw new Error('Please choose a valid cylinder category (5 KG, 10 KG, 14.2 KG, or 19 KG).');
  }

  const addRaw = Number(input.addQuantity);
  const soldRaw = Number(input.soldQuantity);

  if (!Number.isInteger(addRaw) || addRaw < 0 || addRaw > 100000) {
    throw new Error('Add Cylinder quantity must be a whole number (0 or more).');
  }
  if (!Number.isInteger(soldRaw) || soldRaw < 0 || soldRaw > 100000) {
    throw new Error('Sold / Out Cylinder quantity must be a whole number (0 or more).');
  }
  if (addRaw + soldRaw < 1) {
    throw new Error('Enter at least 1 cylinder in Add Cylinder or Sold / Out Cylinder.');
  }

  const date = input.date.trim();
  if (!ISO_DATE_REGEX.test(date)) {
    throw new Error('Please choose a valid Date (YYYY-MM-DD).');
  }

  const note = input.note.trim().slice(0, 400);

  return {
    cylinderSize: input.cylinderSize,
    addQuantity: addRaw,
    soldQuantity: soldRaw,
    date,
    note,
  };
}

export function subscribeCylinderStockEntries(
  onData: (entries: CylinderStockEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, CYLINDER_STOCK_COLLECTION),
    where('shopId', '==', CYLINDER_STOCK_SHOP_ID),
    limit(2000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CylinderStockEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawSize = String(data.cylinderSize ?? '14.2kg') as CylinderSizeKey;
        const cylinderSize: CylinderSizeKey = VALID_CYLINDER_SIZES.includes(rawSize)
          ? rawSize
          : '14.2kg';
        return {
          id: d.id,
          shopId: CYLINDER_STOCK_SHOP_ID,
          cylinderSize,
          addQuantity: Math.max(0, Math.floor(Number(data.addQuantity ?? 0))),
          soldQuantity: Math.max(0, Math.floor(Number(data.soldQuantity ?? 0))),
          date: String(data.date ?? ''),
          note: String(data.note ?? ''),
          createdByUid: String(data.createdByUid ?? ''),
          updatedByUid: String(data.updatedByUid ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });

      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const aMs = a.createdAt?.toMillis?.() ?? 0;
        const bMs = b.createdAt?.toMillis?.() ?? 0;
        return bMs - aMs;
      });

      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CYLINDER_STOCK_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCylinderStockEntry(
  input: CylinderStockEntryInput,
  existingEntries: CylinderStockEntry[]
): Promise<string> {
  const uid = requireSignedInUid();
  const clean = validateAndSanitizeCylinderEntry(input);

  // Strictly prevent remaining stock from becoming negative
  const bySize = computeCylinderStockBySize(existingEntries);
  const current = bySize[clean.cylinderSize];
  const projectedRemaining = current.remaining + clean.addQuantity - clean.soldQuantity;
  if (projectedRemaining < 0) {
    throw new Error(
      `Insufficient stock for ${getCylinderLabel(clean.cylinderSize)}. Available after adding: ${current.remaining + clean.addQuantity}, cannot sell/out ${clean.soldQuantity}.`
    );
  }

  const newRef = doc(collection(db, CYLINDER_STOCK_COLLECTION));

  try {
    await setDoc(newRef, {
      shopId: CYLINDER_STOCK_SHOP_ID,
      cylinderSize: clean.cylinderSize,
      addQuantity: clean.addQuantity,
      soldQuantity: clean.soldQuantity,
      date: clean.date,
      note: clean.note,
      createdByUid: uid,
      updatedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${CYLINDER_STOCK_COLLECTION}/${newRef.id}`
    );
  }
}

export async function updateCylinderStockEntry(
  entryId: string,
  input: CylinderStockEntryInput,
  existingEntries: CylinderStockEntry[]
): Promise<void> {
  const uid = requireSignedInUid();
  const clean = validateAndSanitizeCylinderEntry(input);

  // Recompute remaining stock for all affected cylinder sizes after edit
  const simulated = existingEntries.map((item) =>
    item.id === entryId
      ? {
          ...item,
          cylinderSize: clean.cylinderSize,
          addQuantity: clean.addQuantity,
          soldQuantity: clean.soldQuantity,
        }
      : item
  );
  const simulatedBySize = computeCylinderStockBySize(simulated);

  for (const size of VALID_CYLINDER_SIZES) {
    if (simulatedBySize[size].remaining < 0) {
      throw new Error(
        `Cannot save this change: remaining stock for ${getCylinderLabel(size)} would become negative (${simulatedBySize[size].remaining}).`
      );
    }
  }

  const ref = doc(db, CYLINDER_STOCK_COLLECTION, entryId);

  try {
    await updateDoc(ref, {
      cylinderSize: clean.cylinderSize,
      addQuantity: clean.addQuantity,
      soldQuantity: clean.soldQuantity,
      date: clean.date,
      note: clean.note,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${CYLINDER_STOCK_COLLECTION}/${entryId}`
    );
  }
}

export async function deleteCylinderStockEntry(
  entryId: string,
  existingEntries: CylinderStockEntry[]
): Promise<void> {
  requireSignedInUid();
  const target = existingEntries.find((item) => item.id === entryId);

  if (target) {
    const remainingAfterDelete = computeCylinderStockBySize(
      existingEntries.filter((item) => item.id !== entryId)
    )[target.cylinderSize].remaining;

    if (remainingAfterDelete < 0) {
      throw new Error(
        `Cannot delete this stock entry: deleting +${target.addQuantity} would make ${getCylinderLabel(target.cylinderSize)} remaining stock negative (${remainingAfterDelete}).`
      );
    }
  }

  const ref = doc(db, CYLINDER_STOCK_COLLECTION, entryId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${CYLINDER_STOCK_COLLECTION}/${entryId}`
    );
  }
}
