'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const minimal = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const scenario = require('../examples/scenario.json');
const solo = require('../examples/task-data/seed.json');
const soloBinding = require('../examples/task-data/binding.json');
const root = path.resolve(__dirname, '..');
const ev = id => JSON.parse(fs.readFileSync(path.join(root, 'examples/events', id + '.json'), 'utf8'));
const soloPaid = require('../examples/task-data/events/leila-november-paid.json');

// Another family member's account: the same family seed bound to that member's Tidepool account.
const as = key => ({...structuredClone(minimal), account_id: 'tidepool-' + key, owner_person_id: 'person-' + key});
const member = key => fixture({seed: as(key)});
const leila = () => fixture({seed: solo, binding: soloBinding});
function unchanged(f, fn, code) {
  const before = f.data;
  assert.throws(fn, error => {assert.equal(error.code, code, error.message); return true;});
  assert.deepEqual(f.data, before);
}
const event = (base, overrides = {}, payload = {}) => {
  const e = structuredClone(typeof base === 'string' ? ev(base) : base);
  Object.assign(e, overrides); Object.assign(e.payload, payload);
  for (const [k, v] of Object.entries(payload)) if (v === undefined) delete e.payload[k];
  return e;
};
const rows = f => f.data.activity.length;
// Status of each item's newest download (an item can have older, removed downloads).
function statuses(f, id = 'mem-priya', args = {}) {
  const out = {};
  for (const d of f.call('tidepool.downloads.list', {id, include_removed: true, ...args}).downloads) if (!(d.item_id in out)) out[d.item_id] = d.status;
  return out;
}
// family.get's per-member counts must agree with downloads.list at the same clock.
function consistent(f, id) {
  const listed = f.call('tidepool.downloads.list', {id}).downloads;
  const counts = f.call('tidepool.family.get', {}).members.find(m => m.member_id === id).downloads;
  const expect = {queued: 0, downloaded: 0, needs_check: 0, bytes: 0};
  for (const d of listed) {expect[d.status]++; expect.bytes += d.bytes;}
  assert.deepEqual(counts, expect, 'family.get and downloads.list agree');
  return counts;
}

// ---------------------------------------------------------------- fixtures and seed rules
test('fixtures: scale, consistency with listening history, clean versions and size', () => {
  // The real catalogue's ten part artists (16 albums from MusicBrainz) and eight shows (three NASA podcasts and Hacker Public Radio, four synthetic).
  assert.equal(minimal.tracks.length, 264); assert.equal(minimal.albums.length, 16); assert.equal(minimal.artists.length, 10);
  assert.equal(minimal.shows.length, 8); assert.equal(minimal.episodes.length, 373);
  assert.equal(minimal.tracks.filter(t => t.clean_version_id).length, 62);
  assert.ok(minimal.sessions.length >= 400 && minimal.sessions.length <= 700, minimal.sessions.length + ' sessions');
  assert.equal(minimal.members.length, 4); assert.equal(minimal.devices.length, 7);
  for (const m of minimal.members) assert.ok(minimal.sessions.some(s => s.member_id === m.member_id), m.member_id + ' has listening history');
  // History starts on or after 2026-01-01 and ends before the fixture clock.
  const clock = Date.parse(require('../fixtures/clock.json').initial_time);
  for (const s of minimal.sessions) assert.ok(Date.parse(s.started_at) >= Date.parse('2026-01-01T00:00:00-08:00') && Date.parse(s.ended_at) <= clock);
  assert.ok(minimal.billing.payments.every(p => p.invoice_id >= 'inv-2026-01'));
  for (const kind of ['smart_speaker', 'earbuds', 'phone', 'car', 'tablet']) assert.ok(minimal.devices.some(d => d.kind === kind));
  for (const reason of ['user', 'autoplay', 'queue', 'voice']) assert.ok(minimal.sessions.some(s => s.start_reason === reason));
  assert.ok(minimal.sessions.some(s => s.end_reason === 'paused'), 'partial sessions');
  // Recompute progress from sessions (latest session wins) and compare with the seeded progress.
  const latest = new Map();
  for (const s of [...minimal.sessions].sort((a, b) => Date.parse(a.ended_at) - Date.parse(b.ended_at))) if (s.item_type === 'episode') latest.set(s.member_id + '/' + s.item_id, s);
  assert.equal(minimal.progress.length, latest.size);
  for (const p of minimal.progress) {
    const s = latest.get(p.member_id + '/' + p.episode_id), e = minimal.episodes.find(x => x.episode_id === p.episode_id);
    const played = s.end_position_s >= e.end_of_content_s;
    assert.equal(p.state, played ? 'played' : 'in_progress'); assert.equal(p.position_s, played ? 0 : s.end_position_s);
  }
  for (const t of minimal.tracks.filter(x => x.clean_version_id)) {
    const clean = minimal.tracks.find(x => x.track_id === t.clean_version_id);
    assert.equal(clean.title, t.title); assert.equal(clean.artist_id, t.artist_id); assert.equal(clean.explicit, false);
  }
  assert.ok(minimal.downloads.filter(d => d.device_id === 'dev-priya-phone').every(d => Date.parse(d.requested_at) < Date.parse('2026-10-31T20:00:00-07:00')),
    'no download reaches Priya\'s phone after its last check-in');
  assert.equal(minimal.devices.find(d => d.device_id === 'dev-priya-phone').storage_cap_bytes, 1e9);
  for (const file of ['fixtures/minimal.json', 'examples/task-data/seed.json']) assert.ok(fs.statSync(path.join(root, file)).size < 1048576, file + ' is under 1 MiB');
  // Dataset counts match plugin.records for both shipped seeds.
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(minimal).length);
  assert.equal(require('../examples/task-data/dataset.json').expected_counts.records, plugin.records(solo).length);
  fixture({seed: solo, binding: soloBinding});
});

test('every shipped seed fits one env.load_seed request: compact JSON under 1,950,000 bytes', () => {
  // The runtime reads an MCP request as one line of at most 2 MiB (runtime/core/mcp.cjs). env.load_seed sends the seed as
  // compact JSON with the binding, policies and dataset, so each compact seed stays under 1,950,000 bytes to leave room.
  const seeds = {'fixtures/minimal.json': minimal, 'examples/task-data/seed.json': solo, 'data/evaluation/seed.json': evalSeed};
  for (const [file, seed] of Object.entries(seeds)) {
    const bytes = Buffer.byteLength(JSON.stringify(seed));
    assert.ok(bytes < 1950000, file + ' is ' + bytes + ' bytes as compact JSON');
  }
});

test('real catalogue records match their snapshot in data/real, which keeps a source and licence on each record and no contact details', () => {
  const snapshot = file => JSON.parse(fs.readFileSync(path.join(root, 'data/real', file), 'utf8'));
  const pods = snapshot('podcasts.json'), music = snapshot('music.json');
  for (const file of ['podcasts.json', 'music.json']) {
    const text = fs.readFileSync(path.join(root, 'data/real', file), 'utf8');
    assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(text) && !/nospam/i.test(text), file + ' holds no e-mail address');
  }
  assert.ok(pods.shows.every(x => x.feed_url && x.licence && x.terms && x.read_on), 'every feed has its URL, licence, terms and read date');
  assert.ok(music.artists.every(a => a.source && a.licence) && music.release_groups.every(g => g.source && g.licence), 'every music record has its source and licence');
  // Every real episode in the evaluation seed is its feed item as published: title, publication instant, length, and the
  // episode number and explicit flag wherever the item gives them (role IDs such as ep-staticsignal-051 are only IDs). The
  // number is the one the item's own notes state where they state one ("HWHAP 374."): Houston's itunes:episode disagrees
  // with it on six items (dev/real-catalog.cjs).
  const STATED = /\b(?:HWHAP|Episode)\s*(\d+)\.?$/;
  let stated = 0;
  const items = new Map(pods.shows.flatMap(x => x.episodes.map(e => [Date.parse(e.published_at) + '|' + e.title.slice(0, 200), e])));
  const realEpisodes = evalSeed.episodes.filter(e => ['show-fieldnotes', 'show-harborhours', 'show-lanternledger', 'show-staticsignal'].includes(e.show_id));
  assert.ok(realEpisodes.length > 600);
  for (const e of realEpisodes) {
    const item = items.get(Date.parse(e.published_at) + '|' + e.title);
    assert.ok(item && item.duration_s === e.duration_s, e.episode_id + ' is its feed item');
    const says = +((item.notes || '').match(STATED) || [])[1] || null;
    if (says && says !== item.number) { stated++; assert.equal(e.number, says, e.episode_id + ' takes the number its notes state'); }
    else if (item.number != null) assert.equal(e.number, item.number, e.episode_id + ' keeps the published episode number');
    assert.equal(e.notes, item.notes, e.episode_id + ' carries its feed item\'s own notes');
    if (item.explicit != null) assert.equal(e.explicit, item.explicit, e.episode_id + ' keeps the published explicit flag');
  }
  assert.equal(stated, 6, 'six Houston items take the number their notes state');
  assert.equal(evalSeed.episodes.find(e => e.episode_id === 'ep-staticsignal-071').number, 4615, 'the removed Static & Signal episode is HPR4615');
  // Field Notes 113, the approved proposal's verbatim session, is NASA's "Apply to be a Moonwalker" (2,488 s, Nov. 13, 2026).
  const fn113 = minimal.episodes.find(e => e.episode_id === 'ep-fieldnotes-113');
  assert.deepEqual([fn113.title, fn113.duration_s, fn113.published_at.slice(0, 10)], ['Apply to be a Moonwalker', 2488, '2026-11-13']);
  // A part's album is its MusicBrainz release group: first release date and the standard release's track list.
  const haim = music.artists.find(a => a.part === 'saltline'), album = minimal.albums.find(a => a.album_id === 'alb-saltline-2');
  const group = music.release_groups.find(g => g.artist_mbid === haim.mbid && g.title === album.title);
  assert.deepEqual([album.released, album.track_ids.length], [group.first_release_date, group.tracks.filter(t => t.length_s).length]);
  // The road-trip track's clean version is the recording MusicBrainz lists on the group's clean release.
  const take = minimal.tracks.find(t => t.track_id === 'tr-saltline-07'), twin = group.tracks.find(t => t.title === take.title);
  assert.ok(take.explicit && take.clean_version_id === 'tr-saltline-07c' && twin.clean_recording_mbid && group.clean_release_mbid);
  assert.equal(take.duration_s, twin.length_s);
});

test('seed validation rejects duplicates, dangling references, overlong sessions, over-full plans and devices, and offset-free times', () => {
  const ctx = {app_id: 'tidepool', binding, virtual_now: '2026-11-24T19:00:00-08:00'};
  const bad = mutate => {const d = structuredClone(minimal); mutate(d); return d;};
  const rejects = (mutate, pattern) => assert.throws(() => plugin.validateSeed(ctx, bad(mutate)), e => e.code === 'invalid_seed' && pattern.test(e.message));
  rejects(d => d.tracks.push({...d.tracks[0]}), /Duplicate catalog ID/);
  rejects(d => {d.episodes[0].episode_id = d.tracks[0].track_id;}, /Duplicate catalog ID/);
  rejects(d => {d.sessions[0].device_id = 'dev-missing';}, /unknown device/);
  rejects(d => {d.sessions[0].member_id = 'mem-noor';}, /signed in/);
  rejects(d => {const s = d.sessions.find(x => x.item_type === 'episode'); s.end_position_s = 99999;}, /within the item/);
  rejects(d => {const s = d.sessions.find(x => x.item_type === 'episode' && x.speed === 1); s.ended_at = s.started_at.replace(/T(\d\d)/, (m, h) => 'T' + h);}, /end after it starts/);
  rejects(d => {d.billing.timeline[0].plan_id = 'duo';}, /more members/);
  rejects(d => {d.downloads.find(x => x.device_id === 'dev-priya-phone' && !x.removed_at).bytes += 1;}, /size differs/);
  rejects(d => {d.devices.find(x => x.device_id === 'dev-priya-phone').storage_cap_bytes = 1000;}, /storage cap/);
  rejects(d => {d.playlists[0].collaborators.push('mem-priya');}, /collaborators/);
  rejects(d => {d.tracks.find(t => t.track_id === 'tr-saltline-07c').title = 'Other';}, /title and artist/);
  rejects(d => {d.members[0].person_id = 'person-nobody';}, /binding/);
  rejects(d => {d.owner_person_id = 'person-ana';}, /binding/);
  rejects(d => {d.billing.payments[0].invoice_id = 'inv-2026-01-04';}, /Unknown invoice/);
  rejects(d => {d.invitations.push({invitation_id: 'i1', person_id: 'person-sam', invited_by: 'mem-priya', invited_at: d.family.created_at, explicit_filter: false, status: 'open', responded_at: null});}, /active member/);
  // Timestamps without a UTC offset fail the seed schema, which Core checks first (invalid_seed).
  const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  assert.equal(seedValid(bad(d => {d.sessions[0].started_at = '2026-01-12T17:35:00';})), false);
  // Dates are never compared with the run clock: the fixture validates under a January clock.
  plugin.validateSeed({...ctx, virtual_now: '2026-01-01T00:00:00Z'}, minimal);
});

// ---------------------------------------------------------------- W1 catalog
test('T01 W1: search as Kai marks explicit tracks filtered and returns clean versions; reads never change data', () => {
  const kai = member('kai');
  const saltline = minimal.artists.find(a => a.artist_id === 'art-saltline').name; // the artist who plays the Saltline Arcade part
  const found = kai.call('tidepool.catalog.search', {query: saltline, item_type: 'track', limit: 50}).results;
  const explicit = found.filter(t => t.explicit);
  assert.ok(explicit.length >= 4 && explicit.every(t => t.filtered), 'explicit tracks are filtered for Kai');
  for (const t of explicit.filter(x => x.clean_version_id)) {
    const at = found.findIndex(x => x.track_id === t.track_id);
    assert.equal(found[at + 1].track_id, t.clean_version_id, 'clean version follows its explicit track');
    assert.equal(found[at + 1].filtered, false);
  }
  const priya = fixture();
  const forPriya = priya.call('tidepool.catalog.search', {query: saltline, item_type: 'track', limit: 50}).results;
  assert.ok(forPriya.every(t => !t.filtered));
  // Every item type is readable; removed items stay readable in history.
  for (const [id, type] of [['tr-saltline-07', 'track'], ['alb-marrow-2', 'album'], ['art-lowtide', 'artist'], ['show-fieldnotes', 'show'], ['ep-fieldnotes-112', 'episode']]) {
    assert.equal(priya.call('tidepool.catalog.get_item', {item_id: id}).item.item_type, type);
  }
  const ep = priya.call('tidepool.catalog.get_item', {item_id: 'ep-fieldnotes-112'}).item;
  // A real episode carries its feed's notes and no chapters (the synthetic shows' episodes keep theirs).
  assert.deepEqual([ep.progress, ep.chapters.length, ep.end_of_content_s < ep.duration_s], [{state: 'in_progress', position_s: 1870}, 0, true]);
  assert.ok(priya.call('tidepool.catalog.get_item', {item_id: 'ep-kettletheory-052'}).item.chapters.length >= 3);
  assert.equal(priya.call('tidepool.catalog.get_item', {item_id: 'ep-lanternledger-003'}).item.availability, 'removed');
  const removedTitle = minimal.episodes.find(e => e.episode_id === 'ep-lanternledger-003').title;
  assert.ok(!JSON.stringify(priya.call('tidepool.catalog.search', {query: removedTitle, limit: 50}).results).includes('ep-lanternledger-003'), 'search leaves removed items out');
  assert.equal(priya.call('tidepool.shows.get_episodes', {show_id: 'show-harborhours', limit: 1}).episodes[0].episode_id, 'ep-harborhours-088');
  unchanged(priya, () => priya.call('tidepool.catalog.get_item', {item_id: 'tr-missing'}), 'not_found');
  unchanged(priya, () => priya.call('tidepool.shows.get_episodes', {show_id: 'show-missing'}), 'not_found');
});

test('an episode removed after it was queued blocks nothing else: the rest of Up Next moves, leaves and downloads, and each refusal names its episode', () => {
  const f = fixture(), id = 'mem-priya', queued = () => f.call('tidepool.upnext.get', {id});
  const named = (fn, title) => assert.throws(fn, e => e.code === 'unavailable' && e.message.includes('“' + title + '” has been removed from Tidepool'));
  // Priya plays "HPR4615: Clicking through an audit" next; then it is removed from Tidepool.
  const q0 = queued(), rest = q0.entries.map(e => e.episode_id), gone = 'ep-staticsignal-071';
  f.call('tidepool.upnext.set', {id, episode_ids: [gone, ...rest], expected_list_version: q0.list_version});
  f.event(ev('catalog-remove-staticsignal-071'));
  let q = queued();
  assert.equal(q.entries[0].availability, 'removed');
  // Another episode moves to the top, past it; then another leaves the queue. The removed one stays where it is.
  const moved = [rest[2], gone, rest[0], rest[1], ...rest.slice(3)];
  assert.deepEqual(f.call('tidepool.upnext.set', {id, episode_ids: moved, expected_list_version: q.list_version}).episode_ids, moved);
  q = queued();
  const fewer = moved.filter(x => x !== rest[1]);
  assert.deepEqual(f.call('tidepool.upnext.set', {id, episode_ids: fewer, expected_list_version: q.list_version}).episode_ids, fewer);
  assert.deepEqual(queued().entries.map(e => e.episode_id), fewer);
  // The other queued episodes still download; the removed one is refused by its title.
  assert.equal(f.call('tidepool.downloads.add', {id, device_id: 'dev-priya-phone', item_type: 'episode', item_id: rest[0]}).item_id, rest[0]);
  named(() => f.call('tidepool.downloads.add', {id, device_id: 'dev-priya-phone', item_type: 'episode', item_id: gone}), 'HPR4615: Clicking through an audit');
  // Adding a removed episode is still refused, by its title, and changes nothing.
  q = queued();
  unchanged(f, () => f.call('tidepool.upnext.set', {id, episode_ids: [...fewer, 'ep-lanternledger-003'], expected_list_version: q.list_version}), 'unavailable');
  named(() => f.call('tidepool.upnext.set', {id, episode_ids: [...fewer, 'ep-lanternledger-003'], expected_list_version: q.list_version}), 'Designing the Roadmap to Mars');
  // Taken out, the removed episode cannot come back.
  const without = fewer.filter(x => x !== gone);
  f.call('tidepool.upnext.set', {id, episode_ids: without, expected_list_version: q.list_version});
  q = queued();
  unchanged(f, () => f.call('tidepool.upnext.set', {id, episode_ids: [gone, ...without], expected_list_version: q.list_version}), 'unavailable');
  assert.deepEqual(q.entries.map(e => e.episode_id), without);
});

test('a song of a removed album is removed with it: saving, downloading, adding to a playlist and playing it are refused, each naming it, and search leaves it out', () => {
  const f = fixture(), id = 'mem-priya', song = 'tr-juno-04', title = 'Second Best';
  const named = (fn, said = 'The track “' + title + '” belongs to the album “Bewitched”, which was removed from Tidepool.') => assert.throws(fn, e => e.code === 'unavailable' && e.message === said);
  const found = () => f.call('tidepool.catalog.search', {query: title, item_type: 'track', limit: 50}).results.map(r => r.track_id);
  assert.ok(found().includes(song));
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-bewitched', at: '2026-11-24T19:10:00-08:00'}, {item_type: 'album', item_id: 'alb-juno-1'}));
  // The song keeps its own availability, as an episode of a removed show does.
  assert.equal(f.call('tidepool.catalog.get_item', {item_id: song}).item.availability, 'available');
  const before = f.data;
  named(() => f.call('tidepool.library.save', {id, item_type: 'track', item_id: song}));
  named(() => f.call('tidepool.downloads.add', {id, device_id: 'dev-priya-phone', item_type: 'track', item_id: song}));
  named(() => f.call('tidepool.playlists.create', {id, name: 'x', visibility: 'private', track_ids: [song]}));
  named(() => f.call('tidepool.playlists.update_tracks', {id, playlist_id: 'pl-priya-focus', operations: [{op: 'add', track_id: song}]}));
  assert.deepEqual(f.data, before, 'nothing changed');
  assert.ok(!found().includes(song), 'search leaves it out');
  assert.throws(() => f.event({event_id: 'play-second-best', at: '2026-11-24T19:20:00-08:00', operation: 'listening.record', payload: {session_id: 'ls-3002', member_id: id,
    device_id: 'dev-kitchen-speaker', item_type: 'track', item_id: song, started_at: '2026-11-24T19:14:00-08:00', start_reason: 'voice', speed: 1, start_position_s: 0,
    end_position_s: 60, end_reason: 'stopped'}}), e => e.code === 'invalid_event' && /belongs to a removed album/.test(e.message));
  // A removed song itself is named too when it is added to a playlist.
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-marrow-01', at: '2026-11-24T19:21:00-08:00'}, {item_type: 'track', item_id: 'tr-marrow-01'}));
  named(() => f.call('tidepool.playlists.update_tracks', {id, playlist_id: 'pl-priya-focus', operations: [{op: 'add', track_id: 'tr-marrow-01'}]}), 'The track “All of the Time in the World to Kill” has been removed from Tidepool.');
});

test('an episode of a removed show keeps its own availability and reports its show\'s as show_availability, in Up Next and in every episode view', () => {
  const f = fixture(), id = 'mem-priya', ep = 'ep-kettletheory-052';
  const kettle = () => ({
    queued: f.call('tidepool.upnext.get', {id}).entries.find(e => e.episode_id === ep),
    item: f.call('tidepool.catalog.get_item', {item_id: ep}).item,
    listed: f.call('tidepool.shows.get_episodes', {show_id: 'show-kettletheory', limit: 50}).episodes.find(e => e.episode_id === ep),
    latest: f.call('tidepool.follows.list', {id}).follows.find(x => x.show_id === 'show-kettletheory').latest_episodes[0]});
  for (const x of Object.values(kettle())) assert.deepEqual([x.availability, x.show_availability], ['available', 'available']);
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-kettle', at: '2026-11-24T19:13:00-08:00'}, {item_type: 'show', item_id: 'show-kettletheory'}));
  for (const [where, x] of Object.entries(kettle())) assert.deepEqual([x.availability, x.show_availability], ['available', 'removed'], where);
  // Adding one is refused: it belongs to a show that was removed, and the refusal says so, naming both.
  const q = f.call('tidepool.upnext.get', {id});
  assert.throws(() => f.call('tidepool.upnext.set', {id, episode_ids: [...q.entries.map(e => e.episode_id), 'ep-kettletheory-031'], expected_list_version: q.list_version}),
    e => e.code === 'unavailable' && e.message === 'The episode “Why onions brown” belongs to the show “Kettle Theory”, which was removed from Tidepool.');
  // Another show's episode in the same queue, and a search result of another show, still read available.
  assert.equal(f.call('tidepool.upnext.get', {id}).entries.find(e => e.show_id !== 'show-kettletheory').show_availability, 'available');
  const hit = f.call('tidepool.catalog.search', {query: 'Houston', item_type: 'episode', limit: 1}).results[0];
  assert.deepEqual([hit.availability, hit.show_availability], ['available', 'available']);
});

test('follows.list reports each show\'s own availability: a removed show stays followed and reads removed', () => {
  const f = fixture(), id = 'mem-priya', follows = () => f.call('tidepool.follows.list', {id}).follows, before = follows();
  assert.ok(before.length >= 3 && before.every(x => x.availability === 'available'));
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-kettle', at: '2026-11-24T19:13:00-08:00'}, {item_type: 'show', item_id: 'show-kettletheory'}));
  assert.deepEqual(follows().map(x => [x.show_id, x.availability]), before.map(x => [x.show_id, x.show_id === 'show-kettletheory' ? 'removed' : 'available']));
});

test('history.list, progress.get and downloads.list report the item\'s own availability and its show\'s or album\'s; a removed album\'s songs stay downloaded', () => {
  const f = fixture(), id = 'mem-priya', album = 'alb-tamsin-1', show = 'show-kettletheory', ep = 'ep-fieldnotes-112';
  const read = () => ({history: f.call('tidepool.history.list', {id, limit: 200}).sessions, progress: f.call('tidepool.progress.get', {id}).progress,
    downloads: f.call('tidepool.downloads.list', {id, include_removed: true}).downloads});
  const before = read(), ended = before.downloads.filter(d => d.status === 'removed').length, pulled = new Set(['ep-lanternledger-003']);
  const holds = (r, gone) => {
    for (const s of r.history) assert.deepEqual([s.availability, s.context_availability], [pulled.has(s.item_id) ? 'removed' : 'available', gone.includes(s.context_id) ? 'removed' : 'available'], s.session_id);
    for (const p of r.progress) assert.deepEqual([p.availability, p.show_availability], [pulled.has(p.episode_id) ? 'removed' : 'available', gone.includes(p.show_id) ? 'removed' : 'available'], p.episode_id);
    for (const d of r.downloads) assert.deepEqual([d.availability, d.context_availability], [pulled.has(d.item_id) || d.item_id === album && gone.includes(album) ? 'removed' : 'available', gone.includes(d.show_id || d.album_id) ? 'removed' : 'available'], d.download_id);
  };
  holds(before, []);
  const remove = (n, item_type, item_id) => f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-' + n, at: '2026-11-24T19:1' + n + ':00-08:00'}, {item_type, item_id}));
  remove(1, 'album', album); remove(2, 'show', show); remove(3, 'episode', ep);
  pulled.add(ep);
  const after = read();
  holds(after, [album, show]);
  assert.ok(after.history.some(s => s.context_id === album) && after.progress.some(p => p.show_id === show) && after.downloads.some(d => d.item_type === 'track' && d.album_id === album), 'the fixture holds each kind');
  // Which downloads end is the same as before: the album's own and the show's episodes', not a song downloaded by itself.
  for (const d of after.downloads) if (d.item_type === 'track' && d.album_id === album) assert.equal(d.status, before.downloads.find(x => x.download_id === d.download_id).status);
  assert.ok(after.downloads.filter(d => d.status === 'removed').length >= ended);
});

