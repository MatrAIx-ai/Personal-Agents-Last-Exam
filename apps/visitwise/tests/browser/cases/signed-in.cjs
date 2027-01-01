'use strict';
// What a signed-in look at the reference (2027-01-01) changed: the account menu, the Well Guide, Recently saved apart from the
// care team, the order of Settings, the Share list, Map and List on a phone, and Browse. tests/workflows/well-guide.cjs has the
// Well Guide's list for every account.
const test = require('node:test');
const assert = require('node:assert/strict');
const {VIEWPORT} = require('../support/browser.cjs');
const {kit, ok, fresh, esc, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, committed, holder, mia, savedIds, mark, idle} = require('../support/kit.cjs');

const PHONE = {width: 390, height: 844};
const seen = l => l.locator('visible=true').first();
const total = async () => parseInt((await h1()).replace(/,/g, ''), 10);
const WELL = id => /-well-baby-checkup$/.test(id) || ['well-child-checkup', 'annual-pediatric-checkup', 'pediatric-annual-physical', 'adolescent-annual-check-up', 'annual-physical', 'annual-check-up'].includes(id);
const IS = {physical: id => ['annual-physical', 'annual-check-up'].includes(id), well: WELL, dental: id => ['dental-cleaning', 'childs-dental-checkup'].includes(id), eye: id => ['eye-exam', 'diabetic-eye-exam'].includes(id), skin: id => id === 'skin-check'};

test('account menu: My Visitwise, Well Guide, Appointment history and Settings first, then the other pages, then Sign out', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const WANT = ['My Visitwise', 'Well Guide', 'Appointment history', 'Settings', 'Care team', 'Messages', 'Insurance', 'Family', 'Reviews', 'Fees', 'Profile', 'Sign out'];
  const clean = xs => xs.map(t => t.replace(/\s*\d+\+?$/, '').trim());
  for (const [name, path, own] of [['My Visitwise', '/', 'Your next visits'], ['Well Guide', '/well-guide', 'Well Guide'], ['Appointment history', '/appointments', 'Appointments'], ['Settings', '/account/settings', 'Settings']]) {
    await go('/help');
    await act(page, seen(page.getByRole('button', {name: holder().first_name})));
    assert.deepEqual(clean(await page.getByRole('menuitem').locator('visible=true').allInnerTexts()), WANT);
    await act(page, seen(page.getByRole('menuitem', {name, exact: true})));
    assert.equal(pathOf(), path, name);
    assert.ok(await seen(main().getByRole('heading', {name: own})).isVisible(), name + ' opens ' + own);
  }
  assert.deepEqual(clean(await page.getByRole('navigation', {name: 'Your account'}).getByRole('link').allInnerTexts()), WANT.slice(0, -1), 'the same beside the account pages');
  // Browse: the nine directories first, then the specialties people look for most.
  await go('/');
  await act(page, seen(page.getByRole('button', {name: 'Browse'})));
  const browse = await page.locator('.browse-panel a').allInnerTexts();
  assert.deepEqual(browse.slice(0, 9), ['specialties', 'doctors', 'practices', 'hospitals', 'insurances', 'locations', 'conditions', 'procedures', 'treatments'].map(x => 'Browse ' + x));
  assert.ok(browse.length > 20 && browse.includes('Dentists') && browse.at(-1) === 'See all specialties A–Z');
  const at = sel => page.locator(sel).first().evaluate(e => e.getBoundingClientRect().left);
  assert.ok(await at('.browse-dirs') < await at('.browse-col'), 'at the left');
  noNewErrors(e0);
});

