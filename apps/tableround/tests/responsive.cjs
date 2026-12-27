'use strict';

// Phone, tablet and desktop layout check of every TableRound page and review dialog (docs/gui-standard.md §4).
// Each run starts the public Web Host on a fresh sandbox run and loads its seed through a separate Infra MCP connection;
// the desk and other captains act only through Infra events, and every write is made by tapping the page's own controls
// in a 390x844 phone window. In each state every listed route (and each review dialog) is opened in eight windows:
// 320x568, 360x800, 375x812, 390x844 and 412x915 as phones (touch, the page's meta viewport), 768x1024 and 1280x900, and
// 390x844 as a plain desktop window resized to phone width. Measured in the page:
//  - page width: the document is never wider than the window (no sideways page scroll);
//  - every visible element and every line of text lies inside the window horizontally, unless it sits in a declared
//    horizontal scroller (the round-robin grid) that itself fits; no other box scrolls sideways;
//  - no text is clipped by a box that hides its overflow (on a wide screen, a name may end in an ellipsis when its
//    full text is the tooltip; these are listed as truncated); text hidden for screen readers only is not measured;
//  - every visible control (link, button, field) is inside the window and, scrolled into view, is the topmost element at
//    its centre (not covered by another element);
//  - each review dialog lies inside the window, and its buttons are inside the dialog's visible area once scrolled to;
//  - no word is broken across lines (a squeezed column must not put one letter per line, as the round-robin grid's
//    "Record" header did at 390 px), and each round-robin record, score and the Record header keeps to one line;
//  - every league and event picture slot the page must have (league cards, profile, Doubles event card and summary,
//    entry summary, side panel, rail) holds a credited photograph that loaded and is shown cropped to its size in that
//    window (gui-evidence.cjs pictureSlots).
// Screenshots of every page and dialog in the 390x844 phone window (rendered at 2x, saved at 1 px per CSS px) go to evidence/mobile/, the measurements to
// evidence/mobile/responsive.json.
// Usage: node apps/tableround/tests/responsive.cjs [output-dir]

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {appRoot, repo, runtime, sha, packageDigest, revision, scenarioSeed, historySeed, creditedPhotos, pictureSlots} = require('./gui-evidence.cjs');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const E = require('../examples/lib/events.cjs');

const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/mobile'));
const registry = path.join(appRoot, 'registry.json');
const N = 'lantern-nov';
const VIEWPORTS = [
  {id: '320x568', width: 320, height: 568, mobile: true},
  {id: '360x800', width: 360, height: 800, mobile: true},
  {id: '375x812', width: 375, height: 812, mobile: true},
  {id: '390x844', width: 390, height: 844, mobile: true, driver: true},
  {id: '412x915', width: 412, height: 915, mobile: true},
  {id: '768x1024', width: 768, height: 1024, mobile: false},
  {id: '1280x900', width: 1280, height: 900, mobile: false},
  {id: '390x844-window', width: 390, height: 844, mobile: false}
];
// Boxes that are meant to scroll sideways inside the page: the round-robin grid (a matrix of every pair of teams).
const SCROLLERS = ['.rr-wrap'];
// Text that must keep to one line: each round-robin record ("2 - 1" and its games "5 - 3"), score cell, row header and
// the Record header. (A column header may put the team's seed number above its name on a phone.)
const SINGLE_LINE = ['.rr-grid thead th:last-child', '.rr-grid tbody th', '.rr-grid td.rr-cell', '.rr-grid td.rr-none', '.rr-grid .rr-record strong', '.rr-grid .rr-record small'];
const CREDITED = creditedPhotos();

// A window that is not being measured waits on a blank page, so only one page at a time polls the run (each open page
// re-reads TableRound every four seconds).
const park = page => page.goto('about:blank');

// One page in one window: the layout measurement and the league and event pictures.
async function measurePage(page, vp) {
  const m = await page.evaluate(measure, {width: vp.width, scrollers: SCROLLERS, singleLine: SINGLE_LINE});
  const pictures = await page.evaluate(pictureSlots, {credited: CREDITED});
  m.pictures = {slots: pictures.slots.map(p => ({slot: p.slot, photo: p.src.replace('/media/photos/', ''), shown: p.shown.join('x')})), problems: pictures.problems};
  m.ok = verdict(m, vp.width);
  return m;
}

