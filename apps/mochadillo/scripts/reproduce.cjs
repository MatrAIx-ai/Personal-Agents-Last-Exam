#!/usr/bin/env node
'use strict';
// One-command run of the independent reproduction checklist, evidence/README.md section 9, rows 2 to 25 (row 1 is the clone itself).
// Run it in a fresh clone, never in a working tree you still need: rows 10, 14, 15, 16 and 17 to 19 rewrite files, and it checks
// that only the files the checklist expects to change differ. File comparison uses SHA-256 snapshots, so it needs no git state.
//   node apps/mochadillo/scripts/reproduce.cjs [--skip-install] [--skip-browser] [--from N] [--help]
// Needs Node 18 or newer and, for row 3, network access (--skip-install leaves row 3 out). Uses Node built-ins only.

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const APP_REL = 'apps/mochadillo';
const ROOT = path.resolve(APP, '..', '..');
const LAST = 25;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/reproduce.cjs [--skip-install] [--skip-browser] [--from N]\n' +
    '  --skip-install  leave out row 3 (npm ci and the Chromium download)\n' +
    '  --skip-browser  skip the commands that need Chromium (row 3 browser install, row 22, row 23 browser suite)\n' +
    '  --from N        start at row N (2 to ' + LAST + '); earlier rows are not run');
  process.exit(0);
}
const skipInstall = args.includes('--skip-install');
const skipBrowser = args.includes('--skip-browser');
let from = 2;
const fi = args.indexOf('--from');
if (fi >= 0) {
  from = Number(args[fi + 1]);
  if (!Number.isInteger(from) || from < 2 || from > LAST) { console.error('--from needs an integer from 2 to ' + LAST); process.exit(2); }
}

const env = { ...process.env, PATH: path.dirname(process.execPath) + path.delimiter + (process.env.PATH || '') };

