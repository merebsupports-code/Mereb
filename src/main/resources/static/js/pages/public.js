/* AddisBridge — Public Portal Pages (Landing, Jobs, Tenders, Login, Register) */
AB.pages = AB.pages || {};

AB.renderPublicLayout = function (active, innerHtml) {
  const user = AB.state.user;
  return `
    <header class="pub-nav">
      <div class="container pub-nav-inner">
        <a href="#/" class="brand">
          <span class="brand-mark"><svg width="20" height="20" viewBox="0 0 64 64" fill="none"><path d="M10 46L26 18L37 36L44 24L54 46H10Z" fill="#2dd4bf"/><circle cx="46" cy="16" r="6" fill="#f59e0b"/></svg></span>
          <span>AddisBridge<span class="brand-sub">Jobs &amp; E-Bidding · ETB</span></span>
        </a>
        <nav class="pub-links">
          <a href="#/" class="pub-link ${active === 'home' ? 'active' : ''}">Home</a>
          <a href="#/jobs" class="pub-link ${active === 'jobs' ? 'active' : ''}">Job Vacancies</a>
          <a href="#/tenders" class="pub-link ${active === 'tenders' ? 'active' : ''}">Electronic Tenders</a>
          <a href="/swagger-ui.html" target="_blank" class="pub-link">API Docs</a>
        </nav>
        <div class="flex items-center gap-2">
          ${AB.currencySelect()}
          ${user
            ? `<a href="#/dashboard" class="btn btn-primary btn-sm">Dashboard</a>`
            : `<a href="#/login" class="btn btn-outline btn-sm">Sign In</a><a href="#/register" class="btn btn-primary btn-sm">Register</a>`
          }
        </div>
      </div>
    </header>
    <main>${innerHtml}</main>
    <footer class="pub-footer">
      <div class="container">
        <div class="grid grid-4 gap-6">
          <div>
            <h4>AddisBridge Platform</h4>
            <p class="text-sm" style="line-height:1.6;">Unified national-grade web platform integrating online recruitment, employment lifecycle &amp; payroll (ETB), and cryptographically sealed electronic bidding.</p>
          </div>
          <div>
            <h4>Job Recruitment</h4>
            <a href="#/jobs">Browse All Vacancies</a>
            <a href="#/register">Employer Registration</a>
            <a href="#/register">Recruitment Agencies</a>
          </div>
          <div>
            <h4>E-Procurement</h4>
            <a href="#/tenders">Open Electronic Tenders</a>
            <a href="#/tenders?status=AWARDED">Public Award Notices</a>
            <a href="#/register">Supplier / Contractor Portal</a>
          </div>
          <div>
            <h4>Developers &amp; Security</h4>
            <a href="/swagger-ui.html" target="_blank">Interactive OpenAPI Docs</a>
            <a href="/api/public/health" target="_blank">API Health Status</a>
            <span class="text-xs muted">AES-256-GCM · SHA-256 Audit Chain · BCrypt</span>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© 2026 AddisBridge Integrated Recruitment &amp; E-Bidding System. Built with Java 21, Spring Boot, HTML5, CSS3 &amp; Free Open-Source Database.</span>
          <span class="mono">Default Currency: ETB (Ethiopian Birr)</span>
        </div>
      </div>
    </footer>`;
};

AB.mountCurrencySwitch = function () {
  const sel = document.getElementById('ab-currency-switch');
  if (sel) {
    sel.onchange = () => {
      AB.setCurrency(sel.value);
      AB.route();
    };
  }
};

// ================= LANDING PAGE =================
AB.pages.landing = async function () {
  const [stats, jobsRes, tendersRes] = await Promise.all([
    AB.api.get('/public/stats'),
    AB.api.get('/jobs?size=4&sort=featured'),
    AB.api.get('/tenders?size=4&status=PUBLISHED&sort=deadline')
  ]);

  const jobCards = jobsRes.items.map(j => AB.jobCardHtml(j)).join('');
  const tenderCards = tendersRes.items.map(t => AB.tenderCardHtml(t)).join('');

  const html = AB.renderPublicLayout('home', `
    <section class="hero">
      <div class="container hero-inner">
        <div class="hero-eyebrow">${AB.icon('shield')} AES-256-GCM Sealed E-Bidding &amp; Verified Recruitment</div>
        <h1>One Trusted Platform for Jobs, Employment &amp; Electronic Tenders.</h1>
        <p class="lead">Connecting job seekers, employers, recruitment agencies, government institutions, private organizations, procurement entities, suppliers, and contractors across Ethiopia — denominated in ETB with transparent audit trails.</p>
        <form class="hero-search" id="hero-search-form">
          <select id="hero-kind" aria-label="Search type">
            <option value="jobs">Jobs</option>
            <option value="tenders">Tenders</option>
          </select>
          <input type="text" id="hero-q" placeholder="Search job title, skill, tender ref, or organization..." />
          <button type="submit" class="btn btn-primary btn-lg">${AB.icon('search')} Search</button>
        </form>
      </div>
    </section>

    <div class="container">
      <div class="hero-stats">
        <div class="hero-stat-card">
          <div class="kpi-label">Open Job Vacancies</div>
          <div class="kpi-value num">${stats.openJobs}</div>
          <div class="kpi-sub">Active employers &amp; agencies</div>
        </div>
        <div class="hero-stat-card">
          <div class="kpi-label">Open E-Tenders</div>
          <div class="kpi-value num" style="color:var(--amber);">${stats.openTenders}</div>
          <div class="kpi-sub">Accepting sealed bids now</div>
        </div>
        <div class="hero-stat-card">
          <div class="kpi-label">Tender Volume</div>
          <div class="kpi-value num" style="color:var(--teal);">${AB.formatCompactMoney(stats.tenderVolumeEtb)}</div>
          <div class="kpi-sub">Managed electronically</div>
        </div>
        <div class="hero-stat-card">
          <div class="kpi-label">Verified Institutions</div>
          <div class="kpi-value num">${stats.verifiedOrganizations}</div>
          <div class="kpi-sub">${stats.totalBidsSubmitted} sealed bids deposited</div>
        </div>
      </div>

      <section class="section">
        <div class="section-head">
          <div>
            <h2>Featured Job Vacancies</h2>
            <p>Verified opportunities across private, government, and agency mandates.</p>
          </div>
          <a href="#/jobs" class="btn btn-outline btn-sm">View All Jobs →</a>
        </div>
        <div class="grid grid-2">${jobCards}</div>
      </section>

      <section class="section" style="padding-top:8px;">
        <div class="section-head">
          <div>
            <h2>Open Electronic Tenders</h2>
            <p>Submit cryptographically sealed proposals protected until formal opening.</p>
          </div>
          <a href="#/tenders" class="btn btn-outline btn-sm">View All Tenders →</a>
        </div>
        <div class="grid grid-2">${tenderCards}</div>
      </section>

      <section class="section" style="padding-top:8px;">
        <div class="security-strip">
          <div>
            <div class="sec-icon">${AB.icon('lock')}</div>
            <h4>AES-256-GCM Sealed Bid Vault</h4>
            <p>Supplier financial amounts are encrypted per-tender at submission time. Neither procurement officers nor administrators can peek before formal deadline unsealing.</p>
          </div>
          <div>
            <div class="sec-icon">${AB.icon('shield')}</div>
            <h4>SHA-256 Tamper-Evident Chain</h4>
            <p>Every bid receipt, employment contract, letter of award, and platform audit log entry is cryptographically hash-chained for live integrity verification.</p>
          </div>
          <div>
            <div class="sec-icon">${AB.icon('wallet')}</div>
            <h4>ETB-Native Employment &amp; Payroll</h4>
            <p>Digital job offers convert directly into signed employment contracts with onboarding checklists, leave, attendance, and Ethiopian Proc. 979/2016 tax/pension payroll.</p>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:8px;">
        <div class="section-head">
          <div><h2>Built for Every Ecosystem Stakeholder</h2><p>Role-based dashboards with strict server-side authorization.</p></div>
          <a href="#/login" class="btn btn-primary btn-sm">Try Live Demo Accounts</a>
        </div>
        <div class="grid grid-3">
          ${[
            ['Job Seekers', 'Search & apply, track interview pipelines, accept offers, e-sign contracts, request leave, and download ETB payslips.'],
            ['Employers & Gov Institutions', 'Publish vacancies, shortlist applicants, issue ETB job offers, manage employees, leave approvals, attendance & payroll.'],
            ['Recruitment Agencies', 'Manage hiring clients, maintain vetted talent pools, refer candidates directly to jobs, and track ETB commissions.'],
            ['Procurement Entities', 'Publish electronic tenders, define weighted criteria, answer Q&A, run unseal ceremonies, evaluate & issue awards.'],
            ['Evaluation Committee', 'Submit Conflict-of-Interest declarations and independent technical scores with optional blind bidder evaluation.'],
            ['Suppliers & Contractors', 'Deposit encrypted sealed bids, receive SHA-256 receipts, track awards, accept contracts, and deliver milestones.']
          ].map(([t, d]) => `<div class="card"><h4>${AB.esc(t)}</h4><p class="text-sm muted mt-2" style="line-height:1.55;">${AB.esc(d)}</p></div>`).join('')}
        </div>
      </section>
    </div>
  `);

  document.getElementById('app').innerHTML = html;
  AB.mountCurrencySwitch();
  document.getElementById('hero-search-form').onsubmit = (e) => {
    e.preventDefault();
    const kind = document.getElementById('hero-kind').value;
    const q = document.getElementById('hero-q').value.trim();
    location.hash = `#/${kind}${q ? '?q=' + encodeURIComponent(q) : ''}`;
  };
};

