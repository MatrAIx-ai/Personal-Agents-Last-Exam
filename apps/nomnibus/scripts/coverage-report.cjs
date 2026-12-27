'use strict';
// Coverage report (proposal §4 "Synthetic data and assets" check; docs/submission-evidence.md §3). Counts represented dates in
// America/Chicago over 2025-01-01..2026-12-31, never file or generation dates.
//   node scripts/coverage-report.cjs [--out DIR] [--no-core]
//       the minimal fixture, the default seed with examples/schedule.json, every slice in data/slices/ with its schedule, and the
//       source data in data/; the dataset counts against the proposal's ranges; each seed loaded through real Core (env.load_seed)
//   node scripts/coverage-report.cjs --seed FILE --clock ISO [--schedule FILE] [--label L] ... [--out DIR] [--no-core]
// Writes <out>/coverage.json and <out>/coverage.md (default evidence/). Exits 1 when a seed holds activity after its clock, a staged
// event is before it or out of order, a business day lacks its schedule or day, a closure holds a record, a load fails or takes over
// 6 s, a load request is over 2 MiB, or a dataset count lies outside its range without a recorded deviation (its reason is in the report).
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const c = require('../src/common.cjs');
const cal = require('../src/calendar.cjs');
const S = require('./slice-seed.cjs');
const {root, readJson, sha256} = require('./lib.cjs');

const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/Chicago', CLIENT_TIMEOUT_MS = 6000;
const DEFAULT_CLOCK = '2026-12-02T09:00:00-06:00';
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const COLUMNS = ['activity', 'calendar', 'staged'];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const valid = v => typeof v === 'string' && (DATE_ONLY.test(v) ? c.isDate(v) : Number.isFinite(Date.parse(v)));
const dayOf = v => DATE_ONLY.test(v) ? v : c.localDate(Date.parse(v));
const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
const zeros = () => Object.fromEntries(MONTHS.map(m => [m, 0]));
const rel = S.rel;
function datesBetween(a, b) {const out = []; for (let d = a; d <= b; d = c.addDays(d, 1)) out.push(d); return out;}

// Each type is one record kind or one dated step of a record's life, read from one field. `proposal` marks the date fields
// proposal §4 lists. Columns: activity (instants that may not follow the clock), calendar (delivery, menu and policy dates that
// may), staged (the events of the schedule, by at).
const TYPES = [
  ['day', 'days[].date', 'calendar', true],
  ['schedule', 'schedules[].published_at', 'activity', true],
  ['schedule_day', 'schedules[].days[].date', 'calendar', false],
  ['selection', 'days[].selection.set_at', 'activity', true],
  ['skip', 'days[].history[] last skip entry .at (skipped days; the day stores only skipped:true)', 'activity', true],
  ['suggestion', 'days[].suggestion.set_at', 'activity', false],
  ['order', 'orders[].date', 'calendar', true],
  ['charge', 'charges[].at', 'activity', true],
  ['delivery', 'orders[].delivered_at', 'activity', true],
  ['rating', 'ratings[].rated_at and ratings[].previous[].rated_at', 'activity', true],
  ['report', 'reports[].submitted_at', 'activity', true],
  ['decision', 'reports[].decision.at (decided_at)', 'activity', true],
  ['notice', 'notices[].created_at', 'activity', true],
  ['revision', 'dishes[].revisions[].effective_date', 'calendar', true],
  ['policy', 'policies[].effective_from', 'calendar', true],
  ['policy_announced', 'policies[].announced_at', 'activity', false],
  ['cancellation', 'cancellations[].at', 'activity', false],
  ['payment', 'payments[].at', 'activity', false],
  ['profile_change', 'profile.history[].at', 'activity', false]
].map(([type, field, column, proposal]) => ({type, field, column, proposal}));
const TYPE = Object.fromEntries(TYPES.map(t => [t.type, t]));

// One row per dated entry: {type, id, value, kind}; kind breaks a type down (selection source, notice kind, day outcome, ...).
function rows(data) {
  const out = [], push = (type, id, value, kind = null) => out.push({type, id, value, kind});
  for (const d of data.days) {
    push('day', d.day_id, d.date, d.outcome ? d.outcome.status + (d.outcome.reason ? ':' + d.outcome.reason : '') : 'open');
    if (d.selection) push('selection', d.day_id, d.selection.set_at, d.selection.source);
    if (d.suggestion) push('suggestion', d.day_id, d.suggestion.set_at);
    if (d.skipped) {const h = [...d.history].reverse().find(e => /^skip/.test(e.action)); push('skip', d.day_id, h ? h.at : null);}
  }
  for (const s of data.schedules) {
    push('schedule', s.schedule_id, s.published_at, s.office_id);
    for (const x of s.days) push('schedule_day', s.schedule_id + '#' + x.date, x.date, s.office_id);
  }
  for (const o of data.orders) {
    push('order', o.order_id, o.date, o.status);
    if (o.delivered_at) push('delivery', o.order_id, o.delivered_at, Date.parse(o.delivered_at) > c.toInstant(o.date, windowEnd(data, o.office_id)) ? 'late' : 'on_time');
  }
  for (const x of data.charges) push('charge', x.charge_id, x.at, x.status);
  for (const r of data.ratings) {
    push('rating', r.rating_id, r.rated_at, 'current');
    r.previous.forEach((p, k) => push('rating', r.rating_id + '#previous' + k, p.rated_at, 'previous'));
  }
  for (const r of data.reports) {
    push('report', r.report_id, r.submitted_at, r.kind + ':' + r.request);
    if (r.decision) push('decision', r.report_id, r.decision.at, r.decision.kind);
  }
  for (const n of data.notices) push('notice', n.notice_id, n.created_at, n.kind);
  for (const d of data.dishes) d.revisions.forEach((r, k) => push('revision', d.dish_id + '#' + k, r.effective_date, k ? 'revised' : 'first'));
  for (const p of data.policies) {push('policy', p.policy_id, p.effective_from, p.subsidy.type); push('policy_announced', p.policy_id, p.announced_at);}
  for (const x of data.cancellations) push('cancellation', x.cancellation_id, x.at, x.dish_ids.length ? 'dishes' : 'restaurant');
  for (const x of data.payments) push('payment', x.payment_id, x.at);
  data.profile.history.forEach((h, k) => push('profile_change', 'profile#' + k, h.at));
  return out;
}
const windowEnd = (data, officeId) => {const o = data.offices.find(x => x.office_id === officeId); return o ? o.window.end : '23:59';};

