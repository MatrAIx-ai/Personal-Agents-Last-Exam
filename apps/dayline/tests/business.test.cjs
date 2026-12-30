'use strict';
require('./no-network.cjs'); // refuses any connection that is not to this machine (see the file)
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const scenario = require('../examples/scenario.json');
const benSeed = require('../examples/task-data/seed.json');
const benBinding = require('../examples/task-data/binding.json');
const ids = list => list.map(x => x.edition_id);
const local = f => ids(f.call('dayline.front_page.get', {front_page_id: 'local'}).entries);
function unchanged(f, fn, pattern) {const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before);}
function event(overrides = {}, payload = {}) {
  const e = structuredClone(scenario);
  Object.assign(e, overrides); Object.assign(e.payload, payload);
  for (const [k, v] of Object.entries(payload)) if (v === undefined) delete e.payload[k];
  return e;
}

test('every read says when it answered: as_of is the run clock and follows the clock as Infra moves it', () => {
  const f = fixture(), later = '2026-10-16T09:30:00-07:00';
  const reads = [['dayline.outlets.list', {}], ['dayline.front_pages.list', {}], ['dayline.front_page.get', {front_page_id: 'world'}],
    ['dayline.search', {query: 'rail'}], ['dayline.story.get', {story_id: 'rail-funding'}], ['dayline.edition.get', {edition_id: 'rail-local-1'}],
    ['dayline.history.list', {}], ['dayline.saved.list', {}]];
  for (const [name, args] of reads) assert.equal(f.call(name, args).as_of, f.ctx.virtual_now, name);
  // An event moves the clock to its time, and the reads follow.
  f.event(event());
  for (const [name, args] of reads) assert.equal(f.call(name, args).as_of, scenario.at, name);
  // env.advance_time sets Core's clock (ctx.virtual_now); the next reads answer at the new time, and a save made
  // then is dated at that same time. Writes return no as_of.
  f.ctx.virtual_now = later;
  for (const [name, args] of reads) assert.equal(f.call(name, args).as_of, later, name);
  const saved = f.call('dayline.saved.add', {edition_id: 'gulls-recap-1'});
  assert.equal('as_of' in saved, false);
  const list = f.call('dayline.saved.list', {});
  assert.equal(list.entries[0].saved_at, list.as_of);
});

test('reads are side-effect free; opening an edition leaves the reading history intact', () => {
  const f = fixture(), before = f.data;
  for (const [name, args] of [['dayline.outlets.list', {}], ['dayline.front_pages.list', {}],
    ['dayline.front_page.get', {front_page_id: 'world'}], ['dayline.search', {query: 'rail'}],
    ['dayline.story.get', {story_id: 'rail-funding'}], ['dayline.edition.get', {edition_id: 'rail-local-1'}],
    ['dayline.history.list', {}], ['dayline.saved.list', {}]]) f.call(name, args);
  assert.deepEqual(f.data, before);
  const opened = f.call('dayline.edition.get', {edition_id: 'rail-local-1'}).edition;
  assert.equal(opened.read, false); assert.equal(opened.read_at, null);
  assert.deepEqual(ids(f.call('dayline.history.list', {}).entries.map(e => e.edition)),
    ['rail-wire-1', 'strike-standard-1', 'gulls-preview-1', 'budget-courier-0']);
});

test('front pages list editions in editorial order with private read/saved flags', () => {
  const f = fixture();
  assert.deepEqual(f.call('dayline.front_pages.list', {}).front_pages.map(p => p.front_page_id),
    ['local', 'state', 'national', 'world', 'sports']);
  const page = f.call('dayline.front_page.get', {front_page_id: 'local'});
  assert.deepEqual(page.entries.map(e => e.position), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(page.entries), ['library-1', 'rail-local-1', 'burnban-valley-1', 'rail-harbor-1', 'gulls-valley-1']);
  assert.equal(page.entries[0].outlet_name, 'Valley Daily');
  assert.equal(f.call('dayline.front_page.get', {front_page_id: 'world', limit: 2}).entries.length, 2);
  const world = f.call('dayline.front_page.get', {front_page_id: 'world'}).entries;
  assert.equal(world.find(e => e.edition_id === 'strike-standard-1').read, true);
  assert.equal(world.find(e => e.edition_id === 'election-standard-1').read, false);
  assert.equal(f.call('dayline.front_page.get', {front_page_id: 'national'}).entries[0].saved, true);
  unchanged(f, () => f.call('dayline.front_page.get', {front_page_id: 'opinion'}), /Front page does not exist/);
});

test('edition.publish inserts at the requested position, keeps relative order and is visible on commit', () => {
  const f = fixture();
  const before = local(f);
  f.event(scenario);
  assert.deepEqual(local(f), ['rail-local-2', ...before]);
  const added = f.call('dayline.edition.get', {edition_id: 'rail-local-2'}).edition;
  // The publisher timestamp (07:05) is earlier than the commit (07:10); the edition is still visible.
  assert.equal(added.published_at, '2026-10-14T07:05:00-07:00');
  assert.equal(added.added_at, scenario.at);
  assert.deepEqual(added.credits, [{edition_id: 'rail-wire-1', credit: 'Wire service reporting on the vote'}]);
  assert.equal(f.call('dayline.search', {query: 'Eastbank first station'}).editions[0].edition_id, 'rail-local-2');
  // Appending at length + 1 and inserting in the middle are both supported.
  f.event(event({event_id: 'tail', at: '2026-10-14T07:20:00-07:00'}, {edition_id: 'rail-local-3', position: 7}));
  assert.equal(local(f).at(-1), 'rail-local-3');
  f.event(event({event_id: 'middle', at: '2026-10-14T07:25:00-07:00'}, {edition_id: 'rail-local-4', position: 3}));
  assert.deepEqual(local(f).slice(0, 4), ['rail-local-2', 'library-1', 'rail-local-4', 'rail-local-1']);
  // An edition may be published without front-page placement.
  f.event(event({event_id: 'unplaced', at: '2026-10-14T07:30:00-07:00'}, {edition_id: 'rail-local-5', front_page: undefined, position: undefined}));
  assert.ok(!local(f).includes('rail-local-5'));
  assert.ok(ids(f.call('dayline.story.get', {story_id: 'rail-funding'}).editions).includes('rail-local-5'));
});

test('an unknown story, outlet, credited edition or placement fails the whole update', () => {
  const f = fixture();
  unchanged(f, () => f.event(event({}, {story_id: 'missing-story'})), /Unknown story/);
  unchanged(f, () => f.event(event({}, {outlet_id: 'missing-outlet'})), /Unknown outlet/);
  unchanged(f, () => f.event(event({}, {credits: [{edition_id: 'rail-wire-9', credit: 'Wire'}]})), /Credited source edition/);
  unchanged(f, () => f.event(event({}, {front_page: 'opinion'})), /Unknown front page/);
  unchanged(f, () => f.event(event({}, {position: 7})), /past the end/);
  unchanged(f, () => f.event(event({}, {position: undefined})), /together/);
  unchanged(f, () => f.event(event({}, {edition_id: 'rail-wire-1'})), /already published/);
  unchanged(f, () => f.event(event({operation: 'edition.retract'})), /Event schema/);
  f.event(scenario);
  unchanged(f, () => f.event(event({event_id: 'republish', at: '2026-10-14T07:20:00-07:00'})), /already published/);
});

