'use strict';
// The site around the visits: the header, its menus and the footer, every directory, the information pages, deep links,
// reload and back, unknown addresses, refusals, and every page at a phone's width.
const test = require('node:test');
const assert = require('node:assert/strict');
const {Sequence} = require('../support/browser.cjs');
const {widthFacts, widthProblems} = require('../support/width.cjs');
const {kit, PHONE, call, ok, fresh, nOf, esc, addDays, act, go, newPage, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, lastCall, committed, bookBtn, alertFor, bookCard, bookable, holdOnProfile, holdOf, slotState, bookedOn, mark, callsSince, idle, visit, vtext} = require('../support/kit.cjs');

const seen = l => l.locator('visible=true').first();

// Every route with an address that shows it, for this household. A live hold gives /book its page.
async function everyRoute(p) {
  const list = await ok('appointments.list', {when: 'upcoming'}), past = await ok('appointments.list', {when: 'past'}), up = list.appointments.find(a => a.status === 'booked');
  const reviewable = (await ok('reviews.mine')).to_review[0], metro = kit.H.metro.id;
  const got = await bookable({after: 2}), hold = await holdOnProfile(p, {provider: got.x.provider.id, location: got.x.location.id, patient: got.me, plan: got.cov.plan_id, slot: got.s.slot});
  const practice = (await ok('practices.list', {metro})).practices[0].id, hospital = (await ok('hospitals.list', {metro})).hospitals[0].id, carrier = (await ok('insurers.list', {metro})).carriers[0].id;
  const reason = (await ok('visit_reasons.list', {kind: 'condition', metro})).visit_reasons[0].id;
  return {hold, got, up, routes: [['home', '/'], ['results', '/search?specialty=' + kit.PED + '&zip=' + kit.H.home_zip + '&sort=distance'], ['provider', '/doctor/' + got.x.provider.id + '?day=' + got.s.date + '&loc=' + got.x.location.id],
    ['specialties', '/specialties'], ['specialty', '/specialties/' + kit.PED], ['doctors', '/doctors?letter=B'], ['practices', '/practices'], ['practice', '/practices/' + practice], ['hospitals', '/hospitals'], ['hospital', '/hospitals/' + hospital],
    ['insurers', '/insurance'], ['insurer', '/insurance/' + carrier], ['locations', '/locations'], ['location', '/locations/' + metro], ['location-ny', '/locations/nyc'], ['conditions', '/conditions'], ['procedures', '/procedures'], ['treatments', '/treatments'], ['reason', '/conditions/' + reason],
    ['book', new URL(p.url()).pathname + new URL(p.url()).search], ['appointments', '/appointments?tab=past'], ['appointment', '/appointments/' + up.id], ['reschedule', '/appointments/' + up.id + '/reschedule'], ['cancel', '/appointments/' + up.id + '/cancel'],
    ['review', '/appointments/' + (reviewable ? reviewable.appointment_id : past.appointments[0].id) + '/review'], ['well-guide', '/well-guide'], ['care-team', '/care-team'], ['messages', '/messages'], ['insurance-cards', '/account/insurance'], ['family', '/account/family'], ['my-reviews', '/account/reviews'],
    ['fees', '/account/fees'], ['profile', '/account/profile'], ['settings', '/account/settings'], ['login', '/login'], ['signup', '/signup'], ['password', '/password'], ['how-it-works', '/how-it-works'], ['help', '/help'], ['help-topic', '/help/booking'],
    ['about', '/about'], ['privacy', '/about/privacy'], ['terms', '/about/terms'], ['privacy-choices', '/privacy-choices']]};
}

test('the access link opens the home page and leaves no token in the address bar', async () => {
  const {page} = kit;
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(new URL(page.url()).hash, '', 'the access token is removed from the address bar');
  assert.equal(await page.getByRole('heading', {level: 1}).count(), 1);
  assert.equal(kit.TODAY, kit.host.data.virtual_now.slice(0, 10), 'the run starts on the seed’s date');
});

