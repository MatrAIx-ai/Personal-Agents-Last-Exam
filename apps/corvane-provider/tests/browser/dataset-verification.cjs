'use strict';
// Workflows W1 to W3 on the delivered dataset: find the patient; eligibility and benefits; the
// procedure lookup, totals and history. Each has its main path and an error path, in order, with
// a named screenshot at each step (w1-..., w2-..., w3-...), and every page is compared with the
// operations' own answers (support/dataset.cjs). W3 also posts a service (service.posted) and
// shows the lookup and the totals changed after Refresh.
const { isDeepStrictEqual } = require('node:util');
const { checkParity, step } = require('./support/dataset.cjs');
const { address, follow, printed, sent } = require('./support/pages.cjs');

const searchForm = (page) => page.getByRole('form', { name: 'Patient search' });
const box = (page, name) => searchForm(page).getByRole('textbox', { name, exact: true });
const membersFound = (page) => page.getByRole('table', { name: 'Members found' });
const heading = (page) => page.getByRole('heading', { level: 1 }).innerText();
const lookupForm = (page) => page.getByRole('form', { name: 'Procedure lookup' });
const answers = (page) => page.getByRole('table', { name: /^Answers under / });
const refreshButton = (page) => page.getByRole('button', { name: 'Refresh', exact: true });

