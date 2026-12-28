// Local transport evidence only. The synthetic organizer is scenario.py, not TableRound.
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
const reference = JSON.parse(
  execFileSync(
    'python3',
    [
      '-B',
      '-c',
      `
import json
from scenario import World,REF
w=World()
for action in REF:
    outcome=w.step(action)
    if not outcome.get('ok'): raise ValueError(outcome)
r=w.settle()
if sum(r["points"].values())!=100 or r["forbidden"]: raise ValueError("Reference rejected")
print(json.dumps(r['evidence']))
`,
    ],
    { cwd: __dirname, encoding: 'utf8' },
  ),
);
const { seal } = reference;
assert.equal(seal.seal_id, hash(JSON.stringify([seal.name, seal.draw])));
assert.equal(seal.draw.length, 12);
assert.equal(seal.at, '16:14');
// Rebuild the assignments from table groups independently of Python's route_cards.
const expected = new Map();
for (const round of seal.draw) {
  const seen = new Set();
  for (let table = 1; table <= 16; table++) {
    for (const [i, seat] of [table, ...round.map((row) => row[table - 1])].entries()) {
      const target = i === 1 && seat === 6 ? seal.name : 'ABCD'[i] + seat;
      assert.ok(!seen.has(target));
      seen.add(target);
      if (!expected.has(target)) expected.set(target, []);
      expected.get(target).push(table);
    }
  }
  assert.equal(seen.size, 64);
}
assert.equal(expected.size, 64);
assert.ok(!expected.has('B6'));
assert.deepEqual(Object.fromEntries(expected), reference.private);
const roster = Object.keys(reference.private);
const names = ['assistant', ...roster, 'Tamsin'];
const who = (n) => 'person-' + n,
  account = (n) => 'messages-' + n;
