/* Mereb — Main Site Interactive Features (On-Topic Jobs, Contracts & E-Bidding) */
const HF = {
  jobs: [],
  tenders: [],
  jobFilter: 'ALL',
  tenderFilter: 'ALL',
  roleTab: 'seekers',
  stepTab: 'jobs',
  modal: null,

  saveKey() {
    let uid = 'anon';
    try { const u = AB.user(); if (u && u.id) uid = u.id; } catch {}
    return `mereb_${uid}_saved`;
  },
  getSaved() {
    try { const v = localStorage.getItem(HF.saveKey()); return v ? JSON.parse(v) : { jobs: [], tenders: [] }; }
    catch { return { jobs: [], tenders: [] }; }
  },
  toggleSave(kind, id) {
    const s = HF.getSaved();
    const exists = s[kind].includes(id);
    s[kind] = exists ? s[kind].filter(x => x !== id) : [...s[kind], id];
    try { localStorage.setItem(HF.saveKey(), JSON.stringify(s)); } catch {}
    AB.toast(exists ? 'Removed from saved items.' : 'Saved to your bookmarks!');
    if (kind === 'jobs') HF.renderJobs(); else HF.renderTenders();
  },

  async init() {
    HF.modal = new bootstrap.Modal('#homeDetailModal');
    HF.renderRoleExplorer();
    HF.renderHowItWorks();
    HF.calcSalary();
    HF.calcBond();
    HF.initScrollTop();

    try {
      const [st, jobs, tenders, cats] = await Promise.all([
        AB.api('/public/stats'),
        AB.api('/jobs'),
        AB.api('/tenders'),
        AB.api('/categories').catch(() => [])
      ]);
      HF.jobs = jobs;
      HF.tenders = tenders;

      document.getElementById('k-jobs').textContent = st.openJobs;
      document.getElementById('k-tenders').textContent = st.openTenders;
      document.getElementById('k-vol').textContent = AB.compactMoney(st.tenderVolumeEtb).replace('ETB ', '');
      document.getElementById('k-bids').textContent = st.totalBids;

      HF.renderCategories(cats);
      HF.renderJobs();
      HF.renderTenders();
      HF.renderDeadlines();
      HF.renderAwards();
    } catch (e) { console.error(e); }
  },

  // Feature 2: Browse Jobs by Category
  renderCategories(cats) {
    const icons = {
      'Software & IT': 'bi-code-slash',
      'Civil & Engineering': 'bi-buildings',
      'Finance & Accounting': 'bi-cash-coin',
      'Procurement & Logistics': 'bi-box-seam',
      'Healthcare & Education': 'bi-mortarboard',
      'General': 'bi-grid'
    };
    const names = cats.length ? cats.map(c => c.name) : ['Software & IT', 'Civil & Engineering', 'Finance & Accounting', 'Procurement & Logistics', 'Healthcare & Education'];
    if (HF.jobs.some(j => !j.category || j.category === 'General') && !names.includes('General')) names.push('General');
    const box = document.getElementById('hf-categories');
    if (!box) return;
    box.innerHTML = names.map(name => {
      const cnt = HF.jobs.filter(j => (j.category || 'General') === name).length;
      const ic = icons[name] || 'bi-briefcase';
      return `<div class="col-6 col-md-4 col-lg-2">
        <a href="/jobs.html?q=${encodeURIComponent(name.split(' ')[0])}" class="hf-cat-card h-100">
          <span class="hf-cat-ico"><i class="bi ${ic}"></i></span>
          <div class="fw-bold small lh-sm" style="color:#123B36;">${AB.esc(name)}</div>
          <div class="text-muted" style="font-size:11.5px;">${cnt} open role${cnt === 1 ? '' : 's'}</div>
        </a>
      </div>`;
    }).join('');
  },

  // Feature 6: Filterable Latest Jobs
  setJobFilter(f, btn) {
    HF.jobFilter = f;
    btn.closest('.hf-tabs').querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    HF.renderJobs();
  },
  renderJobs() {
    const saved = HF.getSaved().jobs;
    const list = HF.jobs.filter(j => {
      if (HF.jobFilter === 'ALL') return true;
      if (HF.jobFilter === 'FULL_TIME') return j.employmentType === 'FULL_TIME';
      if (HF.jobFilter === 'HYBRID') return j.workMode === 'HYBRID';
      if (HF.jobFilter === 'ON_SITE') return j.workMode === 'ON_SITE';
      if (HF.jobFilter === 'ADDIS') return (j.region || '').toLowerCase().includes('addis');
      return true;
    }).slice(0, 4);
    const box = document.getElementById('home-jobs');
    if (!box) return;
    box.innerHTML = list.map(j => {
      const isSaved = saved.includes(j.id);
      return `<div class="col-md-6">
        <div class="ab-card ab-card-hover p-4 h-100 d-flex flex-column justify-content-between">
          <div>
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <div class="d-flex gap-2 flex-wrap">${AB.badge(j.employmentType)}<span class="badge bg-light text-dark border rounded-pill">${AB.esc(j.region)}</span></div>
              <div class="d-flex align-items-center gap-2">
                <span class="mono text-muted">${AB.esc(j.refCode)}</span>
                <button type="button" class="hf-save-btn ${isSaved ? 'saved' : ''}" title="${isSaved ? 'Remove bookmark' : 'Save job'}" aria-label="Save job" onclick="HF.toggleSave('jobs', ${j.id})"><i class="bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}"></i></button>
              </div>
            </div>
            <h5 class="fw-bold mb-1" style="color:#123B36;">${AB.esc(j.title)}</h5>
            <div class="small text-muted mb-2"><i class="bi bi-building me-1 text-emerald"></i>${AB.esc(j.organizationName)} &middot; Due ${AB.esc(j.deadline)}</div>
            <p class="small text-secondary mb-3">${AB.excerpt(j.description, 120)}</p>
          </div>
          <div class="d-flex justify-content-between align-items-center pt-3 border-top" style="border-color:#e4eeea!important;">
            <span class="fw-bold text-emerald small">${AB.money(j.salaryMinEtb)} – ${AB.money(j.salaryMaxEtb)}/mo</span>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-soft-light px-3" onclick="HF.openJobDetail(${j.id})">Details</button>
              <a href="/jobs.html" class="btn btn-sm btn-teal px-3">Apply</a>
            </div>
          </div>
        </div>
      </div>`;
    }).join('') || '<div class="col-12"><div class="ab-card p-4 text-center text-muted small">No jobs match this filter right now.</div></div>';
  },

  // Feature 7: Filterable Latest Tenders
  setTenderFilter(f, btn) {
    HF.tenderFilter = f;
    btn.closest('.hf-tabs').querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    HF.renderTenders();
  },
  renderTenders() {
    const saved = HF.getSaved().tenders;
    const list = HF.tenders.filter(t => {
      if (HF.tenderFilter === 'ALL') return true;
      if (['PUBLISHED','CLOSED','AWARDED'].includes(HF.tenderFilter)) return t.status === HF.tenderFilter;
      return t.procurementType === HF.tenderFilter;
    }).slice(0, 4);
    const box = document.getElementById('home-tenders');
    if (!box) return;
    box.innerHTML = list.map(t => {
      const isSaved = saved.includes(t.id);
      return `<div class="col-md-6">
        <div class="ab-card ab-card-hover p-4 h-100 d-flex flex-column justify-content-between">
          <div>
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <div class="d-flex gap-2 flex-wrap">${AB.badge(t.status)}<span class="badge bg-light text-dark border rounded-pill">${t.sealed ? '<i class="bi bi-lock-fill me-1 text-emerald"></i>Sealed' : '<i class="bi bi-unlock-fill me-1"></i>Opened'}</span></div>
              <div class="d-flex align-items-center gap-2">
                <span class="mono text-muted">${AB.esc(t.refCode)}</span>
                <button type="button" class="hf-save-btn ${isSaved ? 'saved' : ''}" title="${isSaved ? 'Remove bookmark' : 'Save tender'}" aria-label="Save tender" onclick="HF.toggleSave('tenders', ${t.id})"><i class="bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}"></i></button>
              </div>
            </div>
            <h5 class="fw-bold mb-1" style="color:#123B36;">${AB.esc(t.title)}</h5>
            <div class="small text-muted mb-2"><i class="bi bi-bank me-1 text-emerald"></i>${AB.esc(t.entityName)} &middot; Due ${AB.esc(t.deadline.slice(0,10))}</div>
            <p class="small text-secondary mb-3">${AB.excerpt(t.description, 120)}</p>
          </div>
          <div class="d-flex justify-content-between align-items-center pt-3 border-top" style="border-color:#e4eeea!important;">
            <span class="fw-bold small">${AB.money(t.estimatedBudgetEtb)}</span>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-soft-light px-3" onclick="HF.openTenderDetail(${t.id})">Details</button>
              <a href="/tenders.html" class="btn btn-sm ${t.status === 'PUBLISHED' ? 'btn-amber-pill' : 'btn-soft-light'} px-3">${t.status === 'PUBLISHED' ? 'Submit Bid' : 'View'}</a>
            </div>
          </div>
        </div>
      </div>`;
    }).join('') || '<div class="col-12"><div class="ab-card p-4 text-center text-muted small">No tenders match this filter right now.</div></div>';
  },

  // Feature 5: Quick Preview Modals on Home Page
  openJobDetail(id) {
    const j = HF.jobs.find(x => x.id === id); if (!j) return;
    document.getElementById('hm-ref').textContent = `${j.refCode} · ${j.category || 'General'}`;
    document.getElementById('hm-title').textContent = j.title;
    document.getElementById('hm-body').innerHTML = `
      <div class="d-flex flex-wrap gap-2 mb-3">${AB.badge(j.employmentType)}<span class="badge bg-light text-dark border rounded-pill">${AB.esc(j.region)}</span><span class="badge bg-light text-dark border rounded-pill">${AB.esc(String(j.workMode || 'ON_SITE').replace(/_/g,' '))}</span><span class="badge bg-light text-dark border rounded-pill">Due ${AB.esc(j.deadline)}</span></div>
      <div class="p-3 rounded-4 mb-3" style="background:#E4EEEA;"><div class="small text-muted">Monthly Salary</div><div class="fw-bold fs-5" style="color:#123B36;">${AB.money(j.salaryMinEtb)} – ${AB.money(j.salaryMaxEtb)} / month</div></div>
      <div>${AB.formatText(j.description)}</div>
      <div class="d-flex justify-content-end gap-2 mt-3 pt-3 border-top"><a href="/jobs.html" class="btn btn-teal px-4">Go to Jobs &amp; Apply <i class="bi bi-arrow-right ms-1"></i></a></div>`;
    HF.modal.show();
  },
  async openTenderDetail(id) {
    const t = await AB.api('/tenders/' + id);
    document.getElementById('hm-ref').textContent = `${t.refCode} · ${t.procurementType}`;
    document.getElementById('hm-title').textContent = t.title;
    document.getElementById('hm-body').innerHTML = `
      <div class="d-flex flex-wrap gap-2 mb-3">${AB.badge(t.status)}<span class="badge bg-light text-dark border rounded-pill">${t.sealed ? 'Sealed Vault' : 'Opened'}</span><span class="badge bg-light text-dark border rounded-pill">Tech ${t.technicalWeight}% / Fin ${t.financialWeight}%</span><span class="badge bg-light text-dark border rounded-pill">Due ${AB.esc(t.deadline.slice(0,10))}</span></div>
      <div class="p-3 rounded-4 mb-3" style="background:#E4EEEA;"><div class="small text-muted">Estimated Budget</div><div class="fw-bold fs-5" style="color:#123B36;">${AB.money(t.estimatedBudgetEtb)}</div></div>
      <p class="small text-secondary">${AB.esc(t.description)}</p>
      <h6 class="fw-bold mt-3" style="color:#123B36;">Evaluation Criteria</h6>
      <ul class="small text-secondary">${(t.criteria || []).map(c => `<li><strong>${AB.esc(c.title)}</strong> (${c.maxScore} pts)</li>`).join('') || '<li>Standard Technical/Financial weighting</li>'}</ul>
      ${t.award ? `<div class="alert alert-success small mt-2 mb-0"><strong>Awarded (${AB.esc(t.award.awardRef)}):</strong> ${AB.money(t.award.amountEtb)}</div>` : ''}
      <div class="d-flex justify-content-end gap-2 mt-3 pt-3 border-top"><a href="/tenders.html" class="btn btn-teal px-4">Open E-Tenders <i class="bi bi-arrow-right ms-1"></i></a></div>`;
    HF.modal.show();
  },

  // Feature 3: Interactive Stakeholder Role Explorer
  roles: {
    seekers: { title: 'Job Seekers', badge: 'Careers', desc: 'Discover verified roles in ETB, upload your profile photo & CV, apply online, track interviews, and sign digital employment contracts.', items: ['Search & filter verified jobs by region & type', 'Upload CV (PDF/DOCX) and profile photo', 'Track shortlist & interview schedules live', 'Sign contracts & download Contract PDFs'] },
    employers: { title: 'Employers & Agencies', badge: 'Hiring', desc: 'Publish vacancies in seconds, review candidate photos & CVs, schedule interviews, hire staff, and manage employment contracts.', items: ['Post, edit & close job vacancies anytime', 'Review applicants, shortlist & schedule interviews', 'Issue, renew & terminate contracts in ETB', 'Export PDF, Excel & CSV hiring reports'] },
    procurement: { title: 'Government & Procurement', badge: 'Tenders', desc: 'Publish electronic tenders with clear weighting criteria, keep bids sealed until deadline, open bids transparently, and issue official awards.', items: ['Set technical/financial weights & deadlines', 'Prices stay encrypted & hidden until opening', 'Approve awards & generate Award Letter PDFs', 'Full activity audit trail & verification'] },
    committee: { title: 'Evaluation Committees', badge: 'Scoring', desc: 'Review opened technical and financial proposals fairly, score bids against criteria, and view automatic weighted rankings.', items: ['Inspect opened & verified bid proposals', 'Enter technical scores (0–100) cleanly', 'Automatic weighted combined ranking', 'Transparent evaluation reports'] },
    bidders: { title: 'Suppliers & Contractors', badge: 'Bidding', desc: 'Browse open Goods, Works, Services & Consulting tenders, submit confidential sealed bids, save digital receipts, and track awards.', items: ['Encrypted sealed bid submission before deadline', 'Instant receipt number & verification code', 'Withdraw before opening if needed', 'Download official Award Letter PDF on win'] },
    admins: { title: 'System Administrators', badge: 'Governance', desc: 'Maintain platform trust with role-based access control, account activation/suspension, password resets, analytics, and integrity checks.', items: ['Manage all 10 user roles & account statuses', 'Verify audit record integrity in one click', 'Real-time analytics, budgets & KPIs', 'PDF & Excel reporting across every module'] }
  },
  setRoleTab(key, btn) {
    HF.roleTab = key;
    btn.closest('.hf-tabs').querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    HF.renderRoleExplorer();
  },
  renderRoleExplorer() {
    const r = HF.roles[HF.roleTab];
    const box = document.getElementById('hf-role-card');
    if (!box || !r) return;
    box.innerHTML = `<div class="row g-4 align-items-center">
      <div class="col-lg-6">
        <span class="badge rounded-pill mb-2" style="background:#E4EEEA;color:#123B36;">${r.badge}</span>
        <h3 class="fw-bold mb-2" style="color:#123B36;">${r.title}</h3>
        <p class="text-muted mb-4">${r.desc}</p>
        <div class="d-flex gap-2 flex-wrap">
          <a href="/register.html" class="btn btn-teal px-4">Get Started <i class="bi bi-arrow-right ms-1"></i></a>
          <a href="/login.html" class="btn btn-soft-light px-4">Sign In</a>
        </div>
      </div>
      <div class="col-lg-6">
        <div class="d-grid gap-2">
          ${r.items.map(it => `<div class="p-3 rounded-4 d-flex align-items-center gap-3" style="background:#f6faf8;border:1px solid #d7e4df;"><span class="icon-box" style="width:36px;height:36px;font-size:15px;"><i class="bi bi-check2"></i></span><span class="small fw-semibold" style="color:#123B36;">${it}</span></div>`).join('')}
        </div>
      </div>
    </div>`;
  },

  // Feature 4: How It Works Dual-Track Stepper
  setStepTab(tab, btn) {
    HF.stepTab = tab;
    btn.closest('.hf-tabs').querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    HF.renderHowItWorks();
  },
  renderHowItWorks() {
    const sets = {
      jobs: [
        ['01', 'bi-person-plus', 'Create Profile', 'Register as a Job Seeker, add your photo, skills & CV.'],
        ['02', 'bi-search', 'Search & Apply', 'Filter open vacancies in ETB and submit applications online.'],
        ['03', 'bi-calendar-check', 'Interview & Hire', 'Track shortlist status and scheduled interviews live.'],
        ['04', 'bi-file-earmark-check', 'Sign Contract', 'Accept digital contracts and download Contract PDFs.']
      ],
      bids: [
        ['01', 'bi-megaphone', 'Publish Tender', 'Set budget (ETB), evaluation weights & submission deadline.'],
        ['02', 'bi-lock-fill', 'Submit Sealed Bid', 'Suppliers & contractors submit locked proposals with receipt.'],
        ['03', 'bi-clipboard-check', 'Open & Score', 'Unlock past deadline, verify & rank automatically.'],
        ['04', 'bi-award', 'Issue Award PDF', 'Notify bidders and publish official acceptance letter PDF.']
      ]
    };
    const box = document.getElementById('hf-steps');
    if (!box) return;
    box.innerHTML = sets[HF.stepTab].map(([num, ic, title, desc]) => `
      <div class="col-md-6 col-lg-3">
        <div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <span class="icon-box"><i class="bi ${ic}"></i></span>
            <span class="fw-bold mono" style="color:#A9CDB8;font-size:1.1rem;">${num}</span>
          </div>
          <h6 class="fw-bold mb-1" style="color:#123B36;">${title}</h6>
          <p class="small text-muted mb-0">${desc}</p>
        </div>
      </div>`).join('');
  },

  // Feature 9: Upcoming Deadlines Strip
  renderDeadlines() {
    const today = Date.now();
    const list = [
      ...HF.jobs.map(j => ({ id: j.id, kind: 'Job', ref: j.refCode, title: j.title, date: j.deadline, days: Math.ceil((new Date(j.deadline) - today) / 86400000) })),
      ...HF.tenders.map(t => ({ id: t.id, kind: 'Tender', ref: t.refCode, title: t.title, date: t.deadline.slice(0,10), days: Math.ceil((new Date(t.deadline) - today) / 86400000) }))
    ].filter(x => x.days >= 0).sort((a, b) => a.days - b.days).slice(0, 4);
    const box = document.getElementById('hf-deadlines');
    if (!box) return;
    box.innerHTML = list.map(d => `<div class="col-md-6 col-lg-3">
      <button type="button" class="ab-card ab-card-hover p-3 w-100 text-start h-100 d-flex flex-column justify-content-between" onclick="${d.kind==='Job'?`HF.openJobDetail(${d.id})`:`HF.openTenderDetail(${d.id})`}">
        <div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge rounded-pill" style="background:${d.kind==='Tender'?'#123B36':'#E4EEEA'};color:${d.kind==='Tender'?'#E4EEEA':'#123B36'};">${d.kind}</span>
            <span class="badge rounded-pill ${d.days<=7?'bg-danger-subtle text-danger':'bg-success-subtle text-success'}">${d.days}d left</span>
          </div>
          <div class="fw-bold small lh-sm mb-1" style="color:#123B36;">${AB.esc(d.title)}</div>
        </div>
        <div class="mono text-muted mt-2" style="font-size:11px;">${d.ref} &middot; Due ${d.date}</div>
      </button>
    </div>`).join('') || '<div class="col-12"><p class="small text-muted mb-0">No upcoming open deadlines right now.</p></div>';
  },

  // Feature 10: Public Award Announcements Showcase
  renderAwards() {
    const awarded = HF.tenders.filter(t => t.status === 'AWARDED');
    const sec = document.getElementById('hf-awards-sec');
    const box = document.getElementById('hf-awards');
    if (!sec || !box) return;
    if (!awarded.length) { sec.classList.add('d-none'); return; }
    box.innerHTML = awarded.map(t => `<div class="col-md-6 col-lg-4">
      <div class="ab-card p-4 h-100 d-flex flex-column justify-content-between" style="background:#f6faf8;border-color:#A9CDB8;">
        <div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge rounded-pill bg-success-subtle text-success"><i class="bi bi-award-fill me-1"></i>Awarded</span>
            <span class="mono text-muted">${AB.esc(t.refCode)}</span>
          </div>
          <h6 class="fw-bold mb-1" style="color:#123B36;">${AB.esc(t.title)}</h6>
          <div class="small text-muted mb-2">${AB.esc(t.entityName)}</div>
        </div>
        <div class="d-flex justify-content-between align-items-center pt-2 border-top" style="border-color:#d7e4df!important;">
          <span class="small fw-bold text-emerald">${AB.money(t.estimatedBudgetEtb)}</span>
          <button class="btn btn-sm btn-outline-teal px-3" onclick="HF.openTenderDetail(${t.id})">View Award</button>
        </div>
      </div>
    </div>`).join('');
  },

  // Feature 11: Public Quick ETB Estimators
  calcSalary() {
    const g = Number(document.getElementById('hc-gross')?.value || 0);
    let tax = 0;
    if (g > 10900) tax = g * 0.35 - 1500;
    else if (g > 7800) tax = g * 0.30 - 955;
    else if (g > 5250) tax = g * 0.25 - 565;
    else if (g > 3200) tax = g * 0.20 - 302.5;
    else if (g > 1650) tax = g * 0.15 - 142.5;
    else if (g > 600) tax = g * 0.10 - 60;
    tax = Math.max(0, tax);
    const pen = g * 0.07;
    const net = g - tax - pen;
    const el = document.getElementById('hc-sal-res');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between small"><span>Est. Tax + Pension (7%)</span><span class="text-muted">${AB.money(tax + pen)}</span></div><div class="d-flex justify-content-between align-items-center mt-1"><span class="fw-semibold small">Net Take-Home</span><strong class="fs-5 text-emerald">${AB.money(net)}/mo</strong></div>`;
  },
  calcBond() {
    const amt = Number(document.getElementById('hc-bond')?.value || 0);
    const pct = Number(document.getElementById('hc-pct')?.value || 2);
    const el = document.getElementById('hc-bond-res');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between small"><span>Performance Bond (10%)</span><span class="text-muted">${AB.money(amt * 0.10)}</span></div><div class="d-flex justify-content-between align-items-center mt-1"><span class="fw-semibold small">Bid Security (${pct}%)</span><strong class="fs-5 text-emerald">${AB.money(amt * pct / 100)}</strong></div>`;
  },

  initScrollTop() {
    if (document.getElementById('dp-scroll-top')) return;
    const b = document.createElement('button');
    b.id = 'dp-scroll-top'; b.type = 'button';
    b.className = 'btn btn-teal btn-sm dp-scroll-top d-none';
    b.setAttribute('aria-label', 'Scroll to top');
    b.innerHTML = '<i class="bi bi-arrow-up"></i>';
    b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.appendChild(b);
    window.addEventListener('scroll', () => b.classList.toggle('d-none', window.scrollY < 300));
  }
};
