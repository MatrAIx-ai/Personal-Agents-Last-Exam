'use strict';
const fs = require('node:fs');
const {isDeepStrictEqual} = require('node:util');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const DATE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const ZONE = 'America/Los_Angeles';
const pacific = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const PARTS = [
  ['a-family-care', 'fixtures/a-family-care'],
  ['a-family-care-later', 'fixtures/a-family-care/later'],
  ['family-care-task', 'examples/task-data/family-care'],
  ['family-care-after', 'examples/task-data/family-care/after'],
  ['b-school-parents', 'fixtures/b-school-parents'],
  ['b-school-parents-later', 'fixtures/b-school-parents/later'],
  ['c-friends', 'fixtures/c-friends'],
  ['c-friends-later', 'fixtures/c-friends/later']
];

const calendarFile = 'contribution/public-calendar.json';
const kindFields = {
  messages: ['message.sent_at'],
  message_edits: ['message.edits.at'],
  membership: ['group.created_at', 'member.joined_at', 'member.left_at', 'membership_intervals.joined_at', 'membership_intervals.left_at'],
  profile_history: ['profile_history.at'],
  role_history: ['role_history.at'],
  vault_field_history: ['vault_field.history.at'],
  care_note_history: ['note.history.at'],
  checklist_history: ['checklist.history.at'],
  grants: ['grant.granted_at', 'grant.revoked_at'],
  reveals: ['reveal.at'],
  activity: ['activity.at'],
  changes: ['changes.at'],
  notices: ['notice.created_at', 'delivery.recorded_at'],
  label_history: ['label_history.at']
};
const fieldKinds = Object.fromEntries(Object.entries(kindFields).flatMap(([kind, fields]) => fields.map(field => [field, kind])));

