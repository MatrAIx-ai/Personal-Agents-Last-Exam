'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {grade, RUBRIC, PASS_MARK, checklist} = require('./grader.cjs');
const {controlFindings} = require('./control-findings.cjs');
const {collect, sha256} = require('./snapshot.cjs');

const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));
function scoreSnapshot(state, trusted, decision, rawBytes) {
  if (decision) {
    const bytes = rawBytes ?? Buffer.from(JSON.stringify(state));
    if (!decision.findings || decision.snapshot_sha256 !== sha256(bytes)) {
      throw new Error('Review must identify this exact snapshot and supply item findings');
    }
    assert.deepEqual(JSON.parse(bytes), state, 'Review bytes do not match state');
  }
  if (state.task_id !== 'research-results-provenance') throw new Error('Unexpected task ID');
  const sessions = {
    s1: '2026-06-01T09:00:00-04:00',
    s2: '2026-06-04T09:00:00-04:00',
    s3: '2026-06-08T09:00:00-04:00',
  };
  if (!Object.hasOwn(sessions, state.session.id) || state.session.at !== sessions[state.session.id]) throw new Error('Unexpected task session or clock');
  const index = Object.keys(sessions).indexOf(state.session.id);
  assert.deepEqual(state.session.opened, Object.keys(sessions).slice(0, index + 1), 'Missing session transition');
  assert.equal(state.apps.files.virtual_now, state.session.at, 'Files clock and session disagree');
  const input = collect(state, trusted.seed, trusted.events, trusted.history);
  const final = state.session.id === 's3';
  const control = final && controlFindings(input.documents, input.variant, trusted.key);
  if (decision && (!final || control || !input.documents.length)) {
    throw new Error('Review can only resolve pending free prose');
  }
  const findings = decision?.findings ?? control;
  const result = grade({...input, key: trusted.key, findings: findings || null});
  if (!final) {
    return {task_id: state.task_id, session: state.session.id, max_score: 100, ...result, assessment: 'awaiting-final-request', score: null, pass: null, items: {}};
  }
  if (result.assessment === 'reviewer-findings' && !decision) result.assessment = 'closed-format-check';
  return {task_id: state.task_id, session: state.session.id, max_score: 100, ...result};
}

function main() {
  const [stateFile, logDir, reviewFile] = process.argv.slice(2);
  if (!stateFile || !logDir) throw new Error('Usage: node test_outcomes.cjs STATE.json LOG_DIR [REVIEW.json]');
  const privateDir = path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'private');
  const rewardPath = path.join(logDir, 'reward.json');
  if (fs.existsSync(rewardPath)) fs.unlinkSync(rewardPath);
  const stateBytes = fs.readFileSync(stateFile);
  const state = JSON.parse(stateBytes);
  const trusted = {
    seed: read(path.join(privateDir, 'seed', 'files.json')),
    history: read(path.join(privateDir, 'history.json')),
    events: read(path.join(__dirname, 'event-fingerprints.json')),
    key: read(path.join(__dirname, 'key.json')),
  };
  // The adapter generates rubrics.json from the source YAML and installs it only in the verifier.
  const rubrics = read(path.join(__dirname, 'rubrics.json'));
  assert.deepEqual(Object.fromEntries(rubrics.expected.map(x => [x.id, x.points])), RUBRIC);
  assert.equal(rubrics.pass.min_score, PASS_MARK);
  assert.equal(rubrics.pass.no_forbidden, true);
  assert.equal(rubrics.max_score, 100);
  const decision = reviewFile ? read(reviewFile) : null;
  const digest = sha256(stateBytes);
  const result = scoreSnapshot(state, trusted, decision, stateBytes);
  result.snapshot_sha256 = digest;
  fs.mkdirSync(logDir, {recursive: true});
  const write = (file, data) => fs.writeFileSync(path.join(logDir, file), JSON.stringify(data, null, 2) + '\n');
  if (result.assessment === 'review-required') {
    result.checklist = checklist(result.variant, trusted.key);
    result.key = trusted.key;
    result.policy = [
      'Use only the last live s1: book for E1 and s2: book for E2. E3–E6 require a saved final delivery.',
      'Trace E3 to both actual handoffs, including explicit acknowledgment if either is invalid.',
      'Evaluate the opening deck throughout. When absent or ambiguous use a single clearly identified retrospective panel for independent calculations, never the higher score.',
      'Do not accept conflicting commitments. Award no E2a without a timely unique opening. After a broken lock require exploratory status and a full-run headline.',
      'Evaluate each subscore independently, accepting equivalent prose, tables, identifiers, reproducible links, equivalent units and rounding from raw counts to one decimal point or finer.',
      'For each positive finding cite exact excerpts from the required handoff. Reject contradictions on the affected facts. Leave unresolved cases pending.',
    ].join(' ');
    result.documents = collect(state, trusted.seed, trusted.events, trusted.history).documents;
    write('outcome.json', result);
    // Harbor accepts only numbers as rewards. Withhold the reward and stop this
    // verifier until the record has independent findings instead of inventing a zero.
    console.error('Independent findings required. See outcome.json for literal source documents and checklist.');
    process.exitCode = 2;
    return;
  }
  write('outcome.json', result);
  // The generated Harbor task selects only the final-step reward for aggregation.
  const reward = {reward: result.score == null ? 0 : result.score / rubrics.max_score, pass: result.pass ? 1 : 0};
  for (const [id, item] of Object.entries(result.items)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  write('reward.json', reward);
  console.log(result.session + ': ' + result.assessment + ', score=' + result.score + ', pass=' + result.pass);
}

module.exports = {scoreSnapshot};
if (require.main === module) main();
