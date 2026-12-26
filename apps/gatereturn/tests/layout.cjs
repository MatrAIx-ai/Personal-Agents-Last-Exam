'use strict';

// Layout comparison with the pale-env:gui-layout-compare skill (skills/env/skills/gui-layout-compare).
// Starts the GateReturn pages on the public Web Host (fresh sandbox run), measures each page and its original at
// 1280x900 with the skill's layout_facts.py, scores the pairs with layout_compare.py and writes evidence/layout/:
// reference.json, candidate.json, layout-compare.txt, report/ (the HTML comparison page) and README.md.
//
// Originals: SEA, Odin and SFO pages are measured from MHTML files saved from live GET-only sessions (tests/reference.cjs,
// kept outside the repository: GATERETURN_ORIGINALS, default .artifacts/gatereturn-originals). Delta's form is
// measured live because its MHTML does not render (client-rendered page). Both sides run the skill's layout_facts.py
// unchanged through tests/layout_facts_readonly.py, which aborts any non-GET request to another host (the live
// original is only read) and prints the browser build; both sides use Playwright's Chromium (--browser chromium).
//   LAYOUT_PYTHON   Python 3.9+ with playwright (default: python3)
//   LAYOUT_SCRIPTS  the skill's scripts directory (default: skills/env/skills/gui-layout-compare/scripts)
// Usage: node apps/gatereturn/tests/layout.cjs [output-dir]

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {start} = require(path.join(runtime, 'web/server.cjs'));
const out = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/layout'));
const python = process.env.LAYOUT_PYTHON || 'python3';
const scripts = path.resolve(process.env.LAYOUT_SCRIPTS || path.join(repo, 'skills/env/skills/gui-layout-compare/scripts'));
const originals = path.resolve(process.env.GATERETURN_ORIGINALS || path.join(repo, '.artifacts/gatereturn-originals'));
const WIDTH = 1280;
const HEIGHT = 900;
const SETTLE = 3000;

// Each pair: the main page of a GUI workflow (or of a W1 entry point) and the original page in the same state.
const PAIRS = [
  {name: 'report', workflow: 'W1 (main page)', title: 'Report a lost item', candidate: '/report',
    reference: {file: 'odin-lost-item-inquiry.mhtml', url: 'https://sea.odinlf.com/lost-item-inquiry', what: 'SEA "Report Lost Items" form (Odin)'},
    state: 'Empty form, nothing typed, acknowledgement unticked.'},
  {name: 'report-onboard', workflow: 'W1 (airline desk)', title: 'Report an item left on board', candidate: '/airline/report',
    reference: {live: 'https://app.nettracer.aero/lf-pax/delta/report', url: 'https://app.nettracer.aero/lf-pax/delta/report', what: 'Delta "Lost Report" form (NetTracer)'},
    state: 'Empty form, nothing typed.'},
  {name: 'home', workflow: 'W1 (entry)', title: 'Airport Lost and Found', candidate: '/',
    reference: {file: 'sea-lost-and-found.mhtml', url: 'https://www.portseattle.org/services-amenities/lost-and-found', what: 'SEA Airport Lost and Found page'},
    state: 'Landing page, signed-in traveler with three past reports (GateReturn); public page (SEA).'},
  {name: 'desks', workflow: 'W1 (who handles what)', title: 'Desks and hours', candidate: '/desks',
    reference: {file: 'sfo-lost-and-found.mhtml', url: 'https://www.flysfo.com/lost-and-found', what: 'SFO Lost & Found page'},
    state: 'Information page, all sections collapsed.'}
];

// Pages without a measurable original, as the skill asks: recorded with the reason, omitted from both lists.
const NOT_MEASURED = [
  {workflow: 'W1 (airline desk entry)', page: '/airline', original: 'https://app.nettracer.aero/lf-pax/delta/landing',
    reason: 'Captured, but the skill cannot score it: the original page has no content column, card grid or list (four buttons and two headings), so layout_compare.py leaves the pair unscored. Shown as a screenshot pair in evidence/README.md.'},
  {workflow: 'W2 (main page: possible matches and proof)', page: '/reports/<reference>/matches',
    reason: 'The original shows a match only after a real lost-item report is filed with SEA or Delta and an item matching it is turned in; filing a false report on a public service is out of scope.'},
  {workflow: 'W3 (main page: return choices)', page: '/reports/<reference>/return',
    reason: 'SEA (Odin) and Delta (NetTracer) send the shipping checkout or pickup link by email after a verified match; it needs a real filed report.'},
  {workflow: 'W4 (main page: my reports and notices)', page: '/reports, /notices',
    reason: 'Delta\'s "Manage my report" needs a report number and the email of a real filed report (sign-in); SEA sends updates by email only.'}
];

function run(command, args) {
  return new Promise((resolve, reject) => {
    // UTF-8 mode: the skill writes its report with the platform default encoding, which is not UTF-8 on every Windows locale.
    const child = spawn(command, args, {stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8'}});
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(command + ' ' + args.join(' ') + ' exited ' + code + '\n' + stderr + stdout)));
  });
}

