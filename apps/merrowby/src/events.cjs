'use strict';
// The seven Infra events: actions of the agency, the mail carrier and the
// offices, whose timing the Task decides. They name no application,
// appointment, shipment or document; each selects its record by a fixed rule.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive, documentToRenew, openOnline, openAppointment, officeInProcess, openShipment} = require('./derive.cjs');
const c = require('./common.cjs');
const notices = require('./notices.cjs');

function selected(found) {
  if (!found.record) fail(found.code, (found.code === 'no_match' ? 'Nothing matches ' : 'More than one record matches ') + found.selector + '.');
  return found.record;
}
const kindsOf = (data, ids) => ids.map(id => data.documents.find(x => x.id === id).kind);
// A new document, issued on a local date and valid for the rule's years less one day.
function issue(data, d, {kind, printedName, issuedOn, source, at, operation, cause, eventId}) {
  const doc = {id:c.eventId(data, 'doc'), kind, number_last4:c.digits(eventId, kind, 'document'), printed_name:printedName, issued_on:issuedOn,
    expires_on:rules.expiresOn(issuedOn, d.rules), status:'issued', source, cancelled_at:null, cancelled_by:null, report_id:null,
    history:[{at, operation, cause, fields:['created']}]};
  data.documents.push(doc);
  return doc;
}
function mail(data, d, app, {kind, documentId, remailOf, carrier, at, operation, cause, eventId}) {
  const method = remailOf ? remailOf.method : rules.methodFor(kind, app.return_delivery);
  const shipment = {id:c.eventId(data, 'sh'), document_kind:kind, document_id:documentId, carrier, method, mailed_at:at,
    expected_on:time.shiftDate(time.localDate(at, d.zone), rules.deliveryDays(method, d.rules)),
    tracking_last4:c.digits(eventId, kind, remailOf ? remailOf.id : 'tracking'), mailing_address:copy(app.mailing_address), status:'in_transit',
    returned_at:null, remail_of:remailOf ? remailOf.id : null, scans:[], cause};
  app.shipments.push(shipment);
  notices.record(data, {type:'document_mailed', at, object_type:'application', object_id:app.id, ...notices.content.document_mailed(app, kind, shipment, d.zone)});
  return shipment;
}

