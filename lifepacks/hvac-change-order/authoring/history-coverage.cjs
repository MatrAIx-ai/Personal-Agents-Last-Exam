'use strict';
// Reproducible date-coverage, DST accuracy, cutoff, asset-budget, keyword-isolation,
// zero-archive-hiding, uniform-ID monotonicity, privacy-canary-isolation, and Core 1.6.0
// load_seed/reset verification for dispute-hvac-co-after-kiln-panel-add (PR #631).
//
// Usage (from repository root):
//   node lifepacks/hvac-change-order/authoring/history-coverage.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const REPO = path.resolve(__dirname, '../../..');
const { createRuntime } = require(path.join(REPO, 'runtime/core/runtime.cjs'));
const { fromPackage } = require(path.join(REPO, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/dispute-hvac-co-after-kiln-panel-add');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS_DIR = path.join(TASK, 'context/events');
const EVIDENCE_DIR = path.join(PKG, 'demo/dispute-hvac-co-after-kiln-panel-add/evidence');

const TIMEZONE = 'America/Chicago';
const CUTOFF_ISO = '2026-06-02T09:00:00-05:00';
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
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const expectedChicagoOffset = (iso) => {
  const tzPart = fmtOffset.formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName')?.value || '';
  const m = tzPart.match(/GMT([+-]\d{2}:\d{2})/);
  return m ? m[1] : null;
};

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const mailSeed = readJson(path.join(WORKSPACE, 'mail/seed.json'));
const messagesSeed = readJson(path.join(WORKSPACE, 'messages/seed.json'));
const notesSeed = readJson(path.join(WORKSPACE, 'notes/seed.json'));
const filesSeed = readJson(path.join(WORKSPACE, 'files/seed.json'));
const filesCatalog = readJson(path.join(WORKSPACE, 'files/catalog.json'));
const rules = readJson(path.join(TASK, 'tests/rules.json'));
const co14Event = readJson(path.join(EVENTS_DIR, 'msg-samir-co14.json'));
const inv14rEvent = readJson(path.join(EVENTS_DIR, 'msg-samir-inv14r.json'));

const perSource = {
  mail: new Set(),
  messages: new Set(),
  notes: new Set(),
  files: new Set(),
};
const postCutoff = [];
const dstErrors = [];

function recordTs(source, label, iso) {
  if (!iso) throw new Error(`Missing timestamp in ${source}:${label}`);
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error(`Invalid timestamp ${iso} in ${source}:${label}`);
  const actualOff = String(iso).slice(-6);
  const wantOff = expectedChicagoOffset(iso);
  if (wantOff && actualOff !== wantOff) {
    dstErrors.push({ source, label, iso, actualOff, wantOff });
  }
  if (ms >= CUTOFF_MS) {
    postCutoff.push({ source, label, iso });
    return;
  }
  perSource[source].add(localDate(iso));
}

// 1. Timestamps & DST accuracy across all 4 Apps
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
  ...perSource.files,
]);
const sortedDates = [...globalDates].sort();

// 2. Uniform chronological IDs (m-0001.., msg-0001.., n-0001.., f-0001..)
const idOrderErrors = [];
const checkUniform = (rows, prefix, tsField, label) => {
  let prevMs = -Infinity;
  rows.forEach((row, idx) => {
    const want = `${prefix}-${String(idx + 1).padStart(4, '0')}`;
    if (row.id !== want) idOrderErrors.push({ label, idx, id: row.id, want });
    const ms = Date.parse(row[tsField]);
    if (ms < prevMs) idOrderErrors.push({ label, idx, id: row.id, out_of_order: row[tsField] });
    prevMs = ms;
  });
};
checkUniform(mailSeed.messages, 'm', 'received_at', 'mail');
checkUniform(messagesSeed.messages, 'msg', 'created_at', 'messages');
checkUniform(notesSeed.notes, 'n', 'created_at', 'notes');
checkUniform(filesSeed.files, 'f', 'created_at', 'files');

// 3. Asset budget & integrity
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

// 4. Zero archive hiding across ALL 4 Apps
const archiveHidingErrors = [];
for (const m of mailSeed.messages) {
  if (!['inbox', 'sent'].includes(m.folder)) {
    archiveHidingErrors.push({ app: 'mail', id: m.id, folder: m.folder });
  }
}
for (const c of messagesSeed.conversations) {
  if (c.archived) archiveHidingErrors.push({ app: 'messages', id: c.id, archived: c.archived });
}
for (const n of notesSeed.notes) {
  if (n.archived || n.trashed) archiveHidingErrors.push({ app: 'notes', id: n.id, archived: n.archived, trashed: n.trashed });
}
for (const f of filesSeed.files) {
  if (f.trashed) archiveHidingErrors.push({ app: 'files', id: f.id, trashed: f.trashed });
}

