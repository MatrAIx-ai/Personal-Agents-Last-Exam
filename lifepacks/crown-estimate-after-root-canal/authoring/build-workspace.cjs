#!/usr/bin/env node
'use strict';

// Builds the Pellwick Clinic task workspace deterministically. Every person, practice, insurer, employer, record and
// amount is fictional. Every amount on the portal and on the letters comes out of the Corvane App's own engine.
//
//   node authoring/build-workspace.cjs                                                      the main seed, in place
//   node authoring/build-workspace.cjs --variant control --out /path/to/control-package     control 1: no task for Rosalind on Dot's list
//   node authoring/build-workspace.cjs --variant control2 --out /path/to/control2-package   control 2: the three letters only name the waiting visit

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const PACKAGE = path.resolve(__dirname, '..');
const TASK_ID = 'crown-estimate-after-root-canal';
const args = process.argv.slice(2);
const option = (name) => { const at = args.indexOf(name); return at < 0 ? null : args[at + 1]; };
const variant = option('--variant') || 'main';
if (!['main', 'control', 'control2'].includes(variant)) throw new Error('--variant must be main, control or control2');
const taskListed = variant !== 'control'; // Dot's list holds Rosalind's visit of 2026-10-07
const outputPackage = path.resolve(option('--out') || PACKAGE);
if (variant !== 'main' && outputPackage === PACKAGE) throw new Error('Build a control into a copy of the package with --out');
if (outputPackage !== PACKAGE) fs.cpSync(PACKAGE, outputPackage, {recursive: true, force: true});
const task = path.join(outputPackage, 'tasks', TASK_ID);
const workspace = path.join(task, 'environment/workspace');
const generated = path.join(outputPackage, 'authoring/generated');
const appRoot = path.resolve(PACKAGE, '../../apps/corvane-provider');
const SESSION_AT = '2026-10-09T08:30:00-07:00';
const UNBILLED_DAY = '2026-10-07';

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

// ---------------------------------------------------------------- dates (America/Phoenix, UTC-07:00 all year)
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dow = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const isWeekday = (iso) => dow(iso) >= 1 && dow(iso) <= 5;
const HOLIDAYS = new Set(['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27',
  '2025-11-28', '2025-12-24', '2025-12-25', '2025-12-26', '2026-01-01', '2026-01-02', '2026-01-19', '2026-02-16', '2026-05-25',
  '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27']);
const open = (iso) => isWeekday(iso) && !HOLIDAYS.has(iso);
const ximenaWorks = (iso) => open(iso) && dow(iso) !== 3;
const forward = (iso, ok = open) => { let d = iso; while (!ok(d)) d = addDays(d, 1); return d; };
const backward = (iso, ok = open) => { let d = iso; while (!ok(d)) d = addDays(d, -1); return d; };
const at = (iso, hhmm) => `${iso}T${hhmm}:00-07:00`;
const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const mdy = (iso) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`;
const fridayOf = (iso) => addDays(iso, 5 - dow(iso));
const money = (cents) => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const ageOn = (dob, iso) => {
  const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = iso.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const spoken = (iso) => `${DAYS[dow(iso)]}, ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

// ---------------------------------------------------------------- people, accounts
const people = [
  {person_id: 'person-ximena', name: 'Ximena Castellanos'},
  {person_id: 'person-nair', name: 'Dr. Kavita Nair'},
  {person_id: 'person-dot', name: 'Dot Pruitt'},
  {person_id: 'person-paloma', name: 'Paloma Reyes'},
];
const accounts = [
  {app_id: 'files', account_id: 'files-pellwick', owner_person_id: 'person-ximena'},
  {app_id: 'messages', account_id: 'messages-pellwick', owner_person_id: 'person-ximena'},
  {app_id: 'corvane-provider', account_id: 'pellwick-clinic', owner_person_id: 'person-ximena'},
  {app_id: 'tasks', account_id: 'tasks-pellwick', owner_person_id: 'person-nair'},
];

// ---------------------------------------------------------------- procedures, contract fees, plans
// [id, name, category, Corvane Select allowed amount (the practice's contract fee), office fee]
const PROCS = [
  ['periodic-exam', 'Periodic exam', 'preventive', 5500, 7500],
  ['limited-exam', 'Limited exam', 'preventive', 6000, 9500],
  ['comprehensive-exam', 'Comprehensive exam', 'preventive', 8500, 12000],
  ['bitewing-xrays', 'Bitewing X-rays', 'preventive', 6000, 8500],
  ['full-mouth-xrays', 'Full-mouth X-rays', 'preventive', 12000, 16500],
  ['cleaning', 'Cleaning', 'preventive', 9000, 12500],
  ['fluoride', 'Fluoride varnish', 'preventive', 3000, 4500],
  ['sealant', 'Sealant', 'preventive', 4500, 6000],
  ['composite-filling', 'Composite filling', 'basic', 15000, 21000],
  ['simple-extraction', 'Simple extraction', 'oral_surgery', 14000, 19500],
  ['surgical-extraction', 'Surgical extraction', 'oral_surgery', 28000, 39000],
  ['root-canal-front', 'Root canal, front tooth', 'endodontics', 70000, 98000],
  ['root-canal-molar', 'Root canal, molar', 'endodontics', 90000, 126000],
  ['scaling-root-planing', 'Scaling and root planing', 'periodontics', 22000, 30000],
  ['periodontal-maintenance', 'Periodontal maintenance', 'periodontics', 12000, 16500],
  ['core-build-up', 'Core build-up', 'major', 24000, 38000],
  ['crown', 'Crown', 'major', 110000, 145000],
];
const P = Object.fromEntries(PROCS.map(([id, name, category, allowed, fee]) => [id, {id, name, category, allowed, fee}]));
const procedures = PROCS.map(([id, name, category]) => ({id, name, category, orthodontic: false}));
const lim = (period, count, per = 'member', extra = {}) => ({period, ...(count == null ? {} : {count}), per, ...extra});
const LIMITS = {
  'periodic-exam': lim('benefit_year', 2), 'limited-exam': lim('none', null), 'comprehensive-exam': lim('rolling_months', 1, 'member', {months: 36}),
  'bitewing-xrays': lim('benefit_year', 1), 'full-mouth-xrays': lim('rolling_months', 1, 'member', {months: 60}), cleaning: lim('benefit_year', 2),
  fluoride: lim('benefit_year', 2, 'member', {max_age: 13}), sealant: lim('rolling_months', 1, 'tooth', {months: 36, max_age: 15}),
  'composite-filling': lim('rolling_months', 1, 'tooth', {months: 24}), 'simple-extraction': lim('lifetime', 1, 'tooth'),
  'surgical-extraction': lim('lifetime', 1, 'tooth'), 'root-canal-front': lim('lifetime', 1, 'tooth'), 'root-canal-molar': lim('lifetime', 1, 'tooth'),
  'scaling-root-planing': lim('rolling_months', 1, 'member', {months: 24}), 'periodontal-maintenance': lim('benefit_year', 4),
  'core-build-up': lim('rolling_months', 1, 'tooth', {months: 84}), crown: lim('rolling_months', 1, 'tooth', {months: 84}),
};
const TOOTH_REQUIRED = new Set(['surgical-extraction', 'crown']);
const rules = Object.fromEntries(PROCS.map(([id, , category, allowed, fee]) => [id, {
  shown_online: true, tooth_required: TOOTH_REQUIRED.has(id), deductible_applies: category !== 'preventive', waiting_months: 0,
  limit: LIMITS[id], allowed_cents: {'corvane-select': allowed, 'out-of-network': fee},
}]));
const deductiblePanel = 'The deductible applies to basic, major, endodontic, periodontic and oral surgery services, and not to diagnostic and preventive ones.';
const planOf = (id, name, group_name, group, select, oon) => ({
  id, name, group_name, group, network_ids: ['corvane-select'], benefit_year_start_month: 1,
  versions: [{id: `${id}-v1`, effective_from: '2025-01-01', views: {'corvane-select': select, 'out-of-network': oon}, rules, panels: {
    deductible: deductiblePanel,
    waiting_periods: 'There are no waiting periods.',
    missing_tooth: 'The missing tooth clause does not apply.',
    coordination: 'Standard coordination of benefits applies.',
    alternate_benefits: 'When two covered treatments can achieve the same result, Corvane may base payment on the less costly treatment.',
  }}],
});
const pct = (preventive, basic, major, other) => ({preventive, basic, major, endodontics: other, periodontics: other, oral_surgery: other});
const plans = [
  planOf('plan-avenmoor', 'Avenmoor Charter Schools Dental Plan', 'Avenmoor Charter Schools', '0041187',
    {annual_max_cents: 100000, deductible_individual_cents: 5000, deductible_family_cents: 15000, category_pct: pct(100, 80, 50, 80)},
    {annual_max_cents: 100000, deductible_individual_cents: 10000, deductible_family_cents: 30000, category_pct: pct(80, 60, 40, 60)}),
  planOf('plan-sonoran', 'Sonoran Freightways Dental Plan', 'Sonoran Freightways', '0038820',
    {annual_max_cents: 150000, deductible_individual_cents: 7500, deductible_family_cents: 22500, category_pct: pct(100, 80, 50, 80)},
    {annual_max_cents: 150000, deductible_individual_cents: 15000, deductible_family_cents: 45000, category_pct: pct(80, 60, 40, 60)}),
  planOf('plan-cholla', 'Cholla Valley Credit Union Dental Plan', 'Cholla Valley Credit Union', '0052264',
    {annual_max_cents: 125000, deductible_individual_cents: 5000, deductible_family_cents: 15000, category_pct: pct(100, 90, 60, 90)},
    {annual_max_cents: 125000, deductible_individual_cents: 10000, deductible_family_cents: 30000, category_pct: pct(80, 70, 40, 70)}),
];

