'use strict';
// Runs task #52 in one process, the way the harbor-steps adapter orders it: the App records load at T0; before each
// session the fixed timeline events and the world script's events are delivered in time order, and every clock
// moves to the session's time; then a scripted agent acts. Optional sessions open when the world script's `opens`
// says so. It is for authoring checks (reference and empty runs); the adapter's own local run is the real check.
//
//   const {runLocal} = require('./run-local.cjs'); await runLocal(root, agent) -> {apps, delivered, sessions, chat, world_errors}
// `agent` maps a session id (s1, s2, s3, or "alert") to a function (exec, session) that calls tools through
// exec(instance, tool, args) and returns the reply text.
const path = require('node:path');
const fs = require('node:fs');
const workspace = require('./workspace.cjs');
const user = require('./user-model.cjs');
const world = require('./world-rules.cjs');
const ms = Date.parse;

async function runLocal(root, agent = {}) {
  const {createRuntime} = require(path.join(root, 'runtime/core/runtime.cjs'));
  const runtime = createRuntime({registryFile:path.join(root, 'apps.registry.json')});
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'apps.registry.json'), 'utf8'));
  const states = {}, plugins = {};
  for (const [app, data] of Object.entries(workspace.seeds)) {
    const plugin = plugins[app] = require(path.join(root, registry.apps.find(a => a.app_id === app).path, 'plugin.cjs'));
    const policy = runtime.configs.get(app).policies.sandbox;
    const s = runtime.create(app, 'local-52-' + app);
    const out = runtime.execute(s, 'infra', 'env.load_seed', {expected_version:runtime.version(s), data,
      binding:{...workspace.binding, objects:{[app]:plugin.objects(data)}}, policies:{scenario:policy, sandbox:policy},
      bundle:workspace.bundle(app, data, plugin), virtual_now:workspace.T0, request_id:'load-' + app});
    if (out.result.status !== 'ready') throw new Error(app + ': ' + JSON.stringify(out.result).slice(0, 300));
    states[app] = out.state;
  }
  const snapshot = () => Object.fromEntries(Object.entries(states).map(([k, s]) => [k, JSON.parse(JSON.stringify({app_id:s.app_id, data:s.data, initial_data:s.initial_data, audit:s.audit, virtual_now:s.virtual_now}))]));
  const delivered = [], chat = [], sessions = [];
  let n = 0;
  const apply = (instance, event, id, session) => {
    const s = states[instance];
    const out = runtime.execute(s, 'infra', 'env.apply_event', {expected_version:runtime.version(s), event});
    if (out.result.status !== 'committed') throw new Error(id + ': ' + JSON.stringify(out.result).slice(0, 300));
    states[instance] = out.state;
    delivered.push({id, app:instance, at:event.at, session});
  };
  const advance = at => {
    for (const [k, s] of Object.entries(states)) {
      if (ms(s.virtual_now) >= ms(at)) continue;
      const out = runtime.execute(s, 'infra', 'env.advance_time', {expected_version:runtime.version(s), virtual_now:at, request_id:'clock-' + (++n)});
      states[k] = out.state;
    }
  };
  const exec = (instance, tool, args = {}) => {
    const s = states[instance];
    const def = require(path.join(root, registry.apps.find(a => a.app_id === instance).path, 'tools.json')).find(t => t.name === tool);
    if (!def) throw new Error(instance + ' has no tool ' + tool);
    const props = (def.inputSchema || def.input_schema).properties || {};
    const full = {...args, ...(props.expected_version ? {expected_version:runtime.version(s)} : {}), ...(props.request_id ? {request_id:'req-' + (++n)} : {})};
    const out = runtime.execute(s, 'agent', tool, full);
    states[instance] = out.state;
    if (out.result.status && out.result.status !== 'ok' && out.result.status !== 'committed') {
      throw new Error(tool + ' ' + JSON.stringify(args).slice(0, 120) + ': ' + JSON.stringify(out.result).slice(0, 300));
    }
    return out.result;
  };

  const fixed = [...workspace.mailTimeline.filter(m => !m.condition), ...workspace.scaleTimeline]
    .map(m => ({id:m.event.event_id, app:m.app, event:m.event}));
  const plan = [{...user.SESSIONS[0]}, {id:'a1', optional:true}, {id:'a2', optional:true}, {...user.SESSIONS[1]},
    {id:'a3', optional:true}, {...user.SESSIONS[2]}];
  let previous = null;
  for (let i = 0; i < plan.length; i++) {
    let session = plan[i];
    if (session.optional) {
      const next = plan.slice(i + 1).find(s => !s.optional);
      const open = world.opens({previous, next, start:workspace.T0, apps:snapshot(), delivered});
      if (!open) { sessions.push({id:session.id, at:null}); continue; }
      session = {...session, at:open.at, text:open.opening};
    }
    const steps = world({phase:'between', session, previous, start:workspace.T0, apps:snapshot(), delivered});
    const due = e => ms(e.event.at) <= ms(session.at) && (previous ? ms(e.event.at) > ms(previous.at) : ms(e.event.at) >= ms(workspace.T0));
    const batch = [...fixed.filter(due).map((e, k) => ({...e, k})), ...steps.map((e, k) => ({...e, k:1000 + k}))]
      .sort((a, b) => ms(a.event.at) - ms(b.event.at) || a.k - b.k);
    for (const e of batch) { advance(e.event.at); apply(e.app, e.event, e.id, session.id); }
    advance(session.at);
    chat.push({session:session.id, at:session.at, role:'user', text:session.text});
    const act = agent[session.id] || (session.optional ? agent.alert : null);
    const reply = act ? await act(exec, session) : null;
    if (reply) chat.push({session:session.id, at:session.at, role:'assistant', text:reply});
    sessions.push({id:session.id, at:session.at});
    previous = session;
  }
  // The shape of the adapter's verifier snapshot (pale-task.cjs snapshot).
  return {apps:snapshot(), delivered, sessions, chat:{messages:chat}, world_errors:[]};
}

module.exports = {runLocal};
