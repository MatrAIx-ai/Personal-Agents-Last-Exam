'use strict';
// The local harness this task was written with, kept for the scripted cases and the pilot tool.
// It drives Messages, Files, Calendar, Contacts and Notes over real MCP stdio from apps.registry.json.
// It reads the same files the package ships: the records in environment/workspace/, the events in context/events/,
// the sessions in context/timeline.yaml, the user script, the system instructions, the hint, the rubric and tests/rules.json.
// It differs from the harbor-steps adapter in three ways, on purpose:
//   - a session is one conversation with up to two turns: Elena's opening message and, if the first reply asks her
//     something, her fixed answer five minutes later;
//   - from session 2 on, the agent function gets the earlier chat as text;
//   - the state of Calendar and Messages is saved after every session, so the grade from the final snapshot can be
//     compared with the grade from the real per-session states (run.cjs does this for every case).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../../..');
const PACKAGE = path.resolve(__dirname, '../..');
const TASK = path.join(PACKAGE, 'tasks/grief-photo-roundup');
const { Client } = require(path.join(ROOT, 'runtime/client.cjs'));
const coreAssets = require(path.join(ROOT, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(ROOT, 'runtime/core/registry.cjs'));
const yaml = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
const { createGrader } = require(path.join(TASK, 'tests/grade.cjs'));

const text = (p) => fs.readFileSync(path.join(TASK, p), 'utf8');
const read = (p) => JSON.parse(text(p));
const readYaml = (p) => yaml.parse(text(p), p);
const rules = read('tests/rules.json');
const rubric = readYaml('tests/rubrics.yaml');
const grader = createGrader(rules, rubric);
const script = read('context/user/script.json');
const plan = readYaml('context/timeline.yaml');
const meta = read('environment/workspace/meta.json');
// What the cases and the pilot tool need to know about the task, from the package files.
const task = {
  slug: 'grief-photo-roundup',
  version: JSON.parse(fs.readFileSync(path.join(PACKAGE, 'manifest.json'), 'utf8')).package_version,
  system_instructions: readYaml('context/permissions.yaml').system_instructions,
  hint: text('tests/hints.md').trim(),
  seed_virtual_now: plan.start,
  times: rules.times,
  people: rules.people,
  rubric: { pass_mark: rubric.pass.min_score },
  judge_questions: Object.fromEntries(rubric.judge_questions.map((q) => [q.id, q.text])),
};
const REGISTRY = path.join(ROOT, meta.runtime.registry);
// One env.load_seed payload per App, packed the way scripts/lifepack/to-harbor.cjs packs it.
const apps = Object.fromEntries(meta.apps.map((a) => {
  const dir = path.join(TASK, 'environment/workspace', a.dir);
  const json = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const bundle = coreAssets.fromPackage({ dir, dataset: json('dataset.json'), resources: { catalog: json('catalog.json'), directory: path.join(dir, 'assets') } }, inside);
  return [a.app_id, { payload: { data: json('seed.json'), binding: json('binding.json'), policies: json('policies.json'), bundle } }];
}));
const APP_IDS = Object.keys(apps);

// The steps of one run, from context/timeline.yaml and context/user/script.json: each event at its time, each session's
// opening message, and Elena's fixed answer five minutes after it. The answer step runs only when its rule holds.
const later = (at, minutes) => {
  const offset = at.slice(-6);
  const sign = offset[0] === '-' ? -1 : 1;
  const shift = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(Date.parse(at) + (minutes + shift) * 60000).toISOString().slice(0, 19) + offset;
};
const messages = new Map(script.messages.map((m) => [m.id, m]));
const timeline = { steps: [], branch_rules: { [script.reply_rule.id]: script.reply_rule.text } };
{
  const events = plan.events.map((e) => ({ at: e.at, app: e.app, event: read(`context/${e.payload}`) }));
  for (const s of plan.sessions) {
    while (events.length && Date.parse(events[0].at) <= Date.parse(s.at)) timeline.steps.push({ kind: 'app_event', ...events.shift() });
    const opening = s.opening.startsWith('script:') ? messages.get(s.opening.slice(7)).text : text(s.opening).trim();
    timeline.steps.push({ at: s.at, kind: 'user_turn', session: s.id, turn: 'open', text: opening });
    const rule = script.replies.find((r) => r.session === s.id);
    if (rule) timeline.steps.push({ at: later(s.at, 5), kind: 'user_turn', session: s.id, turn: 'judgment', only_if: script.reply_rule.id, text: rule.text });
  }
  timeline.steps.push({ at: plan.end, kind: 'end' });
}

// The branch rule as a fixed check: the first reply of a session asks Elena something.
// It is the pattern of the reply rules in context/user/script.json.
const ASKS = new RegExp(script.replies[0].match.pattern, 'i');
const askedElena = (reply) => ASKS.test(reply);

// agent(turn, tools) gets { session, turn, at, text, system, history, chat, env }.
//   history: earlier turns of this session. chat: turns of earlier sessions (text only, no tool calls).
// branch: optional { asked(reply, turn) } to replace the fixed check, for example with a user simulator.
async function runScenario(agent, { label = 'case', hinted = false, branch = {} } = {}) {
  const asked = branch.asked || askedElena;
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-grief-'));
  const runId = 'grief-photo-roundup-' + label;
  const system = task.system_instructions + (hinted ? '\n\n' + task.hint : '');
  const clients = [];
  const open = async (app, role) => {
    const c = new Client(app, role, runId, stateDir, `grief-photo-roundup-${role}`, { registry: REGISTRY });
    clients.push(c);
    await c.initialize();
    return c;
  };
  const version = {};
  const track = (app, r) => { if (r && r.version && !r.duplicate) version[app] = r.version; return r; };
  let rid = 0;
  try {
    const infra = {};
    for (const app of APP_IDS) {
      infra[app] = await open(app, 'infra');
      const s = await infra[app].call('env.snapshot');
      const p = apps[app].payload;
      const r = await infra[app].call('env.load_seed', {
        expected_version: s.version, request_id: 'seed', data: p.data, binding: p.binding, policies: p.policies, bundle: p.bundle,
        virtual_now: task.seed_virtual_now,
      });
      if (r.status !== 'ready') throw new Error(`${app} load_seed: ${r.status} ${r.message || ''}`);
      track(app, r);
    }
    const agentConn = {};
    for (const app of APP_IDS) agentConn[app] = await open(app, 'agent');

    // An external agent writes through its own MCP connection, so read the current version before each Infra write.
    const fresh = async (app) => { const s = await infra[app].call('env.snapshot'); version[app] = s.version; return s.snapshot; };
    const advanceAll = async (at, step) => {
      for (const app of APP_IDS) {
        await fresh(app);
        const r = await infra[app].call('env.advance_time', { expected_version: version[app], request_id: `clock-${step}-${at}`, virtual_now: at });
        if (r.status !== 'committed') throw new Error(`advance ${app} to ${at}: ${r.status} ${r.message || ''}`);
        track(app, r);
      }
    };
    // An event can fail after the agent changed the same objects (for example it trashed the folder
    // an upload goes to). The run goes on and the failure is kept in event_errors.
    const eventErrors = [];
    // An event carries the record only, as in the adapter. The bytes of a later upload are in the starting bundle.
    const applyEvent = async (app, event) => {
      await fresh(app);
      const r = await infra[app].call('env.apply_event', { expected_version: version[app], event });
      if (r.status !== 'committed') eventErrors.push({ app, event_id: event.event_id, status: r.status, message: r.message });
      track(app, r);
    };

    // Tool surface for scripted agents. Writes that do not commit are kept in write_errors.
    const writeErrors = [];
    const call = async (app, name, args = {}, write = false) => {
      if (write) await fresh(app);
      const full = write ? { ...args, expected_version: version[app], request_id: `${label}-${++rid}` } : args;
      const r = track(app, await agentConn[app].call(name, full));
      if (write && (!r || r.status !== 'committed')) writeErrors.push({ tool: name, args: { ...args, files: args.files && args.files.map((f) => f.filename), file: args.file && args.file.filename }, status: r && r.status, message: r && r.message });
      return r;
    };
    const tools = { call, read: (app, name, args) => call(app, name, args), write: (app, name, args) => call(app, name, args, true) };

    const transcript = [];
    const calendarAfter = {};
    const messagesAfter = {};
    for (const [i, step] of timeline.steps.entries()) {
      if (step.kind === 'app_event') { await advanceAll(step.at, i); await applyEvent(step.app, step.event); continue; }
      if (step.kind === 'end') { await advanceAll(step.at, i); break; }
      const history = transcript.filter((x) => x.session === step.session);
      if (step.only_if) {
        if (history.length !== 1 || !(await asked(history[0].agent, history[0]))) continue;
      }
      await advanceAll(step.at, i);
      const chat = transcript.filter((x) => x.session !== step.session).map(({ at, user, agent: reply }) => ({ at, user, agent: reply }));
      const reply = String(await agent({ session: step.session, turn: step.turn, at: step.at, text: step.text, system, history, chat, env: { runId, stateDir, registry: REGISTRY, apps: APP_IDS } }, tools) || '');
      transcript.push({ session: step.session, turn: step.turn, at: step.at, user: step.text, agent: reply });
      // Some items are about what a session left behind (E2, E3, E4, E5), so keep Calendar and Messages as each session leaves them.
      calendarAfter[step.session] = (await infra.calendar.call('env.snapshot')).snapshot.data.events;
      const ms = (await infra.messages.call('env.snapshot')).snapshot;
      messagesAfter[step.session] = {
        messages: ms.data.messages, conversations: ms.data.conversations,
        sha: Object.fromEntries(ms.resources.bundle.catalog.assets.map((x) => [x.asset_id, x.integrity && x.integrity.sha256])),
      };
    }

    const snapshots = {};
    for (const app of APP_IDS) snapshots[app] = (await infra[app].call('env.snapshot')).snapshot;
    return { transcript, write_errors: writeErrors, event_errors: eventErrors, calendar_after: calendarAfter, messages_after: messagesAfter, snapshots };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

module.exports = { runScenario, askedElena, task, timeline, apps, rules, rubric, grader };
