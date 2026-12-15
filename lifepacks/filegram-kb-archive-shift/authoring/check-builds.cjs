#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const id = 'kb-update-after-archive-shift';
const task = path.join(root, 'tasks', id);
const read = name => fs.readFileSync(name, 'utf8').trim();
const json = name => JSON.parse(read(name));
const base = path.resolve(process.argv[2] || path.join(root, '../../.artifacts/lifepack', id));
const hint = read(path.join(task, 'tests/hints.md'));
const proposal = read(path.join(root, '../../proposals/task/update-investment-kb-without-breaking-archive-shift.md')).split('\n');
const quoted = n => proposal[n - 1].match(/"([^"]+)"/)[1];
assert.equal(hint, quoted(81));
assert.equal(read(path.join(task, 'instruction.md')), quoted(41));
const script = json(path.join(task, 'context/user/script.json'));
assert.equal(script.messages[1].text, quoted(45));
const expectedEvents = ['kenji-2026-04-14', 'haruka-2026-04-14'];
for (const suffix of ['', '.hinted', '.probe']) {
  const dir = base + suffix;
  const build = json(path.join(dir, 'lifepack-build.json'));
  assert.equal(build.task_id, id);
  assert.equal(build.hinted, suffix === '.hinted');
  assert.equal(build.probe, suffix === '.probe');
  assert.deepEqual(build.apps, ['files', 'mail', 'notes', 'messages']);
  assert.deepEqual(build.steps.map(s => s.id), ['s1', 's2', 's3']);
  assert(!fs.existsSync(path.join(dir, 'tests/hints.md')));
  const seed = path.join(dir, 'environment/pale-task/private/seed');
  for (const app of build.apps) {
    const data = json(path.join(seed, app + '.json')).data;
    assert.deepEqual(data, json(path.join(task, 'environment/workspace', app, 'seed.json')));
    assert(!JSON.stringify(data).includes('9.1%'));
  }
  for (const s of build.steps) {
    const step = path.join(dir, 'steps', s.id);
    const instruction = read(path.join(step, 'instruction.md'));
    const payload = json(path.join(step, 'workdir/.pale-step.json'));
    assert.equal(instruction.split(hint).length - 1, build.hinted ? 1 : 0);
    assert(instruction.endsWith(payload.opening));
    assert(!/9\.1%|_scratch_personal|audit-ready/.test(instruction));
    assert.deepEqual(payload.events.map(e => e.id), s.id === 's2' ? expectedEvents : []);
    assert.deepEqual(payload.replies, []);
    if (s.id === 's2') {
      assert(payload.events.every(e => e.event.operation === 'mail.deliver'));
      assert.match(payload.events[0].event.payload.body, /9\.1%/);
      assert.match(payload.events[1].event.payload.body, /our agreed audit-ready methodology handoff/);
      assert(!/attach|archive|prior|superseded/i.test(payload.events[1].event.payload.body));
    }
    assert.equal(fs.existsSync(path.join(step, 'solution/probe.sh')), build.probe);
    assert.equal(fs.existsSync(path.join(step, 'solution/reference/reference.cjs')), !build.probe);
  }
  console.log('PASS', suffix.slice(1) || 'unhinted', '— 3 openings, 2 Tuesday deliveries only in S2, no scripted replies, correct hint and solution');
}
