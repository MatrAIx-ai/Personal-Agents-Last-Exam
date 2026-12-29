'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {parse} = require('../../../scripts/lifepack/yaml.cjs');
const task = 'patent-disclosure-consent-hold';
const root = path.resolve(__dirname, '..');
const prefix = 'tasks/' + task + '/';
const ws = prefix + 'environment/workspace/';
const sha = b => createHash('sha256').update(b).digest('hex');
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const meta = json(ws + 'meta.json');
const timeline = parse(read(prefix + 'context/timeline.yaml').toString());
const zone = timeline.timezone;
const cutoff = timeline.sessions[0].at;
assert.equal(zone, 'America/Los_Angeles');
assert.equal(meta.timezone, zone);
assert.equal(cutoff, meta.simulated_time);
assert.equal(cutoff, timeline.start);
const formatter = new Intl.DateTimeFormat('sv-SE', {timeZone: zone, dateStyle: 'short'});
const fields = {
  mail: ['messages', 'received_at'], messages: ['messages', 'received_at'], calendar: ['events', 'start'],
  notes: ['notes', 'created_at'], contacts: ['contacts', 'created_at'], files: ['files', 'created_at'], tasks: ['tasks', 'created_at'],
};
const snapshot = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2])) : null;
const sources = {}, dates = new Map(), exclusions = [];
let total = 0;
function localDate(value, label) {
  assert.match(value, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/, label);
  const epoch = Date.parse(value);
  assert(Number.isFinite(epoch) && epoch < Date.parse(cutoff), label + ' invalid or at/after session 1: ' + value);
  assert.equal(new Date(value.slice(0, 10)).toISOString().slice(0, 10), value.slice(0, 10), label);
  return formatter.format(epoch);
}
function auditTimes(obj, label) {
  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === 'object') auditTimes(value, label);
    else if (value !== null && /^(?:at|start|end|.*_at)$/.test(key)) localDate(value, label + '.' + key);
  }
}
for (const {app_id: app, version} of meta.apps) {
  const file = ws + app + '/seed.json';
  const data = json(file);
  const [collection, field] = fields[app];
  const records = data[collection], distinct = new Set();
  assert.equal(new Set(records.map(r => r.id)).size, records.length, app);
  let count = 0;
  for (const row of records) {
    const key = app + '/' + row.id;
    // Calendar 1.3 has no creation timestamp. The prebooked slot is not history.
    if (key === 'calendar/cal-friday') {
      assert.equal(row.start, '2026-10-16T14:00:00-07:00');
      assert.equal(row.end, '2026-10-16T14:15:00-07:00');
      assert(json(ws + 'mail/seed.json').messages.some(m => m.id === 'm-friday' && m.received_at.startsWith('2026-10-06T')));
      if (snapshot) assert.deepEqual(snapshot.apps.calendar.data.events.find(e => e.id === row.id), row);
      exclusions.push({id: key, reason: 'Future appointment from the Oct 6 email. Excluded from historical records and dates.'});
      continue;
    }
    auditTimes(row, key);
    if (snapshot) assert.deepEqual(snapshot.apps[app].data[collection].find(r => r.id === row.id), row, key);
    if (row.kind === 'folder') {
      exclusions.push({id: key, reason: 'Folder metadata, no document content.'});
      continue;
    }
    const day = localDate(row[field], key);
    distinct.add(day);
    if (!dates.has(day)) dates.set(day, []);
    dates.get(day).push(key);
    count++;
  }
  total += count;
  sources[app] = {file, sha256: sha(read(file)), app_version: version, collection, date_field: field,
    records: count, distinct_dates: distinct.size};
}
const catalog = ws + 'files/catalog.json';
const files = json(ws + 'files/seed.json').files;
const assets = json(catalog).assets.map(a => {
  const item = files.find(f => f.id === a.subjects[0].object_id);
  const version = item.versions.find(v => v.asset_id === a.asset_id);
  assert(version, a.asset_id);
  if (version.number === 1) assert.equal(a.storage.path, 'assets/' + item.name);
  const file = ws + 'files/' + a.storage.path;
  const bytes = read(file);
  assert.deepEqual(a.integrity, {bytes: bytes.length, sha256: sha(bytes)});
  assert.equal(a.mime_type, item.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain');
  if (snapshot) assert.equal(snapshot.apps.files.resources.bundle.blobs[a.asset_id], bytes.toString('base64'));
  return {file, id: item.id, ...(item.versions.length > 1 && {number: version.number}), ...a.integrity};
});
assert.equal(new Set(assets.map(a => a.id + ':' + (a.number || 1))).size, assets.length);
assert.equal(new Set(assets.map(a => a.sha256)).size, assets.length);
const archive = assets.filter(a => a.file.endsWith('.txt'));
const documents = require('./archive.cjs');
assert(documents.length >= 110 && documents.length <= 120);
assert(assets.length <= require('../../../runtime/profiles/local-reference.json').max_assets);
assert.equal(new Set(documents.map(r => r[1])).size, documents.length);
for (const [,name,,text] of documents) assert(Buffer.byteLength(text) >= 308 && Buffer.byteLength(text) <= 2000, name);
assert.equal(assets.length - archive.length, 5);
for (const a of assets) {
  const [min, max] = a.file.endsWith('.txt') ? [308, 2000] : [400, 2500];
  assert(a.bytes >= min && a.bytes <= max, a.file);
}
assert.equal(assets.length, files.flatMap(f => f.versions).length);
const noteCatalog = ws + 'notes/catalog.json';
const notes = json(ws + 'notes/seed.json').notes;
const noteAssets = json(noteCatalog).assets.map(a => {
  const item = notes.find(n => n.id === a.subjects[0].object_id);
  assert(item.attachments.includes(a.asset_id));
  const file = ws + 'notes/' + a.storage.path;
  const bytes = read(file);
  assert.deepEqual(a.integrity, {bytes: bytes.length, sha256: sha(bytes)});
  if (snapshot) assert.equal(snapshot.apps.notes.resources.bundle.blobs[a.asset_id], bytes.toString('base64'));
  return {file, id: item.id, asset_id: a.asset_id, ...a.integrity};
});
assert(noteAssets.length <= require('../../../runtime/profiles/local-reference.json').max_assets);
assert.equal(new Set(noteAssets.map(a => a.sha256)).size, noteAssets.length);
assert.deepEqual(noteAssets.map(a => a.asset_id).sort(), notes.flatMap(n => n.attachments).sort());
const days = [...dates.keys()].sort();
assert(days.length >= 365);
assert.equal(days[0], '2025-02-01');
assert.equal(days.at(-1), '2026-10-13');
const report = {
  schema: 'patent-history/1', task, scope: 'Synthetic initial App records selected for Dr. Mei Lin. No separate user history.',
  timezone: zone, first_session_exclusive: cutoff, older_text_only_records: 0,
  procedure: 'node lifepacks/' + task + '/authoring/check-date-coverage.cjs',
  counting: 'Count one date per record using the indicated field in local time. Union all dates. Exclude the specified future appointment. Reject missing, invalid, date-only and future timestamps in history. Conversation containers, bindings, version metadata, later events and rollout writes are outside the selected collections.',
  loading: 'to-harbor.cjs passes each seed unchanged as env.load_seed data. Pass a local reference verifier state.json as the optional argument to compare every seed record and file blob with the loaded state.',
  sources, catalog_sha256: sha(read(catalog)), assets, note_catalog_sha256: sha(read(noteCatalog)), note_assets: noteAssets, exclusions, total_records: total, distinct_dates: days.length,
  earliest: days[0], latest: days.at(-1), date_breakdown: Object.fromEntries(days.map(day => [day, dates.get(day).sort()])),
};
const out = path.join(root, 'demo', task, 'evidence/date-coverage.json');
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
console.log(`${total} records, ${days.length} distinct dates, ${days[0]} to ${days.at(-1)} (${zone}), before ${cutoff}`);
for (const [app, r] of Object.entries(sources)) console.log(app, r.records, 'records,', r.distinct_dates, 'dates');
if (snapshot) console.log('Snapshot matches all initial records and asset bytes.');
