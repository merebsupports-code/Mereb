// =====================================================================
// AddisBridge — Simple & Easy Node.js + Express + SQLite Server
// Uses ONLY built-in Node modules (node:sqlite, node:crypto) + express/cors
// =====================================================================
const express = require('express');
const cors = require('cors');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// ---- 1. BASIC CONFIG ----
const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'addisbridge.db');
const SEAL_SECRET = crypto
  .createHash('sha256')
  .update(process.env.SEAL_SECRET || 'addisbridge-easy-seal-secret-2026')
  .digest(); // 32-byte key for AES-256-GCM

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- 2. DATABASE SETUP (Reads database.sql directly!) ----
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON;');
const schemaSql = fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf8');
db.exec(schemaSql);

// ---- 3. EASY HELPER FUNCTIONS ----
// Hash password with random salt (scrypt)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, keyHex] = String(stored).split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(derived, Buffer.from(keyHex, 'hex'));
}

// SHA-256 fingerprint for bid integrity
function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

// Encrypt a bid payload using AES-256-GCM so nobody can read prices early
function sealBid(dataObj) {
  const json = JSON.stringify(dataObj);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', SEAL_SECRET, iv);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    sealedData: `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`,
    bidHash: sha256(json),
  };
}

// Decrypt a sealed bid during formal tender opening
function unsealBid(sealedData, expectedHash) {
  const [ivHex, tagHex, encHex] = String(sealedData).split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', SEAL_SECRET, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const json = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
  return {
    data: JSON.parse(json),
    verified: sha256(json) === expectedHash,
  };
}

