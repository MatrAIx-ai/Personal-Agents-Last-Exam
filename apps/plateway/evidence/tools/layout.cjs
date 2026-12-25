'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const appDir = path.resolve(__dirname, '..', '..');
const root = path.resolve(appDir, '..', '..');
const { chromium } = require('playwright');
const { withBarsAtEnd } = require('./bars.cjs');

const SKILL = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const { facts: FACTS, challenge } = JSON.parse(execFileSync('python3', ['-I', '-B', '-c',
  'import json, sys; sys.path.insert(0, sys.argv[1]); import layout_facts as f; print(json.dumps({"facts": f.FACTS, "challenge": f.CHALLENGE.pattern}))',
  SKILL], { encoding: 'utf8' }));
const CHALLENGE = new RegExp(challenge, 'i');
const SETTLE_MS = 1200, PART = 2000;
const NAMES = ['home', 'search', 'search-none', 'store', 'store-closed', 'dish', 'cart-empty', 'cart'];
const SEARCH = 'chicken', NO_MATCH = 'zzqxkv', OPEN = 'r-4', CLOSED = 'r-3', DISH = 'mi-435';
const CLOSED_CLOCK = '2026-11-18T23:40:00-05:00';
const FIXTURE = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/minimal.json'), 'utf8'));
const NOT_PICTURED = JSON.parse(fs.readFileSync(path.join(appDir, 'gui/photos/PHOTOS.json'), 'utf8')).photos.find(p => p.kind === 'dish' && p.id === DISH).not_with_options || [];
const REQUIRED = FIXTURE.dishes.find(d => d.id === DISH).option_groups.filter(g => g.required).map(g => g.options.find(o => !NOT_PICTURED.includes(o.id)).id);

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const side = process.argv[2];
const width = Number(arg('width', 1280)), height = Number(arg('height', 900));
const out = arg('out'), shots = arg('shots'), limit = Number(arg('limit', 300));
const set = arg('set', width < 600 ? 'phone' : 'desktop');
const scale = Number(arg('scale', set === 'phone' ? 3 : 2));
const scales = Object.fromEntries(arg('scales', '').split(',').filter(Boolean).map(pair => pair.split('=')).map(([name, ratio]) => [name, Number(ratio)]));
if (side === 'saved' ? !arg('facts') || !arg('report') || !shots : !['reference', 'candidate', 'picture'].includes(side) || !out || (side !== 'picture' && !shots) || (side === 'reference' && !arg('dir')) || (side === 'picture' && !arg('file'))) {
  console.error('usage: layout.cjs reference --dir <folder of saved pages> [--set desktop|phone] --out <json> --shots <dir> [--width 1280 --height 900 --scale 2 --scales cart=1 --limit 300]\n       layout.cjs candidate --out <json> --shots <dir> [--width 1280 --height 900 --limit 300]\n       layout.cjs picture --file <saved page> --out <jpg> [--width 1280 --height 900 --scale 2 --limit 300]\n       layout.cjs saved --facts <reference json> --report <report folder> --shots <dir>');
  process.exit(2);
}

function shotName(name) {
  const stem = name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80);
  return stem + '-' + crypto.createHash('sha256').update(name, 'utf8').digest('hex') + '.jpg';
}

function savedPictures() {
  const facts = JSON.parse(fs.readFileSync(arg('facts'), 'utf8')), report = path.join(arg('report'), 'shots');
  fs.rmSync(shots, { recursive: true, force: true });
  fs.mkdirSync(shots, { recursive: true });
  for (const [name, { shot }] of Object.entries(facts)) {
    const copy = path.join(report, 'ref-' + crypto.createHash('sha256').update(name + '\0' + shot, 'utf8').digest('hex') + path.extname(shot));
    if (!fs.existsSync(copy)) throw Error('The report has no saved picture of the reference page ' + name + '.');
    fs.copyFileSync(copy, path.join(shots, path.basename(shot)));
  }
  console.log(Object.keys(facts).length + ' reference pictures put back from the report');
}

async function settle(page) {
  try { await page.waitForLoadState('networkidle', { timeout: 20000 }); } catch {}
  await page.evaluate('document.fonts.ready');
  await page.waitForTimeout(SETTLE_MS);
}

