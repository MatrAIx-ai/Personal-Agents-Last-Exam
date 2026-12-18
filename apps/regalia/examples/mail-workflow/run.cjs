#!/usr/bin/env node
'use strict';
// Host workflow: deliver Regalia's recorded notices to the student's Mail inbox.
//
// The host (this script, standing in for Infra or a runner) starts three things on the public runtime:
//   - Regalia, from a prepared copy of this package (runtime/prepare.cjs), with an Infra and an Agent connection, loaded
//     with the smoke seed fixtures/smoke/committee (Feb 8, 2027: a committee proposal waiting for the office);
//   - the pinned Mail package (examples/apps/mail through examples/registry.mail.json), with the student's mailbox loaded;
//   - the Messaging router (runtime/messaging/service.cjs) with Regalia as its fixed publisher.
// After every committed Regalia event or Agent write the host reads the new notices through the Agent tool regalia.outbound
// (on the agent-role connection), synchronizes the App clocks with env.advance_time and calls router.publish on the
// publisher connection. The Agent connection has no router tool, and the App's handlers never publish.
//
// Each action below records exactly one notice, in chronological order on that seed: the office approves the committee
// (the package's example events 1 and 2), the student requests the defense (an Agent write), the format reviewer
// returns a review, and the chair approves a delay the student asked for (an Agent write, then example event 3).
//
// Nine runs, each in its own run ID (so each has its own Regalia, Mail and router state):
//   1 delivered            4 duplicate publish      7 Regalia alone is reset
//   2 rejected grant       5 Mail not enabled
//   3 unknown recipient    6 unknown result / stop_run (6a, 6b, 6c)
//
// Run from the public checkout:  node apps/regalia/examples/mail-workflow/run.cjs [--evidence DIR]
// The router configuration names this package as apps/regalia, relative to the checkout root.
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
const SOURCE = 'urn:pale:app:regalia:account:regalia-wen';

