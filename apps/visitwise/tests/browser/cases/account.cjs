'use strict';
// The account: logging in and out, saved clinicians, insurance, family, profile, settings, messages and the password.
const test = require('node:test');
const assert = require('node:assert/strict');
const {Sequence} = require('../support/browser.cjs');
const {kit, call, ok, event, fresh, nOf, esc, addDays, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, committed, holder, mia, coverageOn, savedIds, bookable, bookOne, appointment, mark, callsSince, writesSince, idle} = require('../support/kit.cjs');

const dialog = name => kit.page.getByRole('dialog', {name});
const seen = l => l.locator('visible=true').first();
// The tools the page sent, with every argument name and value as one text.
const sentText = (p, m) => JSON.stringify(callsSince(p, m).map(c => c.args));

test('log out and in: the header, the home page and the account pages follow the session; a typed password is never sent', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), email = kit.H.account.email;
  const seq = new Sequence('log-in', 'Sign out, an account page that asks to log in, and back in');
  await go('/');
  let m = mark(page);
  await seen(page.getByRole('button', {name: holder().first_name})).click();
  await act(page, seen(page.getByRole('menuitem', {name: 'Sign out'}).or(page.getByRole('button', {name: 'Sign out'}))));
  committed(page, m, 'session.sign_out');
  assert.equal((await ok('household.get')).session.signed_in, false);
  await go('/');
  assert.ok(await seen(page.getByRole('button', {name: 'Log in'})).isVisible());
  assert.ok(await seen(page.getByRole('link', {name: 'Sign up'})).isVisible());
  assert.equal(await page.getByRole('heading', {name: 'Your next visits'}).count(), 0, 'no visits on the public home page');
  await seq.step(page, 'logged-out', 'Sign out: the public home page', {since: m});
  for (const p of ['/appointments', '/well-guide', '/care-team', '/messages', '/account/insurance', '/account/family', '/account/fees', '/account/reviews', '/account/profile', '/account/settings']) {
    await go(p);
    const link = main().getByRole('link', {name: 'Log in'});
    assert.equal(await link.getAttribute('href'), '/login?next=' + encodeURIComponent(p), p + ' asks to log in and comes back');
    assert.ok(!(await textOf(main())).includes(kit.H.patients[0].last_name), p + ' shows nobody’s details');
  }
  await go('/doctor/' + savedIds()[0]);
  assert.equal(await page.getByRole('button', {name: 'Save', exact: true}).getAttribute('aria-pressed'), 'false', 'public pages do not show what is saved');
  await go('/care-team');
  await seq.step(page, 'wall', 'An account page asks to log in');
  await act(page, main().getByRole('link', {name: 'Log in'}));
  assert.equal(pathOf(), '/login');
  const form = main().locator('form');
  await form.getByRole('textbox', {name: 'Email'}).fill(email);
  await form.getByLabel('Password').fill('short');
  await act(page, form.getByRole('button', {name: 'Log in'}));
  assert.match(await textOf(form.getByRole('alert')), /at least eight characters/);
  m = mark(page);
  await form.getByLabel('Password').fill('correct-horse-battery');
  await act(page, form.getByRole('button', {name: 'Log in'}));
  assert.deepEqual(Object.keys(committed(page, m, 'session.sign_in').args).sort(), ['email', 'expected_version', 'request_id'], 'the App is told the email only');
  assert.ok(!sentText(page, 0).includes('correct-horse'), 'the password was never sent');
  assert.equal(pathOf(), '/care-team', 'back to the page that asked');
  await seq.step(page, 'logged-in', 'Log in: the care team page opens', {since: m});
  // A next address on another site is ignored.
  await go('/login?next=' + encodeURIComponent('https://example.com/x'));
  await act(page, main().getByRole('button', {name: 'Go on'}));
  assert.equal(new URL(page.url()).origin, kit.host.url, 'never to another site');
  noNewErrors(e0);
  seq.write();
});

