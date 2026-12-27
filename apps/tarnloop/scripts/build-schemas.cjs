#!/usr/bin/env node
'use strict';
// Generates tools.json, schemas/seed.schema.json and schemas/events.schema.json from one description,
// so the three files cannot drift apart. Run with --check to compare without writing.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'tarnloop';

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TS = {type: 'string', format: 'date-time'};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const BOOL = {type: 'boolean'};
const nul = s => ({anyOf: [s, {type: 'null'}]});
// Text limits are checked in the handlers, in Unicode code points, so the schema allows more than the limit.
const text = (max, min = 1) => ({type: 'string', minLength: min, maxLength: max});
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems = 1000, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const count = {type: 'integer', minimum: 0};
const SPORT = {enum: ['run', 'ride', 'swim', 'hike', 'strength']};
const VISIBILITY = {enum: ['everyone', 'followers', 'only_me']};
const HIDE = arr({enum: ['route', 'start_time', 'heart_rate']}, 3);
const METRIC = {enum: ['distance_m', 'moving_s', 'elevation_gain_m', 'count', 'longest_m', 'longest_s']};
const SECONDS = {type: 'integer', minimum: 1, maximum: 172800};
const METRES = {type: 'integer', minimum: 0, maximum: 2000000};
const HEART = {type: 'integer', minimum: 30, maximum: 240};
const FOLLOWER = ['pending', 'accepted', 'declined', 'withdrawn', 'removed', 'left'];
const NOTIFICATION_KINDS = ['activity.synced', 'activity.superseded', 'follower.requested', 'follower.joined', 'comment.received', 'tag.received', 'tag.answered', 'challenge.published'];
const IGNORED = ['no_matching_activity', 'not_visible_to_commenter', 'no_open_invitation', 'no_matching_follower', 'already_following', 'no_matching_comment', 'no_matching_tag'];
const TITLE = text(400), LONG = text(4000), COMMENT = text(2000);

// ---- stored records (seed and state) ----
const zone = obj({zone_id: ID, name: text(100), place_ids: arr(ID, 28, {minItems: 1, uniqueItems: true})});
const settings = {default_visibility: VISIBILITY, default_hide: HIDE, follow_approval: {enum: ['required', 'open']}, hidden_zones: arr(zone, 20)};
const place = obj({place_id: ID, name: text(100), area: text(100)});
const athlete = obj({athlete_id: ID, name: text(100), clubs: arr(text(100), 10), person_id: nul(ID)});
const earlier = obj({requested_at: TS, ended_at: TS, outcome: {enum: ['declined', 'withdrawn', 'removed', 'left']}});
const follower = obj({athlete_id: ID, x_status: {enum: FOLLOWER}, requested_at: TS, updated_at: TS, earlier: arr(earlier, 50)});
const measures = {sport: SPORT, started_at: TS, elapsed_s: SECONDS, moving_s: SECONDS, distance_m: nul(METRES), elevation_gain_m: nul(METRES), avg_heart_rate: nul(HEART),
  start_place_id: nul(ID), end_place_id: nul(ID), route_name: nul(text(100))};
const activity = obj({activity_id: ID, ...measures, title: TITLE, description: nul(LONG), private_note: nul(LONG), visibility: VISIBILITY, hide: HIDE, source: {enum: ['device', 'manual']},
  created_at: TS, updated_at: TS, superseded_by: nul(ID), deleted_at: nul(TS)});
