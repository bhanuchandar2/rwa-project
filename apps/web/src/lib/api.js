/**
 * RWA Tokenization Platform - Frontend API Client
 * Standard JavaScript (ESM for Next.js)
 */

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')
  .trim()
  .replace(/\/+$/, '');

/**
 * Standard HTTP request wrapper with JSON handling and token injection.
 */
async function request(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    ...(options.headers || {}),
  };

  // Only set application/json if not sending FormData
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  // If token is provided or stored, inject Authorization header unless omitted
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  } else if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('rwa_access_token');
    if (storedToken && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${storedToken}`;
    }
  }

  const fetchOptions = {
    ...options,
    headers,
  };

  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    fetchOptions.body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(url, fetchOptions);
    let data;
    try {
      data = await response.json();
    } catch {
      data = { success: response.ok, message: response.statusText };
    }

    if (!response.ok) {
      const error = new Error(
        data?.error?.message || data?.message || `Request failed with status ${response.status}`
      );
      error.status = response.status;
      error.code = data?.error?.code || 'API_ERROR';
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    if (!error.status) {
      error.message = error.message || 'Cannot reach backend server. Please verify the backend is running.';
      error.code = 'NETWORK_ERROR';
    }
    throw error;
  }
}

export const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) => request(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options) => request(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),

  auth: {
    register: (data) => request('/api/v1/auth/register', { method: 'POST', body: data }),
    login: (credentials) => request('/api/v1/auth/login', { method: 'POST', body: credentials }),
    refresh: (refreshToken) => request('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken } }),
    getMe: (token) => request('/api/v1/auth/me', { method: 'GET', token }),
    
    // Test role-based endpoints for verification
    testRoleEndpoint: (roleEndpoint, token) => request(`/api/v1/auth/test/${roleEndpoint}`, { method: 'GET', token }),
  },

  kyc: {
    submit: (formData, token) => request('/api/v1/kyc/submit', { method: 'POST', body: formData, token }),
    getMyRecord: (token) => request('/api/v1/kyc/my-record', { method: 'GET', token }),
  },

  compliance: {
    getQueue: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/compliance/kyc-queue${queryStr}`, { method: 'GET', token });
    },
    review: (id, decisionData, token) =>
      request(`/api/v1/compliance/kyc-review/${id}`, { method: 'POST', body: decisionData, token }),
  },

  wallet: {
    getChallenge: (walletAddress, token) =>
      request('/api/v1/wallet/challenge', { method: 'POST', body: { walletAddress }, token }),
    verifyLink: (walletAddress, signature, token) =>
      request('/api/v1/wallet/verify-link', { method: 'POST', body: { walletAddress, signature }, token }),
    unlink: (token) => request('/api/v1/wallet/unlink', { method: 'DELETE', token }),
  },

  assets: {
    create: (data, token) => request('/api/v1/assets', { method: 'POST', body: data, token }),
    list: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/assets${queryStr}`, { method: 'GET', token });
    },
    getById: (id, token) => request(`/api/v1/assets/${id}`, { method: 'GET', token }),
    uploadDocument: (id, formData, token) =>
      request(`/api/v1/assets/${id}/documents`, { method: 'POST', body: formData, token }),
    submit: (id, token) => request(`/api/v1/assets/${id}/submit`, { method: 'POST', token }),
    submitValuation: (id, data, token) =>
      request(`/api/v1/assets/${id}/valuations`, { method: 'POST', body: data, token }),
    approveValuation: (id, valId, data, token) =>
      request(`/api/v1/assets/${id}/valuations/${valId}/approve`, { method: 'POST', body: data, token }),
    getValuations: (id, token) => request(`/api/v1/assets/${id}/valuations`, { method: 'GET', token }),
    tokenize: (id, data, token) => request(`/api/v1/assets/${id}/tokenize`, { method: 'POST', body: data, token }),
    getTokenDetails: (id, token) => request(`/api/v1/assets/${id}/token`, { method: 'GET', token }),
    mintTokens: (id, data, token) => request(`/api/v1/assets/${id}/mint`, { method: 'POST', body: data, token }),
    registerIdentity: (id, data, token) =>
      request(`/api/v1/assets/${id}/register-identity`, { method: 'POST', body: data, token }),
  },

  legal: {
    getReviews: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/legal/reviews${queryStr}`, { method: 'GET', token });
    },
    decision: (id, decisionData, token) =>
      request(`/api/v1/legal/reviews/${id}/decision`, { method: 'POST', body: decisionData, token }),
  },

  offerings: {
    list: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/offerings${queryStr}`, { method: 'GET', token });
    },
    getById: (id, token) => request(`/api/v1/offerings/${id}`, { method: 'GET', token }),
    create: (data, token) => request('/api/v1/offerings', { method: 'POST', body: data, token }),
    updateStatus: (id, status, token) =>
      request(`/api/v1/offerings/${id}/status`, { method: 'PATCH', body: { status }, token }),
    subscribe: (id, data, token) =>
      request(`/api/v1/offerings/${id}/subscribe`, { method: 'POST', body: data, token }),
    getSubscriptions: (id, params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/offerings/${id}/subscriptions${queryStr}`, { method: 'GET', token });
    },
    reconcilePayment: (subId, data, token) =>
      request(`/api/v1/offerings/subscriptions/${subId}/reconcile`, { method: 'POST', body: data, token }),
    getCapTable: (assetId, token) =>
      request(`/api/v1/offerings/assets/${assetId}/cap-table`, { method: 'GET', token }),
    getMyHoldings: (token) => request('/api/v1/offerings/investor/my-holdings', { method: 'GET', token }),
    getMySubscriptions: (token) =>
      request('/api/v1/offerings/investor/my-subscriptions', { method: 'GET', token }),
  },

  transfers: {
    precheck: (data, token) => request('/api/v1/transfers/precheck', { method: 'POST', body: data, token }),
  },

  distributions: {
    preview: (data, token) => request('/api/v1/distributions/preview', { method: 'POST', body: data, token }),
    create: (data, token) => request('/api/v1/distributions', { method: 'POST', body: data, token }),
    list: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/distributions${queryStr}`, { method: 'GET', token });
    },
    getById: (id, token) => request(`/api/v1/distributions/${id}`, { method: 'GET', token }),
    approve: (id, decisionData, token) =>
      request(`/api/v1/distributions/${id}/approve`, { method: 'POST', body: decisionData, token }),
    getMyDividends: (token) =>
      request('/api/v1/distributions/investor/my-dividends', { method: 'GET', token }),
  },

  blockchain: {
    getStatus: (token) => request('/api/v1/blockchain/status', { method: 'GET', token }),
    getEvents: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/blockchain/events${queryStr}`, { method: 'GET', token });
    },
    freeze: (data, token) => request('/api/v1/blockchain/freeze', { method: 'POST', body: data, token }),
    pause: (data, token) => request('/api/v1/blockchain/pause', { method: 'POST', body: data, token }),
    forcedTransfer: (data, token) =>
      request('/api/v1/blockchain/forced-transfer', { method: 'POST', body: data, token }),
  },

  audit: {
    getLogs: (params = {}, token) => {
      const search = new URLSearchParams(params).toString();
      const queryStr = search ? `?${search}` : '';
      return request(`/api/v1/audit/logs${queryStr}`, { method: 'GET', token });
    },
    verifyChain: (token) => request('/api/v1/audit/verify', { method: 'GET', token }),
    getDocuments: (token) => request('/api/v1/audit/documents', { method: 'GET', token }),
    verifyHash: (hash, token) => request(`/api/v1/audit/verify-hash/${hash}`, { method: 'GET', token }),
  },

  reports: {
    downloadAuditPack: async (assetId, token) => {
      const authToken =
        token || (typeof window !== 'undefined' ? localStorage.getItem('rwa_access_token') : null);
      const response = await fetch(`${API_BASE_URL}/api/v1/reports/audit-pack/${assetId}`, {
        method: 'GET',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!response.ok) {
        let errMessage = `Export failed with status ${response.status}`;
        try {
          const data = await response.json();
          errMessage = data?.error?.message || data?.message || errMessage;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }
      const disposition = response.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match ? match[1] : `audit-evidence-pack-${assetId}.zip`;
      const blob = await response.blob();
      return { blob, filename };
    },
  },

  health: () => request('/api/health', { method: 'GET' }),
};

export default api;