// Ethiopian Employment Income Tax (Proclamation 979/2016) + 7% Pension
function calculateTax(taxableMonthlyEtb) {
  const x = Number(taxableMonthlyEtb || 0);
  if (x <= 600) return 0;
  if (x <= 1650) return round2(x * 0.10 - 60);
  if (x <= 3200) return round2(x * 0.15 - 142.5);
  if (x <= 5250) return round2(x * 0.20 - 302.5);
  if (x <= 7800) return round2(x * 0.25 - 565);
  if (x <= 10900) return round2(x * 0.30 - 955);
  return round2(x * 0.35 - 1500);
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function makeCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function logAction(user, action, details = '') {
  db.prepare('INSERT INTO audit_logs (user_email, user_role, action, details) VALUES (?, ?, ?, ?)')
    .run(user?.email || 'guest', user?.role || 'PUBLIC', action, details);
}

function safeUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

// Safe CSV helper (prevents Excel formula injection)
function toCsv(headers, rows) {
  const esc = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
}

// ---- 4. AUTH MIDDLEWARE ----
function getTokenUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.* FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND u.active = 1
  `).get(token);
  return row ? { ...row, token } : null;
}

function requireAuth(req, res, next) {
  const user = getTokenUser(req);
  if (!user) return res.status(401).json({ error: 'Please sign in first.' });
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    const user = getTokenUser(req);
    if (!user) return res.status(401).json({ error: 'Please sign in first.' });
    if (!roles.includes(user.role)) {
      return res.status(403).json({ error: 'You do not have permission for this action.' });
    }
    req.user = user;
    next();
  };
}

// ---- 5. SEED SAMPLE ETHIOPIAN (ETB) DATA ON FIRST RUN ----
function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return;

  console.log('Seeding easy sample data (ETB)...');
  const pw = hashPassword('Password123!');
  const addUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, organization_name, organization_type, phone, region, tin_number, license_no, skills, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = addUser.run('Selamawit Tadesse', 'admin@addisbridge.et', pw, 'ADMIN', 'AddisBridge Authority', 'GOVERNMENT', '+251-11-550-0100', 'Addis Ababa', '0001122334', 'GOV-001', 'Administration, Audit', 1).lastInsertRowid;
  const seekerId = addUser.run('Abebe Kebede', 'abebe@gmail.com', pw, 'JOB_SEEKER', null, null, '+251-91-122-3344', 'Addis Ababa', null, null, 'HTML, CSS, JavaScript, SQL, Node.js', 1).lastInsertRowid;
  addUser.run('Hana Girma', 'hana@gmail.com', pw, 'JOB_SEEKER', null, null, '+251-92-233-4455', 'Sidama', null, null, 'Civil Engineering, AutoCAD, Project Management', 1);
  const empId = addUser.run('Lidya Tesfaye', 'hr@ethiosoft.et', pw, 'EMPLOYER', 'EthioSoft Technologies PLC', 'PRIVATE', '+251-11-662-4410', 'Addis Ababa', '0045891234', 'AA/2018/9921', null, 1).lastInsertRowid;
  const agencyId = addUser.run('Mekdes Alemu', 'talent@abyssinia.et', pw, 'AGENCY', 'Abyssinia Recruitment Agency', 'PRIVATE', '+251-11-557-8820', 'Addis Ababa', '0056712398', 'AA/2020/4418', null, 1).lastInsertRowid;
  const procId = addUser.run('Biruk Haile', 'procurement@aacra.gov.et', pw, 'PROCUREMENT', 'Addis Ababa Roads Office', 'GOVERNMENT', '+251-11-371-1450', 'Addis Ababa', '0000451200', 'GOV-AACRA-04', null, 1).lastInsertRowid;
  const sup1Id = addUser.run('Daniel Negash', 'bids@blueniletech.et', pw, 'SUPPLIER', 'Blue Nile Tech PLC', 'SUPPLIER', '+251-11-663-9012', 'Addis Ababa', '0067123456', 'AA/2017/3320', null, 1).lastInsertRowid;
  const sup2Id = addUser.run('Solomon Kassahun', 'bids@shebabuild.et', pw, 'SUPPLIER', 'Sheba Construction PLC', 'CONTRACTOR', '+251-11-442-5580', 'Addis Ababa', '0078912345', 'AA/2015/1190', null, 1).lastInsertRowid;
  addUser.run('Kiros Gebre', 'info@riftvalley.et', pw, 'SUPPLIER', 'Rift Valley Agri-Works PLC', 'CONTRACTOR', '+251-22-111-6644', 'Oromia', '0099123451', 'ORM/2025/8841', null, 0); // Pending verification!

  // Sample Jobs (ETB monthly)
  const addJob = db.prepare(`
    INSERT INTO jobs (ref_code, employer_id, title, organization_name, organization_type, category, job_type, region, salary_min, salary_max, vacancies, skills, description, requirements, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')
  `);
  const j1 = addJob.run('JOB-2026-1001', empId, 'Web Developer (HTML, CSS, JS, SQL)', 'EthioSoft Technologies PLC', 'PRIVATE', 'Software & IT', 'FULL_TIME', 'Addis Ababa', 45000, 75000, 2, 'HTML, CSS, JavaScript, SQL', 'Build modern responsive web apps and REST APIs using simple, clean code.', 'Bachelor degree in CS/SE and 2+ years experience.', '2027-02-15').lastInsertRowid;
  const j2 = addJob.run('JOB-2026-1002', empId, 'Database & SQL Administrator', 'EthioSoft Technologies PLC', 'PRIVATE', 'Software & IT', 'FULL_TIME', 'Addis Ababa', 50000, 80000, 1, 'SQL, SQLite, PostgreSQL, Backup', 'Design relational tables, optimize queries, and manage daily database backups.', 'Strong SQL knowledge and security mindset.', '2027-02-20').lastInsertRowid;
  const j3 = addJob.run('JOB-2026-1003', agencyId, 'Civil Project Engineer', 'Sheba Infrastructure Group', 'PRIVATE', 'Engineering', 'FULL_TIME', 'Sidama', 48000, 68000, 1, 'AutoCAD, Road Design, Costing', 'Supervise road construction and quality inspections across Hawassa.', 'BSc Civil Engineering and 4 years field work.', '2027-02-10').lastInsertRowid;
  const j4 = addJob.run('JOB-2026-1004', empId, 'Procurement & Tender Officer', 'EthioSoft Technologies PLC', 'PRIVATE', 'Procurement', 'FULL_TIME', 'Addis Ababa', 38000, 56000, 1, 'Procurement, E-Bidding, Excel', 'Prepare electronic tender documents, evaluate supplier bids, and manage contracts.', 'BA in Procurement or Management.', '2027-02-28').lastInsertRowid;
  const j5 = addJob.run('JOB-2026-1005', agencyId, 'Accountant & ETB Payroll Specialist', 'Awash Trading PLC', 'PRIVATE', 'Finance', 'FULL_TIME', 'Oromia', 32000, 46000, 2, 'Accounting, Payroll, Tax', 'Manage monthly ETB payroll, income tax, and pension reporting.', 'BA Accounting and Ethiopian tax knowledge.', '2027-03-01').lastInsertRowid;

  // Sample Applications
  const app1 = db.prepare(`INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(j1, seekerId, 'Abebe Kebede', 'abebe@gmail.com', 'I love writing clean HTML, CSS, JavaScript, and SQL web applications.', 60000, 'OFFERED').lastInsertRowid;
  db.prepare(`INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(j2, seekerId, 'Abebe Kebede', 'abebe@gmail.com', 'Experienced designing clean SQL schemas and backups.', 65000, 'SHORTLISTED');

  // Sample Offer & Active Contract + Leave + Payroll
  db.prepare(`INSERT INTO employment_contracts (contract_code, application_id, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed) VALUES ('EMP-2026-2001', ?, ?, ?, 'Web Developer', 62000, 6000, '2027-01-15', 'Includes medical insurance, transport allowance, and 7% pension.', 'OFFER_SENT', 0)`).run(app1, empId, seekerId);
  const activeC = db.prepare(`INSERT INTO employment_contracts (contract_code, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed) VALUES ('EMP-2026-1001', ?, ?, 'Junior Software Engineer', 48000, 4000, '2026-09-01', 'Standard full-time contract under Ethiopian Labor Proclamation.', 'ACTIVE', 1)`).run(empId, seekerId).lastInsertRowid;

  db.prepare(`INSERT INTO leave_requests (contract_id, employee_id, employer_id, leave_type, start_date, end_date, reason, status) VALUES (?, ?, ?, 'ANNUAL', '2027-01-20', '2027-01-23', 'Family trip to Bahir Dar', 'PENDING')`).run(activeC, seekerId, empId);

  const tax = calculateTax(48000 + 4000);
  const pen = round2(48000 * 0.07);
  db.prepare(`INSERT INTO payroll (contract_id, employee_id, employer_id, pay_month, gross_salary, allowance, income_tax, pension, net_pay, status) VALUES (?, ?, ?, '2026-11', 48000, 4000, ?, ?, ?, 'PAID')`).run(activeC, seekerId, empId, tax, pen, round2(48000 + 4000 - tax - pen));

  // Agency talent pool
  db.prepare(`INSERT INTO agency_candidates (agency_id, full_name, email, phone, specialty, expected_salary, status) VALUES (?, 'Eyerusalem Mengistu', 'eyeru@gmail.com', '+251-91-788-1122', 'Full-Stack Web Developer', 70000, 'AVAILABLE')`).run(agencyId);
  db.prepare(`INSERT INTO agency_candidates (agency_id, full_name, email, phone, specialty, expected_salary, status) VALUES (?, 'Nahom Zerihun', 'nahom@gmail.com', '+251-92-311-9988', 'Civil & Structural Engineer', 65000, 'AVAILABLE')`).run(agencyId);

  // Sample Tenders (3 stages: OPEN for bidding, CLOSED ready to unseal, AWARDED complete!)
  const addTender = db.prepare(`
    INSERT INTO tenders (ref_code, entity_id, title, entity_name, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline, is_sealed, status, awarded_amount, award_letter)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const t1 = addTender.run('TND-2026-101', procId, 'Supply of Office Computers & Network Switches', 'Addis Ababa Roads Office', 'GOODS', 'Addis Ababa', 18500000, 300000, 70, 30, 'Supply, installation, and 2-year warranty for 120 desktop computers, routers, and core switches.', '2027-02-20', 1, 'PUBLISHED', null, null).lastInsertRowid;
  const t2 = addTender.run('TND-2026-102', procId, 'Feeder Road Asphalt Construction (Bole 4.2 km)', 'Addis Ababa Roads Office', 'WORKS', 'Addis Ababa', 64200000, 900000, 65, 35, 'Asphalt road works, side drainage, and pedestrian walkways in Bole Sub-City.', '2026-12-20', 1, 'CLOSED', null, null).lastInsertRowid;
  const t3 = addTender.run('TND-2026-103', procId, 'Smart LED Street Lighting Supply & Install', 'Addis Ababa Roads Office', 'WORKS', 'Addis Ababa', 14000000, 200000, 70, 30, 'Supply and install 1,200 energy-saving LED street lights across main city corridors.', '2026-12-10', 0, 'AWARDED', 12850000, 'OFFICIAL LETTER OF ACCEPTANCE\nRef: AWD-2026-103\nTender: TND-2026-103\nAwarded To: Blue Nile Tech PLC\nAccepted Amount: ETB 12,850,000\nYour bid achieved the highest combined score (93.0%). Congratulations!').lastInsertRowid;

  // Sample Q&A
  db.prepare(`INSERT INTO tender_qa (tender_id, asked_by, question, answer) VALUES (?, 'Blue Nile Tech PLC', 'Does Lot 1 include UPS backup power units?', 'Yes, include one 650VA UPS unit per desktop workstation.')`).run(t1);

  // Sample Sealed Bids (encrypted!)
  const b1 = sealBid({ amount: 17450000, proposal: 'Brand-new workstations with 2-year local warranty.', deliveryDays: 45 });
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5001', ?, ?, 'Blue Nile Tech PLC', ?, ?, 0, 'SEALED')`).run(t1, sup1Id, b1.sealedData, b1.bidHash);

  // Closed tender ready to unseal right now!
  const b2 = sealBid({ amount: 61800000, proposal: 'Two automated paving crews, 180-day completion.', deliveryDays: 180 });
  const b3 = sealBid({ amount: 63500000, proposal: 'Full asphalt works with 18-month defects warranty.', deliveryDays: 200 });
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5002', ?, ?, 'Sheba Construction PLC', ?, ?, 0, 'SEALED')`).run(t2, sup2Id, b2.sealedData, b2.bidHash);
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5003', ?, ?, 'Blue Nile Tech PLC', ?, ?, 0, 'SEALED')`).run(t2, sup1Id, b3.sealedData, b3.bidHash);

  // Awarded tender example
  const b4 = sealBid({ amount: 12850000, proposal: 'IP66 LED luminaires with 5-year maintenance.', deliveryDays: 90 });
  const winBidId = db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, hash_verified, bid_amount, proposal, delivery_days, tech_score, fin_score, total_score, rank_no, status) VALUES ('BID-2026-5004', ?, ?, 'Blue Nile Tech PLC', ?, ?, 1, 1, 12850000, 'IP66 LED luminaires with 5-year maintenance.', 90, 90, 100, 93, 1, 'AWARDED')`).run(t3, sup1Id, b4.sealedData, b4.bidHash).lastInsertRowid;
  db.prepare('UPDATE tenders SET awarded_bid_id = ? WHERE id = ?').run(winBidId, t3);

  logAction({ email: 'admin@addisbridge.et', role: 'ADMIN' }, 'SYSTEM_READY', 'Seeded free SQLite database with ETB demo data');
  console.log('Seed complete! Demo password for all accounts: Password123!');
}

seedDemoData();

// =====================================================================
// 6. API ROUTES
// =====================================================================

// ---- PUBLIC STATS ----
app.get('/api/stats', (req, res) => {
  res.json({
    openJobs: db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE status='OPEN'").get().c,
    openTenders: db.prepare("SELECT COUNT(*) AS c FROM tenders WHERE status='PUBLISHED'").get().c,
    totalBids: db.prepare("SELECT COUNT(*) AS c FROM bids").get().c,
    verifiedOrgs: db.prepare("SELECT COUNT(*) AS c FROM users WHERE verified=1 AND role != 'JOB_SEEKER' AND role != 'ADMIN'").get().c,
    tenderVolume: db.prepare("SELECT COALESCE(SUM(budget), 0) AS s FROM tenders").get().s,
    totalUsers: db.prepare("SELECT COUNT(*) AS c FROM users").get().c,
    pendingOrgs: db.prepare("SELECT COUNT(*) AS c FROM users WHERE verified=0").get().c,
  });
});

// ---- AUTH ----
app.post('/api/register', (req, res) => {
  const { full_name, email, password, role, organization_name, organization_type, phone, region, tin_number, license_no, skills } = req.body;
  if (!full_name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Full name, email, and password (min 6 chars) are required.' });
  }
  const allowedRoles = ['JOB_SEEKER', 'EMPLOYER', 'AGENCY', 'PROCUREMENT', 'SUPPLIER'];
  const safeRole = allowedRoles.includes(role) ? role : 'JOB_SEEKER';
  const cleanEmail = email.trim().toLowerCase();

  if (db.prepare('SELECT id FROM users WHERE email=?').get(cleanEmail)) {
    return res.status(409).json({ error: 'Email is already registered.' });
  }
  const verified = safeRole === 'JOB_SEEKER' ? 1 : 0; // Organizations await Admin verification
  const id = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, organization_name, organization_type, phone, region, tin_number, license_no, skills, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(full_name.trim(), cleanEmail, hashPassword(password), safeRole, organization_name || null, organization_type || null, phone || null, region || 'Addis Ababa', tin_number || null, license_no || null, skills || null, verified).lastInsertRowid;

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, id);
  const user = safeUser(db.prepare('SELECT * FROM users WHERE id=?').get(id));
  logAction(user, 'USER_REGISTERED', `${user.full_name} (${user.role})`);
  res.json({ token, user });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').trim().toLowerCase());
  if (!user || !checkPassword(password || '', user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.active) return res.status(403).json({ error: 'Account is suspended.' });

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);
  logAction(user, 'LOGIN', 'User signed in');
  res.json({ token, user: safeUser(user) });
});

app.post('/api/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token=?').run(req.user.token);
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json(safeUser(req.user));
});

// ---- JOBS (CRUD + Search/Filter) ----
app.get('/api/jobs', (req, res) => {
  const { q = '', region = '', job_type = '', category = '', mine = '' } = req.query;
  const user = getTokenUser(req);
  let sql = 'SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS app_count FROM jobs j WHERE 1=1';
  const params = [];

  if (mine === '1' && user) {
    if (user.role !== 'ADMIN') { sql += ' AND j.employer_id = ?'; params.push(user.id); }
  } else {
    sql += " AND j.status = 'OPEN'";
  }
  if (q) { sql += " AND (LOWER(j.title) LIKE ? OR LOWER(j.organization_name) LIKE ? OR LOWER(COALESCE(j.skills,'')) LIKE ?)"; const l = `%${q.toLowerCase()}%`; params.push(l, l, l); }
  if (region) { sql += ' AND j.region = ?'; params.push(region); }
  if (job_type) { sql += ' AND j.job_type = ?'; params.push(job_type); }
  if (category) { sql += ' AND j.category = ?'; params.push(category); }
  sql += ' ORDER BY j.id DESC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/jobs', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { title, organization_name, category, job_type, region, salary_min, salary_max, vacancies, skills, description, requirements, deadline } = req.body;
  if (!title || !description || !deadline) return res.status(400).json({ error: 'Title, description, and deadline are required.' });
  const org = organization_name || req.user.organization_name || req.user.full_name;
  const id = db.prepare(`
    INSERT INTO jobs (ref_code, employer_id, title, organization_name, organization_type, category, job_type, region, salary_min, salary_max, vacancies, skills, description, requirements, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')
  `).run(makeCode('JOB'), req.user.id, title.trim(), org, req.user.organization_type || 'PRIVATE', category || 'General', job_type || 'FULL_TIME', region || 'Addis Ababa', Number(salary_min || 0), Number(salary_max || 0), Number(vacancies || 1), skills || '', description.trim(), requirements || '', deadline).lastInsertRowid;
  logAction(req.user, 'JOB_POSTED', title);
  res.json(db.prepare('SELECT * FROM jobs WHERE id=?').get(id));
});

app.put('/api/jobs/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (req.user.role !== 'ADMIN' && job.employer_id !== req.user.id) return res.status(403).json({ error: 'Not your job posting.' });
  const { title, category, job_type, region, salary_min, salary_max, deadline, status, description } = req.body;
  db.prepare('UPDATE jobs SET title=?, category=?, job_type=?, region=?, salary_min=?, salary_max=?, deadline=?, status=?, description=? WHERE id=?')
    .run(title || job.title, category || job.category, job_type || job.job_type, region || job.region, Number(salary_min ?? job.salary_min), Number(salary_max ?? job.salary_max), deadline || job.deadline, status || job.status, description || job.description, job.id);
  logAction(req.user, 'JOB_UPDATED', `Job #${job.id}`);
  res.json(db.prepare('SELECT * FROM jobs WHERE id=?').get(job.id));
});

app.delete('/api/jobs/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (req.user.role !== 'ADMIN' && job.employer_id !== req.user.id) return res.status(403).json({ error: 'Not your job posting.' });
  db.prepare('DELETE FROM jobs WHERE id=?').run(job.id);
  logAction(req.user, 'JOB_DELETED', job.title);
  res.json({ deleted: true });
});

