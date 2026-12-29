/* AddisBridge — System Administration Modules */
AB.pages.adminUsers = async function (params) {
  const q = params ? params.get('q') || '' : '';
  const role = params ? params.get('role') || '' : '';
  const qs = new URLSearchParams();
  if (q) qs.set('q', q); if (role) qs.set('role', role);
  const users = await AB.api.get('/admin/users' + (qs.toString() ? '?' + qs.toString() : ''));

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Users &amp; Role Management</h1><p>Create, edit roles, suspend/activate, and audit stakeholder accounts (${users.length}).</p></div>
      <button class="btn btn-primary btn-sm" id="btn-add-user">${AB.icon('plus')} Create User / Evaluator</button>
    </div>
    <form class="card card-tight mb-4 flex gap-3 flex-wrap items-center" id="usr-filter">
      <input class="input" name="q" value="${AB.esc(q)}" placeholder="Search name, email, organization..." style="max-width:280px;" />
      <select class="select" name="role" style="max-width:220px;">
        <option value="">All Roles</option>
        ${Object.entries(AB.ROLE_LABELS).map(([k, v]) => `<option value="${k}" ${k === role ? 'selected' : ''}>${v}</option>`).join('')}
      </select>
      <button class="btn btn-outline btn-sm" type="submit">Filter</button>
    </form>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>User / Org</th><th>Role</th><th>Region</th><th>Verification</th><th>Account</th><th>Actions</th></tr></thead>
      <tbody>
        ${users.map(u => `<tr>
          <td><div class="fw-600">${AB.esc(u.full_name)}</div><div class="text-xs muted">${AB.esc(u.email)}</div>${u.organization_name ? `<div class="text-xs" style="color:var(--teal);">${AB.esc(u.organization_name)}</div>` : ''}</td>
          <td><span class="badge badge-slate">${AB.esc(AB.ROLE_LABELS[u.role] || u.role)}</span></td>
          <td class="text-xs">${AB.esc(u.region || '—')}</td>
          <td>${AB.statusBadge(u.verification_status)}</td>
          <td>${u.is_active ? `<span class="badge badge-green">Active</span>` : `<span class="badge badge-red">Suspended</span>`}</td>
          <td><div class="flex gap-1">
            <button class="btn btn-outline btn-sm" data-toggle-active="${u.id}" data-cur="${u.is_active}">${u.is_active ? 'Suspend' : 'Activate'}</button>
            <button class="btn btn-ghost btn-sm" data-del-user="${u.id}" style="color:var(--red);">${AB.icon('trash')}</button>
          </div></td>
        </tr>`).join('')}
      </tbody>
    </table></div></div>`);

  document.getElementById('usr-filter').onsubmit = (e) => {
    e.preventDefault();
    const out = new URLSearchParams();
    for (const [k, v] of new FormData(e.target).entries()) if (v) out.set(k, v);
    location.hash = '#/admin/users?' + out.toString();
  };
  document.getElementById('btn-add-user').onclick = () => AB.openModal({
    title: 'Create User / Evaluator Account',
    bodyHtml: `<form id="new-usr-form" class="form-grid">
      <div class="field"><label>Full Name *</label><input class="input" name="fullName" required /></div>
      <div class="field"><label>Email *</label><input type="email" class="input" name="email" required /></div>
      <div class="field"><label>Role *</label><select class="select" name="role">${Object.entries(AB.ROLE_LABELS).map(([k, v]) => `<option value="${k}" ${k === 'EVALUATOR' ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Temporary Password *</label><input type="password" class="input" name="password" required minlength="8" value="ChangeMe123!" /></div>
      <div class="field full"><label>Organization Name</label><input class="input" name="organizationName" /></div>
    </form>`,
    footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-new-usr">Create Account</button>`,
    onMount: () => {
      document.getElementById('save-new-usr').onclick = async () => {
        const f = document.getElementById('new-usr-form');
        if (!f.reportValidity()) return;
        try {
          await AB.api.post('/admin/users', {
            fullName: f.fullName.value.trim(), email: f.email.value.trim(),
            role: f.role.value, password: f.password.value, organizationName: f.organizationName.value.trim()
          });
          AB.closeModal(); AB.toast('User created.'); AB.pages.adminUsers(params);
        } catch (err) { AB.toast(err.message, 'error'); }
      };
    }
  });
  document.querySelectorAll('[data-toggle-active]').forEach(btn => btn.onclick = async () => {
    const next = btn.dataset.cur !== 'true';
    try {
      await AB.api.patch('/admin/users/' + btn.dataset.toggleActive, { isActive: next });
      AB.toast(next ? 'User activated.' : 'User suspended and sessions revoked.');
      AB.pages.adminUsers(params);
    } catch (err) { AB.toast(err.message, 'error'); }
  });
  document.querySelectorAll('[data-del-user]').forEach(btn => btn.onclick = () => AB.confirm('Delete User', 'Permanently delete this user account?', async () => {
    try { await AB.api.del('/admin/users/' + btn.dataset.delUser); AB.toast('User deleted.'); AB.pages.adminUsers(params); }
    catch (err) { AB.toast(err.message, 'error'); }
  }, true));
};

