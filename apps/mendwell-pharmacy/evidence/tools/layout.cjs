'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..', '..', '..', '..');
const TOOL = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const { facts: FACTS, challenge } = JSON.parse(execFileSync('python3', ['-I', '-B', '-c',
  'import json, sys; sys.path.insert(0, sys.argv[1]); import layout_facts as f; print(json.dumps({"facts": f.FACTS, "challenge": f.CHALLENGE.pattern}))',
  TOOL], { encoding: 'utf8' }));
const CHALLENGE = new RegExp(challenge, 'i');
const SETTLE_MS = 1200;

const mode = process.argv[2];
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const NAME = arg('name', 'stores'), ROUTE = arg('route', '#/stores'), FILE = arg('file');
const width = Number(arg('width', 1280)), height = Number(arg('height', 900));
const out = arg('out'), shots = arg('shots');
if (!['reference', 'candidate'].includes(mode) || !out || !shots || (mode === 'reference' && !FILE)) {
  console.error('usage: layout.cjs reference --file SAVED.mhtml --out reference.json --shots DIR | layout.cjs candidate --out candidate.json --shots DIR [--width 1280 --height 900 --limit 300]');
  process.exit(2);
}

const shotName = name => name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) + '-' + crypto.createHash('sha256').update(name, 'utf8').digest('hex') + '.jpg';

function plain(file) {
  const b = fs.readFileSync(file), parts = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    const k = b[i + 1], n = b.readUInt16BE(i + 2);
    if (!((k >= 0xe1 && k <= 0xef) || k === 0xfe)) parts.push(b.subarray(i, i + 2 + n));
    i += 2 + n;
  }
  parts.push(b.subarray(i));
  fs.writeFileSync(file, Buffer.concat(parts));
}

async function settle(page) {
  try { await page.waitForLoadState('networkidle', { timeout: 20000 }); } catch {}
  await page.evaluate('document.fonts.ready');
  await page.waitForTimeout(SETTLE_MS);
}

async function measure(page) {
  const seen = await page.evaluate(() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000));
  if (CHALLENGE.test(seen)) return { facts_version: 9, url: page.url(), measurement_error: 'the page is a bot check or queue, not the page itself' };
  const facts = await page.evaluate('(' + FACTS + ')()');
  fs.mkdirSync(shots, { recursive: true });
  const file = path.join(shots, shotName(NAME));
  await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width: facts.viewport, height: Math.min(2400, facts.scroll_h) } });
  plain(file);
  facts.shot = path.relative(path.dirname(path.resolve(out)), file);
  return facts;
}

function summary(f) {
  if (f.measurement_error) return NAME + ': not measured: ' + f.measurement_error;
  const t = f.top, sd = f.side, c = f.columns, cd = f.cards, rw = f.rows;
  const rail = !sd.w ? '-' : sd.w > 0 ? sd.w + ' left' : (-sd.w) + ' right';
  return `${NAME}: top bar ${t.h || '-'}  side rail ${rail}  columns ${c.n}  cards ${cd ? cd.cols : '-'}x${cd ? cd.w : '-'}  rows ${rw ? rw.h : '-'}px/${rw ? rw.cells : '-'} cells  pictures ${Math.round(f.pictures * 100)}%`;
}

const counts = { blocked: 0, allowed: 0, websockets: 0 };
let browser, host, stateDir;

async function cleanup() {
  await browser?.close().catch(() => {});
  await host?.close().catch(() => {});
  if (stateDir) fs.rmSync(stateDir, { recursive: true, force: true });
}

async function reference() {
  browser = await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking', '--disable-component-update', '--no-pings', '--disable-sync', '--disable-domain-reliability'] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, offline: true, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' });
  await context.route('**/*', route => {
    if (/^(file|data|blob):/i.test(route.request().url())) { counts.allowed += 1; return route.continue(); }
    counts.blocked += 1;
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket(/.*/, ws => { counts.websockets += 1; counts.blocked += 1; ws.close(); });
  const page = await context.newPage();
  let facts;
  try {
    await page.goto(pathToFileURL(path.resolve(FILE)).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await settle(page);
    facts = await measure(page);
  } catch (e) {
    facts = { facts_version: 9, measurement_error: (e.name + ' ' + e.message.split('\n')[0]).slice(0, 200) };
  }
  facts.url = path.basename(FILE);
  return facts;
}

async function candidate() {
  const { start } = require(path.join(root, 'runtime/web/server.cjs'));
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-layout-'));
  host = await start({ app: 'mendwell-pharmacy', stateDir, run: 'mendwell-pharmacy-layout', profile: 'sandbox', registry: path.join(root, 'apps.registry.json') });
  const origin = host.url;
  browser = await chromium.launch({ headless: true, args: ['--lang=en-US', '--disable-background-networking', '--disable-component-update', '--no-pings'] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const u = route.request().url();
    if (u === origin || u.startsWith(origin + '/') || /^(data|blob):/i.test(u)) { counts.allowed += 1; return route.continue(); }
    counts.blocked += 1;
    return route.abort('blockedbyclient');
  });
  context.setDefaultTimeout(15000);
  const first = await context.newPage();
  await first.goto(host.accessUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await settle(first);
  await first.close();
  const page = await context.newPage();
  let facts;
  try {
    await page.goto(origin + '/' + ROUTE, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.getElementById('status')?.textContent === 'All changes saved');
    await page.locator('[data-list=stores] [data-store-card]').first().waitFor();
    await settle(page);
    facts = await measure(page);
    const seen = await page.evaluate(() => ({ address: location.hash, section: document.body.dataset.section, stores: document.querySelectorAll('[data-list=stores] [data-store-card]').length }));
    console.log('Mendwell page: ' + JSON.stringify(seen) + ', title "' + (await page.title()).slice(0, 60) + '"');
  } catch (e) {
    facts = { facts_version: 9, measurement_error: (e.name + ' ' + e.message.split('\n')[0]).slice(0, 200) };
  }
  facts.url = 'http://127.0.0.1:PORT/' + ROUTE;
  return facts;
}

async function main() {
  const timer = setTimeout(async () => { console.error('time limit reached; stopping'); await Promise.race([cleanup(), new Promise(r => setTimeout(r, 10000))]); process.exit(3); }, Number(arg('limit', 300)) * 1000);
  timer.unref();
  const facts = mode === 'reference' ? await reference() : await candidate();
  console.log(summary(facts));
  console.log('browser ' + browser.version() + ', viewport ' + width + ' × ' + height + '; requests blocked ' + counts.blocked + (mode === 'reference' ? ' (websockets ' + counts.websockets + ')' : '') + ', allowed ' + counts.allowed);
  fs.writeFileSync(out, JSON.stringify({ [NAME]: facts }, null, 1) + '\n');
  await cleanup();
  if (facts.measurement_error) process.exitCode = 1;
}
main().catch(async e => { console.error(e.name + ' ' + String(e.message).slice(0, 300)); await cleanup(); process.exit(1); });
