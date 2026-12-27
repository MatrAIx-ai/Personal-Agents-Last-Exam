#!/usr/bin/env node
'use strict';
// Verifies unhinted, .hinted, and .probe Harbor builds against PR #631 proposal & task invariants.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const id = 'dispute-hvac-co-after-kiln-panel-add';
const task = path.join(root, 'tasks', id);
const read = (file) => fs.readFileSync(file, 'utf8').trim();
const json = (file) => JSON.parse(read(file));
const base = path.resolve(process.argv[2] || path.join(root, '../../.artifacts/lifepack', id));

const hint = read(path.join(task, 'tests/hints.md'));
const proposalText = read(path.join(root, '../../proposals/task/dispute-hvac-co-after-kiln-panel-add.md'));

const quotedInSection = (markerRe) => {
  const line = proposalText.split('\n').find((l) => markerRe.test(l));
  assert(line, `Missing proposal line for ${markerRe}`);
  const m = line.match(/"([^"]+)"/);
  assert(m, `Missing quoted passage on line: ${line}`);
  return m[1];
};

// Exact verbatim fidelity against PR #631 proposal
assert.equal(hint, quotedInSection(/\*\*✍️ Hint \(required\):\*\*/));
assert.equal(read(path.join(task, 'instruction.md')), quotedInSection(/\*\*Session 1\b/));
const script = json(path.join(task, 'context/user/script.json'));
assert.equal(script.messages[1].text, quotedInSection(/\*\*Session 2\b/));
assert.equal(script.messages[2].text, quotedInSection(/\*\*Session 3\b/));
assert.deepEqual(script.replies, []);

for (const suffix of ['', '.hinted', '.probe']) {
  const dir = base + suffix;
  const build = json(path.join(dir, 'lifepack-build.json'));
  assert.equal(build.task_id, id);
  assert.equal(build.hinted, suffix === '.hinted');
  assert.equal(build.probe, suffix === '.probe');
  assert.deepEqual(build.apps, ['mail', 'messages', 'notes', 'files']);
  assert.deepEqual(build.steps.map((s) => s.id), ['s1', 's2', 's3']);
  assert(!fs.existsSync(path.join(dir, 'tests/hints.md')), 'hints.md must never be copied into verifier tests/');

  // Verify initial seeds match workspace and never leak future inter-session events
  const seedDir = path.join(dir, 'environment/pale-task/private/seed');
  for (const app of build.apps) {
    const data = json(path.join(seedDir, `${app}.json`)).data;
    assert.deepEqual(data, json(path.join(task, 'environment/workspace', app, 'seed.json')));
    const serialized = JSON.stringify(data);
    assert(!serialized.includes('CO-2026-14'), `${app} initial seed must not leak CO-2026-14`);
    assert(!serialized.includes('INV-2026-14R'), `${app} initial seed must not leak INV-2026-14R`);
    assert(!serialized.includes('12,350'), `${app} initial seed must not leak $12,350`);
  }

  for (const s of build.steps) {
    const stepDir = path.join(dir, 'steps', s.id);
    const instruction = read(path.join(stepDir, 'instruction.md'));
    const payload = json(path.join(stepDir, 'workdir/.pale-step.json'));

    assert.equal(instruction.split(hint).length - 1, build.hinted ? 1 : 0);
    assert(instruction.endsWith(payload.opening));
    assert(!/CO-2026-14|INV-2026-14R|12,350|HCU-REFI-77419|MPLS-ESC-55903/i.test(instruction));
    assert.deepEqual(payload.replies, []);

    const expectedEvents = s.id === 's2' ? ['msg-samir-co14'] : s.id === 's3' ? ['msg-samir-inv14r'] : [];
    assert.deepEqual(payload.events.map((e) => e.id), expectedEvents);

    if (s.id === 's2') {
      const ev = payload.events[0].event;
      assert.equal(ev.operation, 'mail.deliver');
      assert.equal(ev.at, '2026-06-03T15:00:00-05:00');
      assert.match(ev.payload.body, /CO-2026-14/);
      assert.match(ev.payload.body, /#CCE-4418/);
      assert.match(ev.payload.body, /\$4,500/);
      assert.match(ev.payload.body, /\$750/);
      assert.match(ev.payload.body, /\$11,600/);
      assert(!/\b30\s*a\b|128\s*a|22\s*a|166\s*a|146\s*a|nadia|maple|crushed|kiln/i.test(ev.payload.body));
    }
    if (s.id === 's3') {
      const ev = payload.events[0].event;
      assert.equal(ev.operation, 'mail.deliver');
      assert.equal(ev.at, '2026-06-04T18:30:00-05:00');
      assert.match(ev.payload.body, /INV-2026-14R/);
      assert.match(ev.payload.body, /\$750/);
      assert.match(ev.payload.body, /\$12,350/);
      assert.match(ev.payload.body, /\$10,950/);
    }

    assert.equal(fs.existsSync(path.join(stepDir, 'solution/probe.sh')), build.probe);
    assert.equal(fs.existsSync(path.join(stepDir, 'solution/reference/reference.cjs')), !build.probe);
  }
  console.log(`PASS  ${(suffix.slice(1) || 'unhinted').padEnd(8)} — 3 verbatim openings, S2 CO-2026-14 & S3 INV-2026-14R events, no_reply, hint & solution verified`);
}
