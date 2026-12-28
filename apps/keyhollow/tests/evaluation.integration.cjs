'use strict';
// Loads each evaluation dataset into real Core with one env.load_seed call, carrying its
// provenance and its bundled files, and reads it back month by month through the Agent
// tools: every item and its revisions, the Sends, the generator history, the members and,
// where the plan keeps them, the event logs. Run from a public checkout:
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
const HOUSEHOLDS = require('../scripts/dataset-households.cjs');
const {datasetSeed} = require('../dev/bundles.cjs');
const ZONE = 'America/New_York';
const MONTHS = Array.from({length:24}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));
const month = instant => time.localDate(instant, ZONE).slice(0, 7);

test('each evaluation dataset loads through one env.load_seed call and reads back month by month', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-evaluation-')), clients = [], readback = [];
  try {
    for (const entry of index.datasets) {
      const master = HOUSEHOLDS.find(h => h.name === entry.name).master_password;
      const open = async role => { const c = new Client('keyhollow', role, 'kh-eval-' + entry.name, dir, 'kh-eval', {registry:path.join(app, 'registry.local.json')});
        clients.push(c); await c.initialize(); return c; };
      const infra = await open('infra'), agent = await open('agent');
      const request = {expected_version:(await infra.call('env.snapshot')).version, request_id:'load-' + entry.name, ...datasetSeed(entry.name)};
      const bytes = Buffer.byteLength(JSON.stringify(request));
      assert.ok(bytes < 2 * 1024 * 1024, entry.name + ': one load_seed request under 2 MiB (' + bytes + ' bytes)');
      const loaded = await infra.call('env.load_seed', request);
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      assert.equal(loaded.loaded, entry.records);
      assert.equal(loaded.quality.automated_pass, true);
      assert.equal((await agent.call('keyhollow.account.get')).account.email, request.data.account.email);

      // Every dated record the tools return, by month.
      const months = Object.fromEntries(MONTHS.map(m => [m, {revisions:0, sends:0, generated:0, members:0, events:0}]));
      const count = (kind, instant) => { if (instant && months[month(instant)]) months[month(instant)][kind] += 1; };
      const rows = [];
      for (const scope of ['all', 'archive', 'trash']) rows.push(...(await agent.call('keyhollow.items.list', {scope})).items);
      for (const row of rows) for (const r of (await agent.call('keyhollow.item.get', {id:row.id, master_password:master})).item.revisions) count('revisions', r.at);
      for (const s of (await agent.call('keyhollow.sends.list')).sends) count('sends', s.created_at ?? (await agent.call('keyhollow.send.get', {id:s.id})).send.created_at);
      for (const h of (await agent.call('keyhollow.generator.history.list')).history) count('generated', h.at);
      const seed = request.data, events = [];
      for (const o of seed.organizations) {
        for (const m of (await agent.call('keyhollow.members.list', {organization_id:o.id})).members) for (const k of ['invited_at', 'accepted_at', 'confirmed_at']) count('members', m[k]);
        if (o.plan !== 'enterprise') continue;
        // The page reads at most a year at a time.
        for (const [start, end] of [['2025-01-01T00:00', '2025-12-31T23:59'], ['2026-01-01T00:00', '2026-12-31T23:59']]) {
          let token;
          do {
            const page = await agent.call('keyhollow.events.list', {organization_id:o.id, start, end, ...(token ? {continuation_token:token} : {})});
            events.push(...page.events);
            token = page.continuation_token;
          } while (token);
        }
        for (const e of events) count('events', e.at);
      }
      assert.equal(rows.length, seed.items.length, entry.name + ': every item is listed');
      for (const m of MONTHS) assert.ok(Object.values(months[m]).some(n => n > 0), entry.name + ' has records in ' + m);
      readback.push({dataset:entry.name, account:seed.account.email, loaded:loaded.loaded, assets:entry.assets, request_bytes:bytes,
        quality_pass:loaded.quality.automated_pass, items:rows.length, organizations:seed.organizations.length, event_log_rows:events.length,
        months:MONTHS.map(m => ({month:m, ...months[m]}))});
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
  if (process.env.KEYHOLLOW_EVIDENCE) {
    const file = path.join(app, 'evidence/dataset/readback.json');
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, JSON.stringify({schema:'keyhollow.dataset-readback.v2', generator:index.generator, clock:index.clock, datasets:readback}, null, 2) + '\n');
  }
});
