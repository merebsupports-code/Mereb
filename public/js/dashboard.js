// =====================================================================
// AddisBridge — Easy Role-Based Dashboard Logic (Plain JavaScript)
// =====================================================================
renderNav('');

let activeTab = '';
const user = getUser();
if (!user) {
  location.href = '/login.html';
} else {
  document.getElementById('dash-title').textContent = `Welcome, ${user.full_name}`;
  document.getElementById('dash-sub').textContent = `${user.organization_name ? user.organization_name + ' · ' : ''}Role: ${user.role.replace('_', ' ')} · Currency: ETB`;
  if (!user.verified) {
    document.getElementById('pending-banner').innerHTML = `<div class="alert alert-warn"><strong>Pending Verification:</strong> Your organization is awaiting administrator approval.</div>`;
  }
  initDashboard();
}

function getTabsForRole(role) {
  if (role === 'JOB_SEEKER') return [
    ['apps', 'My Applications'],
    ['contracts', 'Offers & Contracts'],
    ['hr', 'Leave & ETB Payslips']
  ];
  if (role === 'EMPLOYER') return [
    ['jobs', 'Manage Jobs'],
    ['apps', 'Applicants'],
    ['hr', 'Contracts, Leave & Payroll']
  ];
  if (role === 'AGENCY') return [
    ['talent', 'Talent Pool & Referrals'],
    ['jobs', 'Manage Jobs'],
    ['apps', 'Applicants']
  ];
  if (role === 'PROCUREMENT') return [
    ['tenders', 'Manage Tenders & Unseal'],
    ['new-tender', 'Publish New Tender']
  ];
  if (role === 'SUPPLIER') return [
    ['bids', 'My Sealed Bids & Awards']
  ];
  return [ // ADMIN
    ['admin-users', 'Users & Verifications'],
    ['jobs', 'All Jobs'],
    ['tenders', 'All Tenders'],
    ['admin-audit', 'Audit Logs & Reports']
  ];
}

function initDashboard() {
  const tabs = getTabsForRole(user.role);
  activeTab = tabs[0][0];
  document.getElementById('dash-tabs').innerHTML = tabs.map(([id, label]) =>
    `<button class="tab-btn" id="tbtn-${id}" onclick="openTab('${id}')">${label}</button>`
  ).join('');
  openTab(activeTab);
}

async function openTab(id) {
  activeTab = id;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('tbtn-' + id);
  if (btn) btn.classList.add('active');

  const box = document.getElementById('dash-content');
  box.innerHTML = '<div class="card">Loading...</div>';
  try {
    if (id === 'apps') return user.role === 'JOB_SEEKER' ? renderSeekerApps(box) : renderEmployerApps(box);
    if (id === 'contracts') return renderSeekerContracts(box);
    if (id === 'hr') return user.role === 'JOB_SEEKER' ? renderSeekerHr(box) : renderEmployerHr(box);
    if (id === 'jobs') return renderManageJobs(box);
    if (id === 'talent') return renderAgencyTalent(box);
    if (id === 'tenders') return renderManageTenders(box);
    if (id === 'new-tender') return renderNewTenderForm(box);
    if (id === 'bids') return renderSupplierBids(box);
    if (id === 'admin-users') return renderAdminUsers(box);
    if (id === 'admin-audit') return renderAdminAudit(box);
  } catch (err) {
    box.innerHTML = `<div class="alert alert-warn">${esc(err.message)}</div>`;
  }
}

