/* AddisBridge — Utilities, XSS escaping, ETB/FX currency, SVG icons & charts */
window.AB = window.AB || {};

AB.REGIONS = [
  'Addis Ababa', 'Oromia', 'Amhara', 'Sidama', 'Tigray', 'SNNPR',
  'Dire Dawa', 'Somali', 'Afar', 'Harari', 'Benishangul-Gumuz', 'Gambela', 'South West'
];

AB.ROLE_LABELS = {
  JOB_SEEKER: 'Job Seeker',
  EMPLOYER: 'Employer',
  RECRUITMENT_AGENCY: 'Recruitment Agency',
  PROCUREMENT_ENTITY: 'Procurement Entity',
  EVALUATOR: 'Evaluation Committee',
  SUPPLIER: 'Supplier / Contractor',
  ADMIN: 'Administrator'
};

AB.CURRENCY_RATES = { ETB: 1, USD: 0.0079, EUR: 0.0073 };
AB.DISPLAY_CURRENCY = localStorage.getItem('ab_currency') || 'ETB';

AB.setCurrency = function (cur) {
  if (!['ETB', 'USD', 'EUR'].includes(cur)) return;
  AB.DISPLAY_CURRENCY = cur;
  localStorage.setItem('ab_currency', cur);
};

AB.formatMoney = function (amountEtb, opts = {}) {
  if (amountEtb === null || amountEtb === undefined || amountEtb === '') return '—';
  const num = Number(amountEtb);
  if (Number.isNaN(num)) return '—';
  const cur = opts.forceCurrency || AB.DISPLAY_CURRENCY || 'ETB';
  const rate = AB.CURRENCY_RATES[cur] || 1;
  const converted = num * rate;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: opts.decimals !== undefined ? opts.decimals : (converted >= 10000 ? 0 : 2),
    maximumFractionDigits: opts.decimals !== undefined ? opts.decimals : (converted >= 10000 ? 0 : 2)
  });
  return cur === 'ETB' ? `ETB ${formatted}` : `${cur === 'USD' ? '$' : '€'}${formatted}`;
};

AB.formatCompactMoney = function (amountEtb) {
  const num = Number(amountEtb || 0);
  const cur = AB.DISPLAY_CURRENCY || 'ETB';
  const val = num * (AB.CURRENCY_RATES[cur] || 1);
  const prefix = cur === 'ETB' ? 'ETB ' : cur === 'USD' ? '$' : '€';
  if (val >= 1e9) return `${prefix}${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${prefix}${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `${prefix}${(val / 1e3).toFixed(0)}K`;
  return `${prefix}${val.toFixed(0)}`;
};

// Strict HTML escaping to defend against XSS across all dynamic templates
AB.esc = function (val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

AB.formatDate = function (val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return AB.esc(val);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

AB.formatDateTime = function (val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return AB.esc(val);
  return d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

AB.daysUntil = function (val) {
  if (!val) return null;
  const diff = new Date(val).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

AB.humanize = function (str) {
  if (!str) return '—';
  return String(str).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
};

AB.badgeClass = function (status) {
  const s = String(status || '').toUpperCase();
  if (['PUBLISHED', 'VERIFIED', 'ACTIVE', 'AWARDED', 'ACCEPTED', 'HIRED', 'APPROVED', 'PAID', 'CLEARED', 'EVALUATED_QUALIFIED'].includes(s)) return 'badge-teal';
  if (['OPENED', 'UNDER_EVALUATION', 'EVALUATED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'IN_PROGRESS', 'CONFIRMED', 'SENT'].includes(s)) return 'badge-blue';
  if (['CLOSED', 'PENDING', 'PENDING_VERIFICATION', 'PENDING_SIGNATURE', 'PENDING_ACCEPTANCE', 'SEALED_SUBMITTED', 'SUBMITTED', 'UNDER_REVIEW'].includes(s)) return 'badge-amber';
  if (['REJECTED', 'SUSPENDED', 'CANCELLED', 'WITHDRAWN', 'FLAGGED_TAMPERED', 'DISQUALIFIED_TECH', 'DECLINED', 'NOT_SELECTED'].includes(s)) return 'badge-red';
  if (['GOVERNMENT', 'SOE'].includes(s)) return 'badge-violet';
  return 'badge-slate';
};

AB.statusBadge = function (status) {
  return `<span class="badge ${AB.badgeClass(status)}">${AB.esc(AB.humanize(status))}</span>`;
};

// Crisp Lucide-style inline SVG icons (100% offline-safe)
AB.ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
  briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
  gavel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M8 10h.01"/></svg>',
  award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></svg>',
  printer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  mapPin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  clipboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
  database: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>'
};

AB.icon = (name) => {
  const raw = AB.ICONS[name];
  if (!raw) return '';
  return raw.replace('<svg ', '<svg class="ab-icon" width="16" height="16" aria-hidden="true" ');
};

// Lightweight, responsive offline-safe SVG Bar Chart
AB.renderBarChart = function (rows, { color = '#0f766e', isCurrency = false } = {}) {
  if (!rows || !rows.length) return `<div class="empty-state"><p>No chart data yet</p></div>`;
  const max = Math.max(...rows.map(r => Number(r.val || 0)), 1);
  return `<div class="flex-col gap-3">` + rows.map(r => {
    const v = Number(r.val || 0);
    const pct = Math.max(4, Math.round(v * 100 / max));
    const display = isCurrency ? AB.formatCompactMoney(v) : v.toLocaleString('en-US');
    return `
      <div>
        <div class="flex justify-between text-sm mb-1">
          <span class="fw-600 truncate">${AB.esc(AB.humanize(r.label))}</span>
          <span class="mono fw-600 muted num">${AB.esc(display)}</span>
        </div>
        <div class="progress" style="height:9px;"><span style="width:${pct}%;background:${color};"></span></div>
      </div>`;
  }).join('') + `</div>`;
};

// Offline-safe SVG Donut Chart
AB.renderDonutChart = function (rows) {
  if (!rows || !rows.length) return `<div class="empty-state"><p>No data</p></div>`;
  const colors = ['#0f766e', '#d97706', '#1d4ed8', '#6d28d9', '#dc2626', '#475569'];
  const total = rows.reduce((s, r) => s + Number(r.val || 0), 0) || 1;
  let offset = 0;
  const r = 42, c = 2 * Math.PI * r;
  const arcs = rows.map((row, i) => {
    const frac = Number(row.val || 0) / total;
    const len = frac * c;
    const seg = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="18" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
    offset += len;
    return seg;
  }).join('');
  const legend = rows.map((row, i) => `
    <div class="flex items-center justify-between text-sm gap-2">
      <span class="flex items-center gap-2"><span style="width:10px;height:10px;border-radius:3px;background:${colors[i % colors.length]};display:inline-block;"></span>${AB.esc(AB.humanize(row.label))}</span>
      <span class="fw-600 num">${Number(row.val || 0)}</span>
    </div>`).join('');
  return `
    <div class="flex items-center gap-6 flex-wrap">
      <svg width="120" height="120" viewBox="0 0 120 120" style="flex-shrink:0;">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="18"/>
        ${arcs}
        <text x="60" y="64" text-anchor="middle" font-size="16" font-weight="800" fill="#0f172a">${total}</text>
      </svg>
      <div class="flex-col gap-2 flex-1" style="min-width:160px;">${legend}</div>
    </div>`;
};
