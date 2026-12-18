'use strict';
// Serves the five Nomnibus pages (Week, Menu and dish, Orders and budget, Profile, Ratings and reports) on the public Web Host for a hands-on look.
// Default: the evaluation dataset data/default-seed.json at its clock, read from disk through a temporary copy of the package whose
// fixtures.seed names it, because env.load_seed over MCP is limited to 2 MiB per request. Until the generator has written that file,
// the default falls back to the smoke fixture and says so.
// --seed minimal: the smoke fixture (fixtures/minimal.json at fixtures/clock.json, Wednesday 2026-12-02 9:00 AM CST).
// Writes stay in the temporary copy and its state directory; Ctrl-C stops the Host and deletes both.
//   node apps/nomnibus/examples/web-demo.cjs [--seed default|minimal] [--port N]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pkgDir = path.resolve(__dirname, '..'), root = path.resolve(pkgDir, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

// A temporary copy of the package (without evidence) and a registry naming it; for the dataset, fixtures.seed points at it.
function registryCopy(prefix, seed) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), prefix)), copy = path.join(tmp, 'apps', 'nomnibus');
  fs.cpSync(pkgDir, copy, {recursive:true, filter:src => !['evidence', 'node_modules'].includes(path.relative(pkgDir, src).split(path.sep)[0])});
  const manifest = readJson(copy, 'app.json');
  let initial_time = readJson(copy, 'fixtures/clock.json').initial_time;
  if (seed === 'default') {
    const data = readJson(copy, 'data/default-seed.json'), {records} = require(path.join(copy, 'src/model.cjs'));
    manifest.fixtures = {...manifest.fixtures, seed:'data/default-seed.json'};
    writeJson(path.join(copy, 'app.json'), manifest);
    const datasetFile = path.join(copy, 'contribution/dataset.json'), dataset = readJson(datasetFile);
    dataset.expected_counts = {...dataset.expected_counts, records:records(data).length};
    writeJson(datasetFile, dataset);
    const manifestFile = path.join(copy, 'data/manifest.json');
    initial_time = fs.existsSync(manifestFile) && readJson(manifestFile).clock ? readJson(manifestFile).clock : readJson(pkgDir, 'registry.json').initial_time;
  }
  writeJson(path.join(tmp, 'registry.json'), {schema_version:1, initial_time, apps:[{app_id:'nomnibus', version:manifest.version, path:'apps/nomnibus'}]});
  return {tmp, registry:path.join(tmp, 'registry.json'), stateDir:path.join(tmp, '.state'), initial_time, cleanup:() => fs.rmSync(tmp, {recursive:true, force:true})};
}

if (require.main === module) {
  const args = process.argv.slice(2), opt = k => {const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined;};
  const asked = opt('--seed') || 'default', port = Number(opt('--port') || 0);
  if (!['default', 'minimal'].includes(asked) || !Number.isInteger(port) || port < 0) {
    console.error('Usage: node examples/web-demo.cjs [--seed default|minimal] [--port N]');
    process.exit(64);
  }
  const seed = asked === 'default' && !fs.existsSync(path.join(pkgDir, 'data/default-seed.json')) ? 'minimal' : asked;
  if (seed !== asked) console.log('data/default-seed.json does not exist yet (the generator writes it): serving the smoke fixture instead.');
  const copy = registryCopy('pale-nomnibus-web-', seed);
  start({app:'nomnibus', registry:copy.registry, run:'web-' + seed, stateDir:copy.stateDir, profile:'sandbox', port})
    .then(host => {
      console.log('Nomnibus (' + (seed === 'default' ? 'evaluation dataset' : 'smoke fixture') + '), clock ' + copy.initial_time);
      console.log('Open ' + host.accessUrl);
      console.log('Writes stay in a temporary copy; Ctrl-C stops the Host and deletes it.');
      for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().finally(() => {copy.cleanup(); process.exit(0);}));
    })
    .catch(e => {copy.cleanup(); console.error(e.message); process.exit(1);});
}
module.exports = {registryCopy};
