'use strict';
const { light, fixture, policies, same, byId, money, placeText, shared, refreshOf } = require('./shared.cjs');

const ZONE = fixture.time_zone;
const STATUS = { scheduled: 'Scheduled', submitted: 'Waiting for the restaurant', preparing: 'Preparing', picked_up: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
const ACTIVE = ['submitted', 'preparing', 'picked_up'];
const STAGES = ['Sent to the restaurant', 'Preparing', 'On the way', 'Delivered'];
const AT = new Map([['submitted', 1], ['preparing', 2], ['picked_up', 3], ['delivered', 4]]);
const REASONS = new Map([['account_holder', 'by you'], ['not_accepted', 'not accepted by the restaurant in time']]);
const NOWHERE = /\b(maps?|distance|miles?|km|kilomet(?:er|re)s?|met(?:er|re)s?|position|location|located|route|nearby)\b/i;
const WIDTHS = [1280, 1024, 761, 760, 390, 320];
const format = (iso, options) => new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...options }).format(new Date(iso));
const clock = iso => format(iso, { hour: 'numeric', minute: '2-digit' });
const when = (iso, now) => format(iso, { weekday: 'short', month: 'short', day: 'numeric', ...(format(iso, { year: 'numeric' }) === format(now, { year: 'numeric' }) ? {} : { year: 'numeric' }), hour: 'numeric', minute: '2-digit' });
const barFor = status => {
  const at = AT.get(status);
  return at ? { label: 'Order progress', steps: STAGES.map((text, i) => [String(i + 1), i < at ? 'true' : null, i + 1 === at ? 'step' : null, text + (i + 1 === at ? ' (current)' : ''), 1]) } : null;
};

