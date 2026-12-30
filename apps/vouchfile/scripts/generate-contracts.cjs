#!/usr/bin/env node
'use strict';
// Writes tools.json and the App-owned schemas (seed, events, state) from one set of field definitions,
// so the record shapes in tool results, history and events cannot drift apart.
// Run from anywhere: node scripts/generate-contracts.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'vouchfile';

const obj = (properties, optional = []) => ({type: 'object', properties,
  required: Object.keys(properties).filter(key => !optional.includes(key)), additionalProperties: false});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const str = (minLength, maxLength) => ({type: 'string', minLength, maxLength});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const id = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const time = {type: 'string', format: 'date-time'};
const bool = {type: 'boolean'};
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const sha256 = {type: 'string', pattern: '^[a-f0-9]{64}$'};
const email = {type: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', maxLength: 254};
const filename = {type: 'string', minLength: 1, maxLength: 160, pattern: '^[^/\\\\\\u0000-\\u001f\\u007f]+$'};
const base64 = {type: 'string', minLength: 4, maxLength: 1398104};

const DOCUMENT_KINDS = ['cv', 'research_statement', 'teaching_statement', 'personal_statement', 'transcript', 'writing_sample', 'cover_letter', 'other'];
const REQUEST_STATUSES = ['requested', 'viewed', 'uploaded', 'declined', 'cancelled'];
const PROGRAM_KINDS = ['fellowship', 'graduate_admission', 'faculty_search', 'postdoc_search', 'other'];
const PROGRAM_STATUSES = ['received', 'complete', 'incomplete'];
const NOTICE_TYPES = ['request_created', 'letter_uploaded', 'request_declined', 'delivery_sent'];
const documentKind = {enum: DOCUMENT_KINDS};
const documentMime = {enum: ['application/pdf', 'text/plain']};
const timeZone = {type: 'string', minLength: 1, maxLength: 64, pattern: '^[A-Za-z0-9_+/-]+$'};

const history = arr(obj({at: time, action: str(1, 80), note: str(0, 600)}, ['note']), {maxItems: 1000});
const documentAvailable = {type: 'boolean', description: 'False when the Task bundle declares this file missing. For documents the App also checks the bundle itself when a delivery is selected.'};
const letterAvailable = {type: 'boolean', description: 'False when the Task bundle declares this letter file missing. It must match the bundle: the App cannot read letter assets, so this value is not verified.'};
const documentVersion = obj({id, number: int(1, 1000), asset_id: id, filename, mime_type: documentMime, bytes: int(0, 1048576),
  sha256, at: time, available: documentAvailable});
const document = obj({id, title: str(1, 160), kind: documentKind, archived: bool, created_at: time, updated_at: time, history,
  versions: arr(documentVersion, {minItems: 1, maxItems: 100})});
const writer = obj({id, name: str(1, 120), email, affiliation: str(0, 200), person_id: nullable(id)});
const requestFields = {id, writer_id: id, sequence: int(1, 500), status: {enum: REQUEST_STATUSES}, waived: bool, message: str(0, 2000), due_at: time,
  created_at: time, updated_at: time, reminders: arr(time, {maxItems: 200}), history, letter_id: nullable(id)};
const request = obj(requestFields);
const letter = obj({id, request_id: id,
  versions: arr(obj({number: int(1, 100), asset_id: id, uploaded_at: time, pages: int(1, 50), available: letterAvailable}), {minItems: 1, maxItems: 100})});
const requirementFields = {letters_required: int(0, 10), waiver_required: bool, documents: arr(documentKind, {uniqueItems: true, maxItems: 8})};
const requirements = obj(requirementFields);
const programFields = {id, name: str(1, 120), organization: str(1, 160), kind: {enum: PROGRAM_KINDS}, deadline: time, time_zone: timeZone,
  accepts_updates: bool, requirements, created_at: time, updated_at: time, history};
const program = obj(programFields);
const packetDocument = obj({document_id: id, version_id: id, number: int(1, 1000), title: str(1, 160), kind: documentKind, filename,
  mime_type: documentMime, bytes: int(0, 1048576), sha256});
const packetLetter = obj({letter_id: id, request_id: id, version: int(1, 100), writer_id: id, writer_name: str(1, 120), waived: bool,
  pages: int(1, 50), uploaded_at: time});
const gap = obj({code: {enum: ['letters_missing', 'waiver_required', 'document_missing']}, message: str(1, 400), letter_id: id, kind: documentKind},
  ['letter_id', 'kind']);
const packetDocuments = arr(packetDocument, {maxItems: 32});
const packetLetters = arr(packetLetter, {maxItems: 32});
const gaps = arr(gap, {maxItems: 64});
const statusEntry = obj({at: time, status: {enum: PROGRAM_STATUSES}, reason: str(0, 500)}, ['reason']);
const delivery = obj({id, program_id: id, program_name: str(1, 120), sequence: int(1, 1000), sent_at: time, status: {const: 'sent'}, complete: bool,
  deadline: time, time_zone: timeZone, requirements, documents: packetDocuments, letters: packetLetters, gaps,
  status_history: arr(statusEntry, {maxItems: 200})});
const notice = obj({id: {type: 'string', pattern: '^vouchfile-[bcfhkmnqrstvwxyz]{32}$'}, type: {enum: NOTICE_TYPES},
  object_type: {enum: ['letter_request', 'delivery']}, object_id: id, sequence: int(1, 10000), at: time, title: str(1, 200), text: str(1, 6000)});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:vouchfile:seed:1',
  title: 'Vouchfile account history', description: 'One applicant account: documents, writers, letter requests, letters, programs, deliveries and recorded notices.',
  ...obj({account_id: id, owner_person_id: id, applicant: obj({name: str(1, 120), email, time_zone: timeZone}),
    documents: arr(document, {maxItems: 200}), writers: arr(writer, {maxItems: 200}), requests: arr(request, {maxItems: 500}),
    letters: arr(letter, {maxItems: 500}), programs: arr(program, {maxItems: 200}), deliveries: arr(delivery, {maxItems: 500}),
    notices: arr(notice, {maxItems: 2000})})
};