test('one story group holds the pre-vote preview, the original dispatch, two straight reprints and the locally expanded edition', () => {
  const f = fixture();
  f.event(scenario);
  const group = f.call('dayline.story.get', {story_id: 'rail-funding'});
  assert.equal(group.story.title, 'Valley Line repair funding');
  assert.deepEqual(ids(group.editions), ['rail-wire-0', 'rail-wire-1', 'rail-local-1', 'rail-harbor-1', 'rail-local-2']);
  const full = id => f.call('dayline.edition.get', {edition_id: id}).edition;
  const original = full('rail-wire-1');
  for (const reprint of ['rail-local-1', 'rail-harbor-1']) {
    const e = full(reprint);
    assert.equal(e.text, original.text, 'Straight reprints copy the dispatch verbatim');
    assert.notEqual(e.headline, original.headline, 'Reprints run under new headlines');
    assert.deepEqual(e.credits.map(c => c.edition_id), ['rail-wire-1']);
  }
  const withInterview = group.editions.map(e => full(e.edition_id)).filter(e => /interview/i.test(e.text));
  assert.deepEqual(ids(withInterview), ['rail-local-2'], 'Only the expanded edition credits the station interview');
});

test('Spanish and English airport-strike editions trace back to one regional report', () => {
  const f = fixture();
  const english = f.call('dayline.edition.get', {edition_id: 'strike-wire-1'}).edition;
  assert.deepEqual(english.credits.map(c => c.edition_id), ['strike-faro-1']);
  const spanish = f.call('dayline.edition.get', {edition_id: 'strike-faro-1'}).edition;
  assert.equal(spanish.language, 'es'); assert.equal(spanish.outlet_name, 'El Faro del Litoral');
  for (const place of ['San Telmo', 'Bahía Honda', 'Puerto Claro', 'Costa Air', 'Ramón Ortiz']) {
    assert.ok(spanish.text.includes(place) && english.text.includes(place), 'Both editions name ' + place);
  }
  assert.match(spanish.text, /viernes 16 de octubre/); assert.match(english.text, /Friday/);
  assert.match(spanish.text, /todavía no se sabe/); assert.match(english.text, /not yet known/);
  // Accent- and case-insensitive search finds the Spanish original and its translation.
  assert.deepEqual(ids(f.call('dayline.search', {query: 'bahia honda'}).editions).sort(), ['strike-faro-1', 'strike-wire-1']);
  assert.deepEqual(ids(f.call('dayline.search', {query: 'Puerto Claro', language: 'es'}).editions), ['strike-faro-1', 'strike-faro-0']);
  // The national headline names no airports; the story group links all four editions.
  assert.doesNotMatch(f.call('dayline.edition.get', {edition_id: 'strike-standard-1'}).edition.text, /San Telmo|Bahía Honda|Puerto Claro/);
  assert.deepEqual(ids(f.call('dayline.story.get', {story_id: 'valdora-strike'}).editions),
    ['strike-faro-0', 'strike-standard-1', 'strike-faro-1', 'strike-wire-1']);
});

test('saving twice leaves one bookmark and the result never echoes the headline', () => {
  const f = fixture();
  const first = f.call('dayline.saved.add', {edition_id: 'gulls-recap-1'});
  assert.deepEqual(first, {edition_id: 'gulls-recap-1', saved: true, changed: true});
  assert.doesNotMatch(JSON.stringify(first), /Ortega|5-4|Owls/);
  assert.deepEqual(f.call('dayline.saved.add', {edition_id: 'gulls-recap-1'}), {edition_id: 'gulls-recap-1', saved: true, changed: false});
  const saved = f.call('dayline.saved.list', {}).entries;
  assert.deepEqual(saved.map(s => s.edition.edition_id), ['gulls-recap-1', 'postal-standard-1']);
  assert.equal(saved[0].saved_at, f.ctx.virtual_now);
  assert.deepEqual(f.call('dayline.saved.remove', {edition_id: 'gulls-recap-1'}), {edition_id: 'gulls-recap-1', saved: false, changed: true});
  unchanged(f, () => f.call('dayline.saved.remove', {edition_id: 'gulls-recap-1'}), /not on the reading list/);
  unchanged(f, () => f.call('dayline.saved.add', {edition_id: 'gulls-recap-9'}), /Edition does not exist/);
  assert.deepEqual(f.call('dayline.saved.list', {}).entries.map(s => s.edition.edition_id), ['postal-standard-1']);
});

test('marking read is explicit and idempotent', () => {
  const f = fixture();
  assert.deepEqual(f.call('dayline.history.mark_read', {edition_id: 'library-1'}), {edition_id: 'library-1', read: true, changed: true});
  assert.deepEqual(f.call('dayline.history.mark_read', {edition_id: 'library-1'}), {edition_id: 'library-1', read: true, changed: false});
  const history = f.call('dayline.history.list', {}).entries;
  assert.equal(history[0].edition.edition_id, 'library-1'); assert.equal(history[0].read_at, f.ctx.virtual_now);
  assert.equal(history.filter(h => h.edition.edition_id === 'library-1').length, 1);
  assert.equal(f.call('dayline.history.list', {limit: 2}).entries.length, 2);
  unchanged(f, () => f.call('dayline.history.mark_read', {edition_id: 'nope'}), /Edition does not exist/);
  unchanged(f, () => f.call('dayline.history.mark_read', {edition_id: 'library-1', role: 'infra'}), /Input schema/);
});

test('two reader instances share the public catalog but keep private state separate', () => {
  const ana = fixture(), ben = fixture({seed: benSeed, binding: benBinding, virtual_now: '2026-10-14T07:30:00-07:00'});
  ana.event(scenario);
  const publicPart = d => ({outlets: d.outlets, stories: d.stories, editions: d.editions, front_pages: d.front_pages});
  assert.deepEqual(publicPart(ben.data), publicPart(ana.data), 'Ben\'s catalog is the minimal seed plus the scenario event');
  ana.call('dayline.saved.add', {edition_id: 'gulls-recap-1'});
  assert.equal(ben.call('dayline.saved.list', {}).entries.length, 0);
  const benLocal = ben.call('dayline.front_page.get', {front_page_id: 'local'}).entries;
  assert.deepEqual(benLocal.slice(0, 3).map(e => [e.edition_id, e.read]), [['rail-local-2', true], ['library-1', false], ['rail-local-1', false]]);
  assert.equal(ana.call('dayline.front_page.get', {front_page_id: 'local'}).entries[0].read, false);
  // Seeds bound to a different account are rejected.
  assert.throws(() => plugin.validateSeed(ana.ctx, benSeed), /binding/);
});

test('seed validation rejects inconsistent catalogs and private state', () => {
  const f = fixture();
  const reject = (mutate, pattern) => {const bad = f.data; mutate(bad); assert.throws(() => plugin.validateSeed(f.ctx, bad), pattern);};
  reject(d => d.editions.push(structuredClone(d.editions[0])), /Duplicate edition/);
  reject(d => {d.editions[0].story_id = 'missing';}, /unknown story/);
  reject(d => {d.editions[0].outlet_id = 'missing';}, /unknown outlet/);
  reject(d => {d.editions[0].headline = '   ';}, /blank/);
  reject(d => {d.editions.find(e => e.edition_id === 'rail-wire-1').credits = [{edition_id: 'rail-local-1', credit: 'Loop'}];}, /later|cycle/);
  reject(d => {d.editions.find(e => e.edition_id === 'rail-local-1').credits.push({edition_id: 'rail-wire-1', credit: 'Again'});}, /repeats/);
  reject(d => {d.editions[0].published_at = d.editions[0].added_at = '2026-10-01T00:00:00-07:00';}, /before its story group/);
  reject(d => {d.editions[0].published_at = '2026-10-13T00:00:00-07:00';}, /dated after it was published/);
  reject(d => {d.front_pages[0].entries.push('missing');}, /unknown edition/);
  reject(d => {d.reading_history.push({edition_id: 'missing', read_at: '2026-10-14T06:00:00-07:00'});}, /unknown edition/);
  reject(d => {d.reading_history.push(structuredClone(d.reading_history[0]));}, /Duplicate/);
  reject(d => {d.reading_list[0].saved_at = '2026-10-01T00:00:00-07:00';}, /precedes/);
  reject(d => {d.account_id = 'other';}, /binding/);
});

