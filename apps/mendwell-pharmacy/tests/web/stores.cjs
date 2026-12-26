'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chain } = require('../seeds.cjs');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const P = 'mendwell-pharmacy.';
const NOON = '2026-11-18T12:00:00-05:00';
const WEEK = [1, 2, 3, 4, 5, 6, 0], WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PAGE = 5;
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const said = (name, problems) => name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : '');
const twelve = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
const spans = (s, d) => s.hours.filter(x => x.day === d).sort((a, b) => a.open < b.open ? -1 : 1);
const town = s => s.address.startsWith(s.name + ', ') ? s.address.slice(s.name.length + 2) : s.address;
const lead = s => [...['In-store pickup', 'Immunizations'].filter(x => s.services.includes(x)), ...s.services.filter(x => !['In-store pickup', 'Immunizations'].includes(x))].slice(0, 2);
const place = s => s.address.startsWith(s.name + ', ') ? s.address : s.name + ', ' + s.address;
const CAPTION = { building: 'The building at this address. Photo: ', block: 'Near this store. Photo: ', area: 'Westbrook, about 900 m from this store. Photo: ' };
const dayHours = (s, d) => { const h = spans(s, d); return !h.length ? 'Closed' : h[0].open === '00:00' && h.at(-1).close === '00:00' ? 'Open 24 hours' : twelve(h[0].open) + ' – ' + twelve(h.at(-1).close); };
const lunchOf = s => {
  const open = WEEK.filter(d => spans(s, d).length), split = open.filter(d => spans(s, d).length > 1), whole = open.filter(d => !split.includes(d));
  if (!split.length) return null;
  const [a, b] = spans(s, split[0]);
  return 'Pharmacy closes for lunch from ' + twelve(a.close) + ' to ' + twelve(b.open) + (whole.length ? ', except on ' + whole.map(d => WEEKDAY[d]).join(' and ') : '');
};
const few = () => { const data = read('fixtures/minimal.json'); data.stores = data.stores.slice(0, 3); return data; };
const photo = (id, name, more = {}) => ({ kind: 'store', id, name, file: id + '.jpg', title: 'Corner pharmacy ' + id, author: 'Author of ' + id, author_url: 'https://commons.wikimedia.org/wiki/User:' + id, shows: 'Brick shopfront ' + id, match: 'area', alt: 'Brick shopfront ' + id + ' with the sign PHARMACY, about 900 m from this store.', caption: 'Westbrook, about 900 m from this store.', provider: 'Wikimedia Commons', license: 'CC-BY-SA-4.0', license_name: 'CC BY-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/', page_url: 'https://commons.wikimedia.org/wiki/File:' + id + '.jpg', width: 1280, height: 640, edits: 'Cropped to 2:1 and resized to 1280 x 640.', ...more });
const picture = id => '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640"><rect width="1280" height="640" fill="#8fb3c9"/><rect x="240" y="200" width="800" height="440" fill="#f4efe6"/><text x="300" y="330" font-size="110">PHARMACY ' + id + '</text></svg>';