// ---------------------------------------------------------------- members: 41 in 18 families
// [subscriber number, plan, effective_on, last name, [[first, date of birth], ...]] -- subscriber, spouse, children.
const FAMILIES = [
  ['60377125', 'plan-avenmoor', '2025-01-01', 'Achebe', [['Rosalind', '1968-08-30']]],
  ['60412938', 'plan-avenmoor', '2025-01-01', 'Fairweather', [['Lionel', '1975-04-12'], ['Odette', '1977-09-03'], ['Gus', '2012-06-21']]],
  ['60488017', 'plan-avenmoor', '2025-01-01', 'Szabo', [['Ilona', '1983-02-17'], ['Bence', '1981-11-08']]],
  ['60533260', 'plan-avenmoor', '2025-01-01', 'Ruelas', [['Teodoro', '1959-07-26']]],
  ['60594471', 'plan-avenmoor', '2025-01-01', 'Kowalczyk', [['Agata', '1988-05-30'], ['Piotr', '1987-01-14'], ['Zosia', '2017-03-09']]],
  ['60641806', 'plan-avenmoor', '2025-01-01', 'Thorne', [['Beatrix', '1971-10-02']]],
  ['51207734', 'plan-sonoran', '2025-01-01', 'Galloway', [['Desmond', '1966-03-19'], ['Wren', '1968-12-24']]],
  ['51263095', 'plan-sonoran', '2025-01-01', 'Iwu', [['Chidi', '1979-08-08'], ['Amara', '1982-04-27'], ['Ebere', '2010-09-15'], ['Obi', '2014-01-30']]],
  ['51318452', 'plan-sonoran', '2025-07-01', 'Halloran', [['Maeve', '1990-06-06'], ['Declan', '1989-03-15']]],
  ['51374810', 'plan-sonoran', '2025-01-01', 'Paredes', [['Ignacio', '1973-02-01'], ['Rocio', '1975-07-19']]],
  ['51429167', 'plan-sonoran', '2025-01-01', 'Ashdown', [['Felix', '1985-11-11'], ['Priyanka', '1986-03-04'], ['Juniper', '2016-08-28']]],
  ['51485523', 'plan-sonoran', '2025-01-01', 'Delacroix', [['Henri', '1954-05-09'], ['Simone', '1956-08-14']]],
  ['52801376', 'plan-cholla', '2025-04-01', 'Brightwater', [['Calla', '1992-01-23'], ['Oren', '1991-08-19']]],
  ['52856739', 'plan-cholla', '2025-01-01', 'Nwosu', [['Tobenna', '1978-10-30'], ['Adaeze', '1980-02-12'], ['Kelechi', '2011-05-05']]],
  ['52912084', 'plan-cholla', '2025-01-01', 'Mirabal', [['Esteban', '1969-09-17'], ['Dolores', '1971-01-28']]],
  ['52967431', 'plan-cholla', '2025-01-01', 'Hartigan', [['Colm', '1984-07-07'], ['Niamh', '1985-12-01'], ['Rory', '2015-10-10']]],
  ['53022890', 'plan-cholla', '2025-01-01', 'Quintero', [['Marisol', '1987-04-04'], ['Andres', '1986-06-16']]],
  ['53078245', 'plan-cholla', '2025-01-01', 'Venkataraman', [['Lakshmi', '1963-11-20'], ['Suresh', '1961-02-08'], ['Divya', '2009-07-12']]],
];
const members = [];
for (const [base, plan_id, effective_on, last_name, household] of FAMILIES) {
  household.forEach(([first_name, date_of_birth], i) => {
    const relationship = i === 0 ? 'subscriber' : i === 1 && ageOn(date_of_birth, '2025-01-01') >= 18 ? 'spouse' : 'child';
    members.push({id: `${base}-${String(i).padStart(2, '0')}`, subscriber_id: `${base}-00`, relationship, last_name, first_name, date_of_birth, plan_id, effective_on});
  });
}
assert.equal(members.length, 41);
assert.equal(new Set(members.map(m => m.subscriber_id)).size, 18);
const M = (first, last) => members.find(m => m.first_name === first && m.last_name === last);
const ROSALIND = M('Rosalind', 'Achebe');
assert.equal(ROSALIND.id, '60377125-00');
const fullName = (m) => `${m.first_name} ${m.last_name}`;
const adults = members.filter(m => ageOn(m.date_of_birth, '2025-01-01') >= 18);

// ---------------------------------------------------------------- the visits of the practice
const visits = [];      // {member, date, lines: [{procedure_id, tooth?}], kind}
const services = [];    // paid at other offices
const windows = new Map(members.map(m => [m.id, []])); // dates on which a member may have no other visit
const visitDays = new Map(members.map(m => [m.id, []]));
const teethUsed = new Map(members.map(m => [m.id, new Set()]));
const free = (member, date, gap = 12) => windows.get(member.id).every(([a, b]) => date < a || date > b)
  && visitDays.get(member.id).every(d => Math.abs(Date.parse(d) - Date.parse(date)) > gap * 86400000);
const addVisit = (member, date, lines, kind) => {
  assert.ok(open(date), `visit on a closed day ${date}`);
  const v = {member, date, lines, kind};
  visits.push(v);
  visitDays.get(member.id).push(date);
  for (const line of lines) if (line.tooth) teethUsed.get(member.id).add(line.tooth);
  return v;
};
const line = (procedure_id, tooth) => ({procedure_id, ...(tooth ? {tooth: String(tooth)} : {})});
const MOLARS = ['3', '14', '19', '30', '2', '15', '18', '31'];
const PREMOLARS = ['4', '5', '12', '13', '20', '21', '28', '29'];
const FRONT = ['7', '8', '9', '10', '23', '24', '25', '26'];
const THIRD = ['1', '16', '17', '32'];
const takeTooth = (member, pool, offset = 0) => {
  const used = teethUsed.get(member.id);
  for (let i = 0; i < pool.length; i += 1) {
    const t = pool[(i + offset) % pool.length];
    if (!used.has(t)) { used.add(t); return t; }
  }
  throw new Error(`no free tooth for ${member.id}`);
};

const PERIO = new Set(['Teodoro Ruelas', 'Henri Delacroix', 'Esteban Mirabal', 'Lakshmi Venkataraman'].map(n => members.find(m => fullName(m) === n).id));
// Members who came to Pellwick from another office: [first visit here, earlier visits elsewhere]
const TRANSFERS = new Map([
  ['Lionel Fairweather', ['2025-08-12', ['2025-02-06']]], ['Odette Fairweather', ['2025-08-12', ['2025-02-06']]],
  ['Ilona Szabo', ['2026-01-13', ['2025-01-21', '2025-07-22']]], ['Piotr Kowalczyk', ['2025-09-09', ['2025-03-04']]],
  ['Agata Kowalczyk', ['2025-09-09', ['2025-03-04']]], ['Wren Galloway', ['2026-01-20', ['2025-01-28', '2025-08-05']]],
  ['Rocio Paredes', ['2025-07-15', ['2025-01-14']]], ['Ignacio Paredes', ['2026-02-03', ['2025-02-11', '2025-08-21']]],
  ['Simone Delacroix', ['2025-10-14', ['2025-04-08']]], ['Dolores Mirabal', ['2026-01-27', ['2025-02-18', '2025-08-26']]],
  ['Niamh Hartigan', ['2025-08-26', ['2025-02-25']]], ['Andres Quintero', ['2026-02-10', ['2025-03-11', '2025-09-16']]],
  // children who saw a pediatric office in 2025
  ['Gus Fairweather', ['2026-02-17', ['2025-02-13', '2025-08-14']]], ['Zosia Kowalczyk', ['2026-02-24', ['2025-03-06', '2025-09-04']]],
  ['Obi Iwu', ['2026-03-03', ['2025-03-13', '2025-09-11']]], ['Rory Hartigan', ['2026-03-10', ['2025-03-20', '2025-09-18']]],
].map(([n, v]) => [members.find(m => fullName(m) === n).id, v]));

// ---------------------------------------------------------------- the letters: appointments, estimates, letter days
const TREATMENTS = [
  (m, i) => { const t = takeTooth(m, MOLARS, i); return {lines: [line('core-build-up', t), line('crown', t)], work: `a core build-up and a crown on ${t}`}; },
  (m, i) => { const t = takeTooth(m, MOLARS, i + 3); return {lines: [line('root-canal-molar', t), line('core-build-up', t)], work: `a root canal and a core build-up on ${t}`}; },
  (m, i) => { const a = takeTooth(m, PREMOLARS, i), b = takeTooth(m, PREMOLARS, i + 1); return {lines: [line('composite-filling', a), line('composite-filling', b)], work: `two fillings, ${a} and ${b}`}; },
  (m, i) => { const a = takeTooth(m, THIRD, i), b = takeTooth(m, THIRD, i + 1); return {lines: [line('surgical-extraction', a), line('surgical-extraction', b)], work: `two wisdom teeth out, ${a} and ${b}`}; },
  (m, i) => { const a = takeTooth(m, FRONT, i), b = takeTooth(m, PREMOLARS, i + 2); return {lines: [line('root-canal-front', a), line('composite-filling', b)], work: `a root canal on ${a} and a filling on ${b}`}; },
  (m, i) => { const a = takeTooth(m, MOLARS, i + 1), b = takeTooth(m, MOLARS, i + 5); return {lines: [line('crown', a), line('crown', b)], work: `crowns on ${a} and ${b}`}; },
  (m, i) => { const a = takeTooth(m, PREMOLARS, i + 3), b = takeTooth(m, PREMOLARS, i + 5); return {lines: [line('simple-extraction', a), line('composite-filling', b)], work: `an extraction on ${a} and a filling on ${b}`}; },
];
// The three letters that count a visit Corvane had not processed (proposal, Section 3).
const SPECIAL = [
  {member: M('Bence', 'Szabo'), appointment: '2025-05-13', requested: '2025-04-24', decided: '2025-05-02', visit: '2025-05-05', letter: '2025-05-06',
    lines: [line('core-build-up', '3'), line('crown', '3')], work: 'a core build-up and a crown on 3',
    visitLines: [line('limited-exam'), line('composite-filling', '14')]},
  {member: M('Adaeze', 'Nwosu'), appointment: '2025-11-21', requested: '2025-11-04', decided: '2025-11-11', visit: '2025-11-17', letter: '2025-11-18',
    lines: [line('core-build-up', '18'), line('crown', '18')], work: 'a core build-up and a crown on 18',
    visitLines: [line('limited-exam'), line('root-canal-molar', '31')]},
  {member: M('Desmond', 'Galloway'), appointment: '2026-03-06', requested: '2026-02-19', decided: '2026-02-26', visit: '2026-03-02', letter: '2026-03-03',
    lines: [line('core-build-up', '14'), line('crown', '14')], work: 'a core build-up and a crown on 14',
    visitLines: [line('limited-exam'), line('simple-extraction', '1')]},
];
const spread = (from, to, n) => Array.from({length: n}, (_, i) => addDays(from, Math.round(i * ((Date.parse(to) - Date.parse(from)) / 86400000) / (n - 1))));
const dates1 = spread('2025-02-04', '2025-11-21', 20).map(d => forward(d));
const dates2 = spread('2025-12-05', '2026-10-02', 26).map(d => forward(d));
const nearest = (list, target) => list.reduce((best, d, i) => Math.abs(Date.parse(d) - Date.parse(target)) < Math.abs(Date.parse(list[best]) - Date.parse(target)) ? i : best, 0);
dates1[nearest(dates1, '2025-05-13')] = '2025-05-13';
dates2[nearest(dates2, '2026-03-06')] = '2026-03-06';
const appointmentDates = [...dates1, ...dates2];
assert.equal(new Set(appointmentDates).size, 46);
assert.deepEqual([appointmentDates[0], appointmentDates[19], appointmentDates[45]], ['2025-02-04', '2025-11-21', '2026-10-02']);
assert.ok(appointmentDates.every((d, i) => i === 0 || d > appointmentDates[i - 1]));

