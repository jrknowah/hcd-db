-- AccessAudit.sql (Azure SQL / T-SQL)
--
-- Run ONCE before deploying the backend that includes
-- middleware/accessAudit.js (FI-006: who viewed or changed which client's
-- chart). Safe to re-run: every change is guarded.
--
-- The middleware writes one dbo.AuditLog row per client-data request
-- (user, action, resource, record ID, client ID, IP, time; never field
-- values). It works before this script is run, but without the IP address.
-- This script:
--   1. adds the columns it writes (userName and clientID may already exist
--      from Section4Lock.sql / Section5RecordLock.sql);
--   2. indexes the table for Admin > Audit's "by client" filter and its
--      default newest-first list;
--   3. fills clientID on older rows that recorded the client only in
--      newValues (signed-form unlocks, Mental Health removals) or in recordID
--      (chart exports, tableName 'Clients'). Only NULL clientIDs are filled;
--      no other value is changed.
--
-- Table growth: expect roughly one row per chart page section a user opens
-- (repeat views within a minute are merged). No purge job exists; agree a
-- retention period with compliance before deleting anything (6 years is
-- common, by analogy with 45 CFR 164.316(b)(2)).

-- ---------- 1. Columns ----------
IF COL_LENGTH('dbo.AuditLog', 'userName') IS NULL
    ALTER TABLE dbo.AuditLog ADD userName NVARCHAR(255) NULL;

IF COL_LENGTH('dbo.AuditLog', 'clientID') IS NULL
    ALTER TABLE dbo.AuditLog ADD clientID NVARCHAR(50) NULL;

IF COL_LENGTH('dbo.AuditLog', 'IPAddress') IS NULL
    ALTER TABLE dbo.AuditLog ADD IPAddress NVARCHAR(64) NULL;

-- 0 when the request was refused or failed (e.g. a client at another site).
-- NULL on rows written by other code paths, which record completed actions.
IF COL_LENGTH('dbo.AuditLog', 'success') IS NULL
    ALTER TABLE dbo.AuditLog ADD success BIT NULL;
GO

-- ---------- 2. Indexes ----------
-- "Who opened this client's chart?" (Admin > Audit, Client ID filter)
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_AuditLog_clientID_timestamp' AND object_id = OBJECT_ID('dbo.AuditLog'))
    CREATE NONCLUSTERED INDEX IX_AuditLog_clientID_timestamp
        ON dbo.AuditLog (clientID, [timestamp] DESC);

-- Newest-first list, date-range filters and the 24h / 7d / 30d counters
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_AuditLog_timestamp' AND object_id = OBJECT_ID('dbo.AuditLog'))
    CREATE NONCLUSTERED INDEX IX_AuditLog_timestamp
        ON dbo.AuditLog ([timestamp] DESC);
GO

-- ---------- 3. Client ID on older rows ----------
-- Rows whose newValues JSON names the client
UPDATE dbo.AuditLog
   SET clientID = LEFT(j.clientID, 50)
  FROM dbo.AuditLog
 CROSS APPLY (SELECT CASE WHEN ISJSON(newValues) = 1
                          THEN JSON_VALUE(newValues, '$.clientID') END AS clientID) AS j
 WHERE dbo.AuditLog.clientID IS NULL
   AND j.clientID IS NOT NULL;

-- Chart exports (routes/clientExport.js) record the client as the record
UPDATE dbo.AuditLog
   SET clientID = LEFT(recordID, 50)
 WHERE clientID IS NULL
   AND tableName = 'Clients'
   AND recordID IS NOT NULL;
GO

PRINT 'AccessAudit.sql: dbo.AuditLog ready for per-request access auditing.';
