#!/usr/bin/env node
'use strict';
/*
 * Builds the delivered dataset from the hand-written synthetic material in data/reference/:
 * data/corvane-2025-2026.seed.json, data/dataset.json and data/coverage.md.
 *
 *   node tools/build-dataset.cjs           build, run tools/check-dataset.cjs on the result, write
 *   node tools/build-dataset.cjs --check   write nothing; exit 1 when a file differs from a fresh build
 *
 * Deterministic: named streams of a fixed-seed PRNG (no Math.random), no system clock, integer
 * cents, no locale-dependent calls; the same version and seed give the same bytes on Node 18 and 22.
 * Steps: static parts (insurer, practice, networks, procedures, plans, booklets, notices); the 12
 * cases and the generated families; two years of visits; one timeline in which claims, estimates and
 * other offices' service lines are priced in order by the engine (priceLines below); threads from the
 * templates; the files. Which network a provider is in comes from data/reference/portal.json and
 * never enters the seed: the portal does not say it.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {OUT_OF_NETWORK, REASONS, NOTES, MONTHS, LIMITS, limitText} = require('../src/contract.cjs');
const pricing = require('../src/engine/pricing.cjs');

const root = path.resolve(__dirname, '..');
const GENERATOR = Object.freeze({tool: 'tools/build-dataset.cjs', version: '1.0.0', seed: 20260101});
const FILES = Object.freeze({seed: 'data/corvane-2025-2026.seed.json', dataset: 'data/dataset.json', coverage: 'data/coverage.md'});
const FAMILIES = 48;

const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
function reference() {
  const r = name => readJson('data/reference/' + name + '.json');
  return {portal: r('portal'), procedures: r('procedures').procedures, plans: r('plans').plans, clauses: r('clauses'),
    names: r('names'), messages: r('messages'), cases: r('cases').cases};
}

// ---------------------------------------------------------------------------------------------
// Randomness: mulberry32, one stream per name, so a change to one stream leaves the others alone.
// ---------------------------------------------------------------------------------------------
function stream(name) {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) >>> 0;
  let a = (h ^ GENERATOR.seed) >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    int: n => Math.floor(next() * n),
    range: (lo, hi) => lo + r.int(hi - lo + 1),
    chance: pct => next() * 100 < pct,
    pick: list => list[r.int(list.length)],
    shuffle: list => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    weighted: pairs => {
      let x = r.int(pairs.reduce((s, p) => s + p[1], 0));
      for (const [value, weight] of pairs) { if (x < weight) return value; x -= weight; }
    }
  };
  return r;
}

// ---------------------------------------------------------------------------------------------
// Calendar on 'YYYY-MM-DD' strings and local instants 'YYYY-MM-DDTHH:MM:SS+hh:mm'.
// ---------------------------------------------------------------------------------------------
const pad = n => String(n).padStart(2, '0');
const dayNumber = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
const fromDayNumber = n => new Date(n * 86400000).toISOString().slice(0, 10);
const plusDays = (d, n) => fromDayNumber(dayNumber(d) + n);
const later = (a, b) => (a > b ? a : b);
const earlier = (a, b) => (a < b ? a : b);
function plusMonths(d, n) {
  const total = +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1) + n;
  const y = Math.floor(total / 12), m = total - y * 12;
  return y + '-' + pad(m + 1) + '-' + pad(Math.min(+d.slice(8, 10), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()));
}
const ageOn = (dob, d) => +d.slice(0, 4) - +dob.slice(0, 4) - (d.slice(5) < dob.slice(5) ? 1 : 0);
const randomDate = (r, from, to) => fromDayNumber(dayNumber(from) + r.int(dayNumber(to) - dayNumber(from) + 1));
const longDate = d => MONTHS[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) + ', ' + d.slice(0, 4);
const ms = instant => Date.parse(instant);
const localDay = instant => instant.slice(0, 10);
const minuteOf = instant => +instant.slice(11, 13) * 60 + +instant.slice(14, 16);

/** Days the practice is closed and Corvane decides nothing (the holidays the notices announce). */
const HOLIDAYS = new Set(['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28',
  '2025-12-24', '2025-12-25', '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27',
  '2026-12-24', '2026-12-25', '2027-01-01']);
const isBusinessDay = d => new Date(dayNumber(d) * 86400000).getUTCDay() % 6 !== 0 && !HOLIDAYS.has(d);
function businessDay(d) {
  while (!isBusinessDay(d)) d = plusDays(d, 1);
  return d;
}

/** The zone's UTC offset at noon of a local date, '+hh:mm' or '-hh:mm'. */
function zoneOffset(date, zone) {
  const utc = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), 12);
  const f = new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: 'numeric'});
  const p = Object.fromEntries(f.formatToParts(new Date(utc)).map(x => [x.type, x.value]));
  const minutes = (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - utc) / 60000;
  return (minutes < 0 ? '-' : '+') + pad(Math.floor(Math.abs(minutes) / 60)) + ':' + pad(Math.abs(minutes) % 60);
}

/** Local instants; stamp() never hands out the same minute twice, so decisions have a strict order. */
function makeClock(zone) {
  const used = new Set(), offsets = new Map();
  const offset = date => {
    if (!offsets.has(date)) offsets.set(date, zoneOffset(date, zone));
    return offsets.get(date);
  };
  return {
    reserve: instant => used.add(instant),
    midnight: date => date + 'T00:00:00' + offset(date),
    stamp(date, minute) {
      for (let m = minute; m < 1440; m++) {
        const s = date + 'T' + pad(Math.floor(m / 60)) + ':' + pad(m % 60) + ':00' + offset(date);
        if (!used.has(s)) { used.add(s); return s; }
      }
      throw new Error('No free minute left on ' + date);
    }
  };
}

/**
 * The only place the generator prices anything: claims when they are processed, estimates when they
 * are answered and other offices' service lines on their date, each by engine/pricing.price on the
 * seed as it stands at that moment. tools/check-dataset.cjs prices again through it.
 */
function priceLines(data, member, viewId, date, lines) {
  return pricing.price(data, member, viewId, date, lines);
}

/** The network a practice provider is in on a date (a generator-only table; the portal does not show it). */
function networkOn(portal, providerId, date) {
  let network = null;
  for (const entry of portal.provider_networks[providerId]) if (entry.from <= date) network = entry.network;
  if (!network) throw new Error(providerId + ' has no network on ' + date);
  return network;
}

// ---------------------------------------------------------------------------------------------
// Static parts
// ---------------------------------------------------------------------------------------------
const DEDUCTIBLE_CATEGORIES = ['basic', 'major', 'endodontics', 'periodontics', 'oral_surgery'];
const VIEW_COLUMN = {'corvane-select': 0, 'corvane-broad': 1, [OUT_OF_NETWORK]: 2};
/** cents raised by pct percent, rounded to whole dollars. */
const raise = (cents, pct) => Math.floor((cents * (100 + pct) + 5000) / 10000) * 100;

