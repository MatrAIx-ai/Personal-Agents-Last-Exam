'use strict';
// What a first-time visitor ran into on the pages (an outside tester's walk of 2027-01-01), in the order of a visit: looking
// for someone, the profile, booking, one's visits, the account. tests/workflows/walk.cjs has the same findings in the App.
const test = require('node:test');
const assert = require('node:assert/strict');
const {kit, ok, fresh, esc, addDays, timeText, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, committed, bookCard, bookBtn, alertFor, dayCell, rowNames, holder, mia, coverageOn, openDays, pickSlot, bookable, bookOne,
  holdOnProfile, intakeFor, answerIntake, localDateOf, mark, idle} = require('../support/kit.cjs');

const seen = l => l.locator('visible=true').first();
const care = () => seen(kit.page.getByRole('textbox', {name: 'Condition, procedure or doctor name'})), where = () => seen(kit.page.getByRole('textbox', {name: 'City, state or ZIP'}));
const chip = name => kit.page.getByRole('toolbar', {name: 'Filters'}).getByRole('button', {name}).first();
const option = name => seen(kit.page.getByRole('option', {name}));
const logOut = async () => { await kit.page.evaluate(async () => { const {writeForm} = await import('/src/bridge.js'); const {read} = await import('/src/bridge.js'); await read('household.get', {}); await writeForm().submit('session.sign_out', {}); }); };
const empty = () => main().locator('[data-empty]');

test('search words: what people say leads to who they mean, Enter takes the marked suggestion, and unknown words say so', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  for (const [typed, key, id, name] of [['gynecologist', 'specialty', 'obgyns', 'OB-GYN'], ['heart doctor', 'specialty', 'cardiologists', 'Cardiologist'], ['ear infec', 'reason', 'ear-infection', 'Earache or ear infection'], ['vaccines', 'reason', 'flu-shot', 'Flu shot']]) {
    await go('/');
    await care().fill(typed);
    await page.locator('.suggest-item.is-hot', {hasText: name}).first().waitFor();
    await act(page, {click: () => care().press('Enter')});
    assert.equal(pathOf(), '/search', typed);
    assert.equal(paramsOf().get(key), id, typed);
    assert.ok((await rowNames(page)).length, typed + ' finds someone');
    assert.equal(await care().inputValue(), name);
  }
  // Pressed before any suggestion is there, and in an address.
  await go('/');
  await care().fill('kids doctor');
  await act(page, {click: () => care().press('Enter')});
  assert.equal(paramsOf().get('specialty'), 'pediatricians');
  await go('/search?q=gynecologist&zip=' + kit.H.home_zip);
  assert.match(await textOf(main()), /Showing OB-GYNs for “gynecologist”/);
  // A last name stays a name; a word that means nothing says so in the list and on the page.
  const last = (await ok('search', {metro: 'la', specialty_id: 'dermatologists'})).results.map(r => r.provider.last_name).find(n => /^[A-Z][a-z]{4,}$/.test(n || ''));
  await go('/');
  await care().fill(last);
  await act(page, {click: () => care().press('Enter')});
  assert.equal(paramsOf().get('q'), last);
  await go('/');
  await care().fill('qwertyuiop');
  await page.getByText('We know no specialty, condition or name like “qwertyuiop”').waitFor();
  await act(page, {click: () => care().press('Enter')});
  assert.equal(await empty().getAttribute('data-because'), 'unknown_words');
  assert.match(await textOf(empty()), /Nothing here is called “qwertyuiop”/);
  noNewErrors(e0);
});

