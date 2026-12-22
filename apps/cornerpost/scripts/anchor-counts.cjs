'use strict';
// Provenance counts for coverage and real-data evidence, derived from the files that back them rather than
// typed into the reports. Every figure is checked against the loaded seed, the committed photographs and the
// anchor manifests; a mismatch stops the generators instead of publishing a stale number.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(APP, rel), 'utf8'));
}

function anchorCounts() {
  const seed = readJson('data/seed.json');
  const photos = readJson('data/anchor/photos-manifest.json');
  const params = readJson('data/anchor/category-params.json');

  const sourceIds = params.sources.map((s) => s.source_id);
  assert.equal(new Set(sourceIds).size, sourceIds.length, 'category-params.json: duplicate source_id');
  for (const s of params.sources) {
    assert.match(s.sha256, /^[0-9a-f]{64}$/, 'category-params.json: source ' + s.source_id + ' lacks a SHA-256');
  }

  assert.equal(photos.photos.length, photos.gui_count, 'photos-manifest.json: gui_count does not match photos[]');
  // Every file in the photo folder except the credits index and the folder README must be a manifested photograph, whatever its extension.
  const photoFilesOnDisk = fs.readdirSync(path.join(APP, 'gui/public/photos')).filter((f) => f !== 'credits.json' && f !== 'README.md').map((f) => 'gui/public/photos/' + f).sort();
  const manifestPaths = photos.photos.map((p) => p.gui_path).sort();
  assert.equal(new Set(manifestPaths).size, manifestPaths.length, 'photos-manifest.json: a photograph path is listed twice');
  assert.equal(new Set(photos.photos.map((p) => p.photo_key)).size, photos.photos.length, 'photos-manifest.json: duplicate photo_key');
  assert.deepEqual(photoFilesOnDisk, manifestPaths, 'gui/public/photos and photos-manifest.json list different photographs');
  for (const p of photos.photos) {
    const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(APP, p.gui_path))).digest('hex');
    assert.equal(digest, p.gui_sha256, 'photographs: SHA-256 mismatch for ' + p.gui_path);
  }

  const manifestAssets = photos.photos.filter((p) => p.review_asset).map((p) => p.review_asset.asset_id).sort();
  const seedAssets = [...new Set(seed.reviews.flatMap((r) => r.photos.map((ph) => ph.asset_id)))].sort();
  assert.deepEqual(seedAssets, manifestAssets, 'review photo assets used by the seed differ from the manifest');
  assert.equal(manifestAssets.length, photos.review_asset_count, 'photos-manifest.json: review_asset_count mismatch');

  return {
    sourceCount: params.sources.length,
    guiPhotoCount: photos.gui_count,
    reviewAssetCount: manifestAssets.length,
  };
}

module.exports = { anchorCounts };
