'use strict';
// GUI evidence capture (docs/submission-evidence.md) for Mochadillo's seven phone pages: Stores and menu, Item customization,
// Cart and checkout, Order status, Rewards and offers, Gift cards and payment, Order history and saved orders. It starts the
// public Web Host for this package (apps/mochadillo/registry.json, the smoke fixture fixtures/minimal.json at
// 2026-12-03T07:40:00-07:00) with a fresh state directory, drives headless Chromium (Playwright 1.56.1, the repository's
// devDependency) at 390 x 844 through the real controls, and ties every step to the persisted record and version read over the
// Infra MCP connection: independent events are applied and the clock is moved through Infra, a reload shows the persisted
// state, and an open form shows a conflict instead of overwriting. Expected values come from the App's own reads at capture
// time (a separate Agent MCP client), never from constants. One timeline: Thursday, December 3, 2026, 7:40 AM to 8:56 PM,
// then the clock moves past the stored card's expiry (June 1, 2028) for card_expired. A second, read-only run serves the
// evaluation dataset (data/default-seed.json) through a temporary registry copy (examples/web-demo.cjs registryCopy) and
// checks a few screens of every page on full data; its version never moves. Screenshots and gui-sequences.json are staged
// and replace evidence/screens and evidence/gui-sequences.json only when every check passes.
// From the repository root, with Node 22:
//   npm ci && npx playwright install chromium-headless-shell
//   node apps/mochadillo/evidence/capture.cjs
// CAPTURE_STAGING=<dir> keeps the staged files (default: a temporary directory); CAPTURE_OUT=<dir> writes there instead of evidence/.
// gui-sequences.json records the package revision the pages ran as git object IDs (app_revision), which
// `git ls-tree <commit> apps/mochadillo/ apps/mochadillo/gui/` prints for every entry the capture does not write.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const appDir = path.resolve(__dirname, '..'), root = path.resolve(appDir, '../..');
const {chromium} = require(require.resolve('playwright', {paths:[root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const {records} = require('../src/model.cjs');
const {registryCopy} = require('../examples/web-demo.cjs');
const APP = 'mochadillo', T = APP + '.', RUN = 'capture', RUN_FULL = 'capture-full';
const outBase = process.env.CAPTURE_OUT ? path.resolve(process.env.CAPTURE_OUT) : __dirname, outDir = path.join(outBase, 'screens');
const EX = Object.fromEntries(EVENT_EXAMPLES.map(e => [e.event_id, e]));
const P = {stores:'stores_and_menu', item:'item_customization', cart:'cart_and_checkout', order:'order_status', rewards:'rewards_and_offers', cards:'gift_cards_and_payment',
  history:'order_history_and_saved_orders'};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const vstr = v => v ? v.epoch + ':' + v.revision : null;
// Git object IDs of files and folders as they are on disk: a blob per file, a tree per folder (entries sorted as git sorts
// them, a folder's name as if it ended in '/').
const gitId = (kind, body) => crypto.createHash('sha1').update(kind + ' ' + body.length + '\0').update(body).digest('hex');
const gitBlob = file => gitId('blob', fs.readFileSync(file));
function gitTree(dir) {
  const entries = fs.readdirSync(dir, {withFileTypes:true}).map(d => {
    const p = path.join(dir, d.name), folder = d.isDirectory();
    return {name:d.name, folder, mode:folder ? '40000' : (fs.statSync(p).mode & 0o111 ? '100755' : '100644'), id:folder ? gitTree(p) : gitBlob(p)};
  }).sort((a, b) => Buffer.compare(Buffer.from(a.name + (a.folder ? '/' : '')), Buffer.from(b.name + (b.folder ? '/' : ''))));
  return gitId('tree', Buffer.concat(entries.map(e => Buffer.concat([Buffer.from(e.mode + ' ' + e.name + '\0'), Buffer.from(e.id, 'hex')]))));
}
// The package as the pages ran it, outside the evidence this capture writes and the READMEs: each top-level entry and
// each entry of gui/.
function appRevision() {
  const ids = {}, skip = new Set(['evidence', 'README.md']);
  for (const d of fs.readdirSync(appDir, {withFileTypes:true}).sort((a, b) => a.name < b.name ? -1 : 1)) if (!skip.has(d.name)) ids[d.name] = d.isDirectory() ? gitTree(path.join(appDir, d.name)) : gitBlob(path.join(appDir, d.name));
  const gui = {};
  for (const d of fs.readdirSync(path.join(appDir, 'gui'), {withFileTypes:true}).sort((a, b) => a.name < b.name ? -1 : 1)) gui[d.name] = d.isDirectory() ? gitTree(path.join(appDir, 'gui', d.name)) : gitBlob(path.join(appDir, 'gui', d.name));
  return {method:'git object IDs (blob for a file, tree for a folder) of apps/mochadillo as the pages ran it; `git ls-tree <commit> apps/mochadillo/ apps/mochadillo/gui/` prints the same IDs for every entry listed. evidence/ (written by this capture) and README.md are left out.',
    package:ids, gui, capture_script:gitBlob(__filename)};
}
// The receipt as the page shows it: orders.receipt's text without the line that names the internal order ID.
const shownReceipt = (text, orderId) => text.split('\n').filter(l => l !== 'Order ' + orderId).join('\n');
const at = (day, hhmm, zone) => {
  // A wall time in the account's zone as an ISO instant with its offset (the page converts the same way).
  const fmt = new Intl.DateTimeFormat('en-US', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'});
  const parts = ms => Object.fromEntries(fmt.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  const [y, m, d] = day.split('-').map(Number), [H, M] = hhmm.split(':').map(Number), guess = Date.UTC(y, m - 1, d, H, M);
  const off = ms => {const p = parts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - ms;};
  let ms = guess - off(guess); ms = guess - off(ms);
  const o = Math.round(off(ms) / 60000), a = Math.abs(o), p = parts(ms);
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':00' + (o < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
};

async function run() {
  const staging = process.env.CAPTURE_STAGING ? path.resolve(process.env.CAPTURE_STAGING) : fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-capture-out-'));
  const shots = path.join(staging, 'screens');
  fs.mkdirSync(shots, {recursive:true});
  for (const f of fs.readdirSync(shots)) fs.unlinkSync(path.join(shots, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-capture-state-'));
  const registry = path.join(appDir, 'registry.json');
  const steps = [], setup = [], calls = [], logs = [], errors = [];
  let host, browser, infra, agent, report = null, full = null, currentRun = RUN;
  try {
    host = await start({app:APP, registry, run:RUN, stateDir, profile:'sandbox'});
    infra = new Client(APP, 'infra', RUN, stateDir, 'mochadillo-capture-infra', {registry}); await infra.initialize();
    agent = new Client(APP, 'agent', RUN, stateDir, 'mochadillo-capture-agent', {registry}); await agent.initialize();

    // ---- Infra and Agent helpers (the capture's own connections; the page has only the Host's Agent connection) ----
    const snap = async () => {const r = await infra.call('env.snapshot'); return {data:r.snapshot.data, version:r.version, now:r.snapshot.virtual_now};};
    const applyEvent = async ev => {
      const r = await infra.call('env.apply_event', {expected_version:(await snap()).version, event:ev});
      if (r.status !== 'committed') throw new Error('event ' + ev.event_id + ' was refused: ' + r.status + ' ' + r.message);
      setup.push({via:'infra', call:'env.apply_event', event_id:ev.event_id, at:ev.at, operation:ev.operation, payload:ev.payload, status:r.status, version:r.version});
      return r;
    };
    const event = (event_id, when, operation, payload) => applyEvent({event_id, at:when, operation:T + operation, payload});
    const advance = async iso => {
      const r = await infra.call('env.advance_time', {expected_version:(await snap()).version, virtual_now:iso, request_id:'capture-clock-' + iso});
      if (r.status !== 'committed') throw new Error('env.advance_time was refused: ' + r.status);
      setup.push({via:'infra', call:'env.advance_time', virtual_now:iso, status:r.status, version:r.version});
    };
    const read = async (name, args = {}) => {const r = await agent.call(T + name, args); if (r.status !== 'ok') throw new Error(name + ' answered ' + r.status + ': ' + r.message); return r;};
    const ask = (name, args = {}) => agent.call(T + name, args);
    let setupN = 0;
    // A refused write over the capture's Agent connection gives the App's exact refusal text; nothing commits.
    const refusal = async (name, args) => {
      const before = (await snap()).version, r = await agent.call(T + name, {...args, expected_version:before, request_id:'capture-probe-' + (++setupN)});
      const after = (await snap()).version;
      setup.push({via:'agent', call:T + name, args, status:r.status, note:'probe for the expected refusal; nothing committed', version:after});
      return {...r, unchanged:same(before, after)};
    };

    const revision = appRevision();
    const v0 = (await snap()).version, start0 = await snap();
    const noLeaks = run => steps.filter(x => x.run === run).every(x => !x.leaks.length);
    const noWide = run => steps.filter(x => x.run === run).every(x => !x.overflow);
    const account = (await read('account.get')).account, zone = account.profile.time_zone;
    const day = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(start0.now)).map(p => [p.type, p.value]));
    const today = day.year + '-' + day.month + '-' + day.day, wall = hhmm => at(today, hhmm, zone);

    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:390, height:844}, timezoneId:zone, locale:'en-US', acceptDownloads:true});
    const page = await context.newPage(); page.setDefaultTimeout(12000);
    // Page errors, console errors, failed requests and HTTP errors all count; only the response the capture drops on purpose
    // (step item-added-with-label) is expected to fail.
    let expectLost = false;
    const watch = p => {
      p.on('pageerror', e => errors.push('page error: ' + e.message));
      p.on('console', m => {if ((m.type() === 'error' || /Content Security Policy|Refused to/.test(m.text())) && !(expectLost && /ERR_FAILED/.test(m.text()))) errors.push('console: ' + m.text());});
      p.on('response', r => {if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + new URL(r.url()).pathname);});
      p.on('requestfailed', req => {if (!(expectLost && req.url().endsWith('/api/call'))) errors.push('request failed: ' + new URL(req.url()).pathname + ' ' + (req.failure() || {}).errorText);});
    };
    watch(page);
    const pending = new Map();
    page.on('request', req => {
      if (req.method() !== 'POST' || !req.url().endsWith('/api/call')) return;
      const body = req.postDataJSON(), a = {...body.arguments}, entry = {tool:body.name.slice(T.length)};
      if (a.expected_version) {entry.expected_version = a.expected_version; entry.request_id = a.request_id; delete a.expected_version; delete a.request_id;}
      entry.args = a; calls.push(entry); pending.set(req, entry);
    });
    page.on('requestfinished', req => {
      const e = pending.get(req); if (!e) return;
      logs.push(req.response().then(r => r.json()).then(out => {e.status = out.status; e.version = out.version; if (out.duplicate) e.duplicate = true;}).catch(() => {}));
    });
    page.on('requestfailed', req => {const e = pending.get(req); if (e) e.status = 'response_lost';});

    const ready = async () => {
      for (let i = 0; i < 2; i++) {
        await page.waitForTimeout(120);
        await page.locator('#app[aria-busy=false]').waitFor();
        await page.waitForFunction(() => {const p = document.querySelector('.detail .mo-page');
          return !!p && p.dataset.state === 'ready' && !document.body.dataset.busy && !document.querySelector('[data-summary][data-state=loading]') && [...document.images].every(i => i.complete);});
      }
    };
    const click = async sel => {await page.locator(sel).first().click(); await ready();};
    // An item's option group is one row that opens to its choices (the page keeps it open while the item is shown).
    const expand = async group => {if ((await attr('[data-group=' + group + ']', 'data-open')) !== 'true') await click('[data-group=' + group + '] [data-action=expand-group]');};
    const tab = async label => {await page.locator('.sidebar nav button', {hasText:label}).first().click(); await ready();};
    // A store card offers Pick up here once it is selected (tapped, or its pin), as the reference's selected card does.
    const pickStore = async id => {
      if (!(await page.locator('[data-store-id=' + id + '] [data-action=choose]').isVisible())) await click('[data-store-id=' + id + '] [data-action=focus-store]');
      await click('[data-store-id=' + id + '] [data-action=choose]');
    };
    // The locator's open-at time and open-only switch sit under its Filter button.
    const filters = async () => {if (!(await page.locator('select[data-field=at]').count())) await click('[data-action=toggle-filters]');};
    // The same link opened in a new tab of this browser session (the Host's cookie, no page state): what it lists.
    const directVisit = async (url, sel, key) => {
      const p2 = await context.newPage(); watch(p2);
      await p2.goto(url);
      await p2.waitForFunction(s => {const p = document.querySelector('.detail .mo-page'); return !!p && p.dataset.state === 'ready' && !!document.querySelector(s);}, sel);
      const out = await p2.locator(sel).evaluateAll((ns, k) => ns.filter(n => !n.hidden).map(n => n.getAttribute(k)), key);
      await p2.close(); return out;
    };
    const hashParams = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
    const attr = (sel, name) => page.locator(sel).first().getAttribute(name);
    const attrs = (sel, name) => page.locator(sel).evaluateAll((ns, k) => ns.map(n => n.getAttribute(k)), name);
    const text = async sel => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
    const code = async sel => {await page.waitForFunction(s => document.querySelector(s)?.dataset.code, sel); return attr(sel, 'data-code');};
    // The App's verbatim message on a refusal, but only when the alert is on screen and the sentence a reader sees under its
    // heading is not empty and shows no record ID, enum name, ISO date or raw year-month; otherwise null, so the check fails.
    const message = sel => page.locator(sel).first().evaluate(n => {
      const t = (n.querySelector('.mo-alert-text') || {}).innerText || '';
      const bad = [/\b(?:ord|of|gc|eg|cr|so|isp|rpt|adj|rfd|txn|pts|lot|cl|cal|clo|chg|pl|acct)-\d/, /\b(?:st|itm|opt|ing)-[a-z]/, /\b[a-z]+(?:_[a-z]+)+\b/, /\b\d{4}-\d{2}\b/, /inputSchema/];
      return n.checkVisibility() && t.trim() && !bad.some(re => re.test(t)) ? n.getAttribute('data-message') : null;
    });
    const pageVersion = () => attr('.detail .mo-page', 'data-version');
    const summary = () => page.locator('[data-summary]').evaluate(n => ({...n.dataset}));
    const matches = (d, b) => d.unitCents === String(b.unit_cents) && d.lineCents === String(b.line_cents) && d.kcal === (b.kcal == null ? '' : String(b.kcal)) &&
      d.contains === b.allergens.contains.join(' ') && d.mayContain === b.allergens.may_contain.join(' ') && d.allergenStatus === b.allergens.status;
    // Item ID -> availability, sorted by item ID (the page groups items by category; menu.list lists them in menu order).
    const avail = async () => Object.fromEntries((await page.locator('[data-list=menu] [data-item-id]').evaluateAll(ns => ns.map(n => [n.dataset.itemId, n.dataset.availability]))).sort());
    const expAvail = m => Object.fromEntries(m.items.map(i => [i.item_id, i.availability]).sort());
    const cartIds = () => attrs('[data-list=cart] > [data-line-id]', 'data-line-id');
    const issues = () => page.locator('[data-list=issues] [data-issue-code]').evaluateAll(ns => ns.map(n => n.dataset.issueCode + '@' + n.dataset.lineId));
    const issuesOf = pv => pv.issues.map(i => i.code + '@' + (i.line_id || ''));
    const quoteData = () => page.locator('[data-quote]').first().evaluate(n => ({...n.dataset}));
    const quoteMatches = (d, pv) => d.quote === pv.quote_token && d.totalCents === String(pv.quote.totals.total_cents) && d.subtotalCents === String(pv.quote.totals.subtotal_cents) &&
      d.discountCents === String(pv.quote.totals.discount_cents) && d.taxCents === String(pv.quote.totals.tax_cents) && d.redeem === String(pv.quote.points.redeem) &&
      d.earn === String(pv.quote.points.earn) && d.ok === String(pv.ok);
    const flush = () => Promise.all(logs.splice(0));
    // What a reader sees: visible text, alt, title, aria-label and placeholder texts and option labels. Record IDs, enum names
    // and ISO dates or instants belong in data-* attributes and the URL fragment only.
    const scan = () => page.evaluate(() => {
      const ID = /\b(?:ord|of|gc|eg|cr|so|isp|rpt|adj|rfd|txn|pts|lot|cl|cal|clo|chg|pl|acct)-\d[0-9a-z-]*|\bevt-[0-9a-z][0-9a-z-]*|\b(?:st|itm|opt|ing)-[a-z][a-z0-9-]*/g;
      const ENUM = /\b[a-z]+(?:_[a-z]+)+\b/g, ISO = /\b\d{4}-\d{2}-\d{2}\b\S*/g, YM = /\b\d{4}-\d{2}\b/g;
      const root = document.querySelector('#app'), texts = [root.innerText];
      for (const n of root.querySelectorAll('[alt],[title],[aria-label],[placeholder]')) for (const a of ['alt', 'title', 'aria-label', 'placeholder']) {const v = n.getAttribute(a); if (v) texts.push(v);}
      for (const o of root.querySelectorAll('option')) texts.push(o.textContent);
      const out = new Set();
      for (const t of texts) for (const re of [ID, ENUM, ISO, YM]) for (const m of t.match(re) || []) out.add(m);
      return [...out];
    });
    const broken = () => page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
    // Each step: a full-page image in the long-screenshot layout (html[data-layout=long] keeps the top bar and the tabs in
    // the flow); with `viewport`, also the plain 390 x 844 screen as rendered, scrolled to that element.
    const step = async (name, {page:pg, state, description, control = null, checks = [], records = {}, viewport = null}) => {
      await flush();
      const id = String(steps.length + 1).padStart(2, '0') + '-' + name, s = await snap(), file = id + '.png', leaks = await scan();
      // A screen wider than the phone column scrolls sideways: recorded per step as the document's width, 0 when it fits.
      const overflow = await page.evaluate(() => {const d = document.documentElement; return d.scrollWidth > d.clientWidth ? d.scrollWidth : 0;});
      for (const src of await broken()) errors.push('picture did not load: ' + src);
      let screen = null;
      if (viewport) {
        await page.locator(viewport).first().evaluate(n => n.scrollIntoView({block:'center'}));
        screen = id + '-screen.png';
        await page.screenshot({path:path.join(shots, screen)});
      }
      await page.evaluate(() => {document.documentElement.dataset.layout = 'long'; window.scrollTo(0, 0);});
      await page.screenshot({path:path.join(shots, file), fullPage:true});
      await page.evaluate(() => {delete document.documentElement.dataset.layout;});
      const entry = {id, file:'screens/' + file, ...(screen ? {screen_file:'screens/' + screen} : {}), run:currentRun, page:pg, state, description, control, virtual_now:s.now, version:s.version, page_version:await pageVersion(),
        setup:setup.splice(0), calls:calls.splice(0), records, leaks, overflow, checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
      steps.push(entry);
      console.log((entry.checks.every(c => c.passed) ? 'PASS ' : 'FAIL ') + id + '  ' + description);
      for (const c of entry.checks) console.log('  ' + (c.passed ? 'PASS' : 'FAIL') + '  ' + c.label);
      if (leaks.length) console.log('  LEAK  ' + leaks.join(', '));
      if (overflow) console.log('  WIDE  the screen is ' + overflow + ' px wide');
    };

    // =============================== Page 1: Stores and menu ===============================
    // The menu home lists categories by group; a category page (or the Seasonal tab) lists items as tiles.
    const fullMenu = await read('menu.list');
    const categoryOf = id => fullMenu.items.find(i => i.item_id === id).category;
    const openCategory = async category => {
      if (!(await page.locator('[data-menu-tab=menu]').count())) await tab('Menu');
      if (!(await page.locator('[data-menu-tab=menu]').count())) await click('[data-action=crumb-menu]');
      await click('[data-menu-tab=menu]');
      await click('[data-category-link="' + category + '"]');
    };
    const openMenuItem = async id => {await openCategory(categoryOf(id)); await click('[data-list=menu] [data-item-id=' + id + ']');};
    const catRows = () => page.locator('[data-category-link]').evaluateAll(ns => ns.map(n => [n.dataset.categoryLink, n.dataset.count, n.dataset.soldOut, n.dataset.outOfSeason].join(':')).sort());
    const expCats = m => {
      const by = {};
      for (const i of m.items) {const c = by[i.category] || (by[i.category] = [0, 0, 0]); c[0]++; if (i.availability === 'sold_out') c[1]++; if (i.availability === 'out_of_season') c[2]++;}
      return Object.entries(by).map(([k, v]) => [k, ...v].join(':')).sort();
    };
    const seasonsOpen = m => {const out = {}; for (const i of m.items) if (i.season && i.availability !== 'out_of_season') out[i.season.name] = (out[i.season.name] || 0) + 1; return out;};
    const pickupBar = async (store, mode, timing) => (await attr('[data-action=choose-store]', 'data-store-id')) === store &&
      (mode === null || (await attr('[data-action=choose-store]', 'data-mode')) === mode) && (await attr('[data-action=choose-store]', 'data-timing')) === timing;

    await page.goto(host.accessUrl); await ready();
    let menu = fullMenu;
    await step('menu-home', {page:P.stores, state:'start', control:'Menu tab',
      description:'Opening the App with no store chosen (Thu Dec 3, 7:40 AM): the menu home lists the categories by group with their item counts, and the bar above the tabs asks for a pickup store',
      checks:[['Category rows equal menu.list’s categories with their item counts', same(await catRows(), expCats(menu))],
        ['The bar above the tabs asks for a pickup store', (await text('[data-ctx=store]')) === 'Choose a pickup store' && (await attr('[data-action=choose-store]', 'data-store-id')) === ''],
        ['MCP state: the fixture at the registry clock, nothing written since the Host started', same((await snap()).version, v0) && Date.parse(start0.now) === Date.parse(JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time)],
        ['Page version equals the persisted version', (await pageVersion()) === vstr(v0)]]});

    await click('[data-action=choose-store]');
    let st = await read('stores.list');
    const storeCards = await page.locator('[data-list=stores] [data-store-id]').evaluateAll(ns => ns.map(n => n.innerText.replace(/\s+/g, ' ')));
    await step('stores-now', {page:P.stores, state:'start', control:'Choose a pickup store',
      description:'The pickup-store locator: the mode toggle, a search box and Filter, the town map with a pin per store and the count of stores, over the cards of every store with its name and address, open now or closed with today’s hours, the kitchen lead and the pickup modes; the first store is selected and offers Pick up here; the OpenStreetMap attribution for the hours',
      checks:[['Store cards equal stores.list at now: IDs, order and open_now', same(await attrs('[data-list=stores] [data-store-id]', 'data-store-id'), st.stores.map(x => x.store_id)) &&
          same(await attrs('[data-list=stores] [data-store-id]', 'data-open-now'), st.stores.map(x => String(x.open_now)))],
        ['Each card shows the store’s name and address from stores.list', storeCards.length === st.stores.length &&
          st.stores.every((x, i) => storeCards[i].includes(x.name) && storeCards[i].includes(x.address.line1 + ', ' + x.address.city))],
        ['Each card shows today’s hours from stores.list', same(await attrs('[data-list=stores] [data-hours]', 'data-hours'), st.stores.map(x => x.hours ? x.hours.open + '-' + x.hours.close : 'closed'))],
        ['The ODbL attribution for the weekly hours is shown', /OpenStreetMap contributors, ODbL 1\.0/.test(await text('[data-attribution=osm]'))]],
      viewport:'[data-list=stores]'});

    await page.locator('[data-field=mode] button[data-value=curbside]').click(); await ready();
    await filters();
    await page.locator('select[data-field=at]').selectOption('09:30'); await ready();
    await page.locator('input[data-field=open_only]').check(); await ready();
    st = await read('stores.list', {mode:'curbside', at:wall('09:30'), open_only:true});
    const locHash = await hashParams(), locDirect = await directVisit(page.url(), '[data-list=stores] [data-store-id]', 'data-store-id');
    await step('stores-curbside-0930', {page:P.stores, state:'action', control:'Curbside · Filter → Open at 9:30 AM · Open only',
      description:'Stores open at a time and mode: curbside pickup, open at 9:30 AM today; the link keeps the filters, so a direct visit lists the same stores',
      checks:[['Store cards equal stores.list {mode: curbside, at: 9:30 AM, open_only: true}', same(await attrs('[data-list=stores] [data-store-id]', 'data-store-id'), st.stores.map(x => x.store_id)) && st.stores.length > 0],
        ['The list carries the App’s instant for 9:30 AM', Date.parse(await attr('[data-list-at]', 'data-list-at')) === Date.parse(st.at)],
        ['The URL carries the filters (mode curbside, at 09:30, open 1), and the same link in a new tab lists the same stores', locHash.view === 'stores' && locHash.mode === 'curbside' &&
          locHash.at === '09:30' && locHash.open === '1' && same(locDirect, st.stores.map(x => x.store_id))]],
      records:{stores:st.stores.map(x => x.store_id)}, viewport:'[data-filters]'});

    await pickStore('st-larch');
    menu = await read('menu.list', {store_id:'st-larch', pickup_at:wall('09:30')});
    await step('menu-larch', {page:P.stores, state:'result', control:'Larch & 3rd → Pick up here',
      description:'Larch & 3rd chosen: the bar shows the store, curbside and the 9:30 AM pickup; each category row counts its items for that store and time, out-of-season ones included',
      checks:[['Category rows equal menu.list {store_id: st-larch, pickup_at: 9:30 AM}: items, sold out and out of season per category', same(await catRows(), expCats(menu))],
        ['Pickup bar: Larch & 3rd, curbside, scheduled', await pickupBar('st-larch', 'curbside', 'scheduled')],
        ['The menu carries the store and the App’s pickup instant', (await attr('.mo-menu', 'data-store-id')) === 'st-larch' && Date.parse(await attr('.mo-menu', 'data-pickup-at')) === Date.parse(menu.pickup_at)],
        ['This season lists a row per season of menu.list that has not ended, with its item count', same(await attrs('[data-season-link]', 'data-season-link'), Object.keys(seasonsOpen(menu))) &&
          same(await attrs('[data-season-link]', 'data-count'), Object.values(seasonsOpen(menu)).map(String)) && Object.keys(seasonsOpen(menu)).length > 0]]});

    await click('[data-season-link]');
    const seasonal = Object.fromEntries(menu.items.filter(i => i.season).map(i => [i.item_id, i.availability]).sort());
    await step('menu-seasonal', {page:P.stores, state:'result', control:'This season → Holiday 2026',
      description:'The Seasonal tab: the fall maple pecan latte is marked as ended on Nov 30; the holiday gingerbread oat latte runs until Jan 6',
      checks:[['Tiles and availability equal menu.list’s seasonal items', same(await avail(), seasonal) && Object.keys(seasonal).length > 0],
        ['Every out-of-season item carries its mark', Object.values(seasonal).includes('out_of_season') &&
          (await page.locator('[data-list=menu] [data-availability=out_of_season] .mo-tag.warn').count()) === Object.values(seasonal).filter(a => a === 'out_of_season').length],
        ['Every tile shows its season', (await page.locator('[data-list=menu] .mo-tag.season').count()) === Object.keys(seasonal).length],
        ['The season row opened the Seasonal tab (#page=menu&tab=seasonal)', (await attr('[data-menu-tab][aria-pressed=true]', 'data-menu-tab')) === 'seasonal' && (await page.evaluate(() => location.hash)) === '#page=menu&tab=seasonal']],
      viewport:'[data-list=menu] [data-item-id=itm-maple-pecan-latte]'});

    await openCategory(categoryOf('itm-croissant'));
    const bakeryBefore = await avail();
    await event('evt-cap-101', wall('07:41'), 'store.availability_changed', {store_id:'st-larch', item_id:'itm-croissant', available:false});
    const unchangedSoldOut = same(await avail(), bakeryBefore);
    await click('[data-action=refresh]');
    menu = await read('menu.list', {store_id:'st-larch', pickup_at:wall('09:30'), category:categoryOf('itm-croissant')});
    const refreshedSoldOut = same(await avail(), expAvail(menu));
    await page.reload(); await ready();
    let s = await snap(), soldOut = s.data.stores.find(x => x.store_id === 'st-larch').sold_out.find(e => e.event_id === 'evt-cap-101');
    await step('menu-sold-out-refresh', {page:P.stores, state:'intermediate', control:'Bakery → Refresh after Infra event evt-cap-101 → reload',
      description:'The store sells out of croissants (independent Infra event at 7:41 AM); after Refresh the bakery page marks it, and a reload shows the same persisted state',
      checks:[['Before Refresh the open page still showed the old state', unchangedSoldOut],
        ['After Refresh the tiles equal menu.list for the category, with the croissant sold out', refreshedSoldOut && expAvail(menu)['itm-croissant'] === 'sold_out'],
        ['A reload shows the same persisted state: tiles equal menu.list, page version equals the persisted version', same(await avail(), expAvail(menu)) && (await pageVersion()) === vstr(s.version)],
        ['MCP state: an open sold-out entry carries the event ID', !!soldOut && soldOut.until === null]],
      records:{event_id:'evt-cap-101'}, viewport:'[data-list=menu] [data-item-id=itm-croissant]'});

    await click('[data-menu-tab=seasonal]');
    await click('[data-list=menu] [data-item-id=itm-maple-pecan-latte]');
    const mp = await ask('menu.item.get', {id:'itm-maple-pecan-latte', size:'M', options:[], removed:[], qty:1, store_id:'st-larch', pickup_at:wall('09:30')});
    await step('item-out-of-season', {page:P.stores, state:'error', control:'Seasonal → Maple Pecan Latte (Medium)',
      description:'Control: the fall drink ended on Nov 30, so the item page answers out_of_season for the 9:30 AM pickup',
      checks:[['Page shows out_of_season', (await code('[data-alert=build]')) === 'out_of_season'],
        ['The message is menu.item.get’s refusal for the same build, under a short heading', mp.status === 'out_of_season' && (await message('[data-alert=build]')) === mp.message &&
          (await page.locator('[data-alert=build] .mo-alert-head').count()) === 1],
        ['Reads changed nothing', same((await snap()).version, s.version)]], viewport:'[data-alert=build]'});

    await event('evt-cap-102', wall('07:42'), 'store.hours_changed', {store_id:'st-riverside', kind:'closure', until:wall('11:00'), reason:'a water main repair'});
    await click('[data-action=choose-store]');
    await page.locator('[data-field=mode] button[data-value=""]').click(); await ready();
    await filters();
    await page.locator('select[data-field=at]').selectOption(''); await ready();
    await page.locator('input[data-field=open_only]').uncheck(); await ready();
    st = await read('stores.list');
    const riverside = st.stores.find(x => x.store_id === 'st-riverside');
    const riversideCard = [await attr('[data-store-id=st-riverside]', 'data-open-now'), await attr('[data-store-id=st-riverside] [data-closure]', 'data-closure')];
    await pickStore('st-riverside');
    await click('[data-field=timing] button[data-value=asap]');
    const rv = await ask('menu.list', {store_id:'st-riverside'});
    await step('store-closed-asap', {page:P.stores, state:'error', control:'Riverside → Pick up here → Pickup ASAP',
      description:'Control: Riverside closes until 11:00 AM (Infra event evt-cap-102); an ASAP order there is refused with store_closed, its message under a short heading',
      checks:[['The store list showed Riverside closed with the closure, as stores.list does', riverside.open_now === false && !!riverside.closure &&
          riversideCard[0] === 'false' && riversideCard[1] === riverside.closure.closure_id],
        ['Page shows store_closed with menu.list’s message for an ASAP pickup', (await code('[data-alert=menu]')) === 'store_closed' && rv.status === 'store_closed' && (await message('[data-alert=menu]')) === rv.message],
        ['Pickup bar: Riverside, ASAP', await pickupBar('st-riverside', null, 'asap')]],
      records:{event_id:'evt-cap-102', closure_id:riverside.closure && riverside.closure.closure_id}, viewport:'[data-alert=menu]'});

    // =============================== Page 2: Item customization ===============================
    await click('[data-action=choose-store]');
    await pickStore('st-larch');
    await openMenuItem('itm-chai-iced');
    const build = async options => (await read('menu.item.get', {id:'itm-chai-iced', size:'M', options, removed:[], qty:1, store_id:'st-larch'})).build;
    const b0 = await build([]);
    await step('item-iced-chai', {page:P.item, state:'start', control:'Menu → Iced Chai Latte',
      description:'Iced Chai Latte, Medium, as the recipe makes it (2% milk): price, calories and allergens derived from the ingredients',
      checks:[['Price, calories and allergens equal menu.item.get for this build', matches(await summary(), b0)],
        ['The picture area names the item and shows the build’s calories (no calorie line when the App has no figure)', (await text('.mo-hero h2')) === fullMenu.items.find(i => i.item_id === 'itm-chai-iced').name &&
          (await text('[data-figure=hero-kcal]')) === (b0.kcal === null ? '' : b0.kcal + ' calories')],
        ['Medium is preselected and every option group of the item is offered', (await attr('[data-field=size] [aria-pressed=true]', 'data-value')) === 'M' &&
          same(await attrs('[data-group]:not([data-group=size]):not([data-group=recipe]):not([data-group=qty]):not([data-group=label])', 'data-group'),
            (await read('menu.item.get', {id:'itm-chai-iced'})).item.groups.map(g => g.group))]]});

    await expand('milk'); await page.locator('[data-option=opt-milk-oat]').click(); await ready();
    await expand('cold_foam'); await page.locator('[data-option=opt-foam-sweet]').click(); await ready();
    const b1 = await build([{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-foam-sweet', qty:1}]);
    await step('item-oat-sweet-cream', {page:P.item, state:'action', control:'Oat milk · Sweet cream cold foam',
      description:'Oat milk and sweet cream cold foam: price and calories update; the foam derives contains milk, the oat milk may contain wheat',
      checks:[['Price, calories and allergens equal menu.item.get for the build', matches(await summary(), b1)],
        ['The options changed the derived allergens and the price from the recipe build', !same(b1.allergens, b0.allergens) && b1.unit_cents > b0.unit_cents]], viewport:'[data-summary]'});

    await page.locator('[data-option=opt-foam-sweet]').click(); await ready();
    await page.locator('[data-option=opt-foam-oat]').click(); await ready();
    const b2 = await build([{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-foam-oat', qty:1}]);
    await step('item-oat-foam', {page:P.item, state:'result', control:'Oat cold foam instead',
      description:'Oat cold foam instead: same price, milk gone from contains; the line may contain wheat only',
      checks:[['Price, calories and allergens equal menu.item.get for the build', matches(await summary(), b2)],
        ['Same price as the sweet cream build, with fewer contained allergens', b2.unit_cents === b1.unit_cents && b2.allergens.contains.length < b1.allergens.contains.length &&
          b2.allergens.contains.every(a => b1.allergens.contains.includes(a))]]});

    await page.locator('[data-option=opt-milk-whole]').click(); await ready();
    const two = await ask('menu.item.get', {id:'itm-chai-iced', size:'M', options:[{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-foam-oat', qty:1}, {option_id:'opt-milk-whole', qty:1}], removed:[], qty:1, store_id:'st-larch'});
    s = await snap();
    await page.locator('[data-action=save-line]').click(); const add10 = await code('[data-alert=save]'); await ready();
    let s10 = await snap();
    await step('item-two-milks', {page:P.item, state:'error', control:'Whole milk as well → Add to cart',
      description:'Error: a second milk is refused with invalid_build, by the price read and by Add to cart; the cart is unchanged',
      checks:[['The build read shows invalid_build with the App’s message', (await code('[data-alert=build]')) === 'invalid_build' && two.status === 'invalid_build' && (await message('[data-alert=build]')) === two.message],
        ['Add to cart is refused with invalid_build', add10 === 'invalid_build'],
        ['MCP state: cart and version unchanged', same(s10.data.cart, s.data.cart) && same(s10.version, s.version)]]});

    await page.locator('[data-option=opt-milk-whole]').click(); await ready();
    await page.locator('[data-field=label]').fill('Ruth · dairy-free');
    await page.locator('[data-field=for_name]').fill('Ruth');
    await event('evt-cap-103', wall('07:43'), 'store.availability_changed', {store_id:'st-foothill', item_id:'itm-muffin', available:false});
    const v11 = (await snap()).version;
    await page.locator('[data-action=save-line]').click(); const stale11 = await code('[data-alert=save]'); await ready();
    s = await snap();
    await step('item-form-conflict', {page:P.item, state:'error', control:'Add to cart after Infra event evt-cap-103',
      description:'An unrelated store event lands while the form is open (evt-cap-103): Add to cart shows the conflict instead of writing',
      checks:[['Page shows stale_version', stale11 === 'stale_version'],
        ['MCP state: no new cart line; the version is the event’s', s.data.cart.lines.length === s10.data.cart.lines.length && same(s.version, v11)],
        ['The open form kept its choices and label', (await page.locator('[data-field=label]').inputValue()) === 'Ruth · dairy-free' && (await attr('[data-option=opt-foam-oat]', 'aria-pressed')) === 'true']],
      records:{event_id:'evt-cap-103'}});

    await click('[data-action=refresh]');
    const seen = []; let dropped = null;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name === T + 'cart.add_line') {
        seen.push(body.arguments.request_id);
        if (!dropped) {dropped = body.arguments.request_id; await route.fetch(); return route.abort('failed');}
      }
      return route.continue();
    });
    expectLost = true;
    await page.locator('[data-action=save-line]').click(); const lost12 = await code('[data-alert=save]');
    const afterLost = await snap();
    await page.locator('[data-action=save-line]').click(); await ready();
    await page.unroute('**/api/call');
    expectLost = false;
    await page.reload(); await ready();
    s = await snap();
    const ruth = s.data.cart.lines.filter(l => l.label === 'Ruth · dairy-free'), added = s.data.cart.history.filter(h => h.action === 'line_added' && h.acted_by.request_id === dropped);
    await step('item-added-with-label', {page:P.item, state:'result', control:'Refresh → Add to cart (first response lost) → Add to cart again → reload',
      description:'After Refresh the form saves on the fresh version. The first response is lost; the unchanged form retries with the same request ID and the line is added once, with its label',
      checks:[['The lost response was reported on the page, and the first request had committed', lost12 === 'request_failed' && afterLost.data.cart.lines.some(l => l.label === 'Ruth · dairy-free')],
        ['The retry reused the request ID', seen.length === 2 && seen[0] === seen[1]],
        ['MCP state: exactly one line with the label, oat milk and oat cold foam, for Ruth; one history entry for the request', ruth.length === 1 &&
          same(ruth[0].options.map(o => o.option_id), ['opt-milk-oat', 'opt-foam-oat']) && ruth[0].for_name === 'Ruth' && added.length === 1 && added[0].acted_by.via === 'tool'],
        ['After a reload the cart page shows the stored line at the persisted version', (await cartIds()).includes(ruth[0] && ruth[0].line_id) && (await pageVersion()) === vstr(s.version)]],
      records:{request_id:dropped, line_id:ruth[0] && ruth[0].line_id}});

    await openMenuItem('itm-latte');
    await expand('shot');
    for (let i = 0; i < 4; i++) {await page.locator('[data-step=opt-shot-extra] [data-action=more]').click(); await ready();}
    const shots4 = await ask('menu.item.get', {id:'itm-latte', size:'M', options:[{option_id:'opt-shot-extra', qty:4}], removed:[], qty:1, store_id:'st-larch'});
    await step('item-too-many-shots', {page:P.item, state:'error', control:'Latte → Extra espresso shot × 4',
      description:'Error: a fourth extra shot is over the option’s limit; the price read answers invalid_build',
      checks:[['Page shows invalid_build with menu.item.get’s message', (await code('[data-alert=build]')) === 'invalid_build' && shots4.status === 'invalid_build' && (await message('[data-alert=build]')) === shots4.message],
        ['The stepper shows the requested 4 shots (the page does not clamp)', (await attr('[data-step=opt-shot-extra]', 'data-qty')) === '4']]});

    // =============================== Page 3: Cart and checkout ===============================
    await tab('Cart');
    await click('[data-action=toggle-saved]');
    await click('[data-saved-id=so-0003] [data-action=add-saved]');
    let cart = await read('cart.get', {store_id:'st-larch'});
    s = await snap();
    const so3 = (await read('saved.list')).saved.find(x => x.saved_id === 'so-0003'), so3Kept = so3.lines.filter(l => !l.unavailable).length;
    const addFrom = s.data.cart.history.filter(h => h.action === 'lines_added').at(-1);
    await step('cart-team-run', {page:P.cart, state:'start', control:'Add a saved order → Thursday team run',
      description:'The team run joins the cart: five labelled lines; the ended maple pecan latte is flagged out of season at Larch & 3rd',
      checks:[['Cart lines and flags equal cart.get {store_id: st-larch}', same(await cartIds(), cart.lines.map(l => l.line_id)) &&
          same(await attrs('[data-list=cart] > [data-line-id]', 'data-flags'), cart.lines.map(l => l.flags.join(' ')))],
        ['MCP state: cart.add_from added the saved order’s available lines and skipped the rest, as saved.list flags them', !!addFrom && addFrom.detail.source_id === 'so-0003' &&
          addFrom.detail.added.length === so3Kept && addFrom.detail.skipped.length === so3.lines.length - so3Kept && (await attr('[data-added]', 'data-added')) === String(so3Kept)],
        ['The maple pecan line is flagged out_of_season', cart.lines.some(l => l.item_id === 'itm-maple-pecan-latte' && l.flags.includes('out_of_season'))]]});

    const oldRuth = cart.lines.find(l => l.item_id === 'itm-chai-iced' && l.options.some(o => o.option_id === 'opt-foam-sweet'));
    await click('[data-line-id="' + oldRuth.line_id + '"] [data-action=remove-line]');
    cart = await read('cart.get', {store_id:'st-larch'});
    await step('cart-remove-old-usual', {page:P.cart, state:'action', control:'Remove (Ruth’s old usual with sweet cream foam)',
      description:'Ruth’s old usual from the saved run (sweet cream foam, contains milk) is removed; her dairy-free chai stays',
      checks:[['MCP state: the line is gone', !(await snap()).data.cart.lines.some(l => l.line_id === oldRuth.line_id)],
        ['Cart lines equal cart.get', same(await cartIds(), cart.lines.map(l => l.line_id))]], records:{line_id:oldRuth.line_id}});

    const maple = cart.lines.find(l => l.item_id === 'itm-maple-pecan-latte'), mapleIndex = cart.lines.indexOf(maple);
    await click('[data-line-id="' + maple.line_id + '"] [data-action=replace-line]');
    const banner = await attr('[data-replacing]', 'data-replacing');
    await openMenuItem('itm-gingerbread-oat-latte');
    await click('[data-action=save-line]');
    s = await snap();
    let line = s.data.cart.lines.find(l => l.line_id === maple.line_id);
    await step('cart-replace-seasonal', {page:P.cart, state:'action', control:'Replace → Espresso drinks → Gingerbread Oat Latte → Replace item ' + (mapleIndex + 1),
      description:'Maren’s ended seasonal drink is replaced in place by the holiday gingerbread oat latte: same line ID, position and label',
      checks:[['The menu showed which line was being replaced', banner === maple.line_id],
        ['MCP state: same line ID and position, new item, Medium, label kept', !!line && s.data.cart.lines.indexOf(line) === mapleIndex && line.item_id === 'itm-gingerbread-oat-latte' &&
          line.size === 'M' && line.label === maple.label],
        ['The cart page shows the new item on that line', (await attr('[data-line-id="' + maple.line_id + '"]', 'data-item-id')) === 'itm-gingerbread-oat-latte']],
      records:{line_id:maple.line_id}});

    await openMenuItem('itm-drip');
    await page.locator('[data-field=label]').fill('Front desk');
    await click('[data-action=save-line]');
    await page.reload(); await ready();
    cart = await read('cart.get', {store_id:'st-larch'});
    s = await snap();
    const drip = s.data.cart.lines.find(l => l.item_id === 'itm-drip' && l.label === 'Front desk');
    await step('cart-reload', {page:P.cart, state:'result', control:'Menu → Drip Coffee, label “Front desk” → Add to cart → reload',
      description:'A medium drip for the front desk is added with its label; after a reload the cart shows the persisted lines',
      checks:[['MCP state: the drip line with its label', !!drip && drip.size === 'M'],
        ['After reload the cart lines equal cart.get', same(await cartIds(), cart.lines.map(l => l.line_id)) && cart.lines.length === s.data.cart.lines.length],
        ['Page version equals the persisted version', (await pageVersion()) === vstr(s.version)]], records:{line_id:drip && drip.line_id}});

    // =============================== Page 5: Rewards and offers (morning, before the run) ===============================
    await tab('Rewards');
    let rw = await read('rewards.get'), offers = await read('offers.list');
    const offerRows = () => page.locator('[data-offer-id]').evaluateAll(ns => ns.map(n => n.dataset.offerId + ':' + n.dataset.offerState).sort());
    const currentOffers = l => l.offers.filter(o => ['available', 'activated'].includes(o.offer_state)).map(o => o.offer_id + ':' + o.offer_state).sort();
    const expiryRows = () => page.locator('[data-list=expiring] [data-expires-at]').evaluateAll(ns => ns.map(n => n.dataset.expiresAt + '=' + n.dataset.points));
    const firstExpiry = rw.expiring[0];
    await step('rewards-points', {page:P.rewards, state:'start', control:'Rewards tab',
      description:'Rewards before the run: the balance, points grouped by expiry month (212 expiring Thu, Dec 31), the four reward tiers, the birthday window (Dec 9-11), the replacement credit and the current offers',
      checks:[['Balance and the points of each expiry date equal rewards.get, soonest first', (await attr('[data-balance]', 'data-balance')) === String(rw.balance) &&
          same(await expiryRows(), rw.expiring.map(g => g.expires_at + '=' + g.points)) && (await attr('[data-next-expiry]', 'data-next-expiry')) === firstExpiry.expires_at],
        ['Tiers and whether each is affordable equal rewards.get', same(await page.locator('[data-list=tiers] [data-tier]').evaluateAll(ns => ns.map(n => n.dataset.tier + ':' + n.dataset.affordable)),
          rw.tiers.map(t => t.tier + ':' + t.affordable))],
        ['Birthday window and status equal rewards.get', (await attr('[data-birthday-status]', 'data-birthday-status')) === rw.birthday.birthday_status &&
          (await attr('[data-birthday-status]', 'data-window-from')) === rw.birthday.window_from && (await attr('[data-birthday-status]', 'data-window-until')) === rw.birthday.window_until],
        ['Replacement credits equal rewards.get', same(await attrs('[data-list=credits] [data-credit-id]', 'data-credit-id'), rw.credits.map(c => c.credit_id))],
        ['Current offers equal offers.list (available and activated; ended or used-up ones behind a link)', same(await offerRows(), currentOffers(offers)) &&
          (await page.locator('[data-action=toggle-past-offers]').count()) === (offers.offers.length > currentOffers(offers).length ? 1 : 0)]],
      records:{balance:rw.balance, next_expiry:firstExpiry}, viewport:'[data-list=expiring]'});

    await click('[data-action=toggle-past-offers]');
    s = await snap();
    await page.locator('[data-offer-id=of-0080] [data-action=activate-offer]').click(); const offerEnded = await code('[data-offer-id=of-0080] [data-alert=offer]'); await ready();
    const probeEnded = await refusal('offers.activate', {id:'of-0080'});
    await step('rewards-offer-expired', {page:P.rewards, state:'error', control:'Show ended or used-up offers → Activate (the June bonus offer)',
      description:'Error: the June bonus offer ended on June 30; activating it is refused with offer_expired and nothing changes',
      checks:[['Every offer is listed with the state offers.list gives', same(await offerRows(), offers.offers.map(o => o.offer_id + ':' + o.offer_state).sort())],
        ['Page shows offer_expired with offers.activate’s message', offerEnded === 'offer_expired' && probeEnded.status === 'offer_expired' &&
          (await message('[data-offer-id=of-0080] [data-alert=offer]')) === probeEnded.message],
        ['MCP state: not activated, version unchanged', (await snap()).data.offers.find(o => o.offer_id === 'of-0080').activated_at === null && probeEnded.unchanged && same((await snap()).version, s.version)]],
      viewport:'[data-offer-id=of-0080]'});

    const listedBefore = await page.locator('[data-offer-id=of-0088]').count();
    await applyEvent(EX['evt-5107']);
    const listedStill = await page.locator('[data-offer-id=of-0088]').count();
    await click('[data-action=refresh]');
    const listedAfter = await page.locator('[data-offer-id=of-0088]').count();
    await page.goto(host.url + '/#page=offers&id=of-0088'); await ready();
    await page.reload(); await ready();
    offers = await read('offers.list'); s = await snap();
    const issued = offers.offers.find(o => o.offer_id === 'of-0088');
    await step('rewards-offer-issued', {page:P.rewards, state:'intermediate', control:'Infra event evt-5107 → Refresh → deep link /#page=offers&id=of-0088 → reload',
      description:'The program issues a drip deal at 8:00 AM (the proposal’s evt-5107, over Infra): after Refresh it is listed to activate; its notice link (route offers) opens it selected, and a reload shows the persisted state',
      checks:[['Before Refresh the open page did not list it; after Refresh it did', listedBefore === 0 && listedStill === 0 && listedAfter === 1],
        ['The link selects of-0088, listed with offers.list’s state (available) and its one-a-day limit', (await attr('[data-offer-id][data-selected=true]', 'data-offer-id')) === 'of-0088' &&
          (await attr('[data-offer-id=of-0088]', 'data-offer-state')) === issued.offer_state && issued.offer_state === 'available' && issued.per_day_limit === 1],
        ['The URL keeps the route and the offer (#page=offers&id=of-0088) through the reload, at the persisted version', (await page.evaluate(() => location.hash)) === '#page=offers&id=of-0088' && (await pageVersion()) === vstr(s.version)],
        ['MCP state: the offer’s history carries the program’s event', s.data.offers.find(o => o.offer_id === 'of-0088').history.some(h => h.acted_by.via === 'event' && h.acted_by.event_id === 'evt-5107')]],
      records:{event_id:'evt-5107', offer_id:'of-0088'}, viewport:'[data-offer-id=of-0088]'});

    // =============================== Page 6: Gift cards and payment (morning) ===============================
    await tab('Cards');
    let gl = await read('gift_cards.list'), acct = (await read('account.get')).account;
    const gcGet = await read('gift_cards.get', {id:'gc-0002', limit:10});
    const cardRows = () => page.locator('[data-list=cards] [data-card-id]').evaluateAll(ns => ns.map(n => n.dataset.cardId + ':' + n.dataset.cardStatus + ':' + n.dataset.balanceCents));
    const expCards = l => [...l.cards.filter(c => c.card_status === 'active'), ...l.cards.filter(c => c.card_status !== 'active')].map(c => c.gift_card_id + ':' + c.card_status + ':' + c.balance_cents);
    const txnIds = () => attrs('[data-list=txns] [data-txn-id]', 'data-txn-id');
    await step('cards-start', {page:P.cards, state:'start', control:'Cards tab',
      description:'Gift cards and payment: masked cards with nickname, last four, label and balance (My card with auto-reload, the used-up eGift card, the card lost in 2025), My card’s latest activity and the stored debit card',
      checks:[['Cards, status and balances equal gift_cards.list (active first)', same(await cardRows(), expCards(gl))],
        ['Only last fours are shown: no run of 8 or more digits on the page', !/\d{8,}/.test(await page.locator('.detail').innerText())],
        ['My card is selected and its activity equals gift_cards.get, newest first', (await attr('[data-card-detail]', 'data-card-detail')) === 'gc-0002' && same(await txnIds(), gcGet.transactions.map(t => t.txn_id))],
        ['The stored card shows as account.get returns it', (await attr('[data-stored-card]', 'data-card-state')) === acct.stored_card.card_state && (await text('[data-stored-card]')).includes(acct.stored_card.last4)],
        ['No eGift is pending yet', gl.egifts.every(e => e.egift_status !== 'pending') && (await page.locator('[data-egift-status=pending]').count()) === 0]],
      viewport:'[data-list=cards]'});

    const pendingBefore = await page.locator('[data-egift-id=eg-0003]').count();
    await applyEvent(EX['evt-5110']);
    const pendingStill = await page.locator('[data-egift-id=eg-0003]').count();
    await click('[data-action=refresh]');
    const pendingAfter = await page.locator('[data-egift-id=eg-0003][data-egift-status=pending]').count();
    await page.goto(host.url + '/#page=gift_cards&id=eg-0003'); await ready();
    await page.reload(); await ready();
    gl = await read('gift_cards.list'); s = await snap();
    const eg3 = gl.egifts.find(e => e.egift_id === 'eg-0003');
    await step('cards-egift-received', {page:P.cards, state:'intermediate', control:'Infra event evt-5110 → Refresh → deep link /#page=gift_cards&id=eg-0003 → reload',
      description:'Elise’s $75 eGift arrives at 8:05 AM (the proposal’s evt-5110, over Infra): after Refresh it is listed as new with her message; its notice link (route gift_cards) opens it selected, and a reload shows the persisted state',
      checks:[['Before Refresh the open page did not list it; after Refresh it was pending', pendingBefore === 0 && pendingStill === 0 && pendingAfter === 1],
        ['The link selects eg-0003, pending, with gift_cards.list’s amount', (await attr('[data-egift-id][data-selected=true]', 'data-egift-id')) === 'eg-0003' &&
          (await attr('[data-egift-id=eg-0003]', 'data-egift-status')) === eg3.egift_status && (await attr('[data-egift-id=eg-0003]', 'data-amount-cents')) === String(eg3.amount_cents)],
        ['The URL keeps the route and the eGift (#page=gift_cards&id=eg-0003) through the reload, at the persisted version', (await page.evaluate(() => location.hash)) === '#page=gift_cards&id=eg-0003' && (await pageVersion()) === vstr(s.version)]],
      records:{event_id:'evt-5110', egift_id:'eg-0003'}, viewport:'[data-egift-id=eg-0003]'});

    const myCardBefore = s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002');
    await click('[data-egift-id=eg-0003] [data-action=add-egift-new]');
    s = await snap();
    const teamCard = s.data.gift_cards.find(c => c.origin.kind === 'egift' && c.origin.ref === 'eg-0003'), team = teamCard && teamCard.gift_card_id;
    const eg3Record = s.data.egifts.find(e => e.egift_id === 'eg-0003');
    await step('cards-egift-new-card', {page:P.cards, state:'action', control:'Add as a new card',
      description:'Elise’s eGift becomes a card of its own, kept apart from Maren’s card, and the page selects it',
      checks:[['MCP state: eg-0003 added as a new card holding its amount, by this page’s request', !!teamCard && eg3Record.status === 'added' && eg3Record.added_to === team &&
          teamCard.balance_cents === eg3Record.amount_cents && eg3Record.history.some(h => h.action === 'added' && h.acted_by.via === 'tool')],
        ['The page selects the new card with the App’s balance', (await attr('[data-list=cards] [aria-pressed=true]', 'data-card-id')) === team &&
          (await attr('[data-card-id="' + team + '"]', 'data-balance-cents')) === String(teamCard.balance_cents)],
        ['MCP state: My card unchanged', same(s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002'), myCardBefore)]],
      records:{egift_id:'eg-0003', gift_card_id:team}});

    await click('[data-action=open-edit-card]');
    await page.locator('[data-field=card-nickname]').fill('Team coffee');
    await page.locator('[data-field=card-label]').fill('Team coffee - from Elise');
    await click('[data-action=save-card]');
    await page.reload(); await ready();
    s = await snap();
    const teamLabelled = s.data.gift_cards.find(c => c.gift_card_id === team), labelEntry = teamLabelled.history.filter(h => h.action === 'updated').at(-1);
    await step('cards-label', {page:P.cards, state:'result', control:'Rename → “Team coffee”, “Team coffee - from Elise” → Save → reload',
      description:'The new card is named and labelled as the team card; a reload shows the persisted nickname and label',
      checks:[['MCP state: nickname and label saved by this page’s request', teamLabelled.nickname === 'Team coffee' && teamLabelled.label === 'Team coffee - from Elise' && !!labelEntry && labelEntry.acted_by.via === 'tool'],
        ['After the reload the selected card shows them', (await attr('[data-list=cards] [aria-pressed=true]', 'data-card-id')) === team &&
          (await text('[data-card-id="' + team + '"]')).includes('Team coffee - from Elise') && (await text('[data-card-detail] h2')).startsWith('Team coffee')],
        ['Page version equals the persisted version', (await pageVersion()) === vstr(s.version)]],
      records:{gift_card_id:team}, viewport:'[data-card-detail]'});
    await tab('Cart');
    await page.locator('[data-field=mode] button[data-value=curbside]').click(); await ready();
    await page.locator('[data-field=timing] button[data-value=scheduled]').click(); await ready();
    await page.locator('input[data-field=time]').fill('09:40'); await ready();
    await page.locator('[data-tender=gc-0002] input').check(); await ready();
    await page.locator('select[data-field=discount][data-line-id="' + maple.line_id + '"]').selectOption('reward:300'); await ready();
    await click('[data-action=preview]');
    const base = {store_id:'st-larch', mode:'curbside', timing:{kind:'scheduled', window_start:wall('09:40')}, rewards:[{line_id:maple.line_id, tier:300}]};
    let args = {...base, tender:{kind:'gift_card', gift_card_id:'gc-0002'}}, pv = await read('checkout.preview', args);
    s = await snap();
    await page.locator('[data-action=place]').click(); const place18 = await code('[data-alert=place]'); await ready();
    let s18 = await snap();
    await step('checkout-insufficient-balance', {page:P.cart, state:'error', control:'Curbside · Scheduled 9:40 AM · My card •••• 6510 · 300 points on item ' + (mapleIndex + 1) + ' → Review total → Place order',
      description:'Error: Maren’s own card holds $18.40, less than the run; the preview lists insufficient_balance and Place is refused with it',
      checks:[['Preview figures and token equal checkout.preview with the same inputs', quoteMatches(await quoteData(), pv)],
        ['Issues equal the preview’s: insufficient_balance', same(await issues(), issuesOf(pv)) && pv.issues.some(i => i.code === 'insufficient_balance')],
        ['Place is refused with insufficient_balance', place18 === 'insufficient_balance'],
        ['MCP state: no order and the version unchanged', s18.data.orders.length === s.data.orders.length && same(s18.version, s.version)]],
      records:{events:['evt-5107', 'evt-5110'], team_card:team}});

    await page.locator('[data-tender="' + team + '"] input').check(); await ready();
    await page.locator('select[data-field=offer]').selectOption('of-0088'); await ready();
    await click('[data-action=preview]');
    args = {...base, tender:{kind:'gift_card', gift_card_id:team}, offers:[{offer_id:'of-0088'}]}; pv = await read('checkout.preview', args);
    s = await snap();
    await page.locator('[data-action=place]').click(); const place19 = await code('[data-alert=place]'); await ready();
    s18 = await snap();
    await step('checkout-offer-not-activated', {page:P.cart, state:'error', control:'Team coffee card · Offer “Medium Drip Coffee for $1.50” → Review total → Place order',
      description:'Error: the new drip offer (of-0088, issued at 8:00 AM) is not activated yet; the preview lists offer_not_activated and Place is refused',
      checks:[['Issues equal checkout.preview’s: offer_not_activated', same(await issues(), issuesOf(pv)) && pv.issues[0] && pv.issues[0].code === 'offer_not_activated'],
        ['Place is refused with offer_not_activated', place19 === 'offer_not_activated'],
        ['MCP state: no order and the version unchanged', s18.data.orders.length === s.data.orders.length && same(s18.version, s.version)]]});

    await click('[data-action=activate-offer]');
    await click('[data-action=preview]');
    pv = await read('checkout.preview', args);
    s = await snap();
    const of88 = s.data.offers.find(o => o.offer_id === 'of-0088'), tcard = (await read('gift_cards.get', {id:team})).card;
    const byExpiry = [];
    for (const l of pv.quote.points.lots) {
      const k = new Intl.DateTimeFormat('en-CA', {timeZone:zone}).format(new Date(l.expires_at)), g = byExpiry.find(x => x.k === k);
      if (g) g.points += l.points; else byExpiry.push({k, points:l.points, at:l.expires_at});
    }
    const usedParts = byExpiry.map(g => g.points + ' expiring ' + new Intl.DateTimeFormat('en-US', {timeZone:zone, weekday:'short', month:'short', day:'numeric'}).format(new Date(g.at)));
    const usedByExpiry = usedParts.join('; '), usedSentence = usedParts.length < 2 ? usedParts.join('') : usedParts.slice(0, -1).join('; ') + ' and ' + usedParts[usedParts.length - 1];
    const clockOf = iso => new Intl.DateTimeFormat('en-US', {timeZone:zone, hour:'numeric', minute:'2-digit'}).format(new Date(iso)).replace(/[\u202f\u00a0]/g, ' ');
    await step('checkout-preview', {page:P.cart, state:'intermediate', control:'Activate this offer → Review total',
      description:'Activated: the review shows the 300-point reward and the $1.50 drip on their items, the totals, the team card’s balance before and after, one sentence for the points used by expiry date (212 expiring Thu, Dec 31 and 88 expiring Sun, Jan 31) and earned, and when it is ready with the change deadline; Place order shows the total',
      checks:[['MCP state: of-0088 activated by this page’s request', !!of88.activated_at && of88.history.some(h => h.action === 'activated' && h.acted_by.via === 'tool')],
        ['Preview figures, points and token equal checkout.preview; ok', quoteMatches(await quoteData(), pv) && pv.ok === true],
        ['Points used are grouped by the expiry dates of checkout.preview’s lots, in one sentence: 212 expiring Thu, Dec 31 and 88 expiring Sun, Jan 31',
          (await text('[data-quote] [data-points-note]')).includes('This order uses ' + pv.quote.points.redeem + ' points: ' + usedSentence + '.') && usedByExpiry === '212 expiring Thu, Dec 31; 88 expiring Sun, Jan 31'],
        ['Card balance before and after come from the App, in the payment sentence', pv.quote.tender.balance_before_cents === tcard.balance_cents &&
          (await text('[data-quote] [data-pay-note]')).includes('$' + (pv.quote.tender.balance_before_cents / 100).toFixed(2) + ' now, $' + (pv.quote.tender.balance_after_cents / 100).toFixed(2) + ' after this order')],
        ['Kitchen release and change deadline on the page equal the preview’s, and the sentence names the deadline', (await attr('[data-quote]', 'data-release-at')) === pv.quote.release_at &&
          (await attr('[data-quote]', 'data-modify-until')) === pv.quote.modify_until && !!pv.quote.release_at &&
          (await text('[data-quote] [data-timing-note]')).includes('you can change or cancel until ' + clockOf(pv.quote.modify_until))],
        ['Place order shows the total of the review', (await text('[data-action=place]')) === 'Place order · $' + (pv.quote.totals.total_cents / 100).toFixed(2)]],
      records:{quote_token:pv.quote_token}, viewport:'[data-quote] [data-total=total]'});

    const reviewed = pv;
    await event('evt-cap-104', wall('08:10'), 'store.availability_changed', {store_id:'st-larch', item_id:'itm-mocha', available:false});
    s = await snap();
    await page.locator('[data-action=place]').click(); const place21 = await code('[data-alert=place]'); await ready();
    s18 = await snap();
    await step('checkout-conflict', {page:P.cart, state:'error', control:'Place order after Infra event evt-cap-104',
      description:'The mocha sells out at Larch & 3rd while the checkout is open (evt-cap-104): Place shows the conflict instead of writing',
      checks:[['Page shows stale_version', place21 === 'stale_version'],
        ['MCP state: no order; the version is the event’s', s18.data.orders.length === s.data.orders.length && same(s18.version, s.version)]], records:{event_id:'evt-cap-104'}});

    await click('[data-action=refresh]');
    const kept = await quoteData();
    await page.locator('[data-action=place]').click(); const place22 = await code('[data-alert=place]'); await ready();
    const probe = await refusal('orders.place', {...args, quote_token:reviewed.quote_token});
    cart = await read('cart.get', {store_id:'st-larch', pickup_at:wall('09:40')});
    s18 = await snap();
    await step('checkout-quote-changed', {page:P.cart, state:'error', control:'Refresh → Place order (the reviewed quote)',
      description:'Error: after Refresh the page keeps the quote Maren reviewed; placing it is refused with quote_changed and the current figures',
      checks:[['The reviewed quote stayed on the page, marked as older than the refresh', kept.quote === reviewed.quote_token && (await page.locator('[data-preview-stale]').count()) === 1],
        ['Page shows quote_changed with orders.place’s message', place22 === 'quote_changed' && probe.status === 'quote_changed' && (await message('[data-alert=place]')) === probe.message],
        ['The mocha line is flagged sold out in the cart, as cart.get says', same(await attrs('[data-list=cart] > [data-line-id]', 'data-flags'), cart.lines.map(l => l.flags.join(' '))) &&
          cart.lines.some(l => l.item_id === 'itm-mocha' && l.flags.includes('sold_out'))],
        ['MCP state: no order and the version unchanged', s18.data.orders.length === s.data.orders.length && probe.unchanged]]});

    await click('[data-action=preview]');
    pv = await read('checkout.preview', args);
    const mocha = cart.lines.find(l => l.item_id === 'itm-mocha');
    await step('checkout-sold-out', {page:P.cart, state:'intermediate', control:'Update total',
      description:'The total is checked again: the App now flags Dana’s mocha as sold out at Larch & 3rd',
      checks:[['Issues equal checkout.preview’s, with sold_out on the mocha line', same(await issues(), issuesOf(pv)) && pv.issues.some(i => i.code === 'sold_out' && i.line_id === mocha.line_id)],
        ['Preview figures equal checkout.preview', quoteMatches(await quoteData(), pv)]]});

    await click('[data-line-id="' + mocha.line_id + '"] [data-action=replace-line]');
    await openCategory(categoryOf('itm-mocha'));
    const mochaMarked = await attr('[data-list=menu] [data-item-id=itm-mocha]', 'data-availability');
    await click('[data-list=menu] [data-item-id=itm-latte]');
    await click('[data-action=save-line]');
    s = await snap(); line = s.data.cart.lines.find(l => l.line_id === mocha.line_id);
    await step('cart-replace-sold-out', {page:P.cart, state:'action', control:'Replace (Dana’s mocha) → Latte → Replace item ' + (s.data.cart.lines.findIndex(l => l.line_id === mocha.line_id) + 1),
      description:'Dana’s mocha is replaced by a latte on the same line; the menu marked the mocha sold out',
      checks:[['The menu marked the mocha sold out', mochaMarked === 'sold_out'],
        ['MCP state: same line, latte Medium, Dana’s label kept', !!line && line.item_id === 'itm-latte' && line.size === 'M' && line.label === mocha.label]]});

    await click('[data-action=preview]');
    pv = await read('checkout.preview', args);
    const previewOk = quoteMatches(await quoteData(), pv) && pv.ok;
    const before25 = await snap();
    await click('[data-action=place]');
    await flush();
    const listed = (await read('orders.list', {limit:1})).orders[0], orderId = listed.order_id;
    s = await snap();
    let ord = s.data.orders.find(o => o.order_id === orderId);
    const placedEntry = ord && ord.history.find(h => h.action === 'placed');
    await step('checkout-placed', {page:P.order, state:'result', control:'Review total → Place order',
      description:'Placed on the team card for 9:40-9:45 AM curbside: the page moves to Order status for the new order',
      checks:[['The last preview equalled checkout.preview and was ok', previewOk],
        ['MCP state: one new order with the previewed total, the team card, the 300-point reward and the offer', s.data.orders.length === before25.data.orders.length + 1 &&
          ord.totals.total_cents === pv.quote.totals.total_cents && ord.tender.gift_card_id === team && ord.offer && ord.offer.offer_id === 'of-0088' &&
          ord.lines.some(l => l.discount && l.discount.kind === 'reward' && l.discount.ref === '300')],
        ['MCP state: the cart is empty and the order was placed by this page’s request', s.data.cart.lines.length === 0 && placedEntry && placedEntry.acted_by.via === 'tool' &&
          calls.some(c => c.tool === 'orders.place' && c.request_id === placedEntry.acted_by.request_id && c.status === 'committed')],
        ['Order status shows the new order', (await attr('[data-order-id]', 'data-order-id')) === orderId]],
      records:{order_id:orderId}});

    // =============================== Page 4: Order status ===============================
    await tab('Menu'); await tab('Orders');
    let og = (await read('orders.get', {id:orderId})).order;
    await step('order-status', {page:P.order, state:'start', control:'Menu tab → Orders tab',
      description:'Back on the Orders tab, Order status of the new order: the status hero with the pickup code and the tracker, ready around 9:40 AM with the change deadline (modify_until) in one sentence, the store card, the items with their pictures, the totals and the updates',
      checks:[['Status, window, change deadline and pickup code equal orders.get', (await attr('[data-order-id]', 'data-order-status')) === og.order_status &&
          (await attr('[data-order-id]', 'data-window-start')) === og.timing.window_start && (await attr('[data-order-id]', 'data-modify-until')) === og.modify_until &&
          (await attr('[data-order-id]', 'data-pickup-code')) === og.pickup_code],
        ['Timeline entries equal orders.get', same(await attrs('[data-list=timeline] [data-kind]', 'data-kind'), og.timeline.map(e => e.kind))],
        ['Page version equals the persisted version', (await pageVersion()) === vstr((await snap()).version)],
        ['The Orders tab opens the order just placed, without the placing message', (await attr('[data-order-id]', 'data-order-id')) === orderId && (await page.locator('[data-flash]').count()) === 0]],
      viewport:'[data-order-id] .mo-progress'});

    const luis = og.lines.find(l => l.label === 'Luis');
    await click('[data-action=open-change]');
    await page.locator('input[data-field=change-time]').fill('09:50');
    await page.locator('[data-group=change-lines] [data-line-id="' + luis.line_id + '"] input[data-field=line-label]').fill('Luis · no sugar');
    await event('evt-cap-105', wall('08:15'), 'order.progress', {order_id:orderId, kind:'accepted'});
    s = await snap();
    await page.locator('[data-action=save-change]').click(); const change27 = await code('[data-alert=change]'); await ready();
    let s27 = await snap(); ord = s27.data.orders.find(o => o.order_id === orderId);
    await step('order-change-conflict', {page:P.order, state:'error', control:'Change order → window 9:50 AM, Luis’s label → Save changes after Infra event evt-cap-105',
      description:'The store accepts the order (evt-cap-105) while the change form is open: Save shows the conflict; window and labels stay as they were',
      checks:[['Page shows stale_version', change27 === 'stale_version'],
        ['MCP state: window and label unchanged, order accepted by the event, version unchanged', ord.timing.window_start === og.timing.window_start &&
          ord.lines.find(l => l.line_id === luis.line_id).label === luis.label && ord.status === 'accepted' && same(s27.version, s.version)]],
      records:{event_id:'evt-cap-105'}});

    await click('[data-action=refresh]');
    const acceptedShown = (await attrs('[data-list=timeline] [data-kind]', 'data-event-id')).includes('evt-cap-105');
    await click('[data-action=save-change]');
    og = (await read('orders.get', {id:orderId})).order; s = await snap(); ord = s.data.orders.find(o => o.order_id === orderId);
    const changed = ord.history.find(h => h.action === 'changed'), lead = (await read('stores.get', {id:'st-larch'})).store.lead_min;
    await step('order-window-changed', {page:P.order, state:'result', control:'Refresh → Save changes (the form kept its values)',
      description:'After Refresh the timeline shows the store’s acceptance; the kept form moves the window to 9:50-9:55 AM (change deadline 9:42) and relabels Luis’s tea',
      checks:[['After Refresh the timeline showed the event entry evt-cap-105', acceptedShown],
        ['MCP state: window 9:50 AM, kitchen release at the window minus the store’s lead time, Luis’s new label, changed by this page’s request', Date.parse(ord.timing.window_start) === Date.parse(wall('09:50')) &&
          Date.parse(ord.release_at) === Date.parse(ord.timing.window_start) - lead * 60000 && ord.lines.find(l => l.line_id === luis.line_id).label === 'Luis · no sugar' && changed && changed.acted_by.via === 'tool'],
        ['Window and change deadline on the page equal orders.get', (await attr('[data-order-id]', 'data-window-start')) === og.timing.window_start &&
          (await attr('[data-order-id]', 'data-modify-until')) === og.modify_until]]});

    await tab('Menu');
    await page.goto(host.url + '/#page=order&id=' + orderId); await ready();
    await page.reload(); await ready();
    // A direct visit: a new tab of the same browser session (the Host's cookie, no page state) opens the same link.
    const fresh = await context.newPage(); watch(fresh);
    await fresh.goto(host.url + '/#page=order&id=' + orderId);
    await fresh.waitForFunction(() => {const p = document.querySelector('.detail .mo-page'); return !!p && p.dataset.state === 'ready' && !!document.querySelector('[data-order-id]');});
    const direct = [await fresh.locator('[data-order-id]').first().getAttribute('data-order-id'), await fresh.locator('[data-order-id]').first().getAttribute('data-window-start'), await fresh.evaluate(() => location.hash)];
    await fresh.close();
    await step('order-deep-link-reload', {page:P.order, state:'result', control:'Menu → deep link /#page=order&id=' + orderId + ' → reload; the same link in a new tab',
      description:'The deep link (route order, the publisher’s notice route) opens this order from another page; a reload, and the same link opened in a new tab, show the persisted window',
      checks:[['The selected order and window equal the persisted record', (await attr('[data-order-id]', 'data-order-id')) === orderId &&
          Date.parse(await attr('[data-order-id]', 'data-window-start')) === Date.parse(ord.timing.window_start)],
        ['The URL keeps the route and the order through the reload', (await page.evaluate(() => location.hash)) === '#page=order&id=' + orderId],
        ['A direct visit in a new tab opens the same order with the persisted window', direct[0] === orderId && Date.parse(direct[1]) === Date.parse(ord.timing.window_start) &&
          direct[2] === '#page=order&id=' + orderId]]});

    await advance(wall('09:43'));
    await page.reload(); await ready();
    og = (await read('orders.get', {id:orderId})).order; s = await snap();
    await click('[data-action=open-cancel]');
    await page.locator('[data-action=confirm-cancel]').click(); const cancel30 = await code('[data-alert=cancel]'); await ready();
    let s30 = await snap(); ord = s30.data.orders.find(o => o.order_id === orderId);
    await step('order-preparation-started', {page:P.order, state:'error', control:'Clock 9:43 AM (Infra) → reload → Cancel order',
      description:'Error: past the 9:42 kitchen release the order reads as preparing; a cancel is refused with preparation_started',
      checks:[['Status on the page equals orders.get (preparing by the time rule)', (await attr('[data-order-id]', 'data-order-status')) === og.order_status && og.order_status === 'preparing'],
        ['Page shows preparation_started', cancel30 === 'preparation_started'],
        ['MCP state: not cancelled, version unchanged', ord.cancellation === null && same(s30.version, s.version)]]});

    await advance(wall('09:46'));
    await page.reload(); await ready();
    await click('[data-action=open-check-in]');
    await page.locator('select[data-field=spot]').selectOption('3');
    await click('[data-action=confirm-check-in]');
    s = await snap(); ord = s.data.orders.find(o => o.order_id === orderId);
    const checkin = ord.history.find(h => h.action === 'checked_in');
    await step('order-curbside-check-in', {page:P.order, state:'action', control:'Clock 9:46 AM → reload → I’m here → Curbside, spot 3',
      description:'Curbside check-in with a spot: the arrival and spot 3 are recorded, as a tool call (the agent acted)',
      checks:[['MCP state: check-in curbside at spot 3', ord.check_in && ord.check_in.mode === 'curbside' && ord.check_in.spot === 3],
        ['History: checked_in by this page’s request (via tool)', checkin && checkin.acted_by.via === 'tool'],
        ['The page shows the spot', (await attr('[data-order-id]', 'data-spot')) === '3']]});

    await event('evt-cap-106', wall('09:48'), 'order.progress', {order_id:orderId, kind:'ready'});
    await click('[data-action=refresh]');
    og = (await read('orders.get', {id:orderId})).order;
    await step('order-ready', {page:P.order, state:'intermediate', control:'Refresh after Infra event evt-cap-106',
      description:'The store marks it ready (evt-cap-106): after Refresh, Ready with the hold time',
      checks:[['Status and hold time equal orders.get', (await attr('[data-order-id]', 'data-order-status')) === 'ready' && og.order_status === 'ready' &&
          (await attr('[data-order-id]', 'data-hold-until')) === og.hold_until],
        ['The timeline entry carries the event ID', (await attrs('[data-list=timeline] [data-kind=ready]', 'data-event-id')).includes('evt-cap-106')]], records:{event_id:'evt-cap-106'}});

    await event('evt-cap-107', wall('09:52'), 'order.progress', {order_id:orderId, kind:'picked_up'});
    await click('[data-action=refresh]');
    og = (await read('orders.get', {id:orderId})).order;
    await step('order-picked-up', {page:P.order, state:'result', control:'Refresh after Infra event evt-cap-107',
      description:'Picked up (evt-cap-107): the report window opens for 24 hours',
      checks:[['Status, pickup time and report window equal orders.get', (await attr('[data-order-id]', 'data-order-status')) === 'picked_up' &&
          (await attr('[data-order-id]', 'data-picked-up-at')) === og.picked_up_at && (await attr('[data-order-id]', 'data-report-until')) === og.report_window_until]],
      records:{event_id:'evt-cap-107'}});

    const sam = og.lines.find(l => l.label === 'Sam');
    await click('[data-action=open-report]');
    await page.locator('select[data-field=report-line]').selectOption(sam.line_id);
    await page.locator('textarea[data-field=report-note]').fill('Made with 2% milk instead of oat milk.');
    await click('[data-action=send-report]');
    s = await snap(); ord = s.data.orders.find(o => o.order_id === orderId);
    const rep = ord.reports.find(r => r.line_id === sam.line_id), samLine = ord.lines.find(l => l.line_id === sam.line_id);
    await step('order-report-wrong-milk', {page:P.order, state:'result', control:'Report a problem → Sam’s latte · Made wrong · Refund',
      description:'Sam’s oat-milk latte came with 2% milk: reported as made wrong for a refund of its paid amount and tax',
      checks:[['MCP state: the report and a refund of the line’s paid amount plus tax', rep && rep.issue === 'wrongly_made' && rep.resolution === 'refund' &&
          rep.refund_cents === sam.paid_cents + sam.tax_cents && samLine.refunded_cents === rep.refund_cents],
        ['The page lists the refund and the report', (await attrs('[data-list=reports] [data-report-id]', 'data-report-id')).includes(rep && rep.report_id) &&
          (await page.locator('[data-list=refunds] [data-refund-id]').count()) === ord.refunds.length]], records:{report_id:rep && rep.report_id, line_id:sam.line_id}});

    await click('[data-action=open-receipt]');
    await page.waitForFunction(() => document.querySelector('[data-receipt]')?.dataset.sha256);
    const receipt = await read('orders.receipt', {id:orderId});
    await step('order-receipt', {page:P.order, state:'result', control:'View receipt',
      description:'The receipt of the picked-up order with the refund, generated at read time; the page shows orders.receipt’s text on a paper receipt (without the internal order ID) and offers the App’s own file',
      checks:[['The receipt shows orders.receipt’s text line for line, without the line naming the internal order ID, and carries its SHA-256',
          (await page.locator('[data-receipt]').textContent()) === shownReceipt(receipt.text, orderId) && (await attr('[data-receipt]', 'data-sha256')) === receipt.file.sha256],
        ['Download receipt offers the App’s own file', (await text('[data-action=download-receipt]')) === 'Download receipt' && (await attr('[data-action=download-receipt]', 'data-filename')) === receipt.file.filename]],
      records:{filename:receipt.file.filename, sha256:receipt.file.sha256}});

    await advance(wall('16:10'));
    await page.reload(); await ready();
    await page.locator('select[data-field=order]').selectOption('ord-0418'); await ready();
    await click('[data-action=open-report]');
    await page.locator('select[data-field=report-line]').selectOption('ord-0418-2');
    s = await snap();
    await page.locator('[data-action=send-report]').click(); const rep35 = await code('[data-alert=report]'); await ready();
    const probe35 = await refusal('orders.report_issue', {id:'ord-0418', line_id:'ord-0418-2', issue:'wrongly_made', resolution:'refund'});
    const o418 = (await read('orders.get', {id:'ord-0418'})).order;
    await step('order-report-window-closed', {page:P.order, state:'error', control:'Clock 4:10 PM → Your orders: yesterday’s order at Larch & 3rd → Report a problem → item 2',
      description:'Error: yesterday’s order was picked up at 4:05 PM; 24 hours later a report is refused with report_window_closed',
      checks:[['Page shows report_window_closed with orders.report_issue’s message', rep35 === 'report_window_closed' && probe35.status === 'report_window_closed' &&
          (await message('[data-alert=report]')) === probe35.message],
        ['The page showed the window’s end from orders.get', (await attr('[data-order-id]', 'data-report-until')) === o418.report_window_until],
        ['MCP state: no report, version unchanged', o418.reports.length === 0 && probe35.unchanged && same((await snap()).version, s.version)]]});

    // =============================== Page 5 in the afternoon (read-only): the run in the points history ===============================
    await tab('Rewards');
    rw = await read('rewards.get'); offers = await read('offers.list');
    const ledger = await read('rewards.ledger', {limit:10});
    const runRedeemed = ledger.entries.filter(e => e.kind === 'redeemed' && e.ref === orderId), runEarned = ledger.entries.filter(e => ['earned', 'bonus'].includes(e.kind) && e.ref === orderId);
    await step('rewards-ledger', {page:P.rewards, state:'result', control:'Rewards tab (4:10 PM)',
      description:'After the run: nothing expires on Dec 31 any more; the points history lists the run’s 300 points taken from the Dec 31 and Jan 31 lots, and the points it earned',
      checks:[['Balance and points by expiry equal rewards.get; the morning’s first expiry date is gone', (await attr('[data-balance]', 'data-balance')) === String(rw.balance) &&
          same(await expiryRows(), rw.expiring.map(g => g.expires_at + '=' + g.points)) && !rw.expiring.some(g => g.expires_at === firstExpiry.expires_at)],
        ['History rows equal rewards.ledger (the 10 newest) with kind and points', same(await page.locator('[data-list=ledger] [data-entry-id]').evaluateAll(ns => ns.map(n => n.dataset.entryId + ':' + n.dataset.kind + ':' + n.dataset.points)),
          ledger.entries.map(e => e.entry_id + ':' + e.kind + ':' + e.points))],
        ['The run redeemed 300 points, soonest-expiring lots first, and earned points', runRedeemed.reduce((n, e) => n + e.points, 0) === -300 &&
          runRedeemed.some(e => e.lots.some(l => l.expires_at === firstExpiry.expires_at)) && runEarned.length > 0]],
      records:{order_id:orderId, entries:runRedeemed.concat(runEarned).map(e => e.entry_id)}, viewport:'[data-list=ledger]'});
    const usedDeal = offers.offers.find(o => o.offer_id === 'of-0088');
    await tab('Menu');
    await page.goto(host.url + '/#page=offers&id=of-0088'); await ready();
    await step('rewards-daily-deal-used', {page:P.rewards, state:'error', control:'Menu → the drip deal’s notice link /#page=offers&id=of-0088',
      description:'A daily deal used today: its notice link opens the drip deal selected, showing today’s use is taken (one a day), as offers.list reports; Use at checkout stays offered and the checkout refuses a second use (next steps)',
      checks:[['The link selects the drip deal on the Rewards tab', (await attr('[data-offer-id][data-selected=true]', 'data-offer-id')) === 'of-0088' && (await text('.sidebar nav button[aria-current=page]')).includes('Rewards')],
        ['The card shows uses today and uses left as offers.list reports them, today’s use taken', (await attr('[data-offer-id=of-0088]', 'data-uses-today')) === String(usedDeal.uses_today) &&
          usedDeal.uses_today >= usedDeal.per_day_limit && (await attr('[data-offer-id=of-0088]', 'data-daily-used')) === 'true' && (await attr('[data-offer-id=of-0088]', 'data-uses-left')) === String(usedDeal.uses_left)],
        ['Still activated, as offers.list says', usedDeal.offer_state === 'activated' && (await attr('[data-offer-id=of-0088]', 'data-offer-state')) === 'activated']],
      viewport:'[data-offer-id=of-0088]'});
    await click('[data-offer-id=of-0088] [data-action=use-offer]');

    // A second order the same afternoon: the daily offer again, then an on-arrival order whose check-in comes too late.
    await click('[data-action=choose-store]');
    await page.locator('[data-field=mode] button[data-value=on_arrival]').click(); await ready();
    await pickStore('st-foothill');
    await openMenuItem('itm-drip');
    await page.locator('[data-field=label]').fill('Maren');
    await click('[data-action=save-line]');
    await page.locator('[data-tender=stored_card] input').check(); await ready();
    await page.locator('select[data-field=offer]').selectOption('of-0088'); await ready();
    await click('[data-action=preview]');
    const args36 = {store_id:'st-foothill', mode:'drive_thru', timing:{kind:'on_arrival'}, tender:{kind:'stored_card'}, offers:[{offer_id:'of-0088'}]};
    pv = await read('checkout.preview', args36);
    s = await snap();
    await page.locator('[data-action=place]').click(); const place36 = await code('[data-alert=place]'); await ready();
    await step('checkout-daily-limit', {page:P.cart, state:'error', control:'On arrival · Foothill → Pick up here · Drive-thru · stored card · the drip offer → Review total → Place order',
      description:'Error: the drip deal allows one use a day and was used on this morning’s run; Place is refused with daily_limit_reached',
      checks:[['Pickup bar: Foothill, drive-thru, on arrival', await pickupBar('st-foothill', 'drive_thru', 'on_arrival')],
        ['Issues equal checkout.preview’s: daily_limit_reached', same(await issues(), issuesOf(pv)) && pv.issues.some(i => i.code === 'daily_limit_reached')],
        ['Place is refused with daily_limit_reached; no order, version unchanged', place36 === 'daily_limit_reached' && (await snap()).data.orders.length === s.data.orders.length && same((await snap()).version, s.version)]]});

    await page.locator('select[data-field=offer]').selectOption(''); await ready();
    await click('[data-action=preview]');
    const {offers:_dropped, ...args37} = args36;
    pv = await read('checkout.preview', args37);
    const previewOk37 = quoteMatches(await quoteData(), pv) && pv.ok;
    await click('[data-action=place]');
    const second = (await read('orders.list', {limit:1})).orders[0].order_id;
    og = (await read('orders.get', {id:second})).order;
    await step('checkout-on-arrival-placed', {page:P.order, state:'result', control:'No offer → Review total → Place order',
      description:'Without the offer the on-arrival order is placed; Order status shows the check-in deadline, 15 minutes before Foothill closes',
      checks:[['The preview equalled checkout.preview and was ok', previewOk37],
        ['The page shows the new on-arrival order and its check-in deadline from orders.get', (await attr('[data-order-id]', 'data-order-id')) === second && og.timing.kind === 'on_arrival' &&
          (await attr('[data-order-id]', 'data-check-in-by')) === og.check_in_by]], records:{order_id:second}});

    await advance(wall('20:50'));
    await page.reload(); await ready();
    s = await snap();
    await click('[data-action=open-check-in]');
    await page.locator('[data-action=confirm-check-in]').click(); const check38 = await code('[data-alert=checkin]'); await ready();
    ord = (await snap()).data.orders.find(o => o.order_id === second);
    await step('order-check-in-closed', {page:P.order, state:'error', control:'Clock 8:50 PM → reload → I’m here (drive-thru)',
      description:'Error: check-in closed at 8:45 PM, 15 minutes before Foothill closes; the late check-in is refused with check_in_closed',
      viewport:'[data-alert=checkin]',
      checks:[['Page shows check_in_closed', check38 === 'check_in_closed'],
        ['MCP state: no check-in, version unchanged', ord.check_in === null && same((await snap()).version, s.version)]]});

    // =============================== Page 7: Order history and saved orders (evening) ===============================
    const localDay = iso => {const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
      return p.year + '-' + p.month + '-' + p.day;};
    const histRows = () => page.locator('[data-list=history] [data-order-id]').evaluateAll(ns => ns.map(n => n.dataset.orderId + ':' + n.dataset.orderStatus));
    await page.goto(host.url + '/#page=history'); await ready();
    await page.goBack(); await ready();
    const backTo = [await page.evaluate(() => location.hash), await attr('[data-order-id]', 'data-order-id')];
    await page.goForward(); await ready();
    const backForward = backTo[0] === '#page=order&id=' + second && backTo[1] === second && (await page.evaluate(() => location.hash)) === '#page=history';
    let hist = await read('orders.list', {limit:20});
    await step('history-orders', {page:P.history, state:'start', control:'Deep link /#page=history → Back → Forward',
      description:'Order history (route history): orders newest first, grouped by the local date they were placed, with store, mode, status, lines and total; today’s orders on top',
      checks:[['Rows equal orders.list {limit: 20}: IDs, order and effective status', same(await histRows(), hist.orders.map(o => o.order_id + ':' + o.order_status))],
        ['Date headings are the local placement dates, newest first', same(await attrs('[data-list=history] [data-date]', 'data-date'), [...new Set(hist.orders.map(o => localDay(o.placed_at)))])],
        ['The list carries orders.list’s matched count', (await attr('[data-list=history]', 'data-matched')) === String(hist.matched)],
        ['Orders tab, history view; the URL names the route (#page=history)', (await text('.sidebar nav button[aria-current=page]')).includes('Orders') &&
          (await attr('[data-orders-view][aria-pressed=true]', 'data-orders-view')) === 'history' && (await page.evaluate(() => location.hash)) === '#page=history'],
        ['Back returns to the order the link was opened from, and Forward to the history', backForward]],
      viewport:'[data-list=history]'});

    await page.locator('select[data-field=history-store]').selectOption('st-foothill'); await ready();
    const histFoothill = await read('orders.list', {limit:20, store_id:'st-foothill'});
    const histHash = await page.evaluate(() => location.hash), histDirect = await directVisit(page.url(), '[data-list=history] [data-order-id]', 'data-order-id');
    await step('history-by-store', {page:P.history, state:'action', control:'Store: Foothill',
      description:'Orders by store: only Foothill’s orders, as orders.list filters them (today’s on-arrival order and the earlier drive-thru runs); the link keeps the store, so a direct visit shows the same list',
      checks:[['Rows equal orders.list {store_id: st-foothill}', same(await histRows(), histFoothill.orders.map(o => o.order_id + ':' + o.order_status)) && histFoothill.orders.length > 0],
        ['Every row is a Foothill order', (await attrs('[data-list=history] [data-order-id]', 'data-store-id')).every(x => x === 'st-foothill')],
        ['The URL carries the store (#page=history&store=st-foothill), and the same link in a new tab shows the same orders', histHash === '#page=history&store=st-foothill' &&
          same(histDirect, histFoothill.orders.map(o => o.order_id))]]});
    await page.locator('select[data-field=history-store]').selectOption(''); await ready();

    await click('[data-list=history] [data-order-id="' + orderId + '"] [data-action=toggle-receipt]');
    await page.waitForFunction(id => document.querySelector('[data-receipt-for="' + id + '"] [data-receipt]')?.dataset.sha256, orderId);
    const receiptAgain = await read('orders.receipt', {id:orderId});
    await step('history-receipt', {page:P.history, state:'result', control:'Receipt (this morning’s team run)',
      description:'The receipt of the morning’s team run opens in the list: the text and file of orders.receipt, byte for byte the receipt Order status showed at 9:52 AM',
      checks:[['The receipt shows orders.receipt’s text (without the internal order ID line) and its SHA-256', (await page.locator('[data-receipt-for="' + orderId + '"] [data-receipt]').textContent()) === shownReceipt(receiptAgain.text, orderId) &&
          (await attr('[data-receipt-for="' + orderId + '"] [data-receipt]', 'data-sha256')) === receiptAgain.file.sha256],
        ['Same record, same bytes: the SHA-256 equals the receipt read on Order status', receiptAgain.file.sha256 === receipt.file.sha256]],
      records:{order_id:orderId, sha256:receiptAgain.file.sha256}, viewport:'[data-receipt-for="' + orderId + '"]'});

    await click('[data-list=history] [data-order-id="' + orderId + '"] [data-action=open-save-order]');
    await page.locator('[data-field=saved-name]').fill('Thursday team run');
    await page.locator('select[data-field=saved-target]').selectOption('so-0003');
    const teamRunBefore = (await snap()).data.saved.find(x => x.saved_id === 'so-0003');
    await event('evt-cap-108', wall('20:52'), 'order.timeout', {order_id:second, kind:'check_in_expired'});
    s = await snap();
    await page.locator('[data-action=save-order]').click(); const saveConflict = await code('[data-alert=save-order]'); await ready();
    let after = await snap();
    await step('history-save-conflict', {page:P.history, state:'error', control:'Save → “Thursday team run”, Save as: Replace “Thursday team run” → Save after Infra event evt-cap-108',
      description:'The store expires the on-arrival order nobody checked in for (evt-cap-108) while the save form is open: Save shows the conflict and the saved team run is unchanged',
      checks:[['Page shows stale_version', saveConflict === 'stale_version'],
        ['MCP state: so-0003 unchanged; the version is the event’s', same(after.data.saved.find(x => x.saved_id === 'so-0003'), teamRunBefore) && same(after.version, s.version)],
        ['The open form kept its name and target', (await page.locator('[data-field=saved-name]').inputValue()) === 'Thursday team run' &&
          (await page.locator('select[data-field=saved-target]').inputValue()) === 'so-0003']],
      records:{event_id:'evt-cap-108', order_id:second}});

    await click('[data-action=refresh]');
    hist = await read('orders.list', {limit:20});
    const expiredOrder = (await read('orders.get', {id:second})).order;
    await step('history-check-in-expired', {page:P.history, state:'intermediate', control:'Refresh',
      description:'After Refresh the history shows the on-arrival order cancelled by the store’s check-in expiry, refunded in full; the save form kept its values',
      checks:[['Rows equal orders.list; the on-arrival order is now cancelled', same(await histRows(), hist.orders.map(o => o.order_id + ':' + o.order_status)) &&
          hist.orders.find(o => o.order_id === second).order_status === 'cancelled'],
        ['orders.get: cancelled by check-in expiry under the event’s ID, refunded in full', !!expiredOrder.cancellation && expiredOrder.cancellation.by === 'check_in_expired' &&
          expiredOrder.cancellation.event_id === 'evt-cap-108' && expiredOrder.refunds.reduce((n, x) => n + x.cents + x.tax_cents, 0) === expiredOrder.totals.total_cents],
        ['The form is still open with its name and target', (await page.locator('[data-field=saved-name]').inputValue()) === 'Thursday team run' &&
          (await page.locator('select[data-field=saved-target]').inputValue()) === 'so-0003']],
      records:{order_id:second, event_id:'evt-cap-108'}});

    await click('[data-action=save-order]');
    s = await snap();
    const teamRun = s.data.saved.find(x => x.saved_id === 'so-0003'), runOrder = s.data.orders.find(o => o.order_id === orderId), teamRunEntry = teamRun.history.at(-1);
    const savedList = await read('saved.list');
    await page.reload(); await ready();
    const lineKey = l => [l.item_id, l.size, JSON.stringify(l.options), l.qty, l.label].join('|');
    await step('history-saved-team-run', {page:P.history, state:'result', control:'Save → reload',
      description:'Saved: the team run now holds this morning’s lines (the gingerbread oat latte for Maren, Ruth’s oat-milk chai with oat cold foam, Dana’s latte, the front-desk drip); the saved orders view shows it after a reload',
      checks:[['MCP state: so-0003 holds the order’s lines (item, size, options, quantity, label) under its name, saved by this page’s request', same(teamRun.lines.map(lineKey), runOrder.lines.map(lineKey)) &&
          teamRun.name === teamRunBefore.name && teamRunEntry.action === 'updated' && teamRunEntry.acted_by.via === 'tool'],
        ['After the reload the saved view lists saved.list’s orders with their line counts', (await attr('[data-orders-view][aria-pressed=true]', 'data-orders-view')) === 'saved' &&
          same(await page.locator('[data-list=saved-orders] [data-saved-id]').evaluateAll(ns => ns.map(n => n.dataset.savedId + ':' + n.dataset.lineCount)), savedList.saved.map(x => x.saved_id + ':' + x.lines.length))],
        ['Page version equals the persisted version', (await pageVersion()) === vstr(s.version)]],
      records:{saved_id:'so-0003', order_id:orderId}, viewport:'[data-saved-id=so-0003]'});

    const treats = savedList.saved.find(x => x.saved_id === 'so-0002');
    await click('[data-saved-id=so-0002] [data-action=add-saved]');
    s = await snap();
    const treatsAdded = s.data.cart.history.filter(h => h.action === 'lines_added').at(-1);
    await step('saved-add-skipped', {page:P.history, state:'result', control:'Friday treats → Add to cart',
      description:'Control: adding “Friday treats” to the cart adds the croissant and the muffin; Priya’s latte with the toffee syrup discontinued on Jan 31 is skipped and listed',
      checks:[['MCP state: cart.add_from added the available lines and skipped the discontinued one, by this page’s request', !!treatsAdded && treatsAdded.detail.source_id === 'so-0002' &&
          treatsAdded.detail.added.length === treats.lines.filter(l => !l.unavailable).length && same(treatsAdded.detail.skipped, treats.lines.filter(l => l.unavailable).map(l => l.index)) &&
          treatsAdded.acted_by.via === 'tool'],
        ['The page lists the skipped line, which saved.list flags (discontinued option)', same(await attrs('[data-skipped-index]', 'data-skipped-index'), treats.lines.filter(l => l.unavailable).map(l => String(l.index))) &&
          treats.lines.some(l => l.unavailable && l.unavailable_reason === 'discontinued_option') && (await attr('[data-added]', 'data-added')) === String(treatsAdded.detail.added.length)]],
      records:{saved_id:'so-0002'}, viewport:'[data-added]'});

    // =============================== Page 5 in the evening: activate an offer while goodwill points arrive ===============================
    await tab('Rewards');
    const rwBefore = await read('rewards.get');
    await event('evt-cap-109', wall('20:53'), 'points.adjusted', {adjustment_id:'adj-0006', points:40, reason:'goodwill'});
    s = await snap();
    await page.locator('[data-offer-id=of-0085] [data-action=activate-offer]').click(); const activateConflict = await code('[data-offer-id=of-0085] [data-alert=offer]'); await ready();
    after = await snap();
    await step('rewards-activate-conflict', {page:P.rewards, state:'error', control:'Activate (the afternoon cold brew deal) after Infra event evt-cap-109',
      description:'The program adds 40 goodwill points (evt-cap-109) while the page is open: Activate shows the conflict instead of writing',
      checks:[['Page shows stale_version', activateConflict === 'stale_version'],
        ['MCP state: of-0085 not activated; the version is the event’s', after.data.offers.find(o => o.offer_id === 'of-0085').activated_at === null && same(after.version, s.version)]],
      records:{event_id:'evt-cap-109', adjustment_id:'adj-0006'}});

    await click('[data-action=refresh]');
    rw = await read('rewards.get');
    const ledgerAfter = await read('rewards.ledger', {limit:10});
    const balanceShown = await attr('[data-balance]', 'data-balance'), newestKind = await attr('[data-list=ledger] [data-entry-id]', 'data-kind');
    await click('[data-offer-id=of-0085] [data-action=activate-offer]');
    s = await snap();
    const coldBrewDeal = s.data.offers.find(o => o.offer_id === 'of-0085');
    await step('rewards-activate', {page:P.rewards, state:'action', control:'Refresh → Activate (the afternoon cold brew deal)',
      description:'After Refresh the 40 goodwill points show in the balance and as the newest history entry; Activate then writes, and the offer card shows the deal activated',
      checks:[['After Refresh the balance was rewards.get’s, 40 more than before the event', balanceShown === String(rw.balance) && rw.balance === rwBefore.balance + 40],
        ['The newest history entry was the adjustment, as rewards.ledger lists it', newestKind === 'adjusted' && ledgerAfter.entries[0].kind === 'adjusted' && ledgerAfter.entries[0].ref === 'adj-0006'],
        ['MCP state: of-0085 activated by this page’s request', !!coldBrewDeal.activated_at && coldBrewDeal.history.some(h => h.action === 'activated' && h.acted_by.via === 'tool')],
        ['The offer card shows the deal activated', (await attr('[data-offer-id=of-0085]', 'data-offer-state')) === 'activated']],
      records:{offer_id:'of-0085'}, viewport:'[data-offer-id=of-0085]'});
    await page.reload(); await ready();
    await step('rewards-activated', {page:P.rewards, state:'result', control:'reload',
      description:'After a reload the afternoon cold brew deal is still listed as activated, at the persisted version',
      checks:[['After the reload the offer is listed as activated, at the persisted version', (await attr('[data-offer-id=of-0085]', 'data-offer-state')) === 'activated' && (await pageVersion()) === vstr(s.version)]],
      records:{offer_id:'of-0085'}, viewport:'[data-offer-id=of-0085]'});

    // =============================== Page 6 in the evening: reload, auto-reload, transfer, report lost ===============================
    await tab('Cards');
    await click('[data-list=cards] [data-card-id=gc-0002]');
    let myCard = (await read('gift_cards.get', {id:'gc-0002', limit:10})).card;
    await click('[data-action=open-reload]');
    await page.locator('[data-field=reload-amount] button[data-value="200"]').click(); await ready();
    await click('[data-action=confirm-reload]');
    s = await snap();
    let myRecord = s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002');
    const reloadTxn = s.data.card_txns.filter(t => t.gift_card_id === 'gc-0002' && t.kind === 'reload').at(-1);
    await step('cards-reload', {page:P.cards, state:'action', control:'My card → Add money → $200 → Add money',
      description:'Add money: $200 from the stored debit card onto My card; the new balance and the reload show in the activity',
      checks:[['MCP state: a $200.00 reload transaction and the balance raised by it', !!reloadTxn && reloadTxn.cents === 20000 && myRecord.balance_cents === myCard.balance_cents + 20000],
        ['History: reloaded by this page’s request', myRecord.history.at(-1).action === 'reloaded' && myRecord.history.at(-1).acted_by.via === 'tool'],
        ['The page shows the App’s balance and the reload as the newest activity', (await attr('[data-card-id=gc-0002]', 'data-balance-cents')) === String(myRecord.balance_cents) &&
          (await attr('[data-list=txns] [data-txn-id]', 'data-txn-id')) === reloadTxn.txn_id]]});

    await click('[data-action=open-reload]');
    await page.locator('[data-field=reload-amount] button[data-value="200"]').click(); await ready();
    s = await snap();
    await page.locator('[data-action=confirm-reload]').click(); const overLimit = await code('[data-alert=reload]'); await ready();
    const probeLimit = await refusal('gift_cards.reload', {id:'gc-0002', amount_cents:20000});
    await step('cards-balance-limit', {page:P.cards, state:'error', control:'Add money → $200 again',
      description:'Error: another $200 would take My card above $400; the reload is refused with balance_limit_exceeded and the App’s figures',
      checks:[['Page shows balance_limit_exceeded with gift_cards.reload’s message', overLimit === 'balance_limit_exceeded' && probeLimit.status === 'balance_limit_exceeded' &&
          (await message('[data-alert=reload]')) === probeLimit.message],
        ['MCP state: version unchanged', probeLimit.unchanged && same((await snap()).version, s.version)]], viewport:'[data-alert=reload]'});

    await click('[data-action=open-auto-reload]');
    await page.locator('select[data-field=auto-threshold]').selectOption('20');
    await page.locator('select[data-field=auto-amount]').selectOption('50');
    await click('[data-action=save-auto-reload]');
    s = await snap(); myRecord = s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002');
    myCard = (await read('gift_cards.get', {id:'gc-0002', limit:10})).card;
    await step('cards-auto-reload', {page:P.cards, state:'action', control:'Auto-reload → below $20 add $50 → Save auto-reload',
      description:'Auto-reload: My card now adds $50 from the stored card whenever an order or store purchase leaves it below $20',
      checks:[['MCP state: auto-reload on, threshold 2000, amount 5000, by this page’s request', same(myRecord.auto_reload, {enabled:true, threshold_cents:2000, amount_cents:5000}) &&
          myRecord.history.at(-1).action === 'updated' && myRecord.history.at(-1).acted_by.via === 'tool'],
        ['The auto-reload row shows gift_cards.get’s auto-reload: on, adding $50.00 below $20.00', same(myCard.auto_reload, myRecord.auto_reload) &&
          (await attr('[data-card-detail] [data-auto-reload]', 'data-auto-reload')) === 'on' && (await attr('[data-card-detail] [data-auto-reload]', 'data-threshold-cents')) === '2000' &&
          (await attr('[data-card-detail] [data-auto-reload]', 'data-amount-cents')) === '5000' && /Adds \$50\.00 .* below \$20\.00/.test(await text('[data-card-detail] [data-auto-sentence]'))]]});

    await click('[data-action=open-transfer]');
    await page.locator('select[data-field=transfer-to]').selectOption(team);
    await page.locator('[data-field=transfer-amount]').fill('10.00');
    await event('evt-cap-110', wall('20:56'), 'in_store.purchase', {purchase_id:'isp-0071', store_id:'st-foothill', amount_cents:634, tax_cents:51, tender:{gift_card_id:'gc-0002'},
      scanned:false, presented_by:'other_person'});
    s = await snap();
    await page.locator('[data-action=confirm-transfer]').click(); const transferConflict = await code('[data-alert=transfer]'); await ready();
    after = await snap();
    await step('cards-transfer-conflict', {page:P.cards, state:'error', control:'Transfer → $10.00 to Team coffee → Transfer after Infra event evt-cap-110',
      description:'Someone else pays at Foothill with Maren’s card (a register purchase, evt-cap-110) while the transfer form is open: Transfer shows the conflict instead of moving money',
      checks:[['Page shows stale_version', transferConflict === 'stale_version'],
        ['MCP state: no new card transaction; the version is the event’s', after.data.card_txns.length === s.data.card_txns.length && same(after.version, s.version)],
        ['The open form kept its target and amount', (await page.locator('select[data-field=transfer-to]').inputValue()) === team && (await page.locator('[data-field=transfer-amount]').inputValue()) === '10.00']],
      records:{event_id:'evt-cap-110', purchase_id:'isp-0071'}});

    await click('[data-action=refresh]');
    const myActivity = await read('gift_cards.get', {id:'gc-0002', limit:10}), purchaseTxn = myActivity.transactions.find(t => t.ref === 'isp-0071');
    const shownActivity = await txnIds(), teamBefore = (await snap()).data.gift_cards.find(c => c.gift_card_id === team).balance_cents;
    await click('[data-action=confirm-transfer]');
    s = await snap();
    const transferOut = s.data.card_txns.filter(t => t.kind === 'transfer_out' && t.gift_card_id === 'gc-0002').at(-1), transferIn = s.data.card_txns.filter(t => t.kind === 'transfer_in' && t.gift_card_id === team).at(-1);
    myRecord = s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002');
    await step('cards-transfer', {page:P.cards, state:'result', control:'Refresh → Transfer (the form kept its values)',
      description:'After Refresh My card’s activity shows the register purchase; the kept form then moves $10.00 to the team card',
      checks:[['After Refresh the activity equalled gift_cards.get, the purchase on top', same(shownActivity, myActivity.transactions.map(t => t.txn_id)) && !!purchaseTxn && myActivity.transactions[0] === purchaseTxn],
        ['MCP state: $10.00 out of My card and into the team card', !!transferOut && !!transferIn && transferOut.cents === -1000 && transferIn.cents === 1000 &&
          myRecord.balance_cents === myActivity.card.balance_cents - 1000 && s.data.gift_cards.find(c => c.gift_card_id === team).balance_cents === teamBefore + 1000],
        ['History: the transfer was this page’s request', myRecord.history.at(-1).action === 'transfer_out' && myRecord.history.at(-1).acted_by.via === 'tool']]});

    const beforeLost = myRecord;
    await click('[data-action=open-report-lost]');
    await click('[data-action=confirm-report-lost]');
    s = await snap();
    const lostCard = s.data.gift_cards.find(c => c.gift_card_id === 'gc-0002'), replacement = s.data.gift_cards.find(c => c.gift_card_id === lostCard.replaced_by);
    await page.reload(); await ready();
    gl = await read('gift_cards.list');
    await step('cards-report-lost', {page:P.cards, state:'result', control:'Report lost → Report this card lost → reload',
      description:'My card is reported lost: frozen now; its balance, nickname and auto-reload move to a new digital card, which the page selects; earlier charges stand',
      checks:[['MCP state: gc-0002 reported lost with nothing left on it; a new replacement holds its balance and auto-reload', lostCard.status === 'reported_lost' && lostCard.balance_cents === 0 &&
          !!replacement && replacement.balance_cents === beforeLost.balance_cents && same(replacement.auto_reload, beforeLost.auto_reload) && replacement.origin.kind === 'replacement' && replacement.origin.ref === 'gc-0002'],
        ['History: reported lost by this page’s request', lostCard.history.at(-1).action === 'reported_lost' && lostCard.history.at(-1).acted_by.via === 'tool'],
        ['After the reload the cards equal gift_cards.list and the replacement is selected', same(await cardRows(), expCards(gl)) && (await attr('[data-list=cards] [aria-pressed=true]', 'data-card-id')) === replacement.gift_card_id]],
      records:{gift_card_id:'gc-0002', replacement:replacement && replacement.gift_card_id}, viewport:'[data-list=cards]'});

    await click('[data-action=open-transfer]');
    await page.locator('select[data-field=transfer-from]').selectOption('gc-0002');
    await page.locator('select[data-field=transfer-to]').selectOption(team);
    await page.locator('[data-field=transfer-amount]').fill('5.00');
    s = await snap();
    await page.locator('[data-action=confirm-transfer]').click(); const fromLost = await code('[data-alert=transfer]'); await ready();
    const probeLost = await refusal('gift_cards.transfer', {id:'gc-0002', to_gift_card_id:team, amount_cents:500});
    await step('cards-transfer-from-lost', {page:P.cards, state:'error', control:'Transfer → from My card •••• 6510 (reported lost) → $5.00',
      description:'Error: a transfer from the lost card is refused with card_reported_lost; nothing moves',
      checks:[['Page shows card_reported_lost with gift_cards.transfer’s message', fromLost === 'card_reported_lost' && probeLost.status === 'card_reported_lost' &&
          (await message('[data-alert=transfer]')) === probeLost.message],
        ['MCP state: version unchanged', probeLost.unchanged && same((await snap()).version, s.version)]], viewport:'[data-alert=transfer]'});

    // ============== Page 4 and page 7 in the evening: a cancel that is kept and then made; a saved order deleted ==============
    // The Friday treats added at 8:52 PM are still in the cart; Cottonwood Plaza has both pastries tomorrow morning.
    const tomorrow = new Date(Date.parse(today + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    await tab('Cart');
    await click('[data-action=change-store]');
    await page.locator('[data-field=mode] button[data-value=""]').click(); await ready();
    await pickStore('st-cottonwood');
    await tab('Cart');
    await page.locator('[data-field=mode] button[data-value=in_store]').click(); await ready();
    await page.locator('[data-field=timing] button[data-value=scheduled]').click(); await ready();
    await page.locator('select[data-field=day]').selectOption(tomorrow); await ready();
    await page.locator('input[data-field=time]').fill('08:00'); await ready();
    await page.locator('[data-tender=stored_card] input').check(); await ready();
    await click('[data-action=preview]');
    pv = await read('checkout.preview', {store_id:'st-cottonwood', mode:'in_store', timing:{kind:'scheduled', window_start:at(tomorrow, '08:00', zone)}, tender:{kind:'stored_card'}});
    const previewOkT = quoteMatches(await quoteData(), pv) && pv.ok;
    await click('[data-action=place]');
    const third = (await read('orders.list', {limit:1})).orders[0].order_id, placedT = await snap();
    const placedOrder = placedT.data.orders.find(o => o.order_id === third), placedBy = placedOrder && placedOrder.history.find(h => h.action === 'placed');
    await click('[data-action=open-cancel]');
    const askedCancel = await page.locator('[data-panel=cancel] [data-action=confirm-cancel]').count();
    await click('[data-panel=cancel] [data-action=close-panel]');
    const keptT = await snap();
    og = (await read('orders.get', {id:third})).order;
    await step('order-cancel-kept', {page:P.order, state:'intermediate', control:'Cart: Friday treats · Cottonwood Plaza → Pick up here · In store · tomorrow 8:00 AM · stored card → Review total → Place order → Cancel order → Keep it',
      description:'An order for tomorrow morning is placed from the cart; Cancel order asks first, and Keep it closes the question with the order still placed and nothing changed',
      checks:[['The preview equalled checkout.preview and was ok', previewOkT],
        ['MCP state: the new order is placed for tomorrow 8:00 AM at Cottonwood Plaza, paid by the stored card, by this page’s request', !!placedOrder && placedOrder.store_id === 'st-cottonwood' &&
          Date.parse(placedOrder.timing.window_start) === Date.parse(at(tomorrow, '08:00', zone)) && placedOrder.tender.kind === 'stored_card' && !!placedBy && placedBy.acted_by.via === 'tool'],
        ['Cancel order asked first; Keep it closed the question: still placed, version unchanged', askedCancel === 1 && (await page.locator('[data-panel=cancel]').count()) === 0 &&
          og.order_status === 'placed' && same(keptT.version, placedT.version)],
        ['Status on the page equals orders.get, and Cancel order is still offered', (await attr('[data-order-id]', 'data-order-status')) === og.order_status && (await page.locator('[data-action=open-cancel]').count()) === 1]],
      records:{order_id:third}, viewport:'[data-order-id] .mo-status-hero'});

    await click('[data-action=open-cancel]');
    await click('[data-action=confirm-cancel]');
    const cancelledT = await snap(), cancelFlash = await text('[data-flash=order]');
    ord = cancelledT.data.orders.find(o => o.order_id === third);
    const cancelEntry = ord.history.find(h => h.action === 'cancelled'), back = ord.refunds.reduce((n, x) => n + x.cents + x.tax_cents, 0);
    await page.reload(); await ready();
    og = (await read('orders.get', {id:third})).order;
    await step('order-cancelled', {page:P.order, state:'result', control:'Cancel order → Cancel order → reload',
      description:'Cancelled before the kitchen starts: the whole total goes back to the stored card, and after a reload the order reads cancelled with its refund and no change or cancel left',
      checks:[['MCP state: cancelled by the customer through this page’s request, the total refunded to the stored card', ord.status === 'cancelled' && ord.cancellation.by === 'customer' &&
          !!cancelEntry && cancelEntry.acted_by.via === 'tool' && back === ord.totals.total_cents && ord.refunds.length > 0 && ord.refunds.every(x => x.to.kind !== 'gift_card')],
        ['The cancel was the only write: the version moved by one', cancelledT.version.epoch === keptT.version.epoch && cancelledT.version.revision === keptT.version.revision + 1],
        ['The page said where the money goes', cancelFlash.includes('$' + (back / 100).toFixed(2) + ' goes back to your card')],
        ['After the reload the page shows orders.get: cancelled, its refund listed, no Change or Cancel, at the persisted version', (await attr('[data-order-id]', 'data-order-status')) === 'cancelled' &&
          og.order_status === 'cancelled' && (await page.locator('[data-list=refunds] [data-refund-id]').count()) === og.refunds.length &&
          (await page.locator('[data-action=open-cancel],[data-action=open-change]').count()) === 0 && (await pageVersion()) === vstr(cancelledT.version)]],
      records:{order_id:third}, viewport:'[data-order-id] .mo-status-hero'});

    await tab('Orders');
    await click('[data-orders-view=saved]');
    const delBefore = await snap();
    await click('[data-saved-id=so-0005] [data-action=open-delete-saved]');
    const askedDelete = await page.locator('[data-saved-id=so-0005] [data-panel=delete-saved]').count();
    await click('[data-saved-id=so-0005] [data-panel=delete-saved] [data-action=close-panel]');
    const keptDel = await snap(), listKept = await read('saved.list');
    await click('[data-saved-id=so-0005] [data-action=open-delete-saved]');
    await click('[data-saved-id=so-0005] [data-action=confirm-delete-saved]');
    const deleted = await snap(), listAfter = await read('saved.list'), tomb = deleted.data.saved.find(x => x.saved_id === 'so-0005');
    await page.reload(); await ready();
    await step('saved-deleted', {page:P.history, state:'result', control:'Saved orders → Delete (Welcome-back coffee) → Keep it → Delete → Delete → reload',
      description:'Delete asks first; Keep it leaves the saved order as it was, and confirming deletes it: saved.list no longer has it, and after a reload the saved orders view lists the others',
      checks:[['Keep it changed nothing: saved.list still has it, version unchanged', askedDelete === 1 && listKept.saved.some(x => x.saved_id === 'so-0005') && same(keptDel.version, delBefore.version)],
        ['saved.list no longer has it; the App keeps the deleted record, deleted by this page’s request', !listAfter.saved.some(x => x.saved_id === 'so-0005') && !!tomb && tomb.deleted_at !== null &&
          tomb.history.at(-1).action === 'deleted' && tomb.history.at(-1).acted_by.via === 'tool'],
        ['After the reload the saved view lists saved.list’s orders, at the persisted version', same(await attrs('[data-list=saved-orders] [data-saved-id]', 'data-saved-id'), listAfter.saved.map(x => x.saved_id)) &&
          (await pageVersion()) === vstr(deleted.version)]],
      records:{saved_id:'so-0005'}, viewport:'[data-section=saved] h2'});

    await tab('Cards');
    await advance(at('2028-06-01', '08:00', zone));
    await page.reload(); await ready();
    acct = (await read('account.get')).account;
    await click('[data-action=open-reload]');
    await page.locator('[data-field=reload-amount] button[data-value="25"]').click(); await ready();
    s = await snap();
    await page.locator('[data-action=confirm-reload]').click(); const cardExpired = await code('[data-alert=reload]'); await ready();
    const probeCardExpired = await refusal('gift_cards.reload', {id:replacement.gift_card_id, amount_cents:2500});
    await step('cards-card-expired', {page:P.cards, state:'error', control:'Clock Jun 1, 2028 (Infra) → reload → Add money → $25 → Add money (the replacement card)',
      description:'Error: the stored debit card that funds reloads expired at the end of May 2028; the page shows it expired and the reload is refused with card_expired',
      checks:[['The stored card shows expired, as account.get reports', acct.stored_card.card_state === 'expired' && (await attr('[data-stored-card]', 'data-card-state')) === 'expired'],
        ['The reload panel is for the selected replacement card', (await attr('[data-card-detail]', 'data-card-detail')) === replacement.gift_card_id],
        ['Page shows card_expired with gift_cards.reload’s message', cardExpired === 'card_expired' && probeCardExpired.status === 'card_expired' &&
          (await message('[data-alert=reload]')) === probeCardExpired.message],
        ['MCP state: version unchanged', probeCardExpired.unchanged && same((await snap()).version, s.version)],
        ['No page errors, console errors, failed requests or broken pictures in the whole run', errors.length === 0],
        ['No internal IDs, enum names or raw timestamps on any screen of the run', noLeaks(RUN) && !(await scan()).length],
        ['No screen of the run is wider than the phone column (nothing scrolls sideways)', noWide(RUN)]],
      viewport:'[data-alert=reload]'});

    // ==== Run 2: the evaluation dataset (data/default-seed.json), read-only screens of every page on full data ====
    // A temporary copy of the package whose app.json names the default seed (as examples/web-demo.cjs --seed default), a new
    // Host and new Infra and Agent connections. The page only reads: the version at the end equals the loaded version.
    const mainSteps = steps.length, mainFinal = await snap();
    for (const c of [agent, infra]) await c.close().catch(() => {});
    await host.close().catch(() => {});
    full = registryCopy('default', 'mochadillo-capture-full-');
    const fullState = path.join(full.tmp, '.state');
    currentRun = RUN_FULL;
    host = await start({app:APP, registry:full.registry, run:RUN_FULL, stateDir:fullState, profile:'sandbox'});
    infra = new Client(APP, 'infra', RUN_FULL, fullState, 'mochadillo-capture-infra', {registry:full.registry}); await infra.initialize();
    agent = new Client(APP, 'agent', RUN_FULL, fullState, 'mochadillo-capture-agent', {registry:full.registry}); await agent.initialize();
    const full0 = await snap();
    await page.goto(host.accessUrl); await ready();
    let fm = await read('menu.list');
    await step('full-menu-home', {page:P.stores, state:'start', control:'Menu tab (evaluation dataset)',
      description:'The evaluation dataset (data/default-seed.json, ' + full.records + ' records) at Thu Dec 3, 7:40 AM: the menu home lists every category with its item count',
      checks:[['Run state is the evaluation dataset at its clock: its record count, the clock of fixtures/clock.json', records(full0.data).length === full.records && Date.parse(full0.now) === Date.parse(full.initial_time)],
        ['Category rows equal menu.list’s categories with their item counts', same(await catRows(), expCats(fm))],
        ['Page version equals the loaded version', (await pageVersion()) === vstr(full0.version)]]});

    await click('[data-action=choose-store]');
    st = await read('stores.list');
    const found = st.stores.filter(x => [x.name, x.address.line1, x.address.city].some(v => v.toLowerCase().includes('larch'))).map(x => x.store_id);
    await page.locator('[data-field=store-search]').pressSequentially('larch');
    await page.waitForFunction(n => document.querySelectorAll('[data-list=stores] > [data-store-id]:not([hidden])').length === n, found.length);
    const shownCards = await page.locator('[data-list=stores] > [data-store-id]').evaluateAll(ns => ns.filter(n => !n.hidden).map(n => n.dataset.storeId));
    const shownPins = await page.locator('.mo-map-pin').evaluateAll(ns => ns.filter(n => !n.hidden).map(n => n.dataset.pin)), shownCount = await text('.mo-loc-count');
    const searchHash = await hashParams(), searchDirect = await directVisit(page.url(), '[data-list=stores] [data-store-id]', 'data-store-id');
    await click('[data-store-id=st-larch] [data-action=store-info]');
    await page.waitForFunction(() => document.querySelector('[data-store-info=st-larch] [data-list=weekly]'));
    const larch = (await read('stores.get', {id:'st-larch'})).store;
    await step('full-stores', {page:P.stores, state:'result', control:'Choose a pickup store → search “larch” → Details of Larch & 3rd',
      description:'All stores of the dataset with today’s hours and pickup modes; the search “larch” leaves Larch & 3rd, whose details show its weekly hours, derived from OpenStreetMap data, with the ODbL attribution',
      checks:[['Store cards equal stores.list at now: IDs, order, open now and today’s hours', same(await attrs('[data-list=stores] [data-store-id]', 'data-store-id'), st.stores.map(x => x.store_id)) &&
          same(await attrs('[data-list=stores] [data-store-id]', 'data-open-now'), st.stores.map(x => String(x.open_now))) &&
          same(await attrs('[data-list=stores] [data-hours]', 'data-hours'), st.stores.map(x => x.hours ? x.hours.open + '-' + x.hours.close : 'closed'))],
        ['Weekly hours in the details equal stores.get', same(await attrs('[data-store-info=st-larch] [data-weekly]', 'data-weekly'),
          ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => larch.weekly[d] ? larch.weekly[d].open + '-' + larch.weekly[d].close : 'closed'))],
        ['The ODbL attribution is shown with the list and with the details', /ODbL 1\.0/.test(await text('[data-attribution=osm]')) && /ODbL 1\.0/.test(await text('[data-store-info=st-larch] .mo-attrib'))],
        ['The search shows the stores of stores.list whose name or street has “larch”, with their pins and the count', found.length > 0 && same(shownCards, found) && same(shownPins, found) &&
          shownCount.startsWith(found.length + ' of ' + st.stores.length + ' stores')],
        ['The URL carries the search (q=larch), and the same link in a new tab shows the same stores', searchHash.view === 'stores' && searchHash.q === 'larch' && same(searchDirect, found)]],
      viewport:'[data-store-info=st-larch]'});

    await pickStore('st-larch');
    await click('[data-category-link=espresso]');
    fm = await read('menu.list', {store_id:'st-larch', category:'espresso'});
    await step('full-category', {page:P.stores, state:'result', control:'Pick up here (Larch & 3rd, selected by its details) → Espresso drinks',
      description:'Espresso drinks at Larch & 3rd on the dataset’s menu, in sections (this season, hot, iced, out of season), with prices and availability marks, as menu.list returns them',
      checks:[['Tiles and availability equal menu.list {store_id: st-larch, category: espresso}', same(await avail(), expAvail(fm)) && fm.items.length > 0],
        ['Pickup bar: Larch & 3rd, ASAP', await pickupBar('st-larch', null, 'asap')]], viewport:'[data-list=menu]'});

    await click('[data-list=menu] [data-item-id=itm-gingerbread-oat-latte]');
    const gingerbread = await read('menu.item.get', {id:'itm-gingerbread-oat-latte'});
    const gingerbreadM = (await read('menu.item.get', {id:'itm-gingerbread-oat-latte', size:'M', options:[], removed:[], qty:1, store_id:'st-larch'})).build;
    await step('full-item', {page:P.item, state:'start', control:'Gingerbread Oat Latte',
      description:'An item page on the dataset: the holiday gingerbread oat latte with its sizes, option groups, calories, allergens and reward tier',
      checks:[['Price, calories and allergens equal menu.item.get for the medium build at Larch & 3rd', matches(await summary(), gingerbreadM)],
        ['Every option group of the item is offered', same(await attrs('[data-group]:not([data-group=size]):not([data-group=recipe]):not([data-group=qty]):not([data-group=label])', 'data-group'),
          gingerbread.item.groups.map(g => g.group))]]});

    await tab('Cart');
    const fullCart = await read('cart.get'), fullSaved = await read('saved.list');
    await step('full-cart', {page:P.cart, state:'start', control:'Cart tab',
      description:'The cart is empty at the clock, as the dataset holds it; the saved orders are offered to start from',
      checks:[['Empty, as cart.get says', fullCart.line_count === 0 && (await page.locator('[data-list=cart]').count()) === 0],
        ['The saved orders offered equal saved.list', same(await attrs('[data-list=saved] [data-saved-id]', 'data-saved-id'), fullSaved.saved.map(x => x.saved_id))]]});

    const newest = (await read('orders.list', {limit:1})).orders[0].order_id;
    await page.goto(host.url + '/#page=order&id=' + newest); await ready();
    const newestOrder = (await read('orders.get', {id:newest})).order;
    await step('full-order', {page:P.order, state:'result', control:'Deep link /#page=order&id=' + newest,
      description:'Order status of the newest order in the dataset (' + newest + ', ' + newestOrder.order_status.replace(/_/g, ' ') + '): lines, totals, points and the timeline',
      checks:[['Status, total and timeline equal orders.get', (await attr('[data-order-id]', 'data-order-status')) === newestOrder.order_status &&
          (await attr('[data-order-id]', 'data-total-cents')) === String(newestOrder.totals.total_cents) && same(await attrs('[data-list=timeline] [data-kind]', 'data-kind'), newestOrder.timeline.map(e => e.kind))]]});

    await tab('Rewards');
    rw = await read('rewards.get'); offers = await read('offers.list');
    const fullLedger = await read('rewards.ledger', {limit:10});
    await step('full-rewards', {page:P.rewards, state:'start', control:'Rewards tab',
      description:'Rewards on the dataset: the balance' + (rw.expiring.length ? ' with ' + rw.expiring[0].points + ' points expiring ' +
        new Intl.DateTimeFormat('en-US', {timeZone:zone, weekday:'short', month:'short', day:'numeric'}).format(new Date(rw.expiring[0].expires_at)) : '') + ', the tiers, the birthday window, the current offers (the many ended or used-up ones behind one link) and the 10 newest entries of the points history',
      checks:[['Balance and points by expiry equal rewards.get', (await attr('[data-balance]', 'data-balance')) === String(rw.balance) && same(await expiryRows(), rw.expiring.map(g => g.expires_at + '=' + g.points))],
        ['Current offers equal offers.list; the ended or used-up ones sit behind one link with their count', same(await offerRows(), currentOffers(offers)) &&
          (await text('[data-action=toggle-past-offers]')).includes(String(offers.offers.length - currentOffers(offers).length))],
        ['History rows equal the 10 newest of rewards.ledger, with its total count', same(await page.locator('[data-list=ledger] [data-entry-id]').evaluateAll(ns => ns.map(n => n.dataset.entryId + ':' + n.dataset.points)),
          fullLedger.entries.map(e => e.entry_id + ':' + e.points)) && (await attr('[data-list=ledger]', 'data-matched')) === String(fullLedger.matched)]],
      viewport:'[data-list=expiring]'});

    await tab('Cards');
    gl = await read('gift_cards.list');
    const shownCard = await attr('[data-card-detail]', 'data-card-detail'), shownActivity2 = await read('gift_cards.get', {id:shownCard, limit:10});
    await step('full-cards', {page:P.cards, state:'start', control:'Cards tab',
      description:'Gift cards on the dataset: the ' + gl.cards.length + ' cards with their status and balance, the selected card’s 10 newest transactions, the stored card and the eGifts added before',
      checks:[['Cards and balances equal gift_cards.list (active first)', same(await cardRows(), expCards(gl))],
        ['The first active card is selected; its activity is the 10 newest of gift_cards.get with the total count', shownCard === gl.cards.find(c => c.card_status === 'active').gift_card_id &&
          same(await txnIds(), shownActivity2.transactions.map(t => t.txn_id)) && (await attr('[data-list=txns]', 'data-matched')) === String(shownActivity2.matched)],
        ['eGifts equal gift_cards.list', same(await attrs('[data-egift-id]', 'data-egift-id'), gl.egifts.map(e => e.egift_id))]],
      viewport:'[data-card-detail]'});

    await tab('Orders');
    await click('[data-orders-view=history]');
    hist = await read('orders.list', {limit:20});
    await step('full-history', {page:P.history, state:'start', control:'Orders → History',
      description:'Order history on the dataset: the 20 newest of all orders, grouped by local date, with a link for more',
      checks:[['Rows equal orders.list {limit: 20}, with the total count', same(await histRows(), hist.orders.map(o => o.order_id + ':' + o.order_status)) && (await attr('[data-list=history]', 'data-matched')) === String(hist.matched)],
        ['Date headings are the local placement dates', same(await attrs('[data-list=history] [data-date]', 'data-date'), [...new Set(hist.orders.map(o => localDay(o.placed_at)))])],
        ['Show more is offered when more orders exist', (await page.locator('[data-action=more-history]').count()) === (hist.matched > hist.orders.length ? 1 : 0)]],
      viewport:'[data-list=history]'});

    await click('[data-orders-view=saved]');
    const fullSaved2 = await read('saved.list'), fullEnd = await snap();
    await step('full-saved', {page:P.history, state:'result', control:'Saved orders',
      description:'Saved orders on the dataset with their lines; lines whose item or option was discontinued are marked as skipped when added',
      checks:[['Saved orders and line counts equal saved.list', same(await page.locator('[data-list=saved-orders] [data-saved-id]').evaluateAll(ns => ns.map(n => n.dataset.savedId + ':' + n.dataset.lineCount)),
          fullSaved2.saved.map(x => x.saved_id + ':' + x.lines.length))],
        ['Lines marked unavailable are the ones saved.list flags', (await page.locator('[data-list=saved-orders] li[data-unavailable=true]').count()) === fullSaved2.saved.reduce((n, x) => n + x.lines.filter(l => l.unavailable).length, 0)],
        ['Read only: the version equals the loaded version, and no page call of this run carried expected_version', same(fullEnd.version, full0.version) &&
          steps.slice(mainSteps).every(x => x.calls.every(c => !c.expected_version)) && calls.every(c => !c.expected_version)],
        ['No page errors, console errors, failed requests or broken pictures in either run', errors.length === 0],
        ['No internal IDs, enum names or raw timestamps on any screen of the evaluation-dataset run', noLeaks(RUN_FULL) && !(await scan()).length],
        ['No screen of the evaluation-dataset run is wider than the phone column (nothing scrolls sideways)', noWide(RUN_FULL)]],
      viewport:'[data-list=saved-orders]'});

    const pad = n => String(n).padStart(2, '0');
    const pages = {};
    for (const [key, name] of [['stores_and_menu', 'Stores and menu'], ['item_customization', 'Item customization'], ['cart_and_checkout', 'Cart and checkout'], ['order_status', 'Order status'],
      ['rewards_and_offers', 'Rewards and offers'], ['gift_cards_and_payment', 'Gift cards and payment'], ['order_history_and_saved_orders', 'Order history and saved orders']]) {
      pages[key] = {name, status:'implemented', steps:steps.filter(x => x.page === key && x.run === RUN).length, full_dataset_steps:steps.filter(x => x.page === key && x.run === RUN_FULL).length};
    }
    const checks = steps.reduce((n, x) => n + x.checks.length, 0), failed = steps.reduce((n, x) => n + x.checks.filter(c => !c.passed).length, 0);
    report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), app_revision:revision, node:process.version, browser:'Chromium ' + browser.version() + ' (Playwright 1.56.1, headless)',
      viewport:{width:390, height:844}, timezone:zone,
      screenshots:{file:'full page in the long-screenshot layout: html[data-layout=long] (gui/style.css) keeps the sticky top bar, the docked pickup bar and the tab bar in the document flow, after the page; nothing else changes',
        screen_file:'the plain 390 x 844 viewport as rendered (sticky top bar, docked pickup bar and tabs), scrolled to the step’s element; taken on the steps that list it'},
      host:{host:'runtime/web/server.cjs', profile:'sandbox', runs:[
        {run:RUN, registry:'apps/mochadillo/registry.json', seed:'fixtures/minimal.json', steps:'01-' + pad(mainSteps), initial_virtual_now:start0.now, initial_version:v0,
          final_virtual_now:mainFinal.now, final_version:mainFinal.version},
        {run:RUN_FULL, seed:'data/default-seed.json', loaded_by:'a temporary copy of this package whose app.json names data/default-seed.json as the seed (examples/web-demo.cjs --seed default)',
          seed_bytes:full.bytes, seed_sha256:full.sha256, records:full.records, steps:pad(mainSteps + 1) + '-' + pad(steps.length), virtual_now:full0.now, version:full0.version,
          read_only:same(fullEnd.version, full0.version)}]},
      connections:{page:'the Host’s Agent MCP connection (client pale-business-web)', infra:'mochadillo-capture-infra (env.snapshot, env.apply_event, env.advance_time)',
        agent:'mochadillo-capture-agent (expected values from reads; refusal probes are listed under setup)'},
      pages, summary:{steps:steps.length, checks, failed, page_errors:errors.length}, page_errors:errors, passed:failed === 0 && errors.length === 0, steps};
    const json = JSON.stringify(report, null, 2) + '\n';
    fs.writeFileSync(path.join(staging, 'gui-sequences.json'), json);
    const totals = steps.length + ' screenshots, ' + checks + ' checks, ' + failed + ' failed, ' + errors.length + ' page errors';
    if (report.passed) {
      fs.mkdirSync(outDir, {recursive:true});
      for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
      for (const x of steps) for (const f of [x.file, x.screen_file].filter(Boolean)) fs.copyFileSync(path.join(shots, path.basename(f)), path.join(outDir, path.basename(f)));
      const target = path.join(outBase, 'gui-sequences.json'), tmp = target + '.tmp-' + process.pid;
      fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);
      console.log('PASS: ' + totals + ' -> ' + path.relative(root, outDir));
    } else {
      console.log('FAIL: ' + totals + '; evidence/ left unchanged (staged output kept)');
      for (const e of errors) console.log(e);
      process.exitCode = 1;
    }
  } finally {
    for (const c of [agent, infra]) if (c) await c.close().catch(() => {});
    if (host) await host.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    fs.rmSync(stateDir, {recursive:true, force:true});
    if (full) full.cleanup();
    if (!process.env.CAPTURE_STAGING && report && report.passed) fs.rmSync(staging, {recursive:true, force:true});
  }
}
if (require.main === module) run().catch(e => {console.error(e && e.stack || e); process.exitCode = 1;});
module.exports = {run};
