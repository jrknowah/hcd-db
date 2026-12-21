// HUD HMIS Data Standards picklists for the intake fields on dbo.Clients
// (store/dbScripts/hmisDemographics.sql).
//
// Source: HUD FY 2026 HMIS Data Standards Manual, Version 1, effective October 1, 2025
// (https://files.hudexchange.info/resources/documents/HMIS-Data-Standards.pdf):
//   3.04  Race and Ethnicity   (multi-select, collected at record creation)
//   3.08  Disabling Condition  (collected at project start)
//   3.917 Prior Living Situation, Appendix A response list + length of stay
//
// The frontend shows the same lists (src/data/arrayList.js); tests/hmisDataStandards.test.js
// checks the two stay in step. Confirm local LA HMIS picklists with the LAHSA HMIS lead
// before changing them.

const CLIENT_DOESNT_KNOW = "Client doesn't know";
const CLIENT_PREFERS_NOT = 'Client prefers not to answer';
const DATA_NOT_COLLECTED = 'Data not collected';
const MISSING_RESPONSES = [CLIENT_DOESNT_KNOW, CLIENT_PREFERS_NOT, DATA_NOT_COLLECTED];

// 3.04 — select all that apply. The three missing-data responses can't be combined with others.
const RACE_ETHNICITY = [
  'American Indian, Alaska Native, or Indigenous',
  'Asian or Asian American',
  'Black, African American, or African',
  'Hispanic/Latina/o',
  'Middle Eastern or North African',
  'Native Hawaiian or Pacific Islander',
  'White',
];
const RACE_ETHNICITY_OPTIONS = [...RACE_ETHNICITY, ...MISSING_RESPONSES];

// Stored in dbo.Clients.clientRaceEthnicity as one string, values joined by '|'
// (some labels contain commas). Analytics splits it with STRING_SPLIT.
const RACE_ETHNICITY_SEPARATOR = '|';

// 3.08
const DISABLING_CONDITION = ['No', 'Yes', ...MISSING_RESPONSES];

// 3.917 Type of Residence: the Appendix A responses marked for Prior Living Situation.
const PRIOR_LIVING_SITUATION_GROUPS = [
  {
    group: 'Homeless situations',
    options: [
      'Place not meant for habitation (e.g., a vehicle, an abandoned building, bus/train/subway station/airport or anywhere outside)',
      'Emergency shelter, including hotel or motel paid for with emergency shelter voucher, Host Home shelter',
      'Safe Haven',
    ],
  },
  {
    group: 'Institutional situations',
    options: [
      'Foster care home or foster care group home',
      'Hospital or other residential non-psychiatric medical facility',
      'Jail, prison, or juvenile detention facility',
      'Long-term care facility or nursing home',
      'Psychiatric hospital or other psychiatric facility',
      'Substance abuse treatment facility or detox center',
    ],
  },
  {
    group: 'Temporary housing situations',
    options: [
      'Transitional housing for homeless persons (including homeless youth)',
      'Residential project or halfway house with no homeless criteria',
      'Hotel or motel paid for without emergency shelter voucher',
      'Host Home (non-crisis)',
      "Staying or living in a friend's room, apartment, or house",
      "Staying or living in a family member's room, apartment, or house",
    ],
  },
  {
    group: 'Permanent housing situations',
    options: [
      'Rental by client, no ongoing housing subsidy',
      'Rental by client, with ongoing housing subsidy',
      'Owned by client, with ongoing housing subsidy',
      'Owned by client, no ongoing housing subsidy',
    ],
  },
  { group: 'Other', options: [...MISSING_RESPONSES] },
];
const PRIOR_LIVING_SITUATION = PRIOR_LIVING_SITUATION_GROUPS.flatMap((g) => g.options);

// 3.917 Length of stay in prior living situation
const PRIOR_LIVING_LENGTH_OF_STAY = [
  'One night or less',
  'Two to six nights',
  'One week or more, but less than one month',
  'One month or more, but less than 90 days',
  '90 days or more, but less than one year',
  'One year or longer',
  ...MISSING_RESPONSES,
];

