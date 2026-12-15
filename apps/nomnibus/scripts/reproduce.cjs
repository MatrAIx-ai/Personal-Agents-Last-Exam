#!/usr/bin/env node
'use strict';
// Fresh-clone reproduction of the reviewer's commands (evidence/README.md §2). Clones a repository source (a git URL, or a local path
// cloned over file://) into a new temporary directory, checks out one commit and runs, in order: the contract check, the business
// tests, the catalog check, the generator and fixture checks, coverage, the default seed, the connected example, permissions,
// app:verify with Mail, and the GUI capture when Playwright resolves from the clone. Every output goes to $OUT, outside the clone.
// Expected values come from that commit's own committed evidence. Writes <out>/reproduce-<commit>-node<version>.md (paths relative to
// the clone; no absolute path, host or user name) and the step logs beside it.
//   node scripts/reproduce.cjs [--source URL|PATH] [--commit REV] [--out DIR] [--work DIR] [--keep] [--skip-capture]
// Defaults: this repository over file://, its HEAD, <repository>/.artifacts/reproduce, the system temporary directory.
const {spawnSync} = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');

const SELF_ROOT = path.resolve(__dirname, '../../..'), APP_REL = 'apps/nomnibus';
const opt = {source:null, commit:null, out:path.join(SELF_ROOT, '.artifacts', 'reproduce'), work:os.tmpdir(), keep:false, capture:true};
{
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--help' || k === '-h') {console.log('Usage: node scripts/reproduce.cjs [--source URL|PATH] [--commit REV] [--out DIR] [--work DIR] [--keep] [--skip-capture]'); process.exit(0);}
    else if (['--source', '--commit', '--out', '--work'].includes(k) && a[i + 1]) opt[k.slice(2)] = a[++i];
    else if (k === '--keep') opt.keep = true;
    else if (k === '--skip-capture') opt.capture = false;
    else {console.error('Unknown argument ' + k + ' (see --help)'); process.exit(2);}
  }
}

const env = {...process.env, GIT_OPTIONAL_LOCKS:'0', PATH:path.dirname(process.execPath) + path.delimiter + (process.env.PATH || '')};
for (const k of Object.keys(env)) if (/^(CAPTURE_|PALE_|GIT_(DIR|WORK_TREE|INDEX_FILE)$)/.test(k) || k === 'GITHUB_OUTPUT') delete env[k];

let source = opt.source || SELF_ROOT, sourceKind;
if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source) || /^[^/\\]+@[^/\\]+:/.test(source)) sourceKind = /^file:/i.test(source) ? 'a local repository, cloned over file://' : 'a git URL';
else {
  const abs = path.resolve(source);
  if (!fs.existsSync(abs)) {console.error('No such source path'); process.exit(2);}
  source = 'file://' + abs.split(path.sep).join('/');
  sourceKind = 'a local repository, cloned over file://';
}
const git = (argv, cwd) => spawnSync('git', argv, {cwd, env, encoding:'utf8', maxBuffer:1 << 26});
const commitWanted = opt.commit || (opt.source ? null : (git(['rev-parse', 'HEAD'], SELF_ROOT).stdout || '').trim() || null);

fs.mkdirSync(opt.work, {recursive:true});
const WORK = fs.mkdtempSync(path.join(path.resolve(opt.work), 'nomnibus-reproduce-'));
const REPO = path.join(WORK, 'repo'), OUT = path.join(WORK, 'out'), APP = path.join(REPO, APP_REL);
fs.mkdirSync(OUT);
const OUTDIR = path.resolve(opt.out);
fs.mkdirSync(OUTDIR, {recursive:true});

const user = (() => {try {return os.userInfo().username;} catch (e) {return '';}})();
const host = os.hostname();
const real = p => {try {return fs.realpathSync(p);} catch (e) {return p;}};
const masks = [];
for (const [p, to] of [[REPO, '.'], [OUT, '$OUT'], [WORK, '$WORK'], [OUTDIR, '<report dir>'], [SELF_ROOT, '<script repository>'], [os.homedir(), '~'], [os.tmpdir(), '<tmp>']])
  for (const q of new Set([p, real(p)])) masks.push([q, to]);
