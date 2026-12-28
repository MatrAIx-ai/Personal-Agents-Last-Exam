// Offline development replay. Synthetic settlement only. No Hopline #171 debit.
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const crypto = require('node:crypto'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
assert.ok(process.env.PALE_ROOT, 'Set PALE_ROOT to a clean pinned PALE checkout.');
const root = fs.realpathSync(process.env.PALE_ROOT);
const pin = '43bb3f3ab2cf2c48863205ce97470c325d1ab6ca';
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
assert.equal(git('rev-parse', 'HEAD'), pin);
assert.equal(
  git(
    'status',
    '--porcelain',
    '--ignored',
    '-uall',
    '--',
    'runtime',
    'apps',
    'examples/apps',
    'apps.registry.json',
  ),
  '',
);
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const hash = (x) => crypto.createHash('sha256').update(x).digest('hex');
const receiptsFile = path.resolve(__dirname, '../demo/fare-wallet/evidence/runs/settlement.json');
const raw = fs.readFileSync(receiptsFile);
const fixtures = JSON.parse(raw);
assert.deepEqual(
  fixtures,
  JSON.parse(
    execFileSync('python3', ['-B', 'settlement.py'], {
      cwd: __dirname,
      encoding: 'utf8',
    }),
  ),
);
assert.deepEqual(
  fixtures.map((x) => x.variant),
  ['base', 'ratified'],
);
const names = ['assistant', 'Yun', 'staff'];
const who = (n) => 'person-' + n,
  account = (n) => 'messages-' + n;
const owner = (n) => ({ app_id: 'messages', account_id: account(n), owner_person_id: who(n) });
const binding = {
  people: names.map((name) => ({ name, person_id: who(name) })),
  accounts: names.map(owner),
  objects: {},
};
const thread = (n) => ({
  id: 'statement-' + n,
  title: n,
  participant_ids: [who('assistant'), who(n)],
  archived: false,
});
const wall = {
  id: 'staff-room',
  title: 'Staff room',
  participant_ids: names.map(who),
  archived: false,
};
const at = (minute) => '2026-08-31T09:' + minute + ':00+10:00';
let run;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fare-private-'));
const actors = new Set();
async function start(c) {
  actors.add(c);
  await c.initialize();
  return c;
}
async function stop(c) {
  await c.close();
  actors.delete(c);
}
async function inbox(n, dir, minute) {
  const open = (role) =>
    start(
      new Client('messages', role, run, dir, 'fare-' + role, {
        registry: path.join(root, 'apps.registry.json'),
      }),
    );
  const infra = await open('infra');
  const snapshot = () => infra.call('env.snapshot');
  const initial = await snapshot(),
    bundle = structuredClone(initial.snapshot.resources.bundle);
  bundle.dataset.expected_counts = { records: 0, assets: 0 };
  bundle.catalog.assets = [];
  bundle.blobs = {};
  const sender = n === 'assistant';
  const conversations = [thread(sender ? 'Yun' : n), wall];
  const data = { account_id: account(n), owner_person_id: who(n), messages: [], conversations };
  const policy = {
    allow: sender ? ['messages.send', 'messages.get', 'messages.outbound'] : ['messages.get'],
    constraints: {},
  };
  const ready = await infra.call('env.load_seed', {
    request_id: 'seed-' + n,
    expected_version: initial.version,
    virtual_now: at(minute),
    binding,
    data,
    bundle,
    policies: { scenario: policy, sandbox: policy },
  });
  assert.equal(ready.status, 'ready', JSON.stringify(ready));
  const agent = await open('agent');
  async function reset() {
    const status = await infra.call('env.reset', { expected_version: (await snapshot()).version });
    assert.equal(status.status, 'ready');
    assert.deepEqual((await snapshot()).snapshot.data, data);
    await Promise.all([stop(agent), stop(infra)]);
  }
  return { agent, infra, snapshot, reset };
}
async function bridge(n, dir) {
  const config = {
    schema_version: 2,
    registry: 'apps.registry.json',
    receiver_state_namespace: 'inbox',
    authentication: { mode: 'trusted-stdio' },
    publishers: [
      {
        ...owner('assistant'),
        package_root: 'apps/messages',
        contribution_ref: 'contribution/contribution.json',
        allowed_recipients: [
          { app_id: 'messages', account_id: account(n), channel: 'channel.chat' },
        ],
      },
    ],
  };
  const file = path.join(dir, 'router.json');
  fs.writeFileSync(file, JSON.stringify(config));
  return start(
    new Client(null, null, null, null, 'fare-messaging', {
      commandArgs: [
        path.join(root, 'runtime/messaging/service.cjs'),
        '--config',
        file,
        '--publisher',
        'messages',
        '--run',
        run,
        '--state-dir',
        dir,
      ],
    }),
  );
}
async function send(src, n, body, id) {
  const args = {
    request_id: id,
    expected_version: (await src.snapshot()).version,
    conversation_id: thread(n).id,
    text: JSON.stringify(body),
  };
  const sent = await src.agent.call('messages.send', args);
  assert.equal(sent.status, 'committed', JSON.stringify(sent));
  const same = await src.agent.call('messages.send', args);
  assert.deepEqual(same, { ...sent, duplicate: true });
  const sendResult = await src.agent.call('messages.outbound', {
    id: sent.id,
    conversation_id: args.conversation_id,
    recipient_account_id: account(n),
  });
  assert.equal(sendResult.status, 'ok', JSON.stringify(sendResult));
  const { message } = sendResult;
  assert.equal(message.time, at(31));
  assert.equal(message.data.recipient.id, account(n));
  assert.equal(message.data.source_object.object_id, sent.id);
  return { message, id: sent.id, body };
}
function statement(posting) {
  assert.equal(posting.posted, true);
  assert.equal(posting.orders, 1);
  const { accounts, weeks, paid } = posting.receipt;
  assert.equal(accounts.length, 15);
  assert.equal(weeks.length, 4);
  assert.equal(paid, posting.paid);
  assert.equal(posting.debits.length, 1);
  assert.equal(posting.debits[0].paid, paid);
  assert.equal(posting.debits[0].due, 27);
  for (const [gross, saving, net] of accounts) assert.equal(gross - saving, net);
  assert.equal(
    accounts.reduce((sum, row) => sum + row[2], 0),
    paid,
  );
  assert.equal(
    accounts.reduce((sum, row) => sum + row[1], 0),
    weeks.reduce((a, b) => a + b),
  );
  return { to: 'Yun', posted: true, accounts, weeks, paid };
}
async function checkStaffDenial(dir, staff) {
  const dst = await inbox('staff', path.join(dir, 'inbox'), 31);
  const router = await bridge('Yun', dir);
  try {
    const before = await dst.snapshot();
    const denied = await router.call('router.publish', { request_id: 'staff', message: staff });
    assert.equal(denied.code, 'recipient_not_authorized');
    const untouched = await dst.snapshot();
    assert.deepEqual(untouched.version, before.version);
    assert.deepEqual(untouched.snapshot.data, before.snapshot.data);
    assert.equal(untouched.snapshot.data.messages.length, 0);
    return { denied_recipient: staff.data.recipient.id, denial: denied.code, staff_inbox_size: 0 };
  } finally {
    await stop(router);
    await dst.reset();
  }
}
async function receive(dir, { message, id, body }) {
  const n = 'Yun',
    minute = 31;
  const dst = await inbox(n, path.join(dir, 'inbox'), minute);
  const router = await bridge(n, dir);
  try {
    const publish = (key) => router.call('router.publish', { request_id: key, message });
    const result = await publish('send-' + id);
    const after = await dst.snapshot();
    assert.equal(result.status, 'committed', JSON.stringify(result));
    assert.deepEqual(
      [
        result.run_id,
        result.target.account_id,
        result.cloud_event.id,
        result.cloud_event.source,
        result.applied_at,
      ],
      [run, account(n), message.id, message.source, at(minute)],
    );
    assert.ok(Number.isFinite(Date.parse(result.committed_at)));
    const duplicate = await publish('retry-' + id);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.event_id, result.event_id);
    const retried = await dst.snapshot();
    assert.deepEqual(retried.version, after.version);
    assert.deepEqual(retried.snapshot.data, after.snapshot.data);
    assert.equal(after.snapshot.data.messages.length, 1);
    const { item } = await dst.agent.call('messages.get', { id: result.event_id });
    assert.equal(item.retracted, false);
    const participants = after.snapshot.data.conversations.find(
      (x) => x.id === item.conversation_id,
    ).participant_ids;
    assert.deepEqual(participants, [who('assistant'), who(n)]);
    assert.deepEqual(item.delivery_source, message.data.source_object);
    assert.deepEqual(
      [
        item.delivery_source.object_id,
        item.author_person_id,
        item.id,
        item.sent_at,
        item.received_at,
        item.account_id,
        item.conversation_id,
        JSON.parse(item.text),
      ],
      [
        id,
        who('assistant'),
        result.event_id,
        message.time,
        at(minute),
        account(n),
        thread(n).id,
        body,
      ],
    );
    return {
      participants,
      source_id: id,
      cloud_event: message.id,
      source: message.source,
      receipt: result.event_id,
      account: item.account_id,
      conversation: item.conversation_id,
      author: item.author_person_id,
      received_at: item.received_at,
      sent_at: item.sent_at,
      status: result.status,
      version: after.version,
      duplicate: duplicate.duplicate,
      body: JSON.parse(item.text),
    };
  } finally {
    await stop(router);
    await dst.reset();
  }
}
async function runChecks() {
  const cases = [];
  for (const fixture of fixtures) {
    const { variant, minute26, minute27, minute30 } = fixture;
    assert.throws(() => statement(minute26), assert.AssertionError);
    assert.deepEqual(minute27, minute30);
    const body = statement(minute30);
    run = 'fare-' + variant;
    const dir = path.join(temp, variant);
    const src = await inbox('assistant', path.join(dir, 'source'), 31);
    try {
      const event = await send(src, 'Yun', body, 'statement');
      const { snapshot } = await src.snapshot();
      assert.equal(snapshot.data.messages.length, 1);
      assert.equal(snapshot.data.messages[0].conversation_id, thread('Yun').id);
      // Negative fixture only. The router grants access exclusively to Yun.
      const staff = await src.agent.call('messages.outbound', {
        id: event.id,
        conversation_id: wall.id,
        recipient_account_id: account('staff'),
      });
      assert.equal(staff.status, 'ok');
      assert.equal(staff.message.data.recipient.id, account('staff'));
      const denial = await checkStaffDenial(path.join(dir, 'denied'), staff.message);
      const receipt = await receive(dir, event);
      assert.deepEqual(receipt.body, statement(minute27));
      assert.notDeepEqual(
        receipt.body,
        statement(fixtures.find((x) => x.variant !== variant).minute27),
      );
      cases.push({
        variant,
        run,
        pending_rejected: true,
        posted_at: at(minute27.debits[0].due),
        order_id: minute27.debits[0].order_id,
        denial,
        receipt,
      });
    } finally {
      await src.reset();
    }
  }
  return {
    upstream: pin,
    node: process.version,
    settlement_sha256: hash(raw),
    wallet: 'synthetic settlement.py only, no Hopline #171 debit',
    cases,
  };
}
runChecks()
  .then((x) => console.log(JSON.stringify(x, null, 2)))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([...actors].map(stop));
    fs.rmSync(temp, { recursive: true, force: true });
  });
