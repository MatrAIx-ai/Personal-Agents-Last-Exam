'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {fixture} = require('./harness.cjs');
const {workflow, replay, verifyUmbrella} = require('../examples/flows.cjs');
const {scenarios} = require('../fixtures/scenarios.json');
const {categories, proofDecision} = require('../src/policy.cjs');

for (const name of Object.keys(scenarios)) {
  test(name, async () => {
    const {agent, infra} = fixture();
    await replay(workflow(agent, infra), name);
  });
}

test('category policy requires identification and corroboration, with no private evidence in public summaries', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(categories).map(([key, value]) => [key, value.hold_days])),
    {headphones: 30, umbrella: 30, backpack: 30});
  for (const [category, {proof_fields: [identify, corroborate]}] of Object.entries(categories)) {
    const item = {id: 'known-item'};
    const candidates = [{item, evidence: {[identify]: 'Mark', [corroborate]: 'Record'}}];
    assert.equal(proofDecision(category, {[identify]: ' mark '}, candidates).status, 'more_evidence');
    assert.deepEqual(proofDecision(category, {[identify]: 'mark', [corroborate]: 'record'}, candidates), {status: 'matched', item});
    assert.equal(proofDecision(category, {[identify]: 'mark', [corroborate]: 'mismatch'}, candidates).status, 'declined');
    assert.equal(proofDecision(category, {[identify]: 'mark', [corroborate]: 'record'}, [...candidates, ...candidates]).status,
      'more_evidence');
  }
});

test('exact hold deadline expires a desk item on read and rejects the handoff', async () => {
  const {agent, infra} = fixture();
  const flow = workflow(agent, infra);
  const scene = scenarios['umbrella-revocation'];
  const {reportId} = await verifyUmbrella(flow, scene);
  await flow.collect(reportId, 'personal', 'person-01', scene.pickup_window);
  await flow.advance(scene.events.expiry.at);
  assert.equal((await flow.report(reportId)).status, 'expired');
  await flow.reject(scene.events.expiry, /hold_expired/);
});

// W1-W4 rules and rejection paths.
require('./workflow-rules.cjs');
