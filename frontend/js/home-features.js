/* Mereb — Main Site Interactive Features (On-Topic Jobs, Contracts & E-Bidding) */
const HF = {
  jobs: [],
  tenders: [],
  jobFilter: 'ALL',
  tenderFilter: 'ALL',
  roleTab: 'seekers',
  stepTab: 'jobs',
  faqCat: 'All',
  faqOpen: 0,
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
    HF.renderFaq();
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
      'Sales & Marketing': 'bi-megaphone',
      'General': 'bi-grid'
    };
    const names = cats.length ? cats.map(c => c.name) : ['Software & IT', 'Civil & Engineering', 'Finance & Accounting', 'Procurement & Logistics', 'Healthcare & Education', 'Sales & Marketing'];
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

  // Feature 3: Clean Public Role Explorer
  roles: {
    seekers: { title: 'Job Seekers', desc: 'Find verified jobs in ETB, apply with your CV, and sign contracts online.', items: ['Search jobs by region & type', 'Upload CV and profile photo', 'Track interviews live', 'Sign & download contracts'] },
    employers: { title: 'Employers', desc: 'Post jobs, review applicants, schedule interviews, and manage contracts.', items: ['Post & edit job vacancies', 'Review CVs & shortlist candidates', 'Schedule interviews easily', 'Issue digital contracts in ETB'] },
    procurement: { title: 'Procurement', desc: 'Publish tenders, keep bids sealed until deadline, and issue awards.', items: ['Publish tenders with deadlines', 'Bids stay locked until opening', 'Score & rank transparently', 'Issue official Award PDFs'] },
    bidders: { title: 'Suppliers', desc: 'Submit confidential sealed bids and track tender awards effortlessly.', items: ['Browse open Goods & Works tenders', 'Submit sealed bids with receipt', 'Withdraw before bid opening', 'Download Award PDF if selected'] }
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
      <div class="col-lg-5">
        <h3 class="fw-bold mb-2" style="color:#123B36;">${r.title}</h3>
        <p class="text-muted mb-4">${r.desc}</p>
        <a href="/register.html" class="btn btn-teal px-4">Get Started <i class="bi bi-arrow-right ms-1"></i></a>
      </div>
      <div class="col-lg-7">
        <div class="row g-2">
          ${r.items.map(it => `<div class="col-sm-6"><div class="p-3 rounded-4 d-flex align-items-center gap-3 h-100" style="background:#f6faf8;border:1px solid #d7e4df;"><span class="icon-box" style="width:34px;height:34px;font-size:15px;"><i class="bi bi-check2"></i></span><span class="small fw-semibold" style="color:#123B36;">${it}</span></div></div>`).join('')}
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
        ['02', 'bi-lock-fill', 'Submit Sealed Bid', 'Suppliers submit locked proposals with receipt.'],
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

  faqs: [
    { cat: 'E-Bidding', ic: 'bi-lock-fill', q: 'How do sealed bids stay confidential before opening?', a: 'Every submitted bid price and proposal is encrypted and locked upon submission. Procurement officers see only the receipt code and verification code until the submission deadline has passed and formal opening begins.' },
    { cat: 'Jobs & CV', ic: 'bi-file-earmark-person', q: 'What CV and profile photo formats are accepted?', a: 'Job seekers can upload CVs in <strong>PDF, DOC, or DOCX</strong> (up to 10 MB) when applying, and profile photos in <strong>JPG, PNG, or WebP</strong> (up to 5 MB) during registration or inside Profile &amp; Security.' },
    { cat: 'E-Bidding', ic: 'bi-shield-check', q: 'Who can open sealed bids and issue tender awards?', a: 'Only authorized Procurement Officers, Government Institutions, or Administrators can open bids after the deadline passes. Evaluation Committees score opened proposals, and official Award Letter PDFs are issued to winning bidders.' },
    { cat: 'E-Bidding', ic: 'bi-arrow-return-left', q: 'Can suppliers withdraw a bid before opening?', a: 'Yes. While a tender is still sealed and before formal opening begins, suppliers can withdraw their submitted bid directly from <strong>Dashboard → My Sealed Bids</strong>.' },
    { cat: 'Contracts', ic: 'bi-file-earmark-check', q: 'How do digital employment contracts work?', a: 'Employers issue contracts in ETB directly from their dashboard. Hired job seekers electronically sign their contract under <strong>Dashboard → Contracts</strong> and can download the Contract PDF anytime.' },
    { cat: 'Jobs & CV', ic: 'bi-pencil-square', q: 'Can employers edit a job posting after publishing?', a: 'Yes. Open <strong>Dashboard → Manage Jobs</strong> and click the pencil Edit button beside any vacancy to update its title, salary, deadline, skills, status, or description immediately.' },
    { cat: 'Account', ic: 'bi-key-fill', q: 'Can I reset a forgotten password or manage logged-in devices?', a: 'Yes! Use <strong>Forgot Password?</strong> under the password field on the Sign In page to reset with a 6-digit code, or visit <strong>Profile &amp; Security</strong> to change your password and sign out other browsers instantly.' },
    { cat: 'Contracts', ic: 'bi-file-earmark-bar-graph', q: 'Which reports can be exported from the dashboard?', a: 'Export official <strong>PDF</strong> and <strong>Excel (.xls)</strong> reports for Jobs, Tenders, Applications, Employment Contracts, and Activity Logs — plus instant <strong>CSV</strong> exports and individual Award Letter / Contract PDFs.' }
  ],
  setFaqCat(cat, btn) {
    HF.faqCat = cat;
    document.querySelectorAll('#hf-faq-cats .hf-faq-chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    HF.faqOpen = -1;
    HF.renderFaq();
  },
  toggleFaq(idx) {
    HF.faqOpen = HF.faqOpen === idx ? -1 : idx;
    HF.renderFaq();
  },
  renderFaq() {
    const q = (document.getElementById('hf-faq-search')?.value || '').toLowerCase().trim();
    const box = document.getElementById('hf-faq-list');
    if (!box) return;
    const filtered = HF.faqs.map((item, idx) => ({ ...item, idx }))
      .filter(it => (HF.faqCat === 'All' || it.cat === HF.faqCat) && (!q || (it.q + ' ' + it.a + ' ' + it.cat).toLowerCase().includes(q)));
    box.innerHTML = filtered.map(it => {
      const open = HF.faqOpen === it.idx;
      return `<div class="hf-faq-card ${open ? 'open' : ''}">
        <button type="button" class="hf-faq-q" aria-expanded="${open}" onclick="HF.toggleFaq(${it.idx})">
          <div class="d-flex align-items-center gap-3 text-start min-w-0">
            <span class="hf-faq-ico"><i class="bi ${it.ic}"></i></span>
            <div class="min-w-0">
              <div class="fw-bold small lh-sm" style="color:var(--ab-pine);font-size:14.5px;">${AB.esc(it.q)}</div>
              <span class="hf-faq-tag">${AB.esc(it.cat)}</span>
            </div>
          </div>
          <span class="hf-faq-toggle"><i class="bi ${open ? 'bi-dash-lg' : 'bi-plus-lg'}"></i></span>
        </button>
        ${open ? `<div class="hf-faq-a small text-secondary lh-base">${it.a}</div>` : ''}
      </div>`;
    }).join('') || '<div class="ab-card p-4 text-center text-muted small">No matching questions found. Try another keyword or email support@mereb.et.</div>';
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
