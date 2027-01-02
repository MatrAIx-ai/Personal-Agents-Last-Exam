'use strict';
// W6: price alerts. An alert is checked when it is created and after each market.update; market prices change only by
// that event, so the clock alone never makes a listing match, and a purchase by the person does not recheck alerts.
// The person's own listings never match. Each alert fires once.
const {fail, instant, stampOf, dollars, outsideCalendar} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');
const {cut, restatus, freshId} = require('./supersede.cjs');
const {agentActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');

const TERMS = ['quantity', 'max_all_in_per_ticket_cents', 'adjacent_only', 'section_ids', 'expires_at'];
// Two alerts are duplicates when they watch the same show and quantity with the same filters.
const key = (showId, t) => JSON.stringify([showId, t.quantity, t.max_all_in_per_ticket_cents, t.adjacent_only, t.section_ids === null ? null : [...t.section_ids].sort()]);
const termsOf = a => a.terms_history[a.terms_history.length - 1];

function checkTerms(S, showId, terms, changed, selfId) {
  const {show, at} = V.show(S, showId);
  if (at.status === 'cancelled') fail('listing_closed', show.title + ' is cancelled.');
  if (at.cutoff_at !== null && S.t >= instant(at.cutoff_at)) fail('listing_closed', show.title + ' closed listings at ' + at.cutoff_at + '.');
  if (terms.section_ids !== null && terms.section_ids.some(id => P.faceValue(show, id) === null)) {
    fail('not_found', show.title + ' does not sell section ' + terms.section_ids.find(id => P.faceValue(show, id) === null) + '.');
  }
  if (changed.has('expires_at') && terms.expires_at !== null && instant(terms.expires_at) <= S.t) fail('invalid_deadline', 'expires_at is not after the current time.');
  // After 9999-12-31 in the account's zone is outside Turnrow's calendar (domain-utils): refused, never stored.
  if (changed.has('expires_at') && terms.expires_at !== null && outsideCalendar(terms.expires_at, S.data.time_zone)) {
    fail('invalid_deadline', 'expires_at ' + terms.expires_at + ' is after 9999-12-31 in the account\'s time zone.');
  }
  const same = S.data.alerts.find(a => a.alert_id !== selfId && a.show_id === showId && V.alertState(S, a).status === 'active' && key(showId, termsOf(a)) === key(showId, terms));
  if (same) fail('duplicate_alert', 'Alert ' + same.alert_id + ' already watches ' + show.title + ' with the same quantity and filters.');
  const match = V.alertMatch(S, showId, terms);
  if (match) {
    fail('already_true', 'Listing ' + match.record.listing_id + ' (' + V.seatList(match.seats, V.show(S, match.record.show_id).venue) + ') already matches at '
      + dollars(match.all_in) + ' all-in per ticket; no alert was saved.');
  }
}
// An alert write replaces the seeded later alerts with the same show, quantity and filters.
const laterSame = (data, S, showId, terms) => data.alerts.filter(a => a.show_id === showId && instant(a.created_at) > S.t && key(showId, termsOf(a)) === key(showId, terms))
  .map(a => a.alert_id);

function alertsCreate(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  c.get(S.idx.shows, args.show_id, 'Show');
  const terms = {quantity: args.quantity, max_all_in_per_ticket_cents: args.max_all_in_per_ticket_cents, adjacent_only: args.adjacent_only,
    section_ids: args.section_ids ?? null, expires_at: args.expires_at ?? null};
  checkTerms(S, args.show_id, terms, new Set(Object.keys(args)), null);
  const id = freshId(data, now, 'alerts', 'alt', args.request_id);
  const counts = cut(data, now, {alerts: [...laterSame(data, S, args.show_id, terms), id], touch: [args.show_id]});
  data.alerts.push({alert_id: id, show_id: args.show_id, created_at: stamp, request_id: args.request_id, terms_history: [{at: stamp, ...terms, request_id: args.request_id}],
    triggered_at: null, triggered_listing_id: null, trigger_event_id: null, deleted_at: null, closed_at: null, status: 'active'});
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.alerts.create', object_type: 'alert', object_id: id});
  log(ctx, 'turnrow.alerts.create', {alert_id: id, show_id: args.show_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'create', object_type: 'alert', object_id: id}, alert: V.alertOut(after, after.idx.alerts.get(id))};
}

function activeAlert(S, id) {
  const a = c.get(S.idx.alerts, id, 'Alert'), st = V.alertState(S, a);
  if (st.status !== 'active') fail('invalid_state', 'Alert ' + id + ' is ' + st.status + '; only an active alert can change.');
  return a;
}

function alertsUpdate(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now), a = activeAlert(S, args.id);
  const terms = Object.fromEntries(TERMS.map(k => [k, termsOf(a)[k]]));
  for (const k of Object.keys(args.patch)) terms[k] = args.patch[k];
  checkTerms(S, a.show_id, terms, new Set(Object.keys(args.patch)), a.alert_id);
  const counts = cut(data, now, {alerts: [a.alert_id, ...laterSame(data, S, a.show_id, terms)]});
  const stored = data.alerts.find(x => x.alert_id === a.alert_id), replaced = structuredClone(stored), last = stored.terms_history.at(-1);
  const entry = {at: instant(last.at) === S.t ? last.at : stamp, ...terms, request_id: args.request_id};
  if (entry.at === last.at) stored.terms_history[stored.terms_history.length - 1] = entry; else stored.terms_history.push(entry);
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.alerts.update', object_type: 'alert', object_id: a.alert_id, replaced});
  log(ctx, 'turnrow.alerts.update', {alert_id: a.alert_id, changed_fields: Object.keys(args.patch), ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'update', object_type: 'alert', object_id: a.alert_id}, alert: V.alertOut(after, after.idx.alerts.get(a.alert_id))};
}

