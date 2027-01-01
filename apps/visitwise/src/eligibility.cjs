'use strict';
// Age eligibility for visit reasons whose label names an age or a life stage. One table, derived from the labels of
// data/visit-reasons.json; reasons whose label names no age have no rule. The patient's age is taken on the visit's
// local date and must fall in [from, to).
//
//   "<n> Day|Week|Month Well-Baby Checkup"   from n until the next checkup in that series (the last one: one more step
//                                           of the same length); "3-7 Day" is the range it names, 3 to 7 days
//   "newborn"                                under 28 days
//   "infant"                                 under 12 months
//   "adolescent", "teen"                     10 to 19 years
//   "pediatric", "child", "child's", "childhood"   under 18 years
// The first matching row wins, top to bottom.
const {fail, daysBetween, ageOn} = require('./common.cjs');

const DAY = 'day', MONTH = 'month';
const WELL_BABY = /^(\d+)(?:-(\d+))? (day|week|month) well[- ]baby checkup$/i;
const STAGES = [
  {test: /\bnewborns?\b/i, from: [0, DAY], to: [28, DAY], label: 'a newborn (under 28 days)'},
  {test: /\binfants?\b/i, from: [0, MONTH], to: [12, MONTH], label: 'an infant (under 12 months)'},
  {test: /\badolescents?\b|\bteens?\b/i, from: [120, MONTH], to: [240, MONTH], label: 'an adolescent (10 to 19 years)'},
  {test: /\bpediatric\b|\bchild(?:ren|hood|'s)?\b/i, from: [0, MONTH], to: [216, MONTH], label: 'a child (under 18 years)'}
];

// A bound in days or months, for comparing like with like ([n, 'day'] against the age in days, [n, 'month'] in months).
const inDays = ([n, unit]) => (unit === DAY ? n : n * 30.4375);
const unitText = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's');
const span = (n, unit) => (unit === DAY && n % 7 === 0 && n > 0 ? unitText(n / 7, 'week') : unit === MONTH && n % 12 === 0 && n > 0 ? unitText(n / 12, 'year') : unitText(n, unit));

function wellBabyRules(reasons) {
  const series = [];
  for (const r of reasons) {
    const m = WELL_BABY.exec(r.label);
    if (!m) continue;
    const unit = m[3].toLowerCase(), n = Number(m[1]), [value, base] = unit === 'week' ? [n * 7, DAY] : [n, unit];
    series.push({id: r.id, from: [value, base], upTo: m[2] ? [Number(m[2]) + 1, DAY] : null});
  }
  series.sort((a, b) => inDays(a.from) - inDays(b.from));
  const rules = new Map();
  series.forEach((s, i) => {
    let to = s.upTo;
    if (!to) {
      const next = series[i + 1], prev = series[i - 1];
      if (next) to = next.from;
      else to = prev && prev.from[1] === s.from[1] ? [2 * s.from[0] - prev.from[0], s.from[1]] : [s.from[0] * 2, s.from[1]];
    }
    const label = s.upTo ? s.from[0] + ' to ' + (s.upTo[0] - 1) + ' days old'
      : span(...s.from) + ' old, until ' + span(...to);
    rules.set(s.id, {from: s.from, to, label: 'a baby ' + label});
  });
  return rules;
}

let table = null;
// visit reason id -> {from, to, label} for the reasons that name an age; built once from the package data (required here,
// not at the top, because the package data's own index uses this module).
function rules() {
  if (table) return table;
  const reasons = require('./data.cjs').reasons();
  table = wellBabyRules(reasons);
  for (const r of reasons) {
    if (table.has(r.id)) continue;
    const stage = STAGES.find(s => s.test.test(r.label));
    if (stage) table.set(r.id, {from: stage.from, to: stage.to, label: stage.label});
  }
  return table;
}

function fullMonths(birth, date) {
  const [by, bm, bd] = birth.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  return (y - by) * 12 + (m - bm) - (d < bd ? 1 : 0);
}
const ageIn = (unit, birth, date) => (unit === DAY ? daysBetween(birth, date) : fullMonths(birth, date));
function ageText(birth, date) {
  const days = daysBetween(birth, date), months = fullMonths(birth, date);
  return days < 31 ? unitText(days, DAY) : months < 24 ? unitText(months, MONTH) : unitText(Math.floor(months / 12), 'year');
}

// The view of a reason's rule: null, or {label, from: {value, unit}, to: {value, unit}}.
function view(reasonId) {
  const rule = rules().get(reasonId);
  return rule ? {label: rule.label, from: {value: rule.from[0], unit: rule.from[1]}, to: {value: rule.to[0], unit: rule.to[1]}} : null;
}
const eligible = (rule, birth, date) => ageIn(rule.from[1], birth, date) >= rule.from[0] && ageIn(rule.to[1], birth, date) < rule.to[0];

// Refuses with patient_not_eligible when the reason names an age the patient is outside of on the visit date.
function check(patient, reason, date) {
  const rule = rules().get(reason.id);
  if (rule && !eligible(rule, patient.birth_date, date)) {
    fail('patient_not_eligible', '"' + reason.label + '" is for ' + rule.label + '; the patient is ' + ageText(patient.birth_date, date) +
      ' old on ' + date + '.');
  }
}

// Clinicians of a pediatric specialty, by what the record lists them as: a pediatrician, a pediatric dentist, a pediatric
// cardiologist, a child psychologist. Visitwise books them for patients up to 21, the age pediatrics is usually taken to end;
// that is a rule of ours, no statement of the office. `patients_up_to` of a provider says so.
const PEDIATRIC = new Set(['pediatricians', 'pediatric-dentists', 'pediatric-immediate-care-clinics']), UP_TO = 21, ADULT = 18;
const childrenOnly = p => PEDIATRIC.has(p.primary_specialty_id) || /\b(pediatric|child|adolescent)\b/i.test(p.specialty_label || '');
const patientsUpTo = p => (childrenOnly(p) ? UP_TO : null);
function checkProvider(patient, provider, date) {
  const age = ageOn(patient.birth_date, date);
  if (!childrenOnly(provider) || age <= UP_TO) return;
  const as = (provider.specialty_label || 'Pediatrician').toLowerCase();
  fail('patient_not_eligible', provider.display_name + ' is listed as ' + (provider.first_name ? (/^[aeiou]/.test(as) ? 'an ' : 'a ') : '') + as + ', and Visitwise books that for patients up to ' + UP_TO + '; ' +
    patient.first_name + ' is ' + age + '. Choose somebody younger, or look for a clinician for adults.');
}
// A visit reason that is a child's by its name ("Sick Child Visit", "School or sports physical").
const forChildren = reason => { const r = rules().get(reason.id); return Boolean(r && (r.to[1] === DAY || r.to[0] <= 240)) || /\bschool\b/i.test(reason.label); };

// Geriatric specialists, by what the record lists them as. They are listed for patients of 65 or more, and for whoever asks for
// them by name; nobody is refused a visit.
const OLDER = 65, olderOnly = p => /\bgeriatric/i.test(p.specialty_label || '');

module.exports = {rules, view, check, checkProvider, childrenOnly, patientsUpTo, forChildren, eligible, fullMonths, STAGES, PEDIATRIC, ADULT, olderOnly, OLDER};