function stripMetadata(file) {
  const data = fs.readFileSync(file);
  const parts = [data.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= data.length && data[i] === 0xff) {
    const marker = data[i + 1];
    if (marker === 0xda) break;
    const length = data.readUInt16BE(i + 2);
    if (!((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) parts.push(data.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  parts.push(data.subarray(i));
  fs.writeFileSync(file, Buffer.concat(parts));
}

const COVER = () => {
  const COUNT = /\d[\d,.]*\s*[kK]?\+?\s+contributions?/gi;
  const counts = node => (node.textContent.match(COUNT) || []).length;
  const cards = new Set();
  for (const slider of document.querySelectorAll('[data-testid=carousel-slider]')) {
    if (!counts(slider)) continue;
    for (const child of slider.children) if (!/of 5 stars/i.test(child.textContent)) cards.add(child);
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    COUNT.lastIndex = 0;
    if (!COUNT.test(text.textContent)) continue;
    let card = text.parentElement;
    while (card.parentElement && card.parentElement !== document.body && counts(card.parentElement) === 1) card = card.parentElement;
    cards.add(card);
  }
  const reviews = cards.size, streets = [];
  for (const button of document.querySelectorAll('[data-testid=addressTextButton]')) { streets.push(button.textContent.split(',')[0].trim()); cards.add(button); }
  const named = text => streets.some(street => street && text.textContent.includes(street));
  const places = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let text = places.nextNode(); text; text = places.nextNode()) if (named(text) && !/^(SCRIPT|STYLE)$/.test(text.parentElement.tagName)) cards.add(text.parentElement);
  if (cards.size) {
    const style = document.createElement('style');
    style.textContent = '[data-layout-covered]{background:#d4d4d4 none !important;color:transparent !important;text-shadow:none !important}[data-layout-covered] *,[data-layout-covered]::before,[data-layout-covered]::after{visibility:hidden !important}';
    document.head.append(style);
    for (const card of cards) card.setAttribute('data-layout-covered', 'true');
  }
  const left = [];
  const check = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let text = check.nextNode(); text; text = check.nextNode()) {
    COUNT.lastIndex = 0;
    if ((COUNT.test(text.textContent) || named(text)) && !text.parentElement.closest('[data-layout-covered], script, style')) left.push(text);
  }
  return { covered: reviews, left: left.length };
};

async function cover(page) {
  const { covered, left } = await page.evaluate(COVER);
  if (left) throw Error(left + ' details of customers could not be covered');
  return covered;
}

async function whole(page, file, across, tall) {
  const parts = [];
  for (let y = 0; y < tall; y += PART) parts.push((await page.screenshot({ fullPage: true, type: 'png', scale: 'css', clip: { x: 0, y, width: across, height: Math.min(PART, tall - y) } })).toString('base64'));
  const context = await browser.newContext(), sheet = await context.newPage();
  try {
    const joined = await sheet.evaluate(async ({ parts, across, tall, part }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: across, height: tall }), pen = canvas.getContext('2d');
      for (const [at, data] of parts.entries()) { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); pen.drawImage(image, 0, at * part); }
      return canvas.toDataURL('image/jpeg', 0.7);
    }, { parts, across, tall, part: PART });
    fs.writeFileSync(file, Buffer.from(joined.slice(joined.indexOf(',') + 1), 'base64'));
  } finally { await context.close(); }
  stripMetadata(file);
}

async function measure(page, name, hide = false) {
  const seen = await page.evaluate(() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000));
  if (CHALLENGE.test(seen)) return { facts_version: 9, measurement_error: 'the page is a bot check or queue, not the page itself' };
  const facts = await page.evaluate('(' + FACTS + ')()');
  if (hide) covered[name] = await cover(page);
  fs.mkdirSync(shots, { recursive: true });
  const file = path.join(shots, shotName(name));
  await withBarsAtEnd(page, facts.scroll_h, () => whole(page, file, facts.viewport, facts.scroll_h));
  facts.shot = path.relative(path.dirname(path.resolve(out)), file).split(path.sep).join('/');
  return facts;
}

function summary(name, f) {
  if (f.measurement_error) return name + ': not measured: ' + f.measurement_error;
  const t = f.top, sd = f.side, c = f.columns, cd = f.cards, rw = f.rows;
  const rail = !sd.w ? '-' : sd.w > 0 ? sd.w + ' left' : (-sd.w) + ' right';
  return `${name}: top bar ${t.h || '-'}  side rail ${rail}  columns ${c.n}  cards ${cd ? cd.cols : '-'}x${cd ? cd.w : '-'}  rows ${rw ? rw.h : '-'}px/${rw ? rw.cells : '-'} cells  pictures ${Math.round(f.pictures * 100)}%`;
}

