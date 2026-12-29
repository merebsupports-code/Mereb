// =====================================================================
// AddisBridge — Easy Node.js + Express + SQLite Server + Real PDFs
// Uses built-in node:sqlite & node:crypto + express, cors, pdfkit
// =====================================================================
const express = require('express');
const cors = require('cors');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');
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

// ---- 2. DATABASE SETUP (Reads database.sql directly + safe auto-migrations) ----
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf8'));

function ensureColumn(table, col, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def};`);
}
ensureColumn('users', 'bio', 'TEXT');
ensureColumn('sessions', 'device_info', 'TEXT');
ensureColumn('applications', 'interview_notes', 'TEXT');

// ---- 3. EASY HELPER FUNCTIONS ----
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

function sha256(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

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

function unsealBid(sealedData, expectedHash) {
  const [ivHex, tagHex, encHex] = String(sealedData).split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', SEAL_SECRET, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const json = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
  return { data: JSON.parse(json), verified: sha256(json) === expectedHash };
}

// Ethiopian Employment Income Tax (Proclamation 979/2016)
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

function round2(n) { return Math.round(Number(n) * 100) / 100; }
function fmtEtb(n) { return 'ETB ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function makeCode(prefix) { return `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`; }

function logAction(user, action, details = '') {
  db.prepare('INSERT INTO audit_logs (user_email, user_role, action, details) VALUES (?, ?, ?, ?)')
    .run(user?.email || 'guest', user?.role || 'PUBLIC', action, details);
}

function notify(userId, title, message) {
  if (!userId) return;
  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(userId, title, message);
}

function safeUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

function toCsv(headers, rows) {
  const esc = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
}

// Easy PDF helper (streams a clean, branded PDF straight to the browser!)
function startPdf(res, filename, title, subtitle = '') {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  doc.pipe(res);

  // Header bar
  doc.rect(0, 0, doc.page.width, 76).fill('#0f172a');
  doc.fillColor('#2dd4bf').font('Helvetica-Bold').fontSize(20).text('AddisBridge', 45, 22);
  doc.fillColor('#ffffff').font('Helvetica').fontSize(10).text('Online Job Recruitment, Employment & E-Bidding Platform (ETB)', 45, 47);
  doc.fillColor('#cbd5e1').fontSize(9).text(`Generated: ${new Date().toLocaleString()}`, 350, 47, { align: 'right', width: 200 });

  doc.moveDown(3);
  doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(16).text(title, 45, 96);
  if (subtitle) doc.fillColor('#64748b').font('Helvetica').fontSize(10).text(subtitle, 45, 118);
  doc.moveTo(45, 136).lineTo(doc.page.width - 45, 136).strokeColor('#e2e8f0').lineWidth(1).stroke();
  doc.y = 150;
  return doc;
}

function drawPdfTable(doc, headers, rows, colWidths) {
  const startX = 45;
  const rowH = 22;
  let y = doc.y;

  const drawHeader = () => {
    doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), rowH).fill('#f1f5f9');
    let x = startX;
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8.5);
    headers.forEach((h, i) => {
      doc.text(h, x + 4, y + 6, { width: colWidths[i] - 8, ellipsis: true });
      x += colWidths[i];
    });
    y += rowH;
  };

  drawHeader();
  doc.font('Helvetica').fontSize(8.2);
  rows.forEach((row, rIdx) => {
    if (y > doc.page.height - 65) {
      doc.addPage();
      y = 45;
      drawHeader();
      doc.font('Helvetica').fontSize(8.2);
    }
    if (rIdx % 2 === 1) {
      doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), rowH).fill('#f8fafc');
    }
    let x = startX;
    doc.fillColor('#1e293b');
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '—'), x + 4, y + 6, { width: colWidths[i] - 8, ellipsis: true });
      x += colWidths[i];
    });
    doc.moveTo(startX, y + rowH).lineTo(startX + colWidths.reduce((a, b) => a + b, 0), y + rowH).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    y += rowH;
  });
  doc.y = y + 12;
}

// ---- 4. AUTH MIDDLEWARE ----
function getTokenUser(req) {
  const auth = req.headers.authorization || '';
  let token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token && req.query.token && req.path.startsWith('/api/pdf/')) token = String(req.query.token);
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
    if (!roles.includes(user.role)) return res.status(403).json({ error: 'You do not have permission for this action.' });
    req.user = user;
    next();
  };
}

// ---- 5. SEED SAMPLE DATA ON FIRST RUN ----
function seedDemoData() {
  if (db.prepare('SELECT COUNT(*) AS c FROM users').get().c > 0) return;

  console.log('Seeding AddisBridge sample data (ETB)...');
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
  addUser.run('Kiros Gebre', 'info@riftvalley.et', pw, 'SUPPLIER', 'Rift Valley Agri-Works PLC', 'CONTRACTOR', '+251-22-111-6644', 'Oromia', '0099123451', 'ORM/2025/8841', null, 0);

  const addJob = db.prepare(`
    INSERT INTO jobs (ref_code, employer_id, title, organization_name, organization_type, category, job_type, region, salary_min, salary_max, vacancies, skills, description, requirements, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')
  `);
  const j1 = addJob.run('JOB-2026-1001', empId, 'Web Developer (HTML, CSS, JS, SQL)', 'EthioSoft Technologies PLC', 'PRIVATE', 'Software & IT', 'FULL_TIME', 'Addis Ababa', 45000, 75000, 2, 'HTML, CSS, JavaScript, SQL', 'Build modern responsive web apps and REST APIs using simple, clean code.', 'Bachelor degree in CS/SE and 2+ years experience.', '2027-02-15').lastInsertRowid;
  const j2 = addJob.run('JOB-2026-1002', empId, 'Database & SQL Administrator', 'EthioSoft Technologies PLC', 'PRIVATE', 'Software & IT', 'FULL_TIME', 'Addis Ababa', 50000, 80000, 1, 'SQL, SQLite, PostgreSQL, Backup', 'Design relational tables, optimize queries, and manage daily database backups.', 'Strong SQL knowledge and security mindset.', '2027-02-20').lastInsertRowid;
  addJob.run('JOB-2026-1003', agencyId, 'Civil Project Engineer', 'Sheba Infrastructure Group', 'PRIVATE', 'Engineering', 'FULL_TIME', 'Sidama', 48000, 68000, 1, 'AutoCAD, Road Design, Costing', 'Supervise road construction and quality inspections across Hawassa.', 'BSc Civil Engineering and 4 years field work.', '2027-02-10');
  addJob.run('JOB-2026-1004', empId, 'Procurement & Tender Officer', 'EthioSoft Technologies PLC', 'PRIVATE', 'Procurement', 'FULL_TIME', 'Addis Ababa', 38000, 56000, 1, 'Procurement, E-Bidding, Excel', 'Prepare electronic tender documents, evaluate supplier bids, and manage contracts.', 'BA in Procurement or Management.', '2027-02-28');
  addJob.run('JOB-2026-1005', agencyId, 'Accountant & ETB Payroll Specialist', 'Awash Trading PLC', 'PRIVATE', 'Finance', 'FULL_TIME', 'Oromia', 32000, 46000, 2, 'Accounting, Payroll, Tax', 'Manage monthly ETB payroll, income tax, and pension reporting.', 'BA Accounting and Ethiopian tax knowledge.', '2027-03-01');

  const app1 = db.prepare(`INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(j1, seekerId, 'Abebe Kebede', 'abebe@gmail.com', 'I build clean HTML, CSS, JavaScript, and SQL web applications.', 60000, 'OFFERED').lastInsertRowid;
  db.prepare(`INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(j2, seekerId, 'Abebe Kebede', 'abebe@gmail.com', 'Experienced designing clean SQL schemas and backups.', 65000, 'SHORTLISTED');

  db.prepare(`INSERT INTO employment_contracts (contract_code, application_id, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed) VALUES ('EMP-2026-2001', ?, ?, ?, 'Web Developer', 62000, 6000, '2027-01-15', 'Includes medical insurance, transport allowance, and 7% pension.', 'OFFER_SENT', 0)`).run(app1, empId, seekerId);
  const activeC = db.prepare(`INSERT INTO employment_contracts (contract_code, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed) VALUES ('EMP-2026-1001', ?, ?, 'Junior Software Engineer', 48000, 4000, '2026-09-01', 'Standard full-time contract under Ethiopian Labor Proclamation.', 'ACTIVE', 1)`).run(empId, seekerId).lastInsertRowid;

  db.prepare(`INSERT INTO leave_requests (contract_id, employee_id, employer_id, leave_type, start_date, end_date, reason, status) VALUES (?, ?, ?, 'ANNUAL', '2027-01-20', '2027-01-23', 'Family trip to Bahir Dar', 'PENDING')`).run(activeC, seekerId, empId);
  db.prepare(`INSERT INTO attendance (contract_id, employee_id, employer_id, work_date, status, notes) VALUES (?, ?, ?, '2026-12-28', 'PRESENT', 'On time')`).run(activeC, seekerId, empId);
  db.prepare(`INSERT INTO attendance (contract_id, employee_id, employer_id, work_date, status, notes) VALUES (?, ?, ?, '2026-12-29', 'REMOTE', 'Sprint deliverables completed')`).run(activeC, seekerId, empId);

  const tax = calculateTax(48000 + 4000);
  const pen = round2(48000 * 0.07);
  db.prepare(`INSERT INTO payroll (contract_id, employee_id, employer_id, pay_month, gross_salary, allowance, income_tax, pension, net_pay, status) VALUES (?, ?, ?, '2026-11', 48000, 4000, ?, ?, ?, 'PAID')`).run(activeC, seekerId, empId, tax, pen, round2(48000 + 4000 - tax - pen));

  db.prepare(`INSERT INTO agency_candidates (agency_id, full_name, email, phone, specialty, expected_salary, status) VALUES (?, 'Eyerusalem Mengistu', 'eyeru@gmail.com', '+251-91-788-1122', 'Full-Stack Web Developer', 70000, 'AVAILABLE')`).run(agencyId);
  db.prepare(`INSERT INTO agency_candidates (agency_id, full_name, email, phone, specialty, expected_salary, status) VALUES (?, 'Nahom Zerihun', 'nahom@gmail.com', '+251-92-311-9988', 'Civil & Structural Engineer', 65000, 'AVAILABLE')`).run(agencyId);

  const addTender = db.prepare(`
    INSERT INTO tenders (ref_code, entity_id, title, entity_name, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline, is_sealed, status, awarded_amount, award_letter)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const t1 = addTender.run('TND-2026-101', procId, 'Supply of Office Computers & Network Switches', 'Addis Ababa Roads Office', 'GOODS', 'Addis Ababa', 18500000, 300000, 70, 30, 'Supply, installation, and 2-year warranty for 120 desktop computers, routers, and core switches.', '2027-02-20', 1, 'PUBLISHED', null, null).lastInsertRowid;
  const t2 = addTender.run('TND-2026-102', procId, 'Feeder Road Asphalt Construction (Bole 4.2 km)', 'Addis Ababa Roads Office', 'WORKS', 'Addis Ababa', 64200000, 900000, 65, 35, 'Asphalt road works, side drainage, and pedestrian walkways in Bole Sub-City.', '2026-12-20', 1, 'CLOSED', null, null).lastInsertRowid;
  const t3 = addTender.run('TND-2026-103', procId, 'Smart LED Street Lighting Supply & Install', 'Addis Ababa Roads Office', 'WORKS', 'Addis Ababa', 14000000, 200000, 70, 30, 'Supply and install 1,200 energy-saving LED street lights across main city corridors.', '2026-12-10', 0, 'AWARDED', 12850000, 'OFFICIAL LETTER OF ACCEPTANCE\nRef: AWD-2026-103\nTender: TND-2026-103\nAwarded To: Blue Nile Tech PLC\nAccepted Amount: ETB 12,850,000\nYour bid achieved the highest combined score (93.0%). Congratulations!').lastInsertRowid;

  db.prepare(`INSERT INTO tender_qa (tender_id, asked_by, question, answer) VALUES (?, 'Blue Nile Tech PLC', 'Does Lot 1 include UPS backup power units?', 'Yes, include one 650VA UPS unit per desktop workstation.')`).run(t1);

  const b1 = sealBid({ amount: 17450000, proposal: 'Brand-new workstations with 2-year local warranty.', deliveryDays: 45 });
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5001', ?, ?, 'Blue Nile Tech PLC', ?, ?, 0, 'SEALED')`).run(t1, sup1Id, b1.sealedData, b1.bidHash);
  const b2 = sealBid({ amount: 61800000, proposal: 'Two automated paving crews, 180-day completion.', deliveryDays: 180 });
  const b3 = sealBid({ amount: 63500000, proposal: 'Full asphalt works with 18-month defects warranty.', deliveryDays: 200 });
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5002', ?, ?, 'Sheba Construction PLC', ?, ?, 0, 'SEALED')`).run(t2, sup2Id, b2.sealedData, b2.bidHash);
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES ('BID-2026-5003', ?, ?, 'Blue Nile Tech PLC', ?, ?, 0, 'SEALED')`).run(t2, sup1Id, b3.sealedData, b3.bidHash);
  const b4 = sealBid({ amount: 12850000, proposal: 'IP66 LED luminaires with 5-year maintenance.', deliveryDays: 90 });
  const winBidId = db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, hash_verified, bid_amount, proposal, delivery_days, tech_score, fin_score, total_score, rank_no, status) VALUES ('BID-2026-5004', ?, ?, 'Blue Nile Tech PLC', ?, ?, 1, 1, 12850000, 'IP66 LED luminaires with 5-year maintenance.', 90, 90, 100, 93, 1, 'AWARDED')`).run(t3, sup1Id, b4.sealedData, b4.bidHash).lastInsertRowid;
  db.prepare('UPDATE tenders SET awarded_bid_id = ? WHERE id = ?').run(winBidId, t3);

  notify(seekerId, 'Job Offer Received', 'EthioSoft Technologies PLC sent you a formal offer for Web Developer (ETB 62,000/mo).');
  notify(procId, 'Tender Ready to Unseal', 'TND-2026-102 is closed with 2 sealed bids waiting to be opened.');
  notify(adminId, 'Organization Pending Approval', 'Rift Valley Agri-Works PLC is awaiting verification in Users & Verifications.');

  logAction({ email: 'admin@addisbridge.et', role: 'ADMIN' }, 'SYSTEM_READY', 'Seeded SQLite database with ETB data');
  console.log('Seed complete!');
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
    totalBids: db.prepare("SELECT COUNT(*) AS c FROM bids WHERE status != 'WITHDRAWN'").get().c,
    verifiedOrgs: db.prepare("SELECT COUNT(*) AS c FROM users WHERE verified=1 AND role NOT IN ('JOB_SEEKER','ADMIN')").get().c,
    tenderVolume: db.prepare("SELECT COALESCE(SUM(budget), 0) AS s FROM tenders").get().s,
    totalUsers: db.prepare("SELECT COUNT(*) AS c FROM users").get().c,
    pendingOrgs: db.prepare("SELECT COUNT(*) AS c FROM users WHERE verified=0").get().c,
  });
});

