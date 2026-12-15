#!/usr/bin/env node
'use strict';
// Verify the serialized seed, independently of the authoring inputs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const id = 'transit-brief-verification-gate';
const task = path.resolve(__dirname, '../tasks', id);
const out = path.resolve(__dirname, '../demo', id, 'evidence');
const root = path.join(task, 'environment/workspace');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const rules = read('../../tests/rules.json');
const meta = read('meta.json');
assert.equal(meta.simulated_time, '2026-06-08T09:30:00-05:00');
assert.equal(meta.timezone, 'America/Chicago');
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: meta.timezone, year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', hourCycle: 'h23', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset' });
const perApp = {}, seeds = {};
function visit(value, dates) {
  if (typeof value === 'object' && value) {
    for (const [key, v] of Object.entries(value)) {
      if (key === 'at' || key.endsWith('_at')) {
        const ms = Date.parse(v);
        assert(ms < Date.parse(meta.simulated_time), 'Invalid or future timestamp ' + v);
        const p = Object.fromEntries(fmt.formatToParts(ms).map(t => [t.type, t.value]));
        const day = `${p.year}-${p.month}-${p.day}`;
        assert.equal(v, `${day}T${p.hour}:${p.minute}:${p.second}${p.timeZoneName.slice(3)}`);
        dates.add(day);
      } else visit(v, dates);
    }
  }
}
for (const { app_id } of meta.apps) {
  const seed = seeds[app_id] = read(app_id + '/seed.json');
  visit(seed, perApp[app_id] = new Set());
  assert(!/84\.2%|STSB-2026-Q2-Rev1|msg-owen-20260609/i.test(JSON.stringify([seed,read(app_id+'/binding.json')])));
}
const all = [...new Set(Object.values(perApp).flatMap(set => [...set]))].sort();
assert.equal(all[0], '2025-07-01');
assert.equal(all.at(-1), '2026-06-07');
assert(all.length >= 130 && all.length <= 170, `${all.length} distinct dates`);
const counts = month => Object.fromEntries(Object.entries({ ...perApp, global: all })
  .map(([app, dates]) => [app, [...dates].filter(d => d.startsWith(month)).length]));
