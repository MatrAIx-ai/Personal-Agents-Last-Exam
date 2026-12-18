#!/usr/bin/env node
'use strict';
// Every control on every page responds (docs/gui-standard.md, section 4).
//   node apps/inkwell/tests/web.controls.cjs [--chrome PATH] [--out DIR] [--jobs 5]
// On a fresh run of the real Web Host, in a real Chromium, it opens each page by its address, finds every button,
// link, menu, choice list, radio button and check box that is shown and enabled, and uses each one on a fresh load of
// that page: a click, or another choice in a list. A control passes when the address changes, the page changes, or the
// page asks Inkwell something; a choice list, radio button or check box also when it then holds what was chosen.
// A control that does none of these is dead, and the run fails. So does any script
// error, console error or failed request. The controls inside menus are used too: each is used with its own menu opened
// first, as a person opens it, and the other menus closed (a row's menu opened over the rows below would hide theirs).
// Controls of one kind on one page (the rows of a list) are tried three at a time, not all.
// What happened to each control goes to report.json in --out.
// Writes made by these clicks (a signature, a decline, a permission) are real writes to a throwaway run. The pages are
// tried in five groups, each on a fresh run of its own, side by side (--jobs N). Text boxes are not typed into here;
// tests/web.browser.cjs fills them.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert');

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
const out = path.resolve(option('--out') || path.join(repo, '.artifacts/web/inkwell-controls'));
const registry = path.join(appDir, 'web.registry.json');
const PER_KIND = 3;

