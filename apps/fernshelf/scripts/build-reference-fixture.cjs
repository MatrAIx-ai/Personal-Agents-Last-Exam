#!/usr/bin/env node
'use strict';
// Builds the reference fixture deterministically: fixtures/reference.json, contribution/image-uses.json
// (which record shows which photograph and how), contribution/assets.catalog.json (the image files
// scripts/build-previews.cjs makes in assets/) and the counts in contribution/dataset.json.
// The library is built around real, openly licensed photographs listed in contribution/image-sources.json
// (public domain, CC0 or CC BY, with source, author and licence per file). A photograph's real facts are
// kept: its capture time where the library shows it on the day it was taken, its pixel size and its
// coarse place (town, coordinates rounded). The account, its owner and everyone else are fictional, and
// so is everything they did (captions, favourites, albums, shares, links, views, removal requests,
// trash, the activity log, sizes and storage). The account was opened on 2025-01-04 and the phone's
// first sync backed up its older photos (capture times from 2024); after that the phone backed up each
// photo shortly after it was taken, and scripts/reference-history.cjs adds the account's history across
// 2025 and 2026, up to the fixture clock (2026-12-31 09:00). Nothing other than taken_at is dated before
// 2025-01-01. `--check` fails if any output differs.
//   node scripts/build-reference-fixture.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {zoneOffset} = require('../src/common.cjs');
const root = path.resolve(__dirname, '..');
const ZONE = 'America/Los_Angeles', ACCOUNT = 'fernshelf-maya', GB = 1e9;
const CLOCK = require('../fixtures/clock.json').initial_time;

