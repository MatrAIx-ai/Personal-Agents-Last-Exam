#!/usr/bin/env node
'use strict';
// Rewrites the results of the example scenes in tests/fixtures/examples/ with what the operations
// return on the page-state seed (tests/harness.cjs, playScene).
// Usage, in this folder: node tools/refresh-examples.cjs [scene-name ...]
const fs = require('node:fs');
const path = require('node:path');
const {playScene} = require('../tests/harness.cjs');

const dir = path.resolve(__dirname, '../tests/fixtures/examples');
const wanted = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
const unknown = wanted.filter(name => !files.includes(name + '.json'));
if (unknown.length) {
  console.error('No such scene: ' + unknown.join(', '));
  process.exitCode = 1;
} else {
  for (const file of files) {
    const name = file.slice(0, -'.json'.length);
    if (wanted.length && !wanted.includes(name)) continue;
    const scene = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    playScene(scene).forEach((result, i) => { scene.calls[i].result = result; });
    fs.writeFileSync(path.join(dir, file), JSON.stringify(scene, null, 2) + '\n');
    console.log(name + ': ' + scene.calls.length + ' results refreshed');
  }
}
