// Sends the signed-in user's ID token with every call to this app's backend.
//
// The backend now requires sign-in on every /api route
// (src/backend/middleware/apiAuthGate.js). Rather than add getApiAuthHeaders()
// to each slice, this adds it once: to the default axios instance, to every
// instance made with axios.create(), and to window.fetch.
//
// Only requests to the backend get the token. Azure Blob Storage (SAS URLs),
// Microsoft Graph and other hosts are left alone, and a request that already
// carries an Authorization header keeps it.
import axios from 'axios';
import { getApiAuthHeaders } from './apiAuth';

const API_BASES = [
  import.meta.env.VITE_API_BASE_URL,
  import.meta.env.VITE_API_URL,
  import.meta.env.VITE_APP_API_URL,
  'http://localhost:5000',
]
  .filter(Boolean)
  .map((base) => String(base).replace(/\/+$/, ''));

// True for a URL that points at this app's backend API
export function isBackendApiUrl(url, origin = globalThis.location?.origin) {
  if (!url) return false;
  const value = String(url);
  if (value.startsWith('/api/') || value === '/api') return true;
  if (API_BASES.some((base) => value === base || value.startsWith(`${base}/`))) return true;
  if (origin && value.startsWith(`${origin}/api/`)) return true;
  return false;
}

const hasAuthorization = (headers) => {
  if (!headers) return false;
  if (typeof headers.get === 'function') return Boolean(headers.get('Authorization'));
  return Object.keys(headers).some((key) => key.toLowerCase() === 'authorization');
};

const fullAxiosUrl = (config) => {
  const url = config.url || '';
  if (/^https?:\/\//i.test(url) || !config.baseURL) return url;
  return `${String(config.baseURL).replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
};

async function addAuthToAxios(config) {
  if (!isBackendApiUrl(fullAxiosUrl(config)) || hasAuthorization(config.headers)) return config;
  const auth = await getApiAuthHeaders();
  if (!auth.Authorization) return config;
  if (config.headers && typeof config.headers.set === 'function') {
    config.headers.set('Authorization', auth.Authorization);
  } else {
    config.headers = { ...(config.headers || {}), ...auth };
  }
  return config;
}

let installed = false;

export function installApiAuth() {
  if (installed) return;
  installed = true;

  axios.interceptors.request.use(addAuthToAxios);
  const originalCreate = axios.create.bind(axios);
  axios.create = (...args) => {
    const instance = originalCreate(...args);
    instance.interceptors.request.use(addAuthToAxios);
    return instance;
  };

  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input?.url;
      const existing = init.headers || (typeof input === 'object' ? input?.headers : undefined);
      if (!isBackendApiUrl(url) || hasAuthorization(existing)) return originalFetch(input, init);
      const auth = await getApiAuthHeaders();
      if (!auth.Authorization) return originalFetch(input, init);
      const headers = new Headers(existing || {});
      headers.set('Authorization', auth.Authorization);
      return originalFetch(input, { ...init, headers });
    };
  }
}
