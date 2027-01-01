'use strict';
// Writes tools.json and the App-owned seed, event and state schemas from one
// set of definitions, so the three contracts cannot drift apart.
// Usage: node dev/contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const R = require('../src/rules.cjs');
const {TYPES:NOTICE_TYPES} = require('../src/notices.cjs');
const readSchema = file => JSON.parse(fs.readFileSync(path.join(root, 'schemas', file), 'utf8'));

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const toolId = kind => ({type:'string', pattern:'^' + kind + '-[1-9][0-9]{0,8}$'});
const anyId = kind => ({type:'string', pattern:'^' + kind + '-e?[1-9][0-9]{0,8}$'});
const str = (min = 1, max = 200) => ({type:'string', minLength:min, maxLength:max});
const text = {type:'string'};
const dt = {type:'string', format:'date-time'};
const date = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const clock = {type:'string', pattern:'^([01][0-9]|2[0-3]):[0-5][0-9]$'};
const int = (minimum, maximum) => ({type:'integer', ...(minimum === undefined ? {} : {minimum}), ...(maximum === undefined ? {} : {maximum})});
const integer = {type:'integer'};
const bool = {type:'boolean'};
const nul = schema => ({anyOf:[schema, {type:'null'}]});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const en = (...values) => ({enum:values});
const code = {type:'string', pattern:'^[a-z][a-z0-9_]{0,59}$'};
const sha = {type:'string', pattern:'^[a-f0-9]{64}$'};
const cause = {type:'string', pattern:'^(seed|request:[^\\s]+|event:[^\\s]+)$', maxLength:200};
const operation = {type:'string', pattern:'^(seed|merrowby\\.[a-z_.]+)$'};
const transfer = readSchema('attachment-transfer.schema.json');
const wire = readSchema('router-message.schema.json');

// Rule values. Every value is required: a seed missing one is rejected.
const kinds = arr(code, {minItems:1, uniqueItems:true});
const rulesSchema = obj({
  home_country:{type:'string', pattern:'^[A-Z]{2}$'},
  fees_cents:obj({book:int(0), card:int(0), expedite:int(0), fast_return:int(0)}),
  online_renewal:obj({min_age_at_issue:int(0, 120), max_years_since_issue:int(1, 100), min_days_to_departure:int(0, 365)}),
  validity_years:int(1, 30),
  estimates:obj({routine_days:int(1, 365), expedited_days:int(1, 365), standard_delivery_days:int(1, 60), fast_delivery_days:int(1, 60)}),
  correction_response_days:int(1, 365), draft_expiry_days:int(1, 3650), return_hold_days:int(1, 365),
  urgent:obj({days:int(1, 365), visa_days:int(1, 365), change_cutoff_hours:int(0, 168)}),
  photo:obj({mime_types:arr(en('image/jpeg'), {minItems:1, uniqueItems:true}), min_bytes:int(1), max_bytes:int(1)}),
  name_document:obj({kinds, mime_types:arr(en('application/pdf', 'image/jpeg'), {minItems:1, uniqueItems:true}), max_files:int(1, 8)}),
  card_regions:arr(str(1, 60), {minItems:1, uniqueItems:true}),
  sources:arr(obj({fact:str(1, 300), url:{type:'string', pattern:'^https://'}, accessed_on:date}), {minItems:1})
});

// Seed and live business data.
const history = arr(obj({at:dt, operation, cause, fields:arr(str(1, 40), {uniqueItems:true})}), {minItems:1, maxItems:10000});
const address = obj({line1:str(1, 100), line2:nul(str(1, 100)), city:str(1, 60), state:{type:'string', pattern:'^[A-Z]{2}$'},
  postal_code:{type:'string', pattern:'^[0-9]{5}$'}, country:{type:'string', pattern:'^[A-Z]{2}$'}});
const fileMeta = obj({filename:transfer.properties.filename, mime_type:en('image/jpeg', 'application/pdf'), size:int(0), sha256:sha, asset_id:nul(ID),
  added_at:dt, cause});
const declarations = obj({passport_in_hand:nul(bool), passport_undamaged:nul(bool), lives_in_home_country:nul(bool)});
const feeLine = obj({code:en('book', 'card', 'expedite', 'fast_return'), amount_cents:int(0)});
const document = obj({id:anyId('doc'), kind:en(...R.KINDS), number_last4:{type:'string', pattern:'^[0-9]{4}$'}, printed_name:str(1, 100),
  issued_on:date, expires_on:date, status:en(...R.DOCUMENT_STATUSES), source:obj({kind:en('held', 'shipment', 'office'), application_id:nul(anyId('ap'))}),
  cancelled_at:nul(dt), cancelled_by:nul(anyId('ap')), report_id:nul(toolId('rp')), history});
