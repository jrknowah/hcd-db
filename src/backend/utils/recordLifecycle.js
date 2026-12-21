// utils/recordLifecycle.js
// Submit-and-lock and soft delete for Section 3 and Section 6 records:
// IDT case manager notes, re-assessments, Bio-Social assessments and
// miscellaneous documents.
//
// Same model as Section 4 (utils/section4Lock.js):
// - A record is saved as a 'draft' (Save Progress) or 'submitted'. Submitted
//   records are locked: updates and deletes by staff are refused with 409
//   RECORD_LOCKED. The submitter is the signed-in user (req.user), never the
//   request body.
// - Only IT Admin / Level 1 can unlock. An unlock copies the submitted version
//   to dbo.Section4RecordVersions and writes a dbo.AuditLog row in the same
//   transaction, then returns the record to draft.
//
// Soft delete (same idea as routes/mentalHealth.js): a delete marks the row
// inactive (active = 0) with deletedBy / deletedAt / deleteReason, so it drops
// off every read but stays in the database. A reason is always required.
// Drafts can be deleted by any signed-in user who can see the client;
// submitted records only by IT Admin / Level 1 (as in Sections 4 and 5).
// The reason is free text that may contain PHI, so it is kept on the row and
// never written to AuditLog.
//
// Requires store/dbScripts/section3And6RecordLock.sql.
const sql = require('mssql');
const { canUnlockSignedForms } = require('../middleware/signedFormUnlock');
const { checkClientAccess } = require('../middleware/clientSiteAccess');
const {
  DRAFT, SUBMITTED, isSubmitted, wantsSubmit, getCurrentUser,
  parseUnlockReason, archiveVersion, auditAction,
} = require('./section4Lock');

// recordType -> where it lives. `softDelete: false` for tables without a
// delete route (Bio-Social is one assessment per client that is only updated).
const RECORD_TYPES = {
  idtCaseManager: {
    table: 'dbo.IDTCaseManager', idColumn: 'idtCMID', idType: sql.Int,
    label: 'IDT case manager note', versionType: 'IDTCaseManagerNote',
    audit: 'IDT_CM_NOTE', softDelete: true,
  },
  reassessment: {
    table: 'dbo.ReassessmentData', idColumn: 'reassessmentID', idType: sql.VarChar(100),
    label: 're-assessment', versionType: 'Reassessment',
    audit: 'REASSESSMENT', softDelete: true,
  },
  bioSocial: {
    table: 'dbo.BioSocialAssessment', idColumn: 'bioSocialID', idType: sql.NVarChar(50),
    label: 'bio-social assessment', versionType: 'BioSocial',
    audit: 'BIO_SOCIAL', softDelete: false,
  },
  miscDocument: {
    table: 'dbo.MiscDocuments', idColumn: 'documentID', idType: sql.Int,
    label: 'document', versionType: 'MiscDocument',
    audit: 'MISC_DOCUMENT', softDelete: true,
  },
};

const tableName = (cfg) => cfg.table.replace(/^dbo\./, '');

// Request fields the browser must never set directly
const LOCK_FIELDS = [
  'submit', 'submissionStatus', 'submittedBy', 'submittedAt',
  'unlockedBy', 'unlockedAt', 'unlockReason',
  'active', 'deletedBy', 'deletedAt', 'deleteReason',
];

const stripLockFields = (body = {}) => {
  const copy = { ...body };
  LOCK_FIELDS.forEach((field) => { delete copy[field]; });
  return copy;
};

// SQL fragment: only rows that are not soft-deleted
const ACTIVE_SQL = 'active = 1';
// SQL fragment: only rows staff can still change
const EDITABLE_SQL = `submissionStatus = '${DRAFT}'`;

/**
 * Bind @submissionStatus, @submittedBy and @submittedAt for an INSERT or
 * UPDATE. Save Progress clears submittedBy/At; Submit stamps them with the
 * signed-in user. Returns true when the request submits.
 */
const bindSubmitInputs = (request, req, submit = wantsSubmit(req.body)) => {
  request.input('submissionStatus', sql.NVarChar(20), submit ? SUBMITTED : DRAFT);
  request.input('submittedBy', sql.NVarChar(255), submit ? getCurrentUser(req) : null);
  request.input('submittedAt', sql.DateTime2, submit ? new Date() : null);
  return submit;
};

const lockedResponse = (res, cfg) => res.status(409).json({
  code: 'RECORD_LOCKED',
  message: `This ${cfg.label} has been submitted and is locked. An IT Admin or Level 1 user must unlock it before it can be changed.`,
});

const notFoundResponse = (res, cfg) =>
  res.status(404).json({ message: `${cfg.label[0].toUpperCase()}${cfg.label.slice(1)} not found` });

/** Lock fields added to every record sent to the browser. */
const lockView = (row) => (row ? {
  ...row,
  submissionStatus: row.submissionStatus || SUBMITTED,
  locked: isSubmitted(row.submissionStatus),
} : row);

