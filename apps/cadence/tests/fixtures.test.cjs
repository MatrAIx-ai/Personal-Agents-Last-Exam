'use strict';
// The reset fixture: it regenerates byte for byte from the catalogue, fits the platform's limits, keeps the member's
// city bookable on every day of its span, and carries nothing of a listing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const {fixture} = require('./harness.cjs');
const root = path.resolve(__dirname, '..'), T = 'cadence.';
const read = rel => fs.readFileSync(path.join(root, rel));
const sha = rel => crypto.createHash('sha256').update(read(rel)).digest('hex');
const OUTPUTS = ['fixtures/minimal.json', 'fixtures/binding.json', 'fixtures/clock.json', 'contribution/assets.catalog.json', 'examples/task-data/seed.json', 'examples/task-data/binding.json', 'gui/src/pictures.js'];
const data = JSON.parse(read('fixtures/minimal.json')), catalog = JSON.parse(read('contribution/assets.catalog.json')), binding = JSON.parse(read('fixtures/binding.json'));
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

test('fixture: regenerates byte for byte', () => {
  const before = OUTPUTS.map(sha), pictures = fs.readdirSync(path.join(root, 'assets')).sort().map(f => f + ':' + sha('assets/' + f));
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-fixture.cjs')], {stdio:'pipe'});
  assert.deepEqual(OUTPUTS.map(sha), before, 'the generated files are the committed ones');
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets')).sort().map(f => f + ':' + sha('assets/' + f)), pictures, 'and so are the pictures');
});

test('fixture: within the asset limits and one 2 MiB MCP request', () => {
  assert.ok(catalog.assets.length <= 64, 'at most 64 assets');
  assert.ok(catalog.assets.reduce((n, a) => n + a.integrity.bytes, 0) <= 1048576, 'bundle within 1 MiB');
  for (const a of catalog.assets) assert.equal(sha(a.storage.path), a.integrity.sha256, a.asset_id + ' bytes match the catalog');
  const blobs = Object.fromEntries(catalog.assets.map(a => [a.asset_id, {filename:path.basename(a.storage.path), mime_type:a.mime_type, base64:read(a.storage.path).toString('base64'), sha256:a.integrity.sha256}]));
  const request = JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:1, request_id:'seed', data, binding, bundle:{dataset:{}, catalog, blobs}}}});
  assert.ok(Buffer.byteLength(request) < 2 * 1024 * 1024, 'seed, binding and pictures fit in one MCP request (' + Buffer.byteLength(request) + ' bytes)');
});

test('catalogue: invented studios with their own figures, pictures that never repeat in a city', () => {
  assert.equal(data.studios.length, 40);
  const text = JSON.stringify(data);
  assert.ok(!/classpass|listing_url|schedule_source|https?:\/\//i.test(text), 'no listing field, link or URL in the seed');
  assert.ok(!/\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}/.test(text), 'no ISO date range in a stored text');
  const photoOf = new Map(catalog.assets.map(a => [a.asset_id, a.storage.path.split('.').slice(-2)[0]]));
  for (const s of data.studios) assert.ok(photoOf.get(s.image_asset_id), s.name + ' has a photograph of its own (a studio without one would show its kind\'s, which another studio may hold)');
  for (const city of new Set(data.studios.map(s => s.city))) {
    const used = data.studios.filter(s => s.city === city).map(s => photoOf.get(s.image_asset_id));
    assert.equal(new Set(used).size, used.length, 'no photograph twice in ' + city);
  }
  for (const s of data.studios) {
    assert.ok(s.amenities.length >= 1 && s.description.length > 40, s.name + ' has amenities and a description');
    if (s.rating === null) {assert.equal(s.reviews.length, 0); continue;}
    assert.ok(s.rating <= 4.9 && s.reviews.length >= 3, s.name + ' has written reviews');
    assert.ok(s.image_asset_id, s.name + ' has a picture');
    if (s.review_count >= 20) assert.ok(s.rating_breakdown.every(n => n >= 1), s.name + ' has reviews at every star');
  }
  assert.equal(new Set(data.studios.map(s => s.description)).size, 40, 'forty different descriptions');
  assert.ok(new Set(data.studios.map(s => s.rating)).size >= 8, 'ratings vary');
  assert.ok(data.instructors.every(i => /^\S+ \S{3,}$/.test(i.name)), 'instructors have full names');
});

