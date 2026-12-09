#!/usr/bin/env node
'use strict';
// Every control on every page responds (docs/gui-standard.md, section 4).
//   node apps/porchswap/tests/web.controls.cjs [--chrome PATH] [--out DIR] [--jobs 4]
// On a fresh run of the real Web Host, in a real Chromium, it opens each page by its address, finds every button,
// link, menu, choice list, radio button and check box that is shown and enabled, and uses each one on a fresh load of
// that page: a click, or another choice in a list. A control passes when the address changes, the page changes, or the
// page asks Porchswap something; a choice list, radio button or check box also when it then holds what was chosen.
// A control that does none of these is dead, and the run fails. So does any script
// error, console error or failed request. Menus are opened first, so the controls inside them are used too.
// Controls of one kind on one page (the cards of a grid, the rows of a list) are tried three at a time, not all.
// What happened to each control goes to report.json in --out.
// Writes made by these clicks are real writes to a throwaway run. The pages are tried in four groups, each on a fresh
// run of its own, side by side (--jobs N).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
  return null;
}
const runtime = locateRuntime();
let playwright = null;
try { playwright = require('playwright'); } catch { /* reported below */ }
if (!runtime || !playwright) {
  console.error(!runtime ? 'The public runtime is not beside this package; set PALE_RUNTIME_ROOT.' : 'Playwright is not installed; run `npm ci` and `npx playwright install chromium` in the repository root.');
  process.exit(2);
}
const repo = path.dirname(runtime);
const { start } = require(path.join(runtime, 'web/server.cjs'));
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const out = path.resolve(option('--out') || path.join(repo, '.artifacts/web/porchswap-controls'));
const registry = path.join(appDir, 'web.registry.json');
const SERVES_PAGE_FILES = fs.readFileSync(path.join(runtime, 'web/server.cjs'), 'utf8').includes('web.root');
const PER_KIND = 3;

// Runs in the page: the controls that can be used, each with a name that says what it is and a kind shared by its like.
const CONTROLS = () => {
  const shown = n => { const r = n.getBoundingClientRect(), c = getComputedStyle(n); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && !n.closest('[hidden]'); };
  const ids = ['data-listing-id', 'data-thread-id', 'data-offer-id', 'data-order-id', 'data-notification-id', 'data-open-listing', 'data-open-thread', 'data-open-order', 'data-open-offer', 'data-open-profile', 'data-category', 'data-value', 'data-message-id'];
  const marks = ['data-action', 'data-nav', 'data-filter', 'data-field', 'data-account-tab', 'data-approval', 'aria-label', 'name', 'title'];
  const out = [];
  for (const n of document.querySelectorAll('button, a[href], summary, select, input[type=radio], input[type=checkbox]')) {
    if (!shown(n) || n.disabled || n.closest('fieldset[disabled]')) continue;
    const text = (n.innerText || n.value || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    const mark = marks.map(a => n.getAttribute(a) ? a + '=' + n.getAttribute(a) : '').filter(Boolean).join(' ');
    const holder = n.closest(ids.map(a => '[' + a + ']').join(','));
    const id = holder ? ids.map(a => holder.getAttribute(a)).find(Boolean) : '';
    const kind = n.tagName.toLowerCase() + ' ' + (mark || (holder ? 'in [' + ids.find(a => holder.hasAttribute(a)) + ']' : text));
    n.setAttribute('data-ctl-i', String(out.length));
    out.push({ index: out.length, kind, name: kind + (id ? ' @' + id : '') + (text && !mark.includes(text) ? ' "' + text + '"' : ''), tag: n.tagName.toLowerCase(), type: n.type || '' });
  }
  return out;
};
const SIGNATURE = () => { const html = document.querySelector('#app').innerHTML.replace(/ data-ctl-i="\d+"/g, ''); return location.hash + ' ' + html.length + ':' + [...html].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7); };