function planRecord(plan, ref) {
  const views = [...plan.network_ids, OUT_OF_NETWORK];
  return {id: plan.id, name: plan.name, group: plan.group, group_name: plan.group_name, network_ids: [...plan.network_ids],
    benefit_year_start_month: plan.benefit_year_start_month, versions: plan.versions.map(v => {
      const rules = {};
      for (const p of ref.procedures) {
        if (p.never_covered || plan.rules.exclude.includes(p.id)) continue;
        const override = plan.rules.pct_override[p.id];
        if (!p.category && !p.orthodontic && (!override || views.some(w => override[w] === undefined))) {
          throw new Error(plan.id + ': ' + p.id + ' has no category and needs a percentage for every view.');
        }
        rules[p.id] = {
          shown_online: !plan.rules.not_shown_online.includes(p.id),
          tooth_required: p.tooth_required === true,
          deductible_applies: p.deductible ?? DEDUCTIBLE_CATEGORIES.includes(p.category),
          waiting_months: plan.rules.waiting_months[p.id] || 0,
          limit: {...p.limit},
          allowed_cents: Object.fromEntries(views.map(w => [w, raise(p.allowed[VIEW_COLUMN[w]], v.allowed_increase_pct[w])])),
          ...(override ? {pct_override: {...override}} : {})
        };
      }
      const panels = {...ref.clauses.panels[plan.panels]};
      for (const [key, name] of Object.entries(v.panels || {})) panels[key] = ref.clauses.panels[name][key];
      return {id: v.id, effective_from: v.effective_from, views: JSON.parse(JSON.stringify(v.views)), rules, panels};
    })};
}

function staticParts(ref) {
  const {portal} = ref, pr = portal.practice;
  return {
    account_id: portal.account_id,
    owner_person_id: portal.owner_person_id,
    timezone: portal.timezone,
    insurer: {...portal.insurer, common_service_ids: [...portal.insurer.common_service_ids]},
    practice: {id: pr.id, name: pr.name, phone: pr.phone, address: pr.address, contact_name: pr.contact_name,
      providers: pr.providers.map(p => ({...p})), changes: JSON.parse(JSON.stringify(pr.changes))},
    networks: portal.networks.map(n => ({...n})),
    procedures: ref.procedures.map(p => ({id: p.id, name: p.name, ...(p.category ? {category: p.category} : {}), orthodontic: p.orthodontic === true})),
    plans: ref.plans.map(p => planRecord(p, ref))
  };
}

// ---------------------------------------------------------------------------------------------
// Families and members
// ---------------------------------------------------------------------------------------------
const memberRecord = (m, subscriberId, planId, effectiveOn, terminatedOn) => ({id: m.id, subscriber_id: subscriberId,
  relationship: m.relationship, last_name: m.last_name, first_name: m.first_name, date_of_birth: m.date_of_birth,
  plan_id: planId, effective_on: effectiveOn, ...(terminatedOn ? {terminated_on: terminatedOn} : {})});

function caseFamilies(ref) {
  return ref.cases.map(c => {
    const subscriber = c.members.find(m => m.relationship === 'subscriber');
    return {key: c.id, caseId: c.id, plan_id: c.plan_id, terminated_on: c.terminated_on,
      members: c.members.map(m => memberRecord(m, subscriber.id, c.plan_id, c.effective_on, c.terminated_on))};
  });
}

const OFFICES = ['office-a', 'office-b', 'office-c', 'office-d', 'office-e'];
function generatedFamilies(ref, reserved, window) {
  const lastNames = stream('last-names').shuffle(ref.names.last_names);
  const twins = new Map([[6, 0], [19, 1], [33, 2]]), newborns = new Set([11, 27]);
  let n = 1001;
  const newId = () => { while (reserved.has('m-' + n)) n++; return 'm-' + n++; };
  const families = [];
  for (let f = 0; f < FAMILIES; f++) {
    const r = stream('family-' + f);
    const shape = r.int(100);
    const kids = shape >= 42 || twins.has(f) || newborns.has(f);
    const spouse = (shape >= 22 && shape < 42) || shape >= 57 || newborns.has(f);
    const subscriberAge = kids ? r.range(27, 52) : r.range(23, 67);
    const adults = r.shuffle(ref.names.adult_first_names), children = r.shuffle(ref.names.child_first_names);
    const born = age => randomDate(r, (2024 - age) + '-01-01', (2024 - age) + '-12-31');
    const plan_id = r.weighted([['plan-tessaline', 40], ['plan-varrow', 30], ['plan-selvrain', 30]]);
    const effective_on = r.chance(75) ? window.from : plusMonths(window.from, r.range(1, 20));
    let terminated_on;
    if (r.chance(9)) {
      const end = plusDays(plusMonths(effective_on, r.range(6, 22)), -1);
      if (end <= '2026-11-30') terminated_on = end;
    }
    const people = [{relationship: 'subscriber', first_name: adults[0], date_of_birth: born(subscriberAge)}];
    if (spouse) {
      people.push({relationship: plan_id === 'plan-selvrain' && r.chance(25) ? 'other' : 'spouse', first_name: adults[1],
        date_of_birth: born(subscriberAge + r.range(-6, 6))});
    }
    if (kids && !twins.has(f)) {
      const count = 1 + (r.chance(45) ? 0 : r.chance(60) ? 1 : 2);
      for (let k = 0; k < count; k++) people.push({relationship: 'child', first_name: children[k], date_of_birth: born(r.range(1, Math.min(24, subscriberAge - 21)))});
    }
    if (twins.has(f)) {
      const dob = born(r.range(4, 13));
      for (const first of ref.names.twins[twins.get(f)]) people.push({relationship: 'child', first_name: first, date_of_birth: dob});
    }
    if (newborns.has(f)) {
      const dob = randomDate(r, '2025-03-01', '2026-08-31');
      if (!terminated_on || dob <= terminated_on) people.push({relationship: 'child', first_name: children[5], date_of_birth: dob, newborn: true});
    }
    const x = r.int(100);
    let care = x < 38 ? 'practice' : x < 66 ? 'switch' : 'elsewhere', switchOn = null;
    if (care === 'switch') {
      const from = later(plusMonths(effective_on, 2), '2025-03-01');
      if (from < '2026-09-30') switchOn = businessDay(randomDate(r, from, '2026-09-30'));
      else care = 'practice';
    }
    const office = r.pick(OFFICES), provider = r.chance(60) ? 'prov-okafor' : 'prov-lindqvist';
    const ids = people.map(() => newId());
    const members = people.map((p, i) => memberRecord({...p, id: ids[i], last_name: lastNames[f]}, ids[0], plan_id,
      p.newborn ? later(p.date_of_birth, effective_on) : effective_on, terminated_on));
    families.push({key: 'family-' + f, plan_id, terminated_on, care, switchOn, office, provider, members});
  }
  return families;
}

