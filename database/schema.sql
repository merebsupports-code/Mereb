-- ============================================================================
-- Integrated Online Job Recruitment, Employment & E-Bidding Management System
-- Normalized MySQL 8.0 Database Script (Compatible with MySQL Workbench)
-- Currency Default: ETB (Ethiopian Birr)
-- All 24 Requested Domain Tables + Security Token Tables
-- ============================================================================

CREATE DATABASE IF NOT EXISTS job_e_bidding
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE job_e_bidding;

-- 1. ROLES (6 stakeholder roles)
CREATE TABLE IF NOT EXISTS roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(80) NOT NULL,
    description VARCHAR(255)
) ENGINE=InnoDB;

-- 2. USERS
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) UNIQUE,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id BIGINT NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    account_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, SUSPENDED, PENDING
    last_login_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_role (role_id),
    INDEX idx_users_status (account_status)
) ENGINE=InnoDB;

-- 3. USER PROFILES
CREATE TABLE IF NOT EXISTS user_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    full_name VARCHAR(160) NOT NULL,
    phone VARCHAR(40),
    region VARCHAR(80) DEFAULT 'Addis Ababa',
    city VARCHAR(80) DEFAULT 'Addis Ababa',
    address VARCHAR(255),
    bio TEXT,
    avatar_initials VARCHAR(8),
    photo_stored_name VARCHAR(255),
    photo_storage_file_id BIGINT NULL,
    CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. EMPLOYERS
CREATE TABLE IF NOT EXISTS employers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    company_name VARCHAR(200) NOT NULL,
    industry VARCHAR(120),
    tin_number VARCHAR(60),
    license_no VARCHAR(80),
    website VARCHAR(200),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING, VERIFIED, REJECTED
    CONSTRAINT fk_employer_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. JOB SEEKERS
CREATE TABLE IF NOT EXISTS job_seekers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    headline VARCHAR(180),
    skills TEXT,
    education VARCHAR(255),
    experience_years INT NOT NULL DEFAULT 0,
    cv_file_path VARCHAR(255),
    expected_salary_etb DECIMAL(15,2) DEFAULT 0.00,
    CONSTRAINT fk_seeker_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. RECRUITMENT AGENCIES
CREATE TABLE IF NOT EXISTS agencies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    agency_name VARCHAR(200) NOT NULL,
    license_no VARCHAR(80),
    specialization VARCHAR(150),
    commission_rate DECIMAL(5,2) NOT NULL DEFAULT 10.00,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT fk_agency_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. GOVERNMENT INSTITUTIONS
CREATE TABLE IF NOT EXISTS institutions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    institution_name VARCHAR(200) NOT NULL,
    ministry_sector VARCHAR(120),
    official_code VARCHAR(60),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT fk_institution_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. JOB CATEGORIES
CREATE TABLE IF NOT EXISTS job_categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(255)
) ENGINE=InnoDB;

-- 9. JOBS
CREATE TABLE IF NOT EXISTS jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ref_code VARCHAR(40) NOT NULL UNIQUE,
    posted_by_user_id BIGINT NOT NULL,
    category_id BIGINT NULL,
    title VARCHAR(200) NOT NULL,
    organization_name VARCHAR(200) NOT NULL,
    employment_type VARCHAR(40) NOT NULL DEFAULT 'FULL_TIME',
    work_mode VARCHAR(30) NOT NULL DEFAULT 'ON_SITE',
    region VARCHAR(80) NOT NULL DEFAULT 'Addis Ababa',
    salary_min_etb DECIMAL(15,2) DEFAULT 0.00,
    salary_max_etb DECIMAL(15,2) DEFAULT 0.00,
    vacancies INT NOT NULL DEFAULT 1,
    skills_required TEXT,
    description TEXT NOT NULL,
    requirements TEXT,
    deadline DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN', -- OPEN, CLOSED, PAUSED
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_jobs_user FOREIGN KEY (posted_by_user_id) REFERENCES users(id),
    CONSTRAINT fk_jobs_cat FOREIGN KEY (category_id) REFERENCES job_categories(id),
    INDEX idx_jobs_status (status),
    INDEX idx_jobs_deadline (deadline)
) ENGINE=InnoDB;

