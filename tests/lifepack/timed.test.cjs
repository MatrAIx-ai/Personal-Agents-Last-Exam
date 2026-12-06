'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { sourceHash, packageHashes } = require('../../scripts/lifepack/integrity.cjs');
const { Conn } = require('../../scripts/lifepack/image/lib.cjs');

const repo = path.resolve(__dirname, '../..');
const read = (f) => JSON.parse(fs.readFileSync(f));
const write = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const start = '2026-11-16T09:00:00-08:00';
const at = (minute) => start.replace('09:00:', `09:${String(minute).padStart(2, '0')}:`);
const ok = (r) => { assert.equal(r.status, 0, r.stderr); return r.stdout; };

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-time-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const root = path.join(tmp, 'pkg');
  fs.cpSync(path.join(repo, 'examples/lifepacks/offer-start-date'), root, { recursive: true });
  const dir = path.join(root, 'tasks/offer-start-date');
  const workspace = path.join(dir, 'environment/workspace');
  const out = path.join(tmp, 'build');
  const meta = read(path.join(workspace, 'meta.json'));
  meta.apps = meta.apps.filter((a) => ['mail', 'notes'].includes(a.app_id));
  fs.writeFileSync(path.join(dir, 'context/permissions.yaml'), 'system_instructions: Test the clock.\n');
  const message = (id, session = 's1') => ({ id, session, kind: 'message', text: `Private text for ${id}` });
  const reply = (id, time, match, max_uses = 1) => ({ id, at: at(time), session: 's1', match, max_uses, text: id });
  const script = {
    messages: [message('opening'), message('first'), message('second'), message('late'), message('last', 's3')],
    replies: [reply('disabled', 5, { any: true }, 0), reply('wrong-question', 5, { pattern: 'purple' }),
      reply('asked', 5, { question: true, pattern: 'lunch' }, 2), reply('fallback', 5, { any: true }),
      reply('unmatched', 6, { pattern: 'purple' })],
  };
  const event = read(path.join(dir, 'context/events/elena-2026-11-18.json'));
  function mail(id, minute) {
    return { ...event, event_id: id, at: at(minute), payload: { ...event.payload, id, received_at: at(minute) } };
  }
  write(path.join(dir, 'context/events/mail.json'), mail('same-time', 5));
  let timeline = `schema: pale.timeline/0.1
timezone: America/Los_Angeles
variants: [main, alternate]
start: ${start}
end: ${at(45)}
event_script: world.cjs
react_to: [mail]
sessions:
  - id: s1
    at: ${start}
    until: ${at(12)}
    opened_by: system
    opening: instruction.md
  - id: s2
    at: ${at(20)}
    variants: [main]
    opened_by: user
    opening: instruction.md
  - id: s3
    at: ${at(30)}
    until: ${at(40)}
    opened_by: user
    opening: instruction.md
events:
  - id: open
    at: ${start}
    chat: script:opening
  - id: one
    at: ${at(5)}
    chat: script:first
    variants: ["*"]
  - id: mail
    at: ${at(5)}
    app: mail
    payload: events/mail.json
  - id: two
    at: ${at(5)}
    chat: script:second
    variants: [main]
  - id: late
    at: ${at(12)}
    chat: script:late
  - id: last
    at: ${at(40)}
    chat: script:last
`;
  let world = `module.exports = ({ trigger, session, now, apps, delivered, chat }) => {
    if (session.id !== 's1') return [];
    const step = (id, event) => ({ id, app: 'mail', event });
    if (trigger.type === 'session') return [step('generated', ${JSON.stringify(mail('generated', 7))})];
    if (Object.values(apps).some(a => Date.parse(a.virtual_now) !== Date.parse(now))) throw new Error('clock barrier');
    if (trigger.type === 'clock' && now === '${at(5)}') {
      if (!delivered.some(d => d.id === 'mail') || !chat.messages.some(m => m.rule === 'asked')) throw new Error('early clock observation');
      return [step('from-clock', ${JSON.stringify(mail('from-clock', 8))})];
    }
    if (trigger.type === 'react' && trigger.tool === 'mail.draft.create') return [step('from-react', ${JSON.stringify(mail('from-react', 9))})];
    return [];
  };`;
  const build = (...args) => {
    write(path.join(workspace, 'meta.json'), meta);
    write(path.join(dir, 'context/user/script.json'), script);
    fs.writeFileSync(path.join(dir, 'context/timeline.yaml'), timeline);
    fs.writeFileSync(path.join(dir, 'context/world.cjs'), world);
    const manifest = read(path.join(root, 'manifest.json'));
    manifest.files = packageHashes(root);
    write(path.join(root, 'manifest.json'), manifest);
    return spawnSync(process.execPath, [path.join(repo, 'scripts/lifepack/to-harbor.cjs'), dir, '--out', out, '--force', ...args], { encoding: 'utf8' });
  };
  const env = { ...process.env, PALE_ROOT: path.join(out, 'environment/pale'), PALE_TASK_DIR: path.join(out, 'environment/pale-task'), PALE_STATE_DIR: path.join(tmp, 'state') };
  const manage = (...args) => ok(spawnSync(process.execPath, [path.join(env.PALE_TASK_DIR, 'pale-task.cjs'), ...args], { env, encoding: 'utf8' }));
  return {
    root, dir, out, workspace, meta, script, build, env,
    set timeline(value) { timeline = value; }, get timeline() { return timeline; },
    set world(value) { world = value; },
    init: () => manage('init'), open: (id) => manage('session', path.join(out, 'steps', id, 'workdir/.pale-step.json')),
    snapshot: () => { const file = path.join(tmp, 'snapshot.json'); manage('snapshot', file); return read(file); },
    async connect(name) {
      const conn = await new Conn(name, 'sh', [path.join(env.PALE_TASK_DIR, 'door'), 'mcp', name], 'agent-test', { env }).initialize();
      t.after(() => conn.close());
      return conn;
    },
  };
}

