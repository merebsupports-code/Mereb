/* AddisBridge — Authenticated Workspace Shell & Role Dashboard Home */
AB.navItemsForRole = function (role) {
  const common = [
    { group: 'Overview', items: [
      { hash: '#/dashboard', icon: 'home', label: 'Dashboard' },
      { hash: '#/jobs', icon: 'briefcase', label: 'Browse Jobs' },
      { hash: '#/tenders', icon: 'gavel', label: 'Browse Tenders' }
    ]}
  ];

  const roleGroups = {
    JOB_SEEKER: [
      { group: 'Career & Employment', items: [
        { hash: '#/seeker/applications', icon: 'clipboard', label: 'My Applications' },
        { hash: '#/seeker/employment', icon: 'file', label: 'Offers, Contracts & Pay' },
        { hash: '#/saved', icon: 'bookmark', label: 'Saved Items' }
      ]}
    ],
    EMPLOYER: [
      { group: 'Recruitment & HR', items: [
        { hash: '#/employer/jobs', icon: 'briefcase', label: 'Manage Jobs' },
        { hash: '#/employer/applicants', icon: 'users', label: 'Applicants & Offers' },
        { hash: '#/employer/hr', icon: 'wallet', label: 'Employment, Leave & Payroll' }
      ]}
    ],
    RECRUITMENT_AGENCY: [
      { group: 'Agency Operations', items: [
        { hash: '#/agency/clients', icon: 'building', label: 'Client Organizations' },
        { hash: '#/agency/talent', icon: 'users', label: 'Talent Pool & Referrals' },
        { hash: '#/agency/placements', icon: 'wallet', label: 'Placements & Commissions' },
        { hash: '#/employer/jobs', icon: 'briefcase', label: 'Posted Mandates' },
        { hash: '#/employer/applicants', icon: 'clipboard', label: 'Applicants Pipeline' }
      ]}
    ],
    PROCUREMENT_ENTITY: [
      { group: 'E-Bidding & Procurement', items: [
        { hash: '#/procurement/tenders', icon: 'gavel', label: 'Manage Tenders' },
        { hash: '#/procurement/contracts', icon: 'award', label: 'Contracts & Milestones' }
      ]}
    ],
    EVALUATOR: [
      { group: 'Committee Evaluation', items: [
        { hash: '#/evaluator/workspace', icon: 'clipboard', label: 'Assigned Tenders' }
      ]}
    ],
    SUPPLIER: [
      { group: 'Bidding & Contracts', items: [
        { hash: '#/supplier/bids', icon: 'lock', label: 'My Sealed Bids' },
        { hash: '#/supplier/contracts', icon: 'award', label: 'Awarded Contracts' },
        { hash: '#/saved', icon: 'bookmark', label: 'Saved Tenders' }
      ]}
    ],
    ADMIN: [
      { group: 'Recruitment & Procurement', items: [
        { hash: '#/employer/jobs', icon: 'briefcase', label: 'All Jobs' },
        { hash: '#/procurement/tenders', icon: 'gavel', label: 'All Tenders' },
        { hash: '#/procurement/contracts', icon: 'award', label: 'Procurement Contracts' },
        { hash: '#/employer/hr', icon: 'wallet', label: 'Employment & Payroll' }
      ]},
      { group: 'System Administration', items: [
        { hash: '#/admin/users', icon: 'users', label: 'Users Management' },
        { hash: '#/admin/verifications', icon: 'shield', label: 'Org Verifications' },
        { hash: '#/admin/settings', icon: 'settings', label: 'Categories & FX Settings' },
        { hash: '#/admin/audit', icon: 'database', label: 'Audit Chain & Backup' }
      ]}
    ]
  };

  const tail = [
    { group: 'Workspace', items: [
      { hash: '#/reports', icon: 'chart', label: 'Analytics & Reports' },
      { hash: '#/notifications', icon: 'bell', label: 'Notifications' },
      { hash: '#/profile', icon: 'user', label: 'Profile & Security' }
    ]}
  ];

  return [...common, ...(roleGroups[role] || []), ...tail];
};

