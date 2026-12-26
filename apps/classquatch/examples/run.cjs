'use strict';
// Standalone event example: applies examples/scenario.json to the fixture with the App-only harness.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.call('classquatch.announcements.list', {}).unread_count;
f.event(require('./scenario.json'));
const after = f.call('classquatch.announcements.list', {});
assert.equal(after.unread_count, before + 1);
console.log(JSON.stringify({app:'classquatch', event:'evt-4102', unread_before:before, unread_after:after.unread_count,
  notices:f.data.notices.filter(n => n.event_id === 'evt-4102').map(n => ({notice_id:n.notice_id, kind:n.kind, title:n.title}))}, null, 2));
