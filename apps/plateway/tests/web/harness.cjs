'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../../..');
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { digestTree } = require(path.join(root, 'runtime/verify.cjs'));
const { createRuntime } = require(path.join(root, 'runtime/core/runtime.cjs'));
const CALL = /\/api\/call$/;
const STRIP = /\/list-\d{3}\.jpg$/;
const FIXTURE = { seed_id: 'plateway-minimal-1', orders: 60, version: { epoch: 1, revision: 0 } };
const unfinished = new Set();

function readCall(request) {
  try {
    const { name, arguments: args } = JSON.parse(request.postData());
    if (typeof name === 'string') return { name, arguments: args };
  } catch {}
  return { name: null, arguments: null };
}

async function deliver({ route, response }, name) {
  let timer;
  const late = new Promise((resolve, reject) => { timer = setTimeout(reject, 8000, Error('there was no result within 8 seconds')); });
  const exact = async () => {
    await route.fulfill({ response });
    const got = await route.request().response();
    assert.ok(got, 'its request failed (' + route.request().failure()?.errorText + ')');
    assert.deepEqual([got.status(), got.headers()], [response.status(), response.headers()], 'it got another reply');
  };
  try { await Promise.race([exact(), late]); }
  catch (e) { assert.fail('The page did not get the held reply to ' + name + ': ' + e.message.split('\n')[0]); }
  finally { clearTimeout(timer); }
}

