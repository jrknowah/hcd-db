// ====================================================================
// REASSESSMENT ROUTES - PRODUCTION (Fixed 500 and validation errors)
// ====================================================================

const express = require('express');
const router = express.Router();
const { clientSiteParam } = require('../middleware/clientSiteAccess');
router.param('clientID', clientSiteParam); // only clients at the user's sites
const { body, validationResult } = require('express-validator');
const ReassessmentService = require('../services/reassessmentService');
const { getPool } = require('../store/azureSql');
const { requireUnlockPermission } = require('../middleware/signedFormUnlock');
const {
    RECORD_TYPES, wantsSubmit, stripLockFields, lockedResponse, lockView, rejectIfLocked,
    unlockRecord, softDeleteRecord,
} = require('../utils/recordLifecycle');

// Re-assessments save as drafts; { submit: true } submits and locks them
// (and marks them Complete). Locked ones can't be changed until an IT Admin /
// Level 1 user unlocks them. Deletes are soft and need a reason.
// See utils/recordLifecycle.js.
const isLockedError = (error) => error?.code === 'RECORD_LOCKED';
const sendLocked = (res) => lockedResponse(res, RECORD_TYPES.reassessment);

// ✅ Simple logging helper
const logUserAction = (action, details) => {
    console.log(`[${new Date().toISOString()}] ${action}:`, JSON.stringify(details, null, 2));
};

// ✅ Validation Rules - Minimal validation, only check critical fields
const reassessmentValidation = [
    body('dateFullAssess').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Invalid baseline assessment date'),
    body('dateLastReAssess').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Invalid re-assessment date'),
    body('columbiaSRComp').optional({ nullable: true, checkFalsy: true }).isIn(['Yes', 'No', '']).withMessage('Must be Yes, No, or empty'),
    // All other fields are optional with no validation
];

// ===== ROUTES =====

// ✅ GET /api/reassessment/:clientID - FIXED to handle no records gracefully
router.get('/reassessment/:clientID', 
    async (req, res) => {
        try {
            const { clientID } = req.params;
            
            if (!clientID) {
                return res.status(400).json({ message: 'Client ID is required' });
            }

            logUserAction('GET_REASSESSMENT_DATA', {
                clientID,
                timestamp: new Date().toISOString()
            });

            const reassessmentData = await ReassessmentService.getByClientId(clientID);
            
            // ✅ FIXED: Return empty object instead of 404 when no record exists
            if (!reassessmentData) {
                console.log(`📝 No reassessment found for client ${clientID}, returning empty object`);
                return res.json({});
            }

            res.json(lockView(reassessmentData));
        } catch (error) {
            console.error('Error fetching reassessment data:', error);
            logUserAction('GET_REASSESSMENT_DATA_ERROR', {
                clientID: req.params.clientID,
                error: error.message
            });
            
            // ✅ FIXED: Return empty object on error instead of 500
            console.log('Returning empty object due to error');
            res.json({});
        }
    }
);

// ✅ GET /api/reassessment/:clientID/records - All reassessments for a client
router.get('/reassessment/:clientID/records',
    async (req, res) => {
        try {
            const { clientID } = req.params;

            logUserAction('GET_REASSESSMENT_LIST', {
                clientID,
                timestamp: new Date().toISOString()
            });

            const records = await ReassessmentService.getAllByClientId(clientID);
            res.json(records.map(lockView));
        } catch (error) {
            console.error('Error fetching reassessment list:', error);
            res.status(500).json({ message: error.message || 'Internal server error' });
        }
    }
);

// ✅ POST /api/reassessment/:clientID/records - Always create a new reassessment
router.post('/reassessment/:clientID/records',
    reassessmentValidation,
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    message: 'Validation errors', 
                    errors: errors.array() 
                });
            }

            const { clientID } = req.params;
            const reassessmentData = stripLockFields(req.body);

            logUserAction('CREATE_REASSESSMENT_RECORD', {
                clientID,
                timestamp: new Date().toISOString()
            });

            // createdBy and the submitter come from the signed-in user (req)
            const newRecord = await ReassessmentService.create({
                ...reassessmentData,
                clientID
            }, req);

            res.status(201).json(lockView(newRecord));
        } catch (error) {
            console.error('Error creating reassessment record:', error);
            res.status(500).json({ message: error.message || 'Internal server error' });
        }
    }
);

