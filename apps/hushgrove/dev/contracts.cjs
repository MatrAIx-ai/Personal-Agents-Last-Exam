'use strict';
// Writes tools.json and the App-owned seed, event and state schemas from one
// set of definitions, so the three contracts cannot drift apart.
// Usage: node dev/contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const rules = require('../src/rules.cjs');
const {TYPES:NOTICE_TYPES} = require('../src/notices.cjs');

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const kindId = kind => ({type:'string', pattern:'^' + kind + '-[1-9][0-9]{0,8}$'});
const brokerId = {type:'string', pattern:'^br-[0-9]{2,4}$'};
const str = (min = 1, max = 200) => ({type:'string', minLength:min, maxLength:max});
const dt = {type:'string', format:'date-time'};
const date = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const month = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}$'};
const int = (minimum, maximum) => ({type:'integer', ...(minimum === undefined ? {} : {minimum}), ...(maximum === undefined ? {} : {maximum})});
const bool = {type:'boolean'};
const nul = schema => ({anyOf:[schema, {type:'null'}]});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const en = (...values) => ({enum:values});
const cause = {type:'string', pattern:'^(seed|request:[^\\s]+|event:[^\\s]+)$', maxLength:200};
const actor = {type:'string', pattern:'^(consumer|broker|registry|agency|aa-[0-9]+)$'};
const kind = en(...rules.KINDS);
const kinds = arr(kind, {maxItems:5, uniqueItems:true});
const category = en(...rules.CATEGORIES);
const ITEM_STATUS = ['held', 'sent', 'info_requested', 'extended', 'deleted', 'no_record_found', 'partially_exempt', 'declined_info', 'withdrawn'];
const REQUEST_STATUS = ['sent', 'info_requested', 'extended', 'answered', 'no_record_found', 'corrected', 'correction_declined', 'declined_info', 'withdrawn'];
const TARGET_KIND = en('deletion_item', 'access_request', 'correction_request');
const OUTCOME = en('deleted', 'no_record_found', 'partially_exempt', 'answered', 'corrected', 'correction_declined', 'more_info_needed', 'extension');
// Every consumer record is synthetic; broker rows carry their own label.
const syn = {provenance:{const:'synthetic'}};
const history = arr(obj({at:dt, via:str(1, 80), cause, actor, from:nul({type:'string'}), to:{type:'string'}}), {minItems:1, maxItems:2000});

// Seed and live business data.
const consent = obj({version:str(1, 20), effective_on:date, text:str(1, 4000)});
const policy = obj({verification_days:int(1, 3650), verification_failures:int(1, 20), verification_lock_hours:int(1, 720),
  response_days:int(1, 365), extension_days:int(1, 365), info_answer_days:int(1, 365), recheck_days:int(1, 365),
  complaint_window_days:int(1, 3650), directed_days:int(1, 365), authorization_max_days:int(1, 3650), identifiers_per_kind:int(1, 100),
  statement_max:int(1, 20000), correction_change_max:int(1, 5000), consent_statements:arr(consent, {minItems:1, maxItems:20})});
const sharing = obj({scope:en('all', 'none', 'brokers'), broker_ids:arr(brokerId, {maxItems:50, uniqueItems:true})});
const kept = obj({category, reason:en(...rules.EXEMPTIONS), explanation:str(1, 500)});
const answeredCategory = obj({category, record_count:int(0), source:str(1, 200)});
const response = obj({response_id:ID, at:dt, outcome:OUTCOME, late:bool, cause, reason:str(1, 500), new_due_date:date, kinds,
  message:str(1, 1000), records_deleted:int(0), categories:{anyOf:[arr(category, {maxItems:20, uniqueItems:true}), arr(answeredCategory, {maxItems:20})]},
  kept:arr(kept, {minItems:1, maxItems:20})}, ['response_id', 'at', 'outcome', 'late', 'cause']);
const infoRequest = obj({at:dt, response_id:ID, kinds, message:str(1, 1000), answer_by:date, outside_registration:kinds, answered_at:nul(dt),
  answer_ids:arr(kindId('idf'), {maxItems:10}), declined_at:nul(dt)});