test('search places: a town means ten miles around it, a neighborhood is known, and a name two cities have is explained', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), look = async text => { await go('/'); await care().fill('Dentist'); await seen(page.getByRole('option', {name: 'Dentist', exact: true})).click(); await where().fill(text); await act(page, {click: () => where().press('Enter')}); if (pathOf() !== '/search') await act(page, seen(page.getByRole('button', {name: 'Find care'}))); };
  await look('Santa Monica');
  const r = await ok('search', {specialty_id: 'dentists', city: 'Santa Monica', metro: 'la', date_from: kit.TODAY, date_to: addDays(kit.TODAY, 12)});
  assert.ok(r.total > 2);
  assert.match(await h1(), new RegExp('^' + r.total + ' Provider'));
  await chip('Distance').click();
  const distance = page.locator('.filter-pop:visible');
  assert.equal(await distance.getByRole('radio', {name: 'Within 10 miles (usual)'}).isChecked(), true);
  await act(page, distance.getByRole('radio', {name: 'Only in Santa Monica'}));
  const only = await ok('search', {specialty_id: 'dentists', city: 'Santa Monica', metro: 'la', city_only: true, date_from: kit.TODAY, date_to: addDays(kit.TODAY, 12)});
  if (only.total) assert.match(await h1(), new RegExp('^' + only.total + ' Provider')); else assert.match(await textOf(empty()), /No office in Santa Monica/);
  await go('/search?city=Brooklyn&metro=nyc');
  await chip('Distance').click();
  assert.equal(await page.locator('.filter-pop:visible').getByRole('radio', {name: 'Anywhere in Brooklyn'}).isChecked(), true);
  await look('Glendale');
  assert.match(await textOf(main()), /Showing Glendale, CA, the one near you\. Not the one you meant\?/);
  const left = async l => Math.round((await l.boundingBox()).x);
  assert.equal(await left(main().locator('.results-said').first()), await left(main().locator('.results-count')), 'in line with the count above it');
  await act(page, main().getByRole('link', {name: 'Glendale, AZ'}));
  assert.equal(paramsOf().get('metro'), 'phoenix');
  await go('/');
  await where().fill('Atlantis');
  await act(page, seen(page.getByRole('button', {name: 'Find care'})));
  assert.match(await textOf(page.locator('.sb-error:visible')), /We do not know this place/);
  noNewErrors(e0);
});

test('empty lists: each says the true reason, as the App gives it, and offers what helps', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark(), zip = kit.H.home_zip;
  const specs = (await ok('specialties.list', {metro: 'phoenix'})).specialties, none = specs.find(s => !s.provider_count);
  const cases = [['nobody_here', '/search?metro=phoenix&specialty=' + none.id, /^No .+ in Phoenix, AZ yet/], ['unknown_words', '/search?q=qwertyuiop', /Nothing here is called/], ['place', '/search?specialty=dermatologists&metro=la&city=Santa%20Monica&radius=in&q=qq', null],
    ['gender', '/search?zip=' + zip + '&q=' + encodeURIComponent((await ok('search', {zip, gender: 'male', query: 'dr'})).results[0].provider.last_name) + '&gender=female', null]];
  for (const [because, url, title] of cases) {
    await go(url);
    if (!await empty().count()) continue;
    const got = await empty().getAttribute('data-because');
    if (title) { assert.equal(got, because, url); assert.match(await textOf(empty().getByRole('heading')), title, url); }
    assert.ok(!/every filter/.test(await textOf(empty())), url);
    if (because !== 'nobody_here') continue;
    // Nobody here: no visit reasons to pick from either, and the map shows the whole city.
    assert.equal(await main().locator('.reason-band').count(), 0);
    const seen = await page.evaluate(async () => {
      const {detail} = (await import('/src/geo/phoenix.js')).default, svg = document.querySelector('.map-col .map-svg').getBoundingClientRect(), names = [...document.querySelectorAll('.map-col .map-place')].filter(t => { const r = t.getBoundingClientRect(); return r.left >= svg.left && r.right <= svg.right && r.top >= svg.top && r.bottom <= svg.bottom; }).map(t => t.textContent);
      return {detail, names};
    });
    assert.ok(seen.names.includes('Phoenix') && seen.names.length >= 8, 'the city and its neighbors: ' + seen.names.join(', '));
  }
  // A plan nobody of a small specialty takes.
  const plans = (await ok('plans.list', {metro: 'la'})).plans.filter(p => p.provider_count === 0);
  if (plans.length) {
    await go('/search?metro=la&specialty=dentists&plan=' + plans[0].id);
    assert.equal(await empty().getAttribute('data-because'), 'plan');
    assert.match(await textOf(empty().getByRole('heading')), /^None of the \d+ dentists here takes /);
  }
  // No time on one day: the next day that has one, and two weeks on really are two weeks on.
  const day = addDays(TODAY, (7 - new Date(TODAY + 'T12:00:00Z').getUTCDay()) % 7 || 7);
  const found = await ok('search', {metro: 'la', query: 'dermatologist', visit_type: 'video', date_from: day, date_to: day});
  await go('/search?metro=la&specialty=dermatologists&type=video&from=' + day + '&to=' + day);
  if (!found.total) {
    assert.ok(found.none_found.next_date === null || await empty().getByRole('button', {name: /^See /}).count() === 1);
    await act(page, empty().getByRole('button', {name: 'Try the next two weeks'}));
    assert.equal(paramsOf().get('from'), addDays(day, 1), 'on from the last day shown');
  }
  noNewErrors(e0);
});

