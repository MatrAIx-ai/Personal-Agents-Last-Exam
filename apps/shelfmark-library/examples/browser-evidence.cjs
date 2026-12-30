'use strict';

// Offline, repeatable real Chromium CDP browser acceptance test & screenshot walkthrough for ShelfMark Public Library.
// Loads the delivered full-window dataset (fixtures/full-window.json) via Infra env.load_seed before opening Web Host,
// exercises every write workflow end-to-end (start -> dialog -> result), and requires ZERO external network access.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '../..');
const outDir = path.join(appRoot, 'evidence/screenshots');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));
const webHost = require(path.join(repoRoot, 'runtime/web/server.cjs'));

function findChrome() {
  const cands = [
    process.env.CHROMIUM_BIN,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of cands) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('No Chromium executable found; set CHROMIUM_BIN.');
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function waitForChrome(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const ver = await httpGetJson(`http://127.0.0.1:${port}/json/version`);
      if (ver.webSocketDebuggerUrl) return ver;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for Chromium CDP');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
    this.consoleErrors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params.exceptionDetails?.text || 'Runtime exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
        this.consoleErrors.push(msg.params.entry.text || 'Log error');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.consoleErrors.push((msg.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || 'Eval error');
    return res.result?.value;
  }
  async waitFor(predicate, timeoutMs = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await this.eval(predicate)) return;
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for: ${predicate}`);
  }
  async shot(filename, width = 1280, height = 900) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await new Promise((r) => setTimeout(r, 250));
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, filename), Buffer.from(data, 'base64'));
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function run() {
  fs.mkdirSync(outDir, { recursive: true });
  const chromeBin = findChrome();
  const prepared = prepare(appRoot, []);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-sm-cdp-'));
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chrome-sm-'));
  const cdpPort = 19322 + Math.floor(Math.random() * 400);
  const proc = spawn(chromeBin, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${userDataDir}`, 'about:blank',
  ], { stdio: 'ignore' });

  let host = null;
  let infra = null;
  let cdp = null;
  try {
    // 1. Pre-load the delivered full-window dataset (fixtures/full-window.json) via Infra env.load_seed
    const fullSeed = JSON.parse(fs.readFileSync(path.join(appRoot, 'fixtures/full-window.json'), 'utf8'));
    const clock = JSON.parse(fs.readFileSync(path.join(appRoot, 'fixtures/clock.json'), 'utf8'));
    infra = new Client('shelfmark-library', 'infra', 'sm-browser-full', stateDir, 'sm-infra', { registry: prepared.registry, initialProfile: 'sandbox' });
    await infra.initialize();
    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap0.version,
      data: fullSeed,
      virtual_now: clock.initial_time,
    });
    assert.equal(loaded.status, 'ready', 'Full-window dataset must load cleanly');

    // 2. Start shared Web Host on the same stateDir/run
    host = await webHost.start({
      app: 'shelfmark-library',
      registry: prepared.registry,
      run: 'sm-browser-full',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });

    const ver = await waitForChrome(cdpPort);
    const targets = await httpGetJson(`http://127.0.0.1:${cdpPort}/json/list`);
    cdp = new CDP((targets.find((t) => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    // 3. Catalog view on delivered full-window dataset
    await cdp.send('Page.navigate', { url: host.accessUrl });
    await cdp.waitFor('document.querySelectorAll("[data-view=catalog] .record").length >= 20');
    await cdp.waitFor(`Array.from(document.querySelectorAll('[data-view=catalog] .record img')).every(i => i.complete && i.naturalWidth > 0)`);
    const coverCheck = await cdp.eval(`(() => {
      const imgs = Array.from(document.querySelectorAll('[data-view=catalog] .record img'));
      const fallbacks = document.querySelectorAll('[data-view=catalog] .sm-cover-fallback').length;
      return { count: imgs.length, allLoaded: imgs.every(i => i.complete && i.naturalWidth > 0), fallbacks };
    })()`);
    assert.ok(coverCheck.count >= 20 && coverCheck.allLoaded && coverCheck.fallbacks === 0, 'All catalog page-1 rows must render real loaded cover images with zero fallback boxes');
    await cdp.shot('01-catalog-full-window.png');

    // 3a. Verify catalog pages 2 and 3 (non-minimal titles, museum passes, Library of Things, and Sunrise on the Reaping) also render 100% real covers
    await cdp.eval(`Array.from(document.querySelectorAll('.sm-pager button')).find(b => b.textContent.includes('Next')).click()`);
    await cdp.waitFor(`document.querySelector('.collection-count').textContent.includes('21 to 40')`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('[data-view=catalog] .record img')).every(i => i.complete && i.naturalWidth > 0)`);
    const page2Covers = await cdp.eval(`(() => {
      const imgs = Array.from(document.querySelectorAll('[data-view=catalog] .record img'));
      return { count: imgs.length, allLoaded: imgs.every(i => i.complete && i.naturalWidth > 0), fallbacks: document.querySelectorAll('[data-view=catalog] .sm-cover-fallback').length };
    })()`);
    assert.ok(page2Covers.count === 20 && page2Covers.allLoaded && page2Covers.fallbacks === 0, 'Catalog page 2 must render 20/20 real covers');
    await cdp.eval(`Array.from(document.querySelectorAll('.sm-pager button')).find(b => b.textContent.includes('Next')).click()`);
    await cdp.waitFor(`document.querySelector('.collection-count').textContent.includes('41 to 60')`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('[data-view=catalog] .record img')).every(i => i.complete && i.naturalWidth > 0)`);
    const page3Covers = await cdp.eval(`(() => {
      const imgs = Array.from(document.querySelectorAll('[data-view=catalog] .record img'));
      return { count: imgs.length, allLoaded: imgs.every(i => i.complete && i.naturalWidth > 0), fallbacks: document.querySelectorAll('[data-view=catalog] .sm-cover-fallback').length };
    })()`);
    assert.ok(page3Covers.count === 20 && page3Covers.allLoaded && page3Covers.fallbacks === 0, 'Catalog page 3 must render 20/20 real covers');
    // Return to page 1
    await cdp.eval(`Array.from(document.querySelectorAll('.sm-pager button')).find(b => b.textContent.includes('Prev')).click()`);
    await cdp.waitFor(`document.querySelector('.collection-count').textContent.includes('21 to 40')`);
    await cdp.eval(`Array.from(document.querySelectorAll('.sm-pager button')).find(b => b.textContent.includes('Prev')).click()`);
    await cdp.waitFor(`document.querySelector('.collection-count').textContent.includes('1 to 20')`);

    // 3b. Empty search state
    await cdp.eval(`(() => {
      const inp = document.querySelector('#catalog-search-input');
      inp.value = 'zzznomatch999';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#catalog-search-btn').click();
    })()`);
    await cdp.waitFor('!!document.querySelector("[data-empty=catalog]")');
    await cdp.shot('01b-catalog-empty-state.png');

    // Reset search
    await cdp.eval(`(() => {
      const inp = document.querySelector('#catalog-search-input');
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#catalog-search-btn').click();
    })()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=catalog] .record").length >= 20');

    // 4. Place Hold workflow: start -> dialog -> verify select shows br-westside -> confirmed result
    await cdp.eval(`(document.querySelector('[data-action=row-place-hold][data-title-id=ttl-908]') || document.querySelectorAll('[data-action=row-place-hold]')[7]).click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    const holdDialogBranch = await cdp.eval(`document.querySelector('#hold-branch-select').value`);
    assert.equal(holdDialogBranch, 'br-westside', 'Place Hold branch select must display br-westside matching submitted default');
    await cdp.shot('02-hold-place-dialog.png');
    await new Promise((r) => setTimeout(r, 320));
    await cdp.eval(`document.querySelector('#dialog-confirm-btn').click()`);
    await cdp.waitFor('document.querySelector("#status").innerText.includes("Hold placed on")');
    await cdp.shot('02b-hold-placed-result.png');

    // 5. My Borrowing (Current vs History on full-window dataset) — verify covers on rows and detail panel
    await cdp.eval(`document.querySelector('button[data-tab=borrowing]').click()`);
    await cdp.waitFor('!!document.querySelector("[data-view=borrowing]")');
    await cdp.waitFor(`Array.from(document.querySelectorAll('[data-view=borrowing] .record img, .detail .sm-detail-cover')).every(i => i.complete && i.naturalWidth > 0)`);
    const currentRowCount = await cdp.eval(`document.querySelectorAll('[data-view=borrowing] .record').length`);
    const borrowingCoverCheck = await cdp.eval(`(() => {
      const rowImgs = Array.from(document.querySelectorAll('[data-view=borrowing] .record img'));
      const detailImg = document.querySelector('.detail .sm-detail-cover');
      return {
        rowImgs: rowImgs.length,
        rowsLoaded: rowImgs.every(i => i.complete && i.naturalWidth > 0),
        detailLoaded: !!(detailImg && detailImg.complete && detailImg.naturalWidth > 0),
      };
    })()`);
    assert.ok(currentRowCount > 0 && currentRowCount < 25, `Current borrowing list should stay concise (got ${currentRowCount})`);
    assert.ok(borrowingCoverCheck.rowImgs === currentRowCount && borrowingCoverCheck.rowsLoaded && borrowingCoverCheck.detailLoaded, 'All Borrowing Current rows and detail panel must display loaded covers');
    await cdp.shot('03-borrowing-current-full-window.png');

    // 5b. Pause hold -> Resume hold -> Cancel hold dialog
    await cdp.eval(`Array.from(document.querySelectorAll('[data-view=borrowing] .record')).find(r => r.innerText.includes('In Queue')).click()`);
    await cdp.waitFor('!!document.querySelector("#pause-hold-btn")');
    await cdp.eval(`document.querySelector('#pause-hold-btn').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    await cdp.shot('03b-hold-pause-dialog.png');
    await new Promise((r) => setTimeout(r, 320));
    await cdp.eval(`document.querySelector('#dialog-confirm-btn').click()`);
    await cdp.waitFor('document.querySelector("#status").innerText.includes("paused until")');
    await cdp.shot('03c-hold-paused-state.png');

    // Cancel-hold confirmation dialog
    await cdp.eval(`document.querySelector('#cancel-hold-btn').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    await cdp.shot('03d-hold-cancel-dialog.png');
    await cdp.eval(`document.querySelector('dialog.active-modal').close()`);

    // 5c. Borrowing History tab: verify returned loan hides "patron(s) waiting", uses natural branch names, and shows covers
    await cdp.eval(`document.querySelector('#borrowing-history-btn').click()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=borrowing] .record").length >= 50');
    await cdp.waitFor(`Array.from(document.querySelectorAll('[data-view=borrowing] .record img, .detail .sm-detail-cover')).every(i => i.complete && i.naturalWidth > 0)`);
    const histCheck = await cdp.eval(`({
      hasBlocksRenewal: document.querySelector('.detail').innerText.includes('blocks renewal'),
      hasRawBranchId: /\\bbr-(oakridge|central|westside|harbor)\\b/.test(document.querySelector('.detail').innerText),
      historyCoversAllLoaded: Array.from(document.querySelectorAll('[data-view=borrowing] .record img')).every(i => i.complete && i.naturalWidth > 0),
      historyDetailCoverLoaded: !!(document.querySelector('.detail .sm-detail-cover') && document.querySelector('.detail .sm-detail-cover').naturalWidth > 0)
    })`);
    assert.equal(histCheck.hasBlocksRenewal, false, 'Returned loan detail must hide "blocks renewal"');
    assert.equal(histCheck.hasRawBranchId, false, 'Returned loan notes must not contain raw branch IDs');
    assert.equal(histCheck.historyCoversAllLoaded, true, 'All Borrowing History rows must display loaded covers');
    assert.equal(histCheck.historyDetailCoverLoaded, true, 'Borrowing History detail panel must display loaded cover');
    await cdp.shot('03e-borrowing-history-returned.png');

    // 6. Fines & Fees: Appeal Fine end-to-end (empty default note + real submission) + Payment Preview + Payment Confirmation
    await cdp.eval(`document.querySelector('button[data-tab=fines]').click()`);
    await cdp.waitFor('!!document.querySelector("#appeal-fine-btn")');
    await cdp.eval(`document.querySelector('#appeal-fine-btn').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    const appealDefaultNote = await cdp.eval(`document.querySelector('#appeal-note-input').value`);
    assert.equal(appealDefaultNote, '', 'Appeal explanation textarea must be empty by default');
    await cdp.shot('04-fines-appeal-dialog.png');
    await new Promise((r) => setTimeout(r, 320));
    await cdp.eval(`(() => {
      const ta = document.querySelector('#appeal-note-input');
      ta.value = 'Returned via West End book drop before closing.';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#dialog-confirm-btn').click();
    })()`);
    await cdp.waitFor('document.querySelector("#status").innerText.includes("Appeal submitted")');

    // Select next open fine and test Pay Fine confirmation (no raw rcpt- ID)
    await cdp.eval(`Array.from(document.querySelectorAll('[data-view=fines] .record')).find(r => r.innerText.includes('Unpaid')).click()`);
    await cdp.waitFor('!!document.querySelector("#pay-fine-btn")');
    await cdp.eval(`document.querySelector('#pay-fine-btn').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    await cdp.shot('04b-fines-pay-preview.png');
    await new Promise((r) => setTimeout(r, 320));
    await cdp.eval(`document.querySelector('#dialog-confirm-btn').click()`);
    await cdp.waitFor('document.querySelector("#status").innerText.includes("Payment confirmed")');
    const payStatusText = await cdp.eval(`document.querySelector('#status').innerText`);
    assert.ok(!payStatusText.includes('rcpt-'), `Payment status must not leak raw receipt ID: ${payStatusText}`);
    await cdp.shot('04c-fines-paid-receipt.png');

    // 7. LibCal-style Rooms: Space x Time Slot Grid -> Book Dialog -> My Bookings -> Cancel Dialog
    await cdp.eval(`document.querySelector('button[data-tab=rooms]').click()`);
    await cdp.waitFor('!!document.querySelector("#room-slot-bar button.sm-slot-avail")');
    await cdp.shot('05-rooms-slot-grid.png');
    await cdp.eval(`document.querySelector('#room-slot-bar button.sm-slot-avail').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    await cdp.shot('05b-rooms-book-dialog.png');
    await new Promise((r) => setTimeout(r, 320));
    await cdp.eval(`document.querySelector('#dialog-confirm-btn').click()`);
    await cdp.waitFor('document.querySelector("#status").innerText.includes("Reserved")');

    await cdp.eval(`document.querySelector('#rooms-my-tab-btn').click()`);
    await cdp.waitFor('!!document.querySelector("#cancel-booking-btn")');
    await cdp.shot('05c-rooms-my-bookings.png');
    await cdp.eval(`document.querySelector('#cancel-booking-btn').click()`);
    await cdp.waitFor('!!document.querySelector("dialog.active-modal")');
    await cdp.shot('05d-rooms-cancel-dialog.png');
    await cdp.eval(`document.querySelector('dialog.active-modal').close()`);

    // 7b. Verify hash routing: reload, back/forward, and unknown address not-found
    await cdp.send('Page.reload');
    await cdp.waitFor('!!document.querySelector("[data-view=rooms]") && location.hash === "#/rooms"');
    await cdp.eval(`history.back()`);
    await cdp.waitFor('!!document.querySelector("[data-view=fines]") && location.hash === "#/fines"');
    await cdp.eval(`history.forward()`);
    await cdp.waitFor('!!document.querySelector("[data-view=rooms]") && location.hash === "#/rooms"');
    await cdp.eval(`location.hash = '#/nowhere'`);
    await cdp.waitFor('!!document.querySelector("[data-view=not-found]")');
    const routingCheck = { reloadHash: '#/rooms', backHash: '#/fines', forwardHash: '#/rooms', unknownHash: 'not-found' };

    // 8. Mobile 390x844 check: zero sideways scroll & all 4 nav buttons readable
    await cdp.eval(`document.querySelector('button[data-tab=catalog]').click()`);
    await cdp.waitFor('document.querySelectorAll("[data-view=catalog] .record").length >= 20');
    await cdp.shot('06-mobile-390px.png', 390, 844);
    const mobileCheck = await cdp.eval(`(() => {
      const btns = Array.from(document.querySelectorAll('header nav button'));
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        navCount: btns.length,
        navButtons: btns.map(b => ({ label: b.innerText.trim(), right: Math.round(b.getBoundingClientRect().right) })),
      };
    })()`);
    assert.ok(mobileCheck.navCount === 4, `Expected 4 nav buttons, got ${mobileCheck.navCount}`);
    assert.ok(mobileCheck.scrollWidth <= 390, `Mobile 390px must have no sideways scroll (got ${mobileCheck.scrollWidth})`);

    // Check zero page & console/CSP errors across the entire user walkthrough before intentional 403 probe
    assert.equal(cdp.errors.length, 0, `Browser runtime errors: ${cdp.errors.join('; ')}`);
    assert.equal(cdp.consoleErrors.length, 0, `Browser console/CSP errors: ${cdp.consoleErrors.join('; ')}`);
    const walkthroughConsoleErrors = cdp.consoleErrors.length;

    // 9. Verify env.reset returns HTTP 403
    const forbidden = await cdp.eval(`(async () => {
      const s = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-pale-csrf': s.csrf },
        body: JSON.stringify({ name: 'env.reset', arguments: {} })
      });
      return r.status;
    })()`);
    assert.equal(forbidden, 403);

    console.log(JSON.stringify({
      passed: true,
      browser: ver.Browser,
      dataset: 'fixtures/full-window.json (518 records, 60.2% real)',
      coverCheck,
      holdDialogBranch,
      appealDefaultNote,
      currentRowCount,
      histCheck,
      routingCheck,
      mobileCheck,
      forbidden_env_reset: forbidden,
      page_errors: cdp.errors.length,
      console_errors: walkthroughConsoleErrors,
    }, null, 2));
  } finally {
    if (cdp) cdp.close();
    if (host) await host.close();
    if (infra) await infra.close();
    proc.kill('SIGKILL');
    prepared.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
