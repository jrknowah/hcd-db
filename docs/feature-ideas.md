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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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
- **Status:** shipped (2026-12-30, PR #45)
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

## Scout run: 2026-12-30: whole app, second pass

Focus: areas the first run did not assess (CalAIM ECM / Community Supports, 42 CFR Part 2,
Spanish forms, mobile capture, Section 2 archive) and gaps the shipped batch (PR #45) and the
Faith Haven forms (PR #46) exposed. Ranked by impact relative to effort. Follow-ups already
listed in `docs/deploy-fi-batch-1.md` section 5 are referenced, not repeated, except where
noted. The assigned-staff follow-up is already being built on `release/src` (care team,
commits 4fa21ba and c4782fe), so it is not proposed here.

### FI-012: Show signing status for every Section 2 form, not only the revocable consents
- **Status:** new
- **Problem:** Case managers and the product owner read the "Active consents" panel as the
  client's signing status. It lists only the 7 revocable consents, so a client who has signed
  Client Rights, Orientation and other acknowledgements still sees "No signed consents yet."
  The form cards under it show category, priority and time, but not whether the form is
  signed. Faith Haven forms appear for every client, and the tab badge counts all 18 forms.
- **Proposal:** Add a signed / draft / not started chip and signed date to each form card,
  using the existing `GET /api/authorization/:clientID/forms`. Add a packet summary (for example "Core
  intake forms 3 of 3 signed; 11 of 16 forms signed"), using the documentation report's core
  list. Rename the panel to "Consents and authorizations (revocable)" with empty text that
  says acknowledgements are tracked on the form cards. Show program-specific forms (Faith
  Haven, ODR / HSH opt-in) only to clients in that program or site, with a "show all" switch.
- **Evidence:** Panel heading and empty state `src/views/Section-2/ConsentStatusPanel.jsx:205,218-222`;
  only 7 form types in `CONSENT_TERMS`, acknowledgements excluded by design
  (`src/backend/utils/consentStatus.js:12-13,30-46`); `FormCard` chips without status
  (`src/views/Section-2/AuthSig.jsx:378,484-520`); badge `AuthSig.jsx:1300`; `programs` is only
  rendered as a chip, never used to filter (`AuthSig.jsx:274,286,298,310,485,1128`); status
  columns already returned by `routes/authSig.js:358-372`; core forms
  `services/documentationDeadlines.cjs:33`.
- **Impact:** High (front-line staff use this screen at every intake, and the current wording made people think signed forms were missing).
- **Effort:** S (data and endpoint exist; one fetch, chip rendering and copy changes).
- **Risk / compliance:** No new PHI. Keep revocation limited to real consents. Do not show acknowledgements as revocable.
- **Touches:** `src/views/Section-2/AuthSig.jsx`, `src/views/Section-2/ConsentStatusPanel.jsx`, `src/backend/store/slices/authSigSlice.js`, tests.

### FI-013: One tested deploy path for HOPE production (backend first, then frontend)
- **Status:** new
- **Problem:** Org admins and every user are exposed to broken releases. On a push to `main`,
  the Static Web Apps workflow deploys the HOPE frontend at once, but the backend workflow
  never runs: it watches `server.cjs`, `routes/**`, `config/**` and `azureSql.js` at the repo
  root, which do not exist (the backend is in `src/backend`). This is how the PR #45 frontend
  went live before its backend. The backend workflow would also be wrong if it ran: Node 18
  against `engines` 20.x, and a hand-written dependency list without `pdfkit` or
  `@azure/storage-blob`. No HOPE workflow runs tests, and nothing checks that the database
  scripts a release needs (e.g. `ConsentTracking.sql`, "signing fails until this has run") are
  in place.
- **Proposal:** Deploy HOPE production through the parameterized
  `deploy-environments.yml` already written for SRC, with a `hope-production` GitHub
  environment and required reviewers: test, deploy backend, check `/api/health`, then deploy
  the frontend. Remove `main.yml` and limit the Static Web Apps workflow to PR previews. Add
  the commit SHA and a schema check (required tables / columns present) to `/api/health`, and
  have the frontend show a "backend is out of date" banner when the SHAs differ.
- **Evidence:** `.github/workflows/main.yml:3-11` (root paths), `:23` (Node 18), `:30-50`
  (inline package.json); `ls` at the repo root finds none of those paths;
  `src/backend/package.json` engines `20.x`, `pdfkit`, `@azure/storage-blob`;
  `.github/workflows/azure-static-web-apps-zealous-river-09541d21e.yml` (deploys on every push to
  `main`, no test step); `origin/release/src:docs/DEPLOYMENT.md` step 3 notes the HOPE backend
  "is not deployed by CI"; `origin/release/src:.github/workflows/deploy-environments.yml`
  (test, backend, frontend, health check) and commit caecf68 (tests report-only "until the
  suite is green"); `/api/health` has no version or schema field (`src/backend/server.cjs:688-700`);
  ordering warning in `docs/deploy-fi-batch-1.md` section 2.
- **Impact:** High (a frontend that needs a newer backend breaks sign-in or saving for every user; FI-001 made the two depend on each other).
- **Effort:** M (the SRC workflow exists; the work is a HOPE environment, secrets, the health fields and removing two old paths).
- **Risk / compliance:** Keep publish profiles in GitHub environment secrets. The health endpoint is public, so report only a short SHA and pass/fail for the schema, never table contents or connection details.
- **Touches:** `.github/workflows/*`, `src/backend/server.cjs` (health), a small frontend version check, `docs/DEPLOYMENT.md` once `release/src` is merged.

### FI-014: Disclosure-ready PDF export (purpose, recipient, consent check, Part 2 notice)
- **Status:** new
- **Problem:** Case managers export full or section PDFs to send to outside agencies. The export
  records who exported and which sections, but not why or to whom. It does not check whether an
  active authorization covers the disclosure, it always includes the Substance Use History
  subsection of Section 3, and it carries only a generic HIPAA footer. The signed forms promise
  clients an "accounting of disclosures," which the app cannot produce. When the record holds
  substance-use information received from a Part 2 program (the Authorization To Share form has a
  "substance use disorder treatment programs" checkbox), each disclosure under consent must carry
  the 42 CFR 2.32 notice. The 2024 Part 2 rule has been enforced since February 16, 2026.
- **Proposal:** Before an export, ask for purpose (treatment, payment / care coordination,
  client request, legal, other) and recipient. Show the client's consent status from FI-005 and
  block or require an override reason when no active consent covers it. Offer "exclude
  substance-use information" and, when it is included, print the 2.32 notice on the cover and
  footer. Store purpose and recipient in `AuditLog` and add an "Accounting of disclosures" view
  per client under Admin > Audit. This turns the deploy follow-up "Block exports when a client
  has no active consent" into a full entry.
- **Evidence:** Export audit row with `sections` only (`src/backend/routes/clientExport.js:2641`,
  `2694-2720`); generic footer `:265,2567`; Substance Use History always rendered
  (`clientExport.js:1175,1227,1549-1570`); no "Part 2", "42 CFR" or "redisclos" string anywhere in
  `src`; `substanceUseAuth` in `src/views/Section-2/AuthForDisclosure.jsx:368,738-748`; accounting
  promised in `PrivacyPractice.jsx:494` and `ReleasePHI.jsx:451` with no disclosure log in
  `routes/`; consent statuses from `utils/consentStatus.js`; follow-up in
  `docs/deploy-fi-batch-1.md` section 5. Sources: HHS Part 2 final rule fact sheet,
  https://www.hhs.gov/hipaa/for-professionals/regulatory-initiatives/fact-sheet-42-cfr-part-2-final-rule/ ;
  compliance date and 2.32 notice:
  https://www.hipaajournal.com/february-16-2026-compliance-deadline-part-2-final-rule/ ;
  HIPAA accounting of disclosures, 45 CFR 164.528:
  https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-E/section-164.528
- **Impact:** High (an export is the moment PHI leaves the organization; it is where consent, Part 2 and accounting duties all apply).
- **Effort:** M (export route, audit table and consent status exist; add a dialog, two query parameters, a notice block and one audit view).
- **Risk / compliance:** Confirm with counsel whether the organization is a Part 2 program or only receives Part 2 records, and the exact notice wording (short or long form). Recipient names go in AuditLog only, never in logs. Overrides must be audited.
- **Touches:** `src/hooks/useClientPdfExport.js`, `src/components/shared/ClientInfoBanner.jsx`, `src/backend/routes/clientExport.js`, `src/backend/utils/consentStatus.js`, `src/backend/routes/admin/audit.cjs`, `src/views/admin/AdminAudit.jsx`.

### FI-015: CalAIM ECM and Community Supports fields on encounter notes, with a billing-readiness report
- **Status:** new
- **Problem:** Case managers document ECM and Community Supports work in encounter notes that
  hold only date, type, site and free text. Billing staff and org admins cannot tell which notes
  are billable, whether they were in person, by phone or video, by clinical or non-clinical staff,
  outreach or engaged, or how long they took. Today that is worked out by hand from the narrative.
  The app records a CalAIM verbal opt-in, but nothing links later services to it.
- **Proposal:** Add optional structured fields to encounter notes: program (ECM, a Community
  Supports service, none), contact mode, staff type, outreach attempt yes / no, start and end time
  (duration). Map them to HCPCS code and modifier in a config table the billing lead maintains,
  not in code. Add an admin report of billable-looking encounters per client per month, flagging
  missing opt-in, missing fields or notes still in draft.
- **Evidence:** `dbo.EncounterNotes` has only `careNoteDate`, `careNoteType`, `careNoteSite`,
  `careNote` (`src/backend/store/dbScripts/encounterNote.sql:1-12`); form state
  `src/views/Section-4/EncounterNote.jsx:185-190`; note types have no program or modality
  (`src/data/arrayList.js:396-407`); analytics count notes by type, month and site only
  (`src/backend/routes/admin/analytics.cjs:528-570`); CalAIM appears only as the opt-in form
  (`src/views/Section-2/Calaimverbaloptin.jsx`, `utils/consentStatus.js:45`). Sources: DHCS
  Coding Options for ECM and Community Supports (code plus modifier defines the service; providers
  report only DHCS codes): https://www.dhcs.ca.gov/Documents/MCQMD/Coding-Options-for-ECM-and-Community-Supports.pdf ;
  DHCS billing and invoicing guidance:
  https://www.dhcs.ca.gov/Documents/MCQMD/ECM-and-Community-Supports-Billing-and-Invoicing-Guidance.pdf
- **Impact:** High (if the organization bills ECM or Community Supports, this is revenue and audit evidence; if it does not yet, confirm before building).
- **Effort:** L (schema migration, form fields, config-driven code map and one report; the lock, report registry and export already exist).
- **Risk / compliance:** Confirm with the billing lead which services and managed care plans apply; code and modifier rules vary by plan, so keep them configurable. The report is row-level PHI, so scope by site and audit like the documentation report. Submitted notes stay locked; adding fields to an old note needs the unlock flow.
- **Touches:** `src/backend/store/dbScripts/` (new migration), `src/backend/routes/encounterNote.js`, `src/views/Section-4/EncounterNote.jsx`, `src/data/arrayList.js`, `src/backend/routes/admin/analytics.cjs` or a new admin report.

### FI-016: 72-hour Faith Haven exit form (Exhibit E) in the worklist
- **Status:** new
- **Problem:** When a Faith Haven resident exits or relocates, staff must send the Participant
  Exit and Relocation form to the county ERC team within 72 hours. Nothing reminds them, and no
  report shows exits without the form.
- **Proposal:** Add a worklist source: for a Faith Haven stay with a discharge date and no signed
  `participantExit` form for that stay, show "Exhibit E due" with a 72-hour deadline. Add the same
  rule to the documentation report for that site.
- **Evidence:** 72-hour instruction `src/backend/config/faithHavenForms.json:795`; form config
  `src/views/Section-2/AuthSig.jsx:300-311`; pluggable worklist `src/backend/services/dueItemsWorklist.cjs:17,49`
  (`addWorklistSource`); stay discharge date `store/dbScripts/ClientStays.sql:56`; no Faith Haven
  rule in `services/documentationDeadlines.cjs` (grep finds none).
- **Impact:** Medium (a contractual deadline for one site, easy to miss at discharge).
- **Effort:** S (the hook and both data sources exist).
- **Risk / compliance:** Worklist is already site-scoped and audited. Faith Haven's site group ID in `config/siteAccess.js:22` is still empty, so fill it before relying on site scoping there.
- **Touches:** `src/backend/services/dueItemsWorklist.cjs` (new source), `src/backend/services/documentationDeadlines.cjs`, tests.

### FI-017: Section 2 archive: search, filter, kept descriptions and protected deletes
- **Status:** new
- **Problem:** Case managers and auditors scroll one unsorted table to find a scanned consent.
  There is no search, type or date filter, or sort, in any of the four archives that share the
  layout. The Section 2 upload dialog asks for a description and then drops it. A scanned, signed
  consent can be hard-deleted from Blob with one click, with no reason and no record, unlike the
  misc documents FI-007 now protects.
- **Proposal:** Add a text search (file name, description), a document type filter, a date range
  and column sort to `SectionArchiveLayout`, so all four archives get them. Pass the description
  through to storage. Record Section 2 archive uploads like misc documents (draft, submitted,
  soft delete with reason) and treat a scanned consent as evidence for FI-005.
- **Evidence:** Layout table with fixed columns and no filter controls
  (`src/components/shared/SectionArchiveLayout.jsx:290-332`); used by
  `Section-2/AuthSigArchive.jsx`, `Section-4/CmNoteArchive.jsx`, `Section-5/NursingArchive.jsx`,
  `Section-6/MiscDoc.jsx`; description collected (`AuthSigArchive.jsx:188-198`) but
  `uploadFile(file, clientID, docType)` takes no description
  (`src/backend/services/azureBlobService.js:26`, call at `AuthSigArchive.jsx:107-111`); direct blob
  delete `AuthSigArchive.jsx:133-142` and `azureBlobService.js:197`, compared with the
  draft / lock / reasoned delete in `Section-6/MiscDoc.jsx:138-143`. Related follow-up (site
  scoping of `DELETE /api/file`) is in `docs/deploy-fi-batch-1.md` section 5.
- **Impact:** Medium (faster retrieval for audits and fewer lost signed documents).
- **Effort:** M (search and filter are S in one shared component; the Section 2 record and soft delete reuse the misc-document pattern).
- **Risk / compliance:** Search runs on the client's own list in the browser; do not send search text to logs. Deleting a signed consent scan should need a reason and be audited.
- **Touches:** `src/components/shared/SectionArchiveLayout.jsx`, `src/views/Section-2/AuthSigArchive.jsx`, `src/backend/services/azureBlobService.js`, `src/backend/routes/files.js`, `src/backend/routes/MiscDoc.js` (pattern).

### FI-018: Draft autosave for notes and a tablet layout for nursing rounds (instead of full offline)
- **Status:** new
- **Problem:** Nurses and case managers on tablets or weak site Wi-Fi lose typed notes when a
  save fails or the 15-minute idle logout fires ("Unsaved changes will be lost"). Only Section 2
  forms autosave. The app is not installable and has no offline support, and the bedside medical
  observation record is built from wide tables.
- **Proposal:** Autosave encounter, progress, nursing and IDT notes as server-side drafts every
  30 seconds and on idle warning, using the draft state that the lock work already provides. Warn
  before navigation with unsaved text. Give the medication administration and vitals entry a
  one-column tablet layout. Do not cache PHI on the device for offline use unless the organization
  has managed, encrypted devices; record that decision instead.
- **Evidence:** Idle logout warning `src/components/Auth/IdleLogout.jsx:5-6,138` with no save hook;
  autosave only in Section 2 (`authSigSlice.js:327-341`, `routes/authSig.js:752`); draft /
  submitted lifecycle in `utils/section4Lock.js` and `utils/recordLifecycle.js`; no web manifest or
  service worker (`index.html`, `public/`, no `serviceWorker` in `src`); tables in
  `src/views/Section-5/MedicalObservationRecord.jsx:711,838,964`.
- **Impact:** Medium (lost notes cost staff time and lead to late or thin documentation).
- **Effort:** M (draft rows and lock rules exist; add a debounced save per note form and one responsive layout).
- **Risk / compliance:** Server drafts keep PHI off devices. Autosave must never submit or lock a note. Keep idle logout; save before it fires.
- **Touches:** `src/views/Section-4/EncounterNote.jsx`, `src/views/Section-5/ProgressNote.jsx`, `IDTNoteNursing.jsx`, `IDTNoteProvider.jsx`, `MedicalObservationRecord.jsx`, `src/views/Section-6/IDTNoteCM.jsx`, `IdleLogout.jsx`.

### FI-019: Spanish versions of client-facing Section 2 forms
- **Status:** new
- **Problem:** Clients whose primary language is Spanish sign English-only consents, and staff
  translate aloud with no record of it. The app captures each client's primary language and ships
  i18n libraries, but the only translations are six template strings in English, French, Arabic
  and Chinese, and a language picker from the UI template still appears in the mobile header.
  The PDF export also reads the wrong column for primary language, so it prints blank.
- **Proposal:** Add a Spanish rendering of the client-facing Section 2 forms, starting with
  Consent for Treatment, LA HMIS Consent, Client PHI Release and Client Rights, chosen per form at
  signing and defaulting from the client's primary language. Stamp the language with the template
  version (e.g. `1-es`) on the signed row and print it in the PDF. Remove the template language
  picker. Fix the export to read `clientPrimaryLang`.
- **Evidence:** i18n set up with template strings only (`src/utils/i18n.js:1-30`,
  `src/utils/languages/en.json`, 195 bytes); picker live in the mobile header
  (`src/layouts/full/vertical/header/Header.jsx:258`, `Language.jsx:13-35`); primary language
  captured (`src/views/Dashboard/NewClient.jsx:438`, `src/data/arrayList.js:1544`) and reported
  as `clientPrimaryLang` (`routes/admin/analytics.cjs:89,495`), but the export reads
  `cl.primaryLanguage || cl.clientLanguage` (`routes/clientExport.js:317`); English text
  hard-coded in each `src/views/Section-2/*.jsx`; template versions
  `src/backend/config/formTemplates.js:16-36`; Faith Haven forms already come from JSON
  (`config/faithHavenForms.json`), a pattern for translatable text. Sources: LA County Spanish
  information-sharing consent:
  https://file.lacounty.gov/SDSInter/hsh/1202805_UniversalInformationSharingConsentForm-Spanish.pdf ;
  language assistance duty for HHS-funded programs, 45 CFR 92.201:
  https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-A/part-92/subpart-C/section-92.201
- **Impact:** Medium (informed consent for a large share of LA clients; also stronger evidence that the client understood what they signed).
- **Effort:** L (text extraction per form, professional translation and review, language-aware rendering and stamping; the export fix alone is S).
- **Risk / compliance:** Use official translated versions where the county or LAHSA publishes one (HMIS consent); have legal review the rest. A signed record must render in the language and version signed. Do not machine-translate legal text.
- **Touches:** `src/views/Section-2/*`, `src/utils/i18n.js`, `src/backend/config/formTemplates.js`, `src/backend/routes/authSig.js`, `src/backend/routes/clientExport.js`, header layout.