AB.jobCardHtml = function (j) {
  const sal = (j.salary_min_etb || j.salary_max_etb)
    ? `${AB.formatMoney(j.salary_min_etb)} – ${AB.formatMoney(j.salary_max_etb)}/mo`
    : 'Competitive ETB';
  return `
    <article class="card card-hover flex-col justify-between gap-3" onclick="location.hash='#/jobs/${j.id}'">
      <div>
        <div class="flex items-start justify-between gap-2">
          <div class="flex gap-2 flex-wrap">
            <span class="badge ${j.organization_type === 'GOVERNMENT' ? 'badge-violet' : 'badge-slate'}">${AB.esc(AB.humanize(j.organization_type))}</span>
            <span class="badge badge-teal">${AB.esc(AB.humanize(j.employment_type))}</span>
            <span class="badge badge-slate">${AB.esc(AB.humanize(j.work_mode))}</span>
          </div>
          <span class="mono text-xs muted">${AB.esc(j.reference_code)}</span>
        </div>
        <h3 class="mt-3" style="font-size:16.5px;">${AB.esc(j.title)}</h3>
        <div class="flex items-center gap-2 text-sm muted mt-1">
          <span class="fw-600" style="color:var(--navy-700);">${AB.esc(j.organization_display)}</span>
          ${j.org_verification_status === 'VERIFIED' ? `<span class="badge badge-green" style="padding:1px 6px;font-size:10px;">✓ Verified</span>` : ''}
        </div>
        <p class="text-sm muted mt-2" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${AB.esc(j.description)}</p>
      </div>
      <div class="flex items-center justify-between flex-wrap gap-2" style="padding-top:10px;border-top:1px solid var(--border);">
        <span class="fw-700 text-sm num" style="color:var(--teal);">${AB.esc(sal)}</span>
        <span class="text-xs muted flex items-center gap-1">${AB.icon('mapPin')} ${AB.esc(j.region)} · Due ${AB.formatDate(j.deadline)}</span>
      </div>
    </article>`;
};

AB.tenderCardHtml = function (t) {
  const days = AB.daysUntil(t.submission_deadline);
  const urgency = t.status === 'PUBLISHED' && days !== null ? (days <= 5 ? `<span class="badge badge-red">${days}d left</span>` : `<span class="badge badge-amber">${days}d left</span>`) : '';
  return `
    <article class="card card-hover flex-col justify-between gap-3" onclick="location.hash='#/tenders/${t.id}'">
      <div>
        <div class="flex items-start justify-between gap-2">
          <div class="flex gap-2 flex-wrap">
            ${AB.statusBadge(t.status)}
            <span class="badge badge-slate">${AB.esc(AB.humanize(t.procurement_type))}</span>
            ${t.is_sealed ? `<span class="badge badge-slate">${AB.icon('lock')} Sealed</span>` : `<span class="badge badge-blue">${AB.icon('unlock')} Unsealed</span>`}
            ${urgency}
          </div>
          <span class="mono text-xs muted">${AB.esc(t.reference_code)}</span>
        </div>
        <h3 class="mt-3" style="font-size:16.5px;">${AB.esc(t.title)}</h3>
        <div class="text-sm muted mt-1 fw-600" style="color:var(--navy-700);">${AB.esc(t.entity_display)} · <span class="font-normal">${AB.esc(t.region)}</span></div>
        <p class="text-sm muted mt-2" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${AB.esc(t.description)}</p>
      </div>
      <div class="flex items-center justify-between flex-wrap gap-2" style="padding-top:10px;border-top:1px solid var(--border);">
        <div>
          <span class="text-xs muted" style="display:block;">Estimated Budget</span>
          <span class="fw-700 text-sm num" style="color:var(--navy);">${AB.formatMoney(t.estimated_budget_etb)}</span>
        </div>
        <div style="text-align:right;">
          <span class="text-xs muted" style="display:block;">${t.bids_count || 0} ${t.is_sealed ? 'Sealed Bid(s)' : 'Bid(s) Opened'}</span>
          <span class="text-xs muted">Close: ${AB.formatDate(t.submission_deadline)}</span>
        </div>
      </div>
    </article>`;
};