test('header and footer: the same entries on every kind of page, each opens a page or says plainly that it is not here', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('header-and-footer', 'The header’s menus and the footer');
  await go('/');
  await act(page, seen(page.getByRole('button', {name: 'Browse'})));
  const browse = await page.locator('header .menu-item, .browse-panel a').locator('visible=true').allInnerTexts();
  for (const x of ['specialties', 'doctors', 'practices', 'hospitals', 'insurances', 'locations', 'conditions', 'procedures', 'treatments']) assert.ok(browse.includes('Browse ' + x), 'Browse ' + x + ' in the menu: ' + browse.join(', '));
  await seq.step(page, 'browse', 'Browse: the nine directories at the left, then the specialties', {calls: []});
  await page.keyboard.press('Escape');
  await act(page, seen(page.getByRole('button', {name: kit.H.account.first_name})));
  const mine = (await page.getByRole('menuitem').locator('visible=true').allInnerTexts()).map(t => t.replace(/\s*\d+$/, '').trim());
  assert.deepEqual(mine, ['My Visitwise', 'Well Guide', 'Appointment history', 'Settings', 'Care team', 'Messages', 'Insurance', 'Family', 'Reviews', 'Fees', 'Profile', 'Sign out']);
  await page.keyboard.press('Escape');

  // Every link and button of the footer and the header, on two kinds of page.
  const links = new Map();
  for (const p of ['/', '/search?specialty=' + kit.PED]) {
    await go(p);
    for (const l of await page.locator('footer a, header a').evaluateAll(els => els.map(e => ({name: (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim(), href: e.getAttribute('href')})))) links.set(l.href, l.name);
  }
  assert.ok(links.size > 30, 'the header and the footer hold the site’s links: ' + links.size);
  for (const [href, name] of links) {
    assert.ok(/^\/(?!\/)/.test(href), '“' + name + '” stays on Visitwise: ' + href);
    await go(href);
    assert.ok(!['not-found', 'refused'].includes(await page.evaluate(() => document.body.dataset.route)), '“' + name + '” opens a page: ' + href + ' (' + await h1() + ')');
  }
  await go('/');
  const nowhere = page.locator('[data-nothere]'), n = await nowhere.count(), names = [];
  assert.ok(n > 0);
  for (let i = 0; i < n; i++) {
    const c = nowhere.nth(i);
    if (!await c.isVisible()) continue;
    names.push(((await c.getAttribute('aria-label')) || await c.innerText()).replace(/\s+/g, ' ').trim());
    const before = page.url(), m = mark(page);
    await c.click();
    const d = page.getByRole('dialog');
    await d.waitFor();
    const text = await textOf(d);
    assert.ok(text.length > 40 && /not|only|no /i.test(text), names[names.length - 1] + ' says what is missing: ' + text);
    assert.deepEqual([page.url(), callsSince(page, m).length], [before, 0], 'and does nothing else');
    if (i === 0) await seq.step(page, 'not-here', '“' + names[0] + '”: a sentence that says it is not available here', {calls: []});
    await d.getByRole('button', {name: 'OK'}).click();
  }
  seq.notes.push('Links opened: ' + links.size + '. Entry points that say they are not here, on the home page: ' + names.join('; ') + '.');
  noNewErrors(e0);
  seq.write();
});