const counts = { blocked: 0, allowed: 0, websockets: 0 };
const covered = {};
let browser, host, stateDir;

async function cleanup() {
  await browser?.close().catch(() => {});
  await host?.close().catch(() => {});
  if (stateDir) fs.rmSync(stateDir, { recursive: true, force: true });
}

async function offlineContext(ratio = scale) {
  browser ??= await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking', '--disable-component-update', '--no-pings', '--disable-sync', '--disable-domain-reliability'] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio, offline: true, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' });
  await context.route('**/*', route => {
    if (/^(file|data|blob):/i.test(route.request().url())) { counts.allowed += 1; return route.continue(); }
    counts.blocked += 1;
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket(/.*/, ws => { counts.websockets += 1; counts.blocked += 1; ws.close(); });
  return context;
}

async function picture() {
  const context = await offlineContext();
  const page = await context.newPage();
  await page.goto(pathToFileURL(path.resolve(arg('file'))).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await settle(page);
  const seen = await page.evaluate(() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000));
  if (CHALLENGE.test(seen)) throw Error('the page is a bot check or queue, not the page itself');
  covered.picture = await cover(page);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  await withBarsAtEnd(page, tall, () => whole(page, out, width, tall));
  await context.close();
  return null;
}

async function reference() {
  const dir = path.resolve(arg('dir'));
  const got = {};
  for (const name of NAMES) {
    const file = 'dd-' + name + '-' + set + '.mhtml';
    const context = await offlineContext(scales[name] || scale);
    const page = await context.newPage();
    try {
      await page.goto(pathToFileURL(path.join(dir, file)).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await settle(page);
      got[name] = await measure(page, name, true);
    } catch (e) {
      got[name] = { facts_version: 9, measurement_error: (e.name + ' ' + e.message.split('\n')[0]).slice(0, 200) };
    }
    got[name].url = file;
    console.log(summary(name, got[name]) + (covered[name] ? '  (customer reviews covered: ' + covered[name] + ')' : ''));
    await context.close();
  }
  return got;
}

async function candidate() {
  const { start } = require(path.join(root, 'runtime/web/server.cjs'));
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-layout-'));
  host = await start({ app: 'plateway', stateDir, run: 'plateway-layout-' + width, profile: 'sandbox', registry: path.join(root, 'apps.registry.json') });
  const origin = host.url;
  browser = await chromium.launch({ headless: true, args: ['--lang=en-US', '--disable-background-networking', '--disable-component-update', '--no-pings'] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const u = route.request().url();
    if (u === origin || u.startsWith(origin + '/') || /^(data|blob):/i.test(u)) { counts.allowed += 1; return route.continue(); }
    counts.blocked += 1;
    return route.abort('blockedbyclient');
  });
  context.setDefaultTimeout(20000);
  const first = await context.newPage();
  await first.goto(host.accessUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await settle(first);
  await first.close();

  const idle = page => page.locator('#app[aria-busy=false]').waitFor();
  const photos = page => page.waitForFunction(() => [...document.querySelectorAll('img[data-photo-id]')].every(i => i.dataset.photoReady === 'true'));
  const visit = async (page, hash, ready) => {
    await page.goto(origin + '/' + hash, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.locator(ready).first().waitFor();
    await idle(page);
    await photos(page);
  };
  const ids = page => page.evaluate(() => [...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')].map(e => e.dataset.restaurantId));
  const advanceTo = async at => {
    const { Client } = require(path.join(root, 'runtime/client.cjs'));
    const infra = new Client('plateway', 'infra', host.run, stateDir, 'pale-local-driver', { registry: path.join(root, 'apps.registry.json') });
    try {
      await infra.initialize();
      const snap = await infra.call('env.snapshot', {});
      const r = await infra.call('env.advance_time', { expected_version: snap.version, virtual_now: at, request_id: 'layout-clock-' + at });
      if (r.status !== 'committed') throw Error('clock advance: ' + JSON.stringify(r));
    } finally { await infra.close(); }
  };
  const openCart = async page => {
    await page.locator('[data-action=open-cart]').first().click();
    await page.locator('.window[open] [data-window-heading]').first().waitFor();
    await idle(page);
    await photos(page);
  };
  const openDish = async page => {
    await visit(page, '#/restaurants/' + OPEN, '[data-list=menu] [data-item-id=' + DISH + ']');
    await page.locator('[data-list=menu] [data-item-id=' + DISH + ']').click();
    await page.locator('.window[open] [data-action=add-to-cart]').waitFor();
    await idle(page);
    await photos(page);
  };
  const STATES = {
    home: page => visit(page, '#/restaurants', '[data-list=restaurants] [data-restaurant-id]'),
    search: async page => {
      await visit(page, '#/restaurants?q=' + SEARCH, '[data-list=restaurants] [data-restaurant-id]');
      if (!(await ids(page)).length) throw Error('no results for the search');
    },
    'search-none': async page => {
      await visit(page, '#/restaurants?q=' + NO_MATCH, '[data-list=restaurants] .empty');
      if ((await ids(page)).length) throw Error('the search found restaurants');
    },
    store: page => visit(page, '#/restaurants/' + OPEN, '[data-status-line]'),
    'store-closed': async page => {
      await advanceTo(CLOSED_CLOCK);
      await visit(page, '#/restaurants/' + CLOSED, '[data-status-line]');
      if (!/^Closed/.test(await page.locator('[data-status-line]').first().innerText())) throw Error('the restaurant is not closed');
    },
    dish: openDish,
    'cart-empty': async page => {
      await visit(page, '#/restaurants', '[data-list=restaurants] [data-restaurant-id]');
      await openCart(page);
      if (await page.locator('.window[open] [data-line-id]').count()) throw Error('the cart is not empty');
    },
    cart: async page => {
      await openDish(page);
      for (const id of REQUIRED) await page.locator('.window[open] [data-option="' + id + '"]').check();
      await page.locator('.window[open] [data-action=add-to-cart]').click();
      await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.getElementById('status').textContent === 'All changes saved' && !document.querySelector('dialog.window[open] [data-action=add-to-cart]'));
      if (await page.locator('.window[open]').count()) await page.locator('[data-action=close-window]').click();
      await page.locator('dialog.window[open]').waitFor({ state: 'detached' }).catch(() => {});
      await openCart(page);
      const lines = await page.evaluate(() => new Set([...document.querySelectorAll('.window[open] [data-line-id]')].map(e => e.dataset.lineId)).size);
      if (lines !== 1) throw Error('the cart has ' + lines + ' lines');
    }
  };
  const got = {};
  for (const name of [...NAMES].sort((x, y) => (x === 'store-closed' ? 1 : 0) - (y === 'store-closed' ? 1 : 0))) {
    const page = await context.newPage();
    try {
      await STATES[name](page);
      await settle(page);
      got[name] = await measure(page, name);
      got[name].url = got[name].url.replace(origin, 'http://127.0.0.1:PORT');
    } catch (e) {
      got[name] = { facts_version: 9, url: 'http://127.0.0.1:PORT/', measurement_error: (e.name + ' ' + e.message.split('\n')[0]).slice(0, 200) };
    }
    console.log(summary(name, got[name]));
    await page.close();
  }
  await context.close();
  return got;
}

async function main() {
  const timer = setTimeout(async () => { console.error('time limit of ' + limit + ' s reached'); await Promise.race([cleanup(), new Promise(r => setTimeout(r, 10000))]); process.exit(3); }, limit * 1000);
  timer.unref();
  if (side === 'saved') savedPictures();
  else if (side === 'picture') {
    await picture();
    console.log('picture written; customer reviews covered: ' + covered.picture + '; requests blocked ' + counts.blocked + ' (WebSockets ' + counts.websockets + '), allowed ' + counts.allowed);
  } else {
    fs.rmSync(shots, { recursive: true, force: true });
    const got = side === 'reference' ? await reference() : await candidate();
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(got, null, 1) + '\n');
    console.log(Object.values(got).filter(f => !f.measurement_error).length + ' of ' + NAMES.length + ' pages measured; requests blocked ' + counts.blocked + ' (WebSockets ' + counts.websockets + '), allowed ' + counts.allowed);
  }
  await cleanup();
  if (counts.blocked > 0 && side !== 'candidate') process.exitCode = 4;
}

main().catch(async e => { console.error(e.name + ' ' + String(e.message).slice(0, 300)); await cleanup(); process.exit(1); });
