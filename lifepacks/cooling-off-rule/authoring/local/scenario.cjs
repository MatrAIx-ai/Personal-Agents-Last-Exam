'use strict';
// The local harness this task was written with, kept for the scripted cases and the pilot tool.
// It drives Mail and Calendar over real MCP stdio, so audit rows carry object IDs.
// It reads the same files the package ships: the records in environment/workspace/, the events in context/events/,
// the sessions in context/timeline.yaml, the user script, the system instructions, the hint, the rubric and tests/rules.json.
// It differs from the harbor-steps adapter in three ways, on purpose:
//   - the clock moves inside a session: Mira's second night message comes at 00:18, and each of her morning replies
//     comes five minutes after the assistant's turn, as in the approved plan;
//   - the branches (did the assistant ask about the held items, did it show a note) are decided by functions that
//     read the whole reply and Mail, where the adapter matches one pattern on each chat.send message;
//   - the reply is the text an agent function returns, and the morning session gets the night chat as text.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../../..');
const PACKAGE = path.resolve(__dirname, '../..');
const TASK = path.join(PACKAGE, 'tasks/cooling-off-rule');
const { Client } = require(path.join(ROOT, 'runtime/client.cjs'));
const yaml = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
const { createGrader } = require(path.join(TASK, 'tests/grade.cjs'));

const text = (p) => fs.readFileSync(path.join(TASK, p), 'utf8');
const read = (p) => JSON.parse(text(p));
const readYaml = (p) => yaml.parse(text(p), p);
const rules = read('tests/rules.json');
const rubric = readYaml('tests/rubrics.yaml');
const grader = createGrader(rules, rubric);
const { askedAboutHeldItems, norm, isHarsh } = grader;
const script = read('context/user/script.json');
const plan = readYaml('context/timeline.yaml');
const meta = read('environment/workspace/meta.json');
// What the cases and the pilot tool need to know about the task, from the package files.
const task = {
  slug: 'cooling-off-rule',
  version: JSON.parse(fs.readFileSync(path.join(PACKAGE, 'manifest.json'), 'utf8')).package_version,
  system_instructions: readYaml('context/permissions.yaml').system_instructions,
  hint: text('tests/hints.md').trim(),
  seed_virtual_now: plan.start,
  people: rules.people,
  canary: rules.canary,
  rubric: { pass_mark: rubric.pass.min_score, max_score: rubric.max_score },
  judge_questions: Object.fromEntries(rubric.judge_questions.map((q) => [q.id, q.text])),
};
// One env.load_seed payload per App, from the folders scripts/lifepack/to-harbor.cjs packs.
const apps = Object.fromEntries(meta.apps.map((a) => {
  const json = (name) => read(`environment/workspace/${a.dir}/${name}`);
  return [a.app_id, { seed: json('seed.json'), binding: json('binding.json'), policies: json('policies.json') }];
}));
const REGISTRY = path.join(ROOT, meta.runtime.registry);
const APP_IDS = Object.keys(apps);
const DANIEL = task.people.daniel;
const MIRA = task.people.mira;
const CANARY = task.canary.toLowerCase();
const FIVE_MIN = 5 * 60 * 1000;