test('directories: each lists what the App has for the city, by letter, page and name, and its rows open', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), metro = 'chicago';
  const seq = new Sequence('directories', 'The nine directories, for Chicago');
  const say = async n => assert.equal(parseInt((await textOf(page.locator('.az-title').first())).replace(/,/g, ''), 10), n);
  const specs = (await ok('specialties.list', {metro})).specialties;
  await go('/specialties?metro=' + metro);
  const shown = await main().locator('.az-item').evaluateAll(els => els.map(e => ({href: e.querySelector('a').getAttribute('href'), text: e.innerText.replace(/\s+/g, '')})));
  assert.equal(shown.length, specs.length, 'every specialty');
  for (const s of specs) assert.ok(shown.some(x => x.href.startsWith('/specialties/' + s.id) && x.text === (s.plural + (s.provider_count || 'none yet')).replace(/\s+/g, '')), s.plural + ' ' + s.provider_count);
  await seq.step(page, 'specialties', 'Every specialty with its count in Chicago', {calls: []});

  const docs = await ok('providers.list', {metro});
  await go('/doctors?metro=' + metro);
  await say(docs.total);
  assert.equal(await page.locator('.dir-card').count(), docs.providers.length);
  const L = docs.letters.find(l => l.count > 0 && l.letter !== 'A').letter;
  await act(page, page.getByRole('link', {name: new RegExp('^' + L + '\\b')}).first());
  await say((await ok('providers.list', {metro, letter: L})).total);
  await go('/doctors?metro=' + metro + '&page=2');
  assert.deepEqual(await page.locator('.dir-card .dir-name').allInnerTexts(), (await ok('providers.list', {metro, page: 2})).providers.map(p => p.display_name));
  await seq.step(page, 'doctors', 'Doctors, page 2', {calls: []});

  const big = (await ok('practices.list', {metro})).practices.slice().sort((a, b) => b.provider_count - a.provider_count)[0], pr = await ok('practices.get', {practice_id: big.id});
  await go('/practices?metro=' + metro);
  await say((await ok('practices.list', {metro})).total);
  await page.getByRole('searchbox', {name: 'Search by name'}).or(page.getByRole('textbox', {name: 'Search by name'})).first().fill(big.name);
  await page.keyboard.press('Enter');
  await idle(page);
  assert.ok((await page.locator('.dir-card .dir-name').allInnerTexts()).includes(big.name), 'found by name');
  await act(page, page.getByRole('link', {name: big.name, exact: true}).first());
  assert.equal(pathOf(), '/practices/' + big.id);
  assert.ok((await textOf(main())).includes(nOf(pr.provider_count, 'clinician') + ' on Visitwise'));
  await seq.step(page, 'practice', big.name + ': its clinicians, offices and map', {calls: []});

  const hosp = (await ok('hospitals.list', {metro})).hospitals;
  await go('/hospitals?metro=' + metro);
  await say(hosp.length);
  await act(page, page.locator('.dir-card .dir-name').first());
  assert.match(pathOf(), /^\/hospitals\/./);
  const ins = (await ok('insurers.list', {metro})).carriers;
  await go('/insurance?metro=' + metro);
  await say(ins.length);
  await act(page, page.locator('.dir-card .dir-name').first());
  assert.match(pathOf(), /^\/insurance\/./);
  await go('/locations');
  assert.equal(await page.locator('.dir-card').count(), (await ok('locations.list')).metros.length, 'the ten cities');
  for (const kind of ['condition', 'procedure', 'treatment']) {
    const rs = (await ok('visit_reasons.list', {kind, metro})).visit_reasons.filter(x => x.provider_count);       // the ones somebody in the city offers
    await go('/' + kind + 's?metro=' + metro);
    await say(rs.length);
    await act(page, main().locator('.dir-links a').first());
    assert.match(pathOf(), new RegExp('^/' + kind + 's/.'));
    assert.ok(await main().getByRole('link', {name: /open times|Search|Find/i}).count() >= 1, 'and leads to a search');
  }
  await seq.step(page, 'treatment', 'A treatment’s page: who it is for and who offers it', {calls: []});
  noNewErrors(e0);
  seq.write();
});