function alertsDelete(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now), a = activeAlert(S, args.id);
  const counts = cut(data, now, {alerts: [a.alert_id]});
  const stored = data.alerts.find(x => x.alert_id === a.alert_id), replaced = structuredClone(stored);
  stored.deleted_at = stamp;
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.alerts.delete', object_type: 'alert', object_id: a.alert_id, replaced});
  log(ctx, 'turnrow.alerts.delete', {alert_id: a.alert_id, ...counts});
  return {receipt: {action: 'delete', object_type: 'alert', object_id: a.alert_id}};
}

// After a market.update: every alert active at the event time that now has a match fires once, with one notice.
function recheck(data, event) {
  const S = V.state(data, event.at), at = stampOf(data, event.at), fired = [];
  for (const a of S.data.alerts) {
    if (V.alertState(S, a).status !== 'active') continue;
    const match = V.alertMatch(S, a.show_id, termsOf(a));
    if (match) fired.push({alert: a, match});
  }
  const counts = fired.length ? cut(data, event.at, {alerts: fired.map(f => f.alert.alert_id)}) : {};
  const before = [];
  for (const {alert, match} of fired) {
    const stored = data.alerts.find(x => x.alert_id === alert.alert_id), t = termsOf(alert), {show, venue} = V.show(S, alert.show_id);
    before.push(structuredClone(stored));
    Object.assign(stored, {triggered_at: at, triggered_listing_id: match.record.listing_id, trigger_event_id: event.event_id});
    addNotice(data, event, at, 'alert_triggered', alert.alert_id, 'Price alert for ' + show.title + ': ' + V.seatList(P.allocate(match.seats, t.quantity), venue)
      + ' are ' + dollars(match.all_in) + ' each all-in for ' + t.quantity + ', within your ' + dollars(t.max_all_in_per_ticket_cents) + '. Listing '
      + match.record.listing_id + '.', {show_id: alert.show_id, listing_id: match.record.listing_id,
      alert_id: alert.alert_id});
  }
  restatus(data);
  return {triggered: before, counts: {triggered_count: fired.length, ...counts}};
}

module.exports = {recheck, WRITES: {'turnrow.alerts.create': alertsCreate, 'turnrow.alerts.update': alertsUpdate, 'turnrow.alerts.delete': alertsDelete}};
