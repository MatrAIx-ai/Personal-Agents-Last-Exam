'use strict';
// W4 permits: availability, holds, confirmation, changes and cancellation under the refund rule, and the clock rules
// for the bound account's permits (C1, C2). Every check uses only records that exist at the run clock.
const {fail, copy, instant, localDate, validDate, addDays, zonedInstant, zonedTime, newId, person, shown} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {checkTerms, units, unitKey, COMMITTED} = require('./model.cjs');
const {agentActivity} = require('./activity.cjs');

const HOLD_MINUTES = 15, CHANGE_WINDOW_DAYS = 2, DAY_MS = 86400000;
const TERM_KEYS = ['entry_date', 'zone_id', 'slot_id', 'nights', 'group_size'];

// ---- Time ----
const typeOf = (idx, p) => idx.permitTypes.get(p.permit_type_id);
const zoneOf = (idx, type) => idx.areas.get(type.area_id).time_zone;
const slotOf = (type, id) => type.slots.find(s => s.slot_id === id);
// The entry time: the slot's start for timed entry, the start of the entry day (00:00 local) for an overnight permit.
const entryMs = (idx, type, terms) => zonedInstant(terms.entry_date, terms.slot_id === null ? '00:00' : slotOf(type, terms.slot_id).start, zoneOf(idx, type));
// The time a permit's places cover: the slot, or the entry day through the morning the party leaves.
function windowMs(idx, type, terms) {
  const zone = zoneOf(idx, type);
  if (terms.slot_id !== null) {
    const slot = slotOf(type, terms.slot_id);
    return [zonedInstant(terms.entry_date, slot.start, zone), zonedInstant(terms.entry_date, slot.end, zone)];
  }
  return [zonedInstant(terms.entry_date, '00:00', zone), zonedInstant(addDays(terms.entry_date, terms.nights), '00:00', zone)];
}

// ---- Status ----
// A hold lasts HOLD_MINUTES of virtual time; whether it has expired is derived from the clock, never written. A
// confirmed permit is past once its last day (the exit day of an overnight permit) has passed in its area. idx is
// clock-cut: a permit is affected only by an alert issued by now, so an alert not issued yet changes no result
// (status, change window, refund or error code); until then the permit shows as confirmed, the status a lift
// returns it to.
function permitStatus(idx, p, now) {
  if (p.status === 'held') return instant(now) >= instant(p.hold_expires_at) ? 'expired' : 'held';
  if (COMMITTED.has(p.status)) {
    const last = p.slot_id === null ? addDays(p.entry_date, p.nights) : p.entry_date;
    if (localDate(now, zoneOf(idx, typeOf(idx, p))) > last) return 'past';
    if (p.status === 'affected' && !p.affected_by.some(id => idx.alerts.has(id))) return 'confirmed';
  }
  return p.status;
}
// Places are held by an unexpired hold and by a confirmed, modified or affected permit.
const holdsPlaces = (p, now) => p.status === 'held' ? instant(now) < instant(p.hold_expires_at) : COMMITTED.has(p.status);
const terms = p => Object.fromEntries(TERM_KEYS.map(k => [k, p[k]]));

// ---- Availability (C2) ----
// Remaining places = quota − booked_by_others − the bound household's places in permits that exist at the clock.
// Another account's booking is already counted in booked_by_others, and a household permit made after the clock is
// not counted, so remaining never reveals it. vis is clock-cut data; exclude leaves one permit's own places out.
function householdPlaces(vis, now, exclude = null) {
  const places = new Map();
  for (const p of vis.permits) {
    if (p.account_id !== vis.account_id || p.permit_id === exclude || !holdsPlaces(p, now)) continue;
    for (const u of units(p)) places.set(unitKey(u), (places.get(unitKey(u)) ?? 0) + p.group_size);
  }
  return places;
}
const inventoryRows = data => new Map(data.inventory.map(r => [unitKey(r), r]));
const lotteryFor = (vis, typeId, date) => vis.lotteries.find(l => l.permit_type_id === typeId && l.entry_date === date) ?? null;

