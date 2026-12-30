// Faith Haven: site list and the three Section 2 housing forms.
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');
const PDFDocument = require('pdfkit');

let inserts;
let rows;
let clientSite;

const fakePool = {
  request() {
    const params = {};
    const req = {
      input(name, _type, value) { params[name] = value; return req; },
      async query(q) {
        if (/INSERT INTO AuthorizationForms/.test(q)) { inserts.push({ ...params }); return { recordset: [] }; }
        if (/SELECT clientSite/.test(q)) return { recordset: [{ clientSite }] };
        if (/FROM\s+dbo\.AuthorizationForms/.test(q)) return { recordset: rows };
        return { recordset: [] };
      },
    };
    return req;
  },
};

const azureSqlPath = path.resolve(__dirname, '../store/azureSql.js');
require.cache[azureSqlPath] = {
  id: azureSqlPath, filename: azureSqlPath, loaded: true,
  exports: { poolPromise: Promise.resolve(fakePool), getPool: async () => fakePool },
};

const authSigRouter = require('../routes/authSig.js');
const { renderSection2 } = require('../routes/clientExport.js')._test;
const { SITE_GROUPS } = require('../config/siteAccess.js');
const { FORMS } = require('../utils/faithHavenForms.js');
const { isFormComplete, clearSignatureFields } = authSigRouter;

const occupancy = {
  facilityName: 'Faith Haven', residentName: 'Jane Client', residentSSN: '123-45-6789',
  residentSignature: 'Jane Client', residentSignDate: '2026-12-01',
  licenseeSignature: 'Ann Admin', licenseeSignDate: '2026-12-02',
};
const exit = {
  exitStatus: 'Exiting', dateSubmitted: '2026-12-20', facilityName: 'Faith Haven', participantName: 'Jane Client',
  exitDate: '2026-12-19', formCompletedBy: 'Facility', exitReason: 'Eviction',
};

const app = express();
app.use(express.json());
app.use('/api/authorization', authSigRouter);

// Every string the export writes, in order
async function exportedText() {
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: 40, bottom: 40, left: 50, right: 50 } });
  const written = [];
  const text = doc.text.bind(doc);
  doc.text = (t, ...rest) => { written.push(String(t)); return text(t, ...rest); };
  doc.resume();
  await renderSection2(doc, fakePool, 'C1');
  doc.end();
  return written.join('\n');
}

beforeEach(() => { inserts = []; rows = []; clientSite = 'Pacific'; });

describe('Faith Haven', () => {
  it('is a known site', () => {
    expect(Object.keys(SITE_GROUPS)).toContain('Faith Haven');
  });

  it('has unique field names and only requires fields that exist', () => {
    Object.values(FORMS).forEach(form => {
      const keys = form.sections.flatMap(s => s.blocks).map(b => b.key).filter(Boolean);
      expect(new Set(keys).size).toBe(keys.length);
      form.required.flatMap(r => r.anyOf).forEach(key => expect(keys).toContain(key));
    });
  });

  it('completes the occupancy agreement only when both parties have signed', () => {
    expect(isFormComplete('occupancyAgreement', occupancy)).toBe(true);
    expect(isFormComplete('occupancyAgreement', { ...occupancy, licenseeSignature: '' })).toBe(false);
    const byRep = { ...occupancy, residentSignature: '', residentSignDate: '', authorizedRepSignature: 'Rae Rep', authorizedRepSignDate: '2026-12-01' };
    expect(isFormComplete('occupancyAgreement', byRep)).toBe(true);
  });

  it('rejects an incomplete submission, naming what is missing, and saves nothing', async () => {
    const res = await request(app).post('/api/authorization/C1/form/occupancyAgreement').send({ ...occupancy, licenseeSignature: '' });
    expect(res.status).toBe(422);
    expect(res.body.message).toContain('Licensee/administrator signature');
    expect(inserts).toHaveLength(0);
  });

  it('saves a complete form as completed, and drafts through autosave', async () => {
    const done = await request(app).post('/api/authorization/C1/form/participantExit').send(exit);
    expect(done.status).toBe(200);
    expect(inserts[0]).toMatchObject({ formType: 'participantExit', status: 'completed' });

    const draft = await request(app).post('/api/authorization/C1/form/moveInConfirmation/autosave').send({ facilityName: 'Faith Haven' });
    expect(draft.status).toBe(200);
    expect(inserts[1]).toMatchObject({ formType: 'moveInConfirmation', status: 'in_progress' });
  });

  it('needs all four initials on the payment form, and clears them on unlock', () => {
    const payment = {
      participantName: 'Jane Client', initials1: 'JC', initials2: 'JC', initials3: 'JC', initials4: 'JC',
      clientOrRepSignature: 'Jane Client', clientOrRepSignDate: '2026-12-01',
    };
    expect(isFormComplete('paymentResponsibilities', payment)).toBe(true);
    expect(isFormComplete('paymentResponsibilities', { ...payment, initials3: '' })).toBe(false);
    expect(clearSignatureFields('paymentResponsibilities', payment)).toEqual({ participantName: 'Jane Client' });
  });

  it('clears every signature and its date on unlock, keeping the answers', () => {
    const cleared = clearSignatureFields('occupancyAgreement', occupancy);
    expect(cleared).toEqual({ facilityName: 'Faith Haven', residentName: 'Jane Client', residentSSN: '123-45-6789' });
  });
});

describe('Section 2 export', () => {
  it('leaves the Faith Haven forms out for other sites', async () => {
    expect(await exportedText()).not.toContain('Move-In Confirmation');
  });

  it('lists them for Faith Haven clients even before they are started', async () => {
    clientSite = 'Faith Haven';
    expect(await exportedText()).toContain('Move-In Confirmation');
  });

  it('prints the initials beside each payment statement', async () => {
    rows = [{ formType: 'paymentResponsibilities', status: 'in_progress', completionPercentage: 10, formData: JSON.stringify({ initials3: 'JC' }) }];
    expect(await exportedText()).toContain('[JC]  I agree to notify my case manager');
  });

  it('prints the agreement text, answers and signatures, with the SSN masked', async () => {
    rows = [{ formType: 'occupancyAgreement', status: 'completed', completionPercentage: 100, formData: JSON.stringify(occupancy) }];
    const out = await exportedText();
    expect(out).toContain('Nonpayment of the rate for basic services');
    expect(out).toContain('Ann Admin');
    expect(out).toContain('12/01/2026');
    expect(out).toContain('***-**-6789');
    expect(out).not.toContain('123-45-6789');
    expect(out).not.toContain('Not yet signed');
  });
});
