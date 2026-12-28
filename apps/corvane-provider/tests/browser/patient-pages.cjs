'use strict';
// What the six patient pages share: the sub-navigation keeps the address's date and network
// from page to page; each page prints the patient and the date (and the network) it answers
// for; Covered since is on Eligibility only; the patient header's entry links; an unknown
// member. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, follow, patientPage, answersFor, SECTIONS } = require('./support/pages.cjs');

module.exports = [
  {
    name: 'Patient pages: the sub-navigation keeps the date and the network; each page prints the patient and what it answers for; Covered since is on Eligibility only; back walks the pages again',
    scene: 'patient-navigation',
    async run(t) {
      const { page } = t;
      const kept = { date: '2026-12-20', network: 'corvane-broad' };
      // The read whose echo each page shows, in sub-navigation order.
      const reads = {
        eligibility: t.call('eligibility.get', 0),
        benefits: t.call('benefits.summary'),
        limitations: t.call('eligibility.get', 1),
        lookup: t.call('procedures.lookup'),
        totals: t.call('totals.get'),
        history: t.call('history.list'),
      };
      await t.open(`/patients/m-0410/eligibility?date=${kept.date}&network=${kept.network}`);
      for (const [index, [route, label]] of SECTIONS.entries()) {
        const call = reads[route];
        if (index > 0) {
          await follow(t, page.getByRole('navigation', { name: 'Patient pages' }).getByRole('link', { name: label, exact: true }), (url) => url.pathname.endsWith(`/${route}`));
        }
        t.check(`${label}: the address keeps the date and the network`, isDeepStrictEqual(address(page), { pathname: `/patients/m-0410/${route}`, query: kept }));
        t.check(`${label}: the page read what the address asks for`, isDeepStrictEqual(sent(t, call.name).at(-1).arguments, call.arguments));
        await patientPage(t, { route, call, kept });
        if (route !== 'history') {
          t.check(`${label}: the date control shows the date of the address`, (await page.getByLabel('Date', { exact: true }).inputValue()) === kept.date);
        }
        if (route === 'benefits' || route === 'lookup') {
          t.check(`${label}: the page prints the network of the address`, (await answersFor(page)).includes('Corvane Broad') && call.result.network.id === kept.network);
        }
        t.check(`${label}: Covered since is ${route === 'eligibility' ? '' : 'not '}shown`, (await page.locator('#page').textContent()).includes('Covered since') === (route === 'eligibility'));
      }
      t.check('The pages sent the date and the network where they take them', isDeepStrictEqual(sent(t, 'procedures.lookup').map((item) => item.arguments), [reads.lookup.arguments])
        && reads.lookup.arguments.network === kept.network && reads.totals.arguments.date === kept.date);

      for (const [route, label] of SECTIONS.slice(0, -1).reverse()) {
        await page.goBack();
        await page.waitForURL((url) => url.pathname.endsWith(`/${route}`));
        await t.ready();
        t.check(`Back: ${label} again, for the same date`, (await page.getByRole('heading', { level: 1 }).innerText()) === label
          && isDeepStrictEqual(address(page).query, kept));
      }
      await patientPage(t, { route: 'eligibility', call: reads.eligibility, kept });
    },
  },
  {
    name: 'Patient pages: the narrow layout of Patient search and the six patient pages has no sideways scrolling',
    scene: 'patient-navigation',
    async run(t) {
      const { page } = t;
      await page.setViewportSize({ width: 390, height: 844 });
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      await t.open('/patients');
      t.check('Patient search fits a 390 pixel wide screen', await fits());
      for (const [route, label] of SECTIONS) {
        await t.open(`/patients/m-0410/${route}?date=2026-12-20&network=corvane-broad`);
        t.check(`${label} fits a 390 pixel wide screen`, (await page.locator('#patient-name').count()) === 1 && await fits());
        if (route === 'totals') await t.shot('totals-narrow');
      }
    },
  },
  {
    name: 'Patient header: with an access that allows the writes it links to a new estimate and a new claim for the member',
    scene: 'patient-header-sandbox',
    async run(t) {
      const { page } = t;
      await t.open('/patients/m-0410/eligibility');
      const header = page.locator('#page .patient-header');
      t.check('New estimate opens a new estimate for the member', (await header.getByRole('link', { name: 'New estimate', exact: true }).getAttribute('href')) === '/estimates/new?member=m-0410');
      t.check('New claim opens a new claim for the member', (await header.getByRole('link', { name: 'New claim', exact: true }).getAttribute('href')) === '/claims/new?member=m-0410');
      t.check('No reason is shown, since the access allows both', !(await header.innerText()).includes('view only') && (await header.getByRole('button').count()) === 0);
    },
  },
  {
    name: 'Patient pages: an address with an unknown member shows the portal\'s sentence and a way back to Patient search',
    scene: 'patient-not-found',
    async run(t) {
      const { page } = t;
      const call = t.call('eligibility.get');
      await t.open('/patients/m-9999/eligibility');
      const alert = page.locator('#page').getByRole('alert');
      t.check('The portal\'s sentence is shown as an alert', (await alert.innerText()) === call.result.message && (await alert.getAttribute('data-code')) === 'not_found');
      t.check('No patient header is drawn', (await page.locator('#page .patient-header').count()) === 0);
      await follow(t, page.getByRole('link', { name: 'Go to Patient search', exact: true }), '**/patients');
      t.check('The link opens Patient search', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Patient search');
    },
  },
];
