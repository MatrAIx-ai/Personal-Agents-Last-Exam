'use strict';
// Browser tests for the Corvane provider portal on the shared Web Host.
//
//   node apps/corvane-provider/tests/browser.cjs
//
// Needs `npm ci` and `npx playwright install chromium` in the repository root.
//
// Without CORVANE_BROWSER_MODE the three modes below run one after another, each with
// its own Host run and report.
// CORVANE_BROWSER_MODE=replay answers every POST /api/call from the test's example
//   scene in tests/fixtures/examples. The session, CSRF and /api/tools still come from
//   the real Host, under the scene's profile.
// CORVANE_BROWSER_MODE=real lets every call reach the App through Core; the harness only
//   watches them. The Host run is loaded once with the page-states seed at its fixed
//   "today"; each test starts from env.reset to that seed under its scene's profile,
//   then opens its pages.
// CORVANE_BROWSER_MODE=dataset is real mode on the delivered dataset
//   (data/corvane-2025-2026.seed.json at the clock data/dataset.json names). It runs the
//   tests whose `modes` list 'dataset', and only those; no scene describes that data, so
//   they take expected values from the operations themselves (t.read).
// CORVANE_BROWSER_ONLY=<text> runs the tests whose name contains <text>.
// PALE_WEB_REPORT_DIR sets where report.json and the screenshots go (default
//   .artifacts/corvane-provider/browser/<mode>); when all modes run, each goes to <mode>
//   inside it.
//
// Test files are tests/browser/*.cjs; their names have no ".test." so that a bare
// `node --test` does not pick them up. Each exports a list of
//   {name, scene, run: async (t) => {...}, modes, profile}
// where `scene` is a file name in tests/fixtures/examples (without .json); the test
// runs under the scene's profile, else `profile`, else sandbox. `modes` is optional and
// defaults to ['replay', 'real']: ['real'] marks a test whose calls the scene cannot
// answer, which replay mode then reports as skipped; ['dataset'] a test of the delivered
// dataset. Expected values come from the scene or, on the dataset, from t.read, never
// from constants in the test. The test context `t` is described in runTest.
//
// A scene for a page: the shell reads practice.get when the portal opens and on Refresh,
// before the page's own calls, so each stretch of a scene in which a page is opened,
// reloaded or refreshed needs a practice.get. createReplay gives the matching rules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const APP = 'corvane-provider';
const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const fixtures = path.join(pkg, 'tests/fixtures');
const MODES = ['replay', 'real', 'dataset'];
const DEFAULT_MODES = ['replay', 'real'];
const VIEWPORT = { width: 1280, height: 900 };
// A zone far from the practice's, so a page that used the browser's clock or zone
// would show the wrong day.
const BROWSER_TIME_ZONE = 'Pacific/Kiritimati';
const CALLS = '**/api/call';

const fullName = (name) => (name.startsWith(`${APP}.`) ? name : `${APP}.${name}`);
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value === undefined ? null : value);
}

function withoutWriteMeta(args) {
  const { request_id: _requestId, expected_version: _expectedVersion, ...rest } = args || {};
  return rest;
}

// {name, arguments} of a POST /api/call request.
function callOf(request) {
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  return { name: body && body.name, arguments: body && body.arguments };
}

