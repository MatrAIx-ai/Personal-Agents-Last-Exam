'use strict';
const fs = require('node:fs');
const path = require('node:path');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const policies = read('fixtures/policies.json');
const { photos } = read('gui/photos/PHOTOS.json');
const { light, fixture, pick, valueOf, refreshOf, offered, groupsOf, tipping, placeText, chipsOf } = require('./shared.cjs');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (records, id) => records.find(record => record.id === id);
const simple = ({ kind, id }) => kind === 'dish' && offered(byId(fixture.dishes, id)) && groupsOf(byId(fixture.dishes, id)).every(group => !group.required);
const near = ({ restaurant_id }) => byId(fixture.restaurants, restaurant_id).zones.some(zone => zone.zone_id === fixture.addresses[0].zone_id);
const serving = ({ restaurant_id }) => { const shop = byId(fixture.restaurants, restaurant_id); return !shop.paused && shop.hours.wed.some(([from, to]) => from <= '12:00' && (to > '12:00' || to < from)); };
const chips = chipsOf(fixture.restaurants.filter(({ id }) => near({ restaurant_id: id })));
const dish = photos.find(record => simple(record) && near(record) && serving(record) && byId(fixture.restaurants, record.restaurant_id).zones.length > 1 && chips.includes(byId(fixture.restaurants, record.restaurant_id).cuisines[0]));
const shop = byId(fixture.restaurants, dish.restaurant_id);
const order = fixture.orders.filter(record => record.status === 'delivered' && record.lines.some(line => photos.some(photo => photo.kind === 'dish' && photo.id === line.item_id && photo.name === line.name))).at(-1);
const WIDTHS = [1280, 390];
const CLIENT = ['.brand h1', '.toolbar input[type=search]', '.toolbar button', '#status', 'nav', '#records', '.detail', '#app > dialog'];
const OLD = ['.app-shell', '.sidebar', '.sidebar-foot', '.app-main', '.workspace', '.collection', '.collection-head', '.section-title', '.collection-count'];
const PARTS = { restaurants: '[data-list=restaurants]', restaurant: 'article[data-restaurant]', cart: '.window[open] [data-list=cart]', checkout: '[data-view=checkout]', orders: '[data-list=orders]', order: 'article[data-order]', account: '[data-list=account]' };

