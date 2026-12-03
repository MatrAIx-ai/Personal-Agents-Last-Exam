'use strict';
// Reproducible coverage report (proposal §4 "Synthetic data and assets" check; DESIGN §15 Data; docs/submission-evidence.md).
// Counts represented dates in America/Chicago over 2025-01-01..2026-12-31, never file or generation dates.
//   node scripts/coverage-report.cjs [--out DIR]    the default seed with its staged schedule, each slice listed in data/manifest.json (cut in
//                                                   memory from data/timeline.json by scripts/slice-seed.cjs), the minimal fixture, and as source
//                                                   data the timeline, the transcripts kept only in source data and data/anchors; with the
//                                                   dataset counts against their ranges (proposal §4, or a package choice with its reason)
//   node scripts/coverage-report.cjs --seed S --clock ISO [--schedule E] [--label L] ... [--out DIR]
// Writes <out>/coverage.json and <out>/coverage.md (default evidence/). Exits 1 when any seed holds activity dated after its clock, a staged
// event is dated before it, or a dataset count lies outside its range.
const fs = require('node:fs'), path = require('node:path');
const z = require('../src/zones.cjs');
const model = require('../src/model.cjs');
const {root, readJson, writeJson, sha256:sha} = require('./lib.cjs');

const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/Chicago';
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const COLUMNS = ['scheduled', 'activity', 'staged'], PARTITIONS = ['real', 'mixed', 'synthetic'];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ms = v => Date.parse(DATE_ONLY.test(v) ? v + 'T12:00:00Z' : v);
const valid = v => typeof v === 'string' && Number.isFinite(ms(v));
const pad = n => String(n).padStart(2, '0');
function dayOf(v) {
  if (DATE_ONLY.test(v)) return v;
  const p = z.localParts(ms(v), TZ);
  return p.year + '-' + pad(p.month) + '-' + pad(p.day);
}
const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000) + 1;
const rel = p => path.relative(root, path.resolve(p)).split(path.sep).join('/');
const zeros = () => Object.fromEntries(MONTHS.map(m => [m, 0]));

