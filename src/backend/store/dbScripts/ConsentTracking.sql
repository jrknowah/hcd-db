-- ConsentTracking.sql (Azure SQL / T-SQL)
--
-- Run ONCE before deploying the backend that includes consent expiration /
-- revocation tracking (FI-005) and consent template versions (FI-009):
--   GET  /api/authorization/:clientID/consents
--   POST /api/authorization/:clientID/form/:formType/revoke
-- Run AuthSigUnlock.sql first (it creates AuthorizationFormVersions).
-- Safe to re-run: every change is guarded. Nothing is dropped or rewritten;
-- existing rows keep NULL in the new columns and the backend works their
-- dates out from the signed form data.

-- When a signed consent takes effect and expires (set when the client signs;
-- NULL expiration = the consent states no term and does not expire)
IF COL_LENGTH('dbo.AuthorizationForms', 'consentEffectiveDate') IS NULL
    ALTER TABLE dbo.AuthorizationForms ADD consentEffectiveDate DATE NULL;
IF COL_LENGTH('dbo.AuthorizationForms', 'consentExpirationDate') IS NULL
    ALTER TABLE dbo.AuthorizationForms ADD consentExpirationDate DATE NULL;

-- Which wording the client signed (config/formTemplates.js); NULL for rows
-- signed before versions were recorded
IF COL_LENGTH('dbo.AuthorizationForms', 'templateVersion') IS NULL
    ALTER TABLE dbo.AuthorizationForms ADD templateVersion NVARCHAR(20) NULL;
GO

-- Keep the version with the signed copy archived on unlock
IF OBJECT_ID('dbo.AuthorizationFormVersions', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.AuthorizationFormVersions', 'templateVersion') IS NULL
    ALTER TABLE dbo.AuthorizationFormVersions ADD templateVersion NVARCHAR(20) NULL;
GO

-- Append-only record of consent revocations. Rows are never updated or
-- deleted. A revocation applies to one signing of one form: signedAt is the
-- form's completedAt at the time it was revoked.
IF OBJECT_ID('dbo.ConsentRevocations', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ConsentRevocations (
        revocationID  INT IDENTITY(1,1) PRIMARY KEY,
        formID        INT            NOT NULL,
        clientID      NVARCHAR(50)   NOT NULL,
        formType      NVARCHAR(50)   NOT NULL,
        signedAt      DATETIME2      NOT NULL,
        revokedDate   DATE           NOT NULL,
        method        NVARCHAR(20)   NOT NULL,
        reason        NVARCHAR(500)  NULL,
        recordedBy    NVARCHAR(100)  NOT NULL,
        recordedByName NVARCHAR(255) NULL,
        recordedAt    DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CHK_ConsentRevocations_Method CHECK (method IN ('written', 'verbal'))
    );

    -- One revocation per signing
    CREATE UNIQUE INDEX UX_ConsentRevocations_Form_Signing
        ON dbo.ConsentRevocations (formID, signedAt);

    CREATE INDEX IX_ConsentRevocations_Client
        ON dbo.ConsentRevocations (clientID, formType);
END
GO
