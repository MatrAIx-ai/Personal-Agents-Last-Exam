// Create or change a macro template (morselog.macros.save_template): a name with energy, a macro split, or both.
import {h} from '../dom.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {num, grouped} from '../format.js';
import {appWords} from '../forms.js';
import {KCAL, MACROS, keepSplit} from '../body-format.js';

// done(template) runs after the save; `presets` are the common splits of macros.list.
export function openMacroTemplate({template: t, presets, done}) {
  const m = modal({title: t ? 'Edit Template' : 'New Template', cls: 'modal-target', subtitle: 'Energy and macros for one kind of day, such as a training day'}), w = writer(m, {reload: () => done(null),
    explain: (e, n, a) => (e.code === 'duplicate_name' ? 'You already have a template with this name. Choose another name.' :
      e.code === 'invalid_range' && a.macros?.mode === 'percent' ? 'The three shares make ' + num(a.macros.protein + a.macros.carbs + a.macros.fat, 1) + '%. Change them so that they make 100%.' : appWords(e))});
  const name = h('input', {type: 'text', class: 'text-input', maxlength: '80', 'aria-label': 'Template name', value: t ? t.name : '', placeholder: 'For example, Training Day'});
  const kcal = h('input', {type: 'number', step: 'any', min: '1', class: 'num-input', 'aria-label': 'Energy in kcal', value: t && t.kcal !== null ? String(t.kcal) : ''});
  const mode = select([['none', 'Leave as in your targets'], ['percent', 'Ratios (% of energy)'], ['grams', 'Fixed targets (grams)']], t ? (t.macros ? t.macros.mode : 'none') : 'percent', {'aria-label': 'Macros'});
  const preset = select([['', 'Your own'], ...presets.map(p => [p.id, p.name + ' (' + p.protein + '/' + p.carbs + '/' + p.fat + ')'])], '', {'aria-label': 'Start from a common split'});
  const inputs = Object.fromEntries(MACROS.map(([id, label]) => [id, h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': label, value: t && t.macros ? String(t.macros[id]) : ''})]));
  const total = h('p', {class: 'form-note total-note'}), split = h('div', {class: 'fd-form'}, MACROS.map(([id, label]) => field(label, inputs[id]))), presetField = field('Start from', preset);
  const values = () => Object.fromEntries(MACROS.map(([id]) => [id, inputs[id].value === '' ? null : Number(inputs[id].value)]));
  function sync() {
    split.hidden = total.hidden = mode.value === 'none';
    presetField.hidden = mode.value !== 'percent';
    const v = values(), sum = MACROS.reduce((a, [id]) => a + v[id] * (mode.value === 'percent' ? 1 : KCAL[id]), 0), e = Number(kcal.value);
    total.textContent = mode.value === 'percent' ? 'The shares make ' + num(sum, 1) + '%' + (e > 0 ? ': ' + MACROS.map(([id, label]) => num(e * v[id] / 100 / KCAL[id], 0) + ' g ' + label.toLowerCase()).join(', ') : '')
      : MACROS.every(([id]) => v[id] === null) ? 'Enter the grams of each macro for one day.' : 'These grams hold ' + grouped(sum) + ' kcal' + (e > 0 && Math.abs(sum - e) > 50 ? ', while the energy above is ' + grouped(e) + ' kcal' : '');
  }
  preset.addEventListener('change', () => { const p = presets.find(x => x.id === preset.value); if (p) for (const [id] of MACROS) inputs[id].value = String(p[id]); sync(); });
  keepSplit(mode, inputs, () => Number(kcal.value) || 0);
  for (const x of [kcal, mode, ...Object.values(inputs)]) x.addEventListener('input', sync);
  m.body.append(field('Name', name, {cls: 'wide'}), h('div', {class: 'fd-form template-form'}, field('Energy (kcal)', kcal, {hint: 'Empty: as in your targets'}), field('Macros', mode), presetField), split, total,
    t ? h('p', {class: 'form-note'}, 'New numbers count from today. Days before today keep the old ones.') : null);
  sync();
  async function save() {
    const v = values(), needed = !name.value.trim() ? [name, 'Give the template a name.'] : mode.value !== 'none' && Object.values(v).includes(null) ? [inputs[MACROS.find(([id]) => v[id] === null)[0]], 'Enter all three macros.']
      : mode.value === 'none' && kcal.value === '' ? [kcal, 'Enter an energy target, macros, or both.'] : null;
    if (needed) { m.error({code: 'required', message: needed[1] + ' Nothing was sent.'}); needed[0].focus(); return; }
    await w.submit('macros.save_template', {...(t ? {template_id: t.id} : {}), name: name.value.trim(), kcal: kcal.value === '' ? null : Number(kcal.value), macros: mode.value === 'none' ? null : {mode: mode.value, ...v}},
      async r => { m.close(); toast('Template “' + r.template.name + '” saved'); await done(r.template); });
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'SAVE TEMPLATE'));
  name.focus();
  return m;
}
