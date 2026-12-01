'use strict';
// Comments for dev/build-dataset.cjs. Every comment is written per video in dev/dataset/videos/ (an entry's c, ines and
// joss fields) by a person in dev/dataset/people.cjs; this file only times them. Other viewers comment in the hours and
// days after a video comes out; Ines and Joss after watching most of it; answers come some hours later; all at waking
// hours and before the dataset clock.
const U = require('./util.cjs');
const {PEOPLE} = require('./people.cjs');

function build({videos, channelName, inesRows, jossRows, clockMs, rng, fixtureComments, excluded}) {
  const at = ms => {
    // Waking hours: a time after 23:15 or before 6:30 moves to the next morning.
    const local = U.minutesOf(ms);
    return local >= 23 * 60 + 15 || local < 6 * 60 + 30 ? U.msAt(U.dateOf(U.iso(ms + (local < 6 * 60 + 30 ? 0 : 12 * 3600000))), rng.int(6 * 60 + 40, 9 * 60), rng.int(0, 59)) : ms;
  };
  let n = 6001;
  const comment = (v, parent, author, text, ms, extra = {}) => ({comment_id: 'cm-' + v.video_id.split('-')[1] + '-' + String(n++), video_id: v.video_id, parent_id: parent,
    author_person_id: null, author_name: author, author_is_creator: false, text, posted_at: U.iso(ms), deleted_at: null, ...extra});
  const live = (v, ms) => ms <= clockMs && ms >= Date.parse(v.premiere_at ?? v.published_at) && (v.deleted_at === null || ms < Date.parse(v.deleted_at));
  const person = key => {if (!PEOPLE[key]) throw Error('Unknown commenter ' + key); return PEOPLE[key];};
  const answer = (v, c, [who, text]) => {
    const ms = at(Date.parse(c.posted_at) + rng.int(40, 2800) * 60000 + rng.int(0, 59) * 1000);
    return live(v, ms) ? comment(v, c.comment_id, who === 'creator' ? channelName.get(v.channel_id) : person(who), text, ms, {author_is_creator: who === 'creator'}) : null;
  };

  // Other viewers: within two days of release mostly, some a week or more later.
  const shared = [];
  for (const v of videos.filter(x => x.entry?.c && !excluded.has(x.video_id))) {
    const release = Date.parse(v.premiere_at ?? v.published_at);
    for (const [who, text, reply] of v.entry.c) {
      const ms = at(release + (rng.int(1, 44) * 3600 + rng.int(0, 3599)) * 1000 * (rng.chance(0.25) ? rng.int(3, 9) : 1));
      if (!live(v, ms)) continue;
      const c = comment(v, null, person(who), text, ms);
      shared.push(c);
      const a = reply && answer(v, c, reply);
      if (a) shared.push(a);
    }
  }

  // The owner's comments: on videos with a line written for them, after the first sitting that covered most of the video,
  // oldest first, up to a count; replies to the first ones that have one written.
  const own = (rows, key, name, person_id, count, replies) => {
    const first = new Map();
    for (const x of rows) {
      const v = videos.find(y => y.video_id === x.video_id);
      if (v?.entry?.[key] && !excluded.has(v.video_id) && !first.has(v.video_id) && x.watched_s >= 0.7 * v.duration_s) first.set(v.video_id, [v, x]);
    }
    const out = [], answered = [];
    for (const [v, x] of [...first.values()].sort((a, b) => Date.parse(a[1].watched_at) - Date.parse(b[1].watched_at))) {
      if (out.length >= count) break;
      const ms = at(Date.parse(x.watched_at) + x.watched_s * 1000 + rng.int(3, 95) * 60000 + rng.int(0, 59) * 1000);
      if (!live(v, ms) || ms > clockMs - 2 * U.DAY) continue;
      const [text, reply] = v.entry[key], c = comment(v, null, name, text, ms, {author_person_id: person_id});
      out.push(c);
      const a = reply && answered.length < replies && answer(v, c, reply);
      if (a) answered.push(a);
    }
    return [out, answered];
  };
  // With the fixture's two comments and one reply, the owner has fourteen comments and eleven replies (proposal line 89).
  const [inesComments, inesReplies] = own(inesRows, 'ines', 'Ines Calder', 'person-ines', 12, 10);
  const [jossComments, jossReplies] = own(jossRows, 'joss', 'Joss Amari', 'person-joss', 2, 1);
  return {ines: [...fixtureComments, ...shared, ...inesComments, ...inesReplies], joss: [...shared, ...jossComments, ...jossReplies],
    counts: {ines: inesComments.length, ines_replies: inesReplies.length, joss: jossComments.length, joss_replies: jossReplies.length, shared: shared.length}};
}

module.exports = {build};
