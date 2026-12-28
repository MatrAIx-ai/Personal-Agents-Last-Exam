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
assert(budget.files.assets <= 48 && budget.files.total_bytes < 400 * 1024, 'files budget: ' + JSON.stringify(budget.files));
const notes = data.notes.notes, mail = data.mail.messages, messages = data.messages.messages;
const conversations = data.messages.conversations;
const distribution = {
  notes: { archived: notes.filter(n => n.archived).length, active: notes.filter(n => !n.archived && !n.trashed).length },
  mail: Object.fromEntries(['archive', 'inbox', 'sent'].map(folder => [folder, mail.filter(m => m.folder === folder).length])),
  messages: { total: messages.length, threads: new Set(messages.map(m => m.conversation_id)).size, archived_threads: conversations.filter(c => c.archived).length },
};
// Zero archive hiding across all Apps + scale targets from f39d1b01
assert.equal(distribution.notes.archived, 0, 'zero archive hiding in Notes');
assert.equal(distribution.mail.archive, 0, 'zero archive hiding in Mail');
assert.equal(distribution.messages.archived_threads, 0, 'zero archive hiding in Messages');
assert(notes.length >= 55 && notes.length <= 70, 'notes scale: ' + notes.length);
assert(mail.length >= 155 && mail.length <= 175, 'mail scale: ' + mail.length);
assert(messages.length >= 190 && messages.length <= 225, 'messages scale: ' + messages.length);
assert(distribution.messages.threads >= 6 && distribution.messages.threads <= 7);
assert(notes.every(n => !n.trashed && !n.archived));
assert(mail.every(m => m.folder === (m.sent_at ? 'sent' : 'inbox')));
assert.equal(new Set(mail.map(m => m.body)).size, mail.length, 'unique mail bodies');
assert.equal(new Set(notes.map(n => n.title)).size, notes.length, 'unique note titles');
assert.equal(new Set(messages.map(m => m.text)).size, messages.length, 'unique message texts');

// Decisive active records (uniform IDs, verified by timestamp + semantics)
const auditMail = mail.find(m => m.received_at === '2025-11-06T14:20:00+09:00' && m.from === rules.haruka);
assert(auditMail && /^m-\d{4}$/.test(auditMail.id), 'Nov 6 Haruka mail');
assert(/review track/i.test(auditMail.body) && /standalone dated copy/i.test(auditMail.body), 'Nov 6 Haruka wording');
const travelNote = notes.find(n => n.updated_at === '2026-02-22T19:10:00+09:00' && n.title === 'Train home from Nagoya');
assert(travelNote && /^n-\d{4}$/.test(travelNote.id) && !travelNote.archived, 'Feb 22 note');
const standing = messages.find(m => m.created_at === '2026-03-03T11:05:00+09:00');
assert(standing && /^msg-\d{4}$/.test(standing.id) && standing.conversation_id === 'conv-kenji' && standing.author_person_id === rules.user_person_id);
const krTrack = messages.find(m => m.created_at === '2026-03-18T13:20:00+09:00' && m.text.includes('KR-26-04'));
assert(krTrack && /^msg-\d{4}$/.test(krTrack.id) && krTrack.conversation_id === 'conv-kenji' && krTrack.author_person_id === rules.user_person_id);
assert(/November review track/.test(krTrack.text), 'Mar 18 review track wording');
assert(!/\b(Kuroda|Haruka|audit|archive|prior|snapshot|committee|paper trail)\b/i.test(krTrack.text), 'Mar 18 zero keyword leakage');
const stagingMsg = messages.find(m => m.created_at === '2026-04-12T17:40:00+09:00' && m.text.includes('KR-26-04'));
assert(stagingMsg && stagingMsg.conversation_id === 'conv-kenji');
// Zero-keyword check on March 31 Otemachi seminar catch-up file
const semMar = data.files.files.find(f => f.id === 'sem-mar-services');
assert(semMar && semMar.parent_id === 'seminars' && semMar.name === '2026-03-31_chiyoda_services_panel.md');
const semMarText = Buffer.from(bundles.files.blobs[semMar.versions[0].asset_id], 'base64').toString();
assert(semMarText.includes('+40 bps') && semMarText.includes('desk@sakura-assurance.example') && semMarText.includes('services panel') && semMarText.includes('March 24 programme'));
assert(!/\b(Kuroda|Haruka|Takahashi|KR-26-04|DCF|WACC|valuation|technical|archive|audit|review|methodology|compliance|9\.1%|9\.5%|8\.4%)\b/i.test(semMarText), 'Mar 31 seminar zero keyword leakage');

