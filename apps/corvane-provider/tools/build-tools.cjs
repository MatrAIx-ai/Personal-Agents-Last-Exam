#!/usr/bin/env node
'use strict';
// Writes tools.json and schemas/events.schema.json from src/contract.cjs, the only place the
// interface is edited. With --check it writes nothing and exits 1 when a file is out of date;
// the business tests run the same comparison.
const fs = require('node:fs');
const path = require('node:path');
const contract = require('../src/contract.cjs');

const root = path.resolve(__dirname, '..');

/** The generated files: [{file, text}], file relative to the package. */
function outputs() {
  return [
    ['tools.json', contract.buildTools()],
    ['schemas/events.schema.json', contract.buildEventsSchema()]
  ].map(([file, value]) => ({file, text: JSON.stringify(value, null, 2) + '\n'}));
}

/** The generated files that are missing or differ from the contract. */
function drift() {
  return outputs().filter(o => {
    const f = path.join(root, o.file);
    return !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== o.text;
  }).map(o => o.file);
}

function write() {
  for (const o of outputs()) fs.writeFileSync(path.join(root, o.file), o.text);
}

module.exports = {outputs, drift, write};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const files = drift();
    if (files.length) {
      console.error('Out of date; run node tools/build-tools.cjs: ' + files.join(', '));
      process.exitCode = 1;
    } else console.log('tools.json and schemas/events.schema.json match src/contract.cjs.');
  } else {
    write();
    console.log('Wrote tools.json and schemas/events.schema.json.');
  }
}
