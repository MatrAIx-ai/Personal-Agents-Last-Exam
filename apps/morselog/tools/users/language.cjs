'use strict';
// The short notation the people files are written in (tools/users/people/*.cjs).
//
//   menu line   "3 wd cold | coffee 1,2; halfhalf 1 ?70; bagel 1 / eng_muffin 1; *r:chili 1-2 | left"
//               weight and conditions | items | flags. `left` = this dinner can be tomorrow's lunch (its items marked *, or all of them).
//   item        key, amount, portion (the food's usual one when none is named), ?chance in percent. "a / b" picks one of them.
//   amount      1 (now and then a bit more or less) · 1! (always this) · 1,1,2 (one of these) · 1-2 (a step between) · 120-160g · 4-6oz
//   key         a food of foods.cjs, c:key a custom food, r:key a recipe of this person; "-" is a meal not eaten
//   conditions  wd we mon..sun jan..dec work off cold hot >2025-06-01 (from) <2026-01-10 (before) a holiday or period of calendar.cjs, sick, travel,
//               ex (a workout is planned), long (90 minutes or more), a phase of this person, !x for not x
//   note        "conditions | text", or "2025-07-04 | text" on that day. A note also knows what the day holds: D:key L:key B:key S:key
//               has:key no:key twice:key kcal<1500 kcal>2600 na< na> carb< pro> fib> sugar< glu> night late live full; {kcal} {na} {carb} {pro} {fib} {sugar}
//               {lb} {kg} {glu} {bp} {min} are filled in from the day. "*3 ..." may be used three times (with numbers that differ).
const {FOODS} = require('./foods.cjs');
const {HOLIDAYS, PERIODS, DAYS, inPeriod} = require('./calendar.cjs');

const bad = m => { throw new Error(m); };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NUMBER = /^\d*\.?\d+$/;

function parseAmount(text) {
  if (text.endsWith('!')) return {...parseAmount(text.slice(0, -1)), fixed: true};
  const m = text.match(/^(.*?)(g|oz|lb)?$/), unit = m[2] || null, body = m[1];
  if (/^\d*\.?\d+-\d*\.?\d+$/.test(body)) {
    const [lo, hi] = body.split('-').map(Number);
    return {lo, hi, unit, step: unit === 'g' ? (hi > 400 ? 10 : 5) : unit ? .5 : Number.isInteger(lo) && Number.isInteger(hi) && hi > 3 ? 1 : lo < 1 || hi - lo < 1 ? .25 : .5};
  }
  const list = body.split(',');
  if (!list.every(x => NUMBER.test(x))) return null;
  return {list: list.map(Number), unit};
}
function parseAlternative(text) {
  const t = text.trim().split(/\s+/);
  if (t[0] === '-') return null;
  const star = t[0].startsWith('*'), key = star ? t[0].slice(1) : t[0];
  if (!/^[cr]:/.test(key) && !FOODS[key]) bad('no food "' + key + '" in: ' + text);
  const amount = t[1] === undefined ? {list: [1], unit: null} : parseAmount(t[1]) || bad('no amount in: ' + text);
  return {key, star, amount, portion: t.slice(2).join(' ') || null};
}
function parseItems(text) {
  return text.split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.*?)(?:\s*\?(\d+))?$/);
    return {chance: m[2] ? Number(m[2]) / 100 : 1, any: m[1].split(' / ').map(parseAlternative)};
  });
}

// Conditions -> a test of a day `c` (and, for notes, of what the day holds, `f`).
const PLAIN = {wd: c => !c.weekend, we: c => c.weekend, work: c => c.work, off: c => !c.work, cold: c => c.cold, hot: c => c.hot, sick: c => c.sick, travel: c => !!c.travel,
  ex: c => c.workout > 0, long: c => c.workout >= 90, am: c => c.slot === 'am', pm: c => c.slot === 'pm', ev: c => c.slot === 'ev',
  night: (c, f) => f.style === 'night', late: (c, f) => f.style === 'morning', live: (c, f) => f.style === 'live', full: (c, f) => f.meals >= 3};
