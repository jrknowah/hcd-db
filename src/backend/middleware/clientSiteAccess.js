// middleware/clientSiteAccess.js
// Site scoping for one client's data (see config/siteAccess.js).
//
// Every route that names a client, by a ':clientID' URL parameter or a
// clientID in the query or JSON body, is refused unless the signed-in user may
// see that client's site. Routes that name only a record ID (for example
// /idt-case-manager/:idtCMID) are covered by sign-in alone.
//
//   router.param('clientID', clientSiteParam)  - per router, for ':clientID'
//   app.use('/api', clientSiteFromRequest)     - once, for query/body clientID
//
// Users who may see every site (allowedSites() === null, which today is every
// user outside the configured site groups) never cost a database lookup.

const { allowedSites, canSeeClient } = require('../config/siteAccess');
const { isPriorStayID } = require('../utils/clientStatus');

// A previous stay '<clientID>~<n>' belongs to the same client and site
const baseClientID = (clientID) =>
  isPriorStayID(clientID) ? String(clientID).trim().replace(/~\d+$/, '') : String(clientID).trim();

// dbo.Clients.clientSite for a client, or undefined if there is no such client
async function lookupClientSite(clientID) {
  const sql = require('mssql');
  const { getPool } = require('../store/azureSql');
  const pool = await getPool();
  const result = await pool.request()
    .input('clientID', sql.NVarChar, baseClientID(clientID))
    .query('SELECT clientSite FROM dbo.Clients WHERE clientID = @clientID');
  return result.recordset[0];
}

// Resolves to null if allowed, otherwise an HTTP status and message
async function checkClientAccess(user, clientID, { lookup = lookupClientSite } = {}) {
  if (clientID === undefined || clientID === null || String(clientID).trim() === '') return null;
  // Sign-in itself is middleware/apiAuthGate.js's job; this only scopes by site
  if (!user) return null;

  const sites = allowedSites(user);
  if (sites === null) return null;

  const client = await lookup(clientID);
  // An unknown client (e.g. one being created) is left to the route itself
  if (!client) return null;
  return canSeeClient(sites, client) ? null : { status: 403, error: 'You do not have access to this client' };
}

function respond(res, next, denial) {
  if (!denial) return next();
  return res.status(denial.status).json({ error: denial.error, code: 'CLIENT_ACCESS_DENIED' });
}

// router.param('clientID', clientSiteParam)
function clientSiteParam(req, res, next, clientID) {
  checkClientAccess(req.user, clientID)
    .then((denial) => respond(res, next, denial))
    .catch((err) => {
      console.error('Client site check failed:', err.message);
      res.status(500).json({ error: 'Could not check access to this client' });
    });
}

// app.use('/api', clientSiteFromRequest): clientID in the query string or JSON body
function clientSiteFromRequest(req, res, next) {
  const ids = [req.query?.clientID, req.body?.clientID].filter(
    (id) => typeof id === 'string' || typeof id === 'number'
  );
  if (ids.length === 0) return next();
  Promise.all([...new Set(ids.map(String))].map((id) => checkClientAccess(req.user, id)))
    .then((denials) => respond(res, next, denials.find(Boolean)))
    .catch((err) => {
      console.error('Client site check failed:', err.message);
      res.status(500).json({ error: 'Could not check access to this client' });
    });
}

module.exports = { checkClientAccess, clientSiteParam, clientSiteFromRequest, baseClientID };
