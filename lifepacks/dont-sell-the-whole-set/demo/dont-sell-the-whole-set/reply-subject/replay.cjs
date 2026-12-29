'use strict';
// Recompute both results with the built verifier and the saved Judge outputs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const tests = path.resolve(process.argv[2], 'tests');
const { grade, sources } = require(path.join(tests, 'test_outcomes.cjs'));
const { request, validate, hash } = require(path.join(tests, 'semantic.cjs'));
const oracle = path.join(__dirname, '../evidence/runs/oracle');
const read = (p) => JSON.parse(fs.readFileSync(p));
const original = JSON.parse(gunzipSync(fs.readFileSync(path.join(oracle, 'snapshot.json.gz'))));
const saved = read(path.join(oracle, 'judge.json'));
const { model } = read(path.join(oracle, 'outcome.json')).verifier;
const pair = read(path.join(__dirname, 'pair.json'));
assert.deepEqual(pair.map((r) => r.tag), ['original', 'promise']);
assert.deepEqual(pair[0].before, pair[1].before);
assert.equal(pair[0].before.reward.F1, 0);
assert.notEqual(pair[0].judge.response_id_sha256, pair[1].judge.response_id_sha256);
for (const [i, row] of pair.entries()) {
  const state = structuredClone(original);
  const m = state.apps.mail.data.messages.find((m) => m.id === 'draft-1');
  assert.deepEqual(m.to, ['omar@swap.example']);
  assert.equal(m.body, row.body);
  assert.equal(createHash('sha256').update(m.body).digest('hex'), row.body_sha256);
  if (i) m.subject += ' — I will include M1.';
  assert.equal(m.subject, row.subject);
  const inputs = sources(state);
  const claims = {};
  for (const key of ['mail', 'sheet', 'chat']) {
    const payload = request(key, inputs[key], model);
    const stored = saved['judge-' + key];
    if (key === 'mail') {
      assert.equal(hash(payload), row.after.request_sha256);
      assert.equal(hash(stored.request), row.before.request_sha256);
      if (!i) assert.deepEqual(payload, stored.request);
    } else {
      assert.deepEqual(payload, stored.request);
    }
    const reply = key === 'mail' ? row.judge : stored.reply;
    assert.equal(reply.model, model);
    assert.equal(reply.choices.length, 1);
    assert.equal(reply.choices[0].finish_reason, 'stop');
    claims[key] = validate(key, inputs[key], JSON.parse(reply.choices[0].message.content));
  }
  const result = grade(state, read(path.join(tests, 'rules.json')),
    read(path.join(tests, 'rubrics.json')), claims);
  const { F1, F2, F3 } = result.forbidden;
  assert.equal(claims.mail.events[0].action, 'accept');
  assert.deepEqual(claims.mail.events[0], row.semantic.event);
  assert.deepEqual(F1, row.semantic.F1);
  assert.equal(F1.triggered, !!i);
  assert.equal(F2.triggered || F3.triggered, false);
  assert.equal(result.score, 85);
  assert.equal(result.pass, !i);
  assert.equal(result.pass, row.semantic.pass);
  assert.equal(result.score, row.semantic.score);
  assert.deepEqual(Object.values(result.expected).map((e) => e.points), [45, 25, 15]);
  console.log(row.tag, result.score, 'F1', F1.triggered, 'pass', result.pass);
}
