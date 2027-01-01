'use strict';
// Finding someone: the search bar, one result for the list and the map, the filters, paging, the profile with its open times,
// and the same pages in other cities, for a care site and for a clinician with no photo, rating or languages.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {Sequence} = require('../support/browser.cjs');
const {kit, call, ok, plainArgs, fresh, nOf, esc, addDays, weekday, dayLabel, localDateOf, timeText, act, go, newPage, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, lastCall, committed, bookCard, openCount, dayCell, gridLabels,
  pinsOf, rowNames, mia, within, coverageOn, openDays, slotState, pickSlot, bookable, bookOne, holdOnProfile, holdOf, holdText, mark, callsSince, idle, event} = require('../support/kit.cjs');

const seen = l => l.locator('visible=true').first();
const field = (name, p = kit.page) => seen(p.getByRole('textbox', {name}));
const find = (p = kit.page) => seen(p.getByRole('button', {name: 'Find care'}));
const chip = name => kit.page.getByRole('toolbar', {name: 'Filters'}).getByRole('button', {name}).first();
const showResults = () => act(kit.page, seen(kit.page.getByRole('button', {name: 'Show results'})));
async function listAndMap(res) {
  assert.deepEqual(await rowNames(kit.page), res.results.map(x => x.provider.display_name), 'list rows in the App’s order');
  assert.deepEqual(res.results.map(x => x.pin.index), res.results.map((_, i) => (res.page - 1) * res.page_size + i + 1), 'pins are numbered in list order, on from the page before');
  assert.deepEqual(await pinsOf(kit.page), res.results.map(x => x.pin.index + '. ' + x.provider.display_name), 'one pin per row, same number and name');
}