const companion = obj({activity_id: ID, athlete_id: ID, x_status: {enum: ['invited', 'accepted', 'declined', 'removed']}, copy_held: BOOL, invited_at: TS, updated_at: TS});
const theirActivity = obj({sport: SPORT, local_date: DATE, title: text(100), start_place_id: nul(ID)});
const tag = obj({tag_id: ID, athlete_id: ID, their_activity: theirActivity, x_status: {enum: ['pending', 'accepted', 'declined', 'withdrawn']}, received_at: TS, updated_at: TS});
const comment = obj({comment_id: ID, activity_id: ID, athlete_id: ID, text: COMMENT, x_status: {enum: ['posted', 'removed']}, created_at: TS, removed_at: nul(TS)});
const challengeFields = {challenge_id: ID, name: text(100), sports: arr(SPORT, 5, {minItems: 1}), metric: METRIC, goal: {type: 'integer', minimum: 1, maximum: 100000000}, starts_at: TS, ends_at: TS, has_leaderboard: BOOL};
const challenge = obj({...challengeFields, created_at: TS});
const participation = obj({challenge_id: ID, x_status: {enum: ['joined', 'left']}, joined_at: TS, updated_at: TS});
const notification = obj({notification_id: ID, kind: {enum: NOTIFICATION_KINDS}, at: TS, athlete_id: nul(ID), activity_id: nul(ID), comment_id: nul(ID), tag_id: nul(ID), challenge_id: nul(ID), text: text(400)});
const ignored = obj({event_id: ID, at: TS, operation: text(100), reason: {enum: IGNORED}});
const logRow = obj({seq: {type: 'integer', minimum: 1}, at: TS, actor: {enum: ['agent', 'event']}, action: text(80), object_id: nul(ID), request_id: nul(text(100)), event_id: nul(ID),
  replaced: nul({type: 'object'}), view_before: nul({type: 'object'}), view_after: nul({type: 'object'}), widened: nul(count), narrowed: nul(count), redirected_from: nul(ID), ignored_reason: nul({enum: IGNORED})});
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:tarnloop:seed:1',
  ...obj({
    account_id: ID,
    account: obj({athlete_id: ID, time_zone: text(64), ...settings}),
    places: arr(place, 200), athletes: arr(athlete, 500), followers: arr(follower, 500), activities: arr(activity, 5000), companions: arr(companion, 5000), tags: arr(tag, 2000),
    comments: arr(comment, 10000), challenges: arr(challenge, 500), participations: arr(participation, 500), notifications: arr(notification, 10000), ignored_events: arr(ignored, 10000),
    log: arr(logRow, 50000), counters: obj({activity: count, comment: count, notification: count})
  })
};

// ---- events ----
const match = obj({sport: SPORT, local_date: DATE});
const inline = obj({name: text(100), clubs: arr(text(100), 10), person_id: ID}, ['name']);
const eventPayloads = {
  'activity.synced': obj({activity: obj({activity_id: ID, ...measures}, ['activity_id', 'sport', 'started_at', 'elapsed_s', 'moving_s'])}),
  'follower.changed': obj({athlete_id: ID, change: {enum: ['requested', 'withdrawn', 'left']}, athlete: inline}, ['athlete_id', 'change']),
  'comment.received': obj({athlete_id: ID, athlete: inline, activity_id: ID, activity_match: match, comment: obj({comment_id: ID, text: COMMENT}, ['comment_id']), removed: BOOL}, ['athlete_id', 'comment']),
  'tag.received': obj({tag_id: ID, athlete_id: ID, athlete: inline, their_activity: obj({sport: SPORT, local_date: DATE, title: text(100), start_place_id: nul(ID)}, ['sport', 'local_date', 'title']), withdrawn: BOOL}, ['tag_id', 'athlete_id']),
  'tag.answered': obj({athlete_id: ID, athlete: inline, activity_id: ID, activity_match: match, answer: {enum: ['accepted', 'declined']}}, ['athlete_id', 'answer']),
  'challenge.published': obj({challenge: obj(challengeFields)})
};
const events = {oneOf: Object.entries(eventPayloads).map(([name, payload]) => obj({event_id: ID, at: TS, operation: {const: APP + '.' + name}, payload}))};

// ---- tool results ----
const STATE = {enum: ['live', 'superseded', 'deleted']};
const summary = obj({activity_id: ID, sport: SPORT, title: TITLE, started_at: TS, elapsed_s: SECONDS, moving_s: SECONDS, distance_m: nul(METRES), elevation_gain_m: nul(METRES), avg_heart_rate: nul(HEART),
  start_place_id: nul(ID), end_place_id: nul(ID), route_name: nul(text(100)), visibility: VISIBILITY, hide: HIDE, source: {enum: ['device', 'manual']}, state: STATE, superseded_by: nul(ID),
  created_at: TS, updated_at: TS, deleted_at: nul(TS)});