// Runs in the page: the controls that can be used, each with a name that says what it is and a kind shared by its like.
const CONTROLS = () => {
  // Every menu is opened to find what is in it, then closed again; a control in one names the menu to open before it is used.
  const closed = [...document.querySelectorAll('details:not([open])')];
  closed.forEach(d => { d.open = true; });
  const shown = n => { const r = n.getBoundingClientRect(), c = getComputedStyle(n); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && !n.closest('[hidden]'); };
  const ids = ['data-envelope-id', 'data-permission-id', 'data-notification-id', 'data-signer', 'data-version'];
  const marks = ['data-action', 'data-nav', 'data-filter', 'data-input', 'data-account-page', 'data-ask', 'aria-label', 'name', 'title'];
  const out = [];
  for (const n of document.querySelectorAll('button, a[href], summary, select, input[type=radio], input[type=checkbox]')) {
    if (!shown(n) || n.disabled || n.closest('fieldset[disabled]')) continue;
    const text = (n.innerText || n.value || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    const mark = marks.map(a => n.getAttribute(a) ? a + '=' + n.getAttribute(a) : '').filter(Boolean).join(' ');
    const holder = n.closest(ids.map(a => '[' + a + ']').join(','));
    const id = holder ? ids.map(a => holder.getAttribute(a)).find(Boolean) : '';
    const kind = n.tagName.toLowerCase() + ' ' + (mark || (holder ? 'in [' + ids.find(a => holder.hasAttribute(a)) + ']' : text));
    const menu = n.closest('details'), inside = menu && closed.includes(menu) && n.parentElement !== menu;
    if (inside) menu.setAttribute('data-ctl-menu', ((menu.getAttribute('data-ctl-menu') || '') + ' ' + out.length).trim());
    n.setAttribute('data-ctl-i', String(out.length));
    out.push({ index: out.length, kind, name: kind + (id ? ' @' + id : '') + (text && !mark.includes(text) ? ' "' + text + '"' : ''), tag: n.tagName.toLowerCase(), type: n.type || '', menu: inside ? out.length : null });
  }
  closed.forEach(d => { d.open = false; });
  return out;
};
// Opens the menu a control is in, and the menus around it.
const OPEN_MENU = i => { for (let d = document.querySelector('[data-ctl-menu~="' + i + '"]'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; };
const SIGNATURE = () => { const html = document.querySelector('#app').innerHTML.replace(/ data-ctl-(i|menu)="[\d ]+"/g, ''); return location.hash + ' ' + html.length + ':' + [...html].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7); };

// One fresh run of the Host per group of pages, so that the writes the clicks make on one page cannot change what
// another page offers, and the groups run side by side (--jobs, 5 by default).
async function group(browser, routes, k, problems, report) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkwell-controls-'));
  const run = 'inkwell-controls-' + k;
  const host = await start({ app: 'inkwell', registry, stateDir, run, profile: 'sandbox' });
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
    if (r.status() >= 400) problem('request ' + where + ' ' + r.status() + (where === '/api/call' ? ' ' + (r.request().postData() || '').slice(0, 160) : ''));
  });
  // The tab's icon is a blob: address the page draws; the browser may cut its load short when the page reloads at once.
  // That is not a failure, and it is the only one let through (the same rule as tests/web.browser.cjs).
  page.on('requestfailed', r => {
    const error = r.failure()?.errorText || '';
    if (r.url().startsWith('blob:') && error === 'net::ERR_ABORTED') return;
    problem('request ' + new URL(r.url()).pathname + ' failed: ' + error);
  });
  page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/')) asked.push(r.url()); });
  page.on('dialog', d => d.dismiss());
  const settled = () => page.waitForFunction(() => {
    const status = document.getElementById('status');
    return document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && status && (status.textContent === 'All changes saved' || status.dataset.error === 'true') && !document.body.dataset.inkRouting;
  }, null, { timeout: 20000 });
  // A page that does not come up is a failure of its own, with what the page said, and the run goes on.
  const load = async route => {
    at = 'loading ' + route;
    await page.goto('about:blank');
    await page.goto(host.url + '/' + route);
    try {
      // The page has drawn what its address names (the account pages have no list, so no clock line).
      await page.waitForFunction(() => document.body.dataset.inkRoute === location.hash, null, { timeout: 20000 });
      await settled();
    } catch (e) {
      const said = await page.evaluate(() => ({ status: document.getElementById('status')?.textContent, busy: document.querySelector('#app')?.getAttribute('aria-busy'), address: location.hash })).catch(() => ({}));
      problems.push('page ' + route + ' did not finish loading: ' + JSON.stringify(said));
      await page.screenshot({ path: path.join(out, 'stuck-' + route.replace(/[^a-z0-9]+/gi, '-') + '.png') }).catch(() => {});
      return false;
    }
    return true;
  };
  await page.goto(host.accessUrl);
  await page.locator('[data-clock]').waitFor({ state: 'attached' });
  for (const route of routes) {
    const entry = { route, run, controls: [] }, tried = new Set(), perKind = {};
    for (let guard = 0; guard < 400; guard++) {
      if (!(await load(route))) break;
      const controls = await page.evaluate(CONTROLS);
      const next = controls.find(c => !tried.has(c.name) && (perKind[c.kind] || 0) < PER_KIND);
      if (!next) break;
      tried.add(next.name); perKind[next.kind] = (perKind[next.kind] || 0) + 1;
      if (next.menu !== null) await page.evaluate(OPEN_MENU, next.menu);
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
      const outcome = after.split(' ')[0] !== before.split(' ')[0] ? 'moved to ' + after.split(' ')[0] : after !== before ? 'page changed' : asked.length > calls ? 'asked Inkwell' : valueSet ? 'holds the choice' : 'nothing';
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
  const has = id => { assert(data.envelopes.some(e => e.envelope_id === id) || data.permissions.some(p => p.permission_id === id), id); return id; };
  // The groups are about the same size, so that they finish together: a list's rows each have a menu.
  const groups = [
    ['#/envelopes?status=all'],
    ['#/envelopes', '#/envelopes/' + has('env-rr-roof'), '#/envelopes/' + has('env-bm-renters'), '#/envelopes/' + has('env-tsl-offer')],
    ['#/envelopes?status=completed', '#/envelopes/' + has('env-cv-autopay'), '#/envelopes/' + has('env-lhe-trip')],
    ['#/permissions', '#/permissions/' + has('perm-0003'), '#/permissions/new', '#/permissions?status=revoked'],
    ['#/notifications', '#/notifications?kind=envelope.reminder', '#/account', '#/account/rules']
  ];
  const jobs = Math.max(1, Number(option('--jobs') || 5));
  const browser = await playwright.chromium.launch({ headless: true, ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
  const report = { checked_at: new Date().toISOString(), host: 'runtime/web/server.cjs', browser: 'chromium ' + browser.version(), viewport: '1280x900', routes: [] };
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
