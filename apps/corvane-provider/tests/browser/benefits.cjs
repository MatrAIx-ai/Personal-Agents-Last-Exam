'use strict';
// Benefits summary: it opens on the plan's first network; the other network and "Out of
// network" are tabs of their own, kept in the address; every table caption names the
// network shown; the share is under "Corvane pays". Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, money, printed, patientPage, fieldsOf, answersFor } = require('./support/pages.cjs');

const PAYMENT = { monthly: 'Monthly', lump_sum: 'Lump sum' };
const cellsOf = (rows) => rows.evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.innerText.trim())));
const factsOf = (facts) => facts.evaluateAll((items) => Object.fromEntries(items.map((item) => [item.querySelector('dt').textContent.trim(), item.querySelector('dd').innerText.trim()])));

// The figures the tab panel shows for a network, in the shape of expected().
async function shown(page, network) {
  const panel = page.getByRole('tabpanel');
  const table = (name) => panel.getByRole('table', { name: `${name}, ${network}`, exact: true });
  return {
    version: await factsOf(panel.locator('.plan-version .fact')),
    maximum: await factsOf(panel.getByRole('region', { name: `Maximum and deductibles, ${network}`, exact: true }).locator('.fact')),
    categories: await cellsOf(table('What Corvane pays by category').locator('tbody tr')),
    services: await cellsOf(table('Limits of common services').locator('tbody tr')),
    ortho: (await table('Orthodontics').count()) ? await cellsOf(table('Orthodontics').locator('tbody tr')) : null,
  };
}

function expected(result) {
  const { figures } = result;
  const { ortho } = figures;
  return {
    version: { 'Plan version in force from': printed(result.plan_version.effective_from) },
    maximum: {
      'Annual maximum': money(figures.annual_max_cents),
      'Deductible, individual': money(figures.deductible_individual_cents),
      'Deductible, family': money(figures.deductible_family_cents),
    },
    categories: figures.categories.map((category) => [category.name, `${category.corvane_pays_pct}%`]),
    services: figures.common_services.map((service) => [service.procedure.name, service.limit ? service.limit.text : service.answer_text]),
    ortho: ortho ? [[`${ortho.corvane_pays_pct}%`, money(ortho.lifetime_max_cents),
      ortho.age_limit === null ? 'None' : `Treatment starts before age ${ortho.age_limit}`, PAYMENT[ortho.payment]]] : null,
  };
}

// Checks the tab panel against a benefits.summary call of the scene.
async function showsNetwork(t, call, label) {
  const { page } = t;
  const { result } = call;
  const network = result.network.name;
  t.check(`${label}: the ${network} tab is selected`, (await page.getByRole('tab', { selected: true }).innerText()) === network);
  t.check(`${label}: the page prints the network it answers for`, (await answersFor(page)).includes(network));
  const captions = await page.getByRole('tabpanel').locator('caption, h3').allInnerTexts();
  t.check(`${label}: every table caption and heading names ${network}`, captions.length >= 3 && captions.every((caption) => caption.endsWith(`, ${network}`)));
  t.check(`${label}: the figures are those read for ${network}`, isDeepStrictEqual(await shown(page, network), expected(result)));
}

const tabNames = (page) => page.getByRole('tab').allInnerTexts();

async function chooseTab(t, name, network) {
  await t.page.getByRole('tab', { name, exact: true }).click();
  await t.page.waitForURL((url) => url.searchParams.get('network') === network);
  await t.ready();
}

