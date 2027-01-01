'use strict';
// Notice records and the Mail 1.3.0 wire message built from them. A notice about a visit goes to the account holder (the
// guardian for a dependent's visit) by person_id, and never contains the visit reason, the note or intake answers. Writing a
// notice is a local commit only: Infra reads visitwise.notices.outbound and publishes it through Messaging.
//
// What happens to a visit, and the fees, are made up and can concern a real clinician. So their notices say what Visitwise has on
// record, in the passive: they name no office as the cause, quote nobody, and never call a fee a policy the office publishes. That
// this is a demonstration site is said on the About page and in the Terms, not in every message.
//
// Notices about bookings, changes, plans and fees always go out by email. Reminders and review requests follow the account's
// preferences: switched off, the notice stays in the App (mail_event_id null) and has no message.
const catalog = require('./catalog.cjs');
const appointments = require('./appointments.cjs');
const {fail, nextId, nowIso, spokenTime, spokenDate, fnv1a32, fold, APP} = require('./common.cjs');

// The Mail deep link opens the appointments route of the proposal's wire example, with the appointment id; an account
// notice opens the page that finishes the password reset.
const DEEP_LINK_ROUTE = 'vw-appointments', RESET_ROUTE = 'vw-password';
const CATEGORY = {booking_confirmed: 'visits', rescheduled: 'visits', cancelled: 'visits', practice_cancelled: 'visits', practice_rescheduled: 'visits',
  reminder: 'reminders', plan_changed: 'insurance', fee_recorded: 'fees', review_request: 'reviews', password_reset: 'account'};
const OPTIONAL = {reminder: 'reminders_email', review_request: 'review_requests_email'};
const DEFAULT_PREFERENCES = {reminders_email: true, reminders_text: false, review_requests_email: true, news_email: false};
const preferences = data => ({...DEFAULT_PREFERENCES, ...(data.preferences || {})});

// The CloudEvents id: the notice id plus a digest of its content. Notice ids restart after env.reset, so a different
// notice under a reused id gets a new event id, while a retry of the same notice keeps it (Messaging dedupes by
// source + id).
function mailEventId(n) {
  const digest = fnv1a32([n.appointment_id ?? '', n.kind, n.recipient_person_id, n.created_at, n.title, n.body].join('\n'));
  return 'evt-vw-' + n.id + '-' + digest.toString(16).padStart(8, '0');
}
const recipientFor = (data, patient) => patient.guardian_person_id || data.household.account_holder_person_id;
const money = cents => '$' + (cents / 100).toFixed(2);

function write(ctx, ix, data, {kind, appointment = null, recipient = null, title, body}) {
  const record = {
    id: nextId(data, 'notice'), kind, recipient_person_id: recipient || recipientFor(data, ix.patients.get(appointment.patient_id)),
    appointment_id: appointment ? appointment.id : null, title, body, created_at: nowIso(ctx, ix.tz), mail_event_id: null, read_at: null
  };
  if (!OPTIONAL[kind] || preferences(data)[OPTIONAL[kind]]) record.mail_event_id = mailEventId(record);
  data.notices.push(record);
  return record;
}

