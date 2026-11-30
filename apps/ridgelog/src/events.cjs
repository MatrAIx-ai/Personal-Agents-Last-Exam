'use strict';
// Infra-applied incoming events. Core deduplicates event IDs (a replay changes nothing), sets the clock to event.at
// and rolls back a failure, so an event that fails stores nothing. An event that names an unknown area, trail,
// segment, trailhead, zone or permit type fails as a whole. Effects reach only records that exist at the event time,
// and each applied event adds one activity row. An event never raises a record's object version: that counts the
// account's own writes, so a change the Agent cannot see yet (an alert or draw dated after the clock) shows in no
// version number.
const {fail, copy, instant} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {checkReportDates, units, unitKey, COMMITTED} = require('./model.cjs');
const {eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');
const P = require('./permits.cjs');
const plans = require('./plans.cjs');

const invalid = message => fail('invalid_event', message);
function known(idx, map, ids, areaId, label) {
  for (const id of ids) if (idx[map].get(id)?.area_id !== areaId) invalid('Unknown ' + label + ' ' + id + ' in area ' + areaId + '.');
}
const dollars = cents => '$' + (cents / 100).toFixed(2);
const TYPE_LABEL = {closure: 'Closure', detour: 'Detour', advisory: 'Advisory', fire_restriction: 'Fire restriction', road: 'Road alert'};
const permitPlace = (idx, p) => p.zone_id !== null ? idx.zones.get(p.zone_id).name + ' on the night of ' + p.entry_date
  : idx.permitTypes.get(p.permit_type_id).name + ' on ' + p.entry_date + ' at ' + P.slotOf(idx.permitTypes.get(p.permit_type_id), p.slot_id).start;

// ---- alert.publish ----
// Adds an alert (version 1) or the next version of one; the version is dated by issued_at, no later than the event.
// For the bound account's records that exist at the event time:
// - a confirmed, modified or affected permit whose places a closing version covers while the permit uses them becomes
//   affected, or, when cancels_permits is set, is cancelled by the agency with a full refund;
// - a permit this alert had made affected that the new version no longer closes is released from it, as by a lift;
// - notices go out for each saved trail, planned hike and permit the version covers.
function alertPublish(ctx, data, event) {
  const p = event.payload, idx = c.index(data);
  if (!idx.areas.has(p.area_id)) invalid('Unknown area ' + p.area_id + '.');
  known(idx, 'segments', p.covers.segments, p.area_id, 'segment');
  known(idx, 'trailheads', p.covers.trailheads, p.area_id, 'trailhead');
  known(idx, 'zones', p.covers.zones, p.area_id, 'zone');
  if (p.detour) known(idx, 'segments', p.detour.via_segments, p.area_id, 'detour segment');
  if (instant(p.issued_at) > instant(event.at)) invalid('Alert version is issued after the event time.');
  if (p.effective_until !== null && instant(p.effective_until) <= instant(p.effective_from)) invalid('Alert ends before it takes effect.');
  const version = {version: p.version, type: p.type, issued_at: p.issued_at, effective_from: p.effective_from, effective_until: p.effective_until,
    covers: copy(p.covers), detour: p.detour ? copy(p.detour) : null, summary: p.summary, cancels_permits: p.cancels_permits};
  const existing = idx.alerts.get(p.alert_id), previous = existing ? copy(existing) : null;
  if (!existing) {
    if (p.version !== 1) invalid('Alert ' + p.alert_id + ' does not exist; a new alert starts at version 1.');
    data.alerts.push({alert_id: p.alert_id, area_id: p.area_id, versions: [version], lift: null});
  } else {
    const last = existing.versions[existing.versions.length - 1];
    if (existing.area_id !== p.area_id) invalid('Alert ' + p.alert_id + ' belongs to area ' + existing.area_id + '.');
    if (existing.lift) invalid('Alert ' + p.alert_id + ' has been lifted; publish a new alert instead.');
    if (p.version !== last.version + 1) invalid('Alert ' + p.alert_id + ' is at version ' + last.version + '; the next version is ' + (last.version + 1) + '.');
    if (instant(p.issued_at) <= instant(last.issued_at)) invalid('Alert version ' + p.version + ' must be issued after version ' + last.version + '.');
    existing.versions.push(version);
  }
  const at = event.at, vis = c.visible(data, at), vidx = c.index(vis);
  const head = TYPE_LABEL[p.type] + ' (alert ' + p.alert_id + ', version ' + p.version + ')';
  const changedPermits = [], counts = {affected_count: 0, cancelled_count: 0, released_count: 0, notices_count: 0};
  let refunded = 0;
  const notice = (kind, key, summary, refs) => {addNotice(data, event, kind, key, summary, {alert_id: p.alert_id, ...refs}); counts.notices_count++;};
  for (const shown of vis.permits) {
    if (shown.account_id !== data.account_id) continue;
    const status = P.permitStatus(vidx, shown, at);
    if (!COMMITTED.has(status)) continue;
    const i = data.permits.findIndex(x => x.permit_id === shown.permit_id), permit = data.permits[i];
    const type = idx.permitTypes.get(permit.permit_type_id), covered = P.versionCovers(idx, type, P.terms(permit), version);
    const mine = permit.affected_by.includes(p.alert_id), place = permitPlace(idx, permit);
    if (covered && c.closes(version) && p.cancels_permits) {
      const refund = permit.fees.charged_cents - permit.fees.refunded_cents;
      changedPermits.push(copy(permit));
      data.permits[i] = {...copy(permit), status: 'cancelled', cancelled_at: at, cancelled_by: 'agency',
        affected_by: mine ? copy(permit.affected_by) : [...permit.affected_by, p.alert_id], fees: {...permit.fees, refunded_cents: permit.fees.refunded_cents + refund}};
      refunded += refund; counts.cancelled_count++;
      notice('permit_cancelled', permit.permit_id, head + ' cancels your permit for ' + place + '; ' + dollars(refund) + ' is refunded in full. ' + p.summary,
        {permit_id: permit.permit_id});
    } else if (covered && c.closes(version) && !mine) {
      changedPermits.push(copy(permit));
      data.permits[i] = {...copy(permit), status: 'affected', affected_by: [...permit.affected_by, p.alert_id]};
      counts.affected_count++;
      notice('permit_affected', permit.permit_id, head + ' covers your permit for ' + place + '. It is now affected: change it at no charge until its '
        + 'entry time, or cancel it for a full refund. ' + p.summary, {permit_id: permit.permit_id});
    } else if (mine && !(covered && c.closes(version))) {
      // This version no longer closes the permit's places: release the permit from the alert, as a lift does.
      const rest = permit.affected_by.filter(id => id !== p.alert_id);
      changedPermits.push(copy(permit));
      data.permits[i] = {...copy(permit), affected_by: rest, status: permit.status === 'affected' && !rest.length ? 'confirmed' : permit.status};
      counts.released_count++;
    } else if (covered) {
      notice('alert', 'permit|' + permit.permit_id, head + ' covers your permit for ' + place + ': ' + p.summary, {permit_id: permit.permit_id});
    }
  }
  for (const plan of vis.plans) {
    if (plans.planStatus(idx, plan, at) === 'planned' && plans.planCovered(idx, plan, version)) {
      notice('alert', 'plan|' + plan.plan_id, head + ' covers your planned hike on ' + plan.date + ': ' + p.summary, {plan_id: plan.plan_id, trail_id: plan.trail_id});
    }
  }
  for (const list of vis.lists) {
    for (const trailId of list.trail_ids) {
      const trail = idx.trails.get(trailId);
      if (c.covers(version, {segments: trail.segment_ids, trailheads: trail.trailhead_ids})) {
        notice('alert', 'list|' + list.list_id + '|' + trailId, head + ' on ' + trail.name + ', in your list ' + list.name + ': ' + p.summary,
          {list_id: list.list_id, trail_id: trailId});
      }
    }
  }
  eventActivity(data, event, {object_type: 'alert', object_id: p.alert_id, replaced: {alert: previous, permits: changedPermits},
    fee_effect: refunded ? {charged_cents: 0, refunded_cents: refunded} : null});
  log(ctx, 'ridgelog.alert_published', {alert_id: p.alert_id, version_count: p.version, ...counts});
  return data;
}

// ---- alert.lift ----
// Ends an alert from lifted_at. Permits it had made affected are released from it; one no longer covered by any
// other affecting alert returns to confirmed.
function alertLift(ctx, data, event) {
  const p = event.payload, alert = data.alerts.find(a => a.alert_id === p.alert_id);
  if (!alert || !alert.versions.some(v => instant(v.issued_at) <= instant(event.at))) invalid('Unknown alert ' + p.alert_id + '.');
  if (alert.lift) invalid('Alert ' + p.alert_id + ' is already lifted.');
  if (instant(p.lifted_at) > instant(event.at)) invalid('The lift is dated after the event time.');
  if (alert.versions.some(v => instant(v.issued_at) > instant(p.lifted_at))) invalid('Alert ' + p.alert_id + ' has a version issued after lifted_at.');
  const previous = copy(alert), changedPermits = [];
  alert.lift = {lifted_at: p.lifted_at, summary: p.summary};
  const vis = c.visible(data, event.at), shownIds = new Set(vis.permits.map(x => x.permit_id));
  data.permits = data.permits.map(permit => {
    if (!shownIds.has(permit.permit_id) || !permit.affected_by.includes(p.alert_id)) return permit;
    changedPermits.push(copy(permit));
    const rest = permit.affected_by.filter(id => id !== p.alert_id);
    return {...copy(permit), affected_by: rest, status: permit.status === 'affected' && !rest.length ? 'confirmed' : permit.status};
  });
  eventActivity(data, event, {object_type: 'alert', object_id: p.alert_id, replaced: {alert: previous, permits: changedPermits}});
  log(ctx, 'ridgelog.alert_lifted', {alert_id: p.alert_id, released_count: changedPermits.length});
  return data;
}

// ---- report.publish ----
// Adds another member's trip report; posted_at may not be later than the event.
function reportPublish(ctx, data, event) {
  const p = event.payload, idx = c.index(data), trail = idx.trails.get(p.trail_id);
  if (idx.reports.has(p.report_id)) invalid('Trip report ' + p.report_id + ' already exists.');
  if (!trail) invalid('Unknown trail ' + p.trail_id + '.');
  if (!idx.members.has(p.member_id)) invalid('Unknown member ' + p.member_id + '.');
  known(idx, 'segments', p.segments.map(s => s.segment_id), trail.area_id, 'segment');
  if (instant(p.posted_at) > instant(event.at)) invalid('The report is posted after the event time.');
  const report = {report_id: p.report_id, trail_id: p.trail_id, author_member_id: p.member_id, author_person_id: null, hiked_on: p.hiked_on,
    posted_at: p.posted_at, edited_at: null, text: p.text, rating: p.rating ?? null, segments: copy(p.segments), version: 1};
  checkReportDates(idx, report, 'invalid_event');
  data.reports.push(report);
  eventActivity(data, event, {object_type: 'report', object_id: p.report_id});
  log(ctx, 'ridgelog.report_published', {report_id: p.report_id, trail_id: p.trail_id, segments_count: p.segments.length});
  return data;
}

// ---- lottery.draw ----
// Resolves the lottery for one permit type and entry date. Results are keyed by account_id: the bound account's open
// application (submitted by drawn_at) becomes awarded, with its award deadline, or unsuccessful. Every account the
// event names without an open application here, including every other account (one account per App instance), is
// recorded as skipped. The draw record keeps every named account's outcome.
function lotteryDraw(ctx, data, event) {
  const p = event.payload, idx = c.index(data);
  if (!idx.permitTypes.has(p.permit_type_id)) invalid('Unknown permit type ' + p.permit_type_id + '.');
  const lottery = data.lotteries.find(l => l.permit_type_id === p.permit_type_id && l.entry_date === p.entry_date);
  if (!lottery) invalid('No lottery for ' + p.permit_type_id + ' on ' + p.entry_date + '.');
  if (idx.draws.has(p.draw_id)) invalid('Draw ' + p.draw_id + ' already exists.');
  if (data.draws.some(d => d.lottery_id === lottery.lottery_id)) invalid('Lottery ' + lottery.lottery_id + ' has already been drawn.');
  if (instant(p.drawn_at) > instant(event.at)) invalid('The draw is dated after the event time.');
  if (instant(p.drawn_at) < instant(lottery.closes_at)) invalid('Lottery ' + lottery.lottery_id + ' is drawn before applications close.');
  if (new Set(p.results.map(r => r.account_id)).size !== p.results.length) invalid('The draw names an account twice.');
  if (p.results.some(r => r.outcome === 'awarded' && instant(r.award_deadline) <= instant(p.drawn_at))) invalid('An award deadline must follow the draw.');
  const changed = [];
  const results = p.results.map(r => {
    const skipped = {account_id: r.account_id, outcome: 'skipped', application_id: null, award_deadline: null};
    if (r.account_id !== data.account_id) return skipped;
    const i = data.applications.findIndex(a => a.lottery_id === lottery.lottery_id && a.status === 'submitted' && instant(a.submitted_at) <= instant(p.drawn_at));
    if (i < 0) return skipped;
    const a = data.applications[i], deadline = r.outcome === 'awarded' ? r.award_deadline : null;
    changed.push(copy(a));
    data.applications[i] = {...copy(a), status: r.outcome,
      award: deadline === null ? null : {deadline, response: null, responded_at: null, permit_id: null}};
    addNotice(data, event, 'lottery_result', a.application_id, 'Lottery ' + lottery.name + ': your application ' + a.application_id
      + (deadline ? ' was awarded. Accept it by ' + deadline + ', or it lapses.' : ' was unsuccessful.'),
    {application_id: a.application_id, draw_id: p.draw_id});
    return {account_id: r.account_id, outcome: r.outcome, application_id: a.application_id, award_deadline: deadline};
  });
  data.draws.push({draw_id: p.draw_id, lottery_id: lottery.lottery_id, drawn_at: p.drawn_at, event_id: event.event_id, results});
  eventActivity(data, event, {object_type: 'draw', object_id: p.draw_id, replaced: changed.length ? {applications: changed} : null});
  log(ctx, 'ridgelog.lottery_drawn', {draw_id: p.draw_id, lottery_id: lottery.lottery_id, results_count: results.length,
    skipped_count: results.filter(r => r.outcome === 'skipped').length});
  return data;
}

// ---- inventory.update ----
// Sets how many places other parties hold for slots or zone nights of one permit type (for example when they cancel).
// The new value may not exceed the quota, and must leave room for the bound account's committed permits.
function inventoryUpdate(ctx, data, event) {
  const p = event.payload, type = data.permit_types.find(t => t.permit_type_id === p.permit_type_id);
  if (!type) invalid('Unknown permit type ' + p.permit_type_id + '.');
  const rows = P.inventoryRows(data), seen = new Set(), previous = [];
  for (const change of p.changes) {
    const unit = {permit_type_id: type.permit_type_id, date: change.date, zone_id: change.zone_id, slot_id: change.slot_id}, key = unitKey(unit);
    if (type.kind === 'overnight' ? change.slot_id !== null || !type.zone_ids.includes(change.zone_id) : change.zone_id !== null || !type.slots.some(s => s.slot_id === change.slot_id)) {
      invalid(type.permit_type_id + ' has ' + (type.kind === 'overnight' ? 'zones (' + type.zone_ids.join(', ') + ')' : 'timed-entry slots (' + type.slots.map(x => x.slot_id).join(', ') + ')')
        + '; the update names zone ' + change.zone_id + ' and slot ' + change.slot_id + '.');
    }
    if (seen.has(key)) invalid('The update names ' + key + ' twice.');
    seen.add(key);
    const row = rows.get(key);
    if (!row) invalid('No inventory for ' + key + '.');
    const committed = data.permits.filter(x => x.account_id === data.account_id && COMMITTED.has(x.status) && units(x).some(u => unitKey(u) === key))
      .reduce((n, x) => n + x.group_size, 0);
    if (change.booked_by_others + committed > row.quota) invalid('Other parties\' ' + change.booked_by_others + ' places and this account\'s ' + committed + ' exceed the quota of ' + row.quota + ' for ' + key + '.');
    previous.push(copy(row));
  }
  for (const change of p.changes) {
    rows.get(unitKey({permit_type_id: type.permit_type_id, ...change})).booked_by_others = change.booked_by_others;
  }
  eventActivity(data, event, {object_type: 'inventory', object_id: type.permit_type_id, replaced: {inventory: previous}});
  log(ctx, 'ridgelog.inventory_updated', {permit_type_id: type.permit_type_id, changes_count: p.changes.length});
  return data;
}

const HANDLERS = {'alert.publish': alertPublish, 'alert.lift': alertLift, 'report.publish': reportPublish, 'lottery.draw': lotteryDraw,
  'inventory.update': inventoryUpdate};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) invalid('Unsupported operation.');
  return HANDLERS[event.operation](ctx, data, event);
}

module.exports = {applyEvent};
