#!/usr/bin/env node
'use strict';
// One-command run of the independent reproduction checklist, section 8 of
// apps/classquatch/evidence/README.md, rows 2 to 19 (row 1 is the clone itself).
// Usage: node apps/classquatch/scripts/reproduce.cjs [--skip-browser] [--from N] [--help]
// Needs Node 18 or newer, git, and (for row 3) network access. Uses Node built-ins only.

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const APP_REL = 'apps/classquatch';

function gitTop() {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: APP, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : path.resolve(APP, '..', '..');
}
const ROOT = gitTop();

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/reproduce.cjs [--skip-browser] [--from N]\n' +
    '  --skip-browser  skip the commands that need Chromium (row 3 browser install, row 17, row 18 browser suite)\n' +
    '  --from N        start at row N (2 to 19); earlier rows are not run');
  process.exit(0);
}
const skipBrowser = args.includes('--skip-browser');
const LAST = 19;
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

function git(cwd, argv) {
  const r = spawnSync('git', argv, { cwd, encoding: 'utf8' });
  return { status: r.status, out: (r.stdout || '').replace(/\s+$/, '') };
}

function gitStatus(paths) {
  return git(ROOT, ['status', '--short', '--', ...paths]).out.split('\n').filter(Boolean);
}

const has = (res, s) => res.out.includes(s);
const lastLine = (res) => res.lines[res.lines.length - 1] || '';
const nodeCount = (res, key, n) => new RegExp('^[#\\u2139] ' + key + ' ' + n + '$', 'm').test(res.out);

const EXPECTED_DIFF = [
  APP_REL + '/data/manifest.json',
  APP_REL + '/evidence/connected-trace.json',
  APP_REL + '/evidence/default-seed-run.json',
  APP_REL + '/evidence/permissions-check.json',
];

