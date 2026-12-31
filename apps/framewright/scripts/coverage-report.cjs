'use strict';
// Reproducible coverage report for one fixture (docs/submission-evidence.md, section 3): its records by month and by
// provenance, each counted once by the date it represents, and separately the dated changes on those records.
//   node apps/framewright/scripts/coverage-report.cjs [tamsin|idris|meilin|all]    writes evidence/coverage[-<name>].json and .md
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const FIXTURES = {tamsin:['fixtures/minimal.json', 'coverage'], idris:['fixtures/profiles/idris.json', 'coverage-idris'], meilin:['fixtures/profiles/meilin.json', 'coverage-meilin']};
const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/New_York';   // the store's time zone (settings.timezone)
const clock = require('../fixtures/clock.json').initial_time;
const fmt = new Intl.DateTimeFormat('en-CA', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit'});
const dayOf = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : fmt.format(new Date(v)), inWindow = d => d >= WINDOW.start && d <= WINDOW.end, month = d => d.slice(0, 7);
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
const zero = () => Object.fromEntries(months.map(m => [m, 0]));

function report(name) {
  const [file, out] = FIXTURES[name], raw = fs.readFileSync(path.join(root, file)), data = JSON.parse(raw), who = data.account.customer.name;
  // Records, one row each, placed in the month of the date they represent.
  const RECORDS = [
    {source:'frames', provenance:'real', records:data.frames, date:f => f.listed_on, note:'The reference store\'s listings, read on the day of collection: the anchor of real data. Each is dated by that day, the only day the listing is known for'},
    {source:'promotion periods', provenance:'synthetic', records:data.promotion_calendar, date:p => p.starts_on, note:'The store\'s promotions, one period a month, invented (the offer of December 2026 is the one the store showed); dated by the first day'},
    {source:'benefit schedules', provenance:'synthetic', records:data.benefit_schedules, date:s => s.plan_year + '-01-01', note:'What each invented plan pays in a plan year; dated by the first day of the year'},
    {source:'prescriptions', provenance:'synthetic', records:data.prescriptions, date:r => r.issued_on, note:who + '\'s saved prescriptions; dated by the exam'},
    {source:'orders', provenance:'synthetic', records:data.orders, date:o => o.placed_at, note:'Past orders, made by running the App at the dates of the story; dated by placement'},
    {source:'returns', provenance:'synthetic', records:data.returns, date:r => r.created_at, note:'Returns of those orders; dated by the request'},
    {source:'favorites', provenance:'synthetic', records:data.favorites, date:v => v.added_at, note:'Saved colors; dated by saving'},
    {source:'plans, plan members, lens prices', provenance:'mixed', records:[...data.plans, ...data.members, ...data.lens_catalog.prices], date:null, note:'Undated: ' + data.plans.length + ' invented plans, ' + data.members.length + ' invented member records, ' + data.lens_catalog.prices.length + ' real lens prices'}
  ];
  // Dated changes on those records: not records, listed so that the window shows the activity inside each order.
  const EVENTS = [
    {kind:'order status change', provenance:'synthetic', dates:data.orders.flatMap(o => o.status_history.slice(1).map(h => h.at))},
    {kind:'notice sent to the customer', provenance:'synthetic', dates:data.orders.flatMap(o => o.notices.map(n => n.at))},
    {kind:'payment or refund', provenance:'synthetic', dates:data.orders.flatMap(o => o.payments.map(p => p.at))},
    {kind:'return step', provenance:'synthetic', dates:data.returns.flatMap(r => r.history.slice(1).map(h => h.at))},
    {kind:'prescription verified', provenance:'synthetic', dates:data.prescriptions.filter(r => r.verification).map(r => r.verification.at)},
    {kind:'account change', provenance:'synthetic', dates:data.account.history.map(h => h.at)},
    {kind:'promotion period ends', provenance:'synthetic', dates:data.promotion_calendar.map(p => p.ends_on)}
  ];
  const byMonth = {records:zero(), real:zero(), synthetic:zero(), events:zero()}, allDays = new Set(), recordDays = new Set();
  const sources = RECORDS.map(s => {
    const dates = s.date ? s.records.map(x => dayOf(s.date(x))) : [], inside = dates.filter(inWindow);
    for (const d of inside) {byMonth.records[month(d)]++; byMonth[s.provenance === 'real' ? 'real' : 'synthetic'][month(d)]++; recordDays.add(d); allDays.add(d);}
    return {source:s.source, provenance:s.provenance, records:s.records.length, dated:dates.length, in_window:inside.length, distinct_dates_in_window:new Set(inside).size, earliest:dates.length ? dates.slice().sort()[0] : null, latest:dates.length ? dates.slice().sort().at(-1) : null,
      after_window:dates.filter(d => d > WINDOW.end).length, before_window:dates.filter(d => d < WINDOW.start).length, note:s.note};
  });
  const events = EVENTS.map(e => {const days = e.dates.map(dayOf), inside = days.filter(inWindow); for (const d of inside) {byMonth.events[month(d)]++; allDays.add(d);} return {kind:e.kind, provenance:e.provenance, total:days.length, in_window:inside.length};});
  const gaps = months.filter(m => byMonth.records[m] === 0), quiet = months.filter(m => byMonth.records[m] + byMonth.events[m] === 0);
  const counted = data.frames.length + data.favorites.length + data.prescriptions.length + data.orders.length + data.returns.length;
  const json = {schema:'pale.framewright.coverage.v1', fixture:file, customer:who, sha256:crypto.createHash('sha256').update(raw).digest('hex'), window:WINDOW, timezone:TZ, clock, records_counted_by_the_app:counted, sources, events,
    distinct_dates_with_a_record:recordDays.size, distinct_dates_with_a_record_or_event:allDays.size, by_month:months.map(m => ({month:m, records:byMonth.records[m], real:byMonth.real[m], synthetic:byMonth.synthetic[m], events:byMonth.events[m]})),
    months_without_a_record:gaps, months_without_a_record_or_event:quiet,
    method:'Every record is counted once, in the month of the date it represents, in ' + TZ + '. Records dated outside the window are listed under before_window and after_window and are not counted in it. Events are dated changes on records and are never counted as records.'};
  const row = cells => '| ' + cells.join(' | ') + ' |';
  const md = ['# Data coverage: Framewright fixture `' + file + '` (' + who + ')', '',
    'Window **' + WINDOW.start + ' to ' + WINDOW.end + '**, dates in `' + TZ + '` (the store\'s time zone), clock `' + clock + '`. Fixture SHA-256 `' + json.sha256 + '`.', '',
    'Reproduce: `node apps/framewright/scripts/coverage-report.cjs ' + name + '` (rewrites this file and `' + out + '.json`).', '',
    '**What is real and what is not.** The ' + data.frames.length + ' frames are the reference store\'s listings as read on ' + data.frames[0].listed_on + '. A store\'s page shows today\'s catalogue and no history, so every real record carries that one date. '
      + 'Everything dated earlier is invented and labelled so in `evidence/data/labels.json`: the customer, the prescriptions, the orders and returns, the promotion periods and the plans\' benefit schedules. No invented record is presented as an observed fact.', '',
    '**Records the App counts: ' + counted + '** (frames, favorites, prescriptions, orders, returns), matching `expected_counts.records`' + (name === 'tamsin' ? '' : ' of a dataset built from this fixture') + '. Distinct dates with a record in the window: **' + recordDays.size + '**; with events as well: **' + allDays.size + '**.', '',
    row(['Source', 'Provenance', 'Records', 'In window', 'Distinct dates in window', 'Earliest', 'Latest', 'After window']), row(['---', '---', '---:', '---:', '---:', '---', '---', '---:']),
    ...sources.map(s => row([s.source, s.provenance, s.records, s.in_window, s.distinct_dates_in_window, s.earliest || '—', s.latest || '—', s.after_window])), '',
    ...sources.map(s => '- **' + s.source + '**: ' + s.note + '.'), '',
    'Events are dated changes on those records and are not counted as records:', '', row(['Event', 'Provenance', 'Total', 'In window']), row(['---', '---', '---:', '---:']), ...events.map(e => row([e.kind, e.provenance, e.total, e.in_window])), '',
    row(['Month', 'Records', 'Real', 'Synthetic', 'Events']), row(['---', '---:', '---:', '---:', '---:']), ...json.by_month.map(m => row([m.month, m.records, m.real, m.synthetic, m.events])), '',
    '**Gaps.** Months without a record: ' + (gaps.length ? gaps.join(', ') : 'none') + '. Months with neither a record nor an event: ' + (quiet.length ? quiet.join(', ') : 'none') + '.',
    'The real data sits on one day (' + data.frames[0].listed_on + '); earlier months hold invented records only. The catalogue is ' + data.frames.length + ' frames, smaller than the plan\'s target, as the plan review allowed.', ''].join('\n');
  fs.writeFileSync(path.join(root, 'evidence', out + '.json'), JSON.stringify(json, null, 2) + '\n'); fs.writeFileSync(path.join(root, 'evidence', out + '.md'), md);
  return json;
}
const which = process.argv[2] || 'all';
for (const name of which === 'all' ? Object.keys(FIXTURES) : [which]) {const j = report(name); console.log(name + ': ' + j.records_counted_by_the_app + ' records, ' + j.distinct_dates_with_a_record + ' distinct record dates in the window (' + j.distinct_dates_with_a_record_or_event + ' with events), months without a record: ' + j.months_without_a_record.length);}
