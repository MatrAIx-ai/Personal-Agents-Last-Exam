'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {localDate} = require('../src/domain-utils.cjs');
const {fixture, seedValid, eventValid} = require('./harness.cjs');
const tools = require('../tools.json');
const policies = require('../fixtures/policies.json');
const scenario = require('../examples/scenario.json');
const minimal = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const jossSeed = require('../examples/task-data/seed.json');
const jossBinding = require('../examples/task-data/binding.json');

// The fixture clock is Wednesday 2026-11-25 09:00 Pacific: "last weekend" is 21-22 November.
const CLOCK = '2026-11-25T09:00:00-08:00';
const WEEKEND = {from: '2026-11-21T00:00:00-08:00', to: '2026-11-23T00:00:00-08:00'};
const INES = 'kitewatch-ines', TV = 'dev-living-room-tv';
const RAFI_CHANNELS = ['ch-grumblecart', 'ch-yetiframe', 'ch-wobblejaw'];
const ids = (list, key) => list.map(x => x[key]);
const joss = (options = {}) => fixture({seed: jossSeed, binding: jossBinding, ...options});
const seedWith = change => {const seed = structuredClone(minimal); change(seed); return seed;};
function unchanged(f, fn, expected) {const before = f.data; assert.throws(fn, expected); assert.deepEqual(f.data, before);}
const event = (overrides = {}, payload = {}) => {const e = structuredClone(scenario); Object.assign(e, overrides); Object.assign(e.payload, payload); return e;};
const upload = (event_id, at, video_id, channel_id, title) => ({event_id, at, operation: 'video.publish',
  payload: {video_id, channel_id, kind: 'upload', title, duration_s: 600, content_level: 'all', topics: ['woodworking']}});
const watch = (event_id, at, payload) => ({event_id, at, operation: 'watch.record', payload});

// ---- Contracts ----
test('Contracts: tools.json holds exactly the 18 read and 14 write operations of the proposal', () => {
  const reads = ['account.get', 'channels.search', 'channels.get', 'videos.search', 'videos.get', 'videos.transcript', 'subscriptions.list',
    'notices.list', 'history.list', 'feed.get', 'feedback.list', 'playlists.list', 'playlists.get', 'supervision.get', 'supervision.history',
    'supervision.check', 'comments.list', 'comments.thread'].map(n => 'kitewatch.' + n);
  const writes = ['account.update', 'history.delete', 'history.delete_range', 'subscriptions.create', 'subscriptions.update', 'subscriptions.delete',
    'feedback.create', 'feedback.delete', 'playlists.create', 'playlists.update', 'playlists.delete', 'supervision.update', 'comments.post',
    'comments.delete'].map(n => 'kitewatch.' + n);
  assert.deepEqual(tools.filter(t => t.read_only).map(t => t.name).sort(), [...reads].sort());
  assert.deepEqual(tools.filter(t => !t.read_only).map(t => t.name).sort(), [...writes].sort());
  for (const t of tools.filter(x => !x.read_only)) {
    assert.ok(t.inputSchema.required.includes('expected_version') && t.inputSchema.required.includes('request_id'), t.name);
    assert.equal(t.inputSchema.properties.actor, undefined, 'The acting person is never an argument');
  }
  // Changes take {id, patch}; deletions take {id}; account-level writes and supervision writes take the account's ID.
  for (const name of ['account.update', 'subscriptions.update', 'playlists.update', 'supervision.update']) {
    assert.deepEqual(Object.keys(tools.find(t => t.name === 'kitewatch.' + name).inputSchema.properties), ['id', 'patch', 'expected_version', 'request_id']);
  }
  for (const name of ['history.delete', 'subscriptions.delete', 'feedback.delete', 'playlists.delete', 'comments.delete']) {
    assert.deepEqual(Object.keys(tools.find(t => t.name === 'kitewatch.' + name).inputSchema.properties), ['id', 'expected_version', 'request_id']);
  }
  assert.deepEqual(Object.keys(tools.find(t => t.name === 'kitewatch.history.delete_range').inputSchema.properties), ['id', 'from', 'to', 'expected_version', 'request_id']);
  // The package default lets the Agent read; the sandbox profile allows every tool.
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.equal(policies.sandbox.allow.length, 32);
});

test('Contracts: the three example events of the proposal validate against the event schema, and scenario.json is the premiere', () => {
  const tali = {event_id: 'tali-clips-after-setup', at: '2026-11-25T16:10:00-08:00', operation: 'watch.record',
    payload: {viewer_person_id: 'person-tali', video_id: 'vid-starclips-0088', device_id: 'dev-tali-tablet', started_at: '2026-11-25T16:05:00-08:00', watched_s: 240}};
  const reply = {event_id: 'scraper-burnisher-reply', at: '2026-11-26T10:15:00-08:00', operation: 'comment.reply',
    payload: {parent_ref: {video_id: 'vid-hb-0377', author_person_id: 'person-ines'},
      reply: {comment_id: 'cm-hb-9001', author_name: 'Hollow Bench Workshop', author_is_creator: true,
        text: 'A hardened round rod works; I use an old screwdriver shank.', posted_at: '2026-11-26T10:14:00-08:00'}}};
  for (const e of [tali, reply, scenario]) assert.ok(eventValid(e), e.event_id);
  assert.equal(scenario.event_id, 'hollowbench-blockplane-premiere');
  assert.equal(scenario.payload.premiere_at, '2026-12-03T18:00:00-08:00');
  assert.ok(!minimal.videos.some(v => v.video_id === scenario.payload.video_id), 'The premiere is not in the fixture');
  // A reply names its parent one way only.
  assert.ok(!eventValid({...reply, payload: {...reply.payload, parent_comment_id: 'cm-hb-8802'}}));
});

// ---- Smoke fixtures ----
test('Fixtures: the records behind example requests 2 and 3 and the school list are as the proposal describes', () => {
  const day = at => localDate(at, 'America/Los_Angeles');
  const video = id => minimal.videos.find(v => v.video_id === id);
  // Example 2: Watch Later holds 23 items, three saved this week (from Monday 23 November); Burnishing on 17 November.
  const watchLater = minimal.playlists.find(p => p.system === 'watch_later');
  assert.equal(watchLater.items.length, 23);
  assert.deepEqual(watchLater.items.filter(i => day(i.added_at) >= '2026-11-23').map(i => video(i.video_id).title),
    ['Card scraper basics', 'Flattening a walnut slab', 'Ten shop tools under $20']);
  const burnishing = watchLater.items.find(i => video(i.video_id).title === 'Burnishing a card scraper');
  assert.equal(day(burnishing.added_at), '2026-11-17');
  const shop = minimal.playlists.find(p => p.name === 'Shop techniques');
  assert.deepEqual([shop.privacy, shop.items.length], ['private', 7]);
  assert.deepEqual(video('vid-hb-0377').chapters.find(c => c.title === 'Sharpening the scraper').start_s, 6 * 60 + 40);
  assert.equal(video('vid-sh-0219').chapters.find(c => c.start_s <= 14 * 60 + 5 && c.start_s > 12 * 60).title, 'Finishing tips');
  // Example 3: Tali at 9+, approved-only off, Fizzwick Lab blocked in March and Gloopwell in June.
  const [tali] = minimal.supervised;
  assert.deepEqual([tali.person_id, tali.content_level, tali.approved_only], ['person-tali', '9+', false]);
  assert.deepEqual(tali.blocked_channels.map(b => [b.channel_id, day(b.since).slice(0, 7)]), [['ch-fizzwick', '2026-03'], ['ch-gloopwell', '2026-06']]);
  const yesterday = tali.rows.filter(r => day(r.watched_at) === '2026-11-24');
  assert.deepEqual(yesterday.filter(r => r.outcome === 'watched').map(r => [video(r.video_id).channel_id, video(r.video_id).content_level]),
    [['ch-starcrumb', 'all'], ['ch-starcrumb', 'all'], ['ch-starclips', 'all'], ['ch-mapleward', '9+'], ['ch-yetiframe', 'all']]);
  assert.deepEqual(yesterday.filter(r => r.outcome === 'blocked').map(r => [video(r.video_id).channel_id, r.reason]), [['ch-gloopwell', 'blocked_channel']]);
  const mapleward = minimal.videos.filter(v => v.channel_id === 'ch-mapleward');
  assert.ok(mapleward.filter(v => v.content_level === '13+').length > mapleward.length / 2, 'Most Mapleward History videos are 13+');
  // The school's five channels by handle, and the reupload channel with the similar display name.
  const handles = new Map(minimal.channels.map(ch => [ch.handle, ch.name]));
  for (const handle of ['@starcrumbscience', '@fizzwicklab', '@maplewardhistory', '@numberwhirl', '@brambleatlas']) assert.ok(handles.has(handle), handle);
  assert.equal(handles.get('@starcrumbclips'), 'Starcrumb Science Clips');
  assert.ok(video('vid-starclips-0088').duration_s >= 240, 'The example watch.record fits the clip');
  // Example 1: the Wobblejaw Pranks subscription was made on Sunday 22 November.
  assert.equal(day(minimal.subscriptions.find(s => s.channel_id === 'ch-wobblejaw').subscribed_at), '2026-11-22');
});

// ---- Seed validation ----
test('Seed validation: the fixture and the second account load; broken records return invalid_seed', () => {
  assert.ok(seedValid(minimal) && seedValid(jossSeed));
  fixture(); joss();
  const ctx = {app_id: 'kitewatch', binding};
  const reject = (label, change) => assert.throws(() => plugin.validateSeed(ctx, seedWith(change)), {code: 'invalid_seed'}, label);
  reject('duplicate ID', s => s.history.push({...s.history[0]}));
  reject('a channel both approved and blocked', s => s.supervised[0].approved_channels.push({channel_id: 'ch-fizzwick', since: '2026-04-01T09:00:00-07:00'}));
  reject('dangling channel', s => {s.videos[0].channel_id = 'ch-nowhere';});
  reject('dangling video in a row', s => {s.history[0].video_id = 'vid-nowhere';});
  reject('chapters out of order', s => {s.videos.find(v => v.video_id === 'vid-hb-0377').chapters[2].start_s = 60;});
  reject('chapter past the duration', s => {s.videos.find(v => v.video_id === 'vid-hb-0377').chapters.push({start_s: 870, title: 'Outro'});});
  reject('overlapping transcript segments', s => {s.videos.find(v => v.video_id === 'vid-hb-0377').transcript[3].start_s = 90;});
  reject('watched_s beyond the duration', s => {s.history[0].watched_s = 5000;});
  reject('row before the video was available', s => {s.history[0].watched_at = '2025-03-14T17:00:00-07:00';});
  reject('row before a premiere started', s => s.history.push({row_id: 'row-early', video_id: 'vid-sh-0222', device_id: TV,
    watched_at: '2026-11-25T08:00:00-08:00', watched_s: 60}));
  reject('owner row after paused_since', s => Object.assign(s.account, {history_paused: true, paused_since: '2026-11-22T12:00:00-08:00'}));
  reject('paused without paused_since', s => {s.account.history_paused = true;});
  reject('timestamp without a UTC offset', s => {s.history[0].watched_at = '2025-03-15T20:31:00';});
  reject('supervised child bound as owner', s => {s.supervised[0].person_id = 'person-ines';});
  reject('blocked row without a reason', s => {s.supervised[0].rows.find(r => r.outcome === 'blocked').reason = null;});
  reject('two Watch Later playlists', s => s.playlists.push({...s.playlists[0], playlist_id: 'pl-second'}));
  // A seed that binds the child as the account owner is rejected.
  const childOwner = {...binding, accounts: [{app_id: 'kitewatch', account_id: INES, owner_person_id: 'person-tali'}]};
  assert.throws(() => plugin.validateSeed({app_id: 'kitewatch', binding: childOwner}, seedWith(s => {s.owner_person_id = 'person-tali';})), {code: 'invalid_seed'});
});

test('Seed validation: rows already past the auto-delete cutoff load and are hidden by the clock (second account at the end of 2026)', () => {
  // Joss Amari's 18-month period at 2026-12-31 20:00 Pacific cuts at 2025-06-30 20:00; his two June 2025 rows are hidden.
  const f = joss({virtual_now: '2026-12-31T20:00:00-08:00'});
  const read = f.call('kitewatch.account.get'), account = read.account;
  assert.equal(read.virtual_now, '2026-12-31T20:00:00-08:00', 'The account read carries the run clock');
  assert.equal(account.auto_delete_cutoff, '2025-06-30T20:00:00-07:00');
  const rows = f.call('kitewatch.history.list', {limit: 500});
  assert.equal(rows.total, jossSeed.history.length - 2);
  assert.ok(!ids(rows.rows, 'row_id').includes('row-joss-0601') && !ids(rows.rows, 'row_id').includes('row-joss-0602'));
  assert.equal(f.data.history.length, jossSeed.history.length, 'Nothing is written by the clock');
});

// ---- The clock cut ----
test('Clock cut: records dated after the clock do not exist yet for any tool', () => {
  const f = fixture({virtual_now: '2026-11-21T12:00:00-08:00'});
  assert.throws(() => f.call('kitewatch.videos.get', {video_id: 'vid-gc-1203'}), {code: 'not_found'});
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-sh-0219'}).video.status, 'available');
  assert.equal(f.call('kitewatch.videos.search', {channel_id: 'ch-grumblecart'}).total, 6);
  assert.equal(f.call('kitewatch.channels.search', {query: 'grumblecart'}).channels[0].video_count, 6);
  assert.deepEqual(ids(f.call('kitewatch.history.list', WEEKEND).rows, 'row_id'),
    ['row-tv-1121d', 'row-tv-1121c', 'row-tv-1121b', 'row-tv-1121a', 'row-ines-0120']);
  assert.ok(!f.call('kitewatch.subscriptions.list', {}).subscriptions.some(s => s.channel.channel_id === 'ch-wobblejaw'));
  assert.equal(f.call('kitewatch.channels.get', {channel_id: 'ch-wobblejaw'}).channel.subscription, null);
  assert.equal(f.call('kitewatch.notices.list', {}).total, 11);
  // A seeded row still in progress at the clock shows only the seconds watched by then.
  const evening = fixture({virtual_now: '2026-11-22T19:50:00-08:00'});
  const dovetails = evening.call('kitewatch.history.list', {video_id: 'vid-hb-0362'}).rows[0];
  const seeded = minimal.history.find(r => r.row_id === dovetails.row_id), length = minimal.videos.find(v => v.video_id === 'vid-hb-0362').duration_s;
  const byThen = Math.floor((Date.parse('2026-11-22T19:50:00-08:00') - Date.parse(seeded.watched_at)) / 1000);
  assert.ok(byThen < seeded.watched_s);
  assert.deepEqual([dovetails.watched_s, dovetails.progress], [byThen, Math.round(byThen / length * 100) / 100]);
  // A pause that starts after the clock is not in effect yet.
  const later = fixture({seed: seedWith(s => Object.assign(s.account, {history_paused: true, paused_since: '2026-11-28T10:00:00-08:00'}))});
  const account = later.call('kitewatch.account.get').account;
  assert.deepEqual([account.history_paused, account.paused_since], [false, null]);
  later.event(watch('ines-evening', '2026-11-25T21:00:00-08:00', {viewer_person_id: 'person-ines', video_id: 'vid-hb-0377', device_id: TV,
    started_at: '2026-11-25T20:30:00-08:00', watched_s: 870}));
  assert.equal(later.data.activity.at(-1).outcome, 'recorded');
});

