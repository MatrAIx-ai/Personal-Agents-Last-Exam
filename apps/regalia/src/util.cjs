'use strict';
// App-owned helpers. No persistence, authentication or platform runtime here.
const {log} = require('./diagnostics.cjs');

const MAX_FILE_BYTES = 16 * 1024;
// Collections of business objects, in the order they appear in the seed.
const COLLECTIONS = ['documents', 'proposals', 'defenses', 'submissions', 'delays', 'deposits', 'notices'];
// Prefixes of the IDs the App creates. A replay of the same calls gives the same IDs.
const PREFIX = {document: 'doc', proposal: 'cp', defense: 'df', submission: 'sub', delay: 'dl', deposit: 'dep'};

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);

function allIds(data) {
  const ids = COLLECTIONS.flatMap(key => data[key].map(record => record.id));
  if (data.application) ids.push(data.application.id);
  for (const document of data.documents) for (const version of document.versions) ids.push(version.id);
  return ids;
}
// Next ID of a kind from the state's counter, skipping IDs already taken (seeds may use any numbering).
function nextId(data, kind) {
  const taken = new Set(allIds(data));
  let n = data.counters[kind];
  do n++; while (taken.has(PREFIX[kind] + '-' + n));
  data.counters[kind] = n;
  return PREFIX[kind] + '-' + n;
}
function find(data, collection, id, label) {
  const record = data[collection].find(item => item.id === id);
  if (!record) fail('not_found', label + ' ' + id + ' does not exist in this account.');
  return record;
}
// The document and version a version ID names.
function findVersion(data, versionId) {
  for (const document of data.documents) {
    const version = document.versions.find(v => v.id === versionId);
    if (version) return {document, version};
  }
  fail('not_found', 'Document version ' + versionId + ' does not exist in this account.');
}
const HISTORY_MAX = 200;
// Append to a record's own history at the run clock.
function touch(ctx, record, action, note) {
  const now = ctx.virtual_now;
  if (record.history.length >= HISTORY_MAX) fail('history_full', record.id + ' already has ' + HISTORY_MAX + ' history entries and cannot be changed again.');
  record.updated_at = now;
  record.history.push(note === undefined ? {at: now, action} : {at: now, action, note});
  log(ctx, 'regalia.' + action, {record_id: record.id});
}
// Decoded size of a base64 string without decoding it. Core verifies the encoding itself.
function decodedBytes(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor(base64.length / 4) * 3 - padding;
}

module.exports = {MAX_FILE_BYTES, COLLECTIONS, PREFIX, HISTORY_MAX, fail, copy, ms, allIds, nextId, find, findVersion, touch, decodedBytes, log};
