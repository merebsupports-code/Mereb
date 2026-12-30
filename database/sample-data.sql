-- ============================================================================
-- AddisBridge — Sample Seed Data (MySQL 8.0 / MySQL Workbench)
-- Run AFTER database/schema.sql
-- Initial password for all sample users: Password123! (BCrypt hashed at runtime
-- by Spring Boot DataInitializer on local startup; SQL seed below sets roles,
-- categories, and reference records cleanly.)
-- ============================================================================

USE job_e_bidding;

-- 1. All 6 Stakeholder Roles
INSERT IGNORE INTO roles (name, display_name, description) VALUES
('SUPER_ADMIN', 'Super Administrator', 'Full platform control, security & audit oversight'),
('JOB_SEEKER', 'Job Seeker', 'Search jobs, upload CV, apply & sign contracts'),
('EMPLOYER', 'Employer', 'Post jobs, manage applicants, employees & contracts'),
('PROCUREMENT_OFFICER', 'Procurement Officer', 'Manage tenders, unseal bids, assign committees & award'),
('EVALUATION_COMMITTEE', 'Bid Evaluation Committee', 'Score unsealed bids & recommend winners'),
('SUPPLIER', 'Supplier', 'Submit encrypted sealed bids for goods, services & works');

-- 2. Job Categories
INSERT IGNORE INTO job_categories (name, description) VALUES
('Software & IT', 'Web, Java, Cloud, Database & Cybersecurity roles'),
('Civil & Engineering', 'Construction, Roads, Electrical & Mechanical'),
('Finance & Accounting', 'Banking, Auditing, Tax & ETB Payroll'),
('Procurement & Logistics', 'E-Bidding, Supply Chain & Fleet Operations'),
('Healthcare & Education', 'Clinical, University & Public Service roles');

-- NOTE: Spring Boot's DataInitializer automatically seeds full sample users (with
-- real BCrypt password hashes), jobs, employees, contracts, tenders, AES-256-GCM
-- encrypted sealed bids, evaluation criteria, committees, and awards on first boot!
-- This ensures all passwords and sealed bid ciphertexts are cryptographically valid.
