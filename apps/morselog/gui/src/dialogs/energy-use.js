// Two small choices of the Targets page: baseline activity (settings.update) and body fat (profile.update).
import {h} from '../dom.js';
import {modal, writer, toast} from '../dialog.js';
import {num, grouped} from '../format.js';
import {appWords} from '../forms.js';
import {BASELINES} from '../body-format.js';

function buttons(m, label, save) {
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, label));
}
const option = (name, value, checked, title, text) => h('label', {class: 'option'}, h('input', {type: 'radio', name, value, checked}), h('span', {class: 'option-text'}, h('strong', {}, title), h('span', {}, text)));
const picked = m => m.el.querySelector('input[type="radio"]:checked').value;

export function openBaseline({o, refresh}) {
  const m = modal({title: 'Baseline Activity', cls: 'modal-choice', subtitle: 'How much you move in a usual day, apart from the exercise you log'}), w = writer(m, {reload: () => refresh(), explain: appWords});
  const {baseline_level: now, bmr} = o.expenditure;
  m.body.append(h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Baseline activity'}, BASELINES.map(([id, name, text, share]) =>
    option('baseline', id, id === now, name + (bmr === null || !share ? '' : ', +' + grouped(bmr * share) + ' kcal'), text))));
  buttons(m, 'SAVE', () => (picked(m) === now ? m.close() : w.submit('settings.update', {energy: {baseline: picked(m)}}, async () => { m.close(); toast('Baseline activity saved'); await refresh(); })));
  return m;
}

export function openBodyFat({o, refresh}) {
  const {body_fat: fat} = o.profile, own = fat.source === 'entered';
  const m = modal({title: 'Body Fat', cls: 'modal-choice', subtitle: 'Used for lean mass in the Keto Calculator'}), w = writer(m, {reload: () => refresh(), explain: appWords});
  const pct = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Body fat in percent', value: fat.pct === null ? '' : num(fat.pct, 1)});
  pct.addEventListener('focus', () => { m.el.querySelector('input[value="own"]').checked = true; });
  m.body.append(h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Body fat'},
    option('fat', 'auto', !own, 'Your latest reading, or an estimate', 'A body fat reading under Biometrics is used first; without one it is estimated from BMI, age and sex.'),
    option('fat', 'own', own, 'Enter a number', 'From a scale, calipers or a scan, between 2 and 75%.'), h('div', {class: 'inline-form option-input'}, pct, h('span', {}, '%'))));
  buttons(m, 'SAVE', async () => {
    const value = picked(m) === 'auto' ? null : pct.value === '' ? undefined : Number(pct.value);
    if (value === undefined) { m.error({code: 'required', message: 'Enter your body fat in percent. Nothing was sent.'}); pct.focus(); return; }
    await w.submit('profile.update', {body_fat_pct: value}, async () => { m.close(); toast(value === null ? 'Body fat follows your readings again' : 'Body fat saved'); await refresh(); });
  });
  return m;
}