test('filters: a weekday hides times without calling the day empty, every choice of the date menu is in reach, languages say when there are none', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark();
  await page.setViewportSize({width: 1280, height: 900});
  await go('/search?metro=la&specialty=family-physicians&days=1');
  const cells = await main().locator('.day-cell').evaluateAll(els => els.map(e => ({text: e.innerText.replace(/\s+/g, ' ').trim(), label: e.getAttribute('aria-label') || ''})));
  const hidden = cells.filter(c => /hidden$/.test(c.text));
  assert.ok(hidden.length && hidden.every(c => /^\w{3} \w{3} \d+: \d+ open times? your filters leave out$/.test(c.label)), JSON.stringify(hidden.slice(0, 3)));
  await chip(/Date & time/).click();
  const pop = page.locator('.filter-pop:visible');
  for (const name of ['Saturday', 'Show results']) {
    const box = await (name === 'Show results' ? pop.getByRole('button', {name}) : pop.getByText(name)).boundingBox();
    assert.ok(box && box.y + box.height <= 900, name + ' is inside the window');
  }
  // A day that has passed is refused where it is typed, and in an address.
  await pop.getByLabel('First day').fill(addDays(TODAY, -5));
  await pop.getByRole('button', {name: 'Show results'}).click();
  assert.match(await textOf(pop.getByRole('alert')), /This day has passed/);
  await go('/search?metro=la&from=' + addDays(TODAY, -18));
  assert.equal(await main().locator('[data-code=invalid_date_range]').count(), 1);
  const far = addDays(TODAY, 60);
  await go('/search?metro=la&from=' + far);
  assert.match(await textOf(main().locator('.results-range')), new RegExp(', ' + addDays(far, 12).slice(0, 4) + '$'), 'another year is named');
  // New York lists no language.
  const nyc = await ok('search', {metro: 'nyc', specialty_id: 'dentists'});
  if (!nyc.filter_options.languages.length) {
    await go('/search?metro=nyc&specialty=dentists');
    await chip(/^More filters/).click();
    assert.match(await textOf(page.locator('.filter-pop:visible')), /No language is listed for any of these doctors/);
    assert.equal(await page.locator('.filter-pop:visible').getByRole('combobox', {name: 'Languages spoken'}).count(), 0);
  }
  noNewErrors(e0);
});

