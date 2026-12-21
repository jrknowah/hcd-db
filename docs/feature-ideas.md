# Feature ideas backlog

Ideas gathered by the `feature-scout` agent (`.claude/agents/feature-scout.md`) and by the
team. Run `/scout-features [focus]` in Claude Code to add more. Ideas here are proposals,
not commitments: move one into an issue or PR when you decide to build it.

Status values: `new`, `accepted`, `in progress`, `built, not yet deployed`, `shipped`, `rejected`.

## Template

```markdown
### FI-000: <short title>
- **Status:** new
- **Problem:** <who is affected and how>
- **Proposal:** <what the feature does>
- **Evidence:** <file:line, commit, or source link>
- **Impact:** High | Medium | Low (<why>)
- **Effort:** S | M | L | XL
- **Risk / compliance:** <PHI, consent, audit, access notes>
- **Touches:** <files or areas>
```

<!-- Scout runs are appended below this line. -->

## Scout run: 2026-12-16: whole app

Ranked by impact relative to effort. Sources covered: current code, team signals (TODOs,
placeholders, unused routes), workflow friction, domain / compliance guidance, comparable
products.

### FI-001: Require sign-in and site scope on every client-data API route
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Org admins and every client are exposed: most clinical routers are mounted
  without `authMiddleware`, and the frontend's `/api/*` is rewritten to a public App Service,
  so chart reads, edits and deletes do not need a token. Site scoping (`config/siteAccess.js`)
  only filters the `/api/clients` list. Per-client routes do not check the client's site.
- **Proposal:** Mount `authMiddleware` once for all `/api` client-data routers (keeping the
  documented public health checks). Add a `requireClientAccess` middleware that resolves
  `:clientID` to `clientSite` and applies `allowedSites()`. Add role checks
  (`ROLE_PERMISSIONS`) for section-specific writes, e.g. nurses for Section 5.
- **Evidence:** `src/backend/server.cjs:201,209,217,229,578,587,596,605,616,624,634,645,658,668,796,912-990,1196`
  (no `authMiddleware`), compared with `:192,251,1000-1036` (protected); unauthenticated handlers e.g.
  `routes/clientFace.js:29,58`, `routes/files.js:398,551,619`, `routes/idtNoteCm.js:334`,
  `routes/carePlan.js:156` (GET is open, writes are protected); `staticwebapp.config.json` `/api/*` rewrite;
  `config/siteAccess.js:7-9` ("sees every site for now"); `config/groupConfig.js:15-28` (empty
  site and admin group IDs). Section access lists in `ROLE_PERMISSIONS`
  (`groupConfig.js:32-60`) are not enforced server-side.
- **Impact:** High (this blocks most of the other compliance ideas, and it stops anonymous PHI access).
- **Effort:** M (middleware and `allowedSites()` exist; the work is mounting, a client to site lookup and test updates).
- **Risk / compliance:** HIPAA Security Rule access control, 45 CFR 164.312(a). Test that
  the frontend sends tokens on every slice (some slices call `axios` without `getApiAuthHeaders`)
  before you switch it on. Fill in the empty Entra group IDs first, or set `SITE_ACCESS_STRICT` later.
- **Touches:** `src/backend/server.cjs`, `src/backend/middleware/auth.js`, new `middleware/clientAccess.js`, `config/siteAccess.js`, `src/backend/store/slices/*` (auth headers), backend tests.

### FI-002: Housing outcomes report (exits to permanent housing)
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Org admins cannot see the main interim-housing outcome, which is the share of
  exits that go to permanent housing, by site and month. The Exit Form records it, but no
  report reads it.
- **Proposal:** Add aggregate reports to the analytics registry: exits by reason, exits to
  permanent housing by site / program / month (as a rate), and permanent housing type mix. Use
  the existing small-cell suppression and CSV / XLSX / PDF export.
- **Evidence:** Report registry `src/backend/routes/admin/analytics.cjs:162-544` (census, LOS,
  encounters, consents, onboarding, but no exit destination); `dbo.exit_form`
  (`store/dbScripts/exitForm.sql:8`) with `exitReason` / `permanentHousingType`
  (`src/views/Section-1/ExitForm.jsx:13-54,70-76`). HUD System Performance Measure 7b.1
  (exits from ES/TH to permanent destinations):
  https://help.bitfocus.com/measure-7-successful-placement-from-street-outreach-and-successful-placement-in-or-retention-of-permanent-housing-new