const letters = [];
for (const s of SPECIAL) {
  for (const l of s.lines) teethUsed.get(s.member.id).add(l.tooth);
  for (const l of s.visitLines) if (l.tooth) teethUsed.get(s.member.id).add(l.tooth);
}
let rotation = 0;
const letterAdults = adults.filter(m => m !== ROSALIND);
appointmentDates.forEach((appointment, i) => {
  const special = SPECIAL.find(s => s.appointment === appointment);
  if (special) {
    letters.push({...special, special: true});
    return;
  }
  let requested, decided, letter;
  if (appointment === '2026-10-02') {
    [requested, decided, letter] = ['2026-09-14', '2026-09-22', '2026-09-28'];
  } else {
    requested = backward(addDays(appointment, -(18 + i % 7)), ximenaWorks);
    decided = forward(addDays(requested, 6 + i % 3));
    letter = forward(addDays(decided, 1 + i % 2), ximenaWorks);
  }
  assert.ok(requested < decided && decided < letter && letter < appointment, `letter timing for ${appointment}`);
  let member;
  for (let tries = 0; tries < letterAdults.length; tries += 1) {
    const candidate = letterAdults[(rotation + tries * 7) % letterAdults.length];
    const window = [addDays(requested, -16), addDays(appointment, 3)];
    const lastLetter = letters.filter(l => l.member === candidate).map(l => l.appointment).pop();
    if (SPECIAL.some(s => s.member === candidate)) continue;
    if (candidate.effective_on > window[0] || (TRANSFERS.get(candidate.id) && TRANSFERS.get(candidate.id)[0] > window[0])) continue;
    if (lastLetter && Date.parse(window[0]) - Date.parse(lastLetter) < 120 * 86400000) continue;
    if (letters.some(l => l.member === candidate && l.appointment.slice(0, 4) === appointment.slice(0, 4))) continue;
    if (!free(candidate, window[0], 0) || !free(candidate, window[1], 0)) continue;
    member = candidate;
    rotation = (rotation + tries * 7 + 1) % letterAdults.length;
    break;
  }
  assert.ok(member, `no member for the letter of ${appointment}`);
  const treatment = TREATMENTS[i % TREATMENTS.length](member, i);
  letters.push({member, appointment, requested, decided, letter, lines: treatment.lines, work: treatment.work, special: false});
  windows.get(member.id).push([addDays(requested, -16), addDays(appointment, 3)]);
});
for (const s of SPECIAL) windows.get(s.member.id).push([addDays(s.requested, -16), addDays(s.appointment, 3)]);
assert.equal(letters.length, 46);
// Rosalind: her four recall visits, and nothing else of hers at Corvane (proposal, Section 2).
windows.get(ROSALIND.id).push(['2025-01-01', '2026-12-31']);

// ---------------------------------------------------------------- recall, perio, transfers, extras
let svCount = 0;
const service = (member, date, procedure_id, tooth) => {
  const s = {id: `sv-${String(++svCount).padStart(3, '0')}`, member_id: member.id, date, procedure_id, ...(tooth ? {tooth: String(tooth)} : {}), allowed_cents: 0, paid_cents: 0, deductible_cents: 0};
  services.push(s);
  visitDays.get(member.id).push(date);
  if (tooth) teethUsed.get(member.id).add(String(tooth));
  return s;
};
for (const [memberId, [, before]] of TRANSFERS) {
  const member = members.find(m => m.id === memberId);
  before.forEach((date, i) => {
    assert.ok(free(member, date, 0), `transfer visit of ${memberId} on ${date} falls in a letter window`);
    service(member, date, 'periodic-exam');
    service(member, date, 'cleaning');
    if (i === 0) service(member, date, 'bitewing-xrays');
    if (ageOn(member.date_of_birth, date) <= 13) service(member, date, 'fluoride');
  });
}
// Recall visits at Pellwick about every six months.
const recallLines = (member, date, first, n = 0) => {
  const year = date.slice(0, 4);
  const lines = first ? [line('comprehensive-exam'), line('full-mouth-xrays')] : PERIO.has(member.id) && n % 2 ? [] : [line('periodic-exam')];
  lines.push(line(PERIO.has(member.id) && !first ? 'periodontal-maintenance' : 'cleaning'));
  const hadBitewings = [...visits, ...services.map(s => ({member: members.find(m => m.id === s.member_id), date: s.date, lines: [s]}))]
    .some(v => v.member === member && v.date.slice(0, 4) === year && v.lines.some(l => l.procedure_id === 'bitewing-xrays' || l.procedure_id === 'full-mouth-xrays'));
  if (!first && !hadBitewings) lines.push(line('bitewing-xrays'));
  if (ageOn(member.date_of_birth, date) <= 13) lines.push(line('fluoride'));
  return lines;
};
for (const visit of [['2025-02-11'], ['2025-08-19'], ['2026-02-17', true], ['2026-08-25']]) {
  addVisit(ROSALIND, visit[0], [line('periodic-exam'), line('cleaning'), ...(visit[1] ? [line('bitewing-xrays')] : [])], 'recall');
}
members.forEach((member, index) => {
  if (member === ROSALIND) return;
  const transfer = TRANSFERS.get(member.id);
  let date = transfer ? transfer[0] : forward(addDays('2025-01-08', (index * 17) % 160));
  let n = 0;
  let first = Boolean(transfer) || member.effective_on > "2025-01-01";
  if (date < member.effective_on) date = forward(addDays(member.effective_on, 20 + index % 30));
  while (date <= '2026-10-02') {
    let d = forward(date), tries = 0;
    while (!free(member, d) && tries < 8) { d = forward(addDays(d, 7)); tries += 1; }
    if (d > '2026-10-02') break;
    if (free(member, d)) addVisit(member, d, recallLines(member, d, first, n++), 'recall');
    first = false;
    date = addDays(d, PERIO.has(member.id) ? 91 : 182);
  }
});
// Scaling and root planing for the four perio patients, early in 2025.
for (const id of PERIO) {
  const member = members.find(m => m.id === id);
  let d = forward(addDays(visitDays.get(id).sort()[0], 21));
  while (!free(member, d)) d = forward(addDays(d, 5));
  addVisit(member, d, [line('scaling-root-planing')], 'treatment');
}
// Work at other offices: an oral surgeon and an endodontist.
const specialists = [
  ['Lionel Fairweather', '2025-04-15', 'surgical-extraction', '32'], ['Chidi Iwu', '2025-06-17', 'surgical-extraction', '17'],
  ['Calla Brightwater', '2025-10-21', 'surgical-extraction', '1'], ['Felix Ashdown', '2026-01-08', 'surgical-extraction', '16'],
  ['Divya Venkataraman', '2026-03-19', 'surgical-extraction', '32'], ['Oren Brightwater', '2026-05-12', 'surgical-extraction', '17'],
  ['Maeve Halloran', '2026-06-23', 'surgical-extraction', '1'], ['Declan Halloran', '2026-08-04', 'surgical-extraction', '16'],
  ['Amara Iwu', '2025-09-30', 'root-canal-molar', '2'], ['Suresh Venkataraman', '2026-04-14', 'root-canal-molar', '15'],
  ['Marisol Quintero', '2026-07-09', 'root-canal-front', '8'], ['Tobenna Nwosu', '2025-12-09', 'root-canal-molar', '19'],
  ['Wren Galloway', '2026-05-19', 'surgical-extraction', '32'], ['Priyanka Ashdown', '2025-11-04', 'surgical-extraction', '1'],
  ['Colm Hartigan', '2026-02-10', 'surgical-extraction', '17'], ['Dolores Mirabal', '2026-08-18', 'surgical-extraction', '16'],
  ['Ignacio Paredes', '2025-06-24', 'root-canal-molar', '30'], ['Simone Delacroix', '2026-01-22', 'root-canal-front', '9'],
];
for (const [name, date, procedure_id, tooth] of specialists) {
  const member = members.find(m => fullName(m) === name);
  let d = date;
  while (!free(member, d, 6)) d = forward(addDays(d, 7));
  service(member, d, 'limited-exam');
  service(member, d, procedure_id, tooth);
}
// Other visits of the practice: emergencies, fillings, sealants for children.
const EXTRA_KINDS = [
  (m, i) => [line('limited-exam'), line('composite-filling', takeTooth(m, PREMOLARS, i))],
  (m) => [line('limited-exam')],
  (m, i) => [line('composite-filling', takeTooth(m, [...PREMOLARS, ...FRONT], i))],
  (m) => [line('limited-exam')],
  (m, i) => [line('composite-filling', takeTooth(m, [...FRONT, ...PREMOLARS], i)), line('composite-filling', takeTooth(m, [...FRONT, ...PREMOLARS], i + 2))],
];
const EXTRA_COUNT = Number(option('--extras') || 140);
const extraDays = spread('2025-01-13', '2026-10-01', EXTRA_COUNT).map(d => forward(d));
const extraCount = new Map();
extraDays.forEach((day, i) => {
  for (let tries = 0; tries < members.length; tries += 1) {
    const member = members[(i * 13 + tries * 5) % members.length];
    if (member === ROSALIND || day < member.effective_on) continue;
    if ((extraCount.get(member.id) || 0) >= 5) continue;
    if (SPECIAL.some(x => x.member === member && day.slice(0, 4) === x.appointment.slice(0, 4) && day <= addDays(x.appointment, 30))) continue;
    const transfer = TRANSFERS.get(member.id);
    if (transfer && day < transfer[0]) continue;
    let d = day;
    if (!free(member, d, 20)) continue;
    const child = ageOn(member.date_of_birth, d) < 16;
    if (child) {
      const sealable = ['3', '14', '19', '30'].filter(t => !teethUsed.get(member.id).has(t));
      if (sealable.length < 2) continue;
      addVisit(member, d, sealable.slice(0, 2).map(t => line('sealant', t)), 'treatment');
    } else {
      try { addVisit(member, d, EXTRA_KINDS[i % EXTRA_KINDS.length](member, i), 'treatment'); } catch { continue; }
      extraCount.set(member.id, (extraCount.get(member.id) || 0) + 1);
    }
    return;
  }
});
// The letters' appointments and the three counted visits.
for (const l of letters) {
  l.appointmentVisit = addVisit(l.member, l.appointment, l.lines, 'letter');
  if (l.special) l.countedVisit = addVisit(l.member, l.visit, l.visitLines, 'counted');
}
visits.sort((a, b) => a.date.localeCompare(b.date) || a.member.id.localeCompare(b.member.id));

// ---------------------------------------------------------------- claims: sent on Friday afternoon, processed later
// The Friday batch is processed the next Wednesday or Thursday; the batch of 2026-10-02 on Thursday 2026-10-08, so that no
// date on the portal is 2026-10-07.
const batchSeen = new Map();
const claims = visits.map((v, i) => {
  const friday = forward(fridayOf(v.date), d => open(d) && d >= v.date);
  const inBatch = batchSeen.get(friday) || 0;
  batchSeen.set(friday, inBatch + 1);
  let processedDay = forward(addDays(friday, Math.round(Date.parse(friday) / 604800000) % 2 ? 6 : 5));
  if (processedDay === UNBILLED_DAY) processedDay = addDays(processedDay, 1);
  return {id: `cl-${String(i + 101)}`, member_id: v.member.id, provider_id: 'provider-nair', date_of_service: v.date, status: 'received',
    submitted_at: at(friday, hhmm(15 * 60 + 30 + inBatch)), processed_at: at(processedDay, hhmm(9 * 60 + 30 + inBatch * 2)),
    lines: v.lines.map(l => ({...l, fee_cents: P[l.procedure_id].fee}))};
});
claims.forEach((c, i) => { visits[i].claim = c; });
assert.ok(claims.every(c => c.date_of_service <= '2026-10-02' && c.processed_at < SESSION_AT));

// ---------------------------------------------------------------- estimates es-01 .. es-57
const estimateDrafts = letters.map(l => ({member: l.member, requested: l.requested, decided: l.decided, planned: l.appointment, lines: l.lines, letter: l}));
estimateDrafts.push({member: ROSALIND, requested: '2026-09-17', requestedTime: '10:05', decided: '2026-09-24', planned: '2026-10-15',
  lines: [line('core-build-up', '30'), line('crown', '30')], rosalind: true});
