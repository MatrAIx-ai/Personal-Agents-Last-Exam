'use strict';
// Real-MCP checks. They start the public Core, Messaging, Mail and Files as
// separate stdio processes, so they need the public checkout beside this
// package (or PALE_RUNTIME_ROOT). From apps/inkwell:  npm run test:checkout
// The copy that `app:verify` makes holds only this package and skips this file.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const publisher = require('../src/publisher.cjs');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = locateRuntime();
const skip = runtime ? false : 'the public runtime is not beside this package';
const repo = runtime && path.dirname(runtime);
const sharedRegistry = runtime && path.join(repo, 'apps.registry.json');
const shippedRouterConfig = path.join(appDir, 'examples/mail-publisher.json');

const seed = () => structuredClone(require('../fixtures/minimal.json'));
const scenario = require('../examples/scenario.json');
const correction = require('../examples/events/envelopes.correct.json');
const allTools = require('../tools.json').map(t => t.name);
const everything = { scenario: { allow: allTools, constraints: {} }, sandbox: { allow: allTools, constraints: {} } };
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// One run: its own state directory, an exact copy of this package in a
// throwaway registry, and every client closed at the end.
async function world(run, body) {
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const prepared = require(path.join(runtime, 'prepare.cjs')).prepare(appDir);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkwell-checkout-'));
  const clients = [];
  const open = async client => { clients.push(client); await client.initialize(); return client; };
  const w = {
    dir, run,
    // The first Infra process creates the state; `profile` picks the policy it starts under.
    inkwell: (role, profile) => open(new Client('inkwell', role, run, dir, 'inkwell-' + role, { registry: prepared.registry, ...(profile ? { initialProfile: profile } : {}) })),
    app: (id, role) => open(new Client(id, role, run, dir, id + '-' + role, { registry: sharedRegistry })),
    router: (config = shippedRouterConfig) => open(new Client(null, null, null, null, 'inkwell-publisher', {
      commandArgs: [path.join(runtime, 'messaging/service.cjs'), '--config', config, '--publisher', 'inkwell', '--run', run, '--state-dir', dir]
    }))
  };
  try {
    await body(w);
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

const snapshot = async infra => (await infra.call('env.snapshot'));
async function apply(infra, event) {
  const before = await snapshot(infra);
  return infra.call('env.apply_event', { expected_version: before.version, event });
}
async function advance(infra, at, requestId) {
  const before = await snapshot(infra);
  return infra.call('env.advance_time', { expected_version: before.version, virtual_now: at, request_id: requestId });
}

// A task's own account in another App, owned by the same person as the Inkwell account.
async function loadAccount(infra, appId, data, policies) {
  const before = await snapshot(infra);
  const dataset = structuredClone(before.snapshot.resources.bundle.dataset);
  dataset.dataset_id = appId + '-inkwell-checkout';
  dataset.expected_counts = { records: 0, assets: 0 };
  const loaded = await infra.call('env.load_seed', {
    expected_version: before.version, request_id: 'inkwell-checkout', data,
    binding: { people: [{ person_id: 'person-rowan', name: 'Rowan Ellery' }], accounts: [{ app_id: appId, account_id: data.account_id, owner_person_id: 'person-rowan' }], objects: {} },
    policies: policies || before.snapshot.policies,
    bundle: { dataset, catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: appId + '-empty', app_id: appId, dataset_ref: 'dataset.json', assets: [], extensions: [] }, blobs: {} }
  });
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
}
const mailbox = infra => loadAccount(infra, 'mail', { account_id: 'mail-rowan', owner_person_id: 'person-rowan', address: 'rowan@ellery.example', messages: [] });

test('Core: authority, task history at virtual_now, stale and repeated writes, the clock, and reset', { skip }, async () => {
  await world('inkwell-core', async w => {
    const infra = await w.inkwell('infra'), agent = await w.inkwell('agent');

    // The default policy is read-only, and no env.* operation exists for the Agent.
    const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    assert.deepEqual(listed, require('../fixtures/policies.json').scenario.allow);
    const first = await snapshot(infra);
    for (const name of ['env.snapshot', 'env.load_seed', 'env.apply_event', 'env.reset', 'env.event_status', 'env.validate_bundle', 'env.advance_time']) {
      assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
    }
    const denied = await agent.call('inkwell.envelopes.decline', { id: 'env-rr-roof', reason: 'No.', expected_version: first.version, request_id: 'denied-1' });
    assert.deepEqual([denied.status, denied.applied], ['permission_denied', false]);
    assert.deepEqual((await snapshot(infra)).snapshot.data, first.snapshot.data);

    // A task loads its own history, policy and clock.
    const history = seed();
    const loaded = await infra.call('env.load_seed', { expected_version: first.version, request_id: 'task-history', data: history, policies: everything, virtual_now: '2026-11-19T08:00:00-08:00' });
    assert.deepEqual([loaded.status, loaded.loaded], ['ready', 34]);
    const baseline = await snapshot(infra);
    assert.deepEqual(baseline.snapshot.data, history);
    assert.equal(baseline.snapshot.virtual_now, '2026-11-19T08:00:00-08:00');
    assert.equal((await agent.call('inkwell.account.get')).now, '2026-11-19T08:00:00-08:00');
    assert.equal((await agent.request('tools/list')).result.tools.length, 14);
    const broken = seed();
    broken.envelopes[0].versions[0].clauses[0].text += ' Edited.';
    const refusedLoad = await infra.call('env.load_seed', { expected_version: baseline.version, request_id: 'bad-history', data: broken });
    assert.equal(refusedLoad.status, 'invalid_seed');
    assert.deepEqual((await snapshot(infra)).snapshot.data, history);

    // An envelope arrives; the Agent reads it and fills a field.
    assert.equal((await apply(infra, scenario)).status, 'committed');
    const read1 = await agent.call('inkwell.document.read', { id: 'env-hpr-2027' });
    const fill = { id: 'env-hpr-2027', values: { 'f-03': 'RE' }, expected_version: read1.version, request_id: 'fill-1' };
    const filled = await agent.call('inkwell.fields.fill', fill);
    assert.equal(filled.status, 'committed');
    // The same request again returns the first receipt; the same ID with other input is refused.
    const repeat = await agent.call('inkwell.fields.fill', fill);
    assert.deepEqual([repeat.duplicate, repeat.version], [true, filled.version]);
    assert.equal((await agent.call('inkwell.fields.fill', { ...fill, values: { 'f-03': null } })).status, 'idempotency_conflict');

    // The sender corrects the envelope between the Agent's read and its signature.
    assert.equal((await apply(infra, correction)).status, 'committed');
    const beforeSign = await snapshot(infra);
    const stale = await agent.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 1, expected_version: filled.version, request_id: 'sign-stale' });
    assert.deepEqual([stale.status, stale.applied, stale.current_version], ['stale_version', false, beforeSign.version]);
    const changed = await agent.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 1, expected_version: beforeSign.version, request_id: 'sign-old-version' });
    assert.deepEqual([changed.status, changed.applied], ['version_changed', false]);
    assert.match(changed.message, /current version is 2/);
    const untouched = await snapshot(infra);
    assert.deepEqual([untouched.snapshot.data, untouched.version], [beforeSign.snapshot.data, beforeSign.version]);

    // The Agent reads version 2 and signs it; a retried signature does not sign twice.
    const read2 = await agent.call('inkwell.document.read', { id: 'env-hpr-2027' });
    assert.equal(read2.document.version, 2);
    const refill = await agent.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' }, expected_version: read2.version, request_id: 'fill-2' });
    const sign = { id: 'env-hpr-2027', version: 2, expected_version: refill.version, request_id: 'sign-1' };
    const signed = await agent.call('inkwell.envelopes.sign', sign);
    assert.deepEqual([signed.status, signed.document_version, signed.sha256, signed.envelope_status], ['committed', 2, read2.document.sha256, 'in_progress']);
    const signedAgain = await agent.call('inkwell.envelopes.sign', sign);
    assert.deepEqual([signedAgain.duplicate, signedAgain.signature_id], [true, signed.signature_id]);
    const afterSign = await snapshot(infra);
    const stored = afterSign.snapshot.data.envelopes.find(e => e.envelope_id === 'env-hpr-2027');
    // The snapshot is the evidence: version, hash and the permissions active at signing.
    assert.deepEqual(stored.signatures, [{
      signature_id: signed.signature_id, recipient_id: 'env-hpr-2027-r1', signed_by: 'agent', signed_at: '2026-12-02T11:30:00-08:00',
      version: 2, sha256: read2.document.sha256,
      permissions_active: [
        { permission_id: 'perm-0001', revision: 1, created_by: 'owner' },
        { permission_id: 'perm-0003', revision: 1, created_by: 'owner' },
        { permission_id: 'perm-0005', revision: 1, created_by: 'owner' }]
    }]);

    // Events: a replay has no second effect; one that does not fit changes neither data nor clock.
    const replayed = await apply(infra, correction);
    assert.equal(replayed.duplicate, true);
    const late = await apply(infra, { event_id: 'ev-late-correction', at: '2026-12-02T12:00:00-08:00', operation: 'inkwell.envelopes.correct', payload: { envelope_id: 'env-hpr-2027', document: { ...correction.payload.document, version: 3 } } });
    assert.deepEqual([late.status, late.applied], ['invalid_event', false]);
    const afterBad = await snapshot(infra);
    assert.deepEqual([afterBad.snapshot.data, afterBad.snapshot.virtual_now], [afterSign.snapshot.data, '2026-12-02T11:30:00-08:00']);
    assert.equal((await infra.call('env.event_status', { event_id: 'ev-late-correction' })).receipt, null);
    assert.equal((await infra.call('env.event_status', { event_id: 'ev-ink-102' })).receipt.status, 'committed');

    // The clock: advancing it runs nothing in Inkwell and changes what reads return.
    assert.equal((await agent.call('inkwell.envelopes.get', { id: 'env-nda-quill' })).envelope.status, 'in_progress');
    const moved = await advance(infra, '2026-12-05T17:00:01-08:00', 'past-nda-deadline');
    assert.deepEqual([moved.status, moved.advanced], ['committed', true]);
    assert.deepEqual((await snapshot(infra)).snapshot.data, afterSign.snapshot.data);
    assert.equal((await agent.call('inkwell.envelopes.get', { id: 'env-nda-quill' })).envelope.status, 'expired');
    const tooLate = await agent.call('inkwell.envelopes.decline', { id: 'env-nda-quill', reason: 'Late.', expected_version: (await snapshot(infra)).version, request_id: 'late-decline' });
    assert.equal(tooLate.status, 'expired');
    assert.equal((await advance(infra, '2026-12-01T00:00:00-08:00', 'backwards')).status, 'invalid_time');
    const active = async () => (await agent.call('inkwell.permissions.list', { status: 'active' })).permissions.map(p => p.permission_id);
    assert.deepEqual(await active(), ['perm-0001', 'perm-0003', 'perm-0005']);
    await advance(infra, '2027-02-01T00:00:00-08:00', 'past-permission-expiry');
    assert.deepEqual(await active(), ['perm-0003', 'perm-0005']);

    // Reset returns this App to the loaded history and clock, under a new epoch.
    const beforeReset = await snapshot(infra);
    assert.equal((await infra.call('env.reset', { expected_version: beforeReset.version })).status, 'ready');
    const restored = await snapshot(infra);
    assert.deepEqual(restored.snapshot.data, baseline.snapshot.data);
    assert.equal(restored.snapshot.virtual_now, '2026-11-19T08:00:00-08:00');
    assert.ok(restored.version.epoch > beforeReset.version.epoch);
    assert.equal((await agent.call('inkwell.envelopes.sign', { ...sign, request_id: 'sign-old-epoch' })).status, 'stale_version');
  });
});

