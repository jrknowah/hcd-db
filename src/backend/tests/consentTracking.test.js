// Section 2 consents: expiration / revocation tracking (FI-005) and the
// template version stamped on signing (FI-009).
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');
const sql = require('mssql');

// ── Fake DB ────────────────────────────────────────────────────────────────
let rows;          // AuthorizationForms keyed by `${clientID}:${formType}`
let revocations;   // ConsentRevocations
let auditRows;
let writes;        // params of INSERT/UPDATE AuthorizationForms

const ymd = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);

function makeRequest() {
  const params = {};
  const req = {
    input(name, _type, value) { params[name] = value; return req; },
    async query(q) {
      const key = `${params.clientID}:${params.formType}`;
      if (/INSERT INTO dbo\.ConsentRevocations/.test(q)) {
        const form = Object.values(rows).find(r => r.formID === params.formID);
        revocations.push({ ...params, revocationID: revocations.length + 1, signedAt: form.completedAt });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/INSERT INTO dbo\.AuditLog/.test(q)) {
        auditRows.push({ ...params });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/FROM dbo\.ConsentRevocations cr\s+JOIN/.test(q)) {
        const form = Object.values(rows).find(r => r.formID === params.formID);
        const hit = revocations.filter(r => r.formID === params.formID && r.signedAt === form.completedAt);
        return { recordset: hit.slice(0, 1) };
      }
      if (/OUTER APPLY/.test(q)) {
        const signed = Object.values(rows).filter(r =>
          r.clientID === params.clientID && ['completed', 'submitted', 'approved'].includes(r.status));
        return {
          recordset: signed.map(r => {
            const rev = revocations.find(x => x.formID === r.formID && x.signedAt === r.completedAt);
            return {
              ...r,
              revocationID: rev?.revocationID ?? null,
              revokedDate: rev ? ymd(rev.revokedDate) : null,
              revocationMethod: rev?.method ?? null,
              revocationReason: rev?.reason ?? null,
              revocationRecordedBy: rev?.recordedBy ?? null,
              revocationRecordedAt: rev?.recordedAt ?? null,
            };
          }).filter(r => q.includes(`'${r.formType}'`)),
        };
      }
      if (/INSERT INTO AuthorizationForms|UPDATE AuthorizationForms/.test(q)) {
        writes.push({ ...params });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/^\s*SELECT/i.test(q) && /FROM AuthorizationForms/.test(q)) {
        return { recordset: rows[key] ? [rows[key]] : [] };
      }
      return { recordset: [], rowsAffected: [1] };
    },
  };
  return req;
}

const fakePool = { request: makeRequest };

class FakeTransaction {
  async begin() {}
  async commit() {}
  async rollback() {}
  request() { return makeRequest(); }
}

const azureSqlPath = path.resolve(__dirname, '../store/azureSql.js');
require.cache[azureSqlPath] = {
  id: azureSqlPath, filename: azureSqlPath, loaded: true,
  exports: { poolPromise: Promise.resolve(fakePool), getPool: async () => fakePool },
};
sql.Transaction = FakeTransaction;

const authSigRouter = require('../routes/authSig.js');
const {
  computeConsentDates, consentStatus, addYears, getClientConsentStatuses, CONSENT_FORM_TYPES,
} = require('../utils/consentStatus.js');
const { templateVersionFor } = require('../config/formTemplates.js');
const { todayAtSites } = require('../utils/clientStatus.js');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { email: 'cm@hope.org', name: 'Case Manager', isAdmin: false, groups: [] };
    next();
  });
  app.use('/api/authorization', authSigRouter);
  return app;
}

const signed = (formType, overrides = {}) => ({
  formID: Object.keys(rows).length + 1,
  clientID: 'C1',
  formType,
  formData: '{}',
  status: 'completed',
  completedBy: 'cm@hope.org',
  completedAt: new Date('2024-03-01T18:00:00Z'),
  consentEffectiveDate: null,
  consentExpirationDate: null,
  templateVersion: null,
  ...overrides,
});

beforeEach(() => {
  rows = {};
  revocations = [];
  auditRows = [];
  writes = [];
});