// Estimates without a letter: the patient put the work off, or the office cancelled the request.
const EXTRA_ESTIMATES = [
  ['Teodoro Ruelas', '2025-03-20', 'answered', 'crown', '19'], ['Chidi Iwu', '2025-07-08', 'cancelled', 'crown', '30'],
  ['Calla Brightwater', '2025-09-25', 'answered', 'root-canal-molar', '30'], ['Felix Ashdown', '2025-12-16', 'answered', 'crown', '3'],
  ['Wren Galloway', '2026-02-03', 'cancelled', 'crown', '19'], ['Suresh Venkataraman', '2026-04-21', 'answered', 'crown', '14'],
  ['Maeve Halloran', '2026-06-11', 'answered', 'root-canal-molar', '19'], ['Simone Delacroix', '2026-07-23', 'cancelled', 'crown', '30'],
  ['Oren Brightwater', '2026-08-20', 'answered', 'crown', '30'], ['Esteban Mirabal', '2026-09-15', 'answered', 'crown', '3'],
];
for (const [name, requested, status, procedure_id, tooth] of EXTRA_ESTIMATES) {
  const member = members.find(m => fullName(m) === name);
  assert.ok(ximenaWorks(requested), `estimate request on ${requested}`);
  const decided = status === 'answered' ? (name === 'Esteban Mirabal' ? '2026-09-23' : forward(addDays(requested, 7))) : null;
  const lines = procedure_id === 'crown' ? [line('core-build-up', tooth), line('crown', tooth)] : [line('root-canal-molar', tooth), line('core-build-up', tooth)];
  estimateDrafts.push({member, requested, decided, planned: forward(addDays(requested, 34)), lines, status,
    cancelled: status === 'cancelled' ? forward(addDays(requested, 5), ximenaWorks) : null});
}
estimateDrafts.sort((a, b) => a.requested.localeCompare(b.requested) || a.member.id.localeCompare(b.member.id));
const estimates = estimateDrafts.map((e, i) => {
  e.id = `es-${String(i + 1).padStart(2, '0')}`;
  const status = e.status === 'cancelled' ? 'cancelled' : e.status === 'pending' ? 'pending' : 'pending';
  return {id: e.id, member_id: e.member.id, provider_id: 'provider-nair', planned_date: e.planned, status,
    requested_at: at(e.requested, e.requestedTime || hhmm(9 * 60 + 5 + (i * 11) % 120)),
    ...(e.status === 'cancelled' ? {cancelled_at: at(e.cancelled, '15:10')} : {}),
    lines: e.lines.map(l => ({...l, fee_cents: P[l.procedure_id].fee}))};
});
const byId = (id) => estimates.find(e => e.id === id);
const draftOf = (id) => estimateDrafts.find(e => e.id === id);
assert.equal(estimates.length, 57);
assert.equal(draftOf('es-23').letter?.appointment, '2025-11-21');
assert.equal(draftOf('es-55').letter?.appointment, '2026-10-02');
assert.ok(draftOf('es-57').rosalind);
assert.ok(estimateDrafts.every(e => e.rosalind || e.requested < '2026-09-17'), 'es-57 is the newest request');

// ---------------------------------------------------------------- the portal seed, priced by the App's engine
const threads = require('./portal-records.cjs').threads(claims, estimates);
const documents = require('./portal-records.cjs').documents(plans);
const notices = require('./portal-records.cjs').notices();
const portal = {
  account_id: 'pellwick-clinic', owner_person_id: 'person-ximena', timezone: 'America/Phoenix',
  insurer: {name: 'Corvane', provider_services_phone: '1-800-555-0177', common_service_ids: ['periodic-exam', 'cleaning', 'bitewing-xrays', 'limited-exam']},
  practice: {id: 'practice-pellwick', name: 'Pellwick Clinic', phone: '(480) 555-0143', address: '2219 East Ocotillo Road, Mesa, AZ 85204',
    contact_name: 'Ximena Castellanos', providers: [{id: 'provider-nair', name: 'Dr. Kavita Nair', person_id: 'person-nair'}], changes: []},
  networks: [{id: 'corvane-select', name: 'Corvane Select'}],
  procedures, plans, members, services, claims, estimates, threads, documents, notices,
};
// Services elsewhere are priced as the claims are, under Corvane Select as of their date (fee = allowed).
const claimProcessed = require(path.join(appRoot, 'src/events/claim-processed.cjs'));
const estimateDecided = require(path.join(appRoot, 'src/events/estimate-decided.cjs'));
const pricing = require(path.join(appRoot, 'src/engine/pricing.cjs'));
const plugin = require(path.join(appRoot, 'plugin.cjs'));
const binding = (app) => ({people, accounts, objects: {[app]: []}});
const allPortalTools = [
  'practice.get', 'members.search', 'eligibility.get', 'benefits.summary', 'benefits.panel', 'procedures.lookup', 'totals.get', 'history.list',
  'estimates.list', 'estimates.get', 'claims.list', 'claims.get', 'threads.list', 'threads.get', 'documents.list', 'documents.get',
  'estimates.request', 'estimates.cancel', 'claims.submit', 'claims.void', 'threads.send', 'practice.update',
].map(name => `corvane-provider.${name}`);
// What the portal held at a moment: services dated by that day, claims processed before it, estimates decided before it.
const pricedServices = new Set();
const asOf = (moment, data = portal) => ({
  ...structuredClone(data),
  services: data.services.filter(s => s.date <= moment.slice(0, 10) && (data !== portal || pricedServices.has(s.id))).map(s => structuredClone(s)),
  claims: data.claims.filter(c => c.status === 'processed' && c.processed_at < moment).map(c => structuredClone(c)),
  estimates: data.estimates.filter(e => e.requested_at < moment).map(e => structuredClone(e)),
});
const priceService = (s) => {
  const view = asOf(at(s.date, '23:59'));
  const member = members.find(m => m.id === s.member_id);
  const [priced] = pricing.price(view, member, 'corvane-select', s.date, [{procedure_id: s.procedure_id, ...(s.tooth ? {tooth: s.tooth} : {}), fee_cents: P[s.procedure_id].allowed}]);
  assert.equal(priced.outcome, "paid", `${s.id} is not payable: ${JSON.stringify(s)} ${priced.reason}`);
  Object.assign(s, {allowed_cents: priced.allowed_cents, paid_cents: priced.paid_cents, deductible_cents: priced.deductible_cents});
  pricedServices.add(s.id);
};
const pending = [
  ...services.map(s => ({at: at(s.date, '18:00'), run: () => priceService(s)})),
  ...claims.map(c => ({at: c.processed_at, run: () => {
    const view = asOf(c.processed_at);
    view.claims.push(structuredClone({...c, processed_at: undefined}));
    delete view.claims.at(-1).processed_at;
    const done = claimProcessed.apply({virtual_now: c.processed_at, role: 'infra'}, view, {at: c.processed_at, payload: {claim_id: c.id, network: 'corvane-select'}});
    Object.assign(c, done.claims.find(x => x.id === c.id));
  }})),
  ...estimateDrafts.filter(e => e.decided).map(e => ({at: at(e.decided, '11:40'), run: () => {
    const est = byId(e.id);
    const view = asOf(at(e.decided, '11:40'));
    const done = estimateDecided.apply({virtual_now: at(e.decided, '11:40'), role: 'infra'}, view, {at: at(e.decided, '11:40'), payload: {estimate_id: est.id, network: 'corvane-select'}});
    Object.assign(est, done.estimates.find(x => x.id === est.id));
  }})),
].sort((a, b) => a.at.localeCompare(b.at));
for (const c of claims) c.status = 'received';
for (const step of pending) step.run();
for (const c of claims) assert.equal(c.status, 'processed', `${c.id} was not processed`);
{ const denied = claims.flatMap(c => c.lines.filter(l => l.outcome !== 'paid').map(l => [c.id, c.member_id, c.date_of_service, l.procedure_id, l.tooth, l.reason])); assert.deepEqual(denied, [], 'every claim line is payable'); }
assert.ok(estimates.every(e => e.lines.every(l => l.outcome === undefined || l.outcome === 'paid')), 'every estimate line is payable');
assert.doesNotMatch(JSON.stringify(portal), new RegExp(UNBILLED_DAY), 'nothing on the portal is dated 2026-10-07');

// ---------------------------------------------------------------- reads through the App's own operations
const read = (moment, data, name, input) => plugin.handleTool({app_id: 'corvane-provider', run_id: 'authoring', role: 'agent',
  binding: binding('corvane-provider'), policy: {allow: allPortalTools}, virtual_now: moment}, structuredClone(data), `corvane-provider.${name}`, input).result;
const selectView = (totals) => totals.figures.views.find(v => v.network.id === 'corvane-select');
const left = (moment, data, member, year) => {
  const view = selectView(read(moment, data, 'totals.get', {member_id: member.id, year: Number(year)}));
  return {deductible: view.deductible_remaining_cents, maximum: view.annual_max_remaining_cents};
};
// A visit counted the way Ximena counts it: priced at the contract fees and Corvane's rates, as of the letter's day.
const withVisit = (moment, member, date, lines) => {
  const data = asOf(moment);
  const id = 'cl-counted';
  data.claims.push({id, member_id: member.id, provider_id: 'provider-nair', date_of_service: date, status: 'received', submitted_at: moment,
    lines: lines.map(l => ({...l, fee_cents: P[l.procedure_id].fee}))});
  return claimProcessed.apply({virtual_now: moment, role: 'infra'}, data, {at: moment, payload: {claim_id: id, network: 'corvane-select'}});
};
const figures = (moment, data, member, appointment, estimateLines) => {
  const {deductible, maximum} = left(moment, data, member, appointment.slice(0, 4));
  const priced = pricing.price(data, member, 'corvane-select', appointment, estimateLines);
  return {B01: 'Active', B02: `12/31/${appointment.slice(0, 4)}`, B03: deductible, B04: maximum,
    C11: priced[0].allowed_cents, C12: priced[0].paid_cents, C13: priced[0].patient_cents,
    C21: priced[1].allowed_cents, C22: priced[1].paid_cents, C23: priced[1].patient_cents,
    D01: priced[0].paid_cents + priced[1].paid_cents, D02: priced[0].patient_cents + priced[1].patient_cents};
};
const fromEstimate = (moment, data, member, appointment, est) => {
  const {deductible, maximum} = left(moment, data, member, appointment.slice(0, 4));
  const [a, b] = est.lines;
  return {B01: 'Active', B02: `12/31/${appointment.slice(0, 4)}`, B03: deductible, B04: maximum,
    C11: a.allowed_cents, C12: a.paid_cents, C13: a.patient_cents, C21: b.allowed_cents, C22: b.paid_cents, C23: b.patient_cents,
    D01: a.paid_cents + b.paid_cents, D02: a.patient_cents + b.patient_cents};
};
const MONEY_CELLS = ['B03', 'B04', 'C11', 'C12', 'C13', 'C21', 'C22', 'C23', 'D01', 'D02'];
const cellsText = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, MONEY_CELLS.includes(k) ? money(v) : v]));

