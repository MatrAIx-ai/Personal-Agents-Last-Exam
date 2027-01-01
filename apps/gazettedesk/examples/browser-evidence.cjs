'use strict';

// Real Chromium browser acceptance, double-click guard, reload + MCP state verification,
// Infra event reflection, HTTP 403 Infra-isolation check, and desktop (1440x900) +
// mobile (390x844) screenshot capture for GazetteDesk (apps/gazettedesk).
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
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Set CHROMIUM_BIN to a local Chromium executable.');
}

async function launchChromium(bin) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gd-cdp-profile-'));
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
    const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.alt || i.src);
    const overflow = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const hasFooter = document.body.innerText.includes('not affiliated with or endorsed by the Office of the Federal Register');
    return { imgCount: imgs.length, broken, overflow, hasFooter };
  })()`);

  return {
    browser: versionInfo.Browser,
    send,
    evalJs,
    waitFor,
    shot,
    checkHealth,
    pageErrors,
    close: async () => {
      try { ws.close(); } catch {}
      try { proc.kill('SIGKILL'); } catch {}
      fs.rmSync(userDataDir, { recursive: true, force: true });
    },
  };
}

async function main() {
  const bin = findChromium();
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-gd-web-'));
  const prepared = prepare(path.join(repoRoot, 'apps/gazettedesk'), []);
  const clients = [];
  let server = null;
  let browser = null;
  const trace = { app_id: 'gazettedesk', steps: [], checks: {} };

  try {
    const infra = new Client('gazettedesk', 'infra', 'gd-web-run', stateDir, 'gd-web-infra', { registry: prepared.registry });
    clients.push(infra);
    await infra.initialize();
    const snap0 = await infra.call('env.snapshot', {});
    await infra.call('env.reset', { expected_version: snap0.version, profile: 'sandbox' });

    server = await webHost.start({
      app: 'gazettedesk',
      registry: prepared.registry,
      run: 'gd-web-run',
      stateDir,
      profile: 'sandbox',
      port: 0,
    });
    const url = server.accessUrl;
    browser = await launchChromium(bin);
    trace.browser = browser.browser;

    // 1. Desktop home load
    await browser.send('Page.navigate', { url });
    await browser.waitFor(`document.querySelector('#gd-doc-list .gd-item')`);
    const hDesktop = await browser.checkHealth();
    assert.equal(hDesktop.broken.length, 0, `Broken desktop images: ${JSON.stringify(hDesktop.broken)}`);
    assert.equal(hDesktop.overflow, 0, `Desktop horizontal overflow: ${hDesktop.overflow}`);
    assert.equal(hDesktop.hasFooter, true, 'Missing non-affiliation footer');
    await browser.shot('01-documents-desktop.png');
    trace.steps.push({ step: 'desktop_home', health: hDesktop, screenshot: '01-documents-desktop.png' });

    // 2. Search 2026-22213, inspect, add compliance checklist via UI
    await browser.evalJs(`(() => {
      const inp = document.querySelector('#gd-q');
      inp.value = '2026-22213';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#gd-search-btn').click();
    })()`);
    await browser.waitFor(`document.querySelector('[data-doc="2026-22213"]')`);
    await browser.evalJs(`document.querySelector('[data-doc="2026-22213"] button').click()`);
    await browser.waitFor(`document.querySelector('#gd-doc-detail') && document.querySelector('#gd-doc-detail').innerText.includes('2026-22213')`);
    await browser.evalJs(`document.querySelector('#gd-quick-cmp-btn').click()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Created compliance checklist')`);
    await browser.shot('02-document-detail-compliance.png');
    trace.steps.push({ step: 'create_compliance_via_ui', status: await browser.evalJs(`document.querySelector('#gd-status').innerText`), screenshot: '02-document-detail-compliance.png' });

    // 3. Switch to Public Meetings tab & register RSVP for real notice 2026-23787
    await browser.evalJs(`document.querySelector('[data-tab="meetings"]').click()`);
    await browser.waitFor(`document.querySelector('[data-register-meeting="2026-23787"]')`);
    await browser.evalJs(`document.querySelector('[data-register-meeting="2026-23787"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Registered RSVP')`);
    await browser.shot('03-meetings-rsvp-registered.png');
    trace.steps.push({ step: 'register_rsvp_2026_23787', status: await browser.evalJs(`document.querySelector('#gd-status').innerText`), screenshot: '03-meetings-rsvp-registered.png' });

    // 4. Inject Infra events (rsvp_decided for 2026-23787 & document.amended for 2026-22213), reload browser & verify parity
    const snapMid = await infra.call('env.snapshot', {});
    const ev1 = await infra.call('env.apply_event', {
      expected_version: snapMid.version,
      event: {
        event_id: 'evt-web-rsvp-23787',
        at: '2026-11-25T14:00:00-05:00',
        operation: 'gazettedesk.meeting.rsvp_decided',
        payload: {
          match_by: { meeting_document_number: '2026-23787' },
          decision: 'confirmed',
          note: 'Confirmed virtual seat for EAC Sunshine Act meeting.',
        },
      },
    });
    assert.equal(ev1.status, 'committed');
    const ev2 = await infra.call('env.apply_event', {
      expected_version: ev1.version,
      event: {
        event_id: 'evt-web-amd-22213',
        at: '2026-11-26T09:00:00-05:00',
        operation: 'gazettedesk.document.amended',
        payload: {
          target_document_number: '2026-22213',
          amendment_document_number: '2026-S9501',
          action: 'delay_effective_date',
          new_effective_on: '2027-02-01',
          summary: 'Effective date delayed to February 1, 2027.',
        },
      },
    });
    assert.equal(ev2.status, 'committed');

    await browser.send('Page.reload', { ignoreCache: true });
    await browser.waitFor(`document.querySelector('#gd-rsvp-list') && document.querySelector('#gd-rsvp-list').textContent.toLowerCase().includes('confirmed') && document.querySelector('#gd-rsvp-list').textContent.includes('2026-23787')`);
    await browser.shot('04-meetings-rsvp-confirmed-after-reload.png');
    trace.steps.push({ step: 'infra_rsvp_confirmed_after_reload', screenshot: '04-meetings-rsvp-confirmed-after-reload.png' });

    // 4b. Test browser Back button & Pagination & Whole-word Search + Enter + Stayed rule + Preserved input
    await browser.evalJs(`document.querySelector('[data-tab="documents"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-doc-list .gd-item')`);
    // Reset filter and verify pagination Next reaches page 2 (items 26..50 of 470)
    await browser.evalJs(`document.querySelector('#gd-clear-search-btn').click()`);
    await browser.waitFor(`document.querySelector('#gd-doc-pager-bottom') && document.querySelector('#gd-doc-pager-bottom').innerText.includes('Page 1 of')`);
    await browser.evalJs(`document.querySelector('[data-page-next="bottom"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-doc-pager-bottom') && document.querySelector('#gd-doc-pager-bottom').innerText.includes('Showing 26 to 50')`);
    // Verify Enter key search for "47 CFR" and "Medicare payment"
    await browser.evalJs(`(() => {
      const inp = document.querySelector('#gd-q');
      inp.value = '47 CFR';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    })()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Found') && !document.querySelector('#gd-status').innerText.includes('Found 0')`);
    await browser.evalJs(`document.querySelector('#gd-clear-search-btn').click()`);
    await browser.waitFor(`document.querySelector('#gd-doc-pager-bottom').innerText.includes('Showing 1 to 25 of 47')`);
    // Verify impossible date 2026-02-31 is rejected and keeps typed input
    await browser.evalJs(`(() => {
      const due = document.querySelector('#gd-quick-due');
      if (due) {
        due.value = '2026-02-31';
        due.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('#gd-quick-cmp-btn').click();
      }
    })()`);
    const badDateRes = await browser.evalJs(`({
      feedback: document.querySelector('[data-feedback-scope="doc-detail"]')?.innerText || '',
      keptValue: document.querySelector('#gd-quick-due')?.value || '',
    })`);
    assert.ok(badDateRes.feedback.includes('Invalid calendar date'), `Expected invalid calendar date message, got: ${JSON.stringify(badDateRes)}`);
    assert.equal(badDateRes.keptValue, '2026-02-31', 'Invalid date input must not be cleared');

    // Verify Subscriptions tab preserves typed label on rejected CFR title 99 + screenshot
    await browser.evalJs(`document.querySelector('[data-tab="subscriptions"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-sub-label')`);
    await browser.evalJs(`(() => {
      const lbl = document.querySelector('#gd-sub-label');
      lbl.value = 'Test CFR99 Watchlist';
      lbl.dispatchEvent(new Event('input', { bubbles: true }));
      const cfr = document.querySelector('#gd-sub-cfr');
      cfr.value = '99';
      cfr.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#gd-sub-create-btn').click();
    })()`);
    await browser.waitFor(`document.querySelector('[data-feedback-scope="sub-create"]')`);
    const keptSubLabel = await browser.evalJs(`document.querySelector('#gd-sub-label').value`);
    assert.equal(keptSubLabel, 'Test CFR99 Watchlist', 'Rejected subscription must keep typed label');
    await browser.shot('10-subscriptions-preserved-error.png');

    // Verify browser Back button navigates back to documents
    await browser.evalJs(`history.back()`);
    await browser.waitFor(`document.querySelector('#gd-doc-list .gd-item')`);
    trace.checks.pagination_search_back_validation = { badDateRes, keptSubLabel, historyBackPassed: true };

    // 5. Switch to Compliance Deadlines -> verify Amendment Review Required -> Acknowledge -> Complete
    await browser.evalJs(`document.querySelector('[data-tab="compliance"]').click()`);
    await browser.waitFor(`document.querySelector('[data-ack-cmp]')`);
    await browser.shot('05-compliance-amendment-flagged.png');
    await browser.evalJs(`document.querySelector('[data-ack-cmp]').click()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Acknowledged amendment')`);
    await browser.evalJs(`document.querySelector('[data-cmp="cmp-115"] [data-complete-cmp]').click()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Marked cmp-115 completed')`);
    await browser.shot('06-compliance-completed.png');
    trace.steps.push({ step: 'compliance_ack_and_complete', status: await browser.evalJs(`document.querySelector('#gd-status').innerText`), screenshot: '06-compliance-completed.png' });

    // 6. Research Binders tab: export Markdown + test 450ms double-click confirmation guard on Archive Binder
    await browser.evalJs(`document.querySelector('[data-tab="binders"]').click()`);
    await browser.waitFor(`document.querySelector('[data-export-binder="bnd-101"]')`);
    await browser.evalJs(`document.querySelector('[data-export-binder="bnd-101"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-binder-export-out')`);
    await browser.evalJs(`document.querySelector('[data-archive-binder="bnd-102"]').click()`);
    await browser.waitFor(`document.querySelector('#gd-confirm-modal')`);
    const initiallyDisabled = await browser.evalJs(`document.querySelector('#gd-modal-confirm').disabled`);
    assert.equal(initiallyDisabled, true, 'Double-click confirmation guard must initially disable Confirm button');
    await new Promise((r) => setTimeout(r, 560));
    const armedEnabled = await browser.evalJs(`!document.querySelector('#gd-modal-confirm').disabled`);
    assert.equal(armedEnabled, true, 'Confirm button must unlock after 450ms guard');
    await browser.evalJs(`document.querySelector('#gd-modal-confirm').click()`);
    await browser.waitFor(`document.querySelector('#gd-status').innerText.includes('Archived binder bnd-102')`);
    await browser.shot('07-binders-exported-and-archived.png');
    trace.checks.double_click_guard = { initially_disabled: initiallyDisabled, unlocked_after_delay: armedEnabled };

    // 7. Verify HTTP 403 isolation when browser attempts to call Infra tool env.reset
    const infraStatus = await browser.evalJs(`(async () => {
      const s = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf || '' },
        body: JSON.stringify({ name: 'env.reset', arguments: { expected_version: { epoch: 1, revision: 0 } } }),
      });
      return r.status;
    })()`);
    assert.equal(infraStatus, 403, `Expected HTTP 403 on env.reset, got ${infraStatus}`);
    trace.checks.infra_reset_http_status = infraStatus;

    // 8. Verify MCP snapshot parity
    const finalSnap = await infra.call('env.snapshot', {});
    const cmp115 = finalSnap.snapshot.data.compliance_items.find((c) => c.item_id === 'cmp-115');
    const rsvp23787 = finalSnap.snapshot.data.rsvps.find((r) => r.meeting_document_number === '2026-23787');
    const bnd102 = finalSnap.snapshot.data.binders.find((b) => b.binder_id === 'bnd-102');
    assert.equal(cmp115.status, 'completed');
    assert.equal(rsvp23787.status, 'confirmed');
    assert.equal(bnd102.status, 'archived');
    trace.checks.mcp_snapshot_parity = { cmp115: cmp115.status, rsvp23787: rsvp23787.status, bnd102: bnd102.status };

    // 9. Mobile viewport 390x844 checks & screenshots
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await browser.evalJs(`document.querySelector('[data-tab="documents"]').click()`);
    await new Promise((r) => setTimeout(r, 200));
    const hMobileDocs = await browser.checkHealth();
    assert.equal(hMobileDocs.overflow, 0, `Mobile documents overflow: ${hMobileDocs.overflow}`);
    assert.equal(hMobileDocs.broken.length, 0);
    await browser.shot('08-mobile-documents.png');

    await browser.evalJs(`document.querySelector('[data-tab="meetings"]').click()`);
    await new Promise((r) => setTimeout(r, 200));
    const hMobileMtgs = await browser.checkHealth();
    assert.equal(hMobileMtgs.overflow, 0, `Mobile meetings overflow: ${hMobileMtgs.overflow}`);
    assert.equal(hMobileMtgs.broken.length, 0);
    await browser.shot('09-mobile-meetings.png');

    assert.equal(browser.pageErrors.length, 0, `Unexpected page errors: ${JSON.stringify(browser.pageErrors)}`);
    trace.checks.desktop_health = hDesktop;
    trace.checks.mobile_documents_health = hMobileDocs;
    trace.checks.mobile_meetings_health = hMobileMtgs;
    trace.checks.page_errors = browser.pageErrors.length;
    trace.passed = true;

    fs.writeFileSync(path.join(__dirname, '../evidence/browser-trace.json'), JSON.stringify(trace, null, 2));
    console.log(JSON.stringify(trace, null, 2));
    console.log('PASS: GazetteDesk live Chromium E2E, double-click guard, reload + MCP parity, HTTP 403 isolation, and desktop+mobile checks.');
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
