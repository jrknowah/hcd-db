// ====================================================================
// REASSESSMENT SERVICE - With Client Validation
// ====================================================================

const sql = require('mssql');
const {
  ACTIVE_SQL, EDITABLE_SQL, isSubmitted, bindSubmitInputs, getCurrentUser,
} = require('../utils/recordLifecycle');

// Try to load azureSql module
let getPool;
try {
  const azureSql = require('../store/azureSql');
  getPool = azureSql.getPool;
  console.log('✅ azureSql loaded for Reassessment service');
} catch (err) {
  console.error('⚠️ Could not load azureSql module:', err.message);
  throw new Error('azureSql module not found');
}

// Submit-and-lock (utils/recordLifecycle.js): a re-assessment saves as a
// draft until it is submitted. Submitting marks it Complete; a draft is never
// Complete, so "Complete" on the documentation report means submitted.
// Soft-deleted rows (active = 0) are left out of every read.

// Thrown when a save hits a submitted (locked) re-assessment
class RecordLockedError extends Error {
  constructor() {
    super('Re-assessment is submitted and locked');
    this.code = 'RECORD_LOCKED';
  }
}

const completionFor = (data, submit) => {
  if (submit) return { status: 'Complete', percentage: 100 };
  const status = data.completionStatus && data.completionStatus !== 'Complete' ? data.completionStatus : 'In Progress';
  return { status, percentage: data.completionPercentage || 0 };
};

// Generate unique reassessment ID
const generateReassessmentID = (clientID) => {
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `RA-${clientID}-${timestamp}-${random}`;
};

// Helper to parse JSON fields
const parseJsonField = (field) => {
  try {
    return field ? JSON.parse(field) : [];
  } catch (e) {
    return Array.isArray(field) ? field : [];
  }
};

// Helper to stringify array fields
const stringifyArrayField = (field) => {
  return Array.isArray(field) ? JSON.stringify(field) : field;
};

const CM_OB_FIELDS = [
  'cmOb1', 'cmOb2', 'cmOb3', 'cmOb4', 'cmOb5', 'cmOb6',
  'cmOb7', 'cmOb8', 'cmOb9', 'cmOb10', 'cmOb11', 'cmObNone'
];

// Parse the JSON-encoded Mental Status Exam fields on a DB row
const parseRow = (row) => {
  const parsed = { ...row };
  CM_OB_FIELDS.forEach(field => { parsed[field] = parseJsonField(row[field]); });
  return parsed;
};

// The ICD Code field holds several codes (e.g. "300.02 309.81 F32.9 F10.11"),
// but diagDescriptCode was created as a short column, so saves failed with
// "String or binary data would be truncated". Widen it once per process;
// dbScripts/reassessmentDiagCode.sql does the same for a manual run.
const DIAG_CODE_MAX_LENGTH = 255;
let diagCodeColumnReady = null;
const ensureDiagCodeColumn = (pool) => {
  if (!diagCodeColumnReady) {
    diagCodeColumnReady = pool.request().query(`
      IF COLUMNPROPERTY(OBJECT_ID('dbo.ReassessmentData'), 'diagDescriptCode', 'CharMaxLength') BETWEEN 1 AND ${DIAG_CODE_MAX_LENGTH - 1}
        ALTER TABLE dbo.ReassessmentData ALTER COLUMN diagDescriptCode NVARCHAR(${DIAG_CODE_MAX_LENGTH}) NULL;
    `).catch(err => {
      console.error('⚠️ Could not widen ReassessmentData.diagDescriptCode:', err.message);
      diagCodeColumnReady = null;
    });
  }
  return diagCodeColumnReady;
};

// ✅ Validate client exists in database
const validateClientExists = async (clientID) => {
  const pool = await getPool();
  
  const result = await pool.request()
    .input('clientID', sql.VarChar, clientID)
    .query('SELECT clientID FROM Clients WHERE clientID = @clientID');
  
  return result.recordset.length > 0;
};