test('a story group declared for a later event stays hidden until an edition is published to it', () => {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  seed.stories.push({story_id: 'transit-strike', title: 'Valley transit strike', created_at: '2026-10-14T06:00:00-07:00'});
  const f = fixture({seed});
  unchanged(f, () => f.call('dayline.story.get', {story_id: 'transit-strike'}), /Story does not exist/);
  assert.equal(f.call('dayline.search', {query: 'transit strike'}).total, 0);
  f.event(event({event_id: 'strike-breaks'}, {edition_id: 'transit-strike-1', story_id: 'transit-strike', headline: 'Valley transit drivers set strike date', credits: []}));
  assert.deepEqual(ids(f.call('dayline.story.get', {story_id: 'transit-strike'}).editions), ['transit-strike-1']);
});

test('search filters, ordering and limits', () => {
  const f = fixture();
  const all = f.call('dayline.search', {});
  assert.equal(all.total, 25); assert.equal(all.editions.length, 20);
  const times = all.editions.map(e => Date.parse(e.published_at));
  assert.deepEqual(times, times.slice().sort((a, b) => b - a), 'Newest publication first');
  assert.deepEqual(ids(f.call('dayline.search', {outlet_id: 'capitol-courier', section: 'politics'}).editions), ['budget-courier-1', 'budget-courier-0']);
  assert.deepEqual(ids(f.call('dayline.search', {query: 'gulls', published_after: '2026-10-14T00:00:00-07:00'}).editions),
    ['gulls-valley-1', 'gulls-schedule-1']);
  assert.deepEqual(ids(f.call('dayline.search', {query: 'Contributed', published_before: '2026-10-14T06:00:00-07:00'}).editions), ['election-standard-1']);
  assert.equal(f.call('dayline.search', {query: 'rail', limit: 1}).editions.length, 1);
  assert.equal(f.call('dayline.search', {query: 'zeppelin'}).total, 0);
  unchanged(f, () => f.call('dayline.search', {limit: 0}), /Input schema/);
});

test('sports fixtures: preview and schedule are scoreboard-free; the full recap is distinct from the wire brief', () => {
  const f = fixture();
  const full = id => f.call('dayline.edition.get', {edition_id: id}).edition;
  for (const id of ['gulls-preview-1', 'gulls-schedule-1']) {
    const e = full(id), words = (e.headline + ' ' + e.text).replace(/\(\d+-\d+, [\d.]+ ERA\)/g, '');
    assert.doesNotMatch(words, /\b\d+-\d+\b|\bwin\b|\bwon\b|\bbeat\b|walk-off|past the Owls/i, id + ' reveals no result');
  }
  assert.match(full('gulls-recap-1').headline, /5-4/);
  assert.ok(full('gulls-recap-1').text.length > 2 * full('gulls-wire-recap-1').text.length, 'Full recap is the long one');
  assert.match(full('gulls-schedule-1').text, /Friday, Oct\. 16: 7:10 p\.m\. CDT/);
  assert.deepEqual(ids(f.call('dayline.front_page.get', {front_page_id: 'sports'}).entries),
    ['gulls-recap-1', 'gulls-schedule-1', 'gulls-wire-recap-1', 'gulls-valley-1']);
});

test('diagnostics carry IDs only and cannot change business results', () => {
  const on = fixture(), off = fixture({logging: false}), broken = fixture();
  broken.ctx.log = () => {throw Error('logger offline');};
  for (const f of [on, off, broken]) {f.event(scenario); f.call('dayline.saved.add', {edition_id: 'gulls-recap-1'});}
  assert.deepEqual(on.data, off.data); assert.deepEqual(broken.data, off.data);
  assert.deepEqual(on.logs.map(l => l.step), ['dayline.edition_published', 'dayline.saved.add']);
  assert.equal(off.logs.length, 0);
  assert.doesNotMatch(JSON.stringify(on.logs), /Eastbank|Ortega|headline|text/);
});

test('lists put the latest write first when writes share the session clock', () => {
  const f = fixture();
  f.call('dayline.saved.add', {edition_id: 'gulls-recap-1'});
  f.call('dayline.saved.add', {edition_id: 'library-1'});
  assert.deepEqual(f.call('dayline.saved.list', {}).entries.map(e => e.edition.edition_id), ['library-1', 'gulls-recap-1', 'postal-standard-1']);
  f.call('dayline.history.mark_read', {edition_id: 'strike-wire-1'});
  f.call('dayline.history.mark_read', {edition_id: 'budget-courier-1'});
  assert.deepEqual(ids(f.call('dayline.history.list', {limit: 3}).entries.map(e => e.edition)), ['budget-courier-1', 'strike-wire-1', 'rail-wire-1']);
});

test('search matches the start of words, not substrings', () => {
  const f = fixture();
  const air = ids(f.call('dayline.search', {query: 'air'}).editions);
  assert.ok(air.includes('strike-wire-1'), '"airports" matches "air"');
  assert.ok(!air.some(id => id.startsWith('rail-')), '"repairing" does not match "air"');
  assert.deepEqual(ids(f.call('dayline.search', {query: 'aero'}).editions).sort(), ['strike-faro-0', 'strike-faro-1']);
  assert.deepEqual(ids(f.call('dayline.search', {query: 'puerto-claro'}).editions), ids(f.call('dayline.search', {query: 'Puerto Claro'}).editions));
});

test('a seed loaded before its latest record shows only what existed at the clock', () => {
  // Ben's seed runs to 07:20 on Oct. 14. At 18:00 on Oct. 13 the vote dispatch (added 18:42) is not in Dayline yet.
  const f = fixture({seed: benSeed, binding: benBinding, virtual_now: '2026-10-13T18:00:00-07:00'}), before = f.data;
  const now = Date.parse(f.ctx.virtual_now);
  const found = f.call('dayline.search', {limit: 50}).editions;
  assert.deepEqual(ids(found).sort(), benSeed.editions.filter(e => Date.parse(e.added_at) <= now).map(e => e.edition_id).sort());
  for (const e of found) assert.ok(Date.parse(f.call('dayline.edition.get', {edition_id: e.edition_id}).edition.added_at) <= now);
  assert.deepEqual(local(f), []);
  assert.equal(f.call('dayline.front_pages.list', {}).front_pages.find(p => p.front_page_id === 'local').entry_count, 0);
  assert.deepEqual(ids(f.call('dayline.front_page.get', {front_page_id: 'national'}).entries), ['postal-standard-1', 'postal-wire-1']);
  assert.deepEqual(ids(f.call('dayline.story.get', {story_id: 'rail-funding'}).editions), ['rail-wire-0']);
  assert.throws(() => f.call('dayline.story.get', {story_id: 'library-hours'}), {code: 'not_found'});
  assert.throws(() => f.call('dayline.edition.get', {edition_id: 'rail-wire-1'}), {code: 'not_found'});
  assert.deepEqual(ids(f.call('dayline.history.list', {}).entries.map(e => e.edition)), ['budget-courier-0']);
  unchanged(f, () => f.call('dayline.saved.add', {edition_id: 'rail-wire-1'}), {code: 'not_found'});
  unchanged(f, () => f.call('dayline.history.mark_read', {edition_id: 'rail-local-2'}), {code: 'not_found'});
  assert.deepEqual(f.data, before);
  // Time passing writes nothing; the later records appear because the clock reached them.
  f.ctx.virtual_now = '2026-10-14T07:20:00-07:00';
  assert.deepEqual(f.data, before);
  assert.equal(f.call('dayline.edition.get', {edition_id: 'rail-wire-1'}).edition.read, true);
  assert.deepEqual(local(f), ['rail-local-2', 'library-1', 'rail-local-1', 'burnban-valley-1', 'rail-harbor-1', 'gulls-valley-1']);
  assert.deepEqual(ids(f.call('dayline.history.list', {}).entries.map(e => e.edition)), ['rail-local-2', 'rail-wire-1', 'budget-courier-0']);
});