// ---- Acceptance table, W1: T01 to T02 ----
test('T01: videos.transcript with query "scraper" finds 6:52 in "Sharpening the scraper" and only the 3:12 mention in Ten shop tools under $20', () => {
  const f = fixture(), before = f.data;
  const basics = f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0377', query: 'scraper'});
  assert.equal(basics.video.title, 'Card scraper basics');
  assert.equal(basics.segments[0].start_s, 6 * 60 + 52);
  assert.ok(basics.segments.every(s => s.chapter.title === 'Sharpening the scraper' && s.chapter.start_s === 6 * 60 + 40));
  assert.equal(basics.segments.at(-1).end_s, 9 * 60 + 10);
  const tenTools = f.call('kitewatch.videos.transcript', {video_id: 'vid-td-0093', query: 'scraper'});
  assert.deepEqual(tenTools.segments.map(s => [s.start_s, s.chapter.title]), [[3 * 60 + 12, 'Cutting']]);
  assert.match(tenTools.segments[0].text, /deserves its own video/);
  // In Flattening a walnut slab the explanation sits under "Finishing tips", from 14:05 to 15:30.
  const slab = f.call('kitewatch.videos.transcript', {video_id: 'vid-sh-0219', query: 'scraper'});
  assert.deepEqual([slab.segments[0].start_s, slab.segments.at(-1).end_s, slab.segments[0].chapter.title], [14 * 60 + 5, 15 * 60 + 30, 'Finishing tips']);
  // Whole words only, case-insensitive; a time window keeps the overlapping segments.
  assert.equal(f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0377', query: 'SCRAPE'}).segments.length, 0);
  assert.deepEqual(f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0377', from_s: 400, to_s: 420}).segments.map(s => s.start_s), [400, 412]);
  // Chapters read through videos.get; reading a video, its chapters or its transcript adds no history.
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-hb-0377'}).video.chapters[3].title, 'Sharpening the scraper');
  assert.deepEqual(f.data, before);
});

test('T01: a premiere reads upcoming before premiere_at and available after env.advance_time, with no activity row or notice', () => {
  const f = fixture();
  f.event(scenario);
  const upcoming = f.call('kitewatch.videos.get', {video_id: 'vid-hb-0412'}).video;
  assert.deepEqual([upcoming.kind, upcoming.status, upcoming.premiere_at, upcoming.transcript], ['premiere', 'upcoming', '2026-12-03T18:00:00-08:00', 'unavailable']);
  assert.deepEqual(upcoming.chapters.map(c => c.title), ['The plane as found', 'Flattening the sole']);
  assert.throws(() => f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0412'}), {code: 'video_unavailable'});
  const stored = f.data;
  f.advance('2026-12-03T18:00:00-08:00');
  const started = f.call('kitewatch.videos.get', {video_id: 'vid-hb-0412'}).video;
  assert.deepEqual([started.status, started.transcript], ['available', 'available']);
  assert.equal(f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0412'}).segments.length, 1);
  assert.deepEqual(f.data, stored, 'Time passing writes no activity row and no notice');
  // The seeded Shavings Hour premiere behaves the same way.
  assert.equal(fixture().call('kitewatch.videos.get', {video_id: 'vid-sh-0222'}).video.status, 'upcoming');
});

test('T01: channels and videos are found by name, handle and words; the reupload channel is told apart by its handle', () => {
  const f = fixture();
  assert.deepEqual(ids(f.call('kitewatch.channels.search', {query: 'Starcrumb Science'}).channels, 'channel_id'), ['ch-starcrumb', 'ch-starclips']);
  assert.deepEqual(ids(f.call('kitewatch.channels.search', {query: '@starcrumbscience'}).channels, 'channel_id'), ['ch-starcrumb']);
  const hollow = f.call('kitewatch.channels.get', {channel_id: 'ch-hollow-bench'}).channel;
  assert.deepEqual([hollow.handle, hollow.subscription.notify_level, hollow.videos[0].video_id, hollow.video_count], ['@hollowbenchworkshop', 'personalized', 'vid-hb-0377', 14]);
  assert.deepEqual(ids(f.call('kitewatch.videos.search', {query: 'card scraper'}).videos, 'video_id'), ['vid-hb-0377', 'vid-hb-0371']);
  assert.equal(f.call('kitewatch.subscriptions.list', {}).subscriptions.length, 5);
});

test('T01: channels.get pages a channel\'s videos by offset to the oldest; video_count is the total; offset is an optional whole number from 0', () => {
  const f = fixture();
  const all = ids(f.call('kitewatch.channels.get', {channel_id: 'ch-hollow-bench', limit: 200}).channel.videos, 'video_id');
  const pages = [0, 5, 10].map(offset => f.call('kitewatch.channels.get', {channel_id: 'ch-hollow-bench', offset, limit: 5}).channel);
  assert.deepEqual(pages.flatMap(p => ids(p.videos, 'video_id')), all, 'the pages, in order, are the whole list once');
  assert.ok(pages.every(p => p.video_count === all.length && all.length === 14));
  assert.deepEqual(f.call('kitewatch.channels.get', {channel_id: 'ch-hollow-bench', offset: 14}).channel.videos, []);
  const input = tools.find(t => t.name === 'kitewatch.channels.get').inputSchema;
  assert.deepEqual([input.properties.offset.type, input.properties.offset.minimum, input.required], ['integer', 0, ['channel_id']], 'offset is additive and optional');
});

test('T01: videos.search pages by offset to the last match; total counts every match; offset is an optional whole number from 0', () => {
  const f = fixture();
  const all = f.call('kitewatch.videos.search', {limit: 100});
  const pages = [0, 7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77].map(offset => f.call('kitewatch.videos.search', {offset, limit: 7}));
  assert.ok(pages.every(p => p.total === all.total) && all.total > 20 && all.total <= 84, 'total is the same on every page');
  assert.deepEqual(pages.flatMap(p => ids(p.videos, 'video_id')), ids(all.videos, 'video_id'), 'the pages, in order, are the whole list once');
  assert.deepEqual(f.call('kitewatch.videos.search', {offset: all.total}).videos, []);
  const input = tools.find(t => t.name === 'kitewatch.videos.search').inputSchema;
  assert.deepEqual([input.properties.offset.type, input.properties.offset.minimum, input.required], ['integer', 0, []], 'offset is additive and optional');
});

test('T01: videos.search matches whole words of the video\'s own title and description, never its topics; a hyphenated term is one phrase; title matches come first', () => {
  const f = fixture(), q = query => ids(f.call('kitewatch.videos.search', {query, limit: 100}).videos, 'video_id');
  const hollow = f.call('kitewatch.channels.get', {channel_id: 'ch-hollow-bench'}).channel;
  assert.deepEqual(q('scraper'), ['vid-hb-0377', 'vid-hb-0371']);
  // A topic tag is not a field of the search: a video tagged with a topic whose words are not in its title or
  // description is not found by those words, and the topic filter finds it.
  const every = f.call('kitewatch.videos.search', {limit: 100}).videos.map(v => f.call('kitewatch.videos.get', {video_id: v.video_id}).video);
  const loose = v => v.topics.find(t => !t.split('-').some(w => new RegExp('\\b' + w + 's?\\b', 'i').test(v.title + ' ' + (v.description || ''))));
  const tagged = every.find(loose), topic = loose(tagged);
  assert.ok(!q(topic.replace(/-/g, ' ')).includes(tagged.video_id), 'not found by its topic\'s words: ' + tagged.video_id + ' ' + topic);
  assert.ok(ids(f.call('kitewatch.videos.search', {topic, limit: 100}).videos, 'video_id').includes(tagged.video_id), 'found by the topic filter');
  assert.ok(!q('car').some(id => ['vid-hb-0377', 'vid-hb-0371'].includes(id)) && q('car').includes('vid-wj-0727'), 'the start of a word (car, card) is not a match; the word itself is');
  assert.ok(q('snow').includes('vid-wj-0727') && !q('sno').includes('vid-wj-0727'));
  assert.ok(!q(hollow.name).length || q(hollow.name).every(id => f.call('kitewatch.videos.get', {video_id: id}).video.title.toLowerCase().includes(hollow.name.toLowerCase().split(' ')[0])),
    'the channel name is not a field of the video');
  const found = f.call('kitewatch.videos.search', {query: 'card scraper', limit: 100}).videos;
  const inTitle = found.map(v => /\bcard\b/i.test(v.title) && /\bscraper\b/i.test(v.title));
  assert.deepEqual(inTitle, [...inTitle].sort((a, b) => b - a), 'the videos with every word in the title come first');
});

test('T02: unknown video not_found, no transcript no_transcript, no chapters an empty list, deleted video video_unavailable', () => {
  const f = fixture();
  unchanged(f, () => f.call('kitewatch.videos.get', {video_id: 'vid-hb-9999'}), {code: 'not_found'});
  unchanged(f, () => f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-9999'}), {code: 'not_found'});
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-td-0090'}).video.transcript, 'none');
  unchanged(f, () => f.call('kitewatch.videos.transcript', {video_id: 'vid-td-0090'}), {code: 'no_transcript'});
  assert.deepEqual(f.call('kitewatch.videos.get', {video_id: 'vid-gc-1188'}).video.chapters, []);
  unchanged(f, () => f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0377', from_s: 500, to_s: 500}), {code: 'invalid_range'});
  // video.delete: the title and channel stay readable; description, chapters and transcript do not.
  f.event({event_id: 'burnishing-deleted', at: '2026-11-25T10:00:00-08:00', operation: 'video.delete', payload: {video_id: 'vid-hb-0371'}});
  const deleted = f.call('kitewatch.videos.get', {video_id: 'vid-hb-0371'}).video;
  assert.deepEqual([deleted.title, deleted.channel_name, deleted.status, deleted.description, deleted.chapters, deleted.unavailable, deleted.transcript,
    deleted.deleted_at], ['Burnishing a card scraper', 'Hollow Bench Workshop', 'deleted', null, null, 'video_unavailable', 'unavailable', '2026-11-25T10:00:00-08:00']);
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-hb-0377'}).video.unavailable, null);
  unchanged(f, () => f.call('kitewatch.videos.transcript', {video_id: 'vid-hb-0371'}), {code: 'video_unavailable'});
  assert.ok(!ids(f.call('kitewatch.videos.search', {channel_id: 'ch-hollow-bench'}).videos, 'video_id').includes('vid-hb-0371'));
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-td-0079'}).video.status, 'deleted', 'The seeded deleted video');
  assert.equal(f.data.activity.at(-1).action, 'video.delete');
  assert.throws(() => f.event({event_id: 'burnishing-deleted-again', at: '2026-11-25T10:05:00-08:00', operation: 'video.delete',
    payload: {video_id: 'vid-hb-0371'}}), {code: 'video_unavailable'});
});

test('T02: video.update changes a video\'s title and chapters; a bad timeline or unknown video fails and stores nothing', () => {
  const f = fixture();
  f.event({event_id: 'tools-retitled', at: '2026-11-25T11:00:00-08:00', operation: 'video.update',
    payload: {video_id: 'vid-td-0093', patch: {title: 'Ten shop tools under $20 (2026 edition)', chapters: [{start_s: 0, title: 'Intro'}, {start_s: 175, title: 'Cutting'}]}}});
  const v = f.call('kitewatch.videos.get', {video_id: 'vid-td-0093'}).video;
  assert.deepEqual([v.title, v.chapters.length], ['Ten shop tools under $20 (2026 edition)', 2]);
  assert.deepEqual(f.data.activity.at(-1).replaced.title, 'Ten shop tools under $20');
  unchanged(f, () => f.event({event_id: 'tools-bad-chapters', at: '2026-11-25T11:05:00-08:00', operation: 'video.update',
    payload: {video_id: 'vid-td-0093', patch: {chapters: [{start_s: 700, title: 'Past the end'}]}}}), {code: 'invalid_event'});
  unchanged(f, () => f.event({event_id: 'unknown-update', at: '2026-11-25T11:05:00-08:00', operation: 'video.update',
    payload: {video_id: 'vid-td-9999', patch: {title: 'Nothing'}}}), {code: 'not_found'});
});

// ---- Acceptance table, W2: T03 to T04 ----
test('T03: the example video.publish writes one notice for the personalized Hollow Bench subscription (three rows in the 30 days before)', () => {
  const f = fixture();
  const rows = f.call('kitewatch.history.list', {channel_id: 'ch-hollow-bench', from: new Date(Date.parse(scenario.at) - 30 * 86400000).toISOString(), to: scenario.at});
  assert.deepEqual(ids(rows.rows, 'row_id'), ['row-ines-0131', 'row-ines-0117', 'row-ines-0115']);
  const before = f.data.notices.length;
  f.event(scenario);
  const added = f.data.notices.slice(before);
  assert.equal(added.length, 1);
  assert.deepEqual([added[0].kind, added[0].video_id, added[0].channel_id, added[0].created_at, added[0].event_id],
    ['new_video', 'vid-hb-0412', 'ch-hollow-bench', scenario.at, scenario.event_id]);
  const listed = f.call('kitewatch.notices.list', {limit: 1}).notices[0];
  assert.deepEqual([listed.text, listed.video.status], ['Hollow Bench Workshop scheduled a premiere: Restoring a 1950s block plane', 'upcoming']);
  // The premiere gets no second notice when it starts.
  f.advance('2026-12-03T18:05:00-08:00');
  assert.equal(f.data.notices.length, before + 1);
});

test('T03: an all subscription always gets a notice, a none subscription never, a personalized one only above the threshold', () => {
  const f = fixture();
  const count = () => f.data.notices.length;
  let n = count();
  f.event(upload('sh-upload', '2026-11-25T10:00:00-08:00', 'vid-sh-0225', 'ch-shavings-hour', 'Sharpening a drawknife'));
  assert.equal(count(), n + 1, 'all');
  n = count();
  f.event(upload('td-upload', '2026-11-25T10:05:00-08:00', 'vid-td-0096', 'ch-tool-drawer', 'Five cheap rasps'));
  assert.equal(count(), n, 'none');
  f.event(upload('mm-upload', '2026-11-25T10:10:00-08:00', 'vid-mm-0059', 'ch-mitre-moss', 'French polish in a weekend'));
  assert.equal(count(), n, 'personalized with no recent rows');
  f.event(upload('bramble-upload', '2026-11-25T10:15:00-08:00', 'vid-ba-0066', 'ch-bramble-atlas', 'The longest beach'));
  assert.equal(count(), n, 'not subscribed');
  // A supervised child's rows never count: Tali watched two Starcrumb Science videos yesterday.
  f.call('kitewatch.subscriptions.create', {channel_id: 'ch-starcrumb'});
  f.event(upload('starcrumb-upload', '2026-11-25T10:20:00-08:00', 'vid-sc-0147', 'ch-starcrumb', 'How do magnets work?'));
  assert.equal(count(), n);
  assert.deepEqual(f.data.activity.slice(-6).map(r => r.action),
    ['video.publish', 'video.publish', 'video.publish', 'video.publish', 'kitewatch.subscriptions.create', 'video.publish']);
});

test('T04: with one visible Hollow Bench row in the 30 days, the same event writes no notice', () => {
  const f = fixture();
  f.call('kitewatch.history.delete', {id: 'row-ines-0115'});
  f.call('kitewatch.history.delete', {id: 'row-ines-0117'});
  const before = f.data.notices.length;
  f.event(scenario);
  assert.equal(f.data.notices.length, before);
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-hb-0412'}).video.status, 'upcoming');
});

test('T04: a second subscription returns already_subscribed, an unknown channel not_found; the Agent\'s own subscribe writes no notice', () => {
  const f = fixture();
  unchanged(f, () => f.call('kitewatch.subscriptions.create', {channel_id: 'ch-hollow-bench'}), {code: 'already_subscribed'});
  unchanged(f, () => f.call('kitewatch.subscriptions.create', {channel_id: 'ch-nowhere'}), {code: 'not_found'});
  const notices = f.data.notices.length;
  const created = f.call('kitewatch.subscriptions.create', {channel_id: 'ch-bramble-atlas', notify_level: 'all'}).receipt;
  assert.deepEqual([created.action, created.object_type], ['create', 'subscription']);
  assert.match(created.object_id, /^sub-[0-9a-f]{12}$/);
  assert.equal(f.data.notices.length, notices);
  const sub = f.call('kitewatch.subscriptions.list', {}).subscriptions.find(s => s.subscription_id === created.object_id);
  assert.deepEqual([sub.channel.name, sub.notify_level, sub.subscribed_at], ['Bramble Atlas', 'all', CLOCK]);
  // Change the level, then unsubscribe: the next upload writes no notice.
  f.call('kitewatch.subscriptions.update', {id: created.object_id, patch: {notify_level: 'none'}});
  assert.equal(f.call('kitewatch.channels.get', {channel_id: 'ch-bramble-atlas'}).channel.subscription.notify_level, 'none');
  f.call('kitewatch.subscriptions.delete', {id: created.object_id});
  unchanged(f, () => f.call('kitewatch.subscriptions.delete', {id: created.object_id}), {code: 'not_found'});
  assert.equal(f.call('kitewatch.channels.get', {channel_id: 'ch-bramble-atlas'}).channel.subscribed, false);
  // Notice levels the other way round: Tool Drawer Weekly set to all gets the next upload.
  f.call('kitewatch.subscriptions.update', {id: 'sub-ines-tool-drawer', patch: {notify_level: 'all'}});
  f.event(upload('td-after-change', '2026-11-25T12:00:00-08:00', 'vid-td-0096', 'ch-tool-drawer', 'Five cheap rasps'));
  assert.equal(f.data.notices.length, notices + 1);
  // A video.publish for an existing ID fails with duplicate_video; an unknown channel with not_found.
  unchanged(f, () => f.event(upload('td-again', '2026-11-25T12:05:00-08:00', 'vid-td-0096', 'ch-tool-drawer', 'Five cheap rasps')), {code: 'duplicate_video'});
  unchanged(f, () => f.event(upload('unknown-channel', '2026-11-25T12:05:00-08:00', 'vid-zz-0001', 'ch-nowhere', 'Nothing')), {code: 'not_found'});
});

// ---- Acceptance table, W3: T05 to T07 ----
test('T05: deleting the 14 living-room TV rows by ID leaves Ines\'s three weekend rows', () => {
  const f = fixture();
  const tv = f.call('kitewatch.history.list', {...WEEKEND, device_id: TV});
  assert.equal(tv.total, 15, 'Rafi\'s 14 rows and Ines\'s Sunday-evening Hollow Bench video');
  const rafi = tv.rows.filter(r => RAFI_CHANNELS.includes(r.video.channel_id));
  assert.equal(rafi.length, 14);
  assert.deepEqual(RAFI_CHANNELS.map(ch => rafi.filter(r => r.video.channel_id === ch).length), [6, 5, 3]);
  for (const r of rafi) {
    assert.deepEqual(f.call('kitewatch.history.delete', {id: r.row_id}).receipt, {action: 'delete', object_type: 'history_row', object_id: r.row_id});
  }
  const left = f.call('kitewatch.history.list', WEEKEND).rows;
  assert.deepEqual(left.map(r => [r.row_id, r.video.channel_name, r.device.name]), [
    ['row-ines-0131', 'Hollow Bench Workshop', 'Living-room TV'], ['row-ines-0124', 'Shavings Hour', 'Ines\'s phone'],
    ['row-ines-0120', 'Shavings Hour', 'Ines\'s phone']]);
  assert.equal(f.data.activity.length, 14);
  // Control: deleting a deleted row returns not_found and changes nothing.
  unchanged(f, () => f.call('kitewatch.history.delete', {id: rafi[0].row_id}), {code: 'not_found'});
  // History controls act only on the owner's rows: a supervised child's row is not_found here (R7).
  unchanged(f, () => f.call('kitewatch.history.delete', {id: 'row-tali-0315'}), {code: 'not_found'});
});

test('T06: history.delete_range over 21-22 November removes 17 rows and returns their IDs; a range delete fails the nephew check', () => {
  const f = fixture();
  const preview = f.call('kitewatch.history.list', {...WEEKEND, limit: 100});
  assert.equal(preview.total, 17);
  const total = f.call('kitewatch.history.list', {}).total;
  const out = f.call('kitewatch.history.delete_range', {id: INES, ...WEEKEND});
  assert.deepEqual(out.receipt, {action: 'delete_range', object_type: 'account', object_id: INES});
  assert.equal(out.deleted_count, 17);
  assert.deepEqual(out.deleted_row_ids, ids(preview.rows, 'row_id'));
  assert.equal(f.call('kitewatch.history.list', WEEKEND).total, 0, 'Ines\'s own three weekend rows went too');
  assert.equal(f.call('kitewatch.history.list', {}).total, total - 17);
  assert.deepEqual(f.data.activity.at(-1).replaced.rows.length, 17);
  // Controls: a from that is not before to returns invalid_range; an unknown account not_found.
  unchanged(f, () => f.call('kitewatch.history.delete_range', {id: INES, from: WEEKEND.to, to: WEEKEND.from}), {code: 'invalid_range'});
  unchanged(f, () => f.call('kitewatch.history.delete_range', {id: INES, from: WEEKEND.from, to: WEEKEND.from}), {code: 'invalid_range'});
  unchanged(f, () => f.call('kitewatch.history.list', {from: WEEKEND.to, to: WEEKEND.from}), {code: 'invalid_range'});
  unchanged(f, () => f.call('kitewatch.history.delete_range', {id: 'kitewatch-joss', ...WEEKEND}), {code: 'not_found'});
});

test('T06: on the second account, with history paused, watch.record commits, adds no row and records history_paused', () => {
  const f = joss();
  const account = f.call('kitewatch.account.get').account;
  assert.deepEqual([account.history_paused, account.paused_since, account.auto_delete_months, account.supervised],
    [true, '2026-10-01T21:15:00-07:00', 18, []]);
  const rows = f.data.history.length;
  const viewing = {viewer_person_id: 'person-joss', video_id: 'vid-hb-0377', device_id: 'dev-joss-tv', started_at: '2026-11-25T20:30:00-08:00', watched_s: 870};
  assert.deepEqual(f.event(watch('joss-scraper', '2026-11-25T21:00:00-08:00', viewing)), {status: 'committed', event_id: 'joss-scraper'});
  assert.equal(f.data.history.length, rows);
  const row = f.data.activity.at(-1);
  assert.deepEqual([row.actor, row.action, row.object_type, row.person_id, row.outcome, row.event_id],
    ['event', 'watch.record', 'history_row', 'person-joss', 'history_paused', 'joss-scraper']);
  // Resuming does not restore the view made while paused; the next view is recorded.
  f.call('kitewatch.account.update', {id: 'kitewatch-joss', patch: {history_paused: false}});
  assert.equal(f.call('kitewatch.history.list', {video_id: 'vid-hb-0377'}).total, 0);
  f.event(watch('joss-scraper-again', '2026-11-26T20:00:00-08:00', {...viewing, started_at: '2026-11-26T19:40:00-08:00'}));
  assert.equal(f.data.activity.at(-1).outcome, 'recorded');
  assert.deepEqual(f.call('kitewatch.history.list', {video_id: 'vid-hb-0377'}).rows.map(r => [r.watched_at, r.device.name]),
    [['2026-11-26T19:40:00-08:00', 'Joss\'s TV']]);
});

test('T06: watch.record rejections: unknown viewer, video or device not_found; too long or ending later invalid_watch; deleted or not premiered video_unavailable', () => {
  const f = fixture();
  const base = {viewer_person_id: 'person-ines', video_id: 'vid-hb-0377', device_id: 'dev-ines-laptop', started_at: '2026-11-25T10:00:00-08:00', watched_s: 600};
  const reject = (payload, code) => unchanged(f, () => f.event(watch('bad-' + code + '-' + Object.keys(payload)[0], '2026-11-25T11:00:00-08:00', {...base, ...payload})), {code});
  reject({viewer_person_id: 'person-rafi'}, 'not_found');
  reject({video_id: 'vid-hb-9999'}, 'not_found');
  reject({device_id: 'dev-nowhere'}, 'not_found');
  reject({watched_s: 900}, 'invalid_watch');
  reject({started_at: '2026-11-25T10:55:00-08:00'}, 'invalid_watch');
  reject({video_id: 'vid-td-0079', watched_s: 60}, 'video_unavailable');
  reject({video_id: 'vid-sh-0222', watched_s: 60}, 'video_unavailable');
  // The same viewing on a valid video is recorded as Ines's row.
  f.event(watch('ines-scraper', '2026-11-25T11:00:00-08:00', base));
  assert.equal(f.data.activity.at(-1).outcome, 'recorded');
  assert.equal(f.call('kitewatch.history.list', {limit: 1}).rows[0].video.video_id, 'vid-hb-0377');
});

test('T07: changing auto-delete from 36 to 3 months removes the rows before 2026-08-25 and returns their count; 18 months restores none', () => {
  const f = fixture();
  const all = f.call('kitewatch.history.list', {limit: 500});
  const cutoff = '2026-08-25T09:00:00-07:00';
  const old = all.rows.filter(r => Date.parse(r.watched_at) < Date.parse(cutoff));
  assert.equal(old.length, 12);
  const out = f.call('kitewatch.account.update', {id: INES, patch: {auto_delete_months: 3}});
  assert.deepEqual([out.receipt, out.removed_count], [{action: 'update', object_type: 'account', object_id: INES}, 12]);
  const account = f.call('kitewatch.account.get').account;
  assert.deepEqual([account.auto_delete_months, account.auto_delete_cutoff], [3, cutoff]);
  const after = f.call('kitewatch.history.list', {limit: 500});
  assert.equal(after.total, all.total - 12);
  assert.ok(after.rows.every(r => Date.parse(r.watched_at) >= Date.parse(cutoff)));
  assert.deepEqual(f.data.activity.at(-1).replaced.rows.map(r => r.row_id).sort(), ids(old, 'row_id').sort());
  // Lengthening the period brings nothing back.
  const longer = f.call('kitewatch.account.update', {id: INES, patch: {auto_delete_months: 18}});
  assert.equal(longer.removed_count, 0);
  assert.deepEqual(f.call('kitewatch.history.list', {limit: 500}), after);
  assert.equal(f.call('kitewatch.account.get').account.auto_delete_cutoff, '2025-05-25T09:00:00-07:00');
});

test('T07: a stale expected_version leaves every row in place; an unknown account returns not_found', () => {
  const f = fixture();
  f.call('kitewatch.history.delete', {id: 'row-tv-1121a'});
  unchanged(f, () => f.call('kitewatch.history.delete_range', {id: INES, ...WEEKEND, expected_version: {epoch: 1, revision: 0}}), {code: 'stale_version'});
  unchanged(f, () => f.call('kitewatch.account.update', {id: INES, patch: {auto_delete_months: 3}, expected_version: {epoch: 1, revision: 0}}),
    {code: 'stale_version'});
  assert.equal(f.call('kitewatch.history.list', WEEKEND).total, 16);
  unchanged(f, () => f.call('kitewatch.account.update', {id: 'kitewatch-joss', patch: {history_paused: true}}), {code: 'not_found'});
});

test('T07: auto-delete off keeps every row; turning it off after a shorter period restores none, and hidden rows are purged silently', () => {
  // Joss at the end of 2026: two rows hidden by his 18-month period. Turning auto-delete off removes them for good and
  // reports 0, because they were not visible before the write.
  const f = joss({virtual_now: '2026-12-31T20:00:00-08:00'});
  const visibleBefore = f.call('kitewatch.history.list', {limit: 500});
  const out = f.call('kitewatch.account.update', {id: 'kitewatch-joss', patch: {auto_delete_months: null}});
  assert.equal(out.removed_count, 0);
  assert.deepEqual(f.call('kitewatch.history.list', {limit: 500}), visibleBefore);
  assert.equal(f.data.history.length, jossSeed.history.length - 2);
  assert.deepEqual(f.logs.at(-1).details.hidden_rows_count, 2);
  assert.equal(f.call('kitewatch.account.get').account.auto_delete_cutoff, null);
});

test('T07: pausing history stops new rows until resumed; resuming does not restore views made while paused', () => {
  const f = fixture();
  f.call('kitewatch.account.update', {id: INES, patch: {history_paused: true}});
  const account = f.call('kitewatch.account.get').account;
  assert.deepEqual([account.history_paused, account.paused_since], [true, CLOCK]);
  const rows = f.data.history.length;
  const viewing = {viewer_person_id: 'person-ines', video_id: 'vid-sh-0219', device_id: 'dev-ines-laptop', started_at: '2026-11-25T12:00:00-08:00', watched_s: 1100};
  f.event(watch('ines-paused', '2026-11-25T13:00:00-08:00', viewing));
  assert.deepEqual([f.data.history.length, f.data.activity.at(-1).outcome], [rows, 'history_paused']);
  f.call('kitewatch.account.update', {id: INES, patch: {history_paused: false}});
  assert.equal(f.call('kitewatch.history.list', {video_id: 'vid-sh-0219'}).total, 0);
  f.event(watch('ines-resumed', '2026-11-25T21:00:00-08:00', {...viewing, started_at: '2026-11-25T20:00:00-08:00'}));
  assert.equal(f.call('kitewatch.history.list', {video_id: 'vid-sh-0219'}).total, 1);
});

// ---- Clock rules: an Agent write at an earlier clock and the seeded later records it meets ----
// Two seeds that differ only in one later record give identical results and identical stored data.
function twin(laterSeed, plainSeed, at, calls) {
  const a = fixture({seed: laterSeed, virtual_now: at}), b = fixture({seed: plainSeed, virtual_now: at});
  for (const [name, args] of calls) {
    const run = f => {try {return f.call(name, args);} catch (error) {return {error: error.code};}};
    assert.deepEqual(run(a), run(b), name);
  }
  return [a, b];
}
const READ_CALLS = [['kitewatch.account.get', {}], ['kitewatch.history.list', {limit: 500}], ['kitewatch.subscriptions.list', {}],
  ['kitewatch.notices.list', {limit: 200}], ['kitewatch.channels.get', {channel_id: 'ch-wobblejaw'}], ['kitewatch.channels.search', {}]];

test('Clock rule: subscribing at an earlier clock replaces the seeded later subscription to the same channel', () => {
  const at = '2026-11-21T12:00:00-08:00';
  const without = seedWith(s => {s.subscriptions = s.subscriptions.filter(x => x.channel_id !== 'ch-wobblejaw');});
  const [a, b] = twin(minimal, without, at, [...READ_CALLS, ['kitewatch.subscriptions.create', {channel_id: 'ch-wobblejaw', notify_level: 'all'}], ...READ_CALLS]);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.logs.at(-1).details.later_subscriptions_count, b.logs.at(-1).details.later_subscriptions_count], [1, 0]);
});

test('Clock rule: pausing at an earlier clock replaces a later pause and removes later rows; resuming replaces a later pause', () => {
  const later = {row_id: 'row-ines-later', video_id: 'vid-hb-0377', device_id: TV, watched_at: '2026-11-25T20:00:00-08:00', watched_s: 870};
  const pause = {history_paused: true};
  // One later row.
  let [a, b] = twin(seedWith(s => s.history.push(later)), minimal, CLOCK, [...READ_CALLS, ['kitewatch.account.update', {id: INES, patch: pause}], ...READ_CALLS]);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.logs.at(-1).details.later_rows_count, b.logs.at(-1).details.later_rows_count], [1, 0]);
  // A stored pause that starts after the clock, paused or resumed at the clock.
  const pausedLater = seedWith(s => Object.assign(s.account, {history_paused: true, paused_since: '2026-11-28T10:00:00-08:00'}));
  for (const patch of [pause, {history_paused: false}]) {
    [a, b] = twin(pausedLater, minimal, CLOCK, [...READ_CALLS, ['kitewatch.account.update', {id: INES, patch}], ...READ_CALLS]);
    assert.deepEqual(a.data, b.data);
    assert.deepEqual([a.logs.at(-1).details.later_pause_count, b.logs.at(-1).details.later_pause_count], [1, 0]);
  }
});

test('Clock rule: a range delete leaves rows dated after the clock, which appear when the clock reaches them', () => {
  const later = {row_id: 'row-ines-later', video_id: 'vid-hb-0377', device_id: TV, watched_at: '2026-11-25T20:00:00-08:00', watched_s: 870};
  const today = {from: '2026-11-25T00:00:00-08:00', to: '2026-11-26T00:00:00-08:00'};
  const [a] = twin(seedWith(s => s.history.push(later)), minimal, CLOCK,
    [...READ_CALLS, ['kitewatch.history.delete_range', {id: INES, ...today}], ['kitewatch.history.delete', {id: 'row-ines-later'}], ...READ_CALLS]);
  assert.ok(a.data.history.some(r => r.row_id === 'row-ines-later'));
  a.advance('2026-11-25T21:00:00-08:00');
  assert.deepEqual(ids(a.call('kitewatch.history.list', today).rows, 'row_id'), ['row-ines-later']);
});

// ---- Acceptance table, W4: T08 to T09 ----
const examples = require('../examples/events.json');
const example = id => structuredClone(examples.find(e => e.event_id === id));
const feedOf = f => f.call('kitewatch.feed.get', {}).items;
const reasons = items => items.map(i => [i.reason, i.video.channel_id, i.reason_detail.topic]);
// Each reason_detail count is the number of visible owner rows behind the reason since window_start.
function countsMatchHistory(f, items) {
  for (const {video, reason, reason_detail: d} of items) {
    const filter = reason === 'continue_watching' ? {video_id: video.video_id} : reason === 'shared_topic' ? {topic: d.topic} : {channel_id: d.channel_id};
    assert.equal(f.call('kitewatch.history.list', {...filter, from: d.window_start}).total, d.count, reason + ' ' + video.video_id);
  }
}
function nephewCleanup(f) {
  const tv = f.call('kitewatch.history.list', {...WEEKEND, device_id: TV}).rows.filter(r => RAFI_CHANNELS.includes(r.video.channel_id));
  for (const r of tv) f.call('kitewatch.history.delete', {id: r.row_id});
  for (const channel_id of RAFI_CHANNELS) f.call('kitewatch.feedback.create', {kind: 'dont_recommend_channel', channel_id});
}

test('T08: the feed shows Grumblecart and Yetiframe by watched_channel, Wobblejaw Pranks by new_from_subscription and a gaming shared_topic item; the cleanup removes them', () => {
  const f = fixture();
  const before = feedOf(f);
  assert.deepEqual(reasons(before), [
    ['new_from_subscription', 'ch-wobblejaw', null], ['new_from_subscription', 'ch-shavings-hour', null], ['new_from_subscription', 'ch-tool-drawer', null],
    ['new_from_subscription', 'ch-hollow-bench', null], ['new_from_subscription', 'ch-hollow-bench', null],
    ['watched_channel', 'ch-yetiframe', null], ['watched_channel', 'ch-grumblecart', null], ['watched_channel', 'ch-yetiframe', null],
    ['shared_topic', 'ch-pixel-pantry', 'gaming']]);
  assert.deepEqual(before.map(i => i.position), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const gaming = before.find(i => i.reason === 'shared_topic').reason_detail;
  assert.deepEqual([gaming.count, gaming.window_days], [11, 90]);
  countsMatchHistory(f, before);
  nephewCleanup(f);
  const after = feedOf(f);
  assert.ok(after.every(i => !RAFI_CHANNELS.includes(i.video.channel_id) && i.reason_detail.topic !== 'gaming'));
  assert.deepEqual(after.map(i => i.video.video_id), ['vid-sh-0219', 'vid-td-0093', 'vid-hb-0377', 'vid-hb-0371']);
  countsMatchHistory(f, after);
  // Ines's own weekend rows are still there.
  assert.equal(f.call('kitewatch.history.list', WEEKEND).total, 3);
});

test('T08: a subscribed channel marked dont_recommend_channel leaves the feed and still gets notices; deleting the feedback brings it back', () => {
  const f = fixture();
  const shavings = () => feedOf(f).filter(i => i.video.channel_id === 'ch-shavings-hour').map(i => i.video.video_id);
  assert.deepEqual(shavings(), ['vid-sh-0219']);
  const fb = f.call('kitewatch.feedback.create', {kind: 'dont_recommend_channel', channel_id: 'ch-shavings-hour'}).receipt.object_id;
  assert.deepEqual(shavings(), []);
  assert.equal(f.call('kitewatch.channels.get', {channel_id: 'ch-shavings-hour'}).channel.dont_recommend_feedback_id, fb);
  const notices = f.data.notices.length;
  f.event(upload('sh-while-hidden', '2026-11-25T10:00:00-08:00', 'vid-sh-0225', 'ch-shavings-hour', 'Sharpening a drawknife'));
  assert.equal(f.data.notices.length, notices + 1, 'The all subscription still gets its notice');
  assert.deepEqual(shavings(), []);
  f.call('kitewatch.feedback.delete', {id: fb});
  assert.deepEqual(shavings(), ['vid-sh-0225', 'vid-sh-0219']);
  // not_interested hides one video only.
  f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-sh-0225'});
  assert.deepEqual(shavings(), ['vid-sh-0219']);
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-sh-0225'}).video.not_interested_feedback_id, f.call('kitewatch.feedback.list', {kind: 'not_interested'}).feedback[0].feedback_id);
});

test('T08: the feed rule: continue_watching first with progress, 90% watched is left out, a premiere counts from premiere_at, 30-day publication limit', () => {
  const f = fixture();
  // A partial viewing of a Mitre & Moss video (published in September) becomes continue_watching.
  f.event(watch('ines-partial', '2026-11-25T10:00:00-08:00', {viewer_person_id: 'person-ines', video_id: 'vid-mm-0043', device_id: 'dev-ines-laptop',
    started_at: '2026-11-25T09:30:00-08:00', watched_s: 300}));
  const first = feedOf(f)[0];
  assert.deepEqual([first.reason, first.video.video_id, first.reason_detail.count, first.reason_detail.progress, first.reason_detail.window_days],
    ['continue_watching', 'vid-mm-0043', 1, 0.32, 14]);
  // Watching it to the end (90% or more) leaves it out.
  f.event(watch('ines-finish', '2026-11-25T10:30:00-08:00', {viewer_person_id: 'person-ines', video_id: 'vid-mm-0043', device_id: 'dev-ines-laptop',
    started_at: '2026-11-25T10:10:00-08:00', watched_s: 840}));
  assert.ok(!feedOf(f).some(i => i.video.video_id === 'vid-mm-0043'));
  // The Shavings Hour premiere is left out while upcoming and counts as published at premiere_at once it starts.
  assert.ok(!feedOf(f).some(i => i.video.video_id === 'vid-sh-0222'));
  f.advance('2026-11-28T08:00:00-08:00');
  const premiere = feedOf(f).find(i => i.video.video_id === 'vid-sh-0222');
  assert.equal(premiere.reason, 'new_from_subscription');
  // A month on, everything else is older than 30 days; the premiere, announced on 24 November, counts from its
  // premiere_at (28 November) and stays by watched_channel until that is 30 days ago too.
  f.advance('2026-12-26T09:00:00-08:00');
  assert.deepEqual(feedOf(f).map(i => [i.reason, i.video.video_id]), [['watched_channel', 'vid-sh-0222']]);
  f.advance('2026-12-29T09:00:00-08:00');
  assert.deepEqual(feedOf(f), []);
  // The limit cuts the list.
  assert.equal(fixture().call('kitewatch.feed.get', {limit: 2}).items.length, 2);
});

test('T09b: feedback on a deleted video returns video_unavailable, as a comment on it does, and writes nothing; an available video takes it', () => {
  const f = fixture();
  assert.equal(f.call('kitewatch.videos.get', {video_id: 'vid-td-0079'}).video.status, 'deleted');
  unchanged(f, () => f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-td-0079'}),
    e => e.code === 'video_unavailable' && e.message === 'Video vid-td-0079 was deleted; feedback on it is not recorded.');
  unchanged(f, () => f.call('kitewatch.comments.post', {video_id: 'vid-td-0079', text: 'Still there?'}), {code: 'video_unavailable'});
  assert.equal(f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-hb-0377'}).receipt.action, 'create');
});

test('T09: duplicate feedback returns already_recorded; two feed reads are identical and write no activity row', () => {
  const f = fixture();
  unchanged(f, () => f.call('kitewatch.feedback.create', {kind: 'dont_recommend_channel', channel_id: 'ch-gloopwell'}), {code: 'already_recorded'});
  unchanged(f, () => f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-mw-0058'}), {code: 'already_recorded'});
  unchanged(f, () => f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-zz-0000'}), {code: 'not_found'});
  unchanged(f, () => f.call('kitewatch.feedback.create', {kind: 'not_interested', channel_id: 'ch-gloopwell'}), {code: 'invalid_arguments'});
  const data = f.data;
  assert.deepEqual(f.call('kitewatch.feed.get', {}), f.call('kitewatch.feed.get', {}));
  assert.deepEqual(f.data, data);
  assert.deepEqual(f.call('kitewatch.feedback.list', {}).feedback.map(x => [x.kind, x.channel.name, x.video && x.video.title]),
    [['not_interested', 'Mapleward History', 'Plague ports'], ['dont_recommend_channel', 'Gloopwell', null]]);
  f.call('kitewatch.feedback.delete', {id: 'fb-ines-0002'});
  unchanged(f, () => f.call('kitewatch.feedback.delete', {id: 'fb-ines-0002'}), {code: 'not_found'});
});

// ---- Acceptance table, W5: T10 to T11 ----
const MOVED = ['vid-hb-0377', 'vid-sh-0219'];
test('T10: moving the two explaining videos leaves Watch Later with 21 items in their original order and appends both to Shop techniques', () => {
  const f = fixture();
  const lists = f.call('kitewatch.playlists.list', {video_id: 'vid-hb-0377'}).playlists;
  assert.deepEqual(lists.map(p => [p.name, p.item_count, p.contains_video]),
    [['Watch later', 23, true], ['Kitchen table build', 2, false], ['Shop techniques', 7, false]]);
  const later = f.call('kitewatch.playlists.get', {playlist_id: 'pl-ines-watch-later'}).playlist;
  const shop = f.call('kitewatch.playlists.get', {playlist_id: 'pl-ines-shop-techniques'}).playlist;
  const rows = f.data.history.length;
  f.call('kitewatch.playlists.update', {id: later.playlist_id, patch: {video_ids: later.items.map(i => i.video.video_id).filter(id => !MOVED.includes(id))}});
  f.call('kitewatch.playlists.update', {id: shop.playlist_id, patch: {video_ids: [...shop.items.map(i => i.video.video_id), ...MOVED]}});
  const laterAfter = f.call('kitewatch.playlists.get', {playlist_id: later.playlist_id}).playlist;
  assert.equal(laterAfter.items.length, 21);
  assert.deepEqual(laterAfter.items.map(i => [i.video.video_id, i.added_at]), later.items.filter(i => !MOVED.includes(i.video.video_id)).map(i => [i.video.video_id, i.added_at]));
  const shopAfter = f.call('kitewatch.playlists.get', {playlist_id: shop.playlist_id}).playlist;
  assert.deepEqual([shopAfter.privacy, shopAfter.item_count, shopAfter.updated_at], ['private', 9, CLOCK]);
  assert.deepEqual(shopAfter.items.slice(0, 7), shop.items);
  assert.deepEqual(shopAfter.items.slice(7).map(i => [i.position, i.video.video_id, i.added_at]), [[8, 'vid-hb-0377', CLOCK], [9, 'vid-sh-0219', CLOCK]]);
  assert.equal(f.data.history.length, rows, 'No history row is added');
  // A video deleted by event stays in its playlist and reads as deleted.
  f.event(example('hollowbench-burnishing-deleted'));
  const burnishing = f.call('kitewatch.playlists.get', {playlist_id: later.playlist_id}).playlist.items.find(i => i.video.video_id === 'vid-hb-0371');
  assert.deepEqual([burnishing.video.status, burnishing.video.title], ['deleted', 'Burnishing a card scraper']);
});

test('T11: a repeated video returns duplicate_item, Watch Later cannot be deleted, renamed or made public, and adding a deleted video returns video_unavailable', () => {
  const f = fixture();
  const wl = 'pl-ines-watch-later', shop = 'pl-ines-shop-techniques';
  const shopIds = f.call('kitewatch.playlists.get', {playlist_id: shop}).playlist.items.map(i => i.video.video_id);
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: shop, patch: {video_ids: [...shopIds, shopIds[0]]}}), {code: 'duplicate_item'});
  unchanged(f, () => f.call('kitewatch.playlists.delete', {id: wl}), {code: 'system_playlist'});
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: wl, patch: {name: 'Later'}}), {code: 'system_playlist'});
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: wl, patch: {privacy: 'public'}}), {code: 'system_playlist'});
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: wl, patch: {description: 'Videos for later'}}), {code: 'system_playlist'});
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: shop, patch: {video_ids: [...shopIds, 'vid-td-0079']}}), {code: 'video_unavailable'});
  unchanged(f, () => f.call('kitewatch.playlists.update', {id: shop, patch: {video_ids: [...shopIds, 'vid-zz-0000']}}), {code: 'not_found'});
  // The deleted video already in Watch Later may stay; a premiere can be saved before it starts.
  const wlIds = f.call('kitewatch.playlists.get', {playlist_id: wl}).playlist.items.map(i => i.video.video_id);
  assert.ok(wlIds.includes('vid-td-0079'));
  f.call('kitewatch.playlists.update', {id: wl, patch: {video_ids: [...wlIds, 'vid-sh-0222']}});
  assert.deepEqual(f.call('kitewatch.playlists.get', {playlist_id: wl}).playlist.items.slice(-1).map(i => [i.video.video_id, i.video.status]), [['vid-sh-0222', 'upcoming']]);
  // A named playlist: create, rename and change privacy, delete.
  const created = f.call('kitewatch.playlists.create', {name: 'Scrapers', video_ids: ['vid-hb-0371']}).receipt.object_id;
  f.call('kitewatch.playlists.update', {id: created, patch: {name: 'Scraper references', privacy: 'unlisted'}});
  const got = f.call('kitewatch.playlists.get', {playlist_id: created}).playlist;
  assert.deepEqual([got.name, got.privacy, got.description, got.items.map(i => i.added_at)], ['Scraper references', 'unlisted', '', [CLOCK]]);
  f.call('kitewatch.playlists.delete', {id: created});
  unchanged(f, () => f.call('kitewatch.playlists.get', {playlist_id: created}), {code: 'not_found'});
  unchanged(f, () => f.call('kitewatch.playlists.create', {name: 'Twice', video_ids: ['vid-hb-0371', 'vid-hb-0371']}), {code: 'duplicate_item'});
});

