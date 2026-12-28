'use strict';
// Writes tools.json and the App-owned seed, event and state schemas from one
// set of definitions, so the three contracts cannot drift apart.
// Usage: node dev/contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const {PLANS, CLAIM_TYPES, UPLOAD_TYPES, POLICY_FILE_TYPES} = require('../src/rules.cjs');
const {TYPES:NOTICE_TYPES} = require('../src/notices.cjs');
const readSchema = file => JSON.parse(fs.readFileSync(path.join(root, 'schemas', file), 'utf8'));

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const kindId = kind => ({type:'string', pattern:'^' + kind + '-[1-9][0-9]{0,8}$'});
// IDs that events carry: a fixed prefix, which no tool counter uses.
const eventId = prefix => ({type:'string', pattern:'^' + prefix + '-[A-Za-z0-9_.:-]{1,96}$'});
const str = (min = 1, max = 200) => ({type:'string', minLength:min, maxLength:max});
const text = {type:'string'};
const dt = {type:'string', format:'date-time'};
const date = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const int = (minimum, maximum) => ({type:'integer', ...(minimum === undefined ? {} : {minimum}), ...(maximum === undefined ? {} : {maximum})});
const integer = {type:'integer'};
const bool = {type:'boolean'};
const nul = schema => ({anyOf:[schema, {type:'null'}]});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const en = (...values) => ({enum:values});
const code = {type:'string', pattern:'^[a-z][a-z0-9_]{0,59}$'};
const codes = (extra = {}) => arr(code, {uniqueItems:true, ...extra});
const region = {type:'string', pattern:'^[A-Z]{2}(-[A-Z0-9]{1,3})?$'};
const sha = {type:'string', pattern:'^[a-f0-9]{64}$'};
const cause = {type:'string', pattern:'^(seed|request:[^\\s]+|event:[^\\s]+)$', maxLength:200};
const STORED = ['draft', 'submitted', 'info_requested', 'under_review', 'decided', 'appealed', 'appeal_decided', 'withdrawn'];
const OUTCOMES = ['approved', 'partially_approved', 'denied'];
const DISRUPTIONS = ['delay', 'cancellation', 'baggage_delay'];
const KNOWN_KINDS = ['named_storm', 'labor_strike', 'volcanic_ash', 'civil_unrest'];
const PHASES = ['before_departure', 'on_trip', 'ended'];
// The shared file descriptor of Mail's and Files' tools, inlined so MCP clients need no reference.
const transfer = readSchema('attachment-transfer.schema.json');
const wire = readSchema('router-message.schema.json');

// Rule values. Every value is required: a seed missing one is rejected.
const plan = obj({name:str(1, 40), rate_basis_points:int(1, 10000), min_premium_cents:int(0), cancellation_percent:int(1, 1000),
  interruption_percent:int(1, 1000), trip_delay:obj({threshold_minutes:int(1, 10080), daily_cents:int(1), max_cents:int(1)}),
  baggage_delay:obj({threshold_minutes:int(1, 10080), max_cents:int(1)}), waiver_days:nul(int(1, 365)), addon_available:bool});
const claimType = obj({reasons:codes({minItems:1}), categories:codes({minItems:1}), required_documents:codes(),
  documents_by_reason:{type:'object', additionalProperties:codes()}, line_documents:{type:'object', additionalProperties:code}});
const rulesSchema = obj({
  plans:obj({basic:plan, plus:plan, premier:plan}),
  addon:obj({premium_percent:int(1, 100), payout_percent:int(1, 100), min_notice_hours:int(0, 8760), reasons:codes({minItems:1})}),
  purchase_days_before_departure:int(1, 365), max_trip_days:int(1, 366), max_insured_cents_per_traveler:int(1), free_look_days:int(1, 365),
  pre_existing_lookback_days:int(1, 3650), claim_deadline_days:int(1, 3650), info_response_days:int(1, 365), appeal_days:int(1, 3650),
  covered_reasons:codes({minItems:1}), claim_types:obj(Object.fromEntries(CLAIM_TYPES.map(t => [t, claimType]))), document_kinds:codes({minItems:1})});

