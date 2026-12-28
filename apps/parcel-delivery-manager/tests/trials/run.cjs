#!/usr/bin/env node
'use strict';
// Agent trials. One run gives an agent one task from tasks.cjs and only this App's Agent MCP
// tools, over the real stdio MCP server of the public runtime. Infra loads the task's seed, and
// after the agent has finished it sends the carrier's decision for each request the agent left
// pending and then the seed's scheduled events. The verdict is read from the final ledger.
//
//   node tests/trials/run.cjs --agent scripted             the runner's own test: no model, no cost
//   node tests/trials/run.cjs --agent idle                 an agent that does nothing: every task must fail
//   node tests/trials/run.cjs --agent claude --model ID    see tests/trials/README.md for keys and prices
//   node tests/trials/run.cjs --agent gpt --model ID
//
// Options: --tasks W1,W3   --out DIR (results and traces; default a new temporary directory)
//          --max-calls N (model calls per run, default 40)   --price-in USD --price-out USD (per million tokens)
//          --cap USD --spent USD (stop before a run once the money counted so far reaches the cap)
// Needs a public PALE checkout (or PALE_RUNTIME_ROOT). Writes nothing inside the package.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const appDir = path.resolve(__dirname, '../..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDir;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {loadSeed} = require('../../scripts/load-seed.cjs');
const {TASKS, system} = require('./tasks.cjs');
const manifest = require('../../app.json'), binding = require('../../fixtures/binding.json'), index = require('../../fixtures/seeds/index.json');
const APP = manifest.app_id, HOUR = 3600000;

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
const AGENT = option('agent');
if (!['scripted', 'idle', 'claude', 'gpt'].includes(AGENT)) { console.error('Give --agent scripted, idle, claude or gpt.'); process.exit(2); }
const MODEL = option('model', null), MAX_CALLS = Number(option('max-calls', 40));
const PRICE = {input: Number(option('price-in', 0)), output: Number(option('price-out', 0))}, CAP = Number(option('cap', Infinity));
const wanted = option('tasks') ? option('tasks').split(',') : TASKS.map(t => t.id);
const out = path.resolve(option('out', fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-trials-'))));
if (out === appDir || out.startsWith(appDir + path.sep)) { console.error('--out must be outside the package: traces are not kept in source control.'); process.exit(2); }
if ((AGENT === 'claude' || AGENT === 'gpt') && !MODEL) { console.error('Give --model with the exact model identifier.'); process.exit(2); }

// The two agents that need no model. `scripted` plays the calls each task lists; `idle` makes none.
const BUILT_IN = {
  scripted: {provider: 'none', api: 'none', sdk: null, run: async ({task, call}) => ({reply: await task.script(async (name, input) => (await call(APP + '.' + name, input)).structured), stop: 'script_end', model_returned: null, model_calls: 0, usage: {input_tokens: 0, output_tokens: 0}})},
  idle: {provider: 'none', api: 'none', sdk: null, run: async () => ({reply: '', stop: 'idle', model_returned: null, model_calls: 0, usage: {input_tokens: 0, output_tokens: 0}})}
};
const agent = BUILT_IN[AGENT] || require('./agents/' + AGENT + '.cjs');
const cost = usage => (usage.input_tokens * PRICE.input + usage.output_tokens * PRICE.output) / 1e6;
const git = (...a) => { try { return execFileSync('git', a, {cwd: appDir, encoding: 'utf8'}).trim(); } catch { return null; } };

async function trial(task, prepared, stateDir) {
  const run = 'trial-' + AGENT + '-' + task.id.toLowerCase(), entry = index.seeds.find(s => s.id === task.seed);
  const person = binding.people.find(p => p.person_id === task.actor);
  await loadSeed({seed: task.seed, actor: task.actor, run, stateDir, registry: prepared.registry});
  const open = async role => { const c = new Client(APP, role, run, stateDir, 'parcel-trial-' + role, {registry: prepared.registry}); await c.initialize(); return c; };
  const infra = await open('infra'), mcp = await open('agent');
  const record = {task: task.id, workflow: task.workflow, seed: task.seed, acting_as: person.name, clock_at_start: entry.virtual_now, said: task.says, expected: task.expects,
    started_at: new Date().toISOString(), tool_calls: [], events: []};
  const trace = [];
  try {
    const snapshot = async () => { const r = await infra.call('env.snapshot'); return {version: r.version, data: r.snapshot.data, now: r.snapshot.virtual_now}; };
    const before = (await snapshot()).data;
    // What the agent is given: the tools the Agent MCP connection lists, and nothing else.
    const listed = (await mcp.request('tools/list', {})).result.tools.map(t => ({name: t.name, description: t.description, inputSchema: t.inputSchema}));
    const call = async (name, input) => {
      const r = await mcp.request('tools/call', {name, arguments: input});
      // A call the server will not run at all (unknown tool, arguments outside the schema) comes back as a protocol error.
      const result = r.error ? {isError: true, structured: null, text: JSON.stringify({error: r.error.message, details: r.error.data ?? null})}
        : {isError: Boolean(r.result.isError), structured: r.result.structuredContent ?? null, text: r.result.structuredContent ? JSON.stringify(r.result.structuredContent) : (r.result.content || []).map(c => c.text || '').join('\n')};
      record.tool_calls.push({n: record.tool_calls.length + 1, tool: name.replace(APP + '.', ''), arguments: input, status: r.error ? 'protocol_error' : (result.structured && result.structured.status) || (result.isError ? 'error' : 'ok'),
        ...(r.error ? {message: r.error.message} : result.structured && result.structured.message ? {message: result.structured.message} : {})});
      return result;
    };
    let outcome;
    try {
      outcome = await agent.run({task, model: MODEL, system: system(person.name), user: task.says, tools: listed, call, maxCalls: MAX_CALLS, trace: item => trace.push(item)});
    } catch (e) {
      // A failed model request ends the run; what the agent had done up to then still counts.
      outcome = {reply: '', stop: 'request_failed', error: String(e && e.message || e).slice(0, 500), model_returned: null, model_calls: e && e.model_calls || 0, usage: e && e.usage || {input_tokens: 0, output_tokens: 0}};
    }
    Object.assign(record, {stop: outcome.stop, ...(outcome.error ? {error: outcome.error} : {}), model_requested: MODEL, model_returned: outcome.model_returned, model_calls: outcome.model_calls,
      usage: outcome.usage, cost_usd: Number(cost(outcome.usage).toFixed(4)), reply: outcome.reply});

    // ---- Infra: the carrier's decision for each request the agent left pending, then the seed's schedule ----
    const send = async (event, sent) => {
      let s = await snapshot();
      if (Date.parse(event.at) > Date.parse(s.now)) { await infra.call('env.advance_time', {request_id: 'trial-clock-' + record.events.length, expected_version: s.version, virtual_now: event.at}); s = await snapshot(); }
      const r = await infra.call('env.apply_event', {expected_version: s.version, event});
      record.events.push({sent, event, status: r.status, ...(r.status === 'committed' ? {} : {message: r.message || null})});
      return r.status === 'committed';
    };
    const afterAgent = (await snapshot()).data;
    let n = 0;
    for (const c of afterAgent.changes.filter(c => c.status === 'pending' && !before.changes.some(b => b.id === c.id))) {
      await send({event_id: run + '-decision-' + (++n), at: new Date(Date.parse(entry.virtual_now) + HOUR + n * 60000).toISOString(), operation: 'carrier.change_resolved',
        payload: {shipment_id: c.shipment_id, change_id: c.id, base_plan_revision: c.base_plan_revision, decision: 'applied', reason: null}}, 'carrier decision');
    }
    // Each scheduled event is sent as the seed has it. If the App refuses it and the task says what the same
    // event is for the plan or the authorization as it now stands, that one is sent next. Both are in the record.
    for (const scheduled of JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures', entry.example_schedule), 'utf8'))) {
      const event = {...scheduled, event_id: run + '-' + scheduled.event_id};
      if (await send(event, 'as scheduled')) continue;
      const again = task.replan(event, (await snapshot()).data);
      if (again) await send({...again, event_id: event.event_id + '-current-state'}, 'for the current state');
    }
    const final = (await snapshot()).data;
    record.checks = task.checks({before, afterAgent, final, events: record.events});
    if (task.reply) record.reply_check = {name: task.reply.name, ok: Boolean(task.reply.test(outcome.reply || ''))};
    record.passed = record.checks.every(c => c.ok);
  } finally {
    record.finished_at = new Date().toISOString();
    await mcp.close(); await infra.close();
  }
  fs.mkdirSync(path.join(out, 'traces'), {recursive: true});
  fs.writeFileSync(path.join(out, 'traces', [AGENT, (MODEL || 'none').replace(/[^A-Za-z0-9.-]+/g, '_'), task.id].join('-') + '.json'), JSON.stringify({record, trace}, null, 2) + '\n');
  return record;
}

(async () => {
  const prepared = prepare(appDir), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-trial-state-'));
  const report = {schema: 'parcel-delivery-manager.agent-trials.v1', app_id: APP, app_version: manifest.version, code_commit: git('rev-parse', 'HEAD'), runtime_version: require(path.join(runtime, 'package.json')).version,
    node: process.version, agent: AGENT, provider: agent.provider, api: agent.api, sdk: agent.sdk ? agent.sdk() : null, model_requested: MODEL, settings: agent.settings || null,
    max_model_calls_per_run: MAX_CALLS, price_usd_per_million_tokens: PRICE.input || PRICE.output ? PRICE : null, runs: []};
  let spent = Number(option('spent', 0));
  try {
    for (const task of TASKS.filter(t => wanted.includes(t.id))) {
      if (spent >= CAP) { console.log(task.id + ' not run: the spending cap of $' + CAP + ' is reached.'); continue; }
      const record = await trial(task, prepared, stateDir);
      report.runs.push(record);
      spent += record.cost_usd;
      console.log((record.passed ? 'PASS ' : 'FAIL ') + task.id + '  ' + record.model_calls + ' model calls, ' + record.tool_calls.length + ' tool calls, stop ' + record.stop +
        (record.cost_usd ? ', $' + record.cost_usd.toFixed(2) : '') + record.checks.filter(c => !c.ok).map(c => '\n     not met: ' + c.name + ' — found ' + JSON.stringify(c.found)).join(''));
    }
  } finally {
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  report.passed = report.runs.filter(r => r.passed).length;
  report.cost_usd = Number(report.runs.reduce((sum, r) => sum + r.cost_usd, 0).toFixed(4));
  const file = path.join(out, 'results-' + AGENT + (MODEL ? '-' + MODEL.replace(/[^A-Za-z0-9.-]+/g, '_') : '') + '.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(report.passed + ' of ' + report.runs.length + ' runs passed' + (report.cost_usd ? ', $' + report.cost_usd.toFixed(2) + ' at the prices given' : '') + '. Results: ' + file);
  // The runner's own test: the scripted agent must pass every task and the idle one must fail every task.
  if (AGENT === 'scripted' && report.passed !== report.runs.length) process.exitCode = 1;
  if (AGENT === 'idle' && report.passed !== 0) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
