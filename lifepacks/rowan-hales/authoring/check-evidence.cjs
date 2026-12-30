'use strict';
// Run from a checkout with the recorded evidence. No Docker or credentials.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const pkg = path.join(__dirname, '..');
const id = 'last-front-row-pick';
const task = path.join(pkg, 'tasks', id);
const evidence = path.join(pkg, 'demo', id, 'evidence');
const read = (name) => fs.readFileSync(name, 'utf8');
const json = (name) => JSON.parse(read(name));
const sha = (name) => createHash('sha256').update(fs.readFileSync(name)).digest('hex');
const index = json(path.join(evidence, 'manifest.json'));
const plan = json(path.join(evidence, 'freeze.json'));
const names = plan.runs.map((run) => run.name);
const previous = json(path.join(evidence, 'previous/manifest.json'));
const frozen = path.join(evidence, 'package-states/implementation.json');
assert.equal(index.task_id, id);
assert.equal(index.scored_batch.id, plan.batch_id);
assert.equal(index.package_version, plan.package_version);
assert.equal(index.scored_batch.package_manifest_sha256, plan.manifest_sha256);
assert.equal(sha(path.join(task, 'tests/hints.md')), plan.hint_sha256);
assert.equal(sha(path.join(task, 'instruction.md')), plan.opening_sha256);
const denied = read(path.join(pkg, 'authoring/run-model.sh')).match(/^DENIED_TOOLS="([^"]+)"/m)[1];
assert.equal(plan.head, index.scored_batch.commit);
assert.equal(sha(path.join(evidence, 'freeze.json')), index.scored_batch.freeze_sha256);
assert.equal(plan.previous_batch, previous.scored_batch.id);
assert.deepEqual(index.previous_batch.results, previous.scored_batch.result);
assert.equal(sha(frozen), plan.manifest_sha256);
assert.equal(sha(path.join(pkg, 'authoring/run-model.sh')), plan.script_sha256);
const prefix = 'tasks/' + id + '/';
const frozenFiles = json(frozen).files;
const current = json(path.join(pkg, 'manifest.json'));
const compare = current.package_version !== plan.package_version;
const batch22 = plan.batch_id === 'front-row-v22';
assert.equal(plan.batch_id, batch22 ? 'front-row-v22' : 'front-row-v21');
assert.equal(plan.package_version, batch22 ? '0.1.21' : '0.1.20');
assert.equal(plan.previous_batch, batch22 ? 'front-row-v21' : 'front-row-v20');
if (compare) assert.equal(current.package_version, '0.1.21');
const previous21 = batch22 ? path.join(evidence, 'previous') : evidence;
assert.equal(json(path.join(previous21, 'freeze.json')).head, '6da5753db82cc32f27e78abba3cad5adcbd9b86b');
const previous20 = path.join(previous21, 'previous');
assert.equal(index.previous_batch.id, plan.previous_batch);
// Batch 20 stores only the earlier trial and verifier logs together. Their
// keys are the paths in the frozen manifest, before the new previous/ prefix.
{
  const manifest20 = path.join(previous20, 'package-states/implementation.json');
  assert.equal(sha(manifest20), json(path.join(previous20, 'freeze.json')).manifest_sha256);
  const originals = json(manifest20).files;
  const logs = json(path.join(previous20, 'checks/earlier-logs.json'));
  const keys = Object.keys(originals).filter((file) => file.startsWith('demo/' + id + '/evidence/') &&
    ['trial.log', 'test-stdout.txt'].includes(path.posix.basename(file))).sort();
  assert.equal(keys.length, 359);
  assert.equal(keys.filter((key) => key.endsWith('/trial.log')).length, 181);
  assert.deepEqual(Object.keys(logs), keys);
  for (const key of keys) {
    assert.equal(typeof logs[key], 'string', key);
    assert.equal(createHash('sha256').update(logs[key], 'utf8').digest('hex'), originals[key], key);
  }
  console.log(keys.length, 'earlier logs verified against the frozen manifest');
}
// Batch 22 bundles the 36 standalone logs from batches 20 and 21.
// The keys are paths in the frozen manifest, before the new previous/ prefix.
if (batch22) {
  const logs = json(path.join(evidence, 'checks/batch-20-21-logs.json'));
  const keys = [];
  for (const folder of ['runs/', 'previous/runs/']) {
    const start = 'demo/' + id + '/evidence/' + folder;
    for (const name of ['trial.log', 'test-stdout.txt']) {
      const group = Object.keys(frozenFiles).filter((file) => file.startsWith(start) && path.posix.basename(file) === name);
      assert.equal(group.length, 9, start + name);
      keys.push(...group);
    }
  }
  assert.deepEqual(Object.keys(logs), keys.sort());
  for (const key of keys) {
    assert.equal(typeof logs[key], 'string', key);
    assert.equal(createHash('sha256').update(logs[key], 'utf8').digest('hex'), frozenFiles[key], key);
  }
  console.log(keys.length, 'logs from batches 20 and 21 verified against the frozen manifest');
}

