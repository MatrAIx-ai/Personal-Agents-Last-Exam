'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { fixture, policies, same, byId, pick, valueOf, refreshOf } = require('./shared.cjs');
const { toIso, localParts } = require('../../src/time.cjs');
const { totals } = require('../../src/pricing.cjs');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8'));
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record]));
const photoOf = r => { const record = recorded.get('restaurant:' + r.id); return record && record.name === r.name && same(record.cuisines, r.cuisines) ? 'restaurant:' + r.id : null; };
const ZONE = fixture.time_zone;
const ORDERS = 'plateway.orders.list';
const NOW = '2026-11-18T12:00:00-05:00';
const STATUS = [['scheduled', 'Scheduled'], ['submitted', 'Waiting for the restaurant'], ['preparing', 'Preparing'], ['picked_up', 'On the way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const PLACED = [['', 'Placed: any time'], ['30d', 'Last 30 days'], ['3m', 'Last 3 months'], ['this-year', 'This year'], ['last-year', 'Last year']];
const GROUPS = [['submitted', 'preparing', 'picked_up'], ['scheduled'], ['delivered', 'cancelled']];
const WIDTHS = [1280, 1024, 761, 760, 390, 320];
const TIMES = ['placed_at', 'submitted_at', 'accept_by', 'estimated_delivery_at', 'delivered_at', 'release_at', 'delivery_at'];

const shift = (date, days) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10); };
const startOf = date => {
  const [y, m, d] = date.split('-').map(Number), noon = Date.UTC(y, m - 1, d, 12);
  for (let at = noon - 36 * 3600000; at <= noon; at += 60000) if (localParts(at, ZONE).date === date) return at;
  return null;
};
const ranges = now => {
  const today = localParts(Date.parse(now), ZONE).date, [y, m, d] = today.split('-').map(Number), iso = at => toIso(at, ZONE);
  const back = new Date(Date.UTC(y, m - 4, 1)), last = new Date(Date.UTC(back.getUTCFullYear(), back.getUTCMonth() + 1, 0)).getUTCDate();
  return new Map([
    ['30d', { from: iso(startOf(shift(today, -29))), to: now }],
    ['3m', { from: iso(startOf(back.toISOString().slice(0, 8) + String(Math.min(d, last)).padStart(2, '0'))), to: now }],
    ['this-year', { from: iso(startOf(y + '-01-01')), to: iso(startOf((y + 1) + '-01-01') - 1) }],
    ['last-year', { from: iso(startOf((y - 1) + '-01-01')), to: iso(startOf(y + '-01-01') - 1) }]
  ]);
};
const copyAt = (source, id, at) => {
  const delta = Date.parse(at) - Date.parse(source.placed_at), move = iso => iso && toIso(Date.parse(iso) + delta, ZONE), order = structuredClone(source);
  for (const field of TIMES) order[field] = move(order[field]);
  const amounts = totals(order.lines, order.fees.delivery_cents, order.tip_cents, order.placed_at);
  Object.assign(order.fees, { service_cents: amounts.service_cents, small_order_cents: amounts.small_order_cents });
  order.total_cents = amounts.total_cents;
  return { ...order, id, charge: { ...order.charge, at: move(order.charge.at), amount_cents: order.total_cents }, timeline: order.timeline.map(entry => ({ ...entry, at: move(entry.at) })), lines: order.lines.map((line, i) => ({ ...line, id: 'ol-' + id + '-' + i })) };
};
const LABELS = new Map(STATUS);
const format = (iso, options) => new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...options }).format(new Date(iso));
const when = (iso, now) => format(iso, { weekday: 'short', month: 'short', day: 'numeric', ...(format(iso, { year: 'numeric' }) === format(now, { year: 'numeric' }) ? {} : { year: 'numeric' }), hour: 'numeric', minute: '2-digit' });
const money = cents => '$' + (cents / 100).toFixed(2);
const rowText = (order, now) => [order.restaurant_name, order.status === 'scheduled' ? 'Scheduled for ' + when(order.delivery_at, now) : order.status === 'delivered' ? 'Delivered ' + when(order.delivered_at, now)
  : order.status === 'cancelled' ? 'Cancelled · placed ' + when(order.placed_at, now) : LABELS.get(order.status) + ' · arriving about ' + format(order.estimated_delivery_at, { hour: 'numeric', minute: '2-digit' }),
money(order.total_cents), ...(order.refunded_cents ? ['Refunded ' + money(order.refunded_cents)] : [])];
const BASKET = { restaurant_id: 'r-1', lines: [{ id: 'ol-basket', item_id: 'mi-3', option_ids: [], quantity: 1, label: null }] };
const seeded = (now = NOW, change = () => {}) => {
  const data = structuredClone(fixture), source = byId(fixture.orders, 'o-10'), active = byId(fixture.orders, 'o-11'), instants = new Set();
  for (const { from, to } of ranges(now).values()) for (const at of [Date.parse(from), Date.parse(from) - 1, Date.parse(to), Date.parse(to) + 1]) instants.add(at);
  [...instants].sort((a, b) => a - b).forEach((at, i) => data.orders.push(copyAt(source, 'o-' + (301 + i), toIso(at, ZONE))));
  data.orders.push({ ...copyAt(active, 'o-298', active.placed_at), status: 'submitted', timeline: active.timeline.slice(0, 1) }, { ...copyAt(active, 'o-299', active.placed_at), status: 'picked_up' });
  data.orders.push(copyAt(source, 'o-297', '2026-10-31T20:30:00-04:00'));
  data.cart = structuredClone(BASKET);
  change(data);
  return data;
};

