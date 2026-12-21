// FI-007: shared lock / soft-delete UI for Section 3 and 6 records
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LifecycleStatusChip, LockedBanner, ReasonDialog } from '../components/shared/RecordLifecycle';
import { isRecordSubmitted } from '../utils/recordLifecycle';

describe('isRecordSubmitted', () => {
  it('follows locked, then submissionStatus, and treats a missing status as submitted', () => {
    expect(isRecordSubmitted({ locked: true })).toBe(true);
    expect(isRecordSubmitted({ locked: false, submissionStatus: 'submitted' })).toBe(false);
    expect(isRecordSubmitted({ submissionStatus: 'draft' })).toBe(false);
    expect(isRecordSubmitted({ submissionStatus: 'submitted' })).toBe(true);
    expect(isRecordSubmitted({})).toBe(true);
    expect(isRecordSubmitted(null)).toBe(false);
  });
});

describe('LifecycleStatusChip', () => {
  it('shows Submitted or Draft', () => {
    const { rerender } = render(<LifecycleStatusChip record={{ submissionStatus: 'submitted', locked: true }} />);
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    rerender(<LifecycleStatusChip record={{ submissionStatus: 'draft', locked: false }} />);
    expect(screen.getByText('Draft')).toBeInTheDocument();
  });
});

describe('LockedBanner', () => {
  it('offers Unlock only to users who can unlock', () => {
    const onUnlock = vi.fn();
    const { rerender } = render(<LockedBanner label="note" record={{ submittedBy: 'cm@hope.org' }} canUnlock={false} onUnlock={onUnlock} />);
    expect(screen.queryByRole('button', { name: /unlock/i })).toBeNull();
    expect(screen.getByText(/submitted by cm@hope.org/)).toBeInTheDocument();
    rerender(<LockedBanner label="note" record={{}} canUnlock onUnlock={onUnlock} />);
    fireEvent.click(screen.getByRole('button', { name: /unlock/i }));
    expect(onUnlock).toHaveBeenCalled();
  });
});

describe('ReasonDialog', () => {
  it('needs a reason of at least 5 characters, then confirms and closes', async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    const onClose = vi.fn();
    render(<ReasonDialog open action="delete" label="note" onConfirm={onConfirm} onClose={onClose} />);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/reason to delete/i), { target: { value: '  dup ' } });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/reason to delete/i), { target: { value: ' Entered twice ' } });
    fireEvent.click(button);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('Entered twice'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("shows the server's error and stays open", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('Only IT Admin or Level 1 users can delete it.'));
    const onClose = vi.fn();
    render(<ReasonDialog open action="unlock" label="note" onConfirm={onConfirm} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(/reason to unlock/i), { target: { value: 'Wrong date' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText(/Only IT Admin or Level 1/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
