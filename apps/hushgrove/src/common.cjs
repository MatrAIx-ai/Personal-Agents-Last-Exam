'use strict';
// Low-level state changes shared by tools and events. Handlers work on Core's
// copy of the data, so a failure after a partial change still commits nothing.
const {fail} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');

function nextId(data, kind) {
  data.counters[kind] += 1;
  return kind + '-' + data.counters[kind];
}
function find(list, id, what) {
  const record = list.find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist.');
  return record;
}
function history(record, at, how, from, to) {
  record.history.push({at, via:how.via, cause:how.cause, actor:how.actor, from, to});
}
function setStatus(record, status, at, how) {
  const from = record.status;
  record.status = status;
  history(record, at, how, from, status);
}
const broker = (data, id) => find(data.brokers, id, 'Broker');
const latestItem = (data, brokerId) => data.items.filter(i => i.broker_id === brokerId).sort((a, b) => b.seq - a.seq)[0] || null;
const targetKind = target => target.rechecks !== undefined ? 'deletion_item' : target.kind + '_request';
const mode = data => data.account.disclosure_mode;

// Every disclosure to a broker passes through here, so the log is complete.
function disclose(data, {at, target, identifier_ids, actor, mode:how, reason, cause}) {
  const id = nextId(data, 'dsc');
  data.disclosures.push({id, at, broker_id:target.broker_id, identifier_ids:[...identifier_ids], target:{kind:targetKind(target), id:target.id},
    actor, mode:how, reason, provenance:'synthetic', cause});
  for (const i of identifier_ids) if (!target.manifest.includes(i)) target.manifest.push(i);
  return id;
}
// Sends an item or request with its manifest and starts its 30-day deadline.
function send(data, target, ids, at, how, reason) {
  target.sent_at = at;
  target.due_date = rules.dueAfter(at, data.policy.response_days, data.agency.time_zone);
  target.missing_kinds = [];
  setStatus(target, 'sent', at, how);
  return disclose(data, {at, target, identifier_ids:ids, actor:how.actor, mode:mode(data), reason, cause:how.cause});
}
// A new deletion item for a broker: sent when its required kinds can be met, held otherwise.
function startItem(data, brokerId, at, how, reason) {
  const b = broker(data, brokerId), seq = data.items.filter(i => i.broker_id === brokerId).length + 1;
  const item = {id:'di-' + brokerId + '-' + seq, broker_id:brokerId, seq, status:null, created_at:at, sent_at:null, due_date:null,
    missing_kinds:[], manifest:[], responses:[], extension:null, info_request:null, missed_due_dates:[], rechecks:[], excluded_at:null,
    withdrawn_at:null, directed:null, provenance:'synthetic', history:[], cause:how.cause};
  data.items.push(item);
  const m = rules.manifest(b, data.identifiers, mode(data));
  if (m.missing_kinds.length) {
    item.missing_kinds = m.missing_kinds;
    setStatus(item, 'held', at, how);
  } else send(data, item, m.identifier_ids, at, how, reason);
  return item;
}

// After an identifier is added, confirmed or shared more widely, send it at once
// to each broker that may now receive it, and release held items it completes.
const RECEIVING = ['sent', 'extended', 'info_requested', 'deleted', 'no_record_found', 'partially_exempt'];
function propagate(data, identifier, at, how, reason) {
  const out = {disclosure_ids:[], released_item_ids:[], broker_ids:[]};
  if (!data.deletion) return out;
  const excluded = new Set(data.deletion.excluded_broker_ids);
  for (const b of data.brokers) {
    if (b.status !== 'registered' || excluded.has(b.id)) continue;
    const item = latestItem(data, b.id);
    if (!item || item.excluded_at) continue;
    if (item.status === 'held') {
      const m = rules.manifest(b, data.identifiers, mode(data));
      if (!m.missing_kinds.length) {
        out.disclosure_ids.push(send(data, item, m.identifier_ids, at, how, 'held_released'));
        out.released_item_ids.push(item.id); out.broker_ids.push(b.id);
      } else item.missing_kinds = m.missing_kinds;
      continue;
    }
    if (!RECEIVING.includes(item.status) || item.manifest.includes(identifier.id)) continue;
    const kinds = mode(data) === 'required_only' ? b.required_kinds : b.match_kinds;
    if (!rules.eligible(identifier, b.id) || !kinds.includes(identifier.kind)) continue;
    out.disclosure_ids.push(disclose(data, {at, target:item, identifier_ids:[identifier.id], actor:how.actor, mode:mode(data), reason, cause:how.cause}));
    out.broker_ids.push(b.id);
  }
  return out;
}

// Selectors for events: records made in a run are found by facts a Task author knows.
function selectIdentifier(data, kind, value) {
  const n = rules.normalizeIdentifier(kind, value);
  if (n.problem) fail('invalid_value', n.problem);
  const key = rules.identifierKey(kind, n.value);
  const found = data.identifiers.filter(i => i.status !== 'removed' && i.kind === kind && rules.identifierKey(i.kind, i.value) === key);
  return one(found, 'No identifier of kind ' + kind + ' with that value that is not removed.');
}
function one(found, none) {
  if (!found.length) fail('no_match', none);
  if (found.length > 1) fail('multiple_matches', 'Several records match: ' + found.map(r => r.id).join(', ') + '.');
  return found[0];
}
// A deletion item is the broker's latest item; a request is the broker's open request of that kind.
function selectTarget(data, target, {open = true} = {}) {
  broker(data, target.broker_id);
  if (target.kind === 'deletion_item') {
    const item = latestItem(data, target.broker_id);
    if (!item) fail('no_match', 'There is no deletion item for broker ' + target.broker_id + '.');
    return item;
  }
  const kind = target.kind.replace('_request', '');
  const list = data.requests.filter(r => r.broker_id === target.broker_id && r.kind === kind);
  if (open) return one(list.filter(r => rules.REQUEST_OPEN.includes(r.status)), 'There is no open ' + kind + ' request to broker ' + target.broker_id + '.');
  if (!list.length) fail('no_match', 'There is no ' + kind + ' request to broker ' + target.broker_id + '.');
  return list.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at)).at(-1);
}
// The one authorization for the email that is not revoked, even an expired one;
// otherwise the most recently created revoked one, so its refusal is still recorded.
function selectAuthorization(data, email) {
  const key = rules.spaces(email).toLowerCase();
  const all = data.authorizations.filter(a => a.party.email === key);
  if (!all.length) fail('no_match', 'No authorization names the party email ' + key + '.');
  const live = all.filter(a => a.status !== 'revoked');
  if (live.length) return one(live, '');
  return all.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).at(-1);
}
function selectComplaint(data, target) {
  broker(data, target.broker_id);
  return one(data.complaints.filter(c => c.broker_id === target.broker_id && c.target.kind === target.kind && rules.COMPLAINT_OPEN.includes(c.status)),
    'There is no open complaint about broker ' + target.broker_id + ' and its ' + target.kind.replace('_', ' ') + 's.');
}

module.exports = {nextId, find, history, setStatus, broker, latestItem, targetKind, mode, disclose, send, startItem, propagate, RECEIVING,
  selectIdentifier, selectTarget, selectAuthorization, selectComplaint, one};
