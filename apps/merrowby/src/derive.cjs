'use strict';
// Derives every time-dependent value from stored records and the current
// virtual time: a document's travel validity and whether it is in hand, an
// application's draft_expired and closed_incomplete states, its estimated
// dates, and whether a deadline, hold or change window is open. Every tool and
// event handler starts here, so a read never writes a status back and graders
// can call the same function. The selection rules that events use are here too.
const rules = require('./rules.cjs');
const time = require('./time.cjs');

const ms = Date.parse;
const TRAVEL = {book:['air', 'land', 'sea'], card:['land', 'sea']};

function derive(data, now) {
  const zone = data.account.time_zone, r = data.rules, today = time.localDate(now, zone), nowMs = ms(now);
  const shipmentsOf = new Map(), remailed = new Set();
  for (const app of data.applications) {
    for (const s of app.shipments) {
      if (!shipmentsOf.has(s.document_id)) shipmentsOf.set(s.document_id, []);
      shipmentsOf.get(s.document_id).push({shipment:s, application:app});
    }
    for (const q of app.remail_requests) remailed.add(q.shipment_id);
  }
  const holdEnds = s => s.status === 'returned_to_agency' ? rules.holdEndsAt(s.returned_at, zone, r) : null;

  const documents = new Map();
  for (const doc of data.documents) {
    const shipments = (shipmentsOf.get(doc.id) || []).map(x => x.shipment).sort((a, b) => ms(a.mailed_at) - ms(b.mailed_at));
    const latest = shipments.at(-1) || null, delivered = shipments.find(s => s.status === 'delivered');
    let inHandFrom = null;
    if (doc.source.kind === 'held') inHandFrom = doc.history[0].at;
    else if (doc.source.kind === 'office') inHandFrom = doc.history[0].at;
    else if (delivered) inHandFrom = delivered.scans.find(x => x.status === 'delivered').scanned_at;
    const hold = latest && !delivered ? holdEnds(latest) : null;
    const unclaimed = hold !== null && nowMs > hold && !remailed.has(latest.id);
    const validity = doc.status.startsWith('reported_') ? 'reported' : doc.status === 'cancelled_by_renewal' ? 'cancelled' :
      unclaimed ? 'cancelled_unclaimed' : today > doc.expires_on ? 'expired' : 'valid';
    documents.set(doc.id, {validity, in_hand:inHandFrom !== null && ms(inHandFrom) <= nowMs, in_hand_from:inHandFrom, valid_for:TRAVEL[doc.kind],
      shipment:latest, delivered:Boolean(delivered), unclaimed, hold_ends_at:hold === null ? null : time.iso(hold, zone),
      hold_open:hold !== null && nowMs <= hold && !remailed.has(latest.id)});
  }

  const applications = new Map();
  for (const app of data.applications) {
    let status = app.status;
    const open = app.corrections.find(c => c.responded_at === null) || null;
    if (status === 'draft' && nowMs > rules.draftExpiresAt(app.saved_at, zone, r)) status = 'draft_expired';
    if (status === 'action_required' && open && nowMs > ms(open.respond_by)) status = 'closed_incomplete';
    const ordered = [...new Set(app.shipments.map(s => s.document_id))];
    const undelivered = ordered.filter(id => !documents.get(id).delivered);
    const allUnclaimed = undelivered.length > 0 && undelivered.every(id => documents.get(id).unclaimed);
    const isOpen = !['discarded', 'completed', 'superseded', 'closed_incomplete'].includes(status) && !(status === 'mailed' && allUnclaimed);
    let estimates = null;
    // Estimates describe a decision still to come, so a closed or expired application has none.
    if (app.channel === 'online' && ['draft', 'submitted', 'in_process', 'action_required'].includes(status)) {
      const upgrade = app.payments.find(p => p.lines.some(l => l.code === 'expedite') && p.kind === 'upgrade');
      estimates = rules.estimate({submitDate:app.submitted_at ? time.localDate(app.submitted_at, zone) : today, service:app.service,
        returnDelivery:app.return_delivery, product:app.product, upgradedOn:upgrade ? time.localDate(upgrade.at, zone) : null,
        corrections:app.corrections, today, zone, rules:r});
    }
    applications.set(app.id, {status, open:isOpen, open_correction:open, respond_open:Boolean(open) && nowMs <= ms(open.respond_by),
      draft_expires_at:app.status === 'draft' ? time.iso(rules.draftExpiresAt(app.saved_at, zone, r), zone) : null, estimates,
      ordered_document_ids:ordered, all_unclaimed:allUnclaimed});
  }

  const appointments = new Map(data.appointments.map(a => [a.id, {change_deadline:time.iso(rules.changeDeadline(a.starts_at, r), zone),
    change_open:a.status === 'booked' && nowMs <= rules.changeDeadline(a.starts_at, r)}]));
  const bookedSlots = new Map(data.appointments.filter(a => a.status === 'booked').map(a => [a.slot_id, a.id]));
  return {now, zone, today, rules:r, documents, applications, appointments, bookedSlots};
}

// The most recently issued document of a kind is the one to renew, whatever its status. A document that was
// returned and never claimed never reached the applicant, so the document it replaced still counts.
function documentToRenew(data, d, kind) {
  return data.documents.filter(x => x.kind === kind && !d.documents.get(x.id).unclaimed).sort((a, b) => a.issued_on < b.issued_on ? -1 : a.issued_on > b.issued_on ? 1 :
    a.history[0].at < b.history[0].at ? -1 : 1).at(-1) || null;
}

// Selection rules of Infra events. Events name no record: the Agent's choices decide which records exist.
function select(list, selector) {
  if (!list.length) return {code:'no_match', selector};
  if (list.length > 1) return {code:'multiple_matches', selector};
  return {record:list[0], selector};
}
const openOnline = (data, d) => select(data.applications.filter(a => a.channel === 'online' && d.applications.get(a.id).open &&
  !['draft', 'draft_expired'].includes(d.applications.get(a.id).status)), 'the open online application');
const openAppointment = data => select(data.appointments.filter(a => a.status === 'booked'), 'the open appointment');
const officeInProcess = data => select(data.applications.filter(a => a.channel === 'office' && a.status === 'in_process'),
  'the office application in process');
function openShipment(data, d, kind) {
  const app = openOnline(data, d).record, selector = 'the ' + kind + ' shipment in transit for the open online application';
  if (!app) return {code:'no_match', selector};
  const found = select(app.shipments.filter(s => s.document_kind === kind && ['in_transit', 'out_for_delivery'].includes(s.status)), selector);
  return found.record ? {...found, application:app} : found;
}

module.exports = {derive, documentToRenew, select, openOnline, openAppointment, officeInProcess, openShipment, TRAVEL};
