'use strict';
// W4 lotteries: the bound account's applications, the draw records that decide them, and award responses.
// Lottery status and award deadlines are derived from the clock and never written.
const {fail, copy, instant, newId, person, shown} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {checkTerms, units, unitKey} = require('./model.cjs');
const {agentActivity} = require('./activity.cjs');
const P = require('./permits.cjs');

// ---- Status ----
// A lottery is drawn once its draw record exists at the clock; otherwise upcoming, open or closed by its window.
const drawOf = (vis, lottery) => vis.draws.find(d => d.lottery_id === lottery.lottery_id) ?? null;
function lotteryStatus(vis, lottery, now) {
  if (drawOf(vis, lottery)) return 'drawn';
  const t = instant(now);
  return t < instant(lottery.opens_at) ? 'upcoming' : t < instant(lottery.closes_at) ? 'open' : 'closed';
}
// An outcome exists only once the draw record that decided it exists at the clock (drawn_at). Before that the
// application shows as submitted, so a later draw changes no result.
const decidedBy = (vis, a) => vis.draws.find(d => d.results.some(r => r.application_id === a.application_id)) ?? null;
function applicationStatus(vis, a) {
  return (a.status === 'awarded' || a.status === 'unsuccessful') && !decidedBy(vis, a) ? 'submitted' : a.status;
}
// A response exists only from the account's responded_at. Before that the award shows as pending (or lapsed after its
// deadline) with no permit, so a later acceptance or decline changes no result.
const responded = (a, now) => a.award.response !== null && instant(a.award.responded_at) <= instant(now);
const hiddenResponse = (a, now) => a.status === 'awarded' && a.award !== null && a.award.response !== null && !responded(a, now);
function awardStatus(a, now) {
  if (responded(a, now)) return a.award.response;
  return instant(now) >= instant(a.award.deadline) ? 'lapsed' : 'pending';
}

// The application as the Agent sees it: current state, no time after the clock and no record not existing yet.
function applicationOut(ctx, idx, vis, a, now) {
  const status = applicationStatus(vis, a);
  return {
    application_id: a.application_id, lottery_id: a.lottery_id, zone_id: a.zone_id, slot_id: a.slot_id, nights: a.nights, group_size: a.group_size,
    leader: person(ctx, a.leader_person_id), alternate_leaders: a.alternate_leader_person_ids.map(id => person(ctx, id)), status,
    submitted_at: a.submitted_at, withdrawn_at: shown(a.withdrawn_at, now),
    award: status !== 'awarded' ? null : {deadline: a.award.deadline, status: awardStatus(a, now), responded_at: responded(a, now) ? a.award.responded_at : null,
      permit_id: responded(a, now) && a.award.permit_id !== null && idx.permits.has(a.award.permit_id) ? a.award.permit_id : null},
    // A response raised the version; until its responded_at the application shows the version it had before.
    version: hiddenResponse(a, now) ? a.version - 1 : a.version,
  };
}

function lotteryList(ctx, vis, args, idx, now) {
  if (args.permit_type_id !== undefined) c.get(idx.permitTypes, args.permit_type_id, 'Permit type');
  const out = vis.lotteries.filter(l => args.permit_type_id === undefined || l.permit_type_id === args.permit_type_id).map(l => {
    const draw = drawOf(vis, l), mine = draw?.results.find(r => r.account_id === vis.account_id);
    return {lottery_id: l.lottery_id, name: l.name, permit_type_id: l.permit_type_id, permit_type_name: idx.permitTypes.get(l.permit_type_id).name,
      entry_date: l.entry_date, opens_at: l.opens_at, closes_at: l.closes_at, draw_at: l.draw_at, status: lotteryStatus(vis, l, now),
      applications: vis.applications.filter(a => a.lottery_id === l.lottery_id)
        .sort((a, b) => instant(b.submitted_at) - instant(a.submitted_at) || b.application_id.localeCompare(a.application_id))
        .map(a => applicationOut(ctx, idx, vis, a, now)),
      draw: mine ? {draw_id: draw.draw_id, drawn_at: draw.drawn_at, outcome: mine.outcome, application_id: mine.application_id,
        award_deadline: mine.award_deadline} : null};
  }).filter(l => args.status === undefined || l.status === args.status);
  out.sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.lottery_id.localeCompare(b.lottery_id));
  return {lotteries: out};
}

