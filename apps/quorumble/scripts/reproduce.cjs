#!/usr/bin/env node
'use strict';
// One-command run of the independent reproduction checklist, section 7 of apps/quorumble/evidence/README.md: rows 2 to 19 in order (row 1
// is the clone itself), one progress line per row, then a table with the expected and observed result of each row.
// Every command writes only to $OUT (a new directory .artifacts/reproduce/<UTC time>, also holding report.json and each row's output in
// logs/), node_modules/ and the root's .artifacts/; nothing is written inside apps/quorumble. The fixture and the dataset have no output
// option, so rows 8 and 10 regenerate them in a copy of the package ($OUT/quorumble, row 7) and compare the results with the committed files.
// Comparisons (hashes, bytes, JSON, git status) are made here with Node.
//   node apps/quorumble/scripts/reproduce.cjs [--skip-browser] [--from N]      (npm run reproduce from apps/quorumble)
// Needs Node 18 or newer, git, a POSIX shell with cp, network access for row 3, and Chromium's system libraries for row 17.
const {spawnSync} = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');

const APP = path.resolve(__dirname, '..'), ROOT = path.resolve(APP, '..', '..'), APP_REL = 'apps/quorumble';
const FIRST = 2, LAST = 19;
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/reproduce.cjs [--skip-browser] [--from N]\n' +
    '  --skip-browser  skip the commands that need Chromium (the browser install in row 3, the capture in row 17)\n' +
    '  --from N        start at row N (' + FIRST + ' to ' + LAST + '); earlier rows are not run');
  process.exit(0);
}
const skipBrowser = args.includes('--skip-browser');
let from = FIRST;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--from') {from = Number(args[++i]); continue;}
  if (args[i] !== '--skip-browser') {console.error('Unknown argument ' + args[i] + ' (see --help)'); process.exit(2);}
}
if (!Number.isInteger(from) || from < FIRST || from > LAST) {console.error('--from needs an integer from ' + FIRST + ' to ' + LAST); process.exit(2);}

// $OUT: a new directory per run, so nothing is deleted and no earlier output is read.
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
fs.mkdirSync(path.join(ROOT, '.artifacts', 'reproduce'), {recursive:true});
let OUT = path.join(ROOT, '.artifacts', 'reproduce', stamp);
for (let k = 2; ; k++) {
  try {fs.mkdirSync(OUT); break;} catch (e) {if (e.code !== 'EEXIST') throw e; OUT = path.join(ROOT, '.artifacts', 'reproduce', stamp + '-' + k);}
}
const OUT_REL = path.relative(ROOT, OUT).split(path.sep).join('/'), COPY = path.join(OUT, 'quorumble'), LOGS = path.join(OUT, 'logs');
fs.mkdirSync(LOGS);

const env = {...process.env, OUT, GIT_OPTIONAL_LOCKS:'0', PATH:path.dirname(process.execPath) + path.delimiter + (process.env.PATH || '')};
for (const k of ['CAPTURE_OUT', 'CAPTURE_STAGING', 'PALE_REPORT_DIR', 'PALE_RUNTIME_ROOT']) delete env[k];

// Printed text never carries this machine's paths, user or host name.
const user = (() => {try {return os.userInfo().username;} catch (e) {return '';}})();
const masks = [[OUT, '$OUT'], [ROOT, '.'], [os.homedir(), '~'], [os.tmpdir(), '<tmp>'], [user, '<user>'], [os.hostname(), '<host>']].filter(([s]) => s && s.length > 3);
const mask = s => masks.reduce((t, [a, b]) => t.split(a).join(b), String(s));