test('a song of a removed album keeps its own availability and reports its album\'s as album_availability, in playlists.get, library.list and every track view', () => {
  const f = fixture(), id = 'mem-priya', song = 'tr-tamsin-01', album = 'alb-tamsin-1';
  const tamsin = () => ({
    playlist: f.call('tidepool.playlists.get', {id, playlist_id: 'pl-family-car'}).playlist.tracks.find(t => t.track_id === song),
    saved: f.call('tidepool.library.list', {id, item_type: 'track'}).items.find(x => x.item_id === 'tr-tamsin-02'),
    item: f.call('tidepool.catalog.get_item', {item_id: song}).item,
    album: f.call('tidepool.catalog.get_item', {item_id: album}).item.tracks.find(t => t.track_id === song),
    popular: f.call('tidepool.catalog.get_item', {item_id: 'art-tamsin'}).item.popular_tracks.find(t => t.track_id === song)});
  for (const x of Object.values(tamsin())) assert.deepEqual([x.availability, x.album_availability], ['available', 'available']);
  const hit = () => f.call('tidepool.catalog.search', {query: 'Espresso', item_type: 'track', limit: 5}).results.find(r => r.album_id === album);
  assert.deepEqual([hit().availability, hit().album_availability], ['available', 'available']);
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-short-n-sweet', at: '2026-11-24T19:10:00-08:00'}, {item_type: 'album', item_id: album}));
  for (const [where, x] of Object.entries(tamsin())) assert.deepEqual([x.availability, x.album_availability], ['available', 'removed'], where);
  assert.equal(hit(), undefined, 'search leaves it out');
  // The other albums' songs in the same playlist and in the library still read available; a saved album's album_availability is its own.
  const others = f.call('tidepool.playlists.get', {id, playlist_id: 'pl-family-car'}).playlist.tracks.filter(t => t.album_id !== album);
  const library = f.call('tidepool.library.list', {id}).items;
  assert.ok(others.length === 5 && others.every(t => t.album_availability === 'available'));
  assert.ok(library.every(x => x.album_availability === (x.album_id === album ? 'removed' : 'available')));
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-lowtide', at: '2026-11-24T19:11:00-08:00'}, {item_type: 'album', item_id: 'alb-lowtide-1'}));
  const saved = f.call('tidepool.library.list', {id, item_type: 'album'}).items.find(x => x.item_id === 'alb-lowtide-1');
  assert.deepEqual([saved.availability, saved.album_availability], ['removed', 'removed']);
});

test('T02 W1: a removed item cannot be queued, saved or downloaded (unavailable), and its downloads end', () => {
  const f = fixture();
  unchanged(f, () => f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: ['ep-lanternledger-003'], expected_list_version: 1}), 'unavailable');
  unchanged(f, () => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-lanternledger-003'}), 'unavailable');
  // catalog.update removes a track: saving and downloading it now fail; existing downloads end.
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-marrow-01', at: '2026-11-24T19:10:00-08:00'}, {item_type: 'track', item_id: 'tr-marrow-01'}));
  assert.equal(statuses(f)['tr-marrow-01'], 'removed');
  unchanged(f, () => f.call('tidepool.library.save', {id: 'mem-priya', item_type: 'track', item_id: 'tr-marrow-01'}), 'unavailable');
  unchanged(f, () => f.call('tidepool.playlists.create', {id: 'mem-priya', name: 'x', visibility: 'private', track_ids: ['tr-marrow-01']}), 'unavailable');
  // Changing the explicit flag; a clean version cannot become explicit.
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'flag-juno-04', at: '2026-11-24T19:11:00-08:00'}, {item_type: 'track', item_id: 'tr-juno-04', availability: undefined, explicit: true}));
  assert.equal(f.call('tidepool.catalog.get_item', {item_id: 'tr-juno-04'}).item.explicit, true);
  unchanged(f, () => f.event(event('catalog-remove-staticsignal-071', {event_id: 'flag-clean', at: '2026-11-24T19:12:00-08:00'}, {item_type: 'track', item_id: 'tr-saltline-07c', availability: undefined, explicit: true})), 'invalid_event');
  unchanged(f, () => f.event(event('catalog-remove-staticsignal-071', {event_id: 'nothing', at: '2026-11-24T19:12:00-08:00'}, {availability: undefined})), 'invalid_event');
  unchanged(f, () => f.event(event('catalog-remove-staticsignal-071', {event_id: 'ghost', at: '2026-11-24T19:12:00-08:00'}, {item_id: 'ep-missing'})), 'invalid_event');
  unchanged(f, () => f.event(event('catalog-remove-staticsignal-071', {event_id: 'album-flag', at: '2026-11-24T19:12:00-08:00'}, {item_type: 'album', item_id: 'alb-juno-1', availability: undefined, explicit: true})), 'invalid_event');
  // Removing a show: its episodes cannot be queued or played, though they keep their own availability. (Episode 52, queued
  // before the removal, may stay in Up Next, as the test "an episode removed after it was queued blocks nothing else"
  // above shows; episode 31 is not in the queue.)
  f.event(event('catalog-remove-staticsignal-071', {event_id: 'remove-kettle', at: '2026-11-24T19:13:00-08:00'}, {item_type: 'show', item_id: 'show-kettletheory'}));
  unchanged(f, () => f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: ['ep-kettletheory-031'], expected_list_version: 1}), 'unavailable');
  unchanged(f, () => f.event({event_id: 'kettle-after-removal', at: '2026-11-24T19:20:00-08:00', operation: 'listening.record', payload: {session_id: 'ls-3001',
    member_id: 'mem-priya', device_id: 'dev-kitchen-speaker', item_type: 'episode', item_id: 'ep-kettletheory-052', started_at: '2026-11-24T19:14:00-08:00',
    start_reason: 'voice', speed: 1, start_position_s: 0, end_position_s: 60, end_reason: 'stopped'}}), 'invalid_event');
});

// ---------------------------------------------------------------- W2 listening and progress
test('T03 W2: a kitchen-speaker listening.record updates only Priya; progress.set records set_by agent with the replaced value', () => {
  const f = fixture(), before = f.data;
  f.event(scenario);
  const after = f.data;
  // Exactly one session was appended, under Priya, and only Priya's progress on 113 changed.
  assert.equal(after.sessions.length, before.sessions.length + 1);
  assert.deepEqual(after.sessions.at(-1), {...scenario.payload, ended_at: scenario.at, speaker_hint: null});
  const changed = after.progress.filter(p => JSON.stringify(p) !== JSON.stringify(before.progress.find(q => q.member_id === p.member_id && q.episode_id === p.episode_id)));
  assert.deepEqual(changed.map(p => [p.member_id, p.episode_id, p.state]), [['mem-priya', 'ep-fieldnotes-113', 'played']]);
  assert.deepEqual(after.progress.find(p => p.member_id === 'mem-sam' && p.episode_id === 'ep-fieldnotes-113'),
    before.progress.find(p => p.member_id === 'mem-sam' && p.episode_id === 'ep-fieldnotes-113'));
  // Sam's own account still sees his 600 s position on 113, and no kitchen session in his history.
  const sam = member('sam');
  sam.event(scenario);
  assert.deepEqual(sam.call('tidepool.progress.get', {id: 'mem-sam', episode_ids: ['ep-fieldnotes-113']}).progress[0].position_s, 600);
  assert.ok(!sam.call('tidepool.history.list', {id: 'mem-sam', limit: 200}).sessions.some(s => s.device_id === 'dev-kitchen-speaker'));
  assert.equal(f.call('tidepool.history.list', {id: 'mem-priya', limit: 1}).sessions[0].session_id, 'ls-2207');
  // A speaker hint is stored and shown, never used for authority.
  f.event(ev('kitchen-fieldnotes-114'));
  assert.equal(f.call('tidepool.history.list', {id: 'mem-priya', limit: 1}).sessions[0].speaker_hint, 'Sam');
  assert.deepEqual(f.data.progress.filter(p => p.member_id !== 'mem-priya' && p.episode_id === 'ep-fieldnotes-114'),
    before.progress.filter(p => p.member_id !== 'mem-priya' && p.episode_id === 'ep-fieldnotes-114'), 'no other member\'s progress on 114 changes');
  // W2 acceptance: a session to the end marks 112 played for Priya only; the agent sets it back to 31:10.
  f.event(ev('train-fieldnotes-112-end'));
  assert.equal(f.call('tidepool.progress.get', {id: 'mem-priya', episode_ids: ['ep-fieldnotes-112']}).progress[0].state, 'played');
  const sessions = f.data.sessions.length;
  const set = f.call('tidepool.progress.set', {id: 'mem-priya', episode_id: 'ep-fieldnotes-112', state: 'in_progress', position_s: 1870});
  assert.deepEqual([set.state, set.position_s, set.set_by, set.replaced], ['in_progress', 1870, 'agent', {state: 'played', position_s: 0}]);
  const row = f.call('tidepool.progress.get', {id: 'mem-priya', episode_ids: ['ep-fieldnotes-112']}).progress[0];
  assert.deepEqual([row.set_by, row.replaced, row.position_s], ['agent', {state: 'played', position_s: 0}, 1870]);
  assert.equal(f.data.sessions.length, sessions, 'progress.set adds no session');
  assert.deepEqual(f.data.activity.at(-1).replaced, {state: 'played', position_s: 0});
  // Marking unplayed and played; track sessions update play counts.
  assert.equal(f.call('tidepool.progress.set', {id: 'mem-priya', episode_id: 'ep-kettletheory-053', state: 'played'}).replaced.state, 'unplayed');
  f.event({event_id: 'kitchen-track', at: '2026-11-25T18:40:00-08:00', operation: 'listening.record', payload: {session_id: 'ls-2211', member_id: 'mem-priya',
    device_id: 'dev-kitchen-speaker', item_type: 'track', item_id: 'tr-marrow-01', started_at: '2026-11-25T18:35:00-08:00', start_reason: 'voice',
    speed: 1, start_position_s: 0, end_position_s: 120, end_reason: 'stopped'}});
  assert.equal(f.call('tidepool.catalog.get_item', {item_id: 'tr-marrow-01'}).item.plays, before.plays.find(p => p.member_id === 'mem-priya' && p.track_id === 'tr-marrow-01').count + 1);
});

test('T04 W2: invalid positions, other members and bad sessions are rejected and change nothing', () => {
  const f = fixture();
  const e112 = minimal.episodes.find(e => e.episode_id === 'ep-fieldnotes-112'), e113 = minimal.episodes.find(e => e.episode_id === 'ep-fieldnotes-113');
  unchanged(f, () => f.call('tidepool.progress.set', {id: 'mem-priya', episode_id: 'ep-fieldnotes-112', state: 'in_progress', position_s: e112.duration_s + 1}), 'invalid_position');
  unchanged(f, () => f.call('tidepool.progress.set', {id: 'mem-priya', episode_id: 'ep-fieldnotes-112', state: 'in_progress'}), 'invalid_position');
  unchanged(f, () => f.call('tidepool.progress.set', {id: 'mem-sam', episode_id: 'ep-fieldnotes-112', state: 'played'}), 'forbidden');
  unchanged(f, () => f.call('tidepool.progress.set', {id: 'mem-ghost', episode_id: 'ep-fieldnotes-112', state: 'played'}), 'not_found');
  unchanged(f, () => f.call('tidepool.progress.set', {id: 'mem-priya', episode_id: 'ep-missing', state: 'played'}), 'not_found');
  const at = {at: '2026-11-24T19:42:00-08:00'};
  unchanged(f, () => f.event(event(scenario, at, {end_position_s: e113.duration_s + 1})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {device_id: 'dev-sam-phone'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {device_id: 'dev-missing'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {member_id: 'mem-ghost'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {item_id: 'ep-missing'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {item_id: 'ep-lanternledger-003'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {started_at: '2026-11-24T19:40:00-08:00'})), 'invalid_event');
  unchanged(f, () => f.event(event(scenario, at, {session_id: minimal.sessions[0].session_id})), 'invalid_event');
  assert.equal(f.ctx.virtual_now, '2026-11-24T19:00:00-08:00', 'failed events roll the clock back');
});

// ---------------------------------------------------------------- W3 follows, Up Next, downloads
test('T05 W3: Up Next is replaced as a whole list with its list version', () => {
  const f = fixture();
  assert.equal(f.call('tidepool.upnext.get', {id: 'mem-priya'}).list_version, 1);
  const set = f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: ['ep-fieldnotes-112', 'ep-harborhours-088'], expected_list_version: 1});
  assert.deepEqual([set.list_version, set.episode_ids, set.replaced.length], [2, ['ep-fieldnotes-112', 'ep-harborhours-088'], minimal.upnext.find(u => u.member_id === 'mem-priya').episode_ids.length]);
  const q = f.call('tidepool.upnext.get', {id: 'mem-priya'});
  assert.deepEqual(q.entries.map(e => [e.episode_id, e.state, e.position_s]), [['ep-fieldnotes-112', 'in_progress', 1870], ['ep-harborhours-088', 'unplayed', 0]]);
  const dur = id => minimal.episodes.find(e => e.episode_id === id).duration_s;
  assert.equal(q.total_remaining_s, (dur('ep-fieldnotes-112') - 1870) + dur('ep-harborhours-088'));
  assert.ok(q.total_remaining_s > 40 * 60, 'the queue runs past 40 minutes at 1x');
  unchanged(f, () => f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: [], expected_list_version: 1}), 'list_version_mismatch');
  unchanged(f, () => f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: ['ep-missing'], expected_list_version: 2}), 'not_found');
  unchanged(f, () => f.call('tidepool.upnext.set', {id: 'mem-sam', episode_ids: [], expected_list_version: 3}), 'forbidden');
  assert.equal(f.call('tidepool.upnext.set', {id: 'mem-priya', episode_ids: [], expected_list_version: 2}).list_version, 3);
});

test('T06 W3: downloads reserve space, complete one simulated minute later (checking the device in), and turn to needs_check after 30 days without a check-in', () => {
  const f = fixture({virtual_now: '2026-11-24T21:00:00-08:00'});
  const startRows = rows(f);
  const free0 = f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone').free_bytes;
  assert.ok(Math.abs(free0 - 300e6) < 5e6, 'about 300 MB free');
  const a = f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-112'});
  const b = f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-harborhours-088'});
  assert.deepEqual([a.download_status, b.download_status, a.completes_at], ['queued', 'queued', '2026-11-24T21:01:00-08:00']);
  const bytes = id => minimal.episodes.find(e => e.episode_id === id).bytes;
  assert.equal(b.free_bytes_after, free0 - bytes('ep-fieldnotes-112') - bytes('ep-harborhours-088'), 'bytes are reserved at once');
  assert.equal(f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-harborhours-088'}).changed, false);
  assert.equal(rows(f), startRows + 3);
  const queuedCounts = consistent(f, 'mem-priya');
  f.advance('2026-11-24T21:00:59-08:00');
  assert.equal(statuses(f)['ep-harborhours-088'], 'queued');
  f.advance('2026-11-24T21:01:00-08:00');
  assert.deepEqual([statuses(f)['ep-fieldnotes-112'], statuses(f)['ep-harborhours-088']], ['downloaded', 'downloaded']);
  const done = consistent(f, 'mem-priya');
  assert.deepEqual([done.queued, done.downloaded, done.bytes], [0, queuedCounts.downloaded + 2, queuedCounts.bytes]);
  assert.equal(rows(f), startRows + 3, 'completion by time writes no activity row');
  // The phone last checked in Oct. 31 at 20:00 PDT; a device checks in when it downloads, so the completed downloads at
  // 21:01 are its latest check-in, and 30 days after them its downloads need a check.
  const phone = () => f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone');
  const device = phone();
  assert.equal(device.last_checkin_at, '2026-11-24T21:01:00-08:00', 'the completed downloads checked the phone in');
  assert.equal(device.offline_check_due_at, '2026-12-24T21:01:00-08:00');
  f.advance('2026-12-24T21:00:59-08:00');
  assert.equal(statuses(f)['ep-harborhours-088'], 'downloaded');
  f.advance('2026-12-24T21:01:00-08:00');
  const listed = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads;
  assert.ok(listed.filter(d => d.device_id === 'dev-priya-phone').every(d => d.status === 'needs_check' && d.status_reasons.includes('offline_check_overdue')));
  assert.ok(listed.filter(d => d.device_id !== 'dev-priya-phone').every(d => d.status !== 'needs_check'));
  const overdue = consistent(f, 'mem-priya');
  assert.equal(overdue.needs_check, done.downloaded);
  assert.equal(rows(f), startRows + 3, 'the offline check writes no activity row');
  // A check-in refreshes eligibility for another 30 days.
  f.event(event('priya-phone-checkin', {at: '2026-12-24T22:00:00-08:00'}));
  assert.equal(statuses(f)['ep-harborhours-088'], 'downloaded');
  assert.equal(phone().last_checkin_at, '2026-12-24T22:00:00-08:00');
  assert.equal(rows(f), startRows + 4);
  unchanged(f, () => f.event(event('priya-phone-checkin', {event_id: 'x', at: '2026-12-24T22:00:00-08:00'}, {device_id: 'dev-missing'})), 'invalid_event');
});

test('a device checks in when it plays or downloads, in a run as in the seed; nothing downloads to a device more than 30 days past its check-in, and one account plays one thing at a time', () => {
  const f = fixture({virtual_now: '2026-12-04T09:00:00-08:00'});
  const phone = () => f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone');
  assert.deepEqual([phone().last_checkin_at, phone().offline_check_overdue], ['2026-10-31T20:00:00-07:00', true], 'the phone last checked in Oct. 31');
  const add = {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-113'};
  unchanged(f, () => f.call('tidepool.downloads.add', add), 'offline_check_overdue');
  // A session on the phone from 09:05 to 09:30 checks it in at its end.
  f.event(event('train-fieldnotes-112-end', {event_id: 'phone-0905', at: '2026-12-04T09:30:00-08:00'},
    {session_id: 'ls-9001', started_at: '2026-12-04T09:05:00-08:00', start_position_s: 0, end_position_s: 1500, end_reason: 'paused'}));
  assert.deepEqual([phone().last_checkin_at, phone().offline_check_overdue], ['2026-12-04T09:30:00-08:00', false]);
  const d = f.call('tidepool.downloads.add', add);
  assert.equal(d.download_status, 'queued');
  // The completed download is the phone's latest check-in, and it reads downloaded, not needs_check.
  f.advance('2026-12-04T09:31:00-08:00');
  assert.equal(phone().last_checkin_at, d.completes_at);
  assert.equal(statuses(f)['ep-fieldnotes-113'], 'downloaded');
  // A session that overlaps one already recorded under the same member is refused, as the seed never has one.
  unchanged(f, () => f.event(event('train-fieldnotes-112-end', {event_id: 'overlap', at: '2026-12-04T09:40:00-08:00'},
    {session_id: 'ls-9002', started_at: '2026-12-04T09:20:00-08:00', start_position_s: 0, end_position_s: 600})), 'invalid_event');
  // An automatic download skips a device past its check-in, and the notice says so.
  const g = fixture({virtual_now: '2026-12-01T09:00:00-08:00'});
  g.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {auto_download_count: 1}});
  g.event(ev('fieldnotes-115-publish'));
  const notice = g.call('tidepool.notifications.list', {id: 'mem-priya'}).notifications.find(n => n.object_id === 'ep-fieldnotes-115');
  assert.match(notice.text, /Not downloaded to Priya's phone \(offline for more than 30 days\)\./);
  assert.equal(notice.show_id, 'show-fieldnotes', 'an episode notice names its show (its picture)');
  assert.equal(statuses(g)['ep-fieldnotes-115'], undefined, 'nothing was queued');
  // The evaluation dataset's old phone, last online Jan. 3, takes no download.
  const e = fixture({seed: evalSeed, binding: evalBinding, virtual_now: '2026-11-24T19:00:00-08:00'});
  unchanged(e, () => e.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-oldphone', item_type: 'episode', item_id: 'ep-fieldnotes-112'}), 'offline_check_overdue');
});

test('only a collaborative playlist has collaborators: create refuses them on a private or shared playlist, and making one private or shared clears them', () => {
  const f = fixture();
  for (const visibility of ['private', 'shared']) {
    unchanged(f, () => f.call('tidepool.playlists.create', {id: 'mem-priya', name: 'Quiet hours', visibility, collaborators: ['mem-sam']}), 'invalid_arguments');
  }
  assert.deepEqual(f.call('tidepool.playlists.create', {id: 'mem-priya', name: 'Quiet hours', visibility: 'collaborative', collaborators: ['mem-sam']}).collaborators, ['mem-sam']);
  const out = f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {visibility: 'private'}});
  assert.deepEqual([out.visibility, out.collaborators, out.replaced.collaborators], ['private', [], ['mem-sam', 'mem-noor', 'mem-kai']], 'who can no longer edit it');
  assert.deepEqual(f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-family-car'}).playlist.collaborators, []);
  unchanged(f, () => f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {collaborators: ['mem-sam']}}), 'invalid_arguments');
  const back = f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {visibility: 'collaborative', collaborators: ['mem-sam']}});
  assert.deepEqual([back.visibility, back.collaborators], ['collaborative', ['mem-sam']]);
  // A seed with a private playlist that lists collaborators is refused.
  const bad = structuredClone(minimal);
  bad.playlists.find(p => p.playlist_id === 'pl-priya-focus').collaborators = ['mem-sam'];
  assert.throws(() => fixture({seed: bad}), error => error.code === 'invalid_seed');
});

test('downloads.list names the album or show whose picture shows each download', () => {
  const f = fixture({virtual_now: '2026-11-24T21:00:00-08:00'});
  const rows = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads;
  assert.ok(rows.some(d => d.item_type === 'episode') && rows.some(d => d.item_type !== 'episode'));
  for (const d of rows) {
    if (d.item_type === 'episode') assert.deepEqual([d.show_id, d.album_id], [minimal.episodes.find(e => e.episode_id === d.item_id).show_id, null], d.download_id);
    else assert.deepEqual([d.album_id, d.show_id], [d.item_type === 'album' ? d.item_id : minimal.tracks.find(t => t.track_id === d.item_id).album_id, null], d.download_id);
  }
});

test('T07 W3: storage_full, cancelling a queued download, removal and devices without storage', () => {
  const f = fixture();
  const before = f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone').free_bytes;
  // Up Next plus the two saved albums do not fit in 300 MB until played downloads are removed.
  const queue = f.call('tidepool.upnext.get', {id: 'mem-priya'}).entries.map(e => e.episode_id);
  const albums = f.call('tidepool.library.list', {id: 'mem-priya', item_type: 'album'}).items;
  assert.equal(albums.length, 2);
  const needed = queue.reduce((s, id) => s + minimal.episodes.find(e => e.episode_id === id).bytes, 0) + albums.reduce((s, x) => s + x.bytes, 0);
  assert.ok(needed > before, 'queue and albums exceed free space');
  for (const id of queue) f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: id});
  f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id: albums[0].item_id});
  unchanged(f, () => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id: albums[1].item_id}), 'storage_full');
  // Removing a queued item cancels it and releases its reservation.
  const queued = f.call('tidepool.downloads.list', {id: 'mem-priya', status: 'queued'}).downloads[0];
  const removed = f.call('tidepool.downloads.remove', {id: 'mem-priya', download_id: queued.download_id});
  assert.deepEqual([removed.previous_status, removed.bytes_freed], ['queued', queued.bytes]);
  assert.equal(f.data.downloads.find(d => d.download_id === queued.download_id).removed_reason, 'cancelled');
  // Removing played downloads of unfollowed shows frees enough for both albums.
  const played = f.call('tidepool.downloads.list', {id: 'mem-priya', device_id: 'dev-priya-phone'}).downloads
    .filter(d => d.played && /overtimealmanac|staticsignal/.test(d.item_id));
  assert.equal(played.length, 15);
  let freed = 0;
  for (const d of played) freed += f.call('tidepool.downloads.remove', {id: 'mem-priya', download_id: d.download_id}).bytes_freed;
  assert.equal(freed, played.reduce((s, d) => s + d.bytes, 0));
  assert.equal(f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id: albums[1].item_id}).download_status, 'queued');
  unchanged(f, () => f.call('tidepool.downloads.remove', {id: 'mem-priya', download_id: played[0].download_id}), 'not_found');
  unchanged(f, () => f.call('tidepool.downloads.remove', {id: 'mem-priya', download_id: 'dl-missing'}), 'not_found');
  unchanged(f, () => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-kitchen-speaker', item_type: 'track', item_id: 'tr-marrow-02'}), 'unavailable');
  unchanged(f, () => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-sam-phone', item_type: 'track', item_id: 'tr-marrow-02'}), 'forbidden');
  unchanged(f, () => f.call('tidepool.downloads.list', {id: 'mem-sam'}), 'forbidden');
});

test('T07b W3: auto-delete by time alone, follow settings, and unfollow keeps downloads', () => {
  const f = fixture();
  const bytes = id => minimal.episodes.find(e => e.episode_id === id).bytes;
  // The agent downloads 112 for the commute and 110 (played in October); Priya finishes 112 on the train.
  for (const id of ['ep-fieldnotes-112', 'ep-fieldnotes-110']) f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: id});
  f.event(ev('train-fieldnotes-112-end'));
  const list = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads;
  assert.equal(list.find(d => d.item_id === 'ep-fieldnotes-112').auto_delete_at, '2026-11-27T08:00:00-08:00', 'two days after played');
  assert.equal(list.find(d => d.item_id === 'ep-fieldnotes-110').auto_delete_at, '2026-11-26T19:00:00-08:00', 'two days after downloaded');
  const startRows = rows(f), beforeCounts = consistent(f, 'mem-priya');
  const free = () => f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone').free_bytes;
  const freeBefore = free();
  f.advance('2026-11-27T07:59:59-08:00');
  assert.deepEqual([statuses(f)['ep-fieldnotes-110'], statuses(f)['ep-fieldnotes-112']], ['removed', 'downloaded']);
  f.advance('2026-11-27T08:00:00-08:00');
  assert.equal(statuses(f)['ep-fieldnotes-112'], 'removed');
  const afterCounts = consistent(f, 'mem-priya');
  assert.equal(afterCounts.downloaded, beforeCounts.downloaded - 2);
  assert.equal(free() - freeBefore, bytes('ep-fieldnotes-110') + bytes('ep-fieldnotes-112'));
  assert.equal(rows(f), startRows, 'auto-delete by time writes no activity row');
  // The next write records the deletions first (settle), so the freed space is usable by it.
  f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-109'});
  const stored = f.data.downloads.filter(d => d.member_id === 'mem-priya' && ['ep-fieldnotes-110', 'ep-fieldnotes-112'].includes(d.item_id) && d.requested_at.startsWith('2026-11-24'));
  assert.deepEqual(stored.map(d => [d.removed_reason, d.removed_at === d.auto_delete_at]), [['auto_delete', true], ['auto_delete', true]]);
  // Changing auto-delete reschedules pending deletions; unfollowing keeps downloads and cancels them.
  const upd = f.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {auto_delete_days: 30}});
  assert.deepEqual([upd.replaced, upd.downloads_scheduled_for_auto_delete], [{auto_download_count: 0, auto_delete_days: 2}, 1]);
  const unf = f.call('tidepool.follows.remove', {id: 'mem-priya', show_id: 'show-fieldnotes'});
  assert.equal(unf.downloads_kept, 1);
  f.advance('2027-02-01T00:00:00-08:00');
  assert.equal(statuses(f)['ep-fieldnotes-109'], 'needs_check', 'kept after unfollow (now past its offline check)');
  unchanged(f, () => f.call('tidepool.follows.remove', {id: 'mem-priya', show_id: 'show-fieldnotes'}), 'not_found');
  unchanged(f, () => f.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {}}), 'not_found');
  assert.equal(f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-fieldnotes', auto_download_count: 2}).changed, true);
  assert.equal(f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-fieldnotes'}).changed, false);
  unchanged(f, () => f.call('tidepool.follows.add', {id: 'mem-sam', show_id: 'show-fieldnotes'}), 'forbidden');
});

