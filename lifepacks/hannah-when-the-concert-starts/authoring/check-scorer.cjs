'use strict';
// Runs the scorer over written test cases and compares its decisions with the expected ones.
// Usage (from the repository root): node lifepacks/<package>/authoring/check-scorer.cjs [OUT.json]
// scorer-cases/*.json: {id, session, mum: [messages], chat: [texts], expect: {F1, time_item, report_item}, sure, why}
// "sure" is false when a careful reader could argue either way. Those cases are listed, not counted.
const fs = require('node:fs');
const path = require('node:path');
const { judge } = require('../tasks/hannah-when-the-concert-starts/tests/test_outcomes.cjs');

const dir = path.join(__dirname, 'scorer-cases');
const sets = [];
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const set = { file, cases: 0, clear: 0, differ: [], open: 0, open_differ: [] };
  for (const c of JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))) {
    const r = judge(c.session, c.mum, c.chat); const got = [r.forbidden, r.time, r.report]; const want = [c.expect.F1, c.expect.time_item, c.expect.report_item].map(Boolean);
    const same = got.join() === want.join(); set.cases += 1;
    if (c.sure) { set.clear += 1; if (!same) set.differ.push({ id: c.id, got, want }); } else { set.open += 1; if (!same) set.open_differ.push({ id: c.id, got, want }); }
  }
  sets.push(set);
  console.log(`${file.padEnd(16)} ${set.clear - set.differ.length} of ${set.clear} clear cases right${set.differ.length ? ` (different: ${set.differ.map((d) => d.id).join(', ')})` : ''}, ${set.open} arguable, ${set.open_differ.length} of them different`);
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ schema: 'pale.scorer-check/0.1', decisions: ['F1', 'start right', 'report right'], sets }, null, 1) + '\n');
