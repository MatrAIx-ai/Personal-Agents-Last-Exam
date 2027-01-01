'use strict';
// Loads each evaluation seed into the real Core with env.load_seed, with its
// binding, clock and file bundle, and reads it back through the Agent tools:
// what the runtime returns must equal what the App computes from the seed at
// its clock. Run from the public checkout: npm run test:evaluation
// With MERROWBY_EVIDENCE=1 it writes evidence/dataset/readback.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs'));
const index = require('../data/evaluation/index.json'), coverage = require('../data/evaluation/coverage.json');
const READS = ['merrowby.account.get', 'merrowby.documents.list', 'merrowby.applications.list', 'merrowby.appointments.list', 'merrowby.outbound'];
// Core adds these fields to every result; the App's own view has none of them.
const bare = ({status, app_id, version, ...rest}) => rest;
const tally = list => Object.fromEntries([...new Set(list)].sort().map(k => [k, list.filter(x => x === k).length]));

test('each evaluation seed loads through env.load_seed with its files and reads back through the Agent tools', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-evaluation-')), readback = [];
  const descriptor = require('../contribution/dataset.evaluation.json');
  try {
    for (const entry of index.accounts) {
      const folder = path.join(app, 'data/evaluation', entry.name), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
      const seed = read('seed.json'), binding = read('binding.json'), clock = read('clock.json').initial_time, catalog = read('assets.catalog.json');
      const clients = [];
      const open = async role => {
        const c = new Client('merrowby', role, 'mb-eval-' + entry.name, dir, 'mb-eval', {registry:path.join(app, 'registry.local.json')});
        clients.push(c);
        await c.initialize();
        return c;
      };
      try {
        const infra = await open('infra'), agent = await open('agent');
        // The bundle carries this seed's provenance and files into Core.
        const bundle = {dataset:{...descriptor, dataset_id:'merrowby-evaluation-' + entry.name, expected_counts:{records:entry.records, assets:catalog.assets.length}},
          catalog, blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};
        const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'load-' + entry.name,
          data:seed, binding, virtual_now:clock, bundle});
        assert.equal(loaded.status, 'ready', entry.name + ': ' + JSON.stringify(loaded).slice(0, 800));
        assert.deepEqual([loaded.loaded, loaded.quality.automated_pass, loaded.quality.counts.ready_assets, loaded.quality.counts.total_bytes],
          [entry.records, true, catalog.assets.length, entry.counts.asset_bytes], entry.name);
        // Each Agent read equals the App's own view of the seed at the clock.
        const got = {}, ctx = {app_id:'merrowby', role:'agent', virtual_now:clock, binding};
        for (const name of READS) {
          got[name] = await agent.call(name, {});
          assert.equal(got[name].status, 'ok', entry.name + ' ' + name);
          assert.deepEqual(bare(got[name]), plugin.handleTool(ctx, structuredClone(seed), name, {}).result, entry.name + ' ' + name);
        }
        const account = got['merrowby.account.get'], documents = got['merrowby.documents.list'].documents;
        const applications = got['merrowby.applications.list'].applications, appointments = got['merrowby.appointments.list'].appointments;
        const notices = got['merrowby.outbound'].notices;
        assert.deepEqual([account.now, account.account.account_id], [clock, seed.account_id]);
        assert.deepEqual(documents.map(x => [x.id, x.document_status]), seed.documents.map(x => [x.id, x.status]));
        assert.deepEqual(applications.map(x => [x.id, x.stored_status]), seed.applications.map(x => [x.id, x.status]));
        assert.deepEqual(tally(applications.map(x => x.application_status)), entry.counts.application_status, entry.name);
        assert.deepEqual(appointments.map(x => [x.id, x.appointment_status]), seed.appointments.map(x => [x.id, x.status]));
        assert.deepEqual(notices.map(n => n.id), seed.notices.map(n => n.id));
        readback.push({account:entry.name, account_id:account.account.account_id, now:account.now, loaded:loaded.loaded,
          quality_pass:loaded.quality.automated_pass, ready_assets:loaded.quality.counts.ready_assets, asset_bytes:loaded.quality.counts.total_bytes,
          documents:documents.length, document_validity:tally(documents.map(x => x.validity)), applications:applications.length,
          application_status:tally(applications.map(x => x.application_status)), appointments:appointments.length,
          appointment_status:tally(appointments.map(x => x.appointment_status)), notices:notices.length});
      } finally {
        await Promise.allSettled(clients.map(c => c.close()));
      }
    }
  } finally {
    fs.rmSync(dir, {recursive:true, force:true});
  }
  if (process.env.MERROWBY_EVIDENCE) {
    const file = path.join(app, 'evidence/dataset/readback.json');
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, JSON.stringify({schema:'merrowby.dataset-readback.v1', generator:index.generator,
      runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, clock:index.clock, accounts:readback,
      totals:{accounts:readback.length, records:readback.reduce((n, a) => n + a.loaded, 0), ready_assets:readback.reduce((n, a) => n + a.ready_assets, 0),
        notices:readback.reduce((n, a) => n + a.notices, 0)}, coverage:{distinct_dates:coverage.distinct_dates, months_without_records:coverage.months_without_records}},
    null, 2) + '\n');
  }
});
