// utils/faithHavenForms.js
// Rules for the Faith Haven housing forms (Section 2). The forms themselves -
// text, fields and what must be filled in before submitting - are defined in
// config/faithHavenForms.json, which the frontend form and the PDF export share.
const FORMS = require('../config/faithHavenForms.json');

const FAITH_HAVEN_SITE = 'Faith Haven';

const getFaithHavenForm = (formType) =>
  Object.prototype.hasOwnProperty.call(FORMS, formType) ? FORMS[formType] : null;

const isFilled = (value) => String(value ?? '').trim() !== '';

const fieldsOf = (form) => form.sections.flatMap(s => s.blocks).filter(b => b.key && b.type !== 'table');

// Labels of the required items still missing from a submission
function missingFields(formType, data = {}) {
  const form = getFaithHavenForm(formType);
  if (!form) return [];
  const signatures = new Set(fieldsOf(form).filter(f => f.type === 'signature').map(f => f.key));
  const done = (key) => (signatures.has(key) ? String(data[key] ?? '').trim().length >= 2 : isFilled(data[key]));
  return form.required.filter(r => !r.anyOf.some(done)).map(r => r.label);
}

// Signatures and the dates beside them, cleared when a form is unlocked
const signedKeys = (formType) => {
  const form = getFaithHavenForm(formType);
  return form ? fieldsOf(form).filter(f => f.type === 'signature' || f.signed).map(f => f.key) : [];
};

module.exports = { FORMS, FAITH_HAVEN_SITE, getFaithHavenForm, missingFields, signedKeys };
