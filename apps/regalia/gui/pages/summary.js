// The application read back section by section: on Confirm & Submit (with links to fix a gap) and on the submission view.
import {el, dateLong, fileLink, EMBARGO} from '../lib.js';
import {STEPS, PERSONAL, LICENSES, INFORMATION, FILES, words, embargoName} from '../fields.js';

export function summarySections(ctx, a, {fix = false} = {}) {
  const gap = (section, field) => fix && a.missing.some(m => m.section === section && m.field === field);
  const line = (label, value, step, missing, name) => el('div', {class: 'form-line', 'data-summary': name || false}, el('dt', {class: missing ? 'danger' : false}, label + ':'), el('dd', {},
    missing ? el('a', {href: '/submission/step/' + step, 'data-link': true, class: 'fix', 'data-fix': name}, '[fix]') : null, (Array.isArray(value) ? value : [value]).map(v => el('span', {class: 'line'}, v))));
  const section = (step, rows) => el('section', {class: 'read-back', 'data-section': step.section}, el('h3', {}, step.name,
    fix ? el('a', {href: '/submission/step/' + step.n, 'data-link': true, class: 'step-link', 'aria-label': 'Go to ' + step.name}, '✎') : null), el('hr'), el('dl', {}, rows));
  const m = a.submitted_version && !fix ? {...a.manuscript, version_id: a.submitted_version.version_id, number: a.submitted_version.number} : a.manuscript;
  const file = m ? ctx.status.versions.find(v => v.version_id === m.version_id) : null;
  return el('div', {class: 'read-backs', 'data-testid': 'read-back'},
    section(STEPS[0], PERSONAL.map(([f, label]) => line(label, words(a, 'personal', f, dateLong), 1, gap('personal', f), f))),
    section(STEPS[1], LICENSES.map(([f, label]) => line(label, words(a, 'licenses', f), 2, gap('licenses', f), f))),
    section(STEPS[2], INFORMATION.flatMap(([f, label]) => f !== 'embargo_months' ? [line(label, words(a, 'information', f, dateLong), 3, gap('information', f), f)] : [
      line('Embargo (Selected)', embargoName(a.information.embargo_months), 3, gap('information', f), f),
      line('Alternative Options (Not Selected)', Object.keys(EMBARGO).map(Number).filter(x => x !== a.information.embargo_months).map(embargoName))])),
    section(STEPS[3], [line('Manuscript in PDF', file ? fileLink(ctx, file.document_id, file.number, file.filename) : '', 4, gap('files', 'manuscript'), 'manuscript'),
      ...FILES.map(([type, label]) => line(label, a.attachments.filter(x => x.type === type && !x.removed_at).map(x => fileLink(ctx, x.document_id, 1, x.filename)), 4, false, type))]));
}