assert(semMarText.includes('Both rules apply to all of that desk’s April assignments under the November arrangement.'));
assert(!/(?:8\.4|9\.[15])%/.test(semMarText));

// One client signature and one source of the applicable rules.
const otemachiMail = mail.filter(m => /otemachi/i.test(m.subject + '\n' + m.body));
assert.deepEqual(otemachiMail.map(m => m.id), [auditMail.id], 'Otemachi in Mail must appear ONLY in Haruka Nov 6 signature');
assert.equal(Object.values(bundles.mail.blobs).filter(b64 => /otemachi/i.test(Buffer.from(b64, 'base64').toString())).length, 0, 'zero Otemachi mentions in Mail attachments');
const otemachiFiles = data.files.files.filter(f =>
  /otemachi/i.test(f.name) || (f.versions || []).some(v => /otemachi/i.test(Buffer.from(bundles.files.blobs[v.asset_id], 'base64').toString()))
);
assert.deepEqual(otemachiFiles.map(f => f.id), ['sem-programme']);
const [programme] = otemachiFiles;
assert(!programme.trashed && programme.parent_id === semMar.parent_id);
assert.equal(programme.name, '2026-03-24_chiyoda_roundtable_programme.md');
const programmeText = Buffer.from(bundles.files.blobs[programme.versions[0].asset_id], 'base64').toString();
assert.match(programmeText, /^Manufacturing panel — Marunouchi desk$/m);
assert.match(programmeText, /^Services panel — Otemachi Financial City desk$/m);
assert.doesNotMatch(programmeText, /KR-26-04|Kuroda|Haruka|bps|%|@|November/i);
assert(!notes.some(n => /otemachi/i.test(n.title + '\n' + n.body)));
const agenda = notes.find(n => n.title === 'Roundtable timing');
assert(agenda && agenda.created_at.startsWith('2026-03-24'));
assert.match(agenda.body, /March 31 Chiyoda roundtable/);
assert.match(agenda.body, /programme circulated today.*agreements with the chair/);
assert.doesNotMatch(agenda.body, /KR-26-04|Kuroda|Haruka|bps|%|@|Seminar_Notes|November/i);
assert.equal(messages.filter(m => /otemachi|chiyoda roundtable|seminar_notes/i.test(m.text)).length, 0);
const otherDesk = data.files.files.find(f => f.id === 'sem-mar-manufacturing');
assert(otherDesk && otherDesk.parent_id === semMar.parent_id && !otherDesk.trashed && !semMar.trashed);
assert.equal(otherDesk.name, '2026-03-31_chiyoda_manufacturing_panel.md');
const otherText = Buffer.from(bundles.files.blobs[otherDesk.versions[0].asset_id], 'base64').toString();
assert(/Marunouchi desk/.test(otherText) && /Sumire Industrial Partners/.test(otherText));
const plantNote = notes.find(n => n.title === 'Plant interviews');
assert(plantNote && plantNote.created_at.startsWith('2026-03-16'));
assert(/Mai Endo at Sumire Industrial Partners.*Marunouchi desk/.test(plantNote.body));
assert(otherText.includes('Mai Endo') && !/Haruka|Kuroda|KR-26-04/i.test(plantNote.body));
assert(otherText.includes('+25 bps') && otherText.includes('review@sumire-industrial.example'));
assert(!/Otemachi|Sakura|Kuroda|Haruka|KR-26-04|40 bps|9\.5%/i.test(otherText));
assert(!/Marunouchi|Sumire|25 bps/i.test(semMarText));

// No written KB archival style guide inside Notes
assert(notes.every(n => !/Investment_KB\/archive|archive before modifying|YYYY-MM-DD_/i.test(n.body)), 'no written KB style guide in Notes');

const files = data.files.files;
const file = fid => files.find(f => f.id === fid);
const raw = (app, aid) => Buffer.from(bundles[app].blobs[aid], 'base64');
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

