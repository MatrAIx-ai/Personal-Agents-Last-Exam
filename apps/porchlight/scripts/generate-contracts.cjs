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
const {MARKS} = require('../src/operations.cjs');
const {TYPES} = require('../src/notices.cjs');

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
const NOTICE_TYPES = Object.keys(TYPES);

// ---- Seed ---------------------------------------------------------------------------------------
const history = arr(obj({at: time, action: str(1, 80), note: str(0, 600)}, ['note']), {maxItems: 200});
const visitHistory = arr(obj({at: time, action: str(1, 80), start: time, end: time, caregiver_id: nullable(id), note: str(0, 600)}, ['note']), {minItems: 1, maxItems: 200});
const account = obj({name: str(1, 120), email, role: {enum: ['representative', 'scheduler']}, relationship: str(0, 120)});
const client = obj({person_id: nullable(id), name: str(1, 120), address: str(0, 300), notes: str(0, 1000)});
const agency = obj({name: str(1, 160), phone: str(0, 40), email, time_zone: timeZone, notice_hours: int(1, 168), minimum_visit_minutes: int(15, 1440),
  hourly_rate_cents: int(4, 100000), dispute_days: int(1, 60), check_in_early_minutes: int(0, 720)});
const period = obj({id, weekly_minutes: int(0, 10080), from: date, until: nullable(date), created_at: time});
const authorization = obj({payer: str(1, 160), reference: str(0, 80), periods: arr(period, {minItems: 1, maxItems: 500})});
const caregiver = obj({id, name: str(1, 120), person_id: nullable(id), languages: arr(str(1, 40), {maxItems: 10}), skills: arr(str(1, 80), {maxItems: 20}),
  mark: {enum: MARKS}, note: str(0, 500), marked_at: nullable(time)});
const visitFields = {id, start: time, end: time, caregiver_id: nullable(id), status: storedStatus('visit'), cancelled_by: nullable({enum: ['family', 'agency']}),
  cancel_reason: nullable(str(0, 500)), late: bool, fee_minutes: minutes, fee_cents: cents, created_at: time, updated_at: time, history: visitHistory};
const visit = obj(visitFields);
const changeFields = {id, kind: {enum: ['move', 'extend', 'add']}, visit_id: nullable(id), start: time, end: time, previous_start: nullable(time), previous_end: nullable(time),
  lapses_at: time, week: date, agreed_minutes: minutes, status: storedStatus('change'), reason: nullable(str(0, 500)), note: str(0, 500),
  result_visit_id: nullable(id), decided_at: nullable(time), created_at: time, updated_at: time, history};
const change = obj(changeFields);
const offerFields = {id, visit_id: id, caregiver_id: id, respond_by: time, week: date, agreed_minutes: minutes, status: storedStatus('offer'),
  answered_at: nullable(time), created_at: time, updated_at: time, history};
const offer = obj(offerFields);
const recordFields = {id, visit_id: id, check_in: time, check_out: time, recorded_minutes: int(1, 2880), billed_minutes: int(0, 2880), original_billed_minutes: int(0, 2880),
  dispute_until: time, dispute_id: nullable(id), status: storedStatus('record'), created_at: time, updated_at: time, history};
const record = obj(recordFields);
const dispute = obj({id, record_id: id, reason: str(1, 1000), claimed_check_in: time, claimed_check_out: time, claimed_billed_minutes: int(0, 2880),
  status: storedStatus('dispute'), billed_minutes_before: int(0, 2880), billed_minutes_after: nullable(int(0, 2880)), decision_reason: nullable(str(0, 500)),
  decided_at: nullable(time), created_at: time, updated_at: time, history});
const noticeId = {type: 'string', pattern: '^porchlight-[a-f0-9]{8,64}$'};
const notice = obj({id: noticeId, type: {enum: NOTICE_TYPES}, object_type: {enum: [...new Set(Object.values(TYPES))]}, object_id: id, sequence: int(1, 10000), at: time,
  title: str(1, 200), text: str(1, 4000)});
