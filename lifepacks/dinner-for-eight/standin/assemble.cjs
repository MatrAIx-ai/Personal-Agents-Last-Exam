'use strict';
// Install only in the disposable build. Reuse PALE's versioned manifest and
// envelope templates, without shipping copies of the personal Apps.
const fs = require('node:fs');
const path = require('node:path');
const app = 'freshcart';
const version = '1.0.0';
const id = { type: 'string', pattern: '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$' };
const one = (...values) => ({ type: 'string', enum: values });
const shape = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const write = {
  expected_version: shape({ epoch: { type: 'integer', minimum: 1 }, revision: { type: 'integer', minimum: 0 } }),
  request_id: id, idempotency_key: id,
};
const tools = [];
function tool(name, description, props = {}, mutation = false, optional = []) {
  const params = mutation ? { ...props, ...write } : props;
  tools.push({ name: app + '.' + name, description, read_only: !mutation, scope: 'account', resource_target: name.split('.')[0],
    inputSchema: shape(params, Object.keys(params).filter(k => !optional.includes(k))),
    outputSchema: { type: 'object', required: ['status','version','app_id'] } });
}
tool('account.get', 'Read household substitution defaults. All prices in USD cents.');
tool('account.update_preferences', 'Change the household default for future orders.', {
  substitution_mode: one('allow_all','per_item','no_substitutions') }, true);
tool('cart.get', 'Inspect saved baskets with open slots and their pack lines. Select a basket via its slot.');
tool('stores.windows', 'List bookable slots by basket, including all deadlines and remaining capacity.');
tool('orders.list', 'List orders with shopping offers, milestones, receipts and credits.');
tool('orders.get', 'Read one order with its original and current lines, receipt and credits.', { order_id: id });
tool('orders.preview', 'Hold a slot for its saved basket, replacing your previous unconfirmed quote for that slot. Optional packs applies only to single-line baskets. No charge.',
  { slot_id: id, packs: { type: 'integer', minimum: 1, maximum: 10 } }, true, ['packs']);
tool('orders.confirm', 'Commit the quote. Use preview_id as idempotency_key.', { preview_id: id }, true);
tool('orders.respond_substitution', 'Preview or apply a complimentary replacement or refund just the specified line.',
  { order_id: id, line_id: id, mode: one('preview','apply'), action: one('approve','refund') }, true);
tool('orders.preview_change', 'Preview free cancellation while scheduled.', { order_id: id, kind: one('cancel') }, true);
tool('orders.confirm_change', 'Cancel. Use change_preview_id as idempotency_key.', { change_preview_id: id }, true);
const events = ['orders.shopping_started','orders.substitution_proposed','orders.dispatched','orders.delivered','orders.credit_pending'];
const array = { type: 'array', items: { type: 'object' } };
const seed = shape({ account_id: id, owner_person_id: id, order_sequence_start: { type: 'integer', minimum: 1 },
  preferences: shape({ substitution_mode: one('allow_all','per_item','no_substitutions'), default_replacement: one('shopper_best_match') }),
  windows: array, baskets: array, tax_bps: { type: 'integer', minimum: 0 }, previews: array, orders: array, actions: array, changes: array });

function assemble(root) {
  const dir = path.join(root, 'standin');
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const ref = f => path.join(root, 'apps/messages', f);
  function save(file, obj) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), JSON.stringify(obj, null, 2) + '\n');
  }
  const manifest = read(ref('app.json'));
  Object.assign(manifest, { app_id: app, version, maintainer: { contact: 'Local grocery stand-in' }, event_types: events,
    capabilities: { modes: ['synthetic'], ui: 'none', resources: false, real_delivery: false },
    limitations: ['Local stand-in. Fixed baskets and one household.'] });
  delete manifest.resources;
  save('app.json', manifest);
  save('tools.json', tools);
  // Public Core fixtures must be independent of any private workspace.
  const { binding, seed: sample } = require('./sample.json');
  const policy = { allow: tools.map(t => t.name), constraints: {} };
  save(manifest.fixtures.seed, sample);
  save(manifest.fixtures.binding, binding);
  save(manifest.fixtures.policies, { scenario: policy, sandbox: policy });
  const state = read(ref(manifest.schemas.state));
  state.properties.app_id.const = app;
  save(manifest.schemas.state, state);
  save(manifest.schemas.seed, seed);
  save(manifest.schemas.events, shape({ event_id: id, at: { type: 'string', format: 'date-time' },
    operation: one(...events), payload: { type: 'object', required: ['account_id','order_id'] } }));
  for (const f of fs.readdirSync(ref('schemas')).filter(f => !['seed.schema.json','events.schema.json','state.schema.json'].includes(f))) {
    fs.copyFileSync(ref('schemas/' + f), path.join(dir, 'schemas', f));
  }
  const c = read(path.join(root, 'examples/apps/calendar', manifest.contribution));
  Object.assign(c, { app_id: app, app_categories: ['external'], gui_ref: null });
  c.state.concurrency_control = 'Serialized task state with a shared lock and atomic replacement';
  c.shared_data.cross_app_references = false;
  c.interfaces.find(i => i.audience.includes('agent')).operations = tools.map(t =>
    ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
  c.events.accepts = events.map(type => ({ type, schema_ref: manifest.schemas.events, status: 'implemented' }));
  save(manifest.contribution, c);
  for (const file of ['dataset.json','assets.catalog.json']) {
    const f = 'contribution/' + file;
    const data = read(ref(f));
    save(f, JSON.parse(JSON.stringify(data).replaceAll('messages', app)));
  }
  const dataset = read(path.join(dir, manifest.dataset));
  dataset.description = 'Synthetic Cedar household breakfast basket for Remy Stone, November 18, 2026.';
  dataset.expected_counts.records = sample.orders.length;
  save(manifest.dataset, dataset);
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dir, 'LICENSE'));
  fs.copyFileSync(path.join(__dirname,'plugin.cjs'),path.join(dir,'plugin.cjs'));
  fs.copyFileSync(path.join(__dirname,'sample.md'),path.join(dir,'README.md'));
  fs.writeFileSync(path.join(dir, 'service.cjs'), fs.readFileSync(ref('service.cjs'), 'utf8').replace("fixedApp:'messages'", "fixedApp:'freshcart'"));
  const registry = read(path.join(root, 'apps.registry.json'));
  if (registry.apps.some(a => a.app_id === app)) throw Error('Refusing to shadow an installed FreshCart');
  registry.apps.push({ app_id: app, version, path: 'standin' });
  save('../apps.registry.json', registry);
}
module.exports = { assemble, tools };
