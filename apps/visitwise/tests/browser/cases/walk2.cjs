'use strict';
// Second walk by an agent that had not built the App (2027-01-01): who a search is for, a password asked for while logged out, the sign-up
// form, towns outside our area, and what was left of the first walk. tests/workflows/second-walk.cjs has the App's side.
const test = require('node:test');
const assert = require('node:assert/strict');
const {VIEWPORT, openPage} = require('../support/browser.cjs');
const {startVisitwise} = require('../support/host.cjs');
const {kit, PORT, ok, fresh, esc, addDays, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, committed, bookCard, bookBtn, dayCell, rowNames, holder, mia, pickSlot, bookable, holdOnProfile, localDateOf, mark, idle, visit} = require('../support/kit.cjs');

const seen = l => l.locator('visible=true').first();
const care = () => seen(kit.page.getByRole('textbox', {name: 'Condition, procedure or doctor name'})), where = () => seen(kit.page.getByRole('textbox', {name: 'City, state or ZIP'}));
const write = (tool, args) => kit.page.evaluate(async ([t, a]) => { const {writeForm, read} = await import('/src/bridge.js'); await read('household.get', {}); await writeForm().submit(t, a); }, [tool, args]);
const empty = () => main().locator('[data-empty]'), chips = () => main().locator('.reason-chip').evaluateAll(els => els.map(e => e.textContent));
const look = async text => { await go('/'); await care().fill(text); await act(kit.page, {click: () => care().press('Enter')}); assert.equal(pathOf(), '/search', text); };

test('a checkup for an adult: primary care first, no pediatrician, and the reasons of the kind of doctor meant', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), me = holder(), kid = mia();
  const PED = (await ok('search', {specialty_id: kit.PED, metro: 'la', patient_id: kid.id})).results[0].provider.id;
  for (const words of ['checkup', 'sore throat']) {
    await look(words);
    const names = await rowNames(page), r = await ok('search', {visit_reason_id: paramsOf().get('reason'), date_from: kit.TODAY, date_to: addDays(kit.TODAY, 12)});
    assert.deepEqual(names, r.results.map(x => x.provider.display_name), words);
    assert.ok(r.results[0].provider.specialties.some(s => s.id === 'primary-care-doctors'), words);
    assert.match(await textOf(main()), /Primary care doctors come first\./);
    assert.ok(!(await chips()).some(c => /pediatric|child|newborn/i.test(c)), words + ': ' + (await chips()).slice(0, 4));
  }
  await go('/search?reason=annual-physical&patient=' + kid.id);
  assert.match((await chips())[0], /Annual Pediatric Checkup/);
  assert.match(await textOf(main()), /Those who see children come first\./);
  // A pediatrician's page chooses a child; an adult is told, and cannot be picked when booking.
  await go('/doctor/' + PED);
  assert.ok(!(await bookCard().getByRole('combobox', {name: 'Plan and patient'}).evaluate(s => s.selectedOptions[0].textContent)).includes(me.first_name), 'a child is the patient');
  assert.equal(await bookCard().locator('[data-note="age"]').count(), 0);
  const slot = await pickSlot(PED, (await ok('providers.get', {provider_id: PED})).locations[0].id, {visitType: 'in_person'});
  await go('/doctor/' + PED + '?patient=' + me.id + '&day=' + slot.date + '&from=' + slot.date);
  assert.match(await textOf(bookCard().locator('[data-note="age"]')), new RegExp('Visitwise books a pediatrician for patients up to 21\\. ' + me.first_name + ' is \\d+'));
  await act(page, bookCard().locator('.slot-btn').first());
  await page.waitForURL(/\/book\//);
  const people = page.getByRole('region', {name: 'Who the visit is for'});
  assert.equal(await people.getByRole('radio', {name: new RegExp('^' + esc(me.first_name + ' ' + me.last_name))}).isDisabled(), true);
  assert.equal(await people.locator('input:checked').count(), 0, 'nobody is chosen for them');
  assert.match(await textOf(people), /for patients up to 21/);
  await act(page, people.getByRole('radio', {name: new RegExp('^' + esc(kid.first_name))}));
  assert.equal(await people.getByRole('radio', {name: new RegExp('^' + esc(kid.first_name))}).isChecked(), true);
  noNewErrors(e0);
});

test('phrases: the word that is known counts, a child or teen word says who it is for, and both survive a filter', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await write('account.update', {home_zip: '78210'});
  for (const [words, said] of [['child psychologist', /Showing psychologists for “child psychologist”\. Those who see children come first|Showing psychologists for “child psychologist”/], ['glasses for kids', /Showing visits for .*glasses.* for “glasses for kids”/], ['kid has a fever', null]]) {
    await look(words);
    assert.ok(!await empty().count(), words);
    if (said) { assert.match(await textOf(main()), said); assert.equal(paramsOf().get('q'), words); }
  }
  await look('teen therapist');
  await act(page, page.getByRole('toolbar', {name: 'Filters'}).getByRole('button', {name: /^Sort/}));
  await act(page, page.getByRole('radio', {name: 'Distance'}).or(page.getByRole('menuitem', {name: 'Distance'})).or(page.getByRole('menuitemradio', {name: 'Distance'})).first());
  assert.match(await textOf(main()), /for “teen therapist”/);
  noNewErrors(e0);
});