/** A family enrolled for the next benefit year: coverage starts the day after the window (Not yet effective at the clock). */
function enrollees(ref, taken) {
  const r = stream('enrollees'), last = stream('last-names').shuffle(ref.names.last_names)[FAMILIES];
  let n = 1001;
  const newId = () => { while (taken.has('m-' + n)) n++; return 'm-' + n++; };
  const start = plusDays(ref.portal.window.to, 1), subscriber = newId(), child = newId();
  const adults = r.shuffle(ref.names.adult_first_names), children = r.shuffle(ref.names.child_first_names);
  return {key: 'enrollees', plan_id: 'plan-selvrain', care: 'practice', switchOn: null, office: 'office-a', provider: 'prov-okafor', members: [
    memberRecord({id: subscriber, relationship: 'subscriber', last_name: last, first_name: adults[0], date_of_birth: randomDate(r, '1984-01-01', '1992-12-31')}, subscriber, 'plan-selvrain', start),
    memberRecord({id: child, relationship: 'child', last_name: last, first_name: children[0], date_of_birth: randomDate(r, '2016-01-01', '2020-12-31')}, subscriber, 'plan-selvrain', start)]};
}

const placeOn = (fam, date) => (fam.care === 'practice' || (fam.care === 'switch' && date >= fam.switchOn) ? 'practice' : fam.office);

// ---------------------------------------------------------------------------------------------
// Visits: one per member, date and place; lines are {procedure_id, tooth?}
// ---------------------------------------------------------------------------------------------
const L = (procedure_id, tooth) => (tooth === undefined ? {procedure_id} : {procedure_id, tooth: String(tooth)});
const TEETH = {
  molar: [2, 3, 14, 15, 18, 19, 30, 31], front: [6, 7, 8, 9, 10, 11, 22, 23, 24, 25, 26, 27],
  premolar: [4, 5, 12, 13, 20, 21, 28, 29], back: [2, 3, 4, 5, 12, 13, 14, 15, 18, 19, 20, 21, 28, 29, 30, 31],
  wisdom: [1, 16, 17, 32], primary: 'ABCDEFGHIJKLMNOPQRST'.split('')
};

function visitBook() {
  const visits = new Map();
  return {
    add(memberId, date, place, lines, extra = {}) {
      const key = memberId + '|' + date + '|' + place;
      if (!visits.has(key)) visits.set(key, {member_id: memberId, date, place, lines: []});
      const v = visits.get(key);
      for (const line of lines) {
        const same = v.lines.some(l => l.procedure_id === line.procedure_id && l.tooth === line.tooth);
        if (v.lines.length < 10 && !(same && place !== 'practice')) v.lines.push(line);
      }
      if (extra.estimate) v.estimate = true;
      if (extra.caseId) v.caseId = extra.caseId;
      if (extra.provider) v.provider = extra.provider;
    },
    list: () => [...visits.values()].filter(v => v.lines.length)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.member_id < b.member_id ? -1 : a.member_id > b.member_id ? 1 : a.place < b.place ? -1 : 1))
  };
}

function caseVisits(ref, book) {
  for (const c of ref.cases) {
    for (const [memberId, date, office, text, options] of c.visits) {
      const [kind, id] = office.split(':');
      const lines = text.split(',').map(s => s.trim().split('@')).map(([p, t]) => L(p, t));
      const dates = [];
      if (options && options.repeat_months) {
        for (let k = 0; plusMonths(date, k * options.repeat_months) <= options.until; k++) dates.push(businessDay(plusMonths(date, k * options.repeat_months)));
      } else dates.push(date);
      for (const d of dates) {
        if (!isBusinessDay(d)) throw new Error(c.id + ': ' + d + ' is not a business day.');
        book.add(memberId, d, kind === 'practice' ? 'practice' : id, lines, {caseId: c.id, ...(kind === 'practice' ? {provider: id} : {})});
      }
    }
  }
}

