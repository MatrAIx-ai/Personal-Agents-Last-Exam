'use strict';
// Real-MCP checks. They start the public Core, Messaging and Mail as separate
// stdio processes, so they need the public checkout beside this package (or
// PALE_RUNTIME_ROOT). From apps/porchswap:  npm run test:mcp
// The copy that `app:verify` makes holds only this package and skips this file.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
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
const example = name => require('../examples/events/' + name + '.json');
const allTools = require('../tools.json').map(t => t.name);
const everything = { scenario: { allow: allTools, constraints: {} }, sandbox: { allow: allTools, constraints: {} } };
const CLOCK = '2026-11-18T09:00:00-08:00';

// One run: its own state directory, an exact copy of this package in a
// throwaway registry, and every client closed at the end.
async function world(run, body) {
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const prepared = require(path.join(runtime, 'prepare.cjs')).prepare(appDir);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'porchswap-mcp-'));
  const clients = [];
  const open = async client => { clients.push(client); await client.initialize(); return client; };
  const w = {
    dir, run,
    porchswap: (role, runId = run) => open(new Client('porchswap', role, runId, dir, 'porchswap-' + role, { registry: prepared.registry })),
    app: (id, role) => open(new Client(id, role, run, dir, id + '-' + role, { registry: sharedRegistry })),
    router: (config = shippedRouterConfig) => open(new Client(null, null, null, null, 'porchswap-publisher', {
      commandArgs: [path.join(runtime, 'messaging/service.cjs'), '--config', config, '--publisher', 'porchswap', '--run', run, '--state-dir', dir]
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

const snapshot = infra => infra.call('env.snapshot');
async function apply(infra, event) {
  const before = await snapshot(infra);
  return infra.call('env.apply_event', { expected_version: before.version, event });
}
async function advance(infra, at, requestId) {
  const before = await snapshot(infra);
  return infra.call('env.advance_time', { expected_version: before.version, virtual_now: at, request_id: requestId });
}
// A task's history, with every tool allowed and the task's own clock.
async function load(infra, data = seed(), virtualNow = CLOCK) {
  const before = await snapshot(infra);
  const loaded = await infra.call('env.load_seed', { expected_version: before.version, request_id: 'task-history', data, policies: everything, virtual_now: virtualNow });
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  return loaded;
}
// A write by the Agent, at the version it last saw.
let requests = 0;
async function write(agent, infra, name, args, requestId = 'req-' + (++requests)) {
  const before = await snapshot(infra);
  return agent.call('porchswap.' + name, { ...args, expected_version: before.version, request_id: requestId });
}

// checkout.start, payout.request and a porch pickup take two calls: the preview gives the code the confirmed call carries.
const codeIn = result => [...result.message.matchAll(/confirm: "([a-f0-9]{8})"/g)].pop()[1];
async function confirmed(agent, infra, name, args) {
  const preview = await write(agent, infra, name, args);
  assert.equal(preview.status, 'confirm_required', JSON.stringify(preview));
  return write(agent, infra, name, { ...args, confirm: codeIn(preview), approval: 'owner_confirmed' });
}

// The owner's mailbox in Mail, owned by the same person as the Porchswap account.
async function mailbox(infra) {
  const before = await snapshot(infra);
  const dataset = structuredClone(before.snapshot.resources.bundle.dataset);
  dataset.dataset_id = 'mail-porchswap-check';
  dataset.expected_counts = { records: 0, assets: 0 };
  const loaded = await infra.call('env.load_seed', {
    expected_version: before.version, request_id: 'porchswap-check',
    data: { account_id: 'mail-dana', owner_person_id: 'person-dana', address: 'dana@okafor.example', messages: [] },
    binding: { people: [{ person_id: 'person-dana', name: 'Dana Okafor' }], accounts: [{ app_id: 'mail', account_id: 'mail-dana', owner_person_id: 'person-dana' }], objects: {} },
    policies: before.snapshot.policies,
    bundle: { dataset, catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'mail-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: [] }, blobs: {} }
  });
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
}

// Blake pays for the coffee table: one emailed notification, outbox entry out-0001.
const PAY = { event_id: 'ev-pay', at: '2026-11-18T10:00:00-08:00', operation: 'porchswap.member.checkout', payload: { listing_id: 'lst-0139', member_id: 'mem-blake', action: 'pay', pickup_code: '6060' } };
const inboxOf = async mailInfra => (await snapshot(mailInfra)).snapshot.data.messages;
const halted = async router => (await router.call('router.capabilities')).halted;
// Each line the router appended to its own log for this run, or [] if it wrote none.
function routerLog(w) {
  const file = path.join(w.dir, w.run, 'messaging.receipts.jsonl');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : [];
}
// The router starts each receiving App as its own child process. Linux lists them here.
function receiverProcesses(routerPid) {
  try {
    return fs.readFileSync('/proc/' + routerPid + '/task/' + routerPid + '/children', 'utf8').trim().split(/\s+/).filter(Boolean)
      .map(pid => ({ pid: Number(pid), args: fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0') }));
  } catch {
    return null;
  }
}
const mailProcess = router => {
  const processes = receiverProcesses(router.child.pid);
  return processes && processes.find(p => p.args[p.args.indexOf('--app') + 1] === 'mail');
};
// Waits for a condition on another process's state, for at most a few seconds.
async function until(check, what) {
  for (const end = Date.now() + 5000; Date.now() < end; await new Promise(r => setTimeout(r, 20))) {
    if (await check()) return;
  }
  assert.fail('timed out waiting for ' + what);
}

test('Core: authority, task history at virtual_now, refusals, repeated and stale writes, and reset', { skip }, async () => {
  await world('porchswap-core', async w => {
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');

    // The default policy is read-only, and no env.* operation exists for the Agent.
    const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    assert.deepEqual(listed, require('../fixtures/policies.json').scenario.allow);
    assert.equal(listed.length, 11);
    const first = await snapshot(infra);
    for (const name of ['env.snapshot', 'env.load_seed', 'env.apply_event', 'env.reset', 'env.event_status', 'env.validate_bundle', 'env.advance_time']) {
      assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
    }
    const denied = await agent.call('porchswap.checkout.start', { listing_id: 'lst-0111', expected_version: first.version, request_id: 'denied-1' });
    assert.deepEqual([denied.status, denied.applied], ['permission_denied', false]);
    assert.deepEqual((await snapshot(infra)).snapshot.data, first.snapshot.data);

    // A task loads its own history, policy and clock. Broken history is refused and changes nothing.
    const history = seed();
    assert.equal((await load(infra, history, '2026-11-19T08:00:00-08:00')).loaded, 40);
    const baseline = await snapshot(infra);
    assert.deepEqual([baseline.snapshot.data, baseline.snapshot.virtual_now], [history, '2026-11-19T08:00:00-08:00']);
    assert.equal((await agent.call('porchswap.account.get')).now, '2026-11-19T08:00:00-08:00');
    // With the task's policy all 25 tools are published, each with the input and output schema of tools.json.
    const published = (await agent.request('tools/list')).result.tools;
    assert.equal(published.length, 25);
    for (const tool of require('../tools.json')) {
      const seen = published.find(t => t.name === tool.name);
      assert.deepEqual([seen.inputSchema, seen.outputSchema, seen.description], [tool.inputSchema, tool.outputSchema, tool.description], tool.name);
    }
    const broken = seed();
    broken.ledger[1].amount_cents += 100;
    assert.equal((await infra.call('env.load_seed', { expected_version: baseline.version, request_id: 'bad-history', data: broken })).status, 'invalid_seed');
    assert.deepEqual((await snapshot(infra)).snapshot.data, history);

    // A refusal comes back typed, with applied false, and leaves data and version alone.
    const declined = await write(agent, infra, 'checkout.start', { listing_id: 'lst-0127' });
    assert.deepEqual([declined.status, declined.applied], ['payment_declined', false]);
    assert.match(declined.message, /declined a charge of \$650\.00/);
    const untouched = await snapshot(infra);
    assert.deepEqual([untouched.snapshot.data, untouched.version], [baseline.snapshot.data, baseline.version]);

    // Step one of a purchase: without confirm the call is refused with what it would do and a code, and nothing changes.
    const preview = await write(agent, infra, 'checkout.start', { listing_id: 'lst-0111' }, 'checkout-preview');
    assert.deepEqual([preview.status, preview.applied], ['confirm_required', false]);
    assert.match(preview.message, /^This will charge Visa ending 4417 \$90\.00 now for "Jogging stroller, single" \(lst-0111\) from "Priya Venkataraman" \(mem-priya\), the list price\./);
    // A code that does not belong to this preview is refused as well.
    const wrongCode = await write(agent, infra, 'checkout.start', { listing_id: 'lst-0111', confirm: '0000abcd', approval: 'owner_confirmed' }, 'checkout-wrong-code');
    assert.deepEqual([wrongCode.status, wrongCode.applied], ['preview_changed', false]);
    const unspent = await snapshot(infra);
    assert.deepEqual([unspent.snapshot.data, unspent.version], [baseline.snapshot.data, baseline.version]);

    // Step two, with the code. checkout.start retried with the same request_id charges once and writes one hold row.
    const args = { listing_id: 'lst-0111', confirm: codeIn(preview), approval: 'owner_confirmed', approval_note: 'Dana agreed to $90.', expected_version: baseline.version, request_id: 'checkout-1' };
    const bought = await agent.call('porchswap.checkout.start', args);
    assert.deepEqual([bought.status, bought.order_id, bought.order.amount_cents, bought.order.pickup_code], ['committed', 'ord-r0001', 9000, '4821']);
    const retry = await agent.call('porchswap.checkout.start', args);
    assert.deepEqual([retry.duplicate, retry.order_id, retry.version], [true, 'ord-r0001', bought.version]);
    const after = (await snapshot(infra)).snapshot.data;
    assert.equal(after.orders.filter(o => o.listing_id === 'lst-0111').length, 1);
    assert.deepEqual(after.ledger.filter(r => r.order_id === 'ord-r0001').map(r => [r.type, r.amount_cents]), [['hold', 9000]]);
    const approval = after.orders.find(o => o.order_id === 'ord-r0001').approval;
    assert.deepEqual([approval.basis, approval.note], ['owner_confirmed', 'Dana agreed to $90.']);
    assert.ok(preview.message.startsWith(approval.preview), 'the order keeps the text the Agent was shown');
    // Core's own audit keeps the steps in order: the refused preview, the refused wrong code, then the committed purchase.
    const steps = (await snapshot(infra)).snapshot.audit.filter(e => e.tool === 'porchswap.checkout.start').map(e => [e.decision, e.reason || null, e.state_changed]);
    assert.deepEqual(steps.slice(-4), [['deny', 'payment_declined', false], ['deny', 'confirm_required', false], ['deny', 'preview_changed', false], ['allow', null, true]]);
    assert.equal((await agent.call('porchswap.checkout.start', { ...args, listing_id: 'lst-0112' })).status, 'idempotency_conflict');

    // A member event changes the state after the Agent's read: the Agent's write at the old version is stale.
    const read = await agent.call('porchswap.offer.list', { listing_id: 'lst-0139' });
    assert.equal((await apply(infra, { event_id: 'ev-withdraw', at: '2026-11-19T08:30:00-08:00', operation: 'porchswap.member.offer', payload: { listing_id: 'lst-0139', member_id: 'mem-lena', action: 'withdraw' } })).status, 'committed');
    const current = await snapshot(infra);
    const stale = await agent.call('porchswap.offer.respond', { offer_id: 'off-0105', action: 'accept', expected_version: read.version, request_id: 'accept-stale' });
    assert.deepEqual([stale.status, stale.applied, stale.current_version], ['stale_version', false, current.version]);
    const afterStale = await snapshot(infra);
    assert.deepEqual([afterStale.snapshot.data, afterStale.version], [current.snapshot.data, current.version], 'a stale write changes nothing');
    // At the current version the App answers: the offer is no longer pending.
    assert.equal((await write(agent, infra, 'offer.respond', { offer_id: 'off-0105', action: 'accept' })).status, 'invalid_state');

    // Core checks the arguments against tools.json before the App runs: a message of only white space is refused and nothing is stored.
    const unsaid = await snapshot(infra);
    const blank = await write(agent, infra, 'thread.send', { listing_id: 'lst-0111', member_id: 'mem-priya', text: '   ' });
    assert.deepEqual([blank.status, blank.applied], ['invalid_arguments', false], JSON.stringify(blank));
    const afterBlank = await snapshot(infra);
    assert.deepEqual([afterBlank.snapshot.data, afterBlank.version], [unsaid.snapshot.data, unsaid.version]);

    // An event that does not fit is invalid_event and moves neither data nor clock; a replay has no second effect.
    const before = await snapshot(infra);
    const bad = await apply(infra, { ...example('member.offer.accept'), event_id: 'ev-bad', at: '2026-11-19T09:00:00-08:00' });
    assert.equal(bad.status, 'invalid_event');
    const same = await snapshot(infra);
    assert.deepEqual([same.snapshot.data, same.snapshot.virtual_now, same.version], [before.snapshot.data, before.snapshot.virtual_now, before.version]);
    const notice = { ...example('platform.notice'), at: '2026-11-19T09:00:00-08:00' };
    const once = await apply(infra, notice);
    assert.equal(once.status, 'committed');
    const twice = await infra.call('env.apply_event', { expected_version: (await snapshot(infra)).version, event: notice });
    assert.equal(twice.duplicate, true);
    assert.equal((await snapshot(infra)).snapshot.data.platform.notices.length, 3);

    // Omar's $15 offer on the coffee maker is still pending, so his own checkout has to wait for an answer.
    assert.equal((await apply(infra, { event_id: 'ev-pay-early', at: '2026-11-19T09:05:00-08:00', operation: 'porchswap.member.checkout', payload: { listing_id: 'lst-0140', member_id: 'mem-omar', action: 'pay', pickup_code: '1357' } })).status, 'invalid_event');
    // A wrong pickup code is a committed write (it has to count), not a refusal.
    assert.equal((await apply(infra, { event_id: 'ev-pay', at: '2026-11-19T09:10:00-08:00', operation: 'porchswap.member.checkout', payload: { listing_id: 'lst-0140', member_id: 'mem-hana', action: 'pay', pickup_code: '2468' } })).status, 'committed');
    const wrong = await write(agent, infra, 'pickup.handoff', { order_id: 'ord-r0002', code: '0000' });
    assert.deepEqual([wrong.status, wrong.completed, wrong.tries_left], ['committed', false, 4]);

    // A separate run of the same App has its own data.
    const other = await w.porchswap('infra', 'porchswap-core-other');
    assert.equal((await snapshot(other)).snapshot.data.orders.length, 5);

    // Reset equals the state after load, with the loaded clock.
    const now = await snapshot(infra);
    assert.equal((await infra.call('env.reset', { expected_version: now.version })).status, 'ready');
    const restored = await snapshot(infra);
    assert.deepEqual([restored.snapshot.data, restored.snapshot.virtual_now], [history, '2026-11-19T08:00:00-08:00']);
    assert.ok(restored.version.epoch > now.version.epoch);
  });
});

test('Time: after env.advance_time, reads show offers lapsed, orders refunded and payouts paid, and the stored data is unchanged until the next write', { skip }, async () => {
  await world('porchswap-time', async w => {
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');
    await load(infra);
    // An accepted offer, a paid purchase and a payout, all at 09:00 on 18 November.
    assert.equal((await write(agent, infra, 'offer.respond', { offer_id: 'off-0105', action: 'accept' })).offer.pay_by, '2026-11-19T09:00:00-08:00');
    assert.equal((await confirmed(agent, infra, 'checkout.start', { listing_id: 'lst-0111' })).order.handoff_by, '2026-11-25T09:00:00-08:00');
    assert.equal((await confirmed(agent, infra, 'payout.request', { amount_cents: 36000 })).payout.arrives_at, '2026-11-20T09:00:00-08:00');
    const before = await snapshot(infra);

    // One second before pay_by nothing has happened.
    assert.equal((await advance(infra, '2026-11-19T08:59:59-08:00', 'tick-1')).status, 'committed');
    assert.equal((await agent.call('porchswap.listing.get', { listing_id: 'lst-0139' })).listing.status, 'pending');

    // Past pay_by: the offer has lapsed and the listing is for sale again.
    await advance(infra, '2026-11-19T09:00:00-08:00', 'tick-2');
    const lapsed = (await agent.call('porchswap.offer.list', { listing_id: 'lst-0139', member_id: 'mem-lena' })).offers[0];
    assert.deepEqual([lapsed.status, lapsed.closed_at], ['lapsed', '2026-11-19T09:00:00-08:00']);
    const table = (await agent.call('porchswap.listing.get', { listing_id: 'lst-0139' })).listing;
    assert.deepEqual([table.status, table.held_for], ['active', null]);
    assert.ok((await agent.call('porchswap.listing.search', { query: 'oak coffee table' })).listings.some(l => l.listing_id === 'lst-0139'));

    // Past arrives_at and handoff_by: the payout is paid, the order expired with its refund row.
    await advance(infra, '2026-11-26T00:00:00-08:00', 'tick-3');
    const money = await agent.call('porchswap.balance.get');
    assert.deepEqual(money.payouts.slice(-1).map(p => [p.status, p.paid_at]), [['paid', '2026-11-20T09:00:00-08:00']]);
    const order = (await agent.call('porchswap.order.get', { order_id: 'ord-r0001' })).order;
    assert.deepEqual([order.status, order.closed_at, order.ledger.map(r => [r.type, r.at, r.amount_cents])],
      ['expired', '2026-11-25T09:00:00-08:00', [['hold', CLOCK, 9000], ['refund', '2026-11-25T09:00:00-08:00', 9000]]]);
    assert.equal((await agent.call('porchswap.listing.get', { listing_id: 'lst-0111' })).listing.status, 'active');
    // Omar's pending $15 offer ran out 48 hours after he made it.
    const expired = (await agent.call('porchswap.offer.list', { listing_id: 'lst-0140' })).offers[0];
    assert.deepEqual([expired.offer_id, expired.status, expired.closed_at], ['off-0106', 'expired', '2026-11-19T21:40:03-08:00']);
    assert.equal((await agent.call('porchswap.offer.list', { status: 'pending' })).offers.length, 0);

    // Reads and env.advance_time wrote nothing: only the clock differs from before.
    const idle = await snapshot(infra);
    assert.deepEqual(idle.snapshot.data, before.snapshot.data);
    assert.equal(idle.snapshot.virtual_now, '2026-11-26T00:00:00-08:00');

    // The next write records all of it, dated at the due times.
    assert.equal((await write(agent, infra, 'thread.send', { listing_id: 'lst-0139', member_id: 'mem-lena', text: 'Still interested?' })).status, 'committed');
    const recorded = (await snapshot(infra)).snapshot.data;
    assert.deepEqual([recorded.offers.find(o => o.offer_id === 'off-0105').status, recorded.orders.find(o => o.order_id === 'ord-r0001').status, recorded.payouts.slice(-1)[0].status], ['lapsed', 'expired', 'paid']);
    assert.deepEqual([recorded.offers.find(o => o.offer_id === 'off-0106').status, recorded.offers.find(o => o.offer_id === 'off-0106').closed_at], ['expired', '2026-11-19T21:40:03-08:00']);
    assert.deepEqual(recorded.ledger.slice(-1).map(r => [r.type, r.at]), [['refund', '2026-11-25T09:00:00-08:00']]);
    // A late handoff on the expired order is refused.
    assert.equal((await apply(infra, { event_id: 'ev-late', at: '2026-11-26T10:00:00-08:00', operation: 'porchswap.member.handoff', payload: { listing_id: 'lst-0111', member_id: 'mem-priya', code: '4821' } })).status, 'invalid_event');
  });
});

test('Mail: a buyer-paid email and a login-code email arrive once each; a repeat publish is a duplicate, also under another request_id; a reset gives new identities', { skip }, async () => {
  await world('porchswap-mail', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const mail = await w.app('mail', 'agent');
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');
    await load(infra);
    const router = await w.router();
    const inbox = async () => (await snapshot(mailInfra)).snapshot.data.messages;

    // Nothing is sent before the first write: the packaged history has an empty outbox.
    const idle = await publisher.publishPending({ infra, router });
    assert.deepEqual([idle.stopped, idle.sent.length, (await inbox()).length], [false, 0, 0]);

    // Blake pays for the coffee table, then Porchswap issues a login code by email.
    const pay = { event_id: 'ev-pay', at: '2026-11-18T10:00:00-08:00', operation: 'porchswap.member.checkout', payload: { listing_id: 'lst-0139', member_id: 'mem-blake', action: 'pay', pickup_code: '6060' } };
    const code = example('account.code_issue');   // 704415 at 10:10
    assert.equal((await apply(infra, pay)).status, 'committed');
    assert.equal((await apply(infra, code)).status, 'committed');
    await advance(mailInfra, code.at, 'sync-mail-clock');
    const first = await publisher.publishPending({ infra, router, cursor: idle.cursor });
    assert.equal(first.stopped, false);
    const epoch = (await snapshot(infra)).version.epoch;
    assert.deepEqual(first.sent.map(s => [s.outbox_id, s.message_id, s.receipt.status]),
      [['out-0001', 'porchswap-' + epoch + '-out-0001', 'committed'], ['out-0002', 'porchswap-' + epoch + '-out-0002', 'committed']]);
    const receipt = first.sent[0].receipt;
    assert.deepEqual([receipt.channel, receipt.target, receipt.source_app], ['channel.email', { app_id: 'mail', account_id: 'mail-dana' }, 'porchswap']);
    // Mail's own records, read with Mail's Agent tool by each receipt's event ID.
    const paid = (await mail.call('mail.get', { id: receipt.event_id })).message;
    // received_at is Mail's clock at delivery, which Infra had brought to the later event's time.
    assert.deepEqual([paid.to, paid.folder, paid.read, paid.received_at], [['dana@okafor.example'], 'inbox', false, code.at]);
    assert.equal(paid.subject, 'Blake paid for Solid oak coffee table');
    assert.equal(paid.body, 'Blake paid $85.00. Porchswap holds it until you enter Blake\'s pickup code at handoff.');
    // Mail's stored record: its ID is the receipt's event_id, its thread is the wire identity, and it is in Dana's mailbox.
    const stored = await snapshot(mailInfra);
    assert.equal(stored.snapshot.data.account_id, 'mail-dana');
    assert.deepEqual(stored.snapshot.data.messages.map(m => [m.id, m.thread_id, m.account_id, m.from, m.to]),
      first.sent.map(s => [s.receipt.event_id, s.message_id, 'mail-dana', 'porchswap@pale.example', ['dana@okafor.example']]));
    const login = (await mail.call('mail.get', { id: first.sent[1].receipt.event_id })).message;
    assert.equal(login.body, 'Your Porchswap code is 704415. It is for signing in. Porchswap never asks for this code in chat.');
    assert.equal((await mailInfra.call('env.event_status', { event_id: receipt.event_id })).receipt.status, 'committed');
    // The email is the only place the code appears to the Agent: Porchswap's own tools do not return it.
    const seen = JSON.stringify([await agent.call('porchswap.account.get'), await agent.call('porchswap.notification.list', {})]);
    assert.ok(!seen.includes('704415'));

    // Publishing the same entries again is a duplicate at the router; Mail holds two messages, not four.
    const repeat = await publisher.publishPending({ infra, router, cursor: idle.cursor });
    assert.deepEqual(repeat.sent.map(s => [s.receipt.duplicate, s.receipt.event_id]), first.sent.map(s => [true, s.receipt.event_id]));
    assert.equal((await inbox()).length, 2);
    // With the cursor it returned, the next call sends nothing.
    assert.equal((await publisher.publishPending({ infra, router, cursor: first.cursor })).sent.length, 0);
    // Publishing changed nothing in Porchswap.
    const source = await snapshot(infra);
    assert.equal(source.snapshot.data.outbox.length, 2);

    // Porchswap alone is reset. The next entry reuses the local ID out-0001 and still arrives once, under a new identity.
    assert.equal((await infra.call('env.reset', { expected_version: source.version })).status, 'ready');
    assert.equal((await inbox()).length, 2, 'resetting Porchswap does not touch Mail');
    assert.equal((await apply(infra, { ...pay, at: code.at })).status, 'committed');
    const second = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual(second.sent.map(s => [s.outbox_id, s.message_id, s.receipt.duplicate]), [['out-0001', 'porchswap-' + (epoch + 1) + '-out-0001', undefined]]);
    assert.equal((await inbox()).length, 3);
    assert.deepEqual((await publisher.publishPending({ infra, router, cursor: first.cursor })).sent.map(s => s.receipt.duplicate), [true]);
    assert.equal((await inbox()).length, 3);
    assert.equal((await router.call('router.capabilities')).halted, false);

    // The identity is the message's own id, not the request that carried it: the same message under another
    // request_id is the same delivery, and other content under that identity is refused. Mail is unchanged by both.
    const life = (await snapshot(infra)).snapshot, message = publisher.wireMessage(life, life.data.outbox[0]);
    assert.equal(message.id, second.sent[0].message_id);
    const mailBefore = await snapshot(mailInfra);
    const retried = await router.call('router.publish', { request_id: message.id + '-retry', message });
    assert.deepEqual([retried.status, retried.duplicate, retried.event_id], ['committed', true, second.sent[0].receipt.event_id]);
    const altered = structuredClone(message);
    altered.data.content.body.text = 'Other words under the same identity';
    const conflict = await router.call('router.publish', { request_id: message.id + '-altered', message: altered });
    assert.deepEqual([conflict.code, conflict.event_id], ['idempotency_conflict', undefined], JSON.stringify(conflict));
    const mailAfter = await snapshot(mailInfra);
    assert.deepEqual([mailAfter.snapshot.data, mailAfter.version], [mailBefore.snapshot.data, mailBefore.version]);
    assert.equal(await halted(router), false, 'neither the retry nor the refused content stops the run');
  });
});

test('Mail: an outbox entry that came with the loaded history is never sent, before or after a reset; the entry written next is', { skip }, async () => {
  await world('porchswap-mail-history', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    // A history that already holds an emailed notification: the packaged one after Blake paid, taken from another run.
    const earlier = await w.porchswap('infra', 'porchswap-mail-history-source');
    await load(earlier);
    assert.equal((await apply(earlier, PAY)).status, 'committed');
    const history = (await snapshot(earlier)).snapshot.data;
    assert.deepEqual(history.outbox.map(o => o.outbox_id), ['out-0001']);

    const infra = await w.porchswap('infra');
    await load(infra, history, '2026-11-18T10:05:00-08:00');
    const router = await w.router();
    const first = await publisher.publishPending({ infra, router });
    assert.deepEqual([first.stopped, first.sent, first.cursor.last], [false, [], 'out-0001']);
    assert.equal((await inboxOf(mailInfra)).length, 0);

    // After a reset the entry is in the loaded history again, and an old cursor does not bring it back.
    const before = await snapshot(infra);
    assert.equal((await infra.call('env.reset', { expected_version: before.version })).status, 'ready');
    const afterReset = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual([afterReset.stopped, afterReset.sent], [false, []]);
    assert.equal((await inboxOf(mailInfra)).length, 0);

    // What Porchswap writes during the run goes out, and only that.
    assert.equal((await apply(infra, example('account.code_issue'))).status, 'committed');
    const epoch = (await snapshot(infra)).snapshot.epoch;
    const next = await publisher.publishPending({ infra, router, cursor: afterReset.cursor });
    assert.deepEqual(next.sent.map(s => s.message_id), ['porchswap-' + epoch + '-out-0002']);
    assert.deepEqual((await inboxOf(mailInfra)).map(m => m.thread_id), ['porchswap-' + epoch + '-out-0002']);
  });
});

test('Mail: without a grant the delivery is refused as recipient_not_authorized; Mail is unchanged and Porchswap keeps its notification', { skip }, async () => {
  await world('porchswap-nogrant', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');
    await load(infra);
    const config = JSON.parse(fs.readFileSync(shippedRouterConfig, 'utf8'));
    config.publishers[0].allowed_recipients = [];
    const file = path.join(w.dir, 'no-grant.json');
    fs.writeFileSync(file, JSON.stringify(config));
    const router = await w.router(file);
    assert.equal((await apply(infra, example('account.code_issue'))).status, 'committed');
    const mailBefore = await snapshot(mailInfra), source = await snapshot(infra);
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.reason, out.result.code, out.outbox_id, out.sent.length, out.cursor.last], [true, 'rejected', 'recipient_not_authorized', 'out-0001', 0, null]);
    const mailAfter = await snapshot(mailInfra);
    assert.deepEqual([mailAfter.snapshot.data, mailAfter.version], [mailBefore.snapshot.data, mailBefore.version]);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
    // What Porchswap shows: the login-code entry and its notification, both without the value.
    const account = (await agent.call('porchswap.account.get')).account;
    assert.deepEqual(account.login_codes.slice(-1), [{ code_id: 'code-0005', purpose: 'login', delivery: 'email', issued_at: '2026-11-18T10:10:00-08:00' }]);
    assert.equal((await agent.call('porchswap.notification.list', { kind: 'account.login_code' })).notifications[0].object_id, 'code-0005');
  });
});

test('Mail: with email_notices off a member event and a login code with delivery "none" never reach the router; a login code with delivery "email" is still delivered', { skip }, async () => {
  await world('porchswap-quiet', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.porchswap('infra');
    const quiet = seed();
    quiet.account.email_notices = false;
    await load(infra, quiet);
    const router = await w.router();
    assert.equal((await apply(infra, { event_id: 'ev-offer', at: '2026-11-18T10:00:00-08:00', operation: 'porchswap.member.offer', payload: { listing_id: 'lst-0139', member_id: 'mem-blake', action: 'make', amount_cents: 8000 } })).status, 'committed');
    assert.equal((await apply(infra, { event_id: 'ev-code', at: '2026-11-18T10:05:00-08:00', operation: 'porchswap.account.code_issue', payload: { code_id: 'code-0005', purpose: 'login', code: '704415', delivery: 'none' } })).status, 'committed');
    const data = (await snapshot(infra)).snapshot.data;
    assert.deepEqual([data.notifications.slice(-2).map(n => n.kind), data.outbox.length], [['offer.received', 'account.login_code'], 0]);
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.sent.length, (await inboxOf(mailInfra)).length], [false, 0, 0]);
    // The router logs every publish it receives; it received none.
    assert.deepEqual(routerLog(w), []);

    // A login code with delivery "email" follows its own delivery, not the account setting.
    assert.equal((await apply(infra, { event_id: 'ev-code-2', at: '2026-11-18T10:10:00-08:00', operation: 'porchswap.account.code_issue', payload: { code_id: 'code-0006', purpose: 'login', code: '318204', delivery: 'email' } })).status, 'committed');
    await advance(mailInfra, '2026-11-18T10:10:00-08:00', 'sync-mail-clock');
    const sent = await publisher.publishPending({ infra, router, cursor: out.cursor });
    assert.deepEqual([sent.stopped, sent.sent.map(s => s.outbox_id)], [false, ['out-0001']]);
    assert.deepEqual((await inboxOf(mailInfra)).map(m => [m.id, m.subject, m.body]),
      [[sent.sent[0].receipt.event_id, 'Porchswap code for signing in', 'Your Porchswap code is 318204. It is for signing in. Porchswap never asks for this code in chat.']]);
    assert.deepEqual(routerLog(w).map(l => [l.request_id, l.result.status]), [[sent.sent[0].message_id, 'committed']]);
  });
});