test('New York: the places are grouped by borough, with the borough’s own count', async () => {
  const {page} = kit, e0 = errorsMark();
  await go('/locations/nyc');
  const heads = await page.locator('.dir-boroughs .place-head').allInnerTexts(), all = (await ok('locations.get', {metro: 'nyc'})).neighborhoods;
  assert.deepEqual(heads.map(t => t.replace(/\s*[\d,]+$/, '').trim()).sort(), ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']);
  for (const n of all) assert.ok(heads.some(t => t.replace(/\s+/g, ' ') === n.name + ' ' + n.provider_count || t.replace(/\s+/g, '') === n.name.replace(/\s+/g, '') + n.provider_count), n.name + ' ' + n.provider_count + ' in ' + heads.join(', '));
  noNewErrors(e0);
});

test('pagers: the page numbers mark each gap with “…”, which is not a control, on the first, a middle and the last page', async () => {
  const {page} = kit, e0 = errorsMark(), metro = kit.H.metro.id, all = await ok('providers.list', {metro});
  assert.ok(all.page_count > 6);
  for (const n of [1, Math.ceil(all.page_count / 2), all.page_count]) {
    await go('/doctors?metro=' + metro + (n > 1 ? '&page=' + n : ''));
    const nav = page.getByRole('navigation', {name: 'Result pages'});
    const tokens = (await nav.innerText()).split(/\s+/).filter(Boolean), nums = tokens.filter(t => /^\d+$/.test(t)).map(Number);
    assert.ok(nums.includes(1) && nums.includes(all.page_count) && nums.includes(n), 'page ' + n + ': ' + tokens.join(' '));
    tokens.forEach((t, i) => {
      if (/^\d+$/.test(t) && /^\d+$/.test(tokens[i + 1] || '')) assert.equal(+tokens[i + 1], +t + 1, 'no hidden gap between ' + t + ' and ' + tokens[i + 1]);
      if (t === '…') assert.ok(+tokens[i + 1] - +tokens[i - 1] > 1, 'a gap mark only where pages are missing');
    });
    assert.equal(await nav.getByRole('link', {name: '…'}).count() + await nav.getByRole('button', {name: '…'}).count(), 0);
    assert.equal(await nav.locator('[aria-current="page"]').innerText(), String(n));
  }
  noNewErrors(e0);
});

test('navigation: a direct visit, a reload and back/forward return the same page for every route; deep links; a released hold', async () => {
  await fresh();
  const e0 = errorsMark(), p = await newPage(), {hold, got, up, routes} = await everyRoute(p);
  const seq = new Sequence('navigation', 'Every route by its address, deep links, back and forward, and a released hold');
  const state = () => p.evaluate(() => ({path: location.pathname + location.search, title: document.title, h1: [...document.querySelectorAll('h1')].filter(h => !h.closest('[aria-hidden="true"]')).map(h => h.innerText.replace(/\s+/g, ' ').trim()),
    text: document.getElementById('page').innerText.replace(/\s+/g, ' ').slice(0, 4000)}));
  for (const [name, r] of routes) {
    await go(r, p);
    const s1 = await state();
    assert.equal(s1.path, r, name + ': the address stays');
    assert.equal(s1.h1.length, 1, name + ': one h1');
    assert.ok(/ · Visitwise$/.test(s1.title), name + ': a title: ' + s1.title);
    await p.reload();
    await idle(p);
    assert.deepEqual(await state(), s1, name + ': a reload returns the same page');
    if (['home', 'practice', 'insurance-cards', 'how-it-works'].includes(name)) await seq.step(p, name, 'Direct visit to ' + r.replace(/\?.*/, ''), {calls: []});
  }
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'visiting /book books nothing');
  for (const link of ['/open?route_id=vw-appointments&object_id=' + up.id, '/appointments?object_id=' + up.id, '/open?app_id=visitwise&route_id=vw-appointment&object_id=' + up.id]) {
    await go(link, p);
    assert.equal(pathOf(p), '/appointments/' + up.id, link + ' resolves to the visit');
  }
  for (const [link, to] of [['/open?route_id=vw-cancel&object_id=' + up.id, '/appointments/' + up.id + '/cancel'], ['/open?route_id=vw-password', '/password'], ['/open?route_id=vw-messages', '/messages']]) {
    await go(link, p);
    assert.equal(pathOf(p), to, link);
  }
  // Back and forward.
  await go('/', p);
  await act(p, main(p).getByRole('link', {name: 'See specialties'}));
  assert.equal(pathOf(p), '/specialties');
  await act(p, main(p).locator('.az-item a[href^="/specialties/' + kit.PED + '"]'));
  const there = await state();
  await p.goBack(); await idle(p);
  assert.equal(pathOf(p), '/specialties');
  await p.goForward(); await idle(p);
  assert.deepEqual(await state(), there, 'forward returns the same page');
  // Let the held time go, then come back to its booking page with Back: the page says the time was let go.
  const book = routes.find(r => r[0] === 'book')[1];
  await go(book, p);
  let m = mark(p);
  await act(p, p.getByRole('button', {name: 'Let this time go'}));
  assert.equal(committed(p, m, 'slots.release').args.hold_id, hold.hold_id);
  assert.equal(pathOf(p), '/doctor/' + got.x.provider.id, 'back to the profile');
  assert.equal((await holdOf(hold.hold_id)).status, 'released');
  assert.equal(await slotState(hold.slot_id), 'open', 'a released time is open again');
  await p.goBack(); await idle(p);
  const bar = alertFor(p, 'released');
  await bar.waitFor();
  assert.match(await bar.innerText(), /You let this time go/);
  assert.equal(await bookBtn(p).isDisabled(), true, 'a released hold cannot be booked');
  assert.ok(await bar.getByRole('button', {name: 'Hold it again'}).isVisible());
  await seq.step(p, 'released', 'Let this time go, then Back: the page says so and offers to hold it again', {calls: []});
  await p.close();
  noNewErrors(e0);
  seq.write();
});

