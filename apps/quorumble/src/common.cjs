'use strict';
// Shared helpers: errors and codes, clock, IDs and derived values, acted_by history, lookups and people resolution.
// No persistence, authentication or platform runtime lives here.
const crypto = require('node:crypto');
const {log} = require('./diagnostics.cjs');
const APP = 'quorumble';
const PREFIX = APP + '.';

// ---- errors (DESIGN §2) ----------------------------------------------------------
const CODES = Object.freeze([
  'not_found', 'invalid_arguments', 'invalid_event', 'invalid_seed', 'unknown_tool', 'not_implemented', 'duplicate_id',
  'meeting_in_past', 'not_host', 'security_option_required', 'alternative_host_invalid', 'nonexistent_local_time', 'ambiguous_local_time',
  'setting_locked', 'meeting_level_setting', 'invalid_passcode', 'invalid_time_zone', 'invalid_time',
  'chat_not_saved',
  'recording_not_available', 'transcript_not_available', 'summary_not_available', 'in_trash', 'not_in_trash', 'recovery_expired', 'share_expired',
  'share_revoked', 'download_not_allowed', 'transcript_hidden', 'passcode_required', 'invalid_audience', 'invalid_expiry', 'not_owner',
  'meeting_cancelled', 'already_held', 'invalid_segments', 'user_not_attending', 'invalid_state', 'transcript_not_enabled', 'invalid_cues',
  'summary_not_enabled', 'already_exists', 'duplicate_share', 'duplicate_meeting', 'not_invited'
]);
const KNOWN = new Set(CODES);
// Refusal reasons stored in evaluator records; they are not errors.
const JOIN_REASONS = Object.freeze(['org_only', 'sign_in_required', 'outdated_passcode', 'no_invitation', 'wrong_passcode', 'not_admitted', 'host_absent']);
const ACCESS_REASONS = Object.freeze(['not_available', 'not_shared', 'not_in_people', 'link_reset', 'link_expired', 'wrong_passcode', 'download_disabled', 'transcript_hidden']);

// Every business refusal is fail(code, message); Core returns {status: code, message} and changes nothing.
// An unknown code is a programming error and surfaces as Core's internal_error.
function fail(code, message) {
  if (!KNOWN.has(code)) throw new Error('Unknown business code ' + code + ': ' + message);
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);

// ---- clock ----------------------------------------------------------------------
const MINUTE = 60000, HOUR = 3600000, DAY = 86400000;
const parse = value => Date.parse(value);
function now(ctx) {
  const t = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(t)) fail('invalid_time', 'The run clock is not a valid time.');
  return t;
}
const asOf = ctx => ctx.virtual_now;
const iso = ms => new Date(ms).toISOString().replace(/\.000Z$/, 'Z');
// 20261130T153000Z: the UTC form used in occurrence IDs and .ics times.
const compactUtc = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-](\d{2}):(\d{2}))$/;
// An absolute instant with an offset or Z (tool inputs); invalid_time otherwise.
function instant(value, what = 'The time') {
  const m = typeof value === 'string' ? value.match(INSTANT) : null;
  const ok = m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate() && +m[4] < 24 && +m[5] < 60
    && (m[6] === undefined || +m[6] < 60) && (m[8] === undefined || (+m[8] < 24 && +m[9] < 60));
  const t = ok ? Date.parse(value) : NaN;
  if (!Number.isFinite(t)) fail('invalid_time', what + ' "' + String(value).slice(0, 64) + '" is not an instant like 2026-12-03T09:00:00-06:00.');
  return t;
}
// List range (from/to inputs): defaults, order and an optional maximum length in days; invalid_time otherwise.
function range(args, {from = -Infinity, to = Infinity, maxDays = null} = {}) {
  const f = args.from === undefined ? from : instant(args.from, 'from');
  const t = args.to === undefined ? to : instant(args.to, 'to');
  if (t < f) fail('invalid_time', 'The range ends (' + iso(t) + ') before it starts (' + iso(f) + ').');
  if (maxDays !== null && t - f > maxDays * DAY) fail('invalid_time', 'The range spans ' + Math.ceil((t - f) / DAY) + ' days; the limit is ' + maxDays + ' days.');
  return {from:f, to:t};
}
// Case-insensitive substring query over a few fields; an empty or missing query matches everything.
const matches = (query, ...fields) => !query || fields.some(f => typeof f === 'string' && f.toLowerCase().includes(query.trim().toLowerCase()));

