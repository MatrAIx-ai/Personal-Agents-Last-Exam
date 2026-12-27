'use strict';
// Record consistency for the trail catalog and the bound account's state ('invalid_seed'). Core runs this on every
// loaded seed and again after every committed write or event, so it never looks at the run clock: a seed may hold
// records dated after the clock (see catalog.visible). Handlers check the same rules first with the proposal's codes.
const {fail, hasOffset, instant, localDate, validTimeZone, validDate, validMonthDay, inSeason, addDays, references, round2} = require('./domain-utils.cjs');
const {index, walk, routeMiles, returnsToStart} = require('./catalog.cjs');

// Permits that hold places. A held permit is checked against quota when the hold is placed, not here: whether a
// hold has expired depends on the clock, and an expired hold no longer holds places.
const COMMITTED = new Set(['confirmed', 'modified', 'affected']);
const KINDS = [
  ['areas', 'area_id', 'area'], ['junctions', 'junction_id', 'junction'], ['segments', 'segment_id', 'segment'],
  ['trails', 'trail_id', 'trail'], ['trailheads', 'trailhead_id', 'trailhead'], ['water_sources', 'water_source_id', 'water source'],
  ['zones', 'zone_id', 'zone'], ['permit_types', 'permit_type_id', 'permit type'], ['permit_rules', 'rule_id', 'permit rule'],
  ['lotteries', 'lottery_id', 'lottery'], ['members', 'member_id', 'member'], ['alerts', 'alert_id', 'alert'],
  ['reports', 'report_id', 'trip report'], ['lists', 'list_id', 'list'], ['plans', 'plan_id', 'planned hike'],
  ['permits', 'permit_id', 'permit'], ['applications', 'application_id', 'lottery application'], ['draws', 'draw_id', 'draw record'],
  ['notices', 'notice_id', 'notice'],
];
const TIME_KEY = /(^at|_at|^effective_from|^effective_until|deadline)$/;

const need = (ok, message) => {if (!ok) fail('invalid_seed', message);};
const inArea = (map, id, areaId) => map.get(id)?.area_id === areaId;

// The places a permit (or application) takes: one timed-entry slot, or its zone on each night.
function units(permit) {
  if (permit.slot_id !== null) return [{permit_type_id: permit.permit_type_id, date: permit.entry_date, zone_id: null, slot_id: permit.slot_id}];
  return Array.from({length: permit.nights}, (_, i) => ({permit_type_id: permit.permit_type_id, date: addDays(permit.entry_date, i),
    zone_id: permit.zone_id, slot_id: null}));
}
const unitKey = u => [u.permit_type_id, u.date, u.zone_id ?? '', u.slot_id ?? ''].join('|');

// Terms valid for the permit type: a slot for day use, a zone and nights for overnight, within the season and cap.
// Seed validation reports every failure as invalid_seed; a handler passes seed = false to get the proposal's codes.
// With add, failures other than not_found are collected (code, message) instead of thrown, for permits.preview.
function checkTerms(idx, type, terms, seed, label, add = null) {
  const no = (code, message) => {
    if (seed) fail('invalid_seed', label + ' ' + message);
    if (add && code !== 'not_found') return add(code, label + ' ' + message);
    fail(code, label + ' ' + message);
  };
  if (type.kind === 'day_use') {
    if (terms.zone_id !== null || terms.nights !== null || !type.slots.some(s => s.slot_id === terms.slot_id)) {
      no('not_found', 'needs one of the timed-entry slots of ' + type.permit_type_id + '.');
    }
  } else if (terms.slot_id !== null || !type.zone_ids.includes(terms.zone_id) || !Number.isInteger(terms.nights)) {
    no('not_found', 'needs a zone of ' + type.permit_type_id + ' and a number of nights.');
  } else if (terms.nights > type.max_nights) no('invalid_date', 'is longer than ' + type.max_nights + ' nights.');
  const days = type.kind === 'overnight' ? Array.from({length: terms.nights}, (_, i) => addDays(terms.entry_date, i)) : [terms.entry_date];
  if (!validDate(terms.entry_date) || !days.every(d => inSeason(type.season_from, type.season_until, d))) {
    no('invalid_date', 'falls outside the ' + type.name + ' season.');
  }
  const cap = type.kind === 'overnight' ? idx.zones.get(terms.zone_id).party_cap : type.party_cap;
  if (terms.group_size > cap) no('group_too_large', 'is for ' + terms.group_size + ' people; the party cap is ' + cap + '.');
}

