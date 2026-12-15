import {
  collection,
  doc,
  query,
  where,
  limit,
  onSnapshot,
  runTransaction,
  updateDoc,
  setDoc,
  deleteDoc,
  getDoc,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  auth,
  SHOP_ID,
  OperationType,
  handleFirestoreError,
  createStaffAuthAccount,
} from '../lib/firebase';
import {
  calculateNextBookingDate,
  normalizeConsumerKey,
  loginIdToAuthEmail,
} from '../lib/dateUtils';
import {
  BRAND_CONFIGS,
  type AuthorizedUserRecord,
  type BookingRecord,
  type CustomerFormInput,
  type CustomerRecord,
  type GasBrand,
} from '../types';

const CONSUMER_NUMBER_REGEX = /^[a-zA-Z0-9\-/\s]+$/;
const MOBILE_REGEX = /^[0-9+\-\s]*$/;
const ISO_DATE_REGEX = /^$|^\d{4}-\d{2}-\d{2}$/;

function generateDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`;
}

function validateAndSanitizeCustomerInput(input: CustomerFormInput): {
  customerName: string;
  consumerNumber: string;
  consumerNumberKey: string;
  mobileNumber: string;
  fullAddress: string;
  lastBookingDate: string;
  nextBookingDate: string;
} {
  const customerName = input.customerName.trim().slice(0, 120);
  const consumerNumber = input.consumerNumber.trim().slice(0, 40);
  const mobileNumber = input.mobileNumber.trim().slice(0, 20);
  const fullAddress = input.fullAddress.trim().slice(0, 400);
  const lastBookingDate = input.lastBookingDate.trim().slice(0, 10);

  if (!customerName) {
    throw new Error('VALIDATION: Customer Name is required / গ্রাহকের নাম আবশ্যক।');
  }
  if (!consumerNumber) {
    throw new Error('VALIDATION: Consumer Number is required / কনজিউমার নম্বর আবশ্যক।');
  }
  if (!CONSUMER_NUMBER_REGEX.test(consumerNumber)) {
    throw new Error(
      'VALIDATION: Consumer Number can only contain letters, digits, spaces, / or -.'
    );
  }
  const consumerNumberKey = normalizeConsumerKey(consumerNumber);
  if (!consumerNumberKey) {
    throw new Error('VALIDATION: Invalid Consumer Number format.');
  }
  if (mobileNumber && !MOBILE_REGEX.test(mobileNumber)) {
    throw new Error('VALIDATION: Mobile Number can only contain digits, +, - or spaces.');
  }
  if (!ISO_DATE_REGEX.test(lastBookingDate)) {
    throw new Error('VALIDATION: Last Booking Date must be YYYY-MM-DD.');
  }

  const nextBookingDate = lastBookingDate ? calculateNextBookingDate(lastBookingDate) : '';

  return {
    customerName,
    consumerNumber,
    consumerNumberKey,
    mobileNumber,
    fullAddress,
    lastBookingDate,
    nextBookingDate,
  };
}

export async function checkUserAuthorization(uid: string): Promise<boolean> {
  const path = `authorized_users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'authorized_users', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeCustomers(
  brand: GasBrand,
  onData: (customers: CustomerRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const cfg = BRAND_CONFIGS[brand];
  const path = cfg.customersCollection;
  const q = query(
    collection(db, path),
    where('shopId', '==', cfg.shopId),
    limit(2000)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CustomerRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<CustomerRecord, 'id'>),
      }));
      list.sort((a, b) => a.customerName.localeCompare(b.customerName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeBookings(
  brand: GasBrand,
  onData: (bookings: BookingRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const cfg = BRAND_CONFIGS[brand];
  const path = cfg.bookingsCollection;
  const q = query(
    collection(db, path),
    where('shopId', '==', cfg.shopId),
    limit(3000)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: BookingRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<BookingRecord, 'id'>),
      }));
      list.sort((a, b) => {
        if (b.bookingDate !== a.bookingDate) {
          return b.bookingDate.localeCompare(a.bookingDate);
        }
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAuthorizedUsers(
  onData: (users: AuthorizedUserRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'authorized_users';
  const q = query(
    collection(db, path),
    where('shopId', '==', SHOP_ID),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AuthorizedUserRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<AuthorizedUserRecord, 'id'>),
      }));
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Atomically creates a customer and locks their unique Consumer Number within the selected gas brand.
 */
export async function createCustomer(
  brand: GasBrand,
  input: CustomerFormInput
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const cfg = BRAND_CONFIGS[brand];
  const clean = validateAndSanitizeCustomerInput(input);
  const customerId = generateDocId(brand === 'bharat' ? 'bcust' : 'cust');
  const customerRef = doc(db, cfg.customersCollection, customerId);
  const indexRef = doc(db, cfg.consumerIndexCollection, clean.consumerNumberKey);

  try {
    await runTransaction(db, async (tx) => {
      const existingIndex = await tx.get(indexRef);
      if (existingIndex.exists()) {
        throw new Error(
          `DUPLICATE_CONSUMER: Consumer Number "${clean.consumerNumber}" already exists in ${cfg.brandNameEn} / এই কনজিউমার নম্বরটি ইতিমধ্যে নিবন্ধিত আছে।`
        );
      }

      const now = serverTimestamp();

      tx.set(indexRef, {
        shopId: cfg.shopId,
        customerId,
        consumerNumber: clean.consumerNumber,
        createdByUid: uid,
        createdAt: now,
      });

      tx.set(customerRef, {
        shopId: cfg.shopId,
        customerName: clean.customerName,
        consumerNumber: clean.consumerNumber,
        consumerNumberKey: clean.consumerNumberKey,
        mobileNumber: clean.mobileNumber,
        fullAddress: clean.fullAddress,
        lastBookingDate: clean.lastBookingDate,
        nextBookingDate: clean.nextBookingDate,
        willTakeGas: Boolean(input.willTakeGas),
        homeDelivery: Boolean(input.homeDelivery),
        gasDelivered: Boolean(input.gasDelivered),
        customerReceivedGas: Boolean(input.customerReceivedGas),
        createdByUid: uid,
        updatedByUid: uid,
        createdAt: now,
        updatedAt: now,
      });
    });
    return customerId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('DUPLICATE_CONSUMER:') ||
        error.message.startsWith('VALIDATION:'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `${cfg.customersCollection}/${customerId}`);
  }
}

/**
 * Atomically updates a customer record within the selected gas brand.
 */
export async function updateCustomer(
  brand: GasBrand,
  existingCustomer: CustomerRecord,
  input: CustomerFormInput
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const cfg = BRAND_CONFIGS[brand];
  const clean = validateAndSanitizeCustomerInput(input);
  const customerRef = doc(db, cfg.customersCollection, existingCustomer.id);
  const oldIndexRef = doc(db, cfg.consumerIndexCollection, existingCustomer.consumerNumberKey);
  const newIndexRef = doc(db, cfg.consumerIndexCollection, clean.consumerNumberKey);
  const keyChanged = existingCustomer.consumerNumberKey !== clean.consumerNumberKey;

  try {
    await runTransaction(db, async (tx) => {
      const custSnap = await tx.get(customerRef);
      if (!custSnap.exists()) {
        throw new Error('VALIDATION: Customer record not found.');
      }

      const now = serverTimestamp();

      if (keyChanged) {
        const newIndexSnap = await tx.get(newIndexRef);
        if (newIndexSnap.exists()) {
          throw new Error(
            `DUPLICATE_CONSUMER: Consumer Number "${clean.consumerNumber}" already exists in ${cfg.brandNameEn} / এই কনজিউমার নম্বরটি ইতিমধ্যে নিবন্ধিত আছে।`
          );
        }
        tx.set(newIndexRef, {
          shopId: cfg.shopId,
          customerId: existingCustomer.id,
          consumerNumber: clean.consumerNumber,
          createdByUid: uid,
          createdAt: now,
        });
        tx.delete(oldIndexRef);
      }

      tx.update(customerRef, {
        customerName: clean.customerName,
        consumerNumber: clean.consumerNumber,
        consumerNumberKey: clean.consumerNumberKey,
        mobileNumber: clean.mobileNumber,
        fullAddress: clean.fullAddress,
        lastBookingDate: clean.lastBookingDate,
        nextBookingDate: clean.nextBookingDate,
        willTakeGas: Boolean(input.willTakeGas),
        homeDelivery: Boolean(input.homeDelivery),
        gasDelivered: Boolean(input.gasDelivered),
        customerReceivedGas: Boolean(input.customerReceivedGas),
        updatedByUid: uid,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('DUPLICATE_CONSUMER:') ||
        error.message.startsWith('VALIDATION:'))
    ) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${cfg.customersCollection}/${existingCustomer.id}`
    );
  }
}

/**
 * Deletes a customer and releases their consumer_index lock within the selected gas brand, preserving history.
 */
export async function deleteCustomer(
  brand: GasBrand,
  customer: CustomerRecord
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const cfg = BRAND_CONFIGS[brand];
  const customerRef = doc(db, cfg.customersCollection, customer.id);
  const indexRef = doc(db, cfg.consumerIndexCollection, customer.consumerNumberKey);

  try {
    await runTransaction(db, async (tx) => {
      const indexSnap = await tx.get(indexRef);
      tx.delete(customerRef);
      if (indexSnap.exists()) {
        tx.delete(indexRef);
      }
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${cfg.customersCollection}/${customer.id}`
    );
  }
}

/**
 * Toggles an independent Yes/No boolean flag on a customer record within the selected gas brand.
 */
export async function toggleCustomerFlag(
  brand: GasBrand,
  customerId: string,
  field: 'willTakeGas' | 'homeDelivery' | 'gasDelivered' | 'customerReceivedGas',
  nextValue: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const cfg = BRAND_CONFIGS[brand];
  const path = `${cfg.customersCollection}/${customerId}`;
  try {
    await updateDoc(doc(db, cfg.customersCollection, customerId), {
      [field]: Boolean(nextValue),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically records a new gas booking strictly within the selected gas brand's collections.
 */
export async function recordGasBooking(
  brand: GasBrand,
  customer: CustomerRecord,
  bookingDate: string,
  notes: string = ''
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const cfg = BRAND_CONFIGS[brand];
  const cleanDate = bookingDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('VALIDATION: Please select a valid booking date.');
  }

  const cleanNotes = notes.trim().slice(0, 300);
  const nextBookingDate = calculateNextBookingDate(cleanDate);
  const bookingId = `${customer.id}_${cleanDate}`;
  const bookingRef = doc(db, cfg.bookingsCollection, bookingId);
  const customerRef = doc(db, cfg.customersCollection, customer.id);

  try {
    await runTransaction(db, async (tx) => {
      const [custSnap, existingBookingSnap] = await Promise.all([
        tx.get(customerRef),
        tx.get(bookingRef),
      ]);

      if (!custSnap.exists()) {
        throw new Error('VALIDATION: Customer no longer exists.');
      }
      if (existingBookingSnap.exists()) {
        throw new Error(
          `DUPLICATE_BOOKING: Gas booking for ${customer.customerName} on ${cleanDate} is already saved / এই তারিখে এই গ্রাহকের বুকিং ইতিমধ্যে সংরক্ষিত আছে।`
        );
      }

      const freshCust = custSnap.data() as Omit<CustomerRecord, 'id'>;
      const now = serverTimestamp();

      tx.set(bookingRef, {
        shopId: cfg.shopId,
        customerId: customer.id,
        customerName: freshCust.customerName,
        consumerNumber: freshCust.consumerNumber,
        mobileNumber: freshCust.mobileNumber,
        fullAddress: freshCust.fullAddress,
        bookingDate: cleanDate,
        nextBookingDate,
        willTakeGas: Boolean(freshCust.willTakeGas),
        homeDelivery: Boolean(freshCust.homeDelivery),
        notes: cleanNotes,
        createdByUid: uid,
        createdAt: now,
      });

      const shouldUpdateDates =
        !freshCust.lastBookingDate || cleanDate >= freshCust.lastBookingDate;
      if (shouldUpdateDates) {
        tx.update(customerRef, {
          lastBookingDate: cleanDate,
          nextBookingDate,
          updatedByUid: uid,
          updatedAt: now,
        });
      }
    });

    return bookingId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('DUPLICATE_BOOKING:') ||
        error.message.startsWith('VALIDATION:'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `${cfg.bookingsCollection}/${bookingId}`);
  }
}

export async function grantAuthorizedUid(
  targetUid: string,
  loginId: string,
  displayName: string
): Promise<void> {
  const addedByUid = auth.currentUser?.uid;
  if (!addedByUid) throw new Error('Not authenticated');

  const cleanUid = targetUid.trim();
  const cleanLoginId = loginId.trim().slice(0, 100);
  const cleanName = displayName.trim().slice(0, 100);

  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(cleanUid)) {
    throw new Error('VALIDATION: Invalid Firebase User UID format.');
  }
  if (!cleanLoginId || !cleanName) {
    throw new Error('VALIDATION: Login ID and Name are required.');
  }

  const path = `authorized_users/${cleanUid}`;
  try {
    await setDoc(doc(db, 'authorized_users', cleanUid), {
      shopId: SHOP_ID,
      uid: cleanUid,
      loginId: cleanLoginId,
      displayName: cleanName,
      addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createAndAuthorizeStaffLogin(
  loginId: string,
  password: string,
  displayName: string
): Promise<string> {
  const cleanLoginId = loginId.trim();
  const cleanName = displayName.trim().slice(0, 100);
  if (!cleanLoginId) {
    throw new Error('VALIDATION: User ID or Mobile Number is required.');
  }
  if (password.length < 6) {
    throw new Error('VALIDATION: Password must be at least 6 characters.');
  }
  if (!cleanName) {
    throw new Error('VALIDATION: Display Name is required.');
  }

  const authEmail = loginIdToAuthEmail(cleanLoginId);
  const newUid = await createStaffAuthAccount(authEmail, password);
  await grantAuthorizedUid(newUid, cleanLoginId, cleanName);
  return newUid;
}

export async function revokeAuthorizedUser(targetUid: string): Promise<void> {
  const path = `authorized_users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'authorized_users', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