// A solo practice often carries its clinician's own name: "Salonee Chokshi, PT" is said once.
const bare = name => fold(name).replace(/^dr\.? /, '').split(',')[0].replace(/[^a-z0-9]+/g, ' ').trim();
// ---- the words of a visit ------------------------------------------------------------------------------
function words(ix, data, a) {
  const patient = ix.patients.get(a.patient_id), provider = ix.published.get(a.provider_id), location = ix.locations.get(a.location_id);
  const own = patient.person_id === data.household.account_holder_person_id;
  const practice = catalog.practiceOf(ix, provider).name;
  return {provider: provider.display_name, at: bare(practice) === bare(provider.display_name) ? '' : ' at ' + practice, whose: own ? 'Your' : patient.first_name + '\'s',
    when: spokenTime(a.start, location.tz), where: a.visit_type === 'video' ? 'as a video visit' : 'at ' + catalog.addressLine(location)};
}
const booked = (ix, ctx, data, a) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'booking_confirmed', appointment: a, title: 'Visit booked with ' + w.provider,
    body: w.whose + ' visit with ' + w.provider + w.at + ' is booked for ' + w.when + ', ' + w.where +
      '. Open Visitwise to see the visit details and how long you can cancel without a fee.'});
};
const rescheduled = (ix, ctx, data, old, next) => {
  const before = words(ix, data, old), w = words(ix, data, next);
  return write(ctx, ix, data, {kind: 'rescheduled', appointment: next, title: 'Visit moved with ' + w.provider,
    body: w.whose + ' visit on ' + before.when + ' was moved. The new time is ' + w.when + ' with ' + w.provider + w.at + ', ' + w.where + '.'});
};
const cancelled = (ix, ctx, data, a, fee) => {
  const w = words(ix, data, a), late = fee && fee.status === 'recorded';
  return write(ctx, ix, data, {kind: 'cancelled', appointment: a, title: 'Visit canceled with ' + w.provider,
    body: w.whose + ' visit with ' + w.provider + ' on ' + w.when + ' is canceled. ' + (late
      ? 'A late-cancellation fee of ' + money(fee.amount_cents) + ' was recorded. Visitwise does not collect it.'
      : 'No fee was recorded.')});
};
const practiceCancelled = (ix, ctx, data, a) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'practice_cancelled', appointment: a, title: 'An upcoming visit was canceled',
    body: w.whose + ' visit with ' + w.provider + ' on ' + w.when + ' was canceled. No fee applies. Open Visitwise to choose another time.'});
};
const practiceMoved = (ix, ctx, data, a, before) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'practice_rescheduled', appointment: a, title: 'An upcoming visit has a new time',
    body: w.whose + ' visit with ' + w.provider + ' on ' + before + ' was moved to ' + w.when + ', ' + w.where +
      '. It stays booked; you can keep it, or cancel it without a fee until it starts.'});
};
const completed = (ix, ctx, data, a) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'review_request', appointment: a, title: 'How was the visit with ' + w.provider + '?',
    body: w.whose + ' visit with ' + w.provider + ' on ' + w.when + ' is complete. Open Visitwise to rate it.'});
};
const missed = (ix, ctx, data, a, fee) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'fee_recorded', appointment: a, title: 'A visit was recorded as missed',
    body: w.whose + ' visit with ' + w.provider + ' on ' + w.when + ' was recorded as missed. ' +
      (fee ? 'A missed-visit fee of ' + money(fee.amount_cents) + ' was recorded. Visitwise does not collect it.' : 'No fee was recorded.')});
};
const leadText = hours => (hours >= 48 && hours % 24 === 0 ? 'in ' + hours / 24 + ' days' : hours === 24 ? 'in one day' : hours === 1 ? 'in one hour' : 'in ' + hours + ' hours');
const reminder = (ix, ctx, data, a, hours) => {
  const w = words(ix, data, a), open = appointments.intake(ix, ctx, a), n = open.can_update ? open.missing.length : 0;
  return write(ctx, ix, data, {kind: 'reminder', appointment: a, title: 'Reminder: visit with ' + w.provider + ' ' + leadText(hours),
    body: w.whose + ' visit with ' + w.provider + w.at + ' is on ' + w.when + ', ' + w.where + '. Open Visitwise to ' +
      (n ? 'answer ' + (n === 1 ? 'the question that is' : 'the ' + n + ' questions that are') + ' still open, or to change the visit.' : 'see the details or change the visit.')});
};
// A provider's plan change (visitwise.provider.plan_dropped) for one booked visit on or after the change.
const planDropped = (ix, ctx, data, a, {plan, effectiveFrom}) => {
  const w = words(ix, data, a);
  return write(ctx, ix, data, {kind: 'plan_changed', appointment: a, title: 'Plan change for an upcoming visit',
    body: 'Our records show that ' + plan.name + ' may no longer be accepted by ' + w.provider + ' from ' + spokenDate(effectiveFrom) + '. ' + w.whose +
      ' visit on ' + w.when + ' stays booked. Please check with your plan before the visit.'});
};
const passwordReset = (ix, ctx, data) => write(ctx, ix, data, {kind: 'password_reset', recipient: data.household.account_holder_person_id,
  title: 'Reset your Visitwise password', body: 'We got a request to reset the password of your Visitwise account. Open Visitwise within one hour to choose a new one. If you did not ask for this, you can ignore this message.'});

