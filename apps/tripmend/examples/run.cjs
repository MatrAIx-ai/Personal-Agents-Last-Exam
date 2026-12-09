'use strict';
// Applies examples/scenario.json, the plan's request for information on the
// delay claim cl-2, to the smoke fixture without a host, and shows the change.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.call('tripmend.claim.get', {id:'cl-2'}).claim;
f.event(require('./scenario.json'));
const after = f.call('tripmend.claim.get', {id:'cl-2'}).claim;
assert.notEqual(after.claim_status, before.claim_status);
console.log(JSON.stringify({app:'tripmend', event:'evt-ir-1', claim:'cl-2', status_before:before.claim_status, status_after:after.claim_status,
  request:after.info_requests.at(-1)}, null, 2));