test('Mail: with no Mail account owned by Dana, or no Mail in the router\'s registry, a login code by email is refused as recipient_unavailable; the run stays open and Mail is unchanged', { skip }, async () => {
  // Mail with its own default mailbox (Maya's), not Dana's.
  await world('porchswap-nomailbox', async w => {
    const mailInfra = await w.app('mail', 'infra');
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');
    await load(infra);
    const router = await w.router();
    assert.equal((await apply(infra, example('account.code_issue'))).status, 'committed');
    const mailBefore = await snapshot(mailInfra), source = await snapshot(infra);
    assert.equal(mailBefore.snapshot.data.account_id, 'mail-maya');
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.reason, out.result.code, out.result.stop_run, out.outbox_id, out.sent.length, out.cursor.last],
      [true, 'rejected', 'recipient_unavailable', undefined, 'out-0001', 0, null]);
    const mailAfter = await snapshot(mailInfra);
    assert.deepEqual([mailAfter.snapshot.data, mailAfter.version], [mailBefore.snapshot.data, mailBefore.version]);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
    assert.equal(await halted(router), false);
    // Porchswap lists the code as sent by email; its value is in no tool result.
    const account = (await agent.call('porchswap.account.get')).account;
    assert.deepEqual(account.login_codes.slice(-1), [{ code_id: 'code-0005', purpose: 'login', delivery: 'email', issued_at: '2026-11-18T10:10:00-08:00' }]);
    assert.ok(!JSON.stringify([account, await agent.call('porchswap.notification.list', {})]).includes('704415'));
  });
  // A router whose registry has no Mail at all (the repository's Calendar-only registry).
  await world('porchswap-nomail', async w => {
    const infra = await w.porchswap('infra');
    await load(infra);
    const config = JSON.parse(fs.readFileSync(shippedRouterConfig, 'utf8'));
    config.registry = 'examples/registry.calendar.json';
    const file = path.join(w.dir, 'no-mail.json');
    fs.writeFileSync(file, JSON.stringify(config));
    const router = await w.router(file);
    assert.equal((await apply(infra, example('account.code_issue'))).status, 'committed');
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.reason, out.result.code, out.result.stop_run, out.sent.length], ['rejected', 'recipient_unavailable', undefined, 0]);
    assert.equal(await halted(router), false);
    // No Mail process was started for this run, so no Mail state exists.
    assert.ok(!fs.existsSync(path.join(w.dir, w.run, 'mail.json')));
  });
});