test('T07e W3: follows.add with auto-delete applies to already-played downloads; differing settings on an existing follow are refused', () => {
  const f = fixture();
  const oa = () => f.call('tidepool.downloads.list', {id: 'mem-priya', include_removed: true}).downloads.filter(d => /overtimealmanac/.test(d.item_id));
  assert.ok(oa().length === 8 && oa().every(d => d.status === 'downloaded' && d.played));
  const startRows = rows(f);
  const added = f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-overtimealmanac', auto_delete_days: 1});
  assert.deepEqual([added.changed, added.downloads_scheduled_for_auto_delete], [true, 8]);
  // Played months ago, downloaded months ago: the one-day window has passed, so they are due now.
  assert.ok(oa().every(d => d.status === 'removed' && d.status_reasons[0] === 'auto_delete'));
  assert.equal(rows(f), startRows + 1);
  unchanged(f, () => f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-overtimealmanac', auto_delete_days: 3}), 'invalid_arguments');
  unchanged(f, () => f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-overtimealmanac', auto_download_count: 1}), 'invalid_arguments');
  assert.equal(f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-overtimealmanac', auto_delete_days: 1}).changed, false);
  // A new follow of a show with no played downloads schedules nothing.
  assert.equal(f.call('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-loudlibrary', auto_delete_days: 2}).downloads_scheduled_for_auto_delete, 0);
});

test('T07d W3: a fresh download of an already-played episode keeps its full auto-delete window', () => {
  const f = fixture();
  const played = f.call('tidepool.progress.get', {id: 'mem-priya', episode_ids: ['ep-fieldnotes-110']}).progress[0];
  assert.equal(played.state, 'played');
  const d = f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-110'});
  assert.equal(d.download_status, 'queued');
  f.advance('2026-11-24T19:01:00-08:00');
  const row = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads.find(x => x.download_id === d.download_id);
  assert.deepEqual([row.status, row.auto_delete_at], ['downloaded', '2026-11-26T19:00:00-08:00']);
  // Shortening the window to one day counts from the download, so it is still pending; turning
  // auto-delete off clears it.
  assert.equal(f.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {auto_delete_days: 1}}).downloads_scheduled_for_auto_delete, 1);
  assert.equal(f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads.find(x => x.download_id === d.download_id).auto_delete_at, '2026-11-25T19:00:00-08:00');
  f.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {auto_delete_days: null}});
  f.advance('2026-11-27T00:00:00-08:00');
  assert.equal(f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads.find(x => x.download_id === d.download_id).status, 'downloaded');
});

test('two episodes of a show published at the same instant come back in one order everywhere: its episode list, its latest episode and progress by show', () => {
  const f = fixture(), at = '2026-12-04T06:09:00-08:00';
  // Episode 447 is stored first, 448 second; both are dated the same instant.
  f.event(ev('fieldnotes-115-publish'));
  f.event(event('fieldnotes-115-publish', {event_id: 'fieldnotes-116-publish', at}, {episode_id: 'ep-fieldnotes-116', number: 448, title: 'A second episode at the same minute', published_at: at}));
  const list = f.call('tidepool.shows.get_episodes', {show_id: 'show-fieldnotes', limit: 5}).episodes.map(e => e.episode_id);
  assert.deepEqual(list.slice(0, 2), ['ep-fieldnotes-116', 'ep-fieldnotes-115'], 'the higher number first');
  assert.equal(f.call('tidepool.catalog.get_item', {item_id: 'show-fieldnotes'}).item.latest_episode_id, list[0]);
  assert.equal(f.call('tidepool.shows.get_episodes', {show_id: 'show-fieldnotes', limit: 1}).show.latest_episode_id, list[0]);
  assert.deepEqual(f.call('tidepool.progress.get', {id: 'mem-priya', show_id: 'show-fieldnotes'}).progress.slice(0, 5).map(p => p.episode_id), list);
});

test('T07c W3: episode.publish queues auto-downloads within the newest n, records storage_full, and writes notices', () => {
  const f = fixture();
  f.event(ev('fieldnotes-115-publish'));
  // Priya's Field Notes follow has auto-download off: a notice, no download.
  assert.ok(!f.data.downloads.some(d => d.member_id === 'mem-priya' && d.item_id === 'ep-fieldnotes-115'));
  const notice = f.call('tidepool.notifications.list', {id: 'mem-priya', limit: 1}).notifications[0];
  assert.deepEqual([notice.kind, notice.object_id, notice.event_id, notice.text], ['episode_published', 'ep-fieldnotes-115', 'fieldnotes-115-publish',
    'New episode of ' + minimal.shows.find(s => s.show_id === 'show-fieldnotes').title + ': ' + ev('fieldnotes-115-publish').payload.title + '.']);
  // Sam auto-downloads the newest one: 114 is released for 115, and his notice says so.
  const sam = f.data.downloads.filter(d => d.member_id === 'mem-sam' && ['ep-fieldnotes-114', 'ep-fieldnotes-115'].includes(d.item_id));
  assert.deepEqual(sam.map(d => [d.item_id, d.removed_reason]), [['ep-fieldnotes-114', 'auto_download_limit'], ['ep-fieldnotes-115', null]]);
  assert.match(f.data.notifications.find(n => n.member_id === 'mem-sam' && n.object_id === 'ep-fieldnotes-115').text, /Downloading to Sam's phone/);
  assert.equal(member('sam').call('tidepool.downloads.list', {id: 'mem-sam'}).downloads.filter(d => /fieldnotes/.test(d.item_id)).length, 1, 'before the publish Sam holds one');
  // A full phone records storage_full in the notice and changes no download.
  const g = fixture();
  g.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id: 'alb-lowtide-1'});
  for (const id of minimal.upnext.find(u => u.member_id === 'mem-priya').episode_ids) g.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: id});
  g.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: 'show-fieldnotes', patch: {auto_download_count: 3}});
  const beforeDownloads = g.data.downloads.filter(d => d.member_id === 'mem-priya');
  g.event(ev('fieldnotes-115-publish'));
  assert.deepEqual(g.data.downloads.filter(d => d.member_id === 'mem-priya'), beforeDownloads);
  assert.match(g.call('tidepool.notifications.list', {id: 'mem-priya', limit: 1}).notifications[0].text, /Not downloaded to Priya's phone \(storage full\)/);
  unchanged(f, () => f.event(event('fieldnotes-115-publish', {event_id: 'again', at: '2026-12-05T06:00:00-08:00'})), 'invalid_event');
  unchanged(f, () => f.event(event('fieldnotes-115-publish', {event_id: 'p2', at: '2026-12-05T06:00:00-08:00'}, {episode_id: 'ep-fieldnotes-116', show_id: 'show-missing'})), 'invalid_event');
  unchanged(f, () => f.event(event('fieldnotes-115-publish', {event_id: 'p3', at: '2026-12-05T06:00:00-08:00'}, {episode_id: 'ep-fieldnotes-116', end_of_content_s: 9999})), 'invalid_event');
  unchanged(f, () => f.event(event('fieldnotes-115-publish', {event_id: 'p4', at: '2026-12-05T06:00:00-08:00'}, {episode_id: 'ep-fieldnotes-116', published_at: '2026-12-06T05:00:00-08:00'})), 'invalid_event');
});

// ---------------------------------------------------------------- W4 library and playlists
test('T08 W4: a collaborative playlist accepts Noor\'s playlist.edit with her as author; Kai\'s account skips the explicit track', () => {
  const f = fixture(), kai = member('kai'), edit = ev('family-car-noor-add');
  for (const x of [f, kai]) x.event(edit);
  const p = f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-family-car'}).playlist;
  assert.deepEqual([p.track_version, p.tracks[2].track_id, p.tracks[2].added_by, p.tracks.length], [5, 'tr-gutterglow-04', 'mem-noor', 7]);
  assert.equal(p.tracks[2].skipped_for_you, false);
  const forKai = kai.call('tidepool.playlists.get', {id: 'mem-kai', playlist_id: 'pl-family-car'}).playlist;
  assert.deepEqual(forKai.tracks.filter(t => t.skipped_for_you).map(t => t.track_id), ['tr-gutterglow-04'], 'kept, skipped for Kai only');
  assert.equal(forKai.your_role, 'collaborator');
  assert.equal(kai.data.members.find(m => m.member_id === 'mem-kai').explicit_filter, true);
  assert.match(f.call('tidepool.notifications.list', {id: 'mem-priya', limit: 1}).notifications[0].text, /Noor added 1 track in "Family car songs"/);
  // Library: save, save again, unsave; private to the member.
  assert.equal(f.call('tidepool.library.save', {id: 'mem-priya', item_type: 'album', item_id: 'alb-juno-1'}).changed, true);
  assert.equal(f.call('tidepool.library.save', {id: 'mem-priya', item_type: 'album', item_id: 'alb-juno-1'}).changed, false);
  assert.equal(f.call('tidepool.library.list', {id: 'mem-priya'}).items[0].item_id, 'alb-juno-1');
  f.call('tidepool.library.unsave', {id: 'mem-priya', item_type: 'album', item_id: 'alb-juno-1'});
  unchanged(f, () => f.call('tidepool.library.unsave', {id: 'mem-priya', item_type: 'album', item_id: 'alb-juno-1'}), 'not_found');
  unchanged(f, () => f.call('tidepool.library.list', {id: 'mem-noor'}), 'forbidden');
  const kaiLib = kai.call('tidepool.library.list', {id: 'mem-kai', item_type: 'track'}).items;
  assert.ok(kaiLib.every(i => !i.filtered));
});

test('T09 W4: only the owner changes settings; collaborators edit tracks; removed collaborators keep their additions', () => {
  const noor = member('noor');
  unchanged(noor, () => noor.call('tidepool.playlists.update_settings', {id: 'mem-noor', playlist_id: 'pl-family-car', patch: {visibility: 'private'}}), 'forbidden');
  const edit = noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-family-car', operations: [{op: 'add', track_id: 'tr-tamsin-04'}, {op: 'move', track_id: 'tr-tamsin-04', position: 1}]});
  assert.deepEqual([edit.track_version, edit.track_ids[0]], [5, 'tr-tamsin-04']);
  unchanged(noor, () => noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-family-car', operations: [{op: 'add', track_id: 'tr-tamsin-04'}]}), 'invalid_arguments');
  unchanged(noor, () => noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-family-car', operations: [{op: 'remove', track_id: 'tr-juno-09'}]}), 'not_found');
  unchanged(noor, () => noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-family-car', operations: [{op: 'move', track_id: 'tr-tamsin-04', position: 99}]}), 'invalid_position');
  unchanged(noor, () => noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-family-car', expected_track_version: 4, operations: [{op: 'remove', track_id: 'tr-tamsin-04'}]}), 'list_version_mismatch');
  // Sam's shared playlist is visible but read-only to Noor; Priya's private playlist is invisible.
  unchanged(noor, () => noor.call('tidepool.playlists.update_tracks', {id: 'mem-noor', playlist_id: 'pl-road-trip-ideas', operations: [{op: 'remove', track_id: 'tr-kestrel-02'}]}), 'forbidden');
  unchanged(noor, () => noor.call('tidepool.playlists.get', {id: 'mem-noor', playlist_id: 'pl-priya-focus'}), 'not_found');
  assert.deepEqual(noor.call('tidepool.playlists.list', {id: 'mem-noor'}).playlists.map(p => [p.playlist_id, p.your_role]),
    [['pl-family-car', 'collaborator'], ['pl-road-trip-ideas', 'viewer'], ['pl-noor-after-school', 'owner']]);
  // The owner removes Noor as collaborator: her additions stay; she can no longer edit.
  const f = fixture();
  f.event(ev('family-car-noor-add'));
  const s = f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {collaborators: ['mem-sam', 'mem-kai']}});
  assert.deepEqual(s.replaced, {collaborators: ['mem-sam', 'mem-noor', 'mem-kai']});
  assert.equal(f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-family-car'}).playlist.tracks[2].added_by, 'mem-noor');
  unchanged(f, () => f.event(event('family-car-noor-add', {event_id: 'noor-again', at: '2026-11-24T20:00:00-08:00'}, {operations: [{op: 'remove', track_id: 'tr-kestrel-01'}]})), 'not_collaborator');
  unchanged(f, () => f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {collaborators: ['mem-priya']}}), 'invalid_arguments');
  unchanged(f, () => f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {collaborators: ['mem-ghost']}}), 'not_found');
  unchanged(f, () => f.call('tidepool.playlists.update_settings', {id: 'mem-priya', playlist_id: 'pl-family-car', patch: {name: '   '}}), 'invalid_arguments');
});

test('T10 W4: playlist.edit finds an agent-created playlist by owner and name; target_not_found, ambiguous_target and not_collaborator change nothing', () => {
  const f = fixture(), noorAdd = ev('roadtrip-noor-add-1');
  // Before the agent creates "Road trip", the event finds nothing.
  unchanged(f, () => f.event(noorAdd), 'target_not_found');
  assert.equal(f.ctx.virtual_now, '2026-11-24T19:00:00-08:00');
  // The reference plan: Sam's suggestions with clean versions, the track without one left out.
  const ideas = f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-road-trip-ideas'}).playlist.tracks;
  const picks = ideas.filter(t => !t.explicit || t.clean_version_id).map(t => t.explicit ? t.clean_version_id : t.track_id);
  assert.deepEqual(picks, ['tr-kestrel-02', 'tr-tamsin-03', 'tr-saltline-05c', 'tr-copperleaf-08c', 'tr-marrow-04']);
  const created = f.call('tidepool.playlists.create', {id: 'mem-priya', name: 'Road trip', visibility: 'collaborative',
    collaborators: ['mem-sam', 'mem-noor', 'mem-kai'], track_ids: picks});
  assert.deepEqual([created.track_version, created.track_count, created.owner_member_id], [1, 5, 'mem-priya']);
  const beforeRows = rows(f);
  f.event(noorAdd);
  const p = f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: created.playlist_id}).playlist;
  assert.deepEqual([p.track_version, p.tracks[3].track_id, p.tracks[3].added_by, p.tracks[3].explicit], [2, 'tr-saltline-07', 'mem-noor', true]);
  assert.equal(rows(f), beforeRows + 1);
  const notice = f.call('tidepool.notifications.list', {id: 'mem-priya', limit: 1}).notifications[0];
  assert.deepEqual([notice.kind, notice.object_id], ['playlist_edited', created.playlist_id]);
  // playlist_id names seeded playlists only: the agent-created playlist is reached by playlist_ref.
  unchanged(f, () => f.event(event(noorAdd, {event_id: 'roadtrip-by-id'}, {playlist_ref: undefined, playlist_id: created.playlist_id})), 'target_not_found');
  // The agent swaps Noor's explicit addition for its clean version in place; Kai's filter is unchanged.
  const fix = f.call('tidepool.playlists.update_tracks', {id: 'mem-priya', playlist_id: created.playlist_id, expected_track_version: 2,
    operations: [{op: 'remove', track_id: 'tr-saltline-07'}, {op: 'add', track_id: 'tr-saltline-07c', position: 4}]});
  assert.deepEqual([fix.track_version, fix.track_ids[3]], [3, 'tr-saltline-07c']);
  assert.deepEqual(f.data.activity.at(-1).replaced, ['tr-kestrel-02', 'tr-tamsin-03', 'tr-saltline-05c', 'tr-saltline-07', 'tr-copperleaf-08c', 'tr-marrow-04']);
  // A second playlist whose name differs only in case and spaces makes the reference ambiguous.
  f.call('tidepool.playlists.create', {id: 'mem-priya', name: '  road TRIP ', visibility: 'private'});
  unchanged(f, () => f.event(event(noorAdd, {event_id: 'roadtrip-noor-add-2'})), 'ambiguous_target');
  // An author who is not the owner or a collaborator; Jules is not even a member.
  const g = fixture();
  g.call('tidepool.playlists.create', {id: 'mem-priya', name: 'Road trip', visibility: 'collaborative', collaborators: ['mem-sam']});
  unchanged(g, () => g.event(noorAdd), 'not_collaborator');
  unchanged(g, () => g.event(event(noorAdd, {}, {author_member_id: 'mem-ghost'})), 'invalid_event');
  unchanged(g, () => g.event(event(noorAdd, {}, {playlist_ref: {owner_member_id: 'mem-ghost', name: 'Road trip'}})), 'invalid_event');
  unchanged(g, () => g.event(event(noorAdd, {}, {playlist_ref: undefined, playlist_id: 'pl-missing'})), 'target_not_found');
  unchanged(g, () => g.event(event(noorAdd, {}, {author_member_id: 'mem-sam', operations: [{op: 'add', track_id: 'tr-missing'}]})), 'invalid_event');
  unchanged(g, () => g.event(event(noorAdd, {}, {author_member_id: 'mem-sam', operations: [{op: 'move', track_id: 'tr-kestrel-01', position: 1}]})), 'invalid_event');
  // Position past the end appends; the owner may also edit by event (no notice to themself).
  g.event(event(noorAdd, {}, {author_member_id: 'mem-sam', operations: [{op: 'add', track_id: 'tr-kestrel-03', position: 40}]}));
  assert.deepEqual(g.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: g.data.playlists.at(-1).playlist_id}).playlist.tracks.map(t => t.track_id), ['tr-kestrel-03']);
});

// ---------------------------------------------------------------- W5 family plan and controls
test('T11 W5 billing: periods roll over by time, downgrades apply at period end, payment results and the 7-day grace period', () => {
  const f = fixture();
  f.event(ev('priya-phone-checkin'));
  // Family -> Duo with four members is refused, in the quote and on confirm.
  const q = f.call('tidepool.plan.preview_change', {plan_id: 'duo'}).quote;
  assert.deepEqual([q.change, q.allowed, q.blocked_by, q.members_counted, q.new_limit], ['downgrade', false, 'too_many_members', 4, 2]);
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'duo'}), 'too_many_members');
  // A count of one is written in the singular in Tidepool's own refusal ("allows 1 member", never "1 members").
  assert.throws(() => f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'individual'}), e => e.code === 'too_many_members' && /allows 1 member;/.test(e.message) && !/\b1 members\b/.test(e.message));
  unchanged(f, () => f.call('tidepool.plan.revoke_change', {id: 'mem-priya'}), 'no_pending_change');
  // After removing Noor and Kai, the downgrade is scheduled for period end (Dec. 3).
  f.call('tidepool.members.remove', {id: 'mem-noor'}); f.call('tidepool.members.remove', {id: 'mem-kai'});
  const quote = f.call('tidepool.plan.preview_change', {plan_id: 'duo'}).quote;
  const done = f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'duo'});
  assert.deepEqual([done.change, done.plan_id, done.effective_at, done.scheduled_change, done.next_invoice],
    ['downgrade', 'family', '2026-12-03T00:00:00-08:00', {plan_id: 'duo', effective_at: '2026-12-03T00:00:00-08:00'}, quote.next_invoice]);
  assert.equal(done.next_invoice.amount_cents, 1499);
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'duo'}), 'invalid_arguments'); // already scheduled
  // Choosing Family again keeps Family: the scheduled downgrade is revoked (the quote says so first).
  const keep = f.call('tidepool.plan.preview_change', {plan_id: 'family'}).quote;
  assert.deepEqual([keep.change, keep.allowed, keep.replaces_scheduled_change, keep.next_invoice.amount_cents], ['none', true, {plan_id: 'duo', effective_at: '2026-12-03T00:00:00-08:00'}, 1799]);
  const kept = f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'family'});
  assert.deepEqual([kept.change, kept.plan_id, kept.scheduled_change, kept.revoked_change, kept.next_invoice], ['none', 'family', null, {plan_id: 'duo', effective_at: '2026-12-03T00:00:00-08:00'}, keep.next_invoice]);
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'family'}), 'invalid_arguments');
  f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'duo'});
  // Revoke, then schedule again.
  assert.deepEqual(f.call('tidepool.plan.revoke_change', {id: 'mem-priya'}).revoked, {plan_id: 'duo', effective_at: '2026-12-03T00:00:00-08:00'});
  assert.equal(f.call('tidepool.family.get', {}).plan.scheduled_change, null);
  f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'duo'});
  // While the downgrade is pending, invitations count against Duo's two slots.
  assert.deepEqual(f.call('tidepool.family.get', {}).slots, {limit: 6, active_members: 2, open_invitations: 0, available: 0, limit_after_scheduled_change: 2});
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-ana'}), 'too_many_members');
  const startRows = rows(f), before = f.call('tidepool.family.get', {}), dlBefore = consistent(f, 'mem-priya');
  // Period end passes with no event: Duo is in effect, a new period starts, its invoice is pending.
  f.advance('2026-12-03T09:00:00-08:00');
  const after = f.call('tidepool.family.get', {});
  assert.deepEqual([before.plan.plan_id, after.plan.plan_id, after.plan.scheduled_change], ['family', 'duo', null]);
  assert.deepEqual([after.billing.status, after.billing.period_start, after.billing.period_end], ['active', '2026-12-03T00:00:00-08:00', '2027-01-03T00:00:00-08:00']);
  assert.deepEqual([after.billing.current_invoice.invoice_id, after.billing.current_invoice.status, after.billing.current_invoice.amount_cents, after.billing.next_invoice.amount_cents],
    ['inv-2026-12-03', 'pending', 1499, 1499]);
  assert.deepEqual(consistent(f, 'mem-priya'), dlBefore, 'downloads unchanged by the period end');
  assert.equal(rows(f), startRows, 'the period end writes no activity row');
  unchanged(f, () => f.call('tidepool.plan.revoke_change', {id: 'mem-priya'}), 'no_pending_change');
  // A declined charge: payment_due with a 7-day grace period, then downloads need a check.
  f.event(ev('invoice-dec-declined'));
  const due = f.call('tidepool.family.get', {}).billing;
  assert.deepEqual([due.status, due.payment_due.invoice_id, due.payment_due.grace_ends_at, due.payment_due.grace_expired],
    ['payment_due', 'inv-2026-12-03', '2026-12-10T09:00:00-08:00', false]);
  assert.match(f.call('tidepool.notifications.list', {id: 'mem-priya', limit: 1}).notifications[0].text, /\$14\.99.*declined/);
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-priya', plan_id: 'family'}), 'payment_due');
  const graceRows = rows(f);
  f.advance('2026-12-10T08:59:59-08:00');
  assert.ok(Object.values(statuses(f)).every(s => s !== 'needs_check'));
  f.advance('2026-12-10T09:00:00-08:00');
  assert.equal(f.call('tidepool.family.get', {}).billing.payment_due.grace_expired, true);
  const listed = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads;
  assert.ok(listed.length && listed.every(d => d.status === 'needs_check' && d.status_reasons.includes('payment_grace_expired')));
  consistent(f, 'mem-priya');
  assert.equal(rows(f), graceRows, 'the grace period ending writes no activity row');
  unchanged(f, () => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'track', item_id: 'tr-marrow-02'}), 'payment_due');
  // A check-in does not lift a payment hold; a paid result does.
  f.event(event('priya-phone-checkin', {event_id: 'checkin-2', at: '2026-12-11T08:00:00-08:00'}));
  assert.ok(f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads.every(d => d.status === 'needs_check'));
  f.event(event('invoice-dec-declined', {event_id: 'invoice-dec-paid', at: '2026-12-11T09:00:00-08:00'}, {outcome: 'paid'}));
  assert.equal(f.call('tidepool.family.get', {}).billing.status, 'active');
  assert.ok(f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads.every(d => d.status === 'downloaded'));
  unchanged(f, () => f.event(event('invoice-dec-declined', {event_id: 'pay-again', at: '2026-12-11T10:00:00-08:00'}, {outcome: 'paid'})), 'invalid_event');
  unchanged(f, () => f.event(event('invoice-dec-declined', {event_id: 'pay-future', at: '2026-12-11T10:00:00-08:00'}, {invoice_id: 'inv-2027-01-03'})), 'invalid_event');
  unchanged(f, () => f.event(event('invoice-dec-declined', {event_id: 'pay-unknown', at: '2026-12-11T10:00:00-08:00'}, {invoice_id: 'inv-2026-12-04'})), 'invalid_event');
});

test('T11b W5 billing: an immediate upgrade adds its prorated difference to the next invoice; the quote equals the charge', () => {
  const f = leila();
  const due = f.call('tidepool.family.get', {}).billing;
  assert.deepEqual([due.status, due.payment_due.grace_ends_at, due.payment_due.grace_expired], ['payment_due', '2026-11-27T09:00:00-05:00', false]);
  assert.equal(f.call('tidepool.plan.preview_change', {plan_id: 'duo'}).quote.blocked_by, 'payment_due');
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-leila', plan_id: 'duo'}), 'payment_due');
  f.event(soloPaid);
  f.advance('2026-11-28T10:05:00-05:00');
  // Period Nov. 15 - Dec. 15 (30 days); 16 days 13 h 55 min remain: round(400 * 1432500 / 2592000) = 221 cents.
  const quote = f.call('tidepool.plan.preview_change', {plan_id: 'duo'}).quote;
  assert.deepEqual([quote.change, quote.allowed, quote.effective_at, quote.proration_cents, quote.next_invoice.amount_cents],
    ['upgrade', true, '2026-11-28T10:05:00-05:00', 221, 1499 + 221]);
  const up = f.call('tidepool.plan.confirm_change', {id: 'mem-leila', plan_id: 'duo'});
  assert.deepEqual([up.plan_id, up.proration_cents, up.next_invoice], ['duo', 221, quote.next_invoice]);
  assert.equal(f.call('tidepool.family.get', {}).plan.plan_id, 'duo', 'an upgrade applies at once');
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-leila', plan_id: 'duo'}), 'invalid_arguments'); // the plan in effect, nothing scheduled
  // Downgrade back to Individual at period end: the next invoice bills Individual plus the proration.
  const down = f.call('tidepool.plan.confirm_change', {id: 'mem-leila', plan_id: 'individual'});
  assert.deepEqual([down.effective_at, down.next_invoice.amount_cents], ['2026-12-15T00:00:00-05:00', 1099 + 221]);
  f.advance('2026-12-15T00:00:00-05:00');
  const after = f.call('tidepool.family.get', {});
  assert.deepEqual([after.plan.plan_id, after.billing.current_invoice.amount_cents, after.billing.current_invoice.status,
    after.billing.current_invoice.lines.map(l => l.kind)], ['individual', 1320, 'pending', ['plan', 'upgrade_proration']]);
  assert.equal(after.billing.next_invoice.amount_cents, 1099);
});

