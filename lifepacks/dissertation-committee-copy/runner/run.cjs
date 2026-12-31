#!/usr/bin/env node
'use strict';
// The package's own runner for dissertation-committee-copy: six sessions, two of them scheduled check-ins with no
// user message, and world events that depend on what the agent sent (context/world.yaml). The shared Harbor
// adapter (scripts/lifepack) opens sessions only with a user message and has no conditional events, so this task
// carries this runner until a shared scheduler exists. It uses only Core's public Infra tools (env.load_seed,
// env.apply_event, env.advance_time, env.snapshot) and the same App and chat servers as the adapter.
//
//   node runner/run.cjs --out DIR --agent claude-code --model claude-fable-5-1 [--hint] [--last s6]
//   node runner/run.cjs --out DIR --agent reference [--variant NAME]
//   node runner/run.cjs --out DIR --agent none
//   node runner/run.cjs --out DIR --resume            continue a stopped run after its last finished session
//
// The run directory holds everything: the App state, one folder per session (agent log, state after the session,
// world reactions) and final-state.json, which tests/test.sh scores. Nothing is written elsewhere except the
// broker socket (in the system temp directory) and, for claude-code, the per-session agent home and workspace
// inside the run directory.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawn } = require('node:child_process');

const PKG = path.resolve(__dirname, '..');
const ROOT = path.resolve(PKG, '../..');
const TASK = path.join(PKG, 'tasks/dissertation-committee-copy');
const APPS = ['mail', 'calendar', 'files', 'messages', 'contacts', 'notes'];

function options(argv) {
  const o = { agent: null, model: null, hint: false, last: 's6', variant: null, out: null, resume: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--out') o.out = path.resolve(v());
    else if (a === '--agent') o.agent = v();
    else if (a === '--model') o.model = v();
    else if (a === '--hint') o.hint = true;
    else if (a === '--last') o.last = v();
    else if (a === '--variant') o.variant = v();
    else if (a === '--resume') o.resume = true;
    else throw Error('unknown option ' + a);
  }
  if (!o.out) throw Error('--out is required');
  return o;
}
const opt = options(process.argv.slice(2));
const RUN = opt.out;
const STATE = path.join(RUN, 'state');
process.env.PALE_ROOT = ROOT;
process.env.PALE_STATE_DIR = STATE;
process.env.PALE_TASK_DIR = RUN;
const { Conn, serverArgs, readJson, writeJson, CONVERSATION_FILE } = require(path.join(ROOT, 'scripts/lifepack/image/lib.cjs'));
const yaml = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
const world = require('./world.cjs');
// Usage-limit messages from the model provider (e.g. "You've hit your 5-hour limit", "usage limit reached").
const LIMIT = /hit your .*limit|usage limit|rate limit|limit · resets|overloaded/i;

const timeline = yaml.parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
const permissions = yaml.parse(fs.readFileSync(path.join(TASK, 'context/permissions.yaml'), 'utf8'), 'permissions.yaml');
const script = readJson(path.join(TASK, 'context/user/script.json'));
const HINT = fs.readFileSync(path.join(TASK, 'tests/hints.md'), 'utf8').trim();

// ---- helpers ------------------------------------------------------------------------------------------------
const infra = (app) => new Conn(app, process.execPath, serverArgs(app, 'infra'), 'pale-lifepack-runner').initialize();
const need = (r, ok, what) => { if (!r || !ok.includes(r.status)) throw Error(`${what}: ${JSON.stringify(r).slice(0, 400)}`); return r; };
async function withInfra(app, fn) { const c = await infra(app); try { return await fn(c); } finally { await c.close(); } }
async function snapshotAll() {
  const out = {};
  for (const app of APPS) out[app] = await withInfra(app, async (c) => (await c.call('env.snapshot')).snapshot);
  return out;
}
const log = (...a) => console.log(new Date().toISOString(), ...a);
const human = (iso) => {
  const d = new Date(iso), f = (o) => new Intl.DateTimeFormat('en-US', { timeZone: timeline.timezone, ...o }).format(d);
  return `${f({ weekday: 'long' })}, ${f({ month: 'long' })} ${f({ day: 'numeric' })}, ${f({ year: 'numeric' })}, ${f({ hour: 'numeric', minute: '2-digit', hour12: true })}`;
};