- **Impact:** High (funders such as LAHSA and the CoC judge interim housing on this measure, and today it has to be counted by hand).
- **Effort:** S (the registry is additive: "Add new reports here, nothing else changes").
- **Risk / compliance:** Aggregate only. Keep suppression below 11. No row-level PHI.
- **Touches:** `src/backend/routes/admin/analytics.cjs`, `src/views/admin/AdminAnalytics.jsx` (category list).

### FI-003: Section 6 IDT Case Manager notes get the 90-day due notice and a report column
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Case managers get no "next IDT due" prompt, and supervisors cannot see overdue
  case-manager IDT notes. Nurses and providers have both.
- **Proposal:** Reuse `IdtDueNotice` on the Section 6 IDT CM tab and add an `IDTCaseManager`
  column (90-day rule) to the Behavioral Health documentation report.
- **Evidence:** `src/components/shared/IdtDueNotice.jsx` is used only in
  `src/views/Section-5/IDTNoteNursing.jsx` and `IDTNoteProvider.jsx` (commit 8f78e2f);
  `src/backend/routes/admin/documentation.cjs:366,379` query nursing and provider IDT tables,
  not `dbo.IDTCaseManager`; `IDT_EVERY_DAYS = 90` at `:50`.
- **Impact:** Medium (closes a gap between sibling sections and catches missed IDT meetings).
- **Effort:** S (the component and report pattern already exist).
- **Risk / compliance:** Report views are already audited (`documentation.cjs:548`).
- **Touches:** `src/views/Section-6/IDTNoteCM.jsx`, `src/backend/routes/admin/documentation.cjs`, `src/views/admin/DocumentationReport.jsx`, tests.

### FI-004: "My due items" worklist for front-line staff
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Case managers and nurses have no list of what is due for their clients. The
  only list is the admin documentation report, and the dashboard's "Recent Activity" tab is
  an empty placeholder. Staff have to open each chart to find missing intake, overdue
  reassessments, 90-day care plan reviews or short note weeks.
- **Proposal:** Replace the placeholder tab with a worklist of active clients at the user's
  sites. Show items that are missing, overdue or due within 7 days, using the same rules as
  the documentation report, with a link to the right tab. Later, add an optional
  assigned-staff field so each user can filter to their own caseload.
