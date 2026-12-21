// FI-007: submit-and-lock and soft delete for IDT case manager notes,
// re-assessments, Bio-Social and misc documents (utils/recordLifecycle.js).
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');
const sql = require('mssql');

const IT_GROUP = '47e60a70-aeab-4f3e-80bd-940cc951622f';
const LEVEL1_GROUP = 'f47eca14-0206-4719-91c7-fba7b2be382c';
const CASE_GROUP = '59b40286-56c6-4b1e-8de2-854c7d91179b';
const PACIFIC_GROUP = '1985ac8b-285d-45c1-9d0e-1ded3d3f6fca';

// ── Fake DB ────────────────────────────────────────────────────────────────
const TABLES = {
  IDTCaseManager: 'idtCMID',
  ReassessmentData: 'reassessmentID',
  BioSocialAssessment: 'bioSocialID',
  MiscDocuments: 'documentID',
};
let db;
let versions;
let auditRows;
let queries;
let nextId;

const tableOf = (q) => Object.keys(TABLES).find((t) => new RegExp(`(dbo\\.)?${t}\\b`).test(q));
const rowsOf = (t) => db[t];
const active = (row) => row.active !== 0 && row.active !== false;

function makeRequest() {
  const params = {};
  const req = {
    input(name, _type, value) { params[name] = value; return req; },
    async query(q) {
      queries.push({ q, params: { ...params } });
      const t = tableOf(q);
      const idCol = t && TABLES[t];
      const byId = () => rowsOf(t)[params.id ?? params[idCol]];

      if (/INSERT INTO dbo\.Section4RecordVersions/.test(q)) {
        versions.push({ ...params });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/INSERT INTO dbo\.AuditLog/.test(q)) {
        auditRows.push({ ...params });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/FROM dbo\.Clients/.test(q)) {
        return { recordset: [{ clientSite: 'Eubanks' }] };
      }
      if (/FROM Clients/.test(q)) {
        return { recordset: [{ clientID: params.clientID }] };
      }
      if (/COLUMNPROPERTY/.test(q)) return { recordset: [], rowsAffected: [0] };

      // ── recordLifecycle generic statements ──
      if (/^\s*SELECT clientID, submissionStatus FROM/.test(q)) {
        const row = byId();
        const ok = row && (!/active = 1/.test(q) || active(row));
        return { recordset: ok ? [row] : [] };
      }
      if (/WITH \(UPDLOCK, HOLDLOCK\)\s+WHERE/.test(q) && !/IF NOT EXISTS/.test(q)) {
        const row = byId();
        return { recordset: row && active(row) ? [{ ...row }] : [] };
      }
      if (/SET active = 0, deletedBy/.test(q)) {
        const row = byId();
        if (!row || !active(row)) return { recordset: [], rowsAffected: [0] };
        Object.assign(row, { active: 0, deletedBy: params.deletedBy, deletedAt: params.deletedAt, deleteReason: params.deleteReason });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/SET submissionStatus = 'draft',\s+submittedBy\s+= NULL/.test(q)) {
        const row = byId();
        Object.assign(row, {
          submissionStatus: 'draft', submittedBy: null, submittedAt: null,
          unlockedBy: params.unlockedBy, unlockReason: params.unlockReason,
        });
        if (/completionStatus = 'In Progress'/.test(q)) row.completionStatus = 'In Progress';
        return { recordset: [], rowsAffected: [1] };
      }
      if (/SET submissionStatus = 'submitted',/.test(q)) {
        const row = rowsOf(t)[params.id ?? params.bioSocialID];
        if (!row || row.submissionStatus !== 'draft' || !active(row)) return { recordset: [], rowsAffected: [0] };
        Object.assign(row, { submissionStatus: 'submitted', submittedBy: params.submittedBy, submittedAt: params.submittedAt });
        if (/completionStatus = 'Complete'/.test(q)) Object.assign(row, { completionStatus: 'Complete', completedBy: params.submittedBy });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/^\s*SELECT \* FROM dbo\.\w+ WHERE \w+ = @id\s*$/.test(q)) {
        const row = byId();
        return { recordset: row ? [{ ...row }] : [] };
      }

      // ── IDT case manager ──
      if (/INSERT INTO dbo\.IDTCaseManager/.test(q)) {
        const row = {
          idtCMID: nextId++, clientID: params.clientID, idtGoals: params.idtGoals,
          createdBy: params.updatedBy, updatedBy: params.updatedBy, active: 1,
          submissionStatus: params.submissionStatus, submittedBy: params.submittedBy, submittedAt: params.submittedAt,
        };
        db.IDTCaseManager[row.idtCMID] = row;
        return { recordset: [{ ...row }], rowsAffected: [1] };
      }
      if (/UPDATE dbo\.IDTCaseManager\s+SET\s+idtMemberSituation/.test(q)) {
        const row = db.IDTCaseManager[params.idtCMID];
        if (!row || row.submissionStatus !== 'draft' || !active(row)) return { recordset: [], rowsAffected: [0] };
        Object.assign(row, {
          idtGoals: params.idtGoals, updatedBy: params.updatedBy,
          submissionStatus: params.submissionStatus, submittedBy: params.submittedBy, submittedAt: params.submittedAt,
        });
        return { recordset: [{ ...row }], rowsAffected: [1] };
      }
      if (/FROM dbo\.IDTCaseManager\s+WHERE clientID = @clientID AND active = 1/.test(q)) {
        return { recordset: Object.values(db.IDTCaseManager).filter((r) => r.clientID === params.clientID && active(r)).map((r) => ({ ...r })) };
      }

      // ── Re-assessments (services/reassessmentService.js) ──
      if (/INSERT INTO ReassessmentData/.test(q)) {
        db.ReassessmentData[params.reassessmentID] = {
          reassessmentID: params.reassessmentID, clientID: params.clientID, createdBy: params.createdBy,
          completionStatus: params.completionStatus, active: 1,
          submissionStatus: params.submissionStatus, submittedBy: params.submittedBy, submittedAt: params.submittedAt,
        };
        return { recordset: [], rowsAffected: [1] };
      }
      if (/UPDATE ReassessmentData SET/.test(q)) {
        const row = db.ReassessmentData[params.reassessmentID];
        if (!row || row.submissionStatus !== 'draft' || !active(row)) return { recordset: [], rowsAffected: [0] };
        Object.assign(row, {
          currentSymp: params.currentSymp, completionStatus: params.completionStatus, updatedBy: params.updatedBy,
          submissionStatus: params.submissionStatus, submittedBy: params.submittedBy, submittedAt: params.submittedAt,
        });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/FROM ReassessmentData WHERE reassessmentID = @reassessmentID AND active = 1/.test(q)) {
        const row = db.ReassessmentData[params.reassessmentID];
        return { recordset: row && active(row) ? [{ ...row }] : [] };
      }
      if (/FROM ReassessmentData\s+WHERE clientID = @clientID AND active = 1/.test(q)) {
        return { recordset: Object.values(db.ReassessmentData).filter((r) => r.clientID === params.clientID && active(r)).map((r) => ({ ...r })) };
      }

      // ── Bio-Social ──
      if (/SELECT (TOP 1 )?bioSocialID(, assessmentID, submissionStatus)? FROM BioSocialAssessment/.test(q)) {
        return { recordset: Object.values(db.BioSocialAssessment).filter((r) => r.clientID === params.clientID).map((r) => ({ ...r })) };
      }
      if (/UPDATE BioSocialAssessment SET\s+-- Financial/.test(q)) {
        const row = db.BioSocialAssessment[params.bioSocialID];
        if (!row || row.submissionStatus !== 'draft') return { recordset: [], rowsAffected: [0] };
        Object.assign(row, { clientCalWorks: params.clientCalWorks, updatedBy: params.updatedBy });
        return { recordset: [], rowsAffected: [1] };
      }
      if (/INSERT INTO BioSocialAssessment/.test(q)) {
        db.BioSocialAssessment[params.bioSocialID] = {
          bioSocialID: params.bioSocialID, clientID: params.clientID, createdBy: params.createdBy,
          completionStatus: params.completionStatus, submissionStatus: 'draft',
        };
        return { recordset: [], rowsAffected: [1] };
      }
      if (/FROM AssessmentCarePlans/.test(q)) return { recordset: [] };

      // ── Misc documents ──
      if (/IF NOT EXISTS \(SELECT 1 FROM dbo\.MiscDocuments/.test(q)) {
        let row = Object.values(db.MiscDocuments).find((r) => r.clientID === params.clientID && r.blobName === params.blobName);
        if (!row) {
          row = {
            documentID: nextId++, clientID: params.clientID, blobName: params.blobName,
            originalFileName: params.originalFileName, documentCategory: params.documentCategory,
            uploadedBy: params.uploadedBy, createdBy: params.createdBy, tags: params.tags, relatedDocuments: '[]',
            active: 1, submissionStatus: params.submissionStatus, submittedBy: params.submittedBy,
          };
          db.MiscDocuments[row.documentID] = row;
        }
        return { recordset: [{ ...row }], rowsAffected: [1] };
      }
      if (/UPDATE dbo\.MiscDocuments\s+SET documentCategory|UPDATE dbo\.MiscDocuments\s+SET documentDescription/.test(q)) {
        const row = db.MiscDocuments[params.documentID];
        if (!row || row.submissionStatus !== 'draft' || !active(row)) return { recordset: [], rowsAffected: [0] };
        if ('documentDescription' in params) row.documentDescription = params.documentDescription;
        if ('documentCategory' in params) row.documentCategory = params.documentCategory;
        row.updatedBy = params.updatedBy;
        return { recordset: [{ ...row }], rowsAffected: [1] };
      }
      if (/FROM dbo\.MiscDocuments\s+WHERE clientID = @clientID AND blobName IS NOT NULL/.test(q)) {
        return { recordset: Object.values(db.MiscDocuments).filter((r) => r.clientID === params.clientID).map((r) => ({ ...r })) };
      }

      return { recordset: [], rowsAffected: [0] };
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

const stubModule = (relPath, exports) => {
  const p = path.resolve(__dirname, relPath);
  require.cache[p] = { id: p, filename: p, loaded: true, exports };
};
stubModule('../store/azureSql.js', {
  poolPromise: Promise.resolve(fakePool),
  getPool: async () => fakePool,
  connectToAzureSQL: async () => fakePool,
});
stubModule('../config/logAction.js', { logUserAction: async () => {} });
sql.Transaction = FakeTransaction;

const idtRouter = require('../routes/idtNoteCm.js');
const reassessmentRouter = require('../routes/reassessment.js');
const bioSocialRouter = require('../routes/bioSocial.js');
const miscDocRouter = require('../routes/MiscDoc.js');

// Stand-in for middleware/apiAuthGate.js: every /api request is signed in
function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    if (!req.headers['x-test-user']) return res.status(401).json({ code: 'AUTH_REQUIRED' });
    req.user = JSON.parse(req.headers['x-test-user']);
    next();
  });
  app.use('/api', idtRouter);
  app.use('/api', reassessmentRouter);
  app.use('/api', bioSocialRouter);
  app.use('/api', miscDocRouter);
  return app;
}

const asUser = (user) => ({ 'x-test-user': JSON.stringify(user) });
const itAdmin = { email: 'it@hope.org', isAdmin: true, groups: [IT_GROUP] };
const level1 = { email: 'lead@hope.org', name: 'Lee Lead', isAdmin: false, groups: [LEVEL1_GROUP] };
const caseManager = { email: 'cm@hope.org', isAdmin: false, groups: [CASE_GROUP] };
const pacificStaff = { email: 'pac@hope.org', isAdmin: false, groups: [CASE_GROUP, PACIFIC_GROUP] };

const SUBMITTED_AT = new Date('2026-10-01T17:00:00Z');
const idtRow = (o = {}) => ({
  idtCMID: 7, clientID: 'C1', idtGoals: 'Housing', createdBy: 'cm@hope.org', active: 1,
  submissionStatus: 'submitted', submittedBy: 'cm@hope.org', submittedAt: SUBMITTED_AT, ...o,
});

describe('FI-007 Section 3 / 6 submit-and-lock and soft delete', () => {
  let app;

  beforeEach(() => {
    db = { IDTCaseManager: {}, ReassessmentData: {}, BioSocialAssessment: {}, MiscDocuments: {} };
    versions = [];
    auditRows = [];
    queries = [];
    nextId = 100;
    app = buildApp();
  });

  describe('IDT case manager notes', () => {
    it('saves a draft by default and records the signed-in user, not the body', async () => {
      const res = await request(app).post('/api/idt-case-manager/C1').set(asUser(caseManager))
        .send({ idtGoals: 'Housing', updatedBy: 'spoofed@hope.org' });
      expect(res.status).toBe(201);
      expect(res.body.submissionStatus).toBe('draft');
      expect(res.body.locked).toBe(false);
      expect(res.body.createdBy).toBe('cm@hope.org');
    });

    it('submits with { submit: true }, stamping the signed-in user', async () => {
      const res = await request(app).post('/api/idt-case-manager/C1').set(asUser(caseManager))
        .send({ idtGoals: 'Housing', submit: true, submittedBy: 'spoofed@hope.org' });
      expect(res.body.locked).toBe(true);
      expect(res.body.submittedBy).toBe('cm@hope.org');
    });

    it('lets a draft be edited, then refuses edits once submitted', async () => {
      db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft', submittedBy: null, submittedAt: null });
      const saved = await request(app).put('/api/idt-case-manager/7').set(asUser(caseManager)).send({ idtGoals: 'Work' });
      expect(saved.status).toBe(200);
      expect(db.IDTCaseManager[7].idtGoals).toBe('Work');

      await request(app).put('/api/idt-case-manager/7').set(asUser(caseManager)).send({ idtGoals: 'Work', submit: true });
      expect(db.IDTCaseManager[7].submissionStatus).toBe('submitted');

      const locked = await request(app).put('/api/idt-case-manager/7').set(asUser(caseManager)).send({ idtGoals: 'Changed' });
      expect(locked.status).toBe(409);
      expect(locked.body.code).toBe('RECORD_LOCKED');
      expect(db.IDTCaseManager[7].idtGoals).toBe('Work');
    });

    it('guards the UPDATE itself so a racing submit stays locked', async () => {
      db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft' });
      await request(app).put('/api/idt-case-manager/7').set(asUser(caseManager)).send({ idtGoals: 'x' });
      const update = queries.find(({ q }) => /UPDATE dbo\.IDTCaseManager\s+SET\s+idtMemberSituation/.test(q));
      expect(update.q).toMatch(/submissionStatus = 'draft' AND active = 1/);
    });

    it('lists only active notes', async () => {
      db.IDTCaseManager[7] = idtRow();
      db.IDTCaseManager[8] = idtRow({ idtCMID: 8, active: 0 });
      const res = await request(app).get('/api/idt-case-manager/C1').set(asUser(caseManager));
      expect(res.body.map((n) => n.idtCMID)).toEqual([7]);
      expect(res.body[0].locked).toBe(true);
    });

    describe('unlock', () => {
      it('is refused for a case manager', async () => {
        db.IDTCaseManager[7] = idtRow();
        const res = await request(app).post('/api/idt-case-manager/7/unlock').set(asUser(caseManager)).send({ reason: 'Fix the date' });
        expect(res.status).toBe(403);
        expect(db.IDTCaseManager[7].submissionStatus).toBe('submitted');
      });

      it('needs a reason', async () => {
        db.IDTCaseManager[7] = idtRow();
        const res = await request(app).post('/api/idt-case-manager/7/unlock').set(asUser(level1)).send({ reason: 'no' });
        expect(res.status).toBe(422);
      });

      it('archives the submitted version, re-opens it and audits without the reason', async () => {
        db.IDTCaseManager[7] = idtRow();
        const res = await request(app).post('/api/idt-case-manager/7/unlock').set(asUser(level1)).send({ reason: 'Wrong client goals' });
        expect(res.status).toBe(200);
        expect(res.body.locked).toBe(false);
        expect(db.IDTCaseManager[7].submissionStatus).toBe('draft');
        expect(db.IDTCaseManager[7].unlockedBy).toBe('lead@hope.org');

        expect(versions).toHaveLength(1);
        expect(versions[0].recordType).toBe('IDTCaseManagerNote');
        expect(versions[0].archivedReason).toBe('unlock');
        expect(JSON.parse(versions[0].snapshot).idtGoals).toBe('Housing');

        expect(auditRows).toHaveLength(1);
        expect(auditRows[0].action).toBe('UNLOCK_IDT_CM_NOTE');
        expect(auditRows[0].clientID).toBe('C1');
        expect(JSON.stringify(auditRows[0])).not.toContain('Wrong client goals');
      });

      it('answers 409 RECORD_NOT_LOCKED for a draft', async () => {
        db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft' });
        const res = await request(app).post('/api/idt-case-manager/7/unlock').set(asUser(itAdmin)).send({ reason: 'Fix the date' });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('RECORD_NOT_LOCKED');
      });
    });

    describe('soft delete', () => {
      it('requires a reason', async () => {
        db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft' });
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(caseManager)).send({});
        expect(res.status).toBe(422);
        expect(db.IDTCaseManager[7].active).toBe(1);
      });

      it('marks a draft inactive with who/when/why and never runs a DELETE', async () => {
        db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft' });
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(caseManager)).send({ reason: 'Entered twice' });
        expect(res.status).toBe(200);
        expect(db.IDTCaseManager[7]).toMatchObject({ active: 0, deletedBy: 'cm@hope.org', deleteReason: 'Entered twice' });
        expect(queries.some(({ q }) => /DELETE FROM/i.test(q))).toBe(false);
        expect(auditRows[0].action).toBe('DELETE_IDT_CM_NOTE');
        expect(JSON.stringify(auditRows[0])).not.toContain('Entered twice');
      });

      it('does not let a case manager delete a submitted note', async () => {
        db.IDTCaseManager[7] = idtRow();
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(caseManager)).send({ reason: 'Entered twice' });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('DELETE_NOT_PERMITTED');
        expect(db.IDTCaseManager[7].active).toBe(1);
      });

      it('lets Level 1 delete a submitted note', async () => {
        db.IDTCaseManager[7] = idtRow();
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(level1)).send({ reason: 'Wrong client chart' });
        expect(res.status).toBe(200);
        expect(db.IDTCaseManager[7].active).toBe(0);
      });

      it('answers 404 for a note that is already deleted', async () => {
        db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft', active: 0 });
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(itAdmin)).send({ reason: 'Again please' });
        expect(res.status).toBe(404);
      });

      it("refuses a note of a client at another user's site", async () => {
        db.IDTCaseManager[7] = idtRow({ submissionStatus: 'draft' });
        const res = await request(app).delete('/api/idt-case-manager/7').set(asUser(pacificStaff)).send({ reason: 'Entered twice' });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('CLIENT_ACCESS_DENIED');
        expect(db.IDTCaseManager[7].active).toBe(1);
      });
    });
  });

  describe('re-assessments', () => {
    const raRow = (o = {}) => ({
      reassessmentID: 'RA-1', clientID: 'C1', currentSymp: 'Anxious', completionStatus: 'Complete', active: 1,
      submissionStatus: 'submitted', submittedBy: 'cm@hope.org', submittedAt: SUBMITTED_AT, ...o,
    });

    it('creates a draft that is never Complete, even when every field is filled', async () => {
      const res = await request(app).post('/api/reassessment/C1/records').set(asUser(caseManager))
        .send({ currentSymp: 'Calm', completionStatus: 'Complete', createdBy: 'spoofed@hope.org' });
      expect(res.status).toBe(201);
      const row = Object.values(db.ReassessmentData)[0];
      expect(row).toMatchObject({ submissionStatus: 'draft', completionStatus: 'In Progress', createdBy: 'cm@hope.org' });
    });

    it('submitting marks it Complete and locks it', async () => {
      db.ReassessmentData['RA-1'] = raRow({ submissionStatus: 'draft', completionStatus: 'In Progress' });
      const res = await request(app).put('/api/reassessment/record/RA-1').set(asUser(caseManager))
        .send({ currentSymp: 'Calm', submit: true });
      expect(res.status).toBe(200);
      expect(res.body.locked).toBe(true);
      expect(db.ReassessmentData['RA-1']).toMatchObject({ completionStatus: 'Complete', submittedBy: 'cm@hope.org' });
    });

    it('refuses edits to a submitted re-assessment', async () => {
      db.ReassessmentData['RA-1'] = raRow();
      const res = await request(app).put('/api/reassessment/record/RA-1').set(asUser(caseManager)).send({ currentSymp: 'Changed' });
      expect(res.status).toBe(409);
      expect(db.ReassessmentData['RA-1'].currentSymp).toBe('Anxious');
    });

    it('refuses the legacy per-client update when the latest is submitted', async () => {
      db.ReassessmentData['RA-1'] = raRow();
      const res = await request(app).put('/api/reassessment/C1').set(asUser(caseManager)).send({ currentSymp: 'Changed' });
      expect(res.status).toBe(409);
    });

    it('unlock returns it to In Progress', async () => {
      db.ReassessmentData['RA-1'] = raRow();
      const res = await request(app).post('/api/reassessment/record/RA-1/unlock').set(asUser(itAdmin)).send({ reason: 'Wrong diagnosis' });
      expect(res.status).toBe(200);
      expect(db.ReassessmentData['RA-1']).toMatchObject({ submissionStatus: 'draft', completionStatus: 'In Progress' });
      expect(versions[0].recordType).toBe('Reassessment');
    });

    it('soft deletes, and the deleted one drops out of the list', async () => {
      db.ReassessmentData['RA-1'] = raRow({ submissionStatus: 'draft' });
      const del = await request(app).delete('/api/reassessment/record/RA-1').set(asUser(caseManager)).send({ reason: 'Started by mistake' });
      expect(del.status).toBe(200);
      expect(db.ReassessmentData['RA-1'].active).toBe(0);
      const list = await request(app).get('/api/reassessment/C1/records').set(asUser(caseManager));
      expect(list.body).toEqual([]);
    });

    it('per-client delete soft deletes the latest one only, with the same rules', async () => {
      db.ReassessmentData['RA-1'] = raRow();
      const refused = await request(app).delete('/api/reassessment/C1').set(asUser(caseManager)).send({ reason: 'Started by mistake' });
      expect(refused.status).toBe(403);
      const done = await request(app).delete('/api/reassessment/C1').set(asUser(level1)).send({ reason: 'Started by mistake' });
      expect(done.status).toBe(200);
      expect(db.ReassessmentData['RA-1'].active).toBe(0);
      expect(queries.some(({ q }) => /DELETE FROM/i.test(q))).toBe(false);
    });
  });

  describe('Bio-Social', () => {
    const bsRow = (o = {}) => ({
      bioSocialID: 'BS-1', clientID: 'C1', completionStatus: 'In Progress', submissionStatus: 'draft', ...o,
    });

    it('saves as a draft (In Progress) even at 100% filled', async () => {
      await request(app).post('/api/bio-social/C1').set(asUser(caseManager)).send({ clientCalWorks: '10' });
      const row = Object.values(db.BioSocialAssessment)[0];
      expect(row).toMatchObject({ completionStatus: 'In Progress', submissionStatus: 'draft', createdBy: 'cm@hope.org' });
    });

    it('submit on save marks it Complete and locked; later saves get 409', async () => {
      db.BioSocialAssessment['BS-1'] = bsRow();
      const res = await request(app).post('/api/bio-social/C1').set(asUser(caseManager)).send({ clientCalWorks: '10', submit: true });
      expect(res.status).toBe(200);
      expect(res.body.locked).toBe(true);
      expect(db.BioSocialAssessment['BS-1']).toMatchObject({ submissionStatus: 'submitted', completionStatus: 'Complete', completedBy: 'cm@hope.org' });

      const again = await request(app).post('/api/bio-social/C1').set(asUser(caseManager)).send({ clientCalWorks: '20' });
      expect(again.status).toBe(409);
      expect(again.body.code).toBe('RECORD_LOCKED');
    });

    it('PUT /complete is the same Submit', async () => {
      db.BioSocialAssessment['BS-1'] = bsRow();
      const res = await request(app).put('/api/bio-social/C1/complete').set(asUser(caseManager)).send({});
      expect(res.status).toBe(200);
      expect(db.BioSocialAssessment['BS-1']).toMatchObject({ submissionStatus: 'submitted', completionStatus: 'Complete', submittedBy: 'cm@hope.org' });

      const twice = await request(app).put('/api/bio-social/C1/complete').set(asUser(caseManager)).send({});
      expect(twice.status).toBe(409);
    });

    it('unlock (IT Admin / Level 1) archives it and returns it to In Progress', async () => {
      db.BioSocialAssessment['BS-1'] = bsRow({ submissionStatus: 'submitted', completionStatus: 'Complete' });
      const refused = await request(app).post('/api/bio-social/C1/unlock').set(asUser(caseManager)).send({ reason: 'Income was wrong' });
      expect(refused.status).toBe(403);
      const res = await request(app).post('/api/bio-social/C1/unlock').set(asUser(level1)).send({ reason: 'Income was wrong' });
      expect(res.status).toBe(200);
      expect(db.BioSocialAssessment['BS-1']).toMatchObject({ submissionStatus: 'draft', completionStatus: 'In Progress' });
      expect(versions[0].recordType).toBe('BioSocial');
      expect(auditRows[0].action).toBe('UNLOCK_BIO_SOCIAL');
    });
  });

  describe('misc documents', () => {
    const docRow = (o = {}) => ({
      documentID: 5, clientID: 'C1', blobName: 'C1/S6__Legal_Documents/lease.pdf', documentCategory: 'Legal Documents',
      documentDescription: 'Lease', tags: '[]', relatedDocuments: '[]', active: 1,
      submissionStatus: 'submitted', submittedBy: 'cm@hope.org', submittedAt: SUBMITTED_AT, ...o,
    });

    it('registers a blob upload as a draft for the signed-in user', async () => {
      const res = await request(app).post('/api/misc-documents/C1/register').set(asUser(caseManager))
        .send({ blobName: 'C1/S6__Legal_Documents/lease.pdf', fileName: 'lease.pdf', category: 'Legal Documents', uploadedBy: 'spoofed@hope.org' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ submissionStatus: 'draft', locked: false, uploadedBy: 'cm@hope.org' });
    });

    it("refuses to register another client's blob", async () => {
      const res = await request(app).post('/api/misc-documents/C1/register').set(asUser(caseManager))
        .send({ blobName: 'C2/S6__Other/x.pdf' });
      expect(res.status).toBe(400);
    });

    it('a legacy file is adopted as a draft with an unknown uploader, even if submit is asked', async () => {
      const res = await request(app).post('/api/misc-documents/C1/register').set(asUser(caseManager))
        .send({ blobName: 'C1/Other/old.pdf', legacy: true, submit: true });
      expect(res.body).toMatchObject({ submissionStatus: 'draft', uploadedBy: 'unknown' });
    });

    it('locks metadata once submitted', async () => {
      db.MiscDocuments[5] = docRow();
      const res = await request(app).put('/api/misc-documents/5').set(asUser(caseManager)).send({ documentDescription: 'Changed' });
      expect(res.status).toBe(409);
      expect(db.MiscDocuments[5].documentDescription).toBe('Lease');
    });

    it('edits only known metadata columns on a draft', async () => {
      db.MiscDocuments[5] = docRow({ submissionStatus: 'draft' });
      const res = await request(app).put('/api/misc-documents/5').set(asUser(caseManager))
        .send({ documentDescription: 'New', 'clientID = 1; --': 'x', filePath: '/etc/passwd' });
      expect(res.status).toBe(200);
      const update = queries.find(({ q }) => /UPDATE dbo\.MiscDocuments/.test(q));
      expect(update.q).not.toMatch(/clientID =|filePath/);
      expect(update.q).toMatch(/submissionStatus = 'draft' AND active = 1/);
    });

    it('submit and unlock', async () => {
      db.MiscDocuments[5] = docRow({ submissionStatus: 'draft', submittedBy: null });
      const sub = await request(app).post('/api/misc-documents/5/submit').set(asUser(caseManager)).send({});
      expect(sub.status).toBe(200);
      expect(db.MiscDocuments[5]).toMatchObject({ submissionStatus: 'submitted', submittedBy: 'cm@hope.org' });

      const unl = await request(app).post('/api/misc-documents/5/unlock').set(asUser(itAdmin)).send({ reason: 'Wrong category' });
      expect(unl.status).toBe(200);
      expect(db.MiscDocuments[5].submissionStatus).toBe('draft');
      expect(versions[0].recordType).toBe('MiscDocument');
    });

    it('soft delete keeps the row and the file; submitted needs Level 1', async () => {
      db.MiscDocuments[5] = docRow();
      const refused = await request(app).delete('/api/misc-documents/5').set(asUser(caseManager)).send({ reason: 'Wrong client' });
      expect(refused.status).toBe(403);

      const res = await request(app).delete('/api/misc-documents/5').set(asUser(level1)).send({ reason: 'Wrong client' });
      expect(res.status).toBe(200);
      expect(db.MiscDocuments[5]).toMatchObject({ active: 0, deletedBy: 'lead@hope.org' });
      expect(queries.some(({ q }) => /DELETE FROM/i.test(q))).toBe(false);
    });

    it('lists record states by blob, including deleted ones but not why', async () => {
      db.MiscDocuments[5] = docRow({ active: 0, deleteReason: 'secret' });
      const res = await request(app).get('/api/misc-documents/C1/records').set(asUser(caseManager));
      expect(res.body[0]).toMatchObject({ blobName: 'C1/S6__Legal_Documents/lease.pdf', active: false });
      expect(JSON.stringify(res.body)).not.toContain('secret');
    });
  });
});
