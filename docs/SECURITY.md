# Security & Cryptographic Data Protection

## 1. Authentication & Session Security
- Passwords hashed with **BCrypt** (`BCryptPasswordEncoder(10)` with random per-user salts).
- Tokens are signed **RFC 7519 HS256 JWTs** verified via constant-time `MessageDigest.isEqual`.
- Every issued token's `jti` is stored in `auth_sessions`, enabling immediate server-side revocation on logout, password change, or administrator account suspension.

## 2. Role-Based Access Control (RBAC)
- Every protected endpoint enforces `AuthSupport.requireRoles(...)` AND record ownership checks (e.g., employers only manage their own jobs; suppliers only manage/withdraw their own bids; evaluators only score assigned tenders after declaring no conflict of interest).

## 3. Cryptographic Sealed E-Bidding Vault
When a supplier submits a bid:
1. Canonical JSON payload (`tenderId`, `supplierId`, `financialAmountEtb`, `technicalProposal`, `deliveryTimelineDays`, `validityDays`, `bidSecurityRef`) is serialized.
2. A **SHA-256 commitment hash** (`bid_hash`) is computed and returned on the receipt.
3. A per-tender 256-bit key is derived via `HMAC-SHA256(masterKey, tenderId | seal_nonce)`.
4. The payload is encrypted with **AES-256-GCM** using a unique 12-byte `SecureRandom` IV and Additional Authenticated Data (`tender:{id}:{seal_nonce}`).
5. Plaintext financial amounts and technical proposals are **NOT** written to database columns until formal unsealing after the submission deadline.
6. During `POST /api/tenders/{id}/unseal`, each bid is decrypted, verified against `bid_hash`, and flagged `integrity_verified = true/false`.

## 4. Immutable Chained Audit Ledger
Each row in `audit_logs` stores `prev_hash` and `entry_hash = SHA-256(prev_hash | actor | action | entity | metadata)`. Administrators can run `GET /api/admin/audit-logs/verify` (or click **Verify Hash Chain** in the UI) to detect any out-of-band modification or row deletion.

## 5. Additional Protections
- **SQL Injection Defense**: 100% parameterized `JdbcTemplate` queries.
- **XSS Defense**: Strict HTML escaping (`AB.esc()`) + Content Security Policy header.
- **CSV Formula Injection Defense**: `CsvUtil` prefixes dangerous leading characters (`=`, `+`, `-`, `@`).
- **Upload Safety**: UUID filenames, extension allowlist, 10 MB limit, path normalization check, and sealed-bid file download blocking prior to opening.
- **Rate Limiting**: Per-IP sliding minute limiter protecting auth and API routes.