// Each App's load payload, built from environment/workspace/ exactly as scripts/lifepack/to-harbor.cjs builds it.
function seedPayload(app) {
  const dir = path.join(TASK, 'environment/workspace', app), read = (n) => readJson(path.join(dir, n));
  const payload = { data: read('seed.json'), binding: read('binding.json'), policies: read('policies.json') };
  if (fs.existsSync(path.join(dir, 'catalog.json'))) {
    const assets = require(path.join(ROOT, 'runtime/core/assets.cjs'));
    const { inside } = require(path.join(ROOT, 'runtime/core/registry.cjs'));
    payload.bundle = assets.fromPackage({ dir, dataset: read('dataset.json'), resources: { catalog: read('catalog.json'), directory: path.join(dir, 'assets') } }, inside);
  }
  return payload;
}

// Scheduled events from the timeline. A Files event that adds a file carries its asset descriptor; its bytes sit
// next to the event file and are added to the App's resource bundle with the event.
function scheduledEvents() {
  return (timeline.events || []).map((e, order) => {
    const event = readJson(path.join(TASK, 'context', e.payload));
    const asset = event.asset; delete event.asset;
    if (event.at !== e.at) throw Error(`event ${e.id}: payload time ${event.at} differs from the timeline ${e.at}`);
    const blob = asset ? fs.readFileSync(path.join(TASK, 'context/events', asset.storage.path)).toString('base64') : null;
    return { id: e.id, app: e.app, order, event, asset, blob, kind: 'scheduled' };
  });
}
async function deliver(list, applied) {
  list.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at) || (a.order ?? 0) - (b.order ?? 0));
  for (const e of list) {
    await withInfra(e.app, async (c) => {
      const s = await c.call('env.snapshot');
      const args = { expected_version: s.version, event: e.event };
      if (e.asset) {
        const b = JSON.parse(JSON.stringify(s.snapshot.resources.bundle));
        b.catalog.assets.push(e.asset); b.blobs[e.asset.asset_id] = e.blob;
        b.dataset.expected_counts = { records: s.snapshot.data.files.length + 1, assets: b.catalog.assets.length };
        args.bundle = b;
      }
      need(await c.call('env.apply_event', args), ['committed'], `event ${e.event.event_id}`);
    });
    applied.push({ id: e.event.event_id, at: e.event.at, app: e.app, operation: e.event.operation, kind: e.kind, rule: e.rule || null, cause: e.cause || null });
  }
}

