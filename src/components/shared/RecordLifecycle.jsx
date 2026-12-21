// Shared UI for submit-and-lock and soft delete on Section 3 and Section 6
// records (src/utils/recordLifecycle.js). Same look as the Section 5 lock UI.
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Lock as LockIcon,
  LockOpen as LockOpenIcon,
} from '@mui/icons-material';
import { RecordStatusChip } from './Section5RecordLock';
import { isRecordSubmitted, MIN_REASON_LENGTH } from '../../utils/recordLifecycle';

/** "Submitted" (locked) or "Draft" chip. */
export const LifecycleStatusChip = ({ record }) => (
  <RecordStatusChip record={{ ...record, isLocked: isRecordSubmitted(record) }} />
);

LifecycleStatusChip.propTypes = { record: PropTypes.object };

/** Banner for a submitted record; offers Unlock to IT Admin / Level 1. */
export const LockedBanner = ({ label = 'record', record, canUnlock, onUnlock }) => {
  const by = record?.submittedBy ? ` by ${record.submittedBy}` : '';
  const at = record?.submittedAt ? ` on ${new Date(record.submittedAt).toLocaleString()}` : '';
  return (
    <Alert
      severity="info"
      icon={<LockIcon />}
      sx={{ mb: 2 }}
      action={canUnlock && onUnlock ? (
        <Button color="warning" size="small" startIcon={<LockOpenIcon />} onClick={onUnlock}>
          Unlock
        </Button>
      ) : null}
    >
      This {label} was submitted{by}{at} and is locked.{' '}
      {canUnlock
        ? 'Unlock it to make changes; the submitted version is kept.'
        : 'Only an IT Admin or Level 1 user can unlock or delete it.'}
    </Alert>
  );
};

LockedBanner.propTypes = {
  label: PropTypes.string,
  record: PropTypes.object,
  canUnlock: PropTypes.bool,
  onUnlock: PropTypes.func,
};

/** Line under a form explaining Save Progress vs Submit. */
export const SubmitNotice = ({ label = 'record' }) => (
  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 3, pb: 1 }}>
    Save Progress keeps the {label} editable. Submit locks it; after that only an IT Admin or
    Level 1 user can unlock or delete it.
  </Typography>
);

SubmitNotice.propTypes = { label: PropTypes.string };

const ACTIONS = {
  delete: {
    title: 'Delete',
    button: 'Delete',
    busy: 'Deleting...',
    color: 'error',
    Icon: DeleteIcon,
    body: (label) => `The ${label} will be removed from this client's chart. It is kept on file with your name and reason.`,
  },
  unlock: {
    title: 'Unlock submitted',
    button: 'Unlock',
    busy: 'Unlocking...',
    color: 'warning',
    Icon: LockOpenIcon,
    body: (label) => `A copy of the submitted ${label} will be kept. It becomes editable again and must be submitted again to re-lock it.`,
  },
};

/**
 * Reason dialog for delete or unlock. `open` shows it; `onConfirm(reason)`
 * does the work and may throw (its message is shown). Closes on success.
 */
export const ReasonDialog = ({ open, action = 'delete', label = 'record', onConfirm, onClose }) => {
  const cfg = ACTIONS[action] || ACTIONS.delete;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const close = () => {
    if (busy) return;
    setReason('');
    setError(null);
    onClose();
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setReason('');
      onClose();
    } catch (err) {
      setError(err?.message || `Failed to ${cfg.button.toLowerCase()} ${label}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>{cfg.title} {label}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>{cfg.body(label)}</Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={3}
          label={`Reason to ${cfg.button.toLowerCase()}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          inputProps={{ maxLength: 500 }}
          helperText={`Required. Recorded for audit (at least ${MIN_REASON_LENGTH} characters).`}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy} color="inherit">Cancel</Button>
        <Button
          variant="contained"
          color={cfg.color}
          onClick={confirm}
          disabled={busy || reason.trim().length < MIN_REASON_LENGTH}
          startIcon={busy ? <CircularProgress size={16} /> : <cfg.Icon />}
        >
          {busy ? cfg.busy : cfg.button}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

ReasonDialog.propTypes = {
  open: PropTypes.bool,
  action: PropTypes.oneOf(['delete', 'unlock']),
  label: PropTypes.string,
  onConfirm: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
