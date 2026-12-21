// src/views/Dashboard/DueItemsWorklist.jsx
// "My due items" tab on the client dashboard: documents that are missing,
// unfinished, overdue or due within 7 days for the active clients at the
// signed-in user's sites. The rules live in the backend
// (services/documentationDeadlines.cjs, the same as the admin documentation
// reports); this tab only lists what GET /api/worklist/due returns.
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import axios from 'axios';
import {
  Box,
  Typography,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  TablePagination,
  TextField,
  MenuItem,
  Button,
  Chip,
  Stack,
  Alert,
  CircularProgress,
  Link,
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import { dueItemHref } from '../../utils/dueItemLinks';

const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const STATUS_STYLE = {
  overdue:    { label: 'Overdue',    color: 'error',   variant: 'outlined' },
  missing:    { label: 'Missing',    color: 'error',   variant: 'filled' },
  incomplete: { label: 'Incomplete', color: 'warning', variant: 'filled' },
  dueSoon:    { label: 'Due soon',   color: 'info',    variant: 'outlined' },
};

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'missing', label: 'Missing' },
  { value: 'incomplete', label: 'Incomplete' },
  { value: 'dueSoon', label: 'Due soon' },
];

const AREA_FILTERS = [
  { value: '', label: 'All documents' },
  { value: 'behavioral', label: 'Case management (Sections 1–4, 6)' },
  { value: 'nursing', label: 'Nursing (Section 5)' },
];

const formatDate = (value) => {
  if (!value) return '';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return y && m && d ? `${m}/${d}/${y}` : String(value);
};

export default function DueItemsWorklist({ onOpenItem }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [area, setArea] = useState('');
  const [site, setSite] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const fetchIdRef = useRef(0);

  const fetchWorklist = useCallback(async () => {
    const fetchId = ++fetchIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_BASE}/api/worklist/due`);
      if (fetchId !== fetchIdRef.current) return;
      setData(res.data);
    } catch (err) {
      if (fetchId !== fetchIdRef.current) return;
      setError(err.response?.data?.error || err.message || 'Could not load due items');
    } finally {
      if (fetchId === fetchIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { fetchWorklist(); }, [fetchWorklist]);

  const items = useMemo(() => data?.items || [], [data]);
  const sites = useMemo(() => [...new Set(items.map((it) => it.site))].sort(), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (status && it.status !== status) return false;
      if (area && it.area !== area) return false;
      if (site && it.site !== site) return false;
      if (q) {
        const hay = `${it.firstName} ${it.lastName} ${it.lastName}, ${it.firstName} ${it.clientID}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, status, area, site]);

  const counts = useMemo(() => {
    const c = {};
    items.forEach((it) => {
      if (area && it.area !== area) return;
      if (site && it.site !== site) return;
      c[it.status] = (c[it.status] || 0) + 1;
    });
    return c;
  }, [items, area, site]);

  const pageRows = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const failedLabels = (data?.failedChecks || [])
    .map((k) => data.checks?.find((c) => c.key === k)?.label || k);

  return (
    <Box sx={{ p: 1 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={1} sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h6">My due items</Typography>
          <Typography variant="body2" color="text.secondary">
            Documents missing, unfinished, overdue or due within {data?.dueSoonDays ?? 7} days for active clients at your sites.
            Click a row to open that part of the chart.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={loading ? <CircularProgress size={14} /> : <RefreshIcon />}
          onClick={fetchWorklist}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {failedLabels.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Some documents could not be checked and are not listed: {failedLabels.join(', ')}.
        </Alert>
      )}

      {!data && loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      )}

      {data && (
        <>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
            {STATUS_FILTERS.filter((f) => f.value).map((f) => {
              const style = STATUS_STYLE[f.value];
              return (
                <Chip
                  key={f.value}
                  label={`${f.label}: ${counts[f.value] || 0}`}
                  color={style.color}
                  variant={status === f.value ? 'filled' : 'outlined'}
                  onClick={() => { setStatus(status === f.value ? '' : f.value); setPage(0); }}
                />
              );
            })}
          </Stack>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
            <TextField
              size="small"
              label="Search name or client ID"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              sx={{ minWidth: 220 }}
            />
            <TextField
              select size="small" label="Status" value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(0); }}
              sx={{ minWidth: 150 }}
            >
              {STATUS_FILTERS.map((f) => <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>)}
            </TextField>
            <TextField
              select size="small" label="Documents" value={area}
              onChange={(e) => { setArea(e.target.value); setPage(0); }}
              sx={{ minWidth: 240 }}
            >
              {AREA_FILTERS.map((f) => <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>)}
            </TextField>
            {sites.length > 1 && (
              <TextField
                select size="small" label="Site" value={site}
                onChange={(e) => { setSite(e.target.value); setPage(0); }}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value="">All sites</MenuItem>
                {sites.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </TextField>
            )}
          </Stack>

          <TableContainer sx={{ maxHeight: '60vh' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Client</TableCell>
                  <TableCell>Site</TableCell>
                  <TableCell>Document</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Details</TableCell>
                  <TableCell>Due</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((it, i) => {
                  const href = dueItemHref(it);
                  const style = STATUS_STYLE[it.status] || STATUS_STYLE.dueSoon;
                  const open = (e) => {
                    e.preventDefault();
                    e.stopPropagation(); // the name link sits inside the clickable row
                    onOpenItem(it, href);
                  };
                  return (
                    <TableRow
                      key={`${it.clientID}-${it.checkKey}-${page * pageSize + i}`}
                      hover
                      onClick={open}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell>
                        <Link href={href} onClick={open} underline="hover">
                          {[it.lastName, it.firstName].filter(Boolean).join(', ') || '(no name)'}
                        </Link>
                        <Typography variant="caption" color="text.secondary" component="div">{it.clientID}</Typography>
                      </TableCell>
                      <TableCell>{it.site}</TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary" component="div">Section {it.section}</Typography>
                        {it.label}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={style.label} color={style.color} variant={style.variant} />
                      </TableCell>
                      <TableCell>{it.detail}</TableCell>
                      <TableCell>{formatDate(it.dueDate)}</TableCell>
                    </TableRow>
                  );
                })}
                {pageRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                      <Typography color="text.secondary">
                        {items.length === 0
                          ? 'Nothing is due for your clients right now.'
                          : 'No items match the selected filters.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={filtered.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(e) => { setPageSize(parseInt(e.target.value, 10)); setPage(0); }}
            rowsPerPageOptions={[25, 50, 100]}
          />
          <Typography variant="caption" color="text.secondary">
            Lists every active client at your sites; filtering to your own caseload is not available yet.
          </Typography>
        </>
      )}
    </Box>
  );
}

DueItemsWorklist.propTypes = {
  // (item, href) => void: open the client's chart at the item's tab
  onOpenItem: PropTypes.func.isRequired,
};
