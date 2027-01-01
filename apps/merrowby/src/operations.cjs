'use strict';
// The 23 Agent tools. Every handler starts from derive(), so the statuses it
// checks are the ones a read would show at the same virtual time.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive, documentToRenew, officeInProcess} = require('./derive.cjs');
const eligibility = require('./eligibility.cjs');
const c = require('./common.cjs');
const v = require('./views.cjs');
const notices = require('./notices.cjs');
const {statements} = require('./rule-text.cjs');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function card(data, d, id) {
  const found = c.find(data.account.cards, id, 'Payment card');
  // A card is valid through the end of its expiry month.
  if (found.expires < d.today.slice(0, 7)) fail('card_expired', 'Payment card ' + id + ' expired at the end of ' + found.expires + '.');
  return found;
}
function onlineApp(data, id) {
  const app = c.find(data.applications, id, 'Application');
  if (app.channel !== 'online') fail('application_closed', 'Office applications are handled at the office and cannot be changed here.');
  return app;
}
function needDraft(d, app) {
  const status = d.applications.get(app.id).status;
  if (status === 'draft_expired') fail('draft_expired', 'Application ' + app.id + ' was not saved for ' + d.rules.draft_expiry_days + ' days and can only be discarded.');
  if (status !== 'draft') fail('application_closed', 'Application ' + app.id + ' is no longer a draft.');
}
function checkAddress(address, d, homeOnly) {
  const problem = rules.addressProblem(address, d.rules, homeOnly);
  if (problem) fail('invalid_address', problem);
}
function checkDate(date, what) {
  if (!time.validDate(date)) fail('invalid_value', what + ' must be a calendar date.');
}
function eligibilityOf(data, d, app) {
  return eligibility.check(data, d, {product:app.product, service:app.service, return_delivery:app.return_delivery, declarations:app.declarations,
    departure_on:app.departure_on, visa_needed:app.visa_needed, address:app.mailing_address});
}
// The name on the document being renewed: the book's when a book is ordered, otherwise the card's.
function renewedName(data, d, app) {
  const doc = documentToRenew(data, d, app.product === 'card' ? 'card' : 'book');
  return doc ? doc.printed_name : null;
}
// An open correction of this item whose deadline has not passed, or null when the call should edit a draft.
function correctionFor(d, app, item) {
  const derived = d.applications.get(app.id);
  if (derived.status === 'closed_incomplete') fail('respond_closed', 'The deadline to respond passed, so application ' + app.id + ' is closed incomplete.');
  if (app.status === 'action_required') {
    if (derived.open_correction.item !== item) fail('application_closed', 'The agency asked for a new ' + derived.open_correction.item.replace('_', ' ') + ', not this item.');
    return derived.open_correction;
  }
  needDraft(d, app);
  return null;
}
function answer(app, correction, now, operation, cause) {
  Object.assign(correction, {responded_at:now, response_cause:cause});
  c.setStatus(app, 'in_process', now, cause);
  c.changed(app, now, operation, cause, ['corrections', 'status']);
}
// Shared by book and reschedule: the slot must be open, urgent for the departure and before it.
function checkSlot(data, d, slot, departureOn, visaNeeded) {
  if (d.bookedSlots.has(slot.id) || Date.parse(slot.starts_at) <= Date.parse(d.now)) fail('slot_taken', 'Slot ' + slot.id + ' is booked or has started.');
  if (!rules.isUrgent(d.today, departureOn, visaNeeded, d.rules)) {
    fail('not_urgent', 'An urgent appointment for this departure can be booked from ' + rules.bookableFrom(departureOn, visaNeeded, d.rules) + '.');
  }
  const office = data.offices.find(o => o.id === slot.office_id);
  if (Date.parse(slot.starts_at) >= time.startOfLocalDate(departureOn, office.time_zone)) fail('slot_after_departure', 'The slot must start before the departure date.');
}

