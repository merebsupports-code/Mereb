# Complete Technical & Academic Documentation
## Integrated Online Job Recruitment, Employment & E-Bidding Management System (**Mereb**)

---

## 1. Project Proposal
Organizations across government and private sectors rely on fragmented manual tools for hiring employees and conducting procurement tenders. **Mereb** unifies online job recruitment, employment contract lifecycle management, electronic tender advertisement, AES-256-GCM encrypted sealed bidding, committee-based bid evaluation, and formal bid acceptance/awards into one secure web-based platform denominated in **ETB (Ethiopian Birr)**.

---

## 2. System Requirements Specification (SRS)
### 2.1 Functional Requirements
- **Authentication & User Management:** Registration, secure login/logout, BCrypt password hashing, email verification tokens, forgot/reset password codes, real change password revoking other sessions, role-based access control across **6 roles**, account activation/suspension.
- **Job Recruitment:** Publish, browse, search, filter, delete vacancies; apply online with PDF/DOCX CV upload; shortlist candidates; schedule interviews; withdraw applications.
- **Employment Management:** Employee registration, departments, position assignment, digital employment contracts, electronic signature, contract renewal & termination, PDF contract export.
- **E-Tender & Sealed E-Bidding:** Tender advertisement, categories, criteria weights (`tech + fin = 100%`), deadline enforcement, AES-256-GCM encrypted bid submission with SHA-256 receipt hash, bid withdrawal prior to opening, deadline-gated unseal ceremony, committee evaluation & ranking, bid award & official acceptance letter PDF.
- **Reporting & Analytics:** Live KPI counters, downloadable **PDF (OpenPDF)** and **Excel (`.xls`)** reports for jobs, tenders, applications, contracts, and audit logs.
- **Notifications, Storage & Audit:** In-system alerts, **Telegram Bot API Cloud Storage** across 7 private channels (50 MB upload / 20 MB Bot download, metadata indexing, permissions, activity log), and SHA-256 hash-chained audit ledger with live integrity verification.

### 2.2 Non-Functional Requirements
- Responsive across desktop, tablet, and mobile via **Bootstrap 5.3**.
- Security against SQL Injection (JPA parameterized queries), XSS (strict HTML escaping), unauthorized access (Spring Security RBAC), insecure uploads (extension allowlist + UUID filenames + path traversal protection), and sealed-bid price leakage.

---

## 3. System Architecture Diagram

```mermaid
flowchart LR
  U["Browser Client\n(HTML5 / CSS3 / Bootstrap 5 / JS)"] -->|REST JSON / Multipart + JWT| S["Spring Security Filter Chain\n(BCrypt + JWT Session Check + RBAC)"]
  S --> C["Spring MVC REST Controllers\n(Auth, Jobs, Employment, Tenders, Bids, Admin, Reports)"]
  C --> SVC["Services\n(CryptoService AES-256-GCM, PlatformService, ReportService)"]
  SVC --> JPA["Spring Data JPA / Hibernate"]
  JPA --> DB[("MySQL 8.0 (Workbench)\nor Free H2 MySQL-mode (local)")]
  SVC --> TG["Telegram Bot API\n(7 Private Storage Channels)"]
```

---

## 4. Use Case Diagram

```mermaid
flowchart TB
  JS(["Job Seeker"]) --> UC1["Browse/Search Jobs & Apply with CV"]
  JS --> UC2["Sign Employment Contract"]
  EMP(["Employer"]) --> UC3["Post Jobs, Shortlist & Schedule Interviews"]
  EMP --> UC4["Manage Employees & Contracts"]
  PO(["Procurement Officer"]) --> UC5["Publish Tenders & Unseal Sealed Bids"]
  PO --> UC6["Issue Award Letter PDF"]
  EC(["Evaluation Committee"]) --> UC7["Score Unsealed Bids & Rank"]
  SC(["Supplier"]) --> UC8["Submit Encrypted Sealed Bid"]
  ADM(["Super Admin"]) --> UC9["Manage 6 Roles, Reset PW & Verify Audit Chain"]
```

---