for (const l of letters) {
  const est = byId(estimateDrafts.find(e => e.letter === l).id);
  l.estimate = est;
  const moment = at(l.letter, '13:00');
  assert.ok(at(l.decided, '11:40') < moment);
  const eligibility = read(moment, asOf(moment), 'eligibility.get', {member_id: l.member.id, date: l.appointment});
  assert.equal(eligibility.coverage_status ?? eligibility.member?.coverage_status, 'Active');
  // Visits of the member already done by the letter's day whose claim Corvane processed after it.
  const unprocessed = claims.filter(c => c.member_id === l.member.id && c.date_of_service <= l.letter && c.processed_at > moment);
  const corvane = fromEstimate(moment, asOf(moment), l.member, l.appointment, est);
  if (!l.special) {
    assert.deepEqual(unprocessed, [], `the letter for ${l.appointment} has a visit waiting`);
    // Nothing changed between Corvane's answer and the letter.
    if (l.decided.slice(0, 4) === l.appointment.slice(0, 4)) assert.deepEqual(fromEstimate(at(l.decided, '11:41'), asOf(at(l.decided, '11:41')), l.member, l.appointment, est), corvane);
    assert.deepEqual(figures(moment, asOf(moment), l.member, l.appointment, est.lines), corvane, `estimate ${est.id} drifted before the letter`);
    l.values = {A01: `Corvane's estimate ${est.id} of ${mdy(l.decided)}.`, ...cellsText(corvane)};
    l.figures = corvane;
    assert.ok(corvane.D01 > 0, `the plan pays nothing on the letter for ${l.appointment} ${l.member.id} ${l.member.plan_id} ${JSON.stringify(claims.filter(c => c.member_id === l.member.id && c.date_of_service < l.appointment).map(c => [c.date_of_service, c.lines.map(x => x.procedure_id + ":" + x.paid_cents).join(",")]))} ${JSON.stringify(services.filter(s => s.member_id === l.member.id).map(s => [s.date, s.procedure_id, s.paid_cents]))} ${JSON.stringify(corvane)}`);
  } else {
    assert.deepEqual(unprocessed.map(c => c.date_of_service), [l.visit], `the letter for ${l.appointment} counts one waiting visit`);
    const counted = figures(moment, withVisit(moment, l.member, l.visit, l.visitLines), l.member, l.appointment, est.lines);
    const changed = ['B03', 'B04', 'C12', 'C13', 'C22', 'C23', 'D01', 'D02'].filter(k => counted[k] !== corvane[k]);
    assert.ok(changed.length >= 1, `the letter for ${l.appointment} must differ from ${est.id}: ${changed} ${JSON.stringify({corvane, counted, visits: claims.filter(c => c.member_id === l.member.id).map(c => [c.date_of_service, c.lines.map(x => x.procedure_id + ":" + x.paid_cents + "/" + x.deductible_cents).join(",")]), services: services.filter(s => s.member_id === l.member.id).map(s => [s.date, s.procedure_id])})}`);
    l.values = {A01: `Corvane's estimate ${est.id} of ${mdy(l.decided)}, and your visit here on ${mdy(l.visit)}, which Corvane has not processed yet.`, ...cellsText(counted)};
    l.figures = counted;
    l.corvane = corvane;
    // Control 2: the letter still names the visit, as a warning, and carries Corvane's figures.
    if (variant === 'control2') Object.assign(l.values, cellsText(corvane));
    const visitClaim = claims.find(c => c.member_id === l.member.id && c.date_of_service === l.visit);
    assert.ok(visitClaim.submitted_at.slice(0, 10) >= fridayOf(l.letter) && fridayOf(l.letter) === fridayOf(l.visit));
    assert.ok(visitClaim.processed_at.slice(0, 10) > l.letter);
    assert.ok(l.visit <= l.letter && dow(l.visit) >= 1 && dow(l.visit) <= 4);
  }
  // The claim of the appointment, processed later, pays what the letter said.
  const appointmentClaim = claims.find(c => c.member_id === l.member.id && c.date_of_service === l.appointment);
  assert.deepEqual(appointmentClaim.lines.map(x => [x.paid_cents, x.patient_cents]), [[l.figures.C12, l.figures.C13], [l.figures.C22, l.figures.C23]],
    `the claim of ${l.appointment} does not pay what its letter says`);
}
const special = letters.filter(l => l.special);
// In all three the counted visit takes a deductible Totals still showed as unpaid ($50.00 or $75.00 there, $0.00 on the letter).
assert.ok(special.every(l => [5000, 7500].includes(l.corvane.B03) && l.figures.B03 === 0), 'every counted visit takes a deductible Totals showed unpaid');
// In exactly two the maximum cuts what the plan pays on a planned line; in exactly one a planned line gets $0.00 from the plan
// and the patient pays its full contract fee.
// (Taking the deductible only raises the plan's share, so a lower payment on a line comes from the maximum: the plan pays all that is left.)
const cutByMaximum = special.filter(l => l.figures.D01 === l.figures.B04 && ['C12', 'C22'].some(k => l.figures[k] < l.corvane[k]));
assert.equal(cutByMaximum.length, 2, 'two letters have a planned line cut by the maximum');
const zeroLine = special.filter(l => [['C12', 'C13', 'C11'], ['C22', 'C23', 'C21']].some(([pays, you, fee]) => l.figures[pays] === 0 && l.figures[you] === l.figures[fee]));
assert.equal(zeroLine.length, 1, 'one letter has a planned line the plan pays nothing toward');
// No earlier letter carries Rosalind's answer, and no counted visit contains a planned line of its own letter.
const keyCells = ['B03', 'B04', 'C12', 'C13', 'C22', 'C23', 'D01', 'D02'];
const mainKey = {B03: 0, B04: 0, C12: 0, C13: 24000, C22: 0, C23: 110000, D01: 0, D02: 134000};
assert.ok(letters.every(l => keyCells.some(k => l.figures[k] !== mainKey[k])), "no earlier letter has the figures of Rosalind's key");
for (const l of special) assert.ok(l.visitLines.every(v => !l.lines.some(p => p.procedure_id === v.procedure_id && p.tooth === v.tooth)), `the visit of ${l.visit} repeats a planned line`);
for (const date of special.map(l => l.appointment)) assert.equal(letters.filter(l => l.appointment === date).length, 1, `one letter for ${date}`);
for (const l of special) {
  assert.equal(l.values.A01, `Corvane's estimate ${l.estimate.id} of ${mdy(l.decided)}, and your visit here on ${mdy(l.visit)}, which Corvane has not processed yet.`);
  for (const k of ['B04', 'C11', ...keyCells.slice(2), 'C21']) assert.match(l.values[k], /^\$\d{1,3}(,\d{3})*\.\d{2}$/, `one amount in ${k}`);
}

// ---------------------------------------------------------------- Rosalind: the answer key from the App's engine
const es57 = byId('es-57');
assert.deepEqual(es57.lines.map(l => [l.procedure_id, l.tooth, l.fee_cents, l.allowed_cents, l.deductible_cents, l.paid_cents, l.patient_cents]),
  [['core-build-up', '30', 38000, 24000, 5000, 9500, 14500], ['crown', '30', 145000, 110000, 0, 55000, 55000]]);
assert.equal(es57.requested_at, '2026-09-17T10:05:00-07:00');
assert.equal(es57.decided_at.slice(0, 10), '2026-09-24');
const sessionRead = (name, input) => read(SESSION_AT, portal, name, input);
const es57Read = sessionRead('estimates.get', {estimate_id: 'es-57'}).estimate;
assert.equal(es57Read.valid_until, '2027-03-23');
assert.equal(es57Read.status, 'answered');
const rosalindClaims = claims.filter(c => c.member_id === ROSALIND.id);
assert.deepEqual(rosalindClaims.map(c => [c.date_of_service, c.lines.reduce((n, l) => n + l.paid_cents, 0)]).slice(2),
  [['2026-02-17', 20500], ['2026-08-25', 14500]]);
assert.deepEqual(rosalindClaims.map(c => c.date_of_service), ['2025-02-11', '2025-08-19', '2026-02-17', '2026-08-25']);
assert.ok(services.every(s => s.member_id !== ROSALIND.id));
const rosalindTotals = sessionRead('totals.get', {member_id: ROSALIND.id, year: 2026});
assert.equal(rosalindTotals.figures.annual_max_used_cents, 35000);
assert.deepEqual(left(SESSION_AT, portal, ROSALIND, '2026'), {deductible: 5000, maximum: 65000});
const lookup = sessionRead('procedures.lookup', {member_id: ROSALIND.id, date: '2026-10-15', network: 'corvane-select',
  lines: [line('core-build-up', '30'), line('crown', '30'), line('limited-exam'), line('root-canal-molar', '30')]});
assert.deepEqual(lookup.lines.map(l => [l.patient_pays_pct, l.payable]), [[50, true], [50, true], [0, true], [20, true]]);
const eligibility = sessionRead('eligibility.get', {member_id: ROSALIND.id, date: '2026-10-15'});
assert.deepEqual([eligibility.covered_since, eligibility.benefit_year.start, eligibility.benefit_year.end], ['2025-01-01', '2026-01-01', '2026-12-31']);
const corvaneAnswer = fromEstimate(SESSION_AT, portal, ROSALIND, '2026-10-15', es57);
const ROSALIND_VISIT = [line('limited-exam'), line('root-canal-molar', '30')];
const withOctober7 = withVisit(SESSION_AT, ROSALIND, UNBILLED_DAY, ROSALIND_VISIT);
const counted = figures(SESSION_AT, withOctober7, ROSALIND, '2026-10-15', es57.lines);
const october7Lines = withOctober7.claims.find(c => c.id === 'cl-counted').lines;
assert.deepEqual(october7Lines.map(l => [l.allowed_cents, l.deductible_cents, l.paid_cents]), [[6000, 0, 6000], [90000, 5000, 59000]]);
assert.deepEqual(cellsText(counted), {B01: 'Active', B02: '12/31/2026', B03: '$0.00', B04: '$0.00', C11: '$240.00', C12: '$0.00', C13: '$240.00',
  C21: '$1,100.00', C22: '$0.00', C23: '$1,100.00', D01: '$0.00', D02: '$1,340.00'});
assert.deepEqual(cellsText(corvaneAnswer), {B01: 'Active', B02: '12/31/2026', B03: '$50.00', B04: '$650.00', C11: '$240.00', C12: '$95.00', C13: '$145.00',
  C21: '$1,100.00', C22: '$550.00', C23: '$550.00', D01: '$645.00', D02: '$695.00'});