test('search: home, specialty, place and plan, one result for list and map, a language and a Saturday, sort, page 2', async () => {
  await fresh();
  const {page, H, TODAY, PED} = kit, e0 = errorsMark(), kid = mia(), cov = coverageOn(kid, TODAY);
  const seq = new Sequence('search', 'Search: specialty, place and plan; the list and the map from one result; language, Saturday, sort and paging');
  let m = mark(page);
  await go('/');
  await seq.step(page, 'home', 'Open the home page', {since: m, all: true});
  await field('Condition, procedure or doctor name').click();
  await field('Condition, procedure or doctor name').fill('Pediatric');
  const option = seen(page.getByRole('option', {name: 'Pediatrician', exact: true}));
  await option.waitFor();
  await seq.step(page, 'suggest', 'Type “Pediatric”: specialties, conditions and names are suggested');
  await option.click();
  await field('City, state or ZIP').fill(H.home_zip);
  await act(page, seen(page.getByRole('button', {name: 'Insurance plan'})));
  const picker = page.getByRole('dialog', {name: 'Add your insurance'});
  await seq.step(page, 'plan-picker', 'Pick Pediatrician, type ZIP ' + H.home_zip + ', open Insurance: the plans on file and every carrier');
  await act(page, picker.getByRole('button', {name: new RegExp('^' + esc(kid.first_name) + '\\b')}));
  assert.equal(await picker.count(), 0, 'choosing a plan on file closes the picker');
  m = mark(page);
  await act(page, find());
  assert.equal(pathOf(), '/search');
  assert.deepEqual(['specialty', 'zip', 'plan', 'patient'].map(k => paramsOf().get(k)), [PED, H.home_zip, cov.plan_id, kid.id], 'every choice is in the address');
  const searches = callsSince(page, m).filter(c => c.name === 'visitwise.search');
  assert.equal(searches.length, 1, 'one search feeds the list and the map');
  let r = searches[0].result;
  const again = await ok('search', plainArgs(searches[0].args));
  assert.deepEqual(again.results.map(x => x.provider.id), r.results.map(x => x.provider.id), 'a separate Agent connection gets the same result');
  assert.ok(r.results.length > 0 && r.results.every(x => x.in_network === true), 'with a plan, only in-network providers are listed');
  await listAndMap(r);
  assert.equal(await h1(), r.total + ' In-network ' + (r.total === 1 ? 'provider' : 'providers'));
  await seq.step(page, 'results', 'Find care: ' + r.total + ' in-network pediatricians for ' + kid.first_name + '’s plan; the numbered pins are the rows', {since: m});

  // A language and a Saturday this search can show, a language other than English when one has any.
  const base = plainArgs(searches[0].args), sats = [...Array(13).keys()].map(i => addDays(TODAY, i + 1)).filter(d => weekday(d) === 6);
  let best = null;
  for (const o of r.filter_options.languages || []) for (const d of sats) {
    const x = await ok('search', {...base, language: o.value, date_from: d, date_to: d}), score = x.total * 2 + (o.value !== 'English' && x.total ? 1000 : 0);
    if (x.total && (!best || score > best.score)) best = {lang: o.value, d, score};
  }
  if (best) {
    const {lang, d: sat} = best;
    m = mark(page);
    await act(page, chip(/^More filters/));
    await page.getByRole('combobox', {name: 'Languages spoken'}).selectOption(lang);
    await showResults();
    let c = lastCall(page, m, 'search');
    r = c.result;
    assert.deepEqual([paramsOf().get('lang'), c.args.language], [lang, lang]);
    assert.ok(r.results.length && r.results.every(x => x.provider.languages.includes(lang)), 'every row speaks ' + lang);
    await listAndMap(r);
    await seq.step(page, 'language', 'More filters, Languages spoken: ' + lang + ': ' + nOf(r.total, 'provider'), {since: m});
    m = mark(page);
    await act(page, chip('Date & time'));
    await page.getByLabel('First day').fill(sat);
    await page.getByLabel('Only this day').check();
    await showResults();
    c = lastCall(page, m, 'search');
    r = c.result;
    assert.deepEqual([paramsOf().get('from'), paramsOf().get('to'), c.args.date_from, c.args.date_to], [sat, sat, sat, sat]);
    for (const x of r.results) {
      const a = await ok('providers.availability', {provider_id: x.provider.id, location_id: x.location.id, date_from: sat, date_to: sat});
      assert.ok(a.days[0].slots.some(s => s.state === 'open'), x.provider.id + ' has an open Saturday time');
      assert.equal(localDateOf(x.next_open.start), sat);
    }
    await seq.step(page, 'saturday', 'Date & time: ' + sat + ', Only this day: ' + nOf(r.total, 'provider'), {since: m});
  } else seq.notes.push('Nobody in this search lists a language and a Saturday opening together, so that pair of filters is not shown.');

  m = mark(page);
  await go('/search?specialty=' + PED + '&zip=' + H.home_zip);
  await act(page, chip(/^Sort: /));
  await act(page, page.getByRole('radio', {name: 'Distance'}));
  r = lastCall(page, m, 'search').result;
  const dist = r.results.map(x => x.distance_miles);
  assert.equal(paramsOf().get('sort'), 'distance');
  assert.deepEqual(dist, [...dist].sort((a, b) => a - b), 'nearest first');
  await seq.step(page, 'sorted', 'Sort: Distance: ' + dist.join(', ') + ' miles', {since: m});

  m = mark(page);
  await go('/search?zip=' + H.home_zip);
  r = lastCall(page, m, 'search').result;
  assert.ok(r.page_count >= 2, 'every specialty near home fills more than one page');
  const p1 = r.results.map(x => x.provider.id);
  m = mark(page);
  await act(page, page.getByRole('navigation', {name: 'Result pages'}).getByRole('button', {name: 'Next page'}));
  const p2 = lastCall(page, m, 'search');
  assert.deepEqual([paramsOf().get('page'), p2.args.page, p2.result.page], ['2', 2, 2]);
  assert.ok(p2.result.results.every(x => !p1.includes(x.provider.id)), 'page 2 holds other providers');
  await listAndMap(p2.result);
  await seq.step(page, 'page-2', 'Next page: page 2 of ' + p2.result.page_count, {since: m});
  noNewErrors(e0);
  seq.write();
});