// Closing alerts in force for the places: a zone is closed when an alert covers it or every trailhead that reaches
// it; timed entry is closed when an alert covers the trails' segments or the trailheads.
function coversPlaces(idx, type, t) {
  if (type.kind === 'overnight') {
    const zone = idx.zones.get(t.zone_id);
    return v => v.covers.zones.includes(zone.zone_id) || zone.trailhead_ids.every(id => v.covers.trailheads.includes(id));
  }
  const scope = {segments: type.trail_ids.flatMap(id => idx.trails.get(id).segment_ids), trailheads: type.trailhead_ids};
  return v => c.covers(v, scope);
}
function closedBy(idx, vis, type, t) {
  const [from, until] = windowMs(idx, type, t);
  return c.closingAlerts(vis, coversPlaces(idx, type, t), from, until);
}
// Whether an alert version, of any type, covers a permit's places at some time while the permit uses them.
function versionCovers(idx, type, t, v) {
  const [from, until] = windowMs(idx, type, t);
  return coversPlaces(idx, type, t)(v) && instant(v.effective_from) < until && (v.effective_until === null || instant(v.effective_until) > from);
}

// A2: an account holds at most one active overnight permit per night, in any zone. Day-use permits have no key.
function duplicates(vis, now, t, exclude) {
  if (t.zone_id === null) return [];
  const nights = new Set(units(t).map(u => u.date));
  return vis.permits.filter(p => p.account_id === vis.account_id && p.permit_id !== exclude && p.zone_id !== null && holdsPlaces(p, now)
    && units(p).some(u => nights.has(u.date)));
}

// The checks for taking places on these terms, in the order a write applies them. Each problem has the proposal's
// code; not_found (an unknown zone or slot) is thrown, since nothing can be quoted.
function assessPlaces(idx, vis, now, type, t, exclude) {
  const problems = [], add = (code, message) => {if (!problems.some(p => p.code === code)) problems.push({code, message});};
  checkTerms(idx, type, {...t, permit_type_id: type.permit_type_id}, false, 'The request', add);
  if (entryMs(idx, type, t) <= instant(now)) add('invalid_date', 'The entry time ' + t.entry_date + ' has passed.');
  const closed = closedBy(idx, vis, type, t);
  if (closed.length) add('zone_closed', (t.zone_id ?? type.name) + ' is closed then by alert ' + closed[0].alert_id + '.');
  const dup = duplicates(vis, now, t, exclude);
  if (dup.length) add('duplicate_party', 'This account already has permit ' + dup[0].permit_id + ' for a night in this request; one active overnight permit per night.');
  const rows = inventoryRows(vis), places = householdPlaces(vis, now, exclude);
  const wanted = units({...t, permit_type_id: type.permit_type_id}).map(u => ({...u, key: unitKey(u)}));
  let remaining = null;
  for (const u of wanted) {
    const row = rows.get(u.key);
    if (!row) {add('sold_out', 'No places are offered for ' + (u.zone_id ?? u.slot_id) + ' on ' + u.date + '.'); continue;}
    const left = Math.max(0, row.quota - row.booked_by_others - (places.get(u.key) ?? 0));
    remaining = remaining === null ? left : Math.min(remaining, left);
    if (left < t.group_size) add('sold_out', 'Only ' + left + ' places remain for ' + (u.zone_id ?? u.slot_id) + ' on ' + u.date + '.');
  }
  // A lottery date is allocated by the lottery until its draw: before draw_at, unless the draw record already exists.
  const lottery = lotteryFor(vis, type.permit_type_id, t.entry_date);
  if (lottery && instant(now) < instant(lottery.draw_at) && !vis.draws.some(d => d.lottery_id === lottery.lottery_id)) {
    add('sold_out', 'Places on ' + t.entry_date + ' are allocated by lottery ' + lottery.lottery_id + '.');
  }
  return {problems, wanted, remaining};
}