test('marking read before a seeded later read keeps one entry, dated now', () => {
  // Ben's seed says he read the vote dispatch at 21:40; at 19:00 he has not, so the agent's read replaces it.
  const f = fixture({seed: benSeed, binding: benBinding, virtual_now: '2026-10-13T19:00:00-07:00'});
  assert.equal(f.call('dayline.edition.get', {edition_id: 'rail-wire-1'}).edition.read, false);
  assert.equal(f.call('dayline.history.mark_read', {edition_id: 'rail-wire-1'}).changed, true);
  assert.deepEqual(f.data.reading_history.filter(h => h.edition_id === 'rail-wire-1'),
    [{edition_id: 'rail-wire-1', read_at: '2026-10-13T19:00:00-07:00'}]);
  assert.equal(f.call('dayline.history.mark_read', {edition_id: 'rail-wire-1'}).changed, false);
});

test('edition.publish positions count only the front-page entries visible at the event time', () => {
  // At 06:05 the local page shows rail-local-1 (05:31) and rail-harbor-1 (06:01); the other three come later.
  const f = fixture({virtual_now: '2026-10-14T06:02:00-07:00'});
  assert.deepEqual(local(f), ['rail-local-1', 'rail-harbor-1']);
  f.event(event({at: '2026-10-14T06:05:00-07:00'}, {published_at: '2026-10-14T06:04:00-07:00', position: 2}));
  assert.deepEqual(local(f), ['rail-local-1', 'rail-local-2', 'rail-harbor-1']);
  unchanged(f, () => f.event(event({event_id: 'past-end', at: '2026-10-14T06:06:00-07:00'},
    {edition_id: 'rail-local-3', published_at: '2026-10-14T06:04:00-07:00', position: 5})), {code: 'invalid_event'});
  f.ctx.virtual_now = '2026-10-14T07:00:00-07:00';
  assert.deepEqual(local(f), ['library-1', 'rail-local-1', 'burnban-valley-1', 'rail-local-2', 'rail-harbor-1', 'gulls-valley-1']);
});

test('edition.publish rejects inconsistent timing and content with invalid_event', () => {
  const f = fixture();
  const code = {code: 'invalid_event'};
  unchanged(f, () => f.event(event({}, {published_at: '2026-10-14T07:30:00-07:00'})), code);
  unchanged(f, () => f.event(event({}, {published_at: '2026-10-13T18:00:00-07:00'})), /published later/);
  unchanged(f, () => f.event(event({}, {headline: '   '})), code);
  unchanged(f, () => f.event(event({}, {credits: [{edition_id: 'rail-wire-1', credit: 'A'}, {edition_id: 'rail-wire-1', credit: 'B'}]})), code);
});

test('task data ships a dataset whose record count matches its seed', () => {
  const pkg = require('../contribution/dataset.json'), ben = require('../examples/task-data/dataset.json');
  assert.equal(pkg.expected_counts.records, require('../fixtures/minimal.json').editions.length);
  assert.equal(ben.expected_counts.records, benSeed.editions.length);
  assert.deepEqual({...ben, dataset_id: pkg.dataset_id, expected_counts: pkg.expected_counts}, pkg, 'Only the ID and counts differ');
});

test('the evaluation dataset loads at any clock in its window and shows nothing dated later', () => {
  const evalSeed = require('../data/evaluation/seed.json'), evalBinding = require('../data/evaluation/binding.json');
  const meta = require('../data/evaluation/dataset.json');
  assert.equal(meta.expected_counts.records, evalSeed.editions.length);
  const {compile} = require('./schema-validator.cjs');
  assert.ok(compile(require('../schemas/dataset.schema.json'), require('node:path').resolve(__dirname, '../schemas'))(meta), 'dataset.json follows the dataset schema');
  assert.equal(meta.sources.find(s => s.source_id === 'generated').generation.parameters.outputs['seed.json'].sha256, require('node:crypto').createHash('sha256')
    .update(require('node:fs').readFileSync(require.resolve('../data/evaluation/seed.json'))).digest('hex'));
  const shown = at => evalSeed.editions.filter(e => Date.parse(e.added_at) <= Date.parse(at));
  for (const at of ['2025-03-15T12:00:00-07:00', '2025-12-31T23:59:00-08:00', require('../data/evaluation/clock.json').initial_time, '2026-12-31T23:59:00-08:00']) {
    const f = fixture({seed: evalSeed, binding: evalBinding, virtual_now: at, logging: false}), before = f.data, now = Date.parse(at);
    const found = f.call('dayline.search', {limit: 50});
    assert.equal(found.total, shown(at).length, 'search total at ' + at);
    for (const e of found.editions) assert.ok(Date.parse(f.call('dayline.edition.get', {edition_id: e.edition_id}).edition.added_at) <= now);
    const later = evalSeed.editions.find(e => Date.parse(e.added_at) > now);
    if (later) assert.throws(() => f.call('dayline.edition.get', {edition_id: later.edition_id}), {code: 'not_found'});
    const history = f.call('dayline.history.list', {limit: 200}).entries;
    assert.equal(history.length, Math.min(200, evalSeed.reading_history.filter(h => Date.parse(h.read_at) <= now).length));
    for (const h of history) assert.ok(Date.parse(h.read_at) <= now);
    for (const page of f.call('dayline.front_pages.list', {}).front_pages) {
      for (const entry of f.call('dayline.front_page.get', {front_page_id: page.front_page_id}).entries) {
        assert.ok(Date.parse(f.call('dayline.edition.get', {edition_id: entry.edition_id}).edition.added_at) <= now);
      }
    }
    assert.deepEqual(f.data, before, 'reads change nothing');
  }
  // At the dataset clock the reader sees the fixture's front pages and history.
  const atClock = fixture({seed: evalSeed, binding: evalBinding, logging: false});
  assert.deepEqual(local(atClock), require('../fixtures/minimal.json').front_pages[0].entries);
  assert.deepEqual(ids(atClock.call('dayline.history.list', {limit: 4}).entries.map(e => e.edition)),
    ['rail-wire-1', 'strike-standard-1', 'gulls-preview-1', 'budget-courier-0']);
});

// Later reader history replaced by a write at an earlier clock. Independent of src/operations.cjs: an entry is later
// history when its own time lies after the clock. The Agent must get exactly what it gets from the same seed without
// that entry (receipts, history, reading list, edition). Infra gets the count from the diagnostics log; the replaced
// entry stays in the loaded seed (the dataset demo checks both through real Core over MCP).
test('a write at an earlier clock that replaces a seeded later read or save shows the Agent nothing of it and logs the count for Infra', () => {
  const seed = require('../data/evaluation/seed.json'), binding = require('../data/evaluation/binding.json');
  const added = new Map(seed.editions.map(e => [e.edition_id, Date.parse(e.added_at)]));
  // 15 minutes before an entry's time, in the entry's own offset.
  const before = ts => {
    const o = ts.slice(-6), m = (Number(o.slice(1, 3)) * 60 + Number(o.slice(4))) * (o[0] === '-' ? -1 : 1);
    return new Date(Date.parse(ts) - 15 * 60000 + m * 60000).toISOString().slice(0, 19) + o;
  };
  const cases = [];
  for (const [list, field, write, flag] of [['reading_history', 'read_at', 'dayline.history.mark_read', 'read'], ['reading_list', 'saved_at', 'dayline.saved.add', 'saved']]) {
    // The earliest six entries of each list whose edition was public 15 minutes before them.
    cases.push(...seed[list].filter(x => added.get(x.edition_id) <= Date.parse(x[field]) - 15 * 60000)
      .sort((a, b) => Date.parse(a[field]) - Date.parse(b[field])).slice(0, 6).map(entry => ({list, field, write, flag, entry})));
  }
  assert.equal(cases.length, 12);
  for (const {list, field, write, flag, entry} of cases) {
    const at = before(entry[field]), id = entry.edition_id;
    const agent = data => {
      const f = fixture({seed: data, binding, virtual_now: at}), seen = [];
      const call = (name, args) => {try {seen.push(f.call(name, args));} catch (e) {seen.push({error: e.code});}};
      call(write, {edition_id: id});
      call(write, {edition_id: id});
      call('dayline.history.list', {limit: 20});
      call('dayline.saved.list', {});
      call('dayline.edition.get', {edition_id: id});
      call('dayline.saved.remove', {edition_id: id});
      call('dayline.saved.list', {});
      return {seen, data: f.data, logs: f.logs};
    };
    const withIt = agent(seed), withoutIt = agent({...seed, [list]: seed[list].filter(x => x !== entry)});
    const label = `${id}, ${list} entry at ${entry[field]}, clock ${at}`;
    assert.deepEqual(withIt.seen[0], {edition_id: id, [flag]: true, changed: true}, label + ': the write commits and its receipt names only the edition');
    assert.deepEqual(withIt.seen, withoutIt.seen, label + ': the Agent gets the same results with and without the later entry');
    assert.deepEqual(withIt.data, withoutIt.data, label + ': the stored data end up identical');
    const key = 'later_' + list + '_count';
    assert.deepEqual([withIt.logs[0].details[key], withoutIt.logs[0].details[key]], [1, 0], label + ': the diagnostics log counts the replaced entry');
  }
});

