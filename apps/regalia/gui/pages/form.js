// The application form (/submission/step/1 to /4) and Confirm & Submit (/submission/step/5). A field is saved when it
// is left, through regalia.application.update; the page holds no draft of its own. After the first submission the form
// is closed and these addresses lead to the submission view.
import {el, accepting, bytes, dayShort, dateLong, dropzone, fileLink, isEmpty, pdfImage, EMBARGO} from '../lib.js';
import {STEPS, PERSONAL, LICENSES, INFORMATION, FILES, semesters} from '../fields.js';
import {summarySections} from './summary.js';

const NOTES = {
  1: ['Write your name as it stands on your title page.', 'Use the degree and major that are printed on your title page.', 'The permanent address is where the office can reach you after you graduate. If you live elsewhere now, add a current address.'],
  3: ['The graduation semester is the one in which your degree is awarded.', 'Enter one keyword or subject in each field.', 'The committee and the defense date come from your degree record. Changes go through the committee and defense requests.',
    'The embargo here is your plan. You confirm it with the final deposit.'],
  4: ['The manuscript is one PDF. Uploading a new file adds a version; earlier versions are kept.', 'Extra files can be PDF or plain text. Each file can be up to 16 KB.']
};
const INSTRUCTIONS = {
  1: ['Check your personal information. Some of it was filled in from your degree record.', 'Fields marked with an asterisk are required. Each field is saved when you leave it.'],
  2: ['Read both agreements. You need to accept them before you can submit.'],
  3: ['Describe your dissertation. The title and abstract should match the manuscript.'],
  4: ['Upload the manuscript here. You can also add files that belong to the dissertation.']
};