// One row per counted fact: column, type, record ID, the authoritative date, every dated field it carries and its partition.
// Scheduled: bookings by start (single meetings and occurrences, cancelled ones apart). Activity: held meetings by actual_start, segments
// by join, chat lines, recordings by recording_start, transcripts and summaries by ready_at, shares by shared_at, accesses, received
// shares by received_at, invitee and summary emails by sent_at, trash by trashed_at, deletions, refused joins and never-started records.
function rows(data, partitions = {}) {
  const out = [], part = (id, fallback) => partitions[id] ? partitions[id].partition || 'mixed' : fallback;
  const push = (column, type, id, primary, all, partition = 'synthetic') => out.push({column, type, id, primary, all:all.filter(v => v !== null && v !== undefined), partition:part(id.split('#')[0], partition)});
  for (const m of data.meetings) {
    if (m.kind === 'single') push('scheduled', (m.role === 'host' ? 'meeting_hosted' : 'meeting_invited') + (m.status === 'cancelled' ? '_cancelled' : ''), m.meeting_id, m.start, [m.start]);
    for (const o of m.occurrences) push('scheduled', (m.role === 'host' ? 'occurrence_hosted' : 'occurrence_invited') + (o.status === 'cancelled' ? '_cancelled' : ''), o.occurrence_id, o.start, [o.start]);
  }
  for (const i of data.instances) {
    push('activity', i.role === 'host' ? 'held_hosted' : 'held_attended', i.instance_id, i.actual_start, [i.actual_start, i.actual_end]);
    i.participants.forEach((p, k) => p.segments.forEach((s, j) => push('activity', 'segment', i.instance_id + '#p' + k + 's' + j, s.join, [s.join, s.leave])));
    i.chat.forEach((l, k) => push('activity', 'chat_line', i.instance_id + '#chat' + k, l.at, [l.at]));
  }
  for (const r of data.recordings) {
    push('activity', 'recording', r.recording_id, r.recording_start, [r.recording_start, r.processed_at]);
    if (r.transcript.ready_at) push('activity', 'transcript', r.recording_id + '#transcript', r.transcript.ready_at, [r.transcript.ready_at]);
    if (r.sharing.shared_at) push('activity', 'share', r.recording_id + '#share', r.sharing.shared_at, [r.sharing.shared_at]);
    if (r.trash) push('activity', 'trashed', r.recording_id + '#trash', r.trash.trashed_at, [r.trash.trashed_at]);
    if (r.deleted_at) push('activity', 'deleted', r.recording_id + '#deleted', r.deleted_at, [r.deleted_at]);
  }
  for (const s of data.summaries) push('activity', 'summary', s.summary_id, s.ready_at, [s.ready_at]);
  for (const e of data.invitee_emails) push('activity', 'invitee_email', e.email_id, e.sent_at, [e.sent_at]);
  for (const e of data.summary_emails) push('activity', 'summary_email', e.email_id, e.sent_at, [e.sent_at]);
  for (const s of data.received_shares) push('activity', 'received_share', s.share_id, s.received_at, [s.received_at, s.revoked_at]);
  for (const a of data.access_attempts) push('activity', 'access_attempt', a.event_id, a.at, [a.at]);
  for (const j of data.refused_joins) push('activity', 'refused_join', j.event_id + '#' + j.attendee_index, j.at, [j.at]);
  for (const n of data.never_started) push('activity', 'never_started', n.event_id, n.at, [n.at]);
  return out;
}
// Every activity date and every App history entry must be at or before the clock (bookings may follow it): the rows above plus meeting
// created/updated/last-change times, occurrence updated_at and each history list.
function afterClock(data, activityRows, clockMs) {
  const v = [], late = (type, id, at) => {if (valid(at) && ms(at) > clockMs) v.push({record_type:type, record_id:id, at});};
  for (const r of activityRows) for (const at of r.all) late(r.type, r.id, at);
  for (const m of data.meetings) {
    late('meeting created_at', m.meeting_id, m.created_at); late('meeting updated_at', m.meeting_id, m.updated_at);
    if (m.last_change) late('meeting last_change', m.meeting_id, m.last_change.at);
    for (const o of m.occurrences) late('occurrence updated_at', o.occurrence_id, o.updated_at);
  }
  for (const h of data.history || []) late('account history', data.account_id, h.at);
  for (const [list, key] of [['meetings', 'meeting_id'], ['instances', 'instance_id'], ['recordings', 'recording_id'], ['summaries', 'summary_id'], ['received_shares', 'share_id']]) {
    for (const r of data[list]) for (const h of r.history) late(list + ' history', r[key], h.at);
  }
  const seen = new Set();
  return v.filter(x => {const k = x.record_type + '|' + x.record_id + '|' + x.at; return seen.has(k) ? false : seen.add(k);});
}

