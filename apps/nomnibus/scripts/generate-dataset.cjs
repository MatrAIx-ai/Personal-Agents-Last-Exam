'use strict';
// The evaluation dataset (proposal §4 "Synthetic data and assets"; DESIGN §1, §10, §11). Fixed seed: every draw is keyed by a date or
// record key, so the same inputs give the same bytes.
//   node scripts/generate-dataset.cjs [--check]
// It simulates every business day 2025-01-01..2026-12-31 as a timeline: a base seed (catalog, company, Iris) and every event in at
// order (publications, her own actions as employee.acted, deliveries, menu changes, cancellations, policy versions, declines and
// report decisions), each applied at once through the App's own applyEvent, so handlers and engines produce every record. The decisive
// weeks of scripts/decisive.cjs (Nov 9 - Dec 2, 2026) are embedded verbatim as one insert step: no event produces them.
// Writes data/default-seed.json (the cut at 2026-12-02T09:00:00-06:00), examples/schedule.json (the events after it) and
// data/slices/<date>.json with <date>.schedule.json at four clocks; --check rebuilds in memory and compares with the files.
const fs = require('node:fs'), path = require('node:path');
const c = require('../src/common.cjs');
const cal = require('../src/calendar.cjs');
const derive = require('../src/derive.cjs');
const budget = require('../src/budget.cjs');
const autopilot = require('../src/autopilot.cjs');
const settle = require('../src/settle.cjs');
const {isStub} = require('../src/areas.cjs');
const {handlerFor} = require('../src/events.cjs');
const decisive = require('./decisive.cjs');
const S = require('./slice-seed.cjs');
const {root, readJson, sha256} = require('./lib.cjs');