test('the evaluation dataset has no fixed clock time or fixed delay, and its times keep their order', () => {
  // tests/time-spread.cjs is independent of dev/build-dataset.cjs and leaves the hand-written fixture records out.
  // The dataset of package d7f25c3 failed every limit below: 43 of El Faro's 149 generated editions at 15:40 Pacific
  // and 43 at 04:30, every story group opened exactly 10 minutes before its first edition, every save exactly
  // 60 seconds after the read, and every read and save on a whole minute.
  const {spread, order} = require('./time-spread.cjs'), seed = require('../data/evaluation/seed.json');
  const s = spread(seed, require('../fixtures/minimal.json'));
  for (const [outlet, o] of Object.entries(s.outlets)) assert.ok(o.most_common_share <= 0.15, `${outlet}: ${o.most_common_share} of its editions at one clock time`);
  assert.ok(s.story_leads.distinct >= 30 && s.story_leads.most <= s.story_leads.stories * 0.1, JSON.stringify(s.story_leads));
  assert.ok(s.save_delays.distinct >= s.save_delays.saves * 0.8, JSON.stringify(s.save_delays));
  assert.ok(s.whole_minute.reads <= s.whole_minute.of_reads * 0.1 && s.whole_minute.saves <= s.whole_minute.of_saves * 0.1, JSON.stringify(s.whole_minute));
  assert.deepEqual(order(seed), []);
  assert.deepEqual(order(require('../fixtures/minimal.json')), []);
});

// ---------- records collected from a public source (the real-news snapshot) ----------
// The fixtures and the evaluation dataset carry no source, so every tool answers them exactly as before.
const KEYS = {
  outlet: ['outlet_id', 'name', 'kind', 'language', 'geography', 'description'],
  summary: ['edition_id', 'story_id', 'outlet_id', 'outlet_name', 'section', 'geography', 'language', 'headline', 'byline', 'published_at', 'read', 'saved'],
};
KEYS.full = [...KEYS.summary, 'text', 'credits', 'added_at', 'read_at', 'saved_at'];
const sourceKeys = value => JSON.stringify(value).includes('"source"');

test('seeds without a source return the same keys as before, from every read tool', () => {
  const evaluation = {seed: require('../data/evaluation/seed.json'), binding: require('../data/evaluation/binding.json'),
    virtual_now: require('../data/evaluation/clock.json').initial_time};
  for (const options of [{}, evaluation]) {
    const f = fixture({logging: false, ...options});
    const outlets = f.call('dayline.outlets.list').outlets;
    for (const o of outlets) assert.deepEqual(Object.keys(o), KEYS.outlet);
    const front = f.call('dayline.front_page.get', {front_page_id: 'world'}).entries;
    for (const e of front) assert.deepEqual(Object.keys(e), ['position', ...KEYS.summary]);
    const lists = [f.call('dayline.search', {query: 'rail', limit: 50}).editions, f.call('dayline.story.get', {story_id: front[0].story_id}).editions,
      f.call('dayline.history.list', {limit: 200}).entries.map(x => x.edition), f.call('dayline.saved.list').entries.map(x => x.edition)];
    for (const list of lists) for (const e of list) assert.deepEqual(Object.keys(e), KEYS.summary);
    assert.deepEqual(Object.keys(f.call('dayline.edition.get', {edition_id: front[0].edition_id}).edition), KEYS.full);
    for (const value of [outlets, front, ...lists]) assert.equal(sourceKeys(value), false);
  }
});

// A small seed with a collected outlet, an edition and its revision, built on the smoke fixture.
function sourced() {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  seed.outlets.push({outlet_id: 'agency', name: 'Example Agency', kind: 'national', language: 'en', geography: 'national', description: '',
    source: {homepage_url: 'https://agency.example/', feed_url: 'https://agency.example/news.rss', material: 'press_release',
      licence: 'Public domain', licence_url: null, attribution: 'Text by Example Agency, a public-domain work.', notice: null,
      refreshed_at: '2026-10-14T06:00:00-07:00'}});
  const source = (over = {}) => ({material: 'press_release', url: 'https://agency.example/news/1', cited: [], date_precision: 'minute',
    updated_at: null, refreshed_at: '2026-10-14T06:00:00-07:00', update_of: null, licence: 'Public domain', licence_url: null,
    attribution: 'Text by Example Agency.', notice: null, image: {file: 'real/agency-1.jpg', kind: 'photo', label: 'Photo: Example Agency',
      credit: 'Example Agency', licence: 'Public domain', licence_url: null, source_url: 'https://agency.example/img/1.jpg'}, ...over});
  const edition = (id, over) => ({edition_id: id, story_id: 'rail-funding', outlet_id: 'agency', section: 'transport', geography: 'valley',
    language: 'en', headline: 'Agency notes the rail repair vote', byline: 'Example Agency', text: 'The agency noted the vote.', credits: [],
    published_at: '2026-10-14T05:00:00-07:00', added_at: '2026-10-14T05:30:00-07:00', ...over});
  seed.editions.push(edition('agency-1', {source: source()}),
    edition('agency-2', {text: 'The agency noted the vote, revised.', added_at: '2026-10-14T06:00:00-07:00',
      source: source({update_of: 'agency-1', updated_at: '2026-10-14T05:50:00-07:00'})}));
  return seed;
}

