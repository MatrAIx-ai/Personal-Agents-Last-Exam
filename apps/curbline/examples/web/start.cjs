'use strict';
// Starts Curbline's business page on the shared Web Host, optionally with a scenario pack loaded.
//
//   node examples/web/start.cjs                    # household pack at 2026-12-03 19:00
//   node examples/web/start.cjs --pack care
//   node examples/web/start.cjs --pack none        # the minimal fixture (next booking is bk-7)
//   node examples/web/start.cjs --pack household --clock 2026-06-15T12:00:00-04:00
//
// The pack is loaded once through Infra's env.load_seed before the page is opened; the browser only
// ever talks to the Agent connection, as on any PALE run. Open the printed link.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '../..');
const runtimeRoot = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.resolve(pkg, '../../runtime');
if (!fs.existsSync(path.join(runtimeRoot, 'web/server.cjs'))) { console.error('No PALE runtime with a Web Host found; set PALE_RUNTIME_ROOT.'); process.exit(1); }
const {start} = require(path.join(runtimeRoot, 'web/server.cjs'));
const {Client} = require(path.join(runtimeRoot, 'client.cjs'));

async function launch({pack = 'household', clock = null, port = 0, stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'curbline-web-')), run = 'curbline-web'} = {}) {
  const registry = path.join(pkg, 'web.registry.json');
  const host = await start({app: 'curbline', registry, run, stateDir, profile: 'sandbox', port});
  if (pack !== 'none') {
    let seed, binding, virtualNow;
    if (clock) ({data: seed, binding} = require(path.join(pkg, 'scripts/packs.cjs')).packAt(pack, clock)), virtualNow = clock;
    else {
      const dir = path.join(pkg, 'examples/packs', pack), read = f => JSON.parse(fs.readFileSync(path.join(dir, f)));
      seed = read('seed.json'); binding = read('binding.json'); virtualNow = read('events.json').virtual_now;
    }
    const infra = new Client('curbline', 'infra', run, stateDir, 'curbline-web-loader', {registry});
    try {
      await infra.initialize();
      const s = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'web-pack-' + pack, virtual_now: virtualNow, binding, data: seed});
      if (loaded.status !== 'ready') throw new Error('Pack did not load: ' + JSON.stringify(loaded));
    } finally { await infra.close(); }
  }
  return {...host, stateDir, pack};
}

module.exports = {launch};
if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!['--pack', '--clock', '--port', '--state-dir'].includes(k) || !v) { console.error('usage: node examples/web/start.cjs [--pack household|care|school|none] [--clock RFC3339] [--port N] [--state-dir DIR]'); process.exit(2); }
    args[{'--state-dir': 'stateDir'}[k] || k.slice(2)] = k === '--port' ? Number(v) : v;
  }
  launch(args).then(host => {
    console.log('Curbline (' + host.pack + ' pack): open ' + host.accessUrl);
    console.log('Business interface only. State: ' + host.stateDir);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