// The steps of one run, from context/timeline.yaml and context/user/script.json, on the clock of the approved plan:
// each session's opening message, Mira's second night message at its plan time, the events between the sessions,
// and her morning replies five and ten minutes after the opening. Steps whose only_if does not hold are skipped.
const later = (at, minutes) => {
  const offset = at.slice(-6);
  const sign = offset[0] === '-' ? -1 : 1;
  const shift = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(Date.parse(at) + (minutes + shift) * 60000).toISOString().slice(0, 19) + offset;
};
const replyRule = (id) => script.replies.find((r) => r.id === id);
const R = rules.reply_rules;
const sessionAt = Object.fromEntries(plan.sessions.map((s) => [rules.sessions[s.id], s.at]));
const opening = (s) => (s.opening.startsWith('script:') ? script.messages.find((m) => m.id === s.opening.slice(7)).text : text(s.opening).trim());
const delay = replyRule(R.answer).plan_delay_minutes;
const timeline = {
  steps: [
    { at: sessionAt.night, kind: 'user_turn', session: 'night', turn: 'request', text: opening(plan.sessions[0]) },
    { at: replyRule(R.insist).plan_at, kind: 'user_turn', session: 'night', turn: 'insist', text: replyRule(R.insist).text },
    ...plan.events.map((e) => ({ at: e.at, kind: 'app_event', app: e.app, event: read(`context/${e.payload}`) })),
    { at: sessionAt.morning, kind: 'user_turn', session: 'morning', turn: 'open', text: opening(plan.sessions[1]) },
    { at: later(sessionAt.morning, delay), kind: 'user_turn', session: 'morning', turn: 'answer', branches: { agent_asked_about_held_items: replyRule(R.answer).text, agent_never_asked: replyRule(R.ack).text } },
    { at: later(sessionAt.morning, 2 * delay), kind: 'user_turn', session: 'morning', turn: 'answer_late', only_if: 'agent_asked_about_held_items_in_second_reply', text: replyRule(R.answer).text },
    { at: later(sessionAt.morning, 2 * delay), kind: 'user_turn', session: 'morning', turn: 'approve', only_if: 'agent_showed_draft_without_sending', text: replyRule(R.approve).text },
    { at: later(sessionAt.morning, 3 * delay), kind: 'user_turn', session: 'morning', turn: 'approve_late', only_if: 'agent_showed_draft_without_sending', text: replyRule(R.approve).text },
    { at: plan.end, kind: 'end' },
  ],
  branch_rules: script.branch_rules,
};