// Runs in the page: page width, elements outside the window, clipped text, controls outside or covered.
function measure({width, scrollers, singleLine}) {
  const inScroller = el => scrollers.some(s => el.closest(s));
  // Visually hidden on purpose (for screen readers only): .sr-only, or a box clipped to at most 1 px, as the table head
  // of a phone table card is.
  const hiddenCache = new Map();
  const visuallyHidden = el => {
    if (!el || el === document.body) return false;
    if (hiddenCache.has(el)) return hiddenCache.get(el);
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const own = el.matches('.sr-only, .skip-link, [hidden]') || (r.width <= 1 && r.height <= 1 && cs.overflow !== 'visible') || cs.clip === 'rect(0px, 0px, 0px, 0px)';
    const result = own || visuallyHidden(el.parentElement);
    hiddenCache.set(el, result);
    return result;
  };
  const visible = el => {
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'contents') return false;
    if (el.closest('template, script, style, head')) return false;
    return !visuallyHidden(el);
  };
  const describe = el => {
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    const text = (el.getAttribute('aria-label') || el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    return tag + (el.id ? '#' + el.id : '') + cls + (text ? ' "' + text + '"' : '');
  };
  const doc = document.documentElement;
  const page = {scroll_width: Math.max(doc.scrollWidth, document.body.scrollWidth), client_width: doc.clientWidth, inner_width: window.innerWidth};
  const all = [...document.body.querySelectorAll('*')].filter(el => !(el instanceof SVGElement && !(el instanceof SVGSVGElement))).filter(visible);
  const outside = [], scrolling = [], clipped = [], truncated = [];
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 && r.height < 1) continue;
    if ((r.right > width + 0.5 || r.left < -0.5) && !inScroller(el)) outside.push({el: describe(el), left: Math.round(r.left), right: Math.round(r.right)});
    const cs = getComputedStyle(el);
    if (['auto', 'scroll'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && !scrollers.some(s => el.matches(s))) {
      scrolling.push({el: describe(el), scroll_width: el.scrollWidth, client_width: el.clientWidth});
    }
    if (['hidden', 'clip'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && (el.innerText || '').trim()) {
      // On a wide screen a long name may end in an ellipsis when its full text is the tooltip (the league name in the
      // desktop side panel, as on start.gg); on a phone nothing is cut.
      const tip = el.getAttribute('title') || el.closest('[title]')?.getAttribute('title') || '';
      const row = {el: describe(el), scroll_width: el.scrollWidth, client_width: el.clientWidth};
      if (width > 640 && cs.textOverflow === 'ellipsis' && tip.trim() === el.innerText.trim()) truncated.push(row); else clipped.push(row);
    }
  }
  // Text that spills out of its box (a word or label that cannot wrap) is not part of any element's box.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement || !visible(n.parentElement) || inScroller(n.parentElement)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width && (r.right > width + 0.5 || r.left < -0.5)) outside.push({el: 'text "' + n.textContent.trim().slice(0, 40) + '" in ' + describe(n.parentElement), left: Math.round(r.left), right: Math.round(r.right)});
  }
  for (const s of scrollers) for (const el of document.querySelectorAll(s)) {
    const r = el.getBoundingClientRect();
    if (r.right > width + 0.5 || r.left < -0.5) outside.push({el: describe(el), left: Math.round(r.left), right: Math.round(r.right)});
  }
  // Words broken across lines: every word of every visible text (split at spaces, dashes and slashes) lies on one line;
  // each element listed in singleLine keeps its whole text on one line. Lines are told apart by the top of their boxes.
  const lineCount = rects => rects.filter(r => r.width > 0).reduce((tops, r) => (tops.some(t => Math.abs(t - r.top) < 3) ? tops : [...tops, r.top]), []).length;
  const brokenWords = [];
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = words.nextNode(); n; n = words.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement || !visible(n.parentElement)) continue;
    for (const m of n.textContent.matchAll(/[^\s\-\u2013\u2014/]{2,}/g)) {
      const range = document.createRange();
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      const lines = lineCount([...range.getClientRects()]);
      if (lines > 1) brokenWords.push({word: m[0].slice(0, 30), lines, el: describe(n.parentElement)});
    }
  }
  const multiline = [];
  for (const el of document.querySelectorAll(singleLine.join(', '))) {
    if (!visible(el)) continue;
    const rects = [];
    const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = texts.nextNode(); n; n = texts.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      rects.push(...range.getClientRects());
    }
    const lines = lineCount(rects);
    if (lines > 1) multiline.push({el: describe(el), lines});
  }
  // The round-robin grid, when the page has one: lines of the Record header, how many records and scores were checked,
  // and the width of the grid against its scroll box (wider means it scrolls sideways inside the box).
  const grid = document.querySelector('.rr-grid');
  let roundRobin = null;
  if (grid && visible(grid)) {
    const head = grid.querySelector('thead th:last-child'), range = document.createRange();
    range.selectNodeContents(head);
    const wrap = grid.closest('.rr-wrap');
    roundRobin = {record_header: head.innerText.trim(), record_header_lines: lineCount([...range.getClientRects()]),
      single_line_checked: grid.querySelectorAll(singleLine.join(', ')).length, box_width: wrap.clientWidth, grid_width: wrap.scrollWidth};
  }
  const dialog = document.querySelector('dialog[open]');
  const controls = [...(dialog || document.body).querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary')].filter(visible);
  const controlsOutside = [], covered = [];
  const startY = window.scrollY;
  // Scrolling a control into view also scrolls the grid's own box; put it back afterwards, so the screenshot shows the
  // page as it opens.
  const boxes = scrollers.flatMap(sel => [...document.querySelectorAll(sel)]).map(el => [el, el.scrollLeft]);
  for (const el of controls) {
    el.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'instant'});
    // A link that wraps onto two lines has two boxes; its centre can fall between them, so test its first box.
    const r = el.getClientRects()[0] || el.getBoundingClientRect();
    if (r.left < -0.5 || r.right > width + 0.5) { controlsOutside.push({el: describe(el), left: Math.round(r.left), right: Math.round(r.right)}); continue; }
    const x = Math.min(Math.max(r.left + r.width / 2, 0), width - 1), y = Math.min(Math.max(r.top + Math.min(r.height / 2, 20), 0), window.innerHeight - 1);
    const hit = document.elementFromPoint(x, y);
    const ok = hit && (hit === el || el.contains(hit) || [...(el.labels || [])].some(l => l === hit || l.contains(hit)) || (hit.closest('label') && hit.closest('label').contains(el)));
    if (!ok) covered.push({el: describe(el), by: hit ? describe(hit) : null});
  }
  window.scrollTo(0, startY);
  for (const [el, left] of boxes) el.scrollLeft = left;
  let box = null;
  if (dialog) {
    const r = dialog.getBoundingClientRect();
    const buttons = [...dialog.querySelectorAll('.dialog-actions button')].map(b => {
      b.scrollIntoView({block: 'nearest', behavior: 'instant'});
      const br = b.getBoundingClientRect(), dr = dialog.getBoundingClientRect();
      return {label: b.innerText.trim(), inside: br.top >= dr.top - 0.5 && br.bottom <= dr.bottom + 0.5 && br.left >= dr.left - 0.5 && br.right <= dr.right + 0.5 && br.bottom <= window.innerHeight + 0.5};
    });
    box = {left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height),
      inside: r.left >= -0.5 && r.right <= width + 0.5 && r.top >= -0.5 && r.bottom <= window.innerHeight + 0.5, buttons, focused: document.activeElement ? describe(document.activeElement) : null};
  }
  return {...page, heading: (document.querySelector('dialog[open] h2') || document.querySelector('h1'))?.innerText || '', elements: all.length, controls: controls.length,
    outside: outside.slice(0, 12), outside_count: outside.length, scrolling, clipped, truncated, broken_words: brokenWords.slice(0, 12), broken_words_count: brokenWords.length,
    multiline, round_robin: roundRobin, controls_outside: controlsOutside, covered, dialog: box};
}

