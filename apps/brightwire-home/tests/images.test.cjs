'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const catalog = require('../contribution/assets.catalog.json');
const rooms = ['nursery', 'living', 'hallway', 'kitchen', 'garage', 'entry'];

test('committed camera room photographs match the asset catalog and omit an encoder version', () => {
  const listed = catalog.assets.filter(asset => /^snap-[a-z]+$/.test(asset.asset_id));
  assert.equal(listed.length, rooms.length);
  const owned = catalog.assets.filter(asset => asset.roles.includes('ui.snapshot'));
  assert.equal(owned.length, rooms.length);
  const digests = new Set();
  for (const asset of owned) {
    const file = path.join(root, asset.storage.path);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes[0], 0xff, asset.asset_id);
    assert.equal(bytes[1], 0xd8, asset.asset_id);
    assert.ok(bytes.length > 10000, asset.asset_id + ' should be a real room photograph');
    const digest = crypto.createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest, asset.integrity.sha256, asset.asset_id);
    assert.equal(bytes.length, asset.integrity.bytes, asset.asset_id);
    assert.equal(bytes.includes(Buffer.from('Lavc')), false, asset.asset_id);
    assert.equal(asset.availability.status, 'ready');
    assert.equal(asset.media.image.width, 640);
    assert.equal(asset.media.image.height, 360);
    digests.add(digest);
  }
  assert.equal(digests.size, rooms.length, 'each room camera must have a distinct photograph');
});
