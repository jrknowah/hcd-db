// HUD HMIS intake fields (FI-010): picklists and validation (utils/hmisDataStandards.js),
// saving them on dbo.Clients (routes/clients.js), and the Race and Ethnicity
// demographic reports (routes/admin/analytics.cjs).
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');

let queries;
let recordset;

const fakePool = {
  request() {
    const params = {};
    const req = {
      input(name, _type, value) { params[name] = value; return req; },
      async query(q) {
        queries.push({ q, params });
        if (/^\s*SELECT clientID FROM Clients/.test(q)) return { recordset: [] }; // ID not taken
        if (/^\s*SELECT \* FROM Clients WHERE clientID/.test(q)) {
          return { recordset: [{ clientID: params.clientID, clientSite: 'Pacific' }] };
        }
        return { recordset: recordset ?? [{ clientID: params.clientID, ...params }] };
      },
    };
    return req;
  },
};

const azureSqlPath = path.resolve(__dirname, '../store/azureSql.js');
require.cache[azureSqlPath] = {
  id: azureSqlPath, filename: azureSqlPath, loaded: true,
  exports: { getPool: async () => fakePool },
};

const hmis = require('../utils/hmisDataStandards.js');
const { REPORTS, runReport } = require('../routes/admin/analytics.cjs')._test;

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = { email: 'admin@hope.org', groups: [], isAdmin: true }; next(); });
app.use('/api/clients', require('../routes/clients.js'));

beforeEach(() => {
  queries = [];
  recordset = undefined;
});

const ASIAN = 'Asian or Asian American';
const HISP = 'Hispanic/Latina/o';
const MENA = 'Middle Eastern or North African';

describe('HUD picklists', () => {
  it('match the lists the frontend shows (src/data/arrayList.js)', async () => {
    const fe = await import('../../data/arrayList.js');
    expect(fe.hmisRaceEthnicityList).toEqual(hmis.RACE_ETHNICITY_OPTIONS);
    expect(fe.hmisRaceEthnicitySeparator).toBe(hmis.RACE_ETHNICITY_SEPARATOR);
    expect(fe.hmisMissingResponses).toEqual(hmis.MISSING_RESPONSES);
    expect(fe.hmisDisablingConditionList.filter(Boolean)).toEqual(hmis.DISABLING_CONDITION);
    expect(fe.hmisPriorLivingSituationGroups).toEqual(hmis.PRIOR_LIVING_SITUATION_GROUPS);
    expect(fe.hmisPriorLivingLOSList.filter(Boolean)).toEqual(hmis.PRIOR_LIVING_LENGTH_OF_STAY);
  });

  it('include Middle Eastern or North African and the HUD missing-data responses', () => {
    expect(hmis.RACE_ETHNICITY_OPTIONS).toContain(MENA);
    for (const list of [hmis.RACE_ETHNICITY_OPTIONS, hmis.DISABLING_CONDITION, hmis.PRIOR_LIVING_SITUATION, hmis.PRIOR_LIVING_LENGTH_OF_STAY]) {
      expect(list).toEqual(expect.arrayContaining(["Client doesn't know", 'Client prefers not to answer', 'Data not collected']));
    }
  });
});

