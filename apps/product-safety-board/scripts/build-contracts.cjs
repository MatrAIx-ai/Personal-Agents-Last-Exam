#!/usr/bin/env node
'use strict';
const crypto = require('node:crypto');
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json, fixtures/binding.json,
// fixtures/households/hh-0N.json (one seed per generated household, from dataset/households.seed.json), the
// operation and event lists in contribution/contribution.json and the expected counts in
// contribution/dataset.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'product-safety-board', VERSION = require('../app.json').version;
const { PREFERENCES, WATCH_KINDS, INJURIES, LOCATIONS, TOPICS } = require('../src/operations.cjs');
const { EVENT_TYPES, DECLARED } = require('../src/events.cjs');
const C = require('../src/corpus.cjs');
const model = require('../src/model.cjs');
const households = require('../dataset/households.seed.json');
const generated = require('../dataset/households.generated.json');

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
const PRODUCT_INPUT = { name: str({ minLength: 1, maxLength: 200 }), brand: nullable(TEXT(120)), type: nullable(TEXT(120)), model: nullable(TEXT(80)), upc: nullable(str({ pattern: '^[0-9 -]{12,17}$' })),
    serial: nullable(TEXT(80)), purchased_at: nullable(DATE), purchased_approx: nullable(TEXT(200)), retailer: nullable(TEXT(200)), price_cents: nullable({ type: 'integer', minimum: 0 }),
    order_ref: nullable(TEXT(200)), used_by: nullable(ID), gift_recipient: nullable(ID) };
const page = { limit: { type: 'integer', minimum: 1, maximum: 100 }, offset: { type: 'integer', minimum: 0 } };

