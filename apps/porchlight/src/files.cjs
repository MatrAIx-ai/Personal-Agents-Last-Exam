'use strict';
// Files as Core assets. A shared document, a care note's photo, a message's attachment and a family member's profile photo
// are each stored by Core under the record they belong to; the record keeps the asset ID with the file's name, type and size, and the bytes are read
// back through Core's asset reader.
const {fail} = require('./util.cjs');

// A JPEG's width and height, from its first frame header (SOF0 to SOF15, other than DHT, JPG and DAC). Core stores an
// image only with them (media.image).
function jpegSize(bytes) {
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) break;
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { i += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return {width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5)};
    }
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  fail('invalid_attachment', 'The JPEG file has no readable frame header.');
}
// A PNG's width and height, from its IHDR chunk, which always comes first.
function pngSize(bytes) {
  if (bytes.length < 33 || bytes.toString('ascii', 12, 16) !== 'IHDR') fail('invalid_attachment', 'The PNG file has no readable header.');
  return {width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)};
}
const IMAGE_SIZE = {'image/jpeg': jpegSize, 'image/png': pngSize};

// Files delivered with an event or a message are stored by Core as assets of their document, care note or message; Core
// checks each file's SHA-256 and signature. A photo goes with its width and height. The record keeps the asset ID with
// the file's name, type and size.
function store(ctx, objectType, objectId, files) {
  if (!files.length) return [];
  if (!ctx.assets?.add) fail('unsupported_capability', 'Storing a file needs Core\'s asset writer.');
  const ids = ctx.assets.add({object_type: objectType, object_id: objectId, files: files.map(f => {
    const file = {filename: f.filename, mime_type: f.mime_type, base64: f.base64, sha256: f.sha256};
    if (IMAGE_SIZE[f.mime_type]) file.media = {image: IMAGE_SIZE[f.mime_type](Buffer.from(f.base64, 'base64'))};
    return file;
  })});
  return files.map((f, k) => ({asset_id: ids[k], filename: f.filename, mime_type: f.mime_type, size_bytes: Buffer.from(f.base64, 'base64').length}));
}

// A file's bytes come from Core's asset reader, which applies the task policy and the platform's resource registration
// (runtime/registrations/porchlight.json). When it refuses, or the bytes are declared missing, the file is null.
function read(ctx, assetId) {
  if (!ctx.assets?.read) fail('unsupported_capability', 'Reading a file needs Core\'s asset reader.');
  try {
    const f = ctx.assets.read(assetId);
    return {asset_id: assetId, filename: f.filename, mime_type: f.mime_type, base64: f.base64, sha256: f.sha256};
  } catch (error) {
    if (['not_available', 'unavailable'].includes(error.code)) return null;
    throw error;
  }
}

// Core holds at most 64 files and 1 MiB for one account, the agency's and the family's together. The family's own files
// are limited to a part of it, so that an upload never leaves the agency's documents, notes and messages without room:
// every household's seed has room for at least 16 more files and 0.6 MiB, and at least 3 files are left for the agency once the family has used its share. A profile photo counts too, also after another
// one took its place: Core keeps the bytes of every file it was given.
const FAMILY_FILES = 16, FAMILY_BYTES = 512 * 1024;
function familyRoom(data, files) {
  const own = [...data.messages.filter(m => m.sender === 'family').flatMap(m => m.attachments ?? []), ...data.family.flatMap(m => (m.photo ? [m.photo] : []))];
  const replaced = data.family.map(m => m.replaced_photos ?? {files: 0, size_bytes: 0});
  const count = own.length + replaced.reduce((n, r) => n + r.files, 0) + files.length;
  const bytes = own.reduce((n, a) => n + a.size_bytes, 0) + replaced.reduce((n, r) => n + r.size_bytes, 0) + files.reduce((n, f) => n + Buffer.from(f.base64, 'base64').length, 0);
  if (count > FAMILY_FILES || bytes > FAMILY_BYTES) {
    fail('files_full', 'The files your family sends are limited to ' + FAMILY_FILES + ' and ' + FAMILY_BYTES / 1024 + ' KiB in all; with ' + (files.length === 1 ? 'this one' : 'these') + ' it would be ' + count + ' and ' + Math.ceil(bytes / 1024) + ' KiB. Nothing was saved.');
  }
}

module.exports = {store, read, familyRoom, FAMILY_FILES, FAMILY_BYTES};