AB.pages.adminVerifications = async function () {
  const pending = await AB.api.get('/admin/users?verificationStatus=PENDING_VERIFICATION');
  await AB.renderShell(`
    <div class="page-header"><div><h1>Organization Verification Queue</h1><p>Review TIN, trade licenses, and approve institutional accounts (${pending.length} pending).</p></div></div>
    ${pending.length ? `<div class="flex-col gap-3">${pending.map(u => `
      <div class="card flex justify-between items-start flex-wrap gap-4">
        <div>
          <div class="flex items-center gap-2"><strong style="font-size:16px;">${AB.esc(u.organization_name || u.full_name)}</strong> <span class="badge badge-violet">${AB.esc(AB.ROLE_LABELS[u.role])}</span> ${AB.statusBadge(u.verification_status)}</div>
          <div class="text-sm muted mt-1">${AB.esc(u.full_name)} · ${AB.esc(u.email)} · ${AB.esc(u.phone || '—')}</div>
          <div class="flex gap-4 mt-2 text-xs mono">
            <span>TIN: <strong>${AB.esc(u.tin_number || 'Not provided')}</strong></span>
            <span>License: <strong>${AB.esc(u.trade_license_no || 'Not provided')}</strong></span>
            <span>Region: <strong>${AB.esc(u.region)}</strong></span>
          </div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-primary btn-sm" data-ver-id="${u.id}" data-ver-st="VERIFIED">${AB.icon('check')} Approve &amp; Verify</button>
          <button class="btn btn-outline btn-sm" data-ver-id="${u.id}" data-ver-st="REJECTED" style="color:var(--red);">Reject</button>
        </div>
      </div>`).join('')}</div>` : AB.emptyState('shield', 'All clear!', 'No organizations are currently awaiting verification.')}`);

  document.querySelectorAll('[data-ver-id]').forEach(btn => btn.onclick = async () => {
    await AB.api.patch('/admin/users/' + btn.dataset.verId, {
      verificationStatus: btn.dataset.verSt,
      verificationNotes: btn.dataset.verSt === 'VERIFIED' ? 'Credentials verified by platform administrator.' : 'Missing valid license documentation.'
    });
    AB.toast('Verification status updated to ' + btn.dataset.verSt);
    AB.pages.adminVerifications();
  });
};

AB.pages.adminSettings = async function () {
  const [cats, settings] = await Promise.all([AB.api.get('/admin/categories'), AB.api.get('/admin/settings')]);
  await AB.renderShell(`
    <div class="page-header"><div><h1>Categories &amp; Platform FX Settings</h1><p>Manage ETB exchange display rates, policy defaults, and job/tender taxonomies.</p></div></div>
    <div class="grid grid-2 gap-4 items-start">
      <div class="card">
        <div class="card-header"><h3>Platform &amp; Currency Settings</h3></div>
        <form id="settings-form" class="flex-col gap-3">
          ${settings.map(s => `
            <div class="field">
              <label>${AB.esc(s.setting_key)} <span class="text-xs muted font-normal">— ${AB.esc(s.description || '')}</span></label>
              <input class="input mono" name="${AB.esc(s.setting_key)}" value="${AB.esc(s.setting_value)}" />
            </div>`).join('')}
          <button class="btn btn-primary mt-2" type="submit">Save Settings</button>
        </form>
      </div>
      <div class="card">
        <div class="card-header"><h3>Categories (${cats.length})</h3><button class="btn btn-primary btn-sm" id="btn-add-cat">${AB.icon('plus')} Add</button></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Kind</th><th>Name</th><th>Action</th></tr></thead>
          <tbody>
            ${cats.map(c => `<tr><td><span class="badge ${c.kind === 'TENDER' ? 'badge-amber' : 'badge-teal'}">${AB.esc(c.kind)}</span></td><td class="fw-600">${AB.esc(c.name)}</td><td><button class="btn btn-ghost btn-sm" data-del-cat="${c.id}" style="color:var(--red);">${AB.icon('trash')}</button></td></tr>`).join('')}
          </tbody>
        </table></div>
      </div>
    </div>`);

  document.getElementById('settings-form').onsubmit = async (e) => {
    e.preventDefault();
    const map = {};
    for (const [k, v] of new FormData(e.target).entries()) map[k] = v;
    await AB.api.put('/admin/settings', map);
    AB.toast('Platform settings updated.');
  };
  document.getElementById('btn-add-cat').onclick = () => AB.openModal({
    title: 'Add Category', size: 'sm',
    bodyHtml: `<form id="cat-form" class="flex-col gap-3">
      <div class="field"><label>Kind</label><select class="select" name="kind"><option value="JOB">Job Category</option><option value="TENDER">Tender Category</option></select></div>
      <div class="field"><label>Name *</label><input class="input" name="name" required /></div>
      <div class="field"><label>Description</label><input class="input" name="description" /></div>
    </form>`,
    footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-cat">Save</button>`,
    onMount: () => {
      document.getElementById('save-cat').onclick = async () => {
        const f = document.getElementById('cat-form');
        await AB.api.post('/admin/categories', { kind: f.kind.value, name: f.name.value.trim(), description: f.description.value.trim() });
        AB.closeModal(); AB.toast('Category created.'); AB.pages.adminSettings();
      };
    }
  });
  document.querySelectorAll('[data-del-cat]').forEach(b => b.onclick = async () => {
    await AB.api.del('/admin/categories/' + b.dataset.delCat); AB.pages.adminSettings();
  });
};