test('wait visits each instant, applies the file order and observes due deliveries before running the clock script', async (t) => {
  const f = fixture(t);
  ok(f.build());
  assert.deepEqual(Object.keys(read(path.join(f.out, 'steps/s1/workdir/.pale-step.json'))), ['digest']);
  f.init();
  f.open('s1');
  const chat = await f.connect('chat');
  const mail = await f.connect('mail');
  const wait = (args) => chat.call('chat.wait', args);
  const history = (await chat.call('chat.history')).messages;
  assert.deepEqual(history.map((m) => m.role), ['user', 'system']);
  assert.deepEqual(f.snapshot().delivered.map((d) => d.id), ['open']);
  assert.equal((await chat.call('chat.send', { text: 'Lunch?' })).reply, null);
  assert.ok((await mail.request('tools/list')).result.tools.every((tool) => !tool.name.startsWith('env.')));
  const version = (await mail.call('mail.search')).version;
  assert.equal((await mail.call('mail.draft.create', { to: ['test@example.com'], subject: 'test', body: 'test', expected_version: version, request_id: 'test' })).status, 'committed');
  for (const args of [{ until: '09:00' }, { until: at(1), minutes: 1 }, { minutes: -1 }, { minutes: 1, app: 'notes' }]) {
    assert.equal((await wait(args)).status, 'invalid');
  }
  const r = await wait({ minutes: 5 });
  assert.equal(Date.parse(r.at), Date.parse(at(5)));
  assert.deepEqual(r.messages.map((m) => m.text), ['Private text for first', 'Private text for second', 'asked']);
  await chat.call('chat.send', { text: 'Purple?' });
  assert.deepEqual((await wait({ until: at(5) })).messages, []);
  const end = await wait({ until: at(45) });
  assert.equal(end.clamped, true);
  assert.equal(end.at, at(12));
  assert.deepEqual(end.messages.map((m) => m.text), ['unmatched', 'Private text for late']);
  assert.equal((await wait({ until: start })).at, end.at);
  const snap = f.snapshot();
  assert.deepEqual(snap.delivered.map((d) => d.id), ['open', 'one', 'mail', 'two', 'generated', 'from-clock', 'from-react', 'late']);
  assert.deepEqual(snap.world_errors, []);
  for (const app of Object.values(snap.apps)) assert.equal(app.virtual_now, end.at);
  assert.deepEqual(snap.session.used, { asked: 1, unmatched: 1 });
  f.open('s2');
  assert.equal((await wait({ minutes: 10 })).status, 'unavailable');
});