masks.push([user, '<user>'], [host, '<host>']);
if (host.split('.')[0].length > 5) masks.push([host.split('.')[0], '<host>']);
if (/^file:/i.test(source)) masks.push([source, '<source>']);
const MASKS = masks.filter(([s]) => s && s.length > 3).sort((a, b) => b[0].length - a[0].length);
const ABS = /(^|[\s'"`(=:,[])\/(?:home|tmp|var|private|Users|root|mnt|scratch|srv|data|opt|run)\/[^\s'"`)\]]*/g;
const mask = s => MASKS.reduce((t, [a, b]) => t.split(a).join(b), String(s)).replace(ABS, '$1<path>');

const readJson = f => {try {return JSON.parse(fs.readFileSync(f, 'utf8'));} catch (e) {return null;}};
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const lines = s => String(s).split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean);
const last = r => lines(r.stdout).slice(-1)[0] || '';
const tapIn = (text, key) => {const m = String(text).match(new RegExp('^[#\\u2139] ' + key + ' (\\d+)$', 'm')); return m ? Number(m[1]) : null;};
const jsonFrom = text => {const i = String(text).search(/^[{[]/m); if (i < 0) return null; try {return JSON.parse(text.slice(i));} catch (e) {return null;}};
const jsonLine = text => {for (const l of lines(text)) if (l.startsWith('{')) try {return JSON.parse(l);} catch (e) {/* next */} return null;};
const strip = (v, keys) => Array.isArray(v) ? v.map(x => strip(x, keys)) : v && typeof v === 'object' ?
  Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)).map(([k, x]) => [k, strip(x, keys)])) : v;
function diffs(a, b, p = '', out = []) {
  if (out.length >= 6) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const keys = Array.isArray(a) ? [...Array(Math.max(a.length, b.length)).keys()] : [...new Set([...Object.keys(a), ...Object.keys(b)])];
    for (const k of keys) diffs(a[k], b[k], Array.isArray(a) ? p + '[' + k + ']' : (p ? p + '.' : '') + k, out);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(p || '(whole file)');
  return out;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const differ = (name, a, b) => {const d = diffs(a, b); return d.length ? name + ' differs at ' + d.join(', ') : '';};
const ev = f => readJson(path.join(APP, 'evidence', f));
function dropColumn(md, header) {
  let col = -1;
  return md.split('\n').map(l => {
    if (!l.startsWith('|')) {col = -1; return l;}
    const cells = l.split('|');
    if (col < 0) {col = cells.findIndex(c => c.trim() === header); return l;}
    if (cells.length > col && !/^\s*:?-+:?\s*$/.test(cells[col])) cells[col] = ' ';
    return cells.join('|');
  }).join('\n');
}
function copyTree(from, to, skip) {
  fs.mkdirSync(to, {recursive:true});
  for (const e of fs.readdirSync(from, {withFileTypes:true})) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (skip(a)) continue;
    if (e.isDirectory()) copyTree(a, b, skip); else fs.copyFileSync(a, b);
  }
}

