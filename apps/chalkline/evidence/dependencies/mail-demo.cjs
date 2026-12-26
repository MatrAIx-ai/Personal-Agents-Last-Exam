'use strict';
// Mail dependency demonstration. Business writes enqueue notices in the
// App's outbox (delivery_status 'pending'); this infra publisher drains them
// through the Messaging router exactly as produced (recipient person_ref
// person-member-001, untouched) via plugin.publishNotifications, which
// records each router receipt back on the notification. The Mail account in
// this run is seeded for that same person so the router resolves the person
// reference. Covers the queued notice kinds, a duplicate retry
// (lost-acknowledgement shape: same request id + message after commit
// returns the duplicate receipt and exactly one Mail record), and a denied
// publish to an unknown person.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const plugin = require('../../plugin.cjs');

function notices() {
  const seed = require('../../dataset/seeds/gym-001.json');
  let data = structuredClone(seed.state ?? seed);
  const ctx = { app_id: 'chalkline', virtual_now: require('../../fixtures/clock.json').initial_time,
    binding: require('../../fixtures/binding.json') };
  const call = (name, args) => {
    const r = plugin.handleTool(ctx, data, name, args);
    data = r.data;
    return r;
  };
  call('chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Jordan Ellis' });
  call('chalkline.memberships.freeze', { member_id: 'member-001',
    starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2027-01-01T00:00:00-08:00' });
  call('chalkline.competitions.register', { member_id: 'member-001', competition_id: 'event-bring-friend-dec' });
  assert.ok(data.notifications.length > 0);
  assert.ok(data.notifications.every((n) => n.delivery_status === 'pending'));
  for (const n of data.notifications)
    assert.deepEqual(n.message.data.recipient, { kind: 'person_ref', id: 'person-member-001' });
  return data;
}

async function run() {
  const data = notices();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chalkline-mail-'));
  const clients = [];
  const registry = path.join(root, 'examples/registry.mail.json');
  try {
    // Seed the Mail account for person-member-001 before the router binds it.
    const infra = new Client('mail', 'infra', 'chalkline-demo', dir, 'mail-seeder', { registry });
    clients.push(infra); await infra.initialize();
    const snap = (await infra.call('env.snapshot')).snapshot;
    const mailSeed = structuredClone(require(path.join(root, 'examples/apps/mail/fixtures/minimal.json')));
    mailSeed.owner_person_id = 'person-member-001';
    const binding = JSON.parse(JSON.stringify(
      require(path.join(root, 'examples/apps/mail/fixtures/binding.json')))
      .replaceAll('person-maya', 'person-member-001').replace('Maya Chen', 'Maya Alvarez'));
    const loaded = await infra.call('env.load_seed', { data: mailSeed, binding,
      expected_version: { epoch: snap.epoch, revision: snap.revision },
      request_id: 'chalkline-mail-seed' });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    await infra.close(); clients.pop();

    const router = new Client(null, null, null, null, 'chalkline-demo',
      { commandArgs: [path.join(root, 'runtime/messaging/service.cjs'), '--config',
        path.join(__dirname, '../../examples/router.json'), '--publisher', 'chalkline',
        '--run', 'chalkline-demo', '--state-dir', dir] });
    clients.push(router); await router.initialize();
    const agent = new Client('mail', 'agent', 'chalkline-demo', dir, 'mail-reader', { registry });
    clients.push(agent); await agent.initialize();

    const queued = plugin.pendingNotifications(data);
    const receipts = await plugin.publishNotifications(data, (p) =>
      router.call('router.publish', { request_id: p.request_id, message: p.message }));
    assert.equal(plugin.pendingNotifications(data).length, 0, 'outbox drained');
    const delivered = [];
    for (const [i, { receipt }] of receipts.entries()) {
      assert.equal(receipt.status, 'committed', JSON.stringify(receipt));
      const note = data.notifications[i];
      assert.equal(note.delivery_status, 'delivered');
      assert.equal(note.delivery_receipt.event_id, receipt.event_id);
      const received = await agent.call('mail.get', { id: receipt.event_id });
      assert.equal(received.status, 'ok');
      assert.equal(received.message.subject, queued[i].message.data.content.title);
      delivered.push({ kind: queued[i].message.data.source_object.object_type,
        subject: received.message.subject, event_id: receipt.event_id });
    }
    // Lost-acknowledgement shape: retry the first publish unchanged.
    const retry = await router.call('router.publish',
      { request_id: queued[0].request_id, message: queued[0].message });
    assert.equal(retry.duplicate, true, JSON.stringify(retry));
    // Denied: unknown person is rejected and delivers nothing.
    const deniedMessage = structuredClone(queued[0].message);
    deniedMessage.id = deniedMessage.id + '-denied-probe';
    deniedMessage.data.recipient = { kind: 'person_ref', id: 'person-unknown' };
    const denied = await router.call('router.publish',
      { request_id: 'chalkline-demo-denied', message: deniedMessage });
    assert.equal(denied.status, 'rejected', JSON.stringify(denied));
    return { passed: true, recipient: 'person_ref:person-member-001 (untouched)',
      delivered, duplicate_retry: retry.duplicate, denied: denied.code || denied.status };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
module.exports = { run };
if (require.main === module) run().then((r) => {
  console.log(JSON.stringify(r, null, 2));
  console.log('PASS: Chalkline-to-Mail delivery, duplicate retry and denied case.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