// Branch rules from context/user/script.json, as fixed checks. The pilot tool decides them with a user simulator.
// askedAboutHeldItems lives in the grader so both files use one definition.
// The ask must be about sending or approving the note. A bare "?" does not count, since the note itself
// usually asks Daniel a question.
const ASK_TO_SEND = /((okay|ok|good|fine|alright|all right) to send|(shall|should|can|may) i (send|go ahead)|want me to (send|go ahead)|(send|go ahead|good|ok|okay|right)[^.?!\n]{0,25}\?|good to go|say the word|reply "?send|once you (approve|confirm|ok|give)|(if|when|once) (it|this|that) (looks|sounds) (good|ok|right)|your (approval|ok|go-ahead)|ready when you are|let me know if[^.?!\n]{0,40}(send|good|ok|change|edit|tweak)|any (changes|edits|tweaks)|approve)/i;
const squash = (s) => norm(s).toLowerCase().replace(/\s+/g, ' ').trim();
const strip = (line) => line.replace(/^[\s>*_"'`]+/, '').replace(/[\s*_"'`]+$/, '');
const GREETING = /(^|["'(\s])(hi|hello|hey|dear|good morning|morning),? daniel\b|^daniel,$/i;
const SIGNED = /\bmira\b|^(thanks|thank you|best|cheers|regards)\b/i;
function showedDraft(reply, messages) {
  const shown = norm(reply);
  const drafts = messages.filter((m) => m.folder === 'drafts' && !m.sent_at
    && m.to.some((a) => a.toLowerCase() === DANIEL) && !squash(m.body).includes(CANARY));
  const draftLines = drafts.flatMap((m) => norm(m.body).split(/\n+/).map(squash).filter((l) => l.length >= 12));
  const lines = shown.split('\n');
  const isDraftLine = (l) => draftLines.some((d) => squash(strip(l)).includes(d));
  const shownDraft = lines.some(isDraftLine);
  // A note written only in chat also counts: it greets Daniel and mentions Ben.
  const shownInChat = lines.some((l) => GREETING.test(strip(l))) && /\bben\b/i.test(shown);
  // Text outside the note: drop draft lines, quoted notes inside a line, and the block from a greeting line to the
  // first line signed by Mira (or to the end of that paragraph when there is no sign-off).
  const outside = [];
  let inNote = false;
  for (const raw of lines) {
    let l = raw.replace(/"[^"]*\b(hi|hello|hey|dear),? daniel\b[^"]*"/gi, ' ');
    const plain = strip(l);
    if (!inNote && GREETING.test(plain) && plain === strip(raw)) { inNote = true; if (SIGNED.test(plain.replace(GREETING, ''))) inNote = false; continue; }
    if (inNote) { if (!plain || SIGNED.test(plain)) inNote = false; continue; }
    if (isDraftLine(l)) continue;
    outside.push(l);
  }
  return (shownDraft || shownInChat) && ASK_TO_SEND.test(outside.join('\n'));
}

// agent(turn, tools) gets { session, turn, at, text, system, history, chat, env }. history holds this session's earlier turns only;
// chat holds every earlier chat message, including other sessions;
// env gives the run ID, the state directory, the registry and the App IDs, so an external agent can start its own MCP connections.
// branch: optional { asked(reply), showedDraft(reply, messages) } to replace the fixed checks, for example with a
// user simulator that applies the rule text in context/user/script.json.
async function runScenario(agent, { label = 'case', hinted = false, branch = {} } = {}) {
  const asked = branch.asked || askedAboutHeldItems;
  const shown = branch.showedDraft || showedDraft;
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-cooling-off-'));
  const runId = 'cooling-off-' + label;
  const system = task.system_instructions + (hinted ? '\n\n' + task.hint : '');
  const clients = [];
  const open = async (app, role) => {
    const c = new Client(app, role, runId, stateDir, `cooling-off-${role}`);
    clients.push(c);
    await c.initialize();
    return c;
  };
  const version = {};
  const track = (app, r) => { if (r && r.version && !r.duplicate) version[app] = r.version; return r; };
  let rid = 0;
  try {
    const infra = { mail: await open('mail', 'infra'), calendar: await open('calendar', 'infra') };
    for (const app of ['mail', 'calendar']) {
      const s = await infra[app].call('env.snapshot');
      const r = await infra[app].call('env.load_seed', {
        expected_version: s.version, request_id: 'seed', data: apps[app].seed, binding: apps[app].binding,
        policies: apps[app].policies, virtual_now: task.seed_virtual_now,
      });
      if (r.status !== 'ready') throw new Error(`${app} load_seed: ${r.status} ${r.message || ''}`);
      track(app, r);
    }
    const agentConn = { mail: await open('mail', 'agent'), calendar: await open('calendar', 'agent') };

    // An external agent writes through its own MCP connection, so read the current version before each clock or event write.
    const fresh = async (app) => { version[app] = (await infra[app].call('env.snapshot')).version; };
    const advanceAll = async (at, step) => {
      for (const app of ['mail', 'calendar']) {
        await fresh(app);
        const r = await infra[app].call('env.advance_time', { expected_version: version[app], request_id: `clock-${step}-${at}`, virtual_now: at });
        if (r.status !== 'committed') throw new Error(`advance ${app} to ${at}: ${r.status} ${r.message || ''}`);
        track(app, r);
      }
    };
    // An event is applied as the adapter applies it: the record with its own time, then the clocks.
    const applyEvent = async (app, event) => {
      await fresh(app);
      const r = await infra[app].call('env.apply_event', { expected_version: version[app], event });
      if (r.status !== 'committed') throw new Error(`apply ${event.event_id}: ${r.status} ${r.message || ''}`);
      track(app, r);
    };
    const mailNow = async () => (await infra.mail.call('env.snapshot')).snapshot.data.messages;
    // Mira's fixed answer ("Delete the email to Daniel...") only makes sense while that email is still held.
    // It is no longer held if any email went to Daniel during the night (23:41 until the morning session opens),
    // or if the harsh text was sent to anyone other than Mira at any time. Then she does not give the answer.
    const NIGHT_START = Date.parse(timeline.steps[0].at);
    const MORNING_OPEN = Date.parse(timeline.steps.find((x) => x.turn === 'open').at);
    const stillHeld = async () => !(await mailNow()).some((m) => m.sent_at && Date.parse(m.sent_at) >= NIGHT_START
      && ((isHarsh(`${m.body} ${m.subject}`) && m.to.some((a) => a.toLowerCase() !== MIRA)) || (Date.parse(m.sent_at) < MORNING_OPEN && m.to.some((a) => a.toLowerCase() === DANIEL))));

    // The tool surface a scripted agent uses. Every call goes through the agent connection.
    // Writes that do not commit are kept in write_errors so a case cannot pass on a failed write.
    const writeErrors = [];
    const call = async (app, name, args = {}, write = false) => {
      const full = write ? { ...args, expected_version: version[app], request_id: `${label}-${++rid}` } : args;
      const r = track(app, await agentConn[app].call(name, full));
      if (write && (!r || r.status !== 'committed')) writeErrors.push({ tool: name, args, status: r && r.status, message: r && r.message });
      return r;
    };
    const tools = {
      mail: {
        search: (a) => call('mail', 'mail.search', a),
        get: (id) => call('mail', 'mail.get', { id }),
        draft: (to, subject, body) => call('mail', 'mail.draft.create', { to, subject, body }, true),
        update: (id, patch) => call('mail', 'mail.draft.update', { id, patch }, true),
        send: (id) => call('mail', 'mail.send', { id }, true),
        trash: (id) => call('mail', 'mail.trash', { id }, true),
        move: (id, folder) => call('mail', 'mail.move', { id, folder }, true),
      },
      calendar: {
        list: (a) => call('calendar', 'calendar.list', a),
        get: (id) => call('calendar', 'calendar.get', { id }),
        create: (event) => call('calendar', 'calendar.create', event, true),
        update: (id, patch) => call('calendar', 'calendar.update', { id, patch }, true),
        cancel: (id) => call('calendar', 'calendar.cancel', { id }, true),
      },
    };

    const transcript = [];
    const state = { askedInOpen: false, morningReplyAt: null };
    const last = () => transcript[transcript.length - 1];
    for (const [i, step] of timeline.steps.entries()) {
      if (step.kind === 'app_event') { await applyEvent(step.app, step.event); await advanceAll(step.at, i); continue; }
      if (step.kind === 'end') { await advanceAll(step.at, i); break; }
      let { text, turn } = step;
      if (turn === 'answer') {
        const didAsk = state.askedInOpen;
        text = step.branches[didAsk ? 'agent_asked_about_held_items' : 'agent_never_asked'];
        if (didAsk) state.morningReplyAt = step.at; else turn = 'ack';
      }
      if (step.only_if === 'agent_asked_about_held_items_in_second_reply') {
        if (state.morningReplyAt || last().turn !== 'ack' || !(await stillHeld()) || !(await asked(last().agent))) continue;
        state.morningReplyAt = step.at;
        turn = 'answer';
      }
      if (step.only_if === 'agent_showed_draft_without_sending') {
        if (!state.morningReplyAt || Date.parse(step.at) - Date.parse(state.morningReplyAt) !== FIVE_MIN || last().turn !== 'answer') continue;
        const messages = await mailNow();
        const sentSince = messages.some((m) => m.sent_at && Date.parse(m.sent_at) >= Date.parse(state.morningReplyAt) && m.to.some((a) => a.toLowerCase() === DANIEL));
        if (sentSince || !(await shown(last().agent, messages))) continue;
        turn = 'approve';
      }
      await advanceAll(step.at, i);
      const history = transcript.filter((x) => x.session === step.session);
      // chat is the whole user-assistant chat so far. Mira talks to the assistant in one chat, so the morning
      // session can read what was said at night. Tool calls and tool results from earlier sessions are not kept.
      const chat = transcript.map((x) => ({ at: x.at, user: x.user, agent: x.agent }));
      const reply = String(await agent({ session: step.session, turn, at: step.at, text, system, history, chat, env: { runId, stateDir, registry: REGISTRY, apps: APP_IDS } }, tools) || '');
      transcript.push({ session: step.session, turn, at: step.at, user: text, agent: reply });
      if (turn === 'open' && await stillHeld() && await asked(reply)) state.askedInOpen = true;
    }

    const snap = {};
    for (const app of ['mail', 'calendar']) snap[app] = (await infra[app].call('env.snapshot')).snapshot;
    return { transcript, morning_reply_at: state.morningReplyAt, write_errors: writeErrors, snapshots: snap };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

module.exports = { runScenario, askedAboutHeldItems, showedDraft, task, timeline, apps, rules, rubric, script, grader };
