'use strict';
// Agent tool handlers. Each works on Core's transaction-local copy and returns {data, result}.
// Core validates arguments, versions, idempotency and permissions; this file holds business rules only.
const {fail, copy, ms, nextId, find, touch} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const checks = require('./checks.cjs');
const policyPage = require('./policy.cjs');

const MARKS = ['preferred', 'do_not_send', 'none'];
const representative = data => data.account.role === 'representative';
const today = (data, now) => time.localDate(data.agency.time_zone, now);

// A window of local dates [from, to], at most MAX_WINDOW_DAYS long. Without dates: the current week.
function window(data, now, args, required = false) {
  if (args.from === undefined && args.to === undefined) {
    if (required) return null;
    const monday = time.mondayOf(today(data, now));
    return {from: monday, to: time.addDays(monday, 6)};
  }
  const from = args.from ?? args.to, to = args.to ?? args.from;
  if (!time.validDate(from) || !time.validDate(to)) fail('invalid_window', 'from and to are calendar dates written YYYY-MM-DD.');
  const days = time.daysBetween(from, to) + 1;
  if (days < 1) fail('invalid_window', 'The window ends before it starts.');
  if (days > policyPage.MAX_WINDOW_DAYS) fail('invalid_window', 'A window covers at most ' + policyPage.MAX_WINDOW_DAYS + ' days; this one covers ' + days + '.');
  return {from, to};
}
const inWindow = (data, value, w) => { if (!w) return true; const day = time.localDate(data.agency.time_zone, value); return day >= w.from && day <= w.to; };

function scheduledVisit(data, id, now) {
  const visit = find(data, 'visits', id, 'Visit');
  const status = rules.statusOf(data, 'visit', visit, now);
  if (status !== 'scheduled' || rules.started(visit, now)) fail('visit_closed', 'Visit ' + id + ' reads ' + status + (rules.started(visit, now) ? ' and has started' : '') + '; only a scheduled visit that has not started can be changed this way.');
  return visit;
}
function noPendingChange(data, visit, now) {
  const pending = views.pendingChange(data, visit.id, now);
  if (pending) fail('change_pending', 'Visit ' + visit.id + ' has the pending change request ' + pending.id + '; withdraw it or wait for the agency\'s decision.');
}
// The private-pay rule for a change request or an offer acceptance. Returns the minutes the action agrees to:
// the whole shortfall of the week, as the design says, not only the action's own increase.
function agreement(data, args, totals, increase, included) {
  const shortfall = rules.privatePayShortfall(totals, increase, included);
  if (shortfall === 0) return 0;
  if (args.accept_private_pay !== true) {
    const above = rules.minutesAboveAfter(totals, increase, included);
    fail('over_authorization', 'This would put the week of ' + totals.week_start + ' ' + above + ' minutes above its authorized ' + totals.authorized_minutes +
      ' minutes, counting pending requests; ' + totals.agreed_minutes + ' of them are already agreed. Set accept_private_pay to agree to pay privately for the other ' +
      shortfall + ' minutes (' + checks.money(rules.amountCents(shortfall, data.agency.hourly_rate_cents)) + '); this action will carry all ' + shortfall + ' as its agreed minutes.');
  }
  if (!representative(data)) fail('role_not_allowed', 'Only the representative can agree to private pay; this account is a ' + data.account.role + '.');
  return shortfall;
}

