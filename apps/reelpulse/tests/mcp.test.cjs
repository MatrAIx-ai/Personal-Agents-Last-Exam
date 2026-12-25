'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');
// Resolve the runtime like service.cjs: PALE_RUNTIME_ROOT first, else the nearest checkout above the package.
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = path.resolve(__dirname, '..'); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw new Error('Use the PALE checkout or set PALE_RUNTIME_ROOT.');
  }
}
const { prepare } = require(path.join(runtimeRoot(), 'prepare.cjs'));
const { Client } = require(path.join(runtimeRoot(), 'client.cjs'));

test('real MCP verifies scheduling, parent authorization and image integrity', async () => {
  const prepared = prepare(path.resolve(__dirname, '..'));
  const clients = [];
  const run = 'reelpulse-evidence';
  async function connect(role) {
    const client = new Client('reelpulse', role, run, path.join(prepared.root, 'state'),
      'reelpulse-evidence', { registry: prepared.registry });
    clients.push(client);
    await client.initialize();
    return client;
  }
  try {
    const agent = await connect('agent');
    const infra = await connect('infra');
    const snapshot = () => infra.call('env.snapshot');
    const hike = 'post-hike-carousel';
    const coffee = 'post-draft-grinder-reel';
    const uri = `pale://${run}/reelpulse/assets/hike-slide-02`;
    const before = await snapshot();
    const list = (await agent.request('resources/list')).result.resources;
    assert.ok(list.length > 0, 'No ReelPulse resources: image access needs runtime/registrations/reelpulse.json (post -> reelpulse.posts.get), which maintainers/Infra review.');
    assert.equal(list.length, 22);
    const img = (await agent.request('resources/read', { uri })).result.contents[0];
    assert.equal(img.mimeType, 'image/jpeg');
    const bytes = Buffer.from(img.blob, 'base64');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),
      before.snapshot.resources.bundle.catalog.assets.find(a => a.asset_id === 'hike-slide-02').integrity.sha256);
    assert.ok((await agent.request('resources/read', { uri: uri.replace(run, 'other-run') })).error);

    let seq = 0;
    async function write(name, args) {
      return agent.call('reelpulse.' + name, {
        ...args, request_id: `write-${++seq}`, expected_version: (await snapshot()).version,
      });
    }
    const at = '2026-11-20T20:00:00Z';
    const schedule = { id: coffee, audience: 'public', at };
    assert.equal((await write('posts.schedule', schedule)).status, 'compliance_error');
    assert.deepEqual((await snapshot()).version, before.version);
    assert.deepEqual((await snapshot()).snapshot.data, before.snapshot.data);
    assert.equal((await write('posts.update_draft', { id: coffee, paid_partnership: true, tags: ['#ad'] })).status, 'committed');
    assert.equal((await write('posts.schedule', schedule)).item.status, 'scheduled');
    const scheduled = await snapshot();
    assert.equal((await infra.call('env.advance_time', {
      expected_version: scheduled.version, request_id: 'clock', virtual_now: at,
    })).status, 'committed');
    assert.equal((await agent.call('reelpulse.posts.get', { id: coffee })).item.published_at, at);
    assert.deepEqual((await snapshot()).snapshot.data, scheduled.snapshot.data);
    assert.equal((await write('posts.publish', { id: coffee, audience: 'public' })).item.published_at, at);
    assert.deepEqual((await snapshot()).snapshot.data, scheduled.snapshot.data);
    assert.equal((await infra.call('env.apply_event', {
      expected_version: (await snapshot()).version,
      event: { event_id: 'promo', operation: 'reelpulse.comment.create', at,
        payload: { comment_id: 'promo', author: 'person-creator', author_role: 'creator', text: 'Use code ROAST15.' } },
    })).status, 'committed');
    assert.equal((await write('comments.pin', { post_id: coffee, comment_id: 'promo' })).comment.pinned, true);

    const baseline = before.snapshot;
    baseline.policies.scenario.constraints['reelpulse.posts.get'] = { ids: [coffee] };
    assert.equal((await infra.call('env.load_seed', {
      request_id: 'restrict', expected_version: (await snapshot()).version,
      data: baseline.data, bundle: baseline.resources.bundle, policies: baseline.policies,
    })).status, 'ready');
    assert.equal((await agent.call('reelpulse.posts.get', { id: hike })).status, 'permission_denied');
    const listedHike = (await agent.call('reelpulse.posts.list')).items.find(p => p.id === hike);
    assert.deepEqual(listedHike.asset_ids, []);
    assert.deepEqual(listedHike.resource_uris, []);
    assert.ok(!(await agent.request('resources/list')).result.resources.some(r => r.uri === uri));
    assert.ok((await agent.request('resources/read', { uri })).error);
    assert.equal((await agent.call('reelpulse.asset.read', { post_id: hike, asset_id: 'hike-slide-02' })).status, 'not_available');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
});