// One fresh run of the Host per group of pages, so that the writes the clicks make on one page cannot change what
// another page offers, and the groups run side by side (--jobs, 4 by default).
async function group(browser, routes, k, problems, report) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'porchswap-controls-'));
  const run = 'porchswap-controls-' + k;
  const host = await start({ app: 'porchswap', registry, stateDir, run, profile: 'sandbox' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Tokyo', locale: 'en-US' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const asked = [];
  // Each problem says on which page, and after which control, it happened.
  let at = 'the first load';
  const problem = text => problems.push(text + ' (' + at + ')');
  page.on('pageerror', e => problem('script error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problem('console: ' + m.text()); });
  page.on('response', r => {
    const where = new URL(r.url()).pathname;
    if (r.status() >= 400 && !(where === '/previews/index.json' && !SERVES_PAGE_FILES)) problem('request ' + where + ' ' + r.status() + (where === '/api/call' ? ' ' + (r.request().postData() || '').slice(0, 160) : ''));
  });
  // A picture still loading when the page goes on to the next control, or when a list is drawn again, is cut short
  // by the browser (net::ERR_ABORTED); so is the tab's icon, a blob: address the page draws. Neither is a failure.
  page.on('requestfailed', r => {
    const error = r.failure()?.errorText || '';
    if (r.url().startsWith('blob:') || (r.resourceType() === 'image' && error === 'net::ERR_ABORTED')) return;
    problem('request ' + new URL(r.url()).pathname + ' failed: ' + error);
  });
  page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/')) asked.push(r.url()); });
  page.on('dialog', d => d.dismiss());
  const settled = () => page.waitForFunction(() => {
    const status = document.getElementById('status');
    return document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && status && (status.textContent === 'All changes saved' || status.dataset.error === 'true') && !document.body.dataset.psRouting;
  }, null, { timeout: 20000 });
  // A page that does not come up is a failure of its own, with what the page said, and the run goes on.
  const load = async route => {
    at = 'loading ' + route;
    await page.goto('about:blank');
    await page.goto(host.url + '/' + route);
    try {
      await page.locator('#records [data-clock]').waitFor({ state: 'attached', timeout: 20000 });
      await settled();
    } catch (e) {
      const said = await page.evaluate(() => ({ status: document.getElementById('status')?.textContent, busy: document.querySelector('#app')?.getAttribute('aria-busy'), address: location.hash })).catch(() => ({}));
      problems.push('page ' + route + ' did not finish loading: ' + JSON.stringify(said));
      await page.screenshot({ path: path.join(out, 'stuck-' + route.replace(/[^a-z0-9]+/gi, '-') + '.png') }).catch(() => {});
      return false;
    }
    await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    return true;
  };
  await page.goto(host.accessUrl);
  await page.locator('#records [data-clock]').waitFor();
  for (const route of routes) {
    const entry = { route, run, controls: [] }, tried = new Set(), perKind = {};
    for (let guard = 0; guard < 400; guard++) {
      if (!(await load(route))) break;
      const controls = await page.evaluate(CONTROLS);
      const next = controls.find(c => !tried.has(c.name) && (perKind[c.kind] || 0) < PER_KIND);
      if (!next) break;
      tried.add(next.name); perKind[next.kind] = (perKind[next.kind] || 0) + 1;
      const before = await page.evaluate(SIGNATURE), calls = asked.length;
      const node = page.locator('[data-ctl-i="' + next.index + '"]');
      at = route + ', ' + next.name;
      let how = 'click', valueSet = false;
      try {
        if (next.tag === 'select') {
          const values = await node.evaluate(s => [...s.options].map(o => o.value).filter(v => v !== s.value));
          how = 'choose ' + JSON.stringify(values[0]);
          await node.selectOption(values[0]);
          valueSet = (await node.count()) === 1 && (await node.inputValue()) === values[0];
        } else if (next.type === 'radio' || next.type === 'checkbox') { how = 'check'; await node.check(); valueSet = (await node.count()) === 1 && (await node.isChecked()); }
        else await node.click();
        await page.waitForTimeout(150);
        await settled();
      } catch (e) { entry.controls.push({ control: next.name, how, outcome: 'error', error: e.message.split('\n')[0] }); continue; }
      const after = await page.evaluate(SIGNATURE);
      // A choice list, a radio button or a check box that now holds what was chosen has done its job, as a field does.
      const outcome = after.split(' ')[0] !== before.split(' ')[0] ? 'moved to ' + after.split(' ')[0] : after !== before ? 'page changed' : asked.length > calls ? 'asked Porchswap' : valueSet ? 'holds the choice' : 'nothing';
      entry.controls.push({ control: next.name, how, outcome });
    }
    report.routes.push(entry);
    console.log(route + ': ' + entry.controls.length + ' controls, ' + entry.controls.filter(c => ['nothing', 'error'].includes(c.outcome)).length + ' dead');
  }
  await context.close(); await host.close();
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // The records the pages are opened on, from the fixture every run starts from.
  const data = require('../fixtures/minimal.json');
  const offer = data.offers.find(o => o.status === 'pending'), thread = data.threads.find(t => t.messages.length), order = data.orders.find(o => o.status === 'held') || data.orders[0];
  const own = data.listings.find(l => l.seller_id === data.account.member_id && l.status === 'active');
  const other = data.listings.find(l => l.seller_id !== data.account.member_id && l.status === 'active');
  const groups = [
    ['#/', '#/search?q=pair', '#/search?category=furniture&condition=good', '#/item/' + other.listing_id, '#/item/' + own.listing_id, '#/profile/' + other.seller_id],
    ['#/selling', '#/selling/new', '#/selling/' + own.listing_id, '#/balance', '#/notifications'],
    ['#/account', ...['profile', 'payment', 'blocked', 'codes', 'notices', 'spots', 'help', 'credits'].map(t => '#/account/' + t)],
    ['#/inbox', '#/inbox/' + thread.thread_id, '#/offers', '#/offers?show=all', '#/offers/' + offer.offer_id, '#/orders', '#/orders/' + order.order_id]
  ];
  const jobs = Math.max(1, Number(option('--jobs') || 4));
  const browser = await playwright.chromium.launch({ headless: true, ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
  const report = { checked_at: new Date().toISOString(), host: 'runtime/web/server.cjs', browser: 'chromium ' + browser.version(), viewport: '1280x900', serves_page_files: SERVES_PAGE_FILES, routes: [] };
  const problems = [];
  const queue = groups.map((routes, k) => () => group(browser, routes, k + 1, problems, report));
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => { while (queue.length) await queue.shift()(); }));
  const all = report.routes.flatMap(r => r.controls);
  report.routes.sort((a, b) => groups.flat().indexOf(a.route) - groups.flat().indexOf(b.route));
  report.used = all.length; report.dead = all.filter(c => ['nothing', 'error'].includes(c.outcome)).length; report.problems = [...new Set(problems)];
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1) + '\n');
  for (const r of report.routes) for (const c of r.controls) if (['nothing', 'error'].includes(c.outcome)) console.log('DEAD ' + r.route + ' ' + c.control + ' (' + c.how + ')' + (c.error ? ': ' + c.error : ''));
  for (const p of report.problems) console.log('PROBLEM ' + p);
  const pages = groups.flat().length;
  console.log(report.used + ' controls used on ' + pages + ' pages; ' + report.dead + ' dead; ' + report.problems.length + ' console or request problems. Report: ' + path.relative(process.cwd(), path.join(out, 'report.json')));
  await browser.close();
  process.exit(report.dead || report.problems.length || report.routes.length !== pages ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
