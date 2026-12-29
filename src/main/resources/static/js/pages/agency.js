/* AddisBridge — Recruitment Agency Modules */
AB.pages.agencyClients = async function () {
  const clients = await AB.api.get('/agency/clients');
  const openModal = (existing = null) => {
    const c = existing || {};
    AB.openModal({
      title: existing ? 'Edit Client Organization' : 'Add Client Organization',
      bodyHtml: `<form id="cli-form" class="form-grid">
        <div class="field full"><label>Client Name *</label><input class="input" name="clientName" required value="${AB.esc(c.client_name || '')}" /></div>
        <div class="field"><label>Industry</label><input class="input" name="industry" value="${AB.esc(c.industry || '')}" /></div>
        <div class="field"><label>Commission Rate (%)</label><input type="number" step="0.5" class="input" name="commissionRate" value="${c.commission_rate || 10}" /></div>
        <div class="field"><label>Contact Person</label><input class="input" name="contactPerson" value="${AB.esc(c.contact_person || '')}" /></div>
        <div class="field"><label>Contact Email</label><input type="email" class="input" name="contactEmail" value="${AB.esc(c.contact_email || '')}" /></div>
        <div class="field"><label>Phone</label><input class="input" name="contactPhone" value="${AB.esc(c.contact_phone || '')}" /></div>
        <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}" ${r === c.region ? 'selected' : ''}>${AB.esc(r)}</option>`).join('')}</select></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-cli">Save Client</button>`,
      onMount: () => {
        document.getElementById('save-cli').onclick = async () => {
          const f = document.getElementById('cli-form');
          if (!f.reportValidity()) return;
          const body = {
            clientName: f.clientName.value.trim(), industry: f.industry.value.trim(),
            commissionRate: Number(f.commissionRate.value || 10), contactPerson: f.contactPerson.value.trim(),
            contactEmail: f.contactEmail.value.trim(), contactPhone: f.contactPhone.value.trim(), region: f.region.value
          };
          if (existing) await AB.api.put('/agency/clients/' + existing.id, body);
          else await AB.api.post('/agency/clients', body);
          AB.closeModal(); AB.toast('Client saved.'); AB.pages.agencyClients();
        };
      }
    });
  };
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Agency Client Organizations</h1><p>Manage hiring mandates and commission agreements.</p></div>
      <button class="btn btn-primary btn-sm" id="btn-new-cli">${AB.icon('plus')} Add Client</button>
    </div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>Organization</th><th>Industry</th><th>Contact</th><th>Region</th><th>Commission</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${clients.map(c => `<tr>
          <td class="fw-600">${AB.esc(c.client_name)}</td><td>${AB.esc(c.industry || '—')}</td>
          <td class="text-xs">${AB.esc(c.contact_person || '')}<br/><span class="muted">${AB.esc(c.contact_email || '')}</span></td>
          <td>${AB.esc(c.region)}</td><td class="mono fw-600">${c.commission_rate}%</td><td>${AB.statusBadge(c.status)}</td>
          <td><button class="btn btn-ghost btn-sm" data-edit-cli="${c.id}">${AB.icon('edit')}</button><button class="btn btn-ghost btn-sm" data-del-cli="${c.id}" style="color:var(--red);">${AB.icon('trash')}</button></td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">No clients yet.</td></tr>`}
      </tbody>
    </table></div></div>`);
  document.getElementById('btn-new-cli').onclick = () => openModal(null);
  document.querySelectorAll('[data-edit-cli]').forEach(b => b.onclick = () => openModal(clients.find(x => String(x.id) === b.dataset.editCli)));
  document.querySelectorAll('[data-del-cli]').forEach(b => b.onclick = () => AB.confirm('Remove Client', 'Delete this client organization?', async () => {
    await AB.api.del('/agency/clients/' + b.dataset.delCli); AB.toast('Client removed.'); AB.pages.agencyClients();
  }, true));
};

AB.pages.agencyTalent = async function () {
  const [cands, jobsRes] = await Promise.all([AB.api.get('/agency/candidates'), AB.api.get('/jobs?size=50')]);
  const openModal = (existing = null) => {
    const c = existing || {};
    AB.openModal({
      title: existing ? 'Edit Talent Candidate' : 'Add Candidate to Talent Pool',
      bodyHtml: `<form id="cand-form" class="form-grid">
        <div class="field"><label>Full Name *</label><input class="input" name="fullName" required value="${AB.esc(c.full_name || '')}" /></div>
        <div class="field"><label>Email *</label><input type="email" class="input" name="email" required value="${AB.esc(c.email || '')}" /></div>
        <div class="field"><label>Phone</label><input class="input" name="phone" value="${AB.esc(c.phone || '')}" /></div>
        <div class="field"><label>Experience (Years)</label><input type="number" class="input" name="experienceYears" value="${c.experience_years || 0}" /></div>
        <div class="field full"><label>Headline / Role</label><input class="input" name="headline" value="${AB.esc(c.headline || '')}" /></div>
        <div class="field full"><label>Skills (comma-separated)</label><input class="input" name="skills" value="${AB.esc(c.skills || '')}" /></div>
        <div class="field"><label>Expected Monthly Salary (ETB)</label><input type="number" class="input" name="expectedSalaryEtb" value="${c.expected_salary_etb || ''}" /></div>
        <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}" ${r === c.region ? 'selected' : ''}>${AB.esc(r)}</option>`).join('')}</select></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-cand">Save Candidate</button>`,
      onMount: () => {
        document.getElementById('save-cand').onclick = async () => {
          const f = document.getElementById('cand-form');
          if (!f.reportValidity()) return;
          const body = {
            fullName: f.fullName.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
            experienceYears: Number(f.experienceYears.value || 0), headline: f.headline.value.trim(),
            skills: f.skills.value.trim(), expectedSalaryEtb: f.expectedSalaryEtb.value ? Number(f.expectedSalaryEtb.value) : null,
            region: f.region.value
          };
          if (existing) await AB.api.put('/agency/candidates/' + existing.id, body);
          else await AB.api.post('/agency/candidates', body);
          AB.closeModal(); AB.toast('Candidate saved.'); AB.pages.agencyTalent();
        };
      }
    });
  };
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Talent Pool &amp; Candidate Referrals</h1><p>Manage vetted candidates and submit referrals directly to open vacancies.</p></div>
      <button class="btn btn-primary btn-sm" id="btn-new-cand">${AB.icon('plus')} Add Candidate</button>
    </div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>Candidate</th><th>Headline</th><th>Exp</th><th>Expected ETB</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${cands.map(c => `<tr>
          <td><div class="fw-600">${AB.esc(c.full_name)}</div><div class="text-xs muted">${AB.esc(c.email)}</div></td>
          <td>${AB.esc(c.headline || '—')}<div class="text-xs muted">${AB.esc(c.skills || '')}</div></td>
          <td>${c.experience_years}y</td>
          <td class="num text-xs">${AB.formatMoney(c.expected_salary_etb)}</td>
          <td>${AB.statusBadge(c.availability_status)}</td>
          <td><div class="flex gap-1">
            <button class="btn btn-primary btn-sm" data-refer="${c.id}">Refer</button>
            <button class="btn btn-ghost btn-sm" data-edit-cand="${c.id}">${AB.icon('edit')}</button>
            <button class="btn btn-ghost btn-sm" data-del-cand="${c.id}" style="color:var(--red);">${AB.icon('trash')}</button>
          </div></td>
        </tr>`).join('') || `<tr><td colspan="6" class="muted">No candidates in talent pool.</td></tr>`}
      </tbody>
    </table></div></div>`);
  document.getElementById('btn-new-cand').onclick = () => openModal(null);
  document.querySelectorAll('[data-edit-cand]').forEach(b => b.onclick = () => openModal(cands.find(x => String(x.id) === b.dataset.editCand)));
  document.querySelectorAll('[data-del-cand]').forEach(b => b.onclick = () => AB.confirm('Remove Candidate', 'Remove from pool?', async () => {
    await AB.api.del('/agency/candidates/' + b.dataset.delCand); AB.pages.agencyTalent();
  }, true));
  document.querySelectorAll('[data-refer]').forEach(b => {
    b.onclick = () => {
      const c = cands.find(x => String(x.id) === b.dataset.refer);
      AB.openModal({
        title: `Refer ${c.full_name} to Job`,
        bodyHtml: `<form id="ref-form" class="flex-col gap-3">
          <div class="field"><label>Select Published Job *</label><select class="select" name="jobId">${jobsRes.items.map(j => `<option value="${j.id}">${AB.esc(j.title)} — ${AB.esc(j.organization_display)}</option>`).join('')}</select></div>
          <div class="field"><label>Agency Endorsement Note</label><textarea class="textarea" name="coverLetter">Recommended by our executive search team based on strong verified delivery history.</textarea></div>
        </form>`,
        footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="submit-ref">Submit Referral</button>`,
        onMount: () => {
          document.getElementById('submit-ref').onclick = async () => {
            const f = document.getElementById('ref-form');
            await AB.api.post('/agency/refer', { candidateId: Number(c.id), jobId: Number(f.jobId.value), coverLetter: f.coverLetter.value.trim() });
            AB.closeModal(); AB.toast('Candidate referred!'); AB.pages.agencyTalent();
          };
        }
      });
    };
  });
};

AB.pages.agencyPlacements = async function () {
  const data = await AB.api.get('/agency/placements');
  await AB.renderShell(`
    <div class="page-header"><div><h1>Placements &amp; ETB Commissions</h1><p>Track successful hires and commission revenue.</p></div></div>
    <div class="grid grid-3 mb-4">
      <div class="kpi-card teal"><div class="kpi-label">Confirmed Placements</div><div class="kpi-value num">${data.items.length}</div></div>
      <div class="kpi-card currency"><div class="kpi-label">Total Commissions</div><div class="kpi-value num">${AB.formatCompactMoney(data.totalCommissionEtb)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Paid Commissions</div><div class="kpi-value num">${AB.formatCompactMoney(data.paidCommissionEtb)}</div></div>
    </div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>Candidate</th><th>Job / Client</th><th>Annual Salary</th><th>Rate</th><th>Commission</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>
        ${data.items.map(p => `<tr>
          <td class="fw-600">${AB.esc(p.candidate_name)}</td>
          <td>${AB.esc(p.job_title || '—')}<div class="text-xs muted">${AB.esc(p.client_name || '')}</div></td>
          <td class="num">${AB.formatMoney(p.annual_salary_etb)}</td>
          <td class="mono">${p.commission_rate}%</td>
          <td class="num fw-700" style="color:var(--teal);">${AB.formatMoney(p.commission_amount_etb)}</td>
          <td>${AB.statusBadge(p.status)}</td>
          <td>${p.status !== 'PAID' ? `<button class="btn btn-outline btn-sm" data-mark-paid="${p.id}">Mark Paid</button>` : '—'}</td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">No placements recorded yet.</td></tr>`}
      </tbody>
    </table></div></div>`);
  document.querySelectorAll('[data-mark-paid]').forEach(b => b.onclick = async () => {
    await AB.api.patch(`/agency/placements/${b.dataset.markPaid}/status`, { status: 'PAID' });
    AB.toast('Commission marked as paid.'); AB.pages.agencyPlacements();
  });
};