const isCall = (request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/call';

function loadTests() {
  const dir = path.join(__dirname, 'browser');
  return fs.readdirSync(dir).filter((file) => file.endsWith('.cjs')).sort().flatMap((file) => {
    const list = [].concat(require(path.join(dir, file)));
    return list.map((test) => ({ ...test, file: `tests/browser/${file}` }));
  });
}

function readScene(dir, name) {
  const file = path.join(dir, `${name}.json`);
  const scene = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(Array.isArray(scene.calls), `${file}: calls must be a list`);
  scene.calls.forEach((call, index) => {
    assert.ok(typeof call.name === 'string' && call.name.startsWith(`${APP}.`), `${file}: call ${index} needs a full operation name`);
    assert.ok(call.result && typeof call.result.status === 'string', `${file}: call ${index} needs a result with a status`);
  });
  return scene;
}

// The page-states seed and the fixed "today" every real-mode test starts from.
function pagesSeed() {
  const data = JSON.parse(fs.readFileSync(path.join(fixtures, 'pages.seed.json'), 'utf8'));
  const clock = JSON.parse(fs.readFileSync(path.join(fixtures, 'pages.clock.json'), 'utf8'));
  assert.ok(typeof clock.initial_time === 'string' && !Number.isNaN(Date.parse(clock.initial_time)), 'tests/fixtures/pages.clock.json needs initial_time, a date-time');
  return { data, virtualNow: clock.initial_time };
}

// The delivered dataset and the clock it is loaded at, as data/dataset.json declares them.
function datasetSeed() {
  const declared = JSON.parse(fs.readFileSync(path.join(pkg, 'data/dataset.json'), 'utf8')).sources[0].generation.parameters;
  return { data: JSON.parse(fs.readFileSync(path.join(pkg, declared.seed_file), 'utf8')), virtualNow: declared.virtual_now };
}

// The real shared Web Host for this package, plus an Infra and an Agent connection to the
// same run. The Agent connection reads for the tests (t.read), apart from the page's.
async function startHost({ stateDir }) {
  const { start } = require(path.join(root, 'runtime/web/server.cjs'));
  const { Client } = require(path.join(root, 'runtime/client.cjs'));
  const registry = path.join(pkg, 'registry.json');
  const host = await start({ app: APP, registry, run: 'browser', stateDir, profile: 'sandbox' });
  const infra = new Client(APP, 'infra', host.run, stateDir, 'corvane-browser-test', { registry });
  const agent = new Client(APP, 'agent', host.run, stateDir, 'corvane-browser-reads', { registry });
  try {
    await infra.initialize();
    await agent.initialize();
  } catch (error) {
    await Promise.allSettled([infra.close(), agent.close()]);
    await host.close();
    throw error;
  }
  return {
    url: host.url,
    accessUrl: host.accessUrl,
    catalog: JSON.parse(fs.readFileSync(path.join(pkg, 'tools.json'), 'utf8')).map((tool) => ({ name: tool.name, read_only: tool.read_only })),
    async tools() {
      const reply = await host.client.request('tools/list');
      if (reply.error) throw new Error(`tools/list failed: ${JSON.stringify(reply.error)}`);
      return reply.result.tools.map((tool) => tool.name);
    },
    infra: (name, args = {}) => infra.call(name, args),
    agent: (name, args = {}) => agent.call(fullName(name), args),
    async close() {
      await Promise.allSettled([infra.close(), agent.close()]);
      await host.close();
    },
  };
}

async function management(host, name, args, expected) {
  const result = await host.infra(name, args);
  assert.equal(result.status, expected, `${name}: ${JSON.stringify(result)}`);
  return result;
}

async function stateVersion(host) {
  return (await management(host, 'env.snapshot', {}, 'ok')).version;
}

// Answers business calls from one scene the way Core would. Scene calls are grouped by
// the state they see: a committed write starts a new state; a rejected write changes
// nothing, so it ends no stretch and the page may leave it out.
// - A read matches by name and deep-equal arguments among the reads of the current
//   state, first unused entry first; a read repeated more often than listed reuses
//   the last matching entry.
// - A write matches an unused write of the current state by name and arguments,
//   ignoring request_id and expected_version; committed writes come in scene order.
//   expected_version must be the version last returned, and a request_id seen before
//   gets the stored receipt with duplicate: true.
// - Every answer gets a synthesized version {epoch: 1, revision}; the revision counts
//   committed writes and bump() calls (another client's change, t.bumpVersion()).
// A call with no matching entry is recorded in `unmatched` and fails the test.
function createReplay({ scene, catalog, permitted }) {
  const writes = new Set(catalog.filter((tool) => !tool.read_only).map((tool) => tool.name));
  let states = 0;
  const entries = (scene ? scene.calls : []).map((call, index) => {
    const entry = { ...call, index, write: writes.has(call.name), state: states };
    if (entry.write && call.result.status === 'committed') states += 1;
    return entry;
  });
  const used = new Set();
  const receipts = new Map();
  const unmatched = [];
  let state = 0;
  let revision = 0;
  const version = () => ({ epoch: 1, revision });
  const reply = (body, status = 200) => ({ status, body });

  function miss(call, why) {
    unmatched.push({ name: call.name, arguments: call.arguments, why });
    return reply({ status: 'internal_error', message: `Replay: ${why}`, applied: false, version: version() });
  }

  // Scene entries of the current state with this name and these arguments.
  function matching(call, write) {
    const strip = write ? withoutWriteMeta : (args) => args || {};
    const key = canonical(strip(call.arguments));
    return entries.filter((entry) => entry.state === state && entry.write === write && entry.name === call.name
      && canonical(strip(entry.arguments)) === key);
  }

  function read(call) {
    const candidates = matching(call, false);
    const chosen = candidates.find((entry) => !used.has(entry.index)) || candidates[candidates.length - 1];
    if (!chosen) return miss(call, `no ${call.name} with these arguments after ${state} committed write(s)`);
    used.add(chosen.index);
    return reply({ ...chosen.result, version: version() });
  }

  function write(call) {
    const { request_id: requestId, ...request } = call.arguments;
    const fingerprint = canonical([call.name, request]);
    const receipt = receipts.get(requestId);
    if (receipt) {
      if (receipt.fingerprint !== fingerprint) return reply({ status: 'idempotency_conflict', message: 'The same request_id cannot identify different requests.', applied: false, version: version() });
      return reply({ ...receipt.body, duplicate: true });
    }
    if (typeof requestId !== 'string' || !requestId.trim()) return miss(call, 'a write without a request_id');
    if (canonical(request.expected_version) !== canonical(version())) {
      return reply({ status: 'stale_version', message: 'The observed version is stale; read the current state before retrying.', applied: false, version: version(), current_version: version() });
    }
    const chosen = matching(call, true).find((entry) => !used.has(entry.index));
    if (!chosen) {
      const open = entries.filter((entry) => entry.write && entry.state === state && !used.has(entry.index))
        .map((entry) => `${entry.name} ${JSON.stringify(withoutWriteMeta(entry.arguments))}`);
      return miss(call, `the scene's unused writes at this point are ${open.length ? open.join('; ') : 'none'}`);
    }
    used.add(chosen.index);
    const committed = chosen.result.status === 'committed';
    if (committed) {
      state += 1;
      revision += 1;
    }
    const body = { ...chosen.result, version: version() };
    if (committed) receipts.set(requestId, { fingerprint, body });
    return reply(body);
  }

  function answer(call) {
    if (typeof call.name !== 'string' || !call.arguments || typeof call.arguments !== 'object' || Array.isArray(call.arguments)) return reply({ error: 'Invalid business request' }, 400);
    if (!permitted.has(call.name)) return reply({ error: 'Business operation not permitted' }, 403);
    return writes.has(call.name) ? write(call) : read(call);
  }

  // The data changed elsewhere: the version moves on and the scene's reads still apply.
  function bump() {
    revision += 1;
  }

  return { answer, unmatched, bump };
}

async function runTest(test, { mode, host, browser, out, scenesDir }) {
  const entry = { name: test.name, file: test.file, scene: test.scene || null, profile: null, status: 'passed', checks: [], screenshots: [], records: [] };
  const modes = test.modes || DEFAULT_MODES;
  if (!modes.includes(mode)) {
    entry.status = 'skipped';
    entry.reason = `runs in ${modes.join(' and ')} mode only`;
    console.log(`SKIP ${test.name}\n     ${entry.reason}`);
    return entry;
  }
  const real = mode !== 'replay';
  const problems = [];
  const allowed = [];
  const requests = [];
  const responses = [];
  const reading = [];
  let context;
  let page;
  let replay = null;
  const drops = [];
  let events = 0;
  try {
    const scene = test.scene ? readScene(scenesDir, test.scene) : null;
    const profile = (scene && scene.profile) || test.profile || 'sandbox';
    entry.profile = profile;
    await management(host, 'env.reset', { expected_version: await stateVersion(host), profile }, 'ready');
    const permitted = new Set(await host.tools());
    if (mode === 'replay') replay = createReplay({ scene, catalog: host.catalog, permitted });

    context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US', timezoneId: BROWSER_TIME_ZONE });
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
    // Business calls are watched, never changed; replay answers them from the scene below.
    page.on('request', (request) => { if (isCall(request)) requests.push(callOf(request)); });
    page.on('response', (response) => {
      if (!isCall(response.request())) return;
      const answered = { name: callOf(response.request()).name, status: response.status(), body: null };
      responses.push(answered);
      reading.push(response.json().then((body) => { answered.body = body; }, () => {}));
    });
    if (replay) {
      await context.route(CALLS, async (route) => {
        try {
          const call = callOf(route.request());
          const { status, body } = replay.answer(call);
          const lost = drops.find((armed) => armed.predicate(call));
          if (lost) {
            drops.splice(drops.indexOf(lost), 1);
            await route.abort('failed');
            lost.resolve(body);
            return;
          }
          await route.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
        } catch (error) {
          problems.push(`harness could not answer a call: ${error.message}`);
        }
      });
    }

    let opened = false;
    const calls = () => (scene ? scene.calls.map((call, index) => ({ ...call, index })) : []);
    const t = {
      mode,
      page,
      context,
      scene,
      profile,
      url: host.url,
      // Business calls the page sent, {name, arguments}, and the answers it got,
      // {name, status, body}, in order; a dropped answer is not listed.
      requests,
      responses,
      // Page errors and console errors seen so far.
      browserErrors: problems,
      // Opens a portal address; the first visit in a test carries the access link.
      async open(target) {
        const url = new URL(target, host.url);
        if (!opened) {
          url.hash = new URL(host.accessUrl).hash;
          opened = true;
        }
        await page.goto(url.href);
        await t.ready();
      },
      // Waits until the page is drawn and every answer so far is in t.responses.
      async ready() {
        await page.locator('#main[aria-busy="false"]').waitFor();
        await Promise.all(reading);
      },
      async reload() {
        await page.reload();
        await t.ready();
      },
      check(name, condition) {
        assert.ok(condition, name);
        entry.checks.push(name);
      },
      // Keeps a fact for the evidence in the report, e.g. a write's receipt: {step, ...value}.
      record(step, value) {
        entry.records.push({ step, ...value });
      },
      // Scene calls with their position: calls('practice.get'), call('practice.update', 0).
      calls: (name) => calls().filter((call) => !name || call.name === fullName(name)),
      call(name, nth = 0) {
        const found = t.calls(name)[nth];
        if (!found) throw new Error(`Scene ${test.scene} has no call ${fullName(name)} #${nth}`);
        return found;
      },
      after(previous, name) {
        const found = t.calls(name).find((call) => call.index > previous.index);
        if (!found) throw new Error(`Scene ${test.scene} has no ${fullName(name)} after call ${previous.index}`);
        return found;
      },
      // The App's data as Core holds it (real and dataset modes; null in replay).
      async state() {
        if (!real) return null;
        return (await management(host, 'env.snapshot', {}, 'ok')).snapshot.data;
      },
      // Real and dataset modes: an operation's answer on the test's own Agent connection,
      // which is apart from the page's; a read must answer ok.
      async read(name, args = {}) {
        if (!real) throw new Error('t.read needs CORVANE_BROWSER_MODE=real or dataset');
        const result = await host.agent(name, args);
        assert.equal(result.status, 'ok', `${name}: ${JSON.stringify(result)}`);
        return result;
      },
      // Arms a lost answer: the next call matching `predicate` reaches the App, but its
      // answer never reaches the page. Resolves once armed, with {answer}: a promise of
      // the answer the page did not get. Each armed drop loses one call.
      async drop(predicate) {
        let resolve;
        const answer = new Promise((done) => { resolve = done; });
        if (replay) {
          drops.push({ predicate, resolve });
          return { answer };
        }
        // Real mode intercepts only while armed, and hands every other call on untouched
        // (to another armed drop, or to the App).
        let armed = true;
        const handler = async (route) => {
          try {
            if (!armed || !predicate(callOf(route.request()))) {
              await route.fallback();
              return;
            }
            armed = false;
            const body = await (await route.fetch()).json().catch(() => null);
            await route.abort('failed');
            resolve(body);
            await context.unroute(CALLS, handler);
          } catch (error) {
            problems.push(`harness could not drop a call: ${error.message}`);
            resolve(null);
          }
        };
        await context.route(CALLS, handler);
        return { answer };
      },
      allowConsole(pattern) {
        allowed.push(pattern);
      },
      async shot(name) {
        const file = `${slug(name)}.png`;
        await page.screenshot({ path: path.join(out, file), fullPage: true, animations: 'disabled', caret: 'hide' });
        entry.screenshots.push(file);
      },
      // The account changes elsewhere, so the page's next write gets stale_version.
      // Replay: the next revision. Real: Corvane posts a notice (notice.posted) at the
      // run's current time.
      async bumpVersion() {
        if (replay) {
          replay.bump();
          return null;
        }
        const { snapshot } = await management(host, 'env.snapshot', {}, 'ok');
        return t.event({
          event_id: `browser-event-${events + 1}`,
          at: snapshot.virtual_now,
          operation: 'notice.posted',
          payload: { notice_id: `nt-browser-${events + 1}`, title: 'Holiday hours', text: 'Provider Services is closed on November 26, 2026.' },
        });
      },
      // Real and dataset modes: applies an App event through Infra (env.apply_event); it must commit.
      async event(event) {
        if (!real) throw new Error('t.event needs CORVANE_BROWSER_MODE=real or dataset');
        events += 1;
        return management(host, 'env.apply_event', { expected_version: await stateVersion(host), event }, 'committed');
      },
      // Real and dataset modes: moves the run's virtual clock forward (env.advance_time).
      async advanceTime(virtualNow) {
        if (!real) throw new Error('t.advanceTime needs CORVANE_BROWSER_MODE=real or dataset');
        events += 1;
        return management(host, 'env.advance_time', { expected_version: await stateVersion(host), virtual_now: virtualNow, request_id: `browser-clock-${events}` }, 'committed');
      },
    };

    await test.run(t);
    if (replay) assert.deepEqual(replay.unmatched, [], 'every call the page made is in the scene');
    const unexpected = problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem)));
    assert.deepEqual(unexpected, [], 'no page errors and no console errors');
  } catch (error) {
    entry.status = 'failed';
    entry.error = error && error.stack ? error.stack : String(error);
    if (replay && replay.unmatched.length) entry.unmatched = replay.unmatched;
    if (problems.length) entry.browser_errors = problems;
    if (page) {
      const file = `${slug(test.name)}-failed.png`;
      await page.screenshot({ path: path.join(out, file), fullPage: true, animations: 'disabled', caret: 'hide' }).then(() => entry.screenshots.push(file), () => {});
    }
  } finally {
    if (context) await context.close();
  }
  const label = { passed: 'PASS', failed: 'FAIL', skipped: 'SKIP' }[entry.status];
  console.log(`${label} ${test.name}${entry.status === 'passed' ? ` (${entry.checks.length} checks)` : ''}`);
  if (entry.reason) console.log(`     ${entry.reason}`);
  if (entry.unmatched) for (const call of entry.unmatched) console.log(`     not in the scene: ${call.name} ${JSON.stringify(call.arguments)}: ${call.why}`);
  if (entry.error) console.log(entry.error.split('\n').map((line) => `     ${line}`).join('\n'));
  return entry;
}

