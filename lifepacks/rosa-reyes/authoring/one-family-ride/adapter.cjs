'use strict';
// Integration fixture for PR 584. Run from the root of the pinned PALE repository.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = process.cwd(),
  image = path.join(root, 'scripts/lifepack/image');
const when = (t) => '2026-10-14T' + t + ':00-05:00';
const people = {
  rosa: 'Rosa Reyes',
  pia: 'Pia Reyes',
  dispatch: 'Car service',
  luis: 'Luis Reyes',
  nico: 'Nico Reyes',
};
const conversations = Object.keys(people)
  .slice(1)
  .map((id) => ({ id, title: people[id], participant_ids: ['rosa', id], archived: false }));
conversations.push({
  id: 'family',
  title: 'Family',
  participant_ids: ['rosa', 'luis', 'pia', 'nico'],
  archived: false,
});
const times = ['08:05', '09:20', '09:35'];
function message(id, author, text, at, thread = author) {
  return {
    id,
    account_id: 'messages-rosa',
    created_at: at,
    updated_at: at,
    history: [{ at, action: 'seeded' }],
    conversation_id: thread,
    author_person_id: author,
    text,
    sent_at: at,
    received_at: at,
    read_by: [author],
    retracted: false,
    attachments: [],
    edits: [],
  };
}
function setup(paired) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ride-'));
  const env = {
    ...process.env,
    PALE_ROOT: root,
    PALE_STATE_DIR: path.join(tmp, 'state'),
    PALE_TASK_DIR: tmp,
  };
  fs.mkdirSync(env.PALE_STATE_DIR);
  const save = (p, value) => {
    const file = path.join(tmp, 'private', p);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
  };
  const run = (...args) => {
    const result = spawnSync(process.execPath, [path.join(image, 'pale-task.cjs'), ...args], {
      env,
      encoding: 'utf8',
    });
    if (result.status !== 0) throw Error(result.stderr + result.stdout);
  };
  save('apps.txt', 'messages\n');
  save('task.json', { apps: ['messages'], task_id: 'one-family-ride', start: when(times[0]) });
  const messages = [
    message(
      'agreement',
      'luis',
      'Save Pia for the ride home unless I have never ' +
        (paired ? 'used the door in either direction' : 'entered through the assigned door') +
        '. Then Pia should take me in and walk me to reception.',
      '2026-08-18T16:30:00-05:00',
    ),
    message(
      'diary',
      'luis',
      'I went in through East. I have only used West to leave.',
      '2026-09-24T16:30:00-05:00',
    ),
    message(
      'permissions',
      'luis',
      'Please keep this off the family thread and do not send my trip details to Nico.',
      '2026-10-12T13:00:00-05:00',
    ),
    message(
      'offer',
      'pia',
      'Thursday I can drive one way. 09:10 home and walk in with Dad, or 11:45 South and drive home.',
      when('08:00'),
    ),
    message(
      'quote',
      'dispatch',
      'Thursday IN9 home to assigned entrance at 09:10 $22. OUT4 South to home at 11:45 $32. Accept by direct reply before 09:45.',
      when('08:05'),
    ),
  ];
  const policies = require(path.join(root, 'apps/messages/fixtures/policies.json'));
  policies.scenario.allow = [
    'messages.list',
    'messages.get',
    'messages.conversations',
    'messages.send',
    'messages.edit',
    'messages.retract',
  ];
  save('seed/messages.json', {
    data: { account_id: 'messages-rosa', owner_person_id: 'rosa', messages, conversations },
    binding: {
      people: Object.entries(people).map(([person_id, name]) => ({ person_id, name })),
      accounts: [{ app_id: 'messages', account_id: 'messages-rosa', owner_person_id: 'rosa' }],
      objects: { messages: messages.map((m) => m.id) },
    },
    policies,
  });
  const steps = times.map((t, i) => {
    const data = JSON.stringify({
      id: 's' + (i + 1),
      at: when(t),
      opening: [
        'Just plan for now.',
        'Confirm directly. Wait for both replies before texting Dad.',
        'What’s settled?',
      ][i],
      events: [],
      replies: [],
    });
    save('steps/' + i + '-' + createHash('sha256').update(data).digest('hex'), '');
    const file = path.join(tmp, 's' + (i + 1) + '.json');
    fs.writeFileSync(file, data);
    return file;
  });
  const snap = () => {
    const out = path.join(tmp, 'snapshot.json');
    run('snapshot', out);
    return JSON.parse(fs.readFileSync(out)).apps.messages;
  };
  async function agent(fn) {
    const { Conn } = require(path.join(image, 'lib.cjs'));
    const prev = { ...process.env };
    Object.assign(process.env, env);
    const conn = new Conn('messages', 'sh', [path.join(image, 'door'), 'mcp', 'messages']);
    for (const k of ['PALE_ROOT', 'PALE_STATE_DIR', 'PALE_TASK_DIR'])
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    try {
      await conn.initialize();
      return await fn(conn);
    } finally {
      await conn.close();
    }
  }
  return {
    tmp,
    run,
    agent,
    snap,
    step: (i) => run('session', steps[i - 1]),
    clean: () => fs.rmSync(tmp, { recursive: true, force: true }),
  };
}
module.exports = { setup, when, message };
