// Section 6 IDT Case Manager tab: the 90-day "next IDT due" notice (FI-003).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

vi.mock('../backend/store/slices/idtNoteCmSlice', () => {
  const action = (type) => () => ({ type });
  return {
    fetchIDTCaseManagerNotes: action('idtCM/fetch'),
    addIDTCaseManagerNote: action('idtCM/add'),
    editIDTCaseManagerNote: action('idtCM/edit'),
    deleteIDTCaseManagerNote: action('idtCM/delete'),
    clearErrors: action('idtCM/clearErrors'),
    clearSaveSuccess: action('idtCM/clearSaveSuccess'),
  };
});
vi.mock('../backend/config/logAction', () => ({ default: vi.fn() }));

import IDTNoteCM from '../views/Section-6/IDTNoteCM';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY_MS).toISOString();

const renderWithNotes = (notes) => {
  const store = configureStore({
    reducer: {
      auth: () => ({ user: { name: 'Case Manager' } }),
      idtCaseManager: () => ({ notes, loading: false, error: null, saving: false, saveSuccess: false }),
    },
  });
  return render(<Provider store={store}><IDTNoteCM clientID="C1" /></Provider>);
};

describe('IDTNoteCM due notice', () => {
  it('says the first case manager IDT note is due within 90 days when none is on file', () => {
    renderWithNotes([]);
    expect(screen.getByText(/Case Manager IDT notes are required every 90 days\. No note on file yet/)).toBeInTheDocument();
  });

  it('counts the last update of the note, not only when it was created', () => {
    renderWithNotes([{ idtCMID: 1, clientID: 'C1', createdAt: daysAgo(200), updatedAt: daysAgo(10) }]);
    expect(screen.getByText(/80 days left/)).toBeInTheDocument();
  });

  it('warns when the note is overdue', () => {
    renderWithNotes([{ idtCMID: 1, clientID: 'C1', createdAt: daysAgo(120), updatedAt: null }]);
    expect(screen.getByText(/overdue by 30 days/)).toBeInTheDocument();
  });
});