// Get reassessment by client ID
const getByClientId = async (clientID) => {
  try {
    const pool = await getPool();
    
    console.log(`📋 Fetching reassessment for client: ${clientID}`);
    
    const result = await pool.request()
      .input('clientID', sql.VarChar, clientID)
      .query(`
        SELECT TOP 1 * 
        FROM ReassessmentData 
        WHERE clientID = @clientID AND ${ACTIVE_SQL}
        ORDER BY createdAt DESC
      `);

    if (result.recordset.length === 0) {
      console.log(`📝 No reassessment found for client ${clientID}`);
      return null;
    }

    console.log(`✅ Reassessment retrieved for client ${clientID}`);
    return parseRow(result.recordset[0]);
    
  } catch (error) {
    console.error('⚠️ Error fetching reassessment:', error);
    throw error;
  }
};

// Get every reassessment for a client, newest first
const getAllByClientId = async (clientID) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('clientID', sql.VarChar, clientID)
      .query(`
        SELECT *
        FROM ReassessmentData
        WHERE clientID = @clientID AND ${ACTIVE_SQL}
        ORDER BY COALESCE(dateLastReAssess, CAST(createdAt AS DATE)) DESC, createdAt DESC
      `);

    return result.recordset.map(parseRow);
  } catch (error) {
    console.error('⚠️ Error fetching reassessment list:', error);
    throw error;
  }
};

// Get a single reassessment by its ID
const getById = async (reassessmentID) => {
  const pool = await getPool();

  const result = await pool.request()
    .input('reassessmentID', sql.VarChar, reassessmentID)
    .query(`SELECT * FROM ReassessmentData WHERE reassessmentID = @reassessmentID AND ${ACTIVE_SQL}`);

  return result.recordset.length ? parseRow(result.recordset[0]) : null;
};

// Get reassessment by assessment ID
const getByAssessmentId = async (assessmentID) => {
  try {
    const pool = await getPool();
    
    const result = await pool.request()
      .input('assessmentID', sql.VarChar, assessmentID)
      .query(`
        SELECT * FROM ReassessmentData 
        WHERE assessmentID = @assessmentID AND ${ACTIVE_SQL}
      `);

    if (result.recordset.length === 0) {
      return null;
    }

    return result.recordset[0];
    
  } catch (error) {
    console.error('⚠️ Error fetching reassessment by assessment:', error);
    throw error;
  }
};