module.exports = [
  {
    name: 'Benefits summary: opens on the plan\'s first network; the other network and Out of network are tabs kept in the address; captions name the network; the share is under "Corvane pays"',
    scene: 'benefits-views',
    async run(t) {
      const { page } = t;
      const [first, broad, outside, select] = t.calls('benefits.summary');
      await t.open('/patients/m-0410/benefits');
      t.check('One benefits.summary was sent with the member only', isDeepStrictEqual(sent(t, 'benefits.summary').map((item) => item.arguments), [first.arguments]));
      const fields = fieldsOf(await patientPage(t, { route: 'benefits', call: first }), first);
      t.check('The three views are tabs in the plan\'s order', isDeepStrictEqual(await tabNames(page), first.result.views.map((view) => view.name)));
      t.check('It opens on the plan\'s first network and says no network was chosen', first.result.network.id === first.result.views[0].id
        && (await answersFor(page)).includes("the plan's first network; no network was chosen"));
      await showsNetwork(t, first, 'Opened');
      t.check('The category column is headed "Corvane pays"', isDeepStrictEqual(await page.getByRole('table', { name: /^What Corvane pays by category/ }).locator('thead th').allInnerTexts(), ['Category', 'Corvane pays']));
      t.check('The orthodontic share is headed "Corvane pays" too', (await page.getByRole('table', { name: /^Orthodontics/ }).locator('thead th').first().innerText()) === 'Corvane pays');
      t.check('Every displayed field of the read carries data-field', ['network.name', 'views.0.name', 'views.1.name', 'views.2.name', 'plan_version.effective_from',
        'figures.annual_max_cents', 'figures.deductible_individual_cents', 'figures.deductible_family_cents', 'figures.categories.0.name', 'figures.categories.0.corvane_pays_pct',
        'figures.common_services.0.procedure.name', 'figures.common_services.0.limit.text', 'figures.ortho.corvane_pays_pct', 'figures.ortho.lifetime_max_cents',
        'figures.ortho.age_limit', 'figures.ortho.payment'].every((field) => fields.has(field)));
      await t.shot('benefits-summary');

      await chooseTab(t, broad.result.network.name, broad.arguments.network);
      t.check('The Corvane Broad tab sent its network', isDeepStrictEqual(sent(t, 'benefits.summary').at(-1).arguments, broad.arguments));
      t.check('The address holds the network', isDeepStrictEqual(address(page), { pathname: '/patients/m-0410/benefits', query: { network: broad.arguments.network } }));
      t.check('Focus stays on the tab chosen', (await page.locator(':focus').innerText()) === broad.result.network.name);
      await showsNetwork(t, broad, 'Corvane Broad');
      await patientPage(t, { route: 'benefits', call: broad, kept: { network: broad.arguments.network } });

      await chooseTab(t, outside.result.network.name, outside.arguments.network);
      await showsNetwork(t, outside, 'Out of network');
      await page.goBack();
      await page.waitForURL((url) => url.searchParams.get('network') === broad.arguments.network);
      await t.ready();
      await showsNetwork(t, broad, 'Back');
      await t.reload();
      await showsNetwork(t, broad, 'Reload');
      await chooseTab(t, select.result.network.name, select.arguments.network);
      await showsNetwork(t, select, 'Corvane Select chosen');
    },
  },
  {
    name: 'Benefits summary: a plan whose first network is Corvane Broad and that has no orthodontic benefit',
    scene: 'benefits-no-ortho',
    async run(t) {
      const { page } = t;
      const call = t.call('benefits.summary');
      await t.open('/patients/m-0520/benefits');
      await patientPage(t, { route: 'benefits', call });
      t.check('The first tab, and the one selected, is Corvane Broad', (await tabNames(page))[0] === 'Corvane Broad' && call.result.views[0].id === 'corvane-broad');
      await showsNetwork(t, call, 'Opened');
      t.check('The page says the plan has no orthodontic benefit', (await page.locator('#page [data-field="figures.ortho"]').innerText()) === 'The plan has no orthodontic benefit under Corvane Broad.');
    },
  },
  {
    name: 'Benefits summary: no figures for a member who is terminated on the date',
    scene: 'benefits-not-covered',
    async run(t) {
      const { page } = t;
      const call = t.call('benefits.summary');
      await t.open('/patients/m-0411/benefits');
      await patientPage(t, { route: 'benefits', call });
      const alert = page.getByRole('tabpanel').getByRole('alert');
      t.check('An alert says no benefits are shown, with the status on the date', (await alert.innerText()).startsWith('No benefits are shown for this date')
        && (await alert.innerText()).includes(`On ${printed(call.result.date)} the member's coverage status is Terminated.`));
      t.check('No figures and no tables are shown', call.result.figures === null && (await page.locator('#page table').count()) === 0);
    },
  },
  {
    name: 'Benefits summary: a future date chosen in the date control shows the benefits of a member whose coverage starts before it',
    scene: 'benefits-future-date',
    async run(t) {
      const { page } = t;
      const [today, later] = t.calls('benefits.summary');
      await t.open('/patients/m-0415/benefits');
      await patientPage(t, { route: 'benefits', call: today });
      t.check('Today no benefits are shown', (await page.getByRole('tabpanel').getByRole('alert').innerText()).includes('Not yet effective'));
      await page.getByLabel('Date', { exact: true }).fill(later.arguments.date);
      await page.getByRole('button', { name: 'Update', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('date') === later.arguments.date);
      await t.ready();
      t.check('Update sent the date and kept the default network', isDeepStrictEqual(sent(t, 'benefits.summary').at(-1).arguments, later.arguments)
        && isDeepStrictEqual(address(page).query, { date: later.arguments.date }));
      await patientPage(t, { route: 'benefits', call: later, kept: { date: later.arguments.date } });
      await showsNetwork(t, later, 'On the future date');
    },
  },
  {
    name: 'Benefits summary: a network the plan does not have is refused with the portal\'s sentence and a link to the plan\'s first network on the same date',
    scene: 'benefits-unknown-network',
    async run(t) {
      const { page } = t;
      const [refused, first] = t.calls('benefits.summary');
      await t.open(`/patients/m-0410/benefits?date=${refused.arguments.date}&network=${refused.arguments.network}`);
      t.check('The network was refused', refused.result.status === 'invalid_input'
        && isDeepStrictEqual(sent(t, 'benefits.summary').map((item) => item.arguments), [refused.arguments]));
      const status = page.locator('#page .patient-status');
      t.check('The portal\'s sentence is shown above the page, and no tabs', (await status.getByRole('alert').innerText()) === refused.result.message
        && (await page.getByRole('tab').count()) === 0);
      const way = status.getByRole('link', { name: "Show the plan's first network", exact: true });
      t.check('The link leads to the plan\'s first network on the same date', (await way.getAttribute('href')) === `/patients/m-0410/benefits?date=${first.arguments.date}`);
      await way.click();
      await page.waitForURL((url) => !url.searchParams.has('network'));
      await t.ready();
      t.check('The link read the benefits on the date without a network', isDeepStrictEqual(sent(t, 'benefits.summary').at(-1).arguments, first.arguments));
      await patientPage(t, { route: 'benefits', call: first, kept: { date: first.arguments.date } });
      await showsNetwork(t, first, 'The first network');
    },
  },
];
