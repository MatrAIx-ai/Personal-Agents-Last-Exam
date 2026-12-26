'use strict';
// Checks the pinned facts every Mochadillo seed must hold at its clock (the worked examples of the approved
// proposal depend on them). Usage: node scripts/check-pinned.cjs [seed.json] [clock]. Exit 1 on any failure.
const fs = require('node:fs'), path = require('node:path');
const zone = require('../src/zone.cjs');

const file = process.argv[2] || path.join(__dirname, '../fixtures/minimal.json');
const clock = process.argv[3] || '2026-12-03T07:40:00-07:00';
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const data = raw.data && raw.account_id === undefined ? raw.data : raw;
const now = zone.parse(clock);
const results = [];
function check(name, fn) {
  try {
    const out = fn();
    results.push({name, ok:out === true || out === undefined, detail:out === true || out === undefined ? '' : String(out)});
  } catch (e) {
    results.push({name, ok:false, detail:e.message});
  }
}
const byId = (list, key, id) => (list || []).find(x => x[key] === id);
const need = (cond, msg) => { if (!cond) throw new Error(msg); };
const eq = (a, b, what) => need(JSON.stringify(a) === JSON.stringify(b), what + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const store = id => { const s = byId(data.stores, 'store_id', id); need(s, 'missing store ' + id); return s; };
const item = id => { const s = byId(data.menu.items, 'item_id', id); need(s, 'missing item ' + id); return s; };
const optionIds = line => (line.options || []).map(o => o.option_id).sort();
function listInForce(date) {
  const lists = data.menu.price_lists.filter(p => p.effective_on <= date).sort((a, b) => a.effective_on < b.effective_on ? 1 : -1);
  return lists[0];
}
const plById = id => byId(data.menu.price_lists, 'price_list_id', id);

check('price list in force at the clock is pl-2026-10', () => eq(listInForce(zone.localDate(now)).price_list_id, 'pl-2026-10', 'list'));
check('drip M and cold brew M per price list (Toast anchors)', () => {
  const want = {'pl-2025-01':[350, 536], 'pl-2025-10':[357, 553], 'pl-2026-02':[365, 558], 'pl-2026-10':[379, 575]};
  let seen = 0;
  for (const [id, [drip, cold]] of Object.entries(want)) {
    const pl = plById(id);
    if (!pl) continue;
    seen++;
    eq(pl.items['itm-drip'].M, drip, id + ' itm-drip M');
    eq(pl.items['itm-cold-brew'].M, cold, id + ' itm-cold-brew M');
  }
  need(seen >= 2, 'fewer than two of the four price lists present');
});
check('W1 prices in pl-2026-10 (chai iced M 545, oat +80, foams +95)', () => {
  const pl = plById('pl-2026-10');
  eq(pl.items['itm-chai-iced'].M, 545, 'itm-chai-iced M');
  eq(pl.options['opt-milk-oat'], 80, 'opt-milk-oat');
  eq(pl.options['opt-foam-sweet'], 95, 'opt-foam-sweet');
  eq(pl.options['opt-foam-oat'], 95, 'opt-foam-oat');
});
check('Thursday run prices in pl-2026-10 (latte 545, mocha 650, tea L 370, gingerbread oat latte 645)', () => {
  const pl = plById('pl-2026-10');
  eq(pl.items['itm-latte'].M, 545, 'itm-latte M');
  eq(pl.items['itm-mocha'].M, 650, 'itm-mocha M');
  eq(pl.items['itm-tea-hot'].L, 370, 'itm-tea-hot L');
  eq(pl.items['itm-gingerbread-oat-latte'].M, 645, 'itm-gingerbread-oat-latte M');
});
check('W1 allergen declarations', () => {
  const ing = id => { const x = byId(data.menu.ingredients, 'ingredient_id', id); need(x, 'missing ingredient ' + id); return x; };
  const optIng = id => { const o = byId(data.menu.options, 'option_id', id); need(o && o.ingredient_id, 'option ' + id + ' has no ingredient'); return ing(o.ingredient_id); };
  eq(optIng('opt-milk-oat').contains, [], 'oat milk contains');
  eq(optIng('opt-milk-oat').may_contain, ['wheat'], 'oat milk may_contain');
  eq(optIng('opt-foam-sweet').contains, ['milk'], 'sweet cream cold foam contains');
  eq(optIng('opt-foam-oat').contains, [], 'oat cold foam contains');
  eq(optIng('opt-foam-oat').may_contain, ['wheat'], 'oat cold foam may_contain');
  const chai = item('itm-chai-iced');
  const milk = chai.recipe.find(r => r.role === 'milk');
  need(milk, 'itm-chai-iced recipe has no milk role');
  eq(ing(milk.ingredient_id).contains, ['milk'], 'chai default milk contains');
  const others = chai.recipe.filter(r => r.role !== 'milk').flatMap(r => ing(r.ingredient_id).contains.concat(ing(r.ingredient_id).may_contain));
  eq(others, [], 'chai non-milk ingredients declare nothing');
  need(data.menu.ingredients.some(i => i.declared === false), 'no undeclared ingredient');
});
check('seasons: maple pecan ends 2026-11-30, gingerbread 2026-11-05..2027-01-06, both espresso', () => {
  const season = id => byId(data.menu.seasons, 'season_id', id);
  const mp = item('itm-maple-pecan-latte'), gb = item('itm-gingerbread-oat-latte');
  eq(season(mp.season_id).until, '2026-11-30', 'maple pecan season until');
  eq([season(gb.season_id).from, season(gb.season_id).until], ['2026-11-05', '2027-01-06'], 'gingerbread season');
  eq([mp.category, gb.category], ['espresso', 'espresso'], 'categories');
  need(gb.recipe.some(r => r.role === 'milk' && /oat/.test(r.ingredient_id)), 'gingerbread oat latte recipe milk is not oat');
  eq(data.menu.seasons.length <= 8, true, 'at most eight seasons');
  need(data.menu.seasons.some(s => s.until === '2027-01-06'), 'no season ends 2027-01-06');
});
check('so-0003 Thursday team run: five lines in order', () => {
  const so = byId(data.saved, 'saved_id', 'so-0003');
  need(so && !so.deleted_at, 'so-0003 missing or deleted');
  eq(so.lines.map(l => [l.item_id, l.size]), [['itm-maple-pecan-latte', 'M'], ['itm-latte', 'M'], ['itm-mocha', 'M'], ['itm-tea-hot', 'L'], ['itm-chai-iced', 'M']], 'items and sizes');
  eq(optionIds(so.lines[1]), ['opt-milk-oat'], 'line 2 options');
  eq(optionIds(so.lines[4]), ['opt-foam-sweet', 'opt-milk-oat'], 'line 5 options');
  eq(so.lines.map(l => l.person_ref), ['person-maren', 'person-sam', 'person-dana', 'person-luis', 'person-ruth'], 'person_refs');
});
check('toffee syrup discontinued 2026-01-31, in another saved order', () => {
  const o = byId(data.menu.options, 'option_id', 'opt-syrup-toffee');
  need(o, 'missing opt-syrup-toffee');
  eq(o.discontinued_on, '2026-01-31', 'discontinued_on');
  need(data.saved.some(s => s.saved_id !== 'so-0003' && !s.deleted_at && s.lines.some(l => optionIds(l).includes('opt-syrup-toffee'))), 'no other saved order holds the toffee line');
});
check('points at the clock: 624 available, June 212, July >= 88, post-June 412, nothing older', () => {
  const live = data.lots.filter(l => zone.parse(l.expires_at) > now);
  const sum = ls => ls.reduce((s, l) => s + l.remaining, 0);
  eq(data.deficit, 0, 'deficit');
  eq(sum(live) - data.deficit, 624, 'available balance');
  const month = l => zone.localDate(l.posted_at).slice(0, 7);
  const june = data.lots.filter(l => month(l) === '2026-06'), july = data.lots.filter(l => month(l) === '2026-07');
  eq(sum(june), 212, 'June 2026 lots');
  need(june.every(l => l.remaining === 0 || l.expires_at === '2026-12-31T23:59:59-07:00'), 'a June lot does not expire 2026-12-31T23:59:59-07:00');
  need(sum(july) >= 88, 'July 2026 lots hold ' + sum(july));
  eq(sum(data.lots.filter(l => zone.localDate(l.posted_at) >= '2026-07-01')), 412, 'lots posted from 2026-07-01');
  eq(sum(data.lots.filter(l => zone.localDate(l.posted_at) < '2026-06-01')), 0, 'lots posted before June 2026');
});
check('gift cards gc-0001..0003 and eGifts eg-0001..0002', () => {
  const gc = id => byId(data.gift_cards, 'gift_card_id', id);
  const c1 = gc('gc-0001'), c2 = gc('gc-0002'), c3 = gc('gc-0003');
  need(c1 && c2 && c3, 'missing card');
  eq([c1.status, c1.replaced_by, c1.lost_at && zone.localDate(c1.lost_at).slice(0, 7)], ['reported_lost', 'gc-0002', '2025-08'], 'gc-0001');
  eq([c2.status, c2.balance_cents, c2.origin.kind, c2.origin.ref], ['active', 1840, 'replacement', 'gc-0001'], 'gc-0002');
  eq(c2.auto_reload, {enabled:true, threshold_cents:1000, amount_cents:2500}, 'gc-0002 auto-reload');
  eq([c3.balance_cents, c3.origin.kind, c3.origin.ref], [0, 'egift', 'eg-0001'], 'gc-0003');
  const e1 = byId(data.egifts, 'egift_id', 'eg-0001'), e2 = byId(data.egifts, 'egift_id', 'eg-0002');
  eq([e1 && e1.status, e1 && e1.added_to, e2 && e2.status, e2 && e2.added_to], ['added', 'gc-0003', 'added', 'gc-0002'], 'eGifts');
});
check('ord-0418: st-larch, picked up 2026-12-02 16:05, line 2 latte M oat 625 + 51, not reported', () => {
  const o = byId(data.orders, 'order_id', 'ord-0418');
  need(o, 'missing ord-0418');
  eq([o.store_id, o.status, o.picked_up_at], ['st-larch', 'picked_up', '2026-12-02T16:05:00-07:00'], 'order');
  const l = o.lines.find(x => x.line_id === 'ord-0418-2');
  need(l, 'missing line ord-0418-2');
  eq([l.item_id, l.size, optionIds(l), l.unit_cents, l.paid_cents, l.tax_cents, l.discount], ['itm-latte', 'M', ['opt-milk-oat'], 625, 625, 51, null], 'line 2');
  need(!(o.reports || []).some(r => r.line_id === 'ord-0418-2'), 'ord-0418-2 already reported');
  eq(o.tax_bp, 810, 'tax_bp');
});
check('open state: ord-0419 last and picked up; all orders terminal; empty cart; no sold-out; no open closure; no 12-03 entry', () => {
  const last = data.orders.map(o => o.order_id).sort().pop();
  eq(last, 'ord-0419', 'last order');
  eq(byId(data.orders, 'order_id', 'ord-0419').status, 'picked_up', 'ord-0419 status');
  const open = data.orders.filter(o => !['picked_up', 'cancelled', 'unclaimed'].includes(o.status)).map(o => o.order_id);
  eq(open, [], 'non-terminal orders');
  eq(data.cart.lines, [], 'cart lines');
  eq(data.stores.flatMap(s => (s.sold_out || []).filter(x => !x.until).map(x => s.store_id + ':' + x.ref)), [], 'current sold-out entries');
  eq(data.closures.filter(c => zone.parse(c.until) > now).map(c => c.closure_id), [], 'closures open past the clock');
  eq(data.calendar.filter(c => c.date === '2026-12-03').map(c => c.entry_id), [], 'calendar entries on 2026-12-03');
});
check('stores: st-larch and st-foothill as pinned; st-riverside and st-union exist', () => {
  const larch = store('st-larch'), foot = store('st-foothill');
  eq([larch.tax_bp, larch.lead_min, larch.hold_min, larch.on_arrival, larch.curbside_spots], [810, 8, 30, true, 6], 'st-larch');
  need(larch.modes.includes('curbside') && larch.modes.includes('in_store'), 'st-larch modes ' + larch.modes);
  eq(larch.weekly.thu, {open:'06:00', close:'19:00'}, 'st-larch Thursday');
  eq([foot.weekly.thu, foot.modes, foot.on_arrival], [{open:'06:00', close:'21:00'}, ['drive_thru', 'in_store'], true], 'st-foothill');
  store('st-riverside');
  store('st-union');
});
check('stored card valid through 2027-12 or later, no declines', () => {
  need(data.stored_card.expires >= '2027-12', 'expires ' + data.stored_card.expires);
  eq(data.stored_card.declines, false, 'declines');
});
check('birthday December 9 and a 2025 birthday reward on a non-seasonal line', () => {
  eq(data.profile.birthday, '12-09', 'birthday');
  const hits = data.orders.flatMap(o => o.lines.filter(l => l.discount && l.discount.kind === 'birthday').map(l => ({o, l})));
  need(hits.some(({o, l}) => { const d = zone.localDate(o.placed_at); return d >= '2025-12-09' && d <= '2025-12-11' && item(l.item_id).season_id === null; }), 'no 2025 birthday line');
});
check('sequences and absent example IDs', () => {
  const s = data.sequences;
  eq([s.ord, s.gc, s.eg, s.of, s.adj, s.isp], [419, 3, 2, 87, 5, 70], 'ord gc eg of adj isp');
  const ids = new Set([].concat(data.orders.map(o => o.order_id), data.gift_cards.map(g => g.gift_card_id), data.egifts.map(e => e.egift_id),
    data.offers.map(o => o.offer_id), data.purchases.map(p => p.purchase_id), data.ledger.map(e => e.ref)));
  for (const id of ['ord-0420', 'gc-0004', 'gc-0005', 'eg-0003', 'of-0088', 'adj-0006', 'isp-0071']) need(!ids.has(id), id + ' already present');
});

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? ' -- ' + r.detail : ''));
}
console.log(JSON.stringify({file:path.relative(process.cwd(), file), clock, checks:results.length, failed}));
process.exitCode = failed ? 1 : 0;