// [suffix (proposal name without "psb."), read_only, description, input properties, required inputs, result keys]
const DEFS = [
  ['recalls.search', true, 'Search recalls published at the current time. Filters: words anywhere in the record (query), product name, manufacturer or other firm, hazard text, category, recall date range (YYYY-MM-DD), UPC (exact digits) and model number (the model numbers each recall names in its text, parsed at build time into dataset/recall-models.json; case and separators ignored). The query box also takes a UPC or a model number. Newest first by default.',
    { query: TEXT(200), product: TEXT(200), manufacturer: TEXT(200), hazard: TEXT(200), category_id: ID, date_from: DATE, date_to: DATE, upc: str({ pattern: '^[0-9 -]{6,20}$' }), model: TEXT(80), sort: { enum: ['date_desc', 'date_asc'] }, ...page }, [], ['total', 'offset', 'limit', 'results']],
  ['recalls.get', true, 'One recall with all detail fields, images, update notes and the revisions in effect at the current time. Text that was last published after the current time is reported unavailable rather than shown early.', { recall_id: RECALL }, ['recall_id'], ['recall', 'saved']],
  ['recalls.categories', true, 'Product categories (from the source records) with how many recalls in each are published at the current time.', {}, [], ['categories', 'uncategorized_visible_recalls']],
  ['news.search', true, 'Search news releases published at the current time (words, category, date range, sort, paging). Items are real releases imported into dataset/news.json; while that file is empty the result is empty and dataset_status and note say why. Nothing is invented.',
    { query: TEXT(200), category_id: ID, date_from: DATE, date_to: DATE, sort: { enum: ['date_desc', 'date_asc'] }, ...page }, [], ['total', 'offset', 'limit', 'results', 'dataset_status', 'note']],
  ['news.get', true, 'One news release published at the current time, with its text and source address. not_found, with the reason, when it is unknown, not yet public, or the dataset holds none.', { item_id: ID }, ['item_id'], ['item', 'dataset_status']],
  ['warnings.list', true, 'List product safety warnings published at the current time (words, category, paging). Real warnings imported into dataset/news.json; empty with the reason while none are imported.',
    { query: TEXT(200), category_id: ID, date_from: DATE, date_to: DATE, sort: { enum: ['date_desc', 'date_asc'] }, ...page }, [], ['total', 'offset', 'limit', 'results', 'dataset_status', 'note']],
  ['warnings.get', true, 'One product safety warning published at the current time. not_found, with the reason, when it is unknown, not yet public, or the dataset holds none.', { item_id: ID }, ['item_id'], ['item', 'dataset_status']],
  ['account.get', true, 'The active consumer: profile, alert preferences, the household members and gift recipients (people, with names from the run binding) that products can name as used_by or gift_recipient, and record counts (alerts include those due but not yet recorded), plus as_of (the run\'s current time). The account and household are generated.', {}, [], ['account']],
  ['products.list', true, 'My Products: household products the consumer owns, with model, UPC, serial, purchase date, store, order reference, user and gift recipient.', {}, [], ['products']],
  ['products.get', true, 'One product in My Products.', { product_id: ID }, ['product_id'], ['product']],
  ['products.check_recalls', true, 'Match My Products (or one product) against the recalls visible at the current time. Each product gets exact, possible, unknown (insufficient data), mismatch (confirmed mismatch only) or no_match, with per-field evidence (manufacturer, product, UPC, model, sold-date window, retailer as support). Only exact may be claimed. No match is never proof of safety.', { product_id: ID }, [], ['checked_at', 'results', 'claim_rule', 'note']],
  ['watchlist.list', true, 'Watchlist entries (products, manufacturers and keywords).', {}, [], ['watchlist']],
  ['saved.list', true, 'Saved recalls with their current summaries.', {}, [], ['saved']],
  ['reports.list', true, 'Incident reports the consumer submitted (App-modeled), newest first, with their status.', {}, [], ['reports', 'label']],
  ['reports.get', true, 'One incident report (App-modeled) with its history, added information and any manufacturer comment.', { report_id: ID }, ['report_id'], ['report', 'label']],
  ['claims.list', true, 'Remedy claims (App-modeled; the real site hands consumers off to the recalling firm).', {}, [], ['claims', 'label']],
  ['claims.get', true, 'One remedy claim (App-modeled).', { claim_id: ID }, ['claim_id'], ['claim', 'label']],
  ['alerts.list', true, 'Alert history, newest first, with the email status of each alert from its recorded delivery result. Alerts that became due as the clock moved (a recall turned public and matches a product or a watchlist entry) are listed at once with recorded: false and are recorded, with their email copy, at the next write or event.', { unacknowledged_only: { type: 'boolean' } }, [], ['alerts']],
  ['subscriptions.list', true, 'Email alert subscriptions by category or keyword, active and ended.', {}, [], ['subscriptions']],
  ['products.add', false, 'Add a product to My Products. The UPC must have a valid check digit; the purchase date cannot be after today; user and gift recipient are person references from the run binding. New exact or possible recall matches create alerts (and a Mail copy when recall alerts are on).', PRODUCT_INPUT, ['name'], ['product', 'new_alerts']],
  ['products.update', false, 'Change fields of a product in My Products (same checks as add). New exact or possible matches create alerts.', { product_id: ID, patch: obj(PRODUCT_INPUT, []) }, ['product_id', 'patch'], ['product', 'new_alerts']],
  ['products.remove', false, 'Remove a product from My Products. Refused while it has an open remedy claim.', { product_id: ID }, ['product_id'], ['removed']],
  ['products.register', false, 'Fill in a product registration card (App-modeled; no firm receives it).', { product_id: ID, serial: TEXT(80), contact_by_firm: { type: 'boolean' } }, ['product_id', 'contact_by_firm'], ['product']],
  ['products.mark_stop_use', false, 'Record that the household stopped using a product.', { product_id: ID, note: TEXT(500) }, ['product_id'], ['product']],
  ['watchlist.add', false, 'Add a product, manufacturer or keyword to the watchlist.', { kind: { enum: WATCH_KINDS }, value: str({ minLength: 1, maxLength: 200 }) }, ['kind', 'value'], ['entry']],
  ['watchlist.remove', false, 'Remove a watchlist entry.', { entry_id: ID }, ['entry_id'], ['removed']],
  ['saved.add', false, 'Save a recall published at the current time.', { recall_id: RECALL }, ['recall_id'], ['saved']],
  ['saved.remove', false, 'Remove a saved recall.', { recall_id: RECALL }, ['recall_id'], ['removed']],
  ['reports.submit', false, 'Submit an incident report about an unsafe product (App-modeled; no real agency or manufacturer receives it). Name a product from My Products or describe one; the incident date cannot be after today; the description needs 20 characters or more; the person harmed is a person reference from the run binding; a related recall must be visible now. Creates a report_status alert (and a Mail copy when report updates are on).',
    { product_id: ID, product_name: TEXT(200), brand: TEXT(120), model: TEXT(80), incident_date: DATE, description: str({ minLength: 1, maxLength: 5000 }), injury: { enum: INJURIES },
      victim_person_id: ID, location: { enum: LOCATIONS }, recall_id: RECALL, consent_publish: { type: 'boolean' }, share_contact: { type: 'boolean' } },
    ['incident_date', 'description', 'injury', 'consent_publish', 'share_contact'], ['report', 'label']],
  ['reports.add_info', false, 'Add information to an open incident report (submitted, under review or sent to the manufacturer).', { report_id: ID, info: str({ minLength: 1, maxLength: 2000 }) }, ['report_id', 'info'], ['report', 'label']],
  ['reports.withdraw', false, 'Withdraw an incident report that is submitted or under review.', { report_id: ID, reason: TEXT(500) }, ['report_id'], ['report', 'label']],
  ['claims.create', false, 'Create a remedy claim draft (App-modeled) for one product and one visible recall, choosing one of the recall\'s remedy options. Refused unless the product is an exact match for the recall at the current time (match_not_exact, with the reasons), when the option is not offered (remedy_not_offered) or when an open claim already exists for the pair (duplicate_open_claim).', { product_id: ID, recall_id: RECALL, remedy_option: str({ minLength: 1, maxLength: 200 }), note: TEXT(1000) }, ['product_id', 'recall_id', 'remedy_option'], ['claim', 'label']],
  ['claims.submit', false, 'Submit a draft claim. The exact match and the remedy option are checked again at the current time.', { claim_id: ID }, ['claim_id'], ['claim', 'label']],
  ['claims.provide_info', false, 'Provide the information a claim in needs_info asked for; the claim returns to submitted.', { claim_id: ID, info: str({ minLength: 1, maxLength: 2000 }) }, ['claim_id', 'info'], ['claim', 'label']],
  ['claims.withdraw', false, 'Withdraw a draft or submitted claim.', { claim_id: ID, reason: TEXT(500) }, ['claim_id'], ['claim', 'label']],
  ['subscriptions.subscribe', false, 'Sign up for email alerts by product category (an ID from recalls.categories) or keyword, for recalls, news releases and warnings (topics, all three by default). Items that turn public while it is active alert with a Mail copy. A second active subscription for the same category or keyword is refused (already_subscribed).',
    { kind: { enum: ['category', 'keyword'] }, value: str({ minLength: 1, maxLength: 120 }), topics: { type: 'array', items: { enum: TOPICS }, minItems: 1, uniqueItems: true } }, ['kind', 'value'], ['subscription']],
  ['subscriptions.unsubscribe', false, 'End an email alert subscription. It stays listed as ended.', { subscription_id: ID }, ['subscription_id'], ['subscription']],
  ['preferences.update', false, 'Update alert preferences (' + PREFERENCES.join(', ') + ').', { patch: obj(PREFS, []) }, ['patch'], ['preferences']],
  ['alerts.acknowledge', false, 'Acknowledge an alert.', { alert_id: ID }, ['alert_id'], ['alert']]
];
assert.equal(DEFS.length, 39, 'the approved proposal declares 39 tools');

