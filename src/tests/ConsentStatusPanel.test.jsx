import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConsentStatusPanel from '../views/Section-2/ConsentStatusPanel';

const consent = (overrides) => ({
  formID: 1,
  formType: 'lahmis',
  label: 'LA HMIS Consent',
  signedAt: '2024-03-01T18:00:00Z',
  signedBy: 'cm@hope.org',
  templateVersion: '1',
  effectiveDate: '2024-03-01',
  expirationDate: '2031-03-01',
  termSource: 'default',
  daysUntilExpiration: 1531,
  status: 'active',
  revocation: null,
  ...overrides,
});

const jsonResponse = (body, ok = true, status = 200) =>
  Promise.resolve({ ok, status, json: () => Promise.resolve(body) });

describe('ConsentStatusPanel', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows each signed consent with its status chip and expiration', async () => {
    fetchMock.mockReturnValueOnce(jsonResponse({
      today: '2026-12-21',
      consents: [
        consent(),
        consent({ formID: 2, formType: 'consentPhoto', label: 'Consent to Taking / Sharing Photograph',
          expirationDate: '2027-01-05', daysUntilExpiration: 15, status: 'expiring', termSource: 'form' }),
        consent({ formID: 3, formType: 'authDisclosure', label: 'Authorization To Share Information',
          expirationDate: '2025-01-01', status: 'expired' }),
        consent({ formID: 4, formType: 'phiRelease', label: 'Client PHI Release', expirationDate: null,
          status: 'revoked', templateVersion: null,
          revocation: { revokedDate: '2026-12-01', method: 'verbal', recordedBy: 'lead@hope.org' } }),
      ],
    }));

    render(<ConsentStatusPanel clientID="C1" />);

    const table = await screen.findByRole('table', { name: 'Signed consents' });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/authorization\/C1\/consents$/);

    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]).getByText('Active')).toBeInTheDocument();
    expect(within(rows[1]).getByText('03/01/2031')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Expiring soon')).toBeInTheDocument();
    expect(within(rows[2]).getByText('01/05/2027 (in 15 days)')).toBeInTheDocument();
    expect(within(rows[3]).getByText('Expired')).toBeInTheDocument();
    expect(within(rows[4]).getByText('Revoked')).toBeInTheDocument();
    expect(within(rows[4]).getByText('No stated term')).toBeInTheDocument();
    expect(within(rows[4]).getByText(/12\/01\/2026, verbal, recorded by lead@hope.org/)).toBeInTheDocument();
    // A revoked consent cannot be revoked again
    expect(within(rows[4]).queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(within(rows[1]).getByRole('button', { name: 'Revoke' })).toBeInTheDocument();
  });

  it('records a revocation with date, method and reason, then reloads', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockReturnValueOnce(jsonResponse({ today: '2026-12-21', consents: [consent()] }))
      .mockReturnValueOnce(jsonResponse({ message: 'Consent revoked' }, true, 201))
      .mockReturnValueOnce(jsonResponse({ today: '2026-12-21', consents: [consent({ status: 'revoked',
        revocation: { revokedDate: '2026-12-21', method: 'written', recordedBy: 'cm@hope.org' } })] }));

    render(<ConsentStatusPanel clientID="C1" />);
    await user.click(await screen.findByRole('button', { name: 'Revoke' }));

    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Record revocation' });
    expect(submit).toBeDisabled();

    await user.click(within(dialog).getByLabelText(/Method/));
    await user.click(await screen.findByRole('option', { name: 'Written' }));
    await user.type(within(dialog).getByLabelText(/Reason/), 'Letter received');
    await user.click(submit);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toMatch(/\/api\/authorization\/C1\/form\/lahmis\/revoke$/);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ revokedDate: '2026-12-21', method: 'written', reason: 'Letter received' });

    expect(await screen.findByText('LA HMIS Consent recorded as revoked.')).toBeInTheDocument();
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('shows the server\'s validation message when a revocation is refused', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockReturnValueOnce(jsonResponse({ today: '2026-12-21', consents: [consent()] }))
      .mockReturnValueOnce(jsonResponse({ message: 'Validation failed',
        errors: { revokedDate: 'Revocation date cannot be before the consent was signed' } }, false, 422));

    render(<ConsentStatusPanel clientID="C1" />);
    await user.click(await screen.findByRole('button', { name: 'Revoke' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText(/Method/));
    await user.click(await screen.findByRole('option', { name: 'Verbal' }));
    await user.click(within(dialog).getByRole('button', { name: 'Record revocation' }));

    expect(await within(dialog).findByText('Revocation date cannot be before the consent was signed')).toBeInTheDocument();
  });

  it('says so when nothing is signed', async () => {
    fetchMock.mockReturnValueOnce(jsonResponse({ today: '2026-12-21', consents: [] }));
    render(<ConsentStatusPanel clientID="C1" />);
    expect(await screen.findByText('No signed consents yet.')).toBeInTheDocument();
  });
});
