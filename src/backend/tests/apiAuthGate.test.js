// Sign-in on every /api route and site scoping for one client's data
// (middleware/apiAuthGate.js, middleware/clientSiteAccess.js).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');
const { createApiAuthGate, isPublicPath } = require('../middleware/apiAuthGate.js');
const { checkClientAccess, baseClientID } = require('../middleware/clientSiteAccess.js');
const { SITE_GROUPS, AUDIT_GROUP_ID } = require('../config/siteAccess.js');

const fakeAuth = (req, res, next) => {
  if (req.headers.authorization === 'Bearer good') {
    req.user = { email: 'staff@example.org', groups: [] };
    return next();
  }
  return res.status(401).json({ code: 'NO_AUTH_HEADER' });
};

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api', createApiAuthGate(fakeAuth));
  app.get('/api/health', (req, res) => res.json({ status: 'OK' }));
  app.post('/api/auth/logout', (req, res) => res.json({ success: true }));
  app.get('/api/getClientFace/:clientID', (req, res) => res.json({ user: req.user.email }));
  app.delete('/api/idt-case-manager/:id', (req, res) => res.json({ deleted: true }));
  return app;
};

describe('apiAuthGate', () => {
  it('leaves the health check and sign-in endpoints open', async () => {
    const app = buildApp();
    await request(app).get('/api/health').expect(200);
    await request(app).post('/api/auth/logout').expect(200);
    expect(isPublicPath('/health')).toBe(true);
    expect(isPublicPath('/healthcheck-data')).toBe(false);
  });

  it('refuses client-data reads and deletes without a token', async () => {
    const app = buildApp();
    await request(app).get('/api/getClientFace/C1').expect(401);
    await request(app).delete('/api/idt-case-manager/7').expect(401);
  });

  it('lets a signed-in user through with req.user set', async () => {
    const res = await request(buildApp())
      .get('/api/getClientFace/C1')
      .set('Authorization', 'Bearer good')
      .expect(200);
    expect(res.body.user).toBe('staff@example.org');
  });
});

describe('checkClientAccess', () => {
  const PACIFIC = SITE_GROUPS.Pacific;
  const lookup = async (id) => ({ P1: { clientSite: 'Pacific' }, E1: { clientSite: 'Eubanks' } })[id];

  it('lets Pacific staff open a Pacific client and refuses a Eubanks client', async () => {
    const user = { groups: [PACIFIC] };
    expect(await checkClientAccess(user, 'P1', { lookup })).toBeNull();
    expect(await checkClientAccess(user, 'E1', { lookup })).toMatchObject({ status: 403 });
  });

  it('never looks up a client for users who see every site', async () => {
    const throwing = async () => { throw new Error('should not be called'); };
    expect(await checkClientAccess({ isAdmin: true, groups: [] }, 'E1', { lookup: throwing })).toBeNull();
    expect(await checkClientAccess({ groups: [AUDIT_GROUP_ID] }, 'E1', { lookup: throwing })).toBeNull();
  });

  it('leaves sign-in to the gate', async () => {
    expect(await checkClientAccess(undefined, 'E1', { lookup })).toBeNull();
  });

  it('leaves unknown clients and requests that name none to the route', async () => {
    const user = { groups: [PACIFIC] };
    expect(await checkClientAccess(user, 'NEW-1', { lookup })).toBeNull();
    expect(await checkClientAccess(user, '', { lookup })).toBeNull();
  });

  it('checks a previous stay against the client it belongs to', () => {
    expect(baseClientID('E1~2')).toBe('E1');
    expect(baseClientID('E1')).toBe('E1');
  });
});
