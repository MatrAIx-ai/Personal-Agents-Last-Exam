#!/usr/bin/env node
'use strict';
// Writes tools.json, the App-owned schemas (seed, events, state), the derived parts of
// contribution/contribution.json and fixtures/policies.json from one set of field definitions, so the record
// shapes in tool results, history and events cannot drift apart.
// Run from anywhere: node scripts/generate-contracts.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'porchlight';
const rules = require('../src/rules.cjs');
const {MARKS, SCOPES, REACTIONS} = require('../src/operations.cjs');
const {TYPES} = require('../src/notices.cjs');
const {FAMILY_FILES, FAMILY_BYTES} = require('../src/files.cjs');

const obj = (properties, optional = []) => ({type: 'object', properties,
  required: Object.keys(properties).filter(key => !optional.includes(key)), additionalProperties: false});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const str = (minLength, maxLength) => ({type: 'string', minLength, maxLength});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const id = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const time = {type: 'string', format: 'date-time'};
const date = {type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', description: 'Calendar date YYYY-MM-DD in the agency time zone.'};
const bool = {type: 'boolean'};
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const email = {type: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', maxLength: 254};
const timeZone = {type: 'string', minLength: 1, maxLength: 64, pattern: '^[A-Za-z0-9_+/-]+$'};
const minutes = int(0, 100000);
// Stored statuses in the seed are checked by validateSeed rather than by an enum here, so that a seed storing a
// derived status (lapsed, expired, unfilled, final) is rejected by the App with invalid_seed and a clear message.
const storedStatus = kind => ({type: 'string', minLength: 1, maxLength: 40, description: 'Stored status: ' + rules.STORED[kind].join(', ') + '. Derived statuses are never stored.'});
const cents = int(0, 100000000);

const VISIT_READ = [...rules.STORED.visit, ...rules.DERIVED.visit];
const CHANGE_READ = [...rules.STORED.change, ...rules.DERIVED.change];
const OFFER_READ = [...rules.STORED.offer, ...rules.DERIVED.offer];
const RECORD_READ = [...rules.STORED.record, ...rules.DERIVED.record];
const PLAN_READ = [...rules.STORED.plan_change, ...rules.DERIVED.plan_change];
const NOTICE_TYPES = Object.keys(TYPES);
// What the bell shows: the recorded notices and the reminder of a requested service (worked out on read, never stored).
const BELL_TYPES = [...NOTICE_TYPES, 'upcoming_service'];

// ---- Seed ---------------------------------------------------------------------------------------
const history = arr(obj({at: time, action: str(1, 80), note: str(0, 600)}, ['note']), {maxItems: 200});
const visitHistory = arr(obj({at: time, action: str(1, 80), start: time, end: time, caregiver_id: nullable(id), note: str(0, 600)}, ['note']), {minItems: 1, maxItems: 200});
// Access settings of a family member, as ShiftCare's Family Portal Settings name them.
const ACCESS = ['view_timeline', 'view_shift_notes', 'view_attachments', 'view_staff_profile', 'view_client_profile', 'view_notifications',
  'allow_shift_requests', 'allow_editing_shifts', 'cancel_services'];
const access = obj(Object.fromEntries(ACCESS.map(flag => [flag, bool])));
const role = {enum: ['representative', 'scheduler']};
const noticeId = {type: 'string', pattern: '^porchlight-[bcfhkmnqrstvwxyz]{32}$'};
const bellId = {type: 'string', pattern: '^(porchlight-[bcfhkmnqrstvwxyz]{32}|upcoming-[A-Za-z0-9][A-Za-z0-9_.:-]{0,99})$'};
const mutedTypes = arr({enum: BELL_TYPES}, {maxItems: BELL_TYPES.length});
// The signed-in member, and what they did with their own notifications: the types they turned off and the ones they deleted.
const account = obj({member_id: id, muted_notice_types: mutedTypes, deleted_notice_ids: arr(bellId, {maxItems: 8000})});
const profileFields = {email: nullable(email), phone: str(0, 40), gender: str(0, 40), date_of_birth: date, marital_status: str(0, 40), religion: str(0, 80), nationality: str(0, 80), language: str(0, 80)};
const client = obj({person_id: nullable(id), name: str(1, 120), address: str(0, 300), notes: str(0, 1000), ...profileFields});
const task = obj({name: str(1, 120), mandatory: bool});
const tasks = arr(task, {maxItems: 30});
const service = obj({name: str(1, 80), description: str(0, 600), tasks});
const staffMember = obj({id, name: str(1, 120), title: str(1, 120)});
const agency = obj({name: str(1, 160), phone: str(0, 40), email, time_zone: timeZone, notice_hours: int(1, 168), minimum_visit_minutes: int(15, 1440),
  hourly_rate_cents: int(4, 100000), dispute_days: int(1, 60), check_in_early_minutes: int(0, 720),
  services: arr(service, {minItems: 1, maxItems: 20}), staff: arr(staffMember, {maxItems: 20})});
// Files (shared documents and the photos of care notes) are Core assets of their document or care note. A record keeps
// the asset ID and what the portal shows of the file; the bytes are read with porchlight.document.get and
// porchlight.note.get, through Core's asset reader. One file holds at most MAX_FILE_BYTES (256 KiB), a quarter of
// Core's 1 MiB bundle, so that no single file can fill a household's bundle; the dataset's largest is 35 KB.
const MAX_FILE_BYTES = 262144;
const mime = {enum: ['application/pdf', 'image/jpeg', 'image/png']};
const filename = {type: 'string', pattern: '^[a-z0-9][a-z0-9_.-]{0,150}\\.(pdf|jpg|png)$'};
const sha256 = {type: 'string', pattern: '^[0-9a-f]{64}$'};
const attachment = obj({asset_id: id, title: str(1, 160), filename, mime_type: mime, size_bytes: int(1, MAX_FILE_BYTES)});
// A file delivered with an event: its name, type, bytes in base64 and their SHA-256 (Core checks the hash and the
// file signature when it stores the bytes).
const upload = obj({filename, mime_type: mime, base64: {type: 'string', minLength: 4, maxLength: 4 * Math.ceil(MAX_FILE_BYTES / 3)}, sha256});
const attachmentUpload = obj({title: str(1, 160), file: upload});
// A message's files. Five of the largest size, in base64, still fit the Host's 2 MiB request.
const MESSAGE_FILES = 5;
const messageUploads = arr(upload, {minItems: 1, maxItems: MESSAGE_FILES});
const messageFile = obj({asset_id: id, filename, mime_type: mime, size_bytes: int(1, MAX_FILE_BYTES)});
// A family member's own contact number and photo; left out while they have given none. replaced_photos: how many earlier
// photos Core still keeps the bytes of, and their size (they count toward the family's files).
const contactNumber = {type: 'string', pattern: '^[0-9+() .x-]{0,40}$', description: 'Contact number; empty when there is none.'};
const imageMime = {enum: ['image/jpeg', 'image/png']};
const photoFields = {photo: obj({asset_id: id, filename, mime_type: imageMime, size_bytes: int(1, MAX_FILE_BYTES)}), replaced_photos: obj({files: int(1, 1000), size_bytes: int(1, 100000000)})};
const familyMember = obj({id, person_id: nullable(id), name: str(1, 120), relationship: str(0, 120), email, role, access, invited_at: time, phone: contactNumber, ...photoFields}, ['phone', 'photo', 'replaced_photos']);
// A photo the agency keeps of a caregiver, a member of its office staff or the client (person_id: the caregiver's or staff
// member's ID, or the client's person ID).
const portrait = obj({id, person_id: id, asset_id: id, filename, mime_type: imageMime, size_bytes: int(1, MAX_FILE_BYTES)});
// A file as the read tools return it.
const fileOut = obj({asset_id: id, filename: str(1, 160), mime_type: mime, base64: {type: 'string'}, sha256});
const period = obj({id, weekly_minutes: int(0, 10080), from: date, until: nullable(date), created_at: time});
const authorization = obj({payer: str(1, 160), reference: str(0, 80), periods: arr(period, {minItems: 1, maxItems: 500})});
const caregiver = obj({id, name: str(1, 120), person_id: nullable(id), languages: arr(str(1, 40), {maxItems: 10}), skills: arr(str(1, 80), {maxItems: 20}),
  about: str(0, 800), mark: {enum: MARKS}, note: str(0, 500), marked_at: nullable(time)});
// A repeating service: every visit the agency published in it names it (series_id). weekday: 1 is Monday. cancelled_from is
// the date from which the family cancelled it with all later visits; it is left out while that has not happened.
const seriesFields = {id, every_weeks: int(1, 52), weekday: int(1, 7), until: date, occurrences: int(1, 5000)};
const shiftName = {...str(0, 80), description: 'The agency\'s or the family\'s own name for the shift; empty when it has none.'};
const address = {...str(1, 300), description: 'Where the service takes place, when it is not the care recipient\'s own address.'};
// Left out of a seed's visit or request when they have their usual value.
const placeFields = {shift_name: str(1, 80), address: str(1, 300)};
const visitFields = {id, start: time, end: time, caregiver_id: nullable(id), status: storedStatus('visit'), service: str(1, 80), description: str(0, 600), tasks,
  cancelled_by: nullable({enum: ['family', 'agency']}),
  cancel_reason: nullable(str(0, 500)), late: bool, fee_minutes: minutes, fee_cents: cents, created_at: time, updated_at: time, history: visitHistory};
const visit = obj({...visitFields, ...placeFields, series_id: id}, ['shift_name', 'address', 'series_id']);
const changeFields = {id, kind: {enum: ['move', 'extend', 'add']}, visit_id: nullable(id), start: time, end: time, previous_start: nullable(time), previous_end: nullable(time),
  lapses_at: time, week: date, agreed_minutes: minutes, status: storedStatus('change'), reason: nullable(str(0, 500)), note: str(0, 500),
  service: nullable(str(1, 80)), description: nullable(str(0, 600)), tasks, caregiver_id: nullable(id), requested_by: id,
  result_visit_id: nullable(id), decided_at: nullable(time), created_at: time, updated_at: time, history};
const planChange = obj({id, description: str(1, 2000), requested_by: id, status: storedStatus('plan_change'), reason: nullable(str(0, 500)),
  decided_at: nullable(time), created_at: time, updated_at: time, history});
const change = obj({...changeFields, ...placeFields}, ['shift_name', 'address']);
const offerFields = {id, visit_id: id, caregiver_id: id, respond_by: time, week: date, agreed_minutes: minutes, status: storedStatus('offer'),
  answered_at: nullable(time), created_at: time, updated_at: time, history};
const offer = obj(offerFields);
const recordFields = {id, visit_id: id, check_in: time, check_out: time, recorded_minutes: int(1, 2880), billed_minutes: int(0, 2880), original_billed_minutes: int(0, 2880),
  dispute_until: time, dispute_id: nullable(id), status: storedStatus('record'), tasks_done: arr(obj({name: str(1, 120), done: bool}), {maxItems: 30}),
  note_id: nullable(id), created_at: time, updated_at: time, history};
const record = obj(recordFields);
const note = obj({id, visit_id: id, caregiver_id: id, text: str(1, 2000), shared: bool, attachments: arr(attachment, {maxItems: 8}), created_at: time});
const CATEGORIES = ['care_plan', 'assessment', 'consent', 'receipt', 'medication_list', 'visit_summary', 'letter'];
const documentFields = {id, title: str(1, 160), category: {enum: CATEGORIES}, asset_id: id, filename, mime_type: mime, size_bytes: int(1, MAX_FILE_BYTES), visit_id: nullable(id), created_at: time};
const documentRecord = obj(documentFields);
const messageFields = {id, staff_id: id, sender: {enum: ['family', 'agency']}, member_id: id, text: str(0, 2000), at: time};
const reaction = {enum: REACTIONS};
// A conversation is between one family member (member_id) and one of the office staff (staff_id). by: which of the two
// reacted. message_reads: how far each of them has read the conversation.
const reactions = arr(obj({by: id, reaction, at: time}), {minItems: 1, maxItems: 2});
const message = obj({...messageFields, attachments: arr(messageFile, {minItems: 1, maxItems: MESSAGE_FILES}), reactions}, ['attachments', 'reactions']);
const messageRead = obj({staff_id: id, member_id: id, reader_id: id, message_id: id, at: time});
const dispute = obj({id, record_id: id, reason: str(1, 1000), claimed_check_in: time, claimed_check_out: time, claimed_billed_minutes: int(0, 2880),
  status: storedStatus('dispute'), billed_minutes_before: int(0, 2880), billed_minutes_after: nullable(int(0, 2880)), decision_reason: nullable(str(0, 500)),
  decided_at: nullable(time), created_at: time, updated_at: time, history});
const notice = obj({id: noticeId, type: {enum: NOTICE_TYPES}, object_type: {enum: [...new Set(Object.values(TYPES))]}, object_id: id, sequence: int(1, 10000), at: time,
  title: str(1, 200), text: str(1, 4000)});
const counters = obj(Object.fromEntries(['visit', 'change', 'plan_change', 'offer', 'record', 'note', 'document', 'message', 'dispute', 'authorization'].map(k => [k, int(0, 1000000)])));

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:porchlight:seed:1',
  title: 'Porchlight account history',
  description: 'The family portal of one home-care client at one agency, as one invited family member sees it: the family members and their access, the client\'s profile, the agency\'s services, staff and policy, authorization periods, the caregiver roster with the family\'s marks, repeating services, visits with their services and tasks, change requests, care plan requests, substitute offers, time records with their care logs, care notes, shared documents, messages with their reactions and how far each person has read them, disputes, recorded notices and the per-kind ID counters. Only stored statuses; lapsed, expired, unfilled and final are derived on read.',
  ...obj({account_id: id, owner_person_id: id, account, family: arr(familyMember, {minItems: 1, maxItems: 8}), client, agency, authorization,
    caregivers: arr(caregiver, {maxItems: 200}), series: arr(obj({...seriesFields, cancelled_from: date}, ['cancelled_from']), {maxItems: 2000}), visits: arr(visit, {maxItems: 5000}), changes: arr(change, {maxItems: 2000}), plan_changes: arr(planChange, {maxItems: 500}),
    offers: arr(offer, {maxItems: 2000}), records: arr(record, {maxItems: 5000}), notes: arr(note, {maxItems: 5000}), documents: arr(documentRecord, {maxItems: 200}),
    messages: arr(message, {maxItems: 2000}), message_reads: arr(messageRead, {maxItems: 320}), disputes: arr(dispute, {maxItems: 1000}), notices: arr(notice, {maxItems: 8000}), portraits: arr(portrait, {maxItems: 60}), counters}, ['portraits'])
};

// ---- Events -----------------------------------------------------------------------------------
const event = (operation, payload) => obj({event_id: id, at: time, operation: {const: operation}, payload});
const reason = str(1, 500);
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:porchlight:events:1',
  title: 'Porchlight Infra events', description: 'Actions of the agency\'s dispatcher, the caregivers and the payer, applied by Infra at the time the Task chooses.',
  oneOf: [
    event('porchlight.agency.substitute_offered', obj({offer_id: id, visit_id: id, caregiver_id: id, respond_by: time})),
    event('porchlight.agency.change_decided', obj({change_id: id, decision: {enum: ['approved', 'declined']}, reason, caregiver_id: id}, ['reason', 'caregiver_id'])),
    event('porchlight.agency.visit_changed', {oneOf: [
      obj({action: {const: 'cancel'}, visit_id: id, reason}),
      obj({action: {const: 'retime'}, visit_id: id, start: time, end: time}),
      obj({action: {const: 'reassign'}, visit_id: id, caregiver_id: id}),
      obj({action: {const: 'create'}, visit_id: id, start: time, end: time, caregiver_id: id, service: str(1, 80), ...placeFields, description: str(0, 600), tasks, series_id: id}, ['service', 'shift_name', 'address', 'description', 'tasks', 'series_id'])
    ]}),
    event('porchlight.visit.recorded', {oneOf: [
      obj({visit_id: id, result: {const: 'completed'}, check_in: time, check_out: time, tasks_done: recordFields.tasks_done,
        note: obj({text: str(1, 2000), shared: bool, attachments: arr(attachmentUpload, {maxItems: 8})}, ['attachments'])}, ['tasks_done', 'note']),
      obj({visit_id: id, result: {const: 'caregiver_no_show'}})
    ]}),
    event('porchlight.agency.dispute_decided', {oneOf: [
      obj({dispute_id: id, decision: {const: 'upheld'}, billed_minutes: {type: 'integer'}, reason}, ['reason']),
      obj({dispute_id: id, decision: {const: 'rejected'}, reason}, ['reason'])
    ]}),
    event('porchlight.authorization.updated', obj({weekly_hours: {type: 'number'}, from: date, until: date}, ['until'])),
    event('porchlight.agency.plan_change_decided', obj({plan_change_id: id, decision: {enum: ['approved', 'declined']}, reason}, ['reason'])),
    event('porchlight.agency.document_shared', obj({document_id: id, title: str(1, 160), category: {enum: CATEGORIES}, file: upload, visit_id: id}, ['visit_id'])),
    event('porchlight.agency.message_sent', obj({message_id: id, staff_id: id, member_id: id, text: str(1, 2000), attachments: messageUploads}, ['member_id', 'attachments'])),
    event('porchlight.agency.message_read', obj({message_id: id, reaction}, ['reaction']))
  ]
};

