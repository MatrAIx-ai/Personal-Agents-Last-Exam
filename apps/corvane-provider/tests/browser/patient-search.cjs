'use strict';
// Patient search (W1): two ways to search and no member list; the four kinds of match; a
// wrong date of birth; a refused search; the criteria in the address across reload and
// back; and the search form as other pages mount it. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { bound, mismatches, sent, address, follow, printed } = require('./support/pages.cjs');

const form = (scope) => scope.getByRole('form', { name: 'Patient search' });
const box = (scope, name) => form(scope).getByRole('textbox', { name, exact: true });
const BY_ID = 'Member ID and date of birth';
const BY_NAME = 'Name and date of birth';

// Fills the form with a scene's members.search arguments and submits it.
async function search(scope, criteria) {
  await form(scope).getByRole('radio', { name: criteria.member_id !== undefined ? BY_ID : BY_NAME, exact: true }).check();
  if (criteria.member_id !== undefined) await box(scope, 'Member ID').fill(criteria.member_id);
  if (criteria.last_name !== undefined) await box(scope, 'Last name').fill(criteria.last_name);
  if (criteria.first_name !== undefined) await box(scope, 'First name').fill(criteria.first_name);
  await form(scope).getByLabel('Date of birth', { exact: true }).fill(criteria.date_of_birth);
  await form(scope).getByRole('button', { name: 'Search', exact: true }).click();
}

// Searches on the page and waits for the page drawn for the new address.
async function searched(t, criteria) {
  await search(t.page, criteria);
  await t.page.waitForURL((url) => url.searchParams.get('date_of_birth') === criteria.date_of_birth);
  await t.ready();
}

// The listed members as rows of text: name, date of birth, member ID, relationship, subscriber.
const rows = (page) => page.getByRole('table', { name: 'Members found' }).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.innerText.trim())));
const expectedRows = (members) => members.map((member) => [`${member.first_name} ${member.last_name}`, printed(member.date_of_birth), member.member_id,
  member.relationship.charAt(0).toUpperCase() + member.relationship.slice(1), `${member.subscriber.first_name} ${member.subscriber.last_name}`]);

async function listsAsRead(t, result) {
  const shown = await bound(t.page);
  t.check('Every value shown is the value at its path in the read', shown.length > 0 && mismatches(t, shown).length === 0);
  t.check('The match is shown', shown.some((item) => item.field === 'match' && item.value === result.match));
  t.check('The members are listed in the order of the read, with their names as the plan registers them',
    isDeepStrictEqual(await rows(t.page), expectedRows(result.members)));
}