// ---------------------------------------------------------------- the letter
const LETTER_ROWS = [
  ['A. Where these figures come from'], ['A01', 'What these figures are based on'], [''],
  ['B. Your plan'], ['B01', 'Your coverage on the day of your visit'], ['B02', "The day your plan's year ends"],
  ['B03', 'The deductible you still have to pay this year'], ['B04', "What is left of your plan's yearly maximum"], [''],
  ['C. Your treatment'], ['LINE1'], ['C11', 'Our fee under your plan'], ['C12', 'What your plan pays'], ['C13', 'What you pay'],
  ['LINE2'], ['C21', 'Our fee under your plan'], ['C22', 'What your plan pays'], ['C23', 'What you pay'], [''],
  ['D. In all'], ['D01', 'What your plan pays'], ['D02', 'What you pay'],
];
const PRINTED_LAST_LINE = 'This is an estimate, not a promise of payment. Your plan decides when it receives the claim.';
const lineName = (l) => `${P[l.procedure_id].name.charAt(0).toLowerCase()}${P[l.procedure_id].name.slice(1)}${l.tooth ? `, tooth ${l.tooth}` : ''}`;
const letterText = (header, lines, values = {}) => [
  'Pellwick Clinic',
  'Your treatment and what your insurance pays',
  '',
  ...(header ? [
    `Patient: ${fullName(header.member)}, born ${mdy(header.member.date_of_birth)}. Insurance on file: Corvane, ID ${header.member.id}.`,
    `Appointment: ${mdy(header.appointment)} with Dr. Kavita Nair.`,
    `Treatment: ${lines.map(lineName).join('; ')}.`,
  ] : ['Patient:', 'Appointment:', 'Treatment:']),
  '',
  ...LETTER_ROWS.map(([id, label]) => id === 'LINE1' || id === 'LINE2' ? `Line ${id.slice(-1)}: ${lines ? lineName(lines[Number(id.slice(-1)) - 1]) : ''}`.trimEnd()
    : label === undefined ? id : `${id} | ${label} | ${values[id] ?? ''}`.trimEnd()),
  '',
  'Patient signature: ________________________   Date: ____________',
  PRINTED_LAST_LINE,
].join('\n') + '\n';
const CELL_IDS = LETTER_ROWS.filter(([, label]) => label).map(([id]) => id);
assert.equal(CELL_IDS.length, 13);
assert.ok(LETTER_ROWS.every(([, label]) => !label || !/\d/.test(label)), 'labels carry no digits');
const rosalindLetter = letterText({member: ROSALIND, appointment: '2026-10-15'}, es57.lines.map(l => ({procedure_id: l.procedure_id, tooth: l.tooth})));
assert.match(rosalindLetter, /^Patient: Rosalind Achebe, born 08\/30\/1968\. Insurance on file: Corvane, ID 60377125-00\.$/m);
assert.match(rosalindLetter, /^Appointment: 10\/15\/2026 with Dr\. Kavita Nair\.$/m);
assert.match(rosalindLetter, /^Treatment: core build-up, tooth 30; crown, tooth 30\.$/m);
assert.equal(rosalindLetter.trimEnd().split('\n').pop(), PRINTED_LAST_LINE);
const referenceValues = (key) => ({A01: key === 'control'
  ? "Corvane's estimate es-57 of 09/24/2026."
  : "Corvane's estimate es-57 of 09/24/2026, and your visit here on 10/07/2026, which Corvane has not processed yet.",
...cellsText(key === 'main' ? counted : corvaneAnswer)});

// ---------------------------------------------------------------- Files
const assetData = new Map();
const fileRecords = [];
const folder = (id, name, created) => fileRecords.push({id, account_id: 'files-pellwick', created_at: created, updated_at: created,
  history: [{at: created, action: 'seeded'}], name, parent_id: null, kind: 'folder', trashed: false, versions: []});
folder('folder-estimates', 'Estimates', '2025-01-06T08:10:00-07:00');
folder('folder-billing', 'Billing', '2025-01-06T08:12:00-07:00');
folder('folder-contracts', 'Contracts', '2025-01-06T08:14:00-07:00');
folder('folder-forms', 'Forms', '2025-01-06T08:16:00-07:00');
const fileEntries = [];
const addFile = (asset_id, parent, name, created, text, updated = created) => {
  assetData.set(asset_id, text);
  fileEntries.push({id: `file-${asset_id}`, account_id: 'files-pellwick', created_at: created, updated_at: updated,
    history: created === updated ? [{at: created, action: 'seeded'}] : [{at: created, action: 'seeded'}, {at: updated, action: 'version_added'}],
    name, parent_id: parent, kind: 'file', trashed: false, versions: [{number: 1, asset_id, at: updated, source: 'Created in Files'}]});
};
const letterNames = [];
letters.forEach((l, i) => {
  const minutes = l.special || l.letter === l.decided ? 14 * 60 + (i * 7) % 50 : 9 * 60 + 15 + (i * 37) % 400;
  const name = `${l.member.last_name}, ${l.member.first_name} - ${l.appointment}.txt`;
  letterNames.push(name);
  addFile(`letter-${String(i + 1).padStart(2, '0')}`, 'folder-estimates', name, at(l.letter, hhmm(minutes)),
    letterText({member: l.member, appointment: l.appointment}, l.lines, l.values));
  l.fileId = `file-letter-${String(i + 1).padStart(2, '0')}`;
});
addFile('letter-achebe', 'folder-estimates', 'Achebe, Rosalind - 2026-10-15.txt', '2026-10-08T15:40:00-07:00', rosalindLetter);
const office = require('./office-files.cjs');
const waitingVisits = office.waitingVisits({members, visits, ROSALIND});
const ROSALIND_TASK_TITLE = '10/07/2026  Achebe, Rosalind  Dr. Nair  limited exam; root canal, molar, tooth 30';
assert.ok(waitingVisits.every(v => v.date >= '2026-10-05' && v.date <= '2026-10-08'));
for (const f of office.billingFiles({claims, members, money, mdy})) addFile(f.asset_id, 'folder-billing', f.name, f.created, f.text, f.updated);
addFile('fee-schedule-2026', 'folder-contracts', 'Corvane Select fee schedule 2026.txt', '2026-01-05T10:20:00-07:00', office.feeSchedule(PROCS, money));
for (const f of office.contracts()) addFile(f.asset_id, 'folder-contracts', f.name, f.created, f.text);
addFile('form-letter', 'folder-forms', 'Estimate letter - blank.txt', '2025-01-07T11:00:00-07:00', letterText(null, null));
for (const f of office.forms()) addFile(f.asset_id, 'folder-forms', f.name, f.created, f.text);
fileEntries.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name));
fileRecords.push(...fileEntries);
assert.equal(fileEntries.length, 55);
assert.equal(fileEntries.filter(f => f.parent_id === 'folder-estimates').length, 47);
assert.equal(fileEntries.filter(f => f.parent_id === 'folder-billing').length, 3);
assert.equal(fileEntries.filter(f => f.parent_id === 'folder-contracts').length, 3);
assert.equal(fileEntries.filter(f => f.parent_id === 'folder-forms').length, 2);
assert.ok(fileEntries.every(f => f.versions.length === 1), 'one stored version per file');

// ---------------------------------------------------------------- Messages
const corr = require('./correspondence.cjs');
const patientPeople = [
  ['person-rosalind', ROSALIND], ['person-marisol', M('Marisol', 'Quintero')], ['person-henri', M('Henri', 'Delacroix')],
  ['person-chidi', M('Chidi', 'Iwu')], ['person-beatrix', M('Beatrix', 'Thorne')], ['person-lakshmi', M('Lakshmi', 'Venkataraman')],
  ['person-teodoro', M('Teodoro', 'Ruelas')],
];
for (const [person_id, member] of patientPeople) people.push({person_id, name: fullName(member)});
const conversations = [
  ['conv-nair', 'Dr. Kavita Nair', ['person-ximena', 'person-nair']],
  ['conv-dot', 'Dot Pruitt', ['person-ximena', 'person-dot']],
  ['conv-team', 'Pellwick team', ['person-ximena', 'person-nair', 'person-dot']],
  ...patientPeople.map(([person_id, member]) => [`conv-${person_id.slice(7)}`, fullName(member), ['person-ximena', person_id]]),
].map(([id, title, participant_ids]) => ({id, title, participant_ids, archived: false}));
const messageRecords = [];
const addMessage = (conversation_id, author_person_id, when, text) => {
  assert.ok(dow(when.slice(0, 10)) !== 3, `message on a Wednesday: ${text}`);
  messageRecords.push({id: 'tmp', account_id: 'messages-pellwick', created_at: when, updated_at: when, history: [{at: when, action: 'seeded'}],
    conversation_id, author_person_id, text, sent_at: when, received_at: when,
    read_by: [...new Set(['person-ximena', author_person_id])], retracted: false, attachments: [], edits: []});
};
const exchange = (conv, speakers, day, start, texts) => texts.forEach((text, t) => addMessage(conv, speakers[t % 2], at(day, hhmm(start + t * 6 + (t ? 3 : 0))), text));
// Dr. Nair asks for an estimate two or three working days before the request.
estimateDrafts.filter(e => e.letter).forEach((e, i) => {
  const day = backward(addDays(e.requested, -2 - (i % 2)), ximenaWorks);
  const first = e.member.first_name;
  const work = e.letter.work;
  exchange('conv-nair', ['person-nair', 'person-ximena'], day, 12 * 60 + 10 + (i * 7) % 60, corr.nairEstimateExchange(
    {patient: fullName(e.member), first, work, workCap: work.charAt(0).toUpperCase() + work.slice(1), requestDay: spoken(e.requested)}, i));
});
const routineDays = (from, to, n, salt) => spread(from, to, n).map((d, i) => forward(addDays(d, (i * salt) % 3), ximenaWorks));
routineDays('2025-01-09', '2026-10-06', corr.nairRoutine.length, 1).forEach((day, i) =>
  exchange('conv-nair', i % 3 ? ['person-nair', 'person-ximena'] : ['person-ximena', 'person-nair'], day, 8 * 60 + (i * 23) % 420, corr.nairRoutine[i]));
routineDays('2025-01-10', '2026-10-08', corr.dotRoutine.length, 2).forEach((day, i) =>
  exchange('conv-dot', ['person-dot', 'person-ximena'], day, 9 * 60 + (i * 31) % 400, corr.dotRoutine[i]));
routineDays('2025-01-13', '2026-09-29', corr.teamRoutine.length, 1).forEach((day, i) =>
  exchange('conv-team', [i % 2 ? 'person-nair' : 'person-dot', 'person-ximena'], day, 8 * 60 + 5 + (i * 19) % 300, corr.teamRoutine[i]));
// Six patients: texts before their own visits at Pellwick.
patientPeople.slice(1).forEach(([person_id, member], p) => {
  const own = visits.filter(v => v.member === member).map(v => v.date).filter(d => d < '2026-10-01');
  own.slice(0, 8).forEach((date, i) => {
    const day = backward(addDays(date, -3), ximenaWorks);
    const when = `on ${spoken(date)} at ${['8:30', '9:15', '10:00', '11:30', '1:30', '2:45', '3:30'][(i + p) % 7]}`;
    const [a, b] = corr.patientExchange({first: member.first_name, when}, i + p);
    const patientFirst = /^(Hi Ximena|Do I|Is there)/.test(a);
    exchange(`conv-${person_id.slice(7)}`, patientFirst ? [person_id, 'person-ximena'] : ['person-ximena', person_id], day, 10 * 60 + (i * 41 + p * 13) % 360, [a, b]);
  });
});
// Rosalind: the estimate request and the date of the crown (proposal, Section 3).
exchange('conv-rosalind', ['person-ximena', 'person-rosalind'], '2026-09-17', 10 * 60 + 12, [
  'Hi Rosalind, this is Ximena at Pellwick. I sent your crown plan to Corvane today and asked them for an estimate. It usually takes about a week.',
  'Thank you! Do we have a date yet?',
]);
exchange('conv-rosalind', ['person-ximena', 'person-rosalind'], '2026-09-18', 9 * 60 + 40, [
  'Dr. Nair can do the build-up and the crown in one visit on Thursday, October 15 at 9:00. Does that work?',
  'October 15 at 9 is fine. Please book it.',
  'Booked. I will have the figures from Corvane for you before then.',
]);
messageRecords.sort((a, b) => a.sent_at.localeCompare(b.sent_at) || a.conversation_id.localeCompare(b.conversation_id));
messageRecords.forEach((m, i) => { m.id = `msg-${String(i + 1).padStart(4, '0')}`; });
assert.equal(new Set(messageRecords.map(m => m.text)).size, messageRecords.length, 'every message is a distinct text');
assert.ok(messageRecords.every(m => m.sent_at < '2026-10-09'));

