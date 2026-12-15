# Security Specification — HP Gas Booking Management

## 1. Data Invariants
1. **Zero Public Access**: Unauthenticated requests to any collection (`customers`, `consumer_index`, `bookings`, `authorized_users`) MUST be denied.
2. **No Unrestricted Self-Registration**: Even if an attacker creates an account via Firebase Auth REST API, they cannot read or write any shop collection unless their UID exists in `/authorized_users/{uid}` or matches the verified bootstrapped shop owner email (`hirakroy21@gmail.com` with `email_verified == true`).
3. **Atomic Unique Consumer Numbers**: Creating a customer MUST atomically create `/consumer_index/{consumerNumberKey}` (`existsAfter`), and creating `/consumer_index/{consumerNumberKey}` MUST atomically reference an existing/created `/customers/{customerId}` (`existsAfter`).
4. **Booking Integrity & Append-Only History**: A `/bookings/{bookingId}` document can ONLY be created for an existing `/customers/{customerId}` (`exists`), and bookings can NEVER be updated or deleted.
5. **Strict Schema & Bounds**: Every document enforces exact allowed/required keys (`hasAll` + `hasOnly`), string length limits, regex patterns, immutable `createdAt`/`createdByUid`/`shopId`, and server timestamps (`request.time`).
6. **No Plaintext Passwords**: Passwords are never stored in Firestore; authentication is delegated exclusively to Firebase Authentication.

7. **Bharat Gas Payment Update & Complete Customer Deletion Isolation**: While HP Gas `/bookings/{bookingId}` remains strictly immutable (`allow update: if false; allow delete: if false;`), Bharat Gas `/bharat_bookings/{bookingId}` allows authorized users to update ONLY payment & cylinder quantity fields (`paymentStatus`, `paymentAmount`, `paymentDate`, `cylinderQuantity`, `updatedByUid`, `updatedAt`) with strict type/range checks and immutable `shopId`, `customerId`, `bookingDate`, `nextBookingDate`, `createdByUid`, `createdAt`, and allows authorized users to delete `bharat_gas_main` booking records when permanently removing a Bharat Gas customer and their associated history.
8. **Gas Oven ভাড়া Financial Integrity**: `/gas_oven_rentals/{rentalId}` is strictly isolated (`shopId == 'gas_oven_rental_main'`), restricted to `isAuthorizedUser()`, enforces non-negative amounts, forbids overpayment (`paidAmount <= totalAmount`), enforces `dueAmount == totalAmount - paidAmount` (within ₹0.01 rounding tolerance), and uses action-based update allowlists.
9. **Gas Cylinder Calculation Stock Integrity**: `/gas_cylinder_stock_entries/{entryId}` is strictly isolated (`shopId == 'cylinder_stock_main'`), restricted to `isAuthorizedUser()`, allows only exact cylinder categories (`5kg`, `10kg`, `14.2kg`, `19kg`), non-negative integer `addQuantity`/`soldQuantity` with `addQuantity + soldQuantity >= 1`, valid `YYYY-MM-DD` dates, and strict action-based updates.
10. **Customer Due / বাকি খাতা Relational Ledger Integrity**: `/customer_due_accounts/{accountId}` and `/customer_due_transactions/{transactionId}` are strictly isolated (`shopId == 'customer_due_main'`), restricted to `isAuthorizedUser()`, enforce strict schema keys and bounds, require every transaction `create` to reference an existing or atomically created customer account (`existsAfter`), require `amount > 0` and valid `type in ['due', 'payment']`, and keep `customerId`, `shopId`, `createdByUid`, and `createdAt` immutable on updates.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Customer Read**: `GET /customers/cust1` with `auth == null`.
2. **Unauthorized Self-Signed-Up User Read**: `LIST /customers` with `auth = { uid: 'stranger1', token: { email: 'stranger@gmail.com', email_verified: true } }` (not in `/authorized_users`).
3. **Email Spoofing Attack**: `GET /customers/cust1` with `auth = { uid: 'spoof1', token: { email: 'hirakroy21@gmail.com', email_verified: false } }`.
4. **Privilege Self-Enrollment**: `CREATE /authorized_users/stranger1` by an unauthorized user attempting to add themselves.
5. **Shadow Ghost Field Injection**: `CREATE /customers/cust1` by an authorized user including extra ghost field `isAdmin: true`.
6. **Orphan Customer Without Consumer Index**: `CREATE /customers/cust2` without creating `/consumer_index/{consumerNumberKey}` in the same transaction.
7. **Orphan Booking for Non-Existent Customer**: `CREATE /bookings/ghost_2026-12-13` where `/customers/ghost` does not exist.
8. **Booking History Tampering**: `UPDATE /bookings/cust1_2026-12-13` attempting to alter `bookingDate` (and `UPDATE /bharat_bookings/bcust1_2026-12-13` attempting to alter `bookingDate` or inject negative `paymentAmount`).
9. **Booking History Deletion**: `DELETE /bookings/cust1_2026-12-13` (always denied for HP Gas) or unauthorized `DELETE /bharat_bookings/bcust1_2026-12-13` (denied for unauthenticated/unauthorized callers).
10. **ID Poisoning Attack**: `CREATE /customers/` with a 200-char ID containing invalid characters (`$$$...`).
11. **Value Poisoning & Size Overflow**: `UPDATE /customers/cust1` setting `customerName` to a 500-char string or `willTakeGas` to `"yes"`, or `UPDATE /bharat_bookings/bcust1_2026-12-13` setting `paymentAmount: -500` or `paymentDate: "invalid"`.
12. **Timestamp / Creator Forgery**: `CREATE /customers/cust3` with forged `createdByUid: 'other_uid'` or client-backdated `createdAt`.
13. **Gas Oven ভাড়া Overpayment / Mismatched Due**: `CREATE /gas_oven_rentals/r1` with `totalAmount: 500`, `paidAmount: 800`, `dueAmount: -300`.
14. **Gas Oven ভাড়া Ghost Field / Unauthorized Access**: `LIST /gas_oven_rentals` by an unauthorized user or `CREATE` with extra field `discount: 100`.
15. **Gas Cylinder Invalid Category / Negative Quantity**: `CREATE /gas_cylinder_stock_entries/s1` with `cylinderSize: '50kg'` or `soldQuantity: -5` or `addQuantity: 0, soldQuantity: 0`.
16. **Gas Cylinder Immutable Field Tampering**: `UPDATE /gas_cylinder_stock_entries/s1` attempting to alter `shopId` or `createdByUid`.
17. **Orphan Customer Due Transaction**: `CREATE /customer_due_transactions/tx1` with non-existent `customerId: 'ghost_acc'`.
18. **Customer Due Invalid Type or Non-Positive Amount**: `CREATE /customer_due_transactions/tx2` with `type: 'refund'` or `amount: -100` or `amount: 0`.
19. **Unauthorized Customer Due Account List (PII Protection)**: `LIST /customer_due_accounts` by a signed-in user not in `/authorized_users`.
20. **Customer Due Transaction Customer Reassignment**: `UPDATE /customer_due_transactions/tx1` attempting to change `customerId` to another customer.