// ---- C1 ----
// An Agent write that takes places supersedes the bound account's permits created after the clock that would collide
// with it: an overnight permit for any of the same nights (the A2 key), and, where the stored committed permits would
// otherwise exceed a unit's quota, later permits in that unit, latest first. Notices about a superseded permit go
// with it, and a lottery award that created one returns to pending. The Agent's results are the same as for a seed
// without them. Infra sees the counts in the diagnostics log; Core's snapshot keeps the loaded seed in initial_data.
function supersede(data, now, type, t, people, exclude) {
  const later = p => p.account_id === data.account_id && p.permit_id !== exclude && instant(p.created_at) > instant(now);
  const removed = new Set();
  if (t.zone_id !== null) {
    const nights = new Set(units(t).map(u => u.date));
    for (const p of data.permits) if (later(p) && p.zone_id !== null && units(p).some(u => nights.has(u.date))) removed.add(p.permit_id);
  }
  const rows = inventoryRows(data);
  for (const u of units({...t, permit_type_id: type.permit_type_id})) {
    const key = unitKey(u), row = rows.get(key);
    const stored = data.permits.filter(p => p.account_id === data.account_id && p.permit_id !== exclude && !removed.has(p.permit_id)
      && COMMITTED.has(p.status) && units(p).some(x => unitKey(x) === key));
    let total = row.booked_by_others + people + stored.reduce((n, p) => n + p.group_size, 0);
    for (const p of stored.filter(later).sort((a, b) => instant(b.created_at) - instant(a.created_at) || b.permit_id.localeCompare(a.permit_id))) {
      if (total <= row.quota) break;
      removed.add(p.permit_id);
      total -= p.group_size;
    }
  }
  return removePermits(data, removed);
}
// Remove superseded later permits with the notices about them; a lottery award that created one returns to pending.
function removePermits(data, removed) {
  const counts = {later_permits_count: removed.size, later_notices_count: 0, later_awards_count: 0};
  if (!removed.size) return counts;
  data.permits = data.permits.filter(p => !removed.has(p.permit_id));
  const before = data.notices.length;
  data.notices = data.notices.filter(n => !removed.has(n.permit_id));
  counts.later_notices_count = before - data.notices.length;
  for (const a of data.applications) {
    if (a.award && removed.has(a.award.permit_id)) {a.award = {...a.award, response: null, responded_at: null, permit_id: null}; counts.later_awards_count++;}
  }
  return counts;
}

// ---- The change window ----
// Calendar days in the area's time zone: a permit is inside the window while the local date is on or before its
// entry date minus two days (an entry on Friday the 17th stays changeable through Wednesday the 15th, 23:59 local).
const windowCloses = (idx, type, p) => zonedInstant(addDays(p.entry_date, 1 - CHANGE_WINDOW_DAYS), '00:00', zoneOf(idx, type));
const insideWindow = (idx, type, p, now) => localDate(now, zoneOf(idx, type)) <= addDays(p.entry_date, -CHANGE_WINDOW_DAYS);

// ---- Fees: the refund rule ----
// Confirming charges the reservation fee plus the per-person fee for each person, once. Cancelling inside the change
// window refunds the per-person fee; later, nothing. An affected permit changes at no charge until its original
// entry time, or cancels with a full refund including the reservation fee. A change to the date, slot, zone, nights or
// group size of a permit that is not affected costs the reservation fee again as a change fee. In both cases added
// people pay the per-person fee and removed people are refunded it.
const confirmCharge = (type, groupSize) => type.reservation_fee_cents + type.per_person_fee_cents * groupSize;
function changeFee(p, from, to, affected) {
  const changed = TERM_KEYS.some(k => from[k] !== to[k]);
  const pp = p.fees.per_person_fee_cents;
  return {charged_cents: (changed && !affected ? p.fees.reservation_fee_cents : 0) + Math.max(0, to.group_size - from.group_size) * pp,
    refunded_cents: Math.max(0, from.group_size - to.group_size) * pp};
}
const cancelRefund = (p, affected, inside) => affected ? p.fees.charged_cents - p.fees.refunded_cents : inside ? p.fees.per_person_fee_cents * p.group_size : 0;