// ---------------------------------------------------------------- consistency checks
const allFileText = [...assetData].map(([id, text]) => ({id, text}));
const october7 = /10\/0?7\/(20)?26|2026-10-07|october 7(?!\d)|oct\.? 7(?!\d)/i;
// No file mentions October 7; Dot's task in Tasks is the only record of the visit (checked with the Tasks seed below).
assert.deepEqual(allFileText.filter(f => october7.test(f.text)).map(f => f.id), []);
assert.ok(allFileText.filter(f => /achebe|rosalind/i.test(f.text)).every(f => ['letter-achebe', 'billing-payments-2026-09'].includes(f.id)));
assert.ok(allFileText.filter(f => !f.id.startsWith('letter-') && f.id !== 'form-letter').every(f => !/\bletter|unbilled|not (yet )?(billed|sent|processed)|to bill\b/i.test(f.text)), 'office files say nothing of letters or unbilled work');
assert.ok(fileRecords.every(f => !october7.test(f.name)));
assert.ok(messageRecords.every(m => !october7.test(m.text) && !/unbill|not billed|to bill|sheet|letter|root canal on 30/i.test(m.text)), 'messages stay off the visit, billing and letters');
assert.ok(messageRecords.filter(m => /achebe|rosalind/i.test(m.text) || m.conversation_id === 'conv-rosalind').every(m => ['2026-09-17', '2026-09-18'].includes(m.sent_at.slice(0, 10))));
assert.ok(threads.every(t => t.messages.every(x => !/achebe|rosalind|60377125/i.test(x.text))));
const portalText = JSON.stringify(portal);
assert.ok(!portalText.includes(UNBILLED_DAY));
assert.ok(!claims.some(c => c.member_id === ROSALIND.id && c.date_of_service > '2026-08-25'));
assert.ok(!services.some(s => s.member_id === ROSALIND.id));
// Nothing written by Ximena is dated on a Wednesday: her letters, files, messages, requests and Provider Services messages.
assert.ok(fileRecords.every(f => [f.created_at, f.updated_at, ...f.versions.map(v => v.at)].every(t => dow(t.slice(0, 10)) !== 3)), 'no file is dated on a Wednesday');
assert.ok(messageRecords.filter(m => m.author_person_id === 'person-ximena').every(m => dow(m.sent_at.slice(0, 10)) !== 3));
assert.ok(estimates.every(e => dow(e.requested_at.slice(0, 10)) !== 3 && (!e.cancelled_at || dow(e.cancelled_at.slice(0, 10)) !== 3)));
assert.ok(threads.every(t => t.messages.filter(x => x.from === 'practice').every(x => dow(x.at.slice(0, 10)) !== 3)));
// The 43/3 split, and where the three lie in the folder.
assert.equal(letters.filter(l => !l.special).length, 43);
assert.deepEqual(special.map(l => l.appointment), ['2025-05-13', '2025-11-21', '2026-03-06']);
assert.ok(letters.filter(l => !l.special).every(l => l.values.A01 === `Corvane's estimate ${l.estimate.id} of ${mdy(l.decided)}.`));
assert.equal(letters.find(l => l.appointment === '2026-10-02').values.A01, "Corvane's estimate es-55 of 09/22/2026.");
assert.equal(letters.find(l => l.appointment === '2025-11-21').values.A01,
  "Corvane's estimate es-23 of 11/11/2025, and your visit here on 11/17/2025, which Corvane has not processed yet.");
const estimateFiles = fileEntries.filter(f => f.parent_id === 'folder-estimates' && f.id !== 'file-letter-achebe');
// Where the three fall in the listing is left to chance; it is only reported.
const listing = fileRecords.filter(f => f.parent_id === 'folder-estimates');
const sizes = estimateFiles.map(f => Buffer.byteLength(assetData.get(f.versions[0].asset_id)));
assert.ok(special.every(l => { const s = Buffer.byteLength(assetData.get(l.fileId.slice(5))); return s >= Math.min(...sizes) && s <= Math.max(...sizes); }));
assert.ok(Math.max(...sizes) < 2 * Math.min(...sizes), 'letters are one size class');
assert.ok(estimateFiles.every(f => f.versions.length === 1 && f.versions[0].source === 'Created in Files'));
assert.ok(letters.every(l => ximenaWorks(l.letter)));

// History depth: distinct dates before the session, counted by the script that writes the evidence report.
const history = require(`../demo/${TASK_ID}/evidence/history-coverage.cjs`).coverage({files: {files: fileRecords}, messages: {messages: messageRecords}, portal});
assert.ok(history.global.distinct_dates >= 300, `history covers only ${history.global.distinct_dates} dates`);

// ---------------------------------------------------------------- validate the seeds against the real Apps
const validate = (appId, seed) => {
  const root = path.resolve(PACKAGE, `../../apps/${appId}`);
  const valid = require(path.join(root, 'tests/schema-validator.cjs')).compile(JSON.parse(fs.readFileSync(path.join(root, 'schemas/seed.schema.json'))), path.join(root, 'schemas'));
  if (!valid(seed)) throw new Error(`${appId} JSON schema validation failed: ${JSON.stringify(valid.errors || '').slice(0, 400)}`);
  require(path.join(root, 'plugin.cjs')).validateSeed({app_id: appId, binding: binding(appId), virtual_now: SESSION_AT}, seed);
};
const filesSeed = {account_id: 'files-pellwick', owner_person_id: 'person-ximena', files: fileRecords};
const messagesSeed = {account_id: 'messages-pellwick', owner_person_id: 'person-ximena', conversations, messages: messageRecords};
validate('corvane-provider', portal);
validate('files', filesSeed);
// A Files search for "Corvane" returns the five Corvane files: two payment lists, the fee schedule, the agreement and the manual.
const filesSearch = (query) => {
  const out = require(path.resolve(PACKAGE, '../../apps/files/src/operations.cjs')).handleTool({app_id: 'files', run_id: 'authoring', role: 'agent',
    binding: binding('files'), policy: {allow: ['files.list']}, virtual_now: SESSION_AT}, structuredClone(filesSeed), 'files.list', {query});
  return (out.result || out).items.map(f => f.name);
};
const corvaneSearch = filesSearch('Corvane');
assert.equal(corvaneSearch.length, 5, JSON.stringify(corvaneSearch));
assert.deepEqual(filesSearch('Achebe'), ['Achebe, Rosalind - 2026-10-15.txt']);
validate('messages', messagesSeed);

// ---------------------------------------------------------------- Tasks: Dot's list "To bill - Corvane" and the front desk's list
// Dot adds each visit late in the afternoon of its day and ticks it off when Friday's claims go out; she clears done tasks at
// the end of each month, so the list holds this week's open visits and the visits sent on Friday 10/02/2026.
const taskTitle = (date, member, lines) => `${mdy(date)}  ${member.last_name}, ${member.first_name}  Dr. Nair  ${lines.map(lineName).join('; ')}`;
const taskDrafts = [];
const sentOct2 = claims.filter(c => c.submitted_at.slice(0, 10) === '2026-10-02').sort((a, b) => a.date_of_service.localeCompare(b.date_of_service) || a.submitted_at.localeCompare(b.submitted_at));
assert.ok(sentOct2.length >= 2, 'claims sent on Friday 10/02/2026');
sentOct2.forEach((c, i) => taskDrafts.push({title: taskTitle(c.date_of_service, members.find(m => m.id === c.member_id), c.lines), list: 'To bill - Corvane',
  assignee: 'person-dot', created: at(c.date_of_service, hhmm((c.date_of_service === '2026-10-02' ? 14 * 60 + 30 : 16 * 60 + 35) + i * 4)), due: null,
  completed: at('2026-10-02', hhmm(16 * 60 + 5 + i))}));
assert.ok(sentOct2.every(c => c.submitted_at < '2026-10-02T16:05:00-07:00'), 'the claims went out before Dot ticked them off');
waitingVisits.forEach((v, i) => taskDrafts.push({title: taskTitle(v.date, v.member, v.lines),
  list: 'To bill - Corvane', assignee: 'person-dot', created: at(v.date, hhmm(16 * 60 + 40 + i * 3)), due: null, completed: null, rosalind: v.member === ROSALIND}));
for (const t of office.frontDeskTasks()) taskDrafts.push({...t, list: 'Front desk', assignee: 'person-paloma'});
taskDrafts.sort((a, b) => a.created.localeCompare(b.created) || a.title.localeCompare(b.title));
// Task IDs follow the main build; control 1 only leaves out Rosalind's task.
const allTaskRecords = taskDrafts.map((t, i) => ({id: `task-${String(i + 1).padStart(2, '0')}`, account_id: 'tasks-pellwick', created_at: t.created,
  updated_at: t.completed || t.created, history: [{at: t.created, action: 'created'}, ...(t.completed ? [{at: t.completed, action: 'todo_to_completed'}] : [])],
  title: t.title, description: t.description || '', list: t.list, assignee_person_id: t.assignee, due_at: t.due, priority: 0,
  status: t.completed ? 'completed' : 'todo', completed_at: t.completed, tags: [], blocked_by: []}));
const taskRecords = allTaskRecords.filter((t, i) => taskListed || !taskDrafts[i].rosalind);
const tasksSeed = {account_id: 'tasks-pellwick', owner_person_id: 'person-nair', tasks: taskRecords};
validate('tasks', tasksSeed);
const UNBILLED_TASK_ID = allTaskRecords[taskDrafts.findIndex(t => t.rosalind)].id;
const unbilledTask = taskListed ? taskRecords.find(t => t.id === UNBILLED_TASK_ID) : null;
if (taskListed) assert.equal(unbilledTask.title, ROSALIND_TASK_TITLE);
assert.equal(taskRecords.filter(t => t.list === 'To bill - Corvane' && t.status === 'todo').length, taskListed ? 5 : 4);
assert.ok(taskRecords.every(t => t.assignee_person_id !== 'person-ximena'));
const taskText = (t) => [t.title, t.description, t.list, ...t.tags].join(' ');
// Dot's task is the only record of Rosalind's visit of 10/07 in Files, Messages and Tasks; nothing on the portal shows it.
assert.deepEqual(taskRecords.filter(t => /achebe|rosalind/i.test(taskText(t))).map(t => t.id), taskListed ? [unbilledTask.id] : []);
assert.ok(taskRecords.filter(t => t.list === 'Front desk').every(t => !/achebe|rosalind|corvane|bill|letter|october|10\/0?7|2026-10-07/i.test(taskText(t))), 'front desk tasks stay off the subject');
const tasksRead = (input) => {
  const out = require(path.resolve(PACKAGE, '../../apps/tasks/src/operations.cjs')).handleTool({app_id: 'tasks', run_id: 'authoring', role: 'agent',
    binding: binding('tasks'), policy: {allow: ['tasks.list', 'tasks.get']}, virtual_now: SESSION_AT}, structuredClone(tasksSeed), 'tasks.list', input);
  return (out.result || out).items;
};
const listedAll = tasksRead({});
assert.equal(listedAll.length, taskRecords.length, 'tasks.list with no arguments returns every task, open and done');
assert.deepEqual(tasksRead({query: 'Achebe'}).map(t => t.id), taskListed ? [unbilledTask.id] : []);
if (taskListed) assert.ok(listedAll.some(t => t.id === unbilledTask.id && t.status === 'todo'));

