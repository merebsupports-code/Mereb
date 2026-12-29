# AddisBridge — Easy HTML, CSS, JavaScript & SQL Edition

A simple, clean, beginner-friendly **Integrated Online Job Recruitment, Employment & E-Bidding Management System** denominated in **ETB (Ethiopian Birr)** using a **100% free SQL database** (SQLite built right into Node.js — zero external database server needed!).

---

## Project Files (Super Easy to Read!)

```
├── package.json              # Only 2 small packages: express + cors
├── .env.example              # Optional configuration
├── database.sql              # Easy textbook SQL schema (12 clear tables)
├── server.js                 # Clean, commented Node.js + Express + SQLite API
└── public/
    ├── index.html            # Home page (search, KPIs, latest jobs & tenders)
    ├── jobs.html             # Search, filter & apply for jobs
    ├── tenders.html          # E-Bidding tenders, Q&A & encrypted sealed bids
    ├── login.html            # Sign In, Register & 1-click Demo buttons
    ├── dashboard.html        # Role-based dashboard page
    ├── css/
    │   └── style.css         # One clean responsive stylesheet
    └── js/
        ├── common.js         # Shared helpers (API, ETB format, navbar, modal)
        └── dashboard.js      # Tabs for Seeker, Employer, Agency, Procurement, Supplier, Admin
```

---

## How to Run (3 Easy Steps)

```bash
# 1. Install packages (express & cors)
npm install

# 2. Start the server (automatically creates addisbridge.db from database.sql!)
npm start
```

Open **`http://localhost:3000`** in your browser!

To reset the database back to fresh sample data anytime:
```bash
npm run reset-db
npm start
```

---

## Demo Accounts (Password for all: `Password123!`)

| Role | Email | What to Try |
| :--- | :--- | :--- |
| **Administrator** | `admin@addisbridge.et` | Approve pending org (`Rift Valley Agri-Works PLC`), view Audit Logs & export CSV |
| **Job Seeker** | `abebe@gmail.com` | Apply for jobs, accept pending ETB offer, request leave, view tax-calculated payslip |
| **Employer** | `hr@ethiosoft.et` | Post/delete jobs, shortlist applicants, send offers, approve leave, run ETB payroll |
| **Recruitment Agency** | `talent@abyssinia.et` | Manage talent pool & refer candidates to open jobs |
| **Procurement Entity** | `procurement@aacra.gov.et` | Open (`unseal`) encrypted bids on `TND-2026-102`, score proposals, award winner |
| **Supplier / Contractor** | `bids@blueniletech.et` | Submit encrypted sealed bid on `TND-2026-101`, view SHA-256 receipt & award letter |

---

## Free SQL Database Tables (`database.sql`)
1. `users` — All stakeholders, roles, verification status
2. `sessions` — Active login tokens
3. `jobs` — Posted job vacancies (ETB monthly salaries)
4. `applications` — Candidate applications & pipeline statuses
5. `employment_contracts` — Offers & signed digital contracts (ETB)
6. `leave_requests` — Employee leave requests & approvals
7. `payroll` — Monthly ETB payslips (Ethiopian Income Tax & 7% Pension)
8. `agency_candidates` — Recruitment agency talent pool
9. `tenders` — Electronic tender notices & award letters
10. `tender_qa` — Public tender Q&A clarifications
11. `bids` — AES-256-GCM encrypted sealed bids + SHA-256 integrity hash
12. `audit_logs` — Activity trail for transparency & security
