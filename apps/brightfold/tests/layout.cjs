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
// It starts the App on the public Web Host in a fresh sandbox run (default seed data/evaluation.json and its clock, signed out),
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
    state: 'Public home, signed out: header with Log in and Sign up, hero with the pickup widget (next open window, "Add address"), promise strip, How it works'},
  {name: 'W1-wash-fold', workflow: 'W1 service comparison: Wash & Fold', reference: 'https://www.rinse.com/services-pricing/wash-and-fold/', candidate: '#/services/wash-fold',
    state: 'Services & Pricing, Wash & Fold tab: hero, per-bag price cards, questions, How it works'},
  {name: 'W1-dry-cleaning', workflow: 'W1 service comparison: Dry Cleaning', reference: 'https://www.rinse.com/services-pricing/dry-cleaning/', candidate: '#/services/dry-cleaning',
    state: 'Services & Pricing, Dry Cleaning tab: hero, How it works, the price list in cards under its headings (Tops, Bottoms, Full body, Household, Accessories), fees'}
];
// Rinse's Log in and Sign up pages are public too. Their facts and full-page pictures were measured read-only on
// 2026-12-22T03:32Z (evidence/layout/auth-reference.json, evidence/reference/R14 and R15). The skill cannot score them (they hold
// no content column wider than the form, card grid or list), so the BrightFold pages are measured now and set beside them,
// unscored (auth-facts.json). In live mode they are measured again.
const PROBE_PAIRS = [
  {name: 'AUTH-login', workflow: 'Log in (its own page, as on Rinse)', reference: 'https://www.rinse.com/accounts/login/', probe: 'login', candidate: '#/login',
    state: 'Log in, signed out: "Welcome back!", one narrow centered column, email, password, Log in, the Sign up link; header with the wordmark only'},
  {name: 'AUTH-signup', workflow: 'Sign up (where the pickup widget leads)', reference: 'https://www.rinse.com/customers/start/', probe: 'signup', candidate: '#/signup',
    state: 'Sign up step 1, signed out: "Let\'s get started!", one narrow centered column, name, phone, email, password, Continue; a Log in link at the top right'}
];
// States the reference product shows only behind an account: not measured on either side. The author captured
// Rinse's scheduler with a new account of their own (R16 to R21, screenshots in evidence/reference/), but the skill
// scores only a live page or an MHTML of a session, and none was kept; those pairs are compared by eye
// (evidence/comparison.md, evidence/side-by-side/scheduler.jpg). The order states exist only after a real order.
const SCREENSHOT_ONLY = 'The skill scores only a live page or an MHTML of a session; only screenshots were kept, so the pair is compared by eye in evidence/comparison.md and evidence/side-by-side/scheduler.jpg.';
const NOT_APPLICABLE = [
  {name: 'W1-schedule', workflow: 'W1 window picker, items and itemized quote', candidate: '#/schedule',
    reason: 'Rinse\'s scheduler (/customers/signup/sp-schedule) opens only inside an account. The author captured it with a new account of their own (R17 to R20). ' + SCREENSHOT_ONLY},
  {name: 'W2-review-confirm', workflow: 'W2 review the stored quote and confirm pickup and return', candidate: '#/review',
    reason: 'Rinse has no review step: its step 3/3 (/customers/signup/address, R21) asks for the address, and Schedule pickup books at once; it was captured without pressing it. ' + SCREENSHOT_ONLY},
  {name: 'W3-change-cancel', workflow: 'W3 change or cancel an upcoming order', candidate: '#/orders/<id>',
    reason: 'Rinse shows an upcoming order only after a real order has been placed. The author went through scheduling without booking (R16 to R21), so no order exists; the App Store images R13 and the FAQ R08 remain the references (agreed 2026-12-03).'},
  {name: 'W4-track-invoice', workflow: 'W4 progress, delay or closure rebooking and the invoice', candidate: '#/orders/<id>, #/notices/<id>',
    reason: 'Tracking and receipts exist only for a real order. No order was placed (see W3); the App Store image R12 and the FAQ pages R10 and R11 remain the references (agreed 2026-12-03).'}
];
const PROBES = [['signup-wall', 'https://www.rinse.com/customers/start/'], ['login', 'https://www.rinse.com/accounts/login/']];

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
    const cand = await facts(path.join(work, 'candidate.json'), [...PAIRS, ...PROBE_PAIRS].map(p => [p.name, host.url + '/' + p.candidate]), {first: host.accessUrl, shots: path.join(work, 'shots-app')});
    // The Log in and Sign up pages go to auth-facts.json, not to the scored candidate file.
    const authCandidate = Object.fromEntries(PROBE_PAIRS.map(p => [p.name, cand.data[p.name]]));
    for (const p of PROBE_PAIRS) delete cand.data[p.name];
    fs.writeFileSync(path.join(work, 'candidate.json'), JSON.stringify(cand.data, null, 1));
    for (const p of [...PAIRS, ...PROBE_PAIRS]) {
      const f = cand.data[p.name] || authCandidate[p.name];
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

    // Log in and Sign up: the BrightFold page's facts beside Rinse's (unscored): recorded in auth-reference.json, or measured live.
    let authReference = JSON.parse(fs.readFileSync(path.join(out, 'auth-reference.json'), 'utf8'));
    if (referenceMode === 'live') {
      const live = await facts(path.join(work, 'auth-reference.json'), PROBE_PAIRS.map(p => [p.probe, p.reference]), {shots: path.join(work, 'shots-auth')});
      authReference = {...authReference, measured_at: new Date().toISOString(), ...Object.fromEntries(PROBE_PAIRS.map(p => [p.probe, {...live.data[p.probe], shot: null, title: titleOf(live.log, p.probe)}]))};
    }
    const probeFacts = authReference;
    const pick = f => f && {columns: f.columns, top_h: f.top?.h, side_w: f.side?.w, pictures: f.pictures, type: f.type, palette: f.palette, scroll_h: f.scroll_h};
    const authFacts = {schema: 'brightfold.auth-layout-facts.v1', note: 'Not scored by gui-layout-compare (the pages hold no content column wider than the form, card grid or list). Rinse\'s facts: auth-reference.json, measured at ' +
      authReference.measured_at + ' (pictures evidence/reference/R14 and R15). The BrightFold pages are measured now, signed out, at the same viewport.',
      pairs: PROBE_PAIRS.map(p => ({name: p.name, workflow: p.workflow, reference: p.reference, candidate: p.candidate, state: p.state,
        rinse: pick(probeFacts[p.probe]), rinse_shot: probeFacts[p.probe].shot || null, rinse_title: probeFacts[p.probe].title || null, brightfold: pick(authCandidate[p.name]), brightfold_shot: authCandidate[p.name].shot ? 'report/shots/auth-' + p.name + path.extname(authCandidate[p.name].shot) : null}))};

    // Score and write the report page beside the facts.
    const title = 'BrightFold and Rinse (public pages)';
    const text = await py([path.join(scripts, 'layout_compare.py'), path.join(work, 'reference.json'), path.join(work, 'candidate.json'), '--title', title, '--report', path.join(work, 'report')], 'compare');
    if (text.status !== 0) throw new Error('layout_compare failed: ' + text.stderr);
    const json = await py([path.join(scripts, 'layout_compare.py'), path.join(work, 'reference.json'), path.join(work, 'candidate.json'), '--json', '--no-report'], 'compare-json');
    const result = JSON.parse(json.stdout);

    // Publish: facts, comparison text, report (with its copies of the pictures), logs and metadata.
    for (const f of ['reference.json', 'candidate.json', 'probe.json', 'auth-facts.json', 'layout-compare.txt', 'layout-compare.json', 'capture-log.json', 'run.json']) fs.rmSync(path.join(out, f), {force: true});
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
    for (const p of authFacts.pairs) if (p.brightfold_shot) fs.copyFileSync(path.join(work, authCandidate[p.name].shot), path.join(out, p.brightfold_shot));
    fs.writeFileSync(path.join(out, 'auth-facts.json'), JSON.stringify(authFacts, null, 1) + '\n');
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
        seed: 'data/evaluation.json (default seed, signed out)', virtual_now: account.virtual_now, core_version: account.version},
      tool: {skill: 'pale-env:gui-layout-compare', scripts: path.relative(repo, scripts).split(path.sep).join('/'), source: process.env.LAYOUT_SKILL_SOURCE || 'skills/env/skills/gui-layout-compare in this checkout', skill_sha256: Object.fromEntries(['layout_facts.py', 'layout_compare.py', 'layout_report.py'].map(f => [f, sha(path.join(scripts, f))])),
        python: pythonVersion, playwright_python: playwrightPy, browser: (browser === 'chrome' ? 'Google Chrome ' : 'Chromium ') + browserVersion, headless: true, viewport, device_scale_factor: 1, settle_ms: settleMs},
      pairs: PAIRS.map(p => ({...p, candidate_url: 'http://127.0.0.1:<port>/' + p.candidate, score: result.pages[p.name].score, reference_final_url: ref.data[p.name].url})),
      unscored_facts: PROBE_PAIRS.map(p => ({name: p.name, candidate: p.candidate, reference: p.reference, file: 'auth-facts.json'})),
      not_applicable: NOT_APPLICABLE,
      result: {average: result.average, status: result.status, pass: result.pass, complete: result.complete, pass_mark: result.pass_mark, ceiling: result.ceiling},
      commands: {
        candidate: 'python layout_facts.py candidate.json --width 1280 --height 900 --browser ' + browser + ' --settle-ms ' + settleMs + ' --shots shots-app --first "http://127.0.0.1:<port>/#access=<token printed by the Host>" ' + [...PAIRS, ...PROBE_PAIRS].map(p => p.name + '="http://127.0.0.1:<port>/' + p.candidate + '"').join(' '),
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