function run(cmd, cwd) {
  const r = spawnSync(cmd, { cwd, env, shell: true, encoding: 'utf8', maxBuffer: 1 << 29, timeout: 25 * 60 * 1000 });
  const out = (r.stdout || '') + (r.stderr || '');
  return { status: r.status === null ? -1 : r.status, out, lines: out.split('\n').map((l) => l.replace(/\s+$/, '')).filter(Boolean) };
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
function snapshot(rel) {
  const files = new Map();
  const walk = (abs, r) => {
    let st;
    try { st = fs.statSync(abs); } catch (e) { return; }
    if (st.isDirectory()) {
      if (path.basename(abs) === 'node_modules') return;
      for (const name of fs.readdirSync(abs).sort()) walk(path.join(abs, name), r + '/' + name);
    } else files.set(r, sha(fs.readFileSync(abs)));
  };
  walk(path.join(ROOT, rel), rel);
  return files;
}
function changedBetween(a, b) {
  const out = [];
  for (const [k, v] of b) if (a.get(k) !== v) out.push(k);
  for (const k of a.keys()) if (!b.has(k)) out.push(k);
  return out.sort();
}
const under = (file, paths) => paths.some((p) => file === p || file.startsWith(p + '/'));

const has = (res, s) => res.out.includes(s);
const lastLine = (res) => res.lines[res.lines.length - 1] || '';
const nodeCount = (res, key, n) => new RegExp('^[#\\u2139] ' + key + ' ' + n + '$', 'm').test(res.out);

const EXPECTED_DIFF = [
  APP_REL + '/evidence/connected-trace.json',
  APP_REL + '/evidence/default-seed-run.json',
  APP_REL + '/evidence/permissions.json',
];

const SHA = {
  seed: '7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b',
  briefs: 'f5af466cb421c225804b1e33d94183926c1bec54bed2da7035f7ba841c7972e2',
  bank: 'bb325108eef86be8b3c2ae9659df0ae348e308414c7f7f983554b616859882da',
  schedule: 'e21b25fb9c7f95e251cbd82e8870f9bece87eb562761613b71ebae77d2e23844',
};

function verifyReport(file, res) {
  let rep = null;
  try { rep = JSON.parse(fs.readFileSync(path.join(ROOT, '.artifacts', file), 'utf8')); } catch (e) { /* reported below */ }
  if (!rep) return { ok: false, observed: 'exit ' + res.status + '; report .artifacts/' + file + ' unreadable' };
  const checks = Array.isArray(rep.checks) ? rep.checks : [];
  const bad = checks.filter((c) => c.status !== 'passed' && c.passed !== true);
  return { ok: res.status === 0 && rep.passed === true && checks.length === 65 && bad.length === 0, observed: 'exit ' + res.status + '; passed ' + rep.passed + '; ' + checks.length + ' checks, ' + bad.length + ' not passed' };
}

// Each step: n, dir ('root' or 'app'), cmds [{cmd, browser, install}], expected (text for the table),
// check(results) -> {ok, observed}, unchanged: paths (relative to the repository root) that must not differ after the step.
const steps = [
  {
    n: 2, dir: 'root', cmds: [{ cmd: 'git hash-object proposals/environment/mochadillo.md' }],
    expected: '359d506558028f64f93cf2f4905ceed3538ce8a4',
    check: ([a]) => ({ ok: a.status === 0 && a.out.trim() === '359d506558028f64f93cf2f4905ceed3538ce8a4', observed: a.out.trim() }),
  },
  {
    n: 3, dir: 'root', cmds: [{ cmd: 'npm ci', install: true }, { cmd: 'npx playwright install chromium-headless-shell', install: true, browser: true }],
    expected: 'devDependencies installed (Playwright 1.56.1) and headless Chromium; exit 0',
    check: (rs) => ({ ok: rs.every((r) => r.status === 0), observed: 'exit ' + rs.map((r) => r.status).join(', ') }),
  },
  {
    n: 4, dir: 'app', cmds: [{ cmd: 'npm test' }],
    expected: 'tests 36, pass 36, fail 0',
    check: ([a]) => {
      const ok = a.status === 0 && nodeCount(a, 'tests', 36) && nodeCount(a, 'pass', 36) && nodeCount(a, 'fail', 0);
      const m = ['tests', 'pass', 'fail'].map((k) => { const x = a.out.match(new RegExp('^[#\\u2139] ' + k + ' (\\d+)$', 'm')); return k + ' ' + (x ? x[1] : '?'); });
      return { ok, observed: m.join(', ') };
    },
  },
  {
    n: 5, dir: 'app', cmds: [{ cmd: 'node scripts/build.cjs --check' }],
    expected: 'PASS contracts match ...: contribution/contribution.json, schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json, ...',
    check: ([a]) => ({
      ok: a.status === 0 && has(a, 'PASS contracts match') && has(a, 'schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json'),
      observed: lastLine(a).slice(0, 80),
    }),
  },
  {
    n: 6, dir: 'app', cmds: [{ cmd: 'npm run example' }],
    expected: '"event": "evt-5110", "pending_before": 0, one pending eGift eg-0003 from Elise Navarro, 7500 cents, "sequence_eg": 3',
    check: ([a]) => {
      const ok = a.status === 0 && /"event": "evt-5110"/.test(a.out) && /"pending_before": 0\b/.test(a.out) && has(a, '"egift_id": "eg-0003"') && has(a, '"from": "Elise Navarro"') &&
        /"amount_cents": 7500\b/.test(a.out) && /"sequence_eg": 3\b/.test(a.out);
      return { ok, observed: 'pending_before ' + ((a.out.match(/"pending_before": (\d+)/) || [])[1]) + ', eg-0003 ' + (has(a, '"egift_id": "eg-0003"') ? 'pending' : 'missing') + ', sequence_eg ' + ((a.out.match(/"sequence_eg": (\d+)/) || [])[1]) };
    },
  },
  {
    n: 7, dir: 'app', cmds: [{ cmd: 'npm run fixtures' }],
    expected: 'PASS minimal fixture: 87044 bytes, 79 records ...; fixtures/ and contribution/dataset.json byte-identical',
    unchanged: [APP_REL + '/fixtures', APP_REL + '/contribution/dataset.json'],
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'PASS minimal fixture: 87044 bytes, 79 records'), observed: lastLine(a).slice(0, 90) }),
  },
  {
    n: 8, dir: 'app', cmds: [{ cmd: 'npm run dataset:sources' }],
    expected: 'PASS source facts: toast-prices.json 8, usda-kcal.json 81, fda-allergens.json 9, opm-holidays.json 23, osm-hours.json 1; every fact has url, terms, retrieval date and sha256',
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'PASS source facts: toast-prices.json 8, usda-kcal.json 81, fda-allergens.json 9, opm-holidays.json 23, osm-hours.json 1; every fact has url, terms, retrieval date and sha256'), observed: lastLine(a).slice(0, 110) }),
  },
  {
    n: 9, dir: 'app', cmds: [{ cmd: 'npm run dataset:text' }],
    expected: '315 entries, 11999 words, every kind "failed": 0 (no network call)',
    check: ([a]) => {
      const all = [...a.out.matchAll(/"failed": (\d+)/g)].map((m) => Number(m[1]));
      const entries = [...a.out.matchAll(/"entries": (\d+)/g)].map((m) => Number(m[1])).reduce((s, v) => s + v, 0);
      return { ok: a.status === 0 && all.length > 0 && all.every((v) => v === 0) && entries === 315 && has(a, '"words": 11999'), observed: entries + ' entries, ' + all.length + ' "failed" fields, nonzero: ' + all.filter((v) => v !== 0).length };
    },
  },
  {
    n: 10, dir: 'app', cmds: [{ cmd: 'npm run dataset' }],
    expected: 'last line "Default seed: 1749864 bytes, 2218 records; 419 orders, 953 lines, 818 points entries, 338 card transactions; pinned 16 checks, 0 failed; outside ranges: none."; data/ and examples/schedule.json byte-identical',
    unchanged: [APP_REL + '/data', APP_REL + '/examples/schedule.json'],
    check: ([a]) => {
      const t = 'Default seed: 1749864 bytes, 2218 records; 419 orders, 953 lines, 818 points entries, 338 card transactions; pinned 16 checks, 0 failed; outside ranges: none.';
      return { ok: a.status === 0 && lastLine(a) === t, observed: lastLine(a).slice(0, 110) };
    },
  },
  {
    n: 11, dir: 'app', cmds: [{ cmd: 'sha256sum data/default-seed.json data/text/briefs.json data/text/bank.json examples/schedule.json' }],
    expected: '7c2d8e4c...5c44b, f5af466c...72e2, bb325108...82da, e21b25fb...3844',
    check: ([a]) => {
      const want = [SHA.seed, SHA.briefs, SHA.bank, SHA.schedule];
      const got = a.lines.map((l) => l.split(/\s+/)[0]);
      return { ok: a.status === 0 && want.every((h, i) => got[i] === h), observed: got.map((h) => (h || '?').slice(0, 8)).join(', ') };
    },
  },
  {
    n: 12, dir: 'app', cmds: [{ cmd: 'node scripts/check-pinned.cjs data/default-seed.json' }],
    expected: '16 PASS lines and {"file":"data/default-seed.json","clock":"2026-12-03T07:40:00-07:00","checks":16,"failed":0}',
    check: ([a]) => {
      const pass = a.lines.filter((l) => l.startsWith('PASS ')).length;
      return { ok: a.status === 0 && pass === 16 && lastLine(a) === '{"file":"data/default-seed.json","clock":"2026-12-03T07:40:00-07:00","checks":16,"failed":0}', observed: pass + ' PASS lines; ' + lastLine(a).slice(-30) };
    },
  },
  {
    n: 13, dir: 'app', cmds: [{ cmd: 'node scripts/check-dataset.cjs data/default-seed.json' }],
    expected: '9 PASS lines (the 8 checks and the summary), no FAIL; last line "... 8/8 checks; mixed fields cited store_weekly 10 of 10, price_list_sources 8 of 8, ingredients 46 of 101, calendar 22 of 36"',
    check: ([a]) => {
      const pass = a.lines.filter((l) => l.startsWith('PASS ')).length, fail = a.lines.filter((l) => l.startsWith('FAIL')).length;
      const ok = a.status === 0 && pass === 9 && fail === 0 && has(a, '8/8 checks; mixed fields cited store_weekly 10 of 10, price_list_sources 8 of 8, ingredients 46 of 101, calendar 22 of 36');
      return { ok, observed: pass + ' PASS, ' + fail + ' FAIL' };
    },
  },
  {
    n: 14, dir: 'app', cmds: [{ cmd: 'npm run coverage' }],
    expected: 'PASS Default seed: 2218 records, 2276 dated entries, 426 distinct dates (2025-01-01..2026-12-31), months without activity 0, history checks 8/8; three slices (681, 1398, 2117 records; 162, 278, 388 dates; 8/8); evidence/coverage-report.json and .md byte-identical',
    unchanged: [APP_REL + '/evidence/coverage-report.json', APP_REL + '/evidence/coverage-report.md'],
    check: ([a]) => {
      const need = ['PASS Default seed: 2218 records, 2276 dated entries, 426 distinct dates (2025-01-01..2026-12-31), months without activity 0, history checks 8/8',
        'Slice at 2025-06-30T20:00:00-06:00: 681 records, 733 dated entries, 162 distinct dates', 'Slice at 2026-01-15T20:00:00-07:00: 1398 records, 1452 dated entries, 278 distinct dates',
        'Slice at 2026-07-01T20:00:00-06:00: 2117 records, 2173 dated entries, 388 distinct dates', 'PASS coverage report written to apps/mochadillo/evidence/coverage-report.{json,md}'];
      const miss = need.filter((s) => !has(a, s));
      return { ok: a.status === 0 && miss.length === 0, observed: miss.length ? 'missing: ' + miss.join(' | ').slice(0, 200) : 'all lines present' };
    },
  },
  {
    n: 15, dir: 'app', cmds: [{ cmd: 'npm run dataset:json' }],
    expected: 'valid dataset.json: 25119 bytes, 9 sources, 27 transformations, expected_counts {"records":79,"assets":0}; contribution/dataset.json byte-identical',
    unchanged: [APP_REL + '/contribution/dataset.json'],
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'valid dataset.json: 25119 bytes, 9 sources, 27 transformations, expected_counts {"records":79,"assets":0}') && lastLine(a) === 'wrote contribution/dataset.json', observed: a.lines[0] ? a.lines[0].slice(0, 100) : lastLine(a) }),
  },
  {
    n: 16, dir: 'app', cmds: [{ cmd: 'npm run sample' }],
    expected: 'wrote evidence/representative-content.md (30972 bytes, 30 orders, 13 saved orders); file byte-identical',
    unchanged: [APP_REL + '/evidence/representative-content.md'],
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'wrote evidence/representative-content.md (30972 bytes, 30 orders, 13 saved orders)'), observed: lastLine(a) }),
  },
  {
    n: 17, dir: 'app', cmds: [{ cmd: 'npm run connected' }],
    expected: 'last line PASS: 49 Mochadillo -> Messaging -> Mail / Calendar real MCP checks.',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === 'PASS: 49 Mochadillo -> Messaging -> Mail / Calendar real MCP checks.', observed: lastLine(a) }),
  },
  {
    n: 18, dir: 'app', cmds: [{ cmd: 'npm run default-seed' }],
    expected: 'last line PASS: default seed 1749865 B, 2218 records; load_seed line ... B in ... ms; ... 16/16 events committed; slices 2025-06-30 620577 B ready, 2026-01-15 1132415 B ready, 2026-07-01 1660020 B ready; 11/11 checks',
    check: ([a]) => {
      const l = lastLine(a);
      const ok = a.status === 0 && l.startsWith('PASS: default seed 1749865 B, 2218 records; load_seed line ') &&
        l.includes('16/16 events committed; slices 2025-06-30 620577 B ready, 2026-01-15 1132415 B ready, 2026-07-01 1660020 B ready; 11/11 checks');
      return { ok, observed: l.slice(0, 60) + '...' + l.slice(-60) };
    },
  },
  {
    n: 19, dir: 'app', cmds: [{ cmd: 'npm run permissions' }],
    expected: 'last line PASSED: 10/10 permission checks',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === 'PASSED: 10/10 permission checks', observed: lastLine(a) }),
  },
  {
    n: 20, dir: 'root', cmds: [{ cmd: 'npm run app:verify -- --app apps/mochadillo --output .artifacts/mochadillo.json' }],
    expected: 'exit 0; report passed true; 65 checks, all passed',
    check: ([a]) => verifyReport('mochadillo.json', a),
  },
  {
    n: 21, dir: 'root', cmds: [{ cmd: 'npm run app:verify -- --app apps/mochadillo --with examples/apps/mail --output .artifacts/mochadillo-mail.json' }],
    expected: 'exit 0; report passed true; 65 checks, all passed',
    check: ([a]) => verifyReport('mochadillo-mail.json', a),
  },
  {
    n: 22, dir: 'root', cmds: [{ cmd: 'CAPTURE_OUT=.artifacts/capture node apps/mochadillo/evidence/capture.cjs', browser: true }],
    expected: 'last line PASS: 81 screenshots, 247 checks, 0 failed, 0 page errors -> .artifacts/capture/screens (writes outside the tree; without CAPTURE_OUT it replaces evidence/screens)',
    check: ([a]) => {
      const l = lastLine(a);
      return { ok: a.status === 0 && l === 'PASS: 81 screenshots, 247 checks, 0 failed, 0 page errors -> .artifacts/capture/screens', observed: l };
    },
  },
  {
    n: 23, dir: 'root', cmds: [{ cmd: 'npm run test:web' }, { cmd: 'npm run test:web:browser', browser: true }],
    expected: 'tests 5, pass 5, fail 0; then seven lines from mail: 17 GUI checks passed to contacts: 13 GUI checks passed (the shared Web Host suites; the App\'s own pages are covered by row 22)',
    check: (rs) => {
      const a = rs[0];
      const ok1 = a.status === 0 && nodeCount(a, 'tests', 5) && nodeCount(a, 'pass', 5) && nodeCount(a, 'fail', 0);
      const obs = ['test:web ' + ['tests', 'pass', 'fail'].map((k) => { const x = a.out.match(new RegExp('^[#\\u2139] ' + k + ' (\\d+)$', 'm')); return k + ' ' + (x ? x[1] : '?'); }).join(', ')];
      let ok = ok1;
      if (rs[1]) {
        const g = rs[1].lines.filter((l) => /^\w+: \d+ GUI checks passed/.test(l));
        obs.push(g.length + ' GUI lines' + (g.length ? ' (' + g[0].split(' ')[0] + ' to ' + g[g.length - 1].split(' ')[0] + ')' : ''));
        ok = ok && rs[1].status === 0 && g.length === 7 && g[0].startsWith('mail: 17') && g[6].startsWith('contacts: 13');
      } else obs.push('browser suite skipped');
      return { ok, observed: obs.join('; ') };
    },
  },
  {
    n: 24, dir: 'root', cmds: [{ cmd: 'npm test' }],
    expected: 'exit 0; last line 22/22 stages passed. Report: .artifacts/summary.json',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === '22/22 stages passed. Report: .artifacts/summary.json', observed: lastLine(a) }),
  },
  {
    n: 25, dir: 'app', cmds: [{ cmd: 'node scripts/draw-pictures.cjs --check' }],
    expected: 'draw-pictures --check: OK, 145 pictures and manifest.json (items 65, categories 12, card designs 6, rewards 5, sizes 4, offer kinds 30, icons 22, map 1) ...; gui/public/media byte-identical',
    unchanged: [APP_REL + '/gui/public/media'],
    check: ([a]) => {
      const t = 'draw-pictures --check: OK, 145 pictures and manifest.json (items 65, categories 12, card designs 6, rewards 5, sizes 4, offer kinds 30, icons 22, map 1)';
      return { ok: a.status === 0 && lastLine(a).startsWith(t), observed: lastLine(a).slice(0, 140) };
    },
  },
];

