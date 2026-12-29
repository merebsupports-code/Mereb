/* Mereb — Modern Role-Based Dashboard (All 10 Roles) */
let curUser = AB.user();
let curSection = '';
let dm = null;

if (!curUser || !AB.token()) {
  location.href = '/login.html';
} else {
  dm = new bootstrap.Modal('#dashModal');
  document.getElementById('sb-role-label').textContent = curUser.roleDisplay || curUser.role.replace(/_/g, ' ');
  document.getElementById('sb-user-name').textContent = curUser.fullName || curUser.email;
  buildSidebar();
  refreshNotifBadge();
  openSection('overview');
}

function menuForRole(role) {
  const items = [['overview', 'bi-speedometer2', 'Overview']];
  if (role === 'JOB_SEEKER') {
    items.push(['applications', 'bi-send', 'My Applications'], ['contracts', 'bi-file-earmark-check', 'Contracts']);
  }
  if (['EMPLOYER', 'RECRUITMENT_AGENCY', 'GOVERNMENT_INSTITUTION'].includes(role)) {
    items.push(['jobs', 'bi-briefcase', 'Manage Jobs'], ['applications', 'bi-people', 'Applicants'], ['contracts', 'bi-file-earmark-person', 'Employees & Contracts']);
  }
  if (['PROCUREMENT_OFFICER', 'GOVERNMENT_INSTITUTION'].includes(role)) {
    items.push(['tenders', 'bi-megaphone', 'Manage Tenders']);
  }
  if (role === 'EVALUATION_COMMITTEE') {
    items.push(['tenders', 'bi-clipboard-check', 'Evaluation Queue']);
  }
  if (['SUPPLIER', 'CONTRACTOR'].includes(role)) {
    items.push(['my-bids', 'bi-lock', 'My Sealed Bids']);
  }
  if (['SUPER_ADMIN', 'SYSTEM_ADMIN'].includes(role)) {
    items.push(['admin-users', 'bi-people-fill', 'Users & Roles'], ['jobs', 'bi-briefcase', 'All Jobs'], ['tenders', 'bi-megaphone', 'All Tenders'], ['contracts', 'bi-file-earmark-check', 'Contracts'], ['audit', 'bi-shield-check', 'Activity Logs']);
  }
  items.push(['reports', 'bi-file-earmark-bar-graph', 'PDF & Excel Reports'], ['notifications', 'bi-bell', 'Notifications'], ['profile', 'bi-person-gear', 'Profile & Security']);
  return items;
}

function buildSidebar() {
  document.getElementById('sb-nav').innerHTML = menuForRole(curUser.role).map(([id, icon, label]) =>
    `<a href="#" class="nav-link" id="sbn-${id}" onclick="event.preventDefault();openSection('${id}');document.getElementById('dashSidebar').classList.remove('open');"><i class="bi ${icon}"></i>${label}</a>`
  ).join('') + `<a href="/jobs.html" class="nav-link mt-2 border-top pt-3" style="border-color:var(--ab-border)!important;"><i class="bi bi-search"></i>Browse Jobs</a><a href="/tenders.html" class="nav-link"><i class="bi bi-globe"></i>Browse Tenders</a>`;
}

async function refreshNotifBadge() {
  try {
    const n = await AB.api('/notifications');
    const dot = document.getElementById('notif-dot');
    dot.textContent = n.unread;
    dot.classList.toggle('d-none', n.unread === 0);
  } catch {}
}

async function openSection(sec) {
  curSection = sec;
  document.querySelectorAll('#sb-nav .nav-link').forEach(a => a.classList.remove('active'));
  const el = document.getElementById('sbn-' + sec);
  if (el) el.classList.add('active');
  const titleMap = {
    overview: 'Executive Overview', jobs: 'Manage Job Vacancies', applications: 'Job Applications',
    contracts: 'Employees & Contracts', tenders: 'Electronic Tenders & Vault', 'my-bids': 'My Sealed Bids',
    'admin-users': 'Users & Role Administration', audit: 'Activity & Audit Logs',
    reports: 'PDF & Excel Reports', notifications: 'Notifications Center', profile: 'Profile & Security'
  };
  document.getElementById('topbar-title').textContent = titleMap[sec] || 'Dashboard';
  const box = document.getElementById('dash-body');
  box.innerHTML = '<div class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm me-2"></div>Loading...</div>';

  try {
    if (sec === 'overview') return await viewOverview(box);
    if (sec === 'jobs') return await viewJobs(box);
    if (sec === 'applications') return await viewApplications(box);
    if (sec === 'contracts') return await viewContracts(box);
    if (sec === 'tenders') return await viewTenders(box);
    if (sec === 'my-bids') return await viewMyBids(box);
    if (sec === 'admin-users') return await viewAdminUsers(box);
    if (sec === 'audit') return await viewAudit(box);
    if (sec === 'reports') return viewReports(box);
    if (sec === 'notifications') return await viewNotifications(box);
    if (sec === 'profile') return await viewProfile(box);
  } catch (err) {
    box.innerHTML = `<div class="alert alert-danger">${AB.esc(err.message)}</div>`;
  }
}

