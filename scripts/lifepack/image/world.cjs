'use strict';
// What the task's world does between the agent's actions: the timeline's fixed events, and the steps its event
// script returns (events, the calls of people other than the agent's user, Messaging deliveries).
// One list is fixed and stored before its first step runs, and every finished step is recorded at once, so a retry
// after a failure repeats nothing and does not ask the script about a half-updated state.
// Steps run in time order, and a list ends at its first call or publish: the script sees that outcome before
// anything later happens.
const { CONVERSATION_FILE, readJson, instance, publish, messagingConfig, updateConversation, withChatLock, withWorldLock, withConns, taskConfig } = require('./lib.cjs');
const { generatedEvents } = require('./event-script.cjs');

// A script whose steps keep producing new steps is stopped here. Every call or publish takes a round of its own.
const MAX_ROUNDS = 100;
const ok = (r, statuses, what) => {
  if (!r || !statuses.includes(r.status)) throw new Error(`${what}: ${r && r.status} ${(r && r.message) || ''}`);
  return r;
};
const timeOf = (step) => (step.event ? step.event.at : step.at);
const version = async (conn) => (await conn.call('env.snapshot')).version;
const names = (task) => task.instances.map((i) => i.name);
// Two instances may each have a step of the same ID, so a step is known by instance and ID.
const key = (step) => `${step.app}\n${step.id}`;

// A value a step needs that must not change when the step is tried again: made once, stored with the pending list.
async function prepared(step, make) {
  const saved = await withChatLock(() => (readJson(CONVERSATION_FILE).pending || {}).prepared || {});
  if (key(step) in saved) return saved[key(step)];
  const value = await make();
  await updateConversation((c) => { c.pending.prepared = { ...(c.pending.prepared || {}), [key(step)]: value }; });
  return value;
}

async function snapshots(task, open) {
  const state = {};
  for (const name of names(task)) state[name] = (await (await open(name)).call('env.snapshot')).snapshot;
  return state;
}

// Moves every instance that is behind `at` up to it. An instance already there, or ahead, is left alone.
async function advance(task, open, at, requestId) {
  for (const name of names(task)) {
    const conn = await open(name);
    const snap = await conn.call('env.snapshot');
    if (Date.parse(snap.snapshot.virtual_now) >= Date.parse(at)) continue;
    ok(await conn.call('env.advance_time', { expected_version: snap.version, request_id: requestId, virtual_now: at }), ['committed'], `advance ${name}`);
  }
}

// The instance a published message is for. An account reference names it. A person reference means the account of
// that person the publisher may reach on the message's channel, as Messaging resolves it. With no single match the
// publisher's own state is used and the router answers that the recipient is unavailable or ambiguous.
async function receiverOf(task, open, publisher, message) {
  const to = message && message.data && message.data.recipient;
  const held = (appId, accountId) => task.instances.find((i) => i.app_id === appId && i.account_id === accountId);
  if (to && to.kind === 'app_account_ref') return held(to.app_id, to.id) || publisher;
  if (to && to.kind === 'person_ref') {
    const reachable = (messagingConfig(publisher).publishers || []).filter((p) => p.app_id === publisher.app_id)
      .flatMap((p) => p.allowed_recipients || []).filter((r) => r.channel === message.data.channel)
      .map((r) => held(r.app_id, r.account_id)).filter(Boolean);
    const owned = [];
    for (const i of new Set(reachable)) {
      if ((await (await open(i.name)).call('env.snapshot')).snapshot.data.owner_person_id === to.id) owned.push(i);
    }
    if (owned.length === 1) return owned[0];
  }
  return publisher;
}

async function execute(task, open, step) {
  if (step.event) {
    const conn = await open(step.app);
    const r = ok(await conn.call('env.apply_event', { expected_version: await version(conn), event: step.event }), ['committed', ...(step.allow_status || [])], `event ${step.id}`);
    if (r.duplicate) console.error(`event ${step.id} was already applied`);
    return r.status === 'committed' ? null : { status: r.status };
  }
  // A call or a publish happens at its own time: the clocks reach it first, as they would for a person acting then.
  await advance(task, open, step.at, `clock-${step.id}`);
  if (step.call) {
    const owner = await open.owner(step.app);
    // The version the call names is fixed before its first try. A retry after a lost answer then sends the same
    // arguments, and Core returns the first receipt instead of a conflict.
    const expected = await prepared(step, async () => version(await open(step.app)));
    const r = await owner.call(step.call.name, { ...step.call.arguments, expected_version: expected, request_id: step.id });
    if (!r || typeof r.status !== 'string') throw new Error(`call ${step.id}: ${step.call.name} returned no status`);
    return { status: r.status, ...(r.code ? { code: r.code } : {}), ...(r.id ? { id: r.id } : {}) };
  }
  let message = step.publish.message;
  if (!message) {
    const read = await (await open.owner(step.app)).call(step.publish.name, step.publish.arguments);
    if (!read || !read.message || typeof read.message !== 'object') throw new Error(`publish ${step.id}: ${step.publish.name} returned no message`);
    message = read.message;
  }
  const publisher = instance(task, step.app);
  const receipt = await publish(publisher, await receiverOf(task, open, publisher, message), step.id, message);
  if (!receipt || !['committed', 'rejected'].includes(receipt.status)) {
    throw new Error(`publish ${step.id}: the delivery outcome is ${receipt && receipt.status}; the run stops for reconciliation`);
  }
  const { status, code, reason, event_id, target } = receipt;
  // stop_run: Messaging has halted this router for the run. The receipt is kept and the run stops (see deliver).
  return { status, ...(code ? { code } : {}), ...(typeof reason === 'string' ? { reason } : {}), ...(event_id ? { event_id } : {}), ...(target ? { target } : {}),
    ...(receipt.stop_run ? { stop_run: true } : {}) };
}