const FACT = {kcal: 'energy', na: 'sodium', carb: 'carbs', pro: 'protein', fib: 'fiber', sugar: 'sugars', sat: 'saturated', k: 'potassium', fat: 'fat', min: 'minutes', glu: 'glucose', sys: 'sys', iron: 'iron', caff: 'caffeine'};
function parseCondition(token, phases) {
  if (token[0] === '!') { const test = parseCondition(token.slice(1), phases); return (c, f) => !test(c, f); }
  if (PLAIN[token]) return PLAIN[token];
  if (DAYS.includes(token)) { const n = DAYS.indexOf(token); return c => c.dow === n; }
  if (token.split(',').every(x => DAYS.includes(x))) { const n = token.split(',').map(x => DAYS.indexOf(x)); return c => n.includes(c.dow); }
  if (token.split(',').every(x => MONTHS.includes(x))) { const n = token.split(',').map(x => MONTHS.indexOf(x) + 1); return c => n.includes(c.month); }
  if (/^>\d{4}-\d\d(-\d\d)?$/.test(token)) return c => c.date >= token.slice(1);
  if (/^<\d{4}-\d\d(-\d\d)?$/.test(token)) return c => c.date < token.slice(1);
  if (HOLIDAYS[token]) return c => HOLIDAYS[token].includes(c.date);
  if (PERIODS[token]) return c => inPeriod(token, c.date);
  if (phases?.[token]) return c => phases[token].some(([a, b]) => c.date >= a && c.date <= b);
  let m = token.match(/^([a-z]+)([<>])(\d+(?:\.\d+)?)$/);
  if (m && FACT[m[1]]) { const k = FACT[m[1]], n = Number(m[3]), more = m[2] === '>'; return (c, f) => f && f[k] !== null && f[k] !== undefined && (more ? f[k] > n : f[k] < n); }
  m = token.match(/^(B|L|D|S|has|no|twice):(.+)$/);
  if (m) {
    const [, where, key] = m, keys = key.split(',');
    for (const k of keys) if (!/^[cr]:/.test(k) && !FOODS[k]) bad('no food "' + k + '" in condition ' + token);
    const meal = {B: 'breakfast', L: 'lunch', D: 'dinner', S: 'snacks'}[where];
    if (meal) return (c, f) => f && keys.some(k => f.in(meal, k));
    if (where === 'has') return (c, f) => f && keys.some(k => f.count(k) > 0);
    if (where === 'no') return (c, f) => f && keys.every(k => f.count(k) === 0);
    return (c, f) => f && keys.some(k => f.count(k) > 1);
  }
  return bad('unknown condition "' + token + '"');
}
function parseConditions(text, phases) {
  const tests = text.trim().split(/\s+/).filter(Boolean).map(t => parseCondition(t, phases));
  return (c, f) => tests.every(t => t(c, f));
}

function parseMenuLine(line, phases) {
  const parts = line.split('|').map(s => s.trim());
  if (parts.length < 2) bad('a menu line needs "weight conditions | items": ' + line);
  const [head, items, flags = ''] = parts, m = head.match(/^(\d*\.?\d+)\s*(.*)$/) || bad('no weight in menu line: ' + line);
  return {weight: Number(m[1]), when: parseConditions(m[2], phases), items: items === '-' ? [] : parseItems(items), left: flags.split(/\s+/).includes('left'), line};
}
function parseNote(line, phases) {
  const at = line.indexOf('|');
  if (at < 0) bad('a note needs "when | text": ' + line);
  let head = line.slice(0, at).trim();
  const text = line.slice(at + 1).trim(), dated = head.match(/^\d{4}-\d\d-\d\d$/);
  if (dated) return {date: head, text, times: 1};
  let times = 1;
  const star = head.match(/^\*(\d+)\s*(.*)$/);
  if (star) { times = Number(star[1]); head = star[2]; }
  return {when: parseConditions(head, phases), text, times, line};
}

module.exports = {parseItems, parseMenuLine, parseNote, parseConditions, parseAmount};