// Create new reassessment. `req` supplies the signed-in user and the
// { submit: true } flag.
const create = async (reassessmentData, req) => {
  try {
    const pool = await getPool();
    await ensureDiagCodeColumn(pool);
    const { clientID } = reassessmentData;
    
    console.log(`🧠 Creating reassessment for client: ${clientID}`);
    
    // ✅ VALIDATE CLIENT EXISTS
    const clientExists = await validateClientExists(clientID);
    if (!clientExists) {
      throw new Error(`Client with ID ${clientID} does not exist in the database. Please create the client first.`);
    }
    
    const reassessmentID = generateReassessmentID(clientID);
    const createdBy = getCurrentUser(req);
    const insertRequest = pool.request();
    const submit = bindSubmitInputs(insertRequest, req);
    const completion = completionFor(reassessmentData, submit);

    await insertRequest
      .input('reassessmentID', sql.VarChar, reassessmentID)
      .input('clientID', sql.VarChar, clientID)
      .input('assessmentID', sql.VarChar, reassessmentData.assessmentID || null)
      .input('dateFullAssess', sql.Date, reassessmentData.dateFullAssess || null)
      .input('dateLastReAssess', sql.Date, reassessmentData.dateLastReAssess || null)
      .input('reassessmentSources', sql.NVarChar, reassessmentData.reassessmentSources || null)
      .input('culturalCons', sql.NVarChar, reassessmentData.culturalCons || null)
      .input('physicalChall', sql.NVarChar, reassessmentData.physicalChall || null)
      .input('accessIssues', sql.NVarChar, reassessmentData.accessIssues || null)
      .input('reasonForRef', sql.NVarChar, reassessmentData.reasonForRef || null)
      .input('currentSymp', sql.NVarChar, reassessmentData.currentSymp || null)
      .input('suicHomiThou', sql.NVarChar, reassessmentData.suicHomiThou || null)
      .input('columbiaSR', sql.NVarChar, reassessmentData.columbiaSR || null)
      .input('columbiaSRComp', sql.VarChar, reassessmentData.columbiaSRComp || null)
      .input('cmOb1', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb1))
      .input('cmOb2', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb2))
      .input('cmOb3', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb3))
      .input('cmOb4', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb4))
      .input('cmOb5', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb5))
      .input('cmOb6', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb6))
      .input('cmOb7', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb7))
      .input('cmOb8', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb8))
      .input('cmOb9', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb9))
      .input('cmOb10', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb10))
      .input('cmOb11', sql.NVarChar, stringifyArrayField(reassessmentData.cmOb11))
      .input('cmObNone', sql.NVarChar, stringifyArrayField(reassessmentData.cmObNone))
      .input('cmObvSum', sql.NVarChar, reassessmentData.cmObvSum || null)
      .input('clientStrengthReAssessSummary', sql.NVarChar, reassessmentData.clientStrengthReAssessSummary || null)
      .input('clientFormReAssessSummary', sql.NVarChar, reassessmentData.clientFormReAssessSummary || null)
      .input('diagDescript', sql.NVarChar, reassessmentData.diagDescript || null)
      .input('diagDescriptCodeChoice', sql.VarChar, reassessmentData.diagDescriptCodeChoice || null)  // ✅ NULL now allowed
      .input('diagDescriptCode', sql.NVarChar, reassessmentData.diagDescriptCode || null)
      .input('completionStatus', sql.VarChar, completion.status)
      .input('completionPercentage', sql.Decimal, completion.percentage)
      .input('createdBy', sql.VarChar, createdBy)
      .query(`
        INSERT INTO ReassessmentData (
          reassessmentID, clientID, assessmentID, dateFullAssess, dateLastReAssess,
          reassessmentSources, culturalCons, physicalChall, accessIssues,
          reasonForRef, currentSymp, suicHomiThou, columbiaSR, columbiaSRComp,
          cmOb1, cmOb2, cmOb3, cmOb4, cmOb5, cmOb6, cmOb7, cmOb8, cmOb9, cmOb10, cmOb11, cmObNone,
          cmObvSum, clientStrengthReAssessSummary, clientFormReAssessSummary,
          diagDescript, diagDescriptCodeChoice, diagDescriptCode,
          completionStatus, completionPercentage, createdBy, createdAt, updatedBy, updatedAt,
          submissionStatus, submittedBy, submittedAt
        ) VALUES (
          @reassessmentID, @clientID, @assessmentID, @dateFullAssess, @dateLastReAssess,
          @reassessmentSources, @culturalCons, @physicalChall, @accessIssues,
          @reasonForRef, @currentSymp, @suicHomiThou, @columbiaSR, @columbiaSRComp,
          @cmOb1, @cmOb2, @cmOb3, @cmOb4, @cmOb5, @cmOb6, @cmOb7, @cmOb8, @cmOb9, @cmOb10, @cmOb11, @cmObNone,
          @cmObvSum, @clientStrengthReAssessSummary, @clientFormReAssessSummary,
          @diagDescript, @diagDescriptCodeChoice, @diagDescriptCode,
          @completionStatus, @completionPercentage, @createdBy, GETDATE(), @createdBy, GETDATE(),
          @submissionStatus, @submittedBy, @submittedAt
        )
      `);

    console.log(`✅ Reassessment created: ${reassessmentID}`);
    
    return (await getById(reassessmentID)) || { reassessmentID, clientID };
    
  } catch (error) {
    console.error('Error creating reassessment:', error);
    throw error;
  }
};

