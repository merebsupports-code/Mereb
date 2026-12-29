# Software Requirements Specification (SRS)

## 1. Purpose & Scope
AddisBridge integrates **Online Job Recruitment**, **Employment & HR Lifecycle Management**, and **Electronic Bidding (E-Procurement)** into a single unified, secure web platform tailored for **Ethiopian Birr (ETB)** operations across public and private institutions.

## 2. Functional Requirements

| ID | Module | Requirement | Status |
| :--- | :--- | :--- | :--- |
| FR-01 | Authentication & RBAC | User registration (5 self-register roles), login, logout, BCrypt passwords, JWT + server-side revocation, password change, session management | Implemented |
| FR-02 | Verification | Institutional verification queue for Employers, Agencies, Procurement Entities, Suppliers & Contractors | Implemented |
| FR-03 | Recruitment | Jobs CRUD, advanced search/filter/sort/pagination, bookmarking, CV upload, application pipeline, interview scheduling | Implemented |
| FR-04 | Recruitment Agencies | Client organizations CRUD, talent pool CRUD, candidate referrals to open jobs, ETB placement commissions | Implemented |
| FR-05 | Employment Lifecycle | Formal ETB job offers, accept/decline workflow, auto-generated digital employment contracts with SHA-256 hash & e-signature, onboarding checklists | Implemented |
| FR-06 | HR & Payroll | Leave requests & approvals, daily attendance logs, monthly ETB payroll slips with Ethiopian Proclamation 979/2016 tax & 7% pension | Implemented |
| FR-07 | E-Bidding Notices | Tender CRUD, dynamic weighted evaluation criteria (`tech + fin = 100%`), blind evaluation toggle, document attachment, public Q&A clarifications | Implemented |
| FR-08 | Sealed Bid Vault | AES-256-GCM encrypted bid submission, SHA-256 commitment receipts, revise/withdraw prior to deadline, zero price leakage before opening | Implemented |
| FR-09 | Opening & Evaluation | Deadline-gated formal unsealing ceremony, live SHA-256 integrity verification, committee assignment, COI declaration, weighted scoring & ranking | Implemented |
| FR-10 | Award & Contracts | Bid Acceptance & Letter of Award issuance, standstill date, auto-created procurement contract & payment milestones, supplier acceptance, milestone verification | Implemented |
| FR-11 | Analytics & Reports | Role-specific KPI dashboards, SVG charts, formula-safe CSV exports, printable views | Implemented |
| FR-12 | Administration & Audit | Users CRUD/suspension, categories & FX settings, chained SHA-256 audit log verifier, online SQL backup trigger | Implemented |

## 3. Non-Functional Requirements
- **Security**: OWASP-aligned headers (CSP, nosniff, SAMEORIGIN), BCrypt cost 10, parameterized SQL via `JdbcTemplate`, rate limiting, strict server-side RBAC & ownership checks.
- **Reliability & Integrity**: ACID transactions, foreign-key constraints, immutable hash-chained audit logs, automated backup/restore scripts with SHA-256 checksums.
- **Usability & Responsiveness**: Responsive layout across desktop (`1280px+`), tablet (`768–1024px`), and mobile (`<768px`) with `@media print` styling for payslips, reports, and award letters.
- **Cost & Portability**: 100% free open-source stack (Temurin/Microsoft OpenJDK 21, Spring Boot, H2 / PostgreSQL 16).
- **Observability**: `/api/public/health` endpoint and interactive OpenAPI 3 / Swagger UI at `/swagger-ui.html`.
