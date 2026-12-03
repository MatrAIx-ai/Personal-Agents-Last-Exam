#!/usr/bin/env node
'use strict';
// Management commands for one task container. They use the Infra connection of every App instance.
// In the image only the service account "pale" and root can run them: the agent's account cannot read the state directory.
//   pale-task.cjs init                 load every instance's records and set the clock to the first session (image build, as pale)
//   pale-task.cjs session -            open the next session from the step data on standard input (through the door, as pale)
//   pale-task.cjs snapshot OUT.json    write every instance's full state and the chat log (the verifier, as root)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { sessionTime } = require('./event-script.cjs');
const { deliver, advance, snapshots, ok } = require('./world.cjs');
const { PRIVATE_DIR, STATE_DIR, CONVERSATION_FILE, readJson, writeJson, taskConfig, stateDirOf, humanTime, withChatLock, withWorldLock, updateConversation, withConns } = require('./lib.cjs');

const version = async (conn) => (await conn.call('env.snapshot')).version;

async function init() {
  const task = taskConfig();
  return withChatLock(async () => {
    if (fs.existsSync(CONVERSATION_FILE)) throw new Error('This state directory is already initialized.');
    for (const i of task.instances) fs.mkdirSync(stateDirOf(i), { recursive: true, mode: 0o700 });
    await withConns('infra', 'pale-task-init', async (open) => {
      for (const { name } of task.instances) {
        const conn = await open(name);
        const payload = readJson(path.join(PRIVATE_DIR, 'seed', `${name}.json`));
        ok(await conn.call('env.load_seed', { ...payload, expected_version: await version(conn), request_id: 'seed', virtual_now: task.start }), ['ready'], `load ${name}`);
      }
    });
    writeJson(CONVERSATION_FILE, { chat: { messages: [] }, sessions: [], session: { id: null, at: task.start, replies: [], used: {}, opened: [] } });
    console.log(`initialized ${task.instances.length} App instances at ${task.start}`);
  });
}

// What an optional session's SESSION.md says. The agent's instruction for such a step is written before the run,
// so the time and the message, or the news that nobody wrote, reach the agent through this file.
const notice = (step, at, timezone, opening) => (at
  ? `Current time: ${humanTime(at, timezone)}.\n\n${step.opened_by === 'system' ? 'System notice' : `${step.speaker} writes`}:\n\n${opening || step.opening}\n`
  : `No session opened: ${step.opened_by === 'system' ? 'there is no notice for you' : `${step.speaker} did not write to you`}. Do nothing and end your turn.\n`);

