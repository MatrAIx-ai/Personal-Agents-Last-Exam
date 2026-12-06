'use strict';
// App-only walkthrough: apply the approved alert.publish example (version 2 of the Mill Creek footbridge alert)
// and show how the alert and the Larkspur Lakes Loop read before and after it.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const alert = () => f.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge', include_earlier_versions: true}).alert;
const brief = a => ({status: a.status, current_version: a.current.version, type: a.current.type, summary: a.current.summary,
  detour: a.current.detour, earlier_versions: a.earlier_versions.map(v => v.version + ' (' + v.type + ')')});
const before = brief(alert());
f.event(require('./scenario.json'));
const after = brief(alert());
assert.equal(before.current_version, 1);
assert.equal(after.current_version, 2);
assert.deepEqual(after.detour, {via_segments: ['seg-cutoff-north', 'seg-cutoff-south'], added_distance_mi: 1.4});
const loop = f.call('ridgelog.trails.get', {trail_id: 'trail-larkspur-lakes-loop'}).trail;
console.log(JSON.stringify({
  app: 'ridgelog', clock: f.ctx.virtual_now,
  mill_creek_alert: {before, after},
  larkspur_lakes_loop: {distance_mi: loop.distance_mi, high_point: loop.high_point_junction.name + ' (' + loop.high_point_ft + ' ft)',
    alerts: loop.alerts.map(a => a.alert_id + ' v' + a.version + ' ' + a.type + ' (' + a.status + ')')},
  activity: f.data.activity.map(r => ({seq: r.seq, at: r.at, actor: r.actor, action: r.action, object_id: r.object_id, event_id: r.event_id})),
}, null, 2));