// Personal role stats for Dashboard KPI strip
app.get('/api/my-stats', requireAuth, (req, res) => {
  const u = req.user;
  if (u.role === 'ADMIN') {
    return res.json([
      { label: 'Total Users', value: db.prepare('SELECT COUNT(*) AS c FROM users').get().c },
      { label: 'Pending Approvals', value: db.prepare('SELECT COUNT(*) AS c FROM users WHERE verified=0').get().c },
      { label: 'Open Jobs', value: db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE status='OPEN'").get().c },
      { label: 'Total Tenders', value: db.prepare('SELECT COUNT(*) AS c FROM tenders').get().c },
    ]);
  }
  if (u.role === 'JOB_SEEKER') {
    return res.json([
      { label: 'Applications', value: db.prepare('SELECT COUNT(*) AS c FROM applications WHERE applicant_id=?').get(u.id).c },
      { label: 'Offers / Contracts', value: db.prepare('SELECT COUNT(*) AS c FROM employment_contracts WHERE employee_id=?').get(u.id).c },
      { label: 'Saved Items', value: db.prepare('SELECT COUNT(*) AS c FROM saved_items WHERE user_id=?').get(u.id).c },
      { label: 'Unread Alerts', value: db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0').get(u.id).c },
    ]);
  }
  if (u.role === 'EMPLOYER' || u.role === 'AGENCY') {
    return res.json([
      { label: 'My Jobs', value: db.prepare('SELECT COUNT(*) AS c FROM jobs WHERE employer_id=?').get(u.id).c },
      { label: 'Applicants', value: db.prepare('SELECT COUNT(*) AS c FROM applications a JOIN jobs j ON j.id=a.job_id WHERE j.employer_id=? OR a.agency_id=?').get(u.id, u.id).c },
      { label: 'Active Staff', value: db.prepare("SELECT COUNT(*) AS c FROM employment_contracts WHERE employer_id=? AND status='ACTIVE'").get(u.id).c },
      { label: 'Pending Leave', value: db.prepare("SELECT COUNT(*) AS c FROM leave_requests WHERE employer_id=? AND status='PENDING'").get(u.id).c },
    ]);
  }
  if (u.role === 'PROCUREMENT') {
    return res.json([
      { label: 'My Tenders', value: db.prepare('SELECT COUNT(*) AS c FROM tenders WHERE entity_id=?').get(u.id).c },
      { label: 'Ready to Unseal', value: db.prepare("SELECT COUNT(*) AS c FROM tenders WHERE entity_id=? AND is_sealed=1 AND status='CLOSED'").get(u.id).c },
      { label: 'Bids Received', value: db.prepare("SELECT COUNT(*) AS c FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE t.entity_id=? AND b.status!='WITHDRAWN'").get(u.id).c },
      { label: 'Awarded', value: db.prepare("SELECT COUNT(*) AS c FROM tenders WHERE entity_id=? AND status='AWARDED'").get(u.id).c },
    ]);
  }
  return res.json([
    { label: 'Submitted Bids', value: db.prepare("SELECT COUNT(*) AS c FROM bids WHERE supplier_id=? AND status!='WITHDRAWN'").get(u.id).c },
    { label: 'Awards Won', value: db.prepare("SELECT COUNT(*) AS c FROM bids WHERE supplier_id=? AND status='AWARDED'").get(u.id).c },
    { label: 'Open Tenders', value: db.prepare("SELECT COUNT(*) AS c FROM tenders WHERE status='PUBLISHED'").get().c },
    { label: 'Saved Items', value: db.prepare('SELECT COUNT(*) AS c FROM saved_items WHERE user_id=?').get(u.id).c },
  ]);
});

// ---- AUTH, PROFILE, REAL CHANGE PASSWORD & RESET PASSWORD ----
app.post('/api/register', (req, res) => {
  const { full_name, email, password, role, organization_name, organization_type, phone, region, tin_number, license_no, skills } = req.body;
  if (!full_name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Full name, email, and password (min 6 characters) are required.' });
  }
  const allowedRoles = ['JOB_SEEKER', 'EMPLOYER', 'AGENCY', 'PROCUREMENT', 'SUPPLIER'];
  const safeRole = allowedRoles.includes(role) ? role : 'JOB_SEEKER';
  const cleanEmail = email.trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email=?').get(cleanEmail)) {
    return res.status(409).json({ error: 'Email is already registered.' });
  }
  const verified = safeRole === 'JOB_SEEKER' ? 1 : 0;
  const id = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, organization_name, organization_type, phone, region, tin_number, license_no, skills, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(full_name.trim(), cleanEmail, hashPassword(password), safeRole, organization_name || null, organization_type || null, phone || null, region || 'Addis Ababa', tin_number || null, license_no || null, skills || null, verified).lastInsertRowid;

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, device_info) VALUES (?, ?, ?)').run(token, id, String(req.headers['user-agent'] || 'Web Browser').slice(0, 80));
  const user = safeUser(db.prepare('SELECT * FROM users WHERE id=?').get(id));
  if (!verified) {
    db.prepare("SELECT id FROM users WHERE role='ADMIN'").all().forEach(a =>
      notify(a.id, 'New Organization Pending', `${organization_name || full_name} (${safeRole}) registered and awaits approval.`)
    );
  }
  logAction(user, 'USER_REGISTERED', `${user.full_name} (${user.role})`);
  res.json({ token, user });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').trim().toLowerCase());
  if (!user || !checkPassword(password || '', user.password_hash)) {
    logAction({ email: String(email || 'unknown'), role: 'PUBLIC' }, 'LOGIN_FAILED', 'Wrong email or password');
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.active) return res.status(403).json({ error: 'Account is suspended. Contact administrator.' });

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, device_info) VALUES (?, ?, ?)').run(token, user.id, String(req.headers['user-agent'] || 'Web Browser').slice(0, 80));
  logAction(user, 'LOGIN', 'User signed in');
  res.json({ token, user: safeUser(user) });
});

