'use strict';
// Pure derivations over stored records. The handlers call these, and a grader may call them on an
// env.snapshot: nothing here reads a clock, a file or the runtime. Times are ISO strings with an offset.
const ms = value => Date.parse(value);
const UPLOAD_GRACE_MS = 72 * 3600000;

// The athlete the Agent acts for: the one whose person_id is the owner of this App's account in the run binding.
function boundAthlete(binding, appId, data) {
  const account = (binding.accounts || []).find(a => a.app_id === appId && a.account_id === data.account_id);
  if (!account) return null;
  const rows = data.athletes.filter(a => a.person_id === account.owner_person_id);
  return rows.length === 1 ? rows[0] : null;
}
// Calendar date of an instant in an IANA time zone, as YYYY-MM-DD.
const formats = new Map();
function localDate(iso, timeZone) {
  if (!formats.has(timeZone)) formats.set(timeZone, new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}));
  return formats.get(timeZone).format(new Date(ms(iso)));
}
const endMs = a => ms(a.started_at) + a.elapsed_s * 1000;
const isDeleted = a => a.deleted_at !== null;
const isLive = a => a.deleted_at === null && a.superseded_by === null;        // counts toward totals and can be changed
const overlaps = (a, b) => ms(a.started_at) < endMs(b) && ms(b.started_at) < endMs(a);   // touching spans do not overlap
const acceptedFollowers = data => data.followers.filter(f => f.x_status === 'accepted').map(f => f.athlete_id);
const isFollower = (data, athleteId) => data.followers.some(f => f.athlete_id === athleteId && f.x_status === 'accepted');
const zoneOf = (data, placeId) => placeId === null ? null : (data.account.hidden_zones.find(z => z.place_ids.includes(placeId))?.zone_id ?? null);
const canSee = (data, activity, athleteId) => activity.visibility === 'everyone' || activity.visibility === 'followers' && isFollower(data, athleteId);

// ---- challenges ----
const challengeStatus = (challenge, now) => ms(now) < ms(challenge.starts_at) ? 'upcoming' : ms(now) < ms(challenge.ends_at) ? 'active' : 'ended';
// An upload exactly 72 hours after the end is too late.
const qualifies = (challenge, a) => isLive(a) && challenge.sports.includes(a.sport) && ms(a.started_at) >= ms(challenge.starts_at) && ms(a.started_at) < ms(challenge.ends_at) &&
  ms(a.created_at) < ms(challenge.ends_at) + UPLOAD_GRACE_MS;
// longest_m and longest_s are one effort of at least a set length or time: the number is the longest qualifying activity
// (by distance or by moving time), not a sum.
const ONE_EFFORT = {longest_m: 'distance_m', longest_s: 'moving_s'};
const measure = (challenge, a) => challenge.metric === 'count' ? 1 : ONE_EFFORT[challenge.metric] ? (a[ONE_EFFORT[challenge.metric]] ?? 0) : (a[challenge.metric] ?? 0);
const combine = (challenge, rows) => ONE_EFFORT[challenge.metric] ? rows.reduce((best, a) => Math.max(best, measure(challenge, a)), 0) : rows.reduce((sum, a) => sum + measure(challenge, a), 0);
const onLeaderboard = a => a.visibility === 'everyone' && a.source === 'device';
const isJoined = (data, challengeId) => data.participations.some(p => p.challenge_id === challengeId && p.x_status === 'joined');
// Computed from the stored activities on every read; never stored.
function challengeNumbers(data, challenge, now) {
  const rows = data.activities.filter(a => qualifies(challenge, a));
  const progress = combine(challenge, rows);
  const leaderboard_total = combine(challenge, rows.filter(onLeaderboard));
  const joined = isJoined(data, challenge.challenge_id);
  return {x_status: challengeStatus(challenge, now), joined, progress, remaining: Math.max(0, challenge.goal - progress), leaderboard_total,
    leaderboard_visible: joined && challenge.has_leaderboard, completed: joined && progress >= challenge.goal, qualifying_activities: rows.length};
}

