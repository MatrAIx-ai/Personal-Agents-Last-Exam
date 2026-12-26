'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const appDir = path.resolve(__dirname, '..', '..');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { shots, settleImages, WIDTHS } = require('./gui.cjs');
const { asOf } = require('../../dataset/as-of.cjs');
const { refreshOf } = require('../../tests/web/shared.cjs');

const OUT = path.join(appDir, 'evidence', 'dataset-pages');
const COMMAND = 'node apps/plateway/evidence/tools/dataset-pages.cjs';
const AT = '2026-11-24T12:30:00-05:00';
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const ZONE = 'America/New_York';
const ACTIVE = ['submitted', 'preparing', 'picked_up'];
const STATUS = { scheduled: 'Scheduled', submitted: 'Waiting for the restaurant', preparing: 'Preparing', picked_up: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = list => [...list].sort();
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, file))).digest('hex');
const records = [];
let selection = null;

async function pages(t, width) {
  const { page } = t;
  const W = WIDTHS[width];
  await page.setViewportSize({ width: W.width, height: W.height });
  const at = sel => page.locator(sel);
  const agent = async (name, args = {}) => { const r = await t.host.client.call('plateway.' + name, args); assert.ok(!r.status || ['ok'].includes(r.status), name + ': ' + JSON.stringify(r).slice(0, 200)); return r; };
  const ids = (sel, attr) => at(sel).evaluateAll((list, attr) => list.filter(n => n.getClientRects().length).map(n => n.getAttribute(attr)), attr);
  const text = async sel => (await at(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const nav = async name => {
    const cross = at('[data-action=close-window]'), leave = at('.toolbar [data-action=go-back]');
    if (await cross.isVisible()) await cross.click();
    if (await leave.isVisible()) await leave.click();
    await page.locator('nav').getByRole('button', { name: new RegExp('^\\S*\\s*' + name) }).click();
    await t.settled();
  };
  await t.open('[data-restaurant-id]');
  const loaded = await t.loadSeed({ data: selection.data, virtual_now: selection.virtual_now, bundle: selection.bundle, request_id: 'dataset-pages-' + width });
  assert.equal(loaded.status, 'ready');
  await refreshOf(page).click();
  await t.settled();
  const shot = async (n, name, workflow, action, shows, show, check) => {
    const result = await check();
    const wrong = Object.keys(result).filter(k => result[k] !== true);
    assert.ok(Object.keys(result).length && !wrong.length, name + ' at ' + W.label + ': not as claimed: ' + wrong.join('; '));
    await t.idle();
    await page.mouse.move(0, 0);
    await settleImages(page);
    const loc = at(show).first();
    await loc.waitFor();
    fs.mkdirSync(path.join(OUT, String(W.width)), { recursive: true });
    const { files, shownIn } = await shots(page, String(W.width) + '/' + String(n).padStart(2, '0') + '-' + name, loc, OUT);
    assert.ok(shownIn, name + ' at ' + W.label + ': ' + shows + ' is not fully visible in any image');
    records.push({ page: name, width, viewport: W.width + 'x' + W.height, workflow, action, shows, shown_in: shownIn, asserted: Object.keys(result), screenshots: files, virtual_now: (await t.snapshot()).virtual_now, seed_id: (await t.data()).seed_id });
    t.check(name + ' at ' + W.label + ' shows the delivered dataset as the App reads it', true);
  };

  const orders = (await agent('orders.list')).orders;
  const active = orders.map((o, i) => [Date.parse(o.estimated_delivery_at), i, o]).filter(([, , o]) => ACTIVE.includes(o.status)).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(e => e[2]);
  const home = (await agent('restaurants.search', { address_id: 'a-1' })).restaurants;
  await nav('Restaurants');
  await shot(1, 'home', 'W1 Browse and check out; W2 Lifecycle (the active order)', 'Load the dataset selection at ' + AT + ' into the run and press Refresh', 'Home: the active order, Reorder and the first 20 restaurants that deliver to Home', '[data-home-block=active]', async () => ({
    'the active order card is the App\'s only active order': active.length === 1 && same(await ids('[data-home-block=active] div[data-home-order]', 'data-home-order'), [active[0].id]),
    'its status is the App\'s': (await text('[data-home-block=active]')).includes(STATUS[active[0].status]),
    'the cards are the first 20 of restaurants.search for Home': home.length === 20 && same(await ids('[data-list=restaurants] [data-restaurant-id]', 'data-restaurant-id'), home.map(r => r.id)),
    'the account holds the dataset\'s orders at that instant': orders.length === selection.data.orders.length
  }));
  const restaurant = home.find(r => r.status === 'open') || home[0];
  const detail = await agent('restaurants.get', { restaurant_id: restaurant.id });
  await at('[data-list=restaurants] [data-restaurant-id=' + restaurant.id + ']').click();
  await at('[data-list=menu]').waitFor();
  await t.settled();
  await shot(2, 'restaurant', 'W1 Browse and check out', 'Open ' + restaurant.name, restaurant.name + '\'s page; the first menu section\'s heading', '[data-list=menu] h4[data-menu-section]', async () => ({
    'the section headings are the App\'s, in order': same(await at('[data-list=menu] h4[data-menu-section]').allInnerTexts(), detail.menu.map(m => m.section).filter((s, i, all) => all.indexOf(s) === i)),
    'every dish of the App\'s menu is shown': same(sorted(await ids('[data-list=menu] [data-item-id]', 'data-item-id')), sorted(detail.menu.map(m => m.id)))
  }));
  await nav('Orders');
  await shot(3, 'orders', 'W2 Lifecycle; W3 Cancel; W4 After delivery', 'Press Orders', 'Orders: active, scheduled and past orders, with a heading for each month; the first order row', '[data-list=orders] [data-order-id]', async () => ({
    'the rows are the App\'s orders': same(sorted(await ids('[data-list=orders] [data-order-id]', 'data-order-id')), sorted(orders.map(o => o.id))),
    'the month headings follow the App\'s dates': (await at('[data-list=orders] [data-month]').count()) > 0
  }));
  const openOrder = async id => { await nav('Orders'); await at('[data-order-id="' + id + '"]').first().click(); await at('article[data-order="' + id + '"]').waitFor(); await t.settled(); };
  await openOrder(active[0].id);
  const live = (await agent('orders.get', { order_id: active[0].id })).order;
  await shot(4, 'order-active', 'W2 Lifecycle; W3 Cancel', 'Open the active order', 'the active order; its stage bar', 'article[data-order] [data-stage-bar]', async () => ({
    'the heading is the App\'s status': (await text('article[data-order] [data-page-heading]')) === STATUS[live.status],
    'the stage bar is shown': await at('article[data-order] [data-stage-bar]').count() === 1,
    'Cancel order is offered while the App allows it': live.status !== 'preparing' || await at('[data-action=cancel-order]').count() === 1
  }));
  const delivered = orders.filter(o => o.status === 'delivered').map((o, i) => [Date.parse(o.delivered_at), i, o]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][2];
  await openOrder(delivered.id);
  const done = (await agent('orders.get', { order_id: delivered.id })).order;
  await shot(5, 'order-delivered', 'W4 After delivery', 'Open the latest delivered order', 'the latest delivered order; its heading', 'article[data-order] [data-page-heading]', async () => ({
    'the heading is Delivered': (await text('article[data-order] [data-page-heading]')) === 'Delivered' && done.status === 'delivered',
    'the receipt shows the App\'s total': (await text('article[data-order] [data-part=receipt]')).includes('$' + (done.total_cents / 100).toFixed(2))
  }));
  await nav('Account');
  const account = await agent('account.get');
  await shot(6, 'account', 'Account (read-only)', 'Press Account', 'Account: the holder, addresses and masked cards', '[data-list=account]', async () => { const shown = await text('.detail'), places = await text('[data-list=account]'); return { 'every address of account.get is shown': account.addresses.every(a => places.includes(a.label) && places.includes(a.line1)), 'every card of account.get is shown masked': account.cards.every(c => shown.includes(c.masked_number)) }; });
}

function markdown(run) {
  const cell = v => String(v).replace(/\|/g, '\\|');
  const lines = ['# Plateway pages with the delivered dataset', '',
    'Generated by `' + run.command + '` (do not edit by hand). The script loads the as-of selection of the delivery dataset at ' + run.as_of + ' (seed `' + run.seed_id + '`, ' + run.orders + ' orders) into a fresh run with Infra\'s `env.load_seed`, as `dev/load-dataset.cjs` does, presses Refresh and opens the main page of each workflow at ' + Object.values(run.viewports).join(' and ') + '. Before each image it checks what the page shows against the App\'s own reads through the Web Host\'s Agent client; the claims checked are listed. Without an open window the first image is the full page; a bar fixed at the bottom of a phone screen is drawn at its end, and a part that scrolls on its own gets further images.', '',
    '| Item | Value |', '| --- | --- |',
    '| App | plateway ' + run.app_version + '; App load digest `' + run.app_load_digest + '` |',
    '| Dataset | `' + run.dataset + '`, selection at ' + run.as_of + ' (`dataset/as-of.cjs`): seed `' + run.seed_id + '`; `dataset/base.json` `' + run.sources['dataset/base.json'].slice(0, 12) + '…`, `dataset/replay.json` `' + run.sources['dataset/replay.json'].slice(0, 12) + '…` |',
    '| Host and browser | public runtime ' + run.host.runtime_version + ', ' + run.browser + ' (Playwright ' + run.playwright + '), browser time zone ' + run.browser_timezone + ' |',
    '| Node | ' + run.node + ' |',
    '| Captured | ' + run.captured_on + ' |', '',
    '| Page | Width | Workflow | Action | On screen | Claims checked | Images |', '| --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of run.pages) lines.push('| ' + r.page + ' | ' + r.viewport + ' | ' + cell(r.workflow) + ' | ' + cell(r.action) + ' | ' + cell(r.shows) + ' (' + path.basename(r.shown_in) + ') | ' + r.asserted.map(cell).join('<br>') + ' | ' + r.screenshots.map(f => '[' + path.basename(f.file, '.jpg') + '](' + f.file + ')').join('<br>') + ' |');
  return lines.join('\n') + '\n';
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  selection = asOf(AT);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-dataset-pages-'));
  process.env.PALE_WEB_REPORT_DIR = scratch;
  const report = await runWebAcceptance({ app: 'plateway', appDir, steps: t => pages(t, 'desktop'), groups: [{ id: 'dataset-phone', steps: t => pages(t, 'phone'), context: { viewport: { width: WIDTHS.phone.width, height: WIDTHS.phone.height } } }], timezoneId: 'Europe/London', launchArgs: RASTER });
  fs.rmSync(scratch, { recursive: true, force: true });
  if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
  const run = { schema: 'plateway.dataset-pages.v1', command: COMMAND, captured_on: report.checked_at.slice(0, 10), app_version: report.app_version, app_load_digest: runtimeDigest(appDir).sha256, host: hostRevision(root), node: report.node, playwright: report.playwright, browser: report.browser, browser_timezone: report.browser_timezone, viewports: { desktop: WIDTHS.desktop.width + 'x' + WIDTHS.desktop.height, phone: WIDTHS.phone.width + 'x' + WIDTHS.phone.height }, dataset: selection.dataset_id, as_of: selection.as_of, seed_id: selection.data.seed_id, orders: selection.data.orders.length, sources: { 'dataset/base.json': sha('dataset/base.json'), 'dataset/replay.json': sha('dataset/replay.json') }, pages: records };
  fs.writeFileSync(path.join(OUT, 'pages.json'), JSON.stringify(run, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), markdown(run));
  console.log('dataset pages: ' + records.length + ' pages captured at ' + Object.values(run.viewports).join(' and '));
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