test('home, specialties and plans: only rated clinicians are highly rated, and what a city does not have is not offered', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await go('/');
  const rated = main().locator('.home-rated');
  if (/^Highly rated/.test(await textOf(rated.getByRole('heading', {level: 2})))) {
    const cards = await rated.locator('.pcard:not(.pcard-more)').evaluateAll(els => els.map(e => e.innerText));
    assert.ok(cards.length && cards.every(t => !/No reviews yet/.test(t)), 'nobody without a review');
  }
  const specs = (await ok('specialties.list', {metro: 'phoenix'})).specialties, none = specs.find(s => !s.provider_count);
  await go('/specialties?metro=phoenix');
  assert.match(await textOf(main().getByRole('listitem').filter({has: page.getByRole('link', {name: none.plural, exact: true})})), /none yet$/);
  await go('/specialties/' + none.id + '?metro=phoenix');
  assert.equal(await h1(), 'No ' + none.plural + ' in Phoenix, AZ yet');
  assert.ok(!/^0 /.test(await textOf(main())));
  // The plan picker of a Phoenix search: what somebody there takes comes before the rest, which is set apart.
  const plans = (await ok('plans.list', {metro: 'phoenix'}));
  await go('/search?metro=phoenix');
  await seen(page.getByRole('button', {name: 'Insurance plan'})).click();
  const picker = page.getByRole('dialog', {name: 'Add your insurance'}), names = await picker.getByRole('listbox', {name: 'Carriers'}).getByRole('option').locator('.sr-only').allTextContents();
  assert.deepEqual(names, plans.carriers.map(c => c.name));
  assert.equal(await picker.getByText(/^Nobody in this city takes/).first().count(), plans.carriers.some(c => !c.provider_count) || plans.plans.filter(p => p.carrier_id === plans.carriers[0].id).some(p => !p.provider_count) ? 1 : 0);
  // One doctor lists, two doctors list.
  const one = (await ok('hospitals.list', {metro: 'la'})).hospitals.find(x => x.provider_count === 1);
  if (one) { await go('/hospitals/' + one.id); assert.match(await textOf(main()), /1 doctor in Los Angeles, CA lists this hospital/); }
  // Every carrier's name is inside its mark.
  await go('/insurance');
  const cut = await main().locator('.carrier-logo').evaluateAll(els => els.filter(e => { const edge = e.getBoundingClientRect(); return [...e.querySelectorAll('text')].some(t => t.getBoundingClientRect().right > edge.right + 0.5); }).length);
  assert.equal(cut, 0, 'no carrier name is cut off');
  noNewErrors(e0);
});

test('maps: no view of a city shows blank ground, near or far', async () => {
  await fresh();
  const {page} = kit, metros = (await ok('locations.list')).metros;
  await page.setViewportSize({width: 1280, height: 900});
  for (const m of metros) {
    await go('/search?metro=' + m.id);
    const inside = () => page.evaluate(async id => {
      const {bbox} = (await import('/src/geo/' + id + '.js')).default, svg = document.querySelector('.map-col .map-svg'), ground = svg.querySelector('.map-ground').getBoundingClientRect(), box = svg.getBoundingClientRect();
      return {bbox, ok: ground.left <= box.left + 1 && ground.right >= box.right - 1 && ground.top <= box.top + 1 && ground.bottom >= box.bottom - 1};
    }, m.id);
    assert.ok((await inside()).ok, m.id + ': the first view');
    for (let i = 0; i < 5; i++) await page.locator('.map-col').getByRole('button', {name: 'Zoom out'}).click();
    assert.ok((await inside()).ok, m.id + ': zoomed out');
    await page.locator('.map-col .map-svg').focus();
    for (const key of ['Home', 'PageUp']) for (let i = 0; i < 6; i++) await page.keyboard.press(key);
    assert.ok((await inside()).ok, m.id + ': moved to a corner');
  }
});