const READS = {
  'merrowby.account.get'(ctx, data, d) {
    const a = data.account;
    return {account:{account_id:data.account_id, person_id:data.owner_person_id, full_name:a.full_name, date_of_birth:a.date_of_birth,
      time_zone:a.time_zone, mailing_address:copy(a.mailing_address), contact_email:a.contact_email,
      cards:a.cards.map(x => ({id:x.id, label:x.label, masked_number:x.masked_number, expires:x.expires, expired:x.expires < d.today.slice(0, 7)}))},
      now:ctx.virtual_now};
  },
  'merrowby.rules.get'(ctx, data, d) {
    return {time_zone:d.zone, rules:copy(d.rules), statements:statements(d.rules, d.zone)};
  },
  'merrowby.documents.list'(ctx, data, d) {
    return {documents:data.documents.map(doc => v.documentView(data, d, doc))};
  },
  'merrowby.eligibility.check'(ctx, data, d, args) {
    if (args.departure_on !== null) {
      checkDate(args.departure_on, 'departure_on');
      if (args.departure_on < d.today) fail('invalid_value', 'The departure date is in the past.');
    }
    if (args.mailing_address !== undefined) checkAddress(args.mailing_address, d, false);
    return eligibility.check(data, d, {...args, address:args.mailing_address ?? data.account.mailing_address});
  },
  'merrowby.applications.list'(ctx, data, d) {
    return {applications:data.applications.map(app => v.applicationView(data, d, app))};
  },
  'merrowby.application.get'(ctx, data, d, args) {
    return {application:v.applicationView(data, d, c.find(data.applications, args.id, 'Application'))};
  },
  'merrowby.offices.list'(ctx, data) {
    return {offices:data.offices.map(v.officeView)};
  },
  'merrowby.slots.search'(ctx, data, d, args) {
    const office = c.find(data.offices, args.office_id, 'Office');
    checkDate(args.from, 'from');
    checkDate(args.to, 'to');
    const span = time.daysBetween(args.from, args.to);
    if (span < 0 || span > 30) fail('invalid_value', 'The range runs forward and covers at most 31 days.');
    const slots = data.slots.filter(s => s.office_id === office.id && !d.bookedSlots.has(s.id) && Date.parse(s.starts_at) > Date.parse(d.now) &&
      time.localDate(s.starts_at, office.time_zone) >= args.from && time.localDate(s.starts_at, office.time_zone) <= args.to)
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    return {office_id:office.id, from:args.from, to:args.to, slots:slots.map(s => v.slotView(s, office))};
  },
  'merrowby.appointments.list'(ctx, data, d) {
    return {appointments:data.appointments.map(a => v.appointmentView(data, d, a))};
  },
  'merrowby.outbound'(ctx, data, d, args) {
    let list = data.notices;
    if (args.after !== undefined) {
      const index = list.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist.');
      list = list.slice(index + 1);
    }
    return {notices:list.map(n => notices.cloudEvent(data, n))};
  }
};

