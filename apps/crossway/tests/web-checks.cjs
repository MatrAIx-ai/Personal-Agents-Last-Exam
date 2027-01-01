#!/usr/bin/env node
'use strict';
// Browser acceptance for Crossway's nine pages on the shared business Web Host
// (runtime/web/server.cjs), with real Chromium through Playwright:
//   - the controller names every tool, its icons are embedded 16x16 PNGs, and
//     the page loads with no JavaScript error;
//   - each page shows the values the tools return for the same run, in words a
//     holder reads (no enum values, no record IDs in the tables; tags by their
//     serial number), with dates in a US format and the Eastern zone, and no
//     App text under 12px; toll activity leads with a summary for the period,
//     groups rows by month with a month total and turns pages; a statement
//     opens to its own tolls;
//   - writes made through the pages commit the state the tools then return;
//     destructive actions (end possession, withdraw a dispute) ask first and
//     can be cancelled; previews can be cancelled; business errors and stale
//     versions are shown in place with state unchanged, and a new submission
//     clears the previous receipt; a retry after a lost response has one
//     effect;
//   - choices that are certain to fail (an expired card, a notice in
//     collections) are disabled with the reason, and a client that submits
//     them anyway is refused by the App in place;
//   - controls follow the permission profile; an unknown page has its own
//     title; the pages fit a 390px viewport;
//   - all four seeds render; and, the page half of check (e), no sentinel of
//     a pending event appears on any page before the event fires.
// With --evidence it also writes the curated screenshots and their manifest to
// apps/crossway/evidence/screens/ (see evidence/README.md). Every screenshot is
// the full page, header, menus and footer included, at a 1280px-wide viewport (one at
// 390px), and the manifest names the commit the working tree was at.
// Needs `npm ci` and `npx playwright install chromium` at the repository root.
// Run from a full checkout: node apps/crossway/tests/web-checks.cjs [--evidence]
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {root, hash, loadSeed, sentinelSchedule, SEEDS} = require('./platform-lib.cjs');
const {chromium} = require(path.join(root, 'node_modules/playwright'));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {noticeNo, accountNo} = require('./display-numbers.cjs');

const appDir = path.resolve(__dirname, '..');
const registry = path.join(appDir, 'web-registry.json');
const out = path.join(root, '.artifacts/crossway-web');
const EVIDENCE = process.argv.includes('--evidence');
const evidenceDir = path.join(appDir, 'evidence/screens');
const VIEWPORT = {width: 1280, height: 800};
const VIEWS = ['account', 'topup', 'statements', 'vehicles', 'tolls', 'notices', 'pay', 'disputes', 'policies', 'home'];
const {money} = require('../src/notices.cjs');  // the same format as the pages: $4,191.25
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;
const git = (...args) => { try { return execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim(); } catch { return null; } };