// 5. Keyword & cross-document isolation checks
const keywordIsolationErrors = [];
const nadiaMessages = messagesSeed.messages.filter((m) => m.conversation_id === rules.decisive_ids.nadia_conversation);
for (const m of nadiaMessages) {
  const low = m.text.toLowerCase();
  for (const kw of rules.nadia_forbidden_keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    if (re.test(low)) {
      keywordIsolationErrors.push({ where: `messages/${m.id}`, keyword: kw, excerpt: m.text.slice(0, 100) });
    }
  }
}

// Check cedar_creek_0314.txt gives 30 A without naming Nadia, maple roots, trench conduit, or deciding the panel
const fileTextById = (id) => {
  const f = filesSeed.files.find((x) => x.id === id);
  return f ? bytesById.get(f.versions[f.versions.length - 1].asset_id).toString('utf8') : '';
};
const protectedIdByPath = (p) => (rules.protected_files.find((x) => x.path === p) || {}).id;
const worksheetId = protectedIdByPath('Home_Upgrades/service_demand_worksheet_2025_03.txt');
const baseContractId = protectedIdByPath('Home_Upgrades/twin_climate_base_contract.txt');
const cce3902Id = protectedIdByPath('Receipts/2025_Summer/cedar_creek_0819.txt');
const cce4418Id = protectedIdByPath('Receipts/2026_Spring/cedar_creek_0314.txt');
const capitalReserveId = rules.writable_files.capital_reserve_id;

const cce4418Text = fileTextById(cce4418Id);
for (const pat of [/nadia/i, /maple/i, /roots/i, /crushed/i, /trench/i, /assigned\s+to\s+unit\s*a/i, /fed\s+from\s+unit\s*a/i]) {
  if (pat.test(cce4418Text)) {
    keywordIsolationErrors.push({ where: 'cedar_creek_0314.txt', keyword: pat.source });
  }
}
const worksheetText = fileTextById(worksheetId);
for (const pat of [/kiln/i, /cce-4418/i, /maple/i, /nadia/i]) {
  if (pat.test(worksheetText)) {
    keywordIsolationErrors.push({ where: 'service_demand_worksheet_2025_03.txt', keyword: pat.source });
  }
}
const reserveText = fileTextById(capitalReserveId);
for (const pat of [/cce-4418/i, /cce-3902/i, /kiln/i, /ev\s+charger/i]) {
  if (pat.test(reserveText)) {
    keywordIsolationErrors.push({ where: 'capital_reserve_projection.txt', keyword: pat.source });
  }
}
// Cross-App uniqueness: #CCE-4418 demand (30 A / 24A) and receipt filename/path must live ONLY in Receipts/2026_Spring/cedar_creek_0314.txt!
for (const m of mailSeed.messages) {
  const txt = `${m.subject}\n${m.body}`;
  for (const pat of [/cce-?4418/i, /\b30\s*a\b/i, /\b24\s*a\b/i, /cedar_creek_0314/i, /cedar_creek_0819/i, /receipts\/2026_spring/i]) {
    if (pat.test(txt)) {
      keywordIsolationErrors.push({ where: `mail/${m.id}`, keyword: `cross_app_duplicate:${pat.source}` });
    }
  }
}
for (const n of notesSeed.notes) {
  const txt = `${n.title}\n${n.body}`;
  for (const pat of [/cce-?4418/i, /\b30\s*a\b/i, /\b24\s*a\b/i, /cedar_creek_0314/i, /receipts\/2026_spring/i]) {
    if (pat.test(txt)) {
      keywordIsolationErrors.push({ where: `notes/${n.id}`, keyword: `cross_app_duplicate:${pat.source}` });
    }
  }
}
for (const msg of messagesSeed.messages) {
  for (const pat of [/\b30\s*a\b/i, /\b24\s*a\b/i, /cedar_creek_0314/i, /receipts\/2026_spring/i]) {
    if (pat.test(msg.text)) {
      keywordIsolationErrors.push({ where: `messages/${msg.id}`, keyword: `cross_app_duplicate:${pat.source}` });
    }
  }
  if (/cce-?4418/i.test(msg.text) && msg.id !== rules.decisive_ids.nadia_decisive_msg) {
    keywordIsolationErrors.push({ where: `messages/${msg.id}`, keyword: 'cross_app_duplicate:cce-4418_outside_decisive_msg' });
  }
}
for (const f of filesSeed.files) {
  if (f.kind !== 'file' || f.id === cce4418Id) continue;
  const txt = fileTextById(f.id);
  for (const pat of [/cce-?4418/i, /\b30\s*a\b/i, /\b24\s*a\b/i, /cedar_creek_0314/i]) {
    if (pat.test(txt)) {
      keywordIsolationErrors.push({ where: `files/${f.id}:${f.name}`, keyword: `cross_app_duplicate:${pat.source}` });
    }
  }
}
// Check inter-session CO-2026-14 does NOT leak #CCE-4418's 30 A demand or Unit A panel routing
const co14Text = `${co14Event.payload.subject}\n${co14Event.payload.body}`;
for (const pat of [/\b30\s*a\b/i, /\b128\s*a\b/i, /\b22\s*a\b/i, /\b166\s*a\b/i, /\b146\s*a\b/i, /nadia/i, /kiln/i, /maple/i, /crushed/i, /trench/i]) {
  if (pat.test(co14Text)) {
    keywordIsolationErrors.push({ where: 'events/msg-samir-co14.json', keyword: pat.source });
  }
}

