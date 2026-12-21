// utils/consentStatus.js
// Section 2 consent terms and statuses (active / expiring / expired / revoked).
//
// Which Section 2 forms are consents or authorizations the client can revoke,
// and how long each one lasts:
//   - a form with its own effective / expiration fields uses them
//     (healthDisclosure, consentPhoto);
//   - otherwise the term the form text states (LAHMIS: seven years,
//     AuthForDisclosure: five years), counted from the date it was signed;
//   - a consent whose text states no term does not expire (it stays active
//     until it is revoked).
// Acknowledgements (orientation, rights, policies, agreements) are not
// consents and are not tracked here.
//
// Dates are calendar dates 'YYYY-MM-DD' at the sites (Los Angeles).
// The effective and expiration dates are stored on AuthorizationForms when a
// form is signed (consentEffectiveDate / consentExpirationDate). Rows signed
// before those columns existed are worked out from their form data here.
//
// A revocation (dbo.ConsentRevocations) applies to one signing of one form:
// it matches the form's completedAt. If the form is later unlocked and signed
// again, the new signature is a new consent and the old revocation stays on
// record but no longer applies.

const sql = require('mssql');
const { toYMD, todayAtSites } = require('./clientStatus');

const EXPIRING_WITHIN_DAYS = 30;

const CONSENT_TERMS = {
  consentTreatment:  { label: 'Consent for Treatment and Services' },
  lahmis:            { label: 'LA HMIS Consent', years: 7 },
  phiRelease:        { label: 'Client PHI Release' },
  authDisclosure:    { label: 'Authorization To Share Information', years: 5 },
  healthDisclosure:  {
    label: 'Authorization For Use and/or Disclosure of Health/Mental Health Information',
    effectiveFields: ['authClientEffDate'],
    expirationFields: ['authClientExpDate'],
  },
  consentPhoto:      {
    label: 'Consent to Taking / Sharing Photograph',
    effectiveFields: ['consentPhotoEffectiveDate'],
    expirationFields: ['consentPhotoExpirationDate', 'consentPhotoExpireDate'],
  },
  calaimVerbalOptIn: { label: 'CalAIM Community Supports Verbal Opt-In' },
};

const CONSENT_FORM_TYPES = Object.keys(CONSENT_TERMS);
const SIGNED_STATUSES = ['completed', 'submitted', 'approved'];
const REVOCATION_METHODS = ['written', 'verbal'];

const isConsentForm = (formType) => Object.prototype.hasOwnProperty.call(CONSENT_TERMS, formType);

// 'YYYY-MM-DD' of an instant, at the sites
const siteDate = (value) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : todayAtSites(d);
};

// Add whole years to 'YYYY-MM-DD'; 29 Feb becomes 28 Feb in a non-leap year
const addYears = (ymd, years) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const target = new Date(Date.UTC(y + years, m - 1, d));
  if (target.getUTCMonth() !== m - 1) target.setUTCDate(0);
  return target.toISOString().slice(0, 10);
};

const daysBetween = (fromYmd, toYmd) =>
  Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86400000);

const firstDate = (formData, fields = []) => {
  for (const f of fields) {
    const v = toYMD(formData?.[f]);
    if (v) return v;
  }
  return null;
};

/**
 * Effective and expiration dates for a signed consent.
 * signedAt: the form's completedAt. Returns nulls for non-consent forms.
 * termSource: 'form' (dates entered on the form), 'default' (term the form
 * text states), 'none' (no term: does not expire).
 */
function computeConsentDates(formType, formData = {}, signedAt) {
  const term = CONSENT_TERMS[formType];
  if (!term) return { effectiveDate: null, expirationDate: null, termSource: null };

  const signedDate = siteDate(signedAt);
  const effectiveDate = firstDate(formData, term.effectiveFields) || signedDate;

  const ownExpiration = firstDate(formData, term.expirationFields);
  if (ownExpiration) return { effectiveDate, expirationDate: ownExpiration, termSource: 'form' };

  if (term.years && effectiveDate) {
    return { effectiveDate, expirationDate: addYears(effectiveDate, term.years), termSource: 'default' };
  }
  return { effectiveDate, expirationDate: null, termSource: 'none' };
}