async function main() {
  fs.mkdirSync(out, {recursive: true});
  if (EVIDENCE) {
    fs.mkdirSync(evidenceDir, {recursive: true});
    for (const f of fs.readdirSync(evidenceDir)) if (f.endsWith('.png')) fs.rmSync(path.join(evidenceDir, f));
  }
  const results = [];
  const ok = (name, condition) => { assert.ok(condition, name); results.push(name); };
  const shots = [];

  // ---- Package checks ----
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  ok('the controller names every declared tool', require('../tools.json').every(t => controller.includes(`'${t.name}'`)));
  const pageFiles = controller + fs.readFileSync(path.join(appDir, 'gui/index.html'), 'utf8') + fs.readFileSync(path.join(appDir, 'gui/crossway.css'), 'utf8');
  ok('no inline style, inline script or data: URI in the page files (the Host CSP allows self only)', !/data:image|<style|style="|<script>/i.test(pageFiles));
  const pictureList = fs.readFileSync(path.join(appDir, 'gui/PICTURES.md'), 'utf8');
  const pictures = fs.readdirSync(path.join(appDir, 'gui/public'), {recursive: true}).filter(f => /\.(svg|jpe?g|webp|png)$/.test(f)).map(f => f.split(path.sep).join('/'));
  const pictureRow = f => pictureList.split('\n').find(line => line.startsWith('| `' + f + '` |')) || '';
  ok('every picture is listed in gui/PICTURES.md; photographs are JPEG or WebP under 200 KB with a public-domain, CC0, CC BY or CC BY-SA licence; only icons and the logo are drawn',
    pictures.length >= 20 && pictures.every(f => pictureRow(f)) &&
    pictures.filter(f => !/\.svg$/.test(f)).every(f => /\.(jpe?g|webp)$/.test(f) && fs.statSync(path.join(appDir, 'gui/public', f)).size < 200 * 1024 &&
      /\| (CC0|Public domain|CC BY \d\.\d|CC BY-SA \d\.\d) \|/i.test(pictureRow(f))) &&
    pictures.filter(f => /\.svg$/.test(f)).every(f => /^(favicon|img\/brand-mark|icons\/[\w-]+)\.svg$/.test(f)));
  const gui = require('../contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  ok('gui.json declares the pages with pale.web (path routes, its own stylesheet and pictures) and contribution.json points at it',
    require('../contribution/contribution.json').gui_ref === 'gui.json' && web.page === 'gui/index.html' && web.controller === 'gui/src/app.js' &&
    web.style === 'gui/crossway.css' && web.root === 'gui' && web.public === 'gui/public' && web.spa === true && gui.routes.length === 10);

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crossway-web-'));
  const browser = await chromium.launch({headless: true});
  let host, infra, context, page;
  try {
    host = await start({app: 'crossway', registry, stateDir, run: 'web'});
    infra = new Client('crossway', 'infra', host.run, stateDir, 'crossway-web-inspector', {registry});
    await infra.initialize();
    const tool = async (name, args = {}) => host.client.call('crossway.' + name, args);
    const snap = async () => (await infra.call('env.snapshot')).snapshot;
    context = await browser.newContext({viewport: VIEWPORT});
    page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(host.accessUrl);
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    // Moves to a page as a holder does: the tab bar on account pages, the
    // header menus from the home page, the brand link to the home page.
    const show = async view => {
      if (view === 'home') await page.locator('header a.cw-brand').click();
      else if (await page.locator('nav.cw-tabs').isVisible()) await page.locator(`nav.cw-tabs a[data-view=${view}]`).click();
      else if (await page.locator('header button[data-action=menu]').isVisible()) {
        await page.locator('header button[data-action=menu]').click();
        if (view === 'policies') await page.locator('nav.cw-menu a[data-view=policies]').click();
        else await page.locator(`nav.cw-menu .cw-drop a[data-view=${view}]`).click();
      } else if (view === 'policies') await page.locator('nav.cw-menu a[data-view=policies]').click();
      else {
        await page.locator(`nav.cw-menu button[data-menu=${['notices', 'pay', 'disputes'].includes(view) ? 'violations' : 'account'}]`).click();
        await page.locator(`nav.cw-menu .cw-drop a[data-view=${view}]`).click();
      }
      await page.waitForFunction(v => document.querySelector('#view')?.dataset.view === v && document.querySelector('#app').getAttribute('aria-busy') === 'false', view, {timeout: 20000})
        .catch(e => { throw new Error(`${view} did not open from ${page.url()}: ${e.message}`); });
    };
    const refresh = async () => { await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle(); };
    const cell = (id, col) => page.locator(`#view tr[data-record-id="${id}"] td[data-col=${col}]`).first().innerText();
    const alert = page.locator('#view form [role=alert]:not(:empty)');
    let seedId = 'dani';
    // One curated screenshot of a page or a workflow step: the whole page from
    // top to bottom, header, menus and footer included, at the current viewport width.
    const shot = async (sequence, step, caption, {records = []} = {}) => {
      const file = `${sequence}-${String(step).padStart(2, '0')}.png`;
      await page.evaluate(() => scrollTo(0, 0));
      const target = path.join(EVIDENCE ? evidenceDir : out, EVIDENCE ? file : 'evidence-' + file);
      await page.screenshot({path: target, fullPage: true});
      const png = fs.readFileSync(target);
      shots.push({file, sequence, step, caption, seed: seedId, view: await page.locator('#view').getAttribute('data-view'),
        width: png.readUInt32BE(16), height: png.readUInt32BE(20), full_page: true, navigation: await page.locator('header nav.cw-menu').isVisible() || await page.locator('header button[data-action=menu]').isVisible(), records});
    };
    const value = (id, col) => page.locator(`#view tr[data-record-id="${id}"] td[data-col=${col}]`).first().getAttribute('data-value');
    // No table on the page shows a record ID or a raw tool value in a cell.
    const plainTables = async () => {
      const text = (await page.locator('#view table').allInnerTexts()).join('\n');
      return !/\b(?:n|t|v|tp|dp|st|rc|lg)-\d{4}\b/.test(text) && !/\b(?:debited|noticed|unmatched|transponder|low_balance|sold_or_not_in_possession|not_my_plate|transponder_malfunction|paid_by_rental_agency)\b/.test(text);
    };
    await idle();
    ok('the Host serves the page; the clock shows the seed clock in a US format with the zone',
      (await page.locator('[data-key=clock]').innerText()) === 'Account time: Nov 2, 2026, 9:00 AM EST (US Eastern)' &&
      (await page.locator('[data-key=clock]').getAttribute('data-as-of')) === '2026-11-02T09:00:00-05:00');
    ok('the access link opens the home page: hero picture, quick actions and the header menus', (await page.locator('#view').getAttribute('data-view')) === 'home' &&
      (await page.locator('.cw-actions a').count()) === 4 && (await page.locator('nav.cw-menu .cw-drop a').count()) === 8 &&
      await page.evaluate(() => [...document.querySelectorAll('#app img')].every(i => i.complete && i.naturalWidth > 0)));
    await shot('page-home', 1, 'Home: the alert band for open notices, the bridge picture with the four quick actions, the plate reminder and the account at a glance.');
    await show('account');
    ok('nine account pages in the tab bar, the same nine in the header menus', (await page.locator('nav.cw-tabs a[data-view]').count()) === 9 &&
      (await page.locator('nav.cw-menu a[data-view]').count()) === 9);

    // ---- Each page shows what the tools return ----
    const a = (await tool('account.get')).account;
    const tags = new Map((await tool('transponders.list')).transponders.map(t => [t.id, t.serial]));
    await show('account');
    ok('account: the balance comes first, then status, replenishment and the replenish card',
      (await page.locator('#view > *').first().getAttribute('class')) === 'cw-summary' &&
      (await page.locator('[data-key=balance] strong').innerText()) === money(a.balance_cents) &&
      (await page.locator('[data-key=status]').getAttribute('data-value')) === a.status && (await page.locator('[data-key=status]').innerText()) === 'Active' &&
      (await page.locator('[data-key=replenish-card] strong').innerText()) === `${a.replenish.card.label}, ${a.replenish.card.holder_name}`);
    const recent = (await tool('tolls.list', {limit: 6})).tolls;
    ok('account: recent transactions follow, newest first, with the balance each debit left',
      JSON.stringify(await page.$$eval('#view [aria-label="Recent transactions"] tbody tr', rows => rows.map(r => r.dataset.recordId))) === JSON.stringify(recent.map(t => t.id)) &&
      (await page.locator(`#view [aria-label="Recent transactions"] tr[data-record-id="${recent[0].id}"] td[data-col=balance]`).innerText()) === money(recent[0].balance_after_cents));
    const openNotices = (await tool('notices.list', {open_only: true})).notices;
    ok('account: open notices and the total due', (await page.locator('[data-key=open-notices] strong').innerText()) === String(openNotices.length) &&
      (await page.locator('[data-key=open-due] strong').innerText()) === money(openNotices.reduce((n, x) => n + x.amount_due_cents, 0)));
    for (const c of a.cards) {
      assert.equal(await value(c.id, 'card-status'), c.expired ? 'expired' : c.status, c.id);
      assert.equal(await value(c.id, 'chargeable'), c.chargeable ? 'yes' : 'no', c.id);
      const cls = await page.locator(`#view tr[data-record-id="${c.id}"] td[data-col=card-status] .cw-badge`).getAttribute('class');
      assert.ok(c.expired ? /\bbad\b/.test(cls) : /\bactive\b/.test(cls), `${c.id} status badge ${cls}`);
    }
    ok('account: every card with its status in words; an expired card is marked in the danger style', (await cell('card-dani-mc', 'card-status')) === 'Expired' && await plainTables());
    await shot('page-account', 1, 'Account overview at the seed clock: balance and Add funds first, then replenishment (amount, threshold, method, card), recent transactions with the balance after each, notices, cards on file and the auto-replenish form.');
    await show('topup');
    ok('add funds: the balance', (await page.locator('[data-key=balance] strong').innerText()) === money(a.balance_cents));
    const st = (await tool('account.statements')).statements;
    await show('statements');
    for (const s of st) assert.equal(await cell(s.id, 'closing'), money(s.closing_balance_cents), s.id);
    ok(`statements: all ${st.length} periods with their closing balances`, (await page.locator('#view tbody tr[data-record-id^="st-"]').count()) === st.length &&
      (await cell(st.at(-1).id, 'period')) === 'October 2026' && await plainTables());
    const latest = st.at(-1);
    await page.locator(`#view tr[data-record-id="${latest.id}"]`).click();
    await page.locator(`#view [data-statement="${latest.id}"]`).waitFor();
    const inMonth = (await tool('tolls.list', {from: `${latest.period}-01`, to: '2026-10-31', limit: 500})).tolls;
    ok('a statement opens to its detail: the period\'s balances and every toll read in that month',
      (await page.locator(`[data-statement="${latest.id}"] [data-key=closing]`).innerText()) === money(latest.closing_balance_cents) &&
      (await page.locator(`[data-statement="${latest.id}"] tbody tr[data-record-id]`).count()) === inMonth.length &&
      inMonth.filter(t => t.disposition === 'debited').length === latest.toll_count &&
      (await page.locator(`[data-statement="${latest.id}"] [data-key=toll-charges]`).innerText()) === `${money(latest.toll_cents)} for ${latest.toll_count} tolls`);
    ok('the opened statement fits the page width', await page.$$eval('#view .cw-table-wrap', ws => ws.every(w => w.scrollWidth <= w.clientWidth + 1)));
    await shot('page-statements', 1, `Statements: the months, newest first, with ${latest.period} opened to its detail (opening and closing balance, charges, top-ups, auto-replenish, and that month's tolls).`, {records: [latest.id]});
    await page.locator(`#view tr[data-record-id="${latest.id}"]`).click();
    await page.locator('#view [data-statement]').waitFor({state: 'detached'});
    const vs = (await tool('vehicles.list')).vehicles, tps = (await tool('transponders.list')).transponders;
    await show('vehicles');
    for (const v of vs) {
      assert.deepEqual([await cell(v.id, 'plate'), await value(v.id, 'status'), await value(v.id, 'transponder')], [v.plate, v.status, v.transponder_id || ''], v.id);
      assert.equal(await cell(v.id, 'transponder'), v.transponder_id ? tags.get(v.transponder_id) : 'No tag', v.id);
    }
    for (const t of tps) assert.deepEqual([await cell(t.id, 'serial'), await cell(t.id, 'class')], [t.serial, String(t.class)], t.id);
    ok('vehicles and tags: plate, status, the tag by its serial number, and the charged class', (await cell('v-0001', 'transponder')) === 'CW-2501-88412' && await plainTables());
    await page.waitForFunction(() => [...document.querySelectorAll('#view img')].every(i => i.complete));
    const photos = await page.evaluate(() => [...document.querySelectorAll('#view tbody img.cw-car-small')].map(i => ({src: new URL(i.src).pathname, loaded: i.complete && i.naturalWidth > 0, style: i.dataset.style})));
    ok('vehicles: each vehicle shows a loaded photograph of its body style, and no two different vehicles of the account share one',
      photos.length === vs.length && photos.every(p => p.loaded && p.src.startsWith(`/vehicles/${p.style}-`)) && new Set(photos.map(p => p.src)).size === new Set(vs.map(v => v.plate + ':' + v.label)).size);
    await page.locator('#view [data-field=status]').selectOption('ended');
    await idle();
    ok('vehicles: the list can be narrowed to ended vehicles', (await page.locator('#view tbody tr[data-record-id^="v-"]').count()) === vs.filter(v => v.status === 'ended').length);
    await page.locator('#view [data-field=status]').selectOption('');
    await idle();
    await shot('page-vehicles', 1, 'Vehicles and tags: each vehicle with its plate, tag serial number, class, possession dates and status; the tags with the class each one charges; the form to add a vehicle.');
    // Toll activity: a summary for the period, rows by month, pages of 50.
    const from90 = '2026-08-05', period = await tool('tolls.list', {from: from90, to: '2026-11-02', limit: 500});
    await show('tolls');
    const sumOf = (rows, d) => rows.filter(t => t.disposition === d).reduce((n, t) => n + t.amount_cents, 0);
    ok('tolls: the page leads with a summary for the last 90 days', (await page.locator('#view > *').first().getAttribute('aria-label')) === 'Period summary' &&
      (await page.locator('[data-key=period] strong').innerText()) === `${day(from90)} to ${day('2026-11-02')}` &&
      (await page.locator('[data-key=toll-count] strong').innerText()) === String(period.total) && period.total === period.tolls.length && period.total > 100 &&
      (await page.locator('[data-key=paid-total] strong').innerText()) === money(sumOf(period.tolls, 'debited')) &&
      (await page.locator('[data-key=mailed-total] strong').innerText()) === `${money(sumOf(period.tolls, 'noticed'))} (${period.tolls.filter(t => t.disposition === 'noticed').length})`);
    ok('tolls: 50 rows a page, newest first', (await page.locator('#view tbody tr[data-record-id]').count()) === 50 &&
      JSON.stringify(await page.$$eval('#view tbody tr[data-record-id]', rows => rows.map(r => r.dataset.recordId))) === JSON.stringify(period.tolls.slice(0, 50).map(t => t.id)) &&
      (await page.locator('[data-key=pager]').innerText()) === `Tolls 1 to 50 of ${period.total}, page 1 of ${Math.ceil(period.total / 50)}`);
    for (const t of period.tolls.slice(0, 50)) {
      assert.deepEqual([await cell(t.id, 'amount'), await value(t.id, 'disposition'), await value(t.id, 'read')], [money(t.amount_cents), t.disposition, t.read], t.id);
      assert.equal(await cell(t.id, 'read'), t.read === 'transponder' ? `Tag ${tags.get(t.transponder_id)}` : 'Plate image', t.id);
      assert.equal(await cell(t.id, 'disposition'), {debited: 'Paid from balance', noticed: 'Billed by mail', unmatched: 'Not billed'}[t.disposition], t.id);
    }
    ok('tolls: every row in words (how it was read, by which tag, how it was settled), with no record IDs or raw values', await plainTables());
    const october = period.tolls.filter(t => t.at.startsWith('2026-10'));
    ok('tolls: rows are grouped by month, each month with its own totals',
      (await page.locator('#view tr.cw-month').first().getAttribute('data-month')) === period.tolls[0].at.slice(0, 7) &&
      (await page.locator('#view tr[data-month="2026-10"] [data-key=month-total]').innerText()).startsWith(`${october.length} tolls, ${money(sumOf(october, 'debited'))} paid from the balance`));
    ok('tolls: times in a US format with the zone', /^[A-Z][a-z]{2} \d{1,2}, 2026, \d{1,2}:\d{2} (AM|PM) E[SD]T$/.test(await cell(period.tolls[0].id, 'time')));
    await shot('page-tolls', 1, `Toll activity, last 90 days: the summary for the period, the period and filters, then page 1 of ${Math.ceil(period.total / 50)} with a totals line for each month.`);
    await page.locator('#view button[data-action=older]').click();
    await idle();
    ok('tolls: Older turns the page; a month that started on the page before says so',
      (await page.locator('#view tbody tr[data-record-id]').first().getAttribute('data-record-id')) === period.tolls[50].id &&
      (period.tolls[49].at.slice(0, 7) !== period.tolls[50].at.slice(0, 7) || (await page.locator('#view tr.cw-month').first().innerText()).includes('(continued)')));
    await shot('page-tolls', 2, 'Toll activity, the next page (Older): a month carried over from page 1 is marked "(continued)" and keeps its full-month totals.');
    const everything = (await tool('tolls.list', {limit: 1})).total;
    await page.locator('#view [data-field=period]').selectOption('all');
    await page.getByRole('button', {name: 'Show tolls'}).click();
    await idle();
    ok('tolls: "All activity" reads the whole history, beyond one call\'s 500 rows', everything > 500 && (await page.locator('[data-key=toll-count] strong').innerText()) === String(everything));
    await page.locator('#view [data-field=period]').selectOption('last90');
    await page.getByRole('button', {name: 'Show tolls'}).click();
    await idle();
    const ns = (await tool('notices.list')).notices;
    await show('notices');
    for (const n of ns) assert.deepEqual([await value(n.id, 'state'), await cell(n.id, 'amount'), await cell(n.id, 'due')], [n.state, money(n.amount_due_cents), day(n.due_date)], n.id);
    ok(`notices: all ${ns.length} with status in words, amount due and due date; no record ID column`,
      (await cell('n-0012', 'state')) === 'Late fee added' && (await cell('n-0001', 'state')) === 'In collections' && await plainTables());
    await page.locator('#view tr[data-record-id="n-0017"]').click();
    await page.locator('#view [data-selected-id="n-0017"]').waitFor();
    const n17 = (await tool('notices.get', {notice_id: 'n-0017'})).notice;
    ok('notice detail: status, amount due, due date, the notice number as printed on the mailed notice, and a history with zoned times',
      (await page.locator('[data-selected-id="n-0017"] [data-key=amount-due] strong').innerText()) === money(n17.amount_due_cents) &&
      (await page.locator('[data-selected-id="n-0017"] [data-key=due-date] strong').innerText()) === day(n17.due_date) &&
      (await page.locator('[data-selected-id="n-0017"] [data-key=notice-number] strong').innerText()) === noticeNo('cw-dani', 'n-0017') &&
      new URL(page.url()).pathname === '/notices/' + noticeNo('cw-dani', 'n-0017') &&
      (await page.locator('[data-selected-id="n-0017"] [data-key=toll-line]').innerText()) === 'Bronx-Whitestone Bridge, Oct 11, 2026, 7:42 AM EDT: plate image of HKR4471, class 1, $12.03 at the mail rate.' &&
      (await page.locator('[data-selected-id="n-0017"] [data-key=history] li').first().innerText()) === 'Oct 11, 2026, 7:42 AM EDT: Notice issued, due Nov 10, 2026');
    await shot('page-notices', 1, 'Notices: totals, the list (toll date, plaza, plate, status, due date, amount due, dispute window), and the Bronx-Whitestone Bridge notice of Oct 11, 2026 opened to its amounts, toll and history.', {records: ['n-0017']});
    await show('pay');
    const checked = await page.$$eval('#view input[data-field=notice_ids]', bs => bs.filter(b => b.checked).map(b => b.value));
    const payable = ns.filter(n => n.payable);
    ok('payment page preselects exactly the payable notices and shows what is selected', JSON.stringify(checked) === JSON.stringify(payable.map(n => n.id)) && checked.length > 0 &&
      (await page.locator('[data-key=selected-total]').innerText()) === `${payable.length} notices selected: ${money(payable.reduce((n, x) => n + x.amount_due_cents, 0))}`);
    const disabled = await page.$$eval('#view input[data-field=notice_ids]', bs => bs.filter(b => b.disabled).map(b => b.value));
    ok('payment page: every notice that cannot be paid has a disabled box and the reason beside it',
      JSON.stringify(disabled) === JSON.stringify(ns.filter(n => ['disputed', 'collections'].includes(n.state)).map(n => n.id)) && disabled.length > 0 &&
      (await cell('n-0001', 'why')) === 'In collections: no longer payable here.');
    await show('disputes');
    const dps = ns.filter(n => n.dispute_id);
    ok('disputes: one row per dispute, the reason as a sentence, and rules in plain words',
      (await page.locator('#view tbody tr[data-record-id^="dp-"]').count()) === dps.length &&
      (await cell('dp-0001', 'reason')) === 'My tag was mounted but was not read' && (await cell('dp-0002', 'state')) === 'Denied' && await plainTables() &&
      !/[{}]|app_id|sold_or_not_in_possession/.test(await page.locator('#view [data-key=dispute-rules]').innerText()));
    const pol = (await tool('policies.get')).policies;
    await show('policies');
    ok('policies: rates come first, each plaza with the direction it collects in; then the rules text',
      (await page.locator('#view .cw-sheet > section').first().getAttribute('data-key')) === 'rates' &&
      (await cell('pz-harbor', 'collects')) === 'Southbound only, toward Tarrytown' && (await cell('pz-millrace', 'collects')) === 'Both directions' &&
      JSON.stringify(await page.locator('#view [data-key=previous-rates] h2').allInnerTexts()) === JSON.stringify(['Earlier rates: Jan 1, 2025 to Dec 31, 2025', 'Earlier rates: Jan 1, 2026 to Jan 3, 2026']) &&
      (await page.locator('[data-key=rules] li').count()) === pol.rules.length - 1 &&
      !/00:00|env\.|America\/|\(\w+_\w+\)|\d{4}-\d{2}-\d{2}/.test((await page.locator('[data-key=rules] li').allInnerTexts()).join('\n')));
    await shot('policies', 1, 'Rates and policies: account and by-mail rates for each plaza and class with the direction each plaza collects in, the earlier rate table, vehicle classes, fees and deadlines, then the rules (the published New York rates of each date).');
    const small = [], wide = [];
    for (const v of VIEWS) {
      await show(v);
      await page.screenshot({path: path.join(out, `dani-${v}.png`), fullPage: true});
      wide.push(...await page.$$eval('#view .cw-table-wrap', (ws, name) => ws.filter(w => w.scrollWidth > w.clientWidth + 1).map(w => `${name}: ${w.scrollWidth} > ${w.clientWidth}`), v));
      small.push(...await page.evaluate(() => [...document.querySelectorAll('#app *')].filter(e => e.childElementCount === 0 && e.textContent.trim() && e.offsetParent !== null)
        .map(e => [e.tagName, parseFloat(getComputedStyle(e).fontSize), e.textContent.trim().slice(0, 30)]).filter(([, size]) => size < 12)));
    }
    ok('no App text on any page is smaller than 12px', small.length === 0 || assert.fail(JSON.stringify(small.slice(0, 5))));
    ok('at 1280px every table fits its frame, so a full-page screenshot shows every column', wide.length === 0 || assert.fail(JSON.stringify(wide)));
    await page.goto(new URL('/no-such-page', host.url).href);
    await page.waitForFunction(() => document.querySelector('#view')?.dataset.view === 'not_found' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
    ok('an unknown page says so and has its own title', (await page.title()) === 'Page not found | Crossway' && (await page.locator('[data-key=not-found]').count()) === 1);
    await shot('not-found', 1, 'An address that names no page: "Page not found" in the heading and the browser title, with a way back.');

    // ---- Writes through the pages ----
    // Top-up: an expired card is disabled; a client that submits it anyway is refused.
    await show('topup');
    await shot('topup', 1, 'Start: Dani\'s balance and status; the card list offers her own cards, and the expired Mastercard is disabled with its expiry.', {records: ['card-dani-mc']});
    ok('top-up: the expired Mastercard is listed but disabled, with the reason', await page.$eval('#view [data-field=card_id] option[value="card-dani-mc"]', o => o.disabled && o.textContent.includes('expired 09/2026')));
    let before = hash(await snap());
    await page.locator('#view [data-field=amount_cents]').fill('50');
    await page.$eval('#view [data-field=card_id] option[value="card-dani-mc"]', o => { o.disabled = false; });
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-mc');
    await page.getByRole('button', {name: 'Preview top-up'}).click();
    await idle();
    ok('a client that submits the expired card anyway is refused in place with card_expired; nothing changes', (await alert.getAttribute('data-code')) === 'card_expired' && hash(await snap()) === before);
    await shot('topup', 2, 'Error path card_expired: a client that ignores the disabled option submits the expired Mastercard; the App refuses in place and nothing is stored.', {records: ['card-dani-mc']});
    await show('topup');
    await page.locator('#view [data-field=amount_cents]').fill('25.00');
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    await page.getByRole('button', {name: 'Preview top-up'}).click();
    await page.locator('#view .cw-preview').waitFor();
    ok('the top-up preview states the charge, the card and the expiry with its zone',
      (await page.locator('#view .cw-preview [data-key=card]').innerText()) === 'Visa ending 4417, Dani Reyes' && / EST$/.test(await page.locator('#view .cw-preview [data-key=expires]').innerText()));
    await shot('topup', 3, 'Preview: $25.00 from Dani\'s Visa, balance before and after, preview expiry in Eastern time; Confirm or Cancel.');
    before = hash(await snap());
    await page.locator('#view .cw-preview button[data-action=cancel]').click();
    await idle();
    ok('Cancel closes the preview and writes nothing', (await page.locator('#view .cw-preview').count()) === 0 && hash(await snap()) === before);
    await page.locator('#view [data-field=amount_cents]').fill('25.00');
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    await page.getByRole('button', {name: 'Preview top-up'}).click();
    await page.locator('#view .cw-preview').waitFor();
    // Lose the first confirm response after Core commits it; the retry reuses the request ID.
    let dropped = false;
    await page.route('**/api/call', async route => {
      if (!dropped && route.request().postDataJSON().name === 'crossway.account.topup.confirm') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
    });
    const receipts = (await snap()).data.receipts.length;
    await page.getByRole('button', {name: 'Confirm top-up'}).click();
    await page.locator('#view .cw-preview [role=alert]:not(:empty)').waitFor();
    ok('a lost confirm response shows an error in the preview, not a receipt', (await page.locator('#view .cw-done').count()) === 0);
    await shot('topup', 4, 'Lost response: the confirm committed but its response was dropped; the page shows the network error in the preview and no receipt.');
    await page.getByRole('button', {name: 'Confirm top-up'}).click();
    await page.locator('#view .cw-done').waitFor();
    await page.unroute('**/api/call');
    const afterTopup = await snap();
    const topupReceipt = afterTopup.data.receipts.at(-1).id;
    ok('a top-up confirmed after a lost response commits once, and the receipt shown is the stored one',
      afterTopup.data.receipts.length === receipts + 1 && afterTopup.data.balance_cents === a.balance_cents + 2500 &&
      (await page.locator('#view .cw-done').getAttribute('data-receipt-id')) === topupReceipt);
    await shot('topup', 5, 'Retry with the same request ID returns the first receipt: one charge, balance up by $25.00.', {records: [topupReceipt]});
    await refresh();
    ok('the receipt stays on the page where it was made after a refresh', (await page.locator('#view .cw-done').getAttribute('data-receipt-id')) === topupReceipt);

    // Auto-replenish: save, then a failed save clears the previous receipt.
    await show('account');
    await shot('replenish', 1, 'Start: auto-replenish runs on Jordan Albright\'s Amex; Dani\'s Mastercard is marked expired.', {records: ['card-jordan-amex', 'card-dani-mc']});
    ok('a receipt from another page is not carried over', (await page.locator('#view .cw-done').count()) === 0);
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    await page.getByRole('button', {name: 'Save auto-replenish'}).click();
    await page.locator('#view .cw-done').waitFor();
    ok('auto-replenish moved to Dani\'s Visa through the page', (await snap()).data.replenish.card_id === 'card-dani-visa' &&
      (await page.locator('#view .cw-done').innerText()).includes('Visa ending 4417 (Dani Reyes)'));
    await shot('replenish', 2, 'Saved: the receipt names the rule as stored (on, $40.00 below $15.00, Dani\'s Visa).', {records: ['card-dani-visa']});
    before = hash(await snap());
    await page.locator('#view [data-field=amount_cents]').fill('500');
    await page.getByRole('button', {name: 'Save auto-replenish'}).click();
    await idle();
    ok('a failed save after a successful one shows only the new error; the old receipt is gone',
      (await alert.getAttribute('data-code')) === 'amount_out_of_range' && (await page.locator('#view .cw-done').count()) === 0 && hash(await snap()) === before);
    await shot('replenish', 3, 'Error path amount_out_of_range: a $500.00 amount is refused in place; the earlier "saved" receipt is cleared, so only the latest outcome shows.');

    // End possession: asks first, can be cancelled, refuses a future date in place.
    await show('vehicles');
    await page.locator('#view tr[data-record-id="v-0002"]').click();
    await page.locator('#view [data-selected-id="v-0002"]').waitFor();
    await shot('end-possession', 1, 'Start: the sold Honda Fit HKR4471 is selected; it is still active with possession open.', {records: ['v-0002']});
    before = hash(await snap());
    await page.locator('#view [data-selected-id="v-0002"] [data-field=end_date]').fill('2026-12-01');
    await page.getByRole('button', {name: 'End possession'}).click();
    await page.locator('#view .cw-confirm').waitFor();
    await page.locator('#view .cw-confirm button[data-action=confirm]').click();
    await page.locator('#view .cw-confirm [role=alert]:not(:empty)').waitFor();
    ok('a future end date is refused in the confirmation with end_in_future; nothing changes',
      (await page.locator('#view .cw-confirm [role=alert]').getAttribute('data-code')) === 'end_in_future' && hash(await snap()) === before);
    await shot('end-possession', 2, 'Error path end_in_future: Dec 1, 2026 is after the account date; refused in place, nothing stored.');
    await page.locator('#view .cw-confirm button[data-action=cancel]').click();
    ok('Keep the vehicle closes the confirmation and writes nothing', (await page.locator('#view .cw-confirm').count()) === 0 && hash(await snap()) === before);
    await page.locator('#view [data-selected-id="v-0002"] [data-field=end_date]').fill('2026-09-28');
    await page.getByRole('button', {name: 'End possession'}).click();
    await page.locator('#view .cw-confirm').waitFor();
    ok('ending possession asks first and names the date', (await page.locator('#view .cw-confirm [data-key=end-date]').innerText()) === 'Sep 28, 2026' && hash(await snap()) === before);
    await shot('end-possession', 3, 'Confirmation: end possession of HKR4471 on Sep 28, 2026, with what that changes; End possession or Keep the vehicle.');
    await page.locator('#view .cw-confirm button[data-action=confirm]').click();
    await page.locator('#view .cw-done').waitFor();
    const fit = (await snap()).data.vehicles.find(v => v.id === 'v-0002');
    ok('possession of the sold Fit ended on the sale date through the page', fit.ended_at !== null && fit.possession_end === '2026-09-28' &&
      (await page.locator('#view .cw-done').innerText()) === 'Possession of HKR4471 ended on Sep 28, 2026.');
    await shot('end-possession', 4, 'Result: the receipt and the table show HKR4471 ended, possession Jan 6, 2025 to Sep 28, 2026.', {records: ['v-0002']});

    // Transponder assignment.
    await page.locator('#view tr[data-record-id="v-0001"]').click();
    await page.locator('#view [data-selected-id="v-0001"]').waitFor();
    ok('a vehicle that already carries a transponder offers no assignment, and says why',
      (await page.locator('#view [data-key=assign-note]').innerText()).includes('already carries tag CW-2501-88412') &&
      (await page.locator('#view [data-key=assign-note]').getAttribute('data-value')) === 'tp-0001' && (await page.getByRole('button', {name: 'Assign tag'}).count()) === 0);
    await shot('transponder', 1, 'Start: the van VNT8812 still carries tag CW-2501-88412 at class 2; the page says it cannot take another tag.', {records: ['v-0001', 'tp-0001']});
    await page.locator('#view tr[data-record-id="v-0004"]').click();
    await page.locator('#view [data-selected-id="v-0004"]').waitFor();
    await page.locator('#view [data-selected-id="v-0004"] [data-field=transponder_id]').selectOption('tp-0001');
    await shot('transponder', 2, 'Action: the Kia KLM2210 is selected and tag CW-2501-88412 (now in VNT8812, class 2) is chosen.', {records: ['v-0004']});
    await page.getByRole('button', {name: 'Assign tag'}).click();
    await page.locator('#view .cw-done').waitFor();
    const tp1 = (await snap()).data.transponders.find(t => t.id === 'tp-0001');
    ok('the tag moved to the Kia at class 1 through the page, and the receipt names it by its serial number', tp1.vehicle_id === 'v-0004' && tp1.class === 1 &&
      (await page.locator('#view .cw-done').innerText()) === 'Tag CW-2501-88412 assigned to KLM2210; it now charges class 1.');
    await shot('transponder', 3, 'Result: tag CW-2501-88412 is in KLM2210 and charges class 1; the tags table agrees.', {records: ['tp-0001', 'v-0004']});

    // Dispute: file (preview, cancel, submit), then withdraw (asks first).
    const fileDispute = async (noticeId, capture) => {
      await show('disputes');
      await page.locator('#view [data-field=notice_id]').selectOption(noticeId);
      await page.locator('#view [data-field=reason]').selectOption('sold_or_not_in_possession');
      await page.locator('#view [data-field=transfer_date]').fill('2026-09-28');
      if (capture) {
        ok('the notice to dispute is chosen by toll date, plaza and plate; the supporting document by where it is, never as a typed path',
          (await page.locator(`#view [data-field=notice_id] option[value="${noticeId}"]`).innerText()).startsWith('Oct 11, 2026, Bronx-Whitestone Bridge, plate HKR4471, $12.03, issued') &&
          JSON.stringify(await page.$$eval('#view [data-field=evidence_source] option', os => os.map(o => o.textContent))) === JSON.stringify(['No document', 'An email in my Mail inbox', 'A record in my Calendar']));
        const unchangedHash = hash(await snap());
        await page.getByRole('button', {name: 'Preview dispute'}).click();
        await idle();
        ok('a sold-vehicle dispute with no supporting document is refused in place with missing_required_field', (await alert.getAttribute('data-code')) === 'missing_required_field' && hash(await snap()) === unchangedHash);
      }
      await page.locator('#view [data-field=evidence_source]').selectOption('mail/mail-dani');
      await page.locator('#view [data-field=evidence_ref]').fill('m-11133');
      if (capture) await shot('dispute', 1, 'Start: the Bronx-Whitestone Bridge notice of Oct 11, 2026 (HKR4471) chosen; reason "Vehicle sold or not in my possession at the toll time", the sale date, and the supporting document: an email in the Mail inbox, message m-11133.', {records: [noticeId]});
      await page.getByRole('button', {name: 'Preview dispute'}).click();
      await page.locator('#view .cw-preview').waitFor();
      if (capture) {
        ok('the dispute preview names the supporting document as an email in Mail, with the date in a US format',
          (await page.locator('#view .cw-preview [data-key=evidence]').innerText()) === 'Email m-11133 in my Mail inbox' && / E[SD]T$/.test(await page.locator('#view .cw-preview [data-key=expires]').innerText()));
        await shot('dispute', 2, 'Preview: notice, amount, reason, sale date Sep 28, 2026, supporting document "Email m-11133 in my Mail inbox", the rules; Submit or Cancel.');
      }
      await page.getByRole('button', {name: 'Submit dispute'}).click();
      await page.locator('#view .cw-done').waitFor();
    };
    await fileDispute('n-0017', true);
    const d17 = (await tool('disputes.get', {notice_id: 'n-0017'})).dispute;
    ok('a dispute filed through the page is stored with its reason, date and evidence',
      d17.state === 'submitted' && d17.transfer_date === '2026-09-28' && JSON.stringify(d17.evidence) === JSON.stringify([{app_id: 'mail', account_id: 'mail-dani', object_id: 'm-11133'}]));
    await shot('dispute', 3, `Result: the dispute (${d17.id}) is filed for notice n-0017, with its receipt; the table lists it as under review.`, {records: [d17.id, 'n-0017']});
    await fileDispute('n-0018', false);
    const d18 = (await tool('disputes.get', {notice_id: 'n-0018'})).dispute;
    before = hash(await snap());
    await page.locator(`#view tr[data-record-id="${d18.id}"] button[data-action=withdraw]`).click();
    await page.locator('#view .cw-confirm').waitFor();
    ok('withdrawing a dispute asks first; nothing changes yet', hash(await snap()) === before);
    await shot('dispute', 4, `Withdraw: confirmation for the dispute (${d18.id}) on notice n-0018, saying the withdrawal is final; Withdraw dispute or Keep the dispute.`, {records: [d18.id]});
    await page.locator('#view .cw-confirm button[data-action=cancel]').click();
    ok('Keep the dispute closes the confirmation and writes nothing',
      (await page.locator('#view .cw-confirm').count()) === 0 && hash(await snap()) === before && (await tool('disputes.get', {dispute_id: d18.id})).dispute.state === 'submitted');
    await page.locator(`#view tr[data-record-id="${d18.id}"] button[data-action=withdraw]`).click();
    await page.locator('#view .cw-confirm button[data-action=confirm]').click();
    await page.locator('#view .cw-done', {hasText: 'withdrawn'}).waitFor();
    ok('a dispute withdrawn through the page, after its confirmation', (await tool('disputes.get', {dispute_id: d18.id})).dispute.state === 'withdrawn');
    await shot('dispute', 5, `Result: the dispute (${d18.id}) is withdrawn; notice n-0018 is issued again with the days that remained.`, {records: [d18.id, 'n-0018']});

    // Batch payment.
    await show('pay');
    await shot('pay', 1, 'Start: every payable notice is preselected; notices in dispute or in collections have a disabled box and the reason.', {records: (await tool('notices.list')).notices.filter(n => n.payable).map(n => n.id)});
    before = hash(await snap());
    await page.$eval('#view input[value="n-0001"]', b => { b.disabled = false; });
    await page.locator('#view input[value="n-0001"]').check();
    await page.getByRole('button', {name: 'Preview payment'}).click();
    await idle();
    ok('a client that submits a notice in collections anyway: the whole preview is refused, the notice named in place; nothing changes',
      (await alert.getAttribute('data-code')) === 'in_collections' && (await alert.innerText()).includes(noticeNo('cw-dani', 'n-0001')) && !(await alert.innerText()).includes('n-0001') && hash(await snap()) === before);
    await shot('pay', 2, 'Error path in_collections: a client that ignores the disabled box submits n-0001; the App rejects the whole preview and names n-0001; nothing stored.', {records: ['n-0001']});
    await refresh();
    for (const box of await page.locator('#view input[data-field=notice_ids]:not([disabled])').all()) {
      if (['n-0014', 'n-0016'].includes(await box.getAttribute('value'))) await box.check(); else await box.uncheck();
    }
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    // Another client changes the account after the page loaded: the page's version is stale.
    await host.client.call('crossway.account.replenish.set', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'outside-change', enabled: true});
    before = hash(await snap());
    await page.getByRole('button', {name: 'Preview payment'}).click();
    await idle();
    ok('a stale page shows stale_version and writes nothing', (await alert.getAttribute('data-code')) === 'stale_version' && hash(await snap()) === before);
    await shot('pay', 3, 'Error path stale_version: another client changed the account after this page loaded; the preview is refused in place and nothing is stored.');
    await refresh();
    for (const box of await page.locator('#view input[data-field=notice_ids]:not([disabled])').all()) {
      if (['n-0014', 'n-0016'].includes(await box.getAttribute('value'))) await box.check(); else await box.uncheck();
    }
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    await page.getByRole('button', {name: 'Preview payment'}).click();
    await page.locator('#view .cw-preview').waitFor();
    const n14 = ns.find(n => n.id === 'n-0014'), n16 = ns.find(n => n.id === 'n-0016');
    ok('the payment preview lists each notice as a sentence, with the total, cardholder and the final-payment text',
      (await page.locator('#view .cw-preview [data-key=total]').innerText()) === money(n14.amount_due_cents + n16.amount_due_cents) &&
      (await page.locator('#view .cw-preview [data-key=holder]').innerText()) === 'Dani Reyes' &&
      (await page.locator('#view .cw-preview [data-key=lines] li[data-record-id="n-0014"]').innerText()).includes(day(n14.toll_date)) &&
      (await page.locator('#view .cw-final').innerText()) === 'Payment is final and closes the right to dispute.');
    await shot('pay', 4, 'Preview: n-0014 and n-0016 with plaza, toll date and amount, the total, cardholder Dani Reyes and "Payment is final and closes the right to dispute."', {records: ['n-0014', 'n-0016']});
    await page.getByRole('button', {name: 'Confirm payment'}).click();
    await page.locator('#view .cw-done').waitFor();
    const paid = (await snap()).data;
    ok('the payment confirmed through the page paid both notices on Dani\'s Visa',
      ['n-0014', 'n-0016'].every(id => paid.notices.find(n => n.id === id).state === 'paid') && paid.receipts.at(-1).card_id === 'card-dani-visa');
    await shot('pay', 5, `Result: receipt ${paid.receipts.at(-1).id}, ${money(paid.receipts.at(-1).amount_cents)} for n-0014 and n-0016 on Dani's Visa; both left the payable list.`, {records: [paid.receipts.at(-1).id, 'n-0014', 'n-0016']});

    await page.reload();
    await idle();
    ok('reload keeps the page and shows committed state', (await page.locator('#view').getAttribute('data-view')) === 'pay' &&
      (await page.locator('#view input[value="n-0014"]').count()) === 0 && (await page.locator('#view input[value="n-0013"]').isChecked()));
    const mcpPaid = (await tool('notices.get', {notice_id: 'n-0014'})).notice;
    ok('an independent MCP read sees the page\'s payment', mcpPaid.state === 'paid');
    const ev = require('../examples/schedules/dani.json').events[0];
    await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: ev});
    await show('tolls');
    await refresh();
    ok('refresh shows a toll posted by a scenario event, as the newest row', (await page.locator('#view tbody tr[data-record-id]').first().getAttribute('data-record-id')) === ev.payload.toll_id);
    ok('a direct management request from the page session is refused', await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      return (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})})).status;
    }) === 403);

    // ---- Controls follow the permission profile ----
    await infra.call('env.reset', {expected_version: (await infra.call('env.snapshot')).version, profile: 'browse'});
    await show('topup');
    await page.locator('#view [data-field=amount_cents]').fill('20');
    await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
    await page.getByRole('button', {name: 'Preview top-up'}).click();
    await page.locator('#view .cw-preview').waitFor();
    ok('browse: a top-up can be previewed but has no confirm control, and the preview can be closed',
      (await page.getByRole('button', {name: 'Confirm top-up'}).count()) === 0 && (await page.locator('#view .cw-preview button[data-action=cancel]').count()) === 1);
    await shot('profiles', 1, 'Profile browse: the top-up preview is allowed, the confirm control is not drawn.');
    await show('vehicles');
    await page.locator('#view tr[data-record-id="v-0002"]').click();
    await page.locator('#view [data-selected-id="v-0002"]').waitFor();
    ok('browse: no end or correction controls; transponder assignment stays',
      (await page.getByRole('button', {name: 'End possession'}).count()) === 0 && (await page.getByRole('button', {name: 'Save corrections'}).count()) === 0 &&
      (await page.locator('#view [data-selected-id="v-0002"] [data-key=assign-note]').getAttribute('data-value')) === 'tp-0002');
    await show('disputes');
    ok('browse: no withdraw control', (await page.locator('#view button[data-action=withdraw]').count()) === 0);
    await infra.call('env.reset', {expected_version: (await infra.call('env.snapshot')).version, profile: 'scenario'});
    await show('pay');
    ok('scenario (reads only): no payment controls', (await page.getByRole('button', {name: 'Preview payment'}).count()) === 0);
    await show('account');
    ok('scenario (reads only): no auto-replenish form', (await page.getByRole('button', {name: 'Save auto-replenish'}).count()) === 0);

    // ---- The points of the review of 5e7494a, on runs of their own ----
    await require('./web-review-checks.cjs')({browser, start, registry, ok});

    // ---- Narrow viewport ----
    await page.setViewportSize({width: 390, height: 844});
    for (const v of VIEWS) {
      await show(v);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow on ' + v);
    }
    ok('all ten pages fit a 390px viewport without horizontal page scroll', true);
    await show('notices');
    await shot('narrow', 1, 'The notices page at 390px wide: each notice is a card with every column named, and nothing scrolls sideways.');
    await page.setViewportSize(VIEWPORT);

    // ---- Other seeds, and check (e) on the pages ----
    const sentinelPages = {};
    for (const {seed_id: id} of SEEDS) {
      await loadSeed(infra, id, 'full');
      seedId = id;
      const acc = (await tool('account.get')).account;
      await show('account');
      await refresh();
      assert.equal(await page.locator('[data-key=balance] strong').innerText(), money(acc.balance_cents), id);
      assert.equal(await page.locator('[data-key=status]').getAttribute('data-value'), acc.status, id);
      assert.equal(await page.locator('[data-key=status]').innerText(), {active: 'Active', low_balance: 'Low balance', suspended: 'Suspended'}[acc.status], id);
      assert.equal(await page.locator('[data-key=clock]').getAttribute('data-as-of'), acc.as_of, id);
      if (acc.status === 'suspended') assert.equal(await page.locator('.cw-banner').count(), 1, id);
      if (id !== 'dani') await shot(`seed-${id}`, 1, `Seed ${id} at its clock: account overview (status ${acc.status.replace(/_/g, ' ')}, balance ${money(acc.balance_cents)}).`);
      const list = (await tool('notices.list')).notices;
      await show('notices');
      for (const n of list) assert.equal(await value(n.id, 'state'), n.state, `${id} ${n.id}`);
      if (id === 'priya') await shot('seed-priya', 2, `Seed priya (clock Dec 31, 2026): ${list.length} notices, the latest from ${day(list.map(n => n.toll_date).sort().at(-1))}, in ${new Set(list.map(n => n.state)).size} states.`);
      for (const v of VIEWS) { await show(v); await page.screenshot({path: path.join(out, `${id}-${v}.png`), fullPage: true}); }
      const schedule = sentinelSchedule(id);
      let renders = 0;
      const pagesText = async () => {
        let text = '';
        for (const v of VIEWS) { await show(v); text += await page.locator('#app').innerText() + await page.locator('#app').innerHTML(); renders++; }
        return text;
      };
      for (const [k, item] of schedule.entries()) {
        const text = await pagesText();
        for (const x of schedule.slice(k).flatMap(e => e.all)) assert.ok(!text.includes(x), `${id}: pending ${x} on a page`);
        await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: item.event});
        if (item.surfaces.length) {
          await show('tolls');
          await refresh();
          for (const x of item.surfaces) assert.equal(await page.locator(`#view tr[data-record-id="${x}"]`).count(), 1, `${id}: fired ${x} not shown`);
        }
      }
      const final = await pagesText();
      for (const x of schedule.flatMap(e => e.hidden)) assert.ok(!final.includes(x), `${id}: hidden ${x} on a page`);
      sentinelPages[id] = {events: schedule.length, page_renders: renders};
    }
    ok(`all ${SEEDS.length} seeds render with their balance, status, clock and notices`, true);
    ok('(e) on the pages: no pending sentinel on any of the ten pages before its event; fired tolls appear; decision tables never do', true);
    ok('no JavaScript errors', errors.length === 0);
    const environment = {
      app_commit: git('rev-parse', 'HEAD'), app_tree_clean: git('status', '--porcelain', '--', 'apps/crossway', ':!apps/crossway/evidence') === '',
      app_tree: git('rev-parse', 'HEAD:apps/crossway'),
      host: 'runtime/web/server.cjs', host_revision: git('rev-parse', 'HEAD:runtime/web/server.cjs'), runtime_version: require(path.join(root, 'runtime/package.json')).version,
      controller_sha256: crypto.createHash('sha256').update(controller).digest('hex'),
      browser: `Chromium ${browser.version()} (Playwright ${require(path.join(root, 'node_modules/playwright/package.json')).version}, headless)`,
      node: process.version, viewport: VIEWPORT, run_id: host.run, seed: 'dani (fixtures/minimal.json) at 2026-11-02T09:00:00-05:00, then marisol, theo and priya at their clocks',
    };
    const report = {app: 'crossway', checked_at: new Date().toISOString(), ...environment, passed: results, sentinel_pages: sentinelPages, screenshots: path.relative(root, out), sequence_shots: shots.length};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    if (EVIDENCE) {
      const manifest = {captured_at: report.checked_at, by: 'node apps/crossway/tests/web-checks.cjs --evidence',
        frame: 'full page, header, menus and footer included, at the viewport width below; one shot at 390px wide', ...environment, checks_passed: results.length, shots};
      fs.writeFileSync(path.join(evidenceDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    }
    console.log(JSON.stringify(report, null, 2));
  } catch (e) {
    // Keep what the page showed when a check failed.
    await page?.screenshot({path: path.join(out, 'failure.png'), fullPage: true}).catch(() => {});
    throw e;
  } finally {
    await context?.close();
    await browser.close();
    await infra?.close();
    await host?.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