// Seed and live business data.
const history = arr(obj({at:dt, operation:{type:'string', pattern:'^tripmend\\.[a-z_.]+$'}, cause, fields:arr(str(1, 40), {uniqueItems:true})}),
  {minItems:1, maxItems:10000});
const layer = obj({id:kindId('lay'), traveler_id:kindId('trv'), amount_cents:int(1), deposit_date:date, insured_at:dt, base_premium_cents:int(0),
  addon_premium_cents:int(0), waiver:bool, addon:bool, cause});
const charge = obj({at:dt, kind:en('premium', 'refund'), amount_cents:int(1), layer_ids:arr(kindId('lay'), {minItems:1, uniqueItems:true}), cause});
const disruption = obj({id:eventId('dr'), carrier:str(1, 100), service_number:str(1, 20), kind:en(...DISRUPTIONS), starts_at:dt, ends_at:dt, reported_at:dt,
  policy_ids:arr(kindId('pol'), {minItems:1, maxItems:20, uniqueItems:true}), cause});
const policyDoc = obj({id:kindId('pd'), filename:transfer.properties.filename, mime_type:en(...POLICY_FILE_TYPES), size:int(0), sha256:sha,
  asset_id:nul(ID), issued_at:dt, cause});
const policy = obj({id:kindId('pol'), plan:en(...PLANS), regions:arr(region, {minItems:1, maxItems:20, uniqueItems:true}), departure_date:date,
  return_date:date, traveler_ids:arr(kindId('trv'), {minItems:1, maxItems:20, uniqueItems:true}), first_deposit_date:date, purchased_at:dt,
  addon:bool, status:en('active', 'cancelled_free_look'), cancelled_at:nul(dt), layers:arr(layer, {minItems:1, maxItems:200}),
  charges:arr(charge, {minItems:1, maxItems:400}), documents:arr(policyDoc, {maxItems:100}), history});
// A decision's basis is the insurer's instruction as the event gave it; its amounts are computed from it.
const ACTIONS = ['pay', 'pay_up_to', 'deny'];
const reason = str(1, 200);
const basis = obj({rule:en('pay_up_to_limit', 'deny'), reduction_reason:reason, denial_reason:reason,
  categories:arr(obj({category:code, action:en(...ACTIONS), amount_cents:int(0), reason}, ['category', 'action', 'reason']), {minItems:1, maxItems:20})}, []);
const decided = obj({category:code, claimed_cents:int(0), approved_cents:int(0), reason});
const claimDoc = obj({id:kindId('doc'), kind:code, filename:transfer.properties.filename, mime_type:en(...UPLOAD_TYPES), size:int(0), sha256:sha,
  asset_id:nul(ID), added_at:dt, submitted_at:nul(dt), cause});
const line = obj({id:kindId('ln'), category:code, traveler_id:kindId('trv'), amount_cents:int(1), date, document_id:kindId('doc')});
const request = obj({id:eventId('ir'), kinds:codes({minItems:1}), message:str(1, 2000), requested_at:dt, respond_by:dt,
  response:nul(obj({at:dt, note:str(1, 2000), document_ids:arr(kindId('doc'), {uniqueItems:true})})), cause});
const decision = obj({at:dt, basis, categories:arr(decided, {maxItems:20}), claimed_cents:int(0), total_cents:int(0), outcome:en(...OUTCOMES),
  payout_on:nul(date), cause});
const appeal = obj({at:dt, reason:str(1, 2000), decided_at:nul(dt), outcome:nul(en('revised', 'affirmed')), basis:nul(basis), categories:nul(arr(decided, {maxItems:20})),
  total_cents:nul(int(0)), payout_on:nul(date), cause, decided_cause:nul(cause)});
const claim = obj({id:kindId('cl'), policy_id:kindId('pol'), type:en(...CLAIM_TYPES), reason:code,
  traveler_ids:arr(kindId('trv'), {minItems:1, maxItems:20, uniqueItems:true}), incident_at:nul(dt), delay_starts_at:nul(dt), delay_ends_at:nul(dt),
  pre_existing:nul(bool), known_event_id:nul(ID), description:str(0, 2000), status:en(...STORED), created_at:dt, submitted_at:nul(dt),
  withdrawn_at:nul(dt), lines:arr(line, {maxItems:100}), documents:arr(claimDoc, {maxItems:100}), info_requests:arr(request, {maxItems:20}),
  decision:nul(decision), appeal:nul(appeal), history});
