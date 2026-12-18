// Add Biometric, in two steps, and Edit Biometric.
// Step 1, the picker the dialog opens on: a search box over the measures, the "Recently used" and "All measures"
// tabs with a disabled "Custom measure" action on the right, and a bordered panel that lists the measures. Under
// Recently used each measure shows its latest reading, from one morselog.biometrics.list read of the 92 days up to
// the day. Step 2, the form of the chosen measure: its values, unit, date and time, and its recent readings; Back
// returns to the picker. Editing a reading, Add weight on Targets and a direct ?add=biometric&kind=… open step 2 at
// once. The tab, the search and the measure are kept in the page query (?add=biometric&tab=all&q=…&kind=…), so a
// reload reopens the same step. Plausibility is the App's rule: an implausible value comes back as
// implausible_value and is shown inline; nothing is stored.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select, confirm} from '../dialog.js';
import {setQuery} from '../router.js';
import {BIO_KINDS, GLUCOSE_CONTEXT, NOT_OFFERED, errorText} from '../meta.js';
import {num, instant, localParts, localInstant, dateMedium, addDays} from '../format.js';

const FIELDS = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic', 'pulse'], glucose: ['glucose']};
const LABEL = {weight: 'Weight', systolic: 'Systolic', diastolic: 'Diastolic', pulse: 'Pulse (optional)', glucose: 'Glucose'};
// The second line of a measure on the All measures tab, and the other words the search box finds it by.
const ABOUT = {
  weight: 'Body weight, in kg or lb',
  blood_pressure: 'Systolic and diastolic in mmHg, pulse optional',
  glucose: 'In mg/dL or mmol/L, fasting or before or after a meal'
};
const WORDS = {weight: 'body scale kg lb', blood_pressure: 'bp systolic diastolic pulse heart mmhg', glucose: 'sugar mg/dl mmol/l'};
const TABS = [['recent', 'Recently used'], ['all', 'All measures']];
const DAYS = 92;   // the longest range morselog.biometrics.list reads
const kindOf = id => BIO_KINDS.find(k => k.id === id);

function readingText(b) {
  const v = b.values;
  if (b.kind === 'weight') return num(v.weight, 1) + ' ' + b.unit;
  if (b.kind === 'blood_pressure') return v.systolic + '/' + v.diastolic + ' mmHg' + (v.pulse ? ', pulse ' + v.pulse : '');
  const c = GLUCOSE_CONTEXT.find(x => x[0] === b.context);
  return num(v.glucose, 1) + ' ' + b.unit + (c ? ', ' + c[1].toLowerCase() : '');
}
// Every word typed must appear in the measure's name or its other words ("pres", "bp", "sugar", "kg").
function matches(kind, query) {
  const hay = (kind.name + ' ' + WORDS[kind.id]).toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}

