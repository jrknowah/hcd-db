-- ========================================
-- Section 2: Faith Haven housing forms
-- (occupancyAgreement, moveInConfirmation, participantExit,
-- paymentResponsibilities)
-- Idempotent: safe to run more than once. Run before deploying the backend
-- that includes these forms.
--
-- The original AuthSig.sql limits formType to a fixed list of names. If that
-- constraint is still on the database, saving the new forms fails. Valid form
-- types are checked by the API (VALID_FORM_TYPES in routes/authSig.js), so the
-- constraint is removed. No rows are changed.
-- ========================================

IF OBJECT_ID('dbo.CHK_AuthForms_FormType', 'C') IS NOT NULL
    ALTER TABLE dbo.AuthorizationForms DROP CONSTRAINT CHK_AuthForms_FormType;
GO