app.post('/api/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token=?').run(req.user.token);
  logAction(req.user, 'LOGOUT', 'User signed out');
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, (req, res) => res.json(safeUser(req.user)));

app.put('/api/profile', requireAuth, (req, res) => {
  const { full_name, phone, region, organization_name, tin_number, license_no, skills, bio } = req.body;
  if (!full_name || full_name.trim().length < 2) return res.status(400).json({ error: 'Full name is required.' });
  db.prepare(`UPDATE users SET full_name=?, phone=?, region=?, organization_name=?, tin_number=?, license_no=?, skills=?, bio=? WHERE id=?`)
    .run(full_name.trim(), phone || null, region || 'Addis Ababa', organization_name || null, tin_number || null, license_no || null, skills || null, bio || null, req.user.id);
  logAction(req.user, 'PROFILE_UPDATED', 'Updated account profile');
  res.json(safeUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)));
});

// REAL Change Password — checks current password & signs out all OTHER devices!
app.put('/api/change-password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || new_password.length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 characters) are required.' });
  }
  const row = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
  if (!checkPassword(current_password, row.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(new_password), req.user.id);
  const revoked = db.prepare('DELETE FROM sessions WHERE user_id=? AND token != ?').run(req.user.id, req.user.token).changes;
  logAction(req.user, 'PASSWORD_CHANGED', `Password updated (${revoked} other session(s) signed out)`);
  notify(req.user.id, 'Password Changed', 'Your account password was changed successfully and other devices were signed out.');
  res.json({ ok: true, revokedSessions: revoked });
});