const HMIS_ID_MAX = 50;

const blank = (v) => v == null || (typeof v === 'string' && v.trim() === '');

// Accepts an array or a '|'-joined string. Returns { value, error }:
// value is the stored string (canonical order) or null when nothing is selected.
function normalizeRaceEthnicity(input) {
  if (blank(input) || (Array.isArray(input) && input.length === 0)) return { value: null };
  const raw = Array.isArray(input) ? input : String(input).split(RACE_ETHNICITY_SEPARATOR);
  const picked = new Set(raw.map((v) => (typeof v === 'string' ? v.trim() : v)).filter((v) => !blank(v)));
  if (picked.size === 0) return { value: null };

  const unknown = [...picked].filter((v) => !RACE_ETHNICITY_OPTIONS.includes(v));
  if (unknown.length) {
    return { error: `Race and Ethnicity must be from the HUD 3.04 list (unknown: ${unknown.join(', ')})` };
  }
  const missing = [...picked].filter((v) => MISSING_RESPONSES.includes(v));
  if (missing.length && picked.size > 1) {
    return { error: `"${missing[0]}" can't be combined with other Race and Ethnicity responses` };
  }
  return { value: RACE_ETHNICITY_OPTIONS.filter((v) => picked.has(v)).join(RACE_ETHNICITY_SEPARATOR) };
}

const pickError = (value, list, label) =>
  blank(value) || list.includes(value) ? null : `${label} must be one of the HUD response options`;

// Validates and normalizes the HMIS fields in a create/update body, in place.
// Only fields present in the body are touched. Returns an errors object or null.
function validateHmisFields(body) {
  const errors = {};

  if (body.clientRaceEthnicity !== undefined) {
    const { value, error } = normalizeRaceEthnicity(body.clientRaceEthnicity);
    if (error) errors.clientRaceEthnicity = error;
    else body.clientRaceEthnicity = value;
  }

  if (body.clientRaceEthnicityDetail !== undefined) {
    const detail = blank(body.clientRaceEthnicityDetail) ? null : String(body.clientRaceEthnicityDetail).trim();
    if (detail && detail.length > 200) errors.clientRaceEthnicityDetail = 'Additional race and ethnicity detail is limited to 200 characters';
    else body.clientRaceEthnicityDetail = detail;
  }

  if (body.clientHmisID !== undefined) {
    const id = blank(body.clientHmisID) ? null : String(body.clientHmisID).trim();
    if (id && id.length > HMIS_ID_MAX) errors.clientHmisID = `HMIS Client ID is limited to ${HMIS_ID_MAX} characters`;
    else body.clientHmisID = id;
  }

  const picks = [
    ['clientDisablingCondition', DISABLING_CONDITION, 'Disabling Condition'],
    ['clientPriorLivingSituation', PRIOR_LIVING_SITUATION, 'Prior Living Situation'],
    ['clientPriorLivingLOS', PRIOR_LIVING_LENGTH_OF_STAY, 'Length of stay in prior living situation'],
  ];
  for (const [field, list, label] of picks) {
    if (body[field] === undefined) continue;
    const err = pickError(body[field], list, label);
    if (err) errors[field] = err;
    else if (blank(body[field])) body[field] = null;
  }

  return Object.keys(errors).length ? errors : null;
}

module.exports = {
  CLIENT_DOESNT_KNOW,
  CLIENT_PREFERS_NOT,
  DATA_NOT_COLLECTED,
  MISSING_RESPONSES,
  RACE_ETHNICITY,
  RACE_ETHNICITY_OPTIONS,
  RACE_ETHNICITY_SEPARATOR,
  DISABLING_CONDITION,
  PRIOR_LIVING_SITUATION_GROUPS,
  PRIOR_LIVING_SITUATION,
  PRIOR_LIVING_LENGTH_OF_STAY,
  normalizeRaceEthnicity,
  validateHmisFields,
};
