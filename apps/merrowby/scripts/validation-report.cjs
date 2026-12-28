'use strict';
// Runs every package script and the public verifier, and writes the validation
// report with exact versions, commands, exit codes and test counts to
// evidence/reports/validation.json and validation.md. Run from the public
// checkout: node scripts/validation-report.cjs
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const version = file => { try { return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).version; } catch { return null; } };
const playwright = (() => { try { return require(require.resolve('playwright/package.json', {paths:[root, ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)]})).version; } catch { return null; } })();

const PACKAGE = ['test', 'example', 'contracts:check', 'fixture:check', 'notices:check', 'dataset:check', 'test:runtime', 'test:mail', 'test:files', 'test:evaluation',
  'test:web', 'test:browser'];
const steps = [...PACKAGE.map(script => ({cwd:'apps/merrowby', command:'npm run ' + script, args:['run', script]})),
  {cwd:'.', command:'npm run contracts:check', args:['run', 'contracts:check']},
  {cwd:'.', command:'npm run app:verify -- --app apps/merrowby --output .artifacts/merrowby-verify.json',
    args:['run', 'app:verify', '--', '--app', 'apps/merrowby', '--output', '.artifacts/merrowby-verify.json']}];

const results = [];
for (const step of steps) {
  const started = Date.now();
  const out = spawnSync('npm', step.args, {cwd:path.join(root, step.cwd), encoding:'utf8', env:process.env, maxBuffer:64 * 1024 * 1024});
  const text = (out.stdout || '') + (out.stderr || '');
  const count = key => { const m = text.match(new RegExp('ℹ ' + key + ' (\\d+)')); return m ? Number(m[1]) : null; };
  let verify = null;
  if (step.command.includes('app:verify')) {
    try {
      const report = JSON.parse(fs.readFileSync(path.join(root, '.artifacts/merrowby-verify.json'), 'utf8'));
      verify = {passed:report.passed, checks:report.checks?.length ?? null, failed_checks:(report.checks || []).filter(c => c.status !== 'passed').map(c => c.name),
        stages:(report.stages || []).map(s => ({name:s.name, status:s.status}))};
    } catch { verify = null; }
  }
  results.push({cwd:step.cwd, command:step.command, exit_code:out.status, seconds:Math.round((Date.now() - started) / 100) / 10,
    tests:count('tests'), passed:count('pass'), failed:count('fail'), skipped:count('skipped'), verify,
    tail:text.trim().split('\n').slice(-3).map(line => line.replaceAll(root + path.sep, '').replaceAll(root, '.'))});
  console.log((out.status === 0 ? 'passed ' : 'FAILED ') + step.cwd + ': ' + step.command);
}

const report = {schema:'merrowby.validation.v1', merrowby:version('apps/merrowby/app.json'), runtime:version('runtime/package.json'),
  core_api:JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8')).core_api_version, mail:version('examples/apps/mail/app.json'),
  files:version('apps/files/app.json'), calendar:version('examples/apps/calendar/app.json'), node:process.version, playwright,
  platform:process.platform, results};
fs.mkdirSync(path.join(app, 'evidence/reports'), {recursive:true});
fs.writeFileSync(path.join(app, 'evidence/reports/validation.json'), JSON.stringify(report, null, 2) + '\n');
const rows = results.map(r => `| \`${r.command}\` | ${r.cwd} | ${r.exit_code === 0 ? 'passed' : 'failed (exit ' + r.exit_code + ')'} | ` +
  `${r.tests === null ? (r.verify ? (r.verify.passed ? 'all ' + r.verify.checks + ' checks passed' : 'failed: ' + r.verify.failed_checks.join(', ')) : '') : r.passed + ' of ' + r.tests + ' passed' + (r.skipped ? ', ' + r.skipped + ' skipped' : '')} |`);
fs.writeFileSync(path.join(app, 'evidence/reports/validation.md'), `# Merrowby validation report

Written by \`node scripts/validation-report.cjs\` from the public checkout. Versions: Merrowby ${report.merrowby}, public runtime ${report.runtime},
Core API ${report.core_api}, Mail ${report.mail}, Files ${report.files}, Calendar ${report.calendar} (used only through Agent tools, so no Calendar code
runs here), Node.js ${report.node}, Playwright ${report.playwright ?? 'not found'}, platform ${report.platform}.

| Command | Directory | Result | Tests or checks |
| :--- | :--- | :--- | :--- |
${rows.join('\n')}

The machine-readable copy, with the last lines of each command's output, is \`validation.json\` beside this file. \`npm run test:browser\` needs the
repository's pinned Playwright and Chromium (\`npm ci\` and \`npx playwright install chromium\` at the repository root).
`);
process.exitCode = results.every(r => r.exit_code === 0) ? 0 : 1;
