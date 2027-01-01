// Add Biometric and Edit Biometric. Add starts on a picker: a search box, "Recently used" and "All measures" by category,
// and CUSTOM MEASURE, which opens a small form for a measure of one's own. Choosing a measure opens its form (values, unit,
// date and time) beside its recent readings; Back returns to the picker. Editing a reading, "Add weight" on Targets and a
// direct ?add=biometric&kind=… open the form at once. The tab, search, category and measure are kept in the page query, so
// a reload reopens the same step. The measures come from morselog.measures.list (with the latest reading of each up to the
// day), the recent readings from biometrics.list. What is plausible is the App's rule and its answer is shown in the form.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select, confirm} from '../dialog.js';
import {appWords} from '../forms.js';
import {setQuery} from '../router.js';
import {GLUCOSE_CONTEXT, MEALS, errorText} from '../meta.js';
import {grouped, instant, localParts, localInstant, dateMedium, addDays} from '../format.js';

const LABEL = {weight: 'Weight', systolic: 'Systolic', diastolic: 'Diastolic', pulse: 'Pulse', glucose: 'Glucose'};
const TABS = [['recent', 'MOST RECENT'], ['all', 'BROWSE ALL']];
const CATEGORIES = [['body', 'Body'], ['cardio', 'Cardio'], ['labs', 'Labs'], ['mental', 'Mental']];
const DAYS = 92;   // the longest range morselog.biometrics.list reads
const ICONS = {weight: 'weight', body_fat: 'composition', lean_mass: 'composition', body_water: 'composition', body_temperature: 'temperature', blood_pressure: 'blood-pressure',
  oxygen_saturation: 'lungs', respiratory_rate: 'lungs', vo2_max: 'lungs', steps: 'steps', glucose: 'glucose', sleep: 'sleep', sleep_quality: 'sleep', pain: 'pain'};
const BY_CATEGORY = {body: 'tape', cardio: 'heart', labs: 'lab', mental: 'mood'};

// ---- how a reading (morselog reading view) is written, here and on the diary ----
// Always in the units chosen in Display Settings: the App adds the converted values as `preferred`; the stored reading keeps
// the unit it was entered in. A converted length or temperature has one decimal, like a weight.
const digits = (b, unit) => (/^(kg|lb)$/.test(unit) || (unit !== b.unit && /^(cm|in|°C|°F)$/.test(unit)) ? 1 : 2);
const amount = (value, unit, b) => grouped(value, digits(b, unit)) + (/^[%/]/.test(unit) ? '' : ' ') + unit;
export function readingText(b) {
  const {unit, values: v} = b.preferred;
  if (b.kind === 'blood_pressure') return v.systolic + '/' + v.diastolic + ' mmHg' + (v.pulse ? ' · pulse ' + v.pulse + ' bpm' : '');
  const context = GLUCOSE_CONTEXT.find(([id]) => id === b.context);
  return amount(v.weight ?? v.glucose ?? v.value, unit, b) + (context ? ' · ' + context[1].toLowerCase() : '');
}
export const readingName = b => b.name;
export const readingIcon = b => 'bio-' + (/^cm-/.test(b.kind) ? 'custom' : ICONS[b.kind] || BY_CATEGORY[b.category]);

// Every word typed must appear in the measure's name or its other words ("pres", "bp", "sugar", "kg").
function matches(m, query) {
  const hay = (m.name + ' ' + m.words + (m.custom ? ' custom ' + m.units[0].unit : '')).toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}
function rangeText(m, value, unit) {
  const r = m.units.find(u => u.unit === unit).ranges.find(x => x.value === value), [lo, hi] = [r.minimum, r.maximum].map(x => (x === null ? null : grouped(x, 2)));
  return lo !== null && hi !== null ? lo + ' to ' + hi : lo !== null ? 'At least ' + lo : hi !== null ? 'At most ' + hi : '';
}

