'use strict';
// Writes evidence/gui/README.md from evidence/gui/sequences.json, which the
// browser test records, so the ordered sequences and their text cannot drift.
// Usage: node scripts/evidence-gui.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const folder = path.resolve(__dirname, '../evidence/gui');
const s = JSON.parse(fs.readFileSync(path.join(folder, 'sequences.json'), 'utf8'));
const cell = text => String(text ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const PAGES = [['registry', '#/brokers'], ['broker', '#/brokers/br-07'], ['complaint', '#/complaints/new'], ['verify', '#/verify'], ['profile', '#/profile'],
  ['submit', '#/submit'], ['status', '#/status'], ['requests', '#/requests'], ['parties', '#/parties'], ['complaints', '#/complaints'], ['notices', '#/notices']];

const lines = ['# GUI workflow sequences', '',
  'Each sequence below is a real browser run of the Hushgrove GUI, recorded by `tests/web.browser.cjs`. Every action is a click or a typed value in Chromium; ' +
  'broker, registry and agency actions and clock moves are Infra calls, because those actors have no page. After each GUI write the test reads the same ' +
  'record through a separate MCP connection. The test passed ' + s.checks + ' checks in this run.', '',
  '- **Run:** the account hushgrove-nell, ' + s.run + ', served by the public Web Host on a fresh state directory.',
  '- **Browser and viewport:** Chromium ' + s.browser + ' through the repository\'s pinned Playwright, at ' + s.viewport.replace('x', ' by ') + '.',
  '- **Reproduce:** from the repository root, `HUSHGROVE_EVIDENCE=1 node apps/hushgrove/tests/web.browser.cjs`, then `node apps/hushgrove/scripts/evidence-gui.cjs`.', ''];
for (const q of s.sequences) {
  lines.push('## ' + q.title + ' (workflow ' + q.workflow + ')', '', '| Step | Screenshot | Page | Action | Expected | Observed |', '| ---: | :--- | :--- | :--- | :--- | :--- |');
  q.steps.forEach((step, n) => lines.push(`| ${n + 1} | [${step.screenshot}](${step.screenshot}) | \`${cell(step.url)}\` | ${cell(step.action)} | ${cell(step.expected)} | ${cell(step.observed)} |`));
  lines.push('');
}
lines.push('## One screenshot per page', '', 'The test also saves each page once at the end of the run, after the sequences above, for the layout comparison and for review.', '',
  '| Page | Route | Screenshot |', '| :--- | :--- | :--- |', ...PAGES.map(([name, route]) => `| ${name} | \`${route}\` | [page-${name}.png](page-${name}.png) |`), '');
const text = lines.join('\n');
const target = path.join(folder, 'README.md');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) { console.error('evidence/gui/README.md is out of date.'); process.exitCode = 1; }
} else fs.writeFileSync(target, text);
