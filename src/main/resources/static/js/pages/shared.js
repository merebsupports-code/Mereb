/* AddisBridge — Shared Workspace Pages (Profile, Notifications, Saved Items, Reports) */
AB.pages.profile = async function () {
  const me = await AB.api.get('/auth/me');
  AB.state.user = me;
  const sessions = await AB.api.get('/auth/sessions');

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Profile, Documents &amp; Security</h1><p>Manage account details, verification credentials, password, and active sessions.</p></div>
      <div>${AB.statusBadge(me.verification_status)}</div>
    </div>
    <div class="grid grid-2 gap-4 items-start">
      <div class="card">
        <h3 class="mb-3">Account &amp; Organization Details</h3>
        <form id="prof-form" class="form-grid">
          <div class="field"><label>Full Name *</label><input class="input" name="fullName" required value="${AB.esc(me.full_name || '')}" /></div>
          <div class="field"><label>Phone</label><input class="input" name="phone" value="${AB.esc(me.phone || '')}" /></div>
          <div class="field full"><label>Organization Name</label><input class="input" name="organizationName" value="${AB.esc(me.organization_name || '')}" /></div>
          <div class="field"><label>TIN Number</label><input class="input" name="tinNumber" value="${AB.esc(me.tin_number || '')}" /></div>
          <div class="field"><label>Trade License No.</label><input class="input" name="tradeLicenseNo" value="${AB.esc(me.trade_license_no || '')}" /></div>
          <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}" ${r === me.region ? 'selected' : ''}>${AB.esc(r)}</option>`).join('')}</select></div>
          <div class="field"><label>Experience (Years)</label><input type="number" class="input" name="experienceYears" value="${me.experience_years || 0}" /></div>
          <div class="field full"><label>Skills (comma-separated)</label><input class="input" name="skills" value="${AB.esc(me.skills || '')}" /></div>
          <div class="field full"><label>Bio / Summary</label><textarea class="textarea" name="bio">${AB.esc(me.bio || '')}</textarea></div>
          <div class="field full"><button class="btn btn-primary" type="submit">Save Profile Changes</button></div>
        </form>
      </div>
      <div class="flex-col gap-4">
        <div class="card">
          <h3 class="mb-3">Change Password</h3>
          <form id="pw-form" class="flex-col gap-3">
            <div class="field"><label>Current Password *</label><input type="password" class="input" name="currentPassword" required /></div>
            <div class="field"><label>New Password (min 8 chars) *</label><input type="password" class="input" name="newPassword" required minlength="8" /></div>
            <button class="btn btn-dark btn-sm" type="submit">Update Password &amp; Revoke Other Sessions</button>
          </form>
        </div>
        <div class="card">
          <div class="card-header"><h3>Uploaded Documents (${(me.documents || []).length})</h3><button class="btn btn-outline btn-sm" id="btn-upload-doc">${AB.icon('plus')} Upload</button></div>
          ${(me.documents || []).map(d => `<div class="flex justify-between items-center text-sm mb-2"><span><strong>${AB.esc(d.title)}</strong> <span class="badge badge-slate">${AB.esc(d.doc_type)}</span></span>${d.file_id ? `<a href="${AB.api.downloadUrl(d.file_id)}" target="_blank">Download</a>` : ''}</div>`).join('') || `<p class="text-sm muted">No documents uploaded yet.</p>`}
        </div>
        <div class="card">
          <div class="card-header"><h3>Active Sessions</h3><button class="btn btn-outline btn-sm" id="btn-revoke-others">Revoke Others</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>IP</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              ${sessions.slice(0, 6).map(s => `<tr><td class="mono text-xs">${AB.esc(s.ip_address || '')}</td><td>${s.revoked ? `<span class="badge badge-red">Revoked</span>` : `<span class="badge badge-green">Active</span>`}</td><td class="text-xs muted">${AB.formatDateTime(s.created_at)}</td></tr>`).join('')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`);

  document.getElementById('prof-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await AB.api.put('/auth/profile', {
      fullName: f.fullName.value.trim(), phone: f.phone.value.trim(),
      organizationName: f.organizationName.value.trim(), tinNumber: f.tinNumber.value.trim(),
      tradeLicenseNo: f.tradeLicenseNo.value.trim(), region: f.region.value,
      experienceYears: Number(f.experienceYears.value || 0), skills: f.skills.value.trim(), bio: f.bio.value.trim()
    });
    AB.toast('Profile saved.'); AB.pages.profile();
  };
  document.getElementById('pw-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await AB.api.post('/auth/change-password', {
        currentPassword: e.target.currentPassword.value, newPassword: e.target.newPassword.value
      });
      AB.toast(r.message); e.target.reset();
    } catch (err) { AB.toast(err.message, 'error'); }
  };
  document.getElementById('btn-revoke-others').onclick = async () => {
    const r = await AB.api.post('/auth/sessions/revoke-others');
    AB.toast(`Revoked ${r.revokedCount} other session(s).`); AB.pages.profile();
  };
  document.getElementById('btn-upload-doc').onclick = () => AB.openModal({
    title: 'Upload Verification / Resume Document', size: 'sm',
    bodyHtml: `<form id="doc-up-form" class="flex-col gap-3">
      <div class="field"><label>Document Type</label><select class="select" name="docType"><option value="RESUME">Resume / CV</option><option value="TRADE_LICENSE">Trade License</option><option value="TAX_CLEARANCE">Tax Clearance</option><option value="TIN_CERT">TIN Certificate</option></select></div>
      <div class="field"><label>Title *</label><input class="input" name="title" required placeholder="e.g. 2026 Renewed Trade License" /></div>
      <div class="field"><label>File (PDF/JPG/PNG, max 10MB) *</label><input type="file" class="input" name="file" required /></div>
    </form>`,
    footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-doc-up">Upload</button>`,
    onMount: () => {
      document.getElementById('save-doc-up').onclick = async () => {
        const f = document.getElementById('doc-up-form');
        if (!f.reportValidity() || !f.file.files.length) return;
        const up = await AB.api.upload(f.file.files[0], f.docType.value, 'USER', me.id);
        await AB.api.post('/auth/documents', { docType: f.docType.value, title: f.title.value.trim(), fileId: up.id });
        AB.closeModal(); AB.toast('Document uploaded.'); AB.pages.profile();
      };
    }
  });
};

