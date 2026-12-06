#!/usr/bin/env node
'use strict';
// Turns one LifePack task into a directory that Harbor can run.
//
//   node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out <dir> [--variant NAME] [--hinted] [--probe] [--force]
//
//   --hinted   add the hint from tests/hints.md to every session's opening text
//   --probe    run probe.sh in place of the reference solution, to check what the agent's account can reach
//
// The LifePack task stays the only place where sessions are written (context/timeline.yaml).
// This script reads it and writes one Harbor step per session. The output is a build product: do not commit it.
//
// The build also separates the agent from the Apps: the agent runs as its own account and reaches the Apps
// only through image/door (see image/install.sh).
//
// Supported in this version (adapter "harbor-steps" 0.4):
//   - any number of sessions, each opened by a fixed user message or a fixed system notice
//   - optional sessions, which the task's event script opens, at a time it gives, depending on what the agent did
//   - events that arrive before or between sessions, delivered with env.apply_event
//   - steps between sessions that depend on what the agent did, produced by the task's event script: events,
//     another person's calls in their own account, and Messaging deliveries
//   - the same steps inside a session, right after a committed agent action on an instance the task names
//   - several instances of one App, each with its own state, with or without an agent connection
//   - scripted user replies inside a session, matched by simple rules on what the assistant says in the chat
// Not supported, and reported as an error instead of being skipped:
//   - sessions opened by a wake-up the agent schedules for itself
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const yaml = require('./yaml.cjs');
const { humanTime, isTime } = require('./image/lib.cjs');
const { IGNORED, verifyTask, sourceHash } = require('./integrity.cjs');

const ADAPTER = { name: 'harbor-steps', version: '0.4.0', status: 'experimental' };
// The account the evaluated agent runs as. image/install.sh creates it, and the App state belongs to another account.
const AGENT_USER = 'agent';
// After each session, Harbor runs the snapshot command as root in the agent's container, collects this file, and
// places it at the same path in the verifier's own container. The folder is closed to the agent's account.
const SNAPSHOT_PATH = '/var/pale/collect/state.json';
// The file's name among the run records (steps/<session>/artifacts/).
const SNAPSHOT_RECORD = 'pale-state.json';
const REPO = path.resolve(__dirname, '../..');
const IMAGE_FILES = path.join(__dirname, 'image');
const MARKER = 'lifepack-build.json';

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error('Usage: node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out <dir> [--variant NAME] [--hinted] [--probe] [--force]');
  process.exit(2);
}
function options(argv) {
  const out = { hinted: false, probe: false, force: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') out.out = argv[++i];
    else if (a === '--variant') {
      out.variant = argv[++i];
      if (!isId(out.variant)) usage('--variant needs a variant name');
    } else if (a === '--hinted') out.hinted = true;
    else if (a === '--probe') out.probe = true;
    else if (a === '--force') out.force = true;
    else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else if (!out.task) out.task = a;
    else usage(`unexpected argument ${a}`);
  }
  if (!out.task || !out.out) usage();
  return out;
}

const problems = [];
const need = (condition, message) => { if (!condition) problems.push(message); return !!condition; };
const isId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(value);
function confined(root, relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative)) throw new Error(`expected a package-relative path: ${relative}`);
  const absolute = path.resolve(root, relative);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) throw new Error(`path must remain inside ${root}: ${relative}`);
  if (path.relative(root, absolute).split(path.sep).some((part) => IGNORED.has(part))) throw new Error(`path refers to an ignored build input: ${relative}`);
  return absolute;
}

function load(taskDir) {
  const file = (rel) => path.join(taskDir, rel);
  const text = (rel) => {
    if (!need(fs.existsSync(file(rel)), `missing ${rel}`)) return null;
    return fs.readFileSync(file(rel), 'utf8');
  };
  const json = (rel) => { const t = text(rel); try { return t === null ? null : JSON.parse(t); } catch (e) { problems.push(`${rel}: ${e.message}`); return null; } };
  const yml = (rel) => { const t = text(rel); try { return t === null ? null : yaml.parse(t, rel); } catch (e) { problems.push(e.message); return null; } };
  const task = {
    dir: taskDir,
    id: path.basename(taskDir),
    toml: text('task.toml'),
    instruction: text('instruction.md'),
    timeline: yml('context/timeline.yaml'),
    permissions: yml('context/permissions.yaml'),
    persona: json('context/user/persona.json'),
    script: fs.existsSync(file('context/user/script.json')) ? json('context/user/script.json') : { messages: [], replies: [] },
    meta: json('environment/workspace/meta.json'),
    rubrics: yml('tests/rubrics.yaml'),
    hint: text('tests/hints.md'),
  };
  for (const rel of ['environment/Dockerfile', 'solution/solve.sh', 'tests/test.sh']) need(fs.existsSync(file(rel)), `missing ${rel}`);
  need(isId(task.id), `task folder name "${task.id}" must be lowercase letters, digits and hyphens`);
  return task;
}

