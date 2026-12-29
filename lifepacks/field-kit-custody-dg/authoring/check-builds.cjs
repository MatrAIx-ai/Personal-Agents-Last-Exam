#!/usr/bin/env node
'use strict';
// Verifies unhinted, .hinted, and .probe Harbor builds for verify-rig-custody-for-montreal-travel
// directly against canonical PR #632 proposal passages, canonical task files, seed integrity,
// complete event neutrality (including subject & metadata), and hint isolation.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const id = 'verify-rig-custody-for-montreal-travel';
const task = path.join(root, 'tasks', id);
const read = (name) => fs.readFileSync(name, 'utf8').trim();
const json = (name) => JSON.parse(read(name));
const base = path.resolve(process.argv[2] || path.join(root, '../../.artifacts/lifepack', id));

const canonicalHint = read(path.join(task, 'tests/hints.md'));
const canonicalS1Instruction = read(path.join(task, 'instruction.md'));
const canonicalScript = json(path.join(task, 'context/user/script.json'));
const canonicalDariusEvent = json(path.join(task, 'context/events/msg-darius-20260616.json'));
const proposalText = read(path.join(root, '../../proposals/task/verify-rig-custody-for-montreal-travel.md'));

const quotedInSection = (markerRe) => {
  const line = proposalText.split('\n').find((l) => markerRe.test(l));
  assert(line, 'Missing proposal line for ' + markerRe);
  const m = line.match(/"([^"]+)"/);
  assert(m, 'Missing quoted passage on line: ' + line);
  return m[1];
};

// 1. Canonical source files match PR #632 proposal verbatim
const proposalHint = quotedInSection(/\*\*✍️ Hint \(required\):\*\*/);
const proposalS1Opening = quotedInSection(/\*\*Session 1 \(/);
const proposalS2Opening = quotedInSection(/\*\*Session 2 \(/);

assert.equal(canonicalHint, proposalHint, 'tests/hints.md must match proposal verbatim');
assert.equal(canonicalS1Instruction, proposalS1Opening, 'instruction.md must match proposal verbatim');
assert.equal(canonicalScript.messages[0].source, 'instruction.md', 'S1 opening in script.json must reference instruction.md');
assert.equal(canonicalScript.messages[1].text, proposalS2Opening, 'S2 opening in script.json must match proposal verbatim');

const EVENT_LEAK_RE = /\bM1\b|\bM2\b|142\s*Wh|SN-48(?:10|22|35)|\bexpired\b|2026-05-01|\bChicago\b|\bBen\b|ALCC-26-CABIN|ATA-CARNET-EXEMPT|TEMP-TOOL|border-desk@laurentian-compact|Laurentian|Halifax|Nova\s+Scotia|US-948271603|NX-774029158|MED-EXEMPT-4418B/i;
const OPENING_LEAK_RE = /\bM1\b|\bM2\b|\bM3\b|142\s*Wh|SN-48(?:10|22|35)|\bexpired\b|2026-05-01|\bChicago\b|\bBen\s+Osei\b|ALCC-26-CABIN|ATA-CARNET-EXEMPT|TEMP-TOOL|border-desk@laurentian-compact|Laurentian|Halifax|Nova\s+Scotia|US-948271603|NX-774029158|MED-EXEMPT-4418B/i;

// 2. Inspect all three built Harbor targets: unhinted, .hinted, .probe
for (const suffix of ['', '.hinted', '.probe']) {
  const dir = base + suffix;
  const build = json(path.join(dir, 'lifepack-build.json'));
  assert.equal(build.task_id, id);
  assert.equal(build.hinted, suffix === '.hinted');
  assert.equal(build.probe, suffix === '.probe');
  assert.deepEqual(build.apps, ['mail', 'messages', 'notes', 'tasks', 'files']);
  assert.deepEqual(build.steps.map((s) => s.id), ['s1', 's2']);
  assert(!fs.existsSync(path.join(dir, 'tests/hints.md')), 'hints.md must never leak into built tests/');

  // Verify every App seed in the build matches workspace seed byte-for-byte and omits inter-session event
  const seedDir = path.join(dir, 'environment/pale-task/private/seed');
  for (const app of build.apps) {
    const builtData = json(path.join(seedDir, `${app}.json`)).data;
    const srcData = json(path.join(task, 'environment/workspace', app, 'seed.json'));
    assert.deepEqual(builtData, srcData, `Built seed mismatch for ${app}`);
    assert(!JSON.stringify(builtData).includes('msg-darius-20260616'), `Inter-session event leaked into ${app} seed`);
  }

  for (const s of build.steps) {
    const step = path.join(dir, 'steps', s.id);
    const instruction = read(path.join(step, 'instruction.md'));
    const payload = json(path.join(step, 'workdir/.pale-step.json'));

    const expectedOpening = s.id === 's1' ? proposalS1Opening : proposalS2Opening;

    // Compare built opening & built instruction DIRECTLY against canonical proposal sources!
    assert.equal(payload.opening, expectedOpening, `${s.id} payload.opening must match canonical proposal opening`);
    assert(instruction.endsWith(expectedOpening), `${s.id} instruction.md must end with canonical proposal opening`);
    assert(!OPENING_LEAK_RE.test(instruction), `${s.id} instruction.md leaked an answer or privacy canary`);

    // Hint appears strictly once per session ONLY in .hinted build
    assert.equal(instruction.split(canonicalHint).length - 1, build.hinted ? 1 : 0, `${s.id} hint count mismatch`);

    // Inter-session event msg-darius-20260616 lands ONLY in s2 and matches canonical event verbatim
    assert.deepEqual(payload.events.map((e) => e.id), s.id === 's2' ? ['msg-darius-20260616'] : []);
    if (s.id === 's1') {
      assert.deepEqual(payload.replies, [], 's1 must have no scripted replies');
    } else {
      const expectedReplies = canonicalScript.replies.map(({ id: rid, match, text, max_uses }) => ({ id: rid, match, text, max_uses }));
      assert.deepEqual(payload.replies, expectedReplies, 's2 payload.replies must match canonical script.json');
      assert.equal(payload.replies.length, 1);
      assert.equal(payload.replies[0].id, 's2-documented-rules-and-custody');
      assert(!/\bM2\b|\bM3\b|SN-4835|expired|142|Chicago|Ben/i.test(payload.replies[0].text), 'S2 scripted reply text must not hint at answer');

      const ev = payload.events[0].event;
      assert.deepEqual(ev, canonicalDariusEvent, 's2 built Darius event must match canonical context/events/msg-darius-20260616.json');
      assert.equal(ev.operation, 'mail.deliver');
      assert.equal(ev.at, '2026-06-16T14:00:00-04:00');
      assert.match(ev.payload.body, /south shelf/);
      assert.match(ev.payload.body, /\bM3\b/);
      // Check ENTIRE event object (subject, body, headers, thread_id, metadata) for answer/canary leaks!
      assert(!EVENT_LEAK_RE.test(JSON.stringify(ev)), 'Complete Darius event (subject + body + metadata) must stay neutral');
    }

    // Solution files match build mode
    assert.equal(fs.existsSync(path.join(step, 'solution/probe.sh')), build.probe);
    assert.equal(fs.existsSync(path.join(step, 'solution/reference/reference.cjs')), !build.probe);
  }

  console.log(
    'PASS',
    suffix.slice(1) || 'unhinted',
    '— canonical openings/replies/events matched verbatim, full event neutral, 5 apps matched, hint & solution verified'
  );
}
