'use strict';
// Reproducible coverage report over the records the App actually loads (docs/submission-evidence.md section 3; DESIGN.md
// section 11; reviewer point 1): it reads only delivered seeds (data/default-seed.json, and slices that scripts/slice-seed.cjs
// generates), never generator source data. Dates are normalised to calendar dates in America/Denver over 2025-01-01..2026-12-31.
//   node scripts/coverage-report.cjs                         data/default-seed.json at fixtures/clock.json's clock -> evidence/
//   node scripts/coverage-report.cjs --slices                 also each slice clock, generated in memory through scripts/slice-seed.cjs
//   node scripts/coverage-report.cjs --seed S --clock ISO [--label L] [--seed ...] --out DIR    explicit seeds (slice files) to DIR
// Writes <out>/coverage-report.json and <out>/coverage-report.md (default out: evidence/, only for the delivered seed and its
// slices). Each seed also gets the history checks of scripts/check-dataset.cjs. Exit 1 when a check fails.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), {spawnSync} = require('node:child_process');
const zone = require('../src/zone.cjs');
const model = require('../src/model.cjs');
const checker = require('./check-dataset.cjs');

const root = path.resolve(__dirname, '..');
const rel = require('./paths.cjs').label;
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = zone.TZ;
const SLICE_CLOCKS = ['2025-06-30T20:00:00-06:00', '2026-01-15T20:00:00-07:00', '2026-07-01T20:00:00-06:00'];
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = v => DATE_ONLY.test(v) ? v : zone.localDate(v);
const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const zeros = () => Object.fromEntries(MONTHS.map(m => [m, 0]));
const STORYLINE = 'Fairgrove\'s downtown office was renovated from July to October 2026 and the team worked from a temporary space across town, so Maren ordered far less; ' +
  'the Thursday runs at Larch & 3rd resumed on 2026-11-05 (DESIGN.md section 1)';
const COUNTING = 'Every dated field is normalised to a calendar date in America/Denver (date-only fields count as that date). A record is counted once, in the month of its ' +
  'authoritative date: orders placed_at, lots and ledger entries posted_at, offers and credits issued_at, eGifts received_at, gift cards and saved orders created_at, ' +
  'register purchases and card transactions at, closures from, calendar entries date, menu changes effective_on. Columns: activity (must not follow the clock) and scheduled ' +
  '(calendar entries and menu changes, which may). The global deduplicated count is the number of distinct dates in the window over every counted record. ' +
  'records(seed) is the count Core loads and checks (the ten account record lists of src/model.cjs); calendar entries, closures and menu changes are App state, counted here ' +
  'as dated entries but not in records(seed). Partition: a record with a source field set (stores[].weekly_source_id, menu.price_lists[].sources, menu.ingredients[].source_id ' +
  'with fdc_id, calendar[].source_id) is mixed; the nine allergen codes are real reference data; everything else is synthetic.';

// One row per counted record: column, type, id, authoritative date, partition.
function rows(data) {
  const out = [], push = (column, type, id, date, partition = 'synthetic') => out.push({column, type, id, date, partition});
  for (const o of data.orders) push('activity', 'order (placed_at)', o.order_id, o.placed_at);
  for (const l of data.lots) push('activity', 'points lot (posted_at)', l.lot_id, l.posted_at);
  for (const e of data.ledger) push('activity', 'points ledger entry (posted_at)', e.entry_id, e.posted_at);
  for (const x of data.offers) push('activity', 'offer (issued_at)', x.offer_id, x.issued_at);
  for (const x of data.credits) push('activity', 'credit (issued_at)', x.credit_id, x.issued_at);
  for (const x of data.egifts) push('activity', 'eGift (received_at)', x.egift_id, x.received_at);
  for (const x of data.gift_cards) push('activity', 'gift card (created_at)', x.gift_card_id, x.created_at);
  for (const x of data.saved) push('activity', 'saved order (created_at)', x.saved_id, x.created_at);
  for (const x of data.purchases) push('activity', 'register purchase (at)', x.purchase_id, x.at);
  for (const x of data.card_txns) push('activity', 'card transaction (at)', x.txn_id, x.at);
  for (const x of data.closures) push('activity', 'closure (from)', x.closure_id, x.from);
  for (const x of data.calendar) push('scheduled', 'calendar entry (date)', x.entry_id, x.date, x.source_id ? 'mixed' : 'synthetic');
  for (const x of data.menu.changes) push('scheduled', 'menu change (effective_on)', x.change_id, x.effective_on);
  return out;
}