AB.renderShell = async function (innerHtml) {
  const user = AB.state.user;
  if (!user) { location.hash = '#/login'; return; }
  const activeHash = location.hash.split('?')[0] || '#/dashboard';
  const navGroups = AB.navItemsForRole(user.role);

  let notifCount = 0;
  try {
    const n = await AB.api.get('/notifications');
    notifCount = n.unreadCount || 0;
    AB.state.notifications = n.items || [];
  } catch { /* ignore */ }

  document.getElementById('app').innerHTML = `
    <div class="shell">
      <div class="sidebar-backdrop" id="sb-backdrop"></div>
      <aside class="sidebar" id="ab-sidebar">
        <div class="sidebar-head">
          <a href="#/" class="brand">
            <span class="brand-mark" style="background:rgba(13,148,136,0.22);"><svg width="18" height="18" viewBox="0 0 64 64" fill="none"><path d="M10 46L26 18L37 36L44 24L54 46H10Z" fill="#2dd4bf"/><circle cx="46" cy="16" r="6" fill="#f59e0b"/></svg></span>
            <span>AddisBridge<span class="brand-sub" style="color:#5eead4;">${AB.esc(AB.ROLE_LABELS[user.role] || user.role)}</span></span>
          </a>
        </div>
        <nav class="sidebar-nav">
          ${navGroups.map(g => `
            <div class="nav-group-label">${AB.esc(g.group)}</div>
            ${g.items.map(it => {
              const isAct = activeHash === it.hash || (it.hash !== '#/dashboard' && activeHash.startsWith(it.hash + '/'));
              return `<a href="${it.hash}" class="nav-item ${isAct ? 'active' : ''}">${AB.icon(it.icon)}<span>${AB.esc(it.label)}</span></a>`;
            }).join('')}
          `).join('')}
        </nav>
        <div class="sidebar-foot">
          <div class="flex items-center justify-between">
            <span class="truncate fw-600" style="color:#e2e8f0;">${AB.esc(user.organization_name || user.full_name)}</span>
          </div>
          <div class="flex items-center justify-between mt-2">
            <a href="/swagger-ui.html" target="_blank" style="color:#5eead4;font-size:11.5px;">OpenAPI Docs</a>
            <button class="btn btn-ghost btn-sm" id="sb-logout" style="color:#cbd5e1;padding:4px 8px;">${AB.icon('logout')} Sign out</button>
          </div>
        </div>
      </aside>
      <div class="main-wrap">
        <header class="topbar">
          <div class="flex items-center gap-3 flex-1">
            <button class="btn btn-ghost btn-icon mobile-toggle" id="sb-toggle" aria-label="Toggle menu">${AB.icon('menu')}</button>
            <div class="topbar-search">
              ${AB.icon('search')}
              <input class="input" id="global-quick-search" placeholder="Search jobs or tenders and press Enter..." />
            </div>
          </div>
          <div class="flex items-center gap-3" style="position:relative;">
            ${AB.currencySelect()}
            <button class="btn btn-ghost btn-icon" id="notif-bell" style="position:relative;" aria-label="Notifications">
              ${AB.icon('bell')}
              ${notifCount > 0 ? `<span style="position:absolute;top:4px;right:4px;min-width:16px;height:16px;border-radius:99px;background:var(--red);color:#fff;font-size:10px;font-weight:700;display:grid;place-items:center;padding:0 4px;">${notifCount}</span>` : ''}
            </button>
            <div id="notif-popover-slot"></div>
            <a href="#/profile" class="flex items-center gap-2" style="text-decoration:none;color:inherit;">
              <div class="avatar">${AB.esc(user.avatar_initials || 'AB')}</div>
              <div style="line-height:1.2;display:none;" class="desktop-user-meta">
                <div class="text-sm fw-600">${AB.esc(user.full_name)}</div>
                <div class="text-xs muted">${AB.esc(AB.ROLE_LABELS[user.role] || user.role)}</div>
              </div>
            </a>
          </div>
        </header>
        <main class="content">
          ${user.verification_status === 'PENDING_VERIFICATION' ? `<div class="callout amber mb-4">${AB.icon('shield')}<div><strong>Verification Pending:</strong> Your organization account is awaiting administrator review. You can browse opportunities and update your profile documents now.</div></div>` : ''}
          ${innerHtml}
        </main>
      </div>
    </div>`;

  // Show user meta on wider screens
  if (window.innerWidth >= 900) {
    document.querySelectorAll('.desktop-user-meta').forEach(el => el.style.display = 'block');
  }

  AB.mountCurrencySwitch();

  const sb = document.getElementById('ab-sidebar');
  const bd = document.getElementById('sb-backdrop');
  document.getElementById('sb-toggle').onclick = () => { sb.classList.toggle('open'); bd.classList.toggle('open'); };
  bd.onclick = () => { sb.classList.remove('open'); bd.classList.remove('open'); };

  document.getElementById('sb-logout').onclick = async () => {
    try { await AB.api.post('/auth/logout'); } catch { /* ignore */ }
    AB.api.setToken(null);
    AB.state.user = null;
    AB.toast('Signed out cleanly.');
    location.hash = '#/';
  };

  document.getElementById('global-quick-search').onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.value.trim()) {
      const q = e.target.value.trim();
      const target = ['SUPPLIER', 'PROCUREMENT_ENTITY', 'EVALUATOR'].includes(user.role) ? 'tenders' : 'jobs';
      location.hash = `#/${target}?q=${encodeURIComponent(q)}`;
    }
  };

  document.getElementById('notif-bell').onclick = (e) => {
    e.stopPropagation();
    const slot = document.getElementById('notif-popover-slot');
    if (slot.innerHTML) { slot.innerHTML = ''; return; }
    const items = (AB.state.notifications || []).slice(0, 6);
    slot.innerHTML = `
      <div class="popover">
        <div class="flex justify-between items-center" style="padding:12px 14px;border-bottom:1px solid var(--border);">
          <strong class="text-sm">Notifications (${notifCount} unread)</strong>
          <button class="btn btn-ghost btn-sm" id="pop-mark-all">Mark all read</button>
        </div>
        ${items.map(n => `
          <div class="popover-item ${n.is_read ? '' : 'unread'}" data-nid="${n.id}" data-link="${AB.esc(n.link_hash || '#/notifications')}">
            <div class="text-sm fw-600">${AB.esc(n.title)}</div>
            <div class="text-xs muted mt-1">${AB.esc(n.message)}</div>
          </div>`).join('') || `<div style="padding:20px;" class="text-sm muted">No notifications yet.</div>`}
        <div style="padding:10px;text-align:center;"><a href="#/notifications" class="text-xs fw-600">View All Notifications →</a></div>
      </div>`;
    document.getElementById('pop-mark-all').onclick = async () => {
      await AB.api.post('/notifications/read-all');
      AB.route();
    };
    slot.querySelectorAll('[data-nid]').forEach(el => {
      el.onclick = async () => {
        await AB.api.patch(`/notifications/${el.dataset.nid}/read`);
        location.hash = el.dataset.link;
      };
    });
  };
};