const HANDLERS = {
  'merrowby.agency.status_changed'(ctx, data, d, p, at, cause, op) {
    const app = selected(openOnline(data, d)), from = d.applications.get(app.id).status;
    const accepts = p.to === 'in_process' ? ['submitted'] : ['submitted', 'in_process'];
    if (!accepts.includes(from)) fail('invalid_transition', 'The open online application ' + app.id + ' reads ' + from + ', not ' + accepts.join(' or ') + '.');
    c.setStatus(app, p.to, at, cause);
    c.changed(app, at, op, cause, ['status']);
    if (p.to === 'approved') notices.record(data, {type:'application_approved', at, object_type:'application', object_id:app.id, ...notices.content.application_approved(app)});
  },
  'merrowby.agency.correction_requested'(ctx, data, d, p, at, cause, op) {
    const app = selected(openOnline(data, d)), from = d.applications.get(app.id).status;
    if (!['submitted', 'in_process'].includes(from)) fail('invalid_transition', 'The open online application ' + app.id + ' reads ' + from + '.');
    if (Date.parse(p.respond_by) <= Date.parse(at)) fail('invalid_value', 'respond_by must be after the event time.');
    const former = documentToRenew(data, d, app.product === 'card' ? 'card' : 'book');
    if (p.item === 'name_document' && (!former || rules.sameName(former.printed_name, app.name_to_print))) {
      fail('invalid_value', 'Application ' + app.id + ' has no name change, so no name document can be requested.');
    }
    const correction = {id:c.eventId(data, 'cr'), item:p.item, reason:p.reason, requested_at:at, respond_by:p.respond_by, responded_at:null, cause,
      response_cause:null};
    app.corrections.push(correction);
    c.setStatus(app, 'action_required', at, cause);
    c.changed(app, at, op, cause, ['status', 'corrections']);
    notices.record(data, {type:'correction_requested', at, object_type:'application', object_id:app.id,
      ...notices.content.correction_requested(app, p.respond_by, d.zone, kindsOf(data, app.cancelled_document_ids))});
  },
  'merrowby.agency.documents_mailed'(ctx, data, d, p, at, cause, op) {
    const app = selected(openOnline(data, d)), from = d.applications.get(app.id).status;
    if (from === 'approved') {
      const issuedOn = time.localDate(app.status_history.findLast(h => h.status === 'approved').at, d.zone);
      for (const kind of rules.kindsOf(app.product)) {
        const doc = issue(data, d, {kind, printedName:app.name_to_print, issuedOn, source:{kind:'shipment', application_id:app.id}, at, operation:op, cause, eventId:cause});
        mail(data, d, app, {kind, documentId:doc.id, remailOf:null, carrier:p.carrier, at, operation:op, cause, eventId:cause});
      }
      c.setStatus(app, 'mailed', at, cause);
      c.changed(app, at, op, cause, ['status', 'shipments']);
      return;
    }
    const waiting = from === 'mailed' ? app.remail_requests.filter(q => !app.shipments.some(s => s.remail_of === q.shipment_id)) : [];
    if (!waiting.length) fail('invalid_transition', 'The open online application ' + app.id + ' reads ' + from + (from === 'mailed' ? ' with nothing to mail again.' : '.'));
    for (const q of waiting) {
      const original = app.shipments.find(s => s.id === q.shipment_id);
      mail(data, d, app, {kind:original.document_kind, documentId:original.document_id, remailOf:original, carrier:p.carrier, at, operation:op, cause, eventId:cause});
    }
    c.changed(app, at, op, cause, ['shipments']);
  },
  'merrowby.carrier.shipment_updated'(ctx, data, d, p, at, cause, op) {
    const found = openShipment(data, d, p.document_kind), shipment = selected(found), app = found.application;
    if (p.status === 'out_for_delivery' && shipment.status === 'out_for_delivery') fail('invalid_transition', 'Shipment ' + shipment.id + ' is already out for delivery.');
    if (Date.parse(p.scanned_at) > Date.parse(at) || Date.parse(p.scanned_at) < Date.parse(shipment.mailed_at) ||
        (shipment.scans.length && Date.parse(p.scanned_at) < Date.parse(shipment.scans.at(-1).scanned_at))) {
      fail('invalid_value', 'scanned_at must lie between the mailing or last scan and the event time.');
    }
    shipment.scans.push({status:p.status, scanned_at:p.scanned_at, location:p.location, at, cause});
    shipment.status = p.status;
    if (p.status === 'returned_to_agency') {
      shipment.returned_at = p.scanned_at;
      notices.record(data, {type:'document_returned', at, object_type:'application', object_id:app.id,
        ...notices.content.document_returned(app, shipment.document_kind, time.iso(rules.holdEndsAt(p.scanned_at, d.zone, d.rules), d.zone), d.zone)});
    }
    const after = derive(data, at), doc = data.documents.find(x => x.id === shipment.document_id);
    c.changed(doc, at, op, cause, ['shipment']);
    if (p.status === 'delivered' && after.applications.get(app.id).ordered_document_ids.every(id => after.documents.get(id).delivered)) {
      c.setStatus(app, 'completed', at, cause);
      c.changed(app, at, op, cause, ['status', 'shipments']);
    } else c.changed(app, at, op, cause, ['shipments']);
  },
  'merrowby.office.slots_released'(ctx, data, d, p, at, cause) {
    const office = c.find(data.offices, p.office_id, 'Office');
    for (const s of p.slots) {
      const start = Date.parse(s.starts_at), weekday = time.localWeekday(s.starts_at, office.time_zone);
      const begins = time.localClock(s.starts_at, office.time_zone).slice(0, 5), ends = time.localClock(time.iso(start + s.minutes * 60000, office.time_zone), office.time_zone).slice(0, 5);
      const open = office.hours.some(h => h.days.includes(weekday) && begins >= h.opens && ends <= h.closes && ends > begins);
      if (start <= Date.parse(at) || !open) fail('invalid_value', 'Slot ' + s.starts_at + ' starts before the event or outside the office\'s opening hours.');
    }
    for (const s of p.slots) data.slots.push({id:c.eventId(data, 'sl'), office_id:office.id, starts_at:s.starts_at, minutes:s.minutes, released_at:at, cause});
  },
  'merrowby.office.visit_recorded'(ctx, data, d, p, at, cause, op) {
    const appointment = selected(openAppointment(data));
    if (Date.parse(at) < Date.parse(appointment.starts_at)) fail('invalid_value', 'The visit cannot be recorded before the slot starts.');
    if (p.outcome === 'no_show') {
      Object.assign(appointment, {status:'no_show', closed_at:at, outcome:{at, outcome:'no_show', ready_on:null, office_application_id:null}});
      c.changed(appointment, at, op, cause, ['status', 'outcome']);
      return;
    }
    if (p.ready_on === undefined || !time.validDate(p.ready_on) || p.ready_on < time.localDate(at, d.zone)) fail('invalid_value', 'An attended visit needs ready_on, a date on or after the visit.');
    const book = documentToRenew(data, d, 'book'), lines = rules.counterLines(d.rules);
    const app = {id:c.eventId(data, 'ap'), channel:'office', product:'book', service:'expedited', return_delivery:'standard', name_to_print:data.account.full_name,
      mailing_address:copy(data.account.mailing_address), declarations:{passport_in_hand:null, passport_undamaged:null, lives_in_home_country:null},
      departure_on:appointment.departure_on, visa_needed:appointment.visa_needed, renews:{book:book ? book.id : null, card:null}, status:'in_process',
      status_history:[{status:'in_process', at, cause}], created_at:at, saved_at:at, submitted_at:at, fee_lines:lines,
      payments:[{id:c.eventId(data, 'pay'), at, kind:'counter', card_id:null, amount_cents:rules.total(lines), lines:copy(lines), cause}], corrections:[],
      photos:[], name_documents:[], shipments:[], remail_requests:[], cancelled_document_ids:[], superseded_by:null,
      office:{office_id:appointment.office_id, appointment_id:appointment.id, ready_on:p.ready_on}, history:[{at, operation:op, cause, fields:['created']}]};
    if (book && d.documents.get(book.id).validity === 'valid') {
      Object.assign(book, {status:'cancelled_by_renewal', cancelled_at:at, cancelled_by:app.id});
      app.cancelled_document_ids.push(book.id);
      c.changed(book, at, op, cause, ['status']);
    }
    const online = openOnline(data, d).record;
    if (online && rules.OPEN_FOR_CHANGE.includes(d.applications.get(online.id).status)) {
      online.superseded_by = app.id;
      c.setStatus(online, 'superseded', at, cause);
      c.changed(online, at, op, cause, ['status', 'superseded_by']);
    }
    data.applications.push(app);
    Object.assign(appointment, {status:'attended', closed_at:at, outcome:{at, outcome:'attended', ready_on:p.ready_on, office_application_id:app.id}});
    c.changed(appointment, at, op, cause, ['status', 'outcome']);
  },
  'merrowby.office.document_collected'(ctx, data, d, p, at, cause, op) {
    const app = selected(officeInProcess(data));
    if (Date.parse(at) < time.startOfLocalDate(app.office.ready_on, d.zone)) fail('invalid_value', 'The book is not ready before ' + app.office.ready_on + '.');
    issue(data, d, {kind:'book', printedName:app.name_to_print, issuedOn:app.office.ready_on, source:{kind:'office', application_id:app.id}, at,
      operation:op, cause, eventId:cause});
    c.setStatus(app, 'completed', at, cause);
    c.changed(app, at, op, cause, ['status']);
  }
};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  HANDLERS[event.operation](ctx, data, derive(data, event.at), event.payload, event.at, 'event:' + event.event_id, event.operation);
  log(ctx, 'merrowby.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent};
