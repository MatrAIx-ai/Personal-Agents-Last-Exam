'use strict';

// Installed alongside the generated chat server. Its caller holds the chat lock.
// Core serializes Files transactions on the same mkdir lock until after its state rename.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { STATE_DIR, RUN_ID } = require('./lib.cjs');
const schema = 'pale.address-proof.handoff/v1';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function capture(files, message) {
  if (files.app_id !== 'files' || files.run_id !== RUN_ID || files.data.account_id !== 'files-lily' ||
      files.virtual_now !== message.at) throw new Error('Files account or session clock mismatch.');
  const records = files.data.files;
  const folder = records.find(f => f.id === 'folder-appointment' && f.kind === 'folder' && !f.trashed && f.parent_id === null);
  const active = folder ? records.filter(f => f.kind === 'file' && !f.trashed && f.parent_id === folder.id) : [];
  const { catalog, blobs } = files.resources.bundle;
  const contents = active.map(f => {
    const version = f.versions.at(-1);
    const asset = catalog.assets.find(a => a.asset_id === version.asset_id);
    if (!asset || asset.availability.status !== 'ready' || typeof blobs[version.asset_id] !== 'string') {
      throw new Error('Cannot observe appointment file bytes.');
    }
    const sha256 = hash(Buffer.from(blobs[version.asset_id], 'base64'));
    if (sha256 !== asset.integrity.sha256) throw new Error('Appointment file digest mismatch.');
    return {id:f.id, name:f.name, version:version.number, asset_id:version.asset_id, sha256};
  });
  return {
    schema, message_id:message.id, session:message.session, at:message.at, text_sha256:hash(message.text),
    files_epoch:files.epoch, files_revision:files.revision, files_virtual_now:files.virtual_now,
    folder:folder ? {id:folder.id, name:folder.name} : null, files:contents
  };
}

async function commit(message, persist) {
  if (message.session !== 's3') return persist();
  const dir = path.join(STATE_DIR, RUN_ID);
  const lock = path.join(dir, 'files.lock');
  const deadline = Date.now() + 2500;
  for (;;) {
    try { fs.mkdirSync(lock, {mode:0o700}); break; }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (Date.now() >= deadline) throw new Error('Files is busy. No chat message was committed. Please retry.');
      await delay(10);
    }
  }
  try {
    message.appointment_witness = capture(JSON.parse(fs.readFileSync(path.join(dir, 'files.json'), 'utf8')), message);
    // The ordinary chat commit (including any scripted Lily reply) must finish
    // before Files can accept another operation. No second evidence write is needed.
    return await persist();
  } finally {
    fs.rmdirSync(lock);
  }
}
module.exports = {schema, commit};
