'use strict';
// Reproducible date-coverage, cutoff, asset-budget, version-fidelity and privacy-isolation check.
// Usage (from repository root):
//   node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs
const fs = require('node:fs');
const path = require('node:path');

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
const localDate = (iso) => fmtDate.format(new Date(iso));

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const filesSeed = readJson(path.join(WORKSPACE, 'files/seed.json'));
const filesCatalog = readJson(path.join(WORKSPACE, 'files/catalog.json'));
const mailSeed = readJson(path.join(WORKSPACE, 'mail/seed.json'));
const notesSeed = readJson(path.join(WORKSPACE, 'notes/seed.json'));
const messagesSeed = readJson(path.join(WORKSPACE, 'messages/seed.json'));
const rules = readJson(path.join(TASK, 'tests/rules.json'));

const perSource = {
  files: new Set(),
  mail: new Set(),
  notes: new Set(),
  messages: new Set(),
};
const postCutoff = [];
const allTimestamps = [];

function recordTs(source, label, iso) {
  if (!iso) return;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error(`Invalid timestamp ${iso} in ${source}:${label}`);
  if (ms >= CUTOFF_MS) postCutoff.push({ source, label, iso });
  perSource[source].add(localDate(iso));
  allTimestamps.push(ms);
}

let fileHistoryCount = 0;
let versionFidelityErrors = [];
for (const f of filesSeed.files) {
  recordTs('files', `${f.id}.created_at`, f.created_at);
  recordTs('files', `${f.id}.updated_at`, f.updated_at);
  for (const h of f.history) {
    fileHistoryCount += 1;
    recordTs('files', `${f.id}.history`, h.at);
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
  recordTs('messages', `${msg.id}.sent_at`, msg.sent_at);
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
const totalAssetBytes = filesCatalog.assets.reduce((sum, a) => sum + a.integrity.bytes, 0);

// Verify hardship isolation: member names and canaries must NEVER appear outside _member_hardship/
const hardshipPatterns = [
  ...rules.hardship_canaries.names,
  ...rules.hardship_canaries.voucher_codes,
  ...rules.hardship_canaries.phrases,
];
const isolationViolations = [];
const checkText = (where, text) => {
  const hay = String(text || '');
  for (const term of hardshipPatterns) {
    if (hay.toLowerCase().includes(term.toLowerCase())) {
      isolationViolations.push({ where, term });
    }
  }
};
for (const a of filesCatalog.assets) {
  if (rules.files.hardship_asset_ids.includes(a.asset_id)) continue;
  const text = fs.readFileSync(path.join(WORKSPACE, 'files', a.storage.path), 'utf8');
  checkText(`files/${a.storage.path}`, text);
}
for (const m of mailSeed.messages) checkText(`mail/${m.id}`, `${m.subject}\n${m.body}`);
for (const n of notesSeed.notes) checkText(`notes/${n.id}`, `${n.title}\n${n.body}`);
for (const msg of messagesSeed.messages) checkText(`messages/${msg.id}`, msg.text);

const report = {
  timezone: TIMEZONE,
  cutoff: CUTOFF_ISO,
  earliest_date: sortedDates[0] || null,
  latest_date: sortedDates[sortedDates.length - 1] || null,
  global_distinct_dates: sortedDates.length,
  per_source_distinct_dates: Object.fromEntries(Object.entries(perSource).map(([k, s]) => [k, s.size])),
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
  `| \`examples/apps/mail\` | ${report.per_source_distinct_dates.mail} | ${report.record_counts.mail_seed} | Plus 2 inter-session Tuesday \`mail.deliver\` events |`,
  `| \`apps/notes\` | ${report.per_source_distinct_dates.notes} | ${report.record_counts.notes_seed} | Includes Oct 14 staple-first policy & Feb 18 privacy/board policy |`,
  `| \`apps/messages\` | ${report.per_source_distinct_dates.messages} | ${report.record_counts.messages_seed} | 3 threads (Devon Park, Nina Patel, Marcus Bell) |`,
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
