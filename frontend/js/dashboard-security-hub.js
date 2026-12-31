/* Mereb — 15 Main Privacy & Security Features with 15-Role Permissions (SH) */
const SH = {
  tab: 'features',
  ov: null,
  box() { return document.getElementById('sh-hub-mount') || document.getElementById('dash-body'); },

  lvlBadge(lvl) {
    const l = String(lvl || 'NONE').toUpperCase();
    const cls = l === 'ADMIN' ? 'bg-success text-white'
      : l === 'WRITE' ? 'bg-primary-subtle text-primary'
      : l === 'READ' ? 'bg-info-subtle text-info-emphasis'
      : 'bg-light text-muted border';
    return `<span class="badge ab-badge ${cls}">${AB.esc(l === 'NONE' ? 'Restricted' : l)}</span>`;
  },

  fmtDt(v) { return v ? AB.esc(String(v).slice(0, 16).replace('T', ' ')) : '—'; },
  fmtBytes(b) {
    const n = Number(b || 0);
    return n >= 1024 * 1024 ? (n / (1024 * 1024)).toFixed(1) + ' MB' : n >= 1024 ? (n / 1024).toFixed(0) + ' KB' : n + ' B';
  },

  can(code, min = 'READ') {
    const rank = { NONE: 0, READ: 1, WRITE: 2, ADMIN: 3 };
    const f = ((SH.ov && SH.ov.features) || []).find(x => x.code === code);
    return f && (rank[f.access] || 0) >= (rank[min] || 1);
  },

  async view(box, tab) {
    if (tab) SH.tab = tab;
    if (box) box.innerHTML = '<div class="ab-card p-4 text-center text-muted"><div class="spinner-border spinner-border-sm me-2"></div>Loading...</div>';
    try {
      if (!SH.ov || !tab) SH.ov = await AB.api('/security/overview');
      const isAdmin = !!SH.ov.isAdmin;

      const tabs = [['features', 'bi-grid-3x3-gap', 'Security'], ['mine', 'bi-person-lock', 'My Privacy & 2FA']];
      if (SH.can('F02', 'READ')) tabs.push(['roles', 'bi-diagram-3', 'Role Permissions']);
      if (SH.can('F09', 'READ') || SH.can('F13', 'ADMIN') || SH.can('F14', 'READ') || SH.can('F15', 'READ')) {
        tabs.push(['ops', 'bi-shield-shaded', 'Logs, Backups & Rules']);
      }
      if (!tabs.some(t => t[0] === SH.tab)) SH.tab = 'features';

      let body = '';
    if (SH.tab === 'features') {
      const kpi = isAdmin ? `
        <div class="row g-2 mb-3">
          <div class="col-6 col-md-3"><div class="ab-card p-3"><div class="small text-muted">Users / Locked</div><div class="fs-5 fw-bold">${SH.ov.totalUsers} / <span class="${SH.ov.lockedUsers?'text-danger':''}">${SH.ov.lockedUsers}</span></div></div></div>
          <div class="col-6 col-md-3"><div class="ab-card p-3"><div class="small text-muted">Open Incidents</div><div class="fs-5 fw-bold ${SH.ov.openIncidents?'text-danger':'text-success'}">${SH.ov.openIncidents}</div></div></div>
          <div class="col-6 col-md-3"><div class="ab-card p-3"><div class="small text-muted">Encrypted Backups</div><div class="fs-5 fw-bold">${SH.ov.backupsCount}</div></div></div>
          <div class="col-6 col-md-3"><div class="ab-card p-3"><div class="small text-muted">Audit Chain</div><div class="fs-5 fw-bold ${SH.ov.auditChain.valid?'text-success':'text-danger'}">${SH.ov.auditChain.valid?'INTACT':'CHECK'}</div></div></div>
        </div>` : '';
      const allowedFeatures = SH.ov.features.filter(f => f.access !== 'NONE');
      body = kpi + `<div class="row g-3">${allowedFeatures.map(f => `<div class="col-md-6 col-xl-4"><div class="ab-card p-3 h-100 d-flex flex-column justify-content-between">
          <div>
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <div class="fw-bold small"><i class="bi ${f.icon} me-1 text-emerald"></i>${AB.esc(f.title)}</div>
              ${SH.lvlBadge(f.access)}
            </div>
            <div class="small text-muted mb-2">${AB.esc(f.summary)}</div>
          </div>
          <div class="d-flex justify-content-between align-items-center pt-2 border-top" style="font-size:11px;">
            <span class="text-muted text-truncate me-2" title="${AB.esc(f.defaultRoles)}"><i class="bi bi-people me-1"></i>${AB.esc(f.defaultRoles)}</span>
            <button type="button" class="btn btn-soft-light btn-sm py-0 px-2" onclick="SH.openFeature('${f.code}')">Open</button>
          </div>
        </div></div>`).join('')}</div>`;
    } else if (SH.tab === 'mine') {
      const [pref, consents, reqs, logins] = await Promise.all([
        AB.api('/security/privacy'), AB.api('/security/consents'),
        AB.api('/security/requests'), AB.api('/security/logins')
      ]);
      body = `
        <div class="row g-3">
          <div class="col-lg-6 d-grid gap-3">
            <div class="ab-card p-4">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold mb-0"><i class="bi bi-phone-vibrate me-2 text-emerald"></i>Two-Factor Login (2FA)</h6>
                ${SH.ov.twoFactorEnabled ? '<span class="badge bg-success-subtle text-success">ON</span>' : '<span class="badge bg-warning-subtle text-warning-emphasis">OFF</span>'}
              </div>
              <p class="small text-muted mb-2">Protect your account with an authenticator app code.</p>
              ${SH.ov.twoFactorEnabled
                ? `<button type="button" class="btn btn-outline-danger btn-sm" onclick="SH.disable2fa()">Turn Off 2FA</button>`
                : `<button type="button" class="btn btn-teal btn-sm" onclick="SH.setup2fa()">Set Up 2FA</button><div id="sh-2fa-box" class="mt-2"></div>`}
            </div>
            <div class="ab-card p-4">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold mb-0"><i class="bi bi-telephone-check me-2 text-emerald"></i>Phone OTP Check</h6>
                ${SH.ov.phoneVerified ? '<span class="badge bg-success-subtle text-success">Verified</span>' : '<span class="badge bg-secondary-subtle text-secondary">Not Verified</span>'}
              </div>
              <div class="d-flex gap-2 mb-2 flex-wrap">
                <button type="button" class="btn btn-soft-light btn-sm" onclick="SH.sendOtp()">Send 6-Digit OTP</button>
                <span id="sh-otp-msg" class="small text-success align-self-center"></span>
              </div>
              <form class="d-flex gap-2" onsubmit="SH.verifyOtp(event)">
                <input id="sh-otp-code" class="form-control form-control-sm mono" maxlength="6" placeholder="OTP code" style="max-width:140px;" required />
                <button type="submit" class="btn btn-teal btn-sm">Verify</button>
              </form>
            </div>
            <div class="ab-card p-4">
              <h6 class="fw-bold mb-2"><i class="bi bi-file-earmark-text me-2 text-emerald"></i>Consent &amp; Privacy Requests</h6>
              <div class="d-flex flex-wrap gap-2 mb-3">
                <button class="btn btn-teal btn-sm" onclick="SH.consent('PRIVACY_POLICY',true)">Accept Privacy Policy</button>
                <button class="btn btn-soft-light btn-sm" onclick="SH.consent('TERMS',true)">Accept Terms</button>
                <button class="btn btn-outline-danger btn-sm" onclick="SH.consent('DATA_PROCESSING',false)">Withdraw Consent</button>
              </div>
              <form class="d-flex gap-2 mb-2" onsubmit="SH.submitReq(event)">
                <select id="sh-req-t" class="form-select form-select-sm" style="max-width:155px;"><option value="CORRECTION">Fix My Info</option><option value="DATA_EXPORT">Data Copy</option><option value="DELETION">Delete Account</option></select>
                <input id="sh-req-d" class="form-control form-control-sm" placeholder="Short note..." required />
                <button class="btn btn-teal btn-sm" type="submit">Send</button>
              </form>
              <div class="small text-muted">Consents recorded: ${consents.length} · Requests: ${reqs.length}</div>
            </div>
          </div>

          <div class="col-lg-6 d-grid gap-3">
            <div class="ab-card p-4">
              <h6 class="fw-bold mb-2"><i class="bi bi-eye-slash me-2 text-emerald"></i>Visibility &amp; Security Alerts</h6>
              <form onsubmit="SH.savePrivacy(event)" class="row g-2">
                <div class="col-md-4"><label class="small fw-semibold">Profile</label><select id="sh-pv-prof" class="form-select form-select-sm"><option value="PUBLIC" ${pref.profileVisibility==='PUBLIC'?'selected':''}>Public</option><option value="EMPLOYERS_ONLY" ${pref.profileVisibility==='EMPLOYERS_ONLY'?'selected':''}>Employers</option><option value="PRIVATE" ${pref.profileVisibility==='PRIVATE'?'selected':''}>Private</option></select></div>
                <div class="col-md-4"><label class="small fw-semibold">CV Access</label><select id="sh-pv-cv" class="form-select form-select-sm"><option value="APPLIED_ONLY" ${pref.cvVisibility==='APPLIED_ONLY'?'selected':''}>Applied Only</option><option value="EMPLOYERS_ONLY" ${pref.cvVisibility==='EMPLOYERS_ONLY'?'selected':''}>Employers</option><option value="PRIVATE" ${pref.cvVisibility==='PRIVATE'?'selected':''}>Private</option></select></div>
                <div class="col-md-4"><label class="small fw-semibold">Contact Info</label><select id="sh-pv-cont" class="form-select form-select-sm"><option value="PUBLIC" ${pref.contactVisibility==='PUBLIC'?'selected':''}>Public</option><option value="EMPLOYERS_ONLY" ${pref.contactVisibility==='EMPLOYERS_ONLY'?'selected':''}>Employers</option><option value="PRIVATE" ${pref.contactVisibility==='PRIVATE'?'selected':''}>Hidden</option></select></div>
                <div class="col-12 d-flex flex-wrap gap-3 small pt-1">
                  <label class="form-check"><input id="sh-al-log" type="checkbox" class="form-check-input" ${pref.alertLogin?'checked':''}/> Login alerts</label>
                  <label class="form-check"><input id="sh-al-pw" type="checkbox" class="form-check-input" ${pref.alertPassword?'checked':''}/> Password alerts</label>
                  <label class="form-check"><input id="sh-al-dev" type="checkbox" class="form-check-input" ${pref.alertNewDevice?'checked':''}/> New device</label>
                  <label class="form-check"><input id="sh-al-un" type="checkbox" class="form-check-input" ${pref.alertUnauthorized?'checked':''}/> Blocked access</label>
                  <label class="form-check"><input id="sh-pv-sal" type="checkbox" class="form-check-input" ${pref.hideSalary?'checked':''}/> Hide salary</label>
                </div>
                <div class="col-12"><button type="submit" class="btn btn-teal btn-sm px-4">Save Choices</button></div>
              </form>
            </div>
            <div class="ab-card p-4">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold mb-0"><i class="bi bi-clock-history me-2 text-emerald"></i>My Login History (${logins.length})</h6>
                <button type="button" class="btn btn-outline-danger btn-sm py-0" onclick="SH.logoutAll()">Logout All Devices</button>
              </div>
              <div style="max-height:210px;overflow:auto;" class="small">
                ${logins.slice(0, 20).map(l => `<div class="d-flex justify-content-between border-top py-1"><span>${AB.badge(l.status)} <span class="text-muted">${AB.esc(l.deviceName || '')}</span></span><span class="text-muted">${SH.fmtDt(l.createdAt)}</span></div>`).join('') || '<div class="text-muted">No login events yet.</div>'}
              </div>
            </div>
          </div>
        </div>`;
    } else if (SH.tab === 'roles') {
      const roles = await AB.api('/security/roles');
      const canEdit = SH.can('F02', 'ADMIN');
      body = `
        <div class="ab-card p-4">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h6 class="fw-bold mb-0">Role Permission Matrix (${roles.length} Role Profiles)</h6>
              <div class="small text-muted">Each role has its own permission levels across Features 1–15.</div>
            </div>
            ${canEdit ? `<form class="d-flex gap-1" onsubmit="SH.addRole(event)">
              <input id="sh-rc" class="form-control form-control-sm" placeholder="ROLE_CODE" style="width:125px;" required />
              <input id="sh-rn" class="form-control form-control-sm" placeholder="Display Name" style="width:150px;" required />
              <button class="btn btn-teal btn-sm" type="submit">+ Role</button>
            </form>` : ''}
          </div>
          <div class="table-responsive"><table class="table table-sm small align-middle mb-0">
            <thead><tr><th>Role</th>${SH.ov.features.map(f => `<th class="text-center" title="${AB.esc(f.title)}">${f.num}</th>`).join('')}<th></th></tr></thead>
            <tbody>${roles.map(r => `<tr>
              <td class="text-nowrap"><div class="fw-bold">${AB.esc(r.displayName)}</div><div class="mono text-muted" style="font-size:10px;">${AB.esc(r.code)}${r.orgIsolated?' · Org-Isolated':''}</div></td>
              ${SH.ov.features.map(f => {
                const v = (r.perms || {})[f.code] || 'NONE';
                return canEdit
                  ? `<td><select data-rp="${r.id}" data-fc="${f.code}" class="form-select form-select-sm px-1 py-0" style="font-size:10px;min-width:60px;">${['NONE','READ','WRITE','ADMIN'].map(lv => `<option value="${lv}" ${v===lv?'selected':''}>${lv}</option>`).join('')}</select></td>`
                  : `<td class="text-center">${SH.lvlBadge(v)}</td>`;
              }).join('')}
              <td class="text-end">${canEdit ? `<button class="btn btn-teal btn-sm py-0 px-2" onclick="SH.saveRole(${r.id})">Save</button>` : ''}</td>
            </tr>`).join('')}</tbody>
          </table></div>
        </div>`;
    } else {
      const [audits, incidents, backups, policy, sessions] = await Promise.all([
        SH.can('F09', 'READ') ? AB.api('/security/audit').catch(() => []) : Promise.resolve([]),
        SH.can('F14', 'READ') ? AB.api('/security/incidents').catch(() => []) : Promise.resolve([]),
        SH.can('F13', 'ADMIN') ? AB.api('/security/backups').catch(() => []) : Promise.resolve([]),
        SH.can('F15', 'READ') ? AB.api('/security/policy').catch(() => null) : Promise.resolve(null),
        SH.can('F07', 'ADMIN') ? AB.api('/security/sessions/all').catch(() => []) : Promise.resolve([])
      ]);
      body = `
        <div class="row g-3">
          ${policy ? `<div class="col-lg-6"><div class="ab-card p-4 h-100">
            <h6 class="fw-bold mb-2">15. Security Policy &amp; IP Rules</h6>
            <form onsubmit="SH.savePolicy(event)" class="row g-2">
              <div class="col-6"><label class="small fw-semibold">Max Login Fails</label><input id="sp-max" type="number" class="form-control form-control-sm" value="${policy.maxLoginAttempts}" /></div>
              <div class="col-6"><label class="small fw-semibold">Lockout Minutes</label><input id="sp-lock" type="number" class="form-control form-control-sm" value="${policy.lockoutMinutes}" /></div>
              <div class="col-6"><label class="small fw-semibold">Min Password Len</label><input id="sp-pw" type="number" class="form-control form-control-sm" value="${policy.minPasswordLength}" /></div>
              <div class="col-6"><label class="small fw-semibold">Session Hours</label><input id="sp-ttl" type="number" class="form-control form-control-sm" value="${policy.sessionTimeoutHours}" /></div>
              <div class="col-6"><label class="small fw-semibold">IP Allowlist</label><input id="sp-ipa" class="form-control form-control-sm" placeholder="Optional CSV" value="${AB.esc(policy.ipAllowlist || '')}" /></div>
              <div class="col-6"><label class="small fw-semibold">IP Blocklist</label><input id="sp-ipb" class="form-control form-control-sm" placeholder="Optional CSV" value="${AB.esc(policy.ipBlocklist || '')}" /></div>
              <div class="col-12"><button type="submit" class="btn btn-teal btn-sm px-4 mt-1">Save Rules</button></div>
            </form>
          </div></div>` : ''}

          ${SH.can('F13', 'ADMIN') ? `<div class="col-lg-6"><div class="ab-card p-4 h-100">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold mb-0">13. Encrypted Backups (${backups.length})</h6>
              <button class="btn btn-teal btn-sm" onclick="SH.newBackup()">+ Save Backup</button>
            </div>
            <div style="max-height:200px;overflow:auto;" class="small">
              ${backups.map(b => `<div class="d-flex justify-content-between align-items-center border-top py-2"><span><strong class="mono">${AB.esc(b.backupCode)}</strong> · ${SH.fmtBytes(b.sizeBytes)} · ${AB.badge(b.status)}</span><span><button class="btn btn-soft-light btn-sm py-0" onclick="SH.checkBackup(${b.id})">Verify</button> <button class="btn btn-soft-light btn-sm py-0" onclick="AB.downloadFile('/api/security/backups/${b.id}/download','${AB.esc(b.fileName)}')"><i class="bi bi-download"></i></button> <button class="btn btn-link btn-sm text-danger p-0" onclick="SH.delBackup(${b.id})"><i class="bi bi-trash"></i></button></span></div>`).join('') || '<div class="text-muted">No backups yet.</div>'}
            </div>
          </div></div>` : ''}

          ${SH.can('F14', 'READ') ? `<div class="col-lg-6"><div class="ab-card p-4 h-100">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold mb-0">14. Security Incidents (${incidents.length})</h6>
              <button class="btn btn-soft-light btn-sm py-0" onclick="SH.reportInc()">+ Report</button>
            </div>
            <div style="max-height:200px;overflow:auto;" class="small">
              ${incidents.map(i => `<div class="d-flex justify-content-between align-items-center border-top py-2 gap-2"><div><strong>${AB.esc(i.title)}</strong><div class="text-muted" style="font-size:11px;">${AB.esc(i.affectedEmail || 'System')} · ${SH.fmtDt(i.createdAt)}</div></div>${SH.can('F14','ADMIN')?`<select class="form-select form-select-sm" style="width:120px;" onchange="SH.setInc(${i.id},this.value)">${['OPEN','INVESTIGATING','RESOLVED'].map(s=>`<option value="${s}" ${i.status===s?'selected':''}>${s}</option>`).join('')}</select>`:AB.badge(i.status)}</div>`).join('') || '<div class="text-muted">No open incidents.</div>'}
            </div>
          </div></div>` : ''}

          ${SH.can('F07', 'ADMIN') ? `<div class="col-lg-6"><div class="ab-card p-4 h-100">
            <h6 class="fw-bold mb-2">7. All Active Sessions (${sessions.length})</h6>
            <div style="max-height:200px;overflow:auto;" class="small">
              ${sessions.map(s => `<div class="d-flex justify-content-between align-items-center border-top py-1"><span>${AB.esc(s.email)} <span class="text-muted">(${AB.esc(s.device)})</span></span>${s.current?'<span class="badge bg-success-subtle text-success">You</span>':`<button class="btn btn-outline-danger btn-sm py-0" onclick="SH.killSess('${AB.esc(s.jti)}')">End</button>`}</div>`).join('')}
            </div>
          </div></div>` : ''}

          ${SH.can('F09', 'READ') ? `<div class="col-12"><div class="ab-card p-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold mb-0">9. Audit Logs (${audits.length})</h6>
              <div class="d-flex gap-2"><button class="btn btn-soft-light btn-sm" onclick="verifyChain()">Verify SHA-256</button><button class="btn btn-teal btn-sm" onclick="AB.downloadFile('/api/security/audit/export','mereb-audit-logs.csv')">Export CSV</button></div>
            </div>
            <div class="table-responsive" style="max-height:260px;overflow:auto;"><table class="table table-sm small mb-0">
              <thead><tr><th>Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>${audits.slice(0, 60).map(a => `<tr><td class="text-nowrap text-muted">${SH.fmtDt(a.createdAt)}</td><td>${AB.esc(a.actorEmail)}</td><td>${AB.esc(a.actorRole)}</td><td class="fw-semibold">${AB.esc(a.action)}</td><td class="text-muted">${AB.esc(a.details || '')}</td></tr>`).join('')}</tbody>
            </table></div>
          </div></div>` : ''}
        </div>`;
    }

    box.innerHTML = `
      <div class="ab-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h5 class="fw-bold mb-0"><i class="bi bi-shield-check me-2 text-emerald"></i>Privacy &amp; Security</h5>
            <div class="small text-muted">Role permissions, 2FA, privacy controls, monitoring, backups &amp; security policies.</div>
          </div>
          <span class="badge rounded-pill bg-light text-dark border small">Role: ${AB.esc(SH.ov.role)}</span>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-3">${tabs.map(([k, ico, lbl]) => `<button type="button" class="btn btn-sm ${SH.tab===k?'btn-teal':'btn-soft-light'}" onclick="SH.view(SH.box(),'${k}')"><i class="bi ${ico} me-1"></i>${lbl}</button>`).join('')}</div>
        ${body}
      </div>`;
    } catch (err) {
      if (box) box.innerHTML = `<div class="alert alert-danger">${AB.esc(err.message || 'Failed to load section.')}</div>`;
    }
  },

  openFeature(code) {
    if (code === 'F02') return SH.view(SH.box(), 'roles');
    if (code === 'F04') return openSection(curUser.role === 'SUPPLIER' ? 'my-bids' : 'tenders');
    if (['F08', 'F09', 'F13', 'F14', 'F15'].includes(code) && (SH.can('F09','READ') || SH.can('F13','ADMIN') || SH.can('F14','READ') || SH.can('F15','READ'))) {
      return SH.view(SH.box(), 'ops');
    }
    return SH.view(SH.box(), 'mine');
  },

  async setup2fa() {
    const r = await AB.api('/security/2fa/setup', { method: 'POST' });
    document.getElementById('sh-2fa-box').innerHTML = `<div class="p-2 rounded bg-light text-dark border small"><div>Key: <strong class="mono user-select-all">${AB.esc(r.secret)}</strong></div><form class="d-flex gap-2 mt-2" onsubmit="SH.enable2fa(event)"><input id="sh-2fa-code" class="form-control form-control-sm mono" maxlength="6" placeholder="6-digit code" style="max-width:130px;" required /><button class="btn btn-teal btn-sm" type="submit">Enable</button></form></div>`;
  },
  async enable2fa(e) { e.preventDefault(); try { await AB.api('/security/2fa/enable', { method: 'POST', body: { code: document.getElementById('sh-2fa-code').value.trim() } }); AB.toast('2FA enabled!'); SH.view(SH.box()); } catch (err) { AB.toast(err.message, 'danger'); } },
  async disable2fa() { await AB.api('/security/2fa/disable', { method: 'POST' }); AB.toast('2FA disabled.'); SH.view(SH.box()); },
  async sendOtp() { const r = await AB.api('/security/phone/send-otp', { method: 'POST' }); document.getElementById('sh-otp-msg').textContent = r.localOtpCode ? `Code: ${r.localOtpCode}` : r.message; },
  async verifyOtp(e) { e.preventDefault(); try { await AB.api('/security/phone/verify-otp', { method: 'POST', body: { code: document.getElementById('sh-otp-code').value.trim() } }); AB.toast('Phone verified!'); SH.view(SH.box()); } catch (err) { AB.toast(err.message, 'danger'); } },
  async savePrivacy(e) { e.preventDefault(); await AB.api('/security/privacy', { method: 'PUT', body: { profileVisibility: document.getElementById('sh-pv-prof').value, cvVisibility: document.getElementById('sh-pv-cv').value, contactVisibility: document.getElementById('sh-pv-cont').value, hideSalary: document.getElementById('sh-pv-sal').checked, alertLogin: document.getElementById('sh-al-log').checked, alertPassword: document.getElementById('sh-al-pw').checked, alertNewDevice: document.getElementById('sh-al-dev').checked, alertUnauthorized: document.getElementById('sh-al-un').checked } }); AB.toast('Privacy choices saved!'); },
  async consent(consentType, accepted) { await AB.api('/security/consents', { method: 'POST', body: { consentType, accepted } }); AB.toast(accepted ? 'Consent saved!' : 'Consent withdrawn.'); SH.view(SH.box()); },
  async submitReq(e) { e.preventDefault(); await AB.api('/security/requests', { method: 'POST', body: { requestType: document.getElementById('sh-req-t').value, details: document.getElementById('sh-req-d').value.trim() } }); AB.toast('Request sent!'); SH.view(SH.box()); },
  async logoutAll() { if (!confirm('Sign out from ALL devices?')) return; await AB.api('/security/sessions/revoke-all', { method: 'POST' }); AB.clearSession(); location.href = '/login.html'; },
  async addRole(e) { e.preventDefault(); try { await AB.api('/security/roles', { method: 'POST', body: { code: document.getElementById('sh-rc').value.trim(), displayName: document.getElementById('sh-rn').value.trim() } }); AB.toast('Role added!'); SH.view(SH.box()); } catch (err) { AB.toast(err.message, 'danger'); } },
  async saveRole(id) { const perms = {}; document.querySelectorAll(`select[data-rp="${id}"]`).forEach(el => { perms[el.dataset.fc] = el.value; }); await AB.api(`/security/roles/${id}`, { method: 'PUT', body: { perms } }); AB.toast('Role permissions saved!'); },
  async savePolicy(e) { e.preventDefault(); await AB.api('/security/policy', { method: 'PUT', body: { maxLoginAttempts: document.getElementById('sp-max').value, lockoutMinutes: document.getElementById('sp-lock').value, minPasswordLength: document.getElementById('sp-pw').value, sessionTimeoutHours: document.getElementById('sp-ttl').value, ipAllowlist: document.getElementById('sp-ipa').value.trim(), ipBlocklist: document.getElementById('sp-ipb').value.trim() } }); AB.toast('Security rules saved!'); },
  async newBackup() { const b = await AB.api('/security/backups', { method: 'POST' }); AB.toast(`Backup ${b.backupCode} saved!`); SH.view(SH.box()); },
  async checkBackup(id) { const r = await AB.api(`/security/backups/${id}/verify`, { method: 'POST' }); AB.toast(r.valid ? 'Backup verified intact!' : 'Check failed!', r.valid ? 'success' : 'danger'); SH.view(SH.box()); },
  async delBackup(id) { if (!confirm('Delete this backup?')) return; await AB.api(`/security/backups/${id}`, { method: 'DELETE' }); AB.toast('Backup deleted.'); SH.view(SH.box()); },
  async reportInc() { const title = prompt('Short incident title:'); if (!title) return; await AB.api('/security/incidents', { method: 'POST', body: { title, severity: 'MEDIUM' } }); AB.toast('Incident reported.'); SH.view(SH.box()); },
  async setInc(id, status) { await AB.api(`/security/incidents/${id}`, { method: 'PATCH', body: { status } }); AB.toast('Updated.'); },
  async killSess(jti) { await AB.api(`/security/sessions/${encodeURIComponent(jti)}`, { method: 'DELETE' }); AB.toast('Session ended.'); SH.view(SH.box()); }
};
