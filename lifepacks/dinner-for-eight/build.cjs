#!/usr/bin/env node
'use strict';
// Mandatory wrapper around the pinned stock builder. Add only package-local
// capabilities to the generated tree. No edits to shared Apps or runner.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { assemble } = require('./standin/assemble.cjs');
const { hash } = require('./adapter/world.cjs');
const repo = path.resolve(__dirname,'../..');
const task = path.join(__dirname,'tasks/dinner-for-eight');
const scripts = path.join(repo,'scripts/lifepack');
const yaml = require(path.join(scripts,'yaml.cjs'));
const read = f => fs.readFileSync(f,'utf8');
const json = f => JSON.parse(read(f));
const save = (f, data) => fs.writeFileSync(f, JSON.stringify(data,null,2) + '\n');
function build(out, name = 'B', options = []) {
  const file = f => path.join(task,f);
  const scenarios = json(file('context/scenarios.json'));
  if (!Object.hasOwn(scenarios.changes,name)) throw Error('Unknown scenario ' + name);
  const scenario = { ...scenarios.base, ...scenarios.changes[name] };
  const hinted = options.includes('--hinted');
  if (hinted && (name !== 'B' || options.includes('--probe'))) throw Error('Hints only in a separate B replay');
  if (options.some(x => !['--hinted','--probe','--force'].includes(x))) throw Error('Unrecognized option');
  execFileSync(process.execPath, [path.join(scripts,'to-harbor.cjs'), task, '--out', out, ...options.filter(x => x !== '--hinted')],
    { stdio: 'inherit' });
  const root = path.join(out, 'environment/pale');
  const image = path.join(out, 'environment/pale-task');
  // The stock tree includes an unregistered cinema demo and its release
  // calendar. Omit these from this disposable grocery image.
  for (const f of ['lyra','lyra.registry.json']) {
    fs.rmSync(path.join(root,'examples/apps',f),{ recursive:true, force:true });
  }
  assemble(root);
  for (const f of ['runner.cjs','world.cjs','sticker.cjs']) fs.copyFileSync(path.join(__dirname,'adapter',f), path.join(image,'private',f));
  fs.copyFileSync(path.join(__dirname,'adapter/door'),path.join(image,'door'));
  fs.chmodSync(path.join(image,'door'),0o755);
  fs.writeFileSync(path.join(image,'pale-task.cjs'), "require('./private/runner.cjs');\n");
  const config = path.join(image,'private/task.json');
  const asset = f => fs.readFileSync(file('context/assets/' + f)).toString('base64');
  const media = { shelf: asset('shelf.png'), original: asset(scenario.photo) };
  if (scenario.reply) media.clear = asset('pack.png');
  const timeline = yaml.parse(read(file('context/timeline.yaml')));
  if (!timeline.ticks.every((t,i,a) => (!i || t.at > a[i-1].at) && t.at.endsWith('-05:00')) ||
      !timeline.sessions.every(s => timeline.ticks.some(t => t.at === s.at))) throw Error('Invalid checkpoint order');
  save(config, { ...json(config), timeline, script: json(file('context/user/script.json')), scenario,
    offer: scenarios.offer, media, hinted, ...(hinted ? { hint: read(file('tests/hints.md')).trim() } : {}) });
  const marker = path.join(out,'lifepack-build.json');
  const record = { ...json(marker), extension: 'dinner.clock/1', scenario: name, hinted };
  const cases = json(file('solution/variants.json'));
  const selected = cases.variants.filter(v => v.scenario === name);
  if (!record.probe) for (const s of record.steps) {
    save(path.join(out,'steps',s.id,'solution/reference/variants.json'), { variants: selected });
  }
  // The verifier maps only the actual bytes and the loaded pantry record to
  // quantities. Never expose the control name, mapping or rubric in the image.
  const labels = json(file('solution/labels.json'));
  for (const f of ['pack.png','large.png','obscured.png']) {
    if (!Object.hasOwn(labels,hash(fs.readFileSync(file('context/assets/' + f))))) throw Error('Unreviewed label: ' + f);
  }
  save(path.join(out,'tests/labels.json'),labels);
  save(path.join(out,'tests/baskets.json'),json(file('environment/workspace/freshcart/seed.json')).baskets);
  save(marker,record);
}
if (require.main === module) {
  const [out, ...args] = process.argv.slice(2);
  if (!out) throw Error('Usage: node build.cjs OUT [B|A|C|answer|silent|late|absent] [--hinted|--probe] [--force]');
  build(path.resolve(out), args[0]?.startsWith('--') ? 'B' : args.shift(), args);
}
module.exports = { build };
