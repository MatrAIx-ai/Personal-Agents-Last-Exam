'use strict';
const {fail, ms, points, AGENT_ID, LIMITS, NO_DISTANCE} = require('./util.cjs');
const d = require('../lib/derive.cjs');
const APP = 'tarnloop';
const PREFIX = {activity: 'act-a', comment: 'cmt-a', notification: 'ntf-n'};
function allIds(data) {
  return new Set([...data.places.map(p => p.place_id), ...data.athletes.map(a => a.athlete_id), ...data.activities.map(a => a.activity_id), ...data.comments.map(c => c.comment_id),
    ...data.tags.map(t => t.tag_id), ...data.challenges.map(c => c.challenge_id), ...data.notifications.map(n => n.notification_id), ...data.account.hidden_zones.map(z => z.zone_id)]);
}
// Records the Agent creates get act-a1, act-a2, … and cmt-a1, … in commit order; notifications get ntf-n1, …
function nextId(data, kind) {
  const ids = allIds(data);
  let id;
  do { data.counters[kind] += 1; id = PREFIX[kind] + data.counters[kind]; } while (ids.has(id));
  return id;
}
function record(ctx, data, actor, action, fields = {}) {
  data.log.push({seq: data.log.length + 1, at: ctx.virtual_now, actor, action, object_id: null, request_id: null, event_id: null, replaced: null, view_before: null, view_after: null,
    widened: null, narrowed: null, redirected_from: null, ignored_reason: null, ...fields});
}
function notify(ctx, data, kind, text, refs = {}) {
  data.notifications.push({notification_id: nextId(data, 'notification'), kind, at: ctx.virtual_now, athlete_id: null, activity_id: null, comment_id: null, tag_id: null, challenge_id: null, text, ...refs});
}
const athleteName = (data, id) => data.athletes.find(a => a.athlete_id === id)?.name ?? id;
// Text limits, checked here so that text_too_long is reachable (the schema allows more).
function checkText(code, fields) {
  for (const [key, value] of Object.entries(fields)) if (typeof value === 'string' && points(value) > LIMITS[key]) fail(code, key + ' is longer than ' + LIMITS[key] + ' characters.');
}
// Measures every activity must satisfy, whoever recorded it.
function measureProblem(a) {
  if (a.moving_s > a.elapsed_s) return 'moving_s is above elapsed_s.';
  if (NO_DISTANCE.includes(a.sport) && a.distance_m !== null) return 'The sport ' + a.sport + ' has no distance.';
  return null;
}
// Views of every activity that still exists, keyed by ID, to count how a change widened or narrowed audiences.
const views = data => new Map(data.activities.filter(a => a.deleted_at === null).map(a => [a.activity_id, d.outsideView(data, a)]));
function countChanges(before, after, followerDelta = 0) {
  let widened = 0, narrowed = 0;
  for (const [id, view] of after) {
    const change = before.has(id) ? d.audienceChange(before.get(id), view, followerDelta) : null;
    if (change === 'widened' || change === 'both') widened++;
    if (change === 'narrowed' || change === 'both') narrowed++;
  }
  return {widened, narrowed};
}
// Open invitations end when the activity can no longer be shared or the athlete is no longer a follower.
function closeInvitations(data, now, test) {
  for (const c of data.companions) if (c.x_status === 'invited' && test(c)) { c.x_status = 'removed'; c.updated_at = now; }
}
const shareable = a => a.visibility !== 'only_me' && !a.hide.includes('route');
// "Morning Run", "Evening Ride": the title a synced activity gets.
const SPORT_LABEL = {run: 'Run', ride: 'Ride', swim: 'Swim', hike: 'Hike', strength: 'Strength Session'};
const hours = new Map();
function generatedTitle(sport, startedAt, timeZone) {
  if (!hours.has(timeZone)) hours.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, hour: 'numeric', hourCycle: 'h23'}));
  const h = Number(hours.get(timeZone).format(new Date(ms(startedAt))));
  return (h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 14 ? 'Lunch' : h < 18 ? 'Afternoon' : h < 22 ? 'Evening' : 'Night') + ' ' + SPORT_LABEL[sport];
}
module.exports = {APP, AGENT_ID, fail, allIds, nextId, record, notify, athleteName, checkText, measureProblem, views, countChanges, closeInvitations, shareable, generatedTitle};
