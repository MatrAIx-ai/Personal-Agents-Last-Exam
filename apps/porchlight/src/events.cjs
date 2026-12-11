'use strict';
// Infra events: what the agency's dispatcher, the caregivers and the payer do. The Task decides their timing;
// Core applies them at event.at through env.apply_event, and a rejected event changes nothing, the clock included.
const {fail, ms, allIds, nextId, find, touch, log} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const checks = require('./checks.cjs');

const visitEntry = visit => ({start: visit.start, end: visit.end, caregiver_id: visit.caregiver_id});
function unusedId(data, id) {
  if (allIds(data).includes(id)) fail('already_exists', 'The ID ' + id + ' is already used in this account.');
}
// A pending offer for the visit becomes withdrawn and a pending change request superseded.
function closePending(ctx, data, visit, why) {
  const now = ctx.virtual_now, offer = views.pendingOffer(data, visit.id, now), change = views.pendingChange(data, visit.id, now);
  if (offer) { offer.status = 'withdrawn'; touch(ctx, offer, 'withdrawn', {note: why}); }
  if (change) { change.status = 'superseded'; touch(ctx, change, 'superseded', {note: why}); }
  return {offer, change};
}
function startsAfterEvent(ctx, value, what) {
  if (!(ms(value) > ms(ctx.virtual_now))) fail('invalid_value', what + ' must be after the event time ' + ctx.virtual_now + '.');
}

