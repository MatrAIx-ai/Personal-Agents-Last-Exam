'use strict';
// The pictures of the reference library: the 64 asset files and the web page's previews
// (gui/public/previews/, page assets served by the Host, never over MCP) are all made from the real
// photographs of contribution/image-sources.json: `node scripts/build-previews.cjs --check`.
const test = require('node:test');
const assert = require('node:assert/strict');
const {check} = require('../scripts/build-previews.cjs');
const data = require('../fixtures/reference.json');
const uses = require('../contribution/image-uses.json');
const sources = require('../contribution/image-sources.json');

test('every record of the reference library has exactly one preview, in its orientation; asset-backed previews are their assets', () => {
  const r = check();
  assert.deepEqual(r.problems, []);
  const live = data.items.filter(i => i.state !== 'purged').length, contributions = data.albums.reduce((n, a) => n + a.contributions.length, 0);
  assert.equal(r.records, live + contributions);
  assert.equal(r.files, r.records);
  assert.equal(r.counts.asset, data.items.filter(i => i.file).length);
});

test('every picture shows a catalogued photograph with an allowed licence; versions of one shot share one photograph', () => {
  const photo = new Map(sources.photos.map(p => [p.id, p]));
  for (const [id, u] of Object.entries(uses.records)) {
    const p = photo.get(u.photo);
    assert.ok(p, id);
    assert.ok(['CC0', 'Public domain'].includes(p.source.licence) || /^CC BY \d\.\d$/.test(p.source.licence), id + ' ' + p.source.licence);
    assert.ok(!/SA|NC|ND/.test(p.source.licence), id);
  }
  // Items of one stack and items with the same content hash show the same photograph; a burst may
  // instead be consecutive real frames: one author, one place, taken within a minute.
  for (const s of data.stacks) {
    const shown = [...new Set(s.item_ids.filter(i => uses.records[i]).map(i => uses.records[i].photo))].map(id => photo.get(id));
    if (shown.length === 1) continue;
    assert.equal(s.kind, 'burst', s.id);
    assert.equal(new Set(shown.map(p => p.source.author + ' / ' + p.place)).size, 1, s.id);
    const times = shown.map(p => Date.parse(p.taken_original + 'Z'));
    assert.ok(Math.max(...times) - Math.min(...times) <= 60000, s.id);
  }
  const byHash = new Map();
  for (const i of data.items) if (i.content_hash && uses.records[i.id]) byHash.set(i.content_hash, [...(byHash.get(i.content_hash) || []), uses.records[i.id].photo]);
  for (const list of byHash.values()) assert.equal(new Set(list).size, 1);
  // Nothing deleted for good has a picture; a video shows a still framed from a photograph.
  for (const i of data.items) {
    if (i.state === 'purged') assert.equal(uses.records[i.id], undefined, i.id);
    else if (i.kind === 'video') assert.equal(uses.records[i.id].op, 'frame', i.id);
  }
  // Labelled people only on photographs where people are far away or seen from behind.
  for (const i of [...data.items, ...data.albums.flatMap(a => a.contributions)]) if (i.people && i.people.length && uses.records[i.id]) {
    assert.equal(photo.get(uses.records[i.id].photo).people, 'distant', i.id);
  }
  // A record listed as real shows its photograph at the photograph's own capture time.
  for (const id of uses.real) assert.equal(uses.records[id].op, 'none', id);
});

test('ATTRIBUTION.md lists every photograph and is generated from the catalogue', () => {
  const fs = require('node:fs'), path = require('node:path');
  assert.equal(fs.readFileSync(path.join(__dirname, '../ATTRIBUTION.md'), 'utf8'), require('../scripts/attribution.cjs').text());
  for (const p of sources.photos) assert.ok(fs.readFileSync(path.join(__dirname, '../ATTRIBUTION.md'), 'utf8').includes(p.source.page_url), p.id);
});
