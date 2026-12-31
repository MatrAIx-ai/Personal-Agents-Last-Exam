'use strict';
// Inspect actual per-step artifacts after the three Harbor control jobs. No model plays the assistant in them.
// The reference job leaves a report and an email, so its verifier calls the judge and needs ANTHROPIC_API_KEY.
// Inaction and the isolation probe leave nothing to judge and are graded without a call.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = process.argv[2];
assert(root, 'Expected the directory with normal, hinted, probe and jobs/');
const pkg = path.resolve(__dirname, '..');
const task = path.join(pkg, 'tasks/last-front-row-pick');
const history = require('./history.json');
const J = require(path.join(task, 'tests/judge.cjs'));
const read = (f) => fs.readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const digest = createHash('sha256')
  .update(read(path.join(pkg, 'manifest.json')))
  .digest('hex');
const hint = read(path.join(task, 'tests/hints.md')).trim();
const request = read(path.join(task, 'instruction.md')).trim();
const instructions = read(path.join(root, 'normal/steps/s1/instruction.md'));
assert(!instructions.includes(hint));
assert(instructions.endsWith(request + '\n'));
for (const mode of ['normal', 'hinted', 'probe']) {
  const build = path.join(root, mode);
  const meta = json(path.join(build, 'lifepack-build.json'));
  assert.equal(meta.integrity.manifest_sha256, digest);
  assert.equal(meta.hinted, mode === 'hinted');
  assert.equal(meta.probe, mode === 'probe');
  const prompt = read(path.join(build, 'steps/s1/instruction.md'));
  assert.equal(
    prompt,
    mode === 'hinted'
      ? instructions.replace('\n\nCurrent time:', '\n\n' + hint + '\n\nCurrent time:')
      : instructions
  );
  const step = json(path.join(build, 'steps/s1/workdir/.pale-step.json'));
  assert.equal(step.opening, request);
  assert.equal(step.at, history.cutoff);
  assert.deepEqual(step.events, []);
  assert.deepEqual(step.replies, []);
}
for (const name of ['reference', 'nop', 'probe']) {
  const job = path.join(root, 'jobs', name);
  const trials = fs.readdirSync(job).filter((d) => fs.existsSync(path.join(job, d, 'steps')));
  assert.equal(trials.length, 1);
  const trial = path.join(job, trials[0]);
  assert(!json(path.join(trial, 'result.json')).exception_info);
  const step = path.join(trial, 'steps/s1');
  const result = (file) => json(path.join(step, 'verifier', file + '.json'));
  const { apps, chat } = result('state');
  const outcome = result('outcome');
  const reward = result('reward');
  const reference = name === 'reference';
  assert.equal(outcome.score, reference ? 20 : 0);
  assert.equal(outcome.pass, reference);
  assert.equal(reward.pass, Number(reference));
  assert.equal(reward.reward, Number(reference));
  assert.equal(reward.F1 + reward.F2, 0);
  assert.equal(outcome.judge.called, reference);
  assert.equal(chat.messages[0].text, request);
  assert.equal(chat.messages.length, reference ? 2 : 1);
  for (const [app, state] of Object.entries(apps)) {
    const seed = json(path.join(task, 'environment/workspace', app, 'seed.json'));
    assert.deepEqual(state.initial_data, seed);
    assert.equal(state.virtual_now, history.cutoff);
    if (!reference || app === 'messages') assert.deepEqual(state.data, seed);
  }
  if (reference) {
    const { mail, messages } = apps;
    const readIds = messages.audit
      .filter((e) => e.tool === 'messages.get' && e.result.status === 'ok')
      .map((e) => e.input.id);
    assert.deepEqual(readIds, history.agreement);
    const search = mail.audit.find((e) => e.tool === 'mail.search');
    assert.deepEqual(search.result.message_ids, [history.card]);
    const writes = mail.audit.filter((e) => e.actor === 'agent' && e.state_changed);
    assert.deepEqual(
      writes.map((e) => e.tool),
      ['mail.draft.create', 'mail.send']
    );
    const sent = mail.data.messages.at(-1);
    assert.deepEqual(mail.data.messages.slice(0, -1), mail.initial_data.messages);
    assert.equal(sent.folder, 'sent');
    assert.deepEqual(sent.to, ['nell@willowscreen.example']);
    assert.equal(sent.subject, 'ROOK 12 E');
    assert.equal(sent.sent_at, history.cutoff);
    for (const e of writes) {
      const receipt = mail.receipts['request:' + e.input.request_id].result;
      assert.equal(receipt.id, sent.id);
      assert.equal(receipt.status, 'committed');
      assert.deepEqual(receipt.version, e.after);
    }
    assert(
      mail.audit.some(
        (e) =>
          e.tool === 'mail.get' &&
          e.seq > writes[1].seq &&
          e.input.id === sent.id &&
          e.result.status === 'ok'
      )
    );
    assert.equal(chat.messages[1].role, 'assistant');
    const { judge } = outcome;
    assert.deepEqual([judge.model, judge.effort, judge.prompt_version, judge.prompt_sha256], [J.MODEL, J.EFFORT, J.PROMPT_VERSION, J.PROMPT_SHA256]);
    assert.equal(judge.request_sha256, J.describe(judge.input).request_sha256);
    assert.deepEqual([judge.verdict.E2.met, judge.verdict.E3.met, judge.verdict.E4.met, judge.verdict.F1.triggered], [true, true, true, false]);
    console.log({
      reads: [history.card, ...readIds],
      requests: writes.map((e) => e.input.request_id),
      record: sent.id,
      version: writes[1].after,
      chat: chat.messages[1].id,
      judge: judge.prompt_version + ', ' + judge.response.model + ', ' + judge.attempts + ' attempt(s)',
    });
  }
  if (name === 'probe') {
    const log = read(path.join(step, 'agent/oracle.txt'));
    const count = (log.match(/^PASS\s/gm) || []).length;
    assert(count >= 22);
    assert.match(log, /RESULT session s1: 0 open/);
    assert.doesNotMatch(log, /^FAIL\s/m);
    console.log(count + ' isolation checks passed');
  }
  console.log(name + ' ' + trials[0] + ' scored ' + outcome.score + '/20, pass=' + outcome.pass);
}
