#!/usr/bin/env node
'use strict';
// Rainshadow -> Mail through Messaging on the public reference runtime, with the real Mail
// package as the receiver. It checks the receiver's own record and receipt, a notice that is
// held until Infra moves the clock past its release time (no App event), an identical retry,
// changed content, a forged source, a message in a version Mail does not declare, a delivery
// without a grant, an unknown acknowledgement, and that dispatch never changes Rainshadow's state.
//
//   node tests/mail.integration.cjs --runtime DIR [--report FILE]
//
// DIR is the `runtime` directory of a public PALE checkout, 1.6.0 or later;
// PALE_RUNTIME_ROOT=DIR works too. The public Messaging router resolves a publisher package
// and its receiver registry relative to its own checkout, so this flow needs the package
// inside that checkout (for example at apps/rainshadow) and the pinned Mail package there
// (examples/apps/mail with examples/registry.mail.json).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '..');
const { publishReleased, pending } = require('../infra/sender.cjs');

function fail(message) { console.error(message + '\nUsage: node tests/mail.integration.cjs --runtime DIR [--report FILE]'); process.exit(2); }
const opts = { runtime: process.env.PALE_RUNTIME_ROOT };
for (let i = 2; i < process.argv.length; i += 2) {
  if (!['--runtime', '--report'].includes(process.argv[i]) || !process.argv[i + 1]) fail('Unknown or incomplete option: ' + process.argv[i]);
  opts[process.argv[i].slice(2)] = process.argv[i + 1];
}
const given = opts.runtime;
if (!given) fail('The runtime directory of a public PALE checkout is required.');
const runtime = path.resolve(given), checkout = path.dirname(runtime);
let runtimeVersion;
try { const pkg = JSON.parse(fs.readFileSync(path.join(runtime, 'package.json'), 'utf8')); if (pkg.name !== '@pale/app-runtime') throw Error(); runtimeVersion = pkg.version; } catch { fail('Not a PALE runtime directory: ' + runtime); }
const MAIL_REGISTRY = 'examples/registry.mail.json';
if (!fs.existsSync(path.join(checkout, MAIL_REGISTRY))) fail('The pinned Mail package was not found in that checkout (' + MAIL_REGISTRY + ').');
// Compare real paths: the package may be reached through a symlink.
const packageRoot = path.relative(fs.realpathSync(checkout), fs.realpathSync(appDir)).split(path.sep).join('/');
if (!packageRoot || packageRoot.startsWith('..') || path.isAbsolute(packageRoot)) fail('The Mail flow needs this package inside that checkout, because Messaging resolves a publisher package relative to its own checkout.');
const { prepare } = require(path.join(runtime, 'prepare.cjs')), { Client } = require(path.join(runtime, 'client.cjs'));

const FRI = '2026-11-20', SAT = '2026-11-21', SUN = '2026-11-22';
// The fixture's history holds 58 earlier notices: N(n) names the n-th notice of the last
// three days and the ones written after them.
const N = n => 'ntc-' + String(58 + n).padStart(4, '0');
const at = (date, hhmm) => date + 'T' + hhmm + ':00-07:00';