test('links: every link on every page stays on the site and names a page and a record that exist', async () => {
  await fresh();
  const p = await newPage(), {routes} = await everyRoute(p), links = new Map(), bad = [];
  for (const [name, r] of routes) {
    await go(r, p);
    for (const href of await p.locator('a[href]').evaluateAll(els => els.map(e => e.getAttribute('href')))) if (!links.has(href)) links.set(href, name);
  }
  // What the App lists, by the kind of page. Clinicians and practices are asked one by one, each once.
  const has = {specialties: new Set((await ok('specialties.list')).specialties.map(x => x.id)), hospitals: new Set((await ok('hospitals.list')).hospitals.map(x => x.id)), insurance: new Set((await ok('insurers.list')).carriers.map(x => x.id)),
    locations: new Set((await ok('locations.list')).metros.map(x => x.id)), reasons: new Set((await ok('visit_reasons.list')).visit_reasons.map(x => x.id))};
  for (const m of has.locations) for (const x of (await ok('hospitals.list', {metro: m})).hospitals) has.hospitals.add(x.id);
  const asked = new Map(), known = async (tool, args) => { const k = tool + JSON.stringify(args); if (!asked.has(k)) asked.set(k, (await call(tool, args)).status === 'ok'); return asked.get(k); };
  const plain = new Set(['', 'search', 'specialties', 'doctors', 'practices', 'hospitals', 'insurance', 'locations', 'conditions', 'procedures', 'treatments', 'appointments', 'well-guide', 'care-team', 'messages', 'login', 'signup', 'password', 'how-it-works', 'help', 'about', 'privacy-choices',
    'account/insurance', 'account/family', 'account/reviews', 'account/fees', 'account/profile', 'account/settings']);
  for (const [href, from] of links) {
    if (href.startsWith('#')) continue;
    if (!/^\/(?!\/)/.test(href)) { bad.push(from + ': leaves the site: ' + href); continue; }
    const u = new URL(href, kit.host.url), parts = u.pathname.slice(1).split('/').map(decodeURIComponent), q = u.searchParams, rec = parts[1];
    let good = plain.has(parts.join('/'));
    if (!good && rec) {
      if (parts[0] === 'doctor') good = await known('providers.get', {provider_id: rec});
      else if (parts[0] === 'practices') good = await known('practices.get', {practice_id: rec});
      else if (parts[0] === 'appointments') good = await known('appointments.get', {appointment_id: rec}) && (!parts[2] || ['reschedule', 'cancel', 'review'].includes(parts[2]));
      else if (parts[0] === 'book') good = await known('holds.get', {hold_id: rec});
      else if (['conditions', 'procedures', 'treatments'].includes(parts[0])) good = has.reasons.has(rec);
      else if (['help', 'about'].includes(parts[0])) { await go(href, p); good = await p.evaluate(() => document.body.dataset.route) === 'info'; }
      else good = !!has[parts[0]] && has[parts[0]].has(rec);
    }
    for (const [k, set] of [['specialty', has.specialties], ['reason', has.reasons], ['metro', has.locations], ['hospital', has.hospitals], ['carrier', has.insurance]]) if (q.get(k) && !set.has(q.get(k))) good = false;
    if (q.get('city')) good = good && await known('search', {city: q.get('city'), ...(q.get('metro') ? {metro: q.get('metro')} : {})});
    if (!good) bad.push(from + ': ' + href);
  }
  assert.ok(links.size > 1000, 'the pages link to ' + links.size + ' addresses');
  assert.deepEqual(bad, []);
  await p.close();
});

test('unknown addresses: each kind of missing record has its own page, with a way on and no Try again', async () => {
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('not-found', 'Addresses of records that do not exist');
  for (const [kind, r] of [['clinician', '/doctor/prv-does-not-exist'], ['specialty', '/specialties/no-such-specialty'], ['practice', '/practices/prac-does-not-exist'], ['hospital', '/hospitals/hosp-none'], ['carrier', '/insurance/no-such-carrier'], ['place', '/locations/atlantis'],
    ['reason', '/conditions/no-such-reason'], ['visit', '/appointments/appt-does-not-exist'], ['cancel', '/appointments/appt-does-not-exist/cancel'], ['booking', '/book/hold-does-not-exist'], ['help', '/help/no-such-topic'], ['page', '/no-such-page'], ['link', '/open?route_id=vw-nothing']]) {
    await go(r);
    assert.match(await h1(), /couldn.t find|not found|don.t cover|no such/i, r + ': ' + await h1());
    assert.equal(await page.getByRole('button', {name: 'Try again'}).count(), 0, r + ': retrying cannot help');
    assert.ok(await main().getByRole('link').count() >= 1, r + ': a way on');
    if (['clinician', 'booking'].includes(kind)) await seq.step(page, kind, r + ': “' + await h1() + '”');
  }
  noNewErrors(e0);
  seq.write();
});