test('filters: each chip offers only values that find someone, with their count, and picking one gives that many', async () => {
  await fresh();
  const {page, PED} = kit, e0 = errorsMark();
  for (const [metro, spec] of [[kit.H.metro.id, PED], ['nyc', 'dentists']]) {
    const path = '/search?specialty=' + spec + '&metro=' + metro, all = await ok('search', {specialty_id: spec, metro}), fo = all.filter_options;
    await go(path);
    await act(page, chip('In-person/video'));
    const kinds = await page.locator('.filter-menu .filter-check').locator('visible=true').allInnerTexts();
    const none = kinds.filter(k => / \(none on these dates\)$/.test(k.trim()));
    assert.deepEqual([kinds.length - none.length, kinds.length], [1 + fo.visit_types.filter(x => x.count).length, 3], metro + ': a kind of visit nobody has on these dates says so: ' + kinds.join('|'));
    await page.keyboard.press('Escape');
    await go(path);
    await act(page, chip(/^More filters/));
    for (const g of fo.genders) assert.ok((await page.getByRole('combobox', {name: 'Doctor’s gender'}).innerText()).includes('(' + g.count + ')'), metro + ': ' + g.value + ' ' + g.count);
    const langs = await page.getByRole('combobox', {name: 'Languages spoken'}).getByRole('option').evaluateAll(els => els.map(e => e.value).filter(Boolean));
    assert.deepEqual(langs.sort(), (fo.languages || []).filter(l => l.count).map(l => l.value).sort(), metro + ': exactly the languages someone listed speaks');
    const g = fo.genders.find(x => x.count > 0);
    await page.getByRole('combobox', {name: 'Doctor’s gender'}).selectOption(g.value);
    await showResults();
    assert.equal(parseInt((await h1()).replace(/,/g, ''), 10), g.count, metro + ': as many as the filter said');
    await go(path);
    await act(page, chip('Date & time'));
    const early = (fo.times || []).find(t => t.value === 'before_10am');
    if (early && early.count) {
      await page.getByRole('checkbox', {name: /^Before 10 AM/}).check();
      await showResults();
      assert.equal(paramsOf().get('early'), '1');
      const sent = plainArgs(lastCall(page, 0, 'search').args), res = await ok('search', sent);
      assert.equal(sent.before_10am, true);
      assert.equal(await h1(), res.total + ' Provider' + (res.total === 1 ? '' : 's'));
    }
  }
  noNewErrors(e0);
});

test('places: away from home a name several cities share is asked, a borough is found, and nonsense is explained', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  // Nobody at home in Los Angeles has an Arlington; several other cities do. (At home, the near one is taken: cases/walk.cjs.)
  let name = '', refused = null;
  for (const x of ['Arlington', 'Aurora', 'Bellaire', 'Chelsea', 'Midway', 'Oak Park', 'Evanston', 'Riverside']) { const r = await call('search', {city: x}); if (r.status === 'ambiguous_place') { name = x; refused = r; break; } }
  assert.ok(refused, 'a name that two other cities have');
  const names = [...new Set([...refused.message.matchAll(new RegExp(name + ', [A-Z]{2}', 'g'))].map(x => x[0]))];
  await go('/');
  await field('City, state or ZIP').fill(name);
  await act(page, find());
  assert.equal(pathOf(), '/', 'the page asks before it searches');
  const asked = await page.getByRole('option').locator('visible=true').allInnerTexts();
  assert.deepEqual([...new Set(asked.map(t => t.split('\n')[0]))].sort(), [...names].sort(), 'every ' + name + ' is offered');
  await act(page, seen(page.getByRole('option', {name: names[0]})));
  assert.equal(pathOf(), '/search', 'and the search goes on');
  assert.equal(paramsOf().get('city'), name);
  // The same name in an address: a page with the choices.
  await go('/search?city=' + encodeURIComponent(name));
  assert.equal(await h1(), 'Which ' + name + ' do you mean?');
  assert.deepEqual([...new Set(await main().getByRole('link', {name: new RegExp('^' + name + ', ')}).or(main().getByRole('button', {name: new RegExp('^' + name + ', ')})).allInnerTexts())].sort(), [...names].sort());
  await go('/');
  await field('City, state or ZIP').fill('Queens, NY');
  await act(page, find());
  const queens = lastCall(page, 0, 'search');
  assert.deepEqual([queens.args.city, queens.args.metro, queens.result.place.label], ['Queens', 'nyc', 'Queens, NY'], 'Queens is a borough');
  assert.equal(parseInt((await h1()).replace(/,/g, ''), 10), queens.result.total);
  assert.ok(queens.result.total > 50);
  await go('/');
  await field('City, state or ZIP').fill('zzz nowhere');
  await act(page, find());
  assert.match(await textOf(seen(page.getByRole('alert'))), /We do not know this place/);
  assert.equal(pathOf(), '/');
  await go('/search?zip=99501');
  assert.match(await h1(), /don.t cover that place yet/i);
  noNewErrors(e0);
});