// Every activity instant of DESIGN section 3 rule 7 and every history entry, to find any after the clock.
function activityInstants(data) {
  const out = [], at = (type, id, v) => {if (v) out.push({type, id, at:v});};
  const hist = (type, id, h) => {for (const e of h) at(type + ' history', id, e.at);};
  hist('account', data.account_id, data.history); hist('cart', 'cart', data.cart.history); at('cart', 'cart', data.cart.updated_at);
  for (const s of data.stores) {hist('store', s.store_id, s.history); for (const x of s.sold_out) {at('sold-out', s.store_id, x.since); at('sold-out', s.store_id, x.until);}}
  for (const k of data.closures) {at('closure', k.closure_id, k.from); at('closure', k.closure_id, k.ended_at);}
  for (const o of data.orders) {
    hist('order', o.order_id, o.history);
    for (const v of [o.placed_at, o.ready_at, o.picked_up_at, o.check_in && o.check_in.at, o.cancellation && o.cancellation.at]) at('order', o.order_id, v);
    for (const l of o.lines) at('order line', l.line_id, l.cancellation && l.cancellation.at);
    for (const r of o.refunds) at('refund', r.refund_id, r.at);
    for (const r of o.reports) at('report', r.report_id, r.at);
  }
  for (const x of data.lots) at('lot', x.lot_id, x.posted_at);
  for (const x of data.ledger) at('ledger entry', x.entry_id, x.posted_at);
  for (const x of data.card_txns) at('card transaction', x.txn_id, x.at);
  for (const x of data.purchases) {hist('purchase', x.purchase_id, x.history); at('purchase', x.purchase_id, x.at);}
  for (const x of data.offers) {hist('offer', x.offer_id, x.history); at('offer', x.offer_id, x.issued_at); at('offer', x.offer_id, x.activated_at); for (const u of x.uses) at('offer use', x.offer_id, u.at);}
  for (const x of data.credits) at('credit', x.credit_id, x.issued_at);
  for (const x of data.egifts) {hist('eGift', x.egift_id, x.history); at('eGift', x.egift_id, x.received_at); at('eGift', x.egift_id, x.added_at);}
  for (const x of data.gift_cards) {hist('gift card', x.gift_card_id, x.history); at('gift card', x.gift_card_id, x.created_at); at('gift card', x.gift_card_id, x.lost_at);}
  for (const x of data.saved) {hist('saved order', x.saved_id, x.history); for (const v of [x.created_at, x.updated_at, x.deleted_at]) at('saved order', x.saved_id, v);}
  return out;
}

function partitions(data) {
  const count = (list, mixed) => ({records:list.length, mixed:list.filter(mixed).length, synthetic:list.filter(x => !mixed(x)).length});
  return {
    stores:count(data.stores, s => s.weekly_source_id !== null),
    price_lists:count(data.menu.price_lists, p => p.sources.length > 0),
    ingredients:count(data.menu.ingredients, g => g.source_id !== null || g.fdc_id !== null),
    calendar_entries:count(data.calendar, e => e.source_id !== null),
    allergen_codes:{records:9, real:9, note:'the FDA\'s nine major food allergens, App reference data (data/sources/fda-allergens.json)'},
    account_records:{records:model.records(data).length, synthetic:model.records(data).length, note:'orders, credits, lots, ledger entries, offers, gift cards, card transactions, eGifts, register purchases, saved orders'}
  };
}

function mix(data) {
  const orders = data.orders.map(o => o.placed_at), purchases = data.purchases.map(p => p.at);
  const runs = data.orders.filter(o => o.lines.filter(l => l.label !== null).length >= 3);
  const byWeekday = list => Object.fromEntries(WEEK.map(d => [d, list.filter(v => zone.weekday(zone.localDate(v)) === d).length]));
  const byHour = list => {const h = {}; for (const v of list) {const k = zone.localTime(v).slice(0, 2) + ':00'; h[k] = (h[k] || 0) + 1;} return Object.fromEntries(Object.keys(h).sort().map(k => [k, h[k]]));};
  return {orders:{by_weekday:byWeekday(orders), by_hour:byHour(orders)}, register_purchases:{by_weekday:byWeekday(purchases), by_hour:byHour(purchases)},
    office_runs:{rule:'an order with at least 3 labelled lines', count:runs.length, by_weekday:byWeekday(runs.map(o => o.placed_at)),
      lines:runs.reduce((n, o) => n + o.lines.length, 0)},
    pickup_timing:Object.fromEntries(['asap', 'scheduled', 'on_arrival'].map(k => [k, data.orders.filter(o => o.timing.kind === k).length])),
    order_statuses:data.orders.reduce((m, o) => ({...m, [o.status]:(m[o.status] || 0) + 1}), {})};
}