const full = obj({...summary.properties, description: nul(LONG), private_note: nul(LONG)});
const copyHeld = obj({sport: SPORT, started_at: TS, elapsed_s: SECONDS, moving_s: SECONDS, distance_m: nul(METRES), start_place_id: nul(ID), end_place_id: nul(ID), route_name: nul(text(100)), audience: {const: 'unknown'}});
const outsideView = obj({visible_to: {enum: ['everyone', 'followers', 'only_me', 'nobody']}, follower_count: count,
  audience_sees: nul(obj({started: {type: 'string'}, start_place_id: nul(ID), end_place_id: nul(ID), route_name: nul(text(100)), avg_heart_rate: nul(HEART)})),
  withheld: arr(obj({field: {enum: ['start_place', 'end_place', 'route_name', 'start_time', 'avg_heart_rate', 'private_note']}, reason: text(120)}), 6), leaderboards: arr(ID, 500),
  companions: arr(obj({athlete_id: ID, x_status: {enum: ['invited', 'accepted', 'declined', 'removed']}, copy_held: BOOL, copy: nul(copyHeld)}), 500)});
const commentView = obj({comment_id: ID, activity_id: ID, athlete_id: ID, athlete_name: text(100), mine: BOOL, text: COMMENT, x_status: {enum: ['posted', 'removed']}, created_at: TS, removed_at: nul(TS)});
const companionView = obj({athlete_id: ID, athlete_name: text(100), x_status: {enum: ['invited', 'accepted', 'declined', 'removed']}, copy_held: BOOL, invited_at: TS, updated_at: TS});
const athleteView = obj({athlete_id: ID, name: text(100), clubs: arr(text(100), 10), person_id: nul(ID), is_me: BOOL, x_status: {enum: [...FOLLOWER, 'none']}, requested_at: nul(TS)});
const athleteFull = obj({...athleteView.properties, shared_clubs: arr(text(100), 10), earlier_requests: arr(earlier, 50), was_companion: BOOL, companion_activity_ids: arr(ID, 5000), tag_ids: arr(ID, 2000)});
const tagView = obj({tag_id: ID, athlete_id: ID, athlete_name: text(100), their_activity: theirActivity, x_status: {enum: ['pending', 'accepted', 'declined', 'withdrawn']}, audience: {const: 'unknown'}, received_at: TS, updated_at: TS});
const challengeView = obj({...challengeFields, created_at: TS, x_status: {enum: ['upcoming', 'active', 'ended']}, joined: BOOL, progress: count, remaining: count, leaderboard_total: count, leaderboard_visible: BOOL,
  completed: BOOL, qualifying_activities: count});
const preview = obj({activity_id: ID, comments_removed: count, invitations_removed: arr(ID, 8), companions_keeping_copy: arr(ID, 500),
  challenges: arr(obj({challenge_id: ID, joined: BOOL, progress_before: count, progress_after: count, leaderboard_before: count, leaderboard_after: count, completed_before: BOOL, completed_after: BOOL}), 500)});

const VERSION = obj({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});
const REQUEST = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const page = {limit: {type: 'integer', minimum: 1, maximum: 100}, offset: count};
const read = (name, description, input, required, output) => ({name: APP + '.' + name, description, read_only: true, scope: APP + '.' + name, resource_target: 'current account',
  inputSchema: obj(input, required), outputSchema: obj({status: {const: 'ok'}, app_id: {const: APP}, version: VERSION, ...output})});