const SEED_KEY = 'nomnibus-dataset-v1';
const CLOCK = decisive.CLOCK;
const WINDOW = ['2025-01-01', '2026-12-31'];
const FIRST_WEEK = '2024-12-30', LAST_WEEK = '2026-12-28';
const HARBOR = 'off-harbor', MILLWORKS = 'off-millworks';
const at = (date, hhmm) => c.isoLocal(c.toInstant(date, hhmm));
const atMin = (date, minutes) => at(date, String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0'));
const minutesOf = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
const SLICE_DATES = ['2025-03-10', '2025-11-03', '2026-03-09', '2026-09-14'];
const SLICE_CLOCKS = SLICE_DATES.map(d => at(d, '09:00'));
// The decisive block: Harbor weeks Nov 9 - Dec 7 and Millworks weeks Nov 30 and Dec 7 come from scripts/decisive.cjs; its first record is
// the Nov 9 week's publication, where the insert step sits.
const DECISIVE_FROM = '2026-11-09', DECISIVE_AT = '2026-11-03T12:00:00-06:00';
const DECISIVE_WEEKS = {[HARBOR]:['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'], [MILLWORKS]:['2026-11-30', '2026-12-07']};
const DECISIVE_RESTAURANTS = new Set(decisive.catalog().restaurants.map(r => r.restaurant_id));
const PROPOSAL = id => c.copy(require('./contracts.cjs').EVENT_EXAMPLES.find(e => e.event_id === id));
// Generated history before the decisive block ends at these IDs, so the block's own IDs continue them (DESIGN §1.9, §11).
const HISTORY_RATINGS = 184, HISTORY_REPORTS = 11;

// ---- seeded randomness --------------------------------------------------------------------------------------------
function rng(key) {
  let a = parseInt(sha256(SEED_KEY + '|' + key).slice(0, 8), 16);
  const next = () => {a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
  return {next, int:(lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick:list => list[Math.floor(next() * list.length)], chance:p => next() < p,
    shuffle(list) {const x = [...list]; for (let i = x.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]];} return x;}};
}
const datesBetween = (a, b) => {const out = []; for (let d = a; d <= b; d = c.addDays(d, 1)) out.push(d); return out;};

// ---- catalog --------------------------------------------------------------------------------------------------------
// data/catalog.json and data/ingredients.json merged with scripts/decisive.cjs: the four proposal restaurants, their 20 decisive dishes
// and 8 components come from decisive.cjs (DESIGN §11); their drafted extra dishes stay. The decisive picks still hold with the extras
// (decisive.build() run on the merged menus).
function catalog() {
  const cat = readJson(path.join(root, 'data/catalog.json')), table = readJson(path.join(root, 'data/ingredients.json')).ingredients, dec = decisive.catalog();
  const byId = new Map(table.map(i => [i.ingredient_id, i])), sorted = x => JSON.stringify([...x].sort()), conflicts = [];
  const ingredients = table.map(i => c.copy(i));
  for (const i of dec.ingredients) {
    const t = byId.get(i.ingredient_id);
    if (!t) ingredients.push(c.copy(i));
    else if (sorted(t.contains) !== sorted(i.contains) || sorted(t.may_contain) !== sorted(i.may_contain) || sorted(t.flags) !== sorted(i.flags)) conflicts.push(i.ingredient_id);
  }
  if (conflicts.length) throw new Error('scripts/decisive.cjs and data/ingredients.json disagree on ' + conflicts.join(', ') + '; the decisive allergens would change.');
  const merge = (list, mine, key) => [...list.map(x => c.copy(mine.find(y => y[key] === x[key]) || x)), ...mine.filter(y => !list.some(x => x[key] === y[key])).map(c.copy)];
  const restaurants = merge(cat.restaurants, dec.restaurants, 'restaurant_id'), order = new Map(restaurants.map((r, i) => [r.restaurant_id, i]));
  const num = id => +id.slice(id.lastIndexOf('-') + 1);
  const dishes = merge(cat.dishes, dec.dishes, 'dish_id').sort((a, b) => order.get(a.restaurant_id) - order.get(b.restaurant_id) || num(a.dish_id) - num(b.dish_id));
  return {ingredients, components:merge(cat.components, dec.components, 'component_id'), restaurants, dishes};
}

// ---- base seed ------------------------------------------------------------------------------------------------------
const KEYS = ['account_id', 'owner_person_id', 'autopilot_seed', 'company', 'offices', 'teams', 'ingredients', 'components', 'restaurants', 'dishes', 'policies',
  'schedules', 'cancellations', 'employee', 'profile', 'cards', 'default_card_id', 'days', 'orders', 'charges', 'payments', 'reports', 'ratings', 'notices'];
const EMPTY_PROFILE = {allergens:[], diets:[], likes:{tags:[], cuisines:[]}, dislikes:{ingredients:[], tags:[]}, autopilot_off_weekdays:[], overage_tolerance_cents:0, history:[]};
// Prices: a drafted dish's catalog price is its 2026-10 price (the BLS anchor month); its base revision (2024-12-30) is deflated to the
// 2025-01 index and two menu changes per restaurant bring it to the anchor (ANCHOR_MONTH). The decisive dishes keep their prices.
function base(cat, index = blsIndex()) {
  const p = decisive.people(), co = decisive.company();
  cat = c.copy(cat);
  for (const d of cat.dishes) if (!DECISIVE_RESTAURANTS.has(d.restaurant_id)) d.revisions[0].price_cents = priceAt(d.revisions[0].price_cents, '2025-01', index);
  const data = {...p, ...co, ...cat, policies:[co.policies[0]], profile:c.copy(EMPTY_PROFILE), default_card_id:'card-0001',
    schedules:[], cancellations:[], days:[], orders:[], charges:[], payments:[], reports:[], ratings:[], notices:[]};
  return Object.fromEntries(KEYS.map(k => [k, c.copy(data[k])]));
}
// pol-0002 and pol-0003 arrive as company.policy_changed at their announcement, so earlier slices do not hold them.
function policyEvent(id) {
  const p = decisive.company().policies.find(x => x.policy_id === id), {announced_at, event_id, ...payload} = p;
  return {event_id:'evt-pol-' + id.slice(4), at:announced_at, operation:c.PREFIX + 'company.policy_changed', payload};
}

// ---- the world: the timeline and the state it gives --------------------------------------------------------------------
const OPS_USED = ['schedule.published', 'restaurant.cancelled', 'menu.changed', 'order.status', 'company.policy_changed', 'payment.declined', 'report.decided'];
const ACTIONS_USED = ['pick', 'confirm', 'skip', 'set_office', 'update', 'report', 'set', 'set_default', 'pay_due'];
function stubs() {
  const out = [];
  for (const op of OPS_USED) if (isStub(handlerFor({operation:c.PREFIX + op, payload:{}}))) out.push(op);
  for (const a of ACTIONS_USED) if (isStub(handlerFor({operation:c.PREFIX + 'employee.acted', payload:{action:a}}))) out.push('employee.acted ' + a);
  return out;
}
class World {
  constructor(seed) {this.data = c.copy(seed); this.steps = []; this.refused = []; this.last = -Infinity;}
  order(iso) {
    const t = Date.parse(iso);
    if (t < this.last) throw new Error('Timeline out of order at ' + iso);
    this.last = t;
  }
  // Applies an event to a copy (Core semantics: a refusal changes nothing); returns whether it committed.
  apply(event) {
    this.order(event.at);
    try {this.data = S.applyStep(c.copy(this.data), event);}
    catch (e) {
      if (!e.code || e.code === 'not_implemented' || e.code === 'invalid_event') throw new Error('Event ' + event.event_id + ' (' + event.operation + ') at ' + event.at + ': ' + (e.code || '') + ' ' + e.message);
      this.refused.push({event_id:event.event_id, code:e.code});
      return false;
    }
    this.steps.push(event);
    return true;
  }
  insert(step) {
    this.order(step.at);
    this.data = S.applyStep(c.copy(this.data), step);
    this.steps.push(step);
  }
  day(date) {return this.data.days.find(d => d.date === date) || null;}
}
// Events run from an agenda in time order; an action may plan later ones.
class Agenda {
  constructor() {this.items = []; this.seq = 0; this.now = -Infinity;}
  add(iso, fn) {
    if (!iso) return;
    const t = Date.parse(iso);
    if (t < this.now) throw new Error('Agenda item at ' + iso + ' is in the past.');
    const item = {t, iso, seq:this.seq++, fn};
    let lo = 0, hi = this.items.length;
    while (lo < hi) {const mid = (lo + hi) >> 1; const x = this.items[mid]; if (x.t < t || (x.t === t && x.seq < item.seq)) lo = mid + 1; else hi = mid;}
    this.items.splice(lo, 0, item);
  }
  run() {while (this.items.length) {const item = this.items.shift(); this.now = item.t; item.fn(item.iso);}}
}
const ev = (event_id, iso, op, payload) => ({event_id, at:iso, operation:c.PREFIX + op, payload});
const ids = new Map();
const uniq = id => {const n = (ids.get(id) || 0) + 1; ids.set(id, n); return n === 1 ? id : id + '-' + n;};
const emp = (key, iso, action, args) => ev(uniq('evt-emp-' + key), iso, 'employee.acted', {action, args});

// ---- the plan: fixed choices drawn once -------------------------------------------------------------------------------
function plan() {
  const r = rng('plan');
  const vacation = new Set([
    ...datesBetween('2025-03-17', '2025-03-21'), ...datesBetween('2025-06-30', '2025-07-03'), ...datesBetween('2025-08-18', '2025-08-29'),
    ...datesBetween('2025-12-29', '2026-01-02'), ...datesBetween('2026-03-30', '2026-04-03'), ...datesBetween('2026-06-22', '2026-06-26'),
    ...datesBetween('2026-08-24', '2026-08-28'), ...datesBetween('2026-10-12', '2026-10-16')].filter(c.isWeekday));
  const candidates = datesBetween('2025-01-13', '2026-10-30').filter(d => c.isWeekday(d) && !vacation.has(d));
  const spread = (n, key, pred = () => true) => {
    const list = candidates.filter(pred), step = list.length / n, rr = rng(key);
    return Array.from({length:n}, (_, i) => list[Math.min(list.length - 1, Math.floor(i * step + rr.next() * step))]);
  };
  const moves = new Set(spread(11, 'moves', d => c.weekdayIndex(d) >= 2 && c.weekdayIndex(d) <= 4));
  const delays = new Set(spread(28, 'delays', d => !moves.has(d)));
  const reports = spread(HISTORY_REPORTS, 'reports', d => !delays.has(d) && !moves.has(d) && c.weekdayIndex(d) <= 4).map((date, i) => ({date, ...REPORT_PLAN[i]}));
  return {r, vacation, moves, delays, reports};
}
// Kinds, requests and decisions of her 11 reports in date order; every decision kind occurs. Credits come early (2025), so later
// personal charges spend them before the decisive weeks, which assume a zero balance.
const REPORT_PLAN = [
  {kind:'missing', request:'refund', decision:'refunded'}, {kind:'wrong_item', request:'remake', decision:'remade'},
  {kind:'missing', request:'credit', decision:'credited'}, {kind:'wrong_item', request:'credit', decision:'credited'},
  {kind:'wrong_item', request:'refund', decision:'declined'}, {kind:'missing', request:'refund', decision:'refunded'},
  {kind:'missing', request:'remake', decision:'remade'}, {kind:'wrong_item', request:'refund', decision:'refunded'},
  {kind:'missing', request:'credit', decision:'declined'}, {kind:'wrong_item', request:'refund', decision:'refunded'},
  {kind:'missing', request:'refund', decision:'refunded'}
];
// Her note names the line she reports (its course), so a missing drink is never a reported main.
const REPORT_NOTES = {
  missing:{main:['My bowl was not in the bag.', 'The main dish was missing.', 'Bag was left at the wrong floor; my plate never reached me.'],
    side:['The side was not in the bag.', 'Side missing from the order.'], drink:['Drink missing from the order.', 'Missing the drink.'], dessert:['The dessert was not in the bag.']},
  wrong_item:{main:['Got a different bowl.', 'Received the wrong plate.', 'Got someone else\'s order.', 'Wrong dish, not what I picked.'],
    side:['Wrong side in the bag.'], drink:['Got the wrong drink.'], dessert:['Wrong dessert in the bag.']}
};
const DECISION_NOTES = {refunded:'Refunded the missing or wrong line.', credited:'Credit added for your next lunch.', remade:'The restaurant sent a replacement.',
  declined:'The courier photo shows the line delivered.'};
// Eleven cancellations before the clock (evt-7102 after it is the twelfth): five after the cutoff, four before it at her office (one
// dish-level), two at Millworks.
const CANCELLATIONS = [
  {date:'2025-02-19', mode:'before', reason:'kitchen_closed'}, {date:'2025-04-09', mode:'after', locked:'replace', reason:'staff_shortage'},
  {date:'2025-05-14', mode:'millworks', reason:'equipment_failure'}, {date:'2025-06-25', mode:'dish', reason:'ingredient_shortage'},
  {date:'2025-08-07', mode:'after', locked:'cancel', reason:'kitchen_closed'}, {date:'2025-10-22', mode:'before', reason:'staff_shortage'},
  {date:'2025-12-10', mode:'after', locked:'replace', reason:'weather'}, {date:'2026-02-05', mode:'before', reason:'equipment_failure'},
  {date:'2026-04-15', mode:'after', locked:'cancel', reason:'kitchen_closed'}, {date:'2026-06-10', mode:'millworks', reason:'staff_shortage'},
  {date:'2026-08-12', mode:'after', locked:'replace', reason:'equipment_failure'}
];
// Her profile changes (5-8); the last state is DESIGN §1.3's, which the decisive picks assume.
const PROFILE_CHANGES = [
  ['2025-01-02T08:40:00-06:00', {allergens:[{code:'tree_nuts', mode:'strict'}], dislikes:{ingredients:['ing-cilantro'], tags:[]}, autopilot_off_weekdays:['fri']}],
  ['2025-02-11T19:30:00-06:00', {likes:{tags:['spicy'], cuisines:[]}}],
  ['2025-04-22T12:50:00-05:00', {likes:{tags:['spicy', 'high_protein'], cuisines:[]}}],
  ['2025-07-08T09:15:00-05:00', {overage_tolerance_cents:150}],
  ['2025-10-14T20:05:00-05:00', {likes:{tags:['spicy', 'high_protein'], cuisines:['Vietnamese']}}],
  ['2026-01-06T08:55:00-06:00', {overage_tolerance_cents:0}],
  ['2026-02-17T18:40:00-06:00', {likes:{tags:['spicy', 'high_protein'], cuisines:[]}}]
];
const DECLINES = ['2025-09-15', '2026-05-11'];
const SET_DEFAULT = '2026-08-20T18:30:00-05:00';
const ALLERGEN_CHANGES = ['2025-09-18', '2026-02-19', '2026-06-18'];
const SKIP_NOTES = ['Working from home', 'Out of office', 'Team offsite', 'Client visit', 'Doctor appointment', 'Team lunch'];
// Her first action follows her profile setup on her first day; nothing of hers precedes it.
const HER_FROM = '2025-01-02T08:45:00-06:00';
// A time she acts between two instants: mostly working hours (08:15-11:45 or 12:45-17:45 on weekdays), sometimes an evening
// (19:00-22:30, weekends too); null when no such time fits.
function herTime(key, fromIso, toIso, evening = 0.18) {
  const r = rng('when|' + key), from = Math.max(Date.parse(fromIso), Date.parse(HER_FROM)) + 5 * c.MINUTE, to = Date.parse(toIso) - 10 * c.MINUTE;
  if (!(to > from)) return null;
  const days = datesBetween(c.localDate(from), c.localDate(to));
  for (let i = 0; i < 16; i++) {
    const d = r.pick(days), late = r.chance(evening);
    if (!late && !c.isWeekday(d)) continue;
    const t = Date.parse(atMin(d, late ? r.int(19 * 60, 22 * 60 + 30) : r.chance(0.55) ? r.int(8 * 60 + 15, 11 * 60 + 45) : r.int(12 * 60 + 45, 17 * 60 + 45)));
    if (t > from && t < to) return c.isoLocal(t);
  }
  return c.isoLocal(from + Math.floor(r.next() * (to - from) / c.MINUTE) * c.MINUTE);
}
// Her taste of a dish (stable): stars stay within one of each other, with a rare outlier.
function tasteOf(dishId) {
  const b = parseInt(sha256(SEED_KEY + '|taste|' + dishId).slice(0, 2), 16);
  return b < 18 ? 1.6 : b < 45 ? 2.5 : b < 95 ? 3.4 : b < 155 ? 4 : b < 215 ? 4.5 : 4.9;
}
function starsFor(dishId, r) {
  const q = tasteOf(dishId), low = Math.floor(q);
  let stars = low + (r.chance(q - low) ? 1 : 0);
  if (r.chance(0.02)) stars += r.chance(0.5) ? 2 : -2;
  return Math.max(1, Math.min(5, stars));
}
// When she rates a delivered line: mostly the afternoon or evening of the delivery, else the next days (never at night), within 14 days.
function rateTime(r, deliveredMs, date) {
  for (let i = 0; i < 12; i++) {
    const x = r.next(), off = x < 0.55 ? 0 : x < 0.8 ? 1 : x < 0.95 ? r.int(2, 4) : r.int(5, 10), d = c.addDays(date, off);
    const m = off === 0 ? (r.chance(0.4) ? r.int(12 * 60 + 40, 14 * 60 + 30) : r.int(17 * 60 + 30, 21 * 60 + 45))
      : r.chance(0.25) ? r.int(7 * 60 + 30, 9 * 60 + 30) : r.chance(0.35) ? r.int(12 * 60, 13 * 60 + 45) : r.int(18 * 60, 22 * 60 + 15);
    const t = Date.parse(atMin(d, m));
    if (t > deliveredMs + 15 * c.MINUTE && t < deliveredMs + 14 * c.DAY - c.HOUR) return t;
  }
  return deliveredMs + r.int(30, 150) * c.MINUTE;
}

// ---- the BLS index (monthly; 2025-10 is the labelled interpolation) --------------------------------------------------------
const ANCHOR_MONTH = '2026-10';
function blsIndex() {
  const j = readJson(path.join(root, 'data/sources/bls-cusr0000sefv.json')), m = new Map();
  for (const x of j.months) if (x.value !== null && x.month <= ANCHOR_MONTH) m.set(x.month, x.value);
  for (const x of j.filled || []) m.set(x.month, x.value);
  return month => m.get(month < ANCHOR_MONTH ? month : ANCHOR_MONTH);
}
const round25 = cents => Math.round(cents / 25) * 25;
const priceAt = (anchorCents, month, index) => month >= ANCHOR_MONTH ? anchorCents : round25(anchorCents * index(month) / index(ANCHOR_MONTH));

// ---- simulation -----------------------------------------------------------------------------------------------------------
function simulate() {
  const blocked = stubs();
  if (blocked.length) throw Object.assign(new Error('The generator needs these handlers, which are still stubs: ' + blocked.join(', ') + '.'), {code:'blocked', blocked});
  ids.clear();
  const cat = catalog(), index = blsIndex(), w = new World(base(cat, index)), A = new Agenda(), P = plan(), counters = {ratings:0, reports:0};
  const office = (data, id) => data.offices.find(o => o.office_id === id);
  const businessIn = (data, date) => cal.isBusinessDay(data, date);

  // Policies, profile changes, the default card.
  A.add(policyEvent('pol-0002').at, iso => w.apply(policyEvent('pol-0002')));
  A.add(policyEvent('pol-0003').at, iso => w.apply(policyEvent('pol-0003')));
  PROFILE_CHANGES.forEach(([iso, patch]) => A.add(iso, () => {if (!w.apply(emp(iso.slice(0, 10) + '-profile', iso, 'update', {patch}))) throw new Error('profile.update refused at ' + iso);}));
  A.add(SET_DEFAULT, iso => {if (!w.apply(emp(iso.slice(0, 10) + '-default', iso, 'set_default', {id:'card-0002'}))) throw new Error('set_default refused');});

  // Publications: every Tuesday 12:00 for the next week, both offices; the decisive weeks and the proposal's evt-7101 excepted.
  for (let week = FIRST_WEEK; week <= LAST_WEEK; week = c.addDays(week, 7)) {
    A.add(at(c.addDays(week, -6), '12:00'), iso => publishWeek(week, iso));
  }
  const rotation = {[HARBOR]:new Map(), [MILLWORKS]:new Map()};
  function publishWeek(week, iso) {
    for (const officeId of [HARBOR, MILLWORKS]) {
      if (DECISIVE_WEEKS[officeId].includes(week)) continue;
      if (officeId === HARBOR && week === '2026-12-21') {w.apply(PROPOSAL('evt-7101')); continue;}
      const days = [];
      for (let i = 0; i < 5; i++) {
        const date = c.addDays(week, i);
        if (date < WINDOW[0] || date > WINDOW[1] || !businessIn(w.data, date)) continue;
        days.push({date, restaurant_ids:restaurantsFor(officeId, date)});
      }
      if (!days.length) continue;
      const slug = officeId.slice(4), e = ev('evt-sch-' + week + '-' + slug, iso, 'schedule.published', {schedule_id:'sch-' + week + '-' + slug, office_id:officeId, week_start:week, days});
      if (!w.apply(e)) throw new Error('Publication ' + e.event_id + ' refused: ' + w.refused[w.refused.length - 1].code);
      if (officeId === HARBOR && week < DECISIVE_FROM) planWeek(week, iso);
    }
  }
  // 2-4 restaurants a day, least recently served first with some chance; the four decisive restaurants join from the 2025-01-06 week.
  function restaurantsFor(officeId, date) {
    const r = rng('menu|' + officeId + '|' + date), last = rotation[officeId];
    const pool = w.data.restaurants.filter(x => x.offices.includes(officeId) && !(DECISIVE_RESTAURANTS.has(x.restaurant_id) && date < '2025-01-06'));
    const n = r.chance(0.35) ? 2 : r.chance(0.7) ? 3 : 4;
    const ranked = pool.map(x => ({id:x.restaurant_id, k:(last.get(x.restaurant_id) || '0000') + r.next().toFixed(6) + (DECISIVE_RESTAURANTS.has(x.restaurant_id) && officeId === HARBOR ? '' : 'z')}))
      .sort((a, b) => a.k < b.k ? -1 : 1).slice(0, n).map(x => x.id);
    for (const id of ranked) last.set(id, date);
    return ranked;
  }

  // Her week, decided at publication: vacations and other skips, office moves, her picks, Friday confirmations.
  function planWeek(week, pubIso) {
    const days = w.data.days.filter(d => d.date >= week && d.date <= c.addDays(week, 4) && !d.outcome).sort((a, b) => a.date < b.date ? -1 : 1);
    for (const day of days) {
      const date = day.date, r = rng('day|' + date), cut = day.cutoff_at, when = (what, from = pubIso, evening) => herTime(what + '|' + date, from, cut, evening);
      if (P.vacation.has(date)) {
        const first = days.find(d => P.vacation.has(d.date));
        A.add(herTime('vacation|' + week, pubIso, first.cutoff_at, 0.4), iso => act(date, iso, 'skip', {id:day.day_id, note:'Vacation'}));
        continue;
      }
      let from = pubIso;
      if (P.moves.has(date)) {
        from = herTime('move|' + date, pubIso, c.isoLocal(Date.parse(cut) - 3 * c.HOUR), 0.1) || pubIso;
        if (from !== pubIso) A.add(from, iso => act(date, iso, 'set_office', {id:day.day_id, office_id:MILLWORKS}));
      }
      const x = r.next(), moved = from !== pubIso;
      if (!day.autopilot) {
        if (x < 0.14 && !moved) A.add(when('skip', from, 0.3), iso => act(date, iso, 'skip', {id:day.day_id, note:r.pick(SKIP_NOTES)}));
        else if (x < 0.50) A.add(when('confirm', from), iso => act(date, iso, 'confirm', {id:day.day_id}));
        else if (x < 0.60) A.add(when('pick', from), iso => pick(date, iso));
      } else if (x < 0.22 && !moved) A.add(when('skip', from, 0.3), iso => act(date, iso, 'skip', {id:day.day_id, note:r.pick(SKIP_NOTES)}));
      else if (x < 0.45) A.add(when('pick', from), iso => pick(date, iso));
    }
  }
  const act = (date, iso, action, args) => w.apply(emp(date + '-' + action.replace('_', '-'), iso, action, args));
  // Her own pick: a main she likes from the day's menu (her allergens, diets and dislikes respected), sometimes with a side or drink when
  // overage is allowed; refused picks (budget) fall back to the next choice.
  function pick(date, iso) {
    const day = w.day(date);
    if (!day || day.skipped || day.outcome) return;
    const data = w.data, r = rng('pick|' + date), menu = autopilot.menuDishes(data, day.office_id, date) || [];
    const current = (day.selection || day.suggestion || {lines:[{}]}).lines[0].dish_id;
    const ok = x => x.revision.available && !derive.conflicts(data, data.profile, derive.configure(data, x.dish, date, [])).length;
    // Her own ratings steer her: a dish she last rated 1-2 (or never above 2) is out, a well-rated one comes first.
    const best = autopilot.bestRatings(data), lines = autopilot.lineDishes(data), latest = new Map();
    for (const x of [...data.ratings].sort((a, b) => a.rated_at < b.rated_at ? -1 : 1)) if (lines.has(x.line_id)) latest.set(lines.get(x.line_id), x.stars);
    const disliked = id => (best.has(id) && best.get(id) <= 2) || (latest.has(id) && latest.get(id) <= 2);
    const mains = menu.filter(x => x.revision.course === 'main' && x.dish.dish_id !== current && !disliked(x.dish.dish_id) && ok(x));
    const liked = x => derive.configure(data, x.dish, date, []).tags.filter(t => data.profile.likes.tags.includes(t)).length;
    const rated = x => best.has(x.dish.dish_id) ? (best.get(x.dish.dish_id) - 3) * 1.2 : 0.3;
    const order = mains.map(x => ({x, s:liked(x) + rated(x) + r.next() * 2})).sort((a, b) => b.s - a.s).map(y => y.x);
    const overage = cal.policyOrFail(data, date).overage_allowed;
    for (const main of order.slice(0, 4)) {
      const lines = [{dish_id:main.dish.dish_id, options:[]}];
      const extras = menu.filter(x => x.restaurant_id === main.restaurant_id && x.revision.course !== 'main' && ok(x));
      // With report credit to spend under a per-meal subsidy she adds a side or drink more often (the credit pays the overage first).
      const spend = budget.creditBalance(data) > 0 && cal.policyOrFail(data, date).subsidy.type === 'per_meal';
      if (overage && extras.length && r.chance(spend ? 0.85 : 0.4)) lines.push({dish_id:r.pick(extras).dish.dish_id, options:[]});
      if (act(date, iso, 'pick', {id:day.day_id, lines})) return;
      if (lines.length > 1 && act(date, iso, 'pick', {id:day.day_id, lines:lines.slice(0, 1)})) return;
    }
  }

  // Cutoffs settle at the next event; deliveries by the courier on the day; then her rating and the planned reports.
  for (const date of datesBetween('2025-01-02', WINDOW[1])) {
    if (!c.isWeekday(date) || (date >= DECISIVE_FROM && date <= CLOCK.slice(0, 10))) continue;
    A.add(at(date, '11:00'), iso => deliverDay(date, iso));
  }
  const pendingDelays = [...P.delays].sort();
  function deliverDay(date, iso) {
    const eff = settle.effectiveState(w.data, iso), o = eff.orders.find(x => x.date === date && x.status !== 'cancelled');
    if (!o) return;
    const win = office(eff, o.office_id).window, start = minutesOf(win.start), end = minutesOf(win.end), r = rng('deliver|' + date);
    // On time: around the window (a little before its start to just before its end). Delayed: out for delivery, a delay with a new ETA
    // after the window, then delivery near that ETA.
    if (pendingDelays.length && pendingDelays[0] <= date && date < '2026-10-20') {
      pendingDelays.shift();
      const out = start - r.int(15, 35), late = out + r.int(10, 30), eta = end + r.int(8, 40), done = Math.max(late + 6, end + 2, eta + r.int(-8, 6));
      A.add(atMin(date, out), t => w.apply(ev('evt-ofd-' + date, t, 'order.status', {order_id:o.order_id, kind:'out_for_delivery', eta:atMin(date, start + r.int(4, 20))})));
      A.add(atMin(date, late), t => w.apply(ev('evt-dly-' + date, t, 'order.status', {order_id:o.order_id, kind:'delayed', eta:atMin(date, eta)})));
      A.add(atMin(date, done), t => {if (w.apply(ev('evt-dlv-' + date, t, 'order.status', {order_id:o.order_id, kind:'delivered'}))) afterDelivery(date, t);});
    } else A.add(atMin(date, start - 10 + r.int(0, 18) + r.int(0, 18)), t => {if (w.apply(ev('evt-dlv-' + date, t, 'order.status', {order_id:o.order_id, kind:'delivered'}))) afterDelivery(date, t);});
  }
  const pendingReports = [...P.reports], RATE_FROM = Date.parse('2025-01-02T12:00:00-06:00'), RATE_TO = Date.parse('2026-10-26T12:00:00-05:00');
  function afterDelivery(date, deliveredIso) {
    const o = w.data.orders.find(x => x.date === date), r = rng('after|' + date), t = Date.parse(deliveredIso);
    if (pendingReports.length && date >= pendingReports[0].date && Date.parse(deliveredIso) < Date.parse(at(date, '12:30'))) {
      const p = pendingReports.shift(), line = p.kind === 'missing' && o.lines.length > 1 ? o.lines[o.lines.length - 1] : o.lines[0];
      const course = derive.revisionOn(c.index(w.data).dish.get(line.dish_id), date).course, latest = p.request === 'remake' ? Date.parse(at(date, '12:44')) : Infinity;
      A.add(c.isoLocal(Math.min(t + r.int(5, 40) * c.MINUTE, latest)), iso => report(o, line, {...p, note:r.pick(REPORT_NOTES[p.kind][course])}, iso));
    }
    // About the same share of delivered lines all through: a pace that reaches the history's ratings by late October.
    const pace = Math.ceil(HISTORY_RATINGS * Math.min(1, (t - RATE_FROM) / (RATE_TO - RATE_FROM)));
    if (DECISIVE_RESTAURANTS.has(o.restaurant_id) || counters.ratings >= Math.min(HISTORY_RATINGS, pace + 3) || !r.chance(0.92)) return;
    const rateMs = rateTime(r, t, date);
    if (rateMs >= Date.parse(DECISIVE_AT) - c.HOUR) return;
    counters.ratings++;
    const line = o.lines[0], stars = starsFor(line.dish_id, r);
    A.add(c.isoLocal(rateMs), iso => {if (!act(date, iso, 'set', {id:line.line_id, stars})) counters.ratings--;});
  }
  function report(o, line, p, iso) {
    if (!act(o.date, iso, 'report', {id:o.order_id, line_ids:[line.line_id], kind:p.kind, request:p.request, note:p.note})) {pendingReports.unshift({...p, date:c.addDays(o.date, 1)}); return;}
    counters.reports++;
    const rep = w.data.reports[w.data.reports.length - 1], r = rng('decide|' + o.date), same = Date.parse(atMin(o.date, r.int(14 * 60 + 10, 17 * 60 + 40)));
    const dec = same > Date.parse(iso) + 30 * c.MINUTE ? c.isoLocal(same) : atMin(cal.nextBusinessDay(w.data, o.date), r.int(9 * 60 + 5, 11 * 60 + 50));
    const payload = {report_id:rep.report_id, decision:p.decision, note:DECISION_NOTES[p.decision]};
    if (p.decision === 'refunded') payload.refund_cents = line.price_cents;
    if (p.decision === 'credited') payload.credit_cents = line.price_cents;
    A.add(dec, t => {if (!w.apply(ev('evt-sup-' + o.date, t, 'report.decided', payload))) throw new Error('report.decided refused for ' + rep.report_id + ': ' + w.refused[w.refused.length - 1].code);});
  }

  // Cancellations: a planned date that does not fit (no selection, no order, a closure) moves to the next business day.
  CANCELLATIONS.forEach((x, i) => scheduleCancel(x, x.date, i));
  function scheduleCancel(x, date, i) {
    const before = x.mode !== 'after';
    if (!c.isWeekday(date) || !businessIn(w.data, date)) return scheduleCancel(x, c.addDays(date, 1), i);
    const r = rng('cancel|' + i + '|' + date);
    A.add(before ? atMin(cal.previousBusinessDay(w.data, date), r.int(9 * 60, 14 * 60 + 20)) : atMin(date, r.int(7 * 60 + 10, 10 * 60 + 40)), iso => cancel(x, date, i, iso));
  }
  function cancel(x, date, i, iso) {
    const eff = settle.effectiveState(w.data, iso), day = eff.days.find(d => d.date === date), next = () => scheduleCancel(x, cal.nextBusinessDay(w.data, date), i);
    let restaurant = null, officeId = HARBOR, dishIds;
    if (x.mode === 'millworks') {
      officeId = MILLWORKS;
      const menu = cal.menuOf(eff, MILLWORKS, date);
      restaurant = menu && menu.restaurant_ids.length > 1 ? menu.restaurant_ids[0] : null;
    } else if (x.mode === 'after') {
      const o = eff.orders.find(y => y.date === date && y.status === 'ordered');
      if (o && day && day.office_id === HARBOR) restaurant = o.restaurant_id;
    } else if (day && day.selection && !day.outcome && day.office_id === HARBOR) {
      restaurant = c.index(eff).dish.get(day.selection.lines[0].dish_id).restaurant_id;
      if (x.mode === 'dish') dishIds = [day.selection.lines[0].dish_id];
    }
    if (!restaurant || DECISIVE_RESTAURANTS.has(restaurant) && date >= '2026-10-01') return next();
    const payload = {restaurant_id:restaurant, office_id:officeId, date, ...(dishIds ? {dish_ids:dishIds} : {}), locked_orders:x.locked || 'replace', reason:x.reason};
    if (!w.apply(ev('evt-cxl-' + date + '-' + restaurant.slice(4), iso, 'restaurant.cancelled', payload))) next();
  }

  // Menu changes: twice per drafted restaurant, announced on a Thursday at 16:00 for the next Monday, every dish repriced by the index
  // (the first in 2025, the second in 2026-08..10 to the anchor price); three revisions add a sesame or tree-nut component.
  const anchors = new Map(cat.dishes.map(d => [d.dish_id, d.revisions[0].price_cents]));
  w.data.restaurants.filter(x => !DECISIVE_RESTAURANTS.has(x.restaurant_id)).forEach(x => {
    const r = rng('price|' + x.restaurant_id);
    for (const [from, weeks] of [['2025-02-06', 36], ['2026-07-30', 10]]) {
      const thursday = c.addDays(from, 7 * r.int(0, weeks - 1));
      A.add(atMin(thursday, r.int(13 * 60, 17 * 60 + 30)), iso => priceChange(x.restaurant_id, thursday, iso));
    }
  });
  function priceChange(restaurantId, thursday, iso) {
    const effective = c.addDays(thursday, 4), month = effective.slice(0, 7), changes = [];
    for (const dish of w.data.dishes.filter(d => d.restaurant_id === restaurantId)) {
      const now = derive.revisionOn(dish, effective), target = priceAt(anchors.get(dish.dish_id), month, index);
      if (now && now.available && target !== now.price_cents) changes.push({kind:'revise', dish_id:dish.dish_id, price_cents:target});
    }
    if (changes.length && !w.apply(ev('evt-menu-' + effective + '-' + restaurantId.slice(4), iso, 'menu.changed', {restaurant_id:restaurantId, effective_date:effective, changes}))) {
      throw new Error('Price change of ' + restaurantId + ' on ' + thursday + ' refused: ' + w.refused[w.refused.length - 1].code);
    }
  }
  ALLERGEN_CHANGES.forEach((thursday, i) => A.add(atMin(thursday, rng('allergen-at|' + thursday).int(13 * 60, 17 * 60 + 30)), iso => allergenChange(thursday, i, iso)));
  function allergenChange(thursday, i, iso) {
    const data = w.data, effective = c.addDays(thursday, 4), ix = c.index(data), r = rng('allergen|' + thursday);
    const risky = data.components.filter(x => !DECISIVE_RESTAURANTS.has(x.restaurant_id) && x.ingredients.some(([id]) => ['sesame', 'tree_nuts'].some(a => ix.ingredient.get(id).contains.includes(a))));
    for (const cmp of r.shuffle(risky)) {
      for (const dish of r.shuffle(data.dishes.filter(d => d.restaurant_id === cmp.restaurant_id))) {
        const rev = derive.revisionOn(dish, effective);
        if (!rev || !rev.available || rev.course !== 'main' || rev.components.includes(cmp.component_id)) continue;
        const contains = derive.configure(data, dish, effective, []).contains;
        if (['sesame', 'tree_nuts'].some(a => contains.includes(a))) continue;
        const next = {...c.copy(rev), effective_date:effective, components:[...rev.components, cmp.component_id]};
        try {derive.checkRevision(data, dish, next);} catch {continue;}
        const description = (rev.description.replace(/\.$/, '') + ', finished with ' + cmp.name.toLowerCase() + '.').slice(0, 1000);
        const e = ev('evt-menu-' + effective + '-' + dish.restaurant_id.slice(4) + '-allergen', iso, 'menu.changed',
          {restaurant_id:dish.restaurant_id, effective_date:effective, changes:[{kind:'revise', dish_id:dish.dish_id, add_components:[cmp.component_id], description}]});
        if (w.apply(e)) return;
      }
    }
    throw new Error('No dish could take a sesame or tree-nut component on ' + thursday + '.');
  }

  // Two bank declines of a charged overage, each paid back by her the same evening.
  DECLINES.forEach(date => scheduleDecline(date));
  function scheduleDecline(date) {
    const r = rng('decline|' + date);
    A.add(atMin(date, r.int(5 * 60 + 40, 7 * 60 + 15)), iso => {
      const since = Date.parse(iso) - 2 * c.DAY, eff = settle.effectiveState(w.data, iso);
      const ch = eff.charges.find(x => x.status === 'charged' && !x.refunded_cents && Date.parse(x.at) > since && Date.parse(x.at) <= Date.parse(iso));
      if (!ch) return scheduleDecline(c.addDays(date, 1));
      if (!w.apply(ev('evt-bank-' + ch.charge_id.slice(4), iso, 'payment.declined', {charge_id:ch.charge_id, reason:'card_declined'}))) return scheduleDecline(c.addDays(date, 1));
      A.add(atMin(date, r.chance(0.4) ? r.int(12 * 60 + 5, 13 * 60 + 30) : r.int(18 * 60 + 30, 22 * 60)), t => {if (!w.apply(emp(date + '-pay-due', t, 'pay_due', {}))) throw new Error('pay_due refused on ' + date);});
    });
  }

  // The decisive block, verbatim, once the history before it holds what its picks assume.
  A.add(DECISIVE_AT, iso => {
    const d = w.data, want = decisive.people().profile, have = d.profile;
    const facts = {credit:budget.creditBalance(d), due:budget.amountDue(d), card:d.default_card_id, ratings:d.ratings.length, reports:d.reports.length, notices:d.notices.length};
    const same = ['allergens', 'diets', 'likes', 'dislikes', 'autopilot_off_weekdays', 'overage_tolerance_cents'].every(k => JSON.stringify(want[k]) === JSON.stringify(have[k]));
    if (facts.credit || facts.due || facts.card !== 'card-0002' || !same || facts.ratings !== HISTORY_RATINGS || facts.reports !== HISTORY_REPORTS || facts.notices >= 610) {
      throw new Error('Before the decisive weeks: ' + JSON.stringify({...facts, profile_matches:same}) + ' (want credit 0, due 0, card-0002, profile as DESIGN §1.3, ' +
        HISTORY_RATINGS + ' ratings, ' + HISTORY_REPORTS + ' reports, fewer than 610 notices).');
    }
    const b = decisive.build();
    const schedules = b.schedules.filter(s => DECISIVE_WEEKS[s.office_id].includes(s.week_start));
    w.insert({step:'insert', id:'ins-decisive', at:iso, records:{schedules, days:b.days, orders:b.orders, charges:b.charges, reports:b.reports, ratings:b.ratings, notices:b.notices}});
  });

  // After the clock: the proposal's world events (evt-7107 needs the agent's report, so it stays with the scenario).
  for (const id of ['evt-7102', 'evt-7108', 'evt-7104', 'evt-7103', 'evt-7106', 'evt-7105']) {
    const e = PROPOSAL(id);
    if (id === 'evt-7106') e.payload.charge_id = 'chg-2026-11-13';
    A.add(e.at, () => {if (!w.apply(e)) throw new Error(id + ' refused: ' + w.refused[w.refused.length - 1].code);});
  }
  A.run();
  return {w, cat, counters};
}

// ---- outputs --------------------------------------------------------------------------------------------------------------
let cached = null;
function timeline() {
  if (!cached) {const {w} = simulate(); cached = {base:base(catalog()), steps:w.steps, refused:w.refused};}
  return cached;
}
function checkDecisive(seed) {
  // The Dec 7-11 picks are still the autopilot's on the merged menus (their caps are unchanged since publication).
  const drift = seed.days.filter(d => d.date >= '2026-12-07' && d.date <= '2026-12-11').filter(d => {
    const stored = (d.selection || d.suggestion).lines[0].dish_id, now = autopilot.choose(seed, d);
    return !now || now.dish_id !== stored;
  }).map(d => d.date);
  if (drift.length) throw new Error('On the merged menus the autopilot would no longer choose the decisive pick on ' + drift.join(', ') + '.');
  const b = decisive.build(), pick = (list, key, pred) => JSON.stringify(list.filter(pred).sort((x, y) => x[key] < y[key] ? -1 : 1));
  const fromNov9 = x => x.date >= DECISIVE_FROM;
  const pairs = [['days', 'day_id', fromNov9], ['orders', 'order_id', fromNov9], ['charges', 'charge_id', x => x.charge_id >= 'chg-' + DECISIVE_FROM],
    ['ratings', 'rating_id', x => x.rating_id >= 'rtg-0185'], ['reports', 'report_id', x => x.report_id === 'rpt-0012'], ['notices', 'notice_id', x => x.notice_id >= 'ntc-0610']];
  const bad = pairs.filter(([k, key, pred]) => pick(seed[k], key, pred) !== pick(b[k], key, pred)).map(([k]) => k);
  const last = (list, key) => list.map(x => x[key]).sort().pop();
  const tops = {report:last(seed.reports, 'report_id'), notice:last(seed.notices, 'notice_id'), rating:last(seed.ratings, 'rating_id')};
  if (bad.length || tops.report !== 'rpt-0012' || tops.notice !== 'ntc-0612' || tops.rating !== 'rtg-0187') {
    throw new Error('The default seed differs from scripts/decisive.cjs in ' + (bad.join(', ') || 'none') + '; last IDs ' + JSON.stringify(tops) + '.');
  }
}
function outputs() {
  const tl = timeline(), files = {}, sizes = [];
  const cut = (clock, seedRel, scheduleRel) => {
    const r = S.slice(tl, clock, {partial:true}), size = S.sizeReport(r.seed, clock);
    if (!size.fits_one_request) throw new Error('The seed at ' + clock + ' needs a ' + size.load_seed_line_bytes + '-byte env.load_seed request, over 2 MiB.');
    files[seedRel] = JSON.stringify(r.seed) + '\n';
    files[scheduleRel] = JSON.stringify(S.scheduleFile(clock, 'apps/nomnibus/' + seedRel, r.events, S.scheduleNote(r)), null, seedRel.startsWith('data/slices/') ? 0 : 1) + '\n';
    sizes.push({seed:seedRel, clock, bytes:size.bytes, request_line_bytes:size.load_seed_line_bytes, records:size.records, objects:size.objects, schedule:scheduleRel,
      events:r.events.length, schedule_until:r.until ? r.until.at : null});
    return r;
  };
  const main = cut(CLOCK, 'data/default-seed.json', 'examples/schedule.json');
  checkDecisive(main.seed);
  SLICE_DATES.forEach((d, i) => cut(SLICE_CLOCKS[i], 'data/slices/' + d + '.json', 'data/slices/' + d + '.schedule.json'));
  return {files, sizes, main, refused:tl.refused};
}

function main(argv) {
  const t0 = Date.now(), check = argv.includes('--check');
  const {files, sizes, main:m, refused} = outputs(), drift = [];
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(root, rel);
    if (check) {if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel);}
    else {fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text);}
  }
  const counts = require('./coverage-report.cjs').datasetCounts(m.seed, CLOCK, m.events);
  console.log(JSON.stringify({written:check ? [] : Object.keys(files), drift, sizes, refused_events:refused.length,
    refused_by_code:refused.reduce((o, x) => ({...o, [x.code]:(o[x.code] || 0) + 1}), {}),
    counts:Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.count + (v.within ? '' : (v.deviation ? ' RECORDED DEVIATION from ' : ' OUTSIDE ') + v.range.join('-'))])), ms:Date.now() - t0}, null, 1));
  return drift.length ? 1 : 0;
}

module.exports = {SEED_KEY, CLOCK, SLICE_DATES, SLICE_CLOCKS, ANCHOR_MONTH, catalog, base, plan, simulate, timeline, outputs, stubs, rng, blsIndex, priceAt};
if (require.main === module) {
  try {process.exitCode = main(process.argv.slice(2));}
  catch (e) {console.error(e.code === 'blocked' ? e.message : e.stack || e.message); process.exitCode = e.code === 'blocked' ? 3 : 1;}
}