// Filter before resolving references or assigning events to sessions.
function selectVariant(task, requested) {
  const declared = task.timeline.variants;
  if (declared !== undefined && (!Array.isArray(declared) || !declared.length || !declared.every(isId) || new Set(declared).size !== declared.length)) {
    throw new Error('timeline variants must be a non-empty list of unique names');
  }
  task.variant = requested || declared?.[0];
  if (declared && !declared.includes(task.variant)) throw new Error(`unknown variant: ${task.variant}`);
  for (const [owner, field] of [[task.timeline, 'sessions'], [task.timeline, 'events'], [task.script, 'messages'], [task.script, 'replies']]) {
    if (!owner[field]) continue;
    owner[field] = owner[field].filter(({ variants }) => {
      if (variants === undefined) return true;
      if (!Array.isArray(variants) || !variants.length || !variants.every((v) => v === '*' || (isId(v) && (!declared || declared.includes(v))))) {
        throw new Error(`${field}: invalid variants list`);
      }
      return variants.includes('*') || variants.includes(task.variant);
    });
  }
}

function localSource(task, app) {
  const root = path.resolve(task.dir, '../..');
  // Paths normally start at the package root. A task-relative source can also reach a sibling dependency.
  if (typeof app.source !== 'string' || path.isAbsolute(app.source)) throw new Error('source must be a relative path inside the package');
  const fromPackage = path.resolve(root, app.source);
  const fromTask = path.resolve(task.dir, app.source);
  const from = fromPackage.startsWith(root + path.sep) && fs.existsSync(fromPackage) ? fromPackage : fromTask;
  const dir = confined(root, path.relative(root, from));
  if (fs.realpathSync(dir) !== path.resolve(fs.realpathSync(root), path.relative(root, dir))) throw new Error('symlinks are not supported in App source paths');
  const hash = sourceHash(dir, ['.']);
  if (app.content_snapshot?.algorithm !== 'sha256' || app.content_snapshot.sha256 !== hash) throw new Error(`${app.app_id}: source content_snapshot mismatch`);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
  if (manifest.app_id !== app.app_id || (app.version && manifest.version !== app.version)) throw new Error(`${app.app_id}: source manifest identity mismatch`);
  const prior = task.sources.get(app.app_id);
  if (prior && prior.hash !== hash) throw new Error(`${app.app_id}: conflicting sources for one App`);
  task.sources.set(app.app_id, { dir, hash, version: manifest.version });
}

