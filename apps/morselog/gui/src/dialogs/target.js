// Edit a nutrient target, or the energy and macro targets: morselog.targets.set creates a new dated version
// (always set by you). Loosening a limit a professional set returns override_reason_required; the dialog then asks
// for the reason and the saved version is marked as an override.
import {h, icon} from '../dom.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {nutrientName, SET_BY} from '../meta.js';
import {num, grouped, dateMedium} from '../format.js';
import {overrideBox} from '../forms.js';
import {planText, keepSplit} from '../body-format.js';

const text = v => v === null || v === undefined ? '' : String(v);
function sideText(row, side) {
  const v = row[side], by = row[side + '_set_by'];
  if (v === null) return 'not set';
  return grouped(v, 1) + ' ' + row.unit + ' (' + (SET_BY[by] || by).toLowerCase() + ')';
}

export function openNutrientTarget({row, date, refresh}) {
  const m = modal({title: 'Edit Target: ' + nutrientName(row.nutrient), cls: 'modal-target',
    subtitle: 'In effect on ' + dateMedium(date) + ': minimum ' + sideText(row, 'minimum') + ', maximum ' + sideText(row, 'maximum') + (row.target === null ? '' : ', and ' + grouped(row.target, 1) + ' ' + row.unit + ' from the macro targets')});
  const min = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Minimum', value: text(row.minimum)});
  const max = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Maximum', value: text(row.maximum)});
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Effective from', value: date, required: true});
  const reason = h('input', {type: 'text', class: 'text-input', maxlength: '500', 'aria-label': 'Reason', placeholder: 'Optional, for example “Dietitian visit”'});
  const over = overrideBox();
  const professional = row.minimum_set_by === 'professional' || row.maximum_set_by === 'professional';
  const w = writer(m, {reload: () => refresh()});
  m.body.append(
    professional ? h('p', {class: 'banner banner-info'}, icon('professional', 'icon inline-icon'),
      'A professional set this ' + ['minimum', 'maximum'].filter(x => row[x + '_set_by'] === 'professional').join(' and ') + '. Tightening it needs nothing; loosening it needs a reason.') : null,
    h('div', {class: 'fd-form'}, field('Minimum (' + row.unit + ')', min, {hint: 'Empty: no minimum'}), field('Maximum (' + row.unit + ')', max, {hint: 'Empty: no maximum'}),
      field('Effective from', from)),
    field('Reason', reason, {cls: 'wide'}), over.el,
    h('p', {class: 'form-note'}, 'Defaults for your profile: minimum ' + (row.default_minimum === null ? 'none' : grouped(row.default_minimum, 1) + ' ' + row.unit) +
      ', maximum ' + (row.default_maximum === null ? 'none' : grouped(row.default_maximum, 1) + ' ' + row.unit) + '. Earlier days keep the targets that were in effect then.'),
    row.default_minimum === null && row.default_maximum === null ? null : h('button', {type: 'button', class: 'link-btn', onclick: () => { min.value = text(row.default_minimum); max.value = text(row.default_maximum); }}, 'FILL IN THE DEFAULTS'));
  async function save() {
    const change = {};
    if (min.value !== text(row.minimum)) change.minimum = min.value === '' ? null : Number(min.value);
    if (max.value !== text(row.maximum)) change.maximum = max.value === '' ? null : Number(max.value);
    if (!Object.keys(change).length) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    const args = {effective_from: from.value, nutrients: {[row.nutrient]: change}};
    if (reason.value.trim()) args.reason = reason.value.trim();
    await w.submit('targets.set', {...args, ...over.args()}, async r => {
      m.close();
      toast(nutrientName(row.nutrient) + ' target saved from ' + dateMedium(r.target_version.effective_from) +
        (Object.values(r.target_version.nutrients).some(x => x.override) ? ' as an override' : ''));
      await refresh();
    });
    over.ask(m.el.querySelector('.form-error')?.dataset.code);
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'SAVE TARGET'));
  return m;
}

