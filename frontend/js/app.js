/* Mereb — Shared Frontend Utilities & API Client */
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
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 25000);
    try {
      const res = await fetch('/api' + path, { ...opts, headers, signal: ctrl.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Server took too long to respond. Please try again.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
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
  cleanPlain(v) {
    return String(v || '')
      .replace(/\*\*/g, '')
      .replace(/^\s*[-*•]\s+/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
  },
  excerpt(v, max = 120) {
    const s = AB.cleanPlain(v);
    if (s.length <= max) return AB.esc(s);
    return AB.esc(s.slice(0, max).replace(/[\s.,;:!?-]+$/, '')) + '…';
  },
  formatText(v) {
    // XSS-safe formatter: escapes HTML first, then renders **bold** and - bullet lists cleanly
    let text = String(v || '').trim();
    if (!text) return '';
    // Put inline markdown headings and inline " - " list items onto clean lines
    text = text
      .replace(/\s+(\*\*[^*]+:\*\*)/g, '\n\n$1\n')
      .replace(/:\*\*\s+-\s+/g, ':**\n- ')
      .replace(/\s+-\s+(?=[A-Z0-9])/g, '\n- ');
    const lines = text.split(/\r?\n/);
    let html = '';
    let inList = false;
    const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { closeList(); continue; }
      const isBullet = /^[-*•]\s+/.test(line);
      const rendered = AB.esc(isBullet ? line.replace(/^[-*•]\s+/, '') : line)
        .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-dark">$1</strong>')
        .replace(/\*\*/g, '');
      if (isBullet) {
        if (!inList) { html += '<ul class="mb-3 ps-3 text-secondary small d-grid gap-1">'; inList = true; }
        html += `<li>${rendered}</li>`;
      } else {
        closeList();
        const isHeading = /^\*\*[^*]+:?\*\*$/.test(line);
        html += isHeading
          ? `<h6 class="fw-bold mt-3 mb-2" style="color:#123B36;">${rendered}</h6>`
          : `<p class="small text-secondary mb-2 lh-base">${rendered}</p>`;
      }
    }
    closeList();
    return html;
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
    const fallback = 'mereb-' + path.replace(/\//g, '-').replace(/-excel$/, '.xls').replace(/-pdf$/, '.pdf');
    return AB.downloadFile('/api/reports/' + path, filename || fallback);
  },
  async logout() {
    try { await AB.api('/auth/logout', { method: 'POST' }); } catch {}
    AB.clearSession();
    location.href = '/index.html';
  },
  initTheme() {
    if (localStorage.getItem('mereb_theme') === 'dark') document.body.classList.add('mereb-dark');
    else document.body.classList.remove('mereb-dark');
    AB.syncThemeBtn();
  },
  toggleTheme() {
    const dark = document.body.classList.toggle('mereb-dark');
    localStorage.setItem('mereb_theme', dark ? 'dark' : 'light');
    AB.syncThemeBtn();
    if (typeof DF !== 'undefined' && DF.updateThemeIcon) DF.updateThemeIcon();
    AB.toast(dark ? 'Dark mode enabled.' : 'Light mode enabled.');
  },
  syncThemeBtn() {
    const btn = document.getElementById('ab-theme-btn');
    if (!btn) return;
    const dark = document.body.classList.contains('mereb-dark');
    btn.innerHTML = dark ? '<i class="bi bi-sun-fill"></i>' : '<i class="bi bi-moon-stars-fill"></i>';
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', btn.title);
  },
  renderNavbar(active = '') {
    AB.initTheme();
    const el = document.getElementById('ab-nav');
    if (!el) return;
    const u = AB.user();
    el.innerHTML = `
      <nav class="navbar navbar-expand-lg ab-navbar sticky-top">
        <div class="container">
          <a class="ab-wordmark" href="/index.html">
            <img src="/images/mereb-logo.png" alt="Mereb logo" class="mereb-logo" />
            <span>Mereb<span class="dot">.</span></span>
          </a>
          <div class="d-flex align-items-center gap-2 d-lg-none">
            <button type="button" id="ab-theme-btn-m" class="btn btn-soft-light btn-sm ab-theme-toggle" onclick="AB.toggleTheme()" aria-label="Toggle dark mode"><i class="bi bi-moon-stars-fill"></i></button>
            <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-label="Toggle navigation">
              <span class="navbar-toggler-icon"></span>
            </button>
          </div>
          <div class="collapse navbar-collapse" id="mainNav">
            <ul class="navbar-nav ab-nav-center mb-2 mb-lg-0 gap-lg-1">
              <li class="nav-item"><a class="nav-link ${active === 'home' ? 'active' : ''}" href="/index.html">Home</a></li>
              <li class="nav-item"><a class="nav-link ${active === 'jobs' ? 'active' : ''}" href="/jobs.html">Jobs</a></li>
              <li class="nav-item"><a class="nav-link ${active === 'tenders' ? 'active' : ''}" href="/tenders.html">E-Tenders</a></li>
              <li class="nav-item"><a class="nav-link" href="/index.html#about">About</a></li>
            </ul>
            <div class="d-flex gap-2 ms-lg-auto align-items-center">
              <button type="button" id="ab-theme-btn" class="btn btn-soft-light btn-sm d-none d-lg-inline-flex align-items-center justify-content-center ab-theme-toggle" onclick="AB.toggleTheme()" aria-label="Toggle dark mode" title="Switch to dark mode"><i class="bi bi-moon-stars-fill"></i></button>
              ${u
                ? `<a href="/dashboard.html" class="btn btn-violet btn-sm px-3 py-2"><i class="bi bi-grid-1x2 me-1"></i>Dashboard</a>
                   <button class="btn btn-soft-light btn-sm px-3 py-2" onclick="AB.logout()">Sign Out</button>`
                : `<a href="/login.html" class="btn btn-link text-decoration-none fw-semibold btn-sm px-3 ab-signin-link">Sign In</a>
                   <a href="/register.html" class="btn btn-violet btn-sm px-4 py-2">Register</a>`}
            </div>
          </div>
        </div>
      </nav>`;
    const syncAll = () => {
      const dark = document.body.classList.contains('mereb-dark');
      document.querySelectorAll('#ab-theme-btn, #ab-theme-btn-m').forEach(b => {
        b.innerHTML = dark ? '<i class="bi bi-sun-fill"></i>' : '<i class="bi bi-moon-stars-fill"></i>';
        b.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
        b.setAttribute('aria-label', b.title);
      });
    };
    AB.syncThemeBtn = syncAll;
    syncAll();
  },
  renderFooter() {
    const el = document.getElementById('ab-footer');
    if (!el) return;
    el.innerHTML = `
      <footer class="ab-footer py-5 mt-5">
        <div class="container">
          <div class="row g-4">
            <div class="col-lg-5">
              <div class="ab-wordmark mb-2"><img src="/images/mereb-logo.png" alt="Mereb logo" class="mereb-logo" /><span>Mereb<span class="dot">.</span></span></div>
              <p class="small mb-2" style="max-width:340px;">Online job recruitment, employment management, and transparent electronic bidding in one place.</p>
              <div class="small fw-semibold text-violet"><i class="bi bi-shield-check me-1"></i>Secure Accounts &amp; Confidential Bidding</div>
            </div>
            <div class="col-6 col-lg-2">
              <h6 class="mb-2">Platform</h6>
              <ul class="list-unstyled small d-grid gap-1">
                <li><a href="/jobs.html">Job Vacancies</a></li>
                <li><a href="/tenders.html">E-Tenders</a></li>
                <li><a href="/index.html#about">About Us</a></li>
              </ul>
            </div>
            <div class="col-6 col-lg-2">
              <h6 class="mb-2">Account</h6>
              <ul class="list-unstyled small d-grid gap-1">
                <li><a href="/login.html">Sign In</a></li>
                <li><a href="/register.html">Create Account</a></li>
                <li><a href="/dashboard.html">My Dashboard</a></li>
              </ul>
            </div>
            <div class="col-lg-3">
              <h6 class="mb-2">Contact</h6>
              <p class="small mb-1"><i class="bi bi-geo-alt me-1 text-violet"></i>Addis Ababa, Ethiopia</p>
              <p class="small mb-1"><i class="bi bi-envelope me-1 text-violet"></i>merebsupports@gmail.com</p>
              <p class="small mb-0"><i class="bi bi-telephone me-1 text-violet"></i>+251991847604</p>
            </div>
          </div>
          <hr class="my-4" style="border-color:#A9CDB8;" />
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 small">
            <span>&copy; 2027 Mereb. All rights reserved. &middot; <strong>Built by Yonax Technologies</strong></span>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <div class="d-flex align-items-center gap-1 me-1" aria-label="Social media links">
                <a href="https://t.me/mereb_et" target="_blank" rel="noopener" class="ab-social-btn" title="Telegram" aria-label="Telegram"><i class="bi bi-telegram"></i></a>
                <a href="https://linkedin.com/company/mereb" target="_blank" rel="noopener" class="ab-social-btn" title="LinkedIn" aria-label="LinkedIn"><i class="bi bi-linkedin"></i></a>
                <a href="https://facebook.com/mereb.et" target="_blank" rel="noopener" class="ab-social-btn" title="Facebook" aria-label="Facebook"><i class="bi bi-facebook"></i></a>
                <a href="https://x.com/mereb_et" target="_blank" rel="noopener" class="ab-social-btn" title="X (Twitter)" aria-label="X"><i class="bi bi-twitter-x"></i></a>
                <a href="https://youtube.com/@mereb_et" target="_blank" rel="noopener" class="ab-social-btn" title="YouTube" aria-label="YouTube"><i class="bi bi-youtube"></i></a>
                <a href="https://instagram.com/mereb_et" target="_blank" rel="noopener" class="ab-social-btn" title="Instagram" aria-label="Instagram"><i class="bi bi-instagram"></i></a>
              </div>
              <span class="badge rounded-pill border fw-semibold px-3 py-2" style="background:rgba(255,255,255,0.65);color:#123B36;border-color:#A9CDB8!important;"><i class="bi bi-geo-alt-fill me-1 text-emerald"></i>Ethiopia</span>
            </div>
          </div>
        </div>
      </footer>`;
  }
};
