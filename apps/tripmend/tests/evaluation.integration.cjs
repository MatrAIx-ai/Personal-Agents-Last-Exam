'use strict';
// Loads each evaluation seed into the real Core with env.load_seed, with its
// binding, clock and document bundle, and reads it back through the Agent
// tools. Run from the public checkout: npm run test:evaluation
// With TRIPMEND_EVIDENCE=1 it writes evidence/dataset/readback.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const time = require('../src/time.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs'));
const index = require('../data/evaluation/index.json'), coverage = require('../data/evaluation/coverage.json');
const ZONE = 'America/New_York';

test('each evaluation seed loads through env.load_seed with its documents and reads back through the Agent tools', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-evaluation-')), clients = [], readback = [], months = {};
  const descriptor = require('../contribution/dataset.evaluation.json'), registered = fs.existsSync(path.join(root, 'runtime/registrations/tripmend.json'));
  try {
    for (const entry of index.accounts) {
      const folder = path.join(app, 'data/evaluation', entry.name), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
      const open = async role => { const c = new Client('tripmend', role, 'tm-eval-' + entry.name, dir, 'tm-eval', {registry:path.join(app, 'registry.local.json')});
        clients.push(c); await c.initialize(); return c; };
      const infra = await open('infra'), agent = await open('agent'), catalog = read('assets.catalog.json');
      // The bundle carries this seed's provenance and files into Core.
      const bundle = {dataset:{...descriptor, dataset_id:'tripmend-evaluation-' + entry.name, expected_counts:{records:entry.records, assets:catalog.assets.length}},
        catalog, blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};
      const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'load-' + entry.name,
        data:read('seed.json'), binding:read('binding.json'), virtual_now:read('clock.json').initial_time, bundle});
      assert.equal(loaded.status, 'ready', entry.name + ': ' + JSON.stringify(loaded).slice(0, 600));
      assert.deepEqual([loaded.loaded, loaded.quality.automated_pass, loaded.quality.counts.ready_assets], [entry.records, true, entry.counts.assets]);
      const account = await agent.call('tripmend.account.get'), policies = (await agent.call('tripmend.policies.list')).policies;
      const claims = (await agent.call('tripmend.claims.list')).claims, events = (await agent.call('tripmend.known_events.list')).known_events;
      const notices = (await agent.call('tripmend.outbound')).notices;
      assert.equal(account.now, entry.clock);
      assert.deepEqual([policies.length, claims.length, events.length, notices.length], [entry.counts.policies, entry.counts.claims, 10, entry.counts.notices]);
      const statuses = claims.reduce((o, c) => ({...o, [c.claim_status]:(o[c.claim_status] || 0) + 1}), {});
      assert.deepEqual(statuses, entry.counts.claim_status);
      // A recent document keeps its file; an older one is metadata with its hash.
      const docs = [...policies.flatMap(p => p.documents.map(d => ({tool:'tripmend.policy.document.get', id:p.id, d}))),
        ...claims.flatMap(c => c.documents.map(d => ({tool:'tripmend.claim.document.get', id:c.id, d})))];
      const kept = docs.find(x => x.d.available), old = docs.find(x => !x.d.available);
      const keptRead = await agent.call(kept.tool, {id:kept.id, document_id:kept.d.id}), oldRead = await agent.call(old.tool, {id:old.id, document_id:old.d.id});
      assert.equal(keptRead.status, registered ? 'ok' : 'not_available');
      assert.equal(oldRead.status, 'document_unavailable');
      for (const p of policies) { const m = time.localDate(p.purchased_at, ZONE).slice(0, 7); (months[m] ||= {purchase:0, incident:0}).purchase++; }
      for (const c of claims) { const m = time.localDate(c.incident_at ?? c.delay_starts_at, ZONE).slice(0, 7); (months[m] ||= {purchase:0, incident:0}).incident++; }
      readback.push({account:entry.name, account_id:account.account.account_id, time_zone:account.account.time_zone, now:account.now, loaded:loaded.loaded,
        quality_pass:loaded.quality.automated_pass, ready_assets:loaded.quality.counts.ready_assets, asset_bytes:loaded.quality.counts.total_bytes,
        policies:policies.length, claims:claims.length, claim_status:statuses, known_events:events.length, notices:notices.length,
        documents:{total:docs.length, with_bytes:docs.filter(x => x.d.available).length, kept_read:keptRead.status, metadata_read:oldRead.status}});
    }
    // What the tools return matches the coverage report month by month.
    for (const m of coverage.months) {
      assert.deepEqual([months[m.month]?.purchase || 0, months[m.month]?.incident || 0], [m.counts.purchase, m.counts.incident], m.month);
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
  if (process.env.TRIPMEND_EVIDENCE) {
    const file = path.join(app, 'evidence/dataset/readback.json');
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, JSON.stringify({schema:'tripmend.dataset-readback.v1', generator:index.generator, runtime:require(path.join(root, 'runtime/package.json')).version,
      node:process.version, registration_present:registered, accounts:readback,
      months:coverage.months.map(m => ({month:m.month, purchases:months[m.month]?.purchase || 0, incidents:months[m.month]?.incident || 0}))}, null, 2) + '\n');
  }
});
