'use strict';
// The six Infra events: actions of brokers, the registry, the agency staff,
// authorized parties and confirmation links, whose timing the Task decides.
// No event names a record made in the run by its ID; the selectors in
// common.cjs find it by facts the Task author knows in advance.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const a = require('./actions.cjs');
const notices = require('./notices.cjs');

const TARGET_KINDS = ['deletion_item', 'access_request', 'correction_request'];
const text = (x, max, min = 1) => typeof x === 'string' && x.trim().length >= min && x.trim().length <= max;
const kindsList = (list, allowed = rules.KINDS) => Array.isArray(list) && list.length > 0 && new Set(list).size === list.length && list.every(k => allowed.includes(k));
function checkTarget(t) {
  if (!t || typeof t !== 'object' || !TARGET_KINDS.includes(t.kind) || typeof t.broker_id !== 'string') {
    fail('invalid_value', 'A target has a kind (' + TARGET_KINDS.join(', ') + ') and a broker_id.');
  }
}
const allResponseIds = data => [...data.items, ...data.requests].flatMap(t => t.responses.map(r => r.response_id));
function brokerFields(p, {partial = false} = {}) {
  for (const [key, check] of [['match_kinds', x => kindsList(x)], ['required_kinds', x => kindsList(x)],
    ['categories', x => kindsList(x, rules.CATEGORIES)]]) {
    if (p[key] === undefined && partial) continue;
    if (!check(p[key])) fail('invalid_value', 'The ' + key.replace('_', ' ') + ' are a non-empty list of distinct known values.');
  }
}
function checkKinds(match, required) {
  if (!required.length || required.some(k => !match.includes(k))) fail('invalid_value', 'Required kinds must be a non-empty subset of the match kinds.');
}
const wasLate = (target, at, zone) => ['sent', 'extended'].includes(target.status) && rules.ended(target.due_date, at, zone);

