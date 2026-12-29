'use strict';
// Loads a seed into a run through the Infra MCP connection (env.load_seed), the
// same way Infra loads Task history. Usage from the repository root:
//   node apps/creelpass/dev/load-seed.cjs --run <run> [--state-dir .state] [--seed data/evaluation/seed.json] [--at <instant>] [--profile sandbox]
// Then start the Web Host or an Agent MCP client on the same run and state directory.
const path = require('node:path'), fs = require('node:fs');
const app = path.resolve(__dirname, '..'), repo = path.resolve(app, '../..');
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const opt = (k, d) => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d;
async function main() {
  const run = opt('--run', 'creelpass-eval'), stateDir = path.resolve(opt('--state-dir', path.join(repo, '.state')));
  const seedFile = path.resolve(app, opt('--seed', 'data/evaluation/seed.json'));
  const at = opt('--at', JSON.parse(fs.readFileSync(path.join(path.dirname(seedFile), 'clock.json'), 'utf8')).virtual_now);
  const registry = path.join(repo, 'apps/creelpass.registry.json');
  const infra = new Client('creelpass', 'infra', run, stateDir, 'creelpass-seed-loader', {registry, initialProfile: opt('--profile', 'sandbox')});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot');
    const data = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    const started = Date.now();
    const r = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'load-' + path.basename(seedFile) + '-' + at, data, virtual_now: at,
      binding: JSON.parse(fs.readFileSync(path.join(app, 'fixtures/binding.json'), 'utf8')), policies: JSON.parse(fs.readFileSync(path.join(app, 'fixtures/policies.json'), 'utf8'))});
    console.log(JSON.stringify({run, status: r.status, loaded: r.loaded, version: r.version, virtual_now: at, ms: Date.now() - started, message: r.message}));
    if (r.status !== 'ready' && !r.duplicate) process.exitCode = 1;
  } finally { await infra.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