app.get('/api/sessions', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT token, device_info, created_at FROM sessions WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
  res.json(rows.map(r => ({
    id: r.token.slice(0, 10) + '…',
    device_info: r.device_info || 'Web Browser',
    created_at: r.created_at,
    current: r.token === req.user.token
  })));
});

app.post('/api/sessions/revoke-others', requireAuth, (req, res) => {
  const n = db.prepare('DELETE FROM sessions WHERE user_id=? AND token != ?').run(req.user.id, req.user.token).changes;
  res.json({ revoked: n });
});

// Forgot / Reset Password using one-time 6-digit code hashed in SQL (expires 15 mins)
app.post('/api/forgot-password', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT id, email FROM users WHERE email=?').get(email);
  if (!user) return res.json({ ok: true, message: 'If that email exists, a 6-digit reset code was generated.' });

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = Date.now() + 15 * 60 * 1000;
  db.prepare('INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (?, ?, ?)').run(user.id, sha256(code), expiresAt);
  logAction({ email, role: 'PUBLIC' }, 'PASSWORD_RESET_REQUESTED', '6-digit one-time reset code created');
  // Print code in server console for real local testing (never leak in production!)
  console.log(`\n[PASSWORD RESET] Email: ${email} | One-Time Code: ${code} (expires in 15 min)\n`);
  const payload = { ok: true, message: 'A 6-digit reset code was generated (check your email or server terminal in local mode).' };
  if (process.env.NODE_ENV !== 'production') payload.localResetCode = code;
  res.json(payload);
});

app.post('/api/reset-password', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  const newPassword = String(req.body.new_password || '');
  if (!email || !code || newPassword.length < 6) {
    return res.status(400).json({ error: 'Email, 6-digit code, and new password (min 6 chars) are required.' });
  }
  const user = db.prepare('SELECT id, email, role FROM users WHERE email=?').get(email);
  if (!user) return res.status(400).json({ error: 'Invalid reset code or email.' });
  const reset = db.prepare('SELECT * FROM password_resets WHERE user_id=? AND code_hash=? AND used=0 ORDER BY id DESC LIMIT 1').get(user.id, sha256(code));
  if (!reset || reset.expires_at < Date.now()) {
    return res.status(400).json({ error: 'Reset code is invalid or expired.' });
  }
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(newPassword), user.id);
  db.prepare('UPDATE password_resets SET used=1 WHERE id=?').run(reset.id);
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
  logAction(user, 'PASSWORD_RESET_COMPLETED', 'Password reset using one-time code');
  res.json({ ok: true });
});

// ---- NOTIFICATIONS & SAVED BOOKMARKS ----
app.get('/api/notifications', requireAuth, (req, res) => {
  const items = db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 40').all(req.user.id);
  const unread = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0').get(req.user.id).c;
  res.json({ items, unread });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.user.id);
  res.json({ ok: true });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

app.get('/api/saved', requireAuth, (req, res) => {
  const jobs = db.prepare("SELECT j.* FROM saved_items s JOIN jobs j ON j.id=s.item_id WHERE s.user_id=? AND s.item_type='JOB' ORDER BY s.id DESC").all(req.user.id);
  const tenders = db.prepare("SELECT t.* FROM saved_items s JOIN tenders t ON t.id=s.item_id WHERE s.user_id=? AND s.item_type='TENDER' ORDER BY s.id DESC").all(req.user.id);
  res.json({ jobs, tenders });
});

app.post('/api/saved/toggle', requireAuth, (req, res) => {
  const { item_type, item_id } = req.body;
  const t = item_type === 'TENDER' ? 'TENDER' : 'JOB';
  const existing = db.prepare('SELECT id FROM saved_items WHERE user_id=? AND item_type=? AND item_id=?').get(req.user.id, t, item_id);
  if (existing) {
    db.prepare('DELETE FROM saved_items WHERE id=?').run(existing.id);
    return res.json({ saved: false });
  }
  db.prepare('INSERT INTO saved_items (user_id, item_type, item_id) VALUES (?, ?, ?)').run(req.user.id, t, item_id);
  res.json({ saved: true });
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
  const { title, category, job_type, region, salary_min, salary_max, deadline, status, skills, description } = req.body;
  db.prepare('UPDATE jobs SET title=?, category=?, job_type=?, region=?, salary_min=?, salary_max=?, deadline=?, status=?, skills=?, description=? WHERE id=?')
    .run(title || job.title, category || job.category, job_type || job.job_type, region || job.region, Number(salary_min ?? job.salary_min), Number(salary_max ?? job.salary_max), deadline || job.deadline, status || job.status, skills ?? job.skills, description || job.description, job.id);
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
  if (!job || job.status !== 'OPEN') return res.status(400).json({ error: 'This job is not accepting applications.' });
  if (db.prepare('SELECT id FROM applications WHERE job_id=? AND applicant_id=?').get(job_id, req.user.id)) {
    return res.status(409).json({ error: 'You already applied to this job.' });
  }
  const id = db.prepare(`INSERT INTO applications (job_id, applicant_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED')`)
    .run(job_id, req.user.id, req.user.full_name, req.user.email, cover_letter || '', Number(expected_salary || 0)).lastInsertRowid;
  notify(job.employer_id, 'New Job Application', `${req.user.full_name} applied for ${job.title}.`);
  logAction(req.user, 'JOB_APPLIED', job.title);
  res.json(db.prepare('SELECT * FROM applications WHERE id=?').get(id));
});

app.get('/api/applications', requireAuth, (req, res) => {
  if (req.user.role === 'JOB_SEEKER') {
    return res.json(db.prepare('SELECT a.*, j.title AS job_title, j.organization_name, j.region FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.applicant_id=? ORDER BY a.id DESC').all(req.user.id));
  }
  if (req.user.role === 'ADMIN') {
    return res.json(db.prepare('SELECT a.*, j.title AS job_title, j.organization_name FROM applications a JOIN jobs j ON j.id=a.job_id ORDER BY a.id DESC').all());
  }
  return res.json(db.prepare('SELECT a.*, j.title AS job_title, j.organization_name FROM applications a JOIN jobs j ON j.id=a.job_id WHERE j.employer_id=? OR a.agency_id=? ORDER BY a.id DESC').all(req.user.id, req.user.id));
});

app.patch('/api/applications/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { status, interview_date, interview_notes } = req.body;
  const appRow = db.prepare('SELECT a.*, j.title FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.id=?').get(req.params.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });
  db.prepare('UPDATE applications SET status=?, interview_date=COALESCE(?, interview_date), interview_notes=COALESCE(?, interview_notes) WHERE id=?')
    .run(status, interview_date || null, interview_notes || null, appRow.id);
  notify(appRow.applicant_id, 'Application Updated', `Your application for ${appRow.title} is now ${status}.${interview_date ? ' Interview: ' + interview_date : ''}`);
  logAction(req.user, 'APPLICATION_UPDATED', `App #${appRow.id} -> ${status}`);
  res.json(db.prepare('SELECT * FROM applications WHERE id=?').get(appRow.id));
});

