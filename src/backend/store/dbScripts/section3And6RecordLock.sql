-- ========================================
-- Sections 3 and 6: submit-and-lock and soft delete (FI-007)
--
--   dbo.IDTCaseManager       IDT case manager notes      lock + soft delete
--   dbo.ReassessmentData     re-assessments              lock + soft delete
--   dbo.BioSocialAssessment  Bio-Social assessment       lock (no delete route)
--   dbo.MiscDocuments        miscellaneous documents     lock + soft delete
--
-- Run ONCE by hand before deploying the backend that includes
-- utils/recordLifecycle.js. Idempotent: every change is guarded, and existing
-- rows are only classified in the run that adds submissionStatus, so a re-run
-- never re-locks a record that was unlocked since.
--
-- Columns added (same names as Section 4 care plans / mental health removes):
--   submissionStatus  'draft' | 'submitted'; submitted records are locked
--   submittedBy / submittedAt
--   unlockedBy / unlockedAt / unlockReason      (last IT Admin / Level 1 unlock)
--   active, deletedBy / deletedAt / deleteReason (soft delete; not on Bio-Social)
--   MiscDocuments.blobName  the blob a Section 6 misc document lives in
-- Also drops the UNIQUE constraint on IDTCaseManager.clientID so each IDT
-- meeting gets its own note (see below).
--
-- How existing rows are classified:
--   IDT case manager notes, re-assessments, misc documents: rows not changed
--     in the last 30 days are 'submitted' (finished work; submitter = the last
--     person to save them). Rows changed in the last 30 days stay 'draft' so
--     staff in the middle of one are not blocked; they Submit when done.
--   Re-assessments already marked Complete are 'submitted' whatever their age
--     (Complete now means submitted, as for Bio-Social).
--   Bio-Social: rows marked Complete (the old /complete action) are
--     'submitted' with the completer as submitter; every other row is 'draft'.
--     There is one Bio-Social per client that staff keep filling in, so age
--     alone does not mean it is finished.
--   Every existing row is active (not deleted).
--
-- Unlocks copy the submitted version to dbo.Section4RecordVersions (created by
-- Section4Lock.sql, which must already have been run) and write dbo.AuditLog.
-- ========================================

-- ---------- Plain columns (no classification needed) ----------
DECLARE @tables TABLE (name SYSNAME, softDelete BIT);
INSERT INTO @tables (name, softDelete) VALUES
    ('IDTCaseManager', 1),
    ('ReassessmentData', 1),
    ('BioSocialAssessment', 0),
    ('MiscDocuments', 1);

DECLARE @t SYSNAME, @soft BIT, @full NVARCHAR(300), @sql NVARCHAR(MAX);
DECLARE table_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT name, softDelete FROM @tables;
OPEN table_cursor;
FETCH NEXT FROM table_cursor INTO @t, @soft;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @full = N'dbo.' + QUOTENAME(@t);

    IF COL_LENGTH(@full, 'submittedBy') IS NULL
    BEGIN
        SET @sql = N'ALTER TABLE ' + @full + N' ADD submittedBy NVARCHAR(255) NULL;';
        EXEC sp_executesql @sql;
    END
    IF COL_LENGTH(@full, 'submittedAt') IS NULL
    BEGIN
        SET @sql = N'ALTER TABLE ' + @full + N' ADD submittedAt DATETIME2 NULL;';
        EXEC sp_executesql @sql;
    END
    IF COL_LENGTH(@full, 'unlockedBy') IS NULL
    BEGIN
        SET @sql = N'ALTER TABLE ' + @full + N' ADD unlockedBy NVARCHAR(255) NULL;';
        EXEC sp_executesql @sql;
    END
    IF COL_LENGTH(@full, 'unlockedAt') IS NULL
    BEGIN
        SET @sql = N'ALTER TABLE ' + @full + N' ADD unlockedAt DATETIME2 NULL;';
        EXEC sp_executesql @sql;
    END
    IF COL_LENGTH(@full, 'unlockReason') IS NULL
    BEGIN
        SET @sql = N'ALTER TABLE ' + @full + N' ADD unlockReason NVARCHAR(500) NULL;';
        EXEC sp_executesql @sql;
    END

    IF @soft = 1
    BEGIN
        -- Existing rows are active
        IF COL_LENGTH(@full, 'active') IS NULL
        BEGIN
            SET @sql = N'ALTER TABLE ' + @full + N' ADD active BIT NOT NULL CONSTRAINT '
                     + QUOTENAME(N'DF_' + @t + N'_active') + N' DEFAULT 1;';
            EXEC sp_executesql @sql;
        END
        IF COL_LENGTH(@full, 'deletedBy') IS NULL
        BEGIN
            SET @sql = N'ALTER TABLE ' + @full + N' ADD deletedBy NVARCHAR(255) NULL;';
            EXEC sp_executesql @sql;
        END
        IF COL_LENGTH(@full, 'deletedAt') IS NULL
        BEGIN
            SET @sql = N'ALTER TABLE ' + @full + N' ADD deletedAt DATETIME2 NULL;';
            EXEC sp_executesql @sql;
        END
        IF COL_LENGTH(@full, 'deleteReason') IS NULL
        BEGIN
            SET @sql = N'ALTER TABLE ' + @full + N' ADD deleteReason NVARCHAR(500) NULL;';
            EXEC sp_executesql @sql;
        END
    END

    FETCH NEXT FROM table_cursor INTO @t, @soft;