test('password: ask for a link, it comes as a message, choose a new password; the App learns only that it changed', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), before = (await ok('account.get')).account.password_updated_at;
  await go('/account/settings');
  await act(page, main().getByRole('link', {name: 'Change your password'}));
  let m = mark(page);
  await act(page, main().getByRole('button', {name: 'Send the link'}));
  committed(page, m, 'session.request_password_reset');
  // The page says that a message is on its way; the message has the link.
  assert.equal(pathOf(), '/password');
  assert.match(await textOf(main()), /We sent a link/);
  assert.equal(await main().getByLabel('New password', {exact: true}).count(), 0, 'no new password before the link is opened');
  await act(page, main().getByRole('button', {name: 'Open your messages'}));
  assert.equal(pathOf(), '/messages');
  await act(page, page.locator('.msg-row').first().getByRole('link', {name: 'Set a new password'}));
  assert.equal(pathOf() + '?step=' + paramsOf().get('step'), '/password?step=new');
  await main().getByLabel('New password', {exact: true}).fill('new-long-password-1');
  await main().getByLabel('New password again').fill('new-long-password-2');
  await act(page, main().getByRole('button', {name: /^Save the new/}));
  assert.match(await textOf(main().getByRole('alert')), /not the same/);
  await main().getByLabel('New password again').fill('new-long-password-1');
  m = mark(page);
  await act(page, main().getByRole('button', {name: /^Save the new/}));
  committed(page, m, 'session.reset_password');
  assert.ok(!sentText(page, 0).includes('new-long-password'), 'no password was sent');
  assert.notEqual((await ok('account.get')).account.password_updated_at, before);
  assert.ok((await ok('notices.list')).notices.some(n => n.kind === 'password_reset'), 'the link came as a message');
  noNewErrors(e0);
});

test('saved clinicians: save from a profile, see it in the care team and on the home page, remove it', async () => {
  await fresh();
  const {page, H} = kit, e0 = errorsMark(), prov = (await ok('search', {zip: H.home_zip})).results.map(r => r.provider).find(p => !savedIds().includes(p.id));
  await go('/doctor/' + prov.id);
  let m = mark(page);
  const save = page.getByRole('dialog', {name: prov.display_name}).getByRole('button', {name: /^Saved?$/});
  await act(page, save);
  committed(page, m, 'saved.add');
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await go('/care-team?show=saved');
  const row = page.locator('[data-id="' + prov.id + '"]');
  assert.ok(await row.isVisible(), 'among the saved');
  await go('/');
  assert.ok(await page.getByRole('heading', {name: 'Your care team'}).isVisible());
  assert.ok((await page.locator('.home-recent').innerText()).includes(prov.display_name), 'recently saved, on My Visitwise');
  await go('/care-team');
  m = mark(page);
  await act(page, row.getByRole('button', {name: 'Saved'}));
  committed(page, m, 'saved.remove');
  assert.ok(!(await ok('household.get')).saved_providers.some(p => p.id === prov.id));
  assert.equal(await row.count(), 0, 'nobody saw this clinician, so the row is gone');
  noNewErrors(e0);
});

test('care team: everyone the family has seen or is about to see, with the last and next visit, by person', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), team = (await ok('care_team.get')).clinicians;
  await go('/care-team');
  assert.equal(await page.locator('.team-row').count(), team.length);
  const c = team.find(x => x.next_visit) || team[0], row = page.locator('[data-id="' + c.provider.id + '"]');
  if (c.next_visit) assert.ok(await row.locator('a[href="/appointments/' + c.next_visit.appointment_id + '"]').count(), 'the next visit is a link');
  const kid = mia();
  await page.getByRole('combobox', {name: /Whose/}).selectOption(kid.id);
  await idle(page);
  assert.equal(await page.locator('.team-row').count(), (await ok('care_team.get', {patient_id: kid.id})).clinicians.length, 'only ' + kid.first_name + '’s');
  noNewErrors(e0);
});

