'use strict';
// Morselog -> Mail 1.3.0 through real Core and the real Messaging Router (MCP stdio). Run from the repository root:
//   node apps/morselog/examples/deliver-to-mail.cjs [share|proposal|no_grant|mail_absent|incompatible_contract|unknown_ack] [trace.json]
//
// 1. Morselog Agent changes a share (local commit: the share and one notice record).
// 2. The host reads the message with morselog.notices.outbound over the business (Agent) connection, because an Infra
//    connection has only env.* operations, and publishes it with router.publish on its Router connection, under the
//    fixed source identity urn:pale:app:morselog:account:acct-maya.
// 3. Mail's Agent reads the delivered record back.
// The local commit, the Router's receipt and the recipient's record are reported separately: a share stays as committed
// whatever happens to delivery. Cases:
//   share                  Ana Rivera's mailbox: the invitation, a changed scope and the end of access are each delivered once
//                          (her acceptance in between sends nothing). A retry of the first with the same request, or the same
//                          event under a new request, is a duplicate; changed content under the same request is refused
//   proposal               Maya Chen's own mailbox: the target change Ana proposes is delivered once
//   no_grant               the publisher has no grant for the Mail account: recipient_not_authorized
//   mail_absent            the Router's registry has no Mail: recipient_unavailable
//   incompatible_contract  the package's copy of Mail's wire schema has drifted: incompatible_contract
//   unknown_ack            the Mail connection is lost before it acknowledges: status unknown, and the Router halts the run
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
const repo = path.resolve(appDir, '..', '..');
const {Client} = require(path.join(repo, 'runtime', 'client.cjs'));
const CASES = ['share', 'proposal', 'no_grant', 'mail_absent', 'incompatible_contract', 'unknown_ack'];
const REGISTRY = 'morselog.registry.json';             // repository root: Morselog + Mail 1.3.0
const OWNER = 'person-maya', ACCOUNT = 'acct-maya', ANA = 'person-dietitian-rivera';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function expect(result, status, what) {
  if (result.status !== status) throw new Error(what + ': ' + JSON.stringify(result).slice(0, 400));
  return result;
}