/** Two years of care for one generated member: recalls, what they find, specialists, braces. */
function memberCare(fam, m, book, window) {
  const r = stream('care-' + m.id), born = m.date_of_birth;
  const start = later(m.effective_on, plusMonths(born, 24));
  const end = fam.terminated_on && fam.terminated_on < window.to ? fam.terminated_on : window.to;
  const place = d => placeOn(fam, d), age = d => ageOn(born, d);
  const s = {sealed: new Set(), filled: new Map(), crowned: new Map(), rct: new Set(), gone: new Set(), bitewing: null, fullMouth: false, seen: false, perio: false};
  const add = (d, where, lines, extra) => { if (d >= m.effective_on && d <= end) book.add(m.id, d, where, lines, extra); };
  const after = (d, lo, hi) => businessDay(plusDays(d, r.range(lo, hi)));
  const tooth = (cls, a, ok = () => true) => {
    for (let i = 0; i < 6; i++) {
      const c = cls !== 'any' ? cls : a < 6 ? 'primary' : a < 12 ? r.pick(['primary', 'back']) : r.pick(['front', 'premolar', 'back', 'back']);
      const t = String(r.pick(TEETH[c]));
      if (!s.gone.has(t) && ok(t)) return t;
    }
    return null;
  };

  function findings(d, a) {
    if (r.chance(a < 13 ? 14 : 20)) {
      const at = after(d, 7, 21), lines = [];
      for (let k = r.chance(25) ? 2 : 1; k > 0; k--) {
        const large = a >= 12 && r.chance(15);
        const t = tooth(large ? 'back' : 'any', a, x => !(s.filled.get(x) > plusMonths(at, -24)) && !lines.some(l => l.tooth === x));
        if (t) { s.filled.set(t, at); lines.push(L(large ? 'filling-large' : 'filling', t)); }
      }
      if (a <= 12 && lines.length && r.chance(30)) lines.push(L('laughing-gas'));
      add(at, place(at), lines);
    }
    if (a >= 25 && r.chance(a >= 50 ? 7 : 4)) {
      const at = after(d, 21, 42), t = tooth('any', a, x => !(s.crowned.get(x) > plusMonths(at, -60)) && !TEETH.primary.includes(x));
      if (t) { s.crowned.set(t, at); add(at, place(at), r.chance(25) ? [L('crown', t), L('post-and-core', t)] : [L('crown', t)], {estimate: true}); }
    }
    if (a >= 16 && r.chance(2.5)) {
      const cls = r.pick(['front', 'premolar', 'molar']), t = tooth(cls, a, x => !s.rct.has(x));
      if (t) {
        const at = after(d, 5, 15);
        s.rct.add(t);
        add(at, r.chance(50) ? 'office-endo' : place(at), [L('root-canal-' + cls, t)], {estimate: true});
        if (cls !== 'front' || r.chance(50)) { const c = after(at, 21, 42); s.crowned.set(t, c); add(c, place(c), [L('crown', t)]); }
      }
    }
    if (a >= 30 && !s.perio && r.chance(4)) {
      s.perio = true;
      const first = after(d, 7, 21), second = businessDay(plusDays(first, 7));
      const quadrants = place(first) === 'practice' ? [L('deep-cleaning'), L('deep-cleaning')] : [L('deep-cleaning')];
      add(first, place(first), quadrants, {estimate: true});
      add(second, place(second), quadrants);
      // gum maintenance every three months from then on, instead of the cleaning at recalls
      for (let q = plusMonths(second, 3); q <= end; q = plusMonths(q, 3)) { const at = businessDay(q); add(at, place(at), [L('gum-maintenance')]); }
    }
    if (a >= 14 && r.chance(2)) {
      const t = tooth('back', a);
      if (t) {
        const at = after(d, 3, 14), surgical = r.chance(35);
        add(at, surgical ? 'office-surgery' : place(at), [L(surgical ? 'surgical-extraction' : 'extraction', t)]);
        s.gone.add(t);
        if (a >= 35 && r.chance(45)) {
          const fix = after(at, 60, 120);
          if (r.chance(50)) add(fix, place(fix), [L('bridge-tooth', +t - 1), L('bridge-tooth', t), L('bridge-tooth', +t + 1)], {estimate: true});
          else { add(fix, place(fix), [L('implant', t)], {estimate: true}); const c = after(fix, 90, 150); add(c, place(c), [L('implant-crown', t)]); }
        }
      }
    }
    if (a >= 60 && r.chance(2)) { const at = after(d, 30, 60); add(at, place(at), [L(r.chance(50) ? 'denture-partial' : 'denture-full')], {estimate: true}); }
    if (a >= 18 && r.chance(1.5)) { const at = after(d, 14, 35), t = tooth('back', a); if (t) add(at, place(at), [L('onlay', t)], {estimate: true}); }
    if (a >= 18 && r.chance(0.8)) { const at = after(d, 14, 35); add(at, place(at), [L('gum-graft', tooth('front', a) || '8')]); }
    if (a >= 40 && r.chance(0.6)) add(after(d, 7, 21), 'office-surgery', [L('biopsy')]);
    if (s.crowned.size && r.chance(3)) { const at = after(d, 20, 90); add(at, place(at), [L('problem-exam'), L('recement-crown', r.pick([...s.crowned.keys()]))]); }
    if (a >= 4 && a <= 9 && r.chance(2)) { const t = tooth('primary', a); if (t) add(after(d, 7, 21), place(d), [L('space-maintainer', t)]); }
    if (a >= 3 && a <= 8 && r.chance(3)) {
      const t = tooth('primary', a);
      if (t) { const at = after(d, 7, 21); add(at, place(at), r.chance(50) ? [L('baby-nerve-treatment', t), L('child-crown', t)] : [L('child-crown', t)]); }
    }
    if (place(d) === 'practice' && a >= 18 && r.chance(1)) { const at = after(d, 14, 40); add(at, 'practice', [L('whitening')]); }
  }

  if (start <= end) {
    for (let d = businessDay(plusDays(start, r.range(0, 120))); d <= end; d = after(d, 168, 196)) {
      if (r.chance(9)) continue;
      const where = place(d), a = age(d), lines = [];
      lines.push(L(where === 'practice' && !s.seen && fam.care === 'switch' ? 'new-patient-exam' : 'periodic-exam'));
      if (where === 'practice') s.seen = true;
      if (a >= 3 && !s.perio) lines.push(L('cleaning'));
      if (a >= 5 && s.bitewing !== d.slice(0, 4)) { lines.push(L('bitewing-xrays')); s.bitewing = d.slice(0, 4); }
      if (a >= 18 && !s.fullMouth && r.chance(12)) { lines.push(L(r.chance(75) ? 'full-mouth-xrays' : 'panoramic-xray')); s.fullMouth = true; }
      if (a <= 18) lines.push(L('fluoride'));
      if (a >= 6 && a <= 14 && r.chance(35)) {
        for (const t of r.shuffle(TEETH.molar.map(String)).filter(t => !s.sealed.has(t)).slice(0, r.range(1, 2))) { s.sealed.add(t); lines.push(L('sealant', t)); }
      }
      if (a >= 8 && a <= 18 && r.chance(4)) lines.push(L('sports-guard'));
      if (a >= 18 && r.chance(2)) lines.push(L('night-guard'));
      if (a >= 18 && r.chance(3)) lines.push(L('desensitizing', tooth('any', a) || '12'));
      if (a >= 18 && r.chance(1.5)) lines.push(L('plaque-removal'));
      if (a >= 6 && r.chance(12)) lines.push(L('single-xray'));
      add(d, where, lines);
      findings(d, a);
    }
    for (const y of ['2025', '2026']) {
      const from = later(start, y + '-01-02'), to = earlier(end, y + '-12-30');
      if (from <= to && r.chance(10)) {
        const d = businessDay(randomDate(r, from, to));
        add(d, place(d), [L('problem-exam'), L('single-xray'), ...(r.chance(50) ? [L('pain-relief')] : [])]);
      }
    }
    const sixteen = plusMonths(born, 16 * 12), twentySix = plusMonths(born, 26 * 12);
    if (later(start, sixteen) <= earlier(end, twentySix) && r.chance(12)) {
      const d = businessDay(randomDate(r, later(start, sixteen), earlier(end, twentySix)));
      add(d, 'office-surgery', r.shuffle(TEETH.wisdom).slice(0, r.range(2, 4)).sort((x, y) => x - y).map(t => L('wisdom-tooth-removal', t)));
    }
    const tenth = plusMonths(born, 120), sixteenth = plusMonths(born, 192);
    if (fam.plan_id !== 'plan-varrow' && later(start, tenth) < earlier(end, sixteenth) && r.chance(30)) {
      const d0 = businessDay(randomDate(r, later(start, tenth), earlier(end, sixteenth)));
      add(d0, 'office-ortho', [L('ortho-treatment')]);
      for (let k = 1; k <= 24 && plusMonths(d0, k) <= end; k++) add(businessDay(plusMonths(d0, k)), 'office-ortho', [L('ortho-monthly')]);
      if (plusMonths(d0, 25) <= end) add(businessDay(plusMonths(d0, 25)), 'office-ortho', [L('retainer')]);
    }
  }
  // The practice sometimes sees someone whose coverage has ended or not yet started; the claim is denied.
  if (m.relationship === 'subscriber' && fam.terminated_on && r.chance(35)) {
    const d = after(fam.terminated_on, 7, 40);
    if (d <= window.to && place(d) === 'practice') book.add(m.id, d, 'practice', [L('periodic-exam'), L('cleaning')]);
  }
  if (m.relationship === 'subscriber' && m.effective_on > window.from && place(m.effective_on) === 'practice' && r.chance(25)) {
    const d = businessDay(plusDays(m.effective_on, -r.range(10, 30)));
    if (d >= '2025-01-02') book.add(m.id, d, 'practice', [L('periodic-exam'), L('cleaning'), L('bitewing-xrays')]);
  }
}