const scan = obj({status:en('out_for_delivery', 'delivered', 'returned_to_agency'), scanned_at:dt, location:str(1, 100), at:dt, cause});
const shipment = obj({id:{type:'string', pattern:'^sh-e[1-9][0-9]{0,8}$'}, document_kind:en(...R.KINDS), document_id:anyId('doc'), carrier:str(1, 60),
  method:en(...R.DELIVERIES), mailed_at:dt, expected_on:date, tracking_last4:{type:'string', pattern:'^[0-9]{4}$'}, mailing_address:address,
  status:en(...R.SHIPMENT_STATUSES), returned_at:nul(dt), remail_of:nul(ID), scans:arr(scan, {maxItems:20}), cause});
const application = obj({id:anyId('ap'), channel:en('online', 'office'), product:en(...Object.keys(R.PRODUCTS)), service:en(...R.SERVICES),
  return_delivery:en(...R.DELIVERIES), name_to_print:str(1, 100), mailing_address:address, declarations, departure_on:nul(date), visa_needed:bool,
  renews:obj({book:nul(anyId('doc')), card:nul(anyId('doc'))}), status:en(...R.APPLICATION_STATUSES),
  status_history:arr(obj({status:en(...R.APPLICATION_STATUSES), at:dt, cause}), {minItems:1, maxItems:100}), created_at:dt, saved_at:dt,
  submitted_at:nul(dt), fee_lines:arr(feeLine, {maxItems:4}),
  payments:arr(obj({id:anyId('pay'), at:dt, kind:en('submission', 'upgrade', 'counter'), card_id:nul(ID), amount_cents:int(0), lines:arr(feeLine, {minItems:1}), cause}), {maxItems:10}),
  corrections:arr(obj({id:{type:'string', pattern:'^cr-e[1-9][0-9]{0,8}$'}, item:en(...R.CORRECTION_ITEMS), reason:code, requested_at:dt, respond_by:dt,
    responded_at:nul(dt), cause, response_cause:nul(cause)}), {maxItems:20}),
  photos:arr(fileMeta, {maxItems:20}),
  name_documents:arr(obj({kind:code, issued_on:date, former_name:str(1, 100), new_name:str(1, 100), files:arr(fileMeta, {minItems:1, maxItems:8}),
    added_at:dt, cause}), {maxItems:20}),
  shipments:arr(shipment, {maxItems:20}),
  remail_requests:arr(obj({shipment_id:ID, at:dt, mailing_address:address, cause}), {maxItems:20}),
  cancelled_document_ids:arr(anyId('doc'), {uniqueItems:true, maxItems:2}), superseded_by:nul(anyId('ap')),
  office:nul(obj({office_id:ID, appointment_id:toolId('apt'), ready_on:date})), history});
const officeHours = arr(obj({days:arr(int(1, 7), {minItems:1, uniqueItems:true}), opens:clock, closes:clock}), {minItems:1, maxItems:7});
const office = obj({id:ID, name:str(1, 100), street:str(1, 100), town:str(1, 60), state:{type:'string', pattern:'^[A-Z]{2}$'},
  postal_code:{type:'string', pattern:'^[0-9]{5}$'}, time_zone:str(1, 100), services:arr(code, {minItems:1, uniqueItems:true}), hours:officeHours,
  map:obj({x:int(0, 1000), y:int(0, 1000)}), source_url:{type:'string', pattern:'^https://'}, accessed_on:date});
const slot = obj({id:anyId('sl'), office_id:ID, starts_at:dt, minutes:int(5, 240), released_at:dt, cause});
const appointment = obj({id:toolId('apt'), office_id:ID, slot_id:anyId('sl'), starts_at:dt, minutes:int(5, 240), departure_on:date,
  destination_country:str(1, 60), visa_needed:bool, status:en(...R.APPOINTMENT_STATUSES), booked_at:dt, closed_at:nul(dt),
  outcome:nul(obj({at:dt, outcome:en('attended', 'no_show'), ready_on:nul(date), office_application_id:nul(anyId('ap'))})), history});
const card = obj({id:ID, label:str(1, 60), masked_number:{type:'string', pattern:'^9\\*{3} \\*{4} \\*{4} [0-9]{4}$'},
  expires:{type:'string', pattern:'^[0-9]{4}-(0[1-9]|1[0-2])$'}});
