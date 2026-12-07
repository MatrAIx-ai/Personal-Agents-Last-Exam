'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { packageHashes } = require('../../scripts/lifepack/integrity.cjs');
const { generatedEvents } = require('../../scripts/lifepack/image/event-script.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'examples/lifepacks/offer-start-date');
const builder = path.join(repo, 'scripts/lifepack/to-harbor.cjs');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');

const mail = (id, at, over = {}) => ({ event_id: `evt-${id}`, at, operation: 'mail.deliver', payload: { id: `m-${id}`, thread_id: `t-${id}`, account_id: 'mail-kai', from: 'elena@ruiz-immigration.example', to: ['kai.deng@mailbox.example'], subject: 'Reply', body: 'Reply', received_at: at, folder: 'inbox', read: false, attachments: [], ...over } });

// Builds the example task with an event script and, if asked, a second session opened by a system notice.
function task(t, script, { system = false, timeline = (x) => x, expectFailure = false } = {}) {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-events-')), 'package');
  t.after(() => fs.rmSync(path.dirname(root), { recursive: true, force: true }));
  fs.cpSync(packageDir, root, { recursive: true });
  const dir = path.join(root, 'tasks/offer-start-date');
  const file = path.join(dir, 'context/timeline.yaml');
  let text = fs.readFileSync(file, 'utf8').replace('\nsessions:', '\nevent_script: world.cjs\n\nsessions:');
  if (system) text = text.replace('opened_by: user\n    opening: script:s2-open', 'opened_by: system\n    opening: script:s2-open');
  fs.writeFileSync(file, timeline(text));
  if (script !== null) fs.writeFileSync(path.join(dir, 'context/world.cjs'), script);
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
  return {
    out, state,
    open: (id) => run(['session', '-'], fs.readFileSync(path.join(out, 'steps', id, 'workdir/.pale-step.json'))),
    ok,
    say(text) {
      const c = read(path.join(state, 'conversation.json'));
      c.chat.messages.push({ id: 'test', session: c.session.id, at: c.session.at, role: 'assistant', text });
      write(path.join(state, 'conversation.json'), c);
    },
    conversation: () => read(path.join(state, 'conversation.json')),
    snapshot() { const f = path.join(state, '../snap.json'); ok(run(['snapshot', f])); return read(f); },
  };
}

const conditional = `module.exports = ({ session, chat }) => {
  const asked = chat.messages.some((m) => m.role === 'assistant' && /backup/i.test(m.text));
  if (session.id !== 's2' || !asked) return [];
  return [{ id: 'backup-agrees', app: 'mail', event: ${JSON.stringify(mail('backup', '2026-11-17T10:00:00-08:00'))} }];
};`;

test('an event is delivered only when the agent acted, in time order with fixed events', (t) => {
  for (const asked of [true, false]) {
    const f = task(t, conditional);
    f.ok(f.open('s1'));
    f.say(asked ? 'I asked the backup.' : 'Nothing to report.');
    f.ok(f.open('s2'));
    const snap = f.snapshot();
    assert.deepEqual(snap.delivered.map((e) => e.id), asked ? ['backup-agrees', 'elena-2026-11-18'] : ['elena-2026-11-18']);
    assert.equal(JSON.stringify(snap.apps.mail).includes('m-backup'), asked);
    assert.equal(f.conversation().pending, undefined);
  }
});

test('the script sees App state and what was delivered before', (t) => {
  const f = task(t, `module.exports = ({ session, previous, apps, delivered, fixed }) => {
    if (session.id === 's1') {
      if (previous !== null) throw new Error('no session comes before s1');
      return [{ id: 'first', app: 'mail', event: ${JSON.stringify(mail('first', '2026-11-16T09:00:00-08:00'))} }];
    }
    if (!JSON.stringify(apps.mail).includes('m-first')) throw new Error('state is missing');
    if (previous.id !== 's1' || delivered[0].id !== 'first' || fixed[0].id !== 'elena-2026-11-18') throw new Error('input is wrong');
    return [];
  };`);
  f.ok(f.open('s1'));
  f.ok(f.open('s2'));
});

test('a system session is labelled for the agent and in the chat', (t) => {
  const f = task(t, 'module.exports = () => [];', { system: true });
  f.ok(f.open('s1'));
  f.ok(f.open('s2'));
  assert.deepEqual(f.conversation().chat.messages.map((m) => m.role), ['user', 'system']);
  assert.match(fs.readFileSync(path.join(f.out, 'steps/s2/instruction.md'), 'utf8'), /System notice:\n/);
  assert.doesNotMatch(fs.readFileSync(path.join(f.out, 'steps/s2/instruction.md'), 'utf8'), / writes:\n/);
  assert.match(fs.readFileSync(path.join(f.out, 'steps/s1/instruction.md'), 'utf8'), / writes:\n/);
});

test('a retry after a failed delivery uses the stored list and applies nothing twice', (t) => {
  const f = task(t, `module.exports = ({ session }) => session.id !== 's2' ? [] : [
    { id: 'good', app: 'mail', event: ${JSON.stringify(mail('good', '2026-11-17T10:00:00-08:00'))} },
    { id: 'bad', app: 'mail', event: ${JSON.stringify({ ...mail('bad', '2026-11-17T11:00:00-08:00'), operation: 'mail.no_such_operation' })} },
  ];`);
  f.ok(f.open('s1'));
  for (let i = 0; i < 2; i += 1) {
    const r = f.open('s2');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /event bad/);
    assert.equal(f.conversation().session.id, 's1');
    assert.deepEqual(f.conversation().pending.events.map((e) => e.id), ['good', 'bad', 'elena-2026-11-18']);
  }
  // Repair the stored list: the good event is recognised as a duplicate and the session opens.
  const c = f.conversation();
  c.pending.events = c.pending.events.filter((e) => e.id !== 'bad');
  write(path.join(f.state, 'conversation.json'), c);
  f.ok(f.open('s2'));
  assert.deepEqual(f.conversation().delivered.map((e) => e.id), ['good', 'elena-2026-11-18']);
  assert.equal(JSON.stringify(f.snapshot().apps.mail).split('"m-good"').length - 1 > 0, true);
});

