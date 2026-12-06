'use strict';

// Standalone live reference capture script for CloverVet (requires network access + CHROME_PATH).
// Captures public USDA APHIS Pet Travel pages and public VCA myVCA product overview pages at 1280x820.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const CHROME_PATH = process.env.CHROME_PATH;
if (!CHROME_PATH) {
  console.error('Set CHROME_PATH to a Chromium / Chrome executable before running examples/capture-references.cjs.');
  process.exit(1);
}

const evidenceDir = path.resolve(__dirname, '../evidence');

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
    return res.result?.value;
  }
  async screenshot(outPath, width = 1280, height = 820) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 300));
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function run() {
  fs.mkdirSync(evidenceDir, { recursive: true });
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chrome-ref-'));
  const cdpPort = 19822 + Math.floor(Math.random() * 500);
  const args = [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  if (process.env.https_proxy || process.env.http_proxy) {
    args.push(`--proxy-server=${process.env.https_proxy || process.env.http_proxy}`);
  }
  const chrome = spawn(CHROME_PATH, args, { stdio: 'ignore' });

  let cdp = null;
  try {
    await waitForChrome(cdpPort);
    const targets = await httpGetJson(`http://127.0.0.1:${cdpPort}/json/list`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const refPages = [
      { url: 'https://www.aphis.usda.gov/pet-travel', file: 'ref-01-aphis-pet-travel.png' },
      { url: 'https://www.aphis.usda.gov/pet-travel/state-to-state', file: 'ref-02-aphis-state-to-state.png' },
    ];
    const results = [];
    for (const ref of refPages) {
      try {
        await cdp.send('Page.navigate', { url: ref.url });
        await new Promise((r) => setTimeout(r, 6000));
        const title = await cdp.eval('document.title');
        await cdp.screenshot(path.join(evidenceDir, ref.file), 1280, 820);
        results.push({ url: ref.url, file: ref.file, title, ok: true });
      } catch (e) {
        results.push({ url: ref.url, file: ref.file, error: e.message, ok: false });
      }
    }
    console.log(JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2));
  } finally {
    if (cdp) cdp.close();
    chrome.kill('SIGKILL');
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
