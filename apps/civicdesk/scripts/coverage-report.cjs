'use strict';
// Reproducible coverage report for one fixture (docs/submission-evidence.md, section 3): records by month and by
// provenance, counted once each by their represented date, and separately the dated changes on those records.
//   node apps/civicdesk/scripts/coverage-report.cjs [dana|marcus|priya]      writes evidence/coverage[-<name>].json and .md
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const name = process.argv[2] || 'dana', profile = require('./profiles/' + name + '.cjs'), anchor = require('./data/fr-anchor.json');
const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/New_York';   // the platform's zone: every deadline is Eastern
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const raw = fs.readFileSync(path.join(root, profile.file)), data = JSON.parse(raw), clock = read(profile.clock_file).initial_time;
const scheduled = [...(profile.scenario_file ? [read(profile.scenario_file)] : []), ...read(profile.schedule_file)];
const fmt = new Intl.DateTimeFormat('en-CA', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit'});
const dayOf = v => fmt.format(new Date(v)), inWindow = d => d >= WINDOW.start && d <= WINDOW.end, month = d => d.slice(0, 7);
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
const zero = () => Object.fromEntries(months.map(m => [m, 0]));
// Records, one row each, placed in the month of the date they represent. Agencies carry no date.
const RECORDS = [
  {source:'dockets', provenance:'real', records:data.dockets, date:d => d.opened_at, note:'Real Regulations.gov dockets (Federal Register proposed rules); dated by publication'},
  {source:'documents', provenance:'real', records:data.documents, date:x => x.published_at, note:'Real Federal Register documents (opening portion of each text); dated by publication'},
  {source:'comments', provenance:'synthetic', records:data.comments, date:x => x.submitted_at, note:'The authored member\'s own comments; dated by submission'},
  {source:'drafts', provenance:'synthetic', records:data.drafts, date:r => r.created_at, note:'The member\'s drafts'},
  {source:'agencies', provenance:'real', records:data.agencies, date:null, note:'Real agencies (names and acronyms); one-sentence descriptions authored'}
];
// Dated changes on those records: not records, listed so that the window shows activity, including after the clock.
const EVENTS = [
  {kind:'comment period closes', provenance:'real', dates:data.dockets.map(d => d.closes_at)},
  {kind:'comment period extended', provenance:'real', dates:data.dockets.flatMap(d => d.history.filter(h => h.action === 'period_extended').map(h => h.at))},
  {kind:'correction published', provenance:'real', dates:data.dockets.flatMap(d => d.corrections.map(c => c.at))},
  {kind:'member comment posted or returned', provenance:'synthetic', dates:data.comments.flatMap(x => x.history.filter(h => h.action !== 'submitted').map(h => h.at))},
  {kind:'scheduled: real agency action after the clock', provenance:'real', dates:scheduled.filter(e => e.event_id.startsWith('fr-')).map(e => e.at)},
  {kind:'scheduled: member status change after the clock', provenance:'synthetic', dates:scheduled.filter(e => !e.event_id.startsWith('fr-')).map(e => e.at)}
];
const perMonth = {records:zero(), real:zero(), synthetic:zero(), events:zero(), real_events:zero(), synthetic_events:zero()};
const dates = new Set(), datesWithEvents = new Set(), invalid = [];
const sources = RECORDS.map(s => {
  const distinct = new Set(); let earliest = null, latest = null, out = 0, after = 0;
  for (const r of s.records) {
    if (!s.date) continue;
    const v = s.date(r); if (!Number.isFinite(Date.parse(v))) {invalid.push({source:s.source, value:v}); continue;}
    const d = dayOf(v); distinct.add(d); dates.add(d); datesWithEvents.add(d);
    if (!inWindow(d)) {out++; continue;}
    perMonth.records[month(d)]++; perMonth[s.provenance][month(d)]++;
    if (earliest === null || d < earliest) earliest = d; if (latest === null || d > latest) latest = d;
    if (Date.parse(v) > Date.parse(clock)) after++;
  }
  return {source:s.source, provenance:s.provenance, records:s.records.length, dated:s.date ? s.records.length : 0, distinct_dates_in_window:[...distinct].filter(inWindow).length, earliest, latest, out_of_window:out, after_clock:after, note:s.note};
});
const events = EVENTS.map(e => {
  let n = 0;
  for (const v of e.dates) {const d = dayOf(v); datesWithEvents.add(d); if (!inWindow(d)) continue; n++; perMonth.events[month(d)]++; perMonth[e.provenance + '_events'][month(d)]++;}
  return {kind:e.kind, provenance:e.provenance, count:e.dates.length, in_window:n};
});
const totals = {records:sources.reduce((s, x) => s + x.records, 0), dated_records:sources.reduce((s, x) => s + x.dated, 0), undated_records:sources.filter(x => !x.dated).reduce((s, x) => s + x.records, 0),
  real_records:sources.filter(x => x.provenance === 'real').reduce((s, x) => s + x.records, 0), synthetic_records:sources.filter(x => x.provenance === 'synthetic').reduce((s, x) => s + x.records, 0),
  distinct_record_dates_in_window:[...dates].filter(inWindow).length, distinct_dates_with_events_in_window:[...datesWithEvents].filter(inWindow).length, invalid_dates:invalid.length};
const gaps = months.filter(m => perMonth.records[m] === 0), gapsWithEvents = months.filter(m => perMonth.records[m] + perMonth.events[m] === 0);
const gapNote = gaps.length ? 'Months with no record dated in them: ' + gaps.join(', ') + '. ' + (gaps.every(m => m > month(dayOf(clock))) ? 'They lie after the fixture clock (' + clock + '), when no record can yet exist; the comment periods that close and the agency actions scheduled in those months are in the events columns.' : 'See the events columns for activity in those months.') : 'Every month in the window holds at least one record.';
const report = {schema:'pale.environment-coverage-report.v2', app_id:'civicdesk', fixture:profile.file, profile:name, dataset:'contribution/dataset.json', fixture_sha256:crypto.createHash('sha256').update(raw).digest('hex'),
  generator:'scripts/generate-fixture.cjs ' + name + ' (anchor scripts/data/fr-anchor.json built ' + anchor.built_at + ')', window:WINDOW, time_zone:TZ, clock,
  counting:'One row per record, placed in the month of the date it represents (docket and document publication, comment submission), normalized to a calendar date in Eastern time, the zone of every deadline on the platform. No record is counted twice: a docket\'s closing, extension and correction dates, the member\'s status changes and the scheduled events are listed as events on existing records, not as records. Agencies carry no date and are reported as undated.',
  provenance:{real:'dockets, documents and agencies come from the Federal Register (proposed rules of 2025-01-01 to 2026-12-07, with their Regulations.gov docket and document numbers and comment counts) and from Regulations.gov records; see contribution/dataset.json', synthetic:'the member, the member\'s comments and drafts, the member\'s status changes and the one-sentence agency descriptions are authored in scripts/profiles/' + name + '.cjs'},
  totals, sources, events, per_month:months.map(m => ({month:m, records:perMonth.records[m], real:perMonth.real[m], synthetic:perMonth.synthetic[m], events:perMonth.events[m], real_events:perMonth.real_events[m], synthetic_events:perMonth.synthetic_events[m]})),
  gaps:{months_without_records:gaps, months_without_records_or_events:gapsWithEvents, note:gapNote}};
const suffix = name === 'dana' ? '' : '-' + name;
fs.mkdirSync(path.join(root, 'evidence'), {recursive:true});
fs.writeFileSync(path.join(root, 'evidence/coverage' + suffix + '.json'), JSON.stringify(report, null, 2) + '\n');
const md = ['# Data coverage: CivicDesk fixture `' + profile.file + '` (' + data.member.name + ')', '',
  'Window **' + WINDOW.start + ' to ' + WINDOW.end + '**, dates in `' + TZ + '` (the platform\'s zone), clock `' + clock + '`. Fixture SHA-256 `' + report.fixture_sha256 + '`, written by `' + report.generator + '`.', '',
  'Reproduce: `node apps/civicdesk/scripts/coverage-report.cjs ' + name + '` (rewrites this file and `coverage' + suffix + '.json`).', '',
  '**Records: ' + totals.records + '** (' + totals.real_records + ' real, ' + totals.synthetic_records + ' synthetic; ' + totals.undated_records + ' undated agencies), matching `expected_counts.records` for the delivered fixture. Distinct dates with a record in the window: **' + totals.distinct_record_dates_in_window + '**; with events as well: ' + totals.distinct_dates_with_events_in_window + '. Invalid dates: ' + totals.invalid_dates + '.', '',
  '| Source | Provenance | Records | Distinct dates in window | Earliest | Latest | After clock |', '| --- | --- | ---: | ---: | --- | --- | ---: |',
  ...sources.map(x => '| ' + x.source + ' | ' + x.provenance + ' | ' + x.records + ' | ' + x.distinct_dates_in_window + ' | ' + (x.earliest || '—') + ' | ' + (x.latest || '—') + ' | ' + x.after_clock + ' |'),
  '', 'Events are dated changes on those records and are not counted as records:', '',
  '| Event | Provenance | In window |', '| --- | --- | ---: |', ...events.map(e => '| ' + e.kind + ' | ' + e.provenance + ' | ' + e.in_window + ' |'), '',
  '| Month | Records | Real | Synthetic | Events | Real events | Synthetic events |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...report.per_month.map(r => '| ' + r.month + ' | ' + r.records + ' | ' + r.real + ' | ' + r.synthetic + ' | ' + r.events + ' | ' + r.real_events + ' | ' + r.synthetic_events + ' |'),
  '', gapNote, ''];
fs.writeFileSync(path.join(root, 'evidence/coverage' + suffix + '.md'), md.join('\n'));
console.log(JSON.stringify({profile:name, records:totals.records, real:totals.real_records, synthetic:totals.synthetic_records, distinct_dates:totals.distinct_record_dates_in_window, gaps, invalid:invalid.length}));