function seedReport({label, seed, clock, schedule = null, partitions = {}, scope = 'evaluation dataset'}) {
  const data = seed.json, clockMs = Date.parse(clock), invalid = [];
  const all = rows(data, partitions);
  const events = schedule ? (Array.isArray(schedule.json) ? schedule.json : schedule.json.events || []) : [];
  for (const e of events) {
    const p = e.payload || {}, kind = p.outcome || p.kind || '';
    all.push({column:'staged', type:'event:' + e.operation.replace(/^quorumble\./, '') + (kind ? ':' + kind : ''), id:e.event_id, primary:e.at, all:[e.at], partition:'synthetic'});
  }
  const types = new Map(), perMonth = Object.fromEntries(MONTHS.map(m => [m, Object.fromEntries([...COLUMNS, ...PARTITIONS].map(k => [k, 0]))]));
  const distinct = Object.fromEntries(['all', ...COLUMNS].map(k => [k, new Set()]));
  const span = {all:[null, null], activity:[null, null], scheduled:[null, null], staged:[null, null]};
  const widen = (k, d) => {if (!span[k][0] || d < span[k][0]) span[k][0] = d; if (!span[k][1] || d > span[k][1]) span[k][1] = d;};
  const activityDays = new Set();
  for (const r of all) {
    const key = r.column + '|' + r.type + '|' + r.partition;
    if (!types.has(key)) types.set(key, {type:r.type, column:r.column, partition:r.partition, entries:0, distinct:new Set(), earliest:null, latest:null, after_clock:0, out_of_window:0, per_month:zeros()});
    const t = types.get(key);
    t.entries++;
    for (const v of r.all) {
      if (!valid(v)) {invalid.push({record_type:r.type, record_id:r.id, value:v}); continue;}
      const d = dayOf(v);
      if (inWindow(d)) {t.distinct.add(d); distinct.all.add(d); distinct[r.column].add(d);}
    }
    if (!valid(r.primary)) continue;
    const d = dayOf(r.primary);
    if (ms(r.primary) > clockMs) t.after_clock++;
    if (!inWindow(d)) {t.out_of_window++; continue;}
    t.per_month[d.slice(0, 7)]++;
    perMonth[d.slice(0, 7)][r.column]++; perMonth[d.slice(0, 7)][r.partition]++;
    if (!t.earliest || d < t.earliest) t.earliest = d;
    if (!t.latest || d > t.latest) t.latest = d;
    widen('all', d); widen(r.column, d);
    if (r.column === 'activity') activityDays.add(d);
  }
  const typeRows = [...types.values()].sort((a, b) => COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) || a.type.localeCompare(b.type) || a.partition.localeCompare(b.partition))
    .map(({distinct:dd, ...t}) => ({...t, distinct_dates:dd.size}));
  const activityRows = all.filter(r => r.column === 'activity');
  const violations = afterClock(data, activityRows, clockMs);
  const early = events.filter(e => valid(e.at) && ms(e.at) < clockMs).map(e => ({event_id:e.event_id, operation:e.operation, at:e.at}));
  const unordered = events.filter((e, i) => i && ms(e.at) < ms(events[i - 1].at)).map(e => e.event_id);
  let longest = null, prev = null;
  for (const d of [...activityDays].sort()) {
    if (prev) {const gap = daysBetween(prev, d) - 2; if (gap > 0 && (!longest || gap > longest.days)) longest = {from:addDays(prev, 1), to:addDays(d, -1), days:gap};}
    prev = d;
  }
  const clockDay = dayOf(clock), quietTail = activityDays.size ? daysBetween(dayOf([...activityDays].sort().pop()), clockDay) - 1 : null;
  return {
    label, scope, seed:{path:seed.path, sha256:seed.sha256, bytes:seed.bytes}, clock,
    schedule:schedule ? {path:schedule.path, sha256:schedule.sha256, events:events.length} : null,
    totals:{seed_records:model.records(data).length, dated_entries:all.length, scheduled:all.filter(r => r.column === 'scheduled').length, activity:activityRows.length, staged:events.length,
      out_of_window:typeRows.reduce((s, t) => s + t.out_of_window, 0), invalid_dates:invalid.length, by_partition:Object.fromEntries(PARTITIONS.map(p => [p, all.filter(r => r.partition === p).length]))},
    distinct_dates_in_window:{all:distinct.all.size, scheduled:distinct.scheduled.size, activity:distinct.activity.size, staged:distinct.staged.size},
    earliest:span.all[0], latest:span.all[1], scheduled_earliest:span.scheduled[0], scheduled_latest:span.scheduled[1], activity_earliest:span.activity[0], activity_latest:span.activity[1],
    staged_earliest:span.staged[0], staged_latest:span.staged[1],
    types:typeRows, per_month:perMonth,
    gaps:{months_without_activity:MONTHS.filter(m => perMonth[m].activity === 0), months_without_scheduled:MONTHS.filter(m => perMonth[m].scheduled === 0),
      months_without_any_record:MONTHS.filter(m => COLUMNS.every(k => perMonth[m][k] === 0)), longest_activity_gap:longest, days_from_last_activity_to_clock:quietTail},
    invalid_dates:invalid, dates:[...distinct.all].sort(),
    checks:{
      activity_not_after_clock:{passed:violations.length === 0, violations:violations.slice(0, 50), count:violations.length},
      staged_events_not_before_clock:{passed:early.length === 0, violations:early},
      staged_events_in_at_order:{passed:unordered.length === 0, violations:unordered}
    }
  };
}

