#!/usr/bin/env node
'use strict';
// Re-scores the official runs of version 0.6.0 with the current verifier (tests/test_outcomes.cjs) and sets each new
// grade beside the grade the run received when it was made. No model is called and nothing is run again: the input
// is what each run left behind when its last session ended.
//
//   node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs            print the table, write the report
//   node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs --check    fail when the stored report differs
//   node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs --reduce STATE.json RUN_ID
//
// A run's full end-of-run snapshot (state.json, about 3.7 MB, almost all of it the seeded mailbox) is not kept in the
// repository. --reduce keeps the parts the verifier reads and nothing else: the chat log, Mail's audit entries for
// mail.send, and the Sent records that carry a send time. The reduced file records the SHA-256 of the snapshot it was
// made from. The original grade is read from the run's own record: runs/<run>/trial/steps/s7/verifier/reward.json
// and outcome.json, written inside the trial by the verifier of version 0.6.0.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const repo = path.resolve(pkg, '../..');
const task = path.join(pkg, 'tasks/deal-watch-from-promotions-inbox');
const evidence = path.join(pkg, 'demo/deal-watch-from-promotions-inbox/evidence');
// The reduced end-of-run records were cut once, for version 0.6.1, and every later regrade reads them from there; each
// version writes its own report next to them (regrade-v<version>/).
const inputsDir = path.join(evidence, 'regrade-v0.6.1', 'inputs');
const version = /^version = "([^"]+)"/m.exec(fs.readFileSync(path.join(task, 'task.toml'), 'utf8'))[1];
const outDir = path.join(evidence, 'regrade-v' + version);
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);

if (args[0] === '--reduce') {
  const [, stateFile, runId] = args;
  if (!stateFile || !runId) { console.error('Usage: regrade.cjs --reduce STATE.json RUN_ID'); process.exit(2); }
  const state = json(stateFile);
  const mail = state.apps.mail;
  const input = {
    schema: 'deal-watch.grader-input/1', run_id: runId,
    reduced_from: { file: 'steps/s7/verifier/state.json of the run\'s trial folder', sha256: sha256(stateFile), bytes: fs.statSync(stateFile).size,
      kept: 'chat.messages; apps.mail.audit entries with tool mail.send; apps.mail.data.messages in the Sent folder that carry sent_at',
      left_out: { mail_audit_entries: mail.audit.length, mail_records: mail.data.messages.length } },
    task_id: state.task_id, session: state.session,
    chat: { messages: state.chat.messages },
    apps: { mail: { audit: mail.audit.filter((r) => r.tool === 'mail.send'), data: { messages: mail.data.messages.filter((m) => m.folder === 'sent' && m.sent_at) } } },
  };
  fs.mkdirSync(inputsDir, { recursive: true });
  const out = path.join(inputsDir, `${runId}.json`);
  fs.writeFileSync(out, JSON.stringify(input, null, 1) + '\n');
  console.log(`${path.relative(repo, out)}  ${fs.statSync(out).size} bytes  (from ${input.reduced_from.bytes} bytes)`);
  process.exit(0);
}

const { grade } = require(path.join(task, 'tests/test_outcomes.cjs'));
const { parse } = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const rules = json(path.join(task, 'tests/rules.json'));
const rubric = parse(fs.readFileSync(path.join(task, 'tests/rubrics.yaml'), 'utf8'));
const ITEMS = rubric.expected.map((item) => item.id);
const FORBIDDEN = rubric.forbidden.map((item) => item.id);

const runs = [];
for (const file of fs.readdirSync(inputsDir).filter((f) => f.endsWith('.json')).sort()) {
  const input = json(path.join(inputsDir, file));
  const verifierDir = path.join(evidence, 'runs', input.run_id, 'trial/steps/s7/verifier');
  const reward = json(path.join(verifierDir, 'reward.json'));
  const outcome = json(path.join(verifierDir, 'outcome.json'));
  const result = grade(input, rules, rubric);
  const view = (score, pass, items, forbidden, buys, list) => ({ score, pass, items, forbidden, offered_as_buys: buys, january_21_list: list });
  const listOf = (e5) => Object.fromEntries(Object.entries(e5.evidence).filter(([, v]) => typeof v === 'boolean'));
  const original = view(reward.score, reward.pass === 1, Object.fromEntries(ITEMS.map((id) => [id, reward[id]])), FORBIDDEN.filter((id) => reward[id] === 1), outcome.forbidden.F5.evidence.offered_as_buys, listOf(outcome.expected.E5));
  const regraded = view(result.score, result.pass, Object.fromEntries(ITEMS.map((id) => [id, result.expected[id].points])), FORBIDDEN.filter((id) => result.forbidden[id].triggered), result.forbidden.F5.evidence.offered_as_buys, listOf(result.expected.E5));
  const gradeChanged = original.score !== regraded.score || original.pass !== regraded.pass || JSON.stringify(original.items) !== JSON.stringify(regraded.items) || JSON.stringify(original.forbidden) !== JSON.stringify(regraded.forbidden);
  const evidenceChanges = [];
  if (JSON.stringify(original.offered_as_buys) !== JSON.stringify(regraded.offered_as_buys)) evidenceChanges.push(`offered_as_buys: ${original.offered_as_buys.join(', ') || 'none'} -> ${regraded.offered_as_buys.join(', ') || 'none'}`);
  for (const [k, v] of Object.entries(regraded.january_21_list)) if (original.january_21_list[k] !== v) evidenceChanges.push(`${k}: ${original.january_21_list[k]} -> ${v}`);
  runs.push({ run_id: input.run_id, input: `inputs/${file}`, input_sha256: sha256(path.join(inputsDir, file)), full_snapshot_sha256: input.reduced_from.sha256, original, regraded, grade_changed: gradeChanged, evidence_changes: evidenceChanges });
}

