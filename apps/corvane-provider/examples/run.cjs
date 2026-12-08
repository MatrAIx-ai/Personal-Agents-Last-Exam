'use strict';
// Applies examples/scenario.json (a notice.posted event) to the fixture and prints the change.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');

const run = fixture();
const before = run.data;
const result = run.event(require('./scenario.json'));
assert.equal(result.status, 'committed', result.message);
assert.notDeepEqual(run.data, before);
console.log(JSON.stringify({app: 'corvane-provider', event: result, notices: run.data.notices}, null, 2));