function run(cmd, args, cwd, minutes, extra) {
  const t0 = Date.now(), r = spawnSync(cmd, args, {cwd, env:{...env, ...(extra || {})}, encoding:'utf8', maxBuffer:1 << 29, timeout:minutes * 60000, killSignal:'SIGKILL'});
  return {status:r.status === null ? -1 : r.status, error:r.error ? r.error.code || r.error.message : r.signal || null, stdout:r.stdout || '', stderr:r.stderr || '', s:(Date.now() - t0) / 1000};
}
const node = process.execPath;
const show = (cmd, args) => [cmd === node ? 'node' : cmd, ...args.map(a => (/[\s"$]/.test(mask(a)) ? '"' + mask(a) + '"' : mask(a)))].join(' ');

// Step 1: the clone.
const started = new Date();
const commitShort = c => (c || 'HEAD').slice(0, 7);
const tag = 'reproduce-' + commitShort(commitWanted).replace(/[^\w.-]/g, '_') + '-node' + process.versions.node;
const LOGS = path.join(OUTDIR, tag + '.logs');
fs.mkdirSync(LOGS, {recursive:true});
const writeLog = (n, slug, cmdText, r) => fs.writeFileSync(path.join(LOGS, String(n).padStart(2, '0') + '-' + slug + '.log'),
  mask('$ ' + cmdText + '\n' + r.stdout + (r.stderr ? '\n[stderr]\n' + r.stderr : '') + '\n[exit ' + r.status + (r.error ? ', ' + r.error : '') + ', ' + r.s.toFixed(1) + ' s]\n'));
const table = [];
console.log('Nomnibus fresh-clone reproduction, Node ' + process.version + ', commit ' + (commitWanted || 'the source HEAD'));

let head = null, cloneOk = false, startTree = null, startStatus = null;
{
  const t0 = Date.now(), log = [];
  const c1 = run('git', ['clone', '--quiet', '--no-checkout', source, REPO], WORK, 30);
  log.push(['git clone --no-checkout <source> .', c1]);
  if (c1.status === 0) {
    const rev = commitWanted || 'HEAD';
    let c2 = run('git', ['-c', 'advice.detachedHead=false', 'checkout', '--quiet', '--detach', rev], REPO, 10);
    log.push(['git checkout --detach ' + rev, c2]);
    if (c2.status !== 0) {
      const f = run('git', ['fetch', '--quiet', 'origin', rev], REPO, 30);
      c2 = run('git', ['-c', 'advice.detachedHead=false', 'checkout', '--quiet', '--detach', 'FETCH_HEAD'], REPO, 10);
      log.push(['git fetch origin ' + rev, f], ['git checkout --detach FETCH_HEAD', c2]);
    }
    head = (git(['rev-parse', 'HEAD'], REPO).stdout || '').trim();
    const st = git(['status', '--porcelain', '--untracked-files=all'], REPO);
    startStatus = st.status === 0 ? lines(st.stdout) : null;
    cloneOk = c2.status === 0 && /^[0-9a-f]{40}$/.test(head) && (!/^[0-9a-f]{4,40}$/i.test(rev) || head.startsWith(rev.toLowerCase())) &&
      !!startStatus && !startStatus.length && fs.existsSync(APP);
  }
  fs.writeFileSync(path.join(LOGS, '01-clone.log'), mask(log.map(([c, r]) => '$ ' + c + '\n' + r.stdout + r.stderr + '[exit ' + r.status + ']\n').join('\n')));
  const files = cloneOk ? Number((git(['ls-files', APP_REL], REPO).stdout.match(/\n/g) || []).length) : 0;
  table.push({n:1, step:'Fresh clone', cmd:'git clone --no-checkout <source>; git checkout --detach ' + (commitWanted || 'HEAD'), dir:'new temporary directory',
    expected:'HEAD is the requested commit; git status empty', observed:cloneOk ? 'HEAD ' + head + '; git status empty; ' + files + ' tracked files in ' + APP_REL :
      'clone or checkout failed: ' + log.map(([, r]) => lines(r.stderr).slice(-2).join(' / ')).filter(Boolean).join(' || '), result:cloneOk ? 'PASS' : 'FAIL', s:Math.round((Date.now() - t0) / 1000)});
  console.log('[1] clone and checkout ... ' + (cloneOk ? 'PASS' : 'FAIL'));
}

let digestTree = null;
if (cloneOk) {
  try {({digestTree} = require(path.join(REPO, 'runtime/verify.cjs')));} catch (e) {digestTree = null;}
  startTree = digestTree ? digestTree(APP) : null;
}

const E = cloneOk ? {verify:ev('app-verify.json'), coverage:ev('coverage.json'), seed:ev('default-seed-run.json'), connected:ev('connected-trace.json'),
  perms:ev('permissions-check.json'), gui:ev('gui-sequences.json')} : {};
const need = (...keys) => {const miss = keys.filter(k => !E[k]); if (miss.length) throw new Error('committed evidence missing or unreadable: ' + miss.join(', '));};
const covSeed = label => ((E.coverage || {}).seeds || []).find(s => s.label === label) || {};
const loadedList = seeds => seeds.map(s => (s.load ? s.load.loaded : null)).join('/');
const businessOut = () => ((E.verify && E.verify.stages || []).find(s => s.name === 'business') || {}).output || '';
const tapCounts = text => ({tests:tapIn(text, 'tests'), pass:tapIn(text, 'pass'), fail:tapIn(text, 'fail'), skipped:tapIn(text, 'skipped')});

const pw = (() => {
  if (!opt.capture) return {ok:false, reason:'--skip-capture given'};
  try {
    const p = require.resolve('playwright/package.json', {paths:[path.join(APP, 'evidence')]});
    const v = (readJson(p) || {}).version;
    return {ok:true, version:v, via:real(p).startsWith(real(REPO) + path.sep) ? 'the clone\'s node_modules' : env.NODE_PATH ? 'NODE_PATH' : 'a node_modules folder outside the clone'};
  } catch (e) {return {ok:false, reason:'Playwright is not resolvable from the clone (a fresh clone has no node_modules; run npm ci at its root or set NODE_PATH)'};}
})();

const rows = [
  {n:2, step:'Contract drift', slug:'build-check', dir:'app', cmd:[node, ['scripts/build.cjs', '--check']], min:5,
    expected:() => 'exit 0; "Contracts match:" for every generated file, none unchecked',
    check:r => {const l = last(r), n = l.startsWith('Contracts match: ') ? l.slice(17).split(', ').length : 0;
      return {ok:r.status === 0 && n > 0 && !l.includes('Not checked'), observed:'exit ' + r.status + '; ' + (n ? 'Contracts match: ' + n + ' files' : l.slice(0, 160))};}},
  {n:3, step:'Business tests', slug:'npm-test', dir:'app', cmd:['npm', ['test']], min:10,
    // The verifier runs the tests on a copy outside the repository, where the runtime-dependent test skips; in the clone every test runs.
    expected:() => {need('verify'); const t = tapCounts(businessOut()); return 'tests ' + t.tests + ', pass ' + t.tests + ', fail 0, skipped 0 (the business stage of evidence/app-verify.json lists ' + t.tests + ' tests, ' + t.skipped + ' skipped outside the repository)';},
    check:r => {const want = tapCounts(businessOut()), got = tapCounts(r.stdout);
      return {ok:r.status === 0 && want.tests > 0 && got.tests === want.tests && got.pass === want.tests && got.fail === 0 && got.skipped === 0,
        observed:'exit ' + r.status + '; tests ' + got.tests + ', pass ' + got.pass + ', fail ' + got.fail + ', skipped ' + got.skipped};}},
  {n:4, step:'Catalog check', slug:'check-catalog', dir:'app', cmd:[node, ['scripts/check-catalog.cjs']], min:10,
    expected:() => {need('coverage'); const k = E.coverage.counts; return '0 failures; ' + ['ingredients', 'restaurants', 'components', 'dishes'].map(x => k[x].count + ' ' + x).join(', ') + ' (evidence/coverage.json counts)';},
    check:r => {
      const info = jsonLine(r.stdout) || {}, k = E.coverage.counts, keys = ['ingredients', 'restaurants', 'components', 'dishes'];
      const bad = keys.filter(x => info[x] !== k[x].count);
      return {ok:r.status === 0 && last(r) === 'check-catalog: 0 failures' && !bad.length,
        observed:last(r) + '; ' + keys.map(x => info[x] + ' ' + x).join(', ') + (bad.length ? '; differ: ' + bad.join(', ') : '')};
    }},
  {n:5, step:'Generator --check', slug:'generate-check', dir:'app', cmd:[node, ['scripts/generate-dataset.cjs', '--check']], min:15,
    expected:() => {need('coverage'); return 'exit 0; no drift; dataset counts, seed bytes, records and objects as in evidence/coverage.json; the ' + E.coverage.seeds.length + ' seed files match its SHA-256';},
    check:r => {
      const j = jsonFrom(r.stdout) || {}, cov = E.coverage, problems = [];
      const counts = Object.entries(cov.counts || {}).filter(([k, v]) => !j.counts || parseInt(j.counts[k], 10) !== v.count).map(([k]) => k);
      if (counts.length) problems.push('counts differ: ' + counts.join(', '));
      for (const s of j.sizes || []) {
        const c = cov.seeds.find(x => x.seed.path === APP_REL + '/' + s.seed);
        if (!c) {problems.push(s.seed + ' not in coverage'); continue;}
        if (s.bytes !== c.seed.bytes || s.records !== c.totals.records || s.objects !== c.totals.objects) problems.push(s.seed + ' bytes, records or objects differ');
      }
      const hashes = cov.seeds.filter(s => {const f = path.join(REPO, s.seed.path); return !fs.existsSync(f) || sha(f) !== s.seed.sha256;}).map(s => s.seed.path);
      if (hashes.length) problems.push('SHA-256 differs: ' + hashes.join(', '));
      const dflt = (j.sizes || []).find(s => s.seed === 'data/default-seed.json') || {};
      return {ok:r.status === 0 && Array.isArray(j.drift) && !j.drift.length && !!j.counts && (j.sizes || []).length > 0 && !problems.length,
        observed:'exit ' + r.status + '; drift ' + (j.drift ? j.drift.length ? j.drift.join(', ') : 'none' : '?') + '; default seed ' + dflt.bytes + ' B, ' + dflt.records + ' records; ' +
          (j.sizes || []).length + ' seeds; ' + Object.keys(j.counts || {}).length + ' counts; refused events ' + j.refused_events + (problems.length ? '; ' + problems.join('; ') : '; all equal to evidence, SHA-256 equal')};
    }},
  {n:6, step:'Fixture --check', slug:'fixture-check', dir:'app', cmd:[node, ['scripts/minimal-fixture.cjs', '--check']], min:5,
    expected:() => {need('coverage'); const m = covSeed('Minimal fixture'); return 'exit 0; Fixture matches; ' + m.seed.bytes + ' bytes, ' + m.totals.records + ' records (evidence/coverage.json)';},
    check:r => {const m = covSeed('Minimal fixture'), x = last(r).match(/\((\d+) bytes, (\d+) records\)/) || [];
      return {ok:r.status === 0 && last(r).startsWith('Fixture matches: ') && Number(x[1]) === m.seed.bytes && Number(x[2]) === m.totals.records,
        observed:'exit ' + r.status + '; ' + (last(r).startsWith('Fixture matches: ') ? 'Fixture matches; ' + x[1] + ' bytes, ' + x[2] + ' records' : last(r).slice(0, 160))};}},
  {n:7, step:'Coverage', slug:'coverage', dir:'app', cmd:[node, ['scripts/coverage-report.cjs', '--out', path.join(OUT, 'coverage')]], min:20,
    expected:() => {need('coverage'); return 'passed; ' + E.coverage.global.distinct_dates_in_window + ' distinct dates; loaded ' + loadedList(E.coverage.seeds) +
      '; coverage.json equal to evidence/coverage.json apart from load ms; coverage.md equal apart from the Load ms column';},
    check:r => {
      const got = readJson(path.join(OUT, 'coverage', 'coverage.json')), mdFile = path.join(OUT, 'coverage', 'coverage.md');
      if (!got) return {ok:false, observed:'exit ' + r.status + '; $OUT/coverage/coverage.json missing'};
      const d = differ('coverage.json', strip(got, ['ms']), strip(E.coverage, ['ms']));
      const md = fs.existsSync(mdFile) && dropColumn(fs.readFileSync(mdFile, 'utf8'), 'Load ms') === dropColumn(fs.readFileSync(path.join(APP, 'evidence/coverage.md'), 'utf8'), 'Load ms');
      return {ok:r.status === 0 && got.passed === true && !d && md, observed:'exit ' + r.status + '; passed ' + got.passed + '; ' + got.global.distinct_dates_in_window + ' distinct dates; loaded ' +
        loadedList(got.seeds) + '; ' + (d || 'coverage.json equal apart from load ms') + '; coverage.md ' + (md ? 'equal apart from Load ms' : 'differs')};
    }},
  {n:8, step:'Default seed through Core', slug:'default-seed', dir:'app', cmd:[node, ['examples/default-seed.cjs', path.join(OUT, 'default-seed-run.json')]], min:20,
    expected:() => {need('seed'); const s = E.seed; return 'passed; loaded ' + s.loads.map(l => l.loaded).join('/') + '; events ' + s.schedules.map(x => x.applied + ' of ' + x.of).join(', ') +
      '; ' + s.checks.filter(c => c.passed).length + '/' + s.checks.length + ' checks; equal to evidence/default-seed-run.json apart from ms and node';},
    check:r => {
      const got = readJson(path.join(OUT, 'default-seed-run.json'));
      if (!got) return {ok:false, observed:'exit ' + r.status + '; $OUT/default-seed-run.json missing'};
      const d = differ('report', strip(got, ['ms', 'node']), strip(E.seed, ['ms', 'node'])), slow = got.loads.filter(l => !(l.ms < 6000)).length;
      return {ok:r.status === 0 && got.passed === true && !d && !slow, observed:'exit ' + r.status + '; passed ' + got.passed + '; loaded ' + got.loads.map(l => l.loaded).join('/') + ' in ' +
        got.loads.map(l => l.ms).join('/') + ' ms; events ' + got.schedules.map(x => x.applied + ' of ' + x.of).join(', ') + '; ' + got.checks.filter(c => c.passed).length + '/' + got.checks.length +
        ' checks; ' + (d || 'equal apart from ms and node')};
    }},
  {n:9, step:'Connected example', slug:'connected', dir:'app', cmd:[node, ['examples/connected.cjs', path.join(OUT, 'connected-trace.json')]], min:15,
    expected:() => {need('connected'); const c = E.connected; return 'passed; ' + c.checks.filter(x => x.passed).length + '/' + c.checks.length + ' checks with the committed labels; items ' +
      c.items.map(i => i.item + ':' + i.checks).join(', ') + '; versions apart from node as committed';},
    check:r => {
      const got = readJson(path.join(OUT, 'connected-trace.json'));
      if (!got) return {ok:false, observed:'exit ' + r.status + '; $OUT/connected-trace.json missing'};
      const core = t => ({passed:t.passed, items:t.items, checks:t.checks.map(c => [c.item, c.label, c.passed]), versions:strip(t.versions, ['node'])});
      const d = differ('trace', core(got), core(E.connected)), rest = diffs(strip(got, ['checked_at', 'run_id', 'node']), strip(E.connected, ['checked_at', 'run_id', 'node']));
      return {ok:r.status === 0 && got.passed === true && !d, observed:'exit ' + r.status + '; passed ' + got.passed + '; ' + got.checks.filter(x => x.passed).length + '/' + got.checks.length +
        ' checks; items ' + got.items.map(i => i.item + ':' + i.checks).join(', ') + '; ' + (d || 'labels and results equal') + (rest.length ? ' (details differ at ' + rest.join(', ') + ')' : '; details equal apart from time, run id and node')};
    }},
  {n:10, step:'Permissions', slug:'permissions', dir:'app', cmd:[node, ['examples/permissions-check.cjs', path.join(OUT, 'permissions-check.json')]], min:10,
    expected:() => {need('perms'); return 'PASSED: ' + E.perms.checks.length + '/' + E.perms.checks.length + '; checks and details equal to evidence/permissions-check.json apart from node';},
    check:r => {
      const got = readJson(path.join(OUT, 'permissions-check.json'));
      if (!got) return {ok:false, observed:'exit ' + r.status + '; $OUT/permissions-check.json missing'};
      const d = differ('report', strip(got, ['node']), strip(E.perms, ['node']));
      return {ok:r.status === 0 && got.passed === true && !d, observed:last(r) + '; ' + (d || 'equal apart from node')};
    }},
  {n:11, step:'Public verifier', slug:'app-verify', dir:'root', cmd:['npm', ['run', 'app:verify', '--', '--app', APP_REL, '--with', 'examples/apps/mail', '--output', path.join(OUT, 'app-verify.json')]], min:20,
    expected:() => {need('verify'); const v = E.verify, t = tapCounts(businessOut());
      return 'passed; ' + v.checks.length + ' checks as committed; stages ' + v.stages.map(s => s.name + ' ' + s.status).join(', ') + ' (tests ' + t.tests + ', pass ' + t.pass +
        '); committed package_sha256 ' + v.package_sha256.slice(0, 12) + '... = this package without evidence/app-verify.json; the reported hash = this package';},
    check:r => {
      const got = readJson(path.join(OUT, 'app-verify.json'));
      if (!got) return {ok:false, observed:'exit ' + r.status + '; $OUT/app-verify.json unreadable'};
      const v = E.verify, pick = x => ({passed:x.passed, runtime:x.runtime_version, core:x.core_api_version, app:x.app_id + '@' + x.app_version, remaining:x.remaining,
        checks:x.checks.map(c => [c.name, c.status]), stages:x.stages.map(s => [s.name, s.status]), tests:tapCounts(((x.stages || []).find(s => s.name === 'business') || {}).output || ''),
        example:((x.stages || []).find(s => s.name === 'event-example') || {}).output});
      const d = differ('report', pick(got), pick(v));
      let full = '?', bare = '?';
      if (digestTree) {
        full = digestTree(APP);
        const copy = path.join(WORK, 'package-without-report', 'nomnibus');
        copyTree(APP, copy, p => path.relative(APP, p).split(path.sep).join('/') === 'evidence/app-verify.json');
        bare = digestTree(copy);
      }
      const hashOk = got.package_sha256 === full && bare === v.package_sha256;
      return {ok:r.status === 0 && got.passed === true && !d && hashOk, observed:'exit ' + r.status + '; passed ' + got.passed + '; ' + got.checks.filter(c => c.status === 'passed').length + '/' +
        got.checks.length + ' checks; stages ' + got.stages.map(s => s.name + ' ' + s.status).join(', ') + '; ' + (d || 'checks, stages, test counts and event output as committed') +
        '; reported ' + String(got.package_sha256).slice(0, 12) + '... ' + (got.package_sha256 === full ? '= this package' : '!= this package ' + full.slice(0, 12)) + '; without the report ' +
        bare.slice(0, 12) + '... ' + (bare === v.package_sha256 ? '= committed' : '!= committed ' + v.package_sha256.slice(0, 12))};
    }},
  {n:12, step:'GUI capture', slug:'capture', dir:'root', cmd:[node, [APP_REL + '/evidence/capture.cjs']], extra:{CAPTURE_OUT:path.join(OUT, 'capture')}, min:45, skip:pw.ok ? null : pw.reason,
    show:'CAPTURE_OUT="$OUT/capture" node ' + APP_REL + '/evidence/capture.cjs',
    expected:() => {need('gui'); const g = E.gui; return 'passed; ' + g.steps_passed + '/' + g.steps + ' steps, ' + g.checks + ' checks, ' + g.problems.length + ' page problems; steps, pages, times, versions and check labels as in evidence/gui-sequences.json; the committed screenshot names';},
    check:r => {
      const got = readJson(path.join(OUT, 'capture', 'gui-sequences.json'));
      if (!got) return {ok:false, observed:'exit ' + r.status + '; ' + last(r).slice(0, 200)};
      const core = g => ({passed:g.passed, steps:g.steps, steps_passed:g.steps_passed, checks:g.checks, problems:g.problems.length, playwright:g.playwright,
        sequence:g.sequence.map(s => [s.id, s.page, s.virtual_now, s.version, s.passed, (s.checks || []).map(c => c.label + ':' + c.passed)])});
      const d = differ('sequence', core(got), core(E.gui)), pngs = dir => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort() : []);
      const shots = same(pngs(path.join(OUT, 'capture', 'screenshots')), pngs(path.join(APP, 'evidence', 'screenshots')));
      return {ok:r.status === 0 && got.passed === true && !d && shots, observed:'exit ' + r.status + '; ' + got.steps_passed + '/' + got.steps + ' steps, ' + got.checks + ' checks, ' +
        got.problems.length + ' page problems; Playwright ' + got.playwright + ' via ' + pw.via + ', Chromium ' + got.chromium + '; ' + (d || 'sequence as committed') + '; ' +
        pngs(path.join(OUT, 'capture', 'screenshots')).length + ' screenshots' + (shots ? ', names as committed' : ', names differ')};
    }},
];

let failed = cloneOk ? 0 : 1;
for (const row of rows) {
  const [cmd, args] = row.cmd, cmdText = row.show || show(cmd, args), dir = row.dir === 'app' ? APP_REL : 'repository root';
  let expected;
  try {expected = cloneOk ? row.expected() : '(not run)';} catch (e) {expected = e.message;}
  if (!cloneOk || row.skip) {
    table.push({n:row.n, step:row.step, cmd:cmdText, dir, expected, observed:cloneOk ? 'skipped: ' + row.skip : 'not run: the clone failed', result:'SKIP', s:0});
    console.log('[' + row.n + '] ' + row.step + ' ... SKIP');
    continue;
  }
  process.stdout.write('[' + row.n + '] ' + cmdText + ' ... ');
  const r = run(cmd, args, row.dir === 'app' ? APP : REPO, row.min, row.extra);
  writeLog(row.n, row.slug, cmdText, r);
  let ok, observed;
  try {({ok, observed} = row.check(r));} catch (e) {ok = false; observed = 'check failed: ' + e.message;}
  if (expected.startsWith('committed evidence missing')) ok = false;
  if (!ok) {
    failed++;
    const tail = (r.error ? '[' + r.error + '] ' : '') + lines(r.stdout + '\n' + r.stderr).slice(-4).join(' / ');
    observed += ' [output tail: ' + (tail.length > 300 ? tail.slice(0, 297) + '...' : tail) + ']';
  }
  table.push({n:row.n, step:row.step, cmd:cmdText, dir, expected, observed, result:ok ? 'PASS' : 'FAIL', s:Math.round(r.s)});
  console.log((ok ? 'PASS' : 'FAIL') + ' (' + Math.round(r.s) + ' s)');
}

if (cloneOk) {
  const st = git(['status', '--porcelain', '--untracked-files=all'], REPO), endStatus = st.status === 0 ? lines(st.stdout) : null;
  const ign = git(['status', '--porcelain', '--ignored', '--untracked-files=normal'], REPO), ignored = lines(ign.stdout).filter(l => l.startsWith('!!')).map(l => l.slice(3));
  const endTree = digestTree ? digestTree(APP) : null, ok = !!endStatus && !endStatus.length && !!startTree && endTree === startTree;
  if (!ok) failed++;
  table.push({n:13, step:'Clean clone', cmd:'git status --porcelain --untracked-files=all', dir:'repository root', expected:'nothing listed; ' + APP_REL + ' byte-identical to the checkout (tree SHA-256)',
    observed:(endStatus ? endStatus.length ? endStatus.length + ' entries: ' + endStatus.slice(0, 5).join(', ') : 'nothing listed' : 'git status failed') + '; ' + APP_REL + ' ' +
      (endTree === startTree && startTree ? 'unchanged' : 'changed') + '; ignored paths present: ' + (ignored.length ? ignored.join(', ') : 'none'), result:ok ? 'PASS' : 'FAIL', s:0});
  console.log('[13] clean clone ... ' + (ok ? 'PASS' : 'FAIL'));
}

const finished = new Date(), cell = x => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const pass = table.filter(r => r.result === 'PASS').length, skip = table.filter(r => r.result === 'SKIP').length;
const npmV = (run('npm', ['--version'], WORK, 2).stdout || '').trim(), gitV = (git(['--version'], WORK).stdout || '').trim().replace(/^git version /, '');
const md = ['# Nomnibus fresh-clone reproduction', '',
  '- **Commit:** `' + (head || '?') + '`' + (commitWanted ? ' (requested `' + commitWanted + '`)' : '') + ', checked out detached in a new, empty clone; the script edits nothing in it (row 13 checks the package).',
  '- **Source:** ' + sourceKind + '. Only committed objects reach the clone; untracked or changed files of the source do not.',
  '- **Machine:** ' + os.type() + ' ' + os.release() + ' ' + os.arch() + '; Node ' + process.version + ', npm ' + npmV + ', git ' + gitV + '.',
  '- **GUI capture:** ' + (pw.ok ? 'Playwright ' + pw.version + ' resolved through ' + pw.via + (env.LD_LIBRARY_PATH ? '; LD_LIBRARY_PATH was set (Chromium libraries)' : '') : 'skipped: ' + pw.reason) + '.',
  '- **Run:** ' + started.toISOString().replace(/\.\d+Z$/, 'Z') + ' to ' + finished.toISOString().replace(/\.\d+Z$/, 'Z') + ' (UTC), `node ' + APP_REL + '/scripts/reproduce.cjs`.',
  '- **Paths** are relative to the clone root. `$OUT` is a new directory outside the clone that holds every output; no command writes into `' + APP_REL + '` (row 13).',
  '- **Expected** values come from the commit\'s own committed evidence (`' + APP_REL + '/evidence/`); timings, run IDs and the Node version are not compared.', '',
  '| # | Step | Command (directory) | Expected | Observed | Result | s |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...table.map(r => '| ' + [r.n, r.step, '`' + cell(r.cmd) + '` (' + r.dir + ')', cell(r.expected), cell(r.observed), r.result, r.s].join(' | ') + ' |'), '',
  '**' + pass + ' passed, ' + failed + ' failed' + (skip ? ', ' + skip + ' skipped' : '') + '.** Step logs: `' + tag + '.logs/`.', ''].join('\n');
const report = mask(md);
const leaks = [user, host, os.homedir(), REPO, WORK].filter(s => s && s.length > 3 && report.includes(s));
if (leaks.length || /(^|[\s'"`(=:,[])\/(home|tmp|Users)\//.test(report)) {console.error('The report still holds a machine path, host or user name; not written.'); process.exit(3);}
const file = path.join(OUTDIR, tag + '.md');
fs.writeFileSync(file, report);
console.log('\n' + report);
if (opt.keep || failed) console.log('Clone kept: ' + WORK);
else fs.rmSync(WORK, {recursive:true, force:true});
process.exit(failed ? 1 : 0);
