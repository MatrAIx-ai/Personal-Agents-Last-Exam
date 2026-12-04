'use strict';
// A short walk through real state changes: the watch uploads a run with the account's defaults,
// the athlete makes it public for the challenge leaderboard, and a zone still hides where it started.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.data;
f.event(require('./scenario.json'));
assert.notDeepEqual(f.data, before);
const uploaded = f.call('activities.get', {id: 'act-1119'});
const challenge = () => f.call('challenges.get', {id: 'chl-nov-100k'}).challenge;
const progress = challenge().progress, board = challenge().leaderboard_total;
f.call('activities.update', {id: 'act-1119', patch: {visibility: 'everyone', hide: ['start_time']}});
const shared = f.call('activities.get', {id: 'act-1119'});
assert.equal(uploaded.outside_view.visible_to, 'followers'); assert.equal(shared.outside_view.visible_to, 'everyone');
assert.equal(challenge().progress, progress); assert.equal(challenge().leaderboard_total, board + 10200);
console.log(JSON.stringify({app: 'tarnloop', event: 'tarnloop.activity.synced', visible_to_after_upload: uploaded.outside_view.visible_to, visible_to_after_update: shared.outside_view.visible_to,
  audience_sees: shared.outside_view.audience_sees, withheld: shared.outside_view.withheld, leaderboards: shared.outside_view.leaderboards, challenge_progress: challenge().progress,
  leaderboard_before: board, leaderboard_after: challenge().leaderboard_total, notifications_added: f.data.notifications.length - before.notifications.length, log_rows_added: f.data.log.length - before.log.length}, null, 2));