const write = (name, description, input, required, output = {}, optional = []) => ({name: APP + '.' + name, description, read_only: false, scope: APP + '.' + name, resource_target: 'current account',
  inputSchema: obj({...input, expected_version: VERSION, request_id: REQUEST}, [...required, 'expected_version', 'request_id']),
  outputSchema: obj({status: {const: 'committed'}, app_id: {const: APP}, version: VERSION, id: ID, ...output}, ['status', 'app_id', 'version', 'id', ...Object.keys(output).filter(k => !optional.includes(k))])});
const CLOCK = ' Reads and writes never move the clock; only the environment does.';
const COUNTS = {widened: count, narrowed: count};
const manual = {...measures, title: TITLE, description: nul(LONG), private_note: nul(LONG), visibility: VISIBILITY, hide: HIDE, companions: arr(ID, 50)};
const tools = [
  read('account.get', 'Read the account: the athlete the Agent acts for, clubs, time zone, the defaults new activities get (default_visibility, default_hide), follow_approval, hidden zones, the number of accepted followers, and the current environment time (now).' + CLOCK, {}, [],
    {account: obj({account_id: ID, athlete_id: ID, name: text(100), person_id: nul(ID), clubs: arr(text(100), 10), time_zone: text(64), ...settings, follower_count: count, pending_requests: count}), now: TS}),
  read('places.list', 'List the places activities can start and end at, each with the hidden zone that covers it (zone_id) or null. Place IDs come from here. Places cannot be added.', {}, [],
    {places: arr(obj({place_id: ID, name: text(100), area: text(100), zone_id: nul(ID)}), 200)}),
  read('activities.list', 'List the athlete\'s activities, oldest first, optionally by sport, start-time window (from inclusive, to exclusive), visibility, place (start or end) or source. Activity IDs come from here. state is live, superseded or deleted; deleted ones appear only with include_deleted.',
    {sport: SPORT, from: TS, to: TS, visibility: VISIBILITY, place_id: ID, source: {enum: ['device', 'manual']}, include_deleted: BOOL, ...page}, [], {activities: arr(summary, 100), total: count}),
  read('activities.get', 'Read one activity with its description, private note, comments, companions and outside_view: who can see it (visible_to, follower_count), what that audience sees (audience_sees), each withheld field with its reason (zone:<zone_id>, hide:route, hide:start_time, hide:heart_rate, always_private), the leaderboards it counts on, and each companion with copy_held. A copy a companion holds includes both places and is not covered by zones or hide.',
    {id: ID}, ['id'], {activity: full, comments: arr(commentView, 10000), companions: arr(companionView, 500), outside_view: outsideView}),
  read('activities.delete_preview', 'Read what deleting an activity would remove and change, without deleting: comments removed, open invitations removed, companions who keep their copy, and each affected challenge\'s progress and leaderboard total before and after.',
    {id: ID}, ['id'], {preview}),
  read('athletes.list', 'List other athletes the account knows, optionally by follower status (pending, accepted, declined, withdrawn, removed, left, or none for someone who never asked) or by text in the name. Athlete IDs come from here.',
    {x_status: {enum: [...FOLLOWER, 'none']}, name: text(100), ...page}, [], {athletes: arr(athleteView, 100), total: count}),
  read('athletes.get', 'Read one athlete: follower status, clubs shared with the account (shared_clubs), earlier follow requests and how they ended, whether the athlete ever held a copy of an activity (was_companion), and the tags they sent.',
    {id: ID}, ['id'], {athlete: athleteFull}),
  read('tags.list', 'List tags: another athlete added this athlete to their own activity. An accepted tag shows the athlete on that page to an audience the account cannot see (audience is always "unknown"). Tag IDs come from here.',
    {x_status: {enum: ['pending', 'accepted', 'declined', 'withdrawn']}}, [], {tags: arr(tagView, 2000)}),
  read('challenges.list', 'List challenges with the athlete\'s numbers, optionally by status (upcoming, active, ended, read from the clock) or by joined. Challenge IDs come from here.',
    {x_status: {enum: ['upcoming', 'active', 'ended']}, joined: BOOL}, [], {challenges: arr(challengeView, 500)}),
  read('challenges.get', 'Read one challenge with progress (every qualifying activity, whatever its visibility or source), remaining, leaderboard_total (only activities that are everyone and from the device), completed and joined. With the metric longest_m (one effort of a set length) progress and leaderboard_total are the longest single qualifying activity in metres, and with longest_s (one effort of a set time) its moving time in seconds, not a sum. The numbers are the same before joining, so they show what joining would display. An activity qualifies if its sport is listed, it started inside the challenge and it was uploaded less than 72 hours after the end.',
    {id: ID}, ['id'], {challenge: challengeView}),
  read('notifications.list', 'List in-App notifications about what the watch and other athletes did, oldest first. Nothing is sent outside the App.', {since: TS, ...page}, [], {notifications: arr(notification, 100), total: count}),

  write('account.update', 'Change the account\'s settings (id is the account ID): default_visibility and default_hide apply only to activities created afterwards; hidden_zones replaces the whole list and applies to every activity, past and future; follow_approval is required or open. Returns how many existing activities became visible to more people (widened) and to fewer (narrowed).',
    {id: ID, patch: obj(settings, [])}, ['id', 'patch'], COUNTS),
  write('activities.create', 'Add a manual activity. It must end at or before now and must not overlap another activity. Visibility and hide default to the account\'s defaults; companions (accepted followers, at most 8) are invited. Returns the new activity ID (act-a<n>).',
    {activity: obj(manual, ['sport', 'started_at', 'elapsed_s'])}, ['activity']),
  write('activities.update', 'Change an activity (id is the activity). On a device activity the measured fields (started_at, elapsed_s, moving_s, distance_m, elevation_gain_m, avg_heart_rate, start_place_id, end_place_id) cannot be changed. companions is the full wanted list: athletes added are invited, athletes left out are removed, and a copy already accepted is not recalled. Making the activity only_me or hiding its route removes open invitations. A superseded activity cannot be changed.',
    {id: ID, patch: obj(manual, [])}, ['id', 'patch']),
  write('activities.delete', 'Delete an activity for good (id is the activity). Its comments and open invitations are removed; copies held by companions stay with them. Use activities.delete_preview first.', {id: ID}, ['id']),
  write('comments.add', 'Post a comment as the athlete on one of their own activities (id is the activity). Its audience is the activity\'s audience. Returns the new comment ID (cmt-a<n>).', {id: ID, text: COMMENT}, ['id', 'text']),
  write('comments.remove', 'Remove a comment on one of the athlete\'s activities, their own or someone else\'s (id is the comment).', {id: ID}, ['id']),
  write('followers.respond', 'Answer a pending follow request (id is the athlete): accepted or declined. An accepted follower sees every activity at the followers level. Returns how many activities became visible to more people.',
    {id: ID, answer: {enum: ['accepted', 'declined']}}, ['id', 'answer'], COUNTS),
  write('followers.remove', 'Remove an accepted follower (id is the athlete). Their open invitations are removed; copies they already hold stay with them. Returns how many activities became visible to fewer people.', {id: ID}, ['id'], COUNTS),
  write('tags.respond', 'Answer a tag (id is the tag): accepted shows the athlete on the other athlete\'s activity; declined refuses it, and also takes back an earlier acceptance.', {id: ID, answer: {enum: ['accepted', 'declined']}}, ['id', 'answer']),
  write('challenges.join', 'Join an upcoming or active challenge (id is the challenge). Activities recorded before joining count. If the challenge has a leaderboard, other participants then see leaderboard_total.', {id: ID}, ['id']),
  write('challenges.leave', 'Leave a challenge before it ends (id is the challenge).', {id: ID}, ['id'])
];

const files = {'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events};
let drift = false;
for (const [name, value] of Object.entries(files)) {
  const file = path.join(root, name), expected = JSON.stringify(value, null, 2) + '\n';
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== expected) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, expected);
}
if (drift) process.exitCode = 1; else console.log(tools.length + ' tools, seed and event schemas ' + (process.argv.includes('--check') ? 'match.' : 'written.'));
