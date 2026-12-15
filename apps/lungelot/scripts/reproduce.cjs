#!/usr/bin/env node
'use strict';
// One-command run of the reproduction checklist, evidence/README.md section 10, rows 2 to 25 (row 1 is the clone itself).
// Run it in a fresh clone, never in a working tree you still need: rows 7, 10, 11, 13, 14 and 15 rewrite files with the
// same bytes, rows 17 to 19 rewrite the evidence files that record their run, and rows 21 to 25 write under .artifacts/.
// Afterwards it compares SHA-256 snapshots of apps/lungelot taken before and after: only the evidence files that record a
// run (connected trace, default-seed run, permissions) may differ. It needs no git state.
//   node apps/lungelot/scripts/reproduce.cjs [--skip-install] [--skip-browser] [--from N] [--help]
// Needs Linux or macOS with a POSIX shell, Node 18 or newer (22 for the capture) and, for row 3, network access. Uses Node built-ins only.

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const APP_REL = 'apps/lungelot';
const ROOT = path.resolve(APP, '..', '..');
const FIRST = 2;
const LAST = 25;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/reproduce.cjs [--skip-install] [--skip-browser] [--from N]\n' +
    '  --skip-install  leave out row 3 (npm ci and the Chromium download)\n' +
    '  --skip-browser  leave out the commands that need Chromium (the browser install in row 3, row 23, the browser suite of row 24)\n' +
    '  --from N        start at row N (' + FIRST + ' to ' + LAST + '); earlier rows are not run');
  process.exit(0);
}
const skipInstall = args.includes('--skip-install');
const skipBrowser = args.includes('--skip-browser');
let from = FIRST;
const fi = args.indexOf('--from');
if (fi >= 0) {
  from = Number(args[fi + 1]);
  if (!Number.isInteger(from) || from < FIRST || from > LAST) { console.error('--from needs an integer from ' + FIRST + ' to ' + LAST); process.exit(2); }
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
const lineStarting = (res, s) => res.lines.find((l) => l.startsWith(s)) || '';
const nodeCount = (res, key) => { const m = res.out.match(new RegExp('^[#\\u2139] ' + key + ' (\\d+)$', 'm')); return m ? Number(m[1]) : null; };
const counts = (res) => ['tests', 'pass', 'fail'].map((k) => k + ' ' + nodeCount(res, k)).join(', ');
const app = (p) => APP_REL + '/' + p;

const EXPECTED_DIFF = [app('evidence/connected-trace.json'), app('evidence/default-seed-run.json'), app('evidence/permissions.json')];

const SHA = [
  ['data/default-seed.json', '1f355a3b75feda3f5b8d16f457c224ce8d21ffebc9c6cf60ae2c0d8045961959'],
  ['data/end-seed.json', 'fdf951d5d85e88fbf1b6c7b947304e394798dc259f455a3c1308fafa566d9501'],
  ['examples/schedule.json', 'c40174b0690abc4b474724faa3b0c78ae0c8da126d7f11e4d10eb14a1067807d'],
  ['data/text/briefs.json', '82360c40db441f7bbff681da1b1eb15c6d15c82e706cb1941b25f5b195acb346'],
  ['data/text/bank.json', 'bb107d21960291c75c2830328c381697111a98407b7f4ba812bd9a3f25fa037a'],
  ['fixtures/minimal.json', '9551a97769e68b717d59d421a2d54236674fc77e1b99e541debf5d2d2c47f338'],
];

function verifyReport(file, res) {
  let rep = null;
  try { rep = JSON.parse(fs.readFileSync(path.join(ROOT, '.artifacts', file), 'utf8')); } catch (e) { rep = null; }
  if (!rep) return { ok: false, observed: 'exit ' + res.status + '; report .artifacts/' + file + ' unreadable' };
  const checks = Array.isArray(rep.checks) ? rep.checks : [];
  const bad = checks.filter((c) => c.status !== 'passed');
  const stages = (rep.stages || []).map((s) => s.name + ' ' + s.status).join(', ');
  return {
    ok: res.status === 0 && rep.passed === true && checks.length === 62 && bad.length === 0,
    observed: 'exit ' + res.status + '; passed ' + rep.passed + '; ' + checks.length + ' checks, ' + bad.length + ' not passed; stages ' + stages + '; package_sha256 ' + rep.package_sha256,
  };
}

// Each row: n, dir ('root' or 'app'), cmds [{cmd, browser, install}], expected (text for the table),
// check(results) -> {ok, observed}, unchanged: paths (relative to the repository root) that must not differ after the row.
const steps = [
  {
    n: 2, dir: 'root', cmds: [{ cmd: 'git hash-object proposals/environment/lungelot.md' }],
    expected: '191fd35527c0175966a3b52738c035b0d6e49bf2 (the approved proposal, unchanged)',
    check: ([a]) => ({ ok: a.status === 0 && a.out.trim() === '191fd35527c0175966a3b52738c035b0d6e49bf2', observed: a.out.trim() }),
  },
  {
    n: 3, dir: 'root', cmds: [{ cmd: 'npm ci', install: true }, { cmd: 'npx playwright install chromium-headless-shell', install: true, browser: true }],
    expected: 'the root devDependencies (Playwright 1.56.1) and headless Chromium installed; exit 0',
    check: (rs) => ({ ok: rs.every((r) => r.status === 0), observed: 'exit ' + rs.map((r) => r.status).join(', ') }),
  },
  {
    n: 4, dir: 'app', cmds: [{ cmd: 'npm test' }],
    expected: 'tests 37, pass 37, fail 0',
    check: ([a]) => ({ ok: a.status === 0 && nodeCount(a, 'tests') === 37 && nodeCount(a, 'pass') === 37 && nodeCount(a, 'fail') === 0, observed: counts(a) }),
  },
  {
    n: 5, dir: 'app', cmds: [{ cmd: 'npm run build:check' }],
    expected: 'PASS contracts match (validator: runtime/contracts/schema-validator.cjs): 16 files, from contribution/contribution.json, schemas/seed.schema.json, ... app.json to schemas/resources.schema.json',
    check: ([a]) => {
      const l = lineStarting(a, 'PASS contracts match');
      const files = l ? l.slice(l.indexOf('): ') + 3).split(', ') : [];
      const ok = a.status === 0 && l.startsWith('PASS contracts match (validator: runtime/contracts/schema-validator.cjs): contribution/contribution.json, schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json') &&
        files.length === 16 && files[15] === 'schemas/resources.schema.json';
      return { ok, observed: l ? 'PASS contracts match, ' + files.length + ' files, ' + files[0] + ' to ' + files[files.length - 1] : lastLine(a).slice(0, 120) };
    },
  },
  {
    n: 6, dir: 'app', cmds: [{ cmd: 'npm run example' }],
    expected: 'JSON with "event": "evt-4101", check-in chk-isla-20261118 "outcome": "refused", "reason": "outside_access_hours", entry "actor": "infra", "party": "household_member"',
    check: ([a]) => {
      const want = ['"event": "evt-4101"', '"checkin_id": "chk-isla-20261118"', '"outcome": "refused"', '"reason": "outside_access_hours"', '"actor": "infra"', '"party": "household_member"'];
      const miss = want.filter((s) => !has(a, s));
      return { ok: a.status === 0 && miss.length === 0, observed: miss.length ? 'missing ' + miss.join(', ') : 'evt-4101, chk-isla-20261118 refused outside_access_hours, actor infra, party household_member' };
    },
  },
  {
    n: 7, dir: 'app', cmds: [{ cmd: 'npm run fixtures' }],
    expected: 'PASS minimal fixture: 50480 bytes, 95 records, 70 activity entries; ...; fixtures/ and contribution/dataset.json byte-identical',
    unchanged: [app('fixtures'), app('contribution/dataset.json')],
    check: ([a]) => {
      const l = lineStarting(a, 'PASS minimal fixture');
      return { ok: a.status === 0 && l.startsWith('PASS minimal fixture: 50480 bytes, 95 records, 70 activity entries;'), observed: (l || lastLine(a)).slice(0, 90) };
    },
  },
  {
    n: 8, dir: 'app', cmds: [{ cmd: 'npm run pinned' }],
    expected: 'PASS 21 pinned facts hold on fixtures/minimal.json at 2026-11-18T09:00:00-07:00',
    check: ([a]) => ({ ok: a.status === 0 && has(a, 'PASS 21 pinned facts hold on fixtures/minimal.json at 2026-11-18T09:00:00-07:00'), observed: lineStarting(a, 'PASS ') || lastLine(a) }),
  },
  {
    n: 9, dir: 'app', cmds: [{ cmd: 'npm run dataset:sources' }],
    expected: 'PASS source facts: bls-cpi.json 35, hfa-fees.json 4, opm-holidays.json 22, cpi_loadable_by_default_clock 22; every fact has uri, terms, retrieval date and sha256',
    check: ([a]) => {
      const t = 'PASS source facts: bls-cpi.json 35, hfa-fees.json 4, opm-holidays.json 22, cpi_loadable_by_default_clock 22; every fact has uri, terms, retrieval date and sha256';
      return { ok: a.status === 0 && has(a, t), observed: (lineStarting(a, 'PASS source facts') || lastLine(a)).slice(0, 110) };
    },
  },
  {
    n: 10, dir: 'app', cmds: [{ cmd: 'node scripts/check-text.cjs --check --json evidence/data/check-text.json' }],
    expected: 'PASS text: 109 entries for 109 briefs, 9171 words (titles 247 more), failed 0, problems 0 (no network call); evidence/data/check-text.json byte-identical',
    unchanged: [app('evidence/data/check-text.json')],
    check: ([a]) => {
      const t = 'PASS text: 109 entries for 109 briefs, 9171 words (titles 247 more), failed 0, problems 0';
      return { ok: a.status === 0 && has(a, t), observed: lineStarting(a, 'PASS text') || lastLine(a) };
    },
  },
  {
    n: 11, dir: 'app', cmds: [{ cmd: 'npm run dataset' }],
    expected: 'PASS dataset: default 446397 bytes, 871 records, 601 check-ins (11 refused); end 482497 bytes, 946 records, 666 check-ins (13 refused); schedule 68 events and 5 member actions, replay equals the end seed; pinned 26; text 109/109 from the bank, 0 missing; data/ and examples/schedule.json byte-identical',
    unchanged: [app('data'), app('examples/schedule.json')],
    check: ([a]) => {
      const t = 'PASS dataset: default 446397 bytes, 871 records, 601 check-ins (11 refused); end 482497 bytes, 946 records, 666 check-ins (13 refused); schedule 68 events and 5 member actions, replay equals the end seed; pinned 26; text 109/109 from the bank, 0 missing';
      return { ok: a.status === 0 && lastLine(a) === t, observed: lastLine(a).slice(0, 120) };
    },
  },
  {
    n: 12, dir: 'app', cmds: [{ cmd: 'sha256sum ' + SHA.map(([f]) => f).join(' ') + ' (computed with node:crypto)', fn: (cwd) => {
      const lines = SHA.map(([f]) => { try { return sha(fs.readFileSync(path.join(cwd, f))) + '  ' + f; } catch (e) { return 'missing  ' + f; } });
      return { status: 0, out: lines.join('\n') + '\n', lines };
    } }],
    expected: SHA.map(([f, h]) => f + ' ' + h.slice(0, 8)).join(', '),
    check: ([a]) => {
      const got = new Map(a.lines.map((l) => { const [h, f] = l.split(/\s+/); return [f, h]; }));
      return { ok: a.status === 0 && SHA.every(([f, h]) => got.get(f) === h), observed: SHA.map(([f]) => (got.get(f) || '?').slice(0, 8)).join(', ') };
    },
  },
  {
    n: 13, dir: 'app', cmds: [{ cmd: 'npm run pinned -- data/default-seed.json' }, { cmd: 'node scripts/check-dataset.cjs both --require-text --json evidence/data/check-dataset.json' }],
    expected: 'PASS 26 pinned facts and 16 rows with a write or an event hold on data/default-seed.json ...; PASS ... default-seed.json ... 10/10 checks, PASS ... end-seed.json ... 10/10 checks, PASS determinism; evidence/data/check-dataset.json byte-identical',
    unchanged: [app('evidence/data/check-dataset.json')],
    check: ([a, b]) => {
      const p = 'PASS 26 pinned facts and 16 rows with a write or an event hold on data/default-seed.json at 2026-11-18T09:00:00-07:00';
      const d = 'PASS apps/lungelot/data/default-seed.json at 2026-11-18T09:00:00-07:00: 10/10 checks', e = 'PASS apps/lungelot/data/end-seed.json at 2026-12-31T21:00:00-07:00: 10/10 checks';
      const fails = b.lines.filter((l) => l.startsWith('FAIL')).length;
      const ok = a.status === 0 && has(a, p) && b.status === 0 && has(b, d) && has(b, e) && lineStarting(b, 'PASS determinism') !== '' && fails === 0;
      return { ok, observed: (has(a, p) ? '26 pinned + 16 rows' : 'pinned line missing') + '; default ' + (has(b, d) ? '10/10' : '?') + ', end ' + (has(b, e) ? '10/10' : '?') + ', determinism ' + (lineStarting(b, 'PASS determinism') ? 'PASS' : '?') + ', ' + fails + ' FAIL lines' };
    },
  },
  {
    n: 14, dir: 'app', cmds: [{ cmd: 'npm run dataset:json' }],
    expected: 'PASS dataset.json: 26487 bytes, 8 sources, 37 transformations, expected_counts {"records":95,"assets":0}; asset gate ... 95, 871 and 946 records passed; ...; contribution/dataset.json byte-identical',
    unchanged: [app('contribution/dataset.json')],
    check: ([a]) => {
      const l = lineStarting(a, 'PASS dataset.json');
      const ok = a.status === 0 && l.startsWith('PASS dataset.json: 26487 bytes, 8 sources, 37 transformations, expected_counts {"records":95,"assets":0}; asset gate fixtures/minimal.json 95 records passed, data/default-seed.json 871 records passed, data/end-seed.json 946 records passed;') &&
        lastLine(a) === 'wrote apps/lungelot/contribution/dataset.json';
      return { ok, observed: (l || lastLine(a)).slice(0, 110) };
    },
  },
  {
    n: 15, dir: 'app', cmds: [{ cmd: 'npm run coverage' }],
    expected: 'PASS Default seed: 871 records (real 26, mixed 23, synthetic 822), 510 distinct dates ...; PASS End-of-window seed: 946 records (... synthetic 897), 545 distinct dates ...; PASS Smoke fixture ...: 95 records ...; PASS coverage report written (evidence/); the three files byte-identical',
    unchanged: [app('evidence/coverage-report.json'), app('evidence/coverage-report.md'), app('evidence/data/record-kinds.md')],
    check: ([a]) => {
      const need = ['PASS Default seed: 871 records (real 26, mixed 23, synthetic 822), 510 distinct dates in the window (primary 2025-01-01..2026-12-25), loaded = file true, retrievals 5/5',
        'PASS End-of-window seed: 946 records (real 26, mixed 23, synthetic 897), 545 distinct dates in the window (primary 2025-01-01..2026-12-31), loaded = file true, retrievals 5/5',
        'PASS Smoke fixture (source authored; not the evaluation dataset): 95 records (real 6, mixed 3, synthetic 86), 35 distinct dates in the window (primary 2025-04-07..2026-12-25), loaded = file true, retrievals 4/4',
        'PASS coverage report written (evidence/)'];
      const miss = need.filter((s) => !has(a, s));
      return { ok: a.status === 0 && miss.length === 0, observed: miss.length ? 'missing: ' + miss.map((s) => s.slice(0, 40)).join(' | ') : 'the four PASS lines present' };
    },
  },
  {
    n: 16, dir: 'app', cmds: [{ cmd: 'npm run perf' }],
    expected: 'PASS perf: default passed, 471768 B line, slowest ... ms; end passed, 507868 B line, slowest ... ms (every call under 1000 ms)',
    check: ([a]) => {
      const l = lineStarting(a, 'PASS perf') || lineStarting(a, 'FAIL perf');
      const m = l.match(/^PASS perf: default passed, 471768 B line, slowest ([\d.]+) ms; end passed, 507868 B line, slowest ([\d.]+) ms/);
      return { ok: a.status === 0 && !!m && Number(m[1]) < 1000 && Number(m[2]) < 1000, observed: l || lastLine(a) };
    },
  },
  {
    n: 17, dir: 'app', cmds: [{ cmd: 'npm run connected' }],
    expected: 'last line PASS: 77 Lungelot -> Messaging -> Mail / Files / Calendar checks over real MCP processes in 4 runs. (rewrites evidence/connected-trace.json)',
    check: ([a]) => {
      const t = 'PASS: 77 Lungelot -> Messaging -> Mail / Files / Calendar checks over real MCP processes in 4 runs.';
      const failed = a.lines.filter((l) => l.startsWith('FAILED')).length;
      return { ok: a.status === 0 && lastLine(a) === t && failed === 0, observed: lastLine(a) + (failed ? ' (' + failed + ' FAILED lines)' : '') };
    },
  },
  {
    n: 18, dir: 'app', cmds: [{ cmd: 'npm run default-seed' }],
    expected: 'PASS default: 446398 B, 871 records; load_seed line 471784 B; slowest call ... ms; 12/12 checks, PASS end: 482498 B, 946 records; load_seed line 507880 B; slowest call ... ms; 7/7 checks, PASS default-seed run (rewrites evidence/default-seed-run.json)',
    check: ([a]) => {
      const d = lineStarting(a, 'PASS default:'), e = lineStarting(a, 'PASS end:');
      const md = d.match(/^PASS default: 446398 B, 871 records; load_seed line 471784 B; slowest call ([\d.]+) ms; 12\/12 checks$/);
      const me = e.match(/^PASS end: 482498 B, 946 records; load_seed line 507880 B; slowest call ([\d.]+) ms; 7\/7 checks$/);
      const ok = a.status === 0 && !!md && !!me && Number(md[1]) < 1000 && Number(me[1]) < 1000 && lastLine(a) === 'PASS default-seed run';
      return { ok, observed: [d, e, lastLine(a)].filter(Boolean).join(' / ') };
    },
  },
  {
    n: 19, dir: 'app', cmds: [{ cmd: 'npm run permissions' }],
    expected: 'last line PASS: 21/21 permission checks (rewrites evidence/permissions.json, which records the Node version)',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === 'PASS: 21/21 permission checks', observed: lastLine(a) }),
  },
  {
    n: 20, dir: 'app', cmds: [{ cmd: 'npm run pictures:check' }],
    expected: 'draw-pictures --check PASS: 40 files (12 clubs, 3 cards, 21 icons) and gui/icon.svg equal what the script draws; gui/ byte-identical',
    unchanged: [app('gui')],
    check: ([a]) => {
      const t = 'draw-pictures --check PASS: 40 files (12 clubs, 3 cards, 21 icons) and gui/icon.svg equal what the script draws';
      return { ok: a.status === 0 && lastLine(a) === t, observed: lastLine(a) };
    },
  },
  {
    n: 21, dir: 'root', cmds: [{ cmd: 'npm run app:verify -- --app apps/lungelot --output .artifacts/lungelot.json' }],
    expected: 'exit 0; the report has "passed": true and 62 checks, all passed',
    check: ([a]) => verifyReport('lungelot.json', a),
  },
  {
    n: 22, dir: 'root', cmds: [{ cmd: 'npm run app:verify -- --app apps/lungelot --with examples/apps/mail --output .artifacts/lungelot-mail.json' }],
    expected: 'exit 0; the same 62 checks, all passed',
    check: ([a]) => verifyReport('lungelot-mail.json', a),
  },
  {
    n: 23, dir: 'root', cmds: [{ cmd: 'CAPTURE_OUT=.artifacts/lungelot-capture node apps/lungelot/evidence/capture.cjs', browser: true }],
    expected: 'last line PASS: 112 screenshots, 200 checks, 0 failed, 0 page errors -> .artifacts/lungelot-capture/screens (without CAPTURE_OUT it replaces evidence/screens and evidence/gui-sequences.json)',
    check: ([a]) => {
      const t = 'PASS: 112 screenshots, 200 checks, 0 failed, 0 page errors -> .artifacts/lungelot-capture/screens';
      return { ok: a.status === 0 && lastLine(a) === t, observed: lastLine(a) };
    },
  },
  {
    n: 24, dir: 'root', cmds: [{ cmd: 'npm run test:web' }, { cmd: 'npm run test:web:browser', browser: true }],
    expected: 'tests 5, pass 5, fail 0; then seven lines "<app>: N GUI checks passed": mail 17, calendar 17, files 14, messages 15, notes 17, tasks 13, contacts 13 (the shared Web Host suites; the Lungelot pages are row 23)',
    check: (rs) => {
      const a = rs[0];
      let ok = a.status === 0 && nodeCount(a, 'tests') === 5 && nodeCount(a, 'pass') === 5 && nodeCount(a, 'fail') === 0;
      const obs = ['test:web ' + counts(a)];
      if (rs[1]) {
        const g = rs[1].lines.filter((l) => /^\w+: \d+ GUI checks passed$/.test(l)).map((l) => l.replace(' GUI checks passed', ''));
        obs.push(g.length + ' GUI lines: ' + g.join(', '));
        ok = ok && rs[1].status === 0 && g.join(', ') === 'mail: 17, calendar: 17, files: 14, messages: 15, notes: 17, tasks: 13, contacts: 13';
      } else obs.push('browser suite skipped');
      return { ok, observed: obs.join('; ') };
    },
  },
  {
    n: 25, dir: 'root', cmds: [{ cmd: 'npm test' }],
    expected: 'exit 0; last line 22/22 stages passed. Report: .artifacts/summary.json (the repository\'s runtime suite)',
    check: ([a]) => ({ ok: a.status === 0 && lastLine(a) === '22/22 stages passed. Report: .artifacts/summary.json', observed: lastLine(a) }),
  },
];