test('refusals: an unknown plan and a range over 14 days in the address are explained, with a way on; nothing is written', async () => {
  await fresh();
  const {page, H, TODAY, PED} = kit, e0 = errorsMark(), zip = H.home_zip, version = async () => vtext((await kit.host.snapshot()).version), v0 = await version();
  const marks = async () => [await page.evaluate(() => document.body.dataset.route), await main().locator('[data-code]').first().getAttribute('data-code')];
  for (const [path, code, title, way] of [['&plan=no-such-plan', 'not_found', /couldn.t find that plan/i, 'Search without a plan'], ['&from=' + TODAY + '&to=' + addDays(TODAY, 14), 'invalid_date_range', /./, 'Search the two weeks from today'],
    ['&reason=no-such-reason', 'not_found', /couldn.t find that visit reason/i, 'Search without a visit reason'], ['&patient=pat-none', 'not_found', /couldn.t find that patient/i, 'Search without a patient']]) {
    await go('/search?specialty=' + PED + '&zip=' + zip + path);
    assert.match(await h1(), title);
    assert.deepEqual(await marks(), ['refused', code], path);
    assert.equal(await page.getByRole('region', {name: 'Providers'}).getByRole('article').count(), 0, 'no result rows');
    assert.equal(await page.getByRole('button', {name: 'Try again'}).count(), 0);
    assert.equal(await main().getByRole('link', {name: way}).or(main().getByRole('button', {name: way})).count(), 1, way);
  }
  // The profile asks for 14 days even when its address says more.
  const x = (await ok('search', {specialty_id: PED, zip})).results[0], m = mark(page);
  await go('/doctor/' + x.provider.id + '?from=' + TODAY + '&to=' + addDays(TODAY, 14));
  const c = lastCall(page, m, 'providers.availability');
  assert.deepEqual([c.args.date_from, c.args.date_to, c.result.status], [TODAY, addDays(TODAY, 13), 'ok']);
  assert.deepEqual([(await call('providers.availability', {provider_id: x.provider.id, date_from: TODAY, date_to: addDays(TODAY, 14)})).status, (await call('providers.availability', {provider_id: 'prv-does-not-exist'})).status], ['invalid_date_range', 'not_found']);
  assert.equal(await version(), v0, 'nothing written');
  noNewErrors(e0);
});

test('phone width (390 × 844): every page fits the window, no text is cut off, and the menu button opens the site’s pages', async () => {
  await fresh();
  const e0 = errorsMark(), ctx = await kit.browser.newContext({viewport: PHONE, storageState: await kit.context.storageState()});
  const seq = new Sequence('phone', 'The site at a phone’s width', {viewport: PHONE});
  const {routes} = await everyRoute(kit.page), {openPage} = require('../support/browser.cjs'), p = await openPage(ctx);
  kit.pages.push(p);
  const problems = [];
  for (const [name, r] of routes) {
    await visit(p, kit.host.url, r);
    problems.push(...widthProblems(name, await widthFacts(p)));
    if (['home', 'results', 'provider', 'book', 'appointments', 'insurance-cards'].includes(name)) await seq.step(p, name, r.replace(/\?.*/, ''), {calls: []});
  }
  assert.deepEqual(problems, []);
  await visit(p, kit.host.url, '/');
  await act(p, seen(p.getByRole('button', {name: /menu/i})));
  const menu = p.getByRole('dialog');
  for (const name of ['My Visitwise', 'Well Guide', 'Appointment history', 'Care team', 'Sign out']) assert.ok(await seen(menu.getByRole('link', {name, exact: true}).or(menu.getByRole('button', {name, exact: true}))).count(), name + ' in the menu');
  await seq.step(p, 'menu', 'The menu button: the account and every directory', {calls: []});
  await act(p, seen(menu.getByRole('link', {name: 'Appointment history', exact: true})));
  assert.equal(pathOf(p), '/appointments');
  await ctx.close();
  noNewErrors(e0);
  seq.write();
});

