'use strict';
// Record consistency for seeds and for the data after every commit. Core runs
// the seed schema first; these checks cover what a schema cannot express. Data
// kept by a run is therefore always itself a loadable seed.
const {fail} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive, openOnline, openAppointment, officeInProcess} = require('./derive.cjs');
const {noticeId} = require('./notices.cjs');

const ms = Date.parse;
const TOOL_KINDS = ['ap', 'apt', 'rp', 'pay'], EVENT_KINDS = ['ap', 'pay', 'cr', 'sh', 'doc', 'sl'];

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const now = ms(ctx.virtual_now), zone = data.account.time_zone, r = data.rules;
  const past = (at, what) => { if (ms(at) > now) bad(what + ' lies after the current time.'); };
  const ordered = (earlier, later, what) => { if (ms(earlier) > ms(later)) bad(what + ' has times out of order.'); };
  const unique = (list, what) => { if (new Set(list.map(x => x.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); };
  function history(list, where) {
    list.forEach((h, i) => { past(h.at, where + ' history'); if (i) ordered(list[i - 1].at, h.at, where + ' history'); });
  }

  // Account, binding and rules.
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  if (!people.has(data.owner_person_id) || !ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
      a.owner_person_id === data.owner_person_id)) bad('The account and its owner must be in the binding.');
  if (!time.validZone(zone)) bad('Unknown IANA time zone ' + zone + '.');
  if (!time.validDate(data.account.date_of_birth) || data.account.date_of_birth > time.localDate(ctx.virtual_now, zone)) bad('The date of birth must be a past calendar date.');
  if (rules.addressProblem(data.account.mailing_address, r, false)) bad('The mailing address on file is incomplete.');
  unique(data.account.cards, 'payment card');
  history(data.account.history, 'Account');
  if (r.photo.min_bytes > r.photo.max_bytes || r.online_renewal.max_years_since_issue < 1 || r.urgent.days > r.urgent.visa_days) bad('Rule values are out of order.');

  // Offices and slots.
  unique(data.offices, 'office');
  for (const o of data.offices) {
    if (!time.validZone(o.time_zone) || o.hours.some(h => h.opens >= h.closes)) bad('Office ' + o.id + ' has an invalid zone or opening hours.');
  }
  unique(data.slots, 'slot');
  for (const s of data.slots) {
    const office = data.offices.find(o => o.id === s.office_id);
    if (!office) bad('Slot ' + s.id + ' names a missing office.');
    const weekday = time.localWeekday(s.starts_at, office.time_zone), begins = time.localClock(s.starts_at, office.time_zone).slice(0, 5);
    const ends = time.localClock(time.iso(ms(s.starts_at) + s.minutes * 60000, office.time_zone), office.time_zone).slice(0, 5);
    if (!office.hours.some(h => h.days.includes(weekday) && begins >= h.opens && ends <= h.closes && ends > begins)) bad('Slot ' + s.id + ' lies outside opening hours.');
    past(s.released_at, 'Slot ' + s.id);
    ordered(s.released_at, s.starts_at, 'Slot ' + s.id);
  }

  // Documents.
  unique(data.documents, 'document');
  const apps = new Map(data.applications.map(a => [a.id, a])), reports = new Map(data.reports.map(x => [x.id, x]));
  for (const doc of data.documents) {
    const where = 'Document ' + doc.id;
    if (!time.validDate(doc.issued_on) || doc.expires_on !== rules.expiresOn(doc.issued_on, r)) bad(where + ' must expire ' + r.validity_years + ' years less one day after issue.');
    if (doc.issued_on > time.localDate(ctx.virtual_now, zone)) bad(where + ' is issued in the future.');
    history(doc.history, where);
    if ((doc.cancelled_at === null) !== (doc.cancelled_by === null)) bad(where + ' has a cancellation time without its cause, or the reverse.');
    if (doc.status === 'cancelled_by_renewal' && doc.cancelled_by === null) bad(where + ' is cancelled with no corresponding submission or visit.');
    if (doc.cancelled_by !== null) {
      const app = apps.get(doc.cancelled_by);
      if (!app || !app.cancelled_document_ids.includes(doc.id) || ms(app.submitted_at ?? app.created_at) !== ms(doc.cancelled_at)) {
        bad(where + ' is cancelled with no corresponding submission or visit.');
      }
    }
    if (doc.status.startsWith('reported_') !== (doc.report_id !== null)) bad(where + ' has a report without the reported status, or the reverse.');
    if (doc.report_id !== null) {
      const report = reports.get(doc.report_id);
      if (!report || report.document_id !== doc.id || 'reported_' + report.kind !== doc.status) bad(where + ' does not match its report.');
    }
    if ((doc.source.kind === 'held') !== (doc.source.application_id === null)) bad(where + ' has an inconsistent source.');
    if (doc.source.kind === 'shipment' && !apps.get(doc.source.application_id)?.shipments.some(s => s.document_id === doc.id)) bad(where + ' has no shipment.');
    if (doc.source.kind === 'office') {
      const app = apps.get(doc.source.application_id);
      if (!app || app.channel !== 'office' || app.status !== 'completed' || app.office.ready_on !== doc.issued_on) bad(where + ' does not match its office application.');
    }
  }

  // Applications.
  unique(data.applications, 'application');
  unique(data.applications.flatMap(a => a.corrections), 'correction');
  unique(data.applications.flatMap(a => a.shipments), 'shipment');
  unique(data.applications.flatMap(a => a.payments), 'payment');
  for (const app of data.applications) {
    const where = 'Application ' + app.id, h = app.status_history, office = app.channel === 'office';
    const next = office ? rules.OFFICE_NEXT : rules.NEXT;
    if (h[0].status !== (office ? 'in_process' : 'draft') || h.at(-1).status !== app.status || ms(h[0].at) !== ms(app.created_at)) bad(where + ' has an inconsistent status history.');
    for (let i = 1; i < h.length; i++) if (!next[h[i - 1].status]?.includes(h[i].status)) bad(where + ' moves from ' + h[i - 1].status + ' to ' + h[i].status + '.');
    history(h, where + ' status');
    history(app.history, where);
    ordered(app.created_at, app.saved_at, where);
    past(app.saved_at, where);
    if (app.product === 'card' && app.return_delivery === 'fast') bad(where + ' has fast return for a card alone.');
    const submitted = h.some(x => x.status === 'submitted') || office;
    if (submitted !== (app.submitted_at !== null) || (app.submitted_at !== null && !office && ms(app.submitted_at) !== ms(h.find(x => x.status === 'submitted').at))) {
      bad(where + ' has a submission time that disagrees with its status history.');
    }
    const lines = office ? rules.counterLines(r) : submitted ? rules.feeLines(app.product, app.service, app.return_delivery, r) : [];
    if (JSON.stringify(app.fee_lines) !== JSON.stringify(lines)) bad(where + ' has fee lines that differ from the rules.');
    if (app.payments.reduce((n, p) => n + p.amount_cents, 0) !== rules.total(lines) || app.payments.some(p => rules.total(p.lines) !== p.amount_cents)) {
      bad(where + ' has payments that do not add up to its fees.');
    }
    for (const p of app.payments) {
      past(p.at, where + ' payment');
      if (p.card_id !== null && !data.account.cards.some(x => x.id === p.card_id)) bad(where + ' was paid with a missing card.');
    }
    if (submitted && !office && !app.photos.length) bad(where + ' was submitted without a photo.');
    for (const f of [...app.photos, ...app.name_documents.flatMap(n => n.files)]) past(f.added_at, where + ' file');
    // Corrections.
    const open = app.corrections.filter(x => x.responded_at === null);
    // A visit may supersede an application that was waiting on a correction; that correction stays unanswered.
    if (open.length > 1 || (app.status === 'action_required' && open.length !== 1) || (!['action_required', 'superseded'].includes(app.status) && open.length)) {
      bad(where + ' needs exactly one open correction while it reads action_required, and none otherwise.');
    }
    for (const x of app.corrections) {
      if (ms(x.respond_by) <= ms(x.requested_at) || (app.submitted_at && ms(x.requested_at) < ms(app.submitted_at))) bad(where + ' correction ' + x.id + ' has dates out of order.');
      if (x.responded_at !== null && (ms(x.responded_at) < ms(x.requested_at) || ms(x.responded_at) > ms(x.respond_by))) bad(where + ' correction ' + x.id + ' was answered outside its window.');
      past(x.requested_at, where + ' correction');
    }
    // Shipments and requests to mail again.
    const kinds = rules.kindsOf(app.product);
    if (app.shipments.length && !['mailed', 'completed'].includes(app.status)) bad(where + ' has shipments before it was mailed.');
    for (const s of app.shipments) {
      const doc = data.documents.find(x => x.id === s.document_id), sw = where + ' shipment ' + s.id;
      if (!kinds.includes(s.document_kind)) bad(where + ' has a shipment for a product that was not ordered.');
      if (!doc || doc.kind !== s.document_kind || doc.source.application_id !== app.id) bad(sw + ' names a wrong document.');
      if (s.expected_on !== time.shiftDate(time.localDate(s.mailed_at, zone), rules.deliveryDays(s.method, r))) bad(sw + ' has a wrong expected date.');
      past(s.mailed_at, sw);
      s.scans.forEach((x, i) => { ordered(i ? s.scans[i - 1].scanned_at : s.mailed_at, x.scanned_at, sw); ordered(x.scanned_at, x.at, sw); past(x.at, sw); });
      if (s.status !== (s.scans.at(-1)?.status ?? 'in_transit') || s.scans.slice(0, -1).some(x => x.status !== 'out_for_delivery')) bad(sw + ' disagrees with its scans.');
      if ((s.status === 'returned_to_agency') !== (s.returned_at !== null) || (s.returned_at && ms(s.returned_at) !== ms(s.scans.at(-1).scanned_at))) bad(sw + ' has a wrong return time.');
      if (s.remail_of !== null && !app.remail_requests.some(q => q.shipment_id === s.remail_of)) bad(sw + ' mails again with no request.');
    }
    for (const kind of kinds) if (!office && ['mailed', 'completed'].includes(app.status) && !app.shipments.some(s => s.document_kind === kind)) bad(where + ' was mailed without its ' + kind + '.');
    if (app.status === 'completed' && !office && kinds.some(k => !app.shipments.some(s => s.document_kind === k && s.status === 'delivered'))) bad(where + ' is completed before every document was delivered.');
    for (const q of app.remail_requests) {
      const s = app.shipments.find(x => x.id === q.shipment_id);
      if (!s || s.status !== 'returned_to_agency' || ms(q.at) < ms(s.returned_at) || ms(q.at) > rules.holdEndsAt(s.returned_at, zone, r)) bad(where + ' has a request to mail again outside a hold.');
      past(q.at, where + ' request to mail again');
    }
    if (new Set(app.remail_requests.map(q => q.shipment_id)).size !== app.remail_requests.length) bad(where + ' asks twice to mail one shipment again.');
    if ((app.status === 'superseded') !== (app.superseded_by !== null) || (app.superseded_by && apps.get(app.superseded_by)?.channel !== 'office')) bad(where + ' has an inconsistent supersession.');
    for (const id of app.cancelled_document_ids) if (data.documents.find(x => x.id === id)?.cancelled_by !== app.id) bad(where + ' lists a document it did not cancel.');
    if (office !== (app.office !== null)) bad(where + ' has office details that disagree with its channel.');
    if (office) {
      const a = data.appointments.find(x => x.id === app.office.appointment_id);
      if (!data.offices.some(o => o.id === app.office.office_id) || a?.outcome?.office_application_id !== app.id) bad(where + ' does not match its visit.');
    }
  }

  // Appointments and reports.
  unique(data.appointments, 'appointment');
  for (const a of data.appointments) {
    const slot = data.slots.find(s => s.id === a.slot_id), where = 'Appointment ' + a.id;
    if (!slot || slot.office_id !== a.office_id || slot.starts_at !== a.starts_at || slot.minutes !== a.minutes) bad(where + ' does not match its slot.');
    if ((a.status === 'booked') !== (a.closed_at === null) || ['attended', 'no_show'].includes(a.status) !== (a.outcome !== null)) bad(where + ' has an inconsistent status.');
    past(a.booked_at, where);
    history(a.history, where);
    if (a.outcome && a.outcome.outcome !== a.status) bad(where + ' has an outcome that differs from its status.');
  }
  const booked = data.appointments.filter(a => a.status === 'booked').map(a => a.slot_id);
  if (new Set(booked).size !== booked.length) bad('A slot is booked twice.');
  unique(data.reports, 'report');
  for (const x of data.reports) {
    if (data.documents.find(doc => doc.id === x.document_id)?.report_id !== x.id) bad('Report ' + x.id + ' does not match its document.');
    past(x.reported_at, 'Report ' + x.id);
  }
  unique(data.notices, 'notice');
  for (const n of data.notices) {
    if (n.id !== noticeId(n)) bad('Notice ' + n.id + ' does not match its content.');
    past(n.at, 'Notice ' + n.id);
  }

  // Open records: events rely on these limits to find their record.
  const d = derive(data, ctx.virtual_now);
  if (data.applications.filter(a => a.channel === 'online' && d.applications.get(a.id).open).length > 1) bad('An account has at most one open online application.');
  if (openOnline(data, d).code === 'multiple_matches' || openAppointment(data).code === 'multiple_matches' || officeInProcess(data).code === 'multiple_matches') {
    bad('A seed holds at most one open appointment and one office application in process.');
  }

  // IDs that tools and events create come from these counters, so a counter may not lag behind.
  const ids = [...data.applications, ...data.applications.flatMap(a => [...a.corrections, ...a.shipments, ...a.payments]), ...data.appointments,
    ...data.reports, ...data.documents, ...data.slots].map(x => x.id);
  for (const id of ids) {
    const m = /^([a-z]+)-(e?)([0-9]+)$/.exec(id);
    if (!m) continue;
    const list = m[2] ? data.counters.event : data.counters.tool;
    if ((m[2] ? EVENT_KINDS : TOOL_KINDS).includes(m[1]) && Number(m[3]) > list[m[1]]) bad('Counter ' + m[1] + ' is behind ID ' + id + '.');
  }
}

const records = data => [...data.applications, ...data.documents, ...data.appointments];
const objects = data => records(data).map(x => x.id);
// Stored photos and name documents belong to their application; Core grants access through that parent.
function assetReferences(data) {
  return data.applications.flatMap(a => [...a.photos, ...a.name_documents.flatMap(n => n.files)].filter(f => f.asset_id !== null)
    .map(f => ({asset_id:f.asset_id, object_id:a.id, object_type:'application'})));
}
module.exports = {validateSeed, records, objects, references:() => [], assetReferences};