test('photographs: the list, the two folders and the pictures the pages are served agree, and every kind of class has one', () => {
  const photos = JSON.parse(read('scripts/data/photos.json')).photos, labels = photos.map(p => p.label).sort();
  const files = dir => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.jpg')).map(f => f.replace(/^photo-|\.jpg$/g, '')).sort();
  assert.equal(new Set(labels).size, labels.length, 'no label twice');
  assert.deepEqual(files('scripts/data/photos'), labels, 'every listed photograph is held at 320 by 200, and no other file is');
  assert.deepEqual(files('scripts/data/photos-large'), photos.filter(p => p.large).map(p => p.label).sort(), 'the larger renditions are the ones the list marks');
  assert.deepEqual(fs.readdirSync(path.join(root, 'gui/public')).filter(f => /^photo-.*\.jpg$/.test(f)).map(f => f.replace(/^photo-|\.jpg$/g, '')).sort(), labels, 'the pages are served exactly the listed photographs');
  // pictures.js, as the pages import it: one photograph per kind, and for each kind the photographs listed for it, the larger ones first.
  const src = read('gui/src/pictures.js').toString(), PHOTOS = JSON.parse(/export const PHOTOS = (\{.*\});/.exec(src)[1]), MORE = JSON.parse(/export const MORE = (\{.*\});/.exec(src)[1]);
  const kinds = [...new Set(data.class_instances.map(c => c.type))];
  for (const kind of kinds) {
    assert.ok(PHOTOS[kind] && MORE[kind].includes(PHOTOS[kind]), kind + ' has a photograph of its own');
    assert.deepEqual(MORE[kind].slice().sort(), photos.filter(p => p.kinds.includes(kind)).map(p => '/photo-' + p.label + '.jpg').sort(), kind + ' lists the photographs the list gives it');
    const large = MORE[kind].map(u => photos.find(p => '/photo-' + p.label + '.jpg' === u).large);
    assert.ok(large.every((l, k) => k === 0 || large[k - 1] || !l), kind + ' lists its larger photographs first');
  }
  // Every studio shows a photograph of the first kind of class it runs.
  const photoOf = new Map(catalog.assets.map(a => [a.asset_id, a.storage.path.split('.').slice(-2)[0]]));
  for (const s of data.studios) {
    const runs = data.class_instances.filter(c => c.studio_id === s.studio_id).map(c => c.type), p = photos.find(x => x.label === photoOf.get(s.image_asset_id));
    assert.ok(p && p.kinds.some(k => runs.includes(k)), s.name + ' shows a photograph of a kind of class it runs');
  }
});

test('calendar: the member\'s city has classes at every studio and on every day through March 31, 2027', () => {
  const home = new Set(data.studios.filter(s => s.city === 'New York').map(s => s.studio_id)), perDay = new Map();
  for (const x of data.class_instances) if (home.has(x.studio_id) && x.start > '2026-12-07') perDay.set(x.start.slice(0, 10), (perDay.get(x.start.slice(0, 10)) || 0) + 1);
  for (let day = '2026-12-07'; day <= '2027-03-31'; day = addDays(day, 1)) assert.ok((perDay.get(day) || 0) >= 12, day + ' has ' + (perDay.get(day) || 0) + ' classes in New York');
  // A task that moves the clock to mid-February still finds two full weeks to book, at every studio.
  const f = fixture({clock:'2027-02-15T09:00:00-05:00'});
  const found = f.call(T + 'classes.search', {include_full:true, include_premium:true}).classes;
  assert.ok(found.length >= 240, found.length + ' classes in the two weeks from February 15');
  assert.equal(new Set(found.map(c => c.studio_id)).size, home.size, 'every New York studio has classes in that window');
  assert.ok(new Set(found.map(c => c.start.slice(0, 10))).size >= 14, 'on each of the fourteen days');
  const studio = f.call(T + 'studios.get', {id:'studio-kestrow-williamsburg'}).studio;
  assert.ok(studio.upcoming.length >= 20 && studio.reviews.length >= 3 && studio.amenities.length >= 3);
});
