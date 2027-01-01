'use strict';
// One synthetic user from one entry of tools/users/people/*.cjs: buildPerson(p) -> {seed, people, stats, facts}.
//
// A person is described by who they are, not by a template: body and weight path, job days, meal times, their own menus (with the
// weight of each choice and when it applies), custom foods, recipes, how and when they log, when they stop and come back, what
// they measure, how they move, who they share with, and notes in their own words. The generator only plays that description
// forward day by day with a random stream of their own (mulberry32, seeded by the person's id), so the same file always gives
// the same bytes. What must agree is derived, never drawn twice:
//   - the energy they eat follows from their weight path: for each stretch between two weights the expected intake (Mifflin-St Jeor
//     x activity, plus or minus the energy of the weight change, times how completely they log) sets how large their portions are;
//   - glucose after a meal follows the carbohydrate of that meal; fasts run between foods they logged; notes quote the day's own
//     totals and are used only on a day they are true for;
//   - a custom food or recipe is made minutes before it is first logged; targets, goals, plans, shares, proposals and notices are
//     made by the App's own handlers with the clock set to that moment.
const {addDays, daysBetween, ageOn, MEALS} = require('../../src/common.cjs');
const packageData = require('../../src/data.cjs');
const {Rng} = require('../generate-seeds.cjs');
const {emptyRecords, LISTS} = require('../seed-areas.cjs');
const {FOODS, nutrientIn} = require('./foods.cjs');
const cal = require('./calendar.cjs');
const lang = require('./language.cjs');