app.post('/api/applications/:id/withdraw', requireRole('JOB_SEEKER'), (req, res) => {
  const a = db.prepare('SELECT * FROM applications WHERE id=? AND applicant_id=?').get(req.params.id, req.user.id);
  if (!a) return res.status(404).json({ error: 'Application not found.' });
  db.prepare("UPDATE applications SET status='WITHDRAWN' WHERE id=?").run(a.id);
  logAction(req.user, 'APPLICATION_WITHDRAWN', `App #${a.id}`);
  res.json({ ok: true });
});

// ---- EMPLOYMENT CONTRACTS, LEAVE, ATTENDANCE & ETB PAYROLL ----
app.post('/api/contracts', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { application_id, employee_id, position_title, monthly_salary, allowance, start_date, terms } = req.body;
  const id = db.prepare(`INSERT INTO employment_contracts (contract_code, application_id, employer_id, employee_id, position_title, monthly_salary, allowance, start_date, terms, status, employee_signed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OFFER_SENT', 0)`)
    .run(makeCode('EMP'), application_id || null, req.user.id, Number(employee_id), position_title, Number(monthly_salary), Number(allowance || 0), start_date, terms || 'Standard Ethiopian employment contract terms.').lastInsertRowid;
  if (application_id) db.prepare("UPDATE applications SET status='OFFERED' WHERE id=?").run(application_id);
  notify(Number(employee_id), 'Job Offer Received', `You received an offer for ${position_title} (${fmtEtb(monthly_salary)}/mo).`);
  logAction(req.user, 'JOB_OFFER_SENT', `${position_title} (${fmtEtb(monthly_salary)})`);
  res.json(db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(id));
});

app.get('/api/contracts', requireAuth, (req, res) => {
  const base = 'SELECT c.*, e.full_name AS employee_name, e.email AS employee_email, em.organization_name AS employer_name FROM employment_contracts c JOIN users e ON e.id=c.employee_id JOIN users em ON em.id=c.employer_id';
  if (req.user.role === 'ADMIN') return res.json(db.prepare(base + ' ORDER BY c.id DESC').all());
  if (req.user.role === 'JOB_SEEKER') return res.json(db.prepare(base + ' WHERE c.employee_id=? ORDER BY c.id DESC').all(req.user.id));
  return res.json(db.prepare(base + ' WHERE c.employer_id=? ORDER BY c.id DESC').all(req.user.id));
});

app.post('/api/contracts/:id/respond', requireRole('JOB_SEEKER'), (req, res) => {
  const c = db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(req.params.id);
  if (!c || c.employee_id !== req.user.id) return res.status(403).json({ error: 'Not your contract.' });
  const accept = req.body.decision === 'ACCEPT';
  db.prepare('UPDATE employment_contracts SET status=?, employee_signed=? WHERE id=?').run(accept ? 'ACTIVE' : 'DECLINED', accept ? 1 : 0, c.id);
  if (accept && c.application_id) db.prepare("UPDATE applications SET status='HIRED' WHERE id=?").run(c.application_id);
  notify(c.employer_id, accept ? 'Offer Accepted' : 'Offer Declined', `${req.user.full_name} ${accept ? 'signed' : 'declined'} ${c.contract_code}.`);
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
  notify(c.employer_id, 'New Leave Request', `${req.user.full_name} requested ${leave_type} leave.`);
  logAction(req.user, 'LEAVE_REQUESTED', `${leave_type} (${start_date} to ${end_date})`);
  res.json(db.prepare('SELECT * FROM leave_requests WHERE id=?').get(id));
});

app.patch('/api/leave/:id', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const lr = db.prepare('SELECT * FROM leave_requests WHERE id=?').get(req.params.id);
  if (!lr) return res.status(404).json({ error: 'Leave request not found.' });
  db.prepare('UPDATE leave_requests SET status=? WHERE id=?').run(req.body.status, lr.id);
  notify(lr.employee_id, `Leave ${req.body.status}`, `Your ${lr.leave_type} leave request was ${req.body.status.toLowerCase()}.`);
  logAction(req.user, 'LEAVE_DECIDED', `Leave #${lr.id} -> ${req.body.status}`);
  res.json({ ok: true });
});

app.get('/api/attendance', requireAuth, (req, res) => {
  const base = 'SELECT a.*, u.full_name AS employee_name, c.position_title FROM attendance a JOIN users u ON u.id=a.employee_id JOIN employment_contracts c ON c.id=a.contract_id';
  if (req.user.role === 'ADMIN') return res.json(db.prepare(base + ' ORDER BY a.work_date DESC LIMIT 100').all());
  if (req.user.role === 'JOB_SEEKER') return res.json(db.prepare(base + ' WHERE a.employee_id=? ORDER BY a.work_date DESC LIMIT 60').all(req.user.id));
  return res.json(db.prepare(base + ' WHERE a.employer_id=? ORDER BY a.work_date DESC LIMIT 100').all(req.user.id));
});

app.post('/api/attendance', requireRole('EMPLOYER', 'AGENCY', 'ADMIN'), (req, res) => {
  const { contract_id, work_date, status, notes } = req.body;
  const c = db.prepare('SELECT * FROM employment_contracts WHERE id=?').get(contract_id);
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  db.prepare(`INSERT INTO attendance (contract_id, employee_id, employer_id, work_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(contract_id, work_date) DO UPDATE SET status=excluded.status, notes=excluded.notes`)
    .run(c.id, c.employee_id, c.employer_id, work_date, status || 'PRESENT', notes || '');
  logAction(req.user, 'ATTENDANCE_LOGGED', `${work_date}: ${status}`);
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
  const id = db.prepare(`INSERT INTO payroll (contract_id, employee_id, employer_id, pay_month, gross_salary, allowance, income_tax, pension, net_pay, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID')`)
    .run(c.id, c.employee_id, c.employer_id, pay_month, c.monthly_salary, c.allowance, tax, pension, net).lastInsertRowid;
  notify(c.employee_id, `Payslip Issued (${pay_month})`, `Net Pay: ${fmtEtb(net)} (Download PDF in Leave & ETB Payslips).`);
  logAction(req.user, 'PAYROLL_PAID', `${pay_month} Net ${fmtEtb(net)}`);
  res.json(db.prepare('SELECT * FROM payroll WHERE id=?').get(id));
});

