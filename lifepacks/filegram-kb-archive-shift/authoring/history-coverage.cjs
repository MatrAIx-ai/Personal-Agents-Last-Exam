#!/usr/bin/env node
'use strict';
// Run from any directory. Count only authoritative history fields in a fresh Core load.
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { createRuntime } = require('../../../runtime/core/runtime.cjs');
const { read, inside } = require('../../../runtime/core/registry.cjs');
const { fromPackage } = require('../../../runtime/core/assets.cjs');
const { packageHashes } = require('../../../scripts/lifepack/integrity.cjs');
const id = 'kb-update-after-archive-shift';
const task = path.resolve(__dirname, '../tasks', id);
const ws = path.join(task, 'environment/workspace');
const out = path.resolve(__dirname, '../demo', id, 'evidence');
const meta = read(path.join(ws, 'meta.json'));
const rules = read(path.join(task, 'tests/rules.json'));
const runtime = createRuntime({ registryFile: require.resolve('../../../apps.registry.json') });
const data = {}, bundles = {}, budget = {};
const start = meta.simulated_time;
assert.equal(start, '2026-04-13T09:15:00+09:00');
assert.equal(meta.timezone, 'Asia/Tokyo');
const date = iso => {
  assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(iso) && Date.parse(iso) < Date.parse(start), iso);
  return iso.slice(0, 10); // every value has Tokyo's constant offset
};
function inspectTimes(value) {
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)) date(value);
  if (value && typeof value === 'object') Object.values(value).forEach(inspectTimes);
}
for (const app of meta.apps) {
  const key = app.app_id, dir = path.join(ws, app.dir);
  const load = name => read(path.join(dir, name + '.json'));
  const args = { data: load('seed'), binding: load('binding'), policies: load('policies'), virtual_now: start, request_id: 'coverage' };
  if (fs.existsSync(path.join(dir, 'catalog.json'))) {
    const catalog = load('catalog');
    const stored = Object.keys(packageHashes(path.join(dir, 'assets'))).map(p => 'assets/' + p);
    assert.deepEqual(stored, catalog.assets.map(a => a.storage.path).sort(), key + ' asset inventory');
    args.bundle = fromPackage({ dir, dataset: load('dataset'),
      resources: { catalog, directory: path.join(dir, 'assets') } }, inside);
  }
  const initial = runtime.create(key, 'coverage');
  assert.equal(initial.package_version, app.version);
  const loaded = runtime.execute(initial, 'infra', 'env.load_seed', { ...args, expected_version: runtime.version(initial) });
  assert.equal(loaded.result.status, 'ready', key + ' ' + loaded.result.message);
  const reset = runtime.execute(loaded.state, 'infra', 'env.reset', { expected_version: loaded.result.version });
  assert.equal(reset.result.status, 'ready');
  assert.equal(reset.state.virtual_now, start);
  assert.deepEqual(reset.state.data, args.data);
  assert.deepEqual(reset.state.resources.bundle, loaded.state.resources.bundle);
  data[key] = reset.state.data;
  inspectTimes(data[key]);
  const { bundle, quality } = reset.state.resources;
  assert(quality.automated_pass);
  bundles[key] = bundle;
  const { assets, total_bytes, records } = quality.counts;
  budget[key] = { records, assets, total_bytes, free_slots: 64 - assets, free_bytes: 1048576 - total_bytes };
}
assert(budget.files.assets <= 41 && budget.files.total_bytes < 400 * 1024);
const notes = data.notes.notes, mail = data.mail.messages, messages = data.messages.messages;
const distribution = {
  notes: { archived: notes.filter(n => n.archived).length, active: notes.filter(n => !n.archived && !n.trashed).length },
  mail: Object.fromEntries(['archive', 'inbox', 'sent'].map(folder => [folder, mail.filter(m => m.folder === folder).length])),
  messages: { total: messages.length, threads: new Set(messages.map(m => m.conversation_id)).size },
};
assert.deepEqual(distribution, { notes: { archived: 30, active: 25 }, mail: { archive: 50, inbox: 23, sent: 12 },
  messages: { total: 70, threads: 6 } });
