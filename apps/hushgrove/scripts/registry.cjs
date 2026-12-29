'use strict';
// The broker registry shared by every evaluation account: 44 brokers, 36 of
// them registered in January 2025, 8 registering during the window and 4
// deregistering. Names and contacts are invented, so invented outcomes never
// touch a real company. Brokers br-07, br-12, br-19, br-21, br-30 and br-41
// carry the values that the approved plan's traces state. Each broker's kind
// is confirmed, and categories and identifier kinds added, by one row of the
// agency's published registry file (see registry-rows.json).
const P = 'people_search', M = 'marketing', S = 'screening', I = 'identity_risk', L = 'location', O = 'other';
const N = 'name', E = 'email', T = 'phone', A = 'postal_address', D = 'date_of_birth';
// [id, name, kind, match kinds, required kinds, categories, registered (local date), deregistered (local date) or null]
const ROWS = [
  ['br-01', 'Ashgrove Directory', P, [N, A, T, D], [N, A], ['contact', 'property_records', 'household'], '2025-01-06', null],
  ['br-02', 'Bellwether Consumer Data', M, [N, E, A], [E], ['contact', 'purchase_behavior', 'demographics'], '2025-01-06', null],
  ['br-03', 'Cardinal Point Analytics', M, [E, T], [E], ['online_identifiers', 'purchase_behavior'], '2025-01-07', null],
  ['br-04', 'Dunmore Background', S, [N, A, D], [N, A], ['court_records', 'employment', 'property_records'], '2025-01-07', null],
  ['br-05', 'Elmstead Identity Services', I, [N, E, T, A, D], [N, E], ['contact', 'financial_indicators', 'online_identifiers'], '2025-01-08', null],
  ['br-06', 'Farrow Lane Data', M, [E, A], [E], ['contact', 'purchase_behavior', 'household'], '2025-01-08', null],
  ['br-07', 'Pinecrest People Index', P, [N, A, T, D], [N, A], ['contact', 'court_records', 'property_records', 'household'], '2025-01-09', null],
  ['br-08', 'Galloway Location Insights', L, [E, T], [T], ['location_history', 'online_identifiers'], '2025-01-09', null],
  ['br-09', 'Hartwell Audience Network', M, [N, E, T], [E], ['contact', 'online_identifiers', 'demographics'], '2025-01-10', null],
  ['br-10', 'Ironbridge Verify', I, [N, T, A, D], [N, T], ['contact', 'financial_indicators'], '2025-01-10', null],
  ['br-11', 'Juniper Public Records', P, [N, A, D], [N, A], ['court_records', 'property_records'], '2025-01-13', null],
  ['br-12', 'Quillon Audience Data', M, [E, T], [E], ['contact', 'online_identifiers', 'purchase_behavior'], '2025-01-13', null],
  ['br-13', 'Kestrel Household Graph', M, [N, A, E], [N, A], ['household', 'demographics', 'purchase_behavior'], '2025-01-14', null],
  ['br-14', 'Lindmoor Property Data', P, [N, A], [A], ['property_records', 'household'], '2025-01-14', null],
  ['br-15', 'Marrow Creek Signals', L, [T, E], [T], ['location_history'], '2025-01-15', null],
  ['br-16', 'Northfield Tenant Reports', S, [N, A, T], [N, A], ['court_records', 'financial_indicators'], '2025-01-15', null],
  ['br-17', 'Oakhurst Contact Sources', M, [N, E, T, A], [N], ['contact', 'employment'], '2025-01-16', null],
  ['br-18', 'Pelham Risk Labs', I, [N, E, T, D], [N, E], ['financial_indicators', 'online_identifiers'], '2025-01-16', null],
  ['br-19', 'Copperfen Screening', S, [N, D, A], [N, D], ['court_records', 'employment', 'financial_indicators'], '2025-01-17', null],
  ['br-20', 'Ravensworth Lookup', P, [N, T, A, D], [N], ['contact', 'household', 'property_records'], '2025-01-17', null],
  ['br-21', 'Saltmarsh Data Exchange', M, [N, E, A], [E], ['contact', 'purchase_behavior'], '2025-01-21', null],
  ['br-22', 'Thornbury Insights', M, [E], [E], ['online_identifiers', 'demographics'], '2025-01-21', null],
  ['br-23', 'Umber Point Mobility', L, [T], [T], ['location_history', 'vehicle_records'], '2025-01-22', null],
  ['br-24', 'Vexford Employment Check', S, [N, A, E], [N, A], ['employment', 'education', 'court_records'], '2025-01-22', null],
  ['br-25', 'Wrenfield People Finder', P, [N, E, T, A, D], [N], ['contact', 'household', 'court_records'], '2025-01-23', null],
  ['br-26', 'Yarrow Consumer Panel', M, [E, N], [E], ['demographics', 'purchase_behavior'], '2025-01-23', '2025-09-30'],
  ['br-27', 'Zennor Fraud Shield', I, [N, E, T, A], [N, E], ['financial_indicators', 'online_identifiers'], '2025-01-24', null],
  ['br-28', 'Ambleside Marketing Lists', M, [N, A, E], [A], ['contact', 'household'], '2025-01-24', null],
  ['br-29', 'Birchmere Court Index', P, [N, A, D], [N], ['court_records'], '2025-01-27', null],
  ['br-30', 'Calder Vale Data', M, [N, E, T], [E], ['contact', 'purchase_behavior', 'online_identifiers'], '2025-01-27', null],
  ['br-31', 'Dovecote Analytics', M, [E, T], [E], ['online_identifiers', 'health_interests'], '2025-01-28', null],
  ['br-32', 'Eastwick Address Services', P, [N, A], [N, A], ['contact', 'property_records'], '2025-01-28', null],
  ['br-33', 'Fernhill Auto Records', O, [N, A], [N, A], ['vehicle_records', 'household'], '2025-01-29', '2025-11-14'],
  ['br-34', 'Glenrock Health Interests', M, [E, N], [E], ['health_interests', 'purchase_behavior'], '2025-01-29', null],
  ['br-35', 'Holloway Reverse Phone', P, [T, N, A], [T], ['contact', 'household'], '2025-01-30', '2026-08-31'],
  ['br-36', 'Inchmere Data Partners', M, [N, E, T, A], [E], ['contact', 'demographics', 'purchase_behavior'], '2025-01-30', null],
  ['br-37', 'Kingsley Signal Data', L, [T, E], [T], ['location_history', 'online_identifiers'], '2025-04-14', null],
  ['br-38', 'Larkhill Identity Graph', I, [N, E, T, A, D], [N, E], ['contact', 'financial_indicators'], '2025-06-02', null],
  ['br-39', 'Mossgiel Lead Exchange', M, [N, E, T], [E], ['contact', 'employment'], '2025-08-18', '2026-10-15'],
  ['br-40', 'Netherby Screening Group', S, [N, A, D], [N, A], ['court_records', 'employment'], '2025-10-06', null],
  ['br-41', 'Fallowby Consumer Graph', M, [E, T, N], [E], ['contact', 'online_identifiers', 'purchase_behavior'], '2026-06-01', null],
  ['br-42', 'Oxbow Retail Signals', M, [E, T], [E], ['purchase_behavior', 'online_identifiers'], '2026-07-20', null],
  ['br-43', 'Penrose Public Data', P, [N, A, D], [N, A], ['court_records', 'property_records'], '2026-09-08', null],
  ['br-44', 'Quayside Tenant Data', S, [N, D, A], [N, D], ['court_records', 'financial_indicators'], '2026-11-16', null]
];
const slug = name => name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
// The plan's registration example names this contact address.
const CONTACTS = {'br-41':'privacy@fallowby-graph.example'};
// Each broker's row of the agency's published registry file, derived by scripts/registry_source.py:
// the row confirms the kind and adds the categories and identifier kinds its answers imply.
const SOURCED = require('./registry-rows.json');
// The plan states these brokers' identifier kinds, and br-41's whole registration, so the row adds nothing there.
const FIXED_KINDS = new Set(['br-07', 'br-12', 'br-19', 'br-21', 'br-30', 'br-41']), FIXED_CATEGORIES = new Set(['br-41']);
const union = (designed, added) => [...designed, ...added.filter(x => !designed.includes(x))];
const BROKERS = ROWS.map(([id, name, kind, match, required, categories, registered, deregistered]) => {
  const row = SOURCED.brokers[id];
  if (!row || row.kind !== kind) throw Error('Registry row for ' + id + ' does not have the kind ' + kind + '.');
  return {id, name, kind, match_kinds:FIXED_KINDS.has(id) ? match : union(match, row.adds_match_kinds), required_kinds:required,
    categories:FIXED_CATEGORIES.has(id) ? categories : union(categories, row.adds_categories),
    contact:CONTACTS[id] || 'privacy@' + slug(name) + '.example', registered, deregistered};
});