AB.pages.dashboardHome = async function () {
  const user = AB.state.user;
  const data = await AB.api.get('/analytics/dashboard');
  const kpiCards = data.kpis.map(k => {
    const val = k.tone === 'currency' ? AB.formatCompactMoney(k.value) : Number(k.value || 0).toLocaleString('en-US');
    return `
      <div class="kpi-card ${AB.esc(k.tone)}">
        <div class="kpi-label">${AB.esc(k.label)}</div>
        <div class="kpi-value num">${AB.esc(val)}</div>
        <div class="kpi-sub">${AB.esc(k.subtitle)}</div>
      </div>`;
  }).join('');

  const quickActions = {
    ADMIN: `<a href="#/admin/verifications" class="btn btn-amber btn-sm">Review Verifications</a><a href="#/admin/audit" class="btn btn-primary btn-sm">Verify Audit Chain</a>`,
    EMPLOYER: `<a href="#/employer/jobs" class="btn btn-primary btn-sm">${AB.icon('plus')} Post Job</a><a href="#/employer/hr" class="btn btn-outline btn-sm">Run ETB Payroll</a>`,
    RECRUITMENT_AGENCY: `<a href="#/agency/talent" class="btn btn-primary btn-sm">${AB.icon('plus')} Refer Candidate</a><a href="#/agency/clients" class="btn btn-outline btn-sm">Manage Clients</a>`,
    PROCUREMENT_ENTITY: `<a href="#/procurement/tenders" class="btn btn-primary btn-sm">${AB.icon('plus')} Create Tender</a><a href="#/procurement/contracts" class="btn btn-outline btn-sm">Contracts</a>`,
    EVALUATOR: `<a href="#/evaluator/workspace" class="btn btn-primary btn-sm">Open Assigned Tenders</a>`,
    SUPPLIER: `<a href="#/tenders?status=PUBLISHED" class="btn btn-amber btn-sm">${AB.icon('lock')} Browse Open Tenders</a><a href="#/supplier/bids" class="btn btn-outline btn-sm">My Sealed Bids</a>`,
    JOB_SEEKER: `<a href="#/jobs" class="btn btn-primary btn-sm">${AB.icon('search')} Find Jobs</a><a href="#/seeker/employment" class="btn btn-outline btn-sm">Offers &amp; Contracts</a>`
  }[user.role] || '';

  const inner = `
    <div class="page-header">
      <div>
        <h1>Welcome, ${AB.esc(user.full_name)}</h1>
        <p>${AB.esc(user.organization_name ? user.organization_name + ' · ' : '')}${AB.esc(AB.ROLE_LABELS[user.role])} Workspace · Display Currency: <strong>${AB.DISPLAY_CURRENCY}</strong></p>
      </div>
      <div class="flex gap-2 flex-wrap">${quickActions}</div>
    </div>

    <div class="grid grid-4 mb-6">${kpiCards}</div>

    <div class="grid grid-2 mb-6">
      <div class="card">
        <div class="card-header"><h3>Tender Budget by Procurement Type (${AB.DISPLAY_CURRENCY})</h3></div>
        ${AB.renderBarChart(data.charts.tenderBudgetByType, { color: '#0f766e', isCurrency: true })}
      </div>
      <div class="card">
        <div class="card-header"><h3>Tenders by Lifecycle Stage</h3></div>
        ${AB.renderDonutChart(data.charts.tendersByStatus)}
      </div>
    </div>

    <div class="grid grid-2 mb-6">
      <div class="card">
        <div class="card-header"><h3>Job Vacancies by Region</h3></div>
        ${AB.renderBarChart(data.charts.jobsByRegion, { color: '#1d4ed8' })}
      </div>
      <div class="card">
        <div class="card-header"><h3>Recent Security &amp; Activity Events</h3><a href="#/reports" class="text-xs fw-600">Export Reports →</a></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Action</th><th>Entity</th><th>Time</th></tr></thead>
            <tbody>
              ${(data.recentActivity || []).map(a => `
                <tr>
                  <td><span class="mono text-xs fw-600">${AB.esc(a.action)}</span></td>
                  <td class="text-xs muted">${AB.esc(a.entity_type || '—')} #${AB.esc(a.entity_id || '')}</td>
                  <td class="text-xs muted">${AB.formatDateTime(a.created_at)}</td>
                </tr>`).join('') || `<tr><td colspan="3" class="muted">No activity recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;

  await AB.renderShell(inner);
};
