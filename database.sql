-- =====================================================================
-- AddisBridge Database Schema (Easy, Free SQLite / Standard SQL)
-- Integrated Job Recruitment, Employment & E-Bidding System (ETB)
-- =====================================================================

-- 1. USERS (All stakeholders: Job Seeker, Employer, Agency, Procurement, Supplier, Admin)
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,                 -- JOB_SEEKER, EMPLOYER, AGENCY, PROCUREMENT, SUPPLIER, ADMIN
    organization_name TEXT,             -- Company / Ministry / Agency / Contractor name
    organization_type TEXT,             -- PRIVATE, GOVERNMENT, NGO, SUPPLIER, CONTRACTOR
    phone TEXT,
    region TEXT DEFAULT 'Addis Ababa',
    tin_number TEXT,
    license_no TEXT,
    skills TEXT,
    bio TEXT,
    verified INTEGER DEFAULT 1,         -- 1 = Verified, 0 = Pending Admin Approval
    active INTEGER DEFAULT 1,           -- 1 = Active, 0 = Suspended
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 2. LOGIN SESSIONS (Stores active login tokens safely on the server)
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    device_info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. PASSWORD RESETS (One-time reset codes with expiry)
CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. JOBS (Posted by Employers or Recruitment Agencies)
CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref_code TEXT NOT NULL UNIQUE,
    employer_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    organization_name TEXT NOT NULL,
    organization_type TEXT DEFAULT 'PRIVATE',
    category TEXT DEFAULT 'Software & IT',
    job_type TEXT DEFAULT 'FULL_TIME',  -- FULL_TIME, PART_TIME, CONTRACT, INTERNSHIP
    region TEXT DEFAULT 'Addis Ababa',
    salary_min REAL DEFAULT 0,          -- Monthly salary in ETB
    salary_max REAL DEFAULT 0,          -- Monthly salary in ETB
    vacancies INTEGER DEFAULT 1,
    skills TEXT,
    description TEXT NOT NULL,
    requirements TEXT,
    deadline TEXT NOT NULL,
    status TEXT DEFAULT 'OPEN',         -- OPEN, CLOSED
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. JOB APPLICATIONS (Submitted by Job Seekers or referred by Agencies)
CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id INTEGER NOT NULL,
    applicant_id INTEGER,
    agency_id INTEGER,
    candidate_name TEXT NOT NULL,
    candidate_email TEXT NOT NULL,
    cover_letter TEXT,
    expected_salary REAL,
    interview_date TEXT,
    interview_notes TEXT,
    status TEXT DEFAULT 'SUBMITTED',    -- SUBMITTED, SHORTLISTED, INTERVIEW, OFFERED, HIRED, REJECTED, WITHDRAWN
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

-- 6. JOB OFFERS & EMPLOYMENT CONTRACTS (ETB)
CREATE TABLE IF NOT EXISTS employment_contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_code TEXT NOT NULL UNIQUE,
    application_id INTEGER,
    employer_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    position_title TEXT NOT NULL,
    monthly_salary REAL NOT NULL,       -- ETB
    allowance REAL DEFAULT 0,           -- ETB
    start_date TEXT NOT NULL,
    terms TEXT,
    status TEXT DEFAULT 'OFFER_SENT',   -- OFFER_SENT, ACTIVE, DECLINED
    employee_signed INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employer_id) REFERENCES users(id),
    FOREIGN KEY (employee_id) REFERENCES users(id)
);

-- 7. LEAVE REQUESTS
CREATE TABLE IF NOT EXISTS leave_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    employer_id INTEGER NOT NULL,
    leave_type TEXT NOT NULL,           -- ANNUAL, SICK, FAMILY
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'PENDING',      -- PENDING, APPROVED, REJECTED
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES employment_contracts(id) ON DELETE CASCADE
);

-- 8. ATTENDANCE LOGS
CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    employer_id INTEGER NOT NULL,
    work_date TEXT NOT NULL,
    status TEXT DEFAULT 'PRESENT',      -- PRESENT, LATE, REMOTE, ABSENT
    notes TEXT,
    UNIQUE(contract_id, work_date),
    FOREIGN KEY (contract_id) REFERENCES employment_contracts(id) ON DELETE CASCADE
);