// ---- State envelope (provided by Core; only the App identity differs between packages) -----------
const state = JSON.parse(fs.readFileSync(path.join(root, 'schemas/state.schema.json'), 'utf8'));
state.properties.app_id = {const: APP};
state.properties.package_version = {const: require('../app.json').version};
state.properties.core_api_version = {const: require('../app.json').core_api_version};

// ---- Tools ------------------------------------------------------------------------------------
const version = obj({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});
const output = (readOnly, fields) => obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version, ...fields});
const tools = [];
function tool(name, readOnly, description, input, optional, result) {
  const properties = readOnly ? input : {...input, expected_version: version, request_id: str(1, 200)};
  tools.push({name: APP + '.' + name, description, read_only: readOnly, scope: APP + '.' + name, resource_target: 'current account',
    inputSchema: obj(properties, optional), outputSchema: output(readOnly, result)});
}
const caregiverRef = obj({id, name: str(1, 120), display_name: str(1, 120), mark: {enum: MARKS}, note: str(0, 500)});
const noteView = obj({id, text: str(1, 2000), created_at: time, caregiver: caregiverRef, attachments: arr(attachment, {maxItems: 8}), attachments_hidden: int(0, 8)});
const careLog = obj({check_in: time, check_out: time, tasks_done: recordFields.tasks_done, note: nullable(noteView)});
const {id: seriesId, ...seriesRest} = seriesFields;
const repeats = obj({series_id: seriesId, ...seriesRest, cancelled_from: nullable(date), this_and_future: nullable(obj({visit_ids: arr(id, {minItems: 1, maxItems: 5000}), fee_minutes: minutes, fee_cents: cents, needs_representative: bool,
  withdrawn_offer_ids: arr(id, {maxItems: 5000}), withdrawn_change_ids: arr(id, {maxItems: 5000})}))});