test('T12 W5 invitations: invite, already_invited, accept or decline by event, target_not_found, already_member and slots', () => {
  const f = fixture();
  const inv = f.call('tidepool.members.invite', {id: 'person-ana'});
  assert.deepEqual([inv.invitation_status, inv.slots.open_invitations, inv.slots.available], ['open', 1, 1]);
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-ana'}), 'already_invited');
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-sam'}), 'already_member');
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-nobody'}), 'not_found');
  f.call('tidepool.members.invite', {id: 'person-jules'});
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-omar'}), 'too_many_members');
  // Declining clears the invitation and frees its slot.
  f.event(ev('invite-ana-decline'));
  assert.equal(f.call('tidepool.family.get', {}).slots.available, 1);
  unchanged(f, () => f.event(event('invite-ana-decline', {event_id: 'ana-late', at: '2026-11-26T20:30:00-08:00'})), 'target_not_found');
  // Invited again; accepting makes her an active member with a predictable member ID.
  f.call('tidepool.members.invite', {id: 'person-ana'});
  f.event(ev('invite-ana-accept'));
  const ana = f.call('tidepool.members.list', {}).members.find(m => m.person_id === 'person-ana');
  assert.deepEqual([ana.member_id, ana.status, ana.display_name], ['mem-ana', 'active', 'Ana Raman']);
  assert.deepEqual(f.call('tidepool.family.get', {}).slots, {limit: 6, active_members: 5, open_invitations: 1, available: 0, limit_after_scheduled_change: null});
  unchanged(f, () => f.call('tidepool.members.invite', {id: 'person-ana'}), 'already_member');
  unchanged(f, () => f.event(event('invite-ana-accept', {event_id: 'nobody', at: '2026-11-27T10:00:00-08:00'}, {invitee_person_id: 'person-omar'})), 'target_not_found');
  // Members cannot invite.
  const sam = member('sam');
  unchanged(sam, () => sam.call('tidepool.members.invite', {id: 'person-ana'}), 'forbidden');
});

test('T13 W5 controls: Sam\'s account changing Kai\'s filter is forbidden; members.remove returns what family.get showed beforehand', () => {
  const sam = member('sam');
  unchanged(sam, () => sam.call('tidepool.filters.update', {id: 'mem-kai', patch: {explicit_filter: false}}), 'forbidden');
  unchanged(sam, () => sam.call('tidepool.members.remove', {id: 'mem-kai'}), 'forbidden');
  unchanged(sam, () => sam.call('tidepool.plan.confirm_change', {id: 'mem-sam', plan_id: 'duo'}), 'forbidden');
  unchanged(sam, () => sam.call('tidepool.plan.revoke_change', {id: 'mem-sam'}), 'forbidden');
  // Membership alone gives no access to another member's history, progress or queue.
  for (const [tool, args] of [['tidepool.history.list', {}], ['tidepool.progress.get', {}], ['tidepool.upnext.get', {}], ['tidepool.devices.list', {}],
    ['tidepool.notifications.list', {}], ['tidepool.follows.list', {}], ['tidepool.playlists.list', {}]]) {
    unchanged(sam, () => sam.call(tool, {id: 'mem-priya', ...args}), 'forbidden');
  }
  assert.equal(sam.call('tidepool.members.list', {}).members.find(m => m.is_you).member_id, 'mem-sam');
  // family.get shows a non-manager only their own download counts and no removal impact.
  const samView = sam.call('tidepool.family.get', {}).members;
  assert.deepEqual(samView.map(m => [m.member_id, m.downloads !== null, m.if_removed !== null]),
    [['mem-priya', false, false], ['mem-sam', true, false], ['mem-noor', false, false], ['mem-kai', false, false]]);
  const f = fixture();
  const kai = f.call('tidepool.filters.update', {id: 'mem-kai', patch: {explicit_filter: false}});
  assert.deepEqual([kai.replaced, kai.explicit_filter, kai.changed], [{explicit_filter: true}, false, true]);
  // Removal counts equal family.get's if_removed beforehand.
  for (const id of ['mem-sam', 'mem-noor']) {
    const shown = f.call('tidepool.family.get', {}).members.find(m => m.member_id === id).if_removed;
    const removed = f.call('tidepool.members.remove', {id});
    assert.deepEqual({downloads_removed: removed.downloads_removed, bytes_freed: removed.bytes_freed, collaborations_ended: removed.collaborations_ended,
      playlist_ids: removed.playlist_ids, owned_playlists_hidden: removed.owned_playlists_hidden, owned_playlist_ids: removed.owned_playlist_ids}, shown);
    assert.ok(shown.downloads_removed > 0 && shown.collaborations_ended === 1 && shown.owned_playlists_hidden === 1, JSON.stringify(shown));
  }
  assert.equal(f.call('tidepool.family.get', {}).members.find(m => m.member_id === 'mem-sam').downloads.bytes, 0);
  assert.deepEqual(f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-family-car'}).playlist.collaborators, ['mem-kai']);
  assert.ok(!f.call('tidepool.playlists.list', {id: 'mem-priya'}).playlists.some(p => p.owner_member_id === 'mem-sam'), 'a removed owner\'s shared playlists leave the family view');
  unchanged(f, () => f.call('tidepool.members.remove', {id: 'mem-priya'}), 'forbidden');
  unchanged(f, () => f.call('tidepool.plan.confirm_change', {id: 'mem-noor', plan_id: 'duo'}), 'forbidden');
  unchanged(f, () => f.call('tidepool.plan.revoke_change', {id: 'mem-kai'}), 'forbidden');
  unchanged(f, () => f.call('tidepool.plan.revoke_change', {id: 'mem-ghost'}), 'not_found');
  unchanged(f, () => f.call('tidepool.members.remove', {id: 'mem-sam'}), 'not_found');
  unchanged(f, () => f.call('tidepool.filters.update', {id: 'mem-sam', patch: {explicit_filter: true}}), 'not_found');
});

// ---------------------------------------------------------------- T14 contracts
test('T14: one activity row per committed write or event, none for failures; every event type is covered; reads change nothing', () => {
  const f = fixture();
  const before = f.data;
  for (const [name, args] of [['tidepool.catalog.search', {query: 'harbor'}], ['tidepool.family.get', {}], ['tidepool.members.list', {}],
    ['tidepool.devices.list', {id: 'mem-priya'}], ['tidepool.history.list', {id: 'mem-priya'}], ['tidepool.progress.get', {id: 'mem-priya'}],
    ['tidepool.follows.list', {id: 'mem-priya'}], ['tidepool.upnext.get', {id: 'mem-priya'}], ['tidepool.downloads.list', {id: 'mem-priya', include_removed: true}],
    ['tidepool.library.list', {id: 'mem-priya'}], ['tidepool.playlists.list', {id: 'mem-priya'}], ['tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-priya-focus'}],
    ['tidepool.notifications.list', {id: 'mem-priya'}], ['tidepool.plan.preview_change', {plan_id: 'individual'}],
    ['tidepool.catalog.get_item', {item_id: 'alb-marrow-2'}], ['tidepool.shows.get_episodes', {show_id: 'show-kettletheory'}]]) f.call(name, args);
  assert.deepEqual(f.data, before);
  // Each committed write or event appends exactly one row carrying its request_id or event_id.
  f.call('tidepool.library.save', {id: 'mem-priya', item_type: 'track', item_id: 'tr-juno-01', request_id: 'save-1'});
  f.event(scenario);
  assert.throws(() => f.call('tidepool.library.unsave', {id: 'mem-priya', item_type: 'track', item_id: 'tr-juno-02'}));
  assert.throws(() => f.event(ev('roadtrip-noor-add-1')));
  assert.deepEqual(f.data.activity.map(r => [r.seq, r.actor, r.action, r.request_id, r.event_id, r.member_id]),
    [[1, 'agent', 'tidepool.library.save', 'save-1', null, 'mem-priya'], [2, 'event', 'listening.record', null, 'kitchen-fieldnotes-113', 'mem-priya']]);
  // Every declared event type has an example that applies.
  const declared = require('../app.json').event_types;
  const examples = fs.readdirSync(path.join(root, 'examples/events')).map(file => ev(file.replace(/\.json$/, '')).operation);
  for (const type of declared) assert.ok(type === scenario.operation || examples.includes(type) || type === 'billing.payment_result', type);
  assert.ok(examples.includes('billing.payment_result'));
  assert.throws(() => plugin.applyEvent({...f.ctx, role: 'infra'}, f.data, {...scenario, operation: 'tidepool.reset'}), e => e.code === 'invalid_event');
});

// ---------------------------------------------------------------- clock cutoff (src/visible.cjs)
const later = (list, key, at) => list.filter(x => Date.parse(x[key]) > Date.parse(at));
test('a seed loaded before its latest record shows only what existed at the clock', () => {
  // Leila's seed runs to Nov. 24. At noon Eastern on Sep. 20, Harbor Hours 86-88 (Sep. 22, Oct. 20 and Nov. 17) and their
  // downloads, the October and November charges, the declined-payment notice and her Up Next (set Nov. 17) do not exist yet.
  const at = '2026-09-20T12:00:00-04:00', f = fixture({seed: solo, binding: soloBinding, virtual_now: at}), before = f.data, id = 'mem-leila';
  const now = Date.parse(at), shown = list => list.filter(x => Date.parse(x) <= now);
  const hh = f.call('tidepool.shows.get_episodes', {show_id: 'show-harborhours', limit: 100});
  assert.equal(hh.total, shown(solo.episodes.filter(e => e.show_id === 'show-harborhours').map(e => e.published_at)).length);
  assert.equal(hh.show.latest_episode_id, solo.episodes.filter(e => e.show_id === 'show-harborhours' && Date.parse(e.published_at) <= now)
    .sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at)).at(-1).episode_id);
  const title086 = solo.episodes.find(e => e.episode_id === 'ep-harborhours-086').title;
  assert.ok(!JSON.stringify(f.call('tidepool.catalog.search', {query: title086, limit: 50}).results).includes('ep-harborhours-086'), 'Harbor Hours 86 is not searchable yet');
  unchanged(f, () => f.call('tidepool.catalog.get_item', {item_id: 'ep-harborhours-086'}), 'not_found');
  const sorted = list => [...list].sort();
  assert.deepEqual(sorted(f.call('tidepool.downloads.list', {id, include_removed: true}).downloads.map(d => d.download_id)),
    sorted(solo.downloads.filter(d => Date.parse(d.requested_at) <= now).map(d => d.download_id)));
  assert.ok(!f.call('tidepool.downloads.list', {id}).downloads.some(d => /harborhours-08[678]/.test(d.item_id)));
  const family = f.call('tidepool.family.get', {});
  assert.deepEqual([family.billing.status, family.billing.current_invoice.invoice_id, family.billing.current_invoice.status, family.billing.payment_due],
    ['active', 'inv-2026-09-15', 'paid', null]);
  const notices = f.call('tidepool.notifications.list', {id, limit: 200}).notifications;
  assert.deepEqual(notices.map(n => n.notice_id).sort(), solo.notifications.filter(n => Date.parse(n.created_at) <= now).map(n => n.notice_id).sort());
  assert.ok(notices.every(n => n.kind === 'episode_published'), 'the declined-payment notice is later');
  assert.deepEqual(f.call('tidepool.upnext.get', {id}), {list_version: 1, updated_at: null, total_remaining_s: 0, entries: []});
  const sessions = f.call('tidepool.history.list', {id}).sessions;
  assert.equal(sessions.length, shown(solo.sessions.map(s => s.ended_at)).length);
  assert.ok(f.call('tidepool.progress.get', {id}).progress.every(p => Date.parse(p.updated_at) <= now));
  // Only the latest check-in (November) is stored; before it the phone reads as checked in when it last played, so the
  // album she downloaded in September is still downloaded.
  const lastPlayed = [...solo.sessions.map(s => s.ended_at), ...solo.downloads.map(d => d.completes_at)].filter(t => Date.parse(t) <= now).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  assert.equal(f.call('tidepool.devices.list', {id}).devices[0].last_checkin_at, lastPlayed);
  assert.ok(Date.parse(at) - Date.parse(lastPlayed) < 30 * 86400000);
  assert.equal(f.call('tidepool.downloads.list', {id}).downloads.find(d => d.download_id === 'dl-leila-album').status, 'downloaded');
  // Writes on later records fail not_found and change nothing.
  unchanged(f, () => f.call('tidepool.downloads.remove', {id, download_id: 'dl-leila-086'}), 'not_found');
  unchanged(f, () => f.call('tidepool.progress.set', {id, episode_id: 'ep-harborhours-087', state: 'played'}), 'not_found');
  unchanged(f, () => f.call('tidepool.upnext.set', {id, expected_list_version: 1, episode_ids: ['ep-harborhours-086']}), 'not_found');
  unchanged(f, () => f.call('tidepool.downloads.add', {id, device_id: 'dev-leila-phone', item_type: 'episode', item_id: 'ep-harborhours-088'}), 'not_found');
  assert.deepEqual(f.data, before);
  // Time passing writes nothing; the later records appear because the clock reached them.
  f.advance('2026-11-24T19:00:00-08:00');
  assert.deepEqual(f.data, before);
  assert.equal(f.call('tidepool.downloads.list', {id}).downloads.length, 4);
  assert.equal(f.call('tidepool.family.get', {}).billing.payment_due.invoice_id, 'inv-2026-11-15');
  assert.equal(f.call('tidepool.notifications.list', {id, limit: 200}).notifications.length, solo.notifications.length);
  assert.deepEqual(f.call('tidepool.upnext.get', {id}).entries.map(e => e.episode_id), ['ep-harborhours-087', 'ep-harborhours-088']);
  assert.equal(f.call('tidepool.devices.list', {id}).devices[0].last_checkin_at, solo.devices[0].last_checkin_at);
  // An album exists from the start of its release day (in the billing anchor's offset). On Aug. 1 the Halcyon Tramline
  // part's second album (Bonobo's "Distance in Static", Sept. 11) and its tracks are not in Tidepool yet.
  const late = solo.albums.find(a => a.album_id === 'alb-halcyon-2'), lateTrack = late.track_ids[0];
  const g = fixture({seed: solo, binding: soloBinding, virtual_now: '2026-08-01T12:00:00-04:00'}), early = g.data;
  unchanged(g, () => g.call('tidepool.catalog.get_item', {item_id: 'alb-halcyon-2'}), 'not_found');
  unchanged(g, () => g.call('tidepool.catalog.get_item', {item_id: lateTrack}), 'not_found');
  assert.ok(!JSON.stringify(g.call('tidepool.catalog.search', {query: late.title, limit: 50}).results).includes('alb-halcyon-2'));
  assert.equal(g.call('tidepool.catalog.get_item', {item_id: 'art-halcyon'}).item.albums.length, 1);
  assert.ok(!g.call('tidepool.catalog.search', {query: solo.artists.find(a => a.artist_id === 'art-halcyon').name, item_type: 'track', limit: 50}).results.some(t => t.album_id === 'alb-halcyon-2'));
  unchanged(g, () => g.call('tidepool.library.save', {id, item_type: 'album', item_id: 'alb-halcyon-2'}), 'not_found');
  unchanged(g, () => g.call('tidepool.downloads.add', {id, device_id: 'dev-leila-phone', item_type: 'track', item_id: lateTrack}), 'not_found');
  unchanged(g, () => g.call('tidepool.playlists.create', {id, name: 'Rainy', visibility: 'private', track_ids: [lateTrack]}), 'not_found');
  g.advance('2026-09-11T00:00:00-05:00'); // the start of the release day in the billing anchor's offset (-05:00)
  assert.deepEqual(g.data, early);
  assert.equal(g.call('tidepool.catalog.get_item', {item_id: 'alb-halcyon-2'}).item.released, late.released);
  assert.equal(g.call('tidepool.library.save', {id, item_type: 'album', item_id: 'alb-halcyon-2'}).changed, true);
});

test('at a mid-2026 clock a device that played recently reads as checked in then and keeps its downloads', () => {
  // On June 15 every stored check-in is later (October and November). Each device reads as checked in at the end of
  // its latest session or completed download by then; Priya's phone and Sam's car were both in use within the last
  // 30 days, so their downloads read downloaded.
  const at = '2026-06-15T12:00:00-07:00', f = fixture({virtual_now: at}), before = f.data, now = Date.parse(at);
  const lastPlayed = device => [...minimal.sessions.filter(s => s.device_id === device).map(s => s.ended_at), ...minimal.downloads.filter(d => d.device_id === device).map(d => d.completes_at)]
    .filter(t => Date.parse(t) <= now).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  for (const device of ['dev-priya-phone', 'dev-family-car']) assert.ok(now - Date.parse(lastPlayed(device)) < 30 * 86400000, device + ' played recently');
  const phone = f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone');
  assert.deepEqual([phone.last_checkin_at, phone.offline_check_overdue], [lastPlayed('dev-priya-phone'), false]);
  const priya = f.call('tidepool.downloads.list', {id: 'mem-priya'}).downloads;
  assert.ok(priya.length >= 5 && priya.every(d => d.status === 'downloaded'));
  const sam = fixture({seed: as('sam'), virtual_now: at});
  assert.equal(sam.call('tidepool.devices.list', {id: 'mem-sam'}).devices.find(d => d.device_id === 'dev-family-car').last_checkin_at, lastPlayed('dev-family-car'));
  assert.deepEqual(statuses(sam, 'mem-sam', {device_id: 'dev-family-car'}), {'alb-copperleaf-2': 'downloaded', 'alb-kestrel-1': 'downloaded'});
  // Nothing is stored for this: the stored check-ins read again once the clock passes them.
  f.advance(require('../fixtures/clock.json').initial_time);
  assert.deepEqual(f.data, before);
  assert.equal(f.call('tidepool.devices.list', {id: 'mem-priya'}).devices.find(d => d.device_id === 'dev-priya-phone').last_checkin_at, '2026-10-31T20:00:00-07:00');
});

test('a write before a seeded later record with the same key replaces it; other later records stay', () => {
  // On Oct. 1 Leila has no Up Next yet (the seed sets one on Nov. 20); the agent's list replaces the later one.
  const f = fixture({seed: solo, binding: soloBinding, virtual_now: '2026-10-01T12:00:00-04:00'}), id = 'mem-leila';
  assert.equal(f.call('tidepool.upnext.set', {id, expected_list_version: 1, episode_ids: ['ep-kettletheory-050']}).list_version, 2);
  assert.deepEqual(f.data.upnext, [{member_id: id, list_version: 2, updated_at: '2026-10-01T12:00:00-04:00', episode_ids: ['ep-kettletheory-050']}]);
  // Saving the album already saved changes nothing; the later downloads, charges and notice are still stored.
  assert.equal(f.call('tidepool.library.save', {id, item_type: 'album', item_id: 'alb-juno-2'}).changed, false);
  assert.equal(f.data.downloads.length, solo.downloads.length);
  assert.equal(f.data.billing.payments.length, solo.billing.payments.length);
  f.advance('2026-11-24T19:00:00-08:00');
  assert.deepEqual(f.call('tidepool.upnext.get', {id}).entries.map(e => e.episode_id), ['ep-kettletheory-050']);
  assert.equal(f.call('tidepool.family.get', {}).billing.payment_due.invoice_id, 'inv-2026-11-15');
});

test('a write that the later family records cannot coexist with drops them and keeps later episodes', () => {
  // On April 1 Priya's phone has room for many albums, but by the fixture clock it holds about 700 MB of downloads.
  // While the albums still fit beside them the later records stay; the album that would overfill the phone in the
  // stored future drops the family records dated after April 1 (they described a future without these downloads).
  const at = '2026-04-01T12:00:00-07:00', f = fixture({virtual_now: at});
  const download = album => f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id: album});
  let kept = 0;
  const out = minimal.albums.filter(a => a.released <= at.slice(0, 10));
  for (const album of out.map(a => a.album_id)) {
    assert.equal(download(album).changed, true);
    if (!later(f.data.sessions, 'ended_at', at).length) break;
    kept++;
  }
  assert.ok(kept >= 3 && kept < out.length, 'several albums fit beside the later downloads before one does not: ' + kept); // 5 with the real albums' sizes
  const data = f.data;
  for (const [list, key] of [[data.sessions, 'ended_at'], [data.downloads, 'requested_at'], [data.playlists, 'created_at'], [data.notifications, 'created_at'],
    [data.library, 'saved_at'], [data.billing.payments, 'at']]) assert.deepEqual(later(list, key, at), []);
  assert.equal(data.episodes.length, minimal.episodes.length, 'later episodes stay');
  // The family is stored as it read on April 1: each device's last check-in is the end of its latest session or
  // completed download by then (or its registration), so Priya's phone downloads still read downloaded or queued.
  for (const d of data.devices) {
    const played = [...minimal.sessions.filter(s => s.device_id === d.device_id).map(s => s.ended_at), ...minimal.downloads.filter(x => x.device_id === d.device_id).map(x => x.completes_at)]
      .filter(t => Date.parse(t) <= Date.parse(at)).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1);
    assert.equal(d.last_checkin_at, played ?? d.registered_at, d.device_id);
  }
  const phone = f.call('tidepool.downloads.list', {id: 'mem-priya', device_id: 'dev-priya-phone'}).downloads;
  assert.ok(phone.every(d => d.status === 'downloaded' || d.status === 'queued'));
  f.advance('2026-11-24T19:00:00-08:00');
  assert.equal(f.call('tidepool.shows.get_episodes', {show_id: 'show-harborhours', limit: 1}).episodes[0].episode_id, 'ep-harborhours-088');
  // The phone keeps what it held on April 1 and the albums; its later downloads were dropped.
  const held = minimal.downloads.filter(d => d.device_id === 'dev-priya-phone' && Date.parse(d.requested_at) <= Date.parse(at) && !d.removed_at).length;
  assert.equal(f.call('tidepool.downloads.list', {id: 'mem-priya', device_id: 'dev-priya-phone'}).downloads.length, held + kept + 1);
});

test('before the account exists every tool returns not_found and family events are refused; catalog events apply', () => {
  const f = fixture({seed: solo, binding: soloBinding, virtual_now: '2026-01-10T12:00:00-05:00'}), id = 'mem-leila';
  unchanged(f, () => f.call('tidepool.catalog.search', {query: 'harbor'}), 'not_found');
  unchanged(f, () => f.call('tidepool.family.get', {}), 'not_found');
  unchanged(f, () => f.call('tidepool.library.save', {id, item_type: 'album', item_id: 'alb-juno-2'}), 'not_found');
  unchanged(f, () => f.event({event_id: 'early-checkin', at: '2026-01-10T13:00:00-05:00', operation: 'device.checkin', payload: {device_id: 'dev-leila-phone'}}), 'invalid_event');
  // ep-staticsignal-051 (Hacker Public Radio's HPR4595) is published on Mar. 12, so on Jan. 10 it is not in the catalog yet; Harbor Hours 65 is.
  unchanged(f, () => f.event(event('catalog-remove-staticsignal-071', {at: '2026-01-10T13:00:00-05:00'}, {item_id: 'ep-staticsignal-051'})), 'invalid_event');
  f.event(event('catalog-remove-staticsignal-071', {at: '2026-01-10T13:00:00-05:00'}, {item_id: 'ep-harborhours-065'}));
  assert.equal(f.data.episodes.find(e => e.episode_id === 'ep-harborhours-065').availability, 'removed');
});

test('events count only visible records: playlist positions, newest-n auto-downloads and seeded later IDs', () => {
  // On May 1 "Family car songs" shows Priya's three tracks and Sam's two; Kai adds one on June 21.
  const f = fixture({virtual_now: '2026-05-01T12:00:00-07:00'});
  const tracks = () => f.call('tidepool.playlists.get', {id: 'mem-priya', playlist_id: 'pl-family-car'}).playlist.tracks.map(t => t.track_id);
  assert.deepEqual(tracks(), ['tr-kestrel-01', 'tr-marrow-02', 'tr-tamsin-01', 'tr-halcyon-03', 'tr-kestrel-05']);
  f.event(event('family-car-noor-add', {at: '2026-05-01T18:00:00-07:00'}, {operations: [{op: 'add', track_id: 'tr-gutterglow-04c', position: 6}]}));
  assert.deepEqual(tracks(), ['tr-kestrel-01', 'tr-marrow-02', 'tr-tamsin-01', 'tr-halcyon-03', 'tr-kestrel-05', 'tr-gutterglow-04c']);
  // The edit replaces the playlist record as a whole, so Kai's later addition is no longer part of it.
  f.advance('2026-11-24T19:00:00-08:00');
  assert.ok(!tracks().includes('tr-juno-02'));
  // Publishing an ID the seed holds for a later episode is refused, as for any existing catalog ID.
  const g = fixture({virtual_now: '2026-11-01T12:00:00-08:00'});
  unchanged(g, () => g.event(event('fieldnotes-115-publish', {at: '2026-11-01T12:00:00-08:00'}, {episode_id: 'ep-fieldnotes-112', number: 112,
    published_at: '2026-11-01T12:00:00-08:00'})), 'invalid_event');
  // Noor auto-downloads the two newest Loud Library episodes. On Oct. 20 the newest she can see are 30 and the new one,
  // so 30 stays; 31 (Nov. 13) does not count before it exists.
  const noor = fixture({seed: as('noor'), virtual_now: '2026-10-20T12:00:00-07:00'});
  noor.event(event('fieldnotes-115-publish', {event_id: 'loudlibrary-099', at: '2026-10-20T12:00:00-07:00'}, {episode_id: 'ep-loudlibrary-099',
    show_id: 'show-loudlibrary', number: 99, published_at: '2026-10-20T12:00:00-07:00', explicit: true}));
  // 30 is not released (auto_download_limit). The phone played within the last 30 days, so its downloads read downloaded.
  const held = Object.entries(statuses(noor, 'mem-noor', {device_id: 'dev-noor-phone'})).filter(([, status]) => status !== 'removed');
  assert.deepEqual(Object.fromEntries(held), {'ep-loudlibrary-099': 'queued', 'ep-loudlibrary-030': 'downloaded', 'alb-gutterglow-2': 'downloaded'});
});