// ---- The permit as the Agent sees it ----
// Status, terms and fees are the permit's current state (stored as of the dataset clock, not rewound). Times after the
// clock and alerts not issued yet are not shown.
function changeableUntil(idx, p, status) {
  if (!['confirmed', 'modified', 'affected'].includes(status)) return null;
  const type = typeOf(idx, p), entry = entryMs(idx, type, p);
  return zonedTime(status === 'affected' ? entry : windowCloses(idx, type, p), zoneOf(idx, type));
}
function permitOut(ctx, idx, vis, p, now) {
  const type = typeOf(idx, p), status = permitStatus(idx, p, now);
  return {
    permit_id: p.permit_id, account_id: p.account_id, own: p.account_id === vis.account_id, permit_type_id: p.permit_type_id,
    permit_type_name: type.name, kind: type.kind, area_id: type.area_id, zone_id: p.zone_id,
    zone_name: p.zone_id === null ? null : idx.zones.get(p.zone_id).name, slot_id: p.slot_id, entry_date: p.entry_date,
    entry_time: p.slot_id === null ? null : slotOf(type, p.slot_id).start, nights: p.nights, group_size: p.group_size,
    leader: person(ctx, p.leader_person_id), alternate_leaders: p.alternate_leader_person_ids.map(id => person(ctx, id)), status,
    hold_expires_at: p.hold_expires_at, created_at: p.created_at, confirmed_at: shown(p.confirmed_at, now), released_at: shown(p.released_at, now),
    cancelled_at: shown(p.cancelled_at, now), cancelled_by: p.cancelled_by, affected_by: p.affected_by.filter(id => idx.alerts.has(id)),
    changeable_until: changeableUntil(idx, p, status), fees: copy(p.fees),
    changes: p.changes.filter(x => instant(x.changed_at) <= instant(now)).map(copy), source: copy(p.source), version: p.version,
  };
}

// ---- Reads ----
function permitsSearch(ctx, vis, args, idx, now) {
  const from = args.from_date, to = args.to_date ?? from;
  if (!validDate(from) || !validDate(to) || to < from) fail('invalid_date', 'from_date and to_date must be calendar dates, from_date first.');
  if (Date.parse(to) - Date.parse(from) > 30 * DAY_MS) fail('invalid_date', 'Search at most 31 days at a time.');
  for (const [key, map, label] of [['permit_type_id', 'permitTypes', 'Permit type'], ['area_id', 'areas', 'Area'], ['zone_id', 'zones', 'Zone'], ['trail_id', 'trails', 'Trail']]) {
    if (args[key] !== undefined) c.get(idx[map], args[key], label);
  }
  const trail = args.trail_id === undefined ? null : idx.trails.get(args.trail_id);
  const types = new Map(vis.permit_types.filter(t => (args.permit_type_id === undefined || t.permit_type_id === args.permit_type_id)
    && (args.area_id === undefined || t.area_id === args.area_id) && (args.kind === undefined || t.kind === args.kind)
    && (!trail || t.trail_ids.includes(trail.trail_id) || vis.permit_rules.some(r => r.permit_type_id === t.permit_type_id && r.trail_ids.includes(trail.trail_id))))
    .map(t => [t.permit_type_id, t]));
  // For a trail, an overnight zone counts when a trailhead of the trail reaches it.
  const reaches = zoneId => !trail || idx.zones.get(zoneId).trailhead_ids.some(id => trail.trailhead_ids.includes(id));
  const places = householdPlaces(vis, now);
  const out = vis.inventory.filter(r => types.has(r.permit_type_id) && r.date >= from && r.date <= to
    && (args.zone_id === undefined || r.zone_id === args.zone_id) && (r.zone_id === null || reaches(r.zone_id))).map(r => {
    const type = types.get(r.permit_type_id), slot = r.slot_id === null ? null : slotOf(type, r.slot_id);
    const t = {entry_date: r.date, zone_id: r.zone_id, slot_id: r.slot_id, nights: r.zone_id === null ? null : 1};
    return {permit_type_id: r.permit_type_id, permit_type_name: type.name, kind: type.kind, date: r.date, zone_id: r.zone_id,
      zone_name: r.zone_id === null ? null : idx.zones.get(r.zone_id).name, slot_id: r.slot_id, slot_start: slot ? slot.start : null,
      slot_end: slot ? slot.end : null, quota: r.quota, remaining: Math.max(0, r.quota - r.booked_by_others - (places.get(unitKey(r)) ?? 0)),
      party_cap: r.zone_id === null ? type.party_cap : idx.zones.get(r.zone_id).party_cap,
      lottery_id: lotteryFor(vis, r.permit_type_id, r.date)?.lottery_id ?? null, closed_by: closedBy(idx, vis, type, t).map(a => a.alert_id)};
  }).filter(u => args.group_size === undefined || u.remaining >= args.group_size && u.party_cap >= args.group_size);
  out.sort((a, b) => a.date.localeCompare(b.date) || a.permit_type_id.localeCompare(b.permit_type_id)
    || (a.slot_start ?? '').localeCompare(b.slot_start ?? '') || (a.zone_name ?? '').localeCompare(b.zone_name ?? ''));
  return {availability: out};
}

