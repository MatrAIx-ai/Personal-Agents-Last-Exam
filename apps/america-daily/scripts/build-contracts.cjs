#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json and the operation and
// event lists in contribution/contribution.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'america-daily', VERSION = require('../app.json').version;
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');
const { EVENT_TYPES } = require('../src/events.cjs');
const corpus = require('../dataset/corpus.json');

const str = (extra = {}) => ({ type: 'string', ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const VER = obj({ epoch: { type: 'integer', minimum: 1 }, revision: { type: 'integer', minimum: 0 } });
const SECTIONS = corpus.sections.map(s => s.section_id);
const PLANS = corpus.plans.map(p => p.plan_id);
const PREFS = { email_reminders: { type: 'boolean' }, default_section: { enum: ['home', ...SECTIONS] }, text_size: { enum: ['standard', 'large'] } };

// [suffix, read_only, description, input properties, required inputs, result keys]
const DEFS = [
  ['sections.list', true, 'List the sections with how many records are published at virtual now and when each front was captured.', {}, [], ['sections', 'virtual_now']],
  ['front.get', true, 'Home page or a section front: the captured front placements (with capture time) and the latest records published by virtual now.', { section_id: { enum: ['home', ...SECTIONS] }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, [], ['front', 'virtual_now']],
  ['articles.search', true, 'Search published records by words in the headline, label, byline and available body text; filter by section, kind, topic and publish date (ET). Newest first.', { query: str({ maxLength: 200 }), section: { enum: SECTIONS }, kind: { enum: ['story', 'video', 'gallery'] }, topic_id: ID, from: DATE, to: DATE, limit: { type: 'integer', minimum: 1, maximum: 50 }, offset: { type: 'integer', minimum: 0 } }, [], ['total', 'offset', 'results']],
  ['articles.get', true, 'One published record. The body is returned only for a captured version in effect at virtual now; otherwise body_status is unavailable with the reason. Correction notes appear only with the version that carries them. Does not record history.', { article_id: ID }, ['article_id'], ['article', 'saved']],
  ['videos.list', true, 'Published video records (headline and URL only; no video was fetched).', { limit: { type: 'integer', minimum: 1, maximum: 50 }, offset: { type: 'integer', minimum: 0 } }, [], ['total', 'offset', 'videos', 'note']],
  ['videos.get', true, 'One published video record (headline and URL only).', { video_id: ID }, ['video_id'], ['video']],
  ['live.get', true, 'Live-update page entries.', {}, [], []],
  ['puzzles.list', true, 'Daily puzzles catalog.', {}, [], []],
  ['puzzles.get', true, 'One puzzle.', {}, [], []],
  ['account.get', true, 'The active reader: profile, preferences, counts, subscription summary and simulated payment method label.', {}, [], ['account']],
  ['history.list', true, 'Reading history, newest first.', { limit: { type: 'integer', minimum: 1, maximum: 200 } }, [], ['history']],
  ['saved.list', true, 'Saved articles.', {}, [], ['saved']],
  ['shares.list', true, 'Shared articles.', {}, [], []],
  ['topics.list', true, 'Topics (section labels shown on captured fronts) with published counts and whether the reader follows each.', { query: str({ maxLength: 100 }), followed_only: { type: 'boolean' } }, [], ['topics']],
  ['alerts.list', true, 'Account alerts (renewal reminders in this slice), newest first.', {}, [], ['alerts']],
  ['newsletters.list', true, 'Newsletter catalog and the reader subscriptions.', {}, [], []],
  ['newsletters.issues', true, 'Newsletter issues received.', {}, [], []],
  ['subscription.get', true, 'The subscription with its status at virtual now (renewal_pending and expired are derived from time, never stored).', {}, [], ['subscription']],
  ['subscription.plans', true, 'The three plans and key terms recorded on Dec 6, 2026.', {}, [], ['plans', 'terms']],
  ['subscription.cancel_preview', true, 'What cancelling now would mean: effective end date, refund under the recorded terms, retention offers (none captured).', {}, [], ['preview']],
  ['billing.list', true, 'Billing history (simulated payments), newest first.', {}, [], ['bills']],
  ['history.record', false, 'Record that the reader opened a published article at virtual now. Reading an article never records history by itself.', { article_id: ID }, ['article_id'], ['entry']],
  ['saved.add', false, 'Save a published article.', { article_id: ID }, ['article_id'], ['saved']],
  ['saved.remove', false, 'Remove a saved article.', { article_id: ID }, ['article_id'], ['removed']],
  ['shares.create', false, 'Share an article with a contact.', {}, [], []],
  ['topics.follow', false, 'Follow a topic.', { topic_id: ID }, ['topic_id'], ['topic']],
  ['topics.unfollow', false, 'Stop following a topic.', { topic_id: ID }, ['topic_id'], ['removed']],
  ['newsletters.subscribe', false, 'Subscribe to a newsletter.', {}, [], []],
  ['newsletters.unsubscribe', false, 'Unsubscribe from a newsletter.', {}, [], []],
  ['preferences.update', false, 'Update reader preferences (email_reminders, default_section, text_size).', { patch: obj(PREFS, []) }, ['patch'], ['preferences']],
  ['puzzles.record_play', false, 'Record a puzzle play.', {}, [], []],
  ['subscription.start_trial', false, 'Start the introductory offer of a plan that has one (Digital, pay monthly: $1 for 4 weeks). New customers only, once. Simulated payment.', { plan_id: { enum: PLANS } }, ['plan_id'], ['subscription', 'bill']],
  ['subscription.subscribe', false, 'Subscribe to a plan at its full price. Simulated payment.', { plan_id: { enum: PLANS } }, ['plan_id'], ['subscription', 'bill']],
  ['subscription.change_plan', false, 'Change to another plan.', {}, [], []],
  ['subscription.set_auto_renew', false, 'Turn auto-renew on or off for a trial or active subscription.', { enabled: { type: 'boolean' } }, ['enabled'], ['changed', 'subscription']],
  ['subscription.accept_offer', false, 'Accept a retention offer.', {}, [], []],
  ['subscription.cancel', false, 'Cancel at the end of the current period. Access continues until then; no refund under the recorded terms.', {}, [], ['subscription', 'refund_minor', 'access_until']],
  ['subscription.resume', false, 'Undo a pending cancellation before the period ends.', {}, [], ['subscription']]
];

const tools = DEFS.map(([suffix, ro, description, props, required, keys]) => {
  const name = APP + '.' + suffix, todo = NOT_IMPLEMENTED[suffix];
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  if (todo) input.additionalProperties = true;
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description: todo ? `NOT IMPLEMENTED in the dated-slice v1 (every call returns status not_implemented): ${description} ${todo}` : description,
    read_only: ro, scope: name, resource_target: 'active reader account', inputSchema: input, outputSchema: output };
});

const PERIOD = obj({ unit: { enum: ['week', 'year'] }, count: { type: 'integer', minimum: 1 } });
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'America Daily seed: one reader account pinned to the corpus',
  ...obj({
    schema: { const: 'america-daily.seed.v1' }, account_id: ID, owner_person_id: ID,
    corpus: obj({ dataset_id: str(), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    reader: obj({ display_name: str({ minLength: 1, maxLength: 80 }), email: str({ maxLength: 200 }), preferences: obj(PREFS),
      generated: obj({ kind: { const: 'generated' }, method: str({ minLength: 1 }), seed: str({ minLength: 1 }) }) }),
    payment_method: obj({ kind: { const: 'simulated_card' }, label: str(), behavior: { enum: ['approve', 'decline'] } }),
    intro_offer_used: { type: 'boolean' },
    history: { type: 'array', items: obj({ entry_id: ID, article_id: ID, read_at: TIME }) },
    saved: { type: 'array', items: obj({ article_id: ID, saved_at: TIME }) },
    topics: { type: 'array', items: obj({ topic_id: ID, followed_at: TIME }) },
    subscription: obj({ subscription_id: nullable(ID), plan_id: nullable({ enum: PLANS }), status: { enum: ['none', 'trial', 'active', 'cancel_pending', 'ended'] },
      auto_renew: { type: 'boolean' }, started_at: nullable(TIME), period_start: nullable(TIME), period_end: nullable(TIME), cycle: { type: 'integer', minimum: 0 },
      intro: { type: 'boolean' }, cancel_requested_at: nullable(TIME), ended_at: nullable(TIME), resume_status: nullable({ enum: ['trial', 'active'] }) }),
    billing: { type: 'array', items: obj({ bill_id: ID, subscription_id: ID, plan_id: { enum: PLANS }, cycle: { type: 'integer', minimum: 1 }, at: TIME,
      amount_minor: { type: 'integer', minimum: 0 }, currency: { const: 'USD' }, kind: { enum: ['intro', 'initial', 'renewal'] }, status: { enum: ['paid', 'declined'] }, payment: { const: 'simulated' } }) },
    alerts: { type: 'array', items: obj({ alert_id: ID, kind: { const: 'renewal_reminder' }, at: TIME, subscription_id: ID,
      next_charge: obj({ at: TIME, amount_minor: { type: 'integer', minimum: 0 }, currency: { const: 'USD' } }), notification_id: nullable(ID) }) },
    outbox: { type: 'array', items: obj({ notification_id: ID, kind: { const: 'renewal_reminder' }, alert_id: ID, time: TIME, recipient_person_id: ID,
      title: str({ minLength: 1, maxLength: 200 }), body: str({ minLength: 1, maxLength: 2000 }), status: { enum: ['pending_delivery', 'delivered', 'delivery_failed', 'delivery_unknown'] },
      outcome: nullable(obj({ status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), router_event_id: nullable(str()), recorded_at: TIME })) }) },
    counters: { type: 'object', additionalProperties: { type: 'integer', minimum: 0 } }
  })
};
void PERIOD;
const eventSchema = (operation, payload) => obj({ event_id: ID, at: TIME, operation: { const: operation }, payload });
const events = { $schema: 'https://json-schema.org/draft/2020-12/schema', anyOf: [
  eventSchema('ad.subscription.renewal_reminder', obj({ account_id: ID, subscription_id: ID })),
  eventSchema('ad.subscription.cycle_close', obj({ subscription_id: ID, cycle_id: ID })),
  eventSchema('ad.notification.delivery_recorded', obj({ notification_id: ID, status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), stop_run: { type: 'boolean' }, router_event_id: nullable(str()) }))
] };
assert.deepEqual(events.anyOf.map(e => e.properties.operation.const), EVENT_TYPES);
const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'state.template.json'), 'utf8'));
state.properties.package_version = { const: VERSION };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
const declaredOnly = ['ad.breaking.publish', 'ad.article.revise', 'ad.live.entry_post', 'ad.travel.story_publish', 'ad.subscription.price_change', 'ad.newsletter.issue_send'];
contribution.events.accepts = [...EVENT_TYPES.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: 'implemented' })),
  ...declaredOnly.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: 'declared' }))];

const outputs = {
  'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'contribution/contribution.json': contribution
};
let stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else fs.writeFileSync(full, text);
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
