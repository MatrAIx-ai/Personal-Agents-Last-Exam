'use strict';
// App-owned helpers. No persistence, authentication or platform runtime here.
const {log} = require('./diagnostics.cjs');

// Collections of business objects, in the order they appear in the seed.
const COLLECTIONS = ['caregivers', 'visits', 'changes', 'offers', 'records', 'disputes', 'notices'];
// Per-kind counters for IDs the App creates. A replay of the same calls gives the same IDs.
const COUNTERS = {visit: 'v', change: 'cr', offer: 'of', record: 'tr', dispute: 'dp', authorization: 'au'};

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);

function allIds(data) {
  const ids = [];
  for (const key of COLLECTIONS) for (const record of data[key]) ids.push(record.id);
  for (const period of data.authorization.periods) ids.push(period.id);
  return ids;
}
// Next ID of a kind from the state's counter, skipping IDs already taken (seeds may use any numbering).
function nextId(data, kind) {
  const taken = new Set(allIds(data));
  let n = data.counters[kind];
  do n++; while (taken.has(COUNTERS[kind] + '-' + n));
  data.counters[kind] = n;
  return COUNTERS[kind] + '-' + n;
}
function find(data, collection, id, label) {
  const record = data[collection].find(item => item.id === id);
  if (!record) fail('not_found', label + ' ' + id + ' does not exist in this account.');
  return record;
}
// A record keeps at most HISTORY_MAX history entries (the seed schema's limit). The last place is kept for an
// action that closes the record for good, so a visit with a long history can still be cancelled or recorded.
const HISTORY_MAX = 200;
const CLOSING_ACTIONS = ['cancelled', 'completed', 'caregiver_no_show'];
// Append to a record's history at the run clock.
function touch(ctx, record, action, extra) {
  const now = ctx.virtual_now;
  const room = CLOSING_ACTIONS.includes(action) ? HISTORY_MAX : HISTORY_MAX - 1;
  if (record.history.length >= room) {
    fail('history_full', record.id + ' already has ' + record.history.length + ' history entries; ' + (room === HISTORY_MAX ? 'it' : 'apart from cancelling or recording it, it') + ' cannot be changed again (at most ' + HISTORY_MAX + ').');
  }
  record.updated_at = now;
  record.history.push(extra === undefined ? {at: now, action} : {at: now, action, ...extra});
  log(ctx, 'porchlight.' + action, {record_id: record.id});
}

module.exports = {COLLECTIONS, COUNTERS, HISTORY_MAX, fail, copy, ms, allIds, nextId, find, touch, log};
