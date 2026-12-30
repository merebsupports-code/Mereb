# Integrated Online Job Recruitment, Employment & E-Bidding Management System (**Mereb**)

A complete, modern, secure full-stack web application built with **HTML5, CSS3, Bootstrap 5, JavaScript, Java 21, Spring Boot 3.4, Spring Data JPA, Spring Security, REST APIs, and MySQL 8.0** (with a zero-setup free **H2 MySQL-mode** local profile).

---

## Repository Structure

```text
job-e-bidding-system/
├── frontend/                  # HTML5, CSS3, Bootstrap 5, JavaScript
│   ├── index.html             # Modern landing page (Hero, KPIs, Jobs, Tenders, About)
│   ├── login.html             # Real Sign In & Forgot/Reset Password (no demo buttons)
│   ├── register.html          # Multi-role registration
│   ├── jobs.html              # Search/filter vacancies + CV upload application
│   ├── tenders.html           # Electronic tenders + AES-256-GCM sealed bid submission
│   ├── dashboard.html         # Role-specific sidebar workspace (all 6 roles)
│   ├── css/style.css          # Executive Bootstrap 5 custom theme
│   └── js/                    # app.js + dashboard.js
├── backend/                   # Java 21 + Spring Boot 3.4 + Maven
│   ├── pom.xml
│   └── src/main/java/com/addisbridge/
│       ├── config/            # DataInitializer (seeds all 6 roles & ETB data)
│       ├── entity/            # 27 JPA @Entity classes (all 24 domain + 3 security tables)
│       ├── repository/        # Spring Data JPA repositories
│       ├── security/          # BCrypt, HS256 JWT + session revocation, AES-256-GCM vault
│       ├── service/           # PlatformService (audit chain/files) + ReportService (PDF/Excel)
│       ├── controller/        # REST MVC controllers
│       └── exception/         # Global JSON error handler
├── database/
│   ├── schema.sql             # Normalized MySQL 8.0 DDL (24 domain + 3 security tables)
│   └── sample-data.sql        # 6 roles + categories reference seed script
├── docs/
│   └── documentation.md       # Proposal, SRS, Mermaid diagrams, API, Testing & Deployment
├── .gitignore
└── README.md
```

---

## Quick Start

### 1. Run Immediately (Free Zero-Setup Local Database — H2 in MySQL Mode)
```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
```
Open **`http://localhost:8080`** (Swagger API Docs: **`http://localhost:8080/swagger-ui.html`**).

### 2. Run with MySQL 8.0 & MySQL Workbench
1. Open **MySQL Workbench** and execute `database/schema.sql`, then `database/sample-data.sql`.
2. Configure `MYSQL_URL`, `MYSQL_USER`, and `MYSQL_PASSWORD`.
3. Start backend:
```bash
cd backend
mvn spring-boot:run
```

### 3. Run with PostgreSQL (including Supabase)
1. Add the PostgreSQL JDBC driver (included in this project) and use your provider's JDBC URL, username, and password.
2. Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`. For Supabase, use its PostgreSQL connection details and require SSL in the JDBC URL (for example, append `?sslmode=require`).
3. Start the backend with `mvn spring-boot:run`. Hibernate creates or updates tables from the JPA entities; the MySQL-specific scripts in `database/` are not PostgreSQL scripts.

---

## 6 Supported Roles
1. `SUPER_ADMIN` · username: `admin` / `superadmin@addisbridge.et` · default password: `Admin@Addis2026!` *(override via `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`)*
2. `JOB_SEEKER` · `abebe@gmail.com`
3. `EMPLOYER` · `hr@ethiosoft.et`
4. `PROCUREMENT_OFFICER` · `procurement@aacra.gov.et`
5. `EVALUATION_COMMITTEE` · `evaluator@aacra.gov.et`
6. `SUPPLIER` · `bids@blueniletech.et`

*(Non-admin sample accounts use initial password `Password123!` — change anytime in **Profile & Security**. No demo shortcuts or passwords are shown on the login screen.)*

---

## Exports & Documentation
- **PDF Reports (OpenPDF):** Jobs, Tenders, Applications, Contracts, Audit Logs, Individual Award Letters, Employment Contracts.
- **Excel Reports (`.xls`):** Jobs, Tenders, Applications, Audit Logs.
- **User Guide (PDF):** See [`docs/Mereb-User-Guide.pdf`](docs/Mereb-User-Guide.pdf) (v2.0 — 8 pages, covers 6 roles, Telegram Cloud Storage, E-Bidding, Reports & Troubleshooting).
- **User Guide (Markdown):** See [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md).
- **Full Academic Documentation:** See [`docs/documentation.md`](docs/documentation.md).