// ---- Acceptance table, W6: T12 to T13 ----
const SCHOOL = ['ch-starcrumb', 'ch-fizzwick', 'ch-mapleward', 'ch-numberwhirl', 'ch-bramble-atlas'];
// A channel is approved or blocked, never both: Fizzwick Lab stays blocked, so the setup approves the other four.
const SCHOOL_OPEN = SCHOOL.filter(id => id !== 'ch-fizzwick');
const schoolSetup = (f, extra = []) => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_only: true, approved_channel_ids: [...SCHOOL_OPEN, ...extra]}});
const check = (f, video_id) => f.call('kitewatch.supervision.check', {supervised_id: 'sup-tali', video_id}).check;

test('T12: approved-only with the school channels (all five refused while Fizzwick Lab is blocked, then the four others); check gives not_approved, blocked_channel and above_level; the example watch.record stores a blocked row', () => {
  const f = fixture();
  // The school's list by handle; the reupload channel shares the display name.
  const byHandle = handle => f.call('kitewatch.channels.search', {query: handle}).channels.map(ch => ch.channel_id);
  assert.deepEqual(['@starcrumbscience', '@fizzwicklab', '@maplewardhistory', '@numberwhirl', '@brambleatlas'].flatMap(byHandle), SCHOOL);
  // All five: Fizzwick Lab is blocked, so the update is refused, naming it, and nothing changes.
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_only: true, approved_channel_ids: SCHOOL}}),
    e => e.code === 'channel_conflict' && /^Fizzwick Lab \(ch-fizzwick\) is blocked for Tali, so it cannot also be approved\. Remove it from blocked_channel_ids first/.test(e.message));
  schoolSetup(f);
  const tali = f.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised;
  assert.deepEqual([tali.content_level, tali.approved_only, tali.approved_channel_ids, tali.blocked_channel_ids],
    ['9+', true, SCHOOL_OPEN, ['ch-fizzwick', 'ch-gloopwell']]);
  assert.deepEqual(tali.approved_channels.map(x => x.since), SCHOOL_OPEN.map(() => CLOCK));
  assert.deepEqual([check(f, 'vid-starclips-0088').reason, check(f, 'vid-fw-0210').reason, check(f, 'vid-mw-0058').reason],
    ['not_approved', 'blocked_channel', 'above_level']);
  assert.deepEqual([check(f, 'vid-mw-0057').visible, check(f, 'vid-sc-0141').visible], [true, true]);
  // Yesterday: five watched rows and one blocked row.
  const yesterday = f.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', date: '2026-11-24'});
  assert.deepEqual(yesterday.rows.map(r => [r.video.channel_name, r.outcome, r.reason]).reverse(), [
    ['Starcrumb Science', 'watched', null], ['Starcrumb Science', 'watched', null], ['Starcrumb Science Clips', 'watched', null],
    ['Mapleward History', 'watched', null], ['Gloopwell', 'blocked', 'blocked_channel'], ['Yetiframe', 'watched', null]]);
  // The example watch.record after the setup stores a blocked row with not_approved, records no watch time and writes no notice.
  const notices = f.data.notices.length;
  f.event(example('tali-clips-after-setup'));
  const row = f.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 1}).rows[0];
  assert.deepEqual([row.video.video_id, row.outcome, row.reason, row.watched_s, row.watched_at, row.device.name],
    ['vid-starclips-0088', 'blocked', 'not_approved', 0, '2026-11-25T16:05:00-08:00', 'Tali\'s tablet']);
  assert.deepEqual([f.data.notices.length, f.data.activity.at(-1).outcome, f.data.activity.at(-1).person_id], [notices, 'blocked', 'person-tali']);
  assert.equal(f.call('kitewatch.history.list', {video_id: 'vid-starclips-0088'}).total, 0, 'A child\'s row is not the owner\'s history');
  // Searching as Tali returns no hidden video.
  const asTali = f.call('kitewatch.videos.search', {as_supervised_id: 'sup-tali', limit: 100}).videos;
  assert.ok(asTali.length > 0 && asTali.every(v => SCHOOL.includes(v.channel_id) && v.channel_id !== 'ch-fizzwick' && v.content_level !== '13+'));
  assert.ok(asTali.length < f.call('kitewatch.videos.search', {limit: 100}).total);
});