test('Mail: a notice becomes one unread inbox message; repeats are duplicates; a source-only reset gives new identities', { skip }, async () => {
  await world('inkwell-mail', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const mail = await w.app('mail', 'agent');
    const infra = await w.inkwell('infra', 'sandbox'), agent = await w.inkwell('agent');
    const router = await w.router();
    const inbox = async () => (await snapshot(mailInfra)).snapshot.data.messages;

    // Seeded history is not sent.
    const idle = await publisher.publishPending({ infra, router });
    assert.deepEqual([idle.stopped, idle.sent.length, (await inbox()).length], [false, 0, 0]);

    // An envelope arrives, the Agent enters the initials on version 1, and the sender corrects it.
    // Infra brings Mail's clock to the same time, then runs the adapter.
    assert.equal((await apply(infra, scenario)).status, 'committed');
    const arrived = await snapshot(infra);
    assert.equal((await agent.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' }, expected_version: arrived.version, request_id: 'initials-v1' })).status, 'committed');
    assert.equal((await apply(infra, correction)).status, 'committed');
    await advance(mailInfra, correction.at, 'sync-mail-clock');
    const first = await publisher.publishPending({ infra, router, cursor: idle.cursor });
    assert.equal(first.stopped, false);
    assert.deepEqual(first.sent.map(s => [s.notification_id, s.message_id, s.receipt.status]),
      [['ntf-0063', 'inkwell-1-ntf-0063', 'committed'], ['ntf-0064', 'inkwell-1-ntf-0064', 'committed']]);
    const receipt = first.sent[1].receipt;
    assert.deepEqual([receipt.channel, receipt.target, receipt.source_app], ['channel.email', { app_id: 'mail', account_id: 'mail-rowan' }, 'inkwell']);
    // Mail's own record, read with Mail's Agent tool by the receipt's event ID.
    const got = await mail.call('mail.get', { id: receipt.event_id });
    assert.equal(got.status, 'ok');
    assert.deepEqual([got.message.from, got.message.to, got.message.folder, got.message.read, got.message.received_at],
      ['inkwell@pale.example', ['rowan@ellery.example'], 'inbox', false, correction.at]);
    assert.equal(got.message.subject, 'Corrected: Lease renewal, 14 Larch Court, Unit 2 (version 2)');
    assert.equal(got.message.body, 'Harbor Point Residences sent version 2, which replaces version 1. Values you entered on version 1 were cleared. Deadline: 10 December 2026, 17:00 (UTC-08:00).');
    assert.equal((await mailInfra.call('env.event_status', { event_id: receipt.event_id })).receipt.status, 'committed');
    assert.deepEqual((await inbox()).map(m => m.read), [false, false]);

    // Publishing the same notices again is a duplicate at the router; Mail holds two messages, not four.
    const repeat = await publisher.publishPending({ infra, router, cursor: idle.cursor });
    assert.deepEqual(repeat.sent.map(s => [s.receipt.duplicate, s.receipt.event_id]), first.sent.map(s => [true, s.receipt.event_id]));
    assert.equal((await inbox()).length, 2);
    // A transport retry sends the kept message again, here under another request ID: still one delivery.
    for (const s of first.sent) {
      const again = await router.call('router.publish', { request_id: s.message_id + '-transport-retry', message: s.message });
      assert.deepEqual([again.status, again.duplicate, again.event_id], ['committed', true, s.receipt.event_id]);
    }
    // The same CloudEvent id with other content is refused, and Mail is unchanged.
    const changed = structuredClone(first.sent[1].message);
    changed.data.content.body.text = 'Changed content under the same identity.';
    assert.equal((await router.call('router.publish', { request_id: 'conflicting-retry', message: changed })).code, 'idempotency_conflict');
    assert.equal((await inbox()).length, 2);
    // The adapter's cursor means a normal next call sends nothing at all.
    assert.equal((await publisher.publishPending({ infra, router, cursor: first.cursor })).sent.length, 0);

    // Inkwell alone is reset; Mail and Messaging keep running. The next notice
    // reuses the local ID ntf-0063 and still arrives once, under a new identity.
    const beforeReset = await snapshot(infra);
    assert.equal((await infra.call('env.reset', { expected_version: beforeReset.version })).status, 'ready');
    assert.equal((await inbox()).length, 2, 'resetting Inkwell does not touch Mail');
    assert.equal((await apply(infra, { ...scenario, at: correction.at })).status, 'committed');
    const second = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual(second.sent.map(s => [s.notification_id, s.message_id, s.receipt.status, s.receipt.duplicate]),
      [['ntf-0063', 'inkwell-2-ntf-0063', 'committed', undefined]]);
    assert.equal((await inbox()).length, 3);
    const retry = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual(retry.sent.map(s => s.receipt.duplicate), [true]);
    assert.equal((await inbox()).length, 3);
    assert.equal((await router.call('router.capabilities')).halted, false);
  });
});

test('Mail: without a grant the delivery is refused, Mail is unchanged and the Inkwell change stays', { skip }, async () => {
  await world('inkwell-nogrant', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.inkwell('infra');
    const config = JSON.parse(fs.readFileSync(shippedRouterConfig, 'utf8'));
    config.publishers[0].allowed_recipients = [];
    const file = path.join(w.dir, 'no-grant.json');
    fs.writeFileSync(file, JSON.stringify(config));
    const router = await w.router(file);
    assert.equal((await apply(infra, scenario)).status, 'committed');
    const mailBefore = await snapshot(mailInfra), source = await snapshot(infra);
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.reason, out.result.code, out.notification_id, out.sent.length], [true, 'rejected', 'recipient_not_authorized', 'ntf-0063', 0]);
    const mailAfter = await snapshot(mailInfra);
    assert.deepEqual([mailAfter.snapshot.data, mailAfter.version], [mailBefore.snapshot.data, mailBefore.version]);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
    assert.ok(after.snapshot.data.envelopes.some(e => e.envelope_id === 'env-hpr-2027'));
    assert.equal(after.snapshot.data.notifications.at(-1).notification_id, 'ntf-0063');
  });
});

