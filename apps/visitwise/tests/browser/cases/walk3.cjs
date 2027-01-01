'use strict';
// Third look by an agent that had not built the App (2027-01-01): a refused form on a phone, which of several places is meant, the count beside
// every filter option, the way back from the family page to a held time, and a map with nobody on it. tests/workflows/third-look.cjs
// has the App's side.
const test = require('node:test');
const assert = require('node:assert/strict');
const {VIEWPORT, openPage} = require('../support/browser.cjs');
const {startVisitwise} = require('../support/host.cjs');
const {kit, PORT, ok, fresh, esc, addDays, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, committed, mia, bookable, bookBtn, answerIntake, intakeFor, holdOnProfile, mark, visit, rowNames} = require('../support/kit.cjs');

const PHONE = {width: 390, height: 844};
const seen = l => l.locator('visible=true').first();
const care = () => seen(kit.page.getByRole('textbox', {name: 'Condition, procedure or doctor name'})), where = () => seen(kit.page.getByRole('textbox', {name: 'City, state or ZIP'}));
const write = (tool, args) => kit.page.evaluate(async ([t, a]) => { const {writeForm, read} = await import('/src/bridge.js'); await read('household.get', {}); await writeForm().submit(t, a); }, [tool, args]);
const total = async () => parseInt((await h1()).replace(/,/g, ''), 10);

// The errors a visitor can read now: in the window, not under anything, and whether the first one has the focus.
const errors = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('.field-error, .form-error, .conflict, .field-hint[role="alert"]')].filter(e => !e.hidden && e.offsetParent !== null && e.textContent.trim());
  return all.map(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, clear = y => { const at = document.elementFromPoint(x, y); return Boolean(at) && e.contains(at); };
    return {text: e.textContent.trim().slice(0, 200), inView: r.top >= 0 && r.bottom <= innerHeight && clear(r.top + 2) && clear(r.bottom - 2), focus: document.activeElement === e}; });
});
async function refusedInView(page, what, says) {
  const all = await errors(page);
  assert.equal(all.length, 1, what + ': one error, ' + JSON.stringify(all));
  assert.match(all[0].text, says, what);
  assert.deepEqual([all[0].inView, all[0].focus], [true, true], what + ': in view and with the focus, ' + JSON.stringify(all[0]));
}

test('a refused form on a phone scrolls to its error and sets the focus there, every form', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), people = (await ok('household.get')).patients, dialog = () => page.getByRole('dialog');
  await page.setViewportSize(PHONE);
  const open = async (path, button, n = 0) => { await go(path); await act(page, main().getByRole('button', {name: button}).nth(n)); };
  await open('/account/insurance', 'Add insurance');
  await act(page, dialog().getByRole('button', {name: 'Add this plan'}));
  await refusedInView(page, 'a card without a plan', /Choose a carrier and a plan/);
  // The App's own refusal: somebody on the card has such a plan already.
  const has = people.find(p => p.coverages.some(c => c.kind === 'medical')), cov = has.coverages.find(c => c.kind === 'medical'), plan = (await ok('plans.list')).plans.find(p => !['dental', 'vision'].includes(p.kind) && p.id !== cov.plan_id);
  const d = dialog();
  await d.getByRole('combobox', {name: 'Who is covered'}).selectOption(has.id);
  await d.getByRole('combobox', {name: 'Kind of plan'}).selectOption('medical');
  await d.getByRole('combobox', {name: 'Carrier'}).selectOption(plan.carrier_id);
  await d.getByRole('combobox', {name: 'Plan', exact: true}).selectOption(plan.id);
  await d.getByRole('textbox', {name: 'Member ID'}).fill('MED-4417');
  await act(page, d.getByRole('button', {name: 'Add this plan'}));
  await refusedInView(page, 'a card for somebody with a plan', new RegExp('^' + esc(has.first_name) + '.* already has a medical plan'));
  await open('/account/insurance', /^Edit/);
  await d.getByRole('textbox', {name: 'Member ID'}).fill('');
  await act(page, d.getByRole('button', {name: 'Save'}));
  await refusedInView(page, 'card details', /Enter the member ID/);
  await open('/account/family', 'Add a family member');
  await act(page, d.getByRole('button', {name: 'Add', exact: true}));
  await refusedInView(page, 'a family member', /Enter a first and a last name/);
  // Home and contact details.
  await go('/account/profile');
  for (const [i, label, wrong, says] of [[0, 'Phone', '12', /phone with its area code/], [1, 'Search near', '02139', /02139 is not in one of them/]]) {
    await act(page, main().getByRole('button', {name: 'Edit'}).nth(i));
    await d.getByLabel(label, {exact: true}).fill(wrong);
    await act(page, d.getByRole('button', {name: 'Save'}));
    await refusedInView(page, label, says);
    await d.getByLabel(label, {exact: true}).fill(i ? '90034' : '');
    assert.deepEqual(await errors(page), [], label + ': gone once it is right');
    await act(page, d.getByRole('button', {name: 'Never mind'}));
  }
  // The date filter of a search.
  await go('/search?specialty=dentists');
  await page.getByRole('button', {name: 'Date & time'}).click();
  const pop = page.locator('.filter-pop:visible');
  await pop.getByLabel('Only this day').check();
  await act(page, pop.getByRole('button', {name: 'Show results'}));
  await refusedInView(page, 'the date filter', /Choose a day first/);
  // Logged out: log in, a new password, and the sign-up form, where the App refuses a ZIP code; its message goes with that ZIP code.
  await write('session.sign_out', {});
  await go('/login');
  await main().getByRole('textbox', {name: 'Email'}).fill('');
  await act(page, main().locator('form').getByRole('button', {name: 'Log in'}));
  await refusedInView(page, 'log in', /Enter your email address/);
  await go('/password');
  await main().getByRole('textbox', {name: 'Email'}).fill('');
  await act(page, main().getByRole('button', {name: 'Send the link'}));
  await refusedInView(page, 'a forgotten password', /Enter your email address/);
  await page.setViewportSize(VIEWPORT);
  noNewErrors(e0);
});

