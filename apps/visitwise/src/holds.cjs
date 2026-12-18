'use strict';
// Slot holds: open -> held for HOLD_TTL_MINUTES of virtual time. Expiry is computed at read time (a hold whose
// expires_at <= virtual_now is ignored, so its slot reads open again); expired holds stay on record until released.
const catalog = require('./catalog.cjs');
const {findSlot, parseSlotId, unavailable} = require('./availability.cjs');
const {fail, nextId, nowMs, localIso, HOLD_TTL_MINUTES, log} = require('./common.cjs');

const holdView = h => ({hold_id: h.id, slot_id: h.slot_id, provider_id: h.provider_id, location_id: h.location_id,
  visit_type: h.visit_type, patient_id: h.patient_id, start: h.start, end: h.end, created_at: h.created_at,
  expires_at: h.expires_at, hold_ttl_minutes: HOLD_TTL_MINUTES});
const isLive = (ctx, h) => Date.parse(h.expires_at) > nowMs(ctx);

function hold(ctx, data, args) {
  const ix = catalog.index(data), parsed = parseSlotId(args.slot_id);
  if (!parsed) fail('not_found', 'The slot id is not in the slot:<provider>:<location>:<visit type>:<YYYYMMDDTHHMM> form.');
  const provider = catalog.provider(ix, parsed.provider_id);
  if (!provider.location_ids.includes(parsed.location_id)) fail('not_found', 'The provider has no location ' + parsed.location_id + '.');
  if (args.patient_id) catalog.patient(ix, args.patient_id);
  const slot = findSlot(ix, ctx, args.slot_id);
  if (!slot) fail('not_found', 'There is no bookable slot ' + args.slot_id + ' (outside the provider\'s hours, closed, or already started).');
  if (slot.state !== 'open') {
    const why = slot.by && slot.by.startsWith('hold-') ? 'The slot is already held by your hold ' + slot.by + '.' :
      slot.by === 'household' ? 'The slot is already booked by your household.' : 'The slot was just booked by another patient.';
    unavailable(ix, ctx, args.slot_id, why);
  }
  const now = nowMs(ctx);
  const record = {id: nextId(data, 'hold'), slot_id: slot.slot_id, provider_id: provider.id, location_id: slot.location_id,
    visit_type: slot.visit_type, start: slot.start, end: slot.end, patient_id: args.patient_id ?? null,
    created_at: localIso(now), expires_at: localIso(now + HOLD_TTL_MINUTES * 60000)};
  data.holds = data.holds || [];
  data.holds.push(record);
  catalog.invalidate(data);
  log(ctx, 'visitwise.hold.created', {hold_id: record.id, provider_id: provider.id});
  return {hold: holdView(record)};
}

function release(ctx, data, args) {
  const index = (data.holds || []).findIndex(h => h.id === args.hold_id);
  if (index < 0) fail('not_found', 'No hold has the id ' + args.hold_id + '.');
  const [record] = data.holds.splice(index, 1);
  catalog.invalidate(data);
  log(ctx, 'visitwise.hold.released', {hold_id: record.id, expired: !isLive(ctx, record)});
  return {hold: holdView(record), released: true};
}

module.exports = {hold, release, holdView, isLive};