// Each step: n, dir ('root' or 'app'), cmds [{cmd, browser}], expected (text for the table),
// check(results) -> {ok, observed}, unchanged: paths that must not differ after the step.
const steps = [
  {
    n: 2, dir: 'root', cmds: [{ cmd: 'git hash-object proposals/environment/classquatch-course-site.md' }],
    expected: '545ece2a6241b69d2892af2abd26a8169fbc71d6',
    check: ([a]) => ({ ok: a.status === 0 && a.out.trim() === '545ece2a6241b69d2892af2abd26a8169fbc71d6', observed: a.out.trim() }),
  },
  {
    n: 3, dir: 'root', cmds: [{ cmd: 'npm ci' }, { cmd: 'npx playwright install chromium-headless-shell', browser: true }],
    expected: 'devDependencies installed (Playwright 1.56.1) and headless Chromium; exit 0',
    check: (rs) => ({ ok: rs.every((r) => r.status === 0), observed: 'exit ' + rs.map((r) => r.status).join(', ') }),
  },
  {
    n: 4, dir: 'app', cmds: [{ cmd: 'npm test' }],
    expected: 'tests 61, pass 61, fail 0',
    check: ([a]) => {
      const ok = a.status === 0 && nodeCount(a, 'tests', 61) && nodeCount(a, 'pass', 61) && nodeCount(a, 'fail', 0);
      const m = ['tests', 'pass', 'fail'].map((k) => { const x = a.out.match(new RegExp('^[#\\u2139] ' + k + ' (\\d+)$', 'm')); return k + ' ' + (x ? x[1] : '?'); });
      return { ok, observed: m.join(', ') };
    },
  },
  {
    n: 5, dir: 'app', cmds: [{ cmd: 'node scripts/build.cjs --check' }],
    expected: 'Contracts match: schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json',
    check: ([a]) => ({
      ok: a.status === 0 && has(a, 'Contracts match: schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json'),
      observed: lastLine(a),
    }),
  },
  {
    n: 6, dir: 'app', cmds: [{ cmd: 'npm run example' }],
    expected: '"unread_before": 1, "unread_after": 2, one announcement_posted notice "ENVS 310: Final exam room"',
    check: ([a]) => {
      const notices = (a.out.match(/announcement_posted/g) || []).length;
      const ok = a.status === 0 && /"unread_before": 1\b/.test(a.out) && /"unread_after": 2\b/.test(a.out) && has(a, 'ENVS 310: Final exam room') && notices >= 1;
      return { ok, observed: 'unread_before ' + ((a.out.match(/"unread_before": (\d+)/) || [])[1]) + ', unread_after ' + ((a.out.match(/"unread_after": (\d+)/) || [])[1]) + ', announcement_posted x' + notices };
    },
  },
  {
    n: 7, dir: 'app', cmds: [{ cmd: 'npm run fixtures' }],
    expected: 'Wrote fixtures/minimal.json, binding.json and clock.json with 45 records.; git status of fixtures empty',
    unchanged: [APP_REL + '/fixtures'],
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'Wrote fixtures/minimal.json, binding.json and clock.json with 45 records.'), observed: lastLine(a) }),
  },
  {
    n: 8, dir: 'app', cmds: [{ cmd: 'npm run dataset:text' }],
    expected: '18 course lines with 0 missing, 0 stale, 0 orphaned; Total entries to draft: 0.',
    check: ([a]) => {
      const courses = a.lines.filter((l) => /0 missing, 0 stale, 0 orphaned/.test(l)).length;
      const ok = a.status === 0 && courses === 18 && has(a, 'Total entries to draft: 0.');
      return { ok, observed: courses + ' clean course lines; ' + lastLine(a) };
    },
  },
  {
    n: 9, dir: 'app', cmds: [{ cmd: 'node scripts/generate-dataset.cjs' }],
    expected: 'line "Totals outside the proposal ranges: grade_records 391 (480-580)."; last line "Text: 2736 briefs, 2736 from the bank (62 authored), 0 development fallbacks marked [draft], 106827 words."; only data/manifest.json changed',
    check: ([a]) => {
      const t = 'Text: 2736 briefs, 2736 from the bank (62 authored), 0 development fallbacks marked [draft], 106827 words.';
      const changed = gitStatus([APP_REL + '/data']);
      const onlyManifest = changed.every((l) => l.trim().endsWith(APP_REL + '/data/manifest.json'));
      const ok = a.status === 0 && has(a, 'Totals outside the proposal ranges: grade_records 391 (480-580).') && lastLine(a) === t && onlyManifest;
      return { ok, observed: lastLine(a).slice(0, 110) + '; changed: ' + (changed.join(' ') || 'none') };
    },
  },
  {
    n: 10, dir: 'app', cmds: [{ cmd: 'sha256sum data/default-seed.json data/staged-schedule.json data/timeline.json' }],
    expected: 'f370c43e...d076, 172f2560...f4a2, 5f5aa743...82e4',
    check: ([a]) => {
      const want = ['f370c43e7e201da948a73d0ebeec7ad80b5cb3de403b228601c8828af1ffd076', '172f256038d98225c69357e22235ff04e07a9b8ec4054f8de122db967451f4a2', '5f5aa7439851961a72a404dd07fea8c390b6e3123a58c23f4aed635f5c4282e4'];
      const got = a.lines.map((l) => l.split(/\s+/)[0]);
      return { ok: a.status === 0 && want.every((h, i) => got[i] === h), observed: got.map((h) => (h || '?').slice(0, 8)).join(', ') };
    },
  },
  {
    n: 11, dir: 'app', cmds: [{ cmd: 'npm run coverage' }],
    expected: '"passed":true; 3816 records, 4304 dated entries, 3567 activity, 454 distinct dates, "after_clock":0; "quiet_low":true for the fixture, the default seed and the three slices; sources facts 38, gauges 694 and 690; coverage.json and coverage.md unchanged',
    unchanged: [APP_REL + '/evidence/coverage.json', APP_REL + '/evidence/coverage.md'],
    check: ([a]) => {
      const j = a.lines.find((l) => l.includes('"passed"')) || '';
      const need = ['"passed":true', '"seed_records":3816', '"dated_entries":4304', '"activity":3567', '"distinct_dates_in_window":454', '"after_clock":0',
        'csu-academic-calendar.json#facts38', 'usgs-daily-discharge.json#gauges/06752260694', 'usgs-daily-discharge.json#gauges/06730200690'];
      const compact = j.replace(/\s+/g, '');
      const miss = need.filter((s) => !compact.includes(s));
      const quietTrue = (compact.match(/"quiet_low":true/g) || []).length, quietFalse = (compact.match(/"quiet_low":false/g) || []).length;
      if (quietTrue !== 5 || quietFalse !== 0) miss.push('quiet_low true x' + quietTrue + ', false x' + quietFalse + ' (want true x5)');
      return { ok: a.status === 0 && j !== '' && miss.length === 0, observed: miss.length ? 'missing: ' + miss.join(' ') : 'all values present, quiet_low true x5' };
    },
  },
  {
    n: 12, dir: 'app', cmds: [{ cmd: 'npm run sample' }],
    expected: 'wrote evidence/representative-content.md (15104 bytes); file unchanged',
    unchanged: [APP_REL + '/evidence/representative-content.md'],
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'wrote evidence/representative-content.md (15104 bytes)'), observed: lastLine(a) }),
  },
  {
    n: 13, dir: 'app', cmds: [{ cmd: 'npm run connected' }],
    expected: 'last line PASS: 33 Classquatch -> Mail / Calendar / Files real MCP checks.',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === 'PASS: 33 Classquatch -> Mail / Calendar / Files real MCP checks.', observed: lastLine(a) }),
  },
  {
    n: 14, dir: 'app', cmds: [{ cmd: 'npm run default-seed' }],
    expected: 'PASSED: default seed 2904450 B / 3816 records via --assembly ... 75/75 events committed; slices 2025-03-24 467814 B line 521888 B ready, 2025-12-01 1510375 B line 1564450 B ready, 2026-03-23 1924903 B line 1978978 B ready; 19/19 checks',
    check: ([a]) => {
      const l = a.lines.find((x) => x.startsWith('PASSED: default seed')) || '';
      const need = ['PASSED: default seed 2904450 B / 3816 records via --assembly', '75/75 events committed; slices 2025-03-24 467814 B line 521888 B ready, 2025-12-01 1510375 B line 1564450 B ready, 2026-03-23 1924903 B line 1978978 B ready; 19/19 checks'];
      return { ok: a.status === 0 && need.every((s) => l.includes(s)), observed: l ? l.slice(0, 70) + '...' + l.slice(-40) : lastLine(a) };
    },
  },
  {
    n: 15, dir: 'app', cmds: [{ cmd: 'npm run permissions' }],
    expected: 'last line PASSED: 8/8 permission checks',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === 'PASSED: 8/8 permission checks', observed: lastLine(a) }),
  },
  {
    n: 16, dir: 'root', cmds: [{ cmd: 'npm run app:verify -- --app apps/classquatch --output .artifacts/classquatch.json' }],
    expected: 'exit 0; report passed true; 63 checks, all passed',
    check: ([a]) => {
      let rep = null;
      try { rep = JSON.parse(fs.readFileSync(path.join(ROOT, '.artifacts', 'classquatch.json'), 'utf8')); } catch (e) { /* reported below */ }
      if (!rep) return { ok: false, observed: 'exit ' + a.status + '; report .artifacts/classquatch.json unreadable' };
      const checks = Array.isArray(rep.checks) ? rep.checks : [];
      const bad = checks.filter((c) => c.status !== 'passed' && c.passed !== true);
      return { ok: a.status === 0 && rep.passed === true && checks.length === 63 && bad.length === 0, observed: 'exit ' + a.status + '; passed ' + rep.passed + '; ' + checks.length + ' checks, ' + bad.length + ' not passed' };
    },
  },
  {
    n: 17, dir: 'root', cmds: [{ cmd: 'CAPTURE_OUT=.artifacts/capture node apps/classquatch/evidence/capture.cjs', browser: true }],
    expected: 'last line PASS: 69 screenshots, 156 checks, 0 page errors, 0 console errors, 0 console warnings, 0 failed requests -> .artifacts/capture/screenshots',
    check: ([a]) => {
      const l = lastLine(a);
      return { ok: a.status === 0 && /^PASS: 69 screenshots, 156 checks, 0 page errors, 0 console errors, 0 console warnings, 0 failed requests (→|->) \.artifacts\/capture\/screenshots$/.test(l), observed: l };
    },
  },
  {
    n: 18, dir: 'root', cmds: [{ cmd: 'npm run test:web' }, { cmd: 'npm run test:web:browser', browser: true }],
    expected: 'tests 5, pass 5, fail 0; then 7 lines mail: 17 ... contacts: 13 GUI checks passed',
    check: (rs) => {
      const a = rs[0];
      const ok1 = a.status === 0 && nodeCount(a, 'tests', 5) && nodeCount(a, 'pass', 5) && nodeCount(a, 'fail', 0);
      const obs = ['test:web ' + (ok1 ? 'tests 5, pass 5, fail 0' : 'not as expected')];
      let ok = ok1;
      if (rs[1]) {
        const g = rs[1].lines.filter((l) => /^\w+: \d+ GUI checks passed/.test(l));
        const ok2 = rs[1].status === 0 && g.length === 7 && g[0].startsWith('mail: 17') && g[6].startsWith('contacts: 13');
        obs.push(g.length + ' GUI lines' + (g.length ? ' (' + g[0].split(' ')[0] + ' to ' + g[g.length - 1].split(' ')[0] + ')' : ''));
        ok = ok && ok2;
      } else obs.push('browser suite skipped');
      return { ok, observed: obs.join('; ') };
    },
  },
  {
    n: 19, dir: 'root', cmds: [{ cmd: 'npm test' }],
    expected: 'exit 0; last line 22/22 stages passed. Report: .artifacts/summary.json',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === '22/22 stages passed. Report: .artifacts/summary.json', observed: lastLine(a) }),
  },
];