const visitView = obj({id, start: time, end: time, service: str(1, 80), shift_name: shiftName, address: str(0, 300), description: str(0, 600), tasks, requested_by_family: nullable(id), repeats: nullable(repeats), local_date: date, local_start: str(5, 5), local_end: str(5, 5), week_start: date, length_minutes: int(1, 2880),
  status: {enum: VISIT_READ}, status_since: time, stored_status: {enum: rules.STORED.visit}, final: bool, caregiver: nullable(caregiverRef),
  cancelled_by: visitFields.cancelled_by, cancel_reason: visitFields.cancel_reason, late: bool, fee_minutes: minutes, fee_cents: cents,
  counted_minutes: minutes, record_id: nullable(id), billed_minutes: nullable(int(0, 2880)), care_log: nullable(careLog), notice_limit: time,
  cancel_now: obj({allowed: bool, late: bool, fee_minutes: minutes, fee_cents: cents, needs_representative: bool}),
  pending_change_id: nullable(id), pending_offer_id: nullable(id), created_at: time, updated_at: time, history: visitHistory});
const changeView = obj({...changeFields, shift_name: shiftName, address: str(0, 300), status: {enum: CHANGE_READ}, stored_status: {enum: rules.STORED.change}, request_by: time, caregiver: nullable(caregiverRef)});
const offerView = obj({...offerFields, status: {enum: OFFER_READ}, stored_status: {enum: rules.STORED.offer}, caregiver: caregiverRef,
  visit: obj({id, start: time, end: time, status: {enum: VISIT_READ}})});