// Source data: the timeline's steps (book, events, labels) by step date, the transcripts kept only in source data (recordings deleted by the
// default clock) by ready date, and the anchors' dated facts (IANA transitions, OPM holidays; AMI statistics are undated aggregates).
function sourceReport({source, description, partition, sha256, items, undated = 0, clock = null, byKind = null, dataset = false}) {
  const dd = new Set(), perMonth = zeros();
  let earliest = null, latest = null, outside = 0, after = 0;
  for (const v of items) {
    const d = dayOf(v);
    if (clock && ms(v) > Date.parse(clock)) after++;
    if (!inWindow(d)) {outside++; continue;}
    dd.add(d); perMonth[d.slice(0, 7)]++;
    if (!earliest || d < earliest) earliest = d;
    if (!latest || d > latest) latest = d;
  }
  return {source, description, partition, dataset, sha256, records:items.length + undated, dated:items.length, undated, distinct_dates:dd.size, earliest, latest, out_of_window:outside,
    ...(clock ? {after_default_clock:after} : {}), ...(byKind ? {by_kind:byKind} : {}), per_month:perMonth, dates:[...dd].sort()};
}
function datasetSources(defaultClock, seedJson) {
  const out = [], at = p => path.join(root, p), file = p => fs.readFileSync(at(p));
  if (fs.existsSync(at('data/timeline.json'))) {
    const raw = file('data/timeline.json'), tl = JSON.parse(raw), steps = tl.steps;
    out.push(sourceReport({source:'data/timeline.json', description:'every step of the history (bookings, events as Infra applies them, evaluator labels); steps after the default clock are the staged December activity',
      partition:'synthetic (mixed records listed in data/partitions.json)', dataset:true, sha256:sha(raw), items:steps.map(s => s.at), clock:defaultClock,
      byKind:steps.reduce((m, s) => ({...m, [s.op || s.k]:(m[s.op || s.k] || 0) + 1}), {})}));
    const kept = new Set(seedJson.recordings.filter(r => r.transcript.cues.length).map(r => r.recording_id));
    const only = steps.filter(s => s.op === 'transcript.ready' && Date.parse(s.at) <= Date.parse(defaultClock) && !kept.has(s.payload.recording_id));
    out.push(sourceReport({source:'data/timeline.json + data/text (transcripts in source data only)', description:'transcripts of her recordings deleted by the default clock, by ready date; the text is referenced by brief ID',
      partition:'synthetic', dataset:true, sha256:sha(raw), items:only.map(s => s.at)}));
  }
  for (const name of ['iana-tz', 'opm-holidays', 'ami-corpus']) {
    const p = 'data/anchors/' + name + '.json';
    if (!fs.existsSync(at(p))) continue;
    const raw = file(p), j = JSON.parse(raw);
    if (name === 'iana-tz') out.push(sourceReport({source:p, description:'IANA ' + j.release.version + ' transitions of the five dataset zones (one record per transition)', partition:'real', sha256:sha(raw),
      items:j.zones.flatMap(x => x.transitions.map(t => t.utc)), undated:j.zones.filter(x => !x.transitions.length).length}));
    if (name === 'opm-holidays') out.push(sourceReport({source:p, description:'OPM federal holidays 2025 and 2026 (one record per listed holiday)', partition:'real', sha256:sha(raw),
      items:Object.values(j.holidays).flat().map(h => h.date)}));
    if (name === 'ami-corpus') out.push(sourceReport({source:p, description:'AMI Meeting Corpus aggregate statistics (one undated record; parameters of cue timing)', partition:'real', sha256:sha(raw), items:[], undated:1}));
  }
  return out;
}

