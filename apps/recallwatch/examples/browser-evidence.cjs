'use strict';

// Real Chromium browser acceptance & screenshot capture for RecallWatch (apps/recallwatch).
// Drives Chrome DevTools Protocol (CDP) over Node 22 native WebSocket with zero external packages.
// Usage:
//   CHROMIUM_BIN=/path/to/chrome-headless-shell node apps/recallwatch/examples/browser-evidence.cjs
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
const VIEWPORT = { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false };

function findChromium() {
  const candidates = [
    process.env.CHROMIUM_BIN,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Set CHROMIUM_BIN to a local Chromium / chrome-headless-shell executable.');
}

async function launchChromium(bin) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-cdp-profile-'));
  const proc = spawn(
    bin,
    [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      '--window-size=1280,900',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Chromium startup timeout:\n${stderr}`)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited (${code}):\n${stderr}`));
    });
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

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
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
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for: ${predicateExpr}`);
  };

  const screenshot = async (filename) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const dest = path.join(OUT_DIR, filename);
    fs.writeFileSync(dest, Buffer.from(data, 'base64'));
    return dest;
  };

  const close = async () => {
    try { ws.close(); } catch {}
    if (proc.exitCode === null) {
      const exited = new Promise((r) => proc.once('exit', r));
      proc.kill('SIGKILL');
      await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
    }
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
  };

  return { version: versionInfo.Browser, pageErrors, send, evalJs, waitFor, screenshot, close };
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const bin = findChromium();
  const cdp = await launchChromium(bin);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-rw-browser-'));
  const prepared = prepare(path.join(repoRoot, 'apps/recallwatch'), []);
  let host = null;
  let infra = null;
  const captured = [];
  const trace = [];
  const logStep = (step, details) => {
    trace.push({ step, ...details });
  };

  try {
    // 1. Capture live public reference site (CPSC.gov Recalls) unless SKIP_REF=1
    let refStatus = 'skipped';
    if (process.env.SKIP_REF !== '1') {
      try {
        await cdp.send('Page.navigate', { url: 'https://www.cpsc.gov/Recalls' });
        await cdp.waitFor('document.readyState === "complete" && document.body && document.body.innerText.length > 200', 15000);
        await new Promise((r) => setTimeout(r, 1200));
        await cdp.screenshot('01-ref-cpsc-recalls.png');
        captured.push('01-ref-cpsc-recalls.png');
        refStatus = 'captured_live';
      } catch (err) {
        refStatus = `unavailable: ${err.message}`;
      }
    }

    // 2. Start real PALE shared Web Host + Infra inspector on the same stateDir/run
    const stateDir = path.join(dir, 'state');
    host = await webHost.start({
      app: 'recallwatch',
      registry: prepared.registry,
      run: 'rw-browser-evidence',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });
    infra = new Client('recallwatch', 'infra', 'rw-browser-evidence', stateDir, 'rw-browser-infra', { registry: prepared.registry });
    await infra.initialize();

    // Open real Web Host accessUrl in Chromium
    await cdp.send('Page.navigate', { url: host.accessUrl });
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');
    await new Promise((r) => setTimeout(r, 300));
    const initialChecks = await cdp.evalJs(`(() => {
      const imgs = [...document.querySelectorAll('.rw-recall-card img.rw-product-art')];
      const loadedImgs = imgs.filter((i) => i.complete && i.naturalWidth > 0).length;
      const searchBtn = document.querySelector('#recall-search-btn');
      const btnRect = searchBtn ? searchBtn.getBoundingClientRect() : null;
      return {
        hasShell: Boolean(document.querySelector('.app-shell')),
        hasDevText: /State version:|person-priya|matched_active|receipt_ref:/.test(document.body.innerText),
        cpscPhotoCount: imgs.length,
        loadedCpscPhotos: loadedImgs,
        searchBtnHeight: btnRect ? Math.round(btnRect.height) : 0,
        hasFutureLeak: Boolean(document.querySelector('[data-record-id="CPSC-27104"]')),
      };
    })()`);
    assert.equal(initialChecks.hasShell, true);
    assert.equal(initialChecks.hasDevText, false);
    assert.ok(initialChecks.cpscPhotoCount >= 300 && initialChecks.loadedCpscPhotos === initialChecks.cpscPhotoCount, `Expected >=300 loaded CPSC photos on full-window seed, got ${JSON.stringify(initialChecks)}`);
    assert.ok(initialChecks.searchBtnHeight > 0 && initialChecks.searchBtnHeight <= 52, `Search button wrapped: height=${initialChecks.searchBtnHeight}`);
    assert.equal(initialChecks.hasFutureLeak, false, 'Future recall CPSC-27104 must not be visible at scenario start');
    await cdp.screenshot('02-recalls-view.png');
    captured.push('02-recalls-view.png');
    logStep('load_recalls_catalog', {
      loaded_cpsc_photos: initialChecks.loadedCpscPhotos,
      future_recall_hidden: !initialChecks.hasFutureLeak,
      screenshot: '02-recalls-view.png',
    });

    // Keyword search check -> verify CPSC-27082 is returned
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#recall-search');
      inp.value = 'Fire Pits';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#recall-search-btn').click();
    })()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 1 && document.querySelectorAll("[data-view=recalls] .record").length < 20 && !!document.querySelector(\'[data-record-id="CPSC-27082"]\')');
    const searchCount = await cdp.evalJs('document.querySelectorAll("[data-view=recalls] .record").length');
    logStep('search_recalls', { query: 'Fire Pits', visible_matches: searchCount, matched_id: 'CPSC-27082' });

    // Sourced CPSC item detail: real product photo + clickable official source link + separated scenario assumptions
    const cpscDetailCheck = await cdp.evalJs(`(() => {
      const card = document.querySelector('.rw-recall-card[data-record-id="CPSC-27082"]') || document.querySelector('.rw-recall-card[data-record-id^="CPSC-"]');
      if (!card) return null;
      card.click();
      return card.getAttribute('data-record-id');
    })()`);
    assert.ok(cpscDetailCheck, 'Expected at least one visible sourced CPSC recall card');
    await cdp.waitFor('!!document.querySelector(".detail img.rw-detail-photo") && document.querySelector(".detail img.rw-detail-photo").complete && document.querySelector(".detail img.rw-detail-photo").naturalWidth > 0 && !!document.querySelector("#recall-back-btn")');
    await new Promise((r) => setTimeout(r, 200));
    const detailVerify = await cdp.evalJs(`({
      hasPhoto: Boolean(document.querySelector('.detail img.rw-detail-photo')),
      creditText: document.querySelector('.detail .rw-photo-credit')?.innerText || '',
      sourceHref: document.querySelector('.detail a.rw-source-link')?.href || '',
      hasOfficialHead: (document.querySelector('.detail')?.innerText || '').toLowerCase().includes('official cpsc notice facts'),
      hasScenarioBox: Boolean(document.querySelector('.detail .rw-scenario-assumptions')),
      hasBackBtn: Boolean(document.querySelector('#recall-back-btn')),
    })`);
    assert.equal(detailVerify.hasPhoto, true);
    assert.ok(detailVerify.creditText.includes('CPSC'), `Expected CPSC credit, got ${detailVerify.creditText}`);
    assert.ok(detailVerify.sourceHref.startsWith('https://www.cpsc.gov/'), `Expected official CPSC source link, got ${detailVerify.sourceHref}`);
    assert.equal(detailVerify.hasOfficialHead, true);
    assert.equal(detailVerify.hasScenarioBox, true);
    assert.equal(detailVerify.hasBackBtn, true);
    await cdp.screenshot('02c-cpsc-detail-photo-credit.png');
    captured.push('02c-cpsc-detail-photo-credit.png');
    logStep('open_cpsc_detail', {
      recall_id: cpscDetailCheck,
      photo_loaded: detailVerify.hasPhoto,
      source_url: detailVerify.sourceHref,
      scenario_policy_separated: detailVerify.hasScenarioBox,
      screenshot: '02c-cpsc-detail-photo-credit.png',
    });

    // Return to Recalls list and clear search filter
    await cdp.evalJs('document.querySelector("#recall-back-btn").click()');
    await cdp.waitFor('!!document.querySelector("#recall-search")');
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#recall-search');
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#recall-search-btn').click();
    })()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');

    // Honest no-photo item detail: clear fallback when notice has no official photo
    await cdp.evalJs(`(() => {
      const card = document.querySelector('.rw-recall-card[data-record-id="RW-2026-021"]');
      if (card) card.click();
    })()`);
    await cdp.waitFor('!!document.querySelector(".detail .rw-detail-no-photo") && !!document.querySelector("#recall-back-btn")');
    await new Promise((r) => setTimeout(r, 200));
    const noPhotoVerify = await cdp.evalJs(`({
      hasNoPhotoBox: Boolean(document.querySelector('.detail .rw-detail-no-photo')),
      hasImgPhoto: Boolean(document.querySelector('.detail img.rw-detail-photo')),
      text: document.querySelector('.detail .rw-detail-no-photo')?.innerText || '',
    })`);
    assert.equal(noPhotoVerify.hasNoPhotoBox, true);
    assert.equal(noPhotoVerify.hasImgPhoto, false);
    assert.ok(noPhotoVerify.text.includes('No Official Photo'));
    await cdp.screenshot('02d-honest-no-photo-item.png');
    captured.push('02d-honest-no-photo-item.png');
    logStep('open_no_photo_fallback', {
      recall_id: 'RW-2026-021',
      no_photo_box: noPhotoVerify.hasNoPhotoBox,
      broken_img_absent: !noPhotoVerify.hasImgPhoto,
      screenshot: '02d-honest-no-photo-item.png',
    });

    // Return to Recalls list before empty-search check
    await cdp.evalJs('document.querySelector("#recall-back-btn").click()');
    await cdp.waitFor('!!document.querySelector("#recall-search")');

    // Empty search state check
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#recall-search');
      inp.value = 'zzznomatch999';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#recall-search-btn').click();
    })()`);
    await cdp.waitFor('!!document.querySelector("[data-empty=recalls]")');
    await cdp.screenshot('02b-recalls-empty-state.png');
    captured.push('02b-recalls-empty-state.png');

    // Clear search back to full recall list
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#recall-search');
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#recall-search-btn').click();
    })()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');

    // View 2: Click Household Inventory tab
    await cdp.evalJs('document.querySelector("button[data-tab=inventory]").click()');
    await cdp.waitFor('document.querySelectorAll("[data-view=inventory] .record").length >= 10');
    await cdp.screenshot('03-inventory-view.png');
    captured.push('03-inventory-view.png');

    // View 3: Click Watchlists tab -> perform live watchlist action (remove last watchlist) -> reload -> verify UI & MCP state
    await cdp.evalJs('document.querySelector("button[data-tab=watchlists]").click()');
    await cdp.waitFor('document.querySelectorAll("[data-view=watchlists] .record").length >= 5');
    const wlBefore = (await infra.call('env.snapshot', {})).snapshot.data.watchlists.length;
    await cdp.screenshot('04-watchlists-view.png');
    captured.push('04-watchlists-view.png');
    const removedWlId = await cdp.evalJs(`(() => {
      const rows = [...document.querySelectorAll('[data-view=watchlists] .record')];
      const last = rows[rows.length - 1];
      last.click();
      return last.getAttribute('data-record-id');
    })()`);
    await cdp.waitFor(`!!document.querySelector('button[data-action=delete-watchlist][data-id="${removedWlId}"]')`);
    await cdp.evalJs(`document.querySelector('button[data-action=delete-watchlist][data-id="${removedWlId}"]').click()`);
    await cdp.waitFor(`document.querySelectorAll("[data-view=watchlists] .record").length === ${wlBefore - 1}`);
    // Reload browser and confirm persisted watchlist removal in both UI and MCP snapshot
    await cdp.send('Page.reload');
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');
    await cdp.evalJs('document.querySelector("button[data-tab=watchlists]").click()');
    await cdp.waitFor(`document.querySelectorAll("[data-view=watchlists] .record").length === ${wlBefore - 1}`);
    const wlAfterMcp = (await infra.call('env.snapshot', {})).snapshot.data.watchlists;
    const activeWlAfterMcp = wlAfterMcp.filter((w) => w.status !== 'deleted');
    const deletedRule = wlAfterMcp.find((w) => w.id === removedWlId);
    assert.equal(activeWlAfterMcp.length, wlBefore - 1, 'Watchlist removal must persist in MCP snapshot');
    assert.ok(deletedRule && deletedRule.status === 'deleted', 'Removed watchlist must be marked status=deleted in MCP snapshot');
    logStep('watchlist_action_and_reload', {
      removed_watchlist_id: removedWlId,
      active_before: wlBefore,
      active_after_reload_ui: wlBefore - 1,
      active_after_reload_mcp: activeWlAfterMcp.length,
      mcp_rule_status: deletedRule.status,
      screenshot: '04-watchlists-view.png',
    });

    // View 4 (Desktop Claim Flow): start claim -> proof required (inline error, no write) -> cancel (no write) -> submit -> receipt persists across reload & MCP readback
    await cdp.evalJs('document.querySelector("#sidebar-new-claim-btn").click()');
    await cdp.waitFor('!!document.querySelector("#claim-create-submit-btn")');
    const claimFormCheck = await cdp.evalJs(`({
      hasGlobalSearch: Boolean(document.querySelector('#recall-search')),
      hasRemedySelect: Boolean(document.querySelector('#claim-remedy-type')),
      hasCancelBtn: Boolean(document.querySelector('#claim-cancel-btn')),
    })`);
    assert.equal(claimFormCheck.hasGlobalSearch, false, 'Global recall search must be hidden on Claims view');
    assert.equal(claimFormCheck.hasRemedySelect, true);
    assert.equal(claimFormCheck.hasCancelBtn, true);
    await cdp.screenshot('05a-claims-start-form.png');
    captured.push('05a-claims-start-form.png');

    const claimsBefore = (await infra.call('env.snapshot', {})).snapshot.data.claims.length;

    // Submit with missing proof -> inline error next to proof input, zero writes
    await cdp.evalJs('document.querySelector("#claim-create-submit-btn").click()');
    await cdp.waitFor('!!document.querySelector("#claim-proof-error")');
    assert.equal((await infra.call('env.snapshot', {})).snapshot.data.claims.length, claimsBefore, 'Rejected proof-required claim must not persist');
    await cdp.evalJs('document.querySelector("#claim-proof-error").scrollIntoView({ behavior: "instant", block: "center" })');
    await new Promise((r) => setTimeout(r, 150));
    await cdp.screenshot('05-claims-proof-rejected.png');
    captured.push('05-claims-proof-rejected.png');

    // Cancel -> returns cleanly to Claims list with zero writes
    await cdp.evalJs('document.querySelector("#claim-cancel-btn").click()');
    await cdp.waitFor('!document.querySelector("#new-claim-panel") && !!document.querySelector("#open-new-claim-btn")');
    assert.equal((await infra.call('env.snapshot', {})).snapshot.data.claims.length, claimsBefore, 'Cancelled claim must not persist');
    await cdp.screenshot('05b-claims-cancelled.png');
    captured.push('05b-claims-cancelled.png');

    // Re-open claim form, fill structured proof_ref id, and submit
    await cdp.evalJs('document.querySelector("#open-new-claim-btn").click()');
    await cdp.waitFor('!!document.querySelector("#claim-proof-id")');
    await cdp.evalJs(`(() => {
      const inp = document.querySelector('#claim-proof-id');
      inp.value = 'rcpt-oat-daycare-2026';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#claim-create-submit-btn').click();
    })()`);
    await cdp.waitFor('!!document.querySelector("#claim-receipt-banner") && document.querySelector("#claim-receipt-banner").innerText.includes("rcpt-")');
    const snapAfterSubmit = await infra.call('env.snapshot', {});
    const newClaim = snapAfterSubmit.snapshot.data.claims.find((c) => c.recall_id === 'RW-2026-014' && c.item_id === 'item-oat-daycare');
    assert.ok(newClaim, 'Persisted claim for RW-2026-014 must exist in MCP snapshot');
    assert.equal(newClaim.status, 'submitted');
    assert.ok(newClaim.claim_receipt_id && newClaim.claim_receipt_id.startsWith('rcpt-'));
    await cdp.screenshot('06-claims-proof-submitted.png');
    captured.push('06-claims-proof-submitted.png');

    // Reload browser page & verify persisted confirmation receipt survives full reload
    await cdp.send('Page.reload');
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');
    await cdp.evalJs('document.querySelector("button[data-tab=claims]").click()');
    await cdp.waitFor(`!!document.querySelector('[data-record-id="${newClaim.id}"]')`);
    await cdp.evalJs(`document.querySelector('[data-record-id="${newClaim.id}"]').click()`);
    await cdp.waitFor('!!document.querySelector("#claim-receipt-banner")');
    const reloadedBanner = await cdp.evalJs('document.querySelector("#claim-receipt-banner").innerText');
    assert.ok(reloadedBanner.includes(newClaim.claim_receipt_id), 'Reloaded GUI must display persisted receipt banner');

    // Apply independent Infra event (claim.decision -> approved_refund) and verify GUI reload shows updated MCP state
    const applied = await infra.call('env.apply_event', {
      expected_version: snapAfterSubmit.version,
      event: {
        event_id: 'evt-browser-approve-001',
        at: '2026-11-19T16:00:00+00:00',
        operation: 'claim.decision',
        payload: {
          claim_id: newClaim.id,
          decision: 'approved_refund',
          amount_cents: 1850,
          note: 'Approved after lot & receipt check',
        },
      },
    });
    assert.equal(applied.status, 'committed');
    await cdp.send('Page.reload');
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');
    await cdp.evalJs('document.querySelector("button[data-tab=claims]").click()');
    await cdp.waitFor(`document.querySelector('[data-record-id="${newClaim.id}"]').innerText.includes("Refund Approved")`);
    await cdp.evalJs(`document.querySelector('[data-record-id="${newClaim.id}"]').click()`);
    await cdp.waitFor('!!document.querySelector("#claim-receipt-banner")');
    await cdp.screenshot('07-claims-after-reload-and-mcp.png');
    captured.push('07-claims-after-reload-and-mcp.png');
    logStep('claim_submit_reload_and_mcp_decision', {
      claim_id: newClaim.id,
      receipt_id: newClaim.claim_receipt_id,
      persisted_after_reload: true,
      post_infra_event_status: 'approved_refund',
      screenshots: ['05a-claims-start-form.png', '05-claims-proof-rejected.png', '05b-claims-cancelled.png', '06-claims-proof-submitted.png', '07-claims-after-reload-and-mcp.png'],
    });

    // Mobile responsive capture (390x844): Recalls + full Claim flow (start -> proof required -> cancel -> receipt)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp.evalJs('document.querySelector("button[data-tab=recalls]").click()');
    await cdp.waitFor('document.querySelectorAll("[data-view=recalls] .record").length >= 10');
    await new Promise((r) => setTimeout(r, 300));
    const mobileSearchCheck = await cdp.evalJs(`(() => {
      const btn = document.querySelector('#recall-search-btn');
      const r = btn ? btn.getBoundingClientRect() : null;
      return {
        searchBtnHeight: r ? Math.round(r.height) : 0,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    })()`);
    assert.ok(mobileSearchCheck.searchBtnHeight > 0 && mobileSearchCheck.searchBtnHeight <= 52, `Mobile search button wrapped: ${JSON.stringify(mobileSearchCheck)}`);
    assert.ok(mobileSearchCheck.overflowX <= 2, `Mobile horizontal overflow: ${JSON.stringify(mobileSearchCheck)}`);
    await cdp.screenshot('08-mobile-recalls.png');
    captured.push('08-mobile-recalls.png');

    // Mobile claim flow: start claim
    await cdp.evalJs('document.querySelector("#sidebar-new-claim-btn").click()');
    await cdp.waitFor('!!document.querySelector("#claim-create-submit-btn")');
    assert.equal(await cdp.evalJs('Boolean(document.querySelector("#recall-search"))'), false);
    await cdp.evalJs(`(() => {
      document.querySelector('#claim-recall-id').value = 'RW-2026-017';
      document.querySelector('#claim-recall-id').dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('#claim-item-id').value = 'item-fan-dev';
      document.querySelector('#claim-item-id').dispatchEvent(new Event('change', { bubbles: true }));
      const inp = document.querySelector('#claim-proof-id');
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    await cdp.evalJs('document.querySelector("#new-claim-panel").scrollIntoView({ behavior: "instant", block: "start" })');
    await new Promise((r) => setTimeout(r, 150));
    await cdp.screenshot('09-mobile-claim-start.png');
    captured.push('09-mobile-claim-start.png');

    // Mobile claim flow: proof required inline error (no write)
    const claimsBeforeMobile = (await infra.call('env.snapshot', {})).snapshot.data.claims.length;
    await cdp.evalJs('document.querySelector("#claim-create-submit-btn").click()');
    await cdp.waitFor('!!document.querySelector("#claim-proof-error")');
    assert.equal((await infra.call('env.snapshot', {})).snapshot.data.claims.length, claimsBeforeMobile);
    await cdp.evalJs('document.querySelector("#claim-proof-error").scrollIntoView({ behavior: "instant", block: "center" })');
    await new Promise((r) => setTimeout(r, 150));
    await cdp.screenshot('10-mobile-claim-proof-error.png');
    captured.push('10-mobile-claim-proof-error.png');

    // Mobile claim flow: cancel (no write)
    await cdp.evalJs('document.querySelector("#claim-cancel-btn").click()');
    await cdp.waitFor('!document.querySelector("#new-claim-panel") && !!document.querySelector("#claim-receipt-banner")');
    assert.equal((await infra.call('env.snapshot', {})).snapshot.data.claims.length, claimsBeforeMobile);
    await cdp.evalJs('document.querySelector("#claim-receipt-banner").scrollIntoView({ behavior: "instant", block: "start" })');
    await new Promise((r) => setTimeout(r, 150));
    await cdp.screenshot('11-mobile-claim-receipt.png');
    captured.push('11-mobile-claim-receipt.png');

    // Verify direct browser call to forbidden Infra tool returns HTTP 403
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
    assert.equal(cdp.pageErrors.length, 0, `Unexpected browser page errors: ${cdp.pageErrors.join('; ')}`);

    const summaryOut = {
      passed: true,
      browser: cdp.version,
      node: process.version,
      viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
      reference_capture: refStatus,
      screenshots: captured,
      persisted_watchlist_removed_id: removedWlId,
      persisted_claim_id: newClaim.id,
      persisted_receipt_id: newClaim.claim_receipt_id,
      post_event_status: 'approved_refund',
      forbidden_env_reset_status: forbiddenStatus,
      page_errors: cdp.pageErrors.length,
      trace,
    };
    fs.writeFileSync(path.join(__dirname, '../evidence/browser-trace.json'), JSON.stringify(summaryOut, null, 2) + '\n');
    return summaryOut;
  } finally {
    await cdp.close();
    if (host) await host.close();
    if (infra) await infra.close();
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  run()
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
}
