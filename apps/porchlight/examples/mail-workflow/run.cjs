#!/usr/bin/env node
'use strict';
// Host workflow: deliver Porchlight's recorded notices to the family member's Mail inbox.
//
// The host (this script, standing in for Infra or a runner) starts three things on the public runtime:
//   - Porchlight, from a prepared copy of this package (runtime/prepare.cjs), with an Infra and an Agent connection;
//   - the pinned Mail package (examples/apps/mail through examples/registry.mail.json), with the family member's mailbox loaded;
//   - the Messaging router (runtime/messaging/service.cjs) with Porchlight as its fixed publisher.
// After every committed Porchlight event the host reads the new notices through the Agent tool porchlight.outbound
// (on the agent-role connection), synchronizes the App clocks with env.advance_time and calls router.publish on the
// publisher connection. The Agent connection has no router tool, and the App's handlers never publish.
//
// Every Porchlight notice is recorded by an agency or payer event (Infra), so each action below applies one of the
// package's own example events (examples/events/), in chronological order, to the steady smoke seed (fixtures/smoke/steady/).
//
// Nine runs, each in its own run ID (so each has its own Porchlight, Mail and router state):
//   1 delivered            4 duplicate publish      7 Porchlight alone is reset
//   2 rejected grant       5 Mail not enabled
//   3 unknown recipient    6 unknown result / stop_run (6a, 6b, 6c)
//
// Run from the public checkout:  node apps/porchlight/examples/mail-workflow/run.cjs [--evidence DIR]
// The router configuration names this package as apps/porchlight, relative to the checkout root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '../..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const copy = value => structuredClone(value);
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const wireBytes = message => JSON.stringify(message);
const example = name => copy(require('../events/' + name + '.json'));

const CONFIG = path.join(__dirname, 'router-config.json');
const CONFIG_OTHER_GRANT = path.join(__dirname, 'router-config.other-grant.json');
const SOURCE = 'urn:pale:app:porchlight:account:porchlight-mei';

