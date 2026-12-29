/* AddisBridge — REST API Client */
AB.api = (function () {
  const TOKEN_KEY = 'ab_jwt_token';

  function getToken() { return localStorage.getItem(TOKEN_KEY); }
  function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }

  async function request(method, path, body = null, isForm = false) {
    const headers = {};
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    if (body && !isForm) headers['Content-Type'] = 'application/json';

    const res = await fetch('/api' + path, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      let details = null;
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        msg = data.message || msg;
        details = data.details || null;
        if (details && typeof details === 'object') {
          const fieldList = Object.entries(details).map(([k, v]) => `${k}: ${v}`).join('; ');
          if (fieldList) msg += ` (${fieldList})`;
        }
      }
      if (res.status === 401 && path !== '/auth/login' && token) {
        setToken(null);
        AB.state.user = null;
        AB.toast('Session expired. Please sign in again.', 'warning');
        location.hash = '#/login';
      }
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }

    if (contentType.includes('application/json')) return res.json();
    return res.text();
  }

  return {
    getToken,
    setToken,
    get: (p) => request('GET', p),
    post: (p, b) => request('POST', p, b),
    put: (p, b) => request('PUT', p, b),
    patch: (p, b) => request('PATCH', p, b),
    del: (p) => request('DELETE', p),
    upload: (file, purpose, entityType = '', entityId = '') => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('purpose', purpose);
      if (entityType) fd.append('entityType', entityType);
      if (entityId) fd.append('entityId', String(entityId));
      return request('POST', '/files/upload', fd, true);
    },
    downloadUrl: (fileId) => `/api/files/${fileId}/download?token=${encodeURIComponent(getToken() || '')}`,
    downloadCsv: async (type) => {
      const token = getToken();
      const res = await fetch(`/api/analytics/reports/export?type=${encodeURIComponent(type)}`, {
        headers: token ? { Authorization: 'Bearer ' + token } : {}
      });
      if (!res.ok) throw new Error('Export failed.');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `addisbridge-${type}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };
})();
