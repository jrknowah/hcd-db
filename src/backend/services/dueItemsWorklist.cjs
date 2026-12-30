// services/dueItemsWorklist.cjs
// "My due items": the documentation a signed-in user's active clients still
// need, for the worklist tab on the client dashboard (routes/worklist.js).
//
// Uses the same checks and deadlines as the admin documentation reports
// (services/documentationDeadlines.cjs), across both areas, and lists:
//   missing / incomplete / overdue  - the admin reports' gaps
//   dueSoon                         - not a gap yet, but due within
//                                     DUE_SOON_DAYS (a record still inside its
//                                     grace period, an up-to-date record whose
//                                     next update falls due, this week's notes)
//
// Only clients at the user's sites (config/siteAccess.js allowedSites) are
// included. Row-level PHI: the route audits every view.
//
// Other sources of due items (for example consent expirations, FI-005) can be
// added with addWorklistSource() without changing this file; see below.

const {
  AREAS,
  buildContext,
  loadActiveClients,
  loadCheck,
  toClient,
  evaluateCheck,
  nextDueDate,
  fmtDate,
  addDays,
} = require('./documentationDeadlines.cjs');
const { canSeeClient } = require('../config/siteAccess');

const DUE_SOON_DAYS = 7;

// Order on the list: most urgent first
const STATUS_ORDER = { overdue: 0, missing: 1, incomplete: 2, dueSoon: 3 };
const GAP_STATUSES = ['missing', 'incomplete', 'overdue'];

// ---------------------------------------------------------------------------
// Extra sources (hook for FI-005 consent expirations and the like)
// ---------------------------------------------------------------------------
// A source is { key, label, area, section, load } where
//   load(pool, { clients, ctx, horizon }) resolves to items for those clients:
//   [{ clientID, checkKey, status, detail, dueDate?, lastAt? }]
// with status one of missing / incomplete / overdue / dueSoon. `clients` is
// already limited to the user's sites; items for any other client are dropped.
// A source that throws is reported in failedChecks and skipped.
const extraSources = [];

function addWorklistSource(source) {
  if (!source || !source.key || typeof source.load !== 'function') {
    throw new Error('A worklist source needs a key and a load(pool, { clients, ctx, horizon }) function');
  }
  if (!extraSources.some((s) => s.key === source.key)) extraSources.push(source);
}

// ---------------------------------------------------------------------------

const ALL_CHECKS = Object.entries(AREAS).flatMap(([area, { checks }]) =>
  checks.map((check) => ({ area, check })));

async function loadExtraSource(pool, source, args) {
  try {
    return await source.load(pool, args);
  } catch (err) {
    console.error(`❌ Due items worklist: source ${source.key} failed:`, err.message);
    return null;
  }
}

// sites: allowedSites(req.user) (null = every site)
async function buildWorklist(pool, { sites = null, now } = {}) {
  const ctx = buildContext(now);
  const horizon = addDays(ctx.today, DUE_SOON_DAYS);

  const clients = (await loadActiveClients(pool))
    .filter((c) => canSeeClient(sites, { clientSite: c.site }))
    .map((c) => toClient(c, ctx));

  const checks = [
    ...ALL_CHECKS.map(({ area, check }) => ({
      key: check.key, area, section: check.section, label: check.label, rule: check.rule,
    })),
    ...extraSources.map(({ key, area, section, label, rule }) => ({ key, area, section, label, rule })),
  ];

  const empty = {
    generatedAt: ctx.today.toISOString(),
    dueSoonDays: DUE_SOON_DAYS,
    checks,
    failedChecks: [],
    summary: { clients: clients.length, clientsWithItems: 0, items: 0, byStatus: {} },
    items: [],
  };
  if (clients.length === 0) return empty;

  const [checkData, extraData] = await Promise.all([
    Promise.all(ALL_CHECKS.map(({ check }) => loadCheck(pool, check, ctx))),
    Promise.all(extraSources.map((source) => loadExtraSource(pool, source, { clients, ctx, horizon }))),
  ]);

  const items = [];
  const byID = new Map(clients.map((c) => [c.clientID, c]));
  const clientFields = (client) => ({
    clientID: client.clientID,
    firstName: client.firstName,
    lastName: client.lastName,
    site: client.site,
  });

  clients.forEach((client) => {
    ALL_CHECKS.forEach(({ area, check }, i) => {
      const data = checkData[i];
      if (!data) return; // reported once in failedChecks
      const item = evaluateCheck(check, data, client, ctx);
      const base = {
        ...clientFields(client),
        area,
        checkKey: check.key,
        section: check.section,
        label: check.label,
        lastAt: item.lastAt,
      };
      if (GAP_STATUSES.includes(item.status)) {
        items.push({ ...base, status: item.status, detail: item.detail, dueDate: null });
        return;
      }
      const next = nextDueDate(check, item, data.get(client.clientID) || null, client, ctx);
      if (next?.dueDate && next.dueDate <= horizon) {
        items.push({ ...base, status: 'dueSoon', detail: next.detail || item.detail, dueDate: next.dueDate });
      }
    });
  });

  extraSources.forEach((source, i) => {
    (extraData[i] || []).forEach((it) => {
      const client = byID.get(String(it.clientID));
      if (!client || STATUS_ORDER[it.status] === undefined) return;
      if (it.status === 'dueSoon' && !(it.dueDate && it.dueDate <= horizon)) return;
      items.push({
        ...clientFields(client),
        area: source.area,
        checkKey: it.checkKey || source.key,
        section: source.section,
        label: it.label || source.label,
        status: it.status,
        detail: it.detail || '',
        dueDate: it.dueDate ? fmtDate(it.dueDate) : null,
        lastAt: it.lastAt ? new Date(it.lastAt).toISOString() : null,
      });
    });
  });

  items.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    || (a.dueDate || '').localeCompare(b.dueDate || '')
    || a.lastName.localeCompare(b.lastName)
    || a.firstName.localeCompare(b.firstName)
    || a.section - b.section);

  const byStatus = {};
  items.forEach((it) => { byStatus[it.status] = (byStatus[it.status] || 0) + 1; });

  return {
    ...empty,
    failedChecks: [
      ...ALL_CHECKS.filter((_, i) => !checkData[i]).map(({ check }) => check.key),
      ...extraSources.filter((_, i) => !extraData[i]).map((s) => s.key),
    ],
    summary: {
      clients: clients.length,
      clientsWithItems: new Set(items.map((it) => it.clientID)).size,
      items: items.length,
      byStatus,
    },
    items,
  };
}

module.exports = { buildWorklist, addWorklistSource, DUE_SOON_DAYS, _extraSources: extraSources };
