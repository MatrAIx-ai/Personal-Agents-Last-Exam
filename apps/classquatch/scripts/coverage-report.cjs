'use strict';
// Reproducible coverage report (docs/submission-evidence.md section 3; proposal section 4, Synthetic data and assets).
// Counts represented occurrence dates in America/Denver over 2025-01-01..2026-12-31, never file or generation dates.
//   node scripts/coverage-report.cjs                      minimal fixture, data/default-seed.json with its schedule, each slice in data/manifest.json
//                                                         (cut in memory from data/timeline.json by scripts/slice-seed.cjs), data/anchors/*.json and
//                                                         data/sources/*.json as source data, partitions from data/partitions.json
//   node scripts/coverage-report.cjs --seed S --clock ISO|clock.json [--schedule E] [--label L] ... [--source F] [--partitions P] [--out DIR]
// Writes <out>/coverage.json and <out>/coverage.md (default evidence/). Exits 1 when seed activity is dated after its clock
// or a staged event is dated before it.
const fs = require('node:fs'), path = require('node:path');
const dates = require('../src/dates.cjs');
const model = require('../src/model.cjs');

const {root, readJson, writeJson, jsonFiles, sha256:sha} = require('./lib.cjs');
const WINDOW = {start:'2025-01-01', end:'2026-12-31'}, TZ = 'America/Denver';
const DEFAULT_CLOCK = '2026-11-30T08:00:00-07:00';
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const COLUMNS = ['scheduled', 'activity', 'staged'], PARTITIONS = ['real', 'mixed', 'synthetic'];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const QUIET_RULE = 'A quiet window (the days before the first term, between one term\'s last finals day and the next term\'s first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item\'s available_from, or, for an item without available_from, before its term\'s first class day (an instructor posting a coming term\'s or week\'s items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit'});

