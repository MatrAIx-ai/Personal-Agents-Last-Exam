'use strict';

// 100% offline Chromium CDP browser walkthrough & ordered screenshot capture for Trailhead Parks & Rec.
// Pass Chrome executable via --chrome <path> or CHROME_PATH env var; makes zero external network requests.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');

const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '../..');
const evidenceDir = path.join(appRoot, 'evidence');
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));
const webHost = require(path.join(repoRoot, 'runtime/web/server.cjs'));

const chromeArgIdx = process.argv.indexOf('--chrome');
const CHROME_PATH =
  (chromeArgIdx !== -1 && process.argv[chromeArgIdx + 1]) || process.env.CHROME_PATH;
if (!CHROME_PATH) {
  console.error('Pass --chrome <path> or set CHROME_PATH before running examples/browser-evidence.cjs.');
  process.exit(1);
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
        const entry = msg.params.entry || {};
        const url = String(entry.url || '');
        const txt = String(entry.text || 'Log error');
        if (url.endsWith('/favicon.ico') || txt.includes('favicon.ico')) return;
        this.consoleErrors.push(txt);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
        if (txt.includes('favicon.ico')) return;
        this.consoleErrors.push(txt || 'Console error');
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
  async screenshot(outPath, width = 1440, height = 900, fullPage = true) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await new Promise((r) => setTimeout(r, 250));
    const params = { format: 'png' };
    if (fullPage) {
      const metrics = await this.send('Page.getLayoutMetrics');
      const contentH = Math.max(height, Math.ceil(metrics.contentSize?.height || height));
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width, height: contentH, scale: 1 };
    }
    const { data } = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

const RAW_LEAK_RE = /person-elena|person-marcus|person-leo|10_visit_lap_swim|general_liability=|duplicate_enrollment|cancellation_window_closed|stale_version|waiver_consent_required|age_ineligible|Cedar Ridge Aquatics Center|#prg-/;

async function assertNoLeaks(cdp, label) {
  const leak = await cdp.eval(`(() => {
    const m = document.body.innerText.match(${RAW_LEAK_RE});
    return m ? m[0] : null;
  })()`);
  assert.equal(leak, null, `${label}: leaked internal token "${leak}"`);
}