export function openBiometric({date, reading, refresh, kind, tab, query = '', syncUrl = true}) {
  if (document.querySelector('dialog.modal-bio')) return;
  const editing = !!reading;
  const m = modal({title: editing ? 'Edit Biometric' : 'Add Biometric', cls: 'modal-bio', subtitle: editing ? instant(reading.taken_at) : dateMedium(date)});
  const state = {kind: editing ? reading.kind : (kindOf(kind) ? kind : null), tab: tab === 'all' ? 'all' : 'recent', query: String(query || '').trim(),
    readings: null, failed: null};
  const w = writer(m, {reload: () => refresh()});

  // ---- step 1: the picker ----
  const search = h('input', {type: 'search', class: 'search-input', placeholder: 'Find a measure…', 'aria-label': 'Search measures', value: state.query, autocomplete: 'off'});
  search.addEventListener('input', () => { state.query = search.value.trim(); remember(); drawList(); });
  // Enter opens the first measure shown. Escape clears a search first (and only then closes the dialog), the same
  // way every time rather than as the browser's own search box decides.
  search.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && search.value) {
      ev.preventDefault();
      search.value = ''; state.query = ''; remember(); drawList();
      return;
    }
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const first = panel.querySelector('.measure-row');
    if (first) first.click();
  });
  const tabs = h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Measures'}, TABS.map(([id, label]) =>
    h('button', {type: 'button', role: 'tab', class: 'tab', id: 'bio-tab-' + id, dataset: {tab: id}, 'aria-controls': 'bio-panel',
      onclick: () => { state.tab = id; remember(); drawList(); }}, label)));
  const custom = h('div', {class: 'bio-custom'},
    h('span', {class: 'later-note', id: 'bio-custom-off'}, NOT_OFFERED),
    h('button', {type: 'button', class: 'link-btn', disabled: true, title: NOT_OFFERED, 'aria-describedby': 'bio-custom-off'},
      icon('lock', 'icon inline-icon'), 'CUSTOM MEASURE'));
  const panel = h('div', {class: 'bio-panel', id: 'bio-panel', role: 'tabpanel'});
  const picker = h('div', {class: 'bio-picker'},
    h('div', {class: 'search-box bio-search'}, icon('search', 'icon search-icon'), search),
    h('div', {class: 'bio-tabrow'}, tabs, custom),
    panel);

  const row = (k, detail) => h('li', {}, h('button', {type: 'button', class: 'measure-row', dataset: {kind: k.id}, onclick: () => choose(k.id)},
    icon(k.icon, 'measure-icon'),
    h('span', {class: 'measure-text'}, h('span', {class: 'measure-name'}, k.name), h('span', {class: 'measure-detail'}, detail)),
    icon('chevron-right', 'icon measure-go')));
  const empty = (text, offerAll) => h('div', {class: 'measure-empty'}, h('p', {class: 'detail-empty'}, text),
    offerAll ? h('button', {type: 'button', class: 'btn btn-small', onclick: () => { state.tab = 'all'; remember(); drawList(); }}, 'Show all measures') : null);
  // The latest reading of each measure in the list read, newest first.
  function recentlyUsed() {
    const latest = new Map();
    for (const b of state.readings) latest.set(b.kind, b);   // the list is oldest first
    return [...latest.values()].sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at));
  }

  function drawList() {
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.tab === state.tab));
    panel.setAttribute('aria-labelledby', 'bio-tab-' + state.tab);
    const q = state.query;
    if (state.tab === 'all') {
      const shown = BIO_KINDS.filter(k => matches(k, q));
      clear(panel, shown.length ? h('ul', {class: 'measure-list'}, shown.map(k => row(k, ABOUT[k.id]))) : empty('No measure matches “' + q + '”.', false));
      return;
    }
    if (state.failed) { clear(panel, h('p', {class: 'inline-error measure-empty', dataset: {code: state.failed.code || 'error'}}, errorText(state.failed))); return; }
    if (!state.readings) { clear(panel, empty('Loading recent readings…', false)); return; }
    const used = recentlyUsed();
    if (!used.length) { clear(panel, empty('No readings in the ' + DAYS + ' days up to this day.', true)); return; }
    const shown = used.filter(b => matches(kindOf(b.kind), q));
    clear(panel, shown.length ? h('ul', {class: 'measure-list'}, shown.map(b => row(kindOf(b.kind), readingText(b) + ' · ' + instant(b.taken_at))))
      : empty('No recently used measure matches “' + q + '”.', true));
  }

  // ---- step 2: the form ----
  const inputs = {};
  const at = editing ? localParts(reading.taken_at) : {date, time: '08:00'};
  const dateIn = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: at.date});
  const timeIn = h('input', {type: 'time', class: 'time-input', 'aria-label': 'Time', value: at.time});
  const unitSel = h('select', {'aria-label': 'Unit', class: 'unit-select'});
  const ctxSel = select(GLUCOSE_CONTEXT, editing && reading.context ? reading.context : 'fasting', {'aria-label': 'Context'});
  const form = h('div', {class: 'bio-form'});
  const recent = h('div', {class: 'bio-recent'});
  const back = editing ? null : h('button', {type: 'button', class: 'link-btn bio-back', onclick: () => toPicker()}, icon('chevron-left', 'icon inline-icon'), 'Back');
  const formStep = h('div', {class: 'bio-step'}, back ? h('div', {class: 'bio-back-row'}, back) : null, form,
    editing ? h('p', {class: 'form-note'}, reading.source === 'device' ? 'Imported from ' + (reading.device_label || 'a device') + '.' : 'Entered by hand.') : recent);

  function drawForm() {
    const k = kindOf(state.kind);
    clear(unitSel, k.units.map(u => h('option', {value: u}, u)));
    unitSel.value = editing ? reading.unit : k.units[0];
    for (const f of Object.keys(inputs)) delete inputs[f];
    const fields = FIELDS[state.kind].map(f => {
      inputs[f] = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': LABEL[f].replace(' (optional)', ''),
        value: editing && reading.values[f] !== undefined ? String(reading.values[f]) : ''});
      return field(LABEL[f], inputs[f]);
    });
    clear(form,
      h('div', {class: 'bio-kind'}, icon(k.icon, 'food-icon-lg'), h('h3', {class: 'fd-name'}, k.name)),
      h('div', {class: 'fd-form'}, fields, field('Unit', unitSel), state.kind === 'glucose' ? field('Context', ctxSel) : null),
      h('div', {class: 'fd-form'}, field('Date', dateIn), field('Time', timeIn)));
    if (!editing) drawRecent();
    inputs[FIELDS[state.kind][0]].focus();
  }

  function drawRecent() {
    const k = kindOf(state.kind);
    const head = h('h4', {class: 'mini-title'}, 'Recent readings');
    if (state.failed) { clear(recent, head, h('p', {class: 'inline-error', dataset: {code: state.failed.code || 'error'}}, errorText(state.failed))); return; }
    if (!state.readings) { clear(recent, head, h('p', {class: 'detail-empty'}, 'Loading recent readings…')); return; }
    const list = state.readings.filter(b => b.kind === k.id).slice(-6).reverse();
    clear(recent, head, list.length ? h('ul', {class: 'recent-list'}, list.map(b =>
      h('li', {}, h('span', {class: 'recent-when'}, instant(b.taken_at)), h('span', {class: 'recent-value'}, readingText(b)),
        b.source === 'device' ? h('span', {class: 'badge badge-info'}, b.device_label || 'device') : null)))
      : h('p', {class: 'detail-empty'}, 'No ' + k.name.toLowerCase() + ' readings in the ' + DAYS + ' days up to this day.'));
  }

  // ---- steps, the URL and the buttons ----
  const addBtn = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => save()}, editing ? 'SAVE' : 'ADD TO DIARY');
  function remember() {
    if (!editing && syncUrl) setQuery({add: 'biometric', tab: state.tab === 'all' ? 'all' : '', q: state.query, kind: state.kind || ''});
  }
  function show() {
    const picking = !state.kind;
    picker.hidden = !picking;
    formStep.hidden = picking;
    m.el.dataset.step = picking ? 'picker' : 'form';
    addBtn.disabled = picking;
    if (picking) addBtn.title = 'Choose a measure first'; else addBtn.removeAttribute('title');
    remember();
  }
  function choose(id) {
    state.kind = id;
    m.clearError(); m.clearConflict();
    show();
    drawForm();
  }
  function toPicker() {
    state.kind = null;
    m.clearError(); m.clearConflict();
    show();
    drawList();
    search.focus();
  }

  function values() {
    const out = {};
    for (const [f, el] of Object.entries(inputs)) if (el.value !== '') out[f] = Number(el.value);
    return out;
  }

  async function save() {
    if (!state.kind) return;
    const v = values(), taken = localInstant(dateIn.value, timeIn.value || '00:00');
    if (!editing) {
      const args = {kind: state.kind, taken_at: taken, unit: unitSel.value, ...v};
      if (state.kind === 'glucose') args.context = ctxSel.value;
      return w.submit('biometrics.add', args, async r => {
        m.close(); toast('Added ' + kindOf(r.reading.kind).name.toLowerCase() + ': ' + readingText(r.reading)); await refresh();
      });
    }
    const args = {reading_id: reading.id};
    if (localParts(reading.taken_at).date !== dateIn.value || localParts(reading.taken_at).time !== timeIn.value) args.taken_at = taken;
    if (unitSel.value !== reading.unit) args.unit = unitSel.value;
    for (const [f, x] of Object.entries(v)) if (x !== reading.values[f] || args.unit) args[f] = x;
    if (state.kind === 'glucose' && ctxSel.value !== reading.context) args.context = ctxSel.value;
    if (Object.keys(args).length === 1) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    return w.submit('biometrics.update', args, async r => {
      m.close(); toast('Saved ' + kindOf(r.reading.kind).name.toLowerCase() + ': ' + readingText(r.reading)); await refresh();
    });
  }

  m.body.append(editing ? null : picker, formStep);
  m.foot.append(editing ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (!await confirm({title: 'Delete this reading?', text: readingText(reading) + ' on ' + instant(reading.taken_at) + ' will be removed.', yes: 'Delete', danger: true})) return;
    await w.submit('biometrics.delete', {reading_id: reading.id}, async () => { m.close(); toast('Reading deleted'); await refresh(); });
  }}, icon('trash', 'icon inline-icon'), 'DELETE') : null, h('span', {class: 'spacer'}),
  h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), addBtn);
  if (!editing && syncUrl) m.onclose = () => setQuery({});

  show();
  if (state.kind) drawForm(); else { drawList(); search.focus(); }
  // One read serves both steps: the picker's latest readings and the form's recent readings.
  if (!editing) {
    read('biometrics.list', {from: addDays(date, -(DAYS - 1)), to: date})
      .then(r => { state.readings = r.readings; }, e => { state.failed = e; })
      .then(() => { if (!m.open) return; drawList(); if (state.kind) drawRecent(); });
  }
  return m;
}