// ---- APPLICATIONS ----
app.post('/api/applications', requireRole('JOB_SEEKER'), (req, res) => {
  const { job_id, cover_letter, expected_salary } = req.body;
  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(job_id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  const dup = db.prepare('SELECT id FROM applications WHERE job_id=? AND applicant_id=?').get(job_id, req.user.id);
  if (dup) return res.status(409).json({ error: 'You already applied to this job.' });
  const id = db.prepare(`
    INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status)
    VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED')
  `).run(job_id, req.user.id, req.user.full_name, req.user.email, cover_letter || '', Number(expected_salary || 0)).lastInsertRowid;
  logAction(req.user, 'JOB_APPLIED', job.title);
  res.json(db.prepare('SELECT * FROM applications WHERE id=?').get(id));
});

app.get('/api/applications', requireAuth, (req, res) => {
  if (req.user.role === 'JOB_SEEKER') {
    return res.json(db.prepare(`
      SELECT a.*, j.title AS job_title, j.organization_name, j.region
      FROM applications a JOIN jobs j ON j.id = a.job_id
      WHERE a.applicant_id = ? ORDER BY a.id DESC
    `).all(req.user.id));
  }
  if (req.user.role === 'ADMIN') {
    return res.json(db.prepare(`
      SELECT a.*, j.title AS job_title, j.organization_name
      FROM applications a JOIN jobs j ON j.id = a.job_id ORDER BY a.id DESC
    `).all());
  }
  return res.json(db.prepare(`
    SELECT a.*, j.title AS job_title, j.organization_name
    FROM applications a JOIN jobs j ON j.id = a.job_id
    WHERE j.employer_id = ? OR a.agency_id = ? ORDER BY a.id DESC
  `).all(req.user.id, req.user.id));
});

app.patch('/api/applications/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { status, interview_date } = req.body;
  db.prepare('UPDATE applications SET status=?, interview_date=COALESCE(?, interview_date) WHERE id=?')
    .run(status, interview_date || null, req.params.id);
  logAction(req.user, 'APPLICATION_UPDATED', `App #${req.params.id} -> ${status}`);
  res.json(db.prepare('SELECT * FROM applications WHERE id=?').get(req.params.id));
});