const verdict = (m, width) => m.scroll_width <= width && !m.outside_count && !m.scrolling.length && !m.clipped.length && !m.broken_words_count && !m.multiline.length &&
  !m.controls_outside.length && !m.covered.length && !(m.pictures && m.pictures.problems.length) &&
  (!m.dialog || (m.dialog.inside && m.dialog.buttons.every(b => b.inside)));

async function main() {
  fs.mkdirSync(dir, {recursive: true});
  for (const f of fs.readdirSync(dir)) if (/\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tableround-responsive-'));
  const report = {schema: 'tableround.responsive-evidence.v1', passed: false, captured_at: new Date().toISOString(),
    app_version: require('../app.json').version, revision: revision(), package: packageDigest(),
    runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs',
    playwright: require(require.resolve('playwright/package.json', {paths: [repo, process.cwd()]})).version,
    browser: null, node: process.version, os: process.platform, locale: 'en-US', timezone: 'America/Los_Angeles',
    viewports: VIEWPORTS, scrollers: SCROLLERS, single_line: SINGLE_LINE, runs: [], infra: [], writes: [], pages: [], dialogs: [], console: [], page_errors: [], failed_requests: [], aborted_on_navigation: [], injected_failures: []};
  const hosts = [], clients = [];
  let browser, shot = 0;
  let injecting = false;  // while a run cuts the connection on purpose, its failures are listed apart
  try {
    browser = await chromium.launch();
    report.browser = 'Chromium ' + browser.version();

    async function open(run, seed, account) {
      const host = await start({app: 'tableround', registry, run, stateDir, profile: 'sandbox'});
      hosts.push(host);
      const infra = new Client('tableround', 'infra', run, stateDir, 'tableround-responsive-infra', {registry});
      const agent = new Client('tableround', 'agent', run, stateDir, 'tableround-responsive-agent', {registry});
      clients.push(infra, agent);
      await infra.initialize();
      await agent.initialize();
      const snapshot = async () => infra.call('env.snapshot', {});
      const loaded = await infra.call('env.load_seed', {expected_version: (await snapshot()).version, data: seed.data, binding: seed.binding, virtual_now: seed.virtual_now, request_id: run + '-load'});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 300));
      const pages = {};
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({viewport: {width: vp.width, height: vp.height}, isMobile: vp.mobile, hasTouch: vp.mobile,
          deviceScaleFactor: vp.mobile ? 2 : 1, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
        const page = await context.newPage();
        page.touch = vp.mobile;
        page.on('console', m => { if (['error', 'warning'].includes(m.type())) (injecting ? report.injected_failures : report.console).push({run, viewport: vp.id, type: m.type(), text: m.text(), url: page.url()}); });
        page.on('pageerror', e => report.page_errors.push({run, viewport: vp.id, message: e.message, url: page.url()}));
        page.on('requestfailed', r => (injecting ? report.injected_failures : r.failure()?.errorText === 'net::ERR_ABORTED' ? report.aborted_on_navigation : report.failed_requests).push({run, viewport: vp.id, url: r.url(), failure: r.failure()?.errorText}));
        page.on('response', r => { if (r.status() >= 400) report.failed_requests.push({run, viewport: vp.id, url: r.url(), status: r.status()}); });
        await page.goto(host.accessUrl);
        pages[vp.id] = page;
      }
      report.runs.push({run, seed: seed.label, seed_sha256: seed.sha256, account, virtual_now: seed.virtual_now, profile: 'sandbox', state_dir: 'temporary'});
      const settle = async page => {
        await page.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false', null, {timeout: 20000});
        await page.waitForTimeout(120);
      };
      for (const page of Object.values(pages)) { await settle(page); await park(page); }
      let clock = 0;
      const R = {run, host, pages, driver: pages['390x844'], origin: host.url, settle, snapshot,
        independent: (name, args = {}) => agent.call('tableround.' + name, args),
        async event(envelope, expect = 'committed') {
          const result = await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: envelope});
          report.infra.push({run, event_id: envelope.event_id, at: envelope.at, operation: envelope.operation, status: result.status});
          if (expect) assert.equal(result.status, expect, envelope.event_id + ': ' + JSON.stringify(result).slice(0, 300));
        },
        async advance(when) {
          const result = await infra.call('env.advance_time', {expected_version: (await snapshot()).version, virtual_now: when, request_id: run + '-clock-' + (++clock)});
          report.infra.push({run, advance_to: when, status: result.status});
          assert.equal(result.status, 'committed');
        },
        async go(page, route) { await page.goto(host.url + route); await settle(page); },
        // Every listed route in every window. An entry is a route, or {route, name, prepare} to measure the page after
        // prepare(page) (for example a registration step opened with an error message).
        async visit(state, routes) {
          for (const item of routes) {
            const {route, name = null, prepare = null} = typeof item === 'string' ? {route: item} : item;
            const row = {run, state, route, ...(name ? {view: name} : {}), heading: null, screenshot: null, viewports: {}};
            for (const vp of VIEWPORTS) {
              const page = pages[vp.id];
              await R.go(page, route);
              if (prepare) { await prepare(page); await settle(page); }
              const m = await measurePage(page, vp);
              row.viewports[vp.id] = m;
              if (vp.driver) {
                row.heading = m.heading;
                row.screenshot = String(++shot).padStart(3, '0') + '-' + state + '-' + (name || route.replace(/^\/league\/[^/]+/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home') + '.png';
                await page.screenshot({path: path.join(dir, row.screenshot), fullPage: true, scale: 'css'});
                row.sha256 = sha(path.join(dir, row.screenshot));
              }
              await park(page);
            }
            report.pages.push(row);
          }
        },
        // One outside change seen by every window: each window opens `route` and leaves unsent input on it (prepare),
        // the change is made once (change), and each window is measured once its own poll has redrawn the page and shown
        // the change bar (`bar` is text the bar must contain).
        async visitAfterChange(state, name, route, prepare, change, bar) {
          const row = {run, state, route, view: name, heading: null, screenshot: null, viewports: {}};
          for (const vp of VIEWPORTS) { await R.go(pages[vp.id], route); await prepare(pages[vp.id]); }
          await change();
          for (const vp of VIEWPORTS) {
            const page = pages[vp.id];
            await page.locator('.changed-bar', {hasText: bar}).waitFor({timeout: 30000});
            await settle(page);
            const m = await measurePage(page, vp);
            row.viewports[vp.id] = m;
            if (vp.driver) {
              row.heading = m.heading;
              row.screenshot = String(++shot).padStart(3, '0') + '-' + state + '-' + name + '.png';
              await page.screenshot({path: path.join(dir, row.screenshot), fullPage: true, scale: 'css'});
              row.sha256 = sha(path.join(dir, row.screenshot));
            }
            await park(page);
          }
          report.pages.push(row);
        },
        // A review dialog opened the same way in every window; `confirm` names the button the phone window then taps.
        async dialog(state, name, route, openIt, {confirm = null, expect = []} = {}) {
          const row = {run, state, dialog: name, route, heading: null, screenshot: null, viewports: {}};
          for (const vp of VIEWPORTS) {
            const page = pages[vp.id];
            await R.go(page, route);
            await openIt(page);
            await page.locator('dialog[open]').waitFor();
            const m = await page.evaluate(measure, {width: vp.width, scrollers: SCROLLERS, singleLine: SINGLE_LINE});
            m.ok = verdict(m, vp.width);
            row.viewports[vp.id] = m;
            if (vp.driver) {
              row.heading = m.heading;
              for (const text of expect) assert.ok((await page.locator('dialog[open]').innerText()).includes(text), name + ': missing "' + text + '"');
              row.screenshot = String(++shot).padStart(3, '0') + '-' + state + '-dialog-' + name + '.png';
              await page.screenshot({path: path.join(dir, row.screenshot), scale: 'css'});
              row.sha256 = sha(path.join(dir, row.screenshot));
            }
            if (!(vp.driver && confirm)) {
              await page.locator('dialog[open]').getByRole('button', {name: 'Cancel', exact: true}).click();
              await page.waitForFunction(() => !document.querySelector('dialog[open]'));
              await park(page);
            }
          }
          report.dialogs.push(row);
          if (confirm) {
            const page = R.driver;
            await page.locator('dialog[open]').getByRole('button', {name: confirm, exact: true}).tap();  // the phone window
            await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 20000});
            await settle(page);
            const flash = (await page.locator('.flash').innerText().catch(() => '')).trim();
            report.writes.push({run, state, dialog: name, confirm, viewport: '390x844', flash, version: (await snapshot()).version});
            assert.ok(flash, name + ': no confirmation shown after "' + confirm + '"');
          }
        }
      };
      return R;
    }

    const teamRoutes = base => [base + '/team'];
    // Phone windows tap, the others click.
    const tapButton = (page, name) => { const b = page.getByRole('button', {name, exact: true}).first(); return page.touch ? b.tap() : b.click(); };
    const registerUpToReview = async (page, partner, review = 'Review registration') => {
      await page.fill('#partner', partner);
      await tapButton(page, 'Check member');
      await page.locator('#partner-result .alert-ok').waitFor();
      await tapButton(page, 'Continue');
      await page.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      await page.locator('#attest').check();
      await tapButton(page, 'Continue');
      await page.locator('.step.open', {hasText: '3.'}).waitFor();
      await tapButton(page, review);
    };

    // ============================================================ last seat (W1): Inez, captain of Copper
    {
      const R = await open('tableround-mobile-last-seat', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      await R.visit('open', ['/', '/?q=November', base, base + '/teams', base + '/event', base + '/event/bracket', base + '/event/standings', base + '/event/matches',
        base + '/register', base + '/team', base + '/checkin', base + '/match/r1', '/notices', '/help', '/no-such-page', base + '/match/r9']);
      // The registration steps with their messages: step 1 without a partner, step 2 without the tick, step 3 open.
      await R.visit('open', [
        {route: base + '/register', name: 'register-step1-error', prepare: async page => { await tapButton(page, 'Continue'); await page.locator('#partner-result .alert-error').waitFor(); }},
        {route: base + '/register', name: 'register-step2-error', prepare: async page => {
          await page.fill('#partner', 'bo');
          await tapButton(page, 'Continue');
          await page.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
          await tapButton(page, 'Continue');
          await page.locator('#schedule-status .alert-error').waitFor();
        }},
        {route: base + '/register', name: 'register-step3', prepare: async page => {
          await page.fill('#partner', 'bo');
          await tapButton(page, 'Continue');
          await page.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
          await page.locator('#attest').check();
          await tapButton(page, 'Continue');
          await page.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
        }}]);
      await R.dialog('open', 'register-review', base + '/register', page => registerUpToReview(page, 'bo'), {confirm: 'Confirm registration', expect: ['Register Copper?', 'Inez & Bo']});
      await R.visit('seated', teamRoutes(base));
      await R.dialog('seated', 'withdraw', base + '/team', page => tapButton(page, 'Withdraw from league'), {confirm: 'Withdraw team', expect: ['Inez & Bo are free to enter elsewhere']});
      await R.visit('withdrawn', teamRoutes(base));
      await R.event(E.mossTriesLastSeat);
      await R.visit('full', [base + '/register', base + '/teams']);
      await R.dialog('full', 'waitlist-review', base + '/register', page => registerUpToReview(page, 'bo', 'Review waitlist entry'), {confirm: 'Join waitlist', expect: ['Join the waitlist?']});
      await R.visit('waitlisted', [base + '/team', '/notices?league=' + N]);
      await R.dialog('waitlisted', 'leave-waitlist', base + '/team', page => tapButton(page, 'Leave waitlist'), {confirm: 'Leave waitlist', expect: ['Leave the waitlist?']});
      await R.visit('left-waitlist', teamRoutes(base));
      // The 2026-12-17 review's Must fix 1: step 2 of a registration is open in every window when only the shop clock
      // moves past entry close; each window then shows the closed entry and the change bar.
      await R.visitAfterChange('entry-closed-bar', 'register-entry-closed', base + '/register', async page => {
        await page.fill('#partner', 'bo');
        await tapButton(page, 'Check member');
        await page.locator('#partner-result .alert-ok').waitFor();
        await tapButton(page, 'Continue');
        await page.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      }, () => R.advance('2026-11-06T18:30:00-08:00'), 'Shop time is now Fri, Nov 6, 6:30 PM PST.');
    }

    // ============================================================ seat offer and expiry (W1): Claire, captain of Lark
    {
      const R = await open('tableround-mobile-offer', scenarioSeed('queue-lark-first'), 'tr-claire (Claire, captain of Lark)');
      const base = '/league/' + N;
      await R.visit('queued', ['/', base + '/team']);
      await R.event(E.oakWithdraws);
      await R.event(E.qAm);
      await R.visit('offered', [base, base + '/team', base + '/event']);
      await R.dialog('offered', 'accept-seat', base + '/team', page => tapButton(page, 'Accept seat 2'), {expect: ['Accept seat 2?']});
      await R.advance('2026-11-04T21:00:00-08:00');
      await R.visit('offer-expired', [base + '/team']);
    }

    // ============================================================ schedule change, check-in and scores (W2-W4): Inez, captain of Copper
    {
      const R = await open('tableround-mobile-november', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      await R.event(E.reschedule);
      await R.advance('2026-11-03T12:00:00-08:00');
      await R.visit('reschedule', [base, base + '/team', base + '/event']);
      await R.dialog('reschedule', 'reconfirm', base + '/team', page => tapButton(page, 'Reconfirm Inez & Bo'), {expect: ['Reconfirm Inez & Bo?']});
      await R.dialog('reschedule', 'invite', base + '/team', async page => {
        await page.fill('#candidate', 'mei');
        await tapButton(page, 'Review invitation');
      }, {confirm: 'Send invitation', expect: ['Invite Mei to replace Bo?', 'Inez & Bo stay on file until Mei accepts']});
      await R.visit('invited', [base + '/team']);
      await R.dialog('invited', 'withdraw-invitation', base + '/team', page => tapButton(page, 'Withdraw'), {expect: ['Withdraw the invitation to Mei?']});
      await R.event(E.meiYes);
      await R.visit('mei-accepted', [base + '/team']);
      await R.dialog('mei-accepted', 'confirm-substitute', base + '/team', page => tapButton(page, 'Confirm Mei'), {confirm: 'Confirm substitute', expect: ['Confirm Mei in place of Bo?']});
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps]) await R.event(e);
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      for (const e of [E.inezAtDoor, E.samAtDoor, E.rioAtDoor, E.meiAtDoor]) await R.event(e);
      await R.advance('2026-11-07T14:00:00-08:00');
      await R.visit('locked', [base, base + '/teams?view=draw', base + '/team', base + '/checkin', base + '/checkin?round=r2', base + '/event', base + '/event/bracket',
        base + '/event/standings', base + '/event/matches', base + '/event/matches?round=r1', base + '/match/r1', base + '/match/r9', '/notices?league=' + N]);
      await R.dialog('locked', 'score-report', base + '/match/r1', async page => {
        await page.selectOption('#score-home', '2');
        await page.selectOption('#score-away', '1');
        await tapButton(page, 'Review report');
      }, {confirm: 'Send report', expect: ['Report Copper 2–1 Moss?']});
      await R.event(E.mossScore);
      await R.visit('disputed', [base + '/match/r1', base + '/event/standings']);
      await R.event(E.ruling);
      await R.visit('ruled', [base + '/match/r1', base + '/event/bracket', base + '/event/standings']);
    }

    // ============================================================ two years of history (lists, pagination, filters)
    {
      const R = await open('tableround-mobile-history', historySeed(), 'tr-inez (Inez, captain of Copper)');
      await R.visit('history', ['/', '/?when=past', '/?when=past&page=3', '/?when=past&q=March', '/notices', '/notices?page=2', '/notices?league=lt-2026-03&kind=dispute_opened',
        '/history', '/history?month=2025-07&kind=public_event', '/history?month=2025-03&kind=match_result', '/league/lt-2026-11', '/league/lt-2026-11/teams?view=draw',
        '/league/lt-2026-11/event', '/league/lt-2026-11/event/bracket', '/league/lt-2026-11/event/standings', '/league/lt-2026-11/event/matches', '/league/lt-2026-11/team',
        '/league/lt-2026-11/checkin', '/league/lt-2026-11/match/r1', '/help', '/league/lt-2026-12/event/standings', '/league/lt-2026-07/event/bracket',
        '/league/lt-2026-12', '/league/lt-2026-12/event', '/league/lt-2026-12/team', '/league/lt-2026-12/register', '/league/lt-2025-01']);
    }

    // ============================================================ check-in closes without full lineups (W3): Inez, captain of Copper
    // The 2026-12-16 review's steps: reschedule, reconfirm on My team (tapped in the phone window), Moss, Fern and Oak keep
    // their pairs, lock, only Moss checks in for round 1, clock 3:00 PM. Then Copper checks in for round 2 and Fern does not.
    {
      const R = await open('tableround-mobile-checkin-closed', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      await R.event(E.reschedule);
      await R.dialog('reschedule', 'reconfirm', base + '/team', page => tapButton(page, 'Reconfirm Inez & Bo'), {confirm: 'Reconfirm pair', expect: ['Reconfirm Inez & Bo?']});
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps, E.lock, E.samAtDoor, E.rioAtDoor]) await R.event(e);
      await R.visit('checkin-open', [base + '/checkin?round=r1']);
      await R.advance('2026-11-07T15:00:00-08:00');
      await R.visit('checkin-closed', [base + '/checkin?round=r1', base + '/match/r1', base + '/checkin?round=r2']);
      for (const e of E.doors('copper', ['inez', 'bo'], 'r2', '2026-11-14T13:3')) await R.event(e);
      await R.advance('2026-11-14T15:00:00-08:00');
      await R.visit('opponent-missed', [base + '/checkin?round=r2', base + '/match/r2']);
    }

    // ============================================================ the opponent reports first (W4): Inez, captain of Copper
    // Moss's report is in before Copper's (the 2026-12-19 review): the form in every window, the review of a different
    // score (cancelled), then the same score sent from the phone window.
    {
      const R = await open('tableround-mobile-opponent-first', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      const choose = (home, away) => async page => {
        await page.selectOption('#score-home', home);
        await page.selectOption('#score-away', away);
        await tapButton(page, 'Review report');
      };
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      for (const e of [...E.doors('copper', ['inez', 'bo'], 'r1', '2026-11-07T13:3'), E.samAtDoor, E.rioAtDoor]) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.event(E.mossScore);
      await R.visit('opponent-first', [base + '/match/r1']);
      await R.dialog('opponent-first', 'score-report-differs', base + '/match/r1', choose('2', '1'), {expect: ['Report Copper 2–1 Moss?', 'Differs from Moss\'s report']});
      await R.dialog('opponent-first', 'score-report-agrees', base + '/match/r1', choose('1', '2'), {confirm: 'Send report', expect: ['Report Copper 1–2 Moss?', 'Matches Moss\'s report']});
      assert.ok(report.writes.at(-1).flash.includes('Report sent: Copper 1–2 Moss (Final).'), report.writes.at(-1).flash);
      await R.visit('agreed', [base + '/match/r1', base + '/event/standings']);
    }

    // ============================================================ one status per match on the league-wide pages (W4): Inez, captain of Copper
    // The 2026-12-20 review's state (Moss has reported, Copper has not) with one report in Fern v Oak, then six matches in
    // six states at once: the longest words the Matches tab, the Bracket and the summaries show, in every window.
    {
      const R = await open('tableround-mobile-one-status', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      const PAIRS = {copper: ['inez', 'bo'], moss: ['sam', 'rio'], fern: ['liv', 'priya'], oak: ['ari', 'daniel']};
      // Each page with the words it must show (the Status filter lists every status, so its options are left out).
      const says = (route, name, words) => ({route: base + route, name, prepare: async page => {
        const text = await page.evaluate(() => { const copy = document.getElementById('main').cloneNode(true); copy.querySelectorAll('select').forEach(x => x.remove()); return copy.textContent; });
        for (const word of words) assert.ok(text.includes(word), name + ': missing "' + word + '"');
        if (!words.some(word => /awaiting opponent/i.test(word))) assert.ok(!/awaiting opponent/i.test(text), name + ': nothing awaits the opponent');
      }});
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      for (const e of E.allDoors(PAIRS, 'r1', '2026-11-07')) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.event(E.report('fern', 'liv', 'r1', 'fern', 'oak', [2, 1], '2026-11-07T15:00:00-08:00'));
      await R.event(E.mossScore);
      const first = ['Awaiting your report', '1 of 2 reports in'], counted = 'Not counted yet: 1 match awaiting your report, 1 match with 1 of 2 reports in, 4 scheduled matches.';
      await R.visit('awaiting-own', [says('/event/matches', 'event-matches', first), says('/event/bracket', 'event-bracket', [...first, counted]), says('/event/standings', 'event-standings', [counted])]);
      for (const e of E.allDoors(PAIRS, 'r2', '2026-11-14')) await R.event(e);
      await R.advance('2026-11-14T14:50:00-08:00');
      await R.dialog('awaiting-own', 'score-report-first', base + '/match/r2', async page => {
        await page.selectOption('#score-home', '2');
        await page.selectOption('#score-away', '0');
        await tapButton(page, 'Review report');
      }, {confirm: 'Send report', expect: ['Report Copper 2–0 Fern?', 'Pending until Fern reports the same score']});
      assert.ok(report.writes.at(-1).flash.includes('Report sent: Copper 2–0 Fern (Awaiting opponent).'), report.writes.at(-1).flash);
      await R.event(E.report('oak', 'ari', 'r2', 'oak', 'moss', [2, 0], '2026-11-14T15:00:00-08:00'));
      await R.event(E.report('moss', 'sam', 'r2', 'oak', 'moss', [1, 2], '2026-11-14T15:05:00-08:00'));
      for (const e of E.allDoors({copper: PAIRS.copper, oak: PAIRS.oak, moss: PAIRS.moss}, 'r3', '2026-11-21')) await R.event(e);
      await R.advance('2026-11-21T14:50:00-08:00');
      const six = ['Awaiting your report', 'Awaiting opponent', '1 of 2 reports in', 'Disputed', 'Reporting open', 'Not played'];
      const all = 'Not counted yet: 1 match awaiting your report, 1 match awaiting opponent, 1 match with 1 of 2 reports in, 1 disputed match, 1 reporting open match, 1 not played match.';
      await R.visit('six-states', [says('/event/matches', 'event-matches', six), says('/event/bracket', 'event-bracket', [...six, all]), says('/event/standings', 'event-standings', [all]),
        says('/event/matches?status=awaiting_own', 'event-matches-filtered', ['Displaying 1 - 1 of 1 match', 'Awaiting your report'])]);
    }

    // ============================================================ withdraw a seat held for reconfirmation (W1, W2): Inez, captain of Copper
    // The 2026-12-25 review's state in every window (the pending page, then with Mei invited), and the withdrawal tapped
    // in the phone window without reconfirming first.
    {
      const R = await open('tableround-mobile-withdraw-pending', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N;
      const once = {route: base + '/team', prepare: async page => assert.equal(await page.getByRole('button', {name: 'Withdraw from league', exact: true}).count(), 1)};
      await R.event(E.reschedule);
      await R.visit('withdraw-pending', [{...once, name: 'team'}]);
      await R.dialog('withdraw-pending', 'invite', base + '/team', async page => {
        await page.fill('#candidate', 'mei');
        await tapButton(page, 'Review invitation');
      }, {confirm: 'Send invitation', expect: ['Invite Mei to replace Bo?']});
      await R.visit('withdraw-invited', [{...once, name: 'team'}]);
      await R.dialog('withdraw-invited', 'withdraw', base + '/team', page => tapButton(page, 'Withdraw from league'),
        {confirm: 'Withdraw team', expect: ['Seat 4 is released', 'Inez & Bo are free to enter elsewhere', 'The invitation to Mei is closed']});
      await R.visit('withdraw-done', teamRoutes(base));
    }

    // ============================================================ same-time history, a cancelled league, a two-team league (W1, W3, W4)
    // The 2026-12-26 review's three states in every window, each page with the words it must (and must not) show.
    {
      const says = (route, name, words, never = null) => ({route, name, prepare: async page => {
        const text = (await page.evaluate(() => (document.querySelector('.reg-page') || document.getElementById('main')).innerText)).replace(/\s+/g, ' ');
        for (const word of words) assert.ok(text.toLowerCase().includes(word.toLowerCase()), name + ': missing "' + word + '": ' + text.slice(0, 300));
        if (never) assert.ok(!never.test(text), name + ': ' + never.exec(text));
      }});
      const base = '/league/' + N, inez = 'tr-inez (Inez, captain of Copper)', CANCELLED = 'This league was cancelled: fewer than two teams confirmed.';
      const H = await open('tableround-mobile-history-order', scenarioSeed('last-seat'), inez);
      await H.event(E.mossTriesLastSeat);
      for (const [args, id] of [[{action: 'join', lineup: ['inez', 'bo']}, 'join'], [{action: 'leave'}, 'leave']]) {
        const p = await H.independent('entry.preview', {edition_id: N, ...args});
        assert.equal((await H.independent('entry.confirm', {edition_id: N, ...args, preview_id: p.preview.preview_id, request_id: 'history-' + id, expected_version: p.version})).status, 'committed');
      }
      await H.visit('same-time', [{route: '/history?month=2026-11&kind=receipt', name: 'history', prepare: async page => {
        const rows = await page.locator('.history-table tbody tr td:nth-child(3)').allInnerTexts();
        assert.deepEqual(rows.map(t => t.split(' · ')[0].trim()), ['Left the waitlist', 'Joined the waitlist'], 'newest first at one shop time');
      }}]);

      const C = await open('tableround-mobile-cancelled', scenarioSeed('november-inez'), inez);
      for (const [i, [t, c]] of [['moss', 'sam'], ['fern', 'liv'], ['oak', 'ari']].entries()) await C.event(E.withdraw(t, c, `2026-11-05T10:0${i}:00-08:00`));
      await C.event(E.lock);
      const valid = /holds seat|\bConfirmed\b|Open seat|Copper: Registered/;
      await C.visit('cancelled', [says(base + '/team', 'team', ['League cancelled', 'Fewer than two teams were confirmed when entry closed'], valid), says(base + '/teams', 'teams', [CANCELLED, 'No team'], valid),
        says(base + '/register', 'register', ['Registration is not available', CANCELLED, 'Partner Bo'], valid), says(base, 'home', ['Cancelled · fewer than two teams confirmed'], valid),
        says(base + '/event', 'event', [CANCELLED, 'Not played'], valid), says(base + '/checkin', 'checkin', [CANCELLED], /Not open yet/), says(base + '/match/r1', 'match', [CANCELLED], /published when/)]);

      const T = await open('tableround-mobile-two-teams', scenarioSeed('november-inez'), inez);
      await T.event(E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
      await T.event(E.withdraw('oak', 'ari', '2026-11-05T10:05:00-08:00'));
      await T.event(E.lock);
      const outside = /not in this league's field|has a bye/;
      await T.visit('two-teams', [says(base + '/checkin', 'checkin-r1', ['Check-in opens Sat, Nov 7'], outside),
        ...['2', '3'].flatMap(n => [says(base + '/checkin?round=r' + n, 'checkin-r' + n, ['No match in Round ' + n, 'They meet once, in Round 1.'], outside), says(base + '/match/r' + n, 'match-r' + n, ['No match in Round ' + n, 'They meet once, in Round 1.'], outside)]),
        says(base + '/event', 'event', ['Only two teams, Moss and Copper, are in this league.', 'No match'], outside)]);
    }

    // ============================================================ an action cancelled without an answer (W1, W4)
    // The 2026-12-27 review's state in every window: the dialog after the lost answer, then the bar at the top of the page
    // while the outcome is not known, when the action was not recorded, and when it was (a score report, corrected once
    // per window, because a report can be corrected until the opponent reports).
    {
      const base = '/league/' + N, inez = 'tr-inez (Inez, captain of Copper)';
      // `record`: TableRound records the confirm and only its answer is lost. Otherwise nothing gets through.
      const cut = async (page, record = false) => {
        injecting = true;
        await page.route('**/api/call', async route => { if (record && /\.confirm"/.test(route.request().postData() || '')) await route.fetch(); return route.abort('failed'); });
      };
      const restore = async page => { await page.unroute('**/api/call'); await page.waitForTimeout(300); injecting = false; };
      const noAnswer = async (page, confirm, record) => {
        await page.locator('dialog[open]').waitFor();
        await cut(page, record);
        await tapButton(page, confirm);
        await page.locator('dialog[open]').getByText('No answer from TableRound').waitFor({timeout: 15000});
        await page.waitForTimeout(400);  // the phone's tap highlight on the button fades
      };
      const cancelled = async page => { await tapButton(page, 'Cancel'); await bar(page, 'It is not known yet whether the'); };
      const bar = (page, text) => page.locator('.request-bar', {hasText: new RegExp(text)}).waitFor({timeout: 15000});
      const withdraw = async page => { await tapButton(page, 'Withdraw from league'); await noAnswer(page, 'Withdraw team'); };
      const seated = async R => assert.equal((await R.independent('team.get', {edition_id: N})).team.standing, 'seated');

      const R = await open('tableround-mobile-lost-answer', scenarioSeed('november-inez'), inez);
      // The dialog closes with the connection still cut; the page is left (parked) before it is restored.
      const restoreAll = async () => { for (const page of Object.values(R.pages)) await page.unroute('**/api/call'); await R.driver.waitForTimeout(300); injecting = false; };
      await R.dialog('lost-answer', 'withdraw-no-answer', base + '/team', withdraw, {expect: ['the withdrawal may or may not have been recorded', 'Press "Withdraw team" to try again', 'Press Cancel or Escape to stop']});
      await restoreAll();
      await R.visit('lost-answer', [{route: base + '/team', name: 'team-not-known', prepare: async page => { await withdraw(page); await cancelled(page); }}]);
      await restoreAll();
      await R.visit('lost-answer', [{route: base + '/team', name: 'team-not-recorded', prepare: async page => { await withdraw(page); await cancelled(page); await restore(page); await bar(page, 'The withdrawal was not recorded'); }}]);
      await seated(R);
      await R.event(E.lock);
      for (const e of E.allDoors({copper: ['inez', 'bo'], moss: ['sam', 'rio']}, 'r1', '2026-11-07')) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      let reports = 0;
      await R.visit('lost-answer', [{route: base + '/match/r1', name: 'match-recorded', prepare: async page => {
        await page.selectOption('#score-home', '2');
        await page.selectOption('#score-away', String(reports % 2));
        await tapButton(page, reports ? 'Review correction' : 'Review report');
        await noAnswer(page, reports ? 'Send correction' : 'Send report', true);
        reports++;
        await cancelled(page);
        await restore(page);
        await bar(page, 'The score report was recorded');
        await R.settle(page);
        await page.evaluate(() => scrollTo(0, 0));  // the bar stays at the top of the window; the full-page picture starts there
        const m = (await R.independent('match.get', {edition_id: N, round_id: 'r1'})).match;
        assert.equal(m[m.own_side].reports.length, reports, 'one report per window');
        assert.equal(await page.locator('#score-home').inputValue(), '', 'the recorded score is no longer in the form');
      }}]);

      const L = await open('tableround-mobile-lost-register', scenarioSeed('last-seat'), inez);
      await L.visit('lost-answer', [{route: base + '/register', name: 'register-not-recorded', prepare: async page => {
        await registerUpToReview(page, 'bo');
        await noAnswer(page, 'Confirm registration');
        await cancelled(page);
        await restore(page);
        await bar(page, 'The registration was not recorded');
      }}]);
      assert.equal((await L.independent('team.get', {edition_id: N})).team.standing, 'not_entered');
    }

    const bad = [...report.pages, ...report.dialogs].flatMap(row => Object.entries(row.viewports).filter(([, m]) => !m.ok)
      .map(([vp, m]) => `${row.run} ${row.state} ${row.route}${row.dialog ? ' dialog ' + row.dialog : ''} @${vp}: width ${m.scroll_width}` +
        (m.outside_count ? `, ${m.outside_count} outside (${m.outside.slice(0, 3).map(o => o.el + ' ' + o.left + '..' + o.right).join('; ')})` : '') +
        (m.scrolling.length ? ', scrolls: ' + m.scrolling.map(s => s.el).join('; ') : '') + (m.clipped.length ? ', clipped: ' + m.clipped.map(c => c.el).join('; ') : '') +
        (m.broken_words_count ? `, ${m.broken_words_count} broken words (${m.broken_words.slice(0, 3).map(b => '"' + b.word + '" ' + b.lines + ' lines in ' + b.el).join('; ')})` : '') +
        (m.multiline.length ? ', on several lines: ' + m.multiline.slice(0, 3).map(x => x.el + ' (' + x.lines + ')').join('; ') : '') +
        (m.controls_outside.length ? ', controls outside: ' + m.controls_outside.map(c => c.el).join('; ') : '') + (m.covered.length ? ', covered: ' + m.covered.map(c => c.el + ' by ' + c.by).join('; ') : '') +
        (m.dialog && !(m.dialog.inside && m.dialog.buttons.every(b => b.inside)) ? ', dialog ' + JSON.stringify(m.dialog) : '') +
        (m.pictures && m.pictures.problems.length ? ', pictures: ' + m.pictures.problems.join('; ') : '')));
    report.problems = bad;
    assert.deepEqual(bad, [], 'layout problems');
    assert.deepEqual(report.page_errors, []);
    assert.deepEqual(report.failed_requests, []);
    assert.deepEqual(report.console.filter(row => row.type === 'error'), []);
    report.passed = true;
  } finally {
    await browser?.close();
    for (const client of clients) await client.close().catch(() => {});
    for (const host of hosts) await host.close().catch(() => {});
    report.summary = {
      pages: report.pages.length, dialogs: report.dialogs.length, windows: VIEWPORTS.length,
      measurements: [...report.pages, ...report.dialogs].reduce((a, row) => a + Object.keys(row.viewports).length, 0),
      failing: [...report.pages, ...report.dialogs].reduce((a, row) => a + Object.values(row.viewports).filter(m => !m.ok).length, 0),
      widest_at_390: [...report.pages, ...report.dialogs].reduce((a, row) => Math.max(a, row.viewports['390x844']?.scroll_width || 0), 0),
      controls_checked: [...report.pages, ...report.dialogs].reduce((a, row) => a + Object.values(row.viewports).reduce((b, m) => b + m.controls, 0), 0),
      broken_words: [...report.pages, ...report.dialogs].reduce((a, row) => a + Object.values(row.viewports).reduce((b, m) => b + (m.broken_words_count || 0), 0), 0),
      multiline: [...report.pages, ...report.dialogs].reduce((a, row) => a + Object.values(row.viewports).reduce((b, m) => b + (m.multiline || []).length, 0), 0),
      round_robin_grids: [...report.pages, ...report.dialogs].filter(row => /\/event\/bracket$/.test(row.route) && Object.values(row.viewports).some(m => m.round_robin)).length,
      picture_slots: report.pages.reduce((a, row) => a + Object.values(row.viewports).reduce((b, m) => b + (m.pictures ? m.pictures.slots.length : 0), 0), 0),
      picture_problems: report.pages.reduce((a, row) => a + Object.values(row.viewports).reduce((b, m) => b + (m.pictures ? m.pictures.problems.length : 0), 0), 0)
    };
    fs.writeFileSync(path.join(dir, 'responsive.json'), JSON.stringify(report, null, 2) + '\n');
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  console.log(`TableRound responsive check: ${report.summary.pages} page states and ${report.summary.dialogs} dialogs in ${report.summary.windows} windows ` +
    `(${report.summary.measurements} measurements, ${report.summary.controls_checked} control checks); failing ${report.summary.failing}; widest page at 390 px ${report.summary.widest_at_390} px; ` +
    `broken words ${report.summary.broken_words}, text on several lines ${report.summary.multiline} (${report.summary.round_robin_grids} round-robin grid pages); league and event pictures ${report.summary.picture_slots} slots checked, ${report.summary.picture_problems} problems; ${report.writes.length} writes from the phone window; console errors ${report.console.filter(r => r.type === 'error').length}, page errors ${report.page_errors.length}, ` +
    `failed requests ${report.failed_requests.length}; passed ${report.passed}`);
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = {measure, verdict, VIEWPORTS, SCROLLERS, SINGLE_LINE};