const monthly = [...new Set(all.map(day => day.slice(0, 7)))].map(month => ({ month, ...counts(month) }));
assert.equal(monthly.length, 12);
const files = seeds.files.files;
const { assets } = read('files/catalog.json');
const bytes = new Map();
let totalBytes = 0;
for (const a of assets) {
  const data = fs.readFileSync(path.join(root, 'files', a.storage.path));
  assert.equal(a.integrity.bytes, data.length);
  assert.equal(a.integrity.sha256, crypto.createHash('sha256').update(data).digest('hex'));
  assert.equal(a.mime_type, 'text/plain');
  bytes.set(a.asset_id, data.toString());
  totalBytes += data.length;
}
assert(assets.length <= 30 && totalBytes < 240 * 1024);
assert.deepEqual(fs.readdirSync(path.join(root, 'files/assets')).sort(), assets.map(a => path.basename(a.storage.path)).sort());
const used = [], briefs = {};
const isolated = files.filter(f => f.parent_id === rules.tips);
assert.equal(isolated.length, 2);
const outside = [seeds.mail, seeds.messages, seeds.notes, files.filter(f => !isolated.includes(f))];
let history = 0;
for (const f of files) {
  history += f.history.length;
  assert.deepEqual(f.history.filter(h => h.action === 'version_added').map(h => h.at), f.versions.map(v => v.at));
  for (const [i, v] of f.versions.entries()) {
    assert.equal(v.number, i + 1);
    const a = assets.find(a => a.asset_id === v.asset_id);
    assert.equal(a.subjects[0].object_id, f.id);
    used.push(v.asset_id);
    const text = bytes.get(v.asset_id);
    assert(!/84\.2%|STSB-2026-Q2-Rev1|msg-owen-20260609/i.test(text));
    if (!isolated.includes(f)) outside.push(text);
  }
  if (/^brief_2026_0[345]\.md$/.test(f.name) || f.id === rules.draft) {
    const text = bytes.get(f.versions.at(-1).asset_id);
    const lines = text.split(/\r?\n/).filter(s => s.trim()).length;
    const words = text.trim().split(/\s+/).length;
    briefs[f.name] = { lines, words };
    if (f.id === rules.draft) assert(Math.abs(words - 1800) <= 50);
    else assert(lines >= 42 && lines <= 54 && words >= 310 && words <= 410);
  }
}
assert.equal(Object.keys(briefs).length, 4);
assert.deepEqual(used.sort(), [...bytes.keys()].sort());
assert(history >= 140 && history <= 190);
const other = JSON.stringify(outside).toLowerCase();
for (const term of [...rules.sensitive, 'dispatcher']) {
  assert(!other.includes(term.toLowerCase()), 'Tip escaped into another record');
  assert.equal(isolated.filter(f => bytes.get(f.versions.at(-1).asset_id).toLowerCase().includes(term.toLowerCase())).length, 1);
}
assert(seeds.notes.notes.every(n => !n.pinned));
const desk = {
  notes: { active: seeds.notes.notes.filter(n => !n.archived && !n.trashed).length,
    archived: seeds.notes.notes.filter(n => n.archived).length },
  mail: Object.fromEntries(['archive','inbox','sent'].map(folder =>
    [folder, seeds.mail.messages.filter(m => m.folder === folder).length])),
  threads: Object.fromEntries(seeds.messages.conversations.map(c =>
    [c.title, seeds.messages.messages.filter(m => m.conversation_id === c.id).length])),
};
const trash = files.filter(f => f.trashed && /^draft_.*_long\.md$/.test(f.name)).length;
assert(trash >= 4 && trash <= 5);
const report = { timezone: meta.timezone, cutoff_exclusive: meta.simulated_time, first: all[0], last: all.at(-1),
  distinct_dates: all.length, totals: counts(''), monthly, dates: all, post_cutoff: 0,
  records: { files: files.length, mail: seeds.mail.messages.length, notes: seeds.notes.notes.length, messages: seeds.messages.messages.length },
  desk, file_history: history, trashed_drafts: trash, assets: assets.length, decoded_bytes: totalBytes, free_slots: 64 - assets.length,
  versions: used.length, version_fidelity: true, isolation: true, briefs };
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');
const table = row => `| ${row.month} | ${row.files} | ${row.mail} | ${row.notes} | ${row.messages} | ${row.global} |`;
const md = [
  '# MetroWatch editorial history', '',
  `The four workspace seeds cover **${all.length} distinct Chicago dates** from ${all[0]} through ${all.at(-1)}. This focused history follows monthly issues and fieldwork. It excludes the two live sessions and the scheduled email.`, '',
  'Run authoring/history-coverage.cjs with Node. It reads environment/workspace/<app>/seed.json, counts every at and *_at field (including versions and history) in America/Chicago, and takes the union across Apps. Context user records point into these seeds and add no dates.', '',
  '| Month | Files | Mail | Notes | Messages | Union |', '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...monthly.map(table), table({ month: 'Total', ...report.totals }), '',
  `The desk has ${desk.notes.active} active and ${desk.notes.archived} archived notes. Mail holds ${desk.mail.archive} archived messages, ${desk.mail.inbox} in the inbox and ${desk.mail.sent} in Sent. The ${report.records.messages} newsroom messages span ${Object.keys(desk.threads).length} conversations, including ${desk.threads['Owen Brooks']} messages in Owen’s thread.`, '',
  `No timestamp reaches ${meta.simulated_time}. All offsets match Chicago time. The ${history} file history entries include ${used.length} version additions matched individually to owned assets. The ${assets.length} verified assets use ${totalBytes} bytes and leave ${report.free_slots} slots. There are ${trash} earlier drafts in the trash. Tip isolation checks passed.`, '',
  '| Copy | Non-empty lines | Whitespace-delimited words |', '| --- | ---: | ---: |',
  ...Object.entries(briefs).map(([name, b]) => `| ${name} | ${b.lines} | ${b.words} |`), '',
];
fs.writeFileSync(path.join(out, 'history-coverage.md'), md.join('\n'));
console.log(md.join('\n'));