// ---------------------------------------------------------------------------------------------
// Claims, estimates and the timeline
// ---------------------------------------------------------------------------------------------
function feeCents(g, procedureId, date, place) {
  const p = g.procById.get(procedureId);
  const fee = date >= '2026-01-01' ? raise(p.fee, 4) : p.fee;
  return place === 'practice' ? fee : Math.floor((fee * g.offices.get(place).fee_pct + 5000) / 10000) * 100;
}
const priceable = (g, lines, date, place) => lines.map(l => ({...l, fee_cents: feeCents(g, l.procedure_id, date, place)}));

function claimDrafts(g, visits) {
  const r = stream('claims'), drafts = [];
  for (const v of visits.filter(x => x.place === 'practice')) {
    const lines = priceable(g, v.lines, v.date, 'practice');
    if (v.caseId) {
      drafts.push({v, lines, submitted: g.clock.stamp(v.date, 16 * 60 + 30), processed: g.clock.stamp(plusDays(v.date, 7), 10 * 60)});
      continue;
    }
    let submitted = r.chance(80) ? g.clock.stamp(v.date, r.range(15 * 60, 17 * 60 + 40))
      : g.clock.stamp(businessDay(plusDays(v.date, 1)), r.range(8 * 60 + 30, 11 * 60 + 30));
    if (r.chance(3)) {
      // Entered with a mistake: voided the same day and submitted again.
      const voided = g.clock.stamp(localDay(submitted), minuteOf(submitted) + r.range(20, 120));
      drafts.push({v, lines, submitted, voided});
      submitted = g.clock.stamp(localDay(voided), minuteOf(voided) + r.range(10, 40));
    }
    // Year-end backlog: December claims take longer, so some are still received at the clock.
    const days = localDay(submitted) >= '2026-12-01' ? r.range(8, 16) : r.range(4, 12);
    const processed = g.clock.stamp(businessDay(plusDays(localDay(submitted), days)), r.range(6 * 60, 17 * 60 + 59));
    drafts.push({v, lines, submitted, processed});
  }
  return drafts;
}

function estimateDrafts(g, visits, families, window) {
  const r = stream('estimates'), drafts = [];
  const draft = (memberId, provider, planned, lines, requestedDay, pending = false) => {
    const decidedDay = businessDay(plusDays(requestedDay, r.range(2, 9)));
    if (requestedDay < '2025-01-06' || (!pending && decidedDay >= planned)) return false;
    const d = {member_id: memberId, provider, planned, lines: priceable(g, lines, planned, 'practice'),
      requested: g.clock.stamp(requestedDay, r.range(9 * 60, 16 * 60))};
    if (pending) {
      drafts.push(d);
      return true;
    }
    if (r.chance(9)) d.cancelled = g.clock.stamp(businessDay(plusDays(requestedDay, r.range(1, 2))), r.range(9 * 60, 16 * 60));
    else d.decided = g.clock.stamp(decidedDay, r.range(7 * 60, 17 * 60 + 30));
    drafts.push(d);
    return true;
  };
  for (const v of visits) {
    if (v.place === 'practice' && v.estimate && !v.caseId && r.chance(90)) draft(v.member_id, v.provider, v.date, v.lines, businessDay(plusDays(v.date, -r.range(14, 35))));
  }
  // Treatment asked about and never done, or planned for early in the next year.
  const adults = families.filter(f => !f.caseId && f.care !== 'elsewhere').flatMap(f => f.members.filter(m => m.relationship !== 'child').map(m => [f, m]));
  // The last ones are asked about in the last days of the window and are still pending at the clock.
  for (let i = 0, late = 0; i < 120 && late < 6; i++) {
    const [fam, m] = r.pick(adults), last = i >= 60;
    const planned = !last ? businessDay(randomDate(r, '2025-03-03', '2027-02-26')) : businessDay(randomDate(r, '2027-01-04', '2027-01-29'));
    const requestedDay = !last ? businessDay(plusDays(planned, -r.range(14, 35))) : businessDay(randomDate(r, '2026-12-21', '2026-12-31'));
    if (requestedDay > window.to || requestedDay < m.effective_on || placeOn(fam, requestedDay) !== 'practice' || (fam.terminated_on && fam.terminated_on < planned)) continue;
    const t = String(r.pick(TEETH.back));
    const lines = r.pick([[L('crown', t)], [L('bridge-tooth', +t - 1), L('bridge-tooth', t), L('bridge-tooth', +t + 1)],
      [L('implant', t), L('implant-crown', t)], [L('denture-partial')], [L('onlay', t)], [L('root-canal-molar', 3), L('crown', 3)]]);
    if (draft(m.id, fam.provider, planned, lines, requestedDay, last) && last) late++;
  }
  return drafts;
}

const withPrice = (line, p) => ({procedure_id: line.procedure_id, ...(line.tooth ? {tooth: line.tooth} : {}), fee_cents: line.fee_cents,
  outcome: p.outcome, allowed_cents: p.allowed_cents, deductible_cents: p.deductible_cents, paid_cents: p.paid_cents,
  patient_cents: p.patient_cents, ...(p.reason ? {reason: REASONS[p.reason]} : {}), ...(p.note ? {note: NOTES[p.note]} : {})});
const bare = lines => lines.map(l => ({procedure_id: l.procedure_id, ...(l.tooth ? {tooth: l.tooth} : {}), fee_cents: l.fee_cents}));
const idWidth = (count, min) => Math.max(min, String(count).length);
const ordered = (record, keys) => Object.fromEntries(keys.filter(k => record[k] !== undefined).map(k => [k, record[k]]));
const CLAIM_KEYS = ['id', 'member_id', 'provider_id', 'date_of_service', 'status', 'submitted_at', 'processed_at', 'voided_at', 'network_id', 'lines'];
const ESTIMATE_KEYS = ['id', 'member_id', 'provider_id', 'planned_date', 'status', 'requested_at', 'decided_at', 'cancelled_at', 'network_id', 'lines'];

