'use strict';
// Maintainer script (not run by tests or the verifier). Builds the Kitewatch evaluation dataset in data/evaluation/:
// Ines Calder's account (seed.json, with her daughter Tali's supervised account) and Joss Amari's own account for a
// separate run (joss/seed.json), covering 2025-01-01 through 2026-12-31, and the run's example events (events.json).
// The catalogue is real: the channels and videos of data/real/ (written by dev/import-real-catalog.cjs from Wikidata,
// Wikimedia Commons and PeerTube), unchanged except for what Kitewatch assigns itself (topics, content levels, and the
// chapters written for the example videos; dev/dataset/roles.cjs). One pseudonymous channel (scenario-picks.cjs,
// PSEUDONYMS) carries the run's events: about seventeen real NASA videos are shown on it, so no event is a real
// organisation's act. Everything the accounts and their viewers do is
// synthetic: the viewing, subscriptions, feedback, playlists, notices and comments. The smoke fixture's hand-placed
// records (fixtures/minimal.json and examples/task-data/, which stay synthetic) are re-cast onto real channels and videos
// by role (roles.cjs, ROLE and PIN), keeping their times, devices and counts, so the example requests hold on real data;
// fixed-seed generators add the rest. Personal records end at the dataset clock; videos published after it stay in the
// catalogue and appear as the run clock reaches them. Notices follow the W2 rule of src/notices.cjs.
// Deterministic: the same inputs give the same bytes. Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const U = require('./dataset/util.cjs');
const V = require('./dataset/viewing.cjs');
const C = require('./dataset/comments.cjs');
const R = require('./dataset/roles.cjs');
const plugin = require('../plugin.cjs');
const {notifies} = require('../src/notices.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {consistency, examples: exampleChecks} = require('../tests/consistency.cjs');
const {realism} = require('../tests/realism.cjs');

const pkg = path.resolve(__dirname, '..'), outDir = path.join(pkg, 'data/evaluation');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const fixture = load('fixtures/minimal.json'), inesBinding = load('fixtures/binding.json');
const jossTask = load('examples/task-data/seed.json'), jossBinding = load('examples/task-data/binding.json');
const taskPolicies = load('examples/task-data/policies.json');
const REAL = load('data/real/videos.json'), REAL_CH = load('data/real/channels.json');
const DATASET_VERSION = '2.0.0', SEED = 20261124;
const CLOCK = '2026-11-24T19:00:00-08:00', CLOCK_MS = Date.parse(CLOCK), WINDOW = ['2025-01-01', '2026-12-31'];
const SEED_BUDGET = 1950000 - 102400; // compact bytes per seed: 100 KiB under the test cap of 1,950,000 (one env.load_seed within the 2 MiB MCP line)
const byTime = key => (a, b) => Date.parse(a[key]) - Date.parse(b[key]) || (a[Object.keys(a)[0]] < b[Object.keys(b)[0]] ? -1 : 1);
const capitalised = s => s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');

// ---------- Catalogue ----------
for (const c of REAL_CH.channels) if (!R.CHANNELS[c.channel_id]) throw Error('No Kitewatch settings for ' + c.channel_id);
const channels = [...REAL_CH.channels.map(c => ({channel_id: c.channel_id, name: c.name, handle: c.handle, topics: R.CHANNELS[c.channel_id].topics,
  // An organisation's description is Wikidata's (CC0). A PeerTube channel's description is its owner's text, which carries
  // no licence (only the videos do), so it shows none.
  description: c.wikidata_description ? capitalised(c.wikidata_description) : ''})),
  ...Object.entries(R.PSEUDONYMS).map(([channel_id, p]) => ({channel_id, name: p.name, handle: p.handle, topics: p.topics, description: p.description}))];
for (const [id, p] of Object.entries(R.PSEUDONYMS)) if (REAL_CH.channels.some(c => c.channel_id === id || c.name === p.name || c.handle === p.handle)) throw Error('Pseudonym ' + id + ' matches a real channel');
const channelName = new Map(channels.map(c => [c.channel_id, c.name]));
const realById = new Map(REAL.videos.map(v => [v.video_id, v]));
const premiereReal = realById.get(R.EVENTS.premiere.video_id);
if (!premiereReal) throw Error('The premiere video is not in data/real/videos.json');
const toSeed = v => ({video_id: v.video_id, channel_id: v.channel_id, title: v.title, description: v.description, duration_s: v.duration_s,
  topics: R.topicsFor(v), content_level: R.levelFor(v), kind: 'upload', published_at: v.published_at, premiere_at: null, deleted_at: null,
  chapters: R.CHAPTERS[v.video_id] ?? v.chapters, transcript: v.transcript});
// The records are generated on the whole catalogue; the surplus trim (below, before assembly) then leaves out videos that
// no record names, so the trim cannot change the records it is measured on.
const monthOf = v => v.published_day.slice(0, 7);
const forcedKeep = new Set([...Object.values(R.PIN), ...R.RESERVED, ...R.KEEP_TRANSCRIPTS, ...Object.keys(R.COMMENTS), ...Object.keys(R.CHAPTERS), R.EVENTS.twinVideo]);
const full = REAL.videos.filter(v => v.video_id !== premiereReal.video_id);
let videos = full.map(toSeed);
const videoById = new Map(videos.map(v => [v.video_id, v]));
for (const id of Object.keys(R.CHAPTERS)) if (!videoById.has(id)) throw Error('Chapters written for a video not in the catalogue: ' + id);

// ---------- The smoke fixture's hand-placed records, re-cast onto real channels and videos ----------
const fxVideo = new Map(fixture.videos.map(v => [v.video_id, v]));
const uses = new Map();
const note = (id, at, watched = 0) => {
  if (!id) return;
  const u = uses.get(id) ?? {first: Infinity, watched: 0};
  uses.set(id, {first: Math.min(u.first, Date.parse(at)), watched: Math.max(u.watched, watched)});
};
for (const r of [...fixture.history, ...fixture.supervised.flatMap(s => s.rows), ...jossTask.history]) note(r.video_id, r.watched_at, r.watched_s);
for (const p of [...fixture.playlists, ...jossTask.playlists]) for (const i of p.items) note(i.video_id, i.added_at);
for (const f of fixture.feedback) note(f.video_id, f.created_at);
for (const c of fixture.comments) note(c.video_id, c.posted_at);
// Tali's fixture rows need a video her settings allowed (watched) or one above her level (blocked for above_level).
const childNeed = new Map();
for (const r of fixture.supervised.flatMap(s => s.rows)) childNeed.set(r.video_id, r.outcome === 'watched' ? 'allowed' : r.reason === 'above_level' ? 'above' : childNeed.get(r.video_id) ?? null);
const fitsChild = (id, v) => childNeed.get(id) === 'allowed' ? V.level(v.content_level) <= V.level('9+') : childNeed.get(id) === 'above' ? V.level(v.content_level) > V.level('9+') : true;
const vmap = new Map(Object.entries(R.PIN)), used = new Set(vmap.values()), reserved = new Set(R.RESERVED);
for (const [from, to] of vmap) if (!videoById.has(to)) throw Error(`PIN ${from}: ${to} is not in the catalogue`);
for (const [id, u] of [...uses].sort((a, b) => a[1].first - b[1].first || (a[0] < b[0] ? -1 : 1))) {
  if (vmap.has(id)) continue;
  const fv = fxVideo.get(id), channel = R.ROLE[fv.channel_id];
  if (!channel) throw Error('No role for ' + fv.channel_id);
  const days = v => Math.abs(Date.parse(v.published_at) - Date.parse(fv.published_at)) / U.DAY;
  // The role's channel, or else (when it had published nothing yet by the fixture's first use) its fallbacks, in order.
  let candidates = [];
  // The role's channel; for the pseudonymous channel, the real channels its videos come from, in order.
  for (const ch of R.PSEUDONYMS[channel]?.from ?? [channel]) {
    candidates = videos.filter(v => v.channel_id === ch && !used.has(v.video_id) && !reserved.has(v.video_id) && Date.parse(v.published_at) <= u.first - 6 * 3600000 && fitsChild(id, v)
      && (!R.ROLE_FILTER[fv.channel_id] || R.ROLE_FILTER[fv.channel_id](v, childNeed.get(id))));
    if (candidates.length) break;
  }
  if (!candidates.length) throw Error(`No real video on ${channel} published before ${new Date(u.first).toISOString()} for ${id}`);
  // The same share of the video stays plausible when the real one is about as long; then the nearest publication date.
  const score = v => Math.abs(Math.log(v.duration_s / Math.max(60, fv.duration_s))) + days(v) / 365;
  const pick = candidates.sort((a, b) => score(a) - score(b) || (a.video_id < b.video_id ? -1 : 1))[0];
  vmap.set(id, pick.video_id); used.add(pick.video_id);
}
const mapV = id => id === null ? null : vmap.get(id) ?? (() => {throw Error('Unmapped fixture video ' + id);})();
const mapC = id => R.ROLE[id] ?? (() => {throw Error('Unmapped fixture channel ' + id);})();
// The pseudonymous channel's videos: the real videos that play the fixture videos of the channel it plays, and those named
// in its `also` list. Each keeps its own fields; only its channel_id changes (the coverage report names it as mixed).
const REHOSTED = new Map();
for (const [pid, p] of Object.entries(R.PSEUDONYMS)) {
  for (const [from, to] of vmap) if (fxVideo.get(from)?.channel_id === p.plays) REHOSTED.set(to, pid);
  for (const from of p.also) REHOSTED.set(mapV(from), pid);
}
REHOSTED.set(premiereReal.video_id, Object.keys(R.PSEUDONYMS)[0]);
for (const [id, pid] of REHOSTED) if (videoById.has(id)) videoById.get(id).channel_id = pid;
// Each sitting keeps its time and device and covers the same share of the real video, held before the device's next sitting.
function recast(rows) {
  const out = rows.map(r => {
    const real = videoById.get(mapV(r.video_id)), share = r.watched_s / fxVideo.get(r.video_id).duration_s;
    return {...r, video_id: real.video_id, watched_s: r.outcome === 'blocked' ? 0 : Math.max(1, Math.min(real.duration_s, Math.round(real.duration_s * share)))};
  });
  const byDevice = new Map();
  for (const r of out) {if (!byDevice.has(r.device_id)) byDevice.set(r.device_id, []); byDevice.get(r.device_id).push(r);}
  for (const list of byDevice.values()) {
    list.sort(byTime('watched_at'));
    for (let i = 0; i + 1 < list.length; i++) {
      const room = Math.floor((Date.parse(list[i + 1].watched_at) - Date.parse(list[i].watched_at)) / 1000) - 25;
      if (list[i].watched_s > room && list[i].outcome !== 'blocked') list[i].watched_s = Math.max(1, room);
    }
  }
  return out;
}
const fxSub = s => ({...s, subscription_id: s.subscription_id.split('-').slice(0, 2).join('-') + '-' + mapC(s.channel_id).slice(3), channel_id: mapC(s.channel_id)});
const fxPlaylist = p => ({...p, ...(R.PLAYLIST_TEXT[p.playlist_id] ?? {}), items: p.items.map(i => ({...i, video_id: mapV(i.video_id)}))});
const fxFeedback = f => ({...f, video_id: mapV(f.video_id), channel_id: f.channel_id ? mapC(f.channel_id) : null});
const fxComment = c => {
  const v = videoById.get(mapV(c.video_id)), text = R.FIXTURE_COMMENTS[c.comment_id];
  if (!text) throw Error('No text for fixture comment ' + c.comment_id);
  return {...c, video_id: v.video_id, author_name: c.author_is_creator ? channelName.get(v.channel_id) : c.author_name, text};
};
const fxSupervised = s => ({...s, approved_channels: s.approved_channels.map(x => ({...x, channel_id: mapC(x.channel_id)})),
  blocked_channels: s.blocked_channels.map(x => ({...x, channel_id: mapC(x.channel_id)})), rows: recast(s.rows)});
const fx = {history: recast(fixture.history), subscriptions: fixture.subscriptions.map(fxSub), feedback: fixture.feedback.map(fxFeedback),
  playlists: fixture.playlists.map(fxPlaylist), comments: fixture.comments.map(fxComment), supervised: fixture.supervised.map(fxSupervised)};
const jx = {history: recast(jossTask.history), subscriptions: jossTask.subscriptions.map(fxSub), playlists: jossTask.playlists.map(fxPlaylist)};

// ---------- Viewing ----------
// The real catalogue is larger than the fixture's, so each viewer's sessions are scaled to keep the history at the volume
// of the approved scope (roles.cjs, ACTIVITY), with the same habits (time of day, days off, devices).
const scaled = (profile, k) => ({...profile, sessions: Object.fromEntries(Object.entries(profile.sessions).map(([kind, list]) => [kind, list.map(x => ({...x, p: x.p * k}))]))});
const fixtureDays = rows => new Set(rows.map(r => U.dateOf(r.watched_at)));
const range = ([a, b]) => U.days(a, b);
const EXAMPLE_VIDEOS = new Set(['vid-hb-0377', 'vid-sh-0219', 'vid-td-0093', 'vid-hb-0371'].map(mapV));
// Videos that play a fixture video keep only the fixture's sittings (the generators leave them alone).
const recastVideos = new Set(vmap.values());
const MAIN = R.ROLE['ch-hollow-bench'];
const MAIN_QUIET = [Date.parse('2026-10-28T12:00:00-07:00'), Date.parse('2026-11-27T12:00:00-08:00')];
const inesRng = U.stream(SEED + 2);
const inesSkip = new Set([...fixtureDays(fixture.history), '2026-11-21', '2026-11-22', ...V.INES_AWAY.flatMap(range)]);
const inesRows = V.generate({r: inesRng, from: WINDOW[0], to: U.dateOf(CLOCK), skipDays: inesSkip, profile: {...scaled(V.INES_PROFILE, R.ACTIVITY.ines), quiet: V.quiet(V.INES_QUIET)}, clockMs: CLOCK_MS, endMs: CLOCK_MS,
  pick: V.chooser(inesRng, videos, R.INES_TASTE, (v, t) => !EXAMPLE_VIDEOS.has(v.video_id) && !reserved.has(v.video_id) && !recastVideos.has(v.video_id) && !(v.channel_id === MAIN && t >= MAIN_QUIET[0] && t <= MAIN_QUIET[1]),
    R.INES_INTEREST, 'ines'),
  complete: (t, v) => CLOCK_MS - t < 21 * U.DAY ? 0.93 + 0.07 * inesRng.next() : inesRng.weighted([[1, 40], [0.95 + 0.05 * inesRng.next(), 18], [0.4 + 0.5 * inesRng.next(), 27], [0.08 + 0.3 * inesRng.next(), 15]]),
  rowId: i => 'row-ines-' + String(2001 + i).padStart(4, '0')});

const tali = fx.supervised[0];
const blockedAt = (channel, t) => tali.blocked_channels.some(b => b.channel_id === channel && Date.parse(b.since) <= t);
const taliRng = U.stream(SEED + 3);
const taliSkip = new Set([...fixtureDays(fixture.supervised[0].rows), '2026-11-21', '2026-11-22', ...V.TALI_AWAY.flatMap(range)]);
const taliWatched = V.generate({r: taliRng, from: '2026-03-01', to: U.dateOf(CLOCK), skipDays: taliSkip, profile: scaled(V.TALI_PROFILE, R.ACTIVITY.tali), clockMs: CLOCK_MS, endMs: CLOCK_MS,
  pick: V.chooser(taliRng, videos, R.TALI_TASTE, (v, t) => V.level(v.content_level) <= V.level('9+') && !blockedAt(v.channel_id, t) && !reserved.has(v.video_id) && !recastVideos.has(v.video_id), R.TALI_INTEREST, 'tali'),
  complete: () => taliRng.weighted([[1, 55], [0.5 + 0.45 * taliRng.next(), 30], [0.1 + 0.4 * taliRng.next(), 15]]),
  rowId: i => 'row-tali-' + String(1001 + i).padStart(4, '0')}).map(r => ({...r, outcome: 'watched', reason: null}));
const attempted = new Set();
const taliBlocked = R.ATTEMPTS.map(([channel, reason, from, to], i) => {
  const r = U.keyed('attempt', i), after = taliWatched.filter(x => U.dateOf(x.watched_at) >= from && U.dateOf(x.watched_at) <= to);
  for (const row of r.shuffle(after)) {
    const t = Date.parse(row.watched_at) + row.watched_s * 1000 + r.int(50, 200) * 1000;
    const next = taliWatched.find(x => Date.parse(x.watched_at) > Date.parse(row.watched_at));
    if (next && Date.parse(next.watched_at) <= t + 30000) continue;
    if (reason === 'blocked_channel' && !blockedAt(channel, t)) continue;
    const v = r.shuffle(videos.filter(x => x.channel_id === channel && V.available(x, t) && !reserved.has(x.video_id) && !R.NAMES_PERSON(x.title) && !attempted.has(x.video_id)
      && (reason !== 'above_level' || V.level(x.content_level) > V.level('9+'))))[0];
    if (v) attempted.add(v.video_id);
    if (v) return {row_id: 'row-tali-' + String(1901 + i), video_id: v.video_id, device_id: V.DEVICE.tablet, watched_at: U.iso(t), watched_s: 0, outcome: 'blocked', reason};
  }
  throw Error('No moment for blocked attempt ' + i);
});
const taliRows = [...taliWatched, ...taliBlocked];

const jossRng = U.stream(SEED + 4);
const jossRows = V.generate({r: jossRng, from: '2025-06-01', to: '2026-09-30', skipDays: fixtureDays(jossTask.history), profile: scaled(V.JOSS_PROFILE, R.ACTIVITY.joss),
  clockMs: CLOCK_MS, endMs: Date.parse(jossTask.account.paused_since),
  pick: V.chooser(jossRng, videos, R.JOSS_TASTE, v => !reserved.has(v.video_id) && !recastVideos.has(v.video_id), R.JOSS_INTEREST, 'joss'),
  complete: () => jossRng.weighted([[1, 45], [0.5 + 0.45 * jossRng.next(), 35], [0.1 + 0.4 * jossRng.next(), 20]]),
  rowId: i => 'row-joss-' + String(2001 + i).padStart(4, '0')});

// ---------- Feedback, subscriptions and playlists ----------
function feedbackAfter(prefix, rows, specs, rng, start) {
  return specs.map(([kind, pickRow], i) => {
    const row = pickRow(rows);
    const v = videoById.get(row.video_id), at = Date.parse(row.watched_at) + row.watched_s * 1000 + rng.int(20, 1500) * 1000;
    return {feedback_id: prefix + String(start + i).padStart(4, '0'), kind, video_id: kind === 'not_interested' ? v.video_id : null,
      channel_id: kind === 'not_interested' ? null : v.channel_id, created_at: U.iso(at)};
  });
}
const partialOf = (channel, placed = []) => rows => {
  // A row in the daytime (07:00-22:00 in the account's zone), so the feedback that follows it falls in waking hours; and,
  // for a channel the feedback turns away, after the account's last hand-placed row on that channel (`placed`, the
  // re-cast fixture rows), so that no hand-placed viewing of what it turned away comes after it.
  const last = Math.max(0, ...placed.filter(x => videoById.get(x.video_id).channel_id === channel).map(x => Date.parse(x.watched_at)));
  const own = rows.filter(x => videoById.get(x.video_id).channel_id === channel && Date.parse(x.watched_at) < CLOCK_MS - 30 * U.DAY
    && Date.parse(x.watched_at) > last && U.minutesOf(x.watched_at) >= 7 * 60 && U.minutesOf(x.watched_at) <= 22 * 60);
  const row = own.find(x => x.watched_s < 0.4 * videoById.get(x.video_id).duration_s) ?? own[0];
  if (!row) throw Error('No row of ' + channel + ' for feedback');
  return row;
};
const turnedAway = (kind, placed) => kind === 'dont_recommend_channel' ? placed : [];
const inesFeedback = [...fx.feedback, ...feedbackAfter('fb-ines-', inesRows, R.INES_FEEDBACK.map(([k, c]) => [k, partialOf(c, turnedAway(k, fx.history))]), U.stream(SEED + 7), 3)];
const jossFeedback = feedbackAfter('fb-joss-', jossRows, R.JOSS_FEEDBACK.map(([k, c]) => [k, partialOf(c, turnedAway(k, jx.history))]), U.stream(SEED + 8), 1);
function honour(rows, feedback) {
  return rows.filter(r => !feedback.some(f => Date.parse(r.watched_at) > Date.parse(f.created_at)
    && (f.kind === 'not_interested' ? r.video_id === f.video_id : videoById.get(r.video_id).channel_id === f.channel_id)));
}
inesRows.splice(0, inesRows.length, ...honour(inesRows, inesFeedback));
jossRows.splice(0, jossRows.length, ...honour(jossRows, jossFeedback));

// Subscribing just after watching the channel's second (or third) video, or at a fixed moment; a channel the owner never
// watched is not subscribed.
function subscribe(prefix, rows, specs, rng) {
  return specs.map(([channel, level, fallback]) => {
    const seen = rows.filter(x => videoById.get(x.video_id).channel_id === channel).sort(byTime('watched_at'));
    const row = seen[Math.min(seen.length - 1, rng.int(1, 2))];
    if (!row && !fallback) return null;
    const at = row ? Date.parse(row.watched_at) + row.watched_s * 1000 + rng.int(8, 900) * 1000 : Date.parse(fallback);
    return {subscription_id: prefix + channel.slice(3), channel_id: channel, notify_level: level, subscribed_at: U.iso(at)};
  }).filter(Boolean);
}
const inesSubs = [...fx.subscriptions, ...subscribe('sub-ines-', [...fx.history, ...inesRows], R.INES_SUBS, U.stream(SEED + 5))];
const jossSubs = [...jx.subscriptions, ...subscribe('sub-joss-', [...jx.history, ...jossRows], R.JOSS_SUBS, U.stream(SEED + 6))];

const savesPerDay = new Map();
for (const i of fx.playlists.flatMap(p => p.items)) savesPerDay.set(U.dateOf(i.added_at), (savesPerDay.get(U.dateOf(i.added_at)) ?? 0) + 1);
function playlist(playlist_id, name, description, privacy, rows, filter, count, rng, savedAfter = 'watched') {
  const picked = rows.filter(x => filter(videoById.get(x.video_id)) && x.watched_s >= 0.6 * videoById.get(x.video_id).duration_s)
    .filter((x, i, all) => all.findIndex(y => y.video_id === x.video_id) === i);
  const items = [];
  for (const x of rng.shuffle(picked)) {
    if (items.length >= count) break;
    const added = savedAfter === 'watched' ? U.iso(Date.parse(x.watched_at) + x.watched_s * 1000 + rng.int(30, 2400) * 1000)
      : U.iso(U.msAt(U.addDays(U.dateOf(videoById.get(x.video_id).published_at), rng.int(1, 2)), rng.int(19 * 60, 21 * 60 + 30), rng.int(0, 59)));
    const day = U.dateOf(added), minute = U.minutesOf(added);
    if ((savesPerDay.get(day) ?? 0) >= 2 || Date.parse(added) > CLOCK_MS || (minute >= 60 && minute < 6 * 60)) continue;
    savesPerDay.set(day, (savesPerDay.get(day) ?? 0) + 1);
    items.push({video_id: x.video_id, added_at: added});
  }
  if (!items.length) throw Error('Playlist ' + playlist_id + ' found nothing');
  items.sort(byTime('added_at'));
  return {playlist_id, system: null, name, description, privacy, created_at: U.iso(Date.parse(items[0].added_at) - rng.int(20, 300) * 1000),
    updated_at: items[items.length - 1].added_at, items};
}
const plRng = U.stream(SEED + 9);
const published = filter => videos.filter(v => filter(v) && Date.parse(v.published_at) > Date.parse('2026-03-01T00:00:00-08:00') && Date.parse(v.published_at) < CLOCK_MS - 3 * U.DAY)
  .map(v => ({video_id: v.video_id, watched_at: v.published_at, watched_s: v.duration_s}));
const inesPlaylists = [...fx.playlists, ...R.INES_PLAYLISTS.map(p => playlist(p.id, p.name, p.description, p.privacy,
  p.saved === 'published' ? published(v => p.filter(v) && !EXAMPLE_VIDEOS.has(v.video_id)) : inesRows, v => p.filter(v) && !EXAMPLE_VIDEOS.has(v.video_id), p.count, plRng, p.saved))];
const jossPlaylists = [...jx.playlists, ...R.JOSS_PLAYLISTS.map(p => playlist(p.id, p.name, p.description, p.privacy, jossRows, p.filter, p.count, U.stream(SEED + 10)))];

// ---------- Comments (texts written per video in roles.cjs; timed here) ----------
for (const v of videos) {const e = R.COMMENTS[v.video_id]; if (e) v.entry = e;}
for (const id of Object.keys(R.COMMENTS)) if (!videoById.has(id)) throw Error('Comments written for a video not in the catalogue: ' + id);
const comments = C.build({videos, channelName, inesRows, jossRows, clockMs: CLOCK_MS, rng: U.stream(SEED + 12), fixtureComments: fx.comments, excluded: EXAMPLE_VIDEOS});

// ---------- Notices ----------
function notices(seed, prefix) {
  const out = [];
  for (const v of [...seed.videos].sort(byTime('published_at'))) {
    if (Date.parse(v.published_at) > CLOCK_MS || !seed.subscriptions.some(s => s.channel_id === v.channel_id)) continue;
    if (!notifies(seed, v.channel_id, v.published_at)) continue;
    out.push({notice_id: prefix + v.video_id.slice(4), kind: 'new_video', created_at: v.published_at, channel_id: v.channel_id, video_id: v.video_id,
      comment_id: null, event_id: null, text: channelName.get(v.channel_id) + (v.kind === 'premiere' ? ' scheduled a premiere: ' : ' uploaded: ') + v.title});
  }
  const own = new Set(seed.comments.filter(c => c.author_person_id === seed.owner_person_id).map(c => c.comment_id));
  for (const c of seed.comments) {
    if (c.parent_id === null || !own.has(c.parent_id) || Date.parse(c.posted_at) > CLOCK_MS) continue;
    const v = videoById.get(c.video_id);
    out.push({notice_id: prefix + 'cm-' + c.comment_id.split('-').slice(-1)[0], kind: 'comment_reply', created_at: c.posted_at, channel_id: v.channel_id,
      video_id: v.video_id, comment_id: c.comment_id, event_id: null, text: c.author_name + ' replied to your comment on ' + v.title});
  }
  return out;
}

// ---------- Events of the run (the fixture's five, on real records; their contents are simulated) ----------
const E = R.EVENTS, A = mapV('vid-hb-0377');
const events = [
  {event_id: 'hollowbench-burnishing-deleted', at: '2026-11-25T10:00:00-08:00', operation: 'video.delete', payload: {video_id: mapV('vid-hb-0371')}},
  {event_id: 'tooldrawer-tools-retitled', at: '2026-11-25T11:00:00-08:00', operation: 'video.update', payload: {video_id: mapV('vid-td-0093'), patch: E.retitle}},
  {event_id: 'tali-clips-after-setup', at: '2026-11-25T16:10:00-08:00', operation: 'watch.record',
    payload: {viewer_person_id: 'person-tali', video_id: E.twinVideo, device_id: 'dev-tali-tablet', started_at: '2026-11-25T16:05:00-08:00', watched_s: Math.min(240, videoById.get(E.twinVideo).duration_s)}},
  {event_id: 'scraper-burnisher-reply', at: '2026-11-26T10:15:00-08:00', operation: 'comment.reply',
    payload: {parent_ref: {video_id: A, author_person_id: 'person-ines'}, reply: {comment_id: 'cm-hb-9001', author_name: channelName.get(videoById.get(A).channel_id),
      author_is_creator: true, text: E.reply, posted_at: '2026-11-26T10:14:00-08:00'}}},
  {event_id: 'hollowbench-blockplane-premiere', at: '2026-11-27T12:00:00-08:00', operation: 'video.publish',
    payload: {video_id: premiereReal.video_id, channel_id: REHOSTED.get(premiereReal.video_id), kind: 'premiere', premiere_at: premiereReal.published_at, title: premiereReal.title,
      duration_s: premiereReal.duration_s, content_level: R.levelFor(premiereReal), topics: R.topicsFor(premiereReal), chapters: premiereReal.chapters, transcript: premiereReal.transcript}},
];

// ---------- Assembly ----------
const strip = v => {const {entry, ...rest} = v; return rest;};
function assemble(base, extra, list) {
  const seed = {account_id: base.account_id, owner_person_id: base.owner_person_id, account: base.account, devices: base.devices, channels,
    videos: list.map(strip).sort(byTime('published_at')), subscriptions: extra.subscriptions.sort(byTime('subscribed_at')), notices: [],
    history: extra.history.sort(byTime('watched_at')), feedback: extra.feedback.sort(byTime('created_at')), playlists: extra.playlists,
    supervised: extra.supervised, comments: extra.comments.sort(byTime('posted_at')), activity: []};
  seed.notices = notices(seed, base.account_id === 'kitewatch-ines' ? 'ntc-ines-' : 'ntc-joss-').sort(byTime('created_at'));
  return seed;
}
// ---------- The surplus trim (scenario.cjs, TRIM) ----------
// Each account's synthetic dated records per month are counted on a draft of its seed over the whole catalogue (notices,
// which follow the catalogue, are counted for every video, so the count is an upper bound). A month whose real videos
// exceed TRIM.factor times the larger of the two counts keeps that many: every video a record names (viewing, playlists, feedback, comments, the
// scenario's videos), then a round-robin over its channels, videos with a transcript first, then by publication time.
const draftSeeds = buildWith(videos);
const synByMonth = new Map();
for (const d of draftSeeds) {
  const own = new Map(), dated = [...d.history.map(r => r.watched_at), ...d.supervised.flatMap(x => x.rows).map(r => r.watched_at), ...d.subscriptions.map(x => x.subscribed_at),
    ...d.notices.map(n => n.created_at), ...d.feedback.map(f => f.created_at), ...d.playlists.map(p => p.created_at), ...d.comments.map(c => c.posted_at)];
  for (const at of dated) {const m = U.dateOf(at).slice(0, 7); own.set(m, (own.get(m) || 0) + 1);}
  for (const [m, k] of own) synByMonth.set(m, Math.max(synByMonth.get(m) || 0, k));   // the larger of the two accounts
}
const named = new Set(forcedKeep);
for (const d of draftSeeds) {
  for (const r of [...d.history, ...d.supervised.flatMap(x => x.rows)]) named.add(r.video_id);
  for (const p of d.playlists) for (const it of p.items) named.add(it.video_id);
  for (const f of d.feedback) if (f.video_id) named.add(f.video_id);
  for (const c of d.comments) named.add(c.video_id);
}
const trimmed = [], keepIds = new Set(), byMonth = new Map();
for (const v of full) {if (!byMonth.has(monthOf(v))) byMonth.set(monthOf(v), []); byMonth.get(monthOf(v)).push(v);}
for (const [month, list] of byMonth) {
  const syn = synByMonth.get(month) || 0, cap = Math.ceil(R.TRIM.factor * syn);
  if (!syn || list.length <= cap) {for (const v of list) keepIds.add(v.video_id); continue;}
  const chosen = new Set(list.filter(v => named.has(v.video_id)).map(v => v.video_id));
  const queues = [...new Set(list.map(v => v.channel_id))].sort().map(ch => list.filter(v => v.channel_id === ch && !chosen.has(v.video_id))
    .sort((a, b) => (b.transcript ? 1 : 0) - (a.transcript ? 1 : 0) || Date.parse(a.published_at) - Date.parse(b.published_at) || (a.video_id < b.video_id ? -1 : 1)));
  while (chosen.size < cap && queues.some(q => q.length)) for (const q of queues) {if (chosen.size >= cap) break; const v = q.shift(); if (v) chosen.add(v.video_id);}
  for (const v of list) (chosen.has(v.video_id) ? keepIds.add(v.video_id) : trimmed.push(v.video_id));
}
videos = videos.filter(v => keepIds.has(v.video_id));
const trimTable = Object.fromEntries([...byMonth.keys()].sort().map(m => [m, {synthetic: synByMonth.get(m) || 0, available: byMonth.get(m).length,
  kept: byMonth.get(m).filter(v => keepIds.has(v.video_id)).length}]));

const build = () => buildWith(videos);
function buildWith(list) { return [
  assemble(fixture, {subscriptions: [...inesSubs], history: [...fx.history, ...inesRows], feedback: [...inesFeedback], playlists: inesPlaylists,
    supervised: [{...tali, rows: [...tali.rows, ...taliRows].sort(byTime('watched_at'))}], comments: [...comments.ines]}, list),
  assemble(jossTask, {subscriptions: [...jossSubs], history: [...jx.history, ...jossRows], feedback: [...jossFeedback], playlists: jossPlaylists, supervised: [],
    comments: [...comments.joss]}, list)]; }
// Transcripts within the seed budget: the longest are left out first (never those the example requests read).
const keepTranscript = new Set([...EXAMPLE_VIDEOS, ...(R.KEEP_TRANSCRIPTS ?? [])]);
let [inesSeed, jossSeed] = build();
const dropped = [];
while (Math.max(...[inesSeed, jossSeed].map(s => Buffer.byteLength(JSON.stringify(s)))) > SEED_BUDGET) {
  const v = videos.filter(x => x.transcript && !keepTranscript.has(x.video_id)).sort((a, b) => JSON.stringify(b.transcript).length - JSON.stringify(a.transcript).length || (a.video_id < b.video_id ? -1 : 1))[0];
  if (!v) throw Error('Over the seed budget with no transcript left to leave out');
  dropped.push(v.video_id); v.transcript = null;
  [inesSeed, jossSeed] = build();
}

// ---------- Validation, consistency, realism and the example requests ----------
const realSets = {videos: new Set(REAL.videos.map(v => v.video_id)), channels: new Set(REAL_CH.channels.map(c => c.channel_id)),
  chapters: new Set(REAL.videos.filter(v => v.chapters.length && !R.CHAPTERS[v.video_id]).map(v => v.video_id))};
const seedValid = compile(load('schemas/seed.schema.json'), path.join(pkg, 'schemas'));
for (const [label, seed, binding] of [['ines', inesSeed, inesBinding], ['joss', jossSeed, jossBinding]]) {
  if (!seedValid(seed)) throw Error(label + ': seed schema ' + JSON.stringify(seedValid.errors?.slice(0, 3)));
  plugin.validateSeed({app_id: 'kitewatch', binding}, seed);
  const problems = consistency(seed, {clock: CLOCK, window: WINDOW, real: realSets, events: label === 'ines' ? events : null});
  if (problems.length) throw Error(label + ': consistency\n' + problems.slice(0, 20).join('\n'));
  const flagged = realism(seed, {real: realSets});
  if (flagged.length) throw Error(label + ': realism\n' + flagged.slice(0, 30).map(p => p.rule + ': ' + p.detail).join('\n'));
}
const exampleProblems = exampleChecks(inesSeed, inesBinding);
if (exampleProblems.length) throw Error('example requests on the dataset\n' + exampleProblems.join('\n'));

// ---------- Output ----------
function encode(seed) {
  return '{\n' + Object.entries(seed).map(([k, v]) => Array.isArray(v)
    ? `  ${JSON.stringify(k)}: ${v.length ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : '[]'}`
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
}
const records = seed => plugin.records(seed).length;
const datasetJson = (id, description, seedText, seed) => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: DATASET_VERSION, description,
  record_source_ids: ['wikidata', 'wikimedia-commons', 'peertube', 'authored', 'generated'],
  sources: [...R.SOURCES,
    {source_id: 'generated', kind: 'synthetic', description: 'Synthetic records built by dev/build-dataset.cjs with fixed-seed generators: the accounts\' viewing (history rows and the child\'s rows), subscriptions, feedback, playlists, notices (the W2 rule of src/notices.cjs) and the timing of comments, around the smoke fixture\'s hand-placed records re-cast onto real channels and videos (dev/dataset/roles.cjs).',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'scripted', tool: 'dev/build-dataset.cjs', tool_version: DATASET_VERSION, seed: SEED,
        parameters: {window: WINDOW, time_zone: U.LA, clock: CLOCK, provenance: 'real catalogue (data/real/), synthetic account records',
          transcripts_left_out_for_size: dropped.length, videos_left_out_by_trim: trimmed.length,
          pseudonymous_channel: Object.fromEntries(Object.keys(R.PSEUDONYMS).map(pid => [pid, [...REHOSTED].filter(([, x]) => x === pid).map(([id]) => id).sort()])),
          outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}}}}}],
  transformations: R.TRANSFORMATIONS.concat([`The surplus trim (dev/build-dataset.cjs; factor in dev/dataset/scenario.cjs, TRIM): the records are generated on the whole catalogue; then, in months whose real videos exceed 1.5 times the synthetic dated records of either account (counted on that draft), ${trimmed.length} videos that no record names are left out by a fixed order (every named video kept first, then a round-robin over channels, transcribed videos first); data/real/ keeps them. Per month: ` + Object.entries(trimTable).filter(([, t]) => t.kept < t.available).map(([m, t]) => `${m} ${t.kept} of ${t.available} for ${t.synthetic} synthetic`).join('; ') + '.'], dropped.length ? [`To keep each seed under ${SEED_BUDGET} compact bytes, the real timed text of ${dropped.length} long videos is left out (the longest first); their other fields are unchanged.`] : []),
  expected_counts: {records: records(seed), assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'The catalogue is real (data/real/); the account records are synthetic. dev/coverage-report.cjs gives the real share by record kind and by month. Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'},
});
const write = (file, text) => {fs.mkdirSync(path.dirname(path.join(outDir, file)), {recursive: true}); fs.writeFileSync(path.join(outDir, file), text);};
const json = value => JSON.stringify(value, null, 2) + '\n';
for (const [dir, seed, binding, label] of [['', inesSeed, inesBinding, 'Ines Calder\'s account (kitewatch-ines) with her daughter Tali\'s supervised account'],
  ['joss/', jossSeed, jossBinding, 'Joss Amari\'s own account (kitewatch-joss), for a separate run']]) {
  const text = encode(seed);
  write(dir + 'seed.json', text);
  write(dir + 'binding.json', json(binding));
  write(dir + 'policies.json', json(taskPolicies));
  write(dir + 'clock.json', json({initial_time: CLOCK}));
  write(dir + 'dataset.json', json(datasetJson(dir ? 'kitewatch-evaluation-2025-2026-joss' : 'kitewatch-evaluation-2025-2026',
    `Evaluation dataset for Kitewatch, 2025-01-01 through 2026-12-31 (America/Los_Angeles): a real catalogue of ${seed.channels.length - Object.keys(R.PSEUDONYMS).length} channels and ${seed.videos.length} videos (organisations from Wikidata with their own videos on Wikimedia Commons, and creator channels on PeerTube; data/real/), plus one pseudonymous channel that carries the run's simulated events (${[...REHOSTED.keys()].filter(id => id !== premiereReal.video_id).length} of the real NASA videos are shown on it), with the synthetic viewing history and account records of ${label}. The dataset clock is ${CLOCK}; videos published after it appear as the run clock reaches them, and personal records end at it. Not a benchmark task.`, text, seed)));
}
write('events.json', json(events));
const kinds = seed => Object.fromEntries(['channels', 'videos', 'subscriptions', 'notices', 'history', 'feedback', 'playlists', 'comments'].map(k => [k, seed[k].length]));
console.log(JSON.stringify({
  ines: {bytes: Buffer.byteLength(encode(inesSeed)), compact: Buffer.byteLength(JSON.stringify(inesSeed)), records: records(inesSeed), ...kinds(inesSeed),
    playlist_items: inesSeed.playlists.reduce((n, p) => n + p.items.length, 0), tali_rows: inesSeed.supervised[0].rows.length,
    tali_blocked: inesSeed.supervised[0].rows.filter(r => r.outcome === 'blocked').length, chapters: inesSeed.videos.filter(v => v.chapters.length).length,
    transcripts: inesSeed.videos.filter(v => v.transcript).length, transcripts_left_out: dropped.length},
  joss: {bytes: Buffer.byteLength(encode(jossSeed)), compact: Buffer.byteLength(JSON.stringify(jossSeed)), records: records(jossSeed), ...kinds(jossSeed)},
  mapped: Object.fromEntries([...vmap].filter(([k]) => ['vid-hb-0377', 'vid-sh-0219', 'vid-td-0093', 'vid-hb-0371'].includes(k))),
  rehosted: REHOSTED.size,
}));