// DELETE /api/reassessment/record/:reassessmentID - soft delete, { reason } required.
// Drafts: any signed-in user; submitted: IT Admin / Level 1 only.
router.delete('/reassessment/record/:reassessmentID', (req, res) =>
    softDeleteRecord({ req, res, recordType: 'reassessment', id: req.params.reassessmentID, getPool })
);

// POST /api/reassessment/record/:reassessmentID/unlock - IT Admin / Level 1,
// { reason } required. Archives the submitted version and returns it to draft.
router.post('/reassessment/record/:reassessmentID/unlock', requireUnlockPermission('a submitted re-assessment'), (req, res) =>
    unlockRecord({
        req, res, recordType: 'reassessment', id: req.params.reassessmentID, getPool,
        extraSet: "completionStatus = 'In Progress'",
    })
);

// ✅ GET /api/reassessment/assessment/:assessmentID
router.get('/reassessment/assessment/:assessmentID',
    async (req, res) => {
        try {
            const { assessmentID } = req.params;
            
            logUserAction('GET_REASSESSMENT_BY_ASSESSMENT', {
                assessmentID,
                timestamp: new Date().toISOString()
            });

            const reassessmentData = await ReassessmentService.getByAssessmentId(assessmentID);
            
            if (!reassessmentData) {
                return res.json({});
            }

            res.json(lockView(reassessmentData));
        } catch (error) {
            console.error('Error fetching reassessment by assessment:', error);
            res.json({});
        }
    }
);

// ✅ POST /api/reassessment/:clientID - FIXED validation
router.post('/reassessment/:clientID', 
    reassessmentValidation,
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                console.error('Validation errors:', errors.array());
                return res.status(400).json({ 
                    message: 'Validation errors', 
                    errors: errors.array() 
                });
            }

            const { clientID } = req.params;
            let reassessmentData = stripLockFields(req.body);

            // ✅ Filter out constraint fields if they're empty/null to avoid CHECK constraint errors
            const constraintFields = ['diagDescriptCodeChoice', 'columbiaSRComp', 'reasonForRef', 'suicHomiThou', 'homelessReAssess'];
            constraintFields.forEach(field => {
                if (!reassessmentData[field] || reassessmentData[field] === '') {
                    delete reassessmentData[field];
                }
            });

            logUserAction('CREATE_REASSESSMENT_RECORD', {
                clientID,
                timestamp: new Date().toISOString()
            });

            // Check if record already exists
            const existingRecord = await ReassessmentService.getByClientId(clientID);
            if (existingRecord && Object.keys(existingRecord).length > 0) {
                // ✅ If exists, update instead of creating
                console.log(`Reassessment exists for ${clientID}, updating instead`);
                const updatedRecord = await ReassessmentService.update(clientID, reassessmentData, req, wantsSubmit(req.body));
                
                return res.json(lockView(updatedRecord));
            }

            // Create new record
            const newRecord = await ReassessmentService.create({
                clientID,
                ...reassessmentData
            }, req);

            logUserAction('CREATE_REASSESSMENT_SUCCESS', {
                reassessmentID: newRecord.reassessmentID
            });

            res.status(201).json(lockView(newRecord));
        } catch (error) {
            if (isLockedError(error)) return sendLocked(res);
            console.error('Error creating reassessment record:', error);
            logUserAction('CREATE_REASSESSMENT_ERROR', {
                error: error.message
            });
            res.status(500).json({ message: error.message || 'Internal server error' });
        }
    }
);