describe('consent terms', () => {
  it('LAHMIS lasts seven years and Authorization for Disclosure five, from the signing date at the sites', () => {
    // 2024-03-02 01:00 UTC is still 1 March in Los Angeles
    const signedAt = new Date('2024-03-02T01:00:00Z');
    expect(computeConsentDates('lahmis', {}, signedAt))
      .toEqual({ effectiveDate: '2024-03-01', expirationDate: '2031-03-01', termSource: 'default' });
    expect(computeConsentDates('authDisclosure', {}, signedAt).expirationDate).toBe('2029-03-01');
  });

  it('uses the form\'s own effective and expiration dates when it has them', () => {
    expect(computeConsentDates('healthDisclosure',
      { authClientEffDate: '2025-01-10', authClientExpDate: '2026-01-10' }, new Date('2025-01-12T18:00:00Z')))
      .toEqual({ effectiveDate: '2025-01-10', expirationDate: '2026-01-10', termSource: 'form' });
    // old field name on consentPhoto
    expect(computeConsentDates('consentPhoto', { consentPhotoExpireDate: '2025-06-01' }, new Date('2024-06-01T18:00:00Z')).expirationDate)
      .toBe('2025-06-01');
  });

  it('consents with no stated term do not expire; acknowledgements are not consents', () => {
    expect(computeConsentDates('phiRelease', {}, new Date('2024-03-01T18:00:00Z')))
      .toEqual({ effectiveDate: '2024-03-01', expirationDate: null, termSource: 'none' });
    expect(computeConsentDates('orientation', {}, new Date()).effectiveDate).toBeNull();
    expect(CONSENT_FORM_TYPES).not.toContain('orientation');
  });

  it('handles 29 February', () => {
    expect(addYears('2024-02-29', 5)).toBe('2029-02-28');
  });

  it('status: revoked beats everything, then expired, expiring within 30 days, active', () => {
    const today = '2026-12-21';
    expect(consentStatus({ expirationDate: '2030-01-01', revokedDate: '2026-12-01' }, today)).toBe('revoked');
    expect(consentStatus({ expirationDate: '2026-12-20' }, today)).toBe('expired');
    expect(consentStatus({ expirationDate: '2026-12-21' }, today)).toBe('expiring');
    expect(consentStatus({ expirationDate: '2027-01-20' }, today)).toBe('expiring');
    expect(consentStatus({ expirationDate: '2027-01-21' }, today)).toBe('active');
    expect(consentStatus({ expirationDate: null }, today)).toBe('active');
  });
});

describe('stamping on signing', () => {
  it('stores the template version and consent dates when a consent is signed', async () => {
    const res = await request(buildApp())
      .post('/api/authorization/C1/form/lahmis')
      .send({ signature: 'Jane Client' });
    expect(res.status).toBe(200);
    const w = writes[0];
    expect(w.templateVersion).toBe(templateVersionFor('lahmis'));
    const eff = todayAtSites();
    expect(ymd(w.consentEffectiveDate)).toBe(eff);
    expect(ymd(w.consentExpirationDate)).toBe(addYears(eff, 7));
  });

  it('leaves them empty while a form is unsigned', async () => {
    await request(buildApp()).post('/api/authorization/C1/form/lahmis').send({ someField: 'x' });
    expect(writes[0].templateVersion).toBeNull();
    expect(writes[0].consentExpirationDate).toBeNull();
  });

  it('stamps the version on acknowledgements too, without consent dates', async () => {
    await request(buildApp()).post('/api/authorization/C1/form/grievances').send({ clientGrievanceSign: 'Jane Client' });
    expect(writes[0].templateVersion).toBe(templateVersionFor('grievances'));
    expect(writes[0].consentEffectiveDate).toBeNull();
  });
});

