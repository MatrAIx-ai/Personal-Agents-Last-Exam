'use strict';
const fs = require('node:fs');
const path = require('node:path');

const read = file => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8'));
const fixture = read('fixtures/minimal.json');
const policies = read('fixtures/policies.json');
const { photos } = read('gui/photos/PHOTOS.json');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (records, id) => records.find(record => record.id === id);
const money = cents => '$' + (cents / 100).toFixed(2);
const pictured = ({ id }) => photos.some(record => record.kind === 'dish' && record.id === id);
const near = ({ restaurant_id }) => byId(fixture.restaurants, restaurant_id).zones.some(zone => zone.zone_id === fixture.addresses[0].zone_id);
const simple = record => record.listed !== false && record.available && record.option_groups.every(group => !group.required);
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

module.exports = { fixture, policies, same, byId, money, pictured, near, simple, without, status, problem, working, saved, duplicate, WAIT, SIZES, shared, pick, valueOf, stepTo, listOf, refreshOf };
