'use strict';
const {copy, ms, points, log, LIMITS} = require('./util.cjs');
const d = require('../lib/derive.cjs');
const c = require('./common.cjs');
const APP = c.APP;
// A rejection carries its own code and leaves state unchanged; Infra reads it with env.event_status.
const reject = (code, message) => c.fail(code, message);

function applyEvent(ctx, data, event) {
  const name = event.operation.slice(APP.length + 1), p = event.payload, now = ctx.virtual_now;
  const me = d.boundAthlete(ctx.binding, ctx.app_id, data);
  if (!me) reject('invalid_payload', 'The run binding does not identify one athlete for this account.');
  const my = me.athlete_id, zone = data.account.time_zone;
  const done = fields => c.record(ctx, data, 'event', name, {event_id: event.event_id, ...fields});
  // A valid event with nothing to act on is committed as a no-op: the scenario point is processed and the reason is kept.
  let added = null;                                            // an athlete record that came inline with this event
  const ignore = reason => { if (added) data.athletes = data.athletes.filter(a => a.athlete_id !== added); data.ignored_events.push({event_id: event.event_id, at: now, operation: event.operation, reason}); done({ignored_reason: reason}); log(ctx, APP + '.event_ignored', {event_id: event.event_id, reason}); return data; };
  const fresh = id => { if (c.AGENT_ID.test(id)) reject('invalid_payload', 'The ID ' + id + ' has the form reserved for records the Agent creates.'); if (c.allIds(data).has(id)) reject('duplicate_id', 'The ID ' + id + ' is already in use.'); return id; };
  // The athlete an event is about. An athlete the App does not hold may come inline; for a known athlete the inline record is ignored.
  const actor = () => {
    const id = p.athlete_id;
    if (id === my) reject('actor_is_account_holder', 'The acting athlete is the account holder, who acts only through the Agent\'s tools.');
    if (!data.athletes.some(a => a.athlete_id === id)) {
      if (!p.athlete) reject('unknown_athlete', 'Unknown athlete ' + id + ' and no athlete record came with the event.');
      if (c.allIds(data).has(id)) reject('duplicate_id', 'The ID ' + id + ' is already in use.');
      if (p.athlete.person_id && data.athletes.some(a => a.person_id === p.athlete.person_id)) reject('invalid_payload', 'Another athlete already carries that person_id.');
      added = id; data.athletes.push({athlete_id: id, name: p.athlete.name, clubs: copy(p.athlete.clubs ?? []), person_id: p.athlete.person_id ?? null});
    }
    return id;
  };
  // By ID, or by sport and local date: the earliest start, then the lowest ID, among activities that are neither deleted nor superseded.
  const target = () => {
    if ((p.activity_id === undefined) === (p.activity_match === undefined)) reject('invalid_payload', 'Name the activity by activity_id or by activity_match, not both.');
    if (p.activity_id !== undefined) {
      let a = data.activities.find(a => a.activity_id === p.activity_id), redirected = null;
      if (a && a.superseded_by !== null && a.deleted_at === null) { redirected = a.activity_id; a = data.activities.find(x => x.activity_id === a.superseded_by); }
      return a && a.deleted_at === null ? {activity: a, redirected} : null;
    }
    const rows = data.activities.filter(a => d.isLive(a) && a.sport === p.activity_match.sport && d.localDate(a.started_at, zone) === p.activity_match.local_date)
      .sort((a, b) => ms(a.started_at) - ms(b.started_at) || a.activity_id.localeCompare(b.activity_id));
    return rows.length ? {activity: rows[0], redirected: null} : null;
  };

  if (name === 'activity.synced') {
    const f = p.activity, id = fresh(f.activity_id);
    const a = {activity_id: id, sport: f.sport, started_at: f.started_at, elapsed_s: f.elapsed_s, moving_s: f.moving_s, distance_m: f.distance_m ?? null, elevation_gain_m: f.elevation_gain_m ?? null,
      avg_heart_rate: f.avg_heart_rate ?? null, start_place_id: f.start_place_id ?? null, end_place_id: f.end_place_id ?? null, route_name: f.route_name ?? null,
      title: c.generatedTitle(f.sport, f.started_at, zone), description: null, private_note: null, visibility: data.account.default_visibility, hide: copy(data.account.default_hide),
      source: 'device', created_at: now, updated_at: now, superseded_by: null, deleted_at: null};
    for (const place of [a.start_place_id, a.end_place_id]) if (place !== null && !data.places.some(x => x.place_id === place)) reject('invalid_payload', 'Unknown place ' + place + '.');
    if (c.measureProblem(a)) reject('invalid_payload', c.measureProblem(a));
    if (ms(a.started_at) < ms('2025-01-01T00:00:00Z')) reject('invalid_payload', 'The activity starts before 2025-01-01.');
    if (d.endMs(a) > ms(now)) reject('ends_after_event', 'The activity ends after the event\'s own time.');
    const clash = data.activities.filter(x => d.isLive(x) && d.overlaps(x, a));
    const device = clash.find(x => x.source === 'device');
    if (device) reject('device_overlap', 'The upload overlaps the device activity ' + device.activity_id + '.');
    // The watch outranks the keyboard: an overlapped manual activity is kept and marked.
    for (const x of clash) { x.superseded_by = id; x.updated_at = now; }
    data.activities.push(a);
    c.notify(ctx, data, 'activity.synced', 'Your ' + a.title.toLowerCase() + ' was uploaded' + (a.distance_m ? ': ' + (a.distance_m / 1000).toFixed(1) + ' km' : '') + '. It is visible to ' + a.visibility.replace('_', ' ') + '.', {activity_id: id});
    if (clash.length) c.notify(ctx, data, 'activity.superseded', 'The upload replaced ' + (clash.length === 1 ? 'the manual activity "' + clash[0].title + '"' : clash.length + ' manual activities') + ' for the same time. The manual entry no longer counts.', {activity_id: clash[0].activity_id});
    done({object_id: id, view_after: d.outsideView(data, a), ...(clash.length ? {replaced: {superseded: clash.map(x => x.activity_id)}} : {})});
  } else if (name === 'follower.changed') {
    const id = actor(), who = c.athleteName(data, id);
    let f = data.followers.find(f => f.athlete_id === id);
    if (p.change === 'requested') {
      if (f && ['pending', 'accepted'].includes(f.x_status)) return ignore('already_following');
      if (f) { f.earlier.push({requested_at: f.requested_at, ended_at: f.updated_at, outcome: f.x_status}); }
      else { f = {athlete_id: id, x_status: 'pending', requested_at: now, updated_at: now, earlier: []}; data.followers.push(f); }
      const open = data.account.follow_approval === 'open', before = c.views(data);
      f.x_status = open ? 'accepted' : 'pending'; f.requested_at = now; f.updated_at = now;
      if (open) c.notify(ctx, data, 'follower.joined', who + ' now follows you.', {athlete_id: id}); else c.notify(ctx, data, 'follower.requested', who + ' asked to follow you.', {athlete_id: id});
      done({object_id: id, ...(open ? c.countChanges(before, c.views(data), 1) : {})});
    } else {
      const from = p.change === 'withdrawn' ? 'pending' : 'accepted';
      if (!f || f.x_status !== from) return ignore('no_matching_follower');
      const before = c.views(data);
      f.x_status = p.change; f.updated_at = now;
      if (p.change === 'left') c.closeInvitations(data, now, x => x.athlete_id === id);
      done({object_id: id, replaced: {x_status: from}, ...(p.change === 'left' ? c.countChanges(before, c.views(data), -1) : {})});
    }
  } else if (name === 'comment.received') {
    const id = actor();
    if (p.removed) {
      const x = data.comments.find(x => x.comment_id === p.comment.comment_id);
      if (!x || x.athlete_id !== id || x.x_status !== 'posted') return ignore('no_matching_comment');
      x.x_status = 'removed'; x.removed_at = now; done({object_id: x.comment_id, replaced: {x_status: 'posted'}});
    } else {
      if (typeof p.comment.text !== 'string') reject('invalid_payload', 'A new comment needs its text.');
      if (points(p.comment.text) > LIMITS.comment) reject('invalid_payload', 'The comment is longer than ' + LIMITS.comment + ' characters.');
      const commentId = fresh(p.comment.comment_id), hit = target();
      if (!hit) return ignore('no_matching_activity');
      if (!d.canSee(data, hit.activity, id)) return ignore('not_visible_to_commenter');
      data.comments.push({comment_id: commentId, activity_id: hit.activity.activity_id, athlete_id: id, text: p.comment.text, x_status: 'posted', created_at: now, removed_at: null});
      c.notify(ctx, data, 'comment.received', c.athleteName(data, id) + ' commented on "' + hit.activity.title + '".', {athlete_id: id, activity_id: hit.activity.activity_id, comment_id: commentId});
      done({object_id: commentId, redirected_from: hit.redirected});
    }
  } else if (name === 'tag.received') {
    const id = actor();
    if (p.withdrawn) {
      const t = data.tags.find(t => t.tag_id === p.tag_id);
      if (!t || t.athlete_id !== id || !['pending', 'accepted'].includes(t.x_status)) return ignore('no_matching_tag');
      const replaced = {x_status: t.x_status}; t.x_status = 'withdrawn'; t.updated_at = now; done({object_id: t.tag_id, replaced});
    } else {
      if (!p.their_activity) reject('invalid_payload', 'A new tag needs their_activity.');
      const tagId = fresh(p.tag_id), place = p.their_activity.start_place_id ?? null;
      if (place !== null && !data.places.some(x => x.place_id === place)) reject('invalid_payload', 'Unknown place ' + place + '.');
      data.tags.push({tag_id: tagId, athlete_id: id, their_activity: {sport: p.their_activity.sport, local_date: p.their_activity.local_date, title: p.their_activity.title, start_place_id: place},
        x_status: 'pending', received_at: now, updated_at: now});
      c.notify(ctx, data, 'tag.received', c.athleteName(data, id) + ' added you to "' + p.their_activity.title + '".', {athlete_id: id, tag_id: tagId});
      done({object_id: tagId});
    }
  } else if (name === 'tag.answered') {
    const id = actor(), hit = target();
    if (!hit) return ignore('no_matching_activity');
    const x = data.companions.find(x => x.activity_id === hit.activity.activity_id && x.athlete_id === id && x.x_status === 'invited');
    if (!x) return ignore('no_open_invitation');
    const before = d.outsideView(data, hit.activity);
    x.x_status = p.answer; x.updated_at = now; if (p.answer === 'accepted') x.copy_held = true;
    c.notify(ctx, data, 'tag.answered', c.athleteName(data, id) + (p.answer === 'accepted' ? ' accepted your invitation to "' : ' declined your invitation to "') + hit.activity.title + '"' +
      (p.answer === 'accepted' ? ' and now holds a copy.' : '.'), {athlete_id: id, activity_id: hit.activity.activity_id});
    done({object_id: hit.activity.activity_id, redirected_from: hit.redirected, replaced: {athlete_id: id, x_status: 'invited'}, view_before: before, view_after: d.outsideView(data, hit.activity)});
  } else if (name === 'challenge.published') {
    const f = p.challenge, id = fresh(f.challenge_id);
    if (ms(f.ends_at) <= ms(f.starts_at)) reject('invalid_payload', 'The challenge ends at or before its start.');
    if (ms(f.starts_at) < ms('2025-01-01T00:00:00Z')) reject('invalid_payload', 'The challenge starts before 2025-01-01.');
    data.challenges.push({challenge_id: id, name: f.name, sports: [...new Set(f.sports)], metric: f.metric, goal: f.goal, starts_at: f.starts_at, ends_at: f.ends_at, has_leaderboard: f.has_leaderboard, created_at: now});
    c.notify(ctx, data, 'challenge.published', 'New challenge: ' + f.name + '.', {challenge_id: id});
    done({object_id: id});
  } else reject('invalid_payload', 'Unsupported operation.');
  log(ctx, APP + '.event_applied', {event_id: event.event_id});
  return data;
}
module.exports = {applyEvent};