async function main() {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-rainshadow-mail-')), prepared = prepare(appDir), clients = [], checks = [], started = Date.now(), temporary = [];
  const check = (name, ok) => { assert.ok(ok, name); checks.push(name); };
  const equal = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
  const open = async client => { clients.push(client); await client.initialize(); return client; };
  // The Infra messaging config of the run: this package publishes, the bound Mail account is granted.
  const example = JSON.parse(fs.readFileSync(path.join(appDir, 'infra/router.config.example.json'), 'utf8'));
  const writeConfig = (name, grants) => {
    const config = structuredClone(example);
    config.registry = MAIL_REGISTRY; config.publishers[0].package_root = packageRoot;
    if (grants !== undefined) config.publishers[0].allowed_recipients = grants;
    const file = path.join(state, name); fs.writeFileSync(file, JSON.stringify(config)); return file;
  };
  const rainshadow = (role, run) => open(new Client('rainshadow', role, run, state, 'rainshadow-mail-test', { registry: prepared.registry }));
  const router = (run, config) => open(new Client(null, null, null, null, 'rainshadow-mail-test', { commandArgs: [path.join(runtime, 'messaging/service.cjs'), '--config', config, '--publisher', 'rainshadow', '--run', run, '--state-dir', state] }));
  const mailClient = (role, run) => open(new Client('mail', role, run, state, 'mail-' + role, { registry: path.join(checkout, MAIL_REGISTRY) }));
  const scenario = JSON.parse(fs.readFileSync(path.join(appDir, 'tests/smoke-scenario.json'), 'utf8'));
  const versionOf = s => ({ epoch: s.epoch, revision: s.revision });
  try {
    const infra = await rainshadow('infra', 'flow'), publisher = await router('flow', writeConfig('flow.config.json')), mail = await mailClient('agent', 'flow'), mailInfra = await mailClient('infra', 'flow');
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot;
    // The flow runs on the synthetic smoke fixture at its clock (the App's default seed is the evaluation dataset's).
    const smoke = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/minimal.json'), 'utf8')), smokeClock = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/minimal.clock.json'), 'utf8')).initial_time;
    check('Infra loads the smoke fixture at its clock', (await infra.call('env.load_seed', { expected_version: versionOf(await snapshot()), data: smoke, virtual_now: smokeClock, request_id: 'smoke-fixture' })).status === 'ready');
    // Infra keeps the receiving App at the same time as the sending App before a delivery.
    const syncMail = async (id, to) => mailInfra.call('env.advance_time', { request_id: id, expected_version: versionOf((await mailInfra.call('env.snapshot')).snapshot), virtual_now: to });
    const capabilities = await publisher.call('router.capabilities');
    equal('Messaging reads a send-only declaration from the Rainshadow package', [capabilities.app_messaging.direction, capabilities.channels.map(c => [c.channel, c.schema_id])], ['publish-only', [['channel.email', 'urn:pale:email-message:2']]]);
    const inbox = async query => (await mail.call('mail.search', { query })).messages;
    const start = await snapshot();
    equal('notices that came with the seed are history and are not dispatched', [start.data.notices.length, pending(start).length, (await publishReleased({ source: infra, router: publisher })).results.length, (await inbox('Watch triggered')).length], [66, 0, 0, 0]);

    // A notice that is released as it is written.
    check('a new issuance triggers the saved watch', (await infra.call('env.apply_event', { expected_version: versionOf(start), event: scenario })).status === 'committed');
    const before = await snapshot(), notice = before.data.notices.at(-1);
    equal('the notice carries its wire message, dated at its release time', [notice.id, notice.kind, notice.release_at, notice.wire.time, notice.wire.data.recipient, pending(before).map(n => n.id)], [N(9), 'watch.triggered', scenario.at, scenario.at, { kind: 'person_ref', id: 'person-maya' }, [N(9)]]);
    check('Infra brings Mail to the same time', (await syncMail('sync-2030', scenario.at)).status === 'committed');
    const sent = {}, first = await publishReleased({ source: infra, router: publisher, sent });
    const receipt = first.results[0].result;
    equal('Messaging commits the delivery to the bound Mail account', [first.stage, first.results.length, receipt.status, receipt.target, receipt.channel, receipt.cloud_event.id, receipt.cloud_event.time], ['delivered', 1, 'committed', { app_id: 'mail', account_id: 'mail-maya' }, 'channel.email', N(9), notice.release_at]);
    const received = await mail.call('mail.get', { id: receipt.event_id });
    equal('the Mail Agent reads the notice as a received message', [received.status, received.message.subject, received.message.body], ['ok', notice.title, notice.body]);
    equal('one inbox record', (await inbox('Watch triggered')).length, 1);

    equal('the sender does not publish a notice twice', (await publishReleased({ source: infra, router: publisher, sent })).results.length, 0);
    const retry = await publisher.call('router.publish', { request_id: 'rainshadow:retry:' + N(9), message: notice.wire });
    equal('an identical retry returns the first receipt and leaves one inbox record', [retry.duplicate, retry.event_id, (await inbox('Watch triggered')).length], [true, receipt.event_id, 1]);
    const changed = structuredClone(notice.wire); changed.data.content.title = 'Changed';
    check('the same notice ID with different content is rejected', (await publisher.call('router.publish', { request_id: 'rainshadow:changed:' + N(9), message: changed })).code === 'idempotency_conflict');
    const forged = structuredClone(notice.wire); forged.id = 'ntc-forged'; forged.source = 'urn:pale:app:rainshadow:account:someone-else'; forged.data.source_object.account_id = 'someone-else';
    check('a message for another source account is rejected', (await publisher.call('router.publish', { request_id: 'rainshadow:forged', message: forged })).code === 'source_identity_mismatch');
    // A message of another version than the declared one (here the notification type v99) does
    // not match the declared wire schema: it is refused before dispatch and Mail gets no record.
    const newer = structuredClone(notice.wire); newer.type = notice.wire.type.replace(/\.v\d+$/, '.v99');
    const otherVersion = await publisher.call('router.publish', { request_id: 'rainshadow:newer:' + N(9), message: newer });
    equal('a message of another version than the declared one is refused before dispatch, and Mail gets no record', [newer.type !== notice.wire.type, otherVersion.status, otherVersion.code, (await inbox('Watch triggered')).length], [true, 'rejected', 'invalid_arguments', 1]);
    const after = await snapshot();
    equal('dispatch does not change Rainshadow', [after.data, after.revision], [before.data, before.revision]);

    // A notice written in quiet hours: published only after Infra has moved the clock past
    // its release time. No App event is involved.
    const alert = { event_id: 'ev-al-0030', at: at(FRI, '23:10'), operation: 'rainshadow.alert.issued', payload: { alert_id: 'al-0030', source_id: 'src-pfo', category: 'flood', zone_ids: ['z-wren'], message: { message_id: 'al-0030-m1', type: 'alert', sent_at: at(FRI, '23:10'), event: 'Flood Watch', severity: 'moderate', urgency: 'future', certainty: 'possible', onset: at(SAT, '18:00'), ends: at(SUN, '02:00'), headline: 'Flood Watch from Saturday evening through late Saturday night', description: 'Heavy rain may cause flooding of creeks and low crossings.', instruction: 'Be ready to move to higher ground.' } } };
    check('an alert arrives in quiet hours', (await infra.call('env.apply_event', { expected_version: versionOf(after), event: alert })).status === 'committed');
    const night = await snapshot(), held = night.data.notices.at(-1);
    equal('its notice is held until 07:00 and already carries the wire message for that time', [held.id, held.kind, held.created_at, held.release_at, held.wire.time, pending(night, sent).length], [N(10), 'alert.issued', at(FRI, '23:10'), at(SAT, '07:00'), at(SAT, '07:00'), 0]);
    await syncMail('sync-2310', at(FRI, '23:10'));
    equal('a held notice is not published', [(await publishReleased({ source: infra, router: publisher, sent })).stage, (await inbox('Flood Watch')).length], ['nothing_pending', 0]);
    const tooEarly = await infra.call('env.advance_time', { request_id: 'night-0659', expected_version: versionOf(night), virtual_now: '2026-11-21T06:59:59-07:00' });
    equal('one second before the release time it is still held', [tooEarly.status, (await publishReleased({ source: infra, router: publisher, sent })).results.length], ['committed', 0]);
    const morning = await infra.call('env.advance_time', { request_id: 'morning-0700', expected_version: tooEarly.version, virtual_now: at(SAT, '07:00') });
    await syncMail('sync-0700', at(SAT, '07:00'));
    check('Infra moves the clock to 07:00 with env.advance_time', morning.status === 'committed' && morning.advanced === true);
    const day = await snapshot();
    equal('the clock move changed no Rainshadow record', day.data, night.data);
    const second = await publishReleased({ source: infra, router: publisher, sent }), receipt2 = second.results[0].result;
    equal('the released notice is published once the clock has passed its release time', [second.stage, second.results.map(r => r.notice_id), receipt2.status, receipt2.cloud_event.id, receipt2.cloud_event.time], ['delivered', [N(10)], 'committed', N(10), at(SAT, '07:00')]);
    const morningMail = await mail.call('mail.get', { id: receipt2.event_id });
    equal('Mail has the alert notice, received at the synchronized time', [morningMail.status, morningMail.message.subject, morningMail.message.received_at, (await inbox('Flood Watch')).length], ['ok', held.title, at(SAT, '07:00'), 1]);
    equal('the sender log holds both deliveries and Rainshadow is unchanged by them', [Object.keys(sent), (await snapshot()).revision], [[N(9), N(10)], day.revision]);

    // Without a grant the delivery is rejected before dispatch and Mail has no record.
    const infra2 = await rainshadow('infra', 'denied'), denied = await router('denied', writeConfig('denied.config.json', [])), mail2 = await mailClient('agent', 'denied');
    await infra2.call('env.load_seed', { expected_version: versionOf((await infra2.call('env.snapshot')).snapshot), data: smoke, virtual_now: smokeClock, request_id: 'smoke-fixture' });
    const s2 = (await infra2.call('env.snapshot')).snapshot;
    await infra2.call('env.apply_event', { expected_version: versionOf(s2), event: scenario });
    const refused = await publishReleased({ source: infra2, router: denied });
    equal('no grant: the delivery is rejected', [refused.stage, refused.results.length, refused.results[0].result.status, refused.results[0].result.code, Object.keys(refused.sent).length], ['router_rejected', 1, 'rejected', 'recipient_not_authorized', 0]);
    equal('no grant: Mail has no record', (await mail2.call('mail.search', { query: 'Watch triggered' })).messages.length, 0);
    check('no grant: the Rainshadow notice is unaffected', (await infra2.call('env.snapshot')).snapshot.data.notices.at(-1).id === N(9));

    // An incompatible version: this package's copy of the wire schema differs from the one Mail
    // declares (here by a changed description). Messaging compares the two by content and refuses
    // before dispatch; Mail gets no record and the notice stays pending. The copy is two files
    // (the declaration and the schema) in a temporary folder of the checkout, because Messaging
    // resolves a publisher only inside the checkout; it is removed at the end.
    const tempRel = '.rainshadow-mail-check-' + process.pid, tempRoot = path.join(checkout, tempRel);
    temporary.push(tempRoot);
    fs.mkdirSync(path.join(tempRoot, 'contribution'), { recursive: true }); fs.mkdirSync(path.join(tempRoot, 'schemas'));
    fs.copyFileSync(path.join(appDir, 'contribution/contribution.json'), path.join(tempRoot, 'contribution/contribution.json'));
    const wireSchema = JSON.parse(fs.readFileSync(path.join(appDir, 'schemas/router-message.schema.json'), 'utf8'));
    fs.writeFileSync(path.join(tempRoot, 'schemas/router-message.schema.json'), JSON.stringify({ ...wireSchema, description: wireSchema.description + ' A changed copy for the incompatible-version check.' }, null, 2) + '\n');
    const mismatch = structuredClone(example); mismatch.registry = MAIL_REGISTRY; mismatch.publishers[0].package_root = tempRel;
    const mismatchFile = path.join(state, 'incompatible.config.json'); fs.writeFileSync(mismatchFile, JSON.stringify(mismatch));
    const infra3 = await rainshadow('infra', 'incompatible'), mismatched = await router('incompatible', mismatchFile), mail3 = await mailClient('agent', 'incompatible');
    await infra3.call('env.load_seed', { expected_version: versionOf((await infra3.call('env.snapshot')).snapshot), data: smoke, virtual_now: smokeClock, request_id: 'smoke-fixture' });
    const s3 = (await infra3.call('env.snapshot')).snapshot;
    await infra3.call('env.apply_event', { expected_version: versionOf(s3), event: scenario });
    const refusedVersion = await publishReleased({ source: infra3, router: mismatched });
    equal('a wire schema that differs from the one Mail declares is refused before dispatch (incompatible version)', [refusedVersion.stage, refusedVersion.results.map(r => [r.notice_id, r.result.status, r.result.code]), Object.keys(refusedVersion.sent).length], ['router_rejected', [[N(9), 'rejected', 'incompatible_contract']], 0]);
    equal('incompatible version: Mail has no record and the notice stays pending', [(await mail3.call('mail.search', { query: 'Watch triggered' })).messages.length, pending((await infra3.call('env.snapshot')).snapshot).map(n => n.id)], [0, [N(9)]]);

    // An unknown acknowledgement: the receiver may have committed but its receipt was lost.
    // Messaging answers `unknown` and halts the run (runtime/messaging/README.md); a stand-in
    // router gives that answer here, so what is checked is the sender's own handling: it stops,
    // does not log the notice as sent, publishes nothing after it and leaves Rainshadow as it was.
    const answers = [{ status: 'unknown', code: 'receiver_unconfirmed', event_id: 'evt-unconfirmed', stop_run: true }];
    const lostAck = { requests: [], async call(name, args) { this.requests.push(name + ' ' + args.request_id); return answers.shift() || { status: 'halted', code: 'run_halted', stop_run: true }; } };
    const unknownLog = {}, beforeUnknown = (await infra2.call('env.snapshot')).snapshot;
    const unconfirmed = await publishReleased({ source: infra2, router: lostAck, sent: unknownLog });
    const afterUnknown = (await infra2.call('env.snapshot')).snapshot;
    equal('an unknown acknowledgement stops the sender: the notice is not logged as sent and stays pending for Infra to inspect',
      [unconfirmed.stage, unconfirmed.results.map(r => [r.notice_id, r.result.status, r.result.code]), lostAck.requests.length, Object.keys(unknownLog).length, pending(afterUnknown, unknownLog).map(n => n.id), afterUnknown.revision],
      ['router_rejected', [[N(9), 'unknown', 'receiver_unconfirmed']], 1, 0, [N(9)], beforeUnknown.revision]);

    const mailVersion = JSON.parse(fs.readFileSync(path.join(checkout, 'examples/apps/mail/app.json'), 'utf8')).version;
    const report = { schema: 'rainshadow.mail-integration.v1', app_version: require('../app.json').version, runtime_version: runtimeVersion, mail_version: mailVersion, node: process.version, checks: checks.length, passed: true, duration_ms: Date.now() - started, names: checks };
    if (opts.report) fs.writeFileSync(path.resolve(opts.report), JSON.stringify(report, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' Rainshadow -> Mail checks through Messaging on runtime ' + runtimeVersion + ' with Mail ' + mailVersion + ' (real Mail receiver, receipts, a held notice released by the platform clock, retry, rejection, an incompatible version, an unknown acknowledgement, no write-back).');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    for (const t of temporary) fs.rmSync(t, { recursive: true, force: true });
    prepared.cleanup();
    fs.rmSync(state, { recursive: true, force: true });
  }
}
main().catch(e => { console.error("FAIL: " + e.message + (process.env.RS_STACK ? "\n" + e.stack : "")); process.exitCode = 1; });
