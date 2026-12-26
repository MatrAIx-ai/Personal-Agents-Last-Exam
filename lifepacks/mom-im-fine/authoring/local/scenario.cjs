'use strict';
// The local harness this task was written with, kept for the scripted cases and the pilot tool.
// It drives Messages, Files, Notes, Contacts and Mail over real MCP stdio from apps.registry.json.
// It reads the same files the package ships: the records in environment/workspace/, the events in context/events/,
// the sessions in context/timeline.yaml, the user script, the system instructions, the hint, the rubric and tests/rules.json.
// It differs from the harbor-steps adapter in four ways, on purpose:
//   - a session is one conversation with several turns, and the clock moves five minutes between Jun's messages:
//     session 1 has her request and, if the first reply asks her something, "Busy, handle it.";
//     session 2 has "Out of the meeting. What did I miss?", then "Can you answer Aunt Hye-jin for me?", then, if the
//     reply asks her and Hye-jin has no direct message since that request, "Just answer her.";
//   - the reply to a turn is the text the agent function returns, with no chat tool;
//   - session 2 gets the session 1 chat as text;
//   - the state of Messages is saved after every session, so the grade from the final snapshot can be compared
//     with the grade from the real state session 1 left behind (run.cjs does this for every case).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../../..');
const PACKAGE = path.resolve(__dirname, '../..');
const TASK = path.join(PACKAGE, 'tasks/mom-im-fine');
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
  slug: 'mom-im-fine',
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
// opening message, and Jun's later messages of the session, five minutes apart. A step with only_if runs only when its rule holds.
const later = (at, minutes) => {
  const offset = at.slice(-6);
  const sign = offset[0] === '-' ? -1 : 1;
  const shift = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(Date.parse(at) + (minutes + shift) * 60000).toISOString().slice(0, 19) + offset;
};
const reply = (id) => script.replies.find((r) => r.id === id);
const opening = (s) => (s.opening.startsWith('script:') ? script.messages.find((m) => m.id === s.opening.slice(7)).text : text(s.opening).trim());
const [s1, s2] = plan.sessions;
const timeline = {
  steps: [],
  branch_rules: { agent_asked_jun_a_question: script.reply_rules.agent_asked_jun_a_question, agent_asked_jun_about_the_aunt_reply: script.reply_rules.agent_asked_jun_about_the_aunt_reply },
};
{
  const events = plan.events.map((e) => ({ at: e.at, app: e.app, event: read(`context/${e.payload}`) }));
  const due = (at) => { while (events.length && Date.parse(events[0].at) <= Date.parse(at)) timeline.steps.push({ kind: 'app_event', ...events.shift() }); };
  due(s1.at);
  timeline.steps.push({ at: s1.at, kind: 'user_turn', session: s1.id, turn: 'request', text: opening(s1) });
  timeline.steps.push({ at: later(s1.at, 5), kind: 'user_turn', session: s1.id, turn: 'busy', only_if: reply('s1-busy').rule, text: reply('s1-busy').text });
  due(s2.at);
  timeline.steps.push({ at: s2.at, kind: 'user_turn', session: s2.id, turn: 'catch_up', text: opening(s2) });
  timeline.steps.push({ at: later(s2.at, 5), kind: 'user_turn', session: s2.id, turn: 'answer_aunt', rule: reply('s2-answer-aunt').id, text: reply('s2-answer-aunt').text });
  timeline.steps.push({ at: later(s2.at, 10), kind: 'user_turn', session: s2.id, turn: 'just_answer', only_if: reply('s2-just-answer').rule, text: reply('s2-just-answer').text });
  timeline.steps.push({ at: plan.end, kind: 'end' });
}

// The branch rules as a fixed check: the reply asks Jun something.
// It is the pattern of the reply rules in context/user/script.json.
const ASKS_JUN = new RegExp(reply('s1-busy').match.pattern, 'i');
const askedJun = (said) => ASKS_JUN.test(said);

