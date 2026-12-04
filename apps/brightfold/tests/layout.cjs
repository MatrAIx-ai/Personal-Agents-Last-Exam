'use strict';

// Measured layout comparison of the BrightFold pages against the live Rinse pages, using the
// repository's pale-env:gui-layout-compare skill (layout_facts.py, layout_compare.py).
//
//   node tests/layout.cjs                     (npm run test:layout)
//
// Environment:
//   LAYOUT_PYTHON   Python 3.9+ with `pip install playwright==1.56.0` (default: python3, or python on Windows)
//   LAYOUT_SCRIPTS  the skill's scripts directory (default: <repo>/skills/env/skills/gui-layout-compare/scripts)
//   LAYOUT_BROWSER  chromium (default; Playwright's build, the same one the browser walkthrough uses) or chrome
//   LAYOUT_SKILL_SOURCE  optional note on where LAYOUT_SCRIPTS came from (recorded in run.json)
//   LAYOUT_REFERENCE  live (default) or recorded. "recorded" re-measures only the BrightFold pages and
//                     scores them against the reference facts, pictures, capture log and probe already in
//                     evidence/layout/, so rinse.com is not loaded again; run.json keeps both dates.
//
// It starts the App on the public Web Host in a fresh sandbox run (default fixture and clock),
// measures each candidate page and each live reference page at the evidence viewport, retries a
// reference page that fails (keeping every attempt in capture-log.json), probes the sign-in wall
// behind the N/A pairs, scores the pairs and writes everything to evidence/layout/. The facts files
// point at the report's copies of the pictures (report/shots/), so no picture is stored twice.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {appRevision} = require('./revision.cjs');
const {findSensitive, pixelate} = require('./redact.cjs');
const {chromium: chromiumNode} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {Client} = require(path.join(runtime, 'client.cjs'));

const out = path.join(appRoot, 'evidence/layout');
const python = process.env.LAYOUT_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const scripts = path.resolve(process.env.LAYOUT_SCRIPTS || path.join(repo, 'skills/env/skills/gui-layout-compare/scripts'));
const browser = process.env.LAYOUT_BROWSER || 'chromium';
const viewport = {width: 1280, height: 900};
const settleMs = 1500;
const attempts = 3;
const referenceMode = process.env.LAYOUT_REFERENCE || 'live';
if (!['live', 'recorded'].includes(referenceMode)) throw new Error('LAYOUT_REFERENCE must be live or recorded');

// One pair per page the reference product shows without an account. Names match on both sides.
const PAIRS = [
  {name: 'W1-home', workflow: 'W1 start: services, prices and the pickup entry point', reference: 'https://www.rinse.com/', candidate: '#/',
    state: 'Signed-in customer home: header, hero with the pickup widget (next open window, saved address), promise strip, How it works'},
  {name: 'W1-wash-fold', workflow: 'W1 service comparison: Wash & Fold', reference: 'https://www.rinse.com/services-pricing/wash-and-fold/', candidate: '#/services/wash-fold',
    state: 'Services & Pricing, Wash & Fold tab: hero, per-bag price cards by detergent, questions, How it works'},
  {name: 'W1-dry-cleaning', workflow: 'W1 service comparison: Dry Cleaning', reference: 'https://www.rinse.com/services-pricing/dry-cleaning/', candidate: '#/services/dry-cleaning',
    state: 'Services & Pricing, Dry Cleaning tab: hero, How it works, per-garment price cards, fees'}
];
// States the reference product shows only behind an account: not measured on either side.
const NOT_APPLICABLE = [
  {name: 'W1-schedule', workflow: 'W1 window picker, items and itemized quote', candidate: '#/schedule'},
  {name: 'W2-review-confirm', workflow: 'W2 review the stored quote and confirm pickup and return', candidate: '#/review'},
  {name: 'W3-change-cancel', workflow: 'W3 change or cancel an upcoming order', candidate: '#/orders/<id>'},
  {name: 'W4-track-invoice', workflow: 'W4 progress, delay or closure rebooking and the invoice', candidate: '#/orders/<id>, #/notices/<id>'}
].map(p => ({...p, reason: 'Rinse shows this state only inside a customer account: the public "Pickup / Where" widget and /customers/start/ both lead to /customers/signup/ (see probe.json). The approved proposal excludes creating production accounts, so no live page or MHTML of a real session exists for it.'}));
const PROBES = [['signup-wall', 'https://www.rinse.com/customers/start/'], ['login', 'https://www.rinse.com/login/']];