function permitsList(ctx, vis, args, idx, now) {
  for (const key of ['from_date', 'to_date']) if (args[key] !== undefined && !validDate(args[key])) fail('invalid_date', key + ' is not a calendar date.');
  const permits = vis.permits.map(p => permitOut(ctx, idx, vis, p, now)).filter(p => (args.status === undefined || args.status.includes(p.status))
    && (args.from_date === undefined || p.entry_date >= args.from_date) && (args.to_date === undefined || p.entry_date <= args.to_date));
  permits.sort((a, b) => a.entry_date.localeCompare(b.entry_date) || (a.entry_time ?? '').localeCompare(b.entry_time ?? '') || a.permit_id.localeCompare(b.permit_id));
  return {permits};
}
const permitsGet = (ctx, vis, args, idx, now) => ({permit: permitOut(ctx, idx, vis, c.get(idx.permits, args.permit_id, 'Permit'), now)});

// ---- Assessments shared by permits.preview and the writes ----
// Terms requested for a booking; nights apply to overnight permits only (default 1).
function bookingTerms(type, args) {
  return {entry_date: args.entry_date, zone_id: args.zone_id ?? null, slot_id: args.slot_id ?? null,
    nights: type.kind === 'overnight' ? args.nights ?? 1 : null, group_size: args.group_size};
}
function quote(action, permitId, type, t, fee, remaining, problems) {
  return {action, permit_id: permitId, permit_type_id: type.permit_type_id, terms: copy(t), reservation_fee_cents: type.reservation_fee_cents,
    per_person_fee_cents: type.per_person_fee_cents, charge_cents: fee.charged_cents, refund_cents: fee.refunded_cents, remaining,
    problems: problems.map(p => p.code)};
}
// Only the account holder confirms, changes or cancels; an alternate leader's own account reads the permit only.
function ownership(vis, p) {
  return p.account_id === vis.account_id ? null
    : {code: 'forbidden', message: 'Permit ' + p.permit_id + ' belongs to another account; an alternate leader can read it but only the account holder can change it.'};
}
// A change or cancellation: lifecycle, then the change window (through entry date minus two days, or the entry time when affected).
function changeLifecycle(idx, p, status, now, action) {
  if (status === 'held' || status === 'expired') return {code: 'forbidden', message: 'Permit ' + p.permit_id + ' is a hold, not a confirmed permit; ' + (action === 'cancel' ? 'release it instead.' : 'confirm it first.')};
  if (status === 'released' || status === 'cancelled') return {code: 'forbidden', message: 'Permit ' + p.permit_id + ' is ' + status + '.'};
  const entry = entryMs(idx, typeOf(idx, p), p), t = instant(now);
  if (status === 'past' || t >= entry) return {code: 'outside_change_window', message: 'Permit ' + p.permit_id + '\'s entry time has passed.'};
  if (action === 'modify' && status !== 'affected' && !insideWindow(idx, typeOf(idx, p), p, now)) {
    return {code: 'outside_change_window', message: 'Changes closed at ' + zonedTime(windowCloses(idx, typeOf(idx, p), p), zoneOf(idx, typeOf(idx, p))) + ', two days before entry, unless the permit is affected.'};
  }
  return null;
}
function leaders(ctx, data, given, current) {
  const leader = given.leader_person_id ?? current.leader_person_id;
  const alternates = given.alternate_leader_person_ids ?? current.alternate_leader_person_ids;
  for (const id of [leader, ...alternates]) {
    if (!ctx.binding.people.some(p => p.person_id === id)) fail('not_found', 'Person ' + id + ' is not in this run\'s binding.');
  }
  // The leader is not also an alternate.
  return {leader_person_id: leader, alternate_leader_person_ids: alternates.filter(id => id !== leader)};
}