async function session(browser, { app, stateDir, run, profile, timezoneId, locale, registry, report, contextOptions }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId, locale, ...contextOptions });
  const page = await context.newPage();
  const host = await start({ app, stateDir, run, profile, registry });
  const infra = new Client(app, 'infra', host.run, stateDir, 'web-acceptance-inspector', { registry: host.registry });
  await infra.initialize();
  page.setDefaultTimeout(8000);
  const errors = [], consoleErrors = [], allowed = [], sent = [], waiting = new Set(), sentAfter = new WeakMap(), images = new Map(), replies = new Map();
  let holds = 0, cdp, moment = 0;
  const fromHost = ({ url, cached, response }) => !cached && response !== null && response.url === url && response.status === 200 && response.mimeType === 'image/jpeg'
    && !response.fromDiskCache && !response.fromServiceWorker && !response.fromPrefetchCache && response.remoteIPAddress + ':' + response.remotePort === new URL(host.url).host;
  const hashOf = async (key, url) => {
    const { src, load } = images.get(key) ?? {}, found = [...replies.values()].filter(reply => reply.url === url && reply.sent < load && reply.finished > src);
    const hashes = new Set(await Promise.all(found.map(reply => fromHost(reply) ? reply.sha256 : null)));
    return hashes.size === 1 ? [...hashes][0] : null;
  };
  page.on('request', r => {
    if (r.method() !== 'POST' || !CALL.test(r.url())) return;
    sent.push(readCall(r));
    sentAfter.set(r, holds);
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  const s = {
    host, infra, page, errors, consoleErrors,
    allowConsole(pattern) { allowed.push(pattern); },
    unexpectedConsole() { return consoleErrors.filter(text => !allowed.some(p => p.test(text))); },
    sent(name) { return sent.filter(call => name === undefined || call.name === name); },
    async instrument() {
      cdp = await context.newCDPSession(page);
      const follow = (event, run) => cdp.on('Network.' + event, details => { if (replies.has(details.requestId)) run(replies.get(details.requestId), details); });
      cdp.on('Network.requestWillBeSent', ({ requestId, type, request }) => {
        if (type === 'Image' || type === 'Fetch' && STRIP.test(request.url)) replies.set(requestId, { url: request.url, sent: moment += 1, cached: false, response: null, finished: null, sha256: null });
      });
      follow('requestServedFromCache', reply => { reply.cached = true; });
      follow('responseReceived', (reply, { response }) => { reply.response = response; });
      follow('loadingFinished', (reply, { requestId }) => {
        reply.finished = moment += 1;
        if (!STRIP.test(reply.url)) reply.sha256 = cdp.send('Network.getResponseBody', { requestId }).then(({ body, base64Encoded }) => crypto.createHash('sha256').update(Buffer.from(body, base64Encoded ? 'base64' : 'utf8')).digest('hex'), () => null);
      });
      cdp.on('Runtime.bindingCalled', ({ name, payload }) => {
        if (name !== '__imageEvent') return;
        const [key, event] = JSON.parse(payload);
        if (event === 'src') images.set(key, { src: moment += 1 }); else images.get(key).load = moment += 1;
      });
      await cdp.send('Network.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Runtime.addBinding', { name: '__imageEvent' });
      await page.addInitScript(() => {
        const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'), { blob } = Response.prototype, keys = new WeakMap(), tell = globalThis.__imageEvent;
        let last = 0;
        globalThis.__imageKey = image => keys.get(image) ?? null;
        globalThis.__blobs = new Map();
        Response.prototype.blob = async function () { const data = await blob.call(this); globalThis.__blobs.set(this.url, data); return data; };
        Object.defineProperty(HTMLImageElement.prototype, 'src', { ...source, set(url) {
          const key = performance.timeOrigin + ' ' + (last += 1);
          keys.set(this, key);
          this.addEventListener('load', () => { if (keys.get(this) === key) tell(JSON.stringify([key, 'load'])); }, { once: true });
          tell(JSON.stringify([key, 'src']));
          source.set.call(this, url);
        } });
      });
    },
    async exposeState() {
      await page.route('**/app.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: await response.text() + '\nglobalThis.__plateway = () => S;' });
      });
    },
    async cells() {
      const served = new Set([...replies.values()].filter(reply => STRIP.test(reply.url) && reply.finished && fromHost(reply)).map(reply => reply.url));
      const found = await page.evaluate(async () => {
        const read = (picture, y) => {
          const pen = new OffscreenCanvas(105, 70).getContext('2d', { willReadFrequently: true });
          pen.imageSmoothingQuality = 'high';
          pen.drawImage(picture, 0, y, 420, 280, 0, 0, 105, 70);
          return pen.getImageData(0, 0, 105, 70).data;
        };
        const sheets = globalThis.__sheets ??= new Map();
        for (const [url, data] of globalThis.__blobs) if (!sheets.has(url)) {
          const strip = await createImageBitmap(data), hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await data.arrayBuffer()));
          sheets.set(url, { sha256: [...hash].map(byte => byte.toString(16).padStart(2, '0')).join(''), cells: [0, 1, 2, 3, 4].map(cell => read(strip, 288 * cell + 4)) });
        }
        const far = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length, all = [...sheets].flatMap(([url, { sha256, cells }]) => cells.map((pixels, cell) => ({ url, sha256, cell, pixels })));
        return [...new Map([...document.querySelectorAll('img[data-photo-id][src^="blob:"]')].map(image => [image.src, image]))].map(([source, image]) => {
          const own = read(image, 0), [best, next] = all.map(({ pixels, ...strip }) => ({ ...strip, off: far(own, pixels) })).sort((a, b) => a.off - b.off);
          return [source, { ...best, clear: image.naturalWidth === 420 && image.naturalHeight === 280 && best?.off < 4 && !(next?.off < 3 * best.off) }];
        });
      });
      return new Map(found.map(([source, { url, cell, sha256, clear }]) => [source, clear && served.has(url) ? { file: path.basename(url), cell, sha256 } : { file: null, cell: null, sha256: null }]));
    },
    async photos() {
      const visible = await page.locator('img[data-photo-id]:visible').evaluateAll(list => Promise.all(list.filter(image => image.checkVisibility({ opacityProperty: true })).map(async image => {
        const decoded = await image.decode().then(() => true, () => false);
        return { key: globalThis.__imageKey(image), id: image.dataset.photoId, url: image.currentSrc, decoded };
      })));
      if (visible.length) await cdp.send('Runtime.evaluate', { expression: '0' });
      const cut = visible.some(({ url }) => url.startsWith('blob:')) ? await s.cells() : new Map();
      return Promise.all(visible.map(async ({ key, id, url, decoded }) => ({ id, url, decoded, ...cut.get(url) ?? { file: path.basename(new URL(url).pathname), sha256: await hashOf(key, url) } })));
    },
    async open(ready) { await page.goto(host.accessUrl); await page.locator(ready).first().waitFor(); await s.idle(); },
    async idle() { await page.locator('#app[aria-busy=false]').waitFor(); },
    async settled() { await page.waitForFunction(() => { const status = document.getElementById('status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (status.textContent === 'All changes saved' || status.dataset.error === 'true'); }); },
    async snapshot() { return (await infra.call('env.snapshot')).snapshot; },
    async data() { return (await s.snapshot()).data; },
    async version() { return (await infra.call('env.snapshot')).version; },
    async event(event) {
      const r = await infra.call('env.apply_event', { expected_version: await s.version(), event });
      assert.equal(r.status, 'committed', 'Infra event ' + event.event_id + ': ' + JSON.stringify(r));
      report.receipts.push({ kind: 'infra_event', event_id: event.event_id, operation: event.operation, status: r.status });
      return r;
    },
    async advance(at) {
      const r = await infra.call('env.advance_time', { expected_version: await s.version(), virtual_now: at, request_id: 'web-advance-' + at });
      assert.equal(r.status, 'committed', 'Clock advance: ' + JSON.stringify(r));
      report.receipts.push({ kind: 'infra_clock', virtual_now: at, status: r.status });
      return r;
    },
    async loadSeed(args) {
      const r = await infra.call('env.load_seed', { expected_version: await s.version(), ...args });
      assert.equal(r.status, 'ready', 'Seed load: ' + JSON.stringify(r));
      return r;
    },
    async business(name, args) {
      return page.evaluate(async ({ name, args }) => {
        const { csrf } = await (await fetch('/session')).json();
        const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf }, body: JSON.stringify({ name, arguments: args }) });
        return { http: r.status, body: await r.json() };
      }, { name, args });
    },
    async dropAfterCommit(match) {
      let caught = null;
      const seen = { dropped: false, forwarded: null, request: null, intercepted: () => caught };
      await page.route('**/api/call', async route => {
        const payload = readCall(route.request());
        if (!seen.dropped && payload.name !== null && match(payload)) {
          seen.dropped = true;
          seen.request = payload;
          const response = await route.fetch();
          seen.forwarded = await response.json();
          caught = route.request();
          await route.abort('failed');
        } else await route.fallback();
      });
      return seen;
    },
    async answerAfterCommit(match, status, body) {
      let caught = null;
      const seen = { answered: false, forwarded: null, request: null, intercepted: () => caught };
      await page.route('**/api/call', async route => {
        const payload = readCall(route.request());
        if (!seen.answered && payload.name !== null && match(payload)) {
          seen.answered = true;
          seen.request = payload;
          seen.forwarded = await (await route.fetch()).json();
          caught = route.request();
          await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        } else await route.fallback();
      });
      return seen;
    },
    async dropBeforeSend(match) {
      let caught = null;
      const seen = { dropped: false, intercepted: () => caught };
      await page.route('**/api/call', async route => {
        const payload = readCall(route.request());
        if (!seen.dropped && payload.name !== null && match(payload)) { seen.dropped = true; caught = route.request(); await route.abort('failed'); }
        else await route.fallback();
      });
      return seen;
    },
    async failNextDiscovery() {
      let caught = null;
      await page.route('**/api/tools', async route => { if (!caught) { caught = route.request(); await route.abort('failed'); } else await route.fallback(); });
      return { intercepted: () => caught };
    },
    async failRead(match) {
      let hits = 0;
      const handler = async route => {
        const call = readCall(route.request());
        if (call.name === null || !match(call)) return route.fallback();
        hits += 1;
        await route.abort('failed');
      };
      await page.route(CALL, handler);
      return { hits: () => hits, release: () => page.unroute(CALL, handler) };
    },
    async holdAfterReply(match) {
      const verdicts = new WeakMap();
      let held = null, delivery = null, arrive, refuse;
      const arrived = new Promise((resolve, reject) => { arrive = resolve; refuse = reject; });
      arrived.catch(() => {});
      const hold = {
        order: ++holds,
        matches(request) {
          if (!verdicts.has(request)) {
            const call = readCall(request);
            verdicts.set(request, call.name !== null && sentAfter.get(request) >= hold.order && match(call));
          }
          return verdicts.get(request);
        },
        async take(route) {
          try {
            const response = await route.fetch(), body = await response.json();
            held = { route, response };
            arrive({ ...readCall(route.request()), body });
          } catch (e) { refuse(e); }
        }
      };
      waiting.add(hold);
      setTimeout(() => { waiting.delete(hold); refuse(Error('No reply arrived for holdAfterReply within 30 seconds')); }, 30000).unref();
      await page.route(CALL, async route => {
        const next = [...waiting].find(other => other.matches(route.request()));
        if (!next || next.order < hold.order) return route.fallback();
        waiting.delete(next);
        await next.take(route);
      });
      return {
        arrived,
        async release() {
          assert.ok(held, 'A held reply must arrive before it is released');
          await (delivery ??= deliver(held, readCall(held.route.request()).name));
        }
      };
    },
    async release() { await page.unroute('**/api/call'); await page.unroute('**/api/tools'); },
    async shot(name) {
      const file = path.join(report.out, name + '.png');
      await page.screenshot({ path: file, fullPage: true });
      report.screenshots.push(path.relative(root, file));
    },
    async overflow(width) {
      await page.setViewportSize({ width, height: 844 });
      return page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    },
    async close() { await context.close(); await infra.close(); await host.close(); }
  };
  return s;
}