// The dataset counts against their ranges (proposal §4, or a package choice with its reason), recomputed from the committed files with the
// generator's own counting.
function datasetCounts(seedJson) {
  const G = require('./generate-dataset.cjs'), S = require('./slice-seed.cjs');
  const tl = S.loadTimeline(), T = new S.Texts();
  return G.counts(seedJson, G.wordRanges(T, G.transcriptGroups(seedJson, tl)));
}

function report({seeds, sources = [], counts = null}) {
  const r = {schema:'pale.environment-coverage-report.v1', app_id:'quorumble', dataset:'contribution/dataset.json', window:WINDOW, time_zone:TZ,
    counting:'Each dated field is normalized to a calendar date in America/Chicago. An entry is placed in the month of its authoritative date. Columns: scheduled ' +
      '(bookings by start: single meetings and occurrences, cancelled ones as their own types; they may follow the clock), activity (held meetings by actual_start, ' +
      'segments by join, chat lines by at, recordings by recording_start, transcripts and summaries by ready_at, shares by shared_at, accesses by at, received shares ' +
      'by received_at, invitee and summary emails by sent_at, trash by trashed_at, deletions by deleted_at, refused joins and never-started records by at; none may ' +
      'follow the clock), staged (the events of the staged schedule by at, after the clock). The after-clock check also covers meeting and occurrence change times ' +
      'and every App history entry. Distinct dates count every dated field an entry carries: its authoritative date, plus actual_end (held meetings), leave ' +
      '(segments), processed_at (recordings) and revoked_at (received shares); months use the authoritative date only. ' +
      'Partition: a record named in data/partitions.json is mixed (one field sourced from an anchor); everything else in a seed is ' +
      'synthetic; the anchors are real and reported as source data. Sparse and empty months are reported as they are.',
    seeds:seeds.map(seedReport), sources};
  const span = list => {const d = [...new Set(list)].sort(); return {distinct_dates_in_window:d.length, earliest:d[0] || null, latest:d[d.length - 1] || null};};
  const evaluation = s => s.scope.startsWith('evaluation dataset');
  r.global = {...span([...r.seeds.filter(evaluation).flatMap(s => s.dates), ...sources.filter(s => s.dataset).flatMap(s => s.dates)]),
    note:'deduplicated over the evaluation dataset only: the default seed with its staged schedule, the slices, the timeline and the transcripts kept in source data',
    reported_apart:{smoke_fixture:span(r.seeds.filter(s => !evaluation(s)).flatMap(s => s.dates)), anchors:span(sources.filter(s => !s.dataset).flatMap(s => s.dates)),
      every_source:span([...r.seeds.flatMap(s => s.dates), ...sources.flatMap(s => s.dates)])}};
  if (counts) r.counts = counts;
  for (const s of [...r.seeds, ...r.sources]) delete s.dates;
  r.passed = r.seeds.every(s => s.checks.activity_not_after_clock.passed && s.checks.staged_events_not_before_clock.passed && s.checks.staged_events_in_at_order.passed) &&
    (!counts || Object.values(counts).every(c => c.within));
  return r;
}

