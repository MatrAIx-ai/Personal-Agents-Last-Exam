'use strict';

const BACK = '[data-back]:visible, [data-crumbs] [data-crumb]:not([data-crumb=home]):visible';
const SHAPE = /^#\/(?:[a-z-]+(?:\/[A-Za-z0-9][A-Za-z0-9_.:-]*)?)?(?:\?person=[A-Za-z0-9][A-Za-z0-9_.:-]*)?$/;
const ELENA = { grant_id: 'g-90', patient_id: 'p-4', grantor_id: 'p-4', grantee_id: 'p-2', scope: 'view', fill_id: null, expires_at: null };
const SIG = () => {
  const d = document.querySelector('.detail'), b = document.body, a = d && d.querySelector('article[data-fill], article[data-rx], article[data-person], article[data-store-page]'), f = document.activeElement, status = document.getElementById('status');
  return {
    hash: location.hash, search: location.search, section: b.dataset.section || '', page: b.dataset.page || '',
    record: a ? a.dataset.fill || a.dataset.rx || a.dataset.person || a.dataset.storePage : '', miss: d?.querySelector('[data-miss]')?.dataset.miss || '',
    only: !!document.querySelector('[data-requestable]'), heading: d?.querySelector('h2')?.textContent || '',
    who: document.querySelector('[data-field=person-filter], [data-field=rx-person-filter]')?.value || '',
    cards: [...document.querySelectorAll('#records [data-fill-id], #records [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.fillId || n.dataset.rxId).join(','),
    focus: !f || f === document.body ? 'body' : f.matches('.section-title') ? 'title' : f.matches('.detail h2') ? 'heading' : f.dataset.fillId || f.dataset.rxId || f.dataset.storeId ? 'row:' + (f.dataset.fillId || f.dataset.rxId || f.dataset.storeId) : f.tagName.toLowerCase(),
    busy: document.querySelector('#app')?.getAttribute('aria-busy') !== 'false' || !(status?.textContent === 'All changes saved' || status?.dataset.error === 'true') || [...document.images].some(i => !i.complete),
    text: document.querySelector('#app')?.innerText || '', html: d?.outerHTML || ''
  };
};
const KEYS = ['hash', 'section', 'page', 'record', 'miss', 'only', 'heading', 'who'];
const same = (a, b) => KEYS.every(k => a[k] === b[k]);
const show = s => KEYS.map(k => k + '=' + JSON.stringify(s[k])).join(' ');

async function routes(t) {
  const { page, check, host } = t;
  const $ = selector => page.locator(selector);
  const sig = (p = page) => p.evaluate(SIG);
  const until = async (want, p = page, ms = 6000) => {
    const end = Date.now() + ms;
    let s;
    do {
      s = await sig(p).catch(() => null);
      if (s && !s.busy && Object.entries(want).every(([k, v]) => s[k] === v)) return s;
      await p.waitForTimeout(100);
    } while (Date.now() < end);
    return s || await sig(p);
  };
  const nav = async id => { await $('nav [data-section=' + id + ']').click(); await t.settled(); };
  const reload = async (p = page) => { await p.reload(); await p.locator('#app[aria-busy=false]').waitFor({ timeout: 15000 }); };
  const away = p => !p.url().startsWith(host.url);
  const watch = p => {
    const seen = { errors: [], calls: [], sessions: 0, loads: 0 };
    p.on('load', () => { seen.loads++; });
    p.on('request', r => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/session') seen.sessions++; });
    p.on('pageerror', e => seen.errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') seen.errors.push(m.text() + ' ' + (m.location()?.url || '')); });
    p.on('requestfailed', r => seen.errors.push('failed ' + r.url()));
    p.on('response', r => { if (r.status() >= 400) seen.errors.push(r.status() + ' ' + r.url()); });
    p.on('request', r => { if (r.url().endsWith('/api/call')) seen.calls.push(r.postData() || ''); });
    return seen;
  };
  const tab = async url => { const p = await page.context().newPage(), seen = watch(p); await p.goto(url); await p.locator('#app[aria-busy=false]').waitFor(); return { p, seen }; };
  const own = watch(page), calls = own.calls, elsewhere = [];

  await t.open('[data-fill-id]');
  await t.settled();

  {
    const problems = [], walk = [], newTabErrors = [];
    const steps = [
      ['Home', null, { hash: '#/', section: 'home', page: 'list' }],
      ['Prescriptions', () => nav('prescriptions'), { hash: '#/prescriptions', section: 'prescriptions', page: 'list' }],
      ['one prescription', () => $('#records [data-rx-id="rx-6"]').first().click(), { hash: '#/prescriptions/rx-6', record: 'rx-6', page: 'record' }],
      ['the page’s own way back', () => $(BACK).click(), { hash: '#/prescriptions', page: 'list' }],
      ['Fills', () => nav('fills'), { hash: '#/fills', section: 'fills', page: 'list' }],
      ['one fill', () => $('#records [data-fill-id="f-20"]').first().click(), { hash: '#/fills/f-20', record: 'f-20', page: 'record' }],
      ['Household', () => nav('household'), { hash: '#/household', section: 'household', record: 'p-2' }],
      ['one person', () => $('#records [data-person-id="p-1"]').click(), { hash: '#/household/p-1', record: 'p-1' }],
      ['Fills again', () => nav('fills'), { hash: '#/fills', section: 'fills', page: 'list' }],
      ['Plan requests', () => $('[data-goto=plan]:visible, nav [data-section=plan]:visible').first().click(), { hash: '#/plan-requests', section: 'plan', page: 'list' }],
      ['one plan request', () => $('#records [data-plan-id="pr-12"]').click(), { hash: '#/plan-requests/f-16', section: 'plan', record: 'f-16', page: 'record' }],
      ['Account', () => nav('account'), { hash: '#/account', section: 'account' }],
      ['Stores', () => $('[data-list=account] [data-goto=stores]').click(), { hash: '#/stores', section: 'stores', page: 'list' }],
      ['one store', () => $('#records [data-store-id="st-2"]').first().click(), { hash: '#/stores/st-2', section: 'stores', record: 'st-2', page: 'record' }],
      ['the store page’s own way back', () => $(BACK).click(), { hash: '#/stores', page: 'list' }],
      ['Home again', () => nav('home'), { hash: '#/', section: 'home' }],
      ['the prescriptions that can be requested', () => $('[data-action=home-refill]').click(), { hash: '#/refill', section: 'prescriptions', only: true }],
      ['all prescriptions', () => $('[data-action=all-prescriptions]').click(), { hash: '#/prescriptions', section: 'prescriptions', only: false }]
    ];
    for (const [label, act, want] of steps) {
      if (problems.length >= 6) break;
      if (act) await act().catch(e => problems.push(label + ': ' + e.message.split('\n')[0]));
      const s = await until(want);
      if (!Object.entries(want).every(([k, v]) => s[k] === v)) problems.push(label + ' by its control: wanted ' + JSON.stringify(want) + ', got ' + show(s));
      if (!SHAPE.test(s.hash) || /access|token/i.test(s.hash)) problems.push(label + ': the address ' + JSON.stringify(s.hash) + ' is not a route');
      walk.push({ label, ...s });
      await reload().catch(e => problems.push(label + ' reload: ' + e.message.split('\n')[0]));
      const r = await until({ hash: s.hash, record: s.record, miss: s.miss });
      if (!same(r, s)) problems.push(label + ' after a reload: ' + show(r) + ' instead of ' + show(s));
    }
    const rule = (from, to) => to.page === 'record' || (to.section === 'household' && from.section === 'household') || (to.section === 'household' && to.hash !== '#/household') ? 'heading' : from.page === 'record' && from.section === to.section && !to.only ? 'row:' + from.record : 'title';
    for (let i = walk.length - 1; i > 0 && problems.length < 6; i--) {
      await page.goBack().catch(e => problems.push('Back to ' + walk[i - 1].label + ': ' + e.message.split('\n')[0]));
      if (away(page)) { problems.push('Back left the App'); await page.goForward(); break; }
      const want = walk[i - 1], s = await until({ hash: want.hash, record: want.record, miss: want.miss, focus: rule(walk[i], want) });
      if (!same(s, want)) problems.push('Back to ' + want.label + ': ' + show(s));
      if (s.focus !== rule(walk[i], want)) problems.push('Back to ' + want.label + ': focus on ' + s.focus + ', not ' + rule(walk[i], want));
    }
    for (let i = 1; i < walk.length && problems.length < 6; i++) {
      await page.goForward().catch(e => problems.push('Forward to ' + walk[i].label + ': ' + e.message.split('\n')[0]));
      const want = walk[i], s = await until({ hash: want.hash, record: want.record, miss: want.miss, focus: rule(walk[i - 1], want) });
      if (!same(s, want)) problems.push('Forward to ' + want.label + ': ' + show(s));
      if (s.focus !== rule(walk[i - 1], want)) problems.push('Forward to ' + want.label + ': focus on ' + s.focus + ', not ' + rule(walk[i - 1], want));
    }
    const unique = [...new Map(walk.map(s => [s.hash + '|' + s.record, s])).values()];
    for (const want of unique.filter(() => problems.length < 6)) {
      const { p, seen } = await tab(host.url + '/' + want.hash);
      const s = await until({ hash: want.hash, record: want.record, miss: want.miss }, p);
      if (!same(s, want)) problems.push('A direct visit to ' + want.hash + ': ' + show(s));
      newTabErrors.push(...seen.errors);
      elsewhere.push(...seen.errors);
      await p.close();
    }
    {
      const { p, seen } = await tab(host.url + '/?via=link#/fills');
      await until({ hash: '#/fills' }, p);
      await p.locator('#records [data-fill-id="f-20"]').first().click().catch(() => {});
      const s = await until({ hash: '#/fills/f-20', record: 'f-20' }, p);
      await reload(p).catch(() => {});
      const r = await until({ hash: '#/fills/f-20', record: 'f-20' }, p);
      if (s.search !== '?via=link' || r.search !== '?via=link' || r.record !== 'f-20') problems.push('The query string of the link is not kept: ' + s.search + ' then ' + r.search);
      newTabErrors.push(...seen.errors);
      elsewhere.push(...seen.errors);
      await p.close();
    }
    {
      const before = await page.evaluate(() => history.length);
      await page.evaluate(() => { location.hash = '#/nonsense/x'; });
      const s = await until({ hash: '#/' }), after = await page.evaluate(() => history.length);
      if (s.hash !== '#/' || after !== before + 1) problems.push('An unknown address typed in the page: ' + show(s) + ', ' + (after - before) + ' new history entries instead of one');
    }
    if (new Set(unique.map(s => s.hash)).size < 11) problems.push('Only ' + new Set(unique.map(s => s.hash)).size + ' different routes');
    if (newTabErrors.length) problems.push('Errors in the directly visited pages: ' + newTabErrors.slice(0, 3).join(' | '));
    check('route-every-page: every page and record reached by the page’s own controls has its own address (Home, Prescriptions, a prescription, Fills, a fill, Household, a person, Plan requests, a plan request, Account, Stores, a store, the prescriptions that can be requested); reload, Back, Forward and a direct visit of each return the same page and record, focus goes where the same navigation sends it, the link’s query string is kept, the page’s own corrections of an address replace it, and no address holds anything but a page, a record ID and a person filter' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }

  {
    const problems = [], newTabErrors = [];
    const pick = async (field, value) => { await $('[data-field=' + field + ']').selectOption(value); await t.settled(); };
    const entries = () => page.evaluate(() => history.length);
    const fills = (await t.agent('fills.list')).fills, rxs = (await t.agent('rx.list')).prescriptions;
    const whose = id => fills.find(f => f.fill_id === id)?.patient_id || rxs.find(r => r.rx_id === id)?.patient_id;
    const steady = async (label, want, p = page) => {
      const s = await until({ hash: want.hash, who: want.who, cards: want.cards }, p);
      if (s.hash !== want.hash || s.who !== want.who || s.cards !== want.cards) problems.push(label + ': ' + show(s) + ' cards=' + s.cards);
      return s;
    };
    for (const [section, field, who, hash] of [['fills', 'person-filter', 'p-3', '#/fills?person=p-3'], ['prescriptions', 'rx-person-filter', 'p-1', '#/prescriptions?person=p-1']]) {
      await nav(section);
      let n = await entries();
      await pick(field, who);
      const want = await until({ hash, who });
      if (want.hash !== hash || want.who !== who) problems.push('Choosing ' + who + ' on ' + section + ': ' + show(want));
      if (await entries() !== n) problems.push('Choosing ' + who + ' on ' + section + ' added a history entry instead of replacing it');
      const ids = want.cards ? want.cards.split(',') : [];
      if (!ids.length || ids.some(id => whose(id) !== who)) problems.push('The ' + section + ' cards for ' + who + ' are ' + want.cards);
      await reload().catch(e => problems.push('reload: ' + e.message.split('\n')[0]));
      await steady(section + ' with the filter after a reload', want);
      const { p, seen } = await tab(host.url + '/' + hash);
      await steady(section + ' with the filter visited directly', want, p);
      newTabErrors.push(...seen.errors);
      elsewhere.push(...seen.errors);
      await p.close();
      await $('#records [data-' + (section === 'fills' ? 'fill' : 'rx') + '-id="' + ids[0] + '"]').first().click().catch(e => problems.push(section + ' card: ' + e.message.split('\n')[0]));
      await until({ record: ids[0] });
      await page.goBack();
      await steady(section + ' with the filter after Back', want);
      await page.goForward();
      await until({ record: ids[0] });
      await page.goBack();
      await steady(section + ' with the filter after Forward and Back', want);
      n = await entries();
      await pick(field, '');
      const all = await until({ hash: '#/' + section, who: '' });
      if (all.hash !== '#/' + section || await entries() !== n) problems.push('Choosing everyone again on ' + section + ': ' + show(all) + ', ' + ((await entries()) - n) + ' new history entries');
    }
    {
      const { p, seen } = await tab(host.url + '/#/refill?person=p-2');
      const s = await until({ hash: '#/refill?person=p-2', only: true, who: 'p-2' }, p);
      if (s.hash !== '#/refill?person=p-2' || !s.only || s.who !== 'p-2' || !s.cards || s.cards.split(',').some(id => whose(id) !== 'p-2')) problems.push('The prescriptions that can be requested, for Alex, visited directly: ' + show(s) + ' cards=' + s.cards);
      newTabErrors.push(...seen.errors);
      elsewhere.push(...seen.errors);
      await p.close();
    }
    await page.evaluate(() => { location.hash = '#/fills?person=p-4'; });
    const hidden = await until({ hash: '#/fills', who: '' });
    if (hidden.hash !== '#/fills' || hidden.who !== '' || /Elena|Ortiz/.test(hidden.text)) problems.push('A filter for someone not visible: ' + show(hidden));
    if (newTabErrors.length) problems.push('Errors in the directly visited pages: ' + newTabErrors.slice(0, 3).join(' | '));
    check('route-filter: the person menus on Fills and Prescriptions are part of the address; choosing a person replaces the history entry instead of adding one, and a reload, a direct visit, Back and Forward return the same filter and cards; a filter for someone this account can’t see falls back to everyone' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }

  {
    const problems = [], secret = new URLSearchParams(new URL(host.accessUrl).hash.slice(1)).get('access');
    const hide = text => String(text).split(secret).join('<token>');
    const context = await page.context().browser().newContext({ viewport: page.viewportSize(), timezoneId: t.report.browser_timezone, locale: 'en-US' });
    const p = await context.newPage(), seen = watch(p);
    const parts = [];
    for (let i = 0; i + 12 <= secret.length; i += 6) parts.push(secret.slice(i, i + 12));
    const leaks = async (where, q = p) => { const all = await q.evaluate(() => location.href + JSON.stringify(history.state) + document.documentElement.outerHTML + document.title + JSON.stringify([sessionStorage, localStorage])); if (parts.some(x => all.includes(x))) problems.push(where + ': the address, history state, page or browser storage holds part of the token'); };
    try {
      await p.goto(host.accessUrl);
      await p.locator('#app[aria-busy=false]').waitFor({ timeout: 15000 });
      let s = await until({ hash: '#/' }, p);
      if (s.hash !== '#/' || s.section !== 'home') problems.push('After a fresh access link: ' + hide(show(s)));
      await leaks('After a fresh access link');
      await p.evaluate(() => { location.hash = '#/fills/f-20'; });
      s = await until({ hash: '#/fills/f-20', record: 'f-20' }, p);
      if (s.record !== 'f-20') problems.push('A route typed after the access link: ' + hide(show(s)));
      await p.locator('nav [data-section=prescriptions]').click();
      s = await until({ hash: '#/prescriptions', section: 'prescriptions' }, p);
      await p.locator('#records [data-rx-id="rx-6"]').first().click().catch(e => problems.push('rx-6: ' + e.message.split('\n')[0]));
      s = await until({ hash: '#/prescriptions/rx-6', record: 'rx-6' }, p);
      if (s.record !== 'rx-6') problems.push('A route by the page’s controls after the access link: ' + hide(show(s)));
      for (const want of ['#/prescriptions', '#/fills/f-20', '#/']) {
        await p.goBack().catch(() => {});
        s = await until({ hash: want }, p);
        if (s.hash !== want) problems.push('Back after the access link: ' + hide(JSON.stringify(s.hash)) + ' instead of ' + want);
      }
      await p.goForward().catch(() => {});
      s = await until({ hash: '#/fills/f-20', record: 'f-20' }, p);
      await p.evaluate(() => { window.beforeAccess = true; });
      const sessions = seen.sessions, loads = seen.loads;
      await p.goto(host.accessUrl).catch(() => {});
      const reloaded = await p.waitForFunction(() => !window.beforeAccess && document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, { timeout: 15000 }).then(() => true, () => false);
      s = await until({}, p);
      await p.waitForTimeout(500);
      if (!reloaded) problems.push('A new access link in the open page did not reload it');
      if (seen.sessions !== sessions + 1 || seen.loads !== loads + 1) problems.push('A new access link in the open page: ' + (seen.sessions - sessions) + ' session exchanges and ' + (seen.loads - loads) + ' page loads, not one each');
      if (!SHAPE.test(s.hash) || s.busy) problems.push('After a new access link in the open page: ' + hide(show(s)));
      await leaks('After a new access link in the open page');
      await p.locator('nav [data-section=household]').click();
      s = await until({ hash: '#/household', section: 'household' }, p);
      if (s.hash !== '#/household') problems.push('The page does not work after the new access link: ' + hide(show(s)));
      await leaks('After using the page again');
      const q = await context.newPage(), more = watch(q);
      await q.goto(host.url + '/#/fills/f-17&access=' + secret);
      await q.locator('#app[aria-busy=false]').waitFor({ timeout: 15000 });
      s = await until({}, q);
      if (s.busy || !SHAPE.test(s.hash) || s.record || s.miss) problems.push('A link with a route and the token: ' + hide(show(s)));
      await leaks('A link with a route and the token', q);
      await q.locator('nav [data-section=fills]').click();
      await until({ hash: '#/fills' }, q);
      await q.locator('#records [data-fill-id="f-20"]').first().click().catch(e => problems.push('f-20 after that link: ' + e.message.split('\n')[0]));
      await until({ hash: '#/fills/f-20', record: 'f-20' }, q);
      for (let i = 0; i < 2; i++) { await q.goBack().catch(() => {}); await until({}, q); await leaks('A link with a route and the token, after Back', q); }
      await reload(q).catch(e => problems.push('reload: ' + e.message.split('\n')[0]));
      await until({}, q);
      await leaks('A link with a route and the token, after a reload', q);
      await q.goBack().catch(() => {});
      if (q.url().startsWith(host.url)) problems.push('Back from the first page after an access link stays in Mendwell (' + hide(q.url()) + '), so the page added an entry of its own');
      seen.errors.push(...more.errors);
      if (seen.errors.length) problems.push('Errors: ' + hide(seen.errors.slice(0, 3).join(' | ')));
      elsewhere.push(...seen.errors);
    } finally { await context.close().catch(() => {}); }
    check('route-access-link: after a fresh access link the page starts at Home with the token gone, a route typed or reached by the page’s controls then works and Back stays within Mendwell; a new access link opened in a tab already on a route reloads the page once, so the shared client exchanges it; a link with both a route and the token is not read as a route and the page adds no history entry of its own after it; and no part of the token is kept in the address, history state, the page or browser storage, also after Back and a reload' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }

  {
    const problems = [], newTabErrors = [];
    const look = async (where, kind, words, id, since, p = page, asked = calls) => {
      const s = await until({ miss: kind }, p);
      if (s.miss !== kind || s.record) problems.push(where + ': ' + show(s));
      if (!/not available/.test(s.heading)) problems.push(where + ': the heading is “' + s.heading + '”');
      for (const w of [...words, id]) if ((s.text + s.html).toLowerCase().includes(w.toLowerCase())) problems.push(where + ': the page shows “' + w + '”');
      if (kind === 'person' ? !(await p.locator('[data-list=people]').isVisible()) : !(await p.locator(BACK).isVisible())) problems.push(where + ': no way back');
      if (asked.slice(since).some(c => c.includes('"' + id + '"'))) problems.push(where + ': the page asked Mendwell about ' + id);
    };
    const cases = [['#/fills/f-999', 'fill', [], 'f-999'], ['#/fills/f-18', 'fill', ['warfarin', 'Elena', 'Ortiz'], 'f-18'], ['#/prescriptions/rx-2', 'prescription', ['warfarin', 'Elena', 'Ortiz'], 'rx-2'], ['#/plan-requests/f-17', 'plan request', ['omeprazole', 'Sam Rivera'], 'f-17'], ['#/household/p-4', 'person', ['Elena', 'Ortiz'], 'p-4'], ['#/stores/st-99', 'store', [], 'st-99']];
    for (const [hash, kind, words, id] of cases) {
      if (problems.length >= 6) break;
      await nav('home');
      let since = calls.length;
      await page.evaluate(h => { location.hash = h; }, hash);
      await look(hash + ' opened in the page', kind, words, id, since);
      since = calls.length;
      await reload().catch(e => problems.push('reload: ' + e.message.split('\n')[0]));
      await look(hash + ' after a reload', kind, words, id, since);
      const { p, seen } = await tab(host.url + '/' + hash);
      await look(hash + ' visited directly', kind, words, id, 0, p, seen.calls);
      newTabErrors.push(...seen.errors);
      elsewhere.push(...seen.errors);
      await p.close();
      since = calls.length;
      await nav('home');
      await page.goBack();
      if (away(page)) { problems.push('Back left the App'); await page.goForward(); }
      await look(hash + ' after Back', kind, words, id, since);
      if (kind === 'fill' || kind === 'store') {
        const list = kind === 'fill' ? '#/fills' : '#/stores';
        await $(BACK).click().catch(() => {});
        const s = await until({ hash: list, page: 'list' });
        if (s.hash !== list || s.page !== 'list') problems.push(hash + ': the way back does not open ' + list + ': ' + show(s));
      }
    }
    if (problems.length < 6) {
      await t.event('grant.changed', { ...ELENA, status: 'active' });
      await t.refresh();
      await nav('fills');
      await $('#records [data-fill-id="f-18"]').first().click().catch(e => problems.push('f-18 with access: ' + e.message.split('\n')[0]));
      const open = await until({ hash: '#/fills/f-18', record: 'f-18' });
      if (open.record !== 'f-18' || !open.text.includes('Warfarin')) problems.push('With view access, f-18 does not open: ' + show(open));
      await nav('home');
      await t.event('grant.changed', { ...ELENA, status: 'revoked' });
      await t.refresh();
      let since = calls.length;
      await page.goBack();
      if (away(page)) { problems.push('Back left the App'); await page.goForward(); }
      await look('f-18 after its access ended, by Back', 'fill', ['warfarin', 'Elena', 'Ortiz'], 'f-18', since);
      await page.goForward();
      await until({ hash: '#/', section: 'home' });
      since = calls.length;
      await page.goBack();
      if (away(page)) { problems.push('Back left the App'); await page.goForward(); }
      await look('f-18 after its access ended, by Back again', 'fill', ['warfarin', 'Elena', 'Ortiz'], 'f-18', since);
      since = calls.length;
      await reload().catch(e => problems.push('reload: ' + e.message.split('\n')[0]));
      await look('f-18 after its access ended, after a reload', 'fill', ['warfarin', 'Elena', 'Ortiz'], 'f-18', since);
      await t.event('grant.changed', { ...ELENA, grant_id: 'g-91', status: 'active' });
      await t.refresh();
      await nav('fills');
      await $('#records [data-fill-id="f-18"]').first().click().catch(e => problems.push('f-18 with access again: ' + e.message.split('\n')[0]));
      await until({ hash: '#/fills/f-18', record: 'f-18' });
      await t.event('grant.changed', { ...ELENA, grant_id: 'g-91', status: 'revoked' });
      await t.refresh();
      for (const [where, move] of [['on the page', null], ['after Back', () => page.goBack()], ['after Forward', () => page.goForward()]]) {
        if (move) await move();
        const s = await until({});
        if (s.record === 'f-18' || ['warfarin', 'elena', 'ortiz'].some(w => s.text.toLowerCase().includes(w))) problems.push('f-18 whose access ended while it was open, ' + where + ': ' + show(s));
      }
    }
    if (newTabErrors.length) problems.push('Errors in the directly visited pages: ' + newTabErrors.slice(0, 3).join(' | '));
    check('route-hidden-record: an address of a fill, prescription, plan request, person or store that doesn’t exist, isn’t visible to this account or whose access ended shows “… not available” with a way back and nothing of the record, opened in the page, after a reload, by a direct visit and after Back, without asking Mendwell about it' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }

  {
    const problems = [];
    const P = 'mendwell-pharmacy.';
    await nav('home');
    await nav('fills');
    await $('#records [data-fill-id="f-20"]').first().click();
    await until({ hash: '#/fills/f-20', record: 'f-20' });
    let held = await t.holdReply(b => b.name === P + 'fills.list');
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await held.arrived;
    await page.goBack();
    await page.waitForTimeout(400);
    await held.release();
    let s = await until({ hash: '#/fills', page: 'list', focus: 'row:f-20' });
    await t.release();
    if (s.hash !== '#/fills' || s.page !== 'list' || s.focus !== 'row:f-20') problems.push('Back pressed during a Refresh: ' + show(s) + ' focus ' + s.focus);
    for (const [move, want] of [['Back', { hash: '#/', section: 'home' }], ['Forward', { hash: '#/fills', page: 'list' }], ['Forward', { hash: '#/fills/f-20', record: 'f-20' }]]) {
      await (move === 'Back' ? page.goBack() : page.goForward());
      s = await until(want);
      if (!Object.entries(want).every(([k, v]) => s[k] === v)) problems.push(move + ' after the Refresh: ' + show(s));
    }
    await nav('household');
    await until({ hash: '#/household' });
    await page.goBack();
    await until({ hash: '#/fills/f-20', record: 'f-20' });
    held = await t.holdReply(b => b.name === P + 'fills.list');
    await $('[data-action=open-store]').click();
    const store = await $('[data-field=new-store] option').evaluateAll(o => (o.find(x => / in stock/.test(x.textContent)) || o.find(x => x.value))?.value);
    await $('[data-field=new-store]').selectOption(store);
    await $('[data-action=save-store]').click();
    await held.arrived;
    await page.goForward();
    await page.waitForTimeout(400);
    await held.release();
    s = await until({ hash: '#/household', section: 'household' });
    await t.release();
    if (s.hash !== '#/household' || s.section !== 'household') problems.push('Forward pressed during the wait after a change: ' + show(s));
    await page.goBack();
    s = await until({ hash: '#/fills/f-20', record: 'f-20' });
    if (s.record !== 'f-20') problems.push('Back after that: ' + show(s));
    const moved = (await t.agent('fills.get', { fill_id: 'f-20' })).fill.store_id;
    if (moved !== store) problems.push('The store change was not made (' + moved + ')');
    check('route-busy: Back pressed while a Refresh is answered and Forward pressed while the page waits after a change are applied once the page is free, and the history entries they left and reached stay in place' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }

  {
    const problems = [];
    await nav('home');
    const icon = await page.evaluate(async () => {
      const links = [...document.querySelectorAll('link[rel~="icon"]')], out = { count: links.length };
      if (links.length !== 1) return out;
      const url = new URL(links[0].href), r = await fetch(url);
      const img = new Image();
      img.src = url.href;
      return { ...out, path: url.pathname, own: url.origin === location.origin, status: r.status, type: r.headers.get('content-type') || '', shown: await img.decode().then(() => img.naturalWidth > 0, () => false) };
    });
    if (icon.count !== 1) problems.push('the page has ' + icon.count + ' icon links');
    else if (!icon.own || icon.status !== 200 || !/^image\//.test(icon.type) || !icon.shown || icon.path === '/favicon.ico') problems.push('the icon ' + icon.path + ' answers ' + icon.status + ' ' + icon.type + (icon.shown ? '' : ' and does not load as an image'));
    const failed = [...own.errors, ...elsewhere];
    if (failed.length) problems.push(failed.length + ' failed requests or console errors in the routes run: ' + [...new Set(failed)].slice(0, 3).join(' | '));
    check('route-icon-console: the page links exactly one icon, which the Host serves from its own origin with status 200 as an image and which loads under the page’s CSP, and no request failed and no console error appeared in the routes run, in this tab or in the directly visited ones' + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : ''), problems.length === 0);
  }
}

module.exports = { routes };
