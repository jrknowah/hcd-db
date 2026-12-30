// FI-006: who viewed or changed which client's chart (middleware/accessAudit.js)
// and the "by client" filter on Admin > Audit (routes/admin/audit.cjs).
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');

// ── Fake DB ────────────────────────────────────────────────────────────────
let auditRows;
let queries;
let columns;      // which optional dbo.AuditLog columns exist
let failInsert;
let insertDelayMs;

function makeRequest() {
  const params = {};
  const req = {
    input(name, _type, value) { params[name] = value; return req; },
    async query(q) {
      queries.push({ q, params: { ...params } });
      if (/COL_LENGTH\('dbo\.AuditLog'/.test(q)) {
        const has = (c) => (columns.includes(c) ? 100 : null);
        return { recordset: [{ userName: has('userName'), clientID: has('clientID'), IPAddress: has('IPAddress'), success: has('success') }] };
      }
      if (/INSERT INTO dbo\.AuditLog/.test(q)) {
        if (insertDelayMs) await new Promise((r) => setTimeout(r, insertDelayMs));
        if (failInsert) throw new Error('AuditLog insert failed');
        const cols = q.match(/\(([^)]*)\)\s*VALUES/)[1].split(',').map((c) => c.trim());
        auditRows.push({ cols, ...params });
        return { recordset: [], rowsAffected: [1] };
      }
      // routes/admin/audit.cjs
      if (/INFORMATION_SCHEMA\.COLUMNS/.test(q)) {
        return {
          recordset: ['auditID', 'userID', 'userName', 'action', 'tableName', 'recordID',
            'clientID', 'timestamp', 'IPAddress', 'success']
            .map((c) => ({ TABLE_NAME: 'AuditLog', COLUMN_NAME: c, DATA_TYPE: c === 'auditID' ? 'int' : 'nvarchar' })),
        };
      }
      if (/COUNT\(\*\) AS total/.test(q)) return { recordset: [{ total: 0 }] };
      if (/INSERT INTO dbo\.\[AuditLog\]/.test(q)) return { recordset: [], rowsAffected: [1] };
      return { recordset: [] };
    },
  };
  return req;
}
const fakePool = { request: makeRequest };

const azureSqlPath = path.resolve(__dirname, '../store/azureSql.js');
require.cache[azureSqlPath] = {
  id: azureSqlPath, filename: azureSqlPath, loaded: true,
  exports: { getPool: async () => fakePool, connectToAzureSQL: async () => fakePool },
};

const { createAccessAudit, resourceTypeFrom, recordIdFrom, requestSucceeded } = require('../middleware/accessAudit.js');
const { clientSiteParam } = require('../middleware/clientSiteAccess.js');

const USER = { email: 'cm@hope.org', userId: 'oid-1', name: 'Case Manager', groups: [] };

// Waits until the fire-and-forget writes have landed
const settle = () => new Promise((r) => setTimeout(r, 20));

function buildApp({ clock, user = USER } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use((req, _res, next) => { if (user) req.user = user; next(); });
  app.use('/api', createAccessAudit({ getPool: async () => fakePool, clock, onError: () => {} }));

  const router = express.Router();
  router.param('clientID', (req, res, next, id) => (id === 'OTHER-SITE'
    ? res.status(403).json({ code: 'CLIENT_ACCESS_DENIED' })
    : next()));
  router.get('/getClientFace/:clientID', (req, res) => res.json({ clientFirstName: 'Secret' }));
  router.put('/updateClientFace/:clientID', (req, res) => res.json({ ok: true }));
  router.post('/encounter-notes', (req, res) => res.status(201).json({ id: 9 }));
  router.delete('/idt-case-manager/:idtCMID', (req, res) => res.json({ deleted: true }));
  router.get('/files/:clientID/:fileName', (req, res) => res.json({}));
  router.get('/sites', (req, res) => res.json([]));
  router.get('/boom/:clientID', () => { throw new Error('route failed'); });
  app.use('/api', router);

  const auth = express.Router();
  auth.get('/:clientID/form/:formType', (req, res) => res.json({}));
  app.use('/api/authorization', auth);
  return app;
}

beforeEach(() => {
  auditRows = [];
  queries = [];
  columns = ['userName', 'clientID', 'IPAddress', 'success'];
  failInsert = false;
  insertDelayMs = 0;
});

