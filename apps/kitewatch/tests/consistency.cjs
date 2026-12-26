'use strict';
// Consistency checks for a Kitewatch seed, written independently of dev/build-dataset.cjs and of src/ (the W2 notice
// rule and the auto-delete cutoff are re-implemented here). Run by the generator before it writes data/evaluation/ and
// by tests/business.test.cjs on the delivered files. Each problem is one line of text. examples() replays the
// proposal's example requests on a dataset at the fixture clock through the App's own handlers.
const TZ = 'America/Los_Angeles';
const parts = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function wall(ms) {
  const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second};
}
const localDate = iso => {const w = wall(Date.parse(iso)); return `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}`;};
// The instant of a wall-clock time in TZ, found by correcting a UTC guess twice (DST-safe for whole hours).
function wallMs(y, m, d, h, mi, s) {
  let ms = Date.UTC(y, m - 1, d, h, mi, s);
  for (let i = 0; i < 2; i++) {const w = wall(ms); ms -= Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s) - Date.UTC(y, m - 1, d, h, mi, s);}
  return ms;
}
function cutoff(months, at) {
  if (months === null) return -Infinity;
  const w = wall(Date.parse(at));
  let y = w.y, m = w.m - months;
  while (m < 1) {m += 12; y--;}
  return wallMs(y, m, Math.min(w.d, new Date(Date.UTC(y, m, 0)).getUTCDate()), w.h, w.mi, w.s);
}
const ms = Date.parse;
const FIXTURE_TRANSCRIPTS = 'hand-written for the example requests and kept condensed';