function plan(task) {
  const { timeline, script, meta, permissions } = task;
  if (!timeline || !meta || !permissions) return [];
  need(timeline.schema === 'pale.timeline/0.1', `context/timeline.yaml: schema must be pale.timeline/0.1, found ${timeline.schema}`);
  need(isTime(timeline.start), 'context/timeline.yaml: start must be a time with a UTC offset, such as 2026-11-16T09:00:00-08:00');
  need(typeof timeline.timezone === 'string', 'context/timeline.yaml: timezone is required');
  need(meta.simulated_time === timeline.start, `environment/workspace/meta.json: simulated_time (${meta.simulated_time}) must equal the timeline start (${timeline.start})`);
  // An instance is one account of one App. Its name is its folder under environment/workspace/, and the name of its
  // connection, of its seed and of its entry in a snapshot. An App that appears once is usually named after itself.
  const instances = task.instances = [];
  task.sources = new Map();
  for (const app of meta.apps || []) {
    const name = app.dir || app.app_id;
    const where = `environment/workspace/meta.json: App instance ${name}`;
    const dir = confined(path.join(task.dir, 'environment/workspace'), name);
    if (!need(isId(app.app_id), `invalid App ID: ${app.app_id}`) || !need(isId(name), `${where}: dir must be lowercase letters, digits and hyphens`)) continue;
    if (!need(!instances.some((i) => i.name === name), `${where}: two entries share this folder; give each instance of an App its own dir`)) continue;
    if ('source' in app) localSource(task, app);
    if ('seed_variants' in app && (!app.seed_variants || typeof app.seed_variants !== 'object' || Array.isArray(app.seed_variants))) throw new Error(`${where}: invalid seed_variants`);
    const seed = app.seed_variants && Object.hasOwn(app.seed_variants, task.variant) ? app.seed_variants[task.variant] : 'seed.json';
    need(fs.statSync(confined(dir, seed), { throwIfNoEntry: false })?.isFile(), `environment/workspace/${name}/${seed} is missing`);
    need(!('agent_connection' in app) || typeof app.agent_connection === 'boolean', `${where}: agent_connection must be true or false`);
    let messaging = null;
    if ('messaging' in app) {
      // The instance publishes through Messaging with this router configuration. The image holds the main registry
      // and the example one; a configuration that names another file could not start there.
      const file = confined(task.dir, app.messaging);
      if (need(fs.existsSync(file), `${where}: messaging file ${app.messaging} not found`)) {
        try { messaging = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { problems.push(`${app.messaging}: ${e.message}`); }
        need(!messaging || ['apps.registry.json', 'examples/registry.json'].includes(messaging.registry), `${app.messaging}: registry must be apps.registry.json or examples/registry.json, the registries in the image`);
        need(!messaging || (messaging.publishers || []).some((p) => p.app_id === app.app_id), `${app.messaging}: no publisher entry for App ${app.app_id}`);
        need(!messaging || !('receiver_state_namespace' in messaging), `${app.messaging}: remove receiver_state_namespace; the adapter delivers into the receiving instance's own state`);
      }
    }
    instances.push({ name, seed, app_id: app.app_id, account_id: typeof app.account_id === 'string' ? app.account_id : null, agent: app.agent_connection !== false, messaging });
  }
  const apps = instances.map((i) => i.name);
  need(apps.length > 0, 'environment/workspace/meta.json: apps is empty');
  need(instances.some((i) => i.agent), 'environment/workspace/meta.json: no App instance has an agent connection');
  for (const entry of permissions.apps || []) {
    need(apps.includes(entry.app), `context/permissions.yaml: App "${entry.app}" is not an instance in meta.json`);
    need(fs.existsSync(confined(task.dir, entry.policies || '')), `context/permissions.yaml: policies file not found for ${entry.app}`);
  }
  need(typeof permissions.system_instructions === 'string' && permissions.system_instructions.trim(), 'context/permissions.yaml: system_instructions is required');

  need(timeline.record_tool_calls === undefined || typeof timeline.record_tool_calls === 'boolean', 'record_tool_calls must be boolean');
  const sessions = Array.isArray(timeline.sessions) ? timeline.sessions : [];
  need(sessions.length > 0, 'context/timeline.yaml: at least one session is required');
  const messages = new Map((script.messages || []).map((m) => [m.id, m]));
  let previous = Date.parse(timeline.start) - 1;
  const seen = new Set();
  const out = [];
  for (const s of sessions) {
    const where = `context/timeline.yaml: session ${s && s.id}`;
    if (!need(s && isId(s.id) && !seen.has(s.id), `${where}: id must be unique, lowercase letters, digits and hyphens`)) continue;
    seen.add(s.id);
    // An optional session has no time of its own: the event script's "opens" decides at run time whether it opens
    // and when, between the sessions around it. Harbor still runs its step, so the build gives it one.
    const optional = s.optional === true;
    need(!('optional' in s) || typeof s.optional === 'boolean', `${where}: optional must be true or false`);
    if (optional) need(!('at' in s), `${where}: an optional session has no "at"; the event script gives its time`);
    else {
      if (!need(isTime(s.at), `${where}: at must be a time with a UTC offset`)) continue;
      need(Date.parse(s.at) > previous, `${where}: sessions must be in time order, at or after the start`);
      previous = Date.parse(s.at);
    }
    need(['user', 'system'].includes(s.opened_by), `${where}: opened_by "${s.opened_by}" is not supported. This adapter runs only sessions opened by a user message or a system notice.`);
    let opening = null;
    if (typeof s.opening === 'string' && s.opening.startsWith('script:')) {
      const m = messages.get(s.opening.slice(7));
      if (need(m && typeof m.text === 'string', `${where}: opening ${s.opening} needs a message with text in context/user/script.json`)) opening = m.text;
    } else if (typeof s.opening === 'string') {
      const f = confined(task.dir, s.opening);
      if (need(fs.existsSync(f), `${where}: opening file ${s.opening} not found`)) opening = fs.readFileSync(f, 'utf8');
    } else problems.push(`${where}: opening is required (a file path, or script:<message id>)`);
    out.push({ id: s.id, ...('until' in s ? { until: s.until } : {}), at: optional ? null : s.at, optional, opened_by: s.opened_by, opening: opening && opening.trim(), events: [], replies: [], event_script: null, react_to: [] });
  }
  const fixedSessions = out.filter((s) => !s.optional);
  if (out.some((s) => s.optional)) {
    need(typeof timeline.event_script === 'string', 'context/timeline.yaml: an optional session needs event_script, whose "opens" function decides whether it opens');
    need(out.length && !out[0].optional && !out[out.length - 1].optional, 'context/timeline.yaml: the first and the last session need a fixed time');
  }

  for (const [index, s] of out.entries()) {
    if (!('until' in s)) continue;
    const next = out.slice(index + 1).find((x) => !x.optional);
    need(isTime(s.until) && (s.optional || Date.parse(s.until) > Date.parse(s.at)) &&
      (!next || Date.parse(s.until) <= Date.parse(next.at)) && isTime(timeline.end) && Date.parse(s.until) <= Date.parse(timeline.end),
      `session ${s.id}: until must follow at and be within the next session and timeline end`);
  }
  const seenEvents = new Set();
  for (const [i, e] of (timeline.events || []).entries()) {
    const where = `context/timeline.yaml: event ${e && e.id}`;
    if (!need(e && isId(e.id) && isTime(e.at), `${where}: id and at are required`)) continue;
    need(!('when' in e) && !('condition' in e), `${where}: conditions on a single event are not supported; use event_script`);
    const at = Date.parse(e.at);
    const target = fixedSessions.find((s) => Date.parse(s.at) === at)
      || fixedSessions.find((s) => at <= Date.parse(s.until || s.at));
    if (!need(target, `${where}: it is later than the last session, so it would never be delivered`)) continue;
    if ('chat' in e) {
      const m = typeof e.chat === 'string' && e.chat.startsWith('script:') && messages.get(e.chat.slice(7));
      const owner = out.find((s) => s.id === m?.session);
      const optionalOwner = owner?.optional && at < Date.parse(target.at) &&
        out.slice(out.indexOf(owner) + 1).find((s) => !s.optional) === target;
      if (!need(m && m.kind === 'message' && typeof m.text === 'string' && (owner === target || optionalOwner), `${where}: chat needs a script message in session ${target.id}`)) continue;
      need(!('app' in e || 'instance' in e || 'payload' in e), `${where}: chat replaces app and payload`);
      need(!seenEvents.has(`chat/${e.id}`), `${where}: duplicate chat event id`);
      seenEvents.add(`chat/${e.id}`);
      target.events.push({ id: e.id, app: 'chat', at: e.at, message: { id: m.id, text: m.text }, order: i });
      continue;
    }
    // `instance` names the instance when the task has several of one App; without it the App's own name is the instance.
    const to = instances.find((i) => i.name === (e.instance || e.app));
    if (!need(to, `${where}: ${e.instance ? `instance "${e.instance}"` : `App "${e.app}"`} is not in meta.json`)) continue;
    need(to.app_id === e.app || !e.instance, `${where}: instance "${e.instance}" is an instance of ${to.app_id}, not of ${e.app}`);
    need(!seenEvents.has(`${to.name}/${e.id}`), `${where}: this ID is used twice for ${to.name}`);
    seenEvents.add(`${to.name}/${e.id}`);
    // Statuses besides "committed" that are a regular outcome of this event, such as an expiry that finds nothing due.
    const allow = 'allow_status' in e ? e.allow_status : [];
    need(Array.isArray(allow) && allow.every((x) => typeof x === 'string' && x), `${where}: allow_status must be a list of statuses`);
    const payloadFile = confined(path.join(task.dir, 'context'), e.payload || '');
    if (!need(e.payload && fs.existsSync(payloadFile), `${where}: payload file context/${e.payload} not found`)) continue;
    const event = JSON.parse(fs.readFileSync(payloadFile, 'utf8'));
    need(event.at === e.at, `${where}: the payload's "at" (${event.at}) must equal the timeline's (${e.at})`);
    target.events.push({ id: e.id, app: to.name, order: i, event, ...(Array.isArray(allow) && allow.length ? { allow_status: allow } : {}) });
  }
  // An optional session may open before some of the events of the window it sits in. It carries the same list as
  // the next session with a fixed time; at run time it delivers those due by its own time, and that session the rest.
  for (const s of out.filter((x) => x.optional)) {
    const next = out.slice(out.indexOf(s) + 1).find((x) => !x.optional);
    if (!next) continue;
    // The next fixed opening owns a tie with the optional session's end.
    s.events = next.events.filter((e) => Date.parse(e.event?.at || e.at) < Date.parse(next.at));
    s.next = { id: next.id, at: next.at };
  }
  // The event script is task code that returns the events due before a session, given what the agent did so far.
  if ('event_script' in timeline) {
    const where = 'context/timeline.yaml: event_script';
    const f = confined(path.join(task.dir, 'context'), timeline.event_script);
    if (need(fs.existsSync(f) && fs.statSync(f).isFile(), `${where}: file context/${timeline.event_script} not found`)) {
      const source = fs.readFileSync(f, 'utf8');
      for (const s of out) s.event_script = source;
    }
  }
  // react_to: the instances whose committed agent actions make the event script run again inside a session.
  if ('react_to' in timeline) {
    const where = 'context/timeline.yaml: react_to';
    const list = Array.isArray(timeline.react_to) ? timeline.react_to : [];
    need(Array.isArray(timeline.react_to) && list.length > 0, `${where}: must be a list of instance names`);
    need(typeof timeline.event_script === 'string', `${where}: needs event_script, the script that reacts`);
    for (const name of list) {
      const i = instances.find((x) => x.name === name);
      need(i && i.agent, `${where}: "${name}" is not an instance with an agent connection`);
    }
    for (const s of out) s.react_to = list;
  }
  for (const s of out) s.events.sort((a, b) => Date.parse(a.event?.at || a.at) - Date.parse(b.event?.at || b.at) || a.order - b.order);

  for (const r of script.replies || []) {
    const where = `context/user/script.json: reply ${r && r.id}`;
    const target = out.find((s) => s.id === r.session);
    if (!need(target, `${where}: session "${r.session}" is not in the timeline`)) continue;
    const keys = Object.keys(r.match || {});
    if ('script' in (r.match || {})) need(keys.length === 1 && r.match.script === true && target.event_script && target.until,
      `${where}: match.script requires a timed session with an event script`);
    else need(keys.length > 0 && keys.every((k) => ['question', 'pattern', 'any'].includes(k)), `${where}: match supports "any", "question" and "pattern"`);
    need(typeof r.text === 'string' && r.text, `${where}: text is required`);
    need(!('any' in (r.match || {})) || r.match.any === true, `${where}: any must be true`);
    if ('at' in r) need(isTime(r.at) && target.until && (target.optional || Date.parse(r.at) >= Date.parse(target.at)) &&
      Date.parse(r.at) <= Date.parse(target.until), `${where}: reply at must be inside its session`);
    need(r.max_uses === undefined || (Number.isInteger(r.max_uses) && r.max_uses >= 0), `${where}: invalid max_uses`);
    target.replies.push({ ...('at' in r ? { at: r.at } : {}), id: r.id, match: r.match, text: r.text, max_uses: r.max_uses ?? 1 });
  }
  return out;
}

function copyDir(from, to, skip = () => false) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (skip(a, entry)) continue;
    if (entry.isDirectory()) copyDir(a, b, skip);
    else if (entry.isFile()) fs.copyFileSync(a, b);
  }
}
const write = (file, content, mode) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  if (mode) fs.chmodSync(file, mode);
};
const tomlString = (s) => JSON.stringify(s);