const extension = obj({at:dt, response_id:ID, reason:str(1, 500), original_due_date:date});
const directed = nul(obj({at:dt, complaint_id:ID, due_date:date}));
const targetCommon = {broker_id:brokerId, sent_at:nul(dt), due_date:nul(date), missing_kinds:kinds, manifest:arr(kindId('idf'), {maxItems:200, uniqueItems:true}),
  responses:arr(response, {maxItems:20}), extension:nul(extension), info_request:nul(infoRequest), missed_due_dates:arr(date, {maxItems:20}),
  withdrawn_at:nul(dt), directed, ...syn, history, cause};
const regRow = obj({at:dt, action:en('register', 'update', 'deregister'), match_kinds:kinds, required_kinds:kinds,
  categories:arr(category, {minItems:1, maxItems:20, uniqueItems:true}), cause});
const seed = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:hushgrove:seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID,
    agency:obj({name:str(1, 200), portal:str(1, 100), state:str(1, 100), time_zone:str(1, 100)}),
    policy,
    account:obj({legal_name:str(1, 200), date_of_birth:date, residential_address:str(1, 500), notice_email:str(3, 254),
      disclosure_mode:en('all_matching', 'required_only'), ...syn,
      history:arr(obj({at:dt, via:str(1, 80), cause, actor, from:en('all_matching', 'required_only'), to:en('all_matching', 'required_only')}), {maxItems:200})}),
    verification_attempts:arr(obj({id:kindId('va'), at:dt, result:en('verified', 'not_matched'), actor:{const:'consumer'}, ...syn, cause}), {maxItems:500}),
    identifiers:arr(obj({id:kindId('idf'), kind, value:str(1, 500), from:nul(month), to:nul(month), status:en('active', 'removed'),
      confirmation:nul(en('unconfirmed', 'confirmed')), confirmed_at:nul(dt), created_at:dt, removed_at:nul(dt), sharing,
      sharing_history:arr(obj({at:dt, scope:en('all', 'none', 'brokers'), broker_ids:arr(brokerId, {maxItems:50, uniqueItems:true}), cause}), {minItems:1, maxItems:200}),
      ...syn, history, cause}), {maxItems:200}),
    brokers:arr(obj({id:brokerId, name:str(1, 200), kind:en(...rules.BROKER_KINDS), match_kinds:arr(kind, {minItems:1, maxItems:5, uniqueItems:true}),
      required_kinds:arr(kind, {minItems:1, maxItems:5, uniqueItems:true}), categories:arr(category, {minItems:1, maxItems:20, uniqueItems:true}),
      contact:str(3, 254), status:en('registered', 'deregistered'), registered_at:dt, provenance:en('public', 'mixed', 'synthetic'),
      registration_history:arr(regRow, {minItems:1, maxItems:100}), history, cause}), {maxItems:500}),
    deletion:nul(obj({id:kindId('del'), status:{const:'active'}, submitted_at:dt, excluded_broker_ids:arr(brokerId, {maxItems:500, uniqueItems:true}),
      exclusions:arr(obj({at:dt, action:en('exclude', 'include'), broker_ids:arr(brokerId, {minItems:1, maxItems:500, uniqueItems:true}), actor, cause}), {maxItems:1000}),
      ...syn, history, cause})),
    items:arr(obj({id:{type:'string', pattern:'^di-br-[0-9]{2,4}-[1-9][0-9]{0,4}$'}, seq:int(1), status:en(...ITEM_STATUS), created_at:dt, ...targetCommon,
      rechecks:arr(obj({report_id:ID, at:dt, result:en('none_found', 'deleted_new'), records_deleted:int(0), due_date:date, late:bool, cause}), {maxItems:100}),
      excluded_at:nul(dt)}), {maxItems:5000}),
    requests:arr(obj({id:{type:'string', pattern:'^(ar|cr)-(agr-)?[A-Za-z0-9-]{1,40}$'}, kind:en('access', 'correction'), status:en(...REQUEST_STATUS),
      category:nul(category), requested_change:nul(str(1, 500)), actor, ...targetCommon}), {maxItems:2000}),
    complaints:arr(obj({id:{type:'string', pattern:'^cp-(agr-)?[A-Za-z0-9-]{1,40}$'}, broker_id:brokerId, target:obj({kind:TARGET_KIND, id:ID}),
      ground:en(...rules.GROUNDS), ground_date:date, window_ends_on:date, statement:str(1, 2000), status:en('filed', 'under_review', 'resolved', 'withdrawn'),
      filed_at:dt, actor, outcome:nul(en(...rules.OUTCOMES)), decided_at:nul(dt), note:nul(str(1, 1000)),
      updates:arr(obj({at:dt, complaint_status:en('under_review', 'resolved'), outcome:nul(en(...rules.OUTCOMES)), note:nul(str(1, 1000)), cause}), {maxItems:20}),
      ...syn, history, cause}), {maxItems:1000}),
    authorizations:arr(obj({id:kindId('aa'), party:obj({name:str(1, 200), organization:nul(str(1, 200)), kind:en(...rules.PARTY_KINDS), email:str(3, 254), person_id:nul(ID)}),
      actions:arr(en(...rules.ACTIONS), {minItems:1, maxItems:4, uniqueItems:true}), brokers:{anyOf:[{const:'all'}, arr(brokerId, {minItems:1, maxItems:50, uniqueItems:true})]},
      expires_on:date, consent_version:str(1, 20), signature:str(1, 200), status:en('active', 'revoked'), created_at:dt, revoked_at:nul(dt), ...syn, history, cause}), {maxItems:100}),
    agent_requests:arr(obj({id:{type:'string', pattern:'^agr-[A-Za-z0-9-]{1,40}$'}, at:dt, party_email:str(3, 254), authorization_id:kindId('aa'),
      action:en('access', 'correction', 'complaint', 'exclude_broker', 'include_broker', 'answer_info'), arguments:{type:'object'}, broker_id:brokerId,
      status:en('accepted', 'refused'), reason:nul(str(1, 80)), created_ids:arr(ID, {maxItems:50}), ...syn, cause}), {maxItems:2000}),
    disclosures:arr(obj({id:kindId('dsc'), at:dt, broker_id:brokerId, identifier_ids:arr(kindId('idf'), {minItems:1, maxItems:200, uniqueItems:true}),
      target:obj({kind:TARGET_KIND, id:ID}), actor, mode:en('all_matching', 'required_only', 'info_answer'),
      reason:en('submission', 'identifier_added', 'identifier_confirmed', 'sharing_changed', 'held_released', 'broker_registered', 'broker_included',
        'info_answer', 'access_request', 'correction_request'), ...syn, cause}), {maxItems:20000}),
    notices:arr(obj({id:{type:'string', pattern:'^hushgrove-[0-9a-f]{8}$'}, type:en(...NOTICE_TYPES), at:dt,
      object_type:en('identifier', 'deletion_item', 'access_request', 'correction_request', 'agent_request', 'complaint'), object_id:ID, seq:int(1),
      title:str(1, 200), text:str(1, 4000), ...syn}), {maxItems:10000}),
    counters:obj(Object.fromEntries(['va', 'idf', 'del', 'ar', 'cr', 'cp', 'aa', 'dsc'].map(k => [k, int(0)])))
  })
};

