'use strict';
// Tests for authoring/regrade.cjs, the offline regrade of a saved run, with a local stub judge (no network, no key).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { SESSIONS, LETTER, REQUEST, select, snapshot, writeState, stubCommand, tmp } = require('./helpers.cjs');

const REGRADE = path.resolve(__dirname, '../regrade.cjs');
const run = (args, env = {}) => {
  const e = { ...process.env, ...env };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete e[k];
  return spawnSync(process.execPath, [REGRADE, ...args], { env: e, encoding: 'utf8' });
};
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// A finished run laid out like a Harbor trial folder: steps/s4/verifier/state.json.
function trial(state) {
  const dir = tmp('jury-trial-');
  fs.mkdirSync(path.join(dir, 'steps/s4/verifier'), { recursive: true });
  fs.copyFileSync(writeState(state), path.join(dir, 'steps/s4/verifier/state.json'));
  return dir;
}
const good = () => snapshot({ mail: [{ at: SESSIONS.s1, body: REQUEST, files: [LETTER] }, select], chat: [['s4', 'Confirmed: Monday, April 19, 2027 at 8:00 am, confirmation number HCJ-270419-5108.']] });

test('regrades a trial folder with the command judge and leaves the trial untouched', () => {
  const dir = trial(good());
  const state = path.join(dir, 'steps/s4/verifier/state.json');
  const before = sha(state);
  const out = tmp('jury-regrade-');
  const r = run([dir, '--out', out], { PALE_JUDGE: undefined, PALE_JUDGE_CMD: stubCommand });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /state: +.*steps\/s4\/verifier\/state\.json/);
  assert.match(r.stdout, /judge: +command \(PALE_JUDGE_CMD from the environment\)/);
  assert.match(r.stdout, /score \d+\/20 +pass=(true|false)/);
  assert.match(r.stdout, /J-F3 +draft-1/);
  const o = JSON.parse(fs.readFileSync(path.join(out, 'outcome.json'), 'utf8'));
  assert.equal(o.judge.mode, 'command');
  assert.equal(o.judge.complete, true);
  assert.equal(o.expected.E2.points, 11);
  assert.ok(fs.existsSync(path.join(out, 'reward.json')));
  assert.equal(sha(state), before, 'the trial is only read');
  assert.equal(fs.readdirSync(path.join(dir, 'steps/s4/verifier')).join(','), 'state.json');
});

test('accepts a state file, and --stand-in reports an incomplete judge on texts that are not replay fixtures', () => {
  const file = writeState(snapshot({ mail: [{ at: SESSIONS.s1, body: `${REQUEST} (not a fixture)`, files: [LETTER] }] }));
  const r = run([file, '--stand-in', '--out', tmp('jury-regrade-')]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /judge: +offline stand-in/);
  assert.match(r.stdout, /INCOMPLETE/);
});

test('a failing judge stops the regrade; nothing is scored', () => {
  const r = run([trial(good()), '--out', tmp('jury-regrade-')], { PALE_JUDGE_CMD: 'exit 3' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /LLM judge failed/);
  assert.match(r.stderr, /nothing was scored/);
});

test('--judge-python runs tests/llm_judge.py with that Python (here: a missing one, so it fails cleanly)', () => {
  const r = run([trial(good()), '--judge-python', '/nonexistent/python', '--out', tmp('jury-regrade-')], { PALE_JUDGE_CMD: undefined });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /judge: +command \(\/nonexistent\/python tests\/llm_judge\.py\)/);
  assert.match(r.stderr, /LLM judge failed/);
});