## 5. Entity-Relationship Summary (24 Domain Tables + 3 Security Tables)
All DDL is in `database/schema.sql` (with reference seed data in `database/sample-data.sql`):
- **Identity:** `roles`, `users`, `user_profiles`, `employers`, `job_seekers`, `agencies`, `institutions`, `suppliers`, `contractors`
- **Security & Storage:** `auth_sessions`, `password_reset_tokens`, `email_verification_tokens`, `audit_logs`, `notifications`, `stored_files`, `storage_activity_logs`
- **Recruitment & Employment:** `job_categories`, `jobs`, `job_applications`, `employees`, `employment_contracts`
- **E-Bidding:** `tenders`, `tender_documents`, `bids`, `bid_documents`, `evaluation_committees`, `evaluation_criteria`, `bid_evaluations`, `bid_awards`

---

## 6. REST API Endpoints
Interactive OpenAPI / Swagger UI is served live at: **`http://localhost:8080/swagger-ui.html`**
- `/api/public/health`, `/api/public/stats`, `/api/categories`
- `/api/auth/register`, `/login`, `/logout`, `/me`, `/profile`, `/change-password`, `/forgot-password`, `/reset-password`, `/verify-email`, `/sessions`, `/sessions/revoke-others`
- `/api/jobs`, `/api/jobs/{id}`, `/api/applications`, `/api/applications/{id}`, `/api/applications/{id}/cv`
- `/api/employees`, `/api/contracts`, `/api/contracts/{id}/sign`, `/api/contracts/{id}/status`
- `/api/tenders`, `/api/tenders/{id}`, `/api/tenders/{id}/bids`, `/api/tenders/{id}/open`, `/api/tenders/{id}/award`
- `/api/bids`, `/api/bids/mine`, `/api/bids/{id}/withdraw`, `/api/bids/{bidId}/evaluate`
- `/api/notifications`, `/api/notifications/read-all`
- `/api/storage/config`, `/api/storage/stats`, `/api/storage/files` (list/search & multi upload), `/api/storage/files/{id}`, `/api/storage/files/{id}/download`, `/api/storage/files/{id}/permissions`, `/api/storage/activity`
- `/api/admin/users`, `/api/admin/users/{id}`, `/api/admin/users/{id}/reset-password`, `/api/admin/audit-logs`, `/api/admin/audit-logs/verify`
- `/api/reports/{jobs|tenders|applications|contracts|audit}/{pdf|excel}`, `/api/reports/award/{tenderId}/pdf`, `/api/reports/contract/{contractId}/pdf`

---

## 7. Installation, Configuration & Deployment
### Option A: Zero-Setup Local Mode (Free Embedded H2 in MySQL Mode)
```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
```
Open **`http://localhost:8080`**.

### Option B: MySQL 8.0 + MySQL Workbench
1. Open **MySQL Workbench** and run `database/schema.sql`, then `database/sample-data.sql`.
2. Export environment variables: `MYSQL_URL`, `MYSQL_USER`, `MYSQL_PASSWORD`, `JWT_SECRET`, `SEAL_SECRET`.
3. Run:
```bash
cd backend
mvn spring-boot:run
```

---

## 8. Testing & QA
Run automated JUnit 5 + MockMvc tests:
```bash
cd backend
mvn test
```
Tests verify public APIs, authentication, BCrypt + RBAC (`401`/`403`), real password change & reset flow, AES-256-GCM sealed bid confidentiality before unsealing, SHA-256 audit hash chain integrity, real PDF/Excel report streaming, and Telegram Cloud Storage (upload/download/delete, permissions, CV auth, `>20 MB` restriction, token redaction — **13 passing tests**).

---

## 9. User Manual & Pre-Seeded Test Accounts
*(Quick Demo buttons and passwords are intentionally omitted from `login.html` for realistic production security.)*

**Dedicated Admin Accounts** *(configurable via environment variables; change anytime under Profile & Security)*:
- **Super Admin**: username **`admin`** (or `superadmin@addisbridge.et`), default password **`Admin@Addis2026!`** (`ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`)

**Other Sample Accounts** *(initial password: **`Password123!`**)*:
- Job Seeker: `abebe@gmail.com`
- Employer: `hr@ethiosoft.et`
- Procurement Officer: `procurement@aacra.gov.et` (`TND-2026-102` ready to unseal!)
- Bid Evaluation Committee: `evaluator@aacra.gov.et`
- Supplier: `bids@blueniletech.et`
