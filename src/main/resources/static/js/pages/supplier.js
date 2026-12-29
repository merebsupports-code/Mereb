/* AddisBridge — Supplier / Contractor Modules */
AB.pages.supplierBids = async function () {
  const bids = await AB.api.get('/bids/mine');
  await AB.renderShell(`
    <div class="page-header">
      <div><h1>My Sealed Bids &amp; Award Notices</h1><p>Cryptographic receipts for your AES-256-GCM sealed electronic submissions.</p></div>
      <a href="#/tenders?status=PUBLISHED" class="btn btn-amber btn-sm">${AB.icon('lock')} Browse Open Tenders</a>
    </div>
    ${bids.length ? `<div class="flex-col gap-3">${bids.map(b => `
      <div class="card">
        <div class="flex justify-between items-start flex-wrap gap-3">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <a href="#/tenders/${b.tender_id}" class="fw-700" style="font-size:16px;color:var(--navy);">${AB.esc(b.tender_title)}</a>
              ${AB.statusBadge(b.status)}
              ${b.integrity_verified === true ? `<span class="badge badge-green">✓ SHA-256 Verified</span>` : ''}
            </div>
            <div class="text-sm muted mt-1">${AB.esc(b.entity_display)} · <span class="mono">${AB.esc(b.tender_ref)}</span> · Receipt <span class="mono fw-600">${AB.esc(b.receipt_code)}</span> (Rev ${b.revision_number})</div>
            <div class="mt-2"><span class="text-xs muted">SHA-256 Commitment:</span> <span class="hash-chip">${AB.esc((b.bid_hash || '').slice(0, 36))}…</span></div>
            ${b.combined_score != null ? `<div class="flex gap-3 mt-2 text-xs"><span>Tech: <strong>${b.technical_score}</strong></span><span>Fin: <strong>${b.financial_score}</strong></span><span style="color:var(--teal);">Combined: <strong>${b.combined_score}%</strong></span><span>Rank: <strong>#${b.rank_position || '—'}</strong></span></div>` : ''}
          </div>
          <div style="text-align:right;" class="flex-col gap-2 items-end">
            ${b.is_unsealed && b.financial_amount_etb ? `<div class="fw-700 num" style="font-size:16px;">${AB.formatMoney(b.financial_amount_etb)}</div>` : `<span class="badge badge-slate">${AB.icon('lock')} Price Sealed</span>`}
            <div class="flex gap-1">
              ${b.award_reference ? `<button class="btn btn-primary btn-sm" data-award-view="${b.id}">${AB.icon('award')} Award Letter</button>` : ''}
              ${b.is_sealed && b.status === 'SEALED_SUBMITTED' ? `<a href="#/tenders/${b.tender_id}" class="btn btn-outline btn-sm">Revise</a><button class="btn btn-outline btn-sm" data-withdraw-bid="${b.id}" style="color:var(--red);">Withdraw</button>` : ''}
            </div>
          </div>
        </div>
      </div>`).join('')}</div>` : AB.emptyState('lock', 'No bids submitted yet', 'Browse open tenders and deposit an AES-256-GCM encrypted sealed bid.', `<a href="#/tenders?status=PUBLISHED" class="btn btn-amber btn-sm">Browse Tenders</a>`)}`);

  document.querySelectorAll('[data-withdraw-bid]').forEach(btn => {
    btn.onclick = () => AB.confirm('Withdraw Sealed Bid', 'Withdraw your sealed bid prior to the submission deadline?', async () => {
      await AB.api.post(`/bids/${btn.dataset.withdrawBid}/withdraw`);
      AB.toast('Bid withdrawn.'); AB.pages.supplierBids();
    }, true);
  });
  document.querySelectorAll('[data-award-view]').forEach(btn => {
    btn.onclick = () => {
      const b = bids.find(x => String(x.id) === btn.dataset.awardView);
      AB.openModal({
        title: `Official Letter of Acceptance — ${b.award_reference}`,
        size: 'lg',
        bodyHtml: `<div class="letter-paper">${AB.esc(b.acceptance_letter_text)}</div><div class="mt-3 text-xs muted">SHA-256 Award Hash: <span class="hash-chip">${AB.esc(b.award_hash)}</span></div>`,
        footerHtml: `<button class="btn btn-outline" onclick="window.print()">${AB.icon('printer')} Print</button><a href="#/supplier/contracts" class="btn btn-primary" onclick="AB.closeModal()">View Contract</a>`
      });
    };
  });
};