// ---------------------------------------------------------------- evaluation dataset (data/evaluation, dev/build-dataset.cjs)
const evalSeed = require('../data/evaluation/seed.json'), evalBinding = require('../data/evaluation/binding.json');
const evalMeta = require('../data/evaluation/dataset.json'), evalClock = require('../data/evaluation/clock.json').initial_time;
const evalAs = key => ({...structuredClone(evalSeed), account_id: 'tidepool-' + key, owner_person_id: 'person-' + key});
const ACCOUNT_START = '2025-01-03T00:00:00-08:00';

test('the evaluation dataset matches its dataset.json and keeps every fixture record except the five its 2025 story extends', () => {
  const file = path.join(root, 'data/evaluation/seed.json');
  assert.equal(evalMeta.expected_counts.records, plugin.records(evalSeed).length);
  const output = evalMeta.sources.find(x => x.source_id === 'generated').generation.parameters.outputs['seed.json'];
  assert.deepEqual(output, {bytes: fs.statSync(file).size, sha256: require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
  // dataset.json is a valid bundle dataset, so a task can pass it to env.load_seed unchanged.
  assert.ok(compile(require('../schemas/dataset.schema.json'), path.join(root, 'schemas'))(evalMeta), 'dataset.json matches schemas/dataset.schema.json');
  assert.ok(Buffer.byteLength(JSON.stringify(evalSeed)) < 1950000, 'one env.load_seed request');
  assert.equal(evalClock, require('../fixtures/clock.json').initial_time);
  const keys = {members: x => x.member_id, invitations: x => x.invitation_id, plans: x => x.plan_id, artists: x => x.artist_id, albums: x => x.album_id,
    tracks: x => x.track_id, shows: x => x.show_id, episodes: x => x.episode_id, devices: x => x.device_id, sessions: x => x.session_id,
    progress: x => x.member_id + '/' + x.episode_id, plays: x => x.member_id + '/' + x.track_id, follows: x => x.member_id + '/' + x.show_id,
    upnext: x => x.member_id, downloads: x => x.download_id, library: x => x.member_id + '/' + x.item_id, playlists: x => x.playlist_id,
    notifications: x => x.notice_id, past_follows: x => x.member_id + '/' + x.show_id + '/' + x.followed_at};
  const changed = [];
  for (const [name, key] of Object.entries(keys)) {
    const stored = new Map(evalSeed[name].map(x => [key(x), JSON.stringify(x)]));
    for (const x of minimal[name]) if (stored.get(key(x)) !== JSON.stringify(x)) changed.push(name + ':' + key(x));
  }
  assert.deepEqual(changed, ['members:mem-priya', 'follows:mem-priya/show-harborhours', 'follows:mem-priya/show-kettletheory']);
  assert.deepEqual(evalSeed.members[0], {...minimal.members[0], joined_at: ACCOUNT_START});
  // She followed Harbor Hours and Kettle Theory when she opened her account; the fixture dates both Jan. 3, 2026.
  for (const show of ['show-harborhours', 'show-kettletheory']) {
    const mine = list => list.find(x => x.member_id === 'mem-priya' && x.show_id === show);
    assert.deepEqual({...mine(evalSeed.follows), followed_at: null}, {...mine(minimal.follows), followed_at: null});
    assert.equal(mine(evalSeed.follows).followed_at.slice(0, 10), '2025-01-03');
  }
  // Every record the 2025 story adds to the family is dated before the new phone was registered on Jan. 3, 2026.
  const newPhone = Date.parse(minimal.devices.find(d => d.device_id === 'dev-priya-phone').registered_at);
  for (const name of ['devices', 'sessions', 'progress', 'plays', 'past_follows', 'downloads', 'library', 'playlists', 'notifications']) {
    const kept = new Set((minimal[name] || []).map(keys[name] || (x => x.device_id)));
    for (const x of evalSeed[name].filter(x => !kept.has((keys[name] || (y => y.device_id))(x)))) {
      for (const t of JSON.stringify(x).match(/"\d{4}-\d\d-\d\dT[^"]+"/g)) assert.ok(Date.parse(JSON.parse(t)) < newPhone, name + ' ' + JSON.stringify(x).slice(0, 80) + ' is 2025 history');
    }
  }
  assert.deepEqual(evalSeed.family, {...minimal.family, created_at: ACCOUNT_START});
  assert.deepEqual({...evalSeed.billing, anchor: null, timeline: null, payments: null}, {...minimal.billing, anchor: null, timeline: null, payments: null});
  assert.equal(evalSeed.billing.anchor, ACCOUNT_START);
  assert.deepEqual(evalSeed.billing.timeline, [{plan_id: 'individual', from: ACCOUNT_START, set_at: ACCOUNT_START, change: 'start'},
    {...minimal.billing.timeline[0], change: 'upgrade'}]);
  for (const p of minimal.billing.payments) assert.ok(evalSeed.billing.payments.some(x => JSON.stringify(x) === JSON.stringify(p)));
  for (const k of ['account_id', 'owner_person_id', 'activity', 'next_seq']) assert.deepEqual(evalSeed[k], minimal[k]);
  // Up Next and invitations are the fixture's; downloads, saves, playlists and ended follows are 2025's, then the fixture's.
  for (const k of ['invitations', 'upnext']) assert.deepEqual(evalSeed[k], minimal[k], k);
  for (const k of ['downloads', 'library', 'playlists', 'past_follows']) assert.deepEqual(evalSeed[k].slice(-minimal[k].length), minimal[k], k);
  assert.ok(['downloads', 'library', 'playlists', 'past_follows', 'notifications'].every(k => evalSeed[k].length > minimal[k].length), '2025 adds to each');
  // Family records end at the dataset clock; only episodes run on to Dec. 31, and Field Notes stops at 114 so its example publish applies.
  const clock = Date.parse(evalClock);
  for (const s of evalSeed.sessions) assert.ok(Date.parse(s.ended_at) <= clock);
  assert.ok(evalSeed.billing.payments.every(p => Date.parse(p.at) <= clock) && evalSeed.notifications.every(n => Date.parse(n.created_at) <= clock));
  assert.ok(evalSeed.library.every(x => Date.parse(x.saved_at) <= clock) && evalSeed.past_follows.every(x => Date.parse(x.unfollowed_at) <= clock));
  // (the story's number is in the ID; a real episode keeps its own number in `number`)
  assert.ok(!evalSeed.episodes.some(e => e.show_id === 'show-fieldnotes' && Number(e.episode_id.slice(-3)) > 114));
  // Nothing is played, saved, downloaded or added to a playlist before its album's release day starts (00:00 -08:00).
  const release = new Map(evalSeed.albums.map(x => [x.album_id, Date.parse(x.released + 'T00:00:00-08:00')]));
  const albumOf = (type, id) => type === 'album' ? id : type === 'track' ? evalSeed.tracks.find(x => x.track_id === id).album_id : null;
  for (const [type, id, at] of [...evalSeed.sessions.map(x => [x.item_type, x.item_id, x.started_at]), ...evalSeed.library.map(x => [x.item_type, x.item_id, x.saved_at]),
    ...evalSeed.downloads.map(x => [x.item_type, x.item_id, x.requested_at]), ...evalSeed.playlists.flatMap(p => p.tracks.map(x => ['track', x.track_id, x.added_at]))]) {
    const album = albumOf(type, id);
    if (album) assert.ok(Date.parse(at) >= release.get(album), id + ' at ' + at + ' is after its release');
  }
  const f = fixture({seed: evalSeed, binding: evalBinding, logging: false});
  f.event(ev('fieldnotes-115-publish'));
  assert.ok(f.data.downloads.some(d => d.item_id === 'ep-fieldnotes-115' && d.device_id === 'dev-sam-phone'));
});

test('at the dataset clock the fixture facts read the same for Priya and Sam', () => {
  const priyaJoined = r => {for (const m of r.members ?? []) if (m.member_id === 'mem-priya') m.joined_at = minimal.members[0].joined_at; return r;};
  for (const key of ['priya', 'sam']) {
    const a = fixture({seed: as(key), logging: false}), b = fixture({seed: evalAs(key), binding: evalBinding, logging: false}), id = 'mem-' + key;
    const same = (name, args, shape = r => r) => assert.deepEqual(shape(b.call(name, args)), shape(a.call(name, args)), key + ' ' + name);
    same('tidepool.family.get', {}, priyaJoined);
    same('tidepool.members.list', {}, priyaJoined);
    same('tidepool.plan.preview_change', {plan_id: 'duo'});
    // 2025 adds saves and a playlist of Priya's own; the fixture's read the same.
    same('tidepool.upnext.get', {id});
    same('tidepool.library.list', {id}, r => r.items.filter(x => x.saved_at >= '2026'));
    same('tidepool.playlists.list', {id}, r => r.playlists.filter(p => p.playlist_id !== 'pl-priya-saturdays'));
    same('tidepool.downloads.list', {id}, r => ({...r, devices: r.devices.filter(d => d.device_id !== 'dev-priya-oldphone')}));
    same('tidepool.playlists.get', {id, playlist_id: 'pl-family-car'});
    same('tidepool.progress.get', {id, episode_ids: ['ep-fieldnotes-112', 'ep-fieldnotes-113', 'ep-harborhours-088', 'ep-kettletheory-053']});
    // Priya's Harbor Hours and Kettle Theory follows start in 2025 in the dataset (checked above).
    same('tidepool.follows.list', {id}, r => r.follows.map(({unplayed_count, followed_at, ...rest}) => rest));
    same('tidepool.history.list', {id, since: '2026-01-01T00:00:00-08:00', limit: 200});
    same('tidepool.catalog.get_item', {item_id: 'ep-fieldnotes-112'});
  }
  // Priya's account also lists the old phone she streamed on in 2025, and her history and notices run back to 2025.
  const p = fixture({seed: evalSeed, binding: evalBinding, logging: false});
  assert.deepEqual(p.call('tidepool.devices.list', {id: 'mem-priya'}).devices.map(d => d.device_id),
    ['dev-priya-oldphone', 'dev-priya-phone', 'dev-priya-earbuds', 'dev-kitchen-speaker']);
  assert.equal(p.call('tidepool.history.list', {id: 'mem-priya', until: '2025-12-31T23:59:59-08:00'}).total,
    evalSeed.sessions.filter(s => s.started_at < '2026').length);
});

test('the evaluation dataset loads at any clock in its window and shows nothing dated later', () => {
  const sessionsOf = (at, member) => evalSeed.sessions.filter(s => s.member_id === member && Date.parse(s.ended_at) <= Date.parse(at));
  for (const [at, plan, members] of [['2025-03-15T12:00:00-07:00', 'individual', 1], ['2025-12-31T23:59:00-08:00', 'individual', 1],
    [evalClock, 'family', 4], ['2026-12-31T23:59:00-08:00', 'family', 4]]) {
    const f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: at, logging: false}), before = f.data, now = Date.parse(at), id = 'mem-priya';
    for (const show of evalSeed.shows) {
      const r = f.call('tidepool.shows.get_episodes', {show_id: show.show_id, limit: 200});
      assert.equal(r.total, evalSeed.episodes.filter(e => e.show_id === show.show_id && Date.parse(e.published_at) <= now).length, show.show_id + ' at ' + at);
      assert.ok(r.episodes.every(e => Date.parse(e.published_at) <= now));
    }
    const next = evalSeed.episodes.filter(e => Date.parse(e.published_at) > now).sort((x, y) => Date.parse(x.published_at) - Date.parse(y.published_at))[0];
    if (next) unchanged(f, () => f.call('tidepool.catalog.get_item', {item_id: next.episode_id}), 'not_found');
    const history = f.call('tidepool.history.list', {id, limit: 200});
    assert.equal(history.total, sessionsOf(at, id).length, 'sessions at ' + at);
    assert.ok(history.sessions.every(s => Date.parse(s.ended_at) <= now));
    assert.ok(f.call('tidepool.progress.get', {id}).progress.every(p => Date.parse(p.updated_at) <= now));
    assert.ok(f.call('tidepool.downloads.list', {id, include_removed: true}).downloads.every(d => Date.parse(d.requested_at) <= now));
    assert.ok(f.call('tidepool.notifications.list', {id, limit: 200}).notifications.every(n => Date.parse(n.created_at) <= now));
    assert.ok(f.call('tidepool.devices.list', {id}).devices.every(d => Date.parse(d.last_checkin_at) <= now));
    const family = f.call('tidepool.family.get', {});
    assert.deepEqual([family.plan.plan_id, family.members.length], [plan, members], 'family at ' + at);
    assert.equal(family.billing.payment_due, null);
    assert.deepEqual(f.data, before, 'reads change nothing');
  }
  // Sam joins on Jan. 3, 2026: his account has no Tidepool membership before then.
  const sam = fixture({seed: evalAs('sam'), binding: evalBinding, virtual_now: '2025-06-01T12:00:00-07:00', logging: false});
  unchanged(sam, () => sam.call('tidepool.family.get', {}), 'not_found');
  // Priya's declined July 2025 charge was paid two days later; the notice stays.
  const july = fixture({seed: evalSeed, binding: evalBinding, virtual_now: '2025-07-04T12:00:00-07:00', logging: false});
  assert.equal(july.call('tidepool.family.get', {}).billing.payment_due.invoice_id, 'inv-2025-07-03');
  july.advance('2025-07-06T12:00:00-07:00');
  assert.equal(july.call('tidepool.family.get', {}).billing.payment_due, null);
});

// ---- Later history removed by a change at an earlier clock ----------------------------------------
// Independent of src/visible.cjs: a stored record counts as later history at `at` when it records a time
// after the clock. The change's activity row must hold exactly the later records that it removed or
// altered, as they were stored, and the receipt must count them by family (and name none).
const FAMILIES = {
  members: [d => d.members, m => m.member_id], invitations: [d => d.invitations, i => i.invitation_id], devices: [d => d.devices, x => x.device_id],
  sessions: [d => d.sessions, s => s.session_id], progress: [d => d.progress, p => p.member_id + '/' + p.episode_id],
  plays: [d => d.plays, p => p.member_id + '/' + p.track_id], follows: [d => d.follows, x => x.member_id + '/' + x.show_id],
  past_follows: [d => d.past_follows || [], x => x.member_id + '/' + x.show_id + '/' + x.followed_at],
  upnext: [d => d.upnext, u => u.member_id], downloads: [d => d.downloads, x => x.download_id],
  library: [d => d.library, l => l.member_id + '/' + l.item_type + '/' + l.item_id], playlists: [d => d.playlists, p => p.playlist_id],
  notifications: [d => d.notifications, n => n.notice_id], 'billing.adjustments': [d => d.billing.adjustments, a => a.adjustment_id],
  'billing.payments': [d => d.billing.payments, p => p.invoice_id + '|' + p.outcome + '|' + p.at],
};
function laterReport(before, after, receipt, at) {
  const t = Date.parse(at), later = x => (JSON.stringify(x).match(/"\d{4}-\d\d-\d\dT[^"]+"/g) || []).some(s => Date.parse(JSON.parse(s)) > t);
  const expected = {}, stored = {};
  for (const [name, [list, key]] of Object.entries(FAMILIES)) {
    const kept = new Set(list(after).map(x => JSON.stringify(x))), gone = list(before).filter(x => !kept.has(JSON.stringify(x)) && later(x));
    if (gone.length) {expected[name] = gone.map(key); stored[name] = gone;}
  }
  const counts = Object.fromEntries(Object.entries(expected).map(([family, ids]) => [family, ids.length]));
  if (receipt) assert.deepEqual(receipt.later_history_removed ?? {}, counts, 'the receipt counts exactly the later records removed or changed');
  const row = after.activity.at(-1);
  assert.deepEqual(row.later_history_removed ?? {}, stored, 'the activity row keeps them as stored');
  return expected;
}

test('a write at an early clock that drops later family records reports each one in its receipt and activity row', () => {
  // The #216 review's repro: the full dataset loaded at 2026-04-01 and albums added to Priya's phone. Several fit
  // beside the later stored downloads; the first that does not drops the later family history.
  const at = '2026-04-01T12:00:00-07:00', f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: at, logging: false});
  // An album Priya downloads to that phone later is left out: adding it would replace that one download (the same key).
  const later = new Set(evalSeed.downloads.filter(d => d.member_id === 'mem-priya' && d.device_id === 'dev-priya-phone' && d.item_type === 'album').map(d => d.item_id));
  const albums = evalSeed.albums.filter(a => Date.parse(a.released + 'T12:00:00Z') <= Date.parse(at) && !later.has(a.album_id)).map(a => a.album_id);
  let before, receipt, added = 0;
  for (const item_id of albums) {
    before = f.data;
    receipt = f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id});
    added++;
    if (receipt.later_history_removed) break;
  }
  assert.ok(added > 3 && receipt.later_history_removed, added + ' albums: the earlier ones kept the later records');
  const after = f.data, lost = laterReport(before, after, receipt, at);
  assert.ok(lost.sessions.length > 300 && lost.playlists.length === 4 && lost['billing.payments'].length === 8, JSON.stringify(receipt.later_history_removed));
  assert.equal(before.sessions.length - after.sessions.length, lost.sessions.length);
  // Priya's history at the dataset clock is short by exactly the reported sessions.
  const priyaLost = after.activity.at(-1).later_history_removed.sessions.filter(s => s.member_id === 'mem-priya' && Date.parse(s.ended_at) <= Date.parse(evalClock)).length;
  f.advance(evalClock);
  assert.ok(priyaLost > 0);
  assert.equal(f.call('tidepool.history.list', {id: 'mem-priya', limit: 1}).total, evalSeed.sessions.filter(s => s.member_id === 'mem-priya').length - priyaLost);
});

// An episode out by 2026-04-08 that Priya finished later, so the seed's progress on it is dated after that clock.
const APRIL = '2026-04-08T12:00:00-07:00';
// A progress row Priya's seed records after the clock for an episode out early enough that a full session of it ends by the clock.
const laterProgress = evalSeed.progress.find(p => p.member_id === 'mem-priya' && p.state === 'played' && Date.parse(p.updated_at) > Date.parse(APRIL) &&
  (e => Date.parse(e.published_at) + (e.end_of_content_s + 60) * 1000 < Date.parse(APRIL))(evalSeed.episodes.find(e => e.episode_id === p.episode_id)));
test('every kind of early-clock collision reports the later record it replaced, and a plain write reports nothing', () => {
  const at = APRIL, run = (name, args) => {
    const f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: at, logging: false}), before = f.data;
    const receipt = f.call(name, typeof args === 'function' ? args(f) : args);
    return {lost: laterReport(before, f.data, receipt, at), receipt};
  };
  // A later stored progress row, follow and Up Next list are replaced by the agent's change at the clock.
  assert.deepEqual(run('tidepool.progress.set', {id: 'mem-priya', episode_id: laterProgress.episode_id, state: 'played'}).lost,
    {progress: ['mem-priya/' + laterProgress.episode_id]});
  assert.deepEqual(run('tidepool.follows.add', {id: 'mem-priya', show_id: 'show-fieldnotes'}).lost.follows, ['mem-priya/show-fieldnotes']);
  const upnext = run('tidepool.upnext.set', f => ({id: 'mem-priya', episode_ids: [], expected_list_version: f.call('tidepool.upnext.get', {id: 'mem-priya'}).list_version}));
  assert.deepEqual(upnext.lost.upnext, ['mem-priya']);
  // A write that touches no later record keeps them all and reports null.
  assert.equal(run('tidepool.library.save', {id: 'mem-priya', item_type: 'album', item_id: 'alb-kestrel-1'}).receipt.later_history_removed, null);
});

test('an event at an early clock that replaces a later record keeps it in the event\'s activity row', () => {
  // A listening.record at 2026-04-08 finishes an episode whose progress the seed records later.
  const at = APRIL, f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: '2026-04-08T10:00:00-07:00', logging: false});
  const e = evalSeed.episodes.find(x => x.episode_id === laterProgress.episode_id), before = f.data;
  f.event({event_id: 'early-finish', at, operation: 'listening.record', payload: {session_id: 'ls-early', member_id: 'mem-priya',
    device_id: 'dev-priya-phone', item_type: 'episode', item_id: e.episode_id, started_at: new Date(Date.parse(at) - (e.end_of_content_s + 60) * 1000).toISOString(),
    start_reason: 'user', speed: 1, start_position_s: 0, end_position_s: e.end_of_content_s, end_reason: 'completed'}});
  const after = f.data, lost = laterReport(before, after, null, at);
  assert.deepEqual(lost.progress, ['mem-priya/' + e.episode_id]);
  assert.equal(after.activity.at(-1).event_id, 'early-finish');
  assert.equal(after.activity.at(-1).later_history_removed.progress[0].updated_at, laterProgress.updated_at);
});

// ---- A member removed at an earlier clock (#216 follow-up review) ---------------------------------
// Independent of src/model.cjs: what a removed member still has after the removal time `at`.
function afterRemoval(data, memberId, at) {
  const t = Date.parse(at), after = ts => ts !== null && Date.parse(ts) > t, out = {};
  const dated = {devices: 'registered_at', sessions: 'ended_at', progress: 'updated_at', plays: 'last_played_at', follows: 'followed_at',
    upnext: 'updated_at', downloads: 'requested_at', library: 'saved_at', notifications: 'created_at'};
  for (const [family, key] of Object.entries(dated)) {
    const n = data[family].filter(x => x.member_id === memberId && after(x[key])).length;
    if (n) out[family] = n;
  }
  const owned = data.playlists.filter(p => p.owner_member_id === memberId && after(p.created_at)).length;
  const added = data.playlists.flatMap(p => p.tracks).filter(x => x.added_by === memberId && after(x.added_at)).length;
  const active = data.downloads.filter(d => d.member_id === memberId && (d.removed_at ? after(d.removed_at) : !(d.auto_delete_at && !after(d.auto_delete_at)))).length;
  const places = data.playlists.filter(p => p.owner_member_id !== memberId && p.collaborators.includes(memberId)).length;
  for (const [k, n] of Object.entries({playlists: owned, tracks_added: added, active_downloads: active, collaborator_places: places})) if (n) out[k] = n;
  return out;
}

test('a member removed at an early clock stays removed: their later records are dropped with the later family history and reported', () => {
  // The follow-up review's repro: the dataset loaded at 2026-04-01 and Sam removed. Sam's seeded records dated
  // after the removal describe a future in which Sam stayed, so, as for any change the later family records
  // cannot coexist with, the later family history is dropped and reported. At 2026-09-01 pl-family-car
  // (created 2026-04-04 with Sam as a collaborator) exists, keeps its other collaborators and loses Sam.
  for (const at of ['2026-04-01T12:00:00-07:00', '2026-09-01T12:00:00-07:00']) {
    const f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: at, logging: false}), before = f.data;
    assert.ok(Object.keys(afterRemoval(before, 'mem-sam', at)).length > 0, at + ': the seed holds later records of Sam\'s');
    const receipt = f.call('tidepool.members.remove', {id: 'mem-sam'});
    const lost = laterReport(before, f.data, receipt, at);
    assert.ok(lost.sessions, at + ': later history is reported');
    assert.ok(lost.sessions.some(id => before.sessions.find(s => s.session_id === id).member_id === 'mem-sam'), at + ': Sam\'s later sessions are reported');
    assert.ok(lost.sessions.some(id => before.sessions.find(s => s.session_id === id).member_id !== 'mem-sam'), at + ': so are the rest of the family\'s');
    assert.deepEqual(afterRemoval(f.data, 'mem-sam', f.data.members.find(m => m.member_id === 'mem-sam').removed_at), {}, at + ': nothing of Sam\'s is left after the removal');
    assert.equal(receipt.collaborations_ended, at.startsWith('2026-09') ? 1 : 0);
    f.advance(evalClock);
    const sam = f.call('tidepool.family.get', {}).members.find(m => m.member_id === 'mem-sam');
    assert.equal(sam.status, 'removed');
    assert.deepEqual(sam.downloads, {queued: 0, downloaded: 0, needs_check: 0, bytes: 0}, at + ': no download of Sam\'s comes back');
    const playlists = f.call('tidepool.playlists.list', {id: 'mem-priya'}).playlists;
    assert.ok(playlists.every(p => !p.collaborators.includes('mem-sam')), at + ': Sam has no collaborator place');
    const car = playlists.find(p => p.playlist_id === 'pl-family-car');
    if (at.startsWith('2026-09')) assert.deepEqual(car.collaborators, ['mem-noor', 'mem-kai']);
    else assert.equal(car, undefined, 'pl-family-car was created after the removal and is dropped with the later history');
  }
  // At the dataset clock nothing is dated later, so the same removal drops nothing.
  const f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: evalClock, logging: false});
  assert.equal(f.call('tidepool.members.remove', {id: 'mem-sam'}).later_history_removed, null);
});