/** Runs every dated step in order of its instant; nothing after the clock happens. */
function simulate(g, data, visits, claims, estimates) {
  const events = [];
  const on = (instant, kind, item) => { if (ms(instant) <= g.now) events.push({t: ms(instant), seq: events.length, kind, item}); };
  for (const v of visits) if (v.place !== 'practice') on(g.clock.midnight(v.date), 'service', v);
  const submitted = claims.filter(c => ms(c.submitted) <= g.now).sort((a, b) => ms(a.submitted) - ms(b.submitted));
  const cw = idWidth(submitted.length, 3);
  submitted.forEach((c, i) => {
    c.record = {id: 'cl-' + String(i + 1).padStart(cw, '0'), member_id: c.v.member_id, provider_id: c.v.provider,
      date_of_service: c.v.date, status: 'received', submitted_at: c.submitted, lines: bare(c.lines)};
    on(c.submitted, 'submit', c);
    if (c.voided) on(c.voided, 'void', c);
    if (c.processed) on(c.processed, 'process', c);
  });
  const requested = estimates.filter(e => ms(e.requested) <= g.now).sort((a, b) => ms(a.requested) - ms(b.requested));
  const ew = idWidth(requested.length, 2);
  requested.forEach((e, i) => {
    e.record = {id: 'es-' + String(i + 1).padStart(ew, '0'), member_id: e.member_id, provider_id: e.provider,
      planned_date: e.planned, status: 'pending', requested_at: e.requested, lines: bare(e.lines)};
    on(e.requested, 'request', e);
    if (e.cancelled) on(e.cancelled, 'cancel', e);
    if (e.decided) on(e.decided, 'decide', e);
  });
  events.sort((a, b) => a.t - b.t || a.seq - b.seq);
  let services = 0;
  for (const {kind, item} of events) {
    if (kind === 'service') {
      const member = g.memberById.get(item.member_id), lines = priceable(g, item.lines, item.date, item.place);
      priceLines(data, member, g.offices.get(item.place).view, item.date, bare(lines)).forEach((p, i) => {
        if (p.outcome !== 'paid') return;
        data.services.push({id: 'sv-' + String(++services).padStart(4, '0'), member_id: member.id, date: item.date,
          procedure_id: lines[i].procedure_id, ...(lines[i].tooth ? {tooth: lines[i].tooth} : {}),
          allowed_cents: p.allowed_cents, paid_cents: p.paid_cents, deductible_cents: p.deductible_cents});
      });
    } else if (kind === 'submit') data.claims.push(item.record);
    else if (kind === 'void') Object.assign(item.record, {status: 'voided', voided_at: item.voided});
    else if (kind === 'process') {
      const c = item.record, view = networkOn(g.ref.portal, c.provider_id, c.date_of_service);
      const priced = priceLines(data, g.memberById.get(c.member_id), view, c.date_of_service, bare(c.lines));
      Object.assign(c, {status: 'processed', processed_at: item.processed, network_id: view, lines: c.lines.map((l, i) => withPrice(l, priced[i]))});
    } else if (kind === 'request') data.estimates.push(item.record);
    else if (kind === 'cancel') Object.assign(item.record, {status: 'cancelled', cancelled_at: item.cancelled});
    else if (kind === 'decide') {
      const e = item.record, view = networkOn(g.ref.portal, e.provider_id, e.planned_date);
      const priced = priceLines(data, g.memberById.get(e.member_id), view, e.planned_date, bare(e.lines));
      Object.assign(e, {status: 'answered', decided_at: item.decided, network_id: view, lines: e.lines.map((l, i) => withPrice(l, priced[i]))});
    }
  }
  data.claims = data.claims.map(c => ordered(c, CLAIM_KEYS));
  data.estimates = data.estimates.map(e => ordered(e, ESTIMATE_KEYS));
}

// ---------------------------------------------------------------------------------------------
// Threads, from data/reference/messages.json
// ---------------------------------------------------------------------------------------------
function fill(template, vars) {
  return template.replace(/\{([a-z_]+)\}/g, (all, key) => {
    if (vars[key] === undefined || vars[key] === '') throw new Error('No value for {' + key + '} in: ' + template);
    return String(vars[key]);
  });
}
const REASON_CODES = Object.fromEntries(Object.entries(REASONS).map(([code, text]) => [text, code]));
const ageText = l => (l.min_age !== undefined && l.max_age !== undefined ? 'for ages ' + l.min_age + ' to ' + l.max_age
  : l.max_age !== undefined ? 'under age ' + (l.max_age + 1) : l.min_age !== undefined ? 'from age ' + l.min_age : '');
const versionOn = (plan, date) => plan.versions.filter(v => v.effective_from <= date).pop();