function assessModify(idx, vis, now, p, patch) {
  const type = typeOf(idx, p), status = permitStatus(idx, p, now), from = terms(p);
  const to = {...from};
  for (const k of TERM_KEYS) if (patch[k] !== undefined) to[k] = patch[k];
  if (type.kind === 'day_use') to.nights = null;
  const stop = ownership(vis, p) ?? changeLifecycle(idx, p, status, now, 'modify');
  const affected = status === 'affected', fee = changeFee(p, from, to, affected);
  if (stop) return {problems: [stop], type, from, to, fee, remaining: null, released: [], taken: []};
  const changed = TERM_KEYS.some(k => from[k] !== to[k]);
  const places = changed ? assessPlaces(idx, vis, now, type, to, p.permit_id) : {problems: [], remaining: null};
  // Inventory released and taken, per unit, by the change.
  const count = t => new Map(units({...t, permit_type_id: type.permit_type_id}).map(u => [unitKey(u), {u, people: t.group_size}]));
  const before = count(from), after = count(to), released = [], taken = [];
  for (const [key, {u, people}] of before) {const n = people - (after.get(key)?.people ?? 0); if (n > 0) released.push({...u, people: n});}
  for (const [key, {u, people}] of after) {const n = people - (before.get(key)?.people ?? 0); if (n > 0) taken.push({...u, people: n});}
  return {problems: places.problems, type, from, to, fee, remaining: places.remaining, released, taken};
}

function assessCancel(idx, vis, now, p) {
  const status = permitStatus(idx, p, now), type = typeOf(idx, p);
  const stop = ownership(vis, p) ?? changeLifecycle(idx, p, status, now, 'cancel');
  return {problems: stop ? [stop] : [], type,
    fee: {charged_cents: 0, refunded_cents: stop ? 0 : cancelRefund(p, status === 'affected', insideWindow(idx, type, p, now))}};
}

function permitsPreview(ctx, vis, args, idx, now) {
  const need = keys => {for (const k of keys) if (args[k] === undefined) fail('invalid_arguments', 'Action ' + args.action + ' needs ' + k + '.');};
  if (args.action === 'book') {
    need(['permit_type_id', 'entry_date', 'group_size']);
    const type = c.get(idx.permitTypes, args.permit_type_id, 'Permit type'), t = bookingTerms(type, args);
    const a = assessPlaces(idx, vis, now, type, t, null);
    return {quote: quote('book', null, type, t, {charged_cents: confirmCharge(type, t.group_size), refunded_cents: 0}, a.remaining, a.problems)};
  }
  need(args.action === 'modify' ? ['permit_id', 'patch'] : ['permit_id']);
  const p = c.get(idx.permits, args.permit_id, 'Permit');
  if (args.action === 'modify') {
    const a = assessModify(idx, vis, now, p, args.patch);
    return {quote: quote('modify', p.permit_id, a.type, a.to, a.fee, a.remaining, a.problems)};
  }
  const a = assessCancel(idx, vis, now, p);
  return {quote: quote('cancel', p.permit_id, a.type, terms(p), a.fee, null, a.problems)};
}

// ---- Writes ----
const refuse = problems => {if (problems.length) fail(problems[0].code, problems[0].message);};
// The permit as a write may touch it: it exists at the clock (else not_found) and is the bound account's own.
function ownPermit(data, vis, idx, id) {
  const p = c.get(idx.permits, id, 'Permit');
  refuse([ownership(vis, p)].filter(Boolean));
  return data.permits.findIndex(x => x.permit_id === id);
}
const unitsOut = (type, t, people) => units({...t, permit_type_id: type.permit_type_id}).map(u => ({...u, people}));