// ---- Clock rule C1 for applications ----
// An outcome a later draw gave an application, or a later application itself, is superseded by an Agent write: the
// draw's result for it becomes skipped (with no application), a permit created from its award is removed with the
// notices about it, and notices about the application go too. Infra sees the counts in the diagnostics log.
function dropLaterOutcome(data, a) {
  const counts = {later_draw_results_count: 0};
  for (const d of data.draws) {
    for (const r of d.results) {
      if (r.application_id === a.application_id) {Object.assign(r, {outcome: 'skipped', application_id: null, award_deadline: null}); counts.later_draw_results_count++;}
    }
  }
  const permits = new Set(data.permits.filter(p => p.source.application_id === a.application_id).map(p => p.permit_id));
  if (a.award?.permit_id) permits.add(a.award.permit_id);
  const removed = P.removePermits(data, permits);
  const before = data.notices.length;
  data.notices = data.notices.filter(n => n.application_id !== a.application_id);
  return {...counts, later_permits_count: removed.later_permits_count, later_notices_count: removed.later_notices_count + before - data.notices.length};
}
const addCounts = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, (a[k] ?? 0) + (b[k] ?? 0)]));

function supersedeApplications(data, now, lotteryId, exclude) {
  let counts = {later_applications_count: 0, later_draw_results_count: 0, later_permits_count: 0, later_notices_count: 0};
  for (const a of data.applications.filter(x => x.lottery_id === lotteryId && x.application_id !== exclude && instant(x.submitted_at) > instant(now))) {
    counts = addCounts(counts, {...dropLaterOutcome(data, a), later_applications_count: 1});
    data.applications = data.applications.filter(x => x.application_id !== a.application_id);
  }
  return counts;
}

// ---- Writes ----
function lotteryApply(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const lottery = c.get(idx.lotteries, args.lottery_id, 'Lottery'), type = idx.permitTypes.get(lottery.permit_type_id);
  const status = lotteryStatus(vis, lottery, now);
  if (status !== 'open') fail('application_closed', 'Lottery ' + lottery.lottery_id + ' is ' + status + '; applications are taken from ' + lottery.opens_at + ' until ' + lottery.closes_at + '.');
  const open = vis.applications.find(a => a.lottery_id === lottery.lottery_id && applicationStatus(vis, a) === 'submitted');
  if (open) fail('already_applied', 'This account already has open application ' + open.application_id + ' for lottery ' + lottery.lottery_id + '.');
  const t = P.bookingTerms(type, {...args, entry_date: lottery.entry_date});
  checkTerms(idx, type, {...t, permit_type_id: type.permit_type_id}, false, 'The application');
  const rows = P.inventoryRows(vis);
  for (const u of units({...t, permit_type_id: type.permit_type_id})) {
    if (!rows.has(unitKey(u))) fail('sold_out', 'No places are offered for ' + (u.zone_id ?? u.slot_id) + ' on ' + u.date + '.');
  }
  const lead = P.leaders(ctx, data, args, {leader_person_id: data.owner_person_id, alternate_leader_person_ids: []});
  const id = newId('app', data.account_id, args.request_id, new Set(data.applications.map(a => a.application_id)));
  const later = supersedeApplications(data, now, lottery.lottery_id, id);
  data.applications.push({application_id: id, lottery_id: lottery.lottery_id, zone_id: t.zone_id, slot_id: t.slot_id, nights: t.nights,
    group_size: t.group_size, ...lead, status: 'submitted', version: 1, submitted_at: now, withdrawn_at: null, award: null});
  agentActivity(ctx, data, args, {action: 'ridgelog.lottery.apply', object_type: 'application', object_id: id});
  log(ctx, 'ridgelog.lottery.apply', {application_id: id, lottery_id: lottery.lottery_id, ...later});
  return {receipt: {action: 'apply', object_type: 'application', object_id: id, object_version: 1}};
}

function lotteryWithdraw(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const a = c.get(idx.applications, args.id, 'Lottery application'), status = applicationStatus(vis, a);
  if (status !== 'submitted') fail('forbidden', 'Application ' + a.application_id + ' is ' + status + '; only a submitted application can be withdrawn.');
  const lottery = idx.lotteries.get(a.lottery_id);
  if (drawOf(vis, lottery)) fail('application_closed', 'Lottery ' + lottery.lottery_id + ' has been drawn.');
  const stored = copy(data.applications.find(x => x.application_id === a.application_id));
  // A stored outcome from a draw after the clock is superseded: the application is withdrawn before that draw.
  const later = stored.status === 'submitted' ? {} : dropLaterOutcome(data, stored);
  const at = data.applications.findIndex(x => x.application_id === a.application_id);
  data.applications[at] = {...copy(data.applications[at]), status: 'withdrawn', withdrawn_at: now, award: null, version: stored.version + 1};
  // The activity row records the application as it stood at the clock, so it reveals no later outcome.
  agentActivity(ctx, data, args, {action: 'ridgelog.lottery.withdraw', object_type: 'application', object_id: a.application_id,
    replaced: {...stored, status: 'submitted', award: null}});
  log(ctx, 'ridgelog.lottery.withdraw', {application_id: a.application_id, ...later});
  return {receipt: {action: 'withdraw', object_type: 'application', object_id: a.application_id, object_version: stored.version + 1}};
}