// ---- IDs and derived values (DESIGN §2: SHA-256 of account, record ID and key) ----------
// key is the request_id of a tool write or the event_id of quorumble.user.acted (keyOf).
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const short = (...parts) => sha256(parts.join('|')).slice(0, 16);
const keyOf = actedBy => actedBy.via === 'tool' ? actedBy.request_id : actedBy.event_id;
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
// n base-62 digits of the SHA-256 value, least significant first.
function base62(parts, n) {
  let x = BigInt('0x' + sha256(parts.join('|'))), out = '';
  for (let i = 0; i < n; i++) {out += BASE62[Number(x % 62n)]; x /= 62n;}
  return out;
}
const digits = (parts, n) => (BigInt('0x' + sha256(parts.join('|'))) % (10n ** BigInt(n))).toString().padStart(n, '0');
const deriveId = (prefix, data, ...parts) => prefix + '-' + short(data.account_id, ...parts);
const newMeetingId = (data, key) => 'mtg-' + short(data.account_id, 'meeting', key);
const meetingNumber = (data, meetingId, key) => '8' + digits([data.account_id, meetingId, key, 'number'], 10);
const generatedPasscode = (data, meetingId, key) => digits([data.account_id, meetingId, key, 'passcode'], 6);
// Re-derived whenever the passcode changes; no ?pwd= without a passcode.
const linkToken = (data, meetingId, key) => base62([data.account_id, meetingId, key, 'pwd'], 6);
const joinUrl = (number, token) => 'https://quorumble.example/j/' + number + (token ? '?pwd=' + token : '');
// Occurrence IDs never change when the occurrence moves.
const occurrenceId = (meetingId, originalStartMs) => meetingId + '.' + compactUtc(originalStartMs);
const inviteeEmailId = (data, meetingId, occId, to, kind, key) => 'ive-' + short(data.account_id, meetingId, occId || '', to, kind, key);
const shareToken = (data, recordingId, key) => base62([data.account_id, recordingId, key, 'share'], 10);
const shareUrl = token => 'https://quorumble.example/rec/share/' + token;
const summaryEmailId = (data, summaryId, to) => 'sme-' + short(data.account_id, summaryId, to);

// ---- transcript cues ------------------------------------------------------------------
// Stored cues (recordings[].transcript.cues, received_shares[].cues) are tuples [cue_id, start_ms, end_ms, speaker, text, confidence];
// event payloads and tool views use cue objects. cueTuple stores a payload cue (a tuple passes through); cueObject reads a stored one.
const CUE_FIELDS = Object.freeze(['cue_id', 'start_ms', 'end_ms', 'speaker', 'text', 'confidence']);
const cueTuple = q => Array.isArray(q) ? q : CUE_FIELDS.map(k => q[k]);
const cueObject = q => Array.isArray(q) ? Object.fromEntries(CUE_FIELDS.map((k, i) => [k, q[i]])) : q;

// Every record ID is unique across the account (occurrence IDs included).
const COLLECTIONS = Object.freeze([['meetings', 'meeting_id'], ['invitee_emails', 'email_id'], ['instances', 'instance_id'], ['recordings', 'recording_id'],
  ['summaries', 'summary_id'], ['summary_emails', 'email_id'], ['received_shares', 'share_id']]);
function allIds(data) {
  const ids = [];
  for (const [list, key] of COLLECTIONS) for (const r of data[list]) ids.push(r[key]);
  for (const m of data.meetings) for (const o of m.occurrences) ids.push(o.occurrence_id);
  return ids;
}
// A payload-named ID (instance, recording, summary, share, invited meeting) is used as given after this check.
function unusedId(data, id, code = 'duplicate_id', what = 'ID') {
  if (allIds(data).includes(id)) fail(code, what + ' ' + id + ' is already used in this account.');
  return id;
}

// ---- acted_by and App history (DESIGN §2) ------------------------------------------
const toolActor = requestId => ({via:'tool', request_id:requestId});
const eventActor = (event, actor) => ({via:'event', event_id:event.event_id, actor});
const ruleActor = rule => ({via:'rule', rule});
// Append one history entry to a record (or to data for account and org changes); `at` defaults to now,
// and a rule transition passes the instant it became due.
function record(ctx, target, action, actedBy, detail = null, at = ctx.virtual_now) {
  if (!actedBy || !['tool', 'event', 'rule'].includes(actedBy.via)) fail('invalid_event', 'Every change needs acted_by.');
  target.history.push({at, action, acted_by:copy(actedBy), detail});
  log(ctx, PREFIX + action, {});
}

