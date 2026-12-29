// Generates AddisBridge_Project_Documentation.pdf using pdfkit
const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');

const outPath = path.join(__dirname, 'AddisBridge_Project_Documentation.pdf');
const doc = new PDFDocument({ margin: 48, size: 'A4' });
doc.pipe(fs.createWriteStream(outPath));

function header(title, sub) {
  doc.rect(0, 0, doc.page.width, 96).fill('#0f172a');
  doc.fillColor('#2dd4bf').font('Helvetica-Bold').fontSize(26).text('AddisBridge', 48, 24);
  doc.fillColor('#ffffff').font('Helvetica').fontSize(12).text(title, 48, 56);
  doc.fillColor('#cbd5e1').fontSize(9.5).text(sub, 48, 74);
  doc.y = 122;
}

function h2(text) {
  if (doc.y > 720) doc.addPage();
  doc.moveDown(0.8);
  doc.fillColor('#0f766e').font('Helvetica-Bold').fontSize(13.5).text(text);
  doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor('#cbd5e1').lineWidth(0.8).stroke();
  doc.moveDown(0.4);
  doc.fillColor('#1e293b').font('Helvetica').fontSize(10.2);
}

function bullet(text) {
  doc.fillColor('#1e293b').font('Helvetica').fontSize(10).text(`•  ${text}`, { indent: 8, lineGap: 3 });
}

header(
  'Integrated Online Job Recruitment, Employment & E-Bidding Management System',
  'Easy HTML5, CSS3, JavaScript, Node.js (Express) & Free SQL (SQLite) · Currency: ETB'
);

h2('1. Project Overview');
doc.text(
  'AddisBridge is a complete, secure, easy-to-understand web platform integrating online job recruitment, employment lifecycle management (offers, digital contracts, leave, attendance, and ETB payroll), and cryptographically sealed electronic bidding (tender notices, Q&A, encrypted bids, opening, evaluation, and official award letters).',
  { lineGap: 3 }
);

h2('2. Technology Stack (Simple & 100% Free)');
bullet('Frontend: Plain HTML5, CSS3 (responsive desktop/tablet/mobile), and Vanilla JavaScript.');
bullet('Backend: Node.js + Express (single clean, commented server.js file).');
bullet('Database: Free built-in SQLite (addisbridge.db) created directly from easy textbook SQL (database.sql).');
bullet('PDF Generator: pdfkit — streams real downloadable PDFs (payslips, contracts, award letters, and reports).');
bullet('Security: Scrypt salted password hashing, session revocation, real change/reset password, AES-256-GCM sealed bid encryption, SHA-256 integrity hashes, XSS escaping, and CSV formula sanitization.');

h2('3. Key Features by Stakeholder Role');
bullet('Job Seeker: Search/filter/bookmark jobs, apply & withdraw, accept/sign contracts (PDF), request leave, view attendance, download monthly ETB payslip PDFs.');
bullet('Employer (Private / Gov / NGO): Full Jobs CRUD (create/edit/close/delete), interview scheduler, issue ETB offers, log attendance, approve/reject leave, issue Ethiopian Proc. 979/2016 tax & 7% pension payroll.');
bullet('Recruitment Agency: Manage talent pool candidates and endorse/refer candidates directly to open jobs.');
bullet('Procurement Entity: Publish/edit/delete tenders, answer bidder Q&A, unseal encrypted bids (SHA-256 checked), score & auto-rank proposals, issue official Award Letter PDFs.');
bullet('Supplier / Contractor: Submit/revise/withdraw AES-256-GCM encrypted sealed bids, save SHA-256 receipts, view & download award letters.');
bullet('Administrator: Create users, verify pending organizations, edit roles, suspend/activate accounts, reset passwords, view audit logs, and export PDF/CSV reports.');
bullet('All Signed-In Users: Profile editor, Real Change Password (revokes other sessions), Active Devices/Sessions manager, Notifications Inbox, Saved Bookmarks, and Forgot/Reset Password flow.');

h2('4. Project File Structure');
doc.font('Courier').fontSize(9.2).text([
  'package.json                -> express, cors, pdfkit (npm start)',
  'database.sql                -> 16 clear SQL tables (free SQLite)',
  'server.js                   -> Express API, Auth, Crypto Vault & PDFs',
  'public/index.html           -> Home page (search, KPIs, latest items)',
  'public/jobs.html            -> Job search, filter, bookmark & apply',
  'public/tenders.html         -> Tenders, Q&A & encrypted sealed bidding',
  'public/login.html           -> Real Sign In, Register & Forgot Password',
  'public/dashboard.html       -> Role dashboard + Profile & Security',
  'public/css/style.css        -> Clean responsive stylesheet',
  'public/js/common.js         -> Shared helpers (API, ETB, PDF, modals)',
  'public/js/dashboard.js      -> All dashboard tabs & actions'
].join('\n'), { lineGap: 3 });

h2('5. How to Install & Run');
doc.font('Courier').fontSize(9.5).text(
  '1. npm install\n2. npm start\n3. Open http://localhost:3000\n\nTo reset the sample database:\n   npm run reset-db && npm start',
  { lineGap: 3 }
);

h2('6. SQL Database Tables (database.sql)');
[
  'users, sessions, password_resets',
  'jobs, applications, saved_items, notifications',
  'employment_contracts, leave_requests, attendance, payroll',
  'agency_candidates',
  'tenders, tender_qa, bids, audit_logs'
].forEach(t => bullet(t));

h2('7. Pre-Seeded Accounts (For Testing / Instructor Review)');
doc.text('Note: Quick Demo buttons have been removed from the login screen so authentication looks and behaves like a real system. Use these seeded accounts for testing (initial password: Password123! — can be changed anytime under Profile & Security):', { lineGap: 2 });
doc.moveDown(0.3);
[
  ['Administrator', 'admin@addisbridge.et'],
  ['Job Seeker', 'abebe@gmail.com'],
  ['Employer', 'hr@ethiosoft.et'],
  ['Recruitment Agency', 'talent@abyssinia.et'],
  ['Procurement Entity', 'procurement@aacra.gov.et'],
  ['Supplier / Contractor', 'bids@blueniletech.et']
].forEach(([r, e]) => bullet(`${r}: ${e}`));

h2('8. Built-in Real PDF Endpoints');
[
  'GET /api/pdf/jobs               -> Job Vacancies Report (PDF)',
  'GET /api/pdf/tenders            -> Electronic Tenders Report (PDF)',
  'GET /api/pdf/payroll            -> ETB Payroll & Tax Report (PDF)',
  'GET /api/pdf/audit              -> Admin Security Audit Report (PDF)',
  'GET /api/pdf/payslip/:id        -> Individual Monthly Payslip (PDF)',
  'GET /api/pdf/contract/:id       -> Employment Contract (PDF)',
  'GET /api/pdf/award/:tenderId    -> Official Letter of Award (PDF)'
].forEach(p => bullet(p));

h2('9. Security & Troubleshooting');
bullet('Change Password requires your current password, updates the scrypt hash, and logs out other devices.');
bullet('Forgot Password creates a 6-digit one-time code hashed with SHA-256 (expires in 15 minutes).');
bullet('Bid prices remain AES-256-GCM encrypted in SQLite until the Procurement Entity unseals the tender.');
bullet('If port 3000 is busy, run with PORT=3001 npm start.');

doc.end();
console.log('Generated PDF:', outPath);
