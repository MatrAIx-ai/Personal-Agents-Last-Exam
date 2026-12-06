#!/usr/bin/env node
'use strict';
// Usage: node apps/payleaf/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data fixture|evaluation|task] [--task DIR] [--virtual-now TIME]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const pkg = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

async function loadEvaluation({registry, stateDir, run}) {
  const infra = new Client('payleaf', 'infra', run, stateDir, 'payleaf-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot'), seed = read('data/evaluation/seed.json');
    if (snap.snapshot.data.statements.length === seed.statements.length) return false;
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-evaluation', data: seed, binding: read('fixtures/binding.json'),
      policies: read('fixtures/policies.json'), bundle: {dataset: read('data/evaluation/dataset.json'), catalog: read('contribution/assets.catalog.json'), blobs: {}},
      virtual_now: read('data/evaluation/clock.json').initial_time});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

// --data task loads seed.json, binding.json and policies.json from a task folder (default examples/task-data) at its virtual_now.
const TASK_CLOCK = '2026-11-19T12:00:00-05:00';
async function loadTask({registry, stateDir, run, task, virtualNow}) {
  const dir = path.resolve(task || path.join(pkg, 'examples/task-data')), file = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const infra = new Client('payleaf', 'infra', run, stateDir, 'payleaf-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-task', data: file('seed.json'), binding: file('binding.json'),
      policies: file('policies.json'), virtual_now: virtualNow || TASK_CLOCK});
    if (loaded.status !== 'ready') throw Error('Task seed load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

async function startPayleaf({run = 'web-demo', stateDir, profile = 'sandbox', port = 0, data = 'fixture', task, virtualNow} = {}) {
  if (!['fixture', 'evaluation', 'task'].includes(data)) throw Error('--data is fixture, evaluation or task');
  if ((task || virtualNow) && data !== 'task') throw Error('--task and --virtual-now need --data task');
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'payleaf-web-')));
  let host;
  try {
    host = await start({app: 'payleaf', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = data === 'evaluation' ? await loadEvaluation({registry: prepared.registry, stateDir, run})
      : data === 'task' ? await loadTask({registry: prepared.registry, stateDir, run, task, virtualNow}) : false;
    return {...host, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--port': 'port', '--data': 'data', '--task': 'task', '--virtual-now': 'virtualNow'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error('Usage: node apps/payleaf/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data fixture|evaluation|task] [--task DIR] [--virtual-now TIME]');
    args[k] = k === 'port' ? Number(v) : v;
  }
  startPayleaf(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' in ' + host.stateDir + (host.loaded ? ' (' + (args.data === 'task' ? 'task seed loaded at ' + (args.virtualNow || TASK_CLOCK) : 'evaluation dataset loaded') + ')' : '') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startPayleaf};
