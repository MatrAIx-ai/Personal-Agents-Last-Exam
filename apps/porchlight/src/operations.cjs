'use strict';
// Agent tool handlers. Each works on Core's transaction-local copy and returns {data, result}.
// Core validates arguments, versions, idempotency and permissions; this file holds business rules only.
const {fail, copy, ms, nextId, member, requireAccess, find, touch, setOptional, ownMessages, ownMessage, markRead, react, REACTIONS, log} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const checks = require('./checks.cjs');
const files = require('./files.cjs');
const policyPage = require('./policy.cjs');

const MARKS = ['preferred', 'do_not_send', 'none'];
// A visit, or that visit with every later one of its series (ShiftCare's Cancel Recurring Shift).
const SCOPES = ['this', 'this_and_future'];
const representative = data => member(data).role === 'representative';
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
  if (!representative(data)) fail('role_not_allowed', 'Only the representative can agree to private pay; this account is a ' + member(data).role + '.');
  return shortfall;
}

// The fields of a requested visit (an add request): service, shift name, address, description, tasks and a preferred
// caregiver. The address is the care recipient's own unless another one is given.
function serviceFields(data, args, previous) {
  const name = args.service ?? (previous ? previous.service : data.agency.services[0].name);
  const service = data.agency.services.find(s => s.name === name);
  if (!service) fail('invalid_value', 'The agency offers ' + data.agency.services.map(s => s.name).join(', ') + '; not ' + name + '.');
  const caregiverId = args.caregiver_id !== undefined ? args.caregiver_id : previous ? previous.caregiver_id : null;
  if (caregiverId !== null) find(data, 'caregivers', caregiverId, 'Caregiver');
  const tasks = args.tasks ?? (previous ? previous.tasks : service.tasks);
  if (new Set(tasks.map(t => t.name)).size !== tasks.length) fail('invalid_value', 'Each task is listed once.');
  const address = args.address !== undefined ? (args.address || '').trim() : previous ? previous.address : null;
  return {service: service.name, shift_name: (args.shift_name ?? (previous ? previous.shift_name : null) ?? '').trim(), address: address === data.client.address ? null : address, description: args.description ?? (previous ? previous.description : service.description), tasks: copy(tasks), caregiver_id: caregiverId};
}
// Access settings: requesting a new visit or a care plan change, and editing or cancelling a visit.
const KIND_ACCESS = {add: ['allow_shift_requests', 'request new services'], move: ['allow_editing_shifts', 'change visits'], extend: ['allow_editing_shifts', 'change visits']};
// The notices the signed-in member may read. A care note's notice carries the note, so it needs the access the note
// itself needs (the Timeline and the caregivers' notes); a shared document's notice needs the documents access; a
// dispute decision quotes recorded and billed minutes, which are the Timeline's. The
// bell (notifications.list) and outbound, from which the e-mails are made, both read through it.
const NOTICE_ACCESS = {note: ['view_timeline', 'view_shift_notes'], document: ['view_attachments'], dispute: ['view_timeline']};
const readable = (data, notice) => (NOTICE_ACCESS[notice.object_type] || []).every(flag => member(data).access[flag]);
// Cancel one visit of the family's: withdraw its pending offer and change request, and store what it costs.
function cancelVisit(ctx, data, visit, reason) {
  const now = ctx.virtual_now, cost = rules.cancellationCost(visit, rules.statusOf(data, 'visit', visit, now), now, data.agency);
  const offer = views.pendingOffer(data, visit.id, now), change = views.pendingChange(data, visit.id, now);
  if (offer) { offer.status = 'withdrawn'; touch(ctx, offer, 'withdrawn', {note: 'Visit cancelled by the family.'}); }
  if (change) { change.status = 'withdrawn'; touch(ctx, change, 'withdrawn', {note: 'Visit cancelled by the family.'}); }
  Object.assign(visit, {status: 'cancelled', cancelled_by: 'family', cancel_reason: reason, ...cost});
  touch(ctx, visit, 'cancelled', {start: visit.start, end: visit.end, caregiver_id: visit.caregiver_id});
  return {offer, change};
}
// The notifications on the bell: the notices this member may read and has not deleted, and the reminders of services the
// family asked for that are close, oldest first. A reminder's type can be turned off like a notice's.
function bell(data, now) {
  const {deleted_notice_ids: deleted, muted_notice_types: muted} = data.account;
  return [...data.notices.filter(n => readable(data, n)), ...(muted.includes('upcoming_service') ? [] : views.upcoming(data, now))]
    .filter(n => !deleted.includes(n.id)).sort((a, b) => ms(a.at) - ms(b.at));
}

