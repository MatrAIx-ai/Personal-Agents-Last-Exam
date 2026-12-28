'use strict';
// Totals: what a member has used in a benefit year, and one row per network with the
// annual maximum left and the deductible left. Another benefit year can be chosen beside
// the date and is kept in the address. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, money, printed, patientPage, fieldsOf, answersFor } = require('./support/pages.cjs');

const COLUMNS = ['Network', 'Annual maximum', 'Annual maximum left', 'Deductible, individual', 'Deductible, family', 'Deductible left',
  'Orthodontic lifetime maximum', 'Orthodontics left'];
const table = (page) => page.getByRole('table', { name: 'Annual maximum and deductible left in each network' });
const amount = (cents) => (cents === null ? '—' : money(cents));

async function shown(page) {
  return {
    used: await page.getByRole('region', { name: 'Used in this benefit year' }).locator('.fact').evaluateAll((facts) => Object.fromEntries(facts.map((item) => [
      item.querySelector('dt').textContent.trim(), item.querySelector('dd').innerText.trim()]))),
    columns: await table(page).locator('thead th').allInnerTexts(),
    rows: await table(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.innerText.trim()))),
  };
}

function expected({ figures }) {
  return {
    used: {
      'Annual maximum used': money(figures.annual_max_used_cents),
      'Deductible paid by the member': money(figures.deductible_paid_member_cents),
      'Deductible paid by the family': money(figures.deductible_paid_family_cents),
      'Orthodontics paid, lifetime': money(figures.ortho_lifetime_paid_cents),
    },
    columns: COLUMNS,
    rows: figures.views.map((view) => [view.network.name, amount(view.annual_max_cents), amount(view.annual_max_remaining_cents),
      amount(view.deductible_individual_cents), amount(view.deductible_family_cents), amount(view.deductible_remaining_cents),
      amount(view.ortho_lifetime_max_cents), amount(view.ortho_remaining_cents)]),
  };
}

const yearLine = (result) => `${printed(result.benefit_year.start)} to ${printed(result.benefit_year.end)}, ${result.benefit_year.type}`;

module.exports = [
  {
    name: 'Totals: what is used in the benefit year and, in one row per network, the annual maximum left and the deductible left',
    scene: 'totals-current',
    async run(t) {
      const { page } = t;
      const call = t.call('totals.get');
      const { result } = call;
      await t.open('/patients/m-0410/totals');
      t.check('One totals.get was sent with the member only', isDeepStrictEqual(sent(t, 'totals.get').map((item) => item.arguments), [call.arguments]));
      const fields = fieldsOf(await patientPage(t, { route: 'totals', call }), call);
      t.check('The page prints the benefit year it answers for, the one that includes the date', (await answersFor(page)).includes(
        `${yearLine(result)} (the one that includes the date; none was chosen)`));
      t.check('Used, and one row per network with what is left, as read', isDeepStrictEqual(await shown(page), expected(result)));
      t.check('One row per network of the plan', result.figures.views.length === 3 && (await table(page).locator('tbody th[scope="row"]').count()) === 3);
      t.check('The deductible left differs by network', new Set(result.figures.views.map((view) => view.deductible_remaining_cents)).size > 1);
      t.check('Every displayed field of the read carries data-field', ['date', 'benefit_year.start', 'benefit_year.end', 'benefit_year.type',
        'figures.annual_max_used_cents', 'figures.deductible_paid_member_cents', 'figures.deductible_paid_family_cents', 'figures.ortho_lifetime_paid_cents',
        'figures.views.0.network.name', 'figures.views.0.annual_max_remaining_cents', 'figures.views.2.deductible_remaining_cents', 'figures.views.1.ortho_remaining_cents']
        .every((field) => fields.has(field)));
      await t.shot('totals');

      const reads = t.requests.length;
      await page.evaluate(() => { document.querySelector('#page .page-body').dataset.probe = 'old'; });
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.locator('#page .page-body:not([data-probe])').waitFor();
      await t.ready();
      t.check('Refresh reads the totals again with the same arguments and shows them', isDeepStrictEqual(t.requests.slice(reads).filter((request) => request.name === call.name)
        .map((request) => request.arguments), [call.arguments]) && isDeepStrictEqual(await shown(page), expected(result)));
    },
  },
  {
    name: 'Totals: another benefit year chosen beside the date is read and kept in the address across reload and back',
    scene: 'totals-benefit-year',
    async run(t) {
      const { page } = t;
      const [current, earlier] = t.calls('totals.get');
      await t.open('/patients/m-0520/totals');
      await patientPage(t, { route: 'totals', call: current });
      t.check('The year that includes today starts July 1', (await answersFor(page)).includes(yearLine(current.result)) && current.result.benefit_year.type === 'Starts July 1');
      t.check('Totals of the current year are shown, without orthodontic amounts for this plan', isDeepStrictEqual(await shown(page), expected(current.result)));
      const year = page.getByLabel('Benefit year starting in', { exact: true });
      t.check('The benefit year control offers the one that includes the date first', (await year.inputValue()) === ''
        && (await year.locator('option').first().innerText()) === 'The one that includes the date');

      await year.selectOption(String(earlier.arguments.benefit_year));
      await page.getByRole('button', { name: 'Update', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.has('benefit_year'));
      await t.ready();
      t.check('Update sent the benefit year and no date', isDeepStrictEqual(sent(t, 'totals.get').at(-1).arguments, earlier.arguments));
      t.check('The address holds the benefit year', isDeepStrictEqual(address(page), { pathname: '/patients/m-0520/totals', query: { benefit_year: String(earlier.arguments.benefit_year) } }));
      await patientPage(t, { route: 'totals', call: earlier });
      t.check('The earlier year is shown, without the "none was chosen" note', (await answersFor(page)).includes(yearLine(earlier.result))
        && !(await answersFor(page)).includes('none was chosen'));
      t.check('Its totals are shown', isDeepStrictEqual(await shown(page), expected(earlier.result)));

      await t.reload();
      t.check('A reload keeps the benefit year', (await year.inputValue()) === String(earlier.arguments.benefit_year) && isDeepStrictEqual(await shown(page), expected(earlier.result)));
      await page.goBack();
      await page.waitForURL((url) => !url.searchParams.has('benefit_year'));
      await t.ready();
      t.check('Back shows the current year again', (await year.inputValue()) === '' && isDeepStrictEqual(await shown(page), expected(current.result)));
    },
  },
  {
    name: 'Totals: no totals for a member not yet covered on the date',
    scene: 'totals-not-covered',
    async run(t) {
      const { page } = t;
      const call = t.call('totals.get');
      await t.open('/patients/m-0415/totals');
      await patientPage(t, { route: 'totals', call });
      const alert = page.locator('#page .patient-content').getByRole('alert');
      t.check('An alert says no totals are shown, with the status on the date', call.result.figures === null
        && (await alert.innerText()).startsWith('No totals are shown for this date') && (await alert.innerText()).includes('Not yet effective'));
      t.check('No table is shown', (await page.locator('#page table').count()) === 0);
    },
  },
];