describe('access audit middleware', () => {
  it('writes one row for a chart view with user, action, resource, client and IP, and no values', async () => {
    await request(buildApp()).get('/api/getClientFace/C1?tab=face')
      .set('X-Forwarded-For', '203.0.113.9').expect(200);
    await settle();

    expect(auditRows).toHaveLength(1);
    const row = auditRows[0];
    expect(row).toMatchObject({
      userID: 'cm@hope.org',
      userName: 'Case Manager',
      action: 'VIEW_RECORD',
      tableName: 'getClientFace',
      recordID: 'C1',
      clientID: 'C1',
      ip: '203.0.113.9',
      success: true,
    });
    expect(row.timestamp).toBeInstanceOf(Date);
    expect(JSON.parse(row.newValues)).toEqual({ method: 'GET', status: 200 });
    // The response body and query string never reach the audit row
    expect(JSON.stringify(row)).not.toMatch(/Secret|tab=face/);
    expect(row.cols).toEqual(['userID', 'userName', 'action', 'tableName', 'recordID',
      'clientID', 'IPAddress', 'success', 'newValues', 'timestamp']);
  });

  it('maps HTTP methods to actions and takes the client from the body on create', async () => {
    const app = buildApp();
    await request(app).put('/api/updateClientFace/C1').send({ clientFirstName: 'Secret' }).expect(200);
    await request(app).post('/api/encounter-notes').send({ clientID: 'C2', careNote: 'Secret note' }).expect(201);
    await request(app).delete('/api/idt-case-manager/42').expect(200);
    await settle();

    expect(auditRows.map((r) => [r.action, r.tableName, r.recordID, r.clientID])).toEqual([
      ['UPDATE_RECORD', 'updateClientFace', 'C1', 'C1'],
      ['CREATE_RECORD', 'encounter-notes', 'C2', 'C2'],
      // A record-ID-only route logs the record and resource; the client is unknown here
      ['DELETE_RECORD', 'idt-case-manager', '42', null],
    ]);
    expect(JSON.stringify(auditRows)).not.toMatch(/Secret/);
  });

  it('names the resource from the router mount and keeps the form type as the record', async () => {
    await request(buildApp()).get('/api/authorization/C1/form/consentPhoto').expect(200);
    await settle();
    expect(auditRows[0]).toMatchObject({ tableName: 'authorization/form', recordID: 'consentPhoto', clientID: 'C1' });
  });

  it('never writes a file name (it can hold a client name)', async () => {
    await request(buildApp()).get('/api/files/C1/Jane%20Doe%20ID.pdf').expect(200);
    await settle();
    expect(auditRows[0]).toMatchObject({ tableName: 'files', recordID: 'C1', clientID: 'C1' });
    expect(JSON.stringify(auditRows)).not.toMatch(/Jane|pdf/);
  });

  it('records a refused request as a failure', async () => {
    await request(buildApp()).get('/api/getClientFace/OTHER-SITE').expect(403);
    await settle();
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({ clientID: 'OTHER-SITE', success: false });
    expect(JSON.parse(auditRows[0].newValues).status).toBe(403);
  });

  it('does not count a read that finds nothing as a failure', () => {
    // e.g. GET /api/assessment-care-plans/:clientID for a client with no care plan yet
    expect(requestSucceeded('GET', 404)).toBe(true);
    expect(requestSucceeded('HEAD', 404)).toBe(true);
    expect(requestSucceeded('GET', 200)).toBe(true);
    // A change that finds nothing, a refusal and a server error still are
    expect(requestSucceeded('DELETE', 404)).toBe(false);
    expect(requestSucceeded('PUT', 404)).toBe(false);
    expect(requestSucceeded('GET', 403)).toBe(false);
    expect(requestSucceeded('GET', 401)).toBe(false);
    expect(requestSucceeded('GET', 500)).toBe(false);
  });

  it('skips requests that name no client or record, unmatched routes and signed-out callers', async () => {
    await request(buildApp()).get('/api/sites').expect(200);
    await request(buildApp()).get('/api/no-such-route/C1').expect(404);
    await request(buildApp({ user: null })).get('/api/getClientFace/C1').expect(200);
    await settle();
    expect(auditRows).toHaveLength(0);
  });

  it('merges repeat views of the same client and resource within a minute, but never writes', async () => {
    let now = 1_000_000;
    const app = buildApp({ clock: () => now });

    await request(app).get('/api/getClientFace/C1');
    now += 30_000;
    await request(app).get('/api/getClientFace/C1');           // merged
    await request(app).get('/api/getClientFace/C2');           // other client
    await request(app).get('/api/authorization/C1/form/x');    // other resource
    await request(app).put('/api/updateClientFace/C1');
    await request(app).put('/api/updateClientFace/C1');        // writes are never merged
    now += 31_000;
    await request(app).get('/api/getClientFace/C1');           // a minute after the first
    await settle();

    expect(auditRows.map((r) => `${r.action} ${r.tableName} ${r.clientID}`)).toEqual([
      'VIEW_RECORD getClientFace C1',
      'VIEW_RECORD getClientFace C2',
      'VIEW_RECORD authorization/form C1',
      'UPDATE_RECORD updateClientFace C1',
      'UPDATE_RECORD updateClientFace C1',
      'VIEW_RECORD getClientFace C1',
    ]);
  });

  it('keeps users apart when merging views', async () => {
    const audit = createAccessAudit({ getPool: async () => fakePool, onError: () => {} });
    const app = express();
    app.use((req, _res, next) => { req.user = { email: req.get('x-user') }; next(); });
    app.use('/api', audit);
    app.get('/api/getClientFace/:clientID', (req, res) => res.json({}));

    await request(app).get('/api/getClientFace/C1').set('x-user', 'a@hope.org');
    await request(app).get('/api/getClientFace/C1').set('x-user', 'b@hope.org');
    await settle();
    expect(auditRows.map((r) => r.userID)).toEqual(['a@hope.org', 'b@hope.org']);
  });

  it('never fails or slows the request when the audit write fails or is slow', async () => {
    failInsert = true;
    const res = await request(buildApp()).get('/api/getClientFace/C1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ clientFirstName: 'Secret' });

    failInsert = false;
    insertDelayMs = 500;
    const started = Date.now();
    await request(buildApp()).get('/api/getClientFace/C2').expect(200);
    expect(Date.now() - started).toBeLessThan(400);
  });

  it('survives a database that cannot be reached at all', async () => {
    const errors = [];
    const app = express();
    app.use((req, _res, next) => { req.user = USER; next(); });
    app.use('/api', createAccessAudit({
      getPool: async () => { throw new Error('no database'); },
      onError: (err) => errors.push(err.message),
    }));
    app.get('/api/getClientFace/:clientID', (req, res) => res.json({ ok: true }));

    await request(app).get('/api/getClientFace/C1').expect(200);
    await settle();
    expect(errors).toEqual(['no database']);
  });

  it('writes only the columns the table has before AccessAudit.sql is run', async () => {
    columns = ['userName', 'clientID'];
    await request(buildApp()).get('/api/getClientFace/C1').expect(200);
    await settle();
    expect(auditRows[0].cols).toEqual(['userID', 'userName', 'action', 'tableName', 'recordID',
      'clientID', 'newValues', 'timestamp']);
  });

  it('logs the record and resource for a route that names only a record ID', () => {
    expect(recordIdFrom({ clientID: 'C1', documentID: 'D9' })).toBe('D9');
    expect(recordIdFrom({ clientID: 'C1', fileName: 'Jane Doe.pdf' })).toBeNull();
    expect(recordIdFrom({ id: 'not an id; drop table' })).toBeNull();
    expect(resourceTypeFrom({ baseUrl: '/api/section5', route: { path: '/:clientID/mar/:marID' } }))
      .toBe('section5/mar');
  });

  it('is mounted once, right after the sign-in gate and the site check', async () => {
    const fs = await import('fs');
    const server = fs.readFileSync(path.resolve(__dirname, '../server.cjs'), 'utf8');
    const gate = server.indexOf("require('./middleware/clientSiteAccess.js').clientSiteFromRequest");
    const audit = server.indexOf("require('./middleware/accessAudit.js').createAccessAudit()");
    const firstClientRouter = server.indexOf("require('./routes/clients.js')");
    expect(gate).toBeGreaterThan(0);
    expect(audit).toBeGreaterThan(gate);
    expect(audit).toBeLessThan(firstClientRouter);
    expect(server.split('createAccessAudit(').length - 1).toBe(1);
  });
});

describe('Admin > Audit "by client" filter', () => {
  const buildAuditApp = () => {
    const router = require('../routes/admin/audit.cjs');
    const app = express();
    app.use((req, _res, next) => { req.user = { email: 'it@hope.org', name: 'IT' }; next(); });
    app.use('/api/admin/audit', router);
    return app;
  };

  const listQuery = () => queries.find((x) => /OFFSET @offset/.test(x.q));

  it('matches the client and its previous stays, by bound parameters', async () => {
    await request(buildAuditApp()).get('/api/admin/audit?clientID=C1_A').expect(200);
    const list = listQuery();
    expect(list.q).toMatch(/\[clientID\] = @clientID OR \[clientID\] LIKE @clientIDStays/);
    expect(list.params).toMatchObject({ clientID: 'C1_A', clientIDStays: 'C1[_]A~%' });
  });

  it('matches one stay exactly when a stay ID is given', async () => {
    await request(buildAuditApp()).get('/api/admin/audit?clientID=C1~2').expect(200);
    const list = listQuery();
    expect(list.q).toMatch(/\[clientID\] = @clientID/);
    expect(list.q).not.toMatch(/clientIDStays/);
    expect(list.params.clientID).toBe('C1~2');
  });

  it('treats rows without a success flag as completed', async () => {
    await request(buildAuditApp()).get('/api/admin/audit?success=true').expect(200);
    expect(listQuery().q).toMatch(/\(\[success\] = 1 OR \[success\] IS NULL\)/);
    expect(listQuery().q).toMatch(/ISNULL\(\[success\], CAST\(1 AS BIT\)\) AS Success/);
  });
});