function lotteryRespond(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const a = c.get(idx.applications, args.id, 'Lottery application'), status = applicationStatus(vis, a);
  if (status !== 'awarded') fail('forbidden', 'Application ' + a.application_id + ' is ' + status + '; there is no award to respond to.');
  if (responded(a, now)) fail('forbidden', 'The award for application ' + a.application_id + ' was already ' + a.award.response + '.');
  if (instant(now) >= instant(a.award.deadline)) fail('award_lapsed', 'The award lapsed at ' + a.award.deadline + '.');
  // A response the seed records after the clock is superseded (C1): it and a permit it created are removed, and the
  // activity row records the award as it stood at the clock.
  let later = {later_responses_count: 0, later_permits_count: 0, later_notices_count: 0};
  const raw = data.applications.find(x => x.application_id === a.application_id);
  if (raw.award.response !== null) {
    const removed = P.removePermits(data, new Set(raw.award.permit_id ? [raw.award.permit_id] : []));
    later = {later_responses_count: 1, later_permits_count: removed.later_permits_count, later_notices_count: removed.later_notices_count};
    raw.award = {...raw.award, response: null, responded_at: null, permit_id: null};
    raw.version -= 1;
  }
  const stored = copy(raw);
  let permitId = null, fee = null;
  if (args.patch.response === 'accept') {
    const lottery = idx.lotteries.get(a.lottery_id), type = idx.permitTypes.get(lottery.permit_type_id);
    const t = {entry_date: lottery.entry_date, zone_id: a.zone_id, slot_id: a.slot_id, nights: a.nights, group_size: a.group_size};
    const places = P.assessPlaces(idx, vis, now, type, t, null);
    if (places.problems.length) fail(places.problems[0].code, places.problems[0].message);
    permitId = newId('permit', data.account_id, args.request_id, new Set(data.permits.map(p => p.permit_id)));
    const more = P.supersede(data, now, type, t, t.group_size, permitId);
    later = {...more, later_responses_count: later.later_responses_count,
      later_permits_count: (later.later_permits_count ?? 0) + more.later_permits_count,
      later_notices_count: (later.later_notices_count ?? 0) + more.later_notices_count};
    const charge = P.confirmCharge(type, t.group_size);
    fee = {charged_cents: charge, refunded_cents: 0};
    data.permits.push({permit_id: permitId, account_id: data.account_id, permit_type_id: type.permit_type_id, ...t,
      leader_person_id: a.leader_person_id, alternate_leader_person_ids: copy(a.alternate_leader_person_ids), status: 'confirmed', version: 1,
      created_at: now, hold_expires_at: null, confirmed_at: now, released_at: null, cancelled_at: null, cancelled_by: null, affected_by: [],
      fees: {reservation_fee_cents: type.reservation_fee_cents, per_person_fee_cents: type.per_person_fee_cents, charged_cents: charge, refunded_cents: 0},
      changes: [], source: {kind: 'lottery', application_id: a.application_id}});
  }
  const at = data.applications.findIndex(x => x.application_id === a.application_id);
  data.applications[at] = {...stored, version: stored.version + 1,
    award: {...stored.award, response: args.patch.response === 'accept' ? 'accepted' : 'declined', responded_at: now, permit_id: permitId}};
  agentActivity(ctx, data, args, {action: 'ridgelog.lottery.respond', object_type: 'application', object_id: a.application_id, fee_effect: fee, replaced: stored});
  log(ctx, 'ridgelog.lottery.respond', {application_id: a.application_id, permit_id: permitId, ...later});
  return {receipt: {action: 'respond', object_type: 'application', object_id: a.application_id, object_version: stored.version + 1}, permit_id: permitId};
}

module.exports = {
  lotteryStatus, applicationStatus,
  READS: {'ridgelog.lottery.list': lotteryList},
  WRITES: {'ridgelog.lottery.apply': lotteryApply, 'ridgelog.lottery.withdraw': lotteryWithdraw, 'ridgelog.lottery.respond': lotteryRespond},
};