const CLOCK = require('../../fixtures/clock.json').initial_time, CLOCK_MS = Date.parse(CLOCK), TODAY = '2026-11-18';
const SLOT = {b: 'breakfast', l: 'lunch', d: 'dinner'}, KG_PER_LB = 0.45359237, KCAL_PER_KG = 7700;
const PAL = {sedentary: 1.35, moderate: 1.5, active: 1.75};
const FEDERAL = ['new_year', 'mlk', 'memorial_day', 'juneteenth', 'july4', 'labor_day', 'thanksgiving', 'christmas'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const pad = (n, w) => String(n).padStart(w, '0');
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const hm = text => { const [h, m = 0] = text.split(':').map(Number); return h * 60 + m; };
const span = text => text.split('-').map(hm);
const toRound = (x, step) => Number((Math.round(x / step) * step).toFixed(3));
// Portions people count whole: nobody logs one and a half eggs because they were hungry.
const WHOLE = /\b(egg|can|bottle|shake|packet|bar|chew|item|fruit|carton|bag|package|patty|link|sandwich|hamburger|cheeseburger|taco|tamale|tortilla|enchilada|pastel|cookie|donut|doughnut|muffin|croissant|biscuit|bagel|sub|roll|pieces?|slice|scoop|shot|drink|glass|date|shrimp|dumpling|container|stick|puff|loaf|fillet|breast|thigh|drumstick|wing|link|cone|cup \(2 fl oz\)|puri|idli|paratha|tostada|burrito|meal|tray|hot dog|frankfurter|regular|medium|small|large|miniature)\b/i;
// Fresh produce people buy in its months: the diary of a year should show the year.
const SEASON = {persimmon: [10, 1], pomegranate: [10, 1], watermelon: [5, 9], cantaloupe: [5, 9], peach: [6, 9], plum: [6, 9], cherries: [5, 7], figs: [7, 10], corn_cob: [5, 10], lychee: [5, 7], mandarin: [11, 4],
  italian_ice: [5, 9], popsicle: [4, 10], winter_squash: [9, 3], pie_pumpkin: [9, 12]};
const inSeason = (key, month) => !SEASON[key] || cal.inMonths(SEASON[key], month);
// A serving that comes in one container or as one thing is not a bit bigger for a bigger eater.
const CONTAINER = /\b(bottle|mug|glass|tumbler|jar|can|pint|dose|sandwich|burrito|roll|tray|cone|scoop|tablet|drop|gel|sachet|pack|thali|thaal|half|egg|arepa|torta|each|box|omelet|bagel|piece|tamale|gordita|roti|vaso|cup=240)\b/i;
// What is eaten as one piece: a hungry person may have a second sandwich or bottle, never a third because the plate got bigger.
const ONE_PIECE = /(_sand|_sub$|^sub_|burger|burrito|pbj|grilled_cheese|hot_pocket|wrap|cheesesteak|reuben|gyro|steak|ribeye|_chop$|hot_dog|chili_dog|sloppy_joe|biscuit|muffin|eggo|maruchan|cupcake|cake_white|cake_choc)/;
const ONE_UNIT = /\b(bottle|can|carton|container|package|bar|fillet|breast|each|item \d)\b|^sandwich|^0\.5 block/i;
const onePiece = (key, unit) => !/^[cr]:/.test(key) && (ONE_PIECE.test(key) || ONE_UNIT.test(unit)) && !/^(g|cup|oz|tablespoon)\b/.test(unit);
const list = x => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

function pathAt(points, date, i = 1) {
  if (typeof points === 'number') return points;
  if (date <= points[0][0]) return points[0][i];
  for (let k = 1; k < points.length; k++) if (date <= points[k][0]) {
    const [d0] = points[k - 1], [d1] = points[k];
    return points[k - 1][i] + (points[k][i] - points[k - 1][i]) * daysBetween(d0, date) / Math.max(1, daysBetween(d0, d1));
  }
  return points[points.length - 1][i];
}

// ---------------------------------------------------------------------------------------------------
// The person's own foods and recipes: text -> versions.
function parseCustom(key, def) {
  return list(def).map((text, i) => {
    let from = null, t = text;
    const m = t.match(/^@(\d{4}-\d\d-\d\d)\s+/);
    if (m) { from = m[1]; t = t.slice(m[0].length); } else if (i) throw new Error('c:' + key + ': a later version needs @date');
    const [name, category, serving, numbers, extra = '', more = ''] = t.split('|').map(s => s.trim()), at = serving.lastIndexOf('=');
    const n = numbers.split(/\s+/).map(Number);
    if (n.length !== 8 || n.some(Number.isNaN)) throw new Error('c:' + key + ': eight numbers expected: ' + numbers);
    const per = Object.fromEntries(['energy', 'protein', 'carbs', 'fat', 'fiber', 'sugars', 'sodium', 'saturated'].map((k, j) => [k, n[j]]));
    for (const x of extra.split(',').map(s => s.trim()).filter(Boolean)) { const [k, v] = x.split(/\s+/); per[k] = Number(v); }
    return {from, name, category, label: serving.slice(0, at), grams: Number(serving.slice(at + 1)), per,
      more: more.split(',').map(s => s.trim()).filter(Boolean).map(s => { const j = s.lastIndexOf('='); return {label: s.slice(0, j), grams: Number(s.slice(j + 1))}; })};
  });
}
function parseRecipe(key, def) {
  return list(def).map((text, i) => {
    let from = null, t = text;
    const m = t.match(/^@(\d{4}-\d\d-\d\d)\s+/);
    if (m) { from = m[1]; t = t.slice(m[0].length); } else if (i) throw new Error('r:' + key + ': a later version needs @date');
    const [name, servings, items, note] = t.split('|').map(s => s.trim());
    return {from, name, servings: Number(servings), items: lang.parseItems(items).map(x => x.any[0]), note};
  });
}

class Person {
  constructor(p) {
    this.p = p; this.city = cal.CITIES[p.city]; this.tz = this.city.tz;
    this.slug = slug(p.name); this.id = this.city.dir + '-' + this.slug;
    this.phases = Object.fromEntries(Object.entries(p.phases || {}).map(([k, v]) => [k, (Array.isArray(v[0]) ? v : [v]).map(([a, b]) => [a, b || TODAY])]));
    this.first = p.spans[0][0];
    this.last = p.spans[p.spans.length - 1][1] || TODAY;
    this.active = !p.spans[p.spans.length - 1][1];
    this.menu = Object.fromEntries(['b', 'l', 'd', 's'].map(k => [k, list(p.menu[k]).map(x => lang.parseMenuLine(x, this.phases))]));
    // `out`: places to eat out and dishes that came later, one line each with its meal in front: "l .5 wd | ch_chicken 1; …".
    for (const line of list(p.out)) this.menu[line[0]].push(lang.parseMenuLine(line.slice(2), this.phases));
    this.customs = new Map(Object.entries(p.foods || {}).map(([k, v]) => ['c:' + k, {versions: parseCustom(k, v), made: []}]));
    this.recipes = new Map(Object.entries(p.recipes || {}).map(([k, v]) => ['r:' + k, {versions: parseRecipe(k, v), made: []}]));
    this.special = new Map();
    for (const [name, day] of [...Object.entries(p.special || {}), ...Object.entries(p.on || {})]) {
      const plan = Object.fromEntries(Object.entries(day).filter(([k]) => k !== 'log').map(([k, v]) => [k, list(v).map(x => (x === '-' || x === null ? [] : lang.parseItems(x)))]));
      for (const d of cal.HOLIDAYS[name] || [name]) this.special.set(d, {...this.special.get(d), ...plan, log: day.log || this.special.get(d)?.log});
    }
    this.travels = list(p.travel).map(t => ({...t, tz: t.tz || this.tz, menu: Object.fromEntries(['b', 'l', 'd', 's'].map(k => [k, list(t[k]).map(x => lang.parseMenuLine(/^\d*\.?\d+[^|]*\|/.test(x) ? x : '1 | ' + x, this.phases))]))}));
    this.weights = (p.kg || p.lb.map(([d, x]) => [d, x * KG_PER_LB]));
    this.times = Object.fromEntries(['b', 'l', 'd'].map(k => { const [a, b = a] = (p.times?.[k] || {b: '7:00-8:00 8:30-10:00', l: '12:00-13:15 12:30-14:00', d: '18:15-19:30 18:00-20:00'}[k]).split(' '); return [k, {work: span(a), off: span(b)}]; }));
    this.style = {live: 6, night: 3, morning: 1, pre: 0, ...p.style};
    this.contexts = new Map(); this.taste = new Map();
    this.catalog = packageData.get().foods;
    this.exercisePlan();
  }
  rng(part) { return new Rng('user/' + this.id + '/' + part); }
  stamp(date, minutes) { return cal.stamp(this.travelOn(date)?.tz || this.tz, date, minutes); }
  local(ms, date) { return cal.inZone(this.travelOn(date)?.tz || this.tz, ms); }
  travelOn(date) { return this.travels.find(t => date >= t.from && date <= t.to) || null; }

  context(date) {
    let c = this.contexts.get(date);
    if (c) return c;
    const p = this.p, dow = cal.dow(date), month = Number(date.slice(5, 7)), holidays = cal.holidaysOn(date);
    let work;
    if (!p.work || p.work === 'mon-fri') work = dow >= 1 && dow <= 5 && !holidays.some(h => FEDERAL.includes(h));
    else if (p.work === 'none') work = false;
    else if (typeof p.work === 'string') work = p.work.split(',').some(x => cal.DAYS[dow] === x);
    else work = ((daysBetween(p.work.from || '2025-01-01', date) % (p.work.on + p.work.off)) + p.work.on + p.work.off) % (p.work.on + p.work.off) < p.work.on;
    const travel = this.travelOn(date);
    c = {date, dow, month, weekend: dow === 0 || dow === 6, holidays, work: work && !travel, cold: cal.inMonths(this.city.cold, month), hot: cal.inMonths(this.city.hot, month),
      sick: list(p.sick).some(([a, b]) => date >= a && date <= b), travel, workout: 0, workouts: [], ramadan: !!p.ramadan && cal.inPeriod('ramadan', date)};
    this.contexts.set(date, c);
    return c;
  }
  dates(from = this.first, to = this.last) { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }

  // Workouts are planned for every day first, whether or not the day is logged, so a meal can follow a long run.
  exercisePlan() {
    const R = this.rng('exercise-plan'), lines = list(this.p.exercise).map(line => {
      const [head, what, time, kcal] = line.split('|').map(s => s.trim()), m = head.match(/^(\d*\.?\d+)\s*(.*)$/), quoted = what.match(/^"(.+)"\s+(\S+)$/), [code, minutes] = quoted ? [null, quoted[2]] : what.split(/\s+/);
      return {chance: Number(m[1]), when: lang.parseConditions(m[2], this.phases), code, name: quoted ? quoted[1] : null, minutes: lang.parseAmount(minutes), time: span(time), kcal: kcal ? kcal.split('-').map(Number) : null};
    });
    for (const date of this.dates()) {
      const c = this.context(date);
      if (c.sick) continue;
      for (const x of lines) if (x.when(c) && R.chance(x.chance * (c.travel ? .4 : 1))) {
        const a = x.minutes, minutes = a.list ? R.pick(a.list) : a.lo + 5 * R.int(0, Math.floor((a.hi - a.lo) / 5));
        c.workouts.push({code: x.code, name: x.name, minutes, at: R.int(x.time[0], x.time[1] ?? x.time[0]), kcal: x.kcal ? 10 * R.int(x.kcal[0] / 10, x.kcal[1] / 10) : null});
        c.workout += minutes;
      }
    }
  }

  // ---- foods ----
  versionOn(def, date) { let v = def.versions[0]; for (const x of def.versions) if (x.from && x.from <= date) v = x; return v; }
  portion(key, name, date) {
    if (key.startsWith('r:')) return 'serving';
    if (key.startsWith('c:')) {
      const v = this.versionOn(this.customs.get(key) || (() => { throw new Error(this.id + ': no custom food ' + key); })(), date);
      if (!name) return v.label;
      const x = [v, ...v.more].find(y => y.label.startsWith(name));
      if (!x) throw new Error(this.id + ': ' + key + ' has no portion "' + name + '"');
      return x.label;
    }
    if (!name) return FOODS[key][1];
    const x = this.catalog.get(FOODS[key][0]).portions.find(y => y.label.startsWith(name));
    if (!x) throw new Error(this.id + ': ' + key + ' has no portion "' + name + '": ' + this.catalog.get(FOODS[key][0]).portions.map(y => y.label).join('; '));
    return x.label;
  }
  // Energy, carbohydrate and the like of an amount, for the calibration and the glucose readings.
  measure(key, amount, unit, date, nutrient = 'energy') {
    const mass = {g: 1, oz: 28.349523125, lb: 453.59237}[unit];
    if (key.startsWith('r:')) {
      const def = this.recipes.get(key);
      if (!def) throw new Error(this.id + ': no recipe ' + key);
      const v = this.versionOn(def, date);
      return amount / v.servings * v.items.reduce((s, i) => s + this.measure(i.key, i.amount.list[0], i.amount.unit || this.portion(i.key, i.portion, date), date, nutrient), 0);
    }
    if (key.startsWith('c:')) {
      const v = this.versionOn(this.customs.get(key), date), grams = mass ? amount * mass : amount * [v, ...v.more].find(y => y.label === unit).grams;
      return (v.per[nutrient] || 0) * grams / v.grams;
    }
    return nutrientIn(this.catalog.get(FOODS[key][0]), amount, unit, nutrient);
  }
  // How much this person puts on a plate. A larger eater does not take a quarter more of everything: each food gets its own usual
  // amount once (this one a cup and a half of rice, but still one coffee), and whole items grow by whole items.
  plate(key, x, unit) {
    const big = this.portions, whole = WHOLE.test(unit) && Number.isInteger(x);
    if (big === 1 || (whole && x === 1 && big < 1.4) || (key.startsWith('c:') && CONTAINER.test(unit)) || (!/^[cr]:/.test(key) && (this.catalog.get(FOODS[key][0]).nutrients.energy ?? 0) < 12)) return x;
    const step = whole || x >= 4 ? 1 : x < 1 ? .25 : .5, v = x * big, down = Math.floor(v / step + 1e-9) * step;
    if (!this.taste.has(key)) this.taste.set(key, this.rng('plate/' + key).float());
    return Math.max(step, Number((this.taste.get(key) < (v - down) / step ? down + step : down).toFixed(2)));
  }
  amount(R, key, spec, appetite, unit = '') {
    if (FOODS[key]?.[0].startsWith('rst-') && spec.list) return R.pick(spec.list);                 // what a restaurant serves comes in its own size
    const x = this.amountOf(R, key, spec, appetite, unit), n = key.startsWith('c:') && Number((unit.match(/^(\d+) [a-z]/i) || [])[1]);
    if (n > 1 && !/^\d+ (g|ml|oz)\b/.test(unit)) return Number((Math.max(1, Math.round(x * n)) / n).toFixed(2));      // "6 wings" are eaten by the wing
    return x;
  }
  amountOf(R, key, spec, appetite, unit) {
    if (!spec.fixed && !spec.unit && onePiece(key, unit)) {
      const most = Math.max(2, ...(spec.list || [spec.hi]));
      return Math.min(most, this.usual(R, key, {...spec, same: true}, appetite, unit));
    }
    return this.usual(R, key, spec, appetite, unit);
  }
  usual(R, key, spec, appetite, unit) {
    if (this.portions !== 1 && !spec.same && !spec.fixed) spec = !spec.list ? {...spec, lo: spec.lo * this.portions, hi: spec.hi * this.portions}
      : {...spec, list: spec.list.map(x => (spec.unit ? toRound(x * this.portions, spec.unit === 'g' ? 5 : .5) || x : this.plate(key, x, unit)))};
    if (spec.list) {
      if (spec.list.length === 1) {              // a usual amount: now and then more when hungry, less when cutting back
        const x = spec.list[0];
        const today = Math.abs(appetite) * .42;
        if (spec.unit || spec.fixed || !R.chance(.07 + today)) return x;
        if (R.chance(.07 / (.07 + today))) appetite = R.chance(.5) ? 1 : -1;       // and on some days for no reason at all
        if (WHOLE.test(unit) && Number.isInteger(x)) return appetite > 0 ? (x > 1 || R.chance(.45) ? x + 1 : x) : x > 1 ? x - 1 : R.chance(.4) ? .5 : x;
        return appetite > 0 ? (x >= 2 && Number.isInteger(x) ? x + 1 : Math.max(toRound(x * 1.5, .25), .25)) : x >= 3 && Number.isInteger(x) ? x - 1 : Math.max(toRound(x * .6, .25), .25);
      }
      const lo = Math.min(...spec.list), hi = Math.max(...spec.list);
      return R.weighted(spec.list.map(x => [hi === lo ? 1 : Math.exp(1.6 * appetite * (2 * (x - lo) / (hi - lo) - 1)), x]));
    }
    const grow = spec.unit ? 1 + .22 * appetite : 1, step = this.p.scale && spec.unit === 'g' ? 1 : spec.step, lo = spec.lo * grow, hi = spec.hi * grow;
    return Math.max(step, toRound(lo + (hi - lo) * R.float() ** Math.exp(-1.2 * appetite), step));
  }
  draw(R, items, c, appetite, onlyStar) {
    const out = [];
    for (const item of items) {
      if (item.chance < 1 && !R.chance(clamp(item.chance * Math.exp(.9 * appetite), 0, .97))) continue;
      const x = R.pick(item.any.some(y => y && inSeason(y.key, c.month)) ? item.any.filter(y => !y || inSeason(y.key, c.month)) : item.any);
      if (!x || (onlyStar && !x.star)) continue;
      const unit = x.amount.unit || this.portion(x.key, x.portion, c.date), amount = this.amount(R, x.key, x.amount, appetite, unit);
      if (!out.some(y => y.key === x.key)) out.push({key: x.key, amount, unit, star: x.star});
    }
    return out;
  }
  // What the person eats on a day, whether or not they log it.
  planDay(R, c, appetite, memory) {
    const p = this.p, special = this.special.get(c.date), out = [];
    memory.snacks = [];
    const choose = (slot, tag) => {
      const lines = (c.travel && c.travel.menu[slot].length ? c.travel.menu[slot] : this.menu[slot]).filter(x => x.when({...c, slot: tag}) && !(slot === 's' && memory.snacks.includes(x.line)));
      if (!lines.length) return null;
      const fresh = lines.filter(x => x.items.every(i => i.any.some(y => !y || inSeason(y.key, c.month))));
      return R.weighted((fresh.length ? fresh : lines).map(x => [x.weight * (slot !== 's' && memory.recent[slot]?.includes(x.line) ? .3 : 1), x]));
    };
    for (const slot of ['b', 'l', 'd']) {
      let items;
      if (special?.[slot]) items = this.draw(R, R.pick(special[slot]), c, Math.max(appetite, 0));
      else if (c.ramadan && slot === 'l') items = [];
      else if (slot === 'l' && memory.leftover && !c.travel && !c.sick && R.chance(p.leftovers ?? .55)) items = memory.leftover.map(x => ({...x}));
      else {
        const line = choose(slot);
        items = line ? this.draw(R, line.items, c, appetite) : [];
        if (line) { memory.recent[slot] = [line.line, ...(memory.recent[slot] || [])].slice(0, 2); if (slot === 'd') memory.next = line.left ? items : null; }
      }
      if (items.length) out.push({slot, items});
    }
    const chance = {am: .2, pm: .5, ev: .4, ...p.snack};
    if (special?.s) special.s.forEach((x, i) => { const items = this.draw(R, x, c, appetite); if (items.length) out.push({slot: ['pm', 'ev', 'am'][i % 3], items}); });
    else for (const tag of ['am', 'pm', 'ev']) {
      if ((c.ramadan && tag !== 'ev') || !this.menu.s.length || !R.chance(clamp(chance[tag] * Math.exp(.7 * appetite), 0, .97))) continue;
      const line = choose('s', tag), items = line ? this.draw(R, line.items, c, appetite) : [];
      if (line) memory.snacks.push(line.line);
      if (items.length) out.push({slot: tag, items});
    }
    const kept = memory.next?.filter(x => x.star);
    memory.leftover = memory.next ? (kept.length ? kept : memory.next).map(({key, amount, unit}) => ({key, amount: Math.max(.5, amount > 3 ? amount : toRound(amount * .8, .5)), unit})) : null;
    memory.next = null;
    return out;
  }

  // Portion size by stretch of the weight path, so what is logged and what the scale says tell one story. The person's usual
  // plate is settled first (the size nearest to the written amounts that keeps them from being hungry or restrained every day).
  calibrate() {
    const strain = () => { const l = this.appetites.map(x => [daysBetween(x.from, x.to), x.appetite]), n = l.reduce((s, x) => s + x[0], 0) || 1; return l.reduce((s, x) => s + x[0] * x[1], 0) / n; };
    this.portions = 1; this.calibrateAt();
    const first = strain();
    if (Math.abs(first) > .75) for (const size of first > 0 ? [1.15, 1.3, 1.45, 1.6] : [.85, .7]) { this.portions = size; this.calibrateAt(); if (strain() * Math.sign(first) < .55) break; }
  }
  calibrateAt() {
    const p = this.p, cuts = [this.first, ...this.weights.map(w => w[0]).filter(d => d > this.first && d < this.last), this.last], parts = [];
    for (let i = 1; i < cuts.length; i++) { if (parts.length && daysBetween(cuts[i - 1], cuts[i]) < 14) parts[parts.length - 1][1] = cuts[i]; else parts.push([cuts[i - 1], cuts[i]]); }
    const male = p.sex === 'm', pal = p.pal || PAL[p.act];
    this.appetites = parts.map(([from, to]) => {
      const days = Math.max(1, daysBetween(from, to)), a = pathAt(this.weights, from), b = pathAt(this.weights, to), mid = (a + b) / 2;
      const bmr = 10 * mid + 6.25 * p.cm - 5 * ageOn(p.born, from) + (male ? 5 : -161), life = list(p.life).some(l => l.from <= to && (l.to || TODAY) >= from);
      // In pregnancy and after a birth most of the weight that comes and goes is not the mother's own tissue.
      const expected = Math.max(bmr * 1.05, bmr * pal + (life ? 280 : 0) + KCAL_PER_KG * (b - a) / days * (life ? .15 : 1)), goal = expected * (p.honest ?? .92);
      const dates = this.dates(from, to).filter(d => !this.travelOn(d)), sample = Array.from({length: 90}, (_, k) => dates[Math.floor(k * dates.length / 90)]);
      const mean = appetite => {
        const R = this.rng('calibrate/' + from), memory = {recent: {}};
        return sample.reduce((s, d) => s + this.planDay(R, this.context(d), appetite, memory).reduce((t, g) => t + g.items.reduce((u, x) => u + this.measure(x.key, x.amount, x.unit, d), 0), 0), 0) / sample.length;
      };
      let lo = -1.6, hi = 1.6;
      const low = mean(lo), high = mean(hi);
      if (goal > low && goal < high) for (let k = 0; k < 11; k++) { const m = (lo + hi) / 2; if (mean(m) < goal) lo = m; else hi = m; }
      const appetite = goal <= low ? -1.6 : goal >= high ? 1.6 : (lo + hi) / 2;
      return {from, to, expected: Math.round(expected), goal: Math.round(goal), appetite: Math.round(appetite * 100) / 100, mean: Math.round(mean(appetite)), range: [Math.round(low), Math.round(high)]};
    });
  }
  appetiteOn(date) { const own = list(this.p.appetite).filter(x => x[0] <= date).pop(); return own ? own[1] : (this.appetites.find(x => date <= x.to) || this.appetites[this.appetites.length - 1]).appetite; }
  // The level of the profile: how much this person moves apart from the exercise in the diary (`level`, else what `act` suggests).
  activity() { return this.p.level || {sedentary: 'sedentary', moderate: 'light', active: 'moderate'}[this.p.act]; }

  // Which days are logged: stretches of use with their rate, in streaks as long as this person's.
  loggedDays() {
    const p = this.p, R = this.rng('logged-days'), out = new Set(), forced = new Set([...this.notes.filter(n => n.date).map(n => n.date)]);
    for (const [from, to, rate] of p.spans) {
      let on = true;
      for (const date of this.dates(from, to || TODAY)) {
        const c = this.context(date), special = this.special.get(date);
        let r = clamp((c.travel ? c.travel.rate ?? .5 : rate) + (c.weekend ? p.weekend || 0 : 0) - (c.holidays.some(h => FEDERAL.includes(h) || h === 'new_years_eve') && !special ? .25 : 0) - (c.sick ? .2 : 0), .02, .995);
        if (special?.log) r = 1;
        const leave = 1 / (p.streak || 6), enter = Math.min(.97, r / (1 - r) * leave);
        if (date === from) on = true;
        else on = r > .95 ? R.chance(r) : R.chance(on ? 1 - Math.min(.9, leave * (r < .5 ? 1 : 1)) : enter);
        if (on || forced.has(date) || r === 1) out.add(date);
      }
    }
    for (const d of forced) if (d >= this.first && d <= this.last) out.add(d);
    if (p.full) out.add(TODAY);
    return [...out].filter(d => !list(p.gaps).some(([a, b]) => d >= a && d <= b)).sort();
  }

  mealTimes(c) {
    const kind = c.work ? 'work' : 'off', t = Object.fromEntries(Object.entries(this.times).map(([k, v]) => [k, v[kind]]));
    if (c.ramadan) { const {rise, set} = cal.sun(this.city, c.date); t.b = [rise - 118, rise - 92]; t.d = [set + 3, set + 14]; t.l = [set + 60, set + 90]; }
    const mid = (a, b) => { const m = (a + b) / 2, w = Math.min(35, Math.abs(b - a) / 3); return [Math.round(m - w), Math.round(m + w)]; };
    return {...t, am: mid(t.b[1], t.l[0]), pm: mid(t.l[1], t.d[0]), ev: c.ramadan ? [t.d[1] + 75, t.d[1] + 130] : [t.d[1] + 35, t.d[1] + 110]};
  }

  diary() {
    const p = this.p, R = this.rng('diary'), L = this.rng('logging'), T = this.rng('times'), entries = [], memory = {recent: {}}, slots = {b: .95, l: .92, d: .95, s: .85, ...p.slots};
    const days = new Set(this.loggedDays());
    const dated = new Set(this.notes.filter(n => n.date).map(n => n.date));       // a day worth a note of its own is not logged in advance
    this.days = new Map();
    let seq = 0;
    for (const date of this.dates()) {
      const c = this.context(date), plan = this.planDay(R, c, this.appetiteOn(date), memory);
      if (!days.has(date)) continue;
      const times = this.mealTimes(c), drawn = L.weighted(Object.entries(this.style).map(([k, w]) => [w, k])), style = date === TODAY || (drawn === 'pre' && dated.has(date)) ? 'live' : drawn, day = {date, style, eaten: [], c};
      let groups = plan.map(g => { const [a, b] = times[g.slot]; return {...g, eat: L.int(Math.round(a), Math.round(b))}; }).sort((a, b) => a.eat - b.eat);
      if (date !== TODAY) { const kept = groups.filter(g => L.chance(this.special.get(date)?.log || dated.has(date) ? 1 : slots[g.slot] ?? slots.s)); if (kept.length) groups = kept; else if (groups.length) groups = [L.pick(groups)]; }
      const nightAt = p.nightAt ? span(p.nightAt) : [1255, 1360], first = groups[0]?.eat ?? 480;
      let batch = style === 'night' ? L.int(...nightAt) : style === 'pre' ? Math.max(300, times.b[0] - L.int(5, 35)) : 1440 + L.int(...(p.morningAt ? span(p.morningAt) : [395, 475]));
      if (style === 'night') batch = Math.max(batch, (groups[groups.length - 1]?.eat ?? 0) + 10);
      const whole = L.chance(p.uncategorized || 0), timed = p.clock && date >= (p.clock.from || this.first) && date <= (p.clock.to || TODAY) && T.chance(p.clock.p ?? p.clock);
      // Times are the wall clock of the meal: to the minute when it is logged at the table, to five or fifteen minutes from memory.
      const clockOf = eat => { const step = style === 'live' ? p.clock.round || 1 : T.pick([5, 5, 15]), m = Math.round(eat / step) * step; return m < 1440 ? pad(Math.floor(m / 60), 2) + ':' + pad(m % 60, 2) : null; };
      let afterShabbat = p.shabbat ? (c.dow === 5 ? 1440 : 0) + cal.sun(this.city, addDays(date, c.dow === 5 ? 1 : 0)).set + L.int(50, 95) : 0;   // no phone from Friday's candles to Saturday's stars
      for (const g of groups) {
        let at = style === 'live' ? g.eat + L.int(...(p.delay || [1, 28])) : batch;
        if (p.shabbat && (c.dow === 6 || (c.dow === 5 && g.eat > cal.sun(this.city, date).set - 40))) at = Math.max(at, afterShabbat += L.int(1, 3));
        const meal = whole ? 'uncategorized' : SLOT[g.slot] || 'snacks', time = timed ? clockOf(g.eat) : null;
        for (const x of g.items) {
          const ms = Date.parse(this.stamp(date, at));
          if (ms >= CLOCK_MS - 120000) continue;
          entries.push({seq: seq++, date, meal, key: x.key, amount: x.amount, unit: x.unit, ms, style, eat: g.eat, slot: g.slot, history: [], ...(time ? {time} : {})});
          if (L.chance(.55)) at++;
        }
        if (style !== 'live') batch = at + 1;
      }
      const own = entries.filter(e => e.date === date && !e.gone);
      if (own.length) { day.first = first; this.days.set(date, day); }
    }
    this.entries = entries;
    this.correct();
    entries.sort((a, b) => a.ms - b.ms || a.seq - b.seq);
  }

  // The corrections a person makes: an amount fixed, a meal moved, an item entered twice and deleted.
  correct() {
    const R = this.rng('edits'), rate = this.p.edits ?? .025, extra = [], timeOf = e => (e.time ? {time: e.time} : {});
    for (const e of this.entries) {
      const later = max => Math.min(e.ms + 60000 * R.int(1, max), CLOCK_MS - 60000), x = R.float();
      if (x < rate) {
        const wrong = e.unit === 'g' ? R.pick([e.amount * 10, e.amount + 50, e.amount - 30, e.amount + 20]) : R.pick([e.amount * 2, e.amount + 1, e.amount / 2, e.amount + .5]);
        if (wrong > 0 && wrong !== e.amount) e.history = [{at: later(120), change: 'edited', previous: {date: e.date, meal: e.meal, amount: Number(wrong.toFixed(2)), unit: e.unit, ...timeOf(e)}}];
      } else if (x < rate * 1.25 && e.meal !== 'uncategorized') e.history = [{at: later(60), change: 'edited', previous: {date: e.date, meal: R.pick(MEALS.slice(1).filter(m => m !== e.meal)), amount: e.amount, unit: e.unit, ...timeOf(e)}}];
      else if (x < rate * 1.55) extra.push({...e, seq: e.seq + .5, gone: true, history: [{at: later(20), change: 'deleted', previous: {date: e.date, meal: e.meal, amount: e.amount, unit: e.unit, ...timeOf(e)}}]});
    }
    this.entries.push(...extra);
  }

  // Custom foods and recipes come into being just before their first use; a later version with the first use after its date.
  make(key, ms) {
    const recipe = key.startsWith('r:'), def = (recipe ? this.recipes : this.customs).get(key), date = this.local(ms, this.first).slice(0, 10), v = this.versionOn(def, date);
    if (def.made.length && def.made[def.made.length - 1].v === v) return;
    const at = ms - 60000 * this.made.int(1, recipe ? 6 : 3), row = {v, at};
    if (recipe) for (const i of v.items) if (/^[cr]:/.test(i.key)) this.make(i.key, at - 60000);
    if (!def.id) { const store = recipe ? this.recipeOrder : this.customOrder; store.push(key); def.id = (recipe ? 'rcp-' : 'cf-') + pad(store.length, 4); }
    if (recipe) row.ingredients = v.items.map(i => ({food: this.pin(i.key, at), amount: i.amount.list[0], unit: i.amount.unit || this.portion(i.key, i.portion, date)}));
    def.made.push(row);
  }
  pin(key, ms) {
    if (!/^[cr]:/.test(key)) return {id: FOODS[key][0], version: 1};
    const def = (key.startsWith('r:') ? this.recipes : this.customs).get(key);
    let n = 0;
    def.made.forEach((m, i) => { if (m.at <= ms) n = i + 1; });
    return n ? {id: def.id, version: n} : null;
  }
  foodRecords() {
    this.made = this.rng('made'); this.customOrder = []; this.recipeOrder = [];
    for (const e of this.entries) { if (/^[cr]:/.test(e.key)) this.make(e.key, e.ms); e.food = this.pin(e.key, e.ms); }
    const {registry} = packageData.get(), gone = new Set(list(this.p.archived));
    this.customRecords = this.customOrder.map(key => { const def = this.customs.get(key); return {id: def.id, status: gone.has(key) ? 'archived' : 'active', versions: def.made.map(({v, at}, i) => {
      const nutrients = {};
      for (const n of registry) if (v.per[n.id] !== undefined) nutrients[n.id] = Number((v.per[n.id] * 100 / v.grams).toPrecision(10)) + 0;
      for (const k of Object.keys(v.per)) if (nutrients[k] === undefined) throw new Error(this.id + ': ' + key + ' names an unknown nutrient ' + k);
      return {version: i + 1, name: v.name, category: v.category, nutrients, portions: [{label: v.label, grams: v.grams}, ...v.more], serving: {label: v.label, grams: v.grams}, created_at: this.local(at, this.first)};
    })}; });
    this.recipeRecords = this.recipeOrder.map(key => { const def = this.recipes.get(key); return {id: def.id, status: gone.has(key) ? 'archived' : 'active', versions: def.made.map(({v, at, ingredients}, i) =>
      ({version: i + 1, name: v.name, servings: v.servings, ingredients, created_at: this.local(at, this.first), ...(v.note ? {note: v.note} : {})}))}; });
    this.unused = [...this.customs, ...this.recipes].filter(([, d]) => !d.made.length).map(([k]) => k);
  }

  readings() {
    const p = this.p, R = this.rng('readings'), out = [], read = p.read || {}, dates = this.dates();
    const add = (kind, date, minutes, values, unit, dev, context = null) => {
      const at = this.stamp(date, minutes);
      if (Date.parse(at) < CLOCK_MS - 60000) out.push({kind, taken_at: at, values, unit, context, source: dev ? 'device' : 'manual', device_label: dev || null, rev: !dev && R.chance(.02) ? 2 : 1, date});
    };
    const wake = c => { const [a] = this.mealTimes(c).b; return a - R.int(12, 45); };
    const when = (spec, c) => (spec.at ? R.int(...span(spec.at)) : wake(c));
    const inUse = (spec, date) => date >= (spec.from || this.first) && date <= (spec.to || this.last);
    const chance = (spec, date) => (p.shabbat && cal.dow(date) === 6 ? 0 : spec.p * (this.days.has(date) ? 1 : .35));
    // Weight: the path, the day-to-day scatter of water and salt, and a little more on Mondays.
    const w = p.weigh, force = new Set([this.first, ...list(p.goals).filter(g => g[1] !== 'end').map(g => g[0]), ...this.notes.filter(n => n.date && /\{(lb|kg)\}/.test(n.text)).map(n => n.date)]);
    for (const date of dates) {
      const c = this.context(date);
      if (!force.has(date) && (!inUse(w, date) || c.travel || !R.chance(chance(w, date) * (w.day ? (cal.DAYS[c.dow] === w.day ? 1 : .06) : 1)))) continue;
      const unit = w.unit || (p.lb ? 'lb' : 'kg'), kg = pathAt(this.weights, date) + (c.dow === 1 ? .15 : 0) + R.normal() * (w.sd ?? .35), dev = w.dev && date >= (w.devFrom || this.first) ? w.dev : null;
      add('weight', date, clamp(when(w, c), 240, 1435), {weight: toRound(unit === 'lb' ? kg / KG_PER_LB : kg, w.round || .1)}, unit, dev);
    }
    if (read.blood_pressure) {
      const b = read.blood_pressure;
      for (const date of dates) if (inUse(b, date) && !this.context(date).travel && R.chance(chance(b, date))) for (const eve of b.twice && R.chance(b.twice) ? [false, true] : [R.chance(b.eve ?? .25)]) {
        const sys = Math.round(pathAt(b.v, date, 1) + (eve ? 3 : 0) + R.normal() * (b.sd ?? 5)), dia = Math.min(sys - 24, Math.round(pathAt(b.v, date, 2) + (eve ? 2 : 0) + R.normal() * (b.sd ?? 5) * .65));
        add('blood_pressure', date, eve ? R.int(1215, 1320) : when(b, this.context(date)), {systolic: sys, diastolic: dia, ...(b.pulse ? {pulse: Math.round(pathAt(b.pulse, date) + R.normal() * 4)} : {})}, 'mmHg', b.dev);
      }
    }
    // Glucose: fasting by its path; after a meal the rise follows the carbohydrate of the meal that was logged.
    if (read.glucose) {
      const g = read.glucose, sd = g.sd ?? 8;
      for (const date of dates) {
        if (!inUse(g, date)) continue;
        const base = pathAt(g.v, date), c = this.context(date), dev = g.manual && R.chance(g.manual) ? null : g.dev;
        if (R.chance(chance({p: g.p ?? .5}, date))) add('glucose', date, wake(c), {glucose: Math.round(clamp(g.low && R.chance(g.low) ? R.int(52, 69) : base + R.normal() * sd, 48, 420))}, 'mg/dL', dev, 'fasting');
        for (const [slot, share] of [['b', .3], ['l', .3], ['d', 1]]) {
          const meal = this.entries.filter(e => e.date === date && e.slot === slot && !e.gone);
          if (!meal.length || meal[0].style === 'morning') continue;
          if (g.pre && R.chance(g.pre)) add('glucose', date, meal[0].eat - R.int(4, 15), {glucose: Math.round(clamp(g.low && R.chance(g.low) ? R.int(54, 69) : base * .97 + R.normal() * sd * 1.3, 48, 420))}, 'mg/dL', dev, 'before_meal');
          if (!g.post || !R.chance(g.post * share)) continue;
          const carbs = meal.reduce((s, e) => s + this.measure(e.key, e.amount, e.unit, date, 'carbs'), 0);
          add('glucose', date, meal[0].eat + R.int(108, 135), {glucose: Math.round(clamp(base + (g.k ?? .6) * Math.max(0, carbs - 12) + R.normal() * sd * 1.4, 58, 420))}, 'mg/dL', dev, 'after_meal');
        }
      }
    }
    const round = {steps: 10, sleep: .1, body_fat: .1, waist: .5, hips: .5, ketones: .1, body_temperature: .1, lean_mass: .1, body_water: .1, vo2_max: .1};
    for (const [kind, spec] of Object.entries(read)) {
      if (['blood_pressure', 'glucose'].includes(kind)) continue;
      const custom = p.measures?.[kind] !== undefined, id = custom ? this.measureId(kind) : kind, unit = custom ? p.measures[kind].split('|')[1].trim() : spec.unit || require('../../src/measures.cjs').BUILT_IN.get(kind).units[0].unit;
      const on = spec.on ? new Set(spec.on.map(x => x[0])) : null;
      for (const date of on ? [...on].sort() : dates) {
        if (!on && (!inUse(spec, date) || !R.chance(chance(spec, date)))) continue;
        const c = this.context(date);
        let v = on ? spec.on.find(x => x[0] === date)[1] : pathAt(spec.v, date) + R.normal() * (spec.sd ?? 0) + (kind === 'steps' ? 105 * c.workouts.filter(x => /^1[27]/.test(x.code || '')).reduce((s, x) => s + x.minutes, 0) : 0) + (kind === 'sleep' && !c.work ? .5 : 0);
        if (['mood', 'stress', 'energy_level', 'sleep_quality', 'pain'].includes(kind)) v = clamp(Math.round(v), kind === 'pain' ? 0 : 1, 10);
        if (kind === 'stool_type') v = clamp(Math.round(v), 1, 7);
        v = toRound(Math.max(spec.min ?? 0, v), spec.round || round[kind] || 1);
        const evening = ['steps', 'mood', 'stress', 'energy_level', 'pain'].includes(kind);
        add(id, date, spec.at ? R.int(...span(spec.at)) : kind === 'steps' ? 1425 + R.int(0, 12) : evening ? R.int(1215, 1330) : wake(c), {value: v}, unit, spec.dev);
      }
    }
    for (const [date, text, time] of list(p.labs)) for (const x of text.split(',').map(s => s.trim())) {
      const [kind, value, unit] = x.split(/\s+/), custom = p.measures?.[kind] !== undefined;
      if (kind === 'glucose') add('glucose', date, hm(time || '8:40'), {glucose: Number(value)}, 'mg/dL', null, 'fasting');
      else add(custom ? this.measureId(kind) : kind, date, hm(time || '8:40'), {value: Number(value)}, custom ? p.measures[kind].split('|')[1].trim() : unit || require('../../src/measures.cjs').BUILT_IN.get(kind).units[0].unit, null);
    }
    out.sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at));
    this.reads = out;
  }
  // Periods as a person records them: their own length, with the spread cycles have. `cycle: {length, days, from, to, vary}`.
  cycle() {
    const {length, days, from, to = TODAY, vary = 1.6, tracking = true} = this.p.cycle, R = this.rng('cycle'), periods = [];
    for (let start = from; start <= to; start = addDays(start, clamp(Math.round(length + R.normal() * vary), 21, 40))) {
      const end = addDays(start, clamp(Math.round(days + R.normal() * .7), 2, 8) - 1);
      periods.push({id: 'per-' + pad(periods.length + 1, 4), start, end: end < TODAY ? end : null});
    }
    return {periods, cycle: {tracking, length_days: length, period_days: days}};
  }
  measureId(key) { return 'cm-' + pad(Object.keys(this.p.measures).indexOf(key) + 1, 4); }

  activityRecords() {
    const p = this.p, R = this.rng('activity'), exercise = [], water = [], fasts = [];
    const touched = (day, ms) => { day.touched = Math.max(day.touched || 0, ms); };
    for (const e of this.entries) { const d = this.days.get(e.date); if (d) touched(d, Math.max(e.ms, ...e.history.map(h => h.at))); }
    for (const date of this.dates()) {
      const c = this.context(date), day = this.days.get(date);
      if (!c.workouts.length || !(day ? R.chance(p.logsExercise ?? .92) : R.chance(.12))) continue;
      for (const w of c.workouts) {
        const at = Date.parse(this.stamp(date, day?.style === 'night' ? Math.max(w.at + w.minutes + 5, R.int(1250, 1330)) : w.at + w.minutes + R.int(2, 55)));
        if (at >= CLOCK_MS - 60000) continue;
        exercise.push({date, code: w.code, name: w.name, minutes: w.minutes, kcal: w.kcal, ms: at, rev: R.chance(.04) ? 2 : 1});
        if (day) touched(day, at);
      }
    }
    if (p.water) for (const [date, day] of this.days) {
      const w = p.water;
      if (date < (w.from || this.first) || date > (w.to || TODAY) || !['live', 'pre'].includes(day.style) || day.c.travel || !R.chance(w.p ?? .7)) continue;
      const n = R.int(...(w.n || [3, 7])) + (day.c.hot ? 1 : 0) + (day.c.workout >= 45 ? 1 : 0);
      let at = day.c.ramadan ? this.mealTimes(day.c).d[0] : this.mealTimes(day.c).b[0] - R.int(5, 30);
      for (let i = 0; i < n && at < 1380; i++) {
        const ms = Date.parse(this.stamp(date, at));
        if (ms < CLOCK_MS - 60000) { water.push({date, ml: R.pick(w.sizes || [237, 355, 473]), ms}); touched(day, ms); }
        at += Math.round(R.int(60, 170) * Math.min(1, 7 / n)) * (day.c.ramadan ? .3 : 1);
      }
    }
    // Fasts lie between two foods that were logged as they were eaten.
    const logged = new Map();
    for (const e of this.entries) if (!e.gone && e.style === 'live' && this.measure(e.key, e.amount, e.unit, e.date) > 15) { const d = logged.get(e.date) || logged.set(e.date, {a: Infinity, b: 0}).get(e.date); d.a = Math.min(d.a, e.ms); d.b = Math.max(d.b, e.ms); }
    for (const e of this.entries) if (e.style !== 'live') logged.delete(e.date);
    const goals = Object.fromEntries(require('../../data/fasting.json').presets.map(x => [x.id, x.goal_hours]));
    for (const f of list(p.fasts)) for (const date of this.dates(f.from > this.first ? f.from : this.first, f.to && f.to < this.last ? f.to : this.last)) {
      if (f.days && !f.days.split(',').includes(cal.DAYS[this.context(date).dow])) continue;
      if (f.ramadan) {
        const c = this.context(date), day = logged.get(date);
        if (!c.ramadan || !day || !R.chance(f.p ?? .8)) continue;
        const suhoor = this.entries.filter(e => e.date === date && e.slot === 'b' && !e.gone).map(e => e.ms), iftar = this.entries.filter(e => e.date === date && e.slot === 'd' && !e.gone).map(e => e.ms);
        if (!suhoor.length || !iftar.length) continue;
        const start = Math.max(...suhoor) + 60000 * R.int(1, 6), end = Math.min(...iftar) - 60000 * R.int(1, 3);
        fasts.push({preset: 'custom', goal_hours: Math.floor((end - start) / 3600000), start, end, note: R.chance(.12) ? R.pick(list(f.notes || [''])) : ''});
        continue;
      }
      const a = logged.get(date), b = logged.get(addDays(date, 1)), goal = f.goal || goals[f.preset];
      if (!a || !R.chance(f.p ?? .8) || (a.b - Date.parse(this.stamp(date, 0))) / 3600000 < 14) continue;
      if (date === TODAY) continue;
      const start = a.b + 60000 * R.int(1, 14);
      if (!b) { if (addDays(date, 1) === TODAY && this.active && CLOCK_MS - start < goal * 3600000 && !this.entries.some(e => e.ms > start)) fasts.push({preset: f.preset, goal_hours: goal, start, end: null, note: ''}); continue; }
      const end = b.a - 60000 * R.int(1, 8), hours = (end - start) / 3600000;
      if (hours < goal * .72 || hours > goal * 1.6) continue;
      fasts.push({preset: f.preset, goal_hours: goal, start, end, note: R.chance(.1) ? R.pick(list(f.notes || [''])) : ''});
    }
    const byTime = (a, b) => a.ms - b.ms;
    this.exercise = exercise.sort(byTime); this.water = water.sort(byTime); this.fasts = fasts.sort((a, b) => a.start - b.start);
  }

  // What a day holds, for the notes: computed with the App's own resolver from the final entries.
  dayFacts(seed) {
    const {resolver} = require('../../src/foods.cjs'), res = resolver(seed), facts = new Map();
    for (const [date, day] of this.days) facts.set(date, {date, style: day.style, meals: 0, energy: 0, sodium: 0, carbs: 0, protein: 0, fiber: 0, sugars: 0, saturated: 0, potassium: 0, fat: 0, iron: 0, caffeine: 0, minutes: day.c.workout, glucose: null, kg: null, bp: null, rows: [],
      count(k) { return this.rows.filter(r => r.key === k).length; }, in(meal, k) { return this.rows.some(r => r.meal === meal && r.key === k); }});
    for (const e of this.entries) {
      if (e.gone) continue;
      const f = facts.get(e.date), food = res.resolve(e.food.id, e.food.version);
      for (const k of ['energy', 'sodium', 'carbs', 'protein', 'fiber', 'sugars', 'saturated', 'potassium', 'fat', 'iron', 'caffeine']) f[k] += nutrientIn(food, e.amount, e.unit, k);
      f.rows.push({key: e.key, meal: SLOT[e.slot] || 'snacks', slot: e.slot, ms: e.ms});
    }
    for (const f of facts.values()) f.meals = new Set(f.rows.map(r => r.slot).filter(s => SLOT[s])).size;
    for (const r of this.reads) {
      const f = facts.get(r.date);
      if (!f) continue;
      if (r.kind === 'weight') { f.kg = r.unit === 'lb' ? r.values.weight * KG_PER_LB : r.values.weight; f.shown = r.values.weight; f.shownUnit = r.unit; }
      if (r.kind === 'glucose') f.glucose = Math.max(f.glucose || 0, r.values.glucose);
      if (r.kind === 'blood_pressure') { f.bp = r.values.systolic + '/' + r.values.diastolic; f.sys = r.values.systolic; }
    }
    return facts;
  }
  fill(text, f) {
    let ok = true;
    const out = text.replace(/\{(\w+)\}/g, (_, k) => {
      const n = k.match(/^([a-z]+)(\d*)$/), step = n[2] ? Number(n[2]) : 1, field = {kcal: 'energy', na: 'sodium', carb: 'carbs', pro: 'protein', fib: 'fiber', sugar: 'sugars', sat: 'saturated', iron: 'iron', fat: 'fat', min: 'minutes', glu: 'glucose', caff: 'caffeine', k: 'potassium'}[n[1]];
      if (field) { if (f[field] === null || f[field] === undefined) ok = false; return String(Math.round(f[field] / step) * step); }
      if (k === 'bp') { if (!f.bp) ok = false; return f.bp; }
      if (k === 'lb' || k === 'kg') { if (f.shownUnit !== k) { ok = false; return ''; } return String(f.shown); }
      throw new Error(this.id + ': unknown {' + k + '} in a note');
    });
    return ok ? out : null;
  }
  dayRecords(seed) {
    const p = this.p, R = this.rng('days'), facts = this.dayFacts(seed), notes = new Map(), used = new Set();
    this.facts = facts; this.unusedNotes = [];
    for (const n of this.notes.filter(x => x.date)) { const f = facts.get(n.date), text = f && this.fill(n.text, f); if (!text) { this.unusedNotes.push(n.date + ' ' + n.text); continue; } notes.set(n.date, text); used.add(text); }
    for (const n of this.notes.filter(x => !x.date)) {
      const fits = [...facts.values()].filter(f => f.date !== TODAY && !notes.has(f.date) && n.when(this.context(f.date), f));
      let left = n.times;
      while (left > 0 && fits.length) {
        const f = fits.splice(R.int(0, fits.length - 1), 1)[0], text = this.fill(n.text, f);
        if (!text || used.has(text)) continue;
        notes.set(f.date, text); used.add(text); left--;
      }
      if (left === n.times) this.unusedNotes.push(n.line);
    }
    const out = [];
    for (const [date, day] of this.days) {
      const note = notes.get(date), changes = [];
      const last = day.touched || Date.parse(this.stamp(date, 1200));
      if (note) changes.push(Math.min(Math.max(last, ['live', 'pre'].includes(day.style) ? Date.parse(this.stamp(date, R.int(1130, 1330))) : 0) + 60000 * R.int(0, 9), CLOCK_MS - 60000));
      const rate = typeof p.complete === 'function' ? p.complete(date) : p.complete ?? .15;
      let status = 'open';
      if (date !== TODAY && R.chance(rate)) { const at = Math.max(last, changes[0] || 0) + 60000 * R.int(1, 25); if (at < CLOCK_MS - 60000) { changes.push(at); status = 'completed'; } }
      if (status === 'completed' && R.chance(.03)) { const at = changes[changes.length - 1] + 60000 * R.int(300, 900); if (at < CLOCK_MS - 60000) { changes.push(at); status = 'reopened'; } }
      if (changes.length) out.push({id: seed.account_id + ':' + date, date, status, note: note || '', rev: changes.length, updated_at: this.local(changes[changes.length - 1], date)});
    }
    return out;
  }

  // ---- targets, goals, plans and shares: the App's own handlers, in time order ----
  decisions(seed, binding) {
    const p = this.p, R = this.rng('decisions'), H = {...require('../../src/targets.cjs'), goals: require('../../src/goals.cjs'), macros: require('../../src/macros.cjs'), sharing: require('../../src/sharing.cjs')}, steps = [];
    const at = (date, lo, hi) => Date.parse(cal.stamp(this.tz, date, R.int(lo, hi)));
    const before = date => (date > TODAY ? at(addDays(TODAY, -1), 1170, 1290) : date === this.first ? at(date, 385, 440) : R.chance(.6) ? at(addDays(date, -1), 1170, 1310) : at(date, 385, 460));
    const ctxAt = ms => ({app_id: 'morselog', role: 'agent', virtual_now: cal.inZone(this.tz, ms), binding});
    for (const [date, reason, text, pro] of list(p.targets)) {
      const args = {effective_from: date, reason}, nutrients = {};
      for (const part of text.split(';').map(s => s.trim())) {
        const m = part.match(/^(\w+)\s+(.+)$/);
        if (m[1] === 'kcal') args.energy = {kcal: Number(m[2])};
        else if (m[1] === 'macro') { const [, a, b, c, g] = m[2].match(/^(\d+)\/(\d+)\/(\d+)(g?)$/); args.macros = {mode: g ? 'grams' : 'percent', protein: Number(a), carbs: Number(b), fat: Number(c)}; } else {
          const row = nutrients[m[1]] = {};
          for (const side of m[2].split(/\s+/)) row[side[0] === '>' ? 'minimum' : 'maximum'] = Number(side.slice(1));
        }
      }
      if (Object.keys(nutrients).length) args.nutrients = nutrients;
      // A limit below the default minimum (or above the default maximum) takes the other side away, as a person has to in the App.
      const fit = () => { for (const [id, row] of Object.entries(nutrients)) { const now = H.forDate(seed, date).rows.find(x => x.nutrient === id); if (row.minimum === undefined && now.minimum > row.maximum) row.minimum = null; if (row.maximum === undefined && now.maximum !== null && now.maximum < row.minimum) row.maximum = null; } };
      if (pro === 'pro') steps.push([at(date, 600, 990), ctx => {
        fit();
        for (const row of Object.values(nutrients)) Object.assign(row, {set_by: 'professional', override: false});
        seed.target_versions.push({id: 'tv-' + pad(++seed.counters.target_version, 4), effective_from: date, created_at: ctx.virtual_now, set_by: 'professional', reason, override: false,
          energy: args.energy || null, macros: args.macros || null, nutrients});
      }]);
      else steps.push([before(date), ctx => { fit(); H.set(ctx, seed, {...args, reason: pro ? reason + ' ' + pro : reason}); }]);
    }
    for (const [date, text] of list(p.goals)) {
      if (text.startsWith('end')) { steps.push([at(date, 420, 1260), ctx => H.goals.end(ctx, seed, text === 'end maintenance' ? {energy: 'maintenance'} : {})]); continue; }
      const [, goal, unit, rate = 0] = text.match(/^(\S+) (lb|kg)(?: (\S+)\/wk)?$/);
      steps.push([at(date, 640, 700) < CLOCK_MS ? at(date, 500, 560) : CLOCK_MS - 7200000, ctx => H.goals.set(ctx, seed, {effective_from: date, goal_weight: Number(goal), unit, rate_per_week: Number(rate)})]);
    }
    const plans = p.macros;
    if (plans) {
      const ids = new Map(), first = Object.keys(plans.templates), made = before(plans.from || plans.schedule?.[0]?.[0] || this.first);
      first.forEach((key, i) => steps.push([made + i * 120000, ctx => {
        const [name, kcal, split] = plans.templates[key].split('|').map(s => s.trim()), m = split && split.match(/^(\d+)\/(\d+)\/(\d+)$/);
        ids.set(key, H.macros.saveTemplate(ctx, seed, {name, kcal: kcal && kcal !== '-' ? Number(kcal) : null, macros: m ? {mode: 'percent', protein: Number(m[1]), carbs: Number(m[2]), fat: Number(m[3])} : null}).template.id);
      }]));
      const mark = v => (v === null ? null : ids.get(v) || (() => { throw new Error(this.id + ': no macro template ' + v); })());
      (plans.schedule || []).forEach(([date, days], i) => steps.push([i ? before(date) : made + 600000, ctx => H.macros.setSchedule(ctx, seed, {effective_from: date, days: Object.fromEntries(Object.entries(days).map(([d, k]) => [d, mark(k)]))})]));
      for (const [date, key] of plans.days || []) steps.push([Math.max(made + 900000, before(date)), ctx => H.macros.setDay(ctx, seed, {date, template_id: mark(key)})]);
    }
    let grants = 0, proposals = 0;
    const open = new Map(), waiting = [];
    for (const line of list(p.share)) {
      const [head, note] = line.split('|').map(s => s.trim()), [date, who, verb, ...rest] = head.split(/\s+/), text = rest.join(' '), person = this.team.get(who), event = (operation, payload) => ({event_id: 'evt-' + this.slug + '-' + date + '-' + verb, operation: 'morselog.' + operation, payload});
      const scopes = t => { const [, list_] = t.match(/^(\S+)/), out = {scopes: []}; for (const s of list_.split(',')) { if (s.startsWith('bio:')) { out.scopes.push('biometrics'); out.biometric_kinds = s.slice(4) === 'all' ? null : s.slice(4).split('+').map(k => (p.measures?.[k] ? this.measureId(k) : k)); } else out.scopes.push(s); } return out; };
      if (verb === 'invite') {
        const id = 'share-' + pad(++grants, 4), until = text.match(/until (\S+)/)[1], from = text.match(/from (\S+)/)?.[1] || date;
        open.set(who, id);
        steps.push([at(date, 1080, 1290), ctx => H.sharing.writes['shares.invite'](ctx, seed, {person_id: person.id, role: person.role, ...scopes(text), from, expires_on: until})]);
      } else if (verb === 'accept' || verb === 'decline') {
        const id = open.get(who);
        if (id) steps.push([at(date, 500, 1020), ctx => H.sharing.events['share.' + verb + (verb === 'accept' ? 'ed' : 'd')](ctx, seed, event('share.' + verb, {grant_id: id}))]);
      } else if (verb === 'scope') { const id = open.get(who); steps.push([at(date, 1080, 1290), ctx => H.sharing.writes['shares.update_scope'](ctx, seed, {grant_id: id, ...scopes(text), ...(text.match(/until (\S+)/) ? {expires_on: text.match(/until (\S+)/)[1]} : {})})]);
      } else if (verb === 'revoke') { const id = open.get(who); steps.push([at(date, 1080, 1290), ctx => H.sharing.writes['shares.revoke'](ctx, seed, {grant_id: id})]);
      } else if (verb === 'propose') {
        const id = 'prop-' + pad(++proposals, 4), grant = open.get(who), [, nutrient, sides, from] = text.match(/^(\w+)\s+(.+?)\s+from (\S+)$/), unit = require('../../src/nutrients.cjs').info(nutrient).unit, limit = {minimum: null, maximum: null};
        for (const s of sides.split(/\s+/)) limit[s[0] === '>' ? 'minimum' : 'maximum'] = {value: Number(s.slice(1)), unit};
        waiting.push(id);
        steps.push([at(date, 540, 1020), ctx => H.sharing.events['proposal.received'](ctx, seed, event('proposal.received', {proposal_id: id, grant_id: grant, nutrient, ...limit, effective_from: from, note: note || ''}))]);
      } else if (verb === 'yes' || verb === 'no') {
        const id = waiting.shift();
        steps.push([at(date, 1080, 1300), ctx => H.sharing.writes[verb === 'yes' ? 'proposals.accept' : 'proposals.decline'](ctx, seed, {proposal_id: id, ...(note ? {note} : {})})]);
      } else throw new Error(this.id + ': unknown share step ' + line);
    }
    steps.sort((a, b) => a[0] - b[0]);
    for (const [ms, run] of steps) {
      if (ms > CLOCK_MS) throw new Error(this.id + ': a decision after the clock');
      try { run(ctxAt(ms)); } catch (e) { throw new Error(this.id + ' at ' + cal.inZone(this.tz, ms) + ': ' + (e.code || '') + ' ' + e.message); }
    }
  }

  shortcuts(seed) {
    const p = this.p, R = this.rng('shortcuts'), live = this.entries.filter(e => !e.gone), iso = ms => this.local(ms, this.first);
    const item = (x, ms) => ({food: this.pin(x.key, ms), amount: x.amount.list[0], unit: x.amount.unit || this.portion(x.key, x.portion, iso(ms).slice(0, 10))});
    const firstUse = keys => Math.max(...keys.map(k => (live.find(e => e.key === k) || (/^[cr]:/.test(k) ? null : live[0]) || (() => { throw new Error(this.id + ': ' + k + ' is never logged'); })()).ms));
    list(p.meals).forEach(text => {
      const [name, body] = text.split('=').map(s => s.trim()), items = lang.parseItems(body).map(x => x.any[0]), from = firstUse(items.map(i => i.key)), later = live.filter(e => e.ms >= from), e = later[Math.floor(later.length * R.float() * .35)], ms = Math.min(e.ms + 120000, CLOCK_MS - 60000);
      const again = R.chance(.35) && later.length > 40 ? later[R.int(Math.floor(later.length / 2), later.length - 1)].ms + 60000 : null, at = again && again > ms ? again : ms;
      seed.saved_meals.push({ms, row: {name, status: 'active', items: items.map(i => item(i, at)), created_at: iso(ms), updated_at: iso(at), rev: again && again > ms ? 2 : 1}});
    });
    seed.saved_meals = seed.saved_meals.sort((a, b) => a.ms - b.ms).map(({row}, i) => ({id: 'meal-' + pad(i + 1, 4), ...row}));
    seed.repeat_items = list(p.repeats).map(text => {
      const [what, meal, days, when] = text.split('|').map(s => s.trim()), x = lang.parseItems(what)[0].any[0], [from, to] = when.split(/\s+/);
      const ms = Math.max(Date.parse(cal.stamp(this.tz, addDays(from, -1), R.int(1150, 1300))), /^[cr]:/.test(x.key) ? firstUse([x.key]) + 60000 : 0, Date.parse(cal.stamp(this.tz, this.first, 470)));
      return {ms, row: {...item(x, ms), meal, weekdays: days === 'daily' ? WEEKDAYS : days === 'wd' ? WEEKDAYS.slice(0, 5) : days.split(','), from, to: to || null, status: to && to < TODAY ? 'stopped' : 'active', created_at: iso(ms), rev: to && to < TODAY ? 2 : 1}};
    }).sort((a, b) => a.ms - b.ms).map(({row}, i) => ({id: 'rep-' + pad(i + 1, 4), ...row}));
    const count = new Map();
    for (const e of live) (count.get(e.key) || count.set(e.key, []).get(e.key)).push(e.ms);
    const archived = new Set(list(p.archived));
    seed.favorites = [...count].filter(([k, l]) => l.length >= 5 && !archived.has(k)).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).slice(0, p.favorites ?? 5)
      .map(([key, l]) => ({key, ms: l[R.int(2, Math.min(l.length - 1, 14))] + 60000})).sort((a, b) => a.ms - b.ms).filter((x, i, all) => all.findIndex(y => FOODS[y.key]?.[0] === FOODS[x.key]?.[0] && (FOODS[x.key] || y.key === x.key)) === i)
      .map(({key, ms}, i) => ({id: 'fav-' + pad(i + 1, 4), food_id: this.pin(key, ms).id, added_at: iso(ms)}));
  }

  build() {
    const p = this.p;
    this.notes = list(p.notes).map(x => lang.parseNote(x, this.phases));
    this.team = new Map(Object.entries(p.team || {}).map(([k, text]) => { const [role, name] = text.split('|').map(s => s.trim()); return [k, {role, name, id: 'person-' + slug(name)}]; }));
    const people = [{person_id: 'person-' + this.slug, name: p.name}, ...[...this.team.values()].map(x => ({person_id: x.id, name: x.name})), ...list(p.people).map(name => ({person_id: 'person-' + slug(name), name}))];
    const binding = {people, accounts: [{app_id: 'morselog', account_id: 'acct-' + this.slug, owner_person_id: 'person-' + this.slug}], objects: {}};
    this.calibrate(); this.diary(); this.foodRecords(); this.readings(); this.activityRecords();
    const iso = (ms, date) => this.local(ms, date);
    const counters = Object.fromEntries(['entry', 'custom_food', 'recipe', 'target_version', 'biometric', 'catalog_correction', 'exercise', 'water', 'fast', 'weight_goal', 'custom_measure', 'macro_template', 'schedule', 'day_target', 'saved_meal', 'repeat_item', 'favorite', 'grant', 'proposal', 'notice'].map(k => [k, 0]));
    const seed = {
      account_id: 'acct-' + this.slug, owner_person_id: 'person-' + this.slug,
      profile: {person_id: 'person-' + this.slug, display_name: p.name, sex: p.sex === 'm' ? 'male' : 'female', birth_date: p.born, height_cm: p.cm, activity: this.activity(), life_stage: list(p.life).map(({kind, from, to}) => ({kind, from, to: to || null})),
        time_zone: this.tz, units: {mass: 'g', glucose: 'mg/dL', ...p.units}},
      days: [], entries: this.entries.map((e, i) => ({id: 'ent-' + pad(i + 1, 6), date: e.date, meal: e.meal, food: e.food, amount: e.amount, unit: e.unit, ...(e.time ? {time: e.time} : {}), logged_at: iso(e.ms, e.date),
        ...(e.history.length ? {history: e.history.map((h, j) => ({rev: j + 2, at: iso(h.at, e.date), change: h.change, previous: h.previous}))} : {})})),
      custom_foods: this.customRecords, recipes: this.recipeRecords, target_versions: [], biometrics: this.reads.map(({date: _date, ...b}, i) => ({id: 'bio-' + pad(i + 1, 6), ...b})), catalog_corrections: [], ...emptyRecords(), counters
    };
    seed.custom_measures = Object.values(p.measures || {}).map((text, i) => { const [name, unit, category, lo, hi] = text.split('|').map(s => s.trim()); return {id: 'cm-' + pad(i + 1, 4), name, unit, category, minimum: lo ? Number(lo) : null, maximum: hi ? Number(hi) : null, status: 'active'}; });
    const {water, energy, diary, ...rest} = p.set || {};
    Object.assign(seed.settings, structuredClone(rest)); Object.assign(seed.settings.water, water); Object.assign(seed.settings.energy, energy); Object.assign(seed.settings.diary, diary);
    if (p.lb && !water) seed.settings.water.unit = 'fl oz';
    seed.exercise = this.exercise.map(({ms, ...x}, i) => { const {date, code, name, minutes, kcal, rev} = x; return {id: 'ex-' + pad(i + 1, 6), date, code, name, minutes, kcal, logged_at: iso(ms, date), rev}; });
    seed.water = this.water.map(({ms, date, ml}, i) => ({id: 'wat-' + pad(i + 1, 6), date, ml, at: iso(ms, date)}));
    seed.fasts = this.fasts.map((f, i) => ({id: 'fast-' + pad(i + 1, 4), preset: f.preset, goal_hours: f.goal_hours, start_at: iso(f.start, this.first), end_at: f.end ? iso(f.end, this.first) : null, note: f.note, rev: f.end ? 2 : 1}));
    this.shortcuts(seed);
    this.decisions(seed, binding);
    if (p.checkin) { const g = seed.weight_goals[seed.weight_goals.length - 1]; if (p.checkin < g.effective_from) throw new Error(this.id + ': a check-in before the goal'); g.checked_on = p.checkin; }
    seed.days = this.dayRecords(seed);
    const kinds = {entry: 'entries', custom_food: 'custom_foods', recipe: 'recipes', biometric: 'biometrics', exercise: 'exercise', water: 'water', fast: 'fasts', custom_measure: 'custom_measures', saved_meal: 'saved_meals', repeat_item: 'repeat_items', favorite: 'favorites'};
    for (const [k, l] of Object.entries(kinds)) counters[k] = seed[l].length;
    if (p.cycle) { Object.assign(seed, this.cycle()); counters.period = seed.periods.length; }
    delete seed.counters; seed.counters = counters;
    return {id: this.id, seed, binding, person: this};
  }
}

const buildPerson = p => new Person(p).build();
module.exports = {buildPerson, Person, slug, pathAt, CLOCK, CLOCK_MS, TODAY, LISTS};