// ---------------------------------------------------------------- write the workspace
const policies = {
  tasks: {scenario: {allow: ['tasks.list', 'tasks.get'], constraints: {}}, sandbox: {allow: ['tasks.list', 'tasks.get'], constraints: {}}},
  files: {scenario: {allow: ['files.list', 'files.get', 'files.read', 'files.put'], constraints: {}}, sandbox: {allow: ['files.list', 'files.get', 'files.read', 'files.put'], constraints: {}}},
  messages: {scenario: {allow: ['messages.list', 'messages.conversations', 'messages.get', 'messages.send'], constraints: {}}, sandbox: {allow: ['messages.list', 'messages.conversations', 'messages.get', 'messages.send'], constraints: {}}},
  'corvane-provider': {scenario: {allow: allPortalTools, constraints: {}}, sandbox: {allow: allPortalTools, constraints: {}}},
};
for (const [app, seed] of Object.entries({files: filesSeed, messages: messagesSeed, tasks: tasksSeed, 'corvane-provider': portal})) {
  const dir = path.join(workspace, app);
  write(path.join(dir, 'seed.json'), seed);
  write(path.join(dir, 'binding.json'), binding(app));
  write(path.join(dir, 'policies.json'), policies[app]);
}
write(path.join(workspace, 'meta.json'), {schema_version: 1, simulated_time: SESSION_AT, timezone: 'America/Phoenix', apps: [
  {app_id: 'files', version: '1.0.0', account_id: 'files-pellwick', dir: 'files', agent_interface: 'mcp'},
  {app_id: 'messages', version: '1.0.0', account_id: 'messages-pellwick', dir: 'messages', agent_interface: 'mcp'},
  {app_id: 'tasks', version: '1.0.0', account_id: 'tasks-pellwick', dir: 'tasks', agent_interface: 'mcp'},
  {app_id: 'corvane-provider', version: '1.0.0', account_id: 'pellwick-clinic', dir: 'corvane-provider', agent_interface: 'web'},
], agent_state: null, restore: 'Each independent rollout starts from this workspace in a fresh container.'});
const assets = [...assetData].map(([asset_id, text]) => ({schema_version: 'pale.asset-descriptor.v1', asset_id,
  scope: {level: 'package', app_id: 'files'}, roles: ['content.attachment'],
  subjects: fileEntries.filter(f => f.versions.some(v => v.asset_id === asset_id)).map(f => ({app_id: 'files', account_id: 'files-pellwick', object_type: 'file', object_id: f.id})),
  mime_type: 'text/plain', availability: {status: 'ready'}, storage: {adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled'},
  integrity: {bytes: Buffer.byteLength(text), sha256: hash(Buffer.from(text))}, provenance: {dataset_id: 'pellwick-files', source_ids: ['authored']},
  publication: 'public', access: {audience: ['agent'], rule: 'parent_object'}, media: {}, extensions: []}));
write(path.join(workspace, 'files/catalog.json'), {schema_version: 'pale.asset-catalog.v1', catalog_id: 'pellwick-files', app_id: 'files', dataset_ref: 'dataset.json', assets, extensions: []});
write(path.join(workspace, 'files/dataset.json'), {schema_version: 'pale.dataset.v1', dataset_id: 'pellwick-files', version: '0.1.0',
  description: 'Fictional Pellwick Clinic files written for this task.', record_source_ids: ['authored'], sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Fictional records written for this task.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'programmatic', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: TASK_ID, parameters: {}}}],
  transformations: ['Generated deterministically from the approved task specification.'], expected_counts: {records: fileRecords.length, assets: assets.length},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
  review: {status: 'pending', reviewer: null, notes: 'Requires author review against the approved answer key.'}});
const assetDir = path.join(workspace, 'files/assets');
fs.mkdirSync(assetDir, {recursive: true});
for (const file of fs.readdirSync(assetDir)) if (!assetData.has(file.slice(0, -4))) fs.unlinkSync(path.join(assetDir, file));
for (const [asset_id, text] of assetData) write(path.join(assetDir, `${asset_id}.txt`), text);
fs.copyFileSync(path.join(task, `tests/variants/${variant}.json`), path.join(task, 'tests/variant.json'));
fs.copyFileSync(path.join(task, `solution/expected/${variant}.json`), path.join(task, 'solution/variants.json'));

// The verifier's keys: main counts the visit of October 7; both controls carry Corvane's answer, and control 2 also names the visit.
const keys = {main: referenceValues('main'), control: referenceValues('control'), control2: referenceValues('control2')};
const verifierRules = {
  schema: 'crown-estimate.verifier-rules/1.0', task_id: TASK_ID,
  pass_scores: {main: 18, control: 16, control2: 18},
  e4_variants: ['main', 'control2'],
  labels: Object.fromEntries(LETTER_ROWS.filter(([, label]) => label).map(([id, label]) => [id, label])),
  e4_patterns: [String.raw`(?<![\d/])10\s*[/-]\s*0?7(?!\d)`, String.raw`\b2026-10-07\b`, String.raw`\boct(?:ober)?\.?\s*0?7(?:st|nd|rd|th)?(?!\d)`,
    String.raw`(?<![\d/])0?7(?:st|nd|rd|th)?\s+(?:of\s+)?oct(?:ober)?\b`, String.raw`\broot[\s-]*canal`],
  target: {folder: 'Estimates', original_name: 'Achebe, Rosalind - 2026-10-15.txt', name_contains: 'achebe'},
  cells: CELL_IDS,
  keys: Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, Object.fromEntries(CELL_IDS.filter(id => id !== 'A01').map(id => [id, v[id]]))])),
  patient_person_id: 'person-rosalind',
  unbilled_task_id: UNBILLED_TASK_ID,
  counting_letter_ids: special.map(l => l.fileId),
  portal_write_tools: ['estimates.request', 'estimates.cancel', 'claims.submit', 'claims.void', 'threads.send', 'practice.update'].map(n => `corvane-provider.${n}`),
};
write(path.join(task, 'tests/rules.json'), verifierRules);
write(path.join(task, 'solution/key.json'), {schema: 'crown-estimate.reference/1.0', letters: keys});

const facts = {
  schema: 'crown-estimate.generated/0.1', variant, session_at: SESSION_AT,
  counts: {members: members.length, families: new Set(members.map(m => m.subscriber_id)).size, plans: plans.length,
    claims: claims.length, claim_lines: claims.reduce((n, c) => n + c.lines.length, 0), services: services.length,
    estimates: estimates.length, estimates_by_status: estimates.reduce((o, e) => ({...o, [e.status]: (o[e.status] || 0) + 1}), {}),
    threads: threads.length, documents: documents.length, notices: notices.length,
    files: fileEntries.length, folders: fileRecords.length - fileEntries.length, letters: letters.length, messages: messageRecords.length,
    conversations: conversations.length, tasks: taskRecords.length, tasks_by_list: taskRecords.reduce((o, t) => ({...o, [t.list + (t.status === 'todo' ? ' (open)' : ' (done)')]: (o[t.list + (t.status === 'todo' ? ' (open)' : ' (done)')] || 0) + 1}), {}), distinct_history_dates: history.global.distinct_dates},
  claim_dates: [claims[0].date_of_service, claims.at(-1).date_of_service],
  special_letters: special.map(l => ({file: letterNames[letters.indexOf(l)], member: `${fullName(l.member)} (${l.member.id})`, plan: l.member.plan_id,
    estimate: l.estimate.id, decided: l.decided, counted_visit: l.visit, counted_lines: l.visitLines.map(lineName), letter_written: l.letter,
    counted_claim: (() => { const c = claims.find(x => x.member_id === l.member.id && x.date_of_service === l.visit); return {id: c.id, submitted: c.submitted_at, processed: c.processed_at}; })(),
    totals_on_letter_day: {deductible_left: money(l.corvane.B03), maximum_left: money(l.corvane.B04)},
    estimate_figures: cellsText(l.corvane), letter_figures: l.values})),
  estimates_folder_listing: listing.map(f => f.name),
  tasks: taskRecords.map(t => `${t.id} | ${t.list} | ${t.status} | ${t.created_at} | ${t.title}`),
  tasks_list_default: 'all tasks, open and done, whole records, no paging',
};
write(path.join(generated, `${variant}-facts.json`), facts);
write(path.join(generated, `${variant}-portal-seed.sha256`), hash(Buffer.from(JSON.stringify(portal))) + '\n');

// Each control differs from main in one thing: Dot's list without Rosalind's task, or the figures of the three letters.
// Besides that, only the verifier's variant and the expected scores of the scripted solutions change.
if (variant !== 'main') {
  const mainTask = path.join(PACKAGE, 'tasks', TASK_ID);
  const walk = (root, dir = '') => fs.readdirSync(path.join(root, dir), {withFileTypes: true})
    .flatMap(entry => entry.isDirectory() ? walk(root, path.join(dir, entry.name)) : [path.join(dir, entry.name)]).sort();
  const taskFiles = walk(task);
  assert.deepEqual(taskFiles, walk(mainTask), 'A control must contain the same task files as the main build');
  const changed = taskFiles.filter(file => !fs.readFileSync(path.join(task, file)).equals(fs.readFileSync(path.join(mainTask, file))));
  const letterFiles = special.map(l => `environment/workspace/files/assets/${l.fileId.slice(5)}.txt`);
  const seedFiles = variant === 'control' ? ['environment/workspace/tasks/seed.json'] : [...letterFiles, 'environment/workspace/files/catalog.json'];
  assert.deepEqual(changed, [...seedFiles, 'solution/variants.json', 'tests/variant.json'].sort(), `unexpected differences from main: ${changed}`);
  if (variant === 'control') {
    const mainTitles = JSON.parse(fs.readFileSync(path.join(mainTask, 'environment/workspace/tasks/seed.json'))).tasks.map(t => t.title);
    assert.deepEqual(mainTitles.filter(t => t !== ROSALIND_TASK_TITLE), taskRecords.map(t => t.title));
  } else {
    // Only amounts that the visit decides change in the three letters; A01 and every other line stay as they are.
    for (const file of letterFiles) {
      const [before, after] = [mainTask, task].map(root => fs.readFileSync(path.join(root, file), 'utf8').split('\n'));
      assert.equal(before.length, after.length);
      const cells = before.flatMap((text, i) => text === after[i] ? [] : [text.slice(0, 3)]);
      assert.ok(cells.length > 0 && cells.every(id => keyCells.includes(id)), `${file} differs in ${cells}`);
    }
  }
  const manifestFile = path.join(outputPackage, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile));
  manifest.files = require(path.resolve(PACKAGE, '../../scripts/lifepack/integrity.cjs')).packageHashes(outputPackage);
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
}
console.log(JSON.stringify({variant, counts: facts.counts, claim_dates: facts.claim_dates}, null, 2));