const cell = v => v === null || v === undefined ? '-' : String(v);
const spanText = g => g.distinct_dates_in_window + ' distinct dates' + (g.earliest ? ' (' + g.earliest + ' to ' + g.latest + ')' : '');
function markdown(r) {
  const md = ['# Data coverage: Quorumble', '',
    'Window **' + r.window.start + ' to ' + r.window.end + '**, time zone `' + r.time_zone + '`. Reproduce from `apps/quorumble`: `node scripts/coverage-report.cjs` (rewrites this file and `coverage.json`).', '',
    'Overall: **' + (r.passed ? 'passed' : 'FAILED') + '** (no seed activity after its clock, no staged event before it or out of order' + (r.counts ? ', every dataset count inside its range' : '') + ').', '',
    'Global deduplicated distinct dates in the window over the evaluation dataset (the default seed with its staged schedule, the slices, the timeline and the transcripts kept in source data): **' +
      r.global.distinct_dates_in_window + '** (' + cell(r.global.earliest) + ' to ' + cell(r.global.latest) + '). Reported apart: the smoke fixture, ' + spanText(r.global.reported_apart.smoke_fixture) +
      '; the anchors\' dated facts (IANA transitions, OPM holidays), ' + spanText(r.global.reported_apart.anchors) + '; every source together, ' + spanText(r.global.reported_apart.every_source) + '.', '', r.counting, ''];
  if (r.counts) {
    md.push('## Dataset counts against their ranges', '', 'Each range is the proposal\'s (§4 Synthetic data) unless it is marked a package choice, with its reason; the default seed at its clock, ' +
      'transcripts split between the seed and source data (recomputed from the committed files).', '',
      '| Count | Value | Range | Range from | Inside | Note |', '| --- | ---: | --- | --- | --- | --- |',
      ...Object.entries(r.counts).map(([k, v]) => '| ' + [k, v.count, v.range.join('-'), v.basis || 'proposal §4', v.within ? 'yes' : '**no**', v.note || ''].join(' | ') + ' |'), '');
  }
  for (const s of r.seeds) {
    const c = s.checks;
    md.push('## ' + s.label, '', 'Scope: ' + s.scope + '. Seed `' + s.seed.path + '` (SHA-256 `' + s.seed.sha256 + '`, ' + s.seed.bytes + ' bytes), clock `' + s.clock + '`' +
      (s.schedule ? ', staged schedule `' + s.schedule.path + '` (SHA-256 `' + s.schedule.sha256 + '`, ' + s.schedule.events + ' events)' : ', no staged schedule') + '.', '',
      '- Seed records (as loaded by Core): ' + s.totals.seed_records + '; dated entries: ' + s.totals.dated_entries + ' (scheduled ' + s.totals.scheduled + ', activity ' + s.totals.activity + ', staged ' + s.totals.staged +
        '); real ' + s.totals.by_partition.real + ', mixed ' + s.totals.by_partition.mixed + ', synthetic ' + s.totals.by_partition.synthetic + '.',
      '- Distinct dates in the window: **' + s.distinct_dates_in_window.all + '** (scheduled ' + s.distinct_dates_in_window.scheduled + ', activity ' + s.distinct_dates_in_window.activity + ', staged ' + s.distinct_dates_in_window.staged + ').',
      '- Earliest ' + cell(s.earliest) + ', latest ' + cell(s.latest) + '; scheduled ' + cell(s.scheduled_earliest) + ' to ' + cell(s.scheduled_latest) + '; activity ' + cell(s.activity_earliest) + ' to ' +
        cell(s.activity_latest) + '; staged ' + cell(s.staged_earliest) + ' to ' + cell(s.staged_latest) + '. Out of window: ' + s.totals.out_of_window + '. Invalid dates: ' + s.totals.invalid_dates + '.',
      '- Activity after the clock: ' + (c.activity_not_after_clock.passed ? 'none' : '**' + c.activity_not_after_clock.count + '**: ' + c.activity_not_after_clock.violations.slice(0, 20).map(v => v.record_type + ' ' + v.record_id + ' ' + v.at).join('; ')) + '.',
      '- Staged events before the clock: ' + (c.staged_events_not_before_clock.passed ? 'none' : '**' + c.staged_events_not_before_clock.violations.length + '**') + '; out of at order: ' +
        (c.staged_events_in_at_order.passed ? 'none' : '**' + c.staged_events_in_at_order.violations.length + '**') + '.', '',
      '| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |', '| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |',
      ...s.types.map(t => '| ' + [t.type, t.column, t.partition, t.entries, t.distinct_dates, cell(t.earliest), cell(t.latest), t.after_clock, t.out_of_window].join(' | ') + ' |'), '',
      '| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...MONTHS.map(m => '| ' + [m, ...COLUMNS.map(k => s.per_month[m][k]), ...PARTITIONS.map(k => s.per_month[m][k])].join(' | ') + ' |'), '',
      'Gaps: months without activity: ' + (s.gaps.months_without_activity.join(', ') || 'none') + '; months without scheduled meetings: ' + (s.gaps.months_without_scheduled.join(', ') || 'none') +
        '; months without any record: ' + (s.gaps.months_without_any_record.join(', ') || 'none') + '.' + (s.gaps.longest_activity_gap ? ' Longest run of days without activity: ' +
        s.gaps.longest_activity_gap.days + ' (' + s.gaps.longest_activity_gap.from + ' to ' + s.gaps.longest_activity_gap.to + ').' : '') +
        (s.gaps.days_from_last_activity_to_clock !== null ? ' Days between the last activity date and the clock date: ' + s.gaps.days_from_last_activity_to_clock + '.' : ''), '');
  }
  md.push('## Source data', '');
  if (!r.sources.length) md.push('No source data files were given.', '');
  else md.push('The timeline (every step of the history, including the staged December events after the default clock), the transcripts kept only in source data, and the anchors ' +
    'the generator reads; URLs, terms and retrieval dates are in `contribution/dataset.json` and in each anchor file.', '',
    '| Source | What | Partition | Records | Dated | Distinct dates | Earliest | Latest | Out of window | SHA-256 |', '| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- |',
    ...r.sources.map(s => '| ' + [s.source, s.description, s.partition, s.records, s.dated, s.distinct_dates, cell(s.earliest), cell(s.latest), s.out_of_window, '`' + s.sha256.slice(0, 16) + '`'].join(' | ') + ' |'), '',
    ...r.sources.filter(s => s.by_kind).map(s => '`' + s.source + '` steps by kind: ' + Object.entries(s.by_kind).map(([k, n]) => k + ' ' + n).join(', ') + (s.after_default_clock !== undefined ? '; after the default clock: ' + s.after_default_clock : '') + '.'), '',
    'Records by month:', '', '| Month | ' + r.sources.map((s, k) => 'S' + (k + 1)).join(' | ') + ' |', '| --- |' + r.sources.map(() => ' ---: |').join(''),
    ...MONTHS.map(m => '| ' + [m, ...r.sources.map(s => s.per_month[m])].join(' | ') + ' |'), '', r.sources.map((s, k) => 'S' + (k + 1) + ' = `' + s.source + '`').join('; ') + '.', '');
  return md.join('\n');
}