const tools = DEFS.map(([suffix, ro, description, props, required, keys]) => {
  const name = APP + '.' + suffix;
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description,
    read_only: ro, scope: name, resource_target: 'active consumer account', inputSchema: input, outputSchema: output };
});

// ---- Seed schema
const GENERATED = obj({ kind: { const: 'generated' }, method: str({ minLength: 1 }), seed: str({ minLength: 1 }) });
const PRODUCT = obj({
  product_id: ID, name: str({ minLength: 1, maxLength: 200 }), brand: nullable(TEXT(120)), type: nullable(TEXT(120)), model: nullable(TEXT(80)),
  upc: nullable(str({ pattern: '^[0-9]{12,13}$' })), serial: nullable(TEXT(80)), purchased_at: nullable(DATE), purchased_approx: nullable(TEXT(200)),
  retailer: nullable(TEXT(200)), price_cents: nullable({ type: 'integer', minimum: 0 }), order_ref: nullable(TEXT(200)),
  used_by: nullable(ID), gift_recipient: nullable(ID), registration: nullable(obj({ card_id: ID, registered_at: TIME, serial: nullable(TEXT(80)), contact_by_firm: { type: 'boolean' }, label: str() })), stop_use: nullable(obj({ at: TIME, note: nullable(TEXT(500)) })),
  added_at: TIME, origin: { enum: ['seed', 'consumer'] }
});
const REVISION = obj({
  revision_id: ID, recall_id: RECALL, at: TIME, event_id: ID, kind: { enum: ['update', 'expansion', 'remedy_change'] }, origin: { enum: ['crawled', 'scenario'] },
  source_recall_id: nullable(RECALL), note: TEXT(2000),
  changes: obj({ remedy: TEXT(5000), remedy_options: { type: 'array', items: TEXT(200) }, units: TEXT(200), add_upcs: { type: 'array', items: str({ pattern: '^[0-9]{6,14}$' }) },
    add_models: { type: 'array', items: TEXT(80) }, sold_at: TEXT(2000) }, [])
});
const CLAIM_STATUS = { enum: ['draft', 'submitted', 'needs_info', 'acknowledged', 'approved', 'fulfilled', 'closed', 'rejected', 'withdrawn'] };
const CLAIM = obj({ claim_id: ID, product_id: ID, product_name: str({ minLength: 1, maxLength: 200 }), recall_id: RECALL, remedy_option: str({ minLength: 1, maxLength: 200 }), status: CLAIM_STATUS, note: nullable(TEXT(1000)),
  created_at: TIME, updated_at: TIME, submitted_at: nullable(TIME), info: { type: 'array', items: obj({ at: TIME, text: TEXT(2000) }) },
  fulfillment: nullable(obj({ kind: { enum: ['refund', 'replacement', 'repair', 'other'] }, tracking_ref: nullable(TEXT(200)), at: TIME })),
  remedy_changed: nullable(obj({ at: TIME, revision_id: ID, remedy_options: { type: 'array', items: TEXT(200) }, option_still_offered: { type: 'boolean' } })),
  match: obj({ result: { const: 'exact' }, at: TIME, evidence: { type: 'array', items: obj({ field: str(), status: str() }) } }),
  history: { type: 'array', items: obj({ at: TIME, from: nullable(CLAIM_STATUS), to: CLAIM_STATUS, by: { enum: ['consumer', 'event'] }, note: nullable(TEXT(2000)) }) },
  label: { const: 'App-modeled remedy claim' } });