describe('normalizeRaceEthnicity', () => {
  it('stores selections in HUD order, joined with |, without duplicates', () => {
    expect(hmis.normalizeRaceEthnicity(['White', HISP, ASIAN, 'White']).value).toBe(`${ASIAN}|${HISP}|White`);
    expect(hmis.normalizeRaceEthnicity(`White| ${MENA}`).value).toBe(`${MENA}|White`);
  });

  it('treats nothing selected as null', () => {
    expect(hmis.normalizeRaceEthnicity([]).value).toBeNull();
    expect(hmis.normalizeRaceEthnicity('').value).toBeNull();
    expect(hmis.normalizeRaceEthnicity(null).value).toBeNull();
  });

  it('rejects values not on the HUD list, including the old ones', () => {
    expect(hmis.normalizeRaceEthnicity(['Black or African-American']).error).toMatch(/unknown/);
    expect(hmis.normalizeRaceEthnicity(['Client refused']).error).toMatch(/unknown/);
  });

  it("does not allow a missing-data response with anything else", () => {
    expect(hmis.normalizeRaceEthnicity(['Client prefers not to answer']).value).toBe('Client prefers not to answer');
    expect(hmis.normalizeRaceEthnicity(['White', "Client doesn't know"]).error).toMatch(/can't be combined/);
  });
});

describe('POST /api/clients with HMIS fields', () => {
  it('saves the HMIS ID, Race and Ethnicity, prior living situation and disabling condition', async () => {
    const res = await request(app).post('/api/clients').send({
      clientID: 'C1', clientFirstName: 'Ana', clientLastName: 'Lopez', clientSite: 'Pacific',
      clientHmisID: ' 123456 ',
      clientRaceEthnicity: ['White', HISP],
      clientPriorLivingSituation: 'Safe Haven',
      clientPriorLivingLOS: 'Two to six nights',
      clientDisablingCondition: 'Client prefers not to answer',
    });
    expect(res.status).toBe(201);
    const insert = queries.find(({ q }) => /INSERT INTO Clients/.test(q));
    expect(insert.q).toMatch(/clientHmisID, clientRaceEthnicity, clientRaceEthnicityDetail/);
    expect(insert.params).toMatchObject({
      clientHmisID: '123456',
      clientRaceEthnicity: `${HISP}|White`,
      clientRaceEthnicityDetail: null,
      clientPriorLivingSituation: 'Safe Haven',
      clientPriorLivingLOS: 'Two to six nights',
      clientDisablingCondition: 'Client prefers not to answer',
    });
  });

  it('rejects a value that is not a HUD response, without saving', async () => {
    const res = await request(app).post('/api/clients').send({
      clientID: 'C1', clientFirstName: 'Ana', clientLastName: 'Lopez', clientSite: 'Pacific',
      clientDisablingCondition: 'Maybe',
      clientPriorLivingSituation: 'Couch',
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors)).toEqual(['clientDisablingCondition', 'clientPriorLivingSituation']);
    expect(queries).toHaveLength(0);
  });
});

describe('PUT /api/clients/:clientID with HMIS fields', () => {
  it('updates only the HMIS fields that are sent', async () => {
    const res = await request(app).put('/api/clients/C1').send({ clientRaceEthnicity: `White|${MENA}`, clientHmisID: '' });
    expect(res.status).toBe(200);
    const update = queries.find(({ q }) => /UPDATE Clients/.test(q));
    expect(update.q).toMatch(/clientHmisID = @clientHmisID/);
    expect(update.q).toMatch(/clientRaceEthnicity = @clientRaceEthnicity/);
    expect(update.q).not.toMatch(/clientDisablingCondition|clientPriorLiving|clientRace =|clientEthnicity =/);
    expect(update.params).toMatchObject({ clientRaceEthnicity: `${MENA}|White`, clientHmisID: null });
  });

  it('rejects a missing-data response combined with a race', async () => {
    const res = await request(app).put('/api/clients/C1').send({ clientRaceEthnicity: ['Asian or Asian American', 'Data not collected'] });
    expect(res.status).toBe(400);
    expect(res.body.errors.clientRaceEthnicity).toMatch(/can't be combined/);
    expect(queries.some(({ q }) => /UPDATE Clients/.test(q))).toBe(false);
  });
});

describe('Race and Ethnicity analytics', () => {
  it('splits the multi-select and counts each client once per selection', () => {
    const q = REPORTS.demographics_race.sql();
    expect(q).toMatch(/clientRaceEthnicity/);
    expect(q).toMatch(/STRING_SPLIT\(ISNULL\(s\.raceEthnicity, ''\), '\|'\)/);
    expect(q).toMatch(/COUNT\(DISTINCT s\.clientID\)\s+AS clientCount/);
    expect(q).not.toMatch(/c\.clientRace\b(?!Ethnicity)[^,]*AS/);
  });

  it('reports Hispanic/Latina/o alone or in combination', () => {
    const q = REPORTS.demographics_ethnicity.sql();
    expect(q).toMatch(/LIKE '%\|Hispanic\/Latina\/o\|%'/);
    expect(q).toMatch(/'Client doesn''t know', 'Client prefers not to answer', 'Data not collected'/);
  });

  it('still suppresses small cells', async () => {
    recordset = [
      { raceAndEthnicity: 'White', clientCount: 40 },
      { raceAndEthnicity: MENA, clientCount: 3 },
    ];
    const out = await runReport('demographics_race', { startDate: '2026-01-01', endDate: '2026-12-31' });
    expect(out.error).toBeUndefined();
    expect(out.rows[0].clientCount).toBe(40);
    expect(out.rows[1].clientCount).toBeNull();
  });
});
