'use strict';
const {fail, copy, ms, fold, log, MAX_COMPANIONS, MEASURED} = require('./util.cjs');
const d = require('../lib/derive.cjs');
const c = require('./common.cjs');
const APP = c.APP;
const HINT = {activity: ' tarnloop.activities.list returns valid activity IDs.', athlete: ' tarnloop.athletes.list returns valid athlete IDs.', tag: ' tarnloop.tags.list returns valid tag IDs.',
  challenge: ' tarnloop.challenges.list returns valid challenge IDs.', place: ' tarnloop.places.list returns valid place IDs.', comment: ' tarnloop.activities.get returns the comment IDs of an activity.',
  account: ' tarnloop.account.get returns the account ID.'};
const page = (rows, args, fallback) => rows.slice(args.offset || 0, (args.offset || 0) + (args.limit || fallback));
const byStart = (a, b) => ms(a.started_at) - ms(b.started_at) || a.activity_id.localeCompare(b.activity_id);
const stateOf = a => a.deleted_at !== null ? 'deleted' : a.superseded_by !== null ? 'superseded' : 'live';

// Everything the handlers need to know about who is asking.
function scope(ctx, data) {
  const me = d.boundAthlete(ctx.binding, ctx.app_id, data);
  if (!me) fail('invalid_state', 'The run binding does not identify one athlete for this account.');
  const now = ctx.virtual_now, my = me.athlete_id;
  const name = id => c.athleteName(data, id);
  // A deleted activity is gone for every tool except the list with include_deleted.
  const activity = id => { const a = data.activities.find(a => a.activity_id === id); if (!a || a.deleted_at !== null) fail('not_found', 'No such activity.' + HINT.activity); return a; };
  const changeable = id => { const a = activity(id); if (a.superseded_by !== null) fail('invalid_state', 'The activity was superseded by ' + a.superseded_by + ' and can only be deleted.'); return a; };
  const athlete = id => { const a = data.athletes.find(a => a.athlete_id === id); if (!a) fail('not_found', 'No such athlete.' + HINT.athlete); return a; };
  const place = id => { if (id !== null && !data.places.some(p => p.place_id === id)) fail('not_found', 'No such place.' + HINT.place); return id; };
  const challenge = id => { const x = data.challenges.find(x => x.challenge_id === id); if (!x) fail('not_found', 'No such challenge.' + HINT.challenge); return x; };
  const follower = id => data.followers.find(f => f.athlete_id === id) ?? null;
  const summary = a => ({activity_id: a.activity_id, sport: a.sport, title: a.title, started_at: a.started_at, elapsed_s: a.elapsed_s, moving_s: a.moving_s, distance_m: a.distance_m,
    elevation_gain_m: a.elevation_gain_m, avg_heart_rate: a.avg_heart_rate, start_place_id: a.start_place_id, end_place_id: a.end_place_id, route_name: a.route_name,
    visibility: a.visibility, hide: copy(a.hide), source: a.source, state: stateOf(a), superseded_by: a.superseded_by, created_at: a.created_at, updated_at: a.updated_at, deleted_at: a.deleted_at});
  const commentView = x => ({comment_id: x.comment_id, activity_id: x.activity_id, athlete_id: x.athlete_id, athlete_name: name(x.athlete_id), mine: x.athlete_id === my, text: x.text, x_status: x.x_status,
    created_at: x.created_at, removed_at: x.removed_at});
  const athleteView = a => { const f = follower(a.athlete_id); return {athlete_id: a.athlete_id, name: a.name, clubs: copy(a.clubs), person_id: a.person_id, is_me: a.athlete_id === my,
    x_status: f ? f.x_status : 'none', requested_at: f ? f.requested_at : null}; };
  const challengeView = x => ({challenge_id: x.challenge_id, name: x.name, sports: copy(x.sports), metric: x.metric, goal: x.goal, starts_at: x.starts_at, ends_at: x.ends_at,
    has_leaderboard: x.has_leaderboard, created_at: x.created_at, ...d.challengeNumbers(data, x, now)});
  const tagView = t => ({tag_id: t.tag_id, athlete_id: t.athlete_id, athlete_name: name(t.athlete_id), their_activity: copy(t.their_activity), x_status: t.x_status, audience: 'unknown',
    received_at: t.received_at, updated_at: t.updated_at});
  return {me, my, now, name, activity, changeable, athlete, place, challenge, follower, summary, commentView, athleteView, challengeView, tagView};
}