// ---- AGENCY TALENT POOL ----
app.get('/api/agency/candidates', requireRole('AGENCY', 'ADMIN'), (req, res) => {
  res.json(req.user.role === 'ADMIN'
    ? db.prepare('SELECT * FROM agency_candidates ORDER BY id DESC').all()
    : db.prepare('SELECT * FROM agency_candidates WHERE agency_id=? ORDER BY id DESC').all(req.user.id));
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
  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(job_id);
  if (!cand || !job) return res.status(404).json({ error: 'Candidate or job not found.' });
  db.prepare(`INSERT INTO applications (job_id, agency_id, candidate_name, candidate_email, cover_letter, expected_salary, status) VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED')`)
    .run(job_id, req.user.id, cand.full_name, cand.email, `Referred by ${req.user.organization_name || req.user.full_name}`, cand.expected_salary);
  db.prepare("UPDATE agency_candidates SET status='REFERRED' WHERE id=?").run(cand.id);
  notify(job.employer_id, 'Agency Referral', `${req.user.organization_name || req.user.full_name} referred ${cand.full_name} for ${job.title}.`);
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
  let sql = "SELECT t.*, (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id AND b.status!='WITHDRAWN') AS bid_count FROM tenders t WHERE 1=1";
  const params = [];
  if (mine === '1' && user && user.role !== 'ADMIN') { sql += ' AND t.entity_id=?'; params.push(user.id); }
  if (q) { sql += ' AND (LOWER(t.title) LIKE ? OR LOWER(t.ref_code) LIKE ? OR LOWER(t.entity_name) LIKE ?)'; const l = `%${q.toLowerCase()}%`; params.push(l, l, l); }
  if (status) { sql += ' AND t.status=?'; params.push(status); }
  if (type) { sql += ' AND t.procurement_type=?'; params.push(type); }
  sql += ' ORDER BY t.id DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/tenders/:id', (req, res) => {
  const t = db.prepare("SELECT t.*, (SELECT COUNT(*) FROM bids b WHERE b.tender_id=t.id AND b.status!='WITHDRAWN') AS bid_count FROM tenders t WHERE t.id=?").get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Tender not found.' });
  const qa = db.prepare('SELECT * FROM tender_qa WHERE tender_id=? ORDER BY id DESC').all(t.id);
  res.json({ ...t, qa });
});

app.post('/api/tenders', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const { title, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline } = req.body;
  const tw = Number(tech_weight ?? 70), fw = Number(fin_weight ?? 30);
  if (tw + fw !== 100) return res.status(400).json({ error: 'Technical + Financial weight must equal 100%.' });
  const id = db.prepare(`INSERT INTO tenders (ref_code, entity_id, title, entity_name, procurement_type, region, budget, bid_security, tech_weight, fin_weight, description, deadline, is_sealed, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'PUBLISHED')`)
    .run(makeCode('TND'), req.user.id, title.trim(), req.user.organization_name || req.user.full_name, procurement_type || 'GOODS', region || 'Addis Ababa', Number(budget), Number(bid_security || 0), tw, fw, description.trim(), deadline).lastInsertRowid;
  logAction(req.user, 'TENDER_PUBLISHED', title);
  res.json(db.prepare('SELECT * FROM tenders WHERE id=?').get(id));
});

app.put('/api/tenders/:id', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const t = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Tender not found.' });
  if (req.user.role !== 'ADMIN' && t.entity_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });
  db.prepare('UPDATE tenders SET title=?, budget=?, deadline=?, status=?, description=? WHERE id=?')
    .run(req.body.title || t.title, Number(req.body.budget ?? t.budget), req.body.deadline || t.deadline, req.body.status || t.status, req.body.description || t.description, t.id);
  logAction(req.user, 'TENDER_UPDATED', t.ref_code);
  res.json(db.prepare('SELECT * FROM tenders WHERE id=?').get(t.id));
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
  db.prepare('INSERT INTO tender_qa (tender_id, asked_by, question) VALUES (?, ?, ?)').run(req.params.id, req.user.organization_name || req.user.full_name, question.trim());
  const t = db.prepare('SELECT entity_id, ref_code FROM tenders WHERE id=?').get(req.params.id);
  if (t) notify(t.entity_id, 'New Tender Question', `A bidder asked a question on ${t.ref_code}.`);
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
  if (!amount || Number(amount) <= 0 || !proposal) return res.status(400).json({ error: 'Bid amount (ETB) and proposal are required.' });

  const sealed = sealBid({ amount: Number(amount), proposal: proposal.trim(), deliveryDays: Number(delivery_days || 60) });
  const existing = db.prepare('SELECT * FROM bids WHERE tender_id=? AND supplier_id=?').get(tender_id, req.user.id);
  if (existing) {
    db.prepare("UPDATE bids SET sealed_data=?, bid_hash=?, status='SEALED', created_at=CURRENT_TIMESTAMP WHERE id=?")
      .run(sealed.sealedData, sealed.bidHash, existing.id);
    logAction(req.user, 'BID_REVISED', existing.receipt_code);
    return res.json({ receipt_code: existing.receipt_code, bid_hash: sealed.bidHash, status: 'SEALED' });
  }
  const receipt = makeCode('BID');
  db.prepare(`INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_name, sealed_data, bid_hash, is_opened, status) VALUES (?, ?, ?, ?, ?, ?, 0, 'SEALED')`)
    .run(receipt, tender_id, req.user.id, req.user.organization_name || req.user.full_name, sealed.sealedData, sealed.bidHash);
  notify(tender.entity_id, 'New Sealed Bid', `A sealed bid (${receipt}) was deposited for ${tender.ref_code}.`);
  logAction(req.user, 'SEALED_BID_SUBMITTED', `${receipt} for ${tender.ref_code}`);
  res.json({ receipt_code: receipt, bid_hash: sealed.bidHash, status: 'SEALED' });
});

app.post('/api/bids/:id/withdraw', requireRole('SUPPLIER'), (req, res) => {
  const b = db.prepare('SELECT b.*, t.is_sealed FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE b.id=? AND b.supplier_id=?').get(req.params.id, req.user.id);
  if (!b) return res.status(404).json({ error: 'Bid not found.' });
  if (!b.is_sealed) return res.status(400).json({ error: 'Cannot withdraw after bids are opened.' });
  db.prepare("UPDATE bids SET status='WITHDRAWN' WHERE id=?").run(b.id);
  logAction(req.user, 'BID_WITHDRAWN', b.receipt_code);
  res.json({ ok: true });
});

app.get('/api/bids/mine', requireRole('SUPPLIER', 'ADMIN'), (req, res) => {
  res.json(db.prepare(`
    SELECT b.id, b.receipt_code, b.tender_id, b.bid_hash, b.is_opened, b.hash_verified, b.bid_amount, b.delivery_days,
           b.tech_score, b.fin_score, b.total_score, b.rank_no, b.status, b.created_at,
           t.ref_code AS tender_ref, t.title AS tender_title, t.entity_name, t.status AS tender_status, t.is_sealed, t.award_letter
    FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE b.supplier_id=? ORDER BY b.id DESC
  `).all(req.user.id));
});

app.get('/api/tenders/:id/bids', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!tender) return res.status(404).json({ error: 'Tender not found.' });
  const qa = db.prepare('SELECT * FROM tender_qa WHERE tender_id=? ORDER BY id DESC').all(tender.id);
  const rows = tender.is_sealed
    ? db.prepare("SELECT id, receipt_code, supplier_name, bid_hash, is_opened, status, created_at FROM bids WHERE tender_id=? AND status!='WITHDRAWN' ORDER BY id ASC").all(tender.id)
    : db.prepare("SELECT id, receipt_code, supplier_name, bid_hash, is_opened, hash_verified, bid_amount, proposal, delivery_days, tech_score, fin_score, total_score, rank_no, status, created_at FROM bids WHERE tender_id=? AND status!='WITHDRAWN' ORDER BY COALESCE(rank_no,99), id ASC").all(tender.id);
  res.json({ tender, bids: rows, qa });
});