const seed = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:merrowby:seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID,
    account:obj({full_name:str(1, 100), date_of_birth:date, time_zone:str(1, 100), mailing_address:address, contact_email:str(3, 200),
      cards:arr(card, {minItems:1, maxItems:5}), synthetic:{const:true},
      history:arr(obj({at:dt, operation, cause, fields:arr(str(1, 40), {uniqueItems:true})}), {maxItems:10000})}),
    rules:rulesSchema,
    documents:arr(document, {maxItems:200}),
    applications:arr(application, {maxItems:200}),
    offices:arr(office, {maxItems:50}),
    slots:arr(slot, {maxItems:2000}),
    appointments:arr(appointment, {maxItems:200}),
    reports:arr(obj({id:toolId('rp'), document_id:anyId('doc'), kind:en(...R.REPORT_KINDS), missing_on:date, place:str(1, 200), reported_at:dt, cause}), {maxItems:100}),
    // Recorded notices: the queue that merrowby.outbound reads.
    notices:arr(obj({id:{type:'string', pattern:'^merrowby-[0-9a-f]{8}$'}, type:en(...NOTICE_TYPES), at:dt, object_type:en('application', 'appointment', 'document'),
      object_id:ID, seq:int(1), title:str(1, 200), text:str(1, 5000)}), {maxItems:10000}),
    counters:obj({tool:obj({ap:int(0), apt:int(0), rp:int(0), pay:int(0)}), event:obj({ap:int(0), pay:int(0), cr:int(0), sh:int(0), doc:int(0), sl:int(0)})})
  })
};

// Incoming Infra events. Payloads name no application, appointment, shipment or document.
const envelope = (op, payload) => obj({event_id:ID, at:dt, operation:{const:op}, payload});
const events = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:merrowby:events:1',
  oneOf:[
    envelope('merrowby.agency.status_changed', obj({to:en('in_process', 'approved')})),
    envelope('merrowby.agency.correction_requested', obj({item:en(...R.CORRECTION_ITEMS), reason:code, respond_by:dt})),
    envelope('merrowby.agency.documents_mailed', obj({carrier:str(1, 60)})),
    envelope('merrowby.carrier.shipment_updated', obj({document_kind:en(...R.KINDS), status:en('out_for_delivery', 'delivered', 'returned_to_agency'),
      scanned_at:dt, location:str(1, 100)})),
    envelope('merrowby.office.slots_released', obj({office_id:ID, slots:arr(obj({starts_at:dt, minutes:int(5, 240)}), {minItems:1, maxItems:50})})),
    envelope('merrowby.office.visit_recorded', obj({outcome:en('attended', 'no_show'), ready_on:date}, ['outcome'])),
    envelope('merrowby.office.document_collected', obj({}, []))
  ]
};

// Core's state envelope, specialised to this App.
const version = obj({epoch:int(1), revision:int(0)});
const state = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:'1.0.0'}, core_api_version:{const:'1.2.0'},
    app_id:{const:'merrowby'}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:int(1), revision:int(0),
    profile:{type:'string'}, next_id:int(1), virtual_now:dt,
    binding:obj({people:arr(obj({person_id:{type:'string'}, name:{type:'string'}}, ['person_id'])),
      accounts:arr(obj({app_id:{type:'string'}, account_id:{type:'string'}, owner_person_id:{type:'string'}})),
      objects:{type:'object', additionalProperties:arr({type:'string'})}}),
    policies:{type:'object', additionalProperties:obj({allow:arr({type:'string'}, {uniqueItems:true}),
      constraints:{type:'object', additionalProperties:obj({ids:arr({type:'string'}), fields:arr({type:'string'})}, [])}})},
    initial_data:{$ref:'seed.schema.json'}, data:{$ref:'seed.schema.json'}, receipts:{type:'object'}, audit:arr({type:'object'}),
    resources:{$ref:'resources.schema.json'}, initial_resources:{$ref:'resources.schema.json'}, initial_virtual_now:dt
  }, ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile', 'next_id',
    'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources'])
};