test('a profile: reworded reviews are not quoted, the note stands first, and what is ours is said to be', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), all = (await ok('search', {metro: 'la', sort: 'rating', include_later: true})).results.map(r => r.provider);
  const withText = [];
  for (const p of all) { const r = await ok('reviews.list', {provider_id: p.id}); withText.push({p, total: r.total, count: r.summary.count, text: r.reviews.find(x => x.text)}); }
  const some = withText.find(x => x.text), bare = withText.find(x => x.count && !x.total);
  if (some) {
    await go('/doctor/' + some.p.id);
    assert.ok(!/[“”"]/.test(await textOf(main().locator('.quote'))), 'no quotation marks around our words');
    assert.match(await textOf(main().locator('.quote-by')), /^Reworded from a review by /);
    const order = await page.locator('#reviews').evaluate(s => { const note = s.querySelector('.review-top-note'), first = s.querySelector('.review'); return !!(note && first && note.compareDocumentPosition(first) & 4); });
    assert.ok(order, 'the note comes before the first review');
  }
  if (bare) {
    await go('/doctor/' + bare.p.id);
    assert.ok(!/See all|We show 0/.test(await textOf(main())), 'no reviews are promised that are not there');
    assert.match(await textOf(page.locator('#reviews')), /We do not have their texts/);
  }
  // A network link of our own says so in the list and on the booking card; a published one does not.
  const me = holder(), cov = coverageOn(me, kit.TODAY), found = await ok('search', {zip: kit.H.home_zip, plan_id: cov.plan_id, patient_id: me.id});
  await go('/search?zip=' + kit.H.home_zip + '&plan=' + cov.plan_id + '&patient=' + me.id + '&to=' + addDays(kit.TODAY, 6) + '&from=' + kit.TODAY);
  const lines = await main().locator('.prow .net-line').evaluateAll(els => els.map(e => /not confirmed by the insurer/.test(e.textContent)));
  assert.deepEqual(lines, found.results.map(r => r.network_confirmed === false));
  for (const confirmed of [true, false]) {
    const r = found.results.find(x => x.network_confirmed === confirmed);
    if (!r) continue;
    await go('/doctor/' + r.provider.id + '?plan=' + cov.plan_id + '&patient=' + me.id);
    assert.equal(/not confirmed by the insurer/.test(await textOf(bookCard().locator('.net-banner'))), !confirmed, r.provider.display_name);
  }
  noNewErrors(e0);
});

test('no page or message sends anyone to an office’s phone about a visit, or speaks for the office', async () => {
  await fresh();
  const {page} = kit, bad = /(call|phone|ring|ask|contact|check with|confirm with) the (office|practice|clinic)/i;
  for (const p of ['/about/contact', '/help/booking', '/help/changes', '/help/insurance', '/about/terms', '/about/listings', '/how-it-works', '/specialties/dentists', '/insurance/' + (await ok('insurers.list')).carriers[0].id]) {
    await go(p);
    const text = (await textOf(main())).replace(/do not phone the office/g, '');
    assert.ok(!bad.test(text), p + ': ' + (bad.exec(text) || [])[0]);
  }
  await go('/about/contact');
  assert.match(await textOf(main()), /Every visit has its own page under Appointments.*nobody there can look it up/);
  const texts = await page.evaluate(async () => { const {NOT_HERE} = await import('/src/links.js'), {ERRORS} = await import('/src/meta.js'); return [...Object.values(NOT_HERE).flatMap(x => x.text), ...Object.values(ERRORS)]; });
  assert.deepEqual(texts.filter(t => bad.test(t) || /practice (needs|asks)|office needs/i.test(t)), []);
  // A condition is what a kind of doctor sees people for, never what one of them said.
  await go('/conditions/back-pain?metro=phoenix');
  assert.match(await textOf(main().locator('.spec-sub')), /^Usually seen by .+: [\d,]+ of them in Phoenix, AZ$/);
  const upcoming = (await ok('appointments.list', {when: 'upcoming'})).appointments[0];
  await go('/appointments/' + upcoming.id);
  assert.ok(!/\(\d{3}\) \d{3}-\d{4}/.test(await textOf(main())), 'a visit’s page shows no phone number');
  assert.ok(!/for the office|The office still/.test(await textOf(main())));
});