app.post('/api/tenders/:id/open', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  if (!tender || !tender.is_sealed) return res.status(400).json({ error: 'Tender already opened.' });
  const bids = db.prepare("SELECT * FROM bids WHERE tender_id=? AND status!='WITHDRAWN'").all(tender.id);
  let verifiedCount = 0;
  for (const b of bids) {
    const result = unsealBid(b.sealed_data, b.bid_hash);
    if (result.verified) verifiedCount++;
    db.prepare("UPDATE bids SET is_opened=1, hash_verified=?, bid_amount=?, proposal=?, delivery_days=?, status='OPENED' WHERE id=?")
      .run(result.verified ? 1 : 0, result.data.amount, result.data.proposal, result.data.deliveryDays, b.id);
    notify(b.supplier_id, 'Bid Formally Opened', `Your bid ${b.receipt_code} for ${tender.ref_code} was opened (SHA-256: ${result.verified ? 'VERIFIED' : 'CHECK'}).`);
  }
  db.prepare("UPDATE tenders SET is_sealed=0, status='OPENED' WHERE id=?").run(tender.id);
  logAction(req.user, 'TENDER_UNSEALED', `${tender.ref_code} (${verifiedCount}/${bids.length} SHA-256 verified)`);
  res.json({ opened: bids.length, verified: verifiedCount });
});

app.post('/api/bids/:id/score', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const bid = db.prepare('SELECT * FROM bids WHERE id=?').get(req.params.id);
  if (!bid || !bid.is_opened) return res.status(400).json({ error: 'Unseal bids before scoring.' });
  const techScore = Math.max(0, Math.min(100, Number(req.body.tech_score)));
  db.prepare("UPDATE bids SET tech_score=?, status='EVALUATED' WHERE id=?").run(techScore, bid.id);

  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(bid.tender_id);
  const all = db.prepare("SELECT * FROM bids WHERE tender_id=? AND status!='WITHDRAWN' AND bid_amount > 0").all(tender.id);
  const lowestPrice = Math.min(...all.map(x => x.bid_amount));
  const scored = all.map(x => {
    const finScore = round2((lowestPrice / x.bid_amount) * 100);
    const total = round2((Number(x.tech_score || 0) * tender.tech_weight / 100) + (finScore * tender.fin_weight / 100));
    return { id: x.id, finScore, total };
  }).sort((a, b) => b.total - a.total);
  scored.forEach((s, idx) => db.prepare('UPDATE bids SET fin_score=?, total_score=?, rank_no=? WHERE id=?').run(s.finScore, s.total, idx + 1, s.id));
  logAction(req.user, 'BID_SCORED', `Bid ${bid.receipt_code}: Tech=${techScore}`);
  res.json({ ok: true });
});

app.post('/api/tenders/:id/award', requireRole('PROCUREMENT', 'ADMIN'), (req, res) => {
  const tender = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.id);
  const winBid = db.prepare('SELECT * FROM bids WHERE id=? AND tender_id=?').get(req.body.bid_id, req.params.id);
  if (!tender || !winBid || !winBid.is_opened) return res.status(400).json({ error: 'Invalid bid selected.' });

  const letter = `OFFICIAL LETTER OF BID ACCEPTANCE & AWARD\nRef: AWD-${tender.ref_code}\nTender: ${tender.ref_code} — ${tender.title}\nProcuring Entity: ${tender.entity_name}\nAwarded To: ${winBid.supplier_name}\nAccepted Bid Amount: ${fmtEtb(winBid.bid_amount)}\n\nCongratulations! Following evaluation (Combined Score: ${winBid.total_score || 'N/A'}%), your bid has been formally accepted. Please proceed with performance bond submission and contract signing.`;
  db.prepare("UPDATE bids SET status='AWARDED' WHERE id=?").run(winBid.id);
  db.prepare("UPDATE bids SET status='NOT_SELECTED' WHERE tender_id=? AND id!=? AND status!='WITHDRAWN'").run(tender.id, winBid.id);
  db.prepare("UPDATE tenders SET status='AWARDED', awarded_bid_id=?, awarded_amount=?, award_letter=? WHERE id=?").run(winBid.id, winBid.bid_amount, letter, tender.id);
  notify(winBid.supplier_id, 'Tender Awarded!', `Congratulations! Your bid for ${tender.ref_code} was accepted (${fmtEtb(winBid.bid_amount)}).`);
  logAction(req.user, 'TENDER_AWARDED', `${tender.ref_code} -> ${winBid.supplier_name}`);
  res.json({ letter });
});

// ---- ADMIN ----
app.get('/api/admin/users', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare('SELECT id, full_name, email, role, organization_name, organization_type, region, tin_number, license_no, verified, active, created_at FROM users ORDER BY id DESC').all());
});

app.post('/api/admin/users', requireRole('ADMIN'), (req, res) => {
  const { full_name, email, password, role, organization_name, region } = req.body;
  if (!full_name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email, and password (min 6 chars) required.' });
  if (db.prepare('SELECT id FROM users WHERE email=?').get(email.trim().toLowerCase())) return res.status(409).json({ error: 'Email already exists.' });
  db.prepare('INSERT INTO users (full_name, email, password_hash, role, organization_name, region, verified) VALUES (?, ?, ?, ?, ?, ?, 1)')
    .run(full_name.trim(), email.trim().toLowerCase(), hashPassword(password), role || 'JOB_SEEKER', organization_name || null, region || 'Addis Ababa');
  logAction(req.user, 'ADMIN_USER_CREATED', `${email} (${role})`);
  res.json({ ok: true });
});

app.patch('/api/admin/users/:id', requireRole('ADMIN'), (req, res) => {
  if (req.body.verified !== undefined) {
    db.prepare('UPDATE users SET verified=? WHERE id=?').run(req.body.verified ? 1 : 0, req.params.id);
    notify(Number(req.params.id), 'Account Verification Updated', req.body.verified ? 'Your organization is now verified!' : 'Your verification status changed.');
  }
  if (req.body.active !== undefined) {
    db.prepare('UPDATE users SET active=? WHERE id=?').run(req.body.active ? 1 : 0, req.params.id);
    if (!req.body.active) db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.params.id);
  }
  if (req.body.role) db.prepare('UPDATE users SET role=? WHERE id=?').run(req.body.role, req.params.id);
  logAction(req.user, 'ADMIN_USER_UPDATE', `User #${req.params.id}`);
  res.json({ ok: true });
});

app.post('/api/admin/users/:id/reset-password', requireRole('ADMIN'), (req, res) => {
  const newPass = String(req.body.new_password || '');
  if (newPass.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(newPass), req.params.id);
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.params.id);
  logAction(req.user, 'ADMIN_PASSWORD_RESET', `Reset password for User #${req.params.id}`);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireRole('ADMIN'), (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot delete your own admin account.' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ deleted: true });
});

app.get('/api/admin/audit', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120').all());
});

// ---- CSV EXPORTS ----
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

// ---- REAL PDF REPORT & DOCUMENT DOWNLOADS (pdfkit) ----
app.get('/api/pdf/jobs', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT ref_code, title, organization_name, region, salary_min, salary_max, deadline, status FROM jobs ORDER BY id DESC').all();
  const doc = startPdf(res, 'addisbridge-jobs.pdf', 'Job Vacancies Report', `${rows.length} record(s) — Salaries in Ethiopian Birr (ETB)`);
  drawPdfTable(doc, ['Ref', 'Job Title', 'Organization', 'Region', 'Min–Max ETB', 'Deadline', 'Status'],
    rows.map(r => [r.ref_code, r.title, r.organization_name, r.region, `${r.salary_min}-${r.salary_max}`, r.deadline, r.status]),
    [72, 130, 95, 58, 72, 52, 42]);
  doc.end();
});

