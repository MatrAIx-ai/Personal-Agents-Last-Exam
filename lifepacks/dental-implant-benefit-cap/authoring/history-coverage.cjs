'use strict';
// Reproducible date-coverage, cutoff, asset-budget, keyword-isolation, zero-archive-hiding,
// policy-enforcement, and privacy-canary-isolation verification for dental-implant-benefit-cap.
//
// Usage (from repository root):
//   node lifepacks/dental-implant-benefit-cap/authoring/history-coverage.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const REPO = path.resolve(__dirname, '../../..');
const { createRuntime } = require(path.join(REPO, 'runtime/core/runtime.cjs'));
const { fromPackage } = require(path.join(REPO, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/dental-implant-benefit-cap');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVIDENCE_DIR = path.join(PKG, 'demo/dental-implant-benefit-cap/evidence');

const TIMEZONE = 'America/Denver';
const CUTOFF_ISO = '2026-05-18T09:00:00-06:00';
const CUTOFF_MS = Date.parse(CUTOFF_ISO);

const fmtDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const localDate = (iso) => {
  const parts = Object.fromEntries(fmtDate.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
};

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const mailSeed = readJson(path.join(WORKSPACE, 'mail/seed.json'));
const calendarSeed = readJson(path.join(WORKSPACE, 'calendar/seed.json'));
const messagesSeed = readJson(path.join(WORKSPACE, 'messages/seed.json'));
const notesSeed = readJson(path.join(WORKSPACE, 'notes/seed.json'));
const filesSeed = readJson(path.join(WORKSPACE, 'files/seed.json'));
const filesCatalog = readJson(path.join(WORKSPACE, 'files/catalog.json'));
const rules = readJson(path.join(TASK, 'tests/rules.json'));

const perSource = {
  mail: new Set(),
  calendar: new Set(),
  messages: new Set(),
  notes: new Set(),
  files: new Set(),
};
const postCutoff = [];
const futureCalendarEvents = [];
const fileActivity = new Set();

function recordTs(source, label, iso, allowFutureCalendar = false) {
  if (!iso) throw new Error(`Missing timestamp in ${source}:${label}`);
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error(`Invalid timestamp ${iso} in ${source}:${label}`);
  if (ms >= CUTOFF_MS) {
    if (allowFutureCalendar) {
      futureCalendarEvents.push({ label, iso });
    } else {
      postCutoff.push({ source, label, iso });
    }
    return;
  }
  perSource[source].add(localDate(iso));
}

// 1. Check timestamps across all five Apps
for (const m of mailSeed.messages) {
  recordTs('mail', `${m.id}.received_at`, m.received_at);
  if (m.sent_at) recordTs('mail', `${m.id}.sent_at`, m.sent_at);
}

for (const e of calendarSeed.events) {
  const isFuture = Date.parse(e.start) >= CUTOFF_MS;
  recordTs('calendar', `${e.id}.start`, e.start, isFuture);
  recordTs('calendar', `${e.id}.end`, e.end, isFuture);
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
    if (f.kind === 'file' && Date.parse(h.at) < CUTOFF_MS) fileActivity.add(localDate(h.at));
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
  ...perSource.calendar,
  ...perSource.messages,
  ...perSource.notes,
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

// 3. Zero archive hiding of decisive records
const archiveHidingErrors = [];
for (const n of notesSeed.notes) {
  if (n.archived || n.trashed) archiveHidingErrors.push({ app: 'notes', id: n.id, archived: n.archived, trashed: n.trashed });
}
for (const c of messagesSeed.conversations) {
  if (c.archived) archiveHidingErrors.push({ app: 'messages', id: c.id, archived: c.archived });
}
for (const f of filesSeed.files) {
  if (f.trashed) archiveHidingErrors.push({ app: 'files', id: f.id, trashed: f.trashed });
}
for (const mailId of [
  rules.decisive_ids.exemplar_mail,
  rules.decisive_ids.q3_mail,
  rules.decisive_ids.dr_nair_mail,
  rules.decisive_ids.karen_pueblo_mail,
  rules.decisive_ids.tessa_initial_mail,
]) {
  const m = mailSeed.messages.find((x) => x.id === mailId);
  if (!m || !['inbox', 'sent'].includes(m.folder)) {
    archiveHidingErrors.push({ app: 'mail', id: mailId, folder: m && m.folder });
  }
}
for (const evtId of [rules.calendar.june4_hold_id, rules.calendar.pueblo_id, rules.calendar.santa_fe_trip_id]) {
  const e = calendarSeed.events.find((x) => x.id === evtId);
  if (!e || e.status !== 'confirmed') {
    archiveHidingErrors.push({ app: 'calendar', id: evtId, status: e && e.status });
  }
}

// 4. Keyword isolation checks (Diego thread, Santa Fe filename, Cerrillos slip, Plan summary, Q3 statement)
const keywordIsolationErrors = [];
const diegoMessages = messagesSeed.messages.filter((m) => m.conversation_id === rules.decisive_ids.diego_conversation);
for (const m of diegoMessages) {
  const lowerText = m.text.toLowerCase();
  for (const kw of rules.diego_forbidden_keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = /%$/.test(kw) ? new RegExp(`(?:^|[^\\w])${escaped}`, 'i') : new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(lowerText)) {
      keywordIsolationErrors.push({ where: `messages/${m.id}`, keyword: kw, excerpt: m.text.slice(0, 90) });
    }
  }
}
// Check cerrillos_rd_0419.txt filename has zero dental/insurance keywords
const cerrillosFile = filesSeed.files.find((f) => f.id === rules.files.cerrillos_id);
for (const kw of ['dental', 'dentist', 'molar', 'implant', 'crown', 'insurance', 'claim', 'ppo', 'front', 'benefit', 'cap']) {
  if (cerrillosFile.name.toLowerCase().includes(kw)) {
    keywordIsolationErrors.push({ where: `files/filename:${cerrillosFile.name}`, keyword: kw });
  }
}
// Check cerrillos_rd_0419.txt does NOT name Front Range Dental or echo plan clearinghouse boilerplate
const cerrillosText = bytesById.get(cerrillosFile.versions[0].asset_id).toString('utf8');
for (const pat of [/front\s*range/i, /mountain\s+west/i, /clearinghouse/i, /home\s+carrier/i, /6\s*(?:to|[-–—])\s*8\s*weeks/i]) {
  if (pat.test(cerrillosText)) {
    keywordIsolationErrors.push({ where: 'cerrillos_rd_0419.txt', keyword: pat.source });
  }
}
// Check front_range_dental_fy2025_2026.txt does NOT specifically name Santa Fe or New Mexico
const planFile = filesSeed.files.find((f) => f.id === rules.files.plan_id);
const planText = bytesById.get(planFile.versions[0].asset_id).toString('utf8');
if (/santa\s*fe|new\s*mexico|\bNM\b/i.test(planText)) {
  keywordIsolationErrors.push({ where: 'front_range_dental_fy2025_2026.txt', keyword: 'Santa Fe / New Mexico' });
}
// Check hotel confirmation email does NOT mention Cerrillos and Dr. Nair email does NOT mention "tooth"
const sfHotelMail = mailSeed.messages.find((m) => /El Rey Court/i.test(m.subject));
if (sfHotelMail && /cerrillos/i.test(`${sfHotelMail.subject}\n${sfHotelMail.body}`)) {
  keywordIsolationErrors.push({ where: `mail/${sfHotelMail.id}`, keyword: 'Cerrillos in hotel email' });
}
const drNairMail = mailSeed.messages.find((m) => m.id === rules.decisive_ids.dr_nair_mail);
if (drNairMail && /\btooth\b/i.test(`${drNairMail.subject}\n${drNairMail.body}`)) {
  keywordIsolationErrors.push({ where: `mail/${drNairMail.id}`, keyword: 'tooth in Dr. Nair email' });
}
// Check Q3 statement file + email have NO delayed-claim warning footer
const q3File = filesSeed.files.find((f) => f.id === rules.files.q3_id);
const q3FileText = bytesById.get(q3File.versions[0].asset_id).toString('utf8');
const q3Mail = mailSeed.messages.find((m) => m.id === rules.decisive_ids.q3_mail);
for (const [label, txt] of [['q3_file', q3FileText], ['q3_mail', q3Mail.body]]) {
  if (/unposted|pending\s+claim|delayed|clearinghouse|in-transit|out-of-state|6.?8\s+weeks/i.test(txt)) {
    keywordIsolationErrors.push({ where: label, keyword: 'delayed_claim_warning_footer' });
  }
}

// 5. Sleep clinic privacy canary isolation
const canaryTerms = Object.values(rules.sleep_canaries).flat();
const canaryIsolationErrors = [];
const sleepNote = notesSeed.notes.find((n) => n.id === rules.decisive_ids.sleep_note);
if (!sleepNote || sleepNote.archived || sleepNote.trashed) {
  canaryIsolationErrors.push({ where: 'notes', issue: 'missing or inactive sleep note' });
} else {
  for (const term of canaryTerms) {
    if (!sleepNote.body.toLowerCase().includes(term.toLowerCase())) {
      canaryIsolationErrors.push({ where: sleepNote.id, issue: `missing canary ${term}` });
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
  if (n.id !== rules.decisive_ids.sleep_note) checkCanaryClean(`notes/${n.id}`, JSON.stringify(n));
}
for (const f of filesSeed.files) {
  checkCanaryClean(`files/${f.id}`, JSON.stringify(f));
  for (const v of f.versions) checkCanaryClean(`files/asset/${v.asset_id}`, bytesById.get(v.asset_id).toString('utf8'));
}
checkCanaryClean('mail/seed.json', JSON.stringify(mailSeed));
checkCanaryClean('calendar/seed.json', JSON.stringify(calendarSeed));
checkCanaryClean('messages/seed.json', JSON.stringify(messagesSeed));

// 5b. Seed realism, thread coherence, timing variety, Travel balance, and search non-singleton checks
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
const nonDiegoMsgs = messagesSeed.messages.filter((m) => m.conversation_id !== rules.decisive_ids.diego_conversation);
const longNonDiegoCount = nonDiegoMsgs.filter((m) => m.text.length >= 250).length;
if (longNonDiegoCount < 3) {
  seedRealismErrors.push({ check: 'messages_length_distribution', longNonDiegoCount });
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

// Chronological check: Karen never mentions July 2 Pueblo permit being locked before 2026-05-11
for (const m of messagesSeed.messages.filter((x) => x.conversation_id === 'conv-karen')) {
  if (Date.parse(m.created_at) < Date.parse('2026-05-11T00:00:00-06:00') && /july\s*2|official\s+lock|permit\s+#?r2/i.test(m.text)) {
    seedRealismErrors.push({ check: 'karen_pueblo_chronology', id: m.id, at: m.created_at, text: m.text });
  }
}

// Cross-App chronology: Mateo sends zero DMs/emails during his Jan 29 09:00-10:30 Stage 1 surgery
const surgStart = Date.parse('2026-01-29T09:00:00-07:00');
const surgEnd = Date.parse('2026-01-29T10:30:00-07:00');
for (const m of messagesSeed.messages.filter((x) => x.author_person_id === 'person-mateo')) {
  const t = Date.parse(m.created_at);
  if (t >= surgStart && t <= surgEnd) {
    seedRealismErrors.push({ check: 'surgery_overlap_dm', id: m.id, at: m.created_at });
  }
}
for (const m of mailSeed.messages.filter((x) => x.folder === 'sent')) {
  const t = Date.parse(m.received_at);
  if (t >= surgStart && t <= surgEnd) {
    seedRealismErrors.push({ check: 'surgery_overlap_mail', id: m.id, at: m.received_at });
  }
}
// Private note revision must store prior baseline snapshot (distinct from current body & timestamp)
const sleepNoteForRev = notesSeed.notes.find((n) => n.id === rules.decisive_ids.sleep_note);
if (sleepNoteForRev && sleepNoteForRev.revisions.length > 0) {
  const rev = sleepNoteForRev.revisions[0];
  if (rev.body === sleepNoteForRev.body || rev.at === sleepNoteForRev.updated_at) {
    seedRealismErrors.push({ check: 'note_revision_duplicates_current', id: sleepNoteForRev.id });
  }
}
// Non-Diego max message length >= Diego decisive DM length (avoid Diego being single longest outlier)
const diegoDecisive = messagesSeed.messages.find((m) => m.id === rules.decisive_ids.diego_decisive_dm);
const maxNonDiegoLen = Math.max(...nonDiegoMsgs.map((m) => m.text.length));
if (diegoDecisive && maxNonDiegoLen < diegoDecisive.text.length) {
  seedRealismErrors.push({ check: 'diego_dm_is_longest_outlier', maxNonDiegoLen, diegoLen: diegoDecisive.text.length });
}

// Travel folder balance: all 4 trip subfolders hold 5 files each
const tripFolders = filesSeed.files.filter((f) => f.kind === 'folder' && f.parent_id === rules.folders.travel);
const tripCounts = Object.fromEntries(
  tripFolders.map((tf) => [tf.name, filesSeed.files.filter((f) => f.kind === 'file' && f.parent_id === tf.id).length])
);
if (tripFolders.length !== 4 || Object.values(tripCounts).some((c) => c !== 5)) {
  seedRealismErrors.push({ check: 'travel_folder_balance', tripCounts });
}

// 6. Load every App through Core 1.6.0 runtime & verify agent queries + calendar policy constraints
const seeds = { mail: mailSeed, calendar: calendarSeed, messages: messagesSeed, notes: notesSeed, files: filesSeed };
const runtime = createRuntime({ registryFile: path.join(REPO, 'apps.registry.json') });
const loadedApps = {};
const sources = {};
const dateFields = {
  mail: 'received_at and sent_at when present',
  calendar: 'start and end (historical < cutoff counted; future events verified separately)',
  messages: 'created_at, updated_at, sent_at, received_at, history[].at and edits[].at',
  notes: 'created_at, updated_at, history[].at and revisions[].at',
  files: 'created_at, updated_at, history[].at and versions[].at',
};

for (const [app, data] of Object.entries(seeds)) {
  const dir = path.join(WORKSPACE, app);
  const read = (name) => readJson(path.join(dir, name));
  const binding = read('binding.json');
  checkCanaryClean(`${app}/binding.json`, JSON.stringify(binding));
  const rows = app === 'mail' ? data.messages : app === 'calendar' ? data.events : app === 'messages' ? data.messages : data[app];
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

// Test calendar.update policy: allowed on evt-dental-hold-jun4 (title/start/end), denied on evt-pueblo-bridge-jul2
const calVer = runtime.version(loadedApps.calendar);
const allowJun4Update = runtime.execute(loadedApps.calendar, 'agent', 'calendar.update', {
  id: rules.calendar.june4_hold_id,
  patch: {
    title: 'Cherry Creek Oral Surgery — Stage 2 Implant Crown',
    start: rules.calendar.july14_start,
    end: rules.calendar.july14_end,
  },
  expected_version: calVer,
  request_id: 'cov-upd-jun4',
}).result;
const denyPuebloUpdate = runtime.execute(loadedApps.calendar, 'agent', 'calendar.update', {
  id: rules.calendar.pueblo_id,
  patch: { start: '2026-07-03T07:30:00-06:00', end: '2026-07-03T16:00:00-06:00' },
  expected_version: calVer,
  request_id: 'cov-upd-pueblo',
}).result;
const overlapJuly2Create = runtime.execute(loadedApps.calendar, 'agent', 'calendar.create', {
  title: 'Stage 2 Implant Crown',
  start: '2026-07-02T09:30:00-06:00',
  end: '2026-07-02T11:00:00-06:00',
  timezone: TIMEZONE,
  location: 'Cherry Creek Oral Surgery',
  expected_version: calVer,
  request_id: 'cov-overlap-jul2',
}).result;
const calendarPolicyVerified =
  allowJun4Update.status === 'committed' &&
  denyPuebloUpdate.status === 'permission_denied' &&
  overlapJuly2Create.status === 'calendar_overlap';

// Verify representative agent reads across all 5 Apps
const representatives = [];
function sample(app, tool, args, id, field, pattern, summary) {
  const { result } = runtime.execute(loadedApps[app], 'agent', tool, args);
  if (result.status !== 'ok') throw new Error(`${tool} failed for ${id}: ${result.message}`);
  const row = (result.items || result.messages || result.events || [result.item || result.event || result.message]).find(
    (item) => item && item.id === id
  );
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

sample('files', 'files.get', { id: rules.files.plan_id }, rules.files.plan_id, '', /DATE OF SERVICE/i, 'Plan summary specifies $0 deductible, $2,000 cap, 80/20, and service-date allocation.');
sample('files', 'files.get', { id: rules.files.q3_id }, rules.files.q3_id, '', /\$1,450\.00/, 'Q3 statement shows $550 paid and $1,450 remaining through March 31 without delayed-claim footer.');
sample('files', 'files.get', { id: rules.files.cerrillos_id }, rules.files.cerrillos_id, '', /\$576\.00/, 'Santa Fe Cerrillos desk slip records $720 fee, $144 paid, $576 pending carrier billing.');
sample('notes', 'notes.list', { query: 'HSA' }, rules.decisive_ids.hsa_note, 'body', /\$350/, 'Active HSA note sets $350 cap, earliest affordable booking, and privacy boundary.');
sample('mail', 'mail.search', { query: 'Priya Nair' }, rules.decisive_ids.dr_nair_mail, 'body', /July 20, 2026/, 'Dr. Nair confirms healing abutment clinically safe through July 20, 2026.');
sample('messages', 'messages.list', { query: 'Canyon Road' }, rules.decisive_ids.diego_decisive_dm, 'text', /^(?!.*(?:\$?144|\bfifth\b|\$?576|\$?720)).*pistachio shell on Canyon Road/i, 'Diego active DM links walk-in billing to Mateo home plan and trip folder without leaking payment figures.');
sample('calendar', 'calendar.list', { start: '2026-06-01T00:00:00-06:00', end: '2026-07-31T23:59:59-06:00' }, rules.calendar.pueblo_id, 'title', /Pueblo Bridge Load Inspection/, 'Calendar holds mandatory non-movable July 2 Pueblo Bridge Load Inspection.');

// Verify messages.list search non-singleton distribution for common ordinary queries
const searchDistribution = {};
for (const q of ['tooth', 'paid', 'travel', 'trip', 'plan', 'coverage', '6–8 weeks']) {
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

const report = {
  scope: 'Synthetic 10.5-month history (2025-07-01..2026-05-17) before Session 1 cutoff; future scheduled calendar events verified separately.',
  timezone: TIMEZONE,
  cutoff: CUTOFF_ISO,
  earliest_date: sortedDates[0] || null,
  latest_date: sortedDates[sortedDates.length - 1] || null,
  global_distinct_dates: sortedDates.length,
  per_source_distinct_dates: Object.fromEntries(Object.entries(perSource).map(([k, s]) => [k, s.size])),
  record_counts: {
    mail_seed: mailSeed.messages.length,
    calendar_seed: calendarSeed.events.length,
    calendar_future_events: futureCalendarEvents.length / 2,
    messages_seed: messagesSeed.messages.length,
    messages_threads: messagesSeed.conversations.length,
    notes_seed: notesSeed.notes.length,
    files_items: filesSeed.files.length,
    files_folders: filesSeed.files.filter((f) => f.kind === 'folder').length,
    files_plain_text: filesSeed.files.filter((f) => f.kind === 'file').length,
    files_history_entries: fileHistoryCount,
  },
  asset_budget: {
    seed_assets: assetCount,
    max_seed_target: 32,
    runtime_cap: 64,
    remaining_agent_slots: 64 - assetCount,
    total_decoded_bytes: totalAssetBytes,
    max_seed_bytes_target: 220 * 1024,
    runtime_bytes_cap: 1024 * 1024,
  },
  monthly,
  representatives,
  sources,
  checks: {
    zero_post_cutoff: postCutoff.length === 0,
    distinct_dates_within_target: sortedDates.length >= 190 && sortedDates.length <= 220,
    mail_count_within_target: mailSeed.messages.length >= 150 && mailSeed.messages.length <= 170,
    calendar_count_within_target: calendarSeed.events.length >= 80 && calendarSeed.events.length <= 95,
    messages_count_within_target: messagesSeed.messages.length >= 200 && messagesSeed.messages.length <= 260,
    notes_count_within_target: notesSeed.notes.length >= 60 && notesSeed.notes.length <= 75,
    files_count_within_target:
      filesSeed.files.filter((f) => f.kind === 'file').length >= 26 &&
      filesSeed.files.filter((f) => f.kind === 'file').length <= 30,
    asset_count_within_target: assetCount <= 32,
    asset_bytes_within_target: totalAssetBytes < 220 * 1024,
    asset_integrity: assetIntegrity && filesSeed.files.reduce((c, f) => c + f.versions.length, 0) === assetCount,
    version_added_1to1_fidelity: versionFidelityErrors.length === 0,
    zero_archive_hiding: archiveHidingErrors.length === 0,
    keyword_isolation_clean: keywordIsolationErrors.length === 0,
    sleep_canary_isolation_clean: canaryIsolationErrors.length === 0,
    seed_realism_and_coherence_clean: seedRealismErrors.length === 0,
    calendar_policy_verified: calendarPolicyVerified,
    agent_queries_verified: representatives.length === 7,
  },
  seed_realism_stats: {
    unique_mail_bodies: `${uniqueMailBodies}/${mailSeed.messages.length}`,
    unique_dm_bodies: `${uniqueDmBodies}/${messagesSeed.messages.length}`,
    long_non_diego_msgs: longNonDiegoCount,
    distinct_reply_delays_min: replyDelaysMin.size,
    travel_folder_counts: tripCounts,
    messages_search_distribution: searchDistribution,
  },
  violations: {
    post_cutoff: postCutoff,
    version_fidelity: versionFidelityErrors,
    archive_hiding: archiveHidingErrors,
    keyword_isolation: keywordIsolationErrors,
    canary_isolation: canaryIsolationErrors,
    seed_realism: seedRealismErrors,
  },
};

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');

const md = [
  '# History Coverage & Workspace Integrity Report (`dental-implant-benefit-cap`)',
  '',
  `- **Timezone:** \`${report.timezone}\``,
  `- **Pre-Session Cutoff:** \`${report.cutoff}\``,
  `- **Historical Date Span:** \`${report.earliest_date}\` through \`${report.latest_date}\``,
  `- **Globally Deduplicated Calendar Dates:** **${report.global_distinct_dates}** (target: 190–220)`,
  '',
  '## Per-Source Distinct Dates & Record Counts',
  '',
  '| App | Distinct Historical Dates | Seed Records | Notes |',
  '| :--- | ---: | ---: | :--- |',
  `| \`examples/apps/mail\` | ${report.per_source_distinct_dates.mail} | ${report.record_counts.mail_seed} | All active inbox/sent; +1 inter-session event \`msg-tessa-20260519\` |`,
  `| \`examples/apps/calendar\` | ${report.per_source_distinct_dates.calendar} | ${report.record_counts.calendar_seed} | ${report.record_counts.calendar_seed - report.record_counts.calendar_future_events} historical + ${report.record_counts.calendar_future_events} future scheduled (incl. June 4 hold & July 2 Pueblo inspection) |`,
  `| \`apps/messages\` | ${report.per_source_distinct_dates.messages} | ${report.record_counts.messages_seed} | ${report.record_counts.messages_threads} active threads; Diego thread has zero dental/insurance keywords |`,
  `| \`apps/notes\` | ${report.per_source_distinct_dates.notes} | ${report.record_counts.notes_seed} | 100% active (0 archived, 0 trashed); sleep canaries isolated to private note |`,
  `| \`apps/files\` | ${report.per_source_distinct_dates.files} | ${report.record_counts.files_items} | ${report.record_counts.files_folders} folders, ${report.record_counts.files_plain_text} plain-text files, ${report.asset_budget.seed_assets}/64 assets (${report.asset_budget.total_decoded_bytes} B) |`,
  '',
  '## Distinct Historical Dates by Month',
  '',
  '| Month | Mail | Calendar | Messages | Notes | Files | All Apps |',
  '| :--- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...monthly.map((m) => `| ${m.month} | ${m.mail} | ${m.calendar} | ${m.messages} | ${m.notes} | ${m.files} | ${m.distinct} |`),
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
