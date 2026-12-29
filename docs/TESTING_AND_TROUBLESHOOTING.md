# Testing, QA & Troubleshooting Guide

## 1. Automated Integration Tests (JUnit 5 + MockMvc)
Run the full suite:
```bash
mvn test
```

Test coverage in `src/test/java/et/addisbridge/AddisBridgeIntegrationTests.java` verifies:
- Public health, statistics, jobs, and tenders endpoints
- Authentication failure handling (`401`) and RBAC enforcement (`403`)
- AES-256-GCM sealing/unsealing round-trip & SHA-256 tamper detection
- Strict redaction of sealed bid prices before the formal unsealing ceremony
- Encrypted sealed bid submission by a supplier returning cryptographic receipt
- Immutable SHA-256 audit hash chain integrity verification
- Authenticated CSV export response types and unauthenticated rejection

## 2. Manual End-to-End Verification Checklist
1. Log in as **Procurement Entity** (`procurement@aacra.gov.et`), open `TND-2026-10022` → verify bid amounts are hidden → click **Conduct Unseal Ceremony** → verify SHA-256 badges turn green.
2. Open `TND-2026-10044` → click **Award** on rank #1 → confirm Letter of Award and Procurement Contract created.
3. Log in as **Job Seeker** (`abebe.kebede@gmail.com`) → **Offers, Contracts & Pay** → accept pending offer → e-sign generated contract.
4. Log in as **Admin** (`admin@addisbridge.et`) → **Audit Chain & Backup** → click **Verify Hash Chain** → confirm PASSED.

## 3. Common Troubleshooting

| Issue | Likely Cause | Resolution |
| :--- | :--- | :--- |
| `java` or `mvn` not recognized | Not on system `PATH` | Add JDK 21 `bin` and Maven `bin` to `PATH` and set `JAVA_HOME`. |
| Port `8080` already in use | Another process bound to 8080 | Set `SERVER_PORT=8090` before running `mvn spring-boot:run`. |
| `Database may be already in use` | Stale JVM holding H2 file lock | Stop the previous Spring Boot process cleanly before restarting. |
| `401 Unauthorized` on API calls | Expired/revoked JWT | Sign in again via `/api/auth/login` or the web UI. |
| `Cannot unseal bids before deadline` | Tender deadline is in future | Expected security rule — use `TND-2026-10022` for immediate demo unsealing. |
| File upload rejected (`400/413`) | Disallowed extension or >10 MB | Upload PDF/DOC/DOCX/XLS/XLSX/CSV/TXT/PNG/JPG/ZIP under 10 MB. |

## 4. Performance Optimizations Applied
- Indexed foreign keys & filter columns in `schema.sql`.
- Parameterized pagination (`LIMIT ? OFFSET ?`) across jobs and tenders listings.
- Zero frontend bundler overhead and inline SVG charts (instant initial paint).
- Asynchronous webhook notification dispatch (`HttpClient.sendAsync`).