async function viewOverview(box) {
  const st = await AB.api('/public/stats');
  box.innerHTML = `
    <div class="row g-3 mb-4">
      <div class="col-6 col-lg-3"><div class="ab-card kpi-card p-3"><div class="small text-muted fw-semibold text-uppercase">Open Jobs</div><div class="fs-2 fw-bold">${st.openJobs}</div></div></div>
      <div class="col-6 col-lg-3"><div class="ab-card kpi-card amber p-3"><div class="small text-muted fw-semibold text-uppercase">Open Tenders</div><div class="fs-2 fw-bold text-warning-emphasis">${st.openTenders}</div></div></div>
      <div class="col-6 col-lg-3"><div class="ab-card kpi-card blue p-3"><div class="small text-muted fw-semibold text-uppercase">Total Bids</div><div class="fs-2 fw-bold text-primary">${st.totalBids}</div></div></div>
      <div class="col-6 col-lg-3"><div class="ab-card kpi-card navy p-3"><div class="small text-muted fw-semibold text-uppercase">Tender Volume</div><div class="fs-4 fw-bold mt-2">${AB.compactMoney(st.tenderVolumeEtb)}</div></div></div>
    </div>
    <div class="ab-card p-4">
      <h5 class="fw-bold mb-2">Welcome, ${AB.esc(curUser.fullName || curUser.email)}</h5>
      <p class="text-muted mb-3">Signed in as <strong>${AB.esc(curUser.roleDisplay || curUser.role)}</strong>. Use the sidebar menu to manage your modules, download official PDF/Excel reports, or update your password under Profile &amp; Security.</p>
      <div class="d-flex flex-wrap gap-2">
        <a href="/jobs.html" class="btn btn-teal btn-sm">Browse Jobs</a>
        <a href="/tenders.html" class="btn btn-amber-pill btn-sm px-3">Browse E-Tenders</a>
        <button class="btn btn-outline-secondary btn-sm rounded-pill px-3" onclick="openSection('reports')"><i class="bi bi-file-earmark-pdf me-1"></i>Download Reports</button>
      </div>
    </div>`;
}