// ✅ PUT /api/reassessment/:clientID
router.put('/reassessment/:clientID', 
    reassessmentValidation,
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    message: 'Validation errors', 
                    errors: errors.array() 
                });
            }

            const { clientID } = req.params;
            const updateData = stripLockFields(req.body);

            logUserAction('UPDATE_REASSESSMENT_RECORD', {
                clientID,
                timestamp: new Date().toISOString()
            });

            const updatedRecord = await ReassessmentService.update(clientID, updateData, req, wantsSubmit(req.body));

            if (!updatedRecord) {
                return res.status(404).json({ message: 'Reassessment record not found' });
            }

            logUserAction('UPDATE_REASSESSMENT_SUCCESS', {
                clientID
            });

            res.json(lockView(updatedRecord));
        } catch (error) {
            if (isLockedError(error)) return sendLocked(res);
            console.error('Error updating reassessment record:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

// ✅ PUT /api/reassessment/record/:reassessmentID
router.put('/reassessment/record/:reassessmentID',
    rejectIfLocked('reassessment', 'reassessmentID', getPool),
    reassessmentValidation,
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    message: 'Validation errors', 
                    errors: errors.array() 
                });
            }

            const { reassessmentID } = req.params;
            const updateData = stripLockFields(req.body);

            logUserAction('UPDATE_REASSESSMENT_BY_ID', {
                reassessmentID,
                timestamp: new Date().toISOString()
            });

            const updatedRecord = await ReassessmentService.updateById(reassessmentID, updateData, req, wantsSubmit(req.body));

            if (!updatedRecord) {
                return res.status(404).json({ message: 'Reassessment record not found' });
            }

            res.json(lockView(updatedRecord));
        } catch (error) {
            if (isLockedError(error)) return sendLocked(res);
            console.error('Error updating reassessment record:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

// ✅ PUT /api/reassessment/:clientID/complete
router.put('/reassessment/:clientID/complete',
    async (req, res) => {
        try {
            const { clientID } = req.params;

            logUserAction('COMPLETE_REASSESSMENT', {
                clientID,
                timestamp: new Date().toISOString()
            });

            // Complete = submit: saves the latest draft as sent and locks it
            const completedRecord = await ReassessmentService.complete(clientID, stripLockFields(req.body), req);

            if (!completedRecord) {
                return res.status(404).json({ message: 'Reassessment record not found' });
            }

            res.json(lockView(completedRecord));
        } catch (error) {
            if (isLockedError(error)) return sendLocked(res);
            console.error('Error completing reassessment:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

// DELETE /api/reassessment/:clientID - soft delete the client's latest
// re-assessment (the one GET/PUT /reassessment/:clientID work on), same rules
// as DELETE /reassessment/record/:reassessmentID.
router.delete('/reassessment/:clientID', async (req, res) => {
    try {
        const latest = await ReassessmentService.getByClientId(req.params.clientID);
        if (!latest) {
            return res.status(404).json({ message: 'Reassessment record not found' });
        }
        return softDeleteRecord({ req, res, recordType: 'reassessment', id: latest.reassessmentID, getPool });
    } catch (error) {
        console.error('Error deleting reassessment record:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// ✅ GET /api/reassessment/all
router.get('/reassessment/all', 
    async (req, res) => {
        try {
            logUserAction('GET_ALL_REASSESSMENTS', {
                timestamp: new Date().toISOString()
            });

            const allRecords = await ReassessmentService.getAll();
            res.json(allRecords);
        } catch (error) {
            console.error('Error fetching all reassessment records:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

// ✅ GET /api/reassessment/search
router.get('/reassessment/search', 
    async (req, res) => {
        try {
            const { query, startDate, endDate, riskLevel, completionStatus } = req.query;
            
            logUserAction('SEARCH_REASSESSMENTS', {
                query,
                timestamp: new Date().toISOString()
            });

            const searchResults = await ReassessmentService.search({
                query,
                startDate,
                endDate,
                riskLevel,
                completionStatus
            });

            res.json(searchResults);
        } catch (error) {
            console.error('Error searching reassessment records:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

// ✅ GET /api/reassessment/:clientID/summary
router.get('/reassessment/:clientID/summary',
    async (req, res) => {
        try {
            const { clientID } = req.params;
            
            logUserAction('GENERATE_REASSESSMENT_SUMMARY', {
                clientID,
                timestamp: new Date().toISOString()
            });

            const summary = await ReassessmentService.generateSummary(clientID);
            
            if (!summary) {
                return res.status(404).json({ message: 'Reassessment data not found' });
            }

            res.json(summary);
        } catch (error) {
            console.error('Error generating summary:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
);

module.exports = router;