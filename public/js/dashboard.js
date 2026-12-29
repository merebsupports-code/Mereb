// =====================================================================
// AddisBridge — Full Role Dashboard, Real Security, PDFs & Easy Features
// =====================================================================
renderNav('');

let activeTab = '';
let user = getUser();
if (!user) {
  location.href = '/login.html';
} else {
  refreshHeader();
  loadMyStats();
  initDashboard();
}

function refreshHeader() {
  document.getElementById('dash-title').textContent = `Welcome, ${user.full_name}`;
  document.getElementById('dash-sub').textContent = `${user.organization_name ? user.organization_name + ' · ' : ''}Role: ${user.role.replace('_', ' ')} · Currency: ETB`;
  document.getElementById('pending-banner').innerHTML = !user.verified
    ? `<div class="alert alert-warn"><strong>Pending Verification:</strong> Your organization is awaiting administrator approval.</div>` : '';
}

async function loadMyStats() {
  try {
    const stats = await api('/my-stats');
    document.getElementById('dash-stats').innerHTML = stats.map(s => `
      <div class="card stat-card"><div class="stat-label">${esc(s.label)}</div><div class="stat-value">${s.value}</div></div>
    `).join('');
  } catch {}
}

function getTabsForRole(role) {
  let tabs = [];
  if (role === 'JOB_SEEKER') tabs = [
    ['apps', 'My Applications'],
    ['contracts', 'Offers & Contracts'],
    ['hr', 'Leave, Attendance & Payslips'],
    ['saved', 'Saved Items']
  ];
  else if (role === 'EMPLOYER') tabs = [
    ['jobs', 'Manage Jobs'],
    ['apps', 'Applicants & Interviews'],
    ['hr', 'Contracts, Leave, Attendance & Payroll']
  ];
  else if (role === 'AGENCY') tabs = [
    ['talent', 'Talent Pool & Referrals'],
    ['jobs', 'Manage Jobs'],
    ['apps', 'Applicants']
  ];
  else if (role === 'PROCUREMENT') tabs = [
    ['tenders', 'Manage Tenders & Unseal'],
    ['new-tender', 'Publish Tender']
  ];
  else if (role === 'SUPPLIER') tabs = [
    ['bids', 'My Sealed Bids & Awards'],
    ['saved', 'Saved Tenders']
  ];
  else tabs = [ // ADMIN
    ['admin-users', 'Users & Verifications'],
    ['jobs', 'All Jobs'],
    ['tenders', 'All Tenders'],
    ['admin-audit', 'Reports & Audit Logs']
  ];

  tabs.push(['notifications', 'Notifications']);
  tabs.push(['profile', 'Profile & Security']);
  return tabs;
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
    if (id === 'saved') return renderSaved(box);
    if (id === 'notifications') return renderNotifications(box);
    if (id === 'profile') return renderProfile(box);
    if (id === 'admin-users') return renderAdminUsers(box);
    if (id === 'admin-audit') return renderAdminAudit(box);
  } catch (err) {
    box.innerHTML = `<div class="alert alert-warn">${esc(err.message)}</div>`;
  }
}

