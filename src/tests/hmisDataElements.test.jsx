// HUD HMIS intake fields (FI-010): the Race and Ethnicity multi-select and the
// Section 1 HMIS Data Elements card.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import { toggleRaceEthnicity, splitRaceEthnicity } from '../components/shared/HmisRaceEthnicitySelect';
import HmisDataElements from '../views/Section-1/HmisDataElements';
import clientReducer from '../backend/store/slices/clientSlice';

vi.setConfig({ testTimeout: 30000 });
vi.mock('../utils/apiAuth', () => ({ getApiAuthHeaders: async () => ({ Authorization: 'Bearer t' }) }));
vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('toggleRaceEthnicity', () => {
  it('adds selections in HUD order', () => {
    let v = toggleRaceEthnicity('', 'White');
    v = toggleRaceEthnicity(v, 'Middle Eastern or North African');
    expect(v).toBe('Middle Eastern or North African|White');
    expect(splitRaceEthnicity(v)).toEqual(['Middle Eastern or North African', 'White']);
  });

  it('removes a selection when toggled again', () => {
    expect(toggleRaceEthnicity('Asian or Asian American|White', 'White')).toBe('Asian or Asian American');
  });

  it('keeps missing-data responses on their own', () => {
    expect(toggleRaceEthnicity('Asian or Asian American|White', "Client doesn't know")).toBe("Client doesn't know");
    expect(toggleRaceEthnicity('Client prefers not to answer', 'White')).toBe('White');
  });
});

describe('HmisDataElements', () => {
  const client = {
    clientID: 'C1', clientFirstName: 'Ana', clientLastName: 'Lopez', clientSite: 'Pacific',
    clientRaceEthnicity: 'Hispanic/Latina/o', clientHmisID: '777',
  };

  const renderCard = (c = client) => {
    const store = configureStore({
      reducer: { clients: clientReducer, auth: (s = {}) => s },
      preloadedState: { clients: { clients: [c], selectedClient: c, loading: false, error: null } },
    });
    return render(<Provider store={store}><HmisDataElements client={c} /></Provider>);
  };

  it('shows the saved answers and saves changes to the client', async () => {
    axios.put.mockImplementation(async (_url, body) => ({ data: { ...client, ...body } }));
    renderCard();

    expect(screen.getByTestId('hmis-client-id')).toHaveValue('777');
    expect(screen.getByTestId('race-ethnicity-Hispanic/Latina/o')).toBeChecked();

    await userEvent.click(screen.getByTestId('race-ethnicity-White'));
    await userEvent.click(screen.getByRole('button', { name: /save hmis data/i }));

    await waitFor(() => expect(axios.put).toHaveBeenCalled());
    const [url, body] = axios.put.mock.calls[0];
    expect(url).toMatch(/\/api\/clients\/C1$/);
    expect(body).toMatchObject({ clientHmisID: '777', clientRaceEthnicity: 'Hispanic/Latina/o|White' });
    expect(await screen.findByText(/HMIS data elements saved/)).toBeInTheDocument();
  });

  it('is read-only for a previous stay', () => {
    renderCard({ ...client, clientID: 'C1~1' });
    expect(screen.queryByRole('button', { name: /save hmis data/i })).toBeNull();
    expect(screen.getByTestId('race-ethnicity-White')).toBeDisabled();
  });
});
