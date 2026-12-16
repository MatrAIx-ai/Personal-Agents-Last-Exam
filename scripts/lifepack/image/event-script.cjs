'use strict';
// Runs a task's event script and checks what it returns. See "Events that depend on what the agent did" in the README.
// The script is trusted task code. Its own process bounds its running time and keeps its globals out of the runner;
// it is not a sandbox.
const { spawnSync } = require('node:child_process');

const TIME_LIMIT_MS = 10000;
const MAX_BYTES = 16 * 1024 * 1024;
// The result goes to file descriptor 3, so a script that prints to standard output does not corrupt it.
// `entry` names a function on the exported one (the script's "opens"); without it the exported function runs.
const CHILD = `
const fs = require('node:fs');
(async () => {
  const { source, entry, input } = JSON.parse(fs.readFileSync(0, 'utf8'));
  const m = { exports: {} };
  new Function('module', 'exports', 'require', source)(m, m.exports, require);
  if (typeof m.exports !== 'function') throw new Error('the event script must export one function');
  const f = entry ? m.exports[entry] : m.exports;
  if (typeof f !== 'function') throw new Error('the event script has no "' + entry + '" function');
  const r = await f(input);
  fs.writeFileSync(3, JSON.stringify(r === undefined ? null : r));
})().catch((e) => { console.error(String(e && e.message || e)); process.exitCode = 1; });
`;
const { isTime } = require('./lib.cjs');
const isId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function run(source, entry, input) {
  const r = spawnSync(process.execPath, ['-e', CHILD], {
    cwd: __dirname, input: JSON.stringify({ source, entry, input }), encoding: 'utf8', timeout: TIME_LIMIT_MS, maxBuffer: MAX_BYTES,
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
  });
  if (r.error) throw new Error(`event script: ${r.error.code === 'ETIMEDOUT' ? `did not finish in ${TIME_LIMIT_MS / 1000} seconds` : r.error.message}`);
  if (r.status !== 0) throw new Error(`event script failed: ${r.stderr.trim().split('\n').slice(-6).join(' | ') || `exit ${r.status}`}`);
  try { return JSON.parse(r.output[3]); } catch { throw new Error('event script: returned nothing readable'); }
}

// The steps the script returns for one moment: before a session (input.phase "between", the default) or right after
// an agent action inside one ("during"). A step is an event, or the account owner's own call, or a Messaging publish.
// `apps` lists the task's instance names. `instances`, when given, also says which have an agent connection and which
// can publish, so a call cannot act where the agent works and a publish needs a router.
function generatedEvents(source, input, apps, instances = null) {
  const steps = run(source, null, input);
  if (!Array.isArray(steps)) throw new Error('event script: must return a list of events');
  const used = new Set([...input.delivered, ...input.fixed].map((e) => e.id));
  const now = Date.parse(input.now || input.session.at);
  const until = Date.parse(input.session.until || input.session.at);
  const during = input.phase === 'during';
  return steps.map((e) => {
    const where = `event script: event ${e && e.id}`;
    if (!e || !isId(e.id)) throw new Error(`${where}: id must be lowercase letters, digits and hyphens`);
    if (used.has(e.id)) throw new Error(`${where}: id was used before`);
    used.add(e.id);
    if (!apps.includes(e.app)) throw new Error(`${where}: "${e.app}" is not an App of this task`);
    const kinds = ['event', 'call', 'publish'].filter((k) => k in e);
    const kind = kinds.length ? kinds[0] : 'event';
    if (kinds.length > 1) throw new Error(`${where}: a step is one of event, call and publish`);
    let time;
    if (kind === 'event') {
      if (!isObject(e.event) || !isTime(e.event.at)) throw new Error(`${where}: event.at must be a time with a UTC offset`);
      time = e.event.at;
    } else {
      if (!isTime(e.at)) throw new Error(`${where}: at must be a time with a UTC offset`);
      // A publish carries the wire message itself, or names the App's read tool that returns it as `message`.
      const ready = kind === 'publish' && isObject(e.publish) && 'message' in e.publish;
      if (ready && (!isObject(e.publish.message) || 'name' in e.publish)) throw new Error(`${where}: publish needs either a message object or a tool name`);
      if (!ready && (!isObject(e[kind]) || typeof e[kind].name !== 'string' || !e[kind].name || ('arguments' in e[kind] && !isObject(e[kind].arguments)))) {
        throw new Error(`${where}: ${kind} needs a tool name and, if any, an arguments object`);
      }
      const about = instances && instances.find((i) => i.name === e.app);
      if (about && kind === 'call' && about.agent) throw new Error(`${where}: a call acts for the owner of an instance that has no agent connection; "${e.app}" has one`);
      if (about && kind === 'publish' && !about.messaging) throw new Error(`${where}: "${e.app}" has no Messaging configuration in meta.json`);
      time = e.at;
    }
    const at = Date.parse(time);
    if (during) {
      if (at < now || at > until) throw new Error(`${where}: ${time} is not the session's time; time does not pass inside a session`);
    } else {
      const early = input.previous ? at <= Date.parse(input.previous.at) : at < Date.parse(input.start);
      if (early || at > until || at < Date.parse(input.previous?.now)) throw new Error(`${where}: ${time} is outside the time between the sessions`);
    }
    if ('recheck' in e && (kind !== 'event' || typeof e.recheck !== 'boolean')) throw new Error(`${where}: recheck is a boolean for an App event`);
    if (kind === 'event') return { id: e.id, app: e.app, event: e.event, ...(e.recheck ? { recheck: true } : {}) };
    return { id: e.id, app: e.app, at: e.at, [kind]: 'message' in e[kind] ? { message: e[kind].message } : { name: e[kind].name, arguments: e[kind].arguments || {} } };
  });
}

// Asks the script's "opens" function whether an optional session opens, and when. It returns null, or a time after
// the previous session (or at or after the start) and before the next session with a fixed time, or { at, opening }
// when the opening message depends on what happened (for example it quotes the reminder that brought the user back).
// Returns null or { at, opening }, where opening is null when the timeline's own message applies.
function sessionTime(source, input) {
  const answer = run(source, 'opens', input);
  if (answer === null) return null;
  const where = `event script: opens for session ${input.session.id}`;
  const at = isObject(answer) ? answer.at : answer;
  if (!isTime(at)) throw new Error(`${where}: must return null, a time with a UTC offset, or { at, opening }`);
  const opening = isObject(answer) && 'opening' in answer ? answer.opening : null;
  if (opening !== null && (typeof opening !== 'string' || !opening.trim())) throw new Error(`${where}: opening must be a non-empty text`);
  const t = Date.parse(at);
  const early = input.previous ? t <= Date.parse(input.previous.at) : t < Date.parse(input.start);
  if (early || t >= Date.parse(input.next.at)) throw new Error(`${where}: ${at} is not between the previous session and ${input.next.id}`);
  return { at, opening: opening === null ? null : opening.trim() };
}

function replyMatches(source, input) {
  const result = run(source, 'matches', input);
  if (typeof result !== 'boolean') throw new Error('event script: matches must return a boolean');
  return result;
}

module.exports = { generatedEvents, sessionTime, replyMatches };
