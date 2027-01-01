'use strict';
// Slots at read time. For a provider and a local date of its office:
//   weekly templates (from <= date < to, on the weekday) -> slots of slot_minutes that fit each block
//   - `closed` exceptions (whole day, or the blocks given; one location or all; a clinician or the whole metro)
//   + `extra` exception blocks   + opened overrides  - closed overrides
// Slots that have started (start <= virtual_now) do not exist, nor do those more than BOOK_AHEAD_DAYS away. Each remaining slot is
//   booked  a household appointment on it (or overlapping it for the same provider), or taken by another patient
//   held    an unexpired household hold on it (or overlapping it for the same provider)
//   open    otherwise.
// Other patients' bookings are not stored: a template slot is taken when fnv1a32(slot_id) / 2^32 is below
// fill_rate x lead_factor(days ahead). An opened override turns that off for its slot.
//
// Two paths give the same slots: providerSlots() builds every slot of a day (a profile's grid, a hold, a booking), and
// openTimes() only the open start minutes, cached per process, which keeps a search over a whole city fast.
const {slotPrefix, startsOf} = require('./store.cjs');
const {slotIdFor, parseSlotId, HHMM_COMPACT} = require('./slot-id.cjs');
const {fail, fnv1a32, fnvAdd, minutesOf, isoWeekday, localToMs, localStamp, daysBetween, addDays, today, nowMs, dayInfo,
  MAX_RANGE_DAYS, BOOK_AHEAD_DAYS, dateRange, activeOn} = require('./common.cjs');

// Near dates fill more: 1.0 today, falling linearly to 0.35 at 14 days ahead (and beyond).
const leadFactor = daysAhead => 1 - 0.65 * Math.min(Math.max(daysAhead, 0), 14) / 14;
const takenByOthers = (slotId, fillRate, daysAhead) => fnv1a32(slotId) / 4294967296 < fillRate * leadFactor(daysAhead);

const exceptionsOn = (part, providerId, date) => {
  const own = part.exceptions.get(providerId + '|' + date), all = part.holidays.get(date);
  return own && all ? [...own, ...all] : own || all || [];
};
const closes = (e, locationId, start, length) => e.kind === 'closed' && (e.location_id === null || e.location_id === locationId) &&
  (!e.blocks || e.blocks.some(b => start < minutesOf(b.end) && minutesOf(b.start) < start + length));

// Candidate slots (before state) of one provider on one local date, keyed by slot id.
function daySlots(ix, provider, date, {locationIds = null, visitType = null} = {}) {
  const part = ix.partOf(provider.id), slots = new Map(), weekday = isoWeekday(date), exceptions = exceptionsOn(part, provider.id, date);
  const wanted = (locationId, type) => (!locationIds || locationIds.has(locationId)) && (!visitType || type === visitType);
  const add = (locationId, type, startMin, length, source) => {
    const id = slotIdFor(provider.id, locationId, type, date, startMin);
    if (!slots.has(id)) slots.set(id, {slot_id: id, provider_id: provider.id, location_id: locationId, visit_type: type, date, startMin, length, source});
  };
  for (const t of part.templates.get(provider.id) || []) {
    if (!wanted(t.location_id, t.visit_type) || !activeOn(t, date) || !t.weekdays.includes(weekday)) continue;
    for (const m of t.starts) if (!exceptions.some(e => closes(e, t.location_id, m, t.slot_minutes))) add(t.location_id, t.visit_type, m, t.slot_minutes, 'template');
  }
  for (const e of exceptions) {
    if (e.kind !== 'extra' || !wanted(e.location_id, e.visit_type)) continue;
    for (const m of startsOf(e)) add(e.location_id, e.visit_type, m, e.slot_minutes, 'extra');
  }
  for (const o of ix.overridesByProviderDate.get(provider.id + '|' + date) || []) {
    if (o.state === 'closed') { slots.delete(o.slot_id); continue; }
    if (!wanted(o.location_id, o.visit_type)) continue;
    slots.set(o.slot_id, {slot_id: o.slot_id, provider_id: provider.id, location_id: o.location_id, visit_type: o.visit_type, date,
      startMin: parseSlotId(o.slot_id).minutes, length: Math.round((Date.parse(o.end) - Date.parse(o.start)) / 60000), source: 'opened', start: o.start, end: o.end});
  }
  return slots;
}