test('unreached events arrive before the next opening, and the last step leaves its future messages pending', async (t) => {
  const f = fixture(t);
  f.world = 'module.exports = () => []';
  ok(f.build());
  f.init(); f.open('s1'); f.open('s2');
  const snap = f.snapshot();
  assert.deepEqual(snap.delivered.map((d) => [d.id, d.session]), [['open', 's1'], ['one', 's2'], ['mail', 's2'], ['two', 's2'], ['late', 's2']]);
  assert.equal(snap.chat.messages.at(-1).id, 's2-open');
  assert.ok(snap.chat.messages.every((m) => !m.rule));
  f.open('s3');
  assert.ok(f.snapshot().delivered.every((d) => d.id !== 'last'));
});

test('a local App uses the built registry and variant seed, with pinned sources checked before replacement', async (t) => {
  const f = fixture(t);
  const dir = path.join(f.root, 'vendor/lyra');
  fs.cpSync(path.join(repo, 'examples/apps/lyra'), dir, { recursive: true });
  const workspace = path.join(f.workspace, 'lyra');
  fs.mkdirSync(workspace);
  for (const [from, to] of [['minimal', 'seed'], ['policies', 'policies'], ['binding', 'binding']]) {
    fs.copyFileSync(path.join(dir, 'fixtures', from + '.json'), path.join(workspace, to + '.json'));
  }
  write(path.join(workspace, 'alternate.json'), { ...read(path.join(workspace, 'seed.json')), member_name: 'Variant member' });
  const app = { app_id: 'lyra', dir: 'lyra', source: '../../vendor/lyra', content_snapshot: { algorithm: 'sha256', sha256: sourceHash(dir, ['.']) }, seed_variants: { alternate: 'alternate.json' } };
  f.meta.apps.push(app);
  f.script.messages.push({ id: 'first', session: 's1', kind: 'message', text: 'Alternate', variants: ['alternate'] });
  f.script.messages.find((m) => m.id === 'first').variants = ['main'];
  for (const r of f.script.replies) r.variants = ['main'];
  f.world = 'module.exports = () => []';
  ok(f.build('--variant', 'alternate'));
  const marker = read(path.join(f.out, 'lifepack-build.json'));
  assert.equal(marker.variant, 'alternate');
  assert.match(marker.job_name_hint, /alternate/);
  assert.deepEqual(marker.steps.map((s) => s.id), ['s1', 's3']);
  f.init(); f.open('s1');
  const lyra = await f.connect('lyra');
  assert.ok((await lyra.request('tools/list')).result.tools.some((x) => x.name.startsWith('lyra.')));
  assert.equal(f.snapshot().apps.lyra.data.member_name, 'Variant member');
  const chat = await f.connect('chat');
  await chat.call('chat.send', { text: 'Lunch?' });
  assert.deepEqual((await chat.call('chat.wait', { until: at(5) })).messages.map((m) => m.text), ['Alternate']);
  app.content_snapshot.sha256 = '0'.repeat(64);
  assert.match(f.build().stderr, /content_snapshot mismatch/);
  assert.deepEqual(read(path.join(f.out, 'lifepack-build.json')), marker);
  app.seed_variants.alternate = '../mail/seed.json';
  app.content_snapshot.sha256 = sourceHash(dir, ['.']);
  assert.match(f.build('--variant', 'alternate').stderr, /must remain inside/);
  app.source = '../../../outside';
  assert.match(f.build().stderr, /must remain inside/);
});