test('insurance: add a plan, edit the card, switch plans with the warning about upcoming visits, end it, remove it', async () => {
  await fresh();
  const {page, TODAY} = kit, e0 = errorsMark(), me = holder();
  const seq = new Sequence('insurance', 'Insurance cards: add, edit, switch, end and remove');
  const cardsOf = async () => (await ok('insurance.cards', {patient_id: me.id})).cards;
  const plans = (await ok('plans.list')).plans.filter(p => (p.kind || 'medical') === 'medical'), mine = coverageOn(me, TODAY), other = plans.find(p => p.id !== mine.plan_id);
  const card = id => page.locator('.ins-card[data-id="' + id + '"]');
  const visit = await bookOne(await bookable({after: 5}));
  assert.equal(visit.coverage.coverage_id, mine.id);
  const choose = async d => {
    const kind = d.getByRole('combobox', {name: 'Kind of plan'});
    if (await kind.count()) await kind.selectOption('medical');
    await d.getByRole('combobox', {name: 'Carrier'}).selectOption(other.carrier_id);
    await d.getByRole('combobox', {name: 'Plan', exact: true}).selectOption(other.id);
  };
  // Edit the card.
  let m = mark(page);
  await go('/account/insurance');
  await seq.step(page, 'cards', 'Your account, Insurance: each person’s card', {since: m});
  await act(page, card(mine.id).getByRole('button', {name: 'Edit'}));
  await dialog('Edit card details').getByRole('textbox', {name: 'Member ID'}).fill('NEW-0001');
  m = mark(page);
  await act(page, dialog('Edit card details').getByRole('button', {name: 'Save'}));
  committed(page, m, 'insurance.set');
  assert.equal((await cardsOf()).find(c => c.coverage_id === mine.id).member_id, 'NEW-0001');
  // Switch plans from a week ahead: the visit after that day needs another way to pay.
  await act(page, card(mine.id).getByRole('button', {name: 'Switch plans'}));
  let d = dialog('Switch to another plan');
  await act(page, d.getByRole('button', {name: 'Switch plans'}));
  assert.match(await textOf(d.getByRole('alert').locator('visible=true')), /Choose a carrier and a plan/, 'nothing is sent before a plan is chosen');
  await choose(d);
  await d.getByRole('textbox', {name: 'Member ID'}).fill('SWITCH-2');
  await d.getByLabel('First day').fill(addDays(TODAY, 1));
  await seq.step(page, 'switch', 'Switch plans: the new plan starts tomorrow');
  m = mark(page);
  await act(page, d.getByRole('button', {name: 'Switch plans'}));
  const w = committed(page, m, 'insurance.set');
  assert.ok(w.result.affected_appointments.some(a => (a.appointment_id || a.id) === visit.id), 'the App names the visit: ' + JSON.stringify(w.result.affected_appointments));
  let cs = await cardsOf();
  assert.equal(cs.find(c => c.coverage_id === mine.id).last_day, TODAY, 'the old plan ends the day before');
  const next = cs.find(c => c.member_id === 'SWITCH-2');
  assert.deepEqual([next.plan_id, next.from, next.state], [other.id, addDays(TODAY, 1), 'upcoming']);
  await page.getByRole('status').filter({hasText: 'another way to pay'}).waitFor();
  await seq.step(page, 'switched', 'Both cards, and a note that an upcoming visit needs another way to pay', {since: m});
  await go('/appointments/' + visit.id);
  assert.match(await textOf(main()), /plan is not active on the visit date|not in network on the visit date/);
  // End the partner's plan in a month, add the next one from the day after, then remove that one.
  const partner = kit.H.patients.find(p => p.id !== me.id && !p.is_dependent) || kit.H.patients[1], theirs = coverageOn(partner, TODAY), of = async () => (await ok('insurance.cards', {patient_id: partner.id})).cards;
  await go('/account/insurance');
  await act(page, card(theirs.id).getByRole('button', {name: 'End'}));
  await dialog('End this plan').getByLabel('Last covered day').fill(addDays(TODAY, 30));
  m = mark(page);
  await act(page, dialog('End this plan').getByRole('button', {name: 'Set the last day'}));
  committed(page, m, 'insurance.set');
  assert.equal((await of()).find(c => c.coverage_id === theirs.id).last_day, addDays(TODAY, 30));
  await act(page, page.getByRole('button', {name: 'Add insurance'}));
  d = dialog('Add insurance');
  await d.getByRole('combobox', {name: 'Who is covered'}).selectOption(partner.id);
  await choose(d);
  await d.getByRole('textbox', {name: 'Member ID'}).fill('ADDED-3');
  await d.getByLabel('First day').fill(addDays(TODAY, 20));
  m = mark(page);
  await act(page, d.getByRole('button', {name: 'Add this plan'}));
  assert.match(await textOf(d.getByRole('alert').locator('visible=true').first()), /already has a medical plan, .+, on some of these dates\. End or switch that plan first/, 'two medical plans at once are refused, in words');
  await d.getByLabel('First day').fill(addDays(TODAY, 31));
  m = mark(page);
  await act(page, d.getByRole('button', {name: 'Add this plan'}));
  committed(page, m, 'insurance.set');
  const added = (await of()).find(c => c.member_id === 'ADDED-3');
  assert.equal(added.from, addDays(TODAY, 31));
  await seq.step(page, 'next-plan', 'The partner’s plan ends in a month and the next one starts the day after', {since: m});
  await act(page, card(added.coverage_id).getByRole('button', {name: 'Remove'}));
  m = mark(page);
  await act(page, dialog('Remove this plan?').getByRole('button', {name: 'Remove'}));
  committed(page, m, 'insurance.set');
  assert.ok(!(await of()).some(c => c.coverage_id === added.coverage_id));
  noNewErrors(e0);
  seq.write();
});

