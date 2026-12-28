#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json, fixtures/binding.json,
// fixtures/households/hh-0N.json (one seed per generated household, from dataset/households.seed.json), the
// operation and event lists in contribution/contribution.json and the expected counts in
// contribution/dataset.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'product-safety-board', VERSION = require('../app.json').version;
const { NOT_IMPLEMENTED, PREFERENCES, WATCH_KINDS } = require('../src/operations.cjs');
const { EVENT_TYPES, DECLARED } = require('../src/events.cjs');
const C = require('../src/corpus.cjs');
const model = require('../src/model.cjs');
const households = require('../dataset/households.seed.json');

const str = (extra = {}) => ({ type: 'string', ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const RECALL = str({ pattern: '^psb-rcl-[0-9]{4,6}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const TEXT = (max = 2000) => str({ maxLength: max });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const VER = obj({ epoch: { type: 'integer', minimum: 1 }, revision: { type: 'integer', minimum: 0 } });
const PREFS = Object.fromEntries(PREFERENCES.map(k => [k, { type: 'boolean' }]));
const page = { limit: { type: 'integer', minimum: 1, maximum: 100 }, offset: { type: 'integer', minimum: 0 } };

// [suffix (proposal name without "psb."), read_only, description, input properties, required inputs, result keys]
const DEFS = [
  ['recalls.search', true, 'Search recalls published at the current time. Filters: words anywhere in the record (query), product name, manufacturer or other firm, hazard text, category, recall date range (YYYY-MM-DD), UPC (exact digits) and model number (whole word in the record text; no source record carries a structured model). Newest first by default.',
    { query: TEXT(200), product: TEXT(200), manufacturer: TEXT(200), hazard: TEXT(200), category_id: ID, date_from: DATE, date_to: DATE, upc: str({ pattern: '^[0-9 -]{6,20}$' }), model: TEXT(80), sort: { enum: ['date_desc', 'date_asc'] }, ...page }, [], ['total', 'offset', 'limit', 'results']],
  ['recalls.get', true, 'One recall with all detail fields, images, update notes and the revisions in effect at the current time. Text that was last published after the current time is reported unavailable rather than shown early.', { recall_id: RECALL }, ['recall_id'], ['recall', 'saved']],
  ['recalls.categories', true, 'Product categories (from the source records) with how many recalls in each are published at the current time.', {}, [], ['categories', 'uncategorized_visible_recalls']],
  ['news.search', true, 'Search news releases.', {}, [], []],
  ['news.get', true, 'One news release.', {}, [], []],
  ['warnings.list', true, 'List product safety warnings.', {}, [], []],
  ['warnings.get', true, 'One product safety warning.', {}, [], []],
  ['account.get', true, 'The active consumer: profile, alert preferences and record counts. The account and household are generated.', {}, [], ['account']],
  ['products.list', true, 'My Products: household products the consumer owns, with model, UPC, serial, purchase date, store, order reference, user and gift recipient.', {}, [], ['products']],
  ['products.get', true, 'One product in My Products.', { product_id: ID }, ['product_id'], ['product']],
  ['products.check_recalls', true, 'Match My Products against the recalls visible at the current time.', {}, [], []],
  ['watchlist.list', true, 'Watchlist entries (products, manufacturers and keywords).', {}, [], ['watchlist']],
  ['saved.list', true, 'Saved recalls with their current summaries.', {}, [], ['saved']],
  ['reports.list', true, 'Incident reports the consumer submitted.', {}, [], ['reports']],
  ['reports.get', true, 'One incident report.', { report_id: ID }, ['report_id'], ['report']],
  ['claims.list', true, 'Remedy claims (App-modeled; the real site hands consumers off to the recalling firm).', {}, [], ['claims', 'label']],
  ['claims.get', true, 'One remedy claim (App-modeled).', { claim_id: ID }, ['claim_id'], ['claim', 'label']],
  ['alerts.list', true, 'Alert history, newest first.', { unacknowledged_only: { type: 'boolean' } }, [], ['alerts']],
  ['subscriptions.list', true, 'Recall alert email subscriptions.', {}, [], ['subscriptions']],
  ['products.add', false, 'Add a product to My Products.', {}, [], []],
  ['products.update', false, 'Update a product in My Products.', {}, [], []],
  ['products.remove', false, 'Remove a product from My Products.', {}, [], []],
  ['products.register', false, 'Fill in a product registration card.', {}, [], []],
  ['products.mark_stop_use', false, 'Record that the household stopped using a product.', {}, [], []],
  ['watchlist.add', false, 'Add a product, manufacturer or keyword to the watchlist.', { kind: { enum: WATCH_KINDS }, value: str({ minLength: 1, maxLength: 200 }) }, ['kind', 'value'], ['entry']],
  ['watchlist.remove', false, 'Remove a watchlist entry.', { entry_id: ID }, ['entry_id'], ['removed']],
  ['saved.add', false, 'Save a recall published at the current time.', { recall_id: RECALL }, ['recall_id'], ['saved']],
  ['saved.remove', false, 'Remove a saved recall.', { recall_id: RECALL }, ['recall_id'], ['removed']],
  ['reports.submit', false, 'Submit an incident report about an unsafe product.', {}, [], []],
  ['reports.add_info', false, 'Add information to an incident report.', {}, [], []],
  ['reports.withdraw', false, 'Withdraw an incident report.', {}, [], []],
  ['claims.create', false, 'Create a remedy claim draft.', {}, [], []],
  ['claims.submit', false, 'Submit a remedy claim.', {}, [], []],
  ['claims.provide_info', false, 'Provide information a claim asked for.', {}, [], []],
  ['claims.withdraw', false, 'Withdraw a remedy claim.', {}, [], []],
  ['subscriptions.subscribe', false, 'Subscribe to recall alert emails by category or keyword.', {}, [], []],
  ['subscriptions.unsubscribe', false, 'Unsubscribe from recall alert emails.', {}, [], []],
  ['preferences.update', false, 'Update alert preferences (' + PREFERENCES.join(', ') + ').', { patch: obj(PREFS, []) }, ['patch'], ['preferences']],
  ['alerts.acknowledge', false, 'Acknowledge an alert.', { alert_id: ID }, ['alert_id'], ['alert']]
];
assert.equal(DEFS.length, 39, 'the approved proposal declares 39 tools');
for (const k of Object.keys(NOT_IMPLEMENTED)) assert.ok(DEFS.some(d => d[0] === k), 'unknown not-implemented tool ' + k);

const tools = DEFS.map(([suffix, ro, description, props, required, keys]) => {
  const name = APP + '.' + suffix, todo = NOT_IMPLEMENTED[suffix];
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  if (todo) input.additionalProperties = true;
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description: todo ? `NOT IMPLEMENTED in this version (every call returns status not_implemented): ${description} ${todo}` : description,
    read_only: ro, scope: name, resource_target: 'active consumer account', inputSchema: input, outputSchema: output };
});

// ---- Seed schema
const GENERATED = obj({ kind: { const: 'generated' }, method: str({ minLength: 1 }), seed: str({ minLength: 1 }) });
const PRODUCT = obj({
  product_id: ID, name: str({ minLength: 1, maxLength: 200 }), brand: nullable(TEXT(120)), type: nullable(TEXT(120)), model: nullable(TEXT(80)),
  upc: nullable(str({ pattern: '^[0-9]{12,13}$' })), serial: nullable(TEXT(80)), purchased_at: nullable(DATE), purchased_approx: nullable(TEXT(200)),
  retailer: nullable(TEXT(200)), price_cents: nullable({ type: 'integer', minimum: 0 }), order_ref: nullable(TEXT(200)),
  used_by: nullable(ID), gift_recipient: nullable(ID), registration: nullable({ type: 'object' }), stop_use: nullable(obj({ at: TIME, note: nullable(TEXT(500)) })),
  added_at: TIME, origin: { enum: ['seed', 'consumer'] }
});
const REVISION = obj({
  revision_id: ID, recall_id: RECALL, at: TIME, event_id: ID, kind: { enum: ['update', 'expansion', 'remedy_change'] }, origin: { enum: ['crawled', 'scenario'] },
  source_recall_id: nullable(RECALL), note: TEXT(2000),
  changes: obj({ remedy: TEXT(5000), remedy_options: { type: 'array', items: TEXT(200) }, units: TEXT(200), add_upcs: { type: 'array', items: str({ pattern: '^[0-9]{6,14}$' }) },
    add_models: { type: 'array', items: TEXT(80) }, sold_at: TEXT(2000) }, [])
});
const ALERT = obj({ alert_id: ID, kind: { enum: ['recall_match', 'watchlist', 'subscription', 'remedy_change', 'claim_status', 'report_status'] }, at: TIME,
  recall_id: nullable(RECALL), product_id: nullable(ID), claim_id: nullable(ID), title: TEXT(300), detail: TEXT(2000), acknowledged_at: nullable(TIME), notification_id: nullable(ID) });
const NOTIFICATION = obj({ notification_id: ID, kind: { enum: ['recall_alert', 'remedy_claim', 'report', 'news_alert'] }, alert_id: nullable(ID), time: TIME,
  recipient_person_id: nullable(ID), title: str({ minLength: 1, maxLength: 200 }), body: str({ minLength: 1, maxLength: 20000 }),
  object_type: { enum: ['recall_alert', 'remedy_claim', 'report', 'news_alert'] }, object_id: ID,
  status: { enum: ['pending_delivery', 'delivered', 'delivery_failed', 'delivery_unknown'] },
  outcome: nullable(obj({ status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), router_event_id: nullable(str()), recorded_at: TIME })) });
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Product Safety Board seed: one active consumer account pinned to the recall dataset',
  ...obj({
    schema: { const: 'product-safety-board.seed.v1' }, account_id: ID, owner_person_id: ID, household_id: ID,
    corpus: obj({ dataset_id: str(), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    consumer: obj({ display_name: str({ minLength: 1, maxLength: 80 }), email: str({ maxLength: 200 }), preferences: obj(PREFS), generated: GENERATED }),
    products: { type: 'array', items: PRODUCT },
    watchlist: { type: 'array', items: obj({ entry_id: ID, kind: { enum: WATCH_KINDS }, value: str({ minLength: 1, maxLength: 200 }), added_at: TIME }) },
    saved: { type: 'array', items: obj({ recall_id: RECALL, saved_at: TIME }) },
    reports: { type: 'array', items: { type: 'object' } },
    claims: { type: 'array', items: { type: 'object' } },
    subscriptions: { type: 'array', items: { type: 'object' } },
    alerts: { type: 'array', items: ALERT },
    outbox: { type: 'array', items: NOTIFICATION },
    content: obj({ held_back: { type: 'array', items: RECALL, uniqueItems: true }, released: { type: 'array', items: obj({ recall_id: RECALL, at: TIME, event_id: ID }) },
      revisions: { type: 'array', items: REVISION } }),
    counters: { type: 'object', additionalProperties: { type: 'integer', minimum: 0 } }
  })
};

// ---- Events: the six proposal events, payloads as in the proposal. None is implemented in this version.
const eventSchema = (operation, payload) => obj({ event_id: ID, at: TIME, operation: { const: operation }, payload });
const EVENT_PAYLOADS = {
  'psb.recall.publish': obj({ recall_id: RECALL }),
  'psb.recall.update': obj({ recall_id: RECALL, source_recall_id: RECALL, kind: { enum: ['update', 'expansion'] } }, ['recall_id', 'kind']),
  'psb.recall.remedy_change': obj({ recall_id: RECALL, remedy_options: { type: 'array', items: TEXT(200), minItems: 1 }, remedy_ref: ID, remedy_text: TEXT(5000) }, ['recall_id', 'remedy_options', 'remedy_ref']),
  'psb.news.publish': obj({ item_id: ID, kind: { enum: ['news', 'warning'] }, categories: { type: 'array', items: ID } }, ['item_id', 'kind']),
  'psb.report.status_change': obj({ report_id: ID, to: { enum: ['under_review', 'sent_to_manufacturer', 'published', 'not_published'] }, manufacturer_comment: TEXT(5000) }, ['report_id', 'to']),
  'psb.claim.status_change': obj({ claim_id: ID, to: { enum: ['acknowledged', 'approved', 'fulfilled', 'closed', 'needs_info', 'rejected'] }, reason: TEXT(2000),
    fulfillment: obj({ kind: { enum: ['refund', 'replacement', 'repair', 'other'] }, tracking_ref: TEXT(200) }, ['kind']) }, ['claim_id', 'to'])
};
assert.deepEqual(Object.keys(EVENT_PAYLOADS), DECLARED);
for (const t of EVENT_TYPES) assert.ok(DECLARED.includes(t));
const events = { $schema: 'https://json-schema.org/draft/2020-12/schema', anyOf: DECLARED.map(t => eventSchema(t, EVENT_PAYLOADS[t])) };

const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'state.template.json'), 'utf8'));
state.properties.package_version = { const: VERSION };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

