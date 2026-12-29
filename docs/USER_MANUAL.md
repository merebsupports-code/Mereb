# User Manual — AddisBridge Platform

## Getting Started
1. Open `http://localhost:8080`.
2. Browse **Job Vacancies** and **Electronic Tenders** freely without logging in.
3. Switch display currency anytime using the **ETB / USD / EUR** selector in the top header.
4. Click **Sign In** and use either your registered account or any **Quick Demo Sign-In** button (password: `Password123!`).

## Role Workflows

### Job Seeker
- Browse & filter vacancies under **Job Vacancies**, bookmark favorites, and apply with cover letter + CV upload.
- Open **My Applications** to view stage steppers and interview schedules.
- Open **Offers, Contracts & Pay** to accept/decline job offers (auto-generates digital contract), electronically sign contracts, tick onboarding checklist items, request leave, view attendance, and print monthly ETB payslips.

### Employer / Government Institution
- Go to **Manage Jobs** to create, edit, close, or delete vacancies.
- Go to **Applicants & Offers** to download CVs, shortlist/interview candidates, and send formal ETB job offers.
- Go to **Employment, Leave & Payroll** to review active contracts, approve/reject leave requests, record attendance, and issue monthly ETB payroll slips (with automatic Ethiopian Proc. 979/2016 tax & 7% pension deduction).

### Recruitment Agency
- Manage client mandates in **Client Organizations** and candidates in **Talent Pool & Referrals**.
- Click **Refer** beside any candidate to endorse and submit them directly to an open job vacancy.
- Track confirmed placements and ETB commissions in **Placements & Commissions**.

### Procurement Entity
- Create & publish tenders under **Manage Tenders** (technical + financial weight must equal 100%).
- Open a tender's **Console** to inspect sealed bid vault receipts prior to opening, answer bidder Q&A, assign evaluation committee members, and run the **Unseal Ceremony** once the submission deadline passes (`TND-2026-10022` is pre-seeded ready to unseal!).
- Click **Finalize Evaluation & Rank** after scoring, then click **Award** on the winning bid (`TND-2026-10044` is pre-seeded ready to award!).
- Track contract milestones and verify deliveries in **Contracts & Milestones**.

### Evaluation Committee Member
- Open **Assigned Tenders**, click a tender, submit the mandatory **Conflict of Interest (COI)** declaration, then score each unsealed bid with written justification.

### Supplier / Contractor
- Open any **Published** tender and click **Submit Sealed Bid** to encrypt and deposit your ETB proposal and save your **SHA-256 Receipt Code**.
- Revise or withdraw your bid anytime before the submission deadline from **My Sealed Bids**.
- When awarded, view/print the **Official Letter of Award**, accept the contract, and update delivery milestones in **Awarded Contracts**.

### System Administrator
- **Users Management**: Create users/evaluators, filter by role, suspend/activate accounts, or delete accounts.
- **Org Verifications**: Approve or reject pending institutional registrations (`Rift Valley Agri-Works PLC` is pre-seeded pending).
- **Categories & FX Settings**: Customize job/tender categories and ETB-to-USD/EUR display rates.
- **Audit Chain & Backup**: Click **Verify Hash Chain** to cryptographically audit every log entry, **Create SQL Backup** for an instant snapshot, or **Export CSV**.
