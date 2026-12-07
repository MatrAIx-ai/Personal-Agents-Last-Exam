#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const pins = require('./dependencies.json');
const tasks = ['shared-monitor-week', 'interpreter-slot-transfer', 'last-refill-before-travel'];
const deps = Object.fromEntries(Object.entries(pins).filter(([, pin]) => pin.path)
  .map(([name, pin]) => [name, path.join(root, '.artifacts', 'healthcare-deps', name, pin.path)]));

function json(value) { process.stdout.write(JSON.stringify(value) + '\n'); }
function validTask(id) {
  if (!tasks.includes(id)) throw Error('Choose one of ' + tasks.join(', '));
  return path.join(__dirname, 'tasks', id);
}
function checkGrade(result) {
  if (!Number.isFinite(result.points) || !(result.maxPoints > 0) || result.points < 0 || result.points > result.maxPoints ||
      typeof result.passed !== 'boolean' || !Array.isArray(result.forbidden) || !result.items) throw Error('Invalid verifier result');
  return {...result, normalized: result.points / result.maxPoints};
}
async function run(mode, id, variant='primary', options={}) {
  const dir = validTask(id);
  if (!['primary', 'paired'].includes(variant)) throw Error('Unknown history');
  const task = require(path.join(dir, 'author.cjs'));
  const world = await task.create({variant, repoRoot:root, deps});
  const events = [];
  let done = false;
  let session = 1;
  const actionNames = new Set(world.tools.map(tool => tool.name));
  const record = async (kind, info, execute) => {
    const result = await execute();
    events.push({session, kind, ...structuredClone(info), result:structuredClone(result)});
    return result;
  };
  const observed = {
    tools:world.tools,
    act:async (name, args={}) => {
      if (done || !actionNames.has(name) || !args || typeof args !== 'object' || Array.isArray(args)) return {error:'Action unavailable'};
      return record('act', {name,args}, () => world.act(name,args));
    },
    next:async () => {
      if (done) return {done:true};
      const out = await record('next', {}, () => world.next());
      if (typeof out?.done !== 'boolean') throw Error('Invalid session transition');
      done = out.done;
      if (!done) session++;
      return out;
    },
  };
  try {
    const opening = await record('start', {}, () => world.start());
    observed.start = async () => opening;
    if (mode === 'reference') await task.reference(observed, {variant,alternative:options.alternative});
    else if (mode === 'serve') {
      json({opening,tools:world.tools});
      const reader = readline.createInterface({input:process.stdin,terminal:false});
      for await (const line of reader) {
        const req = JSON.parse(line);
        if (req.op === 'grade') break;
        if (req.op === 'next') json(await observed.next());
        else if (req.op === 'act') json(await observed.act(req.name,req.args));
        else throw Error('Invalid controller operation');
      }
    } else if (mode === 'grade') {
      // Only action inputs drive the fresh verifier. Ignore reported scores, tool responses and timestamps.
      for (const e of options.events) {
        if (e.kind === 'act') await observed.act(e.name,e.args);
        else if (e.kind === 'next') await observed.next();
      }
    } else if (mode !== 'noop') throw Error('Unknown run mode');
    const score = checkGrade(await world.grade());
    return {task:id,variant,events,score};
  } finally { await world.close(); }
}
async function main() {
  const [cmd,id,a,b] = process.argv.slice(2);
  const dir = validTask(id);
  if (cmd === 'check') {
    const tests = fs.readdirSync(path.join(dir,'tests')).filter(f => f.endsWith('.test.cjs')).map(f => path.join(dir,'tests',f));
    if (!tests.length) throw Error('No regression tests found');
    const result = spawnSync(process.execPath,['--test',...tests],{stdio:'inherit',cwd:root});
    if (result.status !== 0) process.exitCode = 1;
    return;
  }
  let input;
  if (cmd === 'grade') {
    input = JSON.parse(fs.readFileSync(a, 'utf8'));
    if (input.task !== id || !Array.isArray(input.events)) throw Error('Trace identity or event list is invalid');
  }
  const result = await run(cmd,id,input?.variant ?? a ?? 'primary',{alternative:b === 'alternative',events:input?.events});
  if (process.env.PALE_TRACE_OUT) fs.writeFileSync(process.env.PALE_TRACE_OUT,JSON.stringify(result,null,2)+'\n');
  if (cmd === 'reference' && (!result.score.passed || result.score.normalized !== 1)) process.exitCode = 1;
  json(cmd === 'serve' ? result : result.score);
}
if (require.main === module) main().catch(e => {console.error(e.stack);process.exitCode=1;});
module.exports = {run,tasks,root,deps};
