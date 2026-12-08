'use strict';
// The portal shell: the route table, the main navigation, History API navigation,
// Refresh, unknown addresses, an account that cannot be read, a visit without a session
// and the narrow layout.
// These tests draw only the Practice account page, so they do not depend on the
// calls other pages make.
const { isDeepStrictEqual } = require('node:util');

const SCENE = 'practice-view';

// Every page address and the route it must reach; the 19 routes of the portal.
const ROUTES = [
  ['/patients', 'patients', {}],
  ['/patients/M-1001/eligibility', 'eligibility', { id: 'M-1001' }],
  ['/patients/M-1001/benefits', 'benefits', { id: 'M-1001' }],
  ['/patients/M-1001/limitations', 'limitations', { id: 'M-1001' }],
  ['/patients/M-1001/lookup', 'lookup', { id: 'M-1001' }],
  ['/patients/M-1001/totals', 'totals', { id: 'M-1001' }],
  ['/patients/M-1001/history', 'history', { id: 'M-1001' }],
  ['/estimates', 'estimates', {}],
  ['/estimates/new', 'estimate-new', {}],
  ['/estimates/ES-12', 'estimate', { id: 'ES-12' }],
  ['/claims', 'claims', {}],
  ['/claims/new', 'claim-new', {}],
  ['/claims/CL-205', 'claim', { id: 'CL-205' }],
  ['/messages', 'messages', {}],
  ['/messages/new', 'message-new', {}],
  ['/messages/TH-3', 'message', { id: 'TH-3' }],
  ['/documents', 'documents', {}],
  ['/documents/DOC-1', 'document', { id: 'DOC-1' }],
  ['/practice', 'practice', {}],
];

const MAIN_NAVIGATION = ['Patients', 'Estimates', 'Claims', 'Messages', 'Documents', 'Practice account'];