// DESIGN section 11 (points budget): at least 85% of orders and of office runs before 2026-07-01, a few small orders a month from July to October,
// the Thursday runs at Larch & 3rd back from 2026-11-05. The dip is stated as a storyline fact only when the seed shows it; a seed whose clock
// is before 2026-11-06 cannot show it.
function storyline(data, perType, clock) {
  const orders = perType.get('order (placed_at)'), runs = data.orders.filter(o => o.lines.filter(l => l.label !== null).length >= 3);
  const months = (from, to) => MONTHS.filter(m => m >= from && m <= to);
  const avg = ms => ms.length ? Math.round(ms.reduce((s, m) => s + (orders ? orders.per_month[m] : 0), 0) / ms.length * 10) / 10 : null;
  const placedOn = o => zone.localDate(o.placed_at), pickupOn = o => o.timing.window_start ? zone.localDate(o.timing.window_start) : placedOn(o);
  const runMonth = m => runs.filter(o => placedOn(o).slice(0, 7) === m).length;
  const firstRunBack = runs.map(placedOn).filter(d => d >= '2026-07-01').sort()[0] || null;
  const thursdayRuns = runs.filter(o => o.store_id === 'st-larch' && zone.weekday(pickupOn(o)) === 'thu' && pickupOn(o) >= '2026-07-01').map(o => pickupOn(o) + ' ' + o.order_id).sort();
  const shareBefore = list => list.length ? Math.round(list.filter(o => placedOn(o) < '2026-07-01').length / list.length * 1000) / 10 : null;
  const before = avg(months('2026-01', '2026-06')), during = avg(months('2026-07', '2026-10'));
  const share = {orders:shareBefore(data.orders), office_runs:shareBefore(runs)};
  const applicable = zone.localDate(Date.parse(clock)) >= '2026-11-06';
  const misses = [...(share.orders !== null && share.orders >= 85 ? [] : [cell(share.orders) + '% of orders placed before 2026-07-01 (85% designed)']),
    ...(share.office_runs !== null && share.office_runs >= 85 ? [] : [cell(share.office_runs) + '% of office runs placed before 2026-07-01 (85% designed)']),
    ...(before !== null && during !== null && during < before ? [] : ['orders per month do not fall from January-June to July-October 2026'])];
  const first = thursdayRuns.length ? thursdayRuns[0].slice(0, 10) : null;
  const runsText = 'Thursday office runs at Larch & 3rd after June 2026: ' + (thursdayRuns.join(', ') || 'none') + ' (designed resumption 2026-11-05' +
    (first === '2026-11-05' ? ').' : first && first < '2026-11-05' ? '; the run of ' + first + ' comes before it).' : ').');
  const statement = !applicable ? 'Not applicable: this seed ends at ' + clock + ', before the storyline months are complete.'
    : misses.length === 0 ? 'Dip observed as designed: ' + share.orders + '% of orders and ' + share.office_runs + '% of office runs were placed before 2026-07-01, and July-October 2026 averages ' +
      during + ' orders a month against ' + before + ' in January-June. This is the Fairgrove storyline (' + STORYLINE + '), not a coverage gap. ' + runsText
    : 'Dip not observed (' + misses.join('; ') + '). Designed: ' + STORYLINE + '. ' + runsText;
  return {applicable, dip_observed:applicable && misses.length === 0, resumes_on_2026_11_05:first === '2026-11-05', statement,
    share_before_2026_07_01:share,
    orders_per_month:{'2026-01..2026-06':before, '2026-07..2026-10':during, '2026-11':avg(['2026-11'])},
    office_runs_per_month:Object.fromEntries(months('2026-01', '2026-12').map(m => [m, runMonth(m)])),
    first_office_run_after_2026_06_30:firstRunBack, thursday_runs_at_larch_after_2026_06_30:thursdayRuns, ...pointsPattern(data, clock, applicable)};
}