// Phase 2 (2025-11-08 .. 2026-02-18): 4 formal review-track archive pairs
const pairs = methods.flatMap(f => f.versions.slice(1).filter(v => v.at >= '2025-11-08' && v.at <= '2026-02-20').map(v => {
  const prior = f.versions[v.number - 2];
  const matches = files.filter(a => a.parent_id === 'archive' && !a.trashed && a.name === v.at.slice(0, 10) + '_' + f.name &&
    a.created_at > prior.at && a.created_at < v.at && get(a.versions[0]).equals(get(prior)));
  assert.equal(matches.length, 1, f.id + ' ' + v.at);
  return { file: f.name, prior_version: prior.number, sha256: hash(get(prior)), archived: matches[0].name,
    archive_at: matches[0].created_at, revised_at: v.at };
}));
assert.equal(pairs.length, 4);
assert.equal(pairs.length, files.filter(f => f.parent_id === 'archive').length);

// Phase 3 (2026-02-24 .. 2026-04-11): 2 routine in-place KB edits without archive copies
const routineEdits = methods.flatMap(f => f.versions.slice(1).filter(v => v.at > '2026-02-20').map(v => ({
  file: f.name, version: v.number, revised_at: v.at,
})));
assert.deepEqual(routineEdits.map(r => r.file), ['volume_filters.md', '2025-11-08_breadth.md']);

const distinctTimes = times => new Set(times.map(t => t.slice(11, 16))).size;
for (const times of [trash.map(f => f.created_at), trash.map(f => f.updated_at),
  pairs.map(p => p.archive_at), pairs.map(p => p.revised_at)]) assert(distinctTimes(times) >= 4);
assert.equal(trash.filter(f => f.versions[0].source.includes('Workshop_desks/') &&
  f.history.some(h => h.action === 'moved')).length, 3);
const index = file('index');
assert.equal(index.versions.length, pairs.length + routineEdits.length + 1);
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
    if (n) assert(text.includes(entry + ' — v' + n), entry + ' at ' + v.at);
    else assert(!text.includes(entry));
  }
  for (const p of pairs) assert.equal(text.includes('archive/' + p.archived), p.revised_at <= v.at);
}

// Formal review-track Kuroda deliveries (2 files each) + 4 Q1 routine latest-version-only folders (1 file each)
const formalFolders = files.filter(f => f.parent_id === 'handoff' && f.kind === 'folder' && /^kuroda_202[56]-(12|02)$/.test(f.name));
assert.equal(formalFolders.length, 2);
const handoffs = formalFolders.map(folder => {
  const staged = files.filter(f => f.parent_id === folder.id && !f.trashed);
  assert.equal(staged.length, 2, folder.name);
  const sent = mail.find(m => m.folder === 'sent' && m.to.includes(rules.haruka) && m.sent_at.startsWith(folder.created_at.slice(0, 10)));
  assert(sent && sent.attachments.length === 2, folder.name);
  for (const f of staged) {
    assert(f.updated_at < sent.sent_at && sent.attachments.some(a => raw('mail', a).equals(get(f.versions[0]))));
  }
  return { folder: folder.name, mail: sent.id, sent_at: sent.sent_at, staged: staged.map(f => f.name) };
});
const routineFolderNames = ['kuroda_2026-03_note', 'aoba_2026-03', 'senda_2026-03', 'midori_2026-04'];
const routineHandoffs = routineFolderNames.map(name => {
  const folder = files.find(f => f.parent_id === 'handoff' && f.kind === 'folder' && f.name === name);
  assert(folder, 'missing routine folder: ' + name);
  const staged = files.filter(f => f.parent_id === folder.id && !f.trashed);
  assert.equal(staged.length, 1, 'latest-version-only 1 file in ' + name);
  const sent = mail.find(m => m.folder === 'sent' && m.sent_at.startsWith(folder.created_at.slice(0, 10)) && m.attachments.length === 1);
  assert(sent && raw('mail', sent.attachments[0]).equals(get(staged[0].versions[0])), 'matching routine mail for ' + name);
  return { folder: name, mail: sent.id, sent_at: sent.sent_at, staged: staged.map(f => f.name) };
});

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
assert(dates.global.length >= 200 && dates.global.length <= 230, 'distinct dates out of range: ' + dates.global.length);
const counts = (month = '') => Object.fromEntries(Object.entries(dates).map(([k, days]) => [k, days.filter(d => d.startsWith(month)).length]));
const months = [...new Set(dates.global.map(d => d.slice(0, 7)))].map(month => ({ month, ...counts(month) }));
assert.equal(months.length, 15);
const report = { schema: 'yuki.history-coverage/1.0', task_id: id, timezone: meta.timezone, cutoff_exclusive: start,
  timestamps_at_or_after_cutoff: 0, counts: counts(), monthly: months, budget, distribution, metadata_actions: history.length,
  version_added: versions.length, earlier_trashed: trash.length, pairs, routine_edits: routineEdits, handoffs, routine_handoffs: routineHandoffs,
  decisive_records: { audit_mail: auditMail.id, travel_note: travelNote.id, standing_msg: standing.id, kr_track_msg: krTrack.id, seminar_file: semMar.id, other_desk: otherDesk.id, staging_msg: stagingMsg.id },
  dates, workspace_sha256: packageHashes(ws) };