// ---- helpers ------------------------------------------------------------------------------------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261122);
// A second stream for the dates and history added for 2025, so the records drawn from R (IDs,
// sizes, captions, albums, trash) stay exactly as they were.
const SEED_HISTORY = 20250104, R2 = rng(SEED_HISTORY);
const between2 = (lo, hi) => lo + Math.floor(R2() * (hi - lo + 1));
const pick = list => list[Math.floor(R() * list.length)];
const between = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
// FNV-1a of a string, for values that must follow from a record and not from the draw order.
const fnv = s => { let h = 0x811c9dc5; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h; };
// A local wall time in the account zone ("2026-11-14T16:41:10") as a timestamp with its offset.
// A hand-written wall time is written to the minute; people do not act on the minute, so a wall time
// with zero seconds gets seconds of its own (the same wall time always gets the same seconds, so
// records written for one moment stay at one moment). `exact` keeps the seconds as written, for
// times a person picks (a link's expiry).
function local(wall) { return exact(/:00$/.test(wall) ? wall.slice(0, -2) + String(1 + (fnv(wall) % 59)).padStart(2, '0') : wall); }
function exact(wall) {
  const [d, t] = wall.split('T'), [y, mo, da] = d.split('-').map(Number), [h, mi, s] = t.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi, s || 0);
  let utc = guess - zoneOffset(guess, ZONE);
  utc = guess - zoneOffset(utc, ZONE);
  return fromUtc(utc);
}
function fromUtc(utc) {
  const off = zoneOffset(utc, ZONE) / 60000, sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return new Date(utc + off * 60000).toISOString().slice(0, 19) + sign + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
const plus = (ts, seconds) => fromUtc(Date.parse(ts) + seconds * 1000);
const days = (ts, n) => plus(ts, n * 86400);
const sha = s => 'sha256:' + crypto.createHash('sha256').update('fernshelf-reference:' + s).digest('hex');
const H = (at, action, extra = {}) => ({at, action, actor: 'seed', request_id: null, event_id: null, ...extra});
const before = (a, b) => Date.parse(a) < Date.parse(b);

// ---- people, labels, places ---------------------------------------------------------------------
const people = [['person-dana', 'Dana Ilvesmaa'], ['person-kofi', 'Kofi Darrow'], ['person-omar', 'Omar Sandquist'], ['person-ruth', 'Ruth Fenwick'],
  ['person-theo', 'Theo Fenwick'], ['person-iris', 'Iris Valcourt'], ['person-sam', 'Sam Ardell'], ['person-june', 'June Halloway'],
  ['person-nico', 'Nico Brannigan'], ['person-lena', 'Lena Corvi'], ['person-priya', 'Priya Lowell']].map(([person_id, display_name]) => ({person_id, display_name}));
const labels = [['pl-maya', 'Maya', 'person-maya'], ['pl-dana', 'Dana', 'person-dana'], ['pl-kofi', 'Kofi', 'person-kofi'], ['pl-omar', 'Omar', 'person-omar'],
  ['pl-ruth', 'Mum', 'person-ruth'], ['pl-theo', 'Theo', 'person-theo'], ['pl-iris', 'Iris', 'person-iris'], ['pl-sam', 'Sam', 'person-sam'],
  ['pl-june', 'June', 'person-june'], ['pl-nico', 'Nico', 'person-nico'], ['pl-pip', 'Pip (dog)', null], ['pl-walt', 'Grandpa Walt', null]]
  .map(([id, name, person_id]) => ({id, name, person_id}));
// The photographs and their real coarse places (contribution/image-sources.json, written by dev/catalogue.cjs).
const SOURCES = require('../contribution/image-sources.json');
const PLACE_OF = new Map(SOURCES.places.map(p => [p.label, {label: p.label, lat: p.lat, lon: p.lon}]));
const place = label => (label === null ? null : {...PLACE_OF.get(label)});
const PHOTOS = SOURCES.photos, PHOTO = new Map(PHOTOS.map(p => [p.id, p]));
const photoFor = use => { const p = PHOTOS.filter(x => x.use === use); if (p.length !== 1) throw Error('Reference fixture: ' + p.length + ' photographs for ' + use); return p[0]; };
// Which photograph each record shows and how its picture is made from it (none, copy of another
// record's picture, a neighbouring crop of a burst, warmer, black and white, the edited crop, a video
// still framed from a photograph, a screenshot framed from one).
const USES = {};
// A photograph noted with frame 'top' is shown by the upper 70 % of its frame (spectators close to the
// camera cropped away): every picture made from it starts with that crop, and its records carry the
// cropped pixel size.
const TOP = 0.7;
const framed = ph => (typeof ph === 'object' ? ph : PHOTO.get(ph)).frame === 'top';
const show = (id, photo, op = 'none', extra = {}) => { const o = framed(photo) ? (op === 'none' ? 'top' : 'top+' + op) : op; USES[id] = {photo: photo.id || photo, op: o, ...extra}; };
// Sizes people see are never round: a hand-written size that is a multiple of 10,000 bytes gets a
// tail of its own (from the item ID, so it does not depend on the draw order).
const natural = (n, key) => (n % 10000 === 0 ? n + 1 + (fnv('size:' + key) % 9998) : n);
// Pixel sizes: the phone used until August 2025 and the one after it, each with a main, a wide and
// a front camera; a photo is portrait when the phone was held upright.
const CAMERAS = [[[4032, 3024], [4032, 3024], [3264, 2448], [3088, 2316]], [[4080, 3060], [4080, 3060], [4000, 3000], [3264, 2448]]];
function dims(taken, key) {
  const h = fnv('dims:' + key), cam = CAMERAS[Date.parse(taken) < Date.parse('2025-09-01T00:00:00Z') ? 0 : 1][h % 4], upright = (h >>> 8) % 100 < 36;
  return upright ? {width: cam[1], height: cam[0]} : {width: cam[0], height: cam[1]};
}

// ---- items --------------------------------------------------------------------------------------
const items = [];
const OPENED = exact('2025-01-04T10:02:37'), BEFORE_HISTORY = local('2026-01-03T10:00:00');
let importSeq = 0;
function addItem(o) {
  const d = o.width ? {width: o.width, height: o.height} : dims(o.taken_at, o.id);
  const it = {id: o.id, kind: o.kind || 'photo', taken_at: o.taken_at, added_at: o.added_at, place: o.place ?? null, people: o.people || [], caption: o.caption ?? null,
    source: o.source || 'camera', favorite: !!o.favorite, archived: !!o.archived, backed_up: true, declared_bytes: natural(o.bytes, o.id), content_hash: o.hash || sha(o.id),
    width: d.width, height: d.height, duration_ms: o.duration_ms ?? null, file: null, state: 'active', trashed_at: null, purge_at: null, purged_at: null,
    saved_from: null, removal_history: [], history: [H(o.added_at, 'added')]};
  items.push(it);
  return it;
}
// Photos taken before the account was opened were backed up in the phone's first sync on opening
// day, one to four seconds apart; later ones between one and ninety minutes after they were taken.
const addedFor = taken => {
  if (before(taken, OPENED)) { importSeq += between2(1, 4); const at = plus(OPENED, 600 + importSeq); return {added_at: at}; }
  if (before(taken, BEFORE_HISTORY)) return {added_at: plus(taken, between2(60, 5400))};
  return {added_at: plus(taken, between(60, 5400))};
};
const photoBytes = () => between(2400000, 7800000);
const SPECIAL = {};
function special(id, wall, o) {
  const taken = local(wall), it = addItem({id, taken_at: taken, added_at: o.added_at || plus(taken, 3600), bytes: o.bytes || photoBytes(), ...o});
  SPECIAL[id] = it;
  return it;
}
// The reunion of 14 November 2026, a football match in Vancouver with old friends, and the rest of
// November with Dana (exactly 7 search rows). The reunion's photographs are one afternoon's real
// frames of one phone at one match (BC Place, Vancouver); the records keep their wall-clock times and
// move them to the story's date. Each record carries the story's date while its real capture time is
// in contribution/image-sources.json, at that photograph's own place and pixel size: mixed records.
// People appear in them only far away or from behind; the labels are the owner's records of who was
// there. The other November records follow the owner's days: home around Seattle, the reunion trip to
// Vancouver, then a flight south (the real photographs of 17 and 19 November).
const reunionAdded = local('2026-11-14T18:02:00');
function story(id, wall, o) {
  const ph = PHOTO.get(o.photo || photoFor('special:' + id).id), crop = o.crop || 1;
  if (!o.photo) show(id, ph, o.op || 'none');
  const k = crop * (framed(ph) ? TOP : 1);
  return special(id, wall, {width: Math.round(ph.width * k), height: Math.round(ph.height * k), place: place(ph.place), caption: o.caption === undefined ? ph.caption : o.caption, ...o, photo: undefined, op: undefined, crop: undefined});
}
const P = id => photoFor('special:' + id);
story('it-2611-0931', '2026-11-14T15:31:48', {people: ['pl-dana', 'pl-maya'], bytes: 4812300, added_at: reunionAdded});
story('it-2611-0932', '2026-11-14T15:31:51', {people: ['pl-dana', 'pl-maya'], caption: null, bytes: 4798000, added_at: reunionAdded});
story('it-2611-0933', '2026-11-14T15:31:52', {photo: P('it-2611-0932').id, people: ['pl-dana', 'pl-maya'], caption: null, bytes: 4805500, added_at: reunionAdded});
show('it-2611-0933', P('it-2611-0932'), 'shift1');
story('it-2611-0934', '2026-11-14T17:29:23', {people: ['pl-dana', 'pl-kofi'], bytes: 5120400, added_at: reunionAdded});
story('it-2611-0935', '2026-11-14T15:35:43', {people: ['pl-kofi', 'pl-omar', 'pl-theo'], bytes: 5032100, added_at: reunionAdded});
story('it-2611-0936', '2026-11-14T16:12:10', {people: ['pl-ruth', 'pl-theo'], caption: null, bytes: 3987000, added_at: reunionAdded});
story('it-2611-0937', '2026-11-14T17:29:13', {kind: 'video', op: 'frame', people: ['pl-kofi', 'pl-omar', 'pl-ruth'], bytes: 182000000, width: 3840, height: 2160, duration_ms: 214337, added_at: reunionAdded});
story('it-2611-0940', '2026-11-14T15:36:36', {people: ['pl-dana', 'pl-iris'], bytes: 5240000, added_at: reunionAdded});
story('it-2611-0941', '2026-11-14T15:36:36', {photo: P('it-2611-0940').id, people: ['pl-dana', 'pl-iris'], caption: P('it-2611-0940').caption + ' (warmer)', bytes: 5310000, added_at: local('2026-11-15T21:10:00')});
story('it-2611-0942', '2026-11-14T15:36:36', {photo: P('it-2611-0940').id, crop: 0.78, people: ['pl-dana', 'pl-iris'], caption: P('it-2611-0940').caption + ' (cropped)', bytes: 4410000, favorite: true, added_at: local('2026-11-16T07:40:00')});
show('it-2611-0941', P('it-2611-0940'), 'warmer'); show('it-2611-0942', P('it-2611-0940'), 'crop');
story('it-2611-0943', '2026-11-14T15:24:05', {people: [], bytes: 4120000, favorite: true, added_at: reunionAdded});
story('it-2610-0949', '2026-10-31T23:30:00', {people: ['pl-dana', 'pl-maya'], bytes: 3650000});
story('it-2611-0950', '2026-11-03T08:15:00', {people: ['pl-dana'], bytes: 2890000});
story('it-2611-0952', '2026-11-05T17:40:00', {people: ['pl-dana', 'pl-sam'], bytes: 6120000});
story('it-2611-0955', '2026-11-13T21:10:00', {people: ['pl-dana', 'pl-maya', 'pl-theo'], bytes: 3980000});
story('it-2611-0957', '2026-11-16T07:55:00', {people: ['pl-dana'], caption: null, bytes: 2750000});
story('it-2611-0958', '2026-11-16T07:55:02', {photo: P('it-2611-0957').id, people: ['pl-dana'], caption: null, bytes: 2700000});
show('it-2611-0958', P('it-2611-0957'), 'shift1');
story('it-2611-0960', '2026-11-01T16:20:00', {people: [], bytes: 3300000});

// Outings: the photographs the library shows on the day they were taken, grouped by local day and
// town (contribution/image-sources.json `outings`), at their real capture times. People are labelled
// only on photographs where people are seen far away or from behind; the labels are the owner's
// records of who was along. Captions are the owner's notes on about a third of the photos.
const pad = n => String(n).padStart(2, '0');
const WITH_2026 = [['pl-ruth', 'pl-maya'], ['pl-theo'], ['pl-ruth'], ['pl-iris'], ['pl-ruth', 'pl-theo'], ['pl-nico', 'pl-maya'], ['pl-ruth'], ['pl-sam'], ['pl-ruth', 'pl-maya'], ['pl-kofi'], ['pl-omar']];
const WITH_EARLIER = [['pl-maya'], ['pl-iris', 'pl-maya'], ['pl-june'], ['pl-sam', 'pl-maya'], ['pl-omar'], ['pl-ruth']];
let with26 = 0, withEarlier = 0;
const peopleFor = ph => (ph.people !== 'distant' ? [] : ph.taken_original.startsWith('2026') ? WITH_2026[with26++ % WITH_2026.length] : WITH_EARLIER[withEarlier++ % WITH_EARLIER.length]);
const outings = SOURCES.outings.map(o => {
  const photos = PHOTOS.filter(p => p.use === 'outing' && p.outing === o.id).sort((x, y) => (x.taken_original < y.taken_original ? -1 : x.taken_original > y.taken_original ? 1 : x.id < y.id ? -1 : 1));
  const flags = Object.fromEntries((o.albums || []).map(k => [k, true]));
  return {id: o.id, place: o.place, photos, ...flags};
}).filter(o => o.photos.length);
outings.sort((a, b) => (a.photos[0].taken_original < b.photos[0].taken_original ? -1 : 1));

// Counts: 380 photos and 40 videos up to 2026-11-20 (the weeks after it add their own below).
const SPECIAL_PHOTOS = Object.values(SPECIAL).filter(i => i.kind === 'photo').length, SPECIAL_VIDEOS = 1;
const BURSTS = [4, 3, 5, 3, 4, 3, 3], EDITS = [1, 1, 2, 1, 1, 1, 1, 1, 1], DUPLICATES = 8, PAIRS = 6, SCREENSHOTS = 18, DOWNLOADS = 8;
const extras = BURSTS.reduce((n, b) => n + b - 1, 0) + EDITS.reduce((n, e) => n + e, 0) + DUPLICATES + PAIRS;
const BASE_PHOTOS = 380 - SPECIAL_PHOTOS - extras - SCREENSHOTS - DOWNLOADS, VIDEOS = 40 - SPECIAL_VIDEOS;
need0(outings.reduce((n, o) => n + o.photos.length, 0) === BASE_PHOTOS, BASE_PHOTOS + ' outing photographs');
function need0(cond, what) { if (!cond) throw Error('Reference fixture: ' + what); }
let seq = 100;
const nextId = taken => { seq++; const d = taken.slice(2, 4) + taken.slice(5, 7); return 'it-' + d + '-' + String(seq).padStart(4, '0'); };
const base = [], videos = [];
for (const o of outings) {
  o.times = [];
  for (const ph of o.photos) {
    const taken = exact(ph.taken_original);
    o.times.push(taken);
    const it = addItem({id: nextId(taken), taken_at: taken, ...addedFor(taken), place: place(ph.place), people: peopleFor(ph), caption: R() < 0.33 ? ph.caption : null,
      bytes: photoBytes(), favorite: R() < 0.08, width: ph.width, height: ph.height});
    show(it.id, ph);
    it.outing = o; it.photo = ph;
    base.push(it);
  }
  o.end = o.times[o.times.length - 1];
}
// Videos: a still framed from one of the outing's photographs is the cover; there is no video file.
for (let k = 0; k < VIDEOS; k++) {
  const o = outings[(k * 7 + 3) % outings.length], span = Math.round((Date.parse(o.end) - Date.parse(o.times[0])) / 1000);
  const taken = plus(o.times[0], between(30, Math.max(60, span + 60)));
  const tall = R() < 0.4, uhd = R() < 0.25;
  const cover = o.photos[k % o.photos.length], upright = cover.height > cover.width;
  const it = addItem({id: nextId(taken), kind: 'video', taken_at: taken, ...addedFor(taken), place: place(o.place), people: [], caption: null,
    bytes: between(40e6, 440e6), width: uhd ? (upright ? 2160 : 3840) : (upright ? 1080 : 1920), height: uhd ? (upright ? 3840 : 2160) : (upright ? 1920 : 1080), duration_ms: between(8000, 420000)});
  void tall;
  show(it.id, cover, 'frame');
  it.outing = o;
  videos.push(it);
}
// Screenshots: the phone's screen while one of the owner's own photographs was open (framed from it).
const plain = base.filter(i => !i.people.length);
for (let k = 0; k < SCREENSHOTS; k++) {
  const taken = local(`2026-${pad(1 + (k % 10))}-${pad(between(1, 28))}T${pad(between(7, 22))}:${pad(between(0, 59))}:${pad(between(0, 59))}`);
  const earlier = plain.filter(i => before(i.added_at, taken)), from = earlier[fnv('shot:' + k) % earlier.length];
  const it = addItem({id: nextId(taken), source: 'screenshot', taken_at: taken, added_at: plus(taken, between(8, 90)), bytes: between(180000, 900000), width: 1170, height: 2532,
    archived: k % 6 === 0, caption: null});
  show(it.id, from.photo, 'screen');
}
// Downloads: photographs saved from a link, at their own capture time, saved later.
PHOTOS.filter(p => p.use === 'download').forEach((ph, k) => {
  const taken = exact(ph.taken_original), drawn = local(`2025-${pad(2 + k)}-${pad(between(1, 28))}T${pad(between(9, 21))}:${pad(between(0, 59))}:${pad(between(0, 59))}`);
  const added = before(taken, drawn) ? drawn : plus(taken, between(3, 40) * 86400 + between(0, 86399));
  const it = addItem({id: nextId(taken), source: 'download', taken_at: taken, added_at: added, place: place(ph.place), bytes: between(400000, 2600000), width: ph.width, height: ph.height, caption: null});
  show(it.id, ph);
});
need0(PHOTOS.filter(p => p.use === 'download').length === DOWNLOADS, DOWNLOADS + ' downloads');
const stacks = [];
const stackOf = new Map();
function stack(id, kind, members, cover, created_at) {
  stacks.push({id, kind, cover_id: cover.id, item_ids: members.map(m => m.id), created_at});
  for (const m of members) stackOf.set(m.id, id);
}
stack('st-0188', 'burst', ['it-2611-0931', 'it-2611-0932', 'it-2611-0933'].map(i => SPECIAL[i]), SPECIAL['it-2611-0931'], reunionAdded);
stack('st-0190', 'edit', ['it-2611-0940', 'it-2611-0941', 'it-2611-0942'].map(i => SPECIAL[i]), SPECIAL['it-2611-0942'], SPECIAL['it-2611-0941'].added_at);
// Copies are made from base photos far apart in the list so stacks do not overlap (and not from the
// outings albums are built on). Their pictures are derived from the same photograph: later frames of
// a burst and a near-duplicate taken two seconds later are neighbouring crops, edited versions are
// warmer, black and white or cropped, and an exact copy shows the same picture.
const STORY = o => o.cabin || o.recital || o.winter || o.garden;
const free = base.filter(i => !i.favorite && !STORY(i.outing) && !i.people.length);
let cursor = 0;
const take = () => { const it = free[cursor]; cursor += 7; return it; };
const copyOf = (src, o) => addItem({id: nextId(o.taken_at || src.taken_at), taken_at: src.taken_at, added_at: src.added_at, place: src.place, people: src.people,
  caption: src.caption, bytes: photoBytes(), width: src.width, height: src.height, ...o});
let stackNo = 200;
for (const size of BURSTS) {
  const first = take(), frames = [first];
  for (let k = 1; k < size; k++) { const f = copyOf(first, {taken_at: plus(first.taken_at, k), added_at: first.added_at, caption: null}); show(f.id, first.photo, 'shift' + k); frames.push(f); }
  stack('st-0' + (stackNo++), 'burst', frames, frames[Math.floor(size / 2)], first.added_at);
}
for (const n of EDITS) {
  const original = take(), versions = [original];
  // An edited copy keeps the shot's caption; it arrives when the edit was saved, a day or more later.
  for (let k = 1; k <= n; k++) { const v = copyOf(original, {added_at: plus(original.added_at, k * 86400 + between(-20000, 30000)), caption: original.caption}); show(v.id, original.photo, ['warmer', 'mono', 'crop'][(stackNo + k) % 3]); versions.push(v); }
  stack('st-0' + (stackNo++), 'edit', versions, versions[versions.length - 1], versions[1].added_at);
}
const duplicateCopies = [];
// The first duplicate is of a 2026 photo (the copy that Family 2026 and Best of 2026 share); the others
// come from the walk through the list.
const firstDuplicate = free.filter(i => i.taken_at.startsWith('2026')).pop();
need0(free.indexOf(firstDuplicate) > cursor + 7 * (DUPLICATES + PAIRS), 'the 2026 duplicate is not taken by the walk');
for (let k = 0; k < DUPLICATES; k++) {
  const keep = k === 0 ? firstDuplicate : take(), near = copyOf(keep, {taken_at: plus(keep.taken_at, 2), caption: keep.caption});
  show(near.id, keep.photo, 'shift1');
  duplicateCopies.push(near);
  stack('st-0' + (stackNo++), 'duplicate', [keep, near], keep, near.added_at);
}
const pairCopies = [];
for (let k = 0; k < PAIRS; k++) {
  const original = take();
  const from = before(original.added_at, local('2026-01-04T00:00:00')) ? local('2026-02-01T12:00:00') : original.added_at;
  pairCopies.push(copyOf(original, {source: 'download', added_at: plus(from, between(2, 40) * 86400 + between(0, 86399)),
    hash: original.content_hash, bytes: original.declared_bytes, caption: original.caption}));
  show(pairCopies[pairCopies.length - 1].id, original.photo, 'copy', {same_as: original.id});
}

// ---- the weeks after the reunion: 2026-11-20 to the clock ---------------------------------------
// The photographs noted `late` in contribution/image-sources.json, grouped by local day and town
// (outings marked `late`). A photograph really taken on its day keeps its capture time (real). For
// the days after the collection (2026-12-08) and wherever too few real photographs of the owner's
// places exist, a real photograph of the season is shown under the story's date at its own time of
// day (`story_at`; mixed, its real capture time stays in the catalogue). The outing's `with` names
// who was along, labelled only on photographs where people are far away or from behind. These
// records draw from a stream of their own, so everything drawn above keeps its value.
const LATE_VIDEO = SOURCES.outings.filter(o => o.late && o.video).map(o => o.id);
const R3 = rng(20261231), between3 = (lo, hi) => lo + Math.floor(R3() * (hi - lo + 1));
const LATE_OUTINGS = new Map(SOURCES.outings.filter(o => o.late).map(o => [o.id, o]));
const lateTime = ph => exact(ph.story_at || ph.taken_original);
const late = [];
for (const ph of PHOTOS.filter(p => p.use === 'late').sort((a, b) => Date.parse(lateTime(a)) - Date.parse(lateTime(b)) || (a.id < b.id ? -1 : 1))) {
  const o = LATE_OUTINGS.get(ph.outing), taken = lateTime(ph);
  need0(o, ph.id + ' belongs to a late outing');
  const it = addItem({id: nextId(taken), taken_at: taken, added_at: plus(taken, between3(60, 5400)), place: place(ph.place), people: ph.people === 'distant' ? (o.with || []).slice() : [],
    caption: ph.caption, bytes: between3(2400000, 7800000), favorite: (o.favorites || []).includes(ph.source.sha1), width: ph.width, height: ph.height});
  show(it.id, ph);
  it.outing = {id: o.id, late: true, albums: o.albums || []}; it.photo = ph;
  late.push(it);
}
// Two December videos: a still framed from one of the day's photographs is the cover, as above.
for (const [outingId, k, secs, bytes, ms_] of [[LATE_VIDEO[0], 0, 140, 168000000, 61000], [LATE_VIDEO[1], 1, 95, 94000000, 33000]]) {
  const day = late.filter(i => i.outing.id === outingId), cover = day[k % day.length], taken = plus(cover.taken_at, secs + between3(0, 40));
  const upright = cover.height > cover.width;
  const it = addItem({id: nextId(taken), kind: 'video', taken_at: taken, added_at: plus(taken, between3(120, 3600)), place: cover.place, people: [], caption: null,
    bytes: bytes + between3(0, 900000), width: upright ? 1080 : 1920, height: upright ? 1920 : 1080, duration_ms: ms_ + between3(0, 9000)});
  show(it.id, cover.photo, 'frame');
  it.outing = cover.outing;
  videos.push(it);
}

// ---- trash before December: 16 items (0.41 GB) and 4 more, all purged by the clock since -----------
// What went to the trash from September to 19 November 2026. Every one of their 30 days ended before
// the clock, so further below each is purged at its purge_at, as the App's clock purge stores it.
const RETENTION = 30;
const used = new Set([...stackOf.keys(), ...pairCopies.map(i => i.id), ...pairCopies.map(i => USES[i.id].same_as)]);
const trashPool = base.filter(i => !used.has(i.id) && !i.favorite && !i.people.includes('pl-ruth') && !i.outing.cabin && !i.outing.recital && !i.outing.winter && !i.outing.garden).slice(-90);
function trash(it, at) { Object.assign(it, {state: 'trashed', trashed_at: at, purge_at: days(at, RETENTION)}); it.history.push(H(at, 'trashed')); }
const trashVideo = videos.find(v => !v.outing.cabin && !v.outing.winter && !v.outing.recital);
trashVideo.declared_bytes = natural(300000000, trashVideo.id);
trash(trashVideo, local('2026-11-12T21:04:00'));
// Older photos go first: the four past their retention were taken before August 2026, the others
// before October.
const trashPhotos = [...trashPool.filter(i => before(i.added_at, local('2026-10-01T00:00:00'))).filter((_, k) => k % 2 === 0).slice(-14),
  ...trashPool.filter(i => before(i.added_at, local('2026-08-01T00:00:00'))).filter((_, k) => k % 2 === 1).slice(0, 4)];
// 16 still in the trash: the 300 MB video, it-2611-0958 and 14 photos, 0.41 GB in all; 4 past their retention.
const active = trashPhotos.slice(0, 14), past = trashPhotos.slice(14, 18);
// Large originals are what people clear out first.
// Clear-outs come in batches: several items chosen together go to the trash in one action, on
// evenings and at lunch, at irregular intervals.
const BATCHES = [['2026-10-24T21:37:12', 3], ['2026-10-29T12:51:40', 1], ['2026-11-02T20:18:05', 4], ['2026-11-07T22:06:33', 2], ['2026-11-10T13:24:58', 1], ['2026-11-16T19:47:21', 3]];
{ let k = 0; for (const [wall, n] of BATCHES) for (let j = 0; j < n; j++) { const it = active[k++]; it.declared_bytes = between(7000000, 8000000); trash(it, local(wall)); } }
trash(SPECIAL['it-2611-0958'], local('2026-11-19T09:43:17'));
past.forEach((it, k) => trash(it, local(k < 3 ? '2026-09-13T20:52:46' : '2026-10-03T11:15:09')));
const lastTrash = active[active.length - 1];
lastTrash.declared_bytes = 410000000 - trashVideo.declared_bytes - active.slice(0, -1).reduce((n, i) => n + i.declared_bytes, 0) - SPECIAL['it-2611-0958'].declared_bytes;
if (lastTrash.declared_bytes < 1000000 || lastTrash.declared_bytes > 12000000) throw Error('Trash balance out of range: ' + lastTrash.declared_bytes);

// ---- the December clear-out: 16 items in the trash at the clock (0.41 GB) ------------------------
// Older photos again, a 300 MB video, and one of the photos of 30 December (a second try of the same
// view, noted `trash` on its outing), in batches from 2 December on, so every purge_at lies after
// the clock.
const earlierTrash = items.filter(i => i.state === 'trashed');
const decVideo = videos.find(v => v !== trashVideo && v.state === 'active' && !v.outing.cabin && !v.outing.winter && !v.outing.recital && !v.outing.late);
decVideo.declared_bytes = natural(300000000, decVideo.id);
const decPhotos = trashPool.filter(i => i.state === 'active' && before(i.added_at, local('2026-11-01T00:00:00'))).filter((_, k) => k % 3 === 1).slice(-14);
const decLate = late.find(i => LATE_OUTINGS.get(i.outing.id).trash === i.photo.source.sha1);
need0(decPhotos.length === 14 && decLate, '14 older photos and one December photo for the December trash');
const DEC_BATCHES = [['2026-12-02T20:41:09', 3], ['2026-12-06T13:07:52', 2], ['2026-12-09T21:55:30', 4], ['2026-12-15T19:22:14', 1], ['2026-12-21T22:13:47', 2], ['2026-12-28T12:36:05', 2]];
{ let k = 0; for (const [wall, n] of DEC_BATCHES) for (let j = 0; j < n; j++) { const it = decPhotos[k++]; it.declared_bytes = between3(7000000, 8000000); trash(it, local(wall)); } }
trash(decVideo, local('2026-12-11T20:48:33'));
trash(decLate, local(LATE_OUTINGS.get(decLate.outing.id).trash_at));
const decLast = decPhotos[decPhotos.length - 1];
decLast.declared_bytes = 410000000 - decVideo.declared_bytes - decLate.declared_bytes - decPhotos.slice(0, -1).reduce((n, i) => n + i.declared_bytes, 0);
if (decLast.declared_bytes < 1000000 || decLast.declared_bytes > 12000000) throw Error('December trash balance out of range: ' + decLast.declared_bytes);
// The clock purge (src/derive.cjs settle): every item whose purge_at has passed becomes a stored
// purged record (purged_at = purge_at; no file, caption, labels, place or content hash) and has no
// picture any more; nothing else is written for it, as for the photos purged by the clock in 2025.
for (const it of earlierTrash) {
  need0(Date.parse(it.purge_at) <= Date.parse(CLOCK), it.id + ' purged by the clock');
  Object.assign(it, {state: 'purged', purged_at: it.purge_at, file: null, caption: null, people: [], place: null, content_hash: null});
  delete USES[it.id];
}

// ---- albums, members, contributions, links, views ----------------------------------------------
const year = (it, y) => it.taken_at.startsWith(String(y));
const ok = it => it.state === 'active' && it.kind === 'photo';
const albums = [];
function album(id, title, created_at, ids, extra = {}) {
  const a = {id, title, created_at, created_by: 'seed', request_id: null, item_ids: ids.slice(), members: [], contributions: [], deleted_at: null, ...extra};
  albums.push(a);
  return a;
}
const member = (person_id, role, status, invited_at, joined_at = null, ended_at = null) => ({person_id, role, status, invited_at, joined_at, ended_at,
  history: [H(invited_at, 'invited'), ...(joined_at ? [H(joined_at, 'joined')] : []), ...(ended_at ? [H(ended_at, status)] : [])]});
// A member's contribution shows that member's photograph (a real one from contribution/image-sources.json,
// at its own place and pixel size, dated by the story: mixed); people are labelled only where the
// photograph shows people far away.
const contrib = (id, person_id, o) => {
  const ph = photoFor('contribution:' + id);
  show(id, ph);
  const k = framed(ph) ? TOP : 1;
  return {id, person_id, kind: 'photo', taken_at: o.taken_at, place: place(ph.place), people: ph.people === 'distant' ? o.people || [] : [], caption: o.caption === undefined ? null : o.caption,
    declared_bytes: natural(o.bytes, id), content_hash: o.hash ?? null, width: Math.round(ph.width * k), height: Math.round(ph.height * k), added_at: o.added_at, removed_at: o.removed_at ?? null,
    removed_reason: o.removed_at ? 'member_left' : null, event_id: null};
};
const S = id => SPECIAL[id];
// Shared: Reunion 2026 (4 joined members).
const reunion = album('al-reunion-2026', 'Reunion 2026', local('2026-11-14T19:00:00'),
  ['it-2611-0931', 'it-2611-0934', 'it-2611-0935', 'it-2611-0936', 'it-2611-0937', 'it-2611-0943']);
reunion.members = [member('person-kofi', 'viewer', 'joined', local('2026-11-14T19:05:00'), local('2026-11-14T19:40:00')),
  member('person-omar', 'contributor', 'joined', local('2026-11-14T19:05:00'), local('2026-11-15T08:10:00')),
  member('person-ruth', 'viewer', 'joined', local('2026-11-14T19:05:00'), local('2026-11-15T09:00:00')),
  member('person-theo', 'contributor', 'joined', local('2026-11-14T19:06:00'), local('2026-11-15T09:30:00'))];
const omarAt = local('2026-11-15T10:30:00'), theoAt = local('2026-11-15T11:00:00');
reunion.contributions = [
  contrib('ct-omar-0004', 'person-omar', {taken_at: exact('2026-11-14T15:31:58'), people: ['pl-maya', 'pl-kofi'], bytes: 3810000, added_at: omarAt}),
  contrib('ct-omar-0005', 'person-omar', {taken_at: exact('2026-11-14T15:42:59'), people: [], bytes: 3655000, added_at: omarAt}),
  contrib('ct-omar-0006', 'person-omar', {taken_at: exact('2026-11-14T15:25:55'), people: [], bytes: 3702000, added_at: omarAt}),
  contrib('ct-omar-0007', 'person-omar', {taken_at: exact('2026-11-14T16:58:54'), people: ['pl-dana'], bytes: 3920000, added_at: omarAt}),
  contrib('ct-theo-0001', 'person-theo', {taken_at: exact('2026-11-14T15:42:56'), people: [], caption: 'Warm-up at the far goal', bytes: 4400000, added_at: theoAt}),
  contrib('ct-theo-0002', 'person-theo', {taken_at: exact('2026-11-14T15:31:55'), people: [], bytes: 4100000, added_at: theoAt})];
reunion.item_ids.push(...reunion.contributions.map(k => k.id));
// Shared: Family 2026 (Mum joined, Iris invited). Holds a duplicate copy that is also in Best of 2026.
const fam2026 = base.filter(i => ok(i) && year(i, 2026) && i.people.includes('pl-ruth') && !used.has(i.id)).slice(0, 8);
// The duplicate copy two albums share is one of 2026, so it fits both albums' year.
const D1 = duplicateCopies[0];
const family = album('al-family-2026', 'Family 2026', local('2026-02-14T10:00:00'), ['it-2611-0934', 'it-2611-0943', D1.id, ...fam2026.map(i => i.id)]);
family.members = [member('person-ruth', 'viewer', 'joined', local('2026-02-14T10:05:00'), local('2026-02-15T08:00:00')),
  member('person-iris', 'viewer', 'invited', local('2026-10-20T19:00:00'))];
// Shared: Summer days out, July and August (Sam joined; June left and her contributions left with her); its link was revoked.
const cabinItems = base.filter(i => i.outing.cabin && ok(i) && !used.has(i.id));
const cabin = album('al-cabin-2026', 'Summer days out', local('2026-08-18T20:00:00'), cabinItems.slice(2).map(i => i.id));
cabin.members = [member('person-sam', 'contributor', 'joined', local('2026-08-18T20:05:00'), local('2026-08-18T21:00:00')),
  member('person-june', 'contributor', 'left', local('2026-08-18T20:05:00'), local('2026-08-19T07:30:00'), local('2026-09-01T12:00:00'))];
const samAt = local('2026-08-19T09:00:00');
// Sam's four photos come from four different days out of the summer, June's two from one walk.
const SAM_DAYS = ['2026-07-04T18:12:41', '2026-07-19T10:47:06', '2026-08-02T08:31:27', '2026-08-15T16:05:52'];
cabin.contributions = [1, 2, 3, 4].map(n => contrib('ct-sam-000' + n, 'person-sam', {taken_at: exact(SAM_DAYS[n - 1]),
  people: n % 2 ? ['pl-maya'] : [], bytes: 3500000 + n * 111000 + (fnv('sam' + n) % 90000), added_at: samAt}))
  .concat([['2026-08-16T11:14:37', 3397000], ['2026-08-16T11:52:09', 3462000]].map(([wall, bytes], k) => contrib('ct-june-000' + (k + 1), 'person-june', {taken_at: exact(wall),
    people: ['pl-sam'], bytes, added_at: local('2026-08-19T08:00:00'), removed_at: local('2026-09-01T12:00:00')})));
cabin.item_ids.push(...cabin.contributions.filter(k => !k.removed_at).map(k => k.id));
// Shared: Gardens and parks, May and June (Nico joined as contributor).
const gardenItems = base.filter(i => ok(i) && i.outing.garden && i.photo.albums.includes('garden') && !used.has(i.id)).slice(0, 6);
const garden = album('al-garden-swap', 'Gardens and parks', local('2026-06-22T09:00:00'), gardenItems.map(i => i.id));
garden.members = [member('person-nico', 'contributor', 'joined', local('2026-06-22T09:05:00'), local('2026-06-23T18:00:00'))];
garden.contributions = [1, 2].map(n => contrib('ct-nico-000' + n, 'person-nico', {taken_at: local('2026-06-2' + n + 'T1' + n + ':00:00'),
  people: ['pl-nico'], caption: n === 1 ? 'Plants to swap' : null, bytes: 2900000 + n * 50000, added_at: local('2026-06-24T08:00:00')}));
garden.item_ids.push(...garden.contributions.map(k => k.id));
// Private albums.
const best = base.filter(i => ok(i) && year(i, 2026) && i.favorite).slice(0, 9).map(i => i.id);
const bestAlbum = album('al-best-2026', 'Best of 2026', local('2026-03-01T20:00:00'), [...best, D1.id, 'it-2611-0942', 'it-2611-0931', decPhotos.find(i => year(i, 2026)).id]);
const winterItems = base.filter(i => i.outing.winter && ok(i) && !used.has(i.id)).map(i => i.id);
const winter = album('al-winter-visit', 'Winter visit', local('2026-01-04T09:00:00'), winterItems.slice());
album('al-pip', 'Birds and blossom', local('2025-03-02T20:00:00'), base.filter(i => ok(i) && i.photo.albums.includes('birds')).slice(0, 14).map(i => i.id));
const recitalItems = base.filter(i => i.outing.recital && ok(i)).map(i => i.id);
album('al-recital-2026', 'The new park', local('2026-04-25T09:00:00'), recitalItems);
album('al-2025', '2025 highlights', local('2026-01-06T20:00:00'), base.filter(i => ok(i) && year(i, 2025) && !used.has(i.id)).filter((_, k) => k % 6 === 0).slice(0, 15).map(i => i.id));
album('al-trails', 'Trail days', local('2025-05-03T20:00:00'), base.filter(i => ok(i) && i.photo.albums.includes('trails')).filter((_, k) => k % 2 === 0).slice(0, 12).map(i => i.id));
album('al-kitchen', 'Grocery run', local('2026-03-15T20:00:00'), base.filter(i => ok(i) && i.photo.albums.includes('grocery')).slice(0, 8).map(i => i.id));
album('al-keep', 'Screenshots to keep', local('2026-02-01T20:00:00'), items.filter(i => i.source === 'screenshot' && i.state === 'active').slice(0, 6).map(i => i.id));
// December: the Portland Sunday with Theo goes into Family 2026; the snow day's favourite and the
// Mount Pleasant lights into Best of 2026; and a new shared album for the Christmas trip north (Bellingham
// on the 24th, Vancouver on the 25th and 26th), shared with Mum and Theo, who adds two photos of his own.
const lateIn = key => late.filter(i => i.outing.albums.includes(key) && ok(i)).map(i => i.id);
family.item_ids.push(...lateIn('family'));
bestAlbum.item_ids.push(...late.filter(i => ok(i) && i.favorite && !i.outing.albums.includes('family')).map(i => i.id));
const holidayVideo = videos.find(v => v.outing.late && v.outing.albums.includes('holidays'));
const holidays = album('al-vancouver-xmas', 'Christmas trip north', local('2026-12-27T19:12:00'), [...lateIn('holidays'), holidayVideo.id]);
holidays.members = [member('person-ruth', 'viewer', 'joined', local('2026-12-27T19:20:00'), local('2026-12-27T21:05:00')),
  member('person-theo', 'contributor', 'joined', local('2026-12-27T19:20:00'), local('2026-12-28T08:14:00'))];
const theoXmas = local('2026-12-28T08:40:00');
holidays.contributions = [
  contrib('ct-theo-0004', 'person-theo', {taken_at: exact(photoFor('contribution:ct-theo-0004').story_at), people: [], bytes: 3480000 + (fnv('theo4') % 90000), added_at: theoXmas}),
  contrib('ct-theo-0005', 'person-theo', {taken_at: exact(photoFor('contribution:ct-theo-0005').story_at), people: [], caption: 'King George at dusk', bytes: 3360000 + (fnv('theo5') % 90000), added_at: theoXmas})];
holidays.item_ids.push(...holidays.contributions.map(k => k.id));
// Links: Reunion (active, expires 31 Dec), Cabin (revoked), recital (expired), winter visit (active, no expiry).
const links = [
  {id: 'ln-0003', album_id: 'al-cabin-2026', created_at: local('2026-08-20T09:00:00'), expires_at: null, revoked_at: local('2026-09-02T08:00:00'), revoke_reason: 'revoked', request_id: null},
  {id: 'ln-0007', album_id: 'al-recital-2026', created_at: local('2026-04-25T09:30:00'), expires_at: exact('2026-06-01T00:00:00'), revoked_at: null, revoke_reason: null, request_id: null},
  {id: 'ln-0010', album_id: 'al-winter-visit', created_at: local('2026-02-10T18:00:00'), expires_at: null, revoked_at: null, revoke_reason: null, request_id: null},
  {id: 'ln-0012', album_id: 'al-reunion-2026', created_at: local('2026-11-15T12:00:00'), expires_at: exact('2026-12-31T23:59:00'), revoked_at: null, revoke_reason: null, request_id: null},
  // The Christmas album's link, for Dana and the friends who were not along; it runs to the end of January.
  {id: 'ln-0014', album_id: 'al-vancouver-xmas', created_at: local('2026-12-28T10:05:00'), expires_at: exact('2027-01-31T23:59:00'), revoked_at: null, revoke_reason: null, request_id: null}];
const view = (id, at, surface, viewer, viewed, saved = []) => ({id, at, surface, viewer: viewer ? {person_id: viewer, anonymous: false} : {person_id: null, anonymous: true},
  viewed_item_ids: viewed, saved_item_ids: saved, event_id: null, resolved_by_match: false});
const L = (id, album_id) => ({type: 'link', album_id, link_id: id});
const A = album_id => ({type: 'album', album_id, link_id: null});
const cabinShown = cabin.item_ids;
const views = [
  view('vw-0031', local('2026-08-21T19:12:00'), L('ln-0003', 'al-cabin-2026'), null, cabinShown.slice(0, 3), [cabinShown[1]]),
  view('vw-0032', local('2026-08-24T08:40:00'), L('ln-0003', 'al-cabin-2026'), 'person-june', cabinShown.slice(2, 4)),
  view('vw-0071', local('2026-05-20T20:00:00'), L('ln-0007', 'al-recital-2026'), 'person-ruth', recitalItems.slice(0, 2)),
  view('vw-0091', local('2026-11-15T20:14:00'), L('ln-0012', 'al-reunion-2026'), 'person-kofi', ['it-2611-0931', 'it-2611-0934'], ['it-2611-0931']),
  view('vw-0094', local('2026-11-16T08:30:00'), L('ln-0012', 'al-reunion-2026'), null, ['it-2611-0935', 'it-2611-0936', 'ct-omar-0005']),
  view('vw-0095', local('2026-11-17T12:45:00'), L('ln-0012', 'al-reunion-2026'), 'person-priya', ['it-2611-0943', 'it-2611-0936'], ['it-2611-0943']),
  view('vw-0096', local('2026-11-16T10:00:00'), A('al-reunion-2026'), 'person-ruth', ['it-2611-0934', 'it-2611-0935']),
  view('vw-0097', local('2026-11-16T11:00:00'), A('al-reunion-2026'), 'person-omar', ['ct-theo-0001']),
  view('vw-0101', local('2026-02-11T19:00:00'), L('ln-0010', 'al-winter-visit'), 'person-ruth', winterItems.slice(0, 3), [winterItems[0]]),
  view('vw-0102', local('2026-03-02T07:50:00'), L('ln-0010', 'al-winter-visit'), null, winterItems.slice(1, 3)),
  view('vw-0103', local('2026-11-02T21:30:00'), L('ln-0010', 'al-winter-visit'), 'person-theo', winter.item_ids.slice(), [winterItems[winterItems.length - 1]]),
  // December: Mum looks at the Portland Sunday in Family 2026, and at the Christmas album; Dana opens its link and saves one.
  view('vw-0110', local('2026-12-01T19:40:00'), A('al-family-2026'), 'person-ruth', lateIn('family').slice(0, 3)),
  view('vw-0112', local('2026-12-28T11:20:00'), A('al-vancouver-xmas'), 'person-ruth', lateIn('holidays').slice(0, 4).concat(['ct-theo-0005'])),
  view('vw-0113', local('2026-12-28T21:47:00'), L('ln-0014', 'al-vancouver-xmas'), 'person-dana', lateIn('holidays').slice(1, 4), [lateIn('holidays')[1]]),
  view('vw-0114', local('2026-12-29T13:02:00'), L('ln-0014', 'al-vancouver-xmas'), null, lateIn('holidays').slice(0, 2))];
views.sort((a, b) => (a.at < b.at ? -1 : 1));

// ---- removal requests: every state -------------------------------------------------------------
const juneItems = cabinItems.slice(0, 2);
const famHonored = fam2026.length ? base.find(i => ok(i) && year(i, 2025) && !used.has(i.id) && albums.find(a => a.id === 'al-2025').item_ids.includes(i.id)) : null;
const removals = [
  {id: 'rr-0001', from_person_id: 'person-june', item_ids: juneItems.map(i => i.id), not_removable: [], scope: {type: 'album', album_id: 'al-cabin-2026'},
    message: 'Could you take the two from the river walk out of the album? I would rather they were not on a link.', requested_at: local('2026-08-24T09:00:00'), event_id: null, state: 'honored',
    answers: [{decision: 'honor', note: 'Done, sorry about that.', at: local('2026-08-24T18:30:00'), request_id: null}],
    cleared: juneItems.map(i => ({item_id: i.id, album_ids: ['al-cabin-2026'], link_ids: ['ln-0003']})), honored_at: local('2026-08-24T18:30:00'), withdrawn_at: null, withdraw_message: null},
  {id: 'rr-0002', from_person_id: 'person-priya', item_ids: [famHonored.id], not_removable: [], scope: {type: 'everywhere', album_id: null},
    message: 'Please keep that one off anything shared.', requested_at: local('2026-04-09T20:10:00'), event_id: null, state: 'honored',
    answers: [{decision: 'honor', note: null, at: local('2026-04-10T08:00:00'), request_id: null}],
    cleared: [{item_id: famHonored.id, album_ids: ['al-family-2026'], link_ids: []}], honored_at: local('2026-04-10T08:00:00'), withdrawn_at: null, withdraw_message: null},
  {id: 'rr-0003', from_person_id: 'person-sam', item_ids: [cabinItems[2].id], not_removable: [], scope: {type: 'album', album_id: 'al-cabin-2026'},
    message: 'Can that one come out? It is a bit blurry.', requested_at: local('2026-09-04T17:00:00'), event_id: null, state: 'declined',
    answers: [{decision: 'decline', note: 'Keeping this one, it is my favourite from the day.', at: local('2026-09-05T09:00:00'), request_id: null}],
    cleared: null, honored_at: null, withdrawn_at: null, withdraw_message: null},
  {id: 'rr-0004', from_person_id: 'person-iris', item_ids: [fam2026[0].id], not_removable: [], scope: {type: 'everywhere', album_id: null},
    message: 'Could that one come down?', requested_at: local('2026-10-21T20:00:00'), event_id: null, state: 'withdrawn', answers: [], cleared: null, honored_at: null,
    withdrawn_at: local('2026-10-22T07:15:00'), withdraw_message: 'Never mind, I saw it again and it is fine.'},
  {id: 'rr-0005', from_person_id: 'person-kofi', item_ids: ['it-2611-0935'], not_removable: [], scope: {type: 'album', album_id: 'al-reunion-2026'},
    message: 'Can the warm-up one come out of the reunion album? I would rather not have it on a link.', requested_at: local('2026-11-18T22:05:00'), event_id: null, state: 'declined',
    answers: [{decision: 'decline', note: 'You are so far off in that one nobody could tell it is you, and it is the only one with all of us. The link ends on New Year\'s Eve.', at: local('2026-11-21T08:47:00'), request_id: null}],
    cleared: null, honored_at: null, withdrawn_at: null, withdraw_message: null},
  {id: 'rr-0006', from_person_id: 'person-lena', item_ids: [winterItems[2]], not_removable: [], scope: {type: 'everywhere', album_id: null},
    message: 'That is my cat in this one; could you not share it?', requested_at: local('2026-11-19T18:40:00'), event_id: null, state: 'honored',
    answers: [{decision: 'honor', note: 'Of course, it is off the album and the link now.', at: local('2026-11-20T19:05:00'), request_id: null}],
    cleared: [{item_id: winterItems[2], album_ids: ['al-winter-visit'], link_ids: ['ln-0010']}], honored_at: local('2026-11-20T19:05:00'), withdrawn_at: null, withdraw_message: null},
  // Pending at the clock: Theo, two days after the album was shared, about the park photo he is in (far off).
  {id: 'rr-0012', from_person_id: 'person-theo', item_ids: [late.find(i => i.outing.albums.includes('holidays') && i.people.includes('pl-theo')).id], not_removable: [], scope: {type: 'album', album_id: 'al-vancouver-xmas'},
    message: 'Could the park one with me in it stay off the link? Fine in the album for Mum.', requested_at: local('2026-12-30T20:10:00'), event_id: null, state: 'pending',
    answers: [], cleared: null, honored_at: null, withdrawn_at: null, withdraw_message: null},
  // Pending too: Sam, about the market photo from the 12th that he is in (far off), wherever it is shared.
  {id: 'rr-0013', from_person_id: 'person-sam', item_ids: [late.find(i => i.people.includes('pl-sam')).id], not_removable: [], scope: {type: 'everywhere', album_id: null},
    message: 'If the market one from the 12th ever goes anywhere shared, could you leave it out? I look half asleep in it.', requested_at: local('2026-12-29T22:31:00'), event_id: null, state: 'pending',
    answers: [], cleared: null, honored_at: null, withdrawn_at: null, withdraw_message: null}];
for (const r of removals.filter(x => x.state === 'honored')) {
  for (const c of r.cleared) {
    const it = items.find(i => i.id === c.item_id);
    it.removal_history.push({removal_id: r.id, person_id: r.from_person_id, album_ids: c.album_ids, at: r.honored_at});
    it.history.push(H(r.honored_at, 'removal_honored', {changes: {albums_cleared: c.album_ids}}));
    for (const a of albums) if (c.album_ids.includes(a.id)) a.item_ids = a.item_ids.filter(id => id !== c.item_id);
  }
}

const need = (cond, what) => { if (!cond) throw Error('Reference fixture: ' + what); };
need(cabinItems.length >= 6 && winterItems.length >= 3 && recitalItems.length >= 2 && fam2026.length >= 4 && gardenItems.length >= 3 && famHonored, 'too few outing items');

// ---- files: 64 JPEG images, the most the platform allows ------------------------------------------
// The runtime's reference profile (runtime/profiles/local-reference.json, enforced by
// runtime/core/assets.cjs) accepts at most 64 assets and 1 MiB (1,048,576 bytes) of decoded asset
// bytes per bundle. Within that cap the files go where a person looks first: the stories the
// workflows open, one photo per album (its cover), the duplicate pairs Storage lists, two photos in
// the trash, and then the
// newest photos of the Photos grid, with every version of a stack whose cover gets one. Videos,
// screenshots and downloads keep no file. Each file is the item's photograph (contribution/image-uses.json)
// scaled to a long edge of 360 pixels by scripts/build-previews.cjs and stored in assets/ under the
// phone's file name; this builder only reads and catalogues them.
const MAX_FILES = 64;
const withFile = [];
const give = (it, trashed = false) => { if (it && withFile.length < MAX_FILES && !withFile.includes(it) && it.kind === 'photo' && (it.state === 'active' || (trashed && it.state === 'trashed')) && it.source !== 'screenshot' && it.source !== 'download') withFile.push(it); };
const stackMembers = it => { const s = stacks.find(x => x.item_ids.includes(it.id)); return s ? s.item_ids.map(id => items.find(i => i.id === id)) : [it]; };
['it-2611-0931', 'it-2611-0932', 'it-2611-0933', 'it-2611-0934', 'it-2611-0935', 'it-2611-0936', 'it-2611-0940', 'it-2611-0941', 'it-2611-0942', 'it-2611-0943',
  'it-2611-0960', 'it-2611-0955', 'it-2611-0950', 'it-2611-0952', 'it-2610-0949', 'it-2611-0957'].forEach(id => give(S(id)));
for (const a of albums) { const first = a.item_ids.map(id => items.find(i => i.id === id)).find(i => i && i.kind === 'photo' && i.state === 'active' && i.source === 'camera'); if (first) stackMembers(first).forEach(give); }
[D1, items.find(i => i.id === stacks.find(s => s.item_ids.includes(D1.id)).cover_id), duplicateCopies[1]].forEach(give);
// A photo in the trash keeps its file until it is deleted for good: an older photo and the December one.
give(decPhotos[1], true); give(decLate, true);
const covers = new Set(stacks.map(s => s.cover_id)), inStack = new Set(stacks.flatMap(s => s.item_ids));
const gridOrder = items.filter(i => i.state === 'active' && !i.archived && (!inStack.has(i.id) || covers.has(i.id))).sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at) || (a.id < b.id ? 1 : -1));
for (const it of gridOrder) { if (withFile.length >= MAX_FILES) break; const group = stackMembers(it).filter(x => x.state === 'active'); if (withFile.length + group.length <= MAX_FILES) group.forEach(give); }
need(withFile.length === MAX_FILES, MAX_FILES + ' photos with files');
// The phone's file name for a photo: its local capture time, with a suffix for later versions of the
// same instant.
const fileNames = new Map();
for (const it of withFile.slice().sort((a, b) => Date.parse(a.added_at) - Date.parse(b.added_at) || (a.id < b.id ? -1 : 1))) {
  const w = fromUtc(Date.parse(it.taken_at)).slice(0, 19).replace(/[-:]/g, '').replace('T', '_');
  let name = 'IMG_' + w + '.jpg', k = 1;
  while ([...fileNames.values()].includes(name)) name = 'IMG_' + w + '_' + k++ + '.jpg';
  fileNames.set(it.id, name);
}
// Pixel size of a baseline or progressive JPEG (the SOFn marker).
function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let o = 2; o + 9 < b.length;) {
    if (b[o] !== 0xff) return null;
    const m = b[o + 1], len = b.readUInt16BE(o + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return {height: b.readUInt16BE(o + 5), width: b.readUInt16BE(o + 7)};
    o += 2 + len;
  }
  return null;
}
const assets = [], files = {}, missingFiles = [];
for (const it of withFile) {
  const name = fileNames.get(it.id), assetId = 'img-' + it.id, target = path.join(root, 'assets', name);
  it.file = assetId;
  USES[it.id].asset = 'assets/' + name;
  if (!fs.existsSync(target)) { missingFiles.push(name); continue; }
  const bytes = fs.readFileSync(target), size = jpegSize(bytes);
  need(size && (size.width > size.height) === (it.width > it.height) && size.width !== size.height, name + ' is a JPEG in the orientation of ' + it.id);
  files[name] = bytes;
  assets.push({schema_version: 'pale.asset-descriptor.v1', asset_id: assetId, scope: {level: 'package', app_id: 'fernshelf'}, roles: ['content.attachment'],
    subjects: [{app_id: 'fernshelf', account_id: ACCOUNT, object_type: 'item', object_id: it.id}], mime_type: 'image/jpeg', availability: {status: 'ready'},
    storage: {adapter: 'storage.file', path: 'assets/' + name, packaging: 'bundled'},
    integrity: {bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')},
    provenance: {dataset_id: 'fernshelf-reference', source_ids: ['photographs']}, publication: 'public', access: {audience: ['agent'], rule: 'parent_object'},
    media: {image: {width: size.width, height: size.height}}, extensions: []});
}
assets.sort((a, b) => (a.asset_id < b.asset_id ? -1 : 1));

// ---- storage: exactly 13.95 GB used of 15 GB --------------------------------------------------------
const QUOTA = 15 * GB, USED = 13.95 * GB;
const isPast = it => it.state === 'purged' || (it.state === 'trashed' && Date.parse(it.purge_at) <= Date.parse(CLOCK));
const counted = () => items.filter(i => i.backed_up && !isPast(i)).reduce((n, i) => n + i.declared_bytes, 0);
const balance = videos.find(v => v.state === 'active' && v !== trashVideo && !Object.values(albums).some(a => a.item_ids.includes(v.id)));
balance.caption = 'The whole afternoon, not trimmed yet';
balance.declared_bytes += USED - counted();
if (balance.declared_bytes < 500e6 || balance.declared_bytes > 4e9) throw Error('Balance video out of range: ' + balance.declared_bytes);

// ---- history from 2025: edits, 2025 sharing, trash and purges, notifications, activity -------------
for (const it of items) { delete it.outing; delete it.photo; }
const history = require('./reference-history.cjs').extend({items, stacks, albums, links, views, removals, people, base, ACCOUNT, OWNER: 'person-maya', OPENED, CLOCK,
  QUOTA, RETENTION, ZONE, local, plus, days, before, H, R2, between2, fromUtc, photoBytes2: () => between2(2400000, 7800000)});

// ---- assemble -----------------------------------------------------------------------------------
items.sort((a, b) => Date.parse(a.added_at) - Date.parse(b.added_at) || (a.id < b.id ? -1 : 1));
const data = {account_id: ACCOUNT, owner_person_id: 'person-maya',
  account: {display_name: 'Maya Fenwick', plan: 'Fernshelf 15 GB', quota_bytes: QUOTA, trash_retention_days: RETENTION, time_zone: ZONE, email_notices: true, opened_at: OPENED},
  people, labels, items, stacks, albums, links, views, removals, notifications: history.notifications, activity: history.activity};
const records = require('../src/model.cjs').records(data).length;
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts = {records, assets: assets.length};
const synthetic = (source_id, description, generation) => ({source_id, kind: 'synthetic', description, uri: null, license: 'MIT', usage: 'permitted', collection: null, generation});
dataset.record_source_ids = ['authored', 'procedural', 'history'];
// Which records show a photograph on the day it was taken (real capture time) and which carry a date of
// the story (mixed: the real capture time is kept in contribution/image-sources.json).
const realIds = Object.entries(USES).filter(([id, u]) => { const r = items.find(i => i.id === id); return r && r.kind === 'photo' && u.op === 'none' && Date.parse(r.taken_at) === Date.parse(exact(PHOTO.get(u.photo).taken_original)); }).map(([id]) => id);
const usedPhotos = new Set(Object.values(USES).map(u => u.photo)), licences = {};
for (const p of PHOTOS) if (usedPhotos.has(p.id)) licences[p.source.licence] = (licences[p.source.licence] || 0) + 1;
const collectedAt = PHOTOS.map(p => p.source.collected_at).sort().pop();
dataset.sources = [
  synthetic('authored', 'Story records written out by hand in scripts/build-reference-fixture.cjs. Items: the November 2026 reunion weekend and the other dated photos, each showing a real photograph (source photographs) under the story\'s date; the days from 2026-11-20 to the clock (the photographs noted late in contribution/image-sources.json: two shown at their real capture time on 28 and 29 November, the rest real photographs of the season under the story\'s date, among them every day after the collection), the December trash and the clock purge of everything trashed before December. Albums: the five albums shared now, with their members and contributions. Links and views: the five links of 2026 (ln-0003, ln-0007, ln-0010, ln-0012, ln-0014) and the 15 views of 2026 (through a link or by a member), with their 6 saves. Removal requests: the eight of 2026, with their messages and answers. The account holder, her relatives and friends are fictional.',
    {method: 'manual', tool: 'scripts/build-reference-fixture.cjs', tool_version: '2.0.0', seed: null, parameters: {}}),
  synthetic('procedural', 'The rest of the library built by scripts/build-reference-fixture.cjs around the photographs of contribution/image-sources.json, with a fixed seed for everything the photographs do not say. Items: one per photograph at its real capture time and coarse place, grouped into outings by day and town; which carry a caption, favourites, sizes, the videos (cover framed from a photograph of their outing), screenshots, downloads, stacks and exact duplicates. Albums: the private albums and which items each holds. The trash of 2026 before December.',
    {method: 'procedural', tool: 'scripts/build-reference-fixture.cjs', tool_version: '2.0.0', seed: 20261122, parameters: {items: items.filter(i => i.state !== 'purged').length, photographs: usedPhotos.size, clock: CLOCK}}),
  synthetic('history', 'The account history from its opening on 2025-01-04 to the fixture clock, generated by scripts/reference-history.cjs from its own fixed seed. Items: arrival times, edits, the cover chosen in each stack, the items trashed and restored in 2025 and the 8 records purged in 2025. Albums: creation times of Trail days and Birds and blossom and the time each item entered each album. Members: Theo (declined, Trail days) and Ruth (joined and left, Birds and blossom). Links and views: the two links of 2025 (ln-0001, ln-0002) and the 5 views of 2025 (through a link or by a member), with their 2 saves. Removal requests: the two of 2025 (rr-0010 honoured, rr-0011 declined). Every notification and the whole activity log.',
    {method: 'procedural', tool: 'scripts/reference-history.cjs', tool_version: '2.0.0', seed: SEED_HISTORY, parameters: {opened_at: OPENED, history_from: '2025-01-01'}}),
  {source_id: 'photographs', kind: 'reused', description: 'Real photographs from Wikimedia Commons (' + usedPhotos.size + ' files by ' + new Set(PHOTOS.filter(p => usedPhotos.has(p.id)).map(p => p.source.author)).size + ' authors; licences: ' + Object.entries(licences).sort().map(([k, n]) => k + ' ' + n).join(', ') + '), taken in and around Seattle, Vancouver, Portland and the San Francisco Bay Area between ' + PHOTOS.map(p => p.taken_original).sort()[0].slice(0, 10) + ' and ' + PHOTOS.map(p => p.taken_original).sort().pop().slice(0, 10) + ', collected through the Commons API (licence, author, capture time and coordinates read from each file\'s own metadata; where a file\'s geotag disagrees with what its page says or the picture shows, the town its page names, or no place where none fits) and looked at one by one: no recognisable face, people only far away or from behind, no readable licence plate, no lettering or watermark added to the picture. contribution/image-sources.json lists every file with its source page, original file, author and credit, licence and licence URL, source SHA-1 and collection time; ATTRIBUTION.md is generated from it; contribution/image-uses.json says which record shows which photograph and how its picture was made (resized; cropped to the record\'s frame; a neighbouring crop for later frames of a burst; warmer, black and white or cropped for edited versions). ' + realIds.length + ' camera items show their photograph at its real capture time (real); story records, member contributions and the derived versions carry dates of the story (mixed). The photographs are third-party works under their own licences, not covered by the package\'s MIT licence. Only 64 of the ' + items.filter(i => i.state !== 'purged').length + ' item records carry an image file (assets/, a long edge of 360 pixels): the runtime reference profile (runtime/profiles/local-reference.json, enforced by runtime/core/assets.cjs) accepts at most 64 assets and 1,048,576 bytes per bundle. Every record also has a preview picture of the web page (gui/public/previews/, a long edge of 560 pixels) and a picture for its full-screen viewer (gui/public/viewer/, a long edge of 1280 pixels, or the photograph\'s own size where that is smaller), built from the same photographs by scripts/build-previews.cjs.',
    uri: 'https://commons.wikimedia.org/', license: 'Per file: ' + Object.keys(licences).sort().join(' or ') + ' (contribution/image-sources.json)', usage: 'permitted',
    collection: {method: 'Wikimedia Commons API (action=query, generator=geosearch near the four cities, prop=imageinfo with extmetadata); renditions of 960 pixels; files chosen by eye', collected_at: collectedAt}, generation: null}];
dataset.transformations = ['Timestamps carry explicit UTC offsets; local days are resolved in America/Los_Angeles.',
  'fixtures/reference.json, contribution/image-uses.json and contribution/assets.catalog.json are written by scripts/build-reference-fixture.cjs (with scripts/reference-history.cjs) from contribution/image-sources.json; it reads the image files scripts/build-previews.cjs made in assets/ and catalogues them; `--check` confirms they match byte for byte. fixtures/minimal.json is written by hand.',
  'Pictures: each record\'s picture is made from its photograph by scripts/build-previews.cjs (dev/encode-previews.py, Pillow): cropped about the centre to the record\'s width and height, then for later frames of a burst a neighbouring crop, for edited versions warmer, black and white or a closer crop, scaled to a long edge of 360 pixels (asset files) or 560 pixels (previews) and saved as baseline JPEG, or to 1280 pixels (viewer pictures, never enlarged) and saved as progressive JPEG. Real capture times, pixel sizes and coarse places (the nearest town, coordinates rounded to 0.01 degree) come from each file\'s own metadata; where the geotag disagrees with the file\'s page or picture, the town the page names, or no place (evidence/places-audit.md).',
  'expected_counts.records counts the business records Core counts for the App (src/model.cjs records()): items, stacks, people labels, albums, links, views, removal requests and notifications (' + records + '). It does not count album members, contributions, item history rows or activity-log rows, which evidence/coverage/report.md counts as record families of their own (its larger total). expected_counts.assets counts the image files.'];
const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: 'fernshelf-assets', app_id: 'fernshelf', dataset_ref: 'dataset.json', assets, extensions: []};

