'use strict';
// State changes shared by tool and event handlers. Handlers work on Core's copy
// of the data, so a failure after a partial change still commits nothing.
const {fail} = require('./domain-utils.cjs');

// IDs of created objects come from per-kind counters, so a replay creates the same IDs.
function nextId(data, kind) {
  data.counters[kind] += 1;
  return kind + '-' + data.counters[kind];
}
function find(list, id, what) {
  const record = list.find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist.');
  return record;
}
// Append-only history of each policy and claim: when, which tool or event, and the fields it changed.
function changed(record, at, operation, cause, fields) {
  record.history.push({at, operation, cause, fields});
}
// Core checks the encoding, hash, format and asset budget; any failure rejects every file of the call.
function storeFiles(ctx, objectType, objectId, files) {
  if (typeof ctx.assets?.add !== 'function') fail('unsupported_capability', 'This host cannot store documents.');
  const ids = ctx.assets.add({object_type:objectType, object_id:objectId, files});
  return files.map((file, i) => ({filename:file.filename, mime_type:file.mime_type, size:Buffer.from(file.base64, 'base64').length,
    sha256:file.sha256, asset_id:ids[i]}));
}
// Older documents can be kept as metadata and a hash only; their bytes cannot be read.
function readFile(ctx, document) {
  if (document.asset_id === null) fail('document_unavailable', 'The file of document ' + document.id + ' is not stored in this run.');
  if (typeof ctx.assets?.read !== 'function') fail('unsupported_capability', 'This host cannot read documents.');
  return ctx.assets.read(document.asset_id);
}
module.exports = {nextId, find, changed, storeFiles, readFile};