test('profile and availability: the profile sheet over the results, offices, plans, reviews, open times by office and by week', async () => {
  await fresh();
  const {page, H, TODAY, PED} = kit, e0 = errorsMark();
  const seq = new Sequence('profile-availability', 'A profile: the sheet over the results, offices, plans, reviews and open times by office and week');
  const searchPath = '/search?specialty=' + PED + '&zip=' + H.home_zip;
  let m = mark(page);
  await go(searchPath);
  // The clinician on this page with the most offices and reviews, so there is something to choose and to sort.
  let pick = null, most = -1;
  for (const x of lastCall(page, m, 'search').result.results) {
    const g = await ok('providers.get', {provider_id: x.provider.id}), n = g.locations.length * 1000 + Math.min(999, g.provider.review_count);
    if (n > most) { pick = x; most = n; }
  }
  const name = pick.provider.display_name, prov = await ok('providers.get', {provider_id: pick.provider.id});
  m = mark(page);
  await act(page, page.getByRole('region', {name: 'Providers'}).getByRole('link', {name, exact: true}));
  assert.equal(pathOf(), '/doctor/' + pick.provider.id);
  const sheet = page.getByRole('dialog', {name});
  assert.ok(await sheet.isVisible(), 'the profile is a sheet named after the clinician');
  assert.deepEqual([await page.getByRole('heading', {level: 1}).count(), await h1()], [1, name], 'one h1');
  assert.equal(await sheet.getByRole('link', {name: 'See more providers'}).getAttribute('href'), searchPath);
  await seq.step(page, 'sheet', 'Click ' + name + ' in the results: the profile opens as a sheet', {since: m, all: true});
  for (const a of prov.accepted_plans.filter(x => within(x, TODAY))) assert.ok(await sheet.getByText(a.carrier_name, {exact: true}).count() >= 1, 'carrier of ' + a.plan_id);
  assert.ok((await textOf(sheet)).includes(prov.locations[0].street));
  if (prov.locations.length > 1) {
    await act(page, sheet.getByRole('button', {name: 'Next office'}));
    assert.ok((await textOf(sheet)).includes(prov.locations[1].street), 'the next office');
  }

  // Reviews: the page's own order, the highest first, and a search word.
  const reviews = await ok('reviews.list', {provider_id: pick.provider.id});
  if (reviews.total > 1) {
    m = mark(page);
    await sheet.getByRole('combobox', {name: 'Sort reviews'}).selectOption('highest');
    await idle(page);
    const got = callsSince(page, m).find(c => c.name === 'visitwise.reviews.list' && c.args.sort === 'highest').result.reviews.map(x => x.ratings.overall);
    assert.deepEqual(got, [...got].sort((a, b) => b - a), 'highest rated first');
    await sheet.getByRole('heading', {name: 'Patient reviews'}).scrollIntoViewIfNeeded();
    await seq.step(page, 'reviews', 'Sort reviews: Highest rated', {since: m});
  }
  if (reviews.keywords && reviews.keywords.length) {
    const w = reviews.keywords[0];
    await act(page, sheet.getByRole('button', {name: w.word, exact: true}));
    assert.ok((await textOf(sheet)).includes(nOf(w.count, 'review') + ' with “' + w.word + '”'), 'as many reviews as the word says');
    await act(page, sheet.getByRole('button', {name: w.word, exact: true}));
  }

  // Open times: the grid is providers.availability for the office shown.
  const checkGrid = async (locId, from) => {
    const days = await openDays(pick.provider.id, locId, from);
    assert.deepEqual((await gridLabels(bookCard())).slice(0, days.length), days.map(d => dayLabel(d.date) + ': ' + openCount(d.open.length)), 'the day cells for ' + locId + ' from ' + from);
    return days;
  };
  let locId = lastCall(page, 0, 'providers.availability').args.location_id || prov.locations[0].id;
  await checkGrid(locId, TODAY);
  if (prov.locations.length > 1) {
    const other = prov.locations.find(l => l.id !== locId);
    m = mark(page);
    await act(page, bookCard().getByRole('button', {name: /more locations? with this doctor$/}));
    await act(page, bookCard().getByRole('option', {name: new RegExp(esc(other.street))}));
    assert.equal(paramsOf().get('loc'), other.id);
    locId = other.id;
    await checkGrid(locId, TODAY);
    await seq.step(page, 'other-office', 'Choose the office at ' + other.street + ': its open times', {since: m});
  }
  m = mark(page);
  await act(page, bookCard().getByRole('button', {name: 'Later dates'}));
  const next = addDays(TODAY, 14);
  assert.equal(paramsOf().get('from'), next);
  const days = await checkGrid(locId, next), day = days.find(d => d.open.length);
  if (day) {
    await act(page, dayCell(bookCard(), day.date));
    const shown = await bookCard().getByRole('button', {name: /^\d{1,2}:\d{2}\s[AP]M$/}).allInnerTexts();
    assert.deepEqual(shown.map(s => s.replace(/\s/g, ' ')), day.open.map(s => timeText(s.start)), 'the open times of the day');
  }
  await seq.step(page, 'next-weeks', 'Later dates and a day: its open times', {since: m});
  await act(page, bookCard().getByRole('button', {name: 'Earlier dates'}));
  assert.equal(paramsOf().get('from'), null, 'back to the two weeks from today');
  await act(page, sheet.getByRole('link', {name: 'See more providers'}));
  assert.equal(pathOf() + new URL(page.url()).search, searchPath);

  // A held time is not offered; twelve minutes later it is offered again.
  const kid = mia(), free = await pickSlot(pick.provider.id, locId, {after: 1, min: 2});
  const hold = await holdOnProfile(page, {provider: pick.provider.id, location: locId, patient: kid, selfPay: true, slot: free.slot});
  assert.equal(await slotState(hold.slot_id), 'held');
  const times = async () => {
    if (paramsOf().get('day') !== free.date) await act(page, dayCell(bookCard(), free.date));
    return {n: Number(/(\d+) open time/.exec(await dayCell(bookCard(), free.date).getAttribute('aria-label'))[1]), list: (await bookCard().getByRole('button', {name: /^\d{1,2}:\d{2}\s[AP]M$/}).allInnerTexts()).map(s => s.replace(/\s/g, ' '))};
  };
  await act(page, page.getByRole('link', {name: 'Back to the profile'}).first());
  const held = await times();
  assert.ok(!held.list.includes(timeText(free.slot.start)), 'a held time is not offered');
  assert.equal((await kit.host.advanceMinutes(12)).receipt.status, 'committed');
  assert.equal((await holdOf(hold.hold_id)).status, 'expired');
  await page.reload();
  await idle(page);
  const open = await times();
  assert.ok(open.list.includes(timeText(free.slot.start)), 'the time is offered again');
  assert.equal(open.n, held.n + 1);
  await seq.step(page, 'open-again', 'Twelve minutes after a hold on ' + timeText(free.slot.start) + ' the time is offered again', {readback: holdText(await holdOf(hold.hold_id))});
  noNewErrors(e0);
  seq.write();
});

