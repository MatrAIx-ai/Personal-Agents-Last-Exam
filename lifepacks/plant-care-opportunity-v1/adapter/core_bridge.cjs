'use strict';
// Private transport. The public CLI cannot invoke this file or supply a role.
const fs = require('node:fs'), path = require('node:path');
const {createRuntime} = require('/opt/pale/runtime/core/runtime.cjs');
const runtime = createRuntime({registryFile:'/opt/pale/apps.registry.json'});
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const dir = '/var/plant/core';
fs.mkdirSync(dir, {recursive:true, mode:0o700});
function store(app, state) {
  const file = path.join(dir, app+'.json');
  fs.writeFileSync(file+'.tmp', JSON.stringify(state), {mode:0o600});
  fs.renameSync(file+'.tmp', file);
}
function read(app) {
  if (!['notes','files','messages'].includes(app)) throw Error('Undeclared App');
  return runtime.normalize(JSON.parse(fs.readFileSync(path.join(dir, app+'.json'), 'utf8')));
}
function execute(app, state, role, name, args) {
  if (role==='infra' || !runtime.get(app).tools.find(t=>t.name===name)?.read_only) {
    if (name!=='env.snapshot') args={...args, expected_version:runtime.version(state)};
    if (name!=='env.apply_event' && name!=='env.snapshot')
      args.request_id=args.request_id || ('plant-'+state.epoch+'-'+state.revision+'-'+state.audit.length);
  }
  const out=runtime.execute(state, role, name, args);
  if (!['ok','ready','committed'].includes(out.result.status)) throw Error(JSON.stringify(out.result));
  return out;
}
let result;
if (input.op==='init') {
  const pending={}; result={};
  for (const [app,payload] of Object.entries(input.apps)) {
    const out=execute(app,runtime.create(app,'plant-care-opportunity','sandbox'),'infra','env.load_seed',payload);
    pending[app]=out.state; result[app]=out.result;
  }
  for (const [app,state] of Object.entries(pending)) store(app,state);
} else if (input.op==='call' || input.op==='batch') {
  const calls=input.op==='call'?[input]:input.calls, states={}, results=[];
  for (const c of calls) {
    const out=execute(c.app, states[c.app] || read(c.app), c.role || 'agent', c.name, c.arguments || {});
    states[c.app]=out.state; results.push(out.result);
  }
  for (const [app,state] of Object.entries(states)) store(app,state);
  result=input.op==='call'?results[0]:results;
} else if (input.op==='snapshot') {
  result=Object.fromEntries(['notes','files','messages'].map(app=>[app,read(app)]));
} else throw Error('Unknown private bridge operation');
process.stdout.write(JSON.stringify(result));