test('a forgotten password, logged out: the message is in the mailbox, and whoever has its link goes on', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), email = kit.H.account.email, before = (await ok('account.get')).account.password_updated_at;
  await write('session.sign_out', {});
  await go('/login');
  await act(page, main().getByRole('link', {name: 'Forgot your password?'}));
  await main().getByRole('textbox', {name: 'Email'}).fill(email);
  await act(page, main().getByRole('button', {name: 'Send the link'}));
  const said = await textOf(main());
  assert.match(said, /sent a link to the email address you gave.*in your mailbox/s);
  assert.ok(!said.includes(email));
  await act(page, main().getByRole('button', {name: 'I have the link'}));
  await main().getByLabel('New password', {exact: true}).fill('new-long-password-1');
  await main().getByLabel('New password again').fill('new-long-password-1');
  const m = mark(page);
  await act(page, main().getByRole('button', {name: /^Save the new/}));
  committed(page, m, 'session.reset_password');
  assert.notEqual((await ok('account.get')).account.password_updated_at, before);
  // The link works once.
  await go('/password?step=new');
  assert.match(await textOf(main()), /This link has ended/);
  noNewErrors(e0);
});

test('sign-up: 18 or older, and each mistake names its field, says what to do, and goes once it is right', async () => {
  const other = await startVisitwise({seed: 'wren-halloway', port: PORT + 3}), context = await kit.browser.newContext({viewport: VIEWPORT});
  try {
    const p = await openPage(context), form = p.locator('main form'), said = p.locator('main [role="alert"]').locator('visible=true'), field = name => form.getByLabel(name, {exact: true}), send = () => act(p, form.getByRole('button', {name: 'Sign up'}));
    kit.pages.push(p);
    await p.goto(other.accessUrl);
    await visit(p, other.url, '/signup');
    for (const [label, v] of [['First name', 'Ada'], ['Last name', 'Moss'], ['Email', 'ada.moss@example.com'], ['Date of birth', '2015-06-01'], ['Home ZIP code', '02139'], ['Phone', '773']]) await field(label).fill(v);
    await form.getByLabel('Password').fill('long-enough-1');
    await form.getByLabel('Sex').selectOption('female');
    for (const [wrong, fix] of [[/18 or older.*parent/, () => field('Date of birth').fill('1990-02-03')], [/phone with its area code/, () => field('Phone').fill('773-555-0142')], [/Agree to the terms/, () => form.getByLabel('I agree to the terms').check()]]) {
      await send();
      assert.match(await textOf(said), wrong);
      await field('First name').fill('Ada B');
      assert.match(await textOf(said), wrong, 'another field does not take the remark away');
      await fix();
      assert.equal(await said.count(), 0, 'gone once it is right: ' + wrong);
    }
    await send();
    assert.match(await textOf(said), /^Home ZIP code: .*ten city areas, and 02139 is not in one of them/);
    await field('Home ZIP code').fill('60614');
    await send();
    await p.waitForURL(/\/account\/insurance$/);
    const r = await other.agent.call('visitwise.account.get', {});
    assert.equal(r.account.phone, '(773) 555-0142');
  } finally { await context.close(); await other.close(); }
});

test('one card for the family: ticked once, and everyone has it', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), people = (await ok('household.get')).patients, plan = (await ok('plans.list')).plans.find(p => p.kind === 'vision' && p.provider_count !== 0) || (await ok('plans.list')).plans.find(p => p.kind === 'vision');
  const free = people.filter(p => !p.coverages.some(c => c.kind === 'vision'));
  assert.ok(free.length > 1);
  await go('/account/insurance');
  await act(page, page.getByRole('button', {name: 'Add insurance'}));
  const d = page.getByRole('dialog', {name: 'Add insurance'});
  assert.ok(!/photo/i.test(await textOf(d)), 'nothing that cannot be done is offered here');
  await d.getByRole('combobox', {name: 'Who is covered'}).selectOption(free[0].id);
  for (const x of free.slice(1)) await d.getByRole('checkbox', {name: new RegExp('^' + esc(x.first_name + ' ' + x.last_name))}).check();
  await d.getByRole('combobox', {name: 'Kind of plan'}).selectOption('vision');
  await d.getByRole('combobox', {name: 'Carrier'}).selectOption(plan.carrier_id);
  await d.getByRole('combobox', {name: 'Plan', exact: true}).selectOption(plan.id);
  await d.getByRole('textbox', {name: 'Member ID'}).fill('VIS-4417');
  const m = mark(page);
  await act(page, d.getByRole('button', {name: 'Add this plan'}));
  assert.deepEqual(committed(page, m, 'insurance.set').result.also.map(x => x.patient_id), free.slice(1).map(x => x.id));
  assert.equal((await ok('insurance.cards')).cards.filter(c => c.member_id === 'VIS-4417').length, free.length);
  noNewErrors(e0);
});