// Household intervals (booked appointments and live holds) for one provider, used for the booked/held states.
function householdIntervals(ix, ctx, providerId, {ignoreHoldId = null, ignoreAppointmentId = null} = {}) {
  const now = nowMs(ctx);
  const booked = (ix.appointmentsByProvider.get(providerId) || []).filter(a => a.status === 'booked' && a.id !== ignoreAppointmentId)
    .map(a => ({slot_id: a.slot_id, start: Date.parse(a.start), end: Date.parse(a.end), id: a.id}));
  const held = (ix.holdsByProvider.get(providerId) || []).filter(h => h.id !== ignoreHoldId && Date.parse(h.expires_at) > now)
    .map(h => ({slot_id: h.slot_id, start: Date.parse(h.start), end: Date.parse(h.end), id: h.id}));
  return {booked, held};
}
const hits = (list, slotId, start, end) => list.find(x => x.slot_id === slotId || (x.start < end && start < x.end));

// All resolved slots of a provider over local dates: a map date -> [{slot_id, start, end, state, location_id, visit_type, ...}],
// without the slots that have started.
function providerSlots(ix, ctx, provider, dates, options = {}) {
  const intervals = householdIntervals(ix, ctx, provider.id, options), byDate = new Map(), now = nowMs(ctx);
  for (const date of dates) {
    const out = [];
    for (const s of daySlots(ix, provider, date, options).values()) {
      const tz = ix.locations.get(s.location_id).tz, ahead = daysBetween(today(ctx, tz), date);
      if (ahead > BOOK_AHEAD_DAYS) continue;
      const startMs = s.start ? Date.parse(s.start) : localToMs(date, s.startMin, tz);
      if (startMs === null || startMs <= now) continue;      // the skipped hour of a spring-forward day, or already started
      const endMs = s.end ? Date.parse(s.end) : startMs + s.length * 60000;
      const booked = hits(intervals.booked, s.slot_id, startMs, endMs), held = booked ? null : hits(intervals.held, s.slot_id, startMs, endMs);
      let state = 'open', by = null;
      if (booked) { state = 'booked'; by = 'household'; }
      else if (held) { state = 'held'; by = held.id; }
      else if (s.source !== 'opened' && takenByOthers(s.slot_id, provider.fill_rate, ahead)) { state = 'booked'; by = 'others'; }
      out.push({slot_id: s.slot_id, start: s.start || localStamp(date, s.startMin, startMs, tz), end: s.end || localStamp(date, s.startMin + s.length, endMs, tz),
        state, location_id: s.location_id, visit_type: s.visit_type, date, startMs, minutes: s.startMin, by});
    }
    byDate.set(date, out.sort((a, b) => a.startMs - b.startMs || (a.slot_id < b.slot_id ? -1 : 1)));
  }
  return byDate;
}