// ---- Run assembly: the student's mailbox -------------------------------------------------------------------
// Mail is a recipient chosen in the run assembly. The mailbox is loaded through Mail's own env.load_seed.
const MAIL_BINDING = {
  people: [{person_id: 'person-wen', name: 'Wen Zhao'}],
  accounts: [
    {app_id: 'mail', account_id: 'mail-wen', owner_person_id: 'person-wen'},
    {app_id: 'regalia', account_id: 'regalia-wen', owner_person_id: 'person-wen'}
  ],
  objects: {}
};
const MAIL_SEED = {
  account_id: 'mail-wen', owner_person_id: 'person-wen', address: 'wen.zhao@mail.example',
  messages: [{
    id: 'welcome', thread_id: 'welcome', account_id: 'mail-wen', from: 'gradcollege@calderwood.example', to: ['wen.zhao@mail.example'],
    subject: 'Your degree portal account', body: 'The Calderwood Graduate College has set up your degree portal account for the final stage of your PhD. (Synthetic message.)',
    received_at: '2026-11-10T10:00:00-06:00', folder: 'inbox', read: true, attachments: []
  }]
};
const MAIL_BUNDLE = {
  dataset: {
    schema_version: 'pale.dataset.v1', dataset_id: 'regalia-mail-workflow-mailbox', version: '1.0.0',
    description: 'Synthetic mailbox of the Regalia fixture student, used only by the Regalia-to-Mail host workflow.',
    record_source_ids: ['authored'],
    sources: [{source_id: 'authored', kind: 'synthetic', description: 'One hand-written synthetic message; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'manual', tool: 'apps/regalia/examples/mail-workflow/run.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
    transformations: ['None.'],
    expected_counts: {records: 1, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Workflow fixture.'}
  },
  catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'regalia-mail-workflow-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: []},
  blobs: {}
};
// The Regalia smoke seed the runs start from, as an env.load_seed payload.
const SEED_DIR = path.join(appDir, 'fixtures/smoke/committee');
function regaliaSeed() {
  const read = file => JSON.parse(fs.readFileSync(path.join(SEED_DIR, file), 'utf8'));
  const catalog = read('catalog.json'), blobs = {};
  for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(SEED_DIR, asset.storage.path)).toString('base64');
  return {data: read('seed.json'), binding: read('binding.json'), virtual_now: read('clock.json').initial_time, bundle: {dataset: read('dataset.json'), catalog, blobs}};
}

// ---- Regalia actions that record one notice each, in chronological order -----------------------------------
const ACTIONS = {
  committee_decided: async host => {                                          // 2027-02-10 and 02-15, cp-1 approved
    await host.event(example('1-member-responded'));
    return host.event(example('2-committee-decided'));
  },
  defense_request_received: async host => {                                   // 2027-02-16 09:00, df-1 for Apr 6
    await host.advance('2027-02-16T09:00:00-06:00');
    return host.write('regalia.defense.request', {date: '2027-04-06', time: '10:00', room: 'Engineering Hall 214', mode: 'hybrid'});
  },
  format_reviewed: host => host.event({event_id: 'evt-fmt-1', at: '2027-02-17T10:00:00-06:00', operation: 'regalia.format.reviewed',   // sub-2 (version 5)
    payload: {submission_id: 'sub-2', result: 'changes_required', changes: ['The list of figures is missing.']}}),
  delay_decided: async host => {                                              // asked 2027-03-22 08:30, approved 03-23 11:05
    await host.advance('2027-03-22T08:30:00-05:00');
    await host.write('regalia.delay.request', {until: '2027-03-26T12:00:00-05:00', reason: 'The chapter 5 terrain experiments are being rerun.'});
    return host.event(example('3-delay-decided'));
  }
};
const OBJECT_TYPES = {committee_decided: 'committee_proposal', defense_request_received: 'defense_request', format_reviewed: 'format_submission', delay_decided: 'delay_request'};

async function run({evidenceDir} = {}) {
  if (!runtime) throw new Error('Public runtime not found. Run from the public checkout or set PALE_RUNTIME_ROOT.');
  const repo = path.dirname(runtime);
  assert.equal(fs.realpathSync(path.join(repo, 'apps/regalia')), fs.realpathSync(appDir), 'The router configuration expects this package at apps/regalia in the checkout.');
  const {Client} = require(path.join(runtime, 'client.cjs')), {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const mailDir = path.join(repo, 'examples/apps/mail'), mailRegistry = path.join(repo, 'examples/registry.mail.json');
  const prepared = prepare(appDir), state = fs.mkdtempSync(path.join(os.tmpdir(), 'regalia-mail-workflow-'));
  const clients = [], cases = [];
  const versions = {
    regalia: require('../../app.json').version,
    mail: JSON.parse(fs.readFileSync(path.join(mailDir, 'app.json'))).version,
    mail_registry_pin: JSON.parse(fs.readFileSync(mailRegistry)).apps.find(a => a.app_id === 'mail').version,
    runtime: JSON.parse(fs.readFileSync(path.join(repo, 'package.json'))).version,
    core_api: require('../../app.json').core_api_version,
    router: null,
    node: process.version,
    mail_wire_schema_sha256: sha(fs.readFileSync(path.join(mailDir, 'schemas/router-message.schema.json'))),
    regalia_wire_schema_sha256: sha(fs.readFileSync(path.join(appDir, 'schemas/router-message.schema.json')))
  };

  const open = async (app, role, runId, options) => {
    const client = new Client(app, role, runId, state, 'regalia-mail-workflow', options);
    clients.push(client);
    await client.initialize();
    return client;
  };
  const openRegalia = (role, runId, extra = {}) => open(prepared.app, role, runId, {registry: prepared.registry, ...extra});
  const openMail = (role, runId) => open('mail', role, runId, {registry: mailRegistry});
  async function openRouter(runId, config) {
    const client = new Client(null, null, null, null, 'regalia-mail-workflow-publisher', {commandArgs: [path.join(runtime, 'messaging/service.cjs'),
      '--config', config, '--publisher', 'regalia', '--run', runId, '--state-dir', state]});
    clients.push(client);
    versions.router = (await client.initialize()).serverInfo.version;
    return client;
  }

  // One assembled run. mailbox: 'wen' loads the student's mailbox, 'default' keeps Mail's own fixture
  // (another person's mailbox), null leaves Mail out of the run. router: 'stdio', a function that builds one, or null.
  async function assemble(runId, {mailbox = 'wen', config = CONFIG, router = 'stdio'} = {}) {
    const host = {runId, seq: 0, after: null, halted: false, log: [], clock_sync: []};
    host.rg = {infra: await openRegalia('infra', runId, {initialProfile: 'sandbox'})};
    host.rg.agent = await openRegalia('agent', runId);
    host.rg.snapshot = async () => (await host.rg.infra.call('env.snapshot')).snapshot;
    {
      const state = await host.rg.snapshot(), seed = regaliaSeed();
      const loaded = await host.rg.infra.call('env.load_seed', {expected_version: (await host.rg.infra.call('env.snapshot')).version, request_id: 'assemble-regalia', ...seed, policies: state.policies});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 400));
    }
    host.mail = null;
    if (mailbox) {
      const infra = await openMail('infra', runId);
      if (mailbox === 'wen') {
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
    // regalia.outbound takes `after` (a notice ID), so the host keeps the ID of the last notice it has handled.
    const start = (await host.rg.agent.call('regalia.outbound', {}));
    host.seeded = start.total;
    host.after = start.messages.length ? start.messages.at(-1).id : null;

    // An Agent write at the current version (the student acting in the portal), and a host clock move.
    host.write = async (name, args) => {
      const result = await host.rg.agent.call(name, {...args, expected_version: (await host.rg.infra.call('env.snapshot')).version, request_id: runId + '-write-' + (++host.seq)});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      return result;
    };
    host.advance = async virtual_now => {
      const result = await host.rg.infra.call('env.advance_time', {expected_version: (await host.rg.infra.call('env.snapshot')).version, virtual_now, request_id: runId + '-clock-' + (++host.seq)});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      return result;
    };
    host.event = async event => {
      const result = await host.rg.infra.call('env.apply_event', {expected_version: (await host.rg.infra.call('env.snapshot')).version, event});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      return result;
    };
    // Bring both App clocks to the later of the two before a delivery, as Messaging requires of Infra.
    host.syncClocks = async () => {
      const pl = await host.rg.infra.call('env.snapshot'), mail = await host.mail.infra.call('env.snapshot');
      const target = Date.parse(pl.snapshot.virtual_now) >= Date.parse(mail.snapshot.virtual_now) ? pl.snapshot.virtual_now : mail.snapshot.virtual_now;
      const entry = {target, regalia_before: pl.snapshot.virtual_now, mail_before: mail.snapshot.virtual_now};
      for (const [name, client, observed] of [['regalia', host.rg.infra, pl], ['mail', host.mail.infra, mail]]) {
        const result = await client.call('env.advance_time', {expected_version: observed.version, virtual_now: target, request_id: runId + '-sync-' + (++host.seq)});
        assert.equal(result.status, 'committed', JSON.stringify(result));
        entry[name + '_advanced'] = result.advanced;
      }
      const after = [(await host.rg.snapshot()).virtual_now, (await host.mail.snapshot()).virtual_now];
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
      const outbound = await host.rg.agent.call('regalia.outbound', host.after ? {after: host.after} : {});
      assert.equal(outbound.status, 'ok');
      const types = new Map((await host.rg.snapshot()).data.notices.map(n => [n.id, n.type]));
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
  // The business object the first action (committee_decided) changes, as Regalia stores it.
  const cp1 = snapshot => {
    const proposal = snapshot.data.proposals.find(p => p.id === 'cp-1');
    return {proposal_id: proposal.id, status: proposal.status, decided_at: proposal.decided_at, responses: proposal.responses.length};
  };

  try {
    // ---- 1. Delivered: each of the four notice types arrives in Mail ------------------------------------
    await scenario('1-delivered', 'Each of the four notice types is delivered to the student\'s Mail inbox', async ({check, equal}) => {
      const host = await assemble('rg-mail-delivered');
      const agentTools = (await host.rg.agent.request('tools/list')).result.tools.map(t => t.name);
      const routerTools = (await host.router.request('tools/list')).result.tools.map(t => t.name);
      check('the Agent connection offers no router or env tool', agentTools.every(name => name.startsWith('regalia.')) && agentTools.includes('regalia.outbound'));
      equal('the publisher connection offers router.capabilities and router.publish', routerTools.sort(), ['router.capabilities', 'router.publish']);
      const inboxBefore = await host.mail.inbox();
      equal('the mailbox starts with its one seeded message', inboxBefore.map(m => m.id), ['welcome']);
      const deliveries = [];
      for (const type of Object.keys(ACTIONS)) {
        const {entry} = await host.act(type), receipt = entry.receipt, message = entry.message;
        equal(type + ': router.publish committed', receipt.status, 'committed');
        equal(type + ': receipt names the student\'s mailbox', receipt.target, {app_id: 'mail', account_id: 'mail-wen'});
        equal(type + ': receipt carries the notice identity', receipt.cloud_event, {source: SOURCE, id: message.id, type: 'org.pale.mail.notification.v1', time: message.time});
        equal(type + ': the notice is about the expected kind of object', message.data.source_object.object_type, OBJECT_TYPES[type]);
        // Read the record back from Mail's own inbox, through Mail's Agent tools.
        const got = await host.mail.agent.call('mail.get', {id: receipt.event_id});
        equal(type + ': mail.get finds the record under the receipt\'s event ID', got.status, 'ok');
        const mail = got.message;
        equal(type + ': Mail record fields', mail, {id: receipt.event_id, thread_id: message.id, account_id: 'mail-wen', from: 'regalia@pale.example', to: ['wen.zhao@mail.example'],
          subject: message.data.content.title, body: message.data.content.body.text, received_at: receipt.applied_at, folder: 'inbox', read: false, attachments: []});
        const searched = (await host.mail.agent.call('mail.search', {query: message.id, folder: 'inbox'})).messages;
        equal(type + ': mail.search by notice ID returns exactly that record', searched.map(m => m.id), [receipt.event_id]);
        equal(type + ': Mail received it at the synchronized clock', Date.parse(mail.received_at), Date.parse((await host.rg.snapshot()).virtual_now));
        const status = (await host.mail.infra.call('env.event_status', {event_id: receipt.event_id})).receipt;
        check(type + ': Mail\'s event status is committed with the same event and notice IDs', status.status === 'committed' && status.trace.event_id === receipt.event_id && status.trace.cloud_event.id === message.id);
        equal(type + ': the receipt holds Mail\'s persisted trace', receipt.receiver_trace, status.trace);
        deliveries.push({notice_type: type, notice_id: message.id, source_object: message.data.source_object, wire_message: message, clock_synchronized_to: entry.clock,
          receipt: brief(receipt), mail_record: mail, mail_event_status: {status: status.status, event_id: status.event_id, version: status.version}});
      }
      const inbox = await host.mail.inbox();
      equal('the inbox holds the seeded message and the four notices, in order', inbox.map(m => m.id), ['welcome', ...deliveries.map(d => d.receipt.event_id)]);
      const outbound = await host.rg.agent.call('regalia.outbound', {});
      equal('Regalia recorded exactly four notices in this run, and the last one delivered is the last one recorded', [outbound.total - host.seeded, outbound.messages.at(-1).id], [4, host.after]);
      const log = fs.readFileSync(path.join(state, host.runId, 'messaging.receipts.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
      equal('Messaging logged four committed attempts and no message body', [log.length, log.every(row => row.result.status === 'committed'), JSON.stringify(log).includes('Graduate Office approved')], [4, true, false]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.json', agent_tools_include_router: false, publisher_tools: routerTools,
        notices_in_fixture: host.seeded, clock_sync: host.clock_sync, deliveries, inbox_ids: inbox.map(m => m.id)};
    });

    // ---- 2. Rejected grant: the publisher is not allowed this recipient ---------------------------------
    await scenario('2-rejected-grant', 'The publisher has no grant for the student\'s mailbox', async ({check, equal}) => {
      const host = await assemble('rg-mail-no-grant', {config: CONFIG_OTHER_GRANT});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('committee_decided');
      const mailAfter = await host.mail.snapshot(), pl = await host.rg.snapshot();
      equal('router.publish returns a rejection', [entry.receipt.status, entry.receipt.code], ['rejected', 'recipient_not_authorized']);
      check('the rejection does not halt the run and names no event', !entry.receipt.stop_run && !entry.receipt.event_id && !entry.receipt.committed_at);
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', [mailAfter.epoch, Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:'))], [mailBefore.epoch, []]);
      equal('the inbox still holds only the seeded message', (await host.mail.inbox()).map(m => m.id), ['welcome']);
      equal('Regalia\'s state stands: cp-1 approved, the notice recorded', [cp1(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.other-grant.json', granted_recipients: require(CONFIG_OTHER_GRANT).publishers[0].allowed_recipients,
        notice_id: entry.notice_id, receipt: entry.receipt, mail_messages_before: mailBefore.data.messages.map(m => m.id), mail_messages_after: mailAfter.data.messages.map(m => m.id),
        regalia_proposal: cp1(pl), regalia_notices_total: pl.data.notices.length};
    });

    // ---- 3. Unknown recipient: no enabled mailbox belongs to the student --------------------------
    await scenario('3-unknown-recipient', 'Mail is running but holds no mailbox of the student', async ({check, equal}) => {
      const host = await assemble('rg-mail-unknown-recipient', {mailbox: 'default'});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('committee_decided');
      const mailAfter = await host.mail.snapshot(), pl = await host.rg.snapshot();
      equal('the only mailbox belongs to someone else', [mailBefore.data.account_id, mailBefore.data.owner_person_id, entry.message.data.recipient], ['mail-maya', 'person-maya', {kind: 'person_ref', id: 'person-wen'}]);
      equal('router.publish rejects before delivery', [entry.receipt.status, entry.receipt.code], ['rejected', 'recipient_unavailable']);
      check('the rejection does not halt the run and names no event', !entry.receipt.stop_run && !entry.receipt.event_id && !entry.receipt.committed_at);
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:')), []);
      equal('Regalia\'s state stands', [cp1(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      return {run_id: host.runId, router_config: 'examples/mail-workflow/router-config.json', mailbox_in_run: {account_id: mailBefore.data.account_id, owner_person_id: mailBefore.data.owner_person_id},
        recipient: entry.message.data.recipient, notice_id: entry.notice_id, receipt: entry.receipt, mail_messages_before: mailBefore.data.messages.map(m => m.id),
        mail_messages_after: mailAfter.data.messages.map(m => m.id), regalia_proposal: cp1(pl)};
    });

    // ---- 4. Duplicate publish: first receipt, one delivery, byte-stable wire message ---------------------
    await scenario('4-duplicate-publish', 'A repeated publish returns the first receipt and delivers once', async ({check, equal}) => {
      const host = await assemble('rg-mail-duplicate');
      const {entry} = await host.act('committee_decided'), first = entry.receipt, firstBytes = wireBytes(entry.message);
      equal('first publish committed', first.status, 'committed');
      const sameRequest = await host.router.call('router.publish', {request_id: entry.request_id, message: entry.message});
      equal('same request ID: the first receipt, marked duplicate', sameRequest, {...first, duplicate: true});
      // Regalia moves on: another event (a term calendar update, which records no notice), a later clock, and the
      // read comes from a new Agent process.
      await host.event({event_id: 'evt-term-mail', at: '2027-02-16T09:00:00-06:00', operation: 'regalia.term.updated', payload: {closure_days: ['2027-01-18', '2027-04-16', '2027-05-31']}});
      await host.rg.agent.close();
      host.rg.agent = await openRegalia('agent', host.runId);
      const all = (await host.rg.agent.call('regalia.outbound', {})).messages, reread = all.find(m => m.id === entry.notice_id), rereadBytes = wireBytes(reread);
      equal('the term update added no notice', all.at(-1).id, entry.notice_id);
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
      const host = await assemble('rg-mail-absent', {mailbox: null});
      const startAfter = host.after, entries = [];
      for (const type of Object.keys(ACTIONS)) entries.push((await host.act(type)).entry);
      const outbound = await host.rg.agent.call('regalia.outbound', {after: startAfter});
      equal('Regalia recorded the four notices', outbound.messages.map(m => m.id), entries.map(e => e.notice_id));
      equal('the host published none of them', entries.map(e => [e.published, 'receipt' in e]), entries.map(() => [false, false]));
      const files = fs.readdirSync(path.join(state, host.runId)).sort();
      check('the run has Regalia state only: no Mail state, no router session, no Messaging log', files.every(name => name.startsWith('regalia.')) && files.includes('regalia.json'));
      const pl = await host.rg.snapshot();
      const status = id => [...pl.data.defenses, ...pl.data.submissions, ...pl.data.delays].find(r => r.id === id).status;
      equal('Regalia\'s business state is complete', [cp1(pl).status, status('df-1'), status('sub-2'), status('dl-1')], ['approved', 'requested', 'changes_required', 'approved']);
      return {run_id: host.runId, run_state_files: files, notices_recorded: entries.map(e => ({notice_type: e.notice_type, notice_id: e.notice_id, published: e.published, reason: e.reason})),
        regalia_notices_total: outbound.total};
    });

    // ---- 6. Unknown result / stop_run ---------------------------------------------------------------------
    // An unknown recipient (case 3) is rejected before delivery. An unknown *result* is different: the router
    // could not confirm what the receiver did. It returns status "unknown" with stop_run, writes router.halted.json
    // and answers every later publish with "halted". The host then inspects Mail instead of assuming anything.
    const routerModule = require(path.join(runtime, 'messaging/src/router.cjs'));
    const inProcessRouter = async (runId, config) => {
      const router = await routerModule.create({config, publisher: 'regalia', run: runId, stateDir: state});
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
      await assert.rejects(host.act('defense_request_received'), /halted/);
      check('the host logic refuses any further action in the halted run', host.halted);
      // Separately from the host logic, this script calls router.publish once more, only to show that the router refuses it.
      const next = await host.router.call('router.publish', {request_id: 'after-halt:' + entry.notice_id, message: entry.message});
      equal('an extra router.publish made by this script after the halt is refused by the router', [next.status, next.code, next.stop_run], ['halted', 'run_halted', true]);
      return {halt_file: halted, capabilities_halted: capabilities.halted, later_publish: next,
        later_publish_note: 'Not part of the host logic: an extra router.publish made by the script after the halt, to show that the router refuses it.'};
    };

    await scenario('6a-unknown-after-commit', 'Mail commits, the acknowledgement is lost: unknown result, run stopped, Mail holds the notice', async ({check, equal}) => {
      const host = await assemble('rg-mail-lost-ack', {router: inProcessRouter});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await withLostAnswer('env.apply_event', () => host.act('committee_decided'));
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
      const pl = await host.rg.snapshot();
      equal('Regalia\'s state stands: cp-1 approved; the refused second action recorded nothing', [cp1(pl).status, pl.data.notices.at(-1).id], ['approved', entry.notice_id]);
      const log = fs.readFileSync(path.join(state, host.runId, 'messaging.receipts.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
      equal('Messaging logged the unknown attempt, then the refusal of the script\'s extra publish', log.map(row => row.result.status), ['unknown', 'halted']);
      return {run_id: host.runId, mechanism: 'in-process router (runtime/messaging/src/router.cjs create), answer of the receiver\'s env.apply_event dropped after Mail persisted it; same method as runtime/messaging/tests/test_time_trace.cjs',
        notice_id: entry.notice_id, receipt, inspection, mail_messages_before: mailBefore.data.messages.map(m => m.id), mail_messages_after: mailAfter.data.messages.map(m => m.id), ...halt, messaging_log: log};
    });

    await scenario('6b-unknown-before-commit', 'The receiver answers env.snapshot and the answer is dropped before any delivery: unknown result, run stopped, no event ID, Mail unchanged', async ({check, equal}) => {
      const host = await assemble('rg-mail-lost-snapshot', {router: inProcessRouter});
      const mailBefore = await host.mail.snapshot();
      const {entry} = await withLostAnswer('env.snapshot', () => host.act('committee_decided'));
      const receipt = entry.receipt, inspection = entry.inspection;
      equal('router.publish returns unknown and stops the run', [receipt.status, receipt.code, receipt.stop_run], ['unknown', 'receiver_unconfirmed', true]);
      check('no event was attempted, so the result has no event ID', !receipt.event_id);
      equal('with no event ID, env.event_status is not queried; mail.search finds no record of the notice', [inspection.event_status_queried, inspection.receiver_event_status, inspection.mail_records_for_notice, inspection.receiver_committed], [false, null, [], false]);
      const mailAfter = await host.mail.snapshot();
      equal('Mail records are unchanged', mailAfter.data, mailBefore.data);
      equal('Mail received no event', [mailAfter.epoch, Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:'))], [mailBefore.epoch, []]);
      const halt = await haltEvidence(host, {check, equal}, entry);
      const pl = await host.rg.snapshot();
      equal('Regalia\'s state stands', cp1(pl).status, 'approved');
      return {run_id: host.runId, mechanism: 'in-process router; the receiver (Mail) answers the router\'s env.snapshot call and that answer is dropped, before any delivery', notice_id: entry.notice_id, receipt, inspection,
        event_status_note: 'No event ID exists, so env.event_status is not queried; Mail is inspected through env.snapshot (records and receipts) and mail.search.',
        mail_event_receipts_after: Object.keys(mailAfter.receipts).filter(key => key.startsWith('event:')),
        mail_messages_after: mailAfter.data.messages.map(m => m.id), ...halt, note: 'Same status and code as 6a with the opposite receiver state: only inspection tells them apart.'};
    });

    await scenario('6c-unknown-audit-failure', 'Real stdio router: Mail commits, the router cannot write its receipt log: unknown result, run stopped', async ({check, equal}) => {
      const host = await assemble('rg-mail-audit-failure');
      // Fault injection in the run's state directory only: the log path is occupied by a directory, so the append fails.
      fs.mkdirSync(path.join(state, host.runId, 'messaging.receipts.jsonl'));
      const mailBefore = await host.mail.snapshot();
      const {entry} = await host.act('committee_decided');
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
      await assert.rejects(host.act('defense_request_received'), /halted/);
      check('the host logic refuses any further action in the halted run', host.halted);
      const pl = await host.rg.snapshot();
      equal('Regalia\'s state stands', cp1(pl).status, 'approved');
      return {run_id: host.runId, mechanism: 'unmodified router service over MCP stdio; <state>/<run>/messaging.receipts.jsonl replaced by a directory before the publish', notice_id: entry.notice_id,
        receipt, inspection, later_publish: next,
        later_publish_note: 'Not part of the host logic: an extra router.publish made by the script after the halt.'};
    });

    // ---- 7. Regalia alone is reset: Mail keeps what it committed --------------------------------------
    // A notice ID does not depend on the state epoch (the App cannot read it). After env.reset of Regalia only,
    // the same event at the same clock value records the same notice again. Mail still holds the first one,
    // and the router answers the repeated publish with the first receipt.
    await scenario('7-regalia-reset', 'Regalia alone is reset: the notice committed in Mail is untouched, and the repeated notice is a duplicate', async ({check, equal}) => {
      const host = await assemble('rg-mail-regalia-reset');
      const seededAfter = host.after, seeded = host.seeded;
      const {entry} = await host.act('committee_decided'), first = entry.receipt, firstBytes = wireBytes(entry.message);
      equal('first publish committed', [first.status, first.duplicate], ['committed', undefined]);
      // Mail as seen through its own tools and env.snapshot, before the reset.
      const mailBefore = await host.mail.infra.call('env.snapshot');
      const recordBefore = (await host.mail.agent.call('mail.get', {id: first.event_id})).message;
      const inboxBefore = await host.mail.inbox();
      equal('before the reset Mail holds the seeded message and the notice', inboxBefore.map(m => m.id), ['welcome', first.event_id]);
      // Reset Regalia only.
      const plBefore = await host.rg.infra.call('env.snapshot');
      const reset = await host.rg.infra.call('env.reset', {expected_version: plBefore.version});
      const plReset = await host.rg.infra.call('env.snapshot');
      equal('env.reset of Regalia is ready and names only Regalia', [reset.status, reset.reset_scope], ['ready', 'regalia']);
      equal('Regalia is in a new epoch at revision 0', [plReset.version.epoch, plReset.version.revision], [plBefore.version.epoch + 1, 0]);
      check('Regalia is back at its loaded seed: cp-1 proposed again and its notice gone', cp1(plReset.snapshot).status === 'proposed' &&
        plReset.snapshot.data.notices.length === seeded && (await host.rg.agent.call('regalia.outbound', {})).total === seeded);
      // Mail after the Regalia-only reset.
      const mailAfterReset = await host.mail.infra.call('env.snapshot');
      equal('Mail\'s version is unchanged by the Regalia reset', mailAfterReset.version, mailBefore.version);
      equal('Mail\'s data is unchanged by the Regalia reset', mailAfterReset.snapshot.data, mailBefore.snapshot.data);
      equal('Mail\'s event receipts are unchanged by the Regalia reset', mailAfterReset.snapshot.receipts, mailBefore.snapshot.receipts);
      equal('mail.get still returns the same record', (await host.mail.agent.call('mail.get', {id: first.event_id})).message, recordBefore);
      equal('mail.search still returns the same inbox', await host.mail.inbox(), inboxBefore);
      // The same Regalia event again, at the same clock value (Core cleared its event receipts with the reset).
      host.after = seededAfter;
      const again = await host.act('committee_decided'), second = again.entry.receipt, secondBytes = wireBytes(again.entry.message);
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
      const plEnd = await host.rg.snapshot();
      equal('Regalia holds the repeated decision and its notice', [cp1(plEnd).status, plEnd.data.notices.at(-1).id, plEnd.data.notices.length], ['approved', entry.notice_id, seeded + 1]);
      return {run_id: host.runId, notice_id: entry.notice_id,
        first: {regalia_version: plBefore.version, event_id: 'evt-cp-1', wire_bytes: firstBytes.length, wire_sha256: sha(firstBytes), publish_request_id: entry.request_id, receipt: brief(first)},
        regalia_reset: {status: reset.status, reset_scope: reset.reset_scope, version_before: plBefore.version, version_after: plReset.version,
          notices_before: plBefore.snapshot.data.notices.length, notices_after: plReset.snapshot.data.notices.length, proposal_after_reset: cp1(plReset.snapshot)},
        mail_after_regalia_reset: {version_before: mailBefore.version, version_after: mailAfterReset.version, data_unchanged: true, mail_get: recordBefore, inbox_ids: inboxBefore.map(m => m.id)},
        repeated: {regalia_version: (await host.rg.infra.call('env.snapshot')).version, event_id: 'evt-cp-1', notice_id: again.entry.notice_id, wire_bytes: secondBytes.length, wire_sha256: sha(secondBytes),
          publish_request_id: again.entry.request_id, receipt: brief(second)},
        mail_at_end: {version: mailEnd.version, records_for_notice: records.map(m => m.id), inbox_ids: (await host.mail.inbox()).map(m => m.id)}};
    });

    const report = {passed: true, workflow: 'regalia-notices-to-mail', generated_at: new Date().toISOString(), versions,
      command: 'node apps/regalia/examples/mail-workflow/run.cjs --evidence apps/regalia/evidence/mail-workflow',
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
    console.log('PASS: ' + report.checks + ' checks in ' + report.cases.length + ' Regalia-to-Mail cases; Regalia ' + report.versions.regalia + ', Mail ' + report.versions.mail +
      ', runtime ' + report.versions.runtime + ', router ' + report.versions.router + '.');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