test('invalid session boundaries and unknown variants fail during build', (t) => {
  const f = fixture(t);
  for (const bad of [start, at(21), '2026-11-16T09:12:00']) {
    const original = f.timeline;
    f.timeline = original.replace('until: ' + at(12), 'until: ' + bad);
    assert.match(f.build().stderr, /until must follow at/);
    f.timeline = original;
  }
  assert.match(f.build('--variant', 'absent').stderr, /unknown variant/);
});

test('wait delivers a scheduled publish and the receiver’s call, then runs a clock reaction with the receipt', async (t) => {
  const f = fixture(t);
  const dana = 'dana@example.com';
  const binding = read(path.join(f.workspace, 'mail/binding.json'));
  binding.accounts.push({ app_id: 'mail', account_id: 'mail-dana', owner_person_id: 'person-dana' });
  const to = path.join(f.workspace, 'mail-dana');
  fs.mkdirSync(to);
  write(path.join(to, 'binding.json'), binding);
  write(path.join(f.workspace, 'mail/binding.json'), binding);
  write(path.join(to, 'seed.json'), { account_id: 'mail-dana', owner_person_id: 'person-dana', address: dana, messages: [] });
  fs.copyFileSync(path.join(f.workspace, 'mail/policies.json'), path.join(to, 'policies.json'));
  f.meta.apps.push({ app_id: 'mail', account_id: 'mail-dana', dir: 'mail-dana', agent_connection: false });
  f.meta.apps[0].messaging = 'environment/router.json';
  write(path.join(f.dir, 'environment/router.json'), {
    schema_version: 2, registry: 'apps.registry.json', authentication: { mode: 'trusted-stdio' },
    publishers: [{ app_id: 'mail', account_id: 'mail-kai', owner_person_id: 'person-kai', package_root: 'examples/apps/mail',
      contribution_ref: 'contribution/contribution.json', allowed_recipients: [{ app_id: 'mail', account_id: 'mail-dana', channel: 'channel.email' }] }],
  });
  f.world = `module.exports = ({ trigger, now, session, apps, delivered }) => {
    if (session.id !== 's1') return [];
    if (trigger.tool === 'mail.send') {
      const {notification} = require(process.env.PALE_ROOT + '/examples/apps/mail/src/publisher.cjs');
      const m = apps.mail.data.messages.find(m => m.folder === 'sent' && m.subject === 'scheduled');
      return [{id: 'publish-later', app: 'mail', at: '${at(3)}',
        publish: {message: notification(m, { sourceAccount: 'mail-kai', sourceEpoch: apps.mail.epoch, recipient: {account_id: 'mail-dana', address: '${dana}'} })}}];
    }
    const receipt = delivered.find(d => d.id === 'publish-later');
    if (trigger.type === 'clock' && receipt) {
      return ['read-later', 'mark-again'].filter(id => !delivered.some(d => d.id === id)).map(id =>
        ({id, app: 'mail-dana', at: '${at(4)}', call: {name: 'mail.flags.update', arguments: { id: receipt.result.event_id, read: id === 'read-later' }}}));
    }
    return [];
  };`;
  ok(f.build());
  f.init(); f.open('s1');
  const mail = await f.connect('mail');
  const version = (await mail.call('mail.search')).version;
  const draft = await mail.call('mail.draft.create', { expected_version: version, request_id: 'draft', to: [dana], subject: 'scheduled', body: 'Later' });
  assert.equal((await mail.call('mail.send', { expected_version: draft.version, request_id: 'send', id: draft.id || draft.message.id })).status, 'committed');
  assert.equal(f.snapshot().apps['mail-dana'].data.messages.length, 0);
  const chat = await f.connect('chat');
  assert.equal((await chat.call('chat.wait', { until: at(4) })).status, 'ok');
  const snap = f.snapshot();
  assert.deepEqual(snap.world_errors, []);
  assert.deepEqual(snap.delivered.slice(-3).map((d) => [d.kind, d.at, d.result.status]), [['publish', at(3), 'committed'], ['call', at(4), 'committed'], ['call', at(4), 'committed']]);
  assert.equal(snap.apps['mail-dana'].data.messages[0].read, false);
});