export function openBiometric({date, reading, refresh, kind, tab, query = '', syncUrl = true}) {
  if (document.querySelector('dialog.modal-bio')) return;
  const editing = !!reading;
  const m = modal({title: editing ? 'Edit Biometric' : 'Add Biometric', cls: 'modal-bio', subtitle: editing ? instant(reading.taken_at) : dateMedium(date)});
  const state = {step: 'picker', kind: editing ? reading.kind : kind || null, tab: tab === 'all' ? 'all' : 'recent', query: String(query || '').trim(),
    category: (syncUrl && new URLSearchParams(location.search).get('group')) || '', measures: null, failed: null, recent: new Map()};
  const w = writer(m, {reload: () => refresh(), explain: (e, name) => (name.startsWith('measures.') ? appWords(e) : null)});
  const find = id => state.measures.find(x => x.kind === id);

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
  const custom = h('button', {type: 'button', class: 'link-btn', onclick: () => show('custom')}, icon('plus', 'icon inline-icon'), 'ADD CUSTOM BIOMETRIC');
  const chips = h('div', {class: 'bio-chips', role: 'group', 'aria-label': 'Category'}, [['', 'All categories'], ...CATEGORIES].map(([id, label]) =>
    h('button', {type: 'button', class: 'chip', dataset: {category: id}, onclick: () => { state.category = id; remember(); drawList(); }}, label)));
  const panel = h('div', {class: 'bio-panel', id: 'bio-panel', role: 'tabpanel'});
  const picker = h('div', {class: 'bio-picker'},
    h('div', {class: 'search-box bio-search'}, icon('search', 'icon search-icon'), search),
    h('div', {class: 'bio-tabrow'}, tabs, h('div', {class: 'bio-custom'}, custom)), chips, panel);

  const row = (x, detail) => h('li', {}, h('button', {type: 'button', class: 'measure-row', dataset: {kind: x.kind}, onclick: () => choose(x.kind)},
    icon(readingIcon(x), 'measure-icon'),
    h('span', {class: 'measure-text'}, h('span', {class: 'measure-name'}, x.name, x.custom ? h('span', {class: 'badge'}, 'custom') : null), h('span', {class: 'measure-detail'}, detail)),
    icon('chevron-right', 'icon measure-go')));
  const list = rows => h('ul', {class: 'measure-list'}, rows);
  const empty = (text, offerAll) => h('div', {class: 'measure-empty'}, h('p', {class: 'detail-empty'}, text),
    offerAll ? h('button', {type: 'button', class: 'btn btn-small', onclick: () => { state.tab = 'all'; state.category = ''; remember(); drawList(); }}, 'Show all measures') : null);

  function drawList() {
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.tab === state.tab));
    for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.category === state.category));
    chips.hidden = state.tab !== 'all';
    panel.setAttribute('aria-labelledby', 'bio-tab-' + state.tab);
    if (state.failed) { clear(panel, h('p', {class: 'inline-error measure-empty', dataset: {code: state.failed.code || 'error'}}, errorText(state.failed))); return; }
    if (!state.measures) { clear(panel, empty('Loading the measures…')); return; }
    const q = state.query, found = state.measures.filter(x => x.status === 'active' && matches(x, q));
    if (state.tab === 'all') {
      const groups = CATEGORIES.map(([id, label]) => [label, found.filter(x => x.category === id && (!state.category || state.category === id))]).filter(g => g[1].length);
      clear(panel, groups.length ? groups.map(([label, xs]) => [h('h3', {class: 'measure-group'}, label), list(xs.map(x => row(x, x.about + ' · ' + x.units.map(u => u.unit).join(' or '))))])
        : empty('No measure matches “' + q + '”.'));
      return;
    }
    const used = found.filter(x => x.latest).sort((a, b) => Date.parse(b.latest.taken_at) - Date.parse(a.latest.taken_at));
    clear(panel, used.length ? list(used.map(x => row(x, readingText(x.latest) + ' · ' + instant(x.latest.taken_at))))
      : q ? empty('No recently used measure matches “' + q + '”.', true) : empty('No readings up to this day yet.', true));
  }

  // ---- step 2: the form ----
  const inputs = {};
  // A new reading starts at the present time; `now` comes with the measures.
  const at = editing ? localParts(reading.taken_at) : {date, time: ''};
  const dateIn = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: at.date, required: true});
  const timeIn = h('input', {type: 'time', class: 'time-input', 'aria-label': 'Time', value: at.time, required: true});
  const groupSel = select([['', 'Biometrics'], ...MEALS.map(x => [x.id, x.name])], (editing && reading.group) || '', {'aria-label': 'Diary group', class: 'meal-select'});
  const unitSel = h('select', {'aria-label': 'Unit', class: 'unit-select'});
  const ctxSel = select(GLUCOSE_CONTEXT, editing && reading.context ? reading.context : 'fasting', {'aria-label': 'Context'});
  const form = h('div', {class: 'bio-form'});
  const recent = h('div', {class: 'bio-recent'});
  const back = onclick => h('div', {class: 'bio-back-row'}, h('button', {type: 'button', class: 'link-btn bio-back', onclick}, icon('chevron-left', 'icon inline-icon'), 'Back'));
  const formStep = h('div', {class: 'bio-step'}, editing ? null : back(() => toPicker()), form,
    editing ? h('p', {class: 'form-note'}, reading.source === 'device' ? 'Imported from ' + (reading.device_label || 'a device') + '.' : 'Entered by hand.') : recent);

  // What the form of a saved reading starts from: its values in the chosen unit, exact when it was entered in that unit.
  const start = editing ? {unit: reading.preferred.unit, values: reading.preferred.unit === reading.unit ? reading.values
    : Object.fromEntries(Object.entries(reading.preferred.values).map(([f, x]) => [f, Number(x.toFixed(digits(reading, reading.preferred.unit)))]))} : null;

  function drawForm() {
    const x = find(state.kind);
    clear(unitSel, x.units.map(u => h('option', {value: u.unit}, u.unit)));
    unitSel.value = editing ? start.unit : x.preferred_unit;
    for (const f of Object.keys(inputs)) delete inputs[f];
    const hints = [], fields = x.values.map(f => {
      const label = LABEL[f] || x.name, hint = h('span', {class: 'field-hint'});
      hints.push(() => { hint.textContent = rangeText(x, f, unitSel.value); });
      inputs[f] = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': label, value: editing && start.values[f] !== undefined ? String(start.values[f]) : ''});
      return h('label', {class: 'field'}, h('span', {class: 'field-label'}, label + (f === 'pulse' ? ' (optional)' : '')), inputs[f], hint);
    });
    unitSel.onchange = () => hints.forEach(f => f());
    unitSel.onchange();
    clear(form,
      h('div', {class: 'bio-kind'}, icon(readingIcon(x), 'food-icon-lg'), h('div', {}, h('h3', {class: 'fd-name'}, x.name), h('p', {class: 'fd-src'}, x.about))),
      h('div', {class: 'fd-form bio-values'}, fields, field('Unit', unitSel), state.kind === 'glucose' ? field('Context', ctxSel) : null),
      h('div', {class: 'fd-form'}, field('Date', dateIn), field('Time', timeIn), field('Diary group', groupSel)),
      x.custom && x.status === 'active' && !editing ? h('button', {type: 'button', class: 'link-btn', onclick: () => archive(x)}, 'ARCHIVE THIS MEASURE') : null);
    inputs[x.values[0]].focus();
    if (!editing) loadRecent(x);
  }
  function drawRecent(x, readings) {
    const shown = Array.isArray(readings) ? readings.slice(-6).reverse() : null;
    clear(recent, h('h4', {class: 'mini-title'}, 'Recent readings'),
      readings instanceof Error ? h('p', {class: 'inline-error', dataset: {code: readings.code || 'error'}}, errorText(readings))
        : !shown ? h('p', {class: 'detail-empty'}, 'Loading recent readings…')
          : shown.length ? h('ul', {class: 'recent-list'}, shown.map(b => h('li', {}, h('span', {class: 'recent-when'}, instant(b.taken_at)), h('span', {class: 'recent-value'}, readingText(b)),
            b.source === 'device' ? h('span', {class: 'badge badge-info'}, b.device_label || 'device') : null)))
            : h('p', {class: 'detail-empty'}, 'No ' + x.name + ' readings in the ' + DAYS + ' days up to this day.'));
  }
  async function loadRecent(x) {
    drawRecent(x, state.recent.get(x.kind) || (x.latest ? null : []));
    if (state.recent.has(x.kind) || !x.latest) return;
    const readings = await read('biometrics.list', {from: addDays(date, -(DAYS - 1)), to: date, kind: x.kind}).then(r => r.readings, e => e);
    if (Array.isArray(readings)) state.recent.set(x.kind, readings);
    if (m.open && state.kind === x.kind) drawRecent(x, readings);
  }
  async function archive(x) {
    if (!await confirm({title: 'Archive “' + x.name + '”?', text: 'It takes no new readings. The readings you have stay in the diary.', yes: 'Archive'})) return;
    await w.submit('measures.archive', {measure_id: x.kind}, async () => { toast(x.name + ' is archived'); w.form.rebase(); state.measures = state.measures.filter(y => y !== x); toPicker(); });
  }

  // ---- a measure of one's own ----
  const own = {name: h('input', {type: 'text', class: 'text-input', maxlength: '80', 'aria-label': 'Measure name', placeholder: 'For example, Grip Strength'}),
    unit: h('input', {type: 'text', maxlength: '20', class: 'num-input', 'aria-label': 'Measure unit', placeholder: 'kg, cm, /10'}), category: select(CATEGORIES, 'body', {'aria-label': 'Measure category'}),
    minimum: h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Lowest value'}), maximum: h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Highest value'})};
  const customStep = editing ? null : h('div', {class: 'bio-own'}, back(() => toPicker()), h('div', {class: 'bio-kind'}, icon('bio-custom', 'food-icon-lg'),
    h('div', {}, h('h3', {class: 'fd-name'}, 'A measure of your own'), h('p', {class: 'fd-src'}, 'One number with one unit. It then shows up here with the others and can be charted.'))),
  h('div', {class: 'fd-form'}, field('Name', own.name, {cls: 'wide'}), field('Unit', own.unit), field('Category', own.category)),
  h('div', {class: 'fd-form'}, field('Lowest value (optional)', own.minimum), field('Highest value (optional)', own.maximum)),
  h('p', {class: 'form-note'}, 'With a lowest or highest value, a reading outside it is refused, which catches typing mistakes.'));
  async function createOwn() {
    if (!own.name.value.trim() || !own.unit.value.trim()) { m.error({code: 'required', message: 'Give the measure a name and a unit.'}); (own.name.value.trim() ? own.unit : own.name).focus(); return; }
    const args = {name: own.name.value.trim(), unit: own.unit.value.trim(), category: own.category.value};
    for (const k of ['minimum', 'maximum']) if (own[k].value !== '') args[k] = Number(own[k].value);
    await w.submit('measures.create', args, async r => { toast(r.measure.name + ' is ready to use'); w.form.rebase(); state.measures.push(r.measure); choose(r.measure.kind); });
  }

  // ---- steps, the URL and the buttons ----
  const addBtn = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => (state.step === 'custom' ? createOwn() : save())});
  function remember() {
    if (!editing && syncUrl) setQuery({add: 'biometric', tab: state.tab === 'all' ? 'all' : '', group: state.tab === 'all' ? state.category : '', q: state.query, kind: state.kind || ''});
  }
  function show(step) {
    state.step = step;
    m.clearError(); m.clearConflict();
    picker.hidden = step !== 'picker';
    formStep.hidden = step !== 'form';
    if (customStep && step === 'custom') m.body.append(customStep); else if (customStep) customStep.remove();
    m.el.dataset.step = step;
    addBtn.textContent = editing ? 'SAVE' : step === 'custom' ? 'SAVE MEASURE' : 'ADD TO DIARY';
    addBtn.disabled = step === 'picker';
    if (step === 'picker') addBtn.title = 'Choose a measure first'; else addBtn.removeAttribute('title');
    if (step === 'custom') own.name.focus();
    remember();
  }
  function choose(id) {
    state.kind = id;
    show('form');
    drawForm();
  }
  function toPicker() {
    state.kind = null;
    show('picker');
    drawList();
    search.focus();
  }

  async function save() {
    const v = Object.fromEntries(Object.entries(inputs).filter(([, el]) => el.value !== '').map(([f, el]) => [f, Number(el.value)]));
    // Without a date or a time there is no moment to send; writer.submit then says which one to enter.
    const taken = dateIn.value && timeIn.value ? localInstant(dateIn.value, timeIn.value) : null, first = Object.keys(inputs)[0];
    if (v[first] === undefined) { m.error({code: 'required', message: 'Enter a value first.'}); inputs[first].focus(); return null; }
    if (!editing) {
      // Left as it stood, the time is the App's own: the moment it saves the reading.
      const now = state.now && dateIn.value === state.now.date && timeIn.value === state.now.time;
      const args = {kind: state.kind, ...(now ? {} : {taken_at: taken}), unit: unitSel.value, ...v};
      if (state.kind === 'glucose') args.context = ctxSel.value;
      if (groupSel.value) args.group = groupSel.value;
      return w.submit('biometrics.add', args, async r => {
        m.close(); toast('Added ' + readingName(r.reading) + ': ' + readingText(r.reading)); await refresh();
      });
    }
    const args = {reading_id: reading.id};
    if (at.date !== dateIn.value || at.time !== timeIn.value) args.taken_at = taken;
    // Seen in another unit than it was entered in, a reading is still unchanged until a value or the unit is.
    if (unitSel.value !== start.unit || Object.entries(v).some(([f, x]) => x !== start.values[f])) {
      if (unitSel.value !== reading.unit) args.unit = unitSel.value;
      for (const [f, x] of Object.entries(v)) if (x !== reading.values[f] || args.unit) args[f] = x;
    }
    if (state.kind === 'glucose' && ctxSel.value !== reading.context) args.context = ctxSel.value;
    if (groupSel.value !== (reading.group || '')) args.group = groupSel.value || null;
    if (Object.keys(args).length === 1) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return null; }
    return w.submit('biometrics.update', args, async r => {
      m.close(); toast('Saved ' + readingName(r.reading) + ': ' + readingText(r.reading)); await refresh();
    });
  }

  m.body.append(editing ? null : picker, formStep);
  m.foot.append(editing ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (!await confirm({title: 'Delete this reading?', text: readingText(reading) + ' on ' + instant(reading.taken_at) + ' will be removed.', yes: 'Delete', danger: true})) return;
    await w.submit('biometrics.delete', {reading_id: reading.id}, async () => { m.close(); toast('Reading deleted'); await refresh(); });
  }}, icon('trash', 'icon inline-icon'), 'DELETE') : null, h('span', {class: 'spacer'}),
  h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), addBtn);
  if (!editing && syncUrl) m.onclose = () => setQuery({});

  show(state.kind ? 'form' : 'picker');
  if (state.kind) clear(form, h('p', {class: 'detail-empty'}, 'Loading…')); else { drawList(); search.focus(); }
  m.el.setAttribute('aria-busy', 'true');
  read('measures.list', editing ? {include_archived: true} : {date}).then(r => { state.measures = r.measures; if (!editing && !timeIn.value) { state.now = localParts(r.now); at.time = state.now.time; timeIn.value = at.time; } }, e => { state.failed = e; }).then(() => {
    m.el.removeAttribute('aria-busy');
    if (!m.open) return;
    if (state.failed && state.kind) { clear(form); addBtn.disabled = true; m.error(state.failed); return; }
    if (state.kind && find(state.kind)) drawForm(); else if (state.kind) toPicker(); else drawList();
  });
  return m;
}