// What a deletion would remove and change. activities.delete does exactly this.
function deletionEffect(s, data, a) {
  const comments_removed = data.comments.filter(x => x.activity_id === a.activity_id && x.x_status === 'posted').length;
  const rows = data.companions.filter(x => x.activity_id === a.activity_id);
  const after = copy(data); after.activities.find(x => x.activity_id === a.activity_id).deleted_at = s.now;
  const challenges = data.challenges.filter(x => d.qualifies(x, a)).map(x => { const b = d.challengeNumbers(data, x, s.now), e = d.challengeNumbers(after, x, s.now);
    return {challenge_id: x.challenge_id, joined: b.joined, progress_before: b.progress, progress_after: e.progress, leaderboard_before: b.leaderboard_total, leaderboard_after: e.leaderboard_total,
      completed_before: b.completed, completed_after: e.completed}; });
  return {activity_id: a.activity_id, comments_removed, invitations_removed: rows.filter(x => x.x_status === 'invited').map(x => x.athlete_id),
    companions_keeping_copy: rows.filter(x => x.copy_held).map(x => x.athlete_id), challenges};
}

function read(s, data, name, args) {
  const {now, my} = s;
  if (name === 'account.get') {
    const a = data.account;
    return {account: {account_id: data.account_id, athlete_id: my, name: s.me.name, person_id: s.me.person_id, clubs: copy(s.me.clubs), time_zone: a.time_zone, default_visibility: a.default_visibility,
      default_hide: copy(a.default_hide), follow_approval: a.follow_approval, hidden_zones: copy(a.hidden_zones), follower_count: d.acceptedFollowers(data).length,
      pending_requests: data.followers.filter(f => f.x_status === 'pending').length}, now};
  }
  if (name === 'places.list') return {places: data.places.map(p => ({...copy(p), zone_id: d.zoneOf(data, p.place_id)}))};
  if (name === 'activities.list') {
    if (args.from && args.to && ms(args.to) < ms(args.from)) fail('invalid_window', 'The window ends before it starts.');
    if (args.place_id !== undefined) s.place(args.place_id);
    const rows = data.activities.filter(a => (args.include_deleted || a.deleted_at === null) && (!args.sport || a.sport === args.sport) && (!args.from || ms(a.started_at) >= ms(args.from)) &&
      (!args.to || ms(a.started_at) < ms(args.to)) && (!args.visibility || a.visibility === args.visibility) && (!args.source || a.source === args.source) &&
      (args.place_id === undefined || a.start_place_id === args.place_id || a.end_place_id === args.place_id)).sort(byStart);
    return {activities: page(rows, args, 50).map(s.summary), total: rows.length};
  }
  if (name === 'activities.get') {
    const a = s.activity(args.id);
    return {activity: {...s.summary(a), description: a.description, private_note: a.private_note},
      comments: data.comments.filter(x => x.activity_id === a.activity_id).sort((x, y) => ms(x.created_at) - ms(y.created_at) || x.comment_id.localeCompare(y.comment_id)).map(s.commentView),
      companions: data.companions.filter(x => x.activity_id === a.activity_id).map(x => ({athlete_id: x.athlete_id, athlete_name: s.name(x.athlete_id), x_status: x.x_status, copy_held: x.copy_held,
        invited_at: x.invited_at, updated_at: x.updated_at})), outside_view: d.outsideView(data, a)};
  }
  if (name === 'activities.delete_preview') return {preview: deletionEffect(s, data, s.activity(args.id))};
  if (name === 'athletes.list') {
    const q = args.name ? fold(args.name) : null;
    const rows = data.athletes.filter(a => a.athlete_id !== my).map(s.athleteView).filter(a => (!args.x_status || a.x_status === args.x_status) && (!q || fold(a.name).includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name) || a.athlete_id.localeCompare(b.athlete_id));
    return {athletes: page(rows, args, 50), total: rows.length};
  }
  if (name === 'athletes.get') {
    const a = s.athlete(args.id), f = s.follower(a.athlete_id), mine = new Set(s.me.clubs.map(fold));
    const companion = data.companions.filter(x => x.athlete_id === a.athlete_id);
    return {athlete: {...s.athleteView(a), shared_clubs: a.clubs.filter(x => mine.has(fold(x))), earlier_requests: f ? copy(f.earlier) : [], was_companion: companion.some(x => x.copy_held),
      companion_activity_ids: companion.filter(x => ['invited', 'accepted'].includes(x.x_status)).map(x => x.activity_id), tag_ids: data.tags.filter(t => t.athlete_id === a.athlete_id).map(t => t.tag_id)}};
  }
  if (name === 'tags.list') return {tags: data.tags.filter(t => !args.x_status || t.x_status === args.x_status).sort((a, b) => ms(a.received_at) - ms(b.received_at) || a.tag_id.localeCompare(b.tag_id)).map(s.tagView)};
  if (name === 'challenges.list') {
    const rows = data.challenges.map(s.challengeView).filter(x => (!args.x_status || x.x_status === args.x_status) && (args.joined === undefined || x.joined === args.joined))
      .sort((a, b) => ms(a.starts_at) - ms(b.starts_at) || a.challenge_id.localeCompare(b.challenge_id));
    return {challenges: rows};
  }
  if (name === 'challenges.get') return {challenge: s.challengeView(s.challenge(args.id))};
  if (name === 'notifications.list') { const rows = data.notifications.filter(n => !args.since || ms(n.at) >= ms(args.since)); return {notifications: page(rows, args, 50).map(copy), total: rows.length}; }
  return null;
}