function threadDrafts(g, data, families) {
  const r = stream('threads'), T = g.ref.messages.threads, drafts = [];
  const fullName = m => m.first_name + ' ' + m.last_name;
  const planOf = m => data.plans.find(p => p.id === m.plan_id);
  const ask = day => g.clock.stamp(businessDay(day), r.range(8 * 60, 16 * 60));
  function thread(subject, about, practiceAt, practiceText, replyText, {before = Infinity, reply = true} = {}) {
    if (ms(practiceAt) > g.now) return;
    const messages = [{at: practiceAt, from: 'practice', text: practiceText}];
    if (reply) {
      const at = g.clock.stamp(businessDay(plusDays(localDay(practiceAt), r.range(1, 2))), r.range(7 * 60 + 30, 17 * 60));
      if (ms(at) <= g.now && ms(at) < before) messages.push({at, from: 'corvane', text: replyText});
    }
    drafts.push({subject, ...(about ? {about} : {}), messages});
  }
  const generated = new Set(families.filter(f => !f.caseId).flatMap(f => f.members.map(m => m.id)));
  const famOf = new Map(families.flatMap(f => f.members.map(m => [m.id, f])));

  // A denied line, the reason explained (spread over the reasons).
  const byReason = new Map();
  for (const c of data.claims) {
    const i = c.status === 'processed' ? c.lines.findIndex(l => l.outcome === 'denied') : -1;
    if (i >= 0) {
      const code = REASON_CODES[c.lines[i].reason];
      if (!byReason.has(code)) byReason.set(code, []);
      byReason.get(code).push([c, i]);
    }
  }
  // One claim per thread, taken in turn from each reason without replacement.
  const denied = [], queues = Object.keys(REASONS).map(code => r.shuffle(byReason.get(code) || []));
  while (denied.length < 10 && queues.some(q => q.length)) for (const q of queues) if (q.length && denied.length < 10) denied.push(q.shift());
  for (const [c, i] of denied) {
    const line = c.lines[i], member = g.memberById.get(c.member_id), plan = planOf(member);
    const rule = versionOn(plan, c.date_of_service).rules[line.procedure_id];
    const name = g.procById.get(line.procedure_id).name;
    const vars = {claim_id: c.id, line_no: i + 1, procedure: name, procedure_lower: name.charAt(0).toLowerCase() + name.slice(1), dos: longDate(c.date_of_service),
      reason: line.reason, plan: plan.name, member: fullName(member), covered_since: longDate(member.effective_on),
      months: rule ? rule.waiting_months : '', limit: rule ? limitText(rule.limit) : '', age_text: rule ? ageText(rule.limit) : ''};
    thread(fill(T.denied.subject, vars), {kind: 'claim', id: c.id}, ask(plusDays(localDay(c.processed_at), r.range(1, 4))),
      fill(T.denied.practice, vars), fill(T.denied.replies[REASON_CODES[line.reason]], vars));
  }
  // A claim that is taking long.
  const slow = data.claims.filter(c => generated.has(c.member_id) && c.status !== 'voided' &&
    dayNumber(c.processed_at ? localDay(c.processed_at) : '2027-01-04') - dayNumber(localDay(c.submitted_at)) >= 9);
  for (const c of r.shuffle(slow).slice(0, 5)) {
    const vars = {claim_id: c.id, member: fullName(g.memberById.get(c.member_id)), submitted: longDate(localDay(c.submitted_at))};
    thread(fill(T.claim_status.subject, vars), {kind: 'claim', id: c.id}, ask(plusDays(localDay(c.submitted_at), 5)),
      fill(T.claim_status.practice, vars), fill(T.claim_status.reply, vars), {before: c.processed_at ? ms(c.processed_at) : Infinity});
  }
  // How long an answered estimate is valid.
  for (const e of r.shuffle(data.estimates.filter(x => x.status === 'answered')).slice(0, 6)) {
    const vars = {estimate_id: e.id, member: fullName(g.memberById.get(e.member_id)),
      valid_until: longDate(plusDays(localDay(e.decided_at), LIMITS.estimate_valid_days))};
    thread(fill(T.estimate.subject, vars), {kind: 'estimate', id: e.id}, ask(plusDays(localDay(e.decided_at), r.range(10, 60))),
      fill(T.estimate.practice, vars), fill(T.estimate.reply, vars));
  }
  const members = data.members.filter(m => generated.has(m.id) && famOf.get(m.id).care !== 'elsewhere');
  const someDay = m => later(later(m.effective_on, m.date_of_birth), '2025-01-06');
  // A dependent filed under the subscriber's ID.
  for (const m of r.shuffle(members.filter(x => x.relationship === 'child' && someDay(x) < '2026-12-01')).slice(0, 5)) {
    const subscriber = g.memberById.get(m.subscriber_id);
    const vars = {first: m.first_name, last: m.last_name, subscriber_id: subscriber.id, member: fullName(m), subscriber: fullName(subscriber), member_id: m.id};
    thread(fill(T.member_id.subject, vars), {kind: 'member', id: m.id}, ask(randomDate(r, someDay(m), '2026-12-01')),
      fill(T.member_id.practice, vars), fill(T.member_id.reply, vars));
  }
  // When crowns are covered, for members inside the waiting period.
  const waiting = members.filter(m => m.relationship !== 'child' && versionOn(planOf(m), m.effective_on).rules.crown?.waiting_months > 0 &&
    plusMonths(m.effective_on, 11) <= '2026-12-01');
  for (const m of r.shuffle(waiting).slice(0, 4)) {
    const months = versionOn(planOf(m), m.effective_on).rules.crown.waiting_months;
    const vars = {first: m.first_name, last: m.last_name, months, plan: planOf(m).name, member: fullName(m),
      covered_since: longDate(m.effective_on), waiting_end: longDate(plusMonths(m.effective_on, months))};
    thread(fill(T.waiting.subject, vars), {kind: 'member', id: m.id}, ask(randomDate(r, plusMonths(m.effective_on, 1), plusMonths(m.effective_on, 10))),
      fill(T.waiting.practice, vars), fill(T.waiting.reply, vars));
  }
  // When the next cleaning is payable; the last one is still unanswered at the clock.
  const frequency = r.shuffle(members.filter(m => someDay(m) < '2026-11-01')).slice(0, 4);
  frequency.forEach((m, i) => {
    const vars = {first: m.first_name, last: m.last_name};
    const day = i === frequency.length - 1 ? '2026-12-30' : randomDate(r, someDay(m), '2026-12-01');
    thread(fill(T.frequency.subject, vars), {kind: 'member', id: m.id}, ask(day), fill(T.frequency.practice, vars), fill(T.frequency.reply, vars),
      {reply: i !== frequency.length - 1});
  });
  for (const t of T.general) {
    const at = t.on || ask(randomDate(r, ...(t.between || ['2025-01-06', '2026-12-15'])));
    thread(t.subject, null, at, t.practice, t.reply, {reply: t.reply !== null});
  }
  for (const c of g.ref.cases) {
    for (const t of c.threads || []) drafts.push({subject: t.subject, about: t.about, messages: t.messages.map(([at, from, text]) => ({at, from, text}))});
  }
  drafts.sort((a, b) => ms(a.messages[0].at) - ms(b.messages[0].at));
  const w = idWidth(drafts.length, 2);
  return drafts.map((t, i) => ({id: 'th-' + String(i + 1).padStart(w, '0'), ...t}));
}

// ---------------------------------------------------------------------------------------------
// Assembly and output
// ---------------------------------------------------------------------------------------------
/** One record per line; plans and booklets one level deeper, so a diff names what changed. */
const EXPAND = new Set(['', 'insurer', 'practice', 'practice.providers', 'practice.changes', 'networks', 'procedures', 'plans',
  'plans.*', 'plans.*.versions', 'plans.*.versions.*', 'plans.*.versions.*.views', 'plans.*.versions.*.rules',
  'plans.*.versions.*.panels', 'members', 'services', 'claims', 'estimates', 'threads', 'documents', 'documents.*',
  'documents.*.sections', 'notices']);
