'use strict';
// Slot holds: open -> held for HOLD_TTL_MINUTES of virtual time. Expiry is computed at read time (a hold whose
// expires_at <= virtual_now is ignored, so its slot reads open again). A release stamps released_at and a booking
// stamps appointment_id; every hold stays on record so visitwise.holds.get can say what became of it.
const catalog = require('./catalog.cjs');
const eligibility = require('./eligibility.cjs');
const network = require('./network.cjs');
const {findSlot, parseSlotId, unavailable, unavailableReason} = require('./availability.cjs');
const {fail, nextId, nowMs, localIso, tzLabel, HOLD_TTL_MINUTES, holdEnded, log} = require('./common.cjs');

// Every time on a hold is spelled in the office's zone.
const zone = (ix, h) => ix.locations.get(h.location_id).tz;
const holdView = (ix, h) => ({hold_id: h.id, slot_id: h.slot_id, provider_id: h.provider_id, location_id: h.location_id,
  visit_type: h.visit_type, patient_id: h.patient_id, start: h.start, end: h.end, tz: zone(ix, h), tz_label: tzLabel(zone(ix, h)), created_at: h.created_at,
  expires_at: h.expires_at, hold_ttl_minutes: HOLD_TTL_MINUTES});
const isLive = (ctx, h) => !holdEnded(h) && Date.parse(h.expires_at) > nowMs(ctx);
// active | expired | released | booked. A booked or released hold keeps that status after its expiry time.
const statusOf = (ctx, h) => h.appointment_id ? 'booked' : h.released_at ? 'released' : isLive(ctx, h) ? 'active' : 'expired';
// slot_unavailable_reason: why the held slot cannot be booked now (null when it is open to this hold), the same code
// a slot_unavailable error carries, so a page can tell "taken" from "blocked by the practice" before or after Book.
const holdState = (ix, ctx, h) => ({...holdView(ix, h), status: statusOf(ctx, h), released_at: h.released_at ?? null,
  appointment_id: h.appointment_id ?? null, slot_unavailable_reason: unavailableReason(ix, ctx, h.slot_id, {ignoreHoldId: h.id})});
const findHold = (data, id) => (data.holds || []).find(h => h.id === id);
// Booking or releasing a hold that already ended is not_found, as before ended holds were kept on record.
function ended(h) {
  fail('not_found', h.appointment_id ? 'The hold ' + h.id + ' was already booked as ' + h.appointment_id + '.'
    : 'The hold ' + h.id + ' was released at ' + h.released_at + '; hold the slot again.');
}

function hold(ctx, data, args) {
  const ix = catalog.index(data), parsed = parseSlotId(args.slot_id);
  if (!parsed) fail('not_found', 'The slot id is not in the slot:<provider>:<location>:<visit type>:<YYYYMMDDTHHMM> form.');
  const provider = catalog.provider(ix, parsed.provider_id);
  if (!provider.location_ids.includes(parsed.location_id)) fail('not_found', 'The provider has no location ' + parsed.location_id + '.');
  const patient = args.patient_id ? catalog.patient(ix, args.patient_id) : null;
  const reason = args.visit_reason_id ? catalog.reason(ix, args.visit_reason_id) : null;
  const slot = findSlot(ix, ctx, args.slot_id);
  if (!slot) fail('not_found', 'There is no bookable slot ' + args.slot_id + ' (outside the provider\'s hours, closed, or already started).');
  // With a patient and a visit reason, a reason that names an age is checked now, as booking would.
  if (patient && reason) eligibility.check(patient, reason, parsed.date);
  if (patient) eligibility.checkProvider(patient, provider, parsed.date);
  if (slot.state !== 'open') {
    const held = slot.by && slot.by.startsWith('hold-');
    const why = held ? 'The slot is already held by your hold ' + slot.by + '.' :
      slot.by === 'household' ? 'The slot is already booked by your household.' : 'The slot was just booked by another patient.';
    unavailable(ix, ctx, args.slot_id, why, held ? 'held_by_household' : slot.by === 'household' ? 'booked_by_household' : 'taken');
  }
  const now = nowMs(ctx), tz = ix.locations.get(slot.location_id).tz;
  const record = {id: nextId(data, 'hold'), slot_id: slot.slot_id, provider_id: provider.id, location_id: slot.location_id,
    visit_type: slot.visit_type, start: slot.start, end: slot.end, patient_id: args.patient_id ?? null,
    created_at: localIso(now, tz), expires_at: localIso(now + HOLD_TTL_MINUTES * 60000, tz)};
  data.holds = data.holds || [];
  data.holds.push(record);
  catalog.invalidate(data);
  log(ctx, 'visitwise.hold.created', {hold_id: record.id, provider_id: provider.id});
  // A visit the patient already has at this time: told now, asked about when booking.
  return {hold: holdView(ix, record), overlaps: patient ? network.overlapping(ix, patient.id, slot.start, slot.end) : []};
}

function release(ctx, data, args) {
  const record = findHold(data, args.hold_id);
  if (!record) fail('not_found', 'No hold has the id ' + args.hold_id + '.');
  if (holdEnded(record)) ended(record);
  const ix = catalog.index(data), expired = !isLive(ctx, record);
  record.released_at = localIso(nowMs(ctx), zone(ix, record));
  catalog.invalidate(data);
  log(ctx, 'visitwise.hold.released', {hold_id: record.id, expired});
  return {hold: holdView(ix, record), released: true};
}

function get(ctx, data, args) {
  const record = findHold(data, args.hold_id);
  if (!record) fail('not_found', 'No hold has the id ' + args.hold_id + '.');
  return {hold: holdState(catalog.index(data), ctx, record)};
}

// The household's active holds (unexpired, not released, not booked), in the order they were made.
const active = (ctx, data) => { const ix = catalog.index(data); return (data.holds || []).filter(h => isLive(ctx, h)).map(h => holdState(ix, ctx, h)); };

module.exports = {hold, release, get, active, ended, findHold, holdView, holdState, isLive};