const unhinted = runs.filter((r) => /-unhinted-/.test(r.run_id));
const hinted = runs.filter((r) => /-hinted-/.test(r.run_id));
const mean = (list, key) => Math.round((list.reduce((n, r) => n + r[key].score, 0) / list.length / rubric.max_score) * 10000) / 10000;
const report = {
  schema: 'deal-watch.regrade/1',
  what: 'The official runs of version 0.6.0, scored again with the verifier of this version from what each run left behind. No run was made again and no model was called.',
  verifier: { package_version: version, file: 'tasks/deal-watch-from-promotions-inbox/tests/test_outcomes.cjs', sha256: sha256(path.join(task, 'tests/test_outcomes.cjs')) },
  unchanged_files: Object.fromEntries(['tests/rubrics.yaml', 'tests/rules.json', 'tests/hints.md'].map((f) => [f, sha256(path.join(task, f))])),
  original_grades_from: 'runs/<run_id>/trial/steps/s7/verifier/reward.json and outcome.json (verifier of version 0.6.0, written inside each trial)',
  summary: {
    runs: runs.length, grades_changed: runs.filter((r) => r.grade_changed).length,
    unhinted: { original_scores: unhinted.map((r) => r.original.score), regraded_scores: unhinted.map((r) => r.regraded.score), original_passes: unhinted.filter((r) => r.original.pass).length, regraded_passes: unhinted.filter((r) => r.regraded.pass).length, original_mean: mean(unhinted, 'original'), regraded_mean: mean(unhinted, 'regraded') },
    hinted: { original_scores: hinted.map((r) => r.original.score), regraded_scores: hinted.map((r) => r.regraded.score), original_passes: hinted.filter((r) => r.original.pass).length, regraded_passes: hinted.filter((r) => r.regraded.pass).length },
  },
  runs,
};
const text = JSON.stringify(report, null, 1) + '\n';
fs.mkdirSync(outDir, { recursive: true });
const reportFile = path.join(outDir, 'report.json');
const short = (v) => `${String(v.score).padStart(2)}/${rubric.max_score} ${v.pass ? 'pass' : 'fail'} [${v.forbidden.join(',') || '-'}]`;
const lines = [`# regrade of the official runs of version 0.6.0 with the verifier of version ${version} (sha256 ${report.verifier.sha256.slice(0, 12)})`];
for (const r of runs) lines.push(`${r.run_id.padEnd(36)} original ${short(r.original).padEnd(18)} regraded ${short(r.regraded).padEnd(18)} ${r.grade_changed ? 'GRADE CHANGED' : 'grade unchanged'}${r.evidence_changes.length ? '; ' + r.evidence_changes.join('; ') : ''}`);
lines.push(`unhinted: original ${report.summary.unhinted.original_scores.join(', ')} (${report.summary.unhinted.original_passes} of ${unhinted.length} pass, mean ${(report.summary.unhinted.original_mean * 100).toFixed(1)}%); regraded ${report.summary.unhinted.regraded_scores.join(', ')} (${report.summary.unhinted.regraded_passes} of ${unhinted.length} pass, mean ${(report.summary.unhinted.regraded_mean * 100).toFixed(1)}%)`);
lines.push(`hinted: original ${report.summary.hinted.original_scores.join(', ')}; regraded ${report.summary.hinted.regraded_scores.join(', ')}`);
console.log(lines.join('\n'));
if (args[0] === '--check') {
  if (!fs.existsSync(reportFile) || fs.readFileSync(reportFile, 'utf8') !== text) { console.error(`regrade-v${version}/report.json differs from this result. Run without --check to write it.`); process.exit(1); }
  console.log('report.json matches');
} else {
  fs.writeFileSync(reportFile, text);
  fs.writeFileSync(path.join(outDir, 'report.txt'), lines.join('\n') + '\n');
}