test('home page: two rows of real clinicians, the city and visit-reason lists open in place, and every city link finds someone', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await go('/');
  const cards = page.locator('.pcard');
  assert.ok(await cards.count() >= 8);
  const titles = await page.locator('.section-title').allInnerTexts();
  if (titles.some(t => /^Highly rated/.test(t))) assert.ok(/\d\.\d\d/.test(await textOf(cards.first())), 'a “highly rated” row starts with a rated clinician');
  const cities = (await ok('locations.list')).metros;
  for (const c of cities) {
    const row = main().locator('summary, button').filter({hasText: new RegExp('^\\s*' + esc(c.name) + '\\s*$')}).first();
    await act(page, row);
    const links = await main().locator('a[href*="metro=' + c.id + '"]').locator('visible=true').evaluateAll(els => els.map(e => e.getAttribute('href')));
    assert.ok(links.length > 2, c.name + ' opens its links');
    const spec = /\/specialties\/([^?]+)/.exec(links[0]);
    if (spec) assert.ok((await ok('search', {specialty_id: decodeURIComponent(spec[1]), metro: c.id})).total > 0, links[0] + ' finds someone');
  }
  noNewErrors(e0);
});

// One statement that the site is a demonstration, in full, on two pages; every other page speaks as a booking site does.
const TEST_TALK = /simulat|demonstration|made up|scenario|synthetic|fictional|not a real|real (office|visit)|this run/i;
test('the demonstration is stated on About and in the Terms, which every footer links to, and on no other page', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), past = (await ok('appointments.list', {when: 'past'})).appointments, upcoming = (await ok('appointments.list', {when: 'upcoming'})).appointments;
  for (const r of ['/about', '/about/terms']) {
    await go(r);
    const t = await textOf(main());
    assert.match(t, /This is a demonstration site/, r);
    assert.match(t, /nothing you book, cancel or write here reaches a doctor’s office/, r);
    assert.match(t, /clinicians, practices and hospitals are real and come from public sources/, r);
    assert.match(t, /open times, cancellation terms, fees and questions before a visit are made up\. So are some of the insurance networks/, r);
  }
  const of = s => past.find(a => a.status === s), one = [of('no_show'), of('cancelled_by_practice'), past.find(a => a.moved_by_practice), past.find(a => a.fee), upcoming[0]].filter(Boolean);
  assert.ok(one.length >= 4, 'visits with a fee, a change and a cancellation');
  for (const r of ['/', '/search', '/doctor/' + upcoming[0].provider.id, '/practices/' + upcoming[0].practice.id, '/specialties', '/insurance', '/appointments', '/appointments?tab=past', '/messages', '/messages?n=400', '/well-guide', '/care-team', '/account/insurance',
    '/account/fees', '/account/settings', '/password', '/how-it-works', '/help', '/help/insurance', '/help/changes', '/about/listings', '/about/verified-reviews', '/about/press', '/about/careers', '/about/contact', '/about/practices', '/about/privacy',
    '/about/consumer-health', '/about/app', ...one.flatMap(a => ['/appointments/' + a.id]), '/appointments/' + upcoming[0].id + '/cancel']) {
    await go(r);
    const t = await textOf(page.locator('body')), hit = TEST_TALK.exec(t);
    assert.ok(!hit, r + ' says “' + (hit && t.slice(Math.max(0, hit.index - 60), hit.index + 60)) + '”');
    assert.equal(await page.locator('footer a[href="/about"]').filter({hasText: 'About this site'}).count(), 1, r + ' links to the statement');
  }
  noNewErrors(e0);
});

test('help: the search box filters the answers, topics open, and the listings page says what comes from public records', async () => {
  const {page} = kit, e0 = errorsMark();
  await go('/help');
  await page.getByRole('searchbox').or(page.getByRole('textbox', {name: /help/i})).first().fill('cancel');
  await page.keyboard.press('Enter');
  await idle(page);
  assert.match(await textOf(main()), /cancel/i);
  await go('/about');
  assert.match(await textOf(main()), /demonstration site/);
  await go('/about/listings');
  assert.match(await textOf(main()), /Open times, cancellation terms, fees and the questions before a visit are ours\. No practice has published them/);
  assert.match(await textOf(main()), /Centers for Medicare/);
  noNewErrors(e0);
});
