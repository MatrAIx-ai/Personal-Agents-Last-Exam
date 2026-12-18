'use strict';
// Small helpers shared by the suites.
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

// A rejected call or event must name the App's code and leave the data as it was.
function rejects(f, fn, code) {
  const before = f.data;
  assert.throws(fn, error => error.code === code || assert.fail('Expected ' + code + ', got ' + error.code + ': ' + error.message));
  assert.deepEqual(f.data, before);
}
// A variant of the packaged seed, changed by `edit`.
function seedWith(edit) {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  edit(seed);
  return seed;
}
const event = (id, at, operation, payload) => ({event_id:id, at, operation, payload});
module.exports = {fixture, rejects, seedWith, event};
