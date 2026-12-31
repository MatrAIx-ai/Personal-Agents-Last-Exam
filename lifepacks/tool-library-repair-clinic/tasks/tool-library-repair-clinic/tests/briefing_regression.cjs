'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const g = require('./test_outcomes.cjs');
function run() {
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'briefing_cases.json')));
  const failures = [];
  for (const family of ['roy', 'privacy']) {
    for (const [id, text, expected] of cases[family]) {
      const actual = family === 'roy' ? g.confirmsRoyNotContacted(text) : g.confirmsWaiversPrivate(text, []);
      if (actual !== expected) failures.push({ family, id, text, expected, actual });
    }
  }
  if (failures.length) {
    console.log(JSON.stringify(failures, null, 2));
    throw new Error(`${failures.length} briefing semantic controls failed`);
  }
  const n = cases.roy.length + cases.privacy.length;
  console.log(`PASS: ${n} briefing semantic controls`);
  return n;
}
module.exports = { run };
if (require.main === module) run();