END
CLOSE table_cursor;
DEALLOCATE table_cursor;
GO

-- Misc documents uploaded on the Section 6 screen live in blob storage; the
-- metadata row points at the blob
IF COL_LENGTH('dbo.MiscDocuments', 'blobName') IS NULL
    ALTER TABLE dbo.MiscDocuments ADD blobName NVARCHAR(1024) NULL;
GO

-- ---------- IDT case manager: one note per IDT meeting ----------
-- dbo.IDTCaseManager was created with clientID UNIQUE (one note per client,
-- kept current by editing). Once a submitted note locks, staff must be able to
-- add the next meeting's note, so drop that UNIQUE constraint (or unique
-- index) on clientID. Existing rows are kept as they are; the newest active
-- note is the client's current one (GET .../summary, client export, the
-- documentation report all read the newest). IX_IDTCaseManager_ClientID (non-
-- unique, from idtNoteCM.sql) still serves lookups; it is created below if
-- missing.
DECLARE @uq SYSNAME, @dropSql NVARCHAR(400);
DECLARE uq_cursor CURSOR LOCAL FAST_FORWARD FOR
    SELECT kc.name
    FROM sys.key_constraints kc
    JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
    JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
    WHERE kc.parent_object_id = OBJECT_ID('dbo.IDTCaseManager') AND kc.type = 'UQ'
    GROUP BY kc.name
    HAVING COUNT(*) = 1 AND MAX(c.name) = 'clientID';
OPEN uq_cursor;
FETCH NEXT FROM uq_cursor INTO @uq;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @dropSql = N'ALTER TABLE dbo.IDTCaseManager DROP CONSTRAINT ' + QUOTENAME(@uq) + N';';
    EXEC sp_executesql @dropSql;
    FETCH NEXT FROM uq_cursor INTO @uq;
END
CLOSE uq_cursor;
DEALLOCATE uq_cursor;

-- A unique index on clientID alone (if one was made instead of a constraint)
DECLARE @ux SYSNAME;
DECLARE ux_cursor CURSOR LOCAL FAST_FORWARD FOR
    SELECT i.name
    FROM sys.indexes i
    JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
    JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
    WHERE i.object_id = OBJECT_ID('dbo.IDTCaseManager') AND i.is_unique = 1
      AND i.is_primary_key = 0 AND i.is_unique_constraint = 0
    GROUP BY i.name
    HAVING COUNT(*) = 1 AND MAX(c.name) = 'clientID';
OPEN ux_cursor;
FETCH NEXT FROM ux_cursor INTO @ux;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @dropSql = N'DROP INDEX ' + QUOTENAME(@ux) + N' ON dbo.IDTCaseManager;';
    EXEC sp_executesql @dropSql;
    FETCH NEXT FROM ux_cursor INTO @ux;
END
CLOSE ux_cursor;
DEALLOCATE ux_cursor;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_IDTCaseManager_ClientID'
               AND object_id = OBJECT_ID('dbo.IDTCaseManager'))
    CREATE NONCLUSTERED INDEX IX_IDTCaseManager_ClientID ON dbo.IDTCaseManager (clientID);
GO

-- ---------- submissionStatus + one-time classification ----------
-- New rows default to 'draft' (the routes always set it explicitly). The
-- classification runs only in the batch that adds the column.

IF COL_LENGTH('dbo.IDTCaseManager', 'submissionStatus') IS NULL
BEGIN
    ALTER TABLE dbo.IDTCaseManager
        ADD submissionStatus NVARCHAR(20) NOT NULL
            CONSTRAINT DF_IDTCaseManager_submissionStatus DEFAULT 'draft';
    EXEC sp_executesql N'
        UPDATE dbo.IDTCaseManager
        SET submissionStatus = ''submitted'',
            submittedBy = COALESCE(updatedBy, createdBy),
            submittedAt = COALESCE(updatedAt, createdAt)
        WHERE COALESCE(updatedAt, createdAt) < DATEADD(day, -30, GETDATE());';
