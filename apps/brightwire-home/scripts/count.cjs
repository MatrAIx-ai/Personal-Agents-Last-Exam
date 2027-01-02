'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const expected = path.join(root, 'contribution/coverage.json');
const zone = 'America/Chicago';
const start = '2025-01-01';
const end = '2026-12-31';
const days = [];
for (let ms = Date.parse(start); ms <= Date.parse(end); ms += 86400000) {
  days.push(new Date(ms).toISOString().slice(0, 10));
}
const months = [...new Set(days.map(date => date.slice(0, 7)))];
const localClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

const sources = {
  activity: ['at', 'activity_id'],
  firings: ['scheduled_for', 'firing_id'],
  code_uses: ['at', 'use_id'],
  access_codes: ['created_at', 'code_id'],
  energy: ['from', 'device_id + from'],
  notices: ['created_at', 'notice_id'],
  alerts: ['created_at', 'alert_id'],
  confirmations: ['created_at', 'confirmation_id'],
  sessions: ['started_at', 'session_id'],
  announcements: ['at', 'device_id + at'],
  monitor_history: ['at', 'entry_id'],
  sun_table: ['date', 'date']
};

function normalize(value) {
  if (typeof value !== 'string') throw new Error('missing date');
  const date = value.slice(0, 10);
  const midnight = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(midnight)
    || new Date(midnight).toISOString().slice(0, 10) !== date) throw new Error('invalid date');
  if (value === date) return {date, clock: null};
  if (!/^T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value.slice(10))
    || !Number.isFinite(Date.parse(value))) throw new Error('invalid timestamp or missing offset');
  const part = Object.fromEntries(localClock.formatToParts(Date.parse(value)).map(({type, value}) => [type, value]));
  return {date: [part.year, part.month, part.day].join('-'), clock: [part.hour, part.minute, part.second].join(':')};
}

function recordShape(source, row) {
  switch (source) {
    case 'activity': return [row.actor_kind, row.actor_id, row.device_id, row.cause, row.command, row.before, row.after];
    case 'firings': return [row.routine_id, row.outcome, row.reason, row.count, row.results];
    case 'code_uses': return [row.lock_device_id, row.code_id, row.outcome, row.reason];
    case 'access_codes': return [row.holder_name, row.schedule.kind, row.locks, row.approval, row.revoked];
    case 'energy': return [row.device_id, row.to ? Date.parse(row.to) - Date.parse(row.from) : null];
    case 'notices': return [row.kind, row.recipient_person_id, row.object_type, row.object_id, row.delivery_status];
    case 'alerts': return [row.kind, row.device_id, row.summary];
    case 'confirmations': return [row.target, row.status, row.decision];
    case 'sessions': return [row.device_id, row.duration_minutes, row.recipient];
    case 'announcements': return [row.device_id, row.text];
    case 'monitor_history': return [row.kind, row.state, row.summary];
    case 'sun_table': return [row.sunrise, row.sunset];
  }
}

function readRows(data, source, exclusions, file) {
  const [field, id] = sources[source];
  const rows = source === 'energy'
    ? data.devices.flatMap(device => device.energy.map(interval => ({device_id: device.device_id, ...interval})))
    : source === 'monitor_history' ? ((data.monitor && data.monitor.history) || []) : (data[source] || []);
  const included = [];
  for (const row of rows) {
    try {
      const {date, clock} = normalize(row[field]);
      if (date < start || date > end) throw new Error('outside coverage window');
      const clocks = source === 'sun_table'
        ? [row.sunrise, row.sunset].filter(value => value !== null).map(value => normalize(date + 'T' + value + ':00' + data.utc_offset).clock)
        : [clock];
      included.push({source, date, clocks, shape: JSON.stringify(recordShape(source, row))});
    } catch (error) {
      const record = row[id] ?? [row.device_id, row[field]].join('@');
      exclusions.push({file, source, record, value: row[field] ?? null, reason: error.message});
    }
  }
  return included;
}

function summarize(rows, excluded) {
  const dates = new Set(rows.map(row => row.date));
  const sorted = [...dates].sort();
  const monthly = months.map(month => sorted.filter(date => date.startsWith(month)).length);
  let run = 0;
  let longest = {days: 0, start: null, end: null};
  for (const [index, day] of days.entries()) {
    run = dates.has(day) ? 0 : run + 1;
    if (run > longest.days) longest = {days: run, start: days[index - run + 1], end: day};
  }
  return {
    total_rows: rows.length + excluded.length, rows: rows.length, dates: dates.size, earliest: sorted[0] ?? null, latest: sorted.at(-1) ?? null,
    shapes: new Set(rows.map(row => row.source + '/' + row.shape)).size,
    clock_times: new Set(rows.flatMap(row => row.clocks).filter(Boolean)).size,
    monthly_dates: monthly, empty_months: months.filter((month, i) => monthly[i] === 0), longest_gap: longest
  };
}

function coverage(rows, excluded) {
  return {
    with_sun_table: summarize(rows, excluded),
    without_sun_table: summarize(rows.filter(row => row.source !== 'sun_table'), excluded.filter(row => row.source !== 'sun_table'))
  };
}