function load(p) {
  const raw = fs.readFileSync(p);
  return {path:rel(p), sha256:sha(raw), bytes:raw.length, json:JSON.parse(raw)};
}
const inMemory = (label, json) => {const text = JSON.stringify(json) + '\n'; return {path:label, sha256:sha(text), bytes:Buffer.byteLength(text), json};};
function defaults() {
  const at = p => path.join(root, p), seeds = [], manifest = fs.existsSync(at('data/manifest.json')) ? readJson(at('data/manifest.json')) : null;
  const partitions = fs.existsSync(at('data/partitions.json')) ? readJson(at('data/partitions.json')).records : {};
  seeds.push({label:'Minimal smoke fixture', scope:'smoke fixture only (fixtures/minimal.json at fixtures/clock.json), not the evaluation dataset', seedFile:load(at('fixtures/minimal.json')),
    clock:readJson(at('fixtures/clock.json')).initial_time, partitions:{}});
  if (!manifest || !fs.existsSync(at('data/default-seed.json'))) return {seeds, sources:[], counts:null};
  const seedFile = load(at('data/default-seed.json'));
  seeds.push({label:'Default seed', scope:'evaluation dataset: the default seed and its staged December schedule', seedFile, clock:manifest.clock,
    scheduleFile:fs.existsSync(at('data/staged-schedule.json')) ? load(at('data/staged-schedule.json')) : null, partitions});
  const S = require('./slice-seed.cjs'), tl = S.loadTimeline(), T = new S.Texts();
  for (const {clock} of manifest.slices || []) {
    const cut = S.slice(tl, clock, {T});
    seeds.push({label:'Slice at ' + clock, scope:'evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock ' + clock + ', cut in memory from data/timeline.json)', clock,
      seedFile:inMemory('data/timeline.json cut at ' + clock + ' (in memory, not committed)', cut.seed), partitions});
  }
  return {seeds, sources:datasetSources(manifest.clock, seedFile.json), counts:datasetCounts(seedFile.json)};
}

