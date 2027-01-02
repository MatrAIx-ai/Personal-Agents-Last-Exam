'use strict';
// App-owned helpers. No persistence, authentication or platform runtime here.
const {log} = require('./diagnostics.cjs');

// Collections of business objects, in the order they appear in the seed.
const COLLECTIONS = ['family', 'caregivers', 'series', 'visits', 'changes', 'plan_changes', 'offers', 'records', 'notes', 'documents', 'messages', 'disputes', 'notices'];
// Per-kind counters for IDs the App creates. A replay of the same calls gives the same IDs.
const COUNTERS = {visit: 'v', change: 'cr', plan_change: 'pc', offer: 'of', record: 'tr', note: 'nt', document: 'doc', message: 'msg', dispute: 'dp', authorization: 'au'};

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
// Fields a seed leaves out when they have their usual value (a visit's shift name and address, for example): set, or removed.
function setOptional(record, key, value) {
  if (value === null || value === undefined || value === '') delete record[key]; else record[key] = value;
}

function allIds(data) {
  const ids = [];
  for (const key of COLLECTIONS) for (const record of data[key]) ids.push(record.id);
  for (const period of data.authorization.periods) ids.push(period.id);
  for (const portrait of data.portraits ?? []) ids.push(portrait.id);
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
// The family member signed in to this account, and their access settings.
const member = data => data.family.find(m => m.id === data.account.member_id);
// Messages are private between one family member and one of the office staff, as in the reference portal: the signed-in
// member's own conversations. Another member's message does not exist for them.
const ownMessages = data => data.messages.filter(m => m.member_id === data.account.member_id);
function ownMessage(data, id) {
  const message = find(data, 'messages', id, 'Message');
  if (message.member_id !== data.account.member_id) fail('not_found', 'Message ' + id + ' does not exist in this account.');
  return message;
}
function requireAccess(data, flag, what) {
  if (!member(data).access[flag]) fail('access_not_granted', 'The agency has not given ' + member(data).name + ' access to ' + what + ' (' + flag + ').');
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

// A person has read a conversation up to one of its messages: their marker moves there, never back. Writing a message
// moves the writer's own marker to it.
function markRead(ctx, data, readerId, message) {
  const place = id => data.messages.findIndex(m => m.id === id);
  const marker = data.message_reads.find(r => r.staff_id === message.staff_id && r.member_id === message.member_id && r.reader_id === readerId);
  if (marker && place(marker.message_id) >= place(message.id)) return false;
  if (marker) Object.assign(marker, {message_id: message.id, at: ctx.virtual_now});
  else data.message_reads.push({staff_id: message.staff_id, member_id: message.member_id, reader_id: readerId, message_id: message.id, at: ctx.virtual_now});
  return true;
}
// A person's reaction to a message, one at a time as in the reference portal: another replaces it, null takes it back.
const REACTIONS = ['thumbs_up', 'heart_eyes', 'laughing', 'star_struck', 'thumbs_down'];
function react(ctx, message, by, reaction) {
  const others = (message.reactions ?? []).filter(r => r.by !== by), mine = (message.reactions ?? []).find(r => r.by === by);
  if ((mine ? mine.reaction : null) === reaction) fail('invalid_value', reaction ? 'The reaction ' + reaction + ' to message ' + message.id + ' is already there.' : 'There is no reaction to message ' + message.id + ' to take back.');
  const now = reaction ? [...others, {by, reaction, at: ctx.virtual_now}] : others;
  setOptional(message, 'reactions', now.length ? now : null);
}

module.exports = {REACTIONS, ownMessages, ownMessage, markRead, react, COLLECTIONS, COUNTERS, HISTORY_MAX, fail, copy, ms, setOptional, allIds, nextId, member, requireAccess, find, touch, log};
