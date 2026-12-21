'use strict';
// America Daily -> Messaging -> Mail through the public runtime, with the real Mail App. From a full checkout:
//   node apps/america-daily/examples/mail-integration/run.cjs
// Case 1: a renewal reminder event commits an alert and queues one copy; the publisher delivers it, Mail's
// inbox gets the message, and America Daily records "delivered". Republishing is a duplicate and Mail is
// unchanged. Case 2: without a grant the copy is rejected, Mail is unchanged, the alert stays committed and
// the copy is recorded as delivery_failed.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '../..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/client.cjs'))) { const up = path.dirname(root); if (up === root) throw Error('Run inside the PALE checkout'); root = up; }
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const publisher = require('../../src/publisher.cjs');
const MAIL_REGISTRY = path.join(root, 'examples/registry.mail.json');
const binding = { people: [{ person_id: 'person-maya', name: 'Maya Chen' }], accounts: [{ app_id: 'america-daily', account_id: 'ad-reader-maya', owner_person_id: 'person-maya' }], objects: {} };
function seed() { const d = structuredClone(require('../../fixtures/minimal.json')); d.account_id = 'ad-reader-maya'; d.owner_person_id = 'person-maya'; return d; }
const reminder = { event_id: 'ev-rem-01', at: '2026-12-22T09:00:00-05:00', operation: 'ad.subscription.renewal_reminder', payload: { account_id: 'ad-reader-maya', subscription_id: 'sub-0001' } };

async function world(granted) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'america-daily-mail-')), clients = [];
  const config = path.join(dir, 'router.json');
  fs.writeFileSync(config, JSON.stringify({ schema_version: 2, registry: 'examples/registry.mail.json', publishers: [{
    app_id: 'america-daily', account_id: 'ad-reader-maya', owner_person_id: 'person-maya', package_root: path.relative(root, pkg),
    contribution_ref: 'contribution/contribution.json',
    allowed_recipients: granted ? [{ app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' }] : [] }],
    authentication: { mode: 'trusted-stdio' } }));
  const run = 'america-daily-mail', registry = path.join(pkg, 'registry.json');
  const close = async () => { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, { recursive: true, force: true }); };
  try {
    const infra = new Client('america-daily', 'infra', run, dir, 'ad-infra', { registry }); clients.push(infra); await infra.initialize();
    const mail = new Client('mail', 'agent', run, dir, 'mail-reader', { registry: MAIL_REGISTRY }); clients.push(mail); await mail.initialize();
    const router = new Client(null, null, null, null, 'ad-router', { commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', config, '--publisher', 'america-daily', '--run', run, '--state-dir', dir] }); clients.push(router); await router.initialize();
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'seed-maya', data: seed(), binding, virtual_now: '2026-12-15T08:00:00Z' });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const inbox = async () => (await mail.call('mail.search', {})).messages;
    const apply = async event => { const s = await infra.call('env.snapshot'); return infra.call('env.apply_event', { expected_version: s.version, event }); };
    return { infra, mail, router, data, inbox, apply, close };
  } catch (e) { await close(); throw e; }
}

async function main() {
  const report = {};
  const w = await world(true);
  try {
    const before = (await w.inbox()).length;
    assert.equal((await w.apply(reminder)).status, 'committed');
    assert.deepEqual((await w.data()).outbox.map(n => n.status), ['pending_delivery']);
    const sent = await publisher.deliver({ infra: w.infra, router: w.router });
    assert.equal(sent.length, 1); assert.equal(sent[0].receipt.status, 'committed', JSON.stringify(sent[0].receipt));
    const n = (await w.data()).outbox[0];
    assert.equal(n.status, 'delivered');
    const got = await w.mail.call('mail.get', { id: n.outcome.router_event_id });
    assert.equal(got.status, 'ok'); assert.match(got.message.subject, /renews on 2026-12-29/);
    assert.equal((await w.inbox()).length, before + 1);
    const again = await w.router.call('router.publish', { request_id: n.notification_id, message: publisher.message(await w.data(), n) });
    assert.equal(again.duplicate, true); assert.equal((await w.inbox()).length, before + 1);
    report.case1_delivered = { alert: (await w.data()).alerts[0].alert_id, mail_subject: got.message.subject, receipt: sent[0].receipt.status, duplicate_republish: again.duplicate, inbox_added: 1 };
  } finally { await w.close(); }
  const u = await world(false);
  try {
    const before = (await u.inbox()).length;
    assert.equal((await u.apply(reminder)).status, 'committed');
    const out = await publisher.deliver({ infra: u.infra, router: u.router });
    assert.equal(out[0].receipt.status, 'rejected');
    const d = await u.data();
    assert.equal(d.alerts.length, 1, 'the reminder stays committed');
    assert.equal(d.outbox[0].status, 'delivery_failed');
    assert.equal((await u.inbox()).length, before);
    report.case2_ungranted = { code: out[0].receipt.code, alert_kept: true, copy_status: d.outbox[0].status, inbox_unchanged: true };
  } finally { await u.close(); }
  return report;
}
module.exports = { main };
if (require.main === module) main().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: America Daily -> Messaging -> Mail, 2 cases.'); })
  .catch(e => { console.error(e); process.exitCode = 1; });
