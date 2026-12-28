'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { commandResult } = require('../scripts/delivery-input.cjs');

const streams = { stdout: 'future event from a later session', stderr: 'private task diagnostic' };
const normalize = text => text.replace('/work', '$CHECKOUT');

test('LifePack streams stay outside the agent image for success, failure and timeout', () => {
  for (const status of [0, 1, null]) {
    const result = commandResult('upstream-lifepack-base-build', [], { status, ...streams }, normalize);
    assert.deepEqual(result, { exit_code: status, output_policy: 'metadata-only' });
  }
});

test('task paths still protect the output if a command is renamed', () => {
  for (const file of ['scripts/lifepack/to-harbor.cjs', 'tests/lifepack/example.test.cjs',
    '/tmp/checkout/examples/lifepacks/sample', 'tests\\lifepack\\sample.test.cjs']) {
    assert.deepEqual(commandResult('build', [file], { status: 0, ...streams }, normalize),
      { exit_code: 0, output_policy: 'metadata-only' });
  }
});

test('ordinary App checks keep their normalized output and diagnostics', () => {
  const result = { status: 1, stdout: '/work/report', stderr: '/work/diagnostic' };
  assert.deepEqual(commandResult('business', ['--test'], result, normalize),
    { exit_code: 1, output: '$CHECKOUT/report', errors: '$CHECKOUT/diagnostic' });
});
