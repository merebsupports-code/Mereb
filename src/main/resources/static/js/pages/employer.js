/* AddisBridge — Employer & HR Management Modules */
AB.pages.employerJobs = async function () {
  const [jobs, cats] = await Promise.all([AB.api.get('/jobs/mine'), AB.api.get('/public/categories')]);

  const openJobForm = (existing = null) => {
    const j = existing || {};
    AB.openModal({
      title: existing ? `Edit Job — ${j.reference_code}` : 'Post New Job Vacancy',
      size: 'lg',
      bodyHtml: `
        <form id="job-crud-form" class="form-grid">
          <div class="field full"><label>Job Title *</label><input class="input" name="title" required value="${AB.esc(j.title || '')}" /></div>
          <div class="field"><label>Category</label><select class="select" name="categoryId">${cats.jobCategories.map(c => `<option value="${c.id}" ${c.id === j.category_id ? 'selected' : ''}>${AB.esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Organization Type</label><select class="select" name="organizationType">${['PRIVATE','GOVERNMENT','NGO'].map(t => `<option value="${t}" ${t === j.organization_type ? 'selected' : ''}>${AB.humanize(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Employment Type *</label><select class="select" name="employmentType">${['FULL_TIME','PART_TIME','CONTRACT','INTERNSHIP'].map(t => `<option value="${t}" ${t === j.employment_type ? 'selected' : ''}>${AB.humanize(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Work Mode</label><select class="select" name="workMode">${['ON_SITE','HYBRID','REMOTE'].map(t => `<option value="${t}" ${t === j.work_mode ? 'selected' : ''}>${AB.humanize(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Experience Level</label><select class="select" name="experienceLevel">${['ENTRY','MID','SENIOR','LEAD'].map(t => `<option value="${t}" ${t === j.experience_level ? 'selected' : ''}>${AB.humanize(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}" ${r === (j.region || 'Addis Ababa') ? 'selected' : ''}>${AB.esc(r)}</option>`).join('')}</select></div>
          <div class="field"><label>Min Monthly Salary (ETB)</label><input type="number" class="input" name="salaryMinEtb" value="${j.salary_min_etb || ''}" /></div>
          <div class="field"><label>Max Monthly Salary (ETB)</label><input type="number" class="input" name="salaryMaxEtb" value="${j.salary_max_etb || ''}" /></div>
          <div class="field"><label>Vacancies</label><input type="number" class="input" name="vacancies" min="1" value="${j.vacancies || 1}" /></div>
          <div class="field"><label>Application Deadline *</label><input type="date" class="input" name="deadline" required value="${j.deadline ? String(j.deadline).slice(0, 10) : ''}" /></div>
          <div class="field full"><label>Required Skills (comma-separated)</label><input class="input" name="skillsRequired" value="${AB.esc(j.skills_required || '')}" placeholder="Java, SQL, Project Management" /></div>
          <div class="field full"><label>Job Description *</label><textarea class="textarea" name="description" required>${AB.esc(j.description || '')}</textarea></div>
          <div class="field full"><label>Requirements</label><textarea class="textarea" name="requirements">${AB.esc(j.requirements || '')}</textarea></div>
          <div class="field"><label>Status</label><select class="select" name="status">${['PUBLISHED','DRAFT','PAUSED','CLOSED'].map(s => `<option value="${s}" ${s === (j.status || 'PUBLISHED') ? 'selected' : ''}>${AB.humanize(s)}</option>`).join('')}</select></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-job-btn">${existing ? 'Update Job' : 'Publish Job'}</button>`,
      onMount: () => {
        document.getElementById('save-job-btn').onclick = async () => {
          const f = document.getElementById('job-crud-form');
          if (!f.reportValidity()) return;
          const payload = {
            title: f.title.value.trim(), categoryId: Number(f.categoryId.value),
            organizationType: f.organizationType.value, employmentType: f.employmentType.value,
            workMode: f.workMode.value, experienceLevel: f.experienceLevel.value,
            region: f.region.value, city: f.region.value,
            salaryMinEtb: f.salaryMinEtb.value ? Number(f.salaryMinEtb.value) : null,
            salaryMaxEtb: f.salaryMaxEtb.value ? Number(f.salaryMaxEtb.value) : null,
            vacancies: Number(f.vacancies.value || 1), deadline: f.deadline.value,
            skillsRequired: f.skillsRequired.value.trim(), description: f.description.value.trim(),
            requirements: f.requirements.value.trim(), status: f.status.value
          };
          try {
            if (existing) await AB.api.put('/jobs/' + existing.id, payload);
            else await AB.api.post('/jobs', payload);
            AB.closeModal(); AB.toast(existing ? 'Job updated.' : 'Job published!'); AB.pages.employerJobs();
          } catch (err) { AB.toast(err.message, 'error'); }
        };
      }
    });
  };

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Manage Job Vacancies</h1><p>Create, edit, pause, close, or delete job postings (${jobs.length}).</p></div>
      <div class="flex gap-2">
        <button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('jobs')">${AB.icon('download')} Export CSV</button>
        <button class="btn btn-primary btn-sm" id="btn-new-job">${AB.icon('plus')} Post New Job</button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Ref</th><th>Job Title</th><th>Region</th><th>Salary Range</th><th>Applicants</th><th>Deadline</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${jobs.map(j => `<tr>
            <td class="mono text-xs">${AB.esc(j.reference_code)}</td>
            <td><a href="#/jobs/${j.id}" class="fw-600" style="color:var(--navy);">${AB.esc(j.title)}</a><div class="text-xs muted">${AB.esc(j.organization_display)}</div></td>
            <td>${AB.esc(j.region)}</td>
            <td class="num text-xs">${AB.formatMoney(j.salary_min_etb)} – ${AB.formatMoney(j.salary_max_etb)}</td>
            <td><a href="#/employer/applicants?jobId=${j.id}" class="badge badge-blue">${j.applications_count || 0}</a></td>
            <td class="text-xs">${AB.formatDate(j.deadline)}</td>
            <td>${AB.statusBadge(j.status)}</td>
            <td>
              <div class="flex gap-1">
                <button class="btn btn-ghost btn-sm" data-edit-job="${j.id}" title="Edit">${AB.icon('edit')}</button>
                <button class="btn btn-ghost btn-sm" data-del-job="${j.id}" title="Delete" style="color:var(--red);">${AB.icon('trash')}</button>
              </div>
            </td>
          </tr>`).join('') || `<tr><td colspan="8" class="muted">No job postings yet. Click "Post New Job" to create one.</td></tr>`}
        </tbody>
      </table></div>
    </div>`);

  document.getElementById('btn-new-job').onclick = () => openJobForm(null);
  document.querySelectorAll('[data-edit-job]').forEach(b => {
    b.onclick = () => openJobForm(jobs.find(x => String(x.id) === b.dataset.editJob));
  });
  document.querySelectorAll('[data-del-job]').forEach(b => {
    b.onclick = () => AB.confirm('Delete Job Posting', 'Delete this vacancy and its applications permanently?', async () => {
      await AB.api.del('/jobs/' + b.dataset.delJob);
      AB.toast('Job deleted.'); AB.pages.employerJobs();
    }, true);
  });
};

AB.pages.employerApplicants = async function (params) {
  const jobId = params ? params.get('jobId') || '' : '';
  const status = params ? params.get('status') || '' : '';
  const qs = new URLSearchParams();
  if (jobId) qs.set('jobId', jobId);
  if (status) qs.set('status', status);
  const apps = await AB.api.get('/applications/incoming' + (qs.toString() ? '?' + qs.toString() : ''));

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Applicants Pipeline &amp; Job Offers</h1><p>Review CVs, schedule interviews, and issue formal ETB job offers.</p></div>
      <div class="flex gap-2">
        <button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('applications')">${AB.icon('download')} Export CSV</button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Candidate</th><th>Position</th><th>Match</th><th>Expected ETB</th><th>CV</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${apps.map(a => `<tr>
            <td><div class="fw-600">${AB.esc(a.candidate_name)}</div><div class="text-xs muted">${AB.esc(a.candidate_email)}</div>${a.agency_name ? `<span class="badge badge-violet mt-1">Agency: ${AB.esc(a.agency_name)}</span>` : ''}</td>
            <td>${AB.esc(a.job_title)}<div class="text-xs muted">${AB.esc(a.organization_display)}</div></td>
            <td><span class="badge badge-teal">${a.match_score || 0}%</span></td>
            <td class="num text-xs">${AB.formatMoney(a.expected_salary_etb)}</td>
            <td>${a.resume_file_id ? `<a class="btn btn-ghost btn-sm" href="${AB.api.downloadUrl(a.resume_file_id)}" target="_blank">${AB.icon('download')} CV</a>` : `<span class="text-xs muted">—</span>`}</td>
            <td>${AB.statusBadge(a.status)}</td>
            <td>
              <div class="flex gap-1 flex-wrap">
                <button class="btn btn-outline btn-sm" data-manage-app="${a.id}">Review</button>
                ${!a.offer_id && !['HIRED','REJECTED','WITHDRAWN'].includes(a.status) ? `<button class="btn btn-primary btn-sm" data-offer-app="${a.id}">Send Offer</button>` : ''}
              </div>
            </td>
          </tr>`).join('') || `<tr><td colspan="7" class="muted">No applications received yet.</td></tr>`}
        </tbody>
      </table></div>
    </div>`);

  document.querySelectorAll('[data-manage-app]').forEach(btn => {
    btn.onclick = () => {
      const a = apps.find(x => String(x.id) === btn.dataset.manageApp);
      AB.openModal({
        title: `Review Candidate — ${a.candidate_name}`,
        bodyHtml: `
          <div class="mb-3 text-sm" style="padding:12px;background:var(--bg);border-radius:var(--radius);"><strong>Cover Letter:</strong><p class="mt-1 muted" style="white-space:pre-wrap;">${AB.esc(a.cover_letter || '—')}</p></div>
          <form id="app-stage-form" class="form-grid">
            <div class="field full"><label>Pipeline Status</label><select class="select" name="status">${['SUBMITTED','UNDER_REVIEW','SHORTLISTED','INTERVIEW','REJECTED'].map(s => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${AB.humanize(s)}</option>`).join('')}</select></div>
            <div class="field"><label>Interview Date/Time</label><input type="datetime-local" class="input" name="interviewAt" /></div>
            <div class="field"><label>Interview Location / Link</label><input class="input" name="interviewLocation" value="${AB.esc(a.interview_location || '')}" placeholder="Head Office / Zoom URL" /></div>
            <div class="field full"><label>Reviewer Notes</label><textarea class="textarea" name="reviewerNotes">${AB.esc(a.reviewer_notes || '')}</textarea></div>
          </form>`,
        footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-app-stage">Save Status</button>`,
        onMount: () => {
          document.getElementById('save-app-stage').onclick = async () => {
            const f = document.getElementById('app-stage-form');
            await AB.api.patch(`/applications/${a.id}/status`, {
              status: f.status.value, interviewAt: f.interviewAt.value || null,
              interviewLocation: f.interviewLocation.value.trim(), reviewerNotes: f.reviewerNotes.value.trim()
            });
            AB.closeModal(); AB.toast('Applicant status updated.'); AB.pages.employerApplicants(params);
          };
        }
      });
    };
  });

  document.querySelectorAll('[data-offer-app]').forEach(btn => {
    btn.onclick = () => {
      const a = apps.find(x => String(x.id) === btn.dataset.offerApp);
      const d1 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
      const d2 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      AB.openModal({
        title: `Issue ETB Job Offer — ${a.candidate_name}`,
        bodyHtml: `<form id="offer-form" class="form-grid">
          <div class="field full"><label>Position Title *</label><input class="input" name="positionTitle" required value="${AB.esc(a.job_title)}" /></div>
          <div class="field"><label>Department</label><input class="input" name="department" value="Operations" /></div>
          <div class="field"><label>Employment Type</label><select class="select" name="employmentType"><option value="FULL_TIME">Full Time</option><option value="CONTRACT">Contract</option></select></div>
          <div class="field"><label>Monthly Base Salary (ETB) *</label><input type="number" class="input" name="monthlySalaryEtb" required value="${a.expected_salary_etb || 55000}" /></div>
          <div class="field"><label>Monthly Allowance (ETB)</label><input type="number" class="input" name="allowanceEtb" value="5000" /></div>
          <div class="field"><label>Start Date *</label><input type="date" class="input" name="startDate" required value="${d1}" /></div>
          <div class="field"><label>Offer Expiry Date *</label><input type="date" class="input" name="expiryDate" required value="${d2}" /></div>
          <div class="field full"><label>Offer Terms &amp; Benefits</label><textarea class="textarea" name="terms">Includes comprehensive health insurance, statutory pension contribution, and annual performance review.</textarea></div>
        </form>`,
        footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="send-offer-btn">Send Formal Offer</button>`,
        onMount: () => {
          document.getElementById('send-offer-btn').onclick = async () => {
            const f = document.getElementById('offer-form');
            if (!f.reportValidity()) return;
            try {
              await AB.api.post(`/applications/${a.id}/offer`, {
                positionTitle: f.positionTitle.value.trim(), department: f.department.value.trim(),
                employmentType: f.employmentType.value, monthlySalaryEtb: Number(f.monthlySalaryEtb.value),
                allowanceEtb: Number(f.allowanceEtb.value || 0), startDate: f.startDate.value,
                expiryDate: f.expiryDate.value, terms: f.terms.value.trim()
              });
              AB.closeModal(); AB.toast('Formal ETB job offer sent!'); AB.pages.employerApplicants(params);
            } catch (err) { AB.toast(err.message, 'error'); }
          };
        }
      });
    };
  });
};

AB.pages.employerHr = async function () {
  const [contracts, leaves, attendance, payroll] = await Promise.all([
    AB.api.get('/employment/contracts'),
    AB.api.get('/employment/leave'),
    AB.api.get('/employment/attendance'),
    AB.api.get('/employment/payroll')
  ]);

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Employment, Leave, Attendance &amp; Payroll (ETB)</h1><p>Manage active contracts, approve leave, track attendance, and issue Proc. 979/2016 compliant payroll.</p></div>
      <div class="flex gap-2">
        <button class="btn btn-outline btn-sm" id="btn-log-att">${AB.icon('calendar')} Record Attendance</button>
        <button class="btn btn-primary btn-sm" id="btn-run-pay">${AB.icon('wallet')} Issue Payroll Slip</button>
        <button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('payroll')">${AB.icon('download')} Export CSV</button>
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header"><h3>Active &amp; Pending Employees (${contracts.length})</h3></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Contract Code</th><th>Employee</th><th>Position</th><th>Base ETB</th><th>Allowance</th><th>Start</th><th>Status</th></tr></thead>
        <tbody>
          ${contracts.map(c => `<tr>
            <td class="mono text-xs">${AB.esc(c.contract_code)}</td>
            <td><div class="fw-600">${AB.esc(c.employee_name)}</div><div class="text-xs muted">${AB.esc(c.employee_email)}</div></td>
            <td>${AB.esc(c.position_title)}</td>
            <td class="num">${AB.formatMoney(c.monthly_salary_etb)}</td>
            <td class="num">${AB.formatMoney(c.allowance_etb)}</td>
            <td class="text-xs">${AB.formatDate(c.start_date)}</td>
            <td>${AB.statusBadge(c.status)}</td>
          </tr>`).join('') || `<tr><td colspan="7" class="muted">No employment contracts yet.</td></tr>`}
        </tbody>
      </table></div>
    </div>

    <div class="grid grid-2 gap-4 mb-4">
      <div class="card">
        <div class="card-header"><h3>Leave Requests Approval Queue</h3></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Employee</th><th>Type / Dates</th><th>Days</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${leaves.map(l => `<tr>
              <td class="fw-600">${AB.esc(l.employee_name)}</td>
              <td class="text-xs">${AB.humanize(l.leave_type)}<br/>${AB.formatDate(l.start_date)}–${AB.formatDate(l.end_date)}</td>
              <td>${l.days_count}</td>
              <td>${AB.statusBadge(l.status)}</td>
              <td>${l.status === 'PENDING' ? `<div class="flex gap-1"><button class="btn btn-primary btn-sm" data-leave-dec="${l.id}" data-st="APPROVED">Approve</button><button class="btn btn-outline btn-sm" data-leave-dec="${l.id}" data-st="REJECTED">Reject</button></div>` : '—'}</td>
            </tr>`).join('') || `<tr><td colspan="5" class="muted">No leave requests.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Recent Attendance Logs</h3></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Employee</th><th>Date</th><th>In/Out</th><th>Status</th></tr></thead>
          <tbody>
            ${attendance.slice(0, 8).map(a => `<tr><td>${AB.esc(a.employee_name)}</td><td class="text-xs">${AB.formatDate(a.work_date)}</td><td class="mono text-xs">${AB.esc(a.check_in || '')}–${AB.esc(a.check_out || '')}</td><td>${AB.statusBadge(a.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">No attendance logs yet.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3>ETB Payroll History (${payroll.length})</h3></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Period</th><th>Employee</th><th>Gross</th><th>Allowance</th><th>Income Tax</th><th>Pension (7%)</th><th>Net Pay</th><th>Ref</th></tr></thead>
        <tbody>
          ${payroll.map(p => `<tr>
            <td class="mono fw-600">${AB.esc(p.pay_period)}</td>
            <td>${AB.esc(p.employee_name)}</td>
            <td class="num">${AB.formatMoney(p.gross_salary_etb)}</td>
            <td class="num">${AB.formatMoney(p.allowance_etb)}</td>
            <td class="num" style="color:var(--red);">-${AB.formatMoney(p.income_tax_etb)}</td>
            <td class="num muted">-${AB.formatMoney(p.pension_etb)}</td>
            <td class="num fw-700" style="color:var(--teal);">${AB.formatMoney(p.net_pay_etb)}</td>
            <td class="mono text-xs">${AB.esc(p.payment_reference)}</td>
          </tr>`).join('') || `<tr><td colspan="8" class="muted">No payroll slips issued yet.</td></tr>`}
        </tbody>
      </table></div>
    </div>`);

  document.querySelectorAll('[data-leave-dec]').forEach(btn => {
    btn.onclick = async () => {
      await AB.api.patch(`/employment/leave/${btn.dataset.leaveDec}/decide`, { status: btn.dataset.st });
      AB.toast('Leave request ' + btn.dataset.st.toLowerCase() + '.');
      AB.pages.employerHr();
    };
  });

  document.getElementById('btn-log-att').onclick = () => {
    if (!contracts.length) return AB.toast('No active employee contracts.', 'warning');
    AB.openModal({
      title: 'Record Employee Attendance',
      bodyHtml: `<form id="att-form" class="form-grid">
        <div class="field full"><label>Employee Contract *</label><select class="select" name="contractId">${contracts.map(c => `<option value="${c.id}">${AB.esc(c.employee_name)} — ${AB.esc(c.position_title)}</option>`).join('')}</select></div>
        <div class="field"><label>Date *</label><input type="date" class="input" name="workDate" required value="${new Date().toISOString().slice(0, 10)}" /></div>
        <div class="field"><label>Status</label><select class="select" name="status"><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="REMOTE">Remote</option><option value="ABSENT">Absent</option></select></div>
        <div class="field"><label>Check In</label><input class="input" name="checkIn" value="08:30" /></div>
        <div class="field"><label>Check Out</label><input class="input" name="checkOut" value="17:00" /></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-att">Save Attendance</button>`,
      onMount: () => {
        document.getElementById('save-att').onclick = async () => {
          const f = document.getElementById('att-form');
          await AB.api.post('/employment/attendance', {
            contractId: Number(f.contractId.value), workDate: f.workDate.value,
            checkIn: f.checkIn.value, checkOut: f.checkOut.value, status: f.status.value, hoursWorked: 8
          });
          AB.closeModal(); AB.toast('Attendance recorded.'); AB.pages.employerHr();
        };
      }
    });
  };

  document.getElementById('btn-run-pay').onclick = () => {
    if (!contracts.length) return AB.toast('No active employee contracts.', 'warning');
    const curMonth = new Date().toISOString().slice(0, 7);
    AB.openModal({
      title: 'Issue Monthly ETB Payroll Slip',
      bodyHtml: `
        <div class="callout teal mb-3">${AB.icon('wallet')}<div>Automatically computes Ethiopian Income Tax (Proclamation 979/2016) &amp; 7% Employee Pension contribution.</div></div>
        <form id="pay-form" class="form-grid">
          <div class="field full"><label>Employee Contract *</label><select class="select" name="contractId">${contracts.map(c => `<option value="${c.id}">${AB.esc(c.employee_name)} — ${AB.formatMoney(c.monthly_salary_etb)}/mo</option>`).join('')}</select></div>
          <div class="field"><label>Pay Period (YYYY-MM) *</label><input class="input mono" name="payPeriod" required value="${curMonth}" /></div>
          <div class="field"><label>Other Deductions (ETB)</label><input type="number" class="input" name="otherDeductionsEtb" value="0" min="0" /></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-pay">Generate &amp; Pay Slip</button>`,
      onMount: () => {
        document.getElementById('save-pay').onclick = async () => {
          const f = document.getElementById('pay-form');
          try {
            await AB.api.post('/employment/payroll', {
              contractId: Number(f.contractId.value), payPeriod: f.payPeriod.value.trim(),
              otherDeductionsEtb: Number(f.otherDeductionsEtb.value || 0), paymentMethod: 'BANK_TRANSFER'
            });
            AB.closeModal(); AB.toast('ETB Payroll slip generated!'); AB.pages.employerHr();
          } catch (err) { AB.toast(err.message, 'error'); }
        };
      }
    });
  };
};