// Every instant DESIGN §12 says cannot follow the clock: the activity rows, stored cutoffs, declines and every history entry.
function afterClock(data, all, clockMs) {
  const v = [], late = (type, id, at) => {if (valid(at) && !DATE_ONLY.test(at) && Date.parse(at) > clockMs) v.push({type, id, at});};
  for (const r of all) if (TYPE[r.type] && TYPE[r.type].column === 'activity') late(r.type, r.id, r.value);
  for (const d of data.days) {if (d.outcome) late('stored cutoff', d.day_id, d.cutoff_at); for (const h of d.history) late('day history', d.day_id, h.at);}
  for (const o of data.orders) {for (const h of o.history) late('order history', o.order_id, h.at); if (o.previous) late('order previous', o.order_id, o.previous.at);}
  for (const x of data.charges) if (x.declined) late('charge declined', x.charge_id, x.declined.at);
  const seen = new Set();
  return v.filter(x => {const k = x.type + '|' + x.id + '|' + x.at; return seen.has(k) ? false : seen.add(k);});
}

// Policy versions with the staged ones (company.policy_changed), completed as DESIGN §1.2 says, so closures can be read by date.
function policiesWith(data, events) {
  const list = c.copy(data.policies);
  for (const e of events) {
    if (e.operation !== c.PREFIX + 'company.policy_changed') continue;
    const p = e.payload, before = cal.policyOn({policies:list}, c.addDays(p.effective_from, -1)) || {};
    list.push({...c.copy(before), ...c.copy(p), closures:p.closures || (before.closures || []).filter(d => d >= p.effective_from)});
  }
  return list;
}
// Gaps over the seed with its schedule: per office, the business days of the scheduled span without a schedule day; her business
// days without a day record; and records on closures (expected empty).
function gaps(data, events, monthsActivity) {
  const policies = {policies:policiesWith(data, events)}, business = d => cal.isBusinessDay(policies, d);
  const window = datesBetween(WINDOW.start, WINDOW.end), closures = window.filter(d => c.isWeekday(d) && cal.isClosed(policies, d));
  const staged = events.filter(e => e.operation === c.PREFIX + 'schedule.published').map(e => ({office_id:e.payload.office_id, days:e.payload.days}));
  const schedule = {};
  for (const o of data.offices) {
    const dates = new Set([...data.schedules, ...staged].filter(s => s.office_id === o.office_id).flatMap(s => s.days.map(x => x.date)));
    const sorted = [...dates].sort(), first = sorted[0] || null, last = sorted[sorted.length - 1] || null;
    const span = first ? datesBetween(first, last) : [];
    schedule[o.office_id] = {first, last, business_days_in_window:window.filter(business).length, scheduled_business_days_in_window:sorted.filter(d => inWindow(d) && business(d)).length,
      missing_business_days:span.filter(d => business(d) && !dates.has(d)), closures_scheduled:sorted.filter(d => c.isWeekday(d) && !business(d))};
  }
  const dayDates = new Set(data.days.map(d => d.date)), sortedDays = [...dayDates].sort();
  const span = sortedDays.length ? datesBetween(sortedDays[0], sortedDays[sortedDays.length - 1]) : [];
  const onClosures = (list, key) => list.filter(x => c.isWeekday(x[key]) && !business(x[key])).map(x => x[key]);
  return {closures, closures_in_window:closures.length,
    schedule, days:{first:sortedDays[0] || null, last:sortedDays[sortedDays.length - 1] || null, missing_business_days:span.filter(d => business(d) && !dayDates.has(d)),
      days_on_closures:onClosures(data.days, 'date'), orders_on_closures:onClosures(data.orders, 'date')},
    months_without_activity:MONTHS.filter(m => monthsActivity[m] === 0)};
}
const gapsPassed = g => Object.values(g.schedule).every(o => !o.missing_business_days.length && !o.closures_scheduled.length) &&
  !g.days.missing_business_days.length && !g.days.days_on_closures.length && !g.days.orders_on_closures.length;

// Provenance per record kind (proposal §4: ingredients mixed, the BLS index real, everything else synthetic).
const SYNTHETIC_KINDS = ['components', 'restaurants', 'dishes', 'policies', 'schedules', 'cancellations', 'cards', 'days', 'orders', 'charges', 'payments', 'reports', 'ratings', 'notices'];
function provenance(data) {
  const real = data.ingredients.filter(i => i.fdc_id !== null && i.kcal_per_100g !== null).length;
  return [
    {kind:'ingredients', partition:'mixed', records:real, basis:'fdc_id and kcal_per_100g from USDA FoodData Central (real); contains, may_contain and flags set by the rules in data/allergen-rules.json from the FDA list'},
    {kind:'ingredients without an FDC match', partition:'synthetic', records:data.ingredients.length - real, basis:'no FoodData Central food; flags by the same rules'},
    ...SYNTHETIC_KINDS.map(k => ({kind:k, partition:'synthetic', records:data[k].length,
      basis:k === 'dishes' ? 'names, descriptions and recipes drafted from FNDDS templates; prices invented, their monthly trend follows the BLS index' :
        k === 'policies' ? 'the proposal\'s four policies; closures follow the US federal calendar' : 'generated (scripts/generate-dataset.cjs); no public source holds an employee\'s lunches'})),
    {kind:'employee and profile', partition:'synthetic', records:1 + data.profile.history.length, basis:'invented person, .example address'}
  ];
}

