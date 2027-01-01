#!/usr/bin/env node
'use strict';
// Turns the control sweep's output (tests/browser/sweep.test.cjs with MORSELOG_SWEEP_DIR=<dir>) into one table per page:
// every control that was clicked and what followed at each width.
//   node tools/sweep-report.cjs <dir> [evidence/sweep/controls.md]
const fs = require('node:fs');
const path = require('node:path');
const [dir, out = path.join(__dirname, '../evidence/sweep/controls.md')] = process.argv.slice(2);
if (!dir) { console.error('usage: node tools/sweep-report.cjs <dir> [output]'); process.exit(2); }
const WIDTHS = [1920, 1280, 390];
const runs = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const pages = [...new Set(runs.map(r => r.page))];
const run = (page, width) => runs.find(r => r.page === page && r.width === width);
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const brief = s => { let t = s; try { t = decodeURIComponent(s); } catch (e) { /* keep it as written */ } return cell(t.length > 110 ? t.slice(0, 107) + '…' : t); };
const missing = pages.flatMap(p => WIDTHS.filter(w => !run(p, w)).map(w => p + ' at ' + w + ' px'));
const broken = runs.flatMap(r => r.broken.map(b => r.width + ' px ' + r.page + ': ' + b));
const strays = runs.flatMap(r => r.strays.map(b => r.width + ' px ' + r.page + ': ' + JSON.stringify(b)));
const clicks = w => runs.filter(r => r.width === w).reduce((n, r) => n + r.controls.length, 0);
const lines = ['# Control sweep', '',
  'Every kind of control on every page, and in every dialog a page opens, clicked once in Chromium at three widths. A control that repeats down a list is clicked once. The delivered data is restored after each change.', '',
  'A control passes when something follows (another address, a dialog, a changed page, a call, a file) and nothing breaks: no console error, no failed page, no stray text, no sideways scroll. Links to other sites are listed and not opened. Written by `tools/sweep-report.cjs` from the output of `tests/browser/sweep.test.cjs`.', '',
  '| Width | Pages | Controls | Problems |', '| ---: | ---: | ---: | ---: |',
  ...WIDTHS.map(w => '| ' + w + ' px | ' + runs.filter(r => r.width === w).length + ' | ' + clicks(w) + ' | ' + runs.filter(r => r.width === w).reduce((n, r) => n + r.broken.length + r.strays.length, 0) + ' |'), ''];
if (missing.length) lines.push('Not run: ' + missing.join(', ') + '.', '');
if (broken.length || strays.length) lines.push('## Problems', '', ...[...broken, ...strays].map(b => '- ' + cell(b)), '');
for (const page of pages) {
  const rows = new Map();
  for (const w of WIDTHS) for (const c of (run(page, w) || {controls: []}).controls) {
    // The same words can name two controls: number them, so each width lines up with the others.
    let key = c.where + '\u0000' + c.control, n = 1;
    while (rows.has(key) && rows.get(key).results[w] !== undefined) key = c.where + '\u0000' + c.control + '\u0000' + ++n;
    if (!rows.has(key)) rows.set(key, {where: c.where, control: c.control, results: {}});
    rows.get(key).results[w] = c.result;
  }
  lines.push('## `' + page + '`', '', '| Where | Control | What followed |', '| :--- | :--- | :--- |');
  for (const r of rows.values()) {
    const by = new Map();
    for (const w of WIDTHS) if (r.results[w] !== undefined) by.set(r.results[w], [...(by.get(r.results[w]) || []), w]);
    const shown = Object.keys(r.results).length;
    lines.push('| ' + brief(r.where) + ' | ' + brief(r.control) + ' | ' + [...by].map(([t, ws]) => brief(t) + (by.size > 1 || shown < WIDTHS.length ? ' (' + ws.join(', ') + ' px)' : '')).join('; ') + ' |');
  }
  lines.push('');
}
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, lines.join('\n').trimEnd() + '\n');
console.log(pages.length + ' pages, ' + WIDTHS.map(w => clicks(w) + ' controls at ' + w + ' px').join(', ') + '; problems: ' + (broken.length + strays.length) + '; not run: ' + missing.length);