async function steps(t) {
  const { page, check } = t;
  const agent = (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]');
  const cross = page.locator('[data-action=close-window]'), leave = page.locator('.toolbar [data-action=go-back]');
  const status = page.locator('[data-filter=status]'), placed = page.locator('[data-filter=placed]');
  const nav = async name => {
    if (await cross.isVisible()) await cross.click();
    if (await leave.isVisible()) await leave.click();
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
    await t.settled();
  };
  const reload = async () => { await refresh.click(); await t.settled(); };
  let seeds = 0;
  const load = async (data, rules = policies, now = undefined) => { await t.loadSeed({ data, policies: rules, ...(now ? { virtual_now: now } : {}), request_id: 'web-orders-' + (seeds += 1) }); await reload(); };
  const size = async width => { await page.setViewportSize({ width, height: width <= 760 ? 844 : 900 }); await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); })); };
  const type = async text => { await search.fill(text); await t.settled(); };
  const rows = () => page.locator('[data-list=orders] [data-order-id]').evaluateAll(list => list.map(node => node.dataset.orderId));
  const filters = async () => (await page.locator('[data-filter]').count()) === 2 ? [await valueOf(status), await valueOf(placed)] : null;
  const choose = async (state, range) => {
    for (const [select, value] of [[status, state], [placed, range]]) if (await valueOf(select) !== value) { await pick(select, value); await t.settled(); }
  };
  const grouped = list => GROUPS.flatMap(statuses => list.filter(order => statuses.includes(order.status))).map(order => order.id);
  const wanted = async (state, range, text = '') => {
    const account = await agent('account.get'), all = (await agent('orders.list')).orders, bounds = range ? ranges(account.now).get(range) : {};
    const inside = order => (!state || order.status === state) && (!bounds.from || Date.parse(order.placed_at) >= Date.parse(bounds.from)) && (!bounds.to || Date.parse(order.placed_at) <= Date.parse(bounds.to))
      && (!text || order.restaurant_name.toLowerCase().includes(text) || order.id === text);
    return { args: { ...(state ? { status: state } : {}), ...bounds }, ids: grouped(all.filter(inside)), all, bounds, now: account.now };
  };
  const filtered = () => t.sent(ORDERS).filter(call => Object.keys(call.arguments ?? {}).length > 0);
  const lastFilter = () => filtered().at(-1)?.arguments ?? null;
  const heading = () => page.evaluate(() => document.activeElement.matches('[data-list=orders] > [data-page-heading]'));
  const page_ = () => page.evaluate(() => document.querySelector('.frame').dataset.page);
  await page.addInitScript(() => {
    globalThis.__asked = globalThis.__answered = 0;
    const { fetch } = globalThis, { json } = Response.prototype, answered = () => setTimeout(() => { globalThis.__answered += 1; });
    globalThis.fetch = async (...args) => { globalThis.__asked += 1; try { return await fetch(...args); } catch (e) { answered(); throw e; } };
    Response.prototype.json = async function () { try { return await json.call(this); } finally { answered(); } };
  });
  const quiet = () => page.waitForFunction(() => globalThis.__answered === globalThis.__asked);
  const drawAgain = async () => { await page.locator('[data-action=open-cart]').click(); await cross.click(); await t.settled(); };

  await t.instrument();
  await t.exposeState();
  await t.open('[data-restaurant-id]');
  await load(seeded());
  const homeBefore = await page.locator('[data-home]').innerText();
  await nav('Orders');
  const options = await page.locator('[data-filter]').evaluateAll(list => list.map(pill => { const box = document.getElementById(pill.getAttribute('aria-controls')); return [pill.localName + ' ' + pill.getAttribute('aria-haspopup'), box.getAttribute('aria-label'), [...box.querySelectorAll('[role=option]')].map(option => [option.dataset.value, option.textContent]), pill.value]; }));
  check('Orders has a Status filter with All statuses and the six statuses under their labels, and a Placed filter with any time, the last 30 days, the last 3 months, this year and last year', same(options, [['button listbox', 'Status', [['', 'All statuses'], ...STATUS], ''], ['button listbox', 'Placed', PLACED, '']]));
  const texts = async () => page.locator('[data-list=orders] [data-order-id]').evaluateAll(list => list.map(row => [row.dataset.orderId, [...row.querySelectorAll('.order-text > span')].map(part => part.textContent)]));
  const rowsWanted = async (state = '', range = '') => { const want = await wanted(state, range), byOrder = new Map(want.all.map(order => [order.id, order])); return want.ids.map(id => [id, rowText(byOrder.get(id), want.now)]); };
  const amounts = [[await texts(), await rowsWanted()]];
  await choose('cancelled', '3m');
  amounts.push([await texts(), await rowsWanted('cancelled', '3m')]);
  await choose('', '');
  const refunded = amounts[0][1].filter(([, parts]) => parts.length === 4).map(([id]) => id);
  check('Every order row shows its restaurant, status line, total and any refund exactly as an independent orders.list read says, also with a filter', amounts.every(([seen, want]) => want.length > 0 && same(seen, want)) && ['o-5', 'o-6', 'o-8'].every(id => refunded.includes(id)) && amounts[1][1].length < amounts[0][1].length);

  const combos = [['', ''], ...STATUS.map(([value]) => [value, '']), ...PLACED.slice(1).map(([value]) => ['', value]), ...PLACED.slice(1).map(([value]) => ['delivered', value]), ['cancelled', 'last-year'], ['', '']];
  const results = [], bounded = [];
  for (const [state, range] of combos) {
    await choose(state, range);
    const want = await wanted(state, range), seen = await rows();
    results.push([state, range, same(seen, want.ids) && (state || range ? isDeepStrictEqual(lastFilter(), want.args) : same(t.sent(ORDERS).at(-1).arguments, {})) && same(await filters(), [state, range])]);
    if (range && !state) bounded.push([range, [want.bounds.from, want.bounds.to].every(edge => want.all.some(order => Date.parse(order.placed_at) === Date.parse(edge)) && want.all.some(order => Date.parse(order.placed_at) === Date.parse(edge) + (edge === want.bounds.from ? -1 : 1)))
      && want.ids.length > 0 && want.ids.length < want.all.length]);
  }
  const literal = ranges(NOW);
  check('Each status, each date range and both together send exactly the test’s own status, from and to, and show exactly the orders that an unfiltered Agent read has inside those bounds, with an order on each bound and one a millisecond outside it', results.length === 17 && results.every(([, , ok]) => ok) && bounded.length === 4 && bounded.every(([, ok]) => ok)
    && same([...literal.entries()], [['30d', { from: '2026-10-20T00:00:00-04:00', to: NOW }], ['3m', { from: '2026-08-18T00:00:00-04:00', to: NOW }], ['this-year', { from: '2026-01-01T00:00:00-05:00', to: '2026-12-31T23:59:59.999-05:00' }], ['last-year', { from: '2025-01-01T00:00:00-05:00', to: '2025-12-31T23:59:59.999-05:00' }]]));

  const month = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'long', year: 'numeric' });
  const keyOf = (iso, zone = ZONE) => { const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit' }).formatToParts(new Date(iso)).map(part => [part.type, part.value])); return parts.year + '-' + parts.month; };
  const past = (await agent('orders.list')).orders.filter(order => ['delivered', 'cancelled'].includes(order.status)), expectedPast = [];
  for (const order of past) {
    if (expectedPast.findLast(entry => entry[0] === 'month')?.[1] !== keyOf(order.placed_at)) expectedPast.push(['month', keyOf(order.placed_at), 'h4', month.format(new Date(order.placed_at))]);
    expectedPast.push(['row', order.id, keyOf(order.placed_at)]);
  }
  const shownPast = await page.evaluate(() => {
    const out = [];
    let inPast = false, current = null;
    for (const node of document.querySelector('[data-list=orders]').children) {
      if (node.matches('h3')) { inPast = node.textContent === 'Past'; continue; }
      if (node.dataset.month) { current = node.dataset.month; out.push(['month', current, node.localName, node.textContent]); continue; }
      if (node.dataset.orderId && inPast) out.push(['row', node.dataset.orderId, current]);
    }
    return out;
  });
  const keys = expectedPast.filter(entry => entry[0] === 'month').map(entry => entry[1]), late = byId(past, 'o-297');
  check('Past has a heading for each month, newest first, by the month placed in New York: an order placed at 8:30 PM on 31 October in New York, already November in UTC and in London, is under October 2026', same(shownPast, expectedPast) && keys.length > 12 && same([...keys].sort().reverse(), keys) && new Set(keys).size === keys.length
    && keyOf(late.placed_at) === '2026-10' && keyOf(late.placed_at, 'UTC') === '2026-11' && keyOf(late.placed_at, 'Europe/London') === '2026-11' && shownPast.some(entry => same(entry, ['row', 'o-297', '2026-10'])));

  const cut = [];
  for (const width of [1280, 390]) {
    await size(width);
    for (const range of ['30d', '3m', 'this-year', 'last-year']) {
      await choose('', range);
      const want = await wanted('', range), from = want.bounds.from, byOrder = new Map(want.all.map(order => [order.id, order])), partial = localParts(Date.parse(from), ZONE).date.endsWith('-01') ? null : keyOf(from), expected = [];
      for (const order of want.ids.map(id => byOrder.get(id)).filter(order => ['delivered', 'cancelled'].includes(order.status))) {
        const key = keyOf(order.placed_at);
        if (expected.at(-1)?.[0] !== key) expected.push([key, month.format(new Date(order.placed_at)) + (key === partial ? ', from ' + format(from, { month: 'long', day: 'numeric' }) : ''), true]);
      }
      const shown = await page.locator('[data-list=orders] [data-month]').evaluateAll(list => list.map(node => { const box = node.getBoundingClientRect(); return [node.dataset.month, node.textContent, node.checkVisibility() && node.scrollWidth <= node.clientWidth && box.left >= 0 && box.right <= innerWidth]; }));
      cut.push([width, range, same(shown, expected) && expected.length > 0 && expected.filter(([, text]) => text.includes(', from ')).length === (['30d', '3m'].includes(range) ? 1 : 0) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)]);
    }
    await choose('', '');
  }
  await size(1280);
  check('Under a Placed filter, the month heading where the range starts after the 1st says from which day it holds orders (“October 2026, from October 20” for the last 30 days, “August 2026, from August 18” for the last 3 months), and no other heading does; at 1280 and 390 px each heading is shown in full', cut.length === 8 && cut.every(([, , ok]) => ok) && same(cut.map(([width, range]) => width + ' ' + range), ['1280 30d', '1280 3m', '1280 this-year', '1280 last-year', '390 30d', '390 3m', '390 this-year', '390 last-year']));

  const focus = [];
  for (const [now, range, start] of [['2027-03-20T10:00:00-04:00', '30d', '2027-02-19T00:00:00-05:00'], ['2027-05-31T10:00:00-04:00', '3m', '2027-02-28T00:00:00-05:00'], ['2028-05-31T10:00:00-04:00', '3m', '2028-02-29T00:00:00-05:00']]) {
    await load(seeded(now), policies, now);
    await nav('Orders');
    await choose('', range);
    const want = await wanted('', range);
    focus.push(want.now === now && isDeepStrictEqual(want.args, { from: start, to: now }) && isDeepStrictEqual(lastFilter(), want.args) && same(await rows(), want.ids) && want.ids.length > 0
      && want.all.some(order => order.placed_at === start) && want.all.some(order => Date.parse(order.placed_at) === Date.parse(start) - 1) && !want.ids.includes(want.all.find(order => Date.parse(order.placed_at) === Date.parse(start) - 1).id));
    await choose('', '');
  }
  check('On 20 March, “Last 30 days” starts at midnight on 19 February before the clock change; on 31 May, “Last 3 months” starts at midnight on 28 February, or 29 February in a leap year; both bounds are sent exactly and both edges are right', same(focus, [true, true, true]));

  await load(seeded(), policies, NOW);
  await nav('Orders');
  await choose('delivered', '3m');
  const kept = [await rows(), lastFilter()];
  await reload();
  const survived = same([await rows(), lastFilter(), await filters()], [...kept, ['delivered', '3m']]) && kept[0].length > 1;
  await type('masa');
  const narrowed = await wanted('delivered', '3m', 'masa'), typed = [await rows(), lastFilter()];
  await type('');
  await nav('Restaurants');
  const homeWith = [await page.locator('[data-home]').innerText(), t.sent(ORDERS).filter(call => Object.keys(call.arguments).length === 0).length > 0];
  check('Filters survive Refresh, the search box narrows the filtered rows, and Home does not change with a filter', survived && same(typed, [narrowed.ids, narrowed.args]) && narrowed.ids.length > 0 && narrowed.ids.length < kept[0].length && same(homeWith, [homeBefore, true]) && homeBefore.includes('Reorder'));

  const ways = [];
  for (const width of [1280, 390]) {
    await size(width);
    await load(seeded(), policies, NOW);
    await nav('Orders');
    await choose('delivered', '');
    const inside = (await rows()).at(-1);
    await page.locator('[data-order-id="' + inside + '"]').click();
    await page.locator('article[data-order="' + inside + '"]').waitFor();
    await t.settled();
    await page.locator('[data-action=all-orders]').click();
    await t.settled();
    const back = await page.evaluate(id => document.activeElement.dataset.orderId === id, inside);
    await choose('preparing', '');
    await page.locator('[data-order-id=o-11]').click();
    await page.locator('article[data-order=o-11]').waitFor();
    await t.settled();
    await t.event({ event_id: 'web-orders-pickup-' + width, at: '2026-11-18T12:0' + (width === 1280 ? 1 : 2) + ':00-05:00', operation: 'order.picked_up', payload: { order_id: 'o-11' } });
    await reload();
    const open = [await page_(), await page.locator('article[data-order=o-11]').getAttribute('data-status')];
    await page.locator('[data-action=all-orders]').click();
    await t.settled();
    ways.push(back && same(open, ['order', 'picked_up']) && await page_() === 'orders' && await heading() && same(await filters(), ['preparing', '']) && !(await rows()).includes('o-11')
      && await page.locator('[data-list=orders] > [data-page-heading]').evaluate(node => { const box = node.getBoundingClientRect(); return box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom && box.bottom <= innerHeight; }));
    await choose('', '');
  }
  await size(1280);
  check('At both widths, All orders focuses the chosen row while the filter shows it; an order that a Refresh moves out of the filter stays open, and All orders then focuses the Orders heading, in view, with the filters kept', same(ways, [true, true]));

  await load(seeded(), policies, NOW);
  await nav('Orders');
  await choose('scheduled', 'last-year');
  const none = await page.evaluate(() => {
    const list = document.querySelector('[data-list=orders]'), empty = list.querySelector('[data-orders-none]');
    return [list.querySelectorAll('[data-order-id]').length, empty ? [...empty.querySelectorAll('h3, p, button')].map(node => [node.localName, node.textContent, node.dataset.action ?? null]) : null, list.querySelectorAll('[data-extra-error]').length];
  });
  await page.locator('[data-action=clear-filters]').click();
  await t.settled();
  const cleared = [await filters(), await rows(), (await wanted('', '')).ids];
  await choose('delivered', '');
  await load({ ...structuredClone(fixture), orders: [], notices: [] }, policies, NOW);
  const nothing = [];
  for (const width of [1280, 390]) {
    await size(width);
    await nav('Orders');
    nothing.push(await page.evaluate(() => {
      const list = document.querySelector('[data-list=orders]');
      return [[...list.querySelectorAll('h2, h3, h4, p')].map(node => [node.localName, node.textContent]), list.querySelectorAll('select, button, [data-order-id]').length, document.querySelectorAll('[data-filter]').length, getComputedStyle(list.querySelector('h3')).textAlign];
    }));
  }
  await size(1280);
  check('Filters that find nothing stay, with their own empty state and Clear filters, which shows every order again; with no orders at all, Orders has only its heading and one line, without filters, at both widths',
    same(none, [0, [['h3', 'No orders found', null], ['p', 'Try other filters.', null], ['button', 'Clear filters', 'clear-filters']], 0]) && same(cleared[0], ['', '']) && same(cleared[1], cleared[2]) && cleared[1].length > 50
    && nothing.length === 2 && nothing.every(found => same(found, [[['h2', 'Orders'], ['h3', 'No orders'], ['p', 'Orders you place appear here.']], 0, 0, 'start'])));

  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of 403/);
  const refusal = await t.business('env.snapshot', {});
  const failure = async () => page.evaluate(() => {
    const list = document.querySelector('[data-list=orders]'), failed = list.querySelector('[data-orders-failed]');
    return [list.querySelectorAll('[data-order-id]').length, list.querySelectorAll('[data-orders-none], .empty').length, failed ? [...failed.querySelectorAll('p, button')].map(node => [node.localName, node.textContent, node.dataset.extraError ?? node.dataset.action ?? null]) : null, document.querySelector('#status').textContent];
  });
  const shape = [0, 0, [['p', 'The orders for these filters could not be loaded.', 'orders'], ['button', 'Refresh orders', 'refresh-orders'], ['button', 'Clear filters', 'clear-filters']], 'All changes saved'];
  const stillWorks = async () => {
    await page.locator('[data-action=open-cart]').click();
    await page.locator('[data-action=increase][data-line-id=ol-basket]').click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    const quantity = (await t.data()).cart.lines[0].quantity;
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
    const total = Number(await page.locator('[data-total]').getAttribute('data-total')), quote = await agent('checkout.preview', { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 0 });
    await leave.click();
    await t.settled();
    return [quantity, total === quote.total_cents, await page_()];
  };
  await load(seeded(), policies, NOW);
  await nav('Orders');
  await choose('delivered', '');
  const good = await rows();
  const dropped = await t.failRead(call => call.name === 'plateway.orders.list' && 'status' in call.arguments);
  await reload();
  const failedRead = [await failure(), await filters()];
  const usable = await stillWorks();
  const stillFailed = await failure();
  await dropped.release();
  await (await page.locator('[data-action=refresh-orders]').count() ? page.locator('[data-action=refresh-orders]') : refresh).click();
  await t.settled();
  const recovered = await rows();
  const refuse = async route => {
    const call = JSON.parse(route.request().postData() || '{}');
    if (call.name === ORDERS && call.arguments && 'status' in call.arguments) await route.fulfill({ status: refusal.http, contentType: 'application/json', body: JSON.stringify(refusal.body) });
    else await route.fallback();
  };
  await page.route('**/api/call', refuse);
  await reload();
  const refusedRead = [await failure(), await filters()];
  const usableAgain = await stillWorks();
  await page.locator('[data-action=clear-filters]').click();
  await t.settled();
  const afterClear = [await filters(), await rows()];
  await page.unroute('**/api/call', refuse);
  check('A failed or Host-refused filtered read shows its own error with Refresh orders and Clear filters, never the empty state or other rows, while the cart and a checkout preview still work; Refresh orders and Clear filters then show the right rows',
    refusal.http === 403 && same(failedRead, [shape, ['delivered', '']]) && same(stillFailed, shape) && same(refusedRead, [shape, ['delivered', '']]) && same(usable, [2, true, 'orders']) && same(usableAgain, [3, true, 'orders'])
    && good.length > 0 && same(recovered, good) && same(afterClear, [['', ''], (await wanted('', '')).ids]) && dropped.hits() > 0);

  const placements = [];
  const checkout = async () => {
    await page.locator('[data-action=open-cart]').click();
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
  };
  await load(seeded(), policies, NOW);
  await nav('Orders');
  await choose('cancelled', 'last-year');
  await type('zzz');
  await checkout();
  const since = t.sent(ORDERS).length;
  await page.locator('[data-action=place-order]').click();
  await page.locator('article[data-order][data-status=submitted]').waitFor();
  await t.settled();
  const first = await page.locator('article[data-order]').getAttribute('data-order');
  placements.push([await search.inputValue(), t.sent(ORDERS).slice(since).every(call => Object.keys(call.arguments).length === 0)]);
  await page.locator('[data-action=all-orders]').click();
  await t.settled();
  placements.push([await filters(), (await rows()).includes(first), await page.evaluate(id => document.activeElement.dataset.orderId === id, first)]);
  await t.business('plateway.cart.add_item', { item_id: 'mi-3', option_ids: [], quantity: 1, expected_version: await t.version(), request_id: 'web-orders-again' });
  await choose('cancelled', '');
  await type('zzz');
  await checkout();
  const lost = await t.dropAfterCommit(call => call.name === 'plateway.orders.place');
  await page.locator('[data-action=place-order]').click();
  await page.locator('[data-action=retry-unknown]').waitFor();
  await t.settled();
  await t.release();
  await page.locator('[data-action=retry-unknown]').click();
  await page.locator('article[data-order="' + lost.forwarded.order_id + '"]').waitFor();
  await t.settled();
  const duplicate = await page.locator('[data-flash]').innerText();
  placements.push([await search.inputValue(), duplicate.includes('was already placed')]);
  await page.locator('[data-action=all-orders]').click();
  await t.settled();
  placements.push([await filters(), (await rows()).includes(lost.forwarded.order_id)]);
  check('A confirmed placement, and a duplicate success after Retry, clear the filters and the search box and show the new order', same(placements, [['', true], [['', ''], true, true], ['', true], [['', ''], true]]) && lost.forwarded?.status === 'committed');

  const expectedPhotos = async () => {
    const restaurants = new Map();
    for (const { id } of fixture.restaurants) restaurants.set(id, (await agent('restaurants.get', { restaurant_id: id })).restaurant);
    return new Map((await agent('orders.list')).orders.map(order => [order.id, photoOf(restaurants.get(order.restaurant_id))]));
  };
  const pictures = async () => {
    await page.waitForFunction(() => [...document.querySelectorAll('[data-list=orders] img')].every(image => image.dataset.photoReady === 'true'));
    const shown = await t.photos(), seen = await page.locator('[data-list=orders] [data-order-id]').evaluateAll(list => list.map(row => [row.dataset.orderId, [...row.querySelectorAll('img')].map(image => image.dataset.photoId)]));
    const order = grouped((await agent('orders.list')).orders), expected = await expectedPhotos(), ids = [...new Set(shown.map(photo => photo.id))].sort();
    return { exact: same(seen.map(([id]) => id), order) && seen.every(([id, images]) => same(images, expected.get(id) ? [expected.get(id)] : [])), ids: seen.map(([id, images]) => [id, images[0] ?? null]),
      decoded: shown.length > 0 && shown.every(photo => photo.decoded) && ids.every(id => shown.some(photo => photo.id === id && photo.sha256 === recorded.get(id)?.sha256)) && same(ids, [...new Set(seen.flatMap(([, images]) => images))].sort()) };
  };
  await load(seeded(), policies, NOW);
  const viewed = [];
  for (const width of [1280, 390]) {
    await size(width);
    await nav('Orders');
    viewed.push(await pictures());
  }
  await size(1280);
  const far = !byId(fixture.restaurants, 'r-6').zones.some(zone => zone.zone_id === byId(fixture.addresses, 'a-1').zone_id) && await valueOf(page.locator('[data-field=search-address]')) === 'a-1';
  const saffron = viewed[0].ids.filter(([, photo]) => photo === 'restaurant:r-6').length;
  const failing = await t.failRead(call => call.name === 'plateway.restaurants.get' && call.arguments.restaurant_id === 'r-6');
  await reload();
  const hidden = await pictures(), works = await stillWorks();
  await failing.release();
  await load(seeded(undefined, data => { byId(data.restaurants, 'r-6').cuisines = ['indian', 'vegan']; }), policies, NOW);
  await nav('Orders');
  const other = await pictures();
  const withoutSaffron = viewed[0].ids.map(([id, photo]) => [id, photo === 'restaurant:r-6' ? null : photo]);
  check('Order rows show the photo of their restaurant only when restaurants.get confirms its name and cuisines, decoded and with its recorded hash, at both widths and also for Saffron Lane, which does not deliver to Home; a failed read or other cuisines hide only that restaurant’s photos, and the cart and a checkout preview still work',
    viewed.length === 2 && viewed.every(view => view.exact && view.decoded) && far && saffron > 1 && hidden.decoded && same(hidden.ids, withoutSaffron) && failing.hits() > 0 && same(works, [2, true, 'orders'])
    && other.exact && other.decoded && same(other.ids, withoutSaffron) && other.ids.some(([, photo]) => photo));

  await load(seeded(), policies, NOW);
  await nav('Orders');
  await choose('preparing', '');
  const states = [];
  await page.evaluate(() => {
    globalThis.__states = [];
    const note = () => { const s = globalThis.__plateway(), now = JSON.stringify([s.orders.find(order => order.id === 'o-11')?.status, s.orderRows?.orders?.map(order => order.id) ?? null]); if (globalThis.__states.at(-1) !== now) globalThis.__states.push(now); };
    note();
    new MutationObserver(note).observe(document.querySelector('#app'), { subtree: true, childList: true, attributes: true, characterData: true });
  });
  let reply = null;
  const change = async route => {
    const call = JSON.parse(route.request().postData() || '{}');
    if (reply || call.name !== ORDERS || !call.arguments?.status) return route.fallback();
    reply = 'waiting';
    await t.event({ event_id: 'web-orders-versions', at: '2026-11-18T12:05:00-05:00', operation: 'order.picked_up', payload: { order_id: 'o-11' } });
    const response = await route.fetch();
    reply = await response.json();
    await route.fulfill({ response });
  };
  const versionBefore = await t.version(), reads = t.sent('plateway.account.get').length;
  await page.route('**/api/call', change);
  await reload();
  await page.unroute('**/api/call', change);
  for (const state of await page.evaluate(() => globalThis.__states)) states.push(JSON.parse(state));
  const after = await wanted('preparing', '');
  check('Only a successful filtered orders.list returns a newer version: the page loads once more, and no mixed view is ever published', t.sent('plateway.account.get').length - reads === 3 && reply.version.epoch === versionBefore.epoch && reply.version.revision === versionBefore.revision + 1
    && same(states.at(0), ['preparing', ['o-11']]) && states.every(([state, ids]) => state === 'preparing' ? ids.includes('o-11') : !ids.includes('o-11'))
    && same(states.at(-1), ['picked_up', after.ids]) && same(await rows(), after.ids));

  await load(seeded(), policies, NOW);
  await nav('Orders');
  const older = await t.holdAfterReply(call => call.name === ORDERS && call.arguments.status === 'delivered');
  await pick(status, 'delivered');
  await older.arrived;
  await pick(status, 'cancelled');
  await t.settled();
  const newer = [await rows(), await filters()];
  await older.release();
  await quiet();
  await drawAgain();
  const cancelledRows = (await wanted('cancelled', '')).ids;
  check('Of two overlapping filter loads, only the newer one is shown, also after the page is drawn again', same(newer, [cancelledRows, ['cancelled', '']]) && same([await rows(), await filters()], [cancelledRows, ['cancelled', '']]) && cancelledRows.length > 0);

  const lostNothing = [];
  await choose('', '');
  const busy = await t.holdAfterReply(call => call.name === ORDERS && Object.keys(call.arguments).length === 0);
  await refresh.click();
  await busy.arrived;
  await pick(status, 'delivered');
  await t.settled();
  await busy.release();
  await quiet();
  await drawAgain();
  lostNothing.push(same([await rows(), await filters()], [(await wanted('delivered', '')).ids, ['delivered', '']]));
  await choose('', '');
  const pending = await t.holdAfterReply(call => call.name === ORDERS && call.arguments.status === 'cancelled' && !('from' in call.arguments));
  await pick(status, 'cancelled');
  await pending.arrived;
  await pick(placed, 'last-year');
  await t.settled();
  await pending.release();
  await quiet();
  await drawAgain();
  const both = await wanted('cancelled', 'last-year');
  lostNothing.push(same([await rows(), await filters()], [both.ids, ['cancelled', 'last-year']]) && isDeepStrictEqual(lastFilter(), both.args) && both.ids.length > 0 && both.ids.length < (await wanted('', 'last-year')).ids.length);
  await choose('cancelled', '');
  const typing = await t.holdAfterReply(call => call.name === ORDERS && call.arguments.status === 'cancelled');
  await pick(page.locator('[data-filter=placed]'), 'last-year');
  await typing.arrived;
  await search.fill('lantern');
  await t.settled();
  await typing.release();
  await quiet();
  await drawAgain();
  lostNothing.push(same([await rows(), await filters(), lastFilter()], [(await wanted('cancelled', 'last-year', 'lantern')).ids, ['cancelled', 'last-year'], (await wanted('cancelled', 'last-year')).args]));
  await type('');
  await choose('submitted', '');
  await page.locator('[data-order-id=o-298]').click();
  await page.locator('article[data-order=o-298]').waitFor();
  await t.settled();
  const during = await t.holdAfterReply(call => call.name === 'plateway.cart.get');
  await refresh.click();
  await during.arrived;
  await search.fill('masa');
  await t.settled();
  await during.release();
  await quiet();
  await drawAgain();
  lostNothing.push(same([await page_(), await rows(), await filters()], ['orders', ['o-298'], ['submitted', '']]) && (await t.data()).orders.find(order => order.id === 'o-298').status === 'submitted');
  await type('');
  lostNothing.push(same(await rows(), ['o-298']));
  await page.locator('[data-order-id=o-298]').click();
  await page.locator('article[data-order=o-298]').waitFor();
  await t.settled();
  await page.locator('[data-action=cancel-order]').click();
  await page.locator('[data-action=confirm-cancel]').waitFor();
  await t.settled();
  await t.failNextDiscovery();
  await page.locator('[data-action=confirm-cancel]').click();
  await page.locator('#status[data-error=true]').waitFor();
  await t.settled();
  await t.release();
  const written = [(await t.data()).orders.find(order => order.id === 'o-298').status, await page.locator('[data-flash]').innerText()];
  await page.locator('[data-action=all-orders]').click();
  await t.settled();
  const stale = [await rows(), await filters()];
  await reload();
  lostNothing.push(written[0] === 'cancelled' && /^Your order from Masa Verde was cancelled; \$\d+\.\d{2} refunded to /.test(written[1]) && same(stale, [['o-298'], ['submitted', '']]) && same([await rows(), await filters()], [[], ['submitted', '']]) && await page.locator('[data-orders-none]').count() === 1);
  check('Filters and their rows are never lost or mixed: a filter change during a Refresh, a change of the other filter during a filter load, a search typed during a filter load, a page change during a Refresh and a Refresh that fails after a write keep the newest filters with their own rows', same(lostNothing, [true, true, true, true, true, true]));

  const layout = [];
  const measure = async (width, state) => {
    await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); scrollTo(0, 0); globalThis.__stops = new Set(); });
    const stops = [];
    for (let i = 0; i < 30 && stops.length < 8; i += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const node = document.activeElement;
        if (node === document.body || globalThis.__stops.has(node)) return null;
        globalThis.__stops.add(node);
        if (!node.closest('[data-list=orders]')) return 'outside';
        const box = node.getBoundingClientRect(), tabs = document.querySelector('nav'), top = document.querySelector('.toolbar').getBoundingClientRect().bottom;
        const bottom = innerWidth <= 760 && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight;
        return box.height > 0 && box.top >= top - 0.5 && box.bottom <= bottom + 0.5 && node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)) && getComputedStyle(node).outlineStyle === 'solid';
      });
      if (stop === null) break;
      if (stop !== 'outside') stops.push(stop);
    }
    const shape = await page.evaluate(narrow => {
      const list = document.querySelector('[data-list=orders]'), outer = list.getBoundingClientRect(), controls = [...list.querySelectorAll('button, select')].filter(node => node.checkVisibility());
      return document.documentElement.scrollWidth <= innerWidth && controls.every(node => { const box = node.getBoundingClientRect(); return box.left >= outer.left - 0.5 && box.right <= outer.right + 0.5 && (!narrow || box.height >= 40); })
        && [...list.querySelectorAll(':not(select, option)')].every(node => !node.clientWidth || node.scrollWidth <= node.clientWidth + 1);
    }, width <= 760);
    layout.push([width, state, shape && stops.length >= (state === 'nothing' ? 0 : 2) && stops.every(Boolean)]);
  };
  await load(seeded(), policies, NOW);
  for (const [state, setUp] of [['filtered', () => choose('delivered', '3m')], ['none', () => choose('scheduled', 'last-year')], ['failed', async () => { await choose('delivered', ''); }]]) {
    let failingRead = null;
    for (const width of WIDTHS) {
      await size(width);
      await nav('Orders');
      await setUp();
      if (state === 'failed' && !failingRead) { failingRead = await t.failRead(call => call.name === ORDERS && 'status' in call.arguments); await reload(); }
      await measure(width, state);
    }
    if (failingRead) { await failingRead.release(); await reload(); }
    await choose('', '');
  }
  await load({ ...structuredClone(fixture), orders: [], notices: [] }, policies, NOW);
  for (const width of WIDTHS) { await size(width); await nav('Orders'); await measure(width, 'nothing'); }
  await size(1280);
  const searched = [];
  const unmatched = () => page.evaluate(() => {
    const list = document.querySelector('[data-list=orders]'), box = document.querySelector('.toolbar input[type=search]');
    return { rows: list.querySelectorAll('[data-order-id]').length, empty: [...list.querySelectorAll('.empty h3, .empty p, .empty button')].map(node => [node.localName, node.textContent]),
      none: [...list.querySelectorAll('h3')].some(node => node.textContent === 'No orders'), box: box.getAttribute('placeholder'), flash: [...document.querySelectorAll('[data-flash]')].map(node => node.textContent) };
  });
  const missing = text => ({ rows: 0, empty: [['h3', 'No orders from a restaurant matching “' + text + '”'], ['p', 'Orders are found by restaurant name.'], ['button', 'Clear search']], none: false, box: 'Search orders by restaurant' });
  const dish = byId(fixture.dishes, BASKET.lines[0].item_id), shop = byId(fixture.restaurants, BASKET.restaurant_id);
  for (const width of [1280, 390]) {
    await size(width);
    await load(seeded(), policies, NOW);
    await nav('Orders');
    await type('zzz');
    const alone = await unmatched();
    await type('');
    await search.blur();
    await page.locator('[data-action=open-cart]').click();
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').click();
    await page.locator('article[data-order][data-status=submitted]').waitFor();
    await t.settled();
    const placedId = await page.locator('article[data-order]').getAttribute('data-order');
    const placedMessage = await page.locator('[data-flash]').allTextContents();
    const beside = [];
    for (const text of [dish.name, dish.name.toLowerCase().split(' ').slice(0, 2).join(' '), shop.cuisines[0], 'zzz']) { await type(text); beside.push([text, await unmatched()]); }
    let cleared = [null, false, []];
    if (await page.locator('[data-action=clear-search]').count() === 1) {
      await page.locator('[data-action=clear-search]').click();
      await t.settled();
      cleared = [await search.inputValue(), await search.evaluate(node => node === document.activeElement), await rows()];
    }
    await type(shop.name);
    const found = await rows();
    await type('');
    searched.push(same({ ...alone, flash: [] }, { ...missing('zzz'), flash: [] })
      && beside.every(([text, got]) => same({ ...got, flash: [] }, { ...missing(text), flash: [] }) && same(got.flash, []))
      && placedMessage.includes('Your order from ' + shop.name + ' was placed.')
      && cleared[0] === '' && cleared[1] && cleared[2].includes(placedId) && found.includes(placedId));
  }
  await size(1280);
  check('Orders says what its search box finds, restaurant names: text that matches no order, also the dish or cuisine of an order just placed, names the text, says so and offers Clear search, never “No orders”, at both widths', searched.length === 2 && searched.every(Boolean));
  check('At 1280, 1024, 761, 760, 390 and 320 px, Orders with filters, without results, with a failed read and without any orders does not scroll sideways, keeps its controls inside the page and at least 40 px high on a phone, and by keyboard every filter, button and row shows its focus without being covered by the bars', layout.length === 24 && layout.every(([, , ok]) => ok));
}

module.exports = { id: 'orders', steps };
