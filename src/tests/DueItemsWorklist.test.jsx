// Dashboard "My due items" worklist tab (FI-004).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import DueItemsWorklist from '../views/Dashboard/DueItemsWorklist';
import { dueItemHref } from '../utils/dueItemLinks';
import { useTabFromLink } from '../hooks/useTabFromLink';

vi.mock('axios');

const item = (overrides) => ({
  clientID: 'C1', firstName: 'Ana', lastName: 'Diaz', site: 'Eubanks',
  area: 'behavioral', checkKey: 'carePlan', section: 4, label: 'Care Plan',
  status: 'overdue', detail: 'Last updated 95 days ago', dueDate: null, lastAt: null,
  ...overrides,
});

const worklist = {
  generatedAt: '2026-12-21T12:00:00Z',
  dueSoonDays: 7,
  checks: [{ key: 'carePlan', label: 'Care Plan' }, { key: 'nursingIdt', label: 'Nursing IDT Notes' }],
  failedChecks: [],
  summary: { clients: 2, clientsWithItems: 2, items: 2, byStatus: { overdue: 1, dueSoon: 1 } },
  items: [
    item(),
    item({
      clientID: 'C2', firstName: 'Ben', lastName: 'Ng', area: 'nursing', checkKey: 'nursingIdt',
      section: 5, label: 'Nursing IDT Notes', status: 'dueSoon', detail: '1 record on file', dueDate: '2026-12-24',
    }),
  ],
};

const renderWorklist = (onOpenItem = vi.fn()) => {
  render(<MemoryRouter><DueItemsWorklist onOpenItem={onOpenItem} /></MemoryRouter>);
  return onOpenItem;
};

describe('DueItemsWorklist', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
  });

  it('lists the due items from /api/worklist/due', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: worklist });
    renderWorklist();
    expect(await screen.findByText('Diaz, Ana')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/api\/worklist\/due$/));
    expect(screen.getByText('Ng, Ben')).toBeInTheDocument();
    expect(screen.getByText('12/24/2026')).toBeInTheDocument();
    expect(screen.getByText('Overdue: 1')).toBeInTheDocument();
    expect(screen.getByText('Due soon: 1')).toBeInTheDocument();
  });

  it('opens the client at the tab that holds the item', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: worklist });
    const onOpenItem = renderWorklist();
    fireEvent.click(await screen.findByText('Ng, Ben'));
    expect(onOpenItem).toHaveBeenCalledTimes(1);
    expect(onOpenItem).toHaveBeenCalledWith(expect.objectContaining({ clientID: 'C2' }), '/Section5/C2?tab=6');
  });

  it('filters by status', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: worklist });
    renderWorklist();
    fireEvent.click(await screen.findByText('Due soon: 1'));
    await waitFor(() => expect(screen.queryByText('Diaz, Ana')).not.toBeInTheDocument());
    expect(screen.getByText('Ng, Ben')).toBeInTheDocument();
  });

  it('says so when nothing is due', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: { ...worklist, items: [] } });
    renderWorklist();
    expect(await screen.findByText(/Nothing is due for your clients right now/)).toBeInTheDocument();
  });

  it('shows the error when the list cannot be loaded', async () => {
    vi.mocked(axios.get).mockRejectedValue({ response: { data: { error: 'Failed to load due items' } } });
    renderWorklist();
    expect(await screen.findByText('Failed to load due items')).toBeInTheDocument();
  });
});

describe('due item links', () => {
  it('maps each check to its section tab', () => {
    expect(dueItemHref(item({ checkKey: 'caseManagerIdt', section: 6 }))).toBe('/Section6/C1?tab=0');
    expect(dueItemHref(item({ checkKey: 'reassessment', section: 3 }))).toBe('/Section3/C1?tab=3');
    expect(dueItemHref(item({ checkKey: 'consentForms', section: 2 }))).toBe('/Section2/C1');
    expect(dueItemHref(item({ checkKey: 'somethingNew', section: 2, clientID: 'CL 1' }))).toBe('/Section2/CL%201');
  });

  it('reads the tab from ?tab=', () => {
    const wrap = (url) => ({ children }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
    expect(renderHook(() => useTabFromLink(), { wrapper: wrap('/Section5/C1?tab=6') }).result.current).toBe(6);
    expect(renderHook(() => useTabFromLink(), { wrapper: wrap('/Section5/C1') }).result.current).toBeNull();
    expect(renderHook(() => useTabFromLink(), { wrapper: wrap('/Section5/C1?tab=x') }).result.current).toBeNull();
  });
});
