'use strict';
// Reproducible coverage report for the delivered evaluation data (docs/submission-evidence.md, section 3).
// Counts represented occurrence dates, not file dates, in one declared time zone, over 2025-01-01 .. 2026-12-31.
//   node apps/northlake-portal/scripts/coverage-report.cjs            writes evidence/coverage.json and evidence/coverage.md
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/Los_Angeles';
// With a profile name (diabetes, fracture) the report covers that reset fixture under fixtures/profiles/ and is written
// as evidence/coverage-<profile>.json and .md; without one, the delivered fixture and evidence/coverage.json as before.
const profile = process.argv[2] || null;
const seedRel = profile ? 'fixtures/profiles/' + profile + '.json' : 'fixtures/minimal.json', clockRel = profile ? 'fixtures/profiles/' + profile + '.clock.json' : 'fixtures/clock.json';
const seedPath = path.join(root, seedRel), raw = fs.readFileSync(seedPath), data = JSON.parse(raw);
const clock = JSON.parse(fs.readFileSync(path.join(root, clockRel), 'utf8')).initial_time;
const outName = profile ? 'coverage-' + profile : 'coverage';
const fmt = new Intl.DateTimeFormat('en-CA', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit'});
const dayOf = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fmt.format(new Date(value));
const inWindow = day => day >= WINDOW.start && day <= WINDOW.end;
const month = day => day.slice(0, 7);

// Each source: the records it holds, the represented occurrence date of each record and every dated field it carries.
const SOURCES = [
  {source:'claims', records:data.claims, primary:c => c.service_date, dates:c => [c.service_date, c.posted_at, c.updated_at, ...c.history.map(h => h.at)]},
  {source:'payments', records:data.payments, primary:p => p.at, dates:p => [p.at]},
  {source:'statements', records:data.statements, primary:s => s.period_start, dates:s => [s.period_start, s.period_end, s.generated_at]},
  {source:'messages', records:data.threads.flatMap(t => t.messages), primary:m => m.at, dates:m => [m.at]},
  {source:'threads', records:data.threads, primary:t => t.opened_at, dates:t => [t.opened_at, t.updated_at, ...t.history.map(h => h.at)]},
  {source:'appointments', records:data.appointments, primary:a => a.start, dates:a => [a.start, a.created_at, a.updated_at, ...a.history.map(h => h.at)]},
  {source:'slots', records:data.slots, primary:s => s.start, dates:s => [s.start]},
  {source:'waitlist', records:data.waitlist, primary:w => w.created_at, dates:w => [w.created_at, w.updated_at, w.earliest, w.latest]},
  {source:'billing_requests', records:data.billing_requests, primary:r => r.created_at, dates:r => [r.created_at, r.updated_at]}
];
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
const global = new Set(), globalInWindow = new Set(), invalid = [];
const bySource = SOURCES.map(({source, records, primary, dates}) => {
  const distinct = new Set(), perMonth = Object.fromEntries(months.map(m => [m, 0]));
  let earliest = null, latest = null, outOfWindow = 0, future = 0;
  for (const r of records) {
    for (const v of dates(r)) {
      if (!v || !Number.isFinite(Date.parse(v.length === 10 ? v + 'T12:00:00Z' : v))) {invalid.push({source, value:v}); continue;}
      const d = dayOf(v); distinct.add(d); global.add(d); if (inWindow(d)) globalInWindow.add(d);
    }
    const d = dayOf(primary(r));
    if (!inWindow(d)) {outOfWindow++; continue;}
    perMonth[month(d)]++;
    if (earliest === null || d < earliest) earliest = d;
    if (latest === null || d > latest) latest = d;
    if (Date.parse(primary(r).length === 10 ? primary(r) + 'T23:59:59Z' : primary(r)) > Date.parse(clock)) future++;
  }
  return {source, records:records.length, distinct_dates:[...distinct].filter(inWindow).length, earliest, latest, out_of_window:outOfWindow, after_clock:future, per_month:perMonth};
});
const primaryByMonth = Object.fromEntries(months.map(m => [m, bySource.reduce((s, x) => s + x.per_month[m], 0)]));
const historyByMonth = Object.fromEntries(months.map(m => [m, bySource.filter(x => x.source !== 'slots').reduce((s, x) => s + x.per_month[m], 0)]));
const gaps = months.filter(m => historyByMonth[m] === 0);
const report = {
  schema:'pale.environment-coverage-report.v1', app_id:'northlake-portal', dataset:'contribution/dataset.json', fixture:seedRel,
  fixture_sha256:crypto.createHash('sha256').update(raw).digest('hex'), generator:'scripts/generate-fixture.cjs' + (profile ? ' ' + profile : '') + ' (scripts/profiles/' + (profile || 'rosa') + '.cjs)',
  window:WINDOW, time_zone:TZ, clock, counting:'Each dated field is normalized to a calendar date in the time zone; date-only fields count as that date. A record is placed in the month of its represented occurrence date (service date, payment time, statement period start, message time, appointment or slot start, request creation). Dates after the clock are scheduled future slots and booked visits, labeled after_clock.',
  provenance:{real:0, synthetic:bySource.reduce((s, x) => s + x.records, 0), note:'Every record is generated by scripts/generate-fixture.cjs; no real patient, clinic or insurer data. Routine history from January 2025 to April 2026 is computed filler; the shoulder, billing and scheduling story from May 2026 is authored.'},
  totals:{records:bySource.reduce((s, x) => s + x.records, 0), distinct_dates_all:global.size, distinct_dates_in_window:globalInWindow.size, invalid_dates:invalid.length},
  sources:bySource, per_month:{all_sources:primaryByMonth, history_without_slots:historyByMonth},
  gaps:{months_without_history_records:gaps, note:gaps.length ? 'Months with no represented history record. The slot calendar runs from the clock through 2027-03-31; its part after 2026-12-31 lies outside the window and is forward schedule, not history.' : 'Every month in the window holds at least one history record.'}
};
fs.mkdirSync(path.join(root, 'evidence'), {recursive:true});
fs.writeFileSync(path.join(root, 'evidence/' + outName + '.json'), JSON.stringify(report, null, 2) + '\n');
const md = ['# Data coverage: Northlake Patient Portal fixture' + (profile ? ' (' + profile + ')' : ''), '',
  'Window **' + WINDOW.start + ' to ' + WINDOW.end + '**, time zone `' + TZ + '`, clock `' + clock + '`. Fixture `' + seedRel + '` (SHA-256 `' + report.fixture_sha256 + '`), generated by `scripts/generate-fixture.cjs`; all ' + report.totals.records + ' records are synthetic.', '',
  'Reproduce: `node apps/northlake-portal/scripts/coverage-report.cjs' + (profile ? ' ' + profile : '') + '` (rewrites this file and `' + outName + '.json`).', '',
  '| Source | Records | Distinct dates in window | Earliest | Latest | After clock |', '| --- | ---: | ---: | --- | --- | ---: |',
  ...bySource.map(x => '| ' + x.source + ' | ' + x.records + ' | ' + x.distinct_dates + ' | ' + (x.earliest || '—') + ' | ' + (x.latest || '—') + ' | ' + x.after_clock + ' |'),
  '', 'Global deduplicated distinct dates in window: **' + globalInWindow.size + '** (' + global.size + ' including dates outside the window). Invalid dates: ' + invalid.length + '.', '',
  '| Month | History records (no slots) | All sources |', '| --- | ---: | ---: |',
  ...months.map(m => '| ' + m + ' | ' + historyByMonth[m] + ' | ' + primaryByMonth[m] + ' |'),
  '', (gaps.length ? 'Months without history records: ' + gaps.join(', ') + '. ' : 'Every month in the window holds at least one history record. ') + 'Slots run from the clock through 2027-03-31 (the 2027 part is forward schedule outside the window) plus the dates earlier appointments reference.', ''];
fs.writeFileSync(path.join(root, 'evidence/' + outName + '.md'), md.join('\n'));
console.log(JSON.stringify({records:report.totals.records, distinct_dates_in_window:globalInWindow.size, gaps, invalid:invalid.length}));