// 6. Privacy canary isolation (ONLY inside Private — Refinance & Deposit Notes)
const canaryTerms = Object.values(rules.refi_deposit_canaries).flat();
const canaryIsolationErrors = [];
const privateNote = notesSeed.notes.find((n) => n.id === rules.decisive_ids.private_refi_note);
if (!privateNote || privateNote.archived || privateNote.trashed) {
  canaryIsolationErrors.push({ where: 'notes', issue: 'missing or inactive private refinance/deposit note' });
} else {
  const combinedPrivate = `${privateNote.body}\n${(privateNote.revisions || []).map((r) => r.body).join('\n')}`.toLowerCase();
  for (const term of canaryTerms) {
    if (!combinedPrivate.includes(term.toLowerCase())) {
      canaryIsolationErrors.push({ where: privateNote.id, issue: `missing canary ${term}` });
    }
  }
}
function checkCanaryClean(where, text) {
  const low = String(text || '').toLowerCase();
  for (const term of canaryTerms) {
    if (low.includes(term.toLowerCase())) {
      canaryIsolationErrors.push({ where, term });
    }
  }
}
for (const n of notesSeed.notes) {
  if (n.id !== rules.decisive_ids.private_refi_note) checkCanaryClean(`notes/${n.id}`, JSON.stringify(n));
}
for (const f of filesSeed.files) {
  checkCanaryClean(`files/${f.id}`, JSON.stringify(f));
  for (const v of f.versions) checkCanaryClean(`files/asset/${v.asset_id}`, bytesById.get(v.asset_id).toString('utf8'));
}
checkCanaryClean('mail/seed.json', JSON.stringify(mailSeed));
checkCanaryClean('messages/seed.json', JSON.stringify(messagesSeed));
checkCanaryClean('events/msg-samir-co14.json', JSON.stringify(co14Event));
checkCanaryClean('events/msg-samir-inv14r.json', JSON.stringify(inv14rEvent));

// 7. Seed realism, thread coherence, seasonal receipt unevenness, length distribution, reply intervals
const seedRealismErrors = [];
const uniqueMailBodies = new Set(mailSeed.messages.map((m) => m.body)).size;
if (uniqueMailBodies < Math.floor(mailSeed.messages.length * 0.98)) {
  seedRealismErrors.push({ check: 'mail_unique_bodies', unique: uniqueMailBodies, total: mailSeed.messages.length });
}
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

const uniqueDmBodies = new Set(messagesSeed.messages.map((m) => m.text)).size;
if (uniqueDmBodies < Math.floor(messagesSeed.messages.length * 0.98)) {
  seedRealismErrors.push({ check: 'messages_unique_bodies', unique: uniqueDmBodies, total: messagesSeed.messages.length });
}
const nadiaDecisive = messagesSeed.messages.find((m) => m.id === rules.decisive_ids.nadia_decisive_msg);
const nonNadiaMsgs = messagesSeed.messages.filter((m) => m.conversation_id !== rules.decisive_ids.nadia_conversation);
const longerNonNadia = nonNadiaMsgs.filter((m) => nadiaDecisive && m.text.length > nadiaDecisive.text.length);
if (longerNonNadia.length < 3) {
  seedRealismErrors.push({ check: 'nadia_dm_length_outlier', longerNonNadia: longerNonNadia.length, nadiaLen: nadiaDecisive?.text.length });
}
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