END
GO

IF COL_LENGTH('dbo.ReassessmentData', 'submissionStatus') IS NULL
BEGIN
    ALTER TABLE dbo.ReassessmentData
        ADD submissionStatus NVARCHAR(20) NOT NULL
            CONSTRAINT DF_ReassessmentData_submissionStatus DEFAULT 'draft';
    EXEC sp_executesql N'
        UPDATE dbo.ReassessmentData
        SET submissionStatus = ''submitted'',
            submittedBy = COALESCE(updatedBy, createdBy),
            submittedAt = COALESCE(updatedAt, createdAt)
        WHERE completionStatus = ''Complete''
           OR COALESCE(updatedAt, createdAt) < DATEADD(day, -30, GETDATE());';
END
GO

IF COL_LENGTH('dbo.BioSocialAssessment', 'submissionStatus') IS NULL
BEGIN
    ALTER TABLE dbo.BioSocialAssessment
        ADD submissionStatus NVARCHAR(20) NOT NULL
            CONSTRAINT DF_BioSocialAssessment_submissionStatus DEFAULT 'draft';
    EXEC sp_executesql N'
        UPDATE dbo.BioSocialAssessment
        SET submissionStatus = ''submitted'',
            submittedBy = COALESCE(completedBy, updatedBy, createdBy),
            submittedAt = COALESCE(completedAt, updatedAt, createdAt)
        WHERE completionStatus = ''Complete'';';
END
GO

IF COL_LENGTH('dbo.MiscDocuments', 'submissionStatus') IS NULL
BEGIN
    ALTER TABLE dbo.MiscDocuments
        ADD submissionStatus NVARCHAR(20) NOT NULL
            CONSTRAINT DF_MiscDocuments_submissionStatus DEFAULT 'draft';
    EXEC sp_executesql N'
        UPDATE dbo.MiscDocuments
        SET submissionStatus = ''submitted'',
            submittedBy = COALESCE(updatedBy, uploadedBy, createdBy),
            submittedAt = COALESCE(updatedAt, createdAt)
        WHERE COALESCE(updatedAt, createdAt) < DATEADD(day, -30, GETDATE());';
END
GO

-- ---------- Allowed values ----------
IF OBJECT_ID('dbo.CK_IDTCaseManager_submissionStatus', 'C') IS NULL
    ALTER TABLE dbo.IDTCaseManager ADD CONSTRAINT CK_IDTCaseManager_submissionStatus
        CHECK (submissionStatus IN ('draft', 'submitted'));
IF OBJECT_ID('dbo.CK_ReassessmentData_submissionStatus', 'C') IS NULL
    ALTER TABLE dbo.ReassessmentData ADD CONSTRAINT CK_ReassessmentData_submissionStatus
        CHECK (submissionStatus IN ('draft', 'submitted'));
IF OBJECT_ID('dbo.CK_BioSocialAssessment_submissionStatus', 'C') IS NULL
    ALTER TABLE dbo.BioSocialAssessment ADD CONSTRAINT CK_BioSocialAssessment_submissionStatus
        CHECK (submissionStatus IN ('draft', 'submitted'));
IF OBJECT_ID('dbo.CK_MiscDocuments_submissionStatus', 'C') IS NULL
    ALTER TABLE dbo.MiscDocuments ADD CONSTRAINT CK_MiscDocuments_submissionStatus
        CHECK (submissionStatus IN ('draft', 'submitted'));
GO

-- Misc documents are looked up by client and blob
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MiscDocuments_clientID_blobName'
               AND object_id = OBJECT_ID('dbo.MiscDocuments'))
    CREATE INDEX IX_MiscDocuments_clientID_blobName
        ON dbo.MiscDocuments (clientID) INCLUDE (blobName, submissionStatus, active);
GO

-- Unlocks and deletes write the user's display name and the client to
-- dbo.AuditLog. Same columns as Section4Lock.sql; repeated in case this script
-- runs first on a fresh database.
IF COL_LENGTH('dbo.AuditLog', 'userName') IS NULL
    ALTER TABLE dbo.AuditLog ADD userName NVARCHAR(255) NULL;
IF COL_LENGTH('dbo.AuditLog', 'clientID') IS NULL
    ALTER TABLE dbo.AuditLog ADD clientID NVARCHAR(50) NULL;
GO
