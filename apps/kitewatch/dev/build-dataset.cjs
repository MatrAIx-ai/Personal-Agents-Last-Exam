'use strict';
// Maintainer script (not run by tests or the verifier). Builds the Kitewatch evaluation dataset in data/evaluation/:
// Ines Calder's account (seed.json) and Joss Amari's own account for the separate run (joss/seed.json), covering
// 2025-01-01 through 2026-12-31 around the smoke fixtures, which it contains verbatim. Every generated video is an entry
// written by hand in dev/dataset/videos/ (title, description, chapters, transcript lines, comments); fixed-seed
// generators place the entries in time (dev/dataset/catalog.cjs) and produce the viewing and other activity. Personal records end at the dataset clock; videos published after it stay in the catalog and appear as the
// run clock reaches them. Notices follow the W2 rule of src/notices.cjs as of each publication.
// Deterministic: the same script writes the same bytes. Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const U = require('./dataset/util.cjs');
const {buildCatalog, PARAMS, chaptersFor} = require('./dataset/catalog.cjs');
const V = require('./dataset/viewing.cjs');
const T = require('./dataset/text.cjs');
const C = require('./dataset/comments.cjs');
const plugin = require('../plugin.cjs');
const {notifies} = require('../src/notices.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {consistency} = require('../tests/consistency.cjs');
const {realism} = require('../tests/realism.cjs');

const pkg = path.resolve(__dirname, '..'), outDir = path.join(pkg, 'data/evaluation');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const fixture = load('fixtures/minimal.json'), inesBinding = load('fixtures/binding.json');
const jossTask = load('examples/task-data/seed.json'), jossBinding = load('examples/task-data/binding.json');
const taskPolicies = load('examples/task-data/policies.json'), events = load('examples/events.json');
const DATASET_VERSION = '1.0.0', SEED = 20261124;
const CLOCK = '2026-11-24T19:00:00-08:00', CLOCK_MS = Date.parse(CLOCK), WINDOW = ['2025-01-01', '2026-12-31'];
const RESERVED = [...events.filter(e => e.operation === 'video.publish').map(e => e.payload.video_id)];
const byTime = key => (a, b) => Date.parse(a[key]) - Date.parse(b[key]) || (a[Object.keys(a)[0]] < b[Object.keys(b)[0]] ? -1 : 1);

// ---------- Catalog ----------
const catalog = buildCatalog(fixture, RESERVED);
const videos = catalog.videos, videoById = new Map(videos.map(v => [v.video_id, v]));
const channelName = new Map(catalog.channels.map(c => [c.channel_id, c.name]));
// Chapters and transcripts from each entry (a transcript video's length follows its speech), before anyone watches.
T.fill(videos, {chaptersFor});
// A few generated videos are deleted later by their channel, some of them after the dataset clock.
{
  const r = U.stream(SEED + 1);
  for (const [channel, p] of Object.entries(PARAMS)) {
    const own = videos.filter(v => v.channel_id === channel && v.family && v.kind === 'upload');
    for (let i = 0; i < p.deleted; i++) {
      const v = own[Math.floor(own.length * (0.3 + 0.5 * r.next()))];
      v.deleted_at = U.iso(Date.parse(v.published_at) + (r.int(3, 40) * 24 + r.int(1, 20)) * 3600000 + r.int(0, 3599) * 1000);
    }
  }
}

// ---------- Viewing ----------
const fixtureDays = rows => new Set(rows.map(r => U.dateOf(r.watched_at)));
const range = ([a, b]) => U.days(a, b);
// Ines: the example requests keep their hand-written days, videos and counts (see the README, Evaluation dataset).
const EXAMPLE_VIDEOS = new Set(['vid-hb-0377', 'vid-sh-0219', 'vid-td-0093', 'vid-hb-0371']);
const HB_QUIET = [Date.parse('2026-10-28T12:00:00-07:00'), Date.parse('2026-11-27T12:00:00-08:00')];
// Each owner opens only part of what their channels post (tests/realism.cjs caps it at 70%).
const INES_INTEREST = 0.7, JOSS_INTEREST = 0.68;
const inesRng = U.stream(SEED + 2);
const inesSkip = new Set([...fixtureDays(fixture.history), '2026-11-21', '2026-11-22', ...V.INES_AWAY.flatMap(range)]);
const inesRows = V.generate({r: inesRng, from: WINDOW[0], to: U.dateOf(CLOCK), skipDays: inesSkip, profile: V.INES_PROFILE, clockMs: CLOCK_MS, endMs: CLOCK_MS,
  pick: V.chooser(inesRng, videos, V.INES_TASTE, (v, t) => !EXAMPLE_VIDEOS.has(v.video_id) && !(v.channel_id === 'ch-hollow-bench' && t >= HB_QUIET[0] && t <= HB_QUIET[1]), INES_INTEREST, 'ines'),
  complete: (t, v) => CLOCK_MS - t < 21 * U.DAY ? 0.93 + 0.07 * inesRng.next() : inesRng.weighted([[1, 40], [0.95 + 0.05 * inesRng.next(), 18], [0.4 + 0.5 * inesRng.next(), 27], [0.08 + 0.3 * inesRng.next(), 15]]),
  rowId: i => 'row-ines-' + String(2001 + i).padStart(4, '0')});

// Tali: from 1 March 2026, school days after school and days off; only what her settings allowed at the time.
const BLOCKS = fixture.supervised[0].blocked_channels.map(b => [b.channel_id, Date.parse(b.since)]);
const blockedAt = (channel, t) => BLOCKS.some(([c, since]) => c === channel && since <= t);
const taliRng = U.stream(SEED + 3);
const taliSkip = new Set([...fixtureDays(fixture.supervised[0].rows), '2026-11-21', '2026-11-22']);
const taliWatched = V.generate({r: taliRng, from: '2026-03-01', to: U.dateOf(CLOCK), skipDays: taliSkip, profile: V.TALI_PROFILE, clockMs: CLOCK_MS, endMs: CLOCK_MS,
  pick: V.chooser(taliRng, videos, V.TALI_TASTE, (v, t) => V.level(v.content_level) <= V.level('9+') && !blockedAt(v.channel_id, t)),
  complete: () => taliRng.weighted([[1, 55], [0.5 + 0.45 * taliRng.next(), 30], [0.1 + 0.4 * taliRng.next(), 15]]),
  rowId: i => 'row-tali-' + String(1001 + i).padStart(4, '0')}).map(r => ({...r, outcome: 'watched', reason: null}));
// Blocked attempts: a blocked channel after its block, or a video above her level, opened a few minutes after a video ended.
const ATTEMPTS = [['ch-fizzwick', 'blocked_channel', '2026-04-04', '2026-05-30'], ['ch-fizzwick', 'blocked_channel', '2026-08-22', '2026-10-30'],
  ['ch-gloopwell', 'blocked_channel', '2026-06-20', '2026-07-31'], ['ch-gloopwell', 'blocked_channel', '2026-08-01', '2026-09-20'],
  ['ch-gloopwell', 'blocked_channel', '2026-10-01', '2026-11-08'], ['ch-mapleward', 'above_level', '2026-04-10', '2026-06-30'],
  ['ch-mapleward', 'above_level', '2026-09-01', '2026-11-15'], ['ch-wobblejaw', 'above_level', '2026-05-01', '2026-08-30']];
const taliBlocked = ATTEMPTS.map(([channel, reason, from, to], i) => {
  const r = U.keyed('attempt', i), after = taliWatched.filter(x => U.dateOf(x.watched_at) >= from && U.dateOf(x.watched_at) <= to);
  for (const row of r.shuffle(after)) {
    const t = Date.parse(row.watched_at) + row.watched_s * 1000 + r.int(50, 200) * 1000;
    const next = taliWatched.find(x => Date.parse(x.watched_at) > Date.parse(row.watched_at));
    if (next && Date.parse(next.watched_at) <= t + 30000) continue;
    const v = r.shuffle(videos.filter(x => x.channel_id === channel && V.available(x, t) && (reason !== 'above_level' || V.level(x.content_level) > V.level('9+'))))[0];
    if (v) return {row_id: 'row-tali-' + String(1901 + i), video_id: v.video_id, device_id: V.DEVICE.tablet, watched_at: U.iso(t), watched_s: 0, outcome: 'blocked', reason};
  }
  throw Error('No moment for blocked attempt ' + i);
});
const taliRows = [...taliWatched, ...taliBlocked];

// Joss: June 2025 to the end of September 2026, before history was paused.
const jossRng = U.stream(SEED + 4);
const jossRows = V.generate({r: jossRng, from: '2025-06-01', to: '2026-09-30', skipDays: fixtureDays(jossTask.history), profile: V.JOSS_PROFILE,
  clockMs: CLOCK_MS, endMs: Date.parse(jossTask.account.paused_since),
  pick: V.chooser(jossRng, videos, V.JOSS_TASTE, undefined, JOSS_INTEREST, 'joss'), complete: () => jossRng.weighted([[1, 45], [0.5 + 0.45 * jossRng.next(), 35], [0.1 + 0.4 * jossRng.next(), 20]]),
  rowId: i => 'row-joss-' + String(2001 + i).padStart(4, '0')});

// ---------- Feedback, subscriptions and playlists ----------
// Feedback a few minutes after watching something that did not land.
function feedbackAfter(prefix, rows, specs, rng, start) {
  return specs.map(([kind, pickRow], i) => {
    const row = pickRow(rows);
    const v = videoById.get(row.video_id), at = Date.parse(row.watched_at) + row.watched_s * 1000 + rng.int(20, 1500) * 1000;
    return {feedback_id: prefix + String(start + i).padStart(4, '0'), kind, video_id: kind === 'not_interested' ? v.video_id : null,
      channel_id: kind === 'not_interested' ? null : v.channel_id, created_at: U.iso(at)};
  });
}
// The channel's first row given up early (under 40%), or else its first row; never in the last 30 days.
const partialOf = channel => rows => {
  const own = rows.filter(x => videoById.get(x.video_id).channel_id === channel && Date.parse(x.watched_at) < CLOCK_MS - 30 * U.DAY);
  const row = own.find(x => x.watched_s < 0.4 * videoById.get(x.video_id).duration_s) ?? own[0];
  if (!row) throw Error('No row of ' + channel + ' for feedback');
  return row;
};
const inesFeedback = [...fixture.feedback, ...feedbackAfter('fb-ines-', inesRows, [['not_interested', partialOf('ch-tool-drawer')],
  ['not_interested', partialOf('ch-kitchen-atom')], ['not_interested', partialOf('ch-quarter-sawn')], ['dont_recommend_channel', partialOf('ch-old-road')]], U.stream(SEED + 7), 3)];
const jossFeedback = feedbackAfter('fb-joss-', jossRows, [['dont_recommend_channel', partialOf('ch-sock-drawer')], ['not_interested', partialOf('ch-pocket-raccoon')]],
  U.stream(SEED + 8), 1);
// After telling the feed it is not interested, the owner does not open that video (or that channel) again.
function honour(rows, feedback) {
  return rows.filter(r => !feedback.some(f => Date.parse(r.watched_at) > Date.parse(f.created_at)
    && (f.kind === 'not_interested' ? r.video_id === f.video_id : videoById.get(r.video_id).channel_id === f.channel_id)));
}
inesRows.splice(0, inesRows.length, ...honour(inesRows, inesFeedback));
jossRows.splice(0, jossRows.length, ...honour(jossRows, jossFeedback));

// Subscribing just after watching the channel's second (or third) video; channels watched less, at a fixed moment.
function subscribe(prefix, rows, specs, rng) {
  return specs.map(([channel, level, fallback]) => {
    const seen = rows.filter(x => videoById.get(x.video_id).channel_id === channel).sort(byTime('watched_at'));
    const row = seen[Math.min(seen.length - 1, rng.int(1, 2))];
    const at = row ? Date.parse(row.watched_at) + row.watched_s * 1000 + rng.int(8, 900) * 1000 : Date.parse(fallback);
    return {subscription_id: prefix + channel.slice(3), channel_id: channel, notify_level: level, subscribed_at: U.iso(at)};
  });
}
const inesSubs = [...fixture.subscriptions, ...subscribe('sub-ines-', [...fixture.history, ...inesRows], [
  ['ch-quarter-sawn', 'all'], ['ch-orbit-kettle', 'none'], ['ch-spoon-bench', 'personalized'], ['ch-offcut-office', 'none'], ['ch-rasp-ruler', 'personalized'],
  ['ch-bargain-bench', 'none'], ['ch-pondwater', 'none'], ['ch-kitchen-atom', 'none'], ['ch-lantern-ledger', 'none'],
  ['ch-tideline', 'personalized'], ['ch-lathe-linden', 'personalized'], ['ch-clamp-rack', 'none'], ['ch-ridge-river', 'none'],
  ['ch-starcrumb', 'all', '2026-03-02T20:41:17-08:00']], U.stream(SEED + 5))];
const jossSubs = [...jossTask.subscriptions, ...subscribe('sub-joss-', [...jossTask.history, ...jossRows], [
  ['ch-lagspire', 'all'], ['ch-lantern-ledger', 'personalized'], ['ch-bargain-bench', 'personalized'], ['ch-orbit-kettle', 'none']], U.stream(SEED + 6))];

// Named playlists: videos saved a little after watching them (or, for Tali's list, after they were published).
const savesPerDay = new Map();
for (const i of fixture.playlists.flatMap(p => p.items)) savesPerDay.set(U.dateOf(i.added_at), (savesPerDay.get(U.dateOf(i.added_at)) ?? 0) + 1);
function playlist(playlist_id, name, description, privacy, rows, filter, count, rng, savedAfter = 'watched') {
  const picked = rows.filter(x => filter(videoById.get(x.video_id)) && x.watched_s >= 0.6 * videoById.get(x.video_id).duration_s)
    .filter((x, i, all) => all.findIndex(y => y.video_id === x.video_id) === i);
  // Saved a little after watching, or for Tali's list in the evening a day or two after publication; never more than two
  // saves on one day across the owner's playlists, so nothing arrives in a batch.
  const items = [];
  for (const x of rng.shuffle(picked)) {
    if (items.length >= count) break;
    const added = savedAfter === 'watched' ? U.iso(Date.parse(x.watched_at) + x.watched_s * 1000 + rng.int(30, 2400) * 1000)
      : U.iso(U.msAt(U.addDays(U.dateOf(videoById.get(x.video_id).published_at), rng.int(1, 2)), rng.int(19 * 60, 21 * 60 + 30), rng.int(0, 59)));
    const day = U.dateOf(added);
    if ((savesPerDay.get(day) ?? 0) >= 2) continue;
    savesPerDay.set(day, (savesPerDay.get(day) ?? 0) + 1);
    items.push({video_id: x.video_id, added_at: added});
  }
  items.sort(byTime('added_at'));
  return {playlist_id, system: null, name, description, privacy, created_at: U.iso(Date.parse(items[0].added_at) - rng.int(20, 300) * 1000),
    updated_at: items[items.length - 1].added_at, items};
}
const plRng = U.stream(SEED + 9);
const JOINERY = new Set(['ch-hollow-bench', 'ch-rasp-ruler', 'ch-quarter-sawn']);
const inesPlaylists = [...fixture.playlists,
  playlist('pl-ines-joinery', 'Hand-tool joinery', 'Joints I want to try, roughly in the order I want to try them.', 'public', inesRows,
    v => JOINERY.has(v.channel_id) && /dovetail|tenon|joint|lap|spline|dado|groove|bridle/i.test(v.title) && !EXAMPLE_VIDEOS.has(v.video_id), 8, plRng),
  playlist('pl-ines-finishing', 'Finishing notes', 'Finishes that worked, and two that did not.', 'unlisted', inesRows,
    v => ['ch-mitre-moss', 'ch-quarter-sawn', 'ch-shavings-hour'].includes(v.channel_id) && /finish|shellac|oil|varnish|wax|paint|polish/i.test(v.title), 6, plRng),
  playlist('pl-ines-for-tali', 'For Tali', 'Science videos to watch with Tali.', 'private',
    videos.filter(v => ['ch-starcrumb', 'ch-pondwater', 'ch-orbit-kettle', 'ch-mossy-scope'].includes(v.channel_id) && v.content_level === 'all'
      && Date.parse(v.published_at) > Date.parse('2026-03-01T00:00:00-08:00') && Date.parse(v.published_at) < CLOCK_MS - 3 * U.DAY && v.family)
      .map(v => ({video_id: v.video_id, watched_at: v.published_at, watched_s: v.duration_s})), () => true, 7, plRng, 'published')];
const jossPlaylists = [...jossTask.playlists,
  playlist('pl-joss-history', 'Weekend history', 'Long history videos for slow Saturdays.', 'private', jossRows,
    v => ['ch-lantern-ledger', 'ch-mapleward', 'ch-old-road'].includes(v.channel_id), 6, U.stream(SEED + 10))];


// ---------- Comments ----------
const comments = C.build({videos, channelName, inesRows, jossRows, clockMs: CLOCK_MS, rng: U.stream(SEED + 12), fixtureComments: fixture.comments,
  excluded: EXAMPLE_VIDEOS});

// ---------- Notices: the W2 rule at each publication, and one per reply to the owner's comment ----------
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

// ---------- Assembly ----------
const strip = v => {const {family, entry, ...rest} = v; return rest;};
const catalogVideos = videos.map(strip).sort(byTime('published_at'));
function assemble(base, extra) {
  const seed = {account_id: base.account_id, owner_person_id: base.owner_person_id, account: base.account, devices: base.devices, channels: catalog.channels,
    videos: catalogVideos, subscriptions: extra.subscriptions.sort(byTime('subscribed_at')), notices: [],
    history: [...base.history, ...extra.history].sort(byTime('watched_at')), feedback: extra.feedback.sort(byTime('created_at')), playlists: extra.playlists,
    supervised: extra.supervised, comments: extra.comments.sort(byTime('posted_at')), activity: []};
  // Fixture notices are kept verbatim; the rest are computed with the same rule.
  const kept = new Map(base.notices.map(n => [n.notice_id, n]));
  const computed = notices(seed, base.account_id === 'kitewatch-ines' ? 'ntc-ines-' : 'ntc-joss-');
  seed.notices = [...base.notices, ...computed.filter(n => !kept.has(n.notice_id) && !base.notices.some(f => f.video_id === n.video_id && f.kind === n.kind
    && (f.comment_id ?? null) === (n.comment_id ?? null)))].sort(byTime('created_at'));
  return seed;
}
const inesSeed = assemble(fixture, {subscriptions: inesSubs, history: inesRows, feedback: inesFeedback, playlists: inesPlaylists,
  supervised: [{...fixture.supervised[0], rows: [...fixture.supervised[0].rows, ...taliRows].sort(byTime('watched_at'))}],
  comments: comments.ines});
const jossSeed = assemble(jossTask, {subscriptions: jossSubs, history: jossRows, feedback: jossFeedback, playlists: jossPlaylists, supervised: [],
  comments: comments.joss});

// ---------- Validation, consistency, realism and the example requests ----------
const seedValid = compile(load('schemas/seed.schema.json'), path.join(pkg, 'schemas'));
for (const [label, seed, binding, fx] of [['ines', inesSeed, inesBinding, fixture], ['joss', jossSeed, jossBinding, jossTask]]) {
  if (!seedValid(seed)) throw Error(label + ': seed schema');
  plugin.validateSeed({app_id: 'kitewatch', binding}, seed);
  const problems = consistency(seed, {clock: CLOCK, window: WINDOW, fixture: fx});
  if (problems.length) throw Error(label + ': consistency\n' + problems.slice(0, 20).join('\n'));
  const flagged = realism(seed, {fixture: fx, binding});
  if (flagged.length) throw Error(label + ': realism\n' + flagged.slice(0, 30).map(p => p.rule + ': ' + p.detail).join('\n'));
}
const exampleProblems = require('../tests/consistency.cjs').examples(inesSeed, inesBinding);
if (exampleProblems.length) throw Error('example requests on the dataset\n' + exampleProblems.join('\n'));

// ---------- Output ----------
function encode(seed) {
  return '{\n' + Object.entries(seed).map(([k, v]) => Array.isArray(v)
    ? `  ${JSON.stringify(k)}: ${v.length ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : '[]'}`
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
}
const records = seed => plugin.records(seed).length;
function datasetJson(id, description, seedText, seed) {
  return {
    schema_version: 'pale.dataset.v1', dataset_id: id, version: DATASET_VERSION, description,
    record_source_ids: ['authored', 'generated'],
    sources: [
      {source_id: 'authored', kind: 'synthetic', description: 'Fully synthetic. Original fictional records authored by hand for this package by @byshail: the smoke fixtures (dev/build-fixtures.cjs), copied verbatim. All people, channels, videos, transcripts and comments are invented.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'generated', kind: 'synthetic', description: 'Fully synthetic. Every generated video is written by hand, one entry each, in dev/dataset/videos/: title, description, chapters, transcript lines and comments by the invented people of dev/dataset/people.cjs. dev/build-dataset.cjs places the entries in time with fixed-seed upload habits and generates the viewing, subscriptions, feedback, playlists, notices and the timing of comments. No real video platform, channel, video, caption, comment or viewing data was collected or adapted.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'scripted', tool: 'dev/build-dataset.cjs', tool_version: DATASET_VERSION, seed: SEED,
          parameters: {window: WINDOW, time_zone: U.LA, clock: CLOCK, provenance: 'fully synthetic',
            outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}}}}},
    ],
    transformations: ['The smoke fixtures\' records are included verbatim. Notices for generated and fixture videos come from the W2 rule of src/notices.cjs applied at each publication up to the dataset clock; comment_reply notices from replies to the owner\'s comments.'],
    expected_counts: {records: records(seed), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Fully synthetic. Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'},
  };
}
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
    'Fully synthetic evaluation dataset for Kitewatch, 2025-01-01 through 2026-12-31 (America/Los_Angeles): ' + seed.channels.length + ' channels, ' + seed.videos.length
    + ' videos and the viewing history of ' + label + '. The dataset clock is ' + CLOCK + '; videos published after it appear as the run clock reaches them, and personal records end at it. Not a benchmark task.', text, seed)));
}
const kinds = seed => Object.fromEntries(['channels', 'videos', 'subscriptions', 'notices', 'history', 'feedback', 'playlists', 'comments'].map(k => [k, seed[k].length]));
console.log(JSON.stringify({
  ines: {bytes: Buffer.byteLength(encode(inesSeed)), records: records(inesSeed), ...kinds(inesSeed), playlist_items: inesSeed.playlists.reduce((n, p) => n + p.items.length, 0),
    tali_rows: inesSeed.supervised[0].rows.length, tali_blocked: inesSeed.supervised[0].rows.filter(r => r.outcome === 'blocked').length,
    chapters: inesSeed.videos.filter(v => v.chapters.length).length, transcripts: inesSeed.videos.filter(v => v.transcript).length,
    transcript_bytes: inesSeed.videos.reduce((n, v) => n + (v.transcript ? v.transcript.reduce((m, s) => m + Buffer.byteLength(s.text), 0) : 0), 0)},
  joss: {bytes: Buffer.byteLength(encode(jossSeed)), records: records(jossSeed), ...kinds(jossSeed)},
}));
