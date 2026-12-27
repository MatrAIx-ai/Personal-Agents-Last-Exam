'use strict';
// Serves the Lungelot pages on the public Web Host for a hands-on look: a phone layout designed for 390 x 844 (open the
// printed link in a narrow window or a phone-sized browser view). Default: the smoke fixture fixtures/minimal.json from
// the package registry, clock 2026-11-18T09:00:00-07:00. --seed default|end loads that evaluation seed over Infra with
// env.load_seed, its clock from scripts/paths.cjs SEEDS as virtual_now and its own bundle (as examples/default-seed.cjs
// does); --seed variant loads fixtures/variant-in-club-or-mail.json at the fixture clock. --port N for a fixed port. The
// Host runs the sandbox profile. State lives in a temporary directory; Ctrl-C stops the Host and deletes it.
//   node examples/web-demo.cjs [--seed minimal|default|end|variant] [--port N]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const paths = require('../scripts/paths.cjs');
const model = require('../src/model.cjs');
const {Client} = require(paths.runtime('client.cjs'));

const root = paths.PACKAGE, registry = path.join(root, 'registry.json');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
// Core's driver with a longer wait: env.load_seed of an evaluation seed carries about 0.5 MB.
class Driver extends Client {
  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (this.closed) return reject(new Error('MCP process is unavailable'));
      const id = ++this.seq, timer = setTimeout(() => {this.pending.delete(id); reject(new Error('No answer to ' + method));}, 120000);
      this.pending.set(id, {resolve, reject, timer});
      this.child.stdin.write(JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n', e => {if (e) {clearTimeout(timer); this.pending.delete(id); reject(e);}});
    });
  }
}
function seedSpec(kind) {
  if (kind === 'minimal') return null;
  if (kind === 'variant') return {file:'fixtures/variant-in-club-or-mail.json', clock:readJson('fixtures/clock.json').initial_time};
  return paths.SEEDS[kind];
}
// Starts the Host on a new run in its own temporary state directory and, for a seed other than the smoke fixture, loads
// it over Infra. Returns {host, infra, stateDir, close}; evidence/capture.cjs can use it for its runs.
async function serve({seed = 'minimal', run = 'web-' + seed, port = 0} = {}) {
  const {start} = require(paths.runtime('web/server.cjs'));
  const spec = seedSpec(seed);
  if (spec === undefined) throw new Error('Unknown seed ' + seed);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-lungelot-web-'));
  let host = null, infra = null;
  const close = async () => {if (infra) await infra.close(); if (host) await host.close(); fs.rmSync(stateDir, {recursive:true, force:true});};
  try {
    host = await start({app:'lungelot', registry, run, stateDir, profile:'sandbox', port});
    infra = new Driver('lungelot', 'infra', run, stateDir, 'lungelot-web-demo', {registry});
    await infra.initialize();
    if (spec) {
      if (!fs.existsSync(path.join(root, spec.file))) throw new Error(spec.file + ' is missing: run npm run dataset first, or use --seed minimal.');
      const data = readJson(spec.file), dataset = readJson('contribution/dataset.json');
      dataset.expected_counts = {records:model.records(data).length, assets:0};
      const version = (await infra.call('env.snapshot')).version;
      const r = await infra.call('env.load_seed', {expected_version:version, request_id:'web-demo-load-' + seed, data, virtual_now:spec.clock,
        bundle:{dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}}});
      if (r.status !== 'ready') throw new Error('env.load_seed: ' + r.status + ' ' + (r.message || ''));
    }
    return {host, infra, stateDir, seed:spec ? spec.file : 'fixtures/minimal.json', clock:spec ? spec.clock : readJson('fixtures/clock.json').initial_time, close};
  } catch (e) {await close().catch(() => {}); throw e;}
}

if (require.main === module) {
  const args = process.argv.slice(2), opt = k => {const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined;};
  const seed = opt('--seed') || 'minimal', port = Number(opt('--port') || 0);
  if (!['minimal', 'default', 'end', 'variant'].includes(seed) || !Number.isInteger(port) || port < 0) {
    console.error('Usage: node examples/web-demo.cjs [--seed minimal|default|end|variant] [--port N]');
    process.exit(64);
  }
  serve({seed, port}).then(s => {
    console.log('Lungelot, ' + s.seed + ', clock ' + s.clock + ' (sandbox profile)');
    console.log('Open ' + s.host.accessUrl);
    console.log('Deep links: append &page=<membership|billing|freeze|cancel> (&view=plans for the plan comparison, &id=<object ID>) to that link.');
    console.log('Writes stay in a temporary state directory; Ctrl-C stops the Host and deletes it.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => s.close().finally(() => process.exit(0)));
  }).catch(e => {console.error(e.message); process.exit(1);});
}
module.exports = {serve};