async function runWebAcceptance({ app, appDir, steps, restricted, groups = [], timezoneId = 'UTC', locale = 'en-US', launchArgs = [], registry = path.join(root, 'apps.registry.json') }) {
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web', app)), reportFile = path.join(out, 'report.json');
  fs.rmSync(reportFile, { force: true });
  fs.mkdirSync(out, { recursive: true });
  const manifest = JSON.parse(fs.readFileSync(path.join(appDir, 'app.json'), 'utf8'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-' + app + '-web-'));
  const report = {
    schema: 'pale.web-acceptance.v1', app, app_version: manifest.version, package_sha256: digestTree(appDir),
    checked_at: new Date().toISOString(), node: process.version, browser: null,
    playwright: require('playwright/package.json').version, runtime_version: require(path.join(root, 'runtime/package.json')).version,
    core_api_version: null, host: 'runtime/web/server.cjs', registry: path.relative(root, registry),
    command: 'node ' + path.relative(root, require.main.filename), browser_timezone: timezoneId, browser_locale: locale,
    checks: [], receipts: [], screenshots: [], restricted: null, groups: {}, passed: false, out
  };
  const check = list => (name, condition) => {
    assert.ok(typeof condition === 'boolean', name + ': a check needs true or false, got ' + typeof condition);
    assert.ok(condition, name);
    list.push(name);
    console.log('  ✓ ' + name);
  };
  const fail = (where, e) => {
    report.error = (report.error ? report.error + '\n' : '') + where + (e?.stack || e);
    console.error(e);
    process.exitCode = 1;
  };
  const save = passed => fs.writeFileSync(reportFile, JSON.stringify({ ...report, passed }, null, 2) + '\n');
  const saveFailed = () => {
    try { save(false); }
    catch (e) { fail('The report could not be written: ', e); }
  };
  const onUnhandled = e => fail('Unhandled rejection: ', e);
  process.on('unhandledRejection', onUnhandled);
  unfinished.add(report);
  process.on('exit', () => { if (unfinished.has(report)) process.exitCode ||= 1; });
  const runs = [app + '-web', ...(restricted ? [app + '-web-restricted'] : []), ...groups.map(group => app + '-web-' + group.id)];
  const runGroup = async ({ id, steps, seed, context }) => {
    const run = app + '-web-' + id, result = report.groups[id] = { passed: false, checks: [] }, groupCheck = check(result.checks);
    let g;
    try {
      groupCheck('Group ' + id + ': no other session uses the run ' + run, runs.filter(name => name === run).length === 1);
      g = await session(browser, { app, stateDir, run, profile: 'sandbox', timezoneId, locale, registry, report, contextOptions: context });
      const { snapshot: { data }, version } = await g.infra.call('env.snapshot');
      groupCheck('Group ' + id + ': the run starts from the unchanged fixture', data.seed_id === FIXTURE.seed_id && data.orders.length === FIXTURE.orders && version.epoch === FIXTURE.version.epoch && version.revision === FIXTURE.version.revision);
      if (seed) await g.loadSeed({ ...seed, request_id: 'web-' + id + '-seed' });
      await steps({ ...g, check: groupCheck, report });
      groupCheck('No JavaScript errors and no console or CSP errors beyond the induced network failures', g.errors.length === 0 && g.unexpectedConsole().length === 0);
      result.passed = true;
    } catch (e) {
      await g?.shot(id + '-failed').catch(() => {});
      fail('Group ' + id + ': ', e);
    } finally { await g?.close().catch(() => {}); }
  };
  let s, r, browser;
  try {
    report.core_api_version = createRuntime({ registryFile: registry }).registry.api;
    browser = await chromium.launch({ headless: true, args: ['--lang=' + locale, ...launchArgs], env: { ...process.env, LANG: locale.replace('-', '_') + '.UTF-8' } });
    report.browser = 'chromium ' + browser.version();
    s = await session(browser, { app, stateDir, run: app + '-web', profile: 'sandbox', timezoneId, locale, registry, report });
    try { await steps({ ...s, check: check(report.checks), report }); }
    catch (e) { await s.shot('failed').catch(() => {}); throw e; }
    check(report.checks)('No JavaScript errors and no console or CSP errors beyond the induced network failures', s.errors.length === 0 && s.unexpectedConsole().length === 0);
    report.console_errors = { seen: s.consoleErrors.length, unexpected: s.unexpectedConsole() };
    if (restricted) {
      const checks = [];
      r = await session(browser, { app, stateDir, run: app + '-web-restricted', profile: 'sandbox', timezoneId, locale, registry, report });
      try { await restricted({ ...r, check: check(checks), report }); }
      catch (e) { await r.shot('restricted-failed').catch(() => {}); throw e; }
      check(checks)('No JavaScript errors and no console or CSP errors beyond the induced refusals', r.errors.length === 0 && r.unexpectedConsole().length === 0);
      report.restricted = { passed: true, checks };
    }
    for (const group of groups) await runGroup(group);
    report.passed = groups.every(group => report.groups[group.id].passed);
  } catch (e) {
    fail('', e);
  } finally {
    await s?.close().catch(() => {});
    await r?.close().catch(() => {});
    await browser?.close().catch(() => {});
    report.out = path.relative(root, out);
    saveFailed();
    try { fs.rmSync(stateDir, { recursive: true, force: true }); }
    catch (e) { fail('The state folder could not be removed: ', e); saveFailed(); }
    process.off('unhandledRejection', onUnhandled);
    if (report.error) report.passed = false;
    if (report.passed) unfinished.delete(report);
    const results = Object.values(report.groups);
    const summary = ': ' + report.checks.length + ' checks' + (report.restricted ? ' + ' + report.restricted.checks.length + ' restricted' : '') + ' + ' + results.filter(x => x.passed).length + ' of ' + groups.length + ' groups (' + results.reduce((n, x) => n + x.checks.length, 0) + ' checks); report ' + report.out + '/report.json';
    if (!report.passed) console.log('FAILED' + summary);
    else process.on('exit', code => {
      if (code !== 0 || process.exitCode || unfinished.size) return;
      if (fs.existsSync(reportFile)) save(true);
      console.log('passed' + summary);
    });
  }
  return report;
}

module.exports = { runWebAcceptance, root };
