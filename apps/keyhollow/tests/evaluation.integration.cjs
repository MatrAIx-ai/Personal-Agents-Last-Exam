'use strict';
// Loads each evaluation dataset into real Core with env.load_seed and reads it
// back month by month through the Agent tools. Run from a public checkout:
// node --test tests/evaluation.integration.cjs
// Set KEYHOLLOW_EVIDENCE=1 to write evidence/dataset/readback.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const time = require('../src/time.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs'));
const index = require('../data/evaluation/index.json');
const ZONE = 'America/New_York';
const month = m => time.iso(time.fromLocal(m + '-01', '00:00:00', ZONE), ZONE);
const MONTHS = Array.from({length:25}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));

test('each evaluation dataset loads through env.load_seed and reads back month by month', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-evaluation-')), clients = [], readback = [];
  const descriptor = require('../contribution/dataset.evaluation.json'), catalog = require('../contribution/assets.catalog.json');
  try {
    for (const entry of index.datasets) {
      const folder = path.join(app, 'data/evaluation', entry.name), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
      const open = async role => { const c = new Client('keyhollow', role, 'kh-eval-' + entry.name, dir, 'kh-eval', {registry:path.join(app, 'registry.local.json')});
        clients.push(c); await c.initialize(); return c; };
      const infra = await open('infra'), agent = await open('agent');
      // The bundle carries this dataset's provenance into Core instead of an unspecified import.
      const bundle = {dataset:{...descriptor, dataset_id:'keyhollow-' + entry.name, expected_counts:{records:entry.counts.items, assets:0}}, catalog, blobs:{}};
      const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'load-' + entry.name,
        data:read('seed.json'), binding:read('binding.json'), virtual_now:read('clock.json').initial_time, bundle});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      assert.equal(loaded.loaded, entry.counts.items);
      const account = await agent.call('keyhollow.account.get'), report = await agent.call('keyhollow.report.get');
      assert.equal(account.now, index.clock);
      const months = [];
      for (let i = 0; i < 24; i++) {
        const rows = (await agent.call('keyhollow.activity.list', {from:month(MONTHS[i]), to:month(MONTHS[i + 1])})).rows;
        assert.ok(rows.length > 0, entry.name + ' ' + MONTHS[i]);
        assert.ok(rows.every(r => r.at >= '2025' && time.localDate(r.at, ZONE).startsWith(MONTHS[i])));
        months.push({month:MONTHS[i], activity_rows:rows.length, distinct_dates:new Set(rows.map(r => time.localDate(r.at, ZONE))).size});
      }
      const items = (await agent.call('keyhollow.items.list', {include_trashed:true})).items;
      readback.push({dataset:entry.name, account:account.account, loaded:loaded.loaded, quality_pass:loaded.quality.automated_pass,
        visible_items:items.length, report:{weak:report.weak.length, reused:report.reused.length, exposed:report.exposed.length,
          former_members:report.former_members.length, breaches:report.breaches.length, unresolved:report.breaches.filter(b => !b.resolved).length}, months});
      assert.equal(loaded.quality.automated_pass, true);
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
  if (process.env.KEYHOLLOW_EVIDENCE) {
    const file = path.join(app, 'evidence/dataset/readback.json');
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, JSON.stringify({schema:'keyhollow.dataset-readback.v1', generator:index.generator, clock:index.clock, datasets:readback}, null, 2) + '\n');
  }
});
