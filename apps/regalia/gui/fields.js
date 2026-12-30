// What the application form asks for, in Vireo's order. Used by the form steps, the confirm step and the submission view.
import {EMBARGO, isEmpty} from './lib.js';

export const PHONE_HINT = 'Enter a phone number such as 312-555-0148.';
export const STEPS = [
  {n: 1, name: 'Personal Information', section: 'personal'},
  {n: 2, name: 'License Agreement', section: 'licenses'},
  {n: 3, name: 'Document Information', section: 'information'},
  {n: 4, name: 'File Upload', section: 'files'}
];
// [field, label, kind, required, hint for a refused value]
export const PERSONAL = [
  ['first_name', 'First Name', 'text', true], ['middle_name', 'Middle Name', 'text'], ['last_name', 'Last Name', 'text', true],
  ['account_email', 'Email', 'record'], ['orcid', 'ORCID', 'text', false, 'An ORCID looks like 0000-0002-1825-0097.'], ['school', 'School', 'text'], ['college', 'College', 'text', true],
  ['program', 'Program', 'text'], ['department', 'Department', 'text', true], ['degree', 'Degree', 'text', true], ['major', 'Major', 'text', true],
  ['permanent_phone', 'Permanent Phone', 'tel', true, PHONE_HINT], ['permanent_address', 'Permanent Address', 'area', true],
  ['permanent_email', 'Permanent Email', 'text', true, 'Enter an email address such as name@mail.example.'], ['current_phone', 'Current Phone', 'tel', false, PHONE_HINT], ['current_address', 'Current Address', 'area']
];
export const LICENSES = [
  ['repository', 'License Agreement', 'By checking here, you agree to the license above.', [
    'You give the university a non-exclusive right to keep, copy and share your dissertation in its digital library, in any format and without an end date. You keep the copyright and may publish the work elsewhere.',
    'You confirm that the work is your own, that you hold the rights to everything in it or have permission to use it, and that it does not reveal private information about anyone.',
    'If you choose an embargo, the full text stays closed until it ends. The title, your name and the abstract are public from the day the work is released.']],
  ['database', 'Database Publication', 'By checking here, you agree to publication in the dissertation database.', [
    'You allow the graduate office to send the dissertation, its abstract and its keywords to a national dissertation database, where libraries and readers can find and order it.',
    'The database follows the embargo recorded with your final deposit. This permission is non-exclusive and does not change your copyright.']]
];
export const INFORMATION = [
  ['title', 'Title', 'text', true], ['semester', 'Graduation Semester', 'semester', true], ['defense_date', 'Defense Date', 'record'], ['type', 'Submission Type', 'select', true, null, ['Dissertation', 'Thesis']],
  ['abstract', 'Abstract', 'area', true], ['keywords', 'Keywords', 'list', true], ['subjects', 'Subjects', 'list', true],
  ['language', 'Language', 'select', false, null, ['English', 'French', 'German', 'Portuguese', 'Spanish']], ['chair', 'Committee Chair', 'record'], ['members', 'Non-Chairing Committee Members', 'record'],
  ['previously_published', 'Previously Published Material', 'published'], ['embargo_months', 'Embargo', 'embargo', true]
];
export const FILES = [
  ['supplemental', 'Supplemental Files', 'Data, tables or appendices published with the dissertation.'],
  ['source', 'Source Files', 'Files the manuscript was made from.'],
  ['administrative', 'Administrative Files', 'Permissions and forms for the graduate office.']
];
export const embargoName = m => m === null ? '' : EMBARGO[m] ? EMBARGO[m][0] : m + ' months';
export function semesters(current) {
  const m = /^(Spring|Summer|Fall) (\d{4})$/.exec(current || ''); if (!m) return [current];
  const names = ['Spring', 'Summer', 'Fall'], out = []; let i = names.indexOf(m[1]), year = Number(m[2]);
  for (let k = 0; k < 4; k++) { out.push(names[i] + ' ' + year); if (++i === 3) { i = 0; year++; } }
  return out;
}
// The value of a field in words, as the confirm step and the submission view print it.
export function words(a, section, field, dateLong) {
  if (field === 'account_email') return a.account_email;
  if (field === 'defense_date') return a.defense_date ? dateLong(a.defense_date) : 'Not scheduled yet';
  if (field === 'chair') return a.chair ? a.chair.name + ' ' + a.chair.email : 'No committee is approved yet';
  if (field === 'members') return a.members.length ? a.members.map(m => m.name + ' ' + m.email) : 'No committee is approved yet';
  const v = a[section][field];
  if (section === 'licenses') return v ? 'yes' : '';
  if (field === 'embargo_months') return embargoName(v);
  return isEmpty(v) ? '' : v;
}