// ---- JOBS ----
let dashJobs = [];
async function viewJobs(box) {
  dashJobs = await AB.api('/jobs?mine=true');
  box.innerHTML = `<div class="ab-card p-4">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <h5 class="fw-bold mb-0">Job Vacancies (${dashJobs.length})</h5>
      <div class="d-flex gap-2">
        <button type="button" onclick="AB.downloadReport('jobs/pdf','mereb-jobs.pdf')" class="btn btn-outline-danger btn-sm rounded-pill px-3"><i class="bi bi-file-earmark-pdf me-1"></i>PDF</button>
        <button type="button" onclick="AB.downloadReport('jobs/excel','mereb-jobs.xls')" class="btn btn-outline-success btn-sm rounded-pill px-3"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
        <button class="btn btn-teal btn-sm px-3" onclick="openJobModal()"><i class="bi bi-plus-lg me-1"></i>Post Job</button>
      </div>
    </div>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Ref</th><th>Title</th><th>Region</th><th>Salary ETB</th><th>Apps</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${dashJobs.map(j => `<tr>
        <td class="mono">${AB.esc(j.refCode)}</td>
        <td><strong>${AB.esc(j.title)}</strong><div class="small text-muted">${AB.esc(j.organizationName)} · Due ${j.deadline}</div></td>
        <td>${AB.esc(j.region)}</td><td class="small text-nowrap">${AB.money(j.salaryMinEtb)}–${AB.money(j.salaryMaxEtb)}</td>
        <td>${j.applicationsCount}</td><td>${AB.badge(j.status)}</td>
        <td><div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-teal" title="Edit job" aria-label="Edit job" onclick="openJobModal(${j.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger rounded-pill" title="Delete job" aria-label="Delete job" onclick="delJob(${j.id})"><i class="bi bi-trash"></i></button>
        </div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="text-muted text-center py-4">No jobs posted yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openJobModal(id = null) {
  const j = id ? dashJobs.find(x => x.id === id) : null;
  document.getElementById('dm-title').textContent = j ? `Edit Job — ${j.refCode}` : 'Publish New Job Vacancy';
  const sel = (val, cur) => val === cur ? 'selected' : '';
  document.getElementById('dm-body').innerHTML = `<form onsubmit="saveJob(event, ${j ? j.id : 'null'})" class="row g-3">
    <div class="col-md-8"><label class="form-label small fw-semibold">Job Title *</label><input id="nj-title" class="form-control" value="${AB.esc(j ? j.title : '')}" required /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Status</label><select id="nj-status" class="form-select"><option value="OPEN" ${sel('OPEN', j ? j.status : 'OPEN')}>OPEN</option><option value="CLOSED" ${sel('CLOSED', j ? j.status : '')}>CLOSED</option></select></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Organization *</label><input id="nj-org" class="form-control" value="${AB.esc(j ? j.organizationName : (curUser.organizationName || ''))}" required /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Region</label><select id="nj-reg" class="form-select">${['Addis Ababa','Oromia','Hawassa','Amhara','Dire Dawa','Tigray'].map(r => `<option ${sel(r, j ? j.region : 'Addis Ababa')}>${r}</option>`).join('')}</select></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Employment Type</label><select id="nj-type" class="form-select"><option value="FULL_TIME" ${sel('FULL_TIME', j ? j.employmentType : 'FULL_TIME')}>Full Time</option><option value="PART_TIME" ${sel('PART_TIME', j ? j.employmentType : '')}>Part Time</option><option value="CONTRACT" ${sel('CONTRACT', j ? j.employmentType : '')}>Contract</option><option value="INTERNSHIP" ${sel('INTERNSHIP', j ? j.employmentType : '')}>Internship</option></select></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Work Mode</label><select id="nj-mode" class="form-select"><option value="ON_SITE" ${sel('ON_SITE', j ? j.workMode : 'ON_SITE')}>On Site</option><option value="HYBRID" ${sel('HYBRID', j ? j.workMode : '')}>Hybrid</option><option value="REMOTE" ${sel('REMOTE', j ? j.workMode : '')}>Remote</option></select></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Openings</label><input id="nj-vac" type="number" min="1" class="form-control" value="${j ? (j.vacancies || 1) : 1}" /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Min ETB</label><input id="nj-min" type="number" class="form-control" value="${j ? j.salaryMinEtb : 40000}" /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Max ETB</label><input id="nj-max" type="number" class="form-control" value="${j ? j.salaryMaxEtb : 65000}" /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Deadline *</label><input id="nj-dl" type="date" class="form-control" value="${AB.esc(j ? j.deadline : '2027-03-01')}" required /></div>
    <div class="col-12"><label class="form-label small fw-semibold">Skills (comma separated)</label><input id="nj-skills" class="form-control" value="${AB.esc(j ? j.skillsRequired : '')}" placeholder="HTML, CSS, JavaScript, Java, Spring Boot, MySQL" /></div>
    <div class="col-12"><label class="form-label small fw-semibold">Description *</label><textarea id="nj-desc" class="form-control" rows="5" placeholder="Describe the role, key responsibilities, and team..." required>${AB.esc(j ? j.description : '')}</textarea></div>
    <div class="col-12"><label class="form-label small fw-semibold">Requirements &amp; Qualifications</label><textarea id="nj-req" class="form-control" rows="3" placeholder="Education, experience, or tools required...">${AB.esc(j ? j.requirements : '')}</textarea></div>
    <div class="col-12"><button class="btn btn-teal w-100" type="submit">${j ? 'Save Changes' : 'Publish Job'}</button></div>
  </form>`;
  dm.show();
}
async function saveJob(e, id) {
  e.preventDefault();
  const body = {
    title: document.getElementById('nj-title').value.trim(),
    status: document.getElementById('nj-status').value,
    organizationName: document.getElementById('nj-org').value.trim(),
    region: document.getElementById('nj-reg').value,
    employmentType: document.getElementById('nj-type').value,
    workMode: document.getElementById('nj-mode').value,
    vacancies: Number(document.getElementById('nj-vac').value || 1),
    salaryMinEtb: document.getElementById('nj-min').value,
    salaryMaxEtb: document.getElementById('nj-max').value,
    deadline: document.getElementById('nj-dl').value,
    skillsRequired: document.getElementById('nj-skills').value.trim(),
    description: document.getElementById('nj-desc').value.trim(),
    requirements: document.getElementById('nj-req').value.trim()
  };
  if (id) {
    await AB.api('/jobs/' + id, { method: 'PUT', body });
    AB.toast('Job updated!');
  } else {
    await AB.api('/jobs', { method: 'POST', body });
    AB.toast('Job published!');
  }
  dm.hide(); openSection('jobs');
}
async function delJob(id) { if (!confirm('Delete this job?')) return; await AB.api('/jobs/' + id, { method: 'DELETE' }); AB.toast('Job deleted.'); openSection('jobs'); }

// ---- APPLICATIONS ----
async function viewApplications(box) {
  const apps = await AB.api('/applications');
  const isSeeker = curUser.role === 'JOB_SEEKER';
  box.innerHTML = `<div class="ab-card p-4">
    <div class="d-flex justify-content-between align-items-center mb-3"><h5 class="fw-bold mb-0">Applications (${apps.length})</h5>
      <div class="d-flex gap-2"><button type="button" onclick="AB.downloadReport('applications/pdf','mereb-applications.pdf')" class="btn btn-outline-danger btn-sm">PDF</button><button type="button" onclick="AB.downloadReport('applications/excel','mereb-applications.xls')" class="btn btn-outline-success btn-sm">Excel</button></div>
    </div>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Candidate</th><th>Job</th><th>Expected ETB</th><th>CV</th><th>Interview</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${apps.map(a => `<tr>
        <td><strong>${AB.esc(a.applicantName)}</strong><div class="small text-muted">${AB.esc(a.applicantEmail)}</div></td>
        <td>${AB.esc(a.jobTitle)}</td><td>${AB.money(a.expectedSalaryEtb)}</td>
        <td>${a.hasCv ? `<button type="button" onclick="AB.downloadFile('/api/applications/${a.id}/cv','cv-${a.id}.pdf')" class="btn btn-sm btn-outline-secondary" aria-label="Download CV"><i class="bi bi-download"></i></button>` : '—'}</td>
        <td class="small">${AB.esc(a.interviewAt || '—')}</td><td>${AB.badge(a.status)}</td>
        <td>${isSeeker
          ? (['SUBMITTED','SHORTLISTED'].includes(a.status) ? `<button class="btn btn-sm btn-outline-danger" onclick="updApp(${a.id}, 'WITHDRAWN')">Withdraw</button>` : '—')
          : `<div class="d-flex gap-1"><button class="btn btn-sm btn-outline-primary" onclick="updApp(${a.id}, 'SHORTLISTED')">Shortlist</button><button class="btn btn-sm btn-outline-teal" onclick="scheduleInt(${a.id})">Interview</button></div>`}</td>
      </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">No applications yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function updApp(id, status) { await AB.api('/applications/' + id, { method: 'PATCH', body: { status } }); AB.toast('Status updated: ' + status); openSection('applications'); }
function scheduleInt(id) {
  document.getElementById('dm-title').textContent = 'Schedule Interview';
  document.getElementById('dm-body').innerHTML = `<form onsubmit="saveInt(event,${id})"><div class="mb-3"><label class="form-label small fw-semibold">Date &amp; Time *</label><input id="iv-at" type="datetime-local" class="form-control" required /></div><div class="mb-3"><label class="form-label small fw-semibold">Location / Notes</label><input id="iv-n" class="form-control" /></div><button class="btn btn-teal w-100" type="submit">Schedule</button></form>`;
  dm.show();
}
async function saveInt(e, id) { e.preventDefault(); await AB.api('/applications/' + id, { method: 'PATCH', body: { status: 'INTERVIEW', interviewAt: document.getElementById('iv-at').value.replace('T', ' '), interviewNotes: document.getElementById('iv-n').value } }); dm.hide(); AB.toast('Interview scheduled!'); openSection('applications'); }

// ---- CONTRACTS & EMPLOYEES ----
async function viewContracts(box) {
  const rows = await AB.api('/contracts');
  const isEmp = curUser.role !== 'JOB_SEEKER';
  box.innerHTML = `<div class="ab-card p-4">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <h5 class="fw-bold mb-0">Employment Contracts (${rows.length})</h5>
      <div class="d-flex gap-2">
        <button type="button" onclick="AB.downloadReport('contracts/pdf','mereb-contracts.pdf')" class="btn btn-outline-danger btn-sm">PDF Report</button>
        ${isEmp ? `<button class="btn btn-teal btn-sm" onclick="openContractModal()">+ Hire &amp; Issue Contract</button>` : ''}
      </div>
    </div>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Code</th><th>Employee</th><th>Dept / Position</th><th>Salary ETB</th><th>Start</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${rows.map(c => `<tr>
        <td class="mono">${AB.esc(c.contractCode)}</td><td>${AB.esc(c.employeeName)}</td>
        <td><strong>${AB.esc(c.positionTitle)}</strong><div class="small text-muted">${AB.esc(c.department)}</div></td>
        <td>${AB.money(c.monthlySalaryEtb)}</td><td class="small">${c.startDate}</td><td>${AB.badge(c.status)}</td>
        <td><div class="d-flex gap-1">
          <button type="button" onclick="AB.downloadReport('contract/${c.id}/pdf','${AB.esc(c.contractCode)}.pdf')" class="btn btn-sm btn-outline-danger">PDF</button>
          ${!isEmp && !c.employeeSigned ? `<button class="btn btn-sm btn-teal" onclick="signContract(${c.id})">Sign</button>` : ''}
          ${isEmp && c.status === 'ACTIVE' ? `<button class="btn btn-sm btn-outline-warning" onclick="chgContract(${c.id}, 'RENEWED')">Renew</button><button class="btn btn-sm btn-outline-danger" onclick="chgContract(${c.id}, 'TERMINATED')">End</button>` : ''}
        </div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">No contracts yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openContractModal() {
  document.getElementById('dm-title').textContent = 'Register Employee & Create Contract';
  document.getElementById('dm-body').innerHTML = `<form onsubmit="createContract(event)" class="row g-3">
    <div class="col-md-6"><label class="form-label small fw-semibold">Employee Email *</label><input id="ec-email" type="email" class="form-control" required placeholder="abebe@gmail.com" /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Department *</label><input id="ec-dept" class="form-control" value="Engineering" required /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Position Title *</label><input id="ec-pos" class="form-control" required /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Start Date *</label><input id="ec-date" type="date" class="form-control" value="2027-02-01" required /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Monthly Base Salary (ETB) *</label><input id="ec-sal" type="number" class="form-control" required value="50000" /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Allowance (ETB)</label><input id="ec-all" type="number" class="form-control" value="5000" /></div>
    <div class="col-12"><button class="btn btn-teal w-100" type="submit">Create Contract</button></div>
  </form>`;
  dm.show();
}
async function createContract(e) { e.preventDefault(); await AB.api('/contracts', { method: 'POST', body: { employeeEmail: document.getElementById('ec-email').value, department: document.getElementById('ec-dept').value, positionTitle: document.getElementById('ec-pos').value, startDate: document.getElementById('ec-date').value, monthlySalaryEtb: document.getElementById('ec-sal').value, allowanceEtb: document.getElementById('ec-all').value } }); dm.hide(); AB.toast('Contract issued!'); openSection('contracts'); }
async function signContract(id) { await AB.api(`/contracts/${id}/sign`, { method: 'POST' }); AB.toast('Contract signed!'); openSection('contracts'); }
async function chgContract(id, status) { await AB.api(`/contracts/${id}/status`, { method: 'PATCH', body: { status } }); AB.toast('Contract ' + status); openSection('contracts'); }

// ---- TENDERS, UNSEALING, EVALUATION & AWARD ----
async function viewTenders(box) {
  const list = await AB.api('/tenders?mine=true');
  const canCreate = ['PROCUREMENT_OFFICER','GOVERNMENT_INSTITUTION','SUPER_ADMIN','SYSTEM_ADMIN'].includes(curUser.role);
  box.innerHTML = `<div class="ab-card p-4">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <h5 class="fw-bold mb-0">Electronic Tenders (${list.length})</h5>
      <div class="d-flex gap-2">
        <button type="button" onclick="AB.downloadReport('tenders/pdf','mereb-tenders.pdf')" class="btn btn-outline-danger btn-sm">PDF</button>
        <button type="button" onclick="AB.downloadReport('tenders/excel','mereb-tenders.xls')" class="btn btn-outline-success btn-sm">Excel</button>
        ${canCreate ? `<button class="btn btn-teal btn-sm" onclick="openTenderModal()">+ Publish Tender</button>` : ''}
      </div>
    </div>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Ref</th><th>Title</th><th>Budget ETB</th><th>Vault</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${list.map(t => `<tr>
        <td class="mono">${AB.esc(t.refCode)}</td>
        <td><strong>${AB.esc(t.title)}</strong><div class="small text-muted">${AB.esc(t.entityName)} · Due ${t.deadline.slice(0,10)}</div></td>
        <td class="fw-semibold small">${AB.money(t.estimatedBudgetEtb)}</td>
        <td><span class="badge ${t.sealed ? 'bg-dark' : 'bg-info text-dark'}">${t.sealed ? 'Sealed' : 'Opened'} (${t.bidsCount})</span></td>
        <td>${AB.badge(t.status)}</td>
        <td><button class="btn btn-sm btn-teal" onclick="openVault(${t.id})">Console</button></td>
      </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted py-4">No tenders yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
function openTenderModal() {
  document.getElementById('dm-title').textContent = 'Publish Electronic Tender';
  document.getElementById('dm-body').innerHTML = `<form onsubmit="createTender(event)" class="row g-3">
    <div class="col-12"><label class="form-label small fw-semibold">Title *</label><input id="nt-title" class="form-control" required /></div>
    <div class="col-md-6"><label class="form-label small fw-semibold">Entity *</label><input id="nt-ent" class="form-control" value="${AB.esc(curUser.organizationName || '')}" required /></div>
    <div class="col-md-3"><label class="form-label small fw-semibold">Type</label><select id="nt-type" class="form-select"><option>GOODS</option><option>WORKS</option><option>SERVICES</option><option>CONSULTING</option></select></div>
    <div class="col-md-3"><label class="form-label small fw-semibold">Budget ETB *</label><input id="nt-bud" type="number" class="form-control" value="5000000" required /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Tech Weight %</label><input id="nt-tw" type="number" class="form-control" value="70" /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Fin Weight %</label><input id="nt-fw" type="number" class="form-control" value="30" /></div>
    <div class="col-md-4"><label class="form-label small fw-semibold">Deadline *</label><input id="nt-dl" type="date" class="form-control" value="2027-03-15" required /></div>
    <div class="col-12"><label class="form-label small fw-semibold">Description *</label><textarea id="nt-desc" class="form-control" rows="3" required></textarea></div>
    <div class="col-12"><button class="btn btn-teal w-100" type="submit">Publish Tender</button></div>
  </form>`;
  dm.show();
}
async function createTender(e) { e.preventDefault(); await AB.api('/tenders', { method: 'POST', body: { title: document.getElementById('nt-title').value, entityName: document.getElementById('nt-ent').value, procurementType: document.getElementById('nt-type').value, estimatedBudgetEtb: document.getElementById('nt-bud').value, technicalWeight: document.getElementById('nt-tw').value, financialWeight: document.getElementById('nt-fw').value, deadline: document.getElementById('nt-dl').value, description: document.getElementById('nt-desc').value } }); dm.hide(); AB.toast('Tender published!'); openSection('tenders'); }
async function openVault(id) {
  const { tender, bids } = await AB.api(`/tenders/${id}/bids`);
  const canUnseal = ['PROCUREMENT_OFFICER','GOVERNMENT_INSTITUTION','SUPER_ADMIN','SYSTEM_ADMIN'].includes(curUser.role);
  document.getElementById('dm-title').textContent = `Tender Vault — ${tender.refCode}`;
  document.getElementById('dm-body').innerHTML = `
    <div class="alert ${tender.sealed ? 'alert-warning' : 'alert-success'} small">
      <strong>${tender.sealed ? 'Confidential Sealed Vault' : 'Bids Opened & Verified'}:</strong>
      ${tender.sealed ? 'Bid prices remain hidden until formal opening after deadline.' : 'Evaluate bids below and click Award on the winner.'}
      ${tender.sealed && canUnseal && bids.length ? `<div class="mt-2"><button class="btn btn-warning btn-sm fw-semibold" onclick="unsealNow(${id})"><i class="bi bi-unlock me-1"></i>Open Sealed Bids</button></div>` : ''}
    </div>
    <div class="table-responsive"><table class="table table-sm align-middle">
      <thead>${tender.sealed ? '<tr><th>Receipt</th><th>Bidder</th><th>Verification</th><th>Price</th></tr>' : '<tr><th>Rank</th><th>Bidder</th><th>Verified</th><th>Bid ETB</th><th>Score</th><th>Action</th></tr>'}</thead>
      <tbody>${bids.map(b => tender.sealed
        ? `<tr><td class="mono">${AB.esc(b.receiptCode)}</td><td>${AB.esc(b.bidderName)}</td><td class="mono">${AB.esc(b.bidHash.slice(0,16))}…</td><td class="text-muted">HIDDEN (SEALED)</td></tr>`
        : `<tr><td><strong>#${b.rankPosition || '—'}</strong></td><td>${AB.esc(b.bidderName)}</td><td>${b.integrityVerified ? '<span class="badge bg-success-subtle text-success">Verified</span>' : '<span class="badge bg-danger">Check</span>'}</td><td class="fw-bold">${AB.money(b.financialAmountEtb)}</td><td>${b.combinedScore ?? '—'}%</td><td>${tender.status !== 'AWARDED' ? `<div class="d-flex gap-1"><button class="btn btn-sm btn-outline-primary" onclick="scoreBid(${b.id},${id})">Score</button>${canUnseal ? `<button class="btn btn-sm btn-teal" onclick="awardBid(${id},${b.id})">Award</button>` : ''}</div>` : AB.badge(b.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">No bids yet.</td></tr>'}
      </tbody></table></div>
    ${tender.status === 'AWARDED' ? `<button type="button" onclick="AB.downloadReport('award/${id}/pdf','award-${AB.esc(tender.refCode)}.pdf')" class="btn btn-teal btn-sm mt-2"><i class="bi bi-file-earmark-pdf me-1"></i>Download Official Award Letter PDF</button>` : ''}`;
  dm.show();
}
async function unsealNow(id) { try { const r = await AB.api(`/tenders/${id}/open`, { method: 'POST' }); AB.toast(`Opened ${r.opened} bid(s) — ${r.verified} verified!`); openVault(id); openSection('tenders'); } catch (err) { AB.toast(err.message, 'danger'); } }
async function scoreBid(bidId, tenderId) { const sc = prompt('Enter Technical Score (0–100):', '88'); if (!sc) return; await AB.api(`/bids/${bidId}/evaluate`, { method: 'POST', body: { technicalScore: Number(sc), comments: 'Committee evaluation' } }); AB.toast('Score saved & ranking updated!'); openVault(tenderId); }
async function awardBid(tenderId, bidId) { if (!confirm('Issue official Bid Acceptance & Award?')) return; await AB.api(`/tenders/${tenderId}/award`, { method: 'POST', body: { bidId, justification: 'Highest combined evaluation score.' } }); AB.toast('Tender awarded!'); openVault(tenderId); openSection('tenders'); }

// ---- SUPPLIER / CONTRACTOR ----
async function viewMyBids(box) {
  const bids = await AB.api('/bids/mine');
  box.innerHTML = `<div class="ab-card p-4"><div class="d-flex justify-content-between mb-3"><h5 class="fw-bold mb-0">My Sealed Bids (${bids.length})</h5><a href="/tenders.html" class="btn btn-warning btn-sm fw-semibold">Browse Tenders</a></div>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Receipt</th><th>Tender</th><th>Bid ETB</th><th>Rank / Score</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${bids.map(b => `<tr>
        <td class="mono">${AB.esc(b.receiptCode)}</td><td><strong>${AB.esc(b.tenderTitle)}</strong><div class="mono text-muted">${AB.esc(b.tenderRef)}</div></td>
        <td>${b.opened ? AB.money(b.amountEtb) : '<span class="badge bg-dark">Encrypted</span>'}</td>
        <td>${b.combinedScore ? `#${b.rankPosition} (${b.combinedScore}%)` : '—'}</td><td>${AB.badge(b.status)}</td>
        <td>${b.status === 'AWARDED' ? `<button type="button" onclick="AB.downloadReport('award/${b.tenderId}/pdf','award-${AB.esc(b.tenderRef)}.pdf')" class="btn btn-sm btn-teal">Award PDF</button>` : (b.tenderSealed && b.status === 'SEALED' ? `<button class="btn btn-sm btn-outline-danger" onclick="withdrawBid(${b.id})">Withdraw</button>` : '—')}</td>
      </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted py-4">No bids submitted yet.</td></tr>'}</tbody>
    </table></div></div>`;
}
async function withdrawBid(id) { await AB.api(`/bids/${id}/withdraw`, { method: 'POST' }); AB.toast('Bid withdrawn.'); openSection('my-bids'); }

// ---- ADMIN USERS & AUDIT ----
async function viewAdminUsers(box) {
  const users = await AB.api('/admin/users');
  box.innerHTML = `<div class="ab-card p-4"><h5 class="fw-bold mb-3">Users &amp; Role Control (${users.length})</h5>
    <div class="table-responsive"><table class="table table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>Name / Email</th><th>Role</th><th>Verified</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${users.map(u => `<tr>
        <td><strong>${AB.esc(u.fullName)}</strong><div class="small text-muted">${u.username ? `<span class="badge bg-light text-dark border me-1">@${AB.esc(u.username)}</span>` : ''}${AB.esc(u.email)}</div></td>
        <td><span class="badge bg-light text-dark border">${AB.esc(u.roleDisplay)}</span></td>
        <td>${u.emailVerified ? '<span class="badge bg-success-subtle text-success">Verified</span>' : '<span class="badge bg-warning-subtle text-warning-emphasis">Pending</span>'}</td>
        <td>${AB.badge(u.accountStatus)}</td>
        <td><div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-secondary" onclick="adminResetPw(${u.id},'${AB.esc(u.email)}')">Reset PW</button>
          <button class="btn btn-sm btn-outline-warning" onclick="toggleStatus(${u.id},'${u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'}')">${u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>
        </div></td>
      </tr>`).join('')}</tbody>
    </table></div></div>`;
}
async function toggleStatus(id, st) { await AB.api(`/admin/users/${id}`, { method: 'PATCH', body: { accountStatus: st } }); AB.toast('Account set to ' + st); openSection('admin-users'); }
async function adminResetPw(id, email) { const np = prompt('Enter new password (min 6 chars) for ' + email + ':'); if (!np) return; await AB.api(`/admin/users/${id}/reset-password`, { method: 'POST', body: { newPassword: np } }); AB.toast('Password reset & sessions revoked.'); }

async function viewAudit(box) {
  const logs = await AB.api('/admin/audit-logs');
  box.innerHTML = `<div class="ab-card p-4">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <h5 class="fw-bold mb-0">Activity &amp; Audit Logs</h5>
      <div class="d-flex gap-2">
        <button class="btn btn-teal btn-sm" onclick="verifyChain()"><i class="bi bi-shield-check me-1"></i>Verify Integrity</button>
        <button type="button" onclick="AB.downloadReport('audit/pdf','mereb-audit.pdf')" class="btn btn-outline-danger btn-sm">PDF</button>
        <button type="button" onclick="AB.downloadReport('audit/excel','mereb-audit.xls')" class="btn btn-outline-success btn-sm">Excel</button>
      </div>
    </div>
    <div id="chain-res"></div>
    <div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">
      <thead class="table-light"><tr><th>ID</th><th>Action</th><th>Actor</th><th>Hash</th><th>Time</th></tr></thead>
      <tbody>${logs.map(l => `<tr><td>${l.id}</td><td class="mono fw-semibold">${AB.esc(l.action)}</td><td class="small">${AB.esc(l.actorEmail)}<div class="text-muted">${AB.esc(l.actorRole)}</div></td><td class="mono text-muted">${AB.esc(l.entryHash.slice(0,14))}…</td><td class="small">${AB.esc(String(l.createdAt).slice(0,16))}</td></tr>`).join('')}</tbody>
    </table></div></div>`;
}
async function verifyChain() {
  const r = await AB.api('/admin/audit-logs/verify');
  document.getElementById('chain-res').innerHTML = r.valid
    ? `<div class="alert alert-success small"><i class="bi bi-shield-check me-1"></i><strong>VERIFIED:</strong> All ${r.totalEntries} audit records are intact and unaltered.</div>`
    : `<div class="alert alert-danger small">Integrity mismatch at record #${r.brokenAtId}</div>`;
}

// ---- REPORTS, NOTIFICATIONS & REAL PROFILE/PASSWORD ----
function viewReports(box) {
  const cards = [
    ['jobs', 'Job Vacancies Report', 'All published vacancies, regions, and ETB salaries.'],
    ['tenders', 'Electronic Tenders Report', 'Tender notices, budgets (ETB), and award states.'],
    ['applications', 'Applications Pipeline', 'Candidate submissions, interviews, and statuses.'],
    ['contracts', 'Employment Contracts', 'Employee salaries, allowances, and contract statuses.'],
    ...(['SUPER_ADMIN','SYSTEM_ADMIN'].includes(curUser.role) ? [['audit', 'Activity Logs Report', 'System activity and security audit history.']] : [])
  ];
  box.innerHTML = `<div class="row g-3">${cards.map(([t, title, desc]) => `
    <div class="col-md-6 col-lg-4"><div class="ab-card p-4 h-100 d-flex flex-column justify-content-between">
      <div><h6 class="fw-bold">${title}</h6><p class="small text-muted">${desc}</p></div>
      <div class="d-flex gap-2 mt-3">
        <button type="button" onclick="AB.downloadReport('${t}/pdf','mereb-${t}.pdf')" class="btn btn-outline-danger btn-sm flex-fill"><i class="bi bi-file-earmark-pdf me-1"></i>PDF</button>
        <button type="button" onclick="AB.downloadReport('${t}/excel','mereb-${t}.xls')" class="btn btn-outline-success btn-sm flex-fill"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
      </div>
    </div></div>`).join('')}</div>`;
}

async function viewNotifications(box) {
  const n = await AB.api('/notifications');
  box.innerHTML = `<div class="ab-card p-4"><div class="d-flex justify-content-between mb-3"><h5 class="fw-bold mb-0">Notifications (${n.unread} unread)</h5><button class="btn btn-outline-teal btn-sm" onclick="readAll()">Mark All Read</button></div>
    ${n.items.map(x => `<div class="alert ${x.read ? 'alert-light border' : 'alert-success'} small mb-2"><strong>${AB.esc(x.title)}</strong><div>${AB.esc(x.message)}</div><div class="text-muted mt-1">${AB.esc(String(x.createdAt).slice(0,16))}</div></div>`).join('') || '<p class="text-muted">No notifications yet.</p>'}
  </div>`;
}
async function readAll() { await AB.api('/notifications/read-all', { method: 'POST' }); refreshNotifBadge(); openSection('notifications'); }

async function viewProfile(box) {
  const [me, sessions] = await Promise.all([AB.api('/auth/me'), AB.api('/auth/sessions')]);
  curUser = me; AB.saveSession(AB.token(), me);
  document.getElementById('sb-user-name').textContent = me.fullName;
  box.innerHTML = `<div class="row g-3">
    <div class="col-lg-6"><div class="ab-card p-4">
      <h5 class="fw-bold mb-3">Profile Information</h5>
      <form onsubmit="saveProfile(event)" class="row g-3">
        <div class="col-md-6"><label class="form-label small fw-semibold">Full Name</label><input id="pf-name" class="form-control" value="${AB.esc(me.fullName)}" required /></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Phone</label><input id="pf-phone" class="form-control" value="${AB.esc(me.phone)}" /></div>
        <div class="col-12"><label class="form-label small fw-semibold">Email</label><input class="form-control" value="${AB.esc(me.email)}" disabled /></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Region</label><input id="pf-reg" class="form-control" value="${AB.esc(me.region)}" /></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">City</label><input id="pf-city" class="form-control" value="${AB.esc(me.city)}" /></div>
        <div class="col-12"><label class="form-label small fw-semibold">Bio</label><textarea id="pf-bio" class="form-control" rows="3">${AB.esc(me.bio)}</textarea></div>
        <div class="col-12"><button class="btn btn-teal" type="submit">Save Profile</button></div>
      </form>
    </div></div>
    <div class="col-lg-6 d-grid gap-3">
      <div class="ab-card p-4">
        <h5 class="fw-bold mb-1">Change Password</h5>
        <p class="small text-muted mb-3">Verifies current password and signs out all other active devices.</p>
        <form onsubmit="changePw(event)">
          <div class="mb-2"><label class="form-label small fw-semibold">Current Password *</label>
            <div class="input-group"><input id="cp-old" type="password" class="form-control" required /><button type="button" class="btn btn-outline-secondary" aria-label="Toggle current password" onclick="AB.togglePw('cp-old', this)"><i class="bi bi-eye"></i></button></div>
          </div>
          <div class="mb-2"><label class="form-label small fw-semibold">New Password (min 6) *</label>
            <div class="input-group"><input id="cp-new" type="password" minlength="6" class="form-control" required /><button type="button" class="btn btn-outline-secondary" aria-label="Toggle new password" onclick="AB.togglePw('cp-new', this)"><i class="bi bi-eye"></i></button></div>
          </div>
          <div class="mb-3"><label class="form-label small fw-semibold">Confirm New Password *</label><input id="cp-new2" type="password" minlength="6" class="form-control" required /></div>
          <button class="btn btn-warning fw-semibold" type="submit">Update Password</button>
        </form>
      </div>
      <div class="ab-card p-4">
        <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0">Active Sessions (${sessions.length})</h6><button class="btn btn-outline-danger btn-sm" onclick="revokeOthers()">Sign Out Others</button></div>
        <div class="table-responsive"><table class="table table-sm mb-0"><tbody>
          ${sessions.map(s => `<tr><td class="small">${AB.esc(s.deviceInfo)}</td><td>${s.current ? '<span class="badge bg-success-subtle text-success">Current</span>' : '<span class="badge bg-secondary-subtle text-secondary">Active</span>'}</td><td class="small text-muted text-nowrap">${AB.esc(String(s.createdAt).slice(0,16).replace('T', ' '))}</td></tr>`).join('')}
        </tbody></table></div>
      </div>
    </div></div>`;
}
async function saveProfile(e) { e.preventDefault(); await AB.api('/auth/profile', { method: 'PUT', body: { fullName: document.getElementById('pf-name').value, phone: document.getElementById('pf-phone').value, region: document.getElementById('pf-reg').value, city: document.getElementById('pf-city').value, bio: document.getElementById('pf-bio').value } }); AB.toast('Profile updated!'); openSection('profile'); }
async function changePw(e) { e.preventDefault(); if (document.getElementById('cp-new').value !== document.getElementById('cp-new2').value) return AB.toast('Passwords do not match.', 'danger'); const r = await AB.api('/auth/change-password', { method: 'PUT', body: { currentPassword: document.getElementById('cp-old').value, newPassword: document.getElementById('cp-new').value } }); AB.toast(`Password updated! Signed out ${r.revokedSessions} other device(s).`); openSection('profile'); }
async function revokeOthers() { const r = await AB.api('/auth/sessions/revoke-others', { method: 'POST' }); AB.toast(`Signed out ${r.revoked} other device(s).`); openSection('profile'); }
