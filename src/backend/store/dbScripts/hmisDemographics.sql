/* ============================================================================
   hmisDemographics.sql - HUD HMIS intake fields on dbo.Clients (FI-010)
   ----------------------------------------------------------------------------
   Aligns intake with the HUD FY 2026 HMIS Data Standards (effective Oct 1, 2025):

     clientHmisID                 LA HMIS client ID, so staff can match records
     clientRaceEthnicity          3.04 Race and Ethnicity, multi-select, values
                                  joined with '|' (e.g. 'Asian or Asian American|White')
     clientRaceEthnicityDetail    3.04 "Additional Race and Ethnicity Detail" (optional text)
     clientPriorLivingSituation   3.917 Type of residence just before project start
     clientPriorLivingLOS         3.917 Length of stay in that situation
     clientDisablingCondition     3.08 Disabling Condition
     clientRaceEthnicityMigratedAt  set on rows whose clientRaceEthnicity was
                                  filled from the old clientRace / clientEthnicity

   The old clientRace and clientEthnicity columns are NOT changed or dropped:
   they keep exactly what was entered. Step 2 copies them into
   clientRaceEthnicity using the mapping below, only for rows that don't have a
   clientRaceEthnicity yet.

   Run ONCE before deploying the backend that reads these columns
   (routes/clients.js, routes/admin/analytics.cjs). Idempotent: safe to re-run.
   Re-run it once more after the new frontend is live, to pick up any client
   saved with the old race/ethnicity dropdowns in between.

   Picklists: utils/hmisDataStandards.js. Confirm them with the LAHSA HMIS lead.
============================================================================ */
SET NOCOUNT ON;

-- 1. Columns -----------------------------------------------------------------
IF COL_LENGTH('dbo.Clients', 'clientHmisID') IS NULL
    ALTER TABLE dbo.Clients ADD clientHmisID NVARCHAR(50) NULL;

IF COL_LENGTH('dbo.Clients', 'clientRaceEthnicity') IS NULL
    ALTER TABLE dbo.Clients ADD clientRaceEthnicity NVARCHAR(400) NULL;

IF COL_LENGTH('dbo.Clients', 'clientRaceEthnicityDetail') IS NULL
    ALTER TABLE dbo.Clients ADD clientRaceEthnicityDetail NVARCHAR(200) NULL;

IF COL_LENGTH('dbo.Clients', 'clientPriorLivingSituation') IS NULL
    ALTER TABLE dbo.Clients ADD clientPriorLivingSituation NVARCHAR(200) NULL;

IF COL_LENGTH('dbo.Clients', 'clientPriorLivingLOS') IS NULL
    ALTER TABLE dbo.Clients ADD clientPriorLivingLOS NVARCHAR(100) NULL;

IF COL_LENGTH('dbo.Clients', 'clientDisablingCondition') IS NULL
    ALTER TABLE dbo.Clients ADD clientDisablingCondition NVARCHAR(50) NULL;

IF COL_LENGTH('dbo.Clients', 'clientRaceEthnicityMigratedAt') IS NULL
    ALTER TABLE dbo.Clients ADD clientRaceEthnicityMigratedAt DATETIME2 NULL;
GO

-- 2. Map old race + ethnicity to 3.04 Race and Ethnicity ----------------------
--
--   Old Race (single select)                    -> 3.04 value
--   White                                       -> White
--   Black or African-American                   -> Black, African American, or African
--   Asian                                       -> Asian or Asian American
--   American Indian or Alaskan Native           -> American Indian, Alaska Native, or Indigenous
--   Native Hawaiian or other Pacific Islander   -> Native Hawaiian or Pacific Islander
--   Client doesn't know                         -> Client doesn't know
--   Client refused                              -> Client prefers not to answer
--   Data not collected                          -> Data not collected
--
--   Old Ethnicity                               -> 3.04 value
--   Hispanic/Latino                             -> adds Hispanic/Latina/o
--   Non-Hispanic/Non-Latino                     -> adds nothing
--   Client doesn't know / Client refused        -> used only if race gives nothing
--
--   HUD: a "Client doesn't know / prefers not to answer / Data not collected"
--   response is never combined with a race or ethnicity, so it is used only
--   when neither old column holds an actual race or ethnicity.
--   Rows with a value not in this mapping are left alone and listed at the end;
--   add it to the mapping and re-run.
--   Apostrophes are compared after turning the curly one (’) into a straight one.

