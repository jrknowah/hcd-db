// routes/admin/documentation.cjs
// Admin > Behavioral Health (Sections 1-4) and Admin > Nursing (Section 5):
// which active clients have documentation that is missing, unfinished or out
// of date. Mounted at /api/admin/documentation behind authMiddleware;
// requireDocumentationAccess limits each report to IT Admin and that area's
// admin group (HOPE_behavioral_admin / HOPE_nursing_admin).
//
//   GET /api/admin/documentation/behavioral
//   GET /api/admin/documentation/nursing
//
// Unlike Reports & Analytics this is row-level (one row per client, with the
// client's name), so every view writes a row to dbo.AuditLog.
//
// The deadline rules (checks, grace periods, item statuses) live in
// services/documentationDeadlines.cjs, shared with the dashboard's
// "My due items" worklist (routes/worklist.js).

const express = require('express');
const sql = require('mssql');
const { getPool } = require('../../store/azureSql.js');
const { requireDocumentationAccess } = require('../../middleware/documentationAccess.js');
const { AREAS, buildReport, buildContext } = require('../../services/documentationDeadlines.cjs');

const router = express.Router();

// Viewing a client-level PHI report is an auditable event. Never blocks the
// response: a failed audit write is logged and the report still returns.
async function recordView(pool, req, areaKey, clientCount) {
  try {
    await pool.request()
      .input('userID', sql.NVarChar(100), req.user?.email || req.user?.userId || 'unknown')
      .input('userName', sql.NVarChar(255), req.user?.name || null)
      .input('action', sql.NVarChar(50), 'VIEW_REPORT')
      .input('tableName', sql.NVarChar(100), 'DocumentationReport')
      .input('recordID', sql.NVarChar(100), areaKey)
      .input('newValues', sql.NVarChar(sql.MAX), JSON.stringify({ report: `documentation/${areaKey}`, clientCount }))
      .input('timestamp', sql.DateTime2, new Date())
      .query(`INSERT INTO dbo.AuditLog (userID, userName, action, tableName, recordID, newValues, timestamp)
              VALUES (@userID, @userName, @action, @tableName, @recordID, @newValues, @timestamp)`);
  } catch (err) {
    console.error('❌ Documentation report: audit write failed:', err.message);
  }
}

// requireDocumentationAccess also answers 404 for an unknown area
router.get('/:area', requireDocumentationAccess, async (req, res) => {
  const areaKey = req.params.area;

  try {
    const pool = await getPool();
    const report = await buildReport(pool, areaKey);
    await recordView(pool, req, areaKey, report.clients.length);
    res.set('Cache-Control', 'no-store');
    res.json(report);
  } catch (err) {
    console.error(`❌ Documentation report (${areaKey}) failed:`, err);
    res.status(500).json({ error: 'Failed to build documentation report' });
  }
});

module.exports = router;
module.exports.AREAS = AREAS;
module.exports.buildReport = buildReport;
module.exports.buildContext = buildContext;