test('the 2025-2026 delivery dataset loads through env.load_seed, also at earlier clocks', async () => {
  const { coverage } = require('../scripts/coverage.cjs');
  const { loadSeedArgs } = require('../scripts/history-bundle.cjs');
  const seed = require('../datasets/history/seed.json');
  const clock = require('../fixtures/clock.json').initial_time;
  const prepared = prepare(path.resolve(__dirname, '..')), clients = [];
  async function connect(role) {
    const c = new Client('reelpulse', role, 'reelpulse-history', path.join(prepared.root, 'state'), 'reelpulse-history', { registry: prepared.registry });
    clients.push(c); await c.initialize(); return c;
  }
  try {
    const infra = await connect('infra'), agent = await connect('agent');
    // Full dataset at the default clock.
    const base = await infra.call('env.snapshot'), args = loadSeedArgs();
    const checked = await infra.call('env.validate_bundle', { data: args.data, bundle: args.bundle, binding: args.binding, policies: base.snapshot.policies });
    assert.equal(checked.status, 'ok');
    const loaded = await infra.call('env.load_seed', { ...args, expected_version: base.version, policies: base.snapshot.policies, request_id: 'history-full' });
    assert.equal(loaded.status, 'ready', loaded.message);
    assert.equal(loaded.loaded, seed.posts.length);
    const after = await infra.call('env.snapshot');
    assert.deepEqual(after.snapshot.data, seed);
    assert.deepEqual(coverage(after.snapshot.data, { clock }), coverage(seed, { clock }));
    const items = (await agent.call('reelpulse.posts.list')).items;
    assert.equal(items.length, seed.posts.length);
    const picks = (await agent.call('reelpulse.recommend.slots', { limit: 50 })).items;
    assert.ok(picks.some(p => p.slot_id === 'slot-h-tue-brew'));
    assert.equal((await agent.request('resources/list')).result.resources.length, args.bundle.catalog.assets.length);
    // The full seed is refused at an earlier clock; the truncated one loads.
    const early = await infra.call('env.load_seed', { ...args, virtual_now: '2025-06-01T00:00:00Z', expected_version: after.version, policies: base.snapshot.policies, request_id: 'history-early' });
    assert.equal(early.status, 'invalid_seed');
    assert.deepEqual((await infra.call('env.snapshot')).version, after.version);
    for (const at of ['2025-01-20T17:00:00Z', '2025-06-01T00:00:00Z', '2026-01-01T00:00:00Z', '2026-06-15T00:00:00Z']) {
      const before = await infra.call('env.snapshot'), cut = loadSeedArgs({ virtual_now: at });
      const r = await infra.call('env.load_seed', { ...cut, expected_version: before.version, policies: base.snapshot.policies, request_id: `history-${at}` });
      assert.equal(r.status, 'ready', `${at}: ${r.message}`);
      assert.equal(r.quality.automated_pass, true, at);
      const snap = (await infra.call('env.snapshot')).snapshot;
      assert.equal(snap.virtual_now, at);
      assert.deepEqual(snap.data, cut.data);
      for (const p of (await agent.call('reelpulse.posts.list')).items) {
        assert.ok(Date.parse(p.created_at) <= Date.parse(at), `${at}: ${p.id}`);
        assert.ok(!p.published_at || Date.parse(p.published_at) <= Date.parse(at), `${at}: ${p.id}`);
      }
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
});