function trunc(s, n) { s = String(s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 3) + '...' : s; }

const rows = [];
let failed = 0;
console.log('Classquatch reproduction: rows ' + from + ' to ' + LAST + (skipBrowser ? ', browser commands skipped' : '') + ', Node ' + process.version + ', repository ' + ROOT + '\n');

for (const s of steps) {
  if (s.n < from) continue;
  const cwd = s.dir === 'root' ? ROOT : APP;
  const cmdText = s.cmds.map((c) => c.cmd).join(' ; ') + '  (' + (s.dir === 'root' ? 'repository root' : APP_REL) + ')';
  const todo = s.cmds.filter((c) => !(skipBrowser && c.browser));
  if (todo.length === 0) {
    rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed: 'skipped (--skip-browser)', result: 'SKIP' });
    console.log('[' + s.n + '] SKIP');
    continue;
  }
  const t0 = Date.now();
  process.stdout.write('[' + s.n + '] ' + trunc(todo.map((c) => c.cmd).join(' ; '), 100) + ' ... ');
  const results = todo.map((c) => run(c.cmd, cwd));
  let { ok, observed } = s.check(results);
  if (s.cmds.some((c) => skipBrowser && c.browser)) observed += ' (browser part skipped)';
  if (s.unchanged) {
    const changed = gitStatus(s.unchanged);
    if (changed.length) {
      ok = false;
      observed += '; unexpected change: ' + changed.join(' ');
      for (const p of s.unchanged) git(ROOT, ['checkout', '--', p]);
      observed += ' (restored)';
    }
  }
  if (!ok) {
    failed++;
    const tail = results.map((r) => r.lines.slice(-4).join(' / ')).join(' || ');
    observed += ' [output tail: ' + trunc(tail, 300) + ']';
  }
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed, result: ok ? 'PASS' : 'FAIL' });
}