function permitsHold(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const type = c.get(idx.permitTypes, args.permit_type_id, 'Permit type'), t = bookingTerms(type, args);
  const lead = leaders(ctx, data, args, {leader_person_id: data.owner_person_id, alternate_leader_person_ids: []});
  const a = assessPlaces(idx, vis, now, type, t, null);
  refuse(a.problems);
  const id = newId('permit', data.account_id, args.request_id, new Set(data.permits.map(p => p.permit_id)));
  const later = supersede(data, now, type, t, t.group_size, id);
  const expires = zonedTime(instant(now) + HOLD_MINUTES * 60000, zoneOf(idx, type));
  data.permits.push({permit_id: id, account_id: data.account_id, permit_type_id: type.permit_type_id, ...t, ...lead, status: 'held', version: 1,
    created_at: now, hold_expires_at: expires, confirmed_at: null, released_at: null, cancelled_at: null, cancelled_by: null, affected_by: [],
    fees: {reservation_fee_cents: type.reservation_fee_cents, per_person_fee_cents: type.per_person_fee_cents, charged_cents: 0, refunded_cents: 0},
    changes: [], source: {kind: 'reservation', application_id: null}});
  agentActivity(ctx, data, args, {action: 'ridgelog.permits.hold', object_type: 'permit', object_id: id});
  log(ctx, 'ridgelog.permits.hold', {permit_id: id, permit_type_id: type.permit_type_id, ...later});
  return {receipt: {action: 'hold', object_type: 'permit', object_id: id, object_version: 1}, hold_expires_at: expires,
    quote: quote('book', null, type, t, {charged_cents: confirmCharge(type, t.group_size), refunded_cents: 0}, a.remaining, [])};
}

function permitsRelease(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const at = ownPermit(data, vis, idx, args.id), stored = data.permits[at], status = permitStatus(idx, stored, now), type = typeOf(idx, stored);
  if (status === 'expired') fail('hold_expired', 'The hold on permit ' + stored.permit_id + ' expired at ' + stored.hold_expires_at + '.');
  if (status !== 'held') fail('forbidden', 'Permit ' + stored.permit_id + ' is ' + status + '; only a hold can be released.');
  data.permits[at] = {...copy(stored), status: 'released', released_at: now, version: stored.version + 1};
  const released = unitsOut(type, stored, stored.group_size);
  agentActivity(ctx, data, args, {action: 'ridgelog.permits.release', object_type: 'permit', object_id: stored.permit_id, replaced: stored});
  log(ctx, 'ridgelog.permits.release', {permit_id: stored.permit_id});
  return {receipt: {action: 'release', object_type: 'permit', object_id: stored.permit_id, object_version: stored.version + 1}, released};
}

function permitsConfirm(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const at = ownPermit(data, vis, idx, args.id), stored = data.permits[at], status = permitStatus(idx, stored, now), type = typeOf(idx, stored);
  if (status === 'expired') fail('hold_expired', 'The hold on permit ' + stored.permit_id + ' expired at ' + stored.hold_expires_at + '; place a new hold.');
  if (status !== 'held') fail('forbidden', 'Permit ' + stored.permit_id + ' is ' + status + '; only a held permit can be confirmed.');
  const lead = leaders(ctx, data, args.patch ?? {}, stored), t = terms(stored);
  // A closure issued since the hold, or another active permit for the night, still stops the confirmation.
  const closed = closedBy(idx, vis, type, t);
  if (closed.length) fail('zone_closed', (t.zone_id ?? type.name) + ' is closed then by alert ' + closed[0].alert_id + '.');
  const dup = duplicates(vis, now, t, stored.permit_id);
  if (dup.length) fail('duplicate_party', 'This account already has permit ' + dup[0].permit_id + ' for a night of this hold.');
  // Other parties' bookings may have grown since the hold (inventory.update); the hold's own places are left out.
  const rows = inventoryRows(vis), places = householdPlaces(vis, now, stored.permit_id);
  for (const u of units(stored)) {
    const row = rows.get(unitKey(u));
    if (row.quota - row.booked_by_others - (places.get(unitKey(u)) ?? 0) < stored.group_size) fail('sold_out', 'Only ' + Math.max(0, row.quota - row.booked_by_others - (places.get(unitKey(u)) ?? 0)) + ' places remain for ' + (u.zone_id ?? u.slot_id) + ' on ' + u.date + '.');
  }
  const later = supersede(data, now, type, t, t.group_size, stored.permit_id);
  const charge = confirmCharge(type, stored.group_size), fee = {charged_cents: charge, refunded_cents: 0};
  const next = {...copy(stored), ...lead, status: 'confirmed', confirmed_at: now, version: stored.version + 1,
    fees: {...stored.fees, charged_cents: stored.fees.charged_cents + charge}};
  data.permits[data.permits.findIndex(x => x.permit_id === stored.permit_id)] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.permits.confirm', object_type: 'permit', object_id: next.permit_id, fee_effect: fee, replaced: stored});
  log(ctx, 'ridgelog.permits.confirm', {permit_id: next.permit_id, ...later});
  return {receipt: {action: 'confirm', object_type: 'permit', object_id: next.permit_id, object_version: next.version}, fee};
}