export function openEnergyTarget({t, date, refresh}) {
  const mac = t.macros || {mode: 'percent', protein: '', carbs: '', fat: ''};
  const m = modal({title: 'Edit Energy and Macro Targets', cls: 'modal-target',
    subtitle: 'In effect on ' + dateMedium(date) + (t.energy.kcal ? ': ' + grouped(t.energy.kcal) + ' kcal' : '')});
  const kcal = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Energy target in kcal', value: text(t.energy.kcal)});
  const mode = select([['percent', 'Ratios (% of energy)'], ['grams', 'Fixed targets (grams)']], mac.mode, {'aria-label': 'Macro mode'});
  const p = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Protein', value: text(mac.protein)});
  const c = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Carbs', value: text(mac.carbs)});
  const f = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Fat', value: text(mac.fat)});
  const unit = h('span', {class: 'field-hint mode-unit'});
  const total = h('p', {class: 'form-note total-note'});
  const sync = () => {
    unit.textContent = mode.value === 'percent' ? 'Percent of energy; the three must add up to 100.' : 'Grams per day.';
    const sum = [p, c, f].reduce((a, x) => a + (Number(x.value) || 0), 0);
    total.textContent = mode.value === 'percent' ? 'The shares add up to ' + num(sum, 1) + '%' : 'Energy from these grams: ' + grouped(Number(p.value || 0) * 4 + Number(c.value || 0) * 4 + Number(f.value || 0) * 9) + ' kcal';
  };
  keepSplit(mode, {protein: p, carbs: c, fat: f}, () => Number(kcal.value) || 0);
  for (const el of [mode, p, c, f]) el.addEventListener('input', sync);
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Effective from', value: date, required: true});
  const reason = h('input', {type: 'text', class: 'text-input', maxlength: '500', 'aria-label': 'Reason', placeholder: 'Optional'});
  // A percent split that does not add up to 100 is the App's invalid_range; the headline names that case.
  const splitOff = a => a.macros && a.macros.mode === 'percent' && Math.abs(a.macros.protein + a.macros.carbs + a.macros.fat - 100) > 0.5;
  const w = writer(m, {reload: () => refresh(), explain: (e, name, a) => e.code === 'invalid_range' && splitOff(a) ?
    'The macro shares add up to ' + num(a.macros.protein + a.macros.carbs + a.macros.fat, 1) + '%. Change them so that the three shares make 100%.' : null});
  const over = overrideBox();
  m.body.append(t.plan?.template_id ? h('p', {class: 'banner banner-info'}, 'This day follows ' + planText(t.plan) + ', which goes before the targets here. What you save applies to days without a template.') : null,
    h('div', {class: 'fd-form'}, field('Energy target (kcal)', kcal), field('Effective from', from)),
    h('h4', {class: 'mini-title'}, 'MACRO TARGETS'),
    h('div', {class: 'fd-form'}, field('Mode', mode), field('Protein', p), field('Carbs', c), field('Fat', f)), unit, total,
    field('Reason', reason, {cls: 'wide'}), over.el);
  sync();
  async function save() {
    const args = {effective_from: from.value};
    if (kcal.value !== text(t.energy.kcal)) args.energy = {kcal: kcal.value === '' ? null : Number(kcal.value)};
    const changed = mode.value !== mac.mode || p.value !== text(mac.protein) || c.value !== text(mac.carbs) || f.value !== text(mac.fat);
    if (changed) args.macros = {mode: mode.value, protein: p.value === '' ? null : Number(p.value), carbs: c.value === '' ? null : Number(c.value), fat: f.value === '' ? null : Number(f.value)};
    if (!args.energy && !args.macros) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    // An empty number is not sent (the App would refuse its form): each one needs a value.
    if (args.energy && args.energy.kcal === null) { m.error({code: 'required', message: 'Enter an energy target in kcal.'}); kcal.focus(); return; }
    const blank = args.macros ? [p, c, f].find(x => x.value === '') : null;
    if (blank) { m.error({code: 'required', message: 'Enter a value for each of the three macro targets.'}); blank.focus(); return; }
    if (reason.value.trim()) args.reason = reason.value.trim();
    await w.submit('targets.set', {...args, ...over.args()}, async r => {
      m.close(); toast('Energy and macro targets saved from ' + dateMedium(r.target_version.effective_from)); await refresh();
    });
    over.ask(m.el.querySelector('.form-error')?.dataset.code);
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'SAVE TARGETS'));
  return m;
}