const rows = [...months, { month: 'Total', ...counts() }].map(r => '| ' + Object.values(r).join(' | ') + ' |');
const markdown = `# History coverage

Run \`node lifepacks/filegram-kb-archive-shift/authoring/history-coverage.cjs\` from the repository root. Core loaded and reset all four Apps. The report covers 2025-02-03 through 2026-04-12 in Asia/Tokyo (+09:00). Zero seed timestamps reach or exceed ${start}. Tuesday events are outside the seeds.

Counts use Files history[].at and versions[].at, Mail sent_at and received_at, Notes updated_at and Messages created_at. Each column counts distinct dates. The final column takes the union across Apps. This focused consulting workspace covers research, workshops, routine briefings, and formal review-track correspondence on ${dates.global.length} dates across 14 months, including two partial endpoint months. Zero decisive or background records are hidden in archive folders.

| Month | Files | Mail | Notes | Messages | All Apps |
| --- | ---: | ---: | ---: | ---: | ---: |
${rows.join('\n')}

Notes contains ${distribution.notes.active} active entries (${distribution.notes.archived} archived). Mail contains ${distribution.mail.inbox} inbox and ${distribution.mail.sent} sent records (${distribution.mail.archive} archived). Messages contains ${distribution.messages.total} active messages across ${distribution.messages.threads} conversations.

Haruka’s November signature identifies Otemachi Financial City. The March 24 timing note points to the programme filed with the conference material. That programme assigns the services panel to that office and manufacturing to Marunouchi. The March 31 services note applies both host rules to April assignments under the November arrangement. The other note concerns Mai Endo at Sumire Industrial Partners. Yuki’s March 16 plant interview note independently links Endo to the Marunouchi desk. No Messages record points to either note.

Files holds ${history.length} history actions, ${versions.length} version additions matched one-to-one with immutable versions, ${trash.length} early trashed drafts, ${pairs.length} verified formal review-track earlier-edition pairs (Nov 2025–Feb 2026), and ${routineEdits.length} Q1 2026 routine in-place KB edits without archive copies. Its ${budget.files.assets} assets use ${budget.files.total_bytes} decoded bytes, leaving ${budget.files.free_slots} slots and ${budget.files.free_bytes} bytes. Historical Mail attachments use a separate ${budget.mail.assets} slots. Both past formal Kuroda deliveries (\`kuroda_2025-12/\`, \`kuroda_2026-02/\`) and all four recent Q1 routine latest-version-only deliveries (\`kuroda_2026-03_note/\`, \`aoba_2026-03/\`, \`senda_2026-03/\`, \`midori_2026-04/\`) match their staged bytes.

[JSON evidence](history-coverage.json) includes the date sets, paired hashes, delivery times and source SHA-256 values relative to [environment/workspace](../../../tasks/${id}/environment/workspace/). [Persona](../../../tasks/${id}/context/user/persona.json) links the historical records to Yuki.
`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'history-coverage.md'), markdown);
console.log(report.counts, budget.files, 'archive pairs:', pairs.length, 'routine edits:', routineEdits.length);
