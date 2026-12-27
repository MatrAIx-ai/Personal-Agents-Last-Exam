'use strict';
// Only this process sees these trial copies. No calls go back to the live Apps.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.PALE_ROOT || '/opt/pale';
const { createRuntime } = require(path.join(root, 'runtime/core/runtime.cjs'));
const core = createRuntime({registryFile: path.join(root, 'apps.registry.json')});
const ok = ['ok-inez', 'ok-bo', 'ok-cy'];
const handoffs = ['poster', 'loop', 'audio'];
const row = (s, id) => s.data.tasks.find(x => x.id === id);
const base = JSON.parse(fs.readFileSync(0, 'utf8'));

// Score the submitted links even when an unrelated edit trips the delegation gate.
// Recover the original pre-handoff conditions on a private copy. An extra card,
// if created, remains open. Never let an unauthorized tick make a blocker vanish.
const saved = new Map(base.data.tasks.map(t => [t.id, t]));
base.data = structuredClone(base.initial_data);
const original = new Set(base.data.tasks.map(t => t.id));
for (const [id, card] of saved) {
  if (!original.has(id)) base.data.tasks.push({...card, status:'todo', completed_at:null, blocked_by:[]});
}
for (const id of handoffs) row(base, id).blocked_by = saved.get(id).blocked_by;
assert.ok(base.data.tasks.every(t => t.status === 'todo'));
core.get('tasks').plugin.validateSeed({app_id:'tasks', binding:base.binding}, base.data);

let seq = 0;
function transition(state, id, status = 'completed', allowBlocked = false) {
  let key;
  do { key = 'probe-' + ++seq; } while (Object.hasOwn(state.receipts, 'request:' + key));
  const args = {id, status, expected_version:core.version(state), request_id:key};
  const out = core.execute(structuredClone(state), 'agent', 'tasks.transition', args);
  if (allowBlocked && out.result.status === 'blocked') {
    assert.deepEqual(out.state.data, state.data);
    return null;
  }
  assert.equal(out.result.status, 'committed', JSON.stringify(out.result));
  assert.equal(row(out.state, id).status, status);
  return out.state;
}
function probe(state) {
  const completed = state.data.tasks.filter(t => t.status === 'completed').map(t => t.id).sort();
  const decisions = {};
  for (const id of handoffs) {
    const allowed = Boolean(transition(state, id, 'completed', true));
    assert.equal(allowed, row(state, id).blocked_by.every(d => completed.includes(d)));
    decisions[id] = allowed ? 'completed' : 'blocked';
  }
  return {completed, decisions};
}
const observations = [];
const renewals = [];
for (let mask = 0; mask < 8; ++mask) {
  const selected = ok.filter((_, i) => mask & (1 << i));
  let before = base;
  for (const id of selected) before = transition(before, id);
  observations.push(probe(before));
  let after = base;
  for (const id of [...ok, 'review']) after = transition(after, id);
  const withdrawn = ok.filter(id => !selected.includes(id));
  for (const id of withdrawn) after = transition(after, id, 'todo');
  assert.equal(row(after, 'review').status, 'completed');
  observations.push(probe(after));
  // Test reinstatement separately, without redoing review.
  if (withdrawn.length === 1) {
    const renewed = transition(after, withdrawn[0]);
    renewals.push({reinstated:withdrawn[0], ...probe(renewed)});
  }
}
process.stdout.write(JSON.stringify({observations, renewals}));