async function stores(t, k) {
  const { page, check } = t;
  const { $, build, nav, fresh, search, grant } = k;
  const size = page.viewportSize(), phone = size.width <= 760, at = 'at ' + size.width + ' px', short = { timeout: 8000 };
  const step = async (problems, label, run) => { try { await run(); } catch (e) { problems.push(label + ': ' + flat(String(e.message || e).split('\n')[0]).slice(0, 160)); } };
  const report = (problems, name) => check(said(name, problems), problems.length === 0);
  let seeds = 0;
  const load = async data => { await t.release(); await t.loadSeed({ data, policies: read('fixtures/policies.json'), virtual_now: NOON, request_id: 'stores-seed-' + (++seeds) }); await fresh(); };
  const list = async (args = {}) => { const out = []; let answer; do { answer = await t.agent('stores.list', { ...args, limit: 50, offset: out.length }); out.push(...answer.stores); } while (answer.stores.length && out.length < answer.total); return { stores: out, today: answer.today }; };
  const ids = rows => rows.map(s => s.store_id);
  const RECORD_AT = { fills: 'data-fill', 'plan-requests': 'data-fill', prescriptions: 'data-rx', stores: 'data-store-page' };
  const go = async hash => {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(200);
    const m = /^#\/([a-z-]+)\/([^/?]+)/.exec(hash);
    if (m && RECORD_AT[m[1]]) await page.locator('article[' + RECORD_AT[m[1]] + '="' + m[2] + '"]').waitFor(short).catch(() => {});
    await t.idle();
    await t.settled();
  };
  const pressed = async sel => { await $(sel).first().click(short); await page.waitForTimeout(150); await t.settled(); };
  const spy = () => { const seen = []; const on = r => { if (r.url().endsWith('/api/call')) { const name = (r.postDataJSON() || {}).name || ''; if (!/\.(list|get)$/.test(name)) seen.push(name.replace(P, '')); } }; page.on('request', on); return { seen, stop: () => page.off('request', on) }; };
  const look = (p = page) => p.evaluate(() => {
    const shown = sel => [...document.querySelectorAll(sel)].filter(n => n.checkVisibility()), count = document.querySelector('[data-store-count]'), more = shown('[data-action=more-stores]')[0], button = shown('[data-action=filters]')[0];
    return { hash: location.hash, q: document.querySelector('.toolbar input[type=search]').value, entries: history.length, count: count?.textContent.replace(/\s+/g, ' ').trim() || '', cards: shown('[data-list=stores] [data-store-card]').map(n => n.dataset.storeCard), more: more?.textContent.trim() || null,
      button: button ? { text: button.textContent.replace(/\s+/g, ' ').trim(), open: button.getAttribute('aria-expanded') } : null, panel: shown('#store-filters').length === 1,
      options: shown('#store-filters input[type=checkbox]').map(n => ({ name: n.value, on: n.checked, off: n.disabled, count: Number(n.closest('label')?.querySelector('[data-filter-count]')?.textContent.replace(/\D/g, '')) })), empty: shown('[data-list=stores] .empty').map(n => n.innerText.replace(/\s+/g, ' ').trim()).join(' '), clear: shown('[data-action=clear-filters]').length };
  });
  const until = async (want, p = page) => { const end = Date.now() + 6000; let s; do { s = await look(p).catch(() => null); if (s && Object.entries(want).every(([key, v]) => same(s[key], v))) return s; await p.waitForTimeout(100); } while (Date.now() < end); return s || look(p); };
  const counted = (n, all, shown) => (n === all ? all + (all === 1 ? ' store' : ' stores') : n + ' of ' + all + ' stores' + (n === 1 ? ' matches' : ' match')) + (shown < n ? ' · showing ' + shown : '') + ' · pharmacy hours in Eastern Time';
  const tick = async name => { await page.locator('#store-filters input[type=checkbox]').and(page.locator('[value=' + JSON.stringify(name) + ']')).click(short); await page.waitForTimeout(150); await t.settled(); };
  const supply = async (photos, missing = []) => {
    const context = page.context();
    await context.unroute('**/PHOTOS.json'); await context.unroute(/\/st-\d+\.jpg$/);
    if (!photos) return;
    await context.route('**/PHOTOS.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ schema: 'mendwell.photos.v1', photos }) }));
    await context.route(/\/st-\d+\.jpg$/, r => { const id = /(st-\d+)\.jpg$/.exec(r.request().url())[1]; return missing.includes(id) ? r.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' }) : r.fulfill({ contentType: 'image/svg+xml', body: picture(id) }); });
  };

  await supply([]);
  await load((data => { data.stores[2].services = data.stores[2].services.slice(0, 2); data.stores[1].services = data.stores[1].services.slice(0, 1); data.stores[4].services = []; return data; })(chain(few(), 23)));

  {
    const problems = [];
    await step(problems, 'rows', async () => {
      const { stores: all, today } = await list();
      await nav('stores');
      const seen = await page.evaluate(() => [...document.querySelectorAll('[data-list=stores] [data-store-card]')].map((n, i, rows) => { const has = sel => [...n.querySelectorAll(sel)].filter(x => x.checkVisibility()), b = n.getBoundingClientRect(); return { id: n.dataset.storeCard, text: n.innerText.replace(/\s+/g, ' '), marker: has('.marker').map(x => x.textContent.trim()).join(), phone: has('[data-phone]').map(x => x.textContent.trim()).join(), today: has('[data-today-hours]').map(x => x.textContent.trim()).join(), lunch: has('[data-lunch]').map(x => x.textContent.trim()).join(),
        services: has('[data-services] li').map(x => x.textContent.trim()), marks: has('[data-services] li svg').length, more: has('[data-more-services]').map(x => x.textContent.trim()).join(), week: has('[data-week], [data-day]').length, picture: has('img, [data-storefront], [data-photo]').length, details: has('a[href="#/stores/' + n.dataset.storeCard + '"]').length, height: Math.round(b.height), under: !i || b.top >= rows[i - 1].getBoundingClientRect().bottom - 1 }; }));
      if (!same(seen.map(c => c.id), ids(all).slice(0, PAGE))) problems.push('the first results are ' + JSON.stringify(seen.map(c => c.id)));
      seen.forEach((c, i) => {
        const s = all.find(x => x.store_id === c.id), rest = s.services.length - 2;
        if (c.marker !== String(i + 1) || !c.under) problems.push(c.id + ': the marker is “' + c.marker + '”');
        for (const w of [s.name, town(s), s.open_now ? 'Open now' : 'Closed now']) if (!c.text.includes(w)) problems.push(c.id + ': no “' + w + '”');
        if (c.phone !== (s.phone || '')) problems.push(c.id + ': the phone number is “' + c.phone + '”, not “' + (s.phone || '') + '”');
        if (c.today !== 'Pharmacy hours today: ' + dayHours(s, today.day)) problems.push(c.id + ': today’s line is “' + c.today + '”');
        if (c.lunch !== (lunchOf(s) || '')) problems.push(c.id + ': the lunch line is “' + c.lunch + '”');
        if (!same(c.services, lead(s)) || c.marks !== c.services.length) problems.push(c.id + ': the services are ' + JSON.stringify(c.services));
        if (c.more !== (rest > 0 ? '+' + rest + ' more' : '')) problems.push(c.id + ': after the services it says “' + c.more + '”');
        if (c.week || c.picture) problems.push(c.id + ': the row shows ' + (c.week ? 'the week' : 'a picture'));
        if (c.details !== 1) problems.push(c.id + ': ' + c.details + ' links to its page');
        if (c.height > (phone ? 340 : 330)) problems.push(c.id + ': the row is ' + c.height + ' px high');
      });
    });
    report(problems, 'stores-row: ' + at + ' each locator result is the original’s short row: its number, street, town, phone number (none for a store without one), open or closed now, only today’s pharmacy hours with the lunch line, two of its services, in-store pickup and immunizations first as the original shows them, and “+N more” for the others (none for a store with two or fewer), “Store details”, no picture and not the week');
  }

  {
    const problems = [], sent = spy();
    await step(problems, 'pages of five', async () => {
      const { stores: all } = await list(), n = all.length;
      await nav('stores');
      let s = await look(), entries = s.entries;
      for (let shown = PAGE; ; shown = Math.min(n, shown + PAGE)) {
        s = await until({ cards: ids(all).slice(0, shown) });
        const left = n - shown, hash = '#/stores' + (shown > PAGE ? '?show=' + Math.ceil(shown / PAGE) * PAGE : '');
        if (!same(s.cards, ids(all).slice(0, shown)) || s.count !== counted(n, n, shown) || s.hash !== hash || s.entries !== entries) problems.push(shown + ' results: ' + JSON.stringify({ cards: s.cards.length, count: s.count, hash: s.hash, entries: s.entries - entries }));
        if (s.more !== (left > 0 ? 'Show next ' + Math.min(PAGE, left) + ' locations' : null)) problems.push(shown + ' results: the button says ' + JSON.stringify(s.more));
        if (!left || !s.more) break;
        await pressed('[data-action=more-stores]');
        const first = all[shown].store_id, focus = await page.evaluate(() => document.activeElement?.closest('[data-store-card]')?.dataset.storeCard || null);
        if (focus !== first) problems.push('after the button the focus is on ' + focus + ', not on ' + first);
      }
    });
    await step(problems, 'the same pages again', async () => {
      const { stores: all } = await list(), want = ids(all).slice(0, 10);
      await go('#/stores?show=10');
      let s = await until({ hash: '#/stores?show=10', cards: want });
      if (!same(s.cards, want)) problems.push('the address with ten shows ' + s.cards.length);
      await page.reload(); await t.idle(); await t.settled();
      s = await until({ hash: '#/stores?show=10', cards: want });
      if (!same(s.cards, want)) problems.push('after a reload ' + s.cards.length + ' results');
      await pressed('[data-store-card="' + want[7] + '"] a[data-store-id]');
      if ((await look()).hash !== '#/stores/' + want[7]) problems.push('“Store details” opens ' + (await look()).hash);
      await page.goBack();
      s = await until({ hash: '#/stores?show=10', cards: want });
      if (!same(s.cards, want)) problems.push('Back shows ' + s.cards.length + ' results at ' + s.hash);
      await go('#/stores?show=900');
      s = await until({ cards: ids(all) });
      if (!same(s.cards, ids(all)) || s.hash !== '#/stores?show=' + Math.ceil(all.length / PAGE) * PAGE) problems.push('an address past the end shows ' + s.cards.length + ' at ' + s.hash);
      await search('Mendwell');
      s = await until({ hash: '#/stores?q=Mendwell' });
      if (s.cards.length !== PAGE || s.hash !== '#/stores?q=Mendwell') problems.push('a new search keeps ' + s.cards.length + ' results at ' + s.hash);
      await search('');
    });
    sent.stop();
    if (sent.seen.length) problems.push('it sent ' + sent.seen.join());
    report(problems, 'stores-more: ' + at + ' the locator starts with five results and a count of all stores, “Show next 5 locations” adds the next five (the last time the true number that is left) with the focus on the first of them, then it is gone; the number shown is in the address without a new history entry, so a reload, a direct visit and Back give the same results, and a new search starts with five again');
  }

  {
    const problems = [], sent = spy();
    const { stores: all } = await list(), services = [...new Set(all.flatMap(s => s.services))].sort((a, b) => a.localeCompare(b));
    const answer = async (text, on, open) => { const args = { ...(text ? { query: text } : {}), ...(on.length ? { services: on } : {}) }; return (await list(args)).stores.filter(s => !open || s.open_now); };
    const total = async args => (await t.agent('stores.list', { ...args, limit: 1 })).total;
    const address = (text, on, open) => { const p = [text && 'q=' + encodeURIComponent(text), ...[...on].sort((a, b) => a.localeCompare(b)).map(x => 'service=' + encodeURIComponent(x)), open && 'open=now'].filter(Boolean); return '#/stores' + (p.length ? '?' + p.join('&') : ''); };
    const agree = async (label, text, on, open, p = page) => {
      const want = await answer(text, on, open), hash = address(text, on, open), s = await until({ hash, cards: ids(want).slice(0, PAGE) }, p);
      if (!same(s.cards, ids(want).slice(0, PAGE)) || (want.length && s.count !== counted(want.length, all.length, Math.min(PAGE, want.length)))) problems.push(label + ': ' + JSON.stringify({ cards: s.cards, count: s.count }) + ', stores.list ' + want.length);
      if (s.hash !== hash) problems.push(label + ': the address is ' + s.hash + ', not ' + hash);
      return s;
    };
    await step(problems, 'the panel', async () => {
      await go('#/stores');
      let s = await look();
      if (!s.button || s.button.open !== 'false' || s.button.text !== 'Filters' || s.panel) problems.push('before a press: ' + JSON.stringify({ button: s.button, panel: s.panel }));
      const entries = s.entries;
      await pressed('[data-action=filters]');
      s = await look();
      if (s.button?.open !== 'true' || !s.panel) problems.push('“Filters” opens nothing');
      if (!same(s.options.map(o => o.name), ['open', ...services])) problems.push('the panel offers ' + JSON.stringify(s.options.map(o => o.name)));
      for (const o of s.options) { const n = o.name === 'open' ? all.filter(x => x.open_now).length : await total({ services: [o.name] }); if (o.count !== n || o.on || o.off) problems.push('“' + o.name + '” is ' + JSON.stringify(o) + ', stores.list has ' + n); }
      const two = ['Photo', services.find(x => x !== 'Photo' && all.some(a => a.services.includes(x) && a.services.includes('Photo')) && all.some(a => a.services.includes(x) !== a.services.includes('Photo')))];
      await tick(two[0]);
      s = await agree('“' + two[0] + '”', '', [two[0]], false);
      const focus = await page.evaluate(() => document.activeElement?.value || null);
      if (!s.panel || focus !== two[0]) problems.push('after a tick the panel is ' + (s.panel ? 'open' : 'closed') + ' and the focus on ' + focus);
      if (s.button.text !== 'Filters (1)') problems.push('the button says “' + s.button.text + '”');
      await tick(two[1]);
      const both = two.slice();
      await agree('“' + both.join('” and “') + '”', '', both, false);
      const words = 'Road NJ', left = [await answer(words, [], false), await answer(words, both, false), await answer(words, both, true)].map(x => x.length);
      if (!(all.length > left[0] && left[0] > left[1] && left[1] > left[2] && left[2] > 0)) problems.push('“' + words + '”, the two services and “Open now” leave ' + left.join(', ') + ' of ' + all.length + ' stores, so they are no trial of the filters');
      await search(words);
      s = await agree('with “' + words + '”', words, both, false);
      for (const o of s.options.filter(x => x.name !== 'open')) { const n = await total({ query: words, services: [...new Set([...both, o.name])] }); if (o.count !== n || o.on !== both.includes(o.name) || o.off !== (!n && !o.on)) problems.push('with the search, “' + o.name + '” is ' + JSON.stringify(o) + ', stores.list has ' + n); }
      await tick('open');
      s = await agree('and “Open now”', words, both, true);
      if (s.entries !== entries) problems.push('the filters added ' + (s.entries - entries) + ' history entries');
      await page.reload(); await t.idle(); await t.settled();
      s = await agree('after a reload', words, both, true);
      if (s.button?.text !== 'Filters (3)') problems.push('after a reload the button says ' + JSON.stringify(s.button));
      const p = await page.context().newPage();
      await p.goto(t.host.url + '/' + address(words, both, true));
      await p.locator('#app[aria-busy=false]').waitFor();
      await agree('a direct visit', words, both, true, p);
      await p.close();
      await pressed('[data-list=stores] [data-store-card] a[data-store-id]');
      const opened = (await look()).hash;
      if (!/^#\/stores\/st-\d+\?q=Road%20NJ$/.test(opened)) problems.push('a result opens ' + opened);
      await page.goBack();
      await agree('Back', words, both, true);
      await page.goForward(); await until({ hash: opened });
      await page.goBack();
      await agree('Forward and Back', words, both, true);
      if (!(await look()).panel) await pressed('[data-action=filters]');
      await pressed('[data-action=clear-filters]');
      await agree('after “Clear filters”', words, [], false);
      await search('');
      await agree('without the search', '', [], false);
    });
    await step(problems, 'nothing found', async () => {
      await go('#/stores?q=zzz&service=Photo');
      let s = await until({ hash: '#/stores?q=zzz&service=Photo' });
      if (s.cards.length || !/No stores found/.test(s.empty) || !s.clear) problems.push('no match shows ' + JSON.stringify({ cards: s.cards, empty: s.empty, clear: s.clear }));
      await pressed('[data-action=clear-filters]');
      s = await until({ hash: '#/stores?q=zzz' });
      if (s.hash !== '#/stores?q=zzz' || s.q !== 'zzz') problems.push('“Clear filters” leaves ' + s.hash);
      await go('#/stores?service=No+such+service');
      s = await until({ hash: '#/stores' });
      if (s.hash !== '#/stores' || s.cards.length !== PAGE) problems.push('a service that no store lists gives ' + JSON.stringify({ hash: s.hash, cards: s.cards.length }));
    });
    sent.stop();
    if (sent.seen.length) problems.push('it sent ' + sent.seen.join());
    report(problems, 'stores-filters: ' + at + ' “Filters” opens a panel with “Open now” and every service, each with the number of stores it would leave; the ticks, alone, together and with the search text, keep exactly the stores that stores.list gives for the same query and services (and are open now); they are in the address without a new history entry, so a reload, a direct visit, Back and Forward give the same results; “Clear filters” takes them off and nothing is sent');
  }

  {
    const problems = [];
    await step(problems, 'hours', async () => {
      const { stores: all, today } = await list(), clock = all.find(s => dayHours(s, 1) === 'Open 24 hours'), part = all.find(s => /except on Sunday$/.test(lunchOf(s) || '')), shut = all.find(s => !spans(s, 1).length);
      for (const s of [clock, part, shut]) {
        await go('#/stores/' + s.store_id);
        const seen = await page.evaluate(() => { const a = document.querySelector('article[data-store-page]'), text = sel => [...a.querySelectorAll(sel)].filter(n => n.checkVisibility()).map(n => n.textContent.trim()); return { today: text('[data-today-hours]'), lunch: text('[data-lunch]'), days: [...a.querySelectorAll('[data-day]')].map(n => [Number(n.dataset.day), n.children[1].textContent]) }; });
        if (!same(seen.today, ['Pharmacy hours today: ' + dayHours(s, today.day)])) problems.push(s.store_id + ': today is ' + JSON.stringify(seen.today));
        if (!seen.days.every(([d, x]) => x === dayHours(s, d)) || seen.days.length !== 7) problems.push(s.store_id + ': the week is ' + JSON.stringify(seen.days));
        if (seen.lunch.some(x => x !== lunchOf(s)) || !seen.lunch.length !== !lunchOf(s)) problems.push(s.store_id + ': the lunch line is ' + JSON.stringify(seen.lunch) + ', not ' + lunchOf(s));
      }
    });
    report(problems, 'stores-hours: ' + at + ' a store open around the clock except for its lunch closure says “Open 24 hours” with the lunch line, a store without the closure on Sunday says so, and a day with no hours says “Closed”');
  }

  {
    const problems = [];
    await step(problems, 'many stores', async () => {
      const data = chain(few(), 57), reads = [];
      await load(data);
      await grant('g-91', 'p-4', 'refill');
      const on = r => { if (!r.url().endsWith('/api/call')) return; const b = r.postDataJSON() || {}; if (b.name === P + 'stores.list') reads.push(b.arguments || {}); };
      page.on('request', on);
      await t.refresh();
      const { stores: all } = await list(), last = all[all.length - 1], moving = (await t.agent('fills.get', { fill_id: 'f-15' })).fill;
      if (all.length !== 57 || last.store_id !== 'st-57' || moving.state !== 'waiting_stock') problems.push('the seed has ' + all.length + ' stores and f-15 is ' + moving.state);
      const pages = drug => reads.filter(a => (a.drug_id || null) === drug).map(a => (a.offset || 0) + '+' + a.limit);
      if (!same(pages(null).slice(0, 2), ['0+50', '50+50'])) problems.push('a refresh reads the stores as ' + JSON.stringify(pages(null)));
      await nav('stores');
      const s = await look();
      if (s.count !== counted(57, 57, PAGE)) problems.push('the count says “' + s.count + '”');
      await search(last.address.split(',')[0]);
      if (!same((await until({ cards: [last.store_id] })).cards, [last.store_id])) problems.push('the last store is not found by its street');
      await search('');
      reads.length = 0;
      const stocked = (await list({ drug_id: moving.drug_id })).stores.filter(x => x.in_stock && Number(x.store_id.slice(3)) > 50)[0].store_id;
      await go('#/stores/' + stocked);
      await $('article[data-store-page="' + stocked + '"] [data-move-here=f-15]').waitFor(short).catch(() => {});
      const move = await page.evaluate(() => [...document.querySelectorAll('article[data-store-page] [data-move-here]')].map(n => n.dataset.moveHere));
      if (!move.includes('f-15')) problems.push(stocked + ', after the first fifty and with the medicine in stock, offers ' + JSON.stringify(move));
      if (!same(pages(moving.drug_id).slice(0, 2), ['0+50', '50+50'])) problems.push('the stock is read as ' + JSON.stringify(pages(moving.drug_id)));
      page.off('request', on);
      await go('#/fills/f-15');
      await pressed('[data-action=open-store]');
      const options = await page.evaluate(() => [...document.querySelectorAll('[data-field=new-store] option')].filter(o => o.value).map(o => o.value));
      if (!options.includes(stocked)) problems.push('the fill’s store form doesn’t offer ' + stocked);
    });
    report(problems, 'stores-many: ' + at + ' with 57 stores the page reads all of them from stores.list, fifty at a time, for the list and for a medicine’s stock: the last store is counted, found by its street and offered for a fill that waits for stock');
  }

  const NAMES = Object.fromEntries(chain(few(), 7).stores.map(s => [s.store_id, s.name]));
  await step([], 'photographs', async () => { await supply([photo('st-1', NAMES['st-1']), photo('st-2', NAMES['st-2'], { license: 'CC0-1.0', license_name: 'CC0 1.0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', match: 'building', anchor: 'bottom' }), photo('st-3', 'Another store'), photo('st-4', NAMES['st-4']), photo('st-5', NAMES['st-5'], { match: 'block', anchor: 'middle' }), photo('st-7', NAMES['st-7'], { caption: undefined })], ['st-4']); });
  const MATCH = { 'st-1': 'area', 'st-2': 'building', 'st-4': 'area', 'st-5': 'block' };
  const shot = scope => page.evaluate(scope => {
    const root = document.querySelector(scope); if (!root) return null;
    const box = n => { const b = n.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY, width: b.width, height: b.height }; }, seen = sel => [...root.querySelectorAll(sel)].filter(n => n.checkVisibility());
    const img = seen('img')[0], credit = seen('[data-credit]')[0], draw = seen('[data-storefront]')[0];
    return { images: seen('img').length, src: img?.getAttribute('src') || null, loaded: !!img && img.complete && img.naturalWidth > 0, fit: img ? getComputedStyle(img).objectFit + ' ' + getComputedStyle(img).objectPosition : '', alt: img?.alt || '', box: img ? box(img) : null, root: box(root), credit: credit ? { box: box(credit), text: credit.innerText.replace(/\s+/g, ' ').trim(), links: [...credit.querySelectorAll('a')].map(a => [a.textContent.trim(), a.getAttribute('href'), a.target, a.rel]) } : null, drawing: draw ? draw.nextElementSibling?.textContent || '' : null };
  }, scope);
  const credited = (problems, where, s, id, license, link) => {
    if (!s || s.images !== 1 || s.src !== '/' + id + '.jpg' || !s.loaded || s.drawing !== null) { problems.push(where + ': the picture is ' + JSON.stringify(s && { images: s.images, src: s.src, loaded: s.loaded, drawing: s.drawing })); return false; }
    if (s.alt !== 'Brick shopfront ' + id + ' with the sign PHARMACY, about 900 m from this store.') problems.push(where + ': the picture is described as “' + s.alt + '”');
    const c = s.credit, has = (text, href) => c?.links.some(([a, b, target, rel]) => a.includes(text) && b === href && target === '_blank' && /noopener/.test(rel));
    if (!c || !c.text.startsWith(CAPTION[MATCH[id]] + 'Author of ' + id) || !has(license, link) || !has('Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:' + id + '.jpg')) problems.push(where + ': the credit is ' + JSON.stringify(c));
    return true;
  };
  const drawnOnly = (problems, where, s) => { if (!s || s.images || s.drawing !== 'Illustration only' || s.credit) problems.push(where + ': ' + JSON.stringify(s && { images: s.images, drawing: s.drawing, credit: s.credit })); };

  {
    const problems = [];
    t.allowConsole(/status of 404/);
    await step(problems, 'photographs', async () => {
      await load(chain(few(), 7));
      const over = () => page.evaluate(() => { const box = n => { const b = n.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; }, a = document.querySelector('article[data-store-page]'), h = a.querySelector('h2'); return { card: box(a.querySelector('[data-store-top]')), name: box(h), page: document.documentElement.scrollWidth <= innerWidth }; });
      const SHOWN = [['st-1', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 0, .48, .9], ['st-2', 'CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/', .47, .93, .95], ['st-5', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', .39, .68, .95]];
      for (const [id, license, link, upper, lower, edge] of SHOWN) {
        await go('#/stores/' + id);
        await page.waitForFunction(() => document.querySelector('article[data-store-page] img')?.complete, null, short).catch(() => {});
        const s = await shot('article[data-store-page]');
        if (!credited(problems, id + '’s page', s, id, license, link)) continue;
        const o = await over(), top = s.box.top - await page.evaluate(() => scrollY);
        if (s.box.width < s.root.width - 1 || s.box.height < (phone ? 120 : 300) || s.box.top > s.root.top + 2) problems.push(id + ': the photograph is ' + Math.round(s.box.width) + ' × ' + Math.round(s.box.height) + ' px on a page ' + Math.round(s.root.width) + ' px wide');
        if (!(o.card.top > top + s.box.height * .4 && o.card.top < top + s.box.height * edge && o.card.left > s.box.left && o.card.right < s.box.right && o.name.top > o.card.top)) problems.push(id + ': the card is not laid over the photograph’s lower part');
        const full = s.box.width / 2, place = /^cover \S+ (\d+)%$/.exec(s.fit), hidden = place ? (full - s.box.height) * place[1] / 100 : NaN, part = y => (hidden + y) / full, seen = [part(0), part(o.card.top - top)], credit = [part(s.credit.box.top - s.box.top), part(s.credit.box.bottom - s.box.top)];
        if (!(seen[0] <= upper && seen[1] >= lower)) problems.push(id + ': above the card the photograph shows ' + seen.map(x => Math.round(x * 100) + ' %').join(' to ') + ' of its height, not ' + upper * 100 + ' to ' + lower * 100);
        if (!(credit[0] >= seen[0] && credit[1] <= seen[1] && (credit[0] >= lower || credit[1] <= upper) && s.credit.box.left >= s.box.left && s.credit.box.right <= s.box.right)) problems.push(id + ': the credit covers ' + credit.map(x => Math.round(x * 100) + ' %').join(' to ') + ' of the photograph’s height, where its sign may be');
        if (!o.page) problems.push(id + ': the page is wider than the window');
      }
      const asked = [], ask = r => { if (/\.jpg$/.test(r.url())) asked.push(new URL(r.url()).pathname); };
      page.on('request', ask);
      await page.getByRole('button', { name: 'Refresh', exact: true }).click(short);
      await page.waitForTimeout(150);
      await t.settled();
      page.off('request', ask);
      const kept = await shot('article[data-store-page]');
      if (asked.length || !kept?.loaded || kept.src !== '/st-5.jpg') problems.push('st-5: a Refresh asks again for ' + JSON.stringify(asked) + ' and shows ' + JSON.stringify(kept && { src: kept.src, loaded: kept.loaded }));
      for (const [id, why] of [['st-3', 'the photograph of another store'], ['st-4', 'a photograph that does not load'], ['st-6', 'no photograph'], ['st-7', 'a view of its area that names no place']]) {
        await go('#/stores/' + id);
        await page.waitForFunction(() => !document.querySelector('article[data-store-page] img'), null, short).catch(() => {});
        drawnOnly(problems, id + '’s page, ' + why, await shot('article[data-store-page]'));
      }
      if (phone) return;
      await nav('stores');
      for (const [id, license, link, upper] of SHOWN) {
        await pressed('[data-preview="' + id + '"]');
        await page.waitForFunction(() => document.querySelector('[data-store-preview] img')?.complete, null, short).catch(() => {});
        const s = await shot('[data-store-preview]');
        if (credited(problems, 'the preview of ' + id, s, id, license, link) && (Math.abs(s.box.width - 2 * s.box.height) > 2 || !(upper ? s.credit.box.top >= s.box.top && s.credit.box.bottom <= s.box.top + s.box.height * .2 : s.credit.box.top >= s.box.top + s.box.height * .8 && s.credit.box.bottom <= s.box.bottom))) problems.push('the preview of ' + id + ' does not show the whole photograph with the credit at its ' + (upper ? 'upper' : 'lower') + ' edge');
      }
      await pressed('[data-preview="st-3"]');
      drawnOnly(problems, 'the preview of st-3', await shot('[data-store-preview]'));
    });
    report(problems, 'stores-photo: ' + at + ' a store’s page opens with that store’s own photograph across the page, with the store’s card laid over its lower part, the part with the sign above the card and a visible credit clear of it (author, licence and source, both linked), which stays on screen and is not asked for again on Refresh' + (phone ? '' : ', and the locator’s preview shows the same photograph with its credit') + '; a store without a photograph, one whose photograph names another store, one whose photograph does not load and one whose view of the area names no place show the storefront drawing with “Illustration only”');
  }

  {
    const problems = [];
    await step(problems, 'credits', async () => {
      const read = () => page.evaluate(() => { const shown = sel => [...document.querySelectorAll(sel)].filter(n => n.checkVisibility()); return { hash: location.hash, section: document.body.dataset.section, rows: shown('[data-list=credits] [data-credit-for]').map(n => ({ id: n.dataset.creditFor, text: n.innerText.replace(/\s+/g, ' ').trim(), links: [...n.querySelectorAll('a')].map(a => a.getAttribute('href')) })), text: document.querySelector('#records').innerText.replace(/\s+/g, ' '), crumbs: shown('[data-crumbs] li').map(n => n.textContent.trim()) }; });
      const right = (label, s) => {
        if (s.hash !== '#/photo-credits' || s.section !== 'stores') problems.push(label + ' opens ' + s.hash);
        if (!same(s.rows.map(r => r.id), ['st-1', 'st-2', 'st-4', 'st-5'])) problems.push(label + ' lists ' + JSON.stringify(s.rows.map(r => r.id)));
        for (const r of s.rows) if (![NAMES[r.id] || '', 'Corner pharmacy ' + r.id, 'Author of ' + r.id, 'Cropped to 2:1'].every(x => r.text.includes(x)) || !['https://commons.wikimedia.org/wiki/File:' + r.id + '.jpg', 'https://commons.wikimedia.org/wiki/User:' + r.id, '#/stores/' + r.id].every(x => r.links.includes(x)) || !r.links.some(x => x.startsWith('https://creativecommons.org/'))) problems.push(label + ', ' + r.id + ': ' + JSON.stringify(r));
        for (const id of ['st-1', 'st-2', 'st-4', 'st-5']) { const x = 'Brick shopfront ' + id + ' with the sign PHARMACY, about 900 m from this store.'; if (!s.rows.find(r => r.id === id)?.text.includes(x)) problems.push(label + ', ' + id + ' doesn’t say “' + x + '”'); }
        if (!/Mendwell is invented; the addresses, phone numbers, pharmacy hours and services of its stores are the published ones of a real chain’s stores\./.test(s.text)) problems.push(label + ' doesn’t say what is invented and what is published');
        if (!/CC BY-SA[^.]* offered under the same licence/.test(s.text)) problems.push(label + ' doesn’t say that the changed photos under CC BY-SA keep that licence');
        if (!phone && !same(s.crumbs, ['Home', 'Stores', 'Photo credits'])) problems.push(label + ': the breadcrumb is ' + JSON.stringify(s.crumbs));
      };
      await nav('stores');
      const from = await look();
      await pressed('[data-list=stores] a[href="#/photo-credits"]');
      right('the locator’s link', await read());
      await page.reload(); await t.idle(); await t.settled();
      right('a reload', await read());
      await pressed('[data-credit-for="st-2"] a[href="#/stores/st-2"]');
      if ((await look()).hash !== '#/stores/st-2') problems.push('a store’s name opens ' + (await look()).hash);
      await page.goBack(); await page.waitForTimeout(200); await t.settled();
      right('Back', await read());
      await page.goBack(); await page.waitForTimeout(200); await t.settled();
      const s = await look();
      if (s.hash !== from.hash || !same(s.cards, from.cards)) problems.push('Back to the locator gives ' + s.hash);
      if (!phone) { await nav('home'); await pressed('[data-site-foot] a[href="#/photo-credits"]'); right('the footer’s link', await read()); }
      await supply([]);
      await fresh();
      await go('#/photo-credits');
      const none = await read();
      if (none.rows.length || !/no photographs/i.test(none.text)) problems.push('without photographs the page says “' + none.text.slice(0, 80) + '”');
      await nav('stores');
      if (await $('a[href="#/photo-credits"]').count()) problems.push('without photographs a link still leads to the credits');
    });
    report(problems, 'stores-credits: ' + at + ' one page, reached from the locator' + (phone ? '' : ' and the footer') + ', lists every photograph with its store, title, author, licence, source and changes, gives the sentence of its record that says what it shows and how it belongs to the store, and says that Mendwell is invented, that its stores’ facts are the published ones of a real chain’s stores and that the changed CC BY-SA photographs are offered under the same licence; it has its own address, also after a reload and with Back; without photographs nothing leads there');
  }

  {
    const problems = [];
    await step(problems, 'the card', async () => {
      await build('opening');
      const { stores: all, today } = await list();
      for (const s of all.slice(0, 3)) {
        await go('#/stores/' + s.store_id);
        const seen = await page.evaluate(() => {
          const a = document.querySelector('article[data-store-page]'), top = a.querySelector('[data-store-top]'); if (!top) return null;
          const box = n => { const b = n.getBoundingClientRect(); return { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), height: b.height }; }, by = sel => { const n = [...top.querySelectorAll(sel)].find(x => x.checkVisibility()); return n ? { text: n.textContent.replace(/\s+/g, ' ').trim(), ...box(n) } : null; };
          const start = a.querySelector('[data-get-started]'), hours = a.querySelector('[data-hours]'), open = a.querySelector('.rest');
          return { order: { number: by('[data-store-number]'), name: by('h2'), tag: by('.tag'), phone: by('[data-phone]'), today: by('[data-today-hours]'), lunch: by('[data-lunch]'), services: by('ul[data-service-list]'), request: by('[data-request-here], [data-here-none=request]'), move: by('[data-move-here], [data-here-none=move]') },
            rows: [...top.querySelectorAll('ul[data-service-list] li')].map(n => ({ text: n.textContent.trim(), mark: !!n.querySelector('svg'), ...box(n) })), head: [...top.querySelectorAll('h3')].filter(h => top.querySelector('ul[data-service-list]') && h.compareDocumentPosition(top.querySelector('ul[data-service-list]')) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.textContent.trim() || null,
            top: box(top), hours: hours ? { inside: top.contains(hours), ...box(hours) } : null, open: open ? box(open) : null, tiles: a.querySelectorAll('[data-service-tiles]').length,
            start: start ? { head: start.querySelector('h3')?.textContent.trim(), ...box(start), cards: [...start.querySelectorAll('a[data-start]')].map(n => ({ href: n.getAttribute('href'), title: n.querySelector('strong')?.textContent.trim() || '', line: n.querySelector('small')?.textContent.trim() || '', drawn: n.querySelectorAll('svg.start-pic path').length, height: Math.round(n.getBoundingClientRect().height) })) } : null };
        });
        if (!seen) { problems.push(s.store_id + ': no card'); continue; }
        const o = Object.entries(seen.order), gone = o.filter(([, x]) => !x).map(([n]) => n);
        if (gone.length) { problems.push(s.store_id + ': the card has no ' + gone.join(', ')); continue; }
        for (let i = 1; i < o.length; i++) if (o[i][1].top < o[i - 1][1].top || (o[i][0] !== 'tag' && o[i][1].top < o[i - 1][1].bottom - 6)) problems.push(s.store_id + ': ' + o[i][0] + ' is not under ' + o[i - 1][0]);
        if (seen.order.number.text !== 'Store ID: #' + s.store_number || seen.order.name.text !== place(s) || seen.order.phone.text !== s.phone || seen.order.tag.text !== (s.open_now ? 'Open now' : 'Closed now') || seen.order.today.text !== 'Pharmacy hours today: ' + dayHours(s, today.day) || seen.order.lunch.text !== lunchOf(s)) problems.push(s.store_id + ': the card says ' + JSON.stringify(o.slice(0, 6).map(([, x]) => x.text)));
        if (seen.head !== 'In-store services' || !same(seen.rows.map(r => r.text), s.services) || seen.rows.some(r => !r.mark || r.height > 30) || seen.tiles) problems.push(s.store_id + ': the services are ' + JSON.stringify(seen.rows.map(r => r.text)) + ' under “' + seen.head + '”, rows up to ' + Math.max(...seen.rows.map(r => Math.round(r.height))) + ' px high');
        const columns = new Set(seen.rows.map(r => r.left)).size;
        if (phone ? columns > 2 : columns < 3) problems.push(s.store_id + ': the services stand in ' + columns + ' columns');
        if (!seen.hours || seen.hours.inside || seen.hours.top < seen.top.bottom) problems.push(s.store_id + ': the week does not follow below the card');
        const g = seen.start;
        if (!g || g.head !== 'Get started' || !same(g.cards.map(c => c.href), ['#/refill', '#/prescriptions', '#/household']) || g.cards.some(c => !c.title || !c.line || c.drawn < 2 || c.height < 44)) { problems.push(s.store_id + ': “Get started” is ' + JSON.stringify(g)); continue; }
        if (phone ? g.top < seen.top.bottom || g.bottom > seen.hours.top : g.left < seen.top.right || Math.abs(g.top - seen.top.top) > 2) problems.push(s.store_id + ': “Get started” is not ' + (phone ? 'between the card and the week' : 'beside the card'));
      }
    });
    await step(problems, 'the three cards', async () => {
      for (const [name, section, page_] of [['refill', 'prescriptions', '#/refill'], ['prescriptions', 'prescriptions', '#/prescriptions'], ['people', 'household', '#/household']]) {
        await go('#/stores/st-2');
        await pressed('[data-get-started] a[data-start=' + name + ']');
        const seen = await page.evaluate(() => ({ hash: location.hash, section: document.body.dataset.section }));
        if (seen.hash !== page_ || seen.section !== section) problems.push('“' + name + '” opens ' + JSON.stringify(seen));
        await page.goBack(); await page.waitForTimeout(200); await t.settled();
        if (await page.evaluate(() => document.querySelector('article[data-store-page]')?.dataset.storePage) !== 'st-2') problems.push('Back from “' + name + '” does not return to the store');
      }
    });
    report(problems, 'stores-card: ' + at + ' a store’s card has, in this order, its store number, its address as the heading, open or closed now, its phone number, today’s pharmacy hours with the lunch line, the services as one compact checklist in the App’s order and then the App’s own actions; “Get started” with three drawn cards for refills, prescriptions and pickup people is ' + (phone ? 'under' : 'beside') + ' it, each opening its page, and the week’s hours follow below');
  }

  await supply(null);
  await build('opening');
}

module.exports = { stores };
