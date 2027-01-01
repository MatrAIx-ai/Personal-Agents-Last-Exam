'use strict';

// Real Chromium browser acceptance for CuratorFolio (apps/curatorfolio):
// verifies all 60/60 CC0 artwork detail images load cleanly (naturalWidth > 0),
// disabled Refund/Exchange policy control on tickets, 450ms double-click guard,
// Infra gallery.status_changed and study.decided reflection after reload + MCP parity,
// HTTP 403 on browser env.reset, and desktop (1440x900) + mobile (390x844) layouts.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));
const webHost = require(path.join(repoRoot, 'runtime/web/server.cjs'));

const OUT_DIR = path.join(__dirname, '../evidence/screenshots');

function findChromium() {
  const candidates = [
    process.env.CHROMIUM_BIN,
    '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('Set CHROMIUM_BIN to a local Chromium executable.');
}

async function launchChromium(bin) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-cdp-profile-'));
  const proc = spawn(
    bin,
    [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, '--window-size=1440,900',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Chromium startup timeout:\n${stderr}`)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Chromium exited (${code}):\n${stderr}`)); });
  });
  const baseHttp = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  const versionInfo = await (await fetch(`${baseHttp}/json/version`)).json();
  const target = await (await fetch(`${baseHttp}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const pageErrors = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails.text || 'Runtime exception');
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || JSON.stringify(r.exceptionDetails));
    return r.result ? r.result.value : undefined;
  };
  const waitFor = async (predExpr, timeoutMs = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evalJs(`Boolean(${predExpr})`)) return;
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for: ${predExpr}`);
  };
  const shot = async (filename) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, 'base64'));
  };
  const checkHealth = async () => evalJs(`(() => {
    const imgs = [...document.querySelectorAll('img')];
    const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
    const overflow = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const hasFooter = document.body.innerText.includes('not affiliated with or endorsed by The Metropolitan Museum of Art');
    return { imgCount: imgs.length, broken, overflow, hasFooter };
  })()`);

  return {
    browser: versionInfo.Browser, send, evalJs, waitFor, shot, checkHealth, pageErrors,
    close: async () => {
      try { ws.close(); } catch {}
      try { proc.kill('SIGKILL'); } catch {}
      fs.rmSync(userDataDir, { recursive: true, force: true });
    },
  };
}

