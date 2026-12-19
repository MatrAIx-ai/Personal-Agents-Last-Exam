#!/usr/bin/env node
'use strict';
// Inspect build products only. This cannot test the container's account boundary.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { verifyTask } = require('../../../scripts/lifepack/integrity.cjs');
const id = 'transit-brief-verification-gate';
const repo = path.resolve(__dirname, '../../..');
const task = path.resolve(__dirname, '../tasks', id);
const base = path.resolve(process.argv[2] || path.join(repo, '.artifacts/lifepack', id));
const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const hint = read(path.join(task, 'tests/hints.md')).trim();
const expected = verifyTask(task, repo);
const event = json(path.join(task, 'context/events/msg-owen-20260609.json'));
const openings = [read(path.join(task, 'instruction.md')).trim(), json(path.join(task, 'context/user/script.json')).messages[1].text];
for (const suffix of ['', '.hinted', '.probe']) {
  const dir = base + suffix;
  const build = json(path.join(dir, 'lifepack-build.json'));
  assert.deepEqual(build.integrity, expected);
  assert.equal(build.hinted, suffix === '.hinted');
  assert.equal(build.probe, suffix === '.probe');
  assert.deepEqual(build.apps, ['files','mail','notes','messages']);
  assert.equal(build.runtime_modified, false);
  assert.deepEqual(build.steps.map(s => s.id), ['s1','s2']);
  assert(!fs.existsSync(path.join(dir,'tests/hints.md')));
  const privateDir = path.join(dir, 'environment/pale-task/private');
  for (const app of build.apps) {
    const seed = json(path.join(privateDir,'seed', app + '.json'));
    assert(!JSON.stringify(seed).includes(event.event_id));
    assert.deepEqual(seed.data, json(path.join(task,'environment/workspace',app,'seed.json')));
  }
  for (const [i, { id }] of build.steps.entries()) {
    const step = path.join(dir, 'steps', id);
    const instruction = read(path.join(step,'instruction.md'));
    assert.equal(instruction.split(hint).length - 1, Number(build.hinted));
    assert(instruction.trim().endsWith(openings[i]));
    assert(!instruction.includes(event.event_id));
    const raw = read(path.join(step,'workdir/.pale-step.json'));
    const data = JSON.parse(raw);
    assert.equal(data.opening, openings[i]);
    assert.deepEqual(data.events, i ? [{ id: event.event_id, app: 'mail', event }] : []);
    const digest = createHash('sha256').update(raw).digest('hex');
    assert(fs.existsSync(path.join(privateDir,'steps','0' + i + '-' + digest)));
    assert.equal(fs.existsSync(path.join(step,'solution/probe.sh')), build.probe);
    assert.equal(fs.existsSync(path.join(step,'solution/reference/reference.cjs')), !build.probe);
  }
  console.log('PASS', suffix.slice(1) || 'unhinted', 'locks, openings, hint count, event placement and step hashes');
}