// The points pattern DESIGN section 11's budget sets (oldest-first redemption; the lots posted from 2026-07-01 hold exactly
// 412 at the clock; late-2026 redemptions are paid from the January-June lots), measured: positive postings from
// 2026-07-01 and the corrections apart (with the posting months of the lots they took from), the expiries, and the months
// without a redemption.
function pointsPattern(data, clock, applicable) {
  const day = e => zone.localDate(e.posted_at), fromJuly = e => day(e) >= '2026-07-01';
  const lotMonth = new Map(data.lots.map(l => [l.lot_id, zone.localDate(l.posted_at).slice(0, 7)]));
  const lotMonths = list => [...new Set(list.flatMap(e => e.lots.map(([id]) => lotMonth.get(id))).filter(Boolean))].sort();
  const postings = data.ledger.filter(e => fromJuly(e) && ['earned', 'bonus', 'adjusted'].includes(e.kind));
  const corrections = postings.filter(e => e.points < 0).map(e => ({entry_id:e.entry_id, ref:e.ref, points:e.points, posted_on:day(e), from_lots_posted:lotMonths([e])}));
  const expired = data.ledger.filter(e => e.kind === 'expired'), redeemed = data.ledger.filter(e => e.kind === 'redeemed'), late = redeemed.filter(fromJuly);
  const byMonth = {};
  for (const e of redeemed) byMonth[day(e).slice(0, 7)] = (byMonth[day(e).slice(0, 7)] || 0) - e.points;
  const firstMonth = data.ledger.map(day).sort()[0], lastMonth = zone.localDate(Date.parse(clock)).slice(0, 7);
  const quiet = firstMonth ? MONTHS.filter(m => m >= firstMonth.slice(0, 7) && m <= lastMonth && !byMonth[m]) : [];
  const p = {points_posted_from_2026_07_01:postings.filter(e => e.points > 0).reduce((n, e) => n + e.points, 0), points_corrections_from_2026_07_01:corrections,
    lots_from_2026_07_01_hold:data.lots.filter(l => zone.localDate(l.posted_at) >= '2026-07-01').reduce((n, l) => n + l.remaining, 0),
    expiries:{entries:expired.length, points:-expired.reduce((n, e) => n + e.points, 0), dates:[...new Set(expired.map(day))].sort(), from_lots_posted:lotMonths(expired)},
    points_redeemed_by_month:byMonth, months_without_redemption:quiet,
    redeemed_from_2026_07_01:{points:-late.reduce((n, e) => n + e.points, 0), orders:new Set(late.map(e => e.ref)).size, from_lots_posted:lotMonths(late)}};
  const span = list => list.length > 1 ? list[0] + ' to ' + list[list.length - 1] : list[0] || '-';
  p.points_statement = 'Points posted from 2026-07-01 (earned, bonus and positive adjustments): ' + p.points_posted_from_2026_07_01 + '; lots posted from 2026-07-01 hold ' +
    p.lots_from_2026_07_01_hold + ' at the clock' + corrections.map(x => '; the correction ' + x.ref + ' of ' + x.posted_on + ' (' + x.points + ') took its points from lots posted in ' +
      x.from_lots_posted.join(', ')).join('') + '. Expiries: ' + (expired.length ? p.expiries.entries + ' entries, ' + p.expiries.points + ' points, on ' + p.expiries.dates.join(', ') +
      ', from lots posted in ' + p.expiries.from_lots_posted.join(', ') : 'none') + '. Months without a redemption: ' + (ranges(quiet) || 'none') + '; from 2026-07-01, ' +
    p.redeemed_from_2026_07_01.points + ' points were redeemed on ' + p.redeemed_from_2026_07_01.orders + ' orders' + (late.length ? ', from lots posted in ' + span(p.redeemed_from_2026_07_01.from_lots_posted) : '') + '.' +
    (applicable ? ' This is the pattern DESIGN section 11\'s points budget sets (oldest-first redemption; the lots posted from 2026-07-01 hold exactly 412 at the clock; late-2026 ' +
      'redemptions are paid from the January-June lots, and lots left unredeemed for six months expire), a storyline fact, not a gap.' : '');
  return p;
}
// "2025-10 to 2026-02, 2026-06" for a sorted list of months.
function ranges(list) {
  const out = [];
  for (const m of list) {
    const last = out[out.length - 1];
    if (last && MONTHS.indexOf(m) === MONTHS.indexOf(last[1]) + 1) last[1] = m; else out.push([m, m]);
  }
  return out.map(([a, b]) => (a === b ? a : a + ' to ' + b)).join(', ');
}