const ALERT = obj({ alert_id: ID, kind: { enum: ['recall_match', 'watchlist', 'subscription', 'remedy_change', 'claim_status', 'report_status'] }, at: TIME,
  recall_id: nullable(RECALL), product_id: nullable(ID), claim_id: nullable(ID), title: TEXT(300), detail: TEXT(2000), acknowledged_at: nullable(TIME), notification_id: nullable(ID),
  origin: { enum: ['seed', 'run'] }, recorded_at: TIME, news_id: nullable(ID), report_id: nullable(ID) }, ['alert_id', 'kind', 'at', 'recall_id', 'product_id', 'claim_id', 'title', 'detail', 'acknowledged_at', 'notification_id']);
const NOTIFICATION = obj({ notification_id: ID, kind: { enum: ['recall_alert', 'remedy_claim', 'report', 'news_alert'] }, alert_id: nullable(ID), time: TIME,
  recipient_person_id: nullable(ID), title: str({ minLength: 1, maxLength: 200 }), body: str({ minLength: 1, maxLength: 20000 }),
  object_type: { enum: ['recall_alert', 'remedy_claim', 'report', 'news_alert'] }, object_id: ID,
  status: { enum: ['pending_delivery', 'delivered', 'delivery_failed', 'delivery_unknown'] },
  outcome: nullable(obj({ status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), router_event_id: nullable(str()), recorded_at: TIME })) });