export default async function formPage(ctx, n) {
  const [s, f] = await ctx.read([['regalia.status.get'], ['regalia.application.get']]);
  ctx.status = s;
  let a = f.application;
  if (!a) return ctx.redirect('/submission/new');
  if (a.status !== 'in_progress') return ctx.redirect('/submission/view');
  const writable = ctx.can('regalia.application.update');
  let queue = Promise.resolve();
  // Save one field. Saves run one after another, each at the version the one before it returned.
  function save(section, field, value, box) {
    queue = queue.then(async () => {
      if (JSON.stringify(section === 'licenses' ? a.licenses[field] !== null : a[section][field]) === JSON.stringify(value)) { note(box); return; }
      try { a = (await ctx.write('regalia.application.update', {[section]: {[field]: value}})).application; note(box, 'saved'); }
      catch (e) { note(box, 'error', e.code === 'invalid_arguments' ? box.dataset.hint || 'This value cannot be saved. Check its length and form.' : ctx.explain(e), e.code); }
    });
    return queue;
  }
  function note(box, kind, text, code) {
    const out = box.querySelector('.field-note'); box.classList.toggle('is-saved', kind === 'saved'); box.classList.toggle('has-error', kind === 'error');
    out.textContent = kind === 'error' ? text : ''; out.dataset.code = code || '';
  }
  async function leave(href) { await queue; const bad = document.querySelector('.field.has-error'); if (bad) { bad.scrollIntoView({block: 'center'}); bad.querySelector('input,textarea,select')?.focus(); return; } await ctx.navigate(href); }

  const nav = el('nav', {class: 'step-nav', 'aria-label': 'Submission steps'}, el('ul', {},
    [...STEPS.map(x => [x.n, x.n + '. ' + x.name, true]), [5, 'Confirm & Submit', false]].map(([k, label, arrow]) => el('li', {}, el('button', {type: 'button', class: 'step' + (k === n ? ' active' : ''),
      'aria-current': k === n ? 'step' : false, 'data-step-nav': String(k), onclick: () => leave('/submission/step/' + k)}, el('span', {}, label), arrow ? el('span', {class: 'step-arrow', 'aria-hidden': 'true'}, '➜') : null)))));
  const head = [el('h1', {}, 'Submission (' + s.university.graduate_office + ')'), el('hr'), accepting(s), nav,
    writable ? null : el('div', {class: 'alert alert-warn', 'data-testid': 'read-only'}, 'Your access in this session is read-only, so the form cannot be changed.')];

  if (n === 5) return {title: 'Confirm & Submit', node: el('section', {class: 'page form-page'}, head, el('hr'), confirm())};

  const next = STEPS[n], fields = n === 1 ? PERSONAL.map(x => field('personal', x)) : n === 2 ? LICENSES.map(license) : n === 3 ? INFORMATION.map(x => field('information', x)) : files();
  return {title: STEPS[n - 1].name, node: el('section', {class: 'page form-page'}, head,
    el('div', {class: 'instructions'}, el('h2', {class: 'h4'}, 'Instructions:'), INSTRUCTIONS[n].map(t => el('p', {}, t))), el('hr'),
    el('div', {class: 'form-columns' + (NOTES[n] ? '' : ' wide')}, el('div', {class: 'form-main'}, el('ul', {class: 'fields'}, fields)),
      NOTES[n] ? el('div', {class: 'form-notes'}, el('ul', {}, NOTES[n].map(t => el('li', {class: 'sticky'}, el('span', {class: 'info', 'aria-hidden': 'true'}, 'i'), el('p', {}, t))))) : null),
    el('div', {class: 'form-next'}, el('button', {type: 'button', class: 'btn btn-default', 'data-action': 'continue', onclick: () => leave('/submission/step/' + (n + 1))}, next ? 'Continue to ' + next.name : 'Continue to Review')))};

  // ---- Fields ------------------------------------------------------------------------------------
  function shell(name, label, required, control, hint) {
    return el('li', {class: 'field', 'data-field': name, 'data-hint': hint || false}, el('span', {class: 'field-label' + (required ? ' required' : ''), id: 'label-' + name}, (required ? '*' : '') + label + ':'),
      el('div', {class: 'field-control'}, control, el('p', {class: 'field-note field-error', role: 'alert'})));
  }
  function group(...parts) { return el('div', {class: 'input-group'}, parts, el('span', {class: 'addon', 'aria-hidden': 'true'}, 'i')); }
  function field(section, [name, label, kind, required, hint, options]) {
    const value = kind === 'record' ? null : a[section][name], common = {'aria-labelledby': 'label-' + name, name, disabled: !writable};
    const on = get => ({onchange: e => save(section, name, get(e.target), e.target.closest('.field'))});
    if (kind === 'record') {
      const text = name === 'account_email' ? a.account_email : name === 'defense_date' ? (a.defense_date ? dateLong(a.defense_date) : 'Not scheduled yet')
        : name === 'chair' ? (a.chair ? a.chair.name + ', ' + a.chair.email : 'No committee is approved yet') : a.members.length ? a.members.map(m => el('span', {class: 'line'}, m.name + ', ' + m.email)) : 'No committee is approved yet';
      return shell(name, label, false, el('div', {class: 'record'}, text));
    }
    if (kind === 'area') return shell(name, label, required, group(el('textarea', {...common, rows: name === 'abstract' ? 6 : 2, value, ...on(t => t.value.trim())})), hint);
    if (kind === 'select' || kind === 'semester') {
      const list = kind === 'semester' ? [...new Set([value, ...semesters(s.term.name)].filter(Boolean))] : options;
      return shell(name, label, required, group(el('select', {...common, ...on(t => t.value)}, required ? null : el('option', {value: ''}, ''), list.map(o => el('option', {value: o, selected: o === value}, o)))));
    }
    if (kind === 'list') return shell(name, label, required, listField(section, name, value, common));
    if (kind === 'published') return published(section, name, label, value, common);
    if (kind === 'embargo') return shell(name, label, required, el('div', {class: 'radio-cards', role: 'radiogroup', 'aria-labelledby': 'label-' + name}, Object.entries(EMBARGO).map(([m, [title, text]]) =>
      el('label', {class: 'radio-card'}, el('input', {type: 'radio', name, value: m, checked: String(value) === m, disabled: !writable, ...on(t => Number(t.value))}), el('span', {class: 'radio-text'}, el('strong', {}, title), el('span', {}, text))))));
    return shell(name, label, required, group(el('input', {...common, type: kind, value, ...on(t => t.value.trim())})), hint);
  }
  function listField(section, name, value, common) {
    const box = el('div', {class: 'list-field'});
    const send = () => save(section, name, [...box.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean), box.closest('.field'));
    const line = v => {
      const r = el('div', {class: 'list-line'}, el('div', {class: 'input-group'}, el('input', {...common, type: 'text', maxlength: 80, value: v, onchange: send}),
        el('button', {type: 'button', class: 'addon addon-btn', disabled: !writable, 'aria-label': 'Remove', 'data-action': 'remove-line', onclick: () => { r.remove(); if (!box.querySelector('.list-line')) box.prepend(line('')); send(); }}, '×')));
      return r;
    };
    const add = el('button', {type: 'button', class: 'btn btn-primary btn-sm add-line', disabled: !writable, 'aria-label': 'Add another', 'data-action': 'add-line', onclick: () => {
      if (box.querySelectorAll('.list-line').length >= 12) return; const l = line(''); box.insertBefore(l, add); l.querySelector('input').focus(); }}, '+');
    box.append(...(value.length ? value : ['']).map(line), add);
    return box;
  }
  function published(section, name, label, value, common) {
    const area = el('textarea', {...common, rows: 2, value, hidden: !value, placeholder: 'Name the chapters and where they were published.', onchange: e => save(section, name, e.target.value.trim(), e.target.closest('.field'))});
    const box = el('input', {type: 'checkbox', checked: !!value, disabled: !writable, onchange: e => { area.hidden = !e.target.checked; if (e.target.checked) area.focus(); else { area.value = ''; save(section, name, '', e.target.closest('.field')); } }});
    return shell(name, label, false, el('div', {}, el('label', {class: 'check'}, box, el('span', {}, 'Part of this dissertation has been published before, for example as a journal article or a book chapter.')), area));
  }
  function license([name, label, agree, text]) {
    return shell(name, label, true, el('div', {}, el('div', {class: 'well', tabindex: '0'}, text.map(t => el('p', {}, t))),
      el('label', {class: 'check'}, el('input', {type: 'checkbox', name, checked: a.licenses[name] !== null, disabled: !writable, onchange: e => save('licenses', name, e.target.checked, e.target.closest('.field'))}), el('span', {}, agree))));
  }
  // ---- Files -------------------------------------------------------------------------------------
  function files() {
    const m = a.manuscript, reload = () => ctx.navigate('/submission/step/4', {replace: true}), canAdd = ctx.can('regalia.document.add');
    const current = m ? el('div', {class: 'file-card', 'data-testid': 'manuscript'}, el('img', {src: '/img/pdf.png', alt: '', width: 40, height: 50}), el('div', {class: 'file-lines'},
      el('strong', {}, fileLink(ctx, m.document_id, m.number, m.filename)), el('small', {}, 'Version ' + m.number), el('small', {}, bytes(m.bytes) + ' · added ' + dayShort(m.added_at)))) : null;
    return [shell('manuscript', 'Manuscript in PDF', true, dropzone({ctx, pdfOnly: true, disabled: !canAdd, reason: 'Read-only', current, testid: 'drop-manuscript', uploadLabel: m ? 'Upload as version ' + (m.number + 1) : 'Upload',
      onUpload: async file => { await ctx.write('regalia.document.add', m ? {id: m.document_id, file} : {title: a.information.title || 'Dissertation', kind: 'dissertation', file}); ctx.toast('Manuscript uploaded.'); await reload(); }})),
    ...FILES.map(([type, label, about]) => {
      const list = a.attachments.filter(x => x.type === type && !x.removed_at);
      const table = list.length ? el('table', {class: 'file-table', 'data-testid': 'files-' + type}, el('thead', {}, el('tr', {}, ['File', 'Size', 'Delete'].map(h => el('th', {}, h)))), el('tbody', {}, list.map(x => el('tr', {},
        el('td', {}, fileLink(ctx, x.document_id, 1, x.filename)), el('td', {class: 'nowrap'}, bytes(x.bytes)), el('td', {}, el('button', {type: 'button', class: 'btn-link', disabled: !writable, 'data-action': 'remove-file', 'aria-label': 'Delete ' + x.filename,
          onclick: async () => { try { await ctx.write('regalia.application.remove_file', {document_id: x.document_id}); ctx.toast('File removed.'); await reload(); } catch (e) { ctx.toast(ctx.explain(e), true); } }}, 'Delete')))))) : el('p', {class: 'hint'}, about);
      return shell(type, label, false, dropzone({ctx, disabled: !ctx.can('regalia.application.add_file'), reason: 'Read-only', current: table, testid: 'drop-' + type,
        onUpload: async file => { await ctx.write('regalia.application.add_file', {type, file}); ctx.toast('File added.'); await reload(); }}));
    })];
  }
  // ---- Confirm & Submit --------------------------------------------------------------------------
  function confirm() {
    const why = a.submit_blocked, allowed = ctx.can('regalia.application.submit'), error = el('div', {class: 'alert alert-error', role: 'alert', hidden: true, 'data-testid': 'submit-error'});
    const button = el('button', {type: 'button', class: 'btn btn-primary', disabled: !!why || !allowed, 'data-action': 'submit-application', onclick: async () => {
      button.disabled = true; error.hidden = true;
      try { await ctx.write('regalia.application.submit', {version_id: a.manuscript.version_id}); await ctx.navigate('/submission/complete'); }
      catch (e) { error.textContent = 'Not submitted. ' + ctx.explain(e); error.dataset.code = e.code || 'error'; error.hidden = false; button.disabled = e.code === 'stale_version'; }
    }}, 'Confirm & Submit');
    return el('div', {class: 'confirm-page'}, el('h1', {}, 'Confirm & Submit'), el('h2', {class: 'h3'}, 'Instructions:'),
      el('p', {}, 'Check everything below. Submitting sends the manuscript to format review and closes this form; later changes to the form go through the graduate office.'),
      summarySections(ctx, a, {fix: true}), el('h2', {class: 'h3'}, 'Warning:'),
      el('p', {}, 'After you press “Confirm & Submit” you cannot change the form. If the reviewer asks for corrections, you can replace the manuscript.'), error,
      why || !allowed ? el('p', {class: 'hint blocked', 'data-testid': 'submit-reason'}, allowed ? why.message : 'Your access in this session does not allow submitting.') : null,
      el('div', {class: 'form-next'}, button));
  }
}
