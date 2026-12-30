#!/usr/bin/env node
'use strict';
// Check mode for the recorded workflow evidence: rerun a workflow into a scratch directory and compare the
// result with the committed files under evidence/, ignoring wall-clock fields.
//
//   node scripts/check-evidence.cjs mail          evidence/mail-workflow/         (npm run evidence:mail:check)
//   node scripts/check-evidence.cjs connections   evidence/connections-workflow/  (npm run evidence:connections:check)
//
// Ignored: versions.node (the Node.js version of the run), generated_at everywhere, and the router's and Mail's wall-clock stamps (committed_at, wall_time,
// processed_at, received_at) wherever they are not part of a Mail record. Inside a Mail record, received_at is
// the virtual clock and is compared. Everything else, including notice IDs, event IDs, hashes and the list of
// checks, must be equal. The scratch directory is created under the system temporary directory (TMPDIR).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const WORKFLOWS = {
  mail: {script: '../examples/mail-workflow/run.cjs', committed: 'evidence/mail-workflow'},
  connections: {script: '../examples/connections-workflow/run.cjs', committed: 'evidence/connections-workflow'}
};
const WALL_CLOCK = new Set(['generated_at', 'committed_at', 'wall_time', 'processed_at', 'received_at']);
const VIRTUAL_INSIDE = ['mail_record', 'mail_records_for_notice', 'mail_get'];

function diff(a, b, at, out) {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || (a === null) !== (b === null)) return void out.push(at);
  if (a && typeof a === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (key === 'node' && at.endsWith('/versions')) continue;
      if (WALL_CLOCK.has(key) && !(key === 'received_at' && VIRTUAL_INSIDE.some(name => at.includes('/' + name)))) continue;
      diff(a[key], b[key], at + '/' + key, out);
    }
    return;
  }
  if (a !== b) out.push(at);
}

async function main() {
  const name = process.argv[2], workflow = WORKFLOWS[name];
  if (!workflow) { console.error('Usage: node scripts/check-evidence.cjs ' + Object.keys(WORKFLOWS).join('|')); process.exitCode = 2; return; }
  const committed = path.resolve(__dirname, '..', workflow.committed), scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vouchfile-evidence-check-'));
  try {
    await require(workflow.script).run({evidenceDir: scratch});
    const fresh = fs.readdirSync(scratch).sort(), stored = fs.existsSync(committed) ? fs.readdirSync(committed).sort() : [];
    const problems = [];
    for (const file of new Set([...fresh, ...stored])) {
      if (!fresh.includes(file)) { problems.push(file + ': committed, but not produced by the workflow'); continue; }
      if (!stored.includes(file)) { problems.push(file + ': produced by the workflow, but not committed'); continue; }
      const out = [];
      diff(JSON.parse(fs.readFileSync(path.join(committed, file), 'utf8')), JSON.parse(fs.readFileSync(path.join(scratch, file), 'utf8')), '', out);
      if (out.length) problems.push(file + ': differs at ' + out.slice(0, 8).join(', ') + (out.length > 8 ? ' and ' + (out.length - 8) + ' more' : ''));
    }
    if (problems.length) { console.error(problems.join('\n')); console.error('Evidence check FAILED: ' + workflow.committed + ' differs from a fresh run. Rewrite it with npm run evidence:' + name + '.'); process.exitCode = 1; return; }
    console.log('Evidence check passed: ' + fresh.length + ' files in ' + workflow.committed + ' equal a fresh run of the workflow, ignoring wall-clock fields.');
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
