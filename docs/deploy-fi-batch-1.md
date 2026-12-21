# Deploying feature batch 1 (FI-001 to FI-007, FI-009, FI-010)

Ideas are described in `docs/feature-ideas.md`. FI-008 was not built.

## 1. Run the database scripts first

All four are idempotent and safe to re-run. Run them against Azure SQL, in this
order, **before** deploying the new backend:

| Order | Script | For | Notes |
|---|---|---|---|
| 1 | `src/backend/store/dbScripts/AccessAudit.sql` | FI-006 | Adds AuditLog columns and indexes. Step 3 fills a missing `clientID` on older audit rows from data in the same row; delete that step if existing rows must not be touched. |
| 2 | `src/backend/store/dbScripts/ConsentTracking.sql` | FI-005, FI-009 | Run after `AuthSigUnlock.sql`. **Signing Section 2 forms fails until this has run.** |
| 3 | `src/backend/store/dbScripts/section3And6RecordLock.sql` | FI-007 | Run after `Section4Lock.sql`. Drops the one-note-per-client UNIQUE constraint on `IDTCaseManager`. Classifies existing rows as draft or submitted once. **Deleting files fails until this has run.** |
| 4 | `src/backend/store/dbScripts/hmisDemographics.sql` | FI-010 | Copies old race/ethnicity into the new field (old columns kept). Run it once more after the new frontend is live. Needs database compatibility level 130+. |

FI-001 to FI-004 need no database changes.

## 2. Deploy backend and frontend together

FI-001 makes every `/api` route require sign-in. An old frontend that doesn't
send the token on every call will get 401s, so deploy both at the same time.

Optional settings:
- `VITE_ORG_NAME`, `VITE_ORG_SHORT_NAME` (FI-009): default to the current
  organization name, so nothing changes if unset.
- `SITE_ACCESS_STRICT=true`: only once every site group ID in
  `src/backend/config/siteAccess.js` is filled in. Until then, users outside the
  configured site groups see every site.

## 3. Check after deploying

- Sign in and open a client in each section; check nothing returns 401/403 for
  a user who should have access.
- Without signing in, `GET /api/getClientFace/<id>` must return 401.
- Admin > Audit filtered by one client shows your views.
- Dashboard "My Due Items" loads; Analytics shows the "Housing Outcomes" reports.

## 4. Decisions still open

- **Legal wording:** `AuthForDisclosure.jsx` still says Whole Person Care expires
  December 31, 2021. The Client PHI Release and Consent for Treatment state no
  expiry.
- **LAHSA / HMIS lead:** confirm the FY2026 picklists (race and ethnicity, prior
  living situation, disabling condition), whether to add HUD's new 4.21 Sex
  element, the HMIS Client ID format, and that deaths are excluded from the
  permanent-housing rate.
- **Audit retention:** the audit log grows quickly now; pick a retention period
  (six years is common practice).
- **Who can revoke a consent:** today any staff member with access to the
  client's site.
- **Existing records under FI-007:** IDT case-manager notes and misc documents
  last changed more than 30 days ago become submitted (locked); others become
  drafts. "Complete" Bio-Social and reassessments become submitted.

## 5. Known follow-ups

- Assigned-staff field so the worklist shows a user's own caseload.
- Consent expirations in the worklist (hook is ready: `addWorklistSource`).
- Block exports when a client has no active consent.
- Readmitted clients keep the previous stay's prior living situation and
  disabling condition; staff must update them.
- `DELETE /api/file/...` is not yet site-scoped for sections other than misc documents.
- The update-client route logs the full request body (PHI) to the server log.