test('Well Guide: for each of the family the last visit of each kind as the App has it, a search that finds somebody, and no advice', async () => {
  await fresh();
  const {page, H} = kit, e0 = errorsMark(), finished = (await ok('appointments.list', {when: 'past', status: 'completed'})).appointments, booked = (await ok('appointments.list', {when: 'upcoming'})).appointments;
  await go('/well-guide');
  const day = a => new Date(a.start.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
  let withVisit = 0, without = 0;
  for (const p of H.patients) {
    const card = page.locator('.guide-card[data-id="' + p.id + '"]'), keys = p.age < 18 ? ['well', 'dental', 'eye'] : ['physical', 'dental', 'eye', 'skin'];
    assert.deepEqual(await card.locator('.guide-line').evaluateAll(els => els.map(e => e.dataset.care)), keys, p.first_name);
    let done = 0;
    for (const k of keys) {
      const line = card.locator('[data-care="' + k + '"]'), of = list => list.filter(a => a.patient.id === p.id && IS[k](a.visit_reason.id)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)), last = of(finished).at(-1), next = of(booked)[0], text = await textOf(line);
      if (last) { done++; withVisit++; assert.ok(text.includes('Last visit ' + day(last) + ' with ' + last.provider.display_name), p.first_name + ' ' + k + ': ' + text); assert.equal(await line.locator('a[href="/appointments/' + last.id + '"]').count(), 1); }
      else { without++; assert.match(text, /No visit here yet/, p.first_name + ' ' + k); }
      assert.equal(text.includes('Booked for'), Boolean(next), p.first_name + ' ' + k);
      if (next) assert.ok(text.includes('Booked for ' + day(next)));
    }
    assert.ok((await textOf(card)).includes(done + ' of ' + keys.length + ' with a visit here'), p.first_name);
    assert.equal(await card.getByRole('progressbar').getAttribute('aria-valuenow'), String(done));
  }
  assert.ok(withVisit && without, 'both kinds of line');
  // General wording: no interval, nothing anybody is told to do, and where the page's knowledge ends.
  const text = await textOf(main());
  assert.ok(!/\b(you should|recommend|overdue|every (year|six|\d)|once a year|yearly|due)\b/i.test(text), text);
  assert.match(text, /knows only the visits booked here.*does not say who needs which visit, or how often/);
  // The buttons search for that visit, for that person.
  for (const [p, k, reason] of [[holder(), 'eye', 'eye-exam'], [mia(), 'well', 'well-child-checkup']]) {
    await go('/well-guide');
    await act(page, page.locator('.guide-card[data-id="' + p.id + '"] [data-care="' + k + '"]').getByRole('link', {name: new RegExp('^Look for .* for ' + esc(p.first_name) + '$')}));
    assert.deepEqual([pathOf(), paramsOf().get('reason')], ['/search', reason]);
    assert.ok(await total() > 0, k + ' for ' + p.first_name + ' finds somebody');
  }
  // In short on My Visitwise.
  await go('/');
  const short = main().locator('.home-guide');
  assert.match(await textOf(short), new RegExp('^Well Guide Open the guide ' + esc(holder().first_name) + ': \\d of 4 with a visit here'));
  await act(page, short.getByRole('link', {name: 'Open the guide'}));
  assert.equal(pathOf(), '/well-guide');
  noNewErrors(e0);
});

test('a saved doctor stands under Recently saved, above the Well Guide, and not in the care team until there is a visit', async () => {
  await fresh();
  const {page, H} = kit, e0 = errorsMark(), known = (await ok('care_team.get')).clinicians, prov = (await ok('search', {zip: H.home_zip})).results.map(r => r.provider).find(p => !known.some(c => c.provider.id === p.id));
  await go('/doctor/' + prov.id);
  const m = mark(page);
  await act(page, page.getByRole('dialog', {name: prov.display_name}).getByRole('button', {name: /^Saved?$/}));
  committed(page, m, 'saved.add');
  assert.match(await textOf(page.locator('.toast')), /Saved\. You find it on My Visitwise/);
  for (const width of [1280, 390]) {
    await page.setViewportSize({width, height: 900});
    await go('/');
    const recent = main().locator('.home-recent'), team = main().locator('.home-team');
    assert.equal(await recent.locator('.saved-name').first().innerText(), prov.display_name, 'the newest first');
    assert.ok(!(await textOf(team)).includes(prov.display_name));
    const seenBefore = known.filter(c => c.visit_count || c.next_visit).map(c => c.provider.display_name);
    for (const n of await team.locator('.saved-name').allInnerTexts()) assert.ok(seenBefore.includes(n), n + ' has been visited');
    // One section never lies on another, and Recently saved is above the Well Guide.
    const boxes = await main().locator('.mine-cols > section').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return {name: e.className, l: r.left, r: r.right, t: r.top, b: r.bottom}; }));
    for (const a of boxes) for (const b of boxes) if (a !== b) assert.ok(a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1, width + ' px: ' + a.name + ' over ' + b.name);
    const top = n => boxes.find(b => b.name === n).t;
    assert.ok(top('home-recent') < top('home-guide'));
  }
  await page.setViewportSize(VIEWPORT);
  await go('/care-team');
  const part = name => main().locator('.team-part').filter({has: page.getByRole('heading', {name, level: 2})});
  assert.equal(await part('Recently saved').locator('[data-id="' + prov.id + '"]').count(), 1);
  assert.equal(await part('Doctors your family visits').locator('[data-id="' + prov.id + '"]').count(), 0);
  assert.equal(await main().locator('.team-row').count(), known.length + 1);
  noNewErrors(e0);
});

