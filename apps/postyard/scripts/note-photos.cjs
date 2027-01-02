'use strict';
// Attach the licensed note photos to the seeded notes that show them, so each photo
// belongs to the note's own stored image (image_asset_id) instead of its note id.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {imageSize} = require('../src/images.cjs');

const notePhotos = {
  'gui-demo': [
    ['ac-0003:n8', 'note-photo-cat-keyboard', 'cat-keyboard'],
    ['ac-0014:n4', 'note-photo-whiteboard', 'whiteboard'],
    ['ac-0002:n6', 'note-photo-homelab', 'homelab'],
    ['ac-0012:n4', 'note-photo-conference-hallway', 'conference-hallway'],
  ],
  'later-2026': [
    ['ac-0001:n48', 'note-photo-archive-shelf', 'homelab'],
    ['ac-0021:n24', 'note-photo-jig-drawing', 'whiteboard'],
  ],
};

function photoEntry(asset_id, file) {
  const bytes = fs.readFileSync(path.join(__dirname, '..', 'assets', 'note-photos', file + '.jpg'));
  const info = imageSize(bytes);
  return {
    asset_id, role: 'note', mime: 'image/jpeg', width: info.width, height: info.height,
    byte_length: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    bytes_base64: bytes.toString('base64'),
  };
}

function attachNotePhotos(seed, partition) {
  for (const [noteId, assetId, file] of notePhotos[partition] || []) {
    const note = (seed.notes || []).find(item => item.id === noteId);
    if (!note) throw Error('Missing note ' + noteId + ' in ' + partition);
    note.image_asset_id = assetId;
    seed.media = seed.media || [];
    if (!seed.media.some(item => item.asset_id === assetId)) seed.media.push(photoEntry(assetId, file));
  }
  return seed;
}

module.exports = {attachNotePhotos, notePhotos};