async function steps(t) {
  const { page, check } = t;
  const search = page.locator('.toolbar input[type=search]'), address = page.locator('[data-field=search-address]');
  const refresh = refreshOf(page);
  const leave = page.locator('.toolbar [data-action=go-back]'), cart = page.locator('[data-action=open-cart]'), cross = page.locator('[data-action=close-window]');
  const row = (kind, id) => page.locator('[data-' + kind + '-id="' + id + '"]');
  const nav = async name => {
    if (await cross.isVisible()) await cross.click();
    if (await leave.isVisible()) await leave.click();
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
  };
  const choose = async (kind, id) => {
    await row(kind, id).click();
    await page.locator('article[data-' + kind + '="' + id + '"]').waitFor();
    await t.settled();
  };
  const type = async text => { await search.fill(text); await t.settled(); };
  const open = {
    restaurants: () => nav('Restaurants'),
    restaurant: async () => { await nav('Restaurants'); await choose('restaurant', shop.id); },
    cart: async () => { await nav('Restaurants'); await cart.click(); },
    checkout: async () => { await open.cart(); await page.locator('[data-action=go-to-checkout]').click(); },
    orders: () => nav('Orders'),
    order: async () => { await nav('Orders'); await choose('order', order.id); },
    account: () => nav('Account')
  };
  const size = async (width, height = width === 390 ? 844 : 900) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  };
  const drawAgain = async () => { await cart.click(); await cross.click(); };
  const load = async (data, rules, id) => { await t.loadSeed({ data, policies: rules, request_id: 'web-frame-' + id }); await refresh.click(); await t.settled(); };
  const quiet = () => page.waitForFunction(() => globalThis.__answered === globalThis.__asked);
  const where = () => page.evaluate(parts => {
    const heading = document.querySelectorAll('[data-page-heading]');
    return {
      page: document.querySelector('.frame').dataset.page, parts: Object.keys(parts).filter(name => document.querySelector(parts[name])?.checkVisibility()),
      heading: heading.length === 1 ? heading[0].textContent : heading.length, focused: document.activeElement === heading[0], y: scrollY,
      outlined: getComputedStyle(document.activeElement).outlineStyle !== 'none' && parseFloat(getComputedStyle(document.activeElement).outlineWidth) >= 2
    };
  }, PARTS);
  const focused = locator => locator.evaluate(node => node === document.activeElement);
  const clear = locator => locator.evaluate(node => {
    const box = node.getBoundingClientRect(), tabs = document.querySelector('nav'), fixed = innerWidth <= 760 && tabs.checkVisibility();
    return box.height > 0 && box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom && box.bottom <= (fixed ? tabs.getBoundingClientRect().top : innerHeight);
  });

  const requests = [], violations = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.exposeFunction('__violation', text => { violations.push(text); });
  await page.addInitScript(selectors => {
    addEventListener('securitypolicyviolation', e => globalThis.__violation(e.effectiveDirective));
    const { replaceChildren } = Element.prototype, { json, blob } = Response.prototype, { fetch } = globalThis;
    Element.prototype.replaceChildren = function (...nodes) {
      replaceChildren.apply(this, nodes);
      if (this.id === 'app') globalThis.__client ??= selectors.map(selector => this.querySelector(selector));
    };
    globalThis.__asked = globalThis.__answered = 0;
    const answered = () => setTimeout(() => { globalThis.__answered += 1; });
    globalThis.fetch = async (...args) => { globalThis.__asked += 1; try { return await fetch(...args); } catch (e) { answered(); throw e; } };
    for (const [name, read] of Object.entries({ json, blob })) Response.prototype[name] = async function () { try { return await read.call(this); } finally { answered(); } };
    const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { ...source, set(url) { if (globalThis.__late) globalThis.__late.push(() => source.set.call(this, url)); else source.set.call(this, url); } });
  }, CLIENT);

  const addresses = [];
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(frame.url()); });
  await t.open(PARTS.restaurants);
  const unchanged = [];
  const works = async name => {
    const account = () => t.sent('plateway.account.get').length, results = [];
    const loaded = async action => {
      const before = account();
      await action();
      await t.settled();
      results.push(account() >= before + 2, await page.locator('#status').textContent() === 'All changes saved');
    };
    await loaded(() => refresh.click());
    for (const label of ['Orders', 'Account', 'Restaurants']) {
      await nav(label);
      results.push((await page.locator('nav [aria-current=page]').allInnerTexts()).join().trim() === label, (await where()).page === label.toLowerCase());
    }
    await loaded(() => search.fill('o-1'));
    await loaded(() => search.fill(''));
    const nodes = await page.evaluate(([client, old]) => ({
      own: globalThis.__client.every((node, i) => node?.isConnected && node.closest('#app') && document.querySelectorAll(client[i]).length === (client[i] === '.toolbar button' ? 4 : 1)),
      refresh: [...document.querySelectorAll('button')].filter(button => button.getAttribute('aria-label') === 'Refresh' && button.title === 'Refresh' && !button.textContent.trim()).length, h1: document.querySelectorAll('h1').length,
      old: old.filter(selector => document.querySelector(selector)), top: [...document.querySelector('#app').children].map(node => node.className || node.localName)
    }), [CLIENT, OLD]);
    unchanged.push([name, results.every(Boolean) && same(nodes, { own: true, refresh: 1, h1: 1, old: [], top: ['frame', 'dialog'] })]);
  };

  const base = () => ({ ...structuredClone(fixture), cart: { restaurant_id: shop.id, lines: [{ id: 'ol-frame', item_id: dish.id, option_ids: [], quantity: 1, label: null }] } });
  await works('first load');
  await load(base(), policies, 'cart');
  for (const name of Object.keys(open)) { await open[name](); await works(name); }
  t.allowConsole(/net::ERR_FAILED/);
  await t.failNextDiscovery();
  await refresh.click();
  await page.locator('#status[data-error=true]').waitFor();
  await t.settled();
  await t.release();
  await works('error');
  await t.infra.call('env.reset', { expected_version: await t.version() });
  await works('reset');
  const strict = structuredClone(policies);
  for (const policy of Object.values(strict)) policy.allow = policy.allow.filter(name => !['plateway.restaurants.get', 'plateway.cart.get', 'plateway.orders.list'].includes(name));
  await load(base(), strict, 'strict');
  const denied = [];
  for (const name of ['restaurants', 'orders', 'account']) { await open[name](); denied.push([(await where()).heading, await page.locator('main').innerText()]); }
  const { holder } = await t.host.client.call('plateway.account.get', {}), uncounted = [await cart.getAttribute('aria-label'), await cart.innerText()];
  await works('policy change');
  for (const policy of Object.values(strict)) policy.allow = policies.sandbox.allow.filter(name => name !== 'plateway.orders.get');
  await load(base(), strict, 'details');
  await open.orders();
  await row('order', order.id).click();
  await page.locator('[data-page=order]').waitFor();
  await t.settled();
  const closedOrder = [(await where()).heading, (await where()).focused, (await page.locator('main').innerText()).includes('Order details are not allowed by the current policy.')];
  await page.locator('[data-action=all-orders]').click();
  closedOrder.push(await focused(row('order', order.id)));
  await load(base(), policies, 'base');
  await works('seed load');
  check('The name, search box, Refresh, status, menu, list, detail and dialog are the shared client’s own, each there once, and nothing of its old frame is left: ' + unchanged.map(([name]) => name).join(', '), unchanged.length === 12 && unchanged.every(([, ok]) => ok));
  check('Without the tools for restaurant details, the cart, orders or order details, each page has its heading and says what is not allowed, and the cart button has no number', same(uncounted, ['Cart', '']) && same(closedOrder, ['Order from ' + byId(fixture.restaurants, order.restaurant_id).name, true, true, true])
    && same(denied.map(([heading]) => heading), ['Restaurants', 'Orders', holder.name]) && denied[0][1].includes('Restaurant details are not allowed by the current policy.') && denied[1][1].includes('Order history is not allowed by the current policy.'));

  await open.cart();
  const lost = await t.dropAfterCommit(call => call.name === 'plateway.cart.update_item');
  await page.locator('[data-action=increase]').click();
  await page.locator('[data-action=retry-unknown]').waitFor();
  await t.settled();
  await t.release();
  const locked = [];
  for (const name of Object.keys(open)) {
    await open[name]();
    if (name === 'restaurant') { await row('item', dish.id).click(); await page.locator('[data-action=add-to-cart], [data-conflict=dish]').first().waitFor(); await t.settled(); }
    if (name === 'order') await page.locator('[data-action=rate-order], [data-action=report-issue], [data-action=reorder]').first().waitFor();
    const buttons = () => page.locator('#app button:visible:not(.pill-pick)').evaluateAll(list => ({ all: list.length, off: list.filter(button => button.disabled).length, retry: list.some(button => button.dataset.action === 'retry-unknown') }));
    const pills = () => page.locator('#app .pill-pick:visible').evaluateAll(list => [list.length > 0, list.every(pill => !pill.disabled)]);
    const held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
    await refresh.click();
    await held.arrived;
    const during = await buttons(), busy = await page.locator('.toolbar').evaluate(bar => getComputedStyle(bar).boxShadow), usable = await pills();
    await held.release();
    await t.settled();
    const after = await buttons();
    locked.push(same(usable, [true, true]) && during.off === during.all && during.retry && after.off === 0 && after.all === during.all && busy !== 'none' && await page.locator('.toolbar').evaluate(bar => getComputedStyle(bar).boxShadow) === 'none');
    if (name === 'restaurant') await page.locator('[data-action=close-window]').click();
  }
  check('On each page, a load marks the top bar and disables every button, also Retry, Dismiss and the quantity stepper, and then enables all of them again; the pills stay usable, as the drop-downs they replace were', lost.forwarded?.status === 'committed' && locked.length === 7 && locked.every(Boolean));

  const looks = await page.evaluate(() => {
    const make = (name, className, text = '') => { const node = document.createElement(name); node.className = className; node.textContent = text; document.querySelector('main').append(node); return node; };
    const css = (node, part) => getComputedStyle(node, part), dialog = document.querySelector('#app > dialog'), input = make('input', '');
    const made = [make('p', 'form-error'), make('p', 'form-error', 'Error'), make('p', 'flash', 'x'), make('button', '', 'x'), make('div', 'empty', 'x'), input], [none, error, hidden, off, empty] = made;
    hidden.hidden = true;
    off.disabled = true;
    const closed = css(dialog).display;
    dialog.showModal();
    const box = dialog.getBoundingClientRect(), modal = [css(dialog).padding, css(dialog, '::backdrop').backgroundColor, box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, [...dialog.querySelectorAll('button')].every(button => button.offsetHeight >= 40)];
    dialog.close();
    const result = [closed, modal, css(none).display, css(error).color !== css(empty).color && css(error).display !== 'none', css(hidden).display, parseFloat(css(off).opacity) < 1, css(empty).textAlign, css(input).borderRadius, css(document.body).getPropertyValue('--accent')];
    for (const node of made) node.remove();
    return { result, sheets: document.styleSheets.length, adopted: document.adoptedStyleSheets.length, links: document.querySelectorAll('link[rel~=stylesheet], style').length };
  });
  check('Our sheet replaces the shared one, which is not requested, and covers errors, forms, the dialog, and empty, hidden and disabled elements', same(looks, { result: ['none', ['24px', 'rgba(0, 0, 0, 0.45)', true, true], 'none', true, 'none', true, 'center', '10px', '#3269c9'], sheets: 0, adopted: 1, links: 0 })
    && requests.includes('/app.js') && !requests.includes('/shared/style.css'));

  const bad = { wide: [], small: [], covered: [], stops: [], names: [], headings: [], landmarks: [], current: [] }, orders = [];
  for (const width of WIDTHS) {
    await size(width);
    for (const name of Object.keys(open).filter(place => place !== 'cart')) {
      const label = name + ' ' + width;
      await open[name]();
      const tree = (await page.locator('body').ariaSnapshot()).split('\n').map(line => line.trim()), levels = tree.flatMap(line => line.match(/^- heading .*\[level=(\d)\]/)?.[1] ?? []).map(Number);
      if (!(levels[0] === 1 && levels.indexOf(1, 1) === -1 && levels.every((level, i) => i === 0 || level <= levels[i - 1] + 1) && typeof (await where()).heading === 'string')) bad.headings.push(label);
      if (!['- banner:', '- main:', '- navigation "Plateway navigation":'].every((start, i) => tree.filter(line => line === start).length === (i === 2 && name === 'checkout' ? 0 : 1))) bad.landmarks.push(label);
      if (tree.some(line => /^- (button|combobox|searchbox|textbox|radio|checkbox)\b(?! ")/.test(line))) bad.names.push(label);
      const current = await page.locator('[aria-current=page]:visible').evaluateAll(list => list.map(node => node.dataset.section ?? node.dataset.action));
      if (!same(current, { checkout: [], restaurant: ['restaurants'], order: ['orders'] }[name] ?? [name])) bad.current.push(label);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.body.scrollWidth > innerWidth)) bad.wide.push(label);
      if (width === 390) bad.small.push(...(await page.locator('#app :is(button, select, summary, input:not([type=radio], [type=checkbox]), label:has(> input:is([type=radio], [type=checkbox]))):visible').evaluateAll(list => list.filter(node => node.getBoundingClientRect().height < 40).map(node => node.outerHTML.slice(0, 90)))).map(html => label + ' ' + html));
      await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); scrollTo(0, 0); globalThis.__stops = new Set(); });
      const stops = [];
      for (let i = 0; i < 100; i += 1) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
          const node = document.activeElement;
          if (node === document.body || globalThis.__stops.has(node)) return null;
          globalThis.__stops.add(node);
          const box = node.getBoundingClientRect(), style = getComputedStyle(node), bar = node.closest('.toolbar, nav'), tabs = document.querySelector('nav');
          const bottom = !bar && innerWidth <= 760 && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight, top = bar ? 0 : document.querySelector('.toolbar').getBoundingClientRect().bottom;
          const hit = [[0.5, 0.5], [0.5, 0.1], [0.5, 0.9]].every(([x, y]) => { const found = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y); return found && (node.contains(found) || found.contains(node) && !found.matches('nav, .toolbar')); });
          return { name: node.getAttribute('aria-label') ?? node.textContent, bar: !!bar, seen: node.checkVisibility() && box.width > 0 && box.top >= top - 0.5 && box.bottom <= bottom + 0.5 && hit, outline: style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
        });
        if (!stop) break;
        stops.push(stop);
      }
      if (!(stops.length > (name === 'account' ? 6 : 8) && stops.every(stop => stop.outline) && stops.findLastIndex(stop => stop.bar) < stops.findIndex(stop => !stop.bar))) bad.stops.push(label);
      bad.covered.push(...stops.filter(stop => !stop.seen).map(stop => label + ' ' + stop.name.slice(0, 40)));
      orders.push([label, stops.filter(stop => stop.bar).map(stop => stop.name)]);
      if (!await page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight);
        const last = [...document.querySelectorAll('main *')].filter(node => node.checkVisibility() && node.childElementCount === 0 && node.textContent.trim() && node.id !== 'status').map(node => node.getBoundingClientRect().bottom), tabs = document.querySelector('nav');
        return Math.max(...last) <= (innerWidth <= 760 && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight);
      })) bad.covered.push(label + ' end');
      if (!await page.evaluate(() => [...document.querySelectorAll('.toolbar :is(button, select, input), nav button')].every(control => { const y = scrollY; control.focus(); control.scrollIntoView({ block: 'nearest' }); return scrollY === y; }))) bad.covered.push(label + ' scrolls');
    }
  }
  check('At 1280 and 390 px, with the Retry banner, no page scrolls sideways', bad.wide.length === 0);
  check('At 390 px, every control is at least 40 px high on every page', bad.small.length === 0);
  check('By keyboard, every control on every page is visible and not covered when it has focus, at both widths; nothing covers the end of a page; and focus in the top bar or menu does not scroll it', bad.covered.length === 0);
  check('Every control shows its focus, and the top bar and menu come before the page', bad.stops.length === 0);
  const menu = ['Restaurants', 'Orders', 'Account'], deliver = 'Deliver to: ' + fixture.addresses[0].label + ' — ' + placeText(fixture.addresses[0]), bars = { 1280: ['Search', deliver, 'Cart (2)', 'Refresh', ...menu], 390: ['Refresh', deliver, 'Search', 'Cart (2)', ...menu] };
  check('Tab follows the order on screen in the top bar and menu at both widths, and Checkout has only its way back and Refresh', orders.length === 12 && orders.every(([label, names]) => same(names, label.startsWith('checkout') ? ['Back to ' + shop.name, 'Refresh'] : bars[label.split(' ')[1]])));
  check('Every page has one banner, main and h1, its own heading and no skipped level; the menu is a landmark except on Checkout; and every control has a name', bad.headings.length === 0 && bad.landmarks.length === 0 && bad.names.length === 0);
  check('Exactly the menu item or cart button of the current page has aria-current, and nothing does on Checkout', bad.current.length === 0);

  await size(1280);
  await nav('Restaurants');
  await page.locator('[data-action=dismiss-unknown]').click();
  const shape = async () => page.evaluate(() => {
    const menu = document.querySelector('nav'), links = [...menu.children].map(link => [link.querySelector('svg').getBoundingClientRect(), link.children[1].getBoundingClientRect()]);
    const box = menu.getBoundingClientRect(), gap = (a, b) => Math.round(a - b);
    return [menu.checkVisibility() && [box.left, gap(innerWidth, box.right), box.top, gap(innerHeight, box.bottom)], menu.offsetWidth, links.every(([, label]) => label.width > 1), document.querySelector('.toolbar').offsetHeight, links.map(([symbol]) => symbol.width).join()];
  });
  const shapes = {};
  for (const name of Object.keys(open)) {
    await size(1280);
    await open[name]();
    shapes[name] = [];
    for (const width of [1280, 761, 760, 390, 761]) { await size(width, 800); shapes[name].push(await shape()); }
  }
  const full = width => [[0, width - 184, 64, 0], 184, true, 64, '20,20,20'], icons = width => [[0, width - 72, 64, 0], 72, false, 64, '20,20,20'], tabs = width => [[0, 0, 736, 0], width, true, 112, '20,20,20'], gone = height => [false, 0, false, height, '0,0,0'];
  check('From 761 px, the menu is on the left, and only its icons show on a restaurant page or up to 1100 px; up to 760 px, it is a tab bar and the top bar has two rows; on Checkout, there is no menu and only one row', Object.entries(shapes).every(([name, found]) =>
    same(found, name === 'checkout' ? [64, 64, 56, 56, 64].map(gone) : [(name === 'restaurant' ? icons : full)(1280), icons(761), tabs(760), tabs(390), icons(761)])));

  const crossings = [];
  await size(1280);
  for (const [name, field, change] of [['restaurant', '[data-field=label]', 'For Sam'], ['cart', '[data-field=label]', 'For Alex'], ['checkout', '[data-field=tip]', '4.25'], ['order', '[data-field=rating-text]', 'Arrived hot.']]) {
    await open[name]();
    if (name === 'restaurant') await row('item', dish.id).click();
    if (name === 'cart' && !await page.locator('[data-action=save-line]').isVisible()) await page.locator('[data-action=edit-line]').click();
    if (name === 'order') await page.locator('[data-action=rate-order]').click();
    if (name === 'checkout') await page.locator('[data-tip=other]').check();
    await page.locator(field).waitFor();
    await t.settled();
    await page.locator(field).fill(change);
    await page.locator(field).focus();
    const at = name === 'cart' ? 'restaurants' : name;
    const state = () => page.evaluate(selector => { const jumps = [...document.querySelectorAll('main .menu-nav, main .store-bar')].find(node => node.checkVisibility()); return [document.querySelector('.frame').dataset.page, [document.querySelector('main [data-hours]')?.innerText, jumps && jumps.innerText + '\n'].reduce((text, part) => part ? text.replace(part, '') : text, document.querySelector('main').innerText) + document.querySelector('.window').innerText.replace(/(Go to checkout)\s+· \d+/, '$1'), document.querySelector(selector).value, document.activeElement === document.querySelector(selector), jumps && [...jumps.querySelectorAll('[data-jump]')].map(node => node.textContent)]; }, field);
    const before = await state();
    for (const width of [760, 761, 390, 1280]) { await size(width); crossings.push(before[2] === change && before[3] && before[0] === at && (name !== 'restaurant' || before[4].length > 1) && same(await state(), before)); }
    await refresh.click();
    await t.settled();
    crossings.push(await page.locator(field).inputValue() === change && (await where()).page === at);
    if (name === 'restaurant') await page.locator('[data-action=close-window]').click();
  }
  check('Crossing 760 px in both directions keeps the page, its text (the menu sections move between the left column and the bar), the draft and the focus, and Refresh keeps the page and the draft', crossings.length === 20 && crossings.every(Boolean));

  await load(base(), policies, 'pages');
  const pages = [], keyboard = [];
  for (const width of WIDTHS) {
    await size(width, 500);
    await open.account();
    for (const name of Object.keys(open)) {
      await page.evaluate(() => scrollTo(0, 9999));
      await open[name]();
      const { page: shown, parts, heading, focused: focus, y } = await where();
      pages.push(name === 'cart' ? shown === 'restaurants' && same(parts, ['restaurants', 'cart']) && await focused(page.locator('#window-heading')) : shown === name && same(parts, [name]) && typeof heading === 'string' && (['restaurant', 'checkout', 'order'].includes(name) ? focus && y === 0 : !focus && await focused(page.locator('nav [data-section=' + name + ']'))));
    }
    for (const [kind, id] of [['restaurant', shop.id], ['order', order.id]]) {
      await open[kind + 's']();
      await row(kind, id).focus();
      await page.keyboard.press('Enter');
      await page.locator('article[data-' + kind + '="' + id + '"]').waitFor();
      await t.settled();
      const opened = await where();
      await page.locator('[data-action=all-' + kind + 's]').focus();
      await page.keyboard.press('Enter');
      keyboard.push(opened.focused && opened.outlined && opened.y === 0 && await focused(row(kind, id)) && (await where()).outlined);
    }
  }
  check('At both widths, each page shows only itself; a restaurant, the cart, Checkout and an order open at the top with focus on the heading, and the menu keeps focus on its item', pages.length === 14 && pages.every(Boolean));
  check('By keyboard, opening a restaurant or an order and going back shows the focus on the heading and then on the row', keyboard.length === 4 && keyboard.every(Boolean));

  const returns = [];
  for (const width of WIDTHS) {
    for (const [kind, text] of [['restaurant', 'e'], ['order', 'maya']]) {
      await size(width, 420);
      await open[kind + 's']();
      await type(text);
      const ids = () => page.locator('main [data-' + kind + '-id]').evaluateAll((list, name) => list.map(node => node.dataset[name]), kind + 'Id');
      const listed = await ids(), id = listed.at(-1);
      await row(kind, id).scrollIntoViewIfNeeded();
      await page.mouse.move(1, 1);
      await page.evaluate(() => scrollBy(0, 5));
      const y = (await where()).y, middle = await row(kind, id).boundingBox();
      await page.mouse.click(middle.x + middle.width / 2, middle.y + middle.height / 2);
      await page.locator('article[data-' + kind + '="' + id + '"]').waitFor();
      await t.settled();
      const top = (await where()).y;
      await page.evaluate(() => scrollTo(0, 40));
      await cart.click();
      const from = (await where()).parts;
      await cross.click();
      const kept = await where(), onCart = await focused(cart);
      await refresh.click();
      await t.settled();
      const still = await where();
      await page.locator('[data-action=all-' + kind + 's]').click();
      returns.push(listed.length > 1 && y > 0 && top === 0 && same([...from].sort(), ['cart', kind]) && kept.page === kind && kept.y === 40 && onCart && still.page === kind && still.y === 40
        && (await where()).page === kind + 's' && (await where()).y === y && await focused(row(kind, id)) && await clear(row(kind, id)) && same(await ids(), listed) && await search.inputValue() === text);
      await type('');
    }
    await open.restaurants();
    await page.locator('[data-cuisine="' + shop.cuisines[0] + '"]').click();
    await page.locator('[data-delivery-note]', { hasText: ' of the ' }).waitFor();
    await t.settled();
    await choose('restaurant', shop.id);
    await cart.click();
    await page.locator('[data-action=go-to-checkout]').click();
    const name = await leave.evaluate(node => node.textContent);
    await leave.click();
    const back = [(await where()).page, (await where()).heading, name, await focused(cart)];
    await page.locator('[data-action=all-restaurants]').click();
    returns.push(same(back, ['restaurant', shop.name, 'Back to ' + shop.name, true]) && await page.locator('[data-cuisine="' + shop.cuisines[0] + '"]').getAttribute('aria-pressed') === 'true' && await focused(row('restaurant', shop.id)));
    await page.locator('[data-cuisine=""]').click();
    await t.settled();
  }
  check('At both widths, every way back keeps the filters, the search and the scroll position, and focuses the row, or the cart button after the cart and Checkout', returns.length === 6 && returns.every(Boolean));

  const headings = [], moved = base();
  const renamed = base();
  byId(renamed.restaurants, order.restaurant_id).name = 'Another name';
  byId(moved.restaurants, shop.id).zones = byId(moved.restaurants, shop.id).zones.filter(zone => zone.zone_id !== fixture.addresses[0].zone_id);
  for (const width of WIDTHS) {
    await size(width, 420);
    await load(base(), policies, 'row-' + width);
    await open.restaurants();
    await page.evaluate(() => scrollTo(0, 120));
    await choose('restaurant', shop.id);
    await load(moved, policies, 'gone-' + width);
    const stays = (await where()).heading;
    await page.locator('[data-action=all-restaurants]').click();
    headings.push(stays === shop.name && await row('restaurant', shop.id).count() === 0 && (await where()).focused && await clear(page.locator('[data-page-heading]')));
    await load(base(), policies, 'named-' + width);
    await open.orders();
    await type(byId(fixture.restaurants, order.restaurant_id).name);
    await page.evaluate(() => scrollTo(0, 300));
    await choose('order', order.id);
    await load(renamed, policies, 'renamed-' + width);
    await page.locator('[data-action=all-orders]').click();
    headings.push(await row('order', order.id).count() === 0 && (await where()).heading === 'Orders' && (await where()).focused && await clear(page.locator('[data-page-heading]')));
    await type('');
  }
  check('At both widths, if the row is gone, the way back focuses the heading of the list, which is in view', headings.length === 4 && headings.every(Boolean));

  await size(1280);
  await load(base(), policies, 'stays');
  const left = [], others = fixture.restaurants.filter(record => record.id !== shop.id && near({ restaurant_id: record.id }));
  for (const [name, back] of [['restaurant', page.locator('[data-action=all-restaurants]')], ['order', page.locator('[data-action=all-orders]')], ['checkout', leave]]) {
    await open[name]();
    await back.click();
    const after = (await where()).page;
    await refresh.click();
    await t.settled();
    left.push(after !== name && (await where()).page === after);
  }
  await open.restaurant();
  await nav('Orders');
  await nav('Restaurants');
  await refresh.click();
  await t.settled();
  left.push((await where()).page === 'restaurants');
  for (const [name, kind] of [['restaurants', 'restaurant'], ['orders', 'order']]) {
    await open[kind]();
    const held = await t.holdAfterReply(call => call.name === 'plateway.cart.get');
    await refresh.click();
    await held.arrived;
    await search.focus();
    await search.fill('a');
    await t.settled();
    const results = await where();
    await held.release();
    await quiet();
    const late = await where();
    await drawAgain();
    left.push(results.page === name && late.page === name && (await where()).page === name);
    await type('');
  }
  check('A redraw, Refresh or late load never brings back a restaurant, an order or Checkout that the user has left', left.length === 6 && left.every(Boolean));

  const searched = [];
  for (const width of WIDTHS) {
    await size(width);
    for (const kind of ['restaurant', 'order']) {
      await open[kind]();
      await search.focus();
      await page.keyboard.type('maya');
      await page.waitForFunction(part => document.querySelector(part)?.checkVisibility(), PARTS[kind + 's']);
      await t.settled();
      const box = await search.boundingBox();
      searched.push((width === 390 ? same([box.x, box.width], [16, 358]) : box.width > 600) && (await where()).page === kind + 's' && await focused(search) && await search.inputValue() === 'maya' && (await page.locator('main [data-' + kind + '-id]').allInnerTexts()).every(text => text.includes('Maya Taqueria')));
      await type('');
    }
  }
  check('Typing in the search box on a restaurant or an order shows the results at both widths; the box keeps focus and, on a phone, fills its row', searched.length === 4 && searched.every(Boolean));

  const truth = [], note = page.locator('[data-delivery-note]'), home = fixture.addresses[0], far = fixture.addresses.find(({ zone_id }) => !fixture.restaurants.some(({ zones }) => zones.some(zone => zone.zone_id === zone_id)));
  const shownNow = async () => [await valueOf(address), ...await note.allInnerTexts()];
  const failing = async (match, action) => {
    const reads = await t.failRead(match);
    await action();
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    return async () => { await reads.release(); await refresh.click(); await t.settled(); };
  };
  await size(1280);
  await nav('Restaurants');
  const count = await note.innerText();
  let recover = await failing(call => call.name === 'plateway.restaurants.search' && call.arguments.address_id === far.id, () => pick(address, far.id));
  truth.push(await shownNow());
  await drawAgain();
  truth.push(await shownNow());
  await recover();
  truth.push(await shownNow());
  recover = await failing(call => call.name === 'plateway.restaurants.search' && 'text' in call.arguments, () => search.fill('maya'));
  await drawAgain();
  truth.push(await shownNow());
  await search.fill('');
  await recover();
  await pick(address, far.id);
  await page.locator('main', { hasText: 'No restaurants found' }).waitFor();
  const farNow = await shownNow();
  await pick(address, home.id);
  await note.waitFor();
  await t.settled();
  check('After a switch of address or a search that fails, the address and the sentence still belong to the results on screen', count.endsWith(' restaurants deliver to ' + home.label + '.') && truth.length === 4 && truth.every(shown => same(shown, [home.id, count])) && same(farNow, [far.id]));

  const mixed = [];
  for (const [kind, tool, id] of [['restaurant', 'restaurants.get', others[0].id], ['order', 'orders.get', order.id]]) {
    await open[kind + 's']();
    recover = await failing(call => call.name === 'plateway.' + tool && call.arguments[kind + '_id'] === id, async () => { await load(base(), policies, 'unread-' + kind); await row(kind, id).click(); });
    const failed = await where(), onRow = await row(kind, id).evaluateAll(([node]) => !!node && node === document.activeElement);
    await drawAgain();
    const again = await where();
    await recover();
    mixed.push([failed, again, await where()].every(shown => shown.page === kind + 's') && onRow);
  }
  const details = await page.evaluate(() => document.querySelectorAll('article').length);
  await open.restaurants();
  await choose('restaurant', others[0].id);
  const dishesNow = (await t.host.client.call('plateway.restaurants.get', { restaurant_id: others[0].id })).menu;
  const menuNow = [...new Set(dishesNow.map(item => item.section))].flatMap(section => dishesNow.filter(item => item.section === section).map(item => item.id));
  mixed.push((await where()).heading === others[0].name && same(await page.locator('[data-item-id]').evaluateAll(list => list.map(node => node.dataset.itemId)), menuNow));
  check('A restaurant or an order that cannot be loaded does not open, its row keeps focus, and no later redraw shows it; a heading and its content always belong together', details === 0 && mixed.length === 3 && mixed.every(Boolean));

  await load({ ...base(), cart: { restaurant_id: null, lines: [] } }, policies, 'empty');
  const landed = [];
  await open.order();
  await page.locator('[data-action=reorder]').click();
  await page.locator('.window[open] [data-flash]').waitFor();
  await t.settled();
  landed.push(await focused(page.locator('[data-flash]')));
  await cross.click();
  landed.push((await where()).page);
  await load(base(), policies, 'place');
  await open.checkout();
  await page.locator('[data-action=preview]').click();
  await page.locator('[data-action=place-order]').click();
  await page.locator('[data-page=order]').waitFor();
  await t.settled();
  landed.push((await where()).focused, (await where()).heading, (await where()).y, [await page.locator('article[data-order]').getAttribute('data-order'), await page.locator('article[data-order] [data-order-sub]').textContent()]);
  check('Reorder opens the cart with focus on its message and a way back to the order, and a placed order opens at the top with focus on its heading', same(landed.slice(0, 5), [true, 'order', true, 'Waiting for the restaurant', 0]) && landed[5][0] === (await t.data()).orders.at(-1).id && landed[5][1].startsWith(shop.name + ' · Estimated '));

  const lostShown = [];
  for (const width of WIDTHS) {
    await size(width);
    await load(base(), policies, 'lost-' + width);
    await open.checkout();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
    await t.dropAfterCommit(call => call.name === 'plateway.orders.place');
    await page.locator('[data-action=place-order]').click();
    await page.locator('[data-action=retry-unknown]').waitFor();
    await t.settled();
    await t.release();
    lostShown.push(await clear(page.locator('.banner')));
    await page.locator('[data-action=dismiss-unknown]').click();
  }
  check('After a lost placement, the whole Retry banner is in view and not covered, at both widths', lostShown.length === 2 && lostShown.every(Boolean));

  const status = page.locator('#status'), statuses = [];
  for (const width of WIDTHS) {
    await size(width, 420);
    await open.orders();
    const hidden = await status.evaluate(node => [node.textContent, node.getAttribute('role'), node.offsetWidth, node.offsetHeight, node.checkVisibility()]);
    await t.failNextDiscovery();
    await refresh.focus();
    await page.keyboard.press('Enter');
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    await t.release();
    await page.evaluate(() => scrollTo(0, 600));
    const shown = await status.evaluate(node => { const box = node.getBoundingClientRect(); return [Math.round(box.top - document.querySelector('.toolbar').getBoundingClientRect().bottom), box.height >= 40, box.right <= innerWidth, document.elementFromPoint(box.left + 20, box.top + 15) === node]; });
    const kept = await focused(refresh);
    const held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
    await page.keyboard.press('Enter');
    await held.arrived;
    await search.focus();
    await held.release();
    await t.settled();
    statuses.push(same(hidden, ['All changes saved', 'status', 0, 0, false]) && same(shown, [0, true, true, true]) && kept && await focused(search));
  }
  check('“All changes saved” is not shown; an error stays in view below the top bar; and Refresh gets its focus back after a load, unless the user has moved on', statuses.length === 2 && statuses.every(Boolean));

  const still = [];
  await load(base(), policies, 'photos');
  for (const width of WIDTHS) {
    await size(width);
    for (const name of ['restaurants', 'restaurant', 'cart', 'checkout', 'orders', 'order']) {
      await open.account();
      await page.evaluate(() => { globalThis.__late = []; });
      await open[name]();
      if (name === 'checkout') await page.locator('[data-action=cart-row]').click();
      const boxes = () => page.evaluate(() => [document.documentElement.scrollHeight, ...[...document.querySelectorAll('main *, .window *')].map(node => { const box = node.getBoundingClientRect(); return [box.x, box.y + scrollY, box.width, box.height]; })]);
      const images = () => page.locator(':is(main, .window) img').evaluateAll(list => list.map(image => [image.naturalWidth > 0, image.width > 0 && image.height > 0]));
      const before = await boxes(), empty = await images();
      await page.evaluate(() => { const late = globalThis.__late; globalThis.__late = null; for (const show of late) show(); });
      await page.waitForFunction(() => [...document.querySelectorAll(':is(main, .window) img')].every(image => image.dataset.photoReady === 'true'));
      still.push(empty.length > 0 && empty.every(image => same(image, [false, true])) && (await images()).every(image => same(image, [true, true])) && same(await boxes(), before));
    }
  }
  check('On every page with photos at both widths, photos that arrive late have their size from the start and move nothing on the page', still.length === 12 && still.every(Boolean));
  check('There was no CSP violation in the whole group, and after the access link the address kept its path, had no query and only ever showed a page route', violations.length === 0 && addresses.length > 1
    && addresses.slice(1).every(url => { const at = new URL(url); return at.origin === t.host.url && at.pathname === '/' && at.search === '' && /^(#\/((restaurants|orders)(\/[A-Za-z0-9][A-Za-z0-9_.:-]{0,99})?(\?[^#]*)?|account|checkout|credits))?$/.test(at.hash); }));
}

module.exports = { id: 'frame', steps, seed: light };
