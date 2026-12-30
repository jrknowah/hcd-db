// The sign-in token goes with backend API calls only (src/utils/installApiAuth.js).
import { describe, it, expect, vi, beforeAll } from 'vitest';

vi.mock('../utils/apiAuth', () => ({
  getApiAuthHeaders: vi.fn(async () => ({ Authorization: 'Bearer id-token' })),
}));

import axios from 'axios';
import { installApiAuth, isBackendApiUrl } from '../utils/installApiAuth';

describe('isBackendApiUrl', () => {
  it('matches relative and configured backend URLs', () => {
    expect(isBackendApiUrl('/api/getClientFace/C1')).toBe(true);
    expect(isBackendApiUrl('http://localhost:5000/api/clients')).toBe(true);
    expect(isBackendApiUrl('https://app.example.org/api/x', 'https://app.example.org')).toBe(true);
  });

  it('leaves blob storage, Graph and other hosts alone', () => {
    expect(isBackendApiUrl('https://acct.blob.core.windows.net/docs/a.pdf?sig=x')).toBe(false);
    expect(isBackendApiUrl('https://graph.microsoft.com/v1.0/me')).toBe(false);
    expect(isBackendApiUrl('/apidocs')).toBe(false);
    expect(isBackendApiUrl(undefined)).toBe(false);
  });
});

describe('installApiAuth', () => {
  beforeAll(() => installApiAuth());

  const capture = (instance, config) =>
    new Promise((resolve) => {
      instance
        .request({ ...config, adapter: async (cfg) => { resolve(cfg); return { data: {}, status: 200, headers: {}, config: cfg }; } })
        .catch(() => {});
    });

  it('adds the token to axios calls to the backend, including created instances', async () => {
    const direct = await capture(axios, { url: '/api/clients' });
    expect(direct.headers.Authorization).toBe('Bearer id-token');

    const created = await capture(axios.create({ baseURL: 'http://localhost:5000' }), { url: '/api/files/C1' });
    expect(created.headers.Authorization).toBe('Bearer id-token');
  });

  it('keeps an existing Authorization header and skips other hosts', async () => {
    const graph = await capture(axios, { url: 'https://graph.microsoft.com/v1.0/me', headers: { Authorization: 'Bearer graph' } });
    expect(graph.headers.Authorization).toBe('Bearer graph');

    const blob = await capture(axios, { url: 'https://acct.blob.core.windows.net/c/a.pdf' });
    expect(blob.headers.Authorization).toBeUndefined();
  });
});
