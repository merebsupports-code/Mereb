/* AddisBridge — Procurement Entity & Evaluation Committee Modules */
AB.pages.procurementTenders = async function () {
  const [tenders, cats] = await Promise.all([AB.api.get('/tenders/mine'), AB.api.get('/public/categories')]);

  const openTenderModal = (existing = null) => {
    const t = existing || {};
    const defDl = t.submission_deadline ? String(t.submission_deadline).slice(0, 16).replace(' ', 'T') : new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 16);
    AB.openModal({
      title: existing ? `Edit Tender — ${t.reference_code}` : 'Create Electronic Tender',
      size: 'lg',
      bodyHtml: `<form id="tnd-form" class="form-grid">
        <div class="field full"><label>Tender Title *</label><input class="input" name="title" required value="${AB.esc(t.title || '')}" /></div>
        <div class="field"><label>Category</label><select class="select" name="categoryId">${cats.tenderCategories.map(c => `<option value="${c.id}" ${c.id === t.category_id ? 'selected' : ''}>${AB.esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Procurement Type *</label><select class="select" name="procurementType">${['GOODS','WORKS','SERVICES','CONSULTING'].map(v => `<option value="${v}" ${v === t.procurement_type ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}</select></div>
        <div class="field"><label>Method</label><select class="select" name="procurementMethod">${['OPEN_NATIONAL','OPEN_INTERNATIONAL','RESTRICTED','DIRECT'].map(v => `<option value="${v}" ${v === t.procurement_method ? 'selected' : ''}>${AB.humanize(v)}</option>`).join('')}</select></div>
        <div class="field"><label>Region</label><select class="select" name="region">${AB.REGIONS.map(r => `<option value="${AB.esc(r)}" ${r === (t.region || 'Addis Ababa') ? 'selected' : ''}>${AB.esc(r)}</option>`).join('')}</select></div>
        <div class="field"><label>Estimated Budget (ETB) *</label><input type="number" class="input" name="estimatedBudgetEtb" required min="1" value="${t.estimated_budget_etb || ''}" /></div>
        <div class="field"><label>Bid Security (ETB)</label><input type="number" class="input" name="bidSecurityEtb" value="${t.bid_security_etb || 0}" /></div>
        <div class="field"><label>Technical Weight (%)</label><input type="number" class="input" name="technicalWeight" min="0" max="100" value="${t.technical_weight || 70}" /></div>
        <div class="field"><label>Financial Weight (%)</label><input type="number" class="input" name="financialWeight" min="0" max="100" value="${t.financial_weight || 30}" /></div>
        <div class="field"><label>Min Technical Pass (%)</label><input type="number" class="input" name="minTechnicalScore" value="${t.min_technical_score || 70}" /></div>
        <div class="field"><label>Submission Deadline *</label><input type="datetime-local" class="input" name="submissionDeadline" required value="${defDl}" /></div>
        <div class="field full"><label>Description *</label><textarea class="textarea" name="description" required>${AB.esc(t.description || '')}</textarea></div>
        <div class="field full"><label>Scope of Work</label><textarea class="textarea" name="scopeOfWork">${AB.esc(t.scope_of_work || '')}</textarea></div>
        <div class="field"><label>Status</label><select class="select" name="status">${['PUBLISHED','DRAFT','CLOSED','CANCELLED'].map(s => `<option value="${s}" ${s === (t.status || 'PUBLISHED') ? 'selected' : ''}>${AB.humanize(s)}</option>`).join('')}</select></div>
        <div class="field flex items-center" style="padding-top:22px;"><label class="flex items-center gap-2"><input type="checkbox" name="blindEvaluation" ${t.blind_evaluation ? 'checked' : ''} /> Enable Blind Evaluation (Hide Bidder Names)</label></div>
        <div class="field full"><label>Tender Bidding Document (PDF/ZIP, optional)</label><input type="file" class="input" name="docFile" accept=".pdf,.doc,.docx,.zip" /></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-tnd">${existing ? 'Save Changes' : 'Publish Tender'}</button>`,
      onMount: () => {
        document.getElementById('save-tnd').onclick = async () => {
          const f = document.getElementById('tnd-form');
          if (!f.reportValidity()) return;
          const tw = Number(f.technicalWeight.value);
          const fw = Number(f.financialWeight.value);
          if (tw + fw !== 100) return AB.toast('Technical + Financial weight must equal 100%.', 'warning');
          try {
            let documentFileId = null;
            const fi = f.querySelector('input[name="docFile"]');
            if (fi.files.length) {
              const up = await AB.api.upload(fi.files[0], 'TENDER_DOC', 'TENDER');
              documentFileId = up.id;
            }
            const payload = {
              title: f.title.value.trim(), categoryId: Number(f.categoryId.value),
              procurementType: f.procurementType.value, procurementMethod: f.procurementMethod.value,
              region: f.region.value, estimatedBudgetEtb: Number(f.estimatedBudgetEtb.value),
              bidSecurityEtb: Number(f.bidSecurityEtb.value || 0), technicalWeight: tw, financialWeight: fw,
              minTechnicalScore: Number(f.minTechnicalScore.value || 70), submissionDeadline: f.submissionDeadline.value,
              description: f.description.value.trim(), scopeOfWork: f.scopeOfWork.value.trim(),
              status: f.status.value, blindEvaluation: f.blindEvaluation.checked, documentFileId
            };
            if (existing) await AB.api.put('/tenders/' + existing.id, payload);
            else await AB.api.post('/tenders', payload);
            AB.closeModal(); AB.toast(existing ? 'Tender updated.' : 'Electronic tender published!'); AB.pages.procurementTenders();
          } catch (err) { AB.toast(err.message, 'error'); }
        };
      }
    });
  };

  await AB.renderShell(`
    <div class="page-header">
      <div><h1>Manage Electronic Tenders</h1><p>Publish tenders, oversee sealed vaults, run openings, and issue bid acceptances.</p></div>
      <div class="flex gap-2">
        <button class="btn btn-outline btn-sm" onclick="AB.api.downloadCsv('tenders')">${AB.icon('download')} Export CSV</button>
        <button class="btn btn-primary btn-sm" id="btn-new-tnd">${AB.icon('plus')} Create Tender</button>
      </div>
    </div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>Ref</th><th>Title</th><th>Budget (ETB)</th><th>Vault / Bids</th><th>Deadline</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${tenders.map(t => `<tr>
          <td class="mono text-xs">${AB.esc(t.reference_code)}</td>
          <td><a href="#/procurement/tenders/${t.id}" class="fw-600" style="color:var(--navy);">${AB.esc(t.title)}</a><div class="text-xs muted">${AB.esc(t.entity_display)} · ${AB.humanize(t.procurement_type)}</div></td>
          <td class="num fw-600">${AB.formatMoney(t.estimated_budget_etb)}</td>
          <td><span class="badge ${t.is_sealed ? 'badge-slate' : 'badge-blue'}">${t.is_sealed ? 'Sealed' : 'Opened'} · ${t.bids_count || 0}</span>${t.unanswered_qa > 0 ? `<div class="text-xs mt-1" style="color:var(--amber);">${t.unanswered_qa} Q&amp;A pending</div>` : ''}</td>
          <td class="text-xs">${AB.formatDate(t.submission_deadline)}</td>
          <td>${AB.statusBadge(t.status)}</td>
          <td><div class="flex gap-1">
            <a href="#/procurement/tenders/${t.id}" class="btn btn-primary btn-sm">Console</a>
            <button class="btn btn-ghost btn-sm" data-edit-tnd="${t.id}">${AB.icon('edit')}</button>
          </div></td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">No tenders yet.</td></tr>`}
      </tbody>
    </table></div></div>`);

  document.getElementById('btn-new-tnd').onclick = () => openTenderModal(null);
  document.querySelectorAll('[data-edit-tnd]').forEach(b => b.onclick = () => openTenderModal(tenders.find(x => String(x.id) === b.dataset.editTnd)));
};

// ================= TENDER EVALUATION, UNSEAL CEREMONY & AWARD CONSOLE =================
AB.pages.procurementConsole = async function (id) {
  const user = AB.state.user;
  const [tenderDetail, vaultData, evalPool] = await Promise.all([
    AB.api.get('/tenders/' + id),
    AB.api.get(`/tenders/${id}/bids`),
    AB.api.get(`/tenders/${id}/evaluators`)
  ]);
  const t = vaultData.tender;
  const bids = vaultData.bids || [];
  const evals = vaultData.evaluations || [];
  const canManage = user.role === 'ADMIN' || user.role === 'PROCUREMENT_ENTITY';
  const deadlinePassed = new Date(t.submission_deadline).getTime() <= Date.now();
  const myEvalRow = (evalPool.assigned || []).find(a => a.evaluator_id === user.id);

  await AB.renderShell(`
    <div class="page-header">
      <div>
        <a href="${user.role === 'EVALUATOR' ? '#/evaluator/workspace' : '#/procurement/tenders'}" class="text-xs muted">← Back</a>
        <h1 class="mt-1">${AB.esc(t.title)}</h1>
        <p><span class="mono">${AB.esc(t.reference_code)}</span> · Tech ${t.technical_weight}% / Fin ${t.financial_weight}% · Min Tech Pass ${t.min_technical_score}%</p>
      </div>
      <div class="flex gap-2 flex-wrap">
        ${AB.statusBadge(t.status)}
        ${canManage && t.is_sealed && deadlinePassed ? `<button class="btn btn-amber" id="btn-unseal">${AB.icon('unlock')} Conduct Unseal Ceremony</button>` : ''}
        ${canManage && t.status === 'UNDER_EVALUATION' ? `<button class="btn btn-primary" id="btn-finalize">${AB.icon('chart')} Finalize Evaluation &amp; Rank</button>` : ''}
        <a href="#/tenders/${t.id}" class="btn btn-outline btn-sm">Public View</a>
      </div>
    </div>

    ${user.role === 'EVALUATOR' && myEvalRow && !myEvalRow.coi_declared ? `
      <div class="callout amber mb-4 justify-between items-center flex-wrap">
        <div><strong>Conflict of Interest (COI) Declaration Required:</strong> You must declare independence before scoring bids.</div>
        <button class="btn btn-amber btn-sm" id="btn-coi">Submit COI Declaration</button>
      </div>` : ''}

    <div class="vault-box mb-4">
      <div class="flex justify-between items-center flex-wrap gap-3">
        <div>
          <div class="flex items-center gap-2">${t.is_sealed ? AB.icon('lock') : AB.icon('unlock')} <strong>${t.is_sealed ? 'AES-256-GCM Sealed Bid Vault — Confidential' : 'Formal Opening Complete — Bids Decrypted &amp; Verified'}</strong></div>
          <p class="text-xs mt-1" style="color:#cbd5e1;">
            ${t.is_sealed
              ? `Bids remain cryptographically encrypted. Prices &amp; technical proposals cannot be accessed until unsealing after deadline (${AB.formatDateTime(t.submission_deadline)}).`
              : `Unsealed bids verified via SHA-256 commitment hashes. Evaluate technically below, finalize rankings, and issue formal Letter of Award.`}
          </p>
        </div>
        ${tenderDetail.openingRecord ? `<div style="text-align:right;"><span class="badge badge-teal">${tenderDetail.openingRecord.verified_bids}/${tenderDetail.openingRecord.total_bids} SHA-256 Verified</span><div class="hash-chip mt-1">${AB.esc(tenderDetail.openingRecord.opening_hash.slice(0, 26))}…</div></div>` : ''}
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header"><h3>${t.is_sealed ? 'Deposited Sealed Envelopes' : 'Evaluation Comparison Matrix'} (${bids.length})</h3></div>
      <div class="table-wrap"><table class="data-table">
        <thead>
          ${t.is_sealed
            ? `<tr><th>Receipt</th><th>Bidder</th><th>Ciphertext Preview</th><th>SHA-256 Hash</th><th>Submitted</th><th>Status</th></tr>`
            : `<tr><th>Rank</th><th>Bidder / Receipt</th><th>Integrity</th><th>Bid Price (ETB)</th><th>Tech Score</th><th>Fin Score</th><th>Combined</th><th>Status</th><th>Action</th></tr>`}
        </thead>
        <tbody>
          ${bids.map(b => t.is_sealed ? `
            <tr>
              <td class="mono text-xs fw-600">${AB.esc(b.receipt_code)}</td>
              <td class="fw-600">${AB.esc(b.supplier_display)}</td>
              <td class="mono text-xs muted">${AB.esc(b.ciphertext_preview || '')}…</td>
              <td class="mono text-xs">${AB.esc((b.bid_hash || '').slice(0, 20))}…</td>
              <td class="text-xs">${AB.formatDateTime(b.submitted_at)}</td>
              <td>${AB.statusBadge(b.status)}</td>
            </tr>` : `
            <tr>
              <td class="fw-700">${b.rank_position ? '#' + b.rank_position : '—'}</td>
              <td><div class="fw-600">${AB.esc(b.supplier_display)}</div><div class="mono text-xs muted">${AB.esc(b.receipt_code)} · ${b.delivery_timeline_days || '—'}d</div></td>
              <td>${b.integrity_verified ? `<span class="badge badge-green">✓ SHA-256</span>` : `<span class="badge badge-red">⚠ Tampered</span>`}</td>
              <td class="num fw-700">${AB.formatMoney(b.financial_amount_etb)}</td>
              <td class="mono">${b.technical_score != null ? b.technical_score : '—'}</td>
              <td class="mono">${b.financial_score != null ? b.financial_score : '—'}</td>
              <td class="mono fw-700" style="color:var(--teal);">${b.combined_score != null ? b.combined_score : '—'}</td>
              <td>${AB.statusBadge(b.status)}</td>
              <td>
                <div class="flex gap-1 flex-wrap">
                  ${b.attachment_file_id ? `<a class="btn btn-ghost btn-sm" href="${AB.api.downloadUrl(b.attachment_file_id)}" target="_blank">${AB.icon('download')}</a>` : ''}
                  ${t.status === 'UNDER_EVALUATION' ? `<button class="btn btn-outline btn-sm" data-score-bid="${b.id}">Score</button>` : ''}
                  ${canManage && t.status === 'EVALUATED' && b.status === 'EVALUATED_QUALIFIED' ? `<button class="btn btn-primary btn-sm" data-award-bid="${b.id}">Award</button>` : ''}
                </div>
              </td>
            </tr>`).join('') || `<tr><td colspan="9" class="muted">No bids submitted yet.</td></tr>`}
        </tbody>
      </table></div>
    </div>

    <div class="grid grid-2 gap-4">
      <div class="card">
        <div class="card-header">
          <h3>Evaluation Committee (${(evalPool.assigned || []).length})</h3>
          ${canManage ? `<button class="btn btn-outline btn-sm" id="btn-assign-eval">${AB.icon('plus')} Assign</button>` : ''}
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Member</th><th>Role</th><th>COI</th></tr></thead>
          <tbody>
            ${(evalPool.assigned || []).map(a => `<tr><td><div class="fw-600">${AB.esc(a.full_name)}</div><div class="text-xs muted">${AB.esc(a.email)}</div></td><td class="text-xs">${AB.esc(a.role_title)}</td><td>${a.coi_declared ? (a.coi_has_conflict ? `<span class="badge badge-red">Conflict</span>` : `<span class="badge badge-green">Cleared</span>`) : `<span class="badge badge-amber">Pending</span>`}</td></tr>`).join('') || `<tr><td colspan="3" class="muted">No evaluators assigned yet.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Submitted Committee Scores (${evals.length})</h3></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Evaluator</th><th>Bid ID</th><th>Tech Score</th><th>Rec.</th></tr></thead>
          <tbody>
            ${evals.map(e => `<tr><td class="fw-600 text-xs">${AB.esc(e.evaluator_name)}</td><td class="mono text-xs">#${e.bid_id}</td><td class="mono fw-700">${e.technical_score}</td><td>${AB.statusBadge(e.recommendation)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">No scores submitted yet.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    ${canManage && (tenderDetail.clarifications || []).length ? `
      <div class="card mt-4">
        <h3 class="mb-3">Answer Clarification Questions</h3>
        ${tenderDetail.clarifications.map(q => `
          <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius);margin-bottom:8px;">
            <div class="text-sm fw-600">Q (${AB.esc(q.asked_by_label)}): ${AB.esc(q.question)}</div>
            ${q.answer ? `<div class="text-sm mt-1" style="color:var(--teal);">A: ${AB.esc(q.answer)}</div>` : `<button class="btn btn-outline btn-sm mt-2" data-answer-qa="${q.id}">Post Official Answer</button>`}
          </div>`).join('')}
      </div>` : ''}`);

  const unsealBtn = document.getElementById('btn-unseal');
  if (unsealBtn) unsealBtn.onclick = () => AB.confirm(
    'Conduct Formal Bid Opening Ceremony',
    'This permanently decrypts all AES-256-GCM sealed bids, verifies every SHA-256 commitment hash, logs an immutable ceremony record, and notifies every bidder.',
    async () => {
      try {
        const res = await AB.api.post(`/tenders/${id}/unseal`, { notes: 'Electronic opening ceremony completed via AddisBridge console.' });
        AB.toast(`Unsealed ${res.totalBids} bids (${res.verifiedBids} passed SHA-256 integrity check).`);
        AB.pages.procurementConsole(id);
      } catch (err) { AB.toast(err.message, 'error'); }
    }
  );

  const finBtn = document.getElementById('btn-finalize');
  if (finBtn) finBtn.onclick = async () => {
    try {
      await AB.api.post(`/tenders/${id}/finalize-evaluation`);
      AB.toast('Evaluation finalized! Combined weighted scores and rankings calculated.');
      AB.pages.procurementConsole(id);
    } catch (err) { AB.toast(err.message, 'error'); }
  };

  const coiBtn = document.getElementById('btn-coi');
  if (coiBtn) coiBtn.onclick = () => AB.openModal({
    title: 'Conflict of Interest Declaration',
    size: 'sm',
    bodyHtml: `<form id="coi-form" class="flex-col gap-3">
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="hasConflict" /> I have a financial or personal conflict of interest with any bidder.</label>
      <div class="field"><label>Notes</label><textarea class="textarea" name="notes" placeholder="Optional declaration statement..."></textarea></div>
    </form>`,
    footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-coi">Submit Declaration</button>`,
    onMount: () => {
      document.getElementById('save-coi').onclick = async () => {
        const f = document.getElementById('coi-form');
        await AB.api.post(`/bids/tenders/${id}/coi`, { hasConflict: f.hasConflict.checked, notes: f.notes.value.trim() });
        AB.closeModal(); AB.toast('COI declaration recorded.'); AB.pages.procurementConsole(id);
      };
    }
  });

  const assignBtn = document.getElementById('btn-assign-eval');
  if (assignBtn) assignBtn.onclick = () => AB.openModal({
    title: 'Assign Evaluation Committee Member',
    size: 'sm',
    bodyHtml: `<form id="ev-assign-form" class="flex-col gap-3">
      <div class="field"><label>Evaluator</label><select class="select" name="evaluatorId">${(evalPool.available || []).map(u => `<option value="${u.id}">${AB.esc(u.full_name)} (${AB.esc(u.email)})</option>`).join('')}</select></div>
      <div class="field"><label>Committee Role</label><input class="input" name="roleTitle" value="Technical Evaluator" /></div>
    </form>`,
    footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-assign">Assign</button>`,
    onMount: () => {
      document.getElementById('save-assign').onclick = async () => {
        const f = document.getElementById('ev-assign-form');
        await AB.api.post(`/tenders/${id}/evaluators`, { evaluatorId: Number(f.evaluatorId.value), roleTitle: f.roleTitle.value.trim() });
        AB.closeModal(); AB.toast('Evaluator assigned.'); AB.pages.procurementConsole(id);
      };
    }
  });

  document.querySelectorAll('[data-score-bid]').forEach(btn => {
    btn.onclick = () => {
      const b = bids.find(x => String(x.id) === btn.dataset.scoreBid);
      AB.openModal({
        title: `Evaluate Bid — ${b.supplier_display}`,
        bodyHtml: `
          <div class="mb-3 text-sm" style="padding:12px;background:var(--bg);border-radius:var(--radius);">
            <div><strong>Proposed Amount:</strong> ${AB.formatMoney(b.financial_amount_etb)} · Delivery: ${b.delivery_timeline_days || '—'} days</div>
            <p class="muted mt-2" style="white-space:pre-wrap;">${AB.esc(b.technical_proposal || '')}</p>
          </div>
          <form id="score-form" class="form-grid">
            <div class="field"><label>Technical Score (0–100) *</label><input type="number" step="0.5" min="0" max="100" class="input" name="technicalScore" required value="85" /></div>
            <div class="field"><label>Recommendation</label><select class="select" name="recommendation"><option value="QUALIFIED">Qualified</option><option value="CONDITIONALLY_QUALIFIED">Conditionally Qualified</option><option value="DISQUALIFIED">Disqualified</option></select></div>
            <div class="field full"><label>Evaluation Justification *</label><textarea class="textarea" name="comments" required placeholder="Document technical strengths, compliance gaps, and risk notes..."></textarea></div>
          </form>`,
        footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="save-score">Submit Score</button>`,
        onMount: () => {
          document.getElementById('save-score').onclick = async () => {
            const f = document.getElementById('score-form');
            if (!f.reportValidity()) return;
            try {
              await AB.api.post('/bids/evaluations', {
                bidId: Number(b.id), technicalScore: Number(f.technicalScore.value),
                comments: f.comments.value.trim(), recommendation: f.recommendation.value
              });
              AB.closeModal(); AB.toast('Evaluation score saved.'); AB.pages.procurementConsole(id);
            } catch (err) { AB.toast(err.message, 'error'); }
          };
        }
      });
    };
  });

  document.querySelectorAll('[data-award-bid]').forEach(btn => {
    btn.onclick = () => {
      const b = bids.find(x => String(x.id) === btn.dataset.awardBid);
      AB.openModal({
        title: `Issue Bid Acceptance & Award — ${b.supplier_display}`,
        bodyHtml: `
          <div class="callout teal mb-3">${AB.icon('award')}<div>Awarding at <strong>${AB.formatMoney(b.financial_amount_etb)}</strong> will issue a cryptographic Letter of Award, notify all bidders, and generate a procurement contract with 3 payment milestones.</div></div>
          <form id="award-form" class="flex-col gap-3">
            <div class="field"><label>Evaluation Award Justification *</label><textarea class="textarea" name="justification" required>Highest combined weighted score (${b.combined_score}%) with full technical compliance and competitive ETB pricing.</textarea></div>
            <div class="field"><label>Standstill Period (Days)</label><input type="number" class="input" name="standstillDays" value="7" min="0" max="30" /></div>
          </form>`,
        footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="confirm-award">Issue Official Award</button>`,
        onMount: () => {
          document.getElementById('confirm-award').onclick = async () => {
            const f = document.getElementById('award-form');
            const res = await AB.api.post(`/tenders/${id}/award`, {
              bidId: Number(b.id), justification: f.justification.value.trim(), standstillDays: Number(f.standstillDays.value || 7)
            });
            AB.closeModal(); AB.toast(`Tender awarded! Ref: ${res.awardReference} · Contract: ${res.contractCode}`);
            AB.pages.procurementConsole(id);
          };
        }
      });
    };
  });

  document.querySelectorAll('[data-answer-qa]').forEach(btn => {
    btn.onclick = () => AB.openModal({
      title: 'Publish Official Clarification Answer',
      size: 'sm',
      bodyHtml: `<textarea class="textarea" id="qa-ans-text" placeholder="Type official response visible to all bidders..."></textarea>`,
      footerHtml: `<button class="btn btn-outline" onclick="AB.closeModal()">Cancel</button><button class="btn btn-primary" id="qa-ans-save">Publish Answer</button>`,
      onMount: () => {
        document.getElementById('qa-ans-save').onclick = async () => {
          await AB.api.post(`/tenders/${id}/clarifications/${btn.dataset.answerQa}/answer`, { answer: document.getElementById('qa-ans-text').value.trim() });
          AB.closeModal(); AB.toast('Answer published.'); AB.pages.procurementConsole(id);
        };
      }
    });
  });
};

AB.pages.evaluatorWorkspace = async function () {
  const assigned = await AB.api.get('/tenders/assigned');
  await AB.renderShell(`
    <div class="page-header"><div><h1>Evaluation Committee Workspace</h1><p>Tenders assigned to you for independent technical &amp; compliance scoring.</p></div></div>
    <div class="card"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>Ref</th><th>Tender</th><th>Role</th><th>COI</th><th>Bids Scored</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>
        ${assigned.map(t => `<tr>
          <td class="mono text-xs">${AB.esc(t.reference_code)}</td>
          <td><strong>${AB.esc(t.title)}</strong><div class="text-xs muted">${AB.esc(t.entity_display)}</div></td>
          <td class="text-xs">${AB.esc(t.role_title)}</td>
          <td>${t.coi_declared ? `<span class="badge badge-green">Declared</span>` : `<span class="badge badge-amber">Required</span>`}</td>
          <td class="mono">${t.my_scores_count} / ${t.bids_count}</td>
          <td>${AB.statusBadge(t.status)}</td>
          <td><a href="#/procurement/tenders/${t.id}" class="btn btn-primary btn-sm">Open Scoring</a></td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">No tenders assigned to your committee profile yet.</td></tr>`}
      </tbody>
    </table></div></div>`);
};

AB.pages.procurementContracts = async function () {
  const contracts = await AB.api.get('/tenders/contracts');
  const isSupplier = AB.state.user.role === 'SUPPLIER';
  await AB.renderShell(`
    <div class="page-header"><div><h1>${isSupplier ? 'Awarded Procurement Contracts' : 'Procurement Contracts &amp; Milestones'}</h1><p>Track accepted Letters of Award, bonds, and payment milestone delivery.</p></div></div>
    ${contracts.length ? contracts.map(c => `
      <div class="card mb-4">
        <div class="flex justify-between items-start flex-wrap gap-3">
          <div>
            <div class="flex items-center gap-2 flex-wrap"><strong>${AB.esc(c.title)}</strong> <span class="mono text-xs muted">${AB.esc(c.contract_code)}</span> ${AB.statusBadge(c.status)}</div>
            <div class="text-sm muted mt-1">${AB.esc(c.entity_org)} → <strong>${AB.esc(c.supplier_org)}</strong> · ${AB.formatDate(c.start_date)} to ${AB.formatDate(c.end_date)}</div>
            <div class="text-sm mt-1">Value: <strong class="num" style="color:var(--teal);">${AB.formatMoney(c.contract_value_etb)}</strong> · Perf. Bond: <span class="num">${AB.formatMoney(c.performance_bond_etb)}</span></div>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-outline btn-sm" data-view-letter="${c.id}">${AB.icon('award')} Award Letter</button>
            ${isSupplier && !c.supplier_accepted ? `<button class="btn btn-primary btn-sm" data-accept-pc="${c.id}">Accept Award &amp; Contract</button>` : ''}
          </div>
        </div>
        <div class="mt-3">
          <div class="flex justify-between text-xs muted mb-1"><span>Contract Completion</span><span class="fw-700">${c.progress_percent}%</span></div>
          <div class="progress"><span style="width:${c.progress_percent}%;"></span></div>
        </div>
        <div class="table-wrap mt-3"><table class="data-table">
          <thead><tr><th>Milestone</th><th>Due</th><th>Amount (ETB)</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${(c.milestones || []).map(m => `<tr>
              <td><div class="fw-600">${AB.esc(m.title)}</div><div class="text-xs muted">${AB.esc(m.supplier_notes || m.description || '')}</div></td>
              <td class="text-xs">${AB.formatDate(m.due_date)}</td>
              <td class="num fw-600">${AB.formatMoney(m.amount_etb)}</td>
              <td>${AB.statusBadge(m.status)}</td>
              <td>
                ${isSupplier && m.status !== 'VERIFIED' ? `<button class="btn btn-outline btn-sm" data-ms-id="${m.id}" data-ms-st="IN_PROGRESS">Mark Delivered</button>` : ''}
                ${!isSupplier && m.status !== 'VERIFIED' ? `<button class="btn btn-primary btn-sm" data-ms-id="${m.id}" data-ms-st="VERIFIED">Verify Complete</button>` : ''}
              </td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`).join('') : AB.emptyState('award', 'No procurement contracts yet', 'Contracts are automatically created once a tender award is issued.')}`);

  document.querySelectorAll('[data-view-letter]').forEach(btn => {
    btn.onclick = () => {
      const c = contracts.find(x => String(x.id) === btn.dataset.viewLetter);
      AB.openModal({
        title: `Official Letter of Award — ${c.award_reference}`,
        size: 'lg',
        bodyHtml: `<div class="letter-paper">${AB.esc(c.acceptance_letter_text)}</div><div class="mt-3 text-xs muted">SHA-256 Award Hash: <span class="hash-chip">${AB.esc(c.award_hash)}</span></div>`,
        footerHtml: `<button class="btn btn-outline" onclick="window.print()">${AB.icon('printer')} Print</button><button class="btn btn-primary" onclick="AB.closeModal()">Close</button>`
      });
    };
  });
  document.querySelectorAll('[data-accept-pc]').forEach(btn => btn.onclick = async () => {
    await AB.api.post(`/tenders/contracts/${btn.dataset.acceptPc}/accept`);
    AB.toast('Award and contract accepted!'); AB.pages.procurementContracts();
  });
  document.querySelectorAll('[data-ms-id]').forEach(btn => btn.onclick = async () => {
    await AB.api.patch(`/tenders/milestones/${btn.dataset.msId}`, { status: btn.dataset.msSt, notes: 'Updated via portal.' });
    AB.toast('Milestone updated.'); AB.pages.procurementContracts();
  });
};
