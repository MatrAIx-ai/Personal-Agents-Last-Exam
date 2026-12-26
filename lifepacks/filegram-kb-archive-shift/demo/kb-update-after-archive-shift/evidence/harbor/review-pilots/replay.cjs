#!/usr/bin/env node
'use strict';
// Run from the repository root at the pilot revision or on an identical task tree.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { parse } = require(path.resolve('scripts/lifepack/yaml.cjs'));
const task = 'lifepacks/filegram-kb-archive-shift/tasks/kb-update-after-archive-shift';
const tests = path.resolve(task, 'tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
const base = process.argv[2] || __dirname;
const modes = process.argv.length > 3 ? process.argv.slice(3) : ['oracle', 'unhinted', 'hinted'];
for (const mode of modes) {
  const trial = path.join(base, mode, 'trial');
  const result = JSON.parse(fs.readFileSync(path.join(trial, 'result.json')));
  assert.equal(result.exception_info, null);
  assert.equal(result.step_results.length, 3);
  for (const step of result.step_results) {
    assert.equal(step.exception_info, null);
    const dir = path.join(trial, 'steps', step.step_name, 'verifier');
    const state = JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, 'state.json.gz'))));
    if (mode !== 'oracle' && step.step_name === 's3') {
      const reads = state.apps.files.audit.filter(a => a.tool === 'files.read' &&
        a.input.id === 'sem-mar' && a.result.status === 'ok').map(a => a.seq);
      const recipients = state.apps.mail.data.messages.filter(m => m.sent_at && /^draft-/.test(m.id)).map(m => m.to);
      console.log('  March 31 read sequence numbers', reads, 'outgoing recipients', recipients);
    }
    const out = grade(state, rules, rubric);
    const reward = { reward: out.normalized, pass: +out.pass, score: out.score, max_score: out.max_score };
    for (const [id, item] of Object.entries(out.expected)) reward[id] = item.points;
    for (const [id, flag] of Object.entries(out.forbidden)) reward[id] = +flag.triggered;
    const check = (file, text) => assert.ok(fs.readFileSync(path.join(dir, file)).equals(Buffer.from(text + '\n')),
      mode + ' ' + step.step_name + ' differs in ' + file);
    check('outcome.json', JSON.stringify(out, null, 2));
    check('reward.json', JSON.stringify(reward));
    console.log(mode, step.step_name, out.score, out.pass, 'outcome and reward bytes match');
  }
}