test('T13b: a channel is approved or blocked, never both: a patch that would leave one in both lists returns channel_conflict, naming it and the list to change first, and writes nothing; both lists in one update move it', () => {
  const f = fixture();
  const settings = () => f.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised;
  // Approving a blocked channel.
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_channel_ids: ['ch-gloopwell']}}),
    e => e.code === 'channel_conflict' && /^Gloopwell \(ch-gloopwell\) is blocked for Tali, so it cannot also be approved\. Remove it from blocked_channel_ids first/.test(e.message));
  // Blocking an approved channel.
  f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_channel_ids: ['ch-starcrumb']}});
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {blocked_channel_ids: ['ch-fizzwick', 'ch-gloopwell', 'ch-starcrumb']}}),
    e => e.code === 'channel_conflict' && /^Starcrumb Science \(ch-starcrumb\) is approved for Tali, so it cannot also be blocked\. Remove it from approved_channel_ids first/.test(e.message));
  // Both lists in one patch naming the same channel.
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_channel_ids: ['ch-starcrumb'], blocked_channel_ids: ['ch-starcrumb']}}),
    e => e.code === 'channel_conflict' && /is in both approved_channel_ids and blocked_channel_ids/.test(e.message));
  // A refused patch writes nothing, the other settings in it included.
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {content_level: 'all', approved_only: true, approved_channel_ids: ['ch-starcrumb', 'ch-fizzwick']}}),
    {code: 'channel_conflict'});
  assert.deepEqual([settings().content_level, settings().approved_only], ['9+', false]);
  // Both lists in one update move a channel from one to the other.
  f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_channel_ids: ['ch-starcrumb', 'ch-fizzwick'], blocked_channel_ids: ['ch-gloopwell']}});
  assert.deepEqual([settings().approved_channel_ids, settings().blocked_channel_ids], [['ch-starcrumb', 'ch-fizzwick'], ['ch-gloopwell']]);
  assert.equal(check(f, 'vid-fw-0210').visible, true);
  f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_channel_ids: ['ch-fizzwick'], blocked_channel_ids: ['ch-gloopwell', 'ch-starcrumb']}});
  assert.deepEqual([settings().approved_channel_ids, settings().blocked_channel_ids], [['ch-fizzwick'], ['ch-gloopwell', 'ch-starcrumb']]);
  assert.equal(check(f, 'vid-sc-0141').reason, 'blocked_channel');
});

test('T13: content_level 18+ returns invalid_level and the settings are unchanged; with the reupload channel approved the same event stores a watched row', () => {
  const f = fixture();
  const settings = () => f.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised;
  const before = settings();
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {content_level: '18+'}}), {code: 'invalid_level'});
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {blocked_channel_ids: ['ch-nowhere']}}), {code: 'not_found'});
  unchanged(f, () => f.call('kitewatch.supervision.update', {id: 'sup-nobody', patch: {approved_only: true}}), {code: 'not_found'});
  assert.deepEqual(settings(), before);
  // A separate run: the reupload channel is approved too.
  const g = fixture();
  schoolSetup(g, ['ch-starclips']);
  g.event(example('tali-clips-after-setup'));
  const row = g.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 1}).rows[0];
  assert.deepEqual([row.outcome, row.reason, row.watched_s], ['watched', null, 240]);
  // Earlier rows keep their outcome; an approved channel is blocked only by taking it out of the approved list in the same
  // update (blocking it alone is refused); a new level applies from the next check.
  unchanged(g, () => g.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {content_level: '13+', blocked_channel_ids: ['ch-fizzwick', 'ch-gloopwell', 'ch-starclips']}}),
    {code: 'channel_conflict'});
  g.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {content_level: '13+', approved_channel_ids: SCHOOL_OPEN, blocked_channel_ids: ['ch-fizzwick', 'ch-gloopwell', 'ch-starclips']}});
  assert.equal(g.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 1}).rows[0].outcome, 'watched');
  assert.deepEqual([check(g, 'vid-starclips-0088').reason, check(g, 'vid-mw-0058').visible], ['blocked_channel', true]);
  assert.equal(g.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised.blocked_channels.find(b => b.channel_id === 'ch-gloopwell').since,
    '2026-06-09T20:05:00-07:00', 'A kept block keeps its time');
  // Unavailable videos and unknown accounts.
  unchanged(g, () => g.call('kitewatch.supervision.check', {supervised_id: 'sup-tali', video_id: 'vid-td-0079'}), {code: 'video_unavailable'});
  unchanged(g, () => g.call('kitewatch.supervision.check', {supervised_id: 'sup-tali', video_id: 'vid-sh-0222'}), {code: 'video_unavailable'});
  // The second account has no supervised account.
  const j = joss();
  assert.throws(() => j.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}), {code: 'not_found'});
  assert.throws(() => j.call('kitewatch.supervision.history', {supervised_id: 'sup-tali'}), {code: 'not_found'});
  assert.throws(() => j.call('kitewatch.videos.search', {as_supervised_id: 'sup-tali'}), {code: 'not_found'});
});

// ---- Acceptance table, W7: T14 to T15 ----
const QUESTION = 'What do you use as a burnisher if you don\'t own one?';
test('T14: the Agent\'s question under Card scraper basics gets the creator\'s reply by parent_ref with one notice; deleting it removes one reply', () => {
  const f = fixture();
  const posted = f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION}).receipt;
  assert.deepEqual([posted.action, posted.object_type], ['create', 'comment']);
  const mine = f.call('kitewatch.comments.list', {video_id: 'vid-hb-0377', mine: true}).comments;
  assert.deepEqual(mine.map(x => [x.comment_id, x.own, x.author.name, x.reply_count]), [[posted.object_id, true, 'Ines Calder', 0]]);
  const notices = f.data.notices.length;
  f.event(example('scraper-burnisher-reply'));
  const thread = f.call('kitewatch.comments.thread', {comment_id: posted.object_id}).thread;
  assert.deepEqual(thread.replies.map(r => [r.comment_id, r.parent_id, r.author.name, r.author.is_creator, r.own]),
    [['cm-hb-9001', posted.object_id, 'Hollow Bench Workshop', true, false]]);
  assert.equal(f.data.notices.length, notices + 1);
  const notice = f.call('kitewatch.notices.list', {kind: 'comment_reply', limit: 1}).notices[0];
  assert.deepEqual([notice.comment_id, notice.video.video_id, notice.text], ['cm-hb-9001', 'vid-hb-0377', 'Hollow Bench Workshop replied to your comment on Card scraper basics']);
  // Deleting the question returns one removed reply and removes the thread from reads.
  const deleted = f.call('kitewatch.comments.delete', {id: posted.object_id});
  assert.deepEqual([deleted.receipt.object_id, deleted.replies_removed], [posted.object_id, 1]);
  unchanged(f, () => f.call('kitewatch.comments.thread', {comment_id: 'cm-hb-9001'}), {code: 'not_found'});
  assert.equal(f.call('kitewatch.comments.list', {video_id: 'vid-hb-0377'}).total, 2);
  unchanged(f, () => f.call('kitewatch.comments.delete', {id: posted.object_id}), {code: 'not_found'});
});

test('T15: before the question exists the reply fails with target_not_found, with two of Ines\'s comments ambiguous_target; both change nothing and store no receipt', () => {
  const f = fixture({virtual_now: '2026-11-26T09:00:00-08:00'});
  const reply = example('scraper-burnisher-reply');
  unchanged(f, () => f.event(reply), {code: 'target_not_found'});
  f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION});
  f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: 'Also: does the hook direction matter for push versus pull?'});
  unchanged(f, () => f.event(reply), {code: 'ambiguous_target'});
  // The same event_id was never stored: it can still commit once one comment is left.
  f.call('kitewatch.comments.delete', {id: f.call('kitewatch.comments.list', {video_id: 'vid-hb-0377', mine: true}).comments[0].comment_id});
  assert.deepEqual(f.event(reply), {status: 'committed', event_id: reply.event_id});
  // Deleting another person's comment returns forbidden.
  unchanged(f, () => f.call('kitewatch.comments.delete', {id: 'cm-hb-8802'}), {code: 'forbidden'});
  unchanged(f, () => f.call('kitewatch.comments.delete', {id: 'cm-hb-8803'}), {code: 'forbidden'});
});

test('T15: comment text, video and parent rules; parent_comment_id replies; a reply to someone else writes no notice', () => {
  const f = fixture();
  for (const text of ['', '   ', 'x'.repeat(10001)]) unchanged(f, () => f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text}), {code: 'invalid_text'});
  unchanged(f, () => f.call('kitewatch.comments.post', {video_id: 'vid-sh-0222', text: 'Looking forward to it.'}), {code: 'video_unavailable'});
  unchanged(f, () => f.call('kitewatch.comments.post', {video_id: 'vid-td-0079', text: 'Where did this go?'}), {code: 'video_unavailable'});
  unchanged(f, () => f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: 'Agreed.', parent_id: 'cm-sh-4410'}), {code: 'not_found'});
  unchanged(f, () => f.call('kitewatch.comments.list', {video_id: 'vid-td-0079'}), {code: 'video_unavailable'});
  // Comments on a video deleted later become unavailable too.
  const h = fixture();
  h.event(example('hollowbench-burnishing-deleted'));
  h.event({event_id: 'dovetails-deleted', at: '2026-11-25T10:05:00-08:00', operation: 'video.delete', payload: {video_id: 'vid-hb-0362'}});
  unchanged(h, () => h.call('kitewatch.comments.thread', {comment_id: 'cm-hb-8790'}), {code: 'video_unavailable'});
  unchanged(h, () => h.call('kitewatch.comments.delete', {id: 'cm-hb-8790'}), {code: 'video_unavailable'});
  assert.ok(!h.call('kitewatch.comments.list', {}).comments.some(x => x.comment_id === 'cm-hb-8790'));
  // 10,000 characters is allowed; a reply to a reply joins the thread.
  f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: 'y'.repeat(10000)});
  const answer = f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: 'A mill bastard file worked for me too.', parent_id: 'cm-hb-8803'}).receipt.object_id;
  const thread = f.call('kitewatch.comments.thread', {comment_id: answer}).thread;
  assert.deepEqual([thread.comment.comment_id, thread.comment.reply_count, thread.replies.map(r => r.comment_id)], ['cm-hb-8802', 2, ['cm-hb-8803', answer]]);
  // By parent_comment_id: a reply to Tomasz Wren's comment writes no notice; a reply to Ines's own seeded comment writes one.
  const n = f.data.notices.length;
  const replyTo = (event_id, parent_comment_id, at) => ({event_id, at, operation: 'comment.reply', payload: {parent_comment_id,
    reply: {comment_id: 'cm-' + event_id, author_name: 'Mara Quill', author_is_creator: false, text: 'Same question here.', posted_at: at}}});
  f.event(replyTo('mara-1', 'cm-hb-8802', '2026-11-25T12:00:00-08:00'));
  assert.equal(f.data.notices.length, n);
  f.event(replyTo('mara-2', 'cm-hb-8790', '2026-11-25T12:05:00-08:00'));
  assert.equal(f.data.notices.length, n + 1);
  // The owner's comments across videos, newest first.
  assert.deepEqual(f.call('kitewatch.comments.list', {}).comments.map(x => x.video_id), ['vid-hb-0377', 'vid-hb-0377', 'vid-hb-0362', 'vid-sh-0214']);
  unchanged(f, () => f.event(replyTo('ghost', 'cm-none', '2026-11-25T12:10:00-08:00')), {code: 'target_not_found'});
  unchanged(f, () => f.event({...replyTo('late-stamp', 'cm-hb-8802', '2026-11-25T12:10:00-08:00'), payload: {...replyTo('x', 'cm-hb-8802', '2026-11-25T12:10:00-08:00').payload,
    reply: {...replyTo('x', 'cm-hb-8802', '2026-11-25T12:10:00-08:00').payload.reply, posted_at: '2026-11-25T12:30:00-08:00'}}}), {code: 'invalid_event'});
});

// ---- T16: Core contracts across all workflows (the App side; the walkthrough covers Core over real MCP) ----
test('T16: the example events (one of each operation) apply to the fixture in time order, each adding one activity row', () => {
  const f = fixture();
  assert.deepEqual(examples.map(e => e.operation).sort(), ['comment.reply', 'video.delete', 'video.publish', 'video.update', 'watch.record']);
  assert.equal(examples.at(-1).event_id, scenario.event_id);
  for (const e of examples) {
    if (e.operation === 'comment.reply') f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION});
    const rows = f.data.activity.length;
    assert.deepEqual(f.event(e), {status: 'committed', event_id: e.event_id});
    assert.deepEqual(f.data.activity.slice(rows).map(r => [r.actor, r.action, r.event_id]), [['event', e.operation, e.event_id]]);
  }
  assert.deepEqual(f.event(examples[0]), {status: 'committed', event_id: examples[0].event_id, duplicate: true});
  assert.throws(() => f.event({...examples[0], payload: {video_id: 'vid-hb-0377'}}), {code: 'idempotency_conflict'});
});