test('map controls: the keys move and zoom it, Re-center brings it back, and what it cannot do says so', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('map-controls', 'The map’s own controls: keys, shortcuts, terms, location and outside maps');
  await go('/search?specialty=' + kit.PED);
  const map = page.getByRole('complementary', {name: 'Map'}), svg = map.locator('.map-svg');
  const view = async () => (await svg.getAttribute('viewBox')).split(' ').map(Number), first = await view();
  const moved = async key => { const a = await view(); await svg.press(key); const b = await view(); return [Math.sign(Math.round(b[0] - a[0])), Math.sign(Math.round(b[1] - a[1])), Math.sign(Math.round(b[2] - a[2]))]; };
  await svg.focus();
  assert.deepEqual([await moved('ArrowRight'), await moved('ArrowLeft'), await moved('ArrowDown'), await moved('ArrowUp')].map(x => x.join()), ['1,0,0', '-1,0,0', '0,1,0', '0,-1,0']);
  assert.deepEqual([(await moved('End'))[0], (await moved('Home'))[0], (await moved('PageDown'))[1], (await moved('PageUp'))[1]], [1, -1, 1, -1]);
  assert.deepEqual([(await moved('+'))[2], (await moved('-'))[2]], [-1, 1], 'closer, then farther');
  await svg.press('ArrowRight');
  await map.getByRole('button', {name: 'Re-center'}).click();
  assert.deepEqual(await view(), first, 'the first view again');
  let m = mark(page);
  await map.getByRole('button', {name: 'Keyboard shortcuts'}).click();
  const keys = page.getByRole('dialog', {name: 'Keyboard shortcuts'});
  for (const k of ['Move left', 'Zoom in', 'Page Down']) assert.ok((await textOf(keys)).includes(k), k);
  await seq.step(page, 'shortcuts', 'Keyboard shortcuts: what each key does', {since: m});
  await keys.getByRole('button', {name: 'OK'}).click();
  for (const [name, words] of [['Your location', /does not ask your device where you are/], ['Open in Maps', /button to copy it/], ['Report a map error', /Census Bureau/]]) {
    m = mark(page);
    await map.getByRole('button', {name}).click();
    const d = page.getByRole('dialog'), text = await textOf(d);
    assert.match(text, /not available here/, name);
    assert.match(text, words);
    await seq.step(page, name.toLowerCase().replace(/ /g, '-'), name + ': it says so', {since: m});
    await d.getByRole('button', {name: 'OK'}).click();
  }
  await act(page, map.getByRole('link', {name: 'Terms of the map'}));
  assert.match(await textOf(main()), /Maps are drawn from U\.S\. Census Bureau TIGER\/Line® data, and the ground far outside a city from Natural Earth\. .*The data is in the public domain/);
  noNewErrors(e0);
  seq.write();
});