test('local --check builds the timeline named by a solution case from the locked package', (t) => {
  const f = fixture(t);
  f.world = 'module.exports = () => []';
  f.script.messages = f.script.messages.filter((m) => m.id !== 'second');
  f.timeline = f.timeline.replace(/  - id: two\n[^]*?(?=  - id: late)/, '');
  fs.writeFileSync(path.join(f.dir, 'solution/solve.sh'), '#!/bin/sh\ntouch solved\n');
  fs.writeFileSync(path.join(f.dir, 'tests/test.sh'), `#!/bin/sh
set -eu
node -e '
  const fs = require("fs");
  const {sessions, session} = JSON.parse(fs.readFileSync(process.env.PALE_STATE_FILE));
  if (sessions.some(s => s.id === "s2")) throw new Error("wrong timeline variant");
  const score = Number(fs.existsSync("solved"));
  const dir = process.env.PALE_LOG_DIR;
  fs.writeFileSync(dir + "/reward.json", JSON.stringify({reward:score}));
  fs.writeFileSync(dir + "/outcome.json", JSON.stringify({score,max_score:1,pass:!!score,forbidden:{}}));
'
`);
  write(path.join(f.dir, 'solution/variants.json'), { variants: [{ id: 'branch', variant: 'alternate', expect: { pass: true, score: 1 } }] });
  ok(f.build());
  assert.equal(read(path.join(f.out, 'lifepack-build.json')).variant, 'main');
  const result = spawnSync(process.execPath, [path.join(repo, 'scripts/lifepack/local-run.cjs'), f.out, '--check', '--variant', 'alternate'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /PASS: 2 cases/);
});

test('private traces order reads and refusals against chat, including a timed reply to silence', async (t) => {
  const f = fixture(t);
  f.timeline = 'record_tool_calls: true\n' + f.timeline;
  const payload = read(path.join(f.dir, 'context/events/mail.json'));
  f.world = `module.exports = ({now, delivered}) => {
      if (!delivered.some(d => d.id === 'recheck')) return [{id:'recheck', app:'mail', recheck:true,
        event: {...${JSON.stringify(payload)}, at:now, event_id:'recheck', payload:{...${JSON.stringify(payload.payload)},id:'recheck',subject:'First notice',body:'Recheck this delivery.'}}}];
      if (!delivered.some(d => d.id === 'observed')) return [{id:'observed', app:'mail',
        event: {...${JSON.stringify(payload)}, at:now, event_id:'observed', payload:{...${JSON.stringify(payload.payload)},id:'observed',subject:'Second notice',body:'The first event was observed.'}}}];
      return [];
    };
    module.exports.matches = ({ rule, candidates }) => rule === 'silent' && !candidates.length;`;
  f.script.replies = [{ id: 'silent', at: at(5), session: 's1', match: { script: true }, text: 'Are you there?' }];
  ok(f.build('--variant', 'alternate'));
  f.init(); f.open('s1');
  const chat = await f.connect('chat');
  const mail = await f.connect('mail');
  await mail.call('mail.search', { query: 'absent' });
  await chat.call('chat.wait', { until: at(5) });
  await mail.request('tools/call', { name: 'mail.get', arguments: { id: 'missing' } });
  await chat.call('chat.send', { text: 'Yes' });
  const snap = f.snapshot();
  assert.equal(snap.variant, 'alternate');
  const [readCall, refused] = snap.tool_calls;
  assert.ok(snap.delivered.find(d => d.id === 'observed').trace < readCall.trace);
  assert.equal(readCall.args.query, 'absent');
  assert.equal(readCall.result.status, 'ok');
  assert.notEqual(refused.result.status, 'ok');
  const answer = snap.chat.messages.find(m => m.rule === 'silent');
  assert.ok(readCall.trace < answer.trace && answer.trace < refused.trace && refused.trace < snap.chat.messages.at(-1).trace);
  assert.ok(snap.delivered.find(d => d.id === 'mail').trace < answer.trace);
  assert.match(fs.readFileSync(path.join(f.out, 'steps/s1/solution/solve.sh'), 'utf8'), /export PALE_TIMELINE_VARIANT=alternate/);
});