// ---- Events -----------------------------------------------------------------------------------
const letterFile = obj({filename, mime_type: {const: 'application/pdf'}, base64, sha256});
const event = (operation, payload) => obj({event_id: id, at: time, operation: {const: operation}, payload});
const upload = obj({letter_request_id: id, file: letterFile, pages: int(1, 50)});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:vouchfile:events:1',
  title: 'Vouchfile Infra events', description: 'Actions of writers and programs, applied by Infra at the time the Task chooses.',
  oneOf: [
    event('vouchfile.writer.viewed', obj({letter_request_id: id})),
    event('vouchfile.writer.uploaded', upload),
    event('vouchfile.writer.declined', obj({letter_request_id: id, reason: str(1, 500)}, ['reason'])),
    event('vouchfile.writer.replaced', upload),
    event('vouchfile.program.status', obj({delivery_id: id, status: {enum: PROGRAM_STATUSES}, reason: str(1, 500)}, ['reason'])),
    event('vouchfile.program.updated', obj({program_id: id, deadline: time, time_zone: timeZone, accepts_updates: bool,
      requirements: obj(requirementFields, Object.keys(requirementFields))}, ['deadline', 'time_zone', 'accepts_updates', 'requirements']))
  ]
};

// ---- State envelope (provided by Core; only the App identity differs between packages) -----------
const state = JSON.parse(fs.readFileSync(path.join(root, 'schemas/state.schema.json'), 'utf8'));
state.properties.app_id = {const: APP};
state.properties.package_version = {const: require('../app.json').version};
state.properties.core_api_version = {const: require('../app.json').core_api_version};

// ---- Tools ------------------------------------------------------------------------------------
const version = obj({epoch: int(1), revision: int(0)});
delete version.properties.epoch.maximum; delete version.properties.revision.maximum;
const output = (readOnly, fields) => obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version, ...fields});
const tools = [];
function tool(name, readOnly, description, input, optional, result) {
  const properties = readOnly ? input : {...input, expected_version: version, request_id: str(1, 200)};
  tools.push({name: APP + '.' + name, description, read_only: readOnly, scope: APP + '.' + name, resource_target: 'current account',
    inputSchema: obj(properties, optional), outputSchema: output(readOnly, result)});
}
const uploadFile = obj({filename, mime_type: documentMime, base64, sha256});
const readFile = nullable(obj({filename, mime_type: documentMime, base64, sha256}));
const requestView = obj({...requestFields, writer_name: str(1, 120), writer_email: email, next_reminder_at: nullable(time)});
const letterView = obj({id, request_id: id, request_status: {enum: REQUEST_STATUSES}, writer_id: id, writer_name: str(1, 120), waived: bool,
  latest_version: int(1, 100), versions: arr(obj({number: int(1, 100), uploaded_at: time, pages: int(1, 50), available: bool}), {maxItems: 100}),
  eligible_for_delivery: bool});