// ---- open times only, for search ----------------------------------------------------------------------------
// Groups {location_id, visit_type, tz, length, starts: [minutes], slots: null | Map(minutes -> slot)} of one date's open
// times. Without household bookings, holds or overrides of the provider the answer depends only on the catalog, the date and
// how many days ahead it is, so it is kept for the life of the process.
const CACHE_LIMIT = 200000;
const NONE = [];
function catalogOpen(part, p, date, daysAhead) {
  const key = p.id + '|' + date + '|' + daysAhead, known = part.open.get(key);
  if (known) return known;
  const templates = part.templates.get(p.id) || NONE, exceptions = exceptionsOn(part, p.id, date), weekday = isoWeekday(date), groups = [];
  const limit = p.fill_rate * leadFactor(daysAhead) * 4294967296, info = dayInfo(date, part.metro.tz);
  for (const t of templates) {
    if (t.weekdays.includes(weekday) && activeOn(t, date)) addOpen(groups, info, limit, t.location_id, t.visit_type, t.prefix, t.slot_minutes, t.starts, exceptions);
  }
  for (const e of exceptions) if (e.kind === 'extra') {
    addOpen(groups, info, limit, e.location_id, e.visit_type, slotPrefix(p.id, e.location_id, e.visit_type), e.slot_minutes, startsOf(e), NONE);
  }
  for (const g of groups) { g.seen = null; if (g.blocks > 1) g.starts.sort((x, y) => x - y); }
  if (part.open.size > CACHE_LIMIT) part.open.clear();
  part.open.set(key, groups);
  return groups;
}
// Adds one block's open starts to its office and visit type. A start two blocks share counts once, as the first has it.
function addOpen(groups, info, limit, locationId, type, prefix, length, starts, exceptions) {
  let g = groups.find(x => x.location_id === locationId && x.visit_type === type);
  if (!g) groups.push(g = {location_id: locationId, visit_type: type, tz: info.tz, length, starts: [], slots: null, lengths: null, seen: null, blocks: 0});
  else if (!g.seen) g.seen = new Set(g.all);
  g.blocks++;
  const day = fnvAdd(prefix, info.compact + 'T'), all = [];
  for (const m of starts) {
    if (exceptions.length && exceptions.some(e => closes(e, locationId, m, length))) continue;
    if (g.seen) { if (g.seen.has(m)) continue; g.seen.add(m); } else all.push(m);
    if (fnvAdd(day, HHMM_COMPACT[m]) < limit) continue;                          // taken by another patient
    if (info.fixed === null && localToMs(info.date, m, info.tz) === null) continue;
    if (length !== g.length) (g.lengths = g.lengths || new Map()).set(m, length);
    g.starts.push(m);
  }
  g.all = all;
}
// Whether the run has anything of its own on this provider's calendar.
const touched = (ix, providerId) => ix.overridesByProvider.has(providerId) || ix.holdsByProvider.has(providerId) ||
  (ix.appointmentsByProvider.get(providerId) || []).some(a => a.status === 'booked');
function openTimes(ix, ctx, part, p, date, todayDate = today(ctx, part.metro.tz)) {
  const ahead = daysBetween(todayDate, date);
  if (ahead > BOOK_AHEAD_DAYS) return NONE;
  if (!touched(ix, p.id)) {
    const groups = catalogOpen(part, p, date, ahead);
    if (date > todayDate) return groups;
    const now = nowMs(ctx);
    return groups.map(g => ({...g, starts: g.starts.filter(m => localToMs(date, m, g.tz) > now)}));
  }
  const groups = new Map();
  for (const s of providerSlots(ix, ctx, p, [date]).get(date)) {
    if (s.state !== 'open') continue;
    const key = s.location_id + '|' + s.visit_type;
    if (!groups.has(key)) groups.set(key, {location_id: s.location_id, visit_type: s.visit_type, tz: ix.locations.get(s.location_id).tz, length: 0, starts: [], slots: new Map(), lengths: null});
    const g = groups.get(key);
    g.starts.push(s.minutes);
    g.slots.set(s.minutes, s);
  }
  return [...groups.values()];
}
// One open time of openTimes() as a slot.
function slotAt(p, date, g, minutes) {
  const s = g.slots && g.slots.get(minutes);
  if (s) return s;
  const startMs = localToMs(date, minutes, g.tz), length = (g.lengths && g.lengths.get(minutes)) || g.length;
  return {slot_id: slotIdFor(p.id, g.location_id, g.visit_type, date, minutes), start: localStamp(date, minutes, startMs, g.tz),
    end: localStamp(date, minutes + length, startMs + length * 60000, g.tz), state: 'open', location_id: g.location_id, visit_type: g.visit_type, date, startMs, minutes, by: null};
}

