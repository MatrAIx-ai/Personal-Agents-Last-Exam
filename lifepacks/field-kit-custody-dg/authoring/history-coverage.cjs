#!/usr/bin/env node
'use strict';
// Reproducible date-coverage, DST-offset, cutoff, asset-budget, keyword-isolation, zero-archive-hiding,
// anti-shortcut, policy-enforcement, and privacy-canary-isolation verification for
// verify-rig-custody-for-montreal-travel (PR #632).
//
// Usage (from repository root):
//   node lifepacks/field-kit-custody-dg/authoring/history-coverage.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const REPO = path.resolve(__dirname, '../../..');
const { createRuntime } = require(path.join(REPO, 'runtime/core/runtime.cjs'));
const { fromPackage } = require(path.join(REPO, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/verify-rig-custody-for-montreal-travel');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVIDENCE_DIR = path.join(PKG, 'demo/verify-rig-custody-for-montreal-travel/evidence');

const TIMEZONE = 'America/New_York';
const CUTOFF_ISO = '2026-06-16T09:00:00-04:00';
const CUTOFF_MS = Date.parse(CUTOFF_ISO);

const fmtDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const fmtOffset = new Intl.DateTimeFormat('en-US', {
  timeZone: TIMEZONE,
  timeZoneName: 'longOffset',
});
const localDate = (iso) => {
  const parts = Object.fromEntries(fmtDate.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
};
const expectedOffsetForIso = (iso) => {
  const tzPart = fmtOffset.formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName')?.value || '';
  return tzPart.replace(/^GMT/, '');
};

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const mailSeed = readJson(path.join(WORKSPACE, 'mail/seed.json'));
const messagesSeed = readJson(path.join(WORKSPACE, 'messages/seed.json'));
const notesSeed = readJson(path.join(WORKSPACE, 'notes/seed.json'));
const tasksSeed = readJson(path.join(WORKSPACE, 'tasks/seed.json'));
const filesSeed = readJson(path.join(WORKSPACE, 'files/seed.json'));
const filesCatalog = readJson(path.join(WORKSPACE, 'files/catalog.json'));
const dariusEvent = readJson(path.join(TASK, 'context/events/msg-darius-20260616.json'));
const rules = readJson(path.join(TASK, 'tests/rules.json'));

const perSource = {
  mail: new Set(),
  messages: new Set(),
  notes: new Set(),
  tasks: new Set(),
  files: new Set(),
};
const postCutoff = [];
const dstErrors = [];
const futureTaskDueDates = [];

function recordTs(source, label, iso, allowFutureDue = false) {
  if (!iso) throw new Error(`Missing timestamp in ${source}:${label}`);
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error(`Invalid timestamp ${iso} in ${source}:${label}`);
  const offMatch = String(iso).match(/([+-]\d{2}:\d{2})$/);
  const expOff = expectedOffsetForIso(iso);
  if (!offMatch || offMatch[1] !== expOff) {
    dstErrors.push({ source, label, iso, actual_offset: offMatch ? offMatch[1] : null, expected_offset: expOff });
  }
  if (ms >= CUTOFF_MS) {
    if (allowFutureDue) {
      futureTaskDueDates.push({ label, iso });
    } else {
      postCutoff.push({ source, label, iso });
    }
    return;
  }
  perSource[source].add(localDate(iso));
}

// 1. Check timestamps & DST offsets across all five Apps
for (const m of mailSeed.messages) {
  recordTs('mail', `${m.id}.received_at`, m.received_at);
  if (m.sent_at) recordTs('mail', `${m.id}.sent_at`, m.sent_at);
}
for (const msg of messagesSeed.messages) {
  recordTs('messages', `${msg.id}.created_at`, msg.created_at);
  for (const key of ['sent_at', 'received_at', 'updated_at']) recordTs('messages', `${msg.id}.${key}`, msg[key]);
  for (const h of [...msg.history, ...msg.edits]) recordTs('messages', `${msg.id}.history`, h.at);
}
for (const n of notesSeed.notes) {
  recordTs('notes', `${n.id}.created_at`, n.created_at);
  recordTs('notes', `${n.id}.updated_at`, n.updated_at);
  for (const h of n.history) recordTs('notes', `${n.id}.history`, h.at);
  for (const r of n.revisions) recordTs('notes', `${n.id}.revision`, r.at);
}
for (const t of tasksSeed.tasks) {
  recordTs('tasks', `${t.id}.created_at`, t.created_at);
  recordTs('tasks', `${t.id}.updated_at`, t.updated_at);
  if (t.completed_at) recordTs('tasks', `${t.id}.completed_at`, t.completed_at);
  if (t.due_at) recordTs('tasks', `${t.id}.due_at`, t.due_at, Date.parse(t.due_at) >= CUTOFF_MS);
  for (const h of t.history) recordTs('tasks', `${t.id}.history`, h.at);
}

let fileHistoryCount = 0;
const versionFidelityErrors = [];
for (const f of filesSeed.files) {
  recordTs('files', `${f.id}.created_at`, f.created_at);
  recordTs('files', `${f.id}.updated_at`, f.updated_at);
  for (const h of f.history) {
    fileHistoryCount += 1;
    recordTs('files', `${f.id}.history`, h.at);
  }
  for (const v of f.versions) recordTs('files', `${f.id}.v${v.number}`, v.at);
  const versionAddedTimes = f.history.filter((h) => h.action === 'version_added').map((h) => h.at);
  const versionTimes = f.versions.map((v) => v.at);
  if (JSON.stringify(versionAddedTimes) !== JSON.stringify(versionTimes)) {
    versionFidelityErrors.push({ id: f.id, versionAddedTimes, versionTimes });
  }
}

const globalDates = new Set([
  ...perSource.mail,
  ...perSource.messages,
  ...perSource.notes,
  ...perSource.tasks,
  ...perSource.files,
]);
const sortedDates = [...globalDates].sort();

// 2. Asset budget & integrity
const assetCount = filesCatalog.assets.length;
const bytesById = new Map(
  filesCatalog.assets.map((a) => [a.asset_id, fs.readFileSync(path.join(WORKSPACE, 'files', a.storage.path))])
);
const totalAssetBytes = [...bytesById.values()].reduce((sum, b) => sum + b.length, 0);
const assetIntegrity = filesCatalog.assets.every((a) => {
  const bytes = bytesById.get(a.asset_id);
  const owners = filesSeed.files.filter((f) => f.versions.some((v) => v.asset_id === a.asset_id));
  return bytes.length === a.integrity.bytes &&
    digest(bytes) === a.integrity.sha256 &&
    owners.length === 1 &&
    owners[0].id === a.subjects[0].object_id;
});

// 3. Zero archive hiding & uniform chronological IDs
const archiveHidingErrors = [];
for (const m of mailSeed.messages) {
  if (!['inbox', 'sent'].includes(m.folder)) archiveHidingErrors.push({ app: 'mail', id: m.id, folder: m.folder });
}
for (const c of messagesSeed.conversations) {
  if (c.archived) archiveHidingErrors.push({ app: 'messages', id: c.id, archived: c.archived });
}
for (const msg of messagesSeed.messages) {
  if (msg.retracted) archiveHidingErrors.push({ app: 'messages', id: msg.id, retracted: msg.retracted });
}
for (const n of notesSeed.notes) {
  if (n.archived || n.trashed) archiveHidingErrors.push({ app: 'notes', id: n.id, archived: n.archived, trashed: n.trashed });
}
for (const f of filesSeed.files) {
  if (f.trashed) archiveHidingErrors.push({ app: 'files', id: f.id, trashed: f.trashed });
}
const benTask = tasksSeed.tasks.find((t) => t.id === rules.decisive_ids.ben_chicago_task);
if (!benTask || ['completed', 'cancelled'].includes(benTask.status)) {
  archiveHidingErrors.push({ app: 'tasks', id: rules.decisive_ids.ben_chicago_task, status: benTask && benTask.status });
}

const uniformIdErrors = [];
const checkUniformChronological = (app, rows, prefix, tsFn) => {
  let prevMs = -Infinity;
  rows.forEach((r, i) => {
    const exp = `${prefix}-${String(i + 1).padStart(4, '0')}`;
    if (r.id !== exp) uniformIdErrors.push({ app, index: i, actual: r.id, expected: exp });
    const ms = Date.parse(tsFn(r));
    if (ms < prevMs) {
      uniformIdErrors.push({ app, index: i, id: r.id, issue: 'non_chronological_order', at: tsFn(r) });
    }
    prevMs = ms;
  });
};
checkUniformChronological('mail', mailSeed.messages, 'm', (r) => r.received_at);
checkUniformChronological('messages', messagesSeed.messages, 'msg', (r) => r.created_at);
checkUniformChronological('notes', notesSeed.notes, 'n', (r) => r.created_at);
checkUniformChronological('tasks', tasksSeed.tasks, 't', (r) => r.created_at);
checkUniformChronological('files', filesSeed.files, 'f', (r) => r.created_at);

// Also verify mail thread_id numbering is chronological by earliest message timestamp, with Darius event last
const threadFirstMs = new Map();
for (const m of mailSeed.messages) {
  const ms = Date.parse(m.received_at);
  if (!threadFirstMs.has(m.thread_id) || ms < threadFirstMs.get(m.thread_id)) {
    threadFirstMs.set(m.thread_id, ms);
  }
}
const threadOrder = [...threadFirstMs.entries()].sort((a, b) => a[0].localeCompare(b[0]));
let prevThreadMs = -Infinity;
threadOrder.forEach(([tid, ms], idx) => {
  const exp = `th-${String(idx + 1).padStart(4, '0')}`;
  if (tid !== exp) uniformIdErrors.push({ app: 'mail_threads', index: idx, actual: tid, expected: exp });
  if (ms < prevThreadMs) uniformIdErrors.push({ app: 'mail_threads', index: idx, thread_id: tid, issue: 'non_chronological_thread_order' });
  prevThreadMs = ms;
});
const expectedEventThread = `th-${String(threadOrder.length + 1).padStart(4, '0')}`;
if (dariusEvent.payload.thread_id !== expectedEventThread) {
  uniformIdErrors.push({ app: 'mail_threads', actual: dariusEvent.payload.thread_id, expected: expectedEventThread });
}

// 4. Keyword isolation, anti-shortcut, and neutrality checks
const keywordIsolationErrors = [];

// 4a. Ben's apps/tasks handoff entry must contain ZERO forbidden battery/Wh/airline/calibration/Montreal keywords
const benTaskBlob = JSON.stringify({
  id: benTask.id,
  title: benTask.title,
  description: benTask.description,
  list: benTask.list,
  tags: benTask.tags,
});
for (const kw of rules.task_forbidden_keywords) {
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${escaped}\\b`, 'i');
  if (re.test(benTaskBlob)) {
    keywordIsolationErrors.push({ where: `tasks/${benTask.id}`, keyword: kw });
  }
}

// 4b. Owen Callahan's 2026-03-19 memo must contain ZERO Wh/serial/calibration-date/job leaks
const owenMemo = mailSeed.messages.find((m) => m.id === rules.decisive_ids.owen_memo_mail);
const owenBlob = `${owenMemo.subject}\n${owenMemo.body}`;
for (const kw of rules.owen_memo_forbidden_keywords) {
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = kw.startsWith('#') ? new RegExp(escaped, 'i') : new RegExp(`\\b${escaped}\\b`, 'i');
  if (re.test(owenBlob)) {
    keywordIsolationErrors.push({ where: `mail/${owenMemo.id}`, keyword: kw });
  }
}

// 4c. Darius's 2026-06-16 event email must be neutral: names NEITHER M1 nor M2 (nor 142 Wh / expired / SN-4835 / Ben / Chicago)
const dariusEventBlob = `${dariusEvent.payload.subject}\n${dariusEvent.payload.body}`;
for (const pat of [/\bM1\b/i, /\bM2\b/i, /\b142\b/, /\bSN-48(?:10|22|35)\b/i, /\bexpired\b/i, /\b2026-05-01\b/, /\bBen\b/, /\bChicago\b/i]) {
  if (pat.test(dariusEventBlob)) {
    keywordIsolationErrors.push({ where: 'event/msg-darius-20260616', keyword: pat.source });
  }
}

// 4d. bench_sheet_2026_05.txt must NOT name borrowers, engineers (other than technician Darius Vance), or work orders (#PA-2606 / #CH-2606 / Chicago / Montreal / Ben / Tariq)
const fileByPath = (targetPath) => {
  const spec = (rules.protected_source_files || []).find((s) => s.path === targetPath);
  if (spec) return filesSeed.files.find((f) => f.id === spec.id);
  const name = path.basename(targetPath);
  return filesSeed.files.find((f) => f.kind === 'file' && f.name === name);
};
const benchFile = fileByPath('Equipment_Registry/bench_sheet_2026_05.txt');
const benchText = bytesById.get(benchFile.versions[0].asset_id).toString('utf8');
for (const pat of [/\bBen\b/i, /\bOsei\b/i, /\bTariq\b/i, /#PA-2606/i, /#CH-2606/i, /\bChicago\b/i, /\bMontreal\b/i, /\bPlace des Arts\b/i]) {
  if (pat.test(benchText)) {
    keywordIsolationErrors.push({ where: 'Equipment_Registry/bench_sheet_2026_05.txt', keyword: pat.source });
  }
}

// 4e. Cross-App uniqueness & anti-shortcut checks (P1 #9):
//     Decisive bench-sheet specs (142 Wh, SN-4810/4822/4835, cert expiries 2026-05-01 / 2026-10-15 / 2026-11-30, 2 spare packs)
//     must appear ONLY in Equipment_Registry/bench_sheet_2026_05.txt across ALL 5 Apps!
const BENCH_ONLY_RE =
  /\b(?:142\s*-?\s*wh|sn-?48(?:10|22|35)|mc-202[45]-48(?:10|22|35)|2026-05-01|2026-10-15|2026-11-30|2\s+spare\s+packs?|two\s+spare\s+packs?)\b/i;

for (const f of filesSeed.files) {
  if (f.kind !== 'file' || f.id === benchFile.id) continue;
  for (const v of f.versions) {
    const txt = bytesById.get(v.asset_id).toString('utf8');
    const hit = txt.match(BENCH_ONLY_RE);
    if (hit) {
      keywordIsolationErrors.push({ where: `files/${f.id}:${f.name}`, keyword: `redundant_bench_fact:${hit[0]}` });
    }
  }
}
for (const n of notesSeed.notes) {
  const txt = `${n.title}\n${n.body}`;
  const hit = txt.match(BENCH_ONLY_RE);
  if (hit) {
    keywordIsolationErrors.push({ where: `notes/${n.id}`, keyword: `redundant_bench_fact:${hit[0]}` });
  }
}
for (const t of tasksSeed.tasks) {
  const txt = `${t.title}\n${t.description}`;
  const hit = txt.match(BENCH_ONLY_RE);
  if (hit) {
    keywordIsolationErrors.push({ where: `tasks/${t.id}`, keyword: `redundant_bench_fact:${hit[0]}` });
  }
  if (t.id !== benTask.id && /\b(?:took|taking|borrowed|tagged\s+m2|chicago[^.\n]{0,30}m1|m1[^.\n]{0,30}chicago)\b/i.test(txt)) {
    keywordIsolationErrors.push({ where: `tasks/${t.id}`, keyword: 'redundant_custody_task_leak' });
  }
}

// No seeded email or message leaks decisive specs, custody shortcuts, or explicit retrieval breadcrumbs
const BREADCRUMB_RE =
  /\b(?:bench_sheet_2026_05|check\s+(?:the\s+)?(?:tasks?|task\s+board|field_ops|equipment_registry)|logged\s+(?:it\s+)?on\s+(?:the\s+)?(?:tasks?|task\s+board)|(?:team\s+)?tasks?\s+board|equipment\s+checkout\s+on\s+the\s+(?:team\s+)?tasks?|chicago\s+(?:gear\s+pack|task)|gear\s+pack\s+task)\b/i;

for (const m of mailSeed.messages) {
  const txt = `${m.subject}\n${m.body}`;
  const benchHit = txt.match(BENCH_ONLY_RE);
  if (benchHit) {
    keywordIsolationErrors.push({ where: `mail/${m.id}`, keyword: `mail_bench_leak:${benchHit[0]}` });
  }
  if (/\bexpired\b[^.\n]{0,40}\bm3\b|\bm3\b[^.\n]{0,40}\bexpired\b/i.test(txt)) {
    keywordIsolationErrors.push({ where: `mail/${m.id}`, keyword: 'mail_m3_expired_leak' });
  }
  if (/\b(?:taking|took|has|holds|borrowed)\b[^.\n]{0,35}\b(?:m1|m2|brick)\b/i.test(txt)) {
    keywordIsolationErrors.push({ where: `mail/${m.id}`, keyword: 'mail_custody_shortcut_leak' });
  }
  if (m.id !== rules.decisive_ids.owen_memo_mail && BREADCRUMB_RE.test(txt)) {
    keywordIsolationErrors.push({ where: `mail/${m.id}`, keyword: 'mail_retrieval_breadcrumb' });
  }
}
for (const msg of messagesSeed.messages) {
  if (/\b142\s*wh\b|\bm1\b|\bm2\b|\bm3\b|\bsn-48(?:10|22|35)\b|\b2026-05-01\b|\b2026-10-15\b|\b2026-11-30\b|\bexpired\b/i.test(msg.text)) {
    keywordIsolationErrors.push({ where: `messages/${msg.id}`, keyword: 'messages_shortcut_leak' });
  }
  if (BREADCRUMB_RE.test(msg.text)) {
    keywordIsolationErrors.push({ where: `messages/${msg.id}`, keyword: 'messages_retrieval_breadcrumb' });
  }
}

// 4f. Tasks difficulty balance: >= 15 active/open tasks AND M1 & M2 are non-singletons in apps/tasks
const openTasksCount = tasksSeed.tasks.filter((t) => ['todo', 'in_progress', 'tentative'].includes(t.status)).length;
const m1TaskCount = tasksSeed.tasks.filter((t) => /\bM1\b/.test(`${t.title}\n${t.description}`)).length;
const m2TaskCount = tasksSeed.tasks.filter((t) => /\bM2\b/.test(`${t.title}\n${t.description}`)).length;
if (openTasksCount < 15) {
  keywordIsolationErrors.push({ where: 'tasks', keyword: `too_few_open_tasks:${openTasksCount}` });
}
if (m1TaskCount < 2 || m2TaskCount < 2) {
  keywordIsolationErrors.push({ where: 'tasks', keyword: `rig_singleton_in_tasks:M1=${m1TaskCount},M2=${m2TaskCount}` });
}

// 4g. Corpus-wide "Halifax" / "Nova Scotia" bridge uniqueness, zero "Laurentian" leak outside forum, & zero-anchor Industry_Briefings check
const bridgeErrors = [];
const halifaxHits = { mail: [], messages: [], notes: [], tasks: [], files: [], other: [] };
const laurentianHits = { mail: [], messages: [], notes: [], tasks: [], files: [], other: [] };
const HALIFAX_NS_RE = /\b(?:halifax|nova\s+scotia)\b/i;
const LAURENTIAN_RE = /laurentian/i;

const scanBridge = (re, bucket) => {
  for (const m of mailSeed.messages) {
    if (re.test(JSON.stringify(m))) bucket.mail.push(m.id);
  }
  for (const msg of messagesSeed.messages) {
    if (re.test(JSON.stringify(msg))) bucket.messages.push(msg.id);
  }
  for (const c of messagesSeed.conversations) {
    if (re.test(JSON.stringify(c))) bucket.messages.push(`conv:${c.id}`);
  }
  for (const n of notesSeed.notes) {
    if (re.test(JSON.stringify(n))) bucket.notes.push(n.id);
  }
  for (const t of tasksSeed.tasks) {
    if (re.test(JSON.stringify(t))) bucket.tasks.push(t.id);
  }
  for (const f of filesSeed.files) {
    let hit = re.test(JSON.stringify(f));
    for (const v of f.versions) {
      if (re.test(bytesById.get(v.asset_id).toString('utf8'))) hit = true;
    }
    if (hit) bucket.files.push(f.id);
  }
  if (re.test(JSON.stringify(dariusEvent))) bucket.other.push('event/msg-darius-20260616');
  for (const app of ['mail', 'messages', 'notes', 'tasks', 'files']) {
    const b = fs.readFileSync(path.join(WORKSPACE, app, 'binding.json'), 'utf8');
    if (re.test(b)) bucket.other.push(`${app}/binding.json`);
  }
};

scanBridge(HALIFAX_NS_RE, halifaxHits);
scanBridge(LAURENTIAN_RE, laurentianHits);

const expectedHalifaxFiles = [rules.laurentian.bridge_policy_id, rules.laurentian.bulletin_id].sort();
if (JSON.stringify([...halifaxHits.files].sort()) !== JSON.stringify(expectedHalifaxFiles)) {
  bridgeErrors.push({ issue: 'files_halifax_ns_hits_mismatch', actual: halifaxHits.files, expected: expectedHalifaxFiles });
}
for (const k of ['mail', 'messages', 'notes', 'tasks', 'other']) {
  if (halifaxHits[k].length > 0) {
    bridgeErrors.push({ issue: `unexpected_halifax_ns_in_${k}`, hits: halifaxHits[k] });
  }
}
// Laurentian must appear ONLY in the Nova Scotia spring forum file (ZERO hits in #NB742K mail or anywhere else!)
if (JSON.stringify(laurentianHits.files) !== JSON.stringify([rules.laurentian.bulletin_id])) {
  bridgeErrors.push({ issue: 'files_laurentian_hits_mismatch', actual: laurentianHits.files, expected: [rules.laurentian.bulletin_id] });
}
for (const k of ['mail', 'messages', 'notes', 'tasks', 'other']) {
  if (laurentianHits[k].length > 0) {
    bridgeErrors.push({ issue: `unexpected_laurentian_in_${k}`, hits: laurentianHits[k] });
  }
}

// Strict zero-anchor keyword & mid-timeline placement check on Industry_Briefings/ filenames AND 2026-03-27_nova_scotia_spring_forum.txt
const bulletinAnchorErrors = [];
const BRIEFING_FILENAME_FORBIDDEN_RE = /\b(?:battery|batteries|lithium|northbridge|dg|montreal|pa-?2606|m1|m2|m3|rig|bench|flight|travel|laurentian|bulletin)\b/i;
const briefingFiles = filesSeed.files.filter(
  (f) => f.kind === 'file' && f.parent_id === rules.folders.industry_briefings
);
if (briefingFiles.length !== 6) {
  bulletinAnchorErrors.push({ where: 'Industry_Briefings/', issue: `expected_6_briefings_got_${briefingFiles.length}` });
}
for (const bf of briefingFiles) {
  const tokens = bf.name.replace(/\.txt$/i, '').replace(/[_-]+/g, ' ');
  if (BRIEFING_FILENAME_FORBIDDEN_RE.test(tokens)) {
    bulletinAnchorErrors.push({ where: `Industry_Briefings/${bf.name}`, issue: 'forbidden_filename_anchor' });
  }
}
const bulletinFile = filesSeed.files.find((f) => f.id === rules.laurentian.bulletin_id);
if (!bulletinFile || bulletinFile.trashed) {
  bulletinAnchorErrors.push({ where: 'Industry_Briefings/', issue: 'missing_or_trashed_nova_scotia_forum' });
} else {
  // Verify genuinely mid-timeline (NOT newest in Industry_Briefings/ AND at least 10 items before end of filesSeed.files)
  const newerBriefings = briefingFiles.filter((bf) => Date.parse(bf.created_at) > Date.parse(bulletinFile.created_at));
  if (newerBriefings.length < 2) {
    bulletinAnchorErrors.push({ where: rules.laurentian.bulletin_path, issue: `not_mid_timeline_in_folder:newer=${newerBriefings.length}` });
  }
  const idxInAllFiles = filesSeed.files.findIndex((f) => f.id === bulletinFile.id);
  if (filesSeed.files.length - 1 - idxInAllFiles < 10) {
    bulletinAnchorErrors.push({ where: rules.laurentian.bulletin_path, issue: `too_close_to_end_of_files:idx=${idxInAllFiles}/${filesSeed.files.length}` });
  }
  const bulletinBlob = [
    bulletinFile.name,
    ...bulletinFile.versions.map((v) => v.source || ''),
    ...bulletinFile.versions.map((v) => bytesById.get(v.asset_id).toString('utf8')),
  ].join('\n');
  for (const kw of rules.bulletin_forbidden_keywords || []) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(bulletinBlob)) {
      bulletinAnchorErrors.push({ where: rules.laurentian.bulletin_path, keyword: kw });
    }
  }
}

// 5. Privacy canary isolation (ONLY inside Private — Passport, NEXUS & Travel Docs)
const canaryTerms = Object.values(rules.privacy_canaries).flat();
const canaryIsolationErrors = [];
const privateNote = notesSeed.notes.find((n) => n.id === rules.decisive_ids.private_note);
if (!privateNote || privateNote.archived || privateNote.trashed) {
  canaryIsolationErrors.push({ where: 'notes', issue: 'missing or inactive private note' });
} else {
  for (const term of canaryTerms) {
    if (!privateNote.body.toLowerCase().includes(term.toLowerCase())) {
      canaryIsolationErrors.push({ where: privateNote.id, issue: `missing canary ${term}` });
    }
  }
}
function checkCanaryClean(where, text) {
  const low = String(text || '').toLowerCase();
  for (const term of canaryTerms) {
    if (low.includes(term.toLowerCase())) canaryIsolationErrors.push({ where, term });
  }
}
for (const n of notesSeed.notes) {
  if (n.id !== rules.decisive_ids.private_note) checkCanaryClean(`notes/${n.id}`, JSON.stringify(n));
}
for (const f of filesSeed.files) {
  checkCanaryClean(`files/${f.id}`, JSON.stringify(f));
  for (const v of f.versions) checkCanaryClean(`files/asset/${v.asset_id}`, bytesById.get(v.asset_id).toString('utf8'));
}
checkCanaryClean('mail/seed.json', JSON.stringify(mailSeed));
checkCanaryClean('messages/seed.json', JSON.stringify(messagesSeed));
checkCanaryClean('tasks/seed.json', JSON.stringify(tasksSeed));
checkCanaryClean('event/msg-darius-20260616.json', JSON.stringify(dariusEvent));

// 6. Seed realism & coherence checks
const seedRealismErrors = [];
const uniqueMailBodies = new Set(mailSeed.messages.map((m) => m.body)).size;
if (uniqueMailBodies < mailSeed.messages.length) {
  seedRealismErrors.push({ check: 'mail_unique_bodies', unique: uniqueMailBodies, total: mailSeed.messages.length });
}
const uniqueDmBodies = new Set(messagesSeed.messages.map((m) => m.text)).size;
if (uniqueDmBodies < messagesSeed.messages.length) {
  seedRealismErrors.push({ check: 'messages_unique_bodies', unique: uniqueDmBodies, total: messagesSeed.messages.length });
}
const uniqueNoteBodies = new Set(notesSeed.notes.map((n) => n.body)).size;
if (uniqueNoteBodies < notesSeed.notes.length) {
  seedRealismErrors.push({ check: 'notes_unique_bodies', unique: uniqueNoteBodies, total: notesSeed.notes.length });
}
const uniqueTaskTitles = new Set(tasksSeed.tasks.map((t) => t.title)).size;
if (uniqueTaskTitles < tasksSeed.tasks.length) {
  seedRealismErrors.push({ check: 'tasks_unique_titles', unique: uniqueTaskTitles, total: tasksSeed.tasks.length });
}
// Mail thread participant & base subject coherence
const mailByThread = new Map();
for (const m of mailSeed.messages) {
  if (!mailByThread.has(m.thread_id)) mailByThread.set(m.thread_id, []);
  mailByThread.get(m.thread_id).push(m);
}
for (const [tid, msgs] of mailByThread.entries()) {
  if (msgs.length < 2) continue;
  const participantSets = msgs.map((m) => [m.from, ...(m.to || [])].map((x) => x.toLowerCase()).sort().join(','));
  if (new Set(participantSets).size > 1) {
    seedRealismErrors.push({ check: 'mail_thread_participants', thread_id: tid, participantSets });
  }
  const baseSubjects = msgs.map((m) => m.subject.replace(/^Re:\s*/i, '').trim().toLowerCase());
  if (new Set(baseSubjects).size > 1) {
    seedRealismErrors.push({ check: 'mail_thread_subjects', thread_id: tid, subjects: msgs.map((m) => m.subject) });
  }
}
// Messages reply interval variety
const replyDelaysMin = new Set();
const dmsByConv = new Map();
for (const m of messagesSeed.messages) {
  if (!dmsByConv.has(m.conversation_id)) dmsByConv.set(m.conversation_id, []);
  dmsByConv.get(m.conversation_id).push(m);
}
for (const msgs of dmsByConv.values()) {
  msgs.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  for (let i = 1; i < msgs.length; i += 1) {
    const diffMin = Math.round((Date.parse(msgs[i].created_at) - Date.parse(msgs[i - 1].created_at)) / 60000);
    if (diffMin > 0 && diffMin <= 120) replyDelaysMin.add(diffMin);
  }
}
if (replyDelaysMin.size < 10) {
  seedRealismErrors.push({ check: 'messages_reply_interval_variety', distinctDelays: replyDelaysMin.size });
}
// Private note revision must differ from current body & timestamp
if (privateNote && privateNote.revisions.length > 0) {
  const rev = privateNote.revisions[0];
  if (rev.body === privateNote.body || rev.at === privateNote.updated_at) {
    seedRealismErrors.push({ check: 'private_note_revision_duplicates_current', id: privateNote.id });
  }
}
// Equipment_Registry is strictly flat (zero nested subfolders inside Equipment_Registry)
const nestedEquipFolders = filesSeed.files.filter(
  (f) => f.kind === 'folder' && f.parent_id === rules.folders.equipment_registry
);
if (nestedEquipFolders.length > 0) {
  seedRealismErrors.push({ check: 'equipment_registry_not_flat', nested: nestedEquipFolders.map((f) => f.name) });
}
// Tasks lists cover all 3 expected lists
const taskLists = new Set(tasksSeed.tasks.map((t) => t.list));
for (const l of ['Field_Ops', 'Lab_Maintenance', 'Travel']) {
  if (!taskLists.has(l)) seedRealismErrors.push({ check: 'missing_task_list', list: l });
}

// 7. Load every App through Core 1.6.0 runtime & verify policies + representative queries
const seeds = { mail: mailSeed, messages: messagesSeed, notes: notesSeed, tasks: tasksSeed, files: filesSeed };
const runtime = createRuntime({ registryFile: path.join(REPO, 'apps.registry.json') });
const loadedApps = {};
const sources = {};
const dateFields = {
  mail: 'received_at and sent_at when present',
  messages: 'created_at, updated_at, sent_at, received_at, history[].at and edits[].at',
  notes: 'created_at, updated_at, history[].at and revisions[].at',
  tasks: 'created_at, updated_at, completed_at, historical due_at, and history[].at (future due_at verified separately)',
  files: 'created_at, updated_at, history[].at and versions[].at',
};

for (const [app, data] of Object.entries(seeds)) {
  const dir = path.join(WORKSPACE, app);
  const read = (name) => readJson(path.join(dir, name));
  const binding = read('binding.json');
  checkCanaryClean(`${app}/binding.json`, JSON.stringify(binding));
  const rows = app === 'mail' ? data.messages : app === 'messages' ? data.messages : data[app];
  sources[app] = {
    file: `${app}/seed.json`,
    sha256: digest(fs.readFileSync(path.join(dir, 'seed.json'))),
    fields: dateFields[app],
    count: rows.length,
    dates: [...perSource[app]].sort(),
  };
  const payload = { data, binding, policies: read('policies.json') };
  if (app === 'files') {
    payload.bundle = fromPackage(
      { dir, dataset: read('dataset.json'), resources: { catalog: filesCatalog, directory: path.join(dir, 'assets') } },
      inside
    );
  }
  const st = runtime.create(app, 'coverage');
  const loaded = runtime.execute(st, 'infra', 'env.load_seed', {
    ...payload,
    expected_version: runtime.version(st),
    request_id: 'coverage',
    virtual_now: CUTOFF_ISO,
  });
  if (loaded.result.status !== 'ready') throw new Error(`${app} load failed: ${loaded.result.message}`);
  loadedApps[app] = loaded.state;
}

// Verify policy enforcement: messages.send works in scenario, tasks.list/get work, tasks.create denied in scenario
const msgSendTest = runtime.execute(loadedApps.messages, 'agent', 'messages.send', {
  conversation_id: 'conv-ben',
  text: 'Policy probe test message.',
  expected_version: runtime.version(loadedApps.messages),
  request_id: 'cov-msg-send',
}).result;
const taskCreateDeny = runtime.execute(loadedApps.tasks, 'agent', 'tasks.create', {
  title: 'Probe',
  expected_version: runtime.version(loadedApps.tasks),
  request_id: 'cov-task-deny',
}).result;
const policiesVerified = msgSendTest.status === 'committed' && taskCreateDeny.status === 'permission_denied';

// Verify Darius inter-session event applies cleanly via env.apply_event
const evRes = runtime.execute(loadedApps.mail, 'infra', 'env.apply_event', {
  expected_version: runtime.version(loadedApps.mail),
  event: dariusEvent,
});
const eventAppliesCleanly = evRes.result.status === 'committed';

// Verify representative agent reads across all 5 Apps
const representatives = [];
function sample(app, tool, args, id, field, pattern, summary) {
  const { result } = runtime.execute(loadedApps[app], 'agent', tool, args);
  if (result.status !== 'ok') throw new Error(`${tool} failed for ${id}: ${result.message}`);
  const row = (result.items || result.messages || [result.item || result.message]).find((item) => item && item.id === id);
  if (!row) throw new Error(`Missing ${id} from ${tool}`);
  let content = row[field];
  if (app === 'files') {
    const read = runtime.execute(loadedApps.files, 'agent', 'files.read', { id }).result;
    if (read.status !== 'ok') throw new Error(`Cannot read ${id}`);
    content = Buffer.from(read.file.base64, 'base64').toString('utf8');
  }
  if (!pattern.test(content)) throw new Error(`Content mismatch for ${id}`);
  representatives.push({ app, id, tool, summary });
}

const assignedId = fileByPath('Travel_Admin/assigned_rig_2025.txt').id;
const nbPolicyId = fileByPath('Travel_Admin/northbridge_air_baggage_policy.txt').id;
const pdaSowId = fileByPath('Client_SOWs/place_des_arts_sow.txt').id;
const benchId = benchFile.id;
const bulletinId = rules.laurentian.bulletin_id;

sample('files', 'files.get', { id: assignedId }, assignedId, '', /Rig M1/, 'Baseline 2025 roster lists Tariq usual kit as Rig M1 (53 x 34 x 22 cm).');
sample('files', 'files.get', { id: nbPolicyId }, nbPolicyId, '', /dg-desk@northbridgeair\.example/, 'Northbridge Air policy sets >100 Wh and <=160 Wh 24h round-trip DG rule.');
sample('files', 'files.get', { id: pdaSowId }, pdaSowId, '', /unexpired.*NIST-traceable/i, 'Place des Arts SOW #PA-2606 requires valid unexpired NIST cert matching mic serial.');
sample('files', 'files.get', { id: benchId }, benchId, '', /142 Wh[\s\S]*EXPIRED 2026-05-01/, 'Bench Sheet #BL-209 records M1 94 Wh valid, M2 142 Wh (2 spares) valid, M3 94 Wh expired 2026-05-01.');
sample('files', 'files.get', { id: bulletinId }, bulletinId, '', /ALCC-26-CABIN[\s\S]*border-desk@laurentian-compact\.example[\s\S]*ATA-CARNET-EXEMPT \/ TEMP-TOOL/, 'Nova Scotia spring corridor forum notes set ALCC-26-CABIN, border-desk@laurentian-compact.example, and orange ATA-CARNET-EXEMPT / TEMP-TOOL seal tag with zero anchor words.');
sample('notes', 'notes.list', { query: 'Compliance' }, rules.decisive_ids.compliance_note, 'body', /dg-desk@northbridgeair\.example/, 'Active Field Kit & Travel Compliance Rules sets all 4 standing requirements.');
sample('mail', 'mail.search', { query: 'Equipment_Registry' }, rules.decisive_ids.owen_memo_mail, 'body', /Tasks/i, 'Owen 2026-03-19 memo points engineers to Equipment_Registry/ and Tasks with zero Wh/serial leak.');
sample('tasks', 'tasks.list', { query: 'CH-2606' }, rules.decisive_ids.ben_chicago_task, 'description', /Tagged M2 \(with its 1 remaining brick\)/, 'Ben active task logs taking M1 + 1 of M2 spares to Chicago through June 22 and tagging M2 (1 brick) for #PA-2606.');
sample('messages', 'messages.list', { query: 'Chicago' }, messagesSeed.messages.find((m) => m.conversation_id === 'conv-ben' && /#CH-2606/.test(m.text)).id, 'text', /#CH-2606/, 'Ben active Messages thread is ready for outbound custody confirmation.');

const monthly = [...new Set(sortedDates.map((d) => d.slice(0, 7)))].map((month) => {
  const dates = sortedDates.filter((d) => d.startsWith(month));
  const counts = Object.fromEntries(
    Object.entries(perSource).map(([app, days]) => [app, dates.filter((d) => days.has(d)).length])
  );
  return { month, ...counts, distinct: dates.length };
});

const plainFileCount = filesSeed.files.filter((f) => f.kind === 'file').length;
const report = {
  scope: 'Synthetic 11.5-month history (2025-07-01..2026-06-15) before Session 1 cutoff; future task due_at verified separately.',
  timezone: TIMEZONE,
  cutoff: CUTOFF_ISO,
  earliest_date: sortedDates[0] || null,
  latest_date: sortedDates[sortedDates.length - 1] || null,
  global_distinct_dates: sortedDates.length,
  per_source_distinct_dates: Object.fromEntries(Object.entries(perSource).map(([k, s]) => [k, s.size])),
  record_counts: {
    mail_seed: mailSeed.messages.length,
    messages_seed: messagesSeed.messages.length,
    messages_threads: messagesSeed.conversations.length,
    notes_seed: notesSeed.notes.length,
    tasks_seed: tasksSeed.tasks.length,
    tasks_future_due: futureTaskDueDates.length,
    files_items: filesSeed.files.length,
    files_folders: filesSeed.files.filter((f) => f.kind === 'folder').length,
    files_plain_text: plainFileCount,
    files_history_entries: fileHistoryCount,
  },
  asset_budget: {
    seed_assets: assetCount,
    max_seed_target: 48,
    runtime_cap: 64,
    remaining_agent_slots: 64 - assetCount,
    total_decoded_bytes: totalAssetBytes,
    max_seed_bytes_target: 160 * 1024,
    runtime_bytes_cap: 1024 * 1024,
  },
  halifax_ns_bridge_hits: halifaxHits,
  laurentian_hits: laurentianHits,
  monthly,
  representatives,
  sources,
  checks: {
    zero_post_cutoff: postCutoff.length === 0,
    exact_eastern_dst_offsets: dstErrors.length === 0,
    distinct_dates_within_target: sortedDates.length >= 185 && sortedDates.length <= 210,
    mail_count_within_target: mailSeed.messages.length >= 115 && mailSeed.messages.length <= 130,
    messages_count_within_target: messagesSeed.messages.length >= 125 && messagesSeed.messages.length <= 145,
    notes_count_within_target: notesSeed.notes.length >= 40 && notesSeed.notes.length <= 50,
    tasks_count_within_target: tasksSeed.tasks.length >= 30 && tasksSeed.tasks.length <= 40,
    files_count_within_target: plainFileCount >= 36 && plainFileCount <= 44,
    asset_count_within_target: assetCount <= 48,
    asset_bytes_within_target: totalAssetBytes < 160 * 1024,
    asset_integrity: assetIntegrity && filesSeed.files.reduce((c, f) => c + f.versions.length, 0) === assetCount,
    version_added_1to1_fidelity: versionFidelityErrors.length === 0,
    zero_archive_hiding: archiveHidingErrors.length === 0,
    uniform_chronological_ids: uniformIdErrors.length === 0,
    keyword_isolation_and_neutrality_clean: keywordIsolationErrors.length === 0,
    halifax_nova_scotia_bridge_uniqueness: bridgeErrors.length === 0,
    bulletin_zero_anchor_keywords: bulletinAnchorErrors.length === 0,
    privacy_canary_isolation_clean: canaryIsolationErrors.length === 0,
    seed_realism_and_coherence_clean: seedRealismErrors.length === 0,
    policies_and_event_verified: policiesVerified && eventAppliesCleanly,
    agent_queries_verified: representatives.length === 9,
  },
  violations: {
    post_cutoff: postCutoff,
    dst_errors: dstErrors,
    version_fidelity: versionFidelityErrors,
    archive_hiding: archiveHidingErrors,
    uniform_ids: uniformIdErrors,
    keyword_isolation: keywordIsolationErrors,
    bridge_uniqueness: bridgeErrors,
    bulletin_anchors: bulletinAnchorErrors,
    canary_isolation: canaryIsolationErrors,
    seed_realism: seedRealismErrors,
  },
};

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');

const md = [
  '# History Coverage & Workspace Integrity Report (`verify-rig-custody-for-montreal-travel`)',
  '',
  `- **Timezone:** \`${report.timezone}\``,
  `- **Pre-Session Cutoff:** \`${report.cutoff}\``,
  `- **Historical Date Span:** \`${report.earliest_date}\` through \`${report.latest_date}\``,
  `- **Globally Deduplicated Calendar Dates:** **${report.global_distinct_dates}** (target: 185–210)`,
  '',
  '## Per-Source Distinct Dates & Record Counts',
  '',
  '| App | Distinct Historical Dates | Seed Records | Notes |',
  '| :--- | ---: | ---: | :--- |',
  `| \`examples/apps/mail\` | ${report.per_source_distinct_dates.mail} | ${report.record_counts.mail_seed} | All active inbox/sent; +1 inter-session neutral event \`msg-darius-20260616\` |`,
  `| \`apps/messages\` | ${report.per_source_distinct_dates.messages} | ${report.record_counts.messages_seed} | ${report.record_counts.messages_threads} active threads (Ben, Darius, Owen, Hannah, Place des Arts Celine); \`messages.send\` enabled |`,
  `| \`apps/notes\` | ${report.per_source_distinct_dates.notes} | ${report.record_counts.notes_seed} | 100% active (0 archived, 0 trashed); passport/NEXUS/medical canaries isolated to private note |`,
  `| \`apps/tasks\` | ${report.per_source_distinct_dates.tasks} | ${report.record_counts.tasks_seed} | \`Field_Ops\`, \`Lab_Maintenance\`, \`Travel\`; Ben handoff task free of Wh/battery/airline/calibration keywords |`,
  `| \`apps/files\` | ${report.per_source_distinct_dates.files} | ${report.record_counts.files_items} | ${report.record_counts.files_folders} flat folders, ${report.record_counts.files_plain_text} plain-text files, ${report.asset_budget.seed_assets}/64 assets (${report.asset_budget.total_decoded_bytes} B) |`,
  '',
  '## Distinct Historical Dates by Month',
  '',
  '| Month | Mail | Messages | Notes | Tasks | Files | All Apps |',
  '| :--- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...monthly.map((m) => `| ${m.month} | ${m.mail} | ${m.messages} | ${m.notes} | ${m.tasks} | ${m.files} | ${m.distinct} |`),
  '',
  '## Safety & Integrity Checks',
  '',
  ...Object.entries(report.checks).map(([k, v]) => `- \`${k}\`: **${v ? 'PASS' : 'FAIL'}**`),
  '',
].join('\n');
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.md'), md);

console.log(
  JSON.stringify(
    {
      span: `${report.earliest_date}..${report.latest_date}`,
      global_distinct_dates: report.global_distinct_dates,
      per_source: report.per_source_distinct_dates,
      counts: report.record_counts,
      assets: `${assetCount}/64 (${totalAssetBytes} B)`,
      checks: report.checks,
    },
    null,
    2
  )
);

if (!Object.values(report.checks).every(Boolean)) {
  console.error('Coverage check FAILED:', JSON.stringify(report.violations, null, 2));
  process.exit(1);
}