const handlers = {
  'porchlight.agency.substitute_offered'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency;
    const visit = find(data, 'visits', payload.visit_id, 'Visit');
    find(data, 'caregivers', payload.caregiver_id, 'Caregiver');
    unusedId(data, payload.offer_id);
    const pending = views.pendingOffer(data, visit.id, now);
    if (pending) fail('offer_pending', 'Offer ' + pending.id + ' for visit ' + visit.id + ' is still pending.');
    const status = rules.statusOf(data, 'visit', visit, now);
    if (!['scheduled', 'unfilled'].includes(status) || rules.started(visit, now)) {
      fail('invalid_transition', 'A substitute can be offered only for a visit that reads scheduled or unfilled and has not started; ' + visit.id + ' reads ' + status + '.');
    }
    if (!time.onWholeMinute(payload.respond_by) || ms(payload.respond_by) <= ms(now) || ms(payload.respond_by) > ms(visit.start)) {
      fail('invalid_value', 'respond_by must be after the event time and not after the visit\'s start ' + visit.start + '.');
    }
    const hadCaregiver = visit.caregiver_id !== null;
    closePending(ctx, data, visit, 'Substitute offered by the agency.');
    visit.status = 'awaiting_substitute';
    visit.caregiver_id = null;
    touch(ctx, visit, 'substitute_needed', visitEntry(visit));
    const offer = {id: payload.offer_id, visit_id: visit.id, caregiver_id: payload.caregiver_id, respond_by: time.format(policy.time_zone, ms(payload.respond_by)),
      week: time.weekOf(policy.time_zone, visit.start), agreed_minutes: 0, status: 'pending', answered_at: null, created_at: now, updated_at: now, history: []};
    data.offers.push(offer);
    touch(ctx, offer, 'offered');
    const day = time.localDate(policy.time_zone, visit.start);
    notices.record(ctx, data, 'substitute_offered', offer.id, 'Substitute offered for ' + time.dayName(day) + '\'s visit',
      (hadCaregiver ? 'The scheduled caregiver cannot come on ' + time.shortDate(day) + '. ' : 'The visit on ' + time.shortDate(day) + ' has no caregiver. ') +
      'A substitute is offered; see the offer in the portal. Please accept or decline by ' + time.clock(policy.time_zone, offer.respond_by) + ' on ' + checks.dayOf(policy, offer.respond_by) + '.');
  },

  'porchlight.agency.change_decided'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency;
    const change = find(data, 'changes', payload.change_id, 'Change request');
    const status = rules.statusOf(data, 'change', change, now);
    if (status !== 'pending') fail('invalid_transition', 'Only a pending change request can be decided; ' + change.id + ' reads ' + status + '.');
    const approved = payload.decision === 'approved';
    if (payload.caregiver_id !== undefined && !(approved && change.kind === 'add')) fail('invalid_value', 'caregiver_id is given only when approving an add request.');
    let visit = null;
    if (approved) {
      if (change.kind === 'add') {
        if (payload.caregiver_id === undefined) fail('invalid_value', 'Approving an add request needs the caregiver_id of the visit it creates.');
        find(data, 'caregivers', payload.caregiver_id, 'Caregiver');
        checks.noOverlap(data, change.start, change.end, null);
        visit = {id: nextId(data, 'visit'), start: change.start, end: change.end, caregiver_id: payload.caregiver_id, status: 'scheduled',
          cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0, created_at: now, updated_at: now, history: []};
        data.visits.push(visit);
        touch(ctx, visit, 'created', {...visitEntry(visit), note: 'Added on request ' + change.id + '.'});
        change.result_visit_id = visit.id;
      } else {
        visit = find(data, 'visits', change.visit_id, 'Visit');
        // Only a visit that is still scheduled can be moved or extended; a recorded, cancelled or waiting visit cannot.
        if (visit.status !== 'scheduled') fail('invalid_transition', 'Request ' + change.id + ' is for visit ' + visit.id + ', which reads ' + rules.statusOf(data, 'visit', visit, now) + '; only a scheduled visit can be moved or extended.');
        checks.noOverlap(data, change.start, change.end, visit.id);
        visit.start = change.start;
        visit.end = change.end;
        touch(ctx, visit, change.kind === 'move' ? 'moved' : 'extended', {...visitEntry(visit), note: 'Request ' + change.id + ' approved.'});
      }
    }
    change.status = payload.decision;
    change.reason = payload.reason ?? null;
    change.decided_at = now;
    touch(ctx, change, payload.decision);
    const what = change.kind === 'add' ? 'add a visit on ' + checks.visitLabel(policy, change.start, change.end)
      : change.kind === 'extend' ? 'extend the visit on ' + checks.dayOf(policy, change.start) + ' to end at ' + time.clock(policy.time_zone, change.end)
        : 'move the visit on ' + checks.dayOf(policy, change.previous_start) + ' to ' + checks.visitLabel(policy, change.start, change.end);
    notices.record(ctx, data, 'change_decided', change.id, 'Change request ' + payload.decision,
      'The agency ' + payload.decision + ' your request to ' + what + '.' + (payload.reason ? ' Reason: ' + payload.reason : '') +
      (approved && change.kind === 'add' ? ' The new visit is ' + visit.id + '.' : ''));
  },

  'porchlight.agency.visit_changed'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency, zone = policy.time_zone;
    let visit, title, text;
    if (payload.action === 'create') {
      unusedId(data, payload.visit_id);
      find(data, 'caregivers', payload.caregiver_id, 'Caregiver');
      checks.visitTimes(payload.start, payload.end);
      startsAfterEvent(ctx, payload.start, 'A new visit');
      checks.noOverlap(data, payload.start, payload.end, null);
      visit = {id: payload.visit_id, start: time.format(zone, ms(payload.start)), end: time.format(zone, ms(payload.end)), caregiver_id: payload.caregiver_id,
        status: 'scheduled', cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0, created_at: now, updated_at: now, history: []};
      data.visits.push(visit);
      touch(ctx, visit, 'created', {...visitEntry(visit), note: 'Added by the agency.'});
      title = 'New visit on ' + checks.dayOf(policy, visit.start);
      text = 'The agency added a visit on ' + checks.visitLabel(policy, visit.start, visit.end) + '.';
    } else {
      visit = find(data, 'visits', payload.visit_id, 'Visit');
      if (rules.visitFinal(data, visit, now)) fail('invalid_transition', 'Visit ' + visit.id + ' is final (' + rules.statusOf(data, 'visit', visit, now) + ').');
      const status = rules.statusOf(data, 'visit', visit, now), label = checks.visitLabel(policy, visit.start, visit.end);
      if (payload.action === 'cancel') {
        startsAfterEvent(ctx, visit.start, 'A visit the agency cancels');
        closePending(ctx, data, visit, 'Visit cancelled by the agency.');
        Object.assign(visit, {status: 'cancelled', cancelled_by: 'agency', cancel_reason: payload.reason, late: false, fee_minutes: 0, fee_cents: 0});
        touch(ctx, visit, 'cancelled', {...visitEntry(visit), note: payload.reason});
        title = 'Visit on ' + checks.dayOf(policy, visit.start) + ' cancelled by the agency';
        text = 'The agency cancelled the visit on ' + label + '. Reason: ' + payload.reason + '. You are not charged for it.';
      } else if (payload.action === 'retime') {
        if (status !== 'scheduled') fail('invalid_transition', 'Only a visit that reads scheduled can be retimed; ' + visit.id + ' reads ' + status + '.');
        startsAfterEvent(ctx, visit.start, 'A visit the agency retimes');
        checks.visitTimes(payload.start, payload.end);
        startsAfterEvent(ctx, payload.start, 'The new start');
        checks.noOverlap(data, payload.start, payload.end, visit.id);
        closePending(ctx, data, visit, 'Visit retimed by the agency.');
        visit.start = time.format(zone, ms(payload.start));
        visit.end = time.format(zone, ms(payload.end));
        touch(ctx, visit, 'retimed', visitEntry(visit));
        title = 'Visit on ' + checks.dayOf(policy, payload.start) + ' retimed by the agency';
        text = 'The agency moved the visit on ' + label + ' to ' + checks.visitLabel(policy, visit.start, visit.end) + '. It keeps its caregiver.';
      } else {
        find(data, 'caregivers', payload.caregiver_id, 'Caregiver');
        if (!['scheduled', 'awaiting_substitute', 'unfilled'].includes(status)) fail('invalid_transition', 'Visit ' + visit.id + ' reads ' + status + ' and cannot be reassigned.');
        closePending(ctx, data, visit, 'Visit reassigned by the agency.');
        visit.status = 'scheduled';
        visit.caregiver_id = payload.caregiver_id;
        touch(ctx, visit, 'reassigned', visitEntry(visit));
        title = 'Caregiver changed for the visit on ' + checks.dayOf(policy, visit.start);
        text = 'The agency assigned a caregiver to the visit on ' + label + '; see the visit in the portal.';
      }
    }
    notices.record(ctx, data, 'visit_changed', visit.id, title, text);
  },

  'porchlight.visit.recorded'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency, zone = policy.time_zone;
    const visit = find(data, 'visits', payload.visit_id, 'Visit');
    if (visit.status !== 'scheduled') fail('invalid_transition', 'Only a scheduled visit can be recorded; ' + visit.id + ' reads ' + rules.statusOf(data, 'visit', visit, now) + '.');
    if (ms(now) < ms(visit.start)) fail('too_early', 'Visit ' + visit.id + ' starts at ' + visit.start + '; it cannot be recorded before then.');
    if (payload.result === 'caregiver_no_show') {
      closePending(ctx, data, visit, 'Visit recorded as a caregiver no-show.');
      visit.status = 'caregiver_no_show';
      touch(ctx, visit, 'caregiver_no_show', visitEntry(visit));
      return;
    }
    const {check_in: checkIn, check_out: checkOut} = payload;
    if (!time.onWholeMinute(checkIn) || !time.onWholeMinute(checkOut)) fail('invalid_value', 'Check-in and check-out are on whole minutes.');
    if (ms(checkOut) <= ms(checkIn) || ms(checkOut) > ms(now)) fail('invalid_value', 'Check-out must be after check-in and not after the event time.');
    if (ms(checkIn) < ms(visit.start) - policy.check_in_early_minutes * time.MINUTE) fail('invalid_value', 'Check-in can be at most ' + policy.check_in_early_minutes + ' minutes before the scheduled start.');
    const billed = rules.billedMinutes(checkIn, checkOut);
    if (billed > rules.MAX_MINUTES) fail('invalid_value', 'The recorded time would bill ' + billed + ' minutes; a record covers at most ' + rules.MAX_MINUTES + ' minutes (48 hours).');
    // A pending request for the visit (possible only at the exact start instant) is closed: the visit is no longer scheduled.
    closePending(ctx, data, visit, 'Visit recorded as completed.');
    const record = {id: nextId(data, 'record'), visit_id: visit.id, check_in: time.format(zone, ms(checkIn)), check_out: time.format(zone, ms(checkOut)),
      recorded_minutes: rules.minutesBetween(checkIn, checkOut), billed_minutes: billed, original_billed_minutes: billed,
      dispute_until: rules.disputeUntil(now, policy), dispute_id: null, status: 'recorded', created_at: now, updated_at: now, history: []};
    data.records.push(record);
    touch(ctx, record, 'recorded');
    visit.status = 'completed';
    touch(ctx, visit, 'completed', {...visitEntry(visit), note: record.id});
  },

  'porchlight.agency.dispute_decided'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency;
    const dispute = find(data, 'disputes', payload.dispute_id, 'Dispute');
    if (dispute.status !== 'open') fail('invalid_transition', 'Only an open dispute can be decided; ' + dispute.id + ' is ' + dispute.status + '.');
    const record = find(data, 'records', dispute.record_id, 'Time record');
    const visit = find(data, 'visits', record.visit_id, 'Visit');
    const before = record.billed_minutes;
    if (payload.decision === 'upheld') {
      const minutes = payload.billed_minutes;
      if (!Number.isInteger(minutes) || minutes < 0 || minutes % rules.QUARTER !== 0 || minutes > record.billed_minutes) {
        fail('invalid_value', 'billed_minutes must be a whole number of quarter hours from 0 to the recorded ' + record.billed_minutes + '.');
      }
      record.billed_minutes = minutes;
      touch(ctx, record, 'adjusted', {note: dispute.id + ': ' + before + ' -> ' + minutes});
    }
    dispute.status = payload.decision;
    dispute.billed_minutes_after = record.billed_minutes;
    dispute.decision_reason = payload.reason ?? null;
    dispute.decided_at = now;
    touch(ctx, dispute, payload.decision);
    const day = checks.dayOf(policy, visit.start);
    notices.record(ctx, data, 'dispute_decided', dispute.id, 'Dispute about the visit on ' + day + ' ' + payload.decision,
      payload.decision === 'upheld'
        ? 'The agency upheld your dispute. The visit on ' + day + ' is now billed ' + record.billed_minutes + ' minutes instead of ' + before + '.'
        : 'The agency rejected your dispute. The visit on ' + day + ' stays billed at ' + before + ' minutes.' + (payload.reason ? ' Reason: ' + payload.reason : ''));
  },

  'porchlight.authorization.updated'(ctx, data, payload) {
    const now = ctx.virtual_now, policy = data.agency;
    const hours = payload.weekly_hours, minutes = Math.round(hours * 60);
    if (!(hours >= 0) || minutes % rules.QUARTER !== 0 || Math.abs(minutes - hours * 60) > 1e-9) fail('invalid_value', 'weekly_hours is a non-negative number of quarter hours.');
    if (!time.validDate(payload.from) || time.weekday(payload.from) !== 1) fail('invalid_value', 'from must be a Monday.');
    if (time.localDate(policy.time_zone, now) > time.addDays(payload.from, 6)) fail('invalid_value', 'The week of ' + payload.from + ' has ended; earlier weeks keep their authorization.');
    const until = payload.until ?? null;
    if (until !== null && (!time.validDate(until) || time.weekday(until) !== 7 || until < payload.from)) fail('invalid_value', 'until must be a Sunday on or after from.');
    const period = {id: nextId(data, 'authorization'), weekly_minutes: minutes, from: payload.from, until, created_at: now};
    data.authorization.periods.push(period);
    log(ctx, 'porchlight.authorization_updated', {record_id: period.id});
    notices.record(ctx, data, 'authorization_changed', period.id, 'Authorized hours changed',
      'The payer changed the authorization to ' + checks.hours(minutes) + ' a week from the week of ' + time.shortDate(payload.from) + ', ' + payload.from.slice(0, 4) +
      (until ? ' until ' + time.shortDate(until) + ', ' + until.slice(0, 4) : '') + '. Earlier weeks keep their authorized hours.');
  }
};

function applyEvent(ctx, data, event) {
  const handler = handlers[event.operation];
  // Core rejects undeclared operations before the App is called; this guards a direct call of the hook.
  if (!handler) fail('invalid_event', 'Unsupported operation.');
  handler(ctx, data, event.payload);
  log(ctx, 'porchlight.event_prepared', {event_id: event.event_id, operation: event.operation});
  return data;
}

module.exports = {applyEvent};