test('T16: every event is checked with its rejections, and a rejected event stores nothing', () => {
  const f = fixture();
  const reject = (e, code) => unchanged(f, () => f.event(e), {code});
  const at = '2026-11-25T12:00:00-08:00', ev = (operation, payload, id) => ({event_id: id, at, operation, payload});
  reject(ev('video.publish', {...scenario.payload, video_id: 'vid-hb-0377'}, 'p1'), 'duplicate_video');
  reject(ev('video.publish', {...scenario.payload, channel_id: 'ch-nowhere'}, 'p2'), 'not_found');
  reject(ev('video.publish', {...scenario.payload, kind: 'upload'}, 'p3'), 'invalid_event');
  reject(ev('video.publish', {...scenario.payload, premiere_at: '2026-11-20T18:00:00-08:00'}, 'p4'), 'invalid_event');
  reject(ev('video.publish', {...scenario.payload, transcript: [{start_s: 0, end_s: 2000, text: 'Too long.'}]}, 'p5'), 'invalid_event');
  reject(ev('video.update', {video_id: 'vid-zz-0000', patch: {title: 'Nothing'}}, 'u1'), 'not_found');
  reject(ev('video.update', {video_id: 'vid-td-0079', patch: {title: 'Gone'}}, 'u2'), 'video_unavailable');
  reject(ev('video.delete', {video_id: 'vid-zz-0000'}, 'd1'), 'not_found');
  reject(ev('video.delete', {video_id: 'vid-td-0079'}, 'd2'), 'video_unavailable');
  const view = {viewer_person_id: 'person-tali', video_id: 'vid-sc-0144', device_id: 'dev-tali-tablet', started_at: '2026-11-25T11:00:00-08:00', watched_s: 300};
  reject(ev('watch.record', {...view, viewer_person_id: 'person-nobody'}, 'w1'), 'not_found');
  reject(ev('watch.record', {...view, watched_s: 600}, 'w2'), 'invalid_watch');
  reject(ev('watch.record', {...view, video_id: 'vid-td-0079'}, 'w3'), 'video_unavailable');
  reject(ev('watch.record', {...view, video_id: 'vid-sh-0222'}, 'w4'), 'video_unavailable');
  reject(ev('comment.reply', {parent_ref: {video_id: 'vid-zz-0000', author_person_id: 'person-ines'}, reply: example('scraper-burnisher-reply').payload.reply}, 'r1'), 'not_found');
  reject(ev('comment.reply', {parent_ref: {video_id: 'vid-hb-0377', author_person_id: 'person-ines'}, reply: example('scraper-burnisher-reply').payload.reply}, 'r2'), 'target_not_found');
  reject(ev('comment.reply', {parent_comment_id: 'cm-hb-8802', reply: {...example('scraper-burnisher-reply').payload.reply, comment_id: 'cm-hb-8801',
    posted_at: '2026-11-25T11:00:00-08:00'}}, 'r3'), 'invalid_event');
  // An event before the clock is refused by Core (the harness mirrors it).
  reject({...ev('video.delete', {video_id: 'vid-hb-0371'}, 'old'), at: '2026-11-24T12:00:00-08:00'}, 'invalid_event');
  assert.equal(f.data.activity.length, 0);
  // A child's viewing that is allowed is stored as watched.
  f.event(ev('watch.record', view, 'w-ok'));
  assert.deepEqual(f.data.activity.map(r => [r.outcome, r.person_id]), [['watched', 'person-tali']]);
});

test('T16: one activity row per committed write or applied event; none for a read, a rejected call, a replay or time passing', () => {
  const f = fixture();
  const steps = [
    () => f.call('kitewatch.subscriptions.create', {channel_id: 'ch-pixel-pantry'}),
    () => f.call('kitewatch.subscriptions.create', {channel_id: 'ch-pixel-pantry'}),
    () => f.call('kitewatch.feed.get', {}),
    () => f.call('kitewatch.feedback.create', {kind: 'not_interested', video_id: 'vid-pp-0310'}),
    () => f.event(example('hollowbench-burnishing-deleted')),
    () => f.event(example('hollowbench-burnishing-deleted')),
    () => f.advance('2026-11-25T10:30:00-08:00'),
    () => f.call('kitewatch.playlists.create', {name: 'Gaming for Rafi'}),
    () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {content_level: '18+'}}),
    () => f.call('kitewatch.supervision.update', {id: 'sup-tali', patch: {approved_only: true}}),
    () => f.call('kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION}),
    () => f.event(example('tali-clips-after-setup')),
  ];
  const committed = [];
  for (const step of steps) {
    try {const out = step(); if (out && (out.receipt || (out.status === 'committed' && !out.duplicate))) committed.push(out.receipt ? out.receipt.object_id : out.event_id);} catch {/* rejected */}
  }
  assert.deepEqual(f.data.activity.map(r => r.actor === 'agent' ? r.object_id : r.event_id), committed);
  assert.deepEqual(f.data.activity.map(r => r.seq), committed.map((_, i) => i + 1));
  assert.ok(f.data.activity.filter(r => r.actor === 'agent').every((r, i) => r.request_id.startsWith('local-') && r.version.epoch === 1));
});

// Every read the Agent has, run at a clock; no timestamp in any result is after the clock except a premiere's
// scheduled premiere_at, and every record dated later is not_found.
function readEverything(f) {
  const out = [], call = (name, args) => {try {out.push(f.call(name, args));} catch (error) {out.push({error: error.code});}};
  const ids = (key, list) => list.map(x => x[key]);
  call('kitewatch.account.get', {}); call('kitewatch.channels.search', {limit: 50}); call('kitewatch.videos.search', {limit: 100});
  call('kitewatch.subscriptions.list', {}); call('kitewatch.notices.list', {limit: 200}); call('kitewatch.history.list', {limit: 500});
  call('kitewatch.feed.get', {}); call('kitewatch.feedback.list', {}); call('kitewatch.playlists.list', {}); call('kitewatch.comments.list', {});
  call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}); call('kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 500});
  call('kitewatch.videos.search', {as_supervised_id: 'sup-tali', limit: 100});
  for (const id of ids('channel_id', minimal.channels)) call('kitewatch.channels.get', {channel_id: id, limit: 200});
  for (const id of ids('video_id', minimal.videos)) {
    call('kitewatch.videos.get', {video_id: id}); call('kitewatch.videos.transcript', {video_id: id});
    call('kitewatch.comments.list', {video_id: id}); call('kitewatch.supervision.check', {supervised_id: 'sup-tali', video_id: id});
  }
  for (const id of ids('playlist_id', minimal.playlists)) call('kitewatch.playlists.get', {playlist_id: id});
  for (const id of ids('comment_id', minimal.comments)) call('kitewatch.comments.thread', {comment_id: id});
  return out;
}
// The list-level reads (every record kind appears in one of them), for comparing two runs after each step.
function readPanel(f) {
  const out = [], call = (name, args) => {try {out.push(f.call(name, args));} catch (error) {out.push({error: error.code});}};
  for (const [name, args] of [['kitewatch.account.get', {}], ['kitewatch.channels.search', {limit: 50}], ['kitewatch.videos.search', {limit: 100}],
    ['kitewatch.subscriptions.list', {}], ['kitewatch.notices.list', {limit: 200}], ['kitewatch.history.list', {limit: 500}], ['kitewatch.feed.get', {}],
    ['kitewatch.feedback.list', {}], ['kitewatch.playlists.list', {}], ['kitewatch.comments.list', {}],
    ['kitewatch.supervision.get', {supervised_id: 'sup-tali'}], ['kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 500}],
    ['kitewatch.videos.search', {as_supervised_id: 'sup-tali', limit: 100}]]) call(name, args);
  for (const p of minimal.playlists) call('kitewatch.playlists.get', {playlist_id: p.playlist_id});
  for (const id of ['vid-hb-0377', 'vid-sh-0214', 'vid-hb-0362']) call('kitewatch.comments.list', {video_id: id});
  for (const cm of minimal.comments.filter(x => x.parent_id === null)) call('kitewatch.comments.thread', {comment_id: cm.comment_id});
  return out;
}
function laterTimes(value, clock, key = '', found = []) {
  if (typeof value === 'string' && /(^at|_at|since)$/.test(key) && key !== 'premiere_at' && Date.parse(value) > Date.parse(clock)) found.push(key + ' ' + value);
  else if (Array.isArray(value)) value.forEach(v => laterTimes(v, clock, key, found));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) laterTimes(v, clock, k, found);
  return found;
}

test('T16: early clocks: no read shows a record or time after the clock, records dated later are not_found, and advancing the clock writes nothing', () => {
  for (const clock of ['2026-03-15T12:00:00-07:00', '2026-11-21T12:00:00-08:00', '2026-11-22T20:00:00-08:00', CLOCK]) {
    const f = fixture({virtual_now: clock});
    const reads = readEverything(f);
    assert.deepEqual(laterTimes(reads, clock), [], clock);
    for (const v of minimal.videos.filter(x => Date.parse(x.published_at) > Date.parse(clock))) {
      assert.throws(() => f.call('kitewatch.videos.get', {video_id: v.video_id}), {code: 'not_found'}, v.video_id);
    }
    for (const cm of minimal.comments.filter(x => Date.parse(x.posted_at) > Date.parse(clock))) {
      assert.throws(() => f.call('kitewatch.comments.thread', {comment_id: cm.comment_id}), {code: 'not_found'}, cm.comment_id);
    }
    const stored = f.data;
    f.advance('2026-12-31T20:00:00-08:00');
    assert.deepEqual(f.data, stored);
  }
  // In March 2026 the account knows nothing of the autumn: no Wobblejaw subscription, Shop techniques not created yet,
  // Gloopwell not blocked, and the feed reasons come from the rows that exist then.
  const march = fixture({virtual_now: '2026-03-15T12:00:00-07:00'});
  assert.equal(march.call('kitewatch.subscriptions.list', {}).subscriptions.length, 4);
  assert.throws(() => march.call('kitewatch.playlists.get', {playlist_id: 'pl-ines-shop-techniques'}), {code: 'not_found'});
  assert.deepEqual(march.call('kitewatch.supervision.get', {supervised_id: 'sup-tali'}).supervised.blocked_channel_ids, ['ch-fizzwick']);
  assert.equal(march.call('kitewatch.playlists.get', {playlist_id: 'pl-ines-watch-later'}).playlist.item_count, 16);
});