module.exports = [
  {
    name: 'Shell: all 19 routes resolve, fixed segments win over parameters, unknown addresses do not',
    scene: SCENE,
    async run(t) {
      await t.open('/practice');
      const seen = await t.page.evaluate(async (paths) => {
        const router = await import('/lib/router.js');
        const probe = (path) => {
          const found = router.match(path);
          if (!found) return null;
          return found.redirect ? { redirect: found.redirect } : { id: found.route.id, params: found.params };
        };
        return {
          count: router.ROUTES.length,
          routes: paths.map(probe),
          modules: router.ROUTES.map((route) => `${route.module}.${route.view}`),
          redirects: [probe('/'), probe('/patients/M-1001')],
          unknown: [probe('/nothing-here'), probe('/claims/CL-205/lines'), probe('/patients/%E0%A4%A')],
          encoded: probe('/patients/M%201001/totals'),
          trailing: probe('/practice/'),
          links: [
            router.href('claim', { id: 'CL 7' }),
            router.href('benefits', { id: 'M-1001' }, { date: '2026-11-18', network: null }),
            router.href('lookup', { id: 'M-1001' }, { line: ['a', 'b'] }),
          ],
          // A flash with a node in it still fits in the browser history.
          flash: (() => {
            try {
              router.createRouter({ render: () => null })
                .navigate(window.location.pathname, { replace: true, flash: { kind: 'info', text: 'Lab receipt', children: document.createElement('strong') } });
              return 'kept';
            } catch (error) {
              return error.name;
            }
          })(),
        };
      }, ROUTES.map(([path]) => path));
      t.check('There are 19 routes', seen.count === 19);
      for (const [index, [path, id, params]] of ROUTES.entries()) {
        t.check(`${path} reaches ${id}`, isDeepStrictEqual(seen.routes[index], { id, params }));
      }
      t.check('Every route names a page module and a view', seen.modules.every((name) => /^[a-z]+\.(render|list|create|detail)$/.test(name)));
      t.check('/ forwards to Patient search and a bare patient address to Eligibility',
        isDeepStrictEqual(seen.redirects, [{ redirect: '/patients' }, { redirect: '/patients/M-1001/eligibility' }]));
      t.check('Unknown or malformed addresses match nothing', seen.unknown.every((item) => item === null));
      t.check('Parameters are decoded', isDeepStrictEqual(seen.encoded, { id: 'totals', params: { id: 'M 1001' } }));
      t.check('A trailing slash is ignored', isDeepStrictEqual(seen.trailing, { id: 'practice', params: {} }));
      t.check('Links are built with encoded parameters and a query',
        isDeepStrictEqual(seen.links, ['/claims/CL%207', '/patients/M-1001/benefits?date=2026-11-18', '/patients/M-1001/lookup?line=a&line=b']));
      t.check('A flash notice is stored as text, so one holding a node does not break navigation', seen.flash === 'kept');
    },
  },
  {
    name: 'Shell: header, navigation and title; links use the History API; back, forward, reload and Refresh keep the page',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      const before = t.call('practice.get').result;
      await t.open('/practice?view=first');
      const nav = page.getByRole('navigation', { name: 'Main' });
      t.check('The main navigation lists the six areas', isDeepStrictEqual(await nav.getByRole('link').allInnerTexts(), MAIN_NAVIGATION));
      t.check('The current area is marked', (await nav.getByRole('link', { name: 'Practice account' }).getAttribute('aria-current')) === 'page'
        && (await nav.locator('[aria-current]').count()) === 1);
      t.check('The window title names the page', (await page.title()) === 'Practice account · Corvane provider portal');
      t.check('The header names the practice and Provider Services',
        (await page.locator('#account').innerText()).includes(before.practice.name) && (await page.locator('#account').innerText()).includes(before.insurer.provider_services_phone));
      t.check('The page has one main heading', (await page.getByRole('heading', { level: 1 }).count()) === 1);
      t.check('The access token is gone from the address', !page.url().includes('access='));

      await page.evaluate(() => {
        window.sameDocument = true;
        const link = document.createElement('a');
        link.href = '/practice?view=second';
        link.id = 'history-probe';
        link.textContent = 'Second view';
        document.getElementById('page-actions').append(link);
      });
      await page.locator('#history-probe').click();
      await page.waitForURL('**/practice?view=second');
      await t.ready();
      t.check('A portal link changes the address without loading a new document', await page.evaluate(() => window.sameDocument === true));
      t.check('The page is drawn again for the new address', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Practice account'
        && (await page.locator('#page [data-field="practice.name"]').innerText()) === before.practice.name);

      await page.goBack();
      await page.waitForURL('**/practice?view=first');
      await t.ready();
      t.check('Back returns to the previous address in the same document', await page.evaluate(() => window.sameDocument === true)
        && (await page.locator('#page [data-field="practice.name"]').count()) === 1);
      await page.goForward();
      await page.waitForURL('**/practice?view=second');
      await t.ready();
      t.check('Forward returns to the later address', (await page.locator('#page [data-field="practice.name"]').count()) === 1);

      await t.reload();
      t.check('A reload keeps the address and draws the page again', page.url().endsWith('/practice?view=second')
        && (await page.evaluate(() => window.sameDocument)) === undefined
        && (await page.locator('#page [data-field="practice.name"]').innerText()) === before.practice.name);

      const reads = t.requests.length;
      await page.evaluate(() => { document.querySelector('#page .page-body').dataset.probe = 'old'; });
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.locator('#page .page-body:not([data-probe])').waitFor();
      await t.ready();
      t.check('Refresh reads the account for the header and the page again, then redraws the page',
        isDeepStrictEqual(t.requests.slice(reads).map((call) => call.name), [t.call('practice.get').name, t.call('practice.get').name])
        && (await page.locator('#account').innerText()).includes(before.practice.name)
        && (await page.locator('#page [data-field="practice.name"]').innerText()) === before.practice.name);
    },
  },
  {
    name: 'Shell: an unknown address shows Page not found with a way back',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      // A deep address with a query, loaded directly: the Host serves the portal for it.
      await t.open('/claims/cl-1/attachments?page=2');
      t.check('The address is kept as typed', page.url().endsWith('/claims/cl-1/attachments?page=2'));
      t.check('The heading says the page was not found', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Page not found');
      t.check('No main navigation item is marked', (await page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]').count()) === 0);
      t.check('A link leads back to Patient search', (await page.locator('#page').getByRole('link', { name: 'Go to Patient search' }).getAttribute('href')) === '/patients');
      t.check('No business call was made for the page', t.requests.every((call) => call.name.endsWith('.practice.get')));
    },
  },
  {
    name: 'Shell: when the account cannot be read, no page is drawn until Refresh reads it',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      const account = t.call('practice.get');
      // Pages show every time in the zone the account names, so none is drawn without it.
      // The browser logs the lost request.
      t.allowConsole(/net::ERR_FAILED|Failed to load resource/);
      const lost = await t.drop((call) => call.name === account.name);
      await t.open('/practice');
      await lost.answer;
      const unanswered = await page.evaluate(async () => (await import('/lib/ui.js')).errorText({ code: 'network' }));
      t.check('The page area says the portal did not answer', (await page.locator('#page').getByRole('alert').innerText()).includes(unanswered));
      t.check('Nothing of the page is drawn and the header names no practice', (await page.locator('#page [data-field]').count()) === 0
        && !(await page.locator('#account').innerText()).includes(account.result.practice.name));
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.locator('#page [data-field="practice.name"]').waitFor();
      await t.ready();
      t.check('Refresh reads the account, then draws the page and the header without an error',
        (await page.locator('#page [data-field="practice.name"]').innerText()) === account.result.practice.name
        && (await page.locator('#account').innerText()).includes(account.result.practice.name)
        && (await page.locator('#page').getByRole('alert').count()) === 0);
    },
  },
  {
    name: 'Shell: a visit without a session explains how to start one',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      // The Host answers 401 to a page without a session; the browser logs the failed load.
      t.allowConsole(/401|Unauthorized/);
      await page.goto(`${t.url}/practice`);
      await t.ready();
      t.check('The heading says a session is required', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Portal session required');
      t.check('An alert says how to open the portal', (await page.getByRole('alert').innerText()).includes('access link'));
      t.check('There is no Refresh button that could do nothing', (await page.getByRole('button', { name: 'Refresh' }).count()) === 0);
      t.check('No business call was made', t.requests.length === 0);
    },
  },
  {
    name: 'Shell: the narrow layout has no sideways scrolling',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      await page.setViewportSize({ width: 390, height: 844 });
      await t.open('/practice');
      t.check('The page fits a 390 pixel wide screen', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await t.shot('practice-account-narrow');
    },
  },
];
