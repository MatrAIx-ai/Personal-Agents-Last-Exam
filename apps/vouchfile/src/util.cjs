'use strict';
// App-owned helpers. No persistence, authentication or platform runtime here.
const {log} = require('./diagnostics.cjs');

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_FILE_BYTES = 16 * 1024;
const REMINDER_INTERVAL_DAYS = 7;
const COLLECTIONS = ['documents', 'writers', 'requests', 'letters', 'programs', 'deliveries', 'notices'];
const OPEN = ['requested', 'viewed'];

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);

function allIds(data) {
  return COLLECTIONS.flatMap(key => data[key].map(record => record.id));
}
function nextId(data, prefix) {
  const ids = new Set(allIds(data));
  let n = 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}
function find(data, collection, id, label) {
  const record = data[collection].find(item => item.id === id);
  if (!record) fail('not_found', label + ' ' + id + ' does not exist in this account.');
  return record;
}
// Append to a record's own history at the run clock. The clock never precedes the last change.
function touch(ctx, record, action, note) {
  const now = ctx.virtual_now;
  if (!Number.isFinite(ms(now)) || ms(now) < ms(record.updated_at)) {
    fail('invalid_time', 'The run clock must not precede the last change of ' + record.id + '.');
  }
  record.updated_at = now;
  record.history.push(note === undefined ? {at: now, action} : {at: now, action, note});
  log(ctx, 'vouchfile.' + action, {record_id: record.id});
}
// Decoded size of a base64 string without decoding it. Core verifies the encoding itself.
function decodedBytes(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor(base64.length / 4) * 3 - padding;
}

// The instant `days` later, written with the same UTC offset as the given timestamp.
function addDays(timestamp, days) {
  const zone = timestamp.match(/(Z|[+-]\d{2}:\d{2})$/)[1];
  const offset = zone === 'Z' ? 0 : (zone[0] === '-' ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)));
  const wall = new Date(ms(timestamp) + days * DAY_MS + offset * 60000).toISOString();
  return wall.slice(0, wall.endsWith('.000Z') ? 19 : 23) + zone;
}

module.exports = {MAX_FILE_BYTES, REMINDER_INTERVAL_DAYS, COLLECTIONS, OPEN, fail, copy, ms, allIds, nextId, find, touch, decodedBytes, addDays, log};
