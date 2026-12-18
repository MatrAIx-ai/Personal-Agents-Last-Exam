'use strict';
// Service history: the member's paid lines, newest first, without provider or network;
// From and To narrow the dates and are kept in the address. Values come from the example
// scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, money, printed, patientPage, fieldsOf, answersFor } = require('./support/pages.cjs');

const COLUMNS = ['Date of service', 'Procedure', 'Tooth', 'Allowed amount', 'Deductible', 'Corvane paid'];
const table = (page) => page.getByRole('table', { name: 'Paid services, newest first' });
const rows = (page) => table(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.innerText.trim())));
const expectedRows = (result) => result.lines.map((line) => [printed(line.date), line.procedure.name, line.tooth || '—',
  money(line.allowed_cents), money(line.deductible_cents), money(line.paid_cents)]);
const range = (page) => page.getByRole('form', { name: 'Dates of service' });

// Names a provider or a network could be shown under, which this page must not show.
const NOT_SHOWN = ['Okafor', 'Lindqvist', 'Corvane Select', 'Corvane Broad', 'Out of network', 'Provider', 'Network'];

module.exports = [
  {
    name: 'Service history: paid lines newest first, with no provider and no network',
    scene: 'history-lines',
    async run(t) {
      const { page } = t;
      const call = t.call('history.list');
      const { result } = call;
      await t.open('/patients/m-0410/history');
      t.check('One history.list was sent with the member only', isDeepStrictEqual(sent(t, 'history.list').map((item) => item.arguments), [call.arguments]));
      const fields = fieldsOf(await patientPage(t, { route: 'history', call }), call);
      t.check('The page says the status is as of today, for every date of service', (await answersFor(page)).includes(`${printed(result.date)} (today)`)
        && (await answersFor(page)).includes('The first service on file') && (await answersFor(page)).includes('The last service on file'));
      t.check('The columns are the date, procedure, tooth and amounts only', isDeepStrictEqual(await table(page).locator('thead th').allInnerTexts(), COLUMNS));
      t.check('The lines are listed as read', isDeepStrictEqual(await rows(page), expectedRows(result)) && result.lines.length === 7);
      const dates = result.lines.map((line) => line.date);
      t.check('Newest first', isDeepStrictEqual(dates, [...dates].sort().reverse()));
      const text = await page.locator('#page .patient-content').innerText();
      t.check('No provider and no network is shown', NOT_SHOWN.every((word) => !text.includes(word)));
      t.check('Every displayed field of the read carries data-field', ['date', 'lines.0.date', 'lines.0.procedure.name', 'lines.3.tooth', 'lines.0.allowed_cents',
        'lines.3.deductible_cents', 'lines.0.paid_cents', 'from', 'to'].every((field) => fields.has(field)));
      t.check('There is no date control on this page, only the dates of service', (await page.getByRole('form', { name: 'Date to answer for' }).count()) === 0
        && (await range(page).count()) === 1);
      await t.shot('service-history');
    },
  },
  {
    name: 'Service history: From and To narrow the lines and stay in the address; All dates shows every line again',
    scene: 'history-range',
    async run(t) {
      const { page } = t;
      const [all, narrowed] = t.calls('history.list');
      await t.open('/patients/m-0412/history');
      await patientPage(t, { route: 'history', call: all });
      t.check('Every paid line is listed, orthodontic payments to another office included', isDeepStrictEqual(await rows(page), expectedRows(all.result)));

      await range(page).getByLabel('From', { exact: true }).fill(narrowed.arguments.from);
      await range(page).getByLabel('To', { exact: true }).fill(narrowed.arguments.to);
      await range(page).getByRole('button', { name: 'Show', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.has('from'));
      await t.ready();
      t.check('Show sent the dates', isDeepStrictEqual(sent(t, 'history.list').at(-1).arguments, narrowed.arguments));
      t.check('The address holds the dates', isDeepStrictEqual(address(page), { pathname: '/patients/m-0412/history', query: { from: narrowed.arguments.from, to: narrowed.arguments.to } }));
      await patientPage(t, { route: 'history', call: narrowed });
      t.check('Only the lines between the dates are listed', isDeepStrictEqual(await rows(page), expectedRows(narrowed.result))
        && narrowed.result.lines.length < all.result.lines.length);
      t.check('The page prints the dates it answers for', (await answersFor(page)).includes(printed(narrowed.arguments.from))
        && (await answersFor(page)).includes(printed(narrowed.arguments.to)));

      await t.reload();
      t.check('A reload keeps the dates', (await range(page).getByLabel('From', { exact: true }).inputValue()) === narrowed.arguments.from
        && isDeepStrictEqual(await rows(page), expectedRows(narrowed.result)));
      await page.getByRole('link', { name: 'All dates', exact: true }).click();
      await page.waitForURL((url) => !url.searchParams.has('from'));
      await t.ready();
      t.check('All dates lists every line again', isDeepStrictEqual(await rows(page), expectedRows(all.result)));
      await page.goBack();
      await page.waitForURL((url) => url.searchParams.has('from'));
      await t.ready();
      t.check('Back shows the narrowed lines', isDeepStrictEqual(await rows(page), expectedRows(narrowed.result)));
    },
  },
  {
    name: 'Service history: a member with no paid services',
    scene: 'history-empty',
    async run(t) {
      const { page } = t;
      const call = t.call('history.list');
      await t.open('/patients/m-0415/history');
      await patientPage(t, { route: 'history', call });
      t.check('The table says no paid services are on file', call.result.lines.length === 0
        && isDeepStrictEqual(await rows(page), [['No paid services are on file for this member.']]));
    },
  },
  {
    name: 'Service history: From after To is refused with the portal\'s sentence; the form keeps the dates and All dates leads back',
    scene: 'history-from-after-to',
    async run(t) {
      const { page } = t;
      const [all, refused] = t.calls('history.list');
      await t.open('/patients/m-0412/history');
      await range(page).getByLabel('From', { exact: true }).fill(refused.arguments.from);
      await range(page).getByLabel('To', { exact: true }).fill(refused.arguments.to);
      await range(page).getByRole('button', { name: 'Show', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.has('from'));
      await t.ready();
      t.check('Show sent the dates, and they were refused', refused.result.status === 'invalid_input'
        && isDeepStrictEqual(sent(t, 'history.list').at(-1).arguments, refused.arguments));
      t.check('The portal\'s sentence is shown above the page', (await page.locator('#page .patient-status').getByRole('alert').innerText()) === refused.result.message);
      t.check('The form keeps the dates, and no lines are listed', (await range(page).getByLabel('From', { exact: true }).inputValue()) === refused.arguments.from
        && (await range(page).getByLabel('To', { exact: true }).inputValue()) === refused.arguments.to && (await table(page).count()) === 0);
      await page.getByRole('link', { name: 'All dates', exact: true }).click();
      await page.waitForURL((url) => !url.searchParams.has('from'));
      await t.ready();
      t.check('All dates lists every line again', isDeepStrictEqual(await rows(page), expectedRows(all.result)));
    },
  },
];
