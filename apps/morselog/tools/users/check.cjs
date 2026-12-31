'use strict';
// Reads the finished seeds of the synthetic users back and checks two things: that each one is a believable diary of the person
// it belongs to (checkUser), and that no two of them are copies of each other (compare). It looks at the seeds, not at how they
// were made. Used by tools/generate-seeds.cjs --users and tests/workflows/users.cjs.
const {ageOn, daysBetween} = require('../../src/common.cjs');
const packageData = require('../../src/data.cjs');
const units = require('../../src/units.cjs');
const foodsLib = require('../../src/foods.cjs');
const {FOODS, TAGS} = require('./foods.cjs');
const cal = require('./calendar.cjs');

const CLOCK_MS = Date.parse(require('../../fixtures/clock.json').initial_time), TODAY = '2026-11-18';
const LIMIT = {full: 1950000, light: 460000};      // Core takes 2 MiB in one request, with the binding, the policies and the bundle
const PAL = {sedentary: 1.35, moderately_active: 1.55, active: 1.8};
const live = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const round = (x, n = 2) => Number(x.toFixed(n));
const tagIds = new Map(Object.entries(TAGS).map(([tag, keys]) => [tag, new Set([...keys].filter(k => FOODS[k]).map(k => FOODS[k][0]))]));

function correlation(pairs) {
  const n = pairs.length, mx = pairs.reduce((s, p) => s + p[0], 0) / n, my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let xy = 0, xx = 0, yy = 0;
  for (const [x, y] of pairs) { xy += (x - mx) * (y - my); xx += (x - mx) ** 2; yy += (y - my) ** 2; }
  return xy / Math.sqrt(xx * yy || 1);
}

