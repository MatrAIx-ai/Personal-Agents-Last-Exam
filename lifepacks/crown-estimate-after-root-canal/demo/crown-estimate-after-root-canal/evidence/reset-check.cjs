#!/usr/bin/env node
'use strict';
// Compares the state that saved runs started from: every App must begin from the same data and resources, whatever other runs wrote.
//   node reset-check.cjs LABEL=path/to/state.json LABEL=path/to/state.json ... [--out FILE]
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const canonical = (v) => Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v) ?? 'null';
const sha = (v) => crypto.createHash('sha256').update(canonical(v)).digest('hex');
const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = at < 0 ? null : args.splice(at, 2)[1];
if (args.length < 2 || args.some((a) => !a.includes('='))) { console.error('Usage: reset-check.cjs LABEL=state.json LABEL=state.json ... [--out FILE]'); process.exit(2); }
const trials = args.map((arg) => {
  const i = arg.indexOf('=');
  const {apps} = JSON.parse(fs.readFileSync(arg.slice(i + 1), 'utf8'));
  return {trial: arg.slice(0, i), apps: Object.fromEntries(Object.entries(apps).map(([id, app]) => [id, {
    initial_data_sha256: sha(app.initial_data), initial_resources_sha256: sha(app.initial_resources), final_data_sha256: sha(app.data), changed: sha(app.initial_data) !== sha(app.data)}]))};
});
const initial = trials.map((t) => sha(Object.entries(t.apps).map(([id, a]) => [id, a.initial_data_sha256, a.initial_resources_sha256])));
const report = {schema: 'crown-estimate.reset-check/1.0', distinct_initial_states: new Set(initial).size, same_start: new Set(initial).size === 1, trials};
const text = JSON.stringify(report, null, 2) + '\n';
if (out) fs.writeFileSync(path.resolve(out), text);
process.stdout.write(text);
process.exit(report.same_start ? 0 : 1);
