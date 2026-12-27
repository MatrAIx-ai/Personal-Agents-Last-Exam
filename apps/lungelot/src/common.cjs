'use strict';
// Shared helpers for every area: the base modules, the clock, the append-only activity list, lookups that refuse with
// not_found and small view helpers. No persistence, authentication or platform runtime lives here.
const path = require('node:path');
const zone = require('./zone.cjs');
const errors = require('./errors.cjs');
const money = require('./money.cjs');
const ids = require('./ids.cjs');
const {compile} = require('./schema.cjs');
const {fail} = errors;
const APP = 'lungelot';
const PREFIX = APP + '.';
const PACKAGE_DIR = path.resolve(__dirname, '..');

// ---- clock ---------------------------------------------------------------------------------------------------------
const now = ctx => zone.parse(ctx.virtual_now);
const nowIso = ctx => zone.iso(zone.parse(ctx.virtual_now));
const today = ctx => zone.localDate(zone.parse(ctx.virtual_now));
// Every stored instant carries the local offset (-07:00 / -06:00).
const stamp = value => zone.iso(zone.parse(value));

// ---- who acted ----------------------------------------------------------------------------
// A trace is what the dispatchers hand to handlers: {request_id} for a tool write, {event_id, party} for an event.
const toolTrace = requestId => ({request_id:requestId});
const eventTrace = (eventId, party) => ({event_id:eventId, party});
// Appends one entry to data.activity and returns it. Entries are only appended (seq = length + 1), never inserted.
// spec: {trace, record_ids, change, detail}; a time rule passes rule and at (its effective time), and trace may be null
// (the evaluator helper's output names no call). The fields of a trace may also be given directly.
function append(ctx, data, spec) {
  const s = spec || {};
  const t = s.trace || {request_id:s.request_id, event_id:s.event_id, party:s.party};
  const rule = s.rule || null;
  const requestId = t.request_id || null, eventId = t.event_id || null;
  if (requestId && eventId) throw new Error('An activity entry names a request_id or an event_id, not both');
  const actor = rule ? 'rule' : eventId ? 'infra' : 'agent';
  if (actor === 'agent' && !requestId) throw new Error('An agent entry needs the request_id of its call');
  if (actor === 'infra' && !t.party) throw new Error('An infra entry needs the party of its event');
  if (typeof s.change !== 'string' || !s.change) throw new Error('An activity entry needs a change code');
  const recordIds = [...new Set(s.record_ids || [])].sort();
  if (!recordIds.length || recordIds.some(id => typeof id !== 'string' || !id)) throw new Error('An activity entry needs the IDs it created or changed');
  const at = s.at !== undefined && s.at !== null ? s.at : ctx && ctx.virtual_now;
  const entry = {seq:data.activity.length + 1, at:stamp(at), actor, request_id:requestId, event_id:eventId,
    party:actor === 'infra' ? t.party : null, rule, seeded:s.seeded === true, record_ids:recordIds, change:s.change,
    detail:s.detail === undefined ? null : s.detail};
  data.activity.push(entry);
  return entry;
}

// The base of every write result: appends the call's own entry (its record_ids include the notices it created) and
// returns {record_ids, activity_seqs, notice_ids, ...specific}; activity_seqs are every entry naming this call (the rule
// entries settle stored for it, then its own).
function written(ctx, data, trace, {record_ids, change, detail = null, notice_ids = []}, specific = {}) {
  const e = append(ctx, data, {trace, record_ids:[...record_ids, ...notice_ids], change, detail});
  const key = trace.request_id ? 'request_id' : 'event_id', id = trace[key];
  return {record_ids:e.record_ids, activity_seqs:data.activity.filter(x => x[key] === id).map(x => x.seq), notice_ids, ...specific};
}

// ---- lookups ---------------------------------------------------------------------------------------------------------
const find = (list, key, id) => (list || []).find(x => x[key] === id) || null;
function findOrFail(list, key, id, what = 'record') {
  const found = find(list, key, id);
  if (!found) fail('not_found', 'There is no ' + what + ' ' + id + ' in this account.');
  return found;
}
const club = (data, id) => findOrFail(data.clubs, 'club_id', id, 'club');
const card = (data, id) => findOrFail(data.cards, 'method_id', id, 'card');
const charge = (data, id) => findOrFail(data.charges, 'charge_id', id, 'charge');
const freeze = (data, id) => findOrFail(data.freezes, 'freeze_id', id, 'freeze');
const cancellation = (data, id) => findOrFail(data.cancellations, 'cancellation_id', id, 'cancellation');
const pass = (data, id) => findOrFail(data.passes, 'pass_id', id, 'guest pass');
const session = (data, id) => findOrFail(data.pt_sessions, 'session_id', id, 'PT session');
const trainer = (data, id) => findOrFail(data.trainers, 'trainer_id', id, 'trainer');
const planChange = (data, id) => findOrFail(data.plan_changes, 'plan_change_id', id, 'plan change');
// The holder or one of her add-ons, as {member_id, name, kind: 'holder' | 'adult' | 'teen', record}.
function member(data, id) {
  if (id === data.profile.member_id) return {member_id:id, name:data.profile.name, kind:'holder', record:null};
  const a = find(data.household, 'member_id', id);
  if (!a) fail('not_found', 'There is no member ' + id + ' on this account.');
  return {member_id:id, name:a.name, kind:a.kind, record:a};
}
const firstName = name => String(name).trim().split(/\s+/)[0];

// ---- view helpers ------------------------------------------------------------------------------------------------------
const clubRef = (data, id) => ({club_id:id, name:(find(data.clubs, 'club_id', id) || {name:id}).name});
const planName = (data, id) => (find(data.plans, 'plan_id', id) || {name:id}).name;
// "Credit card ending 8812"; no card network or issuer name anywhere.
const cardLabel = c => (c.brand === 'debit' ? 'Debit' : 'Credit') + ' card ending ' + c.last4;
// A card is expired after 23:59:59 local on the last day of its expiry month.
const cardExpired = (c, nowMs) => nowMs > zone.endOfDay(zone.endOfMonth(c.expires));
const maskCard = (c, nowMs) => ({method_id:c.method_id, brand:c.brand, last4:c.last4, label:cardLabel(c), expires:c.expires,
  expired:cardExpired(c, nowMs), is_default:c.is_default});
const defaultCard = data => data.cards.find(c => c.is_default) || null;
const PARTY_NAMES = {member:'you at the club', household_member:'a household member at the club', processor:'the payment processor',
  club:'the club', trainer:'your trainer', guest:'your guest'};
// Views never show activity raw: [{at, change, by}], by = 'you' (agent), the party, or 'automatic' (rule).
const byOf = e => (e.actor === 'agent' ? 'you' : e.actor === 'rule' ? 'automatic' : PARTY_NAMES[e.party] || e.party);
const timeline = (entries, limit = 10) => entries.slice(-limit).reverse().map(e => ({at:e.at, change:e.change, by:byOf(e)}));

// Optional host diagnostics; never changes results or throws.
function log(ctx, step, details = {}) {
  try {if (ctx && typeof ctx.log === 'function') ctx.log(step, details);} catch {}
}

module.exports = {
  APP, PREFIX, PACKAGE_DIR, zone, errors, money, ids, compile, fail,
  now, nowIso, today, stamp, toolTrace, eventTrace, append, written,
  find, findOrFail, club, card, charge, freeze, cancellation, pass, session, trainer, planChange, member, firstName,
  clubRef, planName, cardLabel, cardExpired, maskCard, defaultCard, PARTY_NAMES, byOf, timeline, log
};