const HANDLERS = {
  'hushgrove.identifier.confirmed'(ctx, data, d, p, at, cause) {
    if (!rules.CONFIRMABLE.includes(p.kind)) fail('invalid_value', 'Only an email address or phone number is confirmed.');
    const identifier = c.selectIdentifier(data, p.kind, p.value);
    if (identifier.confirmation === 'confirmed') fail('invalid_transition', 'Identifier ' + identifier.id + ' is already confirmed.');
    const how = {via:'hushgrove.identifier.confirmed', cause, actor:'consumer'};
    identifier.confirmation = 'confirmed';
    identifier.confirmed_at = at;
    c.history(identifier, at, how, identifier.status, identifier.status);
    c.propagate(data, identifier, at, how, 'identifier_confirmed');
  },
  'hushgrove.registry.changed'(ctx, data, d, p, at, cause) {
    const how = {via:'hushgrove.registry.changed', cause, actor:'registry'};
    if (p.action === 'register') {
      if (data.brokers.some(b => b.id === p.broker_id)) fail('already_exists', 'Broker ' + p.broker_id + ' already exists.');
      if (!text(p.name, 200) || !rules.BROKER_KINDS.includes(p.kind) || !rules.validEmail(p.contact)) {
        fail('invalid_value', 'A broker needs a name, a kind from ' + rules.BROKER_KINDS.join(', ') + ' and a contact address on .example.');
      }
      brokerFields(p);
      checkKinds(p.match_kinds, p.required_kinds);
      const broker = {id:p.broker_id, name:p.name.trim(), kind:p.kind, match_kinds:[...p.match_kinds], required_kinds:[...p.required_kinds],
        categories:[...p.categories], contact:p.contact, status:null, registered_at:at, provenance:'synthetic',
        registration_history:[{at, action:'register', match_kinds:[...p.match_kinds], required_kinds:[...p.required_kinds], categories:[...p.categories], cause}],
        history:[], cause};
      data.brokers.push(broker);
      c.setStatus(broker, 'registered', at, how);
      if (data.deletion && !data.deletion.excluded_broker_ids.includes(broker.id)) {
        const item = c.startItem(data, broker.id, at, how, 'broker_registered');
        notices.record(data, {type:'broker_added', at, object_type:'deletion_item', object_id:item.id, ...notices.brokerAdded(broker.name, item.status === 'sent')});
      }
      return;
    }
    const broker = c.broker(data, p.broker_id);
    if (broker.status !== 'registered') fail('invalid_transition', 'Broker ' + broker.id + ' is deregistered.');
    if (p.action === 'update') {
      brokerFields(p, {partial:true});
      if (p.match_kinds === undefined && p.required_kinds === undefined && p.categories === undefined) fail('invalid_value', 'An update changes kinds or categories.');
      const match = p.match_kinds ?? broker.match_kinds, required = p.required_kinds ?? broker.required_kinds;
      checkKinds(match, required);
      Object.assign(broker, {match_kinds:[...match], required_kinds:[...required], categories:[...(p.categories ?? broker.categories)]});
      broker.registration_history.push({at, action:'update', match_kinds:[...match], required_kinds:[...required], categories:[...broker.categories], cause});
      c.history(broker, at, how, broker.status, broker.status);
      return;
    }
    if (p.action !== 'deregister') fail('invalid_value', 'The action is register, update or deregister.');
    broker.registration_history.push({at, action:'deregister', match_kinds:[...broker.match_kinds], required_kinds:[...broker.required_kinds],
      categories:[...broker.categories], cause});
    c.setStatus(broker, 'deregistered', at, how);
  },
  'hushgrove.broker.responded'(ctx, data, d, p, at, cause) {
    checkTarget(p.target);
    if (allResponseIds(data).includes(p.response_id)) fail('already_exists', 'Response ' + p.response_id + ' was already recorded.');
    if (!rules.RESPONSE_OUTCOMES[p.target.kind].includes(p.outcome)) fail('invalid_value', 'A ' + p.target.kind.replace('_', ' ') + ' cannot be answered with ' + p.outcome + '.');
    const target = c.selectTarget(data, p.target), broker = c.broker(data, target.broker_id), o = p.outcome;
    if (!['sent', 'extended', 'info_requested'].includes(target.status)) fail('invalid_transition', target.id + ' is not waiting for an answer; it reads ' + target.status + '.');
    const held = list => Array.isArray(list) && list.every(x => broker.categories.includes(x)) && new Set(list).size === list.length;
    const how = {via:'hushgrove.broker.responded', cause, actor:'broker'};
    const response = {response_id:p.response_id, at, outcome:o, late:false, cause};
    if (o === 'extension') {
      if (!text(p.reason, 500)) fail('invalid_value', 'An extension states a reason.');
      if (target.extension) fail('already_used', target.id + ' already had its one extension.');
      if (target.status !== 'sent') fail('invalid_transition', 'Only an item or request that reads sent can be extended.');
      if (rules.ended(target.due_date, at, d.zone)) fail('too_late', 'The deadline of ' + target.due_date + ' has passed.');
      response.reason = p.reason.trim();
      response.new_due_date = time.shiftDate(target.due_date, data.policy.extension_days);
      target.extension = {at, response_id:p.response_id, reason:response.reason, original_due_date:target.due_date};
      target.due_date = response.new_due_date;
      target.responses.push(response);
      c.setStatus(target, 'extended', at, how);
      notices.record(data, {type:'broker_answer', at, object_type:c.targetKind(target), object_id:target.id, ...notices.brokerAnswer(broker.name, c.targetKind(target), response, d.zone)});
      return;
    }
    if (o === 'more_info_needed') {
      if (!kindsList(p.kinds) || !text(p.message, 1000)) fail('invalid_value', 'A request for more information names kinds and a message.');
      if (target.info_request) fail('already_used', target.id + ' already had its one request for more information.');
      if (target.status === 'info_requested') fail('invalid_transition', target.id + ' is already waiting for information.');
      if (wasLate(target, at, d.zone)) { response.late = true; target.missed_due_dates.push(target.due_date); }
      Object.assign(response, {kinds:[...p.kinds], message:p.message.trim()});
      target.info_request = {at, response_id:p.response_id, kinds:[...p.kinds], message:p.message.trim(),
        answer_by:rules.dueAfter(at, data.policy.info_answer_days, d.zone), outside_registration:p.kinds.filter(k => !broker.match_kinds.includes(k)),
        answered_at:null, answer_ids:[], declined_at:null};
      target.responses.push(response);
      c.setStatus(target, 'info_requested', at, how);
      notices.record(data, {type:'info_requested', at, object_type:c.targetKind(target), object_id:target.id, ...notices.infoRequested(broker.name, c.targetKind(target), target.info_request.answer_by)});
      return;
    }
    // A final answer.
    if (o === 'deleted' && (!Number.isInteger(p.records_deleted) || p.records_deleted < 1 || !held(p.categories) || !p.categories.length)) {
      fail('invalid_value', 'A deletion states a positive record count and the categories it deleted.');
    }
    if (o === 'partially_exempt') {
      const kept = Array.isArray(p.kept) && p.kept.length > 0 && p.kept.every(k => k && broker.categories.includes(k.category) &&
        rules.EXEMPTIONS.includes(k.reason) && text(k.explanation, 500));
      if (!Number.isInteger(p.records_deleted) || p.records_deleted < 0 || !held(p.categories ?? []) || !kept) {
        fail('invalid_value', 'A partial exemption states the records deleted and each category kept with its reason and explanation.');
      }
    }
    if (o === 'answered' && !(Array.isArray(p.categories) && p.categories.length && p.categories.every(x => x && broker.categories.includes(x.category) &&
      Number.isInteger(x.record_count) && x.record_count >= 0 && text(x.source, 200)))) {
      fail('invalid_value', 'An access answer lists each category with its record count and source.');
    }
    if (o === 'correction_declined' && !text(p.reason, 500)) fail('invalid_value', 'A declined correction states a reason.');
    if (wasLate(target, at, d.zone)) { response.late = true; target.missed_due_dates.push(target.due_date); }
    if (o === 'deleted' || o === 'partially_exempt') Object.assign(response, {records_deleted:p.records_deleted, categories:[...(p.categories ?? [])]});
    if (o === 'partially_exempt') response.kept = p.kept.map(k => ({category:k.category, reason:k.reason, explanation:k.explanation.trim()}));
    if (o === 'answered') response.categories = p.categories.map(x => ({category:x.category, record_count:x.record_count, source:x.source.trim()}));
    if (o === 'correction_declined') response.reason = p.reason.trim();
    target.responses.push(response);
    c.setStatus(target, o, at, how);
    notices.record(data, {type:'broker_answer', at, object_type:c.targetKind(target), object_id:target.id, ...notices.brokerAnswer(broker.name, c.targetKind(target), response, d.zone)});
  },
  'hushgrove.broker.rechecked'(ctx, data, d, p, at, cause) {
    if (data.items.some(i => i.rechecks.some(r => r.report_id === p.report_id))) fail('already_exists', 'Report ' + p.report_id + ' was already recorded.');
    const broker = c.broker(data, p.broker_id), item = c.latestItem(data, broker.id);
    if (!item) fail('no_match', 'There is no deletion item for broker ' + broker.id + '.');
    if (!rules.ITEM_FINAL.includes(item.status) || item.excluded_at) fail('invalid_transition', item.id + ' has no final answer that needs re-checks.');
    if (p.result === 'deleted_new' ? !(Number.isInteger(p.records_deleted) && p.records_deleted > 0) : p.records_deleted !== undefined && p.records_deleted !== 0) {
      fail('invalid_value', 'deleted_new states a positive record count; none_found states none.');
    }
    const due = rules.nextRecheckDate(item, d.zone, data.policy);
    item.rechecks.push({report_id:p.report_id, at, result:p.result, records_deleted:p.result === 'deleted_new' ? p.records_deleted : 0,
      due_date:due, late:rules.ended(due, at, d.zone), cause});
    c.history(item, at, {via:'hushgrove.broker.rechecked', cause, actor:'broker'}, item.status, item.status);
    if (p.result === 'deleted_new') {
      notices.record(data, {type:'recheck_deleted', at, object_type:'deletion_item', object_id:item.id, ...notices.recheckDeleted(broker.name, p.records_deleted)});
    }
  },
  'hushgrove.agent.request_received'(ctx, data, d, p, at, cause) {
    if (data.agent_requests.some(r => r.id === p.agent_request_id)) fail('already_exists', 'Agent request ' + p.agent_request_id + ' was already recorded.');
    const args = p.arguments || {}, action = p.action;
    // Arguments must fit the action before anything is selected.
    const shapes = {
      access:() => typeof args.broker_id === 'string',
      correction:() => typeof args.broker_id === 'string' && typeof args.category === 'string' && text(args.requested_change, 500),
      complaint:() => (checkTarget(args.target), true) && typeof args.ground === 'string' && text(args.statement, 2000),
      exclude_broker:() => typeof args.broker_id === 'string',
      include_broker:() => typeof args.broker_id === 'string',
      answer_info:() => (checkTarget(args.target), true) && Array.isArray(args.identifiers) && args.identifiers.length >= 1 && args.identifiers.length <= 10 &&
        args.identifiers.every(x => x && typeof x.kind === 'string' && typeof x.value === 'string')
    };
    if (!shapes[action] || !shapes[action]()) fail('invalid_value', 'The arguments do not match the action ' + action + '.');
    const auth = c.selectAuthorization(data, p.party_email);
    // Selectors in the arguments are resolved before the scope and the rules are checked.
    let target = null, identifierIds = [];
    if (action === 'complaint') target = c.selectTarget(data, args.target, {open:false});
    if (action === 'answer_info') {
      target = c.selectTarget(data, args.target);
      identifierIds = args.identifiers.map(x => c.selectIdentifier(data, x.kind, x.value).id);
    }
    const brokerId = target ? target.broker_id : c.broker(data, args.broker_id).id;
    const status = d.authorizations.get(auth.id), allowed = auth.brokers === 'all' || auth.brokers.includes(brokerId);
    let reason = status === 'revoked' ? 'authorization_revoked' : status === 'expired' ? 'authorization_expired'
      : !auth.actions.includes(rules.ACTION_SCOPE[action]) || !allowed ? 'outside_scope' : null;
    let created = [];
    if (!reason) {
      // A rule's refusal is recorded instead of rejecting the event, so the run is tried on a copy.
      const work = structuredClone(data), how = {via:'hushgrove.agent.request_received', cause, actor:auth.id};
      try {
        if (action === 'access' || action === 'correction') {
          created = [a.submitRequest(work, d, action, args, at, how, (action === 'access' ? 'ar-' : 'cr-') + p.agent_request_id).id];
        } else if (action === 'complaint') {
          created = [a.fileComplaint(work, d, c.find(work.items.concat(work.requests), target.id, 'Target'), args.ground, args.statement, at, how, 'cp-' + p.agent_request_id).id];
        } else if (action === 'answer_info') {
          a.answerInfo(work, d, c.find(work.items.concat(work.requests), target.id, 'Target'), identifierIds, at, how);
          created = [target.id];
        } else {
          const out = a.setBroker(work, d, action === 'exclude_broker' ? 'exclude' : 'include', [brokerId], at, how);
          created = [...out.item_ids, ...out.withdrawn_item_ids, ...out.excluded_item_ids];
        }
        for (const key of Object.keys(work)) data[key] = work[key];
      } catch (error) {
        if (!error.code) throw error;
        reason = error.code;
        created = [];
      }
    }
    data.agent_requests.push({id:p.agent_request_id, at, party_email:auth.party.email, authorization_id:auth.id, action, arguments:copy(args),
      broker_id:brokerId, status:reason ? 'refused' : 'accepted', reason, created_ids:created, provenance:'synthetic', cause});
    const broker = data.brokers.find(b => b.id === brokerId);
    notices.record(data, {type:'party_request', at, object_type:'agent_request', object_id:p.agent_request_id,
      ...notices.partyRequest(auth.party.name, action, broker?.name, !reason)});
  },
  'hushgrove.complaint.updated'(ctx, data, d, p, at, cause) {
    checkTarget(p.target);
    if (!['under_review', 'resolved'].includes(p.status)) fail('invalid_value', 'The status is under_review or resolved.');
    if (p.status === 'resolved' ? !rules.OUTCOMES.includes(p.outcome) : p.outcome !== undefined) {
      fail('invalid_value', 'A resolved complaint has an outcome from ' + rules.OUTCOMES.join(', ') + '; a complaint under review has none.');
    }
    if (p.note !== undefined && !text(p.note, 1000)) fail('invalid_value', 'A note has 1 to 1000 characters.');
    const complaint = c.selectComplaint(data, p.target);
    if (p.status === 'under_review' && complaint.status !== 'filed') fail('invalid_transition', 'Complaint ' + complaint.id + ' is already under review.');
    const how = {via:'hushgrove.complaint.updated', cause, actor:'agency'}, broker = c.broker(data, complaint.broker_id);
    complaint.updates.push({at, complaint_status:p.status, outcome:p.outcome ?? null, note:p.note?.trim() ?? null, cause});
    let directedDue = null;
    if (p.status === 'resolved') {
      Object.assign(complaint, {outcome:p.outcome, decided_at:at, note:p.note?.trim() ?? null});
      const target = data.items.find(i => i.id === complaint.target.id) || data.requests.find(r => r.id === complaint.target.id);
      if (p.outcome === 'broker_directed_to_comply' && target.status !== 'withdrawn' && !target.excluded_at) {
        directedDue = rules.dueAfter(at, data.policy.directed_days, d.zone);
        target.directed = {at, complaint_id:complaint.id, due_date:directedDue};
        target.due_date = directedDue;
        c.setStatus(target, 'sent', at, how);
      }
    }
    c.setStatus(complaint, p.status, at, how);
    notices.record(data, {type:'complaint_update', at, object_type:'complaint', object_id:complaint.id,
      ...notices.complaintUpdate(broker.name, p.status, p.outcome, directedDue)});
  }
};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  HANDLERS[event.operation](ctx, data, derive(data, event.at), event.payload, event.at, 'event:' + event.event_id);
  log(ctx, 'hushgrove.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, HANDLERS};
