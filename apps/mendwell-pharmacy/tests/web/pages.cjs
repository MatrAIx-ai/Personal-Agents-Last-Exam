'use strict';
const { hostReply } = require('./harness.cjs');

const P = 'mendwell-pharmacy.';
const SECTIONS = [['home', 'Home'], ['prescriptions', 'Prescriptions'], ['fills', 'Fills'], ['household', 'Household'], ['plan', 'Plan requests'], ['stores', 'Stores'], ['account', 'Account']];
const ELENA = { patient_id: 'p-4', grantor_id: 'p-4', grantee_id: 'p-2', scope: 'refill', fill_id: null, expires_at: null };

async function pages(t) {
  const { page, check } = t;
  const size = page.viewportSize(), phone = size.width <= 760;
  const $ = selector => page.locator(selector);
  const count = selector => $(selector).count();
  const nav = async id => {
    const tab = $('nav [data-section=' + id + ']');
    if (await tab.isVisible()) await tab.click();
    else { await $('nav [data-section=fills]').click(); await t.settled(); await $('[data-goto=' + id + ']').click(); }
    await t.settled();
  };
  const row = id => $('#records [data-fill-id="' + id + '"]');
  const openFill = async id => { await nav('fills'); await row(id).click(); await $('article[data-fill="' + id + '"]').waitFor(); await t.settled(); };
  const openRx = async id => { await nav('prescriptions'); await $('#records [data-rx-id="' + id + '"]').click(); await $('article[data-rx="' + id + '"]').waitFor(); await t.settled(); };
  const back = async () => { await $('[data-back]:visible, [data-crumbs] [data-crumb]:not([data-crumb=home]):visible').click(); await t.settled(); };
  const form = async (name, field, value) => { if (!(await count('[data-form=' + name + ']'))) await $('[data-action=open-' + name + ']').click(); await $('[data-field=' + field + ']').selectOption(value); };
  const version = () => t.version();
  const stored = async id => (await t.data()).fills.find(f => f.fill_id === id);
  const pause = () => page.waitForTimeout(250);
  const clear = selector => page.evaluate(s => {
    const n = document.querySelector(s);
    if (!n) return false;
    const r = n.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && n.contains(document.elementFromPoint(x, y));
  }, selector);
  const toTop = selector => $(selector).first().evaluate(n => scrollTo(0, n.getBoundingClientRect().top + scrollY - 8));
  const messagesFirst = () => page.evaluate(() => {
    const box = document.querySelector('.workspace > .messages:first-child');
    return !!box?.childElementCount && [...document.querySelectorAll('.collection, .record-page')].filter(n => n.getClientRects().length).every(n => n.getBoundingClientRect().top >= box.getBoundingClientRect().bottom);
  });
  const layout = () => page.evaluate(async () => {
    const frame = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    scrollTo(0, document.documentElement.scrollHeight);
    await frame();
    const visible = n => n.getClientRects().length > 0 && n.checkVisibility();
    const bar = document.querySelector('nav').getBoundingClientRect(), small = innerWidth <= 760;
    const controls = [...document.querySelectorAll('#app button, #app select, #app input, #app textarea, #app summary')].filter(visible);
    const last = Math.max(...[...document.querySelectorAll('.workspace *')].filter(visible).map(n => n.getBoundingClientRect().bottom));
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth) problems.push('the page is too wide');
    if (controls.some(n => n.disabled)) problems.push('a control stays disabled');
    if (last > (small ? bar.top : innerHeight) + 1) problems.push('the end of the page is covered');
    if (small && controls.some(n => n.matches('button, summary') && n.getBoundingClientRect().height < 43.5)) problems.push('a control is too small');
    if (document.querySelector('[style]')) problems.push('an element has an inline style');
    scrollTo(0, 0);
    await frame();
    return problems;
  });
  const everyPage = async () => {
    const problems = [];
    const look = async name => { await t.refresh(); for (const p of await layout()) problems.push(name + ': ' + p); };
    for (const [id] of SECTIONS) { await nav(id); await look(id); }
    await openFill('f-20');
    await $('[data-action=open-store]').click();
    await $('[data-form=store]').waitFor();
    await look('a fill with a form');
    await $('[data-form=store]').getByRole('button', { name: 'Close', exact: true }).click();
    await openRx('rx-6');
    await look('a prescription');
    return problems;
  };

  await page.addInitScript(() => { window.cspEvents = []; document.addEventListener('securitypolicyviolation', e => window.cspEvents.push(e.violatedDirective)); });
  await t.open('[data-fill-id]');
  await t.settled();
  const served = await page.evaluate(async () => {
    const r = await fetch('/style.css');
    return { sheets: [...document.styleSheets].map(s => s.href && new URL(s.href).pathname), status: r.status, type: r.headers.get('content-type'), csp: r.headers.get('content-security-policy') };
  });
  check('own-style: the page loads only Mendwell’s own /style.css, which the Host serves as CSS with style-src limited to itself', JSON.stringify(served.sheets) === '["/style.css"]' && served.status === 200 && /^text\/css/.test(served.type) && /style-src 'self';/.test(served.csp) && !/unsafe/.test(served.csp));

  const parts = await Promise.all(['.brand', 'nav', '.toolbar input[type=search]', '.toolbar button', '#status', '#records', '.detail', '.sidebar-foot'].map(count));
  const names = await $('nav button > span:not(.nav-symbol)').allTextContents();
  const places = await page.evaluate(async () => {
    const box = s => document.querySelector(s).getBoundingClientRect();
    const buttons = [...document.querySelectorAll('nav button')].filter(n => n.getClientRects().length).map(n => n.getBoundingClientRect());
    const start = { nav: box('nav'), search: box('.toolbar input'), refresh: box('.toolbar button') }, home = !document.querySelector('[data-crumbs] ol') && document.body.dataset.section === 'home';
    scrollTo(0, 300);
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const later = box('nav');
    scrollTo(0, 0);
    return { above: home && start.search.bottom <= start.nav.top && start.refresh.top >= start.nav.top - 1 && start.refresh.bottom <= start.nav.bottom + 1 && buttons.every(r => r.right <= start.refresh.left), oneRow: buttons.every(r => r.top < buttons[0].bottom && r.bottom > buttons[0].top), shown: buttons.length, bottom: innerHeight - start.nav.bottom, stays: Math.abs(later.bottom - start.nav.bottom) < 2, round: Math.abs(buttons[0].width - buttons[0].height) < 1 && buttons[0].right < buttons[1].left };
  });
  const ways = [];
  for (const id of phone ? ['home', 'fills', 'account'] : ['account']) { await nav(id); await $('[data-list=' + id + '] [data-goto=plan]').click(); await $('[data-list=plan]').waitFor(); ways.push((await $('.section-title').innerText()).trim()); }
  if (!phone) { await nav('home'); await $('nav [data-section=plan]').click(); await $('[data-list=plan]').waitFor(); ways.push((await $('.section-title').innerText()).trim()); }
  check('frame: seven sections in order, under the search with Refresh at their right end on Home on a wide page and in a bar that stays at the bottom on a phone; Plan requests opens from Home, Fills and Account on a phone, and from Account and the menu on a wide page', parts.every(n => n === 1) && JSON.stringify(names) === JSON.stringify(SECTIONS.map(([, label]) => label)) && places.oneRow && (phone ? places.shown === 5 && places.round && places.bottom >= 0 && places.bottom <= 24 && places.stays : places.shown === 7 && places.above) && ways.every(title => title === 'Plan requests'));

  const counted = async () => (await $('nav [data-section=fills] small').textContent()).trim();
  const held = await counted();
  await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Check completed' });
  await t.refresh();
  check('section-counts: a ready fill on hold is not counted as ready, and it is once the pharmacist releases it; pending plan requests are counted', held === '2 on hold' && await counted() === '1 ready, 1 on hold' && (await $('nav [data-section=plan] small').textContent()).trim() === '1 pending');

  const unusable = await everyPage();
  check('every-page: at this width each section, a fill with an open form and a prescription fit, keep every control usable after a Refresh there, and show their last row and no inline style' + (unusable.length ? ' (' + unusable.join('; ') + ')' : ''), unusable.length === 0);

  const trip = async id => {
    await row(id).evaluate(n => scrollTo(0, n.getBoundingClientRect().top + scrollY - 260));
    const before = await page.evaluate(() => ({ y: scrollY, rows: document.querySelectorAll('#records [data-fill-id]').length }));
    await row(id).click();
    await $('article[data-fill="' + id + '"]').waitFor();
    await t.settled();
    const there = await page.evaluate(() => ({ y: scrollY, heading: document.activeElement === document.querySelector('.record-page h2'), list: document.querySelector('.collection').getClientRects().length }));
    await back();
    await pause();
    const after = await page.evaluate(() => ({ y: scrollY, rows: document.querySelectorAll('#records [data-fill-id]').length, focus: document.activeElement?.dataset.fillId, record: document.querySelectorAll('article').length }));
    return before.y > 0 && there.y === 0 && there.heading && there.list === 0 && Math.abs(after.y - before.y) <= 1 && after.rows === before.rows && after.focus === id && after.record === 0;
  };
  await nav('fills');
  await $('[data-list=fills] summary').click();
  const pastIds = await $('[data-past] [data-fill-id]').evaluateAll(n => n.map(e => e.dataset.fillId));
  const trips = [await trip(pastIds[8])];
  await row('f-20').click();
  await $('article[data-fill=f-20]').waitFor();
  await back();
  trips.push(await $('[data-past]').evaluate(n => n.open) && await page.evaluate(() => document.activeElement?.dataset.fillId) === 'f-20');
  await $('[data-list=fills] summary').click();
  const all = await count('#records [data-fill-id]');
  await $('.toolbar input[type=search]').fill('mia rivera');
  await page.waitForFunction(n => document.querySelector('[data-past]')?.open && document.querySelectorAll('#records [data-fill-id]').length < n, all);
  await t.settled();
  const found = await $('[data-past] [data-fill-id]').evaluateAll(n => n.map(e => e.dataset.fillId));
  trips.push(await trip(found[8]), await $('.toolbar input[type=search]').inputValue() === 'mia rivera');
  await $('.toolbar input[type=search]').fill('');
  await page.waitForFunction(n => document.querySelectorAll('#records [data-fill-id]').length === n, all);
  await t.settled();
  check('way-back: a record opens at its heading, at the top of its own page; the way back keeps the search, the open past fills, the scroll position and the focused row', trips.length === 4 && trips.every(Boolean));

  const slow = id => t.holdReply(p => p.arguments.fill_id === id && p.name === P + 'fills.get' || p.arguments.rx_id === id && p.name === P + 'rx.get');
  let late = await slow('f-20');
  await row('f-20').click();
  await late.arrived;
  const blank = await count('article') === 0 && await count('.record-page h2') === 0;
  await back();
  await row('f-16').click();
  await $('article[data-fill=f-16]').waitFor();
  await late.release();
  await pause();
  const other = await count('article[data-fill=f-16]') === 1 && (await $('.record-page h2').innerText()).includes('Metformin') && !/sertraline/i.test(await $('.record-page').innerText());
  await t.release();
  await back();
  late = await slow('f-20');
  await row('f-20').click();
  await late.arrived;
  await back();
  await page.evaluate(() => { document.activeElement.sameRow = true; });
  await late.release();
  await pause();
  const stayed = await page.evaluate(() => document.activeElement.sameRow === true && document.activeElement.dataset.fillId === 'f-20' && document.querySelector('.record-page') === null);
  await t.release();
  late = await slow('f-19');
  await row('f-19').click();
  await late.arrived;
  await nav('prescriptions');
  await $('#records [data-rx-id=rx-6]').evaluate(n => { n.focus(); n.sameRow = true; });
  await late.release();
  await pause();
  const elsewhere = await page.evaluate(() => document.activeElement.sameRow === true && document.querySelector('[data-list=prescriptions]') !== null && document.querySelector('.record-page') === null);
  await t.release();
  await openRx('rx-6');
  await back();
  late = await slow('rx-7');
  await $('#records [data-rx-id=rx-7]').click();
  await late.arrived;
  await pause();
  const noRx = await count('article') === 0 && await count('.record-page h2') === 0 && await count('.record-page [data-action]') === 0 && !/[Ll]isinopril|Request a fill/.test(await $('.detail').textContent());
  await late.release();
  await $('article[data-rx=rx-7]').waitFor();
  await t.settled();
  const rightRx = (await $('.record-page h2').innerText()).includes('Metformin');
  await t.release();
  check('late-load: while a fill loads, no heading is shown; if its reply arrives after another fill, the list or another section was opened, it changes nothing there', blank && other && stayed && elsewhere && noRx && rightRx);

  t.allowConsole(/net::ERR_FAILED/);
  await openFill('f-16');
  await back();
  const cut = await t.dropBeforeSend(p => p.name === P + 'fills.get' && p.arguments.fill_id === 'f-17');
  await row('f-17').click();
  await $('[data-selection-failed]').waitFor();
  await t.settled();
  await t.release();
  const nothing = await count('article') === 0 && await count('.record-page h2') === 0 && await clear('[data-selection-failed]') && await messagesFirst();
  await back();
  const onList = await $('[data-list=fills]').isVisible() && await count('[data-selection-failed]') === 1 && await messagesFirst();
  await nav('household');
  const paused = await count('[data-selection-failed]') === 1 && await count('article') === 0 && await count('.detail button[data-action]') === 0;
  await t.refresh();
  const again = await count('[data-selection-failed]') === 0 && await count('article[data-person]') === 1;
  await nav('fills');
  check('failed-load: after a failed load, no record or heading is shown; the message comes first on every page and no change is offered until Refresh, which does not open the record again', cut.dropped && nothing && onList && paused && again && await count('article') === 0 && await $('[data-list=fills]').isVisible());

  await openFill('f-20');
  await form('store', 'new-store', 'st-2');
  await t.refresh();
  await page.setViewportSize(phone ? { width: 1280, height: 900 } : { width: 390, height: 844 });
  await pause();
  const resized = await $('[data-field=new-store]').inputValue();
  await page.setViewportSize(size);
  await pause();
  await back();
  await openFill('f-16');
  const closed = await count('[data-form]') === 0;
  await $('[data-action=open-store]').click();
  const empty = await $('[data-field=new-store]').inputValue();
  await $('[data-field=new-store]').selectOption('st-3');
  await openFill('f-20');
  const formClosed = await count('[data-form]') === 0;
  await $('[data-action=open-store]').click();
  const own = await $('[data-field=new-store]').inputValue();
  await openFill('f-16');
  await $('[data-action=open-store]').click();
  await $('[data-action=save-store]').click();
  await $('[data-flash]').filter({ hasText: 'Moved to 1619 BROADWAY' }).waitFor();
  await t.settled();
  const moved = [await stored('f-16'), await stored('f-20')].map(f => f.store_id);
  await openFill('f-20');
  await $('[data-action=open-store]').click();
  check('draft-record: an unsent choice survives Refresh, the other width and the way back, and is shown and sent only for its own fill', resized === 'st-2' && closed && empty === '' && formClosed && own === 'st-2' && JSON.stringify(moved) === '["st-3","st-1"]' && await $('[data-field=new-store]').inputValue() === 'st-2');

  const changed = await t.agent('fills.change_quantity', { fill_id: 'f-20', quantity: 30, expected_version: await version(), request_id: 'pages-other-client' });
  const atStale = await version();
  await toTop('[data-action=save-store]');
  await $('[data-action=save-store]').click();
  await $('[role=alert][data-code=stale_version]').waitFor();
  await t.settled();
  const stale = { view: await clear('[role=alert][data-code=stale_version]') && await messagesFirst(), kept: await $('[data-field=new-store]').inputValue(), conflict: await count('[data-form=store] [data-conflict]'), save: (await $('[data-action=save-store]').innerText()).trim(), same: JSON.stringify(atStale) === JSON.stringify(await version()), store: (await stored('f-20')).store_id };
  await $('[data-action=save-store]').click();
  await $('[data-flash]').filter({ hasText: 'Moved to 500 7TH AVE' }).waitFor();
  await t.settled();
  const now = await version();
  check('stale-save: a save based on an outdated fill changes nothing; its refusal comes first and in view, the entry is kept for “Save anyway”, and that save is made once', changed.status === 'committed' && stale.view && stale.kept === 'st-2' && stale.conflict === 1 && stale.save === 'Save anyway' && stale.same && stale.store === 'st-1' && (await stored('f-20')).store_id === 'st-2' && (await stored('f-20')).quantity === 30 && now.revision === atStale.revision + 1 && await clear('[data-flash]'));

  await t.event('grant.changed', { grant_id: 'g-90', ...ELENA, status: 'active' });
  await t.refresh();
  await openFill('f-18');
  await form('store', 'new-store', 'st-1');
  await t.event('grant.changed', { grant_id: 'g-90', ...ELENA, status: 'revoked' });
  await t.refresh();
  const hiddenNow = !/Elena|warfarin/i.test(await $('.workspace').textContent());
  const gone = await count('article') === 0 && await $('[data-list=fills]').isVisible() && await clear('[data-lost]') && await messagesFirst() && hiddenNow && await count('[data-back]') === 0;
  await t.event('grant.changed', { grant_id: 'g-91', ...ELENA, status: 'active' });
  await t.refresh();
  const reopened = await count('article');
  await openFill('f-18');
  const noDraft = await count('[data-form]') === 0;
  await $('[data-action=open-store]').click();
  const cleared = await $('[data-field=new-store]').inputValue();
  await $('[data-field=new-store]').selectOption('st-1');
  await t.event('grant.changed', { grant_id: 'g-91', ...ELENA, status: 'revoked' });
  const halted = await t.dropBeforeSend(p => p.name === P + 'cards.list');
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await $('#status[data-error=true]').waitFor();
  await t.settled();
  await t.release();
  const halfway = halted.dropped && await count('article') === 0 && !/Elena|warfarin/i.test(await $('.workspace').textContent());
  await t.event('grant.changed', { grant_id: 'g-92', ...ELENA, status: 'active' });
  await t.refresh();
  const reopenedLater = await count('article');
  await openFill('f-18');
  const noDraftLater = await count('[data-form]') === 0;
  await $('[data-action=open-store]').click();
  const clearedLater = await $('[data-field=new-store]').inputValue();
  await t.event('grant.changed', { grant_id: 'g-92', ...ELENA, status: 'revoked' });
  await t.refresh();
  check('permission-change: when access ends, its record page closes to the list with the message first and in view, also if that refresh fails; access given again opens no page and restores no entry', gone && reopened === 0 && noDraft && cleared === '' && halfway && reopenedLater === 0 && noDraftLater && clearedLater === '' && (await stored('f-18')).store_id === 'st-3');

  const give = async (scope, date = '') => {
    await nav('household');
    if (!(await count('article[data-person=p-2]'))) { await $('[data-person-id=p-2]').click(); await $('article[data-person=p-2]').waitFor(); await t.settled(); }
    if (!(await count('[data-form=grant]'))) await $('[data-action=open-grant]').click();
    await $('[data-field=grantee]').selectOption('p-1');
    await $('[data-scope=' + scope + ']').check();
    await $('[data-field=grant-date]').fill(date);
    await $('[data-field=grant-time]').fill('00:00');
    await $('[data-action=preview-grant]').click();
    await $('[data-flow=grant]').waitFor();
    await t.settled();
    return await $('[data-token]').getAttribute('data-token');
  };
  const reload = async () => { await page.reload(); await t.idle(); await t.settled(); };
  const grants = async scope => (await t.data()).grants.filter(g => g.patient_id === 'p-2' && g.grantee_id === 'p-1' && g.scope === scope && g.status === 'active').length;
  const usedCode = await give('pickup');
  t.confirm(usedCode);
  await t.refresh();
  await $('[data-action=confirm-flow]').click();
  await $('[data-flash]').filter({ hasText: 'Gave Sam Rivera pickup access' }).waitFor();
  await t.settled();
  const given = (await t.data()).grants.find(g => g.patient_id === 'p-2' && g.grantee_id === 'p-1' && g.status === 'active');
  await t.event('grant.changed', { grant_id: given.grant_id, patient_id: 'p-2', grantor_id: 'p-2', grantee_id: 'p-1', scope: 'pickup', fill_id: null, expires_at: null, status: 'revoked' });
  await reload();
  await nav('household');
  const listed = await $('[data-approval-token="' + usedCode + '"][data-state=used]').count();
  const newCode = await give('pickup');
  await $('[data-action=confirm-flow]').click();
  await $('[data-waiting]').waitFor();
  await t.settled();
  const usedOnce = listed === 1 && newCode !== usedCode && await count('[data-approval-state=none]') === 1 && await grants('pickup') === 0 && await count('[data-flash]') === 0;
  await $('[data-action=discard-flow]').click();
  const oldCode = await give('view', '2026-12-31');
  t.confirm(oldCode);
  await reload();
  await t.advance('2026-11-18T12:31:00-05:00');
  await t.refresh();
  const lost = await count('[data-flow]') === 0;
  const sameCode = await give('view', '2026-12-31');
  const expired = await count('[data-approval-state=expired]');
  await $('[data-action=confirm-flow]').click();
  await $('[role=alert][data-code=confirmation_invalid]').waitFor();
  await t.settled();
  check('confirmation-reload: after a reload, a used confirmation does not cover the same change again, and an expired one is refused; neither gives access', usedOnce && lost && sameCode === oldCode && expired === 1 && await count('[data-flash]') === 0 && await grants('view') === 0 && await clear('[role=alert][data-code=confirmation_invalid]'));
  await $('[data-action=discard-flow]').click();
  await $('[data-flow]').waitFor({ state: 'detached' });

  const sent = [];
  const lose = async times => {
    let left = times;
    sent.length = 0;
    await page.route('**/api/call', async route => {
      const body = route.request().postData();
      if (JSON.parse(body).name !== P + 'fills.set_collector') return route.fallback();
      sent.push(body);
      if (left-- <= 0) return route.continue();
      await hostReply(route);
      await route.abort('failed');
    });
  };
  const collector = async who => {
    await openFill('f-17');
    await form('collector', 'collector', who);
    await toTop('[data-action=save-collector]');
    await $('[data-action=save-collector]').click();
    await $('[data-action=retry-unknown]').waitFor();
    await t.settled();
    return await clear('[data-action=retry-unknown]') && await clear('[data-action=dismiss-unknown]');
  };
  const saved = async () => ((await stored('f-17')).collector || {}).person_id || null;
  let start = await version();
  await lose(1);
  const inView = await collector('p-1');
  const reachable = [];
  const look = async name => { await page.evaluate(() => scrollTo(0, 0)); if (!(await clear('[data-action=retry-unknown]') && await clear('[data-action=dismiss-unknown]') && await messagesFirst())) reachable.push(name); };
  await look('fill');
  for (const [id] of SECTIONS) { await nav(id); await look(id); }
  await openRx('rx-6');
  await look('prescription');
  await form('request', 'request-store', 'st-1');
  await toTop('[data-action=request-fill]');
  await $('[data-action=request-fill]').click();
  await $('[role=alert][data-code=unanswered]').waitFor();
  await t.settled();
  const refusal = await clear('[role=alert][data-code=unanswered]') && await messagesFirst();
  check('messages-first: the Retry banner and a refusal are in view as soon as they appear, and first on every page' + (reachable.length ? ' (not on: ' + reachable.join(', ') + ')' : ''), inView && reachable.length === 0 && refusal);
  await $('[data-action=retry-unknown]').click();
  await $('[data-action=retry-unknown]').waitFor({ state: 'detached' });
  await t.settled();
  await t.release();
  const first = JSON.parse(sent[0]).arguments;
  let end = await version();
  check('retry-exact: after a lost reply, Retry sends the same fill, version and request key, and a separate client reads back one committed change', sent.length === 2 && sent[0] === sent[1] && first.fill_id === 'f-17' && first.collector_id === 'p-1' && JSON.stringify(first.expected_version) === JSON.stringify(start) && first.request_id.startsWith('web-') && await saved() === 'p-1' && end.epoch === start.epoch && end.revision === start.revision + 1 && (await $('[data-flash]').innerText()).includes('had already gone through') && await clear('[data-flash]'));

  start = end;
  await lose(2);
  await collector('');
  const words = await $('[aria-label="Waiting for Mendwell"]').innerText();
  await toTop('[aria-label="Waiting for Mendwell"] .form-actions');
  await $('[data-action=retry-unknown]').click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Waiting for Mendwell"] [role=alert][data-code=connection_lost]'));
  await t.settled();
  const still = await clear('[data-action=retry-unknown]') && await count('[data-flash]') === 0 && (await $('#status').innerText()).includes('cannot be confirmed');
  const middle = await version();
  await $('[data-action=retry-unknown]').click();
  await $('[data-action=retry-unknown]').waitFor({ state: 'detached' });
  await t.settled();
  await t.release();
  end = await version();
  check('retry-lost-again: the banner says the result stays unconfirmed if Mendwell still can’t verify it; after a second lost reply it stays, the next Retry is the same request, and only one change is committed', words.includes('it takes effect at most once, and the result stays unconfirmed if Mendwell still can’t verify it. Other changes wait until this is settled.') && !words.includes('which happened') && still && sent.length === 3 && sent.every(body => body === sent[0]) && middle.revision === start.revision + 1 && end.revision === middle.revision && end.epoch === start.epoch && await saved() === null);

  start = end;
  await lose(1);
  await collector('p-1');
  const calls = [];
  const spy = r => { if (r.method() === 'POST') calls.push(r.postData()); };
  page.on('request', spy);
  await $('[data-action=dismiss-unknown]').click();
  await $('[aria-label="Waiting for Mendwell"]').waitFor({ state: 'detached' });
  await pause();
  page.off('request', spy);
  await t.release();
  end = await version();
  check('dismiss: Dismiss removes the banner and sends nothing', calls.length === 0 && sent.length === 1 && end.revision === start.revision + 1);
  await t.refresh();

  const splitWords = () => page.evaluate(() => [...document.querySelectorAll('.brand h1, .toolbar button, .section-title, nav button > span:not(.nav-symbol), nav button small')].filter(n => n.firstChild?.nodeType === 3 && n.getBoundingClientRect().width > 1 && [...n.firstChild.data.matchAll(/\S+/g)].some(word => {
    const range = document.createRange();
    range.setStart(n.firstChild, word.index);
    range.setEnd(n.firstChild, word.index + word[0].length);
    return range.getClientRects().length !== 1;
  })).map(n => n.textContent + ' breaks inside a word'));
  const bar = () => page.evaluate(() => {
    const nav = document.querySelector('nav').getBoundingClientRect(), problems = [];
    const tabs = [...document.querySelectorAll('nav button')].filter(n => n.getClientRects().length);
    const labels = tabs.map(n => {
      const range = document.createRange();
      range.selectNodeContents(n.querySelector(':scope > span:not(.nav-symbol)'));
      return { text: range.toString(), box: range.getBoundingClientRect(), tab: n.getBoundingClientRect() };
    });
    const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    if (tabs.length !== 5) problems.push(tabs.length + ' tabs');
    const title = document.createRange(), avatar = document.querySelector('.sidebar-foot .avatar').getBoundingClientRect();
    title.selectNodeContents(document.querySelector('.brand h1'));
    if ([...title.getClientRects()].some(r => r.right > avatar.left && r.left < avatar.right && r.bottom > avatar.top && r.top < avatar.bottom)) problems.push('the title overlaps the account mark');
    for (const l of labels) {
      if (!inside(l.box, l.tab)) problems.push(l.text + ' is cut off');
      if (!inside(l.tab, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }) || !inside(l.tab, nav)) problems.push(l.text + ' leaves the bar');
    }
    labels.forEach((a, i) => labels.slice(i + 1).forEach(b => { if (a.box.left < b.box.right && b.box.left < a.box.right && a.box.top < b.box.bottom && b.box.top < a.box.bottom) problems.push(a.text + ' overlaps ' + b.text); }));
    if (getComputedStyle(document.querySelector('nav')).position !== 'sticky' || Math.abs(innerHeight - nav.bottom) > 24) problems.push('the bar does not float');
    return problems;
  });
  const keyboard = async () => {
    const covered = [];
    await page.evaluate(() => { scrollTo(0, 0); window.tabbed = new Set(); document.querySelector('nav button').focus(); });
    for (let i = 0; i < 300; i++) {
      const at = await page.evaluate(() => {
        const n = document.activeElement;
        if (!n || n === document.body || window.tabbed.has(n)) return null;
        window.tabbed.add(n);
        const r = n.getBoundingClientRect(), nav = document.querySelector('nav'), b = nav.getBoundingClientRect();
        const hidden = !nav.contains(n) && r.bottom > b.top + 0.5 && r.top < b.bottom && r.right > b.left && r.left < b.right;
        return { name: (n.textContent || n.getAttribute('aria-label') || n.tagName).slice(0, 30), hidden: hidden || r.top < -0.5 || r.bottom > innerHeight + 0.5 };
      });
      if (!at) break;
      if (at.hidden) covered.push(at.name);
      await page.keyboard.press('Tab');
    }
    return { covered, controls: await page.evaluate(() => window.tabbed.size) };
  };
  const values = () => page.evaluate(() => [...document.querySelectorAll('article .metadata-line')].filter(n => n.getClientRects().length).flatMap(line => {
    const [label, value] = line.children, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), width = value.getBoundingClientRect().width;
    const range = document.createRange(), text = value.textContent;
    range.selectNodeContents(value);
    const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top))).size, problems = [];
    if (width < Math.min(5 * rem, line.clientWidth) - 0.5 || text.length > 10 && text.length / lines < 4) problems.push('“' + text.slice(0, 30) + '” has only ' + Math.round(width) + ' px and ' + lines + ' lines');
    if (rem === 16 && Math.abs(label.getBoundingClientRect().top - value.getBoundingClientRect().top) > 1) problems.push('“' + text.slice(0, 30) + '” is not beside its label');
    return problems;
  }));
  const narrow = [];
  for (const width of [390, 360, 320]) for (const zoom of [100, 130, 200]) {
    const name = width + ' px at ' + zoom + '%: ';
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(z => { document.documentElement.style.fontSize = z === 100 ? '' : z + '%'; if (z === 100) document.documentElement.removeAttribute('style'); }, zoom);
    for (const [id] of SECTIONS) {
      await nav(id);
      for (const p of [...await bar(), ...await splitWords(), ...(await layout()).filter(x => !x.includes('inline style'))]) narrow.push(name + id + ': ' + p);
    }
    await nav('fills');
    if (zoom === 200) await $('[data-list=fills] summary').click();
    const list = await keyboard();
    if (zoom === 200) await $('[data-list=fills] summary').click();
    await openFill('f-16');
    if (!(await count('[data-form=store]'))) await $('[data-action=open-store]').click();
    await $('[data-form=store]').waitFor();
    const read = async where => { for (const p of [...await values(), ...(await layout()).filter(x => !x.includes('inline style'))]) narrow.push(name + where + ': ' + p); };
    await read('fill');
    const record = await keyboard();
    await $('[data-form=store]').getByRole('button', { name: 'Close', exact: true }).click();
    await $('[data-action=preview-cancel]').click();
    await $('[data-flow=cancel]').waitFor();
    await t.settled();
    await read('preview');
    await $('[data-action=discard-flow]').click();
    await openRx('rx-6');
    await read('prescription');
    if (list.controls < 10 || record.controls < 10) narrow.push(name + 'the keyboard reached only ' + list.controls + ' and ' + record.controls + ' controls');
    for (const c of [...list.covered, ...record.covered]) narrow.push(name + '“' + c + '” is covered while it has focus');
  }
  await page.evaluate(() => document.documentElement.removeAttribute('style'));
  check('narrow-phone: at 390, 360 and 320 px, with text at 100, 130 and 200%, the floating bar shows every label in full, no word in the frame is split, and the bar covers neither the end of a page nor a control reached with the keyboard' + (narrow.length ? ' (' + narrow.slice(0, 6).join('; ') + ')' : ''), narrow.length === 0);

  const wide = [];
  for (const width of [761, 860, 1020, 1021, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await nav('fills');
    wide.push(...await page.evaluate(width => {
      const texts = { fills: '12 ready, 12 on hold, 12 rejected', plan: '12 pending' }, problems = [];
      for (const [id, text] of Object.entries(texts)) document.querySelector('nav [data-section=' + id + '] small').textContent = text;
      const boxes = [...document.querySelectorAll('.brand, nav button, .sidebar-foot')].map(n => [n.textContent, n.getBoundingClientRect(), n.scrollWidth > n.clientWidth]);
      if (document.documentElement.scrollWidth > innerWidth) problems.push(width + ' px: too wide');
      for (const [text, r, cut] of boxes) if (cut || r.left < 0 || r.right > innerWidth) problems.push(width + ' px: ' + text + ' does not fit');
      boxes.forEach(([a, r], i) => boxes.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5) problems.push(width + ' px: ' + a + ' overlaps ' + b); }));
      if (document.querySelector('nav').getBoundingClientRect().top < document.querySelector('.toolbar input').getBoundingClientRect().bottom - 0.5) problems.push(width + ' px: the menu is not under the search');
      return problems;
    }, width), ...(await splitWords()).map(p => width + ' px: ' + p));
  }
  await page.setViewportSize(size);
  check('wide-menu: from 761 to 1280 px, longer counts fit in the menu without overflow, overlap or a split word' + (wide.length ? ' (' + wide.slice(0, 6).join('; ') + ')' : ''), wide.length === 0);

  const quiet = (await page.evaluate(() => window.cspEvents.length)) === 0 && t.consoleErrors.every(text => !/Content Security Policy/.test(text));
  t.allowConsole(/Content Security Policy directive: "style-src 'self'"/);
  await page.evaluate(() => { const n = document.createElement('style'); n.textContent = 'body{outline:1px solid}'; document.head.append(n); });
  await page.waitForFunction(() => window.cspEvents.length > 0);
  check('csp: no page caused a CSP error, and the CSP is on, because it blocks an inline style added by this test', quiet && (await page.evaluate(() => window.cspEvents.join())).includes('style-src'));
}

module.exports = { pages };