async function run() {
  fs.mkdirSync(evidenceDir, { recursive: true });
  const prepared = prepare(appRoot, []);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-trailhead-cdp-'));
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chrome-th-'));
  const cdpPort = 19222 + Math.floor(Math.random() * 500);
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let host = null;
  let cdp = null;
  try {
    const ver = await waitForChrome(cdpPort);
    const targets = await httpGetJson(`http://127.0.0.1:${cdpPort}/json/list`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    host = await webHost.start({
      app: 'trailhead-rec',
      registry: prepared.registry,
      run: 'th-cdp-run',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });

    await cdp.send('Page.navigate', { url: host.accessUrl });
    await new Promise((r) => setTimeout(r, 2000));

    // 1. Programs view (#/programs): ActiveNet text rows, View fee details, sort & List/Map toggle
    const layoutCheck = await cdp.eval(`(() => {
      const rows = Array.from(document.querySelectorAll('.th-activenet-row'));
      return {
        hasShell: Boolean(document.querySelector('.app-shell')),
        adoptedSheets: document.adoptedStyleSheets.length,
        hasRiverbend: document.body.innerText.includes('Riverbend Aquatics Center'),
        rowCount: rows.length,
        hasFeeLink: document.body.innerText.includes('View fee details'),
        hash: window.location.hash,
      };
    })()`);
    assert.equal(layoutCheck.hasShell, true);
    assert.ok(layoutCheck.adoptedSheets >= 1, 'Expected adoptedStyleSheets styling');
    assert.equal(layoutCheck.hasRiverbend, true, 'Expected real seed facility name Riverbend Aquatics Center');
    assert.ok(layoutCheck.rowCount >= 250 && layoutCheck.hasFeeLink, `Expected >=250 open ActiveNet activity rows, got ${JSON.stringify(layoutCheck)}`);
    await assertNoLeaks(cdp, '01-programs');
    // Verify dropdown retains selected value (no snap-back)
    const dropdownCheck = await cdp.eval(`(() => {
      const sel = document.getElementById('th-age-select');
      sel.value = 'adult';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      const afterAdult = document.getElementById('th-age-select').value;
      const sel2 = document.getElementById('th-age-select');
      sel2.value = 'all';
      sel2.dispatchEvent(new Event('change', { bubbles: true }));
      return { afterAdult, afterReset: document.getElementById('th-age-select').value };
    })()`);
    assert.equal(dropdownCheck.afterAdult, 'adult', `Dropdown snapped back: ${JSON.stringify(dropdownCheck)}`);
    assert.equal(dropdownCheck.afterReset, 'all');
    // Verify favorite toggle persists across reload
    await cdp.eval(`document.querySelector('[data-program-id="prg-swim-l3-sat"] .th-fav-btn').click()`);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.send('Page.reload');
    await new Promise((r) => setTimeout(r, 1800));
    const favAfterReload = await cdp.eval(`document.querySelector('[data-program-id="prg-swim-l3-sat"] .th-fav-btn').getAttribute('aria-pressed')`);
    assert.equal(favAfterReload, 'true', 'Favorite heart must persist across reload');
    // Toggle back to clean state before screenshot
    await cdp.eval(`document.querySelector('[data-program-id="prg-swim-l3-sat"] .th-fav-btn').click()`);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.screenshot(path.join(evidenceDir, '01-programs-catalog.png'), 1440, 900, true);

    // 1b. Activity Detail route (#/programs/prg-swim-l3-sat) via title click (tests pushState)
    await cdp.eval(`document.querySelector('[data-program-id="prg-swim-l3-sat"] .th-row-title').click()`);
    await new Promise((r) => setTimeout(r, 400));
    const detailCheck = await cdp.eval(`(() => ({
      hash: window.location.hash,
      hasFeeHeading: document.body.innerText.includes('View fee details'),
    }))()`);
    assert.equal(detailCheck.hash, '#/programs/prg-swim-l3-sat');
    assert.equal(detailCheck.hasFeeHeading, true, 'Expected ActiveNet fee card on Activity Detail page');
    await assertNoLeaks(cdp, '01b-program-detail');
    await cdp.screenshot(path.join(evidenceDir, '01b-program-detail.png'), 1440, 900, true);

    // 2. Household & Passes (#/household): verify household.update_member UI works
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Household')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    await assertNoLeaks(cdp, '02-household');
    await cdp.screenshot(path.join(evidenceDir, '02-household-passes.png'), 1440, 900, true);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Edit contact & facility').click()`);
    await new Promise((r) => setTimeout(r, 250));
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Save changes').click()`);
    await new Promise((r) => setTimeout(r, 1400));
    const memberUpdateStatus = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(memberUpdateStatus.includes('completed'), `Expected member update completed, got: ${memberUpdateStatus}`);

    // 3. Enrollments & Waitlist Offer (#/enrollments) -> accept offer
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Enrollments')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    await assertNoLeaks(cdp, '03-enrollments-offer');
    await cdp.screenshot(path.join(evidenceDir, '03-enrollments-offer-pending.png'), 1440, 900, true);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Accept waitlist offer').click()`);
    await new Promise((r) => setTimeout(r, 1400));
    const afterAccept = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(afterAccept.includes('completed'), `Expected accept_offer completed, got: ${afterAccept}`);
    await assertNoLeaks(cdp, '04-enrollments-accepted');
    await cdp.screenshot(path.join(evidenceDir, '04-enrollments-accepted-transfer.png'), 1440, 900, true);

    // 4. Courts & Facilities (#/courts): verify facility photos with attribution, Eastern Time, reload persistence, Back/Forward
    await cdp.eval(`document.querySelector('header nav button[data-tab="courts"]').click()`);
    await new Promise((r) => setTimeout(r, 400));
    await cdp.eval(`history.back()`);
    await new Promise((r) => setTimeout(r, 350));
    const backHash = await cdp.eval(`window.location.hash`);
    assert.equal(backHash, '#/enrollments', `history.back() from #/courts should return to #/enrollments (got ${backHash})`);
    await cdp.eval(`history.forward()`);
    await new Promise((r) => setTimeout(r, 350));
    const fwdHash = await cdp.eval(`window.location.hash`);
    assert.equal(fwdHash, '#/courts', `history.forward() should return to #/courts (got ${fwdHash})`);

    await cdp.send('Page.reload');
    await new Promise((r) => setTimeout(r, 2000));
    const courtsCheck = await cdp.eval(`(() => {
      const facImgs = Array.from(document.querySelectorAll('.th-fac-card img'));
      return {
        hashAfterReload: window.location.hash,
        hasUtc: document.body.innerText.includes(' UTC'),
        hasEt: document.body.innerText.includes(' ET'),
        loadedFacPhotos: facImgs.filter((i) => i.complete && i.naturalWidth > 0).length,
        inlineCreditRepeated: document.body.innerText.includes('Photo: John Phelan'),
      };
    })()`);
    assert.equal(courtsCheck.hashAfterReload, '#/courts', 'Reloading #/courts must stay on #/courts');
    assert.equal(courtsCheck.hasUtc, false, 'Court times should use Eastern Time (ET), not UTC');
    assert.equal(courtsCheck.hasEt, true, 'Expected Eastern Time (ET) labels on court slots');
    assert.equal(courtsCheck.loadedFacPhotos, 4, `Expected 4 facility thumbnails (once per facility), got ${JSON.stringify(courtsCheck)}`);
    assert.equal(courtsCheck.inlineCreditRepeated, false, 'Photo credit should live on #/credits rather than repeating per court row');
    await assertNoLeaks(cdp, '05-courts');
    await cdp.screenshot(path.join(evidenceDir, '05-courts-bookings.png'), 1440, 900, true);

    // Check #/credits footer page carries photo attribution
    await cdp.eval(`Array.from(document.querySelectorAll('footer button')).find(b => b.textContent.includes('Photo & Data Credits')).click()`);
    await new Promise((r) => setTimeout(r, 300));
    const creditsCheck = await cdp.eval(`({ hash: window.location.hash, hasPhelan: document.body.innerText.includes('John Phelan') })`);
    assert.equal(creditsCheck.hash, '#/credits');
    assert.equal(creditsCheck.hasPhelan, true, 'Expected CC BY attribution on #/credits page');
    await cdp.eval(`document.querySelector('header nav button[data-tab="courts"]').click()`);
    await new Promise((r) => setTimeout(r, 300));

    // 2025 historical reservations in table must not render Cancel booking
    const pastHasCancel = await cdp.eval(`(() => {
      const rows = Array.from(document.querySelectorAll('.th-res-table tbody tr'));
      return rows.some(r => r.textContent.includes('2025') && r.textContent.includes('Cancel booking'));
    })()`);
    assert.equal(pastHasCancel, false, '2025 historical reservation must not offer Cancel booking');

    // 5. Mobile responsive check (390x844)
    await cdp.eval(`document.querySelector('header nav button[data-tab="programs"]').click()`);
    await new Promise((r) => setTimeout(r, 300));
    await assertNoLeaks(cdp, '06-mobile-programs');
    await cdp.screenshot(path.join(evidenceDir, '06-mobile-programs.png'), 390, 844, false);

    assert.equal(cdp.errors.length, 0, `Browser runtime errors: ${cdp.errors.join('; ')}`);
    assert.equal(cdp.consoleErrors.length, 0, `Browser console/CSP errors: ${cdp.consoleErrors.join('; ')}`);
    console.log(JSON.stringify({
      passed: true,
      offline: true,
      browser: ver.Browser,
      layoutCheck,
      dropdownCheck,
      creditsCheck,
      memberUpdateStatus,
      afterAccept,
      pastHasCancel,
      pageErrors: cdp.errors.length,
      consoleErrors: cdp.consoleErrors.length,
    }, null, 2));
  } finally {
    if (cdp) cdp.close();
    if (host) await host.close();
    chrome.kill('SIGKILL');
    prepared.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
