/* AddisBridge — SPA Hash Router & Application Bootstrap */
AB.state = { user: null, notifications: [] };

AB.parseHash = function () {
  const raw = (location.hash || '#/').slice(1);
  const [pathPart, queryPart] = raw.split('?');
  return {
    path: pathPart.startsWith('/') ? pathPart : '/' + pathPart,
    params: new URLSearchParams(queryPart || '')
  };
};

AB.route = async function () {
  const { path, params } = AB.parseHash();
  try {
    // Public routes
    if (path === '/' || path === '') return await AB.pages.landing();
    if (path === '/jobs') return await AB.pages.jobsList(params);
    if (path.startsWith('/jobs/')) return await AB.pages.jobDetail(path.split('/')[2]);
    if (path === '/tenders') return await AB.pages.tendersList(params);
    if (path.startsWith('/tenders/')) return await AB.pages.tenderDetail(path.split('/')[2]);
    if (path === '/login') return await AB.pages.login();
    if (path === '/register') return await AB.pages.register();

    // Require auth for workspace routes
    if (!AB.state.user) {
      location.hash = '#/login';
      return;
    }

    if (path === '/dashboard') return await AB.pages.dashboardHome();
    if (path === '/profile') return await AB.pages.profile();
    if (path === '/notifications') return await AB.pages.notifications();
    if (path === '/saved') return await AB.pages.savedItems();
    if (path === '/reports') return await AB.pages.reports();

    if (path === '/seeker/applications') return await AB.pages.seekerApplications();
    if (path === '/seeker/employment') return await AB.pages.seekerEmployment();

    if (path === '/employer/jobs') return await AB.pages.employerJobs();
    if (path === '/employer/applicants') return await AB.pages.employerApplicants(params);
    if (path === '/employer/hr') return await AB.pages.employerHr();

    if (path === '/agency/clients') return await AB.pages.agencyClients();
    if (path === '/agency/talent') return await AB.pages.agencyTalent();
    if (path === '/agency/placements') return await AB.pages.agencyPlacements();

    if (path === '/procurement/tenders') return await AB.pages.procurementTenders();
    if (path.startsWith('/procurement/tenders/')) return await AB.pages.procurementConsole(path.split('/')[3]);
    if (path === '/procurement/contracts' || path === '/supplier/contracts') return await AB.pages.procurementContracts();
    if (path === '/evaluator/workspace') return await AB.pages.evaluatorWorkspace();

    if (path === '/supplier/bids') return await AB.pages.supplierBids();

    if (path === '/admin/users') return await AB.pages.adminUsers(params);
    if (path === '/admin/verifications') return await AB.pages.adminVerifications();
    if (path === '/admin/settings') return await AB.pages.adminSettings();
    if (path === '/admin/audit') return await AB.pages.adminAudit();

    return await AB.pages.landing();
  } catch (err) {
    console.error(err);
    document.getElementById('app').innerHTML = AB.renderPublicLayout('', `
      <div class="container section">
        <div class="card" style="text-align:center;padding:48px;">
          <h2>Unable to load this view</h2>
          <p class="muted mt-2">${AB.esc(err.message || 'An unexpected error occurred.')}</p>
          <div class="mt-4"><a href="#/" class="btn btn-primary">Return Home</a></div>
        </div>
      </div>`);
  }
};

AB.init = async function () {
  // Load public FX settings (ETB default)
  try {
    const s = await AB.api.get('/public/settings');
    if (s && s.fxRates) AB.CURRENCY_RATES = s.fxRates;
  } catch { /* fallback defaults already set */ }

  // Restore session if token exists
  if (AB.api.getToken()) {
    try {
      AB.state.user = await AB.api.get('/auth/me');
    } catch {
      AB.api.setToken(null);
      AB.state.user = null;
    }
  }

  window.addEventListener('hashchange', () => {
    window.scrollTo({ top: 0 });
    AB.route();
  });
  document.addEventListener('click', (e) => {
    const slot = document.getElementById('notif-popover-slot');
    if (slot && !e.target.closest('#notif-bell') && !e.target.closest('#notif-popover-slot')) {
      slot.innerHTML = '';
    }
  });
  await AB.route();
};

document.addEventListener('DOMContentLoaded', AB.init);