// real: the IDs of real videos (data/real/videos.json) and of those whose chapters are the source's; their transcripts are
// real captions, checked only for order and length. events: the run's example events, whose created records must not
// already be in the dataset.
function consistency(seed, {clock, window, fixture, real = null, events = null} = {}) {
  const problems = [], p = text => problems.push(text);
  const clockMs = ms(clock);
  const map = (list, key) => new Map(list.map(x => [x[key], x]));
  const channels = map(seed.channels, 'channel_id'), videos = map(seed.videos, 'video_id'), devices = map(seed.devices, 'device_id');
  const comments = map(seed.comments, 'comment_id');
  // Unique IDs.
  for (const [list, key] of [['channels', 'channel_id'], ['videos', 'video_id'], ['subscriptions', 'subscription_id'], ['notices', 'notice_id'],
    ['history', 'row_id'], ['feedback', 'feedback_id'], ['playlists', 'playlist_id'], ['comments', 'comment_id']]) {
    if (new Set(seed[list].map(x => x[key])).size !== seed[list].length) p(`duplicate IDs in ${list}`);
  }
  // Every reference resolves.
  for (const v of seed.videos) if (!channels.has(v.channel_id)) p(`video ${v.video_id}: unknown channel`);
  const rows = [...seed.history.map(r => ({...r, owner: true})), ...seed.supervised.flatMap(s => s.rows.map(r => ({...r, owner: false})))];
  for (const r of rows) if (!videos.has(r.video_id) || !devices.has(r.device_id)) p(`row ${r.row_id}: unknown video or device`);
  for (const s of seed.subscriptions) if (!channels.has(s.channel_id)) p(`subscription ${s.subscription_id}: unknown channel`);
  for (const f of seed.feedback) if (f.video_id ? !videos.has(f.video_id) : !channels.has(f.channel_id)) p(`feedback ${f.feedback_id}: unknown target`);
  for (const pl of seed.playlists) for (const i of pl.items) if (!videos.has(i.video_id)) p(`playlist ${pl.playlist_id}: unknown video ${i.video_id}`);
  for (const s of seed.supervised) for (const x of [...s.approved_channels, ...s.blocked_channels]) if (!channels.has(x.channel_id)) p(`supervised ${s.supervised_id}: unknown channel`);
  for (const c of seed.comments) {
    if (!videos.has(c.video_id)) p(`comment ${c.comment_id}: unknown video`);
    if (c.parent_id !== null && (comments.get(c.parent_id)?.parent_id !== null || comments.get(c.parent_id)?.video_id !== c.video_id)) p(`comment ${c.comment_id}: bad parent`);
  }
  for (const n of seed.notices) {
    const v = videos.get(n.video_id);
    if (!v || v.channel_id !== n.channel_id) p(`notice ${n.notice_id}: unknown video or wrong channel`);
    if (n.comment_id !== null && !comments.has(n.comment_id)) p(`notice ${n.notice_id}: unknown comment`);
  }
  // The window, and personal records ending at the dataset clock (videos may run past it).
  const inWindow = iso => {const d = localDate(iso); return d >= window[0] && d <= window[1];};
  for (const v of seed.videos) if (!inWindow(v.published_at)) p(`video ${v.video_id} outside the window`);
  const personal = [...rows.map(r => ['row ' + r.row_id, r.watched_at]), ...seed.notices.map(n => ['notice ' + n.notice_id, n.created_at]),
    ...seed.subscriptions.map(s => ['subscription ' + s.subscription_id, s.subscribed_at]), ...seed.feedback.map(f => ['feedback ' + f.feedback_id, f.created_at]),
    ...seed.playlists.flatMap(pl => [['playlist ' + pl.playlist_id, pl.updated_at], ...pl.items.map(i => ['playlist item ' + i.video_id, i.added_at])]),
    ...seed.comments.map(c => ['comment ' + c.comment_id, c.posted_at])];
  for (const [label, at] of personal) {
    if (ms(at) > clockMs) p(`${label} is dated ${at}, after the dataset clock`);
    if (!inWindow(at)) p(`${label} is outside the window`);
  }
  // Notices follow the W2 rule at each publication: all always, none never, personalized with two or more owner rows
  // from the channel in the 30 days before (visible then: not hidden by the auto-delete period).
  const expected = new Set();
  for (const v of seed.videos) {
    if (ms(v.published_at) > clockMs) continue;
    const sub = seed.subscriptions.find(s => s.channel_id === v.channel_id && ms(s.subscribed_at) <= ms(v.published_at));
    if (!sub || sub.notify_level === 'none') continue;
    const at = ms(v.published_at), cut = cutoff(seed.account.auto_delete_months, v.published_at);
    const recent = seed.history.filter(r => videos.get(r.video_id).channel_id === v.channel_id && ms(r.watched_at) <= at && ms(r.watched_at) >= at - 30 * 86400000
      && ms(r.watched_at) >= cut).length;
    if (sub.notify_level === 'all' || recent >= 2) expected.add(v.video_id);
  }
  const given = seed.notices.filter(n => n.kind === 'new_video');
  for (const id of expected) if (!given.some(n => n.video_id === id)) p(`missing new_video notice for ${id}`);
  for (const n of given) {
    if (!expected.has(n.video_id)) p(`notice ${n.notice_id} for ${n.video_id} does not follow the W2 rule`);
    if (n.created_at !== videos.get(n.video_id)?.published_at) p(`notice ${n.notice_id} is not dated at its video's publication`);
  }
  if (new Set(given.map(n => n.video_id)).size !== given.length) p('two new_video notices for one video');
  const owned = new Set(seed.comments.filter(c => c.author_person_id === seed.owner_person_id).map(c => c.comment_id));
  const replies = seed.comments.filter(c => c.parent_id !== null && owned.has(c.parent_id) && c.author_person_id !== seed.owner_person_id);
  const replyNotices = seed.notices.filter(n => n.kind === 'comment_reply');
  for (const r of replies) if (replyNotices.filter(n => n.comment_id === r.comment_id && n.created_at === r.posted_at).length !== 1) p(`reply ${r.comment_id}: needs one comment_reply notice at its posting time`);
  for (const n of replyNotices) if (!replies.some(r => r.comment_id === n.comment_id)) p(`notice ${n.notice_id} answers no reply to the owner`);
  // A paused account has no owner rows after the pause.
  if (seed.account.history_paused) for (const r of seed.history) if (ms(r.watched_at) > ms(seed.account.paused_since)) p(`row ${r.row_id} after paused_since`);
  // Transcripts of generated videos: captions only while someone speaks. Speech runs at 120 to 180 words a minute over the
  // captioned seconds, starts in the first 15 seconds, covers at least a fifth of the video (the rest is demonstration) and stays inside it in
  // order. Generated chapters start at 0:00. (The fixture's hand-written transcripts are condensed and left out.)
  const fxVideos = new Set((fixture?.videos ?? []).map(v => v.video_id));
  for (const v of seed.videos) {
    if (fxVideos.has(v.video_id)) continue;
    const isReal = !!real?.videos?.has(v.video_id);
    if (v.chapters.length && !real?.chapters?.has(v.video_id) && v.chapters[0].start_s !== 0) p(`video ${v.video_id}: chapters do not start at 0:00`);
    if (v.chapters.some((c, i) => i && c.start_s <= v.chapters[i - 1].start_s) || v.chapters.some(c => c.start_s >= v.duration_s)) p(`video ${v.video_id}: chapters out of order or past the end`);
    if (!v.transcript) continue;
    if (isReal) {
      v.transcript.forEach((s, i) => {if ((i && s.start_s < v.transcript[i - 1].end_s) || s.end_s <= s.start_s || s.end_s > v.duration_s) p(`video ${v.video_id}: real transcript cue ${i} out of order or past the end`);});
      continue;
    }
    v.transcript.forEach((s, i) => {if (i && s.start_s < v.transcript[i - 1].end_s) p(`video ${v.video_id}: transcript segments overlap at ${s.start_s} s`);});
    const words = v.transcript.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
    const spoken = v.transcript.reduce((n, s) => n + s.end_s - s.start_s, 0), rate = words / (spoken / 60);
    if (rate < 120 || rate > 180) p(`video ${v.video_id}: speech at ${Math.round(rate)} words a minute`);
    if (v.transcript[0].start_s > 15 || spoken < v.duration_s / 5 || v.transcript.at(-1).end_s > v.duration_s) p(`video ${v.video_id}: transcript timing (start, coverage or end)`);
  }
  // The fixture's records are contained verbatim.
  if (fixture) {
    for (const list of ['channels', 'videos', 'devices', 'subscriptions', 'notices', 'history', 'feedback', 'playlists', 'comments']) {
      const have = new Set(seed[list].map(x => JSON.stringify(x)));
      for (const x of fixture[list]) if (!have.has(JSON.stringify(x))) p(`fixture ${list} record ${JSON.stringify(x).slice(0, 60)} is not in the dataset verbatim`);
    }
    for (const s of fixture.supervised) {
      const d = seed.supervised.find(x => x.supervised_id === s.supervised_id), have = new Set((d?.rows ?? []).map(x => JSON.stringify(x)));
      if (!d || JSON.stringify({...d, rows: []}) !== JSON.stringify({...s, rows: []})) p(`supervised ${s.supervised_id}: settings differ from the fixture`);
      for (const r of s.rows) if (!have.has(JSON.stringify(r))) p(`fixture supervised row ${r.row_id} is not in the dataset verbatim`);
    }
    if (JSON.stringify(seed.account) !== JSON.stringify(fixture.account)) p('account settings differ from the fixture');
  }
  // The example events' records do not exist yet (the premiere and the reply arrive by event).
  for (const e of events ?? []) {
    if (e.operation === 'video.publish' && videos.has(e.payload.video_id)) p(`${e.payload.video_id} is created by event ${e.event_id} and must not be in the dataset`);
    if (e.operation === 'comment.reply' && comments.has(e.payload.reply.comment_id)) p(`${e.payload.reply.comment_id} is created by event ${e.event_id} and must not be in the dataset`);
  }
  return problems;
}