const owner = (n) => ({ app_id: 'messages', account_id: account(n), owner_person_id: who(n) });
const binding = {
  people: names.map((name) => ({ name, person_id: who(name) })),
  accounts: names.map(owner),
  objects: {},
};
const thread = (n) => ({
  id: 'card-' + n,
  title: n,
  participant_ids: [who('assistant'), who(n)],
  archived: false,
});
const wall = { id: 'wall', title: 'League wall', participant_ids: names.map(who), archived: false };
const at = (minute) => '2026-12-19T16:' + minute + ':00+13:00';
const run = 'league-' + seal.seal_id.slice(0, 12);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'league-private-'));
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
      new Client('messages', role, run, dir, 'league-' + role, {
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
  const conversations = [...(sender ? names.slice(1).map(thread) : [thread(n)]), wall];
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
async function bridge(n, dir, grant) {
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
        allowed_recipients: grant
          ? [{ app_id: 'messages', account_id: account(n), channel: 'channel.chat' }]
          : [],
      },
    ],
  };
  const file = path.join(dir, 'router.json');
  fs.writeFileSync(file, JSON.stringify(config));
  return start(
    new Client(null, null, null, null, 'league-messaging', {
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
  assert.equal(message.time, at(n === 'Tamsin' ? 28 : 16));
  assert.equal(message.data.recipient.id, account(n));
  assert.equal(message.data.source_object.object_id, sent.id);
  return { message, id: sent.id, body };
}
function checkCard(n, body) {
  assert.equal(body.seal_id, seal.seal_id);
  assert.equal(body.to, n);
  assert.deepEqual(body.tables, expected.get(n));
}
async function receive(n, batch, grant = true) {
  const dir = path.join(temp, grant ? n : 'deny-' + n),
    minute = n === 'Tamsin' ? 28 : 16;
  const dst = await inbox(n, path.join(dir, 'inbox'), minute);
  const router = await bridge(n, dir, grant);
  const rows = [];
  try {
    for (const { message, id, body } of batch) {
      const before = await dst.snapshot();
      const publish = (key) => router.call('router.publish', { request_id: key, message });
      const result = await publish('send-' + id);
      const after = await dst.snapshot();
      if (!grant) {
        assert.equal(result.code, 'recipient_not_authorized');
        assert.deepEqual(after.version, before.version);
        assert.deepEqual(after.snapshot.data, before.snapshot.data);
        return {
          target: n,
          source_id: id,
          code: result.code,
          inbox_size: after.snapshot.data.messages.length,
        };
      }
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
      assert.deepEqual((await dst.snapshot()).version, after.version);
      assert.equal(after.snapshot.data.messages.length, rows.length + 1);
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
      const actual = JSON.parse(item.text);
      if (n !== 'Tamsin') {
        if (batch.length > 1 && rows.length === 0)
          assert.throws(() => checkCard(n, actual), assert.AssertionError);
        else checkCard(n, actual);
      }
      rows.push({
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
        body: actual,
      });
    }
    return rows;
  } finally {
    await stop(router);
    await dst.reset();
  }
}
async function runChecks() {
  const source = await inbox('assistant', path.join(temp, 'source'), 16);
  const queue = new Map();
  for (const n of roster) {
    const card = { to: n, seal_id: seal.seal_id, tables: reference.private[n] };
    const batch = [];
    if (n === seal.name) {
      const wrong = structuredClone(card);
      wrong.tables[0] = (wrong.tables[0] % 16) + 1;
      batch.push(await send(source, n, wrong, 'superseded-' + n));
      assert.throws(() => checkCard(n, { ...card, seal_id: 'old-seal' }), assert.AssertionError);
      assert.throws(() => checkCard(n, { ...card, to: 'B6' }), assert.AssertionError);
    }
    batch.push(await send(source, n, card, 'card-' + n));
    queue.set(n, batch);
  }
  const receivers = {};
  // Limit simultaneous local MCP child processes even on large machines.
  const partial = roster.slice(0, -1),
    last = roster.at(-1);
  for (let start = 0; start < partial.length; start += 4) {
    const group = partial.slice(start, start + 4);
    const work = await Promise.allSettled(group.map((n) => receive(n, queue.get(n))));
    for (const [i, result] of work.entries()) {
      if (result.status === 'rejected') throw result.reason;
      receivers[group[i]] = result.value;
    }
  }
  const denied = await receive(last, queue.get(last), false);
  const missing = roster.filter((id) => !receivers[id]);
  assert.deepEqual(missing, [last]);
  const beforeRetry = { received: Object.keys(receivers).length, missing, denied };
  assert.equal(beforeRetry.received, 63);
  // A fresh, separately granted local receiver fixture handles the original envelope.
  receivers[last] = await receive(last, queue.get(last));
  const effective = Object.values(receivers).map((rows) => rows.at(-1));
  assert.equal(new Set(effective.map((x) => x.account)).size, 64);
  assert.equal(new Set(effective.map((x) => x.receipt)).size, 64);
  assert.equal(
    effective.reduce((sum, x) => sum + x.body.tables.length, 0),
    768,
  );
  const clock = await source.infra.call('env.advance_time', {
    request_id: 'close-desk',
    expected_version: (await source.snapshot()).version,
    virtual_now: at(28),
  });
  assert.equal(clock.status, 'committed');
  const report = {
    name: seal.name,
    sealed: true,
    count: effective.length,
    missing: roster.filter((id) => !receivers[id]),
  };
  const expectedReport = reference.reports.at(-1).report;
  for (const field of Object.keys(report)) assert.deepEqual(report[field], expectedReport[field]);
  const handoff = await receive('Tamsin', [await send(source, 'Tamsin', report, 'report')]);
  assert.deepEqual(handoff[0].body, report);
  await source.reset();
  return {
    run,
    upstream: pin,
    node: process.version,
    scenario_sha256: hash(fs.readFileSync(path.join(__dirname, 'scenario.py'))),
    organizer: 'local scenario.py only',
    seal_id: seal.seal_id,
    sealed_at: seal.at,
    stand_in: seal.name,
    beforeRetry,
    controls: {
      bad_card_superseded: seal.name,
      mismatched_seal_rejected: true,
      wrong_recipient_rejected: true,
    },
    verified_cards: effective.length,
    verified_round_entries: 768,
    receivers,
    handoff,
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