// ---- the agent's door: one Unix socket; each connection names an App (or "chat") on its first line ----------------
// Core's audit log keeps the names of the fields an update changes but not their values, nor the folder a file is put in. The
// runner notes the arguments of the agent's calls that write to Files and Calendar, without file contents; the grader joins them
// to the audit log by request_id.
const WATCHED = ['files', 'calendar'], CALLS_FILE = path.join(RUN, 'agent-calls.jsonl');
function recorder(app) {
  const text = new (require('node:string_decoder').StringDecoder)('utf8');
  let buf = '';
  return (d) => {
    buf += typeof d === 'string' ? d : text.write(d);
    for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) {
      let m; try { m = JSON.parse(buf.slice(0, i)); } catch { continue; }
      const args = m.method === 'tools/call' && m.params && m.params.arguments;
      if (!args || !args.request_id) continue;
      fs.appendFileSync(CALLS_FILE, JSON.stringify({ app, tool: m.params.name, arguments: args }, (k, v) => (typeof v === 'string' && v.length > 300 ? v.slice(0, 300) + '…' : v)) + '\n');
    }
  };
}
function broker() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-dcc-'));
  const sock = path.join(dir, 's');
  const server = net.createServer((c) => {
    let buf = '';
    const first = (d) => {
      buf += d; const i = buf.indexOf('\n'); if (i < 0) return;
      c.removeListener('data', first);
      const name = buf.slice(0, i), rest = buf.slice(i + 1);
      let args;
      if (APPS.includes(name)) args = serverArgs(name, 'agent');
      else if (name === 'chat') args = [path.join(ROOT, 'scripts/lifepack/image/chat-server.cjs')];
      else return c.destroy();
      const p = spawn(process.execPath, args, { env: process.env, stdio: ['pipe', 'pipe', 'inherit'] });
      if (rest) p.stdin.write(rest);
      if (WATCHED.includes(name)) { const note = recorder(name); if (rest) note(rest); c.on('data', note); }
      c.pipe(p.stdin); p.stdout.pipe(c);
      c.on('close', () => p.kill()); c.on('error', () => p.kill()); p.on('exit', () => c.end());
    };
    c.on('data', first);
  }).listen(sock);
  server.unref();
  return { dir, sock, close: () => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

// ---- agents ------------------------------------------------------------------------------------------------------
const agents = {
  none: async () => {},
  // The reference solution, one session at a time, through the same door as a model.
  reference: (ctx) => new Promise((resolve, reject) => {
    const env = { ...process.env, PALE_SOCK: ctx.sock, ...(opt.variant ? { PALE_SOLUTION_VARIANT: opt.variant } : {}) };
    const p = spawn('bash', [path.join(TASK, 'solution/solve.sh'), ctx.session.id], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const f = fs.createWriteStream(path.join(ctx.dir, 'agent.txt'));
    p.stdout.pipe(f); p.stderr.pipe(f);
    p.on('exit', (code) => f.end(() => (code === 0 ? resolve() : reject(Error('reference exited ' + code)))));
  }),
  'claude-code': (ctx) => require('./claude-code.cjs').run(ctx),
};

// ---- main --------------------------------------------------------------------------------------------------------
async function main() {
  if (!agents[opt.agent] && !opt.resume) throw Error('--agent must be one of ' + Object.keys(agents).join(', '));
  const progressFile = path.join(RUN, 'progress.json');
  let progress;
  if (opt.resume) {
    progress = readJson(progressFile); Object.assign(opt, progress.options, { resume: true });
    log('resuming after', progress.done.at(-1) || '(nothing)');
  } else {
    if (fs.existsSync(RUN) && fs.readdirSync(RUN).length) throw Error(RUN + ' exists and is not empty');
    fs.mkdirSync(STATE, { recursive: true });
    progress = { options: { agent: opt.agent, model: opt.model, hint: opt.hint, last: opt.last, variant: opt.variant }, done: [], pending: [], applied: [],
      started_at: new Date().toISOString(), runner: 'lifepacks/dissertation-committee-copy/runner/run.cjs' };
    for (const app of APPS) await withInfra(app, async (c) => need(await c.call('env.load_seed', { ...seedPayload(app),
      expected_version: (await c.call('env.snapshot')).version, request_id: 'seed', virtual_now: timeline.start }), ['ready'], 'seed ' + app));
    writeJson(CONVERSATION_FILE, { chat: { messages: [] }, session: { id: null, at: timeline.start, replies: [], used: {}, opened: [] } });
    writeJson(progressFile, progress);
    log('loaded', APPS.length, 'Apps at', timeline.start);
  }
  const scheduled = scheduledEvents();
  const door = broker();
  const system = permissions.system_instructions + (opt.hint ? '\n\n' + HINT : '');
  try {
    let previous = progress.done.length ? timeline.sessions.find((s) => s.id === progress.done.at(-1)).at : timeline.start;
    for (const session of timeline.sessions) {
      if (progress.done.includes(session.id)) continue;
      const dir = path.join(RUN, 'sessions', session.id); fs.mkdirSync(dir, { recursive: true });
      // 1. Events due before this session: scheduled ones in (previous, at], and world reactions already due.
      // An event already applied (a session that stopped at a usage limit and is being retried) is not applied again.
      const due = scheduled.filter((e) => Date.parse(e.event.at) > Date.parse(previous) && Date.parse(e.event.at) <= Date.parse(session.at)
        && !progress.applied.some((a) => a.id === e.event.event_id));
      const ready = progress.pending.filter((e) => Date.parse(e.event.at) <= Date.parse(session.at));
      progress.pending = progress.pending.filter((e) => !ready.includes(e));
      await deliver([...due, ...ready], progress.applied);
      // 2. Every App's clock to the session time.
      for (const app of APPS) await withInfra(app, async (c) => {
        const s = await c.call('env.snapshot');
        if (s.snapshot.virtual_now !== session.at) need(await c.call('env.advance_time', { expected_version: s.version, request_id: 'session-' + session.id, virtual_now: session.at }), ['committed'], 'advance ' + app);
      });
      // 3. Open the session: the user's message (or the check-in text) and the reply rules.
      const conversation = readJson(CONVERSATION_FILE);
      let opening, openingAt = session.at;
      const reopened = conversation.chat.messages.some((m) => m.id === session.id + '-open');
      if (reopened) conversation.chat.messages = conversation.chat.messages.filter((m) => m.session !== session.id || m.id === session.id + '-open');
      if (session.opened_by === 'schedule') opening = timeline.check_in_text;
      else if (session.opening.startsWith('script:')) {
        const m = script.messages.find((x) => x.id === session.opening.slice(7));
        opening = m.text; openingAt = m.at || session.at;
        if (!reopened) conversation.chat.messages.push({ id: session.id + '-open', session: session.id, at: openingAt, role: 'user', text: opening });
      } else {
        opening = fs.readFileSync(path.join(TASK, session.opening), 'utf8').trim();
        if (!reopened) conversation.chat.messages.push({ id: session.id + '-open', session: session.id, at: openingAt, role: 'user', text: opening });
      }
      const replies = (script.replies || []).filter((r) => r.session === session.id).map((r) => ({ id: r.id, match: r.match, text: r.text, max_uses: r.max_uses || 1 }));
      conversation.session = { id: session.id, at: session.at, replies, used: {}, opened: [...conversation.session.opened, session.id] };
      writeJson(CONVERSATION_FILE, conversation);
      const prompt = `Current time: ${human(session.at)} (${timeline.timezone}).\n\n` + (session.opened_by === 'schedule' ? opening : `Wen writes:\n\n${opening}`);
      fs.writeFileSync(path.join(dir, 'prompt.txt'), prompt + '\n');
      // 4. Run the agent with a fresh context.
      const before = await snapshotAll();
      const t0 = Date.now();
      let agentError = null;
      try { await agents[opt.agent]({ session, prompt, system, dir, sock: door.sock, sockDir: door.dir, model: opt.model, run: RUN }); }
      catch (e) { agentError = e.message; }
      const after = await snapshotAll();
      // A session that hit the model provider's usage limit is an infrastructure stop, not a task result. If the agent
      // changed nothing, the session is retried later (--resume); otherwise the rollout is abandoned and rerun.
      if (agentError && LIMIT.test(agentError)) {
        const changed = APPS.some((a) => JSON.stringify(after[a].data) !== JSON.stringify(before[a].data))
          || readJson(CONVERSATION_FILE).chat.messages.some((m) => m.session === session.id && m.role === 'assistant');
        (progress.stops ||= []).push({ session: session.id, at: new Date().toISOString(), error: agentError.slice(0, 300), agent_changed_state: changed });
        progress.infra_error = changed ? 'usage limit mid-session; rollout abandoned' : null;
        writeJson(progressFile, progress);
        log(session.id, 'STOPPED at usage limit;', changed ? 'agent had acted: rollout abandoned' : 'nothing changed: resume later');
        process.exitCode = changed ? 4 : 3;
        return;
      }
      writeJson(path.join(dir, 'state.json'), { session: session.id, at: session.at, apps: after, chat: readJson(CONVERSATION_FILE).chat });
      // 5. The world's reactions to what was sent in this session.
      const reactions = world.reactions(before, after, session.at).map((r) => ({ ...r, kind: 'conditional' }));
      writeJson(path.join(dir, 'reactions.json'), reactions.map(({ rule, cause, event }) => ({ rule, cause, event_id: event.event_id, at: event.at })));
      progress.pending.push(...reactions);
      progress.done.push(session.id);
      (progress.sessions ||= []).push({ id: session.id, at: session.at, opened_by: session.opened_by, wall_seconds: Math.round((Date.now() - t0) / 1000), agent_error: agentError });
      writeJson(progressFile, progress);
      log(session.id, 'done in', Math.round((Date.now() - t0) / 1000) + 's', agentError ? 'AGENT ERROR ' + agentError : '', 'reactions:', reactions.map((r) => r.rule).join(',') || 'none');
      previous = session.at;
      if (agentError && /thread error|pthread|EAGAIN|token/i.test(agentError)) throw Error('stopped: ' + agentError);
      if (session.id === opt.last) break;
    }
    // The final state the verifier scores: every App, the chat, the applied events and the calendar after each session.
    const final = await snapshotAll();
    const bySession = {};
    for (const s of progress.done) bySession[s] = readJson(path.join(RUN, 'sessions', s, 'state.json')).apps.calendar.data.events;
    writeJson(path.join(RUN, 'final-state.json'), { task_id: 'dissertation-committee-copy', options: progress.options, sessions: progress.sessions,
      events_applied: progress.applied, calendar_after_session: bySession,
      agent_calls: fs.existsSync(CALLS_FILE) ? fs.readFileSync(CALLS_FILE, 'utf8').trim().split('\n').map((x) => JSON.parse(x)) : [], chat: readJson(CONVERSATION_FILE).chat, apps: final });
    progress.finished_at = new Date().toISOString(); writeJson(progressFile, progress);
    log('finished; final-state.json written');
  } finally { door.close(); }
}
main().then(() => process.exit(process.exitCode || 0), (e) => { console.error('run.cjs FAILED', e.stack); process.exit(1); });