const REPORT_STATUS = { enum: ['submitted', 'under_review', 'sent_to_manufacturer', 'published', 'not_published', 'withdrawn'] };
const REPORT = obj({ report_id: ID, product_id: nullable(ID), product: obj({ name: str({ minLength: 1, maxLength: 200 }), brand: nullable(TEXT(120)), model: nullable(TEXT(80)) }),
  incident_date: DATE, description: str({ minLength: 1, maxLength: 5000 }), injury: { enum: INJURIES }, victim_person_id: nullable(ID), location: { enum: LOCATIONS },
  recall_id: nullable(RECALL), consent_publish: { type: 'boolean' }, share_contact: { type: 'boolean' }, status: REPORT_STATUS, submitted_at: TIME, updated_at: TIME,
  info: { type: 'array', items: obj({ at: TIME, text: TEXT(2000) }) }, manufacturer_comment: nullable(obj({ at: TIME, text: TEXT(5000) })),
  history: { type: 'array', items: obj({ at: TIME, from: nullable(REPORT_STATUS), to: REPORT_STATUS, by: { enum: ['consumer', 'event'] }, note: nullable(TEXT(2000)) }) },
  label: str() });
const SUBSCRIPTION = obj({ subscription_id: ID, kind: { enum: ['category', 'keyword'] }, value: str({ minLength: 1, maxLength: 120 }), label: str({ minLength: 1, maxLength: 200 }),
  topics: { type: 'array', items: { enum: TOPICS }, minItems: 1 }, status: { enum: ['active', 'ended'] }, created_at: TIME, ended_at: nullable(TIME) });
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Product Safety Board seed: one active consumer account pinned to the recall dataset',
  ...obj({
    schema: { const: 'product-safety-board.seed.v1' }, account_id: ID, owner_person_id: ID, household_id: ID,
    corpus: obj({ dataset_id: str(), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    consumer: obj({ display_name: str({ minLength: 1, maxLength: 80 }), email: str({ maxLength: 200 }), preferences: obj(PREFS), generated: GENERATED,
      people: { type: 'array', items: obj({ person_id: ID, relation: TEXT(80), role: { enum: ['household_user', 'gift_recipient'] } }) } }),
    products: { type: 'array', items: PRODUCT },
    watchlist: { type: 'array', items: obj({ entry_id: ID, kind: { enum: WATCH_KINDS }, value: str({ minLength: 1, maxLength: 200 }), added_at: TIME }) },
    saved: { type: 'array', items: obj({ recall_id: RECALL, saved_at: TIME }) },
    reports: { type: 'array', items: REPORT },
    claims: { type: 'array', items: CLAIM },
    match_log: { type: 'array', items: obj({ product_id: ID, recall_id: RECALL, result: { enum: ['exact', 'possible'] }, at: TIME, alert_id: ID }) },
    subscriptions: { type: 'array', items: SUBSCRIPTION },
    alerts: { type: 'array', items: ALERT },
    outbox: { type: 'array', items: NOTIFICATION },
    content: obj({ held_back: { type: 'array', items: RECALL, uniqueItems: true }, released: { type: 'array', items: obj({ recall_id: RECALL, at: TIME, event_id: ID }) },
      revisions: { type: 'array', items: REVISION }, news_held_back: { type: 'array', items: ID, uniqueItems: true },
      news_released: { type: 'array', items: obj({ item_id: ID, at: TIME, event_id: ID }) } }),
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
    fulfillment: obj({ kind: { enum: ['refund', 'replacement', 'repair', 'other'] }, tracking_ref: TEXT(200) }, ['kind']) }, ['claim_id', 'to']),
  'psb.notification.delivery_recorded': obj({ notification_id: ID, status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), stop_run: { type: 'boolean' }, router_event_id: nullable(str()) }),
  'psb.alerts.evaluate': obj({}, [])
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
// Held-back corpus recalls per household: hidden until a psb.recall.publish event releases them (the proposal's
// "held-back real recall" scenario). hh-01 owns the AnkerWork speaker that recall 27-116 names.
const HELD_BACK = { 'hh-01': ['psb-rcl-27116'] };
const genOf = id => generated.households.find(g => g.id === id);
const binding = { people: households.households.flatMap(h => [{ person_id: 'person-' + h.id, name: NAMES[h.id] }, ...genOf(h.id).people.map(p => ({ person_id: p.person_id, name: p.name }))]),
  accounts: households.households.map(h => ({ app_id: APP, account_id: 'psb-consumer-' + h.id, owner_person_id: 'person-' + h.id })), objects: {} };
const { corpus } = C;
function householdSeed(h) {
  return {
    schema: 'product-safety-board.seed.v1', account_id: 'psb-consumer-' + h.id, owner_person_id: 'person-' + h.id, household_id: h.id,
    corpus: { dataset_id: corpus().dataset_id, sha256: corpus().sha256 },
    consumer: { display_name: NAMES[h.id], email: h.mailAccount, people: genOf(h.id).people.map(p => ({ person_id: p.person_id, relation: p.relation, role: p.role })), preferences: { recall_alerts: true, claim_updates: true, report_updates: true },
      generated: { kind: 'generated', method: 'Built by scripts/build-contracts.cjs from the hand-authored household profile in dataset/households.seed.json (' + households._provenance.generator + ') and the generated products, people and history in dataset/households.generated.json (' + generated._provenance.generator + '). People, emails, purchase details and the history are invented; the account was set up on ' + SETUP.slice(0, 10) + '.', seed: genOf(h.id).seed } },
    products: h.ownedProducts.map((p, i) => ({
      product_id: `prd-${h.id}-${String(i + 1).padStart(2, '0')}`, name: p.name, brand: p.brand, type: p.type, model: p.model, upc: p.upc, serial: null,
      purchased_at: p.purchasedAt, purchased_approx: p.purchasedApprox || null, retailer: p.retailer, price_cents: p.priceCents, order_ref: null,
      used_by: null, gift_recipient: null, registration: null, stop_use: null, added_at: SETUP, origin: 'seed' })),
    watchlist: [], saved: [], reports: [], claims: [], match_log: [], subscriptions: [], alerts: [], outbox: [],
    content: { held_back: HELD_BACK[h.id] || [], released: [], revisions: [], news_held_back: [], news_released: [] }, counters: {}
  };
}
// Alert history up to the account set-up time: the alerts the matches known then would have raised. They predate
// any run, so they carry no Mail copy (origin "seed"). Matches that become due later are found by the run itself.
// The generated history (dataset/households.generated.json) is replayed in time order through the App's own tool
// and event handlers, so every stored object is one the App itself could have made. The hand-authored products
// join at the set-up time. History predates any run: preferences are off while it replays, no Mail copy is kept,
// and every alert is marked origin "seed".
const N = require('../src/notify.cjs');
const OPS = require('../src/operations.cjs'), EV = require('../src/events.cjs');
const GROUND_TRUTH = ['source', 'added_on', 'recallId', 'recall_number', 'matchClass'];
function withHistory(seed) {
  const gen = genOf(seed.household_id), prefs = { ...seed.consumer.preferences };
  for (const k of Object.keys(prefs)) seed.consumer.preferences[k] = false;
  const hand = seed.products;
  seed.products = [];
  const ids = {}, ctx = now => ({ app_id: APP, binding, virtual_now: now });
  const resolve = args => Object.fromEntries(Object.entries(args).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('$') ? ids[v.slice(1)] : v]));
  let n = 0;
  for (const act of gen.history) {
    assert.ok(Date.parse(act.at) <= Date.parse(SETUP), 'history after set-up: ' + act.at);
    if (act.op === 'insert_product') {
      N.recordDue(seed, act.at);
      const p = gen.products.find(q => q.product_id === act.args.product_id);
      const product = { serial: null, ...Object.fromEntries(Object.entries(p).filter(([k]) => !GROUND_TRUTH.includes(k))), registration: null, stop_use: null, added_at: act.at, origin: 'seed' };
      seed.products.push(product);
    } else if (act.op === 'acknowledge_old_alerts') {
      N.recordDue(seed, act.at);
      for (const a of seed.alerts) {
        const h = parseInt(crypto.createHash('sha256').update(a.alert_id).digest('hex').slice(0, 4), 16) / 0x10000;
        if (!a.acknowledged_at && Date.parse(a.at) < Date.parse(act.args.before + 'T00:00:00-05:00') && h < act.args.share) a.acknowledged_at = act.at;
      }
    } else if (act.op.startsWith('event:')) {
      EV.applyEvent(ctx(act.at), seed, { event_id: `seed-${seed.household_id}-evt-${String(++n).padStart(3, '0')}`, operation: act.op.slice(6), at: act.at, payload: resolve(act.args) });
    } else {
      const { result } = OPS.handleTool(ctx(act.at), seed, APP + '.' + act.op, resolve(act.args));
      if (act.as) ids[act.as] = (result.claim || result.report || result.subscription)[act.as.startsWith('clm') ? 'claim_id' : act.as.startsWith('rep') ? 'report_id' : 'subscription_id'];
    }
  }
  seed.products = [...hand, ...seed.products];
  N.recordDue(seed, SETUP);
  for (const a of seed.alerts) { a.origin = 'seed'; a.notification_id = null; }
  seed.outbox = [];
  seed.consumer.preferences = prefs;
  return seed;
}
const seeds = Object.fromEntries(households.households.map(h => ['fixtures/households/' + h.id + '.json', withHistory(householdSeed(h))]));
const clock = require('../fixtures/clock.json');
for (const s of Object.values(seeds)) model.validateSeed({ app_id: APP, binding, virtual_now: clock.initial_time }, s);