// Shared UPDATE for a single draft reassessment row. Throws
// RecordLockedError if the row was submitted (or deleted) meanwhile.
const updateRow = async (reassessmentID, updateData, req, submit) => {
  const pool = await getPool();
  await ensureDiagCodeColumn(pool);

  const updateRequest = pool.request();
  bindSubmitInputs(updateRequest, req, submit);
  const completion = completionFor(updateData, submit);

  const result = await updateRequest
    .input('reassessmentID', sql.VarChar, reassessmentID)
    .input('dateFullAssess', sql.Date, updateData.dateFullAssess || null)
    .input('dateLastReAssess', sql.Date, updateData.dateLastReAssess || null)
    .input('reassessmentSources', sql.NVarChar, updateData.reassessmentSources || null)
    .input('culturalCons', sql.NVarChar, updateData.culturalCons || null)
    .input('physicalChall', sql.NVarChar, updateData.physicalChall || null)
    .input('accessIssues', sql.NVarChar, updateData.accessIssues || null)
    .input('reasonForRef', sql.NVarChar, updateData.reasonForRef || null)
    .input('currentSymp', sql.NVarChar, updateData.currentSymp || null)
    .input('suicHomiThou', sql.NVarChar, updateData.suicHomiThou || null)
    .input('columbiaSR', sql.NVarChar, updateData.columbiaSR || null)
    .input('columbiaSRComp', sql.VarChar, updateData.columbiaSRComp || null)
    .input('cmOb1', sql.NVarChar, stringifyArrayField(updateData.cmOb1))
    .input('cmOb2', sql.NVarChar, stringifyArrayField(updateData.cmOb2))
    .input('cmOb3', sql.NVarChar, stringifyArrayField(updateData.cmOb3))
    .input('cmOb4', sql.NVarChar, stringifyArrayField(updateData.cmOb4))
    .input('cmOb5', sql.NVarChar, stringifyArrayField(updateData.cmOb5))
    .input('cmOb6', sql.NVarChar, stringifyArrayField(updateData.cmOb6))
    .input('cmOb7', sql.NVarChar, stringifyArrayField(updateData.cmOb7))
    .input('cmOb8', sql.NVarChar, stringifyArrayField(updateData.cmOb8))
    .input('cmOb9', sql.NVarChar, stringifyArrayField(updateData.cmOb9))
    .input('cmOb10', sql.NVarChar, stringifyArrayField(updateData.cmOb10))
    .input('cmOb11', sql.NVarChar, stringifyArrayField(updateData.cmOb11))
    .input('cmObNone', sql.NVarChar, stringifyArrayField(updateData.cmObNone))
    .input('cmObvSum', sql.NVarChar, updateData.cmObvSum || null)
    .input('clientStrengthReAssessSummary', sql.NVarChar, updateData.clientStrengthReAssessSummary || null)
    .input('clientFormReAssessSummary', sql.NVarChar, updateData.clientFormReAssessSummary || null)
    .input('diagDescript', sql.NVarChar, updateData.diagDescript || null)
    .input('diagDescriptCodeChoice', sql.VarChar, updateData.diagDescriptCodeChoice || null)  // ✅ NULL now allowed
    .input('diagDescriptCode', sql.NVarChar, updateData.diagDescriptCode || null)
    .input('completionStatus', sql.VarChar, completion.status)
    .input('completionPercentage', sql.Decimal, completion.percentage)
    .input('updatedBy', sql.VarChar, getCurrentUser(req))
    .query(`
      UPDATE ReassessmentData SET
        dateFullAssess = @dateFullAssess,
        dateLastReAssess = @dateLastReAssess,
        reassessmentSources = @reassessmentSources,
        culturalCons = @culturalCons,
        physicalChall = @physicalChall,
        accessIssues = @accessIssues,
        reasonForRef = @reasonForRef,
        currentSymp = @currentSymp,
        suicHomiThou = @suicHomiThou,
        columbiaSR = @columbiaSR,
        columbiaSRComp = @columbiaSRComp,
        cmOb1 = @cmOb1,
        cmOb2 = @cmOb2,
        cmOb3 = @cmOb3,
        cmOb4 = @cmOb4,
        cmOb5 = @cmOb5,
        cmOb6 = @cmOb6,
        cmOb7 = @cmOb7,
        cmOb8 = @cmOb8,
        cmOb9 = @cmOb9,
        cmOb10 = @cmOb10,
        cmOb11 = @cmOb11,
        cmObNone = @cmObNone,
        cmObvSum = @cmObvSum,
        clientStrengthReAssessSummary = @clientStrengthReAssessSummary,
        clientFormReAssessSummary = @clientFormReAssessSummary,
        diagDescript = @diagDescript,
        diagDescriptCodeChoice = @diagDescriptCodeChoice,
        diagDescriptCode = @diagDescriptCode,
        completionStatus = @completionStatus,
        completionPercentage = @completionPercentage,
        submissionStatus = @submissionStatus,
        submittedBy = @submittedBy,
        submittedAt = @submittedAt,
        updatedBy = @updatedBy,
        updatedAt = GETDATE()
      WHERE reassessmentID = @reassessmentID AND ${EDITABLE_SQL} AND ${ACTIVE_SQL}
    `);

  if (!result.rowsAffected?.[0]) throw new RecordLockedError();
};

