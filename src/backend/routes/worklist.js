// routes/worklist.js
// GET /api/worklist/due - "My due items" on the client dashboard: documents
// that are missing, unfinished, overdue or due within 7 days for the active
// clients at the signed-in user's sites. Same rules as the admin
// documentation reports (services/documentationDeadlines.cjs).
//
// Mounted at /api/worklist behind authMiddleware. Row-level PHI (client names),
// so it is scoped by allowedSites(req.user) and every view writes a row to
// dbo.AuditLog, like the documentation reports.
//
// Not yet: filtering to the user's own caseload. There is no assigned-staff
// field on clients today; when one is added, filter `items` by it here.

const express = require('express');
const sql = require('mssql');
const { getPool } = require('../store/azureSql.js');
const { allowedSites } = require('../config/siteAccess');
const { buildWorklist } = require('../services/dueItemsWorklist.cjs');

const router = express.Router();

// Never blocks the response: a failed audit write is logged and the list still returns
async function recordView(pool, req, worklist) {
  try {
    await pool.request()
      .input('userID', sql.NVarChar(100), req.user?.email || req.user?.userId || 'unknown')
      .input('userName', sql.NVarChar(255), req.user?.name || null)
      .input('action', sql.NVarChar(50), 'VIEW_REPORT')
      .input('tableName', sql.NVarChar(100), 'DueItemsWorklist')
      .input('recordID', sql.NVarChar(100), 'due')
      .input('newValues', sql.NVarChar(sql.MAX), JSON.stringify({
        report: 'worklist/due',
        clientCount: worklist.summary.clientsWithItems,
        itemCount: worklist.summary.items,
      }))
      .input('timestamp', sql.DateTime2, new Date())
      .query(`INSERT INTO dbo.AuditLog (userID, userName, action, tableName, recordID, newValues, timestamp)
              VALUES (@userID, @userName, @action, @tableName, @recordID, @newValues, @timestamp)`);
  } catch (err) {
    console.error('❌ Due items worklist: audit write failed:', err.message);
  }
}

router.get('/due', async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
  }
  try {
    const pool = await getPool();
    const worklist = await buildWorklist(pool, { sites: allowedSites(req.user) });
    await recordView(pool, req, worklist);
    res.set('Cache-Control', 'no-store');
    res.json(worklist);
  } catch (err) {
    console.error('❌ Due items worklist failed:', err);
    res.status(500).json({ error: 'Failed to load due items' });
  }
});

module.exports = router;