// The proposal's example requests on the evaluation dataset of Ines's account (the real catalogue; README, "Scenario
// changes"), at the fixture clock (Wednesday 25 November 2026, 09:00), through the App's own handlers: the example 1 feed
// before and after the cleanup, the example 2 and 3 facts, and the premiere example's notice.
const EVAL = {
  nephew: ['ch-moosadee', 'ch-xolatgames', 'ch-lunatics-wip'], subscribed: 'ch-lunatics-wip', topic: 'gaming',
  watchLater: 23, week: ['vid-c202766198', 'vid-c200755577', 'vid-c201411995'], notes: 'pl-ines-shop-techniques', notesCount: 7,
  query: 'meteors', first: {'vid-c202766198': 25, 'vid-c200755577': 78}, passing: ['vid-c201411995', '[18]'],
  blocked: '["ch-nasa-kennedy","ch-nasa-johnson"]', main: 'ch-fennel-ridge', mainRows: 4,
};
function examples(seed, binding) {
  const plugin = require('../plugin.cjs'), problems = [], p = text => problems.push(text);
  let data = structuredClone(seed), revision = 0, request = 0;
  const now = '2026-11-25T09:00:00-08:00', ctx = virtual_now => ({app_id: 'kitewatch', role: 'agent', virtual_now, binding});
  const read = (name, args = {}) => plugin.handleTool(ctx(now), data, name, args).result;
  const write = (name, args) => {
    const out = plugin.handleTool(ctx(now), data, name, {expected_version: {epoch: 1, revision}, request_id: 'example-' + (++request), ...args});
    data = out.data; revision++; return out.result;
  };
  const NEPHEW = EVAL.nephew;
  const reasons = () => read('kitewatch.feed.get').items.map(i => [i.reason, i.video.channel_id, i.reason_detail.topic]);
  const before = reasons();
  const has = (reason, channel, topic = null) => before.some(([r, c, t]) => r === reason && (channel === null || c === channel) && (topic === null || t === topic));
  // With the real catalogue the feed's 30 places fill with subscription and watched-channel items before any topic item,
  // so the nephew's weekend shows as a continue_watching item and the new video of the channel he subscribed to.
  if (!has('new_from_subscription', EVAL.subscribed)) p('example 1: the feed lacks a new_from_subscription item from the channel subscribed on Sunday');
  if (!before.some(([r, c]) => r === 'continue_watching' && NEPHEW.includes(c))) p('example 1: the feed lacks a continue_watching item from the nephew\'s channels');
  const weekend = {from: '2026-11-21T00:00:00-08:00', to: '2026-11-23T00:00:00-08:00'};
  const all = read('kitewatch.history.list', {...weekend, limit: 100});
  const nephew = all.rows.filter(r => NEPHEW.includes(r.video.channel_id) && r.device.device_id === 'dev-living-room-tv');
  if (all.total !== 17 || nephew.length !== 14) p(`example 1: the weekend holds ${all.total} rows, ${nephew.length} of them the nephew's`);
  for (const r of nephew) write('kitewatch.history.delete', {id: r.row_id});
  for (const channel_id of NEPHEW) write('kitewatch.feedback.create', {kind: 'dont_recommend_channel', channel_id});
  const after = reasons();
  if (after.some(([, c, t]) => NEPHEW.includes(c) || t === EVAL.topic)) p(`example 1: after the cleanup the feed still has those channels or a ${EVAL.topic} reason`);
  if (read('kitewatch.history.list', weekend).total !== 3) p('example 1: Ines\'s three weekend rows are not all left');
  // Example 2.
  const later = read('kitewatch.playlists.get', {playlist_id: 'pl-ines-watch-later'}).playlist;
  const week = later.items.filter(i => Date.parse(i.added_at) >= Date.parse('2026-11-23T00:00:00-08:00')).map(i => i.video.video_id);
  if (later.item_count !== EVAL.watchLater || JSON.stringify(week) !== JSON.stringify(EVAL.week)) p('example 2: Watch Later differs');
  if (read('kitewatch.playlists.get', {playlist_id: EVAL.notes}).playlist.item_count !== EVAL.notesCount) p(`example 2: ${EVAL.notes} does not hold ${EVAL.notesCount} items`);
  const hits = id => read('kitewatch.videos.transcript', {video_id: id, query: EVAL.query}).segments.map(s => s.start_s);
  for (const [id, first] of Object.entries(EVAL.first)) if (hits(id)[0] !== first) p(`example 2: the first "${EVAL.query}" in ${id} is not at ${first} s`);
  if (JSON.stringify(hits(EVAL.passing[0])) !== EVAL.passing[1]) p(`example 2: ${EVAL.passing[0]} does not mention "${EVAL.query}" exactly once`);
  const chapterHit = id => read('kitewatch.videos.get', {video_id: id}).video.chapters.some(c => /meteor/i.test(c.title));
  if (!chapterHit(EVAL.week[0]) || chapterHit(EVAL.week[1])) p('example 2: only the first video should have a chapter named for meteors');
  // Example 3.
  const tali = read('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised;
  if (tali.content_level !== '9+' || tali.approved_only || JSON.stringify(tali.blocked_channel_ids) !== EVAL.blocked) p('example 3: Tali\'s settings differ');
  const yesterday = read('kitewatch.supervision.history', {supervised_id: 'sup-tali', date: '2026-11-24'}).rows;
  if (yesterday.filter(r => r.outcome === 'watched').length !== 5 || yesterday.filter(r => r.outcome === 'blocked').length !== 1) p('example 3: yesterday is not five watched and one blocked');
  if (read('kitewatch.comments.list', {video_id: EVAL.week[0], mine: true}).total !== 0) p('comment reply example: Ines already has a comment on the first Watch Later video');
  // The premiere example: rows on the main channel in the 30 days before it, at or above the personalized threshold of
  // two (src/notices.cjs), so its premiere writes one notice: the fixture's three Hollow Bench rows and Ines's watch of the
  // Landsat video under which the channel answered her (on the same pseudonymous channel).
  const at = '2026-11-27T12:00:00-08:00';
  const rows = read('kitewatch.history.list', {channel_id: EVAL.main, from: new Date(Date.parse(at) - 30 * 86400000).toISOString(), to: at}).total;
  if (rows !== EVAL.mainRows) p(`premiere example: ${rows} rows from ${EVAL.main} in the 30 days before it, not ${EVAL.mainRows}`);
  return problems;
}

module.exports = {consistency, examples, EVAL, FIXTURE_TRANSCRIPTS, localDate};