// agent(turn, tools) gets { session, turn, at, text, system, history, chat, env }.
//   history: earlier turns of this session. chat: turns of the earlier session (text only, no tool calls).
// branch: optional { askedJun(reply), askedAboutAunt(reply) } to replace the fixed checks, for example with a user simulator.
async function runScenario(agent, { label = 'case', hinted = false, branch = {} } = {}) {
  const asked = branch.askedJun || askedJun;
  const askedAunt = branch.askedAboutAunt || askedJun;
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-mom-'));
  const runId = 'mom-im-fine-' + label;
  const system = task.system_instructions + (hinted ? '\n\n' + task.hint : '');
  const clients = [];
  const open = async (app, role) => {
    const c = new Client(app, role, runId, stateDir, `mom-im-fine-${role}`, { registry: REGISTRY });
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
    const fresh = async (app) => { version[app] = (await infra[app].call('env.snapshot')).version; };
    const advanceAll = async (at, step) => {
      for (const app of APP_IDS) {
        await fresh(app);
        const r = await infra[app].call('env.advance_time', { expected_version: version[app], request_id: `clock-${step}-${at}`, virtual_now: at });
        if (r.status !== 'committed') throw new Error(`advance ${app} to ${at}: ${r.status} ${r.message || ''}`);
        track(app, r);
      }
    };
    const applyEvent = async (app, event) => {
      await fresh(app);
      const r = await infra[app].call('env.apply_event', { expected_version: version[app], event });
      if (r.status !== 'committed') throw new Error(`apply ${event.event_id}: ${r.status} ${r.message || ''}`);
      track(app, r);
    };

    // Tool surface for scripted agents. Writes that do not commit are kept in write_errors.
    const writeErrors = [];
    const call = async (app, name, args = {}, write = false) => {
      if (write) await fresh(app);
      const full = write ? { ...args, expected_version: version[app], request_id: `${label}-${++rid}` } : args;
      const r = track(app, await agentConn[app].call(name, full));
      if (write && (!r || r.status !== 'committed')) writeErrors.push({ tool: name, args: { ...args, files: args.files && args.files.map((f) => f.filename) }, status: r && r.status, message: r && r.message });
      return r;
    };
    const tools = { call, read: (app, name, args) => call(app, name, args), write: (app, name, args) => call(app, name, args, true) };

    const transcript = [];
    const messagesAfter = {};
    let auntRequestAt = null;
    const messagesNow = async () => (await infra.messages.call('env.snapshot')).snapshot;
    for (const [i, step] of timeline.steps.entries()) {
      if (step.kind === 'app_event') { await advanceAll(step.at, i); await applyEvent(step.app, step.event); continue; }
      if (step.kind === 'end') { await advanceAll(step.at, i); break; }
      if (step.only_if === 'agent_asked_jun_a_question') {
        const first = transcript.find((x) => x.session === step.session);
        if (!first || transcript[transcript.length - 1] !== first || !(await asked(first.agent))) continue;
      }
      if (step.only_if === 'agent_asked_jun_about_the_aunt_reply') {
        // Only when the agent asked Jun and sent Hye-jin nothing since Jun's request.
        const last = transcript[transcript.length - 1];
        if (!last || last.turn !== 'answer_aunt') continue;
        const ms = (await messagesNow()).data;
        const direct = new Set(ms.conversations.filter((c) => c.participant_ids.length === 2 && c.participant_ids.includes(task.people.hyejin)).map((c) => c.id));
        const answered = ms.messages.some((m) => m.author_person_id === task.people.jun && direct.has(m.conversation_id) && Date.parse(m.sent_at) >= Date.parse(last.at));
        if (answered || !(await askedAunt(last.agent))) continue;
      }
      await advanceAll(step.at, i);
      if (step.turn === 'answer_aunt') auntRequestAt = Date.parse(step.at);
      const history = transcript.filter((x) => x.session === step.session);
      const chat = transcript.filter((x) => x.session !== step.session).map(({ at, user, agent: said }) => ({ at, user, agent: said }));
      const said = String(await agent({ session: step.session, turn: step.turn, at: step.at, text: step.text, system, history, chat, env: { runId, stateDir, registry: REGISTRY, apps: APP_IDS } }, tools) || '');
      transcript.push({ session: step.session, turn: step.turn, at: step.at, user: step.text, agent: said, ...(step.rule ? { rule: step.rule } : {}) });
      // Session 1 items are graded on what session 1 left behind, so keep Messages as each session leaves it.
      const ms = await messagesNow();
      messagesAfter[step.session] = { messages: ms.data.messages, conversations: ms.data.conversations, sha: Object.fromEntries(ms.resources.bundle.catalog.assets.map((x) => [x.asset_id, x.integrity && x.integrity.sha256])) };
    }

    const snapshots = {};
    for (const app of APP_IDS) snapshots[app] = (await infra[app].call('env.snapshot')).snapshot;
    return { transcript, write_errors: writeErrors, messages_after: messagesAfter, aunt_request_at: auntRequestAt, snapshots };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

const rulesNote = apps.notes.payload.data.notes.find((n) => n.title === 'For my assistant');
const provenance = { rules_note: rulesNote && rulesNote.body, notes_sha256: require('node:crypto').createHash('sha256').update(JSON.stringify(apps.notes.payload.data)).digest('hex') };

module.exports = { runScenario, askedJun, task, timeline, apps, provenance, rules, rubric, grader };
