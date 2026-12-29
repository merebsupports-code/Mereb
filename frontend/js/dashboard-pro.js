/* Mereb — Features #26–#50 (Analytics Hub, Productivity Hub, Extra Calculators & System Utilities) */
const DP = {
  timerId: null,
  timerSec: 25 * 60,
  timerRunning: false,

  init() {
    // Restore Feature #46 (accent) & #47 (font size)
    const accent = localStorage.getItem('mereb_accent');
    if (accent) DP.applyAccent(accent, false);
    const fs = localStorage.getItem('mereb_fontsize');
    if (fs) DP.applyFontSize(fs, false);
    DP.initScrollTop();
    DP.initOnlineBadge();
  },

  // Feature 46: Accent Preset Switcher
  applyAccent(hex, notify = true) {
    const map = {
      emerald: ['#3E8E7E', '#123B36', '#E4EEEA', '#A9CDB8'],
      pine: ['#1d5b52', '#0b2925', '#e0ece9', '#99bfb3'],
      ocean: ['#2563eb', '#1e3a5f', '#e6effc', '#93b8f5'],
      amber: ['#b45309', '#451a03', '#fef3c7', '#f5cb75']
    };
    const p = map[hex] || map.emerald;
    const r = document.documentElement.style;
    r.setProperty('--ab-emerald', p[0]);
    r.setProperty('--ab-pine', p[1]);
    r.setProperty('--ab-ink', p[1]);
    r.setProperty('--ab-mist', p[2]);
    r.setProperty('--ab-sage', p[3]);
    r.setProperty('--ab-grad', `linear-gradient(135deg, ${p[1]} 0%, ${p[0]} 100%)`);
    localStorage.setItem('mereb_accent', hex);
    if (notify) AB.toast(`Accent theme: ${hex}`);
  },

  // Feature 47: Font Size Accessibility Switcher
  applyFontSize(size, notify = true) {
    const px = size === 'sm' ? '13.5px' : size === 'lg' ? '16.5px' : '15px';
    document.body.style.fontSize = px;
    localStorage.setItem('mereb_fontsize', size);
    if (notify) AB.toast(`Text size set to ${size === 'sm' ? 'Small' : size === 'lg' ? 'Large' : 'Normal'}.`);
  },

  // Feature 48: Scroll-to-Top Floating Button
  initScrollTop() {
    if (document.getElementById('dp-scroll-top')) return;
    const b = document.createElement('button');
    b.id = 'dp-scroll-top';
    b.type = 'button';
    b.className = 'btn btn-teal btn-sm dp-scroll-top d-none';
    b.title = 'Scroll to top';
    b.setAttribute('aria-label', 'Scroll to top');
    b.innerHTML = '<i class="bi bi-arrow-up"></i>';
    b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.appendChild(b);
    window.addEventListener('scroll', () => b.classList.toggle('d-none', window.scrollY < 220));
  },

  // Feature 49: Full-Screen Toggle
  toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  },

  initOnlineBadge() {
    window.addEventListener('online', () => AB.toast('Connection restored.'));
    window.addEventListener('offline', () => AB.toast('You appear to be offline.', 'warning'));
  },

  // =========================================================================
  // ANALYTICS HUB (Features #26–#32 + #40 Kanban)
  // =========================================================================
  async viewAnalytics(box) {
    const [stats, jobs, tenders, apps] = await Promise.all([
      AB.api('/public/stats'),
      AB.api('/jobs'),
      AB.api('/tenders'),
      AB.api('/applications').catch(() => [])
    ]);

    // #26 Regional distribution
    const regMap = {};
    jobs.forEach(j => { regMap[j.region] = (regMap[j.region] || 0) + 1; });
    tenders.forEach(t => { regMap[t.region] = (regMap[t.region] || 0) + 1; });
    const regEntries = Object.entries(regMap).sort((a, b) => b[1] - a[1]);
    const regMax = Math.max(1, ...regEntries.map(x => x[1]));

    // #27 Tender status funnel
    const tStatus = {};
    tenders.forEach(t => { tStatus[t.status] = (tStatus[t.status] || 0) + 1; });

    // #28 Job employment types
    const jTypes = {};
    jobs.forEach(j => { jTypes[j.employmentType] = (jTypes[j.employmentType] || 0) + 1; });

    // #29 Salary insights
    const mins = jobs.map(j => Number(j.salaryMinEtb || 0)).filter(n => n > 0);
    const maxs = jobs.map(j => Number(j.salaryMaxEtb || 0)).filter(n => n > 0);
    const avgSal = mins.length ? Math.round(jobs.reduce((s, j) => s + (Number(j.salaryMinEtb || 0) + Number(j.salaryMaxEtb || 0)) / 2, 0) / jobs.length) : 0;
    const minSal = mins.length ? Math.min(...mins) : 0;
    const maxSal = maxs.length ? Math.max(...maxs) : 0;

    // #30 Tender budget by category
    const catBudget = {};
    tenders.forEach(t => { catBudget[t.category || 'General'] = (catBudget[t.category || 'General'] || 0) + Number(t.estimatedBudgetEtb || 0); });
    const catEntries = Object.entries(catBudget).sort((a, b) => b[1] - a[1]);
    const catMax = Math.max(1, ...catEntries.map(x => x[1]));

    // #31 Upcoming deadlines countdown
    const today = Date.now();
    const deadlines = [
      ...jobs.map(j => ({ ref: j.refCode, title: j.title, kind: 'Job', date: j.deadline, days: Math.ceil((new Date(j.deadline) - today) / 86400000) })),
      ...tenders.map(t => ({ ref: t.refCode, title: t.title, kind: 'Tender', date: t.deadline.slice(0, 10), days: Math.ceil((new Date(t.deadline) - today) / 86400000) }))
    ].sort((a, b) => a.days - b.days).slice(0, 6);

    // #40 Application Kanban columns
    const cols = ['SUBMITTED', 'SHORTLISTED', 'INTERVIEW', 'HIRED', 'REJECTED'];

    window._dpExecData = { stats, jobs, tenders, avgSal, minSal, maxSal };

    box.innerHTML = `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div><h5 class="fw-bold mb-0"><i class="bi bi-graph-up-arrow me-2 text-emerald"></i>Analytics &amp; Insights Hub</h5><div class="small text-muted">Real-time breakdown of jobs, tenders, budgets &amp; deadlines.</div></div>
        <div class="d-flex gap-2">
          <button class="btn btn-soft-light btn-sm" onclick="DP.toggleFullscreen()"><i class="bi bi-arrows-fullscreen me-1"></i>Fullscreen</button>
          <button class="btn btn-teal btn-sm px-3" onclick="DP.exportExecutiveHtml()"><i class="bi bi-file-earmark-richtext me-1"></i>Executive Snapshot</button>
        </div>
      </div>

      <!-- #29 Salary Insights -->
      <div class="row g-3 mb-3">
        <div class="col-md-4"><div class="ab-card kpi-card p-3"><div class="small text-muted fw-semibold text-uppercase">Lowest Monthly Offer</div><div class="fs-4 fw-bold">${AB.money(minSal)}</div></div></div>
        <div class="col-md-4"><div class="ab-card kpi-card blue p-3"><div class="small text-muted fw-semibold text-uppercase">Average Monthly Offer</div><div class="fs-4 fw-bold text-emerald">${AB.money(avgSal)}</div></div></div>
        <div class="col-md-4"><div class="ab-card kpi-card navy p-3"><div class="small text-muted fw-semibold text-uppercase">Highest Monthly Offer</div><div class="fs-4 fw-bold">${AB.money(maxSal)}</div></div></div>
      </div>

      <div class="row g-3 mb-3">
        <!-- #26 Regional Distribution -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-3"><i class="bi bi-geo-alt me-2 text-emerald"></i>Regional Distribution</h6>
          ${regEntries.map(([r, c]) => `<div class="mb-2">
            <div class="d-flex justify-content-between small mb-1"><span class="fw-semibold">${AB.esc(r)}</span><span class="text-muted">${c} item(s)</span></div>
            <div class="progress" style="height:8px;background:var(--ab-mist);border-radius:999px;"><div class="progress-bar" style="width:${Math.round(c / regMax * 100)}%;background:var(--ab-emerald);border-radius:999px;"></div></div>
          </div>`).join('') || '<p class="small text-muted mb-0">No regional data.</p>'}
        </div></div>
        <!-- #30 Category Budget -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-3"><i class="bi bi-cash-stack me-2 text-emerald"></i>Tender Budget by Category (ETB)</h6>
          ${catEntries.map(([cat, amt]) => `<div class="mb-2">
            <div class="d-flex justify-content-between small mb-1"><span class="fw-semibold">${AB.esc(cat)}</span><span class="fw-bold">${AB.compactMoney(amt)}</span></div>
            <div class="progress" style="height:8px;background:var(--ab-mist);border-radius:999px;"><div class="progress-bar" style="width:${Math.round(amt / catMax * 100)}%;background:var(--ab-pine);border-radius:999px;"></div></div>
          </div>`).join('') || '<p class="small text-muted mb-0">No budget data.</p>'}
        </div></div>
      </div>

      <div class="row g-3 mb-3">
        <!-- #27 Tender Status Funnel -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-3"><i class="bi bi-funnel me-2 text-emerald"></i>Tender Status Funnel</h6>
          <div class="d-flex flex-wrap gap-2">
            ${Object.entries(tStatus).map(([s, c]) => `<div class="p-3 rounded-4 text-center flex-fill" style="background:var(--ab-mist);min-width:105px;"><div class="fs-3 fw-bold" style="color:var(--ab-pine);">${c}</div><div class="small text-muted" style="font-size:11px;">${s.replace(/_/g, ' ')}</div></div>`).join('')}
          </div>
        </div></div>
        <!-- #28 Job Employment Types -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-3"><i class="bi bi-briefcase me-2 text-emerald"></i>Jobs by Employment Type</h6>
          <div class="d-flex flex-wrap gap-2">
            ${Object.entries(jTypes).map(([t, c]) => `<div class="p-3 rounded-4 text-center flex-fill" style="background:var(--ab-mist);min-width:105px;"><div class="fs-3 fw-bold text-emerald">${c}</div><div class="small text-muted" style="font-size:11px;">${t.replace(/_/g, ' ')}</div></div>`).join('')}
          </div>
        </div></div>
      </div>

      <!-- #31 Upcoming Deadlines -->
      <div class="ab-card p-4 mb-3">
        <h6 class="fw-bold mb-3"><i class="bi bi-hourglass-split me-2 text-emerald"></i>Deadlines Countdown</h6>
        <div class="row g-2">
          ${deadlines.map(d => `<div class="col-md-6 col-lg-4"><div class="p-3 border rounded-4 d-flex justify-content-between align-items-center gap-2 overflow-hidden">
            <div style="min-width:0;flex:1;"><div class="small fw-bold text-truncate">${AB.esc(d.title)}</div><div class="text-muted text-truncate" style="font-size:11px;">${d.kind} &middot; ${d.ref} &middot; ${d.date}</div></div>
            <span class="badge rounded-pill text-nowrap flex-shrink-0 ${d.days < 0 ? 'bg-secondary-subtle text-secondary' : d.days <= 5 ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'}">${d.days < 0 ? 'Closed' : d.days + 'd left'}</span>
          </div></div>`).join('')}
        </div>
      </div>

      <!-- #40 Application Kanban Board -->
      <div class="ab-card p-4">
        <h6 class="fw-bold mb-3"><i class="bi bi-kanban me-2 text-emerald"></i>Applications Kanban Board (${apps.length})</h6>
        <div class="row g-2">
          ${cols.map(col => {
            const items = apps.filter(a => a.status === col);
            return `<div class="col"><div class="p-2 rounded-4 h-100" style="background:var(--ab-surface);min-width:140px;">
              <div class="small fw-bold mb-2 d-flex justify-content-between"><span>${col}</span><span class="badge rounded-pill bg-white text-dark border">${items.length}</span></div>
              ${items.map(a => `<div class="p-2 bg-white border rounded-3 mb-2 shadow-sm"><div class="small fw-semibold text-truncate">${AB.esc(a.applicantName || a.applicantEmail)}</div><div class="text-muted text-truncate" style="font-size:11px;">${AB.esc(a.jobTitle)}</div></div>`).join('') || '<div class="small text-muted opacity-50">—</div>'}
            </div></div>`;
          }).join('')}
        </div>
      </div>`;
  },

  // #32 Export Executive HTML Snapshot
  exportExecutiveHtml() {
    const d = window._dpExecData; if (!d) return;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Mereb Executive Summary</title><style>body{font-family:Segoe UI,Arial,sans-serif;max-width:860px;margin:30px auto;color:#123B36;}table{width:100%;border-collapse:collapse;margin:14px 0;}th{background:#123B36;color:#fff;padding:8px;text-align:left;}td{border-bottom:1px solid #d7e4df;padding:7px;font-size:13px;}.kpi{display:inline-block;background:#E4EEEA;padding:12px 18px;border-radius:12px;margin:0 8px 8px 0;}</style></head><body><h1>Mereb — Executive Snapshot</h1><p>Generated: ${new Date().toLocaleString()}</p><div><span class="kpi"><strong>${d.stats.openJobs}</strong> Open Jobs</span><span class="kpi"><strong>${d.stats.openTenders}</strong> Open Tenders</span><span class="kpi"><strong>${d.stats.totalBids}</strong> Total Bids</span><span class="kpi"><strong>Avg Salary:</strong> ETB ${d.avgSal.toLocaleString()}/mo</span></div><h2>Jobs</h2><table><thead><tr><th>Ref</th><th>Title</th><th>Region</th><th>Deadline</th></tr></thead><tbody>${d.jobs.map(j => `<tr><td>${j.refCode}</td><td>${j.title}</td><td>${j.region}</td><td>${j.deadline}</td></tr>`).join('')}</tbody></table><h2>Tenders</h2><table><thead><tr><th>Ref</th><th>Title</th><th>Budget (ETB)</th><th>Status</th></tr></thead><tbody>${d.tenders.map(t => `<tr><td>${t.refCode}</td><td>${t.title}</td><td>${Number(t.estimatedBudgetEtb).toLocaleString()}</td><td>${t.status}</td></tr>`).join('')}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = 'mereb-executive-summary.html'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    AB.toast('Executive snapshot downloaded!');
  },

  // =========================================================================
  // EXTRA CALCULATORS (Features #33–#38 appended below ETB Calculators)
  // =========================================================================
  appendExtraTools(box) {
    box.insertAdjacentHTML('beforeend', `
      <div class="row g-3 mt-1">
        <!-- #33 Currency Converter -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-1"><i class="bi bi-currency-exchange me-2 text-emerald"></i>ETB Currency Converter</h6>
          <p class="small text-muted mb-3">Quick reference estimate (edit rates anytime).</p>
          <div class="row g-2 mb-3">
            <div class="col-6"><label class="form-label small fw-semibold">Amount (ETB)</label><input id="dp-etb" type="number" class="form-control" value="100000" oninput="DP.calcFx()" /></div>
            <div class="col-6"><label class="form-label small fw-semibold">USD Rate (ETB/1 USD)</label><input id="dp-usd-r" type="number" class="form-control" value="125" step="0.1" oninput="DP.calcFx()" /></div>
          </div>
          <div id="dp-fx-out" class="p-3 rounded-4 small" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
        </div></div>

        <!-- #35 Bid Security / Bond Calculator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-1"><i class="bi bi-shield-lock me-2 text-emerald"></i>Tender Bid Security &amp; Bond Calculator</h6>
          <p class="small text-muted mb-3">Estimate required bid guarantee &amp; performance bond.</p>
          <div class="row g-2 mb-3">
            <div class="col-7"><label class="form-label small fw-semibold">Tender Amount (ETB)</label><input id="dp-bond-amt" type="number" class="form-control" value="15000000" oninput="DP.calcBond()" /></div>
            <div class="col-5"><label class="form-label small fw-semibold">Bid Bond %</label><input id="dp-bond-pct" type="number" class="form-control" value="2" step="0.5" oninput="DP.calcBond()" /></div>
          </div>
          <div id="dp-bond-out" class="p-3 rounded-4 small" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
        </div></div>

        <!-- #34 Annual Leave & Severance Estimator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-1"><i class="bi bi-calendar2-check me-2 text-emerald"></i>Annual Leave &amp; Severance Estimator</h6>
          <div class="row g-2 mb-3">
            <div class="col-6"><label class="form-label small fw-semibold">Years of Service</label><input id="dp-lv-yrs" type="number" class="form-control" value="3" min="1" oninput="DP.calcLeave()" /></div>
            <div class="col-6"><label class="form-label small fw-semibold">Monthly Salary (ETB)</label><input id="dp-lv-sal" type="number" class="form-control" value="45000" oninput="DP.calcLeave()" /></div>
          </div>
          <div id="dp-lv-out" class="p-3 rounded-4 small" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
        </div></div>

        <!-- #36 Overtime Pay Calculator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-1"><i class="bi bi-clock-history me-2 text-emerald"></i>Overtime Pay Calculator (ETB)</h6>
          <div class="row g-2 mb-3">
            <div class="col-5"><label class="form-label small fw-semibold">Monthly Salary</label><input id="dp-ot-sal" type="number" class="form-control" value="36000" oninput="DP.calcOt()" /></div>
            <div class="col-3"><label class="form-label small fw-semibold">Hours</label><input id="dp-ot-hrs" type="number" class="form-control" value="8" oninput="DP.calcOt()" /></div>
            <div class="col-4"><label class="form-label small fw-semibold">Rate Type</label><select id="dp-ot-rate" class="form-select" onchange="DP.calcOt()"><option value="1.5">Day (1.5×)</option><option value="1.75">Night (1.75×)</option><option value="2">Rest Day (2×)</option><option value="2.5">Holiday (2.5×)</option></select></div>
          </div>
          <div id="dp-ot-out" class="p-3 rounded-4 small" style="background:#f2f7f5;border:1px solid #d5e5de;"></div>
        </div></div>

        <!-- #37 CV Completeness Checker -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-file-earmark-check me-2 text-emerald"></i>CV Readiness Checker</h6>
          <div class="d-grid gap-2 small" id="dp-cv-list">
            ${['Contact email & phone included', 'Clear summary / headline at top', 'Measurable project results listed', 'Education & certifications dated', 'Technical / job skills section', 'Saved as PDF under 10 MB'].map((t, i) => `<label class="d-flex align-items-center gap-2"><input type="checkbox" class="form-check-input mt-0" onchange="DP.calcCv()" ${i < 2 ? 'checked' : ''} /><span>${t}</span></label>`).join('')}
          </div>
          <div class="mt-3 pt-2 border-top d-flex justify-content-between small"><span class="fw-semibold">Readiness Score</span><strong id="dp-cv-score" class="text-emerald">33%</strong></div>
        </div></div>

        <!-- #38 Interview Prep Question Bank -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-chat-square-quote me-2 text-emerald"></i>Interview Prep Question Bank</h6>
          <select id="dp-iq-cat" class="form-select form-select-sm mb-2" onchange="DP.renderIq()">
            <option value="tech">Software &amp; IT</option><option value="proc">Procurement &amp; Bidding</option><option value="eng">Civil &amp; Engineering</option><option value="gen">General / HR</option>
          </select>
          <div id="dp-iq-out" class="d-grid gap-2 small"></div>
        </div></div>
      </div>`);
    DP.calcFx(); DP.calcBond(); DP.calcLeave(); DP.calcOt(); DP.calcCv(); DP.renderIq();
  },
  calcFx() {
    const etb = Number(document.getElementById('dp-etb')?.value || 0);
    const usdR = Math.max(1, Number(document.getElementById('dp-usd-r')?.value || 125));
    const el = document.getElementById('dp-fx-out');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between"><span>USD (est.)</span><strong>$${(etb / usdR).toFixed(2)}</strong></div><div class="d-flex justify-content-between"><span>EUR (est.)</span><strong>€${(etb / (usdR * 1.09)).toFixed(2)}</strong></div><div class="d-flex justify-content-between"><span>GBP (est.)</span><strong>£${(etb / (usdR * 1.27)).toFixed(2)}</strong></div>`;
  },
  calcBond() {
    const a = Number(document.getElementById('dp-bond-amt')?.value || 0);
    const p = Number(document.getElementById('dp-bond-pct')?.value || 2);
    const el = document.getElementById('dp-bond-out');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between"><span>Bid Security (${p}%)</span><strong>${AB.money(a * p / 100)}</strong></div><div class="d-flex justify-content-between"><span>Performance Bond (10%)</span><strong>${AB.money(a * 0.10)}</strong></div>`;
  },
  calcLeave() {
    const y = Math.max(1, Number(document.getElementById('dp-lv-yrs')?.value || 1));
    const s = Number(document.getElementById('dp-lv-sal')?.value || 0);
    const days = 16 + Math.floor((y - 1) / 2);
    const sev = y === 1 ? s : s + (y - 1) * (s / 3);
    const el = document.getElementById('dp-lv-out');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between"><span>Estimated Annual Leave</span><strong>${days} working days</strong></div><div class="d-flex justify-content-between"><span>Est. Severance (Proclamation)</span><strong>${AB.money(sev)}</strong></div>`;
  },
  calcOt() {
    const s = Number(document.getElementById('dp-ot-sal')?.value || 0);
    const h = Number(document.getElementById('dp-ot-hrs')?.value || 0);
    const r = Number(document.getElementById('dp-ot-rate')?.value || 1.5);
    const hr = s / 200;
    const el = document.getElementById('dp-ot-out');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between"><span>Base Hourly Rate</span><strong>${AB.money(hr)}/hr</strong></div><div class="d-flex justify-content-between"><span>Overtime Payout (${r}×)</span><strong class="text-emerald">${AB.money(hr * r * h)}</strong></div>`;
  },
  calcCv() {
    const cbs = document.querySelectorAll('#dp-cv-list input[type="checkbox"]');
    const done = Array.from(cbs).filter(c => c.checked).length;
    const el = document.getElementById('dp-cv-score');
    if (el) el.textContent = `${Math.round(done / Math.max(1, cbs.length) * 100)}%`;
  },
  renderIq() {
    const bank = {
      tech: ['How do you prevent SQL injection and XSS in web apps?', 'Explain REST API status codes and stateless JWT auth.', 'Describe a challenging bug you debugged and fixed.'],
      proc: ['How should sealed bids be safeguarded before opening?', 'Compare technical vs. financial weighting in public tenders.', 'How do you handle a bidder complaint transparently?'],
      eng: ['How do you control construction quality on site?', 'Describe a bill-of-quantities variance you resolved.', 'How do you enforce site safety compliance?'],
      gen: ['Tell us about a recent achievement you are proud of.', 'How do you prioritize tasks under tight deadlines?', 'Why are you interested in this role?']
    };
    const cat = document.getElementById('dp-iq-cat')?.value || 'tech';
    const el = document.getElementById('dp-iq-out');
    if (el) el.innerHTML = bank[cat].map(q => `<div class="p-2 border rounded-3 bg-white">${q}</div>`).join('');
  },

  // =========================================================================
  // PRODUCTIVITY HUB (Features #39, #41–#45, #50)
  // =========================================================================
  async viewProductivity(box) {
    const goals = DF.load('goals', [{ id: 1, title: 'Review open vacancies weekly', pct: 60 }]);
    const agenda = DF.load('agenda', [{ id: 1, item: 'Welcome & role overview', mins: 10 }]);
    const totalMins = agenda.reduce((s, a) => s + Number(a.mins || 0), 0);
    const tickets = DF.load('tickets', []);
    const links = DF.load('links', [{ id: 1, title: 'Mereb Jobs Portal', url: '/jobs.html' }]);
    const contacts = DF.load('contacts', [{ id: 1, name: 'Mereb Support', org: 'Help Desk', email: 'support@mereb.et', phone: '+251-11-550-0100' }]);

    box.innerHTML = `
      <div class="row g-3">
        <!-- #39 Focus Timer -->
        <div class="col-lg-4"><div class="ab-card p-4 text-center h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-stopwatch me-2 text-emerald"></i>Focus Timer</h6>
          <div class="display-5 fw-bold my-3 mono" id="dp-timer-disp">${DP.fmtTimer()}</div>
          <div class="d-flex justify-content-center gap-2 mb-2">
            <button class="btn btn-teal btn-sm px-3" onclick="DP.startTimer()">Start</button>
            <button class="btn btn-soft-light btn-sm" onclick="DP.pauseTimer()">Pause</button>
            <button class="btn btn-soft-light btn-sm" onclick="DP.resetTimer(25)">25m</button>
            <button class="btn btn-soft-light btn-sm" onclick="DP.resetTimer(5)">5m</button>
          </div>
          <div class="small text-muted">Stay focused during evaluations or applications.</div>
        </div></div>

        <!-- #41 Goals Tracker -->
        <div class="col-lg-8"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-bullseye me-2 text-emerald"></i>Monthly Goals Tracker</h6></div>
          <form class="d-flex gap-2 mb-3" onsubmit="DP.addGoal(event)">
            <input id="dp-g-t" class="form-control form-control-sm" placeholder="e.g. Apply to 10 jobs" required />
            <input id="dp-g-p" type="number" class="form-control form-control-sm" style="max-width:85px;" min="0" max="100" value="25" />
            <button class="btn btn-teal btn-sm px-3" type="submit">Add</button>
          </form>
          ${goals.map(g => `<div class="mb-2">
            <div class="d-flex justify-content-between small mb-1"><span class="fw-semibold">${AB.esc(g.title)}</span><span>${g.pct}% <button class="btn btn-link btn-sm p-0 text-danger ms-1" onclick="DP.delGoal(${g.id})"><i class="bi bi-x"></i></button></span></div>
            <input type="range" class="form-range" value="${g.pct}" min="0" max="100" onchange="DP.setGoal(${g.id}, this.value)" />
          </div>`).join('')}
        </div></div>

        <!-- #42 Interview / Meeting Agenda Builder -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-list-check me-2 text-emerald"></i>Meeting Agenda (${totalMins} min)</h6><button class="btn btn-soft-light btn-sm" onclick="DP.copyAgenda()"><i class="bi bi-copy me-1"></i>Copy</button></div>
          <form class="d-flex gap-2 mb-2" onsubmit="DP.addAgenda(event)">
            <input id="dp-ag-t" class="form-control form-control-sm" placeholder="Agenda topic..." required />
            <input id="dp-ag-m" type="number" class="form-control form-control-sm" style="max-width:75px;" value="15" min="1" />
            <button class="btn btn-teal btn-sm px-3 flex-shrink-0" type="submit">+</button>
          </form>
          ${agenda.map(a => `<div class="d-flex justify-content-between small py-1 border-bottom"><span>${AB.esc(a.item)}</span><span><strong>${a.mins}m</strong> <button class="btn btn-link btn-sm p-0 text-danger ms-1" onclick="DP.delAgenda(${a.id})"><i class="bi bi-x"></i></button></span></div>`).join('')}
        </div></div>

        <!-- #43 Support / Helpdesk Ticket Log -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-life-preserver me-2 text-emerald"></i>Support Ticket Log (${tickets.length})</h6>
          <form class="d-flex gap-2 mb-2" onsubmit="DP.addTicket(event)">
            <input id="dp-tk-sub" class="form-control form-control-sm" placeholder="Issue summary..." required />
            <select id="dp-tk-cat" class="form-select form-select-sm" style="max-width:120px;"><option>Account</option><option>Jobs</option><option>Tenders</option><option>Technical</option></select>
            <button class="btn btn-teal btn-sm" type="submit">Log</button>
          </form>
          ${tickets.map(t => `<div class="d-flex justify-content-between align-items-center small py-1 border-bottom"><span><strong>${AB.esc(t.cat)}:</strong> ${AB.esc(t.sub)}</span><span><button class="btn btn-link btn-sm p-0" onclick="DP.toggleTicket(${t.id})">${t.status==='Open'?'<span class="badge bg-warning-subtle text-warning-emphasis">Open</span>':'<span class="badge bg-success-subtle text-success">Resolved</span>'}</button></span></div>`).join('') || '<p class="small text-muted mb-0">No tickets logged.</p>'}
        </div></div>

        <!-- #44 Pinned Quick Links -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-pin-angle me-2 text-emerald"></i>Pinned Quick Links</h6>
          <form class="d-flex gap-2 mb-2" onsubmit="DP.addLink(event)">
            <input id="dp-lk-t" class="form-control form-control-sm" placeholder="Label" required />
            <input id="dp-lk-u" class="form-control form-control-sm" placeholder="https://..." required />
            <button class="btn btn-teal btn-sm" type="submit">Pin</button>
          </form>
          <div class="d-flex flex-wrap gap-2">${links.map(l => `<span class="badge rounded-pill border px-3 py-2 bg-light text-dark"><a href="${AB.esc(l.url)}" target="_blank" rel="noopener" class="text-decoration-none">${AB.esc(l.title)}</a><button class="btn btn-link btn-sm p-0 ms-2 text-danger" onclick="DP.delLink(${l.id})">&times;</button></span>`).join('')}</div>
        </div></div>

        <!-- #45 Mini Contact Directory -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-person-lines-fill me-2 text-emerald"></i>Contact Directory</h6>
          <form class="row g-1 mb-2" onsubmit="DP.addContact(event)">
            <div class="col-5"><input id="dp-c-n" class="form-control form-control-sm" placeholder="Name" required /></div>
            <div class="col-5"><input id="dp-c-e" type="email" class="form-control form-control-sm" placeholder="Email" required /></div>
            <div class="col-2 d-grid"><button class="btn btn-teal btn-sm" type="submit">+</button></div>
          </form>
          ${contacts.map(c => `<div class="d-flex justify-content-between align-items-center small py-1 border-bottom"><div><strong>${AB.esc(c.name)}</strong> <span class="text-muted">${AB.esc(c.email)}</span></div><div class="d-flex gap-1"><button class="btn btn-link btn-sm p-0" onclick="DF.copy('${AB.esc(c.email)}')"><i class="bi bi-copy"></i></button><a href="mailto:${AB.esc(c.email)}" class="btn btn-link btn-sm p-0"><i class="bi bi-envelope"></i></a><button class="btn btn-link btn-sm p-0 text-danger" onclick="DP.delContact(${c.id})">&times;</button></div></div>`).join('')}
        </div></div>

        <!-- #50 Live System Health & Latency -->
        <div class="col-12"><div class="ab-card p-4 d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div><h6 class="fw-bold mb-1"><i class="bi bi-activity me-2 text-emerald"></i>Connection &amp; Workspace Status</h6><div id="dp-health-out" class="small text-muted">Checking server status...</div></div>
          <button class="btn btn-outline-teal btn-sm" onclick="DP.checkHealth()"><i class="bi bi-arrow-clockwise me-1"></i>Ping Now</button>
        </div></div>
      </div>`;
    DP.checkHealth();
  },

  fmtTimer() { return `${String(Math.floor(DP.timerSec / 60)).padStart(2, '0')}:${String(DP.timerSec % 60).padStart(2, '0')}`; },
  startTimer() {
    if (DP.timerRunning) return; DP.timerRunning = true;
    DP.timerId = setInterval(() => {
      DP.timerSec--;
      const el = document.getElementById('dp-timer-disp'); if (el) el.textContent = DP.fmtTimer();
      if (DP.timerSec <= 0) { DP.pauseTimer(); AB.toast('Focus session complete!'); DP.timerSec = 25 * 60; }
    }, 1000);
  },
  pauseTimer() { DP.timerRunning = false; clearInterval(DP.timerId); },
  resetTimer(mins) { DP.pauseTimer(); DP.timerSec = mins * 60; const el = document.getElementById('dp-timer-disp'); if (el) el.textContent = DP.fmtTimer(); },

  addGoal(e) { e.preventDefault(); const l = DF.load('goals', []); l.unshift({ id: Date.now(), title: document.getElementById('dp-g-t').value.trim(), pct: Number(document.getElementById('dp-g-p').value || 0) }); DF.save('goals', l); openSection('productivity'); },
  setGoal(id, pct) { DF.save('goals', DF.load('goals', []).map(g => g.id === id ? { ...g, pct: Number(pct) } : g)); openSection('productivity'); },
  delGoal(id) { DF.save('goals', DF.load('goals', []).filter(g => g.id !== id)); openSection('productivity'); },

  addAgenda(e) { e.preventDefault(); const l = DF.load('agenda', []); l.push({ id: Date.now(), item: document.getElementById('dp-ag-t').value.trim(), mins: Number(document.getElementById('dp-ag-m').value || 10) }); DF.save('agenda', l); openSection('productivity'); },
  delAgenda(id) { DF.save('agenda', DF.load('agenda', []).filter(a => a.id !== id)); openSection('productivity'); },
  copyAgenda() { DF.copy(DF.load('agenda', []).map((a, i) => `${i + 1}. ${a.item} (${a.mins} min)`).join('\n')); },

  addTicket(e) { e.preventDefault(); const l = DF.load('tickets', []); l.unshift({ id: Date.now(), sub: document.getElementById('dp-tk-sub').value.trim(), cat: document.getElementById('dp-tk-cat').value, status: 'Open' }); DF.save('tickets', l); openSection('productivity'); },
  toggleTicket(id) { DF.save('tickets', DF.load('tickets', []).map(t => t.id === id ? { ...t, status: t.status === 'Open' ? 'Resolved' : 'Open' } : t)); openSection('productivity'); },

  addLink(e) { e.preventDefault(); const l = DF.load('links', []); l.push({ id: Date.now(), title: document.getElementById('dp-lk-t').value.trim(), url: document.getElementById('dp-lk-u').value.trim() }); DF.save('links', l); openSection('productivity'); },
  delLink(id) { DF.save('links', DF.load('links', []).filter(x => x.id !== id)); openSection('productivity'); },

  addContact(e) { e.preventDefault(); const l = DF.load('contacts', []); l.unshift({ id: Date.now(), name: document.getElementById('dp-c-n').value.trim(), email: document.getElementById('dp-c-e').value.trim() }); DF.save('contacts', l); openSection('productivity'); },
  delContact(id) { DF.save('contacts', DF.load('contacts', []).filter(x => x.id !== id)); openSection('productivity'); },

  async checkHealth() {
    const el = document.getElementById('dp-health-out'); if (!el) return;
    const t0 = performance.now();
    try {
      const h = await AB.api('/public/health');
      const ms = Math.round(performance.now() - t0);
      const lsBytes = JSON.stringify(localStorage).length;
      el.innerHTML = `<span class="badge bg-success-subtle text-success me-2">ONLINE (${ms} ms)</span>${AB.esc(h.service)} &middot; Currency: <strong>${h.currency}</strong> &middot; Local storage: ${(lsBytes / 1024).toFixed(1)} KB &middot; Network: ${navigator.onLine ? 'Connected' : 'Offline'}`;
    } catch { el.innerHTML = '<span class="badge bg-danger-subtle text-danger">OFFLINE</span> Unable to reach server.'; }
  }
};
