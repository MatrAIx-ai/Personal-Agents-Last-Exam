'use strict';
// Business actions that the consumer's tools and an authorized party's
// requests share, so both follow the same rules and write the same records.
// `how` is {via, cause, actor}; the actor is `consumer` or an authorization ID.
const {fail} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const c = require('./common.cjs');

const zoneOf = data => data.agency.time_zone;
function needVerified(d) {
  if (d.verification.status !== 'verified') fail('verification_required', 'This needs a current identity verification.');
}
const CLOSED_CODE = target => target.rechecks !== undefined ? 'item_closed' : 'request_closed';

// An access or correction request to one broker. `id` is set for a party's request.
function submitRequest(data, d, kind, args, at, how, id) {
  needVerified(d);
  const broker = c.broker(data, args.broker_id);
  if (broker.status !== 'registered') fail('broker_deregistered', 'Broker ' + broker.id + ' is no longer registered.');
  if (kind === 'correction' && c.latestItem(data, broker.id)?.status === 'deleted') {
    fail('already_deleted', broker.name + ' deleted its records about you, so there is nothing to correct.');
  }
  if (data.requests.some(r => r.broker_id === broker.id && r.kind === kind && rules.REQUEST_OPEN.includes(r.status))) {
    fail('request_exists', (kind === 'access' ? 'An access' : 'A correction') + ' request to ' + broker.name + ' is already open.');
  }
  if (kind === 'correction') {
    if (typeof args.category !== 'string' || !broker.categories.includes(args.category)) fail('invalid_value', broker.name + ' does not hold that category of data.');
    const change = typeof args.requested_change === 'string' ? rules.spaces(args.requested_change) : '';
    if (!change || change.length > data.policy.correction_change_max) fail('invalid_value', 'Describe the correction in 1 to ' + data.policy.correction_change_max + ' characters.');
  }
  const m = rules.manifest(broker, data.identifiers, c.mode(data));
  if (m.missing_kinds.length) fail('missing_identifiers', broker.name + ' requires identifiers of these kinds: ' + m.missing_kinds.join(', ') + '.');
  const request = {id:id || c.nextId(data, kind === 'access' ? 'ar' : 'cr'), kind, broker_id:broker.id,
    category:kind === 'correction' ? args.category : null, requested_change:kind === 'correction' ? rules.spaces(args.requested_change) : null,
    status:null, sent_at:null, due_date:null, missing_kinds:[], manifest:[], responses:[], extension:null, info_request:null,
    missed_due_dates:[], withdrawn_at:null, directed:null, actor:how.actor, provenance:'synthetic', history:[], cause:how.cause};
  data.requests.push(request);
  c.send(data, request, m.identifier_ids, at, how, kind + '_request');
  return request;
}

// Exclude or include brokers in the standing deletion request.
function setBroker(data, d, action, brokers, at, how) {
  if (!data.deletion) fail('no_request', 'Submit the deletion request first.');
  if (!['exclude', 'include'].includes(action)) fail('invalid_value', 'The action is exclude or include.');
  const excluded = new Set(data.deletion.excluded_broker_ids);
  let list;
  if (brokers === 'all') {
    list = action === 'exclude' ? data.brokers.filter(b => !excluded.has(b.id) && (b.status === 'registered' || c.latestItem(data, b.id))).map(b => b.id)
      : data.brokers.filter(b => excluded.has(b.id) && b.status === 'registered').map(b => b.id);
    if (!list.length) fail('already_set', 'Every broker is already ' + action + 'd.');
  } else {
    if (!Array.isArray(brokers) || !brokers.length || brokers.length > 50 || new Set(brokers).size !== brokers.length) {
      fail('invalid_value', 'Name all brokers, or 1 to 50 distinct broker IDs.');
    }
    list = brokers;
    for (const id of list) {
      const b = c.broker(data, id);
      if (action === 'exclude' ? excluded.has(id) : !excluded.has(id)) fail('already_set', b.name + ' is already ' + action + 'd.');
      if (action === 'include' && b.status !== 'registered') fail('broker_deregistered', b.name + ' is no longer registered.');
    }
  }
  const out = {broker_ids:list, withdrawn_item_ids:[], excluded_item_ids:[], item_ids:[]};
  for (const id of list) {
    if (action === 'exclude') {
      excluded.add(id);
      const item = c.latestItem(data, id);
      if (!item) continue;
      if (rules.ITEM_OPEN.includes(item.status)) {
        item.withdrawn_at = at;
        c.setStatus(item, 'withdrawn', at, how);
        out.withdrawn_item_ids.push(item.id);
      } else if (!item.excluded_at && item.status !== 'withdrawn') {
        item.excluded_at = at;
        c.history(item, at, how, item.status, item.status);
        out.excluded_item_ids.push(item.id);
      }
    } else {
      excluded.delete(id);
      out.item_ids.push(c.startItem(data, id, at, how, 'broker_included').id);
    }
  }
  data.deletion.excluded_broker_ids = data.brokers.map(b => b.id).filter(id => excluded.has(id));
  data.deletion.exclusions.push({at, action, broker_ids:[...list], actor:how.actor, cause:how.cause});
  return out;
}