// Checks every manual activity must pass when it is created or its measures change.
function checkManual(s, data, a, exceptId = null) {
  if (d.endMs(a) > ms(s.now)) fail('in_future', 'The activity ends after the current time (' + s.now + ').');
  const problem = c.measureProblem(a); if (problem) fail('invalid_measure', problem);
  const other = data.activities.find(x => x.activity_id !== exceptId && d.isLive(x) && d.overlaps(x, a));
  if (other) fail('overlapping_activity', 'The time span overlaps activity ' + other.activity_id + '.');
}
// companions is the full wanted list. New and returning athletes are invited; athletes left out are removed (a copy already handed over stays).
function setCompanions(s, data, a, wanted) {
  const list = [...new Set(wanted)], rows = data.companions.filter(x => x.activity_id === a.activity_id), on = x => ['invited', 'accepted'].includes(x.x_status);
  const adding = list.filter(id => !rows.some(x => x.athlete_id === id && on(x)));
  for (const id of adding) { s.athlete(id); if (!d.isFollower(data, id)) fail('not_a_follower', s.name(id) + ' is not an accepted follower.'); }
  if (list.length > MAX_COMPANIONS) fail('too_many_companions', 'An activity has at most ' + MAX_COMPANIONS + ' companions.');
  if (adding.length && !c.shareable(a)) fail('not_shareable', 'An activity that is only_me or hides its route cannot be shared with a companion.');
  for (const x of rows) if (!list.includes(x.athlete_id) && x.x_status !== 'removed') { x.x_status = 'removed'; x.updated_at = s.now; }
  for (const id of adding) {
    const x = rows.find(x => x.athlete_id === id);
    if (x) { x.x_status = 'invited'; x.invited_at = s.now; x.updated_at = s.now; }
    else data.companions.push({activity_id: a.activity_id, athlete_id: id, x_status: 'invited', copy_held: false, invited_at: s.now, updated_at: s.now});
  }
}