const ms = v => Date.parse(DATE_ONLY.test(v) ? v + 'T12:00:00Z' : v);
const valid = v => typeof v === 'string' && Number.isFinite(ms(v));
function dayOf(v) {
  if (DATE_ONLY.test(v)) return v;
  const p = Object.fromEntries(fmt.formatToParts(new Date(v)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
}
const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000) + 1;
const rel = p => path.relative(root, path.resolve(p)).split(path.sep).join('/');
const zeros = () => Object.fromEntries(MONTHS.map(m => [m, 0]));

function termDays(term) {
  return [term.starts_on, term.classes_end_on, term.finals_start_on, term.finals_end_on, term.grades_due_on, term.withdrawal_deadline_on,
    ...(term.breaks || []).flatMap(b => [b.starts_on, b.ends_on])].filter(Boolean);
}

// One row per counted record: column, type, partition, the authoritative date and every dated field it carries.
function rows(data, partitions = {}) {
  const out = [], push = (column, type, id, primary, all, partition = 'synthetic', extra = {}) => out.push({column, type, id, primary, all:all.filter(v => v != null), partition:partitions[id] || partition, ...extra});
  const termDates = new Set((data.terms || []).flatMap(termDays));
  const termStart = new Map((data.courses || []).map(c => [c.course_id, ((data.terms || []).find(t => t.term_id === c.term_id) || {}).starts_on]));
  for (const t of data.terms || []) push('scheduled', 'term_calendar', t.term_id, t.starts_on, termDays(t), 'real');
  for (const it of data.items || []) {
    const opens = it.available_from || termStart.get(it.course_id), advance = valid(it.published_at) && valid(opens || '') && ms(it.published_at) < ms(opens) && !(DATE_ONLY.test(opens) && dayOf(it.published_at) >= opens);
    push('activity', advance ? 'item_published_advance' : 'item_published', it.item_id, it.published_at, [it.published_at], 'synthetic', {advance});
    if (it.removed) continue;
    if (it.kind === 'course_event') {
      const ce = it.course_event, partition = termDates.has(dayOf(ce.starts_at)) ? 'mixed' : 'synthetic';
      push('scheduled', 'course_event', it.item_id, ce.starts_at, [ce.starts_at, ce.ends_at], partition);
      continue;
    }
    const d = dates.effectiveDates(data, it);
    if (d.due_at) push('scheduled', it.kind === 'discussion' ? 'due_initial_post' : 'due_' + it.kind, it.item_id, d.due_at, [d.due_at]);
    if (d.replies_due_at) push('scheduled', 'due_replies', it.item_id, d.replies_due_at, [d.replies_due_at]);
    if (it.kind === 'quiz' && d.available_from) push('scheduled', 'quiz_window', it.item_id, d.available_from, [d.available_from, d.available_until]);
  }
  for (const a of data.announcements || []) push('activity', 'announcement', a.announcement_id, a.posted_at, [a.posted_at]);
  for (const a of data.quiz_attempts || []) push('activity', 'quiz_attempt', a.attempt_id, a.started_at, [a.started_at, a.submitted_at, ...a.answers.map(x => x.saved_at)]);
  for (const s of data.submissions || []) for (const a of s.attempts) push('activity', 'submission_attempt', s.submission_id + '#' + a.attempt, a.submitted_at, [a.submitted_at]);
  for (const p of data.posts || []) push('activity', p.author_role === 'student' ? 'post_student' : 'post_' + p.author_role, p.post_id, p.posted_at, [p.posted_at, p.deleted_at, ...p.revisions.map(r => r.replaced_at)]);
  for (const g of data.grades || []) push('activity', 'grade', g.grade_id, g.graded_at, [g.graded_at, ...g.history.map(h => h.at)]);
  for (const f of data.feedback || []) push('activity', 'feedback', f.feedback_id, f.posted_at, [f.posted_at]);
  for (const e of data.extensions || []) {
    push('activity', 'extension_request', e.extension_id, e.requested_at, [e.requested_at, e.withdrawn_at]);
    if (e.decided_at) push('activity', 'extension_decision', e.extension_id, e.decided_at, [e.decided_at]);
  }
  for (const o of data.overrides || []) push('activity', 'override', o.override_id, o.set_at, [o.set_at]);
  for (const a of data.accommodations || []) push('activity', 'accommodation', a.accommodation_id, a.set_at, [a.set_at]);
  for (const n of data.notices || []) push('activity', 'notice', n.notice_id, n.created_at, [n.created_at]);
  for (const c of data.courses || []) if (c.concluded_at) push('activity', 'course_concluded', c.course_id, c.concluded_at, [c.concluded_at]);
  return out;
}

const ID_KEYS = {terms:'term_id', courses:'course_id', rubrics:'rubric_id', items:'item_id', overrides:'override_id', accommodations:'accommodation_id', quiz_attempts:'attempt_id',
  submissions:'submission_id', posts:'post_id', grades:'grade_id', feedback:'feedback_id', announcements:'announcement_id', extensions:'extension_id', notices:'notice_id', deadline_groups:'group_id', people:'participant_id'};
// Every activity field and every history entry must be at or before the clock; scheduled dates may be later.
function afterClock(data, activityRows, clockMs) {
  const v = [];
  for (const r of activityRows) for (const at of r.all) if (valid(at) && ms(at) > clockMs) v.push({record_type:r.type, record_id:r.id, at});
  for (const [key, list] of Object.entries(data)) {
    if (!Array.isArray(list)) continue;
    for (const rec of list) {
      if (!rec || !Array.isArray(rec.history)) continue;
      const id = ID_KEYS[key] || Object.keys(rec).find(k => k.endsWith('_id') && typeof rec[k] === 'string');
      for (const h of rec.history) if (valid(h.at) && ms(h.at) > clockMs) v.push({record_type:key + '.history', record_id:rec[id], at:h.at});
    }
  }
  const seen = new Set();
  return v.filter(x => {const k = x.record_type + '|' + x.record_id + '|' + x.at; return seen.has(k) ? false : seen.add(k);});
}

function quietPeriods(terms) {
  const t = [...terms].sort((a, b) => a.starts_on.localeCompare(b.starts_on)), out = [];
  if (!t.length) return out;
  const named = (from, to) => from.slice(5, 7) <= '07' && to.slice(5, 7) >= '07' && from.slice(0, 4) === to.slice(0, 4) ? 'Summer ' + from.slice(0, 4) : 'Winter break ' + from.slice(0, 4) + '/' + to.slice(2, 4);
  if (t[0].starts_on > WINDOW.start) out.push({name:'Before ' + t[0].name, from:WINDOW.start, to:addDays(t[0].starts_on, -1)});
  for (let i = 1; i < t.length; i++) {
    const from = addDays(t[i - 1].finals_end_on, 1), to = addDays(t[i].starts_on, -1);
    if (from <= to) out.push({name:named(from, to), from, to});
  }
  const last = t[t.length - 1];
  if (last.finals_end_on < WINDOW.end) out.push({name:'After ' + last.name + ' finals', from:addDays(last.finals_end_on, 1), to:WINDOW.end});
  return out.map(p => ({...p, from:p.from < WINDOW.start ? WINDOW.start : p.from, to:p.to > WINDOW.end ? WINDOW.end : p.to})).filter(p => p.from <= p.to);
}

function seedReport({label, seed, clock, schedule = null, partitions = {}, scope = 'evaluation'}) {
  const data = seed.json, clockMs = Date.parse(clock), invalid = [];
  const all = rows(data, partitions);
  const events = schedule ? (Array.isArray(schedule.json) ? schedule.json : schedule.json.events || []) : [];
  for (const e of events) {
    const type = e.operation.replace(/^classquatch\./, '') + (e.payload && e.payload.kind ? ':' + e.payload.kind : '');
    all.push({column:'staged', type:'event:' + type, id:e.event_id, primary:e.at, all:[e.at], partition:partitions[e.event_id] || 'synthetic'});
  }
  const types = new Map(), perMonth = Object.fromEntries(MONTHS.map(m => [m, Object.fromEntries([...COLUMNS, ...PARTITIONS].map(k => [k, 0]))]));
  const distinct = Object.fromEntries(['all', ...COLUMNS].map(k => [k, new Set()]));
  const span = {all:[null, null], activity:[null, null]}, widen = (k, d) => {if (!span[k][0] || d < span[k][0]) span[k][0] = d; if (!span[k][1] || d > span[k][1]) span[k][1] = d;};
  const activityDays = new Map(), rateDays = new Map();
  for (const r of all) {
    const key = r.column + '|' + r.type + '|' + r.partition;
    if (!types.has(key)) types.set(key, {type:r.type, column:r.column, partition:r.partition, entries:0, distinct:new Set(), earliest:null, latest:null, out_of_window:0, after_clock:0, per_month:zeros()});
    const t = types.get(key);
    t.entries++;
    for (const v of r.all) {
      if (!valid(v)) {invalid.push({record_type:r.type, record_id:r.id, value:v}); continue;}
      const d = dayOf(v);
      if (!inWindow(d)) continue;
      t.distinct.add(d); distinct.all.add(d); distinct[r.column].add(d);
    }
    if (!valid(r.primary)) continue;
    const d = dayOf(r.primary);
    if (ms(r.primary) > clockMs) t.after_clock++;
    if (!inWindow(d)) {t.out_of_window++; continue;}
    t.per_month[d.slice(0, 7)]++;
    perMonth[d.slice(0, 7)][r.column]++; perMonth[d.slice(0, 7)][r.partition]++;
    if (!t.earliest || d < t.earliest) t.earliest = d;
    if (!t.latest || d > t.latest) t.latest = d;
    widen('all', d);
    if (r.column === 'activity') {widen('activity', d); activityDays.set(d, (activityDays.get(d) || 0) + 1); if (!r.advance) rateDays.set(d, (rateDays.get(d) || 0) + 1);}
  }
  const typeRows = [...types.values()].sort((a, b) => COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) || a.type.localeCompare(b.type) || a.partition.localeCompare(b.partition))
    .map(({distinct:dd, ...t}) => ({...t, distinct_dates:dd.size}));
  const activityRows = all.filter(r => r.column === 'activity');
  const violations = afterClock(data, activityRows, clockMs);
  const early = events.filter(e => valid(e.at) && ms(e.at) < clockMs).map(e => ({event_id:e.event_id, operation:e.operation, at:e.at}));

  const termRanges = (data.terms || []).map(t => [t.starts_on, t.finals_end_on]);
  const inTerm = d => termRanges.some(([a, b]) => d >= a && d <= b);
  const clockDay = dayOf(clock);
  let termDayCount = 0, termActivity = 0;
  for (const [a, b] of termRanges) {
    const end = b < clockDay ? b : clockDay;
    if (a <= end) termDayCount += daysBetween(a < WINDOW.start ? WINDOW.start : a, end);
  }
  let termAdvance = 0;
  for (const [d, n] of rateDays) if (inTerm(d)) termActivity += n;
  for (const r of activityRows) if (r.advance && valid(r.primary) && inTerm(dayOf(r.primary)) && dayOf(r.primary) <= clockDay) termAdvance++;
  const termRate = termDayCount ? termActivity / termDayCount : 0;
  const termActiveShare = termDayCount ? Math.round([...rateDays.keys()].filter(inTerm).length / termDayCount * 1000) / 1000 : 0;
  const quiet = quietPeriods(data.terms || []).map(p => {
    let activity = 0, advance = 0, scheduled = 0;
    const byType = {};
    for (const r of all) if (valid(r.primary)) {
      const d = dayOf(r.primary);
      if (d < p.from || d > p.to) continue;
      if (r.column === 'activity' && r.advance) advance++;
      else if (r.column === 'activity') {activity++; byType[r.type] = (byType[r.type] || 0) + 1;}
      else if (r.column === 'scheduled') scheduled++;
    }
    const days = daysBetween(p.from, p.to), rate = activity / days, active = [...rateDays.keys()].filter(d => d >= p.from && d <= p.to).length;
    return {...p, days, activity, advance_publications:advance, scheduled, activity_per_day:Math.round(rate * 1000) / 1000, active_days:active, active_day_share:Math.round(active / days * 1000) / 1000,
      low:activity === 0 || rate <= 0.25 * termRate, activity_by_type:byType};
  });

  let longest = null, prev = null;
  for (const d of [...activityDays.keys()].sort()) {
    if (prev) {const gap = daysBetween(prev, d) - 2; if (gap > 0 && (!longest || gap > longest.days)) longest = {from:addDays(prev, 1), to:addDays(d, -1), days:gap};}
    prev = d;
  }
  return {
    label, scope, seed:{path:seed.path, sha256:seed.sha256, bytes:seed.bytes}, clock,
    schedule:schedule ? {path:schedule.path, sha256:schedule.sha256, events:events.length} : null,
    totals:{seed_records:model.records(data).length, distinct_record_ids:new Set(all.map(r => r.id.split('#')[0])).size, dated_entries:all.length, scheduled:all.filter(r => r.column === 'scheduled').length, activity:activityRows.length, staged:events.length,
      out_of_window:typeRows.reduce((s, t) => s + t.out_of_window, 0), invalid_dates:invalid.length,
      by_partition:Object.fromEntries(PARTITIONS.map(p => [p, all.filter(r => r.partition === p).length]))},
    distinct_dates_in_window:{all:distinct.all.size, scheduled:distinct.scheduled.size, activity:distinct.activity.size, staged:distinct.staged.size},
    earliest:span.all[0], latest:span.all[1], activity_earliest:span.activity[0], activity_latest:span.activity[1],
    types:typeRows, per_month:perMonth,
    gaps:{months_without_activity:MONTHS.filter(m => perMonth[m].activity === 0), months_without_any_record:MONTHS.filter(m => COLUMNS.every(c => perMonth[m][c] === 0)), longest_activity_gap:longest},
    quiet_periods:{rule:QUIET_RULE, in_term_activity_per_day:Math.round(termRate * 1000) / 1000, in_term_activity:termActivity, in_term_advance_publications:termAdvance, in_term_days:termDayCount, in_term_active_day_share:termActiveShare, periods:quiet},
    invalid_dates:invalid,
    checks:{
      activity_not_after_clock:{passed:violations.length === 0, violations},
      staged_events_not_before_clock:{passed:early.length === 0, violations:early},
      quiet_periods_low:{passed:quiet.every(p => p.low), fatal:false, not_low:quiet.filter(p => !p.low).map(p => p.name)}
    }
  };
}