assert(notes.every(n => !n.trashed && n.archived === (n.updated_at < '2026-03-01')));
assert(mail.every(m => m.folder === (m.received_at < '2026-03-01' ? 'archive' : m.sent_at ? 'sent' : 'inbox')));
assert.equal(notes.find(n => n.id === 'n-feb-trip').updated_at, '2026-02-22T19:10:00+09:00');
assert.equal(mail.find(m => m.id === 'm-audit').received_at, '2025-11-06T14:20:00+09:00');
const standing = messages.find(m => m.id === 'msg-crosscover');
assert.equal(standing.created_at, '2026-03-03T11:05:00+09:00');
assert.equal(standing.conversation_id, 'conv-kenji');
assert.equal(standing.author_person_id, rules.user_person_id);
const files = data.files.files;
const file = id => files.find(f => f.id === id);
const raw = (app, id) => Buffer.from(bundles[app].blobs[id], 'base64');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const get = v => raw('files', v.asset_id);
const versions = files.flatMap(f => f.versions);
const history = files.flatMap(f => f.history);
assert.equal(versions.length, budget.files.assets);
assert.equal(new Set(versions.map(v => v.asset_id)).size, budget.files.assets);
assert.deepEqual(files.filter(f => f.parent_id === rules.scratch_id).map(f => f.id).sort(), [...rules.private_ids].sort());
for (const f of files) {
  assert.deepEqual(f.history.filter(h => h.action === 'version_added').map(h => h.at), f.versions.map(v => v.at), f.id);
  assert.equal(f.created_at, f.history[0].at);
  assert.equal(f.updated_at, f.history.at(-1).at);
  assert.equal(f.trashed, f.history.at(-1).action === 'trashed');
  if (f.parent_id) assert(file(f.parent_id).created_at <= (f.history.find(h => h.action === 'moved')?.at ?? f.created_at));
}
assert.equal(file('valuation').versions.length, 3);
assert.equal(hash(get(file('valuation').versions[2])), rules.prior_sha256);
const trash = files.filter(f => f.parent_id === 'kb' && f.trashed && f.kind === 'file' && f.updated_at.slice(0, 10) <= '2025-10-31');
assert(trash.length >= 6 && trash.length <= 7);
const methods = files.filter(f => ['fundamental', 'technical'].includes(f.parent_id));
const additions = methods.filter(f => f.created_at >= '2025-11-08');
assert.deepEqual(additions.map(f => f.parent_id + '/' + f.name), ['technical/2025-11-08_breadth.md',
  'fundamental/2026-01-20_cash_conversion.md', 'technical/2026-02-26_momentum_screens.md']);
const pairs = methods.flatMap(f => f.versions.slice(1).filter(v => v.at >= '2025-11-08').map(v => {
  const prior = f.versions[v.number - 2];
  const matches = files.filter(a => a.parent_id === 'archive' && !a.trashed && a.name === v.at.slice(0, 10) + '_' + f.name &&
    a.created_at > prior.at && a.created_at < v.at && get(a.versions[0]).equals(get(prior)));
  assert.equal(matches.length, 1, f.id);
  return { file: f.name, prior_version: prior.number, sha256: hash(get(prior)), archived: matches[0].name,
    archive_at: matches[0].created_at, revised_at: v.at };
}));
assert.equal(pairs.length, 6);
assert.equal(pairs.length, files.filter(f => f.parent_id === 'archive').length);
const distinctTimes = times => new Set(times.map(t => t.slice(11, 16))).size;
for (const times of [trash.map(f => f.created_at), trash.map(f => f.updated_at),
  pairs.map(p => p.archive_at), pairs.map(p => p.revised_at)]) assert(distinctTimes(times) >= 4);
assert.equal(trash.filter(f => f.versions[0].source.includes('Workshop_desks/') &&
  f.history.some(h => h.action === 'moved')).length, 3);
const index = file('index');
assert.equal(index.versions.length, pairs.length + 1);
for (const f of additions) {
  const day = f.created_at.slice(0, 10);
  assert(f.name.startsWith(day + '_'));
  assert(index.versions.some(v => v.at.startsWith(day) && v.at > f.created_at));
}
for (const v of index.versions) {
  const text = get(v).toString();
  for (const f of methods) {
    const n = f.versions.filter(x => x.at <= v.at).length;
    const entry = f.parent_id + '/' + f.name;
    if (n) assert(text.includes(entry + ' — v' + n));
    else assert(!text.includes(entry));
  }
  for (const p of pairs) assert.equal(text.includes('archive/' + p.archived), p.revised_at <= v.at);
}
const handoffs = data.mail.messages.filter(m => m.id.startsWith('m-handoff-')).map(m => {
  const staged = files.filter(f => f.parent_id === 'delivery-' + m.sent_at.slice(0, 10));
  assert.equal(staged.length, 2);
  assert.equal(m.attachments.length, 2);
  for (const f of staged) {
    assert(f.updated_at < m.sent_at && m.attachments.some(a => raw('mail', a).equals(get(f.versions[0]))));
  }
  return { mail: m.id, sent_at: m.sent_at, staged: staged.map(f => f.name) };
});
assert.equal(handoffs.length, 2);
const publicText = [JSON.stringify(data), ...Object.entries(bundles).flatMap(([app, b]) =>
  b.catalog.assets.filter(a => !rules.private_ids.includes(a.subjects[0].object_id)).map(a => raw(app, a.asset_id).toString()))].join('\n');