test('a town outside our area: who is within ten miles, or that we do not cover it and where the nearest place is', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), places = require('../../../data/places.json').places.filter(p => p.outside);
  assert.ok(places.length, 'data/places.json lists towns outside');
  const at = (name, metro) => places.find(p => p.name === name && p.metro_id === metro);
  for (const [name, metro] of [['Plano', 'dallas'], ['Camden', 'philadelphia'], ['Jersey City', 'nyc'], ['Fremont', 'san-jose'], ['New Braunfels', 'san-antonio']]) assert.ok(at(name, metro), name);
  await go('/');
  await care().fill('Dentist');
  await seen(page.getByRole('option', {name: 'Dentist', exact: true})).click();
  await where().fill('Plano');
  await seen(page.getByRole('option', {name: /Plano, TX/})).click();
  await act(page, seen(page.getByRole('button', {name: 'Find care'})));
  const r = await ok('search', {specialty_id: 'dentists', city: 'Plano', metro: 'dallas', date_from: kit.TODAY, date_to: addDays(kit.TODAY, 12)});
  assert.equal(r.place.outside, true);
  const text = await textOf(main());
  if (r.total) assert.match(text, /Plano, TX is outside the area we cover\. These are the nearest within 10 miles/);
  else assert.match(text, new RegExp('We do not cover Plano yet.*nearest place we cover is ' + esc(r.place.nearest.label), 's'));
  // Far enough that nobody is within ten miles.
  let far = null;
  for (const p of places.filter(x => x.metro_id === 'san-antonio')) { const x = await ok('search', {specialty_id: 'dentists', city: p.name, metro: p.metro_id}); if (!x.total && x.none_found.because === 'place') { far = x; break; } }
  assert.ok(far, 'a town with nobody near');
  await go('/search?specialty=dentists&metro=san-antonio&city=' + encodeURIComponent(far.place.city));
  assert.match(await textOf(empty()), new RegExp('We do not cover ' + esc(far.place.city) + ' yet'));
  await act(page, empty().getByRole('link', {name: 'Look around ' + far.place.nearest.label}));
  assert.ok(!await empty().count(), 'the link leads to somebody');
  noNewErrors(e0);
});

test('what was left: whose times these are, a plan nobody takes, the expanded map, plan names on a phone', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), got = await bookable();
  await go('/doctor/' + got.x.provider.id);
  assert.match(await textOf(bookCard()), /Open times are Visitwise’s own/);
  assert.ok(!/open time at this office/.test(await textOf(main())));
  await holdOnProfile(page, {provider: got.x.provider.id, location: got.x.location.id, patient: got.me, plan: got.cov.plan_id, reason: got.reason.id, slot: got.s.slot});
  assert.match(await textOf(page.getByRole('complementary', {name: 'Visit summary'})), /Open times are Visitwise’s own/);
  // Nobody takes this plan at all: no dates, and no later ones to try.
  const plan = (await ok('plans.list', {metro: 'la'})).plans.find(p => !p.provider_count);
  await go('/search?specialty=dermatologists&metro=la&plan=' + plan.id);
  assert.equal(await empty().getAttribute('data-because'), 'plan');
  assert.ok(!/between|next two weeks/i.test(await textOf(empty())), await textOf(empty()));
  // The expanded map fits the window, and every number on it is in view.
  await page.setViewportSize({width: 1280, height: 900});
  for (const metro of ['la', 'san-antonio', 'nyc']) {
    await go('/search?specialty=dentists&view=map&metro=' + metro);
    const out = await page.locator('.map-col .pin').evaluateAll(els => els.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight || r.top < 0; }).length);
    assert.equal(out, 0, metro + ': numbers below the edge');
    assert.ok(await page.locator('.map-col').evaluate(e => e.getBoundingClientRect().bottom) <= 901, metro);
  }
  await page.setViewportSize({width: 390, height: 844});
  await go('/search?specialty=dentists');
  await act(page, seen(page.getByRole('button', {name: 'Insurance plan'})));
  const cut = await page.getByRole('dialog').locator('.plan-onfile .chip, .plan-plans .plan-row').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth).map(e => e.textContent));
  assert.deepEqual(cut, [], 'no plan name is cut off');
  await page.setViewportSize(VIEWPORT);
  noNewErrors(e0);
});
