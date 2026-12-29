// =========================================================
// AddisBridge — Simple Shared JavaScript Helpers
// =========================================================

function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money(val) {
  if (val === null || val === undefined || val === '') return '—';
  return 'ETB ' + Number(val).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function compactMoney(val) {
  const n = Number(val || 0);
  if (n >= 1e6) return 'ETB ' + (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return 'ETB ' + (n / 1e3).toFixed(0) + 'K';
  return 'ETB ' + n.toFixed(0);
}

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  const label = String(status || '').replace(/_/g, ' ');
  return `<span class="badge badge-${esc(s)}">${esc(label)}</span>`;
}

function getToken() { return localStorage.getItem('ab_token'); }
function getUser() {
  try { return JSON.parse(localStorage.getItem('ab_user') || 'null'); }
  catch { return null; }
}
function saveSession(token, user) {
  localStorage.setItem('ab_token', token);
  localStorage.setItem('ab_user', JSON.stringify(user));
}
function clearSession() {
  localStorage.removeItem('ab_token');
  localStorage.removeItem('ab_user');
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = 'Bearer ' + token;
  if (options.body && typeof options.body === 'object') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch('/api' + url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function toast(msg, isError = false) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = isError ? 'error' : '';
  el.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3800);
}

function openModal(title, htmlContent) {
  let bg = document.getElementById('ab-modal');
  if (!bg) {
    bg = document.createElement('div');
    bg.id = 'ab-modal';
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><div class="modal-head"><h3 id="ab-modal-title"></h3><button class="btn btn-outline btn-sm" onclick="closeModal()">Close</button></div><div id="ab-modal-body"></div></div>`;
    bg.onclick = (e) => { if (e.target === bg) closeModal(); };
    document.body.appendChild(bg);
  }
  document.getElementById('ab-modal-title').textContent = title;
  document.getElementById('ab-modal-body').innerHTML = htmlContent;
  bg.classList.add('show');
}
function closeModal() {
  const bg = document.getElementById('ab-modal');
  if (bg) bg.classList.remove('show');
}

function togglePw(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const showing = inp.type === 'text';
  inp.type = showing ? 'password' : 'text';
  btn.textContent = showing ? 'Show' : 'Hide';
}

async function toggleSaveItem(itemType, itemId, btn) {
  if (!getUser()) return location.href = '/login.html';
  try {
    const r = await api('/saved/toggle', { method: 'POST', body: { item_type: itemType, item_id: itemId } });
    if (btn) btn.textContent = r.saved ? 'Saved ★' : 'Save';
    toast(r.saved ? 'Saved to bookmarks!' : 'Removed from bookmarks.');
  } catch (err) { toast(err.message, true); }
}

function renderNav(active) {
  const user = getUser();
  const nav = document.getElementById('navbar');
  if (!nav) return;
  nav.className = 'navbar';
  nav.innerHTML = `
    <div class="container nav-inner">
      <a href="/index.html" class="brand">Addis<span>Bridge</span></a>
      <div class="nav-links">
        <a href="/index.html" class="${active === 'home' ? 'active' : ''}">Home</a>
        <a href="/jobs.html" class="${active === 'jobs' ? 'active' : ''}">Jobs</a>
        <a href="/tenders.html" class="${active === 'tenders' ? 'active' : ''}">E-Tenders</a>
        ${user
          ? `<a href="/dashboard.html" class="btn btn-primary btn-sm">Dashboard (${esc(user.role.replace('_', ' '))}) <span id="nav-notif-count"></span></a>
             <button class="btn btn-outline btn-sm" onclick="logout()">Sign Out</button>`
          : `<a href="/login.html" class="btn btn-primary btn-sm">Sign In / Register</a>`}
      </div>
    </div>`;

  if (user) {
    api('/notifications').then(n => {
      const el = document.getElementById('nav-notif-count');
      if (el && n.unread > 0) el.innerHTML = `<span class="notif-pill">${n.unread}</span>`;
    }).catch(() => {});
  }
}

async function logout() {
  try { await api('/logout', { method: 'POST' }); } catch {}
  clearSession();
  location.href = '/index.html';
}

async function downloadCsv(type) {
  const res = await fetch(`/api/export/${type}`, { headers: { Authorization: 'Bearer ' + getToken() } });
  if (!res.ok) return toast('Export failed or not permitted.', true);
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `addisbridge-${type}.csv`;
  a.click();
}

function downloadPdf(endpoint) {
  if (!getToken()) return toast('Please sign in first.', true);
  const sep = endpoint.includes('?') ? '&' : '?';
  window.open(`/api/pdf/${endpoint}${sep}token=${encodeURIComponent(getToken())}`, '_blank');
}