function parseArgs(argv) {
  const seeds = [];
  let out = path.join(root, 'evidence'), cur = null;
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--seed') {cur = {seed:v}; seeds.push(cur); i++;}
    else if (['--clock', '--schedule', '--label', '--scope'].includes(k)) {if (!cur) throw new Error(k + ' must follow --seed'); cur[k.slice(2)] = v; i++;}
    else if (k === '--out') {out = path.resolve(v); i++;}
    else throw new Error('unknown argument ' + k);
  }
  return {seeds, out};
}
const spec = s => ({label:s.label || s.seedFile.path, scope:s.scope || 'evaluation dataset', seed:s.seedFile, clock:s.clock, schedule:s.scheduleFile || null, partitions:s.partitions || {}});

function main(argv) {
  const args = parseArgs(argv);
  let input;
  if (args.seeds.length) {
    input = {seeds:args.seeds.map(s => {
      const seedFile = load(s.seed), clock = s.clock || seedFile.json.clock;
      if (!Number.isFinite(Date.parse(clock))) throw new Error('A valid --clock is needed for ' + s.seed);
      return {label:s.label, scope:s.scope, seedFile, clock, scheduleFile:s.schedule ? load(s.schedule) : null};
    }), sources:[], counts:null};
  } else input = defaults();
  const r = report({seeds:input.seeds.map(spec), sources:input.sources, counts:input.counts});
  fs.mkdirSync(args.out, {recursive:true});
  writeJson(path.join(args.out, 'coverage.json'), r, 1);
  fs.writeFileSync(path.join(args.out, 'coverage.md'), markdown(r));
  console.log(JSON.stringify({passed:r.passed, global_distinct_dates:r.global.distinct_dates_in_window, seeds:r.seeds.map(s => ({label:s.label, seed_records:s.totals.seed_records, dated_entries:s.totals.dated_entries,
    scheduled:s.totals.scheduled, activity:s.totals.activity, staged:s.totals.staged, distinct_dates:s.distinct_dates_in_window.all, after_clock:s.checks.activity_not_after_clock.count,
    months_without_activity:s.gaps.months_without_activity.length, partitions:s.totals.by_partition})), sources:r.sources.map(s => s.source + ' ' + s.records),
    counts_outside:r.counts ? Object.entries(r.counts).filter(([, v]) => !v.within).map(([k]) => k) : null}));
  return r.passed ? 0 : 1;
}

module.exports = {report, markdown, rows, afterClock, dayOf, main, WINDOW, TZ};
if (require.main === module) process.exitCode = main(process.argv.slice(2));