// Incoming Infra events. Payloads stay loose where the App answers with its own codes.
const envelope = (operation, payload) => obj({event_id:ID, at:dt, operation:{const:operation}, payload});
const target = obj({kind:TARGET_KIND, broker_id:brokerId});
const loose = {type:'array', maxItems:50};
const events = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:hushgrove:events:1',
  oneOf:[
    envelope('hushgrove.identifier.confirmed', obj({kind:en('email', 'phone'), value:str(1, 500)})),
    envelope('hushgrove.registry.changed', obj({action:en('register', 'update', 'deregister'), broker_id:brokerId, name:str(1, 200), kind:{type:'string'},
      match_kinds:loose, required_kinds:loose, categories:loose, contact:str(3, 254)}, ['action', 'broker_id'])),
    envelope('hushgrove.broker.responded', obj({response_id:ID, target, outcome:OUTCOME, records_deleted:{type:'integer'}, categories:loose, kept:loose,
      kinds:loose, message:{type:'string'}, reason:{type:'string'}}, ['response_id', 'target', 'outcome'])),
    envelope('hushgrove.broker.rechecked', obj({report_id:ID, broker_id:brokerId, result:en('none_found', 'deleted_new'), records_deleted:{type:'integer'}},
      ['report_id', 'broker_id', 'result'])),
    envelope('hushgrove.agent.request_received', obj({agent_request_id:{type:'string', pattern:'^agr-[A-Za-z0-9-]{1,40}$'}, party_email:str(3, 254),
      action:en('access', 'correction', 'complaint', 'exclude_broker', 'include_broker', 'answer_info'), arguments:{type:'object'}})),
    envelope('hushgrove.complaint.updated', obj({target, status:en('under_review', 'resolved'), outcome:{type:'string'}, note:{type:'string'}}, ['target', 'status']))
  ]
};

