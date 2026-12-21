// "My due items" worklist on the client dashboard (FI-004).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');

// Fake DB: table name -> rows its grouped query returns (as in documentationReport.test.js)
let rows;
let failing;
let audit;

const tableOf = (q) => {
  if (/INSERT INTO dbo\.AuditLog/.test(q)) return 'AuditLog';
  if (/FROM Clients c/.test(q)) return 'Clients';
  return q.match(/FROM\s+(?:dbo\.)?(\w+)/)[1];
};

const fakePool = {
  request() {
    const inputs = {};
    const req = {
      input(name, _type, value) { inputs[name] = value; return req; },
      async query(q) {
        const table = tableOf(q);
        if (table === 'AuditLog') { audit.push(inputs); return { recordset: [] }; }
        if (failing.has(table)) throw new Error(`Invalid object name '${table}'`);
        return { recordset: rows[table] || [] };
      },
    };
    return req;
  },
};

const azureSqlPath = path.resolve(__dirname, '../store/azureSql.js');
require.cache[azureSqlPath] = {
  id: azureSqlPath, filename: azureSqlPath, loaded: true,
  exports: { getPool: async () => fakePool, connectToAzureSQL: async () => fakePool },
};

const router = require('../routes/worklist.js');
const { buildWorklist, addWorklistSource, _extraSources } = require('../services/dueItemsWorklist.cjs');
const { buildReport } = require('../services/documentationDeadlines.cjs');
const { SITE_GROUPS } = require('../config/siteAccess');

const app = express();
let user;
app.use((req, _res, next) => { req.user = user; next(); });
app.use('/api/worklist', router);

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY_MS);
const client = (clientID, admittedDaysAgo, extra = {}) => ({
  clientID, firstName: 'First', lastName: `Last${clientID}`, site: 'Eubanks',
  admitDate: daysAgo(admittedDaysAgo), ...extra,
});
const itemsFor = (worklist, clientID, checkKey) =>
  worklist.items.filter((it) => it.clientID === clientID && (!checkKey || it.checkKey === checkKey));