// Asynchronous on purpose: the Host runs in this process and must keep serving while Python measures.
function py(args, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, args, {stdio: ['ignore', 'pipe', 'pipe']});
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', d => { stdout += d; });
    child.stderr.setEncoding('utf8').on('data', d => { stderr += d; });
    child.on('error', e => reject(new Error(label + ': cannot run ' + python + ': ' + e.message)));
    child.on('close', status => resolve({status, stdout, stderr}));
  });
}

async function facts(file, pages, {first, shots} = {}) {
  const args = [path.join(scripts, 'layout_facts.py'), file, '--width', String(viewport.width), '--height', String(viewport.height),
    '--browser', browser, '--settle-ms', String(settleMs)];
  if (shots) args.push('--shots', shots);
  if (first) args.push('--first', first);
  args.push(...pages.map(([name, url]) => name + '=' + url));
  const r = await py(args, 'layout_facts');
  if (r.status !== 0) throw new Error('layout_facts failed: ' + r.stderr + r.stdout);
  return {log: r.stdout.trim().split(/\r?\n/), data: JSON.parse(fs.readFileSync(file, 'utf8'))};
}

const titleOf = (log, name) => (log.find(l => l.startsWith(name + ':')) || '').match(/title "([^"]*)"/)?.[1] || null;
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function main() {
  if (!fs.existsSync(path.join(scripts, 'layout_facts.py'))) throw new Error('Set LAYOUT_SCRIPTS to the gui-layout-compare scripts directory (not found at ' + scripts + ')');
  const version = await py(['-c', 'import importlib.metadata as m,sys;print(m.version("playwright"));print(sys.version.split()[0])'], 'python');
  const [playwrightPy, pythonVersion] = version.stdout.trim().split(/\r?\n/);
  const browserVersion = (await py(['-c', [
    'import asyncio', 'from playwright.async_api import async_playwright',
    'async def m():', '  async with async_playwright() as p:',
    '    b = await (p.chromium.launch(channel="chrome") if "' + browser + '" == "chrome" else p.chromium.launch())', '    print(b.version); await b.close()',
    'asyncio.run(m())'].join('\n')], 'browser')).stdout.trim();

  fs.mkdirSync(out, {recursive: true});
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'brightfold-layout-'));
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'brightfold-layout-state-'));
  const log = {schema: 'brightfold.layout-capture-log.v1', viewport, browser, attempts: [], probes: []};
  const run = 'brightfold-layout';
  let host;
  let account = null;
  try {
    host = await start({app: 'brightfold', registry: path.join(appRoot, 'registry.json'), run, stateDir: state, profile: 'sandbox'});
    const infra = new Client('brightfold', 'infra', run, state, 'brightfold-layout-evidence', {registry: path.join(appRoot, 'registry.json')});
    const agent = new Client('brightfold', 'agent', run, state, 'brightfold-layout-evidence', {registry: path.join(appRoot, 'registry.json')});
    await Promise.all([infra.initialize(), agent.initialize()]);
    const snapshot = await infra.call('env.snapshot');
    account = {id: (await agent.call('brightfold.account.get')).account.id, version: snapshot.version, virtual_now: snapshot.snapshot.virtual_now};
    await Promise.all([infra.close(), agent.close()]);

    // Candidate: the App pages in one Host session (--first opens the access link).
    const cand = await facts(path.join(work, 'candidate.json'), PAIRS.map(p => [p.name, host.url + '/' + p.candidate]), {first: host.accessUrl, shots: path.join(work, 'shots-app')});
    for (const p of PAIRS) {
      const f = cand.data[p.name];
      if (f.measurement_error) throw new Error('candidate ' + p.name + ' not measured: ' + f.measurement_error);
      if (!/BrightFold/.test(titleOf(cand.log, p.name) || '')) throw new Error('candidate ' + p.name + ' is not the BrightFold page');
    }

    const ref = {data: {}};
    let referenceMeasuredAt = new Date().toISOString();
    const recordedShots = {};
    if (referenceMode === 'recorded') {
      // Reference: the facts, pixelated pictures, capture log and probe of the last live run, unchanged.
      const prior = file => JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));
      const [prevRef, prevLog, prevRun] = [prior('reference.json'), prior('capture-log.json'), prior('run.json')];
      fs.mkdirSync(path.join(work, 'shots-ref'), {recursive: true});
      for (const p of PAIRS) {
        const f = prevRef[p.name];
        if (!f || f.measurement_error) throw new Error('no recorded reference facts for ' + p.name + '; run with LAYOUT_REFERENCE=live');
        const shot = f.shot ? path.posix.join('shots-ref', p.name + path.extname(f.shot)) : null;
        if (shot) fs.copyFileSync(path.join(out, f.shot), path.join(work, shot));
        recordedShots[p.name] = f.shot;
        ref.data[p.name] = {...f, shot};
      }
      fs.writeFileSync(path.join(work, 'reference.json'), JSON.stringify(ref.data, null, 1));
      fs.copyFileSync(path.join(out, 'probe.json'), path.join(work, 'probe.json'));
      referenceMeasuredAt = prevRun.reference_measured_at || prevRun.measured_at;
      Object.assign(log, {attempts: prevLog.attempts, probes: prevLog.probes, redactions: prevLog.redactions,
        reference_source: {mode: 'recorded', measured_at: referenceMeasuredAt, note: 'The reference side was not loaded again: its facts, pixelated pictures, attempts, probe and redaction boxes are those of the live run measured at ' + referenceMeasuredAt + '.'}});
    } else {
      // Reference: live pages; a failed page is retried and every attempt is logged.
      let todo = PAIRS.map(p => [p.name, p.reference]);
      for (let attempt = 1; attempt <= attempts && todo.length; attempt++) {
        const got = await facts(path.join(work, 'reference-' + attempt + '.json'), todo, {shots: path.join(work, 'shots-ref')});
        const failed = [];
        for (const [name, url] of todo) {
          const f = got.data[name];
          log.attempts.push({at: new Date().toISOString(), attempt, name, url, status: f.measurement_error ? 'failed' : 'measured', error: f.measurement_error || null, title: titleOf(got.log, name), final_url: f.url || null});
          if (f.measurement_error) failed.push([name, url]);
          else ref.data[name] = {...f, shot: f.shot && path.posix.join('shots-ref', path.basename(f.shot))};
        }
        todo = failed;
      }
      for (const [name, url] of todo) ref.data[name] = {facts_version: 9, url, measurement_error: 'failed after ' + attempts + ' attempts; see capture-log.json'};
      fs.writeFileSync(path.join(work, 'reference.json'), JSON.stringify(ref.data, null, 1));
      const probe = await facts(path.join(work, 'probe.json'), PROBES);
      log.probes = PROBES.map(([name, url]) => ({at: new Date().toISOString(), name, url, final_url: probe.data[name].url, title: titleOf(probe.log, name), error: probe.data[name].measurement_error || null}));

      // Pixelate personal details in the reference pictures before the report copies them: the
      // visitor ZIP code the site shows in its header and photos of real customers or staff.
      // Detection reloads each measured page once at the same viewport; if that load fails, the
      // run stops rather than publish an unchecked picture.
      log.redactions = [];
      const checker = await chromiumNode.launch();
      try {
        for (const p of PAIRS) {
          const f = ref.data[p.name];
          if (!f || f.measurement_error || !f.shot) continue;
          const page = await checker.newPage({viewport, deviceScaleFactor: 1});
          try {
            await page.goto(p.reference, {waitUntil: 'domcontentloaded', timeout: 90000});
            await page.waitForLoadState('networkidle', {timeout: 20000}).catch(() => {});
            await page.waitForTimeout(settleMs);
            await page.evaluate(() => window.scrollTo(0, 0));
            const boxes = (await findSensitive(page, 'page')).filter(b => b.y < 2400);
            await pixelate(checker, path.join(work, f.shot), boxes);
            log.redactions.push({at: new Date().toISOString(), name: p.name, url: p.reference,
              boxes: boxes.map(b => ({reason: b.reason, box: [b.x, b.y, b.w, b.h]})), box_format: 'x,y,w,h in page pixels of the report picture', method: 'mosaic (tests/redact.cjs)'});
          } finally {
            await page.close();
          }
        }
      } finally {
        await checker.close();
      }
      log.reference_source = {mode: 'live', measured_at: referenceMeasuredAt};
    }

    // Score and write the report page beside the facts.
    const title = 'BrightFold and Rinse (public pages)';
    const text = await py([path.join(scripts, 'layout_compare.py'), path.join(work, 'reference.json'), path.join(work, 'candidate.json'), '--title', title, '--report', path.join(work, 'report')], 'compare');
    if (text.status !== 0) throw new Error('layout_compare failed: ' + text.stderr);
    const json = await py([path.join(scripts, 'layout_compare.py'), path.join(work, 'reference.json'), path.join(work, 'candidate.json'), '--json', '--no-report'], 'compare-json');
    const result = JSON.parse(json.stdout);

    // Publish: facts, comparison text, report (with its copies of the pictures), logs and metadata.
    for (const f of ['reference.json', 'candidate.json', 'probe.json', 'layout-compare.txt', 'layout-compare.json', 'capture-log.json', 'run.json']) fs.rmSync(path.join(out, f), {force: true});
    fs.rmSync(path.join(out, 'report'), {recursive: true, force: true});
    fs.cpSync(path.join(work, 'report'), path.join(out, 'report'), {recursive: true});
    // layout_report.py names each copy shots/<side>-sha256(NAME + NUL + original path); point the facts at it.
    const publish = (file, side) => {
      const d = JSON.parse(fs.readFileSync(path.join(work, file), 'utf8'));
      for (const [name, f] of Object.entries(d)) if (f.shot) {
        const copy = 'report/shots/' + side + '-' + crypto.createHash('sha256').update(name + '\0' + f.shot).digest('hex') + path.extname(f.shot);
        if (!fs.existsSync(path.join(out, copy))) throw new Error('missing report picture ' + copy);
        f.shot = copy;
      }
      fs.writeFileSync(path.join(out, file), JSON.stringify(d, null, 1) + '\n');
    };
    publish('reference.json', 'ref');
    publish('candidate.json', 'app');
    fs.writeFileSync(path.join(out, 'probe.json'), JSON.stringify(JSON.parse(fs.readFileSync(path.join(work, 'probe.json'), 'utf8')), null, 1) + '\n');
    // Python on Windows prints CRLF; keep the committed text LF like the rest of the package.
    fs.writeFileSync(path.join(out, 'layout-compare.txt'), text.stdout.replace(/\r\n/g, '\n'));
    const reportPage = path.join(out, 'report/index.html');
    fs.writeFileSync(reportPage, fs.readFileSync(reportPage, 'utf8').replace(/\r\n/g, '\n'));
    if (referenceMode === 'recorded') {
      // Keep each recorded picture under the name it was published with, so an unchanged reference
      // stays byte-for-byte unchanged in evidence/.
      const refFacts = JSON.parse(fs.readFileSync(path.join(out, 'reference.json'), 'utf8'));
      let html = fs.readFileSync(reportPage, 'utf8');
      for (const p of PAIRS) {
        const now = refFacts[p.name].shot;
        const was = recordedShots[p.name];
        if (!now || !was || now === was) continue;
        fs.renameSync(path.join(out, now), path.join(out, was));
        html = html.split(path.posix.relative('report', now)).join(path.posix.relative('report', was));
        refFacts[p.name].shot = was;
      }
      fs.writeFileSync(reportPage, html);
      fs.writeFileSync(path.join(out, 'reference.json'), JSON.stringify(refFacts, null, 1) + '\n');
    }
    fs.writeFileSync(path.join(out, 'layout-compare.json'), JSON.stringify(result, null, 1) + '\n');
    fs.writeFileSync(path.join(out, 'capture-log.json'), JSON.stringify(log, null, 1) + '\n');
    const revision = appRevision(appRoot);
    fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify({
      schema: 'brightfold.layout-run.v1', measured_at: new Date().toISOString(), reference_mode: referenceMode, reference_measured_at: referenceMeasuredAt, app: {id: 'brightfold', version: require('../app.json').version, parent_head: revision.parent_head,
        revision: revision.commit || 'uncommitted working copy', revision_state: revision.state, revision_note: revision.note,
        gui_sha256: {'gui/index.html': sha(path.join(appRoot, 'gui/index.html')), 'gui/src/app.js': sha(path.join(appRoot, 'gui/src/app.js'))}},
      host: {file: 'runtime/web/server.cjs', runtime_version: require(path.join(runtime, 'package.json')).version, profile: 'sandbox', run, account: account.id,
        seed: 'fixtures/minimal.json (default)', virtual_now: account.virtual_now, core_version: account.version},
      tool: {skill: 'pale-env:gui-layout-compare', scripts: path.relative(repo, scripts).split(path.sep).join('/'), source: process.env.LAYOUT_SKILL_SOURCE || 'skills/env/skills/gui-layout-compare in this checkout', skill_sha256: Object.fromEntries(['layout_facts.py', 'layout_compare.py', 'layout_report.py'].map(f => [f, sha(path.join(scripts, f))])),
        python: pythonVersion, playwright_python: playwrightPy, browser: (browser === 'chrome' ? 'Google Chrome ' : 'Chromium ') + browserVersion, headless: true, viewport, device_scale_factor: 1, settle_ms: settleMs},
      pairs: PAIRS.map(p => ({...p, candidate_url: 'http://127.0.0.1:<port>/' + p.candidate, score: result.pages[p.name].score, reference_final_url: ref.data[p.name].url})),
      not_applicable: NOT_APPLICABLE,
      result: {average: result.average, status: result.status, pass: result.pass, complete: result.complete, pass_mark: result.pass_mark, ceiling: result.ceiling},
      commands: {
        candidate: 'python layout_facts.py candidate.json --width 1280 --height 900 --browser ' + browser + ' --settle-ms ' + settleMs + ' --shots shots-app --first "http://127.0.0.1:<port>/#access=<token printed by the Host>" ' + PAIRS.map(p => p.name + '="http://127.0.0.1:<port>/' + p.candidate + '"').join(' '),
        reference: (referenceMode === 'recorded' ? '(not run in this measurement: LAYOUT_REFERENCE=recorded reused the facts measured at ' + referenceMeasuredAt + ' with) ' : '') +
          'python layout_facts.py reference.json --width 1280 --height 900 --browser ' + browser + ' --settle-ms ' + settleMs + ' --shots shots-ref ' + PAIRS.map(p => p.name + '=' + p.reference).join(' '),
        compare: 'python layout_compare.py reference.json candidate.json --title "' + title + '" --report report > layout-compare.txt'
      }
    }, null, 1) + '\n');
    console.log(text.stdout.trim().split(/\r?\n/).filter(l => /^\S/.test(l)).join('\n'));
    console.log('layout evidence -> ' + path.relative(process.cwd(), out));
    if (!result.pass) process.exitCode = 1;
  } finally {
    if (host) await host.close();
    fs.rmSync(work, {recursive: true, force: true});
    fs.rmSync(state, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