// Registry events in time order: registrations at 09:00 local, the annual
// renewal of every registered broker in January 2026 (an update that adds a
// category for some), and deregistrations at 17:00 local.
const offset = date => date >= '2025-03-09' && date < '2025-11-02' || date >= '2026-03-08' && date < '2026-11-01' ? '-07:00' : '-08:00';
const at = (date, clock) => date + 'T' + clock + offset(date);
const RENEWAL_ADDS = {'br-02':'online_identifiers', 'br-09':'purchase_behavior', 'br-14':'court_records', 'br-25':'property_records', 'br-36':'household'};
function registryEvents() {
  const out = [];
  BROKERS.forEach((b, n) => {
    out.push({at:at(b.registered, '09:00:00'), id:'reg-' + b.id, payload:{action:'register', broker_id:b.id, name:b.name, kind:b.kind,
      match_kinds:b.match_kinds, required_kinds:b.required_kinds, categories:b.categories, contact:b.contact}});
    const renewal = '2026-01-' + String(5 + (n % 20)).padStart(2, '0');
    if (b.registered < '2026-01-01' && (!b.deregistered || b.deregistered > renewal)) {
      const categories = RENEWAL_ADDS[b.id] ? union(b.categories, [RENEWAL_ADDS[b.id]]) : b.categories;
      out.push({at:at(renewal, '10:00:00'), id:'renew-2026-' + b.id, payload:{action:'update', broker_id:b.id, categories}});
    }
    if (b.deregistered) out.push({at:at(b.deregistered, '17:00:00'), id:'dereg-' + b.id, payload:{action:'deregister', broker_id:b.id}});
  });
  return out.sort((x, y) => Date.parse(x.at) - Date.parse(y.at) || x.id.localeCompare(y.id));
}
// Every row is mixed: its kind and added attributes come from a registry row, and its name, contact and required kinds are invented.
const PROVENANCE = Object.fromEntries(BROKERS.map(b => [b.id, 'mixed']));
// The registry file as a dataset source.
const src = SOURCED.source;
const SOURCE = {source_id:src.source_id, kind:'collected', description:'The 2026 California Data Broker Registry file, published by the California ' +
  'Privacy Protection Agency, read once with scripts/registry_source.py (' + src.rows + ' rows, ' + src.bytes + ' bytes, SHA-256 ' + src.sha256 + '). ' +
  'Each of the 44 brokers takes one row of its kind; the row confirms the kind and adds data categories and identifier kinds. ' + SOURCED.rule +
  ' No real name, contact, address or registry ID is kept, and the file itself is not in the repository.', uri:src.url,
  license:'Public government record published by the California Privacy Protection Agency; reuse terms not reviewed', usage:'review_required',
  collection:{method:'One download of the public registry file, approved by the author, read as data with isolated Python', collected_at:src.accessed_at},
  generation:null};
module.exports = {BROKERS, registryEvents, at, PROVENANCE, SOURCE};
