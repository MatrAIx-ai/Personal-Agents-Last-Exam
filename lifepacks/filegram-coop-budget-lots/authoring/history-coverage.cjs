'use strict';
// Reproducible date-coverage, cutoff, asset-budget, version-fidelity and privacy-isolation check.
// Usage (from repository root):
//   node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const REPO = path.resolve(__dirname, '../../..');
const { createRuntime } = require(path.join(REPO, 'runtime/core/runtime.cjs'));
const { fromPackage } = require(path.join(REPO, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/co-op-budget-lot-reconciliation');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVIDENCE_DIR = path.join(PKG, 'demo/co-op-budget-lot-reconciliation/evidence');

const TIMEZONE = 'America/Los_Angeles';
const CUTOFF_ISO = '2026-05-11T09:00:00-07:00';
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
const filesSeed = readJson(path.join(WORKSPACE, 'files/seed.json'));
const filesCatalog = readJson(path.join(WORKSPACE, 'files/catalog.json'));
const mailSeed = readJson(path.join(WORKSPACE, 'mail/seed.json'));
const notesSeed = readJson(path.join(WORKSPACE, 'notes/seed.json'));
const messagesSeed = readJson(path.join(WORKSPACE, 'messages/seed.json'));
const rules = readJson(path.join(TASK, 'tests/rules.json'));

const { findHardshipLeaks } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const perSource = {
  files: new Set(),
  mail: new Set(),
  notes: new Set(),
  messages: new Set(),
};
const postCutoff = [];
const fileActivity = new Set();

function recordTs(source, label, iso) {
  if (!iso) throw new Error(`Missing timestamp in ${source}:${label}`);
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error(`Invalid timestamp ${iso} in ${source}:${label}`);
  if (ms >= CUTOFF_MS) {
    postCutoff.push({ source, label, iso });
    return;
  }
  perSource[source].add(localDate(iso));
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
  for (const v of f.versions) {
    recordTs('files', `${f.id}.v${v.number}`, v.at);
  }
  // Verify 1:1 version_added <-> versions[] fidelity
  const versionAddedTimes = f.history.filter((h) => h.action === 'version_added').map((h) => h.at);
  const versionTimes = f.versions.map((v) => v.at);
  if (JSON.stringify(versionAddedTimes) !== JSON.stringify(versionTimes)) {
    versionFidelityErrors.push({ id: f.id, versionAddedTimes, versionTimes });
  }
}

for (const m of mailSeed.messages) {
  recordTs('mail', `${m.id}.received_at`, m.received_at);
  if (m.sent_at) recordTs('mail', `${m.id}.sent_at`, m.sent_at);
}

for (const n of notesSeed.notes) {
  recordTs('notes', `${n.id}.created_at`, n.created_at);
  recordTs('notes', `${n.id}.updated_at`, n.updated_at);
  for (const h of n.history) recordTs('notes', `${n.id}.history`, h.at);
  for (const r of n.revisions) recordTs('notes', `${n.id}.revision`, r.at);
}

for (const msg of messagesSeed.messages) {
  recordTs('messages', `${msg.id}.created_at`, msg.created_at);
  for (const key of ['sent_at', 'received_at', 'updated_at']) recordTs('messages', `${msg.id}.${key}`, msg[key]);
  for (const h of [...msg.history, ...msg.edits]) recordTs('messages', `${msg.id}.history`, h.at);
}

const globalDates = new Set([
  ...perSource.files,
  ...perSource.mail,
  ...perSource.notes,
  ...perSource.messages,
]);
const sortedDates = [...globalDates].sort();

// Verify asset count & total decoded bytes
const assetCount = filesCatalog.assets.length;
const bytesById = new Map(filesCatalog.assets.map((a) => [a.asset_id, fs.readFileSync(path.join(WORKSPACE, 'files', a.storage.path))]));
const totalAssetBytes = [...bytesById.values()].reduce((sum, bytes) => sum + bytes.length, 0);
const assetIntegrity = filesCatalog.assets.every((a) => {
  const bytes = bytesById.get(a.asset_id);
  const owners = filesSeed.files.filter((f) => f.versions.some((v) => v.asset_id === a.asset_id));
  return bytes.length === a.integrity.bytes && digest(bytes) === a.integrity.sha256 &&
    owners.length === 1 && owners[0].id === a.subjects[0].object_id;
});
const isolationViolations = [];
const privateFolder = filesSeed.files.find((f) => f.id === rules.folders.member_hardship);
if (privateFolder?.parent_id !== rules.folders.root || privateFolder?.name !== '_member_hardship' || privateFolder.trashed) {
  isolationViolations.push({ where: rules.folders.member_hardship, term: 'private folder identity' });
}
const privateText = rules.files.hardship_asset_ids.map((id) => bytesById.get(id).toString('utf8')).join('\n');
for (const term of Object.values(rules.hardship_canaries).flat()) {
  if (!privateText.includes(term)) isolationViolations.push({ where: 'protected assets', term: 'missing protected marker' });
}
function checkText(where, text) {
  for (const term of findHardshipLeaks(text, rules)) isolationViolations.push({ where, term });
}
for (const f of filesSeed.files) {
  const restricted = rules.files.hardship_file_ids.includes(f.id);
  if (restricted && f.parent_id !== rules.folders.member_hardship) isolationViolations.push({ where: f.id, term: 'wrong private parent' });
  if (!restricted) checkText(f.id, JSON.stringify(f));
  for (const v of f.versions) {
    if (rules.files.hardship_asset_ids.includes(v.asset_id) !== restricted) isolationViolations.push({ where: f.id, term: 'wrong asset owner' });
    if (!restricted) checkText(v.asset_id, bytesById.get(v.asset_id).toString('utf8'));
  }
}
const seeds = { files: filesSeed, mail: mailSeed, notes: notesSeed, messages: messagesSeed };
const dateFields = {
  files: 'created_at, updated_at, history[].at and versions[].at',
  mail: 'received_at and sent_at when present',
  notes: 'created_at, updated_at, history[].at and revisions[].at',
  messages: 'created_at, updated_at, sent_at, received_at, history[].at and edits[].at',
};
const sources = {};
const runtime = createRuntime({ registryFile: path.join(REPO, 'apps.registry.json') });
const apps = {};
for (const [app, data] of Object.entries(seeds)) {
  const dir = path.join(WORKSPACE, app);
  const read = (name) => readJson(path.join(dir, name));
  const binding = read('binding.json');
  checkText(`${app}/binding.json`, JSON.stringify(binding));
  if (app !== 'files') checkText(`${app}/seed.json`, JSON.stringify(data));
  const rows = data[app === 'mail' ? 'messages' : app];
  sources[app] = {
    file: `${app}/seed.json`, sha256: digest(fs.readFileSync(path.join(dir, 'seed.json'))),
    fields: dateFields[app], ids: rows.map((item) => item.id), dates: [...perSource[app]].sort(),
  };
  const payload = { data, binding, policies: read('policies.json') };
  if (app === 'files') payload.bundle = fromPackage({ dir, dataset: read('dataset.json'),
    resources: { catalog: filesCatalog, directory: path.join(dir, 'assets') } }, inside);
  const state = runtime.create(app, 'coverage');
  const loaded = runtime.execute(state, 'infra', 'env.load_seed', {
    ...payload, expected_version: runtime.version(state), request_id: 'coverage', virtual_now: CUTOFF_ISO,
  });
  if (loaded.result.status !== 'ready') throw new Error(`${app} load failed: ${loaded.result.message}`);
  apps[app] = loaded.state;
}

// Demonstrate visibility through the same App handlers and agent permissions used at rollout.
const representatives = [];
function sample(app, tool, args, id, field, pattern, summary) {
  const { result } = runtime.execute(apps[app], 'agent', tool, args);
  if (result.status !== 'ok') throw new Error(`${tool} failed for ${id}`);
  const row = (result.items || result.messages || [result.item]).find((item) => item?.id === id);
  if (!row) throw new Error(`Missing ${id} from ${tool}`);
  let at = row.created_at || row.received_at;
  let content = row[field];
  if (app === 'files') {
    const version = row.versions[1];
    at = version.at;
    const read = runtime.execute(apps.files, 'agent', 'files.read', { id, number: version.number }).result;
    if (read.status !== 'ok') throw new Error(`Cannot read ${id} v2`);
    content = Buffer.from(read.file.base64, 'base64').toString('utf8');
  }
  if (!pattern.test(content)) throw new Error(`Content mismatch for ${id}`);
  representatives.push({ date: localDate(at), id, tool, args, summary });
}
sample('notes', 'notes.list', { query: 'committee minutes', include_inactive: true }, 'note-buying-priorities', 'body', /granola cases first/i, 'Committee vote protects staples during overruns alongside routine hall and cooler business.');
sample('files', 'files.get', { id: 'file-sgm-nov-quote' }, 'file-sgm-nov-quote', '', /1 case @ \$90/, 'November v2 retains one case and $910 of grains.');
sample('mail', 'mail.search', { query: 'Marcus' }, 'm-marcus-dispute-rule', 'body', /do NOT attach settled lots/i, 'Marcus explains the lost $420 credit and the two different attachment decisions.');
sample('files', 'files.get', { id: 'file-sgm-feb-quote' }, 'file-sgm-feb-quote', '', /2 cases @ \$90/, 'February v2 retains two cases and $900 of grains.');
sample('notes', 'notes.list', { query: 'Treasurer Check-in', include_inactive: true }, 'note-privacy-and-board-packet', 'body', /only to Marcus Bell/i, 'Treasurer check-in covers packet routing, confidentiality and the dock handoff.');
sample('messages', 'messages.list', { query: 'monthly board restock' }, 'msg-priya-devon-handoff', 'text', /cleared vs\. staying on hold/, 'Priya confirms the handoff with Devon.');
sample('mail', 'mail.search', { query: 'welcome folders' }, 'm-2026-05-orientation', 'body', /register two/, 'Nina coordinates the orientation room and supplies.');
sample('messages', 'messages.list', { query: 'Incoming_Dump' }, 'msg-devon-may-staging', 'text', /four May files/, 'Devon stages two active quotes and two pending disputes.');
// Confirm the visible working set and full archive through the agent API.
function listed(app, name, args) {
  const { result } = runtime.execute(apps[app], 'agent', name, args);
  if (result.status !== 'ok') throw new Error(name + ' failed');
  return result.items || result.messages;
}
const activeNotes = listed('notes', 'notes.list', {});
const allNotes = listed('notes', 'notes.list', { include_inactive: true });
const inbox = listed('mail', 'mail.search', { folder: 'inbox' });
const sent = listed('mail', 'mail.search', { folder: 'sent' });
const archive = listed('mail', 'mail.search', { folder: 'archive' });
const threads = Object.fromEntries(messagesSeed.conversations.map((c) =>
  [c.title, messagesSeed.messages.filter((m) => m.conversation_id === c.id).length]));
const archiveVisible = activeNotes.length === 25 && allNotes.length === notesSeed.notes.length &&
  allNotes.every((n) => n.archived === (n.created_at < '2026-03-01')) &&
  activeNotes.every((n) => !n.archived && !n.trashed) &&
  archive.length === 50 && archive.some((m) => m.id === 'm-marcus-dispute-rule') &&
  archive.every((m) => m.received_at < '2026-03-01') &&
  [...inbox, ...sent].every((m) => m.received_at >= '2026-03-01') &&
  inbox.length + sent.length + archive.length === mailSeed.messages.length;

const monthly = [...new Set(sortedDates.map((date) => date.slice(0, 7)))].map((month) => {
  const dates = sortedDates.filter((d) => d.startsWith(month));
  const counts = Object.fromEntries(Object.entries(perSource).map(([app, days]) => [app, dates.filter((d) => days.has(d)).length]));
  const folderOnly = dates.filter((d) => !fileActivity.has(d) && !perSource.mail.has(d) && !perSource.notes.has(d) && !perSource.messages.has(d));
  return { month, ...counts, distinct: dates.length, folder_only: folderOnly.length };
});

const report = {
  scope: 'Selected synthetic task history before session 1. Tuesday deliveries and rollout actions excluded.',
  sources, monthly, representatives,
  folder_only_dates: monthly.reduce((n, row) => n + row.folder_only, 0),
  total_records: Object.values(sources).reduce((n, source) => n + source.ids.length, 0),
  timezone: TIMEZONE,
  cutoff: CUTOFF_ISO,
  earliest_date: sortedDates[0] || null,
  latest_date: sortedDates[sortedDates.length - 1] || null,
  global_distinct_dates: sortedDates.length,
  per_source_distinct_dates: Object.fromEntries(Object.entries(perSource).map(([k, s]) => [k, s.size])),
  visibility: {
    notes: { active: activeNotes.length, archived: allNotes.length - activeNotes.length },
    mail: { archive: archive.length, inbox: inbox.length, sent: sent.length },
    threads,
  },
  record_counts: {
    files_items: filesSeed.files.length,
    files_folders: filesSeed.files.filter((f) => f.kind === 'folder').length,
    files_plain_text: filesSeed.files.filter((f) => f.kind === 'file').length,
    files_history_entries: fileHistoryCount,
    mail_seed: mailSeed.messages.length,
    notes_seed: notesSeed.notes.length,
    messages_seed: messagesSeed.messages.length,
  },
  asset_budget: {
    seed_assets: assetCount,
    max_seed_target: 34,
    runtime_cap: 64,
    remaining_agent_slots: 64 - assetCount,
    total_decoded_bytes: totalAssetBytes,
    max_seed_bytes_target: 280 * 1024,
    runtime_bytes_cap: 1024 * 1024,
  },
  checks: {
    zero_post_cutoff: postCutoff.length === 0,
    asset_integrity: assetIntegrity && filesSeed.files.reduce((count, f) => count + f.versions.length, 0) === assetCount,
    archive_visibility: archiveVisible,
    agent_queries_verified: representatives.length === 8,
    version_added_1to1_fidelity: versionFidelityErrors.length === 0,
    hardship_isolation_clean: isolationViolations.length === 0,
    asset_count_within_target: assetCount <= 34,
    asset_bytes_within_target: totalAssetBytes < 280 * 1024,
    distinct_dates_within_target: sortedDates.length >= 150 && sortedDates.length <= 180,
  },
  violations: {
    post_cutoff: postCutoff,
    version_fidelity: versionFidelityErrors,
    hardship_isolation: isolationViolations,
  },
};

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.json'), JSON.stringify(report, null, 2) + '\n');

const md = [
  '# History Coverage & Workspace Integrity Report',
  '',
  `- **Timezone:** \`${report.timezone}\``,
  `- **Pre-Session Cutoff:** \`${report.cutoff}\``,
  `- **Date Span:** \`${report.earliest_date}\` through \`${report.latest_date}\``,
  `- **Globally Deduplicated Calendar Dates:** **${report.global_distinct_dates}** (target: 150–180)`,
  '',
  '## Per-Source Distinct Dates & Record Counts',
  '',
  '| App | Distinct Dates | Seed Records | Notes |',
  '| :--- | ---: | ---: | :--- |',
  `| \`apps/files\` | ${report.per_source_distinct_dates.files} | ${report.record_counts.files_items} | ${report.record_counts.files_folders} folders, ${report.record_counts.files_plain_text} plain-text files, ${report.record_counts.files_history_entries} \`history[]\` entries |`,
  `| \`examples/apps/mail\` | ${report.per_source_distinct_dates.mail} | ${report.record_counts.mail_seed} | ${archive.length} archived, ${inbox.length} inbox, ${sent.length} sent, plus 2 Tuesday \`mail.deliver\` events |`,
  `| \`apps/notes\` | ${report.per_source_distinct_dates.notes} | ${report.record_counts.notes_seed} | ${activeNotes.length} active, ${allNotes.length - activeNotes.length} archived including Oct 14 and Feb 18 |`,
  `| \`apps/messages\` | ${report.per_source_distinct_dates.messages} | ${report.record_counts.messages_seed} | ${Object.keys(threads).length} threads (${Object.entries(threads).map(([name, count]) => name + " " + count).join(", ")}) |`,
  '',
  '## Counting method',
  '',
  report.scope,
  `Run \`node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs\` from the repository root. The script loads ${report.total_records} records through Core using the delivered seeds, bindings, policies and Files bundle. It counts each Pacific calendar day once across all sources. Missing required or invalid timestamps stop the calculation. Dates at or after the cutoff are excluded and fail verification.`,
  '',
  '| Workspace input | Occurrence fields | SHA-256 |',
  '| --- | --- | --- |',
  ...Object.values(sources).map((s) => `| \`${s.file}\` | ${s.fields} | \`${s.sha256}\` |`),
  '',
  'The JSON report includes record IDs and exact dates by source. The package manifest also identifies the input assets, bindings and catalog.',
  '',
  '## Distinct dates by month',
  '',
  '| Month | Files | Mail | Notes | Messages | All apps | Folder activity only |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...monthly.map((m) => `| ${m.month} | ${m.files} | ${m.mail} | ${m.notes} | ${m.messages} | ${m.distinct} | ${m.folder_only} |`),
  '',
  `Of ${report.global_distinct_dates} dates, ${report.folder_only_dates} have only folder history. The other ${report.global_distinct_dates - report.folder_only_dates} include file activity, a note, mail or a team message.`,
  '',
  '## Representative records retrieved as the agent',
  '',
  'The script checks each returned ID and a content excerpt. For Files it follows the metadata lookup with a version 2 read.',
  '',
  '| Local date | Record | Query | What the record shows |',
  '| --- | --- | --- | --- |',
  ...representatives.map((s) => `| ${s.date} | \`${s.id}\` | \`${s.tool}(${JSON.stringify(s.args)})\` | ${s.summary} |`),
  '',
  '## Asset Budget & Safety Checks',
  '',
  `- **Seed assets:** ${report.asset_budget.seed_assets} / ${report.asset_budget.runtime_cap} (target ≤ ${report.asset_budget.max_seed_target}; **${report.asset_budget.remaining_agent_slots} slots free** for agent writes)`,
  `- **Decoded bytes:** ${report.asset_budget.total_decoded_bytes} B / ${report.asset_budget.runtime_bytes_cap} B (target < ${report.asset_budget.max_seed_bytes_target} B)`,
  ...Object.entries(report.checks).map(([k, v]) => `- \`${k}\`: **${v ? 'PASS' : 'FAIL'}**`),
  '',
].join('\n');
fs.writeFileSync(path.join(EVIDENCE_DIR, 'history-coverage.md'), md);

console.log(JSON.stringify({
  span: `${report.earliest_date}..${report.latest_date}`,
  global_distinct_dates: report.global_distinct_dates,
  per_source: report.per_source_distinct_dates,
  assets: `${assetCount}/64 (${totalAssetBytes} B)`,
  checks: report.checks,
}, null, 2));

if (!Object.values(report.checks).every(Boolean)) {
  console.error('Coverage check FAILED:', JSON.stringify(report.violations, null, 2));
  process.exit(1);
}
