# Security Specification — Mangusta Restaurante Daily Menu

## 1. Data Invariants

1. **Admin-Only Writes**: Only verified administrators (`emidio.gomes@gmail.com` with `email_verified == true`, a document in `/admins/{uid}`, or an active record in `/authorizedUsers/{emailLower}` with `role == 'admin'`) may create, update, or delete `/dailyMenus/{menuDate}`, `/dailyMenus/{menuDate}/items/{itemId}`, and `/settings/weeklySpecials`.
2. **Public Menu Read Without PII**: Customers can read `dailyMenus/{menuDate}` (`get`), list/get items in `/dailyMenus/{menuDate}/items/{itemId}`, and read `/settings/weeklySpecials` (`get`) because those documents contain zero PII (no customer names, emails, phones, or addresses).
3. **Strict Date Key Integrity**: Every `/dailyMenus/{menuDate}` document ID must strictly match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and match `data.dateKey`.
4. **Parent Existence & Ownership Integrity**: Every `/dailyMenus/{menuDate}/items/{itemId}` write requires valid IDs, a valid category (`proteinas`, `guarnicoes`, `saladas`, `bebidas`, `sobremesas`), `authorUid == request.auth.uid`, and parent existence (`existsAfter` / `exists` so batched creation with the parent works atomically).
5. **Temporal Integrity & Immortality**: `createdAt` and `updatedAt` must match `request.time`; `createdAt` and `dateKey` cannot be altered on update.
6. **Privilege Escalation Lock & PII Isolation**:
   - `/admins/{userId}` cannot be written from client SDKs; users can only read their own `/admins/{uid}` record.
   - `/authorizedUsers/{emailId}` contains admin emails (PII) and is strictly isolated: unauthenticated users and non-admin users cannot `list` or `get` other users' emails. A verified signed-in user may only `get` their own exact lowercase email document (`/authorizedUsers/{request.auth.token.email.lower()}`) to verify authorization. Only verified admins can `list` (bounded by `limit <= 50`), `create`, `update` (`name`, `position`, `active`, `updatedByUid`, `updatedByEmail`, `updatedAt`), or `delete` `/authorizedUsers/{emailId}` records. Immutable fields (`email`, `addedByUid`, `createdAt`) cannot be modified on update, and the bootstrapped admin (`emidio.gomes@gmail.com`) cannot be removed or downgraded.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated DailyMenu Create**: `{ dateKey: "2026-12-03", isPublished: true, ... }` without `request.auth` -> DENIED.
2. **Unverified Admin Email Spoof**: Signed-in user with `email: "emidio.gomes@gmail.com"` and `email_verified: false` -> DENIED.
3. **Non-Admin Signed-In User**: Signed-in customer `uid: "cust-1"` trying to update `/dailyMenus/2026-12-03` -> DENIED.
4. **Shadow Field Injection on DailyMenu**: Admin sends `{ ..., isPublished: true, adminOverride: true }` -> DENIED (`hasOnly` rejects extra key).
5. **ID Poisoning on menuDate**: Request to `/dailyMenus/not-a-date-or-1kb-junk` -> DENIED (`isValidDateId` rejects).
6. **Date Key Mismatch**: Document path `/dailyMenus/2026-12-03` with `dateKey: "2026-12-04"` -> DENIED.
7. **Client Timestamp Forgery**: Admin creates menu with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> DENIED.
8. **Immutable Field Mutation**: Admin updates `createdAt` or `dateKey` on existing `dailyMenus/2026-12-03` -> DENIED.
9. **Invalid Category Injection on Item**: Admin writes item with `category: "pizza_promo"` -> DENIED.
10. **Oversized String DoS on Item**: Admin writes item with `description` length 5000 chars -> DENIED (`<= 220`).
11. **Orphan Item Without Parent**: Admin creates `/dailyMenus/2099-01-01/items/frango` when `/dailyMenus/2099-01-01` does not exist -> DENIED (`existsAfter` / `exists`).
12. **Self-Promotion to Admin**: Non-admin user writes `/admins/{uid}` or `/authorizedUsers/{theirEmail}` with `{ role: "admin", ... }` -> DENIED.
13. **Cross-User Email PII Snooping**: Non-admin signed-in user tries `get` on `/authorizedUsers/other@gmail.com` or `list` on `/authorizedUsers` -> DENIED.
14. **Paused User Access**: User in `/authorizedUsers/{email}` with `active: false` tries to read/write admin data -> DENIED (`isAdmin()` requires `active != false`).