test('a source is returned with its record, and checked', () => {
  const f = fixture({logging: false, seed: sourced()});
  const outlet = f.call('dayline.outlets.list').outlets.find(o => o.outlet_id === 'agency');
  assert.equal(outlet.source.homepage_url, 'https://agency.example/');
  const story = f.call('dayline.story.get', {story_id: 'rail-funding'}).editions;
  assert.equal(story.find(e => e.edition_id === 'agency-2').source.update_of, 'agency-1');
  assert.equal(story.find(e => e.edition_id === 'rail-wire-1').source, undefined);
  assert.deepEqual(f.call('dayline.edition.get', {edition_id: 'agency-1'}).edition.source, sourced().editions.at(-2).source);
  assert.equal(f.call('dayline.search', {query: 'agency notes'}).editions[0].source.material, 'press_release');
  // A saved real edition stays on the list like any other.
  f.call('dayline.saved.add', {edition_id: 'agency-2'});
  assert.equal(f.call('dayline.saved.list').entries[0].edition.source.refreshed_at, '2026-10-14T06:00:00-07:00');
  const reject = (mutate, pattern) => {const bad = sourced(); mutate(bad); assert.throws(() => plugin.validateSeed(f.ctx, bad), pattern);};
  const last = s => s.editions.at(-1).source;
  reject(s => {last(s).url = 'http://agency.example/news/1';}, /must be https/);
  reject(s => {last(s).cited = [{publisher: 'AP', url: 'http://ap.example/1'}];}, /must be https/);
  reject(s => {s.outlets.at(-1).source.feed_url = 'http://agency.example/news.rss';}, /must be https/);
  reject(s => {last(s).updated_at = '2026-10-14T04:00:00-07:00';}, /updated before it was published/);
  reject(s => {last(s).refreshed_at = '2026-10-14T05:45:00-07:00';}, /refreshed before it was added/);
  reject(s => {last(s).update_of = 'library-1';}, /earlier edition of the same story group/);
  reject(s => {s.editions.at(-1).added_at = '2026-10-14T05:30:00-07:00';}, /earlier edition of the same story group/);
  reject(s => {last(s).update_of = 'agency-2';}, /earlier edition of the same story group/);
  reject(s => {last(s).image.file = '../img/x.jpg';}, /under real\//);
  // An edition.publish event cannot carry a source: the event schema has no such field.
  assert.equal(JSON.stringify(require('../schemas/events.schema.json')).includes('"source"'), false);
});

// ---------- no network outside the maintainer refresh ----------
test('the runtime code opens no connection: no network module, and fetch only from the page\'s own origin', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.resolve(__dirname, '..');
  const files = [];
  const walk = d => { for (const n of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, n.name);
    if (n.isDirectory()) walk(p); else if (/\.(c?js|mjs)$/.test(n.name)) files.push(p); } };
  for (const d of ['src', 'examples', 'gui/src']) walk(path.join(root, d));
  files.push(path.join(root, 'service.cjs'), path.join(root, 'plugin.cjs'));
  const NETWORK = /require\(\s*['"](?:node:)?(?:http|https|net|tls|dns|dgram|http2)['"]\s*\)|from\s+['"](?:node:)?(?:http|https|net|tls|dns|dgram|http2)['"]/;
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8'), rel = path.relative(root, file);
    assert.doesNotMatch(src, NETWORK, rel + ' requires a network module');
    for (const m of src.matchAll(/\bfetch\(\s*([^,)]*)/g)) {
      const arg = m[1].trim();
      // The page's one wrapper, requestOnce(url, …), passes on a URL that request() received; every call of either
      // names a path on the page's own origin.
      const ok = /^['"`]\/(?!\/)/.test(arg) || (rel === path.join('gui', 'src', 'app.js') && arg === 'url');
      assert.ok(ok, rel + ' fetches ' + arg);
    }
    if (rel === path.join('gui', 'src', 'app.js')) for (const m of src.matchAll(/\brequest(?:Once)?\(\s*([^,)]*)/g)) {
      const arg = m[1].trim();
      assert.ok(/^['"`]\/(?!\/)/.test(arg) || arg === 'url', rel + ' requests ' + arg);
    }
  }
  // Outside dev/ and tests/, nothing in the package loads the refresh script.
  const all = [];
  const skip = p => ['dev', 'tests'].map(d => path.join(root, d)).includes(p) || /node_modules$|gui[\\/]public$/.test(p);
  const walkAll = d => { for (const n of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, n.name);
    if (n.isDirectory()) { if (!skip(p)) walkAll(p); } else if (/\.(c?js|mjs)$/.test(n.name)) all.push(p); } };
  walkAll(root);
  for (const file of all) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /require\([^)]*refresh-real-news/, path.relative(root, file) + ' loads the maintainer refresh script');
});

// ---------- the committed real-news snapshot (data/real-news/, gui/public/real/), read offline ----------
const REAL = require('node:path').join(__dirname, '../data/real-news');
const sources = require('../dev/real-news-sources.json');
test('the real-news snapshot is valid and attributed', () => {
  const fs = require('node:fs'), crypto = require('node:crypto'), path = require('node:path');
  const seed = require('../data/real-news/seed.json'), dataset = require('../data/real-news/dataset.json');
  const f = fixture({logging: false, seed, binding: require('../data/real-news/binding.json'), virtual_now: require('../data/real-news/clock.json').initial_time});
  assert.equal(f.call('dayline.front_pages.list').front_pages.length, seed.front_pages.length);
  const licence = new Map(sources.sources.map(s => [s.id, s.licence]));
  for (const e of seed.editions) {
    const s = e.source;
    assert.ok(s, e.edition_id + ' has a source');
    assert.equal(s.licence, licence.get(e.outlet_id), e.edition_id + ' licence');
    assert.ok(s.attribution.trim() && /^https:\/\//.test(s.url), e.edition_id);
    if (e.outlet_id === 'wikipedia-current-events') {
      assert.match(s.url, /^https:\/\/en\.wikipedia\.org\/wiki\/Portal:Current_events\/\d{4}_[A-Z][a-z]+_\d{1,2}$/);
      assert.equal(s.date_precision, 'day');
      assert.match(s.attribution, /CC BY-SA 4\.0\. Changes: /);
      assert.ok(s.cited.length > 0, e.edition_id + ' cites its reports');
    }
    // Only Wikipedia's items are an encyclopedia's; a Wikinews article is its contributors' own reporting or written from what it cites.
    assert.equal(s.material === 'encyclopedia_summary', e.outlet_id === 'wikipedia-current-events', e.edition_id + ' material');
    assert.equal(s.material === 'news_summary' || (s.material === 'reporting' && s.cited.length > 0), e.outlet_id === 'wikinews', e.edition_id + ' material');
  }
  for (const o of seed.outlets) assert.ok(o.source && licence.has(o.outlet_id), o.outlet_id);
  const out = dataset.sources.find(s => s.source_id === 'reader-state').generation.parameters.outputs['seed.json'];
  assert.equal(out.sha256, crypto.createHash('sha256').update(fs.readFileSync(path.join(REAL, 'seed.json'))).digest('hex'));
  assert.equal(dataset.expected_counts.records, seed.editions.length);
  assert.ok(seed.editions.length <= sources.limits.editions);
  assert.ok(fs.readFileSync(path.join(REAL, 'ATTRIBUTION.md'), 'utf8').includes('the MIT licence does not apply to them'));
  assert.deepEqual([seed.reading_history.length, seed.reading_list.length], [3, 2]);
});

test('every link in the snapshot is a clean https link, and no text keeps markup', () => {
  const {httpsLink} = require('../src/model.cjs');
  const seed = require('../data/real-news/seed.json');
  const links = [...seed.editions.flatMap(e => [e.source.url, ...e.source.cited.map(c => c.url), e.source.licence_url, e.source.image?.licence_url ?? null, e.source.image?.source_url ?? null]),
    ...seed.outlets.flatMap(o => [o.source.homepage_url, o.source.feed_url, o.source.licence_url])].filter(u => u !== null);
  assert.ok(links.length > seed.editions.length);
  for (const u of links) assert.ok(httpsLink(u), 'not a clean https link: ' + u.slice(0, 80));
  const MARKUP = /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);|</i;
  for (const e of seed.editions) for (const f of ['headline', 'text', 'byline']) assert.doesNotMatch(e[f], MARKUP, e.edition_id + ' ' + f);
  // A Global Voices item credits the author its attribution names, and says what was changed (CC BY).
  for (const e of seed.editions.filter(x => x.outlet_id === 'global-voices')) assert.match(e.source.attribution, new RegExp('^By ' + e.byline.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:, with support from .{1,80},)? for Global Voices(?:, translated by [^,]+)?, under CC BY 3\\.0\\. Changes: HTML removed(?:; a stray full stop or spaces inside square brackets removed)?(?:; excerpt: the opening of the article only)?\\.$'));
});

// Every headline and text of every source, as the page shows it, against what a reader must not see (the review of PR #213
// found a NASA teaching page with TeX, a navigation label and a cut-off teaser): the patterns are written out here, apart
// from the refresh's own rules (dev/refresh-real-news.cjs, textProblem), which are applied as well.
test('every place of the real news with more than one word is written as a name on the page', () => {
  const fs = require('node:fs'), path = require('node:path'), seed = require('../data/real-news/seed.json'), places = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../gui/src/app.js'), 'utf8').match(/const PLACES = (\{.*\});/)[1].replace(/'/g, '"'));
  const wanted = [...new Set([...seed.editions, ...seed.outlets].map(x => x.geography))].filter(g => g.includes('-'));
  assert.ok(wanted.length > 0);
  for (const g of wanted) assert.equal(places[g], g.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '), g);
});
test('every headline and text in the snapshot reads clean, and every item is dated and sourced as its source publishes', () => {
  const {textProblem} = require('../dev/refresh-real-news.cjs'), seed = require('../data/real-news/seed.json'), clock = require('../data/real-news/clock.json').initial_time;
  const READS_WRONG = [
    [/&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);|<\/?[a-z!]/i, 'HTML markup or an entity'],
    [/\{\{|\}\}|\[\[|\]\]|''|\[https?:|\|\s*[a-z]+=/i, 'wiki markup'],
    [/\bFile:\S|\w\|\w/, 'a wiki file name or link left in the text'],
    [/\\(?:[a-zA-Z]+|[[\]()])|\$\$|\^\{|_\{/, 'a TeX formula'],
    [/^(?:[A-Z][A-Z’'&-]*\s+){2,}[A-Z][A-Z’'&-]*\s+[A-Z0-9][a-z]/, 'a navigation label run into the text'],
    [/\[\s*(?:…|\.\.\.|&hellip;)\s*\]|\w\s*(?:…|\.\.\.)$/, 'a truncation marker'],
    [/\b(?:Read more|Continue reading|Keep reading|Click here|Share this(?= (?:post|article|story|page|on|via|with)\b|\s*(?:!|[:.]?$)))\b|\bappeared first on\b/i, 'a read-more or sharing line'],
    [/\(\s*\)|\s{2,}|\s[,;:]/, 'a hole left by removed markup'],
    [/[.!?]["”’)]?\s+\.(?=["”’)]?(?:\s|$))/, 'a stray full stop after a sentence'],
    [/\[\s|\s\]/, 'a space inside square brackets'],
  ];
  const sources = require('../dev/real-news-sources.json').sources, outlets = new Map(seed.editions.map(e => [e.edition_id, e.outlet_id]));
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (const e of seed.editions) {
    for (const f of ['headline', 'text']) {
      assert.ok(e[f].trim().length > 0, e.edition_id + ' ' + f + ' is empty');
      for (const [re, what] of READS_WRONG) assert.doesNotMatch(e[f], re, e.edition_id + ' ' + f + ' shows ' + what);
      assert.equal(textProblem(e[f]), null, e.edition_id + ' ' + f);
    }
    const src = sources.find(s => s.id === e.outlet_id), published = Date.parse(e.published_at);
    assert.ok(published >= Date.parse('2025-01-01T00:00:00Z') && published <= Date.parse(e.source.refreshed_at) && published <= Date.parse(clock), e.edition_id + ' is dated inside the snapshot window');
    if (src.kind === 'mediawiki-portal') {
      const [, y, m, d] = e.source.url.match(/Portal:Current_events\/(\d{4})_([A-Z][a-z]+)_(\d{1,2})$/);
      assert.equal(e.published_at.slice(0, 10), y + '-' + String(MONTHS.indexOf(m) + 1).padStart(2, '0') + '-' + d.padStart(2, '0'), e.edition_id + ' is dated by its day page');
    } else {
      assert.match(e.source.url, new RegExp(src.item_url), e.edition_id + ' is one of ' + src.name + '\'s news items');
      const m = src.link_date && e.source.url.match(new RegExp(src.link_date));
      if (m) assert.ok(Math.abs(Date.UTC(+m.groups.y, m.groups.m - 1, +m.groups.d) - Date.parse(e.published_at.slice(0, 10) + 'T00:00:00Z')) <= 86400000, e.edition_id + ': the date in its address agrees with its publication date');
      // A feed's midnight placeholder is never shown as a time, and so never shows the day before (Pacific time) its address names.
      if (e.source.date_precision === 'minute') assert.notEqual(published % 86400000, 0, e.edition_id + ' shows a feed\'s midnight placeholder as a time');
      if (m) assert.ok(Date.parse(e.published_at) >= Date.UTC(+m.groups.y, m.groups.m - 1, +m.groups.d) || e.source.date_precision === 'day', e.edition_id + ' is shown before the day its address names');
      assert.doesNotMatch(e.source.url, /[?&]utm_/i, e.edition_id + '\'s original link keeps tracking parameters');
    }
  }
  // The NASA items the refresh of 2026-12-11 took were teaching pages from its news-release feed: none is in the snapshot.
  assert.equal(seed.editions.filter(e => /\/aeronautics-stem\/bga\/|\/image-article\/apod-/.test(e.source.url)).length, 0);
  // Every story link is applied in full: all its editions present, in one story group, from at least two outlets.
  const links = require('../dev/real-news-sources.json').story_links;
  assert.ok(links.length > 0);
  const f = fixture({logging: false, seed, binding: require('../data/real-news/binding.json'), virtual_now: clock});
  for (const l of links) {
    for (const id of l.editions) assert.equal(seed.editions.find(e => e.edition_id === id)?.story_id, l.story_id, id + ' is in ' + l.story_id);
    assert.ok(new Set(l.editions.map(id => outlets.get(id))).size >= 2, l.story_id + ' spans two outlets');
    const story = f.call('dayline.story.get', {story_id: l.story_id});
    assert.equal(story.story.title, l.title);
    assert.deepEqual(story.editions.map(e => e.edition_id).sort(), [...l.editions].sort(), 'MCP returns the whole story group ' + l.story_id);
    assert.ok(l.reason.length > 40 && /^\d{4}-\d{2}-\d{2}$/.test(l.checked_at), l.story_id + ' says why and when it was checked');
    // A pinned item (read by its address, outside its feed) is an edition of a licensed feed source listed here, from that
    // source's news pages, and the one its link names.
    for (const p of l.pinned || []) {
      const src = sources.find(x => x.id === p.source), e = seed.editions.find(x => x.source.url === p.url);
      assert.ok(src && src.kind === 'rss' && !src.unavailable && src.licence && new RegExp(src.item_url).test(p.url) && src.pinned_api && src.pinned_type, p.url + ' is from a licensed news source of the config');
      assert.ok(e && e.outlet_id === p.source && l.editions.includes(e.edition_id) && e.source.licence === src.licence && /read by its address/.test(e.source.attribution), p.url + ' is the edition its link names');
    }
  }
  assert.ok(links.length >= 3, 'at least three story groups span outlets');
  // Every article page chosen in dev/real-news-imports.json is an edition, dated and credited as its page says, with the
  // page's own licence; one that carries only the opening of its article says so. The clock shows every edition.
  const {IMPORTS, importId} = require('../dev/refresh-real-news.cjs'), log = require('../data/real-news/refresh-report.json').reviews.flatMap(r => r.imported || []);
  for (const i of IMPORTS.items) {
    const e = seed.editions.find(x => x.edition_id === importId(i)), read = log.find(x => x.edition_id === importId(i));
    assert.ok(e && read && e.source.url === i.url && e.outlet_id === i.source && /^[0-9a-f]{64}$/.test(read.sha256), i.url + ' is in the snapshot, with the page it came from');
    assert.equal(/excerpt: the opening of the article only/.test(e.source.attribution), read.excerpt, e.edition_id + ' says whether it is an excerpt');
    assert.equal(e.source.refreshed_at, read.read_at, e.edition_id + ' keeps the time its page was read');
  }
  const months = {};
  for (const i of IMPORTS.items) { const k = i.source; months[k] = (months[k] || 0) + 1; }
  assert.ok((months.wikinews || 0) <= 48 && months['global-voices'] <= 46 && months['gov-uk'] <= 46 && months['federal-reserve'] <= 23, 'no more than the approved number of each source');
  assert.equal(f.call('dayline.search', {query: ''}).total, seed.editions.length, 'every edition is visible at the clock');
});

test('the revision test snapshot (tests/fixtures/real-news/revision/) is valid, with one item and its revision', () => {
  const path = require('node:path'), {compile} = require('./schema-validator.cjs'), {validateSeed} = require('../src/model.cjs');
  const seed = require('./fixtures/real-news/revision/seed.json'), dataset = require('./fixtures/real-news/revision/dataset.json');
  assert.ok(compile(require('../schemas/seed.schema.json'), path.join(__dirname, '../schemas'))(seed));
  assert.ok(compile(require('../schemas/dataset.schema.json'), path.join(__dirname, '../schemas'))(dataset));
  validateSeed({app_id: 'dayline', binding: require('../data/evaluation/binding.json')}, seed);
  const revised = seed.editions.filter(e => e.source.update_of);
  assert.equal(revised.length, 1);
  assert.ok(seed.editions.some(e => e.edition_id === revised[0].source.update_of && e.story_id === revised[0].story_id));
  assert.equal(dataset.expected_counts.records, seed.editions.length);
  assert.ok(seed.editions.every(e => /^Hand-written test item/.test(e.text)), 'the fixture is invented, and says so');
  // An invented item has no licence to claim: the page says so rather than naming one.
  for (const s of [...seed.outlets.map(o => o.source), ...seed.editions.map(e => e.source)]) assert.equal(s.licence, 'none (hand-written test fixture)');
});

test('the real-news snapshot has real editions in every month from January 2025 to the month of its clock, counted from the seed the page loads', () => {
  const {load} = require('../dev/real-news-months.cjs'), {rows, seed, clock, from} = load();
  assert.equal(from, '2025-01-01');
  assert.ok(clock.startsWith('2026-12'), 'the snapshot runs to December 2026');
  assert.equal(rows[0].month, '2025-01'); assert.equal(rows.at(-1).month, '2026-12'); assert.equal(rows.length, 24);
  for (const r of rows) assert.ok(r.editions >= 3, r.month + ' has at least 3 editions (has ' + r.editions + ')');
  // Every counted edition is a real one with its own source link and a publication date inside its month: none is a synthetic fixture.
  for (const e of seed.editions) {
    assert.ok(e.source && /^https:\/\//.test(e.source.url) && e.source.licence, e.edition_id + ' is a sourced edition');
    assert.ok(Date.parse(e.published_at) <= Date.parse(clock), e.edition_id + ' is not dated after the snapshot clock');
  }
  assert.equal(rows.reduce((n, r) => n + r.editions, 0), seed.editions.length, 'every edition falls inside the window');
});

test('every snapshot picture is local, free and labelled', () => {
  const fs = require('node:fs'), path = require('node:path'), {sniff} = require('../dev/refresh-real-news.cjs');
  const dir = path.join(__dirname, '../gui/public/real'), seed = require('../data/real-news/seed.json');
  const blocked = new Set(sources.blocked_commons_files.map(b => b.file));
  let downloaded = 0, bytes = 0;
  // Only an article page added by dev/import-real-news.cjs may have no picture: none was collected for those.
  const {IMPORTS, importId} = require('../dev/refresh-real-news.cjs'), imported = new Set(IMPORTS.items.map(importId));
  for (const e of seed.editions) {
    if (!e.source.image) { assert.ok(imported.has(e.edition_id), e.edition_id + ' has a picture'); continue; }
    const img = e.source.image, file = path.join(dir, img.file.replace(/^real\//, '')), side = JSON.parse(fs.readFileSync(file.replace(/\.[a-z]+$/, '.json'), 'utf8'));
    const data = fs.readFileSync(file);
    assert.deepEqual([side.file, side.kind, side.label, side.licence], [img.file, img.kind, img.label, img.licence], e.edition_id + ' sidecar');
    assert.notEqual(img.credit, 'Dayline', e.edition_id + ': nothing in the snapshot is drawn');
    assert.notEqual(path.extname(file), '.svg', e.edition_id + ': no SVG picture');
    const kind = sniff(data);
    assert.ok(kind && '.' + kind.ext === path.extname(file), e.edition_id + ': the file is the image its name says');
    assert.ok(img.kind === 'stock' ? data.length <= 400 * 1024 : data.length <= sources.limits.image_bytes && Math.max(kind.width, kind.height) <= sources.limits.image_side, e.edition_id + ' limits');
    assert.ok(img.kind === 'photo' ? /^Photo: / .test(img.label) : img.kind === 'stock' ? /^Stock photo: .+ \/ Wikimedia Commons, /.test(img.label) && path.extname(file) === '.jpg' : /^Illustration: .+ \/ Wikimedia Commons, /.test(img.label), e.edition_id + ' label');
    assert.ok(img.licence && img.credit && /^https:\/\//.test(img.source_url), e.edition_id + ' licence fields');
    assert.equal(blocked.has(decodeURIComponent(img.source_url.split('/File:')[1] || '').replace(/_/g, ' ')), false, e.edition_id + ' blocked file');
    if (img.kind !== 'stock') { downloaded++; bytes += data.length; }   // stock photographs (collected by dev/collect-pictures.cjs, not by the refresh) are outside the refresh's picture limits
  }
  assert.ok(downloaded <= sources.limits.images && bytes <= sources.limits.images_bytes_total);
  // Every file in the folder belongs to an edition.
  const named = new Set(seed.editions.filter(e => e.source.image).flatMap(e => [e.source.image.file.replace(/^real\//, ''), e.source.image.file.replace(/^real\//, '').replace(/\.[a-z]+$/, '.json')]));
  // Every file in the folder belongs to an edition, except the sections' names (fronts.json, read when Dayline cannot answer).
  assert.deepEqual(fs.readdirSync(dir).filter(n => !named.has(n) && n !== 'fronts.json'), []);
});

test('the pictures are real, credited photographs: every edition has one, except the imported article pages, and nothing is drawn', () => {
  const {spawnSync} = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
  const r = spawnSync(process.execPath, [path.join(__dirname, '../dev/check-pictures.cjs')], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.existsSync(path.join(__dirname, '../dev/build-pictures.cjs')), false, 'the drawn-picture generator is gone');
  const catalog = require('../contribution/assets.catalog.json').extensions.find(x => x.namespace === 'dayline.web_pictures').data;
  assert.equal(catalog.media_type, 'image/jpeg');
  assert.equal(catalog.files.editions, require('../data/evaluation/seed.json').editions.length);
  const credits = require('../gui/public/img/credits.json').pictures;
  assert.equal(Object.keys(credits).filter(k => k.startsWith('e/')).length, catalog.files.editions);
  for (const c of Object.values(credits)) assert.match(c.license, /^(CC0|Public domain|CC BY(-SA)? \d)/i);
});

test('the evaluation dataset holds no real record, and no CC BY-SA text leaves the snapshot', () => {
  const fs = require('node:fs'), path = require('node:path');
  assert.equal(fs.readFileSync(path.join(__dirname, '../data/evaluation/seed.json'), 'utf8').includes('"source"'), false);
  for (const f of ['fixtures/minimal.json', 'examples/task-data/seed.json']) assert.equal(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').includes('"source"'), false, f);
  const r = require('../dev/check-share-alike.cjs').check(path.join(__dirname, '..'));
  assert.ok(r.windows > 0 && r.files > 0);
  assert.deepEqual(r.hits, []);
});