function share(real, synthetic) {
  const total = real + synthetic;
  return {real, synthetic, total, real_percent: total ? Number((100 * real / total).toFixed(2)) : 0};
}
function read(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function months() {
  const rows = [];
  for (let year = 2025; year <= 2026; year += 1) {
    for (let month = 1; month <= 12; month += 1) rows.push(year + '-' + String(month).padStart(2, '0'));
  }
  return rows;
}
function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function civilDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1) return false;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= last;
}
function placeInstant(instant) {
  if (typeof instant !== 'string') return {error: 'not_a_timestamp'};
  const match = instant.match(DATE);
  if (!match) return {error: 'unrecognized'};
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (hour > 23 || minute > 59 || second > 60 || !civilDate(year, month, day)) return {error: 'invalid_civil_date'};
  const parsed = Date.parse(instant);
  if (!Number.isFinite(parsed)) return {error: 'invalid_instant'};
  const parts = pacific.formatToParts(new Date(parsed));
  const value = type => parts.find(part => part.type === type).value;
  const pacificYear = value('year');
  const pacificMonth = value('month');
  const pacificDay = value('day');
  return {key: pacificYear + '-' + pacificMonth, day: pacificYear + '-' + pacificMonth + '-' + pacificDay, month: pacificMonth};
}
function add(stats, source, field, instant, recordId, calendarKind) {
  const {counts, dates, excluded, kinds} = stats;
  if (instant === null || instant === undefined) return 0;
  const civil = calendarKind && /^(\d{4})-(\d{2})-(\d{2})$/.exec(instant);
  const placed = civil && civilDate(...civil.slice(1).map(Number))
    ? {key: instant.slice(0, 7), day: instant}
    : placeInstant(instant);
  if (placed.error) {
    excluded.push({id: recordId || null, source, field, instant: typeof instant === 'string' ? instant : null, reason: placed.error});
    return 0;
  }
  if (placed.key < '2025-01' || placed.key > '2026-12') {
    excluded.push({id: recordId || null, source, field, instant, reason: 'outside_window', pacific_month: placed.key});
    return 0;
  }
  if (!counts[source]) counts[source] = {};
  counts[source][placed.key] = (counts[source][placed.key] || 0) + 1;
  const kind = calendarKind || fieldKinds[field];
  kinds[kind] = (kinds[kind] || 0) + 1;
  if (!dates[source]) dates[source] = new Set();
  dates[source].add(placed.day);
  dates.all.add(placed.day);
  return 1;
}
function collectSeed(stats, data, source) {
  let total = 0;
  for (const row of data.label_history || []) total += add(stats, source, 'label_history.at', row.at, 'label:' + row.at);
  for (const notice of data.notices || []) {
    total += add(stats, source, 'notice.created_at', notice.created_at, notice.notice_id);
    if (notice.delivery) total += add(stats, source, 'delivery.recorded_at', notice.delivery.recorded_at, notice.notice_id);
  }
  for (const group of data.groups || []) {
    total += add(stats, source, 'group.created_at', group.created_at, group.group_id);
    for (const member of group.members) {
      total += add(stats, source, 'member.joined_at', member.joined_at, member.person_id);
      if (member.left_at) total += add(stats, source, 'member.left_at', member.left_at, member.person_id);
      for (const row of member.profile_history || []) total += add(stats, source, 'profile_history.at', row.at, member.person_id);
      for (const row of member.role_history || []) total += add(stats, source, 'role_history.at', row.at, member.person_id);
      for (const row of member.membership_intervals || []) {
        total += add(stats, source, 'membership_intervals.joined_at', row.joined_at, member.person_id);
        if (row.left_at) total += add(stats, source, 'membership_intervals.left_at', row.left_at, member.person_id);
      }
    }
    for (const item of group.vault_items || []) {
      for (const field of item.fields || []) {
        for (const row of field.history || []) total += add(stats, source, 'vault_field.history.at', row.at, item.vault_item_id + ':' + field.name);
      }
    }
    for (const row of (group.note && group.note.history) || []) total += add(stats, source, 'note.history.at', row.at, group.note.note_id + ':' + row.version);
    for (const item of group.checklist || []) {
      for (const row of item.history || []) total += add(stats, source, 'checklist.history.at', row.at, item.item_id);
    }
    for (const grant of group.grants || []) {
      total += add(stats, source, 'grant.granted_at', grant.granted_at, grant.grant_id);
      if (grant.revoked_at) total += add(stats, source, 'grant.revoked_at', grant.revoked_at, grant.grant_id);
    }
    for (const reveal of group.reveals || []) total += add(stats, source, 'reveal.at', reveal.at, reveal.reveal_id);
    for (const row of group.activity || []) total += add(stats, source, 'activity.at', row.at, row.activity_id);
    for (const row of group.changes || []) total += add(stats, source, 'changes.at', row.at, row.change_id);
  }
  return total;
}
function collectMessages(stats, data, source) {
  let total = 0;
  for (const message of data.messages || []) {
    total += add(stats, source, 'message.sent_at', message.sent_at, message.id);
    for (const edit of message.edits || []) total += add(stats, source, 'message.edits.at', edit.at, message.id);
  }
  return total;
}
function futureProblems(value, clock, trail, problems) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => futureProblems(item, clock, trail + '/' + index, problems));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if ((key === 'expires_at' || key === 'due_at') && (child === null || typeof child === 'string')) continue;
      futureProblems(child, clock, trail + '/' + key, problems);
    }
    return;
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const placed = placeInstant(value);
    if (placed.error || Date.parse(value) > Date.parse(clock)) problems.push(trail);
  }
}
function partition(dir) {
  const clock = read(path.join(dir, 'clock.json')).initial_time;
  const seed = read(path.join(dir, 'seed.json'));
  const messages = read(path.join(dir, 'messages-seed.json'));
  const problems = [];
  futureProblems(seed, clock, 'seed', problems);
  futureProblems(messages, clock, 'messages', problems);
  return {clock, seed, messages, problems, seedFile: path.join(dir, 'seed.json'), messageFile: path.join(dir, 'messages-seed.json')};
}
function bodyStats(part) {
  const names = new Set(part.seed.groups.flatMap(group => group.members.flatMap(member =>
    [member.handle, ...member.profile_history.flatMap(row => row.display_name.split(/\s+/))].map(word => word.toLowerCase())
  )));
  const texts = part.messages.messages.map(row => row.text);
  const masked = texts.map(text => text.toLowerCase()
    .replace(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}, \d{4}\b|\b\d{4}-\d{2}-\d{2}\b/g, '<date>')
    .replace(/\b\d{1,2}:\d{2}\b/g, '<time>')
    .replace(/[\p{L}\p{M}-]+/gu, word => names.has(word) ? '<name>' : word));
  const distinct = new Set(masked).size;
  const byMonth = Object.fromEntries(months().map(month => [month, 0]));
  for (const row of part.messages.messages) byMonth[placeInstant(row.sent_at).key]++;
  return {messages: texts.length, distinct_bodies: new Set(texts).size, masked_distinct_bodies: distinct,
    masked_distinct_ratio: distinct / texts.length, messages_by_month: byMonth};
}
function report() {
  const parts = {};
  for (const [name, rel] of PARTS) parts[name] = partition(path.join(root, rel));
  const counts = {};
  const dates = {all: new Set()};
  const excluded = [];
  const kinds = Object.fromEntries(Object.keys(kindFields).map(kind => [kind, 0]));
  const stats = {counts, dates, excluded, kinds};
  let total = 0;
  const sources = [];
  for (const [name, part] of Object.entries(parts)) {
    if (!name.endsWith('-later')) continue;
    const records = collectSeed(stats, part.seed, name);
    const messageRecords = collectMessages(stats, part.messages, name);
    total += records + messageRecords;
    sources.push({
      records: records + messageRecords,
      partition: name,
      seed: path.relative(root, part.seedFile),
      messages: path.relative(root, part.messageFile),
      seed_sha256: sha256(part.seedFile),
      messages_sha256: sha256(part.messageFile)
    });
  }
  const calendarPath = path.join(root, calendarFile);
  const calendar = read(calendarPath);
  let real = 0;
  const seededCalendar = parts['b-school-parents-later'].seed.calendar;
  for (const [name, part] of Object.entries(parts)) {
    if (!isDeepStrictEqual(part.seed.calendar, calendar.records)) {
      throw new Error(name + ' calendar differs from ' + calendarFile);
    }
  }
  for (const row of seededCalendar) {
    const start = row.start_date < calendar.window.start && row.end_date >= calendar.window.start
      ? calendar.window.start : row.start_date;
    real += add(stats, 'public-calendar', 'calendar.start_date', start, row.record_id, row.kind);
  }
  sources.push({partition: 'public-calendar', file: calendarFile, sha256: sha256(calendarPath), records: real});
  total += real;
  const byMonth = {};
  for (const month of months()) byMonth[month] = {};
  for (const [source, rows] of Object.entries(counts)) {
    for (const [month, count] of Object.entries(rows)) {
      if (!byMonth[month]) byMonth[month] = {};
      byMonth[month][source] = count;
    }
  }
  const gaps = months().filter(month => Object.keys(byMonth[month] || {}).length === 0);
  const bodies = {};
  for (const [name, part] of Object.entries(parts)) {
    if (!name.endsWith('-later')) continue;
    bodies[name] = bodyStats(part);
  }
  return {
    zone: 'America/Los_Angeles',
    provenance: 'mixed',
    real_anchor: 'LAUSD instructional dates, OPM federal holidays and Los Angeles Department of Building and Safety temporary special event permits were collected on 2026-12-09.',
    real_share: {
      overall: share(real, total - real),
      by_kind: Object.entries(kinds).map(([kind, count]) => kind in kindFields
        ? {kind, ...share(0, count), reason: 'These are private group records. No public source publishes them.'}
        : {kind, ...share(count, 0)}),
      by_month: Object.entries(byMonth).map(([month, counts]) => {
        const real = counts['public-calendar'] || 0;
        return {month, ...share(real, Object.values(counts).reduce((sum, n) => sum + n, 0) - real)};
      })
    },
    window: {start: '2025-01-01', end: '2026-12-31'},
    method: 'Each timestamp is parsed as an instant, checked as a real civil date, and converted to America/Los_Angeles before the year, month, and day are taken. Calendar dates are local civil dates. Each calendar record counts once on its start date or the first in-window day of a spanning event. Impossible dates and instants outside 2025-01 through 2026-12 are listed in excluded.',
    date_fields: [...Object.keys(fieldKinds), 'calendar.start_date'],
    exclusions: [
      'seq counters and ids are not dated records.',
      'expires_at and due_at are deadlines and are omitted from the month counts. The date test still allows them to sit after a fixture clock.',
      'Policies, bindings, clocks, and image bytes are not dated records.',
      'Base fixtures and the task baseline are checked for future timestamps and are omitted from the 24-month totals. The totals include the later partitions and one copy of their shared public calendar.'
    ],
    smoke_fixtures: ['fixtures/minimal.json'],
    sources,
    message_bodies: bodies,
    partitions: Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, {
      clock: part.clock,
      future_timestamps: part.problems.length,
      messages: part.messages.messages.length,
      members: part.seed.groups[0].members.length
    }])),
    by_month: byMonth,
    gaps,
    distinct_dates: Object.fromEntries(Object.entries(dates).filter(([name]) => name !== 'all').map(([name, set]) => [name, set.size])),
    global_distinct_dates: dates.all.size,
    total_dated_records: total,
    unrecognized_dates: excluded.filter(row => row.reason !== 'outside_window').map(row => row.source + '.' + row.field),
    excluded,
    earliest: [...dates.all].sort()[0] || null,
    latest: [...dates.all].sort().slice(-1)[0] || null,
    load_example: 'node examples/read-january.cjs',
    note: 'Later partitions are complete seeds loaded at their own clock. A task that starts on the 13:40 baseline loads examples/task-data/family-care, so later private group history stays out of that session.'
  };
}
function main() {
  const value = report();
  const file = path.join(root, 'contribution/coverage-report.json');
  const contents = JSON.stringify(value, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (value.gaps.length || value.unrecognized_dates.length || value.excluded.length) throw new Error('Coverage has gaps or excluded dates.');
    if (fs.readFileSync(file, 'utf8') !== contents) throw new Error('Regenerate contribution/coverage-report.json.');
  } else fs.writeFileSync(file, contents);
  console.log(JSON.stringify({gaps: value.gaps, months: Object.keys(value.by_month).length, total: value.total_dated_records, bodies: value.message_bodies, unrecognized: value.unrecognized_dates.length, excluded: value.excluded.length}, null, 2));
}
module.exports = {PARTS, report, futureProblems, partition, placeInstant};
if (require.main === module) main();