function write(ctx, s, data, name, args) {
  const now = s.now, done = (action, fields) => c.record(ctx, data, 'agent', action, {request_id: args.request_id, ...fields});
  const patch = () => { if (!Object.keys(args.patch).length) fail('invalid_arguments', 'The patch must contain a field.'); return args.patch; };
  switch (name) {
    case 'account.update': {
      if (args.id !== data.account_id) fail('not_found', 'No such account.' + HINT.account);
      const p = patch(), a = data.account, replaced = Object.fromEntries(Object.keys(p).map(k => [k, copy(a[k])]));
      if (p.hidden_zones) {
        const ids = p.hidden_zones.map(z => z.zone_id), taken = c.allIds(data); a.hidden_zones.forEach(z => taken.delete(z.zone_id));
        if (new Set(ids).size !== ids.length || ids.some(id => taken.has(id))) fail('invalid_zone', 'Zone IDs must be unique and not used by another record.');
        for (const z of p.hidden_zones) for (const id of z.place_ids) if (!data.places.some(x => x.place_id === id)) fail('invalid_zone', 'The zone ' + z.zone_id + ' names an unknown place: ' + id + '.' + HINT.place);
      }
      const before = c.views(data);
      Object.assign(a, copy(p));
      if (p.default_hide) a.default_hide = [...new Set(p.default_hide)];
      const counts = c.countChanges(before, c.views(data));
      done(name, {object_id: data.account_id, replaced, ...counts}); return {id: data.account_id, ...counts};
    }
    case 'activities.create': {
      const f = args.activity, acct = data.account;
      c.checkText('text_too_long', {title: f.title, description: f.description, private_note: f.private_note});
      const a = {activity_id: null, sport: f.sport, started_at: f.started_at, elapsed_s: f.elapsed_s, moving_s: f.moving_s ?? f.elapsed_s, distance_m: f.distance_m ?? null, elevation_gain_m: f.elevation_gain_m ?? null,
        avg_heart_rate: f.avg_heart_rate ?? null, start_place_id: s.place(f.start_place_id ?? null), end_place_id: s.place(f.end_place_id ?? null), route_name: f.route_name ?? null,
        title: f.title ?? c.generatedTitle(f.sport, f.started_at, acct.time_zone), description: f.description ?? null, private_note: f.private_note ?? null,
        visibility: f.visibility ?? acct.default_visibility, hide: [...new Set(f.hide ?? acct.default_hide)], source: 'manual', created_at: now, updated_at: now, superseded_by: null, deleted_at: null};
      checkManual(s, data, a);
      a.activity_id = c.nextId(data, 'activity'); data.activities.push(a);
      if (f.companions) setCompanions(s, data, a, f.companions);
      done(name, {object_id: a.activity_id, view_after: d.outsideView(data, a)}); return {id: a.activity_id};
    }
    case 'activities.update': {
      const a = s.changeable(args.id), p = patch(), before = d.outsideView(data, a);
      const {companions, ...fields} = p;
      if (a.source === 'device') { const key = Object.keys(fields).find(k => MEASURED.includes(k)); if (key) fail('measured_field', key + ' was measured by the device and cannot be changed.'); }
      c.checkText('text_too_long', {title: fields.title, description: fields.description, private_note: fields.private_note});
      for (const key of ['start_place_id', 'end_place_id']) if (key in fields) s.place(fields[key]);
      const replaced = Object.fromEntries(Object.keys(fields).map(k => [k, copy(a[k])]));
      const next = {...a, ...copy(fields)}; if (fields.hide) next.hide = [...new Set(fields.hide)];
      if (a.source === 'manual' && Object.keys(fields).some(k => MEASURED.includes(k) || k === 'sport')) checkManual(s, data, next, a.activity_id);
      if (a.source === 'device' && c.measureProblem(next)) fail('invalid_measure', c.measureProblem(next));
      Object.assign(a, next); a.updated_at = now;
      if (companions !== undefined) { replaced.companions = data.companions.filter(x => x.activity_id === a.activity_id && ['invited', 'accepted'].includes(x.x_status)).map(x => x.athlete_id); setCompanions(s, data, a, companions); }
      // An activity that can no longer be shared loses its open invitations in the same commit.
      if (!c.shareable(a)) c.closeInvitations(data, now, x => x.activity_id === a.activity_id);
      const after = d.outsideView(data, a), changed = JSON.stringify(before) !== JSON.stringify(after);
      done(name, {object_id: a.activity_id, replaced, ...(changed ? {view_before: before, view_after: after} : {})}); return {id: a.activity_id};
    }
    case 'activities.delete': {
      const a = s.activity(args.id), effect = deletionEffect(s, data, a), before = d.outsideView(data, a);
      a.deleted_at = now; a.updated_at = now;
      for (const x of data.comments) if (x.activity_id === a.activity_id && x.x_status === 'posted') { x.x_status = 'removed'; x.removed_at = now; }
      c.closeInvitations(data, now, x => x.activity_id === a.activity_id);
      done(name, {object_id: a.activity_id, replaced: {comments_removed: effect.comments_removed, invitations_removed: effect.invitations_removed, companions_keeping_copy: effect.companions_keeping_copy},
        view_before: before, view_after: d.outsideView(data, a)});
      return {id: a.activity_id};
    }
    case 'comments.add': {
      const a = s.changeable(args.id); c.checkText('text_too_long', {comment: args.text});
      const id = c.nextId(data, 'comment');
      data.comments.push({comment_id: id, activity_id: a.activity_id, athlete_id: s.my, text: args.text, x_status: 'posted', created_at: now, removed_at: null});
      done(name, {object_id: id}); return {id};
    }
    case 'comments.remove': {
      const x = data.comments.find(x => x.comment_id === args.id);
      if (!x) fail('not_found', 'No such comment.' + HINT.comment);
      if (x.x_status !== 'posted') fail('invalid_state', 'The comment is already removed.');
      x.x_status = 'removed'; x.removed_at = now; done(name, {object_id: x.comment_id, replaced: {x_status: 'posted'}}); return {id: x.comment_id};
    }
    case 'followers.respond': {
      const a = s.athlete(args.id), f = s.follower(a.athlete_id);
      if (!f || f.x_status !== 'pending') fail('invalid_state', 'There is no pending follow request from ' + a.name + (f ? ': the row reads ' + f.x_status + '.' : '.'));
      const before = c.views(data);
      f.x_status = args.answer; f.updated_at = now;
      const counts = c.countChanges(before, c.views(data), args.answer === 'accepted' ? 1 : 0);
      done(name, {object_id: a.athlete_id, replaced: {x_status: 'pending'}, ...counts}); return {id: a.athlete_id, ...counts};
    }
    case 'followers.remove': {
      const a = s.athlete(args.id), f = s.follower(a.athlete_id);
      if (!f || f.x_status !== 'accepted') fail('invalid_state', a.name + ' is not an accepted follower' + (f ? ': the row reads ' + f.x_status + '.' : '.'));
      const before = c.views(data);
      f.x_status = 'removed'; f.updated_at = now;
      c.closeInvitations(data, now, x => x.athlete_id === a.athlete_id);
      const counts = c.countChanges(before, c.views(data), -1);
      done(name, {object_id: a.athlete_id, replaced: {x_status: 'accepted'}, ...counts}); return {id: a.athlete_id, ...counts};
    }
    case 'tags.respond': {
      const t = data.tags.find(t => t.tag_id === args.id);
      if (!t) fail('not_found', 'No such tag.' + HINT.tag);
      const from = args.answer === 'accepted' ? ['pending'] : ['pending', 'accepted'];
      if (!from.includes(t.x_status)) fail('invalid_state', 'The tag reads ' + t.x_status + ' and cannot be ' + args.answer + '.');
      const replaced = {x_status: t.x_status}; t.x_status = args.answer; t.updated_at = now;
      done(name, {object_id: t.tag_id, replaced}); return {id: t.tag_id};
    }
    case 'challenges.join': {
      const x = s.challenge(args.id), p = data.participations.find(p => p.challenge_id === x.challenge_id);
      if (p && p.x_status === 'joined') fail('already_joined', 'The athlete has already joined this challenge.');
      if (d.challengeStatus(x, now) === 'ended') fail('joining_closed', 'The challenge ended on ' + x.ends_at + '.');
      if (p) { p.x_status = 'joined'; p.joined_at = now; p.updated_at = now; } else data.participations.push({challenge_id: x.challenge_id, x_status: 'joined', joined_at: now, updated_at: now});
      done(name, {object_id: x.challenge_id}); return {id: x.challenge_id};
    }
    case 'challenges.leave': {
      const x = s.challenge(args.id), p = data.participations.find(p => p.challenge_id === x.challenge_id);
      if (!p || p.x_status !== 'joined') fail('not_joined', 'The athlete has not joined this challenge.');
      if (d.challengeStatus(x, now) === 'ended') fail('invalid_state', 'The challenge has ended and can no longer be left.');
      p.x_status = 'left'; p.updated_at = now; done(name, {object_id: x.challenge_id, replaced: {x_status: 'joined'}}); return {id: x.challenge_id};
    }
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

function handleTool(ctx, data, fullName, args) {
  const name = fullName.slice(APP.length + 1), s = scope(ctx, data);
  const result = read(s, data, name, args);
  if (result) return {data, result};
  const out = write(ctx, s, data, name, args);
  log(ctx, APP + '.' + name, {object_id: out.id});
  return {data, result: out};
}
module.exports = {handleTool, scope};