// Source records: an anchor file's dated facts (CSU calendar: one record per fact; USGS: one record per gauge daily value), else every list of objects.
function sourceLists(json) {
  if (json.anchor === 'csu-academic-calendar') return [['facts', json.facts.map(f => ({date:f.starts_on}))]];
  if (json.anchor === 'usgs-daily-discharge') return json.gauges.map(g => ['gauges/' + g.site_no, g.values.map(v => ({date:v.split('|')[0]}))]);
  return Array.isArray(json) ? [['', json]] : Object.entries(json).filter(([, v]) => Array.isArray(v) && v.some(x => x && typeof x === 'object'));
}
function sourceReport(file, partitions = {}) {
  const json = file.json, lists = sourceLists(json);
  const out = [];
  for (const [key, list] of lists) {
    const pick = r => ['date', 'datetime', 'at', 'starts_on'].map(k => r[k]).find(valid) || Object.values(r).find(v => valid(v) && /^\d{4}-\d{2}-\d{2}/.test(v));
    const dd = new Set(), perMonth = zeros();
    let earliest = null, latest = null, undated = 0, outside = 0;
    for (const r of list) {
      const v = r && typeof r === 'object' ? pick(r) : null;
      if (!v) {undated++; continue;}
      const d = dayOf(v);
      if (!inWindow(d)) {outside++; continue;}
      dd.add(d); perMonth[d.slice(0, 7)]++;
      if (!earliest || d < earliest) earliest = d;
      if (!latest || d > latest) latest = d;
    }
    const name = file.path + (key ? '#' + key : '');
    out.push({source:name, sha256:file.sha256, description:json.anchor ? anchorLabel(json, key) : null, partition:partitions[name] || partitions[file.path] || json.partition || 'real', records:list.length, distinct_dates:dd.size, earliest, latest, undated, out_of_window:outside, per_month:perMonth});
  }
  return out;
}

