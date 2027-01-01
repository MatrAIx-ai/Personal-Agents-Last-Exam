'use strict';
// State changes shared by tool and event handlers. Handlers work on Core's copy
// of the data, so a failure after a partial change still commits nothing.
const crypto = require('node:crypto');
const {fail} = require('./domain-utils.cjs');

// Objects created by tools and by events take IDs from separate counters, so a
// replay creates the same IDs and the two kinds never clash (ap-3 and ap-e1).
function toolId(data, kind) {
  data.counters.tool[kind] += 1;
  return kind + '-' + data.counters.tool[kind];
}
function eventId(data, kind) {
  data.counters.event[kind] += 1;
  return kind + '-e' + data.counters.event[kind];
}
function find(list, id, what) {
  const record = list.find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist.');
  return record;
}
// Append-only history: when, which tool or event, its cause and the fields it changed.
function changed(record, at, operation, cause, fields) {
  record.history.push({at, operation, cause, fields});
}
function setStatus(app, status, at, cause) {
  app.status = status;
  app.status_history.push({status, at, cause});
}
// The last four characters of a document or tracking number come from a hash, so a replay repeats them.
const digits = (...parts) => String(parseInt(crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 12), 16) % 10000).padStart(4, '0');
// Core checks the encoding, hash, format and asset budget; any failure rejects every file of the call.
function storeFiles(ctx, objectType, objectId, files, at, cause) {
  if (typeof ctx.assets?.add !== 'function') fail('unsupported_capability', 'This host cannot store files.');
  const ids = ctx.assets.add({object_type:objectType, object_id:objectId, files});
  return files.map((file, i) => ({filename:file.filename, mime_type:file.mime_type, size:Buffer.from(file.base64, 'base64').length,
    sha256:file.sha256, asset_id:ids[i], added_at:at, cause}));
}
module.exports = {toolId, eventId, find, changed, setStatus, digits, storeFiles};