function trunc(s, n) { s = String(s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 3) + '...' : s; }

const rows = [];
let failed = 0;
const started = new Date();
const before = snapshot(APP_REL);
console.log('Lungelot reproduction: rows ' + from + ' to ' + LAST + (skipInstall ? ', install skipped' : '') + (skipBrowser ? ', browser commands skipped' : '') +
  ', Node ' + process.version + ', started ' + started.toISOString() + '\n');

for (const s of steps) {
  if (s.n < from) continue;
  const cwd = s.dir === 'root' ? ROOT : APP;
  const cmdText = s.cmds.map((c) => c.cmd).join(' ; ') + '  (' + (s.dir === 'root' ? 'repository root' : APP_REL) + ')';
  const todo = s.cmds.filter((c) => !(skipBrowser && c.browser) && !(skipInstall && c.install));
  if (todo.length === 0) {
    rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed: 'skipped (' + (s.cmds.some((c) => c.install) && skipInstall ? '--skip-install' : '--skip-browser') + ')', result: 'SKIP', secs: 0 });
    console.log('[' + s.n + '] SKIP');
    continue;
  }
  const watch = s.unchanged ? new Map(s.unchanged.map((p) => [p, snapshot(p)])) : null;
  const t0 = Date.now();
  process.stdout.write('[' + s.n + '] ' + trunc(todo.map((c) => c.cmd).join(' ; '), 100) + ' ... ');
  const results = todo.map((c) => (c.fn ? c.fn(cwd) : run(c.cmd, cwd)));
  let { ok, observed } = s.check(results);
  if (s.cmds.length !== todo.length) observed += ' (' + (skipInstall && s.cmds.some((c) => c.install && !todo.includes(c)) ? 'install' : 'browser') + ' part skipped)';
  if (watch) {
    const changed = [];
    for (const [p, snap] of watch) changed.push(...changedBetween(snap, snapshot(p)));
    if (changed.length) { ok = false; observed += '; unexpected change: ' + changed.join(' '); } else observed += '; files unchanged';
  }
  if (!ok) {
    failed++;
    const tail = results.map((r) => r.lines.slice(-4).join(' / ')).join(' || ');
    observed += ' [output tail: ' + trunc(tail, 300) + ']';
  }
  const secs = Math.round((Date.now() - t0) / 1000);
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + secs + ' s)');
  rows.push({ n: s.n, cmd: cmdText, expected: s.expected, observed, result: ok ? 'PASS' : 'FAIL', secs });
}

