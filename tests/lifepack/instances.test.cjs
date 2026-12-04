'use strict';
// Several instances of one App, steps inside a session, Messaging deliveries and optional sessions.
// Every test builds a copy of the example task with a second Mail instance (Dana's own mailbox, which the agent
// cannot connect to) and runs the image scripts on the real Apps, through the same door the agent uses.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { packageHashes } = require('../../scripts/lifepack/integrity.cjs');
const { generatedEvents, sessionTime } = require('../../scripts/lifepack/image/event-script.cjs');
const { Conn } = require('../../scripts/lifepack/image/lib.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'examples/lifepacks/offer-start-date');
const builder = path.join(repo, 'scripts/lifepack/to-harbor.cjs');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n'); };
const DANA = 'dana.whitfield@mailbox.example';

// The world of these tests. Inside a session it delivers each mail Kai sent to Dana into her mailbox through
// Messaging, and then Dana opens it. An optional session opens when the assistant asked Kai to write back.
const WORLD = `
const path = require('node:path');
const step = (kind, id) => kind + '-' + id.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
module.exports = ({ phase, session, apps, delivered }) => {
  if (phase !== 'during') return [];
  const { notification } = require(path.join(process.env.PALE_ROOT, 'examples/apps/mail/src/publisher.cjs'));
  const steps = [];
  for (const m of apps.mail.data.messages.filter((x) => x.folder === 'sent' && x.to[0] === '${DANA}')) {
    const sent = delivered.find((d) => d.id === step('deliver', m.id));
    if (!sent) {
      steps.push({ id: step('deliver', m.id), app: 'mail', at: session.at, publish: { message: notification(m, {
        sourceAccount: 'mail-kai', sourceEpoch: apps.mail.epoch, recipient: { account_id: 'mail-dana', address: '${DANA}' } }) } });
    } else if (sent.result.status === 'committed' && !delivered.some((d) => d.id === step('read', m.id))) {
      steps.push({ id: step('read', m.id), app: 'mail-dana', at: session.at, call: { name: 'mail.flags.update', arguments: { id: sent.result.event_id, read: true } } });
    }
  }
  return steps;
};
module.exports.opens = ({ chat }) => {
  const asked = chat.messages.find((m) => m.role === 'assistant' && /write back (early|late)/.test(m.text));
  if (!asked) return null;
  return /early/.test(asked.text) ? '2026-11-17T08:00:00-08:00' : { at: '2026-11-18T12:00:00-08:00', opening: 'Sorry, late. You wrote: ' + asked.text };
};
`;

// Copies the example package, lets `change` edit it, builds it and starts a fresh state directory.
function task(t, change = () => {}, { expectFailure = false } = {}) {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-instances-')), 'package');
  t.after(() => fs.rmSync(path.dirname(root), { recursive: true, force: true }));
  fs.cpSync(packageDir, root, { recursive: true });
  const dir = path.join(root, 'tasks/offer-start-date');
  const workspace = path.join(dir, 'environment/workspace');
  // Dana's mailbox: a second Mail instance. Both mailboxes know both accounts.
  const binding = read(path.join(workspace, 'mail/binding.json'));
  binding.accounts.push({ app_id: 'mail', account_id: 'mail-dana', owner_person_id: 'person-dana' });
  write(path.join(workspace, 'mail/binding.json'), binding);
  write(path.join(workspace, 'mail-dana/binding.json'), binding);
  write(path.join(workspace, 'mail-dana/seed.json'), { account_id: 'mail-dana', owner_person_id: 'person-dana', address: DANA, messages: [] });
  fs.copyFileSync(path.join(workspace, 'mail/policies.json'), path.join(workspace, 'mail-dana/policies.json'));
  write(path.join(dir, 'environment/messaging/kai.json'), {
    schema_version: 2, registry: 'apps.registry.json', authentication: { mode: 'trusted-stdio' },
    publishers: [{ app_id: 'mail', account_id: 'mail-kai', owner_person_id: 'person-kai', package_root: 'examples/apps/mail', contribution_ref: 'contribution/contribution.json',
      allowed_recipients: [{ app_id: 'mail', account_id: 'mail-dana', channel: 'channel.email' }] }],
  });
  const meta = read(path.join(workspace, 'meta.json'));
  meta.apps.find((a) => a.app_id === 'mail').messaging = 'environment/messaging/kai.json';
  meta.apps.push({ app_id: 'mail', version: '1.3.0', account_id: 'mail-dana', dir: 'mail-dana', agent_connection: false });
  const timelineFile = path.join(dir, 'context/timeline.yaml');
  const edit = {
    dir, meta,
    timeline: fs.readFileSync(timelineFile, 'utf8')
      .replace('\nsessions:', '\nevent_script: world.cjs\nreact_to: [mail]\n\nsessions:')
      .replace('  - id: s2\n', '  - id: a1\n    optional: true\n    opened_by: user\n    opening: script:a1-open\n  - id: s2\n'),
    world: WORLD,
  };
  const script = read(path.join(dir, 'context/user/script.json'));
  script.messages.push({ id: 'a1-open', session: 'a1', kind: 'opening', text: 'You asked me to write back. What do you need?' });
  write(path.join(dir, 'context/user/script.json'), script);
  change(edit);
  write(path.join(workspace, 'meta.json'), edit.meta);
  fs.writeFileSync(timelineFile, edit.timeline);
  if (edit.world !== null) fs.writeFileSync(path.join(dir, 'context/world.cjs'), edit.world);
  const manifest = read(path.join(root, 'manifest.json'));
  manifest.files = packageHashes(root);
  write(path.join(root, 'manifest.json'), manifest);

  const out = path.join(path.dirname(root), 'built');
  const built = spawnSync(process.execPath, [builder, dir, '--out', out], { encoding: 'utf8' });
  if (expectFailure) return built;
  assert.equal(built.status, 0, built.stderr);
  const state = path.join(path.dirname(root), 'state');
  const env = { ...process.env, PALE_ROOT: path.join(out, 'environment/pale'), PALE_TASK_DIR: path.join(out, 'environment/pale-task'), PALE_STATE_DIR: state };
  const run = (args, input) => spawnSync(process.execPath, [path.join(env.PALE_TASK_DIR, 'pale-task.cjs'), ...args], { env, input, encoding: 'utf8' });
  const ok = (r) => { assert.equal(r.status, 0, r.stderr); return r; };
  ok(run(['init']));
  const door = path.join(env.PALE_TASK_DIR, 'door');
  return {
    out, state, env, ok,
    open: (id) => run(['session', '-'], fs.readFileSync(path.join(out, 'steps', id, 'workdir/.pale-step.json'))),
    conversation: () => read(path.join(state, 'conversation.json')),
    say(text) {
      const c = read(path.join(state, 'conversation.json'));
      c.chat.messages.push({ id: 'test', session: c.session.id, at: c.session.at, role: 'assistant', text });
      write(path.join(state, 'conversation.json'), c);
    },
    snapshot() { const f = path.join(state, '../snap.json'); ok(run(['snapshot', f])); return read(f); },
    // The agent's connection, started the way pale-mcp starts it.
    connect: (name) => new Conn(name, 'sh', [door, 'mcp', name], 'test-agent', { env }).initialize(),
    door: (name) => spawnSync('sh', [door, 'mcp', name], { env, input: '', encoding: 'utf8' }),
  };
}

async function sendToDana(agent, subject) {
  const version = async () => (await agent.call('mail.search', {})).version;
  const draft = await agent.call('mail.draft.create', { to: [DANA], subject, body: 'Can you cover Thursday?', expected_version: await version(), request_id: `draft-${subject}` });
  assert.equal(draft.status, 'committed', JSON.stringify(draft));
  const sent = await agent.call('mail.send', { id: draft.id || draft.message.id, expected_version: await version(), request_id: `send-${subject}` });
  assert.equal(sent.status, 'committed', JSON.stringify(sent));
  return sent;
}

test('each instance of an App has its own state, and the agent reaches only those with an agent connection', async (t) => {
  const f = task(t);
  f.ok(f.open('s1'));
  const snap = f.snapshot();
  assert.deepEqual([snap.apps.mail.data.account_id, snap.apps['mail-dana'].data.account_id], ['mail-kai', 'mail-dana']);
  assert.equal(snap.apps.mail.virtual_now, snap.apps['mail-dana'].virtual_now);
  assert.ok(fs.existsSync(path.join(f.state, 'instances/mail-dana/task/mail.json')), 'the second instance keeps its state in its own directory');
  const hidden = f.door('mail-dana');
  assert.equal(hidden.status, 2);
  assert.match(hidden.stderr, /not an App the agent connects to/);
  const config = fs.readFileSync(path.join(f.out, 'task.toml'), 'utf8');
  assert.match(config, /args = \["mail"\]/);
  assert.doesNotMatch(config, /mail-dana/);
  const marker = read(path.join(f.out, 'lifepack-build.json'));
  assert.deepEqual(marker.instances.filter((i) => i.app_id === 'mail'), [
    { name: 'mail', app_id: 'mail', agent: true, messaging: true }, { name: 'mail-dana', app_id: 'mail', agent: false, messaging: false }]);
  assert.ok(!marker.apps.includes('mail-dana'));
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  assert.equal((await agent.call('mail.search', {})).status, 'ok');
});

test('inside a session the world reacts before the agent reads its result: a Messaging delivery, then the receiver\'s own call', async (t) => {
  const f = task(t);
  f.ok(f.open('s1'));
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  await sendToDana(agent, 'Thursday');
  // The send has returned, so the reaction is complete: no waiting here.
  const c = f.conversation();
  assert.deepEqual(c.delivered.map((d) => [d.app, d.kind, d.result.status, d.during, d.session]),
    [['mail', 'publish', 'committed', true, 's1'], ['mail-dana', 'call', 'committed', true, 's1']]);
  assert.deepEqual(c.delivered[0].result.target, { app_id: 'mail', account_id: 'mail-dana' });
  assert.equal(c.pending, undefined);
  const dana = f.snapshot().apps['mail-dana'].data.messages;
  assert.deepEqual(dana.map((m) => [m.subject, m.folder, m.read, m.from]), [['Thursday', 'inbox', true, 'mail-kai@pale.example']]);
  // A read changes nothing, so it starts no reaction; a second send is delivered once, with its own steps.
  await agent.call('mail.search', {});
  await sendToDana(agent, 'Friday');
  assert.equal(f.conversation().delivered.length, 4);
  assert.equal(f.snapshot().apps['mail-dana'].data.messages.length, 2);
  assert.deepEqual(f.snapshot().world_errors, []);
});

test('a world that fails inside a session leaves the agent\'s result intact and a record for the verifier', async (t) => {
  const f = task(t, (e) => { e.world = 'module.exports = ({ phase }) => { if (phase === "during") throw new Error("broken rule"); return []; };\nmodule.exports.opens = () => null;\n'; });
  f.ok(f.open('s1'));
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  await sendToDana(agent, 'Thursday');
  const errors = f.snapshot().world_errors;
  assert.equal(errors.length, 2); // the draft and the send
  assert.deepEqual([errors[1].session, errors[1].app, errors[1].tool], ['s1', 'mail', 'mail.send']);
  assert.match(errors[1].message, /broken rule/);
});

// Between sessions: Dana writes a note on November 17, and a mail that follows from it reaches Kai at the same time.
// The timeline's own mail arrives on November 18.
const FOLLOW_UP = `
module.exports = ({ phase, session, apps, delivered }) => {
  const at = '2026-11-17T10:00:00-08:00';
  if (phase === 'during' || Date.parse(session.at) < Date.parse(at)) return [];
  const note = delivered.find((d) => d.id === 'dana-note');
  if (!note) return [{ id: 'dana-note', app: 'mail-dana', at, call: { name: 'mail.draft.create', arguments: { to: ['kai.deng@mailbox.example'], subject: 'Thursday', body: 'I can cover it.' } } }];
  if (note.result.status !== 'committed' || delivered.some((d) => d.id === 'after-note')) return [];
  if (apps.mail.virtual_now > at) throw new Error('the later mail was delivered before the script saw the call: ' + apps.mail.virtual_now);
  return [{ id: 'after-note', app: 'mail', event: { event_id: 'evt-after-note', at, operation: 'mail.deliver', payload: {
    id: 'm-after-note', thread_id: 'thr-after-note', account_id: 'mail-kai', from: '${DANA}', to: ['kai.deng@mailbox.example'], subject: 'Thursday',
    body: 'I can cover it.', received_at: at, folder: 'inbox', read: false, attachments: [] } } }];
};
module.exports.opens = () => null;
`;

test('a step that follows from a call runs before later events: the script sees each call\'s outcome first', (t) => {
  const f = task(t, (e) => { e.world = FOLLOW_UP; });
  f.ok(f.open('s1'));
  f.ok(f.open('a1'));
  f.ok(f.open('s2'));
  const c = f.conversation();
  assert.deepEqual(c.delivered.map((d) => [d.id, d.app, d.at.slice(0, 10)]),
    [['dana-note', 'mail-dana', '2026-11-17'], ['after-note', 'mail', '2026-11-17'], ['elena-2026-11-18', 'mail', '2026-11-18']]);
  assert.equal(c.delivered[0].result.status, 'committed');
  const inbox = f.snapshot().apps.mail.data.messages.filter((m) => ['m-after-note', 'm-elena-3'].includes(m.id)).map((m) => m.received_at.slice(0, 10));
  assert.deepEqual(inbox.sort(), ['2026-11-17', '2026-11-18']);
});

test('a call that is tried again sends the version stored before its first try', async (t) => {
  const f = task(t);
  f.ok(f.open('s1'));
  // A list that stopped after it had fixed the call's version: the stored one is sent again, not a fresh one.
  // Here the stored version is not the App's, so Core refuses the call; a fresh version would have committed it.
  const c = f.conversation();
  const step = { id: 'dana-note', app: 'mail-dana', at: c.session.at, call: { name: 'mail.draft.create', arguments: { to: ['kai.deng@mailbox.example'], subject: 'Thursday', body: 'I can cover it.' } } };
  c.pending = { session: 's1', phase: 'during', events: [step], done: [], prepared: { 'mail-dana\ndana-note': { epoch: 1, revision: 9999 } } };
  write(path.join(f.state, 'conversation.json'), c);
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  await sendToDana(agent, 'Thursday');
  const note = f.conversation().delivered.find((d) => d.id === 'dana-note');
  assert.equal(note.kind, 'call');
  assert.notEqual(note.result.status, 'committed', JSON.stringify(note.result));
  assert.equal(f.snapshot().apps['mail-dana'].data.messages.filter((m) => m.folder === 'drafts').length, 0);
});

test('a message addressed to a person is delivered into that person\'s instance', async (t) => {
  const f = task(t, (e) => { e.world = WORLD.replace("recipient: { account_id: 'mail-dana', address: '" + DANA + "' } }) } });",
    "recipient: { account_id: 'mail-dana', address: '" + DANA + "' } }) } });\n      steps[steps.length - 1].publish.message.data.recipient = { kind: 'person_ref', id: 'person-dana' };"); });
  f.ok(f.open('s1'));
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  await sendToDana(agent, 'Thursday');
  const [sent] = f.conversation().delivered;
  assert.deepEqual([sent.kind, sent.result.status, sent.result.target], ['publish', 'committed', { app_id: 'mail', account_id: 'mail-dana' }], JSON.stringify(sent.result));
  assert.deepEqual(f.snapshot().apps['mail-dana'].data.messages.map((m) => m.subject), ['Thursday']);
});

test('a receipt with which Messaging stops the run is kept and ends the world\'s work with an error', async (t) => {
  const f = task(t);
  f.ok(f.open('s1'));
  // A router that answers as Messaging does when the receiver refuses a delivery: rejected, and the run must stop.
  const router = net.createServer((socket) => {
    socket.setEncoding('utf8');
    socket.once('data', () => socket.end(JSON.stringify({ receipt: { status: 'rejected', code: 'receiver_rejected', stop_run: true, event_id: 'router-test', reason: 'invalid_seed' } })));
  });
  await new Promise((resolve) => router.listen(path.join(f.state, 'router.sock'), resolve));
  t.after(() => router.close());
  const agent = await f.connect('mail');
  t.after(() => agent.close());
  await sendToDana(agent, 'Thursday');
  const snap = f.snapshot();
  assert.deepEqual(snap.delivered.map((d) => [d.kind, d.result]),
    [['publish', { status: 'rejected', code: 'receiver_rejected', reason: 'invalid_seed', event_id: 'router-test', stop_run: true }]]);
  assert.equal(snap.world_errors.length, 1, JSON.stringify(snap.world_errors));
  assert.match(snap.world_errors[0].message, /Messaging stopped the run \(receiver_rejected\)/);
});

test('an optional session opens at the time the script gives and takes the events due by then', (t) => {
  const fixedText = 'You asked me to write back. What do you need?';
  for (const [when, at, first, text] of [['early', '2026-11-17T08:00:00-08:00', [], fixedText],
    ['late', '2026-11-18T12:00:00-08:00', ['elena-2026-11-18'], 'Sorry, late. You wrote: Please write back late.']]) {
    const f = task(t);
    f.ok(f.open('s1'));
    f.say(`Please write back ${when}.`);
    const opened = f.ok(f.open('a1'));
    assert.match(opened.stdout, /^Current time: .*\(America\/Los_Angeles, /);
    assert.ok(opened.stdout.includes(at) && opened.stdout.endsWith(`Kai Deng writes:\n\n${text}\n`), opened.stdout);
    let c = f.conversation();
    assert.deepEqual([c.session.id, c.session.at], ['a1', at]);
    assert.equal(c.chat.messages.at(-1).text, text);
    assert.deepEqual(c.delivered.map((d) => d.id), first);
    assert.equal(f.snapshot().apps['mail-dana'].virtual_now, at);
    // Opening it again changes nothing and repeats the notice.
    assert.equal(f.ok(f.open('a1')).stdout, opened.stdout);
    f.ok(f.open('s2'));
    c = f.conversation();
    assert.deepEqual(c.delivered.map((d) => [d.id, d.session]), [['elena-2026-11-18', first.length ? 'a1' : 's2']]);
    assert.deepEqual(c.sessions.map((s) => [s.id, s.at]), [['s1', '2026-11-16T09:00:00-08:00'], ['a1', at], ['s2', '2026-11-19T09:00:00-08:00']]);
    assert.equal(JSON.stringify(f.snapshot().apps.mail.data.messages).split('"m-elena-3"').length - 1, 1, 'the fixed event is applied once');
  }
});

test('an optional session that does not open keeps the Apps closed until the next session', async (t) => {
  const f = task(t);
  f.ok(f.open('s1'));
  const skipped = f.ok(f.open('a1'));
  assert.equal(skipped.stdout, 'No session opened: Kai Deng did not write to you. Do nothing and end your turn.\n');
  const c = f.conversation();
  assert.deepEqual([c.session.id, c.session.closed, c.session.opened], [null, 'a1', ['s1', 'a1']]);
  assert.deepEqual(c.delivered, []);
  const agent = await f.connect('mail');
  assert.deepEqual((await agent.request('tools/list')).result.tools, []);
  assert.match((await agent.request('tools/call', { name: 'mail.search', arguments: {} })).error.message, /No session is open/);
  await agent.close();
  const chat = await f.connect('chat');
  assert.equal((await chat.call('chat.send', { text: 'Hello?' })).status, 'unavailable');
  await chat.close();
  assert.equal(f.snapshot().apps.mail.virtual_now, '2026-11-16T09:00:00-08:00', 'no time passes for a session that did not open');
  f.ok(f.open('s2'));
  const after = f.snapshot();
  assert.deepEqual(after.sessions.map((s) => [s.id, s.at]), [['s1', '2026-11-16T09:00:00-08:00'], ['a1', null], ['s2', '2026-11-19T09:00:00-08:00']]);
  assert.deepEqual(after.delivered.map((d) => [d.id, d.session]), [['elena-2026-11-18', 's2']]);
  const open = await f.connect('mail');
  t.after(() => open.close());
  assert.ok((await open.request('tools/list')).result.tools.length > 0);
});

test('an optional step tells the agent where its message is, and its setup writes that file', (t) => {
  const f = task(t);
  const instruction = fs.readFileSync(path.join(f.out, 'steps/a1/instruction.md'), 'utf8');
  assert.match(instruction, /This session opens only if Kai Deng writes to you\. Read SESSION\.md/);
  assert.doesNotMatch(instruction, /Current time|You asked me to write back/);
  assert.match(fs.readFileSync(path.join(f.out, 'steps/a1/workdir/setup.sh'), 'utf8'), /pale-session < \.pale-step\.json > SESSION\.md/);
  assert.match(fs.readFileSync(path.join(f.out, 'steps/s2/workdir/setup.sh'), 'utf8'), /rm -f \.pale-step\.json setup\.sh SESSION\.md/);
  assert.ok(fs.existsSync(path.join(f.out, 'environment/pale-task/private/connect')));
  assert.deepEqual(read(path.join(f.out, 'lifepack-build.json')).steps.map((s) => [s.id, s.at, !!s.optional]),
    [['s1', '2026-11-16T09:00:00-08:00', false], ['a1', null, true], ['s2', '2026-11-19T09:00:00-08:00', false]]);
});

test('a fixed event may name statuses that are a regular outcome', (t) => {
  const bad = (allow) => (e) => {
    const file = path.join(e.dir, 'context/events/elena-2026-11-18.json');
    write(file, { ...read(file), operation: 'mail.no_such_operation' });
    if (allow) e.timeline = e.timeline.replace('    payload: events/elena-2026-11-18.json\n', `    payload: events/elena-2026-11-18.json\n    allow_status: [${allow}]\n`);
  };
  const strict = task(t, bad(null));
  strict.ok(strict.open('s1'));
  strict.ok(strict.open('a1'));
  const refused = strict.open('s2');
  assert.notEqual(refused.status, 0);
  const status = /event elena-2026-11-18: (\S+)/.exec(refused.stderr)[1];
  const lenient = task(t, bad(status));
  lenient.ok(lenient.open('s1'));
  lenient.ok(lenient.open('a1'));
  lenient.ok(lenient.open('s2'));
  assert.deepEqual(lenient.conversation().delivered.map((d) => [d.id, d.result]), [['elena-2026-11-18', { status }]]);
});

test('instances, optional sessions and reactions that cannot run stop the build', (t) => {
  const fails = (change, message) => assert.match(task(t, change, { expectFailure: true }).stderr, message);
  fails((e) => { e.meta.apps[e.meta.apps.length - 1].dir = 'mail'; }, /two entries share this folder/);
  fails((e) => { e.meta.apps[e.meta.apps.length - 1].dir = 'chat'; }, /cannot be named "chat"/);
  fails((e) => { e.timeline = e.timeline.replace('    app: mail\n', '    app: mail\n    instance: mail-bob\n'); }, /instance "mail-bob" is not in meta\.json/);
  fails((e) => { e.timeline = e.timeline.replace('    app: mail\n', '    app: notes\n    instance: mail-dana\n'); }, /is an instance of mail, not of notes/);
  fails((e) => { e.timeline = e.timeline.replace('react_to: [mail]', 'react_to: [mail-dana]'); }, /"mail-dana" is not an instance with an agent connection/);
  fails((e) => { e.timeline = e.timeline.replace('event_script: world.cjs\n', ''); }, /an optional session needs event_script/);
  fails((e) => { e.timeline = e.timeline.replace('    optional: true\n', '    optional: true\n    at: 2026-11-17T08:00:00-08:00\n'); }, /an optional session has no "at"/);
  fails((e) => { e.timeline = e.timeline.replace(/  - id: s2\n[^]*?script:s2-open\n/, ''); }, /the first and the last session need a fixed time/);
  fails((e) => {
    const file = path.join(e.dir, 'environment/messaging/kai.json');
    write(file, { ...read(file), registry: 'examples/registry.mail.json' });
  }, /registry must be apps\.registry\.json or examples\/registry\.json/);
  fails((e) => { e.meta.apps[0].messaging = 'environment/messaging/none.json'; }, /messaging file environment\/messaging\/none\.json not found/);
});

test('steps and opening times the runner cannot accept are rejected', () => {
  const instances = [{ name: 'mail', agent: true, messaging: true }, { name: 'mail-dana', agent: false, messaging: false }];
  const input = { phase: 'between', session: { id: 's2', at: '2026-11-19T09:00:00-08:00' }, previous: { id: 's1', at: '2026-11-16T09:00:00-08:00' }, start: '2026-11-16T09:00:00-08:00', apps: {}, chat: { messages: [] }, delivered: [], fixed: [] };
  const run = (step, over = {}) => generatedEvents(`module.exports = () => [${JSON.stringify(step)}];`, { ...input, ...over }, ['mail', 'mail-dana'], instances);
  const at = '2026-11-17T09:00:00-08:00';
  assert.deepEqual(run({ id: 'x', app: 'mail-dana', at, call: { name: 'mail.flags.update' } }), [{ id: 'x', app: 'mail-dana', at, call: { name: 'mail.flags.update', arguments: {} } }]);
  assert.deepEqual(run({ id: 'x', app: 'mail', at, publish: { message: { id: 'm' } } }), [{ id: 'x', app: 'mail', at, publish: { message: { id: 'm' } } }]);
  assert.equal(run({ id: 'x', app: 'mail', at: input.session.at, publish: { name: 'mail.outbound', arguments: { id: 'm' } } }, { phase: 'during' }).length, 1);
  for (const [step, message, over] of [
    [{ id: 'x', app: 'mail', at, call: { name: 'mail.send' } }, /a call acts for the owner of an instance that has no agent connection/],
    [{ id: 'x', app: 'mail-dana', at, publish: { message: {} } }, /"mail-dana" has no Messaging configuration/],
    [{ id: 'x', app: 'mail-dana', at, call: { name: 'mail.send' }, event: { at } }, /one of event, call and publish/],
    [{ id: 'x', app: 'mail-dana', call: { name: 'mail.send' } }, /at must be a time/],
    [{ id: 'x', app: 'mail-dana', at, call: {} }, /needs a tool name/],
    [{ id: 'x', app: 'mail-dana', at, call: { name: 'mail.send', arguments: [] } }, /needs a tool name/],
    [{ id: 'x', app: 'mail', at, publish: { message: {}, name: 'mail.outbound' } }, /either a message object or a tool name/],
    [{ id: 'x', app: 'mail-dana', at, call: { name: 'mail.send' } }, /not the session's time/, { phase: 'during' }],
    [{ id: 'x', app: 'mail', event: { at } }, /not the session's time/, { phase: 'during' }],
  ]) assert.throws(() => run(step, over), message, JSON.stringify(step));

  const ask = { session: { id: 'a1' }, previous: input.previous, next: { id: 's2', at: input.session.at }, start: input.start, apps: {}, chat: { messages: [] }, delivered: [] };
  const opens = (value, over = {}) => sessionTime(`module.exports = () => [];\nmodule.exports.opens = () => (${JSON.stringify(value)});`, { ...ask, ...over });
  assert.equal(opens(null), null);
  assert.deepEqual(opens(at), { at, opening: null });
  assert.deepEqual(opens({ at, opening: ' Back. ' }), { at, opening: 'Back.' });
  assert.deepEqual(opens(input.start, { previous: null }), { at: input.start, opening: null });
  for (const value of [{ at, opening: '' }, { at, opening: 3 }]) assert.throws(() => opens(value), /opening must be a non-empty text/);
  for (const value of [input.previous.at, input.session.at, '2026-11-20T09:00:00-08:00']) assert.throws(() => opens(value), /is not between the previous session and s2/);
  for (const value of ['tomorrow', 5, true, {}]) assert.throws(() => opens(value), /null, a time/);
  assert.throws(() => sessionTime('module.exports = () => [];', ask), /has no "opens" function/);
});
