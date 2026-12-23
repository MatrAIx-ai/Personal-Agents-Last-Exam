// The Targets page's profile form. Nothing is saved until SAVE PROFILE, and only what changed is sent.
import {h, icon, clear} from '../dom.js';
import {num, dateMedium, monthYear} from '../format.js';
import {select, toast, field} from '../dialog.js';
import {setRow, linkButton, choice} from '../forms.js';
import {fieldProblem, changed} from '../form-problem.js';
import {massText, feetInches, fromFeet} from '../body-format.js';
import {openBiometric} from '../dialogs/biometric.js';
import {openBodyFat} from '../dialogs/energy-use.js';

const MONTHS = Array.from({length: 12}, (_, i) => [String(i + 1).padStart(2, '0'), monthYear('2024-' + String(i + 1).padStart(2, '0') + '-01').split(' ')[0]]);
const ACTIVITY = [['sedentary', 'Sedentary'], ['moderately_active', 'Moderately active'], ['active', 'Active']];
const ACTIVITY_NOTE = 'Used for the default energy target of the Dietary Guidelines. Moderately active is like walking 1.5 to 3 miles a day at 3 to 4 miles an hour; active is more than 3 miles.';
const HEIGHT = [50, 272];      // cm, the App's range (tools/contract/body.cjs)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const zones = current => [...new Set([current, ...Intl.supportedValuesOf('timeZone')])].sort().map(z => [z, z.replace(/_/g, ' ')]);