// Runs the steps that are due at one moment and returns their IDs.
//   moment: { phase: 'between' | 'during', session: { id, at }, previous, trigger }
//   fixed:  the timeline events due now
//   script: the event script's source, or null
async function deliver(task, open, moment, fixed, script) {
  const { phase, session } = moment;
  const done = [];
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    let pending = await withChatLock(() => readJson(CONVERSATION_FILE).pending);
    if (pending && (pending.session !== session.id || (pending.phase || 'between') !== phase)) pending = null;
    if (!pending) {
      const conversation = await withChatLock(() => readJson(CONVERSATION_FILE));
      const delivered = conversation.delivered || [];
      const has = new Set(delivered.map((d) => `${d.app}\n${d.id}`));
      // A fixed event that an earlier, optional session already delivered is not due again.
      const base = fixed.filter((e) => !has.has(key(e)));
      const extra = script ? generatedEvents(script, {
        phase, session, previous: moment.previous || null, trigger: moment.trigger || null, start: task.start,
        apps: await snapshots(task, open), chat: conversation.chat, delivered,
        fixed: base.map((e) => ({ id: e.id, app: e.app, at: timeOf(e) })),
      }, names(task), task.instances) : [];
      // Stable sort: at the same time, fixed events come first.
      const due = [...base, ...extra].sort((a, b) => Date.parse(timeOf(a)) - Date.parse(timeOf(b)));
      if (!due.length) return done;
      // The list ends at the first call or publish. What comes after it is asked for again in the next round, when
      // the script has seen that outcome: a step that follows from it, at the same time, then runs before later events.
      const first = due.findIndex((s) => s.call || s.publish);
      const events = first === -1 ? due : due.slice(0, first + 1);
      pending = { session: session.id, phase, events, done: [] };
      await updateConversation((c) => { c.pending = pending; });
    }
    for (const step of pending.events) {
      if ((pending.done || []).includes(key(step))) continue;
      const result = await execute(task, open, step);
      await updateConversation((c) => {
        c.pending.done = [...(c.pending.done || []), key(step)];
        c.delivered = [...(c.delivered || []), {
          id: step.id, app: step.app, at: timeOf(step), session: session.id,
          ...(phase === 'during' ? { during: true } : {}), ...(step.call ? { kind: 'call' } : step.publish ? { kind: 'publish' } : {}), ...(result ? { result } : {}),
        }];
      });
      done.push(step.id);
      if (result && result.stop_run) {
        throw new Error(`publish ${step.id}: Messaging stopped the run (${result.code || result.status}); no later delivery can be made`);
      }
    }
    await updateConversation((c) => { delete c.pending; });
    // Only a call or a publish has an outcome the script has not seen, and later steps may still wait behind it.
    // A list of events alone was the whole of what is due, and ends the moment.
    if (!pending.events.some((s) => s.call || s.publish)) return done;
  }
  throw new Error(`event script: still returning steps after ${MAX_ROUNDS} rounds`);
}

// After a committed agent action on an instance the task named in react_to: the script runs again inside the
// session. Called from the agent's connection (connect.cjs) before the agent sees the action's result.
async function react(name, tool) {
  const task = taskConfig();
  return withWorldLock(async () => {
    const { session, sessions } = await withChatLock(() => readJson(CONVERSATION_FILE));
    const world = session && session.world;
    if (!session || !session.id || !world || !world.react_to.includes(name)) return [];
    const opened = (sessions || []).filter((s) => s.at && s.id !== session.id);
    return withConns('infra', 'pale-task-react', (open) => deliver(task, open, {
      phase: 'during', session: { id: session.id, at: session.at }, previous: opened.length ? opened[opened.length - 1] : null, trigger: { app: name, tool },
    }, [], world.script));
  });
}

module.exports = { deliver, react, advance, snapshots, ok };