const handlers = {
  'porchlight.account.get'(ctx, data) {
    const monday = time.mondayOf(today(data, ctx.virtual_now)), period = rules.authorizationPeriodFor(data.authorization, monday);
    return {
      account: {account_id: data.account_id, owner_person_id: data.owner_person_id, ...copy(data.account)},
      client: copy(data.client),
      agency: {name: data.agency.name, phone: data.agency.phone, email: data.agency.email, time_zone: data.agency.time_zone},
      authorization: {...copy(data.authorization), current_week_start: monday, current_weekly_minutes: rules.authorizedMinutes(data.authorization, monday),
        current_period_id: period ? period.id : null},
      now: time.format(data.agency.time_zone, ms(ctx.virtual_now)),
      today: today(data, ctx.virtual_now)
    };
  },
  'porchlight.policy.get'(ctx, data) {
    return policyPage.page(data);
  },
  'porchlight.visits.list'(ctx, data, args) {
    const now = ctx.virtual_now, w = window(data, now, args);
    const recordsByVisit = new Map(data.records.map(r => [r.visit_id, r]));
    const items = data.visits.filter(v => inWindow(data, v.start, w)).map(v => views.visit(data, v, now, recordsByVisit))
      .filter(v => !args.status || v.status === args.status).sort((a, b) => ms(a.start) - ms(b.start));
    return {from: w.from, to: w.to, items};
  },
  'porchlight.visit.get'(ctx, data, args) {
    return {visit: views.visit(data, find(data, 'visits', args.id, 'Visit'), ctx.virtual_now)};
  },
  'porchlight.week.get'(ctx, data, args) {
    const date = args.date ?? today(data, ctx.virtual_now);
    if (!time.validDate(date)) fail('invalid_value', 'date is a calendar date written YYYY-MM-DD.');
    return {week: views.week(data, time.mondayOf(date), ctx.virtual_now)};
  },
  'porchlight.caregivers.list'(ctx, data, args) {
    return {items: data.caregivers.filter(c => !args.mark || c.mark === args.mark).map(c => views.caregiver(data, c, ctx.virtual_now))};
  },
  'porchlight.caregiver.get'(ctx, data, args) {
    return {caregiver: views.caregiver(data, find(data, 'caregivers', args.id, 'Caregiver'), ctx.virtual_now)};
  },
  'porchlight.caregiver.mark'(ctx, data, args) {
    const caregiver = find(data, 'caregivers', args.id, 'Caregiver');
    if (!MARKS.includes(args.mark)) fail('invalid_value', 'A mark is preferred, do_not_send or none.');
    caregiver.mark = args.mark;
    if (args.note !== undefined) caregiver.note = args.note;
    caregiver.marked_at = ctx.virtual_now;
    return {caregiver: views.caregiver(data, caregiver, ctx.virtual_now)};
  },

  'porchlight.visit.cancel'(ctx, data, args) {
    const now = ctx.virtual_now, visit = find(data, 'visits', args.id, 'Visit');
    const status = rules.statusOf(data, 'visit', visit, now);
    if (!['scheduled', 'awaiting_substitute', 'unfilled'].includes(status) || rules.started(visit, now)) {
      fail('visit_closed', 'Visit ' + visit.id + ' reads ' + status + (rules.started(visit, now) ? ' and has started' : '') + '; it can no longer be cancelled.');
    }
    const cost = rules.cancellationCost(visit, status, now, data.agency);
    if (cost.late && !representative(data)) fail('role_not_allowed', 'A late cancellation costs ' + checks.money(cost.fee_cents) + ' and needs the representative; this account is a ' + data.account.role + '.');
    const offer = views.pendingOffer(data, visit.id, now), change = views.pendingChange(data, visit.id, now);
    if (offer) { offer.status = 'withdrawn'; touch(ctx, offer, 'withdrawn', {note: 'Visit cancelled by the family.'}); }
    if (change) { change.status = 'withdrawn'; touch(ctx, change, 'withdrawn', {note: 'Visit cancelled by the family.'}); }
    Object.assign(visit, {status: 'cancelled', cancelled_by: 'family', cancel_reason: args.reason ?? null, ...cost});
    touch(ctx, visit, 'cancelled', {start: visit.start, end: visit.end, caregiver_id: visit.caregiver_id});
    return {visit: views.visit(data, visit, now), withdrawn_offer_id: offer ? offer.id : null, withdrawn_change_id: change ? change.id : null};
  },
  'porchlight.visit.shorten'(ctx, data, args) {
    const now = ctx.virtual_now, visit = scheduledVisit(data, args.id, now);
    noPendingChange(data, visit, now);
    if (!Number.isFinite(ms(args.end)) || !time.onQuarterHour(args.end) || ms(args.end) >= ms(visit.end)) {
      fail('invalid_value', 'The new end must be on a quarter hour and earlier than the current end ' + visit.end + '.');
    }
    checks.minimumLength(data.agency, visit.start, args.end);
    visit.end = time.format(data.agency.time_zone, ms(args.end));
    touch(ctx, visit, 'shortened', {start: visit.start, end: visit.end, caregiver_id: visit.caregiver_id});
    return {visit: views.visit(data, visit, now)};
  },

  'porchlight.changes.list'(ctx, data, args) {
    const now = ctx.virtual_now;
    if (args.visit_id !== undefined) find(data, 'visits', args.visit_id, 'Visit');
    return {items: data.changes.filter(c => !args.visit_id || c.visit_id === args.visit_id || c.result_visit_id === args.visit_id)
      .map(c => views.change(data, c, now)).filter(c => !args.status || c.status === args.status)};
  },
  'porchlight.change.create'(ctx, data, args) {
    const now = ctx.virtual_now, policy = data.agency, zone = policy.time_zone;
    let visit = null, start, end;
    if (args.kind === 'add') {
      if (args.visit_id !== undefined) fail('invalid_value', 'An add request names no visit; give start and end.');
      start = args.start; end = args.end;
    } else {
      if (args.visit_id === undefined) fail('invalid_value', 'A ' + args.kind + ' request names the visit to change.');
      visit = scheduledVisit(data, args.visit_id, now);
      noPendingChange(data, visit, now);
      if (args.kind === 'extend') {
        if (args.start !== undefined) fail('invalid_value', 'An extend request keeps the start; give only the later end.');
        start = visit.start; end = args.end;
      } else { start = args.start; end = args.end; }
    }
    checks.visitTimes(start, end, 'The requested visit');
    if (args.kind === 'extend' && ms(end) <= ms(visit.end)) fail('invalid_value', 'An extension must end later than the current end ' + visit.end + '.');
    if (args.kind === 'move' && ms(start) === ms(visit.start) && ms(end) === ms(visit.end)) fail('invalid_value', 'The requested times are the visit\'s current times.');
    checks.minimumLength(policy, start, end);
    const limits = rules.changeLimits(visit ? visit.start : null, start, policy);
    if (ms(now) > limits.request_by) fail('too_late', 'Changes must be requested by ' + time.format(zone, limits.request_by) + ', ' + policy.notice_hours + ' hours before the earlier of the old and new start.');
    checks.noOverlap(data, start, end, visit ? visit.id : null);
    // Private pay: the week of the new start, counting pending requests.
    const weekStart = time.weekOf(zone, start);
    const increase = args.kind === 'add' ? rules.minutesBetween(start, end)
      : args.kind === 'extend' ? rules.minutesBetween(visit.end, end)
        : time.weekOf(zone, visit.start) === weekStart ? rules.minutesBetween(start, end) - rules.minutesBetween(visit.start, visit.end) : rules.minutesBetween(start, end);
    const agreed = agreement(data, args, rules.weekTotals(data, weekStart, now), increase, false);
    const change = {id: nextId(data, 'change'), kind: args.kind, visit_id: visit ? visit.id : null,
      start: time.format(zone, ms(start)), end: time.format(zone, ms(end)),
      previous_start: visit ? visit.start : null, previous_end: visit ? visit.end : null,
      lapses_at: time.format(zone, limits.earlier_start), week: weekStart, agreed_minutes: agreed, status: 'pending', reason: null,
      note: args.note ?? '', result_visit_id: null, decided_at: null, created_at: now, updated_at: now, history: []};
    data.changes.push(change);
    touch(ctx, change, 'requested');
    return {change: views.change(data, change, now)};
  },
  'porchlight.change.withdraw'(ctx, data, args) {
    const now = ctx.virtual_now, change = find(data, 'changes', args.id, 'Change request');
    const status = rules.statusOf(data, 'change', change, now);
    if (status !== 'pending') fail('change_closed', 'Change request ' + change.id + ' is ' + status + ' and can no longer be withdrawn.');
    change.status = 'withdrawn';
    touch(ctx, change, 'withdrawn');
    return {change: views.change(data, change, now)};
  },

  'porchlight.offers.list'(ctx, data, args) {
    const now = ctx.virtual_now;
    if (args.visit_id !== undefined) find(data, 'visits', args.visit_id, 'Visit');
    return {items: data.offers.filter(o => !args.visit_id || o.visit_id === args.visit_id).map(o => views.offer(data, o, now)).filter(o => !args.status || o.status === args.status)};
  },
  'porchlight.offer.respond'(ctx, data, args) {
    const now = ctx.virtual_now, offer = find(data, 'offers', args.id, 'Offer');
    const status = rules.statusOf(data, 'offer', offer, now);
    if (status !== 'pending') fail('offer_closed', 'Offer ' + offer.id + ' is ' + status + ' and can no longer be answered.');
    const visit = find(data, 'visits', offer.visit_id, 'Visit');
    if (args.answer === 'accept') {
      const length = rules.minutesBetween(visit.start, visit.end);
      offer.agreed_minutes = agreement(data, args, rules.weekTotals(data, offer.week, now), length, true);
      offer.status = 'accepted';
      offer.answered_at = now;
      touch(ctx, offer, 'accepted');
      visit.status = 'scheduled';
      visit.caregiver_id = offer.caregiver_id;
      touch(ctx, visit, 'substitute_accepted', {start: visit.start, end: visit.end, caregiver_id: visit.caregiver_id});
    } else {
      offer.status = 'declined';
      offer.answered_at = now;
      touch(ctx, offer, 'declined');
    }
    return {offer: views.offer(data, offer, now), visit: views.visit(data, visit, now)};
  },

  'porchlight.records.list'(ctx, data, args) {
    const now = ctx.virtual_now, w = window(data, now, args, true);
    const byId = new Map(data.visits.map(v => [v.id, v]));
    return {items: data.records.filter(r => inWindow(data, byId.get(r.visit_id).start, w)).map(r => views.timeRecord(data, r, now))
      .filter(r => !args.status || r.status === args.status)};
  },
  'porchlight.record.dispute'(ctx, data, args) {
    const now = ctx.virtual_now, record = find(data, 'records', args.id, 'Time record');
    if (!representative(data)) fail('role_not_allowed', 'Only the representative can dispute a record; this account is a ' + data.account.role + '.');
    if (record.dispute_id !== null) fail('already_disputed', 'Record ' + record.id + ' was disputed before (' + record.dispute_id + '); a record can be disputed once.');
    if (rules.statusOf(data, 'record', record, now) === 'final' || ms(now) > ms(record.dispute_until)) fail('record_final', 'Record ' + record.id + ' could be disputed until ' + record.dispute_until + '.');
    if (!time.onWholeMinute(args.claimed_check_in) || !time.onWholeMinute(args.claimed_check_out) || ms(args.claimed_check_out) <= ms(args.claimed_check_in)) {
      fail('invalid_value', 'The claimed check-out must be after the claimed check-in, both on whole minutes.');
    }
    const claimedBilled = rules.billedMinutes(args.claimed_check_in, args.claimed_check_out);
    if (claimedBilled > rules.MAX_MINUTES) fail('invalid_value', 'The claimed time would bill ' + claimedBilled + ' minutes; a record covers at most ' + rules.MAX_MINUTES + ' minutes (48 hours).');
    const zone = data.agency.time_zone;
    const dispute = {id: nextId(data, 'dispute'), record_id: record.id, reason: args.reason,
      claimed_check_in: time.format(zone, ms(args.claimed_check_in)), claimed_check_out: time.format(zone, ms(args.claimed_check_out)),
      claimed_billed_minutes: claimedBilled,
      status: 'open', billed_minutes_before: record.billed_minutes, billed_minutes_after: null, decision_reason: null, decided_at: null,
      created_at: now, updated_at: now, history: []};
    data.disputes.push(dispute);
    touch(ctx, dispute, 'opened');
    record.dispute_id = dispute.id;
    touch(ctx, record, 'disputed', {note: dispute.id});
    return {dispute: views.dispute(data, dispute), record: views.timeRecord(data, record, now)};
  },
  'porchlight.dispute.withdraw'(ctx, data, args) {
    const now = ctx.virtual_now, dispute = find(data, 'disputes', args.id, 'Dispute');
    if (!representative(data)) fail('role_not_allowed', 'Only the representative can withdraw a dispute; this account is a ' + data.account.role + '.');
    if (dispute.status !== 'open') fail('dispute_closed', 'Dispute ' + dispute.id + ' is ' + dispute.status + ' and can no longer be withdrawn.');
    dispute.status = 'withdrawn';
    touch(ctx, dispute, 'withdrawn');
    return {dispute: views.dispute(data, dispute)};
  },

  'porchlight.outbound'(ctx, data, args) {
    let start = 0;
    if (args.after !== undefined) {
      const index = data.notices.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist in this account.');
      start = index + 1;
    }
    return {total: data.notices.length, messages: data.notices.slice(start).map(notice => notices.cloudEvent(data, notice))};
  }
};

function handleTool(ctx, data, name, args) {
  const handler = handlers[name];
  // Core rejects undeclared tools before the App is called; this guards a direct call of the hook.
  if (!handler) fail('unknown_tool', 'Unknown Porchlight operation.');
  const result = handler(ctx, data, args);
  return {data, result};
}

module.exports = {handleTool, MARKS};