// Core's state envelope, specialised to this App.
const version = obj({epoch:int(1), revision:int(0)});
const state = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:'1.0.0'}, core_api_version:{const:'1.2.0'},
    app_id:{const:'hushgrove'}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:int(1), revision:int(0),
    profile:{type:'string'}, next_id:int(1), virtual_now:dt,
    binding:obj({people:arr(obj({person_id:{type:'string'}, name:{type:'string'}}, ['person_id'])),
      accounts:arr(obj({app_id:{type:'string'}, account_id:{type:'string'}, owner_person_id:{type:'string'}})),
      objects:{type:'object', additionalProperties:arr({type:'string'})}}),
    policies:{type:'object', additionalProperties:obj({allow:arr({type:'string'}, {uniqueItems:true}),
      constraints:{type:'object', additionalProperties:obj({ids:arr({type:'string'}), fields:arr({type:'string'})}, [])}})},
    initial_data:{$ref:'seed.schema.json'}, data:{$ref:'seed.schema.json'}, receipts:{type:'object'}, audit:arr({type:'object'}),
    resources:{$ref:'resources.schema.json'}, initial_resources:{$ref:'resources.schema.json'}, initial_virtual_now:dt
  }, ['schema','schema_version','package_version','core_api_version','app_id','run_id','epoch','revision','profile','next_id',
    'virtual_now','binding','policies','initial_data','data','receipts','audit','resources','initial_resources'])
};

// Agent tools. Inputs that the App answers with its own codes (invalid_value,
// not_found) stay loose here, so Core does not reject them as invalid_arguments.
const S = {type:'string'}, A = {type:'array'}, O = {type:'object'};
const histRow = obj({at:dt, via:S, cause:S, actor:S, from:nul(S), to:S});
const groundRow = obj({ground:S, date, window_ends_on:date, open:bool});
const targetView = {id:ID, broker_id:ID, stored_status:S, derived_status:S, sent_at:nul(dt), due_date:nul(date), due_at:nul(dt), missing_kinds:arr(S),
  manifest:arr(ID), extension:nul(O), info_request:nul(O), final_answer:nul(O), late:bool, responses:arr(O), directed:nul(O), missed_due_dates:arr(date),
  withdrawn_at:nul(dt), grounds:arr(groundRow), history:arr(histRow)};
const itemView = obj({...targetView, seq:int(1), created_at:dt, excluded:bool, excluded_at:nul(dt), rechecks:arr(O), next_recheck_on:nul(date)});
const requestView = obj({...targetView, kind:en('access', 'correction'), category:nul(S), requested_change:nul(S), actor:S});
const identifierView = obj({id:ID, kind:S, value:S, from:nul(S), to:nul(S), identifier_status:en('active', 'removed'), confirmation:nul(S), confirmed_at:nul(dt),
  created_at:dt, removed_at:nul(dt), sharing:obj({scope:S, broker_ids:arr(ID)}), sent_to:arr(ID)});
const brokerView = obj({id:ID, name:S, kind:S, match_kinds:arr(S), required_kinds:arr(S), categories:arr(S), contact:S, broker_status:en('registered', 'deregistered'),
  registered_at:dt, registration_history:arr(O), provenance:S, choice:en('included', 'excluded'), deletion_item_id:nul(ID), deletion_status:nul(S)});
