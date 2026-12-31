// config/formTemplates.js
// Version of the wording each Section 2 form shows (src/views/Section-2/*).
//
// The version is stamped on an AuthorizationForms row when the client signs
// it (templateVersion), and printed in the PDF export, so a signed record
// always says which wording the client signed.
//
// When you change the legal or consent text of a form, bump its version here
// in the same commit. Rows signed before templateVersion existed have NULL and
// are shown as "not recorded".
//
// The organization name in the forms comes from the deployment
// (VITE_ORG_NAME, src/context/config.jsx); it is the same for every form
// signed in one deployment, so it is not part of the version.

const FORM_TEMPLATE_VERSIONS = {
  orientation:       '1',
  clientRights:      '1',
  consentTreatment:  '1',
  preScreen:         '1',
  privacyPractice:   '1',
  lahmis:            '1',
  phiRelease:        '1',
  residencePolicy:   '1',
  authDisclosure:    '1',
  termination:       '1',
  advDirective:      '1',
  grievances:        '1',
  healthDisclosure:  '1',
  consentPhoto:      '1',
  housingAgreement:  '1',
  calaimVerbalOptIn: '1',
  // Faith Haven housing forms (config/faithHavenForms.json)
  occupancyAgreement: '1',
  moveInConfirmation: '1',
  participantExit:    '1',
  paymentResponsibilities: '1',
};

const templateVersionFor = (formType) => FORM_TEMPLATE_VERSIONS[formType] || null;

module.exports = { FORM_TEMPLATE_VERSIONS, templateVersionFor };