/** { exists, submitted, clientID } for one active record. */
const getRecordState = async (pool, cfg, id) => {
  const result = await pool.request()
    .input('id', cfg.idType, id)
    .query(`SELECT clientID, submissionStatus FROM ${cfg.table}
            WHERE ${cfg.idColumn} = @id${cfg.softDelete ? ` AND ${ACTIVE_SQL}` : ''}`);
  const row = result.recordset[0];
  return { exists: !!row, submitted: !!row && isSubmitted(row.submissionStatus), clientID: row?.clientID ?? null };
};

// Routes keyed by a record ID have no :clientID to scope by site, so check
// the record's own client once it has been read
const siteDenied = async (req, res, clientID) => {
  const denial = await checkClientAccess(req.user, clientID);
  if (!denial) return false;
  res.status(denial.status).json({ error: denial.error, code: 'CLIENT_ACCESS_DENIED' });
  return true;
};

/**
 * Express middleware for routes that change a record by ID: 404 for a
 * missing or deleted record, 403 for another site's client, 409 when it is
 * submitted. The routes also add `AND submissionStatus = 'draft'` to their
 * UPDATE so a record submitted between this check and the write stays locked.
 */
const rejectIfLocked = (recordType, param, getPool) => async (req, res, next) => {
  const cfg = RECORD_TYPES[recordType];
  try {
    const pool = await getPool();
    const state = await getRecordState(pool, cfg, req.params[param]);
    if (!state.exists) return notFoundResponse(res, cfg);
    if (await siteDenied(req, res, state.clientID)) return undefined;
    if (state.submitted) return lockedResponse(res, cfg);
    return next();
  } catch (err) {
    console.error(`❌ Lock check failed for ${recordType}:`, err.message);
    return res.status(500).json({ message: 'Lock check failed', error: err.message });
  }
};

// Read one record inside a transaction, locked against concurrent changes
const readForUpdate = async (transaction, cfg, id) => {
  const existing = await transaction.request()
    .input('id', cfg.idType, id)
    .query(`SELECT * FROM ${cfg.table} WITH (UPDLOCK, HOLDLOCK)
            WHERE ${cfg.idColumn} = @id${cfg.softDelete ? ` AND ${ACTIVE_SQL}` : ''}`);
  return existing.recordset[0] || null;
};

const readOne = async (pool, cfg, id) => {
  const result = await pool.request()
    .input('id', cfg.idType, id)
    .query(`SELECT * FROM ${cfg.table} WHERE ${cfg.idColumn} = @id`);
  return result.recordset[0] || null;
};

/**
 * Submit (lock) a draft record as it stands. Used where submitting is its
 * own action (Bio-Social "Complete", a misc document). `extraSet` adds SQL
 * assignments (e.g. completionStatus = 'Complete').
 */
const submitRecord = async ({ req, res, recordType, id, getPool, extraSet = '' }) => {
  const cfg = RECORD_TYPES[recordType];
  const currentUser = getCurrentUser(req);
  const now = new Date();
  try {
    const pool = await getPool();
    const state = await getRecordState(pool, cfg, id);
    if (!state.exists) return notFoundResponse(res, cfg);
    if (await siteDenied(req, res, state.clientID)) return undefined;
    if (state.submitted) return lockedResponse(res, cfg);

    const result = await pool.request()
      .input('id', cfg.idType, id)
      .input('submittedBy', sql.NVarChar(255), currentUser)
      .input('submittedAt', sql.DateTime2, now)
      .query(`
        UPDATE ${cfg.table}
        SET submissionStatus = '${SUBMITTED}',
            submittedBy = @submittedBy,
            submittedAt = @submittedAt,
            ${extraSet ? `${extraSet},` : ''}
            updatedBy = @submittedBy,
            updatedAt = @submittedAt
        WHERE ${cfg.idColumn} = @id AND ${EDITABLE_SQL}${cfg.softDelete ? ` AND ${ACTIVE_SQL}` : ''}
      `);
    if (!result.rowsAffected?.[0]) return lockedResponse(res, cfg);

    return res.json(lockView(await readOne(pool, cfg, id)));
  } catch (err) {
    console.error(`❌ Error submitting ${recordType} ${id}:`, err.message);
    return res.status(500).json({ message: `Failed to submit ${cfg.label}`, error: err.message });
  }
};

/**
 * POST .../:id/unlock handler body - IT Admin / Level 1 only (the route adds
 * requireUnlockPermission). Archives the submitted version and returns the
 * record to draft. `extraSet` adds SQL assignments for the unlock.
 */
