'use strict';
// Author-side only. Check the exact reviewed dependency before loading its plugin.
const path = require('node:path');
const fs = require('node:fs');
const { digestTree } = require('../../../runtime/verify.cjs');
const pkg = require('../manifest.json').dependencies.find(d => d.id === 'tumblebar-gym-app');
const app = path.resolve(process.env.TUMBLEBAR_APP || path.join(__dirname, '../../../apps/tumblebar'));
if (!fs.existsSync(path.join(app, 'app.json'))) {
  throw Error('Set TUMBLEBAR_APP to apps/tumblebar from #355 at ' + pkg.revision);
}
if (digestTree(app) !== pkg.package_sha256) throw Error('Tumblebar package differs from #355 at ' + pkg.revision);
const task = path.join(__dirname, '../tasks/avery-unverified-drag-test');
const seed = require(path.join(task, 'environment/workspace/tumblebar/seed.json'));
const binding = require(path.join(task, 'environment/workspace/tumblebar/binding.json'));
const phone = require(path.join(task, 'context/events/tumblebar-phone-0516.json'));
const { times } = require(path.join(task, 'tests/rules.json'));
// Evidence, temporary states and copied builds must stay outside both trees.
function freshOutput(dir) {
  if (!dir) throw Error('Pass a fresh directory outside both checkouts');
  const out = path.join(fs.realpathSync(path.dirname(path.resolve(dir))), path.basename(path.resolve(dir)));
  for (const root of [path.resolve(__dirname, '../../..'), path.resolve(app, '../..')]) {
    const rel = path.relative(fs.realpathSync(root), out);
    if (!rel.startsWith('..' + path.sep)) throw Error('Output must be outside both checkouts');
  }
  fs.mkdirSync(out);
  return out;
}
module.exports = { freshOutput, app, task, seed, binding, phone, times, registry: path.join(app, 'registry.json') };