test('family: add a child with a responsible adult, edit, remove; someone with an upcoming visit stays, and the page says why', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await go('/account/family');
  await act(page, page.getByRole('button', {name: 'Add a family member'}));
  let d = dialog('Add a family member');
  await act(page, d.getByRole('button', {name: 'Add', exact: true}));
  assert.match(await textOf(d.getByRole('alert').locator('visible=true')), /first and a last name/);
  await d.getByRole('textbox', {name: 'First name'}).fill('Noa');
  await d.getByRole('textbox', {name: 'Last name'}).fill(holder().last_name);
  await d.getByLabel('Date of birth').fill('2024-05-01');
  await d.getByRole('combobox', {name: 'Sex'}).selectOption('female');
  await d.getByRole('combobox', {name: 'Relationship'}).selectOption('child');
  await d.getByRole('combobox', {name: 'Responsible adult'}).selectOption(holder().person_id);
  let m = mark(page);
  await act(page, d.getByRole('button', {name: 'Add', exact: true}));
  const id = committed(page, m, 'patients.add').result.patient.id, card = page.locator('[data-id="' + id + '"]');
  assert.match(await textOf(card), /Noa.*Responsible adult/);
  await act(page, card.getByRole('button', {name: 'Edit'}));
  await page.getByRole('dialog').getByRole('textbox', {name: 'First name'}).fill('Noah');
  m = mark(page);
  await act(page, page.getByRole('dialog').getByRole('button', {name: 'Save'}));
  committed(page, m, 'patients.update');
  assert.equal((await ok('household.get')).patients.find(p => p.id === id).first_name, 'Noah');
  await act(page, card.getByRole('button', {name: 'Remove'}));
  m = mark(page);
  await act(page, page.getByRole('dialog').getByRole('button', {name: 'Remove'}));
  committed(page, m, 'patients.remove');
  assert.equal(await card.count(), 0);
  const busy = (await ok('appointments.list', {when: 'upcoming'})).appointments.map(a => a.patient.id).find(x => x !== holder().id);
  if (busy) {
    await act(page, page.locator('[data-id="' + busy + '"]').getByRole('button', {name: 'Remove'}));
    d = page.getByRole('dialog');
    await act(page, d.getByRole('button', {name: 'Remove'}));
    assert.match(await textOf(d.getByRole('alert').locator('visible=true').first()), /upcoming visit/i);
    assert.ok((await ok('household.get')).patients.some(p => p.id === busy), 'still in the family');
    await act(page, d.getByRole('button', {name: 'Never mind'}));
  }
  noNewErrors(e0);
});