// ---------- PROFILE, REAL CHANGE PASSWORD & SESSIONS (ALL ROLES) ----------
async function renderProfile(box) {
  const [me, sessions] = await Promise.all([api('/me'), api('/sessions')]);
  user = me;
  saveSession(getToken(), me);
  refreshHeader();

  box.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h3 class="mb-2">Edit Profile</h3>
        <form onsubmit="saveProfile(event)">
          <div class="form-row">
            <div class="form-group"><label>Full Name *</label><input id="p-name" value="${esc(me.full_name)}" required /></div>
            <div class="form-group"><label>Phone</label><input id="p-phone" value="${esc(me.phone || '')}" /></div>
          </div>
          <div class="form-group"><label>Email (read-only)</label><input value="${esc(me.email)}" disabled /></div>
          <div class="form-group"><label>Organization Name</label><input id="p-org" value="${esc(me.organization_name || '')}" /></div>
          <div class="form-row">
            <div class="form-group"><label>TIN Number</label><input id="p-tin" value="${esc(me.tin_number || '')}" /></div>
            <div class="form-group"><label>Trade License</label><input id="p-lic" value="${esc(me.license_no || '')}" /></div>
          </div>
          <div class="form-group"><label>Region</label>
            <select id="p-reg">${['Addis Ababa','Oromia','Amhara','Sidama','Tigray','Dire Dawa'].map(r => `<option ${me.region === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Skills (comma separated)</label><input id="p-skills" value="${esc(me.skills || '')}" /></div>
          <div class="form-group"><label>Short Bio / About</label><textarea id="p-bio">${esc(me.bio || '')}</textarea></div>
          <button type="submit" class="btn btn-primary">Save Profile Changes</button>
        </form>
      </div>

      <div>
        <div class="card mb-3">
          <h3 class="mb-2">Change Password</h3>
          <p class="muted small mb-2">Requires your current password and automatically signs out other devices.</p>
          <form onsubmit="changePassword(event)">
            <div class="form-group"><label>Current Password *</label>
              <div class="pw-wrap"><input id="cp-old" type="password" autocomplete="current-password" required /><button type="button" class="pw-toggle" onclick="togglePw('cp-old', this)">Show</button></div>
            </div>
            <div class="form-group"><label>New Password (min 6) *</label>
              <div class="pw-wrap"><input id="cp-new" type="password" minlength="6" autocomplete="new-password" required /><button type="button" class="pw-toggle" onclick="togglePw('cp-new', this)">Show</button></div>
            </div>
            <div class="form-group"><label>Confirm New Password *</label>
              <input id="cp-new2" type="password" minlength="6" autocomplete="new-password" required />
            </div>
            <button type="submit" class="btn btn-amber">Update Password</button>
          </form>
        </div>

        <div class="card">
          <div class="flex between mb-2"><h3>Active Sessions (${sessions.length})</h3><button class="btn btn-outline btn-sm" onclick="revokeOtherSessions()">Sign Out Other Devices</button></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Device</th><th>Status</th><th>Signed In</th></tr></thead>
            <tbody>${sessions.map(s => `<tr><td class="small">${esc(s.device_info)}</td><td>${s.current ? '<span class="badge badge-open">This Device</span>' : '<span class="badge">Active</span>'}</td><td class="small muted">${esc(String(s.created_at).slice(0, 16))}</td></tr>`).join('')}</tbody>
          </table></div>
        </div>
      </div>
    </div>`;
}

async function saveProfile(e) {
  e.preventDefault();
  const updated = await api('/profile', { method: 'PUT', body: {
    full_name: document.getElementById('p-name').value.trim(),
    phone: document.getElementById('p-phone').value.trim(),
    organization_name: document.getElementById('p-org').value.trim(),
    tin_number: document.getElementById('p-tin').value.trim(),
    license_no: document.getElementById('p-lic').value.trim(),
    region: document.getElementById('p-reg').value,
    skills: document.getElementById('p-skills').value.trim(),
    bio: document.getElementById('p-bio').value.trim()
  }});
  user = updated;
  saveSession(getToken(), updated);
  refreshHeader();
  toast('Profile updated successfully!');
}

async function changePassword(e) {
  e.preventDefault();
  const np = document.getElementById('cp-new').value;
  if (np !== document.getElementById('cp-new2').value) return toast('New passwords do not match.', true);
  try {
    const r = await api('/change-password', { method: 'PUT', body: { current_password: document.getElementById('cp-old').value, new_password: np } });
    toast(`Password changed! Signed out ${r.revokedSessions} other device(s).`);
    openTab('profile');
  } catch (err) { toast(err.message, true); }
}

async function revokeOtherSessions() {
  const r = await api('/sessions/revoke-others', { method: 'POST' });
  toast(`Signed out ${r.revoked} other device(s).`);
  openTab('profile');
}

// ---------- NOTIFICATIONS & SAVED BOOKMARKS ----------
async function renderNotifications(box) {
  const data = await api('/notifications');
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>Notifications (${data.unread} unread)</h3><button class="btn btn-outline btn-sm" onclick="markAllRead()">Mark All Read</button></div>
    ${data.items.map(n => `<div class="alert ${n.is_read ? '' : 'alert-ok'}"><div class="flex between"><div><strong>${esc(n.title)}</strong><div class="small mt-1">${esc(n.message)}</div><div class="small muted mt-1">${esc(String(n.created_at).slice(0, 16))}</div></div>${!n.is_read ? `<button class="btn btn-outline btn-sm" onclick="markOneRead(${n.id})">Mark Read</button>` : ''}</div></div>`).join('') || '<p class="muted">No notifications yet.</p>'}
  </div>`;
}
async function markAllRead() { await api('/notifications/read-all', { method: 'POST' }); renderNav(''); loadMyStats(); openTab('notifications'); }
async function markOneRead(id) { await api(`/notifications/${id}/read`, { method: 'PATCH' }); renderNav(''); loadMyStats(); openTab('notifications'); }

async function renderSaved(box) {
  const s = await api('/saved');
  box.innerHTML = `
    <div class="card mb-3"><h3 class="mb-2">Saved Jobs (${s.jobs.length})</h3>
      ${s.jobs.map(j => `<div class="alert"><div class="flex between"><div><strong>${esc(j.title)}</strong><div class="small muted">${esc(j.organization_name)} · ${money(j.salary_min)}–${money(j.salary_max)}/mo</div></div><div class="flex"><a href="/jobs.html?q=${encodeURIComponent(j.title)}" class="btn btn-primary btn-sm">Open</a><button class="btn btn-outline btn-sm" onclick="toggleSaveItem('JOB', ${j.id});openTab('saved');">Remove</button></div></div></div>`).join('') || '<p class="muted">No saved jobs.</p>'}
    </div>
    <div class="card"><h3 class="mb-2">Saved Tenders (${s.tenders.length})</h3>
      ${s.tenders.map(t => `<div class="alert"><div class="flex between"><div><strong>${esc(t.title)}</strong><div class="small muted">${esc(t.ref_code)} · ${money(t.budget)}</div></div><div class="flex"><a href="/tenders.html?id=${t.id}" class="btn btn-amber btn-sm">Open</a><button class="btn btn-outline btn-sm" onclick="toggleSaveItem('TENDER', ${t.id});openTab('saved');">Remove</button></div></div></div>`).join('') || '<p class="muted">No saved tenders.</p>'}
    </div>`;
}

// ---------- JOB SEEKER VIEWS ----------
async function renderSeekerApps(box) {
  const apps = await api('/applications');
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>My Applications (${apps.length})</h3><a href="/jobs.html" class="btn btn-primary btn-sm">Browse Jobs</a></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Job</th><th>Organization</th><th>Expected ETB</th><th>Interview</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${apps.map(a => `<tr>
        <td><strong>${esc(a.job_title)}</strong></td><td>${esc(a.organization_name)}</td>
        <td>${money(a.expected_salary)}</td><td>${esc(a.interview_date || '—')}${a.interview_notes ? `<div class="small muted">${esc(a.interview_notes)}</div>` : ''}</td>
        <td>${statusBadge(a.status)}</td>
        <td>${['SUBMITTED','SHORTLISTED'].includes(a.status) ? `<button class="btn btn-outline btn-sm" onclick="withdrawApp(${a.id})">Withdraw</button>` : '—'}</td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">No applications yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function withdrawApp(id) {
  if (!confirm('Withdraw this application?')) return;
  await api(`/applications/${id}/withdraw`, { method: 'POST' });
  toast('Application withdrawn.'); openTab('apps');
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
          <div class="flex">
            <button class="btn btn-outline btn-sm" onclick="downloadPdf('contract/${c.id}')">Contract PDF</button>
            ${c.status === 'OFFER_SENT' ? `<button class="btn btn-primary btn-sm" onclick="respondOffer(${c.id}, 'ACCEPT')">Accept &amp; Sign</button><button class="btn btn-outline btn-sm" onclick="respondOffer(${c.id}, 'DECLINE')">Decline</button>` : ''}
          </div>
        </div>
      </div>`).join('') || '<p class="muted">No offers or contracts yet.</p>'}
  </div>`;
}
async function respondOffer(id, decision) {
  await api(`/contracts/${id}/respond`, { method: 'POST', body: { decision } });
  toast(decision === 'ACCEPT' ? 'Offer accepted and signed!' : 'Offer declined.');
  loadMyStats(); openTab('contracts');
}

async function renderSeekerHr(box) {
  const [contracts, leaves, att, pays] = await Promise.all([api('/contracts'), api('/leave'), api('/attendance'), api('/payroll')]);
  const active = contracts.filter(c => c.status === 'ACTIVE');
  box.innerHTML = `
    <div class="grid-2 mb-3">
      <div class="card">
        <div class="flex between mb-2"><h3>Leave Requests</h3>${active.length ? `<button class="btn btn-primary btn-sm" onclick="openLeaveModal(${active[0].id})">+ Request Leave</button>` : ''}</div>
        <div class="table-wrap"><table>
          <thead><tr><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th></tr></thead>
          <tbody>${leaves.map(l => `<tr><td>${esc(l.leave_type)}</td><td class="small">${esc(l.start_date)} to ${esc(l.end_date)}</td><td>${esc(l.reason)}</td><td>${statusBadge(l.status)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No leave requests.</td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="card"><h3 class="mb-2">Attendance History</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Date</th><th>Status</th><th>Notes</th></tr></thead>
          <tbody>${att.map(a => `<tr><td>${esc(a.work_date)}</td><td>${statusBadge(a.status)}</td><td class="small muted">${esc(a.notes || '—')}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No records yet.</td></tr>'}</tbody>
        </table></div>
      </div>
    </div>
    <div class="card">
      <div class="flex between mb-2"><h3>ETB Monthly Payslips</h3><div class="flex"><button class="btn btn-primary btn-sm" onclick="downloadPdf('payroll')">Download PDF Report</button><button class="btn btn-outline btn-sm" onclick="downloadCsv('payroll')">CSV</button></div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Month</th><th>Gross</th><th>Allowance</th><th>Tax</th><th>Pension 7%</th><th>Net Pay</th><th>Payslip</th></tr></thead>
        <tbody>${pays.map(p => `<tr>
          <td class="mono">${esc(p.pay_month)}</td><td>${money(p.gross_salary)}</td><td>${money(p.allowance)}</td>
          <td style="color:var(--red);">-${money(p.income_tax)}</td><td>-${money(p.pension)}</td>
          <td class="money">${money(p.net_pay)}</td>
          <td><button class="btn btn-outline btn-sm" onclick="downloadPdf('payslip/${p.id}')">PDF Slip</button></td>
        </tr>`).join('') || '<tr><td colspan="7" class="muted">No payslips yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}
function openLeaveModal(contractId) {
  openModal('Request Leave', `<form onsubmit="submitLeave(event, ${contractId})">
    <div class="form-group"><label>Leave Type</label><select id="lv-type"><option>ANNUAL</option><option>SICK</option><option>FAMILY</option></select></div>
    <div class="form-row"><div class="form-group"><label>Start *</label><input id="lv-s" type="date" required /></div><div class="form-group"><label>End *</label><input id="lv-e" type="date" required /></div></div>
    <div class="form-group"><label>Reason *</label><textarea id="lv-r" required></textarea></div>
    <button type="submit" class="btn btn-primary">Submit Request</button>
  </form>`);
}
async function submitLeave(e, contractId) {
  e.preventDefault();
  await api('/leave', { method: 'POST', body: { contract_id: contractId, leave_type: document.getElementById('lv-type').value, start_date: document.getElementById('lv-s').value, end_date: document.getElementById('lv-e').value, reason: document.getElementById('lv-r').value } });
  closeModal(); toast('Leave requested!'); openTab('hr');
}

// ---------- EMPLOYER & AGENCY ----------
async function renderManageJobs(box) {
  const jobs = await api('/jobs?mine=1');
  window._myJobs = jobs;
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2">
      <h3>Manage Jobs (${jobs.length})</h3>
      <div class="flex"><button class="btn btn-outline btn-sm" onclick="downloadPdf('jobs')">PDF Report</button><button class="btn btn-outline btn-sm" onclick="downloadCsv('jobs')">CSV</button><button class="btn btn-primary btn-sm" onclick="openJobModal()">+ Post Job</button></div>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Ref</th><th>Title</th><th>Region</th><th>Salary ETB</th><th>Apps</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${jobs.map(j => `<tr>
        <td class="mono">${esc(j.ref_code)}</td>
        <td><strong>${esc(j.title)}</strong><div class="small muted">${esc(j.organization_name)} · Due ${esc(j.deadline)}</div></td>
        <td>${esc(j.region)}</td><td>${money(j.salary_min)}–${money(j.salary_max)}</td>
        <td>${j.app_count}</td><td>${statusBadge(j.status)}</td>
        <td><div class="flex">
          <button class="btn btn-outline btn-sm" onclick="openJobModal(${j.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteJob(${j.id})">Delete</button>
        </div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">No jobs yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openJobModal(jobId = null) {
  const j = jobId ? (window._myJobs || []).find(x => x.id === jobId) : {};
  openModal(jobId ? `Edit Job — ${j.ref_code}` : 'Post New Job Vacancy', `<form onsubmit="saveJob(event, ${jobId || 'null'})">
    <div class="form-group"><label>Job Title *</label><input id="j-title" value="${esc(j.title || '')}" required /></div>
    <div class="form-row">
      <div class="form-group"><label>Category</label><input id="j-cat" value="${esc(j.category || 'Software & IT')}" /></div>
      <div class="form-group"><label>Job Type</label><select id="j-type">${['FULL_TIME','PART_TIME','CONTRACT','INTERNSHIP'].map(v => `<option value="${v}" ${j.job_type === v ? 'selected' : ''}>${v.replace('_', ' ')}</option>`).join('')}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Region</label><select id="j-reg">${['Addis Ababa','Oromia','Amhara','Sidama','Tigray','Dire Dawa'].map(r => `<option ${j.region === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
      <div class="form-group"><label>Deadline *</label><input id="j-dl" type="date" value="${esc(j.deadline || '2027-03-01')}" required /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Min Salary (ETB/mo)</label><input id="j-min" type="number" value="${j.salary_min || 35000}" /></div>
      <div class="form-group"><label>Max Salary (ETB/mo)</label><input id="j-max" type="number" value="${j.salary_max || 55000}" /></div>
    </div>
    ${jobId ? `<div class="form-group"><label>Status</label><select id="j-status"><option value="OPEN" ${j.status === 'OPEN' ? 'selected' : ''}>OPEN</option><option value="CLOSED" ${j.status === 'CLOSED' ? 'selected' : ''}>CLOSED</option></select></div>` : ''}
    <div class="form-group"><label>Skills (comma separated)</label><input id="j-skills" value="${esc(j.skills || '')}" /></div>
    <div class="form-group"><label>Description *</label><textarea id="j-desc" required>${esc(j.description || '')}</textarea></div>
    <button type="submit" class="btn btn-primary">${jobId ? 'Save Changes' : 'Publish Job'}</button>
  </form>`);
}
async function saveJob(e, jobId) {
  e.preventDefault();
  const body = {
    title: document.getElementById('j-title').value, category: document.getElementById('j-cat').value,
    job_type: document.getElementById('j-type').value, region: document.getElementById('j-reg').value,
    deadline: document.getElementById('j-dl').value, salary_min: document.getElementById('j-min').value,
    salary_max: document.getElementById('j-max').value, skills: document.getElementById('j-skills').value,
    description: document.getElementById('j-desc').value,
    status: document.getElementById('j-status')?.value
  };
  await api(jobId ? '/jobs/' + jobId : '/jobs', { method: jobId ? 'PUT' : 'POST', body });
  closeModal(); toast(jobId ? 'Job updated!' : 'Job published!'); loadMyStats(); openTab('jobs');
}
async function deleteJob(id) {
  if (!confirm('Delete this job?')) return;
  await api('/jobs/' + id, { method: 'DELETE' });
  toast('Job deleted.'); loadMyStats(); openTab('jobs');
}

async function renderEmployerApps(box) {
  const apps = await api('/applications');
  box.innerHTML = `<div class="card"><h3 class="mb-2">Applicants &amp; Interviews (${apps.length})</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Candidate</th><th>Job</th><th>Expected ETB</th><th>Interview</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${apps.map(a => `<tr>
        <td><strong>${esc(a.candidate_name)}</strong><div class="small muted">${esc(a.candidate_email)}</div></td>
        <td>${esc(a.job_title)}</td><td>${money(a.expected_salary)}</td>
        <td class="small">${esc(a.interview_date || '—')}</td><td>${statusBadge(a.status)}</td>
        <td><div class="flex">
          <button class="btn btn-outline btn-sm" onclick="setAppStatus(${a.id}, 'SHORTLISTED')">Shortlist</button>
          <button class="btn btn-outline btn-sm" onclick="openInterviewModal(${a.id})">Schedule Interview</button>
          ${a.applicant_id && !['OFFERED','HIRED'].includes(a.status) ? `<button class="btn btn-primary btn-sm" onclick="openOfferModal(${a.id}, ${a.applicant_id}, '${esc(a.job_title)}', ${a.expected_salary || 50000})">Send Offer</button>` : ''}
        </div></td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">No applications yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function setAppStatus(id, status) { await api('/applications/' + id, { method: 'PATCH', body: { status } }); toast('Updated to ' + status); openTab('apps'); }
function openInterviewModal(appId) {
  openModal('Schedule Interview', `<form onsubmit="saveInterview(event, ${appId})">
    <div class="form-group"><label>Interview Date &amp; Time *</label><input id="iv-dt" type="datetime-local" required /></div>
    <div class="form-group"><label>Location / Meeting Link</label><input id="iv-note" placeholder="Head Office Room 204 or Meet link" /></div>
    <button type="submit" class="btn btn-primary">Send Interview Invite</button>
  </form>`);
}
async function saveInterview(e, appId) {
  e.preventDefault();
  await api('/applications/' + appId, { method: 'PATCH', body: { status: 'INTERVIEW', interview_date: document.getElementById('iv-dt').value.replace('T', ' '), interview_notes: document.getElementById('iv-note').value } });
  closeModal(); toast('Interview scheduled & candidate notified!'); openTab('apps');
}
function openOfferModal(appId, empId, title, sal) {
  openModal('Send ETB Job Offer', `<form onsubmit="sendOffer(event, ${appId}, ${empId})">
    <div class="form-group"><label>Position Title</label><input id="of-title" value="${esc(title)}" required /></div>
    <div class="form-row"><div class="form-group"><label>Monthly Salary (ETB)</label><input id="of-sal" type="number" value="${sal}" required /></div><div class="form-group"><label>Allowance (ETB)</label><input id="of-all" type="number" value="5000" /></div></div>
    <div class="form-group"><label>Start Date</label><input id="of-date" type="date" value="2027-02-01" required /></div>
    <button type="submit" class="btn btn-primary">Send Formal Offer</button>
  </form>`);
}
async function sendOffer(e, appId, empId) {
  e.preventDefault();
  await api('/contracts', { method: 'POST', body: { application_id: appId, employee_id: empId, position_title: document.getElementById('of-title').value, monthly_salary: document.getElementById('of-sal').value, allowance: document.getElementById('of-all').value, start_date: document.getElementById('of-date').value } });
  closeModal(); toast('ETB job offer sent!'); openTab('apps');
}

async function renderEmployerHr(box) {
  const [contracts, leaves, att, pays] = await Promise.all([api('/contracts'), api('/leave'), api('/attendance'), api('/payroll')]);
  const active = contracts.filter(c => c.status === 'ACTIVE');
  box.innerHTML = `
    <div class="card mb-3">
      <div class="flex between mb-2"><h3>Employees &amp; Contracts (${contracts.length})</h3>
        ${active.length ? `<div class="flex"><button class="btn btn-outline btn-sm" onclick="openAttModal(${active[0].id})">+ Log Attendance</button><button class="btn btn-primary btn-sm" onclick="openPayModal(${active[0].id})">+ Issue ETB Payroll</button></div>` : ''}
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Code</th><th>Employee</th><th>Position</th><th>Base ETB</th><th>Allowance</th><th>Status</th><th>PDF</th></tr></thead>
        <tbody>${contracts.map(c => `<tr><td class="mono">${esc(c.contract_code)}</td><td>${esc(c.employee_name)}</td><td>${esc(c.position_title)}</td><td>${money(c.monthly_salary)}</td><td>${money(c.allowance)}</td><td>${statusBadge(c.status)}</td><td><button class="btn btn-outline btn-sm" onclick="downloadPdf('contract/${c.id}')">PDF</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">No contracts.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="grid-2 mb-3">
      <div class="card"><h3 class="mb-2">Leave Requests</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Employee</th><th>Dates</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${leaves.map(l => `<tr><td>${esc(l.employee_name)}<div class="small muted">${esc(l.leave_type)}</div></td><td class="small">${esc(l.start_date)}–${esc(l.end_date)}</td><td>${statusBadge(l.status)}</td><td>${l.status === 'PENDING' ? `<div class="flex"><button class="btn btn-primary btn-sm" onclick="decideLeave(${l.id},'APPROVED')">Approve</button><button class="btn btn-outline btn-sm" onclick="decideLeave(${l.id},'REJECTED')">Reject</button></div>` : '—'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No requests.</td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="card"><h3 class="mb-2">Recent Attendance</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Employee</th><th>Date</th><th>Status</th><th>Notes</th></tr></thead>
          <tbody>${att.slice(0, 8).map(a => `<tr><td>${esc(a.employee_name)}</td><td class="small">${esc(a.work_date)}</td><td>${statusBadge(a.status)}</td><td class="small muted">${esc(a.notes || '—')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No logs.</td></tr>'}</tbody>
        </table></div>
      </div>
    </div>
    <div class="card">
      <div class="flex between mb-2"><h3>ETB Payroll History</h3><div class="flex"><button class="btn btn-primary btn-sm" onclick="downloadPdf('payroll')">PDF Report</button><button class="btn btn-outline btn-sm" onclick="downloadCsv('payroll')">CSV</button></div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Month</th><th>Employee</th><th>Gross</th><th>Tax</th><th>Pension 7%</th><th>Net Pay</th><th>Slip</th></tr></thead>
        <tbody>${pays.map(p => `<tr><td class="mono">${esc(p.pay_month)}</td><td>${esc(p.employee_name)}</td><td>${money(p.gross_salary)}</td><td style="color:var(--red);">-${money(p.income_tax)}</td><td>-${money(p.pension)}</td><td class="money">${money(p.net_pay)}</td><td><button class="btn btn-outline btn-sm" onclick="downloadPdf('payslip/${p.id}')">PDF</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">No payroll slips yet.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}
async function decideLeave(id, status) { await api('/leave/' + id, { method: 'PATCH', body: { status } }); toast('Leave ' + status.toLowerCase()); loadMyStats(); openTab('hr'); }
function openAttModal(contractId) {
  openModal('Log Attendance', `<form onsubmit="saveAtt(event, ${contractId})">
    <div class="form-row"><div class="form-group"><label>Date *</label><input id="at-date" type="date" value="${new Date().toISOString().slice(0, 10)}" required /></div><div class="form-group"><label>Status</label><select id="at-st"><option>PRESENT</option><option>REMOTE</option><option>LATE</option><option>ABSENT</option></select></div></div>
    <div class="form-group"><label>Notes</label><input id="at-note" placeholder="Optional note" /></div>
    <button type="submit" class="btn btn-primary">Save Attendance</button>
  </form>`);
}
async function saveAtt(e, contractId) {
  e.preventDefault();
  await api('/attendance', { method: 'POST', body: { contract_id: contractId, work_date: document.getElementById('at-date').value, status: document.getElementById('at-st').value, notes: document.getElementById('at-note').value } });
  closeModal(); toast('Attendance saved!'); openTab('hr');
}
function openPayModal(contractId) {
  openModal('Issue Monthly ETB Payroll Slip', `<form onsubmit="runPayroll(event, ${contractId})">
    <div class="alert alert-ok">Automatically computes Ethiopian Income Tax (Proc. 979/2016) and 7% Pension!</div>
    <div class="form-group"><label>Pay Month (YYYY-MM)</label><input id="pay-m" value="2026-12" required /></div>
    <button type="submit" class="btn btn-primary">Generate &amp; Issue PDF Slip</button>
  </form>`);
}
async function runPayroll(e, contractId) {
  e.preventDefault();
  await api('/payroll', { method: 'POST', body: { contract_id: contractId, pay_month: document.getElementById('pay-m').value } });
  closeModal(); toast('ETB Payroll issued!'); openTab('hr');
}

// ---------- AGENCY ----------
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
        <td><div class="flex"><button class="btn btn-primary btn-sm" onclick="openReferModal(${c.id}, '${esc(c.full_name)}')">Refer</button><button class="btn btn-danger btn-sm" onclick="delCand(${c.id})">Delete</button></div></td>
      </tr>`).join('') || '<tr><td colspan="5" class="muted">No candidates yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openCandModal() {
  openModal('Add Candidate', `<form onsubmit="saveCand(event)">
    <div class="form-group"><label>Full Name *</label><input id="c-name" required /></div>
    <div class="form-group"><label>Email *</label><input id="c-email" type="email" required /></div>
    <div class="form-group"><label>Specialty</label><input id="c-spec" /></div>
    <div class="form-group"><label>Expected Salary (ETB)</label><input id="c-sal" type="number" value="50000" /></div>
    <button type="submit" class="btn btn-primary">Save</button>
  </form>`);
}
async function saveCand(e) { e.preventDefault(); await api('/agency/candidates', { method: 'POST', body: { full_name: document.getElementById('c-name').value, email: document.getElementById('c-email').value, specialty: document.getElementById('c-spec').value, expected_salary: document.getElementById('c-sal').value } }); closeModal(); toast('Candidate added.'); openTab('talent'); }
async function delCand(id) { if (!confirm('Remove candidate?')) return; await api('/agency/candidates/' + id, { method: 'DELETE' }); openTab('talent'); }
function openReferModal(candId, name) {
  openModal(`Refer ${name}`, `<form onsubmit="referCand(event, ${candId})">
    <div class="form-group"><label>Select Open Job</label><select id="ref-job">${(window._agencyJobs || []).map(j => `<option value="${j.id}">${esc(j.title)} — ${esc(j.organization_name)}</option>`).join('')}</select></div>
    <button type="submit" class="btn btn-primary">Submit Referral</button>
  </form>`);
}
async function referCand(e, candId) { e.preventDefault(); await api('/agency/refer', { method: 'POST', body: { candidate_id: candId, job_id: Number(document.getElementById('ref-job').value) } }); closeModal(); toast('Candidate referred!'); openTab('talent'); }

// ---------- PROCUREMENT ----------
async function renderManageTenders(box) {
  const tenders = await api('/tenders?mine=1');
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>Electronic Tenders (${tenders.length})</h3><div class="flex"><button class="btn btn-primary btn-sm" onclick="downloadPdf('tenders')">PDF Report</button><button class="btn btn-outline btn-sm" onclick="downloadCsv('tenders')">CSV</button></div></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Ref</th><th>Title</th><th>Budget ETB</th><th>Vault / Bids</th><th>Deadline</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${tenders.map(t => `<tr>
        <td class="mono">${esc(t.ref_code)}</td>
        <td><strong>${esc(t.title)}</strong><div class="small muted">${esc(t.entity_name)}</div></td>
        <td>${money(t.budget)}</td><td>${t.is_sealed ? 'Sealed' : 'Opened'} (${t.bid_count})</td>
        <td>${esc(t.deadline)}</td><td>${statusBadge(t.status)}</td>
        <td><div class="flex"><button class="btn btn-primary btn-sm" onclick="openTenderConsole(${t.id})">Manage Bids</button><button class="btn btn-danger btn-sm" onclick="delTender(${t.id})">Delete</button></div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">No tenders yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function delTender(id) { if (!confirm('Delete this tender?')) return; await api('/tenders/' + id, { method: 'DELETE' }); toast('Tender deleted.'); loadMyStats(); openTab('tenders'); }

async function openTenderConsole(id) {
  const { tender, bids, qa } = await api(`/tenders/${id}/bids`);
  const rows = bids.map(b => tender.is_sealed ? `
    <tr><td class="mono">${esc(b.receipt_code)}</td><td>${esc(b.supplier_name)}</td><td class="mono">${esc(b.bid_hash.slice(0, 18))}…</td><td>${statusBadge(b.status)}</td><td class="muted">HIDDEN (SEALED)</td></tr>` : `
    <tr><td><strong>#${b.rank_no || '—'}</strong></td><td>${esc(b.supplier_name)}<div class="mono muted">${esc(b.receipt_code)}</div></td><td>${b.hash_verified ? '<span class="badge badge-open">SHA-256 OK</span>' : '<span class="badge badge-rejected">Tampered</span>'}</td><td class="money">${money(b.bid_amount)}</td><td>${b.tech_score ?? '—'} / ${b.fin_score ?? '—'} = <strong>${b.total_score ?? '—'}%</strong></td>
      <td>${tender.status !== 'AWARDED' ? `<div class="flex"><button class="btn btn-outline btn-sm" onclick="scoreBidModal(${b.id}, ${id}, '${esc(b.supplier_name)}')">Score</button><button class="btn btn-primary btn-sm" onclick="awardBid(${id}, ${b.id})">Award</button></div>` : statusBadge(b.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No bids submitted.</td></tr>';

  openModal(`Tender Console — ${tender.ref_code}`, `
    <div class="alert ${tender.is_sealed ? 'alert-warn' : 'alert-ok'}">
      <strong>${tender.is_sealed ? 'Vault SEALED:' : 'Vault OPENED:'}</strong>
      ${tender.is_sealed ? 'Bid prices are AES-256-GCM encrypted and hidden until you unseal.' : 'Bids decrypted and verified via SHA-256!'}
      ${tender.is_sealed && bids.length ? `<div class="mt-2"><button class="btn btn-amber btn-sm" onclick="unsealTender(${tender.id})">Open (Unseal) All Bids Now</button></div>` : ''}
    </div>
    <div class="table-wrap"><table>
      <thead>${tender.is_sealed ? '<tr><th>Receipt</th><th>Bidder</th><th>SHA-256</th><th>Status</th><th>Price</th></tr>' : '<tr><th>Rank</th><th>Bidder</th><th>Integrity</th><th>Bid ETB</th><th>Scores</th><th>Action</th></tr>'}</thead>
      <tbody>${rows}</tbody>
    </table></div>
    ${tender.award_letter ? `<h4 class="mt-3">Official Award Letter</h4><div class="letter-box">${esc(tender.award_letter)}</div><button class="btn btn-primary btn-sm mt-2" onclick="downloadPdf('award/${tender.id}')">Download Award Letter PDF</button>` : ''}
    ${(qa || []).length ? `<h4 class="mt-3">Clarifications Q&amp;A</h4>${qa.map(q => `<div class="alert"><strong>Q:</strong> ${esc(q.question)}${q.answer ? `<br/><span class="money">A: ${esc(q.answer)}</span>` : `<form class="flex mt-1" onsubmit="answerQa(event, ${id}, ${q.id})"><input id="qa-ans-${q.id}" placeholder="Write official answer..." required /><button class="btn btn-primary btn-sm" type="submit">Answer</button></form>`}</div>`).join('')}` : ''}
  `);
}
async function answerQa(e, tid, qid) { e.preventDefault(); await api(`/tenders/${tid}/qa/${qid}/answer`, { method: 'POST', body: { answer: document.getElementById('qa-ans-' + qid).value } }); toast('Answer published!'); openTenderConsole(tid); }
async function unsealTender(id) { const r = await api(`/tenders/${id}/open`, { method: 'POST' }); toast(`Unsealed ${r.opened} bid(s) — ${r.verified} SHA-256 verified!`); openTenderConsole(id); loadMyStats(); openTab('tenders'); }
function scoreBidModal(bidId, tenderId, name) { openModal(`Score — ${name}`, `<form onsubmit="saveBidScore(event, ${bidId}, ${tenderId})"><div class="form-group"><label>Technical Score (0–100)</label><input id="sc-val" type="number" min="0" max="100" value="85" required /></div><button type="submit" class="btn btn-primary">Save Score &amp; Rank</button></form>`); }
async function saveBidScore(e, bidId, tenderId) { e.preventDefault(); await api(`/bids/${bidId}/score`, { method: 'POST', body: { tech_score: Number(document.getElementById('sc-val').value) } }); toast('Bid scored & ranked!'); openTenderConsole(tenderId); }
async function awardBid(tenderId, bidId) { if (!confirm('Award this bid and issue official Letter of Acceptance?')) return; await api(`/tenders/${tenderId}/award`, { method: 'POST', body: { bid_id: bidId } }); toast('Tender awarded!'); openTenderConsole(tenderId); loadMyStats(); openTab('tenders'); }

function renderNewTenderForm(box) {
  box.innerHTML = `<div class="card" style="max-width:720px;"><h3 class="mb-2">Publish New Electronic Tender</h3>
    <form onsubmit="createTender(event)">
      <div class="form-group"><label>Title *</label><input id="nt-title" required /></div>
      <div class="form-row"><div class="form-group"><label>Type</label><select id="nt-type"><option>GOODS</option><option>WORKS</option><option>SERVICES</option><option>CONSULTING</option></select></div><div class="form-group"><label>Region</label><select id="nt-reg"><option>Addis Ababa</option><option>Oromia</option><option>Amhara</option><option>Sidama</option></select></div></div>
      <div class="form-row"><div class="form-group"><label>Budget (ETB) *</label><input id="nt-budget" type="number" required value="5000000" /></div><div class="form-group"><label>Bid Security (ETB)</label><input id="nt-sec" type="number" value="100000" /></div></div>
      <div class="form-row"><div class="form-group"><label>Technical %</label><input id="nt-tw" type="number" value="70" /></div><div class="form-group"><label>Financial %</label><input id="nt-fw" type="number" value="30" /></div></div>
      <div class="form-group"><label>Deadline *</label><input id="nt-dl" type="date" required value="2027-03-15" /></div>
      <div class="form-group"><label>Description *</label><textarea id="nt-desc" required></textarea></div>
      <button type="submit" class="btn btn-primary">Publish Sealed Tender</button>
    </form></div>`;
}
async function createTender(e) { e.preventDefault(); try { await api('/tenders', { method: 'POST', body: { title: document.getElementById('nt-title').value, procurement_type: document.getElementById('nt-type').value, region: document.getElementById('nt-reg').value, budget: document.getElementById('nt-budget').value, bid_security: document.getElementById('nt-sec').value, tech_weight: document.getElementById('nt-tw').value, fin_weight: document.getElementById('nt-fw').value, deadline: document.getElementById('nt-dl').value, description: document.getElementById('nt-desc').value } }); toast('Tender published!'); loadMyStats(); openTab('tenders'); } catch (err) { toast(err.message, true); } }

// ---------- SUPPLIER ----------
async function renderSupplierBids(box) {
  const bids = await api('/bids/mine');
  window._myBids = bids;
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2"><h3>My Sealed Bids (${bids.length})</h3><a href="/tenders.html" class="btn btn-amber btn-sm">Browse Open Tenders</a></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Receipt</th><th>Tender</th><th>Bid ETB</th><th>Rank / Score</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${bids.map(b => `<tr>
        <td class="mono">${esc(b.receipt_code)}</td>
        <td><strong>${esc(b.tender_title)}</strong><div class="small muted">${esc(b.entity_name)}</div></td>
        <td>${b.is_opened ? `<span class="money">${money(b.bid_amount)}</span>` : '<span class="badge badge-sealed">Encrypted</span>'}</td>
        <td>${b.total_score ? `#${b.rank_no} (${b.total_score}%)` : '—'}</td>
        <td>${statusBadge(b.status)}</td>
        <td><div class="flex">
          ${b.status === 'AWARDED' ? `<button class="btn btn-primary btn-sm" onclick="downloadPdf('award/${b.tender_id}')">Award PDF</button>` : ''}
          ${b.is_sealed && b.status === 'SEALED' ? `<button class="btn btn-outline btn-sm" onclick="withdrawBid(${b.id})">Withdraw</button>` : ''}
        </div></td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">No bids yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function withdrawBid(id) { if (!confirm('Withdraw this sealed bid before opening?')) return; await api(`/bids/${id}/withdraw`, { method: 'POST' }); toast('Bid withdrawn.'); openTab('bids'); }

// ---------- ADMIN ----------
async function renderAdminUsers(box) {
  const users = await api('/admin/users');
  window._adminUsers = users;
  box.innerHTML = `<div class="card">
    <div class="flex between mb-2">
      <h3>Users &amp; Verifications (${users.length})</h3>
      <div class="flex"><input id="usr-search" placeholder="Search name/email..." oninput="filterUsersTable()" style="width:220px;" /><button class="btn btn-primary btn-sm" onclick="openAddUserModal()">+ Create User</button></div>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Name / Org</th><th>Email</th><th>Role</th><th>Verified</th><th>Account</th><th>Actions</th></tr></thead>
      <tbody id="admin-usr-rows">${buildUserRows(users)}</tbody>
    </table></div></div>`;
}
function buildUserRows(users) {
  return users.map(u => `<tr>
    <td><strong>${esc(u.full_name)}</strong>${u.organization_name ? `<div class="small muted">${esc(u.organization_name)}</div>` : ''}</td>
    <td>${esc(u.email)}</td>
    <td><span class="badge">${esc(u.role)}</span></td>
    <td>${u.verified ? '<span class="badge badge-open">Verified</span>' : '<span class="badge badge-sealed">Pending</span>'}</td>
    <td>${u.active ? '<span class="badge badge-open">Active</span>' : '<span class="badge badge-rejected">Suspended</span>'}</td>
    <td><div class="flex">
      ${!u.verified ? `<button class="btn btn-primary btn-sm" onclick="verifyUser(${u.id}, true)">Approve</button>` : ''}
      <button class="btn btn-outline btn-sm" onclick="adminResetPwModal(${u.id}, '${esc(u.email)}')">Reset PW</button>
      ${u.role !== 'ADMIN' ? `<button class="btn btn-outline btn-sm" onclick="toggleActive(${u.id}, ${!u.active})">${u.active ? 'Suspend' : 'Activate'}</button><button class="btn btn-danger btn-sm" onclick="delUser(${u.id})">Delete</button>` : ''}
    </div></td>
  </tr>`).join('');
}
function filterUsersTable() {
  const q = document.getElementById('usr-search').value.toLowerCase();
  const list = (window._adminUsers || []).filter(u => (u.full_name + u.email + (u.organization_name || '') + u.role).toLowerCase().includes(q));
  document.getElementById('admin-usr-rows').innerHTML = buildUserRows(list);
}
function openAddUserModal() {
  openModal('Create New User', `<form onsubmit="adminAddUser(event)">
    <div class="form-row"><div class="form-group"><label>Full Name *</label><input id="au-name" required /></div><div class="form-group"><label>Email *</label><input id="au-email" type="email" required /></div></div>
    <div class="form-row"><div class="form-group"><label>Role</label><select id="au-role"><option>JOB_SEEKER</option><option>EMPLOYER</option><option>AGENCY</option><option>PROCUREMENT</option><option>SUPPLIER</option><option>ADMIN</option></select></div><div class="form-group"><label>Password (min 6) *</label><input id="au-pw" type="password" minlength="6" required /></div></div>
    <div class="form-group"><label>Organization Name</label><input id="au-org" /></div>
    <button type="submit" class="btn btn-primary">Create User</button>
  </form>`);
}
async function adminAddUser(e) { e.preventDefault(); await api('/admin/users', { method: 'POST', body: { full_name: document.getElementById('au-name').value, email: document.getElementById('au-email').value, role: document.getElementById('au-role').value, password: document.getElementById('au-pw').value, organization_name: document.getElementById('au-org').value } }); closeModal(); toast('User created!'); loadMyStats(); openTab('admin-users'); }
function adminResetPwModal(id, email) {
  openModal(`Reset Password — ${email}`, `<form onsubmit="adminDoResetPw(event, ${id})"><div class="form-group"><label>New Password (min 6 chars) *</label><input id="ar-pw" type="password" minlength="6" required /></div><button type="submit" class="btn btn-amber">Set New Password</button></form>`);
}
async function adminDoResetPw(e, id) { e.preventDefault(); await api(`/admin/users/${id}/reset-password`, { method: 'POST', body: { new_password: document.getElementById('ar-pw').value } }); closeModal(); toast('Password reset & user sessions revoked!'); }
async function verifyUser(id, v) { await api('/admin/users/' + id, { method: 'PATCH', body: { verified: v } }); toast('Verified!'); loadMyStats(); openTab('admin-users'); }
async function toggleActive(id, a) { await api('/admin/users/' + id, { method: 'PATCH', body: { active: a } }); toast(a ? 'Activated.' : 'Suspended.'); openTab('admin-users'); }
async function delUser(id) { if (!confirm('Delete this user permanently?')) return; await api('/admin/users/' + id, { method: 'DELETE' }); toast('User deleted.'); loadMyStats(); openTab('admin-users'); }

async function renderAdminAudit(box) {
  const logs = await api('/admin/audit');
  box.innerHTML = `
    <div class="card mb-3">
      <h3 class="mb-2">Download Official PDF &amp; CSV Reports</h3>
      <div class="flex">
        <button class="btn btn-primary btn-sm" onclick="downloadPdf('jobs')">Jobs PDF</button>
        <button class="btn btn-primary btn-sm" onclick="downloadPdf('tenders')">Tenders PDF</button>
        <button class="btn btn-primary btn-sm" onclick="downloadPdf('payroll')">ETB Payroll PDF</button>
        <button class="btn btn-amber btn-sm" onclick="downloadPdf('audit')">Audit Logs PDF</button>
        <button class="btn btn-outline btn-sm" onclick="downloadCsv('jobs')">Jobs CSV</button>
        <button class="btn btn-outline btn-sm" onclick="downloadCsv('tenders')">Tenders CSV</button>
        <button class="btn btn-outline btn-sm" onclick="downloadCsv('audit')">Audit CSV</button>
      </div>
    </div>
    <div class="card"><h3 class="mb-2">Security &amp; Activity Logs (${logs.length})</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>User</th><th>Role</th><th>Action</th><th>Details</th><th>Time</th></tr></thead>
        <tbody>${logs.map(l => `<tr><td>${l.id}</td><td>${esc(l.user_email)}</td><td><span class="badge">${esc(l.user_role)}</span></td><td class="mono">${esc(l.action)}</td><td class="small muted">${esc(l.details)}</td><td class="small">${esc(String(l.created_at).slice(0, 16))}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>`;
}
