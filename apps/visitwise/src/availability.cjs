'use strict';
// Slots at read time. For a provider and a local date:
//   weekly templates (from <= date < to, on the weekday) -> slots of slot_minutes that fit each block
//   - `closed` exceptions (whole day, or the blocks given; one location or all)  + `extra` exception blocks
//   + slot.opened overrides  - slot.closed overrides
// Slots that have started (start <= virtual_now) do not exist. Each remaining slot is
//   booked  a household appointment on it (or overlapping it for the same provider), or taken by another patient
//   held    an unexpired household hold on it (or overlapping it for the same provider)
//   open    otherwise.
// Other patients' bookings are not stored: a template slot is taken when fnv1a32(slot_id) / 2^32 is below
// fill_rate x lead_factor(days ahead). A slot.opened override turns that off for its slot.
const {fail, fnv1a32, minutesOf, hhmmOf, isoWeekday, localToMs, localIso, daysBetween, addDays, today, nowMs, dayInfo,
  isDate, MAX_RANGE_DAYS, dateRange, localDateOf} = require('./common.cjs');

// Near dates fill more: 1.0 today, falling linearly to 0.35 at 14 days ahead (and beyond).
const leadFactor = daysAhead => 1 - 0.65 * Math.min(Math.max(daysAhead, 0), 14) / 14;
const takenByOthers = (slotId, fillRate, daysAhead) => fnv1a32(slotId) / 4294967296 < fillRate * leadFactor(daysAhead);