const recordView = obj({...recordFields, status: {enum: RECORD_READ}, stored_status: {enum: rules.STORED.record}, can_dispute: bool, caregiver: nullable(caregiverRef),
  visit: obj({id, start: time, end: time, scheduled_minutes: int(1, 2880)}), dispute: nullable(dispute)});
const caregiverView = obj({...caregiver.properties, display_name: str(1, 120), upcoming_visit_ids: arr(id, {maxItems: 5000}), services_completed: int(0, 5000),
  pending_offer_ids: arr(id, {maxItems: 2000})});
const messageView = obj({...messageFields, attachments: arr(messageFile, {maxItems: MESSAGE_FILES}), staff: staffMember, sender_name: str(1, 120),
  reactions: arr(obj({by: id, name: str(1, 120), reaction, at: time}), {maxItems: 9}), read_by: arr(obj({id, name: str(1, 120)}), {maxItems: 9})});
const weekView = obj({week_start: date, week_end: date, authorized_minutes: minutes, counted_minutes: minutes, pending_change_minutes: int(-100000, 100000),
  projected_minutes: int(-100000, 100000), private_pay_minutes: minutes, private_pay_agreed_minutes: minutes, private_pay_not_agreed_minutes: minutes,
  agreed_minutes: minutes, agreed_objects: arr(obj({object_type: {enum: ['change', 'offer']}, id, minutes}), {maxItems: 200}),
  late_cancellation_fee_minutes: minutes, late_cancellation_fees_cents: cents, private_pay_cents: cents, private_pay_agreed_cents: cents, private_pay_not_agreed_cents: cents,
  amount_due_cents: cents, time_zone: timeZone, hourly_rate_cents: int(4, 100000), authorization_period_id: nullable(id), previous_week_start: date, next_week_start: date,
  days: arr(obj({date, weekday: {enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']}, counted_minutes: minutes,
    visits: arr(visitView, {maxItems: 50})}), {minItems: 7, maxItems: 7})});
const cloudEvent = JSON.parse(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'), 'utf8'));
const windowInput = {from: date, to: date};
const privatePay = {type: 'boolean', description: 'Agree to pay privately for the minutes this action would put above the week\'s authorization beyond what is already agreed. Needed only then, and only a representative may set it.'};

tool('account.get', true, 'The signed-in family member (role: representative or scheduler, relationship, contact details, the access the agency gave them, and how many messages of the office they have not read), every family member the agency invited with their access, the client (with the profile card when the member may see it), the agency\'s contact details, time zone, services and office staff, the payer\'s authorization (every period issued and the weekly minutes of the current week), and the run\'s current time: now, the instant written with the agency\'s offset, and today, its local date.',
  {}, [], {account: obj({account_id: id, owner_person_id: id, member_id: id, name: str(1, 120), phone: contactNumber, email, role, relationship: str(0, 120), access, photo: nullable(photoFields.photo), unread_messages: int(0, 2000)}),
    family: arr(obj({id, name: str(1, 120), relationship: str(0, 120), role, access, invited_at: time}), {maxItems: 8}),
    client: obj({person_id: nullable(id), name: str(1, 120), address: str(0, 300), notes: str(0, 1000), profile: nullable(obj(profileFields))}),
    agency: obj({name: agency.properties.name, phone: agency.properties.phone, email, time_zone: timeZone, services: agency.properties.services, staff: agency.properties.staff}),
    authorization: obj({...authorization.properties, current_week_start: date, current_weekly_minutes: minutes, current_period_id: nullable(id)}), now: time, today: date});
const profileView = obj({member_id: id, name: str(1, 120), phone: contactNumber, email, relationship: str(0, 120), role, photo: nullable(photoFields.photo)});
tool('profile.get', true, 'The signed-in member\'s own profile (My Profile): name, contact number, email, relationship, role and photo, the photo with its bytes in base64 and their SHA-256, read through Core\'s asset reader (null when there is none).',
  {}, [], {profile: profileView, photo: nullable(fileOut)});
tool('portraits.list', true, 'The photos the portal shows beside the names of the agency\'s caregivers and office staff and of the client, each with its bytes in base64 and their SHA-256, read through Core\'s asset reader. person_id: a caregiver\'s or staff member\'s ID, or the client\'s person ID. People without a photo are not listed. Optional filter by person.',
  {person_id: id}, ['person_id'], {items: arr(obj({person_id: id, photo: fileOut}), {maxItems: 60})});
tool('profile.update', false, 'Change the signed-in member\'s own profile (My Profile, Edit): name, contact number (phone; empty to remove it), email, or photo (a PNG or JPEG of at most 256 KiB, as base64 with its SHA-256; null to remove it). What is not given is kept. The photo counts toward the ' + FAMILY_FILES + ' files and ' + FAMILY_BYTES / 1024 + ' KiB of the family (files_full).',
  {name: str(1, 120), phone: contactNumber, email, photo: nullable(obj({...upload.properties, mime_type: imageMime}))}, ['name', 'phone', 'email', 'photo'], {profile: profileView});
tool('policy.get', true, 'The agency\'s rules and values: time zone, notice hours, minimum visit, hourly rate, dispute days, billing increment, roles, and the text of every rule (cancelling, shortening, change requests, authorized hours and private pay, substitutes, marks, recorded hours, disputes, family members and access, new services and care plan changes, care log, notes and documents, messages, your profile, notices).',
  {}, [], {agency: str(1, 160), time_zone: timeZone, notice_hours: int(1, 168), minimum_visit_minutes: int(15, 1440), hourly_rate_cents: int(4, 100000), dispute_days: int(1, 60),
    check_in_early_minutes: int(0, 720), billing_increment_minutes: int(1, 60), week_starts_on: {const: 'Monday'}, max_window_days: int(1, 366),
    roles: obj({representative: str(1, 300), scheduler: str(1, 300)}), rules: arr(obj({heading: str(1, 100), text: str(1, 3000)}), {maxItems: 30})});
tool('visits.list', true, 'Visits whose local start date is in a window of at most 62 days (from and to, YYYY-MM-DD, inclusive; default: the current week), oldest first, with caregiver and the family\'s mark, status read now and since when, shift name, address, how it repeats, billing fields, what cancelling now would cost, pending request or offer, and history. Optional status filter on the status read now.',
  {...windowInput, status: {enum: VISIT_READ}}, ['from', 'to', 'status'], {from: date, to: date, items: arr(visitView, {maxItems: 1000})});
tool('visit.get', true, 'One visit with caregiver and mark, status and since when, shift name, address, billing fields, what cancelling now would cost, pending request or offer, and history; for a repeating visit, how it repeats and what cancelling it with all later ones would cancel and cost (repeats.this_and_future); once completed, its care log for a member with the view_timeline access.',
  {id}, [], {visit: visitView});
tool('week.get', true, 'The Monday-to-Sunday week containing a local date (default: today): authorized minutes, counted minutes, pending change minutes, private-pay minutes agreed and not agreed, late-cancellation fees, the amount due from the family in cents, and the visits of each day.',
  {date}, ['date'], {week: weekView});
tool('caregivers.list', true, 'The agency\'s caregiver roster with the name the portal shows (first name and initial), languages, skills, about, the number of this client\'s visits each has completed, the family\'s mark and note, upcoming visits and pending offers. Optional filter by mark. Needs the view_staff_profile access.',
  {mark: {enum: MARKS}}, ['mark'], {items: arr(caregiverView, {maxItems: 200})});
tool('caregiver.get', true, 'One caregiver from the roster with the family\'s mark and note, completed visits, upcoming visits and pending offers. Needs the view_staff_profile access.', {id}, [], {caregiver: caregiverView});
tool('caregiver.mark', false, 'Set the family\'s mark on a caregiver: preferred, do_not_send or none, with an optional note (kept when omitted). The mark is the family\'s own scheduling note; it changes no visit, offer or request, and the agency does not see it.',
  {id, mark: str(1, 40), note: str(0, 500)}, ['note'], {caregiver: caregiverView});
tool('visit.cancel', false, 'Cancel a visit that reads scheduled, awaiting_substitute or unfilled and has not started (needs the cancel_services access). Free up to the notice limit; after it a scheduled visit is a late cancellation, charged at the hourly rate for its length at the notice limit, and needs the representative. A pending offer and a pending change request for the visit are withdrawn. For a repeating visit, scope this_and_future cancels it and every later visit of the same series that can still be cancelled, each charged by its own notice limit; also_cancelled lists the later ones, and visit.get shows them, the total and the offers and requests that would be withdrawn beforehand.',
  {id, scope: {enum: SCOPES, description: 'this (the default) or this_and_future, for a visit with repeats.'}, reason: str(0, 500)}, ['scope', 'reason'],
  {visit: visitView, withdrawn_offer_id: nullable(id), withdrawn_change_id: nullable(id),
    also_cancelled: arr(obj({id, start: time, end: time, late: bool, fee_minutes: minutes, fee_cents: cents, withdrawn_offer_id: nullable(id), withdrawn_change_id: nullable(id)}), {maxItems: 5000}), total_fee_cents: cents});
tool('visit.shorten', false, 'End a scheduled visit that has not started earlier (needs the allow_editing_shifts access): the new end is on a quarter hour, earlier than the current end, and at least the minimum visit after the start. Not possible while a change request is pending.',
  {id, end: time}, [], {visit: visitView});
tool('changes.list', true, 'Change requests with kind, old and new times, agreed private-pay minutes, status read now (lapsed after the earlier start), the time they had to be made by, and the agency\'s reason. Optional filters: visit_id, status.',
  {visit_id: id, status: {enum: CHANGE_READ}}, ['visit_id', 'status'], {items: arr(changeView, {maxItems: 2000})});
tool('change.create', false, 'Ask the agency to move a visit (visit_id, start, end), extend its end (visit_id, end) or add a visit (start, end; optional service, shift_name, address, description, tasks and a preferred caregiver_id). Times on quarter hours, at least the minimum visit, no overlap, made no later than the notice hours before the earlier of the old and new start. If the week of the new start would go above its authorization, counting pending requests, by more than already agreed, accept_private_pay must be true and the account a representative. Adding needs the allow_shift_requests access, moving and extending allow_editing_shifts.',
  {kind: {enum: ['move', 'extend', 'add']}, visit_id: id, start: time, end: time, service: str(1, 80), shift_name: shiftName, address, description: str(0, 600), tasks, caregiver_id: id,
    accept_private_pay: privatePay, note: str(0, 500)},
  ['visit_id', 'start', 'end', 'service', 'shift_name', 'address', 'description', 'tasks', 'caregiver_id', 'accept_private_pay', 'note'], {change: changeView});
tool('change.update', false, 'Update a pending request for a new visit (Update Service): new times, service, shift name, address (null for the care recipient\'s own), description, tasks or preferred caregiver; what is not given is kept. The request is checked again like a new one (notice, minimum, overlap, private pay) and keeps its ID. Needs the allow_editing_shifts access.',
  {id, start: time, end: time, service: str(1, 80), shift_name: shiftName, address: nullable(address), description: str(0, 600), tasks, caregiver_id: nullable(id), accept_private_pay: privatePay, note: str(0, 500)},
  ['start', 'end', 'service', 'shift_name', 'address', 'description', 'tasks', 'caregiver_id', 'accept_private_pay', 'note'], {change: changeView});
tool('plan_changes.list', true, 'Requests to change the care plan, with the agency\'s decision. Optional status filter.', {status: {enum: PLAN_READ}}, ['status'],
  {items: arr(planChange, {maxItems: 500})});
tool('plan_change.create', false, 'Ask the agency to change the care plan, in your own words (for example more help in the mornings, or a new task). The agency reviews it and approves or declines it. Needs the allow_shift_requests access.',
  {description: str(1, 2000)}, [], {plan_change: planChange});
tool('plan_change.withdraw', false, 'Withdraw a care plan request that is still pending. Needs the allow_shift_requests access.', {id}, [], {plan_change: planChange});
tool('timeline.list', true, 'The Timeline: visits in a window of at most 62 days (from, to; default the 14 days before today to 14 days after), each with its service, tasks and, once completed, the care log (actual start and end, tasks done and the caregiver\'s shared note with its attachments), and the documents the agency shared in the window, newest first. Notes and attachments appear only with the view_shift_notes and view_attachments access; the timeline needs view_timeline.',
  windowInput, ['from', 'to'], {from: date, to: date, entries: arr(obj({kind: {enum: ['visit', 'document']}, at: time, visit: nullable(visitView), document: nullable(documentRecord)}), {maxItems: 1500})});
tool('note.get', true, 'One care note the caregiver shared with the family, with its visit and its files (photos), each with the bytes in base64 and their SHA-256, read through Core\'s asset reader. Needs the view_timeline and view_shift_notes access; the files also need view_attachments, without which the note comes with attachments_hidden and no files.',
  {id}, [], {note: noteView, visit_id: id, files: arr(fileOut, {maxItems: 8})});
tool('documents.list', true, 'Documents the agency shared with the family (care plans, assessments, consent forms, receipts and others), newest first, each with its file\'s asset ID, name, type and size. Optional category filter. Needs the view_attachments access.',
  {category: {enum: CATEGORIES}}, ['category'], {items: arr(documentRecord, {maxItems: 200})});
tool('document.get', true, 'One shared document with its file: name, type, the bytes in base64 and their SHA-256, read through Core\'s asset reader; file is null when the task policy does not allow the bytes. Needs the view_attachments access.',
  {id}, [], {document: documentRecord, file: nullable(fileOut)});
tool('messages.list', true, 'The signed-in member\'s messages with the agency\'s office staff, oldest first: the last limit messages (default 200), optionally with one staff member. Each conversation is private between one family member and one staff member; member_id is that family member, whoever sent the message. Each lists its files by name, type and size (message.get returns their bytes), its reactions, and read_by: the other person of the conversation once they have read it. unread: how many messages of the office the signed-in member has not read, by conversation. Reading this list marks nothing as read.',
  {staff_id: id, limit: int(1, 2000)}, ['staff_id', 'limit'], {items: arr(messageView, {maxItems: 2000}), unread: arr(obj({staff_id: id, count: int(1, 2000)}), {maxItems: 20})});
tool('message.get', true, 'One message with its files, each with the bytes in base64 and their SHA-256, read through Core\'s asset reader. A message of another family member\'s conversation is not_found. It needs no access setting.',
  {id}, [], {message: messageView, files: arr(fileOut, {maxItems: MESSAGE_FILES})});
tool('message.send', false, 'Send a message to a member of the agency\'s office staff: a text, up to ' + MESSAGE_FILES + ' files (PDF, PNG or JPEG, at most 256 KiB each, as base64 with their SHA-256), or both. Writing in a conversation also marks it read for you. The files the family sends in all its messages, with the profile photos, are limited to ' + FAMILY_FILES + ' and ' + FAMILY_BYTES / 1024 + ' KiB together (files_full).',
  {staff_id: id, text: str(0, 2000), attachments: messageUploads}, ['text', 'attachments'], {message: messageView});
tool('messages.mark_read', false, 'Mark the conversation with a member of the office staff read up to its last message, as opening it in the portal does: its messages no longer count as unread, and the member is in their read_by. Changes nothing when it was read already.',
  {staff_id: id}, [], {staff_id: id, unread_messages: int(0, 2000)});
tool('message.react', false, 'React to a message of either side with one of the portal\'s five reactions. Each person has one reaction on a message: another one replaces it, null takes it back.',
  {id, reaction: nullable(reaction)}, [], {message: messageView});
tool('notifications.list', true, 'The notifications on the portal\'s bell, newest first: the last limit ones (default 20), each with its type, title, text, time and the object it is about. They are the notices the App recorded for this account that the signed-in member may read, the same it hands to Mail as emails, without those the member deleted; and, from 72 hours before a service the family asked for until it starts, a reminder of it (upcoming_service), which is not sent by email. turned_off_types lists the types the member turned off. A care note\'s notice needs the view_timeline and view_shift_notes access, a shared document\'s the view_attachments access, as the note and the document do. Needs the view_notifications access.',
  {limit: int(1, 200)}, ['limit'], {total: int(0, 8000), items: arr(obj({id: bellId, type: {enum: BELL_TYPES}, title: notice.properties.title, text: notice.properties.text, at: time,
    object_type: notice.properties.object_type, object_id: id}), {maxItems: 200}), turned_off_types: mutedTypes});
tool('notification.delete', false, 'Delete one notification from the bell (Delete Notification). The email already handed to Mail stays in outbound. Needs the view_notifications access.',
  {id: bellId}, [], {deleted_id: bellId, total: int(0, 8000)});
tool('notification.set_type', false, 'Turn a type of notification off (on: false, ShiftCare\'s "Turn off this notification type") or on again. While a type is off, the App records no notice of it, so neither the bell nor Mail gets one; the notices already there stay. Needs the view_notifications access.',
  {type: {enum: BELL_TYPES}, on: bool}, [], {turned_off_types: mutedTypes});
tool('change.withdraw', false, 'Withdraw a change request that is still pending. Needs the access that making it needs: allow_shift_requests for an add, allow_editing_shifts for a move or extend.', {id}, [], {change: changeView});
tool('offers.list', true, 'Substitute offers with the visit, the substitute and the family\'s mark on them, the reply deadline, agreed private-pay minutes and status read now (expired after the deadline). Optional filters: visit_id, status.',
  {visit_id: id, status: {enum: OFFER_READ}}, ['visit_id', 'status'], {items: arr(offerView, {maxItems: 2000})});
tool('offer.respond', false, 'Accept or decline a pending substitute offer by its deadline. Accepting schedules the visit with the substitute; an acceptance that would leave the week above its authorization by more than already agreed needs accept_private_pay from a representative. Declining leaves the visit unfilled.',
  {id, answer: {enum: ['accept', 'decline']}, accept_private_pay: privatePay}, ['accept_private_pay'], {offer: offerView, visit: visitView});
tool('records.list', true, 'Time records with check-in, check-out, recorded and billed minutes, the dispute window, status read now (final once the window has ended with no open dispute) and any dispute. Optional window of at most 62 days on the visit\'s local date (from, to) and status filter. Needs the view_timeline access.',
  {...windowInput, status: {enum: RECORD_READ}}, ['from', 'to', 'status'], {items: arr(recordView, {maxItems: 5000})});
tool('record.dispute', false, 'Dispute a time record once, within its dispute window, with a reason and the check-in and check-out you believe are right. Representative only, with the view_timeline access.',
  {id, reason: str(1, 1000), claimed_check_in: time, claimed_check_out: time}, [], {dispute, record: recordView});
tool('dispute.withdraw', false, 'Withdraw an open dispute. Representative only, with the view_timeline access.', {id}, [], {dispute});
tool('outbound', true, 'Recorded notices as stable CloudEvents in Mail\'s wire format, oldest first: all that the signed-in member may read (as notifications.list), or those after the notice ID given in after. Building them delivers nothing, and no delivery state is reported.',
  {after: str(1, 150)}, ['after'], {total: int(0, 5000), messages: arr(cloudEvent, {maxItems: 5000})});

// ---- Declarations derived from the tools --------------------------------------------------------
const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
for (const surface of contribution.interfaces) {
  if (surface.audience[0] === 'agent') surface.operations = tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}));
}
contribution.events.accepts = events.oneOf.map(e => ({type: e.properties.operation.const, schema_ref: 'schemas/events.schema.json', status: 'implemented'}));
const policies = {
  scenario: {allow: tools.filter(t => t.read_only).map(t => t.name), constraints: {}},
  sandbox: {allow: tools.map(t => t.name), constraints: {}}
};

// ---- Write or check ---------------------------------------------------------------------------
const files = {'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events, 'schemas/state.schema.json': state,
  'contribution/contribution.json': contribution, 'fixtures/policies.json': policies};
const check = process.argv.includes('--check');
for (const [file, value] of Object.entries(files)) {
  const expected = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) {
      console.error('Generated contract drift: ' + file);
      process.exitCode = 1;
    }
  } else fs.writeFileSync(target, expected);
}
if (!process.exitCode) console.log(check ? 'Generated contracts match.' : 'Wrote ' + Object.keys(files).join(', '));
