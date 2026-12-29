/* AddisBridge — Job Seeker Modules (Applications, Offers, Contracts, Leave, Attendance, Payroll) */
AB.pages.seekerApplications = async function () {
  const apps = await AB.api.get('/applications/mine');
  const pipe = [
    { key: 'SUBMITTED', label: 'Submitted' },
    { key: 'SHORTLISTED', label: 'Shortlisted' },
    { key: 'INTERVIEW', label: 'Interview' },
    { key: 'OFFERED', label: 'Offered' },
    { key: 'HIRED', label: 'Hired' }
  ];
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>My Job Applications</h1><p>Track pipeline status, interviews, and received offers.</p></div>
      <a href="#/jobs" class="btn btn-primary btn-sm">${AB.icon('search')} Browse More Jobs</a>
    </div>
    ${apps.length ? `<div class="flex-col gap-4">${apps.map(a => `
      <div class="card">
        <div class="flex justify-between items-start flex-wrap gap-3">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <a href="#/jobs/${a.job_id}" class="fw-700" style="font-size:16px;color:var(--navy);">${AB.esc(a.job_title)}</a>
              ${AB.statusBadge(a.status)}
              <span class="badge badge-teal">Match ${a.match_score || 0}%</span>
            </div>
            <div class="text-sm muted mt-1">${AB.esc(a.organization_display)} · ${AB.esc(a.region)} · Applied ${AB.formatDate(a.created_at)}</div>
            ${a.interview_at ? `<div class="callout teal mt-2">${AB.icon('calendar')} <div><strong>Interview Scheduled:</strong> ${AB.formatDateTime(a.interview_at)} ${a.interview_location ? '· ' + AB.esc(a.interview_location) : ''}</div></div>` : ''}
          </div>
          <div class="flex gap-2">
            ${a.offer_id ? `<a href="#/seeker/employment" class="btn btn-primary btn-sm">View Offer</a>` : ''}
            ${['SUBMITTED','UNDER_REVIEW','SHORTLISTED'].includes(a.status) ? `<button class="btn btn-outline btn-sm" data-withdraw-app="${a.id}">Withdraw</button>` : ''}
          </div>
        </div>
        ${!['REJECTED','WITHDRAWN'].includes(a.status) ? `<div class="mt-4">${AB.stepper(pipe, a.status === 'UNDER_REVIEW' ? 'SUBMITTED' : a.status)}</div>` : ''}
      </div>`).join('')}</div>` : AB.emptyState('clipboard', 'No applications yet', 'Explore open vacancies and apply with your CV.', `<a href="#/jobs" class="btn btn-primary btn-sm">Browse Jobs</a>`)}`);

  document.querySelectorAll('[data-withdraw-app]').forEach(b => {
    b.onclick = () => AB.confirm('Withdraw Application', 'Are you sure you want to withdraw this application?', async () => {
      await AB.api.post(`/applications/${b.dataset.withdrawApp}/withdraw`);
      AB.toast('Application withdrawn.');
      AB.pages.seekerApplications();
    }, true);
  });
};

AB.pages.seekerEmployment = async function () {
  const [offers, contracts, leaves, attendance, payroll] = await Promise.all([
    AB.api.get('/employment/offers'),
    AB.api.get('/employment/contracts'),
    AB.api.get('/employment/leave'),
    AB.api.get('/employment/attendance'),
    AB.api.get('/employment/payroll')
  ]);

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Offers, Employment Contracts &amp; Payroll</h1><p>Manage job offers, digital contracts, onboarding, leave, attendance, and ETB payslips.</p></div>
      <div class="flex gap-2">
        ${contracts.length ? `<button class="btn btn-primary btn-sm" id="btn-req-leave">${AB.icon('plus')} Request Leave</button>` : ''}
        <button class="btn btn-outline btn-sm" onclick="window.print()">${AB.icon('printer')} Print</button>
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header"><h3>Job Offers (${offers.length})</h3></div>
      ${offers.length ? offers.map(o => `
        <div style="padding:14px;border:1px solid var(--border);border-radius:var(--radius);margin-bottom:10px;">
          <div class="flex justify-between items-start flex-wrap gap-3">
            <div>
              <div class="flex items-center gap-2"><strong>${AB.esc(o.position_title)}</strong> ${AB.statusBadge(o.status)}</div>
              <div class="text-sm muted mt-1">${AB.esc(o.employer_org || '')} · Start ${AB.formatDate(o.start_date)} · Expires ${AB.formatDate(o.expiry_date)}</div>
              <div class="text-sm mt-2">Base: <strong class="num">${AB.formatMoney(o.monthly_salary_etb)}</strong> · Allowance: <strong class="num">${AB.formatMoney(o.allowance_etb)}</strong> / month</div>
              ${o.terms ? `<p class="text-xs muted mt-1">${AB.esc(o.terms)}</p>` : ''}
            </div>
            ${o.status === 'SENT' ? `
              <div class="flex gap-2">
                <button class="btn btn-primary btn-sm" data-offer-resp="${o.id}" data-dec="ACCEPTED">Accept &amp; Generate Contract</button>
                <button class="btn btn-outline btn-sm" data-offer-resp="${o.id}" data-dec="DECLINED">Decline</button>
              </div>` : ''}
          </div>
        </div>`).join('') : `<p class="text-sm muted">No job offers received yet.</p>`}
    </div>

    <div class="card mb-4">
      <div class="card-header"><h3>Digital Employment Contracts &amp; Onboarding (${contracts.length})</h3></div>
      ${contracts.length ? contracts.map(c => `
        <div style="padding:16px;border:1px solid var(--border);border-radius:var(--radius);margin-bottom:14px;">
          <div class="flex justify-between items-start flex-wrap gap-2">
            <div>
              <div class="flex items-center gap-2"><strong>${AB.esc(c.position_title)}</strong> <span class="mono text-xs muted">${AB.esc(c.contract_code)}</span> ${AB.statusBadge(c.status)}</div>
              <div class="text-sm muted mt-1">${AB.esc(c.employer_org)} · ${AB.esc(c.department)} · Start ${AB.formatDate(c.start_date)} · Gross ${AB.formatMoney(Number(c.monthly_salary_etb) + Number(c.allowance_etb))}/mo</div>
              <p class="text-xs muted mt-2">${AB.esc(c.terms_text)}</p>
              <div class="mt-2"><span class="text-xs muted">SHA-256 Contract Hash:</span> <span class="hash-chip">${AB.esc((c.contract_hash || '').slice(0, 40))}…</span></div>
            </div>
            ${!c.employee_signed ? `<button class="btn btn-primary btn-sm" data-sign-contract="${c.id}">${AB.icon('check')} E-Sign Contract</button>` : `<span class="badge badge-green">Signed Electronically</span>`}
          </div>
          ${(c.onboardingTasks || []).length ? `
            <div class="mt-3" style="border-top:1px solid var(--border);padding-top:10px;">
              <div class="text-xs fw-700 muted mb-2">ONBOARDING CHECKLIST</div>
              ${c.onboardingTasks.map(t => `
                <label class="flex items-center gap-2 text-sm mb-1" style="cursor:pointer;">
                  <input type="checkbox" ${t.is_completed ? 'checked' : ''} data-toggle-task="${t.id}" />
                  <span style="${t.is_completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${AB.esc(t.title)}</span>
                  <span class="badge badge-slate" style="font-size:10px;">${AB.esc(t.assigned_to)}</span>
                </label>`).join('')}
            </div>` : ''}
        </div>`).join('') : `<p class="text-sm muted">No employment contracts yet. Accept an offer above to generate one.</p>`}
    </div>

    <div class="grid grid-2 gap-4">
      <div class="card">
        <div class="card-header"><h3>Leave Requests (${leaves.length})</h3></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
          <tbody>
            ${leaves.map(l => `<tr><td>${AB.esc(AB.humanize(l.leave_type))}</td><td class="text-xs">${AB.formatDate(l.start_date)} – ${AB.formatDate(l.end_date)}</td><td>${l.days_count}</td><td>${AB.statusBadge(l.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">No leave requests.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Recent Attendance (${attendance.length})</h3></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Date</th><th>In / Out</th><th>Hours</th><th>Status</th></tr></thead>
          <tbody>
            ${attendance.slice(0, 8).map(a => `<tr><td>${AB.formatDate(a.work_date)}</td><td class="mono text-xs">${AB.esc(a.check_in || '—')} / ${AB.esc(a.check_out || '—')}</td><td>${a.hours_worked}</td><td>${AB.statusBadge(a.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">No attendance records.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="card mt-4">
      <div class="card-header"><h3>ETB Monthly Payslips (Proc. 979/2016 Tax &amp; 7% Pension)</h3><button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('payroll')">${AB.icon('download')} Export CSV</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Period</th><th>Gross</th><th>Allowance</th><th>Income Tax</th><th>Pension (7%)</th><th>Net Pay</th><th>Ref</th><th>Status</th></tr></thead>
        <tbody>
          ${payroll.map(p => `<tr>
            <td class="mono fw-600">${AB.esc(p.pay_period)}</td>
            <td class="num">${AB.formatMoney(p.gross_salary_etb)}</td>
            <td class="num">${AB.formatMoney(p.allowance_etb)}</td>
            <td class="num" style="color:var(--red);">-${AB.formatMoney(p.income_tax_etb)}</td>
            <td class="num muted">-${AB.formatMoney(p.pension_etb)}</td>
            <td class="num fw-700" style="color:var(--teal);">${AB.formatMoney(p.net_pay_etb)}</td>
            <td class="mono text-xs">${AB.esc(p.payment_reference)}</td>
            <td>${AB.statusBadge(p.status)}</td>
          </tr>`).join('') || `<tr><td colspan="8" class="muted">No payslips issued yet.</td></tr>`}
        </tbody>
      </table></div>
    </div>`);

  document.querySelectorAll('[data-offer-resp]').forEach(btn => {
    btn.onclick = () => {
      const dec = btn.dataset.dec;
      AB.confirm(dec === 'ACCEPTED' ? 'Accept Job Offer' : 'Decline Job Offer',
        dec === 'ACCEPTED' ? 'Accepting generates a digital employment contract and onboarding checklist.' : 'Are you sure you wish to decline?',
        async () => {
          await AB.api.post(`/employment/offers/${btn.dataset.offerResp}/respond`, { decision: dec });
          AB.toast(dec === 'ACCEPTED' ? 'Offer accepted! Digital contract generated.' : 'Offer declined.');
          AB.pages.seekerEmployment();
        }, dec === 'DECLINED');
    };
  });
  document.querySelectorAll('[data-sign-contract]').forEach(btn => {
    btn.onclick = async () => {
      await AB.api.post(`/employment/contracts/${btn.dataset.signContract}/sign`);
      AB.toast('Contract electronically signed and activated!');
      AB.pages.seekerEmployment();
    };
  });
  document.querySelectorAll('[data-toggle-task]').forEach(cb => {
    cb.onchange = async () => {
      await AB.api.patch(`/employment/onboarding/${cb.dataset.toggleTask}/toggle`);
      AB.toast('Onboarding checklist updated.');
    };
  });
  const reqLeaveBtn = document.getElementById('btn-req-leave');
  if (reqLeaveBtn) reqLeaveBtn.onclick = () => {
    AB.openModal({
      title: 'Submit Leave Request',
      bodyHtml: `<form id="leave-form" class="form-grid">
        <div class="field full"><label>Employment Contract *</label><select class="select" name="contractId">${contracts.map(c => `<option value="${c.id}">${AB.esc(c.position_title)} (${AB.esc(c.contract_code)})</option>`).join('')}</select></div>
        <div class="field full"><label>Leave Type *</label><select class="select" name="leaveType"><option value="ANNUAL">Annual Leave</option><option value="SICK">Sick Leave</option><option value="FAMILY">Family / Compassionate</option><option value="UNPAID">Unpaid Leave</option></select></div>
        <div class="field"><label>Start Date *</label><input type="date" class="input" name="startDate" required /></div>
        <div class="field"><label>End Date *</label><input type="date" class="input" name="endDate" required /></div>
        <div class="field full"><label>Reason *</label><textarea class="textarea" name="reason" required></textarea></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-leave">Submit Request</button>`,
      onMount: () => {
        document.getElementById('save-leave').onclick = async () => {
          const f = document.getElementById('leave-form');
          if (!f.reportValidity()) return;
          try {
            await AB.api.post('/employment/leave', {
              contractId: Number(f.contractId.value), leaveType: f.leaveType.value,
              startDate: f.startDate.value, endDate: f.endDate.value, reason: f.reason.value.trim()
            });
            AB.closeModal(); AB.toast('Leave request submitted.'); AB.pages.seekerEmployment();
          } catch (err) { AB.toast(err.message, 'error'); }
        };
      }
    });
  };
};