// slot:<provider_id>:<location_id>:<visit_type>:<YYYYMMDD>T<HHMM> (local time)
const SLOT_RE = /^slot:([A-Za-z0-9][A-Za-z0-9_.-]*):([A-Za-z0-9][A-Za-z0-9_.-]*):(in_person|video):(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/;
const HHMM_COMPACT = Array.from({length: 1440}, (_, m) => hhmmOf(m).replace(':', ''));
const slotIdFor = (providerId, locationId, visitType, date, minutes) =>
  'slot:' + providerId + ':' + locationId + ':' + visitType + ':' + date.replace(/-/g, '') + 'T' + hhmmOf(minutes).replace(':', '');
function parseSlotId(slotId) {
  const m = SLOT_RE.exec(slotId);
  if (!m) return null;
  const date = m[4] + '-' + m[5] + '-' + m[6], minutes = Number(m[7]) * 60 + Number(m[8]);
  if (!isDate(date) || minutes >= 1440) return null;
  return {provider_id: m[1], location_id: m[2], visit_type: m[3], date, minutes};
}

// Candidate slots (before state) of one provider on one local date, keyed by slot id.
function daySlots(ix, provider, date, {locationIds = null, visitType = null} = {}) {
  const slots = new Map(), weekday = isoWeekday(date), compact = dayInfo(date).compact;
  const wanted = (locationId, type) => (!locationIds || locationIds.has(locationId)) && (!visitType || type === visitType);
  const add = (locationId, type, startMin, length, source) => {
    const id = 'slot:' + provider.id + ':' + locationId + ':' + type + ':' + compact + 'T' + HHMM_COMPACT[startMin];
    if (!slots.has(id)) slots.set(id, {slot_id: id, provider_id: provider.id, location_id: locationId, visit_type: type, date, startMin, length, source});
  };
  for (const t of ix.templatesByProvider.get(provider.id) || []) {
    if (!wanted(t.location_id, t.visit_type) || t.from > date || (t.to !== null && date >= t.to) || !t.weekdays.includes(weekday)) continue;
    for (const b of t.blocks) {
      const end = minutesOf(b.end);
      for (let m = minutesOf(b.start); m + t.slot_minutes <= end; m += t.slot_minutes) add(t.location_id, t.visit_type, m, t.slot_minutes, 'template');
    }
  }
  const exceptions = ix.exceptionsByProviderDate.get(provider.id + '|' + date) || [];
  for (const e of exceptions) {
    if (e.kind !== 'closed') continue;
    for (const [id, s] of slots) {
      if (e.location_id !== null && e.location_id !== s.location_id) continue;
      if (!e.blocks || e.blocks.some(b => s.startMin < minutesOf(b.end) && minutesOf(b.start) < s.startMin + s.length)) slots.delete(id);
    }
  }
  for (const e of exceptions) {
    if (e.kind !== 'extra' || !wanted(e.location_id, e.visit_type)) continue;
    for (const b of e.blocks) {
      const end = minutesOf(b.end);
      for (let m = minutesOf(b.start); m + e.slot_minutes <= end; m += e.slot_minutes) add(e.location_id, e.visit_type, m, e.slot_minutes, 'extra');
    }
  }
  for (const o of ix.overridesByProviderDate.get(provider.id + '|' + date) || []) {
    if (o.state === 'closed') { slots.delete(o.slot_id); continue; }
    if (!wanted(o.location_id, o.visit_type)) continue;
    const p = parseSlotId(o.slot_id);
    slots.set(o.slot_id, {slot_id: o.slot_id, provider_id: provider.id, location_id: o.location_id, visit_type: o.visit_type, date,
      startMin: p.minutes, length: Math.round((Date.parse(o.end) - Date.parse(o.start)) / 60000), source: 'opened', start: o.start, end: o.end});
  }
  return slots;
}

// Household intervals (booked appointments and live holds) for one provider, used for the booked/held states.
function householdIntervals(ix, ctx, providerId, ignoreHoldId) {
  const now = nowMs(ctx);
  const booked = (ix.appointmentsByProvider.get(providerId) || []).filter(a => a.status === 'booked')
    .map(a => ({slot_id: a.slot_id, start: Date.parse(a.start), end: Date.parse(a.end), id: a.id}));
  const held = (ix.holdsByProvider.get(providerId) || []).filter(h => h.id !== ignoreHoldId && Date.parse(h.expires_at) > now)
    .map(h => ({slot_id: h.slot_id, start: Date.parse(h.start), end: Date.parse(h.end), id: h.id}));
  return {booked, held};
}
const hits = (list, slotId, start, end) => list.find(x => x.slot_id === slotId || (x.start < end && start < x.end));

// Resolve one date's candidate slots to {slot_id, start, end, state, location_id, visit_type}, dropping slots that
// have started. On ordinary days times are plain arithmetic on the date's fixed offset; DST days go through Intl.
function resolve(provider, date, candidates, intervals, now, daysAhead) {
  const day = dayInfo(date), out = [];
  const instant = minutes => day.fixed !== null ? day.wall + (minutes - day.fixed) * 60000 : localToMs(date, minutes);
  const stamp = minutes => date + 'T' + hhmmOf(minutes) + ':00' + day.suffix;
  for (const s of candidates.values()) {
    let startMs, endMs, start, end;
    if (s.start) { startMs = Date.parse(s.start); endMs = Date.parse(s.end); start = s.start; end = s.end; }
    else {
      startMs = instant(s.startMin);
      if (startMs === null) continue;                 // the skipped hour on the spring-forward day
      endMs = startMs + s.length * 60000;
      if (startMs <= now) continue;
      const endMin = s.startMin + s.length;
      if (day.fixed !== null) { start = stamp(s.startMin); end = endMin < 1440 ? stamp(endMin) : localIso(endMs); }
      else { start = localIso(startMs); end = localIso(endMs); }
    }
    if (startMs <= now) continue;
    let state = 'open', by = null;
    const booked = hits(intervals.booked, s.slot_id, startMs, endMs), held = booked ? null : hits(intervals.held, s.slot_id, startMs, endMs);
    if (booked) { state = 'booked'; by = 'household'; }
    else if (held) { state = 'held'; by = held.id; }
    else if (s.source !== 'opened' && takenByOthers(s.slot_id, provider.fill_rate, daysAhead)) { state = 'booked'; by = 'others'; }
    out.push({slot_id: s.slot_id, start, end, state, location_id: s.location_id, visit_type: s.visit_type, date, startMs, by});
  }
  return out.sort((a, b) => a.startMs - b.startMs || (a.slot_id < b.slot_id ? -1 : 1));
}

// All resolved slots of a provider over local dates [from, to].
function providerSlots(ix, ctx, provider, dates, {locationIds = null, visitType = null, ignoreHoldId = null} = {}) {
  const intervals = householdIntervals(ix, ctx, provider.id, ignoreHoldId), byDate = new Map(), now = nowMs(ctx), todayDate = today(ctx);
  for (const date of dates) {
    byDate.set(date, resolve(provider, date, daySlots(ix, provider, date, {locationIds, visitType}), intervals, now, daysBetween(todayDate, date)));
  }
  return byDate;
}

// One slot by id with its current state, or null when it does not exist (unknown, closed, or already started).
function findSlot(ix, ctx, slotId, {ignoreHoldId = null} = {}) {
  const p = parseSlotId(slotId);
  if (!p) return null;
  const provider = ix.providers.get(p.provider_id);
  if (!provider) return null;
  const day = providerSlots(ix, ctx, provider, [p.date], {locationIds: new Set([p.location_id]), visitType: p.visit_type, ignoreHoldId});
  return day.get(p.date).find(s => s.slot_id === slotId) || null;
}

// Up to n open slots of the same provider and visit type, from the requested slot's date onward (14 days), soonest first.
function alternatives(ix, ctx, slotId, n = 3) {
  const p = parseSlotId(slotId), provider = p && ix.providers.get(p.provider_id);
  if (!provider) return [];
  const from = p.date > today(ctx) ? p.date : today(ctx);
  const dates = dateRange(from, addDays(from, MAX_RANGE_DAYS - 1)), out = [];
  for (const slots of providerSlots(ix, ctx, provider, dates, {visitType: p.visit_type}).values()) {
    for (const s of slots) if (s.state === 'open' && s.slot_id !== slotId) { out.push(s); if (out.length === n) return out; }
  }
  return out;
}
// Why a slot cannot be held or booked now, as a stable code (null when it is open). ignoreHoldId reads the slot as
// that hold sees it, so a hold does not block itself.
//   taken                another patient booked it (computed occupancy, or a slot.closed event with reason taken)
//   blocked_by_practice  the practice blocked it (slot.closed with reason blocked, or its hours were closed)
//   booked_by_household  a household appointment is on it or overlaps it
//   held_by_household    another live household hold is on it or overlaps it
//   started              its start time has passed
const UNAVAILABLE_REASONS = ['taken', 'blocked_by_practice', 'booked_by_household', 'held_by_household', 'started'];
const REASON_TEXT = {taken: 'Another patient booked this time.', blocked_by_practice: 'The practice blocked this time.',
  booked_by_household: 'Your household already booked this time.', held_by_household: 'Another of your holds already holds this time.',
  started: 'This time has already started.'};
function unavailableReason(ix, ctx, slotId, {ignoreHoldId = null} = {}) {
  const slot = findSlot(ix, ctx, slotId, {ignoreHoldId});
  if (slot) return slot.state === 'open' ? null : slot.by === 'household' ? 'booked_by_household' : slot.state === 'held' ? 'held_by_household' : 'taken';
  const o = ix.overrides.get(slotId);
  if (o && o.state === 'closed') return o.reason === 'blocked' ? 'blocked_by_practice' : 'taken';
  const p = parseSlotId(slotId), startMs = p ? localToMs(p.date, p.minutes) : null;
  return startMs !== null && startMs <= nowMs(ctx) ? 'started' : 'blocked_by_practice';
}
// The stable, parseable error text used when a slot is not open (Core coded errors carry a message only):
// "<why> Reason: <code>. <next times> Alternatives: [<up to three slot ids>]".
function unavailable(ix, ctx, slotId, why, reason) {
  const ids = alternatives(ix, ctx, slotId).map(s => s.slot_id);
  fail('slot_unavailable', why + ' Reason: ' + reason + '.' + (ids.length ? ' Next open times are listed.' : ' No other open time in the next 14 days.') +
    ' Alternatives: ' + JSON.stringify(ids));
}
const publicSlot = s => ({slot_id: s.slot_id, start: s.start, end: s.end, state: s.state, location_id: s.location_id, visit_type: s.visit_type});

module.exports = {leadFactor, takenByOthers, slotIdFor, parseSlotId, daySlots, providerSlots, findSlot, alternatives, unavailable,
  unavailableReason, UNAVAILABLE_REASONS, REASON_TEXT, publicSlot, localDateOf};