;WITH src AS (
    SELECT c.clientID,
           c.clientRaceEthnicity,
           c.clientRaceEthnicityMigratedAt,
           LOWER(LTRIM(RTRIM(REPLACE(ISNULL(c.clientRace, N''),      NCHAR(8217), N'''')))) AS r,
           LOWER(LTRIM(RTRIM(REPLACE(ISNULL(c.clientEthnicity, N''), NCHAR(8217), N'''')))) AS e
    FROM dbo.Clients c
    WHERE c.clientRaceEthnicity IS NULL
      AND c.clientRaceEthnicityMigratedAt IS NULL
),
mapped AS (
    SELECT s.*,
           CASE s.r
               WHEN N'white'                                     THEN N'White'
               WHEN N'black or african-american'                 THEN N'Black, African American, or African'
               WHEN N'black or african american'                 THEN N'Black, African American, or African'
               WHEN N'asian'                                     THEN N'Asian or Asian American'
               WHEN N'american indian or alaskan native'         THEN N'American Indian, Alaska Native, or Indigenous'
               WHEN N'american indian or alaska native'          THEN N'American Indian, Alaska Native, or Indigenous'
               WHEN N'native hawaiian or other pacific islander' THEN N'Native Hawaiian or Pacific Islander'
               WHEN N'native hawaiian or pacific islander'       THEN N'Native Hawaiian or Pacific Islander'
           END AS raceNew,
           CASE s.r
               WHEN N'client doesn''t know'          THEN N'Client doesn''t know'
               WHEN N'client refused'                THEN N'Client prefers not to answer'
               WHEN N'client prefers not to answer'  THEN N'Client prefers not to answer'
               WHEN N'data not collected'            THEN N'Data not collected'
           END AS raceMissing,
           CASE s.e
               WHEN N'hispanic/latino'          THEN 1
               WHEN N'hispanic or latino'       THEN 1
               WHEN N'hispanic/latina/e/o'      THEN 1
               WHEN N'hispanic/latina/o'        THEN 1
               WHEN N'non-hispanic/non-latino'  THEN 0
               WHEN N'not hispanic or latino'   THEN 0
               WHEN N'non-hispanic/latino'      THEN 0
           END AS hisp,
           CASE s.e
               WHEN N'client doesn''t know'          THEN N'Client doesn''t know'
               WHEN N'client refused'                THEN N'Client prefers not to answer'
               WHEN N'client prefers not to answer'  THEN N'Client prefers not to answer'
               WHEN N'data not collected'            THEN N'Data not collected'
           END AS ethMissing
    FROM src s
),
result AS (
    SELECT m.*,
           CASE WHEN (m.r <> N'' AND m.raceNew IS NULL AND m.raceMissing IS NULL)
                  OR (m.e <> N'' AND m.hisp IS NULL AND m.ethMissing IS NULL)
                THEN 1 ELSE 0 END AS unmapped,
           CASE
               -- HUD list order: American Indian.., Asian.., Black.., Hispanic.., Middle Eastern.., Native Hawaiian.., White
               WHEN m.raceNew IS NOT NULL AND m.hisp = 1 AND m.raceNew < N'Hispanic'
                   THEN m.raceNew + N'|Hispanic/Latina/o'
               WHEN m.raceNew IS NOT NULL AND m.hisp = 1
                   THEN N'Hispanic/Latina/o|' + m.raceNew
               WHEN m.raceNew IS NOT NULL      THEN m.raceNew
               WHEN m.hisp = 1                 THEN N'Hispanic/Latina/o'
               WHEN m.raceMissing IS NOT NULL  THEN m.raceMissing
               WHEN m.ethMissing IS NOT NULL   THEN m.ethMissing
           END AS newValue
    FROM mapped m
)
UPDATE c
SET c.clientRaceEthnicity           = r.newValue,
    c.clientRaceEthnicityMigratedAt = SYSUTCDATETIME()
FROM dbo.Clients c
JOIN result r ON r.clientID = c.clientID
WHERE r.unmapped = 0
  AND (r.r <> N'' OR r.e <> N'');

PRINT CONCAT('Race and Ethnicity filled from the old columns for ', @@ROWCOUNT, ' client row(s)');
GO

-- 3. Check: old values that were not mapped (counts only, no client IDs) -----
SELECT clientRace, clientEthnicity, COUNT(*) AS clients
FROM dbo.Clients
WHERE clientRaceEthnicity IS NULL
  AND clientRaceEthnicityMigratedAt IS NULL
  AND (NULLIF(LTRIM(RTRIM(clientRace)), N'') IS NOT NULL
       OR NULLIF(LTRIM(RTRIM(clientEthnicity)), N'') IS NOT NULL)
GROUP BY clientRace, clientEthnicity
ORDER BY clients DESC;
GO