// ---- one slot -------------------------------------------------------------------------------------------------
// One slot by id with its current state, or null when it does not exist (unknown, closed, or already started).
function findSlot(ix, ctx, slotId, options = {}) {
  const p = parseSlotId(slotId), provider = p && ix.providers.get(p.provider_id);
  if (!provider || !provider.location_ids.includes(p.location_id)) return null;
  const day = providerSlots(ix, ctx, provider, [p.date], {...options, locationIds: new Set([p.location_id]), visitType: p.visit_type});
  return day.get(p.date).find(s => s.slot_id === slotId) || null;
}
// The provider's first n open slots of a visit type from a local date on (within `days`), soonest first.
function nextOpen(ix, ctx, provider, {visitType = null, from = null, days = MAX_RANGE_DAYS, n = 1, except = null, locationIds = null} = {}) {
  const start = today(ctx, ix.locations.get(provider.location_ids[0]).tz), first = from && from > start ? from : start, out = [];
  for (let i = 0; i < days; i += 7) {
    const dates = dateRange(addDays(first, i), addDays(first, Math.min(i + 6, days - 1)));
    for (const slots of providerSlots(ix, ctx, provider, dates, {visitType, locationIds}).values()) {
      for (const s of slots) if (s.state === 'open' && s.slot_id !== except) { out.push(s); if (out.length === n) return out; }
    }
  }
  return out;
}
// Up to n open slots of the same provider and visit type, from the requested slot's date onward (14 days), soonest first.
function alternatives(ix, ctx, slotId, n = 3) {
  const p = parseSlotId(slotId), provider = p && ix.providers.get(p.provider_id);
  return provider ? nextOpen(ix, ctx, provider, {visitType: p.visit_type, from: p.date, n, except: slotId}) : [];
}
// Why a slot cannot be held or booked now, as a stable code (null when it is open). ignoreHoldId reads the slot as
// that hold sees it, so a hold does not block itself.
//   taken                another patient booked it (computed occupancy, or a slot.closed event with reason taken)
//   blocked_by_practice  the practice blocked it (slot.closed with reason blocked, or its hours were closed)
//   booked_by_household  a household appointment is on it or overlaps it
//   held_by_household    another live household hold is on it or overlaps it
//   started              its start time has passed
const UNAVAILABLE_REASONS = ['taken', 'blocked_by_practice', 'booked_by_household', 'held_by_household', 'started'];
const REASON_TEXT = {taken: 'Another patient booked this time.', blocked_by_practice: 'This time is no longer offered.',
  booked_by_household: 'Your household already booked this time.', held_by_household: 'Another of your holds already holds this time.',
  started: 'This time has already started.'};
function unavailableReason(ix, ctx, slotId, options = {}) {
  const slot = findSlot(ix, ctx, slotId, options);
  if (slot) return slot.state === 'open' ? null : slot.by === 'household' ? 'booked_by_household' : slot.state === 'held' ? 'held_by_household' : 'taken';
  const o = ix.overrides.get(slotId);
  if (o && o.state === 'closed') return o.reason === 'blocked' ? 'blocked_by_practice' : 'taken';
  const p = parseSlotId(slotId), location = p && ix.locations.get(p.location_id), startMs = location ? localToMs(p.date, p.minutes, location.tz) : null;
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
const slotRef = s => ({slot_id: s.slot_id, start: s.start, end: s.end, location_id: s.location_id, visit_type: s.visit_type});

module.exports = {leadFactor, takenByOthers, slotIdFor, parseSlotId, daySlots, providerSlots, openTimes, slotAt, findSlot, nextOpen,
  alternatives, unavailable, unavailableReason, UNAVAILABLE_REASONS, REASON_TEXT, publicSlot, slotRef};
