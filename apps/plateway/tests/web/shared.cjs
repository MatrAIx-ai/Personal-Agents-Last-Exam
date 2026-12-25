'use strict';
const fs = require('node:fs');
const path = require('node:path');

const read = file => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8'));
const { lighter, withChoices } = require('../seeds.cjs');
const delivered = read('fixtures/minimal.json'), fixture = withChoices(lighter(delivered, 14, ['chinese', 'mexican', 'american', 'thai', 'bakery']));
const policies = read('fixtures/policies.json');
const { totals } = require('../../src/pricing.cjs');
const { photos, strips = [] } = read('gui/photos/PHOTOS.json');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (records, id) => records.find(record => record.id === id);
const money = cents => '$' + (cents / 100).toFixed(2);
const shortened = n => n < 10 ? String(n) : n < 100 ? Math.floor(n / 10) * 10 + '+' : n < 1000 ? Math.floor(n / 100) * 100 + '+' : Math.floor(n / 1000) + 'k+';
const ratingText = record => record.rating ? record.rating.average.toFixed(1) + ' ★ (' + shortened(record.rating.count) + ')' : 'No ratings yet';
const levelText = record => '$'.repeat(record.price_level ?? 0);
const titled = words => words.replace(/(^|[\s/(-])(\p{Ll})/gu, (_, before, letter) => before + letter.toUpperCase());
const labelText = record => (record.labels && !same(record.labels, record.cuisines) ? record.labels : record.cuisines.map(titled)).join(', ');
const chipsOf = rows => { const counts = new Map(); for (const { cuisines } of rows) for (const cuisine of cuisines) counts.set(cuisine, (counts.get(cuisine) ?? 0) + 1); return [...counts].filter(([, n]) => n >= 5).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)).map(([cuisine]) => cuisine); };
const NO_HOURS = 'Its opening hours are not part of the data. The App takes orders for it at any time.';
const feeText = record => (record.delivery_fee_cents ? money(record.delivery_fee_cents) : '$0') + ' delivery fee';
const placeText = address => address.line1 + ', ' + (address.city ?? byId(fixture.zones, address.zone_id).city);
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record])), sheets = new Map(strips.map(strip => [strip.file, strip]));
const isRecorded = ({ id, file, cell, sha256, decoded }) => {
  const record = recorded.get(id);
  return decoded && record !== undefined && file === record.file && cell === record.cell && sha256 === (sheets.get(file) ?? record).sha256;
};
const cards = new Map(photos.filter(record => record.cell !== undefined).map(record => [record.restaurant_id, record]));
const cardPhoto = r => {
  const wide = recorded.get('restaurant:' + r.id), dish = cards.get(r.id), known = wide ?? (dish && byId(delivered.restaurants, r.id));
  return known && known.name === r.name && same(known.cuisines, r.cuisines) ? wide ? 'restaurant:' + r.id : 'dish:' + dish.id : null;
};
const pictured = ({ id }) => photos.some(record => record.kind === 'dish' && record.id === id);
const near = ({ restaurant_id }) => byId(fixture.restaurants, restaurant_id).zones.some(zone => zone.zone_id === fixture.addresses[0].zone_id);
const offered = record => record.available !== false;
const groupsOf = record => record.option_groups ?? [];
const simple = record => record.listed !== false && offered(record) && groupsOf(record).every(group => !group.required);
const unpictured = restaurant => fixture.dishes.find(record => record.restaurant_id === restaurant && simple(record) && !pictured(record));
const wholeMenu = ({ id }) => !byId(fixture.restaurants, id).popular;
const zoneAt = address => byId(fixture.zones, byId(fixture.addresses, address).zone_id);
const repriced = order => {
  const { service_cents, ...amounts } = totals(order.lines, order.fees.delivery_cents, order.tip_cents, order.placed_at, zoneAt(order.address_id));
  order.fees.service_cents = service_cents;
  for (const field of ['subtotal_cents', 'tax_cents', 'total_cents']) order[field] = amounts[field];
  return order;
};
const without = (...names) => Object.fromEntries(Object.entries(structuredClone(policies)).map(([id, policy]) => [id, { ...policy, allow: policy.allow.filter(name => !names.includes(name.replace('plateway.', ''))) }]));
const status = (layer, text) => 'status | ' + layer + ' | ' + text, problem = (text, layer = 'window') => 'alert | ' + layer + ' | ' + text;
const working = layer => status(layer, 'Working…'), saved = layer => status(layer, 'All changes saved');
const duplicate = label => 'Your earlier request to ' + label + ' had already gone through; it was not applied twice.';
const WAIT = 'Plateway did not confirm this request; see “Waiting for Plateway”.';
const SIZES = [[1280, 900], [390, 844]];
const listOf = async pill => pill.page().locator('#' + await pill.getAttribute('aria-controls'));
const pick = async (pill, value) => {
  await pill.click();
  const list = await listOf(pill);
  await (typeof value === 'object' ? list.getByRole('option', { name: value.label, exact: true }) : list.locator('[role=option][data-value="' + value + '"]')).click();
};
const valueOf = pill => pill.getAttribute('value');
const tipping = async (page, amount) => {
  await page.locator('[data-tip=other]').check();
  await page.locator('[data-field=tip]').fill(amount);
};
const scheduling = async (page, date, time) => {
  if (date) await page.locator('[data-day="' + date + '"]').check();
  if (time) await page.locator('[data-slot="' + time + '"]').check();
};
const scheduled = page => page.evaluate(() => ['delivery-date', 'delivery-time'].map(name => [...document.querySelectorAll('[data-field=' + name + ']:checked')].find(node => node.checkVisibility())?.value ?? ''));
const refreshOf = page => {
  const button = page.getByRole('button', { name: 'Refresh', exact: true });
  return new Proxy(button, {
    get(target, key) {
      if (key === 'click') return async options => (await page.locator('.window[open]').count()) ? target.evaluate(node => node.click()) : target.click(options);
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
};
const stepTo = async (page, count) => {
  const shown = page.locator('.window output[data-field=quantity]');
  for (let i = 0; i < 12; i += 1) {
    const now = Number(await shown.textContent());
    if (now === Number(count)) return;
    await page.locator('.window .stepper [data-step="' + (now < Number(count) ? 1 : -1) + '"]').click();
  }
};

async function shared(t) {
  const { page } = t, retry = page.locator('[data-action=retry-unknown]');

  await page.addInitScript(() => {
    globalThis.__said = [];
    globalThis.__closed = 0;
    const layer = region => region.closest('.window') ? 'window' : 'page';
    const say = (region, text, how = '') => { if (region.id !== 'status' || !how) globalThis.__said.push([region.role + how, layer(region) === (document.querySelector('.window').open ? 'window' : 'page') ? layer(region) : 'inert ' + layer(region), text]); };
    new MutationObserver(records => {
      for (const { type, target, addedNodes } of records) {
        const region = (target instanceof Element ? target : target.parentElement)?.closest('[role=status], [role=alert]');
        if (region) say(region, type === 'characterData' ? target.data : [...addedNodes].map(node => node.textContent).join(''));
        else for (const node of addedNodes) if (node instanceof Element) for (const added of [node, ...node.querySelectorAll('*')]) if (added.matches('[role=status], [role=alert]') && added.textContent) say(added, added.textContent, ' inserted');
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
    addEventListener('close', () => { globalThis.__closed += 1; }, true);
    globalThis.__read = 0;
    const { json } = Response.prototype;
    Response.prototype.json = async function () { try { return await json.call(this); } finally { setTimeout(() => { globalThis.__read += 1; }); } };
    const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { ...source, set(url) { if (globalThis.__late) globalThis.__late.push(() => source.set.call(this, url)); else source.set.call(this, url); } });
  });

  const frames = () => page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  return {
    frames,
    size: async (width, height) => { await page.setViewportSize({ width, height }); await frames(); },
    whole: selector => page.evaluate(target => {
      const found = document.querySelectorAll(target), root = document.querySelector('.window').getBoundingClientRect();
      return found.length === 1 && [...found, ...found[0].querySelectorAll('h2, p, button')].every(node => {
        const box = node.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.left >= root.left && box.right <= root.right && box.top >= root.top && box.bottom <= Math.min(root.bottom, innerHeight)
          && [[0.5, 0.02], [0.02, 0.5], [0.5, 0.5], [0.98, 0.5], [0.5, 0.98]].every(([x, y]) => { const hit = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y); return node.contains(hit); });
      });
    }, selector),
    escape: async () => {
      const look = () => page.evaluate(() => { const root = document.querySelector('.window'); return { open: root.open && root.matches(':modal'), closed: globalThis.__closed }; });
      const { closed: before } = await look();
      let now = { open: true, closed: before };
      for (let i = 0; i < 60 && now.open && now.closed < before + 2; i += 1) { await page.keyboard.press('Escape'); await frames(); now = await look(); }
      return now.closed - before;
    },
    heard: async action => {
      await page.evaluate(() => { globalThis.__said = []; });
      await action();
      await t.settled();
      return (await page.evaluate(() => globalThis.__said)).filter(([, , text]) => text).map(entry => entry.join(' | '));
    },
    twice: (lost, from, times = 2) => same(t.sent(lost.request.name).slice(from), Array(times).fill(lost.request)),
    waiting: async (drop, name, action) => {
      const from = t.sent(name).length, lost = await drop(call => call.name === name);
      await action();
      await retry.waitFor();
      await t.settled();
      await t.release();
      return [{ request: lost.request ?? t.sent(name).at(-1) }, from];
    }
  };
}

module.exports = { delivered, fixture, light: { data: fixture, policies }, policies, recorded, isRecorded, cardPhoto, unpictured, wholeMenu, same, byId, money, shortened, ratingText, levelText, labelText, titled, chipsOf, NO_HOURS, feeText, placeText, pictured, near, offered, groupsOf, simple, zoneAt, repriced, tipping, scheduling, scheduled, without, status, problem, working, saved, duplicate, WAIT, SIZES, shared, pick, valueOf, stepTo, listOf, refreshOf };