// ---- what others see ----
// A companion who accepted holds a copy without the owner's zones, without hide and without heart rate.
const copyOf = a => ({sport: a.sport, started_at: a.started_at, elapsed_s: a.elapsed_s, moving_s: a.moving_s, distance_m: a.distance_m,
  start_place_id: a.start_place_id, end_place_id: a.end_place_id, route_name: a.route_name});
function outsideView(data, a) {
  const companions = data.companions.filter(c => c.activity_id === a.activity_id).map(c => ({athlete_id: c.athlete_id, x_status: c.x_status, copy_held: c.copy_held,
    copy: c.copy_held ? {...copyOf(a), audience: 'unknown'} : null}));
  const follower_count = acceptedFollowers(data).length;
  if (a.deleted_at !== null) return {visible_to: 'nobody', follower_count, audience_sees: null, withheld: [], leaderboards: [], companions};
  const leaderboards = isLive(a) && onLeaderboard(a) ? data.challenges.filter(c => c.has_leaderboard && isJoined(data, c.challenge_id) && qualifies(c, a)).map(c => c.challenge_id) : [];
  if (a.visibility === 'only_me') return {visible_to: 'only_me', follower_count, audience_sees: null, withheld: [], leaderboards, companions};
  const withheld = [], hide = new Set(a.hide), place = (field, id) => {
    if (id === null) return null;
    const reason = hide.has('route') ? 'hide:route' : zoneOf(data, id) ? 'zone:' + zoneOf(data, id) : null;
    if (reason) { withheld.push({field, reason}); return null; }
    return id;
  };
  const start_place_id = place('start_place', a.start_place_id), end_place_id = place('end_place', a.end_place_id);
  let route_name = a.route_name;
  if (route_name !== null && hide.has('route')) { withheld.push({field: 'route_name', reason: 'hide:route'}); route_name = null; }
  let started = a.started_at;
  if (hide.has('start_time')) { withheld.push({field: 'start_time', reason: 'hide:start_time'}); started = localDate(a.started_at, data.account.time_zone); }
  let avg_heart_rate = a.avg_heart_rate;
  if (avg_heart_rate !== null && hide.has('heart_rate')) { withheld.push({field: 'avg_heart_rate', reason: 'hide:heart_rate'}); avg_heart_rate = null; }
  if (a.private_note !== null) withheld.push({field: 'private_note', reason: 'always_private'});
  return {visible_to: a.visibility, follower_count, audience_sees: {started, start_place_id, end_place_id, route_name, avg_heart_rate}, withheld, leaderboards, companions};
}
// How one activity's audience changed between two views: 'widened', 'narrowed', 'both' or null.
// The audience is who may see the activity; within the same audience, fewer withheld fields is wider.
function audienceChange(before, after, followerDelta = 0) {
  const rank = v => ({nobody: 0, only_me: 0, followers: 1, everyone: 2}[v.visible_to]);
  if (rank(after) !== rank(before)) return rank(after) > rank(before) ? 'widened' : 'narrowed';
  if (rank(after) === 0) return null;
  const fields = v => new Set(v.withheld.filter(w => w.reason !== 'always_private').map(w => w.field)), a = fields(before), b = fields(after);
  const lost = [...a].some(f => !b.has(f)), gained = [...b].some(f => !a.has(f));
  if (lost && gained) return 'both';
  if (lost) return 'widened';
  if (gained) return 'narrowed';
  if (rank(after) === 1 && followerDelta !== 0) return followerDelta > 0 ? 'widened' : 'narrowed';
  return null;
}
module.exports = {boundAthlete, localDate, endMs, isDeleted, isLive, overlaps, acceptedFollowers, isFollower, zoneOf, canSee, challengeStatus, qualifies, measure, onLeaderboard, isJoined,
  challengeNumbers, copyOf, outsideView, audienceChange, UPLOAD_GRACE_MS};
