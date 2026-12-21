import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { VerifiedUser as ConsentIcon } from '@mui/icons-material';

/**
 * Active consents (Section 2): each signed consent with its effective and
 * expiration dates, a status chip (active / expiring within 30 days /
 * expired / revoked) and a Revoke action that records the date, method
 * (written / verbal), reason and the signed-in staff member.
 *
 * Data: GET  /api/authorization/:clientID/consents
 *       POST /api/authorization/:clientID/form/:formType/revoke
 * Terms are worked out on the server (src/backend/utils/consentStatus.js).
 */

const API_BASE_URL = `${import.meta.env.VITE_API_URL}`;

export const CONSENT_STATUS_CHIPS = {
  active:   { label: 'Active',        color: 'success' },
  expiring: { label: 'Expiring soon', color: 'warning' },
  expired:  { label: 'Expired',       color: 'error'   },
  revoked:  { label: 'Revoked',       color: 'default' },
};

// 'YYYY-MM-DD' -> 'MM/DD/YYYY' without a timezone shift
const formatYmd = (ymd) => {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).slice(0, 10).split('-');
  return `${m}/${d}/${y}`;
};

const expirationText = (consent) => {
  if (!consent.expirationDate) return 'No stated term';
  const date = formatYmd(consent.expirationDate);
  if (consent.status === 'expiring') {
    const days = consent.daysUntilExpiration;
    return `${date} (${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`})`;
  }
  return date;
};

const RevokeDialog = ({ consent, today, clientID, onClose, onRevoked }) => {
  const [revokedDate, setRevokedDate] = useState(today);
  const [method, setMethod] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setRevokedDate(today);
    setMethod('');
    setReason('');
    setError(null);
  }, [consent, today]);

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/authorization/${encodeURIComponent(clientID)}/form/${consent.formType}/revoke`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revokedDate, method, reason: reason.trim() || undefined }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const fieldErrors = data.errors ? Object.values(data.errors).join(' ') : '';
        throw new Error(fieldErrors || data.message || `Could not record the revocation (${response.status})`);
      }
      onRevoked(consent);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(consent)} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Record revocation{consent ? `: ${consent.label}` : ''}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Record that the client revoked this consent. The signed form is kept;
          the revocation is added to the record and cannot be removed.
        </Typography>
        <Stack spacing={2}>
          <TextField
            label="Revocation date"
            type="date"
            value={revokedDate}
            onChange={(e) => setRevokedDate(e.target.value)}
            inputProps={{ max: today }}
            InputLabelProps={{ shrink: true }}
            required
          />
          <TextField
            select
            label="Method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            required
          >
            <MenuItem value="written">Written</MenuItem>
            <MenuItem value="verbal">Verbal</MenuItem>
          </TextField>
          <TextField
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            inputProps={{ maxLength: 500 }}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleSubmit}
          disabled={saving || !method || !revokedDate}
        >
          {saving ? 'Saving…' : 'Record revocation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const ConsentStatusPanel = ({ clientID, refreshKey = 0, sx }) => {
  const [consents, setConsents] = useState([]);
  const [today, setToday] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [revoking, setRevoking] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async (signal) => {
    if (!clientID) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/authorization/${encodeURIComponent(clientID)}/consents`,
        { signal },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Could not load consents (${response.status})`);
      setConsents(Array.isArray(data.consents) ? data.consents : []);
      setToday(data.today || new Date().toISOString().slice(0, 10));
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [clientID]);

  useEffect(() => {
    setConsents([]);
    setNotice(null);
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, refreshKey]);

  const handleRevoked = (consent) => {
    setRevoking(null);
    setNotice(`${consent.label} recorded as revoked.`);
    load();
  };

  const counts = consents.reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] || 0) + 1 }), {});

  return (
    <Paper elevation={2} sx={{ p: 3, ...sx }} data-testid="consent-status-panel">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <ConsentIcon color="primary" />
        <Typography variant="h6" sx={{ fontWeight: 600, mr: 1 }}>
          Active consents
        </Typography>
        {Object.entries(CONSENT_STATUS_CHIPS).map(([status, chip]) => (
          counts[status] ? (
            <Chip key={status} size="small" color={chip.color} label={`${counts[status]} ${chip.label.toLowerCase()}`} />
          ) : null
        ))}
        {loading && <CircularProgress size={18} sx={{ ml: 1 }} />}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}

      {!loading && !error && consents.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No signed consents yet.
        </Typography>
      )}

      {consents.length > 0 && (
        <TableContainer>
          <Table size="small" aria-label="Signed consents">
            <TableHead>
              <TableRow>
                <TableCell>Consent</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Effective</TableCell>
                <TableCell>Expires</TableCell>
                <TableCell>Signed by</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {consents.map((c) => {
                const chip = CONSENT_STATUS_CHIPS[c.status] || { label: c.status, color: 'default' };
                return (
                  <TableRow key={c.formType}>
                    <TableCell>
                      {c.label}
                      {c.templateVersion && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          Template v{c.templateVersion}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" color={chip.color} label={chip.label} />
                      {c.revocation && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {formatYmd(c.revocation.revokedDate)}, {c.revocation.method}, recorded by {c.revocation.recordedBy}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{formatYmd(c.effectiveDate)}</TableCell>
                    <TableCell>{expirationText(c)}</TableCell>
                    <TableCell>{c.signedBy || ''}</TableCell>
                    <TableCell align="right">
                      {c.status !== 'revoked' && (
                        <Button size="small" color="error" onClick={() => setRevoking(c)}>
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <RevokeDialog
        consent={revoking}
        today={today}
        clientID={clientID}
        onClose={() => setRevoking(null)}
        onRevoked={handleRevoked}
      />
    </Paper>
  );
};

export default ConsentStatusPanel;
