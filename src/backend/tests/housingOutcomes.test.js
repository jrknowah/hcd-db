// Admin > Reports & Analytics: Housing Outcomes reports (Exit Form).
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');

// Fake DB: records every query and returns the next canned recordset
let queries;
let nextRows;

const fakePool = {
  request() {
    const inputs = {};
    const req = {
      input(name, _type, value) { inputs[name] = value; return req; },
      async query(q) {
        queries.push({ q, inputs });
        return { recordset: nextRows };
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

const router = require('../routes/admin/analytics.cjs');
const { REPORTS } = router._test;

const app = express();
app.use((req, _res, next) => { req.user = { email: 'admin@hope.org', isAdmin: true }; next(); });
app.use('/api/admin/analytics', router);

const HOUSING_KEYS = [
  'exits_by_reason',
  'permanent_housing_by_site',
  'permanent_housing_by_program',
  'permanent_housing_by_month',
  'permanent_housing_type_mix',
];

describe('Housing Outcomes reports', () => {
  beforeEach(() => {
    queries = [];
    nextRows = [];
  });

  it('lists the reports in the catalog under Housing Outcomes', async () => {
    const res = await request(app).get('/api/admin/analytics/reports');
    expect(res.status).toBe(200);
    const housing = res.body.reports.filter((r) => r.category === 'Housing Outcomes').map((r) => r.key);
    expect(housing).toEqual(HOUSING_KEYS);
  });

  it('reads exits from dbo.exit_form in the date range, aggregate only', () => {
    HOUSING_KEYS.forEach((key) => {
      const q = REPORTS[key].sql();
      expect(q).toMatch(/FROM dbo\.exit_form x/);
      expect(q).toMatch(/exitDate >= @startDate AND exitDate < DATEADD\(DAY, 1, @endDate\)/);
      expect(q).toMatch(/GROUP BY/);
      expect(q).not.toMatch(/clientFirstName|clientLastName/);
      // The outer SELECT (after the CTE) never returns a client ID
      expect(q.slice(q.indexOf('WHERE x.exitDate IS NOT NULL'))).not.toMatch(/clientID/);
    });
  });

  it('leaves deaths out of the permanent housing rate, and counts a filled-in housing type as permanent', () => {
    const q = REPORTS.permanent_housing_by_site.sql();
    expect(q).toMatch(/exitReason <> 'Deceased'/);
    expect(q).toMatch(/permanentHousingType IS NOT NULL/);
    expect(REPORTS.exits_by_reason.sql()).not.toMatch(/Deceased/);
  });

  it('groups the rate by site, program and month', () => {
    expect(REPORTS.permanent_housing_by_site.sql()).toMatch(/SELECT site AS site/);
    expect(REPORTS.permanent_housing_by_program.sql()).toMatch(/SELECT program AS program/);
    expect(REPORTS.permanent_housing_by_month.sql()).toMatch(/SELECT FORMAT\(exitDate, 'yyyy-MM'\) AS period/);
  });

  it('suppresses small cells, including the rate of a suppressed row', async () => {
    nextRows = [
      { site: 'Eubanks', permanentHousingPercent: 40, permanentHousingCount: 20, exitCount: 50 },
      { site: 'Percy', permanentHousingPercent: 50, permanentHousingCount: 3, exitCount: 6 },
      { site: 'Arroyo', permanentHousingPercent: 0, permanentHousingCount: 0, exitCount: 12 },
    ];
    const res = await request(app)
      .get('/api/admin/analytics/reports/permanent_housing_by_site?startDate=2026-01-01&endDate=2026-06-30');
    expect(res.status).toBe(200);
    expect(queries[0].inputs).toMatchObject({ startDate: '2026-01-01', endDate: '2026-06-30' });
    const [eubanks, percy, arroyo] = res.body.rows;
    expect(eubanks).toEqual({ site: 'Eubanks', permanentHousingPercent: 40, permanentHousingCount: 20, exitCount: 50 });
    expect(percy).toMatchObject({ permanentHousingPercent: null, permanentHousingCount: null, exitCount: null, __suppressed: true });
    expect(arroyo).toMatchObject({ permanentHousingPercent: 0, permanentHousingCount: 0, exitCount: 12 });
    expect(res.body.suppressedCells).toBe(3);
  });

  it('exports a housing report as CSV with the suppressed cells written as <11', async () => {
    nextRows = [
      { exitReason: 'Moved to Another Housing Opportunity', exitCount: 14 },
      { exitReason: 'Deceased', exitCount: 2 },
    ];
    const res = await request(app)
      .get('/api/admin/analytics/reports/exits_by_reason/export?format=csv&startDate=2026-01-01&endDate=2026-06-30');
    expect(res.status).toBe(200);
    const lines = res.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines).toEqual([
      'Exit Reason,Exit Count',
      'Moved to Another Housing Opportunity,14',
      'Deceased,<11',
    ]);
  });
});