describe('GET /:clientID/consents and the helper', () => {
  it('lists signed consents with status, working out dates for rows signed before the columns existed', async () => {
    rows['C1:lahmis'] = signed('lahmis');
    rows['C1:consentPhoto'] = signed('consentPhoto', {
      formData: JSON.stringify({ consentPhotoEffectiveDate: '2026-01-01', consentPhotoExpirationDate: '2027-01-05' }),
    });
    rows['C1:orientation'] = signed('orientation');
    rows['C1:phiRelease'] = signed('phiRelease', { status: 'in_progress', completedAt: null });

    const consents = await getClientConsentStatuses(fakePool, 'C1', { now: new Date('2026-12-21T20:00:00Z') });
    expect(consents.map(c => c.formType)).toEqual(['lahmis', 'consentPhoto']);
    expect(consents[0]).toMatchObject({ expirationDate: '2031-03-01', status: 'active', templateVersion: null });
    expect(consents[1]).toMatchObject({ expirationDate: '2027-01-05', status: 'expiring', daysUntilExpiration: 15 });

    const res = await request(buildApp()).get('/api/authorization/C1/consents');
    expect(res.status).toBe(200);
    expect(res.body.consents).toHaveLength(2);
  });

  it('prefers the stored dates', async () => {
    rows['C1:authDisclosure'] = signed('authDisclosure', {
      consentEffectiveDate: new Date('2020-01-01T00:00:00Z'),
      consentExpirationDate: new Date('2025-01-01T00:00:00Z'),
    });
    const [c] = await getClientConsentStatuses(fakePool, 'C1', { now: new Date('2026-12-21T20:00:00Z') });
    expect(c).toMatchObject({ effectiveDate: '2020-01-01', expirationDate: '2025-01-01', status: 'expired' });
  });
});

describe('POST /:clientID/form/:formType/revoke', () => {
  const revoke = (formType, body) =>
    request(buildApp()).post(`/api/authorization/C1/form/${formType}/revoke`).send(body);

  it('records the revocation and an audit row without the free-text reason, and keeps the form', async () => {
    rows['C1:lahmis'] = signed('lahmis');
    const before = { ...rows['C1:lahmis'] };

    const res = await revoke('lahmis', { method: 'Written', revokedDate: '2026-12-01', reason: 'Client asked in writing' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ formType: 'lahmis', revokedDate: '2026-12-01', method: 'written', recordedBy: 'cm@hope.org' });

    expect(revocations).toHaveLength(1);
    expect(revocations[0]).toMatchObject({ method: 'written', reason: 'Client asked in writing', recordedBy: 'cm@hope.org', recordedByName: 'Case Manager' });
    expect(ymd(revocations[0].revokedDate)).toBe('2026-12-01');

    expect(auditRows).toHaveLength(1);
    expect(auditRows[0].action).toBe('REVOKE_CONSENT');
    expect(auditRows[0].clientID).toBe('C1');
    expect(auditRows[0].newValues).not.toContain('Client asked');

    expect(rows['C1:lahmis']).toEqual(before);
    expect(writes).toHaveLength(0);

    const [c] = await getClientConsentStatuses(fakePool, 'C1');
    expect(c.status).toBe('revoked');
    expect(c.revocation).toMatchObject({ revokedDate: '2026-12-01', method: 'written' });
  });

  it('refuses a second revocation of the same signing', async () => {
    rows['C1:lahmis'] = signed('lahmis');
    await revoke('lahmis', { method: 'verbal' });
    const res = await revoke('lahmis', { method: 'verbal' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONSENT_ALREADY_REVOKED');
    expect(revocations).toHaveLength(1);
  });

  it('a new signature after unlock is a new consent: the old revocation no longer applies', async () => {
    rows['C1:lahmis'] = signed('lahmis');
    await revoke('lahmis', { method: 'verbal' });
    rows['C1:lahmis'].completedAt = new Date('2026-12-20T18:00:00Z');
    const [c] = await getClientConsentStatuses(fakePool, 'C1');
    expect(c.status).toBe('active');
    expect(revocations).toHaveLength(1);
  });

  it('validates method, date and form type', async () => {
    rows['C1:lahmis'] = signed('lahmis');
    expect((await revoke('lahmis', { method: 'email' })).status).toBe(422);
    expect((await revoke('lahmis', { method: 'verbal', revokedDate: '2099-01-01' })).status).toBe(422);
    expect((await revoke('lahmis', { method: 'verbal', revokedDate: '12/01/2026' })).status).toBe(422);
    expect((await revoke('lahmis', { method: 'verbal', revokedDate: '2020-01-01' })).status).toBe(422);
    expect((await revoke('orientation', { method: 'verbal' })).status).toBe(400);
    expect(revocations).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  it('only a signed consent can be revoked', async () => {
    rows['C1:lahmis'] = signed('lahmis', { status: 'in_progress', completedAt: null });
    const res = await revoke('lahmis', { method: 'verbal' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONSENT_NOT_SIGNED');
    expect((await revoke('authDisclosure', { method: 'verbal' })).status).toBe(409);
  });
});
