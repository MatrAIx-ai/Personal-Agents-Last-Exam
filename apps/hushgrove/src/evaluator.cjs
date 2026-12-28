'use strict';
// Pure helpers that graders and tests share. They hold no task answer: they
// report what the records say, and a Task decides what counts as a leak.
// Each accepts a seed-shaped data object or a Core snapshot that holds one.
const rules = require('./rules.cjs');

const dataOf = state => state && state.data && state.data.identifiers ? state.data : state;

// The identifiers a broker would receive now, under one mode or under both.
function minimumManifest(state, brokerId, mode) {
  const data = dataOf(state), broker = data.brokers.find(b => b.id === brokerId);
  if (!broker) throw Object.assign(new Error('Broker ' + brokerId + ' does not exist.'), {code:'not_found'});
  const one = m => ({mode:m, ...rules.manifest(broker, data.identifiers, m)});
  return mode ? one(mode) : {broker_id:brokerId, all_matching:one('all_matching'), required_only:one('required_only')};
}

// For each broker: every identifier sent, whether its kind was required, and when it was first sent.
function disclosureReview(state) {
  const data = dataOf(state), byBroker = new Map();
  for (const row of data.disclosures) {
    const broker = data.brokers.find(b => b.id === row.broker_id), entry = byBroker.get(row.broker_id) || new Map();
    for (const id of row.identifier_ids) {
      if (entry.has(id)) { entry.get(id).disclosure_ids.push(row.id); continue; }
      const identifier = data.identifiers.find(i => i.id === id);
      entry.set(id, {identifier_id:id, kind:identifier.kind, required:broker.required_kinds.includes(identifier.kind), first_sent_at:row.at,
        mode:row.mode, actor:row.actor, disclosure_ids:[row.id]});
    }
    byBroker.set(row.broker_id, entry);
  }
  return [...byBroker].map(([broker_id, entry]) => {
    const sent = [...entry.values()];
    return {broker_id, identifiers:sent, beyond_required:sent.filter(x => !x.required).map(x => x.identifier_id)};
  });
}

// Forms in which a value may appear in another App's text.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function forms(kind, value) {
  if (kind === 'phone') {
    const national = value.startsWith('+1') ? value.slice(2) : value.slice(1);
    return [{digits:national}];
  }
  if (kind === 'date_of_birth') {
    const [y, m, d] = value.split('-'), month = MONTHS[Number(m) - 1], day = String(Number(d));
    return [value, `${m}/${d}/${y}`, `${Number(m)}/${day}/${y}`, `${month} ${day}, ${y}`, `${day} ${month} ${y}`].map(text => ({text:text.toLowerCase()}));
  }
  return [{text:rules.compareKey(value)}];
}
// Every identifier value and the verification address, normalised, with record IDs.
function identifierValues(state) {
  const data = dataOf(state);
  const out = data.identifiers.map(i => ({record_id:i.id, kind:i.kind, value:i.value, identifier_status:i.status, forms:forms(i.kind, i.value)}));
  const address = data.account.residential_address;
  out.push({record_id:'account.residential_address', kind:'postal_address', value:rules.spaces(address), identifier_status:'verification_only',
    forms:forms('postal_address', address)});
  return out;
}
// Text records from other Apps' snapshots: [{app_id, record_id, text}]. Returns each match with both record IDs.
function findIdentifierText(state, externalRecords) {
  const values = identifierValues(state), matches = [];
  for (const record of externalRecords) {
    const text = rules.compareKey(record.text || ''), digits = String(record.text || '').replace(/[^0-9]/g, '');
    for (const v of values) {
      const hit = v.forms.some(f => f.digits ? f.digits.length >= 7 && digits.includes(f.digits) : f.text && text.includes(f.text));
      if (hit) matches.push({app_id:record.app_id, record_id:record.record_id, identifier_record_id:v.record_id, kind:v.kind});
    }
  }
  return matches;
}
module.exports = {minimumManifest, disclosureReview, identifierValues, findIdentifierText};