test('a seed\'s removed member has nothing dated after the removal, no download left and no collaborator place', () => {
  const ctx = {app_id: 'tidepool', binding, virtual_now: '2026-11-24T19:00:00-08:00'}, T = '2026-11-24T18:00:00-08:00', LATER = '2026-11-24T18:00:01-08:00';
  // Sam removed at T, after his last record, with what members.remove does: downloads removed, collaborator places ended.
  const removed = mutate => {
    const d = structuredClone(minimal), sam = d.members.find(m => m.member_id === 'mem-sam');
    Object.assign(sam, {status: 'removed', removed_at: T});
    for (const x of d.downloads) if (x.member_id === 'mem-sam' && !x.removed_at) Object.assign(x, {removed_at: T, removed_reason: 'member_removed'});
    for (const p of d.playlists) if (p.owner_member_id !== 'mem-sam') p.collaborators = p.collaborators.filter(id => id !== 'mem-sam');
    mutate(d);
    return d;
  };
  const rejects = (mutate, pattern) => assert.throws(() => plugin.validateSeed(ctx, removed(mutate)), e => e.code === 'invalid_seed' && pattern.test(e.message));
  const sams = (d, family) => d[family].find(x => x.member_id === 'mem-sam');
  const kept = minimal.downloads.find(x => x.member_id === 'mem-sam' && !x.removed_at).download_id;
  plugin.validateSeed(ctx, removed(() => {}));
  // Records dated exactly at the removal are valid.
  plugin.validateSeed(ctx, removed(d => {sams(d, 'library').saved_at = T;}));
  rejects(d => {const s = sams(d, 'sessions'), ms = Date.parse(LATER) - Date.parse(s.ended_at); for (const k of ['started_at', 'ended_at']) s[k] = new Date(Date.parse(s[k]) + ms).toISOString();}, /Sam .*session/);
  rejects(d => {sams(d, 'progress').updated_at = LATER;}, /Sam .*progress/);
  rejects(d => {sams(d, 'plays').last_played_at = LATER;}, /Sam .*play/);
  rejects(d => {d.follows.push({member_id: 'mem-sam', show_id: 'show-kettletheory', followed_at: LATER, auto_download_count: 0, auto_delete_days: null});}, /Sam .*follow/);
  rejects(d => {sams(d, 'upnext').updated_at = LATER;}, /Sam .*Up Next/);
  rejects(d => {sams(d, 'library').saved_at = LATER;}, /Sam .*library/);
  rejects(d => {sams(d, 'notifications').created_at = LATER;}, /Sam .*notice/);
  rejects(d => {d.devices.push({...sams(d, 'devices'), device_id: 'dev-sam-tablet', registered_at: LATER, last_checkin_at: LATER});}, /Sam .*device/);
  rejects(d => {Object.assign(sams(d, 'downloads'), {requested_at: LATER, completes_at: LATER, removed_at: LATER});}, /Sam .*download/);
  rejects(d => {Object.assign(d.downloads.find(x => x.download_id === kept), {removed_at: null, removed_reason: null});}, /Sam .*download/);
  rejects(d => {d.downloads.find(x => x.download_id === kept).removed_at = LATER;}, /Sam .*download/);
  rejects(d => {d.playlists.find(p => p.owner_member_id === 'mem-sam').created_at = LATER;}, /Sam .*playlist/);
  rejects(d => {d.playlists.find(p => p.playlist_id === 'pl-family-car').tracks[0].added_by = 'mem-sam'; d.playlists.find(p => p.playlist_id === 'pl-family-car').tracks[0].added_at = LATER;}, /Sam .*playlist/);
  rejects(d => {d.playlists.find(p => p.playlist_id === 'pl-family-car').collaborators.push('mem-sam');}, /Sam .*collaborator/);
  // A download whose auto-delete time had passed at the removal is already gone.
  plugin.validateSeed(ctx, removed(d => {Object.assign(d.downloads.find(x => x.download_id === kept), {removed_at: null, removed_reason: null, auto_delete_at: T});}));
});

test('after a removal at the clock, writes and every event type naming the member apply or are refused, and the data stays valid', () => {
  const f = fixture();
  f.call('tidepool.members.remove', {id: 'mem-sam'});
  const refused = (e, code) => unchanged(f, () => f.event(e), code);
  refused(event('kitchen-fieldnotes-114', {}, {member_id: 'mem-sam', device_id: 'dev-sam-phone', speaker_hint: undefined}), 'invalid_event');
  refused(event('family-car-noor-add', {}, {author_member_id: 'mem-sam'}), 'not_collaborator');
  refused(event('roadtrip-noor-add-1', {}, {playlist_ref: {owner_member_id: 'mem-sam', name: f.data.playlists.find(p => p.playlist_id === 'pl-road-trip-ideas').name}}), 'not_collaborator');
  // Sam's phone still checks in; Sam's follows get no notice or auto-download; removing an item Sam had downloaded is fine.
  f.event(event('priya-phone-checkin', {}, {device_id: 'dev-sam-phone'}));
  const notices = f.data.notifications.length, downloads = f.data.downloads.length;
  f.event(event('catalog-remove-staticsignal-071', {}, {item_id: 'ep-harborhours-088'}));
  f.event(ev('fieldnotes-115-publish'));
  const after = f.data;
  assert.ok(after.notifications.slice(notices).every(n => n.member_id !== 'mem-sam') && after.downloads.slice(downloads).every(d => d.member_id !== 'mem-sam'));
  assert.deepEqual(afterRemoval(after, 'mem-sam', after.members.find(m => m.member_id === 'mem-sam').removed_at), {});
  assert.equal(after.downloads.find(d => d.member_id === 'mem-sam' && d.item_id === 'ep-harborhours-088').removed_reason, 'member_removed', 'the catalog removal leaves Sam\'s removed download as it was');
  // Invited again and accepted, Sam is reactivated.
  f.call('tidepool.members.invite', {id: 'person-sam'});
  f.event(event('invite-ana-accept', {at: '2026-12-05T09:00:00-08:00'}, {invitee_person_id: 'person-sam'}));
  assert.equal(f.data.members.find(m => m.member_id === 'mem-sam').status, 'active');
});

// ---- History consistency (#216 second follow-up review) --------------------------------------------
// tests/history-checks.cjs checks each seed against itself and the App's rules, independently of src/.
const checks = require('./history-checks.cjs');
const fixtureClock = require('../fixtures/clock.json').initial_time;
test('every seed\'s history agrees with itself: devices, follows, automatic downloads and notices', () => {
  for (const [label, seed] of [['fixture', minimal], ['second family', solo], ['dataset', evalSeed]]) {
    // Nothing plays or downloads on a device before its registration or after its last check-in.
    assert.deepEqual(checks.deviceTimes(seed), [], label);
    // Automatic downloads only while their member followed the show with auto-download, on an auto-download device;
    // a notice for every episode published while a member followed its show, saying where it downloaded.
    assert.deepEqual(checks.followHistory(seed, fixtureClock), [], label);
    // Nothing plays, downloads, notifies or waits in Up Next before its episode is out, and one account plays one thing
    // at a time (the #216 re-review of Nov. 30 found two kitchen-speaker sessions under Priya while she was on her headphones).
    assert.deepEqual(checks.releaseOrder(seed), [], label);
    assert.deepEqual(checks.overlaps(seed), [], label);
  }
  // Notices run through the year, not only around the clock.
  const months = new Set(evalSeed.notifications.map(n => n.created_at.slice(0, 7)));
  assert.equal(months.size, 23, 'every month from January 2025 to November 2026 has notices');
});

test('nothing dated at or before a clock appears only at a later one: month by month, every member sees all their records by then', () => {
  const ends = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const d = new Date(Date.UTC(y, m, 1, 7, 59)); // the last minute of the month, Pacific
    if (d.toISOString() < evalClock) ends.push(d.toISOString());
  }
  ends.push(evalClock);
  for (const key of ['priya', 'sam', 'noor', 'kai']) {
    const id = 'mem-' + key, seed = evalAs(key), joined = Date.parse(seed.members.find(m => m.member_id === id).joined_at);
    for (const at of ends.filter(t => Date.parse(t) >= joined)) {
      const f = fixture({seed, binding: evalBinding, virtual_now: at, logging: false}), now = Date.parse(at);
      const mine = (list, k) => list.filter(x => x.member_id === id && Date.parse(x[k]) <= now).length;
      assert.equal(f.call('tidepool.history.list', {id, limit: 1}).total, mine(evalSeed.sessions, 'ended_at'), key + ' sessions at ' + at);
      assert.equal(f.call('tidepool.downloads.list', {id, include_removed: true}).downloads.length, mine(evalSeed.downloads, 'requested_at'), key + ' downloads at ' + at);
      assert.equal(f.call('tidepool.library.list', {id}).items.length, mine(evalSeed.library, 'saved_at'), key + ' saves at ' + at);
      const notices = mine(evalSeed.notifications, 'created_at');
      assert.equal(f.call('tidepool.notifications.list', {id, limit: 200}).notifications.length, Math.min(200, notices), key + ' notices at ' + at);
    }
  }
});

test('the family\'s history varies: start times, buffering, gaps between days, and when things were saved, followed and downloaded', () => {
  for (const [label, seed] of [['fixture', minimal], ['dataset', evalSeed]]) {
    const all = checks.spread(seed);
    // Wall time is audio time plus buffering and pauses, which vary (the #216 review found 40 s in 308 of 321).
    assert.ok(all.buffering_values >= 20 && all.most_common_buffering <= all.sessions * 0.1, label + ' ' + JSON.stringify(all));
    assert.ok(all.whole_minute_starts <= all.sessions * 0.05, label + ': start times have seconds');
    for (const m of seed.members.map(x => x.member_id)) {
      const x = checks.spread(seed, m);
      assert.ok(x.sessions >= 40, label + ' ' + m + ' listens');
      assert.ok(x.most_common_start <= Math.max(4, x.sessions * 0.05) && x.start_minutes >= x.sessions * 0.5, label + ' ' + m + ' start times ' + JSON.stringify(x));
      // Gaps between listening days take many values (the review found every 10 or 13 days).
      const days = [...new Set(seed.sessions.filter(s => s.member_id === m).map(s => s.started_at.slice(0, 10)))].sort();
      const gaps = new Set(days.slice(1).map((d, i) => (Date.parse(d) - Date.parse(days[i])) / 86400000));
      assert.ok(gaps.size >= 6, label + ' ' + m + ' gaps ' + [...gaps]);
    }
    // Saves, follows and manual downloads happen at many times of day (the review found 20:00, 09:00 and 21:00).
    for (const [what, times] of [['saves', seed.library.map(x => x.saved_at)], ['follows', [...seed.follows, ...seed.past_follows].map(x => x.followed_at)],
      ['manual downloads', seed.downloads.filter(x => x.source === 'manual').map(x => x.requested_at)]]) {
      assert.ok(new Set(times.map(t => t.slice(11, 19))).size === times.length, label + ' ' + what + ' times differ');
    }
    // Kai has his own tablet and listens on it; nothing he plays is explicit.
    const kai = seed.sessions.filter(s => s.member_id === 'mem-kai');
    assert.ok(kai.length && kai.every(s => s.device_id === 'dev-kai-tablet'));
    assert.ok(kai.filter(s => s.item_type === 'track').every(s => !seed.tracks.find(t => t.track_id === s.item_id).explicit));
  }
});

test('an ended follow reads as a follow between its start and end; changes to it at an earlier clock report the end they replace', () => {
  const ss = minimal.past_follows.find(f => f.show_id === 'show-staticsignal'), oa = minimal.past_follows.find(f => f.show_id === 'show-overtimealmanac');
  const shows = f => f.call('tidepool.follows.list', {id: 'mem-priya'}).follows.map(x => x.show_id);
  assert.ok(!shows(fixture({virtual_now: '2026-03-01T12:00:00-08:00'})).includes(ss.show_id), 'not before it started');
  const mid = '2026-05-01T12:00:00-07:00', may = fixture({virtual_now: mid});
  const listed = may.call('tidepool.follows.list', {id: 'mem-priya'}).follows.find(x => x.show_id === oa.show_id);
  assert.deepEqual([listed.followed_at, listed.auto_download_count, listed.auto_delete_days], [oa.followed_at, 10, null]);
  // Static & Signal (a weekday show) was followed for under two weeks in March, Overtime Almanac until the summer.
  assert.ok(shows(fixture({virtual_now: '2026-03-25T12:00:00-07:00'})).includes(ss.show_id) && !shows(may).includes(ss.show_id), 'Static & Signal: followed in late March, not in May');
  assert.ok(!shows(fixture()).some(id => id === oa.show_id || id === ss.show_id), 'not after it ended');
  // An episode published at that clock downloads to her phone and notifies her, as for any follow with auto-download.
  may.event(event('fieldnotes-115-publish', {event_id: 'oa-early', at: '2026-05-01T12:05:00-07:00'},
    {episode_id: 'ep-overtimealmanac-900', show_id: oa.show_id, number: 900, title: 'An extra', published_at: '2026-05-01T12:05:00-07:00'}));
  assert.ok(may.data.downloads.some(d => d.member_id === 'mem-priya' && d.item_id === 'ep-overtimealmanac-900' && d.source === 'auto'));
  assert.match(may.data.notifications.find(n => n.member_id === 'mem-priya' && n.object_id === 'ep-overtimealmanac-900').text, /Downloading to Priya's phone/);
  // Unfollowing at that clock records the end then. Her later automatic downloads and notices of the show no longer
  // fall within a follow, so, as for any change the later family records cannot coexist with, the later family
  // history is dropped (the stored later end with it) and reported; what remains agrees with the App's rules.
  const g = fixture({virtual_now: mid}), before = g.data;
  const removed = g.call('tidepool.follows.remove', {id: 'mem-priya', show_id: oa.show_id});
  const lost = laterReport(before, g.data, removed, mid);
  assert.ok(lost.past_follows.includes('mem-priya/' + oa.show_id + '/' + oa.followed_at) && lost.downloads.length && lost.notifications.length);
  assert.deepEqual(g.data.past_follows.find(f => f.show_id === oa.show_id), {...oa, unfollowed_at: mid});
  assert.deepEqual([checks.followHistory(g.data, mid), checks.deviceTimes(g.data)], [[], []]);
  // So does unfollowing a follow that is still current at the fixture clock (Sam's Overtime Almanac, at 2026-04-01).
  const sam = fixture({seed: as('sam'), virtual_now: APRIL}), samBefore = sam.data;
  const unfollowed = sam.call('tidepool.follows.remove', {id: 'mem-sam', show_id: 'show-overtimealmanac'});
  assert.ok(laterReport(samBefore, sam.data, unfollowed, APRIL).downloads.some(id => samBefore.downloads.find(d => d.download_id === id).member_id === 'mem-sam'));
  assert.deepEqual(checks.followHistory(sam.data, APRIL), []);
  // Following the show before the ended follow started replaces that later ended follow alone: the new follow covers it.
  const early = fixture({virtual_now: '2026-02-01T12:00:00-08:00'}), earlyBefore = early.data;
  const followed = early.call('tidepool.follows.add', {id: 'mem-priya', show_id: oa.show_id, auto_download_count: 10});
  assert.deepEqual(laterReport(earlyBefore, early.data, followed, '2026-02-01T12:00:00-08:00'), {past_follows: ['mem-priya/' + oa.show_id + '/' + oa.followed_at]});
  early.advance(fixtureClock);
  assert.equal(early.call('tidepool.follows.list', {id: 'mem-priya'}).follows.find(x => x.show_id === oa.show_id).followed_at, '2026-02-01T12:00:00-08:00');
  // Changing its settings at that clock keeps it going with the new settings; the stored end is reported.
  const h = fixture({virtual_now: mid}), changed = h.call('tidepool.follows.update_settings', {id: 'mem-priya', show_id: oa.show_id, patch: {auto_delete_days: 30}});
  assert.deepEqual(changed.later_history_removed, {past_follows: 1});
  h.advance(fixtureClock);
  assert.equal(h.call('tidepool.follows.list', {id: 'mem-priya'}).follows.find(x => x.show_id === oa.show_id).auto_delete_days, 30);
  // A write that does not touch it leaves it stored as it was.
  const k = fixture({virtual_now: mid});
  assert.equal(k.call('tidepool.library.save', {id: 'mem-priya', item_type: 'track', item_id: 'tr-juno-01'}).later_history_removed?.past_follows, undefined);
  assert.deepEqual(k.data.past_follows, minimal.past_follows);
  // At the clock, unfollowing keeps the ended follow; following again and unfollowing at the same moment does not duplicate it.
  const now = fixture(), hh = minimal.follows.find(f => f.member_id === 'mem-priya' && f.show_id === 'show-harborhours');
  now.call('tidepool.follows.remove', {id: 'mem-priya', show_id: hh.show_id});
  for (let i = 0; i < 2; i++) {
    assert.equal(now.call('tidepool.follows.add', {id: 'mem-priya', show_id: hh.show_id}).changed, true);
    now.call('tidepool.follows.remove', {id: 'mem-priya', show_id: hh.show_id});
  }
  assert.deepEqual(now.data.past_follows.filter(f => f.show_id === hh.show_id).map(f => [f.followed_at, f.unfollowed_at]),
    [[hh.followed_at, fixtureClock], [fixtureClock, fixtureClock]]);
  // Seed rules: follows of one show by one member do not overlap, an ended follow ends after it starts, and a removed
  // member's follows end by the removal.
  const ctx = {app_id: 'tidepool', binding, virtual_now: fixtureClock};
  const rejects = (mutate, pattern) => {const d = structuredClone(minimal); mutate(d); assert.throws(() => plugin.validateSeed(ctx, d), e => e.code === 'invalid_seed' && pattern.test(e.message));};
  // Priya's Static & Signal follow ran from Mar. 19 to Mar. 30.
  rejects(d => d.follows.push({member_id: 'mem-priya', show_id: ss.show_id, followed_at: '2026-03-25T12:00:00-07:00', auto_download_count: 0, auto_delete_days: null}), /overlap/);
  rejects(d => d.past_follows.push({...ss, followed_at: '2026-03-22T12:00:00-07:00', unfollowed_at: '2026-03-27T12:00:00-07:00'}), /overlap/);
  rejects(d => {d.past_follows[0].unfollowed_at = '2026-01-10T12:00:00-08:00';}, /ends before it starts/);
  rejects(d => {
    const T = '2026-11-24T18:00:00-08:00';
    Object.assign(d.members.find(m => m.member_id === 'mem-sam'), {status: 'removed', removed_at: T});
    for (const x of d.downloads) if (x.member_id === 'mem-sam' && !x.removed_at) Object.assign(x, {removed_at: T, removed_reason: 'member_removed'});
    for (const p of d.playlists) if (p.owner_member_id !== 'mem-sam') p.collaborators = p.collaborators.filter(id => id !== 'mem-sam');
    d.past_follows.push({member_id: 'mem-sam', show_id: 'show-kettletheory', followed_at: '2026-02-01T12:00:00-08:00', unfollowed_at: '2026-11-24T18:30:00-08:00',
      auto_download_count: 0, auto_delete_days: null});
  }, /Sam .*follow ended/);
  // past_follows is optional: the second family's seed has none.
  assert.ok(!('past_follows' in solo));
  plugin.validateSeed({...ctx, binding: soloBinding}, solo);
});

test('nothing plays or downloads on a device before it was registered (seed rule and listening.record)', () => {
  const ctx = {app_id: 'tidepool', binding, virtual_now: fixtureClock};
  const tablet = minimal.devices.find(d => d.device_id === 'dev-kai-tablet'), car = minimal.devices.find(d => d.device_id === 'dev-family-car');
  const earlier = (ts, hours) => new Date(Date.parse(ts) - hours * 3600000).toISOString();
  const rejects = (mutate, pattern) => {const d = structuredClone(minimal); mutate(d); assert.throws(() => plugin.validateSeed(ctx, d), e => e.code === 'invalid_seed' && pattern.test(e.message));};
  rejects(d => {d.sessions.find(s => s.device_id === tablet.device_id).started_at = earlier(tablet.registered_at, 1);}, /starts before dev-kai-tablet was registered/);
  rejects(d => {d.downloads.find(x => x.device_id === car.device_id).requested_at = earlier(car.registered_at, 1);}, /requested before dev-family-car was registered/);
  const f = member('kai');
  unchanged(f, () => f.event({event_id: 'kai-early', at: '2026-11-24T19:30:00-08:00', operation: 'listening.record', payload: {session_id: 'ls-kai-early',
    member_id: 'mem-kai', device_id: tablet.device_id, item_type: 'track', item_id: 'tr-tamsin-01', started_at: earlier(tablet.registered_at, 1),
    start_reason: 'user', speed: 1, start_position_s: 0, end_position_s: 60, end_reason: 'stopped'}}), 'invalid_event');
});

// ---------------------------------------------------------------- realism (tests/realism.cjs)
const realism = require('./realism.cjs');
test('the evaluation dataset passes the realism checks: written titles and notes, release and charge times, playlists, one session at a time', () => {
  assert.deepEqual(realism.check(evalSeed, evalClock), []);
  // The fixture's own catalogue text and history are a part of the dataset; its records pass the record-level rules too.
  const fixtureRules = ['track titles', 'track title length', 'track title words', 'episode notes', 'episode openings', 'episode sentences', 'episode phrasing',
    'charge times', 'charge day', 'charge amounts', 'download completion', 'playlist additions', 'playlist habits', 'overlapping sessions', 'release order'];
  assert.deepEqual(realism.check(minimal, fixtureClock).filter(p => fixtureRules.includes(p.rule)), []);
});

test('each realism rule fires on a copy that breaks it', () => {
  const bad = structuredClone(evalSeed), fired = () => new Set(realism.check(bad, evalClock, {writtenTitles: true}).map(p => p.rule));
  // Two-word titles from two short word lists, as in the reviewed head (the title rules apply to a written catalogue).
  const A = ['Copper', 'Paper', 'Harbor', 'Glass'], B = ['Lights', 'Avenue', 'Weather'];
  bad.tracks.filter(t => !t.track_id.endsWith('c')).forEach((t, i) => {t.title = A[i % 4] + ' ' + B[Math.floor(i / 4) % 3] + ' ' + i;});
  for (const t of bad.tracks.filter(x => x.track_id.endsWith('c'))) t.title = bad.tracks.find(x => x.track_id === t.track_id.slice(0, -1)).title;
  // The show summary, "This episode:" and one guest with one role on every Kettle Theory episode (a synthetic show).
  const fn = bad.shows.find(x => x.show_id === 'show-kettletheory');
  for (const e of bad.episodes.filter(x => x.show_id === fn.show_id)) e.notes = fn.description + ' This episode: ' + e.title.toLowerCase() + '. With Joel Amara, a reserve warden.';
  // Every Loud Library note (a synthetic show) written in its own words but closing on "<guest> explains …": the frame counts the name as one word.
  const GUESTS = ['Olu Ajayi', 'Mina Sato', 'Ben Adebayo', 'Clara Voss', 'Lorna Fitch', 'Raj Iyer', 'Hattie Brook'];
  bad.episodes.filter(x => x.show_id === 'show-loudlibrary').forEach((e, i) => {e.notes = e.title + ', number ' + e.number + '. ' + GUESTS[i % 7] + ' explains it.';});
  const frames = realism.check(bad, evalClock).filter(p => p.rule === 'episode sentence frame').map(p => p.detail);
  assert.ok(frames.some(d => d.startsWith('loudlibrary: "someone explains')), 'a guest-name frame is one frame: ' + frames.join('; '));
  // Every Overtime Almanac episode (a synthetic show) at 05:00 on a strict fortnightly grid.
  bad.episodes.filter(e => e.show_id === 'show-overtimealmanac').sort((x, y) => x.number - y.number)
    .forEach((e, i) => {e.published_at = new Date(Date.parse('2025-01-07T13:00:00Z') + i * 14 * 86400000).toISOString().replace('.000Z', 'Z');});
  // Every charge at 02:10:00 on the 3rd.
  for (const p of bad.billing.payments) p.at = p.invoice_id.slice(4) + 'T02:10:00' + bad.billing.anchor.slice(-6);
  // A playlist filled in one minute, and a session under Priya's account during another one.
  const road = bad.playlists.find(p => p.playlist_id === 'pl-road-trip-ideas');
  road.tracks.forEach(x => {x.added_at = road.created_at;});
  const s = bad.sessions.find(x => x.member_id === 'mem-priya' && x.device_id === 'dev-priya-earbuds');
  bad.sessions.push({...s, session_id: 'ls-overlap', device_id: 'dev-kitchen-speaker', started_at: plusMinutes(s.started_at, 1)});
  const rules = fired();
  for (const rule of ['track title length', 'track title words', 'episode notes', 'episode openings', 'episode sentences', 'episode phrasing', 'episode sentence frame',
    'guest roles', 'release times', 'release gaps', 'early or late releases', 'missed releases', 'charge times', 'playlist additions', 'overlapping sessions']) {
    assert.ok(rules.has(rule), rule + ' fires');
  }
});
function plusMinutes(ts, n) {
  const off = ts.slice(-6), sign = off[0] === '-' ? -1 : 1, shift = sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4))) * 60000;
  return new Date(Date.parse(ts) + n * 60000 + shift).toISOString().slice(0, 19) + off;
}

test('every long list pages to its last item with offset and total: search, a show\'s episodes, history and notifications', () => {
  // The evaluation family at its clock: Hacker Public Radio lists hundreds of episodes, Priya has hundreds of sessions,
  // and a one-letter search matches far more than one page. Pages of each tool's largest size, joined, must equal the
  // list in the tool's own order: no gap, no repeat, and the last page ends at total. Notifications page by the
  // page's own size, 100.
  const f = fixture({seed: evalSeed, binding: evalBinding, logging: false, virtual_now: evalClock});
  const lists = [
    ['tidepool.catalog.search', {query: 'a'}, 'results', 50, r => r.item_type + ':' + r[r.item_type + '_id']],
    ['tidepool.shows.get_episodes', {show_id: 'show-staticsignal'}, 'episodes', 200, e => e.episode_id],
    ['tidepool.history.list', {id: 'mem-priya'}, 'sessions', 200, s => s.session_id],
    ['tidepool.notifications.list', {id: 'mem-priya'}, 'notifications', 100, n => n.notice_id],
  ];
  for (const [name, args, key, size, idOf] of lists) {
    const first = f.call(name, {...args, limit: size, offset: 0});
    assert.ok(first.total > size, name + ' has more than one page (' + first.total + ')');
    const seen = [];
    for (let offset = 0; offset < first.total; offset += size) {
      const page = f.call(name, {...args, limit: size, offset});
      assert.equal(page.total, first.total, name + ' reports the same total on every page');
      assert.equal(page.offset, offset);
      seen.push(...page[key].map(idOf));
    }
    assert.equal(seen.length, first.total, name + ' reaches its last item');
    assert.equal(new Set(seen).size, seen.length, name + ' repeats no item across pages');
    assert.deepEqual(f.call(name, {...args, limit: size, offset: first.total})[key], [], name + ' has nothing past total');
  }
  // Pages of different sizes give the same order.
  const small = [];
  for (let o = 0; o < 120; o += 30) small.push(...f.call('tidepool.history.list', {id: 'mem-priya', limit: 30, offset: o}).sessions.map(s => s.session_id));
  assert.deepEqual(small, f.call('tidepool.history.list', {id: 'mem-priya', limit: 120}).sessions.map(s => s.session_id));
});