// ---- EMPLOYMENT CONTRACTS, OFFERS, LEAVE & ETB PAYROLL ----
app.post('/api/contracts', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { application_id, employee_id, position_title, monthly_salary, allowance, start_date, terms } = req.body;
  const id = db.prepare(`
    INSERT INTO employment_contracts (contract_code, application_id, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OFFER_SENT', 0)
  `).run(makeCode('EMP'), application_id || null, req.user.id, Number(employee_id), position_title, Number(monthly_salary), Number(allowance || 0), start_date, terms || 'Standard Ethiopian employment contract terms.').lastInsertRowid;
  if (application_id) db.prepare("UPDATE applications SET status='OFFERED' WHERE id=?").run(application_id);
  logAction(req.user, 'JOB_OFFER_SENT', `${position_title} (ETB ${monthly_salary})`);
  res.json(db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(id));
});

app.get('/api/contracts', requireAuth, (req, res) => {
  const base = `
    SELECT c.*, e.full_name AS employee_name, e.email AS employee_email, em.organization_name AS employer_name
    FROM employment_contracts c
    JOIN users e ON e.id = c.employee_id
    JOIN users em ON em.id = c.employer_id
  `;
  if (req.user.role === 'ADMIN') return res.json(db.prepare(base + ' ORDER BY c.id DESC').all());
  if (req.user.role === 'JOB_SEEKER') return res.json(db.prepare(base + ' WHERE c.employee_id=? ORDER BY c.id DESC').all(req.user.id));
  return res.json(db.prepare(base + ' WHERE c.employer_id=? ORDER BY c.id DESC').all(req.user.id));
});

