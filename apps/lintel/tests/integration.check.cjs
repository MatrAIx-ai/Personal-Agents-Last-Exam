'use strict';
// The two integration runs of the approved plan, over real MCP processes:
//
//   1. Mail 1.3.0 as a run-assembly recipient. Lintel's notification records go through
//      src/publisher.cjs and Infra Messaging (router.publish) to Mail's channel.email
//      receiver: committed, a duplicate retry, a run that grants Lintel no Mail route, and a
//      recipient Mail does not know. Lintel's data is compared before and after each.
//   2. Calendar 1.3.0. Exports of one tour after confirm, reschedule and cancel are imported
//      with Calendar's own calendar.import_ics and leave one event that moves and is then
//      cancelled; an older export is refused.
//
//   npm run check:integrations          (from apps/lintel, inside a public PALE checkout)
//   node tests/integration.check.cjs [--mail-registry FILE] [--calendar-registry FILE] [--output report.json]
//
// Mail and Calendar are not package dependencies. The registry files name the Mail and
// Calendar packages to start; by default they are the checkout's examples/registry.mail.json
// and examples/registry.calendar.json. Messaging only accepts package roots and registries
// inside the checkout, so this run needs one. It leaves nothing behind.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const publisher = require('../src/publisher.cjs');

const appDirectory = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDirectory;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw new Error('Run this in the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
runtime = path.resolve(runtime);
const checkout = path.dirname(runtime);
const { prepare } = require(path.join(runtime, 'prepare.cjs'));
const { Client } = require(path.join(runtime, 'client.cjs'));
const { prepareSmoke } = require('./smoke-package.cjs');

const inside = file => { const rel = path.relative(checkout, file); return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : null; };
const mailRegistry = path.resolve(option('--mail-registry') || path.join(checkout, 'examples/registry.mail.json'));
const calendarRegistry = path.resolve(option('--calendar-registry') || path.join(checkout, 'examples/registry.calendar.json'));
const packageRoot = inside(fs.realpathSync(appDirectory));
if (!packageRoot || !inside(mailRegistry)) throw new Error('Messaging needs this package and the Mail registry inside the PALE checkout at ' + checkout + '.');
const packageOf = (registry, appId) => {
  const entry = JSON.parse(fs.readFileSync(registry, 'utf8')).apps.find(a => a.app_id === appId);
  if (!entry) throw new Error(registry + ' does not name a ' + appId + ' package.');
  return path.resolve(path.dirname(registry), entry.path);
};

const binding = JSON.parse(fs.readFileSync(path.join(appDirectory, 'fixtures/minimal.binding.json'), 'utf8'));
const account = binding.accounts.find(a => a.app_id === 'lintel');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, status: ok ? 'passed' : 'failed', ...(detail === undefined ? {} : { detail }) });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail === undefined ? '' : '  ->  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
}

// One Lintel instance under the sandbox profile with a tour booked on the fixture's listing.
async function lintel(prepared, stateDir, run, clients) {
  const open = async role => {
    const client = new Client(prepared.app, role, run, stateDir, 'lintel-integration', { registry: prepared.registry });
    clients.push(client);
    await client.initialize();
    return client;
  };
  const infra = await open('infra');
  let s = await infra.call('env.snapshot');
  await infra.call('env.reset', { expected_version: s.version, profile: 'sandbox' });
  const agent = await open('agent');
  const snapshot = () => infra.call('env.snapshot');
  const slots = (await agent.call('lintel.tours.slots', { id: 'lst-0105' })).slots;
  const write = async (name, input, requestId) => agent.call(name, { ...input, request_id: requestId, expected_version: (await snapshot()).version });
  const quote = (await agent.call('lintel.tours.book.preview', { id: slots[0].id })).quote;
  const booked = await write('lintel.tours.book.confirm', { id: slots[0].id, quote }, 'int-book');
  return { infra, agent, snapshot, slots, write, booked };
}

