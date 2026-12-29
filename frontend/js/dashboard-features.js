/* Mereb — 25 Enhanced Dashboard Features Module */
const DF = {
  key(name) { return `mereb_${(curUser && curUser.id) || 'anon'}_${name}`; },
  load(name, fallback) {
    try { const v = localStorage.getItem(DF.key(name)); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  save(name, val) { try { localStorage.setItem(DF.key(name), JSON.stringify(val)); } catch {} },

  // ---- Init preferences, shortcuts, theme, density, live clock ----
  init() {
    if (localStorage.getItem('mereb_theme') === 'dark') document.body.classList.add('mereb-dark');
    if (localStorage.getItem('mereb_density') === 'compact') document.body.classList.add('mereb-compact');
    if (localStorage.getItem('mereb_sb_collapsed') === '1') document.getElementById('dashSidebar')?.classList.add('collapsed');
    DF.updateThemeIcon();
    DF.updateDensityIcon();
    DF.startClock();
    DF.bindShortcuts();
    DF.injectPaletteAndHelp();
  },

  // Feature 2: Live Addis Ababa Clock
  startClock() {
    const tick = () => {
      const el = document.getElementById('df-clock');
      if (!el) return;
      try {
        el.textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit' }) + ' EAT';
      } catch {
        el.textContent = new Date().toTimeString().slice(0, 5);
      }
    };
    tick();
    setInterval(tick, 30000);
  },

  greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  },

  // Feature 10: Dark / Light Theme Toggle
  toggleTheme() {
    const dark = document.body.classList.toggle('mereb-dark');
    localStorage.setItem('mereb_theme', dark ? 'dark' : 'light');
    DF.updateThemeIcon();
    AB.toast(dark ? 'Dark workspace enabled.' : 'Light workspace enabled.');
  },
  updateThemeIcon() {
    const btn = document.getElementById('df-theme-btn');
    if (!btn) return;
    const dark = document.body.classList.contains('mereb-dark');
    btn.innerHTML = dark ? '<i class="bi bi-sun"></i>' : '<i class="bi bi-moon-stars"></i>';
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  },

  // Feature 7: Compact / Comfortable Density Toggle
  toggleDensity() {
    const c = document.body.classList.toggle('mereb-compact');
    localStorage.setItem('mereb_density', c ? 'compact' : 'normal');
    DF.updateDensityIcon();
    AB.toast(c ? 'Compact table view enabled.' : 'Comfortable view enabled.');
  },
  updateDensityIcon() {
    const btn = document.getElementById('df-density-btn');
    if (!btn) return;
    const c = document.body.classList.contains('mereb-compact');
    btn.innerHTML = c ? '<i class="bi bi-view-list"></i>' : '<i class="bi bi-table"></i>';
    btn.title = c ? 'Comfortable spacing' : 'Compact table spacing';
  },

  // Feature 12: Collapsible Desktop Sidebar
  toggleSidebarCollapse() {
    const sb = document.getElementById('dashSidebar');
    if (!sb) return;
    const col = sb.classList.toggle('collapsed');
    localStorage.setItem('mereb_sb_collapsed', col ? '1' : '0');
  },

  // Feature 11: Global Topbar Instant Table Filter
  filterTable(query) {
    const q = String(query || '').toLowerCase().trim();
    const rows = document.querySelectorAll('#dash-body tbody tr');
    let shown = 0;
    rows.forEach(tr => {
      if (tr.querySelector('td[colspan]')) return;
      const match = !q || tr.innerText.toLowerCase().includes(q);
      tr.style.display = match ? '' : 'none';
      if (match) shown++;
    });
    const badge = document.getElementById('df-filter-count');
    if (badge) {
      badge.textContent = q ? `${shown} match` : '';
      badge.classList.toggle('d-none', !q);
    }
  },

  // Feature 20: Clickable Sortable Table Headers (runs after every section render)
  enhanceTables() {
    document.querySelectorAll('#dash-body table').forEach(table => {
      const ths = table.querySelectorAll('thead th');
      ths.forEach((th, idx) => {
        if (th.textContent.trim().toLowerCase() === 'action' || th.textContent.trim().toLowerCase() === 'actions') return;
        th.style.cursor = 'pointer';
        th.title = 'Click to sort';
        th.addEventListener('click', () => {
          const asc = th.dataset.sortDir !== 'asc';
          ths.forEach(h => { delete h.dataset.sortDir; h.querySelector('.sort-ind')?.remove(); });
          th.dataset.sortDir = asc ? 'asc' : 'desc';
          th.insertAdjacentHTML('beforeend', `<span class="sort-ind ms-1 opacity-75">${asc ? '▲' : '▼'}</span>`);
          const tbody = table.querySelector('tbody');
          const rows = Array.from(tbody.querySelectorAll('tr')).filter(r => !r.querySelector('td[colspan]'));
          rows.sort((a, b) => {
            const av = (a.children[idx]?.innerText || '').trim();
            const bv = (b.children[idx]?.innerText || '').trim();
            const an = parseFloat(av.replace(/[^0-9.-]/g, ''));
            const bn = parseFloat(bv.replace(/[^0-9.-]/g, ''));
            const cmp = (!isNaN(an) && !isNaN(bn) && /^[\dETB ,.-]+$/.test(av.replace(/—/g, '')))
              ? an - bn : av.localeCompare(bv);
            return asc ? cmp : -cmp;
          });
          rows.forEach(r => tbody.appendChild(r));
        });
      });

      // Feature 23: One-click Copy buttons on mono ref codes
      table.querySelectorAll('td.mono').forEach(td => {
        const txt = td.textContent.trim();
        if (!txt || td.querySelector('.copy-ref-btn')) return;
        if (/^(JOB|TND|BID|CNT|EMP|AWD)-/i.test(txt)) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-link btn-sm p-0 ms-1 text-muted copy-ref-btn';
          btn.title = 'Copy reference code';
          btn.innerHTML = '<i class="bi bi-copy" style="font-size:11px;"></i>';
          btn.onclick = (e) => { e.stopPropagation(); DF.copy(txt); };
          td.appendChild(btn);
        }
      });
    });

    // Feature 21: Add instant CSV export button whenever a table is visible
    document.querySelectorAll('#dash-body .table-responsive').forEach(wrap => {
      const card = wrap.closest('.ab-card');
      if (!card || card.querySelector('.df-csv-btn')) return;
      const header = card.querySelector('.d-flex.justify-content-between');
      if (!header) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-soft-light btn-sm df-csv-btn';
      btn.innerHTML = '<i class="bi bi-filetype-csv me-1"></i>CSV';
      btn.onclick = () => DF.exportTableCsv(wrap.querySelector('table'), `mereb-${curSection || 'data'}.csv`);
      const btnGroup = header.querySelector('.d-flex.gap-2');
      if (btnGroup) btnGroup.prepend(btn);
    });
  },

  copy(text) {
    navigator.clipboard?.writeText(text).then(() => AB.toast(`Copied: ${text}`)).catch(() => AB.toast(text));
  },

  // Feature 21: CSV Export Helper
  exportTableCsv(table, filename) {
    if (!table) return;
    const rows = Array.from(table.querySelectorAll('tr')).filter(r => r.style.display !== 'none');
    const csv = rows.map(r => Array.from(r.querySelectorAll('th, td'))
      .filter((_, i, arr) => i < arr.length - (arr[arr.length - 1]?.innerText.trim().toLowerCase().startsWith('action') ? 1 : 0))
      .map(c => `"${c.innerText.replace(/\s+/g, ' ').trim().replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    AB.toast('CSV exported!');
  },

  // Feature 22: Print Friendly View
  printView() { window.print(); },

  // Feature 13: Breadcrumb updater
  updateBreadcrumb(title) {
    const el = document.getElementById('df-breadcrumb');
    if (el) el.innerHTML = `<a href="/index.html" class="text-muted text-decoration-none">Home</a> <i class="bi bi-chevron-right mx-1" style="font-size:10px;"></i> <a href="#" class="text-muted text-decoration-none" onclick="event.preventDefault();openSection('overview')">Dashboard</a> <i class="bi bi-chevron-right mx-1" style="font-size:10px;"></i> <span class="fw-semibold" style="color:var(--ab-pine);">${AB.esc(title)}</span>`;
  },

  // Feature 4: Profile Completion %
  profileScore(u) {
    const fields = [u.fullName, u.phone, u.region, u.city, u.bio, u.photoUrl];
    if (u.role === 'JOB_SEEKER') fields.push(u.headline, u.skills);
    const filled = fields.filter(v => String(v || '').trim().length > 0).length;
    return Math.round((filled / fields.length) * 100);
  },

  // Feature 8 & 9: Keyboard Shortcuts + Command Palette
  bindShortcuts() {
    let gPressed = false;
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = ['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); DF.openPalette(); return;
      }
      if (typing) return;
      if (e.key === '/') { e.preventDefault(); document.getElementById('df-global-search')?.focus(); return; }
      if (e.key === '?') { e.preventDefault(); DF.openHelp(); return; }
      if (e.key.toLowerCase() === 'g') { gPressed = true; setTimeout(() => { gPressed = false; }, 1200); return; }
      if (gPressed) {
        gPressed = false;
        const map = { o: 'overview', j: 'jobs', t: 'tenders', r: 'reports', n: 'notifications', p: 'profile', c: 'calendar', s: 'saved', k: 'tasks' };
        const target = map[e.key.toLowerCase()];
        if (target && document.getElementById('sbn-' + target)) openSection(target);
      }
    });
  },

  injectPaletteAndHelp() {
    if (document.getElementById('df-palette-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="modal fade" id="df-palette-modal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content">
        <div class="modal-body p-3">
          <div class="input-group mb-2">
            <span class="input-group-text bg-transparent border-end-0"><i class="bi bi-search text-emerald"></i></span>
            <input id="df-pal-input" class="form-control border-start-0" placeholder="Jump to any section or action..." oninput="DF.renderPalette(this.value)" />
          </div>
          <div id="df-pal-list" class="d-grid gap-1" style="max-height:300px;overflow-y:auto;"></div>
        </div>
      </div></div></div>
      <div class="modal fade" id="df-help-modal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content">
        <div class="modal-header"><h5 class="modal-title fw-bold"><i class="bi bi-keyboard me-2 text-emerald"></i>Keyboard Shortcuts</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
        <div class="modal-body">
          <div class="d-grid gap-2 small">
            <div class="d-flex justify-content-between"><span>Quick Command Palette</span><kbd>Ctrl + K</kbd></div>
            <div class="d-flex justify-content-between"><span>Filter current table</span><kbd>/</kbd></div>
            <div class="d-flex justify-content-between"><span>Show this help sheet</span><kbd>?</kbd></div>
            <div class="d-flex justify-content-between"><span>Go to Overview</span><span><kbd>G</kbd> then <kbd>O</kbd></span></div>
            <div class="d-flex justify-content-between"><span>Go to Saved Items</span><span><kbd>G</kbd> then <kbd>S</kbd></span></div>
            <div class="d-flex justify-content-between"><span>Go to Deadlines Calendar</span><span><kbd>G</kbd> then <kbd>C</kbd></span></div>
            <div class="d-flex justify-content-between"><span>Go to Profile &amp; Security</span><span><kbd>G</kbd> then <kbd>P</kbd></span></div>
            <div class="d-flex justify-content-between"><span>Go to Tasks Checklist</span><span><kbd>G</kbd> then <kbd>K</kbd></span></div>
            <div class="d-flex justify-content-between"><span>Close open dialog</span><kbd>Esc</kbd></div>
          </div>
        </div>
      </div></div></div>`);
  },

  openPalette() {
    const m = bootstrap.Modal.getOrCreateInstance('#df-palette-modal');
    const inp = document.getElementById('df-pal-input');
    inp.value = '';
    DF.renderPalette('');
    m.show();
    setTimeout(() => inp.focus(), 180);
  },
  renderPalette(q) {
    const ql = String(q || '').toLowerCase();
    const actions = menuForRole(curUser.role).map(([id, icon, label]) => ({
      label, icon, run: () => openSection(id)
    })).concat([
      { label: 'Toggle Dark / Light Mode', icon: 'bi-moon-stars', run: () => DF.toggleTheme() },
      { label: 'Toggle Compact Table Density', icon: 'bi-table', run: () => DF.toggleDensity() },
      { label: 'Print Current View', icon: 'bi-printer', run: () => DF.printView() },
      { label: 'Keyboard Shortcuts', icon: 'bi-keyboard', run: () => DF.openHelp() },
      { label: 'Browse Public Jobs', icon: 'bi-search', run: () => { location.href = '/jobs.html'; } },
      { label: 'Browse Public E-Tenders', icon: 'bi-globe', run: () => { location.href = '/tenders.html'; } },
      { label: 'Sign Out', icon: 'bi-box-arrow-right', run: () => AB.logout() }
    ]).filter(a => !ql || a.label.toLowerCase().includes(ql));
    window._dfPalActions = actions;
    document.getElementById('df-pal-list').innerHTML = actions.map((a, i) =>
      `<button type="button" class="btn btn-light text-start d-flex align-items-center gap-2 rounded-3 px-3 py-2" onclick="bootstrap.Modal.getInstance('#df-palette-modal')?.hide();window._dfPalActions[${i}].run();"><i class="bi ${a.icon} text-emerald"></i><span>${AB.esc(a.label)}</span></button>`
    ).join('') || '<div class="text-muted small text-center py-3">No matching commands.</div>';
  },
  openHelp() { bootstrap.Modal.getOrCreateInstance('#df-help-modal').show(); },

  // ---- Feature 14: Saved Jobs & Tenders (Bookmarks) ----
  async viewSaved(box) {
    const [jobs, tenders] = await Promise.all([AB.api('/jobs'), AB.api('/tenders')]);
    const saved = DF.load('saved', { jobs: [], tenders: [] });
    const sj = jobs.filter(j => saved.jobs.includes(j.id));
    const st = tenders.filter(t => saved.tenders.includes(t.id));
    box.innerHTML = `
      <div class="row g-3">
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="fw-bold mb-0"><i class="bi bi-bookmark-star me-2 text-emerald"></i>Saved Jobs (${sj.length})</h5>
            <select class="form-select form-select-sm w-auto" onchange="if(this.value){DF.addBookmark('jobs',Number(this.value));this.value='';}">
              <option value="">+ Bookmark Job</option>
              ${jobs.filter(j => !saved.jobs.includes(j.id)).map(j => `<option value="${j.id}">${AB.esc(j.title)}</option>`).join('')}
            </select>
          </div>
          ${sj.map(j => `<div class="d-flex justify-content-between align-items-center p-2 border rounded-3 mb-2">
            <div><div class="fw-semibold small">${AB.esc(j.title)}</div><div class="text-muted" style="font-size:11.5px;">${AB.esc(j.organizationName)} · Due ${j.deadline}</div></div>
            <div class="d-flex gap-1"><a href="/jobs.html" class="btn btn-sm btn-outline-teal">View</a><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="DF.removeBookmark('jobs',${j.id})"><i class="bi bi-x"></i></button></div>
          </div>`).join('') || '<p class="small text-muted mb-0">Use the selector above to save jobs you want to track.</p>'}
        </div></div>
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="fw-bold mb-0"><i class="bi bi-bookmark-check me-2 text-emerald"></i>Saved Tenders (${st.length})</h5>
            <select class="form-select form-select-sm w-auto" onchange="if(this.value){DF.addBookmark('tenders',Number(this.value));this.value='';}">
              <option value="">+ Bookmark Tender</option>
              ${tenders.filter(t => !saved.tenders.includes(t.id)).map(t => `<option value="${t.id}">${AB.esc(t.refCode)} — ${AB.esc(t.title.slice(0,26))}</option>`).join('')}
            </select>
          </div>
          ${st.map(t => `<div class="d-flex justify-content-between align-items-center p-2 border rounded-3 mb-2">
            <div><div class="fw-semibold small">${AB.esc(t.title)}</div><div class="text-muted" style="font-size:11.5px;">${AB.esc(t.refCode)} · Due ${t.deadline.slice(0,10)}</div></div>
            <div class="d-flex gap-1"><a href="/tenders.html" class="btn btn-sm btn-outline-teal">View</a><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="DF.removeBookmark('tenders',${t.id})"><i class="bi bi-x"></i></button></div>
          </div>`).join('') || '<p class="small text-muted mb-0">Use the selector above to bookmark tenders before their deadline.</p>'}
        </div></div>
      </div>`;
  },
  addBookmark(kind, id) {
    const s = DF.load('saved', { jobs: [], tenders: [] });
    if (!s[kind].includes(id)) s[kind].push(id);
    DF.save('saved', s); AB.toast('Saved!'); openSection('saved');
  },
  removeBookmark(kind, id) {
    const s = DF.load('saved', { jobs: [], tenders: [] });
    s[kind] = s[kind].filter(x => x !== id);
    DF.save('saved', s); openSection('saved');
  },

  // ---- Feature 15: Personal Tasks & Checklist ----
  taskFilter: 'all',
  viewTasks(box) {
    const tasks = DF.load('tasks', [
      { id: 1, title: 'Review latest job & tender deadlines', priority: 'High', due: new Date(Date.now()+86400000*3).toISOString().slice(0,10), done: false },
      { id: 2, title: 'Update profile photo & contact details', priority: 'Normal', due: new Date(Date.now()+86400000*7).toISOString().slice(0,10), done: false }
    ]);
    const filtered = tasks.filter(t => DF.taskFilter === 'all' || (DF.taskFilter === 'done' ? t.done : !t.done));
    const doneCount = tasks.filter(t => t.done).length;
    box.innerHTML = `<div class="ab-card p-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div><h5 class="fw-bold mb-0">Tasks &amp; Reminders (${doneCount}/${tasks.length} done)</h5></div>
        <div class="btn-group btn-group-sm">
          <button class="btn ${DF.taskFilter==='all'?'btn-teal':'btn-soft-light'}" onclick="DF.taskFilter='all';openSection('tasks')">All</button>
          <button class="btn ${DF.taskFilter==='active'?'btn-teal':'btn-soft-light'}" onclick="DF.taskFilter='active';openSection('tasks')">Active</button>
          <button class="btn ${DF.taskFilter==='done'?'btn-teal':'btn-soft-light'}" onclick="DF.taskFilter='done';openSection('tasks')">Completed</button>
        </div>
      </div>
      <form class="row g-2 mb-3" onsubmit="DF.addTask(event)">
        <div class="col-md-6"><input id="df-tk-title" class="form-control" placeholder="Add a new reminder or task..." required /></div>
        <div class="col-md-2"><select id="df-tk-pri" class="form-select"><option>Normal</option><option>High</option><option>Low</option></select></div>
        <div class="col-md-2"><input id="df-tk-due" type="date" class="form-control" /></div>
        <div class="col-md-2 d-grid"><button class="btn btn-teal" type="submit"><i class="bi bi-plus-lg me-1"></i>Add</button></div>
      </form>
      <div class="d-grid gap-2">
        ${filtered.map(t => `<div class="d-flex align-items-center justify-content-between gap-2 p-3 border rounded-3 ${t.done?'opacity-50':''}">
          <div class="d-flex align-items-center gap-3">
            <input type="checkbox" class="form-check-input mt-0" ${t.done?'checked':''} onchange="DF.toggleTask(${t.id})" />
            <div>
              <div class="fw-semibold small ${t.done?'text-decoration-line-through':''}">${AB.esc(t.title)}</div>
              <div class="text-muted" style="font-size:11.5px;">${t.due ? 'Due ' + t.due : 'No due date'}</div>
            </div>
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="badge rounded-pill ${t.priority==='High'?'bg-danger-subtle text-danger':t.priority==='Low'?'bg-secondary-subtle text-secondary':'bg-success-subtle text-success'}">${t.priority}</span>
            <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="DF.delTask(${t.id})"><i class="bi bi-trash"></i></button>
          </div>
        </div>`).join('') || '<p class="text-muted text-center py-3 mb-0">No tasks in this view.</p>'}
      </div>
    </div>`;
  },
  addTask(e) {
    e.preventDefault();
    const list = DF.load('tasks', []);
    list.unshift({ id: Date.now(), title: document.getElementById('df-tk-title').value.trim(), priority: document.getElementById('df-tk-pri').value, due: document.getElementById('df-tk-due').value, done: false });
    DF.save('tasks', list); openSection('tasks');
  },
  toggleTask(id) {
    const list = DF.load('tasks', []).map(t => t.id === id ? { ...t, done: !t.done } : t);
    DF.save('tasks', list); openSection('tasks');
  },
  delTask(id) {
    DF.save('tasks', DF.load('tasks', []).filter(t => t.id !== id)); openSection('tasks');
  },

  // ---- Feature 16: Real Deadlines Calendar ----
  calDate: new Date(),
  async viewCalendar(box) {
    const [jobs, tenders] = await Promise.all([AB.api('/jobs'), AB.api('/tenders')]);
    const events = [
      ...jobs.map(j => ({ date: j.deadline, label: j.title, kind: 'Job', ref: j.refCode })),
      ...tenders.map(t => ({ date: t.deadline.slice(0, 10), label: t.title, kind: 'Tender', ref: t.refCode }))
    ];
    const y = DF.calDate.getFullYear(), m = DF.calDate.getMonth();
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const monthName = DF.calDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<div class="df-cal-cell empty"></div>');
    for (let d = 1; d <= days; d++) {
      const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEv = events.filter(ev => ev.date === ds);
      cells.push(`<div class="df-cal-cell ${ds === new Date().toISOString().slice(0,10) ? 'today' : ''}">
        <div class="fw-bold small">${d}</div>
        ${dayEv.map(ev => `<div class="df-cal-ev ${ev.kind === 'Tender' ? 'tender' : ''}" title="${AB.esc(ev.ref + ': ' + ev.label)}">${AB.esc(ev.kind)}: ${AB.esc(ev.label.slice(0, 16))}</div>`).join('')}
      </div>`);
    }
    box.innerHTML = `<div class="ab-card p-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h5 class="fw-bold mb-0"><i class="bi bi-calendar3 me-2 text-emerald"></i>${monthName}</h5>
        <div class="d-flex gap-2">
          <button class="btn btn-soft-light btn-sm" onclick="DF.calDate.setMonth(DF.calDate.getMonth()-1);openSection('calendar')"><i class="bi bi-chevron-left"></i></button>
          <button class="btn btn-soft-light btn-sm" onclick="DF.calDate=new Date();openSection('calendar')">Today</button>
          <button class="btn btn-soft-light btn-sm" onclick="DF.calDate.setMonth(DF.calDate.getMonth()+1);openSection('calendar')"><i class="bi bi-chevron-right"></i></button>
        </div>
      </div>
      <div class="df-cal-grid df-cal-head mb-1">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w => `<div>${w}</div>`).join('')}</div>
      <div class="df-cal-grid">${cells.join('')}</div>
    </div>`;
  },

  // ---- Feature 17: Quick Notes Scratchpad ----
  viewNotes(box) {
    const notes = DF.load('notes', []);
    box.innerHTML = `<div class="row g-3">
      <div class="col-lg-5"><div class="ab-card p-4">
        <h5 class="fw-bold mb-3"><i class="bi bi-journal-text me-2 text-emerald"></i>New Note</h5>
        <form onsubmit="DF.addNote(event)">
          <input id="df-nt-title" class="form-control mb-2" placeholder="Note title..." required />
          <textarea id="df-nt-body" class="form-control mb-3" rows="6" placeholder="Interview prep, tender checklist, meeting notes..." required></textarea>
          <button class="btn btn-teal w-100" type="submit">Save Note</button>
        </form>
      </div></div>
      <div class="col-lg-7"><div class="ab-card p-4">
        <h5 class="fw-bold mb-3">Saved Notes (${notes.length})</h5>
        <div class="d-grid gap-2">
          ${notes.map(n => `<div class="p-3 border rounded-4">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
              <strong>${AB.esc(n.title)}</strong>
              <div class="d-flex gap-1">
                <button class="btn btn-sm btn-soft-light" title="Copy" onclick="DF.copy(this.dataset.t)" data-t="${AB.esc(n.body)}"><i class="bi bi-copy"></i></button>
                <button class="btn btn-sm btn-soft-light" title="Download .txt" onclick="DF.downloadTxt('${AB.esc(n.title)}', this.dataset.t)" data-t="${AB.esc(n.body)}"><i class="bi bi-download"></i></button>
                <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="DF.delNote(${n.id})"><i class="bi bi-trash"></i></button>
              </div>
            </div>
            <div class="small text-secondary" style="white-space:pre-wrap;">${AB.esc(n.body)}</div>
            <div class="text-muted mt-2" style="font-size:11px;">${AB.esc(n.at)}</div>
          </div>`).join('') || '<p class="text-muted small mb-0">No notes yet. Save interview prep or tender ideas on the left.</p>'}
        </div>
      </div></div>
    </div>`;
  },
  addNote(e) {
    e.preventDefault();
    const list = DF.load('notes', []);
    list.unshift({ id: Date.now(), title: document.getElementById('df-nt-title').value.trim(), body: document.getElementById('df-nt-body').value.trim(), at: new Date().toLocaleString() });
    DF.save('notes', list); AB.toast('Note saved!'); openSection('notes');
  },
  delNote(id) { DF.save('notes', DF.load('notes', []).filter(n => n.id !== id)); openSection('notes'); },
  downloadTxt(title, body) {
    const blob = new Blob([title + '\n\n' + body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  },

  // ---- Features 18 & 19: ETB Salary/Tax Calculator & Bid Score Simulator ----
  viewTools(box) {
    box.innerHTML = `<div class="row g-3">
      <div class="col-lg-6"><div class="ab-card p-4 h-100">
        <h5 class="fw-bold mb-1"><i class="bi bi-calculator me-2 text-emerald"></i>Ethiopian ETB Net Salary Calculator</h5>
        <p class="small text-muted mb-3">Calculates progressive income tax &amp; statutory pension (7% employee / 11% employer).</p>
        <div class="row g-2 mb-3">
          <div class="col-7"><label class="form-label small fw-semibold">Monthly Gross Salary (ETB)</label><input id="calc-gross" type="number" class="form-control" value="50000" oninput="DF.calcSalary()" /></div>
          <div class="col-5"><label class="form-label small fw-semibold">Tax-Free Allowance</label><input id="calc-allow" type="number" class="form-control" value="0" oninput="DF.calcSalary()" /></div>
        </div>
        <div id="calc-sal-out" class="p-3 rounded-4" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
      </div></div>
      <div class="col-lg-6"><div class="ab-card p-4 h-100">
        <h5 class="fw-bold mb-1"><i class="bi bi-award me-2 text-emerald"></i>Bid Score Simulator</h5>
        <p class="small text-muted mb-3">Preview combined weighted ranking score using Mereb's tender evaluation formula.</p>
        <div class="row g-2 mb-3">
          <div class="col-6"><label class="form-label small fw-semibold">Technical Score (0–100)</label><input id="bs-tech" type="number" class="form-control" value="88" min="0" max="100" oninput="DF.calcBid()" /></div>
          <div class="col-6"><label class="form-label small fw-semibold">Tech Weight %</label><input id="bs-tw" type="number" class="form-control" value="70" min="0" max="100" oninput="DF.calcBid()" /></div>
          <div class="col-6"><label class="form-label small fw-semibold">Your Bid (ETB)</label><input id="bs-amt" type="number" class="form-control" value="15000000" oninput="DF.calcBid()" /></div>
          <div class="col-6"><label class="form-label small fw-semibold">Lowest Bid (ETB)</label><input id="bs-low" type="number" class="form-control" value="14200000" oninput="DF.calcBid()" /></div>
        </div>
        <div id="calc-bid-out" class="p-3 rounded-4" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
      </div></div>
    </div>`;
    DF.calcSalary();
    DF.calcBid();
  },
  calcSalary() {
    const g = Number(document.getElementById('calc-gross')?.value || 0);
    const al = Number(document.getElementById('calc-allow')?.value || 0);
    let tax = 0;
    if (g > 10900) tax = g * 0.35 - 1500;
    else if (g > 7800) tax = g * 0.30 - 955;
    else if (g > 5250) tax = g * 0.25 - 565;
    else if (g > 3200) tax = g * 0.20 - 302.5;
    else if (g > 1650) tax = g * 0.15 - 142.5;
    else if (g > 600) tax = g * 0.10 - 60;
    tax = Math.max(0, tax);
    const empPen = g * 0.07, orgPen = g * 0.11;
    const net = g - tax - empPen + al;
    const el = document.getElementById('calc-sal-out');
    if (el) el.innerHTML = `
      <div class="d-flex justify-content-between small mb-1"><span>Income Tax</span><strong class="text-danger">- ${AB.money(tax)}</strong></div>
      <div class="d-flex justify-content-between small mb-1"><span>Employee Pension (7%)</span><strong>- ${AB.money(empPen)}</strong></div>
      <div class="d-flex justify-content-between small mb-2"><span>Employer Pension (11%)</span><span class="text-muted">${AB.money(orgPen)}</span></div>
      <div class="d-flex justify-content-between align-items-center pt-2 border-top"><span class="fw-bold">Net Take-Home</span><span class="fw-bold fs-5 text-emerald">${AB.money(net)}/mo</span></div>`;
  },
  calcBid() {
    const tech = Number(document.getElementById('bs-tech')?.value || 0);
    const tw = Math.min(100, Math.max(0, Number(document.getElementById('bs-tw')?.value || 70)));
    const fw = 100 - tw;
    const amt = Math.max(1, Number(document.getElementById('bs-amt')?.value || 1));
    const low = Math.max(1, Number(document.getElementById('bs-low')?.value || 1));
    const fin = Math.min(100, (low / amt) * 100);
    const total = (tech * tw / 100) + (fin * fw / 100);
    const el = document.getElementById('calc-bid-out');
    if (el) el.innerHTML = `
      <div class="d-flex justify-content-between small mb-1"><span>Weighted Technical (${tw}%)</span><strong>${(tech * tw / 100).toFixed(2)} pts</strong></div>
      <div class="d-flex justify-content-between small mb-2"><span>Weighted Financial (${fw}%)</span><strong>${(fin * fw / 100).toFixed(2)} pts</strong></div>
      <div class="d-flex justify-content-between align-items-center pt-2 border-top"><span class="fw-bold">Combined Score</span><span class="fw-bold fs-5 text-emerald">${total.toFixed(2)}%</span></div>`;
  },

  // ---- Feature 24: Verify Email Code ----
  async verifyEmailCode(e) {
    e.preventDefault();
    const code = document.getElementById('ve-code').value.trim();
    try {
      await AB.api('/auth/verify-email', { method: 'POST', body: { email: curUser.email, code } });
      AB.toast('Email verified!');
      openSection('profile');
    } catch (err) { AB.toast(err.message, 'danger'); }
  },

  // ---- Feature 25: Export Personal Data Backup (JSON) & Reset Preferences ----
  exportMyJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: curUser,
      savedItems: DF.load('saved', { jobs: [], tenders: [] }),
      tasks: DF.load('tasks', []),
      notes: DF.load('notes', [])
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = 'mereb-workspace-backup.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    AB.toast('Workspace backup exported!');
  },
  resetUiPrefs() {
    ['mereb_theme','mereb_density','mereb_sb_collapsed','mereb_accent','mereb_fontsize'].forEach(k => localStorage.removeItem(k));
    document.body.classList.remove('mereb-dark', 'mereb-compact');
    document.body.style.fontSize = '';
    document.getElementById('dashSidebar')?.classList.remove('collapsed');
    if (typeof DP !== 'undefined') DP.applyAccent('emerald', false);
    DF.updateThemeIcon(); DF.updateDensityIcon();
    AB.toast('Workspace layout reset to defaults.');
  }
};