app.post('/api/contracts/:id/respond', requireRole('JOB_SEEKER'), (req, res) => {
  const c = db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(req.params.id);
  if (!c || c.employee_id !== req.user.id) return res.status(403).json({ error: 'Not your contract.' });
  const accept = req.body.decision === 'ACCEPT';
  db.prepare('UPDATE employment_contracts SET status=?, employee_signed=? WHERE id=?')
    .run(accept ? 'ACTIVE' : 'DECLINED', accept ? 1 : 0, c.id);
  if (accept && c.application_id) db.prepare("UPDATE applications SET status='HIRED' WHERE id=?").run(c.application_id);
  logAction(req.user, accept ? 'CONTRACT_SIGNED' : 'OFFER_DECLINED', c.contract_code);
  res.json({ status: accept ? 'ACTIVE' : 'DECLINED' });
});

app.get('/api/leave', requireAuth, (req, res) => {
  const base = 'SELECT l.*, u.full_name AS employee_name, c.position_title FROM leave_requests l JOIN users u ON u.id=l.employee_id JOIN employment_contracts c ON c.id=l.contract_id';
  if (req.user.role === 'ADMIN') return res.json(db.prepare(base + ' ORDER BY l.id DESC').all());
  if (req.user.role === 'JOB_SEEKER') return res.json(db.prepare(base + ' WHERE l.employee_id=? ORDER BY l.id DESC').all(req.user.id));
  return res.json(db.prepare(base + ' WHERE l.employer_id=? ORDER BY l.id DESC').all(req.user.id));
});

app.post('/api/leave', requireRole('JOB_SEEKER'), (req, res) => {
  const { contract_id, leave_type, start_date, end_date, reason } = req.body;
  const c = db.prepare('SELECT * FROM employment_contracts WHERE id=? AND employee_id=?').get(contract_id, req.user.id);
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  const id = db.prepare('INSERT INTO leave_requests (contract_id, employee_id, employer_id, leave_type, start_date, end_date, reason) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(c.id, req.user.id, c.employer_id, leave_type, start_date, end_date, reason).lastInsertRowid;
  logAction(req.user, 'LEAVE_REQUESTED', `${leave_type} (${start_date} to ${end_date})`);
  res.json(db.prepare('SELECT * FROM leave_requests WHERE id=?').get(id));
});

app.patch('/api/leave/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  db.prepare('UPDATE leave_requests SET status=? WHERE id=?').run(req.body.status, req.params.id);
  logAction(req.user, 'LEAVE_DECIDED', `Leave #${req.params.id} -> ${req.body.status}`);
  res.json({ ok: true });
});

app.get('/api/payroll', requireAuth, (req, res) => {
  const base = 'SELECT p.*, u.full_name AS employee_name, c.position_title FROM payroll p JOIN users u ON u.id=p.employee_id JOIN employment_contracts c ON c.id=p.contract_id';
  if (req.user.role === 'ADMIN') return res.json(db.prepare(base + ' ORDER BY p.id DESC').all());
  if (req.user.role === 'JOB_SEEKER') return res.json(db.prepare(base + ' WHERE p.employee_id=? ORDER BY p.id DESC').all(req.user.id));
  return res.json(db.prepare(base + ' WHERE p.employer_id=? ORDER BY p.id DESC').all(req.user.id));
});

