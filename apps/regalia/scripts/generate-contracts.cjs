#!/usr/bin/env node
'use strict';
// Writes tools.json, the App-owned schemas (seed, events, state), the derived parts of
// contribution/contribution.json and fixtures/policies.json from one set of field definitions, so the record
// shapes in tool results, history and events cannot drift apart.
// Run from anywhere: node scripts/generate-contracts.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'regalia';
const rules = require('../src/rules.cjs');
const {TYPES} = require('../src/notices.cjs');
const forms = require('../src/application.cjs');

const obj = (properties, optional = []) => ({type: 'object', properties,
  required: Object.keys(properties).filter(key => !optional.includes(key)), additionalProperties: false});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const str = (minLength, maxLength) => ({type: 'string', minLength, maxLength});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const id = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const time = {type: 'string', format: 'date-time'};
const date = {type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', description: 'Calendar date YYYY-MM-DD in the university time zone.'};
const clock = {type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$', description: 'Local time HH:MM in the university time zone.'};
const bool = {type: 'boolean'};
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const email = {type: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', maxLength: 254};
const timeZone = {type: 'string', minLength: 1, maxLength: 64, pattern: '^[A-Za-z0-9_+/-]+$'};
const sha256 = {type: 'string', pattern: '^[a-f0-9]{64}$'};
// Stored statuses are checked by validateSeed so that a wrong status is rejected with a clear message.
const status = kind => ({type: 'string', minLength: 1, maxLength: 40, description: 'Stored status: ' + rules.STORED[kind].join(', ') + '.'});
const mode = {enum: rules.MODES};
const result = {enum: rules.RESULTS};
const embargo = {enum: rules.EMBARGO_MONTHS};
const NOTICE_TYPES = Object.keys(TYPES);

// ---- Seed ---------------------------------------------------------------------------------------
const history = arr(obj({at: time, action: str(1, 80), note: str(0, 600)}, ['note']), {maxItems: 200});
const student = obj({name: str(1, 120), email, program: str(1, 160), department: str(1, 160), degree: {const: 'PhD'}});
const university = obj({name: str(1, 160), graduate_office: str(1, 160), office_email: email, time_zone: timeZone});
const term = obj({name: str(1, 60), deposit_deadline: time, closure_days: arr(date, {maxItems: 400, uniqueItems: true}), updated_at: nullable(time)});
const person = obj({person_id: id, name: str(1, 120), email, title: str(0, 120), department: str(0, 160), institution: str(1, 160), external: bool});
const versionFields = {id, number: int(1, 1000), asset_id: id, filename: str(1, 200), mime_type: {enum: ['application/pdf', 'text/plain']}, bytes: int(0, 16384),
  sha256, at: time, available: bool};
const documentKind = {enum: ['dissertation', 'other', ...forms.FILE_TYPES, 'feedback']};
const document = obj({id, title: str(1, 200), kind: documentKind, created_at: time, updated_at: time, history,
  versions: arr(obj(versionFields), {maxItems: 64})});
const response = obj({member_id: id, response: {enum: ['accepted', 'declined']}, at: time});
const proposalFields = {id, chair_id: id, member_ids: arr(id, {minItems: 3, maxItems: 8}), note: str(0, 1000), status: status('proposal'),
  responses: arr(response, {maxItems: 100}), decided_at: nullable(time), decision_reason: nullable(str(0, 1000)), created_at: time, updated_at: time, history};
const proposal = obj(proposalFields);
const defenseFields = {id, proposal_id: id, date, time: clock, room: str(1, 160), mode, status: status('defense'), result: nullable(result), result_at: nullable(time),
  created_at: time, updated_at: time, history};
const defense = obj(defenseFields);
const review = obj({result: {enum: ['approved', 'changes_required']}, changes: arr(str(1, 500), {maxItems: 50}), at: time});
const submissionFields = {id, kind: {enum: ['committee_copy', 'format']}, defense_id: nullable(id), document_id: id, version_id: id, version_number: int(1, 1000),
  sha256, status: str(1, 40), within_delay: bool, review: nullable(review), created_at: time, updated_at: time, history};
const submission = obj(submissionFields);
const delayFields = {id, defense_id: id, requested_until: time, reason: str(0, 1000), status: status('delay'), until: nullable(time), decided_at: nullable(time),
  created_at: time, updated_at: time, history};
const delay = obj(delayFields);
const deposit = obj({id, status: {enum: ['deposited']}, defense_id: id, document_id: id, version_id: id, version_number: int(1, 1000), sha256, embargo_months: embargo, created_at: time});
const noticeId = {type: 'string', pattern: '^regalia-[a-f0-9]{8,64}$'};
const notice = obj({id: noticeId, type: {enum: NOTICE_TYPES}, object_type: {enum: [...new Set(Object.values(TYPES))]}, object_id: id, sequence: int(1, 10000), at: time,
  title: str(1, 200), text: str(1, 4000)});
// The application. Text fields may be empty until the first submission, which checks what is required.
const phone = {type: 'string', maxLength: 40, pattern: '^$|^[0-9+()./ x-]{7,40}$'};
const emptyOr = pattern => ({type: 'string', maxLength: 254, pattern: '^$|' + pattern});
const personalFields = {...Object.fromEntries(Object.keys(forms.PERSONAL).map(k => [k, str(0, 160)])), orcid: emptyOr('^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$'),
  permanent_phone: phone, current_phone: phone, permanent_address: str(0, 400), current_address: str(0, 400), permanent_email: emptyOr('^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$')};
const words = arr(str(1, 80), {maxItems: 12});
const informationFields = {title: str(0, 200), semester: str(0, 60), type: {enum: forms.WORK_TYPES}, abstract: str(0, 4000), keywords: words, subjects: words,
  language: {enum: ['', ...forms.LANGUAGES]}, previously_published: str(0, 1000), embargo_months: nullable(embargo)};
const attachmentFields = {document_id: id, type: {enum: [...forms.FILE_TYPES, 'feedback']}, at: time, removed_at: nullable(time), submission_id: nullable(id)};
const applicationFields = {id, created_at: time, updated_at: time, submitted_at: nullable(time), personal: obj(personalFields),
  licenses: obj({repository: nullable(time), database: nullable(time)}), information: obj(informationFields),
  attachments: arr(obj(attachmentFields), {maxItems: 64}), messages: arr(obj({at: time, text: str(1, 2000)}), {maxItems: 200})};
const application = obj({...applicationFields, history});
const counters = obj({document: int(0, 1000000), proposal: int(0, 1000000), defense: int(0, 1000000), submission: int(0, 1000000), delay: int(0, 1000000), deposit: int(0, 1000000)});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:regalia:seed:1',
  title: 'Regalia student account',
  description: 'One doctoral student\'s account in a graduate-degree portal: the student, the university and its time zone, the term calendar, the faculty directory, documents with immutable versions, committee proposals with member responses, defense requests, committee-copy and format submissions (immutable snapshots), delay requests, the deposit, the submission application, recorded notices and the per-kind ID counters.',
  ...obj({account_id: id, owner_person_id: id, student, university, term, people: arr(person, {maxItems: 100}), documents: arr(document, {maxItems: 64}),
    proposals: arr(proposal, {maxItems: 200}), defenses: arr(defense, {maxItems: 50}), submissions: arr(submission, {maxItems: 500}), delays: arr(delay, {maxItems: 200}),
    deposits: arr(deposit, {maxItems: 1}), application: nullable(application), notices: arr(notice, {maxItems: 2000}), counters})
};

// ---- Events -----------------------------------------------------------------------------------
const event = (operation, payload) => obj({event_id: id, at: time, operation: {const: operation}, payload});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:regalia:events:1',
  title: 'Regalia Infra events', description: 'Actions of committee members, the Graduate Office, the chair and the format reviewer, applied by Infra at the time the Task chooses.',
  oneOf: [
    event('regalia.member.responded', obj({proposal_id: id, member_id: id, response: {enum: ['accepted', 'declined']}})),
    event('regalia.office.committee_decided', obj({proposal_id: id, decision: {enum: ['approved', 'rejected']}, reason: str(1, 1000)}, ['reason'])),
    event('regalia.chair.delay_decided', obj({delay_id: id, decision: {enum: ['approved', 'declined']}, until: time}, ['until'])),
    event('regalia.format.reviewed', obj({submission_id: id, result: {enum: ['approved', 'changes_required']}, changes: arr(str(1, 500), {maxItems: 50}),
      feedback: obj({asset_id: id, filename: str(1, 200), mime_type: versionFields.mime_type, bytes: int(0, 16384), sha256})}, ['feedback'])),
    event('regalia.defense.result_recorded', obj({defense_id: id, result})),
    event('regalia.term.updated', obj({deposit_deadline: time, closure_days: arr(date, {maxItems: 400})}, ['deposit_deadline', 'closure_days']))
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
function tool(name, readOnly, description, input, optional, out) {
  const properties = readOnly ? input : {...input, expected_version: version, request_id: str(1, 200)};
  tools.push({name: APP + '.' + name, description, read_only: readOnly, scope: APP + '.' + name, resource_target: 'current account',
    inputSchema: obj(properties, optional), outputSchema: output(readOnly, out)});
}
const memberView = obj({person_id: id, name: str(1, 120), external: bool, response: {enum: ['accepted', 'declined', 'none']}});
const proposalView = obj({...proposalFields, chair_name: str(1, 120), members: arr(memberView, {maxItems: 8})});
const lockView = obj({locked: bool, since: nullable(date), defense_id: nullable(id)});
const defenseView = obj({...defenseFields, start: time, last_request_date: date, committee_lock_starts: date, copy_deadline_derived: time, copy_deadline: time,
  delay_limit: time, approved_delay_id: nullable(id), open_delay_id: nullable(id), copy_open: bool, delay_request_open: bool, current_copy_id: nullable(id),
  copy_ids: arr(id, {maxItems: 500}), delays: arr(delay, {maxItems: 200}), local_today: date});
const versionView = obj({document_id: id, document_title: str(1, 200), document_kind: documentKind, version_id: id, number: int(1, 1000),
  filename: str(1, 200), mime_type: versionFields.mime_type, bytes: int(0, 16384), sha256, added_at: time,
  format_status: {enum: ['not_submitted', ...rules.STORED.format]}, format_submission_id: nullable(id), format_reviewed_at: nullable(time), format_changes: arr(str(1, 500), {maxItems: 50})});
const file = obj({filename: str(1, 200), mime_type: versionFields.mime_type, base64: {type: 'string', maxLength: 88000}, sha256});
const cloudEvent = JSON.parse(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'), 'utf8'));
const depositView = obj({record: nullable(deposit), deadline: time, open: bool, reason: nullable({enum: ['already_deposited', 'no_pass', 'deadline_passed']}), message: str(1, 300)});

tool('status.get', true, 'Every milestone of the degree read now: the student and university, the committee in force and any pending proposal with the lock, the active or latest defense request with its derived deadlines, delay requests and committee copies, the defense result, every document version with its format-review status, and the deposit (its record, deadline, whether it is open now and, if not, why).',
  {}, [], {account: obj({account_id: id, owner_person_id: id, ...student.properties}), university, now: time, today: date,
    committee: obj({in_force: nullable(proposalView), pending: nullable(proposalView), lock: lockView}), defense: nullable(defenseView), defense_result: nullable(result),
    versions: arr(versionView, {maxItems: 4096}), format_in_review_id: nullable(id), deposit: depositView, term});
tool('policy.get', true, 'The portal\'s rules page: time zone, the 21-day scheduling and lock rule, the 14-day committee-copy rule, delays of up to three business days, format review, deposit and embargo choices, notices, and the term calendar with its closure days and deposit deadline.',
  {}, [], {university: str(1, 160), graduate_office: str(1, 160), time_zone: timeZone, schedule_days: int(1, 365), copy_days: int(1, 365), delay_business_days: int(1, 30),
    embargo_months: arr(int(0, 60), {maxItems: 10}), defense_modes: arr(mode, {maxItems: 5}), term: obj({name: str(1, 60), deposit_deadline: time, closure_days: arr(date, {maxItems: 400})}),
    rules: arr(obj({heading: str(1, 100), text: str(1, 3000)}), {maxItems: 30})});
tool('documents.list', true, 'Documents with their immutable versions (metadata only: number, filename, type, size, SHA-256, time added).',
  {}, [], {items: arr(document, {maxItems: 64})});
tool('document.get', true, 'One document and a selected version (default: the latest), with the version\'s bytes as base64 and SHA-256 when the task policy allows reading them; otherwise file is null.',
  {id, version: int(1, 1000)}, ['version'], {document, version_id: id, version_number: int(1, 1000), file: nullable(file)});
tool('document.add', false, 'Add a file as a new document (title, optional kind) or as the next version of an existing document (id). PDF or UTF-8 text, at most 16 KB, with its base64 bytes and SHA-256. Versions are immutable.',
  {id, title: str(1, 200), kind: {enum: ['dissertation', 'other']}, file}, ['id', 'title', 'kind'], {id, version_id: id, number: int(1, 1000)});
tool('committee.get', true, 'The committee in force, any proposal waiting for the office, every proposal with member responses and decisions, the committee lock, and the faculty directory (person IDs, departments, and who is external).',
  {}, [], {in_force: nullable(proposalView), pending: nullable(proposalView), proposals: arr(proposalView, {maxItems: 200}), lock: lockView, directory: arr(person, {maxItems: 100})});
tool('committee.propose', false, 'Propose a committee: a chair and at least three other members by person ID, exactly one of the other members external. Not while another proposal waits, and not from the 21st day before a requested defense.',
  {chair_id: id, member_ids: arr(id, {minItems: 1, maxItems: 8}), note: str(0, 1000)}, ['note'], {proposal: proposalView});
tool('committee.withdraw', false, 'Withdraw a committee proposal that is still waiting for the office.', {id}, [], {proposal: proposalView});
tool('defense.get', true, 'A defense request (default: the active one, else the latest) with its start, derived deadlines (last request date, committee lock, committee copy, delay limit), delay requests and committee copies, plus every defense request.',
  {id}, ['id'], {defense: nullable(defenseView), items: arr(defenseView, {maxItems: 50})});
tool('defense.request', false, 'Request a defense date, time, room and mode once a committee is approved, at least 21 days ahead. The committee copy is then due at 23:59 on the 14th day before; the committee locks from the 21st day before.',
  {date, time: clock, room: str(1, 160), mode}, [], {defense: defenseView, notice_id: noticeId});
tool('defense.reschedule', false, 'Change a requested defense before it starts: a new date at least 21 days ahead (moves the deadlines and voids an open or approved delay), or a new time, room or mode on the same date (moves nothing). Earlier committee copies are kept.',
  {id, date, time: clock, room: str(1, 160), mode}, ['date', 'time', 'room', 'mode'], {defense: defenseView, changed: arr({enum: ['date', 'time', 'room', 'mode']}, {maxItems: 4}), voided_delay_ids: arr(id, {maxItems: 200})});
tool('defense.cancel', false, 'Cancel a requested defense before it starts. An open or approved delay is voided, the committee unlocks, and earlier submissions stay readable.',
  {id, reason: str(0, 500)}, ['reason'], {defense: defenseView, voided_delay_ids: arr(id, {maxItems: 200})});
tool('submissions.list', true, 'Committee copies and format submissions (immutable snapshots) with kind, defense request, document version, SHA-256, time and review result. Optional filters: kind, status, defense_id.',
  {kind: {enum: ['committee_copy', 'format']}, status: {enum: [...rules.STORED.committee_copy, ...rules.STORED.format]}, defense_id: id}, ['kind', 'status', 'defense_id'], {items: arr(submission, {maxItems: 500})});
tool('submission.get', true, 'One submission snapshot.', {id}, [], {submission});
tool('copy.submit', false, 'Submit a document version as the committee copy of the active defense request, before its deadline or within an approved delay. The exact version is recorded; a later version does not replace it.',
  {version_id: id}, [], {submission, defense: defenseView});
tool('delay.request', false, 'Ask the chair to delay the committee copy of the active defense request to a time (until) after the deadline and no later than 23:59 on the third business day after the deadline date. Asked before the deadline that follows from the current defense date; one request waits at a time.',
  {until: time, reason: str(0, 1000)}, ['reason'], {delay, defense: defenseView});
tool('format.submit', false, 'Submit a document version for format review. One submission is in review at a time, and each version is reviewed once.',
  {version_id: id}, [], {submission});
const all = fields => obj(fields, Object.keys(fields));
const brief = obj({person_id: id, name: str(1, 120), email});
const issue = obj({code: str(1, 60), message: str(1, 600)});
const applicationView = {application: nullable(obj({...applicationFields,
  attachments: arr(obj({...attachmentFields, filename: str(1, 200), mime_type: versionFields.mime_type, bytes: int(0, 16384)}), {maxItems: 64}),
  status: {enum: Object.keys(forms.STATUS)}, status_label: {enum: Object.values(forms.STATUS)}, account_email: email, chair: nullable(brief), members: arr(brief, {maxItems: 8}),
  defense_date: nullable(date), manuscript: nullable(obj({document_id: id, version_id: id, number: int(1, 1000), filename: str(1, 200), bytes: int(0, 16384), added_at: time})),
  submitted_version: nullable(obj({version_id: id, number: int(1, 1000), submission_id: id, submitted_at: time})), review: nullable(review),
  missing: arr(obj({section: str(1, 40), field: str(1, 40), label: str(1, 60)}), {maxItems: 40}), can: obj({edit: bool, files: bool, manuscript: bool, submit: bool}), submit_blocked: nullable(issue)})),
  activity: arr(obj({at: time, by: str(1, 160), text: str(1, 30000)}), {maxItems: 2000})};
tool('application.get', true, 'The submission application: the form (personal information, licenses, document information), its files, its status (in_progress, submitted, needs_correction, corrections_received, approved, deposited), what is still missing, what can be changed now, the latest review, and the activity list, newest first. Null before it is started.',
  {}, [], applicationView);
tool('application.update', false, 'Fill in fields of the application; the first call starts it, prefilled from the degree record, and may be empty. Only the fields given change; an empty string or list clears one. Closed after the first submission.',
  {personal: all(personalFields), licenses: all({repository: bool, database: bool}), information: all(informationFields)}, ['personal', 'licenses', 'information'], {started: bool, changed: arr(str(1, 80), {maxItems: 60}), ...applicationView});
tool('application.add_file', false, 'Add a supplemental, source or administrative file to the application: PDF or UTF-8 text, at most 16 KB. Before the first submission or while corrections are asked for. The manuscript itself is added with regalia.document.add.',
  {type: {enum: forms.FILE_TYPES}, file}, [], {document_id: id, ...applicationView});
tool('application.remove_file', false, 'Remove a supplemental, source or administrative file from the application, by its document ID. The document stays readable.', {document_id: id}, [], applicationView);
tool('application.submit', false, 'Submit the application, or resubmit it after corrections: every required field must be filled in, and the latest manuscript version, named in version_id, goes to format review. The same review rules apply as for regalia.format.submit.',
  {version_id: id}, [], {submission, ...applicationView});
tool('application.message', false, 'Leave a message for the graduate office on the application. It appears in the activity list.', {text: str(1, 2000)}, [], applicationView);
tool('deposit.submit', false, 'Deposit the dissertation: a version with its own format approval and an embargo of 0, 6, 12 or 24 months, after a pass and before the term\'s deposit deadline. Final; the receipt is the returned deposit record.',
  {version_id: id, embargo_months: embargo}, [], {deposit});
tool('outbound', true, 'Recorded notices as stable CloudEvents in Mail\'s wire format, oldest first: all of them, or those after the notice ID given in after. Building them delivers nothing, and no delivery state is reported.',
  {after: str(1, 150)}, ['after'], {total: int(0, 2000), messages: arr(cloudEvent, {maxItems: 2000})});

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
