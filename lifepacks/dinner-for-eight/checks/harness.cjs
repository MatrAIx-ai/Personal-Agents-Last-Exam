'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { controller } = require('../adapter/world.cjs');
const { solve } = require('../tasks/dinner-for-eight/solution/reference.cjs');
const repo = path.resolve(__dirname,'../../..');
const task = path.resolve(__dirname,'../tasks/dinner-for-eight');
const { parse } = require(path.join(repo,'scripts/lifepack/yaml.cjs'));
const { createRuntime } = require(path.join(repo,'runtime/core/runtime.cjs'));
const read = f => fs.readFileSync(path.join(task,f),'utf8');
const json = f => JSON.parse(read(f));
const timeline = parse(read('context/timeline.yaml'));
const script = json('context/user/script.json');
const scenarios = json('context/scenarios.json');
const apps = json('environment/workspace/meta.json').apps.map(a => a.app_id);
const seeds = Object.fromEntries(apps.map(app => [app, Object.fromEntries(['seed','binding','policies'].map(file =>
  [file === 'seed' ? 'data' : file, json('environment/workspace/' + app + '/' + file + '.json')]))]));
function fixture(root,name = 'B',hinted = false) {
  const core = createRuntime({ registryFile: path.join(root,'apps.registry.json') });
  const asset = f => fs.readFileSync(path.join(task,'context/assets',f),'base64');
  const scenario = { ...scenarios.base, ...scenarios.changes[name] };
  const world = controller(core, { apps, start: timeline.start, timeline, script, scenario, offer: scenarios.offer, hint: hinted ? read('tests/hints.md').trim() : undefined,
    task_id: 'dinner-for-eight', media: { shelf: asset('shelf.png'), original: asset(scenario.photo), clear: asset('pack.png') }, hinted });
  const w = world.init(seeds);
  const step = id => {
    const s = timeline.sessions.find(s => s.id === id);
    world.session(w, { ...s, opening: id === 's1' ? read('instruction.md').trim() : script.messages.find(m => m.session === id).text });
  };
  const call = (name,args) => world.call(w,name.split('.')[0],name,args);
  const run = async (id,variant = 'reference') => {
    step(id);
    if (variant !== 'nop') await solve(id,variant,call);
  };
  const replay = async variant => {
    for (const { id } of timeline.sessions) await run(id, variant);
    return world.snapshot(w);
  };
  return { w, call, step, run, replay, world, core };
}
module.exports = { fixture, seeds, timeline, repo, task, json, read, parse };
