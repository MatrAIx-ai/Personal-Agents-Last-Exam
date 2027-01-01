'use strict';
// Browser acceptance for the Merrowby GUI in Chromium, following runtime/web/browser.test.cjs.
// It needs the repository's pinned Playwright and its Chromium. From apps/merrowby:
//   node tests/web.browser.cjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH may select an installed Chromium. A machine-readable
// report and one screenshot per route at 1440 by 900 go to .artifacts/merrowby-web/ at the
// repository root.
//
// Two runs of the smoke fixture are used. Run A follows draft AP-2 from its review to delivery,
// with the agency, carrier and office events applied through an Infra client the page never
// sees. Run B discards AP-2, starts a new renewal with a name change and lets that draft expire.
// When data/evaluation/ holds the evaluation dataset, each of its accounts is then loaded into
// a run of its own and every page is drawn once more.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const {EVENTS, event} = require('./support.cjs');
const media = require('../scripts/media.cjs');
const portraits = require('../scripts/portraits.cjs');
const out = path.resolve(process.env.MERROWBY_WEB_REPORT_DIR || path.join(root, '.artifacts/merrowby-web'));
const registry = path.join(app, 'registry.local.json');
const ROUTES = ['#/home', '#/documents', '#/card', '#/fees', '#/times', '#/renew', '#/renew/ap-2/product', '#/renew/ap-2/name', '#/renew/ap-2/travel',
  '#/renew/ap-2/photo', '#/renew/ap-2/name-document', '#/renew/ap-2/review', '#/applications', '#/applications/ap-2', '#/account', '#/offices', '#/offices/of-2',
  '#/appointments/new', '#/appointments', '#/report', '#/notices', '#/search'];
// Record identifiers, status names and ISO dates must never reach the page. File names are data the applicant chose.
const RAW = /\b(?:doc|ap|apt|sl|of|rp|pay|card|sh|cr)-e?\d+\b|\b[a-z]+_[a-z0-9_]+\b|\b\d{4}-\d{2}-\d{2}\b/;
const visibleText = text => text.replace(/\S+\.(?:jpe?g|pdf)\b/gi, '');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
// A window of 981 px or more has the desktop layout, where no table may be cut.
const FIT_WIDTHS = [981, 1024, 1100, 1165, 1200, 1280];
// What the page hides at each width: a table wider than its visible area, a status outside it, or a
// page that scrolls sideways. Closed sections are opened first, so the tables inside them count too.
async function cutTables(page) {
  const cut = [];
  await page.evaluate(() => document.querySelectorAll('#content details').forEach(d => { d.open = true; }));
  for (const width of FIT_WIDTHS) {
    await page.setViewportSize({width, height:900});
    const found = await page.evaluate(() => {
      const out = [];
      for (const wrap of document.querySelectorAll('#content .table-wrap')) {
        const right = wrap.getBoundingClientRect().right + 0.5, heads = [...wrap.querySelectorAll('thead th')].map(th => th.textContent), status = heads.indexOf('Status');
        if (wrap.scrollWidth > wrap.clientWidth || wrap.querySelector('thead th:last-child').getBoundingClientRect().right > right) out.push('the table ' + heads.join(' | ') + ' is cut');
        if (status >= 0 && [...wrap.querySelectorAll('tbody tr')].some(r => r.children[status].getBoundingClientRect().right > right)) out.push('a status is hidden');
      }
      if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
      return out;
    });
    cut.push(...found.map(x => width + ' px: ' + x));
  }
  await page.setViewportSize({width:1440, height:900});
  return cut;
}