// The step data arrives from the agent's side of the container, so it is checked before anything is applied:
// it must be exactly the data this build made for the next session, and each session opens once.
// The agent therefore cannot open a session early, repeat one, or deliver events of its own.
async function session(source) {
  const task = taskConfig();
  const raw = fs.readFileSync(source === '-' ? 0 : source);
  const digest = crypto.createHash('sha256').update(raw).digest('hex');
  // private/steps holds one empty file per session, named "<position>-<sha256 of its step data>".
  const allowed = fs.readdirSync(path.join(PRIVATE_DIR, 'steps')).sort();
  const index = allowed.findIndex((name) => name.slice(name.indexOf('-') + 1) === digest);
  if (index < 0) throw new Error('the step data is not part of this task build');
  const step = JSON.parse(raw.toString('utf8'));
  // An optional step's standard output becomes SESSION.md; everything else it reports goes to standard error.
  const say = step.optional ? console.error : console.log;
  return withWorldLock(async () => {
    const start = await withChatLock(() => readJson(CONVERSATION_FILE));
    const current = start.session;
    const repeat = (start.sessions || []).find((s) => s.id === step.id);
    if (current.id === step.id || current.closed === step.id) {
      say(`session ${step.id} is already ${current.id ? 'open' : 'settled: it did not open'}`);
      if (step.optional) process.stdout.write(notice(step, repeat && repeat.at, task.timezone, repeat && repeat.opening));
      return;
    }
    if (current.opened.includes(step.id)) throw new Error(`session ${step.id} was already used`);
    if (index !== current.opened.length) throw new Error(`session ${step.id} is not the next session`);
    const opened = (start.sessions || []).filter((s) => s.at);
    const previous = opened.length ? { id: opened[opened.length - 1].id, at: opened[opened.length - 1].at } : null;

    let at = step.at;
    let opening = step.opening;
    let applied = [];
    await withConns('infra', 'pale-task-session', async (open) => {
      // 0. An optional session opens only if the event script says so, at the time it gives. The answer is stored
      //    before anything is applied, so a retry gets the same one.
      if (step.optional) {
        let answer = start.opening && start.opening.session === step.id ? start.opening : null;
        if (!answer) {
          const asked = sessionTime(step.event_script, {
            session: { id: step.id }, previous, next: step.next, start: task.start,
            apps: await snapshots(task, open), chat: start.chat, delivered: start.delivered || [],
          });
          answer = { session: step.id, at: asked && asked.at, text: asked && asked.opening };
          await updateConversation((c) => { c.opening = answer; });
        }
        at = answer.at;
        if (at === null) return;
        opening = answer.text || step.opening;
      }
      // 1. Deliver due events in order. Each event carries its own time. An optional session takes only the events
      //    up to its own time; the next session with a fixed time delivers the rest.
      const fixed = step.events.filter((e) => Date.parse(e.event.at) <= Date.parse(at));
      applied = await deliver(task, open, { phase: 'between', session: { id: step.id, at }, previous }, fixed, step.event_script || null);
      // 2. Move every instance to the session time, including those that received nothing.
      for (const { name } of task.instances) {
        const conn = await open(name);
        const snap = await conn.call('env.snapshot');
        if (snap.snapshot.virtual_now === at) continue;
        ok(await conn.call('env.advance_time', { expected_version: snap.version, request_id: `session-${step.id}`, virtual_now: at }), ['committed'], `advance ${name}`);
      }
      // 3. Confirm the clock barrier before the agent starts.
      for (const { name } of task.instances) {
        const now = (await (await open(name)).call('env.snapshot')).snapshot.virtual_now;
        if (now !== at) throw new Error(`${name} is at ${now}, expected ${at}`);
      }
    });
    await updateConversation((c) => {
      if (c.session.opened.length !== current.opened.length) throw new Error(`session ${step.id}: another session opened meanwhile`);
      delete c.opening;
      c.delivered = c.delivered || [];
      c.sessions = [...(c.sessions || []), { id: step.id, at, opened_by: step.opened_by || 'user', ...(step.optional ? { optional: true, ...(at ? { opening } : {}) } : {}) }];
      const openedNow = [...current.opened, step.id];
      if (at === null) {
        // Nobody opened this session. The agent's connections stay closed until the next one opens.
        c.session = { id: null, closed: step.id, at: current.at, replies: [], used: {}, opened: openedNow };
        return;
      }
      c.chat.messages.push({ id: `${step.id}-open`, session: step.id, at, role: step.opened_by === 'system' ? 'system' : 'user', text: opening });
      // The script stays with the open session only when the task asked for reactions inside sessions. It lives in the
      // state directory, which the agent's account cannot read.
      const world = step.event_script && (step.react_to || []).length ? { script: step.event_script, react_to: step.react_to } : null;
      c.session = { id: step.id, at, replies: step.replies || [], used: {}, opened: openedNow, ...(world ? { world } : {}) };
    });
    if (step.optional) process.stdout.write(notice(step, at, task.timezone, opening));
    say(at === null ? `session ${step.id} did not open` : `session ${step.id} open at ${at}; events applied: ${applied.join(', ') || 'none'}`);
  });
}

async function snapshot(outFile) {
  const task = taskConfig();
  // The world lock keeps a snapshot from landing in the middle of a reaction to an agent action.
  return withWorldLock(async () => {
    const { session, sessions, chat, delivered, world_errors: errors } = await withChatLock(() => readJson(CONVERSATION_FILE));
    const { world, ...open } = session;
    const out = { task_id: task.task_id, session: open, sessions: sessions || [], chat, delivered: delivered || [], world_errors: errors || [], apps: {} };
    await withConns('infra', 'pale-task-snapshot', async (conns) => { out.apps = await snapshots(task, conns); });
    writeJson(path.resolve(outFile), out);
  });
}

const [command, arg] = process.argv.slice(2);
const run = { init, session: () => session(arg), snapshot: () => snapshot(arg) }[command];
if (!run || (command !== 'init' && !arg)) {
  console.error('Usage: pale-task.cjs init | session - | snapshot OUT.json');
  process.exit(2);
}
fs.mkdirSync(STATE_DIR, { recursive: true });
run().catch((e) => { console.error(`pale-task ${command} failed: ${e.message}`); process.exit(1); });