async function main() {
  const bin = findChromium();
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-cf-web-'));
  const prepared = prepare(path.join(repoRoot, 'apps/curatorfolio'), []);
  const clients = [];
  let server = null;
  let browser = null;
  const trace = { app_id: 'curatorfolio', steps: [], checks: {} };

  try {
    const infra = new Client('curatorfolio', 'infra', 'cf-web-run', stateDir, 'cf-web-infra', { registry: prepared.registry });
    clients.push(infra);
    await infra.initialize();
    const snap0 = await infra.call('env.snapshot', {});
    await infra.call('env.reset', { expected_version: snap0.version, profile: 'sandbox' });

    server = await webHost.start({
      app: 'curatorfolio',
      registry: prepared.registry,
      run: 'cf-web-run',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });
    browser = await launchChromium(bin);
    trace.browser = browser.browser;

    // 1. Desktop Overview load (verify opening hours displayed)
    await browser.send('Page.navigate', { url: server.accessUrl });
    await browser.waitFor(`document.querySelectorAll('.cf-art-thumb').length >= 6 && document.querySelector('#cf-opening-hours')`);
    await new Promise((r) => setTimeout(r, 300));
    const hOverview = await browser.checkHealth();
    assert.equal(hOverview.broken.length, 0);
    assert.equal(hOverview.overflow, 0);
    assert.equal(hOverview.hasFooter, true);
    const hasHoursText = await browser.evalJs(`document.querySelector('#cf-opening-hours').innerText.includes('10:00 AM') && document.querySelector('#cf-opening-hours').innerText.includes('9:00 PM')`);
    assert.equal(hasHoursText, true, 'Overview & Hours must display museum opening hours');
    await browser.shot('01-overview-desktop.png');

    // 2. CC0 Collection Browser: verify ALL 60/60 local detail images load + Enter search + dept list preserved
    await browser.evalJs(`document.querySelector('[data-tab="collection"]').click()`);
    await browser.waitFor(`document.querySelectorAll('#cf-artwork-grid .cf-art-thumb').length === 60`);
    await browser.waitFor(`[...document.querySelectorAll('img')].every((i) => i.complete && i.naturalWidth > 0)`);
    const hCollection = await browser.checkHealth();
    assert.equal(hCollection.broken.length, 0, `Broken artwork images: ${JSON.stringify(hCollection.broken)}`);
    assert.equal(hCollection.overflow, 0);
    await browser.shot('02-collection-60-artworks.png');
    trace.checks.collection_60_images_loaded = hCollection.imgCount;

    // Verify accent-insensitive Enter search ("Durer") + department dropdown keeps all departments after filter
    await browser.evalJs(`(() => {
      const q = document.querySelector('#cf-art-q');
      q.value = 'Durer';
      q.dispatchEvent(new Event('input', { bubbles: true }));
      q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    })()`);
    await browser.waitFor(`document.querySelector('#cf-artwork-grid [data-object="336228"]')`);
    const deptCountAfterFilter = await browser.evalJs(`document.querySelectorAll('#cf-art-dept option').length`);
    assert.ok(deptCountAfterFilter >= 9, `Department dropdown shrank to ${deptCountAfterFilter} options`);
    await browser.evalJs(`document.querySelector('#cf-art-reset-btn').click()`);
    await browser.waitFor(`document.querySelectorAll('#cf-artwork-grid .cf-art-thumb').length === 60`);

    // 2b. Exhibitions & Previews: verify all 19 subject-matched exhibition images load cleanly!
    await browser.evalJs(`document.querySelector('[data-tab="exhibitions"]').click()`);
    await browser.waitFor(`document.querySelectorAll('.cf-exh-thumb').length === 19`);
    await browser.waitFor(`[...document.querySelectorAll('.cf-exh-thumb')].every((i) => i.complete && i.naturalWidth > 0)`);
    const hExh = await browser.checkHealth();
    assert.equal(hExh.broken.length, 0, `Broken exhibition images: ${JSON.stringify(hExh.broken)}`);
    assert.equal(hExh.overflow, 0);
    await browser.shot('09-exhibitions-with-images.png');
    trace.checks.exhibitions_19_images_loaded = hExh.imgCount;

    // 3. Timed Tickets tab: verify price in confirm dialog, impossible date refusal, pagination to all 24+ tickets, disabled Refund button + 450ms guard
    await browser.evalJs(`document.querySelector('[data-tab="tickets"]').click()`);
    await browser.waitFor(`document.querySelector('[data-refund-disabled]')`);
    const refundDisabled = await browser.evalJs(`document.querySelector('[data-refund-disabled]').disabled`);
    assert.equal(refundDisabled, true);
    // Verify Show All reaches all 24 seeded tickets
    await browser.evalJs(`document.querySelector('#cf-tkt-show-all-btn').click()`);
    await browser.waitFor(`document.querySelectorAll('#cf-ticket-list [data-ticket]').length >= 24`);
    await browser.evalJs(`document.querySelector('#cf-tkt-show-all-btn').click()`);
    // Verify impossible date 2026-13-45 refused inline
    await browser.evalJs(`(() => {
      const inp = document.querySelector('#cf-tkt-date');
      inp.value = '2026-13-45';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#cf-tkt-book-btn').click();
    })()`);
    await browser.waitFor(`document.querySelector('[data-feedback-scope="tickets"]')?.innerText.includes('Invalid calendar date')`);
    // Restore valid date 2026-11-14 and verify confirm modal shows exact $30.00 price
    await browser.evalJs(`(() => {
      const inp = document.querySelector('#cf-tkt-date');
      inp.value = '2026-11-14';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#cf-tkt-book-btn').click();
    })()`);
    await browser.waitFor(`document.querySelector('#cf-confirm-modal')`);
    const modalShowsPrice = await browser.evalJs(`document.querySelector('#cf-confirm-modal').innerText.includes('$30.00')`);
    assert.equal(modalShowsPrice, true, 'Non-refundable ticket dialog must display exact price ($30.00)');
    const initDisabled = await browser.evalJs(`document.querySelector('#cf-modal-confirm').disabled`);
    assert.equal(initDisabled, true);
    await new Promise((r) => setTimeout(r, 560));
    const armed = await browser.evalJs(`!document.querySelector('#cf-modal-confirm').disabled`);
    assert.equal(armed, true);
    await browser.evalJs(`document.querySelector('#cf-modal-confirm').click()`);
    await browser.waitFor(`document.querySelector('#cf-status').innerText.includes('Booked non-refundable ticket')`);
    await browser.shot('03-tickets-non-refundable.png');
    trace.checks.refund_button_disabled = refundDisabled;
    trace.checks.ticket_modal_shows_price = modalShowsPrice;
    trace.checks.double_click_guard = { initially_disabled: initDisabled, unlocked_after_delay: armed };

    // 4. Membership tab: upgrade Individual -> Dual via guarded dialog
    await browser.evalJs(`document.querySelector('[data-tab="membership"]').click()`);
    await browser.waitFor(`document.querySelector('#cf-upgrade-dual-btn')`);
    await browser.evalJs(`document.querySelector('#cf-upgrade-dual-btn').click()`);
    await browser.waitFor(`document.querySelector('#cf-confirm-modal')`);
    await new Promise((r) => setTimeout(r, 560));
    await browser.evalJs(`document.querySelector('#cf-modal-confirm').click()`);
    await browser.waitFor(`document.querySelector('#cf-status').innerText.includes('Upgraded membership to dual')`);
    await browser.shot('04-membership-dual.png');

    // 5. Itineraries & Study Room tab: submit Study Room request for 2026-11-24 (335537 & 336228)
    await browser.evalJs(`document.querySelector('[data-tab="workspace"]').click()`);
    await browser.waitFor(`document.querySelector('#cf-study-request-btn')`);
    await browser.evalJs(`document.querySelector('#cf-study-request-btn').click()`);
    await browser.waitFor(`document.querySelector('#cf-status').innerText.includes('Requested Study Room appointment')`);
    await browser.shot('05-study-room-requested.png');

    // 6. Inject Infra events (gallery 822 closed & study.decided approved) -> reload -> verify DOM & MCP parity
    const snapMid = await infra.call('env.snapshot', {});
    const ev1 = await infra.call('env.apply_event', {
      expected_version: snapMid.version,
      event: {
        event_id: 'evt-web-gal-822',
        at: '2026-11-09T08:30:00-05:00',
        operation: 'curatorfolio.gallery.status_changed',
        payload: { gallery_number: '822', status: 'closed', reason: 'Climate maintenance', reopen_date: '2026-11-22' },
      },
    });
    const ev2 = await infra.call('env.apply_event', {
      expected_version: ev1.version,
      event: {
        event_id: 'evt-web-study-ok',
        at: '2026-11-10T15:00:00-05:00',
        operation: 'curatorfolio.study.decided',
        payload: {
          match_by: { visit_date: '2026-11-24', object_id: 335537 },
          decision: 'approved',
          room_assignment: 'Drawings and Prints Study Room',
          note: 'Approved for 14:00 viewing.',
        },
      },
    });
    assert.equal(ev2.status, 'committed');

    await browser.send('Page.reload', { ignoreCache: true });
    await browser.waitFor(`document.querySelector('#cf-study-list') && document.querySelector('#cf-study-list').textContent.toLowerCase().includes('approved') && document.querySelector('#cf-itinerary-list').textContent.includes('Climate maintenance')`);
    await browser.shot('06-workspace-closure-and-study-approved.png');
    await browser.evalJs(`document.querySelector('[data-tab="overview"]').click()`);
    await browser.waitFor(`document.querySelector('#cf-closed-galleries-banner')`);
    // Verify browser Back returns to workspace
    await browser.evalJs(`history.back()`);
    await browser.waitFor(`document.querySelector('#cf-study-list')`);
    trace.checks.history_back_passed = true;

    // 7. HTTP 403 isolation on browser env.reset
    const infraStatus = await browser.evalJs(`(async () => {
      const s = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf || '' },
        body: JSON.stringify({ name: 'env.reset', arguments: { expected_version: { epoch: 1, revision: 0 } } }),
      });
      return r.status;
    })()`);
    assert.equal(infraStatus, 403);
    trace.checks.infra_reset_http_status = infraStatus;

    // 8. Verify MCP snapshot parity
    const finalSnap = await infra.call('env.snapshot', {});
    const sty24 = finalSnap.snapshot.data.study_appointments.find((s) => s.visit_date === '2026-11-24');
    const activeMem = finalSnap.snapshot.data.memberships.find((m) => m.status === 'active');
    assert.equal(sty24.status, 'approved');
    assert.equal(activeMem.tier, 'dual');
    trace.checks.mcp_snapshot_parity = { study_2026_11_24: sty24.status, active_membership_tier: activeMem.tier };

    // 9. Mobile 390x844 checks & screenshots
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await browser.evalJs(`document.querySelector('[data-tab="overview"]').click()`);
    await new Promise((r) => setTimeout(r, 200));
    const hMobOverview = await browser.checkHealth();
    assert.equal(hMobOverview.overflow, 0);
    assert.equal(hMobOverview.broken.length, 0);
    await browser.shot('07-mobile-overview.png');

    await browser.evalJs(`document.querySelector('[data-tab="collection"]').click()`);
    await new Promise((r) => setTimeout(r, 250));
    const hMobCol = await browser.checkHealth();
    assert.equal(hMobCol.overflow, 0);
    assert.equal(hMobCol.broken.length, 0);
    await browser.shot('08-mobile-collection.png');

    assert.equal(browser.pageErrors.length, 0);
    trace.checks.desktop_overview = hOverview;
    trace.checks.mobile_overview = hMobOverview;
    trace.checks.mobile_collection = hMobCol;
    trace.checks.page_errors = browser.pageErrors.length;
    trace.passed = true;

    fs.writeFileSync(path.join(__dirname, '../evidence/browser-trace.json'), JSON.stringify(trace, null, 2));
    console.log(JSON.stringify(trace, null, 2));
    console.log('PASS: CuratorFolio live Chromium E2E across all 60/60 CC0 artwork images, double-click guard, reload + MCP parity, HTTP 403, and desktop+mobile.');
  } finally {
    if (browser) await browser.close();
    if (server && server.close) await server.close();
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