describe('GET /api/worklist/due', () => {
  beforeEach(() => {
    rows = {};
    failing = new Set();
    audit = [];
    user = { email: 'cm@hope.org', name: 'Case Manager', isAdmin: false, groups: [] };
  });
  afterEach(() => { _extraSources.length = 0; });

  it('needs a signed-in user', async () => {
    user = undefined;
    const res = await request(app).get('/api/worklist/due');
    expect(res.status).toBe(401);
  });

  it('lists only clients at the user\'s sites, and logs the view', async () => {
    rows.Clients = [client('E1', 60), client('P1', 60, { site: 'Pacific' })];
    user = { email: 'cm@hope.org', isAdmin: false, groups: [SITE_GROUPS.Eubanks] };
    const res = await request(app).get('/api/worklist/due');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(new Set(res.body.items.map((it) => it.clientID))).toEqual(new Set(['E1']));
    expect(res.body.summary).toMatchObject({ clients: 1, clientsWithItems: 1 });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ userID: 'cm@hope.org', action: 'VIEW_REPORT', tableName: 'DueItemsWorklist' });
    expect(JSON.parse(audit[0].newValues)).toEqual({
      report: 'worklist/due', clientCount: 1, itemCount: res.body.items.length,
    });
  });

  it('lists nothing when the user is in no site group under strict site access', async () => {
    rows.Clients = [client('E1', 60)];
    process.env.SITE_ACCESS_STRICT = 'true';
    const res = await request(app).get('/api/worklist/due');
    delete process.env.SITE_ACCESS_STRICT;
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.summary.clients).toBe(0);
  });

  it('lists the same gaps as the admin documentation reports, from both areas', async () => {
    rows.Clients = [client('C1', 60)];
    const worklist = await buildWorklist(fakePool);
    const [behavioral, nursing] = await Promise.all([
      buildReport(fakePool, 'behavioral'), buildReport(fakePool, 'nursing'),
    ]);
    const gaps = (report) => Object.entries(report.clients[0].items)
      .filter(([, it]) => ['missing', 'incomplete', 'overdue'].includes(it.status))
      .map(([key, it]) => `${key}:${it.status}`);
    const listed = itemsFor(worklist, 'C1').filter((it) => it.status !== 'dueSoon')
      .map((it) => `${it.checkKey}:${it.status}`);
    expect(new Set(listed)).toEqual(new Set([...gaps(behavioral), ...gaps(nursing)]));
    expect(itemsFor(worklist, 'C1', 'nursingAssessment')[0]).toMatchObject({
      area: 'nursing', section: 5, label: 'Nursing Assessment', status: 'missing',
    });
  });

  it('lists records still inside their grace period that fall due within 7 days', async () => {
    rows.Clients = [client('C1', 1), client('C2', 25)];
    const worklist = await buildWorklist(fakePool);
    // Face sheet: 72 hours from admission -> due in 2 days
    const [face] = itemsFor(worklist, 'C1', 'faceSheet');
    expect(face).toMatchObject({ status: 'dueSoon', section: 1 });
    expect(face.dueDate).toBe(new Date(daysAgo(1).getTime() + 3 * DAY_MS).toISOString().slice(0, 10));
    // Care plan: 30 days from admission -> C1 is not due for weeks, C2 in 5 days
    expect(itemsFor(worklist, 'C1', 'carePlan')).toEqual([]);
    expect(itemsFor(worklist, 'C2', 'carePlan')[0]).toMatchObject({ status: 'dueSoon', section: 4 });
  });

  it('lists up-to-date records whose next update falls due within 7 days', async () => {
    rows.Clients = [client('C1', 300), client('C2', 300)];
    rows.IDTCaseManager = [
      { clientID: 'C1', total: 1, lastAt: daysAgo(85) },
      { clientID: 'C2', total: 1, lastAt: daysAgo(30) },
    ];
    const worklist = await buildWorklist(fakePool);
    expect(itemsFor(worklist, 'C1', 'caseManagerIdt')[0]).toMatchObject({ status: 'dueSoon', section: 6 });
    expect(itemsFor(worklist, 'C2', 'caseManagerIdt')).toEqual([]);
  });

  it('asks for this week\'s encounter notes from clients who were here when the week started', async () => {
    rows.Clients = [client('C1', 60)];
    rows.EncounterNotes = [{ clientID: 'C1', total: 10, drafts: 0, lastWeek: 2, thisWeek: 1, lastAt: daysAgo(1) }];
    const worklist = await buildWorklist(fakePool);
    expect(itemsFor(worklist, 'C1', 'encounterNotes')[0]).toMatchObject({
      status: 'dueSoon', detail: '1 of 2 notes this week',
    });
  });

  it('puts the most urgent items first', async () => {
    rows.Clients = [client('C1', 300)];
    rows.CarePlans = [{ clientID: 'C1', total: 1, drafts: 1, lastAt: daysAgo(3) }];
    rows.IDTCaseManager = [{ clientID: 'C1', total: 1, lastAt: daysAgo(120) }];
    const worklist = await buildWorklist(fakePool);
    const order = { overdue: 0, missing: 1, incomplete: 2, dueSoon: 3 };
    const ranks = worklist.items.map((it) => order[it.status]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(worklist.items[0].status).toBe('overdue');
  });

  it('skips a check whose table fails and reports it', async () => {
    rows.Clients = [client('C1', 60)];
    failing.add('nursing_admission');
    const worklist = await buildWorklist(fakePool);
    expect(worklist.failedChecks).toEqual(['nursingAssessment']);
    expect(itemsFor(worklist, 'C1', 'nursingAssessment')).toEqual([]);
    expect(itemsFor(worklist, 'C1', 'nursingScreening')[0].status).toBe('missing');
  });

  it('takes items from extra sources, such as consent expirations, for the user\'s clients only', async () => {
    rows.Clients = [client('E1', 60), client('P1', 60, { site: 'Pacific' })];
    const soon = new Date(Date.now() + 3 * DAY_MS).toISOString().slice(0, 10);
    addWorklistSource({
      key: 'consentExpiry', area: 'behavioral', section: 2, label: 'Consent expiring',
      // P1 is at another site: dropped even if a source returns it.
      // The 2999 item is not due within 7 days: dropped too.
      load: async () => [
        { clientID: 'E1', status: 'dueSoon', detail: 'Release of information expires', dueDate: soon },
        { clientID: 'P1', status: 'overdue', detail: 'Expired' },
        { clientID: 'E1', status: 'dueSoon', dueDate: '2999-01-01' },
      ],
    });
    user = { email: 'cm@hope.org', isAdmin: false, groups: [SITE_GROUPS.Eubanks] };
    const res = await request(app).get('/api/worklist/due');
    const extra = res.body.items.filter((it) => it.checkKey === 'consentExpiry');
    expect(extra).toEqual([expect.objectContaining({
      clientID: 'E1', section: 2, status: 'dueSoon', dueDate: soon, detail: 'Release of information expires',
    })]);
    expect(res.body.checks.map((c) => c.key)).toContain('consentExpiry');
  });
});
