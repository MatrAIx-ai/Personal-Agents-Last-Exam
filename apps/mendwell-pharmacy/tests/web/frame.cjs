'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { NAMES } = require('./names.cjs');

const appDir = path.resolve(__dirname, '../..');
const P = 'mendwell-pharmacy.';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WEEK = [1, 2, 3, 4, 5, 6, 0], WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PAGE = 5;
const ONE = 'Illustration only, not a photo, and not for identifying a medication. The medication you get may look different.';
const MANY = 'Illustrations only, not photos, and not for identifying a medication. The medications you get may look different.';
const WEDNESDAY = '2026-11-18T12:00:00-05:00', SUNDAY = '2026-11-22T11:00:00-05:00';
const twelve = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
const spans = (s, d) => s.hours.filter(x => x.day === d).sort((a, b) => a.open < b.open ? -1 : 1);
const gaps = (s, d) => { const h = spans(s, d); return h.slice(1).map((x, i) => twelve(h[i].close) + ' to ' + twelve(x.open)); };
const split = s => WEEK.filter(d => gaps(s, d).length);
const shared = s => split(s).every(d => gaps(s, d).join() === gaps(s, split(s)[0]).join());
const town = s => s.address.startsWith(s.name + ', ') ? s.address.slice(s.name.length + 2) : s.address;
const lead = s => [...['In-store pickup', 'Immunizations'].filter(x => s.services.includes(x)), ...s.services.filter(x => !['In-store pickup', 'Immunizations'].includes(x))].slice(0, 2);
const CAPTION = { building: 'The building at this address.', block: 'Near this store.' };
const dayHours = (s, d) => { const h = spans(s, d); return !h.length ? 'Closed' : !shared(s) ? h.map(x => twelve(x.open) + ' – ' + twelve(x.close)).join(', ') : h[0].open === '00:00' && h[h.length - 1].close === '00:00' ? 'Open 24 hours' : twelve(h[0].open) + ' – ' + twelve(h[h.length - 1].close); };
const lunchOf = s => {
  const g = split(s).length && shared(s) ? gaps(s, split(s)[0]) : [], whole = WEEK.filter(d => spans(s, d).length === 1).map(d => WEEKDAY[d]);
  return !g.length ? null : (g.length === 1 ? 'Pharmacy closes for lunch from ' + g[0] : 'Pharmacy closes from ' + g.join(' and from ')) + (whole.length ? ', except on ' + whole.join(', ').replace(/, (?=[^,]*$)/, ' and ') : '');
};
const sample = all => { const seen = new Set(); return all.filter((s, i) => { const kind = [dayHours(s, 3) === 'Open 24 hours', WEEK.filter(d => !spans(s, d).length).length, lunchOf(s)].join(), first = !seen.has(kind); seen.add(kind); return i < PAGE || first; }); };
const photos = JSON.parse(fs.readFileSync(path.join(appDir, 'gui/photos/PHOTOS.json'), 'utf8')).photos;
const pictured = s => photos.some(p => p.id === s.store_id && p.name === s.name);
const photoOf = s => photos.find(p => p.id === s.store_id);
const captioned = (s, credit) => { const p = photoOf(s); return credit.startsWith((p.match === 'area' ? p.caption : CAPTION[p.match]) + ' Photo: ' + p.author + ', '); };
const money = c => '$' + (c / 100).toFixed(2);
const zone = o => iso => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...o }).format(new Date(iso)).replace(/\s/g, ' ');
const shortDay = zone({ month: 'short', day: 'numeric' });
const zoned = zone({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const utcDay = d => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
const said = (name, problems) => name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : '');
const labels = (() => { try { return Object.fromEntries(JSON.parse(fs.readFileSync(path.join(appDir, 'evidence/labels/label-data.json'), 'utf8')).medications.map(m => [m.drug_id, m])); } catch { return {}; } })();
const drawn = id => !!labels[id]?.drawing;

async function frame(t, k) {
  const { page, check } = t;
  const { $, build, nav, openFill, advance } = k;
  const size = page.viewportSize(), phone = size.width <= 760, at = 'at ' + size.width + ' px';
  const short = { timeout: 8000 };
  const step = async (problems, label, run) => { try { await run(); } catch (e) { problems.push(label + ': ' + String(e.message || e).split('\n')[0].replace(/\s+/g, ' ').slice(0, 160)); } };
  const RECORD_AT = { fills: 'data-fill', 'plan-requests': 'data-fill', prescriptions: 'data-rx', stores: 'data-store-page', household: 'data-person' };
  const go = async hash => {
    await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(200);
    const m = /^#\/([a-z-]+)\/([^/?]+)/.exec(hash), attr = m && RECORD_AT[m[1]];
    if (attr) await page.locator('article[' + attr + '="' + m[2] + '"]').waitFor({ timeout: 5000 }).catch(() => {});
    await t.idle(); await t.settled();
  };
  const shown = sel => page.evaluate(sel => [...document.querySelectorAll(sel)].some(n => n.checkVisibility()), sel);
  const stores = async () => t.agent('stores.list', { limit: 50 });
  const writes = () => { const seen = []; const on = r => { if (r.url().endsWith('/api/call')) { const name = (r.postDataJSON() || {}).name || ''; if (!/\.(list|get)$/.test(name)) seen.push(name.replace(P, '')); } }; page.on('request', on); return { seen, stop: () => page.off('request', on) }; };
  const people = async () => Object.fromEntries((await t.agent('household.list')).people.map(p => [p.person_id, p.name]));
  const rxName = async id => NAMES[(await t.agent('rx.get', { rx_id: id })).prescription.drug.drug_id];

  {
    const problems = [];
    const lists = () => page.evaluate(() => [...document.querySelectorAll('#app dl[data-week]')].filter(n => n.checkVisibility()).map(dl => ({ id: dl.dataset.week, rows: [...dl.querySelectorAll('dt')].map(dt => ({ days: dt.textContent.replace(/\s+/g, ' ').trim(), hours: (dt.nextElementSibling?.textContent || '').trim(), marked: !!dt.closest('[data-today]') })) })));
    const look = async (where, want) => {
      const { stores: all, today } = await stores(), seen = await lists(), browser = await page.evaluate(() => new Date().getDay());
      if (!today || today.day !== want) { problems.push(where + ': stores.list gives today ' + JSON.stringify(today) + ', not ' + want); return all; }
      if (browser === want) problems.push(where + ': the browser’s own day is the App’s day');
      if (phone && where.endsWith(' Stores') ? seen.length : !seen.length) problems.push(where + ': ' + seen.length + ' hours lists');
      for (const l of seen) {
        const s = all.find(x => x.store_id === l.id), marked = l.rows.filter(r => r.marked);
        if (!s) { problems.push(where + ': an hours list of no store'); continue; }
        if (marked.length !== 1 || marked[0].days !== DAYS[want] + ' Today' || marked[0].hours !== dayHours(s, want)) problems.push(where + ', ' + s.store_id + ': today’s row is ' + JSON.stringify(marked));
      }
      return all;
    };
    const locator = async (want, label) => {
      await nav('stores');
      const all = await look(label + ' Stores', want);
      const lines = await page.evaluate(() => [...document.querySelectorAll('[data-list=stores] [data-store-card]')].map(n => [n.dataset.storeCard, (n.querySelector('[data-today-hours]')?.textContent || '').trim()]));
      if (lines.length !== Math.min(PAGE, all.length)) problems.push(label + ' Stores: ' + lines.length + ' results');
      for (const s of all.slice(0, PAGE)) { const line = lines.find(x => x[0] === s.store_id); if (!line || line[1] !== 'Pharmacy hours today: ' + dayHours(s, want)) problems.push(label + ' Stores, ' + s.store_id + ': the result says “' + (line && line[1]) + '”'); }
      for (const s of sample(all)) {
        await go('#/stores/' + s.store_id);
        const days = await page.evaluate(() => [...document.querySelectorAll('article[data-store-page] [data-day]')].filter(n => n.matches('[data-today]')).map(n => [Number(n.dataset.day), n.textContent.includes('Today')]));
        if (JSON.stringify(days) !== JSON.stringify([[want, true]])) problems.push(label + ' ' + s.store_id + '’s page marks ' + JSON.stringify(days));
      }
    };
    await step(problems, 'Wednesday', async () => {
      await build('opening');
      await page.clock.setFixedTime(new Date(WEDNESDAY));
      await nav('home');
      await look('Wednesday Home', 3);
      await nav('fills');
      await look('Wednesday Fills', 3);
      await openFill('f-20');
      await look('Wednesday f-20', 3);
      await locator(3, 'Wednesday');
    });
    await step(problems, 'Sunday', async () => {
      await advance(SUNDAY);
      await page.clock.setFixedTime(new Date(SUNDAY));
      await t.refresh();
      await nav('home');
      await look('Sunday Home', 0);
      await locator(0, 'Sunday');
    });
    await step(problems, 'restore', async () => { await page.clock.setFixedTime(new Date()); await build('opening'); });
    check(said('frame-today: ' + at + ' every hours list (the store cards on Home, Fills and a fill’s page, ' + (phone ? '' : 'the locator’s preview ') + 'and a store’s page) marks exactly one row “Today” with that day’s hours, the App’s day from stores.list, and each locator result prints “Pharmacy hours today: …” from it; moving the App’s clock from Wednesday to Sunday moves the mark, while the browser’s own clock in Tokyo is on Thursday and then Monday', problems), problems.length === 0);
  }

  const boxes = () => page.evaluate(() => {
    const r = sel => { const n = document.querySelector(sel); if (!n || !n.checkVisibility()) return null; const b = n.getBoundingClientRect(); return { top: b.top + scrollY, bottom: b.bottom + scrollY, left: b.left, right: b.right, width: b.width, height: b.height }; };
    const seen = [...document.querySelectorAll('.app-shell *')].filter(n => n.checkVisibility() && !n.closest('[data-site-foot]') && getComputedStyle(n).position !== 'fixed');
    return { brand: r('.brand'), chip: r('[data-store-chip]'), search: r('.toolbar input[type=search]'), foot: r('.sidebar-foot'), nav: r('nav'), crumbs: r('[data-crumbs] ol'), refresh: r('.toolbar button'), work: r('.workspace'), site: r('[data-site-foot]'), back: r('[data-back]'),
      lowest: Math.max(...seen.map(n => n.getBoundingClientRect().bottom + scrollY)), sticky: ['sticky', 'fixed'].includes(getComputedStyle(document.querySelector('nav')).position) };
  });

  {
    const problems = [];
    await step(problems, 'setup', async () => { await build('opening'); });
    for (const [name, open, record] of [['Home', () => nav('home'), false], ['Fills', () => nav('fills'), false], ['Prescriptions', () => nav('prescriptions'), false], ['Stores', () => nav('stores'), false], ['a fill', () => openFill('f-20'), true], ['a store', () => go('#/stores/st-2'), true]]) await step(problems, name, async () => {
      await open();
      const b = await boxes();
      if (phone) {
        for (const x of ['chip', 'crumbs', 'site']) if (b[x]) problems.push(name + ': the ' + x + ' shows');
        if (!b.sticky || !b.nav) problems.push(name + ': no floating bar');
        if (!b.brand || !b.foot || !b.search) problems.push(name + ': the header lost its name, person menu or search');
        if (record && !b.back) problems.push(name + ': no back link');
        return;
      }
      if (!b.brand || !b.chip || !b.search || !b.foot || !b.nav || !b.site) { problems.push(name + ': missing ' + ['brand', 'chip', 'search', 'foot', 'nav', 'site'].filter(x => !b[x]).join(', ')); return; }
      const row = [b.brand, b.chip, b.search, b.foot], mid = (b.search.top + b.search.bottom) / 2;
      if (row.some(r => r.top > mid || r.bottom < mid)) problems.push(name + ': the logo, store chip, search and person menu are not one row');
      if (!(b.brand.right <= b.chip.left && b.chip.right <= b.search.left && b.search.right <= b.foot.left)) problems.push(name + ': the first row is not logo, store chip, search, person menu');
      if (b.search.left - b.chip.right > 40 || b.foot.left - b.search.right > 40) problems.push(name + ': the search does not fill the rest of the first row');
      if (b.nav.top < Math.max(...row.map(r => r.bottom)) - 1) problems.push(name + ': the section links are not the second row');
      if (name !== 'Home' && (!b.crumbs || b.crumbs.top < b.nav.bottom - 1 || b.crumbs.top > b.nav.bottom + 60)) problems.push(name + ': the breadcrumb is not right under the section links');
      if (b.back) problems.push(name + ': the phone’s back link shows');
      if (b.sticky) problems.push(name + ': the section links float');
      if (b.site.top < b.lowest - 1) problems.push(name + ': the footer is not at the end of the page');
    });
    check(said(phone ? 'frame-rows: ' + at + ' the app’s own frame stays (header with the name, search and person menu, the floating bar, the back link on a record page) with no store chip, breadcrumb or footer, on Home, Fills, Prescriptions, Stores, a fill and a store' : 'frame-rows: ' + at + ' the first row holds the logo, the store chip, a search filling the rest and the person menu, the section links are the second row, a breadcrumb sits under them on every page but Home, the footer ends every page, and the phone’s back link and floating bar are gone, on Home, Fills, Prescriptions, Stores, a fill and a store', problems), problems.length === 0);
  }

  {
    const problems = [];
    const crumbs = () => page.evaluate(() => [...document.querySelectorAll('[data-crumbs] li')].filter(n => n.checkVisibility()).map(li => { const a = li.querySelector('a'); return { text: li.textContent.replace(/\s+/g, ' ').trim(), href: a ? a.getAttribute('href') : null, current: !!li.querySelector('[aria-current=page]') }; }));
    const expect = async (label, open, want) => step(problems, label, async () => {
      await open();
      const seen = await crumbs();
      if (phone) { if (seen.length) problems.push(label + ': a breadcrumb'); return; }
      const wanted = want.map(([text, href], i) => ({ text, href, current: i === want.length - 1 }));
      if (JSON.stringify(seen) !== JSON.stringify(wanted)) problems.push(label + ': ' + JSON.stringify(seen.map(x => x.text + (x.href ? ' → ' + x.href : '') + (x.current ? ' (current)' : ''))));
    });
    await step(problems, 'setup', async () => { await build('opening'); });
    const names = await people(), f20 = await rxName('rx-8'), f16 = await rxName('rx-7'), rx6 = await rxName('rx-6');
    const home = ['Home', '#/'];
    await expect('Home', () => nav('home'), []);
    for (const [label, hash] of [['Prescriptions', '#/prescriptions'], ['Fills', '#/fills'], ['Household', '#/household'], ['Plan requests', '#/plan-requests'], ['Stores', '#/stores'], ['Account', '#/account']]) await expect(label, () => go(hash), [home, [label, null]]);
    await expect('a fill', () => go('#/fills/f-20'), [home, ['Fills', '#/fills'], [f20, null]]);
    await expect('a prescription', () => go('#/prescriptions/rx-6'), [home, ['Prescriptions', '#/prescriptions'], [rx6, null]]);
    await expect('a store', () => go('#/stores/st-2'), [home, ['Stores', '#/stores'], ['500 7TH AVE', null]]);
    await expect('a plan request', () => go('#/plan-requests/f-16'), [home, ['Plan requests', '#/plan-requests'], [f16, null]]);
    await expect('a person', () => go('#/household/p-3'), [home, ['Household', '#/household'], [names['p-3'], null]]);
    await expect('the refill list', () => go('#/refill'), [home, ['Prescriptions', '#/prescriptions'], ['Choose a prescription to refill', null]]);
    await expect('the renewal list', () => go('#/renew'), [home, ['Prescriptions', '#/prescriptions'], ['Choose a prescription to renew', null]]);
    await expect('the photo credits', () => go('#/photo-credits'), [home, ['Stores', '#/stores'], ['Photo credits', null]]);
    await expect('a missing fill', () => go('#/fills/f-999'), [home, ['Fills', '#/fills'], ['Fill not available', null]]);
    if (!phone) await step(problems, 'following', async () => {
      await go('#/fills/f-20');
      await $('[data-crumbs] [data-crumb=fills]').click(short);
      await page.waitForTimeout(200);
      await t.settled();
      const list = await page.evaluate(() => ({ hash: location.hash, page: document.body.dataset.page, rows: document.querySelectorAll('[data-list=fills] [data-fill-id]').length }));
      if (list.hash !== '#/fills' || list.page !== 'list' || !list.rows) problems.push('the Fills step opens ' + JSON.stringify(list));
      await go('#/stores/st-2');
      await $('[data-crumbs] [data-crumb=home]').click(short);
      await page.waitForTimeout(200);
      await t.settled();
      const back = await page.evaluate(() => ({ hash: location.hash, section: document.body.dataset.section }));
      if (back.hash !== '#/' || back.section !== 'home') problems.push('the Home step opens ' + JSON.stringify(back));
    });
    check(said(phone ? 'frame-breadcrumb: ' + at + ' no page shows a breadcrumb' : 'frame-breadcrumb: ' + at + ' every page but Home has a breadcrumb (Home › section on a list, Home › section › record on a fill, prescription, store, plan request and person, and on the refill list, the renewal list, the photo credits and a missing record), every step but the last a real link to the App’s own page, the last marked as the current page, and its steps open that list and Home', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'setup', async () => { await build('opening'); });
    const { today, stores: all } = await stores(), { fills } = await t.agent('fills.list'), used = s => fills.filter(f => f.store_id === s.store_id).length;
    const own = [...all].sort((a, b) => used(b) - used(a) || all.indexOf(a) - all.indexOf(b)).slice(0, 3).sort((a, b) => all.indexOf(a) - all.indexOf(b)).map(s => [s.name, '#/stores/' + s.store_id]);
    const sections = { '': 'home', prescriptions: 'prescriptions', refill: 'prescriptions', fills: 'fills', 'plan-requests': 'plan', stores: 'stores', 'photo-credits': 'stores', household: 'household', account: 'account' };
    for (const [name, open] of [['Home', () => nav('home')], ['Fills', () => nav('fills')], ['Stores', () => nav('stores')], ['a fill', () => go('#/fills/f-20')], ['a store', () => go('#/stores/st-1')]]) await step(problems, name, async () => {
      await open();
      const f = await page.evaluate(() => { const n = document.querySelector('[data-site-foot]'); if (!n || !n.checkVisibility()) return null; return { links: [...n.querySelectorAll('a')].map(a => ({ text: a.textContent.trim(), href: a.getAttribute('href'), target: a.target, left: Math.round(a.getBoundingClientRect().left) })), text: n.innerText.replace(/\s+/g, ' ') }; });
      if (phone) { if (f) problems.push(name + ': a footer'); return; }
      if (!f) { problems.push(name + ': no footer'); return; }
      if (new Set(f.links.map(l => l.left)).size < 3) problems.push(name + ': the footer has fewer than three columns');
      for (const l of f.links) { const m = /^#\/([a-z-]*)(\/[A-Za-z0-9-]+)?$/.exec(l.href || ''); if (!m || !(m[1] in sections) || l.target) problems.push(name + ': the footer link “' + l.text + '” goes to ' + l.href); }
      const linked = f.links.filter(l => /^#\/stores\/./.test(l.href)).map(l => [l.text, l.href]);
      if (JSON.stringify(linked) !== JSON.stringify(own)) problems.push(name + ': the footer’s stores are ' + JSON.stringify(linked) + ', not ' + JSON.stringify(own));
      if (f.links.some(l => l.href === '#/photo-credits') !== all.some(pictured)) problems.push(name + ': the footer’s link to the photo credits does not match the photographs');
      if (!f.text.includes('© ' + today?.date.slice(0, 4) + ' Mendwell Pharmacy')) problems.push(name + ': no plain line “© <year> Mendwell Pharmacy” with the App’s year');
    });
    if (!phone) await step(problems, 'links', async () => {
      await nav('home');
      const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-site-foot] a')].map(a => a.getAttribute('href')))].filter(h => /^#\//.test(h || '')));
      for (const href of hrefs) {
        await nav('home');
        await $('[data-site-foot] a[href="' + href + '"]').first().click(short);
        await page.waitForTimeout(200);
        await t.settled();
        const seen = await page.evaluate(() => ({ hash: location.hash, miss: !!document.querySelector('[data-miss]'), unavailable: !!document.querySelector('#records [data-unavailable]'), section: document.body.dataset.section, store: document.querySelector('article[data-store-page]')?.dataset.storePage || null }));
        const [, head, id] = /^#\/([a-z-]*)\/?(.*)$/.exec(href);
        if (seen.hash !== href || seen.miss || seen.unavailable || seen.section !== sections[head] || (head === 'stores' && id && seen.store !== id)) problems.push('the footer link ' + href + ' opens ' + JSON.stringify(seen));
      }
    });
    check(said(phone ? 'frame-footer: ' + at + ' no page shows the footer' : 'frame-footer: ' + at + ' Home, Fills, Stores, a fill and a store end with a footer in three columns whose links all open the App’s own pages (the pages of the three stores with the most of the household’s fills included, no outside or dead link) and the plain line “© <year> Mendwell Pharmacy” with the App’s year', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'locator', async () => {
      await build('opening');
      const { stores: all, today } = await stores();
      await nav('stores');
      const seen = await page.evaluate(() => {
        const list = document.querySelector('[data-list=stores]'), cards = [...list.querySelectorAll('[data-store-card]')], preview = document.querySelector('[data-store-preview]');
        const box = n => { const b = n.getBoundingClientRect(); return { left: Math.round(b.left), top: Math.round(b.top), width: Math.round(b.width) }; };
        return { list: box(list), cards: cards.map(n => ({ id: n.dataset.storeCard, box: box(n), marker: n.querySelector('.marker')?.textContent.trim() || null, phone: n.querySelector('[data-phone]')?.textContent.trim() || null, text: n.innerText, services: n.querySelector('[data-services]') ? [...n.querySelectorAll('[data-services] li')].map(li => li.textContent.trim()) : null, more: n.querySelector('[data-more-services]')?.textContent.trim() || null, week: !!n.querySelector('dl[data-week]')?.checkVisibility() })),
          preview: preview && preview.checkVisibility() ? { id: preview.dataset.storePreview, box: box(preview), drawing: !!preview.querySelector('[data-storefront]'), below: preview.querySelector('[data-storefront]')?.nextElementSibling?.textContent || '', credit: preview.querySelector('[data-photo] [data-credit]')?.textContent || '', marked: [...preview.querySelectorAll('[data-today] dt')].map(n => n.textContent.replace(/\s+/g, ' ').trim()), link: preview.querySelector('a[href^="#/stores/"]')?.getAttribute('href') || null, text: preview.innerText } : null,
          extra: /miles|directions/i.test(list.innerText) || [...list.querySelectorAll('iframe, canvas, img')].some(n => !n.closest('[data-photo]')) };
      });
      if (JSON.stringify(seen.cards.map(c => c.id)) !== JSON.stringify(all.slice(0, PAGE).map(s => s.store_id))) problems.push('the results are ' + JSON.stringify(seen.cards.map(c => c.id)));
      seen.cards.forEach((c, i) => {
        const s = all.find(x => x.store_id === c.id);
        if (c.marker !== String(i + 1)) problems.push(c.id + ': the marker is ' + c.marker);
        for (const w of [s.name, town(s), 'Pharmacy hours today: ' + (today ? dayHours(s, today.day) : '?')]) if (!c.text.includes(w)) problems.push(c.id + ': the result lacks “' + w + '”');
        if (!s.phone || c.phone !== s.phone) problems.push(c.id + ': the phone number is ' + JSON.stringify(c.phone) + ', not ' + JSON.stringify(s.phone));
        if (JSON.stringify(c.services) !== JSON.stringify(lead(s)) || c.more !== (s.services.length > 2 ? '+' + (s.services.length - 2) + ' more' : null)) problems.push(c.id + ': the services are ' + JSON.stringify([c.services, c.more]));
        if (i && (Math.abs(c.box.left - seen.cards[0].box.left) > 1 || c.box.top <= seen.cards[i - 1].box.top)) problems.push(c.id + ': the results are not one under another');
        if (c.week) problems.push(c.id + ': the result shows the whole week');
      });
      if (seen.extra) problems.push('the locator shows a map, a distance or directions');
      if (phone) {
        if (seen.preview) problems.push('a preview on a phone');
        if (seen.cards.some(c => c.box.width < seen.list.width * 0.9)) problems.push('the results are not one full-width column');
        return;
      }
      const ratio = seen.cards[0] ? seen.cards[0].box.width / seen.list.width : 0;
      if (ratio < 0.25 || ratio > 0.4) problems.push('the results column is ' + Math.round(ratio * 100) + '% of the width');
      if (!seen.preview || seen.preview.id !== all[0].store_id) { problems.push('the preview shows ' + JSON.stringify(seen.preview && seen.preview.id) + ' before a choice'); return; }
      if (pictured(all[0]) ? seen.preview.drawing || !captioned(all[0], seen.preview.credit) : !seen.preview.drawing || seen.preview.below !== 'Illustration only') problems.push('the preview has neither the store’s credited photograph nor the storefront drawing with “Illustration only”');
      if (JSON.stringify(seen.preview.marked) !== JSON.stringify([DAYS[today.day] + ' Today'])) problems.push('the preview marks ' + JSON.stringify(seen.preview.marked));
      for (const d of WEEK) if (!seen.preview.text.includes(dayHours(all[0], d))) problems.push('the preview lacks ' + DAYS[d] + '’s hours');
      if (seen.preview.link !== '#/stores/' + all[0].store_id) problems.push('the preview’s Store details goes to ' + seen.preview.link);
      if (seen.preview.box.left < seen.cards[0].box.left + seen.cards[0].box.width) problems.push('the preview is not beside the results');
      const spy = writes();
      await $('[data-list=stores] [data-store-card="' + all[1].store_id + '"] [data-preview]').click(short);
      await page.waitForTimeout(200);
      await t.settled();
      spy.stop();
      const after = await page.evaluate(() => ({ hash: location.hash, preview: document.querySelector('[data-store-preview]')?.dataset.storePreview || null, pressed: [...document.querySelectorAll('[data-preview][aria-pressed=true]')].map(n => n.dataset.preview) }));
      if (after.hash !== '#/stores' || after.preview !== all[1].store_id || JSON.stringify(after.pressed) !== JSON.stringify([all[1].store_id]) || spy.seen.length) problems.push('choosing the second result gives ' + JSON.stringify(after) + ' and sends ' + JSON.stringify(spy.seen));
      await $('[data-store-preview] a[href="#/stores/' + all[1].store_id + '"]').click(short);
      await page.waitForTimeout(200);
      await t.settled();
      const opened = await page.evaluate(() => ({ hash: location.hash, page: document.querySelector('article[data-store-page]')?.dataset.storePage || null }));
      if (opened.hash !== '#/stores/' + all[1].store_id || opened.page !== all[1].store_id) problems.push('the preview’s Store details opens ' + JSON.stringify(opened));
    });
    check(said(phone ? 'frame-locator: ' + at + ' the locator is one column of results, each with its number, street, town, phone number, today’s hours from the App’s day, two of its services and the number of the others; no week, preview, map, distance or directions' : 'frame-locator: ' + at + ' the results are one column about a third of the width, one under another, each with its number 1, 2, 3, street, town, phone number, today’s hours from the App’s day, two of its services and the number of the others; beside them the first store’s preview (its credited photograph or the storefront drawing with “Illustration only”, the week with today marked, “Store details”) until another result is chosen, which sends nothing; no map, distance or directions', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'setup', async () => { await build('opening'); });
    const { stores: all, today } = await stores(), around = all.filter(s => photoOf(s)?.match === 'area'), high = [];
    if (around.length !== 8) problems.push(around.length + ' stores have a view of their area');
    for (const s of [...sample(all), ...around]) await step(problems, s.store_id, async () => {
      await go('#/stores/' + s.store_id);
      const seen = await page.evaluate(() => {
        const a = document.querySelector('article[data-store-page]'), top = a?.querySelector('[data-store-top]'), d = a?.querySelector('[data-storefront], [data-photo]'), address = top?.querySelector('[data-store-address]'), hours = a?.querySelector('[data-hours]');
        if (!d || !address) return { picture: !!d };
        const box = n => n.getBoundingClientRect(), holder = d.closest('[role=img], [data-photo]'), paths = [...d.querySelectorAll('path')];
        return { picture: true, photo: d.matches('[data-photo]'), credit: d.querySelector('[data-credit]')?.textContent || '', high: d.querySelector('[data-credit]')?.getBoundingClientRect().height || 0, first: !!a.firstElementChild?.firstElementChild?.contains(d) && !!(d.compareDocumentPosition(address) & Node.DOCUMENT_POSITION_FOLLOWING), below: d.nextElementSibling?.textContent || '', name: holder?.getAttribute('aria-label') || '',
          over: box(top).top > box(holder).top && box(top).top < box(holder).bottom && box(address).top > box(holder).top, paths: paths.length, stroke: paths.length > 1 ? getComputedStyle(paths[1]).stroke : '', after: !!hours && box(hours).top >= box(top).bottom - 1,
          marked: [...a.querySelectorAll('[data-day][data-today]')].map(n => Number(n.dataset.day)) };
      });
      if (!seen.picture) { problems.push(s.store_id + ': no picture'); return; }
      if (!seen.first || !seen.over) problems.push(s.store_id + ': the picture does not open the page with the store card over it');
      if (seen.photo !== pictured(s)) problems.push(s.store_id + ': the picture is ' + (seen.photo ? 'a photograph' : 'the drawing'));
      if (seen.photo && !captioned(s, seen.credit)) problems.push(s.store_id + ': the photograph’s credit is “' + seen.credit + '”');
      high.push(seen.high);
      if (seen.high > high[0] + 1) problems.push(s.store_id + ': the credit is ' + Math.round(seen.high) + ' px high, the first store’s ' + Math.round(high[0]) + ' px');
      if (!seen.photo && (seen.below !== 'Illustration only' || !seen.name.startsWith('Illustration only'))) problems.push(s.store_id + ': the drawing is not labelled “Illustration only”');
      if (!seen.photo && (seen.paths < 5 || seen.stroke !== 'rgb(92, 119, 128)')) problems.push(s.store_id + ': the drawing is not outlined like the medicine drawings (' + seen.paths + ' paths, stroke ' + seen.stroke + ')');
      if (!seen.after || JSON.stringify(seen.marked) !== JSON.stringify([today?.day])) problems.push(s.store_id + ': the hours after the store card mark ' + JSON.stringify(seen.marked));
    });
    check(said('frame-store-page: ' + at + ' a store’s page opens with its picture and the store card with the address laid over it (the store’s credited photograph or, without one, the storefront drawing, outlined like the medicine drawings and labelled “Illustration only”), then the hours with the App’s day marked; the credit of a view of the store’s area names the place, with its distance where that is known, and no credit is higher than the first store’s', problems), problems.length === 0);
  }

  {
    const problems = [];
    const notes = () => page.evaluate(([one, many]) => {
      const all = [...document.querySelectorAll('#app p, #app small, #app div, #app span')].filter(n => n.checkVisibility() && (n.textContent.includes(one) || n.textContent.includes(many)));
      const own = all.filter(n => !all.some(m => m !== n && n.contains(m)));
      const drawings = [...document.querySelectorAll('#app [data-drawing]')].filter(n => n.checkVisibility());
      return { notes: own.map(n => ({ text: n.textContent, top: n.getBoundingClientRect().top })), drawings: drawings.map(n => ({ drug: n.dataset.drawing, below: n.nextElementSibling?.textContent || '', bottom: n.getBoundingClientRect().bottom })) };
    }, [ONE, MANY]);
    const look = async (name, list) => {
      const s = await notes();
      if (!s.drawings.length) { problems.push(name + ': no drawing to check'); return; }
      if (s.notes.length !== 1) { problems.push(name + ': ' + s.notes.length + ' disclaimers'); return; }
      for (const d of s.drawings) if (d.below !== 'Illustration only') problems.push(name + ': below a drawing is “' + d.below + '”');
      if (!list) return;
      if (s.notes[0].top < Math.max(...s.drawings.map(d => d.bottom))) problems.push(name + ': the disclaimer is not after the list');
      for (const drug of new Set(s.drawings.map(d => d.drug))) { const l = labels[drug]; if (l && !s.notes[0].text.includes(NAMES[drug].split(' ')[0] + ' version ' + l.version)) problems.push(name + ': the disclaimer does not cite ' + drug); }
    };
    await step(problems, 'setup', async () => { await build('four'); });
    for (const [name, open, list] of [['Home', () => nav('home'), true], ['Fills', () => nav('fills'), true], ['Prescriptions', () => nav('prescriptions'), true], ['a search', async () => { await nav('fills'); await k.search('Rivera'); }, true], ['a prescription', () => go('#/prescriptions/rx-6'), false], ['a fill', () => go('#/fills/f-20'), false]]) await step(problems, name, async () => { await open(); await look(name, list); });
    await step(problems, 'clear', async () => { await k.search(''); });
    check(said('frame-one-disclaimer: ' + at + ' Home, Fills, Prescriptions and search results carry the label disclaimer once, after the list and citing every label drawn there, a prescription’s and a fill’s own page once, and “Illustration only” stays under every drawing', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'renewal', async () => {
      await build('opening');
      await nav('prescriptions');
      const want = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] .rx-card')].filter(n => n.querySelector('[data-card-action=renew]')).map(n => n.querySelector('[data-rx-id]').dataset.rxId).sort());
      const rxs = (await t.agent('rx.list')).prescriptions;
      await nav('home');
      const seen = await page.evaluate(() => { const g = document.querySelector('[data-home-group=renewal]'); return g && { cards: [...g.querySelectorAll('[data-renew-card]')].map(n => ({ id: n.dataset.renewCard, text: n.innerText.replace(/\s+/g, ' '), buttons: [...n.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), drawing: n.querySelector('[data-drawing]')?.dataset.drawing || null, icon: !!n.querySelector('[data-package] svg') })) }; });
      if (!want.length) problems.push('no prescription card offers a renewal');
      if (!seen || JSON.stringify(seen.cards.map(c => c.id).sort()) !== JSON.stringify(want)) { problems.push('Home’s renewal cards are ' + JSON.stringify(seen && seen.cards.map(c => c.id)) + ', not ' + JSON.stringify(want)); return; }
      for (const c of seen.cards) {
        const r = rxs.find(x => x.rx_id === c.id);
        if (!c.text.includes(NAMES[r.drug.drug_id]) || !c.text.includes('Available for renewal')) problems.push(c.id + ': the card says “' + c.text.slice(0, 120) + '”');
        if (c.buttons.length !== 1) problems.push(c.id + ': ' + c.buttons.length + ' actions');
        if (drawn(r.drug.drug_id) ? c.drawing !== r.drug.drug_id : c.drawing || !c.icon) problems.push(c.id + ': the picture is ' + JSON.stringify({ drawing: c.drawing, icon: c.icon }));
      }
      const id = seen.cards[0].id, spy = writes();
      await $('[data-renew-card="' + id + '"] button').click(short);
      await $('[data-form=renewal]').waitFor(short);
      await t.settled();
      spy.stop();
      const opened = await page.evaluate(() => ({ hash: location.hash, form: !!document.querySelector('[data-form=renewal]'), focus: !!document.activeElement?.closest('[data-form=renewal]') }));
      if (opened.hash !== '#/prescriptions/' + id || !opened.form || !opened.focus || spy.seen.length) problems.push('the action opens ' + JSON.stringify(opened) + ' and sends ' + JSON.stringify(spy.seen));
      await $('[data-action=send-renewal]').click(short);
      await t.settled();
      await nav('home');
      if (await $('[data-home-group=renewal]').count()) problems.push('after the renewal was asked for, Home still offers it');
    });
    check(said('frame-renewal-card: ' + at + ' Home’s groups carry an “Available for renewal” card for exactly the prescriptions whose card offers “Ask for a renewal”, each with its drawing or, for a medicine the labels do not draw, a drawn package, its name and one action that opens the renewal form with the focus in it and sends nothing; once the renewal is asked for, no card is left', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'tiles', async () => {
      await build('opening');
      await k.grant('g-90', 'p-4', 'view');
      await t.refresh();
      await nav('home');
      const tiles = await page.evaluate(() => [...document.querySelectorAll('.home-later [data-home-group] .tile')].map(n => ({ group: n.closest('[data-home-group]').dataset.homeGroup, id: n.dataset.fillId, drawing: n.querySelector('[data-drawing]')?.dataset.drawing || null, icon: !!n.querySelector('.tile-icon') })));
      const kinds = { drawn: 0, plain: 0 };
      for (const x of tiles.filter(x => ['attention', 'progress'].includes(x.group))) {
        const f = (await t.agent('fills.get', { fill_id: x.id })).fill, r = (await t.agent('rx.get', { rx_id: f.rx_id })).prescription, id = r.drug.drug_id;
        kinds[drawn(id) ? 'drawn' : 'plain']++;
        if (drawn(id) ? x.drawing !== id || x.icon : x.drawing || !x.icon) problems.push(x.group + ' ' + x.id + ' (' + id + '): ' + JSON.stringify({ drawing: x.drawing, icon: x.icon }));
      }
      if (!kinds.drawn || !kinds.plain) problems.push('the page shows ' + JSON.stringify(kinds) + ' tiles with and without a drawing');
    });
    check(said('frame-tile-drawings: ' + at + ' Home’s “Needs attention” and “In progress” tiles carry their medicine’s drawing in place of the icon, and keep the icon for a medicine the labels do not draw', problems), problems.length === 0);
  }

  {
    const problems = [];
    const box = id => page.evaluate(id => { const a = document.querySelector('article[data-fill="' + id + '"]'), b = a?.querySelector('.box'); return b && { lines: b.querySelectorAll('.metadata-line').length, text: b.innerText.replace(/\s+/g, ' ').trim(), parts: [...b.querySelectorAll('[data-collectable], [data-may-collect], [data-due], [data-original-price]')].map(n => n.textContent.replace(/\s+/g, ' ').trim()) }; }, id);
    const sweep = async (label, ids) => {
      const { stores: all } = await stores();
      for (const id of ids) await step(problems, label + ' ' + id, async () => {
        const f = (await t.agent('fills.get', { fill_id: id })).fill;
        await go('#/fills/' + id);
        const b = await box(id);
        if (!b) { problems.push(label + ' ' + id + ': no box'); return; }
        if (b.lines) problems.push(label + ' ' + id + ': the box has ' + b.lines + ' label: value lines');
        for (const text of b.parts) if (!/[.]$/.test(text) || /^[A-Z][a-z ]+:\s*\S/.test(text) && !/^(Not confirmed|You may not collect it|Not ready to collect yet): /.test(text)) problems.push(label + ' ' + id + ': “' + text + '” is not a sentence');
        const s = all.find(x => x.store_id === f.store_id), auth = f.authorization || f.own_authorization, want = [];
        if (['cancelled', 'returned_to_stock', 'collected'].includes(f.state)) { want.push('Nothing is outstanding'); if (f.amount_due_cents != null) want.push('Its original price was ' + money(f.amount_due_cents) + '.'); }
        else {
          if (f.state === 'ready') {
            want.push(f.view !== 'full' ? 'as the pharmacy reports it' : f.hold ? 'on hold for a pharmacist check' : 'Ready to collect' + (s ? ' at ' + s.name : '') + (f.ready_at ? ' since ' + shortDay(f.ready_at) : '') + '.');
            const may = b.parts.find(p => /^(You may|Whether you may)/.test(p));
            if (!may) want.push('You may collect it');
            else if (/^You may collect it/.test(may) && f.return_at && !may.includes('until ' + shortDay(f.return_at))) want.push('until ' + shortDay(f.return_at));
          }
          want.push(f.amount_due_cents == null ? 'The amount is set when the fill is ready.' : auth?.state === 'live' && auth.amount_cents >= f.amount_due_cents ? money(auth.amount_cents) + ' is authorized' : f.amount_due_cents === 0 ? (f.state === 'ready' ? 'There is nothing to pay.' : 'Nothing is due.') : money(f.amount_due_cents));
        }
        for (const w of want) if (!b.text.includes(w)) problems.push(label + ' ' + id + ': the box “' + b.text.slice(0, 140) + '” lacks “' + w + '”');
      });
    };
    await step(problems, 'opening', async () => {
      await build('opening');
      const fills = (await t.agent('fills.list')).fills;
      const closed = ['cancelled', 'collected', 'returned_to_stock'].map(x => fills.find(f => f.state === x && f.amount_due_cents != null)?.fill_id).filter(Boolean);
      await sweep('opening', ['f-17', 'f-20', 'f-16', ...closed]);
      for (const id of ['rx-6', 'rx-5', 'rx-14', 'rx-h6']) await step(problems, id, async () => {
        const r = (await t.agent('rx.get', { rx_id: id })).prescription;
        await go('#/prescriptions/' + id);
        const side = await page.evaluate(id => { const a = document.querySelector('article[data-rx="' + id + '"] aside'); return a && { lines: a.querySelectorAll('.metadata-line').length, text: a.innerText.replace(/\s+/g, ' ') }; }, id);
        if (!side) { problems.push(id + ': no Prescription box'); return; }
        if (side.lines) problems.push(id + ': the Prescription box has ' + side.lines + ' label: value lines');
        for (const w of [r.prescriber.name, utcDay(r.written_on), 'quantity of ' + r.quantity, r.fills_remaining + ' of ' + r.fills_authorized + ' fills left', zoned(r.expires_at), ...(r.superseded_by ? ['Replaced by'] : [])]) if (!side.text.includes(w)) problems.push(id + ': the Prescription box “' + side.text.slice(0, 140) + '” lacks “' + w + '”');
      });
    });
    await step(problems, 'four', async () => { await build('four'); await sweep('four', ['f-17', 'f-20', 'f-19']); });
    await step(problems, 'one pickup', async () => { await build('one pickup'); await sweep('pickup view', ['f-15']); });
    check(said('frame-sentences: ' + at + ' a fill’s “Ready to collect / You may collect it / To pay” box and a prescription’s “Prescription” box are sentences, not label: value lines, and keep every fact: where and since when it is ready, a hold, the pickup view’s caveat, who may collect it and until when, the amount, a prepayment, nothing due or the original price; the prescriber, written date, quantity, fills left, validity and replacement', problems), problems.length === 0);
  }

  {
    const problems = [];
    const refresh = () => page.getByRole('button', { name: 'Refresh', exact: true });
    const place = async name => {
      const b = await boxes(), r = await page.evaluate(() => { const n = document.querySelector('.toolbar button'), c = getComputedStyle(n), avatar = document.querySelector('.sidebar-foot .avatar').getBoundingClientRect(); return { text: n.textContent.trim(), label: n.getAttribute('aria-label'), title: n.title, round: c.borderRadius === '50%' || parseFloat(c.borderRadius) >= n.getBoundingClientRect().height / 2 - 1, avatar: { left: avatar.left, top: avatar.top + scrollY, bottom: avatar.bottom + scrollY } }; });
      if ((await refresh().count()) !== 1 || r.text || r.label !== 'Refresh' || r.title !== 'Refresh' || !r.round || Math.abs(b.refresh.width - 44) > 1 || Math.abs(b.refresh.height - 44) > 1) problems.push(name + ': Refresh is ' + JSON.stringify({ text: r.text, label: r.label, title: r.title, round: r.round, w: b.refresh.width, h: b.refresh.height }));
      if (phone) {
        if (!(b.refresh.top < r.avatar.bottom && b.refresh.bottom > r.avatar.top) || b.refresh.right > r.avatar.left || r.avatar.left - b.refresh.right > 24 || b.refresh.bottom > b.search.top + 1) problems.push(name + ': Refresh is not in the header’s top row beside the person menu');
      } else if (!b.crumbs) {
        if (!(b.refresh.top >= b.nav.top - 1 && b.refresh.bottom <= b.nav.bottom + 1)) problems.push(name + ': Refresh is not in the section-links row of a page without a breadcrumb');
        if (Math.abs(b.refresh.right - b.foot.right) > 2) problems.push(name + ': Refresh is not at the right end of the row');
      } else {
        if (b.refresh.top < b.nav.bottom - 1) problems.push(name + ': Refresh is not under the section links, away from the search');
        if (Math.abs(b.refresh.right - b.foot.right) > 2) problems.push(name + ': Refresh is not at the right end of the row');
        if (b.crumbs && !(b.refresh.top < b.crumbs.bottom && b.refresh.bottom > b.crumbs.top)) problems.push(name + ': Refresh is not in the breadcrumb row');
        if (b.refresh.top > b.work.top) problems.push(name + ': Refresh is below the start of the page’s content');
      }
    };
    const status = () => page.evaluate(() => { const s = document.getElementById('status'); return { text: s.textContent.trim(), shown: s.checkVisibility(), error: s.dataset.error === 'true' }; });
    await step(problems, 'setup', async () => { await build('opening'); });
    await step(problems, 'Home', async () => { await nav('home'); await place('Home'); });
    await step(problems, 'a fill', async () => { await go('#/fills/f-20'); await place('a fill'); });
    await step(problems, 'neutral', async () => {
      for (const name of ['home', 'fills', 'stores']) { await nav(name); const s = await status(); if (s.text !== 'All changes saved' || s.shown) problems.push(name + ': the status ' + JSON.stringify(s)); }
      await refresh().click();
      await t.settled();
      const s = await status();
      if (s.text !== 'All changes saved' || s.shown) problems.push('after Refresh the status ' + JSON.stringify(s));
    });
    await step(problems, 'working', async () => {
      await go('#/fills/f-20');
      await $('[data-action=open-quantity]').click(short);
      await $('[data-field=new-quantity]').fill('30');
      const held = await t.holdReply(p => p.name === P + 'fills.change_quantity');
      await $('[data-action=save-quantity]').click(short);
      await held.arrived;
      const during = await status();
      await held.release();
      await t.settled();
      await t.release();
      const after = await status(), receipt = await page.evaluate(() => [...document.querySelectorAll('[data-flash]')].filter(n => n.checkVisibility()).map(n => n.textContent.trim()));
      if (!during.shown || !during.text) problems.push('while the change is sent the status ' + JSON.stringify(during));
      if (after.shown || !receipt.length) problems.push('after the change the status ' + JSON.stringify(after) + ' and the receipt ' + JSON.stringify(receipt));
    });
    await step(problems, 'failed', async () => {
      t.allowConsole(/net::ERR_FAILED/);
      await t.dropBeforeSend(p => p.name === P + 'fills.list');
      await refresh().click();
      await page.waitForFunction(() => document.getElementById('status').dataset.error === 'true', null, short);
      const s = await status();
      await t.release();
      if (!s.shown || !s.text) problems.push('after a failed Refresh the status ' + JSON.stringify(s));
      await t.refresh();
      const back = await status();
      if (back.shown) problems.push('after a good Refresh the status ' + JSON.stringify(back));
    });
    check(said(phone ? 'frame-refresh-status: ' + at + ' Refresh is one round 44 px icon button named and titled “Refresh”, in the header’s top row beside the person menu; the status is hidden when it would say “All changes saved” and shows while a change is sent and after a failed Refresh' : 'frame-refresh-status: ' + at + ' Refresh is one round 44 px icon button named and titled “Refresh”, at the right end of the breadcrumb row, or of the section-links row on Home, which has no breadcrumb, away from the search; the status is hidden when it would say “All changes saved” and shows while a change is sent and after a failed Refresh', problems), problems.length === 0);
  }

  {
    const problems = [], done = new Set();
    const receipt = async (tool, label, run) => step(problems, label, async () => {
      const spy = writes();
      await run();
      await page.waitForTimeout(200);
      await t.settled();
      spy.stop();
      const seen = await page.evaluate(() => ({ flash: [...document.querySelectorAll('[data-flash]')].filter(n => n.checkVisibility()).map(n => n.textContent.trim()), shown: document.getElementById('status').checkVisibility(), status: document.getElementById('status').textContent.trim(), alert: [...document.querySelectorAll('.messages [role=alert], .detail [role=alert]')].filter(n => n.checkVisibility() && n.textContent.trim()).map(n => n.textContent.trim().slice(0, 80)) }));
      if (!spy.seen.includes(tool)) problems.push(label + ': ' + tool + ' was not sent (' + spy.seen.join(', ') + ')');
      else done.add(tool);
      if (seen.flash.length !== 1 || seen.alert.length || seen.shown) problems.push(label + ': ' + JSON.stringify(seen));
    });
    const confirmFlow = async () => { t.confirm(await $('[data-token]').getAttribute('data-token', short)); await t.refresh(); await $('[data-action=confirm-flow]').click(short); };
    const preview = async (action, flow) => { await $('[data-action=' + action + ']').click(short); await $('[data-flow=' + flow + ']').waitFor(short); await t.settled(); };
    const ask = async action => { await $('[data-action=' + action + ']').click(short); await $('[data-action=ask-yes]').click(short); };
    await step(problems, 'opening', async () => { await build('opening'); });
    await receipt('fills.request', 'request a fill', async () => {
      await nav('prescriptions');
      const id = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] .rx-card')].find(n => n.querySelector('[data-card-action=request]'))?.querySelector('[data-rx-id]').dataset.rxId);
      await $('[data-list=prescriptions] .rx-card:has([data-rx-id="' + id + '"]) [data-card-action=request]').click(short);
      await $('[data-form=request]').waitFor(short);
      if (await $('[data-field=request-store]').count()) await $('[data-field=request-store]').selectOption({ index: 1 }).catch(() => {});
      await $('[data-action=request-fill]').click(short);
    });
    await receipt('fills.change_quantity', 'change the quantity', async () => { await go('#/fills/f-20'); await $('[data-action=open-quantity]').click(short); await $('[data-field=new-quantity]').fill('30'); await $('[data-action=save-quantity]').click(short); });
    await receipt('fills.change_store', 'move a fill', async () => { await go('#/fills/f-20'); await $('[data-action=open-store]').click(short); await $('[data-field=new-store]').selectOption({ index: 1 }); await $('[data-action=save-store]').click(short); });
    await receipt('renewals.create', 'ask for a renewal', async () => { await go('#/prescriptions/rx-14'); await $('[data-action=open-renewal]').click(short); await $('[data-action=send-renewal]').click(short); });
    await receipt('renewals.withdraw', 'withdraw a renewal', async () => { await go('#/prescriptions/rx-14'); await ask('withdraw-renewal'); });
    await receipt('plan_requests.withdraw', 'withdraw a plan request', async () => { await go('#/fills/f-16'); await ask('withdraw-plan'); });
    await receipt('fills.choose_cash.confirm', 'pay the cash price', async () => { await go('#/fills/f-16'); await preview('preview-cash', 'cash'); await $('[data-action=confirm-flow]').click(short); });
    await receipt('grants.change.confirm', 'give access', async () => {
      await k.openPerson('p-2');
      await $('[data-action=open-grant]').click(short);
      await $('[data-field=grantee]').selectOption('p-1');
      await $('[data-scope=pickup]').check();
      await preview('preview-grant', 'grant');
      await confirmFlow();
    });
    await receipt('grants.change.confirm', 'revoke access', async () => {
      await k.openPerson('p-2');
      const id = await page.evaluate(() => document.querySelector('[data-action=revoke][data-grant-id]')?.dataset.grantId);
      await $('[data-action=revoke][data-grant-id="' + id + '"]').click(short);
      await $('[data-flow=revoke]').waitFor(short);
      await t.settled();
      await confirmFlow();
    });
    await receipt('fills.cancel.confirm', 'cancel a fill', async () => { await go('#/fills/f-20'); await preview('preview-cancel', 'cancel'); await $('[data-action=confirm-flow]').click(short); });
    await step(problems, 'reviewed', async () => { await build('reviewed'); });
    await receipt('fills.wait', 'schedule the resubmission', async () => { await go('#/fills/f-20'); await ask('wait'); });
    await step(problems, 'reviewed again', async () => { await build('reviewed'); });
    await receipt('plan_requests.create', 'ask the plan', async () => { await go('#/fills/f-20'); await $('[data-action=open-plan]').click(short); await $('[data-action=send-plan-request]').click(short); });
    await step(problems, 'four', async () => { await build('four'); });
    await receipt('fills.set_collector', 'name a collector', async () => { await go('#/fills/f-17'); await $('[data-action=open-collector]').click(short); await $('[data-field=collector]').selectOption({ index: 1 }); await $('[data-action=save-collector]').click(short); });
    await receipt('fills.prepay.confirm', 'prepay', async () => { await go('#/fills/f-19'); await $('[data-action=open-prepay]').click(short); await $('[data-field=prepay-card]').selectOption('card-3'); await preview('preview-prepay', 'prepay'); await confirmFlow(); });
    const every = ['fills.request', 'fills.change_quantity', 'fills.change_store', 'fills.set_collector', 'renewals.create', 'renewals.withdraw', 'plan_requests.create', 'plan_requests.withdraw', 'fills.wait', 'fills.choose_cash.confirm', 'fills.cancel.confirm', 'fills.prepay.confirm', 'grants.change.confirm'];
    const missed = every.filter(x => !done.has(x));
    if (missed.length) problems.push('not checked: ' + missed.join(', '));
    check(said('frame-receipts: ' + at + ' each write from the page (fills.request, change_quantity, change_store, set_collector, wait, choose_cash, cancel and prepay; renewals.create and withdraw; plan_requests.create and withdraw; grants.change to give and to revoke access) leaves its own receipt on the page while the status line stays hidden', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'setup', async () => { await build('opening'); });
    await step(problems, 'pages', async () => {
      await nav('home');
      const seen = { hours: await shown('[data-action=hours]'), chips: await shown('[data-list=home] [data-goto]') };
      if (phone) await nav('fills'); else await go('#/fills');
      Object.assign(seen, { plan: await shown('[data-list=fills] [data-goto=plan]'), stores: await shown('[data-list=fills] [data-goto=stores]'), menu: (await shown('nav [data-section=plan]')) && (await shown('nav [data-section=stores]')) });
      if (phone ? !(seen.hours && seen.chips && seen.plan && seen.stores) : seen.hours || seen.chips || seen.plan || seen.stores || !seen.menu) problems.push(JSON.stringify(seen));
    });
    check(said(phone ? 'frame-phone-only: ' + at + ' Home’s “Hours” link and chips and the Fills page’s “Plan requests” and “Stores” pills show' : 'frame-phone-only: ' + at + ' Home’s “Hours” link and chips and the Fills page’s “Plan requests” and “Stores” pills are gone, and the top bar carries Plan requests and Stores', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'labels', async () => {
      await build('opening');
      const old = [];
      for (const [name, open] of [['Home', () => nav('home')], ['Prescriptions', () => nav('prescriptions')], ['the refill list', () => go('#/refill')]]) { await open(); if (/Request a refill/.test(await page.evaluate(() => document.querySelector('#app').innerText))) old.push(name); }
      await nav('home');
      const button = await page.evaluate(() => document.querySelector('[data-action=home-refill]')?.textContent.trim() || null);
      await nav('prescriptions');
      const id = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] .rx-card')].find(n => n.querySelector('[data-card-action=request]'))?.querySelector('[data-rx-id]').dataset.rxId);
      await $('[data-list=prescriptions] .rx-card:has([data-rx-id="' + id + '"]) [data-card-action=request]').click(short);
      await $('[data-form=request]').waitFor(short);
      const other = await page.evaluate(() => ({ open: [...document.querySelectorAll('[data-card-action=request], [data-action=open-request]')].map(n => n.textContent.trim()), send: document.querySelector('[data-action=request-fill]')?.textContent.trim() }));
      if (button !== 'Choose a prescription to refill' || old.length) problems.push('Home’s button says ' + JSON.stringify(button) + (old.length ? '; “Request a refill” on ' + old.join(', ') : ''));
      if (!other.open.length || other.open.some(x => x !== 'Request a fill') || other.send !== 'Request fill') problems.push('the other buttons say ' + JSON.stringify(other));
    });
    check(said('frame-refill-label: ' + at + ' Home’s large button says “Choose a prescription to refill” and no page says “Request a refill”, while “Request a fill” and “Request fill” stay', problems), problems.length === 0);
  }

  {
    const problems = [];
    const links = where => page.evaluate(where => [...document.querySelectorAll('[data-store-card], [data-store-preview]')].filter(n => n.checkVisibility()).map(card => {
      const n = [...card.querySelectorAll('a, button')].find(x => x.textContent.trim() === 'Store details' && x.checkVisibility()), id = card.dataset.storeCard || card.dataset.storePreview;
      if (!n) return { where, id, missing: true };
      const c = getComputedStyle(n);
      return { where, id, tag: n.tagName, href: n.getAttribute('href'), fill: c.backgroundColor, line: c.textDecorationLine, border: parseFloat(c.borderTopWidth) };
    }), where);
    await step(problems, 'cards', async () => {
      await build('opening');
      const seen = [];
      await nav('home'); seen.push(...await links('Home'));
      await go('#/fills'); seen.push(...await links('Fills'));
      await go('#/fills/f-20'); seen.push(...await links('a fill'));
      await nav('stores'); seen.push(...await links('Stores'));
      if (seen.length < 6) problems.push('only ' + seen.length + ' store cards');
      for (const x of seen) if (x.missing || x.tag !== 'A' || x.href !== '#/stores/' + x.id || x.fill !== 'rgba(0, 0, 0, 0)' || !x.line.includes('underline') || x.border) problems.push(x.where + ': ' + JSON.stringify(x));
      const { stores: all } = await stores(), id = all.slice(0, PAGE).pop().store_id;
      await $('[data-list=stores] [data-store-card="' + id + '"] a[href="#/stores/' + id + '"]').click(short);
      await page.waitForTimeout(200);
      await t.settled();
      const opened = await page.evaluate(() => ({ hash: location.hash, page: document.querySelector('article[data-store-page]')?.dataset.storePage || null }));
      if (opened.hash !== '#/stores/' + id || opened.page !== id) problems.push('“Store details” opens ' + JSON.stringify(opened));
      await page.goBack();
      await page.waitForTimeout(200);
      await t.settled();
      const back = await page.evaluate(() => location.hash);
      if (back !== '#/stores') problems.push('Back after “Store details” goes to ' + back);
    });
    check(said('frame-store-details-link: ' + at + ' “Store details” on every store card (Home, Fills, a fill’s page, the locator’s results and preview) is an underlined text link to the store’s own page, not a filled button, and opens it, with Back returning to the list', problems), problems.length === 0);
  }

  {
    const problems = [];
    const lists = () => page.evaluate(() => [...document.querySelectorAll('#app dl[data-week], #app [data-hours]')].filter(n => n.checkVisibility()).map(n => {
      const box = n.closest('[data-store-card], [data-store-preview], [data-store-page]'), id = box?.dataset.storeCard || box?.dataset.storePreview || box?.dataset.storePage || null;
      const before = x => !!(x.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
      const heads = box ? [...box.querySelectorAll('h2, h3, h4')].filter(h => h.checkVisibility() && before(h)) : [];
      const lunch = box ? [...box.querySelectorAll('[data-lunch]')].filter(x => x.checkVisibility()).map(x => x.textContent.trim()) : [];
      return { id, head: heads.length ? heads[heads.length - 1].textContent.trim() : null, lunch };
    }));
    const results = () => page.evaluate(() => [...document.querySelectorAll('[data-list=stores] [data-store-card]')].map(n => ({ id: n.dataset.storeCard, lunch: [...n.querySelectorAll('[data-lunch]')].filter(x => x.checkVisibility()).map(x => x.textContent.trim()) })));
    const old = () => page.evaluate(() => [...document.querySelectorAll('#app *')].filter(n => n.checkVisibility() && /opening hours/i.test([...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(''))).map(n => n.textContent.trim().slice(0, 60)));
    const look = async (where, all) => {
      const seen = await lists();
      if (phone && where === 'Stores' ? seen.length : !seen.length) problems.push(where + ': ' + seen.length + ' hours lists');
      for (const l of seen) {
        const s = all.find(x => x.store_id === l.id);
        if (!s) { problems.push(where + ': an hours list outside a store card'); continue; }
        if (l.head !== 'Pharmacy hours') problems.push(where + ', ' + s.store_id + ': the hours are headed ' + JSON.stringify(l.head));
        if (JSON.stringify(l.lunch) !== JSON.stringify([lunchOf(s)])) problems.push(where + ', ' + s.store_id + ': the lunch line is ' + JSON.stringify(l.lunch) + ', not “' + lunchOf(s) + '”');
      }
      for (const x of await old()) problems.push(where + ': “' + x + '” still says opening hours');
    };
    await step(problems, 'pages', async () => {
      await build('opening');
      const { stores: all } = await stores();
      if (all.some(s => !lunchOf(s))) problems.push('stores.list gives a store without a lunch closure: ' + JSON.stringify(all.filter(s => !lunchOf(s)).map(s => s.store_id)));
      await nav('home'); await look('Home', all);
      await go('#/fills'); await look('Fills', all);
      await go('#/fills/f-20'); await look('a fill', all);
      await nav('stores'); await look('Stores', all);
      if ((await results()).length !== Math.min(PAGE, all.length)) problems.push('Stores: not every result is there');
      for (const r of await results()) { const s = all.find(x => x.store_id === r.id); if (s && JSON.stringify(r.lunch) !== JSON.stringify([lunchOf(s)])) problems.push('Stores, the ' + r.id + ' result: the lunch line is ' + JSON.stringify(r.lunch)); }
      for (const s of sample(all)) { await go('#/stores/' + s.store_id); await look(s.store_id + '’s page', all); }
    });
    check(said('frame-pharmacy-hours: ' + at + ' every hours list (the store cards on Home, Fills and a fill’s page, ' + (phone ? '' : 'the locator’s preview ') + 'and a store’s page) is headed “Pharmacy hours” and carries the line “Pharmacy closes for lunch from 1:30 PM to 2:00 PM” from stores.list’s two spans a day, as does each locator result; no page still says “Opening hours”', problems), problems.length === 0);
  }

  {
    const problems = [];
    const tags = () => page.evaluate(() => {
      const tag = n => n?.querySelector('.tag')?.textContent.trim() || null;
      return { chip: document.querySelector('[data-store-chip]')?.getAttribute('aria-label') || '', cards: [...document.querySelectorAll('#app [data-store-card], #app [data-store-preview], #app [data-store-page]')].filter(n => n.checkVisibility()).map(n => ({ id: n.dataset.storeCard || n.dataset.storePreview || n.dataset.storePage, tag: tag(n), lunch: [...n.querySelectorAll('[data-lunch]')].filter(x => x.checkVisibility()).length })) };
    });
    const look = async (when, open) => {
      await advance(when);
      await t.refresh();
      const { stores: all } = await stores(), word = open ? 'Open now' : 'Closed now';
      if (all.some(s => s.open_now !== open)) problems.push(when + ': stores.list gives open_now ' + JSON.stringify(all.map(s => [s.store_id, s.open_now])));
      for (const [where, go2] of [['Home', () => nav('home')], ['Stores', () => nav('stores')], ...sample(all).map(s => [s.store_id + '’s page', () => go('#/stores/' + s.store_id)])]) {
        await go2();
        const seen = await tags();
        if (!seen.cards.length) problems.push(when + ', ' + where + ': no store shown');
        for (const c of seen.cards) {
          if (c.tag !== word) problems.push(when + ', ' + where + ', ' + c.id + ': the tag says ' + JSON.stringify(c.tag));
          if (!c.lunch) problems.push(when + ', ' + where + ', ' + c.id + ': no lunch line');
        }
        if (!phone && !seen.chip.endsWith(open ? ', open now' : ', closed now')) problems.push(when + ', ' + where + ': the store chip says “' + seen.chip + '”');
      }
    };
    await step(problems, 'lunch', async () => {
      await build('opening');
      await look('2026-11-18T13:29:00-05:00', true);
      await look('2026-11-18T13:45:00-05:00', false);
      await look('2026-11-18T14:00:00-05:00', true);
    });
    await step(problems, 'restore', async () => { await build('opening'); });
    check(said('frame-lunch-closed: ' + at + ' on Wednesday at 1:29 PM every store reads “Open now”; at 1:45 PM, inside the lunch closure, stores.list says closed and Home’s store card, ' + (phone ? '' : 'the store chip, ') + 'each locator result' + (phone ? '' : ', the preview') + ' and a store’s page read “Closed now” beside the lunch line; at 2:00 PM they read “Open now” again', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'services', async () => {
      await build('opening');
      const { stores: all } = await stores();
      if (all.some(s => !Array.isArray(s.services) || !s.services.length)) problems.push('stores.list gives a store without services');
      await nav('stores');
      const rows = await page.evaluate(() => [...document.querySelectorAll('[data-list=stores] [data-store-card]')].map(n => ({ id: n.dataset.storeCard, more: n.querySelector('[data-more-services]')?.textContent.trim() || null, list: n.querySelector('ul[data-services]')?.checkVisibility() ? [...n.querySelectorAll('[data-services] li')].map(li => ({ text: li.textContent.trim(), mark: !!li.querySelector('svg') })) : null })));
      for (const s of all.slice(0, PAGE)) {
        const c = rows.find(x => x.id === s.store_id);
        if (!c || !c.list) { problems.push('Stores, ' + s.store_id + ': no services'); continue; }
        if (JSON.stringify(c.list.map(x => x.text)) !== JSON.stringify(lead(s)) || c.list.some(x => !x.mark) || c.more !== (s.services.length > 2 ? '+' + (s.services.length - 2) + ' more' : null)) problems.push('Stores, ' + s.store_id + ': the services are ' + JSON.stringify([c.list.map(x => x.text), c.more]));
      }
      for (const s of sample(all)) {
        await go('#/stores/' + s.store_id);
        const seen = await page.evaluate(() => {
          const a = document.querySelector('article[data-store-page]'), list = a?.querySelector('[data-store-top] ul[data-service-list]');
          const head = list ? [...a.querySelectorAll('h3')].filter(h => h.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.textContent.trim() : null;
          return list && list.checkVisibility() ? { head, rows: [...list.querySelectorAll('li')].map(li => ({ text: li.textContent.trim(), mark: !!li.querySelector('svg'), compact: li.getBoundingClientRect().height <= 30 })) } : null;
        });
        if (!seen) { problems.push(s.store_id + '’s page: no list of services in the store card'); continue; }
        if (seen.head !== 'In-store services') problems.push(s.store_id + '’s page: the services are headed ' + JSON.stringify(seen.head));
        if (JSON.stringify(seen.rows.map(x => x.text)) !== JSON.stringify(s.services) || seen.rows.some(x => !x.mark || !x.compact)) problems.push(s.store_id + '’s page: the services are ' + JSON.stringify(seen.rows));
      }
    });
    check(said('frame-services: ' + at + ' each locator result shows the first two services stores.list gives that store, each with a check mark, and “+N more” for the others, and a store’s page shows them all, in its order, as one compact checklist under “In-store services” in the store card; nothing else is listed', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'Home', async () => {
      await build('opening');
      await nav('home');
      const b = await boxes(), seen = await page.evaluate(() => {
        const nav = document.querySelector('nav').getBoundingClientRect(), last = Math.max(...[...document.querySelectorAll('nav button')].filter(n => n.checkVisibility()).map(n => n.getBoundingClientRect().right));
        const first = [...document.querySelectorAll('.workspace *')].filter(n => n.checkVisibility() && n.getBoundingClientRect().height > 0).map(n => n.getBoundingClientRect().top + scrollY);
        return { last, first: first.length ? Math.min(...first) : null, navBottom: nav.bottom + scrollY };
      });
      if (!b.refresh || !b.nav) { problems.push('no Refresh or section links'); return; }
      if (phone) {
        if (b.refresh.bottom > b.search.top + 1 || b.crumbs) problems.push('Home on a phone: Refresh left the header’s top row');
        return;
      }
      if (b.crumbs) problems.push('Home shows a breadcrumb');
      if (!(b.refresh.top >= b.nav.top - 1 && b.refresh.bottom <= b.nav.bottom + 1)) problems.push('Refresh is not in the section-links row (Refresh ' + Math.round(b.refresh.top) + '–' + Math.round(b.refresh.bottom) + ', links ' + Math.round(b.nav.top) + '–' + Math.round(b.nav.bottom) + ')');
      if (Math.abs(b.refresh.right - b.foot.right) > 2 || b.refresh.left <= seen.last) problems.push('Refresh is not at the right end of the section-links row, after the last link');
      if (seen.first === null || seen.first - seen.navBottom > 48) problems.push('an empty band of ' + Math.round((seen.first ?? 0) - seen.navBottom) + ' px between the section links and the page');
      await go('#/fills');
      const f = await boxes();
      if (!f.crumbs || !(f.refresh.top < f.crumbs.bottom && f.refresh.bottom > f.crumbs.top)) problems.push('Fills: Refresh left the breadcrumb row');
    });
    check(said(phone ? 'frame-home-refresh: ' + at + ' Home keeps Refresh in the header’s top row with no breadcrumb' : 'frame-home-refresh: ' + at + ' on Home, which has no breadcrumb, Refresh sits at the right end of the section-links row and the page starts right under that row with no empty band; on Fills it stays in the breadcrumb row', problems), problems.length === 0);
  }

  await build('opening');
}

module.exports = { frame };
