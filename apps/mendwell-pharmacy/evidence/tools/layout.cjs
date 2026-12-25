'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { COMPOSED } = require('./composed.cjs');

const root = path.resolve(__dirname, '..', '..', '..', '..');
const TOOL = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const { facts: FACTS, challenge } = JSON.parse(execFileSync('python3', ['-I', '-B', '-c',
  'import json, sys; sys.path.insert(0, sys.argv[1]); import layout_facts as f; print(json.dumps({"facts": f.FACTS, "challenge": f.CHALLENGE.pattern}))',
  TOOL], { encoding: 'utf8' }));
const CHALLENGE = new RegExp(challenge, 'i');
const SETTLE_MS = 1200;

const mode = process.argv[2];
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PAIRS = process.argv.flatMap((x, i) => process.argv[i - 1] === '--pair' ? [x.split(/=(.*)/s).slice(0, 2)] : []);
const HAR = arg('har'), AT = arg('at'), CLOSE = arg('close');
const width = Number(arg('width', 1280)), height = Number(arg('height', 900));
const out = arg('out'), shots = arg('shots');
if (!['reference', 'candidate'].includes(mode) || !PAIRS.length || PAIRS.some(p => !p[1]) || !out || !shots || (mode === 'reference' && !(HAR && AT))) {
  console.error('usage: layout.cjs reference --pair NAME=ADDRESS --har SESSION.har --at TIME [--close TEXT] --out reference.json --shots DIR | layout.cjs candidate --pair NAME=ROUTE [--pair ...] --out candidate.json --shots DIR [--width 1280 --height 900 --limit 300]');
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

async function measure(page, name) {
  const seen = await page.evaluate(() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000));
  if (CHALLENGE.test(seen)) return { facts_version: 9, url: page.url(), measurement_error: 'the page is a bot check or queue, not the page itself' };
  const document_only = await page.evaluate('(' + FACTS + ')()'), shadow_roots = await page.evaluate(COMPOSED), facts = await page.evaluate('(' + FACTS + ')()');
  const file = path.join(shots, shotName(name));
  fs.mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width, height: facts.scroll_h } });
  plain(file);
  const same = JSON.stringify(document_only) === JSON.stringify(facts);
  console.log(name + ': ' + shadow_roots + ' shadow roots; ' + (same ? 'the same facts with and without them' : 'without them: ' + summary(name, document_only)));
  return { ...facts, shadow_roots, shot: path.relative(path.dirname(path.resolve(out)), file) };
}

function summary(name, f) {
  if (f.measurement_error) return name + ': not measured: ' + f.measurement_error;
  const t = f.top, sd = f.side, c = f.columns, cd = f.cards, rw = f.rows;
  const rail = !sd.w ? '-' : sd.w > 0 ? sd.w + ' left' : (-sd.w) + ' right';
  return `${name}: top bar ${t.h || '-'}  side rail ${rail}  columns ${c.n}, widest ${c.w}  content ${f.content ? f.content.x + '+' + f.content.w : '-'}  cards ${cd ? cd.cols + ' x ' + cd.w + 'x' + cd.h : '-'}  rows ${rw ? rw.w + 'x' + rw.h + '/' + rw.cells + ' cells' : '-'}  pictures ${Math.round(f.pictures * 100)}%`;
}

const counts = { blocked: 0, allowed: 0, websockets: 0 };
let browser, host, stateDir;

async function cleanup() {
  await browser?.close().catch(() => {});
  await host?.close().catch(() => {});
  if (stateDir) fs.rmSync(stateDir, { recursive: true, force: true });
}

const failed = e => ({ facts_version: 9, measurement_error: (e.name + ' ' + e.message.split('\n')[0]).slice(0, 200) });

async function reference() {
  browser = await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking', '--disable-component-update', '--no-pings', '--disable-sync', '--disable-domain-reliability'] });
  const facts = {};
  for (const [name, address] of PAIRS) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'America/New_York' });
    await context.routeFromHAR(HAR, { notFound: 'abort' });
    await context.routeWebSocket(/.*/, ws => { counts.websockets += 1; ws.close(); });
    const page = await context.newPage();
    page.on('requestfailed', () => { counts.blocked += 1; });
    page.on('requestfinished', () => { counts.allowed += 1; });
    await page.clock.setFixedTime(new Date(AT));
    try {
      await page.goto(address, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await settle(page);
      if (CLOSE) { await page.getByText(CLOSE, { exact: true }).first().click(); await settle(page); }
      facts[name] = { ...await measure(page, name), recorded_at: new Date(AT).toISOString() };
    } catch (e) { facts[name] = failed(e); }
    facts[name].url = address;
    await context.close();
  }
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
  const facts = {};
  for (const [name, route] of PAIRS) {
    const page = await context.newPage();
    try {
      await page.goto(origin + '/' + route, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.getElementById('status')?.textContent === 'All changes saved');
      await page.locator('[data-list=stores] [data-store-card]:visible, article[data-store-page]:visible').first().waitFor();
      await settle(page);
      await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth));
      const seen = await page.evaluate(() => ({ address: location.hash, section: document.body.dataset.section, stores: document.querySelectorAll('[data-list=stores] [data-store-card]').length, store: document.querySelector('article[data-store-page]')?.dataset.storePage || null }));
      console.log('Mendwell page: ' + JSON.stringify(seen) + ', title "' + (await page.title()).slice(0, 60) + '"');
      facts[name] = await measure(page, name);
    } catch (e) { facts[name] = failed(e); }
    facts[name].url = 'http://127.0.0.1:PORT/' + route;
    await page.close();
  }
  return facts;
}

async function main() {
  const timer = setTimeout(async () => { console.error('time limit reached; stopping'); await Promise.race([cleanup(), new Promise(r => setTimeout(r, 10000))]); process.exit(3); }, Number(arg('limit', 300)) * 1000);
  timer.unref();
  const facts = mode === 'reference' ? await reference() : await candidate();
  for (const [name, f] of Object.entries(facts)) console.log(summary(name, f));
  console.log('browser ' + browser.version() + ', viewport ' + width + ' × ' + height + '; requests blocked ' + counts.blocked + (mode === 'reference' ? ' (websockets ' + counts.websockets + ')' : '') + ', allowed ' + counts.allowed);
  const kept = mode === 'reference' && fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
  fs.writeFileSync(out, JSON.stringify({ ...kept, ...facts }, null, 1) + '\n');
  await cleanup();
  if (Object.values(facts).some(f => f.measurement_error)) process.exitCode = 1;
}
main().catch(async e => { console.error(e.name + ' ' + String(e.message).slice(0, 300)); await cleanup(); process.exit(1); });
