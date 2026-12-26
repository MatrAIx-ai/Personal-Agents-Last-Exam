'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { assemble } = require('../standin/assemble.cjs');
const repo = path.resolve(__dirname,'../../..');
function registry() {
  const parent = path.join(repo,'.artifacts');
  fs.mkdirSync(parent,{ recursive: true });
  const root = fs.mkdtempSync(path.join(parent,'grocery-'));
  const manifest = require(path.join(repo,'apps.registry.json'));
  const apps = manifest.apps.filter(a => ['messages','notes','mail','calendar'].includes(a.app_id));
  fs.writeFileSync(path.join(root,'apps.registry.json'),JSON.stringify({ ...manifest, apps }));
  for (const file of ['LICENSE',...apps.map(a => a.path)]) {
    fs.cpSync(path.join(repo,file),path.join(root,file),{ recursive: true });
  }
  assemble(root,path.resolve(__dirname,'../tasks/dinner-for-eight/environment/workspace/freshcart'));
  return { root, close: () => fs.rmSync(root,{ recursive: true, force: true }) };
}
module.exports = { registry };
