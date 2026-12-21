'use strict';
// Eligibility: a member's coverage on a date. The date control defaults to today and takes
// past and future dates, kept in the address; Covered since is shown apart from the benefit
// year; the networks link to the Benefits summary. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, follow, printed, patientPage, fieldsOf, answersFor } = require('./support/pages.cjs');

const fact = (scope, label) => scope.locator('.fact').filter({ has: scope.page().locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd');
const section = (page, title) => page.getByRole('region', { name: title, exact: true });
const dateBox = (page) => page.getByRole('form', { name: 'Date to answer for' }).getByLabel('Date', { exact: true });

// Types a date into the date control, presses Update and waits for the page drawn for it.
async function chooseDate(t, date) {
  await dateBox(t.page).fill(date);
  await t.page.getByRole('button', { name: 'Update', exact: true }).click();
  await t.page.waitForURL((url) => url.searchParams.get('date') === date);
  await t.ready();
}

// The Coverage and Benefit year sections as {label: text}.
async function coverage(page) {
  const read = (title) => section(page, title).locator('.fact').evaluateAll((facts) => Object.fromEntries(facts.map((item) => [item.querySelector('dt').textContent.trim(), item.querySelector('dd').innerText.trim()])));
  return { coverage: await read('Coverage'), year: await read('Benefit year') };
}

function expectedCoverage(result) {
  return {
    coverage: {
      Status: result.member.coverage_status,
      'Covered since': printed(result.covered_since),
      'Last day of coverage': result.terminated_on ? printed(result.terminated_on) : 'None on file',
      Plan: result.member.plan.name,
      'Group name': result.member.plan.group_name,
      'Group number': result.member.plan.group,
    },
    year: { Type: result.benefit_year.type, 'First day': printed(result.benefit_year.start), 'Last day': printed(result.benefit_year.end) },
  };
}

module.exports = [
  {
    name: 'Eligibility: an active member today; Covered since apart from the benefit year; the networks link to the Benefits summary; entry links disabled for a view-only access',
    scene: 'eligibility-active',
    async run(t) {
      const { page } = t;
      const call = t.call('eligibility.get');
      const { result } = call;
      await t.open('/patients/m-0410/eligibility');
      t.check('One eligibility.get was sent with the member only', isDeepStrictEqual(sent(t, 'eligibility.get').map((item) => item.arguments), [call.arguments]));
      const shown = await patientPage(t, { route: 'eligibility', call });
      t.check('The date control shows today, the date the read defaulted to', (await dateBox(page).inputValue()) === result.date && result.defaulted.includes('date'));
      t.check('The page says the date is today because none was chosen', (await answersFor(page)).includes(`${printed(result.date)} (today; no date was chosen)`));
      t.check('Coverage and benefit year are shown apart, as read', isDeepStrictEqual(await coverage(page), expectedCoverage(result)));
      t.check('Covered since is in Coverage only, not in Benefit year', (await section(page, 'Benefit year').innerText()).includes('Covered since') === false);
      const fields = fieldsOf(shown, call);
      t.check('Every displayed field of the read carries data-field', ['member.first_name', 'member.last_name', 'member.member_id', 'member.date_of_birth',
        'member.relationship', 'member.plan.name', 'member.plan.group_name', 'member.plan.group', 'member.coverage_status', 'date', 'defaulted.0', 'covered_since', 'terminated_on',
        'benefit_year.type', 'benefit_year.start', 'benefit_year.end', 'views.0.name', 'views.1.name', 'views.2.name'].every((field) => fields.has(field)));
      const networks = section(page, 'Networks').getByRole('link');
      t.check('The networks are listed in the plan\'s order', isDeepStrictEqual(await networks.allInnerTexts(), result.views.map((view) => view.name)));
      for (const label of ['New estimate', 'New claim']) {
        const control = page.locator('#page .patient-header').getByRole('button', { name: label, exact: true });
        t.check(`${label} is disabled with the reason, because the access is view only`, await control.isDisabled()
          && (await page.locator('#page .patient-header').innerText()).includes('Your portal access is view only, so this action is not available.'));
      }
      await t.shot('eligibility');

      const broad = result.views[1];
      await follow(t, networks.nth(1), (url) => url.pathname.endsWith('/benefits'));
      t.check('The second network opens its Benefits summary', isDeepStrictEqual(address(page), { pathname: '/patients/m-0410/benefits', query: { network: broad.id } })
        && (await page.getByRole('tab', { selected: true }).innerText()) === broad.name
        && isDeepStrictEqual(sent(t, 'benefits.summary').map((item) => item.arguments), [t.call('benefits.summary').arguments]));
      await page.goBack();
      await page.waitForURL((url) => url.pathname.endsWith('/eligibility'));
      await t.ready();
      t.check('Back returns to Eligibility', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Eligibility'
        && isDeepStrictEqual(await coverage(page), expectedCoverage(result)));
    },
  },
  {
    name: 'Eligibility: a terminated member shows the last day of coverage; a past date chosen in the date control stays in the address across reload and back',
    scene: 'eligibility-terminated',
    async run(t) {
      const { page } = t;
      const today = t.call('eligibility.get', 0);
      const before = t.call('eligibility.get', 1);
      await t.open('/patients/m-0411/eligibility');
      await patientPage(t, { route: 'eligibility', call: today });
      t.check('Today the member is Terminated, with the last day of coverage', isDeepStrictEqual(await coverage(page), expectedCoverage(today.result))
        && today.result.member.coverage_status === 'Terminated');

      await chooseDate(t, before.arguments.date);
      t.check('Update sent the chosen date', isDeepStrictEqual(sent(t, 'eligibility.get').at(-1).arguments, before.arguments));
      t.check('The address holds the date', isDeepStrictEqual(address(page), { pathname: '/patients/m-0411/eligibility', query: { date: before.arguments.date } }));
      await patientPage(t, { route: 'eligibility', call: before, kept: { date: before.arguments.date } });
      t.check('On the chosen date the member was Active', isDeepStrictEqual(await coverage(page), expectedCoverage(before.result)) && before.result.member.coverage_status === 'Active');
      t.check('The page answers for the chosen date, without the "today" note', !(await answersFor(page)).includes('today'));

      await t.reload();
      t.check('A reload answers for the same date', (await dateBox(page).inputValue()) === before.arguments.date
        && isDeepStrictEqual(await coverage(page), expectedCoverage(before.result)));
      await page.goBack();
      await page.waitForURL((url) => !url.searchParams.has('date'));
      await t.ready();
      t.check('Back answers for today again', (await dateBox(page).inputValue()) === today.result.date
        && isDeepStrictEqual(await coverage(page), expectedCoverage(today.result)));
    },
  },
  {
    name: 'Eligibility: a member not yet covered today; the date control takes a future date; /patients/:id opens Eligibility with the address\'s date',
    scene: 'eligibility-not-yet-effective',
    async run(t) {
      const { page } = t;
      const today = t.call('eligibility.get', 0);
      const later = t.call('eligibility.get', 1);
      await t.open('/patients/m-0415/eligibility');
      await patientPage(t, { route: 'eligibility', call: today });
      t.check('Today the member is Not yet effective and covered from the first day of coverage', isDeepStrictEqual(await coverage(page), expectedCoverage(today.result))
        && today.result.member.coverage_status === 'Not yet effective');

      await chooseDate(t, later.arguments.date);
      t.check('A future date is accepted and answered: the member is Active then', isDeepStrictEqual(await coverage(page), expectedCoverage(later.result))
        && later.result.member.coverage_status === 'Active');

      await t.open(`/patients/m-0415?date=${later.arguments.date}`);
      t.check('The member\'s address opens Eligibility and keeps the date', isDeepStrictEqual(address(page), { pathname: '/patients/m-0415/eligibility', query: { date: later.arguments.date } })
        && isDeepStrictEqual(await coverage(page), expectedCoverage(later.result)));
    },
  },
  {
    name: 'Eligibility: Covered since is not the first day of the benefit year, and the two are shown apart',
    scene: 'eligibility-benefit-year',
    async run(t) {
      const { page } = t;
      const call = t.call('eligibility.get');
      await t.open('/patients/m-0521/eligibility');
      await patientPage(t, { route: 'eligibility', call });
      const shown = await coverage(page);
      t.check('Coverage and the benefit year that starts July 1 are shown as read', isDeepStrictEqual(shown, expectedCoverage(call.result))
        && call.result.benefit_year.type === 'Starts July 1');
      t.check('Covered since differs from the first day of the benefit year', shown.coverage['Covered since'] !== shown.year['First day']);
      t.check('The subscriber is named for a member who is not the subscriber', (await fact(page.locator('#page .patient-header'), 'Subscriber').innerText())
        === `${call.result.member.subscriber.first_name} ${call.result.member.subscriber.last_name}`);
    },
  },
];