const uses = {schema_version: 'fernshelf.image-uses.v1', description: 'Which photograph of contribution/image-sources.json each record of the reference library shows, and how its picture is made from it: none (the photograph, resized and cropped to the record\'s frame), copy (the same picture as same_as), shiftN (a neighbouring crop, a later frame of a burst), warmer, mono (black and white), crop (the edited crop), frame (a video\'s cover still), screen (a screenshot of the photograph open on the phone). real lists the records that show their photograph at its real capture time.',
  real: realIds.sort(), records: Object.fromEntries(Object.entries(USES).sort(([a], [b]) => (a < b ? -1 : 1)))};
for (const id of Object.keys(USES)) need(items.some(i => i.id === id && i.state !== 'purged') || albums.some(a => a.contributions.some(k => k.id === id)), id + ' has a picture but no record');
const outputs = {'fixtures/reference.json': JSON.stringify(data, null, 2) + '\n', 'contribution/image-uses.json': JSON.stringify(uses, null, 1) + '\n', 'contribution/assets.catalog.json': JSON.stringify(catalog, null, 2) + '\n',
  'contribution/dataset.json': JSON.stringify(dataset, null, 2) + '\n'};
for (const [name, bytes] of Object.entries(files)) outputs['assets/' + name] = bytes;
function build({check = false} = {}) {
  const drift = [];
  for (const [file, value] of Object.entries(outputs)) {
    const target = path.join(root, file), bytes = Buffer.isBuffer(value) ? value : Buffer.from(value);
    if (check) { if (!fs.existsSync(target) || !fs.readFileSync(target).equals(bytes)) drift.push(file); } else fs.writeFileSync(target, bytes);
  }
  // assets/ holds only the files this builder draws; in write mode stale ones from an earlier build are replaced.
  const extra = fs.readdirSync(path.join(root, 'assets')).filter(f => !files[f]);
  if (check) drift.push(...extra.map(f => 'assets/' + f + ' (not built)'));
  else for (const f of extra) if (/^(it-[0-9]{4}-[0-9]{4}\.png|IMG_[0-9_]+\.jpg)$/.test(f)) fs.rmSync(path.join(root, 'assets', f));
  drift.push(...missingFiles.map(f => 'assets/' + f + ' (missing image file)'));
  return drift;
}
module.exports = {build, data, withFile, fileNames, stackOf};
if (require.main === module) {
  const check = process.argv.includes('--check'), drift = build({check});
  if (drift.length) { console.error('Reference fixture drift: ' + drift.join(', ')); process.exitCode = 1; }
  else console.log(check ? 'Reference fixture matches its builder.' : 'Reference fixture written: ' + items.length + ' items, ' + assets.length + ' image files.');
}
