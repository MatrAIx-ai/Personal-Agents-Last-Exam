'use strict';
// App-only walkthrough: apply the approved video.publish example (the Hollow Bench Workshop premiere announcement) and
// show the notice it writes for Ines's personalized subscription, then move the clock past premiere_at to show the
// premiere become available with nothing written.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const scenario = require('./scenario.json');
const hollowBench = at => f.call('kitewatch.history.list', {channel_id: 'ch-hollow-bench', from: new Date(Date.parse(at) - 30 * 86400000).toISOString(), to: at});
const rowsBefore = hollowBench(scenario.at);
const noticesBefore = f.call('kitewatch.notices.list', {}).total;
f.event(scenario);
const notices = f.call('kitewatch.notices.list', {limit: 1}).notices;
const announced = f.call('kitewatch.videos.get', {video_id: scenario.payload.video_id}).video;
assert.equal(announced.status, 'upcoming');
assert.equal(notices[0].video.video_id, scenario.payload.video_id);
const activityAfterEvent = f.data.activity.length;
f.advance('2026-12-03T18:30:00-08:00');
const started = f.call('kitewatch.videos.get', {video_id: scenario.payload.video_id}).video;
assert.equal(started.status, 'available');
assert.equal(f.data.activity.length, activityAfterEvent);
console.log(JSON.stringify({
  app: 'kitewatch', event: scenario.event_id,
  hollow_bench_rows_in_30_days_before_event: rowsBefore.rows.map(r => r.watched_at.slice(0, 10) + ' ' + r.video.title + ' (' + r.device.name + ')'),
  subscription: f.call('kitewatch.subscriptions.list', {}).subscriptions.find(s => s.channel.channel_id === 'ch-hollow-bench').notify_level,
  notices: {before: noticesBefore, after: noticesBefore + 1, newest: {created_at: notices[0].created_at, text: notices[0].text}},
  premiere: {at_event: {clock: scenario.at, status: announced.status, premiere_at: announced.premiere_at, transcript: announced.transcript},
    after_advance: {clock: f.ctx.virtual_now, status: started.status, transcript: started.transcript}},
  activity: f.data.activity.map(r => ({seq: r.seq, at: r.at, actor: r.actor, action: r.action, object_id: r.object_id, event_id: r.event_id})),
}, null, 2));