test('Settings in the reference’s order; Permissions says that it is not here; the others open what they name', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await go('/account/settings');
  assert.deepEqual(await main().locator('.card h2').allInnerTexts(), ['Personal information', 'Family members', 'Login and security', 'Notifications', 'Permissions', 'Insurance & ID cards', 'Privacy']);
  await act(page, main().getByRole('button', {name: 'See permissions'}));
  assert.match(await textOf(page.getByRole('dialog')), /Permissions are not available here.*does not ask your device for anything/s);
  await act(page, page.getByRole('dialog').getByRole('button', {name: 'OK'}));
  for (const [name, path] of [['See and change', '/account/profile'], ['See your family', '/account/family'], ['Change your password', '/password'], ['See your cards', '/account/insurance'], ['Your privacy choices', '/privacy-choices']]) {
    await go('/account/settings');
    await act(page, main().getByRole('link', {name, exact: true}));
    assert.equal(pathOf(), path, name);
  }
  noNewErrors(e0);
});

test('Share: Copy link copies this profile’s address, the other four say that they are not here', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), id = savedIds()[0];
  for (const size of [VIEWPORT, PHONE]) {
    await page.setViewportSize(size);
    await go('/doctor/' + id + '?reason=annual-physical');
    const open = () => act(page, seen(page.getByRole('button', {name: 'Share', exact: true})));
    await open();
    assert.deepEqual(await page.getByRole('menuitem').locator('visible=true').allInnerTexts(), ['Copy link', 'Messages', 'WhatsApp', 'Email', 'Messenger']);
    assert.ok(await page.getByRole('menuitem', {name: 'Messenger'}).evaluate(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'inside the window');
    await act(page, page.getByRole('menuitem', {name: 'Copy link'}));
    assert.match(await textOf(page.locator('.toast')), /Link to this profile copied/);
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), kit.host.url + '/doctor/' + id, 'the profile, and nothing about who looks or why');
    for (const app of ['Messages', 'WhatsApp', 'Email', 'Messenger']) {
      await open();
      await act(page, page.getByRole('menuitem', {name: app}));
      const said = page.getByRole('dialog', {name: 'Sharing by ' + app + ' is not available here'});
      assert.match(await textOf(said), /Copy link/);
      await act(page, said.getByRole('button', {name: 'OK'}));
    }
  }
  await page.setViewportSize(VIEWPORT);
  noNewErrors(e0);
});

test('results on a phone: Map shows the map of the same search, List goes back; a wide window has neither button', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), list = () => main().locator('.results-list'), map = () => main().locator('.map-col'), button = name => page.getByRole('toolbar', {name: 'Filters'}).getByRole('button', {name, exact: true});
  await page.setViewportSize(PHONE);
  await go('/search?specialty=dentists&sort=distance');
  const n = await total();
  assert.deepEqual([await list().isVisible(), await map().isVisible(), await button('List').count()], [true, false, 0]);
  assert.ok(await button('Map').evaluate(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'in sight without scrolling the filters');
  await act(page, button('Map'));
  assert.deepEqual([paramsOf().get('view'), paramsOf().get('sort'), await list().isVisible(), await map().isVisible(), await button('Map').count()], ['map', 'distance', false, true, 0]);
  assert.equal(await page.locator('.map-col .pin').count(), Math.min(10, n), 'the same page’s clinicians');
  assert.equal(await page.getByRole('button', {name: 'Show list'}).locator('visible=true').count(), 0, 'one way back, not two');
  await act(page, button('List'));
  assert.deepEqual([paramsOf().get('view'), await total(), await list().isVisible()], [null, n, true]);
  await page.goBack(); await idle(page);
  assert.ok(await map().isVisible(), 'the browser’s Back works between the two');
  await page.setViewportSize(VIEWPORT);
  await go('/search?specialty=dentists');
  assert.ok(!await button('Map').isVisible() && await list().isVisible() && await map().isVisible());
  noNewErrors(e0);
});