// An empty mailbox of one person, with an empty asset bundle.
function mailbox(personId) {
  const dataset = read(path.join(repo, 'examples/apps/mail/contribution/dataset.json')), account_id = 'mail-' + personId.replace(/^person-/, '');
  Object.assign(dataset, {dataset_id: 'morselog-mail-demo', description: 'Empty synthetic mailbox', expected_counts: {records: 0, assets: 0}});
  return {
    data: {account_id, owner_person_id: personId, address: account_id + '@pale.example', messages: []},
    binding: {people: read(path.join(appDir, 'fixtures/binding.json')).people, accounts: [{app_id: 'mail', account_id, owner_person_id: personId}], objects: {}},
    policies: read(path.join(repo, 'examples/apps/mail/fixtures/policies.json')),
    bundle: {dataset, catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'morselog-mail-demo-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: []}, blobs: {}}
  };
}
const routerConfig = (kind, mailAccount) => ({
  schema_version: 2, registry: kind === 'mail_absent' ? 'examples/registry.calendar.json' : REGISTRY,
  publishers: [{app_id: 'morselog', account_id: ACCOUNT, owner_person_id: OWNER, package_root: 'apps/morselog', contribution_ref: 'contribution/contribution.json',
    allowed_recipients: kind === 'no_grant' ? [] : [{app_id: 'mail', account_id: mailAccount, channel: 'channel.email'}]}],
  authentication: {mode: 'trusted-stdio'}
});
// A disposable copy of the runtime and both packages whose Morselog copy of Mail's wire schema has drifted.
function driftedCopy(dir) {
  const root = path.join(dir, 'drifted');
  for (const ref of ['runtime', 'examples/apps/mail', 'apps/morselog']) {
    fs.cpSync(path.join(repo, ref), path.join(root, ref), {recursive: true, filter: src => !['node_modules', 'evidence'].includes(path.basename(src))});
  }
  fs.copyFileSync(path.join(repo, REGISTRY), path.join(root, REGISTRY));
  const file = path.join(root, 'apps/morselog/schemas/router-message.schema.json');
  fs.writeFileSync(file, JSON.stringify({...read(file), description: 'An edited copy, no longer the Mail 1.3.0 contract.'}, null, 2) + '\n');
  return root;
}
// The Router keeps one Core connection per receiving App; here that is Mail alone. Stop it and wait until it is gone.
async function loseReceiver(router) {
  const pids = execFileSync('pgrep', ['-P', String(router.child.pid)], {encoding: 'utf8'}).trim().split('\n').map(Number);
  if (pids.length !== 1) throw new Error('Expected one receiver connection, found ' + pids.length);
  process.kill(pids[0], 'SIGKILL');
  for (let i = 0; i < 150; i++) {
    try { process.kill(pids[0], 0); } catch { return; }
    await new Promise(r => setTimeout(r, 20));
  }
  throw new Error('The receiver did not stop');
}

async function run({kind = 'share'} = {}) {
  if (!CASES.includes(kind)) throw new Error('Unknown case ' + kind + '; use one of ' + CASES.join(', '));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-mail-')), state = path.join(dir, 'state'), runId = 'ml-mail-' + kind.replace(/_/g, '-'), clients = [];
  const connect = async (app, role) => {
    const c = new Client(app, role, runId, state, 'morselog-mail-demo-' + app + '-' + role, {registry: path.join(repo, REGISTRY), ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})});
    clients.push(c);
    await c.initialize();
    return c;
  };
  try {
    const box = mailbox(kind === 'proposal' ? OWNER : ANA);
    const mailInfra = await connect('mail', 'infra'), mailAgent = await connect('mail', 'agent'), infra = await connect('morselog', 'infra'), agent = await connect('morselog', 'agent');
    const snapshot = c => c.call('env.snapshot');
    const virtual_now = read(path.join(appDir, 'fixtures/clock.json')).initial_time;
    expect(await mailInfra.call('env.load_seed', {expected_version: (await snapshot(mailInfra)).version, request_id: 'mail-init', ...box, virtual_now}), 'ready', 'Mail seed');
    expect(await infra.call('env.load_seed', {expected_version: (await snapshot(infra)).version, request_id: 'morselog-init', data: read(path.join(appDir, 'fixtures/minimal.json')),
      binding: read(path.join(appDir, 'fixtures/binding.json')), policies: read(path.join(appDir, 'fixtures/policies.json')), virtual_now}), 'ready', 'Morselog seed');
    const initial = {morselog: (await snapshot(infra)).version, mail: (await snapshot(mailInfra)).version, virtual_now};

    const configFile = path.join(dir, 'router.json'), root = kind === 'incompatible_contract' ? driftedCopy(dir) : repo;
    fs.writeFileSync(configFile, JSON.stringify(routerConfig(kind, box.data.account_id), null, 2));
    const router = new Client(null, null, null, null, 'morselog-mail-demo-publisher', {commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', configFile, '--publisher', 'morselog', '--run', runId, '--state-dir', state]});
    clients.push(router);
    await router.initialize();

    let step = 0;
    const write = async (name, args) => expect(await agent.call('morselog.' + name, {...args, request_id: 'demo-' + ++step, expected_version: (await snapshot(infra)).version}), 'committed', name);
    const event = async (operation, payload, at) => expect(await infra.call('env.apply_event', {expected_version: (await snapshot(infra)).version,
      event: {event_id: 'evt-demo-' + ++step, at, operation: 'morselog.' + operation, payload}}), 'committed', operation);
    const outbound = async noticeId => (await agent.call('morselog.notices.outbound', noticeId ? {notice_id: noticeId} : {})).messages.at(-1);
    // Publishes one notice and reads the recipient's copy. Core keeps a clock per App, so the host first brings Mail to
    // the time Morselog wrote the notice (docs/runtime-time.md).
    async function deliver(noticeId) {
      const {notice_id, kind: change, message} = await outbound(noticeId), before = await snapshot(infra), mail = await snapshot(mailInfra);
      if (Date.parse(before.snapshot.virtual_now) > Date.parse(mail.snapshot.virtual_now)) {
        expect(await mailInfra.call('env.advance_time', {expected_version: mail.version, request_id: 'clock-' + notice_id, virtual_now: before.snapshot.virtual_now}), 'committed', 'Mail clock');
      }
      const request_id = 'morselog-' + notice_id + '-e' + before.version.epoch, receipt = await router.call('router.publish', {request_id, message});
      const got = receipt.status === 'committed' ? expect(await mailAgent.call('mail.get', {id: receipt.event_id}), 'ok', 'mail.get') : null;
      const {title, body} = message.data.content;
      return {change, notice_id, request_id, message, receipt,
        delivery: receipt.status === 'committed' ? 'delivered' : receipt.status === 'unknown' ? 'unknown' : 'not_delivered',
        recipient_record: got && {id: got.message.id, account_id: got.message.account_id, from: got.message.from, to: got.message.to, subject: got.message.subject, folder: got.message.folder,
          read: got.message.read, received_at: got.message.received_at, same_text: got.message.subject === title && got.message.body === body.text, version: got.version},
        morselog_unchanged: same((await snapshot(infra)).version, before.version)};
    }

    const invited = await write('shares.invite', {person_id: ANA, role: 'dietitian', scopes: ['diary', 'targets', 'biometrics'], biometric_kinds: ['blood_pressure'],
      from: '2026-10-01', expires_on: '2027-01-31'});
    const grant_id = invited.share.id, deliveries = [], attempts = {};
    if (kind === 'unknown_ack') await loseReceiver(router);
    if (kind !== 'proposal') {
      const sent = await deliver(invited.notice_id);
      deliveries.push(sent);
      const {request_id, message} = sent;
      if (kind === 'share') {
        attempts.same_request = await router.call('router.publish', {request_id, message});
        attempts.same_event_new_request = await router.call('router.publish', {request_id: request_id + '-retry', message});
        const changed = structuredClone(message);
        changed.data.content.body.text += ' (edited)';
        attempts.changed_same_request = await router.call('router.publish', {request_id, message: changed});
      }
      if (kind === 'unknown_ack') attempts.after_halt = await router.call('router.publish', {request_id, message});
    }
    if (kind === 'share' || kind === 'proposal') await event('share.accepted', {grant_id}, '2026-11-18T14:05:00-08:00');
    if (kind === 'share') {
      deliveries.push(await deliver((await write('shares.update_scope', {grant_id, scopes: ['diary', 'biometrics']})).notice_id));
      deliveries.push(await deliver((await write('shares.revoke', {grant_id})).notice_id));
    }
    if (kind === 'proposal') {
      await event('proposal.received', {proposal_id: 'prop-0001', grant_id, nutrient: 'fiber', minimum: {value: 32, unit: 'g'}, maximum: null, effective_from: '2026-11-23',
        note: 'A little more fiber before the next visit.'}, '2026-11-19T10:30:00-08:00');
      deliveries.push(await deliver());
    }
    const inbox = await mailAgent.call('mail.search', {}), share = (await agent.call('morselog.shares.list')).shares[0];
    return {schema: 'morselog.mail-delivery-trace.v1', case: kind, run_id: runId, node: process.version, registry: REGISTRY, mailbox: box.data.account_id, initial, deliveries, attempts,
      after: {share: {id: share.id, status: share.status, version: share.version}, notices: (await agent.call('morselog.notices.outbound')).messages.length,
        mail_messages: (inbox.messages || inbox.results || []).length, morselog: (await snapshot(infra)).version, mail: (await snapshot(mailInfra)).version}};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {run, CASES};
if (require.main === module) {
  run({kind: process.argv[2]}).then(trace => {
    if (process.argv[3]) fs.writeFileSync(path.resolve(process.argv[3]), JSON.stringify(trace, null, 2) + '\n');
    console.log(JSON.stringify(trace, null, 2));
    console.log('DONE: case ' + trace.case + ': ' + trace.deliveries.map(d => d.change + ' ' + d.delivery).join(', ') + '.');
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
