'use strict';
// History checks on a seed (DESIGN.md section 11; proposal section 4 "Automated"), recomputed here independently of the
// engines: seed schema and validateSeed at the clock; every order's pickup inside its store's hours (asap: placement and the
// 15-minute margin; scheduled: the window; on arrival: the check-in); no line sold out at placement; no line out of season,
// not yet introduced or discontinued on its pickup date; every mixed field equal to its stored source fact
// (data/sources/*.json); line amounts, taxes, totals, earned points, lot expiry, lot and ledger sums, redeemed allocations and
// gift-card running balances recomputed.
//   node scripts/check-dataset.cjs [SEED] [--clock ISO] [--json FILE]    SEED defaults to data/default-seed.json, the clock to
//                                                                       fixtures/clock.json. Exit 1 on any failure.
// Findings are reported without failing (for example a source kind with no record citing it).
const fs = require('node:fs'), path = require('node:path');
const zone = require('../src/zone.cjs');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const contracts = require('./contracts.cjs');
const anchors = require('./fetch-anchors.cjs');

const root = path.resolve(__dirname, '..');
const rel = require('./paths.cjs').label;
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const ms = v => Date.parse(v);
const MINUTE = 60e3;
const SOURCE_IDS = {osm:'osm-opening-hours', usda:'usda-fdc', opm:'opm-federal-holidays', toast:['toast-menu-price-monitor', 'toast-restaurant-trends-report']};
const tax = (cents, bp) => Math.floor((cents * bp + 5000) / 10000);
const toMin = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function loadSources(dir = path.join(root, 'data/sources')) {
  const read = f => fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null;
  const osm = read('osm-hours.json'), usda = read('usda-kcal.json'), opm = read('opm-holidays.json'), toast = read('toast-prices.json');
  return {osm:osm ? osm.facts[0] : null, usda:new Map(usda ? usda.facts.map(f => [f.fdc_id, f]) : []),
    opm:new Map(opm ? opm.facts.filter(f => f.scope === 'federal').map(f => [f.date, f]) : []),
    toast:new Map(toast ? toast.facts.map(f => [f.price_list_id + '|' + f.item_id + '|' + f.size, f]) : [])};
}

// Store hours on a local date (store calendar entry, else chain entry, else weekly) and closures, from DESIGN section 3.
function hoursIndex(data) {
  const days = new Map(data.calendar.map(e => [(e.store_id || '*') + '|' + e.date, e]));
  const closures = new Map();
  for (const k of data.closures) {if (!closures.has(k.store_id)) closures.set(k.store_id, []); closures.get(k.store_id).push(k);}
  const hoursOn = (store, date) => {const e = days.get(store.store_id + '|' + date) || days.get('*|' + date); return e ? e.hours : store.weekly[zone.weekday(date)];};
  // A closure that began at or after `readyBy` (the order's ready_at) does not count: DESIGN section 6 cancels only open orders.
  const closedBy = (store, from, to, readyBy = Infinity) => (closures.get(store.store_id) || []).find(k => ms(k.from) < to && ms(k.until) > from && ms(k.from) < readyBy) || null;
  const openAt = (store, t, readyBy) => {
    const date = zone.localDate(t), h = hoursOn(store, date), now = toMin(zone.localTime(t));
    return !!h && toMin(h.open) <= now && now < toMin(h.close) && !closedBy(store, t, t + 1, readyBy);
  };
  const windowInside = (store, from, to, readyBy) => {
    const date = zone.localDate(from), h = hoursOn(store, date);
    return !!h && zone.localDate(to - 1) === date && from >= zone.atLocal(date, h.open) && to <= zone.atLocal(date, h.close) && !closedBy(store, from, to, readyBy);
  };
  return {hoursOn, openAt, windowInside, closedBy};
}

