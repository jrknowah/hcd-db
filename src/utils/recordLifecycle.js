// Submit-and-lock and soft delete for Section 3 and Section 6 records (IDT
// case manager notes, re-assessments, Bio-Social, misc documents). The
// backend (src/backend/utils/recordLifecycle.js) enforces every rule; this
// file only calls it and decides what to show.
//
// - Save Progress keeps a record a draft; Submit locks it.
// - Only IT Admin / Level 1 can unlock a submitted record or delete it.
// - Deletes are soft and always need a reason (at least 5 characters).
import { httpError } from './section5Lock';

export { canUnlockSection5Records as canUnlockRecords, errorMessage } from './section5Lock';

const API_BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const MIN_REASON_LENGTH = 5;

// Records from before this feature have no status; the backend treats a
// missing status as submitted, and so does this.
export const isRecordSubmitted = (record) =>
  record?.locked === true || (!!record && record.locked !== false && record.submissionStatus !== 'draft');

// JSON request to the backend; throws an Error with the server's message
// (e.g. the 409 RECORD_LOCKED text)
export async function lifecycleRequest(method, path, body) {
  const response = await fetch(`${API_BASE_URL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw await httpError(response);
  return response.json();
}

const enc = encodeURIComponent;

// Unlock / soft delete per record type
export const unlockIdtCaseManagerNote = (idtCMID, reason) =>
  lifecycleRequest('POST', `/idt-case-manager/${enc(idtCMID)}/unlock`, { reason });
export const deleteIdtCaseManagerNote = (idtCMID, reason) =>
  lifecycleRequest('DELETE', `/idt-case-manager/${enc(idtCMID)}`, { reason });

export const unlockReassessment = (reassessmentID, reason) =>
  lifecycleRequest('POST', `/reassessment/record/${enc(reassessmentID)}/unlock`, { reason });

export const unlockBioSocial = (clientID, reason) =>
  lifecycleRequest('POST', `/bio-social/${enc(clientID)}/unlock`, { reason });

// Misc documents (blob-backed): register, submit, unlock, delete, list states
export const fetchMiscDocumentRecords = (clientID) =>
  lifecycleRequest('GET', `/misc-documents/${enc(clientID)}/records`);
export const registerMiscDocument = (clientID, document) =>
  lifecycleRequest('POST', `/misc-documents/${enc(clientID)}/register`, document);
export const submitMiscDocument = (documentID) =>
  lifecycleRequest('POST', `/misc-documents/${enc(documentID)}/submit`, {});
export const unlockMiscDocument = (documentID, reason) =>
  lifecycleRequest('POST', `/misc-documents/${enc(documentID)}/unlock`, { reason });
export const deleteMiscDocument = (documentID, reason) =>
  lifecycleRequest('DELETE', `/misc-documents/${enc(documentID)}`, { reason });
