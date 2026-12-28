#!/usr/bin/env node
'use strict';
// Browser acceptance for the business Web App. Starts the shared public Web Host on this
// package, drives the real page with Chromium, and checks every write against independent
// Agent and Infra MCP connections on the same run. Needs a public PALE checkout (or
// PALE_RUNTIME_ROOT) and Playwright; App-only tests live in ../business.test.cjs.
// Usage: node tests/web/acceptance.cjs [report-directory]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const appDir = path.resolve(__dirname, '../..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDir;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const manifest = require('../../app.json');
const APP = manifest.app_id, T = name => APP + '.' + name;
const registry = path.join(appDir, 'web.registry.json');
const out = path.resolve(process.argv[2] || process.env.PALE_WEB_REPORT_DIR || '.artifacts/parcel-web');
// The browser is put in a zone far from the carrier's; the page must still show the App's zones.
const BROWSER_ZONE = 'Asia/Tokyo';
// Words a product page has no reason to say: about the environment it runs in, or codes and IDs meant for programs.
const ENVIRONMENT_WORDS = /fictional|sample data|invented|synthetic|run clock|[a-z]+_[a-z]+: |\bperson-[a-z]+\b|\b[GC]0\d\d\b/i;
// What a person can act on, apart from the buttons that send a form; those are driven one by one below.
const CONTROLS = '#app a[href], #app button:not([type=submit]), #app select, #app [role=button]';

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-web-'));
  const packageHash = digestTree(appDir);
  const browser = await chromium.launch({headless: true});
  const checks = [], closers = [], problems = [];
  const report = {schema: 'parcel-delivery-manager.web-acceptance.v2', checked_at: new Date().toISOString(), app_id: APP, app_version: manifest.version,
    runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, browser: 'chromium ' + browser.version(),
    package_sha256: packageHash, checks, addresses: [], controls: [], screenshots: [], passed: false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // One Host, one browser page and independent MCP inspectors per run.
  async function open(run, profile, prepare) {
    const host = await start({app: APP, registry, stateDir, run, profile});
    closers.push(() => host.close());
    const client = async role => { const c = new Client(APP, role, run, stateDir, 'parcel-web-' + role, {registry}); closers.push(() => c.close()); await c.initialize(); return c; };
    const infra = await client('infra'), agent = await client('agent');
    if (prepare) await prepare(infra);
    const context = await browser.newContext({viewport: {width: 1360, height: 900}, deviceScaleFactor: 2, timezoneId: BROWSER_ZONE});
    closers.push(() => context.close());
    const page = await context.newPage(), origin = new URL(host.accessUrl).origin;
    page.setDefaultTimeout(8000);
    // Failed-resource lines are produced on purpose by the denial and lost-response checks below.
    page.on('pageerror', e => problems.push(run + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(run + ' console: ' + m.text()); });
    // Everything the page asks for, and every file of its own that did not arrive.
    const asked = [], missing = [];
    page.on('request', q => asked.push(q.url()));
    page.on('response', q => { const u = new URL(q.url()); if (q.status() >= 400 && /^\/(art\/|site\.css|app\.js|favicon\.svg)/.test(u.pathname)) missing.push(q.status() + ' ' + u.pathname); });
    const settle = async () => { await page.locator('#app[aria-busy=false]').waitFor(); await page.locator('#view > [data-title]').waitFor(); };
    await page.goto(host.accessUrl);
    await settle();
    // The whole page is captured by growing the window to the page's height. Playwright's own
    // full-page mode briefly changes the layout width, which would redraw responsive parts mid-capture.
    const shot = async name => {
      const file = run + '-' + name + '.png', size = page.viewportSize();
      const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
      if (height > size.height) { await page.setViewportSize({width: size.width, height}); await settle(); }
      await page.screenshot({path: path.join(out, file)});
      if (height > size.height) { await page.setViewportSize(size); await settle(); }
      report.screenshots.push(file);
    };
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const applyEvent = async event => infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event});
    const where = () => { const u = new URL(page.url()); return u.pathname + u.search; };
    // A direct visit, as from a bookmark or a link someone was sent.
    const visit = async address => { await page.goto(origin + address); await settle(); };
    const nav = async id => { await page.locator('[data-nav=' + id + ']').click(); await settle(); };
    const list = async (show = 'active') => { await nav('deliveries'); if (show !== 'active') { await page.locator('[data-show=' + show + ']').click(); await settle(); } };
    const select = async (id, show = 'active') => { await list(show); await page.locator('[data-record-id="' + id + '"]').click(); await page.locator('[data-parcel="' + id + '"]').waitFor(); await settle(); };
    const refresh = async () => { await page.locator('[data-refresh]').click(); await settle(); };
    // A form on its own page, or a question in a dialog.
    const flow = page.locator('[data-flow]');
    const submit = flow.locator('button[type=submit]');
    const review = async () => { await page.locator('[data-flow][data-step=review]').waitFor(); };
    const closed = async () => { await flow.waitFor({state: 'detached'}); await settle(); };
    const cancel = async () => { await flow.locator('[data-cancel]').click(); await closed(); };
    const detail = () => page.locator('#view').innerText();
    const rows = () => page.locator('[data-record-id]');
    // What a view shows: which view it is, its title and all of its text.
    const print = () => page.evaluate(() => ({view: document.querySelector('#view').dataset.view, title: document.title, text: document.querySelector('#view').innerText}));
    const pictures = () => page.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth > 0));
    // Same-origin requests from the page itself, as a script on it could send them.
    const direct = (name, args) => page.evaluate(async ({name, args}) => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
      return {http: r.status, body: await r.json()};
    }, {name, args});
    return {run, host, origin, infra, agent, page, asked, missing, settle, shot, snapshot, applyEvent, where, visit, nav, list, select, refresh, flow, submit, review, closed, cancel, detail, rows, print, pictures, direct};
  }

  // Every address shows the same view on a direct visit, after a reload, and when it is come back to.
  async function addresses(w, list) {
    const {page} = w;
    for (const address of list) {
      await w.visit(address);
      const first = await w.print(), drawn = await w.pictures(), forms = await w.flow.count();
      // A page speaks as the product does: nothing on it talks about the environment it runs in or shows an internal code.
      assert.doesNotMatch(await page.locator('#app').innerText(), ENVIRONMENT_WORDS, 'Wording at ' + address);
      await page.reload(); await w.settle();
      const reloaded = await w.print();
      await w.nav('notices');
      await page.goBack(); await page.waitForURL(w.origin + address); await w.settle();
      const back = await w.print(), backAt = w.where();
      await page.goForward(); await page.waitForURL(w.origin + '/notices'); await w.settle();
      const forward = (await w.print()).view;
      const entry = {run: w.run, address, view: first.view, title: first.title, forms, direct: Boolean(first.view), reload: same(first, reloaded), back: same(first, back) && backAt === address, forward: forward === 'notices', pictures: drawn};
      report.addresses.push(entry);
      assert.ok(entry.direct && entry.reload && entry.back && entry.forward && entry.pictures, 'Address ' + address + ': ' + JSON.stringify(entry));
      // The walk ends on Notices, so that page is read too.
      assert.doesNotMatch(await page.locator('#app').innerText(), ENVIRONMENT_WORDS, 'Wording at /notices, after ' + address);
    }
  }

  // Every link, button, list and map pin on a page does something a person can see, or asks the App again.
  async function controls(w, list) {
    const {page} = w;
    const mark = () => page.evaluate(() => ({address: location.pathname + location.search, view: document.querySelector('#view').innerHTML,
      chosen: [...document.querySelectorAll('select')].map(s => s.value).join('|'), dialog: Boolean(document.querySelector('dialog[open]'))}));
    for (const address of list) {
      await w.visit(address);
      const count = await page.locator(CONTROLS).count();
      for (let i = 0; i < count; i++) {
        if (w.where() !== address) await w.visit(address);
        const control = page.locator(CONTROLS).nth(i);
        if (!(await control.isVisible())) continue;
        const what = await control.evaluate(x => ({tag: x.tagName.toLowerCase(), href: x.getAttribute('href'), choices: x.options?.length,
          label: (x.getAttribute('aria-label') || x.closest('label')?.querySelector('span')?.textContent || x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)}));
        const before = await mark(), from = w.asked.length;
        if (what.tag === 'select') await control.selectOption({index: await control.evaluate(x => (x.selectedIndex + 1) % x.options.length)});
        else await control.click();
        await w.settle();
        const after = await mark(), reread = w.asked.slice(from).some(u => u.endsWith('/api/tools'));
        // A link to the page a person is already on keeps them there.
        const effect = after.address !== before.address ? 'opens ' + after.address : after.dialog && !before.dialog ? 'asks before acting' : after.view !== before.view || after.chosen !== before.chosen ? 'changes the page'
          : reread ? 'reads the App again' : what.tag === 'a' && what.href === before.address ? 'stays on this page' : what.choices === 1 ? 'offers its only choice' : null;
        const sound = Boolean(effect) && await page.locator('[data-missing=page]').count() === 0 && await w.pictures();
        report.controls.push({run: w.run, address, control: what.tag + ' "' + what.label + '"', effect});
        assert.ok(sound, 'Control ' + what.tag + ' "' + what.label + '" on ' + address + ' does nothing or leads nowhere');
        if (after.dialog) { await page.locator('dialog[open] [data-close]').click(); await page.locator('dialog').waitFor({state: 'detached'}); }
        else if (after.address !== before.address) { await page.goBack(); await page.waitForURL(w.origin + address).catch(() => {}); await w.settle(); }
      }
    }
  }

  try {
    // ================= Recipient, sandbox profile =================
    const w = await open('recipient', 'sandbox');
    const {page, agent, infra, flow, submit} = w;
    record('Shared Web Host serves the App-owned page from the package registry', (await page.title()) === 'My deliveries · Northline Parcel' && await w.rows().count() === 3);
    const own = w.asked.map(u => new URL(u)), paths = own.map(u => u.pathname);
    record('The page is the App\'s own document: its stylesheet, controller and pictures come from the package, nothing from the Host\'s shared shell or another origin',
      own.every(u => u.origin === w.origin) && ['/site.css', '/app.js', '/art/logo.svg'].every(x => paths.includes(x)) && !paths.some(x => x.startsWith('/shared/')) &&
      await page.evaluate(() => getComputedStyle(document.querySelector('.primary a[aria-current=page]')).backgroundColor) === 'rgb(11, 79, 108)' &&
      await page.locator('.banner img[alt="Northline Parcel"]').evaluate(i => i.naturalWidth > 0));
    record('The access token leaves the address as soon as the session starts', w.where() === '/' && !page.url().includes('access'));
    const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
    record('Controller covers every declared business tool', require('../../tools.json').every(t => controller.includes("'" + t.name + "'")));
    const allowed = (await w.host.client.request('tools/list')).result.tools.map(t => t.name);
    record('Business discovery has no management tools', allowed.length === 16 && allowed.every(name => name.startsWith(APP + '.')));
    record('Page has no management controls', !/load seed|reset|snapshot|apply event|advance time/i.test(await page.locator('#app').innerText()));
    await w.shot('1-deliveries');

    // ---- View 1: my deliveries, grouped rows, tabs and search ----
    const groups = await page.locator('[data-list=parcels] .group').evaluateAll(list => list.map(g => [g.dataset.group, g.querySelector('h2').firstChild.textContent, g.querySelector('h2 .count').textContent,
      ...[...g.querySelectorAll('[data-record-id]')].map(x => x.dataset.recordId)]));
    record('The list is grouped by what is happening, most pressing first, and ordered by date within a group',
      same(groups, [['action', 'Needs your attention', '1', 'S002'], ['coming', 'On the way', '2', 'S001', 'S003']]));
    const row = id => page.locator('[data-record-id=' + id + ']');
    record('A row leads with the date that matters and the stage, not the last update', await row('S001').locator('.tile').getAttribute('data-date') === '2026-03-04' &&
      await row('S001').locator('[data-row-line]').innerText() === 'Arriving Wed, Mar 4, 2026' && /In transit/.test(await row('S001').locator('.tag').first().innerText()) &&
      await row('S002').locator('[data-row-line]').innerText() === 'Collect by Wed, Mar 4, 2026, 10:00 AM Detroit time at Larchmere Pharmacy counter' && await row('S002').locator('.tile').getAttribute('data-date') === '2026-03-04');
    await page.locator('[data-show=action]').click(); await w.settle();
    record('A tab shows only the parcels that need action, and has its own address', await w.rows().count() === 1 && await row('S002').isVisible() && w.where() === '/?show=action');
    await page.locator('[data-show=closed]').click(); await w.settle();
    record('An empty tab shows an empty state, not stale rows', await w.rows().count() === 0 && await page.locator('#view .empty').isVisible() && w.where() === '/?show=closed');
    await page.locator('[data-show=active]').click(); await w.settle();
    await page.locator('[data-search]').fill('glasses');
    await page.waitForFunction(() => document.querySelectorAll('[data-record-id]').length === 1); await w.settle();
    record('Search narrows the list through the App, keeps the words being typed and puts them in the address', await row('S003').isVisible() && w.where() === '/?q=glasses' &&
      await page.locator('[data-search]').inputValue() === 'glasses' && await page.evaluate(() => document.activeElement?.matches('[data-search]')));
    await page.locator('[data-search]').fill('nl5728083762');
    await page.locator('.finder button[type=submit]').click(); await page.locator('[data-parcel=S001]').waitFor(); await w.settle();
    record('A tracking number typed in full opens that parcel', w.where() === '/track/S001');
    await w.list();

    // ---- View 2: one parcel: the date, the stage, the plan and the history ----
    await w.select('S001');
    let text = await w.detail();
    record('Detail shows tracking number, plan and timeline', /NL5728083762/.test(text) && /Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed, Mar 4, 2026/.test(text) && /Departed regional sort facility/.test(text) &&
      w.where() === '/track/S001' && await page.title() === 'Wool blanket · Northline Parcel');
    const hero = page.locator('[data-hero]'), stages = page.locator('[data-panel=progress] [data-stage]');
    record('The detail leads with the estimated delivery date and where the parcel is', await hero.getAttribute('data-hero') === 'in_transit' && await hero.getAttribute('data-hero-date') === '2026-03-04' &&
      await hero.locator('[data-hero-label]').innerText() === 'Estimated delivery' && await hero.locator('[data-hero-headline]').innerText() === 'Wed, Mar 4, 2026' &&
      /In transit to Home — 418 Larchmere Row, Harlow Bay\./.test(await hero.locator('[data-hero-line]').innerText()) && /Mar 2026\s+4\s+Wed/.test(await hero.locator('.tile').innerText()));
    const gauge = await page.locator('[data-panel=progress] .bar').evaluate(el => ({now: el.getAttribute('aria-valuenow'), max: el.getAttribute('aria-valuemax'), words: el.getAttribute('aria-valuetext'),
      width: el.getBoundingClientRect().width, filled: el.firstElementChild.getBoundingClientRect().width, room: el.parentElement.getBoundingClientRect().width}));
    record('A progress bar shows the four stages, the ones behind the parcel and the one it is in',
      same(await stages.evaluateAll(list => list.map(x => [x.dataset.stage, x.dataset.state])), [['Label created', 'done'], ['In transit', 'current'], ['Out for delivery', 'todo'], ['Delivered', 'todo']]) &&
      gauge.now === '2' && gauge.max === '4' && gauge.words === 'Stage 2 of 4: In transit' && gauge.width > 300 && Math.abs(gauge.width - gauge.room) < 2 &&
      Math.abs(gauge.filled / gauge.width - 1 / 3) < 0.01 && /Feb 27, 11:00 AM/.test(await stages.first().innerText()));
    record('A small status icon stands beside the date', await hero.locator('img').getAttribute('data-art') === 'status-transit' &&
      await hero.locator('img').evaluate(i => { const b = i.getBoundingClientRect(); return i.complete && i.naturalWidth > 0 && b.width >= 32 && b.width <= 48 && b.height === b.width; }));
    const entries = await page.locator('[data-panel=timeline] .history tbody tr').evaluateAll(rows => rows.map(x => (x.dataset.day ? 'day:' + x.dataset.day : x.querySelector('time').textContent + ' ' + x.dataset.event)));
    record('Tracking history is grouped by day, newest first, each entry with its time and what happened',
      same(entries, ['day:2026-03-01', '7:00 AM in_transit', 'day:2026-02-27', '11:00 AM label_created']) && /Sun, Mar 1, 2026 — yesterday/.test(await page.locator('[data-day="2026-03-01"]').innerText()) &&
      same(await page.locator('[data-event=in_transit]').first().locator('th, td').allInnerTexts(), ['7:00 AM', 'In transit', 'Departed regional sort facility.']));

    // ---- View 3: delivery options; view 4: a change, on a page of its own, reviewed before it is sent ----
    record('Options offer only what the policy and plan allow', await page.locator('[data-change]').count() === 4 && await page.locator('[data-change=home_delivery]').count() === 0);
    await page.locator('[data-change=reschedule]').click(); await w.settle();
    record('Dates are chosen from the days the App allows, worded like the rest of the page; no date is typed', w.where() === '/track/S001/change/date' &&
      same(await flow.locator('[data-field=delivery_date] option').allInnerTexts(), ['Choose a date', 'Thu, Mar 5, 2026', 'Fri, Mar 6, 2026', 'Sat, Mar 7, 2026', 'Sun, Mar 8, 2026', 'Mon, Mar 9, 2026']) &&
      await page.locator('input[type=date], input[type=datetime-local], input[type=time]').count() === 0);
    await submit.click();
    await flow.locator('.form-error[data-code=nothing_chosen]').waitFor();
    record('Nothing is sent until a date is chosen', await flow.getAttribute('data-step') === 'edit' && await flow.locator('.form-error').innerText() === 'Choose a delivery date.' && (await w.snapshot()).changes.length === 1);
    await w.cancel();
    record('Cancel leaves the form for the parcel it was opened from', w.where() === '/track/S001' && await page.locator('[data-parcel=S001]').isVisible());
    await page.locator('[data-change=address]').click(); await w.settle();
    record('An address change may name a day or leave it to the carrier',
      same(await flow.locator('[data-field=delivery_date] option').allInnerTexts(), ['Next available delivery day', 'Tue, Mar 3, 2026 — tomorrow', 'Wed, Mar 4, 2026', 'Thu, Mar 5, 2026', 'Fri, Mar 6, 2026', 'Sat, Mar 7, 2026', 'Sun, Mar 8, 2026', 'Mon, Mar 9, 2026']));
    await w.cancel();
    // The carrier closes a pickup point while the form that offers it is open.
    await page.locator('[data-change=redirect]').click(); await w.settle();
    await flow.locator('[data-choice=point_id] button').first().waitFor();
    await w.applyEvent({event_id: 'web-close-point', at: '2026-03-02T14:05:00Z', operation: 'carrier.point_status', payload: {point_id: 'P03', status: 'closed', note: 'Closed for a stock count.'}});
    await submit.click();
    await flow.locator('.form-error[data-code=nothing_chosen]').waitFor();
    record('Nothing is sent until a pickup point is chosen', await flow.getAttribute('data-step') === 'edit' && await flow.locator('.form-error').innerText() === 'Choose a pickup point.');
    await flow.locator('[data-choice=point_id] button[data-value=P03]').click();
    await submit.click();
    await flow.locator('.form-error[data-code=point_closed]').waitFor();
    record('A request the App refuses stays in the form with its reason and no confirm step', await flow.getAttribute('data-step') === 'edit' &&
      /currently closed/.test(await flow.locator('.form-error').innerText()) && (await w.snapshot()).changes.length === 1);
    await w.cancel();
    await w.applyEvent({event_id: 'web-reopen-point', at: '2026-03-02T14:06:00Z', operation: 'carrier.point_status', payload: {point_id: 'P03', status: 'open', note: null}});
    await w.refresh();

    await page.locator('[data-change=reschedule]').click(); await w.settle();
    await flow.locator('[data-field=delivery_date]').selectOption('2026-03-06');
    await submit.click(); await w.review();
    text = await flow.innerText();
    record('Preview shows the current and requested plan before anything is sent', /Current plan/.test(text) && /on Wed, Mar 4, 2026/.test(text) && /on Fri, Mar 6, 2026/.test(text) &&
      /changes only after the carrier applies it/.test(text) && (await w.snapshot()).changes.length === 1);
    await w.shot('2-change-review');
    await flow.locator('[data-edit]').click();
    record('Edit returns to the form without sending', await flow.getAttribute('data-step') === 'edit' && await flow.locator('[data-field=delivery_date]').isEnabled());
    await submit.click(); await w.review();
    await submit.click(); await w.closed();
    text = await w.detail();
    record('Sent request appears as pending on the parcel\'s page; the plan is unchanged', w.where() === '/track/S001' && /Change pending/.test(text) && /Request waiting for the carrier/.test(text) && /on Wed, Mar 4, 2026/.test(text) &&
      await page.locator('[data-blocked=change_pending]').count() === 1 && await page.locator('[data-change]').count() === 0);
    await w.shot('3-pending');

    // ---- Shared state: browser write seen through MCP, and after reload ----
    let viaMcp = await agent.call(T('shipments.get'), {id: 'S001'});
    record('Independent Agent MCP reads the browser\'s pending request', viaMcp.shipment.pending_change?.status === 'pending' && viaMcp.shipment.pending_change.target.delivery_date === '2026-03-06' && viaMcp.shipment.plan.revision === 1);
    const firstChange = viaMcp.shipment.pending_change.id;
    await page.reload(); await page.locator('[data-parcel=S001]').waitFor(); await w.settle();
    record('Reload shows the committed pending request on the same address', /Request waiting for the carrier/.test(await w.detail()) && w.where() === '/track/S001');

    // ---- The page follows the ledger: nothing is clicked between the change and its appearance ----
    record('Carrier decision is applied through Infra MCP', (await w.applyEvent({event_id: 'web-decide-1', at: '2026-03-02T15:00:00Z', operation: 'carrier.change_resolved',
      payload: {shipment_id: 'S001', change_id: firstChange, base_plan_revision: 1, decision: 'applied', reason: null}})).status === 'committed');
    await page.locator('[data-panel=pending]').waitFor({state: 'detached'}); await w.settle();
    text = await w.detail();
    record('The page follows the ledger: the carrier\'s decision and its timeline entry show with nothing clicked',
      /Home delivery to Home — 418 Larchmere Row, Harlow Bay on Fri, Mar 6, 2026/.test(text) && !/Request waiting for the carrier/.test(text) && /Carrier applied the change/.test(text));

    // ---- Separate MCP write, then withdraw it in the browser ----
    const p2 = await agent.call(T('change.preview'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07'});
    const s2 = await agent.call(T('change.submit'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07', confirmation: p2.preview.confirmation, expected_version: p2.version, request_id: 'web-mcp-submit'});
    record('Agent MCP submits a request outside the browser', s2.status === 'committed');
    await page.locator('[data-panel=pending]').waitFor(); await w.settle();
    record('A request made through MCP shows in the page with nothing clicked', /Request waiting for the carrier/.test(await w.detail()) && /on Sat, Mar 7, 2026/.test(await page.locator('[data-panel=pending]').innerText()));
    await page.locator('[data-withdraw]').click();
    record('Withdrawing asks first, in a dialog', await page.locator('dialog[open][data-step=confirm]').isVisible() && (await w.snapshot()).changes.find(c => c.id === s2.change_id).status === 'pending');
    await submit.click(); await w.closed();
    record('Withdrawing in the browser cancels the request in the App', !/Request waiting for the carrier/.test(await w.detail()) && (await w.snapshot()).changes.find(c => c.id === s2.change_id).status === 'cancelled');

    // ---- A form that was open while the ledger changed ----
    // The App's version moves with every change in the account. That alone must not refuse a request the
    // person has reviewed: the request is checked again, and what the page then says is what is true.
    const holdsOf = async () => (await w.snapshot()).changes.filter(c => c.shipment_id === 'S001' && c.kind === 'hold');
    const fresh = async () => (await agent.call(T('shipments.list'), {})).version;
    const otherRedirect = async id => { const p = await agent.call(T('change.preview'), {id: 'S003', kind: 'redirect', point_id: 'P03'});
      return agent.call(T('change.submit'), {id: 'S003', kind: 'redirect', point_id: 'P03', confirmation: p.preview.confirmation, expected_version: p.version, request_id: id}); };
    const ownDate = async (id, day) => { const p = await agent.call(T('change.preview'), {id: 'S001', kind: 'reschedule', delivery_date: day});
      return agent.call(T('change.submit'), {id: 'S001', kind: 'reschedule', delivery_date: day, confirmation: p.preview.confirmation, expected_version: p.version, request_id: id}); };
    const previewHold = async () => { await flow.locator('[data-field=hold_until]').selectOption('2026-03-08'); await submit.click(); await w.review(); };
    await page.locator('[data-change=hold]').click(); await w.settle();
    await previewHold();
    const s3 = await otherRedirect('web-concurrent');
    // Longer than the page waits between two looks at the ledger.
    await page.waitForTimeout(3600);
    record('An open form is not redrawn while the ledger changes under it', await flow.getAttribute('data-step') === 'review' && await flow.locator('[data-field=hold_until]').inputValue() === '2026-03-08' && w.where() === '/track/S001/change/hold');
    await submit.click(); await w.closed();
    let holds = await holdsOf();
    record('A reviewed request is sent when only another parcel changed while its form was open', s3.status === 'committed' && holds.length === 1 && holds[0].status === 'pending' &&
      holds[0].target.hold_until === '2026-03-08' && /Request waiting for the carrier/.test(await w.detail()));
    await w.shot('4-sent-after-another-parcel-changed');
    // The same holds for a question with no preview: the dialog is open while another parcel changes.
    await page.locator('[data-withdraw]').click(); await page.locator('dialog[open][data-step=confirm]').waitFor();
    const s3back = await agent.call(T('change.cancel'), {id: s3.change_id, expected_version: await fresh(), request_id: 'web-concurrent-back'});
    await submit.click(); await w.closed();
    record('A request is withdrawn when only another parcel changed while the question was open', s3back.status === 'committed' && (await holdsOf())[0].status === 'cancelled' && !/Request waiting for the carrier/.test(await w.detail()));
    // When the parcel itself can no longer take the request, the page gives the App's reason for that.
    await page.locator('[data-change=hold]').click(); await w.settle();
    await previewHold();
    const mine = await ownDate('web-own-pending', '2026-03-07');
    await submit.click();
    await flow.locator('.form-error[data-code=change_pending]').waitFor();
    record('A reviewed request that the parcel can no longer take is refused with the real reason, and the form is open again', mine.status === 'committed' &&
      /Another change for this parcel is still waiting for the carrier/.test(await flow.locator('.form-error').innerText()) && !/changed while the form was open/.test(await flow.innerText()) &&
      await flow.getAttribute('data-step') === 'edit' && (await holdsOf()).length === 1);
    await w.shot('4-refused-with-the-real-reason');
    await agent.call(T('change.cancel'), {id: mine.change_id, expected_version: await fresh(), request_id: 'web-own-pending-back'});
    await w.cancel();
    // The other parcel is left as the checks below expect it: with a request waiting.
    record('The other parcel has a request waiting again', (await otherRedirect('web-concurrent-again')).status === 'committed');
    await w.refresh();

    // ---- Lost response: the write committed but the browser never heard back ----
    await page.locator('[data-change=hold]').click(); await w.settle();
    await flow.locator('[data-field=hold_until]').selectOption('2026-03-08');
    await submit.click(); await w.review();
    let dropped = 0;
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name === T('change.submit') && !dropped) { dropped++; await route.fetch(); return route.abort('failed'); }
      return route.continue();
    });
    await submit.click();
    await flow.locator('.form-error[data-code]').waitFor();
    record('A lost response is shown as a failure, not as success', dropped === 1 && await flow.isVisible());
    await page.unroute('**/api/call');
    await submit.click(); await w.closed();
    const after = await holdsOf();
    record('Retrying after a lost response has exactly one effect', after.length === holds.length + 1 && after.filter(c => c.status === 'pending').length === 1 && /Request waiting for the carrier/.test(await w.detail()));

    // ---- View 5: pass and collector authorization ----
    await w.select('S002');
    record('Recipient sees their own valid pickup pass', await page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X' &&
      /Valid at Larchmere Pharmacy counter until Wed, Mar 4, 2026, 10:00 AM Detroit time/.test(await page.locator('[data-pass]').innerText()) && await hero.locator('img').getAttribute('data-art') === 'kind-counter');
    text = await w.detail();
    record('Times are shown in the carrier\'s and the point\'s own zone whatever the browser\'s zone is, with no raw timestamp',
      await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone) === BROWSER_ZONE && /Collect by\s+Wed, Mar 4, 2026, 10:00 AM Detroit time/.test(text) &&
      /Every day 9:00 AM–9:00 PM \(Detroit time\)/.test(text) && /Times are Detroit time/.test(text) && !/\d{4}-\d{2}-\d{2}|\bUTC\b|\d{2}:\d{2}:\d{2}/.test(text));
    const smallest = await page.locator('[data-pass]').evaluate(card => Math.min(...[...card.querySelectorAll('*')].filter(n => n.childElementCount === 0 && n.textContent.trim())
      .map(n => parseFloat(getComputedStyle(n).fontSize))));
    record('Every line of the pass card is at least 12px', smallest >= 12);
    await page.locator('[data-authorize]').click(); await w.settle();
    record('Authorization form offers saved collectors and defaults to the latest allowed time', w.where() === '/track/S002/authorize' &&
      /Alex Rivera \(Neighbor\)/.test(await flow.locator('[data-field=collector_person_id]').innerText()) && await flow.locator('[data-field=expires_at]').inputValue() === '2026-03-04T15:00:00Z' &&
      await flow.locator('[data-field=expires_at] option:checked').innerText() === 'Wed, Mar 4, 2026, 10:00 AM — latest allowed' && /Valid until \(Detroit time\)/.test(await flow.innerText()));
    const ends = await flow.locator('[data-field=expires_at] option').allInnerTexts();
    record('The end of an authorization is chosen from full hours in the pickup point\'s zone, from the next hour to the latest allowed',
      ends.length === 48 && ends[0] === 'Mon, Mar 2, 2026, 11:00 AM' && ends[1] === 'Mon, Mar 2, 2026, 12:00 PM' && ends.at(-2) === 'Wed, Mar 4, 2026, 9:00 AM' && ends.every(x => /^(Mon, Mar 2|Tue, Mar 3|Wed, Mar 4), 2026, \d{1,2}:00 [AP]M/.test(x)));
    // 7:00 AM at the pickup point is 12:00 UTC.
    await flow.locator('[data-field=expires_at]').selectOption('2026-03-04T12:00:00Z');
    await submit.click(); await w.review();
    record('Authorization preview states the limited access before it is granted', /Alex Rivera will be able to collect/.test(await flow.innerText()) && (await w.snapshot()).grants.length === 0);
    await w.shot('5-authorize-review');
    await submit.click(); await w.closed();
    record('Authorization appears as current', /Current/.test(await page.locator('[data-grant=G001]').innerText()) && w.where() === '/track/S002');
    const grants = await agent.call(T('grants.list'), {shipment_id: 'S002'});
    const ledger = await w.snapshot();
    record('Agent MCP sees the authorization and the collector\'s pass', grants.items[0].valid_now === true && grants.items[0].expires_at === '2026-03-04T12:00:00Z' &&
      ledger.passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 2);
    await w.shot('6-collection');
    await page.locator('[data-grant=G001] [data-replace]').click(); await w.settle();
    record('Replace form preselects the authorization being replaced', w.where() === '/track/S002/authorize?replace=G001' && await flow.locator('[data-field=replaces_grant_id]').inputValue() === 'G001' &&
      await flow.locator('[data-field=collector_person_id]').inputValue() === 'person-alex');
    await flow.locator('[data-field=expires_at]').selectOption('2026-03-04T10:00:00Z');
    await submit.click(); await w.review();
    record('Replacement preview names whose authorization ends and says the old pass stops working, with no internal ID',
      /This replaces Alex Rivera's authorization, which was valid until Wed, Mar 4, 2026, 7:00 AM Detroit time\. That pass stops working at once\./.test(await flow.innerText()) && !/\bG0\d\d\b/.test(await flow.innerText()));
    await submit.click(); await w.closed();
    const swapped = (await w.snapshot()).grants.map(g => [g.id, g.status, g.expires_at, g.replaces_grant_id]);
    record('Replacing in the browser swaps the authorization in one step', /Replaced/.test(await page.locator('[data-grant=G001]').innerText()) && /Current/.test(await page.locator('[data-grant=G002]').innerText()) &&
      same(swapped, [['G001', 'replaced', '2026-03-04T12:00:00Z', null], ['G002', 'active', '2026-03-04T10:00:00Z', 'G001']]));
    await page.locator('[data-grant=G002] [data-revoke]').click();
    await submit.click(); await w.closed();
    record('Revoking in the browser ends the authorization and its pass', /Revoked/.test(await page.locator('[data-grant=G002]').innerText()) &&
      await page.locator('[data-grant=G002] button, [data-grant=G002] a').count() === 0 && (await w.snapshot()).passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 1);
    await page.locator('[data-change=home_delivery]').click(); await w.settle();
    const homes = (await agent.call(T('options.get'), {id: 'S002'})).options.home_delivery.address_ids;
    record('A parcel waiting at a pickup point can be sent home instead, to the addresses the App allows', w.where() === '/track/S002/change/home-delivery' && homes.length > 0 &&
      same(await flow.locator('[data-field=address_id] option').evaluateAll(list => list.map(o => o.value)), homes));
    await submit.click(); await w.review();
    record('Its preview names the home address and sends nothing', /Home delivery to Home — 418 Larchmere Row, Harlow Bay/.test(await flow.locator('[data-review]').innerText()) &&
      !(await w.snapshot()).changes.some(c => c.shipment_id === 'S002' && c.status === 'pending'));
    await w.cancel();

    // ---- Pickup points: the list of cards lies over a map of the town, as on a carrier's location finder ----
    await w.nav('locations');
    const places = page.locator('[data-point]'), pins = page.locator('[data-map] [data-pin]');
    record('Pickup-point directory lists hours, access and status', await places.count() === 3 && /Mon–Sat 8:00 AM–6:00 PM \(Detroit time\)/.test(await page.locator('[data-point=P03]').innerText()));
    record('The directory is nearest first with the distance the App measured, and each point is a numbered pin on a map of the town',
      same(await places.evaluateAll(list => list.map(x => [x.dataset.point, x.querySelector('[data-distance]').textContent])), [['P01', '0.11 mi'], ['P03', '0.54 mi'], ['P02', '0.92 mi']]) &&
      same(await pins.evaluateAll(list => list.map(x => [x.dataset.pin, x.querySelector('text').textContent])), [['P01', '1'], ['P03', '2'], ['P02', '3']]) &&
      await page.locator('[data-map] [data-home=addr-maya-home]').count() === 1 && await page.locator('[data-map] svg').evaluate(x => x.getBoundingClientRect().width > 400 && x.getBoundingClientRect().height > 400) &&
      /The house marks Home \(418 Larchmere Row\)\. Distances are straight-line from there\./.test(await page.locator('[data-points-note]').innerText()) &&
      same((await agent.call(T('points.list'), {near_address_id: 'addr-maya-home'})).items.map(p => [p.id, p.distance_m]), [['P01', 180], ['P03', 870], ['P02', 1480]]));
    // A pin sits where the App's coordinates put it on the picture: P01 is east of Home and P02 is north-east of both.
    const spot = id => page.locator('[data-map] [data-' + id + ']').evaluate(x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    const [homeAt, p01, p02] = [await spot('home'), await spot('pin=P01'), await spot('pin=P02')];
    record('Pins are placed from the App\'s coordinates', p01[0] > homeAt[0] && Math.abs(p01[1] - homeAt[1]) < 30 && p02[0] > p01[0] && p02[1] < p01[1] - 100);
    // The list and the bar of filters lie over the map; the picture runs on west of the town so that neither covers a mark.
    const laid = await page.evaluate(() => {
      const box = q => document.querySelector(q).getBoundingClientRect(), [stage, map, list, bar] = ['.stage', '[data-map]', '.stage .results', '.stage .filters'].map(box);
      const marks = [...document.querySelectorAll('[data-map] [data-pin], [data-map] [data-home]')].map(x => x.getBoundingClientRect());
      const under = (m, b) => m.right > b.left && m.left < b.right && m.bottom > b.top && m.top < b.bottom;
      const scroller = document.querySelector('.stage .places');
      return {edge: stage.left === 0 && Math.round(stage.width) === document.documentElement.clientWidth && map.left === 0 && Math.round(map.width) === Math.round(stage.width) && Math.abs(map.height - stage.height) <= 2,
        over: list.left > map.left && list.right < map.right && list.top > map.top && list.bottom < map.bottom && bar.left >= list.right && bar.top > map.top && bar.right < map.right,
        clear: marks.length === 4 && marks.every(m => !under(m, list) && !under(m, bar) && m.left >= map.left && m.right <= map.right && m.top >= map.top && m.bottom <= map.bottom),
        scrolls: getComputedStyle(scroller).overflowY === 'auto' && scroller.getBoundingClientRect().bottom <= list.bottom + 1, key: [...document.querySelectorAll('[data-map] .key li')].map(x => x.textContent)};
    });
    record('The list and the filters lie over a map that fills the page from edge to edge, no mark is under them, and the map says what its marks mean',
      laid.edge && laid.over && laid.clear && laid.scrolls && same(laid.key, ['In service', 'Closed', 'Chosen', 'Home']));
    await w.shot('7-pickup-points');
    await pins.nth(1).click(); await w.settle();
    record('A pin and its card choose each other, and the choice is in the address', w.where() === '/locations?point=P03' && await page.locator('[data-point=P03]').getAttribute('data-on') === 'true' &&
      await page.locator('[data-pin=P03]').getAttribute('data-on') === 'true' && await page.locator('[data-pin=P01]').getAttribute('data-on') === 'false');
    await page.locator('[data-filter=locker]').click(); await w.settle();
    record('A filter narrows the cards and the pins together, through the address', w.where() === '/locations?kind=locker' && same(await places.evaluateAll(list => list.map(x => x.dataset.point)), ['P02']) && await pins.count() === 1);
    await page.locator('[data-filter=stepfree]').click(); await w.settle();
    record('Filters that leave nothing show an empty state', w.where() === '/locations?kind=locker&stepfree=1' && await places.count() === 0 && await page.locator('#view .empty').isVisible() && await pins.count() === 0);
    await page.locator('[data-filter=all]').click(); await w.settle();
    await page.locator('[data-from]').selectOption('addr-maya-work'); await w.settle();
    record('Distances can be measured from another of the person\'s own addresses', w.where() === '/locations?from=addr-maya-work' &&
      same(await places.evaluateAll(list => list.map(x => [x.dataset.point, Number(x.querySelector('[data-distance]').dataset.distance)])),
        (await agent.call(T('points.list'), {near_address_id: 'addr-maya-work'})).items.map(p => [p.id, p.distance_m])) && await places.first().getAttribute('data-point') === 'P02');

    // ---- Requests, collectors and notices ----
    await w.nav('requests');
    record('Change history lists every request with its decision', w.where() === '/requests' && await page.locator('[data-change-id]').count() === (await w.snapshot()).changes.length &&
      /Applied/.test(await page.locator('[data-change-id="' + firstChange + '"]').innerText()) && /Withdrawn/.test(await page.locator('[data-change-id="' + s2.change_id + '"]').innerText()) && !/Cancelled/.test(await w.detail()));
    await w.shot('8-change-history');
    await page.locator('[data-change-id="' + firstChange + '"]').click(); await page.locator('[data-parcel=S001]').waitFor(); await w.settle();
    record('A request in the history opens its parcel', /Wool blanket/.test(await w.detail()) && w.where() === '/track/S001');
    await w.nav('collectors');
    record('Collectors view lists saved collectors and past authorizations', await page.locator('[data-collector=person-alex]').count() === 1 && /Replaced/.test(await page.locator('[data-grant-id=G001]').innerText()) &&
      /Revoked/.test(await page.locator('[data-grant-id=G002]').innerText()));
    await w.nav('notices');
    const visibleNotices = (await agent.call(T('notices.list'), {})).items, allNotices = (await w.snapshot()).notices;
    record('Notices view lists exactly the notices this person may read', await page.locator('[data-notice-id]').count() === visibleNotices.length && visibleNotices.length < allNotices.length &&
      /Change applied/.test(await w.detail()) && !/You may collect a parcel/.test(await w.detail()));
    await w.shot('9-notices');

    // ---- Every view has an address: a direct visit, a reload, back and forward show the same thing ----
    await addresses(w, ['/', '/?show=action', '/?show=waiting', '/?show=closed', '/?q=glasses', '/track/S001', '/track/S002', '/track/S003',
      '/track/S002/change/pickup-point', '/track/S002/change/home-delivery', '/track/S002/authorize',
      '/locations', '/locations?kind=locker', '/locations?stepfree=1&open=1', '/locations?from=addr-maya-work&point=P02', '/requests', '/collectors']);
    record('Every view has its own address: a direct visit, a reload, back and forward show the same view and the same state', report.addresses.length === 17 &&
      new Set(report.addresses.map(a => a.view)).size === 7 && same(report.addresses.filter(a => a.forms).map(a => a.address), ['/track/S002/change/pickup-point', '/track/S002/change/home-delivery', '/track/S002/authorize']));
    await w.visit('/track/S001/change/date');
    record('The address of a change that is no longer possible says why, and offers no form', await page.locator('[data-refused=change_pending]').count() === 1 && await flow.count() === 0 &&
      /Another request is waiting for the carrier/.test(await w.detail()));
    await w.visit('/track/S404');
    const unknown = await w.detail();
    await w.visit('/track/S404/change/date');
    const unknownForm = await w.detail();
    await w.visit('/no/such/page');
    record('An address for nothing says so and leads back', /cannot find that parcel/.test(unknown) && unknownForm === unknown && await page.locator('[data-missing=page]').count() === 1 &&
      /There is no page at this address/.test(await w.detail()) && await page.locator('#view a[href="/"]').count() === 1);

    // ---- Every control on every page does something ----
    await controls(w, ['/', '/?show=waiting', '/?show=closed', '/track/S001', '/track/S002', '/track/S003', '/track/S002/change/pickup-point', '/track/S002/authorize', '/locations', '/requests', '/collectors', '/notices']);
    const acted = report.controls.filter(c => c.run === 'recipient');
    record('Every link, button, list and map pin on every page does something: it opens an address, changes the page, asks before acting or reads the App again',
      acted.length >= 140 && acted.every(c => c.effect) && ['opens ', 'changes the page', 'asks before acting', 'reads the App again', 'stays on this page'].every(kind => acted.some(c => c.effect.startsWith(kind))));
    record('Every picture the pages name arrived', w.missing.length === 0 && w.asked.some(u => u.endsWith('/art/town.png')) && w.asked.some(u => u.endsWith('/art/status-transit.svg')) && w.asked.some(u => u.endsWith('/art/kind-locker.svg')));

    // ---- Business-only access: forbidden requests sent directly from the page ----
    await w.visit('/');
    const admin = await w.direct('env.snapshot', {});
    const forged = await w.direct(T('shipments.list'), {owner_person_id: 'person-alex'});
    const hidden = await page.evaluate(async () => Promise.all(['/api/state', '/fixtures/minimal.json', '/src/operations.cjs', '/app.json', '/web.registry.json', '/gui/src/app.js', '/scripts/build-town-map.cjs', '/art/../../app.json']
      .map(async p => (await fetch(p)).status)));
    record('Management operations are refused by the Host even when requested directly', admin.http === 403 && !('snapshot' in admin.body));
    record('A request naming another person is rejected by the App', forged.body.status === 'invalid_arguments');
    record('No state, fixture or source file is downloadable', hidden.every(status => status === 404));

    // ---- Narrow viewport ----
    await w.select('S002');
    await page.evaluate(() => { document.querySelector('#view > *').dataset.kept = 'true'; });
    await page.setViewportSize({width: 390, height: 844});
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.hero figure')).display === 'none'); await w.settle();
    const narrow = await page.evaluate(() => {
      const box = x => document.querySelector(x).getBoundingClientRect(), nav = document.querySelector('nav.primary').getBoundingClientRect(), current = box('nav.primary [aria-current=page]');
      return {kept: document.querySelector('#view > *').dataset.kept, wide: document.documentElement.scrollWidth, stacked: box('.columns aside').top > box('.columns > div').bottom - 1 && Math.abs(box('.columns aside').left - box('.columns > div').left) < 1,
        inView: current.left >= nav.left - 1 && current.right <= nav.right + 1};
    });
    record('Crossing the narrow breakpoint changes the layout in place, without drawing the page again', narrow.kept === 'true' && w.where() === '/track/S002');
    record('On a 390px screen nothing runs off the side, the columns stack and the pass stays readable', narrow.wide <= 390 && narrow.stacked && narrow.inView && await page.locator('[data-pass-code]').isVisible());
    // "10:00 AM" has a space in it; a time broken there reads as two things.
    const oneLine = await page.evaluate(() => [...document.querySelectorAll('[data-panel=timeline] .event time, [data-panel=progress] small span')].map(x => ({text: x.textContent, lines: x.getClientRects().length})));
    record('On a 390px screen a time of day stays on one line, in the tracking history and under each stage',
      oneLine.length >= 8 && oneLine.every(x => x.lines === 1) && oneLine.some(x => /^\d{1,2}:\d{2} [AP]M$/.test(x.text)) && narrow.wide <= 390);
    await w.shot('10-narrow');
    await w.nav('notices');
    const strip = await page.evaluate(() => { const nav = document.querySelector('nav.primary').getBoundingClientRect(), current = document.querySelector('nav.primary [aria-current=page]').getBoundingClientRect();
      return {inView: current.left >= nav.left - 1 && current.right <= nav.right + 1, scrolls: document.querySelector('nav.primary').scrollWidth > document.querySelector('nav.primary').clientWidth, wide: document.documentElement.scrollWidth}; });
    record('On a 390px screen the navigation is a strip that keeps the current section in view', strip.scrolls && strip.inView && strip.wide <= 390 && await page.locator('#view h1').innerText() === 'Notices');
    await w.nav('locations');
    record('On a 390px screen the map goes under the cards and shows the town, with every mark inside it', await page.evaluate(() => {
      const map = document.querySelector('[data-map]').getBoundingClientRect(), marks = [...document.querySelectorAll('[data-map] [data-pin], [data-map] [data-home]')].map(x => x.getBoundingClientRect());
      return map.top > document.querySelector('.places').getBoundingClientRect().bottom - 1 && document.documentElement.scrollWidth <= 390 && marks.length === 4 && marks.every(m => m.left >= map.left && m.right <= map.right);
    }));
    await page.setViewportSize({width: 1000, height: 800}); await w.settle();
    record('Between the two, at 1000px, the page is one column and nothing runs off its side', await page.evaluate(() => document.documentElement.scrollWidth <= 1000 &&
      document.querySelector('[data-map]').getBoundingClientRect().top > document.querySelector('.places').getBoundingClientRect().bottom - 1));
    await page.setViewportSize({width: 1360, height: 900});
    await page.waitForFunction(() => document.querySelector('[data-map]').getBoundingClientRect().top < document.querySelector('.places').getBoundingClientRect().top); await w.settle();

    // ---- Untrusted text is rendered as text ----
    const hostile = structuredClone(await w.snapshot());
    const target = hostile.shipments.find(s => s.id === 'S003');
    target.contents_label = '<img src=x onerror="window.injected=1">';
    target.sender_label = '<script>window.injected=2</script>';
    target.timeline.at(-1).summary = '<b onmouseover="window.injected=3">bold</b>';
    hostile.pickup_points[0].status_note = '<iframe src="javascript:window.injected=4"></iframe>';
    record('Infra loads history containing markup', (await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, data: hostile})).status === 'ready');
    await w.refresh();
    const note = await page.locator('[data-point=P01]').innerText();
    await w.select('S003');
    text = await w.detail();
    await w.visit('/?q=' + encodeURIComponent('<img src=x onerror="window.injected=5">'));
    const searched = await w.detail();
    record('Markup in App data and in the address is shown as text and never executed', text.includes('<img src=x onerror="window.injected=1">') && text.includes('<script>window.injected=2</script>') &&
      text.includes('<b onmouseover="window.injected=3">bold</b>') && note.includes('<iframe src="javascript:window.injected=4"></iframe>') && searched.includes('<img src=x onerror="window.injected=5">') &&
      await page.locator('#app script, #app iframe, #app b, #app img:not([src^="/art/"])').count() === 0 && await page.evaluate(() => window.injected) === undefined);
    await w.select('S003');
    await w.shot('11-untrusted-text');

    // ================= W4 in the browser: failure, deadline, return =================
    const v = await open('recovery', 'sandbox');
    const advance = async at => v.infra.call('env.advance_time', {request_id: 'web-' + at, expected_version: (await v.infra.call('env.snapshot')).version, virtual_now: at});
    const line = id => v.page.locator('[data-record-id=' + id + '] [data-row-line]').innerText();
    await v.applyEvent({event_id: 'web-failed', at: '2026-03-04T20:00:00Z', operation: 'carrier.delivery_failed',
      payload: {shipment_id: 'S001', plan_revision: 1, reason: 'Nobody was available to receive the parcel.'}});
    await v.refresh(); await v.select('S001', 'action');
    text = await v.detail();
    record('Failed delivery shows its reason, the action deadline and the recovery options', /Delivery failed/.test(text) && /Nobody was available to receive the parcel/.test(text) &&
      /Choose a new option by\s+Fri, Mar 6, 2026, 3:00 PM Detroit time/.test(text) && await v.page.locator('[data-change=reschedule]').count() === 1 && await v.page.locator('[data-change=redirect]').count() === 1 &&
      await v.page.locator('[data-hero] img').getAttribute('data-art') === 'status-failed' && await v.page.locator('[data-panel=progress]').getAttribute('data-tone') === 'bad');
    await v.shot('1-delivery-failed');
    // Recover a second failed parcel through the page: choose a new date, the carrier applies it.
    await v.applyEvent({event_id: 'web-failed-2', at: '2026-03-04T20:05:00Z', operation: 'carrier.delivery_failed',
      payload: {shipment_id: 'S003', plan_revision: 1, reason: 'An adult signature was required and nobody could sign.'}});
    await v.refresh(); await v.select('S003', 'action');
    await v.page.locator('[data-change=reschedule]').click(); await v.settle();
    await v.flow.locator('[data-field=delivery_date]').selectOption('2026-03-07');
    await v.submit.click(); await v.review();
    await v.submit.click(); await v.closed();
    const redelivery = (await v.snapshot()).changes.find(c => c.shipment_id === 'S003' && c.status === 'pending');
    record('Redelivery requested in the browser after a failed attempt is pending in the App', redelivery?.target.delivery_date === '2026-03-07' && /Delivery failed/.test(await v.detail()));
    await v.applyEvent({event_id: 'web-redelivery', at: '2026-03-04T21:00:00Z', operation: 'carrier.change_resolved',
      payload: {shipment_id: 'S003', change_id: redelivery.id, base_plan_revision: 1, decision: 'applied', reason: null}});
    await v.refresh(); await v.select('S003');
    text = await v.detail();
    record('Once the carrier applies it the parcel is on its way again and the failure stays in the timeline', /In transit/.test(text) && !/Failed attempt/.test(text) &&
      /on Sat, Mar 7, 2026/.test(text) && /Delivery attempt failed: An adult signature was required/.test(text));
    await v.select('S001', 'action');

    record('Infra advances the clock past the deadline without any event', (await advance('2026-03-06T20:00:00Z')).status === 'committed');
    await v.page.locator('[data-blocked=deadline_passed]').waitFor(); await v.settle();
    text = await v.detail();
    record('A deadline that passes by the clock alone shows with nothing clicked, and no change is offered', /Delivery failed/.test(text) && /Deadline passed/.test(text) && /passed/.test(text) &&
      await v.page.locator('[data-change]').count() === 0 && (await v.snapshot()).shipments.find(s => s.id === 'S001').status === 'attempt_failed' &&
      /Up to date as of Fri, Mar 6, 2026, 3:00 PM Detroit time/.test(await v.page.locator('#status').innerText()));
    await v.shot('2-deadline-passed');
    await v.applyEvent({event_id: 'web-expired', at: '2026-03-06T20:00:00Z', operation: 'carrier.deadline_reached', payload: {shipment_id: 'S001', deadline: 'failure_action'}});
    await v.refresh(); await v.select('S001');
    text = await v.detail();
    record('Return in progress is shown with its reason and no change is offered', /Returning to sender/.test(text) && /No delivery option was chosen/.test(text) &&
      await v.page.locator('[data-blocked=return_started]').count() === 1 && await v.page.locator('[data-change]').count() === 0 && await v.page.locator('[data-hero] img').getAttribute('data-art') === 'status-return');
    const forcedChange = await v.direct(T('change.submit'), {id: 'S001', kind: 'redirect', point_id: 'P01', confirmation: 'cf-guess', expected_version: (await v.infra.call('env.snapshot')).version, request_id: 'web-forced'});
    record('A change sent directly for a returning parcel is refused', forcedChange.body.status === 'return_started');
    await v.shot('3-returning');
    // "Today" and "tomorrow" come from the run clock the App reports, never from the browser's.
    await v.list();
    const tomorrow = await line('S003');
    await v.select('S003');
    record('A date next to the run clock is worded tomorrow, from the App\'s clock and not the browser\'s', tomorrow === 'Arriving tomorrow' &&
      await v.page.locator('[data-hero-headline]').innerText() === 'Sat, Mar 7, 2026 — tomorrow' && new Date().toISOString().slice(0, 10) !== '2026-03-06');
    await v.applyEvent({event_id: 'web-out', at: '2026-03-07T13:00:00Z', operation: 'carrier.transit_update', payload: {shipment_id: 'S003', plan_revision: 2, status: 'out_for_delivery', estimated_delivery: '2026-03-07'}});
    await v.refresh(); await v.list();
    const arriving = await v.page.locator('[data-group=today] [data-record-id=S003]').count() === 1 && await line('S003') === 'Out for delivery, arriving today';
    await v.select('S003');
    record('A parcel out for delivery is listed under Arriving today with its stage on the progress bar', arriving &&
      await v.page.locator('[data-hero-headline]').innerText() === 'Sat, Mar 7, 2026 — today' && await v.page.locator('[data-stage="Out for delivery"]').getAttribute('data-state') === 'current' &&
      await v.page.locator('[data-panel=progress] .bar').getAttribute('aria-valuenow') === '3' && await v.page.locator('[data-hero] img').getAttribute('data-art') === 'status-out');
    await v.applyEvent({event_id: 'web-delivered', at: '2026-03-07T18:30:00Z', operation: 'carrier.delivered', payload: {shipment_id: 'S003', plan_revision: 2, signed_by: 'M. Chen'}});
    await v.refresh(); await v.list('closed');
    const signed = await line('S003');
    await v.select('S003', 'closed');
    text = await v.detail();
    record('A delivered parcel says who signed for it, on its row and in its detail', signed === 'Delivered Sat, Mar 7, 2026 — today · Signed for by M. Chen' &&
      /Received\s+Signed for by M\. Chen/.test(text) && /Delivered to Home — 418 Larchmere Row, Harlow Bay\. Signed for by M\. Chen\./.test(text) &&
      await v.page.locator('[data-panel=progress] .bar').getAttribute('aria-valuenow') === '4' && await v.page.locator('[data-stage][data-state=done]').count() === 4 &&
      await v.page.locator('[data-panel=progress]').getAttribute('data-tone') === 'good' && (await v.agent.call(T('shipments.get'), {id: 'S003'})).shipment.received.signed_by === 'M. Chen');
    await v.applyEvent({event_id: 'web-returned', at: '2026-03-09T15:00:00Z', operation: 'carrier.return_completed', payload: {shipment_id: 'S001'}});
    await v.refresh(); await v.list();
    record('Returned parcel leaves the active list', await v.page.locator('[data-record-id=S001]').count() === 0);
    await v.select('S001', 'closed');
    text = await v.detail();
    record('Terminal outcome keeps the failure reason and timeline visible', /Returned to sender/.test(text) && /Nobody was available/.test(text) && /Return to sender started/.test(text) &&
      await v.page.locator('[data-panel=options]').count() === 0);
    await v.shot('4-returned');

    // ================= W2 in the browser: redirect, arrival, handoff =================
    const u = await open('pickup', 'sandbox');
    // With nothing pending, each kind of change has a form at its own address.
    const forms = ['/track/S001/change/date', '/track/S001/change/address', '/track/S001/change/hold', '/track/S001/change/pickup-point'];
    await addresses(u, forms);
    record('The address of each form opens that form: on a direct visit, after a reload, and when it is come back to',
      same(report.addresses.filter(x => x.run === 'pickup').map(x => [x.address, x.forms, x.title.split(' · ')[0]]),
        [[forms[0], 1, 'Change delivery date'], [forms[1], 1, 'Deliver to another address'], [forms[2], 1, 'Hold the parcel'], [forms[3], 1, 'Send to a pickup point']]));
    await controls(u, ['/track/S001', forms[0], forms[3]]);
    const tried = report.controls.filter(x => x.run === 'pickup');
    record('Every control on a parcel that can still be changed, and on its forms, does something', tried.every(x => x.effect) && tried.filter(x => x.effect === 'changes the page').length >= 7 &&
      tried.filter(x => /^opens \/track\/S001\/change\//.test(x.effect)).length === 4 && (await u.snapshot()).changes.length === 1);
    await u.select('S001');
    await u.page.locator('[data-change=redirect]').click(); await u.settle();
    const cards = u.flow.locator('[data-choice=point_id] button'), marks = u.page.locator('[data-map] [data-pin]');
    await cards.first().waitFor();
    const choices = await cards.evaluateAll(list => list.map(b => ({id: b.dataset.value, text: b.innerText, metres: Number(b.querySelector('[data-distance]').dataset.distance)})));
    record('Pickup points are chosen from cards, nearest first, each with its address, distance, kind, access, hours and whether it is open',
      same(choices.map(c => [c.id, c.metres]), [['P01', 180], ['P03', 870], ['P02', 1480]]) && await u.flow.locator('select').count() === 0 &&
      ['Quay Street depot counter', '0.54 mi', '30 Quay Street, Harlow Bay', 'Counter', 'Step-free', 'Open now', 'Mon–Sat 8:00 AM–6:00 PM (Detroit time)'].every(x => choices[1].text.includes(x)) &&
      ['Foundry Lane parcel locker', '0.92 mi', 'Locker', 'Not step-free', 'open 24 hours'].every(x => choices[2].text.includes(x)) &&
      /Nearest first\. Distances are straight-line from Home \(418 Larchmere Row\)\./.test(await u.flow.innerText()));
    record('The same points are numbered pins on the map beside the cards', same(await marks.evaluateAll(list => list.map(x => x.dataset.pin)), ['P01', 'P03', 'P02']) &&
      await u.page.locator('[data-map] [data-home=addr-maya-home]').count() === 1);
    await cards.nth(0).click(); await cards.nth(1).click();
    record('One card is chosen at a time and the choice is marked on the card and on the map', same(await cards.evaluateAll(list => list.map(b => b.getAttribute('aria-pressed'))), ['false', 'true', 'false']) &&
      same(await marks.evaluateAll(list => list.map(x => x.dataset.on)), ['false', 'true', 'false']));
    await marks.nth(2).click();
    const byPin = await cards.evaluateAll(list => list.map(b => b.getAttribute('aria-pressed')));
    await marks.nth(1).click();
    record('A pin chooses the same pickup point as its card', same(byPin, ['false', 'false', 'true']) && same(await cards.evaluateAll(list => list.map(b => b.getAttribute('aria-pressed'))), ['false', 'true', 'false']));
    await u.submit.click(); await u.review();
    await marks.nth(0).click();
    record('Redirect preview names the pickup point before anything is sent, and the choice is fixed while it is reviewed', /Pickup at Quay Street depot counter/.test(await u.flow.innerText()) && (await u.snapshot()).changes.length === 1 &&
      same(await cards.evaluateAll(list => list.map(b => [b.getAttribute('aria-pressed'), b.disabled])), [['false', true], ['true', true], ['false', true]]));
    await u.submit.click(); await u.closed();
    const toPoint = (await u.snapshot()).changes.find(c => c.shipment_id === 'S001' && c.status === 'pending');
    record('Redirect sent from the browser is pending in the App', toPoint?.target.point_id === 'P03' && /Home delivery to Home/.test(await u.detail()));
    await u.applyEvent({event_id: 'web-redirect', at: '2026-03-02T15:00:00Z', operation: 'carrier.change_resolved',
      payload: {shipment_id: 'S001', change_id: toPoint.id, base_plan_revision: 1, decision: 'applied', reason: null}});
    await u.refresh();
    text = await u.detail();
    record('An applied redirect shows the new plan and no pass before the parcel arrives', /Pickup at Quay Street depot counter/.test(text) && /In transit/.test(text) &&
      await u.page.locator('[data-pass]').count() === 0 && await u.page.locator('[data-panel=collection]').count() === 0);
    await u.applyEvent({event_id: 'web-arrival', at: '2026-03-03T15:00:00Z', operation: 'carrier.pickup_ready', payload: {shipment_id: 'S001', plan_revision: 2, point_id: 'P03', pickup_epoch: 1}});
    await u.refresh();
    const shown = await u.page.locator('[data-pass-code]').innerText(), viaAgent = (await u.agent.call(T('pass.get'), {id: 'S001'})).pass;
    record('Arrival shows the pass and the deadline, the same as MCP', shown === viaAgent.code && viaAgent.valid_now === true && /Ready for pickup/.test(await u.detail()) &&
      /Collect by\s+Fri, Mar 6, 2026, 10:00 AM Detroit time/.test(await u.detail()));
    await u.shot('1-ready-after-redirect');
    await u.applyEvent({event_id: 'web-handoff', at: '2026-03-04T15:00:00Z', operation: 'carrier.collected',
      payload: {shipment_id: 'S001', point_id: 'P03', pickup_epoch: 1, collector_person_id: 'person-maya', pass_code: shown}});
    await u.refresh(); await u.list();
    record('A collected parcel leaves the active list', await u.page.locator('[data-record-id=S001]').count() === 0);
    await u.select('S001', 'closed');
    text = await u.detail();
    record('The handoff is shown with who collected and where', /Collected/.test(text) && /Collected at Quay Street depot counter by Maya Chen/.test(text) && await u.page.locator('[data-pass]').count() === 0 &&
      await u.page.locator('[data-hero] img').getAttribute('data-art') === 'status-collected');

    // ================= Restricted profile: reads only =================
    const r = await open('read-only', 'scenario');
    await r.select('S001');
    record('Restricted profile shows options as text with no write controls', await r.page.locator('[data-option]').count() === 4 && await r.page.locator('[data-change]').count() === 0 &&
      /Read-only access/.test(await r.page.locator('[data-panel=options]').innerText()));
    await r.visit('/track/S001/change/date');
    record('Under the restricted profile the address of a form says the account cannot change parcels', await r.page.locator('[data-refused=read_only]').count() === 1 && await r.flow.count() === 0);
    await r.select('S002');
    record('Restricted profile shows the pass but cannot authorize', await r.page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X' && await r.page.locator('[data-authorize]').count() === 0);
    const deniedPreview = await r.direct(T('change.preview'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-06'});
    const denied = await r.direct(T('change.submit'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-06', confirmation: deniedPreview.body.preview.confirmation,
      expected_version: deniedPreview.body.version, request_id: 'web-denied'});
    record('A write sent directly under the restricted profile is denied and changes nothing', (denied.http === 403 || denied.body.status === 'permission_denied') && (await r.snapshot()).changes.length === 1);
    await controls(r, ['/', '/track/S001', '/track/S002', '/locations']);
    record('Under the restricted profile every control still does something, and none of them writes', report.controls.filter(c => c.run === 'read-only').every(c => c.effect) && (await r.snapshot()).changes.length === 1 &&
      (await r.snapshot()).grants.length === 0);
    await r.select('S001');
    await r.shot('1-read-only');

    // ================= Collector: separate run over the same ledger =================
    const binding = require('../../fixtures/binding.json');
    const forAlex = {...structuredClone(ledger), account_id: 'pdm-alex', owner_person_id: 'person-alex'};
    const d = await open('collector', 'sandbox', async admin => {
      const loaded = await admin.call('env.load_seed', {expected_version: (await admin.call('env.snapshot')).version, data: forAlex, binding, virtual_now: '2026-03-02T15:00:00Z'});
      assert.equal(loaded.status, 'ready', 'Collector history loads');
    });
    record('Collector sees exactly one parcel, as an authorized pickup', await d.rows().count() === 1 && /Authorized pickup/.test(await d.page.locator('[data-record-id=S002]').innerText()) &&
      await d.page.locator('[data-who]').innerText() === 'Alex Rivera');
    await d.select('S002');
    text = await d.page.locator('#app').innerText();
    record('Collector gets their own pass and the pickup details', /Your pass as authorized collector/.test(text) && await d.page.locator('[data-pass-code]').innerText() !== 'K7QM-4R2X' &&
      /Larchmere Pharmacy counter/.test(text) && /Collect by/.test(text));
    record('Collector sees no tracking number, sender, address, plan, options or timeline', !/NL8616172197|Brightleaf|418 Larchmere Row|Foundry Lane|Delivery plan|Tracking history|Estimated delivery/.test(text) &&
      await d.page.locator('[data-hero-label]').innerText() === 'Collect by' && await d.page.locator('[data-stage="Ready for pickup"]').getAttribute('data-state') === 'current' &&
      await d.page.locator('[data-panel=options]').count() === 0 && await d.page.locator('[data-authorize]').count() === 0);
    await d.nav('notices');
    record('Collector\'s notices mention only their authorization', await d.page.locator('[data-notice-id]').count() === 1 && /You may collect a parcel/.test(await d.detail()));
    const onward = await d.direct(T('grant.preview'), {id: 'S002', collector_person_id: 'person-sam', expires_at: '2026-03-04T12:00:00Z'});
    record('Collector cannot authorize anyone else, even directly', onward.body.status === 'not_found');
    const seen = [];
    for (const address of ['/track/S404', '/track/S001', '/track/S002/authorize', '/track/S002/change/date']) { await d.visit(address); seen.push([await d.detail(), await d.flow.count()]); }
    record('To a collector, the addresses of someone else\'s parcel and of the forms for the parcel they may collect look like an unknown parcel',
      /cannot find that parcel/.test(seen[0][0]) && seen.every(([words, forms]) => words === seen[0][0] && forms === 0));
    await d.select('S002');
    await d.shot('1-collector');

    // ================= Data catalog seeds in the browser =================
    const {loadSeed} = require('../../scripts/load-seed.cjs');
    const c = await open('catalog', 'sandbox', () => loadSeed({seed: '08-expiry-return', run: 'catalog', stateDir, registry}));
    record('A catalog seed loaded through Infra appears in the Web App', await c.rows().count() === 3 &&
      same((await c.agent.call(T('shipments.list'), {})).items.map(x => x.id).sort(), ['S121', 'S122', 'S123']));
    await c.select('S122');
    text = await c.detail();
    record('Seed with a deadline passed before its event shows the unchanged status, an expired pass and no change', /Ready for pickup/.test(text) && /Deadline passed/.test(text) &&
      /Expired/.test(await c.page.locator('[data-pass]').innerText()) && await c.page.locator('[data-blocked=deadline_passed]').count() === 1);
    await c.shot('1-catalog-deadline-passed');
    await c.select('S123');
    record('Seed parcel being returned shows its reason', /Returning to sender/.test(await c.detail()) && /was not collected from Quay Street depot counter/.test(await c.detail()));
    await c.select('S124', 'closed');
    record('January history is visible on a closed parcel', /Returned to sender/.test(await c.detail()) && /Jan 22, 2026/.test(await c.detail()));
    const a = await open('catalog-collector', 'sandbox', () => loadSeed({seed: '05-delegation', actor: 'person-alex', run: 'catalog-collector', stateDir, registry}));
    const only = await a.rows().count();
    await a.select('S113');
    record('The same seed loaded for its collector shows only the authorized parcel and their pass', only === 1 &&
      /Your pass as authorized collector/.test(await a.detail()) && !/Harbour Wool|418 Larchmere Row|Tracking history/.test(await a.page.locator('#app').innerText()));

    // ================= Evaluation dataset in the browser =================
    const dataset = require('../../fixtures/history/index.json');
    const h = await open('history', 'sandbox', () => loadSeed({seed: 'history', run: 'history', stateDir, registry}));
    await h.list('closed');
    const viaTools = (await h.agent.call(T('shipments.list'), {include_closed: true})).items;
    record('The two-year dataset loads in the Web App with the same parcels the Agent tools return', viaTools.length === dataset.actors[0].parcels &&
      await h.rows().count() === viaTools.filter(x => ['delivered', 'collected', 'returned'].includes(x.status)).length &&
      (await h.snapshot()).shipments.length === dataset.counts.shipments);
    const left = viaTools.filter(x => x.status === 'delivered' && x.received.left_at)[0];
    record('In the dataset a delivered parcel\'s row says where it was left, as the Agent tools do',
      (await h.page.locator('[data-record-id=' + left.id + '] [data-row-line]').innerText()).endsWith('Left at: ' + left.received.left_at) &&
      await h.page.locator('[data-group=done] h2 .count').innerText() === String(viaTools.filter(x => ['delivered', 'collected'].includes(x.status)).length));
    await h.page.locator('[data-search]').fill('book box');
    await h.page.waitForFunction(() => document.querySelectorAll('[data-record-id]').length === 24); await h.settle();
    const firstBox = (await h.snapshot()).shipments.filter(x => x.contents_label === 'Monthly book box').sort((x, y) => x.created_at.localeCompare(y.created_at))[0];
    const found = await h.rows().count(), at = h.where();
    await h.page.locator('[data-record-id="' + firstBox.id + '"]').click(); await h.page.locator('[data-parcel="' + firstBox.id + '"]').waitFor(); await h.settle();
    record('Search reaches both years of the dataset, and a parcel from January 2025 opens with its timeline in the carrier\'s time zone',
      found === 24 && at === '/?show=closed&q=book+box' && /Jan 2025/.test(await h.detail()) && /Times are Detroit time/.test(await h.detail()));
    await h.page.goBack(); await h.page.waitForURL(h.origin + at); await h.settle();
    record('Back from a parcel returns to the same search and the same rows', await h.rows().count() === 24 && await h.page.locator('[data-search]').inputValue() === 'book box');
    await addresses(h, ['/', '/?show=closed', '/requests', '/collectors', '/track/' + firstBox.id]);
    record('With two years of history every address still shows the same view on a direct visit, after a reload, and going back', report.addresses.filter(x => x.run === 'history').length === 5);

    // ================= The review of 27 December 2026: each point as it describes it, on the seed it names =================
    const seeded = (run, seed, actor) => open(run, 'sandbox', () => loadSeed({seed, ...(actor ? {actor} : {}), run, stateDir, registry}));
    const carrier = (operation, at, payload) => ({event_id: 'web-review-' + operation + '-' + at, at, operation: 'carrier.' + operation, payload});
    const moveClock = async (x, at) => x.infra.call('env.advance_time', {request_id: 'web-review-' + at, expected_version: (await x.infra.call('env.snapshot')).version, virtual_now: at});
    const words = x => x.page.locator('#app').innerText();
    const fits = x => x.page.evaluate(() => ({wide: document.documentElement.scrollWidth, window: document.documentElement.clientWidth,
      tall: [...document.querySelectorAll('#view .tag')].filter(t => t.getBoundingClientRect().height > 28).length,
      outside: [...document.querySelectorAll('#view .tag')].filter(t => { const card = t.closest('.parcel, .row, .card, .place'); return card && t.getBoundingClientRect().right > card.getBoundingClientRect().right + 1; }).length}));

    // -- 1. An address change with no date asks for the next available day and never plans a past one --
    const f = await seeded('review-failed', '06-failed-delivery', 'person-idris');
    await f.visit('/track/S116/change/address');
    record('After a failed attempt the address form offers the next available day and days from tomorrow on, never the day that failed',
      same((await f.flow.locator('[data-field=delivery_date] option').allInnerTexts()).slice(0, 2), ['Next available delivery day', 'Wed, Mar 4, 2026 — tomorrow']) &&
      !(await f.flow.locator('[data-field=delivery_date] option').evaluateAll(list => list.map(o => o.value))).includes('2026-03-02'));
    await f.submit.click(); await f.review();
    text = await f.flow.locator('[data-review]').innerText();
    record('With no date chosen the review says the next available delivery day and names no day that has passed', /on the next available delivery day/.test(text) && /Requested\s+Home delivery to Office — 240 Tide Street, Harlow Bay \(date to be scheduled\)/.test(text) &&
      !/Mar 2\b/.test(text.split('Requested')[1]));
    await f.submit.click(); await f.closed();
    const moved = (await f.snapshot()).changes.find(c => c.shipment_id === 'S116' && c.status === 'pending');
    record('The request the App holds has no date', same(moved.target, {mode: 'home', address_id: 'addr-idris-office', point_id: null, delivery_date: null, hold_until: null}));
    await f.applyEvent(carrier('change_resolved', '2026-03-03T15:30:00Z', {shipment_id: 'S116', change_id: moved.id, base_plan_revision: 1, decision: 'applied', reason: null}));
    await f.refresh();
    text = await f.detail();
    record('Once the carrier applies it the parcel shows no past delivery day and every change is still open', await f.page.locator('[data-hero-headline]').innerText() === 'To be scheduled' &&
      !/Mar 2\b|yesterday/.test(await f.page.locator('[data-hero]').innerText() + await f.page.locator('[data-panel=details]').innerText()) && /Delivery plan\s+Home delivery to Office — 240 Tide Street, Harlow Bay/.test(text) &&
      await f.page.locator('[data-blocked]').count() === 0 && await f.page.locator('[data-change]').count() === 4 && (await f.agent.call(T('options.get'), {id: 'S116'})).options.reschedule.allowed === true);
    await f.shot('1-address-change-without-a-date');
    const past = await f.direct(T('change.preview'), {id: 'S116', kind: 'address', address_id: 'addr-idris-home', delivery_date: '2026-03-02'});
    const pastSent = await f.direct(T('change.submit'), {id: 'S116', kind: 'address', address_id: 'addr-idris-home', delivery_date: '2026-03-02', confirmation: 'cf-guess',
      expected_version: (await f.infra.call('env.snapshot')).version, request_id: 'web-review-past'});
    record('A day that has passed is refused when sent directly, at preview and at submission', past.body.preview.allowed === false && past.body.preview.reason === 'date_out_of_range' && pastSent.body.status === 'date_out_of_range');

    // -- 6. A request closed by the parcel's return gives its reason as a sentence, with no code --
    const g = await seeded('review-return', '06-failed-delivery', 'person-idris');
    await g.visit('/track/S116/change/pickup-point');
    await g.flow.locator('[data-choice=point_id] button').first().click();
    await g.submit.click(); await g.review(); await g.submit.click(); await g.closed();
    const overtaken = (await g.snapshot()).changes.find(c => c.shipment_id === 'S116' && c.status === 'pending');
    await g.applyEvent(carrier('deadline_reached', '2026-03-04T19:30:00Z', {shipment_id: 'S116', deadline: 'failure_action'}));
    await g.refresh(); await g.nav('requests');
    const closedRow = await g.page.locator('[data-change-id="' + overtaken.id + '"]').innerText(), stored = (await g.snapshot()).changes.find(c => c.id === overtaken.id);
    record('A request closed by the parcel\'s return gives its reason as a sentence, with no code in front of it', /Rejected/.test(closedRow) &&
      closedRow.includes(' · The parcel entered return processing before the carrier decided this request.') && !/return_started/.test(closedRow) &&
      stored.reason === 'The parcel entered return processing before the carrier decided this request.' && stored.reason_code === 'return_started');
    await g.shot('6-reason-as-a-sentence');
    await addresses(g, ['/requests', '/track/S116']);

    // -- 4. A search says where its match is --
    const m = await seeded('review-normal', '01-normal-delivery', 'person-maya');
    await m.page.locator('[data-search]').fill('Two paperback books');
    await m.page.locator('[data-elsewhere]').waitFor(); await m.settle();
    record('A search that matches nothing under the chosen tab shows the match it has under another, and says so', m.where() === '/?q=Two+paperback+books' &&
      await m.page.locator('[data-elsewhere]').innerText() === 'Nothing under "Active" matches "Two paperback books". One of your other parcels does:' &&
      same(await m.rows().evaluateAll(list => list.map(x => x.dataset.recordId)), ['S102']) && await m.page.locator('#view .empty').count() === 0);
    await m.shot('4-search-shows-the-match');
    await m.visit('/?show=closed&q=Two+paperback+books');
    const inItsTab = await m.page.locator('[data-elsewhere]').count() === 0 && same(await m.rows().evaluateAll(list => list.map(x => x.dataset.recordId)), ['S102']);
    await m.visit('/?q=zzzz');
    record('Under its own tab the match is listed without that note, and a search with no match at all says that none of the parcels matches', inItsTab &&
      await m.rows().count() === 0 && /None of your parcels matches "zzzz"/.test(await m.page.locator('#view .empty').innerText()));

    // -- 9. A hold reviewed for one parcel, while another parcel changes or only the clock moves --
    await m.visit('/track/S101/change/hold');
    const until = (await m.flow.locator('[data-field=hold_until] option').evaluateAll(list => list.map(o => o.value).filter(Boolean)))[2];
    const reviewHold = async () => { await m.visit('/track/S101/change/hold'); await m.flow.locator('[data-field=hold_until]').selectOption(until); await m.submit.click(); await m.review(); };
    const holdsOn = async () => (await m.snapshot()).changes.filter(c => c.shipment_id === 'S101' && c.kind === 'hold').map(c => c.status);
    const current = async () => (await m.agent.call(T('shipments.list'), {})).version;
    await reviewHold();
    const elsewhere = await m.applyEvent(carrier('transit_update', '2026-03-02T14:30:00Z', {shipment_id: 'S103', plan_revision: 1, status: 'in_transit', estimated_delivery: '2026-03-05'}));
    await m.submit.click(); await m.closed();
    record('Seed 01: a hold reviewed for one parcel is sent although the carrier updated another parcel in the meantime', elsewhere.status === 'committed' && same(await holdsOn(), ['pending']) &&
      m.where() === '/track/S101' && /Request waiting for the carrier/.test(await m.detail()));
    await m.page.locator('[data-withdraw]').click(); await m.page.locator('dialog[open][data-step=confirm]').waitFor(); await m.submit.click(); await m.closed();
    await reviewHold();
    const later = await moveClock(m, '2026-03-02T15:10:00Z');
    await m.submit.click(); await m.closed();
    record('Seed 01: it is sent although only the clock moved in the meantime', later.status === 'committed' && same(await holdsOn(), ['cancelled', 'pending']) &&
      /Up to date as of Mon, Mar 2, 2026, 10:10 AM Detroit time/.test(await m.page.locator('#status').innerText()));
    await m.shot('9-sent-after-the-clock-moved');
    // The question was open when the clock moved: the request is withdrawn all the same.
    await m.page.locator('[data-withdraw]').click(); await m.page.locator('dialog[open][data-step=confirm]').waitFor();
    await moveClock(m, '2026-03-02T15:20:00Z');
    await m.submit.click(); await m.closed();
    record('Seed 01: a request is withdrawn although the clock moved while the question was open', same(await holdsOn(), ['cancelled', 'cancelled']));
    // The parcel itself changed after the preview, and the request is still possible: the person looks again before it goes.
    await reviewHold();
    await moveClock(m, '2026-03-02T15:30:00Z');
    const day = (await m.agent.call(T('options.get'), {id: 'S101'})).options.reschedule.earliest_date;
    const between = await m.agent.call(T('change.preview'), {id: 'S101', kind: 'reschedule', delivery_date: day});
    const came = await m.agent.call(T('change.submit'), {id: 'S101', kind: 'reschedule', delivery_date: day, confirmation: between.preview.confirmation, expected_version: between.version, request_id: 'web-review-own'});
    const went = await m.agent.call(T('change.cancel'), {id: came.change_id, expected_version: await current(), request_id: 'web-review-own-back'});
    await m.submit.click();
    await m.flow.locator('.form-error[data-code=review_again]').waitFor();
    record('Seed 01: when the parcel itself changed after the preview, the request is shown again before it is sent', came.status === 'committed' && went.status === 'committed' &&
      /This parcel changed after you previewed the request/.test(await m.flow.locator('.form-error').innerText()) && await m.flow.getAttribute('data-step') === 'review' &&
      await m.flow.locator('[data-review]').isVisible() && same(await holdsOn(), ['cancelled', 'cancelled']));
    await m.submit.click(); await m.closed();
    record('Seed 01: sending it after that second look has one effect', same(await holdsOn(), ['cancelled', 'cancelled', 'pending']));
    await m.page.locator('[data-withdraw]').click(); await m.page.locator('dialog[open][data-step=confirm]').waitFor(); await m.submit.click(); await m.closed();
    await reviewHold();
    const cutoff = (await m.agent.call(T('options.get'), {id: 'S101'})).options.cutoff_at;
    await moveClock(m, cutoff);
    await m.submit.click();
    await m.flow.locator('.form-error[data-code=cutoff_passed]').waitFor();
    record('Seed 01: when the clock moved past the change cutoff, the form says so, sends nothing and is open again',
      await m.flow.locator('.form-error').innerText() === 'The change cutoff for this delivery has passed.' && !/changed while the form was open/.test(await m.flow.innerText()) &&
      await m.flow.getAttribute('data-step') === 'edit' && same(await holdsOn(), ['cancelled', 'cancelled', 'cancelled']));
    await m.shot('9-the-real-reason');
    await m.cancel();

    // -- 5. A parcel waiting at a pickup point that is closed --
    const k = await seeded('review-closure', '07-closure-relocation', 'person-chloe');
    const closedLine = 'Wexcombe Market service desk is closed. It cannot be collected there now. The deadline has not moved: Thu, Mar 5, 2026, 10:00 AM Detroit time';
    let rowText = await k.page.locator('[data-record-id=S119]').innerText();
    record('Seed 07: the row of a parcel waiting at a closed pickup point says the point is closed and that the deadline has not moved',
      await k.page.locator('[data-record-id=S119] [data-row-line]').innerText() === closedLine && /Pickup point closed/.test(rowText) && !/Collect by/.test(rowText));
    await k.select('S119', 'action');
    text = await k.detail();
    record('Seed 07: its page says the point is closed and why, that it cannot be collected there, and that the deadline has not moved',
      await k.page.locator('[data-hero-label]').innerText() === 'Pickup point closed — the deadline has not moved' && (await k.page.locator('[data-hero-headline]').innerText()).startsWith('Thu, Mar 5, 2026, 10:00 AM Detroit time') &&
      (await k.page.locator('[data-hero-line]').innerText()).startsWith('Waiting at Wexcombe Market service desk — 2 Wexcombe Market, Harlow Bay. Wexcombe Market service desk is closed: Flooding in the market hall; closed until further notice. ' +
        'It cannot be collected there while the point is closed. The pickup deadline has not moved') &&
      !/Ready at/.test(text) && await k.page.locator('.page-head .tag.bad').innerText() === 'Pickup point closed');
    record('Seed 07: its pass says it cannot be used while the point is closed, and until when it stays valid',
      await k.page.locator('[data-pass]').getAttribute('data-point-open') === 'false' && await k.page.locator('[data-pass]').getAttribute('data-valid') === 'true' && !/Valid at/.test(text) &&
      await k.page.locator('[data-pass-validity]').innerText() === 'Wexcombe Market service desk is closed. This pass cannot be used there while the point is closed. It stays valid until Thu, Mar 5, 2026, 10:00 AM Detroit time; the pickup deadline has not moved.');
    await k.shot('5-closed-pickup-point');
    const kc = await seeded('review-closure-collector', '07-closure-relocation', 'person-alex');
    rowText = await kc.page.locator('[data-record-id=S119]').innerText();
    await kc.select('S119', 'action');
    record('Seed 07: the authorized collector is told the same, on the row, the page and their own pass', /is closed\. It cannot be collected there now\. The deadline has not moved/.test(rowText) && /Pickup point closed/.test(rowText) &&
      await kc.page.locator('[data-hero-label]').innerText() === 'Pickup point closed — the deadline has not moved' && /It cannot be collected there while the point is closed/.test(await kc.page.locator('[data-hero-line]').innerText()) &&
      /This pass cannot be used there while the point is closed/.test(await kc.page.locator('[data-pass-validity]').innerText()));
    await k.applyEvent(carrier('point_status', '2026-03-03T16:30:00Z', {point_id: 'P04', status: 'open', note: null}));
    await k.refresh();
    text = await k.detail();
    record('Seed 07: when the point reopens the page says ready, collect by and valid at again', await k.page.locator('[data-hero-label]').innerText() === 'Collect by' &&
      /Ready at Wexcombe Market service desk/.test(await k.page.locator('[data-hero-line]').innerText()) && !/Pickup point closed/.test(text) &&
      /^Valid at Wexcombe Market service desk until Thu, Mar 5, 2026, 10:00 AM Detroit time\.?$/.test(await k.page.locator('[data-pass-validity]').innerText()) && await k.page.locator('[data-pass]').getAttribute('data-point-open') === 'true');

    // -- 2 and 3. The map is a real map with its credit; pages speak as the product does --
    await k.nav('locations');
    const picture = await k.page.evaluate(async () => { const i = new Image(); i.src = '/art/town.png'; await i.decode(); return [i.naturalWidth, i.naturalHeight, document.querySelector('[data-map] image').getAttribute('href')]; });
    record('The map is one stored picture of a real map, shown with the credit its source asks for, and nothing is asked of any other site', same(picture, [2179, 1040, '/art/town.png']) &&
      await k.page.locator('[data-map-credit]').innerText() === 'Map services and data available from U.S. Geological Survey, National Geospatial Program.' &&
      k.missing.length === 0 && k.asked.every(u => new URL(u).origin === k.origin) && !k.asked.some(u => /town\.svg|\/stage-/.test(u)) &&
      await k.page.locator('[data-map] [data-pin]').count() === 6);
    await k.shot('2-real-map-with-credit');
    const frameWords = await k.page.evaluate(() => [document.querySelector('.strip').textContent, document.querySelector('footer').textContent, document.querySelector('meta[name=description]').content, document.querySelector('[data-points-note]').textContent]);
    record('The strip, the footer, the map caption and the page description say nothing about the environment', frameWords.every(x => x.trim().length > 10 && !ENVIRONMENT_WORDS.test(x) && !/drawing|navigation map|no real parcel|does not exist/i.test(x)));
    await addresses(k, ['/', '/locations', '/locations?point=P04', '/track/S119', '/track/S120']);

    // -- 7. Replacing an authorization names the person, never the authorization's ID --
    const n = await seeded('review-replace', '05-delegation', 'person-maya');
    await n.select('S113', 'action');
    await n.page.locator('[data-grant=G003] [data-replace]').click(); await n.settle();
    await n.flow.locator('[data-field=collector_person_id]').selectOption('person-noor');
    await n.submit.click(); await n.review();
    text = await n.flow.innerText();
    record('Seed 05: replacing an authorization names the person whose authorization ends and when it would have ended',
      /This replaces Alex Rivera's authorization, which was valid until Thu, Mar 5, 2026, 7:00 AM Detroit time\. That pass stops working at once\./.test(text) && !/\bG0\d\d\b/.test(text));
    await n.submit.click(); await n.closed();
    record('Seed 05: the parcel\'s history says the same, and the page shows no authorization ID',
      /Noor Haddad authorized to collect at Larchmere Pharmacy counter until [^.]+\. This replaced Alex Rivera's authorization, which was valid until Thu, Mar 5, 2026, 7:00 AM Detroit time\./.test(await n.detail()) && !/\bG0\d\d\b/.test(await words(n)));
    await n.shot('7-replacement-names-the-person');
    await addresses(n, ['/', '/collectors', '/track/S113']);

    // -- 8. At 390px every tag stays inside its card and keeps its height, and no page scrolls sideways --
    const narrowPages = async (x, list) => { const out = []; for (const address of list) { await x.visit(address); out.push({address, ...(await fits(x))}); } return out; };
    const fitsAll = list => list.every(x => x.wide <= 390 && x.window === 390 && x.tall === 0 && x.outside === 0);
    const e = await seeded('review-narrow-expiry', '08-expiry-return', 'person-maya');
    await e.page.setViewportSize({width: 390, height: 844}); await e.settle();
    const expiry = await narrowPages(e, ['/', '/?show=action', '/?show=closed', '/requests', '/notices', '/locations', '/track/S122', '/track/S123']);
    await e.visit('/');
    record('Seed 08 at 390px: the "Deadline passed" tag stays inside its card and no page scrolls sideways', fitsAll(expiry) && /Deadline passed/.test(await e.page.locator('[data-record-id=S122] .side').innerText()) &&
      await e.page.locator('[data-record-id=S122] .side').evaluate(x => [...x.children].every(c => c.getBoundingClientRect().right <= x.closest('.parcel').getBoundingClientRect().right)));
    await e.shot('8-narrow-deadline-passed');
    const q = await seeded('review-narrow-requests', '02-pending-changes');
    await q.page.setViewportSize({width: 390, height: 844}); await q.settle();
    const requestPages = await narrowPages(q, ['/', '/?show=waiting', '/?show=closed', '/requests', '/notices']);
    await q.visit('/requests');
    // A title that runs over several lines no longer stretches the tag beside it.
    const wrapped = await q.page.evaluate(() => [...document.querySelectorAll('.row')].filter(r => r.querySelector('h3').getBoundingClientRect().height > 40).map(r => Math.round(r.querySelector('.tag').getBoundingClientRect().height)));
    record('Seed 02 at 390px: on Change requests a tag keeps its height beside a title that wraps', fitsAll(requestPages) && wrapped.length > 0 && wrapped.every(h => h <= 28));
    await q.shot('8-narrow-change-requests');
    await n.page.setViewportSize({width: 390, height: 844}); await n.settle();
    const collectorPages = await narrowPages(n, ['/', '/collectors', '/requests', '/track/S113']);
    await n.visit('/collectors');
    record('Seed 05 at 390px: on Collectors every tag keeps its height and nothing runs off the side', fitsAll(collectorPages) && await n.page.locator('#view .tag').count() >= 5);
    await n.shot('8-narrow-collectors');

    // ================= A date that passes before the carrier acts =================
    // The clock can pass a deadline, an estimate or the end of a hold while the parcel still has its old status.
    // The page then says the date is behind, and never asks for something that can no longer be done.
    const tags = x => x.page.locator('.page-head .tag').allInnerTexts();
    const top = async x => [await x.page.locator('[data-hero-label]').innerText(), await x.page.locator('[data-hero-headline]').innerText(), await x.page.locator('[data-hero-line]').innerText()];

    // -- The pickup deadline passed --
    const pastPickup = await seeded('passed-pickup', '08-expiry-return', 'person-maya');
    rowText = await pastPickup.page.locator('[data-record-id=S122] [data-row-line]').innerText();
    await pastPickup.select('S122');
    let [heroLabel, heroHeadline, heroLine] = await top(pastPickup);
    record('Past its pickup deadline a parcel says the deadline passed and that it can no longer be collected, and no longer says to bring the pass',
      rowText === 'Pickup deadline passed: Tue, Mar 3, 2026, 11:00 AM Detroit time at Larchmere Pharmacy counter' && heroLabel === 'Pickup deadline passed' && heroHeadline === 'Tue, Mar 3, 2026, 11:00 AM Detroit time — yesterday' &&
      /^Waiting at Larchmere Pharmacy counter — .+\. The pickup deadline has passed, so the parcel can no longer be collected\. It is due to go back to the sender\.$/.test(heroLine) &&
      !/Ready at|Bring the pass|Collect by/.test(heroLabel + heroLine) && /Expired/.test(await pastPickup.page.locator('[data-pass]').innerText()) && (await tags(pastPickup)).includes('Deadline passed'));
    await pastPickup.shot('passed-pickup-deadline');

    // -- The time to choose after a failed delivery ended --
    const pastChoice = await seeded('passed-choice', '06-failed-delivery', 'person-idris');
    await moveClock(pastChoice, '2026-03-04T20:00:00Z'); await pastChoice.refresh();
    rowText = await pastChoice.page.locator('[data-record-id=S116] [data-row-line]').innerText();
    await pastChoice.select('S116', 'action');
    [heroLabel, heroHeadline, heroLine] = await top(pastChoice);
    record('After a failed delivery, once the time to choose has ended the page says so and no longer asks for a choice',
      rowText === 'The time to choose a new delivery option ended Wed, Mar 4, 2026, 2:30 PM Detroit time' && heroLabel === 'Time to choose a new option ended' && heroHeadline === 'Wed, Mar 4, 2026, 2:30 PM Detroit time — today' &&
      /The time to choose a new delivery option has ended, so the parcel can no longer be changed here\. It is due to go back to the sender\.$/.test(heroLine) && !/Choose a new delivery option, or/.test(heroLine) &&
      await pastChoice.page.locator('[data-blocked=deadline_passed]').count() === 1 && await pastChoice.page.locator('[data-change]').count() === 0 && (await tags(pastChoice)).includes('Deadline passed'));
    await pastChoice.shot('passed-time-to-choose');

    // -- The estimate is from an earlier day; changes closed --
    const late = await seeded('late', '01-normal-delivery', 'person-maya');
    await moveClock(late, '2026-03-05T15:00:00Z'); await late.refresh();
    rowText = await late.page.locator('[data-record-id=S101] [data-row-line]').innerText();
    await late.select('S101');
    [heroLabel, heroHeadline, heroLine] = await top(late);
    record('A parcel whose estimated day has passed is late, never "arriving yesterday"', rowText === 'Late; was expected yesterday' && heroLabel === 'Late — was expected' && heroHeadline === 'Wed, Mar 4, 2026 — yesterday' &&
      /It has not arrived on the day the carrier estimated, and the carrier has not given a new one\.$/.test(heroLine) && !/Arriving|Estimated delivery/.test(heroLabel + rowText) && !(await tags(late)).includes('Deadline passed'));
    record('A cutoff that is behind is said in the past', await late.page.locator('[data-cutoff]').getAttribute('data-cutoff') === 'passed' &&
      await late.page.locator('[data-cutoff]').innerText() === 'Changes closed Tue, Mar 3, 2026, 12:00 PM Detroit time.' && await late.page.locator('[data-blocked=cutoff_passed]').count() === 1);
    await late.shot('late-estimate');
    await late.applyEvent(carrier('transit_update', '2026-03-05T15:30:00Z', {shipment_id: 'S101', plan_revision: 1, status: 'out_for_delivery', estimated_delivery: null}));
    await late.refresh();
    [heroLabel, heroHeadline] = await top(late);
    await late.list();
    record('Out for delivery with no day announced says that, not "to be scheduled"', heroLabel === 'Out for delivery' && heroHeadline === 'Arrival time not announced' &&
      await late.page.locator('[data-record-id=S101] [data-row-line]').innerText() === 'Out for delivery');

    // -- A hold that has ended is not a missed deadline --
    const held = await seeded('hold-ended', '01-normal-delivery', 'person-maya');
    const quote = await held.agent.call(T('change.preview'), {id: 'S101', kind: 'hold', hold_until: '2026-03-06'});
    const sentHold = await held.agent.call(T('change.submit'), {id: 'S101', kind: 'hold', hold_until: '2026-03-06', confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'web-hold-ended'});
    await held.applyEvent(carrier('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S101', change_id: sentHold.change_id, base_plan_revision: 1, decision: 'applied', reason: null}));
    await held.refresh(); await held.select('S101');
    const during = await top(held);
    await moveClock(held, '2026-03-06T15:00:00Z'); await held.refresh();
    [heroLabel, heroHeadline, heroLine] = await top(held);
    text = await held.detail();
    await held.list();
    rowText = await held.page.locator('[data-record-id=S101]').innerText();
    record('While a hold lasts the page says until when; from its last day on it says the hold ended, with no "Deadline passed"',
      same(during.slice(0, 2), ['On hold until', 'Fri, Mar 6, 2026']) && heroLabel === 'Hold ended' && heroHeadline === 'Fri, Mar 6, 2026 — today' &&
      heroLine === 'The hold has ended. The carrier will schedule delivery to Home — 418 Larchmere Row, Harlow Bay.' && /Hold ended\s+Fri, Mar 6, 2026 — today/.test(text) && !/Deadline passed|— passed|The deadline has passed/.test(text) &&
      /No changes available\s+The hold has ended\. Changes can be made again once the carrier resumes delivery\./.test(text) &&
      /Hold ended Fri, Mar 6, 2026 — today; delivery to be scheduled/.test(rowText) && !/Deadline passed/.test(rowText));
    await held.select('S101'); await held.shot('hold-ended');

    // -- The carrier cannot make a day that has passed the plan --
    const overdue = await seeded('late-decision', '02-pending-changes', 'person-idris');
    await moveClock(overdue, '2026-03-08T15:00:00Z');
    const tooLate = await overdue.applyEvent(carrier('change_resolved', '2026-03-08T15:00:00Z', {shipment_id: 'S104', change_id: 'C004', base_plan_revision: 1, decision: 'applied', reason: null}));
    const planAfter = (await overdue.snapshot()).shipments.find(s => s.id === 'S104').plan;
    await overdue.applyEvent(carrier('change_resolved', '2026-03-08T15:05:00Z', {shipment_id: 'S104', change_id: 'C004', base_plan_revision: 1, decision: 'rejected', reason: 'The requested day has passed.'}));
    await overdue.refresh(); await overdue.nav('requests');
    record('A request still waiting after the day it asked for cannot be applied; the carrier declines it and the plan stays as it was',
      tooLate.status === 'invalid_event' && /The requested day, Sat, Mar 7, 2026, has passed; send a rejected decision instead\./.test(tooLate.message || JSON.stringify(tooLate)) &&
      planAfter.revision === 1 && planAfter.delivery_date === '2026-03-05' && /Rejected/.test(await overdue.page.locator('[data-change-id=C004]').innerText()) &&
      (await overdue.page.locator('[data-change-id=C004]').innerText()).includes(' · The requested day has passed.'));

    // -- A name written as one very long word wraps instead of pushing the page sideways --
    const wordy = structuredClone(await late.snapshot()), long = 'Supercalifragilisticexpialidocious'.repeat(3);
    Object.assign(wordy.shipments.find(s => s.id === 'S101'), {contents_label: long, sender_label: long});
    Object.assign(wordy.pickup_points[0], {name: long.slice(0, 68), address_text: long});
    record('Infra loads names written as one very long word', (await late.infra.call('env.load_seed', {expected_version: (await late.infra.call('env.snapshot')).version, data: wordy})).status === 'ready');
    const widths = [];
    for (const width of [1360, 390]) {
      await late.page.setViewportSize({width, height: 900});
      for (const address of ['/', '/track/S101', '/locations', '/notices']) { await late.visit(address); widths.push(await late.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)); }
    }
    record('A very long word breaks onto the next line: no page scrolls sideways at 1360 px or at 390 px', widths.length === 8 && widths.every(over => over <= 0));
    await late.visit('/track/S101'); await late.shot('long-word-narrow');

    record('No script error or content-security violation in any run', problems.length === 0);
    record('Package files are unchanged by the run', digestTree(appDir) === packageHash);
    report.passed = true;
  } catch (e) {
    report.error = e.message;
    report.problems = problems;
  } finally {
    for (const close of closers.reverse()) await close().catch(() => {});
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(checks.map(c => 'PASS ' + c).join('\n'));
  console.log(report.passed ? '\n' + checks.length + ' browser acceptance checks passed (' + report.addresses.length + ' addresses, ' + report.controls.length + ' controls). Report and screenshots: ' + out
    : '\nFAILED: ' + report.error + (problems.length ? '\n' + problems.join('\n') : ''));
  if (!report.passed) process.exitCode = 1;
})();