async function main() {
  const captures = JSON.parse(fs.readFileSync(path.join(originals, 'index.json'), 'utf8'));
  fs.mkdirSync(out, {recursive: true});
  for (const entry of fs.readdirSync(out)) fs.rmSync(path.join(out, entry), {recursive: true, force: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gatereturn-layout-'));
  const host = await start({app: 'gatereturn', registry: path.join(appRoot, 'registry.json'), run: 'gatereturn-layout', stateDir, profile: 'sandbox'});
  // Screenshots are recorded relative to the facts files, so they stay on the same drive (git-ignored .artifacts/).
  const work = path.join(repo, '.artifacts', 'gatereturn-layout-shots');
  fs.rmSync(work, {recursive: true, force: true});
  fs.mkdirSync(work, {recursive: true});
  try {
    const refArgs = PAIRS.map(p => p.name + '=' + (p.reference.live || new URL('file:///' + path.join(originals, p.reference.file).split(path.sep).join('/')).href));
    const candArgs = PAIRS.map(p => p.name + '=' + host.url + p.candidate);
    const common = ['--width', String(WIDTH), '--height', String(HEIGHT), '--settle-ms', String(SETTLE), '--browser', 'chromium'];
    const facts = path.join(__dirname, 'layout_facts_readonly.py');
    const refLog = await run(python, [facts, scripts, path.join(out, 'reference.json'), ...common, '--shots', path.join(work, 'ref'), ...refArgs]);
    const candLog = await run(python, [facts, scripts, path.join(out, 'candidate.json'), ...common, '--shots', path.join(work, 'app'), '--first', host.accessUrl, ...candArgs]);
    const logged = (log, pattern) => (log.match(pattern) || [])[1] || null;
    const browsers = {reference: logged(refLog, /^browser: (.+)$/m), candidate: logged(candLog, /^browser: (.+)$/m)};
    const blocked = {reference: Number(logged(refLog, /^blocked non-GET requests to other hosts: (\d+)/m)), candidate: Number(logged(candLog, /^blocked non-GET requests to other hosts: (\d+)/m))};
    if (!browsers.reference || browsers.reference !== browsers.candidate) throw new Error('Both sides must be measured by the same browser build: ' + JSON.stringify(browsers));
    const text = await run(python, [path.join(scripts, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'),
      '--title', 'GateReturn pages and the SEA, SFO and Delta originals', '--report', path.join(out, 'report')]);
    fs.writeFileSync(path.join(out, 'layout-compare.txt'), text);
    const {pages, ...summary} = JSON.parse(await run(python, [path.join(scripts, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'), '--json', '--no-report']));
    // Record no local paths, port or access token: candidate URLs use <port>, original files <originals>, and each
    // screenshot path points at its byte-identical copy in report/shots/ (the working shots directory is temporary).
    const crypto = require('node:crypto');
    const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const originalsUrl = new URL('file:///' + originals.split(path.sep).join('/')).href;
    const shots = path.join(out, 'report/shots');
    const copies = new Map(fs.readdirSync(shots).map(name => [digest(path.join(shots, name)), name]));
    for (const file of ['candidate.json', 'reference.json']) {
      const facts = JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));
      for (const row of Object.values(facts)) {
        if (row.url) row.url = row.url.replace(host.url, 'http://127.0.0.1:<port>').replace(originalsUrl, 'file:///<originals>').replace(originals, '<originals>');
        if (row.shot) {
          const source = path.resolve(out, row.shot);
          const copy = fs.existsSync(source) ? copies.get(digest(source)) : null;
          row.shot = copy ? 'report/shots/' + copy : null;
        }
      }
      fs.writeFileSync(path.join(out, file), JSON.stringify(facts, null, 1) + '\n');
    }
    for (const file of ['layout-compare.txt']) {
      // LF like every other file of the package (the skill writes the platform newline, CRLF on Windows).
      fs.writeFileSync(path.join(out, file), fs.readFileSync(path.join(out, file), 'utf8').replace(/\r\n/g, '\n').split(host.url).join('http://127.0.0.1:<port>'));
    }
    const clean = log => log.trim().replace(/\r\n/g, '\n').split(host.url).join('http://127.0.0.1:<port>')
      .split(repo).join('<repo>').split(repo.split(path.sep).join('/')).join('<repo>');
    const reportHtml = path.join(out, 'report/index.html');
    fs.writeFileSync(reportHtml, fs.readFileSync(reportHtml, 'utf8').replace(/\r\n/g, '\n').split(host.url).join('http://127.0.0.1:&lt;port&gt;'));
    const meta = {
      skill: 'pale-env:gui-layout-compare (skills/env/skills/gui-layout-compare at upstream main 4d815e7; unchanged since a53babc)', facts_logs: {reference: clean(refLog), candidate: clean(candLog)},
      browser: browsers.reference, blocked_external_writes: blocked,
      measured_at: new Date().toISOString(), viewport: {width: WIDTH, height: HEIGHT}, settle_ms: SETTLE, pass_mark: summary.pass_mark,
      host: 'runtime/web/server.cjs (public Web Host)', runtime_version: require(path.join(runtime, 'package.json')).version,
      run: 'gatereturn-layout (fresh sandbox run, account gate-maya / Maya Chen, clock 2027-02-02 08:00 UTC−08:00)',
      pairs: PAIRS.map(p => {
        const capture = captures.pages.find(row => row.final_url === p.reference.url || row.url === p.reference.url);
        return {...p, score: pages[p.name]?.score ?? null,
          reference: {...p.reference, captured_at: capture?.captured_at || null, mhtml_sha256: p.reference.file ? capture?.mhtml_sha256 || null : null,
            measured: p.reference.live ? 'live page at measurement time' : 'MHTML saved from a live GET-only session'}};
      }),
      not_measured: NOT_MEASURED, summary
    };
    fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(meta, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'README.md'), readme(meta, text));
    console.log(text.trim().split('\n').filter(line => /^\S+ +[0-9.]+ +\(|^average/.test(line)).join('\n'));
  } finally {
    await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    fs.rmSync(work, {recursive: true, force: true});
  }
}

function readme(meta, text) {
  const score = name => (text.match(new RegExp('^' + name + ' +([0-9.]+)', 'm')) || [])[1] || 'unscored';
  const verdict = (text.trim().split('\n').at(-1) || '').trim();
  const lines = [
    '# GateReturn layout comparison', '',
    'Measured with the `pale-env:gui-layout-compare` skill from `skills/env/skills/gui-layout-compare/` (upstream main `4d815e7`; the skill is unchanged since `a53babc`). ' +
      'Open [`report/index.html`](report/index.html) from a checkout to see each page beside its original with the score; GitHub shows HTML as source.', '',
    '**Result:** `' + verdict + '`', '',
    '| Pair | Workflow | GateReturn page | Original page (measured from) | Captured (UTC) | Score |', '| --- | --- | --- | --- | --- | --- |',
    ...meta.pairs.map(p => '| `' + p.name + '` | ' + p.workflow + ' | `' + p.candidate + '` | ' + p.reference.what + ': ' + p.reference.url + ' (' + p.reference.measured + ') | ' +
      (p.reference.captured_at || '-') + ' | ' + score(p.name) + ' |'), '',
    'Same state on both sides: ' + meta.pairs.map(p => '`' + p.name + '`: ' + p.state).join(' '), '',
    '## Pages without a measured original', '',
    'Following the skill, these are left out of both measurement lists and recorded here; their GateReturn screenshots are in `../browser/` and beside the reason in `../README.md`.', '',
    '| Workflow | GateReturn page | Reason |', '| --- | --- | --- |',
    ...meta.not_measured.map(row => '| ' + row.workflow + ' | `' + row.page + '` | ' + row.reason + ' |'), '',
    '## How it was measured', '',
    '- Viewport ' + meta.viewport.width + 'x' + meta.viewport.height + ', settle time ' + meta.settle_ms + ' ms, pass mark ' + meta.pass_mark + ', facts version 9. Browser on both sides: ' + meta.browser + ' (Playwright for Python, `--browser chromium`).',
    '- Read-only originals: the skill\'s `layout_facts.py` runs unchanged through `tests/layout_facts_readonly.py`, which aborts any request to another host that is not GET or HEAD. Blocked during this run: ' + meta.blocked_external_writes.reference + ' on the original side, ' + meta.blocked_external_writes.candidate + ' on the GateReturn side (the local Host is not affected).',
    '- Host: ' + meta.host + ', runtime ' + meta.runtime_version + '. Run: ' + meta.run + '.',
    '- Originals: SEA, Odin and SFO pages from MHTML files saved by `tests/reference.cjs` in a live GET-only session (nothing typed or submitted). ' +
      'The MHTML files are kept outside the repository (`.artifacts/gatereturn-originals/`, not committed). Delta\'s form is measured live: its MHTML snapshot does not render the page (client-rendered).',
    '- Measured at ' + meta.measured_at + '.', '',
    'Commands as run (from the repository root; `node apps/gatereturn/tests/layout.cjs` runs all of them). `layout_facts_readonly.py` passes its arguments to the skill\'s `layout_facts.py` unchanged:', '',
    '```sh',
    'python3 apps/gatereturn/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/gatereturn/evidence/layout/reference.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/ref ' +
      meta.pairs.map(p => p.name + '=' + (p.reference.live ? p.reference.live : 'file:///<originals>/' + p.reference.file)).join(' '),
    'python3 apps/gatereturn/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/gatereturn/evidence/layout/candidate.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/app --first "http://127.0.0.1:<port>/#access=<token>" ' +
      meta.pairs.map(p => p.name + '=http://127.0.0.1:<port>' + p.candidate).join(' '),
    'python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/gatereturn/evidence/layout/reference.json apps/gatereturn/evidence/layout/candidate.json --title "GateReturn pages and the SEA, SFO and Delta originals" --report apps/gatereturn/evidence/layout/report > apps/gatereturn/evidence/layout/layout-compare.txt',
    '```', '',
    'The page URLs on the GateReturn side are recorded with `<port>` because the Host picks a free port per start; the access token is not recorded. `run.json` holds the same data as this file.', ''
  ];
  return lines.join('\n');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