const counters = obj({visit: int(0, 1000000), change: int(0, 1000000), offer: int(0, 1000000), record: int(0, 1000000), dispute: int(0, 1000000), authorization: int(0, 1000000)});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:porchlight:seed:1',
  title: 'Porchlight account history',
  description: 'One family account of one home-care client and one agency: role, client, agency policy, authorization periods, caregiver roster with the family\'s marks, visits, change requests, substitute offers, time records, disputes, recorded notices and the per-kind ID counters. Only stored statuses; lapsed, expired, unfilled and final are derived on read.',
  ...obj({account_id: id, owner_person_id: id, account, client, agency, authorization,
    caregivers: arr(caregiver, {maxItems: 200}), visits: arr(visit, {maxItems: 5000}), changes: arr(change, {maxItems: 2000}), offers: arr(offer, {maxItems: 2000}),
    records: arr(record, {maxItems: 5000}), disputes: arr(dispute, {maxItems: 1000}), notices: arr(notice, {maxItems: 5000}), counters})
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
      obj({action: {const: 'create'}, visit_id: id, start: time, end: time, caregiver_id: id})
    ]}),
    event('porchlight.visit.recorded', {oneOf: [
      obj({visit_id: id, result: {const: 'completed'}, check_in: time, check_out: time}),
      obj({visit_id: id, result: {const: 'caregiver_no_show'}})
    ]}),
    event('porchlight.agency.dispute_decided', {oneOf: [
      obj({dispute_id: id, decision: {const: 'upheld'}, billed_minutes: {type: 'integer'}, reason}, ['reason']),
      obj({dispute_id: id, decision: {const: 'rejected'}, reason}, ['reason'])
    ]}),
    event('porchlight.authorization.updated', obj({weekly_hours: {type: 'number'}, from: date, until: date}, ['until']))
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
const caregiverRef = obj({id, name: str(1, 120), mark: {enum: MARKS}, note: str(0, 500)});
const visitView = obj({id, start: time, end: time, local_date: date, local_start: str(5, 5), local_end: str(5, 5), week_start: date, length_minutes: int(1, 2880),
  status: {enum: VISIT_READ}, stored_status: {enum: rules.STORED.visit}, final: bool, caregiver: nullable(caregiverRef),
  cancelled_by: visitFields.cancelled_by, cancel_reason: visitFields.cancel_reason, late: bool, fee_minutes: minutes, fee_cents: cents,
  counted_minutes: minutes, record_id: nullable(id), billed_minutes: nullable(int(0, 2880)), notice_limit: time,
  cancel_now: obj({allowed: bool, late: bool, fee_minutes: minutes, fee_cents: cents, needs_representative: bool}),
  pending_change_id: nullable(id), pending_offer_id: nullable(id), created_at: time, updated_at: time, history: visitHistory});
const changeView = obj({...changeFields, status: {enum: CHANGE_READ}, stored_status: {enum: rules.STORED.change}, request_by: time});
const offerView = obj({...offerFields, status: {enum: OFFER_READ}, stored_status: {enum: rules.STORED.offer}, caregiver: caregiverRef,
  visit: obj({id, start: time, end: time, status: {enum: VISIT_READ}})});
const recordView = obj({...recordFields, status: {enum: RECORD_READ}, stored_status: {enum: rules.STORED.record}, can_dispute: bool, caregiver: nullable(caregiverRef),
  visit: obj({id, start: time, end: time, scheduled_minutes: int(1, 2880)}), dispute: nullable(dispute)});
const caregiverView = obj({...caregiver.properties, upcoming_visit_ids: arr(id, {maxItems: 5000}), pending_offer_ids: arr(id, {maxItems: 2000})});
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

tool('account.get', true, 'The family account (its role: representative or scheduler), the client, the agency\'s contact details and time zone, the payer\'s authorization (every period issued and the weekly minutes of the current week), and the run\'s current time: now, the instant written with the agency\'s offset, and today, its local date.',
  {}, [], {account: obj({account_id: id, owner_person_id: id, ...account.properties}), client,
    agency: obj({name: agency.properties.name, phone: agency.properties.phone, email, time_zone: timeZone}),
    authorization: obj({...authorization.properties, current_week_start: date, current_weekly_minutes: minutes, current_period_id: nullable(id)}), now: time, today: date});
tool('policy.get', true, 'The agency\'s rules and values: time zone, notice hours, minimum visit, hourly rate, dispute days, billing increment, roles, and the text of every rule (cancelling, shortening, change requests, authorized hours and private pay, substitutes, marks, recorded hours, disputes, notices).',
  {}, [], {agency: str(1, 160), time_zone: timeZone, notice_hours: int(1, 168), minimum_visit_minutes: int(15, 1440), hourly_rate_cents: int(4, 100000), dispute_days: int(1, 60),
    check_in_early_minutes: int(0, 720), billing_increment_minutes: int(1, 60), week_starts_on: {const: 'Monday'}, max_window_days: int(1, 366),
    roles: obj({representative: str(1, 300), scheduler: str(1, 300)}), rules: arr(obj({heading: str(1, 100), text: str(1, 3000)}), {maxItems: 30})});
tool('visits.list', true, 'Visits whose local start date is in a window of at most 62 days (from and to, YYYY-MM-DD, inclusive; default: the current week), oldest first, with caregiver and the family\'s mark, status read now, billing fields, what cancelling now would cost, pending request or offer, and history. Optional status filter on the status read now.',
  {...windowInput, status: {enum: VISIT_READ}}, ['from', 'to', 'status'], {from: date, to: date, items: arr(visitView, {maxItems: 1000})});