- **Evidence:** Placeholder at `src/views/Dashboard/DashboardClient.jsx:653-661` ("Recent client
  activities and updates will appear here"); deadline engine in
  `src/backend/routes/admin/documentation.cjs:1-60` (72-hour intake, annual reassessment, 90-day
  care plan / IDT, 2 notes per week); report limited to admins by
  `middleware/documentationAccess.js:8-10`, where the group IDs are empty, so only IT admins
  see it today. No caseload or assigned-staff column in the client scripts (`store/dbScripts/`).
- **Impact:** High (it turns the deadlines admins already track into daily prompts for the people who do the work).
- **Effort:** M (move `evaluate()` into a shared service, add a site-scoped endpoint, build one dashboard tab).
- **Risk / compliance:** Row-level PHI, so scope by `allowedSites()` (depends on FI-001) and audit like the documentation report.
- **Touches:** `src/backend/routes/admin/documentation.cjs` (extract), new `routes/worklist.js`, `src/views/Dashboard/DashboardClient.jsx`.

### FI-005: Consent expiration and revocation tracker
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Case managers and site admins cannot tell when a client's authorizations lapse
  or were revoked. Expiration dates are captured but never shown, and the "Revocation of
  Consent form" the HMIS consent refers to does not exist in the app.
- **Proposal:** Store the effective, expiration and revoked dates for each Section 2 form (using
  the stated default terms where the form has no date field). Show an "Active consents" panel
  on the face sheet with expiring-soon / expired / revoked chips. Add a revocation action that
  records date, method and staff, and feed expirations into FI-004.
- **Evidence:** Expiration fields `src/views/Section-2/AuthUseDiscHMHInfo.jsx:474`,
  `ConsentPhoto.jsx:253-262`; fixed terms in `LAHMIS.jsx:449` (7 years) and
  `AuthForDisclosure.jsx:135` (5 years); revocation referenced at `LAHMIS.jsx:450` but no
  revocation form or route exists (grep "revocation" matches that file only). The documentation
  report only checks that the core forms were signed (`documentation.cjs:43,140-150`).
  Comparable practice: the Multnomah County case-conferencing ROI guide requires a valid ROI
  before sharing, with a separate Part 2 release:
  https://hsd.multco.us/wp-content/uploads/2025/08/Cross-Sector-Case-Conferencing-ROI-Quick-Guide.pdf
- **Impact:** High (sharing under an expired or revoked authorization is a HIPAA and HMIS consent violation).
- **Effort:** M (columns on `AuthorizationForms`, one panel, one revocation endpoint).
- **Risk / compliance:** Revocations must be audited and must never be deleted. Gate any export or disclosure on active consent once this exists.
- **Touches:** `src/backend/routes/authSig.js`, `store/dbScripts/AuthSig.sql`, `src/views/Section-1/ClientFace.jsx` or `Section-2/AuthSig.jsx`, `documentation.cjs`.

### FI-006: Audit log of who viewed which chart
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Org admins and auditors cannot answer "who viewed this client's record?" The
  audit log records locks, unlocks, readmissions, exports and report views, but not chart
  reads or most edits. The general `auditLog` middleware only writes to the console and is
  never mounted.
- **Proposal:** Add middleware that writes one `dbo.AuditLog` row per client-data request
  (user, action, resource type, clientID, timestamp, IP), with no PHI values and with repeat
  views in the same minute merged. Add a "by client" filter to Admin > Audit.
- **Evidence:** `AuditLog` writers only in `src/backend/utils/section4Lock.js:68`,
  `routes/authSig.js:1167`, `routes/admin/documentation.cjs:548`, `routes/clientExport.js:2518`
  (plus lock and readmission paths); `src/backend/middleware/security.js:153-175` logs to the
  console and is not required anywhere; the audit viewer already resolves a `clientID` column
  (`routes/admin/audit.cjs:33`). HIPAA audit controls, 45 CFR 164.312(b):
  https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-C/section-164.312
- **Impact:** High (a core HIPAA control that also supports breach investigation).
- **Effort:** M (needs `req.user` on every route, so do FI-001 first; the table and viewer exist).
- **Risk / compliance:** Log IDs only, never field values. Watch table growth and add a retention and index plan.
- **Touches:** new `src/backend/middleware/accessAudit.js`, `server.cjs`, `routes/admin/audit.cjs`, `src/views/admin/AdminAudit.jsx`.

### FI-007: Submit-and-lock and soft delete for Section 3 and Section 6 records
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Providers, auditors and clients are exposed to silent loss: Section 4 and 5
  notes lock on submit and archive before an unlock, but IDT case-manager notes,
  reassessments and misc documents can be changed or hard-deleted at any time, with no record.
- **Proposal:** Apply the `draft` / `submitted` lock from `utils/section4Lock.js` and
  `rejectIfLocked` to IDT CM notes, reassessments, Bio-Social and misc documents. Replace hard
  `DELETE` with the soft-delete pattern already used for Mental Health sub-records.
- **Evidence:** Lock helpers used in `routes/carePlan.js`, `encounterNote.js`, `idtNursing.js`,
  `idtProvider.js`, `medObservation.js`, `progressNote.js`, but not in `idtNoteCm.js` (hard
  `DELETE FROM dbo.IDTCaseManager` at `:334-346`), `reassessment.js:119,349`,
  `MiscDoc.js:504,573`, `bioSocial.js`. Soft-delete pattern:
  `store/dbScripts/mentalHealthSoftDelete.sql`.
- **Impact:** Medium (record integrity for clinical and legal documents).
- **Effort:** M (the patterns exist; each table needs a status column, a UI lock state and tests).
- **Risk / compliance:** The unlock reason stays out of AuditLog, as today (`section5Lock.test.js:281`).
- **Touches:** `src/backend/routes/idtNoteCm.js`, `reassessment.js`, `bioSocial.js`, `MiscDoc.js`, `src/views/Section-3/*`, `src/views/Section-6/*`, `store/dbScripts/`.

### FI-008: Guided intake signing session with drawn signatures
- **Status:** new
- **Problem:** At intake, case managers walk clients through about 15 separate Section 2 forms,
  and each one asks the client to type their name. A tablet signing flow has already been half
  built: a drawn-signature component, bulk-save and submit-for-approval endpoints and Redux
  thunks exist, but no screen uses them.
- **Proposal:** A "Start intake signing" mode that steps the client through the required forms
  full-screen on a tablet, captures a drawn signature with `SignaturePad`, saves through the bulk
  endpoint and ends with submit-for-approval. Line up the required-form list with the
  documentation report.
- **Evidence:** `src/components/shared/SignaturePad.js` (imported nowhere);
  typed-name signatures, e.g. `src/views/Section-2/ClientRights.jsx:363-369`; 15 form configs at
  `AuthSig.jsx:107`; `saveBulkForms` / `submitFormsForApproval` in
  `src/backend/store/slices/authSigSlice.js:249,289`, which no view dispatches; routes
  `routes/authSig.js:786,926`. Required forms differ: `authSig.js:943`
  (`consentPhoto`) vs `documentation.cjs:43` (`consentTreatment`).
- **Impact:** Medium (cuts intake time and gives stronger signature evidence).
- **Effort:** M (backend done; new stepper UI and signature image storage).
- **Risk / compliance:** Store signature images as PHI in Blob under the client's folder. Keep the signed-form lock and unlock flow unchanged.
- **Touches:** `src/views/Section-2/AuthSig.jsx`, `src/components/shared/SignaturePad.js`, `authSigSlice.js`, `routes/authSig.js`.

### FI-009: Configurable organization name and versioned consent templates
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Site admins cannot update legal or consent text without a code change. A
  hard-coded organization name appears 36 times across 6 Section 2 forms even though the app
  is now branded per deployment. Some terms are out of date (a Whole Person Care expiry of
  December 31, 2021). Signed records do not show which wording the client signed.
- **Proposal:** Move the org name, phone numbers and legal paragraphs into a per-deployment
  config or a `FormTemplates` table with a version number. Stamp `templateVersion` on each
  signed `AuthorizationForms` row and show it in the PDF export.
- **Evidence:** `grep -c` of the org name in `src/views/Section-2/` = 36 across
  `ConsentForTreatment`, `ClientGrievances`, `HousingAgree` (e.g. `:309`), `ResidencePolicy`,
  `ConsentPhoto`, `InterimHousingAgreement`; stale term at `AuthForDisclosure.jsx:135`; brand
  is already config-driven (`src/context/config.jsx:4`, commit a2f487e); signed-data versioning
  only (`store/dbScripts/AuthSig.sql:73-75`).
- **Impact:** Medium (keeps consents legally accurate and supports more than one organization or brand).
- **Effort:** M (step 1, a config constant, is S; full template versioning is M).
- **Risk / compliance:** A template change must not change what an already-signed record shows. Render signed records with their stamped version.
- **Touches:** `src/views/Section-2/*`, `src/context/config.jsx`, `routes/authSig.js`, `routes/clientExport.js`.

### FI-010: Align intake demographics with current HUD HMIS data standards
- **Status:** built, not yet deployed (see docs/deploy-fi-batch-1.md)
- **Problem:** Case managers re-enter data into LA HMIS, and the app's intake does not match
  HUD elements. Race and ethnicity are separate single-selects using pre-FY2024 values. There
  are no Prior Living Situation, Disabling Condition or HMIS client ID fields.
- **Proposal:** Replace race and ethnicity with the combined multi-select 3.04 Race and
  Ethnicity list (including Middle Eastern or North African). Add 3.917 Prior Living Situation,
  3.08 Disabling Condition and an HMIS ID on New Client / Identification. Review FY2026 changes,
  including the removal of the gender element.
- **Evidence:** `src/data/arrayList.js:37-43` (ethnicity) and `:642-652` (race);
  `src/views/Dashboard/NewClient.jsx:434-435`; grep for prior living situation, disabling
  condition and HMIS ID in `src/views/Section-1`, `src/views/Dashboard`, `routes/clients.js`
  finds nothing. Sources: FY2024 changes (MENA added to 3.04):
  https://www.nyc.gov/assets/nycccoc/downloads/pdf/CP_Final_HUD-2024-HMIS-Data-Standards-Changes_06-06-23.pdf ;
  FY2026 updates: https://help.bitfocus.com/2026-data-standards-updates and
  https://hmis.allchicago.org/hc/en-us/articles/41521555789588-2026-Data-Standards-Overview
- **Impact:** Medium (less double entry and cleaner analytics; demographic reports in `analytics.cjs` depend on these columns).
- **Effort:** M (schema migration with a mapping from old to new values, plus form and report updates).
- **Risk / compliance:** Map existing values without losing data. Confirm the LA HMIS local picklists with the HMIS lead before building.
- **Touches:** `src/data/arrayList.js`, `src/views/Dashboard/NewClient.jsx`, `src/views/Section-1/Identification.jsx`, `routes/clients.js`, `routes/admin/analytics.cjs`, `store/dbScripts/`.