function trunc(s, n) { s = String(s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 3) + '...' : s; }

const rows = [];
let failed = 0;
const before = snapshot(APP_REL);
console.log('Mochadillo reproduction: rows ' + from + ' to ' + LAST + (skipInstall ? ', install skipped' : '') + (skipBrowser ? ', browser commands skipped' : '') + ', Node ' + process.version + '\n');

for (const s of steps) {
  if (s.n < from) continue;
  const cwd = s.dir === 'root' ? ROOT : APP;
  const cmdText = s.cmds.map((c) => c.cmd).join(' ; ') + '  (' + (s.dir === 'root' ? 'repository root' : APP_REL) + ')';
  const todo = s.cmds.filter((c) => !(skipBrowser && c.browser) && !(skipInstall && c.install));
  if (todo.length === 0) {
    rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed: 'skipped (' + (skipInstall ? '--skip-install' : '--skip-browser') + ')', result: 'SKIP' });
    console.log('[' + s.n + '] SKIP');
    continue;
  }
  const watch = s.unchanged ? new Map(s.unchanged.map((p) => [p, snapshot(p)])) : null;
  const t0 = Date.now();
  process.stdout.write('[' + s.n + '] ' + trunc(todo.map((c) => c.cmd).join(' ; '), 100) + ' ... ');
  const results = todo.map((c) => run(c.cmd, cwd));
  let { ok, observed } = s.check(results);
  if (s.cmds.length !== todo.length) observed += ' (' + (skipInstall ? 'install' : 'browser') + ' part skipped)';
  if (watch) {
    const changed = [];
    for (const [p, snap] of watch) changed.push(...changedBetween(snap, snapshot(p)));
    if (changed.length) { ok = false; observed += '; unexpected change: ' + changed.join(' '); }
  }
  if (!ok) {
    failed++;
    const tail = results.map((r) => r.lines.slice(-4).join(' / ')).join(' || ');
    observed += ' [output tail: ' + trunc(tail, 300) + ']';
  }
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed, result: ok ? 'PASS' : 'FAIL' });
}

