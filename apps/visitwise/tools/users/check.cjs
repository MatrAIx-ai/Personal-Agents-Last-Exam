#!/usr/bin/env node
'use strict';
// Reads every account of seeds/ through the App and asks what a careful reader would: is the index true, does each visit's
// reason fit what the household wrote, does the care make sense in time, are the reviews kind and the contacts invented, and
// are the accounts different people or one person again?
//
//   node tools/users/check.cjs [--seeds <folder>] [--likeness] [--report <file.json>]
//
// Prints what is wrong and exits 1; --likeness also prints the closest pairs. (npm run check:seeds checks shape and references.)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../../plugin.cjs');
const packageData = require('../../src/data.cjs');
const {ageOn, daysBetween, addDays, activeOn, isoWeekday} = require('../../src/common.cjs');
const {recordsOf, casesOf} = require('./index-file.cjs');

const ROOT = path.join(__dirname, '..', '..'), args = process.argv.slice(2), opt = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const SEEDS = opt('--seeds') ? path.resolve(opt('--seeds')) : path.join(ROOT, 'seeds'), read = f => JSON.parse(fs.readFileSync(path.join(SEEDS, f), 'utf8'));
const LEAST = 25, MOST = 60, LARGE = new Set(['default']);        // the version 2 household keeps its longer history

// What the household wrote on the form (needs) or must not have written (bars) for a kind of visit.
const FIT = [
  [/^(dental-cleaning|childs-dental-checkup)$/, null, /ache|hurt|pain|crack|broke|implant|crown|root canal|filling|moves/i],
  [/^(cavity-filling)$/, /filling|cavit/i], [/^(toothache)$/, /tooth|molar|cold|hot|hurt|ache|sore/i], [/^(broken-tooth)$/, /broke|crack|chip|loose|bridge|crown/i], [/^(root-canal)$/, /root canal/i], [/^crown-or-bridge$/, /crown|bridge/i],
  [/^(flu-shot)$/, /flu|shot/i], [/^(immunization|childhood-vaccines|travel-vaccines)$/, /shot|vaccin|round|trip|weeks in/i],
  [/^(annual-physical|annual-pediatric-checkup|well-child-checkup|adolescent-annual-check-up|annual-check-up)$/, /year|physical|check|form|first|before|tired|heart|someone|appointment|sleep|visit|everyone/i],
  [/^(well-woman-exam|pap-smear)$/, /exam|year|birth|start trying|check/i], [/sports-physical|^pre-sports/, /form|sport|school|camp|team|physical/i], [/^work-physical$/, /form|work|license|job|card/i],
  [/^(eye-exam|glasses-prescription|contact-lens-fitting)$/, /eye|glass|contact|read|board|see|lens|vision|sign|headache|exam/i], [/^diabetic-eye/, /diabet/i], [/^(cataract-consultation)$/, /read|cataract|light|foggy|eye|drive|blur/i], [/^glaucoma-check$/, /pressure|glaucoma|drops/i],
  [/^knee-pain$/, /knee|foot|pop|ladder|acl/i], [/^shoulder-pain$/, /shoulder/i], [/^back-pain$/, /back|spine|lift/i], [/^neck-pain$/, /neck/i], [/^migraines$/, /headache|migraine/i], [/^mammogram$/, /mammogram/i], [/^x-ray-scan$/, /x-ray|broke|fell|hip|knee|chest|wrist|back|foot|ankle/i],
  [/^mri-scan$/, /ordered|scan|knee|shoulder|back|mri|hip|head/i], [/^prenatal-care$/, /week|scan|baby|pregnan/i], [/^first-pregnancy-visit$/, /week|pregnan/i], [/well-?-?baby-checkup$/, /day|week|month|year|half|old/i], [/^postpartum-visit$/, /after|birth|week/i],
  [/^(sick-visit|sick-child-visit|fever-or-flu)$/, /fever|cough|sick|throat|cold|nose|stomach|ear|flu|vomit|chill/i], [/^(asthma|pediatric-asthma)$/, /asthma|inhaler|cough|breath|wheez/i], [/^blood-pressure$/, /pressure|\d{3}|heart rate/i],
  [/^(diabetes-care)$/, /a1c|diabet|sugar|type 1|type 2|pump/i], [/^diabetic-foot-care$/, /foot|feet/i], [/^skin-check$/, /check|skin|mole|sun|year/i], [/^acne$/, /skin|break|pimple|face|jaw|cream|acne|cheek|back/i],
  [/^rehab-after-surgery$/, null, /cast\b/i], [/^physical-therapy|^pt-evaluation$/, null, /tooth|flu/i], [/^general-consultation$/, null, /mammogram|flu shot|cleaning/i], [/^follow-up-visit$/, null, /^first visit|new patient|never been/i]
];
const ROUTINE = /cleaning|checkup|check-up|annual|physical|flu-shot|exam|vaccin|immuniz|well-|prenatal|massage|acupunct|allergy-shots|follow-up/;
const UNKIND = /\b(rude|worst|terrible|horrible|awful|wrong|mistake|lawsuit|unprofessional|never again|avoid|dismiss|ignored me|dirty|scam|overcharg|misdiagnos|late again|disappoint|unfriendly|waited (?:an|two|three) hour)/i;
const cosine = (a, b) => { let d = 0; for (const [k, n] of a) d += n * (b.get(k) || 0); const len = m => Math.sqrt([...m.values()].reduce((s, n) => s + n * n, 0)); return d / (len(a) * len(b) || 1); };
const lcs = (a, b) => { let prev = new Array(b.length + 1).fill(0); for (const x of a) { const row = [0]; for (let j = 1; j <= b.length; j++) row[j] = x === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]); prev = row; } return prev[b.length] / Math.min(a.length, b.length); };