const profileOf = m => ({member_id: m.id, name: m.name, phone: m.phone ?? '', email: m.email, relationship: m.relationship, role: m.role, photo: copy(m.photo ?? null)});

const handlers = {
  'porchlight.account.get'(ctx, data) {
    const monday = time.mondayOf(today(data, ctx.virtual_now)), period = rules.authorizationPeriodFor(data.authorization, monday);
    const me = member(data), {person_id, name, address, notes, ...profile} = data.client;
    return {
      account: {account_id: data.account_id, owner_person_id: data.owner_person_id, member_id: me.id, name: me.name, phone: me.phone ?? '', email: me.email, role: me.role,
        relationship: me.relationship, access: copy(me.access), photo: copy(me.photo ?? null), unread_messages: views.unread(data, me.id).reduce((n, u) => n + u.count, 0)},
      family: data.family.map(m => ({id: m.id, name: m.name, relationship: m.relationship, role: m.role, access: copy(m.access), invited_at: m.invited_at})),
      client: {person_id, name, address, notes, profile: me.access.view_client_profile ? profile : null},
      agency: {name: data.agency.name, phone: data.agency.phone, email: data.agency.email, time_zone: data.agency.time_zone,
        services: copy(data.agency.services), staff: copy(data.agency.staff)},
      authorization: {...copy(data.authorization), current_week_start: monday, current_weekly_minutes: rules.authorizedMinutes(data.authorization, monday),
        current_period_id: period ? period.id : null},
      now: time.format(data.agency.time_zone, ms(ctx.virtual_now)),
      today: today(data, ctx.virtual_now)
    };
  },
  // The signed-in member's own profile: name, contact number, email and photo, which they may change themselves (My
  // Profile, Edit). Who they are to the client, their role and their access settings are the agency's.
  'porchlight.profile.get'(ctx, data) {
    const me = member(data);
    return {profile: profileOf(me), photo: me.photo ? files.read(ctx, me.photo.asset_id) : null};
  },
  // The photos shown beside the names of caregivers, office staff and the client; a person without one is not listed.
  'porchlight.portraits.list'(ctx, data, args) {
    const wanted = (data.portraits ?? []).filter(p => !args.person_id || p.person_id === args.person_id);
    return {items: wanted.map(p => ({person_id: p.person_id, photo: files.read(ctx, p.asset_id)})).filter(p => p.photo)};
  },
  'porchlight.profile.update'(ctx, data, args) {
    const me = member(data), before = profileOf(me);
    if (args.name !== undefined) {
      if (!args.name.trim()) fail('invalid_value', 'The name cannot be empty.');
      me.name = args.name.trim();
    }
    if (args.email !== undefined) me.email = args.email;
    if (args.phone !== undefined) setOptional(me, 'phone', args.phone.trim());
    if (args.photo !== undefined && (args.photo || me.photo)) {
      if (args.photo) files.familyRoom(data, [args.photo]);
      if (me.photo) me.replaced_photos = {files: (me.replaced_photos?.files ?? 0) + 1, size_bytes: (me.replaced_photos?.size_bytes ?? 0) + me.photo.size_bytes};
      setOptional(me, 'photo', args.photo ? files.store(ctx, 'member', me.id, [args.photo])[0] : null);
    }
    if (JSON.stringify(profileOf(me)) === JSON.stringify(before)) fail('invalid_value', 'Nothing in the profile would change. Give a new name, phone, email or photo.');
    log(ctx, 'porchlight.profile_updated', {record_id: me.id});
    return {profile: profileOf(me)};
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
    requireAccess(data, 'view_staff_profile', 'the agency\'s staff');
    return {items: data.caregivers.filter(c => !args.mark || c.mark === args.mark).map(c => views.caregiver(data, c, ctx.virtual_now))};
  },
  'porchlight.caregiver.get'(ctx, data, args) {
    requireAccess(data, 'view_staff_profile', 'the agency\'s staff');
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
    requireAccess(data, 'cancel_services', 'cancel visits');
    const now = ctx.virtual_now, visit = find(data, 'visits', args.id, 'Visit');
    const status = rules.statusOf(data, 'visit', visit, now), future = args.scope === 'this_and_future';
    if (!views.cancellable(data, visit, now)) {
      fail('visit_closed', 'Visit ' + visit.id + ' reads ' + status + (rules.started(visit, now) ? ' and has started' : '') + '; it can no longer be cancelled.');
    }
    if (future && visit.series_id === undefined) fail('invalid_value', 'Visit ' + visit.id + ' does not repeat; cancel it with the scope this.');
    // Every visit is charged by its own notice limit; if one of them is late, the whole cancellation needs the representative.
    const later = future ? views.followingVisits(data, visit, now) : [], all = [visit, ...later];
    const fee = all.reduce((n, v) => n + rules.cancellationCost(v, rules.statusOf(data, 'visit', v, now), now, data.agency).fee_cents, 0);
    if (fee && !representative(data)) fail('role_not_allowed', 'A late cancellation costs ' + checks.money(fee) + ' and needs the representative; this account is a ' + member(data).role + '.');
    const closed = all.map(v => cancelVisit(ctx, data, v, args.reason ?? null)), [{offer, change}] = closed;
    if (future) data.series.find(s => s.id === visit.series_id).cancelled_from = time.localDate(data.agency.time_zone, visit.start);
    return {visit: views.visit(data, visit, now), withdrawn_offer_id: offer ? offer.id : null, withdrawn_change_id: change ? change.id : null,
      also_cancelled: later.map((v, k) => ({id: v.id, start: v.start, end: v.end, late: v.late, fee_minutes: v.fee_minutes, fee_cents: v.fee_cents,
        withdrawn_offer_id: closed[k + 1].offer?.id ?? null, withdrawn_change_id: closed[k + 1].change?.id ?? null})),
      total_fee_cents: fee};
  },
  'porchlight.visit.shorten'(ctx, data, args) {
    requireAccess(data, 'allow_editing_shifts', 'change visits');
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
    requireAccess(data, ...KIND_ACCESS[args.kind]);
    let visit = null, start, end, fields = {service: null, description: null, tasks: [], caregiver_id: null};
    if (args.kind === 'add') {
      if (args.visit_id !== undefined) fail('invalid_value', 'An add request names no visit; give start and end.');
      start = args.start; end = args.end;
      fields = serviceFields(data, args, null);
    } else {
      if (args.visit_id === undefined) fail('invalid_value', 'A ' + args.kind + ' request names the visit to change.');
      for (const key of ['service', 'shift_name', 'address', 'description', 'tasks', 'caregiver_id']) if (args[key] !== undefined) fail('invalid_value', key + ' is given only with an add request.');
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
      note: args.note ?? '', ...fields, requested_by: member(data).id, result_visit_id: null, decided_at: null, created_at: now, updated_at: now, history: []};
    for (const key of ['shift_name', 'address']) setOptional(change, key, fields[key]);
    data.changes.push(change);
    touch(ctx, change, 'requested');
    return {change: views.change(data, change, now)};
  },
  // "Update Service" on a requested visit: edit a pending add request. The request is checked again as if new,
  // against the other visits and requests, and keeps its ID.
  'porchlight.change.update'(ctx, data, args) {
    const now = ctx.virtual_now, policy = data.agency, zone = policy.time_zone, change = find(data, 'changes', args.id, 'Change request');
    requireAccess(data, 'allow_editing_shifts', 'change services they requested');
    const status = rules.statusOf(data, 'change', change, now);
    if (status !== 'pending') fail('change_closed', 'Change request ' + change.id + ' is ' + status + ' and can no longer be updated.');
    if (change.kind !== 'add') fail('invalid_value', 'Only a request for a new visit can be updated; withdraw a ' + change.kind + ' request and ask again.');
    const start = args.start ?? change.start, end = args.end ?? change.end;
    checks.visitTimes(start, end, 'The requested visit');
    checks.minimumLength(policy, start, end);
    const fields = serviceFields(data, args, change);
    const limits = rules.changeLimits(null, start, policy);
    if (ms(now) > limits.request_by) fail('too_late', 'Changes must be requested by ' + time.format(zone, limits.request_by) + ', ' + policy.notice_hours + ' hours before the start.');
    checks.noOverlap(data, start, end, null);
    // Private pay is checked without this request's own pending minutes and agreement, then for the new times.
    const weekStart = time.weekOf(zone, start), without = {...data, changes: data.changes.filter(c => c.id !== change.id)};
    const agreed = agreement(data, args, rules.weekTotals(without, weekStart, now), rules.minutesBetween(start, end), false);
    Object.assign(change, {start: time.format(zone, ms(start)), end: time.format(zone, ms(end)), lapses_at: time.format(zone, limits.earlier_start),
      week: weekStart, agreed_minutes: agreed, note: args.note ?? change.note, ...fields});
    for (const key of ['shift_name', 'address']) setOptional(change, key, fields[key]);
    touch(ctx, change, 'updated');
    return {change: views.change(data, change, now)};
  },

  'porchlight.plan_changes.list'(ctx, data, args) {
    return {items: data.plan_changes.filter(c => !args.status || c.status === args.status).map(c => views.planChange(data, c))};
  },
  'porchlight.plan_change.create'(ctx, data, args) {
    requireAccess(data, 'allow_shift_requests', 'request care plan changes');
    const now = ctx.virtual_now;
    const plan = {id: nextId(data, 'plan_change'), description: args.description, requested_by: member(data).id, status: 'pending', reason: null,
      decided_at: null, created_at: now, updated_at: now, history: []};
    data.plan_changes.push(plan);
    touch(ctx, plan, 'requested');
    return {plan_change: views.planChange(data, plan)};
  },
  'porchlight.plan_change.withdraw'(ctx, data, args) {
    const plan = find(data, 'plan_changes', args.id, 'Care plan request');
    requireAccess(data, 'allow_shift_requests', 'request care plan changes');
    if (plan.status !== 'pending') fail('change_closed', 'Care plan request ' + plan.id + ' is ' + plan.status + ' and can no longer be withdrawn.');
    plan.status = 'withdrawn';
    touch(ctx, plan, 'withdrawn');
    return {plan_change: views.planChange(data, plan)};
  },

  // The Timeline: visits in a window (default the 14 days before today to 14 days after) with what was recorded,
  // and the documents shared in it, newest first.
  'porchlight.timeline.list'(ctx, data, args) {
    requireAccess(data, 'view_timeline', 'the timeline');
    const now = ctx.virtual_now, day = today(data, now);
    const w = window(data, now, args.from === undefined && args.to === undefined ? {from: time.addDays(day, -14), to: time.addDays(day, 14)} : args);
    const recordsByVisit = new Map(data.records.map(r => [r.visit_id, r]));
    const entries = data.visits.filter(v => inWindow(data, v.start, w)).map(v => ({kind: 'visit', at: v.start, visit: views.visit(data, v, now, recordsByVisit), document: null}));
    if (member(data).access.view_attachments) {
      for (const d of data.documents) if (inWindow(data, d.created_at, w) && ms(d.created_at) <= ms(now)) entries.push({kind: 'document', at: d.created_at, visit: null, document: copy(d)});
    }
    entries.sort((a, b) => ms(b.at) - ms(a.at) || (a.kind < b.kind ? -1 : 1));
    return {from: w.from, to: w.to, entries};
  },
  // One shared care note with its files. Notes kept for the office are not the family's, so they read as not found.
  'porchlight.note.get'(ctx, data, args) {
    requireAccess(data, 'view_timeline', 'the timeline');
    requireAccess(data, 'view_shift_notes', 'the caregivers\' notes');
    const note = data.notes.find(n => n.id === args.id && n.shared);
    if (!note) fail('not_found', 'Care note ' + args.id + ' does not exist in this account.');
    const photos = member(data).access.view_attachments ? note.attachments.map(a => files.read(ctx, a.asset_id)).filter(Boolean) : [];
    return {note: views.noteView(data, note), visit_id: note.visit_id, files: photos};
  },
  'porchlight.documents.list'(ctx, data, args) {
    requireAccess(data, 'view_attachments', 'shared documents');
    return {items: data.documents.filter(d => !args.category || d.category === args.category).map(d => copy(d)).sort((a, b) => ms(b.created_at) - ms(a.created_at))};
  },
  'porchlight.document.get'(ctx, data, args) {
    requireAccess(data, 'view_attachments', 'shared documents');
    const document = find(data, 'documents', args.id, 'Document');
    return {document: copy(document), file: files.read(ctx, document.asset_id)};
  },
  'porchlight.messages.list'(ctx, data, args) {
    if (args.staff_id !== undefined && !data.agency.staff.some(s => s.id === args.staff_id)) fail('not_found', 'Staff member ' + args.staff_id + ' does not exist at this agency.');
    const items = ownMessages(data).filter(m => !args.staff_id || m.staff_id === args.staff_id);
    return {items: views.messages(data, items.slice(-(args.limit ?? 200))), unread: views.unread(data, member(data).id).filter(u => !args.staff_id || u.staff_id === args.staff_id)};
  },
  // One message with the bytes of its files. The conversation is the member's own, so it needs no access setting.
  'porchlight.message.get'(ctx, data, args) {
    const message = ownMessage(data, args.id);
    return {message: views.message(data, message), files: (message.attachments ?? []).map(a => files.read(ctx, a.asset_id)).filter(Boolean)};
  },
  'porchlight.message.send'(ctx, data, args) {
    const staff = data.agency.staff.find(s => s.id === args.staff_id);
    if (!staff) fail('not_found', 'Staff member ' + args.staff_id + ' does not exist at this agency.');
    const text = (args.text ?? '').trim(), uploads = args.attachments ?? [];
    if (!text && !uploads.length) fail('invalid_value', 'A message needs some text or a file.');
    files.familyRoom(data, uploads);
    const message = {id: nextId(data, 'message'), staff_id: staff.id, sender: 'family', member_id: member(data).id, text, at: ctx.virtual_now};
    if (uploads.length) message.attachments = files.store(ctx, 'message', message.id, uploads);
    data.messages.push(message);
    markRead(ctx, data, message.member_id, message);
    return {message: views.message(data, message)};
  },
  // Opening a conversation reads it: the other side sees "Read by", and its messages no longer count as unread.
  'porchlight.messages.mark_read'(ctx, data, args) {
    if (!data.agency.staff.some(s => s.id === args.staff_id)) fail('not_found', 'Staff member ' + args.staff_id + ' does not exist at this agency.');
    const last = ownMessages(data).filter(m => m.staff_id === args.staff_id).at(-1), me = member(data);
    if (last) markRead(ctx, data, me.id, last);
    return {staff_id: args.staff_id, unread_messages: views.unread(data, me.id).reduce((n, u) => n + u.count, 0)};
  },
  'porchlight.message.react'(ctx, data, args) {
    const message = ownMessage(data, args.id);
    react(ctx, message, member(data).id, args.reaction);
    return {message: views.message(data, message)};
  },
  'porchlight.notifications.list'(ctx, data, args) {
    requireAccess(data, 'view_notifications', 'notifications');
    const all = bell(data, ctx.virtual_now), items = all.slice(-(args.limit ?? 20)).reverse();
    return {total: all.length, items: items.map(n => ({id: n.id, type: n.type, title: n.title, text: n.text, at: n.at, object_type: n.object_type, object_id: n.object_id})),
      turned_off_types: copy(data.account.muted_notice_types)};
  },
  // The two choices on a notification, as ShiftCare's bell has them: Delete Notification and Turn off this notification type.
  // Deleting takes it off the bell only; the email the App handed to Mail is not called back.
  'porchlight.notification.delete'(ctx, data, args) {
    requireAccess(data, 'view_notifications', 'notifications');
    const all = bell(data, ctx.virtual_now);
    if (!all.some(n => n.id === args.id)) fail('not_found', 'Notification ' + args.id + ' is not on this member\'s bell.');
    data.account.deleted_notice_ids.push(args.id);
    return {deleted_id: args.id, total: all.length - 1};
  },
  'porchlight.notification.set_type'(ctx, data, args) {
    requireAccess(data, 'view_notifications', 'notifications');
    const off = data.account.muted_notice_types;
    if (args.on === !off.includes(args.type)) fail('invalid_value', 'Notifications of the type ' + args.type + ' are already turned ' + (args.on ? 'on' : 'off') + '.');
    data.account.muted_notice_types = args.on ? off.filter(t => t !== args.type) : [...off, args.type];
    return {turned_off_types: copy(data.account.muted_notice_types)};
  },
  'porchlight.change.withdraw'(ctx, data, args) {
    const now = ctx.virtual_now, change = find(data, 'changes', args.id, 'Change request');
    requireAccess(data, ...KIND_ACCESS[change.kind]);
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
    requireAccess(data, 'view_timeline', 'what was recorded at visits');
    const now = ctx.virtual_now, w = window(data, now, args, true);
    const byId = new Map(data.visits.map(v => [v.id, v]));
    return {items: data.records.filter(r => inWindow(data, byId.get(r.visit_id).start, w)).map(r => views.timeRecord(data, r, now))
      .filter(r => !args.status || r.status === args.status)};
  },
  'porchlight.record.dispute'(ctx, data, args) {
    const now = ctx.virtual_now, record = find(data, 'records', args.id, 'Time record');
    requireAccess(data, 'view_timeline', 'what was recorded at visits');
    if (!representative(data)) fail('role_not_allowed', 'Only the representative can dispute a record; this account is a ' + member(data).role + '.');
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
    requireAccess(data, 'view_timeline', 'what was recorded at visits');
    if (!representative(data)) fail('role_not_allowed', 'Only the representative can withdraw a dispute; this account is a ' + member(data).role + '.');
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
    return {total: data.notices.filter(n => readable(data, n)).length,
      messages: data.notices.slice(start).filter(n => readable(data, n)).map(notice => notices.cloudEvent(data, notice))};
  }
};

function handleTool(ctx, data, name, args) {
  const handler = handlers[name];
  // Core rejects undeclared tools before the App is called; this guards a direct call of the hook.
  if (!handler) fail('unknown_tool', 'Unknown Porchlight operation.');
  const result = handler(ctx, data, args);
  return {data, result};
}

module.exports = {handleTool, MARKS, SCOPES, REACTIONS};
