'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const yaml = require('../../../scripts/lifepack/yaml.cjs');
const root = path.resolve(__dirname, '..');
const id = 'dividend-reinvest-blackout-hold';
const task = 'tasks/' + id + '/';
const workspace = task + 'environment/workspace/';
const bytes = file => fs.readFileSync(path.join(root, file));
const read = file => JSON.parse(bytes(file));
const hash = file => crypto.createHash('sha256').update(bytes(file)).digest('hex');
const timeline = yaml.parse(bytes(task + 'context/timeline.yaml').toString());
const cutoff = timeline.sessions[0].at;
const timezone = timeline.timezone;
const meta = read(workspace + 'meta.json');
assert.equal(timezone, 'America/Chicago');
assert.equal(meta.timezone, timezone);
assert.equal(meta.simulated_time, cutoff);
assert.equal(cutoff, '2026-10-19T08:00:00-05:00');
const date = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
const fields = {
  mail: ['messages','received_at'], calendar: ['events','start'], messages: ['messages','received_at'],
  notes: ['notes','created_at'], contacts: ['contacts','created_at'], tasks: ['tasks','created_at'], files: ['files','versions.0.at'],
};
function local(iso) {
  assert.match(iso, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/);
  const d = new Date(iso);
  assert.ok(Number.isFinite(+d) && +d < Date.parse(cutoff), 'Invalid or post-cutoff timestamp ' + iso);
  assert.equal(new Date(iso.slice(0,10) + 'T00:00Z').toISOString().slice(0,10), iso.slice(0,10));
  return date.format(d);
}
const sources = {}, byDate = {}, excluded = [], assets = [];
let count = 0;
assert.equal(meta.apps.length, 7);
for (const { app_id: app, dir } of meta.apps) {
  const [collection, field] = fields[app];
  const source = workspace + dir + '/seed.json';
  const dates = new Set(), ids = new Set();
  const bound = read(workspace + dir + '/binding.json').objects[app];
  for (const row of read(source)[collection]) {
    assert.ok(bound.includes(row.id) && !ids.has(row.id), row.id);
    ids.add(row.id);
    for (const key of ['created_at','updated_at','sent_at','received_at','start','end','due_at','completed_at']) {
      if (row[key] != null) local(row[key]);
    }
    if (row.kind === 'folder') {
      excluded.push({ id: row.id, reason: 'Folder metadata only' });
      continue;
    }
    const day = local(field.split('.').reduce((r, k) => r[k], row));
    dates.add(day);
    (byDate[day] ??= []).push(app + '/' + row.id);
    count++;
  }
  sources[app] = { source, sha256: hash(source), collection, field,
    records: ids.size - excluded.filter(e => ids.has(e.id)).length, distinct_dates: dates.size };
}
for (const app of ['files', 'notes']) {
  const source = sources[app];
  const rows = read(source.source)[source.collection];
  const catalog = read(workspace + app + '/catalog.json').assets;
  for (const item of catalog) {
    const file = workspace + app + '/' + item.storage.path;
    assert.equal(hash(file), item.integrity.sha256);
    assert.equal(bytes(file).length, item.integrity.bytes);
    const row = rows.find(r => r.id === item.subjects[0].object_id);
    if (app === 'files') {
      const version = row.versions.find(v => v.asset_id === item.asset_id);
      assert.ok(version, item.asset_id);
      local(version.at);
    }
    else assert.ok(row.attachments.includes(item.asset_id));
    assets.push({ file, id: row.id, ...item.integrity });
  }
  const refs = rows.flatMap(r => app === 'files' ? r.versions.map(v => v.asset_id) : r.attachments);
  assert.deepEqual(catalog.map(a => a.asset_id).sort(), refs.sort());
  assert.ok(catalog.length <= 64);
}
const dates = Object.keys(byDate).sort();
const report = {
  task_id: id, scope: 'Synthetic pre-session App history, initial snapshot only', snapshot: meta.snapshot_id,
  reproduce: 'node lifepacks/' + id + '/authoring/check-date-coverage.cjs',
  timezone, cutoff_exclusive: cutoff,
  method: 'Count one occurrence per seed record in Chicago. Mail uses receipt time (equal to send time for sent copies). Files use first upload. Union dates across Apps. Fail on missing, invalid or future occurrence timestamps.',
  outside_scope: 'User context references App IDs only. No history.json. Conversation headers, future scenario events and rollout actions are not history.',
  excluded, older_text_records: 0, errors: [], sources, assets, records: count,
  distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1),
  by_date: Object.fromEntries(dates.map(d => [d, byDate[d]])),
};
assert.ok(dates.length >= 365);
assert.equal(report.earliest, '2025-02-10');
assert.equal(report.latest, '2026-10-18');
const dir = path.join(root, 'demo', id, 'evidence');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'date-coverage.json'), JSON.stringify(report, null, 2) + '\n');
console.table(Object.entries(sources).map(([app, {records, distinct_dates}]) => ({ app, records, distinct_dates })));
console.log(count, 'records on', dates.length, 'dates from', report.earliest, 'to', report.latest, timezone, 'before', cutoff);