// ================= JOBS DIRECTORY =================
AB.pages.jobsList = async function (params) {
  const cats = await AB.api.get('/public/categories');
  const q = params.get('q') || '';
  const region = params.get('region') || '';
  const categoryId = params.get('categoryId') || '';
  const employmentType = params.get('employmentType') || '';
  const workMode = params.get('workMode') || '';
  const orgType = params.get('organizationType') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);

  const qs = new URLSearchParams({ page: String(page), size: '10', sort });
  if (q) qs.set('q', q);
  if (region) qs.set('region', region);
  if (categoryId) qs.set('categoryId', categoryId);
  if (employmentType) qs.set('employmentType', employmentType);
  if (workMode) qs.set('workMode', workMode);
  if (orgType) qs.set('organizationType', orgType);

  const data = await AB.api.get('/jobs?' + qs.toString());

  document.getElementById('app').innerHTML = AB.renderPublicLayout('jobs', `
    <div class="container section">
      <div class="page-header">
        <div><h1>Job Vacancies</h1><p>${data.total} verified open positions across Ethiopia (ETB).</p></div>
        <a href="#/tenders" class="btn btn-outline btn-sm">Switch to Tenders →</a>
      </div>
      <div class="grid grid-filter gap-6 items-start">
        <form class="card flex-col gap-3" id="jobs-filter-form">
          <h4>Filter Vacancies</h4>
          <div class="field"><label>Keyword</label><input class="input" name="q" value="${AB.esc(q)}" placeholder="Title, skill, org..." /></div>
          <div class="field"><label>Category</label>
            <select class="select" name="categoryId">
              <option value="">All Categories</option>
              ${cats.jobCategories.map(c => `<option value="${c.id}" ${String(c.id) === categoryId ? 'selected' : ''}>${AB.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Region</label><select class="select" name="region">${AB.regionOptions(region)}</select></div>
          <div class="field"><label>Employment Type</label>
            <select class="select" name="employmentType">
              <option value="">Any Type</option>
              ${['FULL_TIME','PART_TIME','CONTRACT','INTERNSHIP'].map(v => `<option value="${v}" ${v === employmentType ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Work Mode</label>
            <select class="select" name="workMode">
              <option value="">Any Mode</option>
              ${['ON_SITE','HYBRID','REMOTE'].map(v => `<option value="${v}" ${v === workMode ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Organization Sector</label>
            <select class="select" name="organizationType">
              <option value="">All Sectors</option>
              ${['PRIVATE','GOVERNMENT','NGO'].map(v => `<option value="${v}" ${v === orgType ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Sort By</label>
            <select class="select" name="sort">
              <option value="newest" ${sort === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="salary_desc" ${sort === 'salary_desc' ? 'selected' : ''}>Highest Salary (ETB)</option>
              <option value="deadline" ${sort === 'deadline' ? 'selected' : ''}>Closing Soonest</option>
            </select>
          </div>
          <div class="flex gap-2 mt-1">
            <button type="submit" class="btn btn-primary flex-1">Apply</button>
            <a href="#/jobs" class="btn btn-outline">Reset</a>
          </div>
        </form>
        <div>
          ${data.items.length ? `<div class="flex-col gap-3">${data.items.map(j => AB.jobCardHtml(j)).join('')}</div>` : AB.emptyState('briefcase', 'No matching jobs found', 'Try adjusting or clearing your search filters.')}
          ${AB.pagination(data)}
        </div>
      </div>
    </div>`);

  AB.mountCurrencySwitch();
  document.getElementById('jobs-filter-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const out = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (v) out.set(k, v);
    location.hash = '#/jobs?' + out.toString();
  };
  document.querySelectorAll('[data-pg]').forEach(btn => {
    btn.onclick = () => {
      const next = new URLSearchParams(params);
      next.set('page', btn.dataset.pg);
      location.hash = '#/jobs?' + next.toString();
    };
  });
};

// ================= JOB DETAIL =================
AB.pages.jobDetail = async function (id) {
  const j = await AB.api.get('/jobs/' + id);
  const user = AB.state.user;
  const sal = (j.salary_min_etb || j.salary_max_etb)
    ? `${AB.formatMoney(j.salary_min_etb)} – ${AB.formatMoney(j.salary_max_etb)} / month`
    : 'Negotiable (ETB)';

  document.getElementById('app').innerHTML = AB.renderPublicLayout('jobs', `
    <div class="container section">
      <a href="#/jobs" class="text-sm muted">← Back to Job Vacancies</a>
      <div class="grid grid-asym gap-6 mt-3 items-start">
        <div class="card flex-col gap-4">
          <div class="flex items-start justify-between flex-wrap gap-2">
            <div class="flex gap-2 flex-wrap">
              ${AB.statusBadge(j.status)}
              <span class="badge badge-violet">${AB.esc(AB.humanize(j.organization_type))}</span>
              <span class="badge badge-teal">${AB.esc(AB.humanize(j.employment_type))}</span>
              <span class="badge badge-slate">${AB.esc(AB.humanize(j.work_mode))}</span>
            </div>
            <span class="mono text-xs muted">${AB.esc(j.reference_code)}</span>
          </div>
          <div>
            <h1 style="font-size:28px;">${AB.esc(j.title)}</h1>
            <p class="fw-600 mt-1" style="color:var(--teal);">${AB.esc(j.organization_display)} ${j.org_verification_status === 'VERIFIED' ? '✓ Verified Institution' : ''}</p>
          </div>
          <div><h4>Role Overview</h4><p class="text-sm mt-2" style="color:var(--text-secondary);white-space:pre-wrap;line-height:1.7;">${AB.esc(j.description)}</p></div>
          ${j.responsibilities ? `<div><h4>Key Responsibilities</h4><p class="text-sm mt-2" style="color:var(--text-secondary);white-space:pre-wrap;line-height:1.7;">${AB.esc(j.responsibilities)}</p></div>` : ''}
          ${j.requirements ? `<div><h4>Qualifications &amp; Requirements</h4><p class="text-sm mt-2" style="color:var(--text-secondary);white-space:pre-wrap;line-height:1.7;">${AB.esc(j.requirements)}</p></div>` : ''}
          ${j.benefits ? `<div><h4>Compensation &amp; Benefits</h4><p class="text-sm mt-2" style="color:var(--text-secondary);white-space:pre-wrap;line-height:1.7;">${AB.esc(j.benefits)}</p></div>` : ''}
          ${j.skills_required ? `<div><h4>Skills</h4><div class="flex gap-2 flex-wrap mt-2">${j.skills_required.split(',').map(s => `<span class="badge badge-slate">${AB.esc(s.trim())}</span>`).join('')}</div></div>` : ''}
        </div>
        <aside class="flex-col gap-4">
          <div class="card flex-col gap-3">
            <h4>Position Summary</h4>
            <div class="text-sm"><span class="muted">Monthly Salary:</span><div class="fw-700 num mt-1" style="font-size:16px;color:var(--teal);">${AB.esc(sal)}</div></div>
            <div class="text-sm flex justify-between"><span class="muted">Location</span><span class="fw-600">${AB.esc(j.city)}, ${AB.esc(j.region)}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Experience</span><span class="fw-600">${AB.esc(AB.humanize(j.experience_level))}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Vacancies</span><span class="fw-600">${j.vacancies}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Applications</span><span class="fw-600">${j.applications_count || 0}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Deadline</span><span class="fw-600">${AB.formatDate(j.deadline)}</span></div>
            <div class="flex-col gap-2 mt-2">
              ${j.has_applied
                ? `<div class="callout green">${AB.icon('check')} You have already applied to this position.</div>`
                : (user && user.role === 'JOB_SEEKER'
                    ? `<button class="btn btn-primary w-full" id="btn-apply-job">Apply Now</button>`
                    : (!user ? `<a href="#/login" class="btn btn-primary w-full">Sign In to Apply</a>` : `<div class="callout">Switch to a Job Seeker account to apply directly.</div>`))}
              ${user ? `<button class="btn btn-outline w-full" id="btn-save-job">${AB.icon('bookmark')} ${j.is_saved ? 'Saved' : 'Save Vacancy'}</button>` : ''}
            </div>
          </div>
        </aside>
      </div>
    </div>`);

  AB.mountCurrencySwitch();
  const saveBtn = document.getElementById('btn-save-job');
  if (saveBtn) saveBtn.onclick = async () => {
    const r = await AB.api.post(`/jobs/${id}/save`);
    saveBtn.innerHTML = `${AB.icon('bookmark')} ${r.saved ? 'Saved' : 'Save Vacancy'}`;
    AB.toast(r.saved ? 'Job saved to bookmarks.' : 'Removed from bookmarks.');
  };

  const applyBtn = document.getElementById('btn-apply-job');
  if (applyBtn) applyBtn.onclick = () => {
    AB.openModal({
      title: `Apply — ${j.title}`,
      bodyHtml: `
        <form id="apply-form" class="flex-col gap-3">
          <div class="field"><label>Cover Letter *</label><textarea class="textarea" name="coverLetter" required placeholder="Highlight your relevant experience and why you are a strong fit..."></textarea></div>
          <div class="field"><label>Expected Monthly Salary (ETB)</label><input type="number" class="input" name="expectedSalaryEtb" min="0" step="500" placeholder="e.g. 65000" /></div>
          <div class="field"><label>Attach Resume / CV (PDF, DOC, DOCX — max 10 MB)</label><input type="file" class="input" name="resume" accept=".pdf,.doc,.docx" /></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="submit-apply">Submit Application</button>`,
      onMount: () => {
        document.getElementById('submit-apply').onclick = async () => {
          const form = document.getElementById('apply-form');
          if (!form.reportValidity()) return;
          const btn = document.getElementById('submit-apply');
          btn.disabled = true; btn.textContent = 'Submitting...';
          try {
            let resumeFileId = null;
            const fileInput = form.querySelector('input[name="resume"]');
            if (fileInput.files.length) {
              const up = await AB.api.upload(fileInput.files[0], 'RESUME', 'JOB', j.id);
              resumeFileId = up.id;
            }
            await AB.api.post('/applications', {
              jobId: Number(j.id),
              coverLetter: form.coverLetter.value.trim(),
              expectedSalaryEtb: form.expectedSalaryEtb.value ? Number(form.expectedSalaryEtb.value) : null,
              resumeFileId
            });
            AB.closeModal();
            AB.toast('Application submitted successfully!');
            AB.pages.jobDetail(id);
          } catch (err) {
            AB.toast(err.message, 'error');
            btn.disabled = false; btn.textContent = 'Submit Application';
          }
        };
      }
    });
  };
};

// ================= TENDERS DIRECTORY =================
AB.pages.tendersList = async function (params) {
  const cats = await AB.api.get('/public/categories');
  const q = params.get('q') || '';
  const region = params.get('region') || '';
  const categoryId = params.get('categoryId') || '';
  const procurementType = params.get('procurementType') || '';
  const status = params.get('status') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);

  const qs = new URLSearchParams({ page: String(page), size: '10', sort });
  if (q) qs.set('q', q);
  if (region) qs.set('region', region);
  if (categoryId) qs.set('categoryId', categoryId);
  if (procurementType) qs.set('procurementType', procurementType);
  if (status) qs.set('status', status);

  const data = await AB.api.get('/tenders?' + qs.toString());

  document.getElementById('app').innerHTML = AB.renderPublicLayout('tenders', `
    <div class="container section">
      <div class="page-header">
        <div><h1>Electronic Tenders (E-Bidding)</h1><p>${data.total} published procurement notices with AES-256-GCM sealed bidding.</p></div>
        <a href="#/jobs" class="btn btn-outline btn-sm">Switch to Jobs →</a>
      </div>
      <div class="grid grid-filter gap-6 items-start">
        <form class="card flex-col gap-3" id="tenders-filter-form">
          <h4>Filter Tenders</h4>
          <div class="field"><label>Keyword / Reference</label><input class="input" name="q" value="${AB.esc(q)}" placeholder="TND-2026-, title, entity..." /></div>
          <div class="field"><label>Stage / Status</label>
            <select class="select" name="status">
              <option value="">All Public Stages</option>
              ${['PUBLISHED','CLOSED','UNDER_EVALUATION','EVALUATED','AWARDED'].map(s => `<option value="${s}" ${s === status ? 'selected' : ''}>${AB.humanize(s)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Category</label>
            <select class="select" name="categoryId">
              <option value="">All Categories</option>
              ${cats.tenderCategories.map(c => `<option value="${c.id}" ${String(c.id) === categoryId ? 'selected' : ''}>${AB.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Procurement Type</label>
            <select class="select" name="procurementType">
              <option value="">All Types</option>
              ${['GOODS','WORKS','SERVICES','CONSULTING'].map(v => `<option value="${v}" ${v === procurementType ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Region</label><select class="select" name="region">${AB.regionOptions(region)}</select></div>
          <div class="field"><label>Sort By</label>
            <select class="select" name="sort">
              <option value="newest" ${sort === 'newest' ? 'selected' : ''}>Newest</option>
              <option value="deadline" ${sort === 'deadline' ? 'selected' : ''}>Closing Soonest</option>
              <option value="budget_desc" ${sort === 'budget_desc' ? 'selected' : ''}>Highest Budget (ETB)</option>
              <option value="budget_asc" ${sort === 'budget_asc' ? 'selected' : ''}>Lowest Budget (ETB)</option>
            </select>
          </div>
          <div class="flex gap-2 mt-1">
            <button type="submit" class="btn btn-primary flex-1">Apply</button>
            <a href="#/tenders" class="btn btn-outline">Reset</a>
          </div>
        </form>
        <div>
          ${data.items.length ? `<div class="flex-col gap-3">${data.items.map(t => AB.tenderCardHtml(t)).join('')}</div>` : AB.emptyState('gavel', 'No matching tenders', 'Try broadening your search filters.')}
          ${AB.pagination(data)}
        </div>
      </div>
    </div>`);

  AB.mountCurrencySwitch();
  document.getElementById('tenders-filter-form').onsubmit = (e) => {
    e.preventDefault();
    const out = new URLSearchParams();
    for (const [k, v] of new FormData(e.target).entries()) if (v) out.set(k, v);
    location.hash = '#/tenders?' + out.toString();
  };
  document.querySelectorAll('[data-pg]').forEach(btn => {
    btn.onclick = () => {
      const next = new URLSearchParams(params);
      next.set('page', btn.dataset.pg);
      location.hash = '#/tenders?' + next.toString();
    };
  });
};

// ================= TENDER DETAIL + SEALED BIDDING =================
AB.pages.tenderDetail = async function (id) {
  const t = await AB.api.get('/tenders/' + id);
  const user = AB.state.user;
  const stageSteps = [
    { key: 'PUBLISHED', label: 'Published' },
    { key: 'CLOSED', label: 'Closed' },
    { key: 'UNDER_EVALUATION', label: 'Opened' },
    { key: 'EVALUATED', label: 'Evaluated' },
    { key: 'AWARDED', label: 'Awarded' }
  ];
  const isOpenForBid = t.status === 'PUBLISHED' && t.is_sealed && (AB.daysUntil(t.submission_deadline) >= 0);

  document.getElementById('app').innerHTML = AB.renderPublicLayout('tenders', `
    <div class="container section">
      <a href="#/tenders" class="text-sm muted">← Back to Electronic Tenders</a>
      <div class="card mt-3 mb-4">${AB.stepper(stageSteps, t.status)}</div>
      <div class="grid grid-asym gap-6 items-start">
        <div class="flex-col gap-4">
          <div class="card flex-col gap-4">
            <div class="flex justify-between flex-wrap gap-2">
              <div class="flex gap-2 flex-wrap">
                ${AB.statusBadge(t.status)}
                <span class="badge badge-violet">${AB.esc(AB.humanize(t.entity_type))}</span>
                <span class="badge badge-slate">${AB.esc(AB.humanize(t.procurement_type))}</span>
                <span class="badge badge-slate">${AB.esc(AB.humanize(t.procurement_method))}</span>
              </div>
              <span class="mono text-xs muted">${AB.esc(t.reference_code)}</span>
            </div>
            <div>
              <h1 style="font-size:26px;">${AB.esc(t.title)}</h1>
              <p class="fw-600 mt-1" style="color:var(--teal);">${AB.esc(t.entity_display)} · ${AB.esc(t.region)}</p>
            </div>
            <div><h4>Description</h4><p class="text-sm mt-1" style="color:var(--text-secondary);line-height:1.7;white-space:pre-wrap;">${AB.esc(t.description)}</p></div>
            ${t.scope_of_work ? `<div><h4>Scope of Work</h4><p class="text-sm mt-1" style="color:var(--text-secondary);line-height:1.7;white-space:pre-wrap;">${AB.esc(t.scope_of_work)}</p></div>` : ''}
            ${t.eligibility_requirements ? `<div><h4>Eligibility Requirements</h4><p class="text-sm mt-1" style="color:var(--text-secondary);line-height:1.7;white-space:pre-wrap;">${AB.esc(t.eligibility_requirements)}</p></div>` : ''}
            ${t.amendment_notes ? `<div class="callout amber"><div><strong>Amendment Notice:</strong> ${AB.esc(t.amendment_notes)}</div></div>` : ''}
          </div>

          ${t.publicAward ? `
            <div class="card" style="border-color:var(--teal-border);background:var(--teal-bg);">
              <div class="flex justify-between items-start flex-wrap gap-2">
                <div>
                  <span class="badge badge-green">Official Public Award Notice</span>
                  <h3 class="mt-2">Awarded to ${AB.esc(t.publicAward.winner_name)}</h3>
                  <p class="text-sm muted mt-1">${AB.esc(t.publicAward.justification)}</p>
                </div>
                <div style="text-align:right;">
                  <span class="text-xs muted">Awarded Value</span>
                  <div class="fw-700 num" style="font-size:20px;color:var(--teal);">${AB.formatMoney(t.publicAward.awarded_amount_etb)}</div>
                  <span class="mono text-xs muted">${AB.esc(t.publicAward.award_reference)}</span>
                </div>
              </div>
              <div class="mt-3"><span class="text-xs muted">SHA-256 Award Hash:</span> <span class="hash-chip">${AB.esc(t.publicAward.award_hash)}</span></div>
            </div>` : ''}

          <div class="card">
            <h3 class="mb-3">Evaluation Criteria &amp; Weighting</h3>
            <div class="flex gap-3 mb-3 flex-wrap">
              <span class="badge badge-teal">Technical Weight: ${t.technical_weight}%</span>
              <span class="badge badge-blue">Financial Weight: ${t.financial_weight}%</span>
              <span class="badge badge-amber">Min Technical Pass: ${t.min_technical_score}%</span>
              ${t.blind_evaluation ? `<span class="badge badge-violet">Blind Evaluation Enabled</span>` : ''}
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Type</th><th>Criterion</th><th>Max Score</th></tr></thead>
                <tbody>
                  ${(t.criteria || []).map(c => `<tr><td><span class="badge badge-slate">${AB.esc(c.criterion_type)}</span></td><td><div class="fw-600">${AB.esc(c.title)}</div><div class="text-xs muted">${AB.esc(c.description || '')}</div></td><td class="mono fw-600">${c.max_score}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3>Clarifications Q&amp;A (${(t.clarifications || []).length})</h3></div>
            <div class="flex-col gap-3">
              ${(t.clarifications || []).map(c => `
                <div style="padding:12px;background:var(--bg);border-radius:var(--radius);border:1px solid var(--border);">
                  <div class="text-xs muted mb-1"><strong>${AB.esc(c.asked_by_label)}</strong> · ${AB.formatDateTime(c.created_at)}</div>
                  <div class="fw-600 text-sm">Q: ${AB.esc(c.question)}</div>
                  ${c.answer ? `<div class="text-sm mt-2" style="color:var(--teal);"><strong>Official Answer:</strong> ${AB.esc(c.answer)}</div>` : `<div class="text-xs muted mt-1">Awaiting entity response...</div>`}
                </div>`).join('') || `<p class="text-sm muted">No clarification questions yet.</p>`}
              ${user && isOpenForBid ? `
                <form id="qa-form" class="flex gap-2 mt-2">
                  <input class="input flex-1" name="question" required minlength="8" placeholder="Ask a public clarification question..." />
                  <button class="btn btn-outline" type="submit">Ask</button>
                </form>` : ''}
            </div>
          </div>
        </div>

        <aside class="flex-col gap-4">
          <div class="vault-box">
            <div class="flex items-center gap-2 mb-2">${t.is_sealed ? AB.icon('lock') : AB.icon('unlock')}<strong>${t.is_sealed ? 'Electronic Vault: SEALED' : 'Electronic Vault: OPENED'}</strong></div>
            <p class="text-xs" style="color:#cbd5e1;line-height:1.55;">
              ${t.is_sealed
                ? 'All submitted bid amounts and technical proposals are encrypted with AES-256-GCM using a per-tender derived key. No party can inspect prices until formal unsealing after deadline.'
                : `Formally unsealed on ${AB.formatDateTime(t.unsealed_at)}. ${t.openingRecord ? `${t.openingRecord.verified_bids}/${t.openingRecord.total_bids} bids passed SHA-256 integrity verification.` : ''}`}
            </p>
            ${t.openingRecord ? `<div class="mt-2"><div class="text-xs" style="color:#94a3b8;">Opening Ceremony Hash:</div><span class="hash-chip mt-1">${AB.esc(t.openingRecord.opening_hash.slice(0, 36))}…</span></div>` : ''}
          </div>

          <div class="card flex-col gap-3">
            <h4>Tender Financial Summary</h4>
            <div><span class="text-xs muted">Estimated Budget</span><div class="fw-700 num" style="font-size:20px;">${AB.formatMoney(t.estimated_budget_etb)}</div></div>
            <div class="text-sm flex justify-between"><span class="muted">Bid Security</span><span class="fw-600 num">${AB.formatMoney(t.bid_security_etb)}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Document Fee</span><span class="fw-600 num">${AB.formatMoney(t.document_fee_etb)}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Sealed Bids</span><span class="fw-600">${t.bids_count || 0}</span></div>
            <div class="text-sm flex justify-between"><span class="muted">Submission Deadline</span><span class="fw-600">${AB.formatDateTime(t.submission_deadline)}</span></div>
            ${t.document_file_id ? `<a class="btn btn-outline w-full btn-sm" href="${AB.api.downloadUrl(t.document_file_id)}" target="_blank">${AB.icon('download')} Download Tender Doc</a>` : ''}
            ${t.myBid ? `<div class="callout teal"><div><strong>Bid Deposited</strong><div class="mono text-xs mt-1">${AB.esc(t.myBid.receipt_code)} (Rev ${t.myBid.revision_number})</div></div></div>` : ''}
            ${isOpenForBid
              ? (user && (user.role === 'SUPPLIER' || user.role === 'ADMIN')
                  ? `<button class="btn btn-amber w-full" id="btn-submit-bid">${AB.icon('lock')} ${t.myBid ? 'Revise Sealed Bid' : 'Submit Sealed Bid'}</button>`
                  : (!user ? `<a href="#/login" class="btn btn-amber w-full">Sign In as Supplier to Bid</a>` : `<div class="callout">Only Supplier / Contractor accounts may submit bids.</div>`))
              : ''}
            ${user && (user.role === 'PROCUREMENT_ENTITY' || user.role === 'ADMIN' || user.role === 'EVALUATOR')
              ? `<a href="#/procurement/tenders/${t.id}" class="btn btn-primary w-full">${AB.icon('gavel')} Open Evaluation Console</a>` : ''}
            ${user ? `<button class="btn btn-outline w-full" id="btn-save-tender">${AB.icon('bookmark')} ${t.is_saved ? 'Saved' : 'Save Tender'}</button>` : ''}
          </div>
        </aside>
      </div>
    </div>`);

  AB.mountCurrencySwitch();

  const saveBtn = document.getElementById('btn-save-tender');
  if (saveBtn) saveBtn.onclick = async () => {
    const r = await AB.api.post(`/tenders/${id}/save`);
    saveBtn.innerHTML = `${AB.icon('bookmark')} ${r.saved ? 'Saved' : 'Save Tender'}`;
    AB.toast(r.saved ? 'Tender bookmarked.' : 'Removed bookmark.');
  };

  const qaForm = document.getElementById('qa-form');
  if (qaForm) qaForm.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await AB.api.post(`/tenders/${id}/clarifications`, { question: qaForm.question.value.trim() });
      AB.toast('Clarification question submitted.');
      AB.pages.tenderDetail(id);
    } catch (err) { AB.toast(err.message, 'error'); }
  };

  const bidBtn = document.getElementById('btn-submit-bid');
  if (bidBtn) bidBtn.onclick = () => {
    AB.openModal({
      title: `Submit Encrypted Sealed Bid — ${t.reference_code}`,
      size: 'lg',
      bodyHtml: `
        <div class="callout teal mb-3">${AB.icon('lock')}<div>Your financial price &amp; technical proposal are encrypted server-side with <strong>AES-256-GCM</strong> and locked with a <strong>SHA-256 commitment receipt</strong> until formal opening.</div></div>
        <form id="bid-form" class="form-grid">
          <div class="field"><label>Total Bid Amount (ETB) *</label><input type="number" class="input num" name="financialAmountEtb" required min="1" step="0.01" placeholder="e.g. 16500000" /></div>
          <div class="field"><label>Bid Security Reference (CPO / Bank Guarantee)</label><input class="input" name="bidSecurityRef" placeholder="e.g. CPO-CBE-2026-4410" /></div>
          <div class="field"><label>Delivery / Execution Timeline (Days) *</label><input type="number" class="input" name="deliveryTimelineDays" required min="1" value="90" /></div>
          <div class="field"><label>Bid Validity Period (Days) *</label><input type="number" class="input" name="validityDays" required min="15" value="90" /></div>
          <div class="field full"><label>Technical Proposal Summary &amp; Methodology *</label><textarea class="textarea" name="technicalProposal" required style="min-height:130px;" placeholder="Describe technical compliance, equipment/workforce plan, warranty, and prior experience..."></textarea></div>
          <div class="field full"><label>Sealed Proposal Document (PDF/ZIP, max 10 MB — access locked until unsealing)</label><input type="file" class="input" name="attachment" accept=".pdf,.doc,.docx,.xlsx,.zip" /></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-amber" id="confirm-bid-submit">${AB.icon('lock')} Encrypt &amp; Deposit Bid</button>`,
      onMount: () => {
        document.getElementById('confirm-bid-submit').onclick = async () => {
          const form = document.getElementById('bid-form');
          if (!form.reportValidity()) return;
          const btn = document.getElementById('confirm-bid-submit');
          btn.disabled = true; btn.textContent = 'Encrypting & Sealing...';
          try {
            let attachmentFileId = null;
            const fi = form.querySelector('input[name="attachment"]');
            if (fi.files.length) {
              const up = await AB.api.upload(fi.files[0], 'BID_PROPOSAL', 'TENDER', t.id);
              attachmentFileId = up.id;
            }
            const receipt = await AB.api.post('/bids', {
              tenderId: Number(t.id),
              financialAmountEtb: Number(form.financialAmountEtb.value),
              bidSecurityRef: form.bidSecurityRef.value.trim(),
              deliveryTimelineDays: Number(form.deliveryTimelineDays.value),
              validityDays: Number(form.validityDays.value),
              technicalProposal: form.technicalProposal.value.trim(),
              attachmentFileId
            });
            AB.openModal({
              title: 'Sealed Bid Cryptographic Receipt',
              size: 'sm',
              bodyHtml: `
                <div class="callout green mb-3">${AB.icon('check')} <div><strong>Bid locked in electronic vault!</strong></div></div>
                <div class="flex-col gap-2 text-sm">
                  <div class="flex justify-between"><span class="muted">Receipt Code</span><span class="mono fw-700">${AB.esc(receipt.receiptCode)}</span></div>
                  <div class="flex justify-between"><span class="muted">Cipher</span><span class="badge badge-teal">${AB.esc(receipt.cipherAlgorithm)}</span></div>
                  <div class="flex justify-between"><span class="muted">Revision</span><span class="fw-600">#${receipt.revisionNumber}</span></div>
                  <div class="mt-2"><span class="muted text-xs">SHA-256 Commitment Hash (save for audit proof):</span><div class="hash-chip mt-1 w-full">${AB.esc(receipt.bidHashSha256)}</div></div>
                </div>`,
              footerHtml: `<button class="btn btn-primary" onclick="AB.closeModal();AB.pages.tenderDetail(${t.id});">Done</button>`
            });
          } catch (err) {
            AB.toast(err.message, 'error');
            btn.disabled = false; btn.innerHTML = `${AB.icon('lock')} Encrypt &amp; Deposit Bid`;
          }
        };
      }
    });
  };
};

// ================= LOGIN PAGE =================
AB.DEMO_ACCOUNTS = [
  { label: 'Administrator', sub: 'Users, Verifications & Audit Chain', email: 'admin@addisbridge.et' },
  { label: 'Job Seeker', sub: 'Abebe Kebede · Offer & Contract', email: 'abebe.kebede@gmail.com' },
  { label: 'Employer (Private)', sub: 'EthioSoft Technologies PLC', email: 'hr@ethiosoft.et' },
  { label: 'Recruitment Agency', sub: 'Abyssinia Executive Search PLC', email: 'talent@abyssiniatalent.et' },
  { label: 'Procurement Entity', sub: 'Addis Ababa Roads Office', email: 'procurement@aacra.gov.et' },
  { label: 'Evaluation Committee', sub: 'Eng. Yonas Mekonnen (COI + Score)', email: 'evaluator1@aacra.gov.et' },
  { label: 'Supplier / IT', sub: 'Blue Nile IT Solutions PLC', email: 'bids@blue-nile-tech.et' },
  { label: 'Contractor / Civil', sub: 'Sheba Construction PLC', email: 'tenders@sheba-build.et' }
];

AB.pages.login = async function () {
  document.getElementById('app').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-side">
        <a href="#/" class="brand" style="color:#fff;">
          <span class="brand-mark" style="background:rgba(255,255,255,0.12);"><svg width="20" height="20" viewBox="0 0 64 64" fill="none"><path d="M10 46L26 18L37 36L44 24L54 46H10Z" fill="#2dd4bf"/><circle cx="46" cy="16" r="6" fill="#f59e0b"/></svg></span>
          <span>AddisBridge<span class="brand-sub" style="color:#5eead4;">Ethiopia · ETB</span></span>
        </a>
        <div>
          <h1 style="color:#fff;font-size:34px;line-height:1.18;">Secure Recruitment, Employment &amp; Sealed E-Bidding.</h1>
          <p style="color:#cbd5e1;margin-top:14px;line-height:1.6;">Sign in to manage vacancies, digital employment contracts, ETB payroll, sealed electronic bids, evaluation committees, and tamper-evident audit logs.</p>
          <div class="flex-col gap-2 mt-6 text-sm" style="color:#99f6e4;">
            <div>✓ BCrypt hashed credentials &amp; server-revocable JWT sessions</div>
            <div>✓ AES-256-GCM encrypted sealed bid vault</div>
            <div>✓ Live SHA-256 hash-chained audit verification</div>
          </div>
        </div>
        <div class="text-xs" style="color:#94a3b8;">© 2026 AddisBridge Platform · Free Open-Source Database (H2 / PostgreSQL)</div>
      </div>
      <div class="auth-main">
        <div class="auth-card">
          <div class="card" style="padding:28px;">
            <a href="#/" class="text-xs muted">← Back to Portal</a>
            <h2 class="mt-2" style="font-size:24px;">Sign in to AddisBridge</h2>
            <p class="text-sm muted mt-1">Enter your credentials or select a pre-seeded demo stakeholder below.</p>
            <form id="login-form" class="flex-col gap-3 mt-4">
              <div class="field"><label for="login-email">Email Address</label><input id="login-email" type="email" autocomplete="username" class="input" name="email" required placeholder="you@organization.et" /></div>
              <div class="field"><label for="login-pw">Password</label><input id="login-pw" type="password" autocomplete="current-password" class="input" name="password" required placeholder="••••••••" /></div>
              <button type="submit" class="btn btn-primary btn-lg w-full mt-1" id="login-submit">Sign In</button>
            </form>
            <p class="text-sm muted mt-3" style="text-align:center;">New to AddisBridge? <a href="#/register" class="fw-600">Create an account</a></p>
            <div style="border-top:1px solid var(--border);margin-top:20px;padding-top:14px;">
              <div class="flex justify-between items-center">
                <span class="text-xs fw-700 muted" style="text-transform:uppercase;letter-spacing:0.05em;">Quick Demo Sign-In</span>
                <span class="mono text-xs muted">PW: Password123!</span>
              </div>
              <div class="demo-grid">
                ${AB.DEMO_ACCOUNTS.map(d => `<button type="button" class="demo-btn" data-demo-email="${AB.esc(d.email)}"><strong>${AB.esc(d.label)}</strong><span>${AB.esc(d.sub)}</span></button>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const doLogin = async (email, password) => {
    const btn = document.getElementById('login-submit');
    btn.disabled = true; btn.textContent = 'Signing in...';
    try {
      const res = await AB.api.post('/auth/login', { email, password });
      AB.api.setToken(res.token);
      AB.state.user = res.user;
      AB.toast(`Welcome back, ${res.user.full_name}!`);
      location.hash = '#/dashboard';
    } catch (err) {
      AB.toast(err.message, 'error');
      btn.disabled = false; btn.textContent = 'Sign In';
    }
  };

  document.getElementById('login-form').onsubmit = (e) => {
    e.preventDefault();
    doLogin(e.target.email.value.trim(), e.target.password.value);
  };
  document.querySelectorAll('[data-demo-email]').forEach(btn => {
    btn.onclick = () => {
      const email = btn.dataset.demoEmail;
      document.querySelector('input[name="email"]').value = email;
      document.querySelector('input[name="password"]').value = 'Password123!';
      doLogin(email, 'Password123!');
    };
  });
};

// ================= REGISTER PAGE =================
AB.pages.register = async function () {
  document.getElementById('app').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-side">
        <a href="#/" class="brand" style="color:#fff;">
          <span class="brand-mark" style="background:rgba(255,255,255,0.12);"><svg width="20" height="20" viewBox="0 0 64 64" fill="none"><path d="M10 46L26 18L37 36L44 24L54 46H10Z" fill="#2dd4bf"/><circle cx="46" cy="16" r="6" fill="#f59e0b"/></svg></span>
          <span>AddisBridge<span class="brand-sub" style="color:#5eead4;">Ethiopia · ETB</span></span>
        </a>
        <div>
          <h1 style="color:#fff;font-size:32px;line-height:1.2;">Join Ethiopia's Unified Employment &amp; E-Bidding Ecosystem.</h1>
          <p style="color:#cbd5e1;margin-top:14px;line-height:1.6;">Job seekers are activated immediately. Institutional accounts (employers, agencies, procurement entities, suppliers &amp; contractors) receive administrator verification badges.</p>
        </div>
        <div class="text-xs" style="color:#94a3b8;">Protected by BCrypt password hashing &amp; Zod/Jakarta validation.</div>
      </div>
      <div class="auth-main">
        <div class="auth-card" style="max-width:540px;">
          <div class="card" style="padding:26px;">
            <a href="#/" class="text-xs muted">← Back to Portal</a>
            <h2 class="mt-2" style="font-size:23px;">Create Stakeholder Account</h2>
            <form id="reg-form" class="form-grid mt-4">
              <div class="field full">
                <label>Account Role *</label>
                <select class="select" name="role" id="reg-role">
                  <option value="JOB_SEEKER">Job Seeker (Individual)</option>
                  <option value="EMPLOYER">Employer (Private / Government / NGO)</option>
                  <option value="RECRUITMENT_AGENCY">Recruitment Agency</option>
                  <option value="PROCUREMENT_ENTITY">Procurement Entity</option>
                  <option value="SUPPLIER">Supplier / Contractor / Consultant</option>
                </select>
              </div>
              <div class="field"><label>Full Name *</label><input class="input" name="fullName" required placeholder="Abebe Kebede" /></div>
              <div class="field"><label>Phone Number</label><input class="input" name="phone" placeholder="+251-91-..." /></div>
              <div class="field full"><label>Email Address *</label><input type="email" class="input" name="email" required placeholder="name@domain.et" /></div>
              <div class="field full"><label>Password (min 8 chars) *</label><input type="password" class="input" name="password" required minlength="8" placeholder="Create strong password" /></div>

              <div class="field full org-only hidden"><label>Organization Name *</label><input class="input" name="organizationName" placeholder="e.g. Nile Tech Solutions PLC" /></div>
              <div class="field org-only hidden"><label>Organization Type</label>
                <select class="select" name="organizationType" id="reg-orgtype">
                  <option value="PRIVATE">Private Organization</option>
                  <option value="GOVERNMENT">Government Institution</option>
                  <option value="SOE">State-Owned Enterprise</option>
                  <option value="NGO">NGO / Development Partner</option>
                  <option value="SUPPLIER">Supplier</option>
                  <option value="CONTRACTOR">Contractor</option>
                  <option value="CONSULTANT">Consultant</option>
                </select>
              </div>
              <div class="field org-only hidden"><label>TIN Number</label><input class="input" name="tinNumber" placeholder="10-digit TIN" /></div>
              <div class="field org-only hidden"><label>Trade License No.</label><input class="input" name="tradeLicenseNo" placeholder="AA/BOL/..." /></div>
              <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}">${AB.esc(r)}</option>`).join('')}</select></div>
              <div class="field seeker-only"><label>Key Skills (comma-separated)</label><input class="input" name="skills" placeholder="Java, Accounting, AutoCAD" /></div>
              <div class="field full">
                <button type="submit" class="btn btn-primary btn-lg w-full" id="reg-submit">Create Account</button>
              </div>
            </form>
            <p class="text-sm muted mt-3" style="text-align:center;">Already registered? <a href="#/login" class="fw-600">Sign in</a></p>
          </div>
        </div>
      </div>
    </div>`;

  const roleSel = document.getElementById('reg-role');
  const syncFields = () => {
    const isOrg = roleSel.value !== 'JOB_SEEKER';
    document.querySelectorAll('.org-only').forEach(el => el.classList.toggle('hidden', !isOrg));
    document.querySelectorAll('.seeker-only').forEach(el => el.classList.toggle('hidden', isOrg));
    document.querySelector('input[name="organizationName"]').required = isOrg;
  };
  roleSel.onchange = syncFields; syncFields();

  document.getElementById('reg-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = document.getElementById('reg-submit');
    btn.disabled = true; btn.textContent = 'Creating account...';
    try {
      const payload = {
        role: f.role.value,
        fullName: f.fullName.value.trim(),
        phone: f.phone.value.trim(),
        email: f.email.value.trim(),
        password: f.password.value,
        region: f.region.value,
        skills: f.skills.value.trim(),
        organizationName: f.organizationName.value.trim(),
        organizationType: f.organizationType.value,
        tinNumber: f.tinNumber.value.trim(),
        tradeLicenseNo: f.tradeLicenseNo.value.trim()
      };
      const res = await AB.api.post('/auth/register', payload);
      AB.api.setToken(res.token);
      AB.state.user = res.user;
      AB.toast('Account created successfully!');
      location.hash = '#/dashboard';
    } catch (err) {
      AB.toast(err.message, 'error');
      btn.disabled = false; btn.textContent = 'Create Account';
    }
  };
};