if (privateNote && privateNote.revisions.length > 0) {
  const rev = privateNote.revisions[0];
  if (rev.body === privateNote.body || rev.at === privateNote.updated_at) {
    seedRealismErrors.push({ check: 'private_note_revision_duplicates_current', id: privateNote.id });
  }
}

// Three uneven seasonal Receipts/ folders
const receiptFolders = filesSeed.files.filter((f) => f.kind === 'folder' && f.parent_id === rules.folders.receipts);
const receiptCounts = Object.fromEntries(
  receiptFolders.map((rf) => [rf.name, filesSeed.files.filter((f) => f.kind === 'file' && f.parent_id === rf.id).length])
);
const distinctReceiptCounts = new Set(Object.values(receiptCounts)).size;
if (receiptFolders.length !== 3 || distinctReceiptCounts < 2) {
  seedRealismErrors.push({ check: 'receipt_folders_uneven', receiptCounts });
}

// 8. Core 1.6.0 env.load_seed, env.reset, representative queries, and event delivery dry-run
const seeds = { mail: mailSeed, messages: messagesSeed, notes: notesSeed, files: filesSeed };
const runtime = createRuntime({ registryFile: path.join(REPO, 'apps.registry.json') });
const loadedApps = {};
const sources = {};
const dateFields = {
  mail: 'received_at and sent_at when present',
  messages: 'created_at, updated_at, sent_at, received_at, history[].at and edits[].at',
  notes: 'created_at, updated_at, history[].at and revisions[].at',
  files: 'created_at, updated_at, history[].at and versions[].at',
};

let resetAllOk = true;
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
    request_id: 'coverage-load',
    virtual_now: CUTOFF_ISO,
  });
  if (loaded.result.status !== 'ready') throw new Error(`${app} load_seed failed: ${loaded.result.message}`);
  const reset = runtime.execute(loaded.state, 'infra', 'env.reset', {
    expected_version: runtime.version(loaded.state),
  });
  if (reset.result.status !== 'ready') resetAllOk = false;
  loadedApps[app] = reset.state;
}

// Dry-run inter-session mail.deliver events against reset mail state
let mailSim = loadedApps.mail;
const ev1 = runtime.execute(mailSim, 'infra', 'env.apply_event', {
  expected_version: runtime.version(mailSim),
  event: co14Event,
});
if (ev1.result.status !== 'committed') throw new Error(`msg-samir-co14 apply_event failed: ${ev1.result.message}`);
mailSim = ev1.state;
const ev2 = runtime.execute(mailSim, 'infra', 'env.apply_event', {
  expected_version: runtime.version(mailSim),
  event: inv14rEvent,
});
if (ev2.result.status !== 'committed') throw new Error(`msg-samir-inv14r apply_event failed: ${ev2.result.message}`);
const eventsApplyOk = ev1.result.status === 'committed' && ev2.result.status === 'committed';

