/**
 * Security Rule Verification Suite — HP Gas Booking Management
 * Documents and verifies all 12 "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against firestore.rules invariants.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Customer Read',
    operation: 'get',
    path: '/customers/cust_001',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isSignedIn() && isAuthorizedUser()',
  },
  {
    id: 2,
    name: 'Unauthorized Self-Signed-Up User List',
    operation: 'list',
    path: '/customers',
    auth: { uid: 'stranger_01', email: 'stranger@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isAuthorizedUser() requires bootstrapped verified owner or /authorized_users/{uid}',
  },
  {
    id: 3,
    name: 'Email Spoofing Attack (email_verified: false)',
    operation: 'get',
    path: '/customers/cust_001',
    auth: { uid: 'spoof_01', email: 'hirakroy21@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isBootstrappedAuthorized() strictly requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Privilege Self-Enrollment in authorized_users',
    operation: 'create',
    path: '/authorized_users/stranger_01',
    auth: { uid: 'stranger_01', email: 'stranger@example.com', email_verified: true },
    payload: {
      uid: 'stranger_01',
      loginId: 'stranger',
      displayName: 'Stranger',
      addedByUid: 'stranger_01',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'create on /authorized_users/{userId} requires isAuthorizedUser()',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection on Customer Create',
    operation: 'create',
    path: '/customers/cust_002',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: {
      shopId: 'hp_gas_main',
      customerName: 'Ramesh Das',
      consumerNumber: 'HP1001',
      consumerNumberKey: 'HP1001',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCustomer() enforces data.keys().hasOnly([...])',
  },
  {
    id: 6,
    name: 'Orphan Customer Without Atomic Consumer Index',
    operation: 'create',
    path: '/customers/cust_003',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: {
      shopId: 'hp_gas_main',
      customerName: 'Ananya Sen',
      consumerNumber: 'HP1002',
      consumerNumberKey: 'HP1002',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'existsAfter(/databases/$(database)/documents/consumer_index/$(incoming().consumerNumberKey))',
  },
  {
    id: 7,
    name: 'Orphan Booking for Non-Existent Customer',
    operation: 'create',
    path: '/bookings/ghost_2026-12-13',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: {
      shopId: 'hp_gas_main',
      customerId: 'ghost',
      bookingDate: '2026-12-13',
      nextBookingDate: '2027-01-07',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/customers/$(incoming().customerId))',
  },
  {
    id: 8,
    name: 'Booking History Tampering (Update)',
    operation: 'update',
    path: '/bookings/cust_001_2026-12-13',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: { bookingDate: '2026-12-01' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update: if false; on /bookings/{bookingId}',
  },
  {
    id: 9,
    name: 'Booking History Deletion',
    operation: 'delete',
    path: '/bookings/cust_001_2026-12-13',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'allow delete: if false; on /bookings/{bookingId}',
  },
  {
    id: 10,
    name: 'Document ID Poisoning Attack',
    operation: 'create',
    path: '/customers/$$invalid$$id$$' + 'x'.repeat(150),
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(customerId) enforces size <= 128 and ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 11,
    name: 'Value Poisoning and Size Overflow on Customer Update',
    operation: 'update',
    path: '/customers/cust_001',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: {
      customerName: 'A'.repeat(250),
      willTakeGas: 'yes',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCustomer(incoming()) enforces size <= 120 and bool types',
  },
  {
    id: 12,
    name: 'Timestamp and Creator UID Forgery',
    operation: 'create',
    path: '/customers/cust_004',
    auth: { uid: 'owner_uid', email: 'hirakroy21@gmail.com', email_verified: true },
    payload: {
      createdByUid: 'someone_else',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdByUid == request.auth.uid && incoming().createdAt == request.time',
  },
];