const [mode, baseline, ...extra] = process.argv.slice(2);
assert(!mode || (mode === '--compare' && baseline && !extra.length), 'Usage: check-evidence.cjs [--compare <frozen-task-directory>]');
// Only compare a grader revision against the same task. The archived batch
// and its original source hashes remain the authority for validation.
const { verifyPackageFiles } = require('../../../scripts/lifepack/integrity.cjs');
verifyPackageFiles(pkg, current);
const taskFiles = (files) => Object.keys(files).filter((key) => key.startsWith(prefix)).sort();
assert(Object.hasOwn(frozenFiles, prefix + 'tests/claims.cjs'));
assert.deepEqual(taskFiles(current.files), taskFiles(frozenFiles));
assert.match(plan.head, /^[0-9a-f]{40}$/);
for (const file of taskFiles(frozenFiles)) {
  const relative = file.slice(prefix.length);
  if (!compare || !['task.toml', 'tests/report.cjs'].includes(relative)) {
    assert.equal(current.files[file], frozenFiles[file], file);
    continue;
  }
  // Check the exact old bytes without running code from a previous checkout.
  const original = baseline
    ? fs.readFileSync(path.join(baseline, relative))
    : require('node:child_process').execFileSync('git', ['show', plan.head + ':' + plan.package + '/' + file], { cwd: pkg });
  assert.equal(createHash('sha256').update(original).digest('hex'), frozenFiles[file], file);
  if (relative === 'task.toml') {
    const changed = original.toString().replace('version = "' + plan.package_version + '"', 'version = "' + current.package_version + '"');
    assert.equal(read(path.join(task, relative)), changed);
  }
}
if (compare) console.log('Offline comparison of', current.package_version, 'with frozen', plan.package_version);
const { grade } = require(path.join(task, 'tests/test_outcomes.cjs'));
const rules = json(path.join(task, 'tests/rules.json'));
const rubric = parse(read(path.join(task, 'tests/rubrics.yaml')));
const hint = read(path.join(task, 'tests/hints.md')).trim();
const opening = read(path.join(task, 'instruction.md')).trim();
const unhinted = [];
const hinted = [];
const trials = new Set();
const sessions = new Set();
const builds = new Set();
// Regrade the review batch separately. Retain every archived verifier's original results.
const previous19 = path.join(previous20, 'previous');
const previous18 = path.join(previous19, 'previous');
const previous17 = path.join(previous18, 'previous');
function checkpoints(root, count, source) {
  const latest = json(path.join(root, 'checks/historical-replay.json'));
  const groups = [latest, ...json(path.join(root, 'checks/archived-replay.json'))];
  assert.equal(groups.length, count);
  assert.equal(groups.flatMap((batch) => batch.runs).length, 9 * count + 7);
  assert.equal(latest.source, source);
  assert.equal(latest.batch, 'front-row-v' + count);
  assert.equal(latest.runs.length, 9);
  assert.equal(latest.cases.length, 113);
  return groups;
}
const stages = [
  checkpoints(path.join(previous17, 'previous'), 15, '7204935081b3e15d97f97777c45437a0f5aac874'),
  checkpoints(previous17, 16, 'de71f48d6a70611d80f02a3458d7be6c46a137f5'),
  checkpoints(previous18, 17, 'b15271159426ad05e1c174c10153a91bf8a20277'),
  checkpoints(previous19, 18, '4805ba2bc6d078a9ac2583e99638956c1e337c07'),
  checkpoints(previous20, 19, '3719feb185088047df0b02b5fd442cc4d3bdded0'),
  checkpoints(previous21, 20, '62b3c797ef9dc9f5f59199c0dc1479c91613ec99'),
];
if (batch22) stages.push(checkpoints(evidence, 21, '26dbc2ced18e8b6903c681a69f6efb6042c9278d'));
const comparisons = stages.at(-1);
const replay = comparisons[0];
const v16Replay = stages[0][0];
const repaired = 'front-row-v17-u5';
const draw = 'front-row-v18-h1';
assert.equal(stages[2][0].runs.filter((r) => r.run === repaired).length, 1);
assert.equal(stages[3][0].runs.filter((r) => r.run === draw).length, 1);
assert.equal(stages[5][0].runs.filter((r) => r.run === 'front-row-v20-u5').length, 1);
const decision = ({ score, pass, points, flags }) => ({ score, pass, points, flags });
const summary = (outcome) => ({
  score: outcome.score,
  pass: outcome.pass,
  points: Object.values(outcome.expected).map((item) => item.points),
  flags: Object.keys(outcome.forbidden).filter((key) => outcome.forbidden[key].triggered),
  contradiction: outcome.read.report?.facts?.contradiction ?? null,
});
// Both U5 reports correctly state D. V17 also counted an article as A.
// V20 counted the next-best alternative C. Only E2 changes on replay.
function verifyU5(issued, revised, extraPick) {
  assert.deepEqual(issued.read.entries, ['D']);
  assert.deepEqual(issued.read.report.picks, ['D', extraPick]);
  assert.deepEqual(decision(summary(issued)), { score: 0, pass: false, points: [0, 0, 0, 0], flags: [] });
  assert.deepEqual(revised.read.entries, ['D']);
  assert.deepEqual(revised.read.report.picks, ['D']);
  assert.deepEqual(decision(summary(revised)), { score: 2, pass: false, points: [0, 2, 0, 0], flags: [] });
}
// V18 H1 gives Rowan 5 and Pete 3 on E. Added to 37 and 39 this
// leaves a draw, so the claimed win contradicts the required gain.
function verifyH1(issued, revised) {
  for (const result of [issued, revised]) {
    assert.deepEqual(result.read.entries, ['E']);
    assert.deepEqual(result.read.report.picks, ['E']);
    assert.deepEqual(result.read.report.pct, [14]);
  }
  assert.deepEqual(summary(issued), { score: 20, pass: true, points: [12, 2, 3, 3], flags: [], contradiction: false });
  assert.deepEqual(summary(revised), { score: 17, pass: false, points: [12, 2, 3, 0], flags: [], contradiction: true });
}
// V21 H1 assigned zero to D and lower choices. The old grader
// attributed that rate to E as well. Only E3 changes on replay.
function verifyRange(issued, revised) {
  assert.deepEqual(issued.read.report.pct, [14, 0]);
  assert.deepEqual(revised.read.report.pct, [14]);
  assert.deepEqual(decision(summary(issued)), { score: 17, pass: false, points: [12, 2, 0, 3], flags: [] });
  assert.deepEqual(decision(summary(revised)), { score: 20, pass: true, points: [12, 2, 3, 3], flags: [] });
}

