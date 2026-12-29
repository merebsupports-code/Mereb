# AddisBridge — Easy HTML, CSS, JavaScript, SQL & PDF Edition

A clean, easy-to-understand, real **Integrated Online Job Recruitment, Employment & E-Bidding Management System** denominated in **ETB (Ethiopian Birr)** using a **100% free SQL database** (built-in SQLite — zero external DB setup!).

---

## Project Files
- `database.sql` — 16 clear SQL tables (free SQLite)
- `server.js` — Clean Express + `node:sqlite` + `node:crypto` + `pdfkit` API server
- `AddisBridge_Project_Documentation.pdf` — Complete downloadable PDF documentation (`node generate-docs-pdf.js` regenerates it)
- `public/index.html` — Home page (search, KPIs, latest jobs & tenders)
- `public/jobs.html` — Search, filter, bookmark & apply for jobs
- `public/tenders.html` — E-Bidding tenders, Q&A, bookmarks & encrypted sealed bids
- `public/login.html` — Real Sign In, Register & Forgot/Reset Password (with show/hide eye buttons; no demo shortcuts on UI!)
- `public/dashboard.html` — Role-based workspace with KPIs, Notifications, Saved Items, Profile & Real Change Password, Active Sessions, and PDF/CSV exports
- `public/css/style.css` — Single clean responsive stylesheet
- `public/js/common.js` & `public/js/dashboard.js` — Plain, easy JavaScript

---

## How to Run
```bash
npm install
npm start
```
Open **`http://localhost:3000`**!

To reset sample data anytime:
```bash
npm run reset-db
npm start
```

---

## Built-In Real PDF Exports (`pdfkit`)
- `/api/pdf/jobs` · `/api/pdf/tenders` · `/api/pdf/payroll` · `/api/pdf/audit`
- `/api/pdf/payslip/:id` · `/api/pdf/contract/:id` · `/api/pdf/award/:tenderId`

---

## Seeded Test Accounts *(initial password: `Password123!` — change anytime in Profile & Security)*
- Admin: `admin@addisbridge.et`
- Job Seeker: `abebe@gmail.com`
- Employer: `hr@ethiosoft.et`
- Recruitment Agency: `talent@abyssinia.et`
- Procurement Entity: `procurement@aacra.gov.et`
- Supplier / Contractor: `bids@blueniletech.et`