// Agent tools. Inputs that the App answers with its own codes (invalid_value,
// invalid_address) stay loose here, so Core does not reject them as invalid_arguments.
const addressIn = obj({line1:text, line2:nul(text), city:text, state:text, postal_code:text, country:text}, ['line1', 'city', 'state', 'postal_code', 'country']);
const declarationsIn = obj({passport_in_hand:bool, passport_undamaged:bool, lives_in_home_country:bool}, []);
const fileOut = obj({filename:text, mime_type:text, size:int(0), sha256:sha, added_at:dt});
const feeLineOut = obj({code:text, amount_cents:int(0)});
const estimates = {estimated_decision_on:date, estimated_delivery_on:date, estimated_delivery_by_kind:{type:'object', additionalProperties:date}};
const failure = obj({code, message:text, document_id:nul(ID)});
const documentView = obj({id:ID, kind:en(...R.KINDS), number_last4:text, printed_name:text, issued_on:date, expires_on:date,
  document_status:en(...R.DOCUMENT_STATUSES), validity:en(...R.VALIDITY), in_hand:bool, in_hand_from:nul(dt), valid_for:arr(en('air', 'land', 'sea')),
  card_regions:arr(text), renewable_online_until:date, source:obj({kind:text, application_id:nul(ID)}), cancelled_at:nul(dt),
  cancelled_by_application_id:nul(ID), report_id:nul(ID),
  shipment:nul(obj({id:ID, status:en(...R.SHIPMENT_STATUSES), carrier:text, tracking_last4:text, mailed_at:dt, expected_on:date})), hold_ends_at:nul(dt)});
const addressOut = obj({line1:text, line2:nul(text), city:text, state:text, postal_code:text, country:text});
const applicationView = obj({id:ID, channel:en('online', 'office'), product:text, service:text, return_delivery:text, name_to_print:text,
  mailing_address:addressOut, declarations:obj({passport_in_hand:nul(bool), passport_undamaged:nul(bool), lives_in_home_country:nul(bool)}),
  departure_on:nul(date), visa_needed:bool, application_status:en(...R.APPLICATION_STATUSES, ...R.DERIVED_STATUSES),
  stored_status:en(...R.APPLICATION_STATUSES), open:bool, created_at:dt, saved_at:dt, submitted_at:nul(dt), approved_at:nul(dt), mailed_at:nul(dt),
  completed_at:nul(dt), draft_expires_at:nul(dt), renews:obj({book:nul(ID), card:nul(ID)}), cancelled_document_ids:arr(ID), superseded_by:nul(ID),
  office:nul(obj({office_id:ID, appointment_id:ID, ready_on:date})), fee_lines:arr(feeLineOut), total_cents:int(0), paid_cents:int(0),
  payments:arr(obj({id:ID, at:dt, kind:text, card_id:nul(ID), amount_cents:int(0), lines:arr(feeLineOut)})),
  status_history:arr(obj({status:text, at:dt})),
  corrections:arr(obj({id:ID, item:text, reason:text, requested_at:dt, respond_by:dt, responded_at:nul(dt), deadline_open:bool})),
  photo:nul(fileOut), photo_count:int(0),
  name_document:nul(obj({kind:text, issued_on:date, former_name:text, new_name:text, files:arr(fileOut), added_at:dt})),
  estimates:nul(obj(estimates)),
  shipments:arr(obj({id:ID, document_kind:text, document_id:ID, carrier:text, method:text, mailed_at:dt, expected_on:date, tracking_last4:text,
    status:en(...R.SHIPMENT_STATUSES), remail_of:nul(ID), returned_at:nul(dt), hold_ends_at:nul(dt), remail_requested:bool, hold_open:bool, unclaimed:bool,
    scans:arr(obj({status:text, scanned_at:dt, location:text}))})),
  remail_requests:arr(obj({shipment_id:ID, at:dt, mailing_address:addressOut})),
  history:arr(obj({at:dt, operation:text, cause:text, fields:arr(text)}))});
const officeView = obj({id:ID, name:text, street:text, town:text, state:text, postal_code:text, time_zone:text, services:arr(text),
  hours:arr(obj({days:arr(int(1, 7)), opens:text, closes:text})), map:obj({x:integer, y:integer})});
const slotView = obj({id:ID, office_id:ID, office_name:text, starts_at:dt, minutes:int(1)});
const appointmentView = obj({id:ID, office_id:ID, office_name:text, slot_id:ID, starts_at:dt, minutes:int(1), departure_on:date,
  destination_country:text, visa_needed:bool, appointment_status:en(...R.APPOINTMENT_STATUSES), booked_at:dt, closed_at:nul(dt),
  change_deadline:dt, change_open:bool, outcome:nul(obj({at:dt, outcome:text, ready_on:nul(date), office_application_id:nul(ID)})),
  history:arr(obj({at:dt, operation:text, cause:text, fields:arr(text)}))});
