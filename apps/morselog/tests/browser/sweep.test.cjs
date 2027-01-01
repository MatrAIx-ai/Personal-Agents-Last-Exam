'use strict';
// The control sweep: on every page, and in every dialog a page opens, click each kind of control once, at 1920, 1280 and
// 390 px. A control passes when something follows (another address, a dialog, a changed page, a call, a file) and nothing
// breaks: no console error, no failed page, no stray text, no sideways scroll. The run goes back to the delivered data after
// each change it saved.
//   MORSELOG_SWEEP_DIR=<dir> node --test --test-name-pattern="sweep 1280 px: /targets" apps/morselog/tests/browser/sweep.test.cjs
// With MORSELOG_SWEEP_DIR each page writes what it clicked to <dir>/<width>-<page>.json; tools/sweep-report.cjs turns the
// files into evidence/sweep/controls.md.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, writesSince, mark} = require('./support/browser.cjs');

const WIDTHS = [[1920, 1080], [1280, 900], [390, 844]];
const PAGES = ['/dashboard', '/diary/2026-11-18', '/diary/2026-11-16', '/trends/charts', '/trends/report', '/trends/print', '/trends/snapshots',
  '/foods/meals', '/foods/meals?meal=meal-0001', '/foods/recipes', '/foods/recipes/new', '/foods/recipes/rcp-0015', '/foods/recipes/rcp-0015/edit', '/foods/custom', '/foods/custom/cf-0009',
  '/foods/repeat', '/foods/suggest', '/foods/finder', '/foods/search?q=soup', '/targets', '/more/macros', '/more/fasting', '/more/display', '/more/devices', '/more/sharing',
  '/more/sharing/preview/share-0003', '/more/referrals', '/more/account', '/plans', '/support', '/about/privacy', '/about/terms', '/about/blog', '/about/forums', '/about/support', '/about/sources', '/about/morselog',
  '/login', '/signup', '/password'];
const OUT = process.env.MORSELOG_SWEEP_DIR;
let host, browser;