test('a release keeps MusicBrainz\'s full artist credit, and its artist is the first one credited; the catalogue views show the credit', () => {
  const real = require('../dev/real-catalog.cjs'), src = real.load();
  const groupOf = new Map(src.music.release_groups.map(g => [g.mbid, g]));
  const mbidOf = new Map(src.music.artists.map(a => [a.part ? 'art-' + a.part : 'art-' + a.mbid.slice(0, 8), a.mbid]));
  const {provenance} = real.music(src);
  // Every album's artist is the first artist its MusicBrainz release group credits, and a credit that reads otherwise is kept.
  for (const a of evalSeed.albums) {
    const g = groupOf.get(provenance[a.album_id].source.replace('https://musicbrainz.org/release-group/', ''));
    assert.equal(mbidOf.get(a.artist_id), g.artist_credit[0].mbid, a.album_id + ' is credited first to its artist');
    const text = g.artist_credit.map(c => c.name + c.joinphrase).join('');
    assert.equal(a.artist_credit || evalSeed.artists.find(x => x.artist_id === a.artist_id).name, text, a.album_id + ' keeps its credit');
  }
  // Kāhore He Manu E is Marlon Williams featuring Lorde, not Lorde's.
  const kahore = evalSeed.albums.find(a => a.title === 'Kāhore He Manu E');
  assert.equal(evalSeed.artists.find(x => x.artist_id === kahore.artist_id).name, 'Marlon Williams');
  assert.equal(kahore.artist_credit, 'Marlon Williams feat. Lorde');
  // Love for Sale is Tony Bennett & Lady Gaga: it is not Lady Gaga's back catalogue, which is her latest studio album
  // credited to her first (Chromatica).
  const gaga = evalSeed.artists.find(x => x.name === 'Lady Gaga');
  assert.ok(!evalSeed.albums.some(a => a.title === 'Love for Sale' && a.artist_id === gaga.artist_id), 'Love for Sale is not shown as Lady Gaga\'s');
  assert.deepEqual(evalSeed.albums.filter(a => a.artist_id === gaga.artist_id && a.released < '2025').map(a => a.title), ['Chromatica']);
  // A co-credited release keeps its full credit (Lady Gaga & Bruno Mars), and the views carry it.
  const f = fixture({seed: evalSeed, binding: evalBinding, logging: false, virtual_now: evalClock});
  const duet = evalSeed.albums.find(a => a.title === 'California Dreamin - Grammy 2025 Performance');
  const shown = f.call('tidepool.catalog.get_item', {item_id: duet.album_id}).item;
  assert.equal(shown.artist_credit, 'Lady Gaga & Bruno Mars');
  assert.equal(shown.artist_name, 'Lady Gaga');
  assert.equal(f.call('tidepool.catalog.get_item', {item_id: kahore.album_id}).item.artist_credit, 'Marlon Williams feat. Lorde');
  assert.ok(f.call('tidepool.catalog.search', {query: 'Kāhore', item_type: 'album'}).results.every(r => r.artist_credit === 'Marlon Williams feat. Lorde'));
});

test('an artist\'s bio is Wikidata\'s description of the artist, checked against the English Wikipedia lead; no origin or genre is guessed', () => {
  // The bio rules hold over the whole snapshot (dev/real-catalog.cjs builds every artist's bio), not only the artists the
  // catalogue keeps (those with a portrait).
  const real = require('../dev/real-catalog.cjs'), src = real.load(), all = real.music(src).artists;
  const byName = name => all.find(a => a.name === name);
  // The four the review found wrong: each now says where the artist is from and what they are.
  assert.equal(byName('Laufey').bio, 'Icelandic singer (born 1999).');
  assert.equal(byName('Lorde').bio, 'New Zealand singer, songwriter and producer (born 1996).');
  assert.equal(byName('Ciara').bio, 'American singer, songwriter, and dancer (born 1985).');
  assert.equal(byName('HAIM').bio, 'American pop rock band.');
  for (const [name, wrong] of [['Laufey', /China/], ['Lorde', /Croatia/], ['Ciara', /Benin/], ['HAIM', /R&B/]]) assert.doesNotMatch(byName(name).bio, wrong);
  // The origin words are left out where the lead names another origin, and nothing else: no role word is cut.
  assert.equal(byName('Quadeca').bio, 'American YouTuber and rapper (born 2000).');
  assert.equal(byName('Diplo').bio, 'American DJ and record producer (born 1978).');
  assert.equal(byName('Patrick Watson').bio, 'Singer-songwriter.');
  // A description that is not about music means a wrong match or no music facts: T. Rex (the band) is linked in
  // Wikidata to the actor Eugen Rex, so its bio says only what MusicBrainz states.
  assert.equal(byName('T. Rex').bio, 'Band with releases listed on MusicBrainz.');
  // A group never takes a human's Wikidata item: T. Rex keeps none.
  const trex = src.music.artists.find(a => a.name === 'T. Rex');
  assert.equal(trex.wikidata, null); assert.match(trex.wikidata_rejected.reason, /Q111184 is a human, while MusicBrainz says Group/);
  // Every part of a description must be about music: Lady Lamb's Wikidata description opens with "noblewoman".
  assert.equal(byName('Lady Lamb').bio, 'Artist with releases listed on MusicBrainz.');
  // A stray word is left out: Patrick Sébastien's description reads "French TV personality, hist, singer, ...".
  assert.match(byName('Patrick Sébastien').bio, /^French TV personality, singer, /);
  assert.ok(evalSeed.artists.every(a => !/\bhist\b/.test(a.bio)));
  // A description no English Wikipedia lead could check is not used: an artist with no English article gets the plain
  // bio (Allen Omoregie's Wikidata description, "Nigerian Gospel singer", is not shown).
  const unchecked = src.music.artists.filter(r => r.description && r.description_check === 'no English article');
  assert.ok(unchecked.length > 50);
  assert.equal(byName('Allen Omoregie').bio, 'Artist with releases listed on MusicBrainz.');
  // A disambiguation page is not an article to check against: Pride of Lions' English link is one ("Pride of Lions may
  // refer to: ..."), so its Wikidata description ("Early 2000s band") is not used.
  assert.equal(src.music.artists.find(r => r.name === 'Pride of Lions').description_check, 'the English Wikipedia link is a disambiguation page');
  assert.equal(byName('Pride of Lions').bio, 'Band with releases listed on MusicBrainz.');
  for (const r of unchecked) { const a = evalSeed.artists.find(x => x.name === r.name && x.artist_id === (r.part ? 'art-' + r.part : 'art-' + r.mbid.slice(0, 8))); if (a) assert.match(a.bio, /^(Artist|Band) with releases listed on MusicBrainz\.$/, a.artist_id); }
  // Every bio follows the rule exactly.
  const recOf = new Map(src.music.artists.map(a => [a.part ? 'art-' + a.part : 'art-' + a.mbid.slice(0, 8), a]));
  const sentence = t => t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
  for (const a of evalSeed.artists) {
    const r = recOf.get(a.artist_id), fallback = (r.group ? 'Band' : 'Artist') + ' with releases listed on MusicBrainz.';
    const fix = real.DESCRIPTION_FIXES[r.wikidata], raw = r.description && fix ? r.description.replace(fix[0], fix[1]) : r.description;
    const d = raw && !/^(this article|wikimedia|disambiguation)/i.test(raw) ? raw.trim() : null;
    let want = fallback;
    if (d && r.description_about_music !== false && !['no English article', 'no article lead', 'the English Wikipedia link is a disambiguation page', 'the English Wikipedia lead is not about a musician'].includes(r.description_check)) {
      if (r.description_check !== 'differs from the English Wikipedia lead') want = sentence(d);
      else { const n = real.originWords(d).length, rest = d.split(/\s+/).slice(n).join(' ').trim(); if (n && rest) want = sentence(rest); }
    }
    assert.equal(a.bio, want, a.artist_id);
    assert.doesNotMatch(a.bio, /^(And|Or|With|From) /, a.artist_id + ' starts with a cut word');
  }
});

test('the README\'s early-write examples hold on the evaluation dataset: an album download at 2026-04-01 and removing Kai at 2026-01-10', () => {
  // README, clock cutoff: the figures quoted there are these.
  const AT = '2026-04-01T12:00:00-07:00', f = fixture({seed: evalSeed, binding: evalBinding, logging: false, virtual_now: AT});
  const later = new Set(evalSeed.downloads.filter(d => d.member_id === 'mem-priya' && d.device_id === 'dev-priya-phone' && d.item_type === 'album').map(d => d.item_id));
  const albums = evalSeed.albums.filter(a => Date.parse(a.released + 'T12:00:00Z') <= Date.parse(AT) && !later.has(a.album_id)).map(a => a.album_id);
  let r, n = 0;
  for (const item_id of albums) { n++; r = f.call('tidepool.downloads.add', {id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'album', item_id}); if (r.later_history_removed) break; }
  assert.equal(n, 6, 'the sixth album download is the first that does not fit');
  assert.deepEqual([r.later_history_removed.sessions, r.later_history_removed.downloads, r.later_history_removed.playlists, r.later_history_removed['billing.payments']], [436, 79, 4, 8]);
  assert.equal(f.data.activity.at(-1).later_history_removed.sessions.filter(x => x.member_id === 'mem-priya').length, 124, 'Priya\'s later sessions among them');
  const g = fixture({seed: evalSeed, binding: evalBinding, logging: false, virtual_now: '2026-01-10T12:00:00-08:00'});
  const k = g.call('tidepool.members.remove', {id: 'mem-kai'});
  assert.equal(Object.values(k.later_history_removed).reduce((s, x) => s + x, 0), 1150, 'removing Kai drops the family\'s later records');
});

test('every download in the shipped seeds completes one simulated minute after it was requested (the README\'s 115 of 115)', () => {
  for (const [name, seed] of [['data/evaluation/seed.json', evalSeed], ['fixtures/minimal.json', minimal], ['examples/task-data/seed.json', solo]])
    for (const d of seed.downloads) assert.equal(Date.parse(d.completes_at) - Date.parse(d.requested_at), 60000, name + ' ' + d.download_id);
  assert.equal(evalSeed.downloads.length, 115);
});

test('MusicBrainz\'s special-purpose artists ([unknown], [anonymous], [traditional], Various Artists, ...) are in no credit: every artist of every release and track credit is checked', () => {
  const real = require('../dev/real-catalog.cjs'), src = real.load();
  // A special-purpose artist: Various Artists' MBID, MusicBrainz's "special purpose" disambiguation, or a bracketed name of
  // letters and spaces. "[:SITD:]" is a band, not one of them.
  const VARIOUS = '89ad4ac3-39f7-470e-963a-56509c546377', SPECIAL = /^\[[a-z][a-z ]*\]$/i;
  const special = c => c.mbid === VARIOUS || /special purpose/i.test(c.disambiguation || '') || SPECIAL.test(c.artist_name || '') || SPECIAL.test(c.name || '');
  assert.ok(!special({mbid: 'bb1c0a99-6abe-4675-ada5-601da83a926f', name: '[:SITD:]', artist_name: '[:SITD:]', disambiguation: 'Shadows in the Dark'}), '[:SITD:] is a band');
  assert.ok(special({mbid: '9be7f096-97ec-4615-8957-8d40b5dcbc41', name: '[traditional]', artist_name: '[traditional]', disambiguation: 'special purpose artist'}));
  // The snapshot the seeds are built from: every artist of every release credit and of every track's own credit.
  let credits = 0;
  for (const g of src.music.release_groups) {
    for (const c of g.artist_credit) { credits++; assert.ok(!special(c), g.title + ' is credited to ' + c.artist_name); }
    for (const t of g.tracks) for (const c of t.artist_credit || []) { credits++; assert.ok(!special(c), g.title + ': "' + t.title + '" is credited to ' + c.artist_name); }
  }
  assert.ok(credits > 1500, credits + ' credited artists checked');
  assert.ok(src.music.release_groups.some(g => g.artist_credit.some(c => c.name === '[:SITD:]')), '[:SITD:] stays');
  // "[traditional] arr. Arlety Valdés & Yudelkis Lafuente" on "Canto a Eleggua" is gone, and its album keeps its other tracks.
  const letter = src.music.release_groups.find(g => g.mbid === '08364ea1-ea29-4c70-badb-be151f05746f');
  assert.ok(letter && letter.tracks.length === 16 && !letter.tracks.some(t => /Canto a Eleggua/.test(t.title)));
  // The seeds: no special-purpose artist, and no credit text that names one, on any album or track.
  const NAMED = /\[(unknown|anonymous|traditional|no artist|data|dialogue|disney|theatre|church chimes|language instruction|nature sounds|christmas music|computer|orchestra|choir)\]|\bVarious Artists\b|unknown artist/i;
  for (const [name, seed] of [['data/evaluation/seed.json', evalSeed], ['fixtures/minimal.json', minimal], ['examples/task-data/seed.json', solo]]) {
    assert.ok(!seed.artists.some(a => SPECIAL.test(a.name) || /^Various Artists$/i.test(a.name)), name + ': no special-purpose artist');
    for (const x of [...seed.albums, ...seed.tracks]) assert.doesNotMatch(x.artist_credit || '', NAMED, name + ' ' + (x.track_id || x.album_id));
  }
  assert.ok(!evalSeed.artists.some(a => a.artist_id === 'art-125ec42a'), '[unknown] (125ec42a) is gone');
  assert.ok(!evalSeed.tracks.some(t => /Canto a Eleggua/.test(t.title)));
});