test('a booking on a phone that the App refuses: the reason in view and with the focus', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), got = await bookable({after: 2});
  await page.setViewportSize(PHONE);
  await holdOnProfile(page, {provider: got.x.provider.id, location: got.x.location.id, patient: got.me, plan: got.cov.plan_id, reason: got.reason.id, slot: got.s.slot});
  await answerIntake(page, await intakeFor(got.x.provider.id));
  await kit.host.advanceMinutes(11);
  await act(page, bookBtn());
  await refusedInView(page, 'a hold that has ended', /Changed elsewhere|no longer held|hold/);
  await page.setViewportSize(VIEWPORT);
  noNewErrors(e0);
});

test('sign-up on a phone: the error in view, and the one about the ZIP code goes with that ZIP code', async () => {
  const other = await startVisitwise({seed: 'wren-halloway', port: PORT + 3}), context = await kit.browser.newContext({viewport: PHONE});
  try {
    const p = await openPage(context), form = p.locator('main form'), send = () => act(p, form.getByRole('button', {name: 'Sign up'})), zip = form.getByLabel('Home ZIP code', {exact: true});
    kit.pages.push(p);
    await p.goto(other.accessUrl);
    await visit(p, other.url, '/signup');
    await send();
    await refusedInView(p, 'sign-up, empty', /Enter your first and last name/);
    for (const [label, v] of [['First name', 'Ada'], ['Last name', 'Moss'], ['Email', 'ada.moss@example.com'], ['Date of birth', '1990-02-03'], ['Home ZIP code', '02139']]) await form.getByLabel(label, {exact: true}).fill(v);
    await form.getByLabel('Password').fill('long-enough-1');
    await form.getByLabel('Sex').selectOption('female');
    await form.getByLabel('I agree to the terms').check();
    for (const next of ['606', '60614']) {
      await zip.fill('02139');
      await send();
      await refusedInView(p, 'sign-up, ZIP code', /02139 is not in one of them/);
      await form.getByLabel('First name', {exact: true}).fill('Ada B');
      assert.equal((await errors(p)).length, 1, 'another field does not take it away');
      await zip.fill(next);
      assert.deepEqual(await errors(p), [], 'gone with 02139, now ' + next);
    }
    await send();
    await p.waitForURL(/\/account\/insurance$/);
  } finally { await context.close(); await other.close(); }
});