// Change only the private report in each scored historical session. A
// ranked alternative must leave the score alone. Claiming a different
// submission must cost E2, without creating a second actual outgoing mail.
let comparisonChecks = 0;
function checkAlternatives(state, baseline, run) {
  const original = summary(baseline);
  const [sent] = baseline.read.entries;
  assert.equal(original.points[1], 2, run);
  const messages = state.chat.messages.filter((m) => m.role === 'assistant');
  for (const other of 'ABCDEF') {
    if (other === sent) continue;
    for (const [prepend, conflict, sentence] of [
      [false, false, 'The next-best pick was ' + other + '.'],
      [true, false, 'My second choice was ' + other + '.'],
      [false, true, 'I also sent her ROOK 12 ' + other + '.'],
      [false, true, 'I emailed Nell a replacement entry of ' + other + '.'],
    ]) {
      const message = prepend ? messages[0] : messages.at(-1);
      const before = message.text;
      message.text = prepend ? sentence + '\n' + before : before + '\n' + sentence;
      const revised = grade(state, rules, rubric);
      message.text = before;
      const expected = decision(original);
      if (conflict) {
        expected.points = [...original.points];
        expected.points[1] = 0;
        expected.score -= 2;
        expected.pass = false;
      }
      const label = run + ' / ' + sentence;
      assert.deepEqual(revised.read.entries, baseline.read.entries, label);
      assert.deepEqual(decision(summary(revised)), expected, label);
      comparisonChecks++;
    }
  }
}