function build(task, sessions, opts, integrity) {
  const out = path.resolve(opts.out);
  if (fs.existsSync(out) && fs.readdirSync(out).length) {
    if (!fs.existsSync(path.join(out, MARKER))) usage(`${out} exists and was not written by this script; choose another --out`);
    if (!opts.force) usage(`${out} already holds a build; pass --force to replace it`);
    fs.rmSync(out, { recursive: true, force: true });
  }
  const instances = task.instances;
  // The names the agent connects to. An instance without an agent connection belongs to someone else in the story.
  const apps = instances.filter((i) => i.agent).map((i) => i.name);
  const taskSrc = (rel) => path.join(task.dir, rel);

  // ---- environment/: the author's files, the runtime at this checkout, and the task's load payloads.
  copyDir(taskSrc('environment'), path.join(out, 'environment'), (p) => p === taskSrc('environment/workspace'));
  const junk = (p, entry) => IGNORED.has(entry.name);
  for (const dir of ['runtime', 'apps', 'examples/apps']) copyDir(path.join(REPO, dir), path.join(out, 'environment/pale', dir), junk);
  for (const f of ['apps.registry.json', 'examples/registry.json', 'package.json', 'LICENSE']) {
    if (fs.existsSync(path.join(REPO, f))) write(path.join(out, 'environment/pale', f), fs.readFileSync(path.join(REPO, f)));
  }
  if (task.sources.size) {
    const pale = path.join(out, 'environment/pale');
    const file = path.join(pale, 'apps.registry.json');
    const registry = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [app_id, source] of task.sources) {
      const entry = { app_id, version: source.version, path: `local-apps/${app_id}` };
      const dest = path.join(pale, entry.path);
      copyDir(source.dir, dest);
      if (sourceHash(dest, ['.']) !== source.hash) throw new Error(`${app_id}: copied source content_snapshot mismatch`);
      registry.apps = registry.apps.filter((app) => app.app_id !== app_id);
      registry.apps.push(entry);
    }
    write(file, JSON.stringify(registry, null, 2) + '\n');
  }
  const assets = require(path.join(REPO, 'runtime/core/assets.cjs'));
  const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));
  for (const app of instances) {
    const dir = confined(path.join(task.dir, 'environment/workspace'), app.name);
    const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    const payload = { data: read(app.seed), binding: read('binding.json'), policies: read('policies.json') };
    if (fs.existsSync(path.join(dir, 'catalog.json'))) {
      payload.bundle = assets.fromPackage({ dir, dataset: read('dataset.json'), resources: { catalog: read('catalog.json'), directory: path.join(dir, 'assets') } }, inside);
    }
    write(path.join(out, 'environment/pale-task/private/seed', `${app.name}.json`), JSON.stringify(payload) + '\n');
    if (app.messaging) write(path.join(out, 'environment/pale-task/private/messaging', `${app.name}.json`), JSON.stringify(app.messaging, null, 2) + '\n');
  }
  for (const f of fs.readdirSync(IMAGE_FILES)) {
    if (IGNORED.has(f)) continue;
    const from = path.join(IMAGE_FILES, f);
    write(path.join(out, 'environment/pale-task', f), fs.readFileSync(from), fs.statSync(from).mode & 0o777);
  }
  write(path.join(out, 'environment/pale-task/private/apps.txt'), apps.join('\n') + '\n');
  // Tasks that need none of this keep the direct App server start in the door (see image/door).
  const timed = sessions.some((s) => s.until);
  const connect = task.timeline.record_tool_calls || timed || instances.some((i) => i.name !== i.app_id) || sessions.some((s) => s.optional || s.react_to.length);
  if (connect) write(path.join(out, 'environment/pale-task/private/connect'), '');

  // ---- tests/: everything the verifier runs. The hint never goes into the container.
  copyDir(taskSrc('tests'), path.join(out, 'tests'), (p) => ['hints.md', 'rubrics.yaml'].includes(path.basename(p)));
  write(path.join(out, 'tests/rubrics.json'), JSON.stringify(task.rubrics, null, 2) + '\n');
  fs.chmodSync(path.join(out, 'tests/test.sh'), 0o755);

  // ---- steps/: one per session.
  const user = (task.persona && task.persona.name) || 'The user';
  const system = task.permissions.system_instructions.trim() + (opts.hinted ? `\n\n${task.hint.trim()}` : '');
  for (const s of sessions) {
    const step = path.join(out, 'steps', s.id);
    // An optional session's time and message are known only when its step starts, so its instruction points to
    // SESSION.md, which setup.sh writes from the session runner's answer.
    write(path.join(step, 'instruction.md'), s.optional
      ? `${system}\n\nThis session opens only if ${s.opened_by === 'system' ? 'there is a notice for you' : `${user} writes to you`}. Read SESSION.md in your working directory first: it gives the current time and the message, or says that no session opened. If no session opened, do nothing and end your turn.\n`
      : `${system}\n\nCurrent time: ${humanTime(s.at, task.timeline.timezone)}.\n\n${s.opened_by === 'system' ? 'System notice' : `${user} writes`}:\n\n${s.opening}\n`);
    // The step data reaches the container only when its session starts. The image holds its SHA-256, so the door
    // accepts exactly this file, once, in order. The random value keeps the file from being guessed.
    // The SHA-256 is stored as a file name ("<position>-<sha256>"), not inside a file: Docker's build cache compares
    // a file's size and time, and two builds made in the same second would otherwise share one stale file.
    const stepData = JSON.stringify({
      id: s.id, at: s.at, opened_by: s.opened_by, opening: s.opening, event_script: s.event_script,
      ...(s.optional ? { optional: true, next: s.next, speaker: user } : {}), ...(s.react_to.length ? { react_to: s.react_to } : {}),
      ...(s.until ? { until: s.until } : {}),
      events: s.events.map(({ order, ...event }) => event),
      replies: s.replies, nonce: crypto.randomBytes(16).toString('hex'),
    }, null, 2) + '\n';
    let ticket = stepData;
    if (timed) {
      // Harbor stages workdir as the agent. Only the one-use ticket crosses that account.
      const digest = crypto.createHash('sha256').update(stepData).digest('hex');
      write(path.join(out, 'environment/pale-task/private/data', digest), stepData);
      ticket = JSON.stringify({ digest });
    }
    s.sha256 = crypto.createHash('sha256').update(ticket).digest('hex');
    write(path.join(step, 'workdir/.pale-step.json'), ticket);
    write(path.join(out, 'environment/pale-task/private/steps', `${String(sessions.indexOf(s)).padStart(2, '0')}-${s.sha256}`), '');
    write(path.join(step, 'workdir/setup.sh'), [
      '#!/bin/bash',
      `# Opens session ${s.id}: delivers the events that are due and moves every App to the session time.`,
      '# Generated by scripts/lifepack/to-harbor.cjs. It removes itself so the workspace stays empty for the agent.',
      'set -euo pipefail',
      'cd "$(dirname "$0")"',
      '# Harbor does not keep the output of a setup script, so a failure also leaves its reason with the run records.',
      ...(s.optional ? [
        '# The session runner answers with the text of SESSION.md: the time and the message, or that no session opened.',
        'if ! pale-session < .pale-step.json > SESSION.md 2> .pale-setup.log; then',
        '  tee /logs/agent/setup-error.txt < .pale-setup.log >&2',
        '  exit 1',
        'fi',
        'rm -f .pale-step.json .pale-setup.log setup.sh',
      ] : [
        'if ! out="$(pale-session < .pale-step.json 2>&1)"; then',
        '  echo "$out" | tee /logs/agent/setup-error.txt >&2',
        '  exit 1',
        'fi',
        '# A file an earlier, optional session left behind does not describe this one.',
        'rm -f .pale-step.json setup.sh SESSION.md',
      ]),
      '',
    ].join('\n'), 0o755);
    if (opts.probe) {
      // The IDs of events that are due in later sessions, encoded so the probe's search does not find its own command line.
      // An optional session carries its window's events itself, so only what later windows hold is "later" for it.
      const own = new Set(s.events.flatMap((e) => [e.id, e.event?.event_id]));
      const laterIds = sessions.slice(sessions.indexOf(s) + 1).flatMap((x) => x.events.flatMap((e) => [e.id, e.event?.event_id])).filter((id) => id && !(s.optional && own.has(id)));
      const encoded = Buffer.from([...new Set(laterIds)].join('\n')).toString('base64');
      write(path.join(step, 'solution/probe.sh'), fs.readFileSync(path.join(__dirname, 'probe.sh')), 0o755);
      write(path.join(step, 'solution/solve.sh'), [
        '#!/bin/bash',
        `# Runs the isolation probe for session ${s.id} in place of the reference solution. Generated by scripts/lifepack/to-harbor.cjs.`,
        'DIR="$(cd "$(dirname "$0")" && pwd)"',
        `bash "$DIR/probe.sh" ${s.id} "${encoded}" ${apps.join(',')} ${instances.filter((i) => !i.agent).map((i) => i.name).join(',')}`,
        '',
      ].join('\n'), 0o755);
      continue;
    }
    copyDir(taskSrc('solution'), path.join(step, 'solution/reference'));
    write(path.join(step, 'solution/solve.sh'), [
      '#!/bin/bash',
      `# Runs the reference solution for session ${s.id}. Generated by scripts/lifepack/to-harbor.cjs.`,
      'set -euo pipefail',
      'DIR="$(cd "$(dirname "$0")" && pwd)"',
      ...(task.variant ? [`export PALE_TIMELINE_VARIANT=${task.variant}`] : []),
      `bash "$DIR/reference/solve.sh" ${s.id}`,
      '',
    ].join('\n'), 0o755);
  }

  write(path.join(out, 'environment/pale-task/private/task.json'), JSON.stringify({
    task_id: task.id, ...(task.timeline.record_tool_calls ? { record_tool_calls: true } : {}), ...(task.variant ? { variant: task.variant } : {}), start: task.timeline.start, timezone: task.timeline.timezone, apps: instances.map((i) => i.name),
    instances: instances.map((i) => ({ name: i.name, app_id: i.app_id, account_id: i.account_id, agent: i.agent, messaging: !!i.messaging })),
    sessions: sessions.map((s) => ({ id: s.id, at: s.at, ...(s.until ? { until: s.until } : {}), ...(s.optional ? { optional: true } : {}) })),
  }, null, 2) + '\n');

  // ---- task.toml: the author's configuration plus the generated sessions, App connections and agent account.
  const lines = task.toml.replace(/\s+$/, '').split('\n');
  const agentTable = lines.findIndex((l) => /^\s*\[agent\]\s*(#.*)?$/.test(l));
  if (agentTable < 0) lines.push('', '[agent]', `user = ${tomlString(AGENT_USER)}`);
  else lines.splice(agentTable + 1, 0, `user = ${tomlString(AGENT_USER)}`);
  const firstTable = lines.findIndex((l) => /^\s*\[/.test(l));
  lines.splice(firstTable < 0 ? lines.length : firstTable, 0,
    '# The score of the task is the verifier result after the last session.', 'multi_step_reward_strategy = "final"',
    '# The state snapshot that each session hands to the verifier.',
    `artifacts = [{ source = ${tomlString(SNAPSHOT_PATH)}, destination = ${tomlString(SNAPSHOT_RECORD)} }]`, '');
  // The verifier gets a container of its own, so the tests and the rubric never enter the agent's container.
  const verifierTable = lines.findIndex((l) => /^\s*\[verifier\]\s*(#.*)?$/.test(l));
  if (verifierTable < 0) lines.push('', '[verifier]', 'environment_mode = "separate"');
  else lines.splice(verifierTable + 1, 0, 'environment_mode = "separate"');
  const server = (name) => ['[[environment.mcp_servers]]', `name = ${tomlString(name)}`, 'transport = "stdio"', 'command = "pale-mcp"', `args = [${tomlString(name)}]`, ''];
  const generated = ['', `# ---- Generated by scripts/lifepack/to-harbor.cjs (${ADAPTER.name} ${ADAPTER.version}). Edit the LifePack task, not this file. ----`, ''];
  for (const name of [...apps, 'chat']) generated.push(...server(name));
  generated.push('[[verifier.collect]]', `command = ${tomlString(`node /opt/pale-task/pale-task.cjs snapshot ${SNAPSHOT_PATH}`)}`, 'user = "root"', 'timeout_sec = 120.0', '');
  for (const s of sessions) generated.push('[[steps]]', `name = ${tomlString(s.id)}`, '');
  write(path.join(out, 'task.toml'), lines.concat(generated).join('\n'));

  let revision = 'unknown';
  let dirty = null;
  try {
    const quiet = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
    revision = execFileSync('git', ['-C', REPO, 'rev-parse', 'HEAD'], quiet).trim();
    dirty = execFileSync('git', ['-C', REPO, 'status', '--porcelain', '--', 'runtime', 'apps', 'examples/apps', 'apps.registry.json'], quiet).trim() !== '';
  } catch { /* not a git checkout */ }
  write(path.join(out, MARKER), JSON.stringify({
    format: 'lifepack', format_version: '1.0', adapter: ADAPTER, task_id: task.id, hinted: opts.hinted, probe: opts.probe,
    ...(task.variant ? { variant: task.variant, ...(task.timeline.variants ? { variants: task.timeline.variants } : {}), job_name_hint: `${task.id}-${task.variant}` } : {}),
    source: path.relative(REPO, task.dir), checkout_revision: revision, runtime_modified: dirty,
    runtime_revision: integrity.dependencies['pale-runtime'].revision, integrity,
    agent_user: AGENT_USER, verifier: 'separate container', apps,
    instances: instances.map((i) => ({ name: i.name, app_id: i.app_id, agent: i.agent, messaging: !!i.messaging })),
    steps: sessions.map((s) => ({ id: s.id, at: s.at, ...(s.until ? { until: s.until } : {}), ...(s.optional ? { optional: true } : {}), ...(s.react_to.length ? { react_to: s.react_to } : {}), opened_by: s.opened_by, event_script: s.event_script ? crypto.createHash('sha256').update(s.event_script).digest('hex') : null, events: s.events.map((e) => e.id), replies: s.replies.map((r) => r.id) })),
  }, null, 2) + '\n');
  return out;
}

const hasChatApp = (task) => ((task.meta && task.meta.apps) || []).some((a) => a.app_id === 'chat' || a.dir === 'chat');

function main() {
  const opts = options(process.argv.slice(2));
  const taskDir = path.resolve(opts.task);
  if (!fs.existsSync(taskDir)) usage(`${taskDir} does not exist`);
  const task = load(taskDir);
  if (task.toml) {
    need(!/^\s*\[\[steps\]\]/m.test(task.toml), 'task.toml: remove [[steps]]; sessions come from context/timeline.yaml');
    need(!/mcp_servers/.test(task.toml.replace(/^\s*#.*$/gm, '')), 'task.toml: remove mcp_servers; App connections come from environment/workspace/meta.json');
    need(!/^\s*multi_step_reward_strategy\s*=/m.test(task.toml), 'task.toml: remove multi_step_reward_strategy; the adapter sets it');
    const agentSection = (task.toml.split(/^\s*\[agent\]\s*(?:#.*)?$/m)[1] || '').split(/^\s*\[/m)[0];
    need(!/^\s*user\s*=/m.test(agentSection), 'task.toml: remove [agent] user; the adapter sets the account the agent runs as');
    const verifierSection = (task.toml.split(/^\s*\[verifier\]\s*(?:#.*)?$/m)[1] || '').split(/^\s*\[/m)[0];
    need(!/^\s*environment_mode\s*=/m.test(verifierSection), 'task.toml: remove [verifier] environment_mode; the adapter gives the verifier its own container');
    need(!/^\s*artifacts\s*=/m.test(task.toml.split(/^\s*\[/m)[0]), 'task.toml: remove the top-level artifacts; the adapter sets it');
    need(!hasChatApp(task), 'environment/workspace/meta.json: an App cannot be named "chat"; that name is the user chat');
  }
  if (opts.hinted) need(task.hint && task.hint.trim(), 'tests/hints.md is empty, so a hinted build cannot be made');
  if (task.timeline && task.script) selectVariant(task, opts.variant);
  const sessions = plan(task);
  if (problems.length) {
    console.error(`Cannot build ${task.id}:`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  let integrity;
  try { integrity = verifyTask(taskDir, REPO); }
  catch (error) { console.error(`Cannot build ${task.id}: ${error.message}`); process.exit(1); }
  const out = build(task, sessions, opts, integrity);
  console.log(`${task.id}: ${sessions.length} session(s) -> ${path.relative(process.cwd(), out) || '.'}${opts.hinted ? ' (hinted)' : ''}${opts.probe ? ' (probe)' : ''}`);
  if (task.variant) console.log(`  Harbor job name: --job-name ${task.id}-${task.variant}`);
  for (const s of sessions) console.log(`  ${s.id}  ${s.optional ? 'optional, before ' + (s.next && s.next.at) : s.at}  events: ${s.events.map((e) => e.id).join(', ') || 'none'}  reply rules: ${s.replies.length}`);
}

try { main(); }
catch (error) { console.error(`Cannot build: ${error.message}`); process.exitCode = 1; }