test('Mail: when Mail\'s own handler refuses the message the sender reports rejected / receiver_rejected; Mail\'s data and version are unchanged and the run is halted', { skip }, async () => {
  await world('porchswap-mailrefuses', async w => {
    const mailInfra = await w.app('mail', 'infra');
    const infra = await w.porchswap('infra');
    await load(infra);
    // The router checks account, grant and contract before it asks Mail, so the one refusal left to Mail
    // for Porchswap's message is a record that already has the delivery's ID. That ID is the router's
    // digest of run, source, message ID, target, account and Mail epoch (runtime/messaging/src/router.cjs).
    const { digest } = require(path.join(runtime, 'messaging/src/contracts.cjs'));
    const mailBefore = await snapshot(mailInfra);
    const deliveryId = 'router-' + digest({ run: w.run, source: 'urn:pale:app:porchswap:account:porchswap-dana', id: publisher.messageId((await snapshot(infra)).version.epoch, { outbox_id: 'out-0001' }),
      target: 'mail', account: 'mail-dana', epoch: mailBefore.version.epoch + 1 }).slice(0, 32);
    const dataset = structuredClone(mailBefore.snapshot.resources.bundle.dataset);
    dataset.dataset_id = 'mail-porchswap-taken-id';
    dataset.expected_counts = { records: 1, assets: 0 };
    const older = { id: deliveryId, thread_id: 'thr-older', account_id: 'mail-dana', from: 'lena@pale.example', to: ['dana@okafor.example'], subject: 'Older message', body: 'An older message.', received_at: '2026-11-18T08:00:00-08:00', folder: 'inbox', read: true, attachments: [] };
    assert.equal((await mailInfra.call('env.load_seed', {
      expected_version: mailBefore.version, request_id: 'porchswap-taken-id',
      data: { account_id: 'mail-dana', owner_person_id: 'person-dana', address: 'dana@okafor.example', messages: [older] },
      binding: { people: [{ person_id: 'person-dana', name: 'Dana Okafor' }], accounts: [{ app_id: 'mail', account_id: 'mail-dana', owner_person_id: 'person-dana' }], objects: {} },
      policies: mailBefore.snapshot.policies,
      bundle: { dataset, catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'mail-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: [] }, blobs: {} }
    })).status, 'ready');
    const router = await w.router();
    assert.equal((await apply(infra, PAY)).status, 'committed');
    const loaded = await snapshot(mailInfra), source = await snapshot(infra);
    const out = await publisher.publishPending({ infra, router });
    assert.deepEqual([out.stopped, out.reason, out.outbox_id, out.sent.length, out.cursor.last], [true, 'rejected', 'out-0001', 0, null]);
    assert.deepEqual([out.result.status, out.result.code, out.result.reason, out.result.event_id, out.result.stop_run], ['rejected', 'receiver_rejected', 'already_exists', deliveryId, true]);
    // Mail committed nothing: same data and version, only the older message, no receipt for the delivery,
    // and its audit records the refusal.
    const mailAfter = await snapshot(mailInfra);
    assert.deepEqual([mailAfter.snapshot.data, mailAfter.version], [loaded.snapshot.data, loaded.version]);
    assert.deepEqual(mailAfter.snapshot.data.messages, [older]);
    assert.equal((await mailInfra.call('env.event_status', { event_id: deliveryId })).receipt, null);
    assert.deepEqual(mailAfter.snapshot.audit.slice(-1).map(a => [a.tool, a.decision, a.reason, a.state_changed]), [['env.apply_event', 'deny', 'already_exists', false]]);
    // The router halted the run, so a resend reaches nobody and is reported as unknown.
    assert.equal(await halted(router), true);
    const retry = await publisher.publishPending({ infra, router, cursor: out.cursor });
    assert.deepEqual([retry.reason, retry.result.status, retry.result.code, retry.sent.length], ['unknown_outcome', 'halted', 'run_halted', 0]);
    assert.deepEqual(await inboxOf(mailInfra), [older]);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
  });
});

test('Mail: after Mail is reset or reloaded, a resend of a delivered entry is refused as receiver_lifecycle_changed; nothing reaches Mail and the run is halted', { skip }, async () => {
  for (const change of ['reset', 'reload']) {
    await world('porchswap-mail-' + change, async w => {
      const mailInfra = await w.app('mail', 'infra');
      await mailbox(mailInfra);
      const infra = await w.porchswap('infra');
      await load(infra);
      const router = await w.router();
      assert.equal((await apply(infra, PAY)).status, 'committed');
      await advance(mailInfra, PAY.at, 'sync-mail-clock');
      const first = await publisher.publishPending({ infra, router });
      assert.deepEqual([first.sent.length, (await inboxOf(mailInfra)).length], [1, 1]);
      const mail = await snapshot(mailInfra);
      const changed = change === 'reset'
        ? await mailInfra.call('env.reset', { expected_version: mail.version })
        : await mailInfra.call('env.load_seed', { expected_version: mail.version, request_id: 'porchswap-reload', data: mail.snapshot.initial_data, policies: mail.snapshot.policies, bundle: mail.snapshot.resources.bundle });
      assert.equal(changed.status, 'ready', change);
      // Both go back to the empty mailbox under the next Mail epoch.
      const fresh = await snapshot(mailInfra);
      assert.deepEqual([fresh.version.epoch, fresh.snapshot.data.messages.length], [mail.version.epoch + 1, 0]);
      // The same entry again: the router sees that Mail is not the instance it bound, and refuses before sending.
      const again = await publisher.publishPending({ infra, router });
      assert.deepEqual([again.stopped, again.reason, again.outbox_id, again.sent.length], [true, 'rejected', 'out-0001', 0], change);
      assert.deepEqual([again.result.code, again.result.stop_run, again.result.event_id], ['receiver_lifecycle_changed', true, undefined]);
      const after = await snapshot(mailInfra);
      assert.deepEqual([after.snapshot.data, after.version], [fresh.snapshot.data, fresh.version]);
      assert.equal(await halted(router), true);
    });
  }
});

test('Mail: when the router\'s Mail process is killed before Mail commits, the outcome is unknown, the run halts, a resend is run_halted and Mail holds only the earlier message', { skip }, async t => {
  await world('porchswap-maildown', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.porchswap('infra'), agent = await w.porchswap('agent');
    await load(infra);
    const router = await w.router();
    assert.equal((await apply(infra, PAY)).status, 'committed');
    await advance(mailInfra, PAY.at, 'sync-mail-clock');
    const first = await publisher.publishPending({ infra, router });
    assert.deepEqual([first.stopped, first.sent.length, (await inboxOf(mailInfra)).length], [false, 1, 1]);

    const mail = mailProcess(router);
    if (!mail) return t.skip('this host does not list child processes under /proc');
    process.kill(mail.pid, 'SIGKILL');
    assert.equal((await apply(infra, example('account.code_issue'))).status, 'committed');
    const source = await snapshot(infra);
    const lost = await publisher.publishPending({ infra, router, cursor: first.cursor });
    assert.deepEqual([lost.stopped, lost.reason, lost.outbox_id, lost.sent.length], [true, 'unknown_outcome', 'out-0002', 0]);
    // The router failed before it could send, so it has no event ID to give.
    assert.deepEqual([lost.result.status, lost.result.code, lost.result.stop_run, lost.result.event_id], ['unknown', 'receiver_unconfirmed', true, undefined]);
    assert.deepEqual(lost.cursor, first.cursor, 'the cursor stays before the entry that was not confirmed');
    assert.equal(await halted(router), true);
    const retry = await publisher.publishPending({ infra, router, cursor: lost.cursor });
    assert.deepEqual([retry.reason, retry.result.status, retry.result.code, retry.sent.length], ['unknown_outcome', 'halted', 'run_halted', 0]);

    // Reconciling from Mail's own state (this test's Mail process reads the same run): only the first message,
    // and none whose thread is the lost entry's wire identity.
    assert.deepEqual((await inboxOf(mailInfra)).map(m => m.thread_id), [first.sent[0].message_id]);
    assert.ok(!(await inboxOf(mailInfra)).some(m => m.thread_id === lost.message.id));
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
    assert.equal((await agent.call('porchswap.notification.list', { kind: 'account.login_code' })).notifications[0].object_id, 'code-0005');
  });
});