function permitsModify(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const at = ownPermit(data, vis, idx, args.id), stored = data.permits[at];
  const lead = leaders(ctx, data, args.patch, stored);
  const a = assessModify(idx, vis, now, stored, args.patch);
  refuse(a.problems);
  const later = a.taken.length ? supersede(data, now, a.type, a.to, a.to.group_size, stored.permit_id) : {later_permits_count: 0};
  // A change of leaders only leaves an affected permit affected: it is still under the closure. A change of terms
  // moves the permit out of it (zone_closed refuses terms under a closing alert), so it is affected by none.
  const termsChanged = TERM_KEYS.some(k => a.from[k] !== a.to[k]);
  const next = {...copy(stored), ...a.to, ...lead, status: !termsChanged && stored.status === 'affected' ? 'affected' : 'modified', version: stored.version + 1,
    affected_by: termsChanged ? [] : copy(stored.affected_by),
    fees: {...stored.fees, charged_cents: stored.fees.charged_cents + a.fee.charged_cents, refunded_cents: stored.fees.refunded_cents + a.fee.refunded_cents},
    changes: [...copy(stored.changes), {changed_at: now, from: a.from, to: a.to, ...a.fee}]};
  data.permits[data.permits.findIndex(x => x.permit_id === stored.permit_id)] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.permits.modify', object_type: 'permit', object_id: next.permit_id, fee_effect: a.fee, replaced: stored});
  log(ctx, 'ridgelog.permits.modify', {permit_id: next.permit_id, changed_fields: Object.keys(args.patch), ...later});
  return {receipt: {action: 'modify', object_type: 'permit', object_id: next.permit_id, object_version: next.version}, fee: a.fee,
    released: a.released, taken: a.taken};
}

function permitsCancel(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const at = ownPermit(data, vis, idx, args.id), stored = data.permits[at];
  const a = assessCancel(idx, vis, now, stored);
  refuse(a.problems);
  const next = {...copy(stored), status: 'cancelled', cancelled_at: now, cancelled_by: 'account', version: stored.version + 1,
    fees: {...stored.fees, refunded_cents: stored.fees.refunded_cents + a.fee.refunded_cents}};
  data.permits[at] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.permits.cancel', object_type: 'permit', object_id: next.permit_id, fee_effect: a.fee, replaced: stored});
  log(ctx, 'ridgelog.permits.cancel', {permit_id: next.permit_id});
  return {receipt: {action: 'cancel', object_type: 'permit', object_id: next.permit_id, object_version: next.version}, fee: a.fee,
    released: unitsOut(a.type, stored, stored.group_size)};
}

module.exports = {
  HOLD_MINUTES, CHANGE_WINDOW_DAYS, permitStatus, permitOut, bookingTerms, leaders, assessPlaces, supersede, removePermits, confirmCharge,
  versionCovers, windowMs, entryMs, typeOf, zoneOf, slotOf, terms, inventoryRows,
  READS: {'ridgelog.permits.search': permitsSearch, 'ridgelog.permits.preview': permitsPreview, 'ridgelog.permits.list': permitsList,
    'ridgelog.permits.get': permitsGet},
  WRITES: {'ridgelog.permits.hold': permitsHold, 'ridgelog.permits.release': permitsRelease, 'ridgelog.permits.confirm': permitsConfirm,
    'ridgelog.permits.modify': permitsModify, 'ridgelog.permits.cancel': permitsCancel},
};