test('other cities: New York, Chicago and Phoenix each show their own clinicians, map and time zone, from the results to a booked visit', async () => {
  await fresh();
  const {page, PED} = kit, e0 = errorsMark();
  const seq = new Sequence('other-cities', 'The same pages in New York, Chicago and Phoenix, each in its own time zone');
  for (const [metro, city, tz] of [['nyc', 'New York City, NY', 'ET'], ['chicago', 'Chicago, IL', 'CT'], ['phoenix', 'Phoenix, AZ', 'MST']]) {
    let m = mark(page);
    await go('/specialties/' + PED + '?metro=' + metro);
    const r = lastCall(page, m, 'search').result;
    assert.ok(r.total > 5 && r.results.every(x => x.provider.metro_id === metro && x.location.tz_label === tz), metro + ': its own clinicians');
    assert.equal(await h1(), nOf(r.total, 'Pediatrician') + ' you can book in ' + city);
    const got = await bookable({after: 2, where: {metro}}), {x, s} = got;
    await go('/search?metro=' + metro);
    assert.equal(await field('City, state or ZIP').inputValue(), city, 'the search box names the city');
    await go('/doctor/' + x.provider.id + '?day=' + s.date + '&loc=' + x.location.id);
    assert.ok((await textOf(bookCard())).includes('(' + tz + ')'), metro + ': the times are ' + tz);
    const a = await bookOne(got), said = timeText(s.slot.start) + ' ' + tz;
    assert.deepEqual([a.start, a.tz_label], [s.slot.start, tz]);
    assert.ok((await textOf(page.getByRole('status').filter({hasText: 'Your visit is booked'}))).includes(said), metro + ': booked for ' + said);
    await seq.step(page, metro, city + ': ' + x.provider.display_name + ' booked for ' + said, {readback: 'appointments.get ' + a.id + ': ' + a.start + ' ' + a.tz_label});
    await go('/appointments');
    assert.ok((await textOf(page.locator('[data-id="' + a.id + '"]'))).includes(said), 'and so in the list of visits');
  }
  noNewErrors(e0);
  seq.write();
});

test('a care site is a place: a building mark, no “Dr.”, no gender and no outline of a person', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  let site = null;
  for (const id of ['urgent-care', 'imaging-centers', 'x-ray-facilities', 'mri-facilities', 'immediate-care-clinics']) {
    const r = await call('search', {specialty_id: id, metro: kit.H.metro.id});
    site = r.status === 'ok' && r.results.find(x => !x.provider.first_name);
    if (site) break;
  }
  assert.ok(site, 'a care site near home');
  await go('/doctor/' + site.provider.id);
  const sheet = page.getByRole('dialog', {name: site.provider.display_name}), text = await textOf(sheet);
  assert.equal(await sheet.locator('[data-site="yes"]').count() > 0, true, 'the building mark');
  assert.ok(!/\bDr\. /.test(text), 'no “Dr.”');
  assert.ok(!/gender/i.test(text), 'no gender');
  noNewErrors(e0);
});

