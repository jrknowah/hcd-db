// middleware/accessAudit.js
// Who viewed or changed which client's chart (HIPAA audit controls,
// 45 CFR 164.312(b)). Mounted once in server.cjs right after the sign-in gate
// and the site check, so it sees every client-data router below it.
//
// One dbo.AuditLog row per client-data request, shown on Admin > Audit:
//   userID     signed-in user's email (userId if there is no email)
//   userName   display name
//   action     VIEW_RECORD / CREATE_RECORD / UPDATE_RECORD / DELETE_RECORD (HTTP method)
//   tableName  resource type from the matched route, e.g. 'getClientFace', 'authorization/form'
//   recordID   the record ID from the URL, or the client ID when there is none
//   clientID   from :clientID, or clientID in the query string or JSON body
//   IPAddress  req.ip (trust proxy is set), when the column exists
//   success    false for a refused or failed request (status 400+), when the column exists;
//              a read that finds nothing (GET 404, e.g. no care plan yet) is not a failure
//   newValues  { method, status } only
//   timestamp  when the response finished
//
// Never written: field values, request or response bodies, query strings,
// file names (a file name can hold a client's name).
//
// Repeat views of the same client and resource by the same user within one
// minute are merged into the first row (in-memory, per server instance).
//
// The write happens after the response is sent and never throws: an audit
// failure is logged to the console and the request is not affected.

const sql = require('mssql');

// A read that finds nothing (e.g. a client with no assessment care plan yet)
// is answered 404 by many routes. The chart was opened, nothing went wrong, so
// it is not counted as a failure. Refusals (401/403) and errors (5xx) are.
const requestSucceeded = (method, status) =>
  status < 400 || (status === 404 && (method === 'GET' || method === 'HEAD'));

const ACTIONS = {
  GET: 'VIEW_RECORD',
  HEAD: 'VIEW_RECORD',
  POST: 'CREATE_RECORD',
  PUT: 'UPDATE_RECORD',
  PATCH: 'UPDATE_RECORD',
  DELETE: 'DELETE_RECORD',
};

const VIEW_MERGE_MS = 60 * 1000;
const THROTTLE_SWEEP_SIZE = 5000;

// Short, ID-like values only; anything else is not written
const ID_LIKE = /^[A-Za-z0-9_.:~-]{1,100}$/;
// Route parameters that name a kind of record rather than a record
const TYPE_PARAMS = new Set(['formType', 'recordType', 'noteType']);

const cleanId = (value, max = 100) => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  return s && s.length <= max && ID_LIKE.test(s) ? s : null;
};

// Client ID: URL parameter first, then the query string, then the JSON body
function clientIdFrom(req) {
  const sources = [req.params, req.query, req.body];
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    for (const key of ['clientID', 'clientId', 'ClientID']) {
      const id = cleanId(src[key], 50);
      if (id) return id;
    }
  }
  return null;
}

