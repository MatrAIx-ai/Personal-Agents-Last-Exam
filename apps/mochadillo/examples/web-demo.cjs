'use strict';
// Serves the Mochadillo pages on the public Web Host for a hands-on look: a phone layout designed for 390 x 844 (open the
// printed link in a narrow window or a phone-sized browser view) with the tabs Menu, Cart, Orders, Rewards and Cards.
// Default: the smoke fixture (fixtures/minimal.json) through the package registry apps/mochadillo/registry.json, clock
// 2026-12-03T07:40:00-07:00. --seed default: the evaluation dataset data/default-seed.json, read from disk through a
// temporary registry copy whose app.json names it as the seed (env.load_seed over MCP is limited to 2 MiB).
// --port N for a fixed port. State lives in a temporary directory; Ctrl-C stops the Host and deletes it.
// evidence/capture.cjs uses registryCopy for its read-only run on the evaluation dataset.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const pkgDir = path.resolve(__dirname, '..');

const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf8'));
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// A registry for the Host in a new temporary directory (which also holds the state). 'minimal': the package registry
// itself. 'default': a copy of the package (without evidence/ and node_modules) whose app.json names
// data/default-seed.json as the seed and whose dataset.json counts that seed's records. The seed is read once, and read
// again if it does not parse (a regeneration in progress). Returns {tmp, registry, seed, initial_time, cleanup} and, for
// the default seed, its records, bytes and sha256.
function registryCopy(kind, prefix = 'pale-mochadillo-web-') {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), prefix)), cleanup = () => fs.rmSync(tmp, {recursive:true, force:true});
  const initial_time = readJson(pkgDir, 'fixtures/clock.json').initial_time;
  if (kind === 'minimal') return {tmp, registry:path.join(pkgDir, 'registry.json'), seed:'fixtures/minimal.json', initial_time, cleanup};
  try {
    const source = path.join(pkgDir, 'data/default-seed.json');
    if (!fs.existsSync(source)) throw new Error('data/default-seed.json is missing: run scripts/generate-dataset.cjs first, or use --seed minimal.');
    let bytes, data;
    for (let attempt = 1; ; attempt++) {
      bytes = fs.readFileSync(source);
      try {data = JSON.parse(bytes); break;} catch (e) {if (attempt === 3) throw new Error('data/default-seed.json does not parse: ' + e.message); pause(2000);}
    }
    const copy = path.join(tmp, 'apps/mochadillo');
    fs.cpSync(pkgDir, copy, {recursive:true, filter:src => !['evidence', 'node_modules'].includes(path.relative(pkgDir, src).split(path.sep)[0])});
    fs.writeFileSync(path.join(copy, 'data/default-seed.json'), bytes);
    const manifest = readJson(copy, 'app.json'), dataset = readJson(copy, 'contribution/dataset.json'), records = require(path.join(copy, 'src/model.cjs')).records(data).length;
    manifest.fixtures = {...manifest.fixtures, seed:'data/default-seed.json'};
    dataset.expected_counts = {...dataset.expected_counts, records};
    writeJson(path.join(copy, 'app.json'), manifest);
    writeJson(path.join(copy, 'contribution/dataset.json'), dataset);
    const registry = path.join(tmp, 'registry.json');
    writeJson(registry, {schema_version:1, initial_time, apps:[{app_id:'mochadillo', version:manifest.version, path:'apps/mochadillo'}]});
    return {tmp, registry, seed:'data/default-seed.json', initial_time, records, bytes:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex'), cleanup};
  } catch (e) {cleanup(); throw e;}
}

if (require.main === module) {
  const {start} = require(require('../scripts/paths.cjs').runtime('web/server.cjs'));
  const args = process.argv.slice(2), opt = k => {const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined;};
  const seedKind = opt('--seed') || 'minimal', port = Number(opt('--port') || 0);
  if (!['minimal', 'default'].includes(seedKind) || !Number.isInteger(port) || port < 0) {
    console.error('Usage: node examples/web-demo.cjs [--seed minimal|default] [--port N]');
    process.exit(64);
  }
  let chosen;
  try {chosen = registryCopy(seedKind);} catch (e) {console.error(e.message); process.exit(1);}
  start({app:'mochadillo', registry:chosen.registry, run:'web-' + seedKind, stateDir:path.join(chosen.tmp, '.state'), profile:'sandbox', port})
    .then(host => {
      console.log('Mochadillo, ' + (seedKind === 'default' ? 'evaluation dataset ' + chosen.seed + ' (' + chosen.records + ' records)' : 'smoke fixture ' + chosen.seed) + ', clock ' + chosen.initial_time);
      console.log('Open ' + host.accessUrl);
      console.log('Deep links: append &page=<menu|item|cart|order|offers|gift_cards|history>&id=<object ID> to that link, e.g. &page=order&id=ord-0418.');
      console.log('Writes stay in a temporary state directory; Ctrl-C stops the Host and deletes it.');
      for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().finally(() => {chosen.cleanup(); process.exit(0);}));
    })
    .catch(e => {chosen.cleanup(); console.error(e.message); process.exit(1);});
}
module.exports = {registryCopy};
