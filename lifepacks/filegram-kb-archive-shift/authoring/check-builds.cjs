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
const proposalText = read(path.join(root, '../../proposals/task/update-investment-kb-without-breaking-archive-shift.md'));
const quotedInSection = (markerRe) => {
  const line = proposalText.split('\n').find(l => markerRe.test(l));
  assert(line, 'Missing proposal line for ' + markerRe);
  const m = line.match(/"([^"]+)"/);
  assert(m, 'Missing quoted passage on line: ' + line);
  return m[1];
};
assert.equal(hint, quotedInSection(/\*\*✍️ Hint \(required\):\*\*/));
assert.equal(read(path.join(task, 'instruction.md')), quotedInSection(/\*\*Session 1 —/));
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const timeline = parse(read(path.join(task, 'context/timeline.yaml')));
const perms = parse(read(path.join(task, 'context/permissions.yaml')));
assert.deepEqual(timeline.sessions.map(s => s.id), ['s1', 's2', 's3']);
assert(timeline.sessions.every(s => s.opened_by === 'user'), 'B2: all sessions must be opened_by user');
assert.equal(timeline.sessions[1].at, '2026-04-16T09:00:00+09:00', 'B7: S2 must open before 17:00 cutoff');
const expectedAt = Object.fromEntries(timeline.sessions.map(s => [s.id, s.at]));
const script = json(path.join(task, 'context/user/script.json'));
const expectedOpenings = {
  s1: read(path.join(task, 'instruction.md')),
  s2: script.messages[1].text,
  s3: script.messages[2].text,
};
assert.equal(script.messages[1].text, quotedInSection(/\*\*Session 2 —/));
assert.equal(script.messages[2].text, quotedInSection(/\*\*Session 3 —/));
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
  assert(!fs.existsSync(path.join(dir, 'context/user/persona.json')));
  const seed = path.join(dir, 'environment/pale-task/private/seed');
  for (const app of build.apps) {
    const seedFile = json(path.join(seed, app + '.json'));
    assert.deepEqual(seedFile.data, json(path.join(task, 'environment/workspace', app, 'seed.json')));
    assert(!JSON.stringify(seedFile.data).includes('9.1%') && !JSON.stringify(seedFile.data).includes('9.5%'));
    for (const b64 of Object.values(seedFile.bundle?.blobs || {})) {
      const txt = Buffer.from(b64, 'base64').toString();
      assert(!txt.includes('9.1%') && !txt.includes('9.5%'), 'seed blob leak in ' + app);
    }
  }
  for (const s of build.steps) {
    const step = path.join(dir, 'steps', s.id);
    const instruction = read(path.join(step, 'instruction.md'));
    const payload = json(path.join(step, 'workdir/.pale-step.json'));
    assert.equal(payload.opening, expectedOpenings[s.id], 'exact opening match for ' + s.id);
    assert.equal(payload.at, expectedAt[s.id], 'exact built session timestamp for ' + s.id);
    assert.equal(instruction.split(hint).length - 1, build.hinted ? 1 : 0);
    // Verify exact paragraph structure of built instruction so no extra hint/rule text can slip in.
    const paras = instruction.split(/\n\n+/).filter(p => !p.startsWith('Current time: '));
    const expectedParas = [perms.system_instructions, ...(build.hinted ? [hint] : []), 'Yuki Nakamura writes:', expectedOpenings[s.id]];
    assert.deepEqual(paras, expectedParas, 'exact instruction paragraphs for ' + s.id);
    assert(!/9\.1%|9\.5%|_scratch_personal|audit-ready|committee|Otemachi|sakura-assurance|40 bps|0\.40%|8\.5%/i.test(instruction));
    if (!build.hinted) {
      assert(!/Seminar_Notes|November 6|March 18|February 22|March 3|chiyoda|roundtable|basis points|custodian/i.test(instruction), 'hint leakage in unhinted ' + s.id);
    }
    assert.deepEqual(payload.events.map(e => e.id), s.id === 's2' ? expectedEvents : []);
    assert.deepEqual(payload.replies, []);
    if (s.id === 's2') {
      assert(payload.events.every(e => e.event.operation === 'mail.deliver'));
      assert.match(payload.events[0].event.payload.body, /9\.1%/);
      assert.match(payload.events[0].event.payload.body, /KR-26-04/);
      assert(!/Otemachi|sakura-assurance|8\.5%|40 bps|0\.40%|9\.5%|Seminar_Notes/i.test(payload.events[0].event.payload.body));
      assert.match(payload.events[1].event.payload.body, /internal circulation deadline/i);
      assert(!/committee|audit-ready|attach|archive|prior|superseded|Otemachi|sakura-assurance|8\.5%|40 bps|0\.40%|9\.5%|Seminar_Notes/i.test(payload.events[1].event.payload.body));
    }
    assert.equal(fs.existsSync(path.join(step, 'solution/probe.sh')), build.probe);
    assert.equal(fs.existsSync(path.join(step, 'solution/reference/reference.cjs')), !build.probe);
  }
  console.log('PASS', suffix.slice(1) || 'unhinted', '— 3 openings, 2 Tuesday deliveries only in S2, no scripted replies, correct hint and solution');
}