function run(cmd, cwd, minutes) {
  const t0 = Date.now(), r = spawnSync(cmd, {cwd, env, shell:true, encoding:'utf8', maxBuffer:1 << 29, timeout:minutes * 60000, killSignal:'SIGKILL'});
  return {cmd, status:r.status === null ? -1 : r.status, error:r.error ? r.error.code || r.error.message : null, stdout:r.stdout || '', stderr:r.stderr || '', s:(Date.now() - t0) / 1000};
}
const git = argv => spawnSync('git', argv, {cwd:ROOT, env, encoding:'utf8'});
const lines = s => s.split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean);
const last = r => lines(r.stdout).slice(-1)[0] || '';
const tap = (r, key) => {const m = r.stdout.match(new RegExp('^[#\\u2139] ' + key + ' (\\d+)$', 'm')); return m ? Number(m[1]) : null;};
const jsonFrom = text => {const i = text.search(/^[{[]/m); if (i < 0) return null; try {return JSON.parse(text.slice(i));} catch (e) {return null;}};
const jsonLine = (r, start) => {const l = lines(r.stdout).find(x => x.startsWith(start)); try {return l ? JSON.parse(l) : null;} catch (e) {return null;}};
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJson = file => {try {return JSON.parse(fs.readFileSync(file, 'utf8'));} catch (e) {return null;}};
function tree(dir) {
  const out = new Map();
  const walk = d => {
    for (const e of fs.readdirSync(d, {withFileTypes:true}).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out.set(path.relative(dir, p).split(path.sep).join('/'), sha(p));
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
}
// The copy starts byte-identical to the package, so before rows 8 and 10 their files in the copy get an old modification time, and after
// the command each must have a newer one (rewritten).
const OLD = Date.parse('2000-01-01T00:00:00Z') / 1000;
const age = files => {for (const f of files) if (fs.existsSync(path.join(COPY, f))) fs.utimesSync(path.join(COPY, f), OLD, OLD);};
const stale = files => files.filter(f => !fs.existsSync(path.join(COPY, f)) || fs.statSync(path.join(COPY, f)).mtimeMs <= (OLD + 86400) * 1000);
const FIXTURE_FILES = ['fixtures/minimal.json', 'fixtures/binding.json', 'fixtures/clock.json', 'contribution/dataset.json'];
const GENERATED = ['data/default-seed.json', 'data/staged-schedule.json', 'data/timeline.json', 'data/partitions.json', 'data/manifest.json',
  ...fs.readdirSync(path.join(APP, 'data', 'briefs')).filter(f => f.endsWith('.json')).sort().map(f => 'data/briefs/' + f)];
const passedReport = file => {const j = readJson(path.join(OUT, file)); return !!j && j.passed === true;};
const treeDiff = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)).sort();
const gitStatus = () => {const r = git(['status', '--porcelain', '--untracked-files=all']); return r.status === 0 ? lines(r.stdout) : null;};
const startStatus = gitStatus(), startTree = tree(APP);

const BLOB = 'e69bdc4b3c0e84300dd2062fd2d226d97d981d42';
const CONTRACTS = 'Contracts match: schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json, ' +
  'schemas/router-message.schema.json, schemas/email-payload.schema.json, schemas/resources.schema.json, schemas/bundle.schema.json, schemas/asset-catalog.schema.json, ' +
  'schemas/asset-descriptor.schema.json, schemas/attachment-transfer.schema.json, schemas/dataset.schema.json, schemas/quality.schema.json';
const HASHES = [['data/default-seed.json', '0f2876db5601a5bd193191ff90e221977eb85eeb19bc8f180ae502db113b81c7'],
  ['data/staged-schedule.json', 'c57b9a960701e8021b47dfd82c34b135f84796c494591110b6997da147390ffa'],
  ['data/timeline.json', 'a62858a14d11946e6ab8eaeb9482a0724cdbc849c81fe53bcca337424cea9550']];
const SLICES = [['2026-01-15T08:30:00-06:00', 1987278, 837, 2032802, true], ['2026-04-14T08:30:00-05:00', 2223946, 1022, 2269471, false],
  ['2026-09-01T00:00:00-05:00', 2715441, 1373, 2760966, false]];
const sliceFile = clock => '"$OUT/slice-' + clock.slice(0, 10) + '.json"';
const CAPTURE_PASS = 'PASS: 111 screenshots, 433 checks, 56 sequences, 9 routes, 0 console errors, 0 page errors, 0 failed requests, 0 http errors, 0 csp violations, ' +
  'sweep 899 controls / 0 no-ops';
const COPY_CMD = 'cp -R apps/quorumble "$OUT/quorumble"';
const same = (got, want) => Object.keys(want).filter(k => JSON.stringify(got[k]) !== JSON.stringify(want[k]));
const listed = (got, want, bad) => bad.length ? 'differs: ' + bad.map(k => k + ' ' + JSON.stringify(got[k]) + ' (want ' + JSON.stringify(want[k]) + ')').join(', ') : '';

// Each row: n, step, dir ('root', 'app' or 'copy'), cmds [{cmd, browser, minutes}], prepare(), expected (text for the table), check(results) -> {ok, observed}.
const rows = [
  {n:2, step:'Approved proposal', dir:'root', cmds:[{cmd:'git hash-object proposals/environment/quorumble.md'}], expected:BLOB,
    check:([a]) => ({ok:a.status === 0 && a.stdout.trim() === BLOB, observed:a.stdout.trim()})},
  {n:3, step:'Install', dir:'root', cmds:[{cmd:'npm ci', minutes:20}, {cmd:'npx playwright install chromium-headless-shell', browser:true, minutes:20}],
    expected:'exit 0; Playwright 1.56.1 and headless Chromium installed',
    check:rs => {
      const pw = readJson(path.join(ROOT, 'node_modules/playwright/package.json'));
      return {ok:rs.every(r => r.status === 0) && !!pw && pw.version === '1.56.1', observed:'exit ' + rs.map(r => r.status).join(', ') + '; Playwright ' + (pw ? pw.version : 'missing')};
    }},
  {n:4, step:'Business tests', dir:'app', cmds:[{cmd:'npm test'}], expected:'tests 53, pass 53, fail 0',
    check:([a]) => ({ok:a.status === 0 && tap(a, 'tests') === 53 && tap(a, 'pass') === 53 && tap(a, 'fail') === 0,
      observed:'tests ' + tap(a, 'tests') + ', pass ' + tap(a, 'pass') + ', fail ' + tap(a, 'fail')})},
  {n:5, step:'Contract drift', dir:'app', cmds:[{cmd:'node scripts/build.cjs --check'}], expected:CONTRACTS,
    check:([a]) => ({ok:a.status === 0 && last(a) === CONTRACTS, observed:last(a)})},
  {n:6, step:'Event example', dir:'app', cmds:[{cmd:'npm run example'}],
    expected:'evt-3110: auto_delete days 120 -> 60; kickoff recording moved_to_trash at 2026-11-27T14:31:00Z by rule auto_delete; rec-tidewater-0914 trash due 2026-12-02T06:00:00Z',
    check:([a]) => {
      const j = jsonFrom(a.stdout) || {}, t = j.stored_rule_transition || {}, d = j.next_due || {};
      const got = {event:j.event, before:j.before && j.before.auto_delete.days, after:j.after && j.after.auto_delete.days, trashed:t.action + ' ' + t.at + ' ' + (t.acted_by || {}).rule,
        next:d.recording_id + ' ' + d.trash_due_at};
      const want = {event:'evt-3110', before:120, after:60, trashed:'moved_to_trash 2026-11-27T14:31:00Z auto_delete', next:'rec-tidewater-0914 2026-12-02T06:00:00Z'};
      const bad = same(got, want);
      return {ok:a.status === 0 && !bad.length, observed:listed(got, want, bad) || got.event + ': days ' + got.before + ' -> ' + got.after + '; ' + got.trashed + '; next ' + got.next};
    }},
  {n:7, step:'Package copy', dir:'root', cmds:[{cmd:COPY_CMD}], expected:'exit 0; $OUT/quorumble holds every file of apps/quorumble, byte for byte',
    check:([a]) => {
      const copy = tree(COPY), diff = treeDiff(tree(APP), copy);
      return {ok:a.status === 0 && copy.size > 0 && !diff.length, observed:'exit ' + a.status + '; ' + copy.size + ' files' + (diff.length ? ', differ: ' + diff.slice(0, 5).join(', ') : ', byte-identical')};
    }},
  {n:8, step:'Fixtures', dir:'copy', cmds:[{cmd:'npm run fixtures'}], prepare:() => age(FIXTURE_FILES),
    expected:'Wrote fixtures/minimal.json (86210 bytes, 46 records), binding.json and clock.json.; fixtures/ and contribution/dataset.json byte-identical',
    check:([a]) => {
      const want = 'Wrote fixtures/minimal.json (86210 bytes, 46 records), binding.json and clock.json.';
      const diff = treeDiff(tree(path.join(APP, 'fixtures')), tree(path.join(COPY, 'fixtures')));
      const [c, f] = [APP, COPY].map(d => fs.readFileSync(path.join(d, 'contribution/dataset.json')));
      const canon = b => {try {return JSON.stringify(JSON.parse(b.toString('utf8')));} catch (e) {return null;}};
      const old = stale(FIXTURE_FILES);
      return {ok:a.status === 0 && last(a) === want && !diff.length && c.equals(f) && !old.length,
        observed:last(a) + '; fixtures/ ' + (diff.length ? 'differ: ' + diff.join(', ') : 'byte-identical') + '; contribution/dataset.json ' +
          (c.equals(f) ? 'byte-identical' : canon(c) !== null && canon(c) === canon(f) ? 'the same JSON, other bytes' : 'different JSON') + (old.length ? '; not rewritten: ' + old.join(', ') : '')};
    }},
  {n:9, step:'Text completeness', dir:'app', cmds:[{cmd:'node scripts/text-status.cjs --strict'}], expected:'Total: 385 briefs, 381 drafted, 4 authored, 0 with placeholder text.',
    check:([a]) => ({ok:a.status === 0 && last(a) === 'Total: 385 briefs, 381 drafted, 4 authored, 0 with placeholder text.', observed:last(a)})},
  {n:10, step:'Dataset regeneration', dir:'copy', cmds:[{cmd:'node scripts/generate-dataset.cjs --require-text'}], prepare:() => age(GENERATED),
    expected:'exit 0; 3911998 B / 1876 records, 115 staged events, 0 placeholders; SHA-256 0f2876db..., c57b9a96..., a62858a1...; data/ byte-identical but manifest.json, equal apart from generated_with',
    check:([a]) => {
      const j = jsonFrom(a.stdout) || {}, got = HASHES.map(([f]) => (fs.existsSync(path.join(COPY, f)) ? sha(path.join(COPY, f)) : null));
      const diff = treeDiff(tree(path.join(APP, 'data')), tree(path.join(COPY, 'data'))), others = diff.filter(f => f !== 'manifest.json');
      const man = d => {const m = readJson(path.join(d, 'data/manifest.json')); if (!m) return [null, null]; const g = m.generated_with; delete m.generated_with; return [JSON.stringify(m), g];};
      const [mc] = man(APP), [mf, gw] = man(COPY);
      const counts = j.default_seed_bytes === 3911998 && j.records === 1876 && j.staged_events === 115 && Array.isArray(j.outside_ranges) && !j.outside_ranges.length && !!j.text && j.text.placeholder === 0;
      const hashesOk = HASHES.every(([, h], i) => got[i] === h), old = stale(GENERATED);
      return {ok:a.status === 0 && counts && hashesOk && !others.length && mc !== null && mc === mf && !old.length,
        observed:'exit ' + a.status + '; ' + j.default_seed_bytes + ' B / ' + j.records + ' records, ' + j.staged_events + ' staged events, ' + (j.text ? j.text.placeholder : '?') + ' placeholders; SHA-256 ' +
          got.map(h => (h || '?').slice(0, 8)).join(', ') + (hashesOk ? '' : ' (want ' + HASHES.map(([, h]) => h.slice(0, 8)).join(', ') + ')') + '; data/ ' +
          (others.length ? 'differs: ' + others.slice(0, 5).join(', ') : 'byte-identical') + '; manifest.json ' +
          (!diff.includes('manifest.json') ? 'byte-identical' : mc === mf ? 'differs only in generated_with (Node ' + (gw && gw.node) + ')' : 'differs beyond generated_with') +
          (old.length ? '; not rewritten: ' + old.slice(0, 5).join(', ') : '; ' + GENERATED.length + ' generated files rewritten')};
    }},
  {n:11, step:'Slices', dir:'app', cmds:SLICES.map(([clock]) => ({cmd:'node scripts/slice-seed.cjs --clock ' + clock + ' --out ' + sliceFile(clock)})),
    expected:SLICES.map(([c, b, r, l, f]) => c.slice(0, 10) + ' ' + b + ' B, ' + r + ' records, line ' + l + (f ? ' fits' : ' over 2 MiB')).join('; ') + '; schema and validateSeed passed, 0 placeholders',
    check:rs => {
      const bad = [], seen = [];
      rs.forEach((r, i) => {
        const [clock, bytes, records, line, fits] = SLICES[i], j = jsonLine(r, '{') || {}, file = path.join(OUT, 'slice-' + clock.slice(0, 10) + '.json');
        const ok = r.status === 0 && j.clock === clock && j.bytes === bytes && j.records === records && j.load_seed_line_bytes === line && j.fits_load_seed === fits &&
          j.seed_schema === 'passed' && j.validateSeed === 'passed' && j.placeholder_texts === 0 && fs.existsSync(file) && fs.statSync(file).size === bytes + 1;
        if (!ok) bad.push(clock.slice(0, 10));
        seen.push(clock.slice(0, 10) + ' ' + j.bytes + ' B, ' + j.records + ' records, line ' + j.load_seed_line_bytes + (j.fits_load_seed ? ' fits' : ' over 2 MiB'));
      });
      return {ok:!bad.length, observed:seen.join('; ') + (bad.length ? '; not as expected: ' + bad.join(', ') : '; all three valid, 0 placeholders')};
    }},
  {n:12, step:'Coverage', dir:'app', cmds:[{cmd:'node scripts/coverage-report.cjs --out "$OUT/coverage"'}],
    expected:'passed; 659 global dates; default seed 1876 records, 5585 dated entries (585/4885/115), 584 dates, 0 after the clock, real 0 / mixed 102 / synthetic 5483; 0 counts outside; coverage.json and coverage.md byte-identical',
    check:([a]) => {
      const j = jsonLine(a, '{') || {}, seed = (j.seeds || []).find(s => s.label === 'Default seed') || {};
      const got = {passed:j.passed, global:j.global_distinct_dates, records:seed.seed_records, dated:[seed.dated_entries, seed.scheduled, seed.activity, seed.staged], dates:seed.distinct_dates,
        after_clock:(j.seeds || []).map(s => s.after_clock).filter(n => n !== 0).length, partitions:seed.partitions, outside:j.counts_outside};
      const want = {passed:true, global:659, records:1876, dated:[5585, 585, 4885, 115], dates:584, after_clock:0, partitions:{real:0, mixed:102, synthetic:5483}, outside:[]};
      const bad = same(got, want), files = ['coverage.json', 'coverage.md'].filter(f => !fs.existsSync(path.join(OUT, 'coverage', f)) ||
        !fs.readFileSync(path.join(OUT, 'coverage', f)).equals(fs.readFileSync(path.join(APP, 'evidence', f))));
      return {ok:a.status === 0 && !bad.length && !files.length,
        observed:(listed(got, want, bad) || 'all values as expected, ' + (j.seeds || []).length + ' seeds with 0 after the clock') + '; ' + (files.length ? 'differ from evidence/: ' + files.join(', ') : 'coverage.json and coverage.md byte-identical')};
    }},
  {n:13, step:'Connected example', dir:'app', cmds:[{cmd:'node examples/connected.cjs "$OUT/connected-trace.json"'}],
    expected:'last line PASS: 41 Quorumble -> Mail / Calendar / Files / Contacts real MCP checks.; items 1-4 with 23, 6, 1 and 4 checks',
    check:([a]) => {
      const j = jsonLine(a, '{"passed"') || {}, items = (j.items || []).map(x => x.checks).join(',');
      const file = passedReport('connected-trace.json');
      return {ok:a.status === 0 && last(a) === 'PASS: 41 Quorumble -> Mail / Calendar / Files / Contacts real MCP checks.' && j.passed === true && items === '23,6,1,4' && file,
        observed:last(a) + ' (items ' + items + ')' + (file ? '' : '; $OUT/connected-trace.json missing or not passed')};
    }},
  {n:14, step:'Default seed through Core', dir:'app', cmds:[{cmd:'node examples/default-seed.cjs "$OUT/default-seed-run.json"', minutes:20}],
    expected:'PASSED: default seed data/default-seed.json 3911998 B / 1876 records via a registry copy at 2026-11-30T08:30:00-06:00 (env.load_seed line 3957524 B) ... 115/115 events committed (115 from data/staged-schedule.json) ... 31/31 checks',
    check:([a]) => {
      const l = lines(a.stdout).find(x => /^(PASSED|FAILED): /.test(x)) || '';
      const ok = a.status === 0 && l.startsWith('PASSED: default seed data/default-seed.json 3911998 B / 1876 records via a registry copy at 2026-11-30T08:30:00-06:00 (env.load_seed line 3957524 B);') &&
        l.includes('; 115/115 events committed (115 from data/staged-schedule.json),') && l.endsWith('; 31/31 checks') && passedReport('default-seed-run.json');
      const ev = (l.match(/\d+\/\d+ events committed/) || ['?'])[0];
      return {ok, observed:(l ? l.slice(0, l.indexOf(';') + 1) + ' ... ' + ev + ' ... ' + l.slice(l.lastIndexOf('; ') + 2) : last(a)) +
        (passedReport('default-seed-run.json') ? '' : '; $OUT/default-seed-run.json missing or not passed')};
    }},
  {n:15, step:'Permissions', dir:'app', cmds:[{cmd:'node examples/permissions-check.cjs "$OUT/permissions-check.json"'}], expected:'last line PASSED: 10/10 permission checks',
    check:([a]) => {
      const file = passedReport('permissions-check.json');
      return {ok:a.status === 0 && last(a) === 'PASSED: 10/10 permission checks' && file, observed:last(a) + (file ? '' : '; $OUT/permissions-check.json missing or not passed')};
    }},
  {n:16, step:'Public verifier', dir:'root', cmds:[{cmd:'npm run app:verify -- --app apps/quorumble --with examples/apps/mail --output "$OUT/app-verify.json"', minutes:20}],
    expected:'exit 0; report passed true; 56 checks, all passed; stages business and event-example passed',
    check:([a]) => {
      const rep = readJson(path.join(OUT, 'app-verify.json'));
      if (!rep) return {ok:false, observed:'exit ' + a.status + '; $OUT/app-verify.json unreadable'};
      const checks = Array.isArray(rep.checks) ? rep.checks : [], bad = checks.filter(c => c.status !== 'passed'), stages = (rep.stages || []).map(s => s.name + ' ' + s.status).join(', ');
      return {ok:a.status === 0 && rep.passed === true && checks.length === 56 && !bad.length && stages === 'business passed, event-example passed',
        observed:'exit ' + a.status + '; passed ' + rep.passed + '; ' + checks.length + ' checks, ' + bad.length + ' not passed; ' + (stages || 'no stages')};
    }},
  {n:17, step:'GUI capture and sweep', dir:'root', cmds:[{cmd:'CAPTURE_OUT="$OUT/capture" node apps/quorumble/evidence/capture.cjs', browser:true, minutes:90}],
    expected:'last line ' + CAPTURE_PASS + ' -> ' + '$OUT/capture/screenshots',
    check:([a]) => {
      const want = CAPTURE_PASS + ' → ' + path.relative(ROOT, path.join(OUT, 'capture', 'screenshots')).split(path.sep).join('/');
      return {ok:a.status === 0 && last(a).replace(' -> ', ' → ') === want, observed:last(a)};
    }},
  {n:18, step:'Runtime suite', dir:'root', cmds:[{cmd:'npm test', minutes:30}], expected:'exit 0; last line 22/22 stages passed. Report: .artifacts/summary.json',
    check:([a]) => ({ok:a.status === 0 && last(a) === '22/22 stages passed. Report: .artifacts/summary.json', observed:last(a)})},
];

function trunc(s, n) {s = String(s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 3) + '...' : s;}
const where = dir => (dir === 'root' ? 'repository root' : dir === 'app' ? APP_REL : '$OUT/quorumble');
const cwdOf = dir => (dir === 'root' ? ROOT : dir === 'app' ? APP : COPY);
function writeLog(n, results) {
  fs.writeFileSync(path.join(LOGS, 'row-' + n + '.log'), results.map(r => '$ ' + r.cmd + '\n' + r.stdout + (r.stderr ? '\n[stderr]\n' + r.stderr : '') +
    '\n[exit ' + r.status + (r.error ? ', ' + r.error : '') + ', ' + r.s.toFixed(1) + ' s]\n').join('\n'));
}

const started = new Date(), table = [];
let failed = 0;
console.log('Quorumble reproduction: rows ' + from + ' to ' + LAST + (skipBrowser ? ', browser commands skipped' : '') + ', Node ' + process.version + ', $OUT = ' + OUT_REL + '\n');
for (const s of rows) {
  if (s.n < from) continue;
  const todo = s.cmds.filter(c => !(skipBrowser && c.browser)), cmdText = s.cmds.map(c => c.cmd).join(' ; ');
  if (!todo.length) {
    table.push({n:s.n, step:s.step, dir:where(s.dir), cmd:cmdText, expected:s.expected, observed:'skipped (--skip-browser)', result:'SKIP', seconds:0});
    console.log('[' + s.n + '] SKIP (--skip-browser)');
    continue;
  }
  const t0 = Date.now();
  const shown = todo.map(c => c.cmd).join(' ; ');
  process.stdout.write('[' + s.n + '] ' + (shown.length > 110 && todo.length > 1 ? todo[0].cmd + ' (+' + (todo.length - 1) + ' more)' : trunc(shown, 110)) + ' ... ');
  if (s.dir === 'copy' && !fs.existsSync(COPY)) writeLog('copy', [run(COPY_CMD, ROOT, 5)]);
  if (s.prepare) s.prepare();
  const results = todo.map(c => run(c.cmd, cwdOf(s.dir), c.minutes || 15));
  writeLog(s.n, results);
  let ok, observed;
  try {({ok, observed} = s.check(results));} catch (e) {ok = false; observed = 'check failed: ' + e.message;}
  if (todo.length < s.cmds.length) observed += ' (browser part skipped)';
  if (!ok) {
    failed++;
    const tail = results.map(r => (r.error ? '[' + r.error + '] ' : '') + lines(r.stdout + '\n' + r.stderr).slice(-4).join(' / ')).join(' || ');
    observed += ' [output tail: ' + trunc(tail, 300) + ']';
  }
  const seconds = Math.round((Date.now() - t0) / 1000);
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + seconds + ' s)');
  table.push({n:s.n, step:s.step, dir:where(s.dir), cmd:cmdText, expected:s.expected, observed:mask(observed), result:ok ? 'PASS' : 'FAIL', seconds});
}

// Row 19: git status as at the start (empty in a fresh clone), and every file of the package with the SHA-256 it had at the start.
{
  const t0 = Date.now();
  process.stdout.write('[19] git status --short ... ');
  const endStatus = gitStatus(), changed = treeDiff(startTree, tree(APP));
  const sameStatus = !!startStatus && !!endStatus && JSON.stringify(endStatus) === JSON.stringify(startStatus), ok = sameStatus && !changed.length;
  const observed = (!startStatus || !endStatus ? 'git status failed' : endStatus.length ? endStatus.length + ' entries' + (sameStatus ? ', the same as at the start' : ' (at the start ' + startStatus.length + '): ' + endStatus.slice(0, 5).join(', ')) : 'nothing listed') +
    '; apps/quorumble ' + (changed.length ? 'changed: ' + changed.slice(0, 5).join(', ') : 'unchanged (' + startTree.size + ' files)');
  if (!ok) failed++;
  const seconds = Math.round((Date.now() - t0) / 1000);
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + seconds + ' s)');
  table.push({n:19, step:'Clean tree', dir:where('root'), cmd:'git status --short', expected:'nothing listed; every file under apps/quorumble unchanged', observed:mask(observed), result:ok ? 'PASS' : 'FAIL', seconds});
}

console.log('\n| row | step | command (directory) | expected | observed | result |\n| --- | --- | --- | --- | --- | --- |');
const cell = x => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
for (const r of table) console.log('| ' + [r.n, r.step, '`' + cell(r.cmd) + '` (' + r.dir + ')', cell(trunc(r.expected, 200)), cell(trunc(r.observed, 420)), r.result].join(' | ') + ' |');
const pass = table.filter(r => r.result === 'PASS').length, skip = table.filter(r => r.result === 'SKIP').length;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({schema:'quorumble.reproduce.v1', node:process.version, started_at:started.toISOString(), finished_at:new Date().toISOString(),
  from, skip_browser:skipBrowser, out:OUT_REL, passed:pass, failed, skipped:skip, rows:table}, null, 1) + '\n');
console.log('\n' + pass + ' passed, ' + failed + ' failed' + (skip ? ', ' + skip + ' skipped' : '') + '. Report and logs: ' + OUT_REL + '/report.json, ' + OUT_REL + '/logs/.');
process.exit(failed ? 1 : 0);