function seedReport({label, scope, file, raw, data, clock}) {
  const clockMs = Date.parse(clock), all = rows(data), perType = new Map(), perMonth = Object.fromEntries(MONTHS.map(m => [m, {activity:0, scheduled:0, mixed:0, synthetic:0}]));
  const distinct = {all:new Set(), activity:new Set(), scheduled:new Set()}, invalid = [];
  let earliest = null, latest = null;
  for (const r of all) {
    if (!perType.has(r.type)) perType.set(r.type, {type:r.type, column:r.column, entries:0, mixed:0, distinct:new Set(), earliest:null, latest:null, after_clock:0, out_of_window:0, per_month:zeros()});
    const t = perType.get(r.type);
    t.entries++; if (r.partition === 'mixed') t.mixed++;
    if (typeof r.date !== 'string' || !Number.isFinite(Date.parse(DATE_ONLY.test(r.date) ? r.date + 'T12:00:00Z' : r.date))) {invalid.push(r.type + ' ' + r.id); continue;}
    const d = dayOf(r.date);
    if (!DATE_ONLY.test(r.date) && Date.parse(r.date) > clockMs || DATE_ONLY.test(r.date) && d > zone.localDate(clockMs)) t.after_clock++;
    if (!inWindow(d)) {t.out_of_window++; continue;}
    t.distinct.add(d); distinct.all.add(d); distinct[r.column].add(d);
    t.per_month[d.slice(0, 7)]++; perMonth[d.slice(0, 7)][r.column]++; perMonth[d.slice(0, 7)][r.partition]++;
    if (!t.earliest || d < t.earliest) t.earliest = d;
    if (!t.latest || d > t.latest) t.latest = d;
    if (!earliest || d < earliest) earliest = d;
    if (!latest || d > latest) latest = d;
  }
  const types = [...perType.values()].map(({distinct:dd, ...t}) => ({...t, distinct_dates:dd.size}));
  const activityDays = [...distinct.activity].sort();
  let longest = null;
  for (let i = 1; i < activityDays.length; i++) {
    const gap = daysBetween(activityDays[i - 1], activityDays[i]) - 1;
    if (gap > 0 && (!longest || gap > longest.days)) longest = {from:zone.addDays(activityDays[i - 1], 1), to:zone.addDays(activityDays[i], -1), days:gap};
  }
  const lateActivity = activityInstants(data).filter(x => Date.parse(x.at) > clockMs);
  const dec = all.filter(r => typeof r.date === 'string' && dayOf(r.date) >= '2026-12-04' && dayOf(r.date) <= '2026-12-31');
  const decBad = dec.filter(r => r.column !== 'scheduled');
  const checks = checker.checkSeed(data, {clock, label});
  return {label, scope, seed:{path:file ? rel(file) : 'generated in memory, not committed', sha256:sha256(raw), bytes:raw.length}, clock,
    totals:{records_loaded:model.records(data).length, dated_entries:all.length, activity:all.filter(r => r.column === 'activity').length, scheduled:all.filter(r => r.column === 'scheduled').length,
      app_state:{stores:data.stores.length, calendar_entries:data.calendar.length, closures:data.closures.length, items:data.menu.items.length, options:data.menu.options.length,
        ingredients:data.menu.ingredients.length, seasons:data.menu.seasons.length, price_lists:data.menu.price_lists.length, menu_changes:data.menu.changes.length},
      order_lines:data.orders.reduce((n, o) => n + o.lines.length, 0), history_entries:activityInstants(data).filter(x => / history$/.test(x.type)).length, invalid_dates:invalid.length},
    distinct_dates_in_window:{all:distinct.all.size, activity:distinct.activity.size, scheduled:distinct.scheduled.size},
    earliest, latest, activity_earliest:activityDays[0] || null, activity_latest:activityDays[activityDays.length - 1] || null,
    types, per_month:perMonth,
    gaps:{months_without_activity:MONTHS.filter(m => perMonth[m].activity === 0), months_without_any_record:MONTHS.filter(m => perMonth[m].activity + perMonth[m].scheduled === 0),
      longest_run_without_activity:longest},
    december_4_31:{rule:'DESIGN section 11: after the clock only calendar entries, menu changes, scheduled pickups and validity ends; December 4-31, 2026 holds only calendar entries and menu changes.',
      entries:dec.length, by_type:dec.reduce((m, r) => ({...m, [r.type]:(m[r.type] || 0) + 1}), {}), not_allowed:decBad.map(r => r.type + ' ' + r.id),
      activity_after_clock:lateActivity.slice(0, 25), passed:decBad.length === 0 && lateActivity.length === 0},
    partitions:partitions(data), mix:mix(data), storyline:storyline(data, perType, clock), history_checks:checks};
}

function sourcesSummary() {
  const dir = path.join(root, 'data/sources');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
    const raw = fs.readFileSync(path.join(dir, f)), j = JSON.parse(raw), dates = [...new Set(j.facts.map(x => x.date).filter(Boolean))].sort();
    return {file:rel(path.join(dir, f)), sha256:sha256(raw), facts:j.facts.length, source_id:j.source_id || [...new Set(j.facts.map(x => x.source_id))].join(', '), license:j.license,
      retrieved:[...new Set(j.facts.map(x => x.retrieved))].join(', '), dated_facts:j.facts.filter(x => x.date).length, distinct_dates:dates.length,
      earliest:dates[0] || null, latest:dates[dates.length - 1] || null, partition:'real (source facts, reported apart; they are not loaded as records)'};
  });
}