module.exports = [
  {
    name: 'Patient search: no member list; by member ID and date of birth one member matches, the search stays in the address and the name opens Eligibility',
    scene: 'search-exact-id',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      t.check('The page heading is Patient search', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Patient search');
      t.check('Before a search nothing is read and no member is listed', sent(t, 'members.search').length === 0 && (await page.locator('#page table').count()) === 0);
      t.check('There are exactly two ways to search', isDeepStrictEqual(await form(page).getByRole('radio').evaluateAll((inputs) => inputs.map((input) => input.labels[0].innerText)), [BY_ID, BY_NAME])
        && await form(page).getByRole('radio', { name: BY_ID }).isChecked());
      t.check('Searching by member ID shows no name fields', !(await box(page, 'Last name').isVisible()) && await box(page, 'Member ID').isVisible());
      await t.shot('patient-search');

      await searched(t, call.arguments);
      t.check('One search was sent with the member ID and the date of birth', sent(t, 'members.search').length === 1
        && isDeepStrictEqual(sent(t, 'members.search')[0].arguments, call.arguments));
      t.check('The address holds the search', isDeepStrictEqual(address(page), { pathname: '/patients', query: call.arguments }));
      await listsAsRead(t, call.result);
      t.check('The notice says one member matches', (await page.locator('#page [data-field="match"]').innerText()).includes('One member matches'));
      await t.shot('patient-search-exact');

      await t.reload();
      t.check('A reload shows the same search and result', (await box(page, 'Member ID').inputValue()) === call.arguments.member_id
        && isDeepStrictEqual(await rows(page), expectedRows(call.result.members)));
      await page.goBack();
      await page.waitForURL((url) => url.pathname === '/patients' && !url.search);
      await t.ready();
      t.check('Back returns to the empty search', (await page.locator('#page table').count()) === 0);
      await page.goForward();
      await page.waitForURL((url) => url.searchParams.get('member_id') === call.arguments.member_id);
      await t.ready();
      t.check('Forward shows the result again', isDeepStrictEqual(await rows(page), expectedRows(call.result.members)));

      const member = call.result.members[0];
      await follow(t, page.getByRole('link', { name: `${member.first_name} ${member.last_name}` }), `**/patients/${member.member_id}/eligibility`);
      t.check('The name opens the member\'s Eligibility page', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Eligibility'
        && isDeepStrictEqual(sent(t, 'eligibility.get').at(-1).arguments, t.call('eligibility.get').arguments));
    },
  },
  {
    name: 'Patient search: by last name, the first three letters and date of birth, accents and capitals ignored, the member is listed as the plan registers her',
    scene: 'search-exact-name',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await form(page).getByRole('radio', { name: BY_NAME, exact: true }).check();
      t.check('Searching by name shows the name fields and hides the member ID', await box(page, 'Last name').isVisible()
        && await box(page, 'First name').isVisible() && (await form(page).getByRole('textbox', { name: 'Member ID' }).count()) === 0);
      await searched(t, call.arguments);
      t.check('The search sent the name as typed', isDeepStrictEqual(sent(t, 'members.search')[0].arguments, call.arguments));
      await listsAsRead(t, call.result);
      const member = call.result.members[0];
      t.check('The plan registers a different spelling than the one typed', member.last_name !== call.arguments.last_name);
      await t.reload();
      t.check('After a reload the form is still a name search', await form(page).getByRole('radio', { name: BY_NAME, exact: true }).isChecked()
        && (await box(page, 'Last name').inputValue()) === call.arguments.last_name);
    },
  },
  {
    name: 'Patient search: a subscriber\'s member ID with a child\'s date of birth lists the family, the subscriber first, each with their own member ID',
    scene: 'search-family',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await searched(t, call.arguments);
      await listsAsRead(t, call.result);
      const listed = await rows(page);
      t.check('The scene is a family match of several members', call.result.match === 'family' && listed.length > 2);
      t.check('The subscriber is listed first', listed[0][3] === 'Subscriber' && listed[0][2] === call.arguments.member_id);
      t.check('The child whose date of birth was given is listed with her own member ID',
        listed.some((row) => row[1] === printed(call.arguments.date_of_birth) && row[2] !== call.arguments.member_id));
      t.check('The notice explains the family match', /family/.test(await page.locator('#page [data-field="match"]').innerText()));
      await t.shot('patient-search-family');
    },
  },
  {
    name: 'Patient search: two members with one name and date of birth are both listed',
    scene: 'search-multiple',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await searched(t, call.arguments);
      await listsAsRead(t, call.result);
      t.check('Both members are listed', call.result.match === 'multiple' && (await rows(page)).length === 2);
      t.check('The notice says more than one member matches', /More than one member/.test(await page.locator('#page [data-field="match"]').innerText()));
    },
  },
  {
    name: 'Patient search: the name on the practice\'s file finds no member; the first letters of the registered name find him',
    scene: 'search-none',
    async run(t) {
      const { page } = t;
      const [miss, hit] = t.calls('members.search');
      await t.open('/patients');
      await searched(t, miss.arguments);
      t.check('No member is listed and an alert says so', miss.result.match === 'none' && (await page.locator('#page table').count()) === 0
        && /No member matches/.test(await page.locator('#page [data-field="match"]').innerText())
        && (await page.locator('#page [data-field="match"]').getAttribute('role')) === 'alert');
      await box(page, 'First name').fill(hit.arguments.first_name);
      await form(page).getByRole('button', { name: 'Search', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('first_name') === hit.arguments.first_name);
      await t.ready();
      t.check('The second search is the registered name\'s first letters', isDeepStrictEqual(sent(t, 'members.search').at(-1).arguments, hit.arguments));
      await listsAsRead(t, hit.result);
    },
  },
  {
    name: 'Patient search: a member ID with a wrong date of birth finds no member',
    scene: 'search-wrong-birth-date',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await searched(t, call.arguments);
      t.check('No member is listed', call.result.match === 'none' && (await page.locator('#page table').count()) === 0
        && mismatches(t, await bound(page)).length === 0);
    },
  },
  {
    name: 'Patient search: a missing entry is marked before sending, and a refused search shows the portal\'s sentence above the form',
    scene: 'search-invalid',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await form(page).getByRole('radio', { name: BY_NAME, exact: true }).check();
      await box(page, 'Last name').fill(call.arguments.last_name);
      await form(page).getByRole('button', { name: 'Search', exact: true }).click();
      const missing = form(page).getByRole('alert');
      await missing.first().waitFor();
      t.check('Empty fields are marked and nothing is sent', sent(t, 'members.search').length === 0
        && (await form(page).getByLabel('Date of birth', { exact: true }).getAttribute('aria-invalid')) === 'true'
        && (await box(page, 'First name').getAttribute('aria-invalid')) === 'true');

      await searched(t, call.arguments);
      const alert = form(page).getByRole('alert').filter({ hasText: call.result.message });
      t.check('The portal\'s sentence is shown as an alert in the form', call.result.status === 'invalid_input' && (await alert.count()) === 1
        && (await alert.getAttribute('data-code')) === 'invalid_input');
      t.check('What was typed is kept and nothing is listed', (await box(page, 'First name').inputValue()) === call.arguments.first_name
        && (await page.locator('#page table').count()) === 0);
      await t.shot('patient-search-refused');
    },
  },
  {
    name: 'Patient search: the search form mounted by another page searches in place and hands the chosen member to its callback',
    scene: 'search-family',
    async run(t) {
      const { page } = t;
      const call = t.call('members.search');
      await t.open('/patients');
      await page.evaluate(async () => {
        const { mountSearch } = await import('/pages/search-form.js');
        const bridge = await import('/lib/bridge.js');
        const lab = document.createElement('div');
        lab.id = 'search-lab';
        document.getElementById('page').append(lab);
        window.chosen = [];
        const ctx = { read: (name, args) => bridge.read(name, args), isCurrent: () => true };
        await mountSearch(lab, ctx, { onChoose: (member) => window.chosen.push(member), chooseLabel: 'Use' });
      });
      const lab = page.locator('#search-lab');
      const before = page.url();
      await search(lab, call.arguments);
      await lab.getByRole('table', { name: 'Members found' }).waitFor();
      await t.ready();
      t.check('The search ran in place, without changing the address', page.url() === before && sent(t, 'members.search').length === 1);
      t.check('The members are listed as read', mismatches(t, await bound(page, '#search-lab')).length === 0);
      const first = call.result.members[0];
      const choose = lab.getByRole('button', { name: `Use ${first.first_name} ${first.last_name}`, exact: true });
      t.check('Each member has a choose button named with the member', (await lab.getByRole('button', { name: /^Use / }).count()) === call.result.members.length);
      await choose.click();
      t.check('The callback receives the members.search entry', isDeepStrictEqual(await page.evaluate(() => window.chosen), [first]));
    },
  },
];