// Update the client's most recent reassessment
const update = async (clientID, updateData, req, submit = false) => {
  try {
    console.log(`🔄 Updating reassessment for client: ${clientID}`);

    const latest = await getByClientId(clientID);
    if (!latest) return null;
    if (isSubmitted(latest.submissionStatus)) throw new RecordLockedError();

    await updateRow(latest.reassessmentID, updateData, req, submit);

    console.log(`✅ Reassessment updated for client ${clientID}`);
    
    return await getById(latest.reassessmentID);
    
  } catch (error) {
    console.error('Error updating reassessment:', error);
    throw error;
  }
};

// Update by reassessment ID
const updateById = async (reassessmentID, updateData, req, submit = false) => {
  try {
    const existing = await getById(reassessmentID);
    if (!existing) return null;
    if (isSubmitted(existing.submissionStatus)) throw new RecordLockedError();

    await updateRow(reassessmentID, updateData, req, submit);

    console.log(`✅ Reassessment updated: ${reassessmentID}`);
    return await getById(reassessmentID);
    
  } catch (error) {
    console.error('Error updating reassessment by ID:', error);
    throw error;
  }
};

// Complete = submit (lock) the client's most recent reassessment
const complete = async (clientID, completionData, req) => {
  try {
    return await update(clientID, completionData, req, true);
  } catch (error) {
    console.error('Error completing reassessment:', error);
    throw error;
  }
};

// Deletes are soft: routes/reassessment.js uses utils/recordLifecycle.js
// softDeleteRecord, which keeps the row (active = 0) with who/when/why.

// Get all reassessments
const getAll = async () => {
  try {
    const pool = await getPool();
    
    const result = await pool.request()
      .query(`SELECT * FROM ReassessmentData WHERE ${ACTIVE_SQL} ORDER BY createdAt DESC`);
    
    return result.recordset;
  } catch (error) {
    console.error('Error getting all reassessments:', error);
    throw error;
  }
};

// Search reassessments
const search = async (searchParams) => {
  try {
    const pool = await getPool();
    // Implement search logic
    return [];
  } catch (error) {
    console.error('Error searching reassessments:', error);
    throw error;
  }
};

// Generate summary
const generateSummary = async (clientID) => {
  try {
    const pool = await getPool();
    // Implement summary generation
    return {};
  } catch (error) {
    console.error('Error generating summary:', error);
    throw error;
  }
};

module.exports = {
  getByClientId,
  getAllByClientId,
  getById,
  getByAssessmentId,
  create,
  update,
  updateById,
  complete,
  getAll,
  search,
  generateSummary,
  RecordLockedError
};