// ---------- JOB SEEKER VIEWS ----------
async function renderSeekerApps(box) {
  const apps = await api('/applications');
  box.innerHTML = `
    <div class="card">
      <div class="flex between mb-2"><h3>My Applications (${apps.length})</h3><a href="/jobs.html" class="btn btn-primary btn-sm">Browse Jobs</a></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Job</th><th>Organization</th><th>Expected ETB</th><th>Interview</th><th>Status</th></tr></thead>
        <tbody>${apps.map(a => `<tr>
          <td><strong>${esc(a.job_title)}</strong></td><td>${esc(a.organization_name)}</td>
          <td>${money(a.expected_salary)}</td><td>${esc(a.interview_date || '—')}</td><td>${statusBadge(a.status)}</td>
        </tr>`).join('') || '<tr><td colspan="5" class="muted">No applications yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}

async function renderSeekerContracts(box) {
  const rows = await api('/contracts');
  box.innerHTML = `<div class="card"><h3 class="mb-2">Job Offers &amp; Employment Contracts</h3>
    ${rows.map(c => `
      <div class="alert ${c.status === 'ACTIVE' ? 'alert-ok' : ''}">
        <div class="flex between">
          <div>
            <strong>${esc(c.position_title)}</strong> <span class="mono muted">${esc(c.contract_code)}</span> ${statusBadge(c.status)}
            <div class="small muted mt-1">${esc(c.employer_name)} · Start: ${esc(c.start_date)} · Base: <strong>${money(c.monthly_salary)}</strong> + Allowance: ${money(c.allowance)}</div>
            <div class="small mt-1">${esc(c.terms)}</div>
          </div>
          ${c.status === 'OFFER_SENT' ? `<div class="flex">
            <button class="btn btn-primary btn-sm" onclick="respondOffer(${c.id}, 'ACCEPT')">Accept &amp; Sign</button>
            <button class="btn btn-outline btn-sm" onclick="respondOffer(${c.id}, 'DECLINE')">Decline</button>
          </div>` : ''}
        </div>
      </div>`).join('') || '<p class="muted">No offers or contracts yet.</p>'}
  </div>`;
}

async function respondOffer(id, decision) {
  await api(`/contracts/${id}/respond`, { method: 'POST', body: { decision } });
  toast(decision === 'ACCEPT' ? 'Offer accepted and contract signed!' : 'Offer declined.');
  openTab('contracts');
}

async function renderSeekerHr(box) {
  const [contracts, leaves, pays] = await Promise.all([api('/contracts'), api('/leave'), api('/payroll')]);
  const active = contracts.filter(c => c.status === 'ACTIVE');
  box.innerHTML = `
    <div class="card mb-3">
      <div class="flex between mb-2"><h3>Leave Requests</h3>
        ${active.length ? `<button class="btn btn-primary btn-sm" onclick="openLeaveModal(${active[0].id})">+ Request Leave</button>` : ''}
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th></tr></thead>
        <tbody>${leaves.map(l => `<tr><td>${esc(l.leave_type)}</td><td>${esc(l.start_date)} to ${esc(l.end_date)}</td><td>${esc(l.reason)}</td><td>${statusBadge(l.status)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No leave requests.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card">
      <div class="flex between mb-2"><h3>ETB Monthly Payslips</h3><button class="btn btn-outline btn-sm" onclick="downloadCsv('payroll')">Export CSV</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Month</th><th>Gross</th><th>Allowance</th><th>Income Tax</th><th>Pension (7%)</th><th>Net Pay</th><th>Status</th></tr></thead>
        <tbody>${pays.map(p => `<tr>
          <td class="mono">${esc(p.pay_month)}</td><td>${money(p.gross_salary)}</td><td>${money(p.allowance)}</td>
          <td style="color:var(--red);">-${money(p.income_tax)}</td><td>-${money(p.pension)}</td>
          <td class="money">${money(p.net_pay)}</td><td>${statusBadge(p.status)}</td>
        </tr>`).join('') || '<tr><td colspan="7" class="muted">No payslips yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}

function openLeaveModal(contractId) {
  openModal('Request Leave', `
    <form onsubmit="submitLeave(event, ${contractId})">
      <div class="form-group"><label>Leave Type</label><select id="lv-type"><option>ANNUAL</option><option>SICK</option><option>FAMILY</option></select></div>
      <div class="form-row">
        <div class="form-group"><label>Start Date *</label><input id="lv-s" type="date" required /></div>
        <div class="form-group"><label>End Date *</label><input id="lv-e" type="date" required /></div>
      </div>
      <div class="form-group"><label>Reason *</label><textarea id="lv-r" required></textarea></div>
      <button type="submit" class="btn btn-primary">Submit Request</button>
    </form>`);
}
async function submitLeave(e, contractId) {
  e.preventDefault();
  await api('/leave', { method: 'POST', body: { contract_id: contractId, leave_type: document.getElementById('lv-type').value, start_date: document.getElementById('lv-s').value, end_date: document.getElementById('lv-e').value, reason: document.getElementById('lv-r').value } });
  closeModal(); toast('Leave requested!'); openTab('hr');
}

// ---------- EMPLOYER & AGENCY VIEWS ----------
async function renderManageJobs(box) {
  const jobs = await api('/jobs?mine=1');
  box.innerHTML = `
    <div class="card">
      <div class="flex between mb-2">
        <h3>Manage Job Vacancies (${jobs.length})</h3>
        <div class="flex"><button class="btn btn-outline btn-sm" onclick="downloadCsv('jobs')">Export CSV</button><button class="btn btn-primary btn-sm" onclick="openJobModal()">+ Post Job</button></div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Ref</th><th>Title</th><th>Region</th><th>Salary Range (ETB)</th><th>Apps</th><th>Deadline</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${jobs.map(j => `<tr>
          <td class="mono">${esc(j.ref_code)}</td>
          <td><strong>${esc(j.title)}</strong><div class="small muted">${esc(j.organization_name)}</div></td>
          <td>${esc(j.region)}</td><td>${money(j.salary_min)}–${money(j.salary_max)}</td>
          <td>${j.app_count}</td><td>${esc(j.deadline)}</td><td>${statusBadge(j.status)}</td>
          <td><button class="btn btn-danger btn-sm" onclick="deleteJob(${j.id})">Delete</button></td>
        </tr>`).join('') || '<tr><td colspan="8" class="muted">No jobs yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}

function openJobModal() {
  openModal('Post New Job Vacancy', `
    <form onsubmit="createJob(event)">
      <div class="form-group"><label>Job Title *</label><input id="j-title" required /></div>
      <div class="form-row">
        <div class="form-group"><label>Category</label><input id="j-cat" value="Software & IT" /></div>
        <div class="form-group"><label>Job Type</label><select id="j-type"><option value="FULL_TIME">Full Time</option><option value="PART_TIME">Part Time</option><option value="CONTRACT">Contract</option><option value="INTERNSHIP">Internship</option></select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Region</label><select id="j-reg"><option>Addis Ababa</option><option>Oromia</option><option>Amhara</option><option>Sidama</option><option>Tigray</option><option>Dire Dawa</option></select></div>
        <div class="form-group"><label>Deadline *</label><input id="j-dl" type="date" required value="2027-03-01" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Min Salary (ETB/mo)</label><input id="j-min" type="number" value="35000" /></div>
        <div class="form-group"><label>Max Salary (ETB/mo)</label><input id="j-max" type="number" value="55000" /></div>
      </div>
      <div class="form-group"><label>Skills (comma separated)</label><input id="j-skills" placeholder="HTML, CSS, JS, SQL" /></div>
      <div class="form-group"><label>Description *</label><textarea id="j-desc" required></textarea></div>
      <button type="submit" class="btn btn-primary">Publish Job</button>
    </form>`);
}
async function createJob(e) {
  e.preventDefault();
  await api('/jobs', { method: 'POST', body: {
    title: document.getElementById('j-title').value, category: document.getElementById('j-cat').value,
    job_type: document.getElementById('j-type').value, region: document.getElementById('j-reg').value,
    deadline: document.getElementById('j-dl').value, salary_min: document.getElementById('j-min').value,
    salary_max: document.getElementById('j-max').value, skills: document.getElementById('j-skills').value,
    description: document.getElementById('j-desc').value
  }});
  closeModal(); toast('Job published!'); openTab('jobs');
}
async function deleteJob(id) {
  if (!confirm('Delete this job?')) return;
  await api('/jobs/' + id, { method: 'DELETE' });
  toast('Job deleted.'); openTab('jobs');
}

async function renderEmployerApps(box) {
  const apps = await api('/applications');
  box.innerHTML = `<div class="card"><h3 class="mb-2">Applicants Pipeline (${apps.length})</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Candidate</th><th>Job</th><th>Expected ETB</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${apps.map(a => `<tr>
        <td><strong>${esc(a.candidate_name)}</strong><div class="small muted">${esc(a.candidate_email)}</div></td>
        <td>${esc(a.job_title)}</td><td>${money(a.expected_salary)}</td><td>${statusBadge(a.status)}</td>
        <td><div class="flex">
          <button class="btn btn-outline btn-sm" onclick="setAppStatus(${a.id}, 'SHORTLISTED')">Shortlist</button>
          <button class="btn btn-outline btn-sm" onclick="setAppStatus(${a.id}, 'INTERVIEW')">Interview</button>
          ${a.applicant_id && !['OFFERED','HIRED'].includes(a.status) ? `<button class="btn btn-primary btn-sm" onclick="openOfferModal(${a.id}, ${a.applicant_id}, '${esc(a.job_title)}', ${a.expected_salary || 50000})">Send Offer</button>` : ''}
        </div></td>
      </tr>`).join('') || '<tr><td colspan="5" class="muted">No applications yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function setAppStatus(id, status) {
  await api('/applications/' + id, { method: 'PATCH', body: { status } });
  toast('Status updated to ' + status); openTab('apps');
}
function openOfferModal(appId, empId, title, sal) {
  openModal('Send ETB Job Offer', `
    <form onsubmit="sendOffer(event, ${appId}, ${empId})">
      <div class="form-group"><label>Position Title</label><input id="of-title" value="${esc(title)}" required /></div>
      <div class="form-row">
        <div class="form-group"><label>Monthly Salary (ETB)</label><input id="of-sal" type="number" value="${sal}" required /></div>
        <div class="form-group"><label>Allowance (ETB)</label><input id="of-all" type="number" value="5000" /></div>
      </div>
      <div class="form-group"><label>Start Date</label><input id="of-date" type="date" value="2027-02-01" required /></div>
      <button type="submit" class="btn btn-primary">Send Formal Offer</button>
    </form>`);
}
async function sendOffer(e, appId, empId) {
  e.preventDefault();
  await api('/contracts', { method: 'POST', body: {
    application_id: appId, employee_id: empId,
    position_title: document.getElementById('of-title').value,
    monthly_salary: document.getElementById('of-sal').value,
    allowance: document.getElementById('of-all').value,
    start_date: document.getElementById('of-date').value
  }});
  closeModal(); toast('ETB job offer sent!'); openTab('apps');
}

async function renderEmployerHr(box) {
  const [contracts, leaves, pays] = await Promise.all([api('/contracts'), api('/leave'), api('/payroll')]);
  const active = contracts.filter(c => c.status === 'ACTIVE');
  box.innerHTML = `
    <div class="card mb-3">
      <div class="flex between mb-2"><h3>Employees &amp; Contracts (${contracts.length})</h3>
        ${active.length ? `<button class="btn btn-primary btn-sm" onclick="openPayModal(${active[0].id})">+ Issue ETB Payroll</button>` : ''}
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Code</th><th>Employee</th><th>Position</th><th>Base ETB</th><th>Allowance</th><th>Status</th></tr></thead>
        <tbody>${contracts.map(c => `<tr><td class="mono">${esc(c.contract_code)}</td><td>${esc(c.employee_name)}</td><td>${esc(c.position_title)}</td><td>${money(c.monthly_salary)}</td><td>${money(c.allowance)}</td><td>${statusBadge(c.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No contracts.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card mb-3"><h3 class="mb-2">Leave Requests Queue</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${leaves.map(l => `<tr>
          <td>${esc(l.employee_name)}</td><td>${esc(l.leave_type)}</td><td>${esc(l.start_date)}–${esc(l.end_date)}</td>
          <td>${esc(l.reason)}</td><td>${statusBadge(l.status)}</td>
          <td>${l.status === 'PENDING' ? `<div class="flex"><button class="btn btn-primary btn-sm" onclick="decideLeave(${l.id},'APPROVED')">Approve</button><button class="btn btn-outline btn-sm" onclick="decideLeave(${l.id},'REJECTED')">Reject</button></div>` : '—'}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="muted">No leave requests.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card">
      <div class="flex between mb-2"><h3>ETB Payroll History</h3><button class="btn btn-outline btn-sm" onclick="downloadCsv('payroll')">Export CSV</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Month</th><th>Employee</th><th>Gross</th><th>Tax (Proc. 979)</th><th>Pension 7%</th><th>Net Pay</th></tr></thead>
        <tbody>${pays.map(p => `<tr><td class="mono">${esc(p.pay_month)}</td><td>${esc(p.employee_name)}</td><td>${money(p.gross_salary)}</td><td style="color:var(--red);">-${money(p.income_tax)}</td><td>-${money(p.pension)}</td><td class="money">${money(p.net_pay)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No payroll slips yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}
async function decideLeave(id, status) {
  await api('/leave/' + id, { method: 'PATCH', body: { status } });
  toast('Leave ' + status.toLowerCase()); openTab('hr');
}
function openPayModal(contractId) {
  openModal('Issue Monthly ETB Payroll Slip', `
    <div class="alert alert-ok">Automatically computes Ethiopian Income Tax and 7% Employee Pension!</div>
    <form onsubmit="runPayroll(event, ${contractId})">
      <div class="form-group"><label>Pay Month (YYYY-MM)</label><input id="pay-m" value="2026-12" required /></div>
      <button type="submit" class="btn btn-primary">Generate &amp; Mark Paid</button>
    </form>`);
}
async function runPayroll(e, contractId) {
  e.preventDefault();
  await api('/payroll', { method: 'POST', body: { contract_id: contractId, pay_month: document.getElementById('pay-m').value } });
  closeModal(); toast('ETB Payroll issued!'); openTab('hr');
}

// ---------- AGENCY TALENT POOL ----------
async function renderAgencyTalent(box) {
  const [cands, jobs] = await Promise.all([api('/agency/candidates'), api('/jobs')]);
  window._agencyJobs = jobs;
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>Talent Pool (${cands.length})</h3><button class="btn btn-primary btn-sm" onclick="openCandModal()">+ Add Candidate</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Name</th><th>Specialty</th><th>Expected ETB</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${cands.map(c => `<tr>
        <td><strong>${esc(c.full_name)}</strong><div class="small muted">${esc(c.email)}</div></td>
        <td>${esc(c.specialty)}</td><td>${money(c.expected_salary)}</td><td>${statusBadge(c.status)}</td>
        <td><button class="btn btn-primary btn-sm" onclick="openReferModal(${c.id}, '${esc(c.full_name)}')">Refer to Job</button></td>
      </tr>`).join('') || '<tr><td colspan="5" class="muted">No candidates yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openCandModal() {
  openModal('Add Candidate', `<form onsubmit="saveCand(event)">
    <div class="form-group"><label>Full Name *</label><input id="c-name" required /></div>
    <div class="form-group"><label>Email *</label><input id="c-email" type="email" required /></div>
    <div class="form-group"><label>Specialty</label><input id="c-spec" placeholder="Java Developer, Accountant..." /></div>
    <div class="form-group"><label>Expected Salary (ETB)</label><input id="c-sal" type="number" value="50000" /></div>
    <button type="submit" class="btn btn-primary">Save</button>
  </form>`);
}
async function saveCand(e) {
  e.preventDefault();
  await api('/agency/candidates', { method: 'POST', body: { full_name: document.getElementById('c-name').value, email: document.getElementById('c-email').value, specialty: document.getElementById('c-spec').value, expected_salary: document.getElementById('c-sal').value } });
  closeModal(); toast('Candidate added.'); openTab('talent');
}
function openReferModal(candId, name) {
  const opts = (window._agencyJobs || []).map(j => `<option value="${j.id}">${esc(j.title)} — ${esc(j.organization_name)}</option>`).join('');
  openModal(`Refer ${name}`, `<form onsubmit="referCand(event, ${candId})">
    <div class="form-group"><label>Select Open Job</label><select id="ref-job">${opts}</select></div>
    <button type="submit" class="btn btn-primary">Submit Referral</button>
  </form>`);
}
async function referCand(e, candId) {
  e.preventDefault();
  await api('/agency/refer', { method: 'POST', body: { candidate_id: candId, job_id: Number(document.getElementById('ref-job').value) } });
  closeModal(); toast('Candidate referred!'); openTab('talent');
}

// ---------- PROCUREMENT & E-BIDDING CONSOLE ----------
async function renderManageTenders(box) {
  const tenders = await api('/tenders?mine=1');
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>Electronic Tenders (${tenders.length})</h3><button class="btn btn-outline btn-sm" onclick="downloadCsv('tenders')">Export CSV</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Ref</th><th>Title</th><th>Budget (ETB)</th><th>Vault / Bids</th><th>Deadline</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${tenders.map(t => `<tr>
        <td class="mono">${esc(t.ref_code)}</td>
        <td><strong>${esc(t.title)}</strong><div class="small muted">${esc(t.entity_name)}</div></td>
        <td>${money(t.budget)}</td>
        <td>${t.is_sealed ? 'Sealed' : 'Opened'} (${t.bid_count})</td>
        <td>${esc(t.deadline)}</td><td>${statusBadge(t.status)}</td>
        <td><button class="btn btn-primary btn-sm" onclick="openTenderConsole(${t.id})">Manage Bids</button></td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">No tenders yet.</td></tr>'}</tbody>
    </table></div></div>`;
}

async function openTenderConsole(id) {
  const { tender, bids } = await api(`/tenders/${id}/bids`);
  const rows = bids.map(b => tender.is_sealed ? `
    <tr>
      <td class="mono">${esc(b.receipt_code)}</td><td>${esc(b.supplier_name)}</td>
      <td class="mono">${esc(b.bid_hash.slice(0, 18))}…</td><td>${statusBadge(b.status)}</td>
      <td class="muted">HIDDEN (SEALED)</td>
    </tr>` : `
    <tr>
      <td><strong>#${b.rank_no || '—'}</strong></td>
      <td>${esc(b.supplier_name)}<div class="mono muted">${esc(b.receipt_code)}</div></td>
      <td>${b.hash_verified ? '<span class="badge badge-open">SHA-256 OK</span>' : '<span class="badge badge-rejected">Tampered</span>'}</td>
      <td class="money">${money(b.bid_amount)}</td>
      <td>${b.tech_score ?? '—'} / ${b.fin_score ?? '—'} = <strong>${b.total_score ?? '—'}%</strong></td>
      <td>${tender.status !== 'AWARDED' ? `<div class="flex">
        <button class="btn btn-outline btn-sm" onclick="scoreBidModal(${b.id}, ${id}, '${esc(b.supplier_name)}')">Score</button>
        <button class="btn btn-primary btn-sm" onclick="awardBid(${id}, ${b.id})">Award</button>
      </div>` : statusBadge(b.status)}</td>
    </tr>`).join('') || '<tr><td colspan="6" class="muted">No bids submitted.</td></tr>';

  openModal(`Tender Console — ${tender.ref_code}`, `
    <div class="alert ${tender.is_sealed ? 'alert-warn' : 'alert-ok'}">
      <strong>${tender.is_sealed ? 'Vault SEALED:' : 'Vault OPENED:'}</strong>
      ${tender.is_sealed
        ? 'Bid prices are AES-256-GCM encrypted and hidden until you unseal.'
        : 'All bids decrypted and checked with SHA-256! Enter technical scores, then click Award on the winner.'}
      ${tender.is_sealed && bids.length ? `<div class="mt-2"><button class="btn btn-amber btn-sm" onclick="unsealTender(${tender.id})">Open (Unseal) All Bids Now</button></div>` : ''}
    </div>
    <div class="table-wrap"><table>
      <thead>${tender.is_sealed ? '<tr><th>Receipt</th><th>Bidder</th><th>SHA-256</th><th>Status</th><th>Price</th></tr>' : '<tr><th>Rank</th><th>Bidder</th><th>Integrity</th><th>Bid (ETB)</th><th>Scores (T/F=Tot)</th><th>Action</th></tr>'}</thead>
      <tbody>${rows}</tbody>
    </table></div>
    ${tender.award_letter ? `<h4 class="mt-3">Official Award Letter</h4><div class="letter-box">${esc(tender.award_letter)}</div>` : ''}
  `);
}

async function unsealTender(id) {
  const r = await api(`/tenders/${id}/open`, { method: 'POST' });
  toast(`Unsealed ${r.opened} bid(s) — ${r.verified} passed SHA-256 check!`);
  openTenderConsole(id);
  openTab('tenders');
}
function scoreBidModal(bidId, tenderId, name) {
  openModal(`Score Technical Proposal — ${name}`, `<form onsubmit="saveBidScore(event, ${bidId}, ${tenderId})">
    <div class="form-group"><label>Technical Score (0–100)</label><input id="sc-val" type="number" min="0" max="100" value="85" required /></div>
    <button type="submit" class="btn btn-primary">Save Score &amp; Rank</button>
  </form>`);
}
async function saveBidScore(e, bidId, tenderId) {
  e.preventDefault();
  await api(`/bids/${bidId}/score`, { method: 'POST', body: { tech_score: Number(document.getElementById('sc-val').value) } });
  toast('Bid scored and ranked!');
  openTenderConsole(tenderId);
}
async function awardBid(tenderId, bidId) {
  if (!confirm('Accept this bid and issue the official Letter of Award?')) return;
  await api(`/tenders/${tenderId}/award`, { method: 'POST', body: { bid_id: bidId } });
  toast('Tender awarded! Official letter issued.');
  openTenderConsole(tenderId);
  openTab('tenders');
}

function renderNewTenderForm(box) {
  box.innerHTML = `<div class="card" style="max-width:720px;">
    <h3 class="mb-2">Publish New Electronic Tender</h3>
    <form onsubmit="createTender(event)">
      <div class="form-group"><label>Tender Title *</label><input id="nt-title" required /></div>
      <div class="form-row">
        <div class="form-group"><label>Type</label><select id="nt-type"><option>GOODS</option><option>WORKS</option><option>SERVICES</option><option>CONSULTING</option></select></div>
        <div class="form-group"><label>Region</label><select id="nt-reg"><option>Addis Ababa</option><option>Oromia</option><option>Amhara</option><option>Sidama</option></select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Estimated Budget (ETB) *</label><input id="nt-budget" type="number" required value="5000000" /></div>
        <div class="form-group"><label>Bid Security (ETB)</label><input id="nt-sec" type="number" value="100000" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Technical Weight (%)</label><input id="nt-tw" type="number" value="70" /></div>
        <div class="form-group"><label>Financial Weight (%)</label><input id="nt-fw" type="number" value="30" /></div>
      </div>
      <div class="form-group"><label>Deadline *</label><input id="nt-dl" type="date" required value="2027-03-15" /></div>
      <div class="form-group"><label>Description *</label><textarea id="nt-desc" required></textarea></div>
      <button type="submit" class="btn btn-primary">Publish Sealed Tender</button>
    </form>
  </div>`;
}
async function createTender(e) {
  e.preventDefault();
  try {
    await api('/tenders', { method: 'POST', body: {
      title: document.getElementById('nt-title').value, procurement_type: document.getElementById('nt-type').value,
      region: document.getElementById('nt-reg').value, budget: document.getElementById('nt-budget').value,
      bid_security: document.getElementById('nt-sec').value, tech_weight: document.getElementById('nt-tw').value,
      fin_weight: document.getElementById('nt-fw').value, deadline: document.getElementById('nt-dl').value,
      description: document.getElementById('nt-desc').value
    }});
    toast('Electronic tender published!');
    openTab('tenders');
  } catch (err) { toast(err.message, true); }
}

// ---------- SUPPLIER VIEW ----------
async function renderSupplierBids(box) {
  const bids = await api('/bids/mine');
  window._myBids = bids;
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>My Sealed Bids &amp; Receipts (${bids.length})</h3><a href="/tenders.html" class="btn btn-amber btn-sm">Browse Open Tenders</a></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Receipt</th><th>Tender</th><th>Bid Price (ETB)</th><th>SHA-256</th><th>Rank / Score</th><th>Status</th><th>Letter</th></tr></thead>
      <tbody>${bids.map(b => `<tr>
        <td class="mono">${esc(b.receipt_code)}</td>
        <td><strong>${esc(b.tender_title)}</strong><div class="small muted">${esc(b.entity_name)}</div></td>
        <td>${b.is_opened ? `<span class="money">${money(b.bid_amount)}</span>` : '<span class="badge badge-sealed">Encrypted</span>'}</td>
        <td class="mono">${esc(b.bid_hash.slice(0, 14))}…</td>
        <td>${b.total_score ? `#${b.rank_no} (${b.total_score}%)` : '—'}</td>
        <td>${statusBadge(b.status)}</td>
        <td>${b.status === 'AWARDED' && b.award_letter ? `<button class="btn btn-primary btn-sm" onclick="viewAwardLetter(${b.id})">View Letter</button>` : '—'}</td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">No bids yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function viewAwardLetter(bidId) {
  const b = (window._myBids || []).find(x => x.id === bidId);
  if (b) openModal('Official Award Letter', `<div class="letter-box">${esc(b.award_letter)}</div>`);
}

// ---------- ADMIN VIEWS ----------
async function renderAdminUsers(box) {
  const users = await api('/admin/users');
  box.innerHTML = `<div class="card">
    <h3 class="mb-2">All Users &amp; Verification Queue (${users.length})</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Name / Org</th><th>Email</th><th>Role</th><th>TIN / License</th><th>Verified</th><th>Action</th></tr></thead>
      <tbody>${users.map(u => `<tr>
        <td><strong>${esc(u.full_name)}</strong>${u.organization_name ? `<div class="small muted">${esc(u.organization_name)}</div>` : ''}</td>
        <td>${esc(u.email)}</td>
        <td><span class="badge">${esc(u.role)}</span></td>
        <td class="mono">${esc(u.tin_number || '—')}</td>
        <td>${u.verified ? '<span class="badge badge-open">Verified</span>' : '<span class="badge badge-sealed">Pending</span>'}</td>
        <td><div class="flex">
          ${!u.verified ? `<button class="btn btn-primary btn-sm" onclick="verifyUser(${u.id}, true)">Approve</button>` : ''}
          ${u.role !== 'ADMIN' ? `<button class="btn btn-outline btn-sm" onclick="toggleActive(${u.id}, ${!u.active})">${u.active ? 'Suspend' : 'Activate'}</button>` : ''}
        </div></td>
      </tr>`).join('')}</tbody>
    </table></div></div>`;
}
async function verifyUser(id, v) { await api('/admin/users/' + id, { method: 'PATCH', body: { verified: v } }); toast('Organization verified!'); openTab('admin-users'); }
async function toggleActive(id, a) { await api('/admin/users/' + id, { method: 'PATCH', body: { active: a } }); toast(a ? 'Activated.' : 'Suspended.'); openTab('admin-users'); }

async function renderAdminAudit(box) {
  const logs = await api('/admin/audit');
  box.innerHTML = `
    <div class="card mb-3">
      <h3 class="mb-2">Download Reports (CSV)</h3>
      <div class="flex">
        <button class="btn btn-primary btn-sm" onclick="downloadCsv('jobs')">Jobs CSV</button>
        <button class="btn btn-primary btn-sm" onclick="downloadCsv('tenders')">Tenders CSV</button>
        <button class="btn btn-primary btn-sm" onclick="downloadCsv('payroll')">ETB Payroll CSV</button>
        <button class="btn btn-outline btn-sm" onclick="downloadCsv('audit')">Audit Logs CSV</button>
      </div>
    </div>
    <div class="card"><h3 class="mb-2">Recent Security &amp; Activity Logs (${logs.length})</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>User</th><th>Role</th><th>Action</th><th>Details</th><th>Time</th></tr></thead>
        <tbody>${logs.map(l => `<tr>
          <td>${l.id}</td><td>${esc(l.user_email)}</td><td><span class="badge">${esc(l.user_role)}</span></td>
          <td class="mono">${esc(l.action)}</td><td class="small muted">${esc(l.details)}</td><td class="small">${esc(l.created_at)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
}