function anchorLabel(json, key) {
  if (json.anchor === 'csu-academic-calendar') return 'CSU academic calendar facts (class, holiday, recess, census, withdrawal, finals, grades-due dates; dated by start day)';
  const g = json.gauges.find(x => 'gauges/' + x.site_no === key);
  return 'USGS ' + g.site_no + ' ' + g.site_name + ', daily mean discharge (one record per day)';
}

function report({seeds, sources = []}) {
  const r = {schema:'pale.environment-coverage-report.v1', app_id:'classquatch', dataset:'contribution/dataset.json', window:WINDOW, time_zone:TZ,
    counting:'Each dated field is normalized to a calendar date in America/Denver (date-only fields count as that date). An entry is placed in the month of its authoritative date: term start, course event start, her effective due date (override wins), quiz window opening, published_at, posted_at, started_at, submitted_at, graded_at, requested_at, decided_at, set_at, notice created_at, concluded_at, or event at. Columns: scheduled (term calendar, due dates, quiz windows, course events; may follow the clock), activity (publications, posts, attempts, submissions, grades, feedback, requests, decisions, overrides, accommodations, notices; must not follow the clock), staged (events of the schedule, after the clock). A dated entry is one counted fact of a record (a quiz yields item_published, due_quiz and quiz_window entries; each submission attempt is one entry), so dated entries exceed seed records. Partition: term_calendar real; a record named in the partitions map (data/partitions.json: items that quote USGS daily values, the events that publish them, course events on real calendar dates) takes that partition; a course event on a term calendar date mixed; everything else synthetic. Source data (data/anchors/*.json, data/sources/*.json) is reported apart, one record per dated fact or daily value.',
    seeds:seeds.map(seedReport), sources:sources.flatMap(s => sourceReport(s.file, s.partitions))};
  r.passed = r.seeds.every(s => s.checks.activity_not_after_clock.passed && s.checks.staged_events_not_before_clock.passed);
  return r;
}