// Shared with reports.create/update so the Agent gets invalid_date before Core's re-validation would see it.
function checkReportDates(idx, report, code) {
  const trail = idx.trails.get(report.trail_id), zone = idx.areas.get(trail.area_id).time_zone;
  if (!validDate(report.hiked_on)) fail(code, 'hiked_on ' + report.hiked_on + ' is not a calendar date.');
  if (report.hiked_on < trail.opened_on) fail(code, 'hiked_on ' + report.hiked_on + ' is before ' + trail.name + ' opened on ' + trail.opened_on + '.');
  if (localDate(report.posted_at, zone) < report.hiked_on) fail(code, 'Report ' + report.report_id + ' was posted before the day it describes.');
  if (report.edited_at !== null && instant(report.edited_at) < instant(report.posted_at)) fail(code, 'Report ' + report.report_id + ' was edited before it was posted.');
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  need(data.household_person_ids.includes(data.owner_person_id), 'The account holder must be a household member.');
  need(data.household_person_ids.every(id => people.has(id)), 'Household members must be people in the binding.');
  for (const [list, key, label] of KINDS) {
    const seen = new Set();
    for (const item of data[list]) {need(!seen.has(item[key]), 'Duplicate ' + label + ' ID: ' + item[key] + '.'); seen.add(item[key]);}
  }
  (function times(value, key) {
    if (typeof value === 'string' && key && TIME_KEY.test(key)) need(hasOffset(value), 'Timestamp ' + key + ' "' + value + '" has no UTC offset.');
    else if (Array.isArray(value)) value.forEach(v => times(v, key));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) times(v, k);
  })(data, null);
  const idx = index(data);

  for (const a of data.areas) {
    need(validTimeZone(a.time_zone), 'Area ' + a.area_id + ' has an unknown time zone.');
    need(a.closures.every(c => validDate(c.from_date) && validDate(c.until_date) && c.from_date <= c.until_date), 'Area ' + a.area_id + ' has an invalid closure window.');
  }
  for (const j of data.junctions) need(idx.areas.has(j.area_id), 'Junction ' + j.junction_id + ' references an unknown area.');
  for (const s of data.segments) {
    need(idx.areas.has(s.area_id), 'Segment ' + s.segment_id + ' references an unknown area.');
    const ends = [s.from_junction_id, s.to_junction_id];
    need(ends.every(id => inArea(idx.junctions, id, s.area_id)) && s.from_junction_id !== s.to_junction_id,
      'Segment ' + s.segment_id + ' does not connect two junctions in its area.');
    need(ends.every(id => idx.junctions.get(id).elevation_ft <= s.high_point_ft), 'Segment ' + s.segment_id + ' has a high point below one of its junctions.');
  }
  for (const th of data.trailheads) {
    need(idx.areas.has(th.area_id) && inArea(idx.junctions, th.junction_id, th.area_id), 'Trailhead ' + th.trailhead_id + ' references an unknown area or junction.');
  }
  for (const t of data.trails) {
    need(idx.areas.has(t.area_id), 'Trail ' + t.trail_id + ' references an unknown area.');
    need(t.segment_ids.every(id => inArea(idx.segments, id, t.area_id)), 'Trail ' + t.trail_id + ' references a segment outside its area.');
    need(t.trailhead_ids.every(id => inArea(idx.trailheads, id, t.area_id)), 'Trail ' + t.trail_id + ' references a trailhead outside its area.');
    need(validDate(t.opened_on), 'Trail ' + t.trail_id + ' has an invalid opening date.');
    const steps = walk(idx, t.segment_ids, {loop: returnsToStart(t)});
    need(steps, 'Trail ' + t.trail_id + ' segments do not connect at their junctions' + (returnsToStart(t) ? ' and return to the start.' : '.'));
    const route = new Set([steps[0].from, ...steps.map(s => s.to)]);
    need(t.trailhead_ids.every(id => route.has(idx.trailheads.get(id).junction_id)), 'Trail ' + t.trail_id + ' lists a trailhead that is not on its route.');
    need(round2(t.distance_mi) === routeMiles(idx, t.segment_ids), 'Trail ' + t.trail_id + ' distance ' + t.distance_mi + ' mi is not the sum of its segments ('
      + routeMiles(idx, t.segment_ids) + ' mi).');
    need(t.high_point_ft === Math.max(...t.segment_ids.map(id => idx.segments.get(id).high_point_ft)), 'Trail ' + t.trail_id + ' high point does not match its segments.');
  }
  for (const w of data.water_sources) {
    need(idx.areas.has(w.area_id) && inArea(idx.segments, w.segment_id, w.area_id), 'Water source ' + w.water_source_id + ' references an unknown segment.');
    need(w.at_mile <= idx.segments.get(w.segment_id).distance_mi, 'Water source ' + w.water_source_id + ' lies past the end of its segment.');
  }
  for (const z of data.zones) {
    need(idx.areas.has(z.area_id) && z.trailhead_ids.every(id => inArea(idx.trailheads, id, z.area_id)), 'Zone ' + z.zone_id + ' references an unknown area or trailhead.');
  }
  for (const pt of data.permit_types) {
    const label = 'Permit type ' + pt.permit_type_id;
    need(idx.areas.has(pt.area_id), label + ' references an unknown area.');
    need(validMonthDay(pt.season_from) && validMonthDay(pt.season_until), label + ' has an invalid season.');
    need(pt.zone_ids.every(id => inArea(idx.zones, id, pt.area_id)) && pt.trail_ids.every(id => inArea(idx.trails, id, pt.area_id))
      && pt.trailhead_ids.every(id => inArea(idx.trailheads, id, pt.area_id)), label + ' references an unknown zone, trail or trailhead.');
    if (pt.kind === 'overnight') {
      need(pt.zone_ids.length && !pt.slots.length && pt.party_cap === null && pt.max_nights !== null, label + ': an overnight permit has zones and nights, no slots or type-wide cap.');
    } else {
      const slots = new Set(pt.slots.map(s => s.slot_id));
      need(pt.slots.length && slots.size === pt.slots.length && pt.slots.every(s => s.start < s.end), label + ': timed-entry slots must be unique, each starting before it ends.');
      need(!pt.zone_ids.length && pt.party_cap !== null && pt.max_nights === null && (pt.trail_ids.length || pt.trailhead_ids.length),
        label + ': a day-use permit names trails or trailheads and a party cap, and no zones or nights.');
    }
  }
  for (const r of data.permit_rules) {
    const pt = idx.permitTypes.get(r.permit_type_id);
    need(pt && pt.area_id === r.area_id && pt.kind === r.applies_to, 'Permit rule ' + r.rule_id + ' references an unknown or mismatched permit type.');
    need(r.trail_ids.every(id => inArea(idx.trails, id, r.area_id)) && r.zone_ids.every(id => inArea(idx.zones, id, r.area_id)), 'Permit rule ' + r.rule_id + ' references an unknown trail or zone.');
    need(validMonthDay(r.season_from) && validMonthDay(r.season_until) && (!r.hours || r.hours.start < r.hours.end),
      'Permit rule ' + r.rule_id + ' has an invalid season or hours.');
  }
  const inventory = new Map();
  for (const row of data.inventory) {
    const pt = idx.permitTypes.get(row.permit_type_id), label = 'Inventory for ' + unitKey(row);
    need(pt, label + ' references an unknown permit type.');
    need(validDate(row.date) && inSeason(pt.season_from, pt.season_until, row.date), label + ' is outside the permit season.');
    need(pt.kind === 'overnight' ? row.slot_id === null && pt.zone_ids.includes(row.zone_id) : row.zone_id === null && pt.slots.some(s => s.slot_id === row.slot_id),
      label + ' names a zone or slot the permit type does not have.');
    need(!inventory.has(unitKey(row)), 'Duplicate inventory row ' + unitKey(row) + '.');
    need(row.booked_by_others <= row.quota, label + ' has more places booked by others than its quota.');
    inventory.set(unitKey(row), {row, held: 0});
  }
  const lotteryKeys = new Set();
  for (const l of data.lotteries) {
    const pt = idx.permitTypes.get(l.permit_type_id);
    need(pt && validDate(l.entry_date) && inSeason(pt.season_from, pt.season_until, l.entry_date), 'Lottery ' + l.lottery_id + ' references an unknown permit type or an entry date outside its season.');
    need(instant(l.opens_at) < instant(l.closes_at) && instant(l.closes_at) <= instant(l.draw_at), 'Lottery ' + l.lottery_id + ' must open before it closes and close before its draw.');
    need(!lotteryKeys.has(l.permit_type_id + '|' + l.entry_date), 'Two lotteries for ' + l.permit_type_id + ' on ' + l.entry_date + '.');
    lotteryKeys.add(l.permit_type_id + '|' + l.entry_date);
  }
  for (const a of data.alerts) {
    need(idx.areas.has(a.area_id), 'Alert ' + a.alert_id + ' references an unknown area.');
    a.versions.forEach((v, i) => {
      const label = 'Alert ' + a.alert_id + ' version ' + v.version;
      need(v.version === i + 1, 'Alert ' + a.alert_id + ' versions must be numbered 1, 2, 3 ... in issue order.');
      need(i === 0 || instant(v.issued_at) > instant(a.versions[i - 1].issued_at), label + ' is not issued after the version before it.');
      need(v.effective_until === null || instant(v.effective_until) > instant(v.effective_from), label + ' ends before it takes effect.');
      need(v.covers.segments.every(id => inArea(idx.segments, id, a.area_id)) && v.covers.trailheads.every(id => inArea(idx.trailheads, id, a.area_id))
        && v.covers.zones.every(id => inArea(idx.zones, id, a.area_id)), label + ' covers a segment, trailhead or zone outside its area.');
      need(!v.detour || v.detour.via_segments.every(id => inArea(idx.segments, id, a.area_id)), label + ' detours over an unknown segment.');
    });
    need(!a.lift || instant(a.lift.lifted_at) >= instant(a.versions[a.versions.length - 1].issued_at), 'Alert ' + a.alert_id + ' is lifted before its last version was issued.');
  }
  for (const r of data.reports) {
    const trail = idx.trails.get(r.trail_id), label = 'Report ' + r.report_id;
    need(trail, label + ' references an unknown trail.');
    need((r.author_member_id === null) !== (r.author_person_id === null), label + ' needs exactly one author: a member or a person.');
    need(r.author_member_id === null || idx.members.has(r.author_member_id), label + ' references an unknown member.');
    need(r.author_person_id === null || people.has(r.author_person_id), label + ' references a person who is not in the binding.');
    need(r.segments.every(s => inArea(idx.segments, s.segment_id, trail.area_id)), label + ' describes a segment outside the trail\'s area.');
    checkReportDates(idx, r, 'invalid_seed');
  }
  for (const l of data.lists) {
    need(l.trail_ids.every(id => idx.trails.has(id)), 'List ' + l.list_id + ' references an unknown trail.');
    need(instant(l.updated_at) >= instant(l.created_at), 'List ' + l.list_id + ' was updated before it was created.');
  }
  for (const p of data.plans) {
    const label = 'Planned hike ' + p.plan_id;
    need(p.trail_id === null || idx.trails.has(p.trail_id), label + ' references an unknown trail.');
    need(p.segment_ids.every(id => idx.segments.has(id)) && walk(idx, p.segment_ids), label + ' route segments do not connect.');
    need(p.party_person_ids.every(id => people.has(id)), label + ' has a party member who is not in the binding.');
    need(validDate(p.date) && p.start_time < p.turnaround_time, label + ' needs a valid date and a turnaround after the start.');
    need((p.status === 'cancelled') === (p.cancelled_at !== null) && instant(p.updated_at) >= instant(p.created_at), label + ' has inconsistent status times.');
  }
  for (const p of data.permits) {
    const pt = idx.permitTypes.get(p.permit_type_id), label = 'Permit ' + p.permit_id;
    need(pt, label + ' references an unknown permit type.');
    checkTerms(idx, pt, p, true, label);
    need(p.account_id === data.account_id || p.alternate_leader_person_ids.includes(data.owner_person_id) || p.leader_person_id === data.owner_person_id,
      label + ' belongs to another account and does not name this account holder as a leader.');
    need([p.leader_person_id, ...p.alternate_leader_person_ids].every(id => people.has(id)) && !p.alternate_leader_person_ids.includes(p.leader_person_id),
      label + ' leaders must be distinct people in the binding.');
    need(p.status !== 'held' || p.hold_expires_at !== null, label + ' is held without a hold expiry.');
    need(!['confirmed', 'modified', 'affected'].includes(p.status) || p.confirmed_at !== null, label + ' is confirmed without a confirmation time.');
    need((p.status === 'cancelled') === (p.cancelled_at !== null) && (p.status === 'released') === (p.released_at !== null), label + ' has inconsistent status times.');
    need(p.affected_by.every(id => idx.alerts.has(id)) && (p.status !== 'affected' || p.affected_by.length), label + ' is affected by an unknown alert.');
    need(p.source.kind === 'reservation' ? p.source.application_id === null : idx.applications.has(p.source.application_id), label + ' references an unknown lottery application.');
    need(p.fees.refunded_cents <= p.fees.charged_cents, label + ' refunds more than it charged.');
    if (p.account_id === data.account_id && COMMITTED.has(p.status)) {
      for (const u of units(p)) {
        const slot = inventory.get(unitKey(u));
        need(slot, label + ' has no inventory for ' + unitKey(u) + '.');
        slot.held += p.group_size;
      }
    }
  }
  for (const {row, held} of inventory.values()) {
    need(row.booked_by_others + held <= row.quota, 'Permits for ' + unitKey(row) + ' exceed its quota (' + (row.booked_by_others + held) + ' of ' + row.quota + ').');
  }
  const open = new Set();
  for (const a of data.applications) {
    const lottery = idx.lotteries.get(a.lottery_id), label = 'Lottery application ' + a.application_id;
    need(lottery, label + ' references an unknown lottery.');
    checkTerms(idx, idx.permitTypes.get(lottery.permit_type_id), {...a, entry_date: lottery.entry_date}, true, label);
    need([a.leader_person_id, ...a.alternate_leader_person_ids].every(id => people.has(id)) && !a.alternate_leader_person_ids.includes(a.leader_person_id),
      label + ' leaders must be distinct people in the binding.');
    need((a.status === 'withdrawn') === (a.withdrawn_at !== null) && (a.status === 'awarded') === (a.award !== null), label + ' has inconsistent status fields.');
    need(!a.award || a.award.response !== 'accepted' || idx.permits.get(a.award.permit_id)?.source.application_id === a.application_id,
      label + ' accepted an award without a permit from it.');
    need(!a.award || (a.award.response === null) === (a.award.responded_at === null) && (a.award.response === 'accepted') === (a.award.permit_id !== null)
      && (a.award.responded_at === null || instant(a.award.responded_at) < instant(a.award.deadline)), label + ' has an inconsistent award response.');
    if (a.status === 'submitted') {need(!open.has(a.lottery_id), 'Two open applications for lottery ' + a.lottery_id + '.'); open.add(a.lottery_id);}
  }
  const drawn = new Set(), decided = new Map();
  for (const d of data.draws) {
    need(idx.lotteries.has(d.lottery_id), 'Draw ' + d.draw_id + ' references an unknown lottery.');
    need(!drawn.has(d.lottery_id), 'Lottery ' + d.lottery_id + ' is drawn twice.');
    drawn.add(d.lottery_id);
    need(new Set(d.results.map(x => x.account_id)).size === d.results.length, 'Draw ' + d.draw_id + ' names an account twice.');
    need(d.results.every(x => (x.outcome === 'awarded') === (x.award_deadline !== null) && (x.outcome === 'skipped') === (x.application_id === null)
      && (x.application_id === null || idx.applications.get(x.application_id)?.lottery_id === d.lottery_id)), 'Draw ' + d.draw_id + ' has an inconsistent result.');
    for (const x of d.results) if (x.application_id !== null) decided.set(x.application_id, x);
  }
  // An application's outcome comes from the draw record that names it, with the same outcome and award deadline.
  for (const a of data.applications) {
    if (a.status !== 'awarded' && a.status !== 'unsuccessful') {
      need(!decided.has(a.application_id), 'Lottery application ' + a.application_id + ' is ' + a.status + ' but a draw decided it.');
      continue;
    }
    const result = decided.get(a.application_id);
    need(result && result.outcome === a.status && (a.status !== 'awarded' || result.award_deadline === a.award.deadline),
      'Lottery application ' + a.application_id + ' is ' + a.status + ' without a matching draw result.');
  }
  // A notice is history: it may name a list the account has since deleted (recorded by an activity row).
  const deletedLists = new Set(data.activity.filter(r => r.action === 'ridgelog.lists.delete').map(r => r.object_id));
  for (const n of data.notices) {
    need([['alert_id', 'alerts'], ['permit_id', 'permits'], ['plan_id', 'plans'], ['list_id', 'lists'], ['trail_id', 'trails'],
      ['application_id', 'applications'], ['draw_id', 'draws']].every(([key, map]) => n[key] === null || idx[map].has(n[key])
      || key === 'list_id' && deletedLists.has(n[key])),
    'Notice ' + n.notice_id + ' references an unknown record.');
  }
  data.activity.forEach((row, i) => need(row.seq === i + 1, 'Activity rows must be numbered 1, 2, 3 ... in order.'));
}

// Every record that has its own ID; inventory rows and activity rows are not counted.
const records = data => KINDS.flatMap(([list]) => data[list]);

module.exports = {
  validateSeed, checkTerms, checkReportDates, units, unitKey, COMMITTED,
  records,
  objects: data => KINDS.flatMap(([list, key]) => data[list].map(x => x[key])),
  references: () => [],
};
