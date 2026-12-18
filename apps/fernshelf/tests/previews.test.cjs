'use strict';
// The web page's preview pictures (gui/public/previews/, page assets served by the Host, never over
// MCP) match the reference library: `node scripts/build-previews.cjs --check`.
const test = require('node:test');
const assert = require('node:assert/strict');
const {check} = require('../scripts/build-previews.cjs');
const {scenesOf} = require('../dev/preview-scenes.cjs');
const data = require('../fixtures/reference.json');

test('every record of the reference library has exactly one preview, in its orientation; asset-backed previews are their assets', () => {
  const r = check();
  assert.deepEqual(r.problems, []);
  const live = data.items.filter(i => i.state !== 'purged').length, contributions = data.albums.reduce((n, a) => n + a.contributions.length, 0);
  assert.equal(r.records, live + contributions);
  assert.equal(r.files, r.records);
  assert.equal(r.counts.asset, data.items.filter(i => i.file).length);
});

test('the scene list: one generated scene per group of records that show the same picture', () => {
  const {plan, scenes} = scenesOf(data);
  const byId = new Map(data.items.map(i => [i.id, i]));
  // Items of one stack, and items with the same content hash, never get two generated scenes.
  for (const s of data.stacks) assert.ok(s.item_ids.filter(id => plan[id]?.how === 'scene').length <= 1, s.id);
  const hashes = new Map();
  for (const i of data.items) if (i.content_hash && plan[i.id]) { const k = i.content_hash; hashes.set(k, [...(hashes.get(k) || []), i.id]); }
  for (const ids of hashes.values()) assert.ok(ids.filter(id => plan[id].how === 'scene').length <= 1, ids.join());
  // Videos get a still of their scene as a cover; nothing deleted for good gets a picture.
  for (const i of data.items) {
    if (i.state === 'purged') assert.equal(plan[i.id], undefined, i.id);
    if (i.kind === 'video') assert.equal(plan[i.id].how, 'scene', i.id);
  }
  for (const s of scenes) { assert.ok(!/\bsc-|it-\d|ct-/.test(s.prompt), 'no record ID in a prompt'); assert.ok(s.items.every(id => plan[id])); }
  assert.ok(scenes.every(s => s.kind !== 'video-cover' || byId.get(s.record).kind === 'video'));
});
