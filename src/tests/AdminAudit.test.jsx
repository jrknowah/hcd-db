// Admin > Audit: the "by client" filter (FI-006)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from './test-utils';
import axios from 'axios';
import AdminAudit from '../views/admin/AdminAudit';

// Stable objects: the page refetches whenever the MSAL instance changes
const msal = vi.hoisted(() => ({
  instance: { acquireTokenSilent: async () => ({ idToken: 'test-id-token' }) },
  accounts: [{ username: 'admin' }],
}));
vi.mock('@azure/msal-react', () => ({ useMsal: () => msal }));

vi.mock('axios');

const entry = {
  LogID: 1,
  Timestamp: '2026-12-01T10:00:00Z',
  UserID: 'cm@hope.org',
  UserName: 'Case Manager',
  Action: 'VIEW_RECORD',
  ResourceType: 'getClientFace',
  ResourceID: 'C77',
  ClientID: 'C77',
  Success: true,
};

const listCalls = () => axios.get.mock.calls.filter(([url]) => /\/api\/admin\/audit$/.test(url));

beforeEach(() => {
  axios.get.mockReset();
  axios.get.mockImplementation((url) => {
    if (url.endsWith('/audit/stats')) return Promise.resolve({ data: { summary: {} } });
    if (url.endsWith('/audit/filters')) return Promise.resolve({ data: { actions: [], resourceTypes: [], userIDs: [] } });
    return Promise.resolve({ data: { entries: [entry], total: 1 } });
  });
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('AdminAudit by client', () => {
  it('filters to one client when its client ID is clicked', async () => {
    renderWithProviders(<AdminAudit />);
    fireEvent.click(await screen.findByRole('button', { name: 'C77' }));

    await waitFor(() => expect(listCalls().at(-1)[1].params.clientID).toBe('C77'));
    expect(screen.getByText(/Showing who viewed or changed client C77/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show all clients' }));
    await waitFor(() => expect(listCalls().at(-1)[1].params.clientID).toBeUndefined());
  });

  it('opens already filtered from ?clientID=', async () => {
    window.history.replaceState(null, '', '/admin/audit?clientID=C12');
    renderWithProviders(<AdminAudit />);

    await waitFor(() => expect(listCalls().length).toBeGreaterThan(0));
    expect(listCalls()[0][1].params.clientID).toBe('C12');
    expect(screen.getByLabelText('Client ID')).toHaveValue('C12');
  });
});