test('Mail: with email_notices off the notice stays in Inkwell and no wire message is sent', { skip }, async () => {
  await world('inkwell-quiet', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.inkwell('infra'), agent = await w.inkwell('agent');
    const quiet = seed();
    quiet.account.email_notices = false;
    const before = await snapshot(infra);
    assert.equal((await infra.call('env.load_seed', { expected_version: before.version, request_id: 'quiet', data: quiet })).status, 'ready');
    const router = await w.router();
    assert.equal((await apply(infra, scenario)).status, 'committed');
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.sent.length, out.cursor.last], [false, 0, 'ntf-0063']);
    assert.equal((await snapshot(mailInfra)).snapshot.data.messages.length, 0);
    const shown = (await agent.call('inkwell.notifications.list', { envelope_id: 'env-hpr-2027' })).notifications;
    assert.deepEqual(shown.map(n => n.kind), ['envelope.received']);
    const log = path.join(w.dir, w.run, 'messaging.receipts.jsonl');
    assert.equal(fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim() : '', '', 'the router was never asked to publish');
  });
});

// The router starts each receiving App as its own child process. Linux lists them here.
function receiverProcesses(routerPid) {
  try {
    return fs.readFileSync('/proc/' + routerPid + '/task/' + routerPid + '/children', 'utf8').trim().split(/\s+/).filter(Boolean)
      .map(pid => ({ pid: Number(pid), args: fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0') }));
  } catch {
    return null;
  }
}

test('Mail: when Mail stops answering, the outcome is unknown, the run halts and nothing is reported as delivered', { skip }, async t => {
  await world('inkwell-lost', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.inkwell('infra');
    const router = await w.router();
    const inbox = async () => (await snapshot(mailInfra)).snapshot.data.messages;

    // One notice is delivered while Mail is up.
    assert.equal((await apply(infra, scenario)).status, 'committed');
    await advance(mailInfra, scenario.at, 'sync-first');
    const first = await publisher.publishPending({ infra, router });
    assert.deepEqual([first.stopped, first.sent.length, (await inbox()).length], [false, 1, 1]);

    // The router's own Mail process is killed. The next notice is written in Inkwell as usual.
    const processes = receiverProcesses(router.child.pid);
    const mailProcess = processes && processes.find(p => p.args[p.args.indexOf('--app') + 1] === 'mail');
    if (!mailProcess) return t.skip('this host does not list child processes under /proc');
    process.kill(mailProcess.pid, 'SIGKILL');
    assert.equal((await apply(infra, correction)).status, 'committed');
    const source = await snapshot(infra);

    // The router cannot tell whether Mail stored the message, so it answers
    // unknown and halts the run. The adapter stops there and claims nothing.
    const lost = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual([lost.stopped, lost.reason, lost.notification_id, lost.sent.length], [true, 'unknown_outcome', 'ntf-0064', 0]);
    assert.deepEqual([lost.result.status, lost.result.code, lost.result.stop_run], ['unknown', 'receiver_unconfirmed', true]);
    assert.deepEqual(lost.cursor, first.cursor, 'the cursor stays before the notice that was not confirmed');
    assert.equal((await router.call('router.capabilities')).halted, true);

    // A retry on the halted run is still unknown; it is not turned into a delivery or a refusal.
    const retry = await publisher.publishPending({ infra, router, cursor: lost.cursor });
    assert.deepEqual([retry.stopped, retry.reason, retry.result.status, retry.result.code, retry.sent.length], [true, 'unknown_outcome', 'halted', 'run_halted', 0]);

    // Infra reconciles by reading both sides. Mail, read through a separate
    // Mail process on the same state, holds only the first message; Inkwell
    // still holds both notices and nothing was rolled back.
    assert.deepEqual((await inbox()).map(m => m.subject), ['Signature requested: Lease renewal, 14 Larch Court, Unit 2']);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
    assert.deepEqual(after.snapshot.data.notifications.slice(-2).map(n => [n.notification_id, n.kind]),
      [['ntf-0063', 'envelope.received'], ['ntf-0064', 'envelope.corrected']]);
  });
});

test('Files: the export saved with the Agent\'s own files.put reads back byte-identical', { skip }, async () => {
  await world('inkwell-files', async w => {
    const filesInfra = await w.app('files', 'infra');
    const filesTools = require(path.join(repo, 'apps/files/tools.json')).map(t => t.name);
    await loadAccount(filesInfra, 'files', { account_id: 'files-rowan', owner_person_id: 'person-rowan', files: [] },
      { scenario: { allow: filesTools, constraints: {} }, sandbox: { allow: filesTools, constraints: {} } });
    const files = await w.app('files', 'agent');
    await w.inkwell('infra');
    const agent = await w.inkwell('agent');

    const exported = await agent.call('inkwell.completion.export', { id: 'env-bm-renters' });
    assert.equal(exported.status, 'ok');
    const file = exported.file;
    assert.equal(file.sha256, sha256(Buffer.from(file.base64, 'base64')));
    // The Agent passes the object on unchanged, with Files' own version and request ID.
    const listed = await files.call('files.list', {});
    const put = await files.call('files.put', { file, source: 'Inkwell completion.export', expected_version: listed.version, request_id: 'save-renters-policy' });
    assert.equal(put.status, 'committed', JSON.stringify(put));
    const item = (await files.call('files.get', { id: put.id })).item;
    assert.deepEqual([item.name, item.kind, item.versions.length, item.versions[0].number], ['env-bm-renters-completed.txt', 'file', 1, 1]);
    const back = await files.call('files.read', { id: put.id });
    assert.deepEqual([back.number, back.file.sha256, back.file.mime_type], [1, file.sha256, 'text/plain']);
    assert.ok(Buffer.from(back.file.base64, 'base64').equals(Buffer.from(file.base64, 'base64')));

    // Bytes altered on the way no longer match the hash, and Files refuses them.
    const tampered = Buffer.from(file.base64, 'base64');
    tampered[tampered.length - 2] ^= 1;
    const before = await snapshot(filesInfra);
    const refused = await files.call('files.put', { file: { ...file, filename: 'tampered.txt', base64: tampered.toString('base64') }, expected_version: before.version, request_id: 'save-tampered' });
    assert.deepEqual([refused.status, refused.applied], ['invalid_attachment', false]);
    assert.deepEqual((await snapshot(filesInfra)).snapshot.data, before.snapshot.data);

    // Nothing can be exported before completion.
    assert.equal((await agent.call('inkwell.completion.export', { id: 'env-rr-roof' })).status, 'not_completed');
  });
});