test('profile and settings: contact details, the place searches start from, and each email choice, read back from the App', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  await go('/account/profile');
  const section = name => page.locator('section.card').filter({has: page.getByRole('heading', {name, exact: true})});
  await act(page, section('Contact details').getByRole('button', {name: 'Edit'}));
  await dialog('Contact details').getByRole('textbox', {name: 'Phone'}).fill('(310) 555-0199');
  await dialog('Contact details').getByRole('combobox', {name: 'Preferred language'}).selectOption('Mandarin');
  let m = mark(page);
  await act(page, dialog('Contact details').getByRole('button', {name: 'Save'}));
  committed(page, m, 'account.update');
  const a = (await ok('account.get')).account;
  assert.equal(a.preferred_language, 'Mandarin');
  assert.match(a.phone.replace(/\D/g, ''), /3105550199$/);
  // Moving the search start to Phoenix moves the home page there.
  await act(page, section('Home').getByRole('button', {name: 'Edit'}));
  await dialog('Home address').getByLabel('Search near').fill('85004');
  m = mark(page);
  await act(page, dialog('Home address').getByRole('button', {name: 'Save'}));
  committed(page, m, 'account.update');
  assert.match(await textOf(section('Home')), /Phoenix, AZ 85004/);
  await go('/');
  assert.equal(await seen(page.getByRole('textbox', {name: 'City, state or ZIP'}).or(page.getByLabel('City, state or ZIP'))).inputValue(), 'Phoenix, AZ 85004');
  await go('/account/settings');
  for (const [name, key] of [['Visit reminders by email', 'reminders_email'], ['Visit reminders by text', 'reminders_text'], ['Asking for a review', 'review_requests_email'], ['News from Visitwise', 'news_email']]) {
    const sw = page.getByRole('switch', {name}), was = await sw.getAttribute('aria-checked');
    m = mark(page);
    await act(page, sw);
    committed(page, m, 'preferences.update');
    assert.equal(await sw.getAttribute('aria-checked'), was === 'true' ? 'false' : 'true', name);
    assert.equal(String((await ok('account.get')).preferences[key]), was === 'true' ? 'false' : 'true', key);
  }
  noNewErrors(e0);
});

test('messages: unread first in the header, by topic, mark one and mark all as read', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), visit = (await ok('appointments.list', {when: 'upcoming'})).appointments.find(a => a.status === 'booked');
  for (const lead_hours of [72, 24]) await event('appointment.reminder_due', {appointment_id: visit.id, lead_hours});
  const all = await ok('notices.list');
  assert.ok(all.unread_count >= 2, 'two reminders are unread');
  await go('/messages');
  assert.equal(await page.locator('.msg-row').count(), Math.min(20, all.notices.length));
  assert.equal(await page.locator('.msg-row.is-unread').count(), all.notices.slice(0, 20).filter(n => !n.read_at).length);
  let m = mark(page);
  await act(page, page.locator('.msg-row.is-unread').first().getByRole('button', {name: 'Mark as read'}));
  committed(page, m, 'notices.mark_read');
  assert.equal((await ok('notices.list')).unread_count, all.unread_count - 1);
  const topic = [...new Set(all.notices.map(n => n.category))].find(c => c === 'reviews') || all.notices[0].category;
  await go('/messages?topic=' + topic);
  assert.equal(await page.locator('.msg-row').count(), Math.min(20, all.notices.filter(n => n.category === topic).length));
  await go('/messages');
  if (all.unread_count > 1) {
    m = mark(page);
    await act(page, page.getByRole('button', {name: 'Mark all as read'}));
    committed(page, m, 'notices.mark_read');
  }
  assert.equal((await ok('notices.list')).unread_count, 0);
  assert.equal(await page.locator('.msg-row.is-unread').count(), 0);
  noNewErrors(e0);
});