function serialize(seed) {
  function write(value, at, indent) {
    if (value === null || typeof value !== 'object' || !EXPAND.has(at)) return JSON.stringify(value);
    const inner = indent + '  ', child = k => (at === '' ? k : at + '.' + (Array.isArray(value) ? '*' : k));
    if (Array.isArray(value)) return value.length ? '[\n' + value.map(v => inner + write(v, child(), inner)).join(',\n') + '\n' + indent + ']' : '[]';
    const keys = Object.keys(value);
    return keys.length ? '{\n' + keys.map(k => inner + JSON.stringify(k) + ': ' + write(value[k], child(k), inner)).join(',\n') + '\n' + indent + '}' : '{}';
  }
  return write(seed, '', '') + '\n';
}

function declaration(seed, meta) {
  const records = ['members', 'services', 'claims', 'estimates', 'threads', 'documents', 'notices'].reduce((n, k) => n + seed[k].length, 0);
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'corvane-provider-2025-2026',
    version: GENERATOR.version,
    description: 'The delivered dataset of the Corvane provider portal: one dental practice account, three employer plans with a 2025 and a 2026 version, about 60 families, and two calendar years (2025 and 2026) of claims, pre-treatment estimates, service lines paid to other offices, Provider Services messages and notices. Entirely synthetic.',
    record_source_ids: ['corvane-generator'],
    sources: [{
      source_id: 'corvane-generator',
      kind: 'synthetic',
      description: 'Generated by tools/build-dataset.cjs from hand-written synthetic material in data/reference/: plans, a plain-language procedure list, clause texts, name tables, message templates and 12 hand-written cases. Claims, estimates and service lines are priced by the App\'s own engine (src/engine/pricing.cjs). No collected, reused or real data; no real brand, plan figure, person or procedure code set.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {method: 'procedural simulation with a fixed-seed PRNG', tool: GENERATOR.tool, tool_version: GENERATOR.version, seed: GENERATOR.seed,
        parameters: {seed_file: FILES.seed, sha256: meta.sha256, timezone: seed.timezone, window: meta.window, virtual_now: meta.virtualNow,
          generated_families: FAMILIES, cases: meta.cases, pricing: meta.pricing}}
    }],
    transformations: [
      'Amounts in integer cents; dates are local dates and instants carry the offset of the portal time zone (America/Phoenix).',
      'Load with virtual_now ' + meta.virtualNow + ' (the end of the window); tools/cut-seed.cjs gives the seed as it stood at an earlier instant.',
      'Which network each practice provider is in is a generator-only table (data/reference/portal.json) and is not part of the seed.'
    ],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'tools/check-dataset.cjs checks schema, seed validation, re-pricing, duplicates, size and determinism; it does not replace human review of realism and variation.'}
  };
}

/** Builds everything in memory: {seed, text, sha256, meta, dataset, coverage}. */
function build() {
  const ref = reference(), window = ref.portal.window;
  const g = {ref, now: ms(ref.portal.virtual_now), clock: makeClock(ref.portal.timezone),
    procById: new Map(ref.procedures.map(p => [p.id, p])), offices: new Map(ref.portal.other_offices.map(o => [o.id, o]))};
  for (const c of ref.portal.practice.changes) g.clock.reserve(c.at);
  for (const n of ref.messages.notices) g.clock.reserve(n.posted_at);
  for (const t of ref.messages.threads.general) if (t.on) g.clock.reserve(t.on);
  for (const c of ref.cases) for (const t of c.threads || []) t.messages.forEach(([at]) => g.clock.reserve(at));

  const cases = caseFamilies(ref);
  const generated = generatedFamilies(ref, new Set(cases.flatMap(f => f.members.map(m => m.id))), window);
  const families = [...cases, ...generated, enrollees(ref, new Set([...cases, ...generated].flatMap(f => f.members.map(m => m.id))))];
  const members = families.flatMap(f => f.members).sort((a, b) => (a.id < b.id ? -1 : 1));
  g.memberById = new Map(members.map(m => [m.id, m]));
  const book = visitBook();
  caseVisits(ref, book);
  for (const fam of families) if (!fam.caseId) for (const m of fam.members) memberCare(fam, m, book, window);
  const famOf = new Map(families.flatMap(f => f.members.map(m => [m.id, f])));
  const visits = book.list();
  for (const v of visits) if (v.place === 'practice' && !v.provider) v.provider = famOf.get(v.member_id).provider;

  const data = {...staticParts(ref), members, services: [], claims: [], estimates: [], threads: [], documents: [], notices: []};
  simulate(g, data, visits, claimDrafts(g, visits), estimateDrafts(g, visits, families, window));
  data.threads = threadDrafts(g, data, families);
  data.documents = ref.plans.map(p => ({id: 'bk-' + p.id.replace(/^plan-/, ''), plan_id: p.id, ...JSON.parse(JSON.stringify(ref.clauses.booklets[p.id]))}));
  data.notices = ref.messages.notices.map((n, i) => ({id: 'nt-' + pad(i + 1), title: n.title, text: n.text, posted_at: n.posted_at}));

  const text = serialize(data), sha256 = crypto.createHash('sha256').update(text).digest('hex');
  const meta = {sha256, bytes: Buffer.byteLength(text), pricing: 'engine', window, virtualNow: ref.portal.virtual_now,
    cases: ref.cases.length, seedFile: FILES.seed, generator: GENERATOR, caseMembers: cases.flatMap(f => f.members.map(m => m.id))};
  const {report} = require('./coverage-report.cjs');
  return {seed: data, text, sha256, meta, dataset: JSON.stringify(declaration(data, meta), null, 2) + '\n', coverage: report(data, meta)};
}

/** The three files of a build: [{file, text}], file relative to the package. */
const outputs = built => [[FILES.seed, built.text], [FILES.dataset, built.dataset], [FILES.coverage, built.coverage]].map(([file, text]) => ({file, text}));

module.exports = {GENERATOR, FILES, build, outputs, serialize, networkOn, priceLines, reference, readJson, root, stream, plusDays, plusMonths, businessDay};

if (require.main === module) {
  const built = build();
  const files = outputs(built);
  if (process.argv.includes('--check')) {
    const stale = files.filter(o => !fs.existsSync(path.join(root, o.file)) || fs.readFileSync(path.join(root, o.file), 'utf8') !== o.text);
    if (stale.length) { console.error('Out of date; run node tools/build-dataset.cjs: ' + stale.map(o => o.file).join(', ')); process.exitCode = 1; }
    else console.log('The dataset files match a fresh build (sha256 ' + built.sha256 + ').');
  } else {
    const {run} = require('./check-dataset.cjs');
    if (!run(built, {determinism: false, files: false})) {
      console.error('A check failed; nothing was written.');
      process.exitCode = 1;
    } else {
      for (const o of files) fs.writeFileSync(path.join(root, o.file), o.text);
      console.log('Wrote ' + files.map(o => o.file).join(', ') + ' (' + built.meta.bytes + ' bytes, sha256 ' + built.sha256 + ').');
    }
  }
}
