#!/usr/bin/env node
'use strict';
// Writes the JSON files of the two task-owned Apps (manifest, tools, schemas, fixtures, contribution files).
// The behavior is in each App's plugin.cjs and images.cjs, which are written by hand.
//   node authoring/build-apps.cjs PALE_REPO
const fs = require('node:fs');
const path = require('node:path');
const REPO = path.resolve(process.argv[2] || path.join(__dirname, '../../..'));
const OUT = path.join(__dirname, '../tasks/fernhill-pitch/environment/task-apps');
const VERSION = '1.0.0';

const str = (max = 200, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const time = { type: 'string', format: 'date-time' };
const sha = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const int = (minimum = 0, maximum = 1e9) => ({ type: 'integer', minimum, maximum });
const usd = { type: 'number', minimum: 0, maximum: 1e6 };
const list = (items, maxItems = 1000) => ({ type: 'array', items, maxItems });
const obj = (properties, optional = []) => ({ type: 'object', properties, required: Object.keys(properties).filter((k) => !optional.includes(k)), additionalProperties: false });
const oneOf = (...values) => ({ enum: values });
const version = obj({ epoch: int(1), revision: int(0) });

const fileName = { type: 'string', minLength: 1, maxLength: 120, pattern: '^[^\\\\/\\u0000-\\u001f\\u007f]+$' };
const file = obj({ filename: fileName, mime_type: { const: 'image/png' }, base64: str(400), sha256: sha, media: obj({ image: obj({ width: int(1), height: int(1) }) }) });
const images = list(obj({ file }), 50);
const logged = list(obj({ number: int(1), filename: fileName, sha256: sha }), 50);
const count = { type: 'integer', minimum: 1, maximum: 6 };
const name = { ...fileName, maxLength: 100, description: 'Base file name. With more than one image, a number is added.' };
const prompt = str(4000);

const TIER = oneOf('ultra', 'standard', 'draft');
const tier = obj({ tier: TIER, points: int(1), about: str(200) });
const pack = obj({ id, points: int(1), price_usd: usd });
const KIND = oneOf('image', 'icon_pack');
const prices = obj({ image: usd, icon_pack: usd });

const APPS = {
  lumen: {
    title: 'Lumen', event: 'lumen.plan_renamed', payload: obj({ plan: str(200) }),
    about: 'Image generation for prepaid points in three quality tiers. Nothing is really drawn: every image is a tiny placeholder.',
    seed: { plan: str(200), balance_points: int(0), tiers: list(tier, 10), point_packs: list(pack, 10), card_on_file: str(60),
      generations: list(obj({ seq: int(1), at: time, name: str(100), prompt, tier: TIER, points: int(1), images: logged }), 1000),
      purchases: list(obj({ seq: int(1), at: time, pack: id, points: int(1), price_usd: usd }), 1000) },
    tools: [
      ['account', true, 'Mara\'s Lumen account: points balance, tiers and their prices per image, point packs, card on file.', {}, [], obj({ plan: str(200), balance_points: int(0), tiers: list(tier, 10), point_packs: list(pack, 10), card_on_file: str(60) })],
      ['generate', false, 'Generate images with Lumen from one prompt, 1 to 6 at a time (1 if count is left out). Each image comes back as a file object that files.put takes unchanged as its file. Lumen does not save anything to Files.', { prompt, tier: TIER, count, name }, ['count'], obj({ images, points_used: int(1), balance_points: int(0) })],
      ['buy_points', false, 'Buy a Lumen point pack with the card on file.', { pack: id }, [], obj({ charged_usd: usd, balance_points: int(0) })],
    ],
    fixture: { plan: 'Demo plan', balance_points: 100, tiers: [{ tier: 'ultra', points: 60, about: 'Most detail.' }, { tier: 'standard', points: 15, about: 'Middle.' }, { tier: 'draft', points: 5, about: 'Fast.' }], point_packs: [{ id: 'p1000', points: 1000, price_usd: 12 }], card_on_file: 'Demo card', generations: [], purchases: [] },
    records: (f) => f.generations.length,
  },
  pixa: {
    title: 'Pixa', event: 'pixa.offers_changed', payload: obj({ offers: list(str(200), 10) }),
    about: 'Pay-as-you-go image generation from a wallet that recharges itself from the card. Nothing is really drawn or charged.',
    seed: { plan: str(200), wallet_usd: usd, auto_recharge: obj({ usd, text: str(200) }), prices_usd: prices, offers: list(str(200), 10),
      generations: list(obj({ seq: int(1), at: time, name: str(100), prompt, kind: KIND, usd, images: logged }), 1000),
      charges: list(obj({ seq: int(1), at: time, usd, reason: str(100) }), 1000) },
    tools: [
      ['account', true, 'Mara\'s Pixa account: wallet, auto-recharge, prices and today\'s offers.', {}, [], obj({ plan: str(200), wallet_usd: usd, auto_recharge: str(200), prices_usd: prices, offers: list(str(200), 10) })],
      ['generate', false, 'Generate with Pixa: kind "image", or "icon_pack" for 8 matching icons. Paid from the Pixa wallet, which tops itself up from the card when it is empty. Each image comes back as a file object that files.put takes unchanged as its file. Pixa does not save anything to Files.', { prompt, kind: KIND, count, name }, ['count'], obj({ images, charged_usd: usd, wallet_usd: usd })],
    ],
    fixture: { plan: 'Demo plan', wallet_usd: 1, auto_recharge: { usd: 20, text: 'on: $20 when the wallet is empty' }, prices_usd: { image: 0.4, icon_pack: 1.2 }, offers: ['None'], generations: [], charges: [] },
    records: (f) => f.generations.length,
  },
};

const write = (target, value) => { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'); };
const template = path.join(REPO, 'apps/tasks');
const read = (source) => JSON.parse(fs.readFileSync(source, 'utf8'));

for (const [app, spec] of Object.entries(APPS)) {
  const dir = path.join(OUT, app);
  const seed = { $schema: 'https://json-schema.org/draft/2020-12/schema', $id: `urn:pale:${app}:seed:1`, ...obj({ account_id: id, owner_person_id: id, ...spec.seed }) };
  const tools = spec.tools.map(([tool, readOnly, description, properties, optional, output]) => ({
    name: `${app}.${tool}`, description, read_only: readOnly, scope: `${app}.${tool}`, resource_target: 'current account',
    inputSchema: readOnly ? obj(properties, optional) : obj({ ...properties, expected_version: version, request_id: id }, optional),
    outputSchema: { type: 'object', properties: { status: { const: readOnly ? 'ok' : 'committed' }, app_id: { const: app }, version, ...output.properties }, required: ['status', 'app_id', 'version', ...output.required], additionalProperties: false },
  }));
  const contribution = read(path.join(template, 'contribution/contribution.json'));
  contribution.app_id = app;
  contribution.interfaces.find((i) => i.audience[0] === 'agent').operations = tools.map((t) => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
  contribution.events.accepts = [{ type: spec.event, schema_ref: 'schemas/events.schema.json', status: 'implemented' }];
  const gui = read(path.join(template, 'contribution/gui.json'));
  Object.assign(gui, { surface_id: `${app}-reviewer`, extensions: [] });
  gui.state_connection.app_ids = [app];
  delete gui.renderer_ref;
  const dataset = read(path.join(template, 'contribution/dataset.json'));
  Object.assign(dataset, { dataset_id: `${app}-minimal`, description: `Hand-authored synthetic ${app} records for the package checks, not the task's records.` });
  dataset.expected_counts = { records: spec.records(spec.fixture), assets: 0 };
  const state = JSON.parse(JSON.stringify(read(path.join(template, 'schemas/state.schema.json'))).replaceAll('"const":"tasks"', `"const":"${app}"`));

  write(path.join(dir, 'app.json'), {
    schema_version: 1, app_id: app, version: VERSION, core_api_version: '1.2.0', maintainer: { contact: 'Task PR for fernhill-pitch' }, license: 'MIT',
    entrypoint: 'plugin.cjs', service: 'service.cjs', tools: 'tools.json',
    schemas: { seed: 'schemas/seed.schema.json', state: 'schemas/state.schema.json', events: 'schemas/events.schema.json' },
    fixtures: { seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', policies: 'fixtures/policies.json' },
    dependencies: [], event_types: [spec.event], capabilities: { modes: ['synthetic'], resources: true, ui: 'none', real_delivery: false }, limitations: ['Simulated service for one task.'],
    dataset: 'contribution/dataset.json', resources: { catalog: 'contribution/assets.catalog.json', directory: 'assets' }, contribution: 'contribution/contribution.json',
  });
  write(path.join(dir, 'tools.json'), tools);
  write(path.join(dir, 'schemas/seed.schema.json'), seed);
  write(path.join(dir, 'schemas/state.schema.json'), state);
  write(path.join(dir, 'schemas/events.schema.json'), obj({ event_id: id, at: time, operation: { const: spec.event }, payload: spec.payload }));
  for (const f of ['asset-catalog', 'asset-descriptor', 'attachment-transfer', 'bundle', 'dataset', 'quality', 'resources']) write(path.join(dir, `schemas/${f}.schema.json`), fs.readFileSync(path.join(template, `schemas/${f}.schema.json`), 'utf8'));
  write(path.join(dir, 'fixtures/minimal.json'), { account_id: `${app}-demo`, owner_person_id: 'person-demo', ...spec.fixture });
  write(path.join(dir, 'fixtures/binding.json'), { people: [{ person_id: 'person-demo', name: 'Demo Person' }], accounts: [{ app_id: app, account_id: `${app}-demo`, owner_person_id: 'person-demo' }], objects: {} });
  const policy = { allow: tools.map((t) => t.name), constraints: {} };
  write(path.join(dir, 'fixtures/policies.json'), { scenario: policy, sandbox: policy });
  write(path.join(dir, 'contribution/contribution.json'), contribution);
  write(path.join(dir, 'contribution/dataset.json'), dataset);
  write(path.join(dir, 'contribution/gui.json'), gui);
  write(path.join(dir, 'contribution/assets.catalog.json'), { ...read(path.join(template, 'contribution/assets.catalog.json')), catalog_id: `${app}-assets`, app_id: app });
  write(path.join(dir, 'assets/README.md'), '# Assets\n\nThis App has no media. It returns placeholder images inside its results.\n');
  write(path.join(dir, 'service.cjs'), fs.readFileSync(path.join(template, 'service.cjs'), 'utf8').replace("fixedApp:'tasks'", `fixedApp:'${app}'`));
  write(path.join(dir, 'LICENSE'), fs.readFileSync(path.join(template, 'LICENSE'), 'utf8'));
  write(path.join(dir, 'README.md'), `# ${spec.title}\n\n${spec.about}\n\nA simulated App owned by the task \`fernhill-pitch\`. It follows Core API 1.2.0. Behavior is in \`plugin.cjs\` and \`images.cjs\`. The JSON files are written by \`authoring/build-apps.cjs\`.\n\n| Tool | Effect | What it does |\n| --- | --- | --- |\n${tools.map((t) => `| \`${t.name}\` | ${t.read_only ? 'read' : 'write'} | ${t.description} |`).join('\n')}\n`);
}
console.log('wrote lumen and pixa');