async function mailRun(prepared, dir, clients) {
  const run = 'lintel-mail';
  const l = await lintel(prepared, path.join(dir, 'lintel'), run, clients);
  check('Lintel books a tour and lists one tour.confirmed notification', l.booked.status === 'committed', l.booked.id);
  const listed = (await l.agent.call('lintel.notifications.list', {})).notifications;
  const notification = listed.at(-1);
  const before = await l.snapshot();

  const mailPackage = packageOf(mailRegistry, 'mail');
  check('the pinned wire schema is byte-identical to the Mail package\'s',
    fs.readFileSync(path.join(appDirectory, 'schemas/router-message.schema.json'), 'utf8') === fs.readFileSync(path.join(mailPackage, 'schemas/router-message.schema.json'), 'utf8'));

  const routerFor = async (name, grants, stateDir) => {
    const config = path.join(dir, name + '.config.json');
    fs.writeFileSync(config, JSON.stringify({
      schema_version: 2, registry: inside(mailRegistry), authentication: { mode: 'trusted-stdio' },
      publishers: [{ app_id: 'lintel', account_id: account.account_id, owner_person_id: account.owner_person_id, package_root: packageRoot,
        contribution_ref: 'contribution/contribution.json', allowed_recipients: grants }],
    }));
    const router = new Client(null, null, null, null, 'lintel-' + name, { commandArgs: [path.join(runtime, 'messaging/service.cjs'), '--config', config, '--publisher', 'lintel', '--run', run, '--state-dir', stateDir] });
    clients.push(router);
    await router.initialize();
    const reader = new Client('mail', 'agent', run, stateDir, 'lintel-' + name + '-reader', { registry: mailRegistry });
    clients.push(reader);
    await reader.initialize();
    return { router, reader };
  };
  const inbox = async (reader, title) => {
    const found = await reader.call('mail.search', { query: title });
    if (found.status !== 'ok' || !Array.isArray(found.messages)) throw new Error('mail.search failed: ' + found.status);
    return found.messages.filter(m => m.subject === title);
  };

  // 1. committed, then the same message again.
  const granted = await routerFor('granted', [{ app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' }], path.join(dir, 'mail-granted'));
  const capabilities = await granted.router.call('router.capabilities', {});
  check('Messaging reads Lintel\'s publish-only channel.email declaration', capabilities.status === 'ok' && same(capabilities.app_messaging.publishes.map(p => p.channel), ['channel.email']) && capabilities.app_messaging.receives.length === 0);
  const sent = await publisher.publish({ router: granted.router, notifications: [notification], accountId: account.account_id, ownerPersonId: account.owner_person_id, epoch: before.version.epoch });
  const receipt = sent.results[0].result;
  check('router.publish commits the tour confirmation to Mail', !sent.stopped && receipt.status === 'committed' && receipt.target.app_id === 'mail' && receipt.target.account_id === 'mail-maya', receipt.status);
  const stored = await granted.reader.call('mail.get', { id: receipt.event_id });
  check('Mail holds one message whose ID is the receipt\'s event_id, with the same title and text',
    stored.status === 'ok' && stored.message.subject === notification.title && stored.message.body === notification.text, stored.status);
  const once = await inbox(granted.reader, notification.title);
  const again = await publisher.publish({ router: granted.router, notifications: [notification], accountId: account.account_id, ownerPersonId: account.owner_person_id, epoch: before.version.epoch });
  const duplicate = again.results[0].result;
  const twice = await inbox(granted.reader, notification.title);
  check('a retry of the same message returns the same receipt with duplicate: true and Mail still holds one',
    duplicate.duplicate === true && duplicate.event_id === receipt.event_id && once.length === 1 && twice.length === 1, { found: twice.length });

  // 2. a recipient Mail's binding does not know: rejected before delivery, the run goes on.
  const stranger = publisher.message(notification, { accountId: account.account_id, ownerPersonId: 'person-nobody', epoch: before.version.epoch });
  const unknownRecipient = await granted.router.call('router.publish', { request_id: 'int-stranger', message: { ...stranger, id: stranger.id + '-stranger' } });
  check('a recipient Mail does not know is rejected before delivery and does not stop the run',
    unknownRecipient.status === 'rejected' && unknownRecipient.code === 'recipient_unavailable' && !unknownRecipient.stop_run && (await inbox(granted.reader, notification.title)).length === 1, unknownRecipient.code);

  // 3. a run that grants Lintel no Mail route.
  const denied = await routerFor('denied', [], path.join(dir, 'mail-denied'));
  const refused = await publisher.publish({ router: denied.router, notifications: [notification], accountId: account.account_id, ownerPersonId: account.owner_person_id, epoch: before.version.epoch });
  const refusal = refused.results[0].result;
  check('without a grant the message is recipient_not_authorized and Mail is unchanged',
    !refused.stopped && refusal.status === 'rejected' && refusal.code === 'recipient_not_authorized' && (await inbox(denied.reader, notification.title)).length === 0, refusal.code);

  const after = await l.snapshot();
  check('Lintel\'s data and version are unchanged by every delivery attempt', same(after.snapshot.data, before.snapshot.data) && same(after.version, before.version));
  return { notification_id: notification.id, message_id: sent.results[0].message_id, receipt, duplicate, unknown_recipient: unknownRecipient, no_grant: refusal };
}

async function calendarRun(prepared, dir, clients) {
  const run = 'lintel-calendar';
  const l = await lintel(prepared, path.join(dir, 'lintel'), run, clients);
  const calendarInfra = new Client('calendar', 'infra', run, path.join(dir, 'calendar'), 'lintel-calendar-infra', { registry: calendarRegistry });
  clients.push(calendarInfra);
  await calendarInfra.initialize();
  const c0 = await calendarInfra.call('env.snapshot');
  await calendarInfra.call('env.reset', { expected_version: c0.version, profile: 'sandbox' });
  const calendar = new Client('calendar', 'agent', run, path.join(dir, 'calendar'), 'lintel-calendar-agent', { registry: calendarRegistry });
  clients.push(calendar);
  await calendar.initialize();
  const importIcs = async (text, requestId) => calendar.call('calendar.import_ics', { text, request_id: requestId, expected_version: (await calendarInfra.call('env.snapshot')).version });
  const events = async uid => (await calendarInfra.call('env.snapshot')).snapshot.data.events.filter(e => e.uid === uid);

  const exported = [];
  const exportNow = async () => { const e = await l.agent.call('lintel.tours.export_ics', { id: l.booked.id }); exported.push(e); return e; };
  const first = await exportNow();
  const created = await importIcs(first.ics, 'imp-1');
  let found = await events(first.uid);
  check('the confirmed tour imports as one Calendar event at the slot time', created.status === 'committed' && found.length === 1 && Date.parse(found[0].start) === Date.parse(l.slots[0].start) && found[0].status === 'confirmed', created.status);

  const moved = await l.write('lintel.tours.reschedule', { id: l.booked.id, slot_id: l.slots[1].id }, 'int-move');
  const second = await exportNow();
  const updated = await importIcs(second.ics, 'imp-2');
  found = await events(first.uid);
  check('after a reschedule the export has the same UID and SEQUENCE 1, and the import moves the same event',
    moved.status === 'committed' && second.uid === first.uid && second.sequence === 1 && updated.status === 'committed' && updated.id === created.id && found.length === 1 &&
    Date.parse(found[0].start) === Date.parse(l.slots[1].start) && found[0].sequence === 1, { status: updated.status, start: found[0] && found[0].start });

  const cancelled = await l.write('lintel.tours.cancel', { id: l.booked.id }, 'int-cancel');
  const third = await exportNow();
  const removed = await importIcs(third.ics, 'imp-3');
  found = await events(first.uid);
  check('after a cancel the export is STATUS:CANCELLED with SEQUENCE 2, and the import cancels the same event',
    cancelled.status === 'committed' && third.event_status === 'cancelled' && /\r\nSTATUS:CANCELLED\r\n/.test(third.ics) && removed.status === 'committed' && found.length === 1 && found[0].status === 'cancelled' && found[0].sequence === 2, removed.status);

  const stale = await importIcs(first.ics, 'imp-old');
  found = await events(first.uid);
  check('importing the older export is refused as stale_event and the event stays cancelled', stale.status === 'stale_event' && found[0].status === 'cancelled', stale.status);
  return { uid: first.uid, imports: [created.status, updated.status, removed.status, stale.status], exports: exported.map(e => ({ sequence: e.sequence, event_status: e.event_status })) };
}

async function main() {
  const prepared = prepareSmoke(prepare, appDirectory);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lintel-integration-'));
  const clients = [];
  let report = {};
  try {
    report.mail = await mailRun(prepared, path.join(dir, 'mail'), clients);
    report.calendar = await calendarRun(prepared, path.join(dir, 'calendar'), clients);
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
    prepared.cleanup();
  }
  const failed = checks.filter(c => c.status !== 'passed').length;
  const output = option('--output');
  const versions = registry => JSON.parse(fs.readFileSync(registry, 'utf8')).apps.map(a => a.app_id + ' ' + a.version);
  const summary = { app: 'lintel', version: require('../app.json').version, runtime: require(path.join(runtime, 'package.json')).version, node: process.version,
    receivers: [...versions(mailRegistry), ...versions(calendarRegistry)], passed: checks.length - failed, failed, checks, results: report };
  if (output) fs.writeFileSync(output, JSON.stringify(summary, null, 2) + '\n');
  console.log((failed ? 'FAILED' : 'PASSED') + ': ' + (checks.length - failed) + ' of ' + checks.length + ' integration checks.');
  if (failed) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