const diff = git(ROOT, ['status', '--short']).out.split('\n').filter(Boolean)
  .map((l) => l.slice(3).replace(/\/$/, ''))
  .filter((p) => !EXPECTED_DIFF.includes(p) && p !== APP_REL + '/scripts/reproduce.cjs');
if (diff.length) {
  failed++;
  rows.push({ n: 'git', cmd: 'git status --short', expected: 'only ' + EXPECTED_DIFF.map((p) => p.replace(APP_REL + '/', '')).join(', ') + ' differ', observed: 'unexpected: ' + diff.join(', '), result: 'FAIL' });
} else {
  rows.push({ n: 'git', cmd: 'git status --short', expected: 'only ' + EXPECTED_DIFF.map((p) => p.replace(APP_REL + '/', '')).join(', ') + ' differ', observed: 'no unexpected difference', result: 'PASS' });
}

console.log('\n| step | command | expected | observed | result |\n| --- | --- | --- | --- | --- |');
for (const r of rows) {
  const cell = (x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  console.log('| ' + [r.n, '`' + cell(r.cmd) + '`', cell(trunc(r.expected, 160)), cell(trunc(r.observed, 420)), r.result].join(' | ') + ' |');
}
const pass = rows.filter((r) => r.result === 'PASS').length;
const skip = rows.filter((r) => r.result === 'SKIP').length;
console.log('\n' + pass + ' passed, ' + failed + ' failed' + (skip ? ', ' + skip + ' skipped' : '') + '. Regenerated files that the checklist expects to change were left as they are; run `git checkout -- ' + APP_REL + '` to discard them.');
process.exit(failed ? 1 : 0);