app.post('/api/payroll', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { contract_id, pay_month } = req.body;
  const c = db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(contract_id);
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  const tax = calculateTax(c.monthly_salary + c.allowance);
  const pension = round2(c.monthly_salary * 0.07);
  const net = round2(c.monthly_salary + c.allowance - tax - pension);
  const id = db.prepare(`
    INSERT INTO payroll (contract_id, employee_id, employer_id, pay_month, gross_salary, allowance, income_tax, pension, net_pay, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID')
  `).run(c.id, c.employee_id, c.employer_id, pay_month, c.monthly_salary, c.allowance, tax, pension, net).lastInsertRowid;
  logAction(req.user, 'PAYROLL_PAID', `${pay_month} Net ETB ${net}`);
  res.json(db.prepare('SELECT * FROM payroll WHERE id=?').get(id));
});

// ---- RECRUITMENT AGENCY TALENT POOL ----
app.get('/api/agency/candidates', requireRole('AGENCY', 'ADMIN'), (req, res) => {
  const rows = req.user.role === 'ADMIN'
    ? db.prepare('SELECT * FROM agency_candidates ORDER BY id DESC').all()
    : db.prepare('SELECT * FROM agency_candidates WHERE agency_id=? ORDER BY id DESC').all(req.user.id);
  res.json(rows);
});

app.post('/api/agency/candidates', requireRole('AGENCY', 'ADMIN'), (req, res) => {
  const { full_name, email, phone, specialty, expected_salary } = req.body;
  const id = db.prepare('INSERT INTO agency_candidates (agency_id, full_name, email, phone, specialty, expected_salary) VALUES (?, ?, ?, ?, ?, ?)')
    .run(req.user.id, full_name, email, phone || '', specialty || '', Number(expected_salary || 0)).lastInsertRowid;
  res.json(db.prepare('SELECT * FROM agency_candidates WHERE id=?').get(id));
});

app.post('/api/agency/refer', requireRole('AGENCY', 'ADMIN'), (req, res) => {
  const { candidate_id, job_id } = req.body;
  const cand = db.prepare('SELECT * FROM agency_candidates WHERE id=?').get(candidate_id);
  if (!cand) return res.status(404).json({ error: 'Candidate not found.' });
  db.prepare(`INSERT INTO applications (job_id, agency_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED')`)
    .run(job_id, req.user.id, cand.full_name, cand.email, `Referred by ${req.user.organization_name || req.user.full_name}`, cand.expected_salary);
  db.prepare("UPDATE agency_candidates SET status='REFERRED' WHERE id=?").run(cand.id);
  logAction(req.user, 'AGENCY_REFERRAL', `${cand.full_name} -> Job #${job_id}`);
  res.json({ ok: true });
});

app.delete('/api/agency/candidates/:id', requireRole('AGENCY', 'ADMIN'), (req, res) => {
  db.prepare('DELETE FROM agency_candidates WHERE id=?').run(req.params.id);
  res.json({ deleted: true });
});

// ---- TENDERS & E-BIDDING ----
app.get('/api/tenders', (req, res) => {
  const { q = '', status = '', type = '', mine = '' } = req.query;
  const user = getTokenUser(req);
  let sql = 'SELECT t.*, (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id) AS bid_count FROM tenders t WHERE 1=1';
  const params = [];
  if (mine === '1' && user && user.role !== 'ADMIN') { sql += ' AND t.entity_id=?'; params.push(user.id); }
  if (q) { sql += ' AND (LOWER(t.title) LIKE ? OR LOWER(t.ref_code) LIKE ? OR LOWER(t.entity_name) LIKE ?)'; const l = `%${q.toLowerCase()}%`; params.push(l, l, l); }
  if (status) { sql += ' AND t.status=?'; params.push(status); }
  if (type) { sql += ' AND t.procurement_type=?'; params.push(type); }
  sql += ' ORDER BY t.id DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/tenders/:id', (req, res) => {
  const t = db.prepare('SELECT t.*, (SELECT COUNT(*) FROM bids b WHERE b.tender_id=t.id) AS bid_count FROM tenders t WHERE t.id=?').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Tender not found.' });
  const qa = db.prepare('SELECT * FROM tender_qa WHERE tender_id=? ORDER BY id DESC').all(t.id);
  res.json({ ...t, qa });
});

app.post('/api/tenders', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const { title, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline } = req.body;
  const tw = Number(tech_weight ?? 70), fw = Number(fin_weight ?? 30);
  if (tw + fw !== 100) return res.status(400).json({ error: 'Technical + Financial weight must equal 100%.' });
  const id = db.prepare(`
    INSERT INTO tenders (ref_code, entity_id, title, entity_name, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline, is_sealed, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'PUBLISHED')
  `).run(makeCode('TND'), req.user.id, title.trim(), req.user.organization_name || req.user.full_name, procurement_type || 'GOODS', region || 'Addis Ababa', Number(budget), Number(bid_security || 0), tw, fw, description.trim(), deadline).lastInsertRowid;
  logAction(req.user, 'TENDER_PUBLISHED', title);
  res.json(db.prepare('SELECT * FROM tenders WHERE id=?').get(id));
});

app.delete('/api/tenders/:id', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const t = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Tender not found.' });
  if (req.user.role !== 'ADMIN' && t.entity_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });
  db.prepare('DELETE FROM tenders WHERE id=?').run(t.id);
  res.json({ deleted: true });
});