function checkSeed(data, {clock, label = 'seed', sources = loadSources(), binding = readJson(path.join(root, 'fixtures/binding.json'))} = {}) {
  const checks = [], findings = [];
  const add = (name, checked, failures, extra = {}) => checks.push({name, checked, failed:failures.length, passed:failures.length === 0, failures:failures.slice(0, 25), ...extra});

  // Seed schema and validateSeed, as Core runs them at the clock.
  const schemaOk = c.compile(contracts.SEED, path.join(root, 'schemas'))(data);
  let seedError = null;
  try {model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:clock, binding}), data);} catch (e) {seedError = e.message;}
  add('seed schema and validateSeed at the clock', model.records(data).length, [...(schemaOk ? [] : ['seed schema rejects the seed']), ...(seedError ? ['validateSeed: ' + seedError] : [])]);
  const counted = {store_weekly:0, price_list_sources:0, ingredients:0, calendar:0}, of = {store_weekly:0, price_list_sources:0, ingredients:0, calendar:0}, gaps = [];
  try {
    const stores = new Map(data.stores.map(s => [s.store_id, s])), items = new Map(data.menu.items.map(i => [i.item_id, i]));
    const options = new Map(data.menu.options.map(o => [o.option_id, o])), seasons = new Map(data.menu.seasons.map(s => [s.season_id, s]));
    const H = hoursIndex(data), closureEvents = new Set(data.closures.map(k => k.event_id).filter(Boolean));

    // Pickup inside hours.
    const pickupFail = [], exempt = {}, kinds = {asap:0, scheduled:0, on_arrival:0};
    let pickupChecked = 0, storeHoursMatched = 0;
    for (const o of data.orders) {
      const st = stores.get(o.store_id);
      if (o.status === 'cancelled') {
        const key = o.cancellation.by + ':' + o.cancellation.reason;
        exempt[key] = (exempt[key] || 0) + 1;
        if (o.cancellation.reason === 'store_hours' && o.cancellation.event_id) {
          const outside = o.timing.kind === 'scheduled' ? !H.windowInside(st, ms(o.timing.window_start), ms(o.timing.window_end)) : true;
          if (closureEvents.has(o.cancellation.event_id) || outside) storeHoursMatched++;
          else pickupFail.push(o.order_id + ': cancelled for store hours by ' + o.cancellation.event_id + ', but no closure carries that event and its window is inside the hours');
        }
        continue;
      }
      pickupChecked++; kinds[o.timing.kind]++;
      const readyBy = o.ready_at ? ms(o.ready_at) : Infinity;
      if (o.timing.kind === 'scheduled') {
        if (!H.windowInside(st, ms(o.timing.window_start), ms(o.timing.window_end), readyBy)) pickupFail.push(o.order_id + ': window ' + o.timing.window_start + ' is outside the hours of ' + o.store_id);
      } else if (o.timing.kind === 'asap') {
        const t = ms(o.placed_at);
        if (!H.openAt(st, t, readyBy) || !H.openAt(st, t + 15 * MINUTE - 1000, readyBy) || H.closedBy(st, t, t + 15 * MINUTE, readyBy)) pickupFail.push(o.order_id + ': asap at ' + o.placed_at + ' without the store open for 15 more minutes');
      } else if (o.check_in) {
        if (!H.openAt(st, ms(o.check_in.at), readyBy)) pickupFail.push(o.order_id + ': checked in at ' + o.check_in.at + ' outside the hours of ' + o.store_id);
        if (o.check_in_by && ms(o.check_in.at) >= ms(o.check_in_by)) pickupFail.push(o.order_id + ': checked in after check_in_by');
      } else if (o.status !== 'placed' && o.status !== 'accepted') pickupFail.push(o.order_id + ': on-arrival order ' + o.status + ' without a check-in');
    }
    add('pickup inside store hours (asap: placement + 15 min; scheduled: window; on arrival: check-in)', pickupChecked, pickupFail,
      {by_timing:kinds, exempt_cancelled:exempt, store_hours_cancellations_matched:storeHoursMatched});

    // Sold out at placement; season, introduction and discontinuation on the pickup date (a line cancelled in full has none).
    const soldFail = [], seasonFail = [];
    let lines = 0, seasonLines = 0;
    for (const o of data.orders) {
      const st = stores.get(o.store_id), placed = ms(o.placed_at);
      const pickupDate = o.timing.kind === 'scheduled' ? zone.localDate(o.timing.window_start) : zone.localDate(o.placed_at);
      for (const l of o.lines) {
        lines++;
        const refs = [l.item_id, ...l.options.map(x => x.option_id)];
        for (const x of st.sold_out) if (refs.includes(x.ref) && ms(x.since) <= placed && (x.until === null || placed < ms(x.until))) soldFail.push(l.line_id + ': ' + x.ref + ' sold out at ' + o.store_id + ' when placed (' + o.placed_at + ')');
        if (l.qty === l.cancelled_qty) continue;
        seasonLines++;
        for (const [ref, rec] of [[l.item_id, items.get(l.item_id)], ...l.options.map(x => [x.option_id, options.get(x.option_id)])]) {
          const s = rec.season_id ? seasons.get(rec.season_id) : null;
          if (s && (pickupDate < s.from || pickupDate > s.until)) seasonFail.push(l.line_id + ': ' + ref + ' out of season on ' + pickupDate);
          if (rec.introduced_on > pickupDate) seasonFail.push(l.line_id + ': ' + ref + ' not yet introduced on ' + pickupDate);
          if (rec.discontinued_on !== null && pickupDate >= rec.discontinued_on) seasonFail.push(l.line_id + ': ' + ref + ' discontinued on ' + pickupDate);
        }
      }
    }
    add('no line sold out at its store when placed (sold-out entries keep since/until)', lines, soldFail, {sold_out_entries:data.stores.reduce((n, s) => n + s.sold_out.length, 0)});
    add('no line out of season, not yet introduced or discontinued on its pickup date', seasonLines, seasonFail, {exempt_cancelled:lines - seasonLines});

    // Mixed fields against the stored source facts.
    const srcFail = [];
    for (const s of data.stores) if (s.weekly_source_id !== null) {
      counted.store_weekly++;
      if (s.weekly_source_id !== SOURCE_IDS.osm || !sources.osm) srcFail.push(s.store_id + ': weekly_source_id ' + s.weekly_source_id + ' names no stored OSM aggregate');
      else for (const p of anchors.weeklyWithin(s.weekly, sources.osm.store_ranges)) srcFail.push(s.store_id + ': ' + p);
    }
    for (const pl of data.menu.price_lists) for (const src of pl.sources) {
      counted.price_list_sources++;
      const f = sources.toast.get(pl.price_list_id + '|' + src.item_id + '|' + src.size);
      const price = (pl.items[src.item_id] || {})[src.size];
      if (!f) srcFail.push(pl.price_list_id + ' ' + src.item_id + ' ' + src.size + ': no stored price fact for this list');
      else if (f.source_id !== src.source_id) srcFail.push(pl.price_list_id + ' ' + src.item_id + ' ' + src.size + ': source_id ' + src.source_id + ', fact says ' + f.source_id);
      else if (price !== f.cents) srcFail.push(pl.price_list_id + ' ' + src.item_id + ' ' + src.size + ': price ' + price + ', source fact ' + f.cents);
    }
    for (const g of data.menu.ingredients) if (g.source_id !== null || g.fdc_id !== null) {
      counted.ingredients++;
      const f = sources.usda.get(g.fdc_id), want = f ? (g.unit === 'ml' ? f.kcal_per_100ml : f.kcal_per_100g) : undefined;
      if (g.source_id !== SOURCE_IDS.usda || !f) srcFail.push(g.ingredient_id + ': source ' + g.source_id + ' / FDC ' + g.fdc_id + ' names no stored USDA fact');
      else if (want === null) srcFail.push(g.ingredient_id + ': FDC ' + g.fdc_id + ' has no per-ml energy, so it cannot source an ml ingredient');
      else if (g.kcal_per_100 !== want) srcFail.push(g.ingredient_id + ': kcal_per_100 ' + g.kcal_per_100 + ', source fact ' + want + ' per 100 ' + g.unit);
    }
    for (const e of data.calendar) if (e.source_id !== null) {
      counted.calendar++;
      if (e.source_id !== SOURCE_IDS.opm || !sources.opm.has(e.date)) srcFail.push(e.entry_id + ': ' + e.date + ' (' + e.source_id + ') is not a stored federal holiday date');
    }
    const early = sources.osm ? Object.fromEntries(['mon', 'sat', 'sun'].map(d => {
      const open = data.stores.filter(s => s.weekly[d] !== null);
      return [d, {stores_open:open.length, stores_open_by_0600:open.filter(s => toMin(s.weekly[d].open) <= 360).length, osm_share_open_by_0600:sources.osm.weekdays.all[d].share_open_by_0600}];
    })) : null;
    add('mixed fields equal their stored source facts', Object.values(counted).reduce((a, b) => a + b, 0), srcFail, {by_kind:counted, open_by_0600:early});
    // A source kind no record cites is a gap: the mixed-field check above then passes only because nothing was compared.
    Object.assign(of, {store_weekly:data.stores.length, ingredients:data.menu.ingredients.length, calendar:data.calendar.length,
      price_list_sources:[...sources.toast.keys()].filter(k => data.menu.price_lists.some(pl => k.startsWith(pl.price_list_id + '|'))).length});
    const GAP = {store_weekly:n => 'none of the ' + n + ' stores cites ' + SOURCE_IDS.osm + ' for its weekly hours',
      price_list_sources:n => 'no price list carries a source entry for its ' + n + ' stored Toast price facts', ingredients:n => 'none of the ' + n + ' ingredients cites ' + SOURCE_IDS.usda + ' for its energy',
      calendar:n => 'none of the ' + n + ' calendar entries cites ' + SOURCE_IDS.opm};
    for (const [kind, n] of Object.entries(counted)) if (n === 0 && of[kind] > 0) gaps.push(GAP[kind](of[kind]));
    for (const pl of data.menu.price_lists) for (const item of ['itm-drip', 'itm-cold-brew']) {
      if (sources.toast.has(pl.price_list_id + '|' + item + '|M') && !pl.sources.some(s => s.item_id === item && s.size === 'M')) findings.push(pl.price_list_id + ' ' + item + ' M has a stored Toast fact but carries no source entry.');
    }

    // Amounts, taxes, totals and earned points.
    const amountFail = [];
    for (const o of data.orders) {
      const placedOn = zone.localDate(o.placed_at);
      const inForce = data.menu.price_lists.filter(p => p.effective_on <= placedOn).sort((a, b) => b.effective_on.localeCompare(a.effective_on))[0];
      if (!inForce || inForce.price_list_id !== o.price_list_id) {amountFail.push(o.order_id + ': price list ' + o.price_list_id + ' not in force on ' + placedOn); continue;}
      if (o.tax_bp !== stores.get(o.store_id).tax_bp) amountFail.push(o.order_id + ': tax rate ' + o.tax_bp + ' differs from the store rate ' + stores.get(o.store_id).tax_bp);
      let sub = 0, disc = 0, taxSum = 0, paid = 0;
      for (const l of o.lines) {
        const base = (inForce.items[l.item_id] || {})[l.size];
        if (!Number.isInteger(base)) {amountFail.push(l.line_id + ': ' + l.item_id + ' ' + l.size + ' has no price in ' + inForce.price_list_id); continue;}
        const unit = base + l.options.reduce((s, x) => s + inForce.options[x.option_id] * x.qty, 0);
        const d = l.discount ? l.discount.cents : 0;
        if (l.unit_cents !== unit || l.price_cents !== unit * l.qty || l.paid_cents !== unit * l.qty - d || l.tax_cents !== tax(l.paid_cents, o.tax_bp)) {
          amountFail.push(l.line_id + ': unit/price/paid/tax ' + [l.unit_cents, l.price_cents, l.paid_cents, l.tax_cents].join('/') + ', recomputed ' + [unit, unit * l.qty, unit * l.qty - d, tax(unit * l.qty - d, o.tax_bp)].join('/'));
        }
        sub += l.price_cents; disc += d; taxSum += l.tax_cents; paid += l.paid_cents;
      }
      const t = o.totals;
      if (t.subtotal_cents !== sub || t.discount_cents !== disc || t.tax_cents !== taxSum || t.total_cents !== paid + taxSum) amountFail.push(o.order_id + ': totals do not add up');
      if (o.points.earned !== Math.floor(paid / data.program.earn_cents_per_point)) amountFail.push(o.order_id + ': earned ' + o.points.earned + ', recomputed ' + Math.floor(paid / data.program.earn_cents_per_point));
      const redeemed = o.lines.flatMap(l => l.discount && l.discount.kind === 'reward' ? l.discount.lots : []);
      if (JSON.stringify(redeemed) !== JSON.stringify(o.points.redeemed)) amountFail.push(o.order_id + ': points.redeemed is not the concatenation of its reward lines\' lot allocations');
    }
    for (const p of data.purchases) if (p.status === 'posted' && p.scanned && p.points !== Math.floor(p.amount_cents / data.program.earn_cents_per_point)) amountFail.push(p.purchase_id + ': points ' + p.points + ' on ' + p.amount_cents + ' cents');
    add('line amounts, per-line taxes (half up), totals, earned points and redeemed allocations recomputed', data.orders.length, amountFail);

    // Lots and ledger.
    const lotFail = [], alloc = new Map(), created = new Map();
    let ledgerSum = 0;
    for (const e of data.ledger) {
      ledgerSum += e.points;
      for (const [lot, n] of e.lots) {
        alloc.set(lot, (alloc.get(lot) || 0) + n);
        if (['earned', 'bonus', 'adjusted'].includes(e.kind) && n > 0) created.set(lot, (created.get(lot) || 0) + n);
      }
    }
    let remaining = 0;
    for (const l of data.lots) {
      const p = zone.parts(l.posted_at), m = p.m + 6, y = p.y + Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1;
      const expiry = zone.atLocal(y + '-' + String(mm).padStart(2, '0') + '-' + String(zone.lastDayOfMonth(y, mm)).padStart(2, '0'), '23:59:59');
      if (ms(l.expires_at) !== expiry) lotFail.push(l.lot_id + ': expires ' + l.expires_at + ', rule gives ' + zone.iso(expiry));
      if ((alloc.get(l.lot_id) || 0) !== l.remaining) lotFail.push(l.lot_id + ': remaining ' + l.remaining + ', allocations sum to ' + (alloc.get(l.lot_id) || 0));
      if ((created.get(l.lot_id) || 0) !== l.points) lotFail.push(l.lot_id + ': points ' + l.points + ', posted allocations sum to ' + (created.get(l.lot_id) || 0));
      remaining += l.remaining;
    }
    if (ledgerSum !== remaining - data.deficit) lotFail.push('ledger points sum to ' + ledgerSum + ', lots hold ' + remaining + ' less deficit ' + data.deficit);
    add('lot expiry (end of the sixth month after posting), lot and ledger sums', data.lots.length + data.ledger.length, lotFail, {deficit:data.deficit});

    // Gift-card running balances.
    const cardFail = [], running = new Map();
    const order = [...data.card_txns].sort((a, b) => c.suffix(a.txn_id) - c.suffix(b.txn_id));
    let last = -Infinity;
    for (const t of order) {
      const before = running.get(t.gift_card_id) || 0, after = t.status === 'posted' ? before + t.cents : before;
      if (t.status === 'declined' && t.cents !== 0) cardFail.push(t.txn_id + ': declined with ' + t.cents + ' cents');
      if (t.balance_after !== after) cardFail.push(t.txn_id + ': balance_after ' + t.balance_after + ', running balance ' + after);
      if (ms(t.at) < last) cardFail.push(t.txn_id + ': dated before the transaction preceding it');
      last = Math.max(last, ms(t.at));
      running.set(t.gift_card_id, after);
    }
    for (const g of data.gift_cards) if ((running.get(g.gift_card_id) || 0) !== g.balance_cents) cardFail.push(g.gift_card_id + ': balance ' + g.balance_cents + ', transactions give ' + (running.get(g.gift_card_id) || 0));
    for (const o of data.orders) if (o.tender.kind === 'gift_card' && o.totals.total_cents > 0) {
      const debit = data.card_txns.find(t => t.kind === 'order' && t.ref === o.order_id && t.status === 'posted');
      if (!debit || debit.cents !== -o.totals.total_cents) cardFail.push(o.order_id + ': no posted order debit of ' + o.totals.total_cents + ' on ' + o.tender.gift_card_id);
    }
    add('gift-card running balances and order debits recomputed', data.card_txns.length, cardFail, {cards:data.gift_cards.length});

  } catch (e) {add('history checks completed', 0, ['stopped on a malformed seed: ' + e.message]);}
  const failed = checks.filter(x => !x.passed).length;
  return {label, clock, passed:failed === 0, failed_checks:failed, checks, findings, mixed_fields_checked:counted, mixed_fields_of:of, source_gaps:gaps};
}