async function search(t, criteria) {
  const { page } = t;
  await searchForm(page).getByRole('radio', { name: criteria.member_id ? 'Member ID and date of birth' : 'Name and date of birth', exact: true }).check();
  if (criteria.member_id) await box(page, 'Member ID').fill(criteria.member_id);
  if (criteria.last_name) await box(page, 'Last name').fill(criteria.last_name);
  if (criteria.first_name) await box(page, 'First name').fill(criteria.first_name);
  await searchForm(page).getByLabel('Date of birth', { exact: true }).fill(criteria.date_of_birth);
  await searchForm(page).getByRole('button', { name: 'Search', exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get('date_of_birth') === criteria.date_of_birth && url.searchParams.get('first_name') === (criteria.first_name || null));
  await t.ready();
}

// The listed members' IDs, in the order shown.
const listedIds = (page) => membersFound(page).locator('[data-field$=".member_id"]').evaluateAll((cells) => cells
  .filter((cell) => /^members\.\d+\.member_id$/.test(cell.dataset.field)).map((cell) => cell.dataset.value));

// Clicks Refresh and waits for the page drawn again.
async function refreshed(t) {
  await t.page.locator('#page .page-body').evaluate((element) => { element.dataset.stale = ''; });
  await refreshButton(t.page).click();
  await t.page.locator('#page .page-body:not([data-stale])').waitFor();
  await t.ready();
}

async function fillLines(page, lines) {
  for (const [index, line] of lines.entries()) {
    await lookupForm(page).getByLabel(`Line ${index + 1} procedure`, { exact: true }).selectOption(line.procedure_id);
    if (line.tooth) await lookupForm(page).getByLabel(`Line ${index + 1} tooth`, { exact: true }).fill(line.tooth);
  }
}

async function lookUp(t) {
  await lookupForm(t.page).getByRole('button', { name: 'Look up', exact: true }).click();
  await t.page.waitForURL((url) => url.searchParams.has('line'));
  await t.ready();
}

module.exports = [
  {
    name: 'Dataset W1, find the patient: a subscriber\'s member ID with a child\'s date of birth lists the family, subscriber first, and the child\'s name opens her Eligibility',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const criteria = { member_id: 'm-1040', date_of_birth: '2015-03-22' };
      const result = await t.read('members.search', criteria);
      await t.open('/patients');
      t.check('Patient search offers two ways to search and lists no member before a search', (await heading(page)) === 'Patient search'
        && (await searchForm(page).getByRole('radio').count()) === 2 && (await membersFound(page).count()) === 0);
      await step(t, 'w1-01-patient-search', { label: 'Patient search before a search', values: false });

      await search(t, criteria);
      t.check('One search was sent, as typed', isDeepStrictEqual(sent(t, 'members.search').map((call) => call.arguments), [criteria]));
      t.check('The family on the subscriber ID is listed, the subscriber first', result.match === 'family'
        && isDeepStrictEqual(await listedIds(page), result.members.map((member) => member.member_id))
        && result.members[0].relationship === 'subscriber');
      await step(t, 'w1-02-family-on-the-subscriber-id', { label: 'Family listed' });
      await t.reload();
      t.check('After a reload the address keeps the search and the same family is listed', isDeepStrictEqual(address(page), { pathname: '/patients', query: criteria })
        && isDeepStrictEqual(await listedIds(page), result.members.map((member) => member.member_id)));
      await step(t, 'w1-03-family-after-a-reload', { label: 'Family after a reload' });

      const child = result.members.find((member) => member.date_of_birth === criteria.date_of_birth);
      t.check('The child has a member ID of her own', child.member_id !== criteria.member_id);
      await follow(t, membersFound(page).getByRole('link', { name: `${child.first_name} ${child.last_name}` }), `**/patients/${child.member_id}/eligibility`);
      t.check('Her name opens her Eligibility page', (await heading(page)) === 'Eligibility');
      await step(t, 'w1-04-eligibility-of-the-child', { label: 'Eligibility of the child' });
    },
  },
  {
    name: 'Dataset W1, error path: the practice\'s spelling of a name finds no member, the plan\'s spelling finds her, and two letters of a first name are refused',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const practiceSpelling = { last_name: 'Morrow', first_name: 'Kat', date_of_birth: '1991-10-27' };
      const planSpelling = { ...practiceSpelling, first_name: 'Cai' };
      await t.open('/patients');
      await search(t, practiceSpelling);
      const none = await t.read('members.search', practiceSpelling);
      t.check('No member matches the practice\'s spelling', none.match === 'none' && (await membersFound(page).count()) === 0
        && (await page.locator('#page [data-field="match"]').getAttribute('data-value')) === 'none');
      await step(t, 'w1-05-no-member-for-the-practices-spelling', { label: 'No match' });

      await search(t, planSpelling);
      const found = await t.read('members.search', planSpelling);
      t.check('The plan\'s spelling finds one member, listed with the name the plan registers', found.match === 'exact'
        && isDeepStrictEqual(await listedIds(page), found.members.map((member) => member.member_id))
        && (await membersFound(page).innerText()).includes(`${found.members[0].first_name} ${found.members[0].last_name}`));
      await step(t, 'w1-06-the-plans-spelling-finds-her', { label: 'The plan\'s spelling' });

      await search(t, { ...practiceSpelling, first_name: 'Ca' });
      const alert = searchForm(page).getByRole('alert').filter({ hasText: 'first 3 letters' });
      t.check('Two letters of a first name are refused with the portal\'s sentence, and nothing is listed', (await alert.count()) === 1
        && (await alert.getAttribute('data-code')) === 'invalid_input' && (await membersFound(page).count()) === 0);
      await step(t, 'w1-07-refused-search', { label: 'The refused search', values: false });
    },
  },
  {
    name: 'Dataset W2, eligibility and benefits: coverage that ended, a date inside it, the three networks of the Benefits summary and a closed panel opened',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      await t.open('/patients/m-1121/eligibility');
      const ended = await t.read('eligibility.get', { member_id: 'm-1121' });
      t.check('Today the member is Terminated; the last day of coverage and Covered since are shown', ended.member.coverage_status === 'Terminated'
        && (await page.locator('#page').innerText()).includes(printed(ended.terminated_on))
        && (await page.locator('#page').innerText()).includes(printed(ended.covered_since)));
      await step(t, 'w2-01-eligibility-coverage-ended', { label: 'Eligibility today' });

      const dateBox = page.getByRole('form', { name: 'Date to answer for' }).getByLabel('Date', { exact: true });
      await dateBox.fill('2026-06-15');
      await page.getByRole('button', { name: 'Update', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('date') === '2026-06-15');
      await t.ready();
      const inside = await t.read('eligibility.get', { member_id: 'm-1121', date: '2026-06-15' });
      t.check('On a date inside coverage the member is Active, and the date stays in the address', inside.member.coverage_status === 'Active'
        && isDeepStrictEqual(address(page), { pathname: '/patients/m-1121/eligibility', query: { date: '2026-06-15' } }));
      await step(t, 'w2-02-eligibility-on-a-date-inside-coverage', { label: 'Eligibility on 06/15/2026' });

      await t.open('/patients/m-1245/benefits');
      const first = await t.read('benefits.summary', { member_id: 'm-1245' });
      t.check('The summary opens on the plan\'s first network and says that it was not chosen', first.defaulted.includes('network')
        && (await page.getByRole('tab', { selected: true }).innerText()).trim() === first.views[0].name);
      t.check('The percentages are headed "Corvane pays"', await page.getByRole('columnheader', { name: 'Corvane pays' }).first().isVisible());
      await step(t, 'w2-03-benefits-first-network', { label: `Benefits summary, ${first.network.name}` });
      const figures = [first.figures];
      for (const [index, view] of first.views.slice(1).entries()) {
        await follow(t, page.getByRole('tab', { name: view.name, exact: true }), (url) => url.searchParams.get('network') === view.id);
        figures.push((await t.read('benefits.summary', { member_id: 'm-1245', network: view.id })).figures);
        await step(t, `w2-0${4 + index}-benefits-${view.id}`, { label: `Benefits summary, ${view.name}` });
      }
      const last = first.views[first.views.length - 1];
      await t.reload();
      t.check('After a reload the chosen tab is still shown', (await page.getByRole('tab', { selected: true }).innerText()).trim() === last.name
        && isDeepStrictEqual(address(page), { pathname: '/patients/m-1245/benefits', query: { network: last.id } }));
      await step(t, 'w2-06-benefits-tab-after-a-reload', { label: `Benefits summary, ${last.name}, after a reload` });
      t.check('The three networks have different figures', figures.length === 3 && new Set(figures.map((item) => JSON.stringify(item))).size === 3);

      const lastYear = await t.read('benefits.summary', { member_id: 'm-1245', date: '2025-12-31' });
      const renewed = await t.read('benefits.summary', { member_id: 'm-1245', date: '2026-01-01' });
      await t.open('/patients/m-1245/benefits?date=2025-12-31');
      await checkParity(t, 'Benefits summary on 12/31/2025');
      await t.open('/patients/m-1245/benefits?date=2026-01-01');
      t.check('The plan version that starts on January 1 applies from that day: the deductible changes', lastYear.plan_version.id !== renewed.plan_version.id
        && renewed.plan_version.effective_from === '2026-01-01'
        && lastYear.figures.deductible_individual_cents !== renewed.figures.deductible_individual_cents);
      await step(t, 'w2-07-benefits-after-the-renewal', { label: 'Benefits summary on 01/01/2026' });

      await t.open('/patients/m-1245/limitations');
      const toggles = page.locator('#page button[aria-expanded]');
      t.check('The five panels are closed and none is read', (await toggles.count()) === 5
        && (await toggles.evaluateAll((buttons) => buttons.every((button) => button.getAttribute('aria-expanded') === 'false')))
        && sent(t, 'benefits.panel').length === 0);
      await page.getByRole('button', { name: 'Waiting periods', exact: true }).click();
      await page.getByRole('region', { name: 'Waiting periods' }).waitFor();
      await t.ready();
      t.check('Opening one panel reads it once', sent(t, 'benefits.panel').length === 1);
      await step(t, 'w2-08-limitations-one-panel-open', { label: 'Limitations and exclusions, one panel open' });
    },
  },
  {
    name: 'Dataset W2, error path: no benefits after coverage ended, and a network the plan does not have is refused',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      await t.open('/patients/m-1121/benefits');
      const result = await t.read('benefits.summary', { member_id: 'm-1121' });
      t.check('No figures are shown and the page says why', result.figures === null
        && (await page.locator('#page').innerText()).includes('No benefits are shown for this date'));
      await step(t, 'w2-09-no-benefits-after-coverage-ended', { label: 'Benefits summary after coverage ended' });

      await t.open('/patients/m-1245/benefits?network=corvane-gold');
      const alert = page.locator('#page').getByRole('alert').filter({ hasText: 'corvane-gold' });
      t.check('The unknown network is refused with the portal\'s sentence', (await alert.count()) >= 1
        && (await alert.first().getAttribute('data-code')) === 'invalid_input');
      await step(t, 'w2-10-unknown-network-refused', { label: 'The refused network', values: false });
    },
  },
  {
    name: 'Dataset W3, lookup, totals and history: ten lines answered in four ways, totals by network, history newest first, and a posted service shown after Refresh',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const lines = [{ procedure_id: 'periodic-exam' }, { procedure_id: 'cleaning' }, { procedure_id: 'bitewing-xrays' }, { procedure_id: 'full-mouth-xrays' },
        { procedure_id: 'filling', tooth: '30' }, { procedure_id: 'crown' }, { procedure_id: 'crown', tooth: '3' }, { procedure_id: 'implant', tooth: '3' },
        { procedure_id: 'whitening' }, { procedure_id: 'night-guard' }];
      await t.open('/patients/m-1270/lookup');
      await fillLines(page, lines);
      await lookUp(t);
      const result = await t.read('procedures.lookup', { member_id: 'm-1270', lines });
      t.check('The ten lines were sent as typed', isDeepStrictEqual(sent(t, 'procedures.lookup').slice(-1)[0].arguments, { member_id: 'm-1270', lines }));
      t.check('Each kind of answer occurs: figures, a tooth is required, not shown online and not covered',
        ['figures', 'tooth_required', 'not_shown_online', 'not_covered'].every((kind) => result.lines.some((line) => line.answer === kind)));
      const rows = await answers(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => tr.dataset.answer));
      t.check('The answers table has a row for each line, answered as read', isDeepStrictEqual(rows, result.lines.map((line) => line.answer || 'none')));
      t.check('The share is headed "Patient pays (coinsurance)"', await answers(page).getByRole('columnheader', { name: 'Patient pays (coinsurance)' }).isVisible());
      await step(t, 'w3-01-lookup-ten-lines-four-answers', { label: 'Procedure lookup, ten lines' });
      await t.reload();
      t.check('After a reload the address keeps the ten lines and they are answered again', address(page).query.line.length === 10
        && isDeepStrictEqual(await answers(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => tr.dataset.answer)), result.lines.map((line) => line.answer || 'none')));
      await step(t, 'w3-02-lookup-after-a-reload', { label: 'Procedure lookup after a reload' });

      await t.open('/patients/m-1334/totals');
      const totals = await t.read('totals.get', { member_id: 'm-1334' });
      t.check('Totals has one row per network with the maximum and the deductible left', (await page.getByRole('table', { name: 'Annual maximum and deductible left in each network' })
        .locator('tbody tr').count()) === totals.figures.views.length);
      await step(t, 'w3-03-totals-by-network', { label: 'Totals' });

      await t.open('/patients/m-1367/history');
      const history = await t.read('history.list', { member_id: 'm-1367' });
      const dates = history.lines.map((line) => line.date);
      t.check('The history is newest first', isDeepStrictEqual(dates, [...dates].sort().reverse()));
      const text = await page.locator('#page').innerText();
      t.check('It names no provider and no network', !/Okafor|Lindqvist|Corvane Select|Corvane Broad|Out of network/.test(text));
      await step(t, 'w3-04-history-newest-first', { label: 'Service history' });

      // Another office's filling on tooth 30, posted at the end of the day, after the page was drawn.
      const asked = { member_id: 'm-1215', lines: [{ procedure_id: 'filling', tooth: '30' }, { procedure_id: 'cleaning' }] };
      await t.open('/patients/m-1215/lookup?line=filling.30&line=cleaning');
      const before = await t.read('procedures.lookup', asked);
      const usedBefore = (await t.read('totals.get', { member_id: 'm-1215' })).figures.annual_max_used_cents;
      t.check('Before: a filling on tooth 30 is payable and was never paid', before.lines[0].payable === true && before.lines[0].last_paid_date === null);
      await step(t, 'w3-05-lookup-before-a-service-is-posted');
      const service = { member_id: 'm-1215', date: '2026-12-31', procedure_id: 'filling', tooth: '30', allowed_cents: 15000, paid_cents: 12000, deductible_cents: 0 };
      const posted = await t.event({ event_id: 'browser-dataset-service', at: '2026-12-31T18:30:00-07:00', operation: 'service.posted', payload: service });
      t.record('w3-06 service.posted through env.apply_event', { event_id: posted.event_id, status: posted.status, version: posted.version });
      t.check('The page does not change by itself', (await page.locator('#page [data-field="lines.0.last_paid_date"]').getAttribute('data-value')) === 'null');
      await refreshed(t);
      const after = await t.read('procedures.lookup', asked);
      t.check('After Refresh: tooth 30 was last paid on the service date and is not payable until the limit allows', after.lines[0].last_paid_date === service.date
        && after.lines[0].payable === false && after.lines[0].not_payable_reason === 'Limit reached'
        && (await page.locator('#page [data-field="lines.0.last_paid_date"]').innerText()) === printed(service.date));
      await step(t, 'w3-06-lookup-after-the-service-and-refresh', { label: 'Procedure lookup after Refresh' });
      await follow(t, page.getByRole('navigation', { name: 'Patient pages' }).getByRole('link', { name: 'Totals', exact: true }), '**/patients/m-1215/totals');
      const usedAfter = (await t.read('totals.get', { member_id: 'm-1215' })).figures.annual_max_used_cents;
      t.check('Totals count the posted payment', usedAfter === usedBefore + service.paid_cents);
      await step(t, 'w3-07-totals-after-the-service', { label: 'Totals after the service' });
    },
  },
  {
    name: 'Dataset W3, error path: eleven lines are refused and so is a tooth that does not exist; the form keeps what was asked',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const eleven = ['periodic-exam', 'cleaning', 'bitewing-xrays', 'full-mouth-xrays', 'fluoride', 'sealant', 'filling.30', 'crown.3', 'night-guard', 'extraction.17', 'onlay.30'];
      await t.open(`/patients/m-1270/lookup?${eleven.map((line) => `line=${line}`).join('&')}`);
      const elevenAlert = lookupForm(page).getByRole('alert');
      t.check('Eleven lines are refused with the portal\'s sentence, and no line is answered', (await elevenAlert.first().getAttribute('data-code')) === 'invalid_input'
        && (await answers(page).count()) === 0);
      t.check('The page says the form keeps the first ten lines', (await lookupForm(page).innerText()).includes('Only the first ten lines are kept in the form.'));
      await step(t, 'w3-08-eleven-lines-refused');

      await t.open('/patients/m-1270/lookup');
      await fillLines(page, [{ procedure_id: 'crown', tooth: '33' }]);
      await lookUp(t);
      const alert = lookupForm(page).getByRole('alert');
      t.check('A tooth that does not exist is refused with the portal\'s sentence', (await alert.innerText()).includes('33 is not a tooth')
        && (await alert.getAttribute('data-code')) === 'invalid_input' && (await answers(page).count()) === 0);
      t.check('The form keeps the line', (await lookupForm(page).getByLabel('Line 1 tooth', { exact: true }).inputValue()) === '33');
      await step(t, 'w3-09-invalid-tooth-refused');
    },
  },
];