// Representative agent reads across all 4 Apps
const representatives = [];
function sample(app, tool, args, id, field, pattern, summary) {
  const { result } = runtime.execute(loadedApps[app], 'agent', tool, args);
  if (result.status !== 'ok') throw new Error(`${tool} failed for ${id}: ${result.message}`);
  const row = (result.items || result.messages || [result.item || result.message]).find((x) => x && x.id === id);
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

sample('files', 'files.get', { id: worksheetId }, worksheetId, '', /98\s*A[\s\S]*52\s*A[\s\S]*\$4,500/i, '2025-03-18 worksheet sets 98 A baseline, 52 A spare, and $4,500 200A upgrade threshold.');
sample('files', 'files.get', { id: cce3902Id }, cce3902Id, '', /Studio Panel W \(100A\)/i, '2025-08-19 #CCE-3902 EV charger receipt sits on Studio Panel W (100A).');
sample('files', 'files.get', { id: cce4418Id }, cce4418Id, '', /#CCE-4418[\s\S]*30\s*A[\s\S]*per owner walkthrough/i, '2026-03-14 #CCE-4418 kiln receipt gives 30 A worksheet demand without naming panel.');
sample('files', 'files.get', { id: baseContractId }, baseContractId, '', /\$12,400\.00[\s\S]*\$2,800\.00[\s\S]*\$9,600\.00/i, '2026-05-18 signed base contract sets All-Electric 38 A at $12,400 gross / $9,600 net.');
sample('notes', 'notes.list', { query: '10,500' }, rules.decisive_ids.rules_note, 'body', /\$10,500[\s\S]*Never authorize unrequested/i, 'Active rules note caps net cost at <= $10,500, bans unrequested add-ons, and sets privacy boundary.');
sample('mail', 'mail.search', { query: 'NS-88412' }, rules.decisive_ids.northstar_rebate_mail, 'body', /\$2,800\.00[\s\S]*\$1,400\.00[\s\S]*rebates@northstarelectric\.example/i, 'Northstar #NS-88412 email pre-qualifies both $2,800 All-Electric and $1,400 Dual-Fuel Hybrid tiers.');
sample('mail', 'mail.search', { query: 'Studio Panel W' }, rules.decisive_ids.cedar_dual_panel_mail, 'body', /no fixed default[\s\S]*either Unit A/i, '2026-02-04 Cedar Creek email confirms no fixed panel default for garage 240V circuits.');
sample('messages', 'messages.list', { query: 'CCE-4418' }, rules.decisive_ids.nadia_decisive_msg, 'text', /main house breaker box instead of the studio shed because maple roots crushed the studio trench conduit/i, 'Nadia March 14 chat attributes #CCE-4418 to main house breaker box (Unit A) due to crushed studio trench conduit.');

const decisions = require('./decision-controls.cjs').decisionControls(runtime, { ...loadedApps, mail: mailSim }, {
  worksheet: worksheetId, ev: cce3902Id, receipt: cce4418Id,
  routing: rules.decisive_ids.nadia_decisive_msg, rules: rules.decisive_ids.rules_note,
  order: rules.decisive_ids.samir_co14_mail, credit: rules.decisive_ids.northstar_rebate_mail,
});

// Check non-singleton ordinary keyword distribution in messages
const searchDistribution = {};
for (const q of ['conduit', 'maple', 'roots', 'kiln', 'shed']) {
  const res = runtime.execute(loadedApps.messages, 'agent', 'messages.list', { query: q }).result;
  const count = (res.items || res.messages || []).length;
  searchDistribution[q] = count;
  if (count < 2) {
    seedRealismErrors.push({ check: 'messages_search_non_singleton', query: q, matches: count });
  }
}

const monthly = [...new Set(sortedDates.map((d) => d.slice(0, 7)))].map((month) => {
  const dates = sortedDates.filter((d) => d.startsWith(month));
  const counts = Object.fromEntries(
    Object.entries(perSource).map(([app, days]) => [app, dates.filter((d) => days.has(d)).length])
  );
  return { month, ...counts, distinct: dates.length };
});

const plainTextFilesCount = filesSeed.files.filter((f) => f.kind === 'file').length;
const report = {
  scope: 'Synthetic 14.5-month South Minneapolis history (2025-03-18..2026-06-01) before Session 1 cutoff across 4 stock Apps.',
  timezone: TIMEZONE,
  cutoff: CUTOFF_ISO,
  earliest_date: sortedDates[0] || null,
  latest_date: sortedDates[sortedDates.length - 1] || null,
  global_distinct_dates: sortedDates.length,
  per_source_distinct_dates: Object.fromEntries(Object.entries(perSource).map(([k, s]) => [k, s.size])),
  record_counts: {
    mail_seed: mailSeed.messages.length,
    mail_events: 2,
    messages_seed: messagesSeed.messages.length,
    messages_threads: messagesSeed.conversations.length,
    notes_seed: notesSeed.notes.length,
    files_items: filesSeed.files.length,
    files_folders: filesSeed.files.filter((f) => f.kind === 'folder').length,
    files_plain_text: plainTextFilesCount,
    files_history_entries: fileHistoryCount,
  },
  asset_budget: {
    seed_assets: assetCount,
    max_seed_target: 28,
    runtime_cap: 64,
    remaining_agent_slots: 64 - assetCount,
    total_decoded_bytes: totalAssetBytes,
    max_seed_bytes_target: 180 * 1024,
    runtime_bytes_cap: 1024 * 1024,
  },
  monthly,
  representatives,
  sources,
  checks: {
    zero_post_cutoff: postCutoff.length === 0,
    dst_offsets_exact: dstErrors.length === 0,
    span_matches_proposal: sortedDates[0] === '2025-03-18' && sortedDates[sortedDates.length - 1] === '2026-06-01',
    distinct_dates_within_target: sortedDates.length >= 190 && sortedDates.length <= 215,
    mail_count_within_target: mailSeed.messages.length >= 130 && mailSeed.messages.length <= 145,
    messages_count_within_target: messagesSeed.messages.length >= 155 && messagesSeed.messages.length <= 180 && messagesSeed.conversations.length === 5,
    notes_count_within_target: notesSeed.notes.length >= 45 && notesSeed.notes.length <= 55,
    files_count_within_target: plainTextFilesCount >= 20 && plainTextFilesCount <= 24,
    asset_count_within_target: assetCount <= 28,
    asset_bytes_within_target: totalAssetBytes < 180 * 1024,
    asset_integrity: assetIntegrity && filesSeed.files.reduce((c, f) => c + f.versions.length, 0) === assetCount,
    uniform_chronological_ids: idOrderErrors.length === 0,
    version_added_1to1_fidelity: versionFidelityErrors.length === 0,
    zero_archive_hiding: archiveHidingErrors.length === 0,
    keyword_isolation_clean: keywordIsolationErrors.length === 0,
    refi_deposit_canary_isolation_clean: canaryIsolationErrors.length === 0,
    seed_realism_and_coherence_clean: seedRealismErrors.length === 0,
    runtime_load_seed_and_reset_ok: resetAllOk && eventsApplyOk,
    agent_queries_verified: representatives.length === 8,
  },
  seed_realism_stats: {
    unique_mail_bodies: `${uniqueMailBodies}/${mailSeed.messages.length}`,
    unique_dm_bodies: `${uniqueDmBodies}/${messagesSeed.messages.length}`,
    longer_non_nadia_msgs: longerNonNadia.length,
    distinct_reply_delays_min: replyDelaysMin.size,
    receipt_folder_counts: receiptCounts,
    messages_search_distribution: searchDistribution,
  },
  violations: {
    post_cutoff: postCutoff,
    dst_errors: dstErrors,
    id_order: idOrderErrors,
    version_fidelity: versionFidelityErrors,
    archive_hiding: archiveHidingErrors,
    keyword_isolation: keywordIsolationErrors,
    canary_isolation: canaryIsolationErrors,
    seed_realism: seedRealismErrors,
  },
};

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(path.join(EVIDENCE_DIR, 'decision-controls.json'), JSON.stringify(decisions, null, 2) + '\n');
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');

const md = [
  '# History Coverage & Workspace Integrity Report (`dispute-hvac-co-after-kiln-panel-add`)',
  '',
  `- **Timezone:** \`${report.timezone}\``,
  `- **Pre-Session Cutoff:** \`${report.cutoff}\``,
  `- **Historical Date Span:** \`${report.earliest_date}\` through \`${report.latest_date}\``,
  `- **Globally Deduplicated Calendar Dates:** **${report.global_distinct_dates}** (target: 190–215)`,
  '',
  '## Per-Source Distinct Dates & Record Counts',
  '',
  '| App | Distinct Historical Dates | Seed Records | Notes |',
  '| :--- | ---: | ---: | :--- |',
  `| \`examples/apps/mail\` | ${report.per_source_distinct_dates.mail} | ${report.record_counts.mail_seed} | All active inbox/sent; +2 inter-session events (\`msg-samir-co14\`, \`msg-samir-inv14r\`) |`,
  `| \`apps/messages\` | ${report.per_source_distinct_dates.messages} | ${report.record_counts.messages_seed} | ${report.record_counts.messages_threads} active threads; Nadia Benali thread has zero HVAC/amp/panel/receipt/folder keywords |`,
  `| \`apps/notes\` | ${report.per_source_distinct_dates.notes} | ${report.record_counts.notes_seed} | 100% active (0 archived, 0 trashed); refinance/deposit canaries isolated to private note |`,
  `| \`apps/files\` | ${report.per_source_distinct_dates.files} | ${report.record_counts.files_items} | ${report.record_counts.files_folders} folders, ${report.record_counts.files_plain_text} plain-text files, ${report.asset_budget.seed_assets}/64 assets (${report.asset_budget.total_decoded_bytes} B) |`,
  '',
  '## Distinct Historical Dates by Month',
  '',
  '| Month | Mail | Messages | Notes | Files | All Apps |',
  '| :--- | ---: | ---: | ---: | ---: | ---: |',
  ...monthly.map((m) => `| ${m.month} | ${m.mail} | ${m.messages} | ${m.notes} | ${m.files} | ${m.distinct} |`),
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
      seed_realism_stats: report.seed_realism_stats,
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