function checkAll() {
  packageData.useCatalog(null);
  const index = read('index.json'), binding = read('binding.json'), store = packageData.get().store, wrong = [], say = (id, text) => wrong.push(id + ': ' + text), rows = [], seen = {phone: new Map(), email: new Map(), street: new Map(), name: new Map(), review: new Map()};
  const weekday = Array(8).fill(0);
  let general = 0, visitsAll = 0, simulated = new Set();
  const once = (kind, value, id) => { if (seen[kind].has(value)) say(id, 'the ' + kind + ' "' + value + '" is also in ' + seen[kind].get(value)); seen[kind].set(value, id); };
  for (const row of index.accounts) {
    const id = row.id, body = fs.readFileSync(path.join(SEEDS, row.file.replace(/^seeds\//, ''))), data = JSON.parse(body), ctx = {app_id: 'visitwise', role: 'agent', virtual_now: data.virtual_now, binding}, call = (n, a = {}) => plugin.handleTool(ctx, data, 'visitwise.' + n, a).result;
    const visits = call('appointments.list', {when: 'all'}).appointments.reverse(), today = call('household.get').today, records = recordsOf(data), kindOf = p => store.plans.get(p).kind;
    // the index
    if (row.bytes !== body.length || row.sha256 !== crypto.createHash('sha256').update(body).digest('hex')) say(id, 'index.json has another size or hash');
    if (JSON.stringify(row.records) !== JSON.stringify(records)) say(id, 'index.json has other record counts');
    if (JSON.stringify(row.cases) !== JSON.stringify(Object.keys(casesOf(data, binding, {actions: row.cases.includes('moved_home') ? [{verb: 'address'}] : []})))) say(id, 'index.json lists other cases');
    // somebody who has not signed up: an empty account, and what they will type is as invented as everyone else's
    if (!data.account.registered) {
      const {sign_up: form, family} = row.to_do;
      if (records.total || records.notices || data.household.patients.length || data.session.signed_in) say(id, 'has not signed up, and is not empty');
      once('phone', form.phone, id); once('email', form.email, id);
      for (const p of [form, ...family]) once('name', p.first_name + ' ' + p.last_name, id);
      if (!/^\(\d{3}\) 555-01\d\d$/.test(form.phone) || !/@example\.com$/.test(form.email) || !store.plans.has(row.to_do.insurance.plan_id)) say(id, 'what is to be typed is not the reserved kind');
      continue;
    }
    if (!LARGE.has(id) && (records.total < LEAST || records.total > MOST)) say(id, records.total + ' records, outside ' + LEAST + ' to ' + MOST);
    // people and contacts
    once('phone', data.account.phone, id); once('email', data.account.email, id); once('street', data.account.address.street, id);
    if (!/^\(\d{3}\) 555-01\d\d$/.test(data.account.phone) || !/@example\.com$/.test(data.account.email)) say(id, 'contact details are not the reserved ones');
    for (const p of data.household.patients) {
      once('name', p.first_name + ' ' + p.last_name, id);
      for (const c of p.coverages) {
        const plan = store.plans.get(c.plan_id), old = ageOn(p.birth_date, addDays(c.from > data.account.created_at.slice(0, 10) ? c.from : data.account.created_at.slice(0, 10), 30));   // Medicare starts on the first of the month of the birthday
        if (/medicare/i.test(plan.type) && old < 65) say(id, p.first_name + ' has ' + plan.name + ' at ' + old);
      }
    }
    // each visit
    const done = visits.filter(a => a.status === 'completed' || a.status === 'booked');
    for (const a of visits) {
      visitsAll++;
      const why = a.intake_answers['q-reason-detail'] || '', reason = a.visit_reason.id, rule = FIT.find(([r]) => r.test(reason));
      if (reason === 'general-consultation') general++;
      if (!why && !a.intake.missing.includes('q-reason-detail')) say(id, a.id + ' has no words about the visit');
      if (rule && why && ((rule[1] && !rule[1].test(why)) || (rule[2] && rule[2].test(why)))) say(id, a.id + ' ' + a.visit_reason.label + ' does not fit "' + why + '"');
      const hour = Number(a.booked_at.slice(11, 13));
      if (hour < 6 || hour > 22) say(id, a.id + ' was booked at ' + a.booked_at.slice(11, 16));
      if (a.status.startsWith('cancelled_by_practice') || a.moved_by_practice) simulated.add(id);
    }
    // nobody in two places at once, and nobody driven to two offices within half an hour
    for (let i = 1; i < done.length; i++) for (let j = Math.max(0, i - 4); j < i; j++) {
      const x = done[j], y = done[i], same = x.practice.id === y.practice.id, gap = (Date.parse(y.start) - Date.parse(x.end)) / 60000;
      if (gap < 0 && (x.patient.id === y.patient.id || !same) || (!same && x.patient.id === y.patient.id && gap < 30)) say(id, x.id + ' and ' + y.id + ' are at ' + x.start.slice(0, 16) + ' and ' + y.start.slice(11, 16) + ' in two offices');
    }
    // care in time
    const spaced = (test, days, what) => { const last = new Map(); for (const a of done) if (test.test(a.visit_reason.id)) { const d = a.start.slice(0, 10), p = last.get(a.patient.id); if (p && daysBetween(p, d) < days) say(id, what + ' for ' + a.patient.first_name + ' on ' + p + ' and again on ' + d); last.set(a.patient.id, d); } };
    spaced(/^(dental-cleaning|childs-dental-checkup)$/, 130, 'cleanings'); spaced(/^flu-shot$/, 200, 'flu shots'); spaced(/^(annual-physical|annual-pediatric-checkup|adolescent-annual-check-up)$/, 265, 'yearly visits'); spaced(/^well-woman-exam$/, 265, 'yearly exams');
    // a pregnancy counts its weeks from one day: every "N weeks" puts its start within ten days of the others
    for (const p of data.household.patients) {
      const starts = done.filter(a => a.patient.id === p.id && /obgyn|midwi/.test(a.provider.primary_specialty.id)).map(a => [a, /^(?:About )?(\d+) weeks\b/.exec(a.intake_answers['q-reason-detail'] || '')]).filter(([, m]) => m).map(([a, m]) => ({a, start: addDays(a.start.slice(0, 10), -7 * Number(m[1]))}));
      for (let i = 1; i < starts.length; i++) { const off = Math.abs(daysBetween(starts[0].start, starts[i].start)); if (off > 10 && off < 200) say(id, starts[i].a.id + ' "' + starts[i].a.intake_answers['q-reason-detail'] + '" is ' + off + ' days off the weeks of ' + starts[0].a.id); }
    }
    // a scan is booked after the visit it follows from, not before
    for (const a of done) if (/^(mri-scan|x-ray-scan|ultrasound-scan)$/.test(a.visit_reason.id)) for (const b of done) {
      const gap = daysBetween(b.start.slice(0, 10), a.start.slice(0, 10));
      if (b !== a && b.patient.id === a.patient.id && gap >= 0 && gap <= 12 && !ROUTINE.test(b.visit_reason.id) && a.booked_at < b.start && !done.some(c => c !== b && c.patient.id === a.patient.id && c.end <= a.booked_at && daysBetween(c.start.slice(0, 10), a.start.slice(0, 10)) < 40)) say(id, a.id + ' ' + a.visit_reason.label + ' was booked before ' + b.id + ' ' + b.visit_reason.label);
    }
    for (const a of visits) weekday[isoWeekday(a.start.slice(0, 10))]++;
    // reviews
    for (const r of data.reviews) {
      if (r.text) once('review', r.text, id);
      if (r.ratings.overall < 4 || r.ratings.bedside < 4 || r.ratings.wait < 3 || UNKIND.test(r.text)) say(id, r.id + ' is not a mildly positive review: ' + JSON.stringify(r.ratings) + ' ' + r.text);
    }
    const visitTokens = visits.map(a => a.provider.primary_specialty.id + '|' + a.visit_reason.id), profile = new Map();
    for (const t of visitTokens) profile.set(t, (profile.get(t) || 0) + 1);
    rows.push({id, city: row.city, records, visits: visits.length, clinicians: new Set(visits.map(a => a.provider.id)).size, unread: data.notices.filter(n => !n.read_at).length, people: data.household.patients.length, tokens: visitTokens, profile,
      words: new Set(visits.map(a => (a.intake_answers['q-reason-detail'] || '').toLowerCase()).filter(w => w.length > 12)), providers: new Set(visits.map(a => a.provider.id)), lead: visits.map(a => daysBetween(a.booked_at.slice(0, 10), a.start.slice(0, 10))).sort((x, y) => x - y), first2025: visits.filter(a => a.start < '2026').length});
  }
  // the set as a whole
  for (const city of Object.keys(index.cities)) if (index.cities[city].accounts < 10) say(city, 'only ' + index.cities[city].accounts + ' accounts');
  if (index.accounts.length < 100) say('all', 'only ' + index.accounts.length + ' accounts');
  if (general > visitsAll * 0.01) say('all', general + ' of ' + visitsAll + ' visits are a general consultation');
  for (let d = 1; d <= 7; d++) if (weekday[d] > visitsAll * 0.27) say('all', weekday[d] + ' of ' + visitsAll + ' visits are on the same day of the week (' + d + ')');
  if (simulated.size > 15) say('all', simulated.size + ' accounts have a practice-side change; it should be rare');
  for (const c of ['plan_change_in_january', 'child_on_another_plan', 'inside_cancellation_window', 'plan_no_longer_accepted', 'unfinished_intake', 'review_to_write', 'returning_patient', 'books_for_an_adult']) if (index.cases[c].length < 2) say('all', 'fewer than two accounts for ' + c);
  // likeness: the same kinds of visit (cosine), in the same order (longest common subsequence), and the same words
  const pairs = [];
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < i; j++) {
    const a = rows[i], b = rows[j], shared = [...a.words].filter(w => b.words.has(w)).length / Math.min(a.words.size, b.words.size), pair = {a: a.id, b: b.id, kinds: cosine(a.profile, b.profile), order: lcs(a.tokens, b.tokens), words: shared, clinicians: [...a.providers].filter(p => b.providers.has(p)).length};
    pairs.push(pair);
    if (pair.kinds > 0.93 && pair.order > 0.7 || pair.words > 0.25) say(a.id, 'is too much like ' + b.id + ' (' + [pair.kinds, pair.order, pair.words].map(n => n.toFixed(2)).join(', ') + ')');
  }
  return {wrong, rows, pairs, general, visitsAll, weekday, simulated: [...simulated], index};
}
module.exports = {checkAll};
if (require.main === module) {
  const {wrong, rows, pairs, general, visitsAll, weekday, simulated, index} = checkAll(), sorted = (k, f = x => x) => rows.map(r => f(r[k])).sort((a, b) => a - b), stat = l => l[0] + ' / ' + l[Math.floor(l.length / 2)] + ' / ' + l[l.length - 1];
  for (const w of wrong) console.log('WRONG ' + w);
  console.log(rows.length + ' accounts in use and ' + (index.accounts.length - rows.length) + ' of people who have not signed up, ' + rows.reduce((n, r) => n + r.records.total, 0) + ' records (min / median / max ' + stat(sorted('records', r => r.total)) + '), ' + visitsAll + ' visits (' + stat(sorted('visits')) + '), notices ' + stat(sorted('records', r => r.notices)) + ', unread ' + stat(sorted('unread')) + ', clinicians per account ' + stat(sorted('clinicians')) +
    ', visits in 2025 ' + stat(sorted('first2025')) + ', median days booked ahead ' + stat(sorted('lead', l => l[Math.floor(l.length / 2)])) + ', general consultations ' + general + ', accounts with a practice-side change ' + simulated.length);
  console.log('visits from Monday to Sunday: ' + weekday.slice(1).join(' '));
  console.log('cases: ' + Object.entries(index.cases).map(([k, v]) => k + ' ' + v.length).join(', '));
  if (args.includes('--likeness')) for (const key of ['kinds', 'order', 'words']) { const top = [...pairs].sort((a, b) => b[key] - a[key]).slice(0, 8), mid = pairs.map(p => p[key]).sort((a, b) => a - b)[Math.floor(pairs.length / 2)]; console.log('most alike by ' + key + ' (median ' + mid.toFixed(2) + '): ' + top.map(p => p.a + ' + ' + p.b + ' ' + p[key].toFixed(2)).join('; ')); }
  if (opt('--report')) fs.writeFileSync(opt('--report'), JSON.stringify({pairs: pairs.sort((a, b) => b.order - a.order).slice(0, 50)}, null, 1));
  process.exitCode = wrong.length ? 1 : 0;
}