// `person` is the entry of tools/users/people; Maya, who has none, is checked by generate-seeds.cjs itself.
function checkUser(seed, user, person) {
  const problems = [], bad = m => problems.push(user.id + ': ' + m), entries = seed.entries.filter(live), res = foodsLib.resolver(seed), byDate = new Map();
  for (const e of entries) (byDate.get(e.date) || byDate.set(e.date, []).get(e.date)).push(e);
  const of = (e, id) => foodsLib.nutrientIn(res.resolve(e.food.id, e.food.version), units.measure(res.resolve(e.food.id, e.food.version), e.amount, e.unit), id) || 0;

  // Who it belongs to, and how large it is.
  if (seed.account_id !== user.binding.accounts[0].account_id || seed.owner_person_id !== user.binding.accounts[0].owner_person_id) bad('the binding is not this account\'s');
  if (seed.profile.display_name !== person.name || !user.binding.people.some(p => p.person_id === seed.owner_person_id && p.name === person.name)) bad('the name differs between the seed, the index and the binding');
  for (const id of [...seed.grants.map(g => g.person_id)]) if (!user.binding.people.some(p => p.person_id === id)) bad('shares with ' + id + ', who is not in the binding');
  if (user.bytes > (person.full ? LIMIT.full : LIMIT.light)) bad(user.bytes + ' bytes is over the limit');

  // Time: nothing after the clock, and every wall clock is that of the place they were in.
  const text = JSON.stringify(seed);
  for (const [stamp] of text.matchAll(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d/g)) {
    const ms = Date.parse(stamp), date = stamp.slice(0, 10), zones = [seed.profile.time_zone, ...[person.travel || []].flat().filter(t => t.tz && Math.min(Math.abs(daysBetween(t.from, date)), Math.abs(daysBetween(date, t.to))) <= daysBetween(t.from, t.to) + 1).map(t => t.tz)];
    if (ms > CLOCK_MS) { bad(stamp + ' is after the clock'); break; }
    if (!zones.some(z => cal.inZone(z, ms) === stamp)) { bad(stamp + ' is not a wall clock of ' + zones.join(' or ')); break; }
  }

  // What they never eat, in the diary and in their recipes.
  const eaten = new Set([...entries.map(e => e.food.id), ...seed.recipes.flatMap(r => r.versions.flatMap(v => v.ingredients.map(i => i.food.id)))]);
  for (const tag of (person.never || '').split(' ').filter(Boolean)) for (const id of eaten) if (tagIds.get(tag).has(id)) bad('never eats ' + tag + ', but ' + packageData.get().foods.get(id).name + ' is logged');

  // Days: believable gaps, days that differ, and an intake that fits the body and the weight path.
  const dates = [...byDate.keys()].sort(), gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d) - 1), seen = new Map();
  if (dates.length < 25) bad('only ' + dates.length + ' days');
  if (gaps.filter(n => n > 0).length < 3) bad('hardly a day is missing');
  if (person.full && (dates[0] > '2025-01-31' || dates[dates.length - 1] !== TODAY || Math.max(...gaps) > 14)) bad('a full diary runs from January 2025 to the clock without a long gap');
  for (const [date, list] of byDate) if (list.length >= 6) { const k = list.map(e => e.food.id + ' ' + e.amount + ' ' + e.unit).sort().join('|'); (seen.get(k) || seen.set(k, []).get(k)).push(date); }
  const copies = [...seen.values()].reduce((n, l) => n + l.length - 1, 0) / dates.length;
  if (copies > (person.same ? .85 : .05)) bad(round(copies * 100) + '% of the days repeat another day exactly');
  const whole = [...byDate].filter(([, l]) => new Set(l.map(e => e.meal).filter(m => ['breakfast', 'lunch', 'dinner'].includes(m))).size === 3), energy = whole.length ? whole.reduce((s, [, l]) => s + l.reduce((t, e) => t + of(e, 'energy'), 0), 0) / whole.length : null;
  const weights = seed.biometrics.filter(b => b.kind === 'weight').map(b => b.values.weight * (b.unit === 'lb' ? .45359237 : 1)), kg = median(weights), need = (10 * kg + 6.25 * seed.profile.height_cm - 5 * ageOn(seed.profile.birth_date, dates[0]) + (seed.profile.sex === 'male' ? 5 : -161)) * (person.pal || PAL[seed.profile.activity]);
  if (energy !== null && whole.length > 9 && !person.appetite && (energy < need * .58 || energy > need * 1.35)) bad('logs ' + Math.round(energy) + ' kcal on whole days and needs about ' + Math.round(need));

  // One food stands once in a meal. Snacks, and a day kept as one list, hold several sittings: tea at four and tea at nine are two
  // entries there, but not three, and not in the same minute. An entry made twice by mistake and deleted does not count.
  const sittings = new Map();
  for (const e of entries) { const k = [e.date, e.meal, e.food.id].join(' '); (sittings.get(k) || sittings.set(k, []).get(k)).push(e.logged_at); }
  for (const [k, at] of sittings) if (at.length > 1 && (/ (breakfast|lunch|dinner) /.test(k) || at.length > 2 || new Set(at).size < at.length)) bad('the same food ' + at.length + ' times in one meal: ' + k);

  // Readings after a meal follow what was eaten.
  const after = [];
  for (const b of seed.biometrics) if (b.kind === 'glucose' && b.context === 'after_meal') {
    const at = Date.parse(b.taken_at), d = b.taken_at.slice(0, 10), h = Number(b.taken_at.slice(11, 13)), meal = h < 11 ? 'breakfast' : h < 17 ? 'lunch' : 'dinner', l = (byDate.get(d) || []).filter(e => e.meal === meal && Date.parse(e.logged_at) <= at + 6 * 3600000);
    if (l.length) after.push([l.reduce((s, e) => s + of(e, 'carbs'), 0), b.values.glucose]);
  }
  const follows = after.length >= 40 ? correlation(after) : null;
  if (follows !== null && follows < .15) bad('glucose after a meal does not follow the carbohydrate (r = ' + round(follows) + ')');
  for (const f of seed.fasts) if (f.end_at) { const e = entries.find(x => x.date === x.logged_at.slice(0, 10) && Date.parse(x.logged_at) > Date.parse(f.start_at) && Date.parse(x.logged_at) < Date.parse(f.end_at) && of(x, 'energy') > 15); if (e) bad('ate during the fast of ' + f.start_at); }

  // Notes are theirs: none twice, and no word of how the diary was made.
  const notes = seed.days.filter(d => d.note).map(d => d.note);
  if (notes.length < 5 || new Set(notes).size !== notes.length) bad('too few notes, or the same note twice');
  for (const n of notes) if (/\b(seed|fixture|synthetic|simulat|generated|dataset|undefined|NaN|null)\b|\{\w+\}/i.test(n)) bad('a note reads "' + n + '"');
  return {problems, stats: {days: dates.length, whole_days: whole.length, energy: energy && Math.round(energy), need: Math.round(need), copies: round(copies, 3), distinct_foods: new Set(entries.map(e => e.food.id)).size, glucose_r: follows && round(follows)}, print: fingerprint(seed, user, res)};
}

