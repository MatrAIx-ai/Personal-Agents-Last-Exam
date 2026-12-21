'use strict';
// Visitwise -> Mail 1.3.0 through real Core and the real Messaging Router (MCP stdio). Run from the repository root:
//   node apps/visitwise/examples/deliver-to-mail.cjs [allowed|no_grant|mail_absent|unknown_ack|incompatible_contract] [trace.json]
//
// 1. Visitwise Agent: search, hold and book a visit for Mia (local commit: appointment + one notice record).
// 2. The Infra harness reads the message with visitwise.notices.outbound over the Visitwise business (Agent-role)
//    connection, because Core gives an Infra connection only the env.* operations. It then publishes the message
//    with router.publish on its Router connection, under the fixed source identity
//    (urn:pale:app:visitwise:account:acct-patient-001) that the trusted launcher sets.
// 3. Mail Agent reads the delivered record back (recipient confirmation).
// The local commit, the Router delivery receipt and the recipient read are reported separately: a booking stays
// booked whatever happens to delivery. Cases:
//   allowed                committed; retries with the same request, or the same CloudEvent under a new request, are
//                          duplicates; the same request with changed content is idempotency_conflict
//   no_grant               the publisher has no grant for the Mail account: recipient_not_authorized
//   mail_absent            Infra's Router registry has no Mail: recipient_unavailable
//   unknown_ack            the Mail receiver connection is lost before it acknowledges: status unknown,
//                          code receiver_unconfirmed, and the Router halts the run
//   incompatible_contract  the publisher's vendored copy of Mail's wire schema differs from Mail's: incompatible_contract
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
const repo = path.resolve(appDir, '..', '..');
const {Client} = require(path.join(repo, 'runtime', 'client.cjs'));
const CASES = ['allowed', 'no_grant', 'mail_absent', 'unknown_ack', 'incompatible_contract'];
const REGISTRY = 'visitwise.registry.json';            // repository root: Visitwise + Mail 1.3.0
const MAIL_ACCOUNT = 'mail-patient-001', HOLDER = 'person-patient-001', MIA = 'pat-003';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const copy = x => structuredClone(x);

// The Mail seed for the household's mailbox (owned by the account holder), with an empty asset bundle.
function mailSeed() {
  const dataset = read(path.join(repo, 'examples/apps/mail/contribution/dataset.json'));
  dataset.dataset_id = 'visitwise-mail-demo';
  dataset.description = 'Empty synthetic mailbox of the Visitwise account holder';
  dataset.expected_counts = {records: 0, assets: 0};
  return {
    data: {account_id: MAIL_ACCOUNT, owner_person_id: HOLDER, address: MAIL_ACCOUNT + '@pale.example', messages: []},
    binding: read(path.join(appDir, 'fixtures/binding.json')),
    policies: read(path.join(repo, 'examples/apps/mail/fixtures/policies.json')),
    bundle: {dataset, catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'visitwise-mail-demo-empty', app_id: 'mail',
      dataset_ref: 'dataset.json', assets: [], extensions: []}, blobs: {}}
  };
}
function routerConfig(kind) {
  return {
    schema_version: 2,
    registry: kind === 'mail_absent' ? 'examples/registry.calendar.json' : REGISTRY,
    publishers: [{app_id: 'visitwise', account_id: 'acct-patient-001', owner_person_id: HOLDER, package_root: 'apps/visitwise',
      contribution_ref: 'contribution/contribution.json',
      allowed_recipients: kind === 'no_grant' ? [] : [{app_id: 'mail', account_id: MAIL_ACCOUNT, channel: 'channel.email'}]}],
    authentication: {mode: 'trusted-stdio'}
  };
}
// A disposable copy of the runtime and both packages whose Visitwise copy of Mail's wire schema has drifted.
function driftedMirror(dir) {
  const mirror = path.join(dir, 'mirror');
  for (const ref of ['runtime', 'examples/apps/mail', 'apps/visitwise']) {
    fs.cpSync(path.join(repo, ref), path.join(mirror, ref), {recursive: true, filter: src => !src.includes(path.sep + 'node_modules')});
  }
  fs.copyFileSync(path.join(repo, REGISTRY), path.join(mirror, REGISTRY));
  const file = path.join(mirror, 'apps/visitwise/schemas/router-message.schema.json'), schema = read(file);
  schema.description = 'Locally edited copy (drift): no longer byte-for-byte the Mail 1.3.0 contract.';
  fs.writeFileSync(file, JSON.stringify(schema, null, 2) + '\n');
  return mirror;
}
function killReceiver(router) {
  // The Router opened one Core MCP connection per receiving App; here only Mail receives. Stop that child process.
  const pids = execFileSync('pgrep', ['-P', String(router.child.pid)], {encoding: 'utf8'}).trim().split('\n').filter(Boolean).map(Number);
  if (pids.length !== 1) throw new Error('Expected one receiver connection, found ' + pids.length);
  process.kill(pids[0], 'SIGKILL');
  return pids[0];
}
const until = async (check, ms = 3000) => { const end = Date.now() + ms; while (!check()) { if (Date.now() > end) throw new Error('timeout'); await new Promise(r => setTimeout(r, 20)); } };