-- 10. JOB APPLICATIONS
CREATE TABLE IF NOT EXISTS job_applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_id BIGINT NOT NULL,
    applicant_user_id BIGINT NOT NULL,
    cover_letter TEXT,
    expected_salary_etb DECIMAL(15,2) DEFAULT 0.00,
    cv_original_name VARCHAR(255),
    cv_stored_name VARCHAR(255),
    cv_storage_file_id BIGINT NULL,
    interview_at VARCHAR(60),
    interview_notes TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED', -- SUBMITTED, SHORTLISTED, INTERVIEW, OFFERED, HIRED, REJECTED, WITHDRAWN
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_job_applicant (job_id, applicant_user_id),
    CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_user FOREIGN KEY (applicant_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. EMPLOYEES
CREATE TABLE IF NOT EXISTS employees (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_code VARCHAR(40) NOT NULL UNIQUE,
    user_id BIGINT NOT NULL,
    employer_user_id BIGINT NOT NULL,
    department VARCHAR(120) NOT NULL,
    position_title VARCHAR(180) NOT NULL,
    hire_date DATE NOT NULL,
    employment_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, ON_LEAVE, TERMINATED
    CONSTRAINT fk_emp_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_emp_employer FOREIGN KEY (employer_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- 12. EMPLOYMENT CONTRACTS
CREATE TABLE IF NOT EXISTS employment_contracts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    contract_code VARCHAR(50) NOT NULL UNIQUE,
    employee_id BIGINT NOT NULL,
    monthly_salary_etb DECIMAL(15,2) NOT NULL,
    allowance_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    terms TEXT,
    employee_signed BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- PENDING_SIGNATURE, ACTIVE, RENEWED, TERMINATED
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_contract_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. TENDERS
CREATE TABLE IF NOT EXISTS tenders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ref_code VARCHAR(50) NOT NULL UNIQUE,
    created_by_user_id BIGINT NOT NULL,
    title VARCHAR(220) NOT NULL,
    entity_name VARCHAR(200) NOT NULL,
    category VARCHAR(120) NOT NULL DEFAULT 'General',
    procurement_type VARCHAR(40) NOT NULL DEFAULT 'GOODS', -- GOODS, WORKS, SERVICES, CONSULTING
    region VARCHAR(80) NOT NULL DEFAULT 'Addis Ababa',
    estimated_budget_etb DECIMAL(15,2) NOT NULL,
    bid_security_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    technical_weight INT NOT NULL DEFAULT 70,
    financial_weight INT NOT NULL DEFAULT 30,
    description TEXT NOT NULL,
    requirements TEXT,
    deadline DATETIME NOT NULL,
    is_sealed BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED', -- DRAFT, PUBLISHED, CLOSED, UNDER_EVALUATION, EVALUATED, AWARDED, CANCELLED
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tender_user FOREIGN KEY (created_by_user_id) REFERENCES users(id),
    INDEX idx_tenders_status (status),
    INDEX idx_tenders_deadline (deadline)
) ENGINE=InnoDB;

-- 14. TENDER DOCUMENTS
CREATE TABLE IF NOT EXISTS tender_documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tender_id BIGINT NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tdoc_tender FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    company_name VARCHAR(200) NOT NULL,
    tin_number VARCHAR(60),
    license_no VARCHAR(80),
    category VARCHAR(120),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT fk_supplier_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 16. CONTRACTORS
CREATE TABLE IF NOT EXISTS contractors (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    company_name VARCHAR(200) NOT NULL,
    grade VARCHAR(40),
    tin_number VARCHAR(60),
    license_no VARCHAR(80),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT fk_contractor_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 17. BIDS (AES-256-GCM Encrypted Sealed Vault + SHA-256 Integrity Hash)
CREATE TABLE IF NOT EXISTS bids (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    receipt_code VARCHAR(50) NOT NULL UNIQUE,
    tender_id BIGINT NOT NULL,
    bidder_user_id BIGINT NOT NULL,
    bidder_name VARCHAR(200) NOT NULL,
    sealed_ciphertext TEXT NOT NULL,
    sealed_iv VARCHAR(64) NOT NULL,
    sealed_tag VARCHAR(64) NOT NULL,
    bid_hash VARCHAR(64) NOT NULL,
    is_opened BOOLEAN NOT NULL DEFAULT FALSE,
    integrity_verified BOOLEAN NULL,
    financial_amount_etb DECIMAL(15,2) NULL,
    technical_proposal TEXT NULL,
    delivery_days INT NULL,
    technical_score DECIMAL(5,2) NULL,
    financial_score DECIMAL(5,2) NULL,
    combined_score DECIMAL(5,2) NULL,
    rank_position INT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SEALED', -- SEALED, OPENED, EVALUATED, AWARDED, NOT_SELECTED, WITHDRAWN
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tender_bidder (tender_id, bidder_user_id),
    CONSTRAINT fk_bid_tender FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE,
    CONSTRAINT fk_bid_user FOREIGN KEY (bidder_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 18. BID DOCUMENTS
CREATE TABLE IF NOT EXISTS bid_documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    bid_id BIGINT NOT NULL,
    doc_type VARCHAR(30) NOT NULL DEFAULT 'TECHNICAL', -- TECHNICAL, FINANCIAL, SECURITY
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    is_sealed BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bdoc_bid FOREIGN KEY (bid_id) REFERENCES bids(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 19. EVALUATION COMMITTEES
CREATE TABLE IF NOT EXISTS evaluation_committees (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tender_id BIGINT NOT NULL,
    evaluator_user_id BIGINT NOT NULL,
    committee_role VARCHAR(80) NOT NULL DEFAULT 'Member',
    assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tender_eval (tender_id, evaluator_user_id),
    CONSTRAINT fk_ec_tender FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE,
    CONSTRAINT fk_ec_user FOREIGN KEY (evaluator_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 20. EVALUATION CRITERIA
CREATE TABLE IF NOT EXISTS evaluation_criteria (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tender_id BIGINT NOT NULL,
    criterion_type VARCHAR(20) NOT NULL DEFAULT 'TECHNICAL',
    title VARCHAR(180) NOT NULL,
    max_score DECIMAL(5,2) NOT NULL,
    CONSTRAINT fk_crit_tender FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 21. BID EVALUATIONS
CREATE TABLE IF NOT EXISTS bid_evaluations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    bid_id BIGINT NOT NULL,
    evaluator_user_id BIGINT NOT NULL,
    technical_score DECIMAL(5,2) NOT NULL,
    financial_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    comments TEXT,
    approved BOOLEAN NOT NULL DEFAULT FALSE,
    evaluated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_bid_eval (bid_id, evaluator_user_id),
    CONSTRAINT fk_be_bid FOREIGN KEY (bid_id) REFERENCES bids(id) ON DELETE CASCADE,
    CONSTRAINT fk_be_user FOREIGN KEY (evaluator_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 22. BID AWARDS
CREATE TABLE IF NOT EXISTS bid_awards (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    award_ref VARCHAR(50) NOT NULL UNIQUE,
    tender_id BIGINT NOT NULL UNIQUE,
    bid_id BIGINT NOT NULL,
    winner_user_id BIGINT NOT NULL,
    awarded_amount_etb DECIMAL(15,2) NOT NULL,
    justification TEXT,
    award_letter TEXT NOT NULL,
    award_hash VARCHAR(64) NOT NULL,
    implementation_status VARCHAR(30) NOT NULL DEFAULT 'INITIATED', -- INITIATED, IN_PROGRESS, COMPLETED
    awarded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_awd_tender FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE,
    CONSTRAINT fk_awd_bid FOREIGN KEY (bid_id) REFERENCES bids(id),
    CONSTRAINT fk_awd_winner FOREIGN KEY (winner_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- 23. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB;

-- 24. AUDIT LOGS (SHA-256 Hash-Chained)
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_email VARCHAR(180),
    actor_role VARCHAR(50),
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(50),
    entity_id VARCHAR(60),
    details TEXT,
    prev_hash VARCHAR(64) NOT NULL,
    entry_hash VARCHAR(64) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_action (action)
) ENGINE=InnoDB;

-- SUPPORTING SECURITY TABLES (Sessions, Password Reset, Email Verification)
CREATE TABLE IF NOT EXISTS auth_sessions (
    token_jti VARCHAR(80) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    device_info VARCHAR(200),
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    code_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_evt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- TELEGRAM CLOUD STORAGE METADATA INDEX
CREATE TABLE IF NOT EXISTS stored_files (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    original_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(150),
    file_size BIGINT NOT NULL,
    category VARCHAR(30) NOT NULL DEFAULT 'DOCUMENTS',
    visibility VARCHAR(20) NOT NULL DEFAULT 'PRIVATE',
    allowed_roles VARCHAR(300),
    description TEXT,
    tags VARCHAR(255),
    telegram_channel_id VARCHAR(80) NOT NULL,
    telegram_message_id BIGINT NOT NULL,
    telegram_file_id VARCHAR(255) NOT NULL,
    telegram_file_unique_id VARCHAR(160),
    telegram_method VARCHAR(30) NOT NULL DEFAULT 'document',
    download_allowed_via_bot BOOLEAN NOT NULL DEFAULT TRUE,
    sha256_hash VARCHAR(64),
    owner_user_id BIGINT NOT NULL,
    entity_type VARCHAR(40) DEFAULT 'GENERAL',
    entity_id VARCHAR(60),
    download_count BIGINT NOT NULL DEFAULT 0,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_downloaded_at DATETIME NULL,
    CONSTRAINT fk_stored_files_owner FOREIGN KEY (owner_user_id) REFERENCES users(id),
    INDEX idx_stored_files_category (category),
    INDEX idx_stored_files_owner (owner_user_id),
    INDEX idx_stored_files_visibility (visibility)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS storage_activity_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    stored_file_id BIGINT NULL,
    file_name VARCHAR(255),
    category VARCHAR(30),
    action VARCHAR(40) NOT NULL,
    actor_user_id BIGINT NULL,
    actor_email VARCHAR(180),
    actor_role VARCHAR(50),
    details TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_storage_act_file (stored_file_id),
    INDEX idx_storage_act_actor (actor_user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cloud_api_keys (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_name VARCHAR(120) NOT NULL,
    key_prefix VARCHAR(24) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    scopes VARCHAR(80) NOT NULL DEFAULT 'READ,WRITE,DELETE',
    allowed_categories VARCHAR(200) NOT NULL DEFAULT 'ALL',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    request_count BIGINT NOT NULL DEFAULT 0,
    last_used_at DATETIME NULL,
    created_by VARCHAR(180),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================================
-- 15 MAIN PRIVACY & SECURITY FEATURES & 15-ROLE PERMISSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS security_role_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    feature_perms_json TEXT NOT NULL,
    custom_perms_json TEXT,
    org_isolated BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(180) DEFAULT 'SYSTEM',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_privacy_prefs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    profile_visibility VARCHAR(30) NOT NULL DEFAULT 'EMPLOYERS_ONLY',
    cv_visibility VARCHAR(30) NOT NULL DEFAULT 'APPLIED_ONLY',
    contact_visibility VARCHAR(30) NOT NULL DEFAULT 'EMPLOYERS_ONLY',
    hide_salary BOOLEAN NOT NULL DEFAULT TRUE,
    alert_login BOOLEAN NOT NULL DEFAULT TRUE,
    alert_password BOOLEAN NOT NULL DEFAULT TRUE,
    alert_new_device BOOLEAN NOT NULL DEFAULT TRUE,
    alert_unauthorized BOOLEAN NOT NULL DEFAULT TRUE,
    consent_data_processing BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_upp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_consent_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    consent_type VARCHAR(50) NOT NULL,
    policy_version VARCHAR(20) NOT NULL DEFAULT '2026.1',
    accepted BOOLEAN NOT NULL DEFAULT TRUE,
    ip_address VARCHAR(64),
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ucl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_privacy_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    request_type VARCHAR(40) NOT NULL,
    details TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    handled_by VARCHAR(180),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_spr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_policies (
    id BIGINT PRIMARY KEY,
    max_login_attempts INT NOT NULL DEFAULT 5,
    lockout_minutes INT NOT NULL DEFAULT 15,
    min_password_length INT NOT NULL DEFAULT 6,
    require_strong_password BOOLEAN NOT NULL DEFAULT FALSE,
    session_timeout_hours INT NOT NULL DEFAULT 24,
    rate_limit_per_min INT NOT NULL DEFAULT 240,
    ip_allowlist VARCHAR(500),
    ip_blocklist VARCHAR(500),
    two_factor_required_admin BOOLEAN NOT NULL DEFAULT FALSE,
    auto_backup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    data_retention_days INT NOT NULL DEFAULT 2555,
    updated_by VARCHAR(180) DEFAULT 'SYSTEM',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_login_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    identifier VARCHAR(180) NOT NULL,
    ip_address VARCHAR(64),
    device_name VARCHAR(120),
    status VARCHAR(24) NOT NULL,
    suspicious BOOLEAN NOT NULL DEFAULT FALSE,
    note VARCHAR(255),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_incident_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    severity VARCHAR(40) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    affected_email VARCHAR(180),
    ip_address VARCHAR(64),
    details TEXT,
    reported_by VARCHAR(180) DEFAULT 'SYSTEM',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_backup_snapshots (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    backup_code VARCHAR(60) NOT NULL UNIQUE,
    file_name VARCHAR(255) NOT NULL,
    size_bytes BIGINT NOT NULL,
    checksum_sha256 VARCHAR(64) NOT NULL,
    encrypted BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
    created_by VARCHAR(180),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_otp_codes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    channel VARCHAR(30) NOT NULL,
    code_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_soc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