const complaintView = obj({id:ID, broker_id:ID, target:obj({kind:S, id:ID}), ground:S, ground_date:date, window_ends_on:date, statement:S, complaint_status:S,
  filed_at:dt, actor:S, outcome:nul(S), decided_at:nul(dt), note:nul(S), updates:arr(O), history:arr(histRow)});
const authView = obj({id:ID, party:obj({name:S, organization:nul(S), kind:S, email:S, person_id:nul(S)}), actions:arr(S), brokers:{anyOf:[{const:'all'}, arr(ID)]},
  expires_on:date, consent_version:S, signature:S, stored_status:S, derived_status:en('active', 'revoked', 'expired'), created_at:dt, revoked_at:nul(dt), history:arr(histRow)});
const verification = obj({status:en('unverified', 'verified', 'expired'), verified_at:nul(dt), expires_on:nul(date), expires_at:nul(dt), locked_until:nul(dt), attempts_left:int(0)});
const wire = JSON.parse(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'), 'utf8'));
const brokersArg = {anyOf:[{const:'all'}, arr(S, {maxItems:100})], description:'all, or a list of broker IDs'};

function tool(name, read_only, description, input, output, required = read_only ? [] : Object.keys(input)) {
  const inputSchema = read_only ? obj(input, required) :
    obj({expected_version:version, request_id:ID, ...input}, ['expected_version', 'request_id', ...required]);
  // Core sets the top-level status, so App results name their record statuses differently.
  const out = obj({status:{const:read_only ? 'ok' : 'committed'}, app_id:{const:'hushgrove'}, version, ...output});
  if (!read_only) out.properties.duplicate = {const:true};
  return {name, description, read_only, scope:name, resource_target:'bound consumer account', inputSchema, outputSchema:out};
}
const sentTo = {sent_to:arr(ID), released_item_ids:arr(ID)};
const tools = [
  tool('hushgrove.account.get', true, 'Read the consumer account: legal name, date of birth and verification address, the derived verification status with its expiry, attempts left and any lock end, the disclosure mode, the notice address, the agency\'s time zone and the current virtual time.', {},
    {account:obj({account_id:ID, person_id:ID, display_name:nul(S), legal_name:S, date_of_birth:date, residential_address:S, notice_email:S,
      disclosure_mode:en('all_matching', 'required_only')}), verification, agency:obj({name:S, portal:S, state:S, time_zone:S}), now:dt}),
  tool('hushgrove.policy.get', true, 'Read every rule and policy value: verification, identifiers, minimum disclosure, deadlines, extensions, requests for more information, re-checks, complaints and authorized parties. Also the identifier kinds, data categories, exemption reasons and the current consent statement with its version.', {},
    {time_zone:S, policy, identifier_kinds:arr(S), confirmable_kinds:arr(S), broker_kinds:arr(S), data_categories:arr(S), exemption_reasons:arr(S), party_kinds:arr(S),
      authorized_actions:arr(S), complaint_grounds:arr(S), consent_statement:nul(consent), rules:arr(obj({rule:S, text:S}))}),
  tool('hushgrove.brokers.list', true, 'List registry entries with match kinds, required kinds, data categories, contact, registration history and the consumer\'s include or exclude choice. Optional filters: status (registered, deregistered), broker kind and identifier kind.',
    {status:S, kind:S, identifier_kind:S}, {brokers:arr(brokerView)}),
  tool('hushgrove.identifiers.list', true, 'List identifiers with kind, value, period, confirmation, sharing scope and the brokers each was sent to. Removed identifiers appear only with include_removed.',
    {include_removed:bool}, {identifiers:arr(identifierView)}),
  tool('hushgrove.deletion.get', true, 'Read the standing deletion request, or null before submission, with one item per broker: stored and derived status, manifest, deadlines, answers, re-check reports, next re-check date and complaint grounds, and a count per status.', {},
    {request:nul(obj({id:ID, request_status:{const:'active'}, submitted_at:dt, excluded_broker_ids:arr(ID), exclusions:arr(O)})), items:arr(itemView),
      counts:{type:'object', additionalProperties:int(0)}}),
  tool('hushgrove.requests.list', true, 'List access and correction requests with broker, manifest, deadlines, answers, derived status and complaint grounds. Optional kind: access or correction.',
    {kind:S}, {requests:arr(requestView)}),
  tool('hushgrove.disclosures.list', true, 'List the disclosure log: time, broker, identifier IDs, target, actor and mode of every disclosure. Optional filter by broker ID or identifier ID.',
    {broker_id:ID, identifier_id:ID}, {disclosures:arr(obj({id:ID, at:dt, broker_id:ID, identifier_ids:arr(ID), target:obj({kind:S, id:ID}), actor:S, mode:S, reason:S, provenance:S, cause:S}))}),
  tool('hushgrove.complaints.list', true, 'List complaints with target, ground, statement, status, history and outcome.', {}, {complaints:arr(complaintView)}),
  tool('hushgrove.authorizations.list', true, 'List authorizations with party, scope, consent version, signature and derived status, and the authorized parties\' requests with their outcome and reason.', {},
    {authorizations:arr(authView), agent_requests:arr(O)}),
  tool('hushgrove.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape, all of them or those after a given notice ID. Reports no delivery state.',
    {after:ID}, {notices:arr(wire)}),
  tool('hushgrove.identity.verify', false, 'Verify identity with the legal name, date of birth (YYYY-MM-DD) and current residential address. A match verifies for 365 days; a mismatch stores a failed attempt without naming the field. Three mismatches within 24 hours lock verification for 24 hours.',
    {legal_name:str(0, 500), date_of_birth:str(0, 40), address:str(0, 1000)},
    {attempt_id:ID, result:en('verified', 'not_matched'), verified_until:nul(dt), attempts_left:int(0), locked_until:nul(dt)}),
  tool('hushgrove.identifier.add', false, 'Add an identifier: name, email, phone, postal_address (with from and optional to months, YYYY-MM) or date_of_birth. Email and phone start unconfirmed. Sharing starts as all, or none for a date of birth. After the deletion request is submitted, the identifier is sent at once to each broker that may receive it, and this cannot be undone.',
    {kind:S, value:str(0, 1000), from:S, to:nul(S)}, {id:ID, kind:S, value:S, identifier_status:{const:'active'}, confirmation:nul(S), sharing_scope:S, ...sentTo}, ['kind', 'value']),
  tool('hushgrove.identifier.remove', false, 'Remove an active identifier. It is never sent again; earlier disclosures stay in the log.',
    {id:ID}, {id:ID, identifier_status:{const:'removed'}, removed_at:dt}),
  tool('hushgrove.identifier.set_sharing', false, 'Set which brokers may receive an identifier: all, none, or brokers with 1 to 50 broker IDs. Brokers newly allowed receive it at once, and held items that needed its kind are sent.',
    {id:ID, scope:S, broker_ids:arr(S, {maxItems:100})}, {id:ID, sharing_scope:S, broker_ids:arr(ID), ...sentTo}, ['id', 'scope']),
  tool('hushgrove.preferences.set_disclosure_mode', false, 'Set the disclosure mode: all_matching sends every identifier a broker matches on; required_only sends only the kinds it requires. Applies to later disclosures only.',
    {mode:S}, {disclosure_mode:en('all_matching', 'required_only'), previous_mode:en('all_matching', 'required_only')}),
  tool('hushgrove.deletion.submit', false, 'Submit the one standing deletion request to every registered broker, optionally excluding some. Needs a current verification. Each broker receives only the identifiers it may receive; a broker whose required kinds cannot be met is held.',
    {exclude_broker_ids:arr(S, {maxItems:100})}, {id:ID, request_status:{const:'active'}, item_count:int(0), sent_count:int(0), held_count:int(0),
      held:arr(obj({broker_id:ID, missing_kinds:arr(S)})), due_date:date}, []),
  tool('hushgrove.deletion.set_broker', false, 'Exclude brokers from the deletion request (open items become withdrawn; answered items stop their re-checks) or include them again (a new item is sent or held). brokers is all or 1 to 50 broker IDs.',
    {action:S, brokers:brokersArg}, {action:S, broker_ids:arr(ID), withdrawn_item_ids:arr(ID), excluded_item_ids:arr(ID), item_ids:arr(ID)}),
  tool('hushgrove.info_request.answer', false, 'Answer a broker\'s request for more information on an item or request (target ID) with 1 to 10 identifier IDs of kinds it asked for and matches on. The sharing scope does not apply. The 30-day deadline restarts.',
    {target:ID, identifier_ids:arr(S, {maxItems:20})}, {target:ID, target_status:{const:'sent'}, identifier_ids:arr(ID), disclosure_id:ID, due_date:date}),
  tool('hushgrove.info_request.decline', false, 'Decline a broker\'s request for more information on an item or request (target ID). The target reads declined_info; a request outside the broker\'s registration gives a complaint ground.',
    {target:ID}, {target:ID, target_status:{const:'declined_info'}, complaint_ground:nul(S)}),
  tool('hushgrove.access.submit', false, 'Ask one registered broker which categories of data it holds. Needs a current verification, no open access request to that broker and identifiers of every kind it requires.',
    {broker_id:ID}, {id:ID, request_status:{const:'sent'}, broker_id:ID, due_date:date, identifier_ids:arr(ID)}),
  tool('hushgrove.correction.submit', false, 'Ask one registered broker to correct one category of data it holds, with the requested change in 1 to 500 characters. The same preconditions as an access request apply; a broker that deleted its records cannot be asked.',
    {broker_id:ID, category:S, requested_change:str(0, 2000)}, {id:ID, request_status:{const:'sent'}, broker_id:ID, due_date:date, identifier_ids:arr(ID)}),
  tool('hushgrove.request.withdraw', false, 'Withdraw an access or correction request that reads sent, info_requested or extended. Nothing more is disclosed for it.',
    {id:ID}, {id:ID, request_status:{const:'withdrawn'}, withdrawn_at:dt}),
  tool('hushgrove.complaint.file', false, 'File a complaint with the agency about one item or request (target ID). Ground: missed_deadline, missed_recheck, disputed_exemption or excessive_information_request. Statement of 1 to 2,000 characters. The ground must hold and its 90-day window be open.',
    {target:ID, ground:S, statement:str(0, 5000)}, {id:ID, complaint_status:{const:'filed'}, target:obj({kind:S, id:ID}), ground:S, window_ends_on:date}),
  tool('hushgrove.complaint.withdraw', false, 'Withdraw a complaint that reads filed or under_review.',
    {id:ID}, {id:ID, complaint_status:{const:'withdrawn'}}),
  tool('hushgrove.agent.authorize', false, 'Authorize an outside party to act for the consumer. Needs a current verification. Party name, optional organization, kind (removal_service, family_member, attorney, other) and email; 1 to 4 actions (access, correction, complaint, deletion_management); brokers all or a list; an expiry date after today and at most 365 days ahead; the current consent statement version; and the verified legal name as signature.',
    {party_name:str(0, 500), organization:nul(str(0, 500)), party_kind:S, party_email:str(0, 500), actions:arr(S, {maxItems:10}), brokers:brokersArg,
      expires_on:str(0, 40), consent_version:str(0, 40), signature:str(0, 500), person_id:ID},
    {id:ID, authorization_status:{const:'active'}, expires_on:date},
    ['party_name', 'party_kind', 'party_email', 'actions', 'brokers', 'expires_on', 'consent_version', 'signature']),
  tool('hushgrove.agent.revoke', false, 'Revoke an authorization that is not revoked, including an expired one. Later requests from the party are refused; actions already taken stay.',
    {id:ID}, {id:ID, authorization_status:{const:'revoked'}, revoked_at:dt})
];

function write(check) {
  const files = {'tools.json':tools, 'schemas/seed.schema.json':seed, 'schemas/events.schema.json':events, 'schemas/state.schema.json':state};
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    const text = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); }
    else fs.writeFileSync(target, text);
  }
  return drift;
}
module.exports = {write, tools};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Generated contract drift: ' + drift.join(', ')); process.exitCode = 1; }
}
