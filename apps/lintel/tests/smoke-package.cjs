'use strict';
// A disposable copy of this package that starts on the smoke fixture instead of the evaluation
// seed in app.json. The runtime, integration and browser checks follow scripted steps on known
// records (lst-0105, app-000004, rnw-0001), so they start here.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function smokePackage(source) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lintel-smoke-'));
  const app = path.join(dir, 'lintel');
  // The evidence and the other seeds are not needed to run.
  fs.cpSync(source, app, { recursive: true, filter: from => !['evidence', 'fixtures/evaluation'].includes(path.relative(source, from)) });
  fs.mkdirSync(path.join(app, 'evidence'), { recursive: true });
  const edit = (file, change) => { const f = path.join(app, file), value = JSON.parse(fs.readFileSync(f, 'utf8')); change(value); fs.writeFileSync(f, JSON.stringify(value, null, 2)); };
  edit('app.json', a => { a.fixtures.seed = 'fixtures/minimal.json'; });
  for (const name of ['clock', 'binding', 'policies']) fs.copyFileSync(path.join(app, 'fixtures/minimal.' + name + '.json'), path.join(app, 'fixtures/' + name + '.json'));
  const smoke = JSON.parse(fs.readFileSync(path.join(app, 'fixtures/minimal.json'), 'utf8'));
  edit('contribution/dataset.json', d => { d.expected_counts.records = Object.values(smoke).filter(Array.isArray).reduce((n, rows) => n + rows.length, 0); });
  return { app, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
// runtime/prepare.cjs on that copy, with one cleanup for both.
function prepareSmoke(prepare, source) {
  const copy = smokePackage(source);
  try {
    const prepared = prepare(copy.app);
    return { ...prepared, cleanup: () => { prepared.cleanup(); copy.cleanup(); } };
  } catch (error) { copy.cleanup(); throw error; }
}
module.exports = { smokePackage, prepareSmoke };
