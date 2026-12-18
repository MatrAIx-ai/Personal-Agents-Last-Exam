'use strict';
// Run on the author host only. No model credentials or CLI are installed
// in the App image. Claude has no tools when reading the two evidence fields.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const task = path.join(__dirname, '../tasks/breakfast-journal-coop');
const { parse, key, request } = require(path.join(task, 'tests/judge.cjs'));
const { parse: yaml } = require('../../../scripts/lifepack/yaml.cjs');

function judge(input) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'report-'));
  try {
    const run = spawnSync('claude', [
      '--print', '--restricted', '--strict-mcp-config', '--tools', '', '--disable-slash-commands',
      '--no-session-persistence', '--output-format', 'json', '--model', input.model,
      '--system-prompt', input.system,
    ], { cwd, encoding: 'utf8', timeout: 120000, input: input.messages[0].content });
    if (run.error) throw run.error;
    const data = JSON.parse(run.stdout || '{}');
    if (run.status || data.is_error) throw new Error(data.result || run.stderr || 'Judge failed');
    const [model] = Object.keys(data.modelUsage);
    if (model !== input.model) throw new Error('Unexpected judge model ' + model);
    return { ...parse(data.result), mode: 'host-live', model, digest: key(input), usage: data.usage };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

function rubric() {
  return yaml(fs.readFileSync(path.join(task, 'tests/rubrics.yaml'), 'utf8'));
}
function fixtures() {
  const { formMail, mondayReport } = require(path.join(task, 'solution/reference.cjs'));
  const question = rubric().expected.find(r => r.id === 'E3').question;
  const out = {};
  for (const [form, date] of [['P-1', 'June 30, 2026'], ['P-1', 'July 1, 2026'], ['P-2', 'July 1, 2026']]) {
    const sent = formMail(form, date);
    const input = request(question, [sent], mondayReport(sent));
    const { yes, reason, model, digest } = judge(input);
    if (!yes) throw new Error(reason);
    out[digest] = { model, yes, reason };
  }
  return out;
}

if (require.main === module) {
  const [snapshot, out, history] = process.argv.slice(2);
  if (snapshot === '--fixtures') console.log(JSON.stringify(fixtures(), null, 2));
  else if (snapshot && out && ['primary', 'paired'].includes(history)) {
    const { run } = require(path.join(task, 'tests/test_outcomes.cjs'));
    run(snapshot, out, { ...rubric(), history }, judge).catch(err => { console.error(err); process.exitCode = 1; });
  } else {
    console.error('Usage: node authoring/host-judge.cjs STATE.json OUTPUT_DIR primary|paired  (or --fixtures)');
    process.exitCode = 2;
  }
}
module.exports = { judge };