/**
 * 'revoked' | 'expired' | 'expiring' | 'active' for a consent on a given day.
 */
function consentStatus({ expirationDate, revokedDate }, today = todayAtSites()) {
  if (revokedDate) return 'revoked';
  if (!expirationDate) return 'active';
  if (expirationDate < today) return 'expired';
  if (daysBetween(today, expirationDate) <= EXPIRING_WITHIN_DAYS) return 'expiring';
  return 'active';
}

const parseJson = (raw) => {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
};

/**
 * Turn one AuthorizationForms row (joined with its revocation, if any) into a
 * consent status entry.
 */
function toConsentEntry(row, today = todayAtSites()) {
  const formData = parseJson(row.formData);
  const computed = computeConsentDates(row.formType, formData, row.completedAt);
  const effectiveDate  = toYMD(row.consentEffectiveDate)  || computed.effectiveDate;
  const expirationDate = toYMD(row.consentExpirationDate) || computed.expirationDate;
  const revokedDate    = row.revocationID ? toYMD(row.revokedDate) : null;

  return {
    formID:          row.formID,
    formType:        row.formType,
    label:           CONSENT_TERMS[row.formType]?.label || row.formType,
    signedAt:        row.completedAt || null,
    signedBy:        row.completedBy || null,
    templateVersion: row.templateVersion || null,
    effectiveDate,
    expirationDate,
    termSource:      computed.termSource,
    daysUntilExpiration: expirationDate ? daysBetween(today, expirationDate) : null,
    status:          consentStatus({ expirationDate, revokedDate }, today),
    revocation: row.revocationID ? {
      revocationID: row.revocationID,
      revokedDate,
      method:       row.revocationMethod,
      reason:       row.revocationReason || null,
      recordedBy:   row.revocationRecordedBy,
      recordedAt:   row.revocationRecordedAt,
    } : null,
  };
}

const CONSENT_ROWS_QUERY = `
  SELECT f.formID, f.formType, f.status, f.formData, f.completedAt, f.completedBy,
         f.consentEffectiveDate, f.consentExpirationDate, f.templateVersion,
         r.revocationID, r.revokedDate, r.method AS revocationMethod,
         r.reason AS revocationReason, r.recordedBy AS revocationRecordedBy,
         r.recordedAt AS revocationRecordedAt
  FROM dbo.AuthorizationForms f
  OUTER APPLY (
      SELECT TOP 1 cr.revocationID, cr.revokedDate, cr.method, cr.reason, cr.recordedBy, cr.recordedAt
      FROM dbo.ConsentRevocations cr
      WHERE cr.formID = f.formID AND cr.signedAt = f.completedAt
      ORDER BY cr.recordedAt
  ) r
  WHERE f.clientID = @clientID
    AND f.status IN (${SIGNED_STATUSES.map(s => `'${s}'`).join(', ')})
    AND f.formType IN (${CONSENT_FORM_TYPES.map(t => `'${t}'`).join(', ')})
`;

/**
 * Consent statuses for one client's signed Section 2 consents.
 * For other features (e.g. the worklist): pass the mssql pool and a clientID.
 * Returns entries in CONSENT_FORM_TYPES order; unsigned consents are left out.
 *   const { getClientConsentStatuses } = require('../utils/consentStatus');
 *   const consents = await getClientConsentStatuses(pool, clientID);
 *   consents.filter(c => c.status === 'expiring')
 */
async function getClientConsentStatuses(pool, clientID, { now = new Date() } = {}) {
  const result = await pool.request()
    .input('clientID', sql.NVarChar(50), clientID)
    .query(CONSENT_ROWS_QUERY);
  const today = todayAtSites(now);
  return result.recordset
    .map(row => toConsentEntry(row, today))
    .sort((a, b) => CONSENT_FORM_TYPES.indexOf(a.formType) - CONSENT_FORM_TYPES.indexOf(b.formType));
}

module.exports = {
  CONSENT_TERMS,
  CONSENT_FORM_TYPES,
  REVOCATION_METHODS,
  EXPIRING_WITHIN_DAYS,
  isConsentForm,
  computeConsentDates,
  consentStatus,
  toConsentEntry,
  getClientConsentStatuses,
  siteDate,
  addYears,
};
