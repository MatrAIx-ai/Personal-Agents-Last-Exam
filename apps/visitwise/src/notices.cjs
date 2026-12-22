'use strict';
// Notice records and the Mail 1.3.0 wire message built from them. A notice goes to the account holder (the guardian
// for a dependent's visit) by person_id, and never contains the visit reason or intake answers. Writing a notice is a
// local commit only: Infra reads visitwise.notices.outbound and publishes it through Messaging.
const catalog = require('./catalog.cjs');
const {fail, nextId, spokenTime, fnv1a32, APP} = require('./common.cjs');

// The Mail deep link opens the appointments route of the proposal's wire example, with the appointment id.
const DEEP_LINK_ROUTE = 'vw-appointments';

// The CloudEvents id: the notice id plus a digest of its content. Notice ids restart after env.reset, so a different
// notice under a reused id gets a new event id, while a retry of the same notice keeps it (Messaging dedupes by
// source + id).
function mailEventId(n) {
  const digest = fnv1a32([n.appointment_id, n.kind, n.recipient_person_id, n.created_at, n.title, n.body].join('\n'));
  return 'evt-vw-' + n.id + '-' + digest.toString(16).padStart(8, '0');
}

function recipientFor(data, patient) {
  return patient.guardian_person_id || data.household.account_holder_person_id;
}

function bookingNotice(ix, ctx, data, appointment, createdAt) {
  const patient = ix.patients.get(appointment.patient_id), provider = ix.providers.get(appointment.provider_id);
  const practice = ix.practices.get(provider.practice_id), location = ix.locations.get(appointment.location_id);
  const who = patient.person_id === data.household.account_holder_person_id ? 'Your' : patient.first_name + '\'s';
  const where = appointment.visit_type === 'video' ? 'as a video visit' : 'at ' + catalog.addressLine(location);
  const record = {
    id: nextId(data, 'notice'), kind: 'booking_confirmed', recipient_person_id: recipientFor(data, patient),
    appointment_id: appointment.id, title: 'Visit booked with ' + provider.display_name,
    body: who + ' visit with ' + provider.display_name + ' at ' + practice.name + ' is booked for ' + spokenTime(appointment.start) +
      ' PT, ' + where + '. Open Visitwise to see the visit details and the practice\'s cancellation policy.',
    created_at: createdAt, mail_event_id: null
  };
  record.mail_event_id = mailEventId(record);
  data.notices.push(record);
  return record;
}

// A provider's plan change (visitwise.provider.plan_dropped) for one booked visit on or after the change. The event is a
// simulated scenario event that can name a real provider, so the notice speaks in Visitwise's own voice, says it is a
// simulation and attributes nothing to the practice. Like every notice, it names no visit reason or intake answer.
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
const spokenDate = d => MONTH_NAMES[+d.slice(5, 7) - 1] + ' ' + Number(d.slice(8, 10)) + ', ' + d.slice(0, 4);
function planDroppedNotice(ix, data, appointment, {provider, plan, effectiveFrom, createdAt}) {
  const patient = ix.patients.get(appointment.patient_id);
  const who = patient.person_id === data.household.account_holder_person_id ? 'Your' : patient.first_name + '\'s';
  const record = {
    id: nextId(data, 'notice'), kind: 'plan_changed', recipient_person_id: recipientFor(data, patient),
    appointment_id: appointment.id, title: 'Plan change for an upcoming visit',
    body: 'In this simulation, ' + plan.name + ' is no longer in network for ' + provider.display_name + ' from ' +
      spokenDate(effectiveFrom) + '. ' + who + ' visit on ' + spokenTime(appointment.start) + ' PT stays booked; check the ' +
      'coverage before the visit.',
    created_at: createdAt, mail_event_id: null
  };
  record.mail_event_id = mailEventId(record);
  data.notices.push(record);
  return record;
}

function list(ctx, data, args) {
  if (args.appointment_id && !data.appointments.some(a => a.id === args.appointment_id)) fail('not_found', 'No appointment has the id ' + args.appointment_id + '.');
  const rows = data.notices.filter(n => !args.appointment_id || n.appointment_id === args.appointment_id)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.id < b.id ? 1 : -1));
  return {notices: rows.map(n => ({...n}))};
}

// CloudEvents 1.0 + Mail's email payload v1 (urn:pale:email-message:2), as in the proposal's wire example.
function message(data, n) {
  return {
    specversion: '1.0', id: n.mail_event_id, type: 'org.pale.mail.notification.v1',
    source: 'urn:pale:app:' + APP + ':account:' + data.account_id, subject: n.appointment_id, time: n.created_at,
    datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email', recipient: {kind: 'person_ref', id: n.recipient_person_id},
      source_object: {app_id: APP, account_id: data.account_id, object_type: 'appointment', object_id: n.appointment_id},
      content: {title: n.title, body: {format: 'text/plain', text: n.body}, asset_ids: [],
        deep_link: {app_id: APP, route_id: DEEP_LINK_ROUTE, object_id: n.appointment_id}},
      extensions: []
    }
  };
}
function outbound(ctx, data, args) {
  const n = data.notices.find(x => x.id === args.notice_id);
  if (!n) fail('not_found', 'No notice has the id ' + args.notice_id + '.');
  return {notice_id: n.id, message: message(data, n)};
}

module.exports = {bookingNotice, planDroppedNotice, spokenDate, list, outbound, message, recipientFor, mailEventId, DEEP_LINK_ROUTE};