const cell = v => v === null || v === undefined ? '-' : String(v);
function markdown(r) {
  const md = ['# Data coverage: Classquatch', '',
    'Window **' + r.window.start + ' to ' + r.window.end + '**, time zone `' + r.time_zone + '`. Reproduce from `apps/classquatch`: `node scripts/coverage-report.cjs` (rewrites this file and `coverage.json`).', '',
    'Overall: **' + (r.passed ? 'passed' : 'FAILED') + '** (no seed activity after its clock, no staged event before it).', '', r.counting, ''];
  for (const s of r.seeds) {
    const c = s.checks;
    md.push('## ' + s.label, '', 'Scope: ' + s.scope + '. Seed `' + s.seed.path + '` (SHA-256 `' + s.seed.sha256 + '`, ' + s.seed.bytes + ' bytes), clock `' + s.clock + '`' +
      (s.schedule ? ', schedule `' + s.schedule.path + '` (SHA-256 `' + s.schedule.sha256 + '`, ' + s.schedule.events + ' events)' : ', no schedule') + '.', '',
      '- Seed records (as loaded by Core): ' + s.totals.seed_records + '; distinct record IDs counted: ' + s.totals.distinct_record_ids + '; dated entries: ' + s.totals.dated_entries + ' (scheduled ' + s.totals.scheduled + ', activity ' + s.totals.activity + ', staged ' + s.totals.staged + '); real ' + s.totals.by_partition.real + ', mixed ' + s.totals.by_partition.mixed + ', synthetic ' + s.totals.by_partition.synthetic + '.',
      '- Global deduplicated distinct dates in window: **' + s.distinct_dates_in_window.all + '** (activity ' + s.distinct_dates_in_window.activity + ', scheduled ' + s.distinct_dates_in_window.scheduled + ', staged ' + s.distinct_dates_in_window.staged + ').',
      '- Earliest ' + cell(s.earliest) + ', latest ' + cell(s.latest) + '; activity ' + cell(s.activity_earliest) + ' to ' + cell(s.activity_latest) + '. Out of window: ' + s.totals.out_of_window + '. Invalid dates: ' + s.totals.invalid_dates + '.',
      '- Activity after the clock: ' + (c.activity_not_after_clock.passed ? 'none' : '**' + c.activity_not_after_clock.violations.length + '**: ' + c.activity_not_after_clock.violations.slice(0, 20).map(v => v.record_type + ' ' + v.record_id + ' ' + v.at).join('; ')) + '.',
      '- Staged events before the clock: ' + (c.staged_events_not_before_clock.passed ? 'none' : '**' + c.staged_events_not_before_clock.violations.length + '**: ' + c.staged_events_not_before_clock.violations.slice(0, 20).map(v => v.event_id).join(', ')) + '.', '',
      '| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |', '| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |',
      ...s.types.map(t => '| ' + [t.type, t.column, t.partition, t.entries, t.distinct_dates, cell(t.earliest), cell(t.latest), t.after_clock, t.out_of_window].join(' | ') + ' |'), '',
      '| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...MONTHS.map(m => '| ' + [m, ...COLUMNS.map(k => s.per_month[m][k]), ...PARTITIONS.map(k => s.per_month[m][k])].join(' | ') + ' |'), '',
      'Months without activity: ' + (s.gaps.months_without_activity.join(', ') || 'none') + '. Months without any record: ' + (s.gaps.months_without_any_record.join(', ') || 'none') + '.' +
      (s.gaps.longest_activity_gap ? ' Longest run without activity: ' + s.gaps.longest_activity_gap.days + ' days (' + s.gaps.longest_activity_gap.from + ' to ' + s.gaps.longest_activity_gap.to + ').' : ''), '',
      'Quiet periods (summers, winter breaks, late December 2026). ' + s.quiet_periods.rule, '',
      'In term: ' + s.quiet_periods.in_term_activity + ' activity entries over ' + s.quiet_periods.in_term_days + ' days = **' + s.quiet_periods.in_term_activity_per_day + '** per day (threshold ' + Math.round(s.quiet_periods.in_term_activity_per_day * 250) / 1000 + '); ' +
        s.quiet_periods.in_term_advance_publications + ' advance publications left out; share of days with activity ' + s.quiet_periods.in_term_active_day_share + '. ' +
        (c.quiet_periods_low.passed ? 'Every quiet window is low or empty.' : 'Not low: ' + c.quiet_periods_low.not_low.join(', ') + ' (reported, not a failing check; activity by type in that window: ' +
          s.quiet_periods.periods.filter(p => !p.low).map(p => p.name + ': ' + Object.entries(p.activity_by_type).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', ')).join('; ') + ').'), '',
      '| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |', '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
      ...s.quiet_periods.periods.map(p => '| ' + [p.name, p.from, p.to, p.days, p.activity, p.advance_publications, p.scheduled, p.activity_per_day, p.active_days, p.active_day_share, p.low ? 'yes' : '**no**'].join(' | ') + ' |'), '');
  }
  md.push('## Source data', '');
  if (!r.sources.length) md.push('No source data files were given.', '');
  else md.push('Real facts the generator reads (term dates and USGS daily values); retrieval, URLs and terms are in `contribution/dataset.json`.', '',
    '| Source | What | Partition | Records | Distinct dates | Earliest | Latest | Undated | Out of window | SHA-256 |', '| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |',
    ...r.sources.map(s => '| ' + [s.source, cell(s.description), s.partition, s.records, s.distinct_dates, cell(s.earliest), cell(s.latest), s.undated, s.out_of_window, '`' + s.sha256.slice(0, 16) + '`'].join(' | ') + ' |'), '',
    'Records by month:', '', '| Month | ' + r.sources.map(s => s.source.replace(/^data\/anchors\//, '')).join(' | ') + ' |', '| --- |' + r.sources.map(() => ' ---: |').join(''),
    ...MONTHS.map(m => '| ' + [m, ...r.sources.map(s => s.per_month[m])].join(' | ') + ' |'), '');
  return md.join('\n');
}

function load(p) {
  const raw = fs.readFileSync(p);
  return {path:rel(p), sha256:sha(raw), bytes:raw.length, json:JSON.parse(raw)};
}
function clockOf(v) {
  if (fs.existsSync(v)) {const j = readJson(v); return j.initial_time || j.clock;}
  return v;
}
const inMemory = (label, json, text) => ({path:label, sha256:sha(text), bytes:Buffer.byteLength(text), json});
function seedInput(spec) {
  const file = spec.seedFile || load(spec.seed);
  let seed = file, schedule = spec.scheduleFile || (spec.schedule ? load(spec.schedule) : null);
  if (!file.json.account_id && file.json.seed) {
    seed = {...file, json:file.json.seed};
    if (!schedule && (file.json.events || file.json.schedule)) schedule = {...file, json:file.json.events || file.json.schedule};
  }
  const clock = clockOf(spec.clock || (file.json.clock || DEFAULT_CLOCK));
  if (!Number.isFinite(Date.parse(clock))) throw new Error('invalid clock for ' + spec.seed + ': ' + clock);
  return {label:spec.label || seed.path, scope:spec.scope || 'evaluation dataset', seed, clock, schedule, partitions:spec.partitions || {}};
}

function defaults() {
  const at = p => path.join(root, p), seeds = [{label:'Minimal smoke fixture', scope:'smoke fixture only (fixtures/minimal.json), not the evaluation dataset', seed:at('fixtures/minimal.json'), clock:at('fixtures/clock.json'), partitions:false}];
  if (fs.existsSync(at('data/default-seed.json'))) {
    const clock = ['data/default-clock.json', 'data/clock.json'].map(at).find(fs.existsSync);
    const schedule = ['data/staged-schedule.json', 'data/default-schedule.json', 'data/default-events.json', 'data/schedule.json'].map(at).find(fs.existsSync);
    seeds.push({label:'Default seed', scope:'evaluation dataset, default seed and its staged schedule', seed:at('data/default-seed.json'), clock, schedule});
  }
  const manifestFile = at('data/manifest.json'), timelineFile = at('data/timeline.json');
  if (fs.existsSync(manifestFile) && fs.existsSync(timelineFile)) {
    const S = require('./slice-seed.cjs'), tl = S.loadTimeline(timelineFile);
    for (const {term_id, clock} of readJson(manifestFile).slices || []) {
      const cut = S.slice(tl, clock), src = 'data/timeline.json cut at ' + clock + ' by scripts/slice-seed.cjs (in memory, not committed)';
      seeds.push({label:'Slice ' + term_id + ' at ' + clock, scope:'evaluation dataset, slice for an earlier term (seed and schedule as scripts/slice-seed.cjs --clock ' + clock + ' writes them)', clock,
        seedFile:inMemory(src + ', seed', cut.seed, JSON.stringify(cut.seed) + '\n'), scheduleFile:inMemory(src + ', schedule', cut.schedule, JSON.stringify(cut.schedule, null, 1) + '\n')});
    }
  }
  const sources = ['data/anchors', 'data/sources'].map(at).filter(fs.existsSync).flatMap(dir => jsonFiles(dir).map(f => path.join(dir, f)));
  return {seeds, sources, partitions:fs.existsSync(at('data/partitions.json')) ? at('data/partitions.json') : null};
}

function parseArgs(argv) {
  const seeds = [], sources = [];
  let out = path.join(root, 'evidence'), partitions = null, cur = null;
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--seed') {cur = {seed:v}; seeds.push(cur); i++;}
    else if (['--clock', '--schedule', '--label', '--scope'].includes(k)) {if (!cur) throw new Error(k + ' must follow --seed'); cur[k.slice(2)] = v; i++;}
    else if (k === '--source') {sources.push(v); i++;}
    else if (k === '--partitions') {partitions = v; i++;}
    else if (k === '--out') {out = path.resolve(v); i++;}
    else throw new Error('unknown argument ' + k);
  }
  return {seeds, sources, partitions, out};
}

