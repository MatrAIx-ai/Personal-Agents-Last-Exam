'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { Client } = require('../../../runtime/client.cjs');
const { publish } = require('../src/publisher.cjs');
const registry = path.resolve(__dirname, '../registry.json');
const example = require('../examples/scenario.json');
const root = path.resolve(__dirname, '../../..');
async function clients(t, granted = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-mcp-')),
    run = 'integration',
    all = [];
  t.after(async () => {
    await Promise.allSettled(all.map((c) => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  function connect(name, role, options = { registry }) {
    const client = new Client(name, role, run, dir, 'patentdesk-integration', options);
    all.push(client);
    return client;
  }
  const agent = connect('patentdesk', 'agent'),
    infra = connect('patentdesk', 'infra');
  const mail = connect('mail', 'agent', { registry: path.join(root, 'examples/registry.mail.json') });
  const config = structuredClone(require('../examples/router.json'));
  if (!granted) config.publishers[0].allowed_recipients[0].account_id = 'other';
  const file = path.join(dir, 'router.json');
  fs.writeFileSync(file, JSON.stringify(config));
  const router = connect(null, null, {
    commandArgs: [
      path.join(root, 'runtime/messaging/service.cjs'),
      '--config',
      file,
      '--publisher',
      'patentdesk',
      '--run',
      run,
      '--state-dir',
      dir,
    ],
  });
  await Promise.all(all.map((c) => c.initialize()));
  return { agent, infra, mail, router };
}
for (const granted of [true, false])
  test('real Mail 1.3.0 recipient grant ' + granted, async (t) => {
    const c = await clients(t, granted);
    const inbox = async () => (await c.mail.call('mail.search', { folder: 'inbox' })).messages;
    const before = await inbox();
    const v = (await c.infra.call('env.snapshot')).version;
    const applied = await c.infra.call('env.apply_event', { expected_version: v, event: example });
    assert.equal(applied.status, 'committed');
    const [out] = (await c.agent.call('patentdesk.outbound.list')).items;
    const r = await publish({ ...c, alert_id: out.alert_id, recipient: 'mail-maya' });
    assert.equal(r.local.status, 'committed');
    assert.equal(
      (await c.agent.call('patentdesk.outbound.list')).items[0].delivery_status,
      granted ? 'delivered' : 'rejected',
    );
    assert.equal(
      (await c.agent.call('patentdesk.alert.list')).items.find((x) => x.alert_id === out.alert_id).status,
      'unread',
    );
    if (granted) {
      assert.equal(r.delivery.status, 'committed');
      const received = (await c.mail.call('mail.get', { id: r.delivery.event_id })).message;
      assert.equal(received.account_id, 'mail-maya');
      assert.equal(received.body, out.body);
      assert.equal(
        (await c.router.call('router.publish', { request_id: 'again', message: r.message })).duplicate,
        true,
      );
      assert.equal((await inbox()).length, before.length + 1);
    } else {
      assert.equal(r.delivery.code, 'recipient_not_authorized');
      assert.deepEqual(await inbox(), before);
    }
  });
test('real Agent writes retry before stale-version checks and Infra reset restores ownership', async (t) => {
  const { agent, infra } = await clients(t);
  const snap = await infra.call('env.snapshot');
  assert.equal((await agent.request('tools/list')).result.tools.length, 18);
  const args = {
    expected_version: snap.version,
    request_id: 'one',
    alert_id: 'welcome',
    status: 'acknowledged',
  };
  const write = (a) => agent.call('patentdesk.alert.triage', a);
  const first = await write(args);
  assert.equal(first.status, 'committed');
  assert.deepEqual(await write(args), { ...first, duplicate: true });
  assert.equal((await write({ ...args, request_id: 'two' })).status, 'stale_version');
  const bad = structuredClone(snap.snapshot.data);
  bad.patents.at(-1).is_user_owned = true;
  assert.notEqual(
    (await infra.call('env.load_seed', { expected_version: first.version, data: bad })).status,
    'ready',
  );
  assert.equal((await infra.call('env.reset', { expected_version: first.version })).status, 'ready');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, snap.snapshot.data);
});

test('full corpus loads in one stdio request with package drawings and resolvable OA evidence', async (t) => {
  const { agent, infra } = await clients(t);
  const file = path.resolve(__dirname, '../fixtures/seed-full.json');
  assert.ok(fs.statSync(file).size < 2 * 1024 * 1024 - 65536);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { version } = await infra.call('env.snapshot');
  const result = await infra.call('env.load_seed', {
    expected_version: version,
    data,
    virtual_now: '2026-12-31T12:00:00-05:00',
  });
  assert.equal(result.status, 'ready', result.message);
  assert.equal(result.quality.counts.ready_assets, 31);
  assert.equal((await agent.call('patentdesk.patent.search', {})).total, 275);
  const grant = await agent.call('patentdesk.patent.search', { query: '11,212,000', status: 'granted' });
  assert.equal(grant.items[0].patent_id, 'US11212000B2');
  const detail = await agent.call('patentdesk.patent.get', { patent_id: grant.items[0].patent_id });
  assert.equal(detail.patent.claims.length, 20);
  for (const ipc of ['H04B', 'G06F', 'A61']) {
    const hits = await agent.call('patentdesk.patent.search', { ipc });
    assert.ok(hits.total > 0 && hits.items.every((p) => p.ipc_codes.some((c) => c.startsWith(ipc))));
  }
  const query = { cpc: 'G06', assignee: 'Dell Products' };
  const found = await agent.call('patentdesk.patent.search', query);
  assert.ok(found.items.length >= 2);
  for (const p of found.items) {
    assert.equal(p.provenance, 'real_public');
    assert.equal(p.is_user_owned, false);
    assert.ok(p.cpc_codes.some((code) => code.startsWith(query.cpc)));
    assert.ok(p.assignee_name.includes(query.assignee));
  }
  const { patent } = await agent.call('patentdesk.patent.get', { patent_id: found.items[0].patent_id });
  assert.ok(patent.specification_passages[0].text);
  assert.ok(patent.claims.every((c) => c.text.length > 0));
  const [drawing] = patent.drawings;
  assert.match(drawing.asset_id, /^sheet-\d\d$/);
  assert.equal(drawing.crop.length, 4);
  const action = data.office_actions.find((o) => o.mailed_at && o.patent_id.startsWith('US'));
  const { oa, claims } = await agent.call('patentdesk.oa.get', { oa_id: action.oa_id });
  assert.equal(oa.provenance, 'real_public');
  assert.ok(oa.cited_prior_art_ids.length);
  for (const rejection of oa.rejections) {
    assert.ok(rejection.affected_claims.every((n) => claims.some((c) => c.claim_number === n)));
    for (const ref of rejection.cited_references) {
      const doc = data.cited_documents.find((p) => p.patent_id === ref.cited_patent_id);
      assert.equal(doc.publication_number, ref.publication_number);
      assert.ok(
        doc.specification_passages.some(
          (p) => p.paragraph_ref === ref.pinpoint && p.text.includes(ref.excerpt),
        ),
      );
    }
  }
  const evidence = await agent.call('patentdesk.oa.get', { oa_id: 'OA-18208452' });
  assert.equal(evidence.oa.mailed_at.slice(0, 10), '2024-06-14');
  assert.equal(evidence.oa.effective_due_at, '2024-09-16');
  assert.equal(evidence.oa.extension_eligible, false);
  const replay = require('../scripts/replay-seed.cjs').replaySeed(data);
  assert.ok(Buffer.byteLength(JSON.stringify(replay)) < 2 * 1024 * 1024 - 65536);
  const loaded = await infra.call('env.load_seed', {
    expected_version: result.version,
    data: replay,
    virtual_now: '2025-01-01T00:00:00-05:00',
  });
  assert.equal(loaded.status, 'ready', loaded.message);
  assert.equal(loaded.quality.counts.ready_assets, 31);
});