// ---- reads -----------------------------------------------------------------------------------------------
const view = n => ({id: n.id, kind: n.kind, category: CATEGORY[n.kind], recipient_person_id: n.recipient_person_id, appointment_id: n.appointment_id, title: n.title, body: n.body,
  created_at: n.created_at, read_at: n.read_at ?? null, delivery: n.mail_event_id ? 'email' : 'in_app', mail_event_id: n.mail_event_id});
const unreadCount = data => data.notices.filter(n => !n.read_at).length;
function list(ctx, data, args) {
  if (args.appointment_id) catalog.appointment(catalog.index(data), args.appointment_id);
  const rows = data.notices.filter(n => (!args.appointment_id || n.appointment_id === args.appointment_id) && (!args.kind || n.kind === args.kind) && (!args.unread_only || !n.read_at))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.id < b.id ? 1 : -1));
  return {notices: rows.map(view), unread_count: unreadCount(data)};
}
function markRead(ctx, data, args) {
  if (Boolean(args.notice_ids) === (args.all === true)) fail('invalid_arguments', 'Give notice_ids, or all true.');
  const wanted = args.all ? data.notices : args.notice_ids.map(id => data.notices.find(n => n.id === id) || fail('not_found', 'No notice has the id ' + id + '.'));
  const at = nowIso(ctx, catalog.index(data).tz), fresh = wanted.filter(n => !n.read_at);
  for (const n of fresh) n.read_at = at;
  return {marked: fresh.length, unread_count: unreadCount(data)};
}

// CloudEvents 1.0 + Mail's email payload v1 (urn:pale:email-message:2), as in the proposal's wire example.
function message(data, n) {
  const about = n.appointment_id ? {object_type: 'appointment', object_id: n.appointment_id} : {object_type: 'account', object_id: data.account_id};
  return {
    specversion: '1.0', id: n.mail_event_id, type: 'org.pale.mail.notification.v1',
    source: 'urn:pale:app:' + APP + ':account:' + data.account_id, subject: about.object_id, time: n.created_at,
    datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email', recipient: {kind: 'person_ref', id: n.recipient_person_id},
      source_object: {app_id: APP, account_id: data.account_id, ...about},
      content: {title: n.title, body: {format: 'text/plain', text: n.body}, asset_ids: [],
        deep_link: {app_id: APP, route_id: n.appointment_id ? DEEP_LINK_ROUTE : RESET_ROUTE, object_id: about.object_id}},
      extensions: []
    }
  };
}
function outbound(ctx, data, args) {
  const n = data.notices.find(x => x.id === args.notice_id);
  if (!n) fail('not_found', 'No notice has the id ' + args.notice_id + '.');
  if (!n.mail_event_id) fail('email_off', 'The account turned this kind of email off, so the notice ' + n.id + ' stays in Visitwise.');
  return {notice_id: n.id, message: message(data, n)};
}

module.exports = {booked, rescheduled, cancelled, practiceCancelled, practiceMoved, completed, missed, reminder, planDropped, passwordReset, preferences,
  DEFAULT_PREFERENCES, CATEGORY, view, unreadCount, list, markRead, outbound, message, recipientFor, mailEventId, DEEP_LINK_ROUTE, RESET_ROUTE};