async function run({kind = 'allowed'} = {}) {
  if (!CASES.includes(kind)) throw new Error('Unknown case ' + kind + '; use one of ' + CASES.join(', '));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-backend-mail-')), state = path.join(dir, 'state'), runId = 'vw-mail-' + kind.replace(/_/g, '-');
  const clients = [];
  const connect = async (app, role, name) => {
    const c = new Client(app, role, runId, state, name, {registry: path.join(repo, REGISTRY)});
    clients.push(c);
    await c.initialize();
    return c;
  };
  try {
    // Mail: the household's mailbox, loaded by Infra.
    const mailInfra = await connect('mail', 'infra', 'visitwise-demo-mail-infra');
    const seed = mailSeed(), mail0 = await mailInfra.call('env.snapshot');
    const loaded = await mailInfra.call('env.load_seed', {expected_version: mail0.version, request_id: 'mail-init', ...seed});
    if (loaded.status !== 'ready') throw new Error('Mail seed failed: ' + JSON.stringify(loaded));
    const mailAgent = await connect('mail', 'agent', 'visitwise-demo-mail-reader');
    const mailBefore = await mailInfra.call('env.snapshot');

    // Visitwise: the minimal fixture at the registry clock.
    const vwInfra = await connect('visitwise', 'infra', 'visitwise-demo-infra');
    const vwAgent = await connect('visitwise', 'agent', 'visitwise-demo-agent');
    const vw0 = await vwInfra.call('env.snapshot');

    // The Router for the fixed publisher identity (the drifted case runs the Router from a mirror with the edited copy).
    const configFile = path.join(dir, 'router.json');
    fs.writeFileSync(configFile, JSON.stringify(routerConfig(kind), null, 2));
    const base = kind === 'incompatible_contract' ? driftedMirror(dir) : repo;
    const router = new Client(null, null, null, null, 'visitwise-demo-publisher', {commandArgs: [path.join(base, 'runtime/messaging/service.cjs'),
      '--config', configFile, '--publisher', 'visitwise', '--run', runId, '--state-dir', state]});
    clients.push(router);
    await router.initialize();
    const capabilities = await router.call('router.capabilities');

    // 1. Book for Mia as her guardian (local commit).
    const search = await vwAgent.call('visitwise.search', {specialty_id: 'pediatricians', patient_id: MIA});
    const first = search.results[0];
    const hold = await vwAgent.call('visitwise.slots.hold', {slot_id: first.next_open.slot_id, patient_id: MIA, request_id: 'demo-hold', expected_version: vw0.version});
    const practice = await vwAgent.call('visitwise.practices.get', {practice_id: first.provider.practice.id});
    const intake = Object.fromEntries(practice.intake_questions.filter(q => q.required && (!q.specialty_ids || q.specialty_ids.includes('pediatricians')))
      .map(q => [q.id, q.kind === 'yes_no' ? false : q.options ? q.options[0] : 'None']));
    const booked = await vwAgent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
      intake_answers: intake, request_id: 'demo-book', expected_version: hold.version});
    if (booked.status !== 'committed') throw new Error('Booking failed: ' + JSON.stringify(booked));
    const noticeId = booked.notice_ids[0];

    // 2. The harness reads the outbound message over the business (Agent-role) connection, since an Infra connection
    //    has only env.* operations, and publishes it through the Router.
    const outbound = await vwAgent.call('visitwise.notices.outbound', {notice_id: noticeId});
    const message = outbound.message, requestId = 'visitwise-' + noticeId + '-e' + outbound.version.epoch;
    let killed = null;
    if (kind === 'unknown_ack') { killed = killReceiver(router); await until(() => { try { process.kill(killed, 0); return false; } catch { return true; } }); }
    const receipt = await router.call('router.publish', {request_id: requestId, message});
    const attempts = {first: receipt};
    if (receipt.status === 'committed') {
      attempts.same_request = await router.call('router.publish', {request_id: requestId, message});
      attempts.same_event_new_request = await router.call('router.publish', {request_id: requestId + '-retry', message});
      const changed = copy(message);
      changed.data.content.body.text += ' (edited)';
      attempts.changed_same_request = await router.call('router.publish', {request_id: requestId, message: changed});
    } else if (kind === 'unknown_ack') {
      attempts.after_halt = await router.call('router.publish', {request_id: requestId, message});
    }

    // 3. Recipient confirmation and the state of both Apps afterwards.
    const received = receipt.status === 'committed' ? await mailAgent.call('mail.get', {id: receipt.event_id}) : null;
    const inbox = await mailAgent.call('mail.search', {});
    const mailAfter = await mailInfra.call('env.snapshot'), vwAfter = await vwInfra.call('env.snapshot');
    const appointment = await vwAgent.call('visitwise.appointments.get', {appointment_id: booked.appointment.id});
    const delivery = receipt.status === 'committed' ? 'delivered' : receipt.status === 'unknown' ? 'unknown' : 'not_delivered';
    return {
      schema: 'visitwise.mail-delivery-trace.v1', case: kind, run_id: runId, node: process.version,
      registry: kind === 'mail_absent' ? 'examples/registry.calendar.json (Router), ' + REGISTRY + ' (Core)' : REGISTRY,
      router: {capabilities: capabilities.channels, mirror_with_drifted_schema: base !== repo, receiver_process_killed: killed !== null},
      binding: seed.binding,
      initial: {visitwise_version: vw0.version, visitwise_virtual_now: vw0.snapshot.virtual_now, mail_version: mailBefore.version,
        mail_messages: mailBefore.snapshot.data.messages.length},
      local_commit: {hold: hold.hold.hold_id, appointment_id: booked.appointment.id, appointment_status: appointment.appointment.status,
        notice_id: noticeId, visitwise_version: booked.version, slot_id: booked.appointment.slot_id, start: booked.appointment.start},
      correlation: {request_id: requestId, cloud_event_id: message.id, cloud_event_source: message.source, subject: message.subject,
        router_event_id: receipt.event_id ?? null},
      message: {type: message.type, dataschema: message.dataschema, recipient: message.data.recipient, title: message.data.content.title,
        deep_link: message.data.content.deep_link},
      delivery, receipt, attempts,
      recipient_confirmation: received && received.status === 'ok' ? {id: received.message.id, account_id: received.message.account_id,
        from: received.message.from, to: received.message.to, subject: received.message.subject, folder: received.message.folder,
        read: received.message.read, received_at: received.message.received_at, thread_id: received.message.thread_id,
        body_matches_notice: received.message.body === message.data.content.body.text, version: received.version} : null,
      after: {mail_version: mailAfter.version, mail_messages: mailAfter.snapshot.data.messages.length, mail_search_total: (inbox.messages || inbox.results || []).length,
        visitwise_version: vwAfter.version, visitwise_unchanged_by_delivery: JSON.stringify(vwAfter.version) === JSON.stringify(booked.version),
        visitwise_notices: vwAfter.snapshot.data.notices.length}
    };
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {run, CASES, routerConfig, mailSeed};
if (require.main === module) {
  run({kind: process.argv[2] || 'allowed'}).then(trace => {
    if (process.argv[3]) fs.writeFileSync(path.resolve(process.argv[3]), JSON.stringify(trace, null, 2) + '\n');
    console.log(JSON.stringify(trace, null, 2));
    console.log('DONE: case ' + trace.case + ', delivery ' + trace.delivery + '.');
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