test('the script is in the step data only, not in the image or the agent instructions', (t) => {
  const f = task(t, conditional);
  const hits = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (fs.readFileSync(p).includes('backup-agrees')) hits.push(path.relative(f.out, p)); } };
  walk(f.out);
  assert.deepEqual(hits.sort(), ['steps/s1/workdir/.pale-step.json', 'steps/s2/workdir/.pale-step.json']);
});

test('a missing or escaping script file and a per-event condition stop the build', (t) => {
  assert.match(task(t, null, { expectFailure: true }).stderr, /event_script: file context\/world\.cjs not found/);
  assert.match(task(t, conditional, { expectFailure: true, timeline: (x) => x.replace('world.cjs', '../../../../x.cjs') }).stderr, /path must remain inside/);
  assert.match(task(t, conditional, { expectFailure: true, timeline: (x) => x.replace('    app: mail\n', '    app: mail\n    when: asked\n') }).stderr, /use event_script/);
});

test('invalid results are rejected', () => {
  const input = { session: { id: 's2', at: '2026-11-19T09:00:00-08:00' }, previous: { id: 's1', at: '2026-11-16T09:00:00-08:00' }, start: '2026-11-16T09:00:00-08:00', apps: {}, chat: { messages: [] }, delivered: [{ id: 'old' }], fixed: [{ id: 'due' }] };
  const run = (source, over = {}) => generatedEvents(source, { ...input, ...over }, ['mail']);
  const one = (e) => `module.exports = () => [${JSON.stringify({ id: 'x', app: 'mail', event: { at: '2026-11-17T09:00:00-08:00' }, ...e })}];`;
  assert.equal(run(one({})).length, 1);
  assert.equal(run(one({ event: { at: input.session.at } })).length, 1);
  assert.equal(run(one({ event: { at: input.start } }), { previous: null }).length, 1);
  for (const [source, message] of [
    [one({ id: 'old' }), /used before/], [one({ id: 'due' }), /used before/], [one({ id: 'Not valid' }), /id must be/],
    [one({ app: 'bank' }), /not an App/], [one({ event: { at: '2026-11-17T09:00:00' } }), /UTC offset/], [one({ event: null }), /UTC offset/],
    [one({ event: { at: input.previous.at } }), /outside the time/], [one({ event: { at: '2026-11-19T09:00:01-08:00' } }), /outside the time/],
    ['module.exports = () => ({});', /list of events/], ['module.exports = () => undefined;', /list of events/],
    ['module.exports = 3;', /one function/], ['module.exports = () => { throw new Error("broken rule"); };', /broken rule/], ['syntax error', /event script failed/],
  ]) assert.throws(() => run(source), message, source);
  assert.throws(() => run(one({ event: { at: '2026-11-16T08:59:59-08:00' } }), { previous: null }), /outside the time/);
  assert.deepEqual(run('console.log("noise"); module.exports = async () => [];'), []);
});

test('a script that does not finish is stopped', () => {
  assert.throws(() => generatedEvents('module.exports = () => { while (true); };', { session: { at: '2026-11-19T09:00:00-08:00' }, delivered: [], fixed: [] }, []), /did not finish/);
});