test('booking for a child: the right reasons first, one kind of visit, and no plan that would be refused', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark(), kid = mia();
  await go('/search?metro=phoenix&specialty=pediatricians');
  const chips = await main().locator('.reason-chip').evaluateAll(els => els.map(e => e.textContent));
  assert.deepEqual(chips.slice(0, 2), ['Annual Pediatric Checkup', 'Sick Child Visit']);
  assert.ok(!chips.some(c => /cholesterol|prenatal/i.test(c)));
  // Someone who does not take this child's plan: nothing is chosen, and the page says what to do.
  const day = addDays(TODAY, 2), cov = coverageOn(kid, day), list = (await ok('search', {metro: 'la', specialty_id: 'pediatricians', include_later: true})).results;
  let got = null;
  for (const r of list) {
    const g = await ok('providers.get', {provider_id: r.provider.id, patient_id: kid.id}), s = await pickSlot(r.provider.id, r.location.id, {visitType: 'in_person'});
    if (s && !g.accepted_plans.some(a => a.plan_id === cov.plan_id)) { got = {r, s}; break; }
  }
  assert.ok(got, 'a pediatrician who does not take the plan');
  await holdOnProfile(page, {provider: got.r.provider.id, location: got.r.location.id, patient: kid, plan: cov.plan_id, slot: got.s.slot});
  const pay = page.getByRole('region', {name: 'How the visit is paid'});
  assert.equal(await pay.locator('input:checked').count(), 0, 'no plan is ticked in advance');
  assert.match(await textOf(pay), new RegExp(esc(kid.first_name) + ' has no plan that .+ takes on '));
  assert.equal(await bookBtn().isDisabled(), true);
  assert.ok(!/In person or video/.test(await textOf(main())));
  const first = await page.getByRole('region', {name: 'Reason for the visit'}).locator('.choice-label').first().textContent();
  assert.match(first, /Annual Pediatric Checkup|Checkup|Sick Child/);
  assert.equal(await page.getByRole('region', {name: 'Questions before the visit'}).count(), 1);
  noNewErrors(e0);
});

test('two visits at the same time: asked once more, then booked', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), got = await bookable(), mine = await bookOne(got), day = localDateOf(mine.start), me = got.me;
  const meets = s => Date.parse(s.start) < Date.parse(mine.end) && Date.parse(mine.start) < Date.parse(s.end);
  let other = null;
  for (const r of (await ok('search', {metro: 'la', date_from: day, date_to: day, patient_id: me.id, sort: 'soonest'})).results.concat((await ok('search', {metro: 'la', date_from: day, date_to: day, patient_id: me.id, page: 2})).results)) {
    if (r.provider.id === mine.provider.id) continue;
    const slot = (await ok('providers.availability', {provider_id: r.provider.id, location_id: r.location.id, visit_type: 'in_person', date_from: day, date_to: day})).days[0].slots.find(s => s.state === 'open' && meets(s)), g = slot && await ok('providers.get', {provider_id: r.provider.id, patient_id: me.id});
    const reason = g && g.visit_reasons.find(v => v.new_patient_ok && !v.ages);
    if (reason) { other = {r, slot, reason}; break; }
  }
  assert.ok(other, 'another doctor with an open time then');
  await holdOnProfile(page, {provider: other.r.provider.id, location: other.r.location.id, patient: me, selfPay: true, reason: other.reason.id, slot: other.slot});
  await answerIntake(page, await intakeFor(other.r.provider.id));
  await act(page, bookBtn());
  const warn = alertFor(page, 'visit_overlap');
  assert.match(await textOf(warn), new RegExp('already has a visit with ' + esc(mine.provider.display_name) + ' on .+Do you want both\\?'));
  const m = mark(page);
  await act(page, warn.getByRole('button', {name: 'Book it anyway'}));
  assert.equal(committed(page, m, 'appointments.book').args.allow_overlap, true);
  assert.match(pathOf(), /^\/appointments\//);
  // The list of what is coming goes by date, whoever it is for.
  await go('/appointments');
  const order = (await ok('appointments.list', {when: 'upcoming'})).appointments.map(a => a.id);
  assert.deepEqual(await main().locator('.ap-row').evaluateAll(els => els.map(e => e.dataset.id)), order);
  noNewErrors(e0);
});