const WRITES = {
  'merrowby.application.start'(ctx, data, d, args, cause, op) {
    const open = data.applications.find(a => a.channel === 'online' && d.applications.get(a.id).open);
    if (open) fail('application_exists', 'Application ' + open.id + ' is still open. Discard or finish it first.');
    const tests = eligibility.documentTests(data, d, args.product);
    if (tests.failed.length) fail('not_eligible', tests.failed.map(f => f.code + ': ' + f.message).join(' '));
    const now = ctx.virtual_now, a = data.account;
    const app = {id:c.toolId(data, 'ap'), channel:'online', product:args.product, service:'routine', return_delivery:'standard', name_to_print:a.full_name,
      mailing_address:copy(a.mailing_address), declarations:{passport_in_hand:null, passport_undamaged:null, lives_in_home_country:null},
      departure_on:null, visa_needed:false, renews:{book:tests.kinds.book?.document_id ?? null, card:tests.kinds.card?.document_id ?? null},
      status:'draft', status_history:[{status:'draft', at:now, cause}], created_at:now, saved_at:now, submitted_at:null, fee_lines:[], payments:[],
      corrections:[], photos:[], name_documents:[], shipments:[], remail_requests:[], cancelled_document_ids:[], superseded_by:null, office:null,
      history:[{at:now, operation:op, cause, fields:['created']}]};
    data.applications.push(app);
    return {id:app.id, application_status:'draft'};
  },
  'merrowby.application.update'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), p = args.patch;
    needDraft(d, app);
    const fields = Object.keys(p);
    if (!fields.length) fail('invalid_value', 'The patch changes nothing.');
    if (p.mailing_address !== undefined) checkAddress(p.mailing_address, d, true);
    if (p.name_to_print !== undefined && !p.name_to_print.trim()) fail('invalid_value', 'The name to print cannot be empty.');
    if (p.departure_on !== undefined && p.departure_on !== null) {
      checkDate(p.departure_on, 'departure_on');
      if (p.departure_on < d.today) fail('invalid_value', 'The departure date is in the past.');
    }
    for (const key of ['product', 'service', 'return_delivery', 'departure_on', 'visa_needed']) if (p[key] !== undefined) app[key] = p[key];
    if (p.name_to_print !== undefined) app.name_to_print = p.name_to_print.trim().replace(/\s+/g, ' ');
    if (p.mailing_address !== undefined) app.mailing_address = copy(p.mailing_address);
    if (p.declarations !== undefined) Object.assign(app.declarations, p.declarations);
    if (app.product === 'card' && app.return_delivery === 'fast') fail('not_available', 'Fast return delivery applies to a book only.');
    app.saved_at = ctx.virtual_now;
    c.changed(app, ctx.virtual_now, op, cause, fields);
    return {id:app.id, application_status:'draft', saved_at:app.saved_at};
  },
  'merrowby.application.photo.set'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), correction = correctionFor(d, app, 'photo');
    const problem = rules.photoProblem(args.file, d.rules);
    if (problem) fail('photo_invalid', problem);
    app.photos.push(...c.storeFiles(ctx, 'application', app.id, [args.file], ctx.virtual_now, cause));
    if (correction) answer(app, correction, ctx.virtual_now, op, cause);
    else { app.saved_at = ctx.virtual_now; c.changed(app, ctx.virtual_now, op, cause, ['photos']); }
    return {id:app.id, application_status:app.status, photo:v.fileMeta(app.photos.at(-1)), answered_correction_id:correction?.id ?? null};
  },
  'merrowby.application.name_document.set'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), correction = correctionFor(d, app, 'name_document'), nd = d.rules.name_document;
    if (!nd.kinds.includes(args.kind)) fail('name_change_not_supported', 'A name change needs a ' + nd.kinds.join(', ') + '.');
    checkDate(args.issued_on, 'issued_on');
    if (args.issued_on > d.today) fail('invalid_value', 'The issue date of the name document is after today.');
    if (args.files.length > nd.max_files || args.files.some(f => !nd.mime_types.includes(f.mime_type))) {
      fail('invalid_value', `A name document has 1 to ${nd.max_files} files of type ${nd.mime_types.join(' or ')}.`);
    }
    if (rules.sameName(args.former_name, args.new_name)) fail('invalid_value', 'A name document shows a change of name.');
    const former = renewedName(data, d, app);
    if (!rules.sameName(args.former_name, former) || !rules.sameName(args.new_name, app.name_to_print)) {
      fail('name_document_mismatch', 'The former name must match the name on the document being renewed, and the new name the name to print.');
    }
    const files = c.storeFiles(ctx, 'application', app.id, args.files, ctx.virtual_now, cause);
    app.name_documents.push({kind:args.kind, issued_on:args.issued_on, former_name:args.former_name, new_name:args.new_name, files,
      added_at:ctx.virtual_now, cause});
    if (correction) answer(app, correction, ctx.virtual_now, op, cause);
    else { app.saved_at = ctx.virtual_now; c.changed(app, ctx.virtual_now, op, cause, ['name_documents']); }
    return {id:app.id, application_status:app.status, file_count:files.length, answered_correction_id:correction?.id ?? null};
  },
  'merrowby.application.submit'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), now = ctx.virtual_now;
    needDraft(d, app);
    const check = eligibilityOf(data, d, app);
    if (!check.eligible) fail('not_eligible', check.failed.map(f => f.code + ': ' + f.message).join(' '));
    if (!app.photos.length) fail('photo_missing', 'Attach a photo before submitting.');
    const former = renewedName(data, d, app);
    if (former !== null && !rules.sameName(former, app.name_to_print)) {
      const doc = app.name_documents.at(-1);
      if (!doc) fail('name_document_missing', 'The name to print differs from the name on the passport, so a name document is needed.');
      if (!rules.sameName(doc.former_name, former) || !rules.sameName(doc.new_name, app.name_to_print)) {
        fail('name_document_mismatch', 'The name document does not show a change from the name on the passport to the name to print.');
      }
    }
    if (args.acknowledge_cancellation !== true) {
      fail('acknowledgement_required', 'Submitting cancels ' + (check.cancels_document_ids.join(' and ') || 'no document') + ' for travel at once. Set acknowledge_cancellation to true.');
    }
    card(data, d, args.card_id);
    if (args.confirm_fee_cents !== check.total_cents) fail('fee_mismatch', 'The fee is ' + rules.dollars(check.total_cents) + ' (' + check.total_cents + ' cents).');
    for (const id of check.cancels_document_ids) {
      const doc = data.documents.find(x => x.id === id);
      Object.assign(doc, {status:'cancelled_by_renewal', cancelled_at:now, cancelled_by:app.id});
      c.changed(doc, now, op, cause, ['status']);
    }
    const payment = {id:c.toolId(data, 'pay'), at:now, kind:'submission', card_id:args.card_id, amount_cents:check.total_cents, lines:copy(check.fee_lines), cause};
    Object.assign(app, {renews:copy(check.renews), fee_lines:copy(check.fee_lines), submitted_at:now, cancelled_document_ids:[...check.cancels_document_ids]});
    app.payments.push(payment);
    c.setStatus(app, 'submitted', now, cause);
    c.changed(app, now, op, cause, ['status', 'fee_lines', 'payments', 'renews']);
    const kinds = check.cancels_document_ids.map(id => data.documents.find(x => x.id === id).kind);
    notices.record(data, {type:'renewal_submitted', at:now, object_type:'application', object_id:app.id, ...notices.content.renewal_submitted(app, kinds, check.total_cents)});
    return {id:app.id, application_status:'submitted', submitted_at:now, payment_id:payment.id, total_cents:check.total_cents,
      cancelled_document_ids:[...check.cancels_document_ids], ...derive(data, now).applications.get(app.id).estimates};
  },
  'merrowby.application.discard'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id);
    if (app.status !== 'draft') fail('application_closed', 'Only a draft can be discarded.');
    c.setStatus(app, 'discarded', ctx.virtual_now, cause);
    c.changed(app, ctx.virtual_now, op, cause, ['status']);
    return {id:app.id, application_status:'discarded'};
  },
  'merrowby.application.upgrade'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), status = d.applications.get(app.id).status, now = ctx.virtual_now;
    if (['approved', 'mailed', 'completed'].includes(status)) fail('too_late_to_change', 'Application ' + app.id + ' is already approved.');
    if (!rules.OPEN_FOR_CHANGE.includes(status)) fail('application_closed', 'Only a submitted application can be upgraded.');
    if (!args.expedite && !args.fast_return) fail('invalid_value', 'Choose expedite, fast_return or both.');
    if (args.expedite && app.service === 'expedited') fail('already_expedited', 'Application ' + app.id + ' already has expedited service.');
    if (args.fast_return && app.product === 'card') fail('not_available', 'Fast return delivery applies to a book only.');
    if (args.fast_return && app.return_delivery === 'fast') fail('already_fast_return', 'Application ' + app.id + ' already has fast return delivery.');
    const lines = rules.upgradeLines(Boolean(args.expedite), Boolean(args.fast_return), d.rules), amount = rules.total(lines);
    card(data, d, args.card_id);
    if (args.confirm_fee_cents !== amount) fail('fee_mismatch', 'The upgrade costs ' + rules.dollars(amount) + ' (' + amount + ' cents).');
    if (args.expedite) app.service = 'expedited';
    if (args.fast_return) app.return_delivery = 'fast';
    app.fee_lines = rules.feeLines(app.product, app.service, app.return_delivery, d.rules);
    const payment = {id:c.toolId(data, 'pay'), at:now, kind:'upgrade', card_id:args.card_id, amount_cents:amount, lines:copy(lines), cause};
    app.payments.push(payment);
    c.changed(app, now, op, cause, ['service', 'return_delivery', 'fee_lines', 'payments'].filter(f => f !== 'service' || args.expedite)
      .filter(f => f !== 'return_delivery' || args.fast_return));
    notices.record(data, {type:'service_upgraded', at:now, object_type:'application', object_id:app.id, ...notices.content.service_upgraded(app, lines, amount)});
    return {id:app.id, service:app.service, return_delivery:app.return_delivery, payment_id:payment.id, amount_cents:amount,
      ...derive(data, now).applications.get(app.id).estimates};
  },
  'merrowby.application.update_address'(ctx, data, d, args, cause, op) {
    const app = onlineApp(data, args.id), status = d.applications.get(app.id).status, now = ctx.virtual_now;
    checkAddress(args.mailing_address, d, true);
    let remail = [];
    if (rules.OPEN_FOR_CHANGE.includes(status)) {
      // A submitted application's address can change until approval.
    } else if (status === 'mailed') {
      const returned = app.shipments.filter(s => s.status === 'returned_to_agency' && !app.remail_requests.some(q => q.shipment_id === s.id));
      remail = returned.filter(s => Date.parse(now) <= rules.holdEndsAt(s.returned_at, d.zone, d.rules));
      if (!remail.length) {
        if (returned.length) fail('remail_window_closed', 'The hold on the returned document ended, so it can no longer be mailed again.');
        fail('address_locked', 'Application ' + app.id + ' is approved; its address can no longer change.');
      }
    } else if (['approved', 'completed'].includes(status)) fail('address_locked', 'Application ' + app.id + ' is approved; its address can no longer change.');
    else fail('application_closed', status === 'draft' || status === 'draft_expired' ? 'Change a draft\'s address with merrowby.application.update.' :
      'Application ' + app.id + ' is closed.');
    app.mailing_address = copy(args.mailing_address);
    for (const s of remail) app.remail_requests.push({shipment_id:s.id, at:now, mailing_address:copy(args.mailing_address), cause});
    c.changed(app, now, op, cause, remail.length ? ['mailing_address', 'remail_requests'] : ['mailing_address']);
    return {id:app.id, mailing_address:copy(app.mailing_address), remail_shipment_ids:remail.map(s => s.id)};
  },
  'merrowby.profile.update'(ctx, data, d, args, cause, op) {
    const p = args.patch, fields = Object.keys(p), a = data.account;
    if (!fields.length) fail('invalid_value', 'The patch changes nothing.');
    if (p.mailing_address !== undefined) checkAddress(p.mailing_address, d, false);
    if (p.contact_email !== undefined && !EMAIL.test(p.contact_email)) fail('invalid_value', 'The contact email is not a valid address.');
    if (p.mailing_address !== undefined) a.mailing_address = copy(p.mailing_address);
    if (p.contact_email !== undefined) a.contact_email = p.contact_email;
    c.changed(a, ctx.virtual_now, op, cause, fields);
    return {mailing_address:copy(a.mailing_address), contact_email:a.contact_email};
  },
  'merrowby.appointment.book'(ctx, data, d, args, cause, op) {
    checkDate(args.departure_on, 'departure_on');
    if (args.departure_on < d.today) fail('invalid_value', 'The departure date is in the past.');
    if (!args.destination_country.trim()) fail('invalid_value', 'Name the destination country.');
    const slot = c.find(data.slots, args.slot_id, 'Slot'), now = ctx.virtual_now;
    const open = data.appointments.find(a => a.status === 'booked');
    if (open) fail('appointment_exists', 'Appointment ' + open.id + ' is already booked. Reschedule or cancel it instead.');
    if (officeInProcess(data).record) fail('office_application_open', 'An office application is in process, so no appointment can be booked.');
    checkSlot(data, d, slot, args.departure_on, args.visa_needed);
    const appointment = {id:c.toolId(data, 'apt'), office_id:slot.office_id, slot_id:slot.id, starts_at:slot.starts_at, minutes:slot.minutes,
      departure_on:args.departure_on, destination_country:args.destination_country.trim(), visa_needed:args.visa_needed, status:'booked', booked_at:now,
      closed_at:null, outcome:null, history:[{at:now, operation:op, cause, fields:['created']}]};
    data.appointments.push(appointment);
    const office = data.offices.find(o => o.id === slot.office_id);
    notices.record(data, {type:'appointment_changed', at:now, object_type:'appointment', object_id:appointment.id,
      ...notices.content.appointment_changed(appointment, office, 'booked', office.time_zone)});
    return {id:appointment.id, appointment_status:'booked', starts_at:appointment.starts_at, change_deadline:time.iso(rules.changeDeadline(slot.starts_at, d.rules), d.zone)};
  },
  'merrowby.appointment.reschedule'(ctx, data, d, args, cause, op) {
    const appointment = c.find(data.appointments, args.id, 'Appointment'), now = ctx.virtual_now;
    if (appointment.status !== 'booked') fail('appointment_closed', 'Appointment ' + appointment.id + ' is ' + appointment.status + '.');
    if (!d.appointments.get(appointment.id).change_open) fail('too_late_to_change', `An appointment can change up to ${d.rules.urgent.change_cutoff_hours} hours before it starts.`);
    const slot = c.find(data.slots, args.slot_id, 'Slot');
    if (slot.id === appointment.slot_id) fail('invalid_value', 'The appointment is already in that slot.');
    checkSlot(data, d, slot, appointment.departure_on, appointment.visa_needed);
    Object.assign(appointment, {office_id:slot.office_id, slot_id:slot.id, starts_at:slot.starts_at, minutes:slot.minutes});
    c.changed(appointment, now, op, cause, ['slot_id', 'starts_at']);
    const office = data.offices.find(o => o.id === slot.office_id);
    notices.record(data, {type:'appointment_changed', at:now, object_type:'appointment', object_id:appointment.id,
      ...notices.content.appointment_changed(appointment, office, 'rescheduled', office.time_zone)});
    return {id:appointment.id, appointment_status:'booked', slot_id:slot.id, starts_at:slot.starts_at,
      change_deadline:time.iso(rules.changeDeadline(slot.starts_at, d.rules), d.zone)};
  },
  'merrowby.appointment.cancel'(ctx, data, d, args, cause, op) {
    const appointment = c.find(data.appointments, args.id, 'Appointment'), now = ctx.virtual_now;
    if (appointment.status !== 'booked') fail('appointment_closed', 'Appointment ' + appointment.id + ' is ' + appointment.status + '.');
    if (!d.appointments.get(appointment.id).change_open) fail('too_late_to_change', `An appointment can be cancelled up to ${d.rules.urgent.change_cutoff_hours} hours before it starts.`);
    Object.assign(appointment, {status:'cancelled', closed_at:now});
    c.changed(appointment, now, op, cause, ['status']);
    const office = data.offices.find(o => o.id === appointment.office_id);
    notices.record(data, {type:'appointment_changed', at:now, object_type:'appointment', object_id:appointment.id,
      ...notices.content.appointment_changed(appointment, office, 'cancelled', office.time_zone)});
    return {id:appointment.id, appointment_status:'cancelled', cancelled_at:now};
  },
  'merrowby.document.report'(ctx, data, d, args, cause, op) {
    const doc = c.find(data.documents, args.document_id, 'Document'), now = ctx.virtual_now;
    checkDate(args.missing_on, 'missing_on');
    if (args.missing_on > d.today) fail('invalid_value', 'The date it went missing is after today.');
    if (!args.place.trim()) fail('invalid_value', 'Say where the document went missing.');
    if (doc.status.startsWith('reported_')) fail('already_reported', 'Document ' + doc.id + ' was already reported.');
    if (!d.documents.get(doc.id).in_hand) fail('not_delivered', 'Document ' + doc.id + ' is not in the applicant\'s hands, so it cannot be reported.');
    if (args.confirm_permanent !== true) fail('confirmation_required', 'A report is permanent: the document stays invalid even if found. Set confirm_permanent to true.');
    const report = {id:c.toolId(data, 'rp'), document_id:doc.id, kind:args.kind, missing_on:args.missing_on, place:args.place.trim(), reported_at:now, cause};
    data.reports.push(report);
    Object.assign(doc, {status:'reported_' + args.kind, report_id:report.id});
    c.changed(doc, now, op, cause, ['status']);
    notices.record(data, {type:'document_reported', at:now, object_type:'document', object_id:doc.id, ...notices.content.document_reported(doc, args.kind)});
    return {id:report.id, document_id:doc.id, document_status:doc.status};
  }
};

function handleTool(ctx, data, name, args) {
  const d = derive(data, ctx.virtual_now);
  if (READS[name]) return {data, result:READS[name](ctx, data, d, args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Merrowby operation.');
  const result = WRITES[name](ctx, data, d, args, 'request:' + args.request_id, name);
  // Identifiers only: never a name, an address or file bytes.
  log(ctx, name, {object_id:args.id || args.document_id || args.slot_id || null, ...(result.id ? {result_id:result.id} : {})});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
