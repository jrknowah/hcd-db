import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './test-utils';
import AuthSig from '../views/Section-2/AuthSig';
import { hhhSiteList, hhhSiteList2 } from '../data/arrayList';

const client = {
  clientID: 'TEST-001', clientFirstName: 'Jane', clientLastName: 'Client',
  clientDOB: '1980-02-03T00:00:00.000Z', clientAdmitDate: '2026-11-01T00:00:00.000Z', clientSite: 'Faith Haven',
};

let fetchMock;

async function openForm(user, title) {
  const card = (await screen.findByText(title)).closest('.MuiCard-root');
  await user.click(within(card).getByRole('button', { name: /open form/i }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByText(/^view form$/i));
  return dialog;
}

const render = () => {
  const clients = { selectedClient: client, clients: [client] };
  return renderWithProviders(<AuthSig />, { preloadedState: { clients } });
};

describe('Faith Haven', () => {
  beforeEach(() => {
    fetchMock = vi.fn(async (_url, options = {}) => (options.method === 'POST'
      ? { ok: true, status: 200, json: async () => ({ status: 'completed', completionPercentage: 100 }) }
      : { ok: false, status: 404, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is in both HHH site lists', () => {
    expect(hhhSiteList.map(s => s.value)).toContain('Faith Haven');
    expect(hhhSiteList2.map(s => s.value)).toContain('Faith Haven');
  });

  it('has its own category, first in the list, with exactly the four forms', async () => {
    const user = userEvent.setup();
    render();
    const chips = [...document.querySelectorAll('.MuiChip-label')].map(el => el.textContent).filter(t => / Forms$/.test(t) && !/Total/.test(t));
    expect(chips.slice(0, 2)).toEqual(['All Forms', 'Faith Haven Forms']);
    await user.click(screen.getByText('Faith Haven Forms'));
    expect(screen.getByText('4 Currently Shown')).toBeInTheDocument();
    expect(screen.getAllByText(/^Faith Haven - Exhibit [BCEI]:/)).toHaveLength(4);
  }, 20000);

  it('fills in the client, keeps edits across the preview, and submits the exit form', async () => {
    const user = userEvent.setup();
    render();
    const dialog = await openForm(user, 'Faith Haven - Exhibit E: Participant Exit and Relocation');

    expect(await within(dialog).findByLabelText('Participant name')).toHaveValue('Jane Client');
    expect(within(dialog).getByLabelText('Admission date')).toHaveValue('2026-11-01');
    expect(within(dialog).getByText(/Needed before submitting: Status, Date submitted/)).toBeInTheDocument();

    // Single choice: picking a second reason replaces the first
    await user.click(within(dialog).getByLabelText('Incarcerated'));
    await user.click(within(dialog).getByLabelText('Eviction'));
    expect(within(dialog).getByLabelText('Incarcerated')).not.toBeChecked();

    await user.click(within(dialog).getByText(/^back to preview$/i));
    await user.click(within(dialog).getByText(/^view form$/i));
    expect(within(dialog).getByLabelText('Eviction')).toBeChecked();

    await user.click(within(dialog).getByLabelText('Exiting'));
    await user.click(within(dialog).getByLabelText('Facility'));
    fireEvent.change(within(dialog).getByLabelText('Date submitted'), { target: { value: '2026-12-20' } });
    fireEvent.change(within(dialog).getByLabelText('Exit date'), { target: { value: '2026-12-19' } });
    expect(within(dialog).getByText(/Everything required is filled in/)).toBeInTheDocument();

    await user.click(within(dialog).getByText(/^submit form$/i));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(true));
    const [url, options] = fetchMock.mock.calls.find(([, o]) => o?.method === 'POST');
    expect(url).toMatch(/\/TEST-001\/form\/participantExit$/);
    expect(JSON.parse(options.body)).toMatchObject({
      exitStatus: 'Exiting', exitReason: 'Eviction', exitDate: '2026-12-19',
      participantName: 'Jane Client', facilityName: 'Faith Haven', completionPercentage: 100,
    });
  }, 30000);

  it.each([
    ['Faith Haven - Exhibit B: Occupancy Agreement', 'Name of client/resident', 'Licensee/administrator signature'],
    ['Faith Haven - Exhibit C: Move-In Confirmation', 'Actual move in date', 'Facility administrator signature'],
    ['Faith Haven - Exhibit I: Payment Responsibilities', 'Initials, statement 4', 'Signature of client/individual/legal representative'],
  ])('shows the %s', async (title, ...labels) => {
    const user = userEvent.setup();
    render();
    const dialog = await openForm(user, title);
    for (const label of labels) expect(await within(dialog).findByLabelText(label)).toBeInTheDocument();
  }, 30000);
});
