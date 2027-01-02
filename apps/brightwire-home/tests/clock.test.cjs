'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {createRuntime} = require('../../../runtime/core/runtime.cjs');

test('Brightwire consumes a platform clock without new declarations or schema', () => {
  const registry = path.resolve(__dirname, '../registry.json');
  const m = createRuntime({registryFile: registry});
  assert.deepEqual([...m.configs.keys()], ['brightwire-home']);
  const a = m.create('brightwire-home', 'shared', 'sandbox');
  const peer = m.create('brightwire-home', 'other', 'sandbox');
  const target = '2026-11-20T12:00:00-08:00';
  const out = m.execute(a, 'infra', 'env.advance_time', {request_id: 'session-3', virtual_now: target, expected_version: m.version(a)});
  assert.equal(out.result.status, 'committed');
  assert.equal(m.normalize(out.state).virtual_now, target);
  assert.deepEqual(out.state.data, a.data);
  assert.equal(peer.virtual_now, a.virtual_now);
  assert.equal(m.get('brightwire-home').contribution.declaration.interfaces.find(i => i.audience.includes('infra')).operations.length, 6);
});