async function steps(t) {
  const { page, check } = t, { heard } = await shared(t);
  const agent = (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const refresh = refreshOf(page);
  const cross = page.locator('[data-action=close-window]'), leave = page.locator('.toolbar [data-action=go-back]');
  const nav = async name => {
    if (await cross.isVisible()) await cross.click();
    if (await leave.isVisible()) await leave.click();
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
    await t.settled();
  };
  const openOrder = async id => {
    await nav('Orders');
    await page.locator('[data-order-id="' + id + '"]').click();
    await page.locator('article[data-order="' + id + '"]').waitFor();
    await t.settled();
  };
  const reload = async () => { await refresh.click(); await t.settled(); };
  const size = async width => { await page.setViewportSize({ width, height: width <= 760 ? 844 : 900 }); await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); })); };
  const event = (id, at, operation, order) => t.event({ event_id: 'web-tracking-' + id, at, operation, payload: { order_id: order } });

  await page.addInitScript(() => {
    globalThis.__bar = bar => ({
      label: bar.localName === 'ol' ? bar.getAttribute('aria-label') : null,
      steps: [...bar.children].map(item => [item.localName === 'li' ? item.dataset.step : null, item.dataset.reached ?? null, item.getAttribute('aria-current'), item.textContent.trim(), item.querySelectorAll('svg[aria-hidden=true]').length])
    });
  });
  const shown = () => page.evaluate(() => {
    const article = document.querySelector('article[data-order]');
    if (!article) return null;
    const heading = article.querySelector('[data-page-heading]'), bars = article.querySelectorAll('[data-stage-bar]'), address = article.querySelector('[data-part=address]');
    return {
      id: article.dataset.order, status: article.dataset.status, heading: [heading?.textContent ?? null, heading?.dataset.orderStatus ?? null],
      sub: article.querySelector('[data-order-sub]')?.textContent ?? null, bar: bars.length === 1 ? globalThis.__bar(bars[0]) : bars.length || null,
      address: address?.querySelector('p')?.textContent ?? null
    };
  });
  const expected = async id => {
    const { order } = await agent('orders.get', { order_id: id }), account = await agent('account.get'), address = byId(account.addresses, order.address_id);
    const arrival = ACTIVE.includes(order.status) ? 'Estimated ' + clock(order.estimated_delivery_at)
      : order.status === 'scheduled' ? 'Scheduled for ' + when(order.delivery_at, account.now) + '; to be sent to the restaurant ' + when(order.release_at, account.now)
        : order.status === 'delivered' ? 'Delivered ' + when(order.delivered_at, account.now) : null;
    return { order, account, view: { id, status: order.status, heading: [STATUS[order.status], order.status], sub: [order.restaurant_name, arrival].filter(Boolean).join(' · '), bar: barFor(order.status), address: address.label + ' — ' + placeText(address) } };
  };
  const matches = async id => { const { view } = await expected(id), seen = await shown(); return { ok: same(seen, view), seen, view }; };
  const homeCard = () => page.evaluate(() => {
    const card = document.querySelector('[data-home-block=active] [data-home-order]');
    if (!card) return null;
    const bars = card.querySelectorAll('[data-stage-bar]');
    return { order: card.dataset.homeOrder, bar: bars.length === 1 ? globalThis.__bar(bars[0]) : bars.length || null };
  });
  const homeExpected = async () => {
    const active = (await agent('orders.list')).orders.map((order, i) => [Date.parse(order.estimated_delivery_at), i, order]).filter(([, , order]) => ACTIVE.includes(order.status)).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(entry => entry[2]);
    return active.length ? { order: active[0].id, bar: barFor(active[0].status) } : null;
  };
  const homeMatches = async () => { await nav('Restaurants'); const seen = await homeCard(), wanted = await homeExpected(); return same(seen, wanted) && (wanted === null || wanted.bar !== null); };
  const spoken = () => page.locator('article[data-order] [data-stage-bar]').ariaSnapshot().catch(() => null);
  const places = [];
  const nowhere = async () => places.push(await page.evaluate(regex => {
    const parts = [document.querySelector('article[data-order]'), document.querySelector('[data-home-block=active]')].filter(Boolean);
    return parts.length > 0 && parts.every(part => !new RegExp(regex, 'i').test(part.innerText) && part.querySelectorAll('canvas, iframe, object, embed, video, img:not([data-photo-id^="dish:"]):not([data-photo-id^="restaurant:"])').length === 0);
  }, NOWHERE.source));
  const kept = async id => {
    const { order, account } = await expected(id);
    const seen = await page.evaluate(() => {
      const article = document.querySelector('article[data-order]'), part = name => article.querySelector('[data-part=' + name + ']');
      const lines = name => part(name) ? [...part(name).querySelectorAll('.metadata-line')].map(line => [...line.children].map(child => child.textContent)) : null;
      return {
        sequence: [...article.querySelectorAll('[data-part]')].map(node => [node.dataset.part, node.querySelector(':scope > h3')?.textContent ?? null]),
        items: [...article.querySelectorAll('[data-part=items] [data-order-line]')].map(line => [line.dataset.orderLine, line.innerText]),
        receipt: lines('receipt'), refunds: lines('refunds'), placed: lines('order'), timeline: lines('timeline'), rating: part('rating')?.innerText ?? null,
        address: part('address')?.querySelector('p')?.textContent ?? null
      };
    });
    const address = byId(account.addresses, order.address_id), card = byId(account.cards, order.card_id);
    const sequence = [['items', 'Items'], ['receipt', 'Receipt'], ...(order.refunds.length ? [['refunds', 'Refunds']] : []), ...(order.rating ? [['rating', 'Your rating']] : []), ['address', 'Deliver to'], ['order', 'Order details'], ['timeline', 'Timeline']];
    return same(seen.sequence, sequence) && seen.address === address.label + ' — ' + placeText(address)
      && same(seen.items.map(([lineId]) => lineId), order.lines.map(line => line.id)) && seen.items.every(([lineId, text]) => { const line = byId(order.lines, lineId); return text.includes(line.quantity + ' × ' + line.name) && text.includes(money(line.subtotal_cents)); })
      && seen.receipt.some(row => same(row, ['Total charged', money(order.total_cents)])) && seen.receipt.some(row => same(row, ['Subtotal', money(order.subtotal_cents)]))
      && (order.refunds.length ? seen.refunds.length === order.refunds.length && order.refunds.every((refund, i) => seen.refunds[i][0] === when(refund.at, account.now) && seen.refunds[i][1].startsWith(money(refund.amount_cents) + ' · ')) : seen.refunds === null)
      && (order.rating ? seen.rating.includes('★'.repeat(order.rating.stars)) && (!order.rating.text || seen.rating.includes(order.rating.text)) : seen.rating === null)
      && same(seen.placed, [['Placed', when(order.placed_at, account.now)], ...(order.mode === 'scheduled' && order.status !== 'scheduled' ? [['Scheduled for', when(order.delivery_at, account.now)]] : []), ['Paid with', card.brand + ' ' + card.masked_number]])
      && same(seen.timeline.map(([at]) => at), order.timeline.map(entry => when(entry.at, account.now)));
  };

  await t.open('[data-restaurant-id]');
  await page.locator('[data-restaurant-id=r-1]').click();
  await page.locator('[data-item-id=mi-3]').click();
  await page.locator('[data-action=add-to-cart]').click();
  await page.locator('[data-flash]', { hasText: 'Added Tom Yum Soup' }).waitFor();
  await t.settled();
  await page.locator('[data-action=open-cart]').click();
  await page.locator('[data-action=go-to-checkout]').click();
  await page.locator('[data-action=preview]').click();
  await page.locator('[data-action=place-order]').click();
  await page.locator('article[data-order]').waitFor();
  await t.settled();
  const placedId = await page.locator('article[data-order]').getAttribute('data-order'), placed = await matches(placedId);
  await nowhere();
  check('Right after placing, the order page shows “Waiting for the restaurant”, its restaurant and estimate, the delivery address, and step 1 of the stage bar as the current step, as an independent Agent read says', placed.ok && placed.view.status === 'submitted');

  const views = [], homes = [], spokenBars = [], cancelling = [];
  await openOrder('o-11');
  views.push(await matches('o-11'));
  spokenBars.push(await spoken());
  await nowhere();
  homes.push(await homeMatches());
  await nowhere();
  await openOrder('o-11');
  await page.locator('[data-action=cancel-order]').click();
  await page.locator('[data-action=confirm-cancel]').click();
  await page.locator('article[data-order=o-11][data-status=cancelled]').waitFor();
  await t.settled();
  const cancelled = [];
  const cancelView = async id => {
    const { order, account, view } = await expected(id), seen = await shown();
    const lines = await page.locator('[data-cancellation] .metadata-line').evaluateAll(list => list.map(line => [...line.children].map(child => child.textContent)));
    const header = await page.locator('article[data-order] [data-order-sub]').textContent();
    return same(seen, view) && view.bar === null && view.sub === order.restaurant_name && !/Estimated|Delivered|Scheduled/.test(header)
      && same(lines, [['Cancelled', when(order.cancellation.at, account.now) + ' · ' + REASONS.get(order.cancellation.reason)], ['Refunded', money(order.refunded_cents)]]) && order.refunded_cents > 0;
  };
  cancelled.push(await cancelView('o-11'));
  const cancelledKept = await kept('o-11');
  await nowhere();
  await openOrder('o-12');
  views.push(await matches('o-12'));
  const scheduledKept = await kept('o-12');
  await nowhere();

  await t.advance('2026-11-18T18:46:00-05:00');
  await reload();
  views.push(await matches('o-12'));
  spokenBars.push(await spoken());
  homes.push(await homeMatches());
  await openOrder(placedId);
  cancelled.push(await cancelView(placedId));
  await event('accepted', '2026-11-18T18:50:00-05:00', 'order.accepted', 'o-12');
  await openOrder('o-12');
  await reload();
  views.push(await matches('o-12'));
  await t.event({ event_id: 'web-tracking-delayed', at: '2026-11-18T18:55:00-05:00', operation: 'order.delayed', payload: { order_id: 'o-12', estimated_delivery: '2026-11-18T19:50:00-05:00' } });
  await reload();
  views.push(await matches('o-12'));
  const delayed = (await expected('o-12')).order;
  homes.push(await homeMatches());
  await openOrder('o-12');
  cancelling.push(await page.locator('[data-action=cancel-order]').count() === 1);
  await event('pickup', '2026-11-18T18:58:00-05:00', 'order.picked_up', 'o-12');
  await page.locator('[data-action=cancel-order]').click();
  await page.locator('article[data-order=o-12] .form-error[data-code]:not(:empty)').first().waitFor();
  await t.settled();
  const refused = await page.locator('article[data-order=o-12] .form-error[data-code]:not(:empty)').allInnerTexts(), afterRefusal = (await agent('orders.get', { order_id: 'o-12' })).order;
  cancelling.push(same(refused, ['This order can no longer be cancelled.']) && afterRefusal.status === 'picked_up' && afterRefusal.refunds.length === 0 && afterRefusal.cancellation === null);
  await reload();
  views.push(await matches('o-12'));
  spokenBars.push(await spoken());
  cancelling.push(await page.locator('[data-action=cancel-order]').count() === 0);
  await nowhere();
  homes.push(await homeMatches());
  await nowhere();
  await event('delivered', '2026-11-18T19:20:00-05:00', 'order.delivered', 'o-12');
  await openOrder('o-12');
  await reload();
  views.push(await matches('o-12'));
  spokenBars.push(await spoken());
  cancelling.push(await page.locator('[data-action=cancel-order]').count() === 0);
  homes.push(await homeMatches());
  check('Driven by the clock, Infra events and Refresh, a scheduled order shows no stage bar, then steps 1, 2, 3 and 4 with the reached steps and only the current one marked by aria-current and “(current)”, and the right header text and time for each status, also the App’s new estimate after a delay, and its delivery address, as Agent reads say',
    views.length === 7 && views.every(view => view.ok) && same(views.map(view => view.view.status), ['preparing', 'scheduled', 'submitted', 'preparing', 'preparing', 'picked_up', 'delivered']) && views[1].view.bar === null
    && views[4].seen.sub === 'The Gyro Project · Estimated 7:50 PM' && delayed.mode === 'scheduled' && Date.parse(delayed.estimated_delivery_at) !== Date.parse(delayed.delivery_at));
  check('For screen readers, the stage bar is a list named “Order progress” whose items read the steps in order, the current one with “(current)”', spokenBars.length === 4 && spokenBars.every((text, i) => {
    const at = [2, 1, 3, 4][i];
    return text === ['- list "Order progress":', ...STAGES.map((label, k) => '  - listitem: ' + label + (k + 1 === at ? ' (current)' : ''))].join('\n');
  }));
  check('Home’s active order card shows the same stage bar as the order page for the active order with the earliest estimate, at every active status, and no card once no order is active', same(homes, [true, true, true, true, true]));
  check('A cancelled order shows its reason and its refund from the App, by you or because the restaurant did not accept it in time, without a stage bar or an arrival time', same(cancelled, [true, true]));
  check('A picked-up or delivered order offers no Cancel order, and a Cancel order pressed after the courier picked the order up shows the App’s refusal in plain words and changes nothing', same(cancelling, [true, true, true, true]));

  await openOrder('o-12');
  await page.locator('[data-action=rate-order]').click();
  await page.locator('[data-stars="5"]').check();
  await page.locator('[data-field=rating-text]').fill('Warm and on time.');
  await page.locator('[data-action=send-rating]').click();
  await page.locator('[data-flash]', { hasText: 'Thanks for rating' }).waitFor();
  await t.settled();
  const reportLine = (await agent('orders.get', { order_id: 'o-12' })).order.lines[0];
  await page.locator('[data-action=report-issue]').click();
  await page.locator('[data-report-line="' + reportLine.id + '"]').check();
  await page.locator('[data-action=send-report]').click();
  await page.locator('[data-flash]', { hasText: 'Report sent' }).waitFor();
  await t.settled();
  const deliveredKept = await kept('o-12');
  await nowhere();
  check('No order page or Home card shows a map, a distance or a position, and the items, receipt, refunds, rating and timeline keep the App’s values, with the delivery address, then Placed and Paid with, after them and before the timeline', scheduledKept && cancelledKept && deliveredKept && places.length === 8 && places.every(Boolean));

  await t.loadSeed({ data: structuredClone(fixture), policies, virtual_now: '2026-11-18T12:00:00-05:00', request_id: 'web-tracking-widths' });
  await reload();
  const fits = [];
  for (const width of WIDTHS) {
    await size(width);
    for (const where of ['home', 'order']) {
      if (where === 'home') await nav('Restaurants');
      else await openOrder('o-11');
      const laid = await page.evaluate(home => {
        const bar = document.querySelector(home ? '[data-home-block=active] [data-stage-bar]' : 'article[data-order] [data-stage-bar]');
        if (!bar) return false;
        const box = bar.getBoundingClientRect(), outer = bar.parentElement.getBoundingClientRect(), items = [...bar.children].map(item => item.getBoundingClientRect());
        const texts = [...bar.querySelectorAll('li > span:last-child')];
        return document.documentElement.scrollWidth <= innerWidth && box.left >= outer.left - 0.5 && box.right <= outer.right + 0.5 && items.length === 4 && items.every(item => Math.abs(item.top - items[0].top) < 0.5 && item.left >= box.left - 0.5 && item.right <= box.right + 0.5)
          && items.every((item, i) => i === 0 || item.left >= items[i - 1].right - 0.5) && texts.length === 4 && texts.every(text => text.scrollWidth <= text.clientWidth + 1 && text.getBoundingClientRect().right <= text.parentElement.getBoundingClientRect().right + 0.5);
      }, where === 'home');
      const stops = [];
      if (where === 'order') {
        await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); scrollTo(0, 0); globalThis.__stops = new Set(); });
        for (let i = 0; i < 40; i += 1) {
          await page.keyboard.press('Tab');
          const stop = await page.evaluate(() => {
            const node = document.activeElement;
            if (node === document.body || globalThis.__stops.has(node)) return null;
            globalThis.__stops.add(node);
            if (!node.closest('article[data-order]')) return 'outside';
            const box = node.getBoundingClientRect(), tabs = document.querySelector('nav'), top = document.querySelector('.toolbar').getBoundingClientRect().bottom;
            const bottom = innerWidth <= 760 && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight;
            return box.height > 0 && box.top >= top - 0.5 && box.bottom <= bottom + 0.5 && node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
          });
          if (stop === null) break;
          if (stop !== 'outside') stops.push(stop);
        }
      }
      fits.push([width, where, laid && (where === 'home' || stops.length >= 2 && stops.every(Boolean))]);
    }
  }
  check('At 1280, 1024, 761, 760, 390 and 320 px, the stage bar on the order page and on Home keeps its four steps side by side inside the page with complete texts, nothing scrolls sideways, and every control of the order page can be focused without being covered by the bars', fits.length === 12 && fits.every(([, , ok]) => ok));

  await size(1280);
  const words = [], visible = () => page.evaluate(() => {
    let text = document.body.innerText;
    for (const node of document.querySelectorAll('.live, #status[data-quiet]')) if (node.innerText) text = text.replace(node.innerText, '');
    const marks = [...document.querySelectorAll('[data-stage-bar] [aria-current=step] .live')];
    return { text, placeholder: document.querySelector('.toolbar input[type=search]').placeholder, hidden: marks.every(node => node.getBoundingClientRect().width <= 1 && node.textContent === ' (current)') };
  });
  const look = async () => words.push(await visible());
  await t.loadSeed({ data: structuredClone(fixture), policies, virtual_now: '2026-11-18T12:00:00-05:00', request_id: 'web-tracking-stale' });
  await reload();
  await look();
  await nav('Restaurants');
  await page.locator('[data-restaurant-id=r-1]').click();
  await page.locator('[data-item-id=mi-3]').click();
  await page.locator('[data-action=add-to-cart]').click();
  await page.locator('[data-flash]', { hasText: 'Added Tom Yum Soup' }).waitFor();
  await t.settled();
  await look();
  await page.locator('[data-item-id=mi-5]').click();
  await page.locator('[data-action=add-to-cart]').click();
  await page.locator('[data-flash]', { hasText: 'Added Ube Coconut Chia Pudding' }).waitFor();
  await t.settled();
  await page.locator('[data-action=open-cart]').click();
  await page.locator('[data-action=go-to-checkout]').click();
  await page.locator('[data-action=preview]').click();
  await page.locator('[data-action=place-order]').click();
  await page.locator('article[data-order]').waitFor();
  await t.settled();
  await look();
  const fresh = await page.locator('article[data-order]').getAttribute('data-order'), freshLines = (await agent('orders.get', { order_id: fresh })).order.lines;
  const AGAIN_CANCEL = 'This order changed since its refund was shown. Press Cancel order to see the new refund.', GONE_CANCEL = 'This order changed since its refund was shown, and it can no longer be cancelled.';
  const note = () => page.evaluate(() => document.querySelector('[data-cancel-again]')?.textContent ?? null);
  const prompt = async () => {
    if (!await page.locator('[data-action=cancel-order]').count()) return null;
    await page.locator('[data-action=cancel-order]').click();
    await page.locator('[data-action=confirm-cancel]').waitFor();
    await t.settled();
    return [Number(await page.locator('[data-refund]').getAttribute('data-refund')), await note()];
  };
  const preview = async () => (await agent('orders.cancel.preview', { order_id: fresh })).refund_cents;
  const told = async (text, timing, operation, payload) => {
    await t.event({ event_id: 'web-tracking-stale-' + operation, at: timing, operation, payload: { order_id: fresh, ...payload } });
    const said = await heard(reload);
    return said.filter(entry => entry.endsWith(text)).length === 1 && await page.locator('[data-action=confirm-cancel]').count() === 0 && await note() === text;
  };
  const stale = [], first = await prompt();
  await look();
  stale.push(!!first && first[0] === (await agent('orders.get', { order_id: fresh })).order.total_cents);
  stale.push(await told(AGAIN_CANCEL, '2026-11-18T12:05:00-05:00', 'order.accepted', {}));
  const second = await prompt(), reason = await page.locator('[data-refund-reason]').allInnerTexts();
  stale.push(!!second && second[0] === await preview() && second[0] !== first?.[0] && second[1] === null);
  stale.push(await told(AGAIN_CANCEL, '2026-11-18T12:08:00-05:00', 'order.item_unavailable', { line_id: freshLines[1].id }));
  const third = await prompt();
  stale.push(!!third && third[0] === await preview() && await page.locator('article[data-order] .query-result').innerText().then(text => text.includes('Already refunded')));
  stale.push(await told(GONE_CANCEL, '2026-11-18T12:12:00-05:00', 'order.picked_up', {}) && await page.locator('[data-action=cancel-order]').count() === 0);
  check('When Refresh shows that an order’s stage or refunds changed while its cancellation is shown, Confirm cancellation and the amounts are removed and the page says, announced once, that Cancel order shows the new refund, or that the order can no longer be cancelled; Cancel order then shows the App’s new amounts', stale.length === 6 && stale.every(Boolean));
  check('While the restaurant prepares an order without a delivery fee, the cancellation says that only the tip is refunded, and the refund shown is the tip', same(reason, ['The restaurant is already preparing this order, so only the tip is refunded.']) && second[0] === 200);

  await nav('Orders');
  await look();
  await openOrder('o-10');
  await look();
  await openOrder('o-11');
  await look();
  await page.locator('[data-action=cancel-order]').click();
  await page.locator('[data-action=confirm-cancel]').click();
  await page.locator('[data-flash]').waitFor();
  await t.settled();
  await look();
  await nav('Account');
  await look();
  check('Pages and their messages show no internal words: no order ID such as “o-13” as text, no “As returned” or “Kept by the restaurant”, no visible “(current)” in the stage bar, and the search box names only what it searches', words.length === 9 && words.every(({ text, placeholder, hidden }) => !/\bo-\d+\b|As returned|Kept by|\(current\)/.test(text) && !/order number|or orders/.test(placeholder) && hidden));
}

module.exports = { id: 'tracking', steps, seed: light };
