/* AddisBridge — Reusable UI Components (Toast, Modal, Confirm, Stepper, Pagination) */
AB.toast = function (message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = type === 'error' ? AB.icon('x') : type === 'warning' ? AB.icon('bell') : AB.icon('check');
  el.innerHTML = `<span style="display:flex;">${icon}</span><span>${AB.esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.2s'; setTimeout(() => el.remove(), 220); }, 3800);
};

AB.closeModal = function () {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
};

AB.openModal = function ({ title, bodyHtml, footerHtml = '', size = '', onMount = null }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-overlay" id="ab-modal-bg">
      <div class="modal ${size ? 'modal-' + size : ''}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>${AB.esc(title)}</h3>
          <button class="btn btn-ghost btn-icon" id="ab-modal-close" aria-label="Close">${AB.icon('x')}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ''}
      </div>
    </div>`;
  document.getElementById('ab-modal-close').onclick = AB.closeModal;
  document.getElementById('ab-modal-bg').onclick = (e) => { if (e.target.id === 'ab-modal-bg') AB.closeModal(); };
  if (onMount) onMount(root);
};

AB.confirm = function (title, message, onConfirm, danger = false) {
  AB.openModal({
    title,
    size: 'sm',
    bodyHtml: `<p style="color:var(--text-secondary);line-height:1.6;">${AB.esc(message)}</p>`,
    footerHtml: `
      <button class="btn btn-outline" id="cfm-cancel">Cancel</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cfm-ok">Confirm</button>`,
    onMount: () => {
      document.getElementById('cfm-cancel').onclick = AB.closeModal;
      document.getElementById('cfm-ok').onclick = async () => {
        AB.closeModal();
        await onConfirm();
      };
    }
  });
};

AB.stepper = function (steps, currentKey) {
  const curIdx = steps.findIndex(s => s.key === currentKey);
  return `<div class="stepper">` + steps.map((s, i) => {
    const cls = i < curIdx ? 'done' : i === curIdx ? 'current' : '';
    return `
      ${i > 0 ? `<div class="step-line ${i <= curIdx ? 'done' : ''}"></div>` : ''}
      <div class="step ${cls}">
        <span class="step-dot">${i < curIdx ? '✓' : i + 1}</span>
        <span>${AB.esc(s.label)}</span>
      </div>`;
  }).join('') + `</div>`;
};

AB.pagination = function (data, onPage) {
  if (!data || data.totalPages <= 1) return '';
  return `
    <div class="pagination">
      <span class="text-sm muted">Showing page <strong>${data.page}</strong> of <strong>${data.totalPages}</strong> (${data.total} total)</span>
      <div class="flex gap-2">
        <button class="btn btn-outline btn-sm" ${data.page <= 1 ? 'disabled' : ''} data-pg="${data.page - 1}">Previous</button>
        <button class="btn btn-outline btn-sm" ${data.page >= data.totalPages ? 'disabled' : ''} data-pg="${data.page + 1}">Next</button>
      </div>
    </div>`;
};

AB.emptyState = function (iconName, title, subtitle, actionHtml = '') {
  return `
    <div class="empty-state card">
      <div style="width:44px;height:44px;margin:0 auto;border-radius:12px;background:var(--surface-subtle);display:grid;place-items:center;color:var(--text-muted);">${AB.icon(iconName)}</div>
      <h3>${AB.esc(title)}</h3>
      <p>${AB.esc(subtitle)}</p>
      ${actionHtml ? `<div class="mt-4">${actionHtml}</div>` : ''}
    </div>`;
};

AB.regionOptions = function (selected = '') {
  return `<option value="">All Regions</option>` + AB.REGIONS.map(r =>
    `<option value="${AB.esc(r)}" ${r === selected ? 'selected' : ''}>${AB.esc(r)}</option>`).join('');
};

AB.loadingHtml = function (label = 'Loading data...') {
  return `<div class="card flex items-center justify-center gap-3" style="padding:48px;color:var(--text-muted);">${AB.esc(label)}</div>`;
};

AB.currencySelect = function () {
  const c = AB.DISPLAY_CURRENCY;
  return `
    <select class="select" id="ab-currency-switch" style="width:auto;padding:5px 10px;font-size:12.5px;font-weight:600;" aria-label="Display currency">
      <option value="ETB" ${c === 'ETB' ? 'selected' : ''}>ETB</option>
      <option value="USD" ${c === 'USD' ? 'selected' : ''}>USD</option>
      <option value="EUR" ${c === 'EUR' ? 'selected' : ''}>EUR</option>
    </select>`;
};