function seedReport({label, scope, seed, clock, schedule = null}) {
  const data = seed.json, clockMs = Date.parse(clock), events = schedule ? S.eventsOf(schedule.json) : [], invalid = [];
  const all = rows(data);
  for (const e of events) {
    const p = e.payload || {}, kind = p.kind || p.action || null;
    all.push({type:'event:' + String(e.operation).replace(c.PREFIX, '') + (kind ? ':' + kind : ''), id:e.event_id, value:e.at, kind:null, staged:true});
  }
  const blank = def => ({type:def.type, field:def.field, column:def.column, proposal_date_field:def.proposal, entries:0, distinct:new Set(), earliest:null, latest:null,
    after_clock:0, out_of_window:0, kinds:{}, per_month:zeros()});
  const types = new Map(TYPES.map(def => [def.type, blank(def)])), perMonth = Object.fromEntries(MONTHS.map(m => [m, Object.fromEntries(COLUMNS.map(k => [k, 0]))]));
  const distinct = Object.fromEntries(['all', ...COLUMNS].map(k => [k, new Set()]));
  const span = {all:[null, null], activity:[null, null], calendar:[null, null], staged:[null, null]};
  const widen = (k, d) => {if (!span[k][0] || d < span[k][0]) span[k][0] = d; if (!span[k][1] || d > span[k][1]) span[k][1] = d;};
  for (const r of all) {
    const def = TYPE[r.type] || {type:r.type, field:'at', column:'staged', proposal:false};
    if (!types.has(r.type)) types.set(r.type, blank(def));
    const t = types.get(r.type);
    t.entries++;
    if (r.kind) t.kinds[r.kind] = (t.kinds[r.kind] || 0) + 1;
    if (!valid(r.value)) {invalid.push({type:r.type, id:r.id, value:r.value === undefined ? null : r.value}); continue;}
    const d = dayOf(r.value);
    if (!DATE_ONLY.test(r.value) && Date.parse(r.value) > clockMs) t.after_clock++;
    if (!inWindow(d)) {t.out_of_window++; continue;}
    t.distinct.add(d); distinct.all.add(d); distinct[def.column].add(d);
    t.per_month[d.slice(0, 7)]++; perMonth[d.slice(0, 7)][def.column]++;
    if (!t.earliest || d < t.earliest) t.earliest = d;
    if (!t.latest || d > t.latest) t.latest = d;
    widen('all', d); widen(def.column, d);
  }
  const order = [...TYPES.map(t => t.type)];
  const typeRows = [...types.values()].sort((a, b) => COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) || (order.indexOf(a.type) + 1 || 99) - (order.indexOf(b.type) + 1 || 99) || a.type.localeCompare(b.type))
    .map(({distinct:dd, ...t}) => ({...t, distinct_dates:dd.size}));
  const violations = afterClock(data, all.filter(r => !r.staged), clockMs);
  const early = events.filter(e => valid(e.at) && Date.parse(e.at) < clockMs).map(e => ({event_id:e.event_id, operation:e.operation, at:e.at}));
  const unordered = events.filter((e, i) => i && Date.parse(e.at) < Date.parse(events[i - 1].at)).map(e => e.event_id);
  const g = gaps(data, events, Object.fromEntries(MONTHS.map(m => [m, perMonth[m].activity])));
  let plugin = null;
  try {plugin = S.app().plugin;} catch {}
  return {
    label, scope, seed:{path:seed.path, sha256:seed.sha256, bytes:seed.bytes}, clock,
    schedule:schedule ? {path:schedule.path, sha256:schedule.sha256, bytes:schedule.bytes, events:events.length, note:schedule.json.note || null} : null,
    totals:{records:plugin ? plugin.records(data).length : null, objects:plugin ? plugin.objects(data).length : null, dated_entries:all.length,
      activity:all.filter(r => !r.staged && TYPE[r.type].column === 'activity').length, calendar:all.filter(r => !r.staged && TYPE[r.type].column === 'calendar').length,
      staged:events.length, out_of_window:typeRows.reduce((s, t) => s + t.out_of_window, 0), invalid_dates:invalid.length},
    distinct_dates_in_window:Object.fromEntries(Object.entries(distinct).map(([k, v]) => [k, v.size])),
    earliest:span.all[0], latest:span.all[1], spans:Object.fromEntries(COLUMNS.map(k => [k, span[k]])),
    types:typeRows, per_month:perMonth, gaps:g, provenance:provenance(data), invalid_dates:invalid.slice(0, 50), dates:[...distinct.all].sort(),
    checks:{
      activity_not_after_clock:{passed:!violations.length, count:violations.length, violations:violations.slice(0, 50)},
      staged_events_not_before_clock:{passed:!early.length, violations:early},
      staged_events_in_at_order:{passed:!unordered.length, violations:unordered},
      no_invalid_dates:{passed:!invalid.length, count:invalid.length},
      gaps_only_closures:{passed:gapsPassed(g)}
    }
  };
}