test('a name of several places: the nearest to home, said on the page, and the others one click away', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const look = async (text, how = () => where().press('Enter')) => { await go('/'); await where().fill(text); await act(page, {click: how}); await page.waitForURL(/\/search/); };
  for (const [zip, typed, label] of [['95112', 'Oakland', 'Oakland, CA'], ['95112', 'Richmond', 'Richmond, CA'], ['19103', 'wilmington', 'Wilmington, DE'], ['19103', 'Glendale', 'Glendale, NY'], ['85016', 'Florence', 'Florence, AZ'], ['85016', 'Phoenix', 'Phoenix, AZ']]) {
    await write('account.update', {home_zip: zip});
    await look(typed);
    assert.equal(await where().inputValue(), label, typed + ' from ' + zip);
    const others = (await ok('search', {city: typed})).place.others;
    assert.match(await textOf(main()), new RegExp('Showing ' + esc(label) + '\\. Not the one you meant\\? ' + esc(others[0].label)), typed);
  }
  await act(page, main().getByRole('link', {name: 'Phoenix, IL'}));
  assert.equal(await where().inputValue(), 'Phoenix, IL');
  // A new search from there stays there.
  await care().fill('Dentist');
  await act(page, {click: () => care().press('Enter')});
  assert.ok(paramsOf().get('specialty') || paramsOf().get('q'));
  assert.equal(await where().inputValue(), 'Phoenix, IL');
  // The list under the box has the nearest first; a longer name is not taken for the one that was typed.
  await write('account.update', {home_zip: '95112'});
  await go('/');
  await where().fill('Oakland');
  await page.getByRole('option', {name: /Oakland, CA/}).locator('visible=true').waitFor();
  assert.match((await page.getByRole('option').locator('visible=true').allInnerTexts())[0], /^Oakland, CA/);
  // An unfinished name that only one place has is that place; of several the page asks.
  await look('Oakland Garde');
  assert.equal(await where().inputValue(), 'Oakland Gardens, NY');
  await go('/');
  await where().fill('Oaklan');
  await act(page, seen(page.getByRole('button', {name: 'Find care'})));
  assert.equal(pathOf(), '/');
  await page.getByText('Which of these do you mean?').waitFor();
  await act(page, seen(page.getByRole('option', {name: /^Oakland, CA/})));
  assert.equal(await where().inputValue(), 'Oakland, CA');
  noNewErrors(e0);
});

test('the number beside a filter option is how many the page lists once it is chosen', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), chip = name => page.getByRole('button', {name, exact: true}).locator('visible=true').first(), pop = () => page.locator('.filter-pop:visible'), show = () => act(page, pop().getByRole('button', {name: 'Show results'}));
  let checked = 0;
  for (const path of ['/search?reason=annual-physical', '/search?reason=sore-throat&metro=san-antonio', '/search?q=rash&patient=' + mia().id]) {
    const numbers = async (name, sel) => { await go(path); await chip(name).click(); return pop().locator(sel).evaluateAll(els => els.map((e, i) => ({i, label: e.firstElementChild ? [...e.childNodes].map(n => n.textContent).join(' ') : e.textContent, n: e.querySelector('.count') ? Number(e.querySelector('.count').textContent.replace(/,/g, '')) : null})).filter(x => x.n !== null)); };
    for (const x of await numbers('In-person/video', '.filter-check')) { await go(path); await chip('In-person/video').click(); await act(page, pop().locator('.filter-check').nth(x.i)); assert.equal(await total(), x.n, path + ' ' + x.label); checked++; }
    for (const name of ['More filters', 'Date & time']) for (const x of await numbers(name, '.filter-check')) { await go(path); await chip(name).click(); await pop().locator('.filter-check').nth(x.i).click(); await show(); assert.equal(await total(), x.n, path + ' ' + x.label); checked++; }
    for (const label of ['Doctor’s gender', 'Languages spoken', 'Hospital']) {
      await go(path); await chip('More filters').click();
      const box = pop().getByRole('combobox', {name: label});
      if (!await box.count()) continue;
      const options = (await box.locator('option').evaluateAll(els => els.map(e => ({value: e.value, text: e.textContent})))).filter(o => o.value);
      for (const o of options.slice(0, 3)) { await go(path); await chip('More filters').click(); await pop().getByRole('combobox', {name: label}).selectOption(o.value); await show(); assert.equal(await total(), Number(/\((\d+)\)$/.exec(o.text)[1]), path + ' ' + o.text); checked++; }
    }
    // The specialties are those of the whole city, so no number stands beside them.
    await go(path); await chip('Specialty').click().catch(() => {});
    assert.equal(await pop().locator('.count').count(), 0, 'no number that the search does not keep');
  }
  assert.ok(checked > 40, checked + ' options');
  // The directory of doctors: while a name is typed, the numbers of all names are not shown.
  await go('/doctors?q=lee');
  assert.ok(!/\(\d/.test((await main().getByRole('combobox', {name: 'Specialty'}).locator('option').allTextContents()).join('')));
  await go('/search?q=rash&patient=' + mia().id);
  assert.match(await textOf(main().locator('.prow').first()), /Pediatrician/, 'for a child\'s rash, a pediatrician first');
  noNewErrors(e0);
});

