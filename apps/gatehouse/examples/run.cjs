'use strict';

const {fixture} = require('../tests/harness.cjs');
const scenario = require('./scenario.json');

const f = fixture();
const before = f.call('gatehouse.overview');
f.event(scenario);
f.call('gatehouse.sessions.revoke', {id: 'session-suspicious-1'});
f.call('gatehouse.forwarding.remove', {id: 'forwarding-suspicious-1'});
f.call('gatehouse.app_grants.revoke', {id: 'grant-suspicious-1'});

const after = f.call('gatehouse.overview');
console.log(JSON.stringify({
  app: 'gatehouse',
  before: before.counts,
  after: after.counts,
  activity: f.call('gatehouse.activity.list', {limit: 5}).items
}, null, 2));