const diff = changedBetween(before, snapshot(APP_REL)).filter((p) => !under(p, EXPECTED_DIFF));
const diffExpected = 'only ' + EXPECTED_DIFF.map((p) => p.replace(APP_REL + '/', '')).join(', ') + ' differ from the checkout';
if (diff.length) {
  failed++;
  rows.push({ n: 'files', cmd: 'SHA-256 snapshot of apps/mochadillo before and after the run', expected: diffExpected, observed: 'unexpected: ' + diff.join(', '), result: 'FAIL' });
} else {
  rows.push({ n: 'files', cmd: 'SHA-256 snapshot of apps/mochadillo before and after the run', expected: diffExpected, observed: 'no unexpected difference', result: 'PASS' });
}

console.log('\n| step | command | expected | observed | result |\n| --- | --- | --- | --- | --- |');
for (const r of rows) {
  const cell = (x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  console.log('| ' + [r.n, '`' + cell(r.cmd) + '`', cell(trunc(r.expected, 160)), cell(trunc(r.observed, 420)), r.result].join(' | ') + ' |');
}
const pass = rows.filter((r) => r.result === 'PASS').length;
const skip = rows.filter((r) => r.result === 'SKIP').length;
console.log('\n' + pass + ' passed, ' + failed + ' failed' + (skip ? ', ' + skip + ' skipped' : '') + '. Files the checklist expects to change were left as they are; discard them in the clone, or delete the clone.');
process.exit(failed ? 1 : 0);