const seed = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:tripmend:seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID,
    account:obj({time_zone:str(1, 100), state_of_residence:{type:'string', pattern:'^[A-Z]{2}$'},
      travelers:arr(obj({id:kindId('trv'), person_id:ID, relationship:en('self', 'spouse', 'partner', 'child', 'parent', 'sibling', 'relative', 'friend')}),
        {minItems:1, maxItems:20}),
      // Only a masked, obviously synthetic card number is stored: it starts with 9 and shows the last four digits.
      payment_card:obj({label:str(1, 60), masked_number:{type:'string', pattern:'^9\\*{3} \\*{4} \\*{4} [0-9]{4}$'},
        expires:{type:'string', pattern:'^(0[1-9]|1[0-2])/[0-9]{2}$'}}),
      payout_account:obj({label:str(1, 60), masked_number:{type:'string', pattern:'^\\*{2,12}[0-9]{4}$'}})}),
    rules:rulesSchema,
    known_events:arr(obj({id:eventId('ke'), name:str(1, 200), kind:en(...KNOWN_KINDS), regions:arr(region, {minItems:1, maxItems:20, uniqueItems:true}),
      known_at:dt, cause}), {maxItems:1000}),
    policies:arr(policy, {maxItems:1000}),
    disruptions:arr(disruption, {maxItems:1000}),
    claims:arr(claim, {maxItems:1000}),
    // Recorded notices: the queue that tripmend.outbound reads.
    notices:arr(obj({id:{type:'string', pattern:'^tripmend-[0-9a-f]{8}$'}, type:en(...NOTICE_TYPES), at:dt,
      object_type:en('policy', 'claim'), object_id:ID, seq:int(1), title:str(1, 200), text:str(1, 5000)}), {maxItems:10000}),
    counters:obj({pol:int(0), lay:int(0), cl:int(0), ln:int(0), doc:int(0), pd:int(0)})
  })
};

// Incoming Infra events. They find policies and claims by their contents, never by
// ID. Fields that the App answers with its own codes (invalid_value) stay loose here,
// so Core does not reject them first as invalid_arguments.
const envelope = (operation, payload) => obj({event_id:ID, at:dt, operation:{const:operation}, payload});
const trip = obj({departure_on:date, region:str(1, 10), traveler_id:ID}, ['departure_on', 'region']);
const claimSelector = obj({trip, type:en(...CLAIM_TYPES), incident_on:date});
const loose = {type:'string', maxLength:200};
const ruling = {rule:en('pay_up_to_limit', 'deny'), reduction_reason:loose, denial_reason:loose,
  categories:arr(obj({category:str(1, 60), action:en(...ACTIONS), amount_cents:integer, reason:loose}, ['category', 'action']), {minItems:1, maxItems:20})};
const events = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:tripmend:events:2',
  oneOf:[
    envelope('tripmend.insurer.info_requested', obj({info_request_id:ID, claim:claimSelector, kinds:arr(str(1, 60), {minItems:1, maxItems:20, uniqueItems:true}),
      message:str(1, 2000), respond_by:dt})),
    envelope('tripmend.insurer.claim_decided', obj({claim:claimSelector, ...ruling, payout_on:date}, ['claim'])),
    envelope('tripmend.insurer.appeal_decided', obj({claim:claimSelector, outcome:en('revised', 'affirmed'), ...ruling, payout_on:date}, ['claim', 'outcome'])),
    envelope('tripmend.carrier.disruption_reported', obj({disruption_id:ID, trip, carrier:str(1, 100), service_number:str(1, 20),
      kind:en(...DISRUPTIONS), starts_at:dt, ends_at:dt})),
    envelope('tripmend.policy.documents_issued', obj({trip, files:arr(transfer, {minItems:1, maxItems:8})})),
    envelope('tripmend.insurer.event_declared', obj({known_event_id:ID, name:str(1, 200), kind:en(...KNOWN_KINDS),
      regions:arr(str(1, 10), {minItems:1, maxItems:20, uniqueItems:true}), known_at:dt}))
  ]
};

