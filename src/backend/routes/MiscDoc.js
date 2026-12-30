const express = require('express');
const sql = require('mssql');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const router = express.Router();
const { clientSiteParam } = require('../middleware/clientSiteAccess');
router.param('clientID', clientSiteParam); // only clients at the user's sites

// Database connection
const { getPool } = require('../store/azureSql');
const { requireUnlockPermission } = require('../middleware/signedFormUnlock');
const {
  RECORD_TYPES, ACTIVE_SQL, EDITABLE_SQL, SUBMITTED, DRAFT, getCurrentUser, wantsSubmit,
  lockedResponse, lockView, rejectIfLocked, submitRecord, unlockRecord, softDeleteRecord,
} = require('../utils/recordLifecycle');

// Submit-and-lock and soft delete (utils/recordLifecycle.js). A misc
// document is a stored file plus its metadata row in dbo.MiscDocuments.
// - Draft: the metadata can be edited and the document can be deleted (with a
//   reason) by staff who can see the client.
// - Submitted (locked): the metadata can't be edited and the document can't be
//   removed, except by IT Admin / Level 1 (unlock, or delete with a reason).
//   Filing actions (approve, archive) still work: they don't change the
//   document or what it says about the client.
// - Delete is soft: the row is marked inactive with who/when/why and the file
//   itself (blob or disk) is kept.
// Documents uploaded on the Section 6 screen live in blob storage (shared
// /api/upload); the screen registers each one here (POST .../register).

// Metadata staff may edit on a draft document (column -> SQL type)
const EDITABLE_METADATA = {
  documentCategory: sql.NVarChar(100),
  documentDescription: sql.NVarChar(sql.MAX),
  confidentialityLevel: sql.NVarChar(50),
  retentionDate: sql.Date,
  tags: sql.NVarChar(sql.MAX),
  relatedDocuments: sql.NVarChar(sql.MAX),
};

// Mirrors sanitizeSegment() in routes/files.js (blob folder for a clientID)
const sanitizeSegment = (s) => String(s || '').replace(/[^\w\- ]+/g, '_').trim().replace(/\s+/g, '_');

// Blobs are stored at {clientID}/{folder}/{file}
const isBlobOfClient = (clientID, blobName) =>
  typeof blobName === 'string' && !blobName.includes('..') &&
  [sanitizeSegment(clientID), String(clientID)].some(prefix => blobName.startsWith(`${prefix}/`));

const parseJsonColumns = (document) => {
  if (document.tags) document.tags = JSON.parse(document.tags);
  if (document.relatedDocuments) document.relatedDocuments = JSON.parse(document.relatedDocuments);
  return document;
};

// What the browser gets for a document: no soft-delete bookkeeping
const publicDocument = (row) => {
  const { deletedBy, deletedAt, deleteReason, ...rest } = row;
  return lockView(rest);
};

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/misc-documents');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, uniqueSuffix + '-' + sanitizedName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt|xls|xlsx|ppt|pptx|rtf|odt|ods|odp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype) ||
                     file.mimetype.includes('officedocument') ||
                     file.mimetype.includes('opendocument');

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only documents and images are allowed'));
    }
  }
});

