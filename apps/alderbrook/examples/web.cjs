#!/usr/bin/env node
'use strict';
// Usage: node apps/alderbrook/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data evaluation|fixture] [--account ID] [--as-of TIME]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const ACCOUNT = 'alderbrook-abernathy', AS_OF = '2026-04-08T10:00:00-04:00';
const USAGE = 'Usage: node apps/alderbrook/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data evaluation|fixture] [--account ID] [--as-of TIME]';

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
const {select} = require('../dev/select-evaluation-seed.cjs');
const pkg = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

// One evaluation account as of a time: only the steps before that time, as dev/select-evaluation-seed.cjs writes it.
async function loadAccount({registry, stateDir, run, account, asOf}) {
  const infra = new Client('alderbrook', 'infra', run, stateDir, 'alderbrook-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot');
    if (snap.snapshot.data.account_id === account) return false;
    const {data, binding} = select(account, asOf);
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-' + account, data, binding,
      policies: read('fixtures/policies.json'), virtual_now: asOf});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

async function startAlderbrook({run = 'web-demo', stateDir, profile = 'sandbox', port = 0, data = 'evaluation', account = ACCOUNT, asOf = AS_OF} = {}) {
  if (!['fixture', 'evaluation'].includes(data)) throw Error('--data is evaluation or fixture');
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'alderbrook-web-')));
  let host;
  try {
    host = await start({app: 'alderbrook', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = data === 'evaluation' ? await loadAccount({registry: prepared.registry, stateDir, run, account, asOf}) : false;
    return {...host, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--port': 'port', '--data': 'data', '--account': 'account', '--as-of': 'asOf'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error(USAGE);
    args[k] = k === 'port' ? Number(v) : v;
  }
  startAlderbrook(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' in ' + host.stateDir + (host.loaded ? ' (evaluation account ' + (args.account || ACCOUNT) + ' as of ' + (args.asOf || AS_OF) + ' loaded)' : '') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startAlderbrook, ACCOUNT, AS_OF};