async function openRun(browser, run, errors) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-browser-'));
  const host = await start({app:'merrowby', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('merrowby', 'infra', run, stateDir, 'merrowby-browser-infra', {registry});
  const agent = new Client('merrowby', 'agent', run, stateDir, 'merrowby-browser-reader', {registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport:{width:1440, height:900}});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(run + ': ' + e.message));
  // A refused request is reported by Chromium itself; only the page's own errors count.
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(run + ': ' + m.text()); });
  const payloads = [];
  page.on('request', r => { if (r.url().endsWith('/api/call') && r.method() === 'POST') payloads.push(JSON.parse(r.postData())); });
  // A click that changes the page returns before the page is drawn again, so the old page is
  // marked first and the step waits until the page has replaced it and is no longer busy.
  const redraw = async action => {
    await page.evaluate(() => { const n = document.querySelector('#content')?.firstElementChild; if (n) n.dataset.stale = '1'; });
    await action();
    await page.waitForFunction(() => { const n = document.querySelector('#content')?.firstElementChild;
      return n && !n.dataset.stale && document.querySelector('#app').getAttribute('aria-busy') === 'false'; });
  };
  const r = {run, host, infra, agent, page, context, payloads, redraw, stateDir,
    dialog:page.locator('dialog[open]'),
    go:hash => redraw(() => page.evaluate(h => { if (location.hash === h) location.reload(); else location.hash = h; }, hash)),
    button:(name, scope = page) => scope.getByRole('button', {name, exact:true}).first(),
    link:(name, scope = page) => scope.getByRole('link', {name, exact:true}).first(),
    get:(name, args = {}) => agent.call(name, args),
    application:async id => (await agent.call('merrowby.application.get', {id})).application,
    document:async id => (await agent.call('merrowby.documents.list')).documents.find(d => d.id === id),
    event:async e => { const {version} = await infra.call('env.snapshot'); const x = await infra.call('env.apply_event', {expected_version:version, event:e}); assert.equal(x.status, 'committed', e.event_id + ' ' + JSON.stringify(x)); },
    advance:async at => { const {version} = await infra.call('env.snapshot'); const x = await infra.call('env.advance_time', {expected_version:version, virtual_now:at, request_id:'advance-' + at}); assert.equal(x.status, 'committed'); },
    errorText:() => page.locator('.form-error .alert').first().innerText(),
    close:async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive:true, force:true}); }};
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy=false]').waitFor();
  return r;
}

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const checks = [], errors = [], report = {schema:'merrowby.web-acceptance.v1', checked_at:new Date().toISOString(), node:process.version, browser:browser.version(),
    viewport:'1440x900', routes:ROUTES.length, checks, page_errors:errors, passed:false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let a = null, b = null;
  try {
    a = await openRun(browser, 'browser-a', errors);
    const {page} = a;
    record('The access link opens the passport home page', page.url().endsWith('#/home') && await page.locator('h1').first().innerText() === 'Passports');

    // Every route, visited directly: it draws, shows no raw value and has a screenshot.
    for (const hash of ROUTES) {
      await a.go(hash);
      const name = hash.slice(2).replace(/\//g, '-');
      record(hash + ' draws without an error panel', await page.locator('#content .problem').count() === 0);
      const text = visibleText(await page.locator('#content').innerText());
      const leak = text.match(RAW);
      record(hash + ' shows no record identifier, status name or ISO date' + (leak ? ' (found ' + leak[0] + ')' : ''), !leak);
      record(hash + ' has a title, a breadcrumb and the main navigation', await page.locator('h1').count() === 1 && await page.locator('.crumbs li').count() >= 1 &&
        await page.locator('.main-nav a').count() === 5);
      await page.screenshot({path:path.join(out, name + '.png')});
    }

    // Every navigation link on every page, clicked once for each destination; every
    // "On this page" link and every expandable section, clicked on its page.
    const clicked = new Set();
    for (const hash of ROUTES) {
      await a.go(hash);
      for (const toc of await page.locator('.toc a').all()) {
        await toc.click();
        record(hash + ': "' + await toc.innerText() + '" stays on the page', await page.evaluate(() => location.hash) === hash);
      }
      for (const summary of await page.locator('#content details > summary').all()) {
        await summary.click();
        const opened = await summary.evaluate(s => s.parentElement.open);
        await summary.click();
        record(hash + ': the section "' + await summary.innerText() + '" opens and closes', opened && !await summary.evaluate(s => s.parentElement.open));
      }
      const hrefs = await page.locator('a[href^="#/"]').evaluateAll(list => list.filter(x => x.getClientRects().length).map(x => x.getAttribute('href')));
      for (const href of [...new Set(hrefs)].filter(h => h !== hash && !clicked.has(h))) {
        clicked.add(href);
        if (await page.evaluate(() => location.hash) !== hash) await a.go(hash);
        await a.redraw(() => page.locator('a[href="' + href + '"]').filter({visible:true}).first().click());
        record(hash + ': the link to ' + href + ' opens its page', await page.evaluate(() => location.hash) === href && await page.locator('#content .problem').count() === 0);
      }
    }
    record('Every page is reached from visible navigation', ['#/home', '#/documents', '#/card', '#/fees', '#/times', '#/renew', '#/applications', '#/applications/ap-2',
      '#/account', '#/offices', '#/offices/of-2', '#/appointments/new', '#/appointments', '#/report', '#/notices'].every(h => clicked.has(h)) &&
      [...clicked].some(h => /^#\/renew\/ap-2\//.test(h)));

    // Reload, back, forward and a direct visit return the same page for every route.
    for (const hash of ROUTES) {
      await a.go(hash);
      const title = await page.locator('h1').innerText();
      await a.redraw(() => page.reload());
      record('Reload keeps ' + hash, page.url().endsWith(hash) && await page.locator('h1').innerText() === title);
      const direct = await a.context.newPage();
      await direct.goto(a.host.url + '/' + hash);
      await direct.locator('#app[aria-busy=false]').waitFor();
      record('A direct visit opens ' + hash, await direct.locator('h1').innerText() === title);
      await direct.close();
    }
    await a.go('#/card');
    await a.go('#/times');
    await a.redraw(() => page.goBack());
    record('Back returns to the previous page', page.url().endsWith('#/card'));
    await a.redraw(() => page.goForward());
    record('Forward returns again', page.url().endsWith('#/times'));
    await a.go('#/applications/zz-9');
    record('An unknown application shows the App error in words', await page.getByText('We could not find that record').count() === 1);
    await a.redraw(() => a.button('Try again').click());
    record('"Try again" reads the page again', await page.getByText('We could not find that record').count() === 1);

    // A departure too soon, in the eligibility check. The answers live in the address.
    await a.go('#/fees');
    await page.getByLabel('Passport book and card').check();
    for (const q of ['Is your most recent passport in your possession?', 'Is it undamaged, apart from normal wear?', 'Do you live in the United States?']) {
      await page.getByRole('group', {name:q}).getByLabel('Yes').check();
    }
    await page.getByRole('group', {name:'Do you have international travel planned?'}).getByLabel('Yes').check();
    await page.getByLabel('Date of your next international departure').fill('2027-04-05');
    await a.redraw(() => a.button('Check eligibility and fee').click());
    const result = await page.locator('#section-result').innerText();
    record('A departure too soon lists the failed condition, the fee, the cancellation and the first urgent date',
      result.includes('Your trip is too soon') && result.includes('April 14, 2027') && result.includes('$160.00') && result.includes('ending in 5310') && result.includes('March 22, 2027'));
    await a.redraw(() => page.reload());
    record('Reload repeats the same check', (await page.locator('#section-result').innerText()) === result);

    // The renewal steps on draft AP-2, through real clicks.
    await a.go('#/renew');
    await a.redraw(() => a.link('Continue your renewal').click());
    record('Continue opens step 1 of the draft', page.url().endsWith('#/renew/ap-2/product'));
    await page.getByLabel('Routine service').check();
    await page.getByLabel('Standard return delivery').check();
    await a.redraw(() => a.button('Save and continue').click());
    let ap2 = await a.application('ap-2');
    record('Step 1 saves the service and delivery', page.url().endsWith('/name') && ap2.service === 'routine' && ap2.return_delivery === 'standard');
    await page.getByLabel('Apartment, suite or unit (optional)').fill('Unit 2');
    await a.redraw(() => a.link('Back').click());
    await a.redraw(() => a.button('Save and continue').click());
    record('An answer typed before "Back" is still in the form on return', await page.getByLabel('Apartment, suite or unit (optional)').inputValue() === 'Unit 2');
    await a.redraw(() => a.button('Save and continue').click());
    record('Step 2 saves the address on the application', page.url().endsWith('/travel') && (await a.application('ap-2')).mailing_address.line2 === 'Unit 2');
    await a.redraw(() => a.button('Save and continue').click());
    record('Step 3 with unchanged answers moves on', page.url().endsWith('/photo'));
    const photo = portraits.forApplicant('fixture', true).bytes;
    await page.locator('input[type=file]').setInputFiles({name:'ada-renewal.jpg', mimeType:'image/jpeg', buffer:photo});
    record('A chosen photo is previewed', await page.locator('.photo-preview img').count() === 1);
    await a.redraw(() => a.button('Save and continue').click());
    ap2 = await a.application('ap-2');
    const sent = a.payloads.findLast(p => p.name === 'merrowby.application.photo.set').arguments.file;
    record('The photo goes as the tools\' file object, with its SHA-256 and decoded size', sent.mime_type === 'image/jpeg' && sent.sha256 === sha(photo) &&
      Buffer.from(sent.base64, 'base64').equals(photo) && sent.media.image.width === 400 && sent.media.image.height === 400);
    record('"Save and continue" uploads the chosen photo, which reads back through MCP', ap2.photo.filename === 'ada-renewal.jpg' && ap2.photo.sha256 === sha(photo));
    record('Step 5 says no name change document is needed', page.url().endsWith('/name-document') && await page.getByText('No document is needed').count() === 1);
    await a.go('#/renew/ap-2/photo');
    const photoPage = await page.locator('#content').innerText();
    record('The photo on file shows its name and size, and no hash', photoPage.includes('ada-renewal.jpg') && !photoPage.includes(sha(photo)) && !photoPage.includes('SHA-256'));
    await a.redraw(() => a.button('Save and continue').click());
    await a.redraw(() => a.link('Continue').click());
    record('The review shows the fee lines and the total', page.url().endsWith('/review') && (await page.locator('#section-fees').innerText()).includes('$160.00'));
    const shown = await page.getByLabel('Amount to authorize').inputValue();

    await a.button('Submit and pay').click();
    await page.getByText('Check the box to confirm that you understand your current passport will be cancelled').waitFor();
    record('A submission without the acknowledgement shows the App error and changes nothing',
      (await a.application('ap-2')).application_status === 'draft' && (await a.document('doc-1')).validity === 'valid');
    await page.getByLabel('I understand that submitting this application cancels').check();
    await page.getByLabel('Amount to authorize').fill('$150.00');
    await a.button('Submit and pay').click();
    await page.getByText('does not match the fee for this application, which is $160.00').waitFor();
    record('A wrong fee shows the App error with the fee, and changes nothing',
      (await a.application('ap-2')).application_status === 'draft' && (await a.document('doc-1')).validity === 'valid');
    await page.getByLabel('Amount to authorize').fill(shown);
    await a.redraw(() => a.button('Submit and pay').click());
    const submitted = a.payloads.filter(p => p.name === 'merrowby.application.submit').at(-1).arguments;
    ap2 = await a.application('ap-2');
    record('The submission sends the acknowledgement as true and the total shown as the fee', submitted.acknowledge_cancellation === true && submitted.confirm_fee_cents === 16000 && shown === '$160.00');
    record('The submission reads back through MCP', page.url().endsWith('#/applications/ap-2') && ap2.application_status === 'submitted' &&
      ap2.payments[0].amount_cents === 16000 && (await a.document('doc-1')).document_status === 'cancelled_by_renewal');

    // Upgrade, and a change of the application's address.
    await a.button('Upgrade service or delivery').click();
    await a.dialog.getByLabel('Add expedited service').check();
    record('The upgrade dialog shows the total to pay', (await a.dialog.locator('.total-line').innerText()).includes('$60.00'));
    await a.redraw(() => a.button('Pay and upgrade', a.dialog).click());
    ap2 = await a.application('ap-2');
    record('The upgrade reads back through MCP', ap2.service === 'expedited' && ap2.payments.at(-1).amount_cents === 6000);
    await a.button('Change the mailing address').click();
    await a.dialog.getByLabel('Street address').fill('77 Wrenfield Court');
    await a.dialog.getByLabel('City').fill('Halberd');
    await a.dialog.getByLabel('ZIP code').fill('60921');
    await a.redraw(() => a.button('Save the new address', a.dialog).click());
    record('The application address change reads back through MCP', (await a.application('ap-2')).mailing_address.line1 === '77 Wrenfield Court');

    // Account: address and email on file, and a stale form.
    await a.go('#/account');
    await page.getByLabel('Street address').fill('');
    await a.button('Save address').click();
    record('An empty street is named in the error', (await a.errorText()).includes('Enter the street address.'));
    await page.getByLabel('Street address').fill('9 Harrow Lane');
    await page.getByLabel('City').fill('Corvane');
    await page.getByLabel('Contact email').fill('ada.linden@page.example');
    await page.evaluate(() => window.scrollTo(0, document.querySelector('#section-address').getBoundingClientRect().top + scrollY - 100));
    await a.redraw(() => a.button('Save address').click());
    let account = (await a.get('merrowby.account.get')).account;
    record('The address on file changes and the application keeps its own', account.mailing_address.line1 === '9 Harrow Lane' && (await a.application('ap-2')).mailing_address.line1 === '77 Wrenfield Court');
    record('Saving the address keeps the email typed in the other form', await page.getByLabel('Contact email').inputValue() === 'ada.linden@page.example');
    record('The confirmation appears in the address section, takes the focus, and the page does not jump to the top',
      await page.evaluate(() => document.activeElement.closest('#section-address') !== null && document.activeElement.innerText.includes('mailing address on file was changed') && scrollY > 200));
    await page.getByLabel('Contact email').fill('');
    await a.button('Save email').click();
    record('An empty email is named in the error', (await a.errorText()).includes('Enter your contact email'));
    await page.getByLabel('Contact email').fill('ada.linden@page.example');
    const {version} = await a.get('merrowby.account.get');
    assert.equal((await a.get('merrowby.profile.update', {patch:{contact_email:'ada.linden@agent.example'}, expected_version:version, request_id:'browser-outside'})).status, 'committed');
    await a.button('Save email').click();
    await page.getByText('This page is out of date').waitFor();
    record('A stale form shows the conflict and saves nothing', (await a.get('merrowby.account.get')).account.contact_email === 'ada.linden@agent.example');
    await a.redraw(() => a.button('Reload the latest version').click());
    record('"Reload the latest version" keeps the typed email', await page.getByLabel('Contact email').inputValue() === 'ada.linden@page.example');
    await a.redraw(() => a.button('Save email').click());
    record('After a reload the email saves and reads back through MCP', (await a.get('merrowby.account.get')).account.contact_email === 'ada.linden@page.example');

    // A report cannot be undone, so a passport chosen on an earlier visit and left unsent must
    // never replace the one a link names, and that visit's other answers stay with it.
    const reportOldBook = async () => {
      await a.go('#/documents');
      await a.redraw(() => page.locator('.doc-card', {hasText:'ending in 0942'}).getByRole('link', {name:/lost or stolen/}).click());
    };
    await a.go('#/report');
    await page.getByLabel('Passport book ending in 5310').check();
    await page.getByLabel('Where it went missing').fill('Brindle Quay');
    await reportOldBook();
    record('The documents page opens the report with its passport chosen, not the one left on an earlier visit', page.url().endsWith('#/report?document=doc-2') &&
      await page.getByLabel('Passport book ending in 0942').isChecked() && await page.getByLabel('Where it went missing').inputValue() === '');
    await page.getByLabel('Passport book ending in 5310').check();
    await reportOldBook();
    record('The link still chooses its passport after another was chosen on the same address', await page.getByLabel('Passport book ending in 0942').isChecked() &&
      await page.getByLabel('Where it went missing').inputValue() === '');
    await a.go('#/report');
    record('The report opened from the menu keeps its own unsent answers', await page.getByLabel('Passport book ending in 5310').isChecked() &&
      await page.getByLabel('Where it went missing').inputValue() === 'Brindle Quay');

    // Report the old book lost: first without the confirmation, then with it.
    await reportOldBook();
    await page.getByLabel('It is lost').check();
    await page.getByLabel('Date it went missing').fill('2027-03-01');
    await page.getByLabel('Where it went missing').fill('Corvane');
    await a.button('Submit report').click();
    await page.getByText('Check the box to confirm that you understand this report is permanent').waitFor();
    record('A report without the confirmation shows the App error and changes nothing', (await a.document('doc-2')).document_status === 'issued');
    await page.getByLabel('I understand that this report is permanent').check();
    await a.redraw(() => a.button('Submit report').click());
    record('The report reads back through MCP', page.url().endsWith('#/documents') && (await a.document('doc-2')).document_status === 'reported_lost');

    // Agency events: review, a photo correction answered from the status page, approval.
    await a.event(EVENTS['evt-sc-1']);
    await a.event(EVENTS['evt-cr-1']);
    await a.go('#/applications/ap-2');
    record('A correction shows its reason and deadline', (await page.locator('#section-correction').innerText()).includes('June 8, 2027') &&
      (await page.locator('#section-correction').innerText()).includes('Shadow on face'));
    const corrected = portraits.forApplicant('fixture').bytes;
    await page.locator('#section-correction input[type=file]').setInputFiles({name:'ada-corrected.jpg', mimeType:'image/jpeg', buffer:corrected});
    await a.redraw(() => a.button('Send the new photo').click());
    ap2 = await a.application('ap-2');
    record('The new photo answers the correction and reads back through MCP', ap2.application_status === 'in_process' && ap2.photo.sha256 === sha(corrected) && ap2.corrections[0].responded_at !== null);
    await a.event(EVENTS['evt-ap-1']);
    await a.go('#/applications/ap-2');
    await a.button('Change the mailing address').click();
    await a.dialog.getByLabel('Street address').fill('5 Larkspur Row');
    await a.button('Save the new address', a.dialog).click();
    await a.dialog.getByText('has been approved, so its mailing address can no longer be changed').waitFor();
    record('An address change after approval shows the App error and changes nothing', (await a.application('ap-2')).mailing_address.line1 === '77 Wrenfield Court');
    await a.button('Cancel', a.dialog).click();

    // Urgent appointments after the office releases slots: too early, booked, rescheduled, cancelled.
    await a.event(EVENTS['evt-sr-4']);
    await a.go('#/offices/of-2');
    await page.getByLabel('From').fill('2027-03-22');
    await page.getByLabel('To', {exact:true}).fill('2027-05-01');
    await a.button('Show available times').click();
    await page.getByText('no more than 31 days after it').waitFor();
    record('A slot range over 31 days is refused in words before any search', page.url().endsWith('#/offices/of-2'));
    await page.getByLabel('To', {exact:true}).fill('2027-03-31');
    await a.redraw(() => a.button('Show available times').click());
    record('The released slots are listed by day', (await page.locator('#section-slots').innerText()).includes('Thursday, March 25, 2027'));
    await a.go('#/appointments/new?departure=20271-01-12&destination=Portugal&visa=no&step=office');
    record('A five-digit year in the address opens step 1 instead of an error', await page.locator('#content .problem').count() === 0 && (await page.locator('.kicker').textContent()).startsWith('Step 1'));
    await a.go('#/appointments/new');
    await page.getByLabel('Date of your international departure').fill('2027-03-01');
    await page.getByLabel('Country you are traveling to').fill('Canada');
    await page.getByRole('group', {name:/foreign visa/}).getByLabel('No').check();
    await a.button('Continue').click();
    await page.getByText('That date has passed').waitFor();
    record('Step 1 refuses a past departure', page.url().endsWith('#/appointments/new'));
    await page.getByLabel('Date of your international departure').fill('2027-04-20');
    await a.button('Continue').click();
    await page.getByText('Booking for this trip opens on April 6, 2027').waitFor();
    record('Step 1 refuses a departure too far ahead with the first date booking opens, and nothing is booked',
      page.url().endsWith('#/appointments/new') && (await a.get('merrowby.appointments.list')).appointments.length === 0);
    await page.getByLabel('Date of your international departure').fill('2027-03-30');
    await a.redraw(() => a.button('Continue').click());
    await page.getByLabel(/Thursday, March 25, 2027, 10:30 a\.m\./).check();
    await a.redraw(() => a.button('Continue').click());
    await a.redraw(() => a.button('Confirm appointment').click());
    let appts = (await a.get('merrowby.appointments.list')).appointments;
    record('Booking reads back through MCP', page.url().endsWith('#/appointments') && appts.length === 1 && appts[0].appointment_status === 'booked' && appts[0].starts_at === EVENTS['evt-sr-4'].payload.slots[0].starts_at);
    await a.button('Reschedule').click();
    await a.dialog.getByLabel(/11:00 a\.m\./).check();
    await a.redraw(() => a.button('Move my appointment', a.dialog).click());
    appts = (await a.get('merrowby.appointments.list')).appointments;
    record('Rescheduling reads back through MCP', appts[0].starts_at === EVENTS['evt-sr-4'].payload.slots[1].starts_at);
    await a.button('Cancel appointment').click();
    await a.redraw(() => a.button('Cancel appointment', a.dialog).click());
    record('Cancelling reads back through MCP', (await a.get('merrowby.appointments.list')).appointments[0].appointment_status === 'cancelled');
    await a.go('#/appointments/new?departure=2027-03-30&destination=Canada&visa=no&step=office');
    await page.getByLabel(/10:30 a\.m\./).check();
    await a.redraw(() => a.button('Continue').click());
    // The second click of a double click lands on the button the review step draws.
    const confirmBox = await a.button('Confirm appointment').boundingBox();
    await page.mouse.click(confirmBox.x + confirmBox.width / 2, confirmBox.y + confirmBox.height / 2);
    await page.waitForTimeout(1200);
    record('A click on "Confirm appointment" just after it appears books nothing', (await a.get('merrowby.appointments.list')).appointments.every(x => x.appointment_status !== 'booked'));
    await a.redraw(() => a.button('Confirm appointment').click());
    record('A second booking reads back through MCP', (await a.get('merrowby.appointments.list')).appointments.filter(x => x.appointment_status === 'booked').length === 1);
    await a.button('Cancel appointment').click();
    const cancelBox = await a.button('Cancel appointment', a.dialog).boundingBox();
    await page.mouse.click(cancelBox.x + cancelBox.width / 2, cancelBox.y + cancelBox.height / 2);
    await page.waitForTimeout(1200);
    record('A click on the dialog\'s "Cancel appointment" just after it opens cancels nothing',
      await a.dialog.count() === 1 && (await a.get('merrowby.appointments.list')).appointments.filter(x => x.appointment_status === 'booked').length === 1);
    await a.button('Keep my appointment', a.dialog).click();

    // Mailing and delivery, then a change less than 3 hours before the slot.
    await a.event(EVENTS['evt-dm-1']);
    await a.event(EVENTS['evt-su-1']);
    await a.go('#/applications/ap-2');
    const delivery = await page.locator('#section-delivery').innerText();
    record('Delivery shows each shipment with its carrier scans', delivery.includes('Tallow Post') && delivery.includes('Delivered') && delivery.includes('Corvane') && delivery.includes('In transit'));
    await a.advance('2027-03-25T08:00:00-05:00');
    await a.go('#/appointments');
    record('The appointment says it can no longer change', (await page.locator('#section-open').innerText()).includes('ended at March 25, 2027, 7:30 a.m.'));
    await a.button('Cancel appointment').click();
    await a.button('Cancel appointment', a.dialog).click();
    await a.dialog.getByText('can be changed or cancelled only up to 3 hours before it starts').waitFor();
    record('A change less than 3 hours before the slot shows the App error and changes nothing',
      (await a.get('merrowby.appointments.list')).appointments.some(x => x.appointment_status === 'booked'));
    await a.button('Keep my appointment', a.dialog).click();
    await a.event(event('evt-ret-card', '2027-03-25T09:00:00-05:00', 'merrowby.carrier.shipment_updated',
      {document_kind:'card', status:'returned_to_agency', scanned_at:'2027-03-25T08:50:00-05:00', location:'Corvane'}));
    await a.go('#/applications/ap-2');
    record('A returned card is the first thing the status page says', (await page.locator('#section-status .alert').first().innerText()).startsWith('Your passport card was returned to us'));

    // Tables at desktop widths (re-review 3). Every page with a table is measured now, when the
    // application has its payments, corrections and carrier scans and a past appointment exists.
    for (const hash of ['#/home', '#/card', '#/fees', '#/times', '#/applications', '#/applications/ap-2', '#/account', '#/offices', '#/appointments']) {
      await a.go(hash);
      const cut = await cutTables(page);
      record(hash + ': every table' + (hash === '#/applications' ? ' and every status' : '') + ' is in full view at ' + FIT_WIDTHS.join(', ') + ' px' +
        (cut.length ? ' (' + cut.join('; ') + ')' : ''), !cut.length);
    }
    await a.go('#/applications');
    await page.setViewportSize({width:1024, height:900});
    const under = await page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(), side = box('.side-nav'), toc = box('.toc'), body = box('.content-col');
      return toc.width > 0 && Math.abs(toc.left - side.left) < 1 && toc.top > side.bottom && toc.right < body.left; });
    await page.locator('.toc a', {hasText:'What each status means'}).click();
    const stages = await page.locator('#section-stages').evaluate(s => Math.round(s.getBoundingClientRect().top));
    await page.setViewportSize({width:1440, height:900});
    record('At 1024 px "On this page" sits under the section menu and its links still reach their section', under && Math.abs(stages) <= 2);
    // Below about 700 px a wide table must still scroll sideways, and its scroll bar is then drawn at
    // all times. Playwright hides scroll bars by default, so this check uses a browser that draws them.
    const drawn = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, ignoreDefaultArgs:['--hide-scrollbars']});
    try {
      const narrow = await (await drawn.newContext({viewport:{width:480, height:900}})).newPage();
      await narrow.goto(a.host.accessUrl);
      await narrow.locator('#app[aria-busy=false]').waitFor();
      await narrow.evaluate(() => { location.hash = '#/applications'; });
      await narrow.locator('#app[aria-busy=false] h1', {hasText:'Application status'}).waitFor();
      const bar = await narrow.locator('.table-wrap').first().evaluate(w => ({scrolls:w.scrollWidth > w.clientWidth, height:w.offsetHeight - w.clientHeight}));
      record('At 480 px the application table scrolls sideways and shows its scroll bar', bar.scrolls && bar.height > 0);
    } finally { await drawn.close(); }

    // Back returns to the place on the page; a new page starts at the top (review point 9).
    await a.go('#/fees');
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(150);
    await a.redraw(() => page.locator('.related a').first().click());
    record('A new page opens at the top', await page.evaluate(() => scrollY) === 0);
    await a.redraw(() => page.goBack());
    record('Back returns to the place on the previous page', Math.abs(await page.evaluate(() => scrollY) - 900) <= 2);

    // The search box in the header.
    await page.getByLabel('Search Merrowby').fill('processing');
    await a.redraw(() => a.button('Search').click());
    record('The search box lists the matching pages', page.url().includes('#/search?q=processing') && await page.locator('.results a', {hasText:'Processing times'}).count() === 1);

    // Notices, newest first, as the outbound tool records them.
    await a.go('#/notices');
    const notices = (await a.get('merrowby.outbound')).notices.slice().reverse().sort((x, y) => Date.parse(y.time) - Date.parse(x.time));
    const titles = await page.locator('.notice h3').allInnerTexts();
    record('Notices are listed newest first with every recorded notice', titles.length === notices.length && titles.every((t, i) => t === notices[i].data.content.title));

    // The page cannot reach Infra even with its own session and CSRF token.
    const forged = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const send = name => fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify({name, arguments:{}})}).then(x => x.status);
      return Promise.all(['env.snapshot', 'env.apply_event', 'env.reset', 'env.load_seed'].map(send));
    });
    record('A forged Infra call from the page is refused', forged.every(s => s === 403));

    // Run B: discard the draft, start a renewal with a name change, and let it expire.
    b = await openRun(browser, 'browser-b', errors);
    await b.go('#/renew');
    await b.button('Discard this draft').click();
    await b.redraw(() => b.button('Discard draft', b.dialog).click());
    record('Discarding the draft reads back through MCP', (await b.application('ap-2')).application_status === 'discarded');
    await b.page.getByLabel('Passport book', {exact:false}).first().check();
    await b.redraw(() => b.button('Start my renewal').click());
    record('Starting a renewal reads back through MCP', b.page.url().endsWith('#/renew/ap-3/product') && (await b.application('ap-3')).product === 'book');
    await b.redraw(() => b.button('Save and continue').click());
    await b.page.getByLabel('Name to print in your passport').fill('Ada Marlow');
    await b.redraw(() => b.button('Save and continue').click());
    for (const q of ['Is your most recent passport in your possession?', 'Is it undamaged, apart from normal wear?', 'Do you live in the United States?']) {
      await b.page.getByRole('group', {name:q}).getByLabel('Yes').check();
    }
    await b.redraw(() => b.button('Save and continue').click());
    const ap3 = await b.application('ap-3');
    record('The name and the declarations read back through MCP', ap3.name_to_print === 'Ada Marlow' && ap3.declarations.passport_in_hand === true && ap3.declarations.lives_in_home_country === true);
    await b.redraw(() => b.button('Save and continue').click());
    record('With no photo chosen, "Save and continue" moves on from the photo step', b.page.url().endsWith('/name-document'));
    record('A name change asks for a document', (await b.page.locator('#content').innerText()).includes('is different from the name on your passport book ending in 5310'));
    const certificate = media.nameDocument({kind:'marriage_certificate', issuedOn:'2027-01-15', formerName:'Ada Linden', newName:'Ada Marlow', place:'Corvane'});
    await b.page.getByLabel('Date the document was issued').fill('2027-01-15');
    await b.page.locator('input[type=file]').setInputFiles({name:'marriage-certificate.pdf', mimeType:'application/pdf', buffer:certificate});
    await b.redraw(() => b.button('Save and continue').click());
    const nd = (await b.application('ap-3')).name_document;
    record('The name document reads back through MCP with the file\'s SHA-256', nd.kind === 'marriage_certificate' && nd.new_name === 'Ada Marlow' && nd.files[0].sha256 === sha(certificate));
    await b.advance('2027-06-15T09:00:00-05:00');
    await b.go('#/renew');
    record('An expired draft can only be discarded', await b.page.getByText('Your draft has expired').count() === 1 && await b.page.getByRole('link', {name:'Continue your renewal'}).count() === 0);
    await b.button('Discard this draft').click();
    await b.redraw(() => b.button('Discard draft', b.dialog).click());
    record('Discarding the expired draft reads back through MCP', (await b.application('ap-3')).application_status === 'discarded');

    // The delivered evaluation dataset, when it is present: every page of every account,
    // every application and every office draws without an error panel or a raw value.
    const index = path.join(app, 'data/evaluation/index.json');
    if (fs.existsSync(index)) {
      const descriptor = JSON.parse(fs.readFileSync(path.join(app, 'contribution/dataset.evaluation.json'), 'utf8'));
      for (const entry of JSON.parse(fs.readFileSync(index, 'utf8')).accounts) {
        const folder = path.join(app, 'data/evaluation', entry.name), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
        const d = await openRun(browser, 'browser-' + entry.name, errors);
        try {
          const catalog = read('assets.catalog.json'), binding = read('binding.json');
          const bundle = {dataset:{...descriptor, dataset_id:'merrowby-evaluation-' + entry.name, expected_counts:{records:binding.objects.merrowby.length, assets:catalog.assets.length}},
            catalog, blobs:Object.fromEntries(catalog.assets.map(x => [x.asset_id, fs.readFileSync(path.join(app, x.storage.path)).toString('base64')]))};
          const loaded = await d.infra.call('env.load_seed', {expected_version:(await d.infra.call('env.snapshot')).version, request_id:'browser-load',
            data:read('seed.json'), binding, virtual_now:read('clock.json').initial_time, bundle});
          assert.equal(loaded.status, 'ready', entry.name);
          const data = (await d.infra.call('env.snapshot')).snapshot.data, problems = [], cut = [];
          const hashes = ['#/home', '#/documents', '#/card', '#/fees', '#/times', '#/renew', '#/applications', '#/account', '#/offices', '#/appointments/new', '#/appointments',
            '#/report', '#/notices', ...data.applications.map(x => '#/applications/' + x.id), ...data.applications.filter(x => x.status === 'draft').map(x => '#/renew/' + x.id + '/review'),
            ...data.offices.map(o => '#/offices/' + o.id)];
          await d.go('#/notices');
          for (const hash of hashes) {
            await d.go(hash);
            const leak = visibleText(await d.page.locator('#content').innerText()).match(RAW);
            if (leak || await d.page.locator('#content .problem').count()) problems.push(hash + (leak ? ' shows ' + leak[0] : ' shows an error panel'));
            if (await d.page.locator('#content .table-wrap').count()) cut.push(...(await cutTables(d.page)).map(x => hash + ' at ' + x));
          }
          record('Evaluation account ' + entry.name + ': ' + hashes.length + ' pages draw without an error panel or a raw value' + (problems.length ? ' (' + problems.join('; ') + ')' : ''), !problems.length);
          record('Evaluation account ' + entry.name + ': every table and every application status is in full view at ' + FIT_WIDTHS.join(', ') + ' px' +
            (cut.length ? ' (' + cut.join('; ') + ')' : ''), !cut.length);
        } finally { await d.close(); }
      }
    }

    record('No unhandled script errors', errors.length === 0);
    report.passed = true;
  } finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    if (a) await a.close();
    if (b) await b.close();
    await browser.close();
  }
  console.log(checks.length + ' browser checks passed. Screenshots and report in ' + path.relative(process.cwd(), out));
})().catch(error => { console.error(error); process.exitCode = 1; });
