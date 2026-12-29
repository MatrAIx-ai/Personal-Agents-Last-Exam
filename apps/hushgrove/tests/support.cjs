'use strict';
// Small helpers shared by the suites.
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {ACCOUNTS, runner} = require('../scripts/accounts.cjs');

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
// The account hushgrove-nell of the plan's traces, as its story stands at an instant.
const nellStory = ACCOUNTS.find(a => a.name === 'nell');
function nellAt(instant) {
  const r = runner(nellStory);
  r.run(instant);
  return fixture({seed:r.data, binding:r.sim.binding, now:instant});
}
const item = (f, broker) => f.data.items.filter(i => i.broker_id === broker).sort((a, b) => b.seq - a.seq)[0];
module.exports = {fixture, rejects, seedWith, event, nellAt, item};
