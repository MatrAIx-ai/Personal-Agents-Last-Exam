'use strict';
// Clicks through every page and control of ConfDesk's web pages in a real browser, on the dataset
// account gui-demo.cjs prepares, and reads each result back through the Agent's MCP tools.
//
//   node apps/confdesk/tests/browser.cjs
//
// Needs the repository's pinned Playwright (npm ci --ignore-scripts at the root).
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chrome or Chromium.
// The report and screenshots go to .artifacts/confdesk/ (or PALE_WEB_REPORT_DIR).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const desk = require('../src/desk.cjs');
const {prepare, registry} = require('../examples/gui-demo.cjs');

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'confdesk-browser-'));
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/confdesk'));
  fs.mkdirSync(out, {recursive:true});
  const checks = [], report = {passed:false, checks};
  const check = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, readOnly, early, infra, browser, earlyDir, roDir;
  try {
    await prepare({run:'browser-test', stateDir, when:'before'});
    host = await start({app:'confdesk', registry, run:'browser-test', stateDir, profile:'sandbox'});
    infra = new Client('confdesk', 'infra', 'browser-test', stateDir, 'confdesk-browser-test', {registry}); await infra.initialize();
    browser = await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    const context = await browser.newContext({viewport:{width:1280, height:800}, timezoneId:'Asia/Tokyo'});
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    // The connection breaks: the page's calls of `name` (or every call) get no answer. With `reach` the App still
    // receives them. The browser reports each as a failed request, which is what is tested here and not a fault.
    let broken = false;
    const lose = async ({name = null, times = Infinity, reach = false}) => {
      broken = true;
      await page.route('**/api/call', async route => {
        if ((name && route.request().postDataJSON()?.name !== name) || times-- <= 0) return route.continue().catch(() => {});
        if (reach) await route.fetch().catch(() => {});
        return route.abort('connectionreset').catch(() => {}); // the test may have restored the connection meanwhile
      });
    };
    const restore = async () => { await page.unroute('**/api/call'); broken = false; };
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !broken) errors.push(m.text()); });
    // A request the test's own next navigation cancels (the favicon, when a page is left at once) is not a failure.
    page.on('requestfailed', r => { if (!broken && r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    const mcp = (name, args = {}) => host.client.call(name, args);
    const title = name => page.getByRole('heading', {name, level:1});
    const shot = name => page.screenshot({path:path.join(out, name + '.png'), fullPage:true});
    const snapshot = async () => infra.call('env.snapshot');
    const version = async () => (await snapshot()).version;
    // Holds the page's next read of `held` until its reads of `others` have answered, lets `change` happen and then
    // sends it on, so one reading of the page holds answers from two versions.
    const between = async (held, others, change) => {
      let armed = true, released;
      const sent = new Promise(resolve => { released = resolve; });
      const named = (request, name) => request.url().endsWith('/api/call') && request.postDataJSON()?.name === name;
      await page.route('**/api/call', async route => {
        if (!armed || !named(route.request(), held)) return route.continue();
        armed = false;
        await Promise.all(others.map(name => page.waitForResponse(r => named(r.request(), name))));
        await change();
        await route.continue(); released();
      });
      await sent;
      await page.unroute('**/api/call');
    };
    const clock = async (to, id) => assert.equal((await infra.call('env.advance_time', {expected_version:await version(), virtual_now:to, request_id:id})).status, 'committed');
    const event = async e => { const r = await infra.call('env.apply_event', {expected_version:await version(), event:e}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); };

    // Makes the page read the desk again now, as it does every few seconds, and gives it time to draw.
    const polled = async () => {
      const read = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.name === 'confdesk.letter.get');
      await page.evaluate(() => { window.dispatchEvent(new Event('focus')); }); await read; await page.waitForTimeout(600);
    };

    // 1. Overview and every option.
    await page.goto(host.accessUrl); await title('Welcome, Haoran Li').waitFor();
    check('The access token is removed from the address after sign-in', !page.url().includes('access='));
    check('Overview says registration is open, with the deadline on the desk\'s clock', (await page.locator('.options').textContent()).includes('Author registration is open until 11 December 2026, 11:59pm.'));
    await shot('01-overview');
    for (const [label, heading, route] of [['Your Submission', 'Your Submission', '/submission'], ['Register as Participant', /Step 1 of 4: Participant Status/, '/register'], ['Invitation Letter', 'Invitation Letter', '/letters'],
      ['Show User Account Details', 'User Account Details', '/account'], ['Conference Information', /^WSS 2027, Workshop on Secure Silicon$/, '/conference']]) {
      await page.locator('.options').getByRole('link', {name:label, exact:true}).click(); await title(heading).waitFor(); assert.equal(new URL(page.url()).pathname, route);
      await page.getByRole('navigation', {name:'Desk'}).getByRole('link', {name:'← Overview'}).click(); await title('Welcome, Haoran Li').waitFor();
    }
    await page.getByRole('link', {name:'WSS 2027', exact:true}).click(); await title(/^WSS 2027/).waitFor();
    await page.locator('.crumbs').getByRole('link', {name:'Overview'}).click(); await title('Welcome, Haoran Li').waitFor();
    await page.getByRole('navigation', {name:'Desk'}).getByRole('link', {name:/Haoran Li/}).click(); await title('User Account Details').waitFor();
    check('Every option, the bar links and the breadcrumb lead to their pages and back');
    await page.goto(host.url + '/submission'); await title('Your Submission').waitFor(); await shot('02-submission');
    check('Your Submission shows the paper awaiting an author registration', (await page.locator('.page').textContent()).includes('Constant-Time Checks for High-Level Synthesis Outputs') &&
      (await page.locator('.page').textContent()).includes('Accepted, awaiting an author registration') && (await mcp('confdesk.paper.status')).registered === false);
    await page.getByRole('link', {name:'Register as Participant'}).click(); await title(/Step 1 of 4/).waitFor(); await shot('03-step1');

    // 2. The four registration steps.
    await page.getByRole('link', {name:/Proceed to Step 2/}).click(); await title(/Step 2 of 4: Event and Item Selection/).waitFor();
    const preview = await mcp('confdesk.register.preview', {paper_id:'paper-397'});
    check('Step 2 shows the fee MCP previews: the later author rate', preview.rate.amount_cents === 66000 && (await page.locator('.fees tfoot').textContent()).includes('EUR 660.00'));
    await page.reload(); await title(/Step 2 of 4/).waitFor();
    check('A reload stays on step 2', new URL(page.url()).search === '?step=2');
    await shot('04-step2');
    await page.getByRole('link', {name:/Return to Step 1/}).click(); await title(/Step 1 of 4/).waitFor();
    await page.goBack(); await title(/Step 2 of 4/).waitFor();
    await page.getByRole('link', {name:/Proceed to Step 3/}).click(); await title(/Step 3 of 4: Payment Details/).waitFor();
    await page.getByRole('button', {name:/Proceed to Step 4/}).dblclick(); await page.getByText('Choose a payment method.').waitFor(); await shot('05-step3');
    check('Step 3 does not go on without a payment method, and a double click chooses none', new URL(page.url()).search === '?step=3' && await page.getByRole('radio', {checked:true}).count() === 0);
    await page.getByRole('radio', {name:/Sierra Credit Union Visa ending 7746/}).check();
    await page.locator('h1').click(); await clock('2026-12-09T13:06:00-08:00', 'browser-clock-0'); await polled();
    check('The payment method that is chosen stays chosen when the desk\'s clock moves', await page.getByRole('radio', {name:/Sierra Credit Union/}).isChecked());
    await page.getByRole('link', {name:/Return to Step 2/}).click(); await title(/Step 2 of 4/).waitFor(); await page.getByRole('link', {name:/Proceed to Step 3/}).click(); await title(/Step 3 of 4/).waitFor();
    check('The payment method stays chosen after going back a step', await page.getByRole('radio', {name:/Sierra Credit Union/}).isChecked());
    await page.getByRole('button', {name:/Proceed to Step 4/}).click(); await title(/Step 4 of 4: Confirm Registration/).waitFor();
    await page.getByRole('button', {name:'Confirm Purchase'}).scrollIntoViewIfNeeded();
    const buyAt = await page.getByRole('button', {name:'Confirm Purchase'}).boundingBox();
    await page.getByRole('button', {name:'Confirm Purchase'}).dblclick(); await page.getByText('Please confirm the registration terms.').waitFor();
    check('Confirm Purchase does nothing until the terms are ticked', (await mcp('confdesk.registration.get')).registration === null);
    const buyNow = await page.getByRole('button', {name:'Confirm Purchase'}).boundingBox();
    check('A double click on Confirm Purchase leaves the terms box empty and the button where it was',
      !(await page.getByRole('checkbox').isChecked()) && buyNow.x === buyAt.x && buyNow.y === buyAt.y);
    check('The empty terms box is outlined until it is ticked', await page.locator('label.choice.invalid input[aria-invalid=true]').count() === 1);
    { const ico = await page.request.get(host.url + '/favicon.ico');
      check('/favicon.ico is served as an icon', ico.status() === 200 && /image\/x-icon/.test(ico.headers()['content-type']) && (await ico.body()).length > 1000); }
    await shot('06-step4');
    // The price is held for 30 minutes. Past that, the desk refuses and the page starts again from the items.
    await clock('2026-12-09T13:45:00-08:00', 'browser-clock-1');
    await page.getByRole('checkbox').check(); await page.getByRole('button', {name:'Confirm Purchase'}).click();
    await title(/Step 2 of 4/).waitFor(); await page.getByRole('alert').waitFor();
    check('An expired price is refused in words, nothing is charged, and the page returns to step 2 with a new price',
      (await mcp('confdesk.registration.get')).registration === null && (await page.getByRole('alert').textContent()).length > 20 && (await page.locator('.block', {hasText:'Registration date'}).first().textContent()).includes('10:45pm'));
    await shot('07-price-expired');
    await page.getByRole('link', {name:/Proceed to Step 3/}).click(); await title(/Step 3 of 4/).waitFor();
    check('The payment method chosen earlier is still chosen', await page.getByRole('radio', {name:/Sierra Credit Union/}).isChecked());
    await page.getByRole('button', {name:/Proceed to Step 4/}).click(); await title(/Step 4 of 4/).waitFor();
    // A double click acts once: its second click does nothing on the page the first one opened.
    for (const [from, name, to] of [[1, /Proceed to Step 2/, /Step 2 of 4/], [2, /Proceed to Step 3/, /Step 3 of 4/], [3, /Return to Step 2/, /Step 2 of 4/]]) {
      await page.goto(host.url + '/register?step=' + from); const link = page.getByRole('link', {name}); await link.waitFor(); await link.dblclick(); await title(to).waitFor(); await page.waitForTimeout(250); await title(to).waitFor();
    }
    check('A double click on a step\'s button goes one step, not two');
    // The connection breaks at Confirm Purchase: first the request does not arrive, then nothing can be read, then only the answer is lost.
    const atFour = async () => { await page.goto(host.url + '/register?step=4&pay=' + encodeURIComponent(reg4)); await title(/Step 4 of 4/).waitFor(); await page.getByRole('checkbox').check(); };
    const reg4 = (await mcp('confdesk.registration.get')).payment_labels.find(x => /Sierra Credit Union/.test(x)), bought = async () => (await mcp('confdesk.registration.get')).registration;
    await atFour(); await lose({name:'confdesk.register.confirm'}); await page.getByRole('button', {name:'Confirm Purchase'}).click();
    await page.getByText('The connection was lost. You are not registered and nothing was charged. You can try again.').waitFor(); await restore();
    check('A purchase that never arrived is said not to be made', await bought() === null);
    await atFour(); await lose({}); await page.getByRole('button', {name:'Confirm Purchase'}).click(); await page.getByText(/it is not known yet whether you are registered and charged/).waitFor(); await shot('19-answer-lost');
    check('While the desk cannot be read the page says it is not known yet, and stays on step 4', !/failed to fetch/i.test(await page.locator('body').textContent()) && await title(/Step 4 of 4/).count() === 1);
    await restore(); await page.getByText('You are not registered and nothing was charged.').waitFor();
    await atFour(); await lose({name:'confdesk.register.confirm', reach:true}); await page.getByRole('button', {name:'Confirm Purchase'}).click();
    await title('Your Registration').waitFor(); await restore(); await page.getByText(/Your registration WSS27-R-0919 is complete; your invitation letter is due on 16 December 2026/).waitFor();
    const reg = await mcp('confdesk.registration.get');
    check('Confirm Purchase commits confdesk.register.confirm: the dataset\'s own registration number, fee and payment',
      reg.registration.id === 'WSS27-R-0919' && reg.registration.rate.amount_cents === 66000 && reg.payments.length === 1 && (await mcp('confdesk.paper.status')).paper.status === 'in_program');
    await page.reload(); await title('Your Registration').waitFor();
    check('The registration is still shown after a reload', (await page.locator('.page').textContent()).includes('WSS27-R-0919'));
    await shot('08-registration');
    await page.goto(host.url + '/register?step=4&pay=x'); await page.getByText(/You are registered: WSS27-R-0919/).waitFor();
    check('A second registration cannot be started: the register address shows the existing one');
    await page.goto(host.url + '/'); await page.locator('.options').getByRole('link', {name:'Your Registration'}).waitFor();
    check('Overview now offers Your Registration instead of Register as Participant', await page.locator('.options').getByRole('link', {name:'Register as Participant'}).count() === 0);

    // 3. The letter is issued by the desk five business days later.
    await page.goto(host.url + '/letters'); await page.getByText(/Your invitation letter is due on 16 December 2026/).waitFor(); await shot('09-letter-due');
    check('Before the letter exists the page gives its due date and offers no correction', await page.getByRole('link', {name:'Request Letter Correction'}).count() === 0);
    // The desk may be late: the same answers read a day after the due date.
    const late = await browser.newPage(), asOf = (await mcp('confdesk.conference.get')).conference.as_of;
    await late.context().addCookies(await page.context().cookies());
    await late.route('**/*', async route => { if (!['fetch', 'xhr'].includes(route.request().resourceType())) return route.continue();
      const response = await route.fetch(); await route.fulfill({response, body:(await response.text()).split(asOf).join('2026-12-17T09:00:00+01:00')}); });
    const words = [['/', '.options', 'Your visa invitation letter was due on 16 December 2026 and has not been issued yet.'], ['/registration', '.page', 'Was due on 16 December 2026, 5 business days after registration. It has not been issued yet.'],
      ['/letters', '.page', 'Your invitation letter was due on 16 December 2026 and has not been issued yet.']];
    for (const [route, where, text] of words) { await late.goto(host.url + route); await late.locator('h1').waitFor(); assert.ok((await late.locator(where).textContent()).includes(text), route + ': ' + await late.locator(where).textContent()); }
    check('After the due date without a letter, Overview, Your Registration and Invitation Letter say it was due and is not issued yet'); await late.close();
    const data = (await snapshot()).snapshot.data, from = desk.businessDate(data, data.registration.completed_at);
    await clock('2026-12-16T13:33:00+01:00', 'browser-clock-2');
    await event({event_id:'browser-letter', at:'2026-12-16T13:33:00+01:00', operation:'confdesk.letter.issue', payload:{registration_id:'WSS27-R-0919', ...desk.computation(data, from, data.conference.letter_business_days)}});
    await page.getByRole('link', {name:'Show Letter'}).waitFor(); await shot('10-letter-issued');
    check('The issued letter appears without a reload', (await mcp('confdesk.letter.get')).current.id === 'letter-0919');
    await page.getByRole('link', {name:'Show Letter'}).click(); await title('Invitation letter').waitFor();
    check('The letter is shown as printed', (await page.locator('.sheet').textContent()).includes('This letter confirms that Mr. Haoran LI, born 14 March 1998'));
    await shot('11-letter');
    await page.getByRole('link', {name:'Return to Invitation Letter'}).click(); await title('Invitation Letter').waitFor();

    // 4. A correction request.
    await page.getByRole('link', {name:'Request Letter Correction'}).click(); await title('Request Letter Correction').waitFor(); await shot('12-correction-form');
    await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText('Nothing was changed.').waitFor();
    await page.getByLabel('Given names').fill(''); await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText('Given names cannot be empty.').waitFor();
    check('An unchanged or empty correction is refused on the page and nothing is sent', (await mcp('confdesk.letter.get')).correction_requests.length === 0);
    // The year of a date of birth has four digits and is not before 1900; the desk itself refuses it too.
    const years = [];
    for (const wrong of ['0092-05-01', '20270-05-01']) { await page.getByLabel('Given names').fill('Hao Ran'); await page.getByLabel('Date of birth').fill(wrong); await page.getByRole('button', {name:'Request Correction'}).click(); years.push(await page.locator('form [role=alert]:visible').textContent()); }
    const direct = await mcp('confdesk.letter.request_correction', {fields:{date_of_birth:'0092-05-01'}, expected_version:await version(), request_id:'browser-year'});
    check('A year of birth with fewer or more than four digits is refused by the name of the field, and nothing is sent',
      years.every(t => t === 'Date of birth needs a year with four digits, for example 1998.') && direct.status === 'invalid_arguments' && (await mcp('confdesk.letter.get')).correction_requests.length === 0);
    // What was typed and not sent is still there after another page, Back and a reload; the details on file are one click away.
    await page.getByLabel('Date of birth').fill('1997-05-01'); await page.locator('.crumbs').getByRole('link', {name:'Overview'}).click(); await title('Welcome, Haoran Li').waitFor(); await page.goBack(); await title('Request Letter Correction').waitFor();
    const typedNow = async () => [await page.getByLabel('Given names').inputValue(), await page.getByLabel('Date of birth').inputValue()].join(); const afterBack = await typedNow();
    await page.reload(); await title('Request Letter Correction').waitFor(); const afterReload = await typedNow(); await page.getByText('What you typed here earlier is still in the form').waitFor(); await shot('20-typed-kept');
    await page.getByRole('button', {name:'Show the Details on File'}).click(); await page.getByText('What you typed here earlier').waitFor({state:'detached'});
    check('What was typed in the correction form is still there after Back and a reload, and can be put back to the details on file',
      afterBack === 'Hao Ran,1997-05-01' && afterReload === afterBack && await typedNow() === 'Haoran,1998-03-14');
    await page.getByLabel('Given names').fill(''); await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText('Given names cannot be empty.').waitFor();
    const born = page.getByLabel('Date of birth'), onFile = await born.inputValue(), today = await born.getAttribute('max');
    await born.fill('2030-01-01'); await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText('Given names cannot be empty.').waitFor();
    await page.getByLabel('Given names').fill('Hao Ran'); await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText(/^Date of birth cannot be after today, /).waitFor();
    check('A date of birth after the desk\'s today is refused on the page and nothing is sent', today === (await mcp('confdesk.conference.get')).conference.as_of.slice(0, 10) && (await mcp('confdesk.letter.get')).correction_requests.length === 0);
    await born.fill(onFile); await page.locator('h1').click(); await clock('2026-12-16T13:34:00+01:00', 'browser-clock-typed'); await polled();
    check('What is typed in the correction form stays when the desk\'s clock moves', await page.getByLabel('Given names').inputValue() === 'Hao Ran');
    await lose({name:'confdesk.letter.request_correction'}); await page.getByRole('button', {name:'Request Correction'}).click();
    await page.getByText('The connection was lost and no correction was requested. What you typed is still here; you can try again.').waitFor(); await restore();
    check('A correction that never arrived is said not to be requested, and what was typed stays', await page.getByLabel('Given names').inputValue() === 'Hao Ran' && (await mcp('confdesk.letter.get')).correction_requests.length === 0);
    await lose({name:'confdesk.letter.request_correction', reach:true}); await page.getByRole('button', {name:'Request Correction'}).click();
    await title('Invitation Letter').waitFor(); await restore(); await page.getByText(/Correction requested. The corrected letter is expected on/).waitFor();
    const requested = (await mcp('confdesk.letter.get')).correction_requests[0];
    check('Request Correction commits confdesk.letter.request_correction with only the changed field', JSON.stringify(requested.fields) === '{"given_names":"Hao Ran"}' && requested.status === 'pending' &&
      (await page.locator('.note.ok').textContent()).includes(new Intl.DateTimeFormat('en-GB', {timeZone:'UTC', day:'numeric', month:'long', year:'numeric'}).format(new Date(requested.expected_on + 'T00:00:00Z'))));
    check('While a correction is in progress the page shows it and offers no second one', (await page.locator('.list').last().textContent()).includes('In progress') && await page.getByRole('link', {name:'Request Letter Correction'}).count() === 0);
    await shot('13-correction-pending');
    const d2 = (await snapshot()).snapshot.data, due = requested.expected_on + 'T10:00:00+01:00';
    await clock(due, 'browser-clock-3');
    // The desk issues the corrected letter between the page's four reads: the letters answer is from before it.
    await between('confdesk.conference.get', ['confdesk.paper.status', 'confdesk.registration.get', 'confdesk.letter.get'],
      () => event({event_id:'browser-correction', at:due, operation:'confdesk.correction.issue', payload:{registration_id:'WSS27-R-0919', ...desk.computation(d2, requested.counted_from, d2.conference.correction_business_days)}}));
    await page.getByText('Corrected invitation letter').waitFor();
    check('A change that lands between the page\'s reads is read again and shown, not kept as drawn');
    const letters = await mcp('confdesk.letter.get');
    check('The corrected letter replaces the first one without a reload', letters.current.name_on_letter === 'LI Hao Ran' && letters.letters.find(x => x.id === 'letter-0919').status === 'superseded' && await page.getByRole('link', {name:'Show Letter'}).count() === 2);
    await page.goto(host.url + '/letters/letter-0919'); await page.getByText('This letter was superseded by a corrected letter.').waitFor();
    await page.getByRole('link', {name:'Show the current letter'}).click(); await title('Corrected invitation letter').waitFor();
    check('A superseded letter says so and links to the current one', (await page.locator('.sheet').textContent()).includes('Mr. Hao Ran LI'));
    await shot('14-corrected-letter');
    await page.goto(host.url + '/account'); await title('User Account Details').waitFor();
    check('The account shows the corrected details on file', (await page.locator('.page').textContent()).includes('Hao Ran') && (await page.locator('.bar').textContent()).includes('Hao Ran Li'));
    await page.goto(host.url + '/conference'); await title(/^WSS 2027/).waitFor(); await shot('15-conference');
    check('Conference Information lists the author rates with the current one marked, and the desk\'s holidays',
      (await page.locator('tr', {hasText:'EUR 660.00'}).textContent()).includes('Current rate') && (await page.locator('.cols').textContent()).includes('25 December 2026: 1. Weihnachtstag'));

    // 5. Direct addresses, an unknown address, Back and Forward, phone width.
    for (const [route, text] of [['/', /^Welcome/], ['/submission', 'Your Submission'], ['/register', 'Registration for Participation'], ['/registration', 'Your Registration'], ['/letters', 'Invitation Letter'],
      ['/letters/' + letters.current.id, 'Corrected invitation letter'], ['/letters/correction', 'Request Letter Correction'], ['/account', 'User Account Details'], ['/conference', /^WSS 2027/], ['/credits', 'Photo Credits'], ['/nowhere', 'Page Not Available'], ['/letters/none', 'Page Not Available']]) {
      await page.goto(host.url + route); await title(text).waitFor();
    }
    check('Every route opens from its own address, and an unknown address or letter says so');
    // The photographs: they load, and every one is credited on the page the footer links to.
    const credits = JSON.parse(fs.readFileSync(path.join(__dirname, '../gui/site/img/photos/credits.json'), 'utf8'));
    const loaded = () => page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0));
    await page.goto(host.url + '/'); await page.locator('h1').waitFor(); await loaded();
    check('The conference banner shows its photograph behind the conference name', await page.locator('.masthead img').count() === 1 && await page.locator('.masthead-text strong').isVisible());
    await page.getByRole('contentinfo').getByRole('link', {name:'Photo credits'}).click(); await title('Photo Credits').waitFor(); await loaded();
    const named = await page.locator('.credits tbody tr').evaluateAll(rows => rows.map(r => ({text:r.textContent, file:r.querySelector('img').getAttribute('src').slice(1), links:[...r.querySelectorAll('a')].map(a => a.href)})));
    check('Photo Credits names every photograph with its author, licence and source page', fs.readdirSync(path.join(__dirname, '../gui/site/img/photos')).filter(f => f.endsWith('.jpg')).length === credits.length && named.length === credits.length &&
      credits.every((c, i) => named[i].file === c.file && named[i].text === c.title + c.author + c.license && named[i].links[1] === c.license_url && decodeURI(named[i].links[0]) === decodeURI(c.source)));
    await page.goto(host.url + '/letters'); await page.getByRole('link', {name:'Show Letter'}).first().click(); await title('Corrected invitation letter').waitFor();
    await page.goBack(); await title('Invitation Letter').waitFor(); await page.goForward(); await title('Corrected invitation letter').waitFor();
    check('Back and Forward return to the same pages');
    await page.setViewportSize({width:375, height:812});
    for (const route of ['/', '/submission', '/registration', '/letters', '/letters/' + letters.current.id, '/letters/correction', '/account', '/conference', '/credits']) {
      await page.goto(host.url + route); await page.locator('h1').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll at ' + route);
    }
    await page.setViewportSize({width:390, height:844}); await page.goto(host.url + '/registration'); await title('Your Registration').waitFor();
    const fees = await page.locator('.fees').evaluate(t => { const box = s => t.querySelector(s).getBoundingClientRect(); const text = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().right; };
      return {table:t.getBoundingClientRect().width, description:box('tbody td:nth-child(2)').width, fee:text(t.querySelector('tbody td:last-child')), total:text(t.querySelector('tfoot td:last-child'))}; });
    await page.locator('.fees').scrollIntoViewIfNeeded(); await shot('17-phone-fees');
    check('At 390 px the description of the fee table has the free width and the fee stands above the total', fees.description > fees.table * 0.55 && Math.abs(fees.fee - fees.total) < 1);
    check('At phone width no page scrolls sideways'); await page.goto(host.url + '/letters'); await title('Invitation Letter').waitFor(); await shot('16-phone-letters');
    // 5b. The correction form while the records change under it. First they are replaced (another account state is loaded):
    // what was typed is about the old letter, so nothing is sent. Then another correction is requested over MCP.
    await page.setViewportSize({width:1280, height:800});
    const type = async () => { await page.getByLabel('Nationality').fill('Singapore'); await page.getByLabel('Given names').fill('Hao'); await page.locator('h1').click(); };
    const typed = async () => await page.getByLabel('Nationality').inputValue() === 'Singapore' && await page.getByLabel('Given names').inputValue() === 'Hao';
    await page.goto(host.url + '/letters/correction'); await title('Request Letter Correction').waitFor(); await type();
    await prepare({run:'browser-test', stateDir, when:'after', request:'browser-replace'}); await polled();
    await page.getByRole('button', {name:'Request Correction'}).click(); await page.getByText('The desk\'s records have changed since this page was opened.').waitFor();
    check('A correction typed before the records were replaced is not sent, and the form shows the new records',
      (await mcp('confdesk.letter.get')).correction_requests.every(x => x.status !== 'pending') && await page.getByLabel('Given names').inputValue() === (await mcp('confdesk.registration.get')).attendee.details.given_names);
    await type(); const elsewhere = await mcp('confdesk.letter.request_correction', {fields:{given_names:'Hao-Ran'}, expected_version:await version(), request_id:'browser-correction-mcp'});
    assert.equal(elsewhere.status, 'committed', JSON.stringify(elsewhere).slice(0, 300)); await polled();
    check('What is typed in the correction form stays when a correction is requested over MCP', await typed());
    await page.getByRole('button', {name:'Request Correction'}).click(); await page.locator('form [role=alert]:visible').waitFor(); await shot('18-correction-elsewhere');
    check('Sending it then is refused in words, and what was typed is still there', await typed() && (await mcp('confdesk.letter.get')).correction_requests.filter(x => x.status === 'pending').length === 1);
    check('No script errors and no failed requests during the whole run', errors.length === 0 && failed.length === 0);
    if (errors.length || failed.length) throw Error(JSON.stringify({errors, failed}));

    // 6. Before the window opens (the shipped fixture): the desk refuses in words.
    earlyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'confdesk-browser-early-'));
    early = await start({app:'confdesk', registry, run:'browser-test-early', stateDir:earlyDir, profile:'sandbox'});
    const earlyInfra = new Client('confdesk', 'infra', 'browser-test-early', earlyDir, 'confdesk-browser-early', {registry}); await earlyInfra.initialize();
    const earlyClock = async to => { assert.equal((await earlyInfra.call('env.advance_time', {expected_version:(await earlyInfra.call('env.snapshot')).version, virtual_now:to, request_id:'early-clock'})).status, 'committed'); await earlyInfra.close(); };
    const e = await (await browser.newContext({viewport:{width:1280, height:800}})).newPage();
    await e.goto(early.accessUrl); await e.getByRole('heading', {level:1}).waitFor();
    check('Before the window opens Overview gives the opening time', (await e.locator('.options').textContent()).includes('Author registration opens on 22 February 2027, 9:00am.'));
    await earlyClock('2027-02-23T10:00:00-06:00'); await e.goto(early.url + '/'); await e.getByRole('heading', {level:1}).waitFor();
    check('A day after the opening time, with the window still closed, Overview says it was due to open', (await e.locator('.options').textContent()).includes('Author registration was due to open on 22 February 2027, 9:00am but has not been opened yet.'));
    await e.goto(early.url + '/register?step=2'); await e.getByRole('alert').waitFor();
    check('Proceeding before the window opens is refused in words and stays on step 1', (await e.getByRole('alert').textContent()).includes('has not been opened yet') && (await e.getByRole('heading', {level:1}).textContent()).includes('Step 1 of 4'));

    // 7. The delivered seed in the read-only profile: registered, letter issued, no control that changes anything.
    roDir = fs.mkdtempSync(path.join(os.tmpdir(), 'confdesk-browser-ro-'));
    await prepare({run:'browser-test-ro', stateDir:roDir, when:'after', profile:'scenario'});
    readOnly = await start({app:'confdesk', registry, run:'browser-test-ro', stateDir:roDir, profile:'scenario'});
    const ro = await (await browser.newContext({viewport:{width:1280, height:800}})).newPage();
    await ro.goto(readOnly.accessUrl); await ro.getByRole('heading', {level:1}).waitFor();
    await ro.goto(readOnly.url + '/letters'); await ro.getByRole('link', {name:'Show Letter'}).waitFor();
    const noCorrection = await ro.getByRole('link', {name:'Request Letter Correction'}).count() === 0;
    await ro.goto(readOnly.url + '/letters/correction'); await ro.getByRole('heading', {name:'Page Not Available'}).waitFor();
    check('The scenario profile on the delivered seed shows the registration and letter and offers no correction', noCorrection);
    report.passed = true;
  } catch (e) { report.error = String(e && e.stack || e); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser?.close(); await infra?.close().catch(() => {}); await host?.close(); await readOnly?.close(); await early?.close();
    for (const dir of [stateDir, earlyDir, roDir]) if (dir) fs.rmSync(dir, {recursive:true, force:true});
    console.log(report.passed ? 'ConfDesk browser checks passed: ' + checks.length : 'ConfDesk browser checks FAILED after ' + checks.length + ' checks\n' + report.error);
  }
})();
