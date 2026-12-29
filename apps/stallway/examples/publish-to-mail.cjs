#!/usr/bin/env node
'use strict';
// Sends Stallway's notices to the buyer's Mail through the public Messaging service. Run it from a full checkout:
//   node apps/stallway/examples/publish-to-mail.cjs
// Stallway writes a notice with each order, parcel scan, refund and message; it does not send or record e-mail. A host-side publisher (this
// file) turns the notices that are new since its last look into CloudEvents, keeps its own list of what it has sent, and reads each one back
// with Mail's own tool. It shows: a publisher without a grant is rejected; with the grant an order receipt and a delivery notice arrive;
// the same message sent twice is stored once; a payload version Mail does not know and a run without a mailbox are refused.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..'), json = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const {Client} = require(path.join(root, 'runtime/client.cjs')), CONFIG = path.join(__dirname, 'publish-to-mail.config.json'), MAIL = path.join(root, 'examples/registry.mail.json'), OWN = path.join(app, 'registry.json');
const SUBJECT = {order_placed: 'Your order', shipped: 'Your order has shipped', parcel_update: 'News about your parcel', delivered: 'Your parcel was delivered', order_cancelled: 'Your order was cancelled', refund: 'Your refund', return_started: 'Your return', return_update: 'Your return', problem_reported: 'Your problem report', problem_update: 'Your problem report', price_drop: 'A lower price', back_in_stock: 'Back in stock', sale: 'A sale', code: 'A code for you', credit: 'Credit for you', terms_changed: 'Changed terms', message: 'A message'};

