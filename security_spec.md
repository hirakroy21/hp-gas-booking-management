# Security Specification — HP Gas Booking Management

## 1. Data Invariants
1. **Zero Public Access**: Unauthenticated requests to any collection (`customers`, `consumer_index`, `bookings`, `authorized_users`) MUST be denied.
2. **No Unrestricted Self-Registration**: Even if an attacker creates an account via Firebase Auth REST API, they cannot read or write any shop collection unless their UID exists in `/authorized_users/{uid}` or matches the verified bootstrapped shop owner email (`hirakroy21@gmail.com` with `email_verified == true`).
3. **Atomic Unique Consumer Numbers**: Creating a customer MUST atomically create `/consumer_index/{consumerNumberKey}` (`existsAfter`), and creating `/consumer_index/{consumerNumberKey}` MUST atomically reference an existing/created `/customers/{customerId}` (`existsAfter`).
4. **Booking Integrity & Append-Only History**: A `/bookings/{bookingId}` document can ONLY be created for an existing `/customers/{customerId}` (`exists`), and bookings can NEVER be updated or deleted.
5. **Strict Schema & Bounds**: Every document enforces exact allowed/required keys (`hasAll` + `hasOnly`), string length limits, regex patterns, immutable `createdAt`/`createdByUid`/`shopId`, and server timestamps (`request.time`).
6. **No Plaintext Passwords**: Passwords are never stored in Firestore; authentication is delegated exclusively to Firebase Authentication.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Customer Read**: `GET /customers/cust1` with `auth == null`.
2. **Unauthorized Self-Signed-Up User Read**: `LIST /customers` with `auth = { uid: 'stranger1', token: { email: 'stranger@gmail.com', email_verified: true } }` (not in `/authorized_users`).
3. **Email Spoofing Attack**: `GET /customers/cust1` with `auth = { uid: 'spoof1', token: { email: 'hirakroy21@gmail.com', email_verified: false } }`.
4. **Privilege Self-Enrollment**: `CREATE /authorized_users/stranger1` by an unauthorized user attempting to add themselves.
5. **Shadow Ghost Field Injection**: `CREATE /customers/cust1` by an authorized user including extra ghost field `isAdmin: true`.
6. **Orphan Customer Without Consumer Index**: `CREATE /customers/cust2` without creating `/consumer_index/{consumerNumberKey}` in the same transaction.
7. **Orphan Booking for Non-Existent Customer**: `CREATE /bookings/ghost_2026-12-13` where `/customers/ghost` does not exist.
8. **Booking History Tampering**: `UPDATE /bookings/cust1_2026-12-13` attempting to alter `bookingDate`.
9. **Booking History Deletion**: `DELETE /bookings/cust1_2026-12-13` attempting to erase audit history.
10. **ID Poisoning Attack**: `CREATE /customers/` with a 200-char ID containing invalid characters (`$$$...`).
11. **Value Poisoning & Size Overflow**: `UPDATE /customers/cust1` setting `customerName` to a 500-char string or `willTakeGas` to `"yes"` (string instead of boolean).
12. **Timestamp / Creator Forgery**: `CREATE /customers/cust3` with forged `createdByUid: 'other_uid'` or client-backdated `createdAt`.