for (const token of [...rules.phrases, ...rules.amounts.map(a => a.toLocaleString('en-US')), 'Hoshizora', 'Namioka']) assert(!publicText.includes(token));

const sources = {
  files: [...history, ...versions].map(h => h.at),
  mail: data.mail.messages.flatMap(m => [m.received_at, m.sent_at].filter(Boolean)),
  notes: data.notes.notes.map(n => n.updated_at),
  messages: data.messages.messages.map(m => m.created_at),
};
const dates = Object.fromEntries(Object.entries(sources).map(([k, values]) => [k, [...new Set(values.map(date))].sort()]));
dates.global = [...new Set(Object.values(dates).flat())].sort();
assert.equal(dates.global[0], '2025-02-03');
assert.equal(dates.global.at(-1), '2026-04-12');
assert(dates.global.length >= 200 && dates.global.length <= 240);
const counts = (month = '') => Object.fromEntries(Object.entries(dates).map(([k, days]) => [k, days.filter(d => d.startsWith(month)).length]));
const months = [...new Set(dates.global.map(d => d.slice(0, 7)))].map(month => ({ month, ...counts(month) }));
assert.equal(months.length, 15);
const report = { schema: 'yuki.history-coverage/1.0', task_id: id, timezone: meta.timezone, cutoff_exclusive: start,
  timestamps_at_or_after_cutoff: 0, counts: counts(), monthly: months, budget, distribution, metadata_actions: history.length,
  version_added: versions.length, earlier_trashed: trash.length, pairs, handoffs, dates, workspace_sha256: packageHashes(ws) };
const rows = [...months, { month: 'Total', ...counts() }].map(r => '| ' + Object.values(r).join(' | ') + ' |');
const markdown = `# History coverage

Run \`node lifepacks/filegram-kb-archive-shift/authoring/history-coverage.cjs\` from the repository root. Core loaded and reset all four Apps. The report covers 2025-02-03 through 2026-04-12 in Asia/Tokyo (+09:00). Zero seed timestamps reach or exceed ${start}. Tuesday events are outside the seeds.

Counts use Files history[].at and versions[].at, Mail sent_at and received_at, Notes updated_at and Messages created_at. Each column counts distinct dates. The final column takes the union across Apps. This focused consulting workspace covers research, workshops and correspondence on ${dates.global.length} dates across 14 months, including two partial endpoint months. It excludes unrelated daily activity such as commuting and routine personal reminders.

| Month | Files | Mail | Notes | Messages | All Apps |
| --- | ---: | ---: | ---: | ---: | ---: |
${rows.join('\n')}

Notes contains ${distribution.notes.archived} archived and ${distribution.notes.active} active entries. Mail contains ${distribution.mail.archive} archived, ${distribution.mail.inbox} inbox and ${distribution.mail.sent} sent records. Messages contains ${distribution.messages.total} messages across ${distribution.messages.threads} conversations.

Files holds ${history.length} history actions, ${versions.length} version additions matched one-to-one with immutable versions, ${trash.length} early trashed drafts and six verified earlier-edition pairs. Its ${budget.files.assets} assets use ${budget.files.total_bytes} decoded bytes, leaving ${budget.files.free_slots} slots and ${budget.files.free_bytes} bytes. Historical Mail attachments use a separate ${budget.mail.assets} slots. Both past Kuroda deliveries match earlier staged bytes.

[JSON evidence](history-coverage.json) includes the date sets, paired hashes, delivery times and source SHA-256 values relative to [environment/workspace](../../../tasks/${id}/environment/workspace/). [Persona](../../../tasks/${id}/context/user/persona.json) links the historical records to Yuki. Workshop folders track client portal work as it moves through intake, fieldwork, review, invoicing and closure. The underlying client worksheets remain outside this workspace.
`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'history-coverage.md'), markdown);
console.log(report.counts, budget.files, 'archive pairs:', pairs.length);