// One notice as the message the Router accepts.
function toMessage(notice, stores) {
  const store = stores.get(notice.store_id), title = SUBJECT[notice.kind] + (store ? ', ' + store : '');
  return {specversion: '1.0', id: 'stallway-' + notice.notice_id, source: 'urn:pale:app:stallway:account:stallway-vega', type: 'org.pale.mail.notification.v1', time: notice.at, subject: title, datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {channel: 'channel.email', recipient: {kind: 'person_ref', id: 'person-renata'}, source_object: {app_id: 'stallway', account_id: 'stallway-vega', object_type: 'notice', object_id: notice.notice_id}, content: {title, body: {format: 'text/plain', text: notice.text + (notice.order_id ? '\n\nOrder: ' + notice.order_id : '')}, asset_ids: []}, extensions: []}};
}
async function main() {
  const run = 'stallway-mail-' + crypto.randomUUID().slice(0, 8), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stallway-mail-')), clients = [];
  const connect = async c => { clients.push(c); await c.initialize(); return c; }, open = (id, role) => connect(new Client(id, role, run, id === 'mail' ? dir : path.join(dir, 'stallway'), 'stallway-publisher', {registry: id === 'mail' ? MAIL : OWN, ...(role === 'infra' && {initialProfile: 'sandbox'})}));
  const router = config => connect(new Client(null, null, null, null, 'stallway-publisher', {commandArgs: [path.join(root, 'runtime/messaging/service.cjs'), '--config', config, '--publisher', 'stallway', '--run', run, '--state-dir', dir]}));
  try {
    const infra = await open('stallway', 'infra'), agent = await open('stallway', 'agent'), mailInfra = await open('mail', 'infra'), mail = await open('mail', 'agent');
    const state = async c => c.call('env.snapshot'), stores = new Map((await agent.call('stallway.stores.search', {limit: 100})).stores.map(s => [s.store_id, s.name]));
    // An empty mailbox that belongs to the same person.
    const dataset = {...json('examples/apps/mail/contribution/dataset.json'), dataset_id: 'stallway-mailbox', description: 'Empty mailbox for the Stallway publisher example', expected_counts: {records: 0, assets: 0}}, clock = (await state(infra)).snapshot.virtual_now;
    const loaded = await mailInfra.call('env.load_seed', {expected_version: (await state(mailInfra)).version, request_id: 'mailbox', data: {account_id: 'mail-renata', owner_person_id: 'person-renata', address: 'renata@example.com', messages: []}, binding: {people: [{person_id: 'person-renata', name: 'Renata Vega'}], accounts: [{app_id: 'mail', account_id: 'mail-renata', owner_person_id: 'person-renata'}], objects: {}},
      policies: json('examples/apps/mail/fixtures/policies.json'), bundle: {dataset, catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'stallway-mailbox', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: []}, blobs: {}}, virtual_now: clock}); assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    const sent = new Set((await state(infra)).snapshot.data.notices.map(n => n.notice_id)), fresh = async () => (await state(infra)).snapshot.data.notices.filter(n => !sent.has(n.notice_id));
    const publish = (via, notice, request_id) => via.call('router.publish', {request_id, message: toMessage(notice, stores)});

    // The buyer places an order: one new notice.
    const preview = await agent.call('stallway.checkout.preview', {id: 'dovecote'}), placed = await agent.call('stallway.checkout.place', {id: 'dovecote', quote_id: preview.quote_id, expected_version: preview.version, request_id: 'order-1'}); assert.equal(placed.status, 'committed');
    const [receipt] = await fresh(); assert.equal(receipt.kind, 'order_placed');

    // 1. Without a grant for this mailbox nothing is delivered.
    const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8')); config.publishers[0].allowed_recipients = []; const closed = path.join(dir, 'no-grant.json'); fs.writeFileSync(closed, JSON.stringify(config));
    const rejected = await publish(await router(closed), receipt, 'no-grant'); assert.equal(rejected.code, 'recipient_not_authorized'); assert.equal((await state(mailInfra)).snapshot.data.messages.length, 0);

    // 2. With the grant it arrives and reads back word for word.
    const granted = await router(CONFIG), first = await publish(granted, receipt, 'receipt'); assert.equal(first.status, 'committed', JSON.stringify(first)); sent.add(receipt.notice_id);
    const read = (await mail.call('mail.get', {id: first.event_id})).message; assert.equal(read.subject, 'Your order, Dovecote Pillows'); assert.ok(read.body.startsWith(receipt.text));

    // 3. Sent again under a new request ID: stored once.
    const again = await publish(granted, receipt, 'receipt-again'); assert.equal(again.duplicate, true); assert.equal((await state(mailInfra)).snapshot.data.messages.length, 1);

    // 4. A carrier event later the same day: Infra moves Mail's clock, then the notice is delivered.
    const at = '2026-11-24T13:20:00-06:00', done = await infra.call('env.apply_event', {expected_version: (await state(infra)).version, event: {event_id: 'ev-delivered', at, operation: 'stallway.parcel.scanned', payload: {parcel: {parcel_id: 'pcl-0123'}, status: 'delivered', place: 'Chicago, IL', note: 'Handed to a person at the door.'}}}); assert.equal(done.status, 'committed');
    await mailInfra.call('env.advance_time', {expected_version: (await state(mailInfra)).version, request_id: 'mail-clock', virtual_now: at}); const [delivery] = await fresh(), second = await publish(granted, delivery, 'delivery'); assert.equal(second.status, 'committed');
    const news = (await mail.call('mail.get', {id: second.event_id})).message; assert.match(news.body, /was delivered/);
    // 5. A payload version that Mail does not know, and a run in which nobody opened a mailbox: refused, and neither App changes.
    const kept = [(await state(mailInfra)).snapshot.data, (await state(infra)).snapshot.data], later = {...toMessage(delivery, stores), id: 'later-version', dataschema: 'urn:pale:email-payload:99'}, version = await granted.call('router.publish', {request_id: 'later-version', message: later}); assert.equal(version.status, 'rejected'); assert.equal(version.code, 'invalid_arguments');
    const alone = await connect(new Client(null, null, null, null, 'stallway-publisher', {commandArgs: [path.join(root, 'runtime/messaging/service.cjs'), '--config', CONFIG, '--publisher', 'stallway', '--run', run + '-alone', '--state-dir', path.join(dir, 'alone')]})), nobody = await publish(alone, receipt, 'nobody'); assert.equal(nobody.status, 'rejected'); assert.equal(nobody.code, 'recipient_unavailable');
    assert.deepEqual([(await state(mailInfra)).snapshot.data, (await state(infra)).snapshot.data], kept);
    console.log(JSON.stringify({passed: true, without_grant: {status: rejected.status, code: rejected.code}, delivered: [read.subject, news.subject], sent_twice: {duplicate: again.duplicate, messages: 1}, unknown_version: {status: version.status, code: version.code}, no_mailbox: {status: nobody.status, code: nobody.code}}, null, 2));
  } finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, {recursive: true, force: true}); }
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = {toMessage};