-- 9. PAYROLL SLIPS (ETB — includes Ethiopian Income Tax & 7% Pension)
CREATE TABLE IF NOT EXISTS payroll (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    employer_id INTEGER NOT NULL,
    pay_month TEXT NOT NULL,            -- e.g. 2026-12
    gross_salary REAL NOT NULL,
    allowance REAL DEFAULT 0,
    income_tax REAL NOT NULL,
    pension REAL NOT NULL,
    net_pay REAL NOT NULL,
    status TEXT DEFAULT 'PAID',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES employment_contracts(id) ON DELETE CASCADE
);

-- 10. AGENCY TALENT POOL (For Recruitment Agencies)
CREATE TABLE IF NOT EXISTS agency_candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agency_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    specialty TEXT,
    expected_salary REAL DEFAULT 0,
    status TEXT DEFAULT 'AVAILABLE',    -- AVAILABLE, REFERRED, PLACED
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (agency_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 11. TENDERS (Electronic Tender Advertisement by Procurement Entities)
CREATE TABLE IF NOT EXISTS tenders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref_code TEXT NOT NULL UNIQUE,
    entity_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    entity_name TEXT NOT NULL,
    procurement_type TEXT DEFAULT 'GOODS', -- GOODS, WORKS, SERVICES, CONSULTING
    region TEXT DEFAULT 'Addis Ababa',
    budget REAL NOT NULL,               -- Estimated budget in ETB
    bid_security REAL DEFAULT 0,        -- CPO / Bank guarantee in ETB
    tech_weight INTEGER DEFAULT 70,     -- % Technical score weight
    fin_weight INTEGER DEFAULT 30,      -- % Financial score weight
    description TEXT NOT NULL,
    deadline TEXT NOT NULL,             -- YYYY-MM-DD
    is_sealed INTEGER DEFAULT 1,        -- 1 = Encrypted/Hidden, 0 = Opened
    status TEXT DEFAULT 'PUBLISHED',    -- PUBLISHED, CLOSED, OPENED, AWARDED
    awarded_bid_id INTEGER,
    awarded_amount REAL,
    award_letter TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (entity_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 12. TENDER Q&A CLARIFICATIONS
CREATE TABLE IF NOT EXISTS tender_qa (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tender_id INTEGER NOT NULL,
    asked_by TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
);

-- 13. BIDS (Sealed Encrypted Bids submitted by Suppliers / Contractors)
CREATE TABLE IF NOT EXISTS bids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_code TEXT NOT NULL UNIQUE,
    tender_id INTEGER NOT NULL,
    supplier_id INTEGER NOT NULL,
    supplier_name TEXT NOT NULL,
    -- Sealed vault fields (encrypted until Procurement clicks "Open Bids")
    sealed_data TEXT NOT NULL,
    bid_hash TEXT NOT NULL,             -- SHA-256 fingerprint for tamper check
    -- Revealed after unsealing:
    is_opened INTEGER DEFAULT 0,
    hash_verified INTEGER,              -- 1 = Verified intact
    bid_amount REAL,                    -- ETB (hidden while sealed!)
    proposal TEXT,                      -- Technical proposal (hidden while sealed!)
    delivery_days INTEGER,
    -- Evaluation & Award:
    tech_score REAL,
    fin_score REAL,
    total_score REAL,
    rank_no INTEGER,
    status TEXT DEFAULT 'SEALED',       -- SEALED, OPENED, EVALUATED, AWARDED, NOT_SELECTED, WITHDRAWN
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tender_id, supplier_id),
    FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE,
    FOREIGN KEY (supplier_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 14. SAVED ITEMS (Bookmarked Jobs & Tenders)
CREATE TABLE IF NOT EXISTS saved_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    item_type TEXT NOT NULL,            -- JOB or TENDER
    item_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, item_type, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 15. NOTIFICATIONS (Real in-app alerts for every user)
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 16. AUDIT LOGS (Activity trail for security & transparency)
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT,
    user_role TEXT,
    action TEXT NOT NULL,
    details TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
