/* Mereb — Features #51–#80 (HR & Career Kit + Procurement & E-Bidding Kit) */
const DS = {
  // =========================================================================
  // HR & CAREER KIT (Features #51–#65)
  // =========================================================================
  async viewHrKit(box) {
    const apps = await AB.api('/applications').catch(() => []);
    const total = apps.length;
    const shortl = apps.filter(a => ['SHORTLISTED','INTERVIEW','HIRED'].includes(a.status)).length;
    const interv = apps.filter(a => ['INTERVIEW','HIRED'].includes(a.status)).length;
    const hired = apps.filter(a => a.status === 'HIRED').length;
    const pct = (n) => total ? Math.round(n / total * 100) : 0;

    const certs = DF.load('certs', [{ id: 1, title: 'Project Management Fundamentals', org: 'Coursera', year: '2026', status: 'Completed' }]);
    const onb = DF.load('onboard', [
      { id: 1, text: 'Signed employment contract uploaded', done: true },
      { id: 2, text: 'Work email & platform account created', done: false },
      { id: 3, text: 'ID badge, laptop & tools issued', done: false },
      { id: 4, text: 'Bank account & TIN submitted to payroll', done: false },
      { id: 5, text: 'Team orientation & policy briefing', done: false },
      { id: 6, text: 'Mentor / onboarding buddy assigned', done: false }
    ]);
    const onbPct = Math.round(onb.filter(x => x.done).length / Math.max(1, onb.length) * 100);
    const clr = DF.load('clearance', [
      { id: 1, text: 'Return laptop, charger & keys', done: false },
      { id: 2, text: 'Revoke system & email access', done: false },
      { id: 3, text: 'Handover active projects & docs', done: false },
      { id: 4, text: 'Settle final payroll & leave balance', done: false },
      { id: 5, text: 'Issue experience & clearance letter', done: false }
    ]);

    box.innerHTML = `
      <div class="mb-3">
        <h5 class="fw-bold mb-0"><i class="bi bi-people-fill me-2 text-emerald"></i>HR &amp; Career Kit <span class="badge rounded-pill ms-1" style="background:var(--ab-mist);color:var(--ab-pine);font-size:11px;">15 Tools</span></h5>
        <div class="small text-muted">Offer letters, scorecards, payroll forecasting, schedules, checklists &amp; career templates.</div>
      </div>

      <div class="row g-3">
        <!-- #61 Recruitment Funnel Conversion Rates -->
        <div class="col-12"><div class="ab-card p-4">
          <h6 class="fw-bold mb-3"><i class="bi bi-funnel-fill me-2 text-emerald"></i>Live Recruitment Funnel Conversion (${total} applications)</h6>
          <div class="row g-2 text-center">
            ${[['Submitted', total, 100], ['Shortlisted', shortl, pct(shortl)], ['Interviewed', interv, pct(interv)], ['Hired', hired, pct(hired)]].map(([lbl, n, p]) => `
              <div class="col-6 col-md-3"><div class="p-3 rounded-4" style="background:var(--ab-surface);border:1px solid var(--ab-border);">
                <div class="fs-3 fw-bold" style="color:var(--ab-pine);">${n}</div>
                <div class="small fw-semibold">${lbl}</div>
                <div class="small text-emerald fw-bold">${p}%</div>
              </div></div>`).join('')}
          </div>
        </div></div>

        <!-- #51 Offer Letter Generator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-envelope-paper me-2 text-emerald"></i>Offer Letter Generator (ETB)</h6>
          <div class="row g-2 mb-2">
            <div class="col-6"><input id="ds-ol-name" class="form-control form-control-sm" value="Abebe Kebede" placeholder="Candidate name" oninput="DS.genOffer()" /></div>
            <div class="col-6"><input id="ds-ol-role" class="form-control form-control-sm" value="Software Engineer" placeholder="Job title" oninput="DS.genOffer()" /></div>
            <div class="col-4"><input id="ds-ol-sal" type="number" class="form-control form-control-sm" value="65000" oninput="DS.genOffer()" /></div>
            <div class="col-4"><input id="ds-ol-all" type="number" class="form-control form-control-sm" value="8000" oninput="DS.genOffer()" /></div>
            <div class="col-4"><input id="ds-ol-dt" type="date" class="form-control form-control-sm" value="2027-02-01" oninput="DS.genOffer()" /></div>
          </div>
          <pre id="ds-ol-out" class="p-3 rounded-3 small mb-2" style="background:var(--ab-surface);border:1px solid var(--ab-border);white-space:pre-wrap;max-height:150px;overflow:auto;"></pre>
          <div class="d-flex gap-2"><button class="btn btn-teal btn-sm" onclick="DF.copy(document.getElementById('ds-ol-out').textContent)"><i class="bi bi-copy me-1"></i>Copy</button><button class="btn btn-soft-light btn-sm" onclick="DF.downloadTxt('offer-letter',document.getElementById('ds-ol-out').textContent)"><i class="bi bi-download me-1"></i>.txt</button></div>
        </div></div>

        <!-- #52 Interview Scorecard -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-clipboard2-check me-2 text-emerald"></i>Interview Scorecard Evaluator</h6>
          ${[['tech','Technical Skills',30],['comm','Communication',20],['prob','Problem Solving',20],['team','Teamwork / Culture',15],['exp','Relevant Experience',15]].map(([k,l,w]) => `
            <div class="d-flex align-items-center justify-content-between gap-2 mb-1 small">
              <span style="min-width:140px;">${l} (${w}%)</span>
              <input id="ds-sc-${k}" type="range" class="form-range flex-grow-1" min="1" max="10" value="8" oninput="DS.calcScorecard()" />
              <strong id="ds-scv-${k}" style="min-width:20px;text-align:right;">8</strong>
            </div>`).join('')}
          <div id="ds-sc-out" class="p-3 rounded-3 mt-2 d-flex justify-content-between align-items-center" style="background:var(--ab-mist);"></div>
        </div></div>

        <!-- #53 Probation Period Tracker -->
        <div class="col-md-6 col-lg-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-hourglass-top me-2 text-emerald"></i>Probation Tracker (60 Days)</h6>
          <label class="form-label small fw-semibold">Hire Date</label>
          <input id="ds-pr-dt" type="date" class="form-control form-control-sm mb-2" value="${new Date().toISOString().slice(0,10)}" oninput="DS.calcProbation()" />
          <div id="ds-pr-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #55 Annual Payroll Budget Forecaster -->
        <div class="col-md-6 col-lg-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-piggy-bank me-2 text-emerald"></i>Annual Payroll Forecaster</h6>
          <div class="row g-2 mb-2">
            <div class="col-5"><label class="small fw-semibold">Staff</label><input id="ds-py-n" type="number" class="form-control form-control-sm" value="12" oninput="DS.calcPayroll()" /></div>
            <div class="col-7"><label class="small fw-semibold">Avg ETB/mo</label><input id="ds-py-s" type="number" class="form-control form-control-sm" value="45000" oninput="DS.calcPayroll()" /></div>
          </div>
          <div id="ds-py-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #60 Years of Service Calculator -->
        <div class="col-md-6 col-lg-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-award me-2 text-emerald"></i>Years of Service Calculator</h6>
          <label class="form-label small fw-semibold">Join Date</label>
          <input id="ds-sv-dt" type="date" class="form-control form-control-sm mb-2" value="2023-06-15" oninput="DS.calcService()" />
          <div id="ds-sv-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #54 Weekly Shift Schedule -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-calendar-week me-2 text-emerald"></i>Weekly Shift Roster</h6><button class="btn btn-soft-light btn-sm" onclick="DS.copyShift()"><i class="bi bi-copy me-1"></i>Copy</button></div>
          <div class="row g-1 small">
            ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<div class="col-6 col-sm-4"><label class="text-muted">${d}</label><select class="form-select form-select-sm ds-shift" data-day="${d}" onchange="DS.calcShift()"><option value="8" ${['Sat','Sun'].includes(d)?'':'selected'}>Day (8h)</option><option value="8">Evening (8h)</option><option value="0" ${['Sat','Sun'].includes(d)?'selected':''}>Off</option></select></div>`).join('')}
          </div>
          <div class="small mt-2 fw-bold text-emerald" id="ds-sh-total">Total: 40 hrs/week</div>
        </div></div>

        <!-- #57 Cover Letter Quick Builder -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-file-text me-2 text-emerald"></i>Cover Letter Quick Builder</h6>
          <div class="row g-2 mb-2">
            <div class="col-4"><input id="ds-cl-n" class="form-control form-control-sm" value="${AB.esc(curUser.fullName||'Applicant')}" oninput="DS.genCover()" /></div>
            <div class="col-4"><input id="ds-cl-r" class="form-control form-control-sm" value="Java Developer" oninput="DS.genCover()" /></div>
            <div class="col-4"><select id="ds-cl-t" class="form-select form-select-sm" onchange="DS.genCover()"><option>Formal</option><option>Confident</option><option>Concise</option></select></div>
          </div>
          <pre id="ds-cl-out" class="p-2 rounded-3 small mb-2" style="background:var(--ab-surface);border:1px solid var(--ab-border);white-space:pre-wrap;max-height:110px;overflow:auto;"></pre>
          <button class="btn btn-teal btn-sm" onclick="DF.copy(document.getElementById('ds-cl-out').textContent)"><i class="bi bi-copy me-1"></i>Copy Draft</button>
        </div></div>

        <!-- #58 Candidate Comparison Matrix -->
        <div class="col-lg-7"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-layout-three-columns me-2 text-emerald"></i>Candidate Comparison Matrix</h6>
          <div class="table-responsive"><table class="table table-sm small mb-0">
            <thead><tr><th>Candidate</th><th>Exp (yrs)</th><th>Expected ETB</th><th>Score /100</th></tr></thead>
            <tbody>
              <tr><td><input class="form-control form-control-sm" value="Candidate A" /></td><td><input id="ds-cc-e1" type="number" class="form-control form-control-sm" value="5" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-s1" type="number" class="form-control form-control-sm" value="72000" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-p1" type="number" class="form-control form-control-sm" value="88" oninput="DS.calcCompare()" /></td></tr>
              <tr><td><input class="form-control form-control-sm" value="Candidate B" /></td><td><input id="ds-cc-e2" type="number" class="form-control form-control-sm" value="3" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-s2" type="number" class="form-control form-control-sm" value="55000" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-p2" type="number" class="form-control form-control-sm" value="82" oninput="DS.calcCompare()" /></td></tr>
              <tr><td><input class="form-control form-control-sm" value="Candidate C" /></td><td><input id="ds-cc-e3" type="number" class="form-control form-control-sm" value="7" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-s3" type="number" class="form-control form-control-sm" value="95000" oninput="DS.calcCompare()" /></td><td><input id="ds-cc-p3" type="number" class="form-control form-control-sm" value="91" oninput="DS.calcCompare()" /></td></tr>
            </tbody>
          </table></div>
          <div id="ds-cc-out" class="small fw-semibold text-emerald mt-2"></div>
        </div></div>

        <!-- #59 ETB Salary Band Reference -->
        <div class="col-lg-5"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-bar-chart-steps me-2 text-emerald"></i>ETB Salary Band Reference</h6>
          <div class="table-responsive"><table class="table table-sm small mb-0">
            <thead><tr><th>Track</th><th>Junior</th><th>Mid</th><th>Senior</th></tr></thead>
            <tbody>
              <tr><td><strong>Software</strong></td><td>18–30K</td><td>35–60K</td><td>65–120K</td></tr>
              <tr><td><strong>Civil Eng.</strong></td><td>15–25K</td><td>28–48K</td><td>50–85K</td></tr>
              <tr><td><strong>Finance</strong></td><td>14–22K</td><td>25–42K</td><td>45–75K</td></tr>
              <tr><td><strong>Procurement</strong></td><td>15–24K</td><td>26–45K</td><td>48–80K</td></tr>
            </tbody>
          </table></div>
        </div></div>

        <!-- #56 Onboarding Checklist -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-person-check me-2 text-emerald"></i>New Hire Onboarding</h6><span class="badge rounded-pill bg-success-subtle text-success">${onbPct}%</span></div>
          <div class="progress mb-2" style="height:6px;background:var(--ab-mist);"><div class="progress-bar" style="width:${onbPct}%;background:var(--ab-emerald);"></div></div>
          <div class="d-grid gap-1 small">${onb.map(x => `<label class="d-flex gap-2 align-items-center"><input type="checkbox" class="form-check-input mt-0" ${x.done?'checked':''} onchange="DS.toggleList('onboard',${x.id},'hr-kit')" /><span class="${x.done?'text-decoration-line-through text-muted':''}">${AB.esc(x.text)}</span></label>`).join('')}</div>
        </div></div>

        <!-- #65 Exit / Clearance Checklist -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-box-arrow-left me-2 text-emerald"></i>Exit &amp; Clearance Checklist</h6>
          <div class="d-grid gap-1 small">${clr.map(x => `<label class="d-flex gap-2 align-items-center"><input type="checkbox" class="form-check-input mt-0" ${x.done?'checked':''} onchange="DS.toggleList('clearance',${x.id},'hr-kit')" /><span class="${x.done?'text-decoration-line-through text-muted':''}">${AB.esc(x.text)}</span></label>`).join('')}</div>
        </div></div>

        <!-- #62 Leave Request Generator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-calendar-minus me-2 text-emerald"></i>Leave Request Memo Draft</h6>
          <div class="row g-2 mb-2">
            <div class="col-4"><select id="ds-lv-type" class="form-select form-select-sm" onchange="DS.genLeave()"><option>Annual Leave</option><option>Sick Leave</option><option>Study Leave</option><option>Maternity Leave</option></select></div>
            <div class="col-4"><input id="ds-lv-s" type="date" class="form-control form-control-sm" value="2027-01-12" oninput="DS.genLeave()" /></div>
            <div class="col-4"><input id="ds-lv-d" type="number" class="form-control form-control-sm" value="5" min="1" oninput="DS.genLeave()" /></div>
          </div>
          <pre id="ds-lv-txt" class="p-2 rounded-3 small mb-2" style="background:var(--ab-surface);white-space:pre-wrap;"></pre>
          <button class="btn btn-teal btn-sm" onclick="DF.copy(document.getElementById('ds-lv-txt').textContent)"><i class="bi bi-copy me-1"></i>Copy Memo</button>
        </div></div>

        <!-- #63 Performance Appraisal Tool -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-star-half me-2 text-emerald"></i>Performance Appraisal Grader</h6>
          <div class="row g-2 small mb-2">
            ${[['del','Delivery'],['qual','Quality'],['init','Initiative'],['lead','Teamwork'],['att','Attendance']].map(([k,l]) => `<div class="col-4 col-sm"><label class="text-muted">${l}</label><input id="ds-ap-${k}" type="number" min="1" max="5" value="4" class="form-control form-control-sm" oninput="DS.calcAppraisal()" /></div>`).join('')}
          </div>
          <div id="ds-ap-out" class="p-3 rounded-3 small d-flex justify-content-between align-items-center" style="background:var(--ab-mist);"></div>
        </div></div>

        <!-- #64 Training & Certifications Log -->
        <div class="col-12"><div class="ab-card p-4">
          <h6 class="fw-bold mb-2"><i class="bi bi-mortarboard me-2 text-emerald"></i>Training &amp; Certification Log (${certs.length})</h6>
          <form class="row g-2 mb-3" onsubmit="DS.addCert(event)">
            <div class="col-md-5"><input id="ds-ct-t" class="form-control form-control-sm" placeholder="Certificate or course title..." required /></div>
            <div class="col-md-3"><input id="ds-ct-o" class="form-control form-control-sm" placeholder="Provider" required /></div>
            <div class="col-md-2"><input id="ds-ct-y" class="form-control form-control-sm" value="2026" /></div>
            <div class="col-md-2 d-grid"><button class="btn btn-teal btn-sm" type="submit">Add</button></div>
          </form>
          <div class="d-flex flex-wrap gap-2">${certs.map(c => `<span class="badge rounded-pill border px-3 py-2 bg-light text-dark"><strong>${AB.esc(c.title)}</strong> · ${AB.esc(c.org)} (${AB.esc(c.year)}) <button class="btn btn-link btn-sm p-0 ms-1 text-danger" onclick="DS.delCert(${c.id})">&times;</button></span>`).join('')}</div>
        </div></div>
      </div>`;

    DS.genOffer(); DS.calcScorecard(); DS.calcProbation(); DS.calcPayroll();
    DS.calcService(); DS.calcShift(); DS.genCover(); DS.calcCompare();
    DS.genLeave(); DS.calcAppraisal();
  },

  // =========================================================================
  // PROCUREMENT & E-BIDDING KIT (Features #66–#80)
  // =========================================================================
  async viewProcKit(box) {
    const tenders = await AB.api('/tenders').catch(() => []);
    const comp = DF.load('bidcomp', [
      { id: 1, text: 'Valid Trade License attached', done: true },
      { id: 2, text: 'TIN & VAT Registration Certificates', done: true },
      { id: 3, text: 'Current Tax Clearance Certificate', done: false },
      { id: 4, text: 'Bid Security (Bank Guarantee / CPO)', done: false },
      { id: 5, text: 'Technical Proposal signed & stamped', done: false },
      { id: 6, text: 'Financial Proposal sealed cleanly', done: false }
    ]);
    const compPct = Math.round(comp.filter(x => x.done).length / Math.max(1, comp.length) * 100);
    const auditChk = DF.load('audchk', [
      { id: 1, text: 'Bids kept sealed until submission deadline', done: true },
      { id: 2, text: 'Evaluation criteria published upfront', done: true },
      { id: 3, text: 'Opening minutes signed by committee', done: false },
      { id: 4, text: 'Conflict-of-interest declarations logged', done: false },
      { id: 5, text: 'Award notice & letter archived cleanly', done: false }
    ]);
    const audPct = Math.round(auditChk.filter(x => x.done).length / Math.max(1, auditChk.length) * 100);
    const ms = DF.load('milestones', [{ id: 1, name: 'Advance / Mobilization', pct: 30, date: '2027-02-15' }, { id: 2, name: 'Final Delivery & Acceptance', pct: 70, date: '2027-05-30' }]);
    const totalBudget = tenders.reduce((s, t) => s + Number(t.estimatedBudgetEtb || 0), 0);

    box.innerHTML = `
      <div class="mb-3">
        <h5 class="fw-bold mb-0"><i class="bi bi-briefcase-fill me-2 text-emerald"></i>Procurement &amp; E-Bidding Kit <span class="badge rounded-pill ms-1" style="background:var(--ab-mist);color:var(--ab-pine);font-size:11px;">15 Tools</span></h5>
        <div class="small text-muted">Compliance checklists, VAT/withholding tax, multi-bidder comparisons, PO builder &amp; tender planners.</div>
      </div>

      <div class="row g-3">
        <!-- #66 Bid Compliance Checklist -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-patch-check me-2 text-emerald"></i>Bid Compliance Checklist</h6><span class="badge rounded-pill ${compPct===100?'bg-success-subtle text-success':'bg-warning-subtle text-warning-emphasis'}">${compPct}% Ready</span></div>
          <div class="progress mb-2" style="height:6px;background:var(--ab-mist);"><div class="progress-bar" style="width:${compPct}%;background:var(--ab-emerald);"></div></div>
          <div class="d-grid gap-1 small">${comp.map(x => `<label class="d-flex gap-2 align-items-center"><input type="checkbox" class="form-check-input mt-0" ${x.done?'checked':''} onchange="DS.toggleList('bidcomp',${x.id},'proc-kit')" /><span class="${x.done?'text-decoration-line-through text-muted':''}">${AB.esc(x.text)}</span></label>`).join('')}</div>
        </div></div>

        <!-- #80 Audit Readiness Self-Check -->
        <div class="col-md-6"><div class="ab-card p-4 h-100">
          <div class="d-flex justify-content-between mb-2"><h6 class="fw-bold mb-0"><i class="bi bi-shield-check me-2 text-emerald"></i>Audit Readiness Self-Check</h6><span class="badge rounded-pill bg-success-subtle text-success">${audPct}% Compliant</span></div>
          <div class="progress mb-2" style="height:6px;background:var(--ab-mist);"><div class="progress-bar" style="width:${audPct}%;background:var(--ab-pine);"></div></div>
          <div class="d-grid gap-1 small">${auditChk.map(x => `<label class="d-flex gap-2 align-items-center"><input type="checkbox" class="form-check-input mt-0" ${x.done?'checked':''} onchange="DS.toggleList('audchk',${x.id},'proc-kit')" /><span class="${x.done?'text-decoration-line-through text-muted':''}">${AB.esc(x.text)}</span></label>`).join('')}</div>
        </div></div>

        <!-- #67 Tech vs Fin Weight Optimizer -->
        <div class="col-lg-5"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-sliders me-2 text-emerald"></i>Weight Optimizer (Tech / Fin)</h6>
          <div class="d-flex flex-wrap gap-1 mb-2">
            <button class="btn btn-soft-light btn-sm" onclick="DS.setWeight(60)">Goods 60/40</button>
            <button class="btn btn-soft-light btn-sm" onclick="DS.setWeight(65)">Works 65/35</button>
            <button class="btn btn-soft-light btn-sm" onclick="DS.setWeight(70)">IT 70/30</button>
            <button class="btn btn-soft-light btn-sm" onclick="DS.setWeight(80)">Consult 80/20</button>
          </div>
          <input id="ds-wt-sl" type="range" class="form-range" min="20" max="90" value="70" oninput="DS.setWeight(this.value)" />
          <div id="ds-wt-out" class="small fw-bold d-flex justify-content-between p-2 rounded-3" style="background:var(--ab-mist);"></div>
        </div></div>

        <!-- #69 VAT & Withholding Tax Calculator -->
        <div class="col-lg-7"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-receipt me-2 text-emerald"></i>VAT (15%) &amp; Withholding Tax (2%) Calculator</h6>
          <div class="row g-2 mb-2">
            <div class="col-8"><label class="small fw-semibold">Subtotal Before Tax (ETB)</label><input id="ds-vt-amt" type="number" class="form-control form-control-sm" value="10000000" oninput="DS.calcVat()" /></div>
            <div class="col-4"><label class="small fw-semibold">Withholding %</label><input id="ds-vt-wh" type="number" class="form-control form-control-sm" value="2" step="0.5" oninput="DS.calcVat()" /></div>
          </div>
          <div id="ds-vt-out" class="small p-3 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #68 Multi-Bidder Cost Comparison -->
        <div class="col-12"><div class="ab-card p-4">
          <h6 class="fw-bold mb-2"><i class="bi bi-table me-2 text-emerald"></i>Multi-Bidder Cost Comparison</h6>
          <div class="row g-2 mb-2">
            <div class="col-md-3"><label class="small fw-semibold">Approved Budget (ETB)</label><input id="ds-mb-bud" type="number" class="form-control form-control-sm" value="18000000" oninput="DS.calcMultiBid()" /></div>
            <div class="col-md-3"><label class="small fw-semibold">Bidder A (ETB)</label><input id="ds-mb-1" type="number" class="form-control form-control-sm" value="17450000" oninput="DS.calcMultiBid()" /></div>
            <div class="col-md-3"><label class="small fw-semibold">Bidder B (ETB)</label><input id="ds-mb-2" type="number" class="form-control form-control-sm" value="16900000" oninput="DS.calcMultiBid()" /></div>
            <div class="col-md-3"><label class="small fw-semibold">Bidder C (ETB)</label><input id="ds-mb-3" type="number" class="form-control form-control-sm" value="18600000" oninput="DS.calcMultiBid()" /></div>
          </div>
          <div id="ds-mb-out" class="table-responsive"></div>
        </div></div>

        <!-- #70 Contract Milestone Tracker -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-flag me-2 text-emerald"></i>Milestone Payment Schedule</h6>
          <div class="mb-2"><input id="ds-ms-tot" type="number" class="form-control form-control-sm" value="12850000" placeholder="Contract value (ETB)" oninput="DS.renderMilestones()" /></div>
          <form class="row g-1 mb-2" onsubmit="DS.addMilestone(event)">
            <div class="col-5"><input id="ds-ms-n" class="form-control form-control-sm" placeholder="Milestone" required /></div>
            <div class="col-3"><input id="ds-ms-p" type="number" class="form-control form-control-sm" placeholder="%" min="1" max="100" required /></div>
            <div class="col-4 d-flex gap-1"><input id="ds-ms-d" type="date" class="form-control form-control-sm" /><button class="btn btn-teal btn-sm px-2" type="submit">+</button></div>
          </form>
          <div id="ds-ms-out" class="small"></div>
        </div></div>

        <!-- #72 Procurement Savings Snapshot -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-graph-down-arrow me-2 text-emerald"></i>Procurement Budget &amp; Savings Estimator</h6>
          <div class="row g-2 mb-2">
            <div class="col-6"><label class="small fw-semibold">Estimated Budget</label><input id="ds-sv-b" type="number" class="form-control form-control-sm" value="${totalBudget || 14000000}" oninput="DS.calcSavings()" /></div>
            <div class="col-6"><label class="small fw-semibold">Awarded Amount</label><input id="ds-sv-a" type="number" class="form-control form-control-sm" value="${Math.round((totalBudget || 14000000) * 0.92)}" oninput="DS.calcSavings()" /></div>
          </div>
          <div id="ds-sav-out" class="p-3 rounded-3 small" style="background:var(--ab-mist);"></div>
        </div></div>

        <!-- #71 Delivery Lead-Time + #75 Inflation + #76 Retention -->
        <div class="col-md-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-truck me-2 text-emerald"></i>Delivery Lead-Time</h6>
          <input id="ds-dl-start" type="date" class="form-control form-control-sm mb-2" value="${new Date().toISOString().slice(0,10)}" oninput="DS.calcDelivery()" />
          <input id="ds-dl-days" type="number" class="form-control form-control-sm mb-2" value="90" placeholder="Total days" oninput="DS.calcDelivery()" />
          <div id="ds-dl-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>
        <div class="col-md-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-percent me-2 text-emerald"></i>Price Escalation</h6>
          <input id="ds-in-amt" type="number" class="form-control form-control-sm mb-2" value="10000000" oninput="DS.calcEscalation()" />
          <div class="row g-1 mb-2"><div class="col-6"><input id="ds-in-r" type="number" class="form-control form-control-sm" value="12" placeholder="%" oninput="DS.calcEscalation()" /></div><div class="col-6"><input id="ds-in-y" type="number" class="form-control form-control-sm" value="2" placeholder="Yrs" oninput="DS.calcEscalation()" /></div></div>
          <div id="ds-in-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>
        <div class="col-md-4"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-safe me-2 text-emerald"></i>Retention Money</h6>
          <input id="ds-rt-amt" type="number" class="form-control form-control-sm mb-2" value="12850000" oninput="DS.calcRetention()" />
          <select id="ds-rt-pct" class="form-select form-select-sm mb-2" onchange="DS.calcRetention()"><option value="5">5% Retention</option><option value="10">10% Retention</option></select>
          <div id="ds-rt-out" class="small p-2 rounded-3" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #74 Supplier Qualification Rubric & #77 Vendor Risk Card -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-building-check me-2 text-emerald"></i>Supplier Qualification Rubric</h6>
          <div class="row g-2 small mb-2">
            ${[['exp','Experience'],['fin','Financial'],['eq','Equipment'],['cmp','Compliance'],['del','Past Perf']].map(([k,l]) => `<div class="col-4 col-sm"><label class="text-muted">${l}</label><input id="ds-sq-${k}" type="number" min="0" max="20" value="16" class="form-control form-control-sm" oninput="DS.calcQual()" /></div>`).join('')}
          </div>
          <div id="ds-sq-out" class="p-2 rounded-3 small d-flex justify-content-between" style="background:var(--ab-mist);"></div>
        </div></div>
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-exclamation-diamond me-2 text-emerald"></i>Vendor Risk Rating Card</h6>
          <div class="row g-2 small mb-2">
            ${[['del','Delivery'],['fin','Financial'],['cmp','Legal'],['qlt','Quality']].map(([k,l]) => `<div class="col-6 col-sm-3"><label class="text-muted">${l}</label><select id="ds-rk-${k}" class="form-select form-select-sm" onchange="DS.calcRisk()"><option value="1">Low</option><option value="2">Med</option><option value="3">High</option></select></div>`).join('')}
          </div>
          <div id="ds-rk-out" class="p-2 rounded-3 small d-flex justify-content-between" style="background:var(--ab-surface);"></div>
        </div></div>

        <!-- #78 Tender Timeline Planner -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-calendar-range me-2 text-emerald"></i>Tender Timeline Planner</h6>
          <label class="small fw-semibold">Publish Date</label>
          <input id="ds-tl-dt" type="date" class="form-control form-control-sm mb-2" value="${new Date().toISOString().slice(0,10)}" oninput="DS.calcTimeline()" />
          <div id="ds-tl-out" class="small"></div>
        </div></div>

        <!-- #73 Notice Generator & #79 PO Quick Generator -->
        <div class="col-lg-6"><div class="ab-card p-4 h-100">
          <h6 class="fw-bold mb-2"><i class="bi bi-file-earmark-text me-2 text-emerald"></i>Tender Notice / PO Generator</h6>
          <div class="row g-2 mb-2">
            <div class="col-5"><select id="ds-po-type" class="form-select form-select-sm" onchange="DS.genDoc()"><option value="po">Purchase Order</option><option value="add">Tender Addendum</option><option value="wd">Bid Withdrawal</option></select></div>
            <div class="col-7"><input id="ds-po-v" class="form-control form-control-sm" value="Blue Nile IT Solutions PLC" oninput="DS.genDoc()" /></div>
            <div class="col-6"><input id="ds-po-ref" class="form-control form-control-sm" value="TND-2026-101" oninput="DS.genDoc()" /></div>
            <div class="col-6"><input id="ds-po-amt" type="number" class="form-control form-control-sm" value="17450000" oninput="DS.genDoc()" /></div>
          </div>
          <pre id="ds-po-out" class="p-2 rounded-3 small mb-2" style="background:var(--ab-surface);white-space:pre-wrap;max-height:110px;overflow:auto;"></pre>
          <button class="btn btn-teal btn-sm" onclick="DF.copy(document.getElementById('ds-po-out').textContent)"><i class="bi bi-copy me-1"></i>Copy Document</button>
        </div></div>
      </div>`;

    DS.setWeight(70); DS.calcVat(); DS.calcMultiBid(); DS.renderMilestones();
    DS.calcSavings(); DS.calcDelivery(); DS.calcEscalation(); DS.calcRetention();
    DS.calcQual(); DS.calcRisk(); DS.calcTimeline(); DS.genDoc();
  },

  // ---- Shared list helpers ----
  toggleList(key, id, sec) {
    const def = DF.load(key, []);
    if (!def.length) return;
    DF.save(key, def.map(x => x.id === id ? { ...x, done: !x.done } : x));
    openSection(sec);
  },

  // ---- HR Calculators ----
  genOffer() {
    const n = document.getElementById('ds-ol-name')?.value || '', r = document.getElementById('ds-ol-role')?.value || '';
    const s = Number(document.getElementById('ds-ol-sal')?.value || 0), a = Number(document.getElementById('ds-ol-all')?.value || 0);
    const dt = document.getElementById('ds-ol-dt')?.value || '';
    const el = document.getElementById('ds-ol-out');
    if (el) el.textContent = `OFFICIAL OFFER OF EMPLOYMENT — MEREB\n\nDear ${n},\nWe are pleased to offer you the position of ${r}.\n\n• Monthly Base Salary: ${AB.money(s)}\n• Monthly Allowance: ${AB.money(a)}\n• Total Package: ${AB.money(s + a)}/month\n• Start Date: ${dt}\n\nPlease sign under Dashboard → Contracts to confirm acceptance.`;
  },
  calcScorecard() {
    const w = { tech: 30, comm: 20, prob: 20, team: 15, exp: 15 };
    let tot = 0;
    Object.entries(w).forEach(([k, wt]) => {
      const v = Number(document.getElementById(`ds-sc-${k}`)?.value || 0);
      const lbl = document.getElementById(`ds-scv-${k}`); if (lbl) lbl.textContent = v;
      tot += (v / 10) * wt;
    });
    const rec = tot >= 85 ? 'Strong Hire' : tot >= 72 ? 'Hire' : tot >= 60 ? 'Hold' : 'Pass';
    const el = document.getElementById('ds-sc-out');
    if (el) el.innerHTML = `<span class="fw-bold">Weighted Score: ${tot.toFixed(1)} / 100</span><span class="badge rounded-pill ${tot>=72?'bg-success-subtle text-success':'bg-warning-subtle text-warning-emphasis'}">${rec}</span>`;
  },
  calcProbation() {
    const v = document.getElementById('ds-pr-dt')?.value; if (!v) return;
    const end = new Date(new Date(v).getTime() + 60 * 86400000);
    const left = Math.ceil((end - Date.now()) / 86400000);
    const el = document.getElementById('ds-pr-out');
    if (el) el.innerHTML = `Ends: <strong>${end.toISOString().slice(0,10)}</strong><br/>Status: <strong class="text-emerald">${left > 0 ? left + ' days left' : 'Completed'}</strong>`;
  },
  calcPayroll() {
    const n = Number(document.getElementById('ds-py-n')?.value || 0);
    const s = Number(document.getElementById('ds-py-s')?.value || 0);
    const mo = n * s * 1.11;
    const el = document.getElementById('ds-py-out');
    if (el) el.innerHTML = `Monthly (incl. 11% pension): <strong>${AB.compactMoney(mo)}</strong><br/>Annual Forecast: <strong class="text-emerald">${AB.compactMoney(mo * 12)}</strong>`;
  },
  calcService() {
    const v = document.getElementById('ds-sv-dt')?.value; if (!v) return;
    const days = Math.max(0, Math.floor((Date.now() - new Date(v).getTime()) / 86400000));
    const y = Math.floor(days / 365), m = Math.floor((days % 365) / 30);
    const el = document.getElementById('ds-sv-out');
    if (el) el.innerHTML = `Tenure: <strong>${y} yr, ${m} mo</strong><br/>Total: <strong class="text-emerald">${days.toLocaleString()} days</strong>`;
  },
  calcShift() {
    const tot = Array.from(document.querySelectorAll('.ds-shift')).reduce((s, el) => s + Number(el.value || 0), 0);
    const out = document.getElementById('ds-sh-total'); if (out) out.textContent = `Total: ${tot} hrs/week`;
  },
  copyShift() {
    const lines = Array.from(document.querySelectorAll('.ds-shift')).map(el => `${el.dataset.day}: ${el.options[el.selectedIndex].text}`);
    DF.copy(lines.join(' | '));
  },
  genCover() {
    const n = document.getElementById('ds-cl-n')?.value || '', r = document.getElementById('ds-cl-r')?.value || '';
    const t = document.getElementById('ds-cl-t')?.value || 'Formal';
    const el = document.getElementById('ds-cl-out'); if (!el) return;
    const openers = { Formal: `Dear Hiring Manager,\nI am writing to apply for the ${r} position.`, Confident: `Hello Hiring Team,\nI am excited to bring proven impact as your next ${r}.`, Concise: `Dear Team,\nPlease accept my application for ${r}.` };
    el.textContent = `${openers[t]}\nI deliver clean work, strong collaboration, and reliable results.\n\nSincerely,\n${n}`;
  },
  calcCompare() {
    const cands = [1, 2, 3].map(i => ({ name: `Candidate ${['A','B','C'][i-1]}`, p: Number(document.getElementById(`ds-cc-p${i}`)?.value || 0), s: Number(document.getElementById(`ds-cc-s${i}`)?.value || 0) }));
    cands.sort((a, b) => b.p - a.p);
    const el = document.getElementById('ds-cc-out');
    if (el) el.textContent = `Top Ranked: ${cands[0].name} (Score ${cands[0].p}/100 · ${AB.money(cands[0].s)}/mo)`;
  },
  genLeave() {
    const t = document.getElementById('ds-lv-type')?.value, s = document.getElementById('ds-lv-s')?.value, d = document.getElementById('ds-lv-d')?.value;
    const el = document.getElementById('ds-lv-txt');
    if (el) el.textContent = `Subject: ${t} Request (${d} days)\n\nDear Manager,\nI kindly request ${d} day(s) of ${t} starting ${s}.\n\nThank you,\n${curUser.fullName || curUser.email}`;
  },
  calcAppraisal() {
    const vals = ['del','qual','init','lead','att'].map(k => Math.min(5, Math.max(1, Number(document.getElementById(`ds-ap-${k}`)?.value || 3))));
    const avg = vals.reduce((a, b) => a + b, 0) / 5;
    const g = avg >= 4.5 ? 'A — Outstanding' : avg >= 3.7 ? 'B — Exceeds' : avg >= 2.8 ? 'C — Meets' : 'D — Needs Support';
    const el = document.getElementById('ds-ap-out');
    if (el) el.innerHTML = `<strong>Score: ${avg.toFixed(2)} / 5.0</strong><span class="badge rounded-pill bg-success-subtle text-success">${g}</span>`;
  },
  addCert(e) { e.preventDefault(); const l = DF.load('certs', []); l.push({ id: Date.now(), title: document.getElementById('ds-ct-t').value.trim(), org: document.getElementById('ds-ct-o').value.trim(), year: document.getElementById('ds-ct-y').value.trim() }); DF.save('certs', l); openSection('hr-kit'); },
  delCert(id) { DF.save('certs', DF.load('certs', []).filter(x => x.id !== id)); openSection('hr-kit'); },

  // ---- Procurement Calculators ----
  setWeight(tw) {
    tw = Number(tw); const fw = 100 - tw;
    const sl = document.getElementById('ds-wt-sl'); if (sl) sl.value = tw;
    const el = document.getElementById('ds-wt-out');
    if (el) el.innerHTML = `<span>Technical: ${tw}%</span><span>Financial: ${fw}%</span>`;
  },
  calcVat() {
    const sub = Number(document.getElementById('ds-vt-amt')?.value || 0);
    const whp = Number(document.getElementById('ds-vt-wh')?.value || 2);
    const vat = sub * 0.15, gross = sub + vat, wh = sub * whp / 100, net = gross - wh;
    const el = document.getElementById('ds-vt-out');
    if (el) el.innerHTML = `<div class="d-flex justify-content-between"><span>VAT (15%)</span><strong>${AB.money(vat)}</strong></div><div class="d-flex justify-content-between"><span>Gross Invoice</span><strong>${AB.money(gross)}</strong></div><div class="d-flex justify-content-between"><span>Withholding (${whp}%)</span><strong class="text-danger">- ${AB.money(wh)}</strong></div><div class="d-flex justify-content-between pt-1 mt-1 border-top"><span class="fw-bold">Net Payable</span><strong class="text-emerald">${AB.money(net)}</strong></div>`;
  },
  calcMultiBid() {
    const bud = Math.max(1, Number(document.getElementById('ds-mb-bud')?.value || 1));
    const bids = ['A','B','C'].map((k, i) => ({ name: `Bidder ${k}`, amt: Number(document.getElementById(`ds-mb-${i+1}`)?.value || 0) }));
    const low = Math.min(...bids.map(b => b.amt || Infinity));
    const el = document.getElementById('ds-mb-out');
    if (el) el.innerHTML = `<table class="table table-sm small mb-0"><thead><tr><th>Bidder</th><th>Amount (ETB)</th><th>vs. Budget</th><th>Spread vs. Lowest</th></tr></thead><tbody>${bids.map(b => {
      const vb = ((b.amt - bud) / bud * 100).toFixed(1);
      const sp = low ? ((b.amt - low) / low * 100).toFixed(1) : '0.0';
      return `<tr><td><strong>${b.name}</strong> ${b.amt===low?'<span class="badge bg-success-subtle text-success">Lowest</span>':''}</td><td>${AB.money(b.amt)}</td><td class="${b.amt<=bud?'text-success':'text-danger'}">${vb > 0 ? '+' : ''}${vb}%</td><td>+${sp}%</td></tr>`;
    }).join('')}</tbody></table>`;
  },
  renderMilestones() {
    const tot = Number(document.getElementById('ds-ms-tot')?.value || 0);
    const ms = DF.load('milestones', [{ id: 1, name: 'Advance / Mobilization', pct: 30, date: '2027-02-15' }, { id: 2, name: 'Final Delivery & Acceptance', pct: 70, date: '2027-05-30' }]);
    const el = document.getElementById('ds-ms-out');
    if (el) el.innerHTML = ms.map(m => `<div class="d-flex justify-content-between py-1 border-bottom"><span>${AB.esc(m.name)} (${m.pct}%)</span><span><strong>${AB.money(tot * m.pct / 100)}</strong> <button class="btn btn-link btn-sm p-0 text-danger ms-1" onclick="DS.delMilestone(${m.id})">&times;</button></span></div>`).join('');
  },
  addMilestone(e) { e.preventDefault(); const l = DF.load('milestones', []); l.push({ id: Date.now(), name: document.getElementById('ds-ms-n').value.trim(), pct: Number(document.getElementById('ds-ms-p').value || 0), date: document.getElementById('ds-ms-d').value }); DF.save('milestones', l); openSection('proc-kit'); },
  delMilestone(id) { DF.save('milestones', DF.load('milestones', []).filter(x => x.id !== id)); openSection('proc-kit'); },
  calcSavings() {
    const b = Number(document.getElementById('ds-sv-b')?.value || 0), a = Number(document.getElementById('ds-sv-a')?.value || 0);
    const diff = b - a, p = b ? (diff / b * 100).toFixed(1) : '0.0';
    const el = document.getElementById('ds-sav-out');
    if (el) el.innerHTML = `Variance: <strong class="${diff>=0?'text-emerald':'text-danger'} fs-5">${AB.money(Math.abs(diff))}</strong><br/>${diff>=0?'Estimated Savings':'Over Budget'}: <strong>${Math.abs(p)}%</strong>`;
  },
  calcDelivery() {
    const s = document.getElementById('ds-dl-start')?.value, d = Number(document.getElementById('ds-dl-days')?.value || 0);
    if (!s) return; const end = new Date(new Date(s).getTime() + d * 86400000);
    const el = document.getElementById('ds-dl-out');
    if (el) el.innerHTML = `Target Delivery:<br/><strong class="text-emerald">${end.toISOString().slice(0,10)}</strong>`;
  },
  calcEscalation() {
    const a = Number(document.getElementById('ds-in-amt')?.value || 0), r = Number(document.getElementById('ds-in-r')?.value || 0) / 100, y = Number(document.getElementById('ds-in-y')?.value || 1);
    const adj = a * Math.pow(1 + r, y);
    const el = document.getElementById('ds-in-out');
    if (el) el.innerHTML = `Adjusted Value:<br/><strong class="text-emerald">${AB.compactMoney(adj)}</strong>`;
  },
  calcRetention() {
    const a = Number(document.getElementById('ds-rt-amt')?.value || 0), p = Number(document.getElementById('ds-rt-pct')?.value || 5);
    const el = document.getElementById('ds-rt-out');
    if (el) el.innerHTML = `Held (${p}%): <strong>${AB.compactMoney(a * p / 100)}</strong><br/>Payable Now: <strong class="text-emerald">${AB.compactMoney(a * (100 - p) / 100)}</strong>`;
  },
  calcQual() {
    const tot = ['exp','fin','eq','cmp','del'].reduce((s, k) => s + Number(document.getElementById(`ds-sq-${k}`)?.value || 0), 0);
    const el = document.getElementById('ds-sq-out');
    if (el) el.innerHTML = `<strong>Score: ${tot}/100</strong><span class="badge rounded-pill ${tot>=70?'bg-success-subtle text-success':'bg-danger-subtle text-danger'}">${tot>=70?'Qualified':'Below Threshold'}</span>`;
  },
  calcRisk() {
    const tot = ['del','fin','cmp','qlt'].reduce((s, k) => s + Number(document.getElementById(`ds-rk-${k}`)?.value || 1), 0);
    const lvl = tot <= 5 ? ['Low Risk','bg-success-subtle text-success'] : tot <= 8 ? ['Medium Risk','bg-warning-subtle text-warning-emphasis'] : ['High Risk','bg-danger-subtle text-danger'];
    const el = document.getElementById('ds-rk-out');
    if (el) el.innerHTML = `<strong>Risk Index: ${tot}/12</strong><span class="badge rounded-pill ${lvl[1]}">${lvl[0]}</span>`;
  },
  calcTimeline() {
    const v = document.getElementById('ds-tl-dt')?.value; if (!v) return;
    const add = (days) => new Date(new Date(v).getTime() + days * 86400000).toISOString().slice(0,10);
    const el = document.getElementById('ds-tl-out');
    if (el) el.innerHTML = [['Pre-Bid Meeting', 7], ['Clarification Cutoff', 14], ['Submission Deadline', 21], ['Formal Bid Opening', 21], ['Evaluation & Ranking', 28], ['Award Notice', 35]].map(([l, d]) => `<div class="d-flex justify-content-between py-1 border-bottom"><span>${l}</span><strong class="mono">${add(d)}</strong></div>`).join('');
  },
  genDoc() {
    const type = document.getElementById('ds-po-type')?.value || 'po', v = document.getElementById('ds-po-v')?.value || '';
    const ref = document.getElementById('ds-po-ref')?.value || '', amt = Number(document.getElementById('ds-po-amt')?.value || 0);
    const el = document.getElementById('ds-po-out'); if (!el) return;
    if (type === 'po') el.textContent = `PURCHASE ORDER — MEREB\nRef: PO-${ref}\nVendor: ${v}\nAmount (pre-tax): ${AB.money(amt)}\nVAT (15%): ${AB.money(amt * 0.15)}\nTotal: ${AB.money(amt * 1.15)}`;
    else if (type === 'add') el.textContent = `TENDER ADDENDUM NOTICE\nRef: ${ref}\nPlease note the revised technical specification and updated deadline for all participating bidders.`;
    else el.textContent = `BID WITHDRAWAL NOTICE\nTender: ${ref}\nSubmitted by: ${v}\nWe formally request withdrawal of our sealed bid prior to opening.`;
  }
};
