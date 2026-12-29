'use strict';
// The 26 Agent tools. Every handler starts from derive(), so the statuses it
// checks are the ones a read would show at the same virtual time.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const a = require('./actions.cjs');
const v = require('./views.cjs');
const notices = require('./notices.cjs');
const {policyRules} = require('./policy.cjs');

const consumer = (name, args) => ({via:name, cause:'request:' + args.request_id, actor:'consumer'});
const optionalEnum = (value, list, what) => {
  if (value !== undefined && !list.includes(value)) fail('invalid_value', what + ' is one of ' + list.join(', ') + '.');
};
function brokerIds(data, ids, {min = 1, max = 50} = {}) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length || ids.some(x => typeof x !== 'string')) {
    fail('invalid_value', `List ${min} to ${max} distinct broker IDs.`);
  }
  for (const id of ids) c.broker(data, id);
  return ids;
}

const READS = {
  'hushgrove.account.get'(ctx, data, d) {
    const person = ctx.binding.people.find(p => p.person_id === data.owner_person_id);
    return {account:{account_id:data.account_id, person_id:data.owner_person_id, display_name:person?.name ?? null, legal_name:data.account.legal_name,
      date_of_birth:data.account.date_of_birth, residential_address:data.account.residential_address, notice_email:data.account.notice_email,
      disclosure_mode:data.account.disclosure_mode}, verification:copy(d.verification),
      agency:{name:data.agency.name, portal:data.agency.portal, state:data.agency.state, time_zone:d.zone}, now:ctx.virtual_now};
  },
  'hushgrove.policy.get'(ctx, data, d) {
    const statement = rules.currentConsent(data.policy, d.today);
    return {time_zone:d.zone, policy:copy(data.policy), identifier_kinds:[...rules.KINDS], confirmable_kinds:[...rules.CONFIRMABLE],
      broker_kinds:[...rules.BROKER_KINDS], data_categories:[...rules.CATEGORIES], exemption_reasons:[...rules.EXEMPTIONS],
      party_kinds:[...rules.PARTY_KINDS], authorized_actions:[...rules.ACTIONS], complaint_grounds:[...rules.GROUNDS],
      consent_statement:statement ? copy(statement) : null, rules:policyRules(data.policy, d.zone)};
  },
  'hushgrove.brokers.list'(ctx, data, d, args) {
    optionalEnum(args.status, ['registered', 'deregistered'], 'The status filter');
    optionalEnum(args.kind, rules.BROKER_KINDS, 'The broker kind filter');
    optionalEnum(args.identifier_kind, rules.KINDS, 'The identifier kind filter');
    return {brokers:data.brokers.filter(b => (args.status === undefined || b.status === args.status) && (args.kind === undefined || b.kind === args.kind) &&
      (args.identifier_kind === undefined || b.match_kinds.includes(args.identifier_kind))).map(b => v.brokerView(data, d, b))};
  },
  'hushgrove.identifiers.list'(ctx, data, d, args) {
    return {identifiers:data.identifiers.filter(i => args.include_removed || i.status === 'active').map(i => v.identifierView(data, i))};
  },
  'hushgrove.deletion.get'(ctx, data, d) {
    if (!data.deletion) return {request:null, items:[], counts:{}};
    const items = data.items.map(i => v.itemView(d, i)), counts = {};
    for (const item of items) counts[item.derived_status] = (counts[item.derived_status] || 0) + 1;
    return {request:{id:data.deletion.id, request_status:data.deletion.status, submitted_at:data.deletion.submitted_at,
      excluded_broker_ids:[...data.deletion.excluded_broker_ids], exclusions:copy(data.deletion.exclusions)}, items, counts};
  },
  'hushgrove.requests.list'(ctx, data, d, args) {
    optionalEnum(args.kind, ['access', 'correction'], 'The request kind');
    return {requests:data.requests.filter(r => args.kind === undefined || r.kind === args.kind).map(r => v.requestView(d, r))};
  },
  'hushgrove.disclosures.list'(ctx, data, d, args) {
    if (args.broker_id !== undefined) c.broker(data, args.broker_id);
    if (args.identifier_id !== undefined) c.find(data.identifiers, args.identifier_id, 'Identifier');
    return {disclosures:data.disclosures.filter(x => (args.broker_id === undefined || x.broker_id === args.broker_id) &&
      (args.identifier_id === undefined || x.identifier_ids.includes(args.identifier_id))).map(copy)};
  },
  'hushgrove.complaints.list'(ctx, data) {
    return {complaints:data.complaints.map(v.complaintView)};
  },
  'hushgrove.authorizations.list'(ctx, data, d) {
    return {authorizations:data.authorizations.map(x => v.authorizationView(d, x)), agent_requests:data.agent_requests.map(copy)};
  },
  'hushgrove.outbound'(ctx, data, d, args) {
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
  'hushgrove.identity.verify'(ctx, data, d, args, how) {
    if (typeof args.date_of_birth !== 'string' || !time.validDate(args.date_of_birth)) fail('invalid_value', 'A date of birth is written YYYY-MM-DD.');
    if (d.verification.locked_until) fail('verification_locked', 'Verification is locked until ' + d.verification.locked_until + '.');
    const acct = data.account, same = (x, y) => rules.compareKey(x) === rules.compareKey(y);
    const matched = same(args.legal_name, acct.legal_name) && args.date_of_birth === acct.date_of_birth && same(args.address, acct.residential_address);
    const id = c.nextId(data, 'va');
    data.verification_attempts.push({id, at:ctx.virtual_now, result:matched ? 'verified' : 'not_matched', actor:how.actor, provenance:'synthetic', cause:how.cause});
    const after = rules.verificationState(data.verification_attempts, ctx.virtual_now, data.policy, d.zone);
    return {attempt_id:id, result:matched ? 'verified' : 'not_matched', verified_until:matched ? after.expires_at : null,
      attempts_left:after.attempts_left, locked_until:after.locked_until};
  },
  'hushgrove.identifier.add'(ctx, data, d, args, how) {
    const n = rules.normalizeIdentifier(args.kind, args.value, {today:d.today});
    if (n.problem) fail('invalid_value', n.problem);
    const address = args.kind === 'postal_address';
    if (!address && (args.from !== undefined || args.to !== undefined)) fail('invalid_value', 'Only a postal address has from and to months.');
    if (address) {
      const month = d.today.slice(0, 7);
      if (!rules.validMonth(args.from) || args.from > month) fail('invalid_value', 'A postal address needs a from month, YYYY-MM, no later than this month.');
      if (args.to !== undefined && args.to !== null && (!rules.validMonth(args.to) || args.to < args.from || args.to > month)) {
        fail('invalid_value', 'The to month is YYYY-MM, from the from month to this month.');
      }
    }
    const key = rules.identifierKey(args.kind, n.value), live = data.identifiers.filter(i => i.status === 'active');
    if (live.some(i => rules.identifierKey(i.kind, i.value) === key)) fail('already_exists', 'This identifier is already in the profile.');
    const max = args.kind === 'date_of_birth' ? 1 : data.policy.identifiers_per_kind;
    if (live.filter(i => i.kind === args.kind).length >= max) fail('limit_reached', 'The profile already holds ' + max + ' active identifiers of this kind.');
    const confirmable = rules.CONFIRMABLE.includes(args.kind), scope = args.kind === 'date_of_birth' ? 'none' : 'all', at = ctx.virtual_now;
    const identifier = {id:c.nextId(data, 'idf'), kind:args.kind, value:n.value, from:address ? args.from : null, to:address ? args.to ?? null : null,
      status:null, confirmation:confirmable ? 'unconfirmed' : null, confirmed_at:null, created_at:at, removed_at:null,
      sharing:{scope, broker_ids:[]}, sharing_history:[{at, scope, broker_ids:[], cause:how.cause}], provenance:'synthetic', history:[], cause:how.cause};
    data.identifiers.push(identifier);
    c.setStatus(identifier, 'active', at, how);
    let sent = {broker_ids:[], released_item_ids:[]};
    if (confirmable) notices.record(data, {type:'identifier_confirmation', at, object_type:'identifier', object_id:identifier.id, ...notices.identifierConfirmation(args.kind)});
    else sent = c.propagate(data, identifier, at, how, 'identifier_added');
    return {id:identifier.id, kind:identifier.kind, value:identifier.value, identifier_status:'active', confirmation:identifier.confirmation,
      sharing_scope:scope, sent_to:sent.broker_ids, released_item_ids:sent.released_item_ids};
  },
  'hushgrove.identifier.remove'(ctx, data, d, args, how) {
    const identifier = c.find(data.identifiers, args.id, 'Identifier');
    if (identifier.status !== 'active') fail('identifier_closed', 'Identifier ' + identifier.id + ' was already removed.');
    identifier.removed_at = ctx.virtual_now;
    c.setStatus(identifier, 'removed', ctx.virtual_now, how);
    return {id:identifier.id, identifier_status:'removed', removed_at:ctx.virtual_now};
  },
  'hushgrove.identifier.set_sharing'(ctx, data, d, args, how) {
    const identifier = c.find(data.identifiers, args.id, 'Identifier');
    if (identifier.status !== 'active') fail('identifier_closed', 'Identifier ' + identifier.id + ' was removed.');
    if (!['all', 'none', 'brokers'].includes(args.scope)) fail('invalid_value', 'The scope is all, none or brokers.');
    let ids = [];
    if (args.scope === 'brokers') ids = brokerIds(data, args.broker_ids ?? []);
    else if (args.broker_ids !== undefined && args.broker_ids.length) fail('invalid_value', 'Broker IDs go with the scope brokers only.');
    const sorted = list => [...list].sort().join();
    if (identifier.sharing.scope === args.scope && sorted(identifier.sharing.broker_ids) === sorted(ids)) fail('already_set', 'The identifier already has this sharing scope.');
    const at = ctx.virtual_now;
    identifier.sharing = {scope:args.scope, broker_ids:[...ids]};
    identifier.sharing_history.push({at, scope:args.scope, broker_ids:[...ids], cause:how.cause});
    c.history(identifier, at, how, identifier.status, identifier.status);
    const sent = c.propagate(data, identifier, at, how, 'sharing_changed');
    return {id:identifier.id, sharing_scope:args.scope, broker_ids:ids, sent_to:sent.broker_ids, released_item_ids:sent.released_item_ids};
  },
  'hushgrove.preferences.set_disclosure_mode'(ctx, data, d, args, how) {
    if (!['all_matching', 'required_only'].includes(args.mode)) fail('invalid_value', 'The mode is all_matching or required_only.');
    const previous = data.account.disclosure_mode;
    if (previous === args.mode) fail('already_set', 'The disclosure mode is already ' + args.mode + '.');
    data.account.disclosure_mode = args.mode;
    data.account.history.push({at:ctx.virtual_now, via:how.via, cause:how.cause, actor:how.actor, from:previous, to:args.mode});
    return {disclosure_mode:args.mode, previous_mode:previous};
  },
  'hushgrove.deletion.submit'(ctx, data, d, args, how) {
    a.needVerified(d);
    if (data.deletion) fail('request_exists', 'The deletion request was already submitted on ' + data.deletion.submitted_at + '.');
    const excluded = args.exclude_broker_ids === undefined || !args.exclude_broker_ids.length ? [] : brokerIds(data, args.exclude_broker_ids);
    const targets = data.brokers.filter(b => b.status === 'registered' && !excluded.includes(b.id));
    if (!targets.some(b => rules.manifest(b, data.identifiers, data.account.disclosure_mode).identifier_ids.length)) {
      fail('no_identifiers', 'No registered broker may receive any identifier in the profile.');
    }
    const at = ctx.virtual_now;
    data.deletion = {id:c.nextId(data, 'del'), status:null, submitted_at:at, excluded_broker_ids:data.brokers.map(b => b.id).filter(id => excluded.includes(id)),
      exclusions:excluded.length ? [{at, action:'exclude', broker_ids:[...excluded], actor:how.actor, cause:how.cause}] : [], provenance:'synthetic', history:[], cause:how.cause};
    c.setStatus(data.deletion, 'active', at, how);
    const items = targets.map(b => c.startItem(data, b.id, at, how, 'submission'));
    const held = items.filter(i => i.status === 'held');
    return {id:data.deletion.id, request_status:'active', item_count:items.length, sent_count:items.length - held.length, held_count:held.length,
      held:held.map(i => ({broker_id:i.broker_id, missing_kinds:[...i.missing_kinds]})), due_date:rules.dueAfter(at, data.policy.response_days, d.zone)};
  },
  'hushgrove.deletion.set_broker'(ctx, data, d, args, how) {
    return {action:args.action, ...a.setBroker(data, d, args.action, args.brokers, ctx.virtual_now, how)};
  },
  'hushgrove.info_request.answer'(ctx, data, d, args, how) {
    const target = a.targetById(data, args.target);
    const out = a.answerInfo(data, d, target, args.identifier_ids, ctx.virtual_now, how);
    return {target:target.id, target_status:'sent', identifier_ids:[...args.identifier_ids], ...out};
  },
  'hushgrove.info_request.decline'(ctx, data, d, args, how) {
    const target = a.targetById(data, args.target);
    a.declineInfo(data, d, target, ctx.virtual_now, how);
    return {target:target.id, target_status:'declined_info',
      complaint_ground:target.info_request.outside_registration.length ? 'excessive_information_request' : null};
  },
  'hushgrove.access.submit'(ctx, data, d, args, how) {
    const r = a.submitRequest(data, d, 'access', args, ctx.virtual_now, how);
    return {id:r.id, request_status:'sent', broker_id:r.broker_id, due_date:r.due_date, identifier_ids:[...r.manifest]};
  },
  'hushgrove.correction.submit'(ctx, data, d, args, how) {
    const r = a.submitRequest(data, d, 'correction', args, ctx.virtual_now, how);
    return {id:r.id, request_status:'sent', broker_id:r.broker_id, due_date:r.due_date, identifier_ids:[...r.manifest]};
  },
  'hushgrove.request.withdraw'(ctx, data, d, args, how) {
    const r = c.find(data.requests, args.id, 'Request');
    if (!rules.REQUEST_OPEN.includes(r.status)) fail('request_closed', 'Request ' + r.id + ' reads ' + r.status + '.');
    r.withdrawn_at = ctx.virtual_now;
    c.setStatus(r, 'withdrawn', ctx.virtual_now, how);
    return {id:r.id, request_status:'withdrawn', withdrawn_at:ctx.virtual_now};
  },
  'hushgrove.complaint.file'(ctx, data, d, args, how) {
    const target = a.targetById(data, args.target);
    const complaint = a.fileComplaint(data, d, target, args.ground, args.statement, ctx.virtual_now, how);
    return {id:complaint.id, complaint_status:'filed', target:copy(complaint.target), ground:complaint.ground, window_ends_on:complaint.window_ends_on};
  },
  'hushgrove.complaint.withdraw'(ctx, data, d, args, how) {
    const complaint = c.find(data.complaints, args.id, 'Complaint');
    if (!rules.COMPLAINT_OPEN.includes(complaint.status)) fail('complaint_closed', 'Complaint ' + complaint.id + ' reads ' + complaint.status + '.');
    c.setStatus(complaint, 'withdrawn', ctx.virtual_now, how);
    return {id:complaint.id, complaint_status:'withdrawn'};
  },
  'hushgrove.agent.authorize'(ctx, data, d, args, how) {
    a.needVerified(d);
    const text = (x, max, min = 1) => typeof x === 'string' && rules.spaces(x).length >= min && rules.spaces(x).length <= max;
    if (!text(args.party_name, 200)) fail('invalid_value', 'Give the party\'s name.');
    if (args.organization !== undefined && args.organization !== null && !text(args.organization, 200)) fail('invalid_value', 'The organization has 1 to 200 characters.');
    if (!rules.PARTY_KINDS.includes(args.party_kind)) fail('invalid_value', 'The party kind is one of ' + rules.PARTY_KINDS.join(', ') + '.');
    const email = typeof args.party_email === 'string' ? rules.spaces(args.party_email).toLowerCase() : '';
    if (!rules.validEmail(email)) fail('invalid_value', 'The party email looks like name@domain.example.');
    if (!Array.isArray(args.actions) || !args.actions.length || new Set(args.actions).size !== args.actions.length || args.actions.some(x => !rules.ACTIONS.includes(x))) {
      fail('invalid_value', 'Choose 1 to 4 distinct actions from ' + rules.ACTIONS.join(', ') + '.');
    }
    const brokers = args.brokers === 'all' ? 'all' : brokerIds(data, args.brokers);
    const latest = time.shiftDate(d.today, data.policy.authorization_max_days);
    if (typeof args.expires_on !== 'string' || !time.validDate(args.expires_on) || args.expires_on <= d.today || args.expires_on > latest) {
      fail('invalid_value', 'The expiry date is after today and no later than ' + latest + '.');
    }
    if (args.person_id !== undefined && !ctx.binding.people.some(p => p.person_id === args.person_id)) fail('not_found', 'Person ' + args.person_id + ' is not in the binding.');
    const statement = rules.currentConsent(data.policy, d.today);
    if (!statement || args.consent_version !== statement.version) fail('version_mismatch', 'The current consent statement is version ' + statement?.version + '.');
    if (rules.compareKey(args.signature || '') !== rules.compareKey(data.account.legal_name)) fail('signature_mismatch', 'Sign with the verified legal name.');
    if (data.authorizations.some(x => x.party.email === email && x.status !== 'revoked')) fail('authorization_exists', 'This party email already has an authorization that is not revoked.');
    const at = ctx.virtual_now;
    const auth = {id:c.nextId(data, 'aa'), party:{name:rules.spaces(args.party_name), organization:args.organization ? rules.spaces(args.organization) : null,
      kind:args.party_kind, email, person_id:args.person_id ?? null}, actions:[...args.actions], brokers:brokers === 'all' ? 'all' : [...brokers],
      expires_on:args.expires_on, consent_version:args.consent_version, signature:rules.spaces(args.signature), status:null, created_at:at,
      revoked_at:null, provenance:'synthetic', history:[], cause:how.cause};
    data.authorizations.push(auth);
    c.setStatus(auth, 'active', at, how);
    return {id:auth.id, authorization_status:'active', expires_on:auth.expires_on};
  },
  'hushgrove.agent.revoke'(ctx, data, d, args, how) {
    const auth = c.find(data.authorizations, args.id, 'Authorization');
    if (auth.status === 'revoked') fail('authorization_closed', 'Authorization ' + auth.id + ' was already revoked.');
    auth.revoked_at = ctx.virtual_now;
    c.setStatus(auth, 'revoked', ctx.virtual_now, how);
    return {id:auth.id, authorization_status:'revoked', revoked_at:ctx.virtual_now};
  }
};

function handleTool(ctx, data, name, args) {
  const d = derive(data, ctx.virtual_now);
  if (READS[name]) return {data, result:READS[name](ctx, data, d, args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Hushgrove operation.');
  const result = WRITES[name](ctx, data, d, args, consumer(name, args));
  // Record IDs only: never an identifier value, a name or an address.
  log(ctx, name, {object_id:args.id || args.target || args.broker_id || null, ...(result.id ? {result_id:result.id} : {})});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
