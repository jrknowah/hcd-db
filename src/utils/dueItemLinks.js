// src/utils/dueItemLinks.js
// Where each "My due items" worklist row opens: the client's section and the
// tab that holds the document. Keys are the check keys of
// src/backend/services/documentationDeadlines.cjs. Tab numbers follow the tab
// order of each section page (read with ?tab= by src/hooks/useTabFromLink.js);
// keep them in step if a section's tabs are reordered.
export const DUE_ITEM_TABS = {
  // Section 1 (Identification): Client Face Sheet, Documents, Referrals, Exit Form, Export
  faceSheet: { section: 1, tab: 0 },
  // Section 2 (Authorization & Signatures) has no tabs
  consentForms: { section: 2 },
  // Section 3: Assessment Face Sheet, Bio-Social, Mental Health, Re-Assessment, Archive
  assessmentPlan: { section: 3, tab: 0 },
  bioSocial: { section: 3, tab: 1 },
  mentalHealth: { section: 3, tab: 2 },
  reassessment: { section: 3, tab: 3 },
  // Section 4: Timeline, Notes, Care Plan, Archive
  encounterNotes: { section: 4, tab: 1 },
  carePlan: { section: 4, tab: 2 },
  // Section 5: Main, Face Sheet, Nursing Screening, Nursing Assessment, Progress Notes,
  // Observation Record, Nursing IDT, Provider IDT, Discharge Plan, Nursing Archive
  medFaceSheet: { section: 5, tab: 1 },
  nursingScreening: { section: 5, tab: 2 },
  nursingAssessment: { section: 5, tab: 3 },
  progressNotes: { section: 5, tab: 4 },
  observationRecord: { section: 5, tab: 5 },
  nursingIdt: { section: 5, tab: 6 },
  providerIdt: { section: 5, tab: 7 },
  // Section 6: Case Manager IDT Note, Miscellaneous Documentation, Personal Inventory
  caseManagerIdt: { section: 6, tab: 0 },
};

// /Section<n>/<clientID>[?tab=<i>]. Unknown keys (e.g. a new backend source)
// open the section the item names.
export const dueItemHref = (item) => {
  const target = DUE_ITEM_TABS[item.checkKey] || {};
  const section = target.section ?? item.section ?? 1;
  const tab = target.tab ?? item.tab;
  return `/Section${section}/${encodeURIComponent(item.clientID)}${tab !== undefined && tab !== null ? `?tab=${tab}` : ''}`;
};