function main(argv) {
  const args = parseArgs(argv), d = args.seeds.length ? null : defaults();
  const specs = d ? d.seeds : args.seeds, partitionsFile = args.partitions || (d && d.partitions);
  const pj = partitionsFile ? readJson(partitionsFile) : {}, partitions = pj.records || pj;
  const r = report({seeds:specs.map(s => seedInput({...s, partitions:s.partitions === false ? {} : partitions})), sources:(d ? d.sources : args.sources).map(p => ({file:load(p), partitions}))});
  fs.mkdirSync(args.out, {recursive:true});
  writeJson(path.join(args.out, 'coverage.json'), r, 2);
  fs.writeFileSync(path.join(args.out, 'coverage.md'), markdown(r));
  console.log(JSON.stringify({passed:r.passed, seeds:r.seeds.map(s => ({label:s.label, seed_records:s.totals.seed_records, dated_entries:s.totals.dated_entries, activity:s.totals.activity, distinct_dates_in_window:s.distinct_dates_in_window.all, after_clock:s.checks.activity_not_after_clock.violations.length, months_without_activity:s.gaps.months_without_activity.length, quiet_low:s.checks.quiet_periods_low.passed, partitions:s.totals.by_partition})), sources:r.sources.map(s => s.source + ' ' + s.records)}));
  return r.passed ? 0 : 1;
}

module.exports = {report, markdown, rows, dayOf, main, WINDOW, TZ};
if (require.main === module) process.exitCode = main(process.argv.slice(2));