AB.pages.adminAudit = async function () {
  const logs = await AB.api.get('/admin/audit-logs?limit=120');
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Immutable Audit Ledger &amp; DB Backup</h1><p>SHA-256 hash-chained security &amp; procurement trail with online snapshot backup.</p></div>
      <div class="flex gap-2 flex-wrap">
        <button class="btn btn-primary btn-sm" id="btn-verify-chain">${AB.icon('shield')} Verify Hash Chain</button>
        <button class="btn btn-amber btn-sm" id="btn-backup">${AB.icon('database')} Create SQL Backup</button>
        <button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('audit')">${AB.icon('download')} Export CSV</button>
      </div>
    </div>
    <div id="audit-verify-result" class="mb-4"></div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>ID</th><th>Action</th><th>Actor</th><th>Entity</th><th>IP</th><th>Entry Hash</th><th>Timestamp</th></tr></thead>
      <tbody>
        ${logs.map(l => `<tr>
          <td class="mono text-xs">${l.id}</td>
          <td><span class="mono text-xs fw-600">${AB.esc(l.action)}</span></td>
          <td class="text-xs">${AB.esc(l.actor_email || 'system')}<div class="muted">${AB.esc(l.actor_role || '')}</div></td>
          <td class="text-xs">${AB.esc(l.entity_type || '—')} #${AB.esc(l.entity_id || '')}</td>
          <td class="mono text-xs muted">${AB.esc(l.ip_address || '')}</td>
          <td class="mono text-xs">${AB.esc((l.entry_hash || '').slice(0, 14))}…</td>
          <td class="text-xs muted">${AB.formatDateTime(l.created_at)}</td>
        </tr>`).join('')}
      </tbody>
    </table></div></div>`);

  document.getElementById('btn-verify-chain').onclick = async () => {
    const r = await AB.api.get('/admin/audit-logs/verify');
    document.getElementById('audit-verify-result').innerHTML = r.valid
      ? `<div class="callout green">${AB.icon('shield')}<div><strong>Audit Chain Integrity PASSED!</strong> All ${r.checkedEntries}/${r.totalEntries} SHA-256 linked records verified untampered. Latest Hash: <span class="hash-chip">${AB.esc(r.latestHash)}</span></div></div>`
      : `<div class="callout red">${AB.icon('x')}<div><strong>Integrity Warning!</strong> Chain mismatch detected at entry #${r.brokenAtId}.</div></div>`;
  };
  document.getElementById('btn-backup').onclick = async () => {
    try {
      const r = await AB.api.post('/admin/backup');
      document.getElementById('audit-verify-result').innerHTML = `<div class="callout teal">${AB.icon('database')}<div><strong>Backup Snapshot Created:</strong> <span class="mono">${AB.esc(r.backupFile)}</span> (${Math.round(r.sizeBytes / 1024)} KB)</div></div>`;
      AB.toast('Database backup completed!');
    } catch (err) { AB.toast(err.message, 'error'); }
  };
};
