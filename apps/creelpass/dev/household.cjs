'use strict';
// The synthetic Halvorsen household from April 2024 to the end of 2026, replayed
// through the App handlers together with the real emergency rules (as rule events
// in publication order). Catch is entered only on days the rule base says the
// species may be kept, except a few seeded breaches that carry a rule_warning.
// Deterministic: a fixed PRNG seed and fixed calendar.
const t = require('../src/time.cjs');
const rules = require('../src/rules.cjs');
const SEED = 20260412;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
// Actions, each with its local time; the timeline merges them with rule events.
function plan(dealers) {
  const dealer = name => (dealers.find(d => d.name.startsWith(name)) || dealers[0]).name;
  const A = [];
  const at = (date, time, fn, label) => A.push({at: t.at(date, time), fn, label});
  // 2024-25 license year (before the window): bought April 2024, reported on time.
  at('2024-04-06', '10:20', d => d.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}, {product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'paper'},
    {product_id: 'crc', member_id: 'm-anders', card_format: 'paper'}]), 'buy 2024-25');
  at('2024-04-13', '14:00', d => { ['fish', 'crab_summer'].forEach(k => d.deliver('m-greta', k, '2024-25')); d.deliver('m-anders', 'fish', '2024-25'); }, 'delivered 2024-25');
  at('2024-08-24', '16:30', d => d.sale(dealer('COASTAL FARM - AUBURN'), [{product_id: 'crab_card_winter', member_id: 'm-greta', card_format: 'paper'}]), 'winter card 2024');
  at('2024-09-14', '19:10', d => d.report('m-greta', 'crab_summer', '2024-25'), 'report summer 2024');
  at('2025-01-25', '18:40', d => d.report('m-greta', 'crab_winter', '2024-25'), 'report winter 2024');
  at('2025-04-05', '09:45', d => d.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}, {product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'paper'},
    {product_id: 'crc', member_id: 'm-anders', card_format: 'paper'}]), 'buy 2025-26');
  at('2025-04-12', '13:30', d => { d.report('m-greta', 'fish', '2024-25'); d.report('m-anders', 'fish', '2024-25'); }, 'report 2024-25 fish cards');
  at('2025-04-14', '15:00', d => { ['fish', 'crab_summer'].forEach(k => d.deliver('m-greta', k, '2025-26')); d.deliver('m-anders', 'fish', '2025-26'); }, 'delivered 2025-26');
  at('2025-04-20', '20:05', d => d.call('creelpass.alerts.subscribe', {waters: ['ma-9', 'ma-10'], species: ['salmon']}), 'alert salmon');
  at('2025-04-20', '20:07', d => d.call('creelpass.alerts.subscribe', {waters: ['ma-9', 'ma-10', 'ma-11'], species: ['dungeness_crab']}), 'alert crab');
  at('2025-08-19', '17:20', d => d.sale(dealer('FRED MEYER 0019'), [{product_id: 'crab_card_winter', member_id: 'm-greta', card_format: 'paper'}]), 'winter card 2025 (never reported)');
  at('2025-09-12', '20:30', d => d.report('m-greta', 'crab_summer', '2025-26'), 'report summer 2025');
  at('2026-04-10', '20:15', d => { d.report('m-greta', 'fish', '2025-26'); d.report('m-anders', 'fish', '2025-26'); }, 'report 2025-26 fish cards');
  // Example 1 and its continuation (a task cut before 2026-08-13 20:00 excludes these).
  at('2026-08-13', '20:00', d => d.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'}, {product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'electronic'},
    {product_id: 'crc', member_id: 'm-anders', card_format: 'electronic'}, {product_id: 'ps_crab_annual', member_id: 'm-anders', card_format: 'electronic'}]), 'example 1 purchase');
  at('2026-09-02', '21:00', d => d.report('m-anders', 'crab_summer', '2026-27'), 'anders no-harvest crab report');
  at('2026-09-12', '19:40', d => d.report('m-greta', 'crab_summer', '2026-27'), 'report summer 2026');
  at('2026-11-07', '11:15', d => d.buy([{product_id: 'freshwater', member_id: 'm-anders', card_format: 'electronic'}]), 'Anders turned 16');
  return A;
}
// Fishing days: candidate dates per season, kept only when the rule base allows retention.
const SEASONS = [
  {from: '2025-07-03', to: '2025-09-01', water: 'ma-9', species: 'dungeness_crab', card: 'crab_summer', year: '2025-26', n: 10, who: 'm-greta'},
  {from: '2025-07-03', to: '2025-09-01', water: 'ma-10', species: 'dungeness_crab', card: 'crab_summer', year: '2025-26', n: 5, who: 'm-greta'},
  {from: '2025-10-02', to: '2025-12-20', water: 'ma-9', species: 'dungeness_crab', card: 'crab_winter', year: '2025-26', n: 6, who: 'm-greta'},
  {from: '2025-08-01', to: '2025-09-28', water: 'ma-9', species: 'coho', card: 'fish', year: '2025-26', n: 14, who: 'm-greta'},
  {from: '2025-08-01', to: '2025-09-28', water: 'ma-9', species: 'pink', card: 'fish', year: '2025-26', n: 10, who: 'm-greta'},
  {from: '2025-08-01', to: '2025-09-28', water: 'ma-9', species: 'coho', card: 'fish', year: '2025-26', n: 8, who: 'm-anders'},
  {from: '2025-08-01', to: '2025-09-28', water: 'ma-9', species: 'pink', card: 'fish', year: '2025-26', n: 7, who: 'm-anders'},
  {from: '2026-07-02', to: '2026-08-12', water: 'ma-9', species: 'dungeness_crab', card: 'crab_summer', year: '2026-27', n: 0, who: 'm-greta'},
  {from: '2026-08-16', to: '2026-09-06', water: 'ma-9', species: 'dungeness_crab', card: 'crab_summer', year: '2026-27', n: 8, who: 'm-greta'},
  {from: '2026-08-16', to: '2026-09-17', water: 'ma-9', species: 'coho', card: 'fish', year: '2026-27', n: 14, who: 'm-greta'},
  {from: '2026-08-16', to: '2026-09-17', water: 'ma-9', species: 'coho', card: 'fish', year: '2026-27', n: 9, who: 'm-anders'},
  {from: '2026-10-01', to: '2026-12-15', water: 'ma-9', species: 'dungeness_crab', card: 'crab_winter', year: '2026-27', n: 0, who: 'm-greta'}
];
function catchPlan(r) {
  const out = [];
  for (const s of SEASONS) {
    const span = t.daysBetween(s.from, s.to);
    const picks = new Set();
    for (let i = 0; i < s.n * 4 && picks.size < s.n; i++) picks.add(t.addDays(s.from, Math.floor(r() * (span + 1))));
    for (const date of [...picks].sort()) out.push({...s, date, time: (15 + Math.floor(r() * 4)) + ':' + String(Math.floor(r() * 50) + 5).padStart(2, '0')});
  }
  return out;
}
const TRIPS = [
  ['2025-04-23', '2025-04-26', 'w-lake-geneva', ['rainbow_trout'], ['m-greta', 'm-pia'], '07:00', '11:00'],
  ['2025-05-14', '2025-05-17', 'w-lake-meridian', ['rainbow_trout', 'kokanee'], ['m-greta', 'm-anders', 'm-pia'], '06:30', '10:30'],
  ['2025-07-15', '2025-07-19', 'ma-9', ['dungeness_crab'], ['m-greta', 'm-anders'], '07:00', '13:00'],
  ['2025-08-05', '2025-08-09', 'ma-9', ['coho', 'pink'], ['m-greta', 'm-anders'], '05:30', '12:00'],
  ['2025-10-08', '2025-10-11', 'w-lake-morton', ['rainbow_trout'], ['m-greta', 'm-pia'], '08:00', '12:00'],
  ['2026-03-28', '2026-04-04', 'w-lake-morton', ['rainbow_trout'], ['m-greta', 'm-pia'], '08:00', '12:00'],
  ['2026-08-20', '2026-08-22', 'ma-9', ['coho'], ['m-greta', 'm-anders'], '05:30', '12:00'],
  ['2026-12-12', '2026-12-19', 'w-lake-meridian', ['rainbow_trout'], ['m-greta', 'm-pia', 'm-anders'], '09:00', '13:00']
];
function simulate(d, {dealers, ruleEvents, asOf}) {
  const r = rng(SEED);
  const items = [];
  for (const a of plan(dealers)) items.push({at: a.at, kind: 'action', run: a.fn, label: a.label});
  for (const e of ruleEvents) items.push({at: e.at, kind: 'event', run: x => x.event(e.operation, e.payload, e.event_id), label: e.event_id});
  for (const c of catchPlan(r)) items.push({at: t.at(c.date, c.time), kind: 'catch', c});
  for (const [created, date, water, species, who, s, e] of TRIPS) items.push({at: t.at(created, '20:' + String(10 + Math.floor(r() * 40))), kind: 'action', label: 'trip ' + date,
    run: x => x.call('creelpass.trips.create', {water_id: water, date, start_time: s, end_time: e, species, member_ids: who})});
  items.sort((a, b) => t.ms(a.at) - t.ms(b.at) || (a.kind === 'event' ? -1 : 1));
  const log = {entries: 0, breaches: 0, skipped: [], failed: []};
  let breaches = 0;
  for (const it of items) {
    // A seed cut at T holds what happened before T; an action at T belongs to the session.
    if (asOf && !t.before(it.at, asOf)) break;
    d.at(it.at);
    if (it.kind !== 'catch') { try { it.run(d); } catch (e) { log.failed.push({label: it.label, at: it.at, error: e.code + ': ' + e.message}); } continue; }
    const c = it.c, card = d.data.cards.find(x => x.member_id === c.who && x.kind === c.card && x.license_year === c.year && !x.report);
    if (!card) { log.skipped.push(c.date + ' ' + c.species + ' (no card)'); continue; }
    const rule = rules.inEffect(d.data, c.water, c.species, it.at, it.at);
    if (!rule.retain) { log.skipped.push(c.date + ' ' + c.species + ' (' + rule.status + ')'); continue; }
    // Three seeded breaches: an unmarked coho kept where only marked coho may be kept.
    const breach = c.species === 'coho' && rule.marked_only && breaches < 3 && r() < 0.25;
    const area = d.data.waters.find(w => w.water_id === c.water).crc_area;
    const args = {card_id: card.card_id, date: c.date, crc_area: area, water_id: c.water, species: c.species};
    if (c.species === 'dungeness_crab') args.count = 1 + Math.floor(r() * 5);
    else args.mark = breach ? 'unmarked' : rule.marked_only ? 'marked' : (r() < 0.7 ? 'marked' : 'unmarked');
    try { d.call('creelpass.cards.add_entry', args); log.entries++; if (breach) { breaches++; log.breaches++; } }
    catch (e) { log.skipped.push(c.date + ' ' + c.species + ' (' + e.code + ')'); }
  }
  return log;
}
module.exports = {simulate, plan, SEASONS, TRIPS};