// The controls of the page (or of the open dialog), one of each kind. Controls that repeat down a list count once.
const listControls = (page, inDialog) => page.evaluate(inDialog => {
  const root = inDialog ? [...document.querySelectorAll('dialog[open]')].at(-1) : document;
  if (!root) return [];
  const shown = e => e.getClientRects().length > 0 && e.checkVisibility({visibilityProperty: true});
  const label = e => { const l = (e.closest('label') || (e.id && document.querySelector('label[for="' + e.id + '"]')))?.cloneNode(true); if (l) for (const x of l.querySelectorAll('select, input, textarea')) x.remove(); return l ? l.textContent : ''; };
  const words = e => (e.getAttribute('aria-label') || (e.tagName === 'SELECT' || e.tagName === 'INPUT' ? label(e) || e.name || e.id : e.innerText) || e.title || '').replace(/\s+/g, ' ').trim();
  for (const e of document.querySelectorAll('[data-sweep]')) delete e.dataset.sweep;   // marks of an earlier look
  const seen = new Map();
  let i = 0;
  for (const e of root.querySelectorAll('a[href], button, select, summary, input[type="checkbox"], input[type="radio"], [role="button"]')) {
    if (!shown(e) || (!inDialog && e.closest('dialog'))) { continue; }
    const rail = !!e.closest('.rail'), repeated = e.closest('tbody tr, li, .entry, .list-row, .cal-grid, .template');
    const text = words(e), kind = e.tagName.toLowerCase() + '.' + String(e.className).split(/\s+/)[0];
    const key = (rail ? 'rail ' : '') + kind + (repeated && !rail ? ' in ' + (repeated.parentElement.className || repeated.className).split(/\s+/)[0] + '/' + [...repeated.querySelectorAll('a[href], button, select, summary, input, [role="button"]')].indexOf(e) : ' ' + text.replace(/\d+/g, '#'));
    if (seen.has(key)) continue;
    e.dataset.sweep = String(i);
    seen.set(key, {n: i++, key, text: text.slice(0, 90), tag: e.tagName.toLowerCase(), rail, href: e.tagName === 'A' ? e.getAttribute('href') : null, off: e.disabled === true || e.getAttribute('aria-disabled') === 'true',
      chosen: e.checked === true && e.type === 'radio' || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-checked') === 'true' || e.getAttribute('aria-current') === 'page', why: e.title || ''});
  }
  return [...seen.values()];
}, inDialog);
// Folded sections are opened first, so the controls in them count too; clicking their heading folds them.
const unfold = async page => { if (await page.evaluate(() => { const d = [...document.querySelectorAll('main details:not([open]), dialog[open] details:not([open])')]; for (const e of d) e.open = true; return d.length; })) await idle(page); };
// Everything a click can change on the page.
const look = page => page.evaluate(() => {
  const s = [location.href, window.__printed || 0, window.__copied || 0];
  for (const e of document.querySelectorAll('input, select, textarea, details, dialog')) s.push(e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.tagName === 'DETAILS' || e.tagName === 'DIALOG' ? e.open : e.value);
  return s.join('|') + document.body.innerHTML.replace(/ data-sweep="\d*"/g, '');
});

async function reset() {
  const s = await host.infra.call('env.snapshot');
  await host.infra.call('env.reset', {expected_version: s.version});
}
async function sweep(page, at, width) {
  const done = [], broken = [];
  let downloads = 0, dirty = false, start = null;
  page.on('download', () => { downloads++; });
  // Start again from the page as it opens, unless the last click left it there with nothing open and nothing saved.
  const fresh = async (open, control) => {
    if (!dirty && !open && control && await look(page) === start) return;
    if (dirty) { await reset(); dirty = false; }
    await page.evaluate(() => localStorage.removeItem('morselog.view'));      // folds and hidden notes, which the browser remembers
    await visit(page, host.url, at);
    await unfold(page);
    start = await look(page);
    if (open) { const c = (await listControls(page, false)).find(x => x.key === open.key); await page.locator('[data-sweep="' + c.n + '"]').first().click(); await idle(page); await unfold(page); }
  };
  async function press(control, inDialog, opener) {
    const where = opener ? 'dialog of “' + opener.text + '”' : 'page', row = {where, control: control.text || control.key, result: ''};
    done.push(row);
    if (control.off) { row.result = 'disabled' + (control.why ? ': ' + control.why : ''); return null; }
    if (control.href && /^https?:/.test(control.href)) { row.result = 'link to ' + control.href; return null; }
    await fresh(opener, control);
    const now = (await listControls(page, inDialog)).find(x => x.key === control.key);
    if (!now) { broken.push(where + ': “' + row.control + '” was not there again'); row.result = 'missing'; return null; }
    const target = page.locator('[data-sweep="' + now.n + '"]').first();
    await target.scrollIntoViewIfNeeded({timeout: 8000}).catch(() => {});
    const m = mark(page), before = await look(page), scrolled = await page.evaluate(() => scrollY), files = downloads, errors = page.morselog.errors.length;
    try {
      if (now.tag === 'select') {
        const value = await target.evaluate(e => { const o = [...e.options].find(x => !x.disabled && x.value !== e.value); return o ? o.value : null; });
        if (value === null) { row.result = 'one choice only'; return null; }
        await target.selectOption(value, {timeout: 8000});
      } else await target.click({timeout: 8000});
      await idle(page);
    } catch (e) { broken.push(where + ': “' + row.control + '” could not be used: ' + e.message.split('\n')[0]); row.result = 'failed'; return null; }
    if (writesSince(page, m).length) dirty = true;
    const calls = page.morselog.calls.slice(m), write = writesSince(page, m).at(-1);
    const state = await page.evaluate(() => ({path: location.pathname + location.search, dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.querySelector('.modal-title')?.textContent || ''),
      failed: document.querySelectorAll('.fatal, .page-error').length, wide: document.documentElement.scrollWidth - innerWidth, over: [...document.querySelectorAll('dialog[open]')].some(d => d.scrollWidth > d.clientWidth + 1 || d.getBoundingClientRect().right > innerWidth + 1)}));
    // Moving the focus to another part of the page, or scrolling to it, is an answer too.
    const moved = await page.evaluate(n => { const e = document.activeElement; return !!e && e !== document.body && !e.closest('[data-sweep="' + n + '"]'); }, String(now.n)) || await page.evaluate(() => scrollY) !== scrolled;
    const changed = await look(page) !== before || downloads > files || moved;
    if (state.failed) broken.push(where + ': “' + row.control + '” leads to a failed page');
    if (state.wide > 0 || state.over) broken.push(where + ': after “' + row.control + '” the ' + (state.over ? 'dialog' : 'page') + ' is too wide');
    if (page.morselog.errors.length > errors) broken.push(where + ': “' + row.control + '”: ' + page.morselog.errors.at(-1));
    if (!changed && !calls.length && !now.chosen) broken.push(where + ': “' + row.control + '” does nothing');
    row.result = downloads > files ? 'downloads a file' : write ? write.name.replace('morselog.', '') + ': ' + (write.result && write.result.status) : state.dialogs.length && (!inDialog || state.dialogs.length > 1) ? 'opens “' + state.dialogs.at(-1) + '”'
      : inDialog && !state.dialogs.length ? 'closes the dialog' : state.path !== at ? 'goes to ' + state.path : now.chosen ? 'already chosen' : moved && await look(page) === before ? 'moves to that part of the page' : changed ? 'changes the page' : calls.length ? 'reads again' : 'nothing';
    return !inDialog && state.dialogs.length ? state.dialogs.at(-1) : null;
  }
  await fresh();
  const seenDialogs = new Set();
  for (const control of await listControls(page, false)) {
    if (control.rail && at !== '/dashboard') continue;                 // the rail is the same on every page
    const title = await press(control, false, null);
    if (title === null || seenDialogs.has(title)) continue;
    seenDialogs.add(title);
    await unfold(page);
    for (const inner of await listControls(page, true)) await press(inner, true, control);
  }
  return {width, page: at, controls: done, broken, strays: page.morselog.strays};
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

for (const [width, height] of WIDTHS) {
  for (const at of PAGES) {
    test('sweep ' + width + ' px: ' + at + ' ', {timeout: 1500000}, async () => {
      const context = await browser.newContext({viewport: {width, height}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write']});
      await context.addInitScript(() => {
        window.print = () => { window.__printed = (window.__printed || 0) + 1; };
        if (navigator.clipboard) { const write = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = t => { window.__copied = (window.__copied || 0) + 1; return write(t); }; }
      });
      const page = await openPage(context);
      await page.goto(host.accessUrl);
      await idle(page);
      const found = await sweep(page, at, width);
      if (OUT) { fs.mkdirSync(OUT, {recursive: true}); fs.writeFileSync(path.join(OUT, width + at.replace(/[^a-z0-9]+/gi, '-') + '.json'), JSON.stringify(found, null, 1)); }
      await context.close();
      assert.ok(found.controls.length >= 1 || at.startsWith('/about/'), 'the page has controls');   // two About pages are text only
      assert.deepEqual(found.broken, []);
      assert.deepEqual(found.strays, []);
    });
  }
}