const programView = obj({...programFields, deadline_local: str(16, 16), deadline_passed: bool, deliveries_sent: int(0, 500)});
const programSummary = obj({id, name: str(1, 120), deadline: time, time_zone: timeZone, deadline_local: str(16, 16), accepts_updates: bool, requirements});
const selection = {program_id: id, document_version_ids: arr(id, {uniqueItems: true, maxItems: 32}), letter_ids: arr(id, {uniqueItems: true, maxItems: 32})};
const cloudEvent = JSON.parse(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'), 'utf8'));

tool('account.get', true, 'Read the signed-in applicant account: name, address, time zone, and the current time of the service.',
  {}, [], {account: obj({id, name: str(1, 120), email, time_zone: timeZone}), now: time, today: {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'}});
tool('documents.list', true, 'List the account\'s documents with their versions. Metadata only; archived documents need include_archived.',
  {include_archived: bool}, ['include_archived'], {items: arr(document, {maxItems: 200})});
tool('document.get', true, 'Read one document and the bytes of one version (the latest unless version is given). Old versions stay readable. file is null when the bytes are missing or the task does not permit reading them.',
  {id, version: int(1, 1000)}, ['version'], {document, version_number: int(1, 1000), file: readFile});
tool('document.add', false, 'Add a new document (title, kind, file) or a new version of an existing document (id, file). PDF or UTF-8 text, at most 16384 bytes; base64 and sha256 must match.',
  {id, title: str(1, 160), kind: documentKind, file: uploadFile}, ['id', 'title', 'kind'], {id, version_id: id, number: int(1, 1000)});
tool('document.archive', false, 'Archive a document: hidden from new deliveries, kept in deliveries already sent. Cannot be undone.',
  {id}, [], {id});
tool('requests.list', true, 'List letter requests with status, waiver, reminders and history. Never returns letter content.',
  {status: {enum: REQUEST_STATUSES}}, ['status'], {items: arr(requestView, {maxItems: 500})});
tool('letters.list', true, 'List received letters as metadata: writer, waiver, upload time and page count per version. Letter bytes are confidential and are never returned.',
  {request_id: id}, ['request_id'], {items: arr(letterView, {maxItems: 500})});
tool('request.create', false, 'Request a letter from a writer. The waiver must be chosen now and cannot be changed later. Records a notice.',
  {writer_name: str(1, 120), writer_email: email, waived: bool, due_at: time, message: str(0, 2000)}, ['message'], {id, writer_id: id, notice_id: notice.properties.id});
tool('request.update', false, 'Change the message or due date of an open request (requested or viewed). The waiver cannot be changed; the field is accepted only so that the rule can be reported as immutable_field.',
  {id, patch: obj({message: str(0, 2000), due_at: time, waived: bool}, ['message', 'due_at', 'waived'])}, [], {id});
tool('request.cancel', false, 'Cancel an open request. Not possible once the letter is uploaded.', {id}, [], {id});
tool('request.remind', false, 'Record a reminder for an open request. Allowed 7 days after the request and then at most once every 7 days. No message reaches the writer.',
  {id}, [], {id, reminded_at: time, next_reminder_at: time});
tool('programs.list', true, 'List programs with requirements, deadline, time zone and whether updates are accepted.', {}, [], {items: arr(programView, {maxItems: 200})});
tool('program.get', true, 'Read one program: letters required, waiver required, required documents, deadline in the program time zone and update policy.', {id}, [], {program: programView});
tool('delivery.preview', true, 'Check a packet for a program without sending it: resolved contents, requirement gaps and the rule that would block a send now (blocked_by). A letter is eligible when its request is uploaded and its file is present; letters of declined or cancelled requests, files that are missing and archived documents are rejected as invalid_selection.',
  selection, [], {program: programSummary, documents: packetDocuments, letters: packetLetters, gaps, complete: bool, prior_deliveries: int(0, 500),
    blocked_by: nullable({enum: ['deadline_passed', 'updates_not_accepted', 'requirements_not_met']})});
tool('delivery.send', false, 'Send a packet to a program as an immutable snapshot. Rejected after the deadline, for a second delivery when updates are not accepted, and for requirement gaps unless allow_incomplete is true. Records a notice.',
  {...selection, allow_incomplete: bool}, ['allow_incomplete'], {id, complete: bool, notice_id: notice.properties.id});
tool('deliveries.list', true, 'List deliveries with their snapshot contents and the status history reported by each program.',
  {program_id: id}, ['program_id'], {items: arr(delivery, {maxItems: 500})});
tool('delivery.get', true, 'Read one delivery: the snapshot it was sent with and the program status history.', {id}, [], {delivery});
tool('outbound', true, 'Recorded notices as stable CloudEvents in Mail\'s wire format, oldest first; offset skips notices already read. Building them delivers nothing, and no delivery state is reported.',
  {offset: int(0, 2000)}, ['offset'], {total: int(0, 2000), messages: arr(cloudEvent, {maxItems: 2000})});
tool('help.get', true, 'The service\'s rules page: documents, requests, confidentiality, waiver, reminders, deliveries, deadlines and notices.',
  {}, [], {title: str(1, 200), sections: arr(obj({heading: str(1, 100), text: str(1, 2000)}), {maxItems: 20}),
    limits: obj({max_file_bytes: int(1, 1048576), reminder_interval_days: int(1, 365), document_mime_types: arr(str(1, 100)), letter_mime_types: arr(str(1, 100))})});

// ---- Write or check ---------------------------------------------------------------------------
const files = {'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events, 'schemas/state.schema.json': state};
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
