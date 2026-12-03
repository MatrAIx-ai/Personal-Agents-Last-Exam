'use strict';

// 100% offline Chromium CDP browser walkthrough & ordered workflow screenshot capture for CloverVet.
// Requires CHROME_PATH in the environment; makes zero external network requests.
// For live public reference captures (APHIS Pet Travel / VCA myVCA), run examples/capture-references.cjs separately.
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

const CHROME_PATH = process.env.CHROME_PATH;
if (!CHROME_PATH) {
  console.error('Set CHROME_PATH to a Chromium / Chrome executable before running examples/browser-evidence.cjs.');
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
  async screenshot(outPath, width = 1280, height = 820) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await new Promise((r) => setTimeout(r, 250));
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

const RAW_LEAK_RE = /person-sam|person-claire|beef_protein|fear_free_room|routine_visits|pickup_only|ALLERGEN_CONFLICT|HEARTWORM_TEST_OVERDUE|HANDLING_CONSTRAINT_MISMATCH|WEIGHT_BAND_MISMATCH|NO_REFILLS_REMAINING|stale_version|virtual_now|\bpet-mochi\b|\brfl-101\b|\bappt-201\b/;

async function assertNoLeaks(cdp, label) {
  const leak = await cdp.eval(`(() => {
    const text = document.body.innerText;
    const m = text.match(${RAW_LEAK_RE});
    return m ? m[0] : null;
  })()`);
  assert.equal(leak, null, `${label}: leaked internal token "${leak}"`);
}

async function run() {
  fs.mkdirSync(evidenceDir, { recursive: true });
  const prepared = prepare(appRoot, []);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-clovervet-cdp-'));
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chrome-cv-'));
  const cdpPort = 19722 + Math.floor(Math.random() * 500);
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

    host = await webHost.start({
      app: 'clovervet',
      registry: prepared.registry,
      run: 'cv-cdp-run',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });

    await cdp.send('Page.navigate', { url: host.accessUrl });
    await new Promise((r) => setTimeout(r, 1200));

    // 01: Pets view (profile + real Wikimedia pet portrait + visit timeline + vaccination & lab ledgers)
    const petsCheck = await cdp.eval(`(() => {
      const img = document.querySelector('.cv-pet-portrait');
      const text = document.body.innerText;
      return {
        hasShell: Boolean(document.querySelector('.app-shell')),
        imgLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
        hasTimeline: text.includes('Visit Timeline'),
        hasVaxLedger: text.includes('Vaccination Record'),
        hasLabLedger: text.includes('Lab Results'),
        hash: window.location.hash,
      };
    })()`);
    assert.equal(petsCheck.hasShell, true);
    assert.equal(petsCheck.imgLoaded, true, 'Real pet portrait photo must render inside .cv-pet-portrait');
    assert.equal(petsCheck.hasTimeline, true, 'Pet detail must display Visit Timeline');
    assert.equal(petsCheck.hasVaxLedger, true, 'Pet detail must display Vaccination Record');
    assert.equal(petsCheck.hasLabLedger, true, 'Pet detail must display Lab Results');
    await assertNoLeaks(cdp, '01-pets');
    await cdp.screenshot(path.join(evidenceDir, '01-pets-profile-card.png'), 1280, 860);

    // 03-pre: Appointments check while inactive pets are hidden -> Pepper & Oliver must display real names (not "Pet") + Reschedule button contrast check
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Appointments')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    const apptChecks = await cdp.eval(`(() => {
      const text = document.body.innerText;
      const resched = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Reschedule appointment');
      const color = resched ? getComputedStyle(resched).color : '';
      const clinicImg = document.querySelector('.cv-clinic-photo');
      return {
        hasPepper: text.includes('Pepper'),
        hasOliver: text.includes('Oliver'),
        reschedColor: color,
        clinicImgLoaded: Boolean(clinicImg && clinicImg.complete && clinicImg.naturalWidth > 0),
        hash: window.location.hash,
      };
    })()`);
    assert.equal(apptChecks.hasPepper, true, 'Pepper 2025 visits must display Pepper (not fallback "Pet")');
    assert.equal(apptChecks.hasOliver, true, 'Oliver 2025 visits must display Oliver (not fallback "Pet")');
    assert.equal(apptChecks.reschedColor, 'rgb(255, 255, 255)', `Expected white text on Reschedule button, got ${apptChecks.reschedColor}`);
    assert.equal(apptChecks.clinicImgLoaded, true, 'Clinic branch photo must load in Appointment detail');
    await assertNoLeaks(cdp, '03-appointments-start');
    await cdp.screenshot(path.join(evidenceDir, '03-appointments-slots.png'), 1280, 860);

    // 02: Return to Pets & toggle Show inactive pets (transferred + deceased reachable)
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Pets')).click()`);
    await new Promise((r) => setTimeout(r, 300));
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Show inactive pets')).click()`);
    await new Promise((r) => setTimeout(r, 600));
    await assertNoLeaks(cdp, '02-inactive-pets');
    await cdp.screenshot(path.join(evidenceDir, '02-pets-with-inactive.png'), 1280, 860);

    // Back to Appointments -> cancel appt-201
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Appointments')).click()`);
    await new Promise((r) => setTimeout(r, 400));

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel appointment').click()`);
    await new Promise((r) => setTimeout(r, 800));
    const cancelStatus = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(cancelStatus.includes('Cancel appointment saved'), `Expected cancel confirmation, got: ${cancelStatus}`);
    await assertNoLeaks(cdp, '03b-appointments-cancelled');
    await cdp.screenshot(path.join(evidenceDir, '03b-appointment-cancelled.png'), 1280, 860);

    // 04: Vaccinations, Labs & Clearances (pet portraits + formal Health Certificate document sheet)
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Vaccinations')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    const clrCheck = await cdp.eval(`(() => ({
      hasDocSheet: Boolean(document.querySelector('.cv-doc-sheet')),
      loadedCardPhotos: Array.from(document.querySelectorAll('.cv-card-photo')).filter((i) => i.complete && i.naturalWidth > 0).length,
    }))()`);
    assert.equal(clrCheck.hasDocSheet, true, 'Clearance detail must render formal document sheet');
    assert.ok(clrCheck.loadedCardPhotos >= 4, `Expected real pet portraits on clearance cards, got ${clrCheck.loadedCardPhotos}`);
    await assertNoLeaks(cdp, '04-clearances-ledger');
    await cdp.screenshot(path.join(evidenceDir, '04-clearances-draft-expired.png'), 1280, 860);

    // 05: Prescriptions & Refills -> verify hash route persists across full Page.reload() -> trigger allergen denial
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Prescriptions')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    await cdp.send('Page.reload');
    await new Promise((r) => setTimeout(r, 900));
    const rxHashAfterReload = await cdp.eval(`window.location.hash`);
    assert.ok(rxHashAfterReload.startsWith('#/prescriptions'), `Expected reload to stay on #/prescriptions, got ${rxHashAfterReload}`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Request clinic pickup refill')).click()`);
    await new Promise((r) => setTimeout(r, 900));
    const denialStatus = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(denialStatus.includes('Beef Protein') && denialStatus.includes('Mochi'), `Expected human-friendly allergen banner, got: ${denialStatus}`);
    await assertNoLeaks(cdp, '05-allergen-denied');
    await cdp.screenshot(path.join(evidenceDir, '05-prescriptions-allergen-denied.png'), 1280, 820);

    // 05b: Select HydroBalance Kibble (has active refill rfl-101) -> verify Amend & Cancel refill controls + cancel refill
    await cdp.eval(`Array.from(document.querySelectorAll('.record')).find(b => b.textContent.includes('HydroBalance')).click()`);
    await new Promise((r) => setTimeout(r, 350));
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel refill').click()`);
    await new Promise((r) => setTimeout(r, 900));
    const cancelRefillStatus = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(cancelRefillStatus.includes('Cancel refill request saved'), `Expected cancel refill confirmation, got: ${cancelRefillStatus}`);
    await assertNoLeaks(cdp, '05b-refill-cancelled');
    await cdp.screenshot(path.join(evidenceDir, '05b-refill-cancelled.png'), 1280, 820);

    // 05c: Trigger stale-version conflict via an out-of-band /api/call write that advances server version
    // while leaving the UI's cached state.version stale, then trigger a UI write to verify human-friendly conflict handling.
    await cdp.eval(`(async () => {
      const sess = await fetch('/session').then(r => r.json());
      const cur = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-pale-csrf': sess.csrf },
        body: JSON.stringify({ name: 'clovervet.pet.list', arguments: {} }),
      }).then(r => r.json());
      const body = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-pale-csrf': sess.csrf },
        body: JSON.stringify({
          name: 'clovervet.pet.update',
          arguments: {
            id: 'pet-biscuit',
            patch: { notes: 'Concurrent clinic chart update.' },
            expected_version: cur.version,
            request_id: 'concurrent-write-1',
          },
        }),
      }).then(r => r.json());
      if (body.status !== 'committed') throw new Error('Expected concurrent write to commit: ' + JSON.stringify(body));
    })()`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Request clinic pickup refill')).click()`);
    await new Promise((r) => setTimeout(r, 900));
    const staleStatus = await cdp.eval(`document.getElementById('status').textContent`);
    assert.ok(staleStatus.includes('updated in another session'), `Expected human-friendly stale-version banner, got: ${staleStatus}`);
    await assertNoLeaks(cdp, '05c-stale-version');
    await cdp.screenshot(path.join(evidenceDir, '05c-stale-version-refresh.png'), 1280, 820);

    // 06: Mobile responsive view (390x844)
    await cdp.eval(`Array.from(document.querySelectorAll('header nav button')).find(b => b.textContent.includes('Pets')).click()`);
    await new Promise((r) => setTimeout(r, 300));
    await assertNoLeaks(cdp, '06-mobile-pets');
    await cdp.screenshot(path.join(evidenceDir, '06-mobile-pets.png'), 390, 844);

    assert.equal(cdp.errors.length, 0, `CloverVet browser runtime errors: ${cdp.errors.join('; ')}`);

    console.log(JSON.stringify({
      passed: true,
      offline: true,
      browser: ver.Browser,
      petsCheck,
      cancelStatus,
      denialStatus,
      cancelRefillStatus,
      staleStatus,
      pageErrors: cdp.errors.length,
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