// Pregnancy and breastfeeding periods: rows of kind, first day and last day.
function periods(list) {
  const rows = h('div', {class: 'period-rows'});
  const add = (s = {kind: 'pregnancy', from: '', to: null}) => {
    const kind = select([['pregnancy', 'Pregnant'], ['lactation', 'Breastfeeding']], s.kind, {'aria-label': 'Kind of period'});
    const from = h('input', {type: 'date', 'aria-label': 'First day', value: s.from}), to = h('input', {type: 'date', 'aria-label': 'Last day, empty while it lasts', value: s.to || ''});
    const row = h('div', {class: 'period-row'}, field('Period', kind), field('First day', from), field('Last day', to, {hint: 'Empty while it lasts'}),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Remove this period', onclick: () => { row.remove(); changed(rows.closest('.card')); }}, icon('trash')));
    row.from = from;
    row.read = () => ({kind: kind.value, from: from.value, to: to.value || null});
    rows.append(row);
    return from;
  };
  list.forEach(s => add(s));
  return {el: h('div', {class: 'periods'}, rows, h('button', {type: 'button', class: 'link-btn', onclick: () => add().focus()}, icon('plus', 'icon inline-icon'), 'ADD A PERIOD')), read: () => [...rows.children].map(r => r.read()), undated: () => [...rows.children].map(r => r.from).find(x => !x.value)};
}

export function profileCard({o, date, form, refresh}) {
  const p = o.profile, card = h('section', {class: 'profile-card card targets-card'}), f = form(() => card), problem = fieldProblem(f, () => card);
  const name = h('input', {type: 'text', class: 'text-input', maxlength: '200', 'aria-label': 'Name', value: p.display_name});
  const [y, m, d] = p.birth_date.split('-');
  const year = h('input', {type: 'number', class: 'num-input', min: '1900', max: '2100', 'aria-label': 'Birth year', value: y}), month = select(MONTHS, m, {'aria-label': 'Birth month'});
  const day = select(Array.from({length: 31}, (_, i) => [String(i + 1).padStart(2, '0'), String(i + 1)]), d, {'aria-label': 'Birth day'});
  const [ft, inch] = feetInches(p.height_cm), range = (a, b) => Array.from({length: b - a + 1}, (_, i) => [String(a + i), String(a + i)]);
  const feet = select(range(1, 8), String(ft), {'aria-label': 'Height, feet'}), inches = select(range(0, 11), String(inch), {'aria-label': 'Height, inches'});
  const cm = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Height in centimeters', value: num(p.height_cm, 1)});
  for (const x of [feet, inches]) x.addEventListener('change', () => { cm.value = num(fromFeet(Number(feet.value), Number(inches.value)), 1); });
  const tall = () => Number(cm.value) >= HEIGHT[0] && Number(cm.value) <= HEIGHT[1];
  // Feet and inches follow once the centimeters are a height; "1" and "16" on the way to 168 are not.
  cm.addEventListener('input', () => { if (!tall()) return; const [a, b] = feetInches(Number(cm.value)); feet.value = String(a); inches.value = String(b); });
  const activity = select(ACTIVITY, p.activity_level, {'aria-label': 'Activity level'}), zone = select(zones(p.timezone), p.timezone, {'aria-label': 'Time zone'});
  const mass = choice({name: 'units-mass', label: 'Weight and length', value: p.units.mass, options: [['g', 'kg, cm, °C'], ['oz', 'lb, in, °F']]});
  const lab = choice({name: 'units-lab', label: 'Blood sugar and other lab results', value: p.units.glucose, options: [['mg/dL', 'mg/dL'], ['mmol/L', 'mmol/L']]});
  const stages = periods(p.life_stages), sexes = choice({name: 'sex', label: 'Sex', value: p.sex, options: [['female', 'Female'], ['male', 'Male']]});
  const stageRow = setRow('life-stage', 'Pregnancy and Breastfeeding', 'Targets change by trimester and by month after birth. A pregnancy starts on its first day, breastfeeding on the day of birth.', stages.el);
  const showStages = () => { stageRow.hidden = sexes.value() !== 'female'; };
  sexes.addEventListener('change', showStages);
  showStages();

  async function save(ev) {
    ev.preventDefault();
    const birth = String(year.value).padStart(4, '0') + '-' + month.value + '-' + day.value, height = cm.value === String(num(p.height_cm, 1)) ? p.height_cm : Number(cm.value);
    const list = sexes.value() === 'female' ? stages.read() : [];
    if (!name.value.trim()) return problem('Enter your name. Nothing was sent.', name);
    if (!/^(19|20)\d\d$/.test(year.value)) return problem('Enter your birth year with four digits. Nothing was sent.', year);
    if (list.some(s => !s.from)) return problem('Each pregnancy or breastfeeding period needs its first day. Nothing was sent.', stages.undated());
    if (!tall()) return problem('Enter a height from ' + HEIGHT.join(' to ') + ' cm (1 ft 8 in to 8 ft 11 in). Nothing was sent.', cm);
    const all = {display_name: name.value.trim(), sex: sexes.value(), birth_date: birth, height_cm: height, activity_level: activity.value, life_stages: list, timezone: zone.value, units: {mass: mass.value(), glucose: lab.value()}};
    const args = Object.fromEntries(Object.entries(all).filter(([k, v]) => !same(v, p[k])));
    if (!Object.keys(args).length) return f.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'});
    return f.submit('profile.update', args, async () => { toast('Profile saved'); await refresh('save-profile'); });
  }
  const source = {entered: 'Entered by you', reading: 'Your latest body fat reading', estimated: 'Estimated from BMI, age and sex'}[p.body_fat.source];
  clear(card, h('h2', {class: 'card-title card-title-lg'}, 'Profile'),
    h('p', {class: 'card-desc'}, 'Sex, age, height and life stage choose the default targets above.'),
    h('form', {class: 'profile-form', onsubmit: save, novalidate: true},
      setRow('name', 'Name', '', name),
      setRow('sex', 'Sex', 'Several nutrient targets and the BMR differ between women and men.', sexes), stageRow,
      setRow('birthday', 'Birthday', p.age + ' years old', field('Year', year), field('Month', month), field('Day', day)),
      setRow('height', 'Height', '', field('ft', feet), field('in', inches), h('span', {class: 'or'}, 'or'), field('cm', cm)),
      setRow('activity', 'Activity Level', ACTIVITY_NOTE, activity),
      setRow('weight', 'Present Weight', p.weight ? 'Logged on ' + dateMedium(p.weight.date) : 'None logged yet', h('strong', {class: 'set-value'}, p.weight ? massText(p.weight.kg, p.units) : '–'),
        linkButton('UPDATE', () => openBiometric({date, kind: 'weight', refresh, syncUrl: false}), 'Update weight')),
      setRow('body-fat', 'Body Fat', source || 'Needs a weight', h('strong', {class: 'set-value'}, p.body_fat.pct === null ? '–' : num(p.body_fat.pct, 1) + '%'), linkButton('UPDATE', () => openBodyFat({o, refresh}), 'Update body fat')),
      setRow('bmi', 'BMI', 'Weight in kilograms divided by the square of height in meters.', h('strong', {class: 'set-value'}, p.bmi === null ? '–' : num(p.bmi, 1, 1))),
      setRow('units', 'Units', 'Used everywhere in Morselog.', h('div', {class: 'units-pair'}, [['Weight, length and temperature', mass], ['Lab results', lab]].map(([text, x]) => h('div', {class: 'labelled'}, h('span', {class: 'field-label'}, text), x)))),
      setRow('timezone', 'Time Zone', 'Decides when a day starts and ends.', zone),
      f.el, h('div', {class: 'form-actions'}, h('button', {type: 'submit', class: 'btn btn-primary', dataset: {focus: 'save-profile'}}, 'SAVE PROFILE'))));
  return card;
}