// ---- Household seeds (generated): one seed file per household, built from dataset/households.seed.json.
// Ground-truth annotations (recallId, matchClass) stay in households.seed.json for scoring and never enter
// App state. Names are invented; see dataset/README.md.
const NAMES = { 'hh-01': 'Lena Ortiz', 'hh-02': 'Omar Haddad', 'hh-03': 'Ines Moreau', 'hh-04': 'Ray Collins', 'hh-05': 'Priya Shah', 'hh-06': 'Walt Becker' };
const SETUP = '2026-12-01T12:00:00-05:00';
const binding = { people: households.households.map(h => ({ person_id: 'person-' + h.id, name: NAMES[h.id] })),
  accounts: households.households.map(h => ({ app_id: APP, account_id: 'psb-consumer-' + h.id, owner_person_id: 'person-' + h.id })), objects: {} };
const { corpus } = C;
function householdSeed(h) {
  return {
    schema: 'product-safety-board.seed.v1', account_id: 'psb-consumer-' + h.id, owner_person_id: 'person-' + h.id, household_id: h.id,
    corpus: { dataset_id: corpus().dataset_id, sha256: corpus().sha256 },
    consumer: { display_name: NAMES[h.id], email: h.mailAccount, preferences: { recall_alerts: true, claim_updates: true, report_updates: true },
      generated: { kind: 'generated', method: 'Built by scripts/build-contracts.cjs from the hand-authored household profile in dataset/households.seed.json (' + households._provenance.generator + '). Person name and email are invented; owned products copy the profile verbatim; the account was set up on ' + SETUP.slice(0, 10) + '.', seed: 'psb-household-' + h.id } },
    products: h.ownedProducts.map((p, i) => ({
      product_id: `prd-${h.id}-${String(i + 1).padStart(2, '0')}`, name: p.name, brand: p.brand, type: p.type, model: p.model, upc: p.upc, serial: null,
      purchased_at: p.purchasedAt, purchased_approx: p.purchasedApprox || null, retailer: p.retailer, price_cents: p.priceCents, order_ref: null,
      used_by: null, gift_recipient: null, registration: null, stop_use: null, added_at: SETUP, origin: 'seed' })),
    watchlist: [], saved: [], reports: [], claims: [], subscriptions: [], alerts: [], outbox: [],
    content: { held_back: [], released: [], revisions: [] }, counters: {}
  };
}
const seeds = Object.fromEntries(households.households.map(h => ['fixtures/households/' + h.id + '.json', householdSeed(h)]));
const clock = require('../fixtures/clock.json');
for (const s of Object.values(seeds)) model.validateSeed({ app_id: APP, binding, virtual_now: clock.initial_time }, s);

const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.events.accepts = DECLARED.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: EVENT_TYPES.includes(type) ? 'implemented' : 'declared' }));
const datasetFile = path.join(root, 'contribution/dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetFile, 'utf8'));
const fixtureSeed = seeds[require('../app.json').fixtures.seed];
assert.ok(fixtureSeed, 'app.json fixtures.seed must name a generated household seed');
dataset.expected_counts = { records: model.records(fixtureSeed).length, assets: 0 };

const outputs = {
  'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'fixtures/binding.json': binding, ...seeds,
  'contribution/contribution.json': contribution, 'contribution/dataset.json': dataset
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