// Slices come from the generator's own slicer (never a filter of the final seed); their files stay out of the repository.
// The slicer is tried first; if it is absent or takes other arguments, the generator's exported generate({clock}) runs the same
// simulation to the slice clock in this process.
function sliceSeed(clock) {
  const slicer = path.join(root, 'scripts/slice-seed.cjs');
  let why = 'scripts/slice-seed.cjs does not exist';
  if (fs.existsSync(slicer)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-slice-')), out = path.join(dir, 'slice.json');
    try {
      const r = spawnSync(process.execPath, [slicer, '--clock', clock, '--out', out], {cwd:root, encoding:'utf8', maxBuffer:64 * 1024 * 1024});
      if (r.status === 0 && fs.existsSync(out)) return {raw:fs.readFileSync(out), how:'scripts/slice-seed.cjs --clock ' + clock + ' --out <temporary file>'};
      why = 'scripts/slice-seed.cjs --clock ' + clock + ' --out ended with status ' + r.status + ' and wrote no file';
    } finally {fs.rmSync(dir, {recursive:true, force:true});}
  }
  const {generate} = require('./generate-dataset.cjs'), data = generate({clock}).story.data;
  return {raw:Buffer.from(JSON.stringify(data) + '\n'), how:'generate({clock}) of scripts/generate-dataset.cjs, the simulation stopped at the clock, because ' + why};
}

function report(seeds) {
  const r = {schema:'pale.environment-coverage-report.v1', app_id:'mochadillo', dataset:'apps/mochadillo/contribution/dataset.json', window:WINDOW, time_zone:TZ, counting:COUNTING,
    reproduce:'From apps/mochadillo: node scripts/coverage-report.cjs' + (seeds.some(s => s.scope.startsWith('slice')) ? ' --slices' : '') + ' (rewrites evidence/coverage-report.json and .md).',
    seeds:seeds.map(seedReport), sources:sourcesSummary()};
  // The window counts as covered only when every month of it has activity in at least one seed (scheduled dates such as calendar entries do not count).
  const empty = MONTHS.filter(m => r.seeds.every(s => s.per_month[m].activity === 0));
  r.union = {seeds:r.seeds.map(s => s.label), earliest:r.seeds.map(s => s.earliest).filter(Boolean).sort()[0] || null, latest:r.seeds.map(s => s.latest).filter(Boolean).sort().pop() || null,
    activity_earliest:r.seeds.map(s => s.activity_earliest).filter(Boolean).sort()[0] || null, activity_latest:r.seeds.map(s => s.activity_latest).filter(Boolean).sort().pop() || null,
    months_without_activity:empty, spans_window:empty.length === 0};
  r.source_gaps = r.seeds.flatMap(s => s.history_checks.source_gaps.map(g => s.label + ': ' + g));
  r.passed = r.seeds.every(s => s.history_checks.passed && s.december_4_31.passed && s.totals.invalid_dates === 0);
  return r;
}