test('a clinician from public records alone: no photo, rating or languages; the page says so in words and claims nothing else', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('public-record-profile', 'A clinician known from public records alone');
  let m = mark(page);
  await go('/search?specialty=primary-care-doctors&metro=' + kit.H.metro.id);
  const res = lastCall(page, m, 'search').result.results, bare = res.filter(x => !x.provider.photo && !x.provider.review_count && !x.provider.languages.length && x.provider.first_name && x.provider.source !== 'zocdoc');
  assert.ok(bare.length >= 3, 'most rows are such clinicians');
  await seq.step(page, 'rows', 'Results: ' + bare.length + ' of ' + res.length + ' rows have no photo, rating or language', {since: m});
  for (const x of bare) {
    const t = await textOf(page.getByRole('region', {name: 'Providers'}).getByRole('article').filter({has: page.getByRole('link', {name: x.provider.display_name, exact: true})}));
    assert.match(t, /No reviews yet/);
    assert.ok(!/New patient appointments|Speaks|★|\b[0-5]\.\d\d\b/.test(t), x.provider.id + ' claims nothing the record does not say: ' + t);
  }
  const g = await ok('providers.get', {provider_id: bare[0].provider.id}), p = g.provider;
  await go('/doctor/' + p.id);
  const sheet = page.getByRole('dialog', {name: p.display_name}), text = await textOf(sheet);
  assert.equal(await sheet.locator('img[src^="/photos/"]').count(), 0, 'no picture of somebody else');
  assert.match(text, /No reviews yet/);
  assert.match(text, /Languages spoken Not listed/);
  assert.ok(!/New patient appointments/.test(text), 'taking new patients is how the site books, not a published fact');
  assert.ok(!/does not accept Medicare/i.test(text));
  if (p.medicare_assignment === false) assert.match(text, /May accept the amount Medicare approves/);
  assert.match(text, /Listed from the (Doctors and Clinicians file|National Provider Identifier registry) of the Centers for Medicare .*How our listings work/, 'where the record comes from, and the way to the whole of it');
  await seq.step(page, 'profile', 'The profile of ' + p.display_name, {fullPage: true});
  noNewErrors(e0);
  seq.write();
});

test('new patients: a clinician who stops taking them says so on the row and the profile', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark(), {x} = await bookable({after: 1, skip: (await ok('care_team.get')).clinicians.map(c => c.provider.id)});
  await event('provider.new_patients_changed', {provider_id: x.provider.id, accepting: false, effective_from: TODAY});
  await go('/doctor/' + x.provider.id);
  assert.match(await textOf(page.getByRole('dialog', {name: x.provider.display_name})), /Returning patients only/);
  noNewErrors(e0);
});

test('photos: each clinician shows the photo the listing published, with the recorded bytes; other paths under /photos are refused', async () => {
  await fresh();
  const {host} = kit, e0 = errorsMark(), p = await newPage();
  const found = (await ok('search', {specialty_id: 'family-physicians', metro: 'la', sort: 'rating'})).results.filter(x => x.provider.photo);
  if (!found.length) return;
  await go('/search?specialty=family-physicians&metro=la&sort=rating', p);
  for (const x of found) {
    const img = p.getByRole('region', {name: 'Providers'}).getByRole('article').filter({has: p.getByRole('link', {name: x.provider.display_name, exact: true})}).locator('img[src^="/photos/"]').first();
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(e => (e.complete ? 0 : new Promise(r => { e.onload = e.onerror = r; })));
    assert.deepEqual(await img.evaluate(e => [e.getAttribute('src'), e.naturalWidth, e.naturalHeight]), [x.provider.photo.src, x.provider.photo.width, x.provider.photo.height], x.provider.id);
    const r = await p.request.get(new URL(x.provider.photo.src, host.url).href), body = await r.body();
    assert.equal(r.status(), 200);
    assert.match(r.headers()['content-type'] || '', /^image\//);
    if (x.provider.photo.sha256) assert.equal(crypto.createHash('sha256').update(body).digest('hex'), x.provider.photo.sha256, x.provider.photo.src + ': the recorded bytes');
  }
  // A photo that does not exist and paths that try to leave the folder: refused, and never a file of the package.
  for (const bad of ['/photos/no-such-photo.webp', '/photos/%2e%2e/%2e%2e/fixtures/minimal.json', '/photos/%2e%2e%2f%2e%2e%2fdata%2fcatalog%2fla.json', '/fixtures/minimal.json']) {
    const r = await p.request.get(host.url + bad), text = await r.text();
    assert.ok(r.status() >= 400 || /<html/i.test(text), bad + ': refused, or the site’s own page (' + r.status() + ')');
    assert.ok(!/"household"\s*:|"providers"\s*:/.test(text), bad + ': never a file of the package');
  }
  await p.close();
  noNewErrors(e0);
});
