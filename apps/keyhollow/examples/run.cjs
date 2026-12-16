'use strict';
// Applies examples/scenario.json to the default seed, the family dataset at its clock,
// without a host, and shows what changed: the breach, the exposed login and the notice for Mail.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const dataset = '../data/evaluation/family/';
const f = fixture({seed:require(dataset + 'seed.json'), binding:require(dataset + 'binding.json'), now:require(dataset + 'clock.json').initial_time});
const before = f.call('keyhollow.report.get');
f.event(require('./scenario.json'));
const after = f.call('keyhollow.report.get');
assert.notDeepEqual(after, before);
const notice = f.call('keyhollow.outbound').notices.at(-1);
console.log(JSON.stringify({app:'keyhollow', event:require('./scenario.json').event_id, exposed_before:before.exposed, exposed_after:after.exposed,
  breach:after.breaches.at(-1), notice}, null, 2));