// Source data in data/: the catalog (synthetic; revisions dated by effective_date), the ingredient table (mixed), the extracted public
// facts (real; the BLS index by month, 2025-10 filled), and the allergen rules (FDA codes, our rules).
function sourceReport() {
  const out = [], at = p => path.join(root, p);
  const add = (p, description, partition, records, extra = {}) => {
    const raw = fs.readFileSync(at(p));
    out.push({source:rel(at(p)), description, partition, sha256:sha256(raw), bytes:raw.length, records, ...extra});
  };
  if (fs.existsSync(at('data/catalog.json'))) {
    const j = readJson(at('data/catalog.json')), revs = (j.dishes || []).flatMap(d => d.revisions || []), perMonth = zeros(), dd = new Set();
    for (const r of revs) {const d = r.effective_date; if (valid(d) && inWindow(d)) {perMonth[d.slice(0, 7)]++; dd.add(d);}}
    add('data/catalog.json', 'restaurants, components and dishes (names and descriptions drafted, recipes from FNDDS templates, prices invented)', 'synthetic',
      ['restaurants', 'components', 'dishes'].reduce((s, k) => s + (j[k] || []).length, 0),
      {by_kind:Object.fromEntries(['restaurants', 'components', 'dishes'].map(k => [k, (j[k] || []).length])), revisions:revs.length, per_month:perMonth, dates:[...dd].sort()});
  }
  if (fs.existsSync(at('data/ingredients.json'))) {
    const list = readJson(at('data/ingredients.json')).ingredients || [], real = list.filter(i => i.fdc_id !== null && i.kcal_per_100g !== null).length;
    add('data/ingredients.json', 'base ingredients: FDC ID and kcal per 100 g real, allergen codes and flags by rule', 'mixed', list.length, {by_partition:{mixed:real, synthetic:list.length - real}});
  }
  if (fs.existsSync(at('data/allergen-rules.json'))) add('data/allergen-rules.json', 'the nine FDA allergen codes (real) and the name rules that set codes and flags (ours)', 'real codes, synthetic rules', (readJson(at('data/allergen-rules.json')).rules || []).length);
  const bls = 'data/sources/bls-cusr0000sefv.json';
  if (fs.existsSync(at(bls))) {
    const j = readJson(at(bls)), months = Object.fromEntries(MONTHS.map(m => [m, null]));
    for (const m of j.months) if (m.month in months) months[m.month] = m.value === null ? null : 'real';
    for (const f of j.filled || []) if (f.month in months) months[f.month] = 'filled';
    const counted = Object.values(months);
    add(bls, 'BLS CPI-U food away from home (' + j.series_id + '), monthly; drives the price revisions\' trend', 'real', j.months.filter(m => m.value !== null).length,
      {months_in_window:{real:counted.filter(v => v === 'real').length, filled:counted.filter(v => v === 'filled').length, absent:MONTHS.filter(m => months[m] === null)},
        by_month:months, note:'monthly values; counted as months, not dates'});
  }
  for (const [p, what, key] of [['data/sources/fdc-foods.json', 'USDA FoodData Central foods behind the ingredient table (FDC ID, energy)', 'foods'],
    ['data/sources/fndds-templates.json', 'FNDDS 2021-2023 lunch foods used as dish templates', 'templates']]) {
    if (fs.existsSync(at(p))) add(p, what, 'real', (readJson(at(p))[key] || []).length, {note:'undated reference facts'});
  }
  return out;
}