// ---- lookups ------------------------------------------------------------------
const find = (list, key, id) => list.find(x => x[key] === id) || null;
function byId(list, key, id, what) {
  const found = find(list, key, id);
  if (!found) fail('not_found', what + ' ' + id + ' does not exist in this account.');
  return found;
}
const meeting = (data, id) => byId(data.meetings, 'meeting_id', id, 'Meeting');
function occurrence(m, occId) {
  const found = m.occurrences.find(o => o.occurrence_id === occId);
  if (!found) fail('not_found', 'Occurrence ' + occId + ' is not part of meeting ' + m.meeting_id + '.');
  return found;
}
const instance = (data, id) => byId(data.instances, 'instance_id', id, 'Previous meeting');
const recording = (data, id) => byId(data.recordings, 'recording_id', id, 'Recording');
const summary = (data, id) => byId(data.summaries, 'summary_id', id, 'Summary');
const receivedShare = (data, id) => byId(data.received_shares, 'share_id', id, 'Shared item');

// ---- people -------------------------------------------------------------------
const lower = s => String(s || '').trim().toLowerCase();
const domainOf = email => lower(email).split('@')[1] || '';
const isInternal = (data, email) => !!email && domainOf(email) === lower(data.org.domain);
const isMe = (data, {person_id = null, email = null} = {}) => (!!person_id && person_id === data.owner_person_id) || (!!email && lower(email) === lower(data.user.email));
// Directory entry or organization member by person_id or email, else null.
function lookupPerson(data, {person_id = null, email = null} = {}) {
  if (person_id) {
    const p = data.people.find(x => x.person_id === person_id) || data.org.members.find(x => x.person_id === person_id);
    if (p) return {person_id:p.person_id, name:p.name, email:p.email};
  }
  if (email) {
    const p = data.people.find(x => lower(x.email) === lower(email)) || data.org.members.find(x => lower(x.email) === lower(email));
    if (p) return {person_id:p.person_id, name:p.name, email:p.email};
  }
  return null;
}
// The acted_by actor string for a person (DESIGN §2): 'user' for her, the payload's person_id, the person_id found by email in
// the directory, or 'unknown_person'. Actors never carry emails.
function actorFor(data, ref = {}) {
  if (isMe(data, ref)) return 'user';
  if (ref.person_id) return ref.person_id;
  const p = lookupPerson(data, {email:ref.email || null});
  if (p && p.person_id) return p.person_id === data.owner_person_id ? 'user' : p.person_id;
  return 'unknown_person';
}
// {person_id|null, name, email|null} completed from the directory; name falls back to the email or 'Guest'.
function resolvePerson(data, {person_id = null, email = null, name = null} = {}) {
  const p = lookupPerson(data, {person_id, email});
  return {person_id:p ? p.person_id : person_id, name:name || (p && p.name) || email || 'Guest', email:email || (p && p.email) || null};
}
// A licensed Calder Finch member other than her (alternative hosts).
function licensedMember(data, ref) {
  const m = data.org.members.find(x => x.person_id === ref || lower(x.email) === lower(ref));
  return m && m.licensed && m.person_id !== data.owner_person_id ? m : null;
}

module.exports = {APP, PREFIX, CODES, JOIN_REASONS, ACCESS_REASONS, fail, copy, log,
  MINUTE, HOUR, DAY, parse, now, asOf, iso, compactUtc, instant, range, matches,
  sha256, short, keyOf, base62, deriveId, newMeetingId, meetingNumber, generatedPasscode, linkToken, joinUrl, occurrenceId, inviteeEmailId,
  shareToken, shareUrl, summaryEmailId, CUE_FIELDS, cueTuple, cueObject, COLLECTIONS, allIds, unusedId,
  toolActor, eventActor, ruleActor, record,
  find, byId, meeting, occurrence, instance, recording, summary, receivedShare,
  lower, domainOf, isInternal, isMe, lookupPerson, actorFor, resolvePerson, licensedMember};