// allowEmpty: a mode in which no test was chosen passes (all modes run, and the chosen tests
// may belong to another).
async function runMode(mode, options, out, { allowEmpty = false } = {}) {
  const only = options.only === undefined ? process.env.CORVANE_BROWSER_ONLY : options.only;
  const scenesDir = options.scenesDir || path.join(fixtures, 'examples');
  fs.mkdirSync(out, { recursive: true });
  // Dataset tests run in dataset mode only, and the scene tests only in the other two.
  const tests = loadTests().filter((test) => (test.modes || DEFAULT_MODES).includes('dataset') === (mode === 'dataset'))
    .filter((test) => !only || test.name.includes(only));
  const report = { schema: 'corvane-provider.browser-report.v1', mode, checked_at: new Date().toISOString(), node: process.version, browser: null, viewport: VIEWPORT, browser_time_zone: BROWSER_TIME_ZONE, tests: [], passed: false };
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'corvane-browser-'));
  let host;
  let browser;
  try {
    host = await (options.startHost || startHost)({ stateDir });
    if (mode !== 'replay') {
      const seed = options.seed || (mode === 'dataset' ? datasetSeed() : pagesSeed());
      const loaded = await management(host, 'env.load_seed', { expected_version: await stateVersion(host), data: seed.data, virtual_now: seed.virtualNow }, 'ready');
      const { snapshot } = await management(host, 'env.snapshot', {}, 'ok');
      assert.equal(snapshot.virtual_now, seed.virtualNow, 'the run starts at the seed\'s time');
      report.seed = { records: loaded.loaded, virtual_now: seed.virtualNow };
    }
    const { chromium } = require('playwright');
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
    report.browser = browser.version();
    for (const test of tests) report.tests.push(await runTest(test, { mode, host, browser, out, scenesDir }));
    report.passed = (report.tests.length > 0 || allowEmpty) && report.tests.every((test) => test.status !== 'failed');
  } catch (error) {
    report.error = error && error.stack ? error.stack : String(error);
    console.error(report.error);
  } finally {
    if (browser) await browser.close();
    if (host) await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  }
  const count = (status) => report.tests.filter((test) => test.status === status).length;
  console.log(`${mode} mode: ${count('passed')} passed, ${count('skipped')} skipped, ${count('failed')} failed. Report: ${path.relative(process.cwd(), path.join(out, 'report.json'))}`);
  return report;
}