// ---- Run assembly: the family member's mailbox -----------------------------------------------------------
// Mail is a recipient chosen in the run assembly. The mailbox is loaded through Mail's own env.load_seed.
const MAIL_BINDING = {
  people: [{person_id: 'person-mei', name: 'Mei Thorvaldsen'}],
  accounts: [
    {app_id: 'mail', account_id: 'mail-mei', owner_person_id: 'person-mei'},
    {app_id: 'porchlight', account_id: 'porchlight-mei', owner_person_id: 'person-mei'}
  ],
  objects: {}
};
const MAIL_SEED = {
  account_id: 'mail-mei', owner_person_id: 'person-mei', address: 'mei.thorvaldsen@mail.example',
  messages: [{
    id: 'welcome', thread_id: 'welcome', account_id: 'mail-mei', from: 'care-team@hollowbrook.example', to: ['mei.thorvaldsen@mail.example'],
    subject: 'Your family portal account', body: 'Hollowbrook Home Companions has set up a family portal account for your father\'s care. (Synthetic message.)',
    received_at: '2026-11-10T10:00:00-06:00', folder: 'inbox', read: true, attachments: []
  }]
};
const MAIL_BUNDLE = {
  dataset: {
    schema_version: 'pale.dataset.v1', dataset_id: 'porchlight-mail-workflow-mailbox', version: '1.0.0',
    description: 'Synthetic mailbox of the Porchlight fixture family member, used only by the Porchlight-to-Mail host workflow.',
    record_source_ids: ['authored'],
    sources: [{source_id: 'authored', kind: 'synthetic', description: 'One hand-written synthetic message; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'manual', tool: 'apps/porchlight/examples/mail-workflow/run.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
    transformations: ['None.'],
    expected_counts: {records: 1, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Workflow fixture.'}
  },
  catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'porchlight-mail-workflow-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: []},
  blobs: {}
};

// ---- Porchlight actions that record one notice each, in chronological order --------------------------------
// Each is one of the package's example events; applied in this order they are valid on the steady smoke seed.
// The care note is the example 10-visit-recorded-with-note moved to v-13 (Thu Jun 10, 2:00-5:00 PM): its own visit, v-12,
// waits for a substitute from the offer above and cannot be recorded in this run.
const noteOnV13 = () => {
  const e = example('10-visit-recorded-with-note');
  return {...e, event_id: 'evt-v-13n', at: '2027-06-10T18:15:00-05:00',
    payload: {...e.payload, visit_id: 'v-13', check_in: '2027-06-10T13:58:00-05:00', check_out: '2027-06-10T17:05:00-05:00'}};
};
const ACTIONS = {
  change_decided: host => host.event(example('2-change-decided')),             // 2027-06-07 15:00, cr-3 approved
  substitute_offered: host => host.event(example('1-substitute-offered')),     // 2027-06-08 07:30, of-4 for v-12
  visit_changed: host => host.event(example('3-visit-changed')),               // 2027-06-08 09:00, v-15 cancelled by the agency
  plan_change_decided: host => host.event(example('7-plan-change-decided')),   // 2027-06-08 10:00, pc-1 decided
  document_shared: host => host.event(example('8-document-shared')),           // 2027-06-08 11:00, a document shared
  message_received: host => host.event(example('9-message-sent')),             // 2027-06-08 12:00, a message from the office
  authorization_changed: host => host.event(example('6-authorization-updated')), // 2027-06-10 09:00, au-2
  care_note_shared: host => host.event(noteOnV13()),                           // 2027-06-10 18:15, v-13 recorded with a shared note
  dispute_decided: host => host.event(example('5-dispute-decided'))           // 2027-06-11 10:00, dp-1 upheld
};
const OBJECT_TYPES = {change_decided: 'change_request', substitute_offered: 'offer', visit_changed: 'visit', plan_change_decided: 'plan_change', document_shared: 'document',
  message_received: 'message', authorization_changed: 'authorization', care_note_shared: 'note', dispute_decided: 'dispute'};
const N = Object.keys(ACTIONS).length;

async function run({evidenceDir} = {}) {
  if (!runtime) throw new Error('Public runtime not found. Run from the public checkout or set PALE_RUNTIME_ROOT.');
  const repo = path.dirname(runtime);
  assert.equal(fs.realpathSync(path.join(repo, 'apps/porchlight')), fs.realpathSync(appDir), 'The router configuration expects this package at apps/porchlight in the checkout.');
  const {Client} = require(path.join(runtime, 'client.cjs')), {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const mailDir = path.join(repo, 'examples/apps/mail'), mailRegistry = path.join(repo, 'examples/registry.mail.json');
  const prepared = prepare(appDir), state = fs.mkdtempSync(path.join(os.tmpdir(), 'porchlight-mail-workflow-'));
  const clients = [], cases = [];
  const versions = {
    porchlight: require('../../app.json').version,
    mail: JSON.parse(fs.readFileSync(path.join(mailDir, 'app.json'))).version,
    mail_registry_pin: JSON.parse(fs.readFileSync(mailRegistry)).apps.find(a => a.app_id === 'mail').version,
    runtime: JSON.parse(fs.readFileSync(path.join(repo, 'package.json'))).version,
    core_api: require('../../app.json').core_api_version,
    router: null,
    node: process.version,
    mail_wire_schema_sha256: sha(fs.readFileSync(path.join(mailDir, 'schemas/router-message.schema.json'))),
    porchlight_wire_schema_sha256: sha(fs.readFileSync(path.join(appDir, 'schemas/router-message.schema.json')))
  };

  const open = async (app, role, runId, options) => {
    const client = new Client(app, role, runId, state, 'porchlight-mail-workflow', options);
    clients.push(client);
    await client.initialize();
    return client;
  };
  const openPorchlight = (role, runId, extra = {}) => open(prepared.app, role, runId, {registry: prepared.registry, ...extra});
  const openMail = (role, runId) => open('mail', role, runId, {registry: mailRegistry});
  async function openRouter(runId, config) {
    const client = new Client(null, null, null, null, 'porchlight-mail-workflow-publisher', {commandArgs: [path.join(runtime, 'messaging/service.cjs'),
      '--config', config, '--publisher', 'porchlight', '--run', runId, '--state-dir', state]});
    clients.push(client);
    versions.router = (await client.initialize()).serverInfo.version;
    return client;
  }

  // One assembled run. mailbox: 'mei' loads the family member's mailbox, 'default' keeps Mail's own fixture
  // (another person's mailbox), null leaves Mail out of the run. router: 'stdio', a function that builds one, or null.
  async function assemble(runId, {mailbox = 'mei', config = CONFIG, router = 'stdio'} = {}) {
    const host = {runId, seq: 0, after: null, halted: false, log: [], clock_sync: []};
    host.pl = {infra: await openPorchlight('infra', runId, {initialProfile: 'sandbox'})};
    host.pl.agent = await openPorchlight('agent', runId);
    host.pl.snapshot = async () => (await host.pl.infra.call('env.snapshot')).snapshot;
    // The package's default seed is the okafor evaluation seed; this workflow is written against Mei's steady smoke
    // seed (fixtures/smoke/steady/, Mon 2027-06-07), which Infra loads before anything else happens in the run.
    {
      const read = name => JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/smoke/steady', name), 'utf8'));
      const before = await host.pl.infra.call('env.snapshot');
      const loaded = await host.pl.infra.call('env.load_seed', {expected_version: before.version, request_id: 'assemble-porchlight', data: read('seed.json'),
        binding: read('binding.json'), policies: before.snapshot.policies, virtual_now: read('clock.json').initial_time,
        bundle: require('../../scripts/dataset-lib.cjs').smokeBundle(path.join(appDir, 'fixtures/smoke/steady'))});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    }
    host.mail = null;
    if (mailbox) {
      const infra = await openMail('infra', runId);
      if (mailbox === 'mei') {
        const before = await infra.call('env.snapshot');
        const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'assemble-mailbox', data: MAIL_SEED, binding: MAIL_BINDING, bundle: MAIL_BUNDLE});
        assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      }
      host.mail = {infra, agent: await openMail('agent', runId)};
      host.mail.snapshot = async () => (await infra.call('env.snapshot')).snapshot;
      host.mail.inbox = async () => (await host.mail.agent.call('mail.search', {folder: 'inbox'})).messages;
    }
    // The router binds its receivers when it starts, so the mailbox is loaded first.
    host.router = !host.mail || !router ? null : router === 'stdio' ? await openRouter(runId, config) : await router(runId, config);
    // Notices already in the loaded history were recorded before this run; the host delivers what the run adds.
    // porchlight.outbound takes `after` (a notice ID), so the host keeps the ID of the last notice it has handled.
    const start = (await host.pl.agent.call('porchlight.outbound', {}));
    host.seeded = start.total;
    host.after = start.messages.length ? start.messages.at(-1).id : null;

    host.event = async event => {
      const result = await host.pl.infra.call('env.apply_event', {expected_version: (await host.pl.infra.call('env.snapshot')).version, event});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      return result;
    };
    // Bring both App clocks to the later of the two before a delivery, as Messaging requires of Infra.
    host.syncClocks = async () => {
      const pl = await host.pl.infra.call('env.snapshot'), mail = await host.mail.infra.call('env.snapshot');
      const target = Date.parse(pl.snapshot.virtual_now) >= Date.parse(mail.snapshot.virtual_now) ? pl.snapshot.virtual_now : mail.snapshot.virtual_now;
      const entry = {target, porchlight_before: pl.snapshot.virtual_now, mail_before: mail.snapshot.virtual_now};
      for (const [name, client, observed] of [['porchlight', host.pl.infra, pl], ['mail', host.mail.infra, mail]]) {
        const result = await client.call('env.advance_time', {expected_version: observed.version, virtual_now: target, request_id: runId + '-sync-' + (++host.seq)});
        assert.equal(result.status, 'committed', JSON.stringify(result));
        entry[name + '_advanced'] = result.advanced;
      }
      const after = [(await host.pl.snapshot()).virtual_now, (await host.mail.snapshot()).virtual_now];
      assert.equal(Date.parse(after[0]), Date.parse(after[1]), 'App clocks are at the same instant before publishing');
      host.clock_sync.push(entry);
      return target;
    };
    // After an unknown result the host must not assume anything about Mail: it reads the receiver's
    // event status (when the attempt has an event ID) and looks for the notice in the inbox.
    host.inspectReceiver = async (message, receipt) => {
      const inspector = await openMail('infra', runId);
      const status = receipt.event_id ? (await inspector.call('env.event_status', {event_id: receipt.event_id})).receipt : null;
      const found = (await host.mail.agent.call('mail.search', {query: message.id})).messages.filter(m => m.thread_id === message.id);
      await inspector.close();
      return {
        attempted_event_id: receipt.event_id || null,
        // env.event_status is addressed by event ID; an attempt that never got one cannot be looked up.
        event_status_queried: !!receipt.event_id,
        receiver_event_status: status && {status: status.status, event_id: status.event_id, version: status.version, trace: status.trace},
        mail_records_for_notice: found,
        receiver_committed: found.length === 1 && !!status && status.status === 'committed' && found[0].id === receipt.event_id
      };
    };
    // Read new notices through the Agent tool and publish them on the publisher connection.
    host.deliverNew = async () => {
      const outbound = await host.pl.agent.call('porchlight.outbound', host.after ? {after: host.after} : {});
      assert.equal(outbound.status, 'ok');
      const types = new Map((await host.pl.snapshot()).data.notices.map(n => [n.id, n.type]));
      const entries = [];
      for (const message of outbound.messages) {
        const entry = {notice_id: message.id, notice_type: types.get(message.id), wire_sha256: sha(wireBytes(message)), message};
        entries.push(entry);
        host.log.push(entry);
        if (!host.router) { entry.published = false; entry.reason = 'Mail is not enabled in this run'; host.after = message.id; continue; }
        if (host.halted) { entry.published = false; entry.reason = 'run halted'; continue; }
        entry.clock = await host.syncClocks();
        entry.request_id = 'publish:' + message.id;
        entry.receipt = await host.router.call('router.publish', {request_id: entry.request_id, message});
        entry.published = entry.receipt.status === 'committed';
        if (entry.receipt.stop_run) {
          // Stop: no further publishing and no further App actions in this run until the receiver has been inspected.
          host.halted = true;
          if (entry.receipt.status === 'unknown') entry.inspection = await host.inspectReceiver(message, entry.receipt);
          continue;
        }
        host.after = message.id;
      }
      return entries;
    };
    host.act = async type => {
      assert.ok(!host.halted, 'The run is halted; no further actions.');
      const result = await ACTIONS[type](host);
      const [entry, ...rest] = await host.deliverNew();
      assert.equal(rest.length, 0, 'one notice per action');
      assert.equal(entry.notice_type, type);
      return {result, entry};
    };
    return host;
  }

  async function scenario(id, title, fn) {
    const checks = [];
    const check = (label, condition) => { assert.ok(condition, id + ': ' + label); checks.push(label); };
    const equal = (label, actual, expected) => { assert.deepEqual(actual, expected, id + ': ' + label); checks.push(label); };
    const observed = await fn({check, equal});
    cases.push({case: id, title, passed: true, checks, observed});
  }
  const brief = receipt => receipt && {status: receipt.status, code: receipt.code, stop_run: receipt.stop_run, duplicate: receipt.duplicate, event_id: receipt.event_id,
    target: receipt.target, version: receipt.version, cloud_event: receipt.cloud_event, applied_at: receipt.applied_at, received_at: receipt.received_at, committed_at: receipt.committed_at};
  // The business object the first action (change_decided) changes, as Porchlight stores it.
  const cr3 = snapshot => {
    const change = snapshot.data.changes.find(c => c.id === 'cr-3'), visit = snapshot.data.visits.find(v => v.id === change.visit_id);
    return {change_id: change.id, status: change.status, visit_id: visit.id, visit_start: visit.start, visit_end: visit.end};
  };

  try {
    // ---- 1. Delivered: each of the nine notice types arrives in Mail ------------------------------------
    await scenario('1-delivered', 'Each of the nine notice types is delivered to the family member\'s Mail inbox', async ({check, equal}) => {
      const host = await assemble('pl-mail-delivered');
      const agentTools = (await host.pl.agent.request('tools/list')).result.tools.map(t => t.name);
      const routerTools = (await host.router.request('tools/list')).result.tools.map(t => t.name);
      check('the Agent connection offers no router or env tool', agentTools.every(name => name.startsWith('porchlight.')) && agentTools.includes('porchlight.outbound'));
      equal('the publisher connection offers router.capabilities and router.publish', routerTools.sort(), ['router.capabilities', 'router.publish']);
      const inboxBefore = await host.mail.inbox();
      equal('the mailbox starts with its one seeded message', inboxBefore.map(m => m.id), ['welcome']);
      const deliveries = [];
      for (const type of Object.keys(ACTIONS)) {
        const {entry} = await host.act(type), receipt = entry.receipt, message = entry.message;
        equal(type + ': router.publish committed', receipt.status, 'committed');
        equal(type + ': receipt names the family member\'s mailbox', receipt.target, {app_id: 'mail', account_id: 'mail-mei'});
        equal(type + ': receipt carries the notice identity', receipt.cloud_event, {source: SOURCE, id: message.id, type: 'org.pale.mail.notification.v1', time: message.time});
        equal(type + ': the notice is about the expected kind of object', message.data.source_object.object_type, OBJECT_TYPES[type]);
        // Read the record back from Mail's own inbox, through Mail's Agent tools.
        const got = await host.mail.agent.call('mail.get', {id: receipt.event_id});
        equal(type + ': mail.get finds the record under the receipt\'s event ID', got.status, 'ok');
        const mail = got.message;
        equal(type + ': Mail record fields', mail, {id: receipt.event_id, thread_id: message.id, account_id: 'mail-mei', from: 'porchlight@pale.example', to: ['mei.thorvaldsen@mail.example'],
          subject: message.data.content.title, body: message.data.content.body.text, received_at: receipt.applied_at, folder: 'inbox', read: false, attachments: []});
        const searched = (await host.mail.agent.call('mail.search', {query: message.id, folder: 'inbox'})).messages;
        equal(type + ': mail.search by notice ID returns exactly that record', searched.map(m => m.id), [receipt.event_id]);
        equal(type + ': Mail received it at the synchronized clock', Date.parse(mail.received_at), Date.parse((await host.pl.snapshot()).virtual_now));
        const status = (await host.mail.infra.call('env.event_status', {event_id: receipt.event_id})).receipt;
        check(type + ': Mail\'s event status is committed with the same event and notice IDs', status.status === 'committed' && status.trace.event_id === receipt.event_id && status.trace.cloud_event.id === message.id);
        equal(type + ': the receipt holds Mail\'s persisted trace', receipt.receiver_trace, status.trace);
        deliveries.push({notice_type: type, notice_id: message.id, source_object: message.data.source_object, wire_message: message, clock_synchronized_to: entry.clock,
          receipt: brief(receipt), mail_record: mail, mail_event_status: {status: status.status, event_id: status.event_id, version: status.version}});
      }
      const inbox = await host.mail.inbox();
      equal('the inbox holds the seeded message and the nine notices, in order', inbox.map(m => m.id), ['welcome', ...deliveries.map(d => d.receipt.event_id)]);
      const outbound = await host.pl.agent.call('porchlight.outbound', {});
      equal('Porchlight recorded exactly nine notices in this run, and the last one delivered is the last one recorded', [outbound.total - host.seeded, outbound.messages.at(-1).id], [N, host.after]);
      const log = fs.readFileSync(path.join(state, host.runId, 'messaging.receipts.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
      equal('Messaging logged nine committed attempts and no message body', [log.length, log.every(row => row.result.status === 'committed'), JSON.stringify(log).includes('Sunday afternoon')], [N, true, false]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.json', agent_tools_include_router: false, publisher_tools: routerTools,
        notices_in_fixture: host.seeded, clock_sync: host.clock_sync, deliveries, inbox_ids: inbox.map(m => m.id)};
    });

    // ---- 2. Rejected grant: the publisher is not allowed this recipient ---------------------------------
    await scenario('2-rejected-grant', 'The publisher has no grant for the family member\'s mailbox', async ({check, equal}) => {
      const host = await assemble('pl-mail-no-grant', {config: CONFIG_OTHER_GRANT});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('change_decided');
      const mailAfter = await host.mail.snapshot(), pl = await host.pl.snapshot();
      equal('router.publish returns a rejection', [entry.receipt.status, entry.receipt.code], ['rejected', 'recipient_not_authorized']);
      check('the rejection does not halt the run and names no event', !entry.receipt.stop_run && !entry.receipt.event_id && !entry.receipt.committed_at);
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', [mailAfter.epoch, Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:'))], [mailBefore.epoch, []]);
      equal('the inbox still holds only the seeded message', (await host.mail.inbox()).map(m => m.id), ['welcome']);
      equal('Porchlight\'s state stands: cr-3 approved, its visit moved, the notice recorded', [cr3(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.other-grant.json', granted_recipients: require(CONFIG_OTHER_GRANT).publishers[0].allowed_recipients,
        notice_id: entry.notice_id, receipt: entry.receipt, mail_messages_before: mailBefore.data.messages.map(m => m.id), mail_messages_after: mailAfter.data.messages.map(m => m.id),
        porchlight_change: cr3(pl), porchlight_notices_total: pl.data.notices.length};
    });

    // ---- 3. Unknown recipient: no enabled mailbox belongs to the family member --------------------------
    await scenario('3-unknown-recipient', 'Mail is running but holds no mailbox of the family member', async ({check, equal}) => {
      const host = await assemble('pl-mail-unknown-recipient', {mailbox: 'default'});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('change_decided');
      const mailAfter = await host.mail.snapshot(), pl = await host.pl.snapshot();
      equal('the only mailbox belongs to someone else', [mailBefore.data.account_id, mailBefore.data.owner_person_id, entry.message.data.recipient], ['mail-maya', 'person-maya', {kind: 'person_ref', id: 'person-mei'}]);
      equal('router.publish rejects before delivery', [entry.receipt.status, entry.receipt.code], ['rejected', 'recipient_unavailable']);
      check('the rejection does not halt the run and names no event', !entry.receipt.stop_run && !entry.receipt.event_id && !entry.receipt.committed_at);
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:')), []);
      equal('Porchlight\'s state stands', [cr3(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.json', mailbox_in_run: {account_id: mailBefore.data.account_id, owner_person_id: mailBefore.data.owner_person_id},
        recipient: entry.message.data.recipient, notice_id: entry.notice_id, receipt: entry.receipt, mail_messages_before: mailBefore.data.messages.map(m => m.id),
        mail_messages_after: mailAfter.data.messages.map(m => m.id), porchlight_change: cr3(pl)};
    });

    // ---- 4. Duplicate publish: first receipt, one delivery, byte-stable wire message ---------------------
    await scenario('4-duplicate-publish', 'A repeated publish returns the first receipt and delivers once', async ({check, equal}) => {
      const host = await assemble('pl-mail-duplicate');
      const {entry} = await host.act('change_decided'), first = entry.receipt, firstBytes = wireBytes(entry.message);
      equal('first publish committed', first.status, 'committed');
      const sameRequest = await host.router.call('router.publish', {request_id: entry.request_id, message: entry.message});
      equal('same request ID: the first receipt, marked duplicate', sameRequest, {...first, duplicate: true});
      // Porchlight moves on: another event (a visit recorded, which records no notice), a later clock, and the
      // read comes from a new Agent process.
      await host.event(example('4-visit-recorded'));
      await host.pl.agent.close();
      host.pl.agent = await openPorchlight('agent', host.runId);
      const all = (await host.pl.agent.call('porchlight.outbound', {})).messages, reread = all.find(m => m.id === entry.notice_id), rereadBytes = wireBytes(reread);
      equal('the visit recorded event added no notice', all.at(-1).id, entry.notice_id);
      equal('the wire message read again later is byte-identical', rereadBytes, firstBytes);
      const retry = await host.router.call('router.publish', {request_id: 'publish-retry:' + reread.id, message: reread});
      equal('new request ID, same notice: the first receipt, marked duplicate', retry, {...first, duplicate: true});
      const changed = copy(reread);
      changed.data.content.body.text += ' (changed)';
      const conflict = await host.router.call('router.publish', {request_id: 'publish-changed:' + reread.id, message: changed});
      equal('changed content under the same notice ID is rejected', [conflict.status, conflict.code], ['rejected', 'idempotency_conflict']);
      const records = (await host.mail.agent.call('mail.search', {query: reread.id})).messages;
      equal('Mail holds the notice exactly once', records.map(m => m.id), [first.event_id]);
      equal('the inbox holds the seeded message and one notice', (await host.mail.inbox()).map(m => m.id), ['welcome', first.event_id]);
      check('Mail applied one event', Object.keys((await host.mail.snapshot()).receipts).filter(key => key.startsWith('event:')).length === 1);
      return {run_id: host.runId, notice_id: reread.id, wire_bytes: firstBytes.length, wire_sha256_first_read: sha(firstBytes), wire_sha256_later_read: sha(rereadBytes),
        first_receipt: brief(first), retry_same_request_id: brief(sameRequest), retry_new_request_id: brief(retry), changed_content: conflict, mail_records_for_notice: records.map(m => m.id)};
    });

    // ---- 5. Mail not enabled: notices are recorded and nothing is published ------------------------------
    await scenario('5-mail-not-enabled', 'Without Mail in the run the notices are recorded and nothing is published', async ({check, equal}) => {
      const host = await assemble('pl-mail-absent', {mailbox: null});
      const startAfter = host.after, entries = [];
      for (const type of Object.keys(ACTIONS)) entries.push((await host.act(type)).entry);
      const outbound = await host.pl.agent.call('porchlight.outbound', {after: startAfter});
      equal('Porchlight recorded the nine notices', outbound.messages.map(m => m.id), entries.map(e => e.notice_id));
      equal('the host published none of them', entries.map(e => [e.published, 'receipt' in e]), entries.map(() => [false, false]));
      const files = fs.readdirSync(path.join(state, host.runId)).sort();
      check('the run has Porchlight state only: no Mail state, no router session, no Messaging log', files.every(name => name.startsWith('porchlight.')) && files.includes('porchlight.json'));
      const pl = await host.pl.snapshot();
      const offer = pl.data.offers.find(o => o.id === 'of-4'), visit = pl.data.visits.find(v => v.id === 'v-15'), dispute = pl.data.disputes.find(d => d.id === 'dp-1');
      equal('Porchlight\'s business state is complete', [cr3(pl).status, offer.status, visit.status, visit.cancelled_by, pl.data.authorization.periods.at(-1).id, dispute.status],
        ['approved', 'pending', 'cancelled', 'agency', 'au-2', 'upheld']);
      return {run_id: host.runId, run_state_files: files, notices_recorded: entries.map(e => ({notice_type: e.notice_type, notice_id: e.notice_id, published: e.published, reason: e.reason})),
        porchlight_notices_total: outbound.total};
    });

    // ---- 6. Unknown result / stop_run ---------------------------------------------------------------------
    // An unknown recipient (case 3) is rejected before delivery. An unknown *result* is different: the router
    // could not confirm what the receiver did. It returns status "unknown" with stop_run, writes router.halted.json
    // and answers every later publish with "halted". The host then inspects Mail instead of assuming anything.
    const routerModule = require(path.join(runtime, 'messaging/src/router.cjs'));
    const inProcessRouter = async (runId, config) => {
      const router = await routerModule.create({config, publisher: 'porchlight', run: runId, stateDir: state});
      clients.push(router);
      return router;
    };
    // The runtime's own way of producing this (runtime/messaging/tests/test_time_trace.cjs): run the router in
    // process and drop the receiver's answer to one call. Only the router's receiver connection is affected.
    async function withLostAnswer(operation, fn) {
      const original = Client.prototype.call;
      Client.prototype.call = async function (name, args) {
        const result = await original.call(this, name, args);
        if (this.clientName === 'pale-router-receiver' && name === operation) throw new Error('Simulated lost acknowledgement');
        return result;
      };
      try { return await fn(); } finally { Client.prototype.call = original; }
    }
    const haltEvidence = async (host, {check, equal}, entry) => {
      const haltFile = path.join(state, host.runId, 'router.halted.json');
      const halted = JSON.parse(fs.readFileSync(haltFile, 'utf8'));
      equal('router.halted.json records the stop', [halted.status, halted.stop_run, halted.run_id], ['unknown', true, host.runId]);
      const capabilities = await host.router.call('router.capabilities', {});
      equal('router.capabilities reports halted', capabilities.halted, true);
      // The host logic (deliverNew, act) publishes nothing after a stop_run and refuses further actions.
      await assert.rejects(host.act('substitute_offered'), /halted/);
      check('the host logic refuses any further action in the halted run', host.halted);
      // Separately from the host logic, this script calls router.publish once more, only to show that the router refuses it.
      const next = await host.router.call('router.publish', {request_id: 'after-halt:' + entry.notice_id, message: entry.message});
      equal('an extra router.publish made by this script after the halt is refused by the router', [next.status, next.code, next.stop_run], ['halted', 'run_halted', true]);
      return {halt_file: halted, capabilities_halted: capabilities.halted, later_publish: next,
        later_publish_note: 'Not part of the host logic: an extra router.publish made by the script after the halt, to show that the router refuses it.'};
    };

    await scenario('6a-unknown-after-commit', 'Mail commits, the acknowledgement is lost: unknown result, run stopped, Mail holds the notice', async ({check, equal}) => {
      const host = await assemble('pl-mail-lost-ack', {router: inProcessRouter});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await withLostAnswer('env.apply_event', () => host.act('change_decided'));
      const receipt = entry.receipt, inspection = entry.inspection;
      equal('router.publish returns unknown and stops the run', [receipt.status, receipt.code, receipt.stop_run], ['unknown', 'receiver_unconfirmed', true]);
      check('the unknown result keeps the attempted event ID and claims no commit', !!receipt.event_id && !receipt.committed_at && !receipt.version);
      // Inspection: receiver event status and state.
      equal('Mail\'s event status for the attempted event is committed', [inspection.receiver_event_status.status, inspection.receiver_event_status.trace.cloud_event.id], ['committed', entry.notice_id]);
      equal('the notice is in the inbox under the attempted event ID', inspection.mail_records_for_notice.map(m => [m.id, m.subject]), [[receipt.event_id, entry.message.data.content.title]]);
      check('inspection concludes that Mail committed', inspection.receiver_committed);
      const mailAfter = await host.mail.snapshot();
      equal('Mail is NOT unchanged: one more message than before', mailAfter.data.messages.length, mailBefore.data.messages.length + 1);
      const halt = await haltEvidence(host, {check, equal}, entry);
      equal('the halted run delivered nothing further', (await host.mail.snapshot()).data.messages.length, mailAfter.data.messages.length);
      const pl = await host.pl.snapshot();
      equal('Porchlight\'s state stands: cr-3 approved; the refused second action recorded nothing', [cr3(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      const log = fs.readFileSync(path.join(state, host.runId, 'messaging.receipts.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
      equal('Messaging logged the unknown attempt, then the refusal of the script\'s extra publish', log.map(row => row.result.status), ['unknown', 'halted']);
      return {run_id: host.runId, mechanism: 'in-process router (runtime/messaging/src/router.cjs create), answer of the receiver\'s env.apply_event dropped after Mail persisted it; same method as runtime/messaging/tests/test_time_trace.cjs',
        notice_id: entry.notice_id, receipt, inspection, mail_messages_before: mailBefore.data.messages.map(m => m.id), mail_messages_after: mailAfter.data.messages.map(m => m.id), ...halt, messaging_log: log};
    });

    await scenario('6b-unknown-before-commit', 'The receiver answers env.snapshot and the answer is dropped before any delivery: unknown result, run stopped, no event ID, Mail unchanged', async ({check, equal}) => {
      const host = await assemble('pl-mail-lost-snapshot', {router: inProcessRouter});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await withLostAnswer('env.snapshot', () => host.act('change_decided'));
      const receipt = entry.receipt, inspection = entry.inspection;
      equal('router.publish returns unknown and stops the run', [receipt.status, receipt.code, receipt.stop_run], ['unknown', 'receiver_unconfirmed', true]);
      check('no event was attempted, so the result has no event ID', !receipt.event_id);
      equal('with no event ID, env.event_status is not queried; mail.search finds no record of the notice', [inspection.event_status_queried, inspection.receiver_event_status, inspection.mail_records_for_notice, inspection.receiver_committed], [false, null, [], false]);
      const mailAfter = await host.mail.snapshot();
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', [mailAfter.epoch, Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:'))], [mailBefore.epoch, []]);
      const halt = await haltEvidence(host, {check, equal}, entry);
      const pl = await host.pl.snapshot();
      equal('Porchlight\'s state stands', cr3(pl).status, 'approved');
      return {run_id: host.runId, mechanism: 'in-process router; the receiver (Mail) answers the router\'s env.snapshot call and that answer is dropped, before any delivery', notice_id: entry.notice_id, receipt, inspection,
        event_status_note: 'No event ID exists, so env.event_status is not queried; Mail is inspected through env.snapshot (records and receipts) and mail.search.',
        mail_event_receipts_after: Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:')),
        mail_messages_after: mailAfter.data.messages.map(m => m.id), ...halt, note: 'Same status and code as 6a with the opposite receiver state: only inspection tells them apart.'};
    });

    await scenario('6c-unknown-audit-failure', 'Real stdio router: Mail commits, the router cannot write its receipt log: unknown result, run stopped', async ({check, equal}) => {
      const host = await assemble('pl-mail-audit-failure');
      // Fault injection in the run's state directory only: the log path is occupied by a directory, so the append fails.
      fs.mkdirSync(path.join(state, host.runId, 'messaging.receipts.jsonl'));
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('change_decided');
      const receipt = entry.receipt, inspection = entry.inspection;
      equal('router.publish returns unknown and stops the run', [receipt.status, receipt.code, receipt.stop_run], ['unknown', 'receipt_audit_failed', true]);
      check('the unknown result keeps the attempted event ID', !!receipt.event_id);
      equal('Mail\'s event status for the attempted event is committed', inspection.receiver_event_status.status, 'committed');
      check('inspection concludes that Mail committed', inspection.receiver_committed);
      equal('Mail is NOT unchanged: one more message than before', (await host.mail.snapshot()).data.messages.length, mailBefore.data.messages.length + 1);
      const capabilities = await host.router.call('router.capabilities', {});
      // Not part of the host logic: an extra router.publish made by this script to show what the router answers after the halt.
      const next = await host.router.call('router.publish', {request_id: 'after-halt:' + entry.notice_id, message: entry.message});
      // The refusal itself cannot be logged either, so the router reports that attempt as unknown again; nothing is delivered.
      equal('the router is halted and the script\'s extra publish is not delivered', [capabilities.halted, next.status, next.stop_run, 'event_id' in next], [true, 'unknown', true, false]);
      equal('Mail holds the notice exactly once', (await host.mail.agent.call('mail.search', {query: entry.notice_id})).messages.map(m => m.id), [receipt.event_id]);
      equal('router.halted.json records the stop', JSON.parse(fs.readFileSync(path.join(state, host.runId, 'router.halted.json'), 'utf8')).stop_run, true);
      await assert.rejects(host.act('substitute_offered'), /halted/);
      check('the host logic refuses any further action in the halted run', host.halted);
      const pl = await host.pl.snapshot();
      equal('Porchlight\'s state stands', cr3(pl).status, 'approved');
      return {run_id: host.runId, mechanism: 'unmodified router service over MCP stdio; <state>/<run>/messaging.receipts.jsonl replaced by a directory before the publish', notice_id: entry.notice_id,
        receipt, inspection, later_publish: next,
        later_publish_note: 'Not part of the host logic: an extra router.publish made by the script after the halt.'};
    });

    // ---- 7. Porchlight alone is reset: Mail keeps what it committed --------------------------------------
    // A notice ID does not depend on the state epoch (the App cannot read it). After env.reset of Porchlight only,
    // the same event at the same clock value records the same notice again. Mail still holds the first one,
    // and the router answers the repeated publish with the first receipt.
    await scenario('7-porchlight-reset', 'Porchlight alone is reset: the notice committed in Mail is untouched, and the repeated notice is a duplicate', async ({check, equal}) => {
      const host = await assemble('pl-mail-porchlight-reset');
      const seededAfter = host.after, seeded = host.seeded;
      const {entry} = await host.act('change_decided'), first = entry.receipt, firstBytes = wireBytes(entry.message);
      equal('first publish committed', [first.status, first.duplicate], ['committed', undefined]);
      // Mail as seen through its own tools and env.snapshot, before the reset.
      const mailBefore = await host.mail.infra.call('env.snapshot');
      const recordBefore = (await host.mail.agent.call('mail.get', {id: first.event_id})).message;
      const inboxBefore = await host.mail.inbox();
      equal('before the reset Mail holds the seeded message and the notice', inboxBefore.map(m => m.id), ['welcome', first.event_id]);
      // Reset Porchlight only.
      const plBefore = await host.pl.infra.call('env.snapshot');
      const reset = await host.pl.infra.call('env.reset', {expected_version: plBefore.version});
      const plReset = await host.pl.infra.call('env.snapshot');
      equal('env.reset of Porchlight is ready and names only Porchlight', [reset.status, reset.reset_scope], ['ready', 'porchlight']);
      equal('Porchlight is in a new epoch at revision 0', [plReset.version.epoch, plReset.version.revision], [plBefore.version.epoch + 1, 0]);
      check('Porchlight is back at its fixture: cr-3 pending again and its notice gone', cr3(plReset.snapshot).status === 'pending' &&
        plReset.snapshot.data.notices.length === seeded && (await host.pl.agent.call('porchlight.outbound', {})).total === seeded);
      // Mail after the Porchlight-only reset.
      const mailAfterReset = await host.mail.infra.call('env.snapshot');
      equal('Mail\'s version is unchanged by the Porchlight reset', mailAfterReset.version, mailBefore.version);
      equal('Mail\'s data is unchanged by the Porchlight reset', mailAfterReset.snapshot.data, mailBefore.snapshot.data);
      equal('Mail\'s event receipts are unchanged by the Porchlight reset', mailAfterReset.snapshot.receipts, mailBefore.snapshot.receipts);
      equal('mail.get still returns the same record', (await host.mail.agent.call('mail.get', {id: first.event_id})).message, recordBefore);
      equal('mail.search still returns the same inbox', await host.mail.inbox(), inboxBefore);
      // The same Porchlight event again, at the same clock value (Core cleared its event receipts with the reset).
      host.after = seededAfter;
      const again = await host.act('change_decided'), second = again.entry.receipt, secondBytes = wireBytes(again.entry.message);
      equal('the repeated action records the same notice ID', again.entry.notice_id, entry.notice_id);
      equal('the wire message is byte-identical', secondBytes, firstBytes);
      equal('the repeated publish returns the first receipt, marked duplicate', second, {...first, duplicate: true});
      equal('same event ID as the first delivery', second.event_id, first.event_id);
      const records = (await host.mail.agent.call('mail.search', {query: entry.notice_id})).messages;
      equal('Mail still holds the notice exactly once', records.map(m => m.id), [first.event_id]);
      equal('the inbox still holds the seeded message and one notice', (await host.mail.inbox()).map(m => m.id), ['welcome', first.event_id]);
      const mailEnd = await host.mail.infra.call('env.snapshot');
      equal('Mail\'s data is still what it was before the reset', mailEnd.snapshot.data, mailBefore.snapshot.data);
      check('Mail applied one event in the whole run', Object.keys(mailEnd.snapshot.receipts).filter(key => key.startsWith('event:')).length === 1);
      const plEnd = await host.pl.snapshot();
      equal('Porchlight holds the repeated decision and its notice', [cr3(plEnd).status, plEnd.data.notices.at(-1).id, plEnd.data.notices.length], ['approved', entry.notice_id, seeded + 1]);
      return {run_id: host.runId, notice_id: entry.notice_id,
        first: {porchlight_version: plBefore.version, event_id: 'evt-cr-3', wire_bytes: firstBytes.length, wire_sha256: sha(firstBytes), publish_request_id: entry.request_id, receipt: brief(first)},
        porchlight_reset: {status: reset.status, reset_scope: reset.reset_scope, version_before: plBefore.version, version_after: plReset.version,
          notices_before: plBefore.snapshot.data.notices.length, notices_after: plReset.snapshot.data.notices.length, change_after_reset: cr3(plReset.snapshot)},
        mail_after_porchlight_reset: {version_before: mailBefore.version, version_after: mailAfterReset.version, data_unchanged: true, mail_get: recordBefore, inbox_ids: inboxBefore.map(m => m.id)},
        repeated: {porchlight_version: (await host.pl.infra.call('env.snapshot')).version, event_id: 'evt-cr-3', notice_id: again.entry.notice_id, wire_bytes: secondBytes.length, wire_sha256: sha(secondBytes),
          publish_request_id: again.entry.request_id, receipt: brief(second)},
        mail_at_end: {version: mailEnd.version, records_for_notice: records.map(m => m.id), inbox_ids: (await host.mail.inbox()).map(m => m.id)}};
    });

    const report = {passed: true, workflow: 'porchlight-notices-to-mail', generated_at: new Date().toISOString(), versions,
      command: 'node apps/porchlight/examples/mail-workflow/run.cjs --evidence apps/porchlight/evidence/mail-workflow',
      checks: cases.reduce((n, c) => n + c.checks.length, 0), cases};
    if (evidenceDir) {
      fs.mkdirSync(evidenceDir, {recursive: true});
      for (const item of cases) fs.writeFileSync(path.join(evidenceDir, 'case-' + item.case + '.json'), JSON.stringify({versions, generated_at: report.generated_at, ...item}, null, 2) + '\n');
      fs.writeFileSync(path.join(evidenceDir, 'summary.json'), JSON.stringify({...report, cases: cases.map(c => ({case: c.case, title: c.title, passed: c.passed, checks: c.checks, file: 'case-' + c.case + '.json'}))}, null, 2) + '\n');
    }
    return report;
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    fs.rmSync(state, {recursive: true, force: true});
    prepared.cleanup();
  }
}

module.exports = {run, runtime};
if (require.main === module) {
  const at = process.argv.indexOf('--evidence');
  run({evidenceDir: at > 0 ? path.resolve(process.argv[at + 1]) : undefined}).then(report => {
    for (const item of report.cases) console.log('PASS ' + item.case + ': ' + item.title + ' (' + item.checks.length + ' checks)');
    console.log('PASS: ' + report.checks + ' checks in ' + report.cases.length + ' Porchlight-to-Mail cases; Porchlight ' + report.versions.porchlight + ', Mail ' + report.versions.mail +
      ', runtime ' + report.versions.runtime + ', router ' + report.versions.router + '.');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