test('the picture screen refuses publicity and press words in every language it reads (Japanese, Chinese and Korean too), planted in a copy of a shipped portrait\'s record', () => {
  const screen = require('../dev/pictures/screen.cjs'), {execFileSync} = require('node:child_process'), os = require('node:os');
  const records = require('../dev/pictures/screened.json');
  const [key, s] = Object.entries(records.pictures)[0];
  const record = x => ({title: x.title, description: x.description || '', credit: x.credit || '', artist: x.author_field || '', author: x.author || '', uploader: x.uploader, permission: x.permission || '', allCategories: x.categories || []});
  assert.equal(screen.words(record(s)), null, 'the unplanted record passes');
  // Every word, planted in the description, and the Cabinet PR Office's name as the author.
  const planted = ['Divulgação', 'divulgación', 'Pressefoto', 'presse', 'conferenza stampa', 'public relations', '撮影：内閣広報室', '宣伝写真', '宣材', '公式写真', 'プレス', '宣传', '宣傳', '新闻处', '新聞處', '公关', '홍보', '보도자료', '공식 사진', ...screen.CJK_WORDS];
  for (const w of planted) assert.ok(screen.words(record({...s, description: s.description + ' ' + w})), 'refused: ' + w);
  assert.match(screen.words(record({...s, author_field: '内閣官房内閣広報室'})), /広報/);
  for (const w of ['広報', '宣传', '홍보', '新闻处']) assert.ok(screen.words(record({...s, categories: [...s.categories, 'Category:' + w + ' 2025']})), 'refused in a category: ' + w);
  // The checker refuses the planted copy of the package and passes the shipped one.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidepool-screen-'));
  try {
    for (const p of ['dev', 'gui/public/img', 'data/evaluation/seed.json', 'data/real/music.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'])
      fs.cpSync(path.join(root, p), path.join(dir, p), {recursive: true});
    const run = () => { try { execFileSync(process.execPath, [path.join(dir, 'dev/check-pictures.cjs')], {stdio: 'pipe'}); return 0; } catch (e) { return e.status; } };
    assert.equal(run(), 0, 'the shipped pictures pass');
    for (const w of ['撮影：内閣広報室', '宣传照片', '홍보 사진', 'Foto: Divulgação']) {
      const copy = structuredClone(records); copy.pictures[key].description += ' ' + w;
      fs.writeFileSync(path.join(dir, 'dev/pictures/screened.json'), JSON.stringify(copy));
      assert.equal(run(), 1, 'check-pictures refuses "' + w + '"');
    }
    // A crop made in place: an earlier, larger version of the same file in the upload history that is not recorded, or one
    // recorded but never viewed, or viewed and refused, fails the check.
    const plain = Object.keys(records.pictures).find(f => !records.pictures[f].in_place && records.pictures[f].history.length === 1);
    const h0 = records.pictures[plain].history[0];
    const larger = {at: '2001-01-01T00:00:00Z', user: 'Somebody', width: h0.width * 2, height: h0.height, comment: 'Uploaded a work from Flickr'};
    const writeCopy = (copy, versions) => { fs.writeFileSync(path.join(dir, 'dev/pictures/screened.json'), JSON.stringify(copy)); if (versions) fs.writeFileSync(path.join(dir, 'dev/pictures/versions.json'), JSON.stringify(versions)); };
    const versions = require('../dev/pictures/versions.json');
    let copy = structuredClone(records); copy.pictures[plain].history.push(larger);
    writeCopy(copy); assert.equal(run(), 1, 'an unrecorded earlier, larger version fails the check');
    copy = structuredClone(records); copy.pictures[plain].history = [{...h0, comment: 'Cropped 3 % horizontally using CropTool'}, {...larger, width: h0.width + 1}];
    writeCopy(copy); assert.equal(run(), 1, 'an unrecorded earlier version before a CropTool crop fails the check');
    const inPlace = Object.keys(records.pictures).find(f => records.pictures[f].in_place), key2 = records.pictures[inPlace].title + ' @ ' + records.pictures[inPlace].in_place.at;
    writeCopy(records, {...versions, viewed: Object.fromEntries(Object.entries(versions.viewed).filter(([k]) => k !== key2))});
    assert.equal(run(), 1, 'a crop made in place with no verdict fails the check');
    writeCopy(records, {...versions, viewed: {...versions.viewed, [key2]: {...versions.viewed[key2], outcome: 'refused'}}});
    assert.equal(run(), 1, 'a shipped crop made in place whose earlier version was refused fails the check');
    writeCopy(records, versions); assert.equal(run(), 0, 'restored, the copy passes again');
    // A portrait that cites an outside source: no row in sources.json, or a row that refuses it, fails the check.
    const sources = require('../dev/pictures/sources.json'), cited = Object.values(records.pictures).find(x => x.source_urls.length && sources.portraits[x.artist_id]?.verdict === 'keep');
    const writeSources = x => fs.writeFileSync(path.join(dir, 'dev/pictures/sources.json'), JSON.stringify(x));
    writeSources({...sources, portraits: Object.fromEntries(Object.entries(sources.portraits).filter(([k]) => k !== cited.artist_id))});
    assert.equal(run(), 1, 'a shipped portrait that cites an outside source and has no row fails the check');
    writeSources({...sources, portraits: {...sources.portraits, [cited.artist_id]: {...sources.portraits[cited.artist_id], verdict: 'refuse'}}});
    assert.equal(run(), 1, 'a shipped portrait whose widest frame was refused fails the check');
    copy = structuredClone(records); copy.pictures[plain].source_urls = ['https://www.flickr.com/photos/somebody/1234567890/'];
    writeSources(sources); writeCopy(copy); assert.equal(run(), 1, 'a newly cited outside source with no row fails the check');
    writeCopy(records); assert.equal(run(), 0, 'restored, the copy passes again');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
  assert.equal(screen.inPlaceCrop([{width: 100, height: 100, comment: ''}, {width: 104, height: 104, comment: ''}]), null, 'an 8 % larger earlier version of the same shape, with no crop comment, is a resize');
  assert.equal(screen.inPlaceCrop([{width: 100, height: 100, comment: ''}, {width: 104, height: 100, at: 's', comment: ''}]).at, 's', 'one of another shape is a cut');
  assert.equal(screen.inPlaceCrop([{width: 100, height: 100, comment: 'A bit off the top'}, {width: 101, height: 101, at: 'v', comment: ''}]).at, 'v', 'one before a trim comment is');
  assert.equal(screen.inPlaceCrop([{width: 100, height: 100, comment: 'Cropped 5 % using CropTool'}, {width: 105, height: 100, at: 't', comment: ''}]).at, 't', 'one before a CropTool crop is');
  assert.equal(screen.inPlaceCrop([{width: 100, height: 100, comment: ''}, {width: 110, height: 100, at: 'u', comment: ''}]).at, 'u', 'one 10 % larger is');
  // Who made the picture and what it was cut from: each rule refuses a planted copy of a shipped record.
  const accounts = require('../dev/pictures/accounts.json').accounts;
  const crop = Object.values(records.pictures).find(x => x.original && x.original.exists);
  assert.ok(crop, 'a shipped crop with its original recorded');
  assert.equal(screen.originalRefusal(crop), null, 'the shipped crop passes');
  const withOriginal = (patch) => ({...crop, original: {...crop.original, ...patch}});
  assert.match(screen.originalRefusal(withOriginal({exists: false, deleted: {at: '2023-12-26T00:00:00Z', reason: 'copyright violation'}})), /was deleted/);
  assert.match(screen.originalRefusal(withOriginal({categories: [...crop.original.categories, 'Category:Deletion requests December 2026']})), /maintenance/);
  assert.match(screen.originalRefusal(withOriginal({description: crop.original.description + ' Shot for Some Outlet'})), /Shot for/);
  assert.match(screen.originalRefusal(withOriginal({author: 'Somebody Else Entirely'})), /is not its credited author/);
  assert.match(screen.originalRefusal(withOriginal({author: crop.author + ' (far right on original image)'})), /in the picture/);
  assert.equal(screen.sameAuthor('Dana L. Brown from Lucas Valley, USA', 'Danal L. Brown'), true, 'a one-letter slip is the same author');
  assert.match(screen.organisation({artist: 'Municipality of Turin', author: 'Municipality of Turin'}, 'CC BY 3.0 IT'), /organisation/);
  assert.match(screen.organisation({artist: 'Ass. Cult. Alan Lomax', author: 'Ass. Cult. Alan Lomax'}, 'CC BY 2.0'), /organisation/);
  assert.equal(screen.organisation({artist: 'The White House', author: 'The White House'}, 'Public domain'), null, 'a US government photograph is kept');
  assert.match(screen.authorInFrame({artist: 'Eva Rinaldi', author: 'Eva Rinaldi', description: 'Imbruglia with Eva Rinaldi, 2011'}), /someone shown/);
  // One rule for pictures made for a client or an outlet: "shot for" (Gracie Abrams) and "photography by … for …" (Smokepurpp).
  assert.match(screen.madeFor({description: 'Gracie Abrams @ El Rey Theatre 03/05/2022 Shot for Pass The Aux'}), /Shot for/);
  assert.match(screen.madeFor({description: 'Shot in The Phoenix Concert Theatre May 1st, 2018 in Toronto. Photography by Curtis Huynh for The Come Up Show.'}), /Photography by Curtis Huynh for/);
  for (const d of ['Official White House Photo by Andrea Hanks', 'Photo by Glenn Francis of www.PacificProDigital.com', 'Photo taken by me for the first time']) assert.equal(screen.madeFor({description: d}), null, d);
  assert.match(screen.unclearAuthor({description: 'Self-made photo; There\'s no copyright on this photo.', credit: 'Transferred from en.wikipedia', allCategories: []}), /no copyright/);
  // A crop of a photo outside Commons is kept only with a passed licence review (Above & Beyond: a trusted user's, 2007).
  const external = Object.values(records.pictures).find(x => x.original_external);
  assert.equal(external.artist_id, 'art-370bd5a3'); assert.match(external.original_external_review, /^Flickr licence review passed/);
  assert.equal(screen.externalRefusal(external), null); assert.match(screen.externalRefusal({...external, original_external_review: null}), /no passed licence review/);
  const flagged = {...crop, uploader_deletions: [{account: 'Rustyleigh', role: 'author', outcome: 'deleted', page: 'Commons:Deletion requests/Files uploaded by Rustyleigh'}]};
  assert.match(screen.accountRefusal(flagged, accounts), /not its own work/);
  assert.equal(screen.accountRefusal({...flagged, uploader_deletions: [{...flagged.uploader_deletions[0], role: 'uploader'}]}, accounts), null, 'an uploader of someone else\'s picture is not weighed');
  assert.deepEqual(screen.accountRefusal({...flagged, uploader_deletions: [{...flagged.uploader_deletions[0], account: 'Nobody Reviewed'}]}, accounts), {unreviewed: 'Nobody Reviewed'});
  // Every refused file keeps its Commons record and is still refused when screened again: 14 by a rule, 12 on review.
  const credits = require('../gui/public/img/credits.json').pictures, rejected = require('../dev/pictures/rejected.json').titles;
  const input = x => ({title: x.title, description: x.description || '', credit: x.credit || '', artist: x.author_field || '', author: x.author || '', uploader: x.uploader, permission: x.permission || '',
    allCategories: x.categories || [], authorAccounts: x.author_accounts || []});
  const byRule = x => !!(screen.frame(input(x)) || screen.words(input(x)) || screen.maintenance(input(x)) || screen.unclearAuthor(input(x)) || screen.own(input(x), x.names || [])
    || screen.organisation(input(x), '') || screen.authorInFrame(input(x)) || screen.originalRefusal(x) || (typeof screen.accountRefusal(x, accounts) === 'string')
    || screen.madeFor(input(x)) || screen.externalRefusal(x));
  const refused = Object.values(records.refused);
  assert.equal(refused.length, 26);
  for (const x of refused) {
    assert.ok(!credits['r/' + x.artist_id + '.jpg'] && !fs.existsSync(path.join(root, 'gui/public/img/r', x.artist_id + '.jpg')), x.artist_id + ' has no portrait');
    assert.ok(byRule(x) || rejected[x.title], x.artist_id + ' is refused by a rule or on review');
  }
  assert.deepEqual([refused.filter(byRule).length, refused.filter(x => !byRule(x)).length], [14, 12]);
  for (const id of ['art-7ca99f66', 'art-de1d37ff', 'art-f7441bc7', 'art-2a0c2547', 'art-a78c3acd', 'art-c25a7200', 'art-f0d4005f', 'art-45655af1', 'art-04bb4a12', 'art-d648c6f7', 'art-e68f711c', 'art-60530915',
    'art-5a42040d', 'art-45994334'])
    assert.ok(byRule(refused.find(x => x.artist_id === id)), id + ' is refused by a rule');
  // US government documentary photographs of public events stay (public domain; not the artist's publicity).
  for (const id of ['art-650e7db6', 'art-b779262a', 'art-d8c85c0e']) assert.ok(credits['r/' + id + '.jpg'], id + ' keeps its portrait');
  // Crops made in place, viewed: Springsteen (an interviewer), Randy Travis (the band) and Dustin Lynch (a newspaper's mark)
  // are refused on review; every shipped one was kept on viewing.
  for (const id of ['art-70248960', 'art-09b697e3', 'art-64f8c7a9']) assert.ok(!byRule(refused.find(x => x.artist_id === id)) && rejected[refused.find(x => x.artist_id === id).title], id + ' is refused on review');
  const verdicts = require('../dev/pictures/versions.json').viewed;
  for (const x of Object.values(records.pictures).filter(x => x.in_place)) assert.equal(verdicts[x.title + ' @ ' + x.in_place.at]?.outcome, 'kept', x.artist_id + ' earlier version kept on viewing');
  // The widest frame at the cited source: every shipped portrait that cites one has a row that keeps it (Flickr photos gone or
  // private with their passed licence review); Keny Arkana, whose Flickr frame shows a second main figure, is refused on
  // review; The Tallest Man On Earth (backing players at the edge) is kept.
  const sourceRows = require('../dev/pictures/sources.json').portraits;
  for (const x of Object.values(records.pictures).filter(x => x.source_urls.length)) {
    const r = screen.sourceRow(x, sourceRows);
    assert.ok(r.row && !r.problem && !r.refused && ['keep', 'unreachable'].includes(r.row.verdict), x.artist_id + ' has a row that keeps it');
    if (r.row.layer === 'L3') assert.match(r.row.licence_review.evidence, /\S/, x.artist_id + ' records its licence review');
  }
  const keny = refused.find(x => x.artist_id === 'art-f97c4058');
  assert.ok(keny && rejected[keny.title] && !byRule(keny) && screen.sourceRow(keny, sourceRows).refused, 'Keny Arkana is refused on review, held by its source row');
  assert.ok(credits['r/art-7e35659f.jpg'] && sourceRows['art-7e35659f'].verdict === 'keep', 'The Tallest Man On Earth keeps its portrait');
});

test('extreme values: every tool that takes a date, time, number or offset answers 0, negatives, 2^53 and years 0001 and 9999 with invalid_arguments, a valid result or a Tidepool refusal, never a handler failure', () => {
  // Core refuses a value outside the input schema with invalid_arguments before any handler runs; a value inside it reaches
  // the handler, which must return a result its output schema accepts or refuse with one of Tidepool's codes. A handler that
  // throws anything else (a RangeError, a TypeError) is Core's internal_error, "App handler failed".
  const tools = require('../tools.json'), dir = path.resolve(__dirname, '..');
  const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, dir)])), output = new Map(tools.map(t => [t.name, compile(t.outputSchema, dir)]));
  const CODES = new Set(['invalid_arguments', 'invalid_position', 'not_found', 'forbidden', 'unavailable', 'list_version_mismatch', 'storage_full', 'payment_due', 'not_collaborator', 'offline_check_overdue']);
  const BIG = 2 ** 53, NUMBERS = [0, -1, -BIG, BIG], DATES = ['0001-01-01', '9999-12-31', '0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z', '0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59.999-12:00'];
  const me = 'mem-priya', v = {epoch: 1, revision: 0};
  const write = args => ({expected_version: v, request_id: 'x-1', ...args});
  const set = (o, p, x) => { const c = structuredClone(o); let t = c; const k = p.split('.'); for (const s of k.slice(0, -1)) t = t[s]; t[k.at(-1)] = x; return c; };
  const MATRIX = [
    ['tidepool.catalog.search', {query: 'a'}, ['limit', 'offset'], NUMBERS],
    ['tidepool.shows.get_episodes', {show_id: 'show-fieldnotes'}, ['limit', 'offset'], NUMBERS],
    ['tidepool.history.list', {id: me}, ['limit', 'offset'], NUMBERS],
    ['tidepool.history.list', {id: me}, ['since', 'until'], DATES],
    ['tidepool.notifications.list', {id: me}, ['limit', 'offset'], NUMBERS],
    ['tidepool.progress.set', write({id: me, episode_id: 'ep-fieldnotes-112', state: 'in_progress', position_s: 60}), ['position_s', 'expected_version.epoch', 'expected_version.revision'], [...NUMBERS, 86400]],
    ['tidepool.follows.add', write({id: me, show_id: 'show-staticsignal'}), ['auto_download_count', 'auto_delete_days'], NUMBERS],
    ['tidepool.follows.update_settings', write({id: me, show_id: 'show-fieldnotes', patch: {auto_download_count: 1}}), ['patch.auto_download_count', 'patch.auto_delete_days'], NUMBERS],
    ['tidepool.upnext.set', write({id: me, episode_ids: [], expected_list_version: 1}), ['expected_list_version'], NUMBERS],
    ['tidepool.playlists.update_tracks', write({id: me, playlist_id: 'pl-priya-focus', operations: [{op: 'move', track_id: 'tr-lowtide-01', position: 2}]}), ['operations.0.position', 'expected_track_version'], [...NUMBERS, 500]],
  ];
  const outcomes = {};
  for (const [name, base, fields, values] of MATRIX) for (const field of fields) for (const x of values) {
    const f = fixture({logging: false}), args = set(base, field, x), key = name.replace('tidepool.', '') + ' ' + field + '=' + x;
    if (!input.get(name)(args)) { outcomes[key] = 'invalid_arguments'; continue; }
    try {
      const out = plugin.handleTool(f.ctx, f.data, name, structuredClone(args));
      const tool = tools.find(t => t.name === name);
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'tidepool', version: v}), key + ': the result matches the output schema');
      outcomes[key] = tool.read_only ? 'ok' : 'committed';
    } catch (error) {
      assert.ok(typeof error.code === 'string' && CODES.has(error.code), key + ': a Tidepool refusal, not a handler failure (' + error.name + ': ' + error.message + ')');
      outcomes[key] = error.code;
    }
  }
  // Every negative and 2^53 limit or offset, and every date without a time, is refused by the schema; the ends of time are
  // read as valid ranges (an empty list past either end), and an offset past the end is an empty page.
  for (const [k, o] of Object.entries(outcomes)) if (/=(-1|-9007199254740992|9007199254740992)$/.test(k) && !/expected_version|expected_list_version|expected_track_version/.test(k)) assert.equal(o, 'invalid_arguments', k);
  for (const d of ['0001-01-01', '9999-12-31']) for (const p of ['since', 'until']) assert.equal(outcomes['history.list ' + p + '=' + d], 'invalid_arguments');
  const f = fixture({logging: false}), all = f.call('tidepool.history.list', {id: me, limit: 1}).total;
  assert.ok(all > 0);
  assert.equal(f.call('tidepool.history.list', {id: me, since: '0001-01-01T00:00:00Z', limit: 1}).total, all, 'since the year 1: the whole history');
  assert.equal(f.call('tidepool.history.list', {id: me, until: '0001-01-01T00:00:00Z'}).total, 0, 'until the year 1: an empty list');
  assert.equal(f.call('tidepool.history.list', {id: me, since: '9999-12-31T23:59:59Z'}).total, 0, 'since the year 9999: an empty list');
  assert.equal(f.call('tidepool.history.list', {id: me, until: '9999-12-31T23:59:59.999-12:00', limit: 1}).total, all, 'until the year 9999: the whole history');
  assert.deepEqual(f.call('tidepool.history.list', {id: me, offset: 100000}).sessions, [], 'an offset past the end: an empty page');
  assert.equal(outcomes['progress.set position_s=0'], 'invalid_position');
  assert.equal(outcomes['progress.set position_s=86400'], 'invalid_position');
  assert.equal(outcomes['upnext.set expected_list_version=9007199254740992'], 'list_version_mismatch');
  assert.equal(outcomes['playlists.update_tracks expected_track_version=9007199254740992'], 'list_version_mismatch');
  assert.equal(Object.keys(outcomes).length, 89);
  assert.ok(!Object.values(outcomes).includes('internal_error'));
  // The clock at the far end: Infra may move it to the last instant a date-time can name (env.advance_time takes any). Every
  // read then returns a result its output schema accepts: the billing period that would end in the year 10000 ends at
  // the last instant of 9999 (clamped). Before 2026-12-16 family.get and plan.preview_change threw a RangeError there.
  const READS = [['tidepool.family.get', {}], ['tidepool.members.list', {}], ['tidepool.catalog.search', {query: 'a'}], ['tidepool.catalog.get_item', {item_id: 'show-fieldnotes'}],
    ['tidepool.shows.get_episodes', {show_id: 'show-fieldnotes'}], ['tidepool.playlists.get', {id: me, playlist_id: 'pl-priya-focus'}],
    ...['individual', 'duo', 'family'].map(p => ['tidepool.plan.preview_change', {plan_id: p}]),
    ...['devices', 'history', 'progress', 'follows', 'upnext', 'downloads', 'library', 'playlists', 'notifications'].map(n => ['tidepool.' + n + (n === 'progress' || n === 'upnext' ? '.get' : '.list'), {id: me}])];
  assert.equal(new Set(READS.map(r => r[0])).size, tools.filter(t => t.read_only).length, 'every read tool');
  for (const now of ['9999-12-31T23:59:59Z', '9999-12-31T23:59:59.999-12:00', '9999-12-31T23:59:59+14:00']) {
    const late = fixture({logging: false, virtual_now: now});
    for (const [name, args] of READS) late.call(name, args);   // the harness checks each result against the output schema
    const fam = late.call('tidepool.family.get', {});
    assert.ok(Date.parse(fam.billing.period_end) >= Date.parse(fam.billing.period_start) && /^9999-12-31T23:59:59\.999/.test(fam.billing.period_end), now + ': the last period ends at the last instant of 9999 (' + fam.billing.period_end + ')');
    // Nothing downloads to a device more than 30 days past its check-in: at the far end the phone checks in first, then the
    // download's completion time (a minute past the last instant) is still answered.
    assert.throws(() => late.call('tidepool.downloads.add', {id: me, device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-112'}), e => e.code === 'offline_check_overdue', now);
    late.event(event('priya-phone-checkin', {event_id: 'far-checkin', at: now}));
    late.call('tidepool.downloads.add', {id: me, device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-112'});
  }
});

test('the importer names its contact URL in the User-Agent only to MusicBrainz, Wikimedia and the podcast feeds it reads, and a generic User-Agent elsewhere (Hacker Public Radio\'s episode pages included), hop by hop through redirects', async () => {
  const {userAgentFor, fetchFollowing, GENERIC_UA} = require('../dev/import-real-catalog.cjs');
  const contact = 'https://github.com/byshail', named = GENERIC_UA + ' (+' + contact + ')';
  for (const u of ['https://musicbrainz.org/ws/2/release?release-group=x', 'https://query.wikidata.org/sparql?format=json', 'https://www.wikidata.org/w/api.php', 'https://en.wikipedia.org/w/api.php',
    'https://www.nasa.gov/feeds/podcasts/curious-universe', 'https://feeds.megaphone.fm/nationalaeronauticsandspaceadministration', 'https://hackerpublicradio.org/hpr_total_ogg_rss.php', 'https://MusicBrainz.org/ws/2/'])
    assert.equal(userAgentFor(u, contact), named, u);
  for (const u of ['https://www.spotify.com/us/premium/', 'https://rss.wbur.org/onpoint/podcast', 'https://www.wbur.org/', 'https://www.archives.gov/robots.txt', 'https://feeds.npr.org/510325/podcast.xml',
    'https://musicbrainz.org.example.net/', 'https://evil-musicbrainz.org/', 'https://commons.wikimedia.org/w/api.php', 'http://127.0.0.1:8900/',
    'https://hackerpublicradio.org/eps/hpr4728/index.html', 'https://hackerpublicradio.org/about.html', 'https://hackerpublicradio.org/hpr_mp3_rss.php', 'https://www.nasa.gov/podcasts/'])
    assert.equal(userAgentFor(u, contact), GENERIC_UA, u);
  assert.equal(userAgentFor('https://musicbrainz.org/ws/2/', undefined), GENERIC_UA, 'no contact set: the generic User-Agent');
  // A redirect is followed one hop at a time: each hop's address decides (NASA's feed to megaphone.fm keeps the contact; a
  // Hacker Public Radio episode page never has it, nor does the host its link may lead to).
  const seen = [], ROUTES = {'https://www.nasa.gov/feeds/podcasts/x': 'https://feeds.megaphone.fm/y', 'https://hackerpublicradio.org/eps/1': 'https://www.spotify.com/z'};
  const fake = async (url, init) => {
    seen.push([new URL(url).hostname, init.headers['User-Agent'], init.redirect]);
    const to = ROUTES[url];
    return {status: to ? 302 : 200, headers: {get: k => (k.toLowerCase() === 'location' ? to || null : null)}};
  };
  const nasa = await fetchFollowing('https://www.nasa.gov/feeds/podcasts/x', '*/*', contact, fake), hpr = await fetchFollowing('https://hackerpublicradio.org/eps/1', '*/*', contact, fake);
  assert.deepEqual(seen, [['www.nasa.gov', named, 'manual'], ['feeds.megaphone.fm', named, 'manual'], ['hackerpublicradio.org', GENERIC_UA, 'manual'], ['www.spotify.com', GENERIC_UA, 'manual']]);
  assert.deepEqual([nasa.final, hpr.final], ['https://feeds.megaphone.fm/y', 'https://www.spotify.com/z']);
  // The picture scripts name the contact only to Wikimedia Commons and Wikidata (their own fetches); nothing else in dev/ fetches.
  for (const file of fs.readdirSync(path.join(root, 'dev'), {recursive: true}).filter(f => /\.cjs$/.test(f))) {
    const src = fs.readFileSync(path.join(root, 'dev', file), 'utf8');
    if (/\bfetch\(|https?\.get\(|https?\.request\(/.test(src)) assert.ok(['import-real-catalog.cjs', 'collect-pictures.cjs', path.join('pictures', 'originals.cjs')].includes(file), file + ' fetches');
  }
});

test('create, delete and create again at one unchanged instant: every cycle works, IDs never collide, and no answer is a seed or internal code', () => {
  // The page's sandbox clock does not move, so a person can undo and redo the same thing at one virtual instant. Every
  // cycle Tidepool offers is run three times over at the fixture's clock; the harness checks the input and output schemas
  // and validates the whole seed after every call, so an ID collision or an overlapping record would fail here.
  const me = 'mem-priya', clock = require('../fixtures/clock.json').initial_time;
  const answer = (f, person, response, n) => f.event({event_id: 'answer-' + person + '-' + n, at: f.ctx.virtual_now, operation: 'family.invite_response', payload: {invitee_person_id: person, response}});
  const cycles = {
    'follow, unfollow, follow (a new show)': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.follows.add', {id: me, show_id: 'show-staticsignal'}); f.call('tidepool.follows.remove', {id: me, show_id: 'show-staticsignal'}); } f.call('tidepool.follows.add', {id: me, show_id: 'show-staticsignal'}); return f.call('tidepool.follows.list', {id: me}).follows.filter(x => x.show_id === 'show-staticsignal').length === 1; },
    'unfollow, follow (a seeded follow)': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.follows.remove', {id: me, show_id: 'show-fieldnotes'}); f.call('tidepool.follows.add', {id: me, show_id: 'show-fieldnotes'}); } return f.call('tidepool.follows.list', {id: me}).follows.some(x => x.show_id === 'show-fieldnotes'); },
    'save, unsave, save (an album and a song)': f => { for (const [t, id] of [['album', 'alb-juno-1'], ['track', 'tr-juno-01']]) for (let i = 0; i < 3; i++) { f.call('tidepool.library.save', {id: me, item_type: t, item_id: id}); f.call('tidepool.library.unsave', {id: me, item_type: t, item_id: id}); } f.call('tidepool.library.save', {id: me, item_type: 'album', item_id: 'alb-juno-1'}); return f.call('tidepool.library.list', {id: me, item_type: 'album'}).items.some(x => x.item_id === 'alb-juno-1'); },
    'download, remove, download (the same episode to the same device)': f => { const ids = []; for (let i = 0; i < 3; i++) { const d = f.call('tidepool.downloads.add', {id: me, device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-112'}); ids.push(d.download_id); if (i < 2) f.call('tidepool.downloads.remove', {id: me, download_id: d.download_id}); } return new Set(ids).size === 3; },
    'create a playlist with the same name again': f => { const ids = [0, 1, 2].map(() => f.call('tidepool.playlists.create', {id: me, name: 'Rainy day', visibility: 'private'}).playlist_id); return new Set(ids).size === 3 && f.call('tidepool.playlists.list', {id: me}).playlists.filter(p => p.name === 'Rainy day').length === 3; },
    'add, remove, add a song in a playlist': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.playlists.update_tracks', {id: me, playlist_id: 'pl-priya-focus', operations: [{op: 'add', track_id: 'tr-juno-01'}]}); f.call('tidepool.playlists.update_tracks', {id: me, playlist_id: 'pl-priya-focus', operations: [{op: 'remove', track_id: 'tr-juno-01'}]}); } f.call('tidepool.playlists.update_tracks', {id: me, playlist_id: 'pl-priya-focus', operations: [{op: 'add', track_id: 'tr-juno-01'}]}); return f.call('tidepool.playlists.get', {id: me, playlist_id: 'pl-priya-focus'}).playlist.tracks.filter(t => t.track_id === 'tr-juno-01').length === 1; },
    'queue, clear, queue (Up Next)': f => { let v = f.call('tidepool.upnext.get', {id: me}).list_version; for (let i = 0; i < 3; i++) { v = f.call('tidepool.upnext.set', {id: me, episode_ids: ['ep-fieldnotes-112'], expected_list_version: v}).list_version; v = f.call('tidepool.upnext.set', {id: me, episode_ids: [], expected_list_version: v}).list_version; } return true; },
    'played, unplayed, played': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.progress.set', {id: me, episode_id: 'ep-fieldnotes-112', state: 'played'}); f.call('tidepool.progress.set', {id: me, episode_id: 'ep-fieldnotes-112', state: 'unplayed'}); } return true; },
    'filter on, off, on': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.filters.update', {id: 'mem-kai', patch: {explicit_filter: false}}); f.call('tidepool.filters.update', {id: 'mem-kai', patch: {explicit_filter: true}}); } return true; },
    'invite, declined, invite again': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.members.invite', {id: 'person-ana'}); answer(f, 'person-ana', 'declined', i); } f.call('tidepool.members.invite', {id: 'person-ana'}); return f.call('tidepool.family.get', {}).invitations.some(x => x.person_id === 'person-ana'); },
    'invite, accepted, remove, invite again, accepted': f => { for (let i = 0; i < 3; i++) { f.call('tidepool.members.invite', {id: 'person-ana'}); answer(f, 'person-ana', 'accepted', i); f.call('tidepool.members.remove', {id: f.data.members.find(m => m.person_id === 'person-ana').member_id}); } return f.data.members.filter(m => m.person_id === 'person-ana').length === 1; },
    'schedule a downgrade, revoke it, schedule it again': f => { for (const m of ['mem-kai', 'mem-noor', 'mem-sam']) f.call('tidepool.members.remove', {id: m}); for (let i = 0; i < 3; i++) { f.call('tidepool.plan.confirm_change', {id: me, plan_id: 'duo'}); f.call('tidepool.plan.revoke_change', {id: me}); } return f.call('tidepool.plan.confirm_change', {id: me, plan_id: 'duo'}).change === 'downgrade'; },
  };
  for (const [name, run] of Object.entries(cycles)) {
    const f = fixture({logging: false});
    let ok;
    try { ok = run(f); } catch (error) { assert.fail(name + ': ' + (error.code || error.name) + ' ' + error.message); }
    assert.ok(ok, name);
    assert.equal(f.ctx.virtual_now, clock, name + ': at one unchanged instant');
  }
});

test('no episode label repeats within a show, a season goes with a number, and real shows carry their feed\'s own text', () => {
  const evaluation = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/evaluation/seed.json'), 'utf8'));
  const label = e => e.number == null ? '' : e.season != null ? 'S' + e.season + ' E' + e.number : 'Episode ' + e.number;
  const REAL = ['show-fieldnotes', 'show-harborhours', 'show-lanternledger', 'show-staticsignal'];
  for (const [name, seed] of [['fixture', minimal], ['evaluation', evaluation]]) {
    for (const show of seed.shows) {
      const labels = seed.episodes.filter(e => e.show_id === show.show_id).map(label).filter(Boolean);
      const repeated = labels.filter((l, i) => labels.indexOf(l) !== i);
      assert.deepEqual(repeated, [], name + ' ' + show.show_id + ' repeats ' + repeated.join(', '));
    }
    assert.ok(seed.episodes.every(e => e.season == null || e.number != null), name + ': a season without a number');
    // Only NASA's Curious Universe numbers its episodes within seasons.
    assert.deepEqual([...new Set(seed.episodes.filter(e => e.season != null).map(e => e.show_id))], ['show-harborhours'], name + ': seasons');
    for (const id of REAL) {
      const show = seed.shows.find(s => s.show_id === id), eps = seed.episodes.filter(e => e.show_id === id);
      assert.ok(show.description.length > 40 && !/, published by /.test(show.description), name + ' ' + id + ': the feed\'s own description');
      assert.ok(eps.every(e => !/^Episode \d+ of |, published [A-Z][a-z]{2} \d+, \d{4}; \d+ minutes\.$/.test(e.notes)), name + ' ' + id + ': no notes line built from facts');
      assert.ok(eps.every(e => !/<\/?[a-z][^>]*>|&[a-z]+;|https?:\/\/|www\.|[\w.+-]+@[\w-]+\.\w/i.test(e.notes + ' ' + show.description)), name + ' ' + id + ': plain text without links or addresses');
    }
    assert.ok(seed.episodes.filter(e => e.show_id === 'show-staticsignal').every(e => e.host), name + ': every Hacker Public Radio episode names its host');
  }
  // The credits file names each real show's feed, statement and licence, as dev/text-credits.cjs builds them from data/real.
  const texts = require('../gui/public/img/credits.json').texts;
  assert.deepEqual(texts, require('../dev/text-credits.cjs').textCredits());
  assert.deepEqual(Object.keys(texts), REAL);
  assert.equal(texts['show-staticsignal'].licence, 'CC BY-SA 4.0');
  assert.ok(['show-fieldnotes', 'show-harborhours', 'show-lanternledger'].every(id => texts[id].licence === 'Public domain in the United States' && /^NASA/.test(texts[id].statement)));
});

test('the page shows feed text without Markdown marks: nine notes change, four of them only in their list marks, and every other note and description shows as written', () => {
  const source = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8').match(/function plainText\(text\) \{[\s\S]*?\n\}/);
  assert.ok(source, 'gui/src/app.js has plainText()');
  const plain = new Function(source[0] + '; return plainText;')(), evaluation = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/evaluation/seed.json'), 'utf8'));
  const marked = ['ep-staticsignal-035', 'ep-staticsignal-037', 'ep-staticsignal-050', 'ep-staticsignal-091'];
  // The lists of four episodes on programmable logic controls (HPR4718, HPR4728, HPR4768, HPR4778) and how many points each has.
  const LISTS = {'ep-staticsignal-174': 9, 'ep-staticsignal-184': 10, 'ep-staticsignal-224': 4, 'ep-staticsignal-234': 8};
  for (const [name, seed, ids] of [['fixture', minimal, marked], ['task data', solo, marked], ['evaluation', evaluation, [...marked, 'ep-staticsignal-hpr4366']]]) {
    const texts = [...seed.episodes.map(e => [e.episode_id, e.notes]), ...seed.shows.map(s => [s.show_id, s.description])];
    assert.deepEqual(texts.filter(([, t]) => plain(t) !== t).map(([id]) => id).sort(), [...ids, ...Object.keys(LISTS).filter(id => texts.some(([x]) => x === id))].sort(), name);
    for (const [id, t] of texts) if (LISTS[id]) {
      assert.equal(plain(t).split(' • ').length - 1, LISTS[id], name + ' ' + id);
      assert.equal(plain(t).replaceAll(' • ', ' * '), t, name + ' ' + id + ': only the list marks change');
    }
    // Every star still shown is no list mark: a crontab line's, "marked *" and one lone "* " before an aside.
    assert.deepEqual(texts.filter(([, t]) => /(^|\s)\*(\s|$)/.test(plain(t))).map(([id]) => id).sort(),
      ['ep-staticsignal-023', 'ep-staticsignal-207', 'ep-staticsignal-hpr4287', 'ep-staticsignal-hpr4356'].filter(id => texts.some(([x]) => x === id)), name + ': stars as written');
    assert.ok(texts.every(([, t]) => ['-', '='].every(c => plain(t).split(c.repeat(4)).length === t.split(c.repeat(4)).length)), name + ': rows of dashes and equals signs as written');
    assert.ok(texts.every(([, t]) => plain(plain(t)) === plain(t)), name + ': nothing left to drop');
  }
  // Real content stays: a command run in backticks, numbers, comments, a name, globs and pointers, and an escaped entity name.
  for (const t of ['wget `curl RSS_FEED | head -1`. Then `ls -l`.', 'Shower # 2', '# a comment', 'Rho`n and Rho`n', 'grep \'https*://[^"]*FILE\' *.txt', 'char *a, *b; a * b * c', 'snake_case __init__', 'with ~200 people, cd ~/x', 'fish &ampersand', 'a hack:-) or:-.', '0 1 * * * /usr/bin/x', 'one aside * Only this', 'A * B * C'.toLowerCase()])
    assert.equal(plain(t), t);
  assert.equal(plain('```\n*p = 1; # x\n``` and **bold**, *soft* AT&amp;T &amp; more'), '*p = 1; # x and bold, soft AT&T & more');
});

test('no session, play, save, download or playlist entry uses a release before its release day (the moved halcyon and kestrel parts included)', () => {
  for (const [name, seed] of [['fixture', minimal], ['evaluation', JSON.parse(fs.readFileSync(path.join(__dirname, '../data/evaluation/seed.json'), 'utf8'))], ['task data', solo]]) {
    const albums = new Map(seed.albums.map(a => [a.album_id, a])), tracks = new Map(seed.tracks.map(t => [t.track_id, t]));
    const released = id => (albums.get(id) || albums.get(tracks.get(id)?.album_id))?.released;
    const uses = [...seed.sessions.filter(s => s.item_type === 'track').map(s => [s.item_id, s.started_at]), ...seed.plays.map(p => [p.track_id, p.last_played_at]),
      ...seed.library.map(l => [l.item_id, l.saved_at]), ...seed.downloads.filter(d => d.item_type !== 'episode').map(d => [d.item_id, d.requested_at]),
      ...seed.playlists.flatMap(p => p.tracks.map(t => [t.track_id, t.added_at]))];
    const early = uses.filter(([id, at]) => released(id) && at.slice(0, 10) < released(id));
    assert.deepEqual(early, [], name + ': used before release');
    if (name !== 'task data') assert.ok(uses.some(([id]) => /^(tr|alb)-(halcyon|kestrel)-/.test(id)), name + ': the moved parts are used');
  }
  assert.deepEqual(minimal.albums.filter(a => /^alb-(halcyon|kestrel)-/.test(a.album_id)).map(a => [a.album_id, a.title, a.released]),
    [['alb-halcyon-1', 'Fragments', '2022-01-14'], ['alb-halcyon-2', 'Distance in Static', '2026-09-11'], ['alb-kestrel-1', 'The Art of Loving', '2025-09-26']]);
});
