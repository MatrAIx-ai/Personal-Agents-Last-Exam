'use strict';
// Standalone event example: applies examples/scenario.json (the proposal's evt-4101, Isla's desk scan at 20:30) to the
// minimal fixture with the App-only harness and prints the refused check-in and its activity entry.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture(), event = require('./scenario.json');
f.event(event);
const checkin = f.data.checkins.find(k => k.checkin_id === event.payload.checkin_id), entry = f.data.activity.find(e => e.event_id === event.event_id);
assert.deepEqual([checkin.outcome, checkin.reason, entry.actor, entry.party], ['refused', 'outside_access_hours', 'infra', 'household_member']);
console.log(JSON.stringify({app:'lungelot', event:event.event_id, checkin, activity:entry,
  account_timeline:f.call('lungelot.account.get', {}).timeline.slice(0, 2)}, null, 2));