// The dataset counts against the proposal's ranges (§4 "Synthetic data and assets"), on the default seed at its clock and its schedule.
function datasetCounts(data, clock, events) {
  const clockDate = dayOf(clock), policies = {policies:policiesWith(data, events)}, business = d => cal.isBusinessDay(policies, d);
  const toClock = data.days.filter(d => d.date <= clockDate), reason = r => toClock.filter(d => d.outcome && d.outcome.reason === r).length;
  const orders = data.orders.filter(o => o.date <= clockDate), sourceOf = o => {const d = data.days.find(x => x.date === o.date); return d && d.selection ? d.selection.source : 'none';};
  const bySource = orders.reduce((m, o) => ({...m, [sourceOf(o)]:(m[sourceOf(o)] || 0) + 1}), {});
  const ev = op => events.filter(e => e.operation === c.PREFIX + op);
  // A menu change is one restaurant's change effective on one date (one menu.changed event); the revisions it creates are counted apart.
  const firstDates = data.dishes.map(d => d.revisions[0].effective_date).sort(), changed = new Set();
  let revisions = 0;
  for (const d of data.dishes) d.revisions.forEach((r, k) => {if (k || r.effective_date > firstDates[0]) {changed.add(d.restaurant_id + '|' + r.effective_date); revisions++;}});
  for (const e of ev('menu.changed')) {changed.add(e.payload.restaurant_id + '|' + e.payload.effective_date); revisions += e.payload.changes.length;}
  const cancellations = [...data.cancellations.map(x => ({at:x.at, date:x.date, office_id:x.office_id})), ...ev('restaurant.cancelled').map(e => ({at:e.at, date:e.payload.date, office_id:e.payload.office_id}))];
  const afterCutoff = cancellations.filter(x => {const d = data.days.find(y => y.date === x.date); return Date.parse(x.at) >= Date.parse(d ? d.cutoff_at : cal.cutoffAt(policies, x.date));}).length;
  const declined = data.charges.filter(x => x.status === 'declined');
  const delays = data.notices.filter(n => n.kind === 'order_delayed').length;
  const decisions = [...new Set(data.reports.filter(r => r.decision).map(r => r.decision.kind))].sort();
  const expired = data.cards.filter(k => k.exp_year * 100 + k.exp_month < +clockDate.slice(0, 4) * 100 + +clockDate.slice(5, 7));
  // deviation: a count outside its range that is recorded with its reason. It is reported as outside, never as inside, and does not fail the run.
  const range = (count, lo, hi, note = null, basis = 'proposal §4', deviation = null) => {
    const within = count >= lo && count <= hi;
    return {count, range:[lo, hi], within, basis, ...(note ? {note} : {}), ...(!within && deviation ? {deviation} : {})};
  };
  const noticeIds = data.notices.map(n => +n.notice_id.slice(4)).sort((a, b) => a - b), jump = noticeIds.findIndex((n, k) => k && n !== noticeIds[k - 1] + 1);
  const window = datesBetween(WINDOW.start, WINDOW.end);
  const pct = k => orders.length ? Math.round(100 * (bySource[k] || 0) / orders.length) : 0;
  return {
    business_days_window:range(window.filter(business).length, 503, 503, '19 closures excluded'),
    business_days_to_clock:range(datesBetween(WINDOW.start, clockDate).filter(business).length, 485, 485),
    her_days_to_clock:range(toClock.length, 485, 485, 'one day per business day of her home office up to the clock'),
    publications:range(data.schedules.length + ev('schedule.published').length, 200, 216, 'about 208 (Tuesday 12:00 for the next week, both offices)', 'proposal §4 (about)'),
    restaurants:range(data.restaurants.length, 28, 28), dishes:range(data.dishes.length, 330, 380), components:range(data.components.length, 60, 90),
    ingredients:range(data.ingredients.length, 180, 240),
    menu_changes:range(changed.size, 40, 70, 'one restaurant on one effective date (a menu.changed), seed and schedule; ' + revisions + ' dish revisions'),
    allergen_menu_changes:range(allergenChanges(data, events), 3, 5, 'changes that add sesame or tree nuts to a dish'),
    cancellations:range(cancellations.length, 10, 16), cancellations_after_cutoff:range(afterCutoff, 4, 6),
    policies:range(data.policies.length + ev('company.policy_changed').length, 4, 4),
    orders:range(orders.length, 300, 340, 'autopilot ' + pct('autopilot') + '%, picks ' + pct('pick') + '%, confirmed suggestions ' + pct('confirm') + '% (about 60/30/10)'),
    skips:range(reason('skipped'), 110, 150), unconfirmed_suggestions:range(reason('not_confirmed'), 25, 40),
    millworks_days:range(toClock.filter(d => d.office_id === 'off-millworks').length, 8, 14),
    ratings:range(data.ratings.length, 150, 220), reports:range(data.reports.length, 8, 12, 'decisions: ' + (decisions.join(', ') || 'none')),
    report_decision_kinds:range(decisions.length, 4, 4, 'every decision kind', 'proposal §4 (with every decision)'),
    delays:range(delays, 20, 35, 'order_delayed notices (one per delay)'),
    declines:range(declined.length, 2, 2, declined.filter(x => x.settled_by).length + ' settled before the clock'),
    declines_settled:range(declined.filter(x => x.settled_by).length, 2, 2),
    cards:range(data.cards.length, 2, 2, 'expired: ' + (expired.map(k => k.card_id + ' ' + k.exp_year + '-' + String(k.exp_month).padStart(2, '0')).join(', ') || 'none')),
    profile_changes:range(data.profile.history.length, 5, 8),
    notices:range(data.notices.length, 450, 650, 'by kind: ' + Object.entries(data.notices.reduce((m, n) => ({...m, [n.kind]:(m[n.kind] || 0) + 1}), {})).map(([k, n]) => k + ' ' + n).join(', ') +
      (jump > 0 ? '. IDs: ntc-' + String(noticeIds[0]).padStart(4, '0') + ' to ntc-' + String(noticeIds[jump - 1]).padStart(4, '0') + ' for the generated history, then the hand-written decisive block ' +
        'continues at ntc-' + String(noticeIds[jump]).padStart(4, '0') + ' to ntc-' + String(noticeIds[noticeIds.length - 1]).padStart(4, '0') + ', so the proposal\'s ntc-0613 is the next notice' : ''),
      'proposal §4', 'The six notice kinds give one notice per Harbor publication, delay, cancellation-affected day, decline, report decision and policy version. ' +
      'At the volumes the other ranges set, that is about 150-180 notices; 450-650 would need notices that no event produces, and inventing them would be wrong. ' +
      'Recorded as a deviation from the proposal, not as a pass.')
  };
}
// Revisions (seed) and staged menu changes whose derived contains gains sesame or tree nuts over the revision before.
function allergenChanges(data, events) {
  const derive = require('../src/derive.cjs'), watch = ['sesame', 'tree_nuts'];
  const containsOf = (dish, rev) => {const r = c.index(data).restaurant.get(dish.restaurant_id); return derive.allergens(data, r, derive.flatten(data, rev, []).items).contains;};
  let n = 0;
  for (const d of data.dishes) for (let k = 1; k < d.revisions.length; k++) {
    const before = containsOf(d, d.revisions[k - 1]), after = containsOf(d, d.revisions[k]);
    if (watch.some(a => after.includes(a) && !before.includes(a))) n++;
  }
  const ix = c.index(data);
  for (const e of events.filter(x => x.operation === c.PREFIX + 'menu.changed')) for (const ch of e.payload.changes) {
    const added = [...(ch.add_ingredients || []), ...(ch.ingredients || [])].map(x => Array.isArray(x) ? x[0] : x).map(id => ix.ingredient.get(id)).filter(Boolean);
    const comps = [...(ch.add_components || []), ...(ch.components || [])].map(id => ix.component.get(id)).filter(Boolean);
    const codes = [...added.flatMap(i => i.contains), ...comps.flatMap(x => x.ingredients.flatMap(([id]) => (ix.ingredient.get(id) || {contains:[]}).contains))];
    if (watch.some(a => codes.includes(a))) n++;
  }
  return n;
}