AB.pages.notifications = async function () {
  const data = await AB.api.get('/notifications');
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Notifications Center</h1><p>${data.unreadCount} unread notification(s).</p></div>
      <button class="btn btn-outline btn-sm" id="btn-all-read">Mark All Read</button>
    </div>
    <div class="card flex-col gap-2">
      ${data.items.map(n => `
        <div style="padding:12px 14px;border-radius:var(--radius);border:1px solid var(--border);background:${n.is_read ? '#fff' : 'var(--teal-bg)'};" class="flex justify-between items-center gap-3 flex-wrap">
          <div>
            <div class="flex items-center gap-2"><span class="badge badge-slate">${AB.esc(n.category)}</span><strong class="text-sm">${AB.esc(n.title)}</strong></div>
            <div class="text-sm muted mt-1">${AB.esc(n.message)}</div>
            <div class="text-xs muted mt-1">${AB.formatDateTime(n.created_at)}</div>
          </div>
          ${n.link_hash ? `<a href="${AB.esc(n.link_hash)}" class="btn btn-outline btn-sm">Open →</a>` : ''}
        </div>`).join('') || AB.emptyState('bell', 'All caught up', 'No notifications yet.')}
    </div>`);
  document.getElementById('btn-all-read').onclick = async () => {
    await AB.api.post('/notifications/read-all'); AB.pages.notifications();
  };
};

AB.pages.savedItems = async function () {
  const data = await AB.api.get('/saved');
  await AB.renderShell(`
    <div class="page-header"><div><h1>Saved Jobs &amp; Tenders</h1><p>Quickly return to bookmarked opportunities.</p></div></div>
    <h3 class="mb-3">Saved Jobs (${data.jobs.length})</h3>
    <div class="grid grid-2 mb-6">${data.jobs.map(j => AB.jobCardHtml(j)).join('') || `<p class="text-sm muted">No saved jobs yet.</p>`}</div>
    <h3 class="mb-3">Saved Tenders (${data.tenders.length})</h3>
    <div class="grid grid-2">${data.tenders.map(t => AB.tenderCardHtml(t)).join('') || `<p class="text-sm muted">No saved tenders yet.</p>`}</div>`);
};

AB.pages.reports = async function () {
  const dash = await AB.api.get('/analytics/dashboard');
  const isAdmin = AB.state.user.role === 'ADMIN';
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Analytics &amp; Report Generation</h1><p>Download formula-safe CSV reports or print executive summaries.</p></div>
      <button class="btn btn-outline btn-sm" onclick="window.print()">${AB.icon('printer')} Print Summary</button>
    </div>
    <div class="grid grid-3 mb-6">
      ${[
        ['jobs', 'Job Vacancies Report', 'Full vacancy catalog with regions, ETB salaries, and statuses.'],
        ['tenders', 'Electronic Tenders Report', 'Procurement budgets, awarded values, methods, and lifecycle states.'],
        ['applications', 'Applications Pipeline Report', 'Candidate applications, match percentages, and hiring progression.'],
        ['payroll', 'ETB Payroll & Tax Report', 'Gross, allowances, Proc. 979/2016 tax, 7% pension, and net pay.'],
        ...(isAdmin ? [['audit', 'Audit Ledger Export', 'Immutable SHA-256 hash-chained platform event trail.']] : [])
      ].map(([type, title, desc]) => `
        <div class="card flex-col justify-between gap-3">
          <div><h4>${AB.esc(title)}</h4><p class="text-xs muted mt-1">${AB.esc(desc)}</p></div>
          <button class="btn btn-primary btn-sm" onclick="AB.api.downloadCsv('${type}')">${AB.icon('download')} Download CSV</button>
        </div>`).join('')}
    </div>
    <div class="grid grid-2">
      <div class="card"><h3 class="mb-3">Applications by Status</h3>${AB.renderBarChart(dash.charts.appsByStatus, { color: '#6d28d9' })}</div>
      <div class="card"><h3 class="mb-3">Tender Volume by Type (${AB.DISPLAY_CURRENCY})</h3>${AB.renderBarChart(dash.charts.tenderBudgetByType, { color: '#0f766e', isCurrency: true })}</div>
    </div>`);
};