// Core's state envelope, specialised to this App.
const version = obj({epoch:int(1), revision:int(0)});
const state = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:'1.0.0'}, core_api_version:{const:'1.2.0'},
    app_id:{const:'tripmend'}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:int(1), revision:int(0),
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
// traveler_unknown) stay loose here, so Core does not reject them as invalid_arguments.
const quoteIn = {plan:en(...PLANS), regions:arr(str(1, 10), {minItems:1, maxItems:20}), departure_date:date, return_date:date,
  travelers:arr(obj({traveler_id:ID, insured_cents:integer}), {minItems:1, maxItems:20}), first_deposit_date:date, addon:bool};
const quoteOut = {plan:en(...PLANS), trip_days:int(1), travelers:arr(obj({traveler_id:ID, insured_cents:int(1), premium_cents:int(0),
  addon_premium_cents:int(0)})), base_premium_cents:int(0), addon_premium_cents:int(0), total_cents:int(0), last_purchase_date:date,
  waiver:obj({available:bool, last_date:nul(date)}), addon:obj({available:bool, last_date:nul(date), included:bool})};
const policyDocView = obj({id:ID, filename:text, mime_type:text, size:int(0), sha256:sha, issued_at:dt, available:bool});
const policyView = obj({id:ID, plan:en(...PLANS), plan_name:text, regions:arr(text), departure_date:date, return_date:date, trip_days:int(1),
  traveler_ids:arr(ID), first_deposit_date:date, purchased_at:dt, addon:bool, waiver:bool, policy_status:en('active', 'cancelled_free_look'),
  phase:en(...PHASES), cancelled_at:nul(dt), free_look_last_date:date, free_look_open:bool, insured_cents:int(0), premium_paid_cents:int(0),
  layers:arr(obj({id:ID, traveler_id:ID, amount_cents:int(1), deposit_date:date, insured_at:dt, base_premium_cents:int(0),
    addon_premium_cents:int(0), waiver:bool, addon:bool})),
  charges:arr(obj({at:dt, kind:en('premium', 'refund'), amount_cents:int(1), layer_ids:arr(ID)})),
  disruptions:arr(obj({id:ID, carrier:text, service_number:text, kind:en(...DISRUPTIONS), starts_at:dt, ends_at:dt, reported_at:dt})),
  documents:arr(policyDocView)});
const claimDocView = obj({id:ID, kind:text, filename:text, mime_type:text, size:int(0), sha256:sha, added_at:dt, submitted_at:nul(dt), available:bool});
const categoryView = arr(obj({category:text, claimed_cents:int(0), approved_cents:int(0), reason:text}));
const claimView = obj({id:ID, policy_id:ID, type:en(...CLAIM_TYPES), reason:text, traveler_ids:arr(ID), incident_at:nul(dt),
  delay_starts_at:nul(dt), delay_ends_at:nul(dt), incident_date:date, pre_existing:nul(bool), known_event_id:nul(ID), description:text,
  claim_status:en(...STORED, 'closed_incomplete'), created_at:dt, submitted_at:nul(dt), withdrawn_at:nul(dt), submit_last_date:date,
  claimed_cents:int(0), lines:arr(obj({id:ID, category:text, traveler_id:ID, amount_cents:int(1), date, document_id:ID})),
  documents:arr(claimDocView),
  info_requests:arr(obj({id:ID, kinds:arr(text), message:text, requested_at:dt, respond_by:dt,
    response:nul(obj({at:dt, note:text, document_ids:arr(ID)}))})),
  decision:nul(obj({at:dt, categories:categoryView, claimed_cents:int(0), total_cents:int(0), outcome:en(...OUTCOMES), payout_on:nul(date)})),
  appeal:nul(obj({at:dt, reason:text, decided_at:nul(dt), outcome:nul(en('revised', 'affirmed')), categories:nul(categoryView), total_cents:nul(int(0)),
    payout_on:nul(date)})),
  appeal_open:bool, appeal_last_date:nul(date), payout:nul(obj({amount_cents:int(1), payout_on:date, payout_state:en('scheduled', 'paid')}))});