const unlockRecord = async ({ req, res, recordType, id, getPool, extraSet = '' }) => {
  const cfg = RECORD_TYPES[recordType];
  const reason = parseUnlockReason(req.body);
  if (!reason) {
    return res.status(422).json({ message: `A reason between 5 and 500 characters is required to unlock a submitted ${cfg.label}` });
  }
  const currentUser = getCurrentUser(req);
  const now = new Date();

  try {
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      const record = await readForUpdate(transaction, cfg, id);
      if (!record) {
        await transaction.rollback();
        return notFoundResponse(res, cfg);
      }
      if (await siteDenied(req, res, record.clientID)) {
        await transaction.rollback();
        return undefined;
      }
      if (!isSubmitted(record.submissionStatus)) {
        await transaction.rollback();
        return res.status(409).json({ code: 'RECORD_NOT_LOCKED', message: `This ${cfg.label} is not submitted or locked` });
      }

      await archiveVersion(transaction, {
        action: 'unlock',
        recordType: cfg.versionType,
        recordID: record[cfg.idColumn],
        clientID: record.clientID,
        snapshot: record,
        submittedBy: record.submittedBy,
        submittedAt: record.submittedAt,
        archivedBy: currentUser,
        archivedAt: now,
        reason,
      });

      await transaction.request()
        .input('id', cfg.idType, id)
        .input('unlockedBy', sql.NVarChar(255), currentUser)
        .input('unlockedAt', sql.DateTime2, now)
        .input('unlockReason', sql.NVarChar(500), reason)
        .query(`
          UPDATE ${cfg.table}
          SET submissionStatus = '${DRAFT}',
              submittedBy  = NULL,
              submittedAt  = NULL,
              unlockedBy   = @unlockedBy,
              unlockedAt   = @unlockedAt,
              unlockReason = @unlockReason,
              ${extraSet ? `${extraSet},` : ''}
              updatedBy    = @unlockedBy,
              updatedAt    = @unlockedAt
          WHERE ${cfg.idColumn} = @id
        `);

      await auditAction(transaction, {
        action: `UNLOCK_${cfg.audit}`,
        req,
        tableName: tableName(cfg),
        recordID: record[cfg.idColumn],
        clientID: record.clientID,
        timestamp: now,
      });

      await transaction.commit();
    } catch (err) {
      await transaction.rollback().catch(() => {});
      throw err;
    }

    return res.json(lockView(await readOne(pool, cfg, id)));
  } catch (err) {
    console.error(`❌ Error unlocking ${recordType} ${id}:`, err.message);
    return res.status(500).json({ message: `Failed to unlock ${cfg.label}` });
  }
};

/**
 * Soft delete one record. Reason always required (422). Drafts: any
 * signed-in user who can see the client. Submitted: IT Admin / Level 1 only
 * (403 DELETE_NOT_PERMITTED). The row stays, marked inactive; the AuditLog
 * row carries IDs and the draft/submitted state only.
 */
const softDeleteRecord = async ({ req, res, recordType, id, getPool }) => {
  const cfg = RECORD_TYPES[recordType];
  const reason = parseUnlockReason(req.body);
  if (!reason) {
    return res.status(422).json({ message: `A reason between 5 and 500 characters is required to delete a ${cfg.label}` });
  }
  const currentUser = getCurrentUser(req);
  const now = new Date();

  try {
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    let submitted;
    try {
      const record = await readForUpdate(transaction, cfg, id);
      if (!record) {
        await transaction.rollback();
        return notFoundResponse(res, cfg);
      }
      if (await siteDenied(req, res, record.clientID)) {
        await transaction.rollback();
        return undefined;
      }
      submitted = isSubmitted(record.submissionStatus);
      if (submitted && !canUnlockSignedForms(req.user)) {
        await transaction.rollback();
        return res.status(403).json({
          code: 'DELETE_NOT_PERMITTED',
          message: `This ${cfg.label} has been submitted. Only IT Admin or Level 1 users can delete it.`,
        });
      }

      await transaction.request()
        .input('id', cfg.idType, id)
        .input('deletedBy', sql.NVarChar(255), currentUser)
        .input('deletedAt', sql.DateTime2, now)
        .input('deleteReason', sql.NVarChar(500), reason)
        .query(`
          UPDATE ${cfg.table}
          SET active = 0, deletedBy = @deletedBy, deletedAt = @deletedAt, deleteReason = @deleteReason
          WHERE ${cfg.idColumn} = @id AND ${ACTIVE_SQL}
        `);

      await auditAction(transaction, {
        action: `DELETE_${cfg.audit}`,
        req,
        tableName: tableName(cfg),
        recordID: record[cfg.idColumn],
        clientID: record.clientID,
        details: { submissionStatus: submitted ? SUBMITTED : DRAFT, softDelete: true },
        timestamp: now,
      });

      await transaction.commit();
    } catch (err) {
      await transaction.rollback().catch(() => {});
      throw err;
    }

    return res.json({
      success: true,
      message: `${cfg.label[0].toUpperCase()}${cfg.label.slice(1)} deleted`,
      id: String(id),
      deletedBy: currentUser,
      deletedAt: now.toISOString(),
    });
  } catch (err) {
    console.error(`❌ Error deleting ${recordType} ${id}:`, err.message);
    return res.status(500).json({ message: `Failed to delete ${cfg.label}`, error: err.message });
  }
};

module.exports = {
  RECORD_TYPES,
  LOCK_FIELDS,
  ACTIVE_SQL,
  EDITABLE_SQL,
  DRAFT,
  SUBMITTED,
  isSubmitted,
  wantsSubmit,
  getCurrentUser,
  stripLockFields,
  bindSubmitInputs,
  lockedResponse,
  notFoundResponse,
  lockView,
  getRecordState,
  rejectIfLocked,
  submitRecord,
  unlockRecord,
  softDeleteRecord,
};