function main(argv) {
  const arg = k => {const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null;};
  const seedPath = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--'))) || path.join(root, 'data/default-seed.json');
  if (!fs.existsSync(seedPath)) {console.error('No seed at ' + rel(seedPath) + '.'); return 1;}
  const clock = arg('--clock') || readJson(path.join(root, 'fixtures/clock.json')).initial_time;
  const r = checkSeed(readJson(seedPath), {clock, label:rel(seedPath)});
  for (const x of r.checks) console.log((x.passed ? 'PASS ' : 'FAIL ') + x.name + ': ' + x.checked + ' checked' + (x.failed ? ', ' + x.failed + ' failed: ' + x.failures.slice(0, 5).join('; ') : ''));
  for (const f of r.findings) console.log('NOTE ' + f);
  for (const g of r.source_gaps) console.log('SOURCE GAP ' + g);
  console.log((r.passed ? 'PASS' : 'FAIL') + ' ' + r.label + ' at ' + clock + ': ' + (r.checks.length - r.failed_checks) + '/' + r.checks.length + ' checks; mixed fields cited ' +
    Object.keys(r.mixed_fields_checked).map(k => k + ' ' + r.mixed_fields_checked[k] + ' of ' + r.mixed_fields_of[k]).join(', ') + (r.source_gaps.length ? '; ' + r.source_gaps.length + ' source gap(s)' : ''));
  if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(r, null, 1) + '\n');
  return r.passed ? 0 : 1;
}
module.exports = {checkSeed, loadSources, hoursIndex};
if (require.main === module) process.exitCode = main(process.argv.slice(2));