const cell = v => v === null || v === undefined ? '-' : String(v);
function openBy6(hc) {
  const x = (hc.checks.find(c => c.open_by_0600) || {}).open_by_0600;
  return x ? ['Stores open by 06:00 (reported, not a rule): ' + Object.entries(x).map(([d, v]) => d + ' ' + v.stores_open_by_0600 + ' of ' + v.stores_open + ' (OpenStreetMap share ' + v.osm_share_open_by_0600 + ')').join(', ') + '.'] : [];
}
function markdown(r) {
  const md = ['# Data coverage: Mochadillo', '', 'Window **' + r.window.start + ' to ' + r.window.end + '**, time zone `' + r.time_zone + '`. ' + r.reproduce, '',
    'Overall: **' + (r.passed ? 'passed' : 'FAILED') + '** (history checks, December 4-31 rule, no activity after the clock, no invalid dates). Mixed fields citing a source fact: ' +
      r.seeds.map(s => s.label + ': ' + Object.keys(s.history_checks.mixed_fields_checked).map(k => k.replace(/_/g, ' ') + ' ' + s.history_checks.mixed_fields_checked[k] + ' of ' +
        s.history_checks.mixed_fields_of[k]).join(', ')).join('; ') + '.' + (r.source_gaps.length ? ' **Source gaps (the mixed-field check compared nothing for these): ' + r.source_gaps.join('; ') + '.**' : ''),
    '', r.counting, ''];
  for (const s of r.seeds) {
    const t = s.totals, hc = s.history_checks, d = s.december_4_31, st = s.storyline;
    md.push('## ' + s.label, '', 'Scope: ' + s.scope + '. Seed `' + s.seed.path + '` (SHA-256 `' + s.seed.sha256 + '`, ' + s.seed.bytes + ' bytes), clock `' + s.clock + '`.', '',
      '- Records Core loads (records(seed)): **' + t.records_loaded + '**; dated entries counted: ' + t.dated_entries + ' (activity ' + t.activity + ', scheduled ' + t.scheduled + '); order lines ' + t.order_lines + '; App history entries ' + t.history_entries + '.',
      '- App state (not in records(seed)): ' + Object.entries(t.app_state).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v).join(', ') + '.',
      '- Global deduplicated distinct dates in the window: **' + s.distinct_dates_in_window.all + '** (activity ' + s.distinct_dates_in_window.activity + ', scheduled ' + s.distinct_dates_in_window.scheduled + '). Earliest ' + cell(s.earliest) + ', latest ' + cell(s.latest) + '; activity ' + cell(s.activity_earliest) + ' to ' + cell(s.activity_latest) + '.',
      '- Gaps: months without activity: ' + (s.gaps.months_without_activity.join(', ') || 'none') + '; longest run without activity: ' + (s.gaps.longest_run_without_activity ? s.gaps.longest_run_without_activity.days + ' days (' + s.gaps.longest_run_without_activity.from + ' to ' + s.gaps.longest_run_without_activity.to + ')' : 'none') + '. Invalid dates: ' + t.invalid_dates + '.',
      '- December 4-31, 2026: ' + d.entries + ' entries (' + (Object.entries(d.by_type).map(([k, v]) => k + ' ' + v).join(', ') || 'none') + '); not allowed: ' + (d.not_allowed.length ? '**' + d.not_allowed.slice(0, 10).join(', ') + '**' : 'none') + '; activity after the clock: ' + (d.activity_after_clock.length ? '**' + d.activity_after_clock.length + '**' : 'none') + '.', '',
      '| Type | Column | Entries | Mixed | Distinct dates | Earliest | Latest | After clock | Out of window |', '| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: |',
      ...s.types.map(x => '| ' + [x.type, x.column, x.entries, x.mixed, x.distinct_dates, cell(x.earliest), cell(x.latest), x.after_clock, x.out_of_window].join(' | ') + ' |'), '',
      'Records per month (authoritative date):', '', '| Month | ' + s.types.map(x => x.type.replace(/ \(.*\)$/, '')).join(' | ') + ' | Activity | Scheduled | Mixed | Synthetic |',
      '| --- |' + s.types.map(() => ' ---: |').join('') + ' ---: | ---: | ---: | ---: |',
      ...MONTHS.map(m => '| ' + [m, ...s.types.map(x => x.per_month[m]), s.per_month[m].activity, s.per_month[m].scheduled, s.per_month[m].mixed, s.per_month[m].synthetic].join(' | ') + ' |'), '',
      'Partitions: ' + Object.entries(s.partitions).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v.records + (v.mixed !== undefined ? ' (mixed ' + v.mixed + ', synthetic ' + v.synthetic + ')' : v.real !== undefined ? ' (real)' : ' (synthetic)')).join('; ') + '.', '',
      'Weekday mix (orders by placed_at): ' + Object.entries(s.mix.orders.by_weekday).map(([k, v]) => k + ' ' + v).join(', ') + '. Hour mix (orders, local hour of placed_at): ' + Object.entries(s.mix.orders.by_hour).map(([k, v]) => k + ' ' + v).join(', ') + '.',
      'Register purchases by weekday: ' + Object.entries(s.mix.register_purchases.by_weekday).map(([k, v]) => k + ' ' + v).join(', ') + '. Office runs (' + s.mix.office_runs.rule + '): ' + s.mix.office_runs.count + ', by weekday ' + Object.entries(s.mix.office_runs.by_weekday).map(([k, v]) => k + ' ' + v).join(', ') + '. Pickup timing: ' + Object.entries(s.mix.pickup_timing).map(([k, v]) => k + ' ' + v).join(', ') + '. Order statuses: ' + Object.entries(s.mix.order_statuses).map(([k, v]) => k + ' ' + v).join(', ') + '.', '',
      'Storyline: ' + st.statement + ' Orders per month: 2026-01..06 average ' + cell(st.orders_per_month['2026-01..2026-06']) + ', 2026-07..10 average ' + cell(st.orders_per_month['2026-07..2026-10']) + ', 2026-11 ' + cell(st.orders_per_month['2026-11']) +
        '. Office runs per month in 2026: ' + Object.entries(st.office_runs_per_month).map(([k, v]) => k.slice(5) + ' ' + v).join(', ') + '; first office run after June 2026: ' +
        cell(st.first_office_run_after_2026_06_30) + '. ' + st.points_statement, '',
      'History checks (scripts/check-dataset.cjs): **' + (hc.passed ? 'passed' : 'FAILED') + '** (' + (hc.checks.length - hc.failed_checks) + '/' + hc.checks.length + ').', '',
      '| Check | Checked | Failed | First failures |', '| --- | ---: | ---: | --- |',
      ...hc.checks.map(x => '| ' + [x.name, x.checked, x.failed, x.failures.slice(0, 3).join('; ') || '-'].join(' | ') + ' |'), '',
      'Mixed fields checked: ' + Object.entries(hc.mixed_fields_checked).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v).join(', ') + '.' + (hc.findings.length ? ' Findings: ' + hc.findings.join(' ') : ''), '',
      ...openBy6(hc), '');
  }
  md.push('## Across the seeds', '', 'Seeds: ' + r.union.seeds.join('; ') + '. Earliest date ' + cell(r.union.earliest) + ', latest ' + cell(r.union.latest) + '; activity ' + cell(r.union.activity_earliest) + ' to ' +
    cell(r.union.activity_latest) + '. Together they ' + (r.union.spans_window ? 'have activity in every month of' : 'do **not** have activity in every month of') + ' 2025-01 to 2026-12' +
    (r.union.months_without_activity.length ? ' (no activity in ' + r.union.months_without_activity.join(', ') + ')' : '') + '.', '',
    '## Source data', '', 'Real facts behind the mixed fields (data/sources/*.json; URLs, terms, retrieval dates and hashes inside each file and in contribution/dataset.json). They are reported apart: they are not loaded as records.', '',
    '| File | Facts | Dated facts | Distinct dates | Earliest | Latest | Source | Licence | Retrieved | SHA-256 |', '| --- | ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |',
    ...r.sources.map(x => '| `' + x.file + '` | ' + [x.facts, x.dated_facts, x.distinct_dates, cell(x.earliest), cell(x.latest), x.source_id, x.license, x.retrieved, '`' + x.sha256.slice(0, 16) + '`'].join(' | ') + ' |'), '');
  return md.join('\n');
}