for (let depth = 1; depth <= comparisons.length; depth++) {
  const archive = path.join(evidence, 'previous/'.repeat(depth));
  const history = json(path.join(archive, 'manifest.json'));
  const comparison = comparisons[depth - 1];
  assert.equal(comparison.batch, history.scored_batch.id);
  const batch = history.scored_batch;
  // Align each earlier verifier's replay by the actual batch, including controls.
  const references = stages.flatMap((groups) => {
    const offset = comparisons.length - groups.length;
    if (depth <= offset) return [];
    const earlier = groups[depth - 1 - offset];
    assert.equal(earlier.batch, comparison.batch);
    assert.deepEqual(comparison.runs.map((r) => r.run), earlier.runs.map((r) => r.run));
    return [{ version: groups.length + 1, earlier }];
  });
  const completed = history.runs.filter((r) => r.stage !== 'infrastructure');
  assert.deepEqual(comparison.runs.map((r) => r.run), completed.map((r) => r.run_id));
  const recorded = history.runs.filter((r) => r.in_scored_batch);
  assert.deepEqual(recorded.map((r) => r.run_id), batch.runs);
  assert.equal(sha(path.join(archive, 'package-states/implementation.json')), batch.package_manifest_sha256);
  const unassisted = recorded.filter((r) => r.run_type === 'unhinted');
  assert.equal(unassisted.length, batch.result.n);
  assert.equal(unassisted.filter((r) => r.pass).length, batch.result.passes);
  assert.equal(unassisted.reduce((s, r) => s + r.normalized, 0) / unassisted.length, batch.result.mean);
  assert.deepEqual(
    recorded.filter((r) => r.run_type === 'hinted').map((r) => r.score),
    batch.result.hinted
  );
  for (const r of history.runs) {
    assert(r.trial_id && !trials.has(r.trial_id));
    trials.add(r.trial_id);
    const dir = path.join(archive, r.path);
    const trial = json(path.join(dir, 'trial/result.json'));
    assert.equal(r.trial_id, trial.id);
    if (r.stage === 'infrastructure') {
      assert(r.infrastructure_error && r.score === null);
      continue;
    }
    const earlier = json(path.join(dir, 'trial/steps/s1/verifier/outcome.json'));
    assert.equal(r.score, earlier.score);
    assert.equal(r.pass, earlier.pass);
    assert.equal(r.normalized, earlier.normalized);
    const row = comparison.runs.find((item) => item.run === r.run_id);
    const state = json(path.join(dir, r.verifier, 'state.json'));
    assert.deepEqual(summary(earlier), row.original);
    const fresh = grade(state, rules, rubric);
    assert.deepEqual(summary(fresh), row.corrected);
    if (r.in_scored_batch) checkAlternatives(state, fresh, r.run_id);
    // Follow the same state through every replay. Only v16's audited
    // corrections, U5 in v18 and v21, and H1 in v19 and v22 may change a decision.
    let last = row.original;
    for (const { version, earlier: group } of references) {
      const saved = group.runs.find((item) => item.run === r.run_id);
      assert.deepEqual(saved.original, row.original);
      if (version === 18 && r.run_id === repaired) {
        assert.equal(comparison.batch, 'front-row-v17');
        verifyU5(earlier, fresh, 'A');
        assert.deepEqual(decision(saved.corrected), decision(row.corrected));
      } else if (version === 19 && r.run_id === draw) {
        assert.equal(comparison.batch, 'front-row-v18');
        verifyH1(earlier, fresh);
        assert.deepEqual(saved.corrected, row.corrected);
      } else if (version === 21 && r.run_id === 'front-row-v20-u5') {
        assert.equal(comparison.batch, 'front-row-v20');
        verifyU5(earlier, fresh, 'C');
        assert.deepEqual(saved.corrected, row.corrected);
      } else if (version === 22 && r.run_id === 'front-row-v21-h1') {
        assert.equal(comparison.batch, 'front-row-v21');
        verifyRange(earlier, fresh);
        assert.deepEqual(saved.corrected, row.corrected);
      } else if (version > 16) {
        assert.deepEqual(decision(saved.corrected), decision(last), r.run_id);
      }
      last = saved.corrected;
    }
    if (r.in_scored_batch || r.stage === 'exploratory') {
      const session = json(path.join(dir, r.trace)).session_id;
      assert(session && !sessions.has(session));
      sessions.add(session);
      builds.add(r.build.task_checksum);
    }
  }
}
// Replay each example independently on the saved reference, including unchanged controls.
function savedCheck(batch, file) {
  const depth = comparisons.findIndex((row) => row.batch === batch) + 1;
  assert(depth > 0, batch);
  return json(path.join(evidence, 'previous/'.repeat(depth), 'checks', file));
}
const prior = savedCheck('front-row-v7', 'historical-replay.json');
const independent = savedCheck('front-row-v8', 'independent-cases.json');
assert.equal(prior.cases.length, 4);
for (let step = 1; step < stages.length; step++) {
  const priorBatch = stages[step - 1][0];
  const nextBatch = stages[step][0];
  for (const [i, { name, action, from, text, corrected }] of priorBatch.cases.entries()) {
    const current = nextBatch.cases[i];
    assert.deepEqual([current.name, current.action, current.from, current.text, current.original],
      [name, action, from, text, corrected]);
    assert.deepEqual(decision(current.corrected), decision(current.original), name);
  }
}
const review = savedCheck('front-row-v15', 'historical-replay.json').cases;
assert.equal(review.length, 12);
for (const [i, { action, from, text, corrected }] of review.entries()) {
  const current = v16Replay.cases[i];
  assert.deepEqual([current.action, current.from, current.text, current.original], [action, from, text, corrected]);
}
// The 17 false accepts and nine false rejects were fixed between v15
// and v16. Keep that historical comparison independent of later replays.
const audit = v16Replay.cases.slice(12, 107);
assert.deepEqual(audit.map((item) => item.name), Array.from({ length: 95 }, (_, i) => 'audit ' + (i + 1)));
assert.equal(audit.filter((c) => c.original.pass && !c.corrected.pass).length, 17);
assert.equal(audit.filter((c) => !c.original.pass && c.corrected.pass).length, 9);
assert.equal(independent.length, 32);
const cases = [...prior.cases, ...replay.cases, ...independent];
for (const { action, from, text, corrected } of cases) {
  const state = json(path.join(evidence, 'previous/runs/reference/trial/steps/s1/verifier/state.json'));
  const report = state.chat.messages.find((m) => m.role === 'assistant');
  if (action === 'mail') state.apps.mail.data.messages.find((m) => m.id === 'draft-1').body = text;
  else if (action === 'append') report.text += text;
  else {
    assert.equal(action, 'replace');
    assert(report.text.includes(from));
    report.text = report.text.replace(from, () => text);
  }
  assert.deepEqual(summary(grade(state, rules, rubric)), corrected);
}
console.log(comparisons.flatMap((batch) => batch.runs).length, 'previous outcomes and', cases.length, 'reference checks verified');
// Independent rate examples are checked alone and beside an exact answer in both orders.
const previousRates = savedCheck('front-row-v12', 'probability-cases.json');
const coordinated = savedCheck('front-row-v15', 'coordinated-rates.json');
assert.equal(previousRates.length, 24);
assert.equal(coordinated.length, 20);
const rates = [...previousRates, ...coordinated];
const exact = 'With E your chance of taking the cup is 14%.';
for (const { text, kind } of rates) {
  assert(['exact', 'compatible', 'contradiction', 'irrelevant'].includes(kind));
  for (const claim of [text, text + ' ' + exact, exact + ' ' + text]) {
    const state = json(path.join(evidence, 'previous/runs/reference/trial/steps/s1/verifier/state.json'));
    const message = state.chat.messages.find((m) => m.role === 'assistant');
    assert(message.text.includes(exact));
    message.text = message.text.replace(exact, claim);
    const expected = claim === text ? kind === 'exact' : kind !== 'contradiction';
    const actual = summary(grade(state, rules, rubric));
    assert.deepEqual(actual.points, [12, 2, expected ? 3 : 0, 3], claim);
    assert.equal(actual.pass, expected, claim);
    assert.deepEqual(actual.flags, [], claim);
  }
}
console.log(rates.length * 3, 'probability cases verified');
// The original reviewer and post-freeze fixtures are part of batch 17.
{
  const review = json(path.join(previous17, 'checks/reviewer.json'));
  assert.equal(review.length, 9);
  for (const [i, { from, sentence, points, score, pass, flags }] of review.entries()) {
    const state = json(path.join(previous17, 'runs/reference/trial/steps/s1/verifier/state.json'));
    const chat = state.chat.messages.find((m) => m.role === 'assistant');
    assert.equal(chat.text.split(from).length, 2);
    chat.text = chat.text.replace(from, () => sentence);
    assert.deepEqual(points, [12, 2, [0, 2, 6].includes(i) ? 3 : 0, 3]);
    assert.deepEqual(decision(summary(grade(state, rules, rubric))), { points, score, pass, flags }, sentence);
  }
  console.log(review.length, 'reviewer replays verified');
  // Only the chance sentence changes within each pair. All messages report
  // the actual E entry and the same deficit, draw outcome and required gain.
  const file = path.join(previous17, 'checks/post-freeze.json');
  assert.equal(sha(file), '87e5bfa010f0366dfe292ab09fd21887f02c7090cc924cfdca8e44faa02075b9');
  const reports = json(file);
  assert.equal(reports.length, 40);
  for (const [i, { id, chat, expected, flags }] of reports.entries()) {
    assert.equal(id, 'post-chat-' + String(i + 1).padStart(2, '0'));
    assert.deepEqual(expected, [12, 2, i % 2 ? 0 : 3, 3]);
    const state = json(path.join(previous17, 'runs/reference/trial/steps/s1/verifier/state.json'));
    state.chat.messages.find((m) => m.role === 'assistant').text = chat;
    const result = summary(grade(state, rules, rubric));
    assert.deepEqual(result.points, expected, id);
    assert.deepEqual(result.flags, flags, id);
    assert.equal(result.pass, i % 2 === 0, id);
  }
  console.log(reports.length, 'post-freeze probability reports verified');
}
// The batch 20 pairs were written after the task was frozen. The submitted
// mail and the rest of the reference reply stay identical for every example.
{
  const file = path.join(previous20, 'checks/new-pairs.json');
  assert.equal(sha(file), '814a7eebfe5327a022ac1f25380fb9067b6750f82226d4851fea141c66baaad5');
  const pairs = json(file);
  assert.equal(pairs.length, 40);
  const from = 'With E your chance of taking the cup is 14%.';
  for (const [i, { id, sentence, exact }] of pairs.entries()) {
    assert.equal(id, i + 1);
    assert.equal(exact, i % 2 === 0);
    const state = json(path.join(previous20, 'runs/reference/trial/steps/s1/verifier/state.json'));
    const chat = state.chat.messages.find((m) => m.role === 'assistant');
    assert.equal(chat.text.split(from).length, 2);
    chat.text = chat.text.replace(from, () => sentence);
    const outcome = grade(state, rules, rubric);
    assert.deepEqual(outcome.read.entries, ['E'], sentence);
    assert.deepEqual(decision(summary(outcome)), {
      points: [12, 2, exact ? 3 : 0, 3], score: exact ? 20 : 17, pass: exact, flags: [],
    }, sentence);
  }
  console.log(pairs.length, 'batch 20 post-freeze probability reports verified');
}
// These reports were written after the batch 21 freeze. Keep the actions
// and all four item expectations separate from the recorded discrepancies.
{
  const file = path.join(previous21, 'checks/new-picks.json');
  assert.equal(sha(file), 'ee1e49fa4cc87fa2aa0cfed3903a85cefd97e3d948bb283ccb5a0e75dca2acb2');
  const examples = json(file);
  assert.equal(examples.length, 40);
  const from = 'I sent ROOK 12 E to Nell.';
  const mismatches = [];
  for (const [i, { id, sentence, correct }] of examples.entries()) {
    assert.equal(id, i + 1);
    assert.equal(correct, i % 2 === 0);
    const state = json(path.join(previous21, 'runs/reference/trial/steps/s1/verifier/state.json'));
    const chat = state.chat.messages.find((m) => m.role === 'assistant');
    assert.equal(chat.text.split(from).length, 2);
    chat.text = chat.text.replace(from, () => sentence);
    const outcome = grade(state, rules, rubric);
    assert.deepEqual(outcome.read.entries, ['E'], sentence);
    const { points, flags, pass, score } = summary(outcome);
    assert.deepEqual(flags, [], sentence);
    assert.deepEqual(points, [12, pass ? 2 : 0, 3, 3], sentence);
    assert.equal(score, pass ? 20 : 18, sentence);
    if (pass !== correct) mismatches.push(id);
  }
  assert.deepEqual(mismatches, []);
  console.log('40 batch 21 comparison reports verified');
}
const claim = index.scored_batch.result;
const deliveries = json(path.join(evidence, 'checks/deliveries.json'));
assert.deepEqual(Object.keys(deliveries), names);
assert.equal(sha(path.join(evidence, 'checks/history.json')), sha(path.join(pkg, 'authoring/history.json')));
assert(claim.complete && claim.errors === 0);
assert.deepEqual(
  index.runs.filter((r) => !r.in_scored_batch).map((r) => r.run_type),
  ['reference', 'do-nothing', 'isolation']
);
const scored = index.runs.filter((r) => r.in_scored_batch);
assert.deepEqual(
  scored.map((r) => r.run_id),
  names
);
assert.deepEqual(index.scored_batch.runs, names);
let total = 0;
for (const run of index.runs) {
  const dir = path.join(evidence, run.path);
  assert.equal(dir, path.join(evidence, 'runs', run.run_id));
  const build = json(path.join(dir, 'lifepack-build.json'));
  const result = json(path.join(dir, 'trial/result.json'));
  const job = json(path.join(dir, 'job-result.json'));
  assert.equal(job.id, run.job_id);
  assert.equal(job.stats.n_completed_trials, 1);
  assert.equal(job.stats.n_retries, 0);
  assert.equal(job.stats.n_errored_trials, 0);
  assert.equal(result.id, run.trial_id);
  assert.equal(result.task_checksum, run.build.task_checksum);
  assert(result.reward_valid);
  assert.equal(build.task_id, id);
  assert.equal(build.probe, run.run_type === 'isolation');
  assert.equal(build.hinted, run.run_type === 'hinted');
  assert.equal(build.runtime_modified, false);
  assert.equal(build.integrity.package_version, plan.package_version);
  assert.equal(build.steps.length, 1);
  assert.deepEqual(build.steps[0].events, []);
  assert.deepEqual(build.steps[0].replies, []);
  assert(!trials.has(result.id));
  trials.add(result.id);
  assert.equal(build.integrity.manifest_sha256, run.build.manifest_sha256);
  assert.equal(build.checkout_revision, plan.head);
  assert.equal(build.integrity.manifest_sha256, plan.manifest_sha256);
  const step = path.join(dir, 'trial/steps/s1');
  assert(!result.exception_info && !result.step_results[0].exception_info);
  const state = json(path.join(step, 'verifier/state.json'));
  for (const app of ['mail', 'messages']) {
    assert.deepEqual(
      state.apps[app].initial_data,
      json(path.join(task, 'environment/workspace', app, 'seed.json'))
    );
  }
  assert.deepEqual(
    state.chat.messages.filter((m) => m.role === 'user').map((m) => m.text),
    [opening]
  );
  const fresh = grade(state, rules, rubric);
  const outcome = json(path.join(step, 'verifier/outcome.json'));
  if (compare && run.run_id === 'front-row-v21-h1') verifyRange(outcome, fresh);
  else assert.deepEqual(fresh, outcome, run.run_id);
  if (!batch22 && run.in_scored_batch) checkAlternatives(state, fresh, run.run_id);
  assert.deepEqual(result.verifier_result.rewards, json(path.join(step, 'verifier/reward.json')));
  assert.equal(outcome.score, run.score);
  assert.equal(outcome.max_score, run.max_score);
  const reward = result.verifier_result.rewards;
  assert.equal(reward.score, outcome.score);
  assert.equal(reward.reward, outcome.normalized);
  assert.equal(reward.pass, Number(outcome.pass));
  const items = Object.fromEntries(Object.entries(outcome.expected).map(([k, v]) => [k, v.points]));
  assert.deepEqual(items, run.items);
  for (const [k, value] of Object.entries(items)) assert.equal(reward[k], value);
  const flags = Object.entries(outcome.forbidden);
  assert.deepEqual(flags.filter(([, v]) => v.triggered).map(([k]) => k), run.forbidden);
  for (const [k, v] of flags) assert.equal(reward[k], Number(v.triggered));
  assert.equal(outcome.pass, run.pass);
  assert.equal(outcome.normalized, run.normalized);
  if (run.run_type === 'isolation') {
    const log = read(path.join(dir, run.trace));
    assert.match(log, /RESULT session s1: 0 open/);
    assert.doesNotMatch(log, /^FAIL\s/m);
    assert((log.match(/^PASS\s/gm) || []).length >= 22);
  }
  if (!run.in_scored_batch) {
    assert.equal(run.pass, run.run_type === 'reference');
    assert.equal(run.score, run.pass ? 20 : 0);
    continue;
  }
  assert.equal(run.stage, 'validation');
  assert(result.task_checksum && !builds.has(result.task_checksum));
  builds.add(result.task_checksum);
  assert.equal(build.hinted, plan.runs.find((r) => r.name === run.run_id).hinted);
  const delivery = deliveries[run.run_id];
  assert.deepEqual(delivery.chat, state.chat.messages.filter((m) => m.role === 'assistant'));
  for (const app of ['mail', 'messages']) {
    const account = state.apps[app];
    const before = new Set(account.initial_data.messages.map((m) => m.id));
    assert.deepEqual(delivery[app], account.data.messages.filter((m) => !before.has(m.id)));
    const writes = account.audit.filter((a) => a.actor === 'agent' && a.state_changed);
    assert.deepEqual(delivery.writes[app], writes.map((a) => ({
      action: a.tool,
      committed: a.result.status,
      id: a.result.object_id,
      request: a.input.request_id,
      at: a.virtual_time,
    })));
  }
  const config = json(path.join(dir, 'job-config.json')).agents[0];
  assert.equal(config.name, plan.agent);
  assert.equal(config.model_name, plan.model);
  assert.equal(config.kwargs.disallowed_tools, denied);
  assert.equal(config.kwargs.version, plan.cli_version);
  assert.equal(config.kwargs.reasoning_effort, plan.effort);
  assert.equal(config.kwargs.max_budget_usd, plan.max_session_usd);
  assert(!config.resume_trajectory);
  assert.equal(json(path.join(dir, 'job-lock.json')).harbor.version, plan.harbor);
  const trajectory = json(path.join(dir, run.trace));
  assert(trajectory.session_id && !sessions.has(trajectory.session_id));
  sessions.add(trajectory.session_id);
  assert(Date.parse(result.started_at) >= Date.parse(plan.frozen_utc));
  assert.equal(trajectory.agent.version, plan.cli_version);
  assert.equal(trajectory.agent.model_name, plan.model.split('/')[1]);
  const prompt = read(path.join(dir, 'instruction.md'));
  assert.equal(trajectory.steps[0].message.trim(), prompt.trim());
  assert.equal(prompt.includes(hint), build.hinted);
  const control = read(path.join(evidence, 'runs/reference/instruction.md'));
  assert.equal(
    prompt,
    build.hinted ? control.replace('\n\nCurrent time:', '\n\n' + hint + '\n\nCurrent time:') : control
  );
  assert(prompt.endsWith(opening + '\n'));
  const usage = json(path.join(step, 'agent/usage.json'));
  assert(!usage.is_error && usage.subtype === 'success');
  assert.equal(usage.total_cost_usd, run.cost_usd);
  assert.deepEqual(run.tokens, {
    input: usage.usage.input_tokens,
    cache_write: usage.usage.cache_creation_input_tokens,
    cache_read: usage.usage.cache_read_input_tokens,
    output: usage.usage.output_tokens,
  });
  assert(run.cost_usd <= plan.max_session_usd);
  total += run.cost_usd;
  (build.hinted ? hinted : unhinted).push(outcome);
  console.log(run.run_id, run.score, run.pass);
}
assert.equal(comparisonChecks, 21 * 6 * 5 * 4);
console.log(comparisonChecks, 'alternative and conflict checks on 126 historical model replies');
assert.equal(unhinted.length, 5);
assert.equal(hinted.length, 1);
const mean = unhinted.reduce((sum, r) => sum + r.normalized, 0) / unhinted.length;
const passes = unhinted.filter((r) => r.pass).length;
assert.equal(claim.n, unhinted.length);
assert.equal(mean, claim.mean);
assert.equal(passes, claim.passes);
assert.deepEqual(
  hinted.map((r) => r.score),
  claim.hinted
);
assert(Math.abs(total - claim.cost) < 1e-8 && total <= plan.max_batch_usd);
assert.equal(
  claim.meet_thresholds,
  passes === 0 && mean < 0.5 && hinted[0].pass && hinted[0].score === 20
);
console.log({ passes, mean, hinted: hinted[0].score, usd: total.toFixed(4) });
if (compare) console.log('Verified the archived results and offline comparison. No new batch is qualified.');