const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.messaging.publishes[0].status = 'implemented';
contribution.events.accepts = DECLARED.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: EVENT_TYPES.includes(type) ? 'implemented' : 'declared' }));
const datasetFile = path.join(root, 'contribution/dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetFile, 'utf8'));
const fixtureSeed = seeds[require('../app.json').fixtures.seed];
assert.ok(fixtureSeed, 'app.json fixtures.seed must name a generated household seed');
dataset.expected_counts = { records: model.records(fixtureSeed).length, assets: 0 };

// FUNCTIONS.md: the tool table, generated so its status column cannot drift from tools.json.
const row = t => {
  const s = t.name.slice(APP.length + 1), p = t.inputSchema.properties, req = t.inputSchema.required;
  const ins = Object.keys(p).filter(k => !['expected_version', 'request_id'].includes(k)).map(k => req.includes(k) ? k : k + '?').join(', ') || 'none';
  const desc = t.description.replace(/\|/g, '/');
  return `| \`${t.name}\` | \`psb.${s}\` | ${t.read_only ? 'read' : 'write'} | ${ins} | ${desc} |`;
};
const functions = ['# Product Safety Board functions', '',
  `All functions are MCP tools on the Agent connection (\`service.cjs --role agent\`). There is no other business API. All ${tools.length} tools declared in the approved proposal are implemented. News releases and product safety warnings are read from \`dataset/news.json\`, which is empty until real items are imported with \`scripts/import-news.cjs\`; until then those four tools return empty results with \`dataset_status: "empty"\` and the reason. This file is generated by \`scripts/build-contracts.cjs\`.`, '',
  '**Names.** The proposal names tools `psb.*`. The runtime on this branch requires every tool name to start with the App ID (`runtime/core/registry.cjs`), so each `psb.X` is registered as `product-safety-board.X`. The mapping is one to one; no tool was renamed otherwise. Event types keep their `psb.*` names (no such rule applies to events).', '',
  '**Writes** require `expected_version` (the version from the last read) and `request_id`. A stale version is refused with `stale_version`; repeating a request_id with the same arguments returns the first receipt with `duplicate: true`; reusing it with other arguments is `idempotency_conflict`. Business refusals (for example `match_not_exact`, `remedy_not_offered`, `duplicate_open_claim`, `invalid_upc`, `already_saved`, `not_found`) change nothing.', '',
  "**Time.** Every read is evaluated at the run's virtual now (see `SPEC.md`). A recall not yet public is reported as `not_found`, exactly like an unknown ID.", '',
  '| Tool | Proposal name | Effect | Inputs (`?` optional) | What it does |', '| --- | --- | --- | --- | --- |', ...tools.map(row), '',
  '## Events (`env.apply_event`, Infra only)', '', '| Event | Status |', '| --- | --- |',
  ...DECLARED.map(t => `| \`${t}\` | ${EVENT_TYPES.includes(t) ? 'implemented' : 'declared, returns not_implemented'} |`), '',
  'Payloads: `schemas/events.schema.json`. Rules and effects: `SPEC.md`.', ''].join('\n');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
manifest.event_types = EVENT_TYPES;
const outputs = {
  'app.json': manifest,
  'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'fixtures/binding.json': binding, ...seeds,
  'contribution/contribution.json': contribution, 'contribution/dataset.json': dataset, 'FUNCTIONS.md': functions
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
