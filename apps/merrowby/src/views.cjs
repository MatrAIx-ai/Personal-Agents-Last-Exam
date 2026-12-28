'use strict';
// Read models returned by tools. They hold stored values with the derived ones
// beside them. No view returns stored file bytes.
const {copy} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

const fileMeta = f => ({filename:f.filename, mime_type:f.mime_type, size:f.size, sha256:f.sha256, added_at:f.added_at});
const statusAt = (app, status) => app.status_history.findLast(h => h.status === status)?.at ?? null;

function documentView(data, d, doc) {
  const derived = d.documents.get(doc.id), s = derived.shipment;
  return {id:doc.id, kind:doc.kind, number_last4:doc.number_last4, printed_name:doc.printed_name, issued_on:doc.issued_on, expires_on:doc.expires_on,
    document_status:doc.status, validity:derived.validity, in_hand:derived.in_hand, in_hand_from:derived.in_hand_from, valid_for:[...derived.valid_for],
    card_regions:doc.kind === 'card' ? [...d.rules.card_regions] : [], renewable_online_until:rules.renewalLastDate(doc.issued_on, d.rules),
    source:copy(doc.source), cancelled_at:doc.cancelled_at, cancelled_by_application_id:doc.cancelled_by, report_id:doc.report_id,
    shipment:s ? {id:s.id, status:s.status, carrier:s.carrier, tracking_last4:s.tracking_last4, mailed_at:s.mailed_at, expected_on:s.expected_on} : null,
    hold_ends_at:derived.hold_ends_at};
}

function applicationView(data, d, app) {
  const derived = d.applications.get(app.id), photo = app.photos.at(-1), nameDoc = app.name_documents.at(-1);
  const remailed = new Set(app.remail_requests.map(q => q.shipment_id));
  return {id:app.id, channel:app.channel, product:app.product, service:app.service, return_delivery:app.return_delivery, name_to_print:app.name_to_print,
    mailing_address:copy(app.mailing_address), declarations:copy(app.declarations), departure_on:app.departure_on, visa_needed:app.visa_needed,
    application_status:derived.status, stored_status:app.status, open:derived.open, created_at:app.created_at, saved_at:app.saved_at,
    submitted_at:app.submitted_at, approved_at:statusAt(app, 'approved'), mailed_at:statusAt(app, 'mailed'), completed_at:statusAt(app, 'completed'),
    draft_expires_at:derived.draft_expires_at, renews:copy(app.renews), cancelled_document_ids:[...app.cancelled_document_ids],
    superseded_by:app.superseded_by, office:copy(app.office), fee_lines:copy(app.fee_lines), total_cents:rules.total(app.fee_lines),
    paid_cents:app.payments.reduce((n, p) => n + p.amount_cents, 0),
    payments:app.payments.map(p => ({id:p.id, at:p.at, kind:p.kind, card_id:p.card_id, amount_cents:p.amount_cents, lines:copy(p.lines)})),
    status_history:app.status_history.map(h => ({status:h.status, at:h.at})),
    corrections:app.corrections.map(c => ({id:c.id, item:c.item, reason:c.reason, requested_at:c.requested_at, respond_by:c.respond_by,
      responded_at:c.responded_at, deadline_open:c.responded_at === null && Date.parse(d.now) <= Date.parse(c.respond_by)})),
    photo:photo ? fileMeta(photo) : null, photo_count:app.photos.length,
    name_document:nameDoc ? {kind:nameDoc.kind, issued_on:nameDoc.issued_on, former_name:nameDoc.former_name, new_name:nameDoc.new_name,
      files:nameDoc.files.map(fileMeta), added_at:nameDoc.added_at} : null,
    estimates:derived.estimates ? copy(derived.estimates) : null,
    shipments:app.shipments.map(s => {
      const hold = s.status === 'returned_to_agency' ? rules.holdEndsAt(s.returned_at, d.zone, d.rules) : null;
      return {id:s.id, document_kind:s.document_kind, document_id:s.document_id, carrier:s.carrier, method:s.method, mailed_at:s.mailed_at,
        expected_on:s.expected_on, tracking_last4:s.tracking_last4, status:s.status, remail_of:s.remail_of, returned_at:s.returned_at,
        hold_ends_at:hold === null ? null : time.iso(hold, d.zone), remail_requested:remailed.has(s.id),
        hold_open:hold !== null && Date.parse(d.now) <= hold && !remailed.has(s.id),
        unclaimed:hold !== null && Date.parse(d.now) > hold && !remailed.has(s.id),
        scans:s.scans.map(x => ({status:x.status, scanned_at:x.scanned_at, location:x.location}))};
    }),
    remail_requests:app.remail_requests.map(q => ({shipment_id:q.shipment_id, at:q.at, mailing_address:copy(q.mailing_address)})),
    history:copy(app.history)};
}

function officeView(office) {
  return {id:office.id, name:office.name, street:office.street, town:office.town, state:office.state, postal_code:office.postal_code,
    time_zone:office.time_zone, services:[...office.services], hours:copy(office.hours), map:copy(office.map)};
}
function slotView(slot, office) {
  return {id:slot.id, office_id:slot.office_id, office_name:office.name, starts_at:slot.starts_at, minutes:slot.minutes};
}
function appointmentView(data, d, a) {
  const office = data.offices.find(o => o.id === a.office_id), derived = d.appointments.get(a.id);
  return {id:a.id, office_id:a.office_id, office_name:office.name, slot_id:a.slot_id, starts_at:a.starts_at, minutes:a.minutes,
    departure_on:a.departure_on, destination_country:a.destination_country, visa_needed:a.visa_needed, appointment_status:a.status,
    booked_at:a.booked_at, closed_at:a.closed_at, change_deadline:derived.change_deadline, change_open:derived.change_open,
    outcome:copy(a.outcome), history:copy(a.history)};
}
module.exports = {fileMeta, documentView, applicationView, officeView, slotView, appointmentView};