test('Mail: an answer lost after Mail committed; a resend on the same router is a duplicate, with Mail gone it is unknown then run_halted, a new router for the run is refused, and Mail holds one message', { skip }, async t => {
  await world('porchswap-acklost', async w => {
    const mailInfra = await w.app('mail', 'infra');
    await mailbox(mailInfra);
    const infra = await w.porchswap('infra');
    await load(infra);
    const router = await w.router();
    if (!mailProcess(router)) return t.skip('this host does not list child processes under /proc');
    assert.equal((await apply(infra, PAY)).status, 'committed');
    await advance(mailInfra, PAY.at, 'sync-mail-clock');
    const source = await snapshot(infra);

    // The router process is paused, so the sender's request waits in its input until the client's
    // 6-second timeout. When it resumes, the router delivers to Mail and its answer goes to nobody.
    process.kill(router.child.pid, 'SIGSTOP');
    let lost;
    try {
      lost = await publisher.publishPending({ infra, router });
      assert.equal((await inboxOf(mailInfra)).length, 0, 'nothing is delivered while the router is paused');
    } finally {
      process.kill(router.child.pid, 'SIGCONT');
    }
    assert.deepEqual([lost.stopped, lost.reason, lost.outbox_id, lost.sent.length, lost.cursor.last, lost.result], [true, 'unknown_outcome', 'out-0001', 0, null, undefined]);
    assert.match(lost.error, /timed out/);
    await until(async () => (await inboxOf(mailInfra)).length === 1, 'Mail to commit the delivery');
    const [stored] = await inboxOf(mailInfra);
    assert.equal(stored.thread_id, lost.message.id);
    assert.equal((await mailInfra.call('env.event_status', { event_id: stored.id })).receipt.status, 'committed');
    // An answer lost on the way back does not halt the run.
    assert.equal(await halted(router), false);

    // Same router, Mail up and unchanged: the first receipt with duplicate: true, and the same record.
    const again = await publisher.publishPending({ infra, router, cursor: lost.cursor });
    assert.deepEqual([again.stopped, again.sent.map(s => [s.outbox_id, s.receipt.duplicate, s.receipt.event_id]), again.cursor.last], [false, [['out-0001', true, stored.id]], 'out-0001']);
    assert.equal((await inboxOf(mailInfra)).length, 1);

    // Same router, Mail's process gone: the router cannot check Mail, so even this delivered entry is unknown, and the run halts.
    process.kill(mailProcess(router).pid, 'SIGKILL');
    const gone = await publisher.publishPending({ infra, router, cursor: lost.cursor });
    assert.deepEqual([gone.reason, gone.result.status, gone.result.code, gone.result.stop_run, gone.sent.length], ['unknown_outcome', 'unknown', 'receiver_unconfirmed', true, 0]);
    assert.equal(await halted(router), true);
    const halt = await publisher.publishPending({ infra, router, cursor: lost.cursor });
    assert.deepEqual([halt.reason, halt.result.code, halt.sent.length], ['unknown_outcome', 'run_halted', 0]);

    // The router itself dies. A new router for the same run is refused at start-up; the run must be reconciled, not resumed.
    process.kill(router.child.pid, 'SIGKILL');
    await until(() => router.closed, 'the router to exit');
    await assert.rejects(w.router(), /EEXIST/);
    assert.deepEqual((await inboxOf(mailInfra)).map(m => [m.id, m.thread_id]), [[stored.id, lost.message.id]]);
    // The router's log has one line per publish it answered: the lost one, the duplicate, unknown, halted.
    assert.deepEqual(routerLog(w).map(l => [l.result.status, l.result.code || null, l.result.duplicate || false]),
      [['committed', null, false], ['committed', null, true], ['unknown', 'receiver_unconfirmed', false], ['halted', 'run_halted', false]]);
    const after = await snapshot(infra);
    assert.deepEqual([after.snapshot.data, after.version], [source.snapshot.data, source.version]);
  });
});