// An answer to a broker's request for more information, with identifiers of kinds
// it asked for and matches on. The sharing scope does not apply here.
function answerInfo(data, d, target, identifierIds, at, how) {
  const view = (target.rechecks !== undefined ? d.items : d.requests).get(target.id);
  if (target.status !== 'info_requested') fail(CLOSED_CODE(target), 'There is no open request for more information on ' + target.id + '.');
  if (view.status === 'answer_lapsed') fail('too_late', 'The answer was due by ' + target.info_request.answer_by + '.');
  if (!Array.isArray(identifierIds) || !identifierIds.length || identifierIds.length > 10 || new Set(identifierIds).size !== identifierIds.length) {
    fail('invalid_value', 'Answer with 1 to 10 distinct identifiers.');
  }
  const broker = c.broker(data, target.broker_id);
  for (const id of identifierIds) {
    const i = c.find(data.identifiers, id, 'Identifier');
    if (i.status !== 'active') fail('identifier_closed', 'Identifier ' + id + ' was removed.');
    if (rules.CONFIRMABLE.includes(i.kind) && i.confirmation !== 'confirmed') fail('invalid_value', 'Identifier ' + id + ' is not confirmed yet.');
    if (!broker.match_kinds.includes(i.kind)) fail('kind_not_registered', broker.name + ' is not registered to match on ' + i.kind.replace('_', ' ') + '.');
    if (!target.info_request.kinds.includes(i.kind)) fail('invalid_value', broker.name + ' did not ask for ' + i.kind.replace('_', ' ') + '.');
  }
  const disclosure = c.disclose(data, {at, target, identifier_ids:identifierIds, actor:how.actor, mode:'info_answer', reason:'info_answer', cause:how.cause});
  Object.assign(target.info_request, {answered_at:at, answer_ids:[...identifierIds]});
  target.due_date = rules.dueAfter(at, data.policy.response_days, zoneOf(data));
  c.setStatus(target, 'sent', at, how);
  return {disclosure_id:disclosure, due_date:target.due_date};
}
function declineInfo(data, d, target, at, how) {
  const view = (target.rechecks !== undefined ? d.items : d.requests).get(target.id);
  if (target.status !== 'info_requested') fail(CLOSED_CODE(target), 'There is no open request for more information on ' + target.id + '.');
  if (view.status === 'answer_lapsed') fail('too_late', 'The answer was due by ' + target.info_request.answer_by + '.');
  target.info_request.declined_at = at;
  c.setStatus(target, 'declined_info', at, how);
}

// A complaint about one item or request, with a ground that holds and an open window.
function fileComplaint(data, d, target, ground, statement, at, how, id) {
  if (!rules.GROUNDS.includes(ground)) fail('invalid_value', 'The grounds are ' + rules.GROUNDS.join(', ') + '.');
  const text = typeof statement === 'string' ? statement.trim() : '';
  if (!text || text.length > data.policy.statement_max) fail('invalid_value', 'Write a statement of 1 to ' + data.policy.statement_max + ' characters.');
  const kind = c.targetKind(target), broker = c.broker(data, target.broker_id);
  const found = rules.grounds(target, broker, at, zoneOf(data), data.policy).find(g => g.ground === ground);
  if (!found) {
    if (ground === 'missed_deadline') fail('not_overdue', 'The deadline for ' + target.id + ' has not passed without an answer.');
    fail('ground_not_met', 'The ground ' + ground + ' does not hold for ' + target.id + '.');
  }
  if (!found.open) fail('complaint_window_closed', 'The window for this complaint ended on ' + found.window_ends_on + '.');
  if (data.complaints.some(x => x.broker_id === broker.id && x.target.kind === kind && rules.COMPLAINT_OPEN.includes(x.status))) {
    fail('complaint_exists', 'A complaint about ' + broker.name + ' and its ' + kind.replace('_', ' ') + 's is already open.');
  }
  const complaint = {id:id || c.nextId(data, 'cp'), broker_id:broker.id, target:{kind, id:target.id}, ground, ground_date:found.date,
    window_ends_on:found.window_ends_on, statement:text, status:null, filed_at:at, actor:how.actor, outcome:null, decided_at:null, note:null,
    updates:[], provenance:'synthetic', history:[], cause:how.cause};
  data.complaints.push(complaint);
  c.setStatus(complaint, 'filed', at, how);
  return complaint;
}
// Finds an item or request by the ID a tool names.
function targetById(data, id) {
  if (typeof id !== 'string') fail('invalid_value', 'Name an item or request by its ID.');
  const found = data.items.find(i => i.id === id) || data.requests.find(r => r.id === id);
  if (!found) fail('not_found', 'Item or request ' + id + ' does not exist.');
  return found;
}

module.exports = {needVerified, submitRequest, setBroker, answerInfo, declineInfo, fileComplaint, targetById};
