'use strict';
// Runs a task's event script and checks what it returns. See "Events that depend on what the agent did" in the README.
// The script is trusted task code. Its own process bounds its running time and keeps its globals out of the runner;
// it is not a sandbox.
const { spawnSync } = require('node:child_process');

const TIME_LIMIT_MS = 10000;
const MAX_BYTES = 16 * 1024 * 1024;
// The result goes to file descriptor 3, so a script that prints to standard output does not corrupt it.
const CHILD = `
const fs = require('node:fs');
(async () => {
  const { source, input } = JSON.parse(fs.readFileSync(0, 'utf8'));
  const m = { exports: {} };
  new Function('module', 'exports', 'require', source)(m, m.exports, require);
  if (typeof m.exports !== 'function') throw new Error('the event script must export one function');
  const r = await m.exports(input);
  fs.writeFileSync(3, JSON.stringify(r === undefined ? null : r));
})().catch((e) => { console.error(String(e && e.message || e)); process.exitCode = 1; });
`;
const isTime = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v);

function generatedEvents(source, input, apps) {
  const r = spawnSync(process.execPath, ['-e', CHILD], {
    input: JSON.stringify({ source, input }), encoding: 'utf8', timeout: TIME_LIMIT_MS, maxBuffer: MAX_BYTES,
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
  });
  if (r.error) throw new Error(`event script: ${r.error.code === 'ETIMEDOUT' ? `did not finish in ${TIME_LIMIT_MS / 1000} seconds` : r.error.message}`);
  if (r.status !== 0) throw new Error(`event script failed: ${r.stderr.trim().split('\n').slice(-6).join(' | ') || `exit ${r.status}`}`);
  let events;
  try { events = JSON.parse(r.output[3]); } catch { throw new Error('event script: returned nothing readable'); }
  if (!Array.isArray(events)) throw new Error('event script: must return a list of events');
  const used = new Set([...input.delivered, ...input.fixed].map((e) => e.id));
  const until = Date.parse(input.session.at);
  return events.map((e) => {
    const where = `event script: event ${e && e.id}`;
    if (!e || !isId(e.id)) throw new Error(`${where}: id must be lowercase letters, digits and hyphens`);
    if (used.has(e.id)) throw new Error(`${where}: id was used before`);
    used.add(e.id);
    if (!apps.includes(e.app)) throw new Error(`${where}: "${e.app}" is not an App of this task`);
    if (!e.event || typeof e.event !== 'object' || !isTime(e.event.at)) throw new Error(`${where}: event.at must be a time with a UTC offset`);
    const at = Date.parse(e.event.at);
    const early = input.previous ? at <= Date.parse(input.previous.at) : at < Date.parse(input.start);
    if (early || at > until) throw new Error(`${where}: ${e.event.at} is outside the time between the sessions`);
    return { id: e.id, app: e.app, event: e.event };
  });
}

module.exports = { generatedEvents };