app.post('/api/tenders/:id/qa', requireAuth, (req, res) => {
  const { question } = req.body;
  if (!question || question.trim().length < 5) return res.status(400).json({ error: 'Enter a valid question.' });
  db.prepare('INSERT INTO tender_qa (tender_id, asked_by, question) VALUES (?, ?, ?)')
    .run(req.params.id, req.user.organization_name || req.user.full_name, question.trim());
  res.json({ ok: true });
});

app.post('/api/tenders/:id/qa/:qaId/answer', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  db.prepare('UPDATE tender_qa SET answer=? WHERE id=? AND tender_id=?').run(req.body.answer, req.params.qaId, req.params.id);
  res.json({ ok: true });
});

// ---- SEALED BIDS ----
app.post('/api/bids', requireRole('SUPPLIER', 'ADMIN'), (req, res) => {
  const { tender_id, amount, proposal, delivery_days } = req.body;
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(tender_id);
  if (!tender || tender.status !== 'PUBLISHED' || !tender.is_sealed) {
    return res.status(400).json({ error: 'This tender is not open for bidding.' });
  }
  if (!amount || Number(amount) <= 0 || !proposal) {
    return res.status(400).json({ error: 'Bid amount (ETB) and technical proposal are required.' });
  }
  const sealed = sealBid({ amount: Number(amount), proposal: proposal.trim(), deliveryDays: Number(delivery_days || 60) });
  const existing = db.prepare('SELECT * FROM bids WHERE tender_id=? AND supplier_id=?').get(tender_id, req.user.id);

  if (existing) {
    db.prepare('UPDATE bids SET sealed_data=?, bid_hash=?, created_at=CURRENT_TIMESTAMP WHERE id=?')
      .run(sealed.sealedData, sealed.bidHash, existing.id);
    logAction(req.user, 'BID_REVISED', existing.receipt_code);
    return res.json({ receipt_code: existing.receipt_code, bid_hash: sealed.bidHash, status: 'SEALED' });
  }
  const receipt = makeCode('BID');
  db.prepare(`
    INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status)
    VALUES (?, ?, ?, ?, ?, ?, 0, 'SEALED')
  `).run(receipt, tender_id, req.user.id, req.user.organization_name || req.user.full_name, sealed.sealedData, sealed.bidHash);
  logAction(req.user, 'SEALED_BID_SUBMITTED', `${receipt} for ${tender.ref_code}`);
  res.json({ receipt_code: receipt, bid_hash: sealed.bidHash, status: 'SEALED' });
});

app.get('/api/bids/mine', requireRole('SUPPLIER', 'ADMIN'), (req, res) => {
  res.json(db.prepare(`
    SELECT b.id, b.receipt_code, b.tender_id, b.bid_hash, b.is_opened, b.hash_verified, b.bid_amount, b.delivery_days,
           b.tech_score, b.fin_score, b.total_score, b.rank_no, b.status, b.created_at,
           t.ref_code AS tender_ref, t.title AS tender_title, t.entity_name, t.status AS tender_status, t.award_letter
    FROM bids b JOIN tenders t ON t.id = b.tender_id
    WHERE b.supplier_id = ? ORDER BY b.id DESC
  `).all(req.user.id));
});

// Get bids for a tender — NEVER exposes bid_amount or proposal while tender is sealed!
app.get('/api/tenders/:id/bids', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!tender) return res.status(404).json({ error: 'Tender not found.' });
  const rows = tender.is_sealed
    ? db.prepare('SELECT id, receipt_code, supplier_name, bid_hash, is_opened, status, created_at FROM bids WHERE tender_id=? ORDER BY id ASC').all(tender.id)
    : db.prepare('SELECT id, receipt_code, supplier_name, bid_hash, is_opened, hash_verified, bid_amount, proposal, delivery_days, tech_score, fin_score, total_score, rank_no, status, created_at FROM bids WHERE tender_id=? ORDER BY COALESCE(rank_no,99), id ASC').all(tender.id);
  res.json({ tender, bids: rows });
});

// Open (unseal) all bids for a tender & verify SHA-256 hashes!
app.post('/api/tenders/:id/open', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!tender || !tender.is_sealed) return res.status(400).json({ error: 'Tender already opened.' });
  const bids = db.prepare('SELECT * FROM bids WHERE tender_id=?').all(tender.id);
  let verifiedCount = 0;

  for (const b of bids) {
    const result = unsealBid(b.sealed_data, b.bid_hash);
    if (result.verified) verifiedCount++;
    db.prepare(`
      UPDATE bids SET is_opened=1, hash_verified=?, bid_amount=?, proposal=?, delivery_days=?, status='OPENED' WHERE id=?
    `).run(result.verified ? 1 : 0, result.data.amount, result.data.proposal, result.data.deliveryDays, b.id);
  }
  db.prepare("UPDATE tenders SET is_sealed=0, status='OPENED' WHERE id=?").run(tender.id);
  logAction(req.user, 'TENDER_UNSEALED', `${tender.ref_code} (${verifiedCount}/${bids.length} SHA-256 verified)`);
  res.json({ opened: bids.length, verified: verifiedCount });
});