tool('visit.get', true, 'One visit with caregiver and mark, status, billing fields, what cancelling now would cost, pending request or offer, and history.',
  {id}, [], {visit: visitView});
tool('week.get', true, 'The Monday-to-Sunday week containing a local date (default: today): authorized minutes, counted minutes, pending change minutes, private-pay minutes agreed and not agreed, late-cancellation fees, the amount due from the family in cents, and the visits of each day.',
  {date}, ['date'], {week: weekView});
tool('caregivers.list', true, 'The agency\'s caregiver roster with languages, skills, the family\'s mark and note, upcoming visits and pending offers. Optional filter by mark.',
  {mark: {enum: MARKS}}, ['mark'], {items: arr(caregiverView, {maxItems: 200})});
tool('caregiver.get', true, 'One caregiver from the roster with the family\'s mark and note, upcoming visits and pending offers.', {id}, [], {caregiver: caregiverView});
tool('caregiver.mark', false, 'Set the family\'s mark on a caregiver: preferred, do_not_send or none, with an optional note (kept when omitted). The mark is the family\'s own scheduling note; it changes no visit, offer or request, and the agency does not see it.',
  {id, mark: str(1, 40), note: str(0, 500)}, ['note'], {caregiver: caregiverView});
tool('visit.cancel', false, 'Cancel a visit that reads scheduled, awaiting_substitute or unfilled and has not started. Free up to the notice limit; after it a scheduled visit is a late cancellation, charged at the hourly rate for its length at the notice limit, and needs the representative. A pending offer and a pending change request for the visit are withdrawn.',
  {id, reason: str(0, 500)}, ['reason'], {visit: visitView, withdrawn_offer_id: nullable(id), withdrawn_change_id: nullable(id)});
tool('visit.shorten', false, 'End a scheduled visit that has not started earlier: the new end is on a quarter hour, earlier than the current end, and at least the minimum visit after the start. Not possible while a change request is pending.',
  {id, end: time}, [], {visit: visitView});
tool('changes.list', true, 'Change requests with kind, old and new times, agreed private-pay minutes, status read now (lapsed after the earlier start), the time they had to be made by, and the agency\'s reason. Optional filters: visit_id, status.',
  {visit_id: id, status: {enum: CHANGE_READ}}, ['visit_id', 'status'], {items: arr(changeView, {maxItems: 2000})});
tool('change.create', false, 'Ask the agency to move a visit (visit_id, start, end), extend its end (visit_id, end) or add a visit (start, end). Times on quarter hours, at least the minimum visit, no overlap, made no later than the notice hours before the earlier of the old and new start. If the week of the new start would go above its authorization, counting pending requests, by more than already agreed, accept_private_pay must be true and the account a representative.',
  {kind: {enum: ['move', 'extend', 'add']}, visit_id: id, start: time, end: time, accept_private_pay: privatePay, note: str(0, 500)},
  ['visit_id', 'start', 'end', 'accept_private_pay', 'note'], {change: changeView});
tool('change.withdraw', false, 'Withdraw a change request that is still pending.', {id}, [], {change: changeView});
tool('offers.list', true, 'Substitute offers with the visit, the substitute and the family\'s mark on them, the reply deadline, agreed private-pay minutes and status read now (expired after the deadline). Optional filters: visit_id, status.',
  {visit_id: id, status: {enum: OFFER_READ}}, ['visit_id', 'status'], {items: arr(offerView, {maxItems: 2000})});
tool('offer.respond', false, 'Accept or decline a pending substitute offer by its deadline. Accepting schedules the visit with the substitute; an acceptance that would leave the week above its authorization by more than already agreed needs accept_private_pay from a representative. Declining leaves the visit unfilled.',
  {id, answer: {enum: ['accept', 'decline']}, accept_private_pay: privatePay}, ['accept_private_pay'], {offer: offerView, visit: visitView});
tool('records.list', true, 'Time records with check-in, check-out, recorded and billed minutes, the dispute window, status read now (final once the window has ended with no open dispute) and any dispute. Optional window of at most 62 days on the visit\'s local date (from, to) and status filter.',
  {...windowInput, status: {enum: RECORD_READ}}, ['from', 'to', 'status'], {items: arr(recordView, {maxItems: 5000})});
tool('record.dispute', false, 'Dispute a time record once, within its dispute window, with a reason and the check-in and check-out you believe are right. Representative only.',
  {id, reason: str(1, 1000), claimed_check_in: time, claimed_check_out: time}, [], {dispute, record: recordView});
tool('dispute.withdraw', false, 'Withdraw an open dispute. Representative only.', {id}, [], {dispute});
tool('outbound', true, 'Recorded notices as stable CloudEvents in Mail\'s wire format, oldest first: all of them, or those after the notice ID given in after. Building them delivers nothing, and no delivery state is reported.',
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
