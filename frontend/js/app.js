/* AddisBridge — Shared Frontend Utilities & API Client */
const AB = {
  esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  },
  money(v) {
    if (v === null || v === undefined || v === '') return '—';
    return 'ETB ' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
  },
  compactMoney(v) {
    const n = Number(v || 0);
    if (n >= 1e9) return 'ETB ' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return 'ETB ' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return 'ETB ' + (n / 1e3).toFixed(0) + 'K';
    return 'ETB ' + n.toFixed(0);
  },
  token() { return localStorage.getItem('ab_jwt'); },
  user() { try { return JSON.parse(localStorage.getItem('ab_user') || 'null'); } catch { return null; } },
  saveSession(token, user) {
    localStorage.setItem('ab_jwt', token);
    localStorage.setItem('ab_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('ab_jwt');
    localStorage.removeItem('ab_user');
  },
  async api(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    const tok = AB.token();
    if (tok) headers['Authorization'] = 'Bearer ' + tok;
    const isForm = opts.body instanceof FormData;
    if (opts.body && !isForm && typeof opts.body === 'object') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    const res = await fetch('/api' + path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  },
  badge(status) {
    const s = String(status || '').toUpperCase();
    let cls = 'bg-secondary-subtle text-secondary';
    if (['OPEN','ACTIVE','AWARDED','VERIFIED','EVALUATED','SHORTLISTED','RENEWED','HIRED'].includes(s)) cls = 'bg-success-subtle text-success';
    else if (['PUBLISHED','UNDER_EVALUATION','INTERVIEW','OPENED','OFFERED'].includes(s)) cls = 'bg-primary-subtle text-primary';
    else if (['SEALED','CLOSED','PENDING','PENDING_SIGNATURE','SUBMITTED'].includes(s)) cls = 'bg-warning-subtle text-warning-emphasis';
    else if (['REJECTED','SUSPENDED','TERMINATED','WITHDRAWN','NOT_SELECTED','CANCELLED'].includes(s)) cls = 'bg-danger-subtle text-danger';
    return `<span class="badge ab-badge ${cls}">${AB.esc(s.replace(/_/g, ' '))}</span>`;
  },
  toast(msg, type = 'success') {
    let area = document.getElementById('ab-toast-area');
    if (!area) {
      area = document.createElement('div');
      area.id = 'ab-toast-area';
      document.body.appendChild(area);
    }
    const color = type === 'danger' ? 'text-bg-danger' : type === 'warning' ? 'text-bg-warning' : 'text-bg-dark';
    const el = document.createElement('div');
    el.className = `toast align-items-center show ${color} border-0 shadow`;
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${AB.esc(msg)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" onclick="this.closest('.toast').remove()"></button></div>`;
    area.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  },
  excerpt(v, max = 120) {
    const s = String(v || '').trim();
    if (s.length <= max) return AB.esc(s);
    return AB.esc(s.slice(0, max).replace(/[\s.,;:!?-]+$/, '')) + '…';
  },
  togglePw(id, btn) {
    const inp = document.getElementById(id);
    if (!inp) return;
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    btn.innerHTML = isPw ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
  },
  async downloadFile(url, filename) {
    try {
      const headers = {};
      const tok = AB.token();
      if (tok) headers['Authorization'] = 'Bearer ' + tok;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename || 'download';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    } catch (err) {
      AB.toast(err.message, 'danger');
    }
  },
  downloadReport(path, filename) {
    const fallback = 'addisbridge-' + path.replace(/\//g, '-').replace(/-excel$/, '.xls').replace(/-pdf$/, '.pdf');
    return AB.downloadFile('/api/reports/' + path, filename || fallback);
  },
  async logout() {
    try { await AB.api('/auth/logout', { method: 'POST' }); } catch {}
    AB.clearSession();
    location.href = '/index.html';
  },
  renderNavbar(active = '') {
    const el = document.getElementById('ab-nav');
    if (!el) return;
    const u = AB.user();
    el.innerHTML = `
      <nav class="navbar navbar-expand-lg ab-navbar sticky-top">
        <div class="container">
          <a class="navbar-brand d-flex align-items-center gap-2 fw-bold text-dark" href="/index.html">
            <span class="brand-badge"><i class="bi bi-layers-half"></i></span>
            <span>AddisBridge</span>
          </a>
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="mainNav">
            <ul class="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-3 gap-lg-1">
              <li class="nav-item"><a class="nav-link ${active === 'home' ? 'active fw-semibold text-teal' : ''}" href="/index.html">Home</a></li>
              <li class="nav-item"><a class="nav-link ${active === 'jobs' ? 'active fw-semibold' : ''}" href="/jobs.html">Jobs</a></li>
              <li class="nav-item"><a class="nav-link ${active === 'tenders' ? 'active fw-semibold' : ''}" href="/tenders.html">E-Tenders</a></li>
              <li class="nav-item"><a class="nav-link" href="/index.html#about">About</a></li>
              <li class="nav-item"><a class="nav-link" href="/swagger-ui.html" target="_blank">API Docs</a></li>
            </ul>
            <div class="d-flex gap-2">
              ${u
                ? `<a href="/dashboard.html" class="btn btn-teal btn-sm px-3"><i class="bi bi-speedometer2 me-1"></i>Dashboard</a>
                   <button class="btn btn-outline-secondary btn-sm px-3" onclick="AB.logout()">Sign Out</button>`
                : `<a href="/login.html" class="btn btn-outline-secondary btn-sm px-3">Sign In</a>
                   <a href="/register.html" class="btn btn-teal btn-sm px-3">Register</a>`}
            </div>
          </div>
        </div>
      </nav>`;
  },
  renderFooter() {
    const el = document.getElementById('ab-footer');
    if (!el) return;
    el.innerHTML = `
      <footer class="ab-footer py-5 mt-5">
        <div class="container">
          <div class="row g-4">
            <div class="col-lg-4">
              <div class="d-flex align-items-center gap-2 mb-2 text-white fw-bold fs-5">
                <span class="brand-badge"><i class="bi bi-layers-half"></i></span> AddisBridge
              </div>
              <p class="small mb-2">Integrated Online Job Recruitment, Employment Management &amp; Cryptographically Sealed E-Bidding Platform.</p>
              <div class="small text-info"><i class="bi bi-shield-lock me-1"></i>AES-256-GCM · SHA-256 Audit Chain · BCrypt</div>
            </div>
            <div class="col-6 col-lg-2">
              <h6 class="text-white mb-2">Platform</h6>
              <ul class="list-unstyled small d-grid gap-1">
                <li><a href="/jobs.html">Job Vacancies</a></li>
                <li><a href="/tenders.html">E-Tenders</a></li>
                <li><a href="/register.html">Create Account</a></li>
              </ul>
            </div>
            <div class="col-6 col-lg-3">
              <h6 class="text-white mb-2">Developers</h6>
              <ul class="list-unstyled small d-grid gap-1">
                <li><a href="/swagger-ui.html" target="_blank">Swagger / OpenAPI 3</a></li>
                <li><a href="/api/public/health" target="_blank">API Health Check</a></li>
              </ul>
            </div>
            <div class="col-lg-3">
              <h6 class="text-white mb-2">Contact</h6>
              <p class="small mb-1"><i class="bi bi-geo-alt me-1"></i> Bole Sub-City, Addis Ababa, Ethiopia</p>
              <p class="small mb-1"><i class="bi bi-envelope me-1"></i> support@addisbridge.et</p>
              <p class="small mb-0"><i class="bi bi-telephone me-1"></i> +251-11-550-0100</p>
            </div>
          </div>
          <hr class="border-secondary my-4" />
          <div class="d-flex justify-content-between flex-wrap gap-2 small">
            <span>&copy; 2026 AddisBridge Job &amp; E-Bidding System.</span>
            <span>Java 21 · Spring Boot · MySQL / H2 · Bootstrap 5 · ETB</span>
          </div>
        </div>
      </footer>`;
  }
};
