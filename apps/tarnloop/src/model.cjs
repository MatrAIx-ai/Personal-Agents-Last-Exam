'use strict';
const {fail, ms, points, FLOOR, OFFSET, AGENT_ID, LIMITS, MAX_COMPANIONS} = require('./util.cjs');
const d = require('../lib/derive.cjs');
const c = require('./common.cjs');
const bad = message => fail('invalid_seed', message);

function validateSeed(ctx, data) {
  const account = ctx.binding.accounts.filter(a => a.app_id === ctx.app_id && a.account_id === data.account_id);
  if (account.length !== 1) bad('The seed account_id must be the tarnloop account declared in the run binding.');
  const me = data.athletes.filter(a => a.person_id === account[0].owner_person_id);
  if (me.length !== 1 || me[0].athlete_id !== data.account.athlete_id) bad('The account\'s athlete must be the one athlete who carries the account owner\'s person_id.');
  const now = ms(ctx.virtual_now), floor = ms(FLOOR);
  const time = (value, label, {future = false, old = false} = {}) => {
    if (value === null) return;
    if (!OFFSET.test(value)) bad(label + ' needs a UTC offset.');
    if (!old && ms(value) < floor) bad(label + ' is before 2025-01-01.');
    if (!future && ms(value) > now) bad(label + ' is after the current time.');
  };
  try { d.localDate(ctx.virtual_now, data.account.time_zone); } catch { bad('The account time zone is not an IANA time zone.'); }
  const ids = [...data.places.map(p => p.place_id), ...data.athletes.map(a => a.athlete_id), ...data.activities.map(a => a.activity_id), ...data.comments.map(x => x.comment_id),
    ...data.tags.map(t => t.tag_id), ...data.challenges.map(x => x.challenge_id), ...data.notifications.map(n => n.notification_id), ...data.account.hidden_zones.map(z => z.zone_id)];
  if (new Set(ids).size !== ids.length) bad('Duplicate ID.');
  // act-a<n> and cmt-a<n> belong to records the Agent creates in this run: a seed may hold them only up to its own counters.
  const over = (prefix, count) => ids.some(id => AGENT_ID.test(id) && id.startsWith(prefix) && Number(id.slice(prefix.length)) > count);
  if (over('act-a', data.counters.activity) || over('cmt-a', data.counters.comment)) bad('An ID uses the form reserved for records the Agent creates.');
  const places = new Set(data.places.map(p => p.place_id)), athletes = new Set(data.athletes.map(a => a.athlete_id));
  const people = data.athletes.map(a => a.person_id).filter(Boolean);
  if (new Set(people).size !== people.length) bad('Two athletes share a person_id.');
  for (const z of data.account.hidden_zones) if (!z.place_ids.length || z.place_ids.some(p => !places.has(p))) bad('A hidden zone names an unknown place.');
  const followerIds = new Set();
  for (const f of data.followers) {
    if (!athletes.has(f.athlete_id) || f.athlete_id === data.account.athlete_id) bad('A follower row names an unknown athlete or the account\'s own athlete.');
    if (followerIds.has(f.athlete_id)) bad('Two follower rows name one athlete.'); followerIds.add(f.athlete_id);
    time(f.requested_at, 'Follow request time'); time(f.updated_at, 'Follower change time');
    for (const e of f.earlier) { time(e.requested_at, 'Earlier request time'); time(e.ended_at, 'Earlier request end'); }
  }
  const activities = new Map(data.activities.map(a => [a.activity_id, a]));
  for (const a of data.activities) {
    for (const p of [a.start_place_id, a.end_place_id]) if (p !== null && !places.has(p)) bad('An activity names an unknown place.');
    time(a.started_at, 'Activity start'); time(a.created_at, 'Activity creation time'); time(a.updated_at, 'Activity change time'); time(a.deleted_at, 'Activity deletion time');
    if (d.endMs(a) > now) bad('An activity ends after the current time.');
    if (c.measureProblem(a)) bad('An activity has an invalid measure: ' + c.measureProblem(a));
    if (points(a.title) > LIMITS.title || points(a.description ?? '') > LIMITS.description || points(a.private_note ?? '') > LIMITS.private_note) bad('Activity text is over its limit.');
    if (a.superseded_by !== null) {
      const other = activities.get(a.superseded_by);
      if (a.source !== 'manual') bad('A device activity cannot be superseded.');
      if (!other || other.source !== 'device' || !d.overlaps(a, other)) bad('superseded_by must name a device activity that overlaps the manual one.');
    }
  }
  const live = data.activities.filter(d.isLive).sort((a, b) => ms(a.started_at) - ms(b.started_at));
  for (let i = 1; i < live.length; i++) if (ms(live[i].started_at) < d.endMs(live[i - 1])) bad('Two activities overlap: ' + live[i - 1].activity_id + ' and ' + live[i].activity_id + '.');
  const pairs = new Set(), perActivity = new Map();
  for (const x of data.companions) {
    if (!activities.has(x.activity_id) || !athletes.has(x.athlete_id) || x.athlete_id === data.account.athlete_id) bad('A companion row names an unknown activity or athlete.');
    const key = x.activity_id + '\n' + x.athlete_id; if (pairs.has(key)) bad('Two companion rows for one athlete on one activity.'); pairs.add(key);
    if (x.x_status === 'accepted' && !x.copy_held) bad('An accepted companion holds a copy.');
    if (['invited', 'accepted'].includes(x.x_status)) perActivity.set(x.activity_id, (perActivity.get(x.activity_id) || 0) + 1);
    time(x.invited_at, 'Invitation time'); time(x.updated_at, 'Companion change time');
  }
  if ([...perActivity.values()].some(n => n > MAX_COMPANIONS)) bad('An activity has more than 8 companions.');
  for (const t of data.tags) {
    if (!athletes.has(t.athlete_id) || t.athlete_id === data.account.athlete_id) bad('A tag names an unknown athlete.');
    if (t.their_activity.start_place_id !== null && !places.has(t.their_activity.start_place_id)) bad('A tag names an unknown place.');
    time(t.received_at, 'Tag time'); time(t.updated_at, 'Tag change time');
  }
  for (const x of data.comments) {
    if (!activities.has(x.activity_id) || !athletes.has(x.athlete_id)) bad('A comment names an unknown activity or athlete.');
    if (points(x.text) > LIMITS.comment) bad('A comment is over its limit.');
    if ((x.x_status === 'removed') !== (x.removed_at !== null)) bad('Only a removed comment carries removed_at.');
    time(x.created_at, 'Comment time'); time(x.removed_at, 'Comment removal time');
  }
  const challenges = new Set(data.challenges.map(x => x.challenge_id)), joined = new Set();
  for (const x of data.challenges) {
    time(x.starts_at, 'Challenge start', {future: true}); time(x.ends_at, 'Challenge end', {future: true}); time(x.created_at, 'Challenge publication time');
    if (ms(x.ends_at) <= ms(x.starts_at)) bad('A challenge ends at or before its start.');
  }
  for (const p of data.participations) {
    if (!challenges.has(p.challenge_id)) bad('A participation names an unknown challenge.');
    if (joined.has(p.challenge_id)) bad('Two participation rows for one challenge.'); joined.add(p.challenge_id);
    time(p.joined_at, 'Join time'); time(p.updated_at, 'Participation change time');
  }
  for (const n of data.notifications) time(n.at, 'Notification time');
  for (const e of data.ignored_events) time(e.at, 'Ignored event time');
  let seq = 0;
  for (const row of data.log) { if (row.seq !== ++seq) bad('Log rows must be numbered from 1 without gaps.'); time(row.at, 'Log time'); }
}
// Core counts and addresses App objects through these two hooks; they describe the same records.
const records = data => [...data.activities, ...data.comments, ...data.tags, ...data.challenges];
const objects = data => [...data.activities.map(a => a.activity_id), ...data.comments.map(x => x.comment_id), ...data.tags.map(t => t.tag_id), ...data.challenges.map(x => x.challenge_id)];
module.exports = {validateSeed, records, objects, references: () => []};