// One mode's report, or, when no mode is chosen, {passed, modes: [report, ...]} of all three.
async function main(options = {}) {
  const chosen = options.mode || process.env.CORVANE_BROWSER_MODE;
  const base = options.reportDir || process.env.PALE_WEB_REPORT_DIR;
  if (chosen) {
    if (!MODES.includes(chosen)) throw new Error(`CORVANE_BROWSER_MODE must be one of ${MODES.join(', ')}`);
    return runMode(chosen, options, path.resolve(base || path.join(root, '.artifacts', APP, 'browser', chosen)));
  }
  const only = options.only === undefined ? process.env.CORVANE_BROWSER_ONLY : options.only;
  const reports = [];
  for (const mode of MODES) reports.push(await runMode(mode, options, path.resolve(base || path.join(root, '.artifacts', APP, 'browser'), mode), { allowEmpty: Boolean(only) }));
  // A run that chose no test at all fails: CORVANE_BROWSER_ONLY matched no test name.
  const ran = reports.reduce((sum, report) => sum + report.tests.length, 0);
  if (!ran) console.log(only ? `No test name contains "${only}".` : 'No browser test was found.');
  return { passed: ran > 0 && reports.every((report) => report.passed), modes: reports };
}

if (require.main === module) {
  main().then((report) => { if (!report.passed) process.exitCode = 1; }, (error) => { console.error(error); process.exitCode = 1; });
}

// main(options) runs the suite programmatically. Options: mode, only, scenesDir,
// reportDir, seed ({data, virtualNow}, real and dataset modes) and startHost (a function
// returning an object shaped like startHost's result), e.g. to run the same tests on
// another seed.
module.exports = { main, createReplay };