test('logged out: a picked time is still there after logging in, and sign-up shows a form and nobody’s address', async () => {
  await fresh();
  const {page} = kit, email = kit.H.account.email, got = await bookable();
  await logOut();
  await go('/doctor/' + got.x.provider.id + '?loc=' + got.x.location.id);
  await act(page, dayCell(bookCard(), localDateOf(got.s.slot.start)));
  await act(page, bookCard().getByRole('button', {name: new RegExp('^' + esc(timeText(got.s.slot.start)))}).first());
  assert.equal(pathOf(), '/login');
  const form = main().locator('form');
  await form.getByRole('textbox', {name: 'Email'}).fill(email);
  await form.getByLabel('Password').fill('long-enough-1');
  const m = mark(page);
  await act(page, form.getByRole('button', {name: 'Log in'}));
  await page.waitForURL(/\/book\//);
  await idle(page);
  assert.equal(committed(page, m, 'slots.hold').result.hold.slot_id, got.s.slot.slot_id, 'the time picked before logging in is held');

  await logOut();
  const fill = async address => {
    await go('/signup');
    assert.ok(!(await page.content()).includes(email), 'no address in the page');
    const f = main().locator('form');
    for (const [label, v] of [['First name', 'Ada'], ['Last name', 'Moss'], ['Email', address], ['Date of birth', '1990-02-03'], ['Home ZIP code', kit.H.home_zip]]) await f.getByLabel(label, {exact: true}).fill(v);
    await f.getByLabel('Password').fill('long-enough-1');
    await f.getByLabel('Sex').selectOption('female');
    await f.getByLabel('I agree to the terms').check();
    await act(page, f.getByRole('button', {name: 'Sign up'}));
    return main().getByRole('alert').filter({visible: true});
  };
  let said = await fill(email.toUpperCase());
  assert.equal(await said.getAttribute('data-code'), 'account_exists');
  assert.match(await textOf(said), /already has an account\. Log in instead\./);
  said = await fill('ada.moss@example.com');
  assert.equal(await said.getAttribute('data-code'), 'one_account');
  assert.ok(!(await textOf(main())).includes(email));
  await act(page, said.getByRole('link', {name: 'Log in'}));
  assert.equal(pathOf(), '/login');
});

test('family and forms: a baby is nobody’s spouse, and a remark goes once the field is filled', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark();
  await go('/account/family');
  await main().getByRole('button', {name: 'Add a family member'}).click();
  const dialog = page.getByRole('dialog', {name: 'Add a family member'});
  await dialog.getByRole('button', {name: 'Add', exact: true}).click();
  const remark = dialog.locator('.field-error');
  assert.match(await textOf(remark), /Enter a first and a last name/);
  await dialog.getByLabel('First name').fill('Bo');
  assert.equal(await remark.isVisible(), true, 'the last name is still missing');
  await dialog.getByLabel('Last name').fill('Lin');
  assert.equal(await remark.isVisible(), false, 'the remark goes once both are there');
  await dialog.getByLabel('Date of birth').fill(addDays(TODAY, -1));
  await dialog.getByLabel('Sex').selectOption('male');
  await dialog.getByLabel('Relationship').selectOption('spouse');
  await act(page, dialog.getByRole('button', {name: 'Add', exact: true}));
  assert.match(await textOf(alertFor(page, 'invalid_relationship')), /one spouse or partner, who is an adult/);
  noNewErrors(e0);
});