function count() {
  const all = [];
  const files = {};
  const exclusions = [];
  const bySource = {};
  const generated = fs.readdirSync(path.join(root, 'fixtures/households')).filter(f => f.startsWith('households-')).sort().map(f => 'households/' + f);
  for (const file of ['minimal.json', 'household-b.json', 'household-c.json', 'task-73.json', ...generated]) {
    const bytes = fs.readFileSync(path.join(root, 'fixtures', file));
    const data = JSON.parse(bytes);
    const homes = [data, ...((data.workspace && data.workspace.homes) || [])];
    const rows = [];
    const collections = {};
    const fileExclusions = [];
    for (const source of Object.keys(sources)) {
      const included = homes.flatMap(home => readRows(home, source, fileExclusions, file));
      for (const row of included) rows.push(row);
      collections[source] = summarize(included, fileExclusions.filter(row => row.source === source));
    }
    for (const row of rows) all.push(row);
    exclusions.push(...fileExclusions);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    files[file] = file.startsWith('households/')
      ? {sha256, committed_through: data.committed_through, households: data.workspace.users.length, locations: homes.length,
        sources: Object.fromEntries(Object.entries(collections).filter(([, c]) => c.total_rows).map(([k, c]) => [k, {rows: c.rows, dates: c.dates}])), ...coverage(rows, fileExclusions)}
      : {sha256, committed_through: data.committed_through, sources: collections, ...coverage(rows, fileExclusions)};
  }
  for (const source of Object.keys(sources)) {
    bySource[source] = summarize(all.filter(row => row.source === source), exclusions.filter(row => row.source === source));
  }
  return {
    scope: 'Delivered environment fixtures. Each scenario contributes its stored rows. Calendar dates are counted once per group.',
    time_zone: zone, start, end, months, provenance: 'All records are synthetic. Solar times use the NOAA solar position equations.',
    sources: Object.fromEntries(Object.entries(sources).map(([name, [field, id]]) => [name, {date_field: field, record_key: id}])),
    method: {
      dates: 'Timestamps use their explicit offsets and are converted to America/Chicago. A calendar date stays on its stated day.',
      clocks: 'Distinct local times to the second. Each solar row contributes both events after conversion from the household offset.',
      shapes: 'Distinct business content by collection. Activity uses device, actor, cause, command and both state projections. Solar rows use the stored pair of times. Energy uses device and duration.',
      intervals: 'An energy interval counts once at its start. Firings count once at the scheduled occurrence. Later status changes, access windows and the snapshot cursor add no records.',
      gaps: 'Consecutive absent calendar days, including both ends of the window. Ties use the first run.',
      exclusions: 'Missing, invalid and out-of-window dates are listed by fixture and record. Reported rows and monthly distinct dates are in-window.'
    },
    files, by_source: bySource, global: coverage(all, exclusions), exclusions
  };
}

function printSummary(report) {
  const detail = (name, stats) => {
    const gap = stats.longest_gap;
    console.log(name.padEnd(20), stats.rows + '/' + stats.total_rows, 'in-window rows,', stats.dates, 'dates,', stats.shapes, 'shapes,', stats.clock_times, 'times,',
      stats.earliest ?? 'none', 'to', stats.latest ?? 'none');
    console.log('  Monthly dates', stats.monthly_dates.join(' '));
    console.log('  Empty months', stats.empty_months.join(' ') || 'none');
    console.log('  Longest gap', gap.days, 'days', gap.start ?? '', gap.end ?? '');
  };
  console.log(report.scope, report.time_zone, start, 'through', end);
  console.log(report.provenance);
  console.log('Months', months.join(' '));
  for (const [name, source] of Object.entries(report.sources)) console.log(name, 'uses', source.date_field, 'with key', source.record_key);
  for (const [name, file] of Object.entries(report.files)) {
    console.log('\n' + name, 'SHA-256', file.sha256);
    for (const [source, stats] of Object.entries(file.sources)) if (stats.monthly_dates) detail(source, stats); else console.log(source.padEnd(20), stats.rows, 'rows,', stats.dates, 'dates');
    detail('With sun_table', file.with_sun_table);
    detail('Without sun_table', file.without_sun_table);
  }
  console.log('\nAll fixtures');
  for (const [source, stats] of Object.entries(report.by_source)) detail(source, stats);
  detail('With sun_table', report.global.with_sun_table);
  detail('Without sun_table', report.global.without_sun_table);
  console.log('Excluded records', JSON.stringify(report.exclusions));
}

const report = count();
const json = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (json !== fs.readFileSync(expected, 'utf8')) {
    console.error('Coverage differs from contribution/coverage.json. Run count.cjs --json to inspect the report.');
    process.exitCode = 1;
  } else if (!process.argv.includes('--json')) {
    console.log('Coverage matches contribution/coverage.json.');
  }
}
if (process.argv.includes('--json')) process.stdout.write(json);
else if (!process.argv.includes('--check')) printSummary(report);