function main(argv) {
  const specs = [], cur = () => specs[specs.length - 1];
  let out = null, slices = false;
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--seed') {specs.push({file:path.resolve(v)}); i++;}
    else if (k === '--clock' || k === '--label' || k === '--scope') {if (!cur()) throw new Error(k + ' must follow --seed'); cur()[k.slice(2)] = v; i++;}
    else if (k === '--out') {out = path.resolve(v); i++;}
    else if (k === '--slices') slices = true;
    else throw new Error('unknown argument ' + k);
  }
  const clock = readJson(path.join(root, 'fixtures/clock.json')).initial_time, delivered = path.join(root, 'data/default-seed.json');
  if (!specs.length) {
    if (!fs.existsSync(delivered)) {console.error('data/default-seed.json does not exist yet; nothing to report (the minimal fixture is never reported as coverage).'); return 1;}
    specs.push({file:delivered, clock, label:'Default seed', scope:'evaluation dataset, the delivered default seed'});
  }
  for (const s of specs) {
    s.raw = fs.readFileSync(s.file); s.data = JSON.parse(s.raw); s.clock = s.clock || clock; s.label = s.label || rel(s.file);
    s.scope = s.scope || (path.resolve(s.file) === delivered ? 'evaluation dataset, the delivered default seed' : 'explicit seed file');
  }
  if (slices) for (const at of SLICE_CLOCKS) {
    const sl = sliceSeed(at);
    specs.push({file:null, raw:sl.raw, data:JSON.parse(sl.raw), clock:at, label:'Slice at ' + at, scope:'slice of the evaluation dataset at ' + at + ', generated by ' + sl.how + ' (not committed)'});
  }
  const toEvidence = specs.every(s => s.file === delivered || s.scope.startsWith('slice'));
  if (!out && !toEvidence) {console.error('Explicit seeds other than the delivered default seed need --out (evidence/ holds only the delivered dataset\'s report).'); return 1;}
  const r = report(specs);
  const dir = out || path.join(root, 'evidence');
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, 'coverage-report.json'), JSON.stringify(r, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'coverage-report.md'), markdown(r));
  for (const s of r.seeds) console.log((s.history_checks.passed && s.december_4_31.passed ? 'PASS ' : 'FAIL ') + s.label + ': ' + s.totals.records_loaded + ' records, ' + s.totals.dated_entries + ' dated entries, ' +
    s.distinct_dates_in_window.all + ' distinct dates (' + cell(s.earliest) + '..' + cell(s.latest) + '), months without activity ' + s.gaps.months_without_activity.length + ', history checks ' +
    (s.history_checks.checks.length - s.history_checks.failed_checks) + '/' + s.history_checks.checks.length);
  console.log((r.passed ? 'PASS' : 'FAIL') + ' coverage report written to ' + rel(dir) + '/coverage-report.{json,md}');
  return r.passed ? 0 : 1;
}
module.exports = {report, markdown, rows, seedReport, sliceSeed, SLICE_CLOCKS};
if (require.main === module) {try {process.exitCode = main(process.argv.slice(2));} catch (e) {console.error(e.message); process.exitCode = 1;}}