// Each seed through real Core: one Infra MCP process on the package registry, env.load_seed with the seed, its clock, the binding
// and the bundle; `loaded` is quoted from the response. The client waits up to 60 s so a slow load is measured; the reference
// client allows 6 s per request, which the check applies.
async function measureLoads(specs) {
  const repo = path.resolve(root, '../..'), {Client} = require(path.join(repo, 'runtime/client.cjs'));
  class Patient extends Client {
    request(method, params = {}) {
      return new Promise((resolve, reject) => {
        if (this.closed) return reject(new Error('MCP process is unavailable'));
        const id = ++this.seq, timer = setTimeout(() => {this.pending.delete(id); reject(new Error('MCP request timed out: ' + method));}, 60000);
        this.pending.set(id, {resolve, reject, timer});
        this.child.stdin.write(JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n', e => {if (e) {clearTimeout(timer); this.pending.delete(id); reject(e);}});
      });
    }
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nomnibus-coverage-')), run = 'coverage-' + crypto.randomUUID().slice(0, 8);
  const infra = new Patient(S.APP, 'infra', run, dir, 'nomnibus-coverage', {registry:path.join(root, 'registry.json')}), out = [];
  try {
    await infra.initialize();
    let version = (await infra.call('env.snapshot')).version;
    for (const [k, s] of specs.entries()) {
      const args = S.loadArguments(s.seed.json, s.clock, run + '-load-' + k, version), line = S.requestLineBytes(args);
      const row = {label:s.label, request_line_bytes:line, fits_one_request:line <= S.LINE_LIMIT};
      const t = performance.now();
      try {
        const r = await infra.call('env.load_seed', args);
        row.ms = Math.round((performance.now() - t) * 10) / 10;
        row.status = r.status; row.loaded = r.loaded ?? null; row.quality_pass = r.quality ? r.quality.automated_pass : null;
        if (r.version) version = r.version;
        if (r.status !== 'ready') row.message = r.message || r.code || null;
        else {
          const snap = await infra.call('env.snapshot');
          version = snap.version;
          row.stored_equals_seed = sha256(JSON.stringify(snap.snapshot.data)) === sha256(JSON.stringify(s.seed.json));
          row.virtual_now = snap.snapshot.virtual_now;
        }
      } catch (e) {row.ms = Math.round((performance.now() - t) * 10) / 10; row.status = 'error'; row.message = String(e.message).split('\n')[0].slice(0, 200);}
      row.within_reference_timeout = row.ms < CLIENT_TIMEOUT_MS;
      row.passed = row.status === 'ready' && row.fits_one_request && row.within_reference_timeout && row.stored_equals_seed === true;
      out.push(row);
    }
  } finally {
    await infra.close().catch(() => {});
    fs.rmSync(dir, {recursive:true, force:true});
  }
  return out;
}

function report({seeds, sources = [], counts = null, loads = null}) {
  const r = {schema:'pale.environment-coverage-report.v1', app_id:S.APP, window:WINDOW, time_zone:TZ,
    counting:'Each dated field is normalized to a calendar date in America/Chicago (instants by their Chicago wall date; date-only fields as written). ' +
      'One entry per dated field of a record, placed in the month of that date. Columns: activity (instants: publications, selections, skips, ' +
      'suggestions, charges, deliveries, ratings, reports, decisions, notices, policy announcements, cancellations, payments, profile changes; ' +
      'none may follow the clock), calendar (delivery dates of days and orders, schedule days, dish revision and policy effective dates; ' +
      'they may follow the clock), staged (the schedule\'s events by at; none may precede the clock). The after-clock check also covers stored ' +
      'cutoffs, declines and every history entry. Gaps: per office, business days of the scheduled span (seed and schedule) without a schedule ' +
      'day; her business days without a day; schedule days, days and orders on closures (all expected empty). Business days and closures ' +
      'follow the seed\'s policy versions plus the staged ones.',
    seeds:seeds.map(seedReport), sources};
  if (loads) for (const l of loads) {const s = r.seeds.find(x => x.label === l.label); if (s) s.load = l;}
  const evaluation = s => s.scope.startsWith('evaluation dataset');
  const span = list => {const d = [...new Set(list)].sort(); return {distinct_dates_in_window:d.length, earliest:d[0] || null, latest:d[d.length - 1] || null};};
  r.global = {...span([...r.seeds.filter(evaluation).flatMap(s => s.dates), ...sources.flatMap(s => s.dates || [])]),
    note:'deduplicated over the evaluation dataset: the default seed with its schedule, the slices with theirs, and the catalog\'s revision dates; ' +
      'the BLS index is monthly and counted by month in its source row',
    reported_apart:{smoke_fixture:span(r.seeds.filter(s => !evaluation(s)).flatMap(s => s.dates))}};
  if (counts) r.counts = counts;
  for (const s of [...r.seeds, ...r.sources]) delete s.dates;
  const seedOk = s => Object.values(s.checks).every(x => x.passed) && (!s.load || s.load.passed);
  r.passed = r.seeds.filter(evaluation).every(seedOk) && r.seeds.filter(s => !evaluation(s)).every(s => s.checks.activity_not_after_clock.passed && s.checks.staged_events_not_before_clock.passed &&
    s.checks.staged_events_in_at_order.passed && (!s.load || s.load.passed)) && (!counts || Object.values(counts).every(x => x.within || x.deviation));
  r.deviations = counts ? Object.entries(counts).filter(([, x]) => !x.within && x.deviation).map(([k, x]) => ({count:k, value:x.count, range:x.range, reason:x.deviation})) : [];
  return r;
}

const cell = v => v === null || v === undefined ? '-' : String(v);
const list = (xs, n = 12) => xs.length ? xs.slice(0, n).join(', ') + (xs.length > n ? ' and ' + (xs.length - n) + ' more' : '') : 'none';
function markdown(r) {
  const md = ['# Data coverage: Nomnibus', '',
    'Window **' + r.window.start + ' to ' + r.window.end + '**, time zone `' + r.time_zone + '`. Reproduce from `apps/nomnibus`: `node scripts/coverage-report.cjs` ' +
      '(rewrites this file and `coverage.json`; `--no-core` skips the load through Core).', '',
    'Overall: **' + (r.passed ? 'passed' : 'FAILED') + '**' + (r.deviations.length ? ', with ' + r.deviations.length + ' recorded deviation' + (r.deviations.length > 1 ? 's' : '') + ' (' +
      r.deviations.map(d => d.count).join(', ') + '; see the dataset counts)' : '') + '.', '',
    'Global deduplicated distinct dates in the window over the evaluation dataset: **' + r.global.distinct_dates_in_window + '** (' + cell(r.global.earliest) + ' to ' + cell(r.global.latest) +
      '). Reported apart, the smoke fixture: ' + r.global.reported_apart.smoke_fixture.distinct_dates_in_window + ' distinct dates.', '', r.counting, ''];
  const loads = r.seeds.filter(s => s.load);
  if (loads.length) {
    md.push('## Seeds, sizes and loading through Core', '', 'Each seed was loaded with `env.load_seed` (its clock as `virtual_now`) into one Infra MCP process of the runtime; ' +
      '`loaded` is the count the response returned. Core refuses a request line over 2 MiB (2,097,152 bytes); the reference client allows 6 s per request.', '',
      '| Seed | Clock | Seed bytes | Request line bytes | Records | Loaded | Load ms | Status | Under 2 MiB | Under 6 s | Stored = seed |', '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |',
      ...loads.map(s => '| ' + [s.label, s.clock, s.seed.bytes, s.load.request_line_bytes, cell(s.totals.records), cell(s.load.loaded), s.load.ms, s.load.status + (s.load.message ? ' (' + s.load.message + ')' : ''),
        s.load.fits_one_request ? 'yes' : '**no**', s.load.within_reference_timeout ? 'yes' : '**no**', cell(s.load.stored_equals_seed)].join(' | ') + ' |'), '');
  }
  md.push('## Which seed carries which part of the history', '', 'A task loads one seed with `env.load_seed` (one request, under 2 MiB) at its clock and applies its schedule\'s events with `env.apply_event` in order.', '',
    '| Seed | Clock | Her activity | Her days | Staged events | Schedule |', '| --- | --- | --- | --- | --- | --- |',
    ...r.seeds.map(s => '| ' + [s.label, s.clock, cell(s.spans.activity[0]) + ' to ' + cell(s.spans.activity[1]), cell(s.gaps.days.first) + ' to ' + cell(s.gaps.days.last),
      s.schedule ? s.schedule.events + ' (' + cell(s.spans.staged[0]) + ' to ' + cell(s.spans.staged[1]) + ')' : 'none', s.schedule ? '`' + s.schedule.path + '`' + (s.schedule.note ? ': ' + s.schedule.note : '') : '-'].join(' | ') + ' |'), '');
  if (r.counts) {
    md.push('## Dataset counts against the proposal\'s ranges', '', 'The default seed at its clock with its schedule (recomputed from the committed files).', '',
      '| Count | Value | Range | From | Inside | Note |', '| --- | ---: | --- | --- | --- | --- |',
      ...Object.entries(r.counts).map(([k, v]) => '| ' + [k, v.count, v.range[0] === v.range[1] ? v.range[0] : v.range.join('-'), v.basis, v.within ? 'yes' : v.deviation ? '**no** (recorded deviation)' : '**no**',
        v.note || ''].join(' | ') + ' |'), '');
    if (r.deviations.length) md.push('Recorded deviations (outside the proposal\'s range, with the reason; they do not fail the report):', '',
      ...r.deviations.map(d => '- `' + d.count + '`: ' + d.value + ' against ' + d.range.join('-') + '. ' + d.reason), '');
  }
  for (const s of r.seeds) {
    const k = s.checks, g = s.gaps;
    md.push('## ' + s.label, '', 'Scope: ' + s.scope + '. Seed `' + s.seed.path + '` (SHA-256 `' + s.seed.sha256 + '`, ' + s.seed.bytes + ' bytes), clock `' + s.clock + '`' +
      (s.schedule ? ', schedule `' + s.schedule.path + '` (SHA-256 `' + s.schedule.sha256 + '`, ' + s.schedule.events + ' events)' : ', no schedule') + '.', '',
      '- Records (as Core counts them): ' + cell(s.totals.records) + '; object IDs: ' + cell(s.totals.objects) + '; dated entries: ' + s.totals.dated_entries + ' (activity ' + s.totals.activity +
        ', calendar ' + s.totals.calendar + ', staged ' + s.totals.staged + ').',
      '- Distinct dates in the window: **' + s.distinct_dates_in_window.all + '** (activity ' + s.distinct_dates_in_window.activity + ', calendar ' + s.distinct_dates_in_window.calendar +
        ', staged ' + s.distinct_dates_in_window.staged + '). Earliest ' + cell(s.earliest) + ', latest ' + cell(s.latest) + '; activity ' + cell(s.spans.activity[0]) + ' to ' + cell(s.spans.activity[1]) +
        '; staged ' + cell(s.spans.staged[0]) + ' to ' + cell(s.spans.staged[1]) + '. Out of window: ' + s.totals.out_of_window + '. Invalid or missing dates: ' + s.totals.invalid_dates + '.',
      '- Activity after the clock: ' + (k.activity_not_after_clock.passed ? 'none' : '**' + k.activity_not_after_clock.count + '**: ' + k.activity_not_after_clock.violations.slice(0, 10).map(v => v.type + ' ' + v.id + ' ' + v.at).join('; ')) +
        '. Staged events before the clock: ' + (k.staged_events_not_before_clock.passed ? 'none' : '**' + k.staged_events_not_before_clock.violations.length + '**') + '; out of order: ' +
        (k.staged_events_in_at_order.passed ? 'none' : '**' + k.staged_events_in_at_order.violations.length + '**') + '.',
      '- Gaps: ' + g.closures_in_window + ' weekday closures in the window (' + list(g.closures, 19) + '). ' +
        Object.entries(g.schedule).map(([o, x]) => o + ' scheduled ' + cell(x.first) + ' to ' + cell(x.last) + ', ' + x.scheduled_business_days_in_window + ' of ' + x.business_days_in_window +
          ' business days in the window, missing ' + list(x.missing_business_days) + ', on closures ' + list(x.closures_scheduled)).join('; ') + '. Her days ' + cell(g.days.first) + ' to ' + cell(g.days.last) +
        ': business days without a day ' + list(g.days.missing_business_days) + '; days on closures ' + list(g.days.days_on_closures) + '; orders on closures ' + list(g.days.orders_on_closures) +
        '. Months without activity: ' + list(g.months_without_activity, 24) + '.', '',
      '| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |', '| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |',
      ...s.types.map(t => '| ' + [t.type, t.field, t.column, t.proposal_date_field ? 'yes' : '', t.entries, t.distinct_dates, cell(t.earliest), cell(t.latest), t.after_clock, t.out_of_window,
        Object.entries(t.kinds).map(([x, n]) => x + ' ' + n).join(', ')].join(' | ') + ' |'), '');
    const shown = s.types.filter(t => t.entries);
    md.push('Entries per month and type:', '', '| Month | ' + shown.map(t => t.type).join(' | ') + ' |', '| --- |' + shown.map(() => ' ---: |').join(''),
      ...MONTHS.map(m => '| ' + [m, ...shown.map(t => t.per_month[m])].join(' | ') + ' |'), '',
      'Provenance by record kind: ' + s.provenance.map(p => p.kind + ' ' + p.records + ' ' + p.partition).join('; ') + '.', '');
  }
  md.push('## Source data', '');
  if (!r.sources.length) md.push('No source data files were found.', '');
  else md.push('| Source | What | Partition | Records | Bytes | SHA-256 | Note |', '| --- | --- | --- | ---: | ---: | --- | --- |',
    ...r.sources.map(s => '| ' + [s.source, s.description, s.partition, s.records, s.bytes, '`' + s.sha256.slice(0, 16) + '`',
      s.months_in_window ? s.months_in_window.real + ' real months and ' + s.months_in_window.filled + ' filled in the window; absent ' + list(s.months_in_window.absent) :
        s.by_partition ? 'mixed ' + s.by_partition.mixed + ', synthetic ' + s.by_partition.synthetic : s.revisions !== undefined ? s.revisions + ' revisions' : s.note || ''].join(' | ') + ' |'), '',
    'Provenance: ingredient records are mixed (FDC IDs and kcal real, flags by rule), the BLS index is real (2025-10 interpolated and labelled filled), and every other record, including all of Iris\'s, is synthetic.', '');
  return md.join('\n');
}

function load(p) {
  const raw = fs.readFileSync(p);
  return {path:rel(p), sha256:sha256(raw), bytes:raw.length, json:JSON.parse(raw)};
}
function clockOf(file, fallback) {
  const j = readJson(file);
  return j.clock || j.initial_time || fallback;
}
// The default inputs: the smoke fixture, the default seed with its schedule, and every slice in data/slices/ (<date>.json with
// <date>.schedule.json, whose clock is the slice's).
function defaults() {
  const at = p => path.join(root, p), seeds = [];
  if (fs.existsSync(at('fixtures/minimal.json'))) {
    const clock = fs.existsSync(at('fixtures/clock.json')) ? clockOf(at('fixtures/clock.json')) : clockOf(at('registry.json'));
    seeds.push({label:'Minimal fixture', scope:'smoke fixture only, not the evaluation dataset', seed:load(at('fixtures/minimal.json')), clock, schedule:null});
  }
  if (fs.existsSync(at('data/default-seed.json'))) {
    const schedule = fs.existsSync(at('examples/schedule.json')) ? load(at('examples/schedule.json')) : null;
    seeds.push({label:'Default seed', scope:'evaluation dataset: the default seed and its schedule', seed:load(at('data/default-seed.json')),
      clock:schedule && schedule.json.clock || DEFAULT_CLOCK, schedule});
  }
  const dir = at('data/slices');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter(n => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort()) {
    const sched = path.join(dir, f.replace('.json', '.schedule.json')), schedule = fs.existsSync(sched) ? load(sched) : null;
    if (!schedule || !schedule.json.clock) throw new Error('Slice ' + f + ' needs ' + path.basename(sched) + ' with its clock.');
    seeds.push({label:'Slice at ' + schedule.json.clock, scope:'evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock ' + schedule.json.clock + ')', seed:load(path.join(dir, f)),
      clock:schedule.json.clock, schedule});
  }
  const main = seeds.find(s => s.label === 'Default seed');
  return {seeds, sources:sourceReport(), counts:main ? datasetCounts(main.seed.json, main.clock, main.schedule ? S.eventsOf(main.schedule.json) : []) : null};
}
function parseArgs(argv) {
  const seeds = [];
  let out = path.join(root, 'evidence'), cur = null, core = true;
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--seed') {cur = {seed:v}; seeds.push(cur); i++;}
    else if (['--clock', '--schedule', '--label', '--scope'].includes(k)) {if (!cur) throw new Error(k + ' must follow --seed'); cur[k.slice(2)] = v; i++;}
    else if (k === '--out') {out = path.resolve(v); i++;}
    else if (k === '--no-core') core = false;
    else throw new Error('unknown argument ' + k);
  }
  return {seeds, out, core};
}

async function main(argv) {
  const args = parseArgs(argv);
  let input;
  if (args.seeds.length) {
    input = {seeds:args.seeds.map(s => {
      const schedule = s.schedule ? load(s.schedule) : null, clock = s.clock || (schedule && schedule.json.clock);
      if (!valid(clock)) throw new Error('A valid --clock is needed for ' + s.seed);
      return {label:s.label || rel(s.seed), scope:s.scope || 'evaluation dataset', seed:load(s.seed), clock, schedule};
    }), sources:[], counts:null};
  } else input = defaults();
  const loads = args.core ? await measureLoads(input.seeds) : null;
  const r = report({seeds:input.seeds, sources:input.sources, counts:input.counts, loads});
  fs.mkdirSync(args.out, {recursive:true});
  fs.writeFileSync(path.join(args.out, 'coverage.json'), JSON.stringify(r, null, 1) + '\n');
  fs.writeFileSync(path.join(args.out, 'coverage.md'), markdown(r));
  console.log(JSON.stringify({passed:r.passed, global_distinct_dates:r.global.distinct_dates_in_window, seeds:r.seeds.map(s => ({label:s.label, bytes:s.seed.bytes, records:s.totals.records,
    dated:s.totals.dated_entries, staged:s.totals.staged, distinct_dates:s.distinct_dates_in_window.all, after_clock:s.checks.activity_not_after_clock.count, gaps_ok:s.checks.gaps_only_closures.passed,
    load:s.load ? {loaded:s.load.loaded, ms:s.load.ms, line:s.load.request_line_bytes, status:s.load.status} : null})),
    counts_outside:r.counts ? Object.entries(r.counts).filter(([, v]) => !v.within && !v.deviation).map(([k, v]) => k + ' ' + v.count) : null,
    deviations:r.deviations.map(d => d.count + ' ' + d.value + ' (range ' + d.range.join('-') + ')')}));
  return r.passed ? 0 : 1;
}

module.exports = {report, markdown, rows, afterClock, gaps, datasetCounts, sourceReport, measureLoads, seedReport, dayOf, main, WINDOW, TZ, TYPES};
if (require.main === module) main(process.argv.slice(2)).then(code => {process.exitCode = code;}, e => {console.error(e.stack || e.message); process.exitCode = 1;});