// '/api' + '/getClientFace/:clientID' -> 'getClientFace'
// '/api/authorization' + '/:clientID/form/:formType' -> 'authorization/form'
function resourceTypeFrom(req) {
  const routePath = req.route?.path;
  if (typeof routePath !== 'string') return null;
  const parts = `${req.baseUrl || ''}/${routePath}`
    .split('/')
    .filter((seg) => seg && !seg.startsWith(':') && seg !== 'api' && !/[*(]/.test(seg));
  return parts.length ? parts.join('/').slice(0, 100) : null;
}

// First ID parameter other than the client (e.g. :idtCMID, :documentID, :id);
// otherwise a type parameter such as :formType
function recordIdFrom(params = {}) {
  const names = Object.keys(params).filter((n) => n !== 'clientID');
  const idName = names.find((n) => /id$/i.test(n));
  if (idName) return cleanId(params[idName]);
  const typeName = names.find((n) => TYPE_PARAMS.has(n));
  return typeName ? cleanId(params[typeName]) : null;
}

/** Caller IP without the IPv4-mapped prefix or the port Azure appends to X-Forwarded-For. */
function clientIp(req) {
  const ip = (req.ip || '').replace(/^::ffff:/, '');
  return ((/^[\d.]+:\d+$/.test(ip) ? ip.split(':')[0] : ip) || '').slice(0, 64) || null;
}

/** The audit row for a finished request, or null if it is not a client-data request. */
function buildEntry(req, res, now = new Date()) {
  const action = ACTIONS[req.method];
  if (!action || !req.user) return null;

  const resourceType = resourceTypeFrom(req);
  if (!resourceType) return null; // no route matched

  const clientID = clientIdFrom(req);
  const recordID = recordIdFrom(req.params) || clientID;
  if (!recordID) return null; // lists and lookups that name no client or record

  return {
    userID: String(req.user.email || req.user.userId || 'unknown').slice(0, 100),
    userName: req.user.name ? String(req.user.name).slice(0, 255) : null,
    action,
    resourceType,
    recordID,
    clientID,
    ip: clientIp(req),
    // A refused or failed request (e.g. a client at another site) is still recorded
    success: requestSucceeded(req.method, res.statusCode),
    details: { method: req.method, status: res.statusCode },
    timestamp: now,
  };
}

// Which optional dbo.AuditLog columns exist (the table predates some of them;
// see store/dbScripts/AccessAudit.sql). Looked up once; retried after a failure.
async function loadColumns(getPool) {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT COL_LENGTH('dbo.AuditLog', 'userName')  AS userName,
           COL_LENGTH('dbo.AuditLog', 'clientID')  AS clientID,
           COL_LENGTH('dbo.AuditLog', 'IPAddress') AS IPAddress,
           COL_LENGTH('dbo.AuditLog', 'success')   AS success`);
  const row = result.recordset[0] || {};
  return {
    userName: row.userName != null,
    clientID: row.clientID != null,
    ip: row.IPAddress != null,
    success: row.success != null,
  };
}

async function insertEntry(getPool, columnsOf, entry) {
  const has = await columnsOf();
  const pool = await getPool();
  const request = pool.request();
  const values = [
    ['userID', 'userID', sql.NVarChar(100), entry.userID],
    has.userName && ['userName', 'userName', sql.NVarChar(255), entry.userName],
    ['action', 'action', sql.NVarChar(50), entry.action],
    ['tableName', 'tableName', sql.NVarChar(100), entry.resourceType],
    ['recordID', 'recordID', sql.NVarChar(100), entry.recordID],
    has.clientID && ['clientID', 'clientID', sql.NVarChar(50), entry.clientID],
    has.ip && ['IPAddress', 'ip', sql.NVarChar(64), entry.ip],
    has.success && ['success', 'success', sql.Bit, entry.success],
    ['newValues', 'newValues', sql.NVarChar(sql.MAX), JSON.stringify(entry.details)],
    ['timestamp', 'timestamp', sql.DateTime2, entry.timestamp],
  ].filter(Boolean);

  values.forEach(([, param, type, value]) => request.input(param, type, value));
  await request.query(`INSERT INTO dbo.AuditLog (${values.map(([col]) => col).join(', ')})
            VALUES (${values.map(([, param]) => `@${param}`).join(', ')})`);
}

function createAccessAudit({
  getPool = () => require('../store/azureSql.js').getPool(),
  mergeMs = VIEW_MERGE_MS,
  clock = () => Date.now(),
  onError = (err) => console.warn('Access audit write failed (non-fatal):', err.message),
} = {}) {
  const lastView = new Map(); // throttle key -> time of the row that was written
  let columnsPromise = null;

  const columnsOf = () => {
    if (!columnsPromise) {
      columnsPromise = loadColumns(getPool).catch((err) => {
        columnsPromise = null;
        throw err;
      });
    }
    return columnsPromise;
  };

  // true if this view repeats one already written within the merge window
  function isRepeatView(entry, nowMs) {
    if (entry.action !== 'VIEW_RECORD') return false;
    const key = [entry.userID, entry.clientID, entry.resourceType, entry.recordID].join('|');
    const last = lastView.get(key);
    if (last !== undefined && nowMs - last < mergeMs) return true;
    if (lastView.size >= THROTTLE_SWEEP_SIZE) {
      for (const [k, t] of lastView) if (nowMs - t >= mergeMs) lastView.delete(k);
    }
    lastView.set(key, nowMs);
    return false;
  }

  function record(req, res) {
    try {
      const nowMs = clock();
      const entry = buildEntry(req, res, new Date(nowMs));
      if (!entry || isRepeatView(entry, nowMs)) return;
      insertEntry(getPool, columnsOf, entry).catch(onError);
    } catch (err) {
      onError(err);
    }
  }

  const accessAudit = function accessAudit(req, res, next) {
    if (ACTIONS[req.method]) res.once('finish', () => record(req, res));
    next();
  };
  accessAudit.pendingViews = lastView; // for tests
  return accessAudit;
}

module.exports = {
  createAccessAudit,
  buildEntry,
  resourceTypeFrom,
  recordIdFrom,
  clientIdFrom,
  requestSucceeded,
  ACTIONS,
  VIEW_MERGE_MS,
};
