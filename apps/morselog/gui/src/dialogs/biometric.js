// Add Biometric (weight, blood pressure, blood glucose) and edit/delete a reading. Plausibility is the App's rule:
// an implausible value comes back as implausible_value and is shown inline; nothing is stored.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select, confirm} from '../dialog.js';
import {setQuery} from '../router.js';
import {BIO_KINDS, GLUCOSE_CONTEXT, errorText} from '../meta.js';
import {num, instant, localParts, localInstant, dateMedium, addDays} from '../format.js';

const FIELDS = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic', 'pulse'], glucose: ['glucose']};
const LABEL = {weight: 'Weight', systolic: 'Systolic', diastolic: 'Diastolic', pulse: 'Pulse (optional)', glucose: 'Glucose'};

function readingText(b) {
  const v = b.values;
  if (b.kind === 'weight') return num(v.weight, 1) + ' ' + b.unit;
  if (b.kind === 'blood_pressure') return v.systolic + '/' + v.diastolic + ' mmHg' + (v.pulse ? ', pulse ' + v.pulse : '');
  const c = GLUCOSE_CONTEXT.find(x => x[0] === b.context);
  return num(v.glucose, 1) + ' ' + b.unit + (c ? ', ' + c[1].toLowerCase() : '');
}

export function openBiometric({date, reading, refresh, kind, syncUrl = true}) {
  if (document.querySelector('dialog.modal-bio')) return;
  const editing = !!reading;
  const m = modal({title: editing ? 'Edit Biometric' : 'Add Biometric', cls: 'modal-bio', subtitle: editing ? instant(reading.taken_at) : dateMedium(date)});
  const state = {kind: editing ? reading.kind : (BIO_KINDS.some(k => k.id === kind) ? kind : 'weight')};
  const w = writer(m, {reload: () => refresh()});
  const inputs = {};
  const at = editing ? localParts(reading.taken_at) : {date, time: '08:00'};
  const dateIn = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: at.date});
  const timeIn = h('input', {type: 'time', class: 'time-input', 'aria-label': 'Time', value: at.time});
  const unitSel = h('select', {'aria-label': 'Unit', class: 'unit-select'});
  const ctxSel = select(GLUCOSE_CONTEXT, editing && reading.context ? reading.context : 'fasting', {'aria-label': 'Context'});
  const form = h('div', {class: 'bio-form'});
  const recent = h('div', {class: 'bio-recent'});
  const tabs = h('div', {class: 'tabs bio-tabs', role: 'tablist', 'aria-label': 'Biometric kind'}, BIO_KINDS.map(k =>
    h('button', {type: 'button', role: 'tab', class: 'tab', dataset: {kind: k.id}, disabled: editing && k.id !== state.kind,
      'aria-selected': String(k.id === state.kind), onclick: () => { state.kind = k.id; draw(); }}, icon(k.icon, 'icon inline-icon'), k.name)));

  function draw() {
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.kind === state.kind));
    const k = BIO_KINDS.find(x => x.id === state.kind);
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
    if (!editing) { if (syncUrl) setQuery({add: 'biometric', kind: state.kind}); loadRecent(); }
    const first = inputs[FIELDS[state.kind][0]];
    if (first) first.focus();
  }

  async function loadRecent() {
    const kindNow = state.kind;
    clear(recent, h('h4', {class: 'mini-title'}, 'MOST RECENT'), h('p', {class: 'detail-empty'}, 'Loading recent readings…'));
    try {
      const r = await read('biometrics.list', {from: addDays(date, -60), to: date, kind: kindNow});
      if (kindNow !== state.kind || !m.open) return;
      const list = r.readings.slice(-6).reverse();
      clear(recent, h('h4', {class: 'mini-title'}, 'MOST RECENT'), list.length ? h('ul', {class: 'recent-list'}, list.map(b =>
        h('li', {}, h('span', {class: 'recent-when'}, instant(b.taken_at)), h('span', {class: 'recent-value'}, readingText(b)),
          b.source === 'device' ? h('span', {class: 'badge badge-info'}, b.device_label || 'device') : null)))
        : h('p', {class: 'detail-empty'}, 'No ' + BIO_KINDS.find(k => k.id === kindNow).name.toLowerCase() + ' readings in the 60 days before this day.'));
    } catch (e) {
      clear(recent, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e)));
    }
  }

  function values() {
    const out = {};
    for (const [f, el] of Object.entries(inputs)) if (el.value !== '') out[f] = Number(el.value);
    return out;
  }

  async function save() {
    const v = values(), taken = localInstant(dateIn.value, timeIn.value || '00:00');
    if (!editing) {
      const args = {kind: state.kind, taken_at: taken, unit: unitSel.value, ...v};
      if (state.kind === 'glucose') args.context = ctxSel.value;
      return w.submit('biometrics.add', args, async r => {
        m.close(); toast('Added ' + BIO_KINDS.find(k => k.id === r.reading.kind).name.toLowerCase() + ': ' + readingText(r.reading)); await refresh();
      });
    }
    const args = {reading_id: reading.id};
    if (localParts(reading.taken_at).date !== dateIn.value || localParts(reading.taken_at).time !== timeIn.value) args.taken_at = taken;
    if (unitSel.value !== reading.unit) args.unit = unitSel.value;
    for (const [f, x] of Object.entries(v)) if (x !== reading.values[f] || args.unit) args[f] = x;
    if (state.kind === 'glucose' && ctxSel.value !== reading.context) args.context = ctxSel.value;
    if (Object.keys(args).length === 1) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    return w.submit('biometrics.update', args, async r => {
      m.close(); toast('Saved ' + BIO_KINDS.find(k => k.id === r.reading.kind).name.toLowerCase() + ': ' + readingText(r.reading)); await refresh();
    });
  }

  m.body.append(editing ? null : tabs, form, editing ? h('p', {class: 'form-note'}, reading.source === 'device' ? 'Imported from ' + (reading.device_label || 'a device') + '.' : 'Entered by hand.') : recent);
  m.foot.append(editing ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (!await confirm({title: 'Delete this reading?', text: readingText(reading) + ' on ' + instant(reading.taken_at) + ' will be removed.', yes: 'Delete', danger: true})) return;
    await w.submit('biometrics.delete', {reading_id: reading.id}, async () => { m.close(); toast('Reading deleted'); await refresh(); });
  }}, icon('trash', 'icon inline-icon'), 'DELETE') : null, h('span', {class: 'spacer'}),
  h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
  h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, editing ? 'SAVE' : 'ADD TO DIARY'));
  if (!editing && syncUrl) m.onclose = () => setQuery({});
  draw();
  return m;
}