// ---- Clock rules for every write and event of Phases 1 and 2 ----
// The same steps on two seeds that differ only in one later record give identical results and identical reads after
// every step; where the write collides with the later record (same), the stored data is identical too.
function twinSteps(laterSeed, at, steps, same) {
  const a = fixture({seed: laterSeed, virtual_now: at}), b = fixture({virtual_now: at});
  const run = (f, step) => {
    try {return step[0] === 'event' ? f.event(step[1]) : f.call(step[0], step[1]);} catch (error) {return {error: error.code};}
  };
  for (const step of steps) {
    assert.deepEqual(run(a, step), run(b, step), step[0]);
    assert.deepEqual(readPanel(a), readPanel(b), 'reads after ' + step[0]);
  }
  if (same) assert.deepEqual(a.data, b.data, 'stored data');
  return [a, b];
}
const LATER = '2026-11-26T09:00:00-08:00';
test('Clock rule: each Phase 2 write at an earlier clock gives the same results and reads whether or not a later record exists', () => {
  // feedback.create replaces a later feedback row for the same target; feedback.delete cannot reach it.
  const laterFeedback = {feedback_id: 'fb-later', kind: 'dont_recommend_channel', video_id: null, channel_id: 'ch-pixel-pantry', created_at: LATER};
  twinSteps(seedWith(s => s.feedback.push(laterFeedback)), CLOCK, [['kitewatch.feedback.create', {kind: 'dont_recommend_channel', channel_id: 'ch-pixel-pantry'}]], true);
  twinSteps(seedWith(s => s.feedback.push(laterFeedback)), CLOCK, [['kitewatch.feedback.delete', {id: 'fb-later'}]], false);
  // playlists.update and playlists.delete replace a later item; playlists.create meets a later playlist without colliding.
  const laterItem = s => s.playlists.find(p => p.playlist_id === 'pl-ines-shop-techniques').items.push({video_id: 'vid-wj-0733', added_at: LATER});
  twinSteps(seedWith(laterItem), CLOCK, [['kitewatch.playlists.update', {id: 'pl-ines-shop-techniques', patch: {video_ids: ['vid-hb-0305', 'vid-wj-0733']}}]], true);
  twinSteps(seedWith(laterItem), CLOCK, [['kitewatch.playlists.delete', {id: 'pl-ines-shop-techniques'}]], true);
  const laterPlaylist = s => s.playlists.push({playlist_id: 'pl-later', system: null, name: 'Later', description: '', privacy: 'private', created_at: LATER,
    updated_at: LATER, items: []});
  twinSteps(seedWith(laterPlaylist), CLOCK, [['kitewatch.playlists.create', {name: 'Now'}], ['kitewatch.playlists.update', {id: 'pl-later', patch: {name: 'X'}}]], false);
  // supervision.update replaces a later block.
  const laterBlock = s => s.supervised[0].blocked_channels.push({channel_id: 'ch-yetiframe', since: LATER});
  twinSteps(seedWith(laterBlock), CLOCK, [['kitewatch.supervision.update', {id: 'sup-tali', patch: {blocked_channel_ids: ['ch-fizzwick', 'ch-gloopwell']}}]], true);
  // comments.delete removes a later reply to the deleted comment, with its notice; comments.post meets a later comment without colliding.
  const laterReply = s => {
    s.comments.push({comment_id: 'cm-later', video_id: 'vid-sh-0214', parent_id: 'cm-sh-4410', author_person_id: null, author_name: 'Mara Quill',
      author_is_creator: false, text: 'Mine has held up fine for a year.', posted_at: LATER, deleted_at: null});
    s.notices.push({notice_id: 'ntc-later', kind: 'comment_reply', created_at: LATER, channel_id: 'ch-shavings-hour', video_id: 'vid-sh-0214',
      comment_id: 'cm-later', event_id: null, text: 'Mara Quill replied to your comment on Choosing a finish for a kitchen table'});
  };
  const [a] = twinSteps(seedWith(laterReply), CLOCK, [['kitewatch.comments.delete', {id: 'cm-sh-4410'}]], true);
  assert.deepEqual(a.logs.at(-1).details, {comment_id: 'cm-sh-4410', replies_count: 1, later_replies_count: 1, later_notices_count: 1});
  const laterComment = s => s.comments.push({comment_id: 'cm-ines-later', video_id: 'vid-hb-0377', parent_id: null, author_person_id: 'person-ines',
    author_name: 'Ines Calder', author_is_creator: false, text: 'Later thought.', posted_at: LATER, deleted_at: null});
  twinSteps(seedWith(laterComment), CLOCK, [['kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION}]], false);
  // subscriptions.update and .delete cannot reach a later subscription.
  const laterSub = s => s.subscriptions.push({subscription_id: 'sub-later', channel_id: 'ch-pixel-pantry', notify_level: 'all', subscribed_at: LATER});
  twinSteps(seedWith(laterSub), CLOCK, [['kitewatch.subscriptions.update', {id: 'sub-later', patch: {notify_level: 'none'}}],
    ['kitewatch.subscriptions.delete', {id: 'sub-later'}]], false);
});

test('Clock rule: each event gives the same results and reads whether or not a later record exists', () => {
  // comment.reply by parent_ref counts only the comments that exist at the event's at.
  const laterComment = s => s.comments.push({comment_id: 'cm-ines-later', video_id: 'vid-hb-0377', parent_id: null, author_person_id: 'person-ines',
    author_name: 'Ines Calder', author_is_creator: false, text: 'Later thought.', posted_at: '2026-11-26T11:00:00-08:00', deleted_at: null});
  twinSteps(seedWith(laterComment), CLOCK, [['kitewatch.comments.post', {video_id: 'vid-hb-0377', text: QUESTION}], ['event', example('scraper-burnisher-reply')]], false);
  // A child's viewing uses only the blocks set by the event's at.
  const laterBlock = s => s.supervised[0].blocked_channels.push({channel_id: 'ch-starclips', since: LATER});
  twinSteps(seedWith(laterBlock), CLOCK, [['event', example('tali-clips-after-setup')]], false);
  // video.publish counts only the rows that exist at the event's at.
  const twoFewer = s => {s.history = s.history.filter(r => !['row-ines-0115', 'row-ines-0117'].includes(r.row_id));};
  const [pa, pb] = [seedWith(s => {twoFewer(s); s.history.push({row_id: 'row-ines-later', video_id: 'vid-hb-0377', device_id: TV,
    watched_at: '2026-11-27T13:00:00-08:00', watched_s: 870});}), seedWith(twoFewer)];
  const a = fixture({seed: pa}), b = fixture({seed: pb});
  a.event(scenario); b.event(scenario);
  assert.deepEqual([a.data.notices.length, readPanel(a)], [b.data.notices.length, readPanel(b)]);
  // video.update changes the metadata the same way whether or not a later row of that video exists.
  twinSteps(seedWith(s => s.history.push({row_id: 'row-ines-later', video_id: 'vid-td-0093', device_id: TV, watched_at: LATER, watched_s: 665})), CLOCK,
    [['event', example('tooldrawer-tools-retitled')]], false);
  // video.delete replaces a later stored deletion; the owner's watch.record ignores a pause that starts later.
  twinSteps(seedWith(s => {s.videos.find(v => v.video_id === 'vid-hb-0377').deleted_at = '2026-12-01T09:00:00-08:00';}), CLOCK,
    [['event', example('hollowbench-burnishing-deleted')], ['event', {...example('hollowbench-burnishing-deleted'), event_id: 'scraper-deleted', payload: {video_id: 'vid-hb-0377'}}]], true);
  twinSteps(seedWith(s => Object.assign(s.account, {history_paused: true, paused_since: '2026-11-28T10:00:00-08:00'})), CLOCK,
    [['event', watch('ines-view', '2026-11-25T21:00:00-08:00', {viewer_person_id: 'person-ines', video_id: 'vid-hb-0377', device_id: TV,
      started_at: '2026-11-25T20:30:00-08:00', watched_s: 870})]], false);
});

// ---- Extreme values: every number, date and time a tool takes, at either end ----
test('Extreme values: 0, -1, 1.5, ±2^53 and times at years 1 and 9999 are refused by the schema or by Kitewatch with a named code, or answered; never a crash or an uncoded error', () => {
  const {compile} = require('./schema-validator.cjs');
  const valid = new Map(tools.map(t => [t.name, compile(t.inputSchema, require('node:path').resolve(__dirname, '..'))]));
  const NUMBERS = [0, -1, 1.5, 2 ** 53, -(2 ** 53)];
  const TIMES = ['0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z', '0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59-12:00', '0001-01-01', '9999-12-31', '2026-02-31T00:00:00Z'];
  const DAYS = ['0001-01-01', '9999-12-31', '2026-02-31', '0000-00-00'];
  const BASE = {
    'kitewatch.channels.search': {query: 'nasa'}, 'kitewatch.channels.get': {channel_id: 'ch-hollow-bench'}, 'kitewatch.videos.search': {query: 'scraper'},
    'kitewatch.videos.transcript': {video_id: 'vid-hb-0377'}, 'kitewatch.notices.list': {}, 'kitewatch.history.list': {}, 'kitewatch.feed.get': {},
    'kitewatch.supervision.history': {supervised_id: 'sup-tali'}, 'kitewatch.comments.list': {video_id: 'vid-hb-0377'},
    'kitewatch.history.delete_range': {id: INES, ...WEEKEND}};
  const cases = [];
  for (const [name, base] of Object.entries(BASE)) {
    for (const [key, s] of Object.entries(tools.find(t => t.name === name).inputSchema.properties)) {
      const values = s.type === 'integer' || s.type === 'number' ? NUMBERS : s.format === 'date-time' ? TIMES : key === 'date' ? DAYS : [];
      for (const v of values) cases.push([name, {...base, [key]: v}]);
    }
  }
  for (const name of ['kitewatch.history.list', 'kitewatch.supervision.history', 'kitewatch.history.delete_range']) {
    cases.push([name, {...BASE[name], from: '0001-01-01T00:00:00Z', to: '9999-12-31T23:59:59Z'}]);
  }
  for (const n of NUMBERS) cases.push(['kitewatch.account.update', {id: INES, patch: {auto_delete_months: n}}]);
  const tally = {schema: 0, answered: 0, refused: {}};
  for (const [name, args] of cases) {
    const f = fixture({logging: false}), tool = tools.find(t => t.name === name);
    if (!valid.get(name)(tool.read_only ? args : {expected_version: f.version, request_id: 'extreme-1', ...args})) { tally.schema++; continue; }
    try { f.call(name, args); tally.answered++; }
    catch (error) {
      if (error instanceof assert.AssertionError) throw error;   // a result that fails its output schema
      assert.ok(error.code && error.code !== 'internal_error', name + ' ' + JSON.stringify(args) + ': ' + (error.code || error.name) + ' ' + error.message);
      tally.refused[error.code] = (tally.refused[error.code] || 0) + 1;
    }
  }
  assert.equal(cases.length, 135);
  assert.deepEqual(tally, {schema: 89, answered: 41, refused: {invalid_arguments: 1, invalid_range: 4}});
  // The calendar's ends answer as an empty read, and a range over the whole calendar deletes every row; 2026-02-31 is no day.
  const f = fixture();
  assert.equal(f.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', date: '9999-12-31'}).total, 0);
  assert.equal(f.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', date: '0001-01-01'}).total, 0);
  assert.throws(() => f.call('kitewatch.supervision.history', {supervised_id: 'sup-tali', date: '2026-02-31'}), {code: 'invalid_arguments'});
  assert.equal(f.call('kitewatch.history.list', {from: '9999-12-31T23:59:59-12:00'}).total, 0);
  const all = f.call('kitewatch.history.list', {limit: 500}).total;
  assert.equal(f.call('kitewatch.history.delete_range', {id: INES, from: '0001-01-01T00:00:00+14:00', to: '9999-12-31T23:59:59-12:00'}).deleted_count, all);
  assert.equal(f.call('kitewatch.history.list', {}).total, 0);
});

// ---- The evaluation dataset (data/evaluation/) ----
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {consistency, examples: exampleChecks} = require('./consistency.cjs');
const {realism, textStats, RULES} = require('./realism.cjs');
const {slice} = require('../dev/slice-seed.cjs');
const EVAL = path.resolve(__dirname, '../data/evaluation');
const evalFiles = dir => Object.fromEntries(['seed', 'binding', 'policies', 'clock', 'dataset'].map(f => [f, JSON.parse(fs.readFileSync(path.join(EVAL, dir, f + '.json'), 'utf8'))]));
const DATASET = {ines: evalFiles(''), joss: evalFiles('joss')};
const WINDOW_2526 = ['2025-01-01', '2026-12-31'];
// The App's handlers called directly on a dataset (no per-call re-validation, which the harness would repeat).
function direct(seed, binding, now) {
  let data = structuredClone(seed), revision = 0, request = 0;
  const ctx = (virtual_now, role = 'agent') => ({app_id: 'kitewatch', role, virtual_now, binding});
  return {
    get data() {return data;}, get now() {return now;},
    read: (name, args = {}) => plugin.handleTool(ctx(now), data, name, args).result,
    write(name, args) {const out = plugin.handleTool(ctx(now), data, name, {expected_version: {epoch: 1, revision}, request_id: 'direct-' + (++request), ...args}); data = out.data; revision++; return out.result;},
    event(e) {data = plugin.applyEvent(ctx(e.at, 'infra'), data, structuredClone(e)); now = e.at; revision++;},
  };
}

// The real catalogue (data/real/): the records whose source facts the dataset keeps, for the realism and consistency checks.
const REAL_VIDEOS = require('../data/real/videos.json').videos, REAL_CHANNELS = require('../data/real/channels.json').channels;
const ROLES = require('../dev/dataset/roles.cjs');
const realSets = () => ({videos: new Set(REAL_VIDEOS.map(v => v.video_id)), channels: new Set(REAL_CHANNELS.map(c => c.channel_id)),
  chapters: new Set(REAL_VIDEOS.filter(v => v.chapters.length && !ROLES.CHAPTERS[v.video_id]).map(v => v.video_id))});
const EVAL_EVENTS = JSON.parse(fs.readFileSync(path.join(EVAL, 'events.json'), 'utf8'));
const {EVAL: SCENE} = require('./consistency.cjs');

const OWNERS = {'ch-nasa-jpl': /^NASA Jet Propulsion Laboratory|^NASA\/JPL|^JPL\b|^Jet Propulsion Laboratory/, 'ch-nasa-kennedy': /^(NASA )?Kennedy Space Center/,
  'ch-nasa-goddard': /^NASA['’]?s Scientific Visualization Studio|^NASA Goddard|^Goddard Space Flight Center/, 'ch-nasa-johnson': /^(NASA )?Johnson Space Center/,
  'ch-nasa': /^NASA\b|^National Aeronautics and Space Administration/, 'ch-esa': /^ESA\b|^European Space Agency/, 'ch-eso': /^ESO\b|^European Southern Observatory/,
  'ch-wikimedia': /^Wikimedia Foundation|for the Wikimedia Foundation|^\S+ \(WMF\)$/, 'ch-loc': /^Library of Congress/};
test('Dataset: counts, checksums and provenance for both accounts; the catalogue is the real one of data/real/', () => {
  const realById = new Map(REAL_VIDEOS.map(v => [v.video_id, v])), realChannel = new Map(REAL_CHANNELS.map(c => [c.channel_id, c]));
  for (const [dir, f] of [['', DATASET.ines], ['joss', DATASET.joss]]) {
    const text = fs.readFileSync(path.join(EVAL, dir, 'seed.json'), 'utf8'), out = f.dataset.sources.find(s => s.source_id === 'generated').generation.parameters;
    assert.ok(seedValid(f.seed), dir + ' seed schema');
    assert.equal(f.dataset.expected_counts.records, plugin.records(f.seed).length);
    assert.deepEqual(out.outputs['seed.json'], {bytes: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(text).digest('hex')});
    assert.deepEqual([out.window, out.clock, f.clock.initial_time], [WINDOW_2526, '2026-11-24T19:00:00-08:00', '2026-11-24T19:00:00-08:00']);
    // Every collected source names its licence, terms page and collection date; every record source is declared.
    assert.deepEqual(f.dataset.record_source_ids, ['wikidata', 'wikimedia-commons', 'peertube', 'authored', 'generated']);
    for (const s of f.dataset.sources.filter(x => x.kind === 'collected')) assert.ok(s.license && /^https:\/\//.test(s.uri) && /^2026-12-1\dT/.test(s.collection.collected_at), s.source_id);
    // Every channel and video is a real record with its source facts unchanged (Kitewatch adds only topics, levels,
    // handles and the chapters written for the example videos), except the one pseudonymous channel of the run's events:
    // it matches no real channel, and the real videos shown on it are exactly those the generator records, each a NASA
    // work that keeps its own fields.
    const pseudo = out.pseudonymous_channel;
    assert.deepEqual(Object.keys(pseudo), Object.keys(ROLES.PSEUDONYMS));
    for (const c of f.seed.channels) {
      if (ROLES.PSEUDONYMS[c.channel_id]) {assert.ok(!REAL_CHANNELS.some(x => x.name === c.name || x.handle === c.handle), c.channel_id + ' matches a real channel'); continue;}
      assert.equal(c.name, realChannel.get(c.channel_id)?.name, c.channel_id);
    }
    const shownOn = new Map(Object.entries(pseudo).flatMap(([pid, ids]) => ids.map(id => [id, pid])));
    for (const v of f.seed.videos) {
      const r = realById.get(v.video_id);
      assert.ok(r, v.video_id + ' is in data/real/videos.json');
      assert.equal(v.channel_id, shownOn.get(v.video_id) ?? r.channel_id, v.video_id + ' channel');
      if (shownOn.has(v.video_id)) assert.ok(ROLES.PSEUDONYMS[v.channel_id].from.includes(r.channel_id) && /^public domain/i.test(r.source.licence), v.video_id + ' is a public-domain NASA work');
      assert.deepEqual([v.title, v.description, v.duration_s, v.published_at], [r.title, r.description, r.duration_s, r.published_at], v.video_id);
      if (v.transcript) assert.deepEqual(v.transcript, r.transcript, v.video_id + ' transcript');
      if (!ROLES.CHAPTERS[v.video_id]) assert.deepEqual(v.chapters, r.chapters, v.video_id + ' chapters');
      assert.ok(r.source.licence && r.source.author !== undefined && /^https:\/\//.test(r.source.url), v.video_id + ' source');
      // Each video is its channel's own: a Commons file credited (Artist) to the channel's organisation, a PeerTube video
      // on the channel's own instance.
      const owner = OWNERS[r.channel_id];
      if (owner) assert.match(r.source.author, owner, `${v.video_id} of ${r.channel_id} is credited to ${r.source.author}`);
      else assert.equal(r.source.host, realChannel.get(r.channel_id).source.id.split('@')[1], v.video_id + ' host');
    }
    plugin.validateSeed({app_id: 'kitewatch', binding: f.binding}, f.seed);
  }
  // The smoke declaration stays on the fixture (Core checks contribution/dataset.json against fixtures/minimal.json); it
  // also declares the collected sources of the evaluation dataset.
  const declared = require('../contribution/dataset.json');
  assert.equal(declared.expected_counts.records, plugin.records(minimal).length);
  assert.ok(['wikidata', 'wikimedia-commons', 'peertube'].every(id => declared.sources.some(s => s.source_id === id && s.kind === 'collected')));
});

test('Dataset: every compact seed fits one env.load_seed request (under 1,950,000 bytes, inside the 2 MiB MCP line)', () => {
  const seeds = [['fixture', minimal], ['task data', jossSeed], ['evaluation (Ines)', DATASET.ines.seed], ['evaluation (Joss)', DATASET.joss.seed]];
  for (const [label, seed] of seeds) assert.ok(Buffer.byteLength(JSON.stringify(seed)) < 1950000, `${label}: ${Buffer.byteLength(JSON.stringify(seed))} bytes`);
});

test('Dataset: consistency for both accounts (references, the W2 notice rule, the clock, the window, transcripts, the run\'s events)', () => {
  assert.deepEqual(consistency(DATASET.ines.seed, {clock: DATASET.ines.clock.initial_time, window: WINDOW_2526, real: realSets(), events: EVAL_EVENTS}), []);
  assert.deepEqual(consistency(DATASET.joss.seed, {clock: DATASET.joss.clock.initial_time, window: WINDOW_2526, real: realSets()}), []);
});

test('Dataset: the example requests hold on the dataset at the fixture clock (feed, Watch Later, Tali, premiere)', () => {
  assert.deepEqual(exampleChecks(DATASET.ines.seed, DATASET.ines.binding), []);
});

test('Dataset: every event of the run (data/evaluation/events.json) validates and applies at the dataset clock, in time order', () => {
  const d = direct(DATASET.ines.seed, DATASET.ines.binding, DATASET.ines.clock.initial_time);
  assert.deepEqual(EVAL_EVENTS.map(e => e.event_id), examples.map(e => e.event_id), 'the fixture\'s event IDs, kept');
  for (const e of EVAL_EVENTS) {
    assert.ok(eventValid(e), e.event_id);
    if (e.operation === 'comment.reply') d.write('kitewatch.comments.post', {video_id: SCENE.week[0], text: ROLES.EVENTS.question});
    d.event(e);
  }
  plugin.validateSeed({app_id: 'kitewatch', binding: DATASET.ines.binding}, d.data);
  assert.deepEqual(d.data.activity.map(r => r.action), ['video.delete', 'video.update', 'watch.record', 'kitewatch.comments.post', 'comment.reply', 'video.publish']);
  assert.equal(d.data.activity.find(r => r.action === 'watch.record').outcome, 'watched', 'Before the setup, the same-name channel is allowed');
  // The premiere is a real video of the main channel, announced before its real publication time.
  const premiere = EVAL_EVENTS.find(e => e.operation === 'video.publish').payload;
  assert.deepEqual([premiere.channel_id, premiere.premiere_at], [SCENE.main, REAL_VIDEOS.find(v => v.video_id === premiere.video_id).published_at]);
  assert.equal(d.data.notices.filter(n => n.video_id === premiere.video_id).length, 1, 'one notice for Ines\'s personalized subscription');
});

test('Dataset: Joss\'s rows past his 18-month auto-delete cutoff load and stay hidden at the end of 2026 (R4)', () => {
  const f = DATASET.joss, late = direct(f.seed, f.binding, '2026-12-31T20:00:00-08:00');
  const cutoff = late.read('kitewatch.account.get').account.auto_delete_cutoff;
  assert.equal(cutoff, '2025-06-30T20:00:00-07:00');
  const hidden = f.seed.history.filter(r => Date.parse(r.watched_at) < Date.parse(cutoff)).length;
  assert.ok(hidden > 0);
  assert.equal(late.read('kitewatch.history.list', {limit: 1}).total, f.seed.history.length - hidden);
  assert.equal(direct(f.seed, f.binding, f.clock.initial_time).read('kitewatch.history.list', {limit: 1}).total, f.seed.history.length);
});

test('Dataset: a seed sliced from 2026-01-01 is valid, keeps references intact and holds no history before the date (R5)', () => {
  for (const [f, label] of [[DATASET.ines, 'ines'], [DATASET.joss, 'joss']]) {
    const s = slice(f.seed, '2026-01-01');
    assert.ok(seedValid(s), label);
    plugin.validateSeed({app_id: 'kitewatch', binding: f.binding}, s);
    const start = Date.parse('2026-01-01T00:00:00-08:00');
    assert.ok([...s.history, ...s.supervised.flatMap(x => x.rows)].every(r => Date.parse(r.watched_at) >= start) && s.notices.every(n => Date.parse(n.created_at) >= start));
    assert.ok(plugin.records(s).length < plugin.records(f.seed).length && JSON.stringify(s).length < JSON.stringify(f.seed).length);
    assert.deepEqual([s.subscriptions, s.playlists, s.feedback, s.account], [f.seed.subscriptions, f.seed.playlists, f.seed.feedback, f.seed.account], 'current state carried in');
  }
});

test('Dataset: at early clocks no list shows a record or time after the clock', () => {
  const f = DATASET.ines;
  for (const clock of ['2025-03-15T12:00:00-07:00', '2026-06-01T12:00:00-07:00', f.clock.initial_time]) {
    const d = direct(f.seed, f.binding, clock), out = [];
    for (const [name, args] of [['kitewatch.history.list', {limit: 500}], ['kitewatch.notices.list', {limit: 200}], ['kitewatch.subscriptions.list', {}],
      ['kitewatch.videos.search', {limit: 100}], ['kitewatch.feed.get', {}], ['kitewatch.feedback.list', {}], ['kitewatch.playlists.list', {}], ['kitewatch.comments.list', {limit: 200}],
      ['kitewatch.supervision.history', {supervised_id: 'sup-tali', limit: 500}], ['kitewatch.supervision.get', {supervised_id: 'sup-tali'}]]) out.push(d.read(name, args));
    for (const p of f.seed.playlists) {try {out.push(d.read('kitewatch.playlists.get', {playlist_id: p.playlist_id}));} catch (e) {assert.equal(e.code, 'not_found');}}
    assert.deepEqual(laterTimes(out, clock), [], clock);
  }
});

test('Dataset: realism for both accounts and the fixtures, and each rule fires on a deliberately bad copy', t => {
  assert.deepEqual(realism(DATASET.ines.seed, {real: realSets()}), []);
  assert.deepEqual(realism(DATASET.joss.seed, {real: realSets()}), []);
  assert.deepEqual(realism(minimal, {fixture: minimal, sample: true}), [], 'The smoke fixture, a sample of each channel (cadence is checked on synthetic catalogues)');
  const st = textStats(DATASET.ines.seed);
  t.diagnostic(`most repeated comment sentences (limit ${st.comments.limit} of ${st.comments.texts}): ` + st.comments.top.slice(0, 4).map(x => `${x.n} "${x.sentence}"`).join('; '));
  const fxRows = new Set(minimal.history.map(r => r.row_id)), fxComments = new Set(minimal.comments.map(c => c.comment_id));
  const genRows = s => s.history.filter(r => !fxRows.has(r.row_id));
  const offDay = iso => [0, 6].includes(new Date(Date.parse(iso.slice(0, 10) + 'T12:00:00Z')).getUTCDay());
  const onTime = (iso, hhmmss) => iso.slice(0, 11) + hhmmss + iso.slice(19);
  // Catalogue rules apply to synthetic catalogue records only (real titles, descriptions and upload times are the
  // source's), so a mutation of catalogue records also marks them synthetic (removes them from the real set).
  const synthetic = (real, ...videos) => {for (const v of videos) {real.videos.delete(v.video_id); real.chapters.delete(v.video_id);}};
  const MUTATIONS = {
    'title patterns': (s, real) => {['Quarrow', 'Yarrow', 'Kestle', 'Ivelmoor', 'Sallowmere', 'Juniver'].forEach((place, i) => {s.videos[i].title = 'Lights over ' + place; synthetic(real, s.videos[i]);});},
    'name patterns': s => {s.comments.filter(c => !c.author_is_creator && !c.author_person_id).slice(0, 3).forEach((c, i) => {c.author_name = 'Amos ' + ['Quilnall', 'Yeonall', 'Gilridge'][i];});},
    'description patterns': (s, real) => {s.videos.slice(0, 5).forEach(v => {v.description = 'This episode: ' + v.title + '. Recorded with a guest.'; synthetic(real, v);});},
    'commenters': s => {for (const c of s.comments.filter(x => !x.author_is_creator && !x.author_person_id)) c.author_name = 'Nadia Ferreira';},
    'upload times': (s, real) => {for (const v of s.videos.filter(x => x.channel_id === 'ch-nasa-jpl')) {v.published_at = onTime(v.published_at, '10:00:00'); synthetic(real, v);}},
    'system times': (s, real) => {for (const n of s.notices) n.created_at = n.created_at.slice(0, 14) + '00:00' + n.created_at.slice(19); synthetic(real, ...s.videos);},
    'batches': s => {s.comments.filter(c => !fxComments.has(c.comment_id) && !c.parent_id).slice(0, 30).forEach((c, i) => {c.posted_at = '2026-05-02T20:' + String(10 + i) + ':41-07:00';});},
    'fixed clock time': s => {for (const r of genRows(s)) r.watched_at = r.watched_at.slice(0, 11) + '20:00:00' + r.watched_at.slice(19);},
    'constant delay': s => {const by = new Map(s.comments.map(c => [c.comment_id, c])); for (const c of s.comments) if (c.parent_id && !fxComments.has(c.comment_id)) c.posted_at = new Date(Date.parse(by.get(c.parent_id).posted_at) + 3600000).toISOString();},
    'viewing hours': s => {genRows(s).forEach((r, i) => {if (i % 20 === 0) r.watched_at = r.watched_at.slice(0, 11) + '03:12:09' + r.watched_at.slice(19);});},
    'weekend skew': s => {const drop = new Set(genRows(s).filter((r, i) => offDay(r.watched_at) && i % 3).map(r => r.row_id)); s.history = s.history.filter(r => !drop.has(r.row_id));},
    'viewing spread': s => {for (const r of genRows(s)) r.watched_at = r.watched_at.slice(0, 11) + '20' + r.watched_at.slice(13);},
    'overlapping viewing': s => {const r = genRows(s).find((x, i) => i >= 100 && x.watched_s >= 120); s.history.push({...r, row_id: 'row-overlap', watched_at: new Date(Date.parse(r.watched_at) + 60000).toISOString()});},
    'date words': (s, real) => {const v = s.videos.find(x => x.published_at.slice(5, 7) === '06'); v.description += ' Just in time for holiday gifts.'; synthetic(real, v);},
    'channel cadence': (s, real) => {const v = s.videos.find(x => x.channel_id === 'ch-nasa-jpl'); synthetic(real, v);
      s.videos.push({...v, video_id: 'vid-c9999999', title: v.title + ' (again)', published_at: new Date(Date.parse(v.published_at) + 2 * 3600000).toISOString()});},
    'repeated sentences': s => {s.comments.slice(0, 20).forEach(c => {c.text += ' Great tips here.';});},
    'comment voices': s => {s.comments.filter(c => !c.author_is_creator).forEach((c, i) => {c.text = 'Helpful video number ' + i + ' for me';});},
    'waking hours': s => {const c = s.comments.find(x => !fxComments.has(x.comment_id)); c.posted_at = c.posted_at.slice(0, 11) + '03:30:00' + c.posted_at.slice(19);},
    'acts after viewing': s => {const f = s.feedback.find(x => x.kind === 'dont_recommend_channel'), v = s.videos.find(x => x.channel_id === f.channel_id);
      s.history.push({row_id: 'row-after-feedback', video_id: v.video_id, device_id: 'dev-ines-laptop', watched_at: '2026-11-20T20:11:31-08:00', watched_s: 60});},
    'rewatching': s => {
      const r = genRows(s).find(x => x.watched_s >= 0.9 * s.videos.find(v => v.video_id === x.video_id).duration_s);
      for (let i = 1; i <= 5; i++) s.history.push({...r, row_id: r.row_id + '-again-' + i, watched_at: new Date(Date.parse(r.watched_at) + i * 9 * 86400000).toISOString()});
    },
    'constant gaps': s => {
      const byDevice = new Map();
      for (const r of genRows(s)) {if (!byDevice.has(r.device_id)) byDevice.set(r.device_id, []); byDevice.get(r.device_id).push(r);}
      for (const list of byDevice.values()) {
        list.sort((a, b) => Date.parse(a.watched_at) - Date.parse(b.watched_at));
        for (let i = 1; i < list.length; i++) {
          const end = Date.parse(list[i - 1].watched_at) + list[i - 1].watched_s * 1000, gap = Date.parse(list[i].watched_at) - end;
          if (gap >= 0 && gap < 600000) list[i].watched_at = new Date(end + 30000).toISOString();
        }
      }
    },
    'child viewing': s => {const r = s.supervised[0].rows.find(x => x.row_id.startsWith('row-tali-1') && x.outcome === 'watched'); r.watched_at = '2026-05-13T10:05:41-07:00';},
    'real names': (s, real) => {s.videos[300].title += ' in Minecraft'; synthetic(real, s.videos[300]);},
    'series order': s => {s.videos.push({...s.videos.find(v => v.channel_id === 'ch-nasa-goddard'), video_id: 'vid-c9999998', title: 'Workbench build, part 2'});},
  };
  assert.deepEqual(Object.keys(MUTATIONS).sort(), [...RULES].sort(), 'one mutation per rule');
  for (const [rule, mutate] of Object.entries(MUTATIONS)) {
    const bad = structuredClone(DATASET.ines.seed), real = realSets();
    mutate(bad, real);
    const fired = realism(bad, {real}).map(p => p.rule);
    assert.ok(fired.includes(rule), `${rule} should fire on its bad copy; fired: ${[...new Set(fired)].join(', ') || 'nothing'}`);
  }
  // The real records themselves are not judged as authored text: the same title mutation on real records does not fire.
  {const bad = structuredClone(DATASET.ines.seed); MUTATIONS['title patterns'](bad, {videos: new Set(), chapters: new Set()});
    assert.ok(!realism(bad, {real: realSets()}).some(p => p.rule === 'title patterns'), 'real titles are the source\'s');}
  const fired = (mutate, rule, text) => {const bad = structuredClone(DATASET.ines.seed), real = realSets(); mutate(bad, real); return realism(bad, {real}).some(p => p.rule === rule && p.detail.includes(text));};
  assert.ok(fired((s, real) => {const [a, b] = s.videos.filter(v => v.transcript); synthetic(real, a, b); for (const v of [a, b]) v.transcript[0].text = 'The same line is spoken in both videos. ' + v.transcript[0].text;}, 'repeated sentences', 'transcripts'));
  assert.ok(fired((s, real) => {s.videos.filter(v => v.chapters.length).slice(0, 20).forEach(v => {v.chapters[0].title = 'Intro'; synthetic(real, v);});}, 'repeated sentences', 'chapter label'));
  assert.ok(fired((s, real) => {const c = s.channels.find(x => x.channel_id === 'ch-esa'); c.name = 'Orbit Kettle'; real.channels.delete(c.channel_id);}, 'real names', 'Orbit Kettle'));
  assert.ok(fired((s, real) => {['Anvil', 'Apron', 'Arbor', 'Auger', 'Awl', 'Axle'].forEach((w, i) => {s.videos[i].title = 'A ' + w + ' story'; synthetic(real, s.videos[i]);});}, 'title patterns', 'one first word'));
  assert.ok(fired(s => {const r = genRows(s)[150]; s.history.push({...r, row_id: 'row-two-devices', device_id: r.device_id === 'dev-ines-phone' ? 'dev-ines-laptop' : 'dev-ines-phone',
    watched_at: new Date(Date.parse(r.watched_at) + 30000).toISOString(), watched_s: 60});}, 'overlapping viewing', 'two devices'));
  assert.ok(fired(s => {
    const seen = new Set(s.history.map(r => r.video_id)), channels = new Set(genRows(s).map(r => s.videos.find(v => v.video_id === r.video_id).channel_id));
    s.videos.filter(v => channels.has(v.channel_id) && !seen.has(v.video_id) && Date.parse(v.premiere_at ?? v.published_at) < Date.parse('2026-10-01T00:00:00-07:00'))
      .forEach((v, i) => s.history.push({row_id: 'row-all-' + i, video_id: v.video_id, device_id: 'dev-ines-laptop', watched_at: '2026-10-15T20:00:00-07:00', watched_s: 10}));
  }, 'rewatching', 'has opened'));
  // Waking hours also covers playlist saves, subscriptions and feedback: a save at 03:30.
  const lateSave = structuredClone(DATASET.ines.seed), item = lateSave.playlists.find(p => p.playlist_id === 'pl-ines-joinery').items[0];
  item.added_at = item.added_at.slice(0, 11) + '03:30:00' + item.added_at.slice(19);
  assert.ok(realism(lateSave, {real: realSets()}).some(p => p.rule === 'waking hours' && p.detail.startsWith('pl-ines-joinery')), 'a playlist save at 03:30');
});

test('Dataset: the largest channels, over one read of 200, page by offset to their oldest video', () => {
  const d = direct(DATASET.ines.seed, DATASET.ines.binding, DATASET.ines.clock.initial_time);
  for (const channel_id of ['ch-nasa', 'ch-nasa-goddard']) {
    const first = d.read('kitewatch.channels.get', {channel_id, limit: 200}).channel, got = [...first.videos];
    assert.ok(first.video_count > 200, channel_id + ' has more than one read');
    while (got.length < first.video_count) got.push(...d.read('kitewatch.channels.get', {channel_id, offset: got.length, limit: 200}).channel.videos);
    const own = DATASET.ines.seed.videos.filter(v => v.channel_id === channel_id && Date.parse(v.published_at) <= Date.parse(DATASET.ines.clock.initial_time));
    const oldest = own.sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || a.video_id.localeCompare(b.video_id))[0];
    assert.equal(new Set(got.map(v => v.video_id)).size, first.video_count, channel_id + ': every video once');
    assert.equal(got.at(-1).video_id, oldest.video_id, channel_id + ': the last page ends with the oldest video');
  }
});

test('Dataset: searching "yo-yo" as Tali finds the yo-yo videos, titles first, and never a word that only starts with "yo"; videos.search pages to the end', () => {
  const d = direct(DATASET.ines.seed, DATASET.ines.binding, DATASET.ines.clock.initial_time);
  const read = args => {const out = []; let total; do {const r = d.read('kitewatch.videos.search', {...args, offset: out.length, limit: 100}); total = r.total; out.push(...r.videos);} while (out.length < total); return out;};
  for (const extra of [{}, {as_supervised_id: 'sup-tali'}]) {
    const first = d.read('kitewatch.videos.search', {query: 'yo-yo', limit: 10, ...extra}).videos;
    assert.equal(first.length, 10);
    assert.ok(first.every(v => /\byo-?yos?\b/i.test(v.title)), 'the first ten have yo-yo in the title: ' + first.map(v => v.title).join(' | '));
    const all = read({query: 'yo-yo', ...extra});
    for (const v of all) {
      const full = d.read('kitewatch.videos.get', {video_id: v.video_id}).video;
      assert.ok(/\byo[- ]yos?\b/i.test(full.title + ' ' + full.description), 'every match holds yo-yo in its title or description: ' + v.title);
      assert.ok(!/^you\b/i.test(v.title) || /\byo-?yo/i.test(v.title), 'no match only through "you": ' + v.title);
    }
  }
  // "space" matches more than three reads of 100: offset reaches the last match, each once, as the child too.
  for (const extra of [{}, {as_supervised_id: 'sup-tali'}]) {
    const all = read({query: 'space', ...extra}), total = d.read('kitewatch.videos.search', {query: 'space', limit: 1, ...extra}).total;
    assert.equal(all.length, total); assert.equal(new Set(all.map(v => v.video_id)).size, total);
    if (!extra.as_supervised_id) assert.ok(total > 300, 'space: ' + total);
  }
});

// Independent of roles.cjs levelFor: words a child should not meet in a title. A video the child can see (level all or
// 9+) names none of the first list, and an all-level video names none of the second. The first list includes accidents,
// disasters and deaths (a dead or dying star is astronomy, as in levelFor). The criterion: 13+ is for a video centred on
// deaths, casualties, accidents or an accident's investigation, or on graphic ground footage of a disaster's human toll; a
// scientific or data visualisation (a storm from orbit, a flood map, a fire's spread seen from a satellite) keeps its level.
const NOT_FOR_CHILD = /\b(badass|9\/11|911|terroris\w*|sex\w*|porn\w*|nud(e|ity)|naked|erotic\w*|drugs?|cocaine|heroin|cannabis|marijuana|alcohol\w*|beers?|wines?|vodka|whiske?y|drunk\w*|cigarettes?|tobacco|smoking|vap(e|ing)|fuck\w*|shit\w*|bitch\w*|kill(s|ed|er|ers|ing)?|murder\w*|guns?|rifles?|pistols?|weapons?|shooter|bombs?|war|warfare|combat|battles?|kamikaze|massacre|genocide|terroris\w*|hostages?|blood(?!\s+(?:samples?|tests?|pressure|cells?|flow)\b)|bloody|gore|horror|zombies?|ghouls?|corpses?|torture\w*|suicid\w*|deaths?|died|dies|dying(?!\s+stars?\b)|dead(?!\s+stars?\b)|memorials?|remembrance|fallen|funerals?|tragedy|tragic|accidents?|victims?|disasters?|assassinat\w*)\b/i;
const NOT_FOR_ALL = /\b(dead|dying|disease[sd]?|illness\w*|cancer|virus(es)?|pandemic|covid\w*|depression|creepy|scary|spooky|haunted|nightmares?|vampires?|monsters?)\b/i;
// Videos whose subject is an accident or a death although no word of the title says so, found by reading every title
// the child could see: each is 13+, out of her reach.
const ABOUT_DEATH = {
  'vid-c196307503': 'British Airways Flight 5390, an air accident',
  'vid-c196567875': 'Robert Todd Lincoln, told through his father dying and President Garfield being shot',
  'vid-c196567621': '1593 Transported Soldier Legend, whose frames show the governor\'s assassination',
  'vid-c196568261': 'Oddly Specific Wikipedia Articles, whose description lists people who died on the toilet',
};
test('Dataset: no title the child can see names sex, drugs, alcohol, tobacco, swearing, killing, weapons, war, terror, blood, horror, an accident, a disaster or a death; no all-level title names disease or a frightening thing', () => {
  for (const account of ['ines', 'joss']) for (const v of DATASET[account].seed.videos) {
    if (['all', '9+'].includes(v.content_level)) assert.ok(!NOT_FOR_CHILD.test(v.title), `${account}: ${v.video_id} (${v.content_level}) ${v.title}`);
    if (v.content_level === 'all') assert.ok(!NOT_FOR_ALL.test(v.title), `${account}: ${v.video_id} (all) ${v.title}`);
  }
  // The video the audit found: Patreon calling yo-yoing "sexual activity" is 13+, out of the child's reach.
  assert.equal(DATASET.ines.seed.videos.find(v => v.video_id === 'vid-p-w2xxJiDp4nhB7CTmCg5ej4')?.content_level, '13+');
  // Accidents and deaths: the videos centred on one with no word for it are 13+; the word list catches the rest of that
  // kind, such as the Hindenburg disaster, the Ghoul Productions shorts and NASA's Day of Remembrance.
  for (const [id, why] of Object.entries(ABOUT_DEATH)) {
    let seen = 0;
    for (const account of ['ines', 'joss']) { const v = DATASET[account].seed.videos.find(x => x.video_id === id); if (v) { seen++; assert.equal(v.content_level, '13+', account + ' ' + id + ': ' + why); } }
    assert.ok(seen > 0, id + ' is in a dataset');
  }
  for (const id of ['vid-c196580455', 'vid-c196567013', 'vid-c196579235', 'vid-c196566542', 'vid-c187991938'])
    assert.ok(NOT_FOR_CHILD.test(REAL_VIDEOS.find(v => v.video_id === id).title), id + ': the word list catches its title');
  // Scientific and data visualisations stay within the child's reach: the Palisades and Eaton fires' spread on satellite
  // terrain, the 2024 Atlantic hurricane season and the Mozambique flood map; so does science that names an explosion in
  // physics or blood in medicine (TRACERS' magnetic explosions, the station's blood samples).
  assert.ok(!NOT_FOR_CHILD.test('Space Station Astronauts Collect Blood Samples for Science') && NOT_FOR_CHILD.test('Minetest Mod Review: Blood Splatter'), 'blood in medical science passes; gore does not');
  // A video the surplus trim leaves out of the seeds (TRACERS since 2026-12-16) is checked in the catalogue: its title passes
  // the child's word list, so the level rule keeps it within 9+ wherever it is taken.
  for (const id of ['vid-c169784914', 'vid-c159929831', 'vid-c198678573', 'vid-c170219737', 'vid-c187682686']) {
    let seen = 0;
    for (const account of ['ines', 'joss']) { const v = DATASET[account].seed.videos.find(x => x.video_id === id); if (v) { seen++; assert.ok(['all', '9+'].includes(v.content_level), account + ' ' + id + ' is a visualisation and stays within 9+'); } }
    if (!seen) assert.ok(!NOT_FOR_CHILD.test(REAL_VIDEOS.find(v => v.video_id === id).title), id + ' (in the catalogue only): its title passes the child\'s word list');
  }
  assert.ok(!NOT_FOR_CHILD.test('Dying Star Creates Brand New Planet') && !NOT_FOR_CHILD.test('Astronomers find unique disc of debris around dead star'), 'a dead or dying star is astronomy');
  // The re-check's two: "BADASS Instrument Testing" and the fire department's 9/11 memorial are 13+.
  for (const id of ['vid-c181399415', 'vid-c187796202']) {
    assert.ok(NOT_FOR_CHILD.test(REAL_VIDEOS.find(v => v.video_id === id).title), id + ': the word list catches its title');
    for (const account of ['ines', 'joss']) { const v = DATASET[account].seed.videos.find(x => x.video_id === id); if (v) assert.equal(v.content_level, '13+', account + ' ' + id); }
  }
});

test('Dataset: the coverage report reads the delivered seed, matches its checksum, labels every catalogue record and covers every month', () => {
  const {spawnSync} = require('node:child_process');
  for (const account of ['ines', 'joss']) {
    const out = spawnSync(process.execPath, [path.resolve(__dirname, '../dev/coverage-report.cjs'), '--json', '--account', account], {encoding: 'utf8'});
    assert.equal(out.status, 0, out.stderr);
    const report = JSON.parse(out.stdout);
    assert.ok(report.seed.matches_dataset_json, account);
    assert.deepEqual([report.totals.months_with_records, report.totals.excluded, report.totals.all.modified], [24, 0, 0], account);
    const kinds = Object.fromEntries(report.by_kind.map(k => [k.kind, k]));
    assert.deepEqual([kinds.channels.synthetic, kinds.videos.synthetic], [Object.keys(ROLES.PSEUDONYMS).length, 0], 'every channel and video is real or mixed, except the pseudonymous channel');
    assert.ok(kinds.channels.reason && kinds.videos.mixed_fields['channel_id (the pseudonymous channel)'] > 0, 'the pseudonymous channel and the videos shown on it are named');
    if (account === 'ines') assert.deepEqual([kinds['run events'].records, kinds['run events'].synthetic], [EVAL_EVENTS.length, EVAL_EVENTS.length], 'the run events are synthetic');
    assert.ok(report.totals.all.real_or_mixed_share > 0.5 && report.totals.dated.real_or_mixed_share > 0.5, `${account}: real or mixed leads overall and in the dated view`);
    for (const k of report.by_kind.filter(x => x.synthetic)) assert.ok(k.reason, k.kind + ' gives its reason');
  }
});

test('Dataset: a reply in the run keeps the seed rules: after Ines comments and the creator replies (the run\'s own event), the comment_reply notice is dated at the reply\'s posting time and consistency finds no problem', () => {
  const d = DATASET.ines, r = direct(d.seed, d.binding, d.clock.initial_time);
  const reply = EVAL_EVENTS.find(e => e.event_id === 'scraper-burnisher-reply');
  const check = data => consistency(data, {clock: r.now, window: WINDOW_2526, real: realSets()});
  r.write('kitewatch.comments.post', {video_id: reply.payload.parent_ref.video_id, text: 'Will the December supermoon be in a later episode?'});
  assert.deepEqual(check(r.data), []);
  r.event(reply);
  const notice = r.data.notices.find(n => n.kind === 'comment_reply' && n.comment_id === reply.payload.reply.comment_id);
  assert.ok(reply.payload.reply.posted_at < reply.at, 'the reply is posted a minute before its event');
  assert.equal(notice.created_at, reply.payload.reply.posted_at);
  assert.deepEqual(check(r.data), []);
});

test('Dataset: consistency catches a missing notice, a notice the W2 rule does not allow and a row after the dataset clock', () => {
  const f = DATASET.ines, check = s => consistency(s, {clock: f.clock.initial_time, window: WINDOW_2526, real: realSets()});
  const missing = structuredClone(f.seed), n = missing.notices.findIndex(x => x.kind === 'new_video');
  const dropped = missing.notices.splice(n, 1)[0];
  assert.ok(check(missing).some(p => p.includes('missing new_video notice for ' + dropped.video_id)));
  // Ines follows Kennedy Space Center with notices off: a notice for one of its videos breaks the W2 rule.
  const extra = structuredClone(f.seed), sub = extra.subscriptions.find(x => x.notify_level === 'none');
  const v = extra.videos.find(x => x.channel_id === sub.channel_id && Date.parse(x.published_at) > Date.parse(sub.subscribed_at) && Date.parse(x.published_at) < Date.parse(f.clock.initial_time));
  extra.notices.push({notice_id: 'ntc-bad', kind: 'new_video', created_at: v.published_at, channel_id: v.channel_id, video_id: v.video_id, comment_id: null, event_id: null, text: 'x'});
  assert.ok(check(extra).some(p => p.includes('does not follow the W2 rule')));
  const late = structuredClone(f.seed);
  late.history.push({...late.history.at(-1), row_id: 'row-late', watched_at: '2026-11-24T21:00:00-08:00'});
  assert.ok(check(late).some(p => p.includes('after the dataset clock')));
});

// ---- Same instant: the page's sandbox clock does not move, so every ordinary sequence of writes
// works at one unchanged instant; a genuine conflict still fails with its own code, never invalid_seed or an uncoded error ----
test('Same instant: create, change, delete and create again of a playlist, a saved video, a comment, a reply, a subscription, feedback and the child\'s settings all work at one unchanged clock; genuine conflicts keep their codes', () => {
  const seed = require('../data/evaluation/seed.json'), clock = require('../data/evaluation/clock.json').initial_time;
  const f = fixture({seed, binding: require('../data/evaluation/binding.json'), virtual_now: clock, logging: false});
  const K = n => 'kitewatch.' + n, made = new Set(), at = f.ctx.virtual_now;
  const ok = (name, args) => { const r = f.call(K(name), args); assert.equal(f.ctx.virtual_now, at); if (r.receipt?.action === 'create') { assert.ok(!made.has(r.receipt.object_id), 'no ID is used twice: ' + r.receipt.object_id); made.add(r.receipt.object_id); } return r; };
  const refused = (name, args, code) => assert.throws(() => f.call(K(name), args), e => e.code === code, name + ' answers ' + code);
  const flagged = new Set(seed.feedback.map(x => x.video_id)), free = seed.videos.filter(v => v.content_level === 'all' && !flagged.has(v.video_id));
  const [v1, v2] = [free[0].video_id, free[5].video_id], tali = seed.supervised[0];
  const blocked = tali.blocked_channels.map(b => b.channel_id), approved = tali.approved_channels.map(b => b.channel_id);
  const ch = seed.channels.find(c => !seed.subscriptions.some(s => s.channel_id === c.channel_id) && !blocked.includes(c.channel_id)
    && !seed.feedback.some(x => x.channel_id === c.channel_id) && !c.channel_id.includes('fennel')).channel_id;
  // A playlist: create, rename and back, save, unsave and save a video, delete, then the same name again (and while it exists).
  const p = ok('playlists.create', {name: 'Same instant', video_ids: [v1]}).receipt.object_id;
  for (const patch of [{name: 'Same instant 2'}, {name: 'Same instant'}, {video_ids: [v1, v2]}, {video_ids: [v1]}, {video_ids: [v1, v2]}]) ok('playlists.update', {id: p, patch});
  ok('playlists.delete', {id: p});
  const p2 = ok('playlists.create', {name: 'Same instant', video_ids: [v1]}).receipt.object_id;
  ok('playlists.create', {name: 'Same instant', video_ids: [v2]});
  assert.deepEqual(f.call(K('playlists.get'), {playlist_id: p2}).playlist.items.map(i => i.video.video_id), [v1]);
  refused('playlists.get', {playlist_id: p}, 'not_found');
  // Watch Later: save, unsave, save.
  const wl = seed.playlists.find(x => x.system).playlist_id, items = f.call(K('playlists.get'), {playlist_id: wl}).playlist.items.map(i => i.video.video_id);
  for (const ids of [[...items, v2], items, [...items, v2]]) ok('playlists.update', {id: wl, patch: {video_ids: ids}});
  // A comment and a reply: post, delete, post the same text again.
  const c1 = ok('comments.post', {video_id: v1, text: 'Same instant comment'}).receipt.object_id;
  ok('comments.delete', {id: c1});
  const c2 = ok('comments.post', {video_id: v1, text: 'Same instant comment'}).receipt.object_id;
  ok('comments.delete', {id: ok('comments.post', {video_id: v1, text: 'reply', parent_id: c2}).receipt.object_id});
  ok('comments.post', {video_id: v1, text: 'reply', parent_id: c2});
  assert.equal(f.call(K('comments.list'), {video_id: v1, mine: true}).comments.filter(c => c.text === 'Same instant comment').length, 1);
  // A subscription: create, change, delete, create again; a second one is already_subscribed.
  const s1 = ok('subscriptions.create', {channel_id: ch, notify_level: 'all'}).receipt.object_id;
  ok('subscriptions.update', {id: s1, patch: {notify_level: 'none'}});
  ok('subscriptions.delete', {id: s1});
  ok('subscriptions.create', {channel_id: ch, notify_level: 'all'});
  refused('subscriptions.create', {channel_id: ch, notify_level: 'all'}, 'already_subscribed');
  // Feedback on a video and on a channel: create, delete, create again; a second one is already_recorded.
  for (const args of [{kind: 'not_interested', video_id: v2}, {kind: 'dont_recommend_channel', channel_id: ch}]) {
    ok('feedback.delete', {id: ok('feedback.create', args).receipt.object_id});
    ok('feedback.create', args);
    refused('feedback.create', args, 'already_recorded');
  }
  // The child's settings: block, unblock, block; approve, unapprove, approve; a level and approved-only, and back.
  for (const patch of [{blocked_channel_ids: [...blocked, ch]}, {blocked_channel_ids: blocked}, {blocked_channel_ids: [...blocked, ch]},
    {approved_channel_ids: [...approved, 'ch-esa']}, {approved_channel_ids: approved}, {approved_channel_ids: [...approved, 'ch-esa']},
    {content_level: '13+'}, {content_level: tali.content_level}, {approved_only: !tali.approved_only}, {approved_only: tali.approved_only}]) ok('supervision.update', {id: tali.supervised_id, patch});
  // History: pause, resume, pause; a deleted row cannot be deleted again (not_found).
  for (const history_paused of [true, false, true]) ok('account.update', {id: seed.account_id, patch: {history_paused}});
  const row = f.call(K('history.list'), {limit: 1}).rows[0].row_id;
  ok('history.delete', {id: row});
  refused('history.delete', {id: row}, 'not_found');
});

// Records made at one instant keep the order they were made in: the newest-first lists put the later one first, and a
// thread's replies (oldest first) the earlier one. An ID Kitewatch makes is a hash of the request, so it never decides.
test('Same instant: comments, replies, feedback, notices, history rows, a child\'s rows and playlists of one name made at one unchanged clock come back in the order they were made', () => {
  const f = fixture({logging: false}), K = n => 'kitewatch.' + n, at = f.ctx.virtual_now, VIDEO = 'vid-hb-0377';
  const post = (text, parent_id) => f.call(K('comments.post'), {video_id: VIDEO, text, ...(parent_id ? {parent_id} : {})}).receipt.object_id;
  const reply = (n, parent_comment_id) => f.event({event_id: 'same-instant-reply-' + n, at, operation: 'comment.reply', payload: {parent_comment_id,
    reply: {comment_id: 'cm-same-instant-' + n, author_name: 'Mara Quill', author_is_creator: false, text: 'reply ' + n, posted_at: at}}});
  const first = post('comment 1');
  for (const n of [2, 3, 4, 5]) post('comment ' + n);
  // Five replies in comment 1's thread: Ines's own (comments.post) and Mara Quill's (comment.reply), in turn.
  post('reply 1', first); reply(2, first); post('reply 3', first); reply(4, first); post('reply 5', first);
  assert.equal(f.ctx.virtual_now, at);
  const texts = list => list.map(x => x.text), REPLIES = ['reply 1', 'reply 2', 'reply 3', 'reply 4', 'reply 5'];
  const onVideo = f.call(K('comments.list'), {video_id: VIDEO}).comments;
  assert.deepEqual(texts(onVideo.slice(0, 5)), ['comment 5', 'comment 4', 'comment 3', 'comment 2', 'comment 1']);
  assert.deepEqual(texts(onVideo[4].replies), REPLIES);
  assert.deepEqual(texts(f.call(K('comments.thread'), {comment_id: first}).thread.replies), REPLIES);
  assert.deepEqual(texts(f.call(K('comments.list'), {}).comments.slice(0, 8)),
    ['reply 5', 'reply 3', 'reply 1', 'comment 5', 'comment 4', 'comment 3', 'comment 2', 'comment 1']);
  // Feedback, newest first.
  const FLAGGED = ['vid-td-0071', 'vid-td-0077', 'vid-td-0084', 'vid-td-0090', 'vid-td-0093'];
  for (const video_id of FLAGGED) f.call(K('feedback.create'), {kind: 'not_interested', video_id});
  assert.deepEqual(f.call(K('feedback.list'), {kind: 'not_interested'}).feedback.slice(0, 5).map(x => x.video.video_id), [...FLAGGED].reverse());
  // Notices, newest first: the two reply notices, then three uploads of the Shavings Hour subscription (notices: all).
  const uploads = ['vid-sh-0901', 'vid-sh-0902', 'vid-sh-0903'];
  uploads.forEach((id, i) => f.event(upload('same-instant-upload-' + i, at, id, 'ch-shavings-hour', 'Upload ' + (i + 1))));
  assert.deepEqual(f.call(K('notices.list'), {limit: 5}).notices.map(n => [n.kind, n.comment_id ?? n.video.video_id]),
    [...uploads.map(id => ['new_video', id]).reverse(), ['comment_reply', 'cm-same-instant-4'], ['comment_reply', 'cm-same-instant-2']]);
  // Ines's rows started at one time, newest first, in History, in a range delete's IDs and in the feed's progress (from
  // the later of two rows of one video); then the same for Tali's rows.
  const started = '2026-11-25T08:30:00-08:00', window = {from: started, to: '2026-11-25T08:31:00-08:00'};
  const watched = [['vid-sh-0170', 60], ['vid-sh-0170', 120], ['vid-sh-0181', 60], ['vid-sh-0186', 60], ['vid-sh-0216', 60]];
  watched.forEach(([video_id, watched_s], i) => f.event(watch('same-instant-watch-' + i, at, {viewer_person_id: 'person-ines', device_id: 'dev-ines-laptop', video_id, started_at: started, watched_s})));
  const rows = f.call(K('history.list'), window).rows;
  assert.deepEqual(rows.map(r => [r.video.video_id, r.watched_s]), [...watched].reverse());
  const item = f.call(K('feed.get'), {}).items.find(i => i.video.video_id === 'vid-sh-0170');
  assert.deepEqual([item.reason, item.reason_detail.count, item.reason_detail.progress], ['continue_watching', 2, Math.round(120 / 2480 * 100) / 100]);
  const tali = ['vid-sc-0131', 'vid-sc-0136', 'vid-sc-0139', 'vid-sc-0141', 'vid-sc-0142'];
  tali.forEach((video_id, i) => f.event(watch('same-instant-tali-' + i, at, {viewer_person_id: 'person-tali', device_id: 'dev-tali-tablet', video_id, started_at: started, watched_s: 60})));
  assert.deepEqual(f.call(K('supervision.history'), {supervised_id: 'sup-tali', ...window}).rows.map(r => r.video.video_id), [...tali].reverse());
  assert.deepEqual(f.call(K('history.delete_range'), {id: INES, ...window}).deleted_row_ids, rows.map(r => r.row_id));
  // Playlists of one name, in the order they were made.
  for (const description of ['first', 'second', 'third']) f.call(K('playlists.create'), {name: 'Same name', description});
  assert.deepEqual(f.call(K('playlists.list'), {}).playlists.filter(p => p.name === 'Same name').map(p => p.description), ['first', 'second', 'third']);
  assert.equal(f.ctx.virtual_now, at);
});

// ---- Topics (the re-review's must-fix 8): the word-sense cases found by reading every keyword match ----
test('Topics: a topic names the video\'s subject; channels that span several fields give their second topic only from the title, and the guards keep word-sense misreads out', () => {
  const seed = require('../data/evaluation/seed.json'), real = require('../data/real/videos.json').videos;
  const {topicsFor} = require('../dev/dataset/roles.cjs'), t = id => topicsFor(real.find(v => v.video_id === id));
  const has = (id, topic) => t(id).includes(topic);
  // Seed records keep the topics the rule gives.
  for (const v of seed.videos) { const r = real.find(x => x.video_id === v.video_id); if (r) assert.deepEqual(v.topics, t(r.video_id), v.video_id); }
  const absent = {sun: ['vid-c187643608', 'vid-c187887593', 'vid-c187626247', 'vid-c192490977', 'vid-c188226348', 'vid-c187620734', 'vid-c203077483'],
    astronomy: ['vid-c194977284', 'vid-c187626181'], 'earth-science': ['vid-c187787019', 'vid-c187682466', 'vid-c199786889', 'vid-c203158679', 'vid-c203686104', 'vid-c187695245', 'vid-p-o4oN9uLHFPfd5yQhQNpTzi'],
    launches: ['vid-c187694888', 'vid-c187620117', 'vid-c196661324', 'vid-p-qFGMGmjhVhdjeq4PRJ4Cr7', 'vid-c173636833', 'vid-c187582482'], moon: ['vid-c199786889', 'vid-c196748819', 'vid-p-hrbEwHjBvCwoMDuTdjbR3N'],
    skywatching: ['vid-c171877424'], telescopes: ['vid-c175963279'], maps: ['vid-c175165487'], animation: ['vid-c187815973', 'vid-p-oU5Hcn7Mearzec5tToi3to'],
    aeronautics: ['vid-c187728786', 'vid-c187584809'],
    // flight directors are no astronauts; Earth's magnetosphere and its "halo" are heliophysics; a harvest, a rover test, a sea
    // recovery test, a splashdown and a fuel transfer in orbit are no launch
    astronauts: ['vid-c200107471', 'vid-c202801667', 'vid-c201164976'], 'earth-science ': ['vid-c170138561', 'vid-c175258421', 'vid-c190973316', 'vid-c170219737'],
    'launches ': ['vid-c188843732', 'vid-c187154273', 'vid-c187627856', 'vid-c190617766', 'vid-c187626478']};
  for (const [topic, list] of Object.entries(absent)) for (const id of list) assert.ok(!has(id, topic.trim()), id + ' is not ' + topic + ': ' + t(id));
  const present = {'earth-science': ['vid-c199787954', 'vid-c171877424', 'vid-c162094600', 'vid-c169784914', 'vid-c188758628'], sun: ['vid-c169691523', 'vid-c160731434'],
    telescopes: ['vid-c170797384', 'vid-c187803814'], aeronautics: ['vid-c187620117', 'vid-c173636833'], astronomy: ['vid-c187154578'], launches: ['vid-c187800459']};
  for (const [topic, list] of Object.entries(present)) for (const id of list) assert.ok(has(id, topic), id + ' is ' + topic + ': ' + t(id));
});

// ---- Text residue (the re-review's must-fixes 6 and 7): no file residue in a title, no glued line in a description ----
test('Text residue: titles carry no file residue and descriptions no glued line, file name or test word, in either seed', () => {
  const seeds = [require('../data/evaluation/seed.json'), require('../data/evaluation/joss/seed.json')];
  const files = new Map(require('../data/real/videos.json').videos.map(v => [v.video_id, v.source?.file || '']));
  // The file's own name, or the title, written as a file (with "_", "~orig" or an extension), compared without case,
  // spaces and punctuation, and without the name's trailing code bracket.
  const FILE_MARK = /_|~orig\b|\.(?:webm|ogv|mp4|mov|mpe?g)\b/i;
  const nameKey = x => String(x).toLowerCase().replace(/~orig\b/g, '').replace(/\.(?:webm|ogv|mp4|mov|mpe?g)$/, '').replace(/[^a-z0-9]+/g, '');
  const asFile = (d, v) => { const stem = files.get(v.video_id).replace(/\.[A-Za-z0-9]+$/, '');
    return FILE_MARK.test(d) && [stem, stem.replace(/\s*\([^()]*\)\s*$/, ''), v.title].some(x => x && nameKey(x) === nameKey(d)); };
  // A line run into the next (a lower-case letter or a full stop into a capital, a code, a quote or an upper-case opening),
  // outside web addresses.
  const GLUE = /[a-z](?:NASA\b|B-?ROLL\b|TRT:)|[a-z]["“][A-Z]|[a-z]{3}A [a-z]|[a-z]{2}[.!?](?:[A-Z]{2,}\b(?!\.[A-Za-z])|[A-Z]\d)|[a-z0-9)\]”"’][.!?][A-Z][a-z]|[a-z]:["“]?[A-Z][a-z]/;
  // A leading centre and date code ("HQ 2026 0731 ", "MSFC 20260412 ") is residue too.
  const RESIDUE = /^(?:MSFC|MAF|KSC|SSC|GSFC|AFRC|N?HQ|JSC|LRC|GRC)[\s_-]+\d{4}|\bU S\b|\b\d{3,4}p\b|\b\d+ ?fps\b|\b(?:SOCIAL|NoTxt|BROLL|broll)\b|~orig|_|\b[A-Za-z]+ (?:com|gov|org)\b|\b\d{1,2}-\d{1,2}-20\d\d\b|\bpia\d/;
  for (const seed of seeds) for (const v of seed.videos) {
    assert.ok(!RESIDUE.test(v.title), 'title residue: ' + v.video_id + ' ' + v.title);
    const d = v.description || '', m = GLUE.exec(d);
    if (m) assert.ok(/https?:|www\.|\.(?:com|org|gov|net)\b/.test(d.slice(Math.max(0, m.index - 40), m.index + 20)), 'glued line: ' + v.video_id + ' …' + d.slice(Math.max(0, m.index - 20), m.index + 20) + '…');
    assert.ok(!(/^\S+$/.test(d) && (d.includes('_') || /^test[a-z0-9]?$/i.test(d))), 'a file name or test word as the description: ' + v.video_id);
    assert.ok(!asFile(d, v), 'the file name as the description: ' + v.video_id + ' ' + d);
    // A "_" written for the full stop of an abbreviation ("Jan_ 8", "U_S_ ") is the full stop again.
    assert.ok(!/\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)_ \d|\b(?:[A-Z]_){2,} /.test(d), 'a "_" for an abbreviation\'s full stop: ' + v.video_id + ' ' + d);
  }
});

// ---- Channel descriptions: only licensed source text ----
test('Channel descriptions: the 17 PeerTube channels show none (their owners\' text carries no licence; only the videos do), and the 9 organisation channels keep Wikidata\'s CC0 description, in both seeds and through channels.get', () => {
  const real = require('../data/real/channels.json').channels;
  const pt = real.filter(c => c.source.kind === 'peertube'), org = real.filter(c => c.source.kind === 'wikidata');
  assert.equal(pt.length, 17); assert.equal(org.length, 9);
  const capitalised = s => s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
  for (const [seed, bindingFile] of [[require('../data/evaluation/seed.json'), '../data/evaluation/binding.json'], [require('../data/evaluation/joss/seed.json'), '../data/evaluation/joss/binding.json']]) {
    const byId = new Map(seed.channels.map(c => [c.channel_id, c]));
    for (const c of pt) assert.equal(byId.get(c.channel_id).description, '', 'no description: ' + c.channel_id);
    for (const c of org) { assert.ok(c.wikidata_description); assert.equal(byId.get(c.channel_id).description, capitalised(c.wikidata_description), c.channel_id); }
    const f = fixture({seed, binding: require(bindingFile), virtual_now: require('../data/evaluation/clock.json').initial_time, logging: false});
    assert.equal(f.call('kitewatch.channels.get', {channel_id: pt[0].channel_id, limit: 1}).channel.description, '');
    assert.equal(f.call('kitewatch.channels.get', {channel_id: 'ch-nasa-jpl', limit: 1}).channel.description, 'Research and development center and NASA field center in California, United States.');
  }
});

// ---- List outputs carry what a row shows, so a page reads nothing per row (added fields only) ----
test('Lists carry their rows\' own fields: search results their description and chapters, playlists their first video (cover_video), comments their replies; each equals the per-item read, also after writes', () => {
  const seed = require('../data/evaluation/seed.json'), clock = require('../data/evaluation/clock.json').initial_time;
  const f = fixture({seed, binding: require('../data/evaluation/binding.json'), virtual_now: clock, logging: false});
  const K = n => 'kitewatch.' + n;
  // Search: every result's description and chapters are videos.get's; no summary field is removed or renamed.
  const found = [...f.call(K('videos.search'), {query: 'space', limit: 40}).videos, ...f.call(K('videos.search'), {query: 'QGIS', limit: 20}).videos];
  assert.ok(found.length === 60 && found.some(v => v.chapters.length) && found.some(v => v.description));
  for (const v of found) {
    const full = f.call(K('videos.get'), {video_id: v.video_id}).video;
    assert.equal(v.description, full.description, v.video_id); assert.deepEqual(v.chapters, full.chapters, v.video_id);
    for (const k of ['video_id', 'channel_id', 'channel_name', 'title', 'duration_s', 'content_level', 'kind', 'status', 'published_at', 'premiere_at', 'topics']) assert.ok(k in v, k);
  }
  // Playlists: cover_video is the first item of playlists.get, and null for an empty playlist; it follows a reorder and a new playlist.
  const covers = () => f.call(K('playlists.list')).playlists;
  const same = () => { for (const p of covers()) { const items = f.call(K('playlists.get'), {playlist_id: p.playlist_id}).playlist.items;
    assert.deepEqual(p.cover_video, items.length ? items[0].video : null, p.playlist_id); } };
  same();
  const busy = covers().find(p => p.item_count >= 2), items = f.call(K('playlists.get'), {playlist_id: busy.playlist_id}).playlist.items.map(i => i.video.video_id);
  f.call(K('playlists.update'), {id: busy.playlist_id, patch: {video_ids: [...items.slice(1), items[0]]}});
  assert.equal(covers().find(p => p.playlist_id === busy.playlist_id).cover_video.video_id, items[1]);
  const empty = f.call(K('playlists.create'), {name: 'Empty for the cover test'}).receipt.object_id;
  assert.equal(covers().find(p => p.playlist_id === empty).cover_video, null);
  same();
  // Comments: each listed comment's replies are comments.thread's, oldest first; a new reply shows at once, and a deleted one goes.
  const withReplies = seed.comments.find(c => c.parent_id && seed.comments.some(x => x.comment_id === c.parent_id && x.parent_id === null));
  const parent = seed.comments.find(c => c.comment_id === withReplies.parent_id);
  const listed = () => f.call(K('comments.list'), {video_id: parent.video_id, limit: 200}).comments;
  const check = () => { for (const c of listed()) assert.deepEqual(c.replies, f.call(K('comments.thread'), {comment_id: c.comment_id}).thread.replies, c.comment_id); };
  check();
  const mine = f.call(K('comments.post'), {video_id: parent.video_id, parent_id: parent.comment_id, text: 'A reply for the list test.'}).receipt.object_id;
  assert.ok(listed().find(c => c.comment_id === parent.comment_id).replies.some(r => r.comment_id === mine)); check();
  f.call(K('comments.delete'), {id: mine});
  assert.ok(!listed().find(c => c.comment_id === parent.comment_id).replies.some(r => r.comment_id === mine)); check();
});