// Score a bid & auto-recalculate combined score + rank!
app.post('/api/bids/:id/score', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const bid = db.prepare('SELECT * FROM bids WHERE id=?').get(req.params.id);
  if (!bid || !bid.is_opened) return res.status(400).json({ error: 'Unseal bids before scoring.' });
  const techScore = Math.max(0, Math.min(100, Number(req.body.tech_score)));
  db.prepare("UPDATE bids SET tech_score=?, status='EVALUATED' WHERE id=?").run(techScore, bid.id);

  // Recalculate financial score (lowest bid = 100%) and ranking for all bids in this tender
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(bid.tender_id);
  const all = db.prepare('SELECT * FROM bids WHERE tender_id=? AND bid_amount > 0').all(tender.id);
  const lowestPrice = Math.min(...all.map(x => x.bid_amount));
  const scored = all.map(x => {
    const finScore = round2((lowestPrice / x.bid_amount) * 100);
    const tScore = Number(x.tech_score || 0);
    const total = round2((tScore * tender.tech_weight / 100) + (finScore * tender.fin_weight / 100));
    return { id: x.id, finScore, total };
  }).sort((a, b) => b.total - a.total);

  scored.forEach((s, idx) => {
    db.prepare('UPDATE bids SET fin_score=?, total_score=?, rank_no=? WHERE id=?').run(s.finScore, s.total, idx + 1, s.id);
  });
  logAction(req.user, 'BID_SCORED', `Bid ${bid.receipt_code}: Tech=${techScore}`);
  res.json({ ok: true });
});

// Award winning bid & generate official Letter of Acceptance
app.post('/api/tenders/:id/award', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  const winBid = db.prepare('SELECT * FROM bids WHERE id=? AND tender_id=?').get(req.body.bid_id, req.params.id);
  if (!tender || !winBid || !winBid.is_opened) return res.status(400).json({ error: 'Invalid bid selected.' });

  const letter = `OFFICIAL LETTER OF BID ACCEPTANCE & AWARD\nRef: AWD-${tender.ref_code}\nTender: ${tender.ref_code} — ${tender.title}\nProcuring Entity: ${tender.entity_name}\nAwarded To: ${winBid.supplier_name}\nAccepted Bid Amount: ETB ${Number(winBid.bid_amount).toLocaleString()}\n\nCongratulations! Following evaluation (Total Score: ${winBid.total_score || 'N/A'}%), your bid has been formally accepted. Please proceed with performance bond submission and contract signing.`;
  db.prepare("UPDATE bids SET status='AWARDED' WHERE id=?").run(winBid.id);
  db.prepare("UPDATE bids SET status='NOT_SELECTED' WHERE tender_id=? AND id != ?").run(tender.id, winBid.id);
  db.prepare("UPDATE tenders SET status='AWARDED', awarded_bid_id=?, awarded_amount=?, award_letter=? WHERE id=?").run(winBid.id, winBid.bid_amount, letter, tender.id);
  logAction(req.user, 'TENDER_AWARDED', `${tender.ref_code} -> ${winBid.supplier_name} (ETB ${winBid.bid_amount})`);
  res.json({ letter });
});

// ---- ADMIN ----
app.get('/api/admin/users', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare('SELECT id, full_name, email, role, organization_name, organization_type, region, tin_number, license_no, verified, active, created_at FROM users ORDER BY id DESC').all());
});

app.patch('/api/admin/users/:id', requireRole('ADMIN'), (req, res) => {
  if (req.body.verified !== undefined) db.prepare('UPDATE users SET verified=? WHERE id=?').run(req.body.verified ? 1 : 0, req.params.id);
  if (req.body.active !== undefined) db.prepare('UPDATE users SET active=? WHERE id=?').run(req.body.active ? 1 : 0, req.params.id);
  logAction(req.user, 'ADMIN_USER_UPDATE', `User #${req.params.id}`);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireRole('ADMIN'), (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot delete your own admin account.' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ deleted: true });
});

app.get('/api/admin/audit', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all());
});

// ---- SIMPLE CSV REPORT EXPORTS ----
app.get('/api/export/:type', requireAuth, (req, res) => {
  const type = req.params.type;
  let csv = '';
  if (type === 'jobs') {
    const rows = db.prepare('SELECT ref_code, title, organization_name, region, job_type, salary_min, salary_max, deadline, status FROM jobs ORDER BY id DESC').all();
    csv = toCsv(['Ref', 'Title', 'Organization', 'Region', 'Type', 'Min ETB', 'Max ETB', 'Deadline', 'Status'], rows.map(r => Object.values(r)));
  } else if (type === 'tenders') {
    const rows = db.prepare('SELECT ref_code, title, entity_name, procurement_type, budget, awarded_amount, deadline, status FROM tenders ORDER BY id DESC').all();
    csv = toCsv(['Ref', 'Title', 'Entity', 'Type', 'Budget ETB', 'Awarded ETB', 'Deadline', 'Status'], rows.map(r => Object.values(r)));
  } else if (type === 'payroll') {
    const rows = db.prepare('SELECT p.pay_month, u.full_name, p.gross_salary, p.allowance, p.income_tax, p.pension, p.net_pay, p.status FROM payroll p JOIN users u ON u.id=p.employee_id ORDER BY p.id DESC').all();
    csv = toCsv(['Month', 'Employee', 'Gross ETB', 'Allowance ETB', 'Tax ETB', 'Pension ETB', 'Net Pay ETB', 'Status'], rows.map(r => Object.values(r)));
  } else if (type === 'audit' && req.user.role === 'ADMIN') {
    const rows = db.prepare('SELECT id, user_email, user_role, action, details, created_at FROM audit_logs ORDER BY id DESC').all();
    csv = toCsv(['ID', 'Email', 'Role', 'Action', 'Details', 'Time'], rows.map(r => Object.values(r)));
  } else {
    return res.status(400).json({ error: 'Unknown export type.' });
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="addisbridge-${type}.csv"`);
  res.send(csv);
});

// ---- START SERVER ----
app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(` AddisBridge running at http://localhost:${PORT}`);
  console.log(` Database: ${DB_FILE} (Free SQLite)`);
  console.log(`========================================\n`);
});