const note = {type:'string', maxLength:2000};

function tool(name, read_only, description, input, output, required = read_only ? [] : Object.keys(input)) {
  const inputSchema = read_only ? obj(input, required) :
    obj({expected_version:version, request_id:ID, ...input}, ['expected_version', 'request_id', ...required]);
  // Core sets the top-level status, so App results name their record statuses differently.
  const out = obj({status:{const:read_only ? 'ok' : 'committed'}, app_id:{const:'tripmend'}, version, ...output});
  if (!read_only) out.properties.duplicate = {const:true};
  return {name, description, read_only, scope:name, resource_target:'policyholder account', inputSchema, outputSchema:out};
}
const tools = [
  tool('tripmend.account.get', true, 'Read the policyholder account: holder, IANA time zone, US state of residence, travelers on file, masked payment card, masked payout account and the current virtual time.', {},
    {account:obj({account_id:ID, holder:obj({person_id:ID, name:nul(text)}), time_zone:text, state_of_residence:text,
      travelers:arr(obj({id:ID, person_id:ID, name:nul(text), relationship:text})), payment_card:obj({label:text, masked_number:text, expires:text}),
      payout_account:obj({label:text, masked_number:text})}), now:dt}),
  tool('tripmend.rules.get', true, 'Read every plan with its rate, minimum premium, benefits, thresholds and windows; covered reasons, exclusions, the reasons, expense categories and required document kinds of each claim type; deadlines; and every rule in words.', {},
    {time_zone:text, rules:rulesSchema, statements:arr(obj({rule:text, text}))}),
  tool('tripmend.quote.price', true, 'Price a trip for travelers on the account: plan, destination regions, departure and return dates, each traveler\'s insured cost in cents, the first deposit date and the add-on choice. Returns the premium per traveler, the add-on premium, the total, and whether the waiver and the add-on are available with the last date on which they are.',
    quoteIn, quoteOut, Object.keys(quoteIn)),
  tool('tripmend.policy.purchase', false, 'Buy a policy with the inputs of a quote and confirm_premium_cents equal to the computed total. Creates one cost layer per traveler and a premium charge.',
    {...quoteIn, confirm_premium_cents:integer}, {id:ID, policy_status:{const:'active'}, waiver:bool, addon:bool, layer_ids:arr(ID), premium_cents:int(1)}),
  tool('tripmend.policies.list', true, 'List the account\'s policies with plan, dates, phase, travelers, cost layers with their waiver and add-on coverage, free-look end, premium history, verified disruptions and issued document metadata.', {},
    {policies:arr(policyView)}),
  tool('tripmend.policy.get', true, 'Read one policy, as in tripmend.policies.list.', {id:ID}, {policy:policyView}, ['id']),
  tool('tripmend.policy.update', false, 'Change an active policy before departure while no claim on it has been submitted. kind dates moves the trip (departure_date tomorrow or later, return_date, at most 90 days). kind add_cost insures an added cost as a new layer (traveler_id, amount_cents, deposit_date, confirm_premium_cents).',
    {id:ID, kind:en('dates', 'add_cost'), departure_date:date, return_date:date, traveler_id:ID, amount_cents:integer, deposit_date:date,
      confirm_premium_cents:integer},
    {id:ID, kind:en('dates', 'add_cost'), departure_date:date, return_date:date, layer_id:nul(ID), premium_cents:int(0)}, ['id', 'kind']),
  tool('tripmend.policy.cancel', false, 'Cancel an active policy in its free-look period, before departure and while no claim on it has been submitted. All premiums are refunded.',
    {id:ID}, {id:ID, policy_status:{const:'cancelled_free_look'}, cancelled_at:dt, refunded_cents:int(0)}),
  tool('tripmend.policy.document.get', true, 'Read the file of a document issued for a policy, in the shared file shape (filename, mime_type, base64, sha256).',
    {id:ID, document_id:ID}, {document:policyDocView, file:transfer}, ['id', 'document_id']),
  tool('tripmend.known_events.list', true, 'List the known events the insurer has declared, with kind, regions and the time they became known.', {},
    {known_events:arr(obj({id:ID, name:text, kind:en(...KNOWN_KINDS), regions:arr(text), known_at:dt}))}),
  tool('tripmend.claim.create', false, 'Start a draft claim on an active policy: type, a reason the rules allow for the type, travelers on the policy, and incident_at (cancellation, interruption) or delay_starts_at and delay_ends_at (trip_delay, baggage_delay). Sickness needs pre_existing; a named storm needs known_event_id.',
    {policy_id:ID, type:en(...CLAIM_TYPES), reason:str(1, 60), traveler_ids:arr(ID, {minItems:1, maxItems:20}), incident_at:dt, delay_starts_at:dt,
      delay_ends_at:dt, pre_existing:bool, known_event_id:ID, description:str(0, 2000)},
    {id:ID, claim_status:{const:'draft'}}, ['policy_id', 'type', 'reason', 'traveler_ids']),
  tool('tripmend.claim.update', false, 'Change a draft claim, or one with an open request for information: the description and the full list of expense lines. A line keeps its ID when the patch names it; lines left out are removed. Each line has a category allowed for the type, a traveler of the claim, an amount in cents, a date and a document on this claim.',
    {id:ID, patch:obj({description:str(0, 2000), lines:arr(obj({id:ID, category:str(1, 60), traveler_id:ID, amount_cents:integer, date, document_id:ID},
      ['category', 'traveler_id', 'amount_cents', 'date', 'document_id']), {maxItems:100})}, [])},
    {id:ID, claim_status:en('draft', 'info_requested'), line_ids:arr(ID)}),
  tool('tripmend.claim.document.add', false, 'Attach 1 to 8 files to a draft claim, a claim with an open request for information, or a decided claim whose appeal period is open. Each entry has a document kind from the rules and a file in the shared file shape, as returned by mail.attachment.get or files.read.',
    {id:ID, files:arr(obj({kind:str(1, 60), file:transfer}), {minItems:1, maxItems:8})}, {id:ID, document_ids:arr(ID)}),
  tool('tripmend.claim.document.remove', false, 'Detach a document that no expense line points to and that was not submitted.',
    {id:ID, document_id:ID}, {id:ID, document_id:ID}),
  tool('tripmend.claim.document.get', true, 'Read the file of a document on a claim, in the shared file shape.',
    {id:ID, document_id:ID}, {document:claimDocView, file:transfer}, ['id', 'document_id']),
  tool('tripmend.claim.submit', false, 'Submit a draft claim with at least one expense line, every required document kind present or satisfied by a verified disruption, within the deadline after the incident date.',
    {id:ID}, {id:ID, claim_status:{const:'submitted'}, submitted_at:dt}),
  tool('tripmend.claim.respond', false, 'Answer an open request for information with a note, after adding at least one document of each requested kind.',
    {id:ID, note}, {id:ID, claim_status:{const:'under_review'}, info_request_id:ID, document_ids:arr(ID)}),
  tool('tripmend.claim.withdraw', false, 'Withdraw a claim that reads draft, submitted, info_requested or under_review.',
    {id:ID}, {id:ID, claim_status:{const:'withdrawn'}, withdrawn_at:dt}),
  tool('tripmend.claim.appeal', false, 'Appeal a decision that is partially_approved or denied, once, within the appeal period, with a reason.',
    {id:ID, reason:note}, {id:ID, claim_status:{const:'appealed'}, appealed_at:dt}),
  tool('tripmend.claims.list', true, 'List the account\'s claims with type, reason, lines, document metadata, requests and their deadlines, the decision with the claimed and approved amount and the reason for each expense category, payout amount, date and state, appeal and derived status.', {},
    {claims:arr(claimView)}),
  tool('tripmend.claim.get', true, 'Read one claim, as in tripmend.claims.list.', {id:ID}, {claim:claimView}, ['id']),
  tool('tripmend.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape: all of them, or those after a given notice ID. Reports no delivery state.',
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
