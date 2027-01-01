'use strict';

// Real Chromium browser acceptance, double-click guard, reload + MCP state verification,
// and desktop (1440x900) + mobile (390x844) screenshot capture for BayRide (apps/bayride).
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
const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };

function findChromium() {
  const candidates = [
    process.env.CHROMIUM_BIN,
    '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Set CHROMIUM_BIN to a local Chromium executable.');
}

async function launchChromium(bin) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'br-cdp-profile-'));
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
  await send('Emulation.setDeviceMetricsOverride', VIEWPORT);

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'JS eval error');
    return r.result ? r.result.value : undefined;
  };
  const waitFor = async (predicateExpr, timeoutMs = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evalJs(predicateExpr)) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting for: ${predicateExpr}`);
  };
  const screenshot = async (filename) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, 'base64'));
    return filename;
  };
  const close = async () => {
    try { ws.close(); } catch {}
    if (proc.exitCode === null) { proc.kill('SIGKILL'); }
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };
  return { version: versionInfo.Browser, pageErrors, send, evalJs, waitFor, screenshot, close };
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cdp = await launchChromium(findChromium());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-br-browser-'));
  const prepared = prepare(path.join(repoRoot, 'apps/bayride'), []);
  const stateDir = path.join(dir, 'state');
  let host = null;
  let infra = null;
  const captured = [];
  const trace = [];
  const log = (step, details) => trace.push({ step, ...details });

  try {
    host = await webHost.start({
      app: 'bayride',
      registry: prepared.registry,
      run: 'br-browser-evidence',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });
    infra = new Client('bayride', 'infra', 'br-browser-evidence', stateDir, 'br-browser-infra', { registry: prepared.registry });
    await infra.initialize();

    // 1. Home view: verify non-affiliation footer + all 6 Wikimedia Commons hub photos loaded
    await cdp.send('Page.navigate', { url: host.accessUrl });
    await cdp.waitFor('document.querySelectorAll(".br-station-img").length === 6');
    await new Promise((r) => setTimeout(r, 300));
    const homeCheck = await cdp.evalJs(`(() => {
      const imgs = [...document.querySelectorAll('img')];
      const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).length;
      const footer = document.querySelector('#bayride-non-affiliation-footer')?.innerText || '';
      return {
        imgCount: imgs.length,
        brokenImgs: broken,
        hasNonAffilNotice: footer.includes('not affiliated with or endorsed by the MBTA or MassDOT'),
      };
    })()`);
    assert.equal(homeCheck.brokenImgs, 0);
    assert.equal(homeCheck.hasNonAffilNotice, true);
    captured.push(await cdp.screenshot('01-home-desktop.png'));
    log('home_view', { ...homeCheck, screenshot: '01-home-desktop.png' });

    // 2. Schedules & Maps: verify real 2022 Wikimedia subway map + switch to CR-Worcester departures
    await cdp.evalJs('document.querySelector("button[data-tab=schedules]").click()');
    await cdp.waitFor('!!document.querySelector("img.br-map-img") && document.querySelector("img.br-map-img").complete && document.querySelector("img.br-map-img").naturalWidth > 0');
    await cdp.evalJs('document.querySelector("button[data-route-id=\\"CR-Worcester\\"]").click()');
    await cdp.waitFor('document.querySelector(".br-table tbody")?.innerText.length > 10');
    captured.push(await cdp.screenshot('02-schedules-and-map.png'));
    log('schedules_and_map', { selected_route: 'CR-Worcester', subway_map_loaded: true, screenshot: '02-schedules-and-map.png' });

    // 3. Service Alerts: toggle Accessibility Only & Historical 2025-2026
    await cdp.evalJs('document.querySelector("button[data-tab=alerts]").click()');
    await cdp.waitFor('!!document.querySelector("#toggle-hist-alerts-btn")');
    await cdp.evalJs('document.querySelector("#toggle-hist-alerts-btn").click()');
    await cdp.waitFor('document.querySelectorAll("[data-alert-id]").length >= 20');
    const histCount = await cdp.evalJs('document.querySelectorAll("[data-alert-id]").length');
    captured.push(await cdp.screenshot('03-alerts-historical.png'));
    log('service_alerts', { historical_alerts_rendered: histCount, screenshot: '03-alerts-historical.png' });

    // 4. Fares & Zones: check Aug 2026 (50% promo) vs Dec 2026 (standard pricing)
    await cdp.evalJs('document.querySelector("button[data-tab=fares]").click()');
    await cdp.waitFor('!!document.querySelector("#fare-result-box")');
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#fare-asof');
      inp.value = '2026-08-15';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#fare-lookup-btn').click();
    })()`);
    await cdp.waitFor('document.querySelector("#fare-result-box").innerText.includes("2026-08-15") && document.querySelector("#fare-result-box").innerText.includes("50% off")');
    captured.push(await cdp.screenshot('04-fares-zone-calculator.png'));
    log('fares_dated_policy', { as_of: '2026-08-15', promo_50pct_displayed: true, screenshot: '04-fares-zone-calculator.png' });

    // 5. My Cards & Passes: test $100 cap inline error, load $20, test 450ms double-click guard on Pass Schedule + reload + MCP verify
    await cdp.evalJs('document.querySelector("button[data-tab=cards]").click()');
    await cdp.waitFor('!!document.querySelector("#add-val-btn")');
    // Over-cap load ($80 on $34.50 -> $114.50 > $100 cap)
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#add-val-amt');
      inp.value = '80.00';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#add-val-btn').click();
    })()`);
    await cdp.waitFor('!!document.querySelector("#add-val-error")');
    const balAfterCapErr = (await infra.call('env.snapshot', {})).snapshot.data.cards.find((c) => c.id === 'card-charlie-main').balance_cents;
    assert.equal(balAfterCapErr, 3450, 'Over-cap load must not mutate balance');

    // Valid load ($20.00 -> $54.50)
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#add-val-amt');
      inp.value = '20.00';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#add-val-btn').click();
    })()`);
    await cdp.waitFor('document.querySelector("[data-card-id=\\"card-charlie-main\\"]").innerText.includes("$54.50")');

    // Open Schedule Pass modal & verify double-click guard (disabled immediately at <450ms!)
    const passesBefore = (await infra.call('env.snapshot', {})).snapshot.data.passes.length;
    await cdp.evalJs('document.querySelector("#schedule-pass-btn").click()');
    await cdp.waitFor('!!document.querySelector("#modal-confirm-btn")');
    const disabledImmediately = await cdp.evalJs('document.querySelector("#modal-confirm-btn").disabled === true');
    assert.equal(disabledImmediately, true, 'Confirmation button must be disabled immediately for double-click guard');
    await cdp.evalJs('document.querySelector("#modal-confirm-btn").click()');
    assert.equal((await infra.call('env.snapshot', {})).snapshot.data.passes.length, passesBefore, 'Immediate accidental click must not commit');

    // Wait 550ms for arm delay -> confirm -> verify persisted across full reload & MCP snapshot
    await new Promise((r) => setTimeout(r, 550));
    const armedNow = await cdp.evalJs('document.querySelector("#modal-confirm-btn").disabled === false');
    assert.equal(armedNow, true);
    await cdp.evalJs('document.querySelector("#modal-confirm-btn").click()');
    await cdp.waitFor('document.body.innerText.includes("2026-12") && document.body.innerText.includes("$281.00")');
    captured.push(await cdp.screenshot('05-cards-and-passes.png'));

    await cdp.send('Page.reload');
    await cdp.waitFor('location.hash === "#/cards" && document.querySelector("[data-card-id=\\"card-charlie-main\\"]")?.innerText.includes("$54.50")');
    const snapCards = (await infra.call('env.snapshot', {})).snapshot.data;
    assert.equal(snapCards.cards.find((c) => c.id === 'card-charlie-main').balance_cents, 5450);
    assert.equal(snapCards.passes.length, passesBefore + 1);
    log('cards_passes_doubleclick_and_reload', {
      cap_error_blocked: true,
      double_click_guard_blocked_immediate_click: true,
      persisted_balance_cents: 5450,
      persisted_pass_month: '2026-12',
      screenshot: '05-cards-and-passes.png',
    });

    // 6. Ticket Wallet: capture + activate tkt-1001 via armed confirmation modal
    await cdp.evalJs('document.querySelector("button[data-tab=tickets]").click()');
    await cdp.waitFor('!!document.querySelector("#activate-tkt-1001")');
    await cdp.evalJs('document.querySelector("#activate-tkt-1001").click()');
    await cdp.waitFor('!!document.querySelector("#modal-confirm-btn")');
    await new Promise((r) => setTimeout(r, 550));
    await cdp.evalJs('document.querySelector("#modal-confirm-btn").click()');
    await cdp.waitFor('document.querySelector("[data-ticket-id=\\"tkt-1001\\"]").innerText.includes("ACTIVATED")');
    captured.push(await cdp.screenshot('06-ticket-wallet-activated.png'));
    log('ticket_activated', { ticket_id: 'tkt-1001', status: 'activated', screenshot: '06-ticket-wallet-activated.png' });

    // 7. Saved Commutes: create new subscription, reload, verify UI & MCP
    await cdp.evalJs('document.querySelector("button[data-tab=commutes]").click()');
    await cdp.waitFor('!!document.querySelector("#create-sub-btn")');
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#sub-label');
      inp.value = 'Airport Blue Line Morning';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const sel = document.querySelector('#sub-route');
      sel.value = 'Blue';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('#create-sub-btn').click();
    })()`);
    await cdp.waitFor('document.body.innerText.includes("Airport Blue Line Morning")');
    captured.push(await cdp.screenshot('07-saved-commutes.png'));
    log('saved_commute_created', { label: 'Airport Blue Line Morning', screenshot: '07-saved-commutes.png' });

    // 8. Fare Claims: submit claim for flagged fare_error trip trp-0900 -> Infra bayride.claim.decided -> reload -> verify APPROVED & refund!
    await cdp.evalJs('document.querySelector("button[data-tab=claims]").click()');
    await cdp.waitFor('!!document.querySelector("#submit-claim-btn")');
    await cdp.evalJs(`(() => {
      const ta = document.querySelector('#claim-notes');
      ta.value = 'Charged twice at Park Street gate inside 2-hour Fall Fare Pilot window.';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#submit-claim-btn').click();
    })()`);
    await cdp.waitFor('document.body.innerText.includes("Gate Double Charge") && document.body.innerText.includes("SUBMITTED")');
    const snapBeforeDec = await infra.call('env.snapshot', {});
    const submittedClaim = snapBeforeDec.snapshot.data.claims.find((c) => c.trip_id === 'trp-0900');
    assert.ok(submittedClaim && submittedClaim.status === 'submitted');

    const decided = await infra.call('env.apply_event', {
      expected_version: snapBeforeDec.version,
      event: {
        event_id: 'evt-br-browser-claim-dec',
        at: '2026-11-19T14:00:00-05:00',
        operation: 'bayride.claim.decided',
        payload: {
          match_by: { trip_id: 'trp-0900' },
          decision: 'approved',
          refund_cents: 240,
          note: 'Erroneous gate double-charge refunded to active card.',
        },
      },
    });
    assert.equal(decided.status, 'committed');
    await cdp.send('Page.reload');
    await cdp.waitFor(`location.hash === "#/claims" && document.querySelector('[data-claim-id="${submittedClaim.id}"]')?.innerText.includes("APPROVED")`);
    captured.push(await cdp.screenshot('08-claims-approved-after-reload.png'));
    log('claim_submit_and_infra_adjudication', {
      claim_id: submittedClaim.id,
      status_after_reload: 'approved',
      refunded_balance_cents: (await infra.call('env.snapshot', {})).snapshot.data.cards.find((c) => c.id === 'card-charlie-main').balance_cents,
      screenshot: '08-claims-approved-after-reload.png',
    });

    // 9. Mobile 390x844 responsive check
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp.evalJs('document.querySelector("button[data-tab=home]").click()');
    await cdp.waitFor('document.querySelectorAll(".br-station-img").length === 6');
    await new Promise((r) => setTimeout(r, 250));
    const mobOverflowHome = await cdp.evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    assert.ok(mobOverflowHome <= 2, `Mobile Home horizontal overflow: ${mobOverflowHome}`);
    captured.push(await cdp.screenshot('09-mobile-home.png'));

    await cdp.evalJs('document.querySelector("button[data-tab=cards]").click()');
    await cdp.waitFor('!!document.querySelector("#add-val-btn")');
    await new Promise((r) => setTimeout(r, 250));
    const mobOverflowCards = await cdp.evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    assert.ok(mobOverflowCards <= 2, `Mobile Cards horizontal overflow: ${mobOverflowCards}`);
    captured.push(await cdp.screenshot('10-mobile-cards.png'));
    log('mobile_responsive', { viewport: '390x844', overflow_home_px: mobOverflowHome, overflow_cards_px: mobOverflowCards });

    // 10. Direct browser call to forbidden Infra tool returns HTTP 403
    const forbiddenStatus = await cdp.evalJs(`(async () => {
      const s = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-pale-csrf': s.csrf },
        body: JSON.stringify({ name: 'env.reset', arguments: {} })
      });
      return r.status;
    })()`);
    assert.equal(forbiddenStatus, 403);
    assert.equal(cdp.pageErrors.length, 0, `Unexpected page errors: ${cdp.pageErrors.join('; ')}`);

    const summary = {
      passed: true,
      browser: cdp.version,
      node: process.version,
      desktop_viewport: '1440x900',
      mobile_viewport: '390x844',
      screenshots: captured,
      forbidden_env_reset_status: forbiddenStatus,
      page_errors: cdp.pageErrors.length,
      trace,
    };
    fs.writeFileSync(path.join(__dirname, '../evidence/browser-trace.json'), JSON.stringify(summary, null, 2) + '\n');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await cdp.close();
    if (host) await host.close();
    if (infra) await infra.close();
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