// Helper function to generate file checksum
function generateChecksum(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('data', data => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

// Helper function to determine retention years based on category
function getRetentionYears(category) {
  const retentionMap = {
    'legal': 7,
    'medical': 5,
    'financial': 7,
    'benefits': 5,
    'employment': 3,
    'housing': 3,
    'identification': 10,
    'general': 2,
    'other': 2
  };
  return retentionMap[category] || 2;
}

// ─────────────────────────────────────────────────────────────────────────────
// SPECIFIC ROUTES — must come before /:clientID and /:documentID catch-alls
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/misc-documents/:clientID/categories
 * Get document categories with counts
 * ✅ Before /:clientID
 */
router.get('/misc-documents/:clientID/categories', async (req, res) => {
  try {
    const { clientID } = req.params;

    const pool = await getPool();
    const result = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .query(`
        SELECT 
          documentCategory as category,
          COUNT(*) as count
        FROM dbo.MiscDocuments 
        WHERE clientID = @clientID AND isArchived = 0 AND ${ACTIVE_SQL}
        GROUP BY documentCategory
        ORDER BY count DESC
      `);

    const predefinedCategories = [
      { category: 'general', label: 'General Documents', count: 0 },
      { category: 'medical', label: 'Medical Records', count: 0 },
      { category: 'legal', label: 'Legal Documents', count: 0 },
      { category: 'financial', label: 'Financial Records', count: 0 },
      { category: 'identification', label: 'Identification', count: 0 },
      { category: 'benefits', label: 'Benefits Documentation', count: 0 },
      { category: 'housing', label: 'Housing Documents', count: 0 },
      { category: 'employment', label: 'Employment Records', count: 0 },
      { category: 'other', label: 'Other', count: 0 }
    ];

    const categoriesWithCounts = predefinedCategories.map(predefined => {
      const actual = result.recordset.find(r => r.category === predefined.category);
      return { ...predefined, count: actual ? actual.count : 0 };
    });

    res.json(categoriesWithCounts);
  } catch (error) {
    console.error('Error fetching document categories:', error);
    res.status(500).json({
      message: 'Error fetching document categories',
      error: error.message
    });
  }
});

/**
 * GET /api/misc-documents/:clientID/summary
 * Get document summary statistics
 * ✅ Before /:clientID
 */
router.get('/misc-documents/:clientID/summary', async (req, res) => {
  try {
    const { clientID } = req.params;

    const pool = await getPool();
    const result = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .query(`
        SELECT 
          COUNT(*) as totalDocuments,
          SUM(fileSize) as totalFileSize,
          SUM(CASE WHEN uploadDate >= DATEADD(day, -7, GETDATE()) THEN 1 ELSE 0 END) as recentUploads,
          SUM(CASE WHEN approvedBy IS NULL THEN 1 ELSE 0 END) as pendingApprovals,
          SUM(CASE WHEN isArchived = 1 THEN 1 ELSE 0 END) as archivedDocuments,
          AVG(CAST(fileSize AS FLOAT)) as averageFileSize,
          MAX(uploadDate) as lastUpload,
          SUM(CASE WHEN retentionDate <= DATEADD(day, 30, GETDATE()) THEN 1 ELSE 0 END) as retentionAlerts
        FROM dbo.MiscDocuments 
        WHERE clientID = @clientID AND ${ACTIVE_SQL}
      `);

    const summary = result.recordset[0];

    const categoryResult = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .query(`
        SELECT 
          documentCategory,
          COUNT(*) as count
        FROM dbo.MiscDocuments 
        WHERE clientID = @clientID AND isArchived = 0 AND ${ACTIVE_SQL}
        GROUP BY documentCategory
      `);

    const documentsByCategory = {};
    categoryResult.recordset.forEach(row => {
      documentsByCategory[row.documentCategory] = row.count;
    });

    const accessResult = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .query(`
        SELECT TOP 1 originalFileName
        FROM dbo.MiscDocuments 
        WHERE clientID = @clientID AND ${ACTIVE_SQL}
        ORDER BY accessCount DESC
      `);

    res.json({
      totalDocuments: summary.totalDocuments || 0,
      totalFileSize: parseInt(summary.totalFileSize) || 0,
      documentsByCategory,
      recentUploads: summary.recentUploads || 0,
      pendingApprovals: summary.pendingApprovals || 0,
      archivedDocuments: summary.archivedDocuments || 0,
      averageFileSize: parseFloat(summary.averageFileSize) || 0,
      lastUpload: summary.lastUpload ? summary.lastUpload.toISOString().split('T')[0] : null,
      mostAccessedDocument: accessResult.recordset[0]?.originalFileName || 'None',
      retentionAlerts: summary.retentionAlerts || 0
    });
  } catch (error) {
    console.error('Error fetching document summary:', error);
    res.status(500).json({
      message: 'Error fetching document summary',
      error: error.message
    });
  }
});

/**
 * GET /api/misc-documents/:documentID/download
 * Download specific document
 * ✅ Before /:clientID
 */
router.get('/misc-documents/:documentID/download', async (req, res) => {
  try {
    const { documentID } = req.params;

    const pool = await getPool();
    const result = await pool.request()
      .input('documentID', sql.Int, documentID)
      .query(`
        SELECT filePath, originalFileName, mimeType, accessCount
        FROM dbo.MiscDocuments 
        WHERE documentID = @documentID AND ${ACTIVE_SQL}
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Document not found' });
    }

    const document = result.recordset[0];

    if (!fs.existsSync(document.filePath)) {
      return res.status(404).json({ message: 'File not found on disk' });
    }

    // Update access count
    await pool.request()
      .input('documentID', sql.Int, documentID)
      .query(`
        UPDATE dbo.MiscDocuments 
        SET accessCount = accessCount + 1,
            lastAccessed = GETDATE()
        WHERE documentID = @documentID
      `);

    res.setHeader('Content-Disposition', `attachment; filename="${document.originalFileName}"`);
    res.setHeader('Content-Type', document.mimeType);

    const fileStream = fs.createReadStream(document.filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error downloading document:', error);
    res.status(500).json({
      message: 'Error downloading document',
      error: error.message
    });
  }
});

/**
 * POST /api/misc-documents/:documentID/approve
 * Approve document
 * ✅ Before /:documentID catch-all PUT/DELETE
 */
router.post('/misc-documents/:documentID/approve', async (req, res) => {
  try {
    const { documentID } = req.params;
    // Recorded from the signed-in user, never from the request body
    const approvedBy = getCurrentUser(req);

    const pool = await getPool();
    const result = await pool.request()
      .input('documentID', sql.Int, documentID)
      .input('approvedBy', sql.NVarChar(100), approvedBy)
      .input('approvalDate', sql.Date, new Date())
      .query(`
        UPDATE dbo.MiscDocuments 
        SET approvedBy = @approvedBy,
            approvalDate = @approvalDate,
            updatedAt = GETDATE()
        OUTPUT inserted.*
        WHERE documentID = @documentID AND ${ACTIVE_SQL}
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Document not found' });
    }

    res.json(publicDocument(parseJsonColumns(result.recordset[0])));
  } catch (error) {
    console.error('Error approving document:', error);
    res.status(500).json({
      message: 'Error approving document',
      error: error.message
    });
  }
});

/**
 * POST /api/misc-documents/:documentID/archive
 * Archive/unarchive document
 * ✅ Before /:documentID catch-all PUT/DELETE
 */
router.post('/misc-documents/:documentID/archive', async (req, res) => {
  try {
    const { documentID } = req.params;
    const { isArchived } = req.body;

    const pool = await getPool();
    const result = await pool.request()
      .input('documentID', sql.Int, documentID)
      .input('isArchived', sql.Bit, isArchived)
      .query(`
        UPDATE dbo.MiscDocuments 
        SET isArchived = @isArchived,
            updatedAt = GETDATE()
        OUTPUT inserted.*
        WHERE documentID = @documentID AND ${ACTIVE_SQL}
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Document not found' });
    }

    res.json(publicDocument(parseJsonColumns(result.recordset[0])));
  } catch (error) {
    console.error('Error archiving document:', error);
    res.status(500).json({
      message: 'Error archiving document',
      error: error.message
    });
  }
});

/**
 * POST /api/misc-documents/:documentID/submit
 * Submit (lock) a draft document as it stands.
 */
router.post('/misc-documents/:documentID/submit', (req, res) =>
  submitRecord({ req, res, recordType: 'miscDocument', id: req.params.documentID, getPool })
);

/**
 * POST /api/misc-documents/:documentID/unlock
 * IT Admin / Level 1 only, { reason } required. Archives the submitted
 * version and returns the document to draft.
 */
router.post('/misc-documents/:documentID/unlock', requireUnlockPermission('a submitted document'), (req, res) =>
  unlockRecord({ req, res, recordType: 'miscDocument', id: req.params.documentID, getPool })
);

/**
 * GET /api/misc-documents/:clientID/records
 * Lock state of the client's blob-backed documents, keyed by blobName, so
 * the Section 6 screen can show Draft / Submitted and hide deleted files.
 * Deleted rows are listed (active: false) without who/why.
 */
router.get('/misc-documents/:clientID/records', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('clientID', sql.NVarChar(50), req.params.clientID)
      .query(`
        SELECT documentID, clientID, blobName, documentCategory, uploadedBy, uploadDate,
               submissionStatus, submittedBy, submittedAt, unlockedBy, unlockedAt, active
        FROM dbo.MiscDocuments
        WHERE clientID = @clientID AND blobName IS NOT NULL
      `);
    res.json(result.recordset.map(row => publicDocument({ ...row, active: row.active === true || row.active === 1 })));
  } catch (error) {
    console.error('Error fetching misc document records:', error.message);
    res.status(500).json({ message: 'Error fetching misc document records', error: error.message });
  }
});

/**
 * POST /api/misc-documents/:clientID/register
 * Record a document the Section 6 screen stored in blob storage (through the
 * shared /api/upload). Body: { blobName, fileName, category, description,
 * fileSize, mimeType, submit, legacy }. `legacy: true` adopts a file uploaded
 * before records were kept (uploader unknown). Returns the existing row if the
 * blob is already registered; 409 DOCUMENT_DELETED if it was deleted.
 */
router.post('/misc-documents/:clientID/register', async (req, res) => {
  const { clientID } = req.params;
  const body = req.body || {};
  const blobName = typeof body.blobName === 'string' ? body.blobName.trim() : '';
  if (!blobName || blobName.length > 1024 || !isBlobOfClient(clientID, blobName)) {
    return res.status(400).json({ message: 'blobName must be one of this client\'s stored files' });
  }

  const text = (v, max, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);
  const baseName = path.basename(blobName).slice(0, 255);
  const category = text(body.category, 100, 'Other');
  const currentUser = getCurrentUser(req);
  const legacy = body.legacy === true || body.legacy === 'true';
  // Only a draft can be registered as a legacy file; it is submitted separately
  const submit = !legacy && wantsSubmit(body);
  const now = new Date();

  const retentionDate = new Date(now);
  retentionDate.setFullYear(retentionDate.getFullYear() + getRetentionYears(category.toLowerCase().split(' ')[0]));

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .input('blobName', sql.NVarChar(1024), blobName)
      .input('fileName', sql.NVarChar(255), baseName)
      .input('originalFileName', sql.NVarChar(255), text(body.fileName, 255, baseName))
      .input('fileSize', sql.BigInt, Number.isFinite(Number(body.fileSize)) ? Math.max(0, Number(body.fileSize)) : 0)
      .input('mimeType', sql.NVarChar(100), text(body.mimeType, 100, 'application/octet-stream'))
      .input('filePath', sql.NVarChar(500), `blob:${blobName}`.slice(0, 500))
      .input('documentCategory', sql.NVarChar(100), category)
      .input('documentDescription', sql.NVarChar(sql.MAX), text(body.description, 4000, null))
      .input('uploadDate', sql.Date, now)
      .input('retentionDate', sql.Date, retentionDate)
      .input('uploadedBy', sql.NVarChar(100), legacy ? 'unknown' : currentUser.slice(0, 100))
      .input('createdBy', sql.NVarChar(100), currentUser.slice(0, 100))
      .input('tags', sql.NVarChar(sql.MAX), JSON.stringify([category]))
      .input('submissionStatus', sql.NVarChar(20), submit ? SUBMITTED : DRAFT)
      .input('submittedBy', sql.NVarChar(255), submit ? currentUser : null)
      .input('submittedAt', sql.DateTime2, submit ? now : null)
      .query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.MiscDocuments WITH (UPDLOCK, HOLDLOCK)
                       WHERE clientID = @clientID AND blobName = @blobName)
          INSERT INTO dbo.MiscDocuments (
            clientID, blobName, fileName, originalFileName, fileSize, mimeType, filePath,
            documentCategory, documentDescription, uploadDate, lastAccessed,
            accessCount, isArchived, retentionDate, confidentialityLevel,
            uploadedBy, approvedBy, approvalDate, version, checksum, tags,
            relatedDocuments, createdBy, createdAt, updatedBy, updatedAt,
            submissionStatus, submittedBy, submittedAt
          ) VALUES (
            @clientID, @blobName, @fileName, @originalFileName, @fileSize, @mimeType, @filePath,
            @documentCategory, @documentDescription, @uploadDate, NULL,
            0, 0, @retentionDate, 'Medium',
            @uploadedBy, NULL, NULL, 1, NULL, @tags,
            '[]', @createdBy, GETDATE(), @createdBy, GETDATE(),
            @submissionStatus, @submittedBy, @submittedAt
          );
        COMMIT TRANSACTION;
        SELECT * FROM dbo.MiscDocuments WHERE clientID = @clientID AND blobName = @blobName;
      `);

    const row = result.recordset[0];
    if (!row) return res.status(500).json({ message: 'Error registering document' });
    if (row.active === false || row.active === 0) {
      return res.status(409).json({ code: 'DOCUMENT_DELETED', message: 'This document has been deleted' });
    }
    res.status(201).json(publicDocument(parseJsonColumns(row)));
  } catch (error) {
    console.error('Error registering misc document:', error.message);
    res.status(500).json({ message: 'Error registering document', error: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PARAMETERIZED CATCH-ALL ROUTES — after all specific routes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/misc-documents/:clientID/upload
 * Upload new miscellaneous document
 */
router.post('/misc-documents/:clientID/upload', upload.single('file'), async (req, res) => {
  try {
    const { clientID } = req.params;
    const {
      category = 'general',
      description = '',
      confidentialityLevel = 'Medium',
      tags = '',
    } = req.body;
    // Recorded from the signed-in user, never from the request body
    const uploadedBy = getCurrentUser(req);
    const submit = wantsSubmit(req.body);

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const checksum = await generateChecksum(req.file.path);
    const tagsArray = tags ? tags.split(',').map(tag => tag.trim()) : [category];

    const retentionYears = getRetentionYears(category);
    const retentionDate = new Date();
    retentionDate.setFullYear(retentionDate.getFullYear() + retentionYears);

    const pool = await getPool();
    const result = await pool.request()
      .input('clientID', sql.NVarChar(50), clientID)
      .input('fileName', sql.NVarChar(255), req.file.filename)
      .input('originalFileName', sql.NVarChar(255), req.file.originalname)
      .input('fileSize', sql.BigInt, req.file.size)
      .input('mimeType', sql.NVarChar(100), req.file.mimetype)
      .input('filePath', sql.NVarChar(500), req.file.path)
      .input('documentCategory', sql.NVarChar(100), category)
      .input('documentDescription', sql.NVarChar(sql.MAX), description)
      .input('uploadDate', sql.Date, new Date())
      .input('retentionDate', sql.Date, retentionDate)
      .input('confidentialityLevel', sql.NVarChar(50), confidentialityLevel)
      .input('uploadedBy', sql.NVarChar(100), uploadedBy)
      .input('version', sql.Int, 1)
      .input('checksum', sql.NVarChar(100), checksum)
      .input('tags', sql.NVarChar(sql.MAX), JSON.stringify(tagsArray))
      .input('relatedDocuments', sql.NVarChar(sql.MAX), JSON.stringify([]))
      .input('createdBy', sql.NVarChar(100), uploadedBy)
      .input('submissionStatus', sql.NVarChar(20), submit ? SUBMITTED : DRAFT)
      .input('submittedBy', sql.NVarChar(255), submit ? uploadedBy : null)
      .input('submittedAt', sql.DateTime2, submit ? new Date() : null)
      .query(`
        INSERT INTO dbo.MiscDocuments (
          clientID, fileName, originalFileName, fileSize, mimeType, filePath,
          documentCategory, documentDescription, uploadDate, lastAccessed,
          accessCount, isArchived, retentionDate, confidentialityLevel,
          uploadedBy, approvedBy, approvalDate, version, checksum, tags,
          relatedDocuments, createdBy, createdAt, updatedBy, updatedAt,
          submissionStatus, submittedBy, submittedAt
        ) 
        OUTPUT inserted.*
        VALUES (
          @clientID, @fileName, @originalFileName, @fileSize, @mimeType, @filePath,
          @documentCategory, @documentDescription, @uploadDate, NULL,
          0, 0, @retentionDate, @confidentialityLevel,
          @uploadedBy, NULL, NULL, @version, @checksum, @tags,
          @relatedDocuments, @createdBy, GETDATE(), @createdBy, GETDATE(),
          @submissionStatus, @submittedBy, @submittedAt
        )
      `);

    res.json(publicDocument(parseJsonColumns(result.recordset[0])));
  } catch (error) {
    console.error('Error uploading document:', error);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({
      message: 'Error uploading document',
      error: error.message
    });
  }
});

/**
 * GET /api/misc-documents/:clientID
 * Get miscellaneous documents for a specific client
 * ✅ After all /:clientID/sub-routes
 */
router.get('/misc-documents/:clientID', async (req, res) => {
  try {
    const { clientID } = req.params;
    const { category, archived, limit = 50, offset = 0 } = req.query;

    const pool = await getPool();
    let sqlQuery = `
      SELECT 
        documentID,
        clientID,
        fileName,
        originalFileName,
        fileSize,
        mimeType,
        filePath,
        documentCategory,
        documentDescription,
        uploadDate,
        lastAccessed,
        accessCount,
        isArchived,
        retentionDate,
        confidentialityLevel,
        uploadedBy,
        approvedBy,
        approvalDate,
        version,
        checksum,
        tags,
        relatedDocuments,
        createdBy,
        createdAt,
        updatedBy,
        updatedAt,
        blobName,
        submissionStatus,
        submittedBy,
        submittedAt,
        unlockedBy,
        unlockedAt,
        unlockReason
      FROM dbo.MiscDocuments 
      WHERE clientID = @clientID AND ${ACTIVE_SQL}
    `;

    const request = pool.request();
    request.input('clientID', sql.NVarChar(50), clientID);

    if (category) {
      sqlQuery += ` AND documentCategory = @category`;
      request.input('category', sql.NVarChar(100), category);
    }

    if (archived !== undefined) {
      sqlQuery += ` AND isArchived = @archived`;
      request.input('archived', sql.Bit, archived === 'true');
    }

    sqlQuery += ` ORDER BY uploadDate DESC OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`;
    request.input('offset', sql.Int, parseInt(offset));
    request.input('limit', sql.Int, parseInt(limit));

    const result = await request.query(sqlQuery);

    const documents = result.recordset.map(doc => lockView({
      ...doc,
      tags: doc.tags ? JSON.parse(doc.tags) : [],
      relatedDocuments: doc.relatedDocuments ? JSON.parse(doc.relatedDocuments) : []
    }));

    res.json(documents);
  } catch (error) {
    console.error('Error fetching misc documents:', error);
    res.status(500).json({
      message: 'Error fetching misc documents',
      error: error.message
    });
  }
});

/**
 * PUT /api/misc-documents/:documentID
 * Update a draft document's metadata (EDITABLE_METADATA only). Submitted
 * documents answer 409 RECORD_LOCKED.
 */
router.put('/misc-documents/:documentID', rejectIfLocked('miscDocument', 'documentID', getPool), async (req, res) => {
  try {
    const { documentID } = req.params;
    const updateData = req.body || {};

    const pool = await getPool();
    const request = pool.request();
    request.input('documentID', sql.Int, documentID);

    // Only known metadata columns; never column names straight from the body
    const updateFields = [];
    Object.entries(EDITABLE_METADATA).forEach(([key, type]) => {
      if (!(key in updateData)) return;
      const value = (key === 'tags' || key === 'relatedDocuments')
        ? JSON.stringify(updateData[key] ?? [])
        : updateData[key];
      request.input(key, type, value);
      updateFields.push(`${key} = @${key}`);
    });

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    request.input('updatedBy', sql.NVarChar(100), getCurrentUser(req).slice(0, 100));
    updateFields.push('updatedBy = @updatedBy', 'updatedAt = GETDATE()');

    const result = await request.query(`
      UPDATE dbo.MiscDocuments 
      SET ${updateFields.join(', ')}
      OUTPUT inserted.*
      WHERE documentID = @documentID AND ${EDITABLE_SQL} AND ${ACTIVE_SQL}
    `);

    if (result.recordset.length === 0) {
      // Submitted or deleted between the lock check and this update
      return lockedResponse(res, RECORD_TYPES.miscDocument);
    }

    res.json(publicDocument(parseJsonColumns(result.recordset[0])));
  } catch (error) {
    console.error('Error updating document:', error);
    res.status(500).json({
      message: 'Error updating document',
      error: error.message
    });
  }
});

/**
 * DELETE /api/misc-documents/:documentID
 * Soft delete with { reason }: the row is marked inactive and the stored file
 * (blob or disk) is kept. Drafts: any signed-in user who can see the client;
 * submitted documents: IT Admin / Level 1 only.
 */
router.delete('/misc-documents/:documentID', (req, res) =>
  softDeleteRecord({ req, res, recordType: 'miscDocument', id: req.params.documentID, getPool })
);

module.exports = router;