const after = snapshot(APP_REL);
const all = changedBetween(before, after);
const diff = all.filter((p) => !under(p, EXPECTED_DIFF));
const diffExpected = 'only ' + EXPECTED_DIFF.map((p) => p.replace(APP_REL + '/', '')).join(', ') + ' may differ from the checkout';
const differing = all.filter((p) => under(p, EXPECTED_DIFF)).map((p) => p.replace(APP_REL + '/', ''));
if (diff.length) {
  failed++;
  rows.push({ n: 'files', cmd: 'SHA-256 snapshot of apps/lungelot before and after the run', expected: diffExpected, observed: 'unexpected: ' + diff.join(', '), result: 'FAIL', secs: 0 });
} else {
  rows.push({ n: 'files', cmd: 'SHA-256 snapshot of apps/lungelot before and after the run', expected: diffExpected, observed: 'no unexpected difference; differing: ' + (differing.length ? differing.join(', ') : 'none'), result: 'PASS', secs: 0 });
}

console.log('\n| row | command | expected | observed | result | s |\n| --- | --- | --- | --- | --- | ---: |');
for (const r of rows) {
  const cell = (x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  console.log('| ' + [r.n, '`' + cell(r.cmd) + '`', cell(trunc(r.expected, 200)), cell(trunc(r.observed, 420)), r.result, r.secs].join(' | ') + ' |');
}
const pass = rows.filter((r) => r.result === 'PASS').length;
const skip = rows.filter((r) => r.result === 'SKIP').length;
console.log('\nFinished ' + new Date().toISOString() + '. ' + pass + ' passed, ' + failed + ' failed' + (skip ? ', ' + skip + ' skipped' : '') +
  '. Files the checklist expects to change were left as they are; discard them in the clone, or delete the clone.');
process.exit(failed ? 1 : 0);