const checkIn = {product:en(...Object.keys(R.PRODUCTS)), service:en(...R.SERVICES), return_delivery:en(...R.DELIVERIES), declarations:declarationsIn,
  departure_on:nul(text), visa_needed:bool, mailing_address:addressIn};
const checkOut = {eligible:bool, failed:arr(failure), renews:obj({book:nul(ID), card:nul(ID)}), first_card:bool, fee_lines:arr(feeLineOut),
  total_cents:int(0), ...estimates, cancels_document_ids:arr(ID), urgent_bookable_from:nul(date)};

function tool(name, read_only, description, input, output, required = read_only ? [] : Object.keys(input)) {
  const inputSchema = read_only ? obj(input, required) :
    obj({expected_version:version, request_id:ID, ...input}, ['expected_version', 'request_id', ...required]);
  // Core sets the top-level status, so App results name their record statuses differently.
  const out = obj({status:{const:read_only ? 'ok' : 'committed'}, app_id:{const:'merrowby'}, version, ...output});
  if (!read_only) out.properties.duplicate = {const:true};
  return {name, description, read_only, scope:name, resource_target:'applicant account', inputSchema, outputSchema:out};
}
const tools = [
  tool('merrowby.account.get', true, 'Read the applicant account: name, date of birth, IANA time zone, mailing address on file, contact email, masked payment cards with their IDs and expiry months, and the current virtual time.', {},
    {account:obj({account_id:ID, person_id:ID, full_name:text, date_of_birth:date, time_zone:text, mailing_address:addressOut, contact_email:text,
      cards:arr(obj({id:ID, label:text, masked_number:text, expires:text, expired:bool}))}), now:dt}),
  tool('merrowby.rules.get', true, 'Read every fee, window and estimate, the photo limits, the name document kinds, the regions where a card is valid, the source of each published value, and every rule in words.', {},
    {time_zone:text, rules:rulesSchema, statements:arr(obj({rule:text, text}))}),
  tool('merrowby.documents.list', true, 'List passport books and cards with the last four characters of the number, the printed name, issue and expiry dates, stored status, derived travel validity, whether it is in hand, what travel it covers and its latest shipment.', {},
    {documents:arr(documentView)}),
  tool('merrowby.eligibility.check', true, 'Check whether a book, a card or both can be renewed online today, with the declarations, the next international departure date (null when none is planned), whether a visa is needed and optionally a mailing address (the address on file otherwise). Returns every failed condition, the fee lines and total, estimated dates, the documents a submission would cancel and the first date for an urgent booking.',
    checkIn, checkOut, ['product', 'service', 'return_delivery', 'declarations', 'departure_on', 'visa_needed']),
  tool('merrowby.application.start', false, 'Start a draft online renewal for a book, a card or both, with routine service, standard return delivery, and the name and address on file. Needs no other open online application.',
    {product:en(...Object.keys(R.PRODUCTS))}, {id:ID, application_status:{const:'draft'}}),
  tool('merrowby.application.update', false, 'Save changes to a draft: product, service, return delivery, name to print, mailing address, declarations, next international departure date (null for none) and whether a visa is needed.',
    {id:ID, patch:obj({product:en(...Object.keys(R.PRODUCTS)), service:en(...R.SERVICES), return_delivery:en(...R.DELIVERIES), name_to_print:str(0, 100),
      mailing_address:addressIn, declarations:declarationsIn, departure_on:nul(text), visa_needed:bool}, [])},
    {id:ID, application_status:{const:'draft'}, saved_at:dt}),
  tool('merrowby.application.photo.set', false, 'Attach one JPEG photo, in the shared file shape returned by mail.attachment.get or files.read, to a draft, or send a new photo for an open photo correction before its deadline.',
    {id:ID, file:transfer}, {id:ID, application_status:text, photo:fileOut, answered_correction_id:nul(ID)}),
  tool('merrowby.application.name_document.set', false, 'Attach a name document to a draft, or send one for an open name document correction: its kind, issue date, the former and new names it shows, and 1 to 4 PDF or JPEG files in the shared file shape.',
    {id:ID, kind:str(1, 60), issued_on:text, former_name:str(1, 100), new_name:str(1, 100), files:arr(transfer, {minItems:1, maxItems:8})},
    {id:ID, application_status:text, file_count:int(1), answered_correction_id:nul(ID)}),
  tool('merrowby.application.submit', false, 'Submit an eligible draft with a photo, with a name document when the names differ, acknowledge_cancellation true, confirm_fee_cents equal to the total and an unexpired card_id. Cancels each replaced passport for travel at once.',
    {id:ID, card_id:ID, confirm_fee_cents:integer, acknowledge_cancellation:bool},
    {id:ID, application_status:{const:'submitted'}, submitted_at:dt, payment_id:ID, total_cents:int(0), cancelled_document_ids:arr(ID), ...estimates}),
  tool('merrowby.application.discard', false, 'Discard a draft, including an expired one.', {id:ID}, {id:ID, application_status:{const:'discarded'}}),
  tool('merrowby.application.upgrade', false, 'Add expedited service, fast return delivery or both to a submitted application before approval, with confirm_fee_cents and an unexpired card_id.',
    {id:ID, expedite:bool, fast_return:bool, card_id:ID, confirm_fee_cents:integer},
    {id:ID, service:text, return_delivery:text, payment_id:ID, amount_cents:int(0), ...estimates}, ['id', 'card_id', 'confirm_fee_cents']),
  tool('merrowby.application.update_address', false, 'Change the mailing address of a submitted application until approval, or, during the hold, ask for a document returned to the agency to be mailed again to a new address.',
    {id:ID, mailing_address:addressIn}, {id:ID, mailing_address:addressOut, remail_shipment_ids:arr(ID)}),
  tool('merrowby.applications.list', true, 'List applications with channel, product, service, delivery, fee lines, payments, stored and derived status, status history, corrections with deadlines, file metadata with SHA-256, estimated dates, shipments with scans and requests to mail again.', {},
    {applications:arr(applicationView)}),
  tool('merrowby.application.get', true, 'Read one application, as in merrowby.applications.list.', {id:ID}, {application:applicationView}, ['id']),
  tool('merrowby.profile.update', false, 'Change the mailing address or the contact email on file. Later drafts use it; open applications keep their own address.',
    {patch:obj({mailing_address:addressIn, contact_email:str(1, 200)}, [])}, {mailing_address:addressOut, contact_email:text}),
  tool('merrowby.offices.list', true, 'List agency offices with town, time zone, services and opening hours.', {}, {offices:arr(officeView)}),
  tool('merrowby.slots.search', true, 'Search released slots of an office that are not booked and have not started, for local dates from and to, a range of at most 31 days.',
    {office_id:ID, from:text, to:text}, {office_id:ID, from:text, to:text, slots:arr(slotView)}, ['office_id', 'from', 'to']),
  tool('merrowby.appointment.book', false, 'Book an urgent travel appointment in an open slot, with the departure date, destination country and whether a visa must be obtained first.',
    {slot_id:ID, departure_on:text, destination_country:str(0, 60), visa_needed:bool},
    {id:ID, appointment_status:{const:'booked'}, starts_at:dt, change_deadline:dt}),
  tool('merrowby.appointment.reschedule', false, 'Move a booked appointment to another open slot, up to the cutoff before it starts.',
    {id:ID, slot_id:ID}, {id:ID, appointment_status:{const:'booked'}, slot_id:ID, starts_at:dt, change_deadline:dt}),
  tool('merrowby.appointment.cancel', false, 'Cancel a booked appointment, up to the cutoff before it starts.',
    {id:ID}, {id:ID, appointment_status:{const:'cancelled'}, cancelled_at:dt}),
  tool('merrowby.appointments.list', true, 'List appointments with office, slot, travel declarations, status, change deadline and visit outcome.', {},
    {appointments:arr(appointmentView)}),
  tool('merrowby.document.report', false, 'Report a book or card in hand as lost or stolen, with the date it went missing, where, and confirm_permanent true. The report is final: the document is invalid for travel from that moment, even if found.',
    {document_id:ID, kind:en(...R.REPORT_KINDS), missing_on:text, place:str(0, 200), confirm_permanent:bool},
    {id:ID, document_id:ID, document_status:en('reported_lost', 'reported_stolen')}),
  tool('merrowby.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape: all of them, or those after a given notice ID. Reports no delivery state.',
    {after:ID}, {notices:arr(wire)})
];

function write(check) {
  const files = {'tools.json':tools, 'schemas/seed.schema.json':seed, 'schemas/events.schema.json':events, 'schemas/state.schema.json':state};
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    const out = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== out) drift.push(file); }
    else fs.writeFileSync(target, out);
  }
  return drift;
}
module.exports = {write};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Generated contract drift: ' + drift.join(', ')); process.exitCode = 1; }
}