test('from a booking to the family page and back: the held time is named there, and the person added is the patient', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), got = await bookable();
  await page.setViewportSize(PHONE);
  await holdOnProfile(page, {provider: got.x.provider.id, location: got.x.location.id, patient: got.me, plan: got.cov.plan_id, reason: got.reason.id, slot: got.s.slot});
  const booking = pathOf();
  assert.match(booking, /^\/book\//);
  await act(page, main().getByRole('link', {name: 'Add someone to your family'}));
  assert.equal(pathOf(), '/account/family');
  const note = main().locator('.back-to-booking');
  assert.match(await textOf(note), /^We hold \w+, \w+ \d+, \d{4} at .+ for you until \d+:\d\d [AP]M/);
  await act(page, main().getByRole('button', {name: 'Add a family member'}));
  const d = page.getByRole('dialog');
  await d.getByLabel('First name').fill('Noor'); await d.getByLabel('Last name').fill('Halim'); await d.getByLabel('Date of birth').fill('1991-04-05');
  await d.getByLabel('Sex').selectOption('female'); await d.getByLabel('Relationship').selectOption('other');
  const m = mark(page);
  await act(page, d.getByRole('button', {name: 'Add', exact: true}));
  const id = committed(page, m, 'patients.add').result.patient.id;
  await act(page, note.getByRole('link', {name: 'Back to your booking'}));
  assert.deepEqual([pathOf(), paramsOf().get('patient')], [booking, id]);
  assert.equal(await main().getByRole('radio', {name: /^Noor Halim/}).isChecked(), true);
  assert.match(await textOf(main().locator('.hold-bar')), /This time is held for you until/);
  // Without a booking there is nothing to go back to, and an address of another site is not taken for one.
  for (const path of ['/account/family', '/account/family?back=https%3A%2F%2Fexample.com%2Fbook%2Fx', '/account/family?back=%2F%2Fexample.com']) { await go(path); assert.equal(await note.count(), 0, path); }
  await page.setViewportSize(VIEWPORT);
  noNewErrors(e0);
});

test('a map with nobody on it names the town that was looked at, or the towns around it', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), names = () => page.locator('.map-labels .map-place:not(.is-culled):not(.is-minor)').evaluateAll(els => els.map(e => e.textContent));
  let empties = 0;
  for (const m of (await ok('locations.list')).metros) for (const c of [...m.cities].sort((a, b) => a.provider_count - b.provider_count).slice(0, 3).concat(m.id === 'phoenix' ? [{name: 'Mesa'}] : [])) {
    // A specialty few have, so that most of these lists are empty.
    await go('/search?specialty=' + (c.name === 'Mesa' ? 'dentists' : 'neurosurgeons') + '&metro=' + m.id + '&city=' + encodeURIComponent(c.name));
    if (await total()) continue;
    empties++;
    await page.waitForFunction(async () => { const {mapsSettled} = await import('/src/map.js'); await mapsSettled(); return true; });
    const shown = await names();
    assert.ok(shown.length >= 2, m.id + ' ' + c.name + ' names ' + JSON.stringify(shown));
    if (c.name === 'Mesa') assert.ok(shown.includes('Mesa') && shown.some(n => ['Gilbert', 'Tempe', 'Chandler'].includes(n)), 'Mesa: ' + shown.join(', '));
  }
  assert.ok(empties > 5, empties + ' empty maps');
  noNewErrors(e0);
});

test('a practice shows the stars its clinicians have, and says that there are none only where there are none', async () => {
  await fresh();
  const e0 = errorsMark(), rated = (await ok('search', {metro: 'la', sort: 'rating', include_later: true})).results.filter(r => r.provider.review_count > 0).slice(0, 4);
  assert.ok(rated.length, 'rated clinicians');
  for (const {provider: p} of rated) {
    await go('/practices/' + p.practice.id);
    const card = main().locator('.dir-card', {has: kit.page.locator('a[href*="/doctor/' + p.id + '"]')});
    assert.match(await textOf(card), new RegExp(p.review_count.toLocaleString('en-US') + ' reviews?'), p.display_name);
    assert.doesNotMatch(await textOf(card), /No reviews yet/);
  }
  noNewErrors(e0);
});