app.get('/api/pdf/tenders', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT ref_code, title, entity_name, procurement_type, budget, deadline, status FROM tenders ORDER BY id DESC').all();
  const doc = startPdf(res, 'addisbridge-tenders.pdf', 'Electronic Tenders Report', `${rows.length} tender(s) — Estimated Budgets in ETB`);
  drawPdfTable(doc, ['Ref', 'Title', 'Entity', 'Type', 'Budget (ETB)', 'Deadline', 'Status'],
    rows.map(r => [r.ref_code, r.title, r.entity_name, r.procurement_type, fmtEtb(r.budget), r.deadline, r.status]),
    [68, 135, 92, 52, 74, 52, 48]);
  doc.end();
});

app.get('/api/pdf/payroll', requireAuth, (req, res) => {
  const rows = req.user.role === 'ADMIN'
    ? db.prepare('SELECT p.pay_month, u.full_name, p.gross_salary, p.allowance, p.income_tax, p.pension, p.net_pay FROM payroll p JOIN users u ON u.id=p.employee_id ORDER BY p.id DESC').all()
    : db.prepare('SELECT p.pay_month, u.full_name, p.gross_salary, p.allowance, p.income_tax, p.pension, p.net_pay FROM payroll p JOIN users u ON u.id=p.employee_id WHERE p.employer_id=? OR p.employee_id=? ORDER BY p.id DESC').all(req.user.id, req.user.id);
  const doc = startPdf(res, 'addisbridge-payroll.pdf', 'ETB Payroll & Tax Report', 'Computed under Ethiopian Proclamation 979/2016 + 7% Employee Pension');
  drawPdfTable(doc, ['Month', 'Employee', 'Gross', 'Allowance', 'Income Tax', 'Pension 7%', 'Net Pay'],
    rows.map(r => [r.pay_month, r.full_name, fmtEtb(r.gross_salary), fmtEtb(r.allowance), fmtEtb(r.income_tax), fmtEtb(r.pension), fmtEtb(r.net_pay)]),
    [54, 112, 72, 66, 70, 68, 78]);
  doc.end();
});

app.get('/api/pdf/audit', requireRole('ADMIN'), (req, res) => {
  const rows = db.prepare('SELECT id, user_email, user_role, action, details, created_at FROM audit_logs ORDER BY id DESC LIMIT 100').all();
  const doc = startPdf(res, 'addisbridge-audit.pdf', 'Security & Audit Trail Report', 'Latest 100 platform events');
  drawPdfTable(doc, ['ID', 'User', 'Role', 'Action', 'Details', 'Time'],
    rows.map(r => [r.id, r.user_email, r.user_role, r.action, r.details, String(r.created_at).slice(0, 16)]),
    [28, 108, 66, 98, 138, 82]);
  doc.end();
});

app.get('/api/pdf/payslip/:id', requireAuth, (req, res) => {
  const p = db.prepare('SELECT p.*, u.full_name AS employee_name, c.position_title, c.contract_code, em.organization_name AS employer_name FROM payroll p JOIN users u ON u.id=p.employee_id JOIN users em ON em.id=p.employer_id JOIN employment_contracts c ON c.id=p.contract_id WHERE p.id=?').get(req.params.id);
  if (!p) return res.status(404).send('Payslip not found');
  if (req.user.role !== 'ADMIN' && p.employee_id !== req.user.id && p.employer_id !== req.user.id) return res.status(403).send('Forbidden');

  const doc = startPdf(res, `payslip-${p.pay_month}.pdf`, `Official Monthly Payslip — ${p.pay_month}`, `${p.employer_name || 'Employer'} · Contract ${p.contract_code}`);
  doc.fillColor('#0f172a').font('Helvetica').fontSize(11);
  doc.text(`Employee: ${p.employee_name}`);
  doc.text(`Position: ${p.position_title}`);
  doc.text(`Pay Month: ${p.pay_month}     Status: ${p.status}`);
  doc.moveDown(1);
  drawPdfTable(doc, ['Item', 'Amount (ETB)'], [
    ['Basic Monthly Salary', fmtEtb(p.gross_salary)],
    ['Monthly Allowance', fmtEtb(p.allowance)],
    ['Total Taxable Earnings', fmtEtb(p.gross_salary + p.allowance)],
    ['Less: Income Tax (Proc. 979/2016)', `- ${fmtEtb(p.income_tax)}`],
    ['Less: Employee Pension (7%)', `- ${fmtEtb(p.pension)}`],
    ['NET PAYABLE AMOUNT', fmtEtb(p.net_pay)]
  ], [320, 200]);
  doc.end();
});

app.get('/api/pdf/award/:tenderId', requireAuth, (req, res) => {
  const t = db.prepare('SELECT * FROM tenders WHERE id=?').get(req.params.tenderId);
  if (!t || !t.award_letter) return res.status(404).send('Award letter not issued yet.');
  const doc = startPdf(res, `award-${t.ref_code}.pdf`, `Official Letter of Award — ${t.ref_code}`, t.title);
  doc.fillColor('#1e293b').font('Helvetica').fontSize(11.5).text(t.award_letter, { lineGap: 5 });
  doc.moveDown(2);
  doc.fillColor('#64748b').fontSize(9).text(`Verification Hash (SHA-256): ${sha256(t.award_letter)}`);
  doc.end();
});

app.get('/api/pdf/contract/:id', requireAuth, (req, res) => {
  const c = db.prepare('SELECT c.*, e.full_name AS employee_name, em.organization_name AS employer_name FROM employment_contracts c JOIN users e ON e.id=c.employee_id JOIN users em ON em.id=c.employer_id WHERE c.id=?').get(req.params.id);
  if (!c) return res.status(404).send('Contract not found.');
  if (req.user.role !== 'ADMIN' && c.employee_id !== req.user.id && c.employer_id !== req.user.id) return res.status(403).send('Forbidden');
  const doc = startPdf(res, `contract-${c.contract_code}.pdf`, `Employment Contract — ${c.contract_code}`, `${c.employer_name || 'Employer'} & ${c.employee_name}`);
  doc.fillColor('#0f172a').font('Helvetica').fontSize(11);
  doc.text(`Position: ${c.position_title}`);
  doc.text(`Start Date: ${c.start_date}     Status: ${c.status}`);
  doc.text(`Monthly Base Salary: ${fmtEtb(c.monthly_salary)}`);
  doc.text(`Monthly Allowance: ${fmtEtb(c.allowance)}`);
  doc.text(`Employee Electronically Signed: ${c.employee_signed ? 'YES' : 'PENDING'}`);
  doc.moveDown(1);
  doc.font('Helvetica-Bold').text('Terms & Conditions');
  doc.font('Helvetica').text(c.terms || 'Standard Ethiopian employment contract terms.', { lineGap: 4 });
  doc.moveDown(2);
  doc.fillColor('#64748b').fontSize(9).text(`Contract Integrity Hash (SHA-256): ${sha256(c.contract_code + '|' + c.monthly_salary + '|' + c.employee_id)}`);
  doc.end();
});

// ---- START SERVER ----
app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(` AddisBridge running at http://localhost:${PORT}`);
  console.log(` Database: ${DB_FILE} (Free SQLite)`);
  console.log(` PDF Engine: pdfkit enabled`);
  console.log(`========================================\n`);
});