// What another diary is compared with: how often each food is eaten and in what amount, when meals are logged, which days are
// logged, and everything written in words.
function fingerprint(seed, user, res = foodsLib.resolver(seed)) {
  const entries = seed.entries.filter(live), foods = new Map(), amounts = new Map(), times = {breakfast: [], lunch: [], dinner: []}, days = new Map(), name = e => (/^(cf|rcp)-/.test(e.food.id) ? 'own:' + res.resolve(e.food.id, e.food.version).name : e.food.id);
  for (const e of entries) {
    const k = name(e), a = k + ' ' + e.amount + ' ' + e.unit;
    foods.set(k, (foods.get(k) || 0) + 1); amounts.set(a, (amounts.get(a) || 0) + 1);
    if (times[e.meal] && e.logged_at.slice(0, 10) === e.date) times[e.meal].push(Number(e.logged_at.slice(11, 13)) * 60 + Number(e.logged_at.slice(14, 16)));
    (days.get(e.date) || days.set(e.date, []).get(e.date)).push(a);
  }
  return {id: user.id, city: user.city, foods, amounts, dates: new Set(days.keys()), times: Object.values(times).map(median), whole: new Set([...days.values()].filter(l => l.length >= 4).map(l => l.sort().join('|'))),
    notes: new Set(seed.days.filter(d => d.note).map(d => d.note)), own: new Set([...seed.custom_foods, ...seed.recipes].flatMap(x => x.versions.map(v => v.name.toLowerCase())))};
}
function cosine(a, b) {
  let dot = 0, aa = 0, bb = 0;
  for (const [k, n] of a) { aa += n * n; if (b.has(k)) dot += n * b.get(k); }
  for (const n of b.values()) bb += n * n;
  return dot / Math.sqrt(aa * bb || 1);
}
const shared = (a, b) => [...a].filter(x => b.has(x));
const MOST = {menus: .75, amounts: .6, dates: .8};
function compare(prints) {
  const problems = [], pairs = [];
  for (let i = 0; i < prints.length; i++) for (let j = i + 1; j < prints.length; j++) {
    const a = prints[i], b = prints[j], menus = cosine(a.foods, b.foods), amounts = cosine(a.amounts, b.amounts), days = shared(a.dates, b.dates).length, dates = days / (a.dates.size + b.dates.size - days || 1);
    const times = a.times.every((t, k) => t !== null && b.times[k] !== null) ? Math.max(...a.times.map((t, k) => Math.abs(t - b.times[k]))) : null, pair = a.id + ' and ' + b.id;
    pairs.push({a: a.id, b: b.id, menus, amounts, dates, times});
    if (menus > MOST.menus) problems.push(pair + ' eat the same (' + round(menus) + ')');
    if (amounts > MOST.amounts) problems.push(pair + ' eat the same amounts of the same foods (' + round(amounts) + ')');
    if (dates > MOST.dates && a.dates.size < 550) problems.push(pair + ' log on the same days (' + round(dates) + ')');
    if (menus > .6 && times !== null && times <= 15) problems.push(pair + ' eat alike at the same times');
    for (const [what, l] of [['a whole day', shared(a.whole, b.whole)], ['a note', shared(a.notes, b.notes)], ['a food or recipe of their own', shared(a.own, b.own)]]) if (l.length) problems.push(pair + ' share ' + what + ': ' + l[0].slice(0, 90));
  }
  const top = (k, n = 5) => [...pairs].sort((x, y) => y[k] - x[k]).slice(0, n).map(p => ({a: p.a, b: p.b, [k]: round(p[k])}));
  const mid = k => round(median(pairs.map(p => p[k])), 3);
  return {problems, summary: {pairs: pairs.length, menus: {median: mid('menus'), nearest: top('menus')}, amounts: {median: mid('amounts'), nearest: top('amounts')}, dates: {median: mid('dates'), nearest: top('dates', 3)}}};
}

module.exports = {checkUser, fingerprint, compare, LIMIT, MOST};
