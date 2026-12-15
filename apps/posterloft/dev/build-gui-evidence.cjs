'use strict';
// Builds evidence/gui/ from the last run of tests/browser.cjs: copies its screenshots and report.json and
// writes README.md, the ordered index of every sequence with the action, the expected and the observed
// result of each step, the receipts and versions read back over MCP, and the checks. The index also puts
// each reference capture (evidence/gui/reference/, written by dev/layout-reference.py) beside the
// implemented page, with the layout score of the measured pairs (evidence/layout/layout-compare.txt) and
// the differences explained in evidence/gui/pairs.json.
//
//   node dev/build-gui-evidence.cjs            from .artifacts/posterloft (or PALE_WEB_REPORT_DIR)
//   node dev/build-gui-evidence.cjs --check    fails when README.md is not what the files in evidence/ give
const fs = require('node:fs');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const out = path.join(pkg, 'evidence/gui');
const check = process.argv.includes('--check');
const run = check ? out : path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/posterloft'));
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const cell = text => String(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

const report = read(path.join(run, 'report.json'));
for (const seq of report.sequences) { seq.steps ||= []; seq.mcp ||= []; }
if (!report.passed) throw new Error('The browser run did not pass; no evidence is written from a failed run.');
const pairs = read(path.join(out, 'pairs.json'));
const reference = fs.existsSync(path.join(out, 'reference/reference.json')) ? read(path.join(out, 'reference/reference.json')) : {pages: []};
const compare = fs.existsSync(path.join(pkg, 'evidence/layout/layout-compare.txt')) ? fs.readFileSync(path.join(pkg, 'evidence/layout/layout-compare.txt'), 'utf8') : '';
const scores = new Map([...compare.matchAll(/^(\S+)\s+(\d\.\d\d)\s+\(similarity/gm)].map(m => [m[1], m[2]]));
const verdict = (compare.match(/^average .*$/m) || [''])[0];

const steps = report.sequences.reduce((n, s) => n + s.steps.length, 0);
const lines = [];
const say = (...text) => lines.push(...text);
say('# Posterloft pages: browser evidence', '',
  'Written by `node apps/posterloft/dev/build-gui-evidence.cjs` from one run of `node apps/posterloft/tests/browser.cjs`. Do not edit it by hand: run the test, then the script.', '',
  '| | |', '| :--- | :--- |',
  `| Run finished | ${report.checked_at} |`,
  `| Result | Passed: ${report.checks} checks, ${steps} step screenshots in ${report.sequences.filter(s => s.steps.length).length} sequences. Failed requests: ${report.failed_requests.length}. Console errors: ${report.console_errors.length}${report.console_errors.length ? ' (the one answer that sequence s4 drops on purpose)' : ''}. |`,
  `| App | ${report.app}. The commit is the one that holds this file. Package digest \`${report.package_sha256}\`, which is the output of \`cd apps/posterloft && find . -type f -not -path './evidence/*' -not -path './node_modules/*' \\| LC_ALL=C sort \\| xargs sha256sum \\| sha256sum\`. |`,
  `| Host | ${report.host}, Core API ${report.core_api}, Node.js ${report.node}, ${report.platform} |`,
  `| Browser | ${report.browser}, headless, viewport ${report.viewport.width} × ${report.viewport.height} unless a sequence says otherwise, browser time zone ${report.browser_time_zone}, locale ja-JP |`,
  `| Account and data | ${report.account}. Every sequence starts from that fixture in a run of its own. |`,
  '| Screenshots | A step: the browser window after the step, at the top of the page or scrolled to the part the step is about; the status line stays at the top of the window. `pair-*.jpg` and the 390 px step: the whole page. JPEG. |',
  '| Test | Each sequence below is the `sequence(…)` block of the same name in [`tests/browser.cjs`](../../tests/browser.cjs); `report.json` in this folder is that run\'s own record. |', '');

say('## Reference pages and implemented pages', '',
  `Reference: the public conference site the proposal names, captured by \`dev/layout-reference.py\` at ${reference.viewport ? `${reference.viewport.width} × ${reference.viewport.height}` : 'the same viewport'} without signing in. The cookie notice is hidden and portrait photographs are blurred in the pictures; nothing else is changed. A reference is a workflow comparison: Posterloft does not copy the site's branding, colours or text.`, '',
  '| Pair | Reference page and state | Implemented page and state | Layout | Differences |', '| :--- | :--- | :--- | :--- | :--- |');
for (const pair of pairs) {
  const ref = reference.pages.find(p => p.name === pair.name);
  const mine = (report.pairs || []).find(p => p.name === pair.name);
  if (!mine) throw new Error(`The browser run has no picture for the pair ${pair.name}`);
  const left = pair.not_captured ? `N/A. ${pair.not_captured}`
    : `[\`reference/${ref.file}\`](reference/${ref.file}): ${ref.shows}. Source ${ref.source_url}, captured ${ref.captured_at}.`;
  const score = pair.not_captured ? 'N/A, no reference page to measure' : scores.has(pair.name) ? scores.get(pair.name) : 'not measured';
  say(`| \`${pair.name}\` | ${cell(left)} | [\`${mine.file}\`](${mine.file}): ${cell(pair.page)}. Address \`${mine.url}\`, sequence ${mine.sequence}. | ${score} | ${cell(pair.differences)} |`);
}
say('', verdict ? `Layout run over the measured pairs: ${verdict}. The measurements, the commands and the side-by-side report are in [\`../layout/\`](../layout/README.md).` : 'The layout comparison has not been run.', '');

for (const seq of report.sequences) {
  if (!seq.steps.length && !seq.checks.length) continue;
  say(`## ${seq.id === 'all' ? 'Across all sequences' : `Sequence ${seq.id}: ${seq.title}`}`, '');
  if (seq.run) say(`Host run \`${seq.run}\`, policy profile \`${seq.profile}\`, viewport ${seq.viewport.width} × ${seq.viewport.height}.`, '');
  if (seq.steps.length) {
    say('| # | Action | Expected | Observed | Screenshot |', '| ---: | :--- | :--- | :--- | :--- |');
    seq.steps.forEach((step, i) => say(`| ${i + 1} | ${cell(step.step)} | ${cell(step.expected)} | ${cell(step.observed)} | [\`${step.file}\`](${step.file}) |`));
    say('');
  }
  if (seq.mcp && seq.mcp.length) {
    say('Read back over a separate Agent MCP connection after each change (`activity.list`):', '',
      '| After | Receipt | Action | Version (epoch.revision) | Summary |', '| :--- | :--- | :--- | :--- | :--- |');
    for (const m of seq.mcp) say(`| ${cell(m.after)} | \`${m.receipt}\` | \`${m.action}\` | ${m.version.epoch}.${m.version.revision} | ${cell(m.summary)} |`);
    say('');
  }
  if (seq.calendar) {
    say(`What the real Calendar package answered and held after each import (${seq.calendar.package}; its own Agent connection for \`calendar.import_ics\`, its Infra snapshot for the events):`, '',
      '| Imported | Answer | Calendar event | UID | Sequence | Start | Place | Events Calendar holds |', '| :--- | :--- | :--- | :--- | ---: | :--- | :--- | ---: |');
    for (const m of seq.calendar.imports) say(`| ${cell(m.after)} | \`${m.status}\`${m.applied ? '' : ', nothing applied'} | ${m.event_id ? `\`${m.event_id}\`` : 'none'} | ${m.uid ? `\`${m.uid}\`` : ''} | ${m.sequence ?? ''} | ${m.start || ''} | ${cell(m.location || '')} | ${m.events} |`);
    say('');
  }
  say(`Checks that passed (${seq.checks.length}):`, '', ...seq.checks.map(name => `- ${name}`), '');
}
const text = lines.join('\n').replace(/\n+$/, '\n');

if (check) {
  if (fs.readFileSync(path.join(out, 'README.md'), 'utf8') !== text) { console.error('evidence/gui/README.md is not what report.json, pairs.json and the layout result give. Run dev/build-gui-evidence.cjs.'); process.exit(1); }
  const missing = [...report.sequences.flatMap(s => s.steps.map(x => x.file)), ...(report.pairs || []).map(p => p.file)].filter(file => !fs.existsSync(path.join(out, file)));
  if (missing.length) { console.error(`Missing screenshots: ${missing.join(', ')}`); process.exit(1); }
  console.log(`evidence/gui is in step: ${report.checks} checks, ${steps} step screenshots`);
} else {
  for (const name of fs.readdirSync(out)) if (/\.(jpg|png)$/.test(name) || name === 'report.json') fs.rmSync(path.join(out, name));
  for (const name of fs.readdirSync(run)) if (/\.jpg$/.test(name) || name === 'report.json') fs.copyFileSync(path.join(run, name), path.join(out, name));
  fs.writeFileSync(path.join(out, 'README.md'), text);
  console.log(`evidence/gui written: ${report.checks} checks, ${steps} step screenshots, ${(report.pairs || []).length} pair pictures`);
}
