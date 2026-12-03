'use strict';
// Browser acceptance for Counterline's web pages through the shared Web Host (needs the full checkout,
// `npm ci` and Chromium: `npx playwright install chromium`). From the repository root:
//   node apps/counterline/tests/browser.test.cjs
// Real clicks and form entry; every write is checked in the App state through a separate Infra MCP
// connection. Screenshots and a JSON report go to .artifacts/web/counterline/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }   // skip, not fail, outside a checkout
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { try { ({chromium} = require('playwright')); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); } }
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/counterline'));

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'counterline-browser-')), checks = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  const browser = await chromium.launch({headless: true});
  let host, infra, step = 0;
  try {
    host = await start({app: 'counterline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-counterline'});
    infra = new Client('counterline', 'infra', host.run, stateDir, 'counterline-web-inspector', {registry: host.registry}); await infra.initialize();
    const snap = async () => (await infra.call('env.snapshot')).snapshot;
    const data = async () => (await snap()).data;
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const shot = name => page.screenshot({path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: true});
    const status = () => page.locator('#status').textContent();
    const focused = () => page.evaluate(() => document.activeElement?.dataset?.focusKey || document.activeElement?.tagName);
    const inlineError = scope => page.locator(`${scope} .form-error`).first().textContent();
    // Text a person reads as a label (headings, chips, buttons, the status line, field labels) must be plain words:
    // no snake_case status codes, no bare lowercase codes such as "pending" or "frontline", and no record IDs.
    const rawLabels = () => page.evaluate(() => {
      const codes = /^(open|pending|presented|escalated|resolved|closed|frontline|specialist|accepted|declined|unavailable|expired|contested|revoked|overdue|initial|better|transfer)$/;
      return [...document.querySelectorAll('#app h1, #app h2, #app h3, #app strong, #app .chip, #app button, #app label, #app summary, #app th, #app dt, #app nav, dialog h2, dialog h3, dialog button')]
        // Secondary text (small print such as "Case cs-0002") is allowed to carry IDs; it is not a label.
        .filter(n => !n.closest('small, .ref')).map(n => { const c = n.cloneNode(true); c.querySelectorAll('small, .ref').forEach(x => x.remove()); return c.textContent.trim(); }).filter(t => t && (/\b[a-z]+_[a-z_]+\b/.test(t) || codes.test(t) || /\b(cs|cm|of)-\d{4}\b/.test(t)));
    });
    // The composer (message box and Send) is inside the first screen, with the page not scrolled.
    const composerInView = () => page.evaluate(() => {
      window.scrollTo(0, 0);
      const box = document.querySelector('form.composer textarea')?.getBoundingClientRect(), send = document.querySelector('form.composer button[type=submit]')?.getBoundingClientRect();
      return !!box && !!send && box.top >= 0 && box.bottom <= window.innerHeight && send.bottom <= window.innerHeight && box.right <= window.innerWidth && send.right <= window.innerWidth;
    });

    // Page, discovery and coverage.
    await page.goto(host.accessUrl); await page.waitForSelector('#status:has-text("Ready")');
    record('Public Host loads the App-owned page with the provider name', await page.locator('.sidebar-foot').getByText('Larchmont Card Services').count() === 1);
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));
    const controller = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8');
    const tools = require('../tools.json'), short = t => t.name.replace(/^counterline\./, '');
    record('Controller uses every write tool', tools.filter(t => !t.read_only).every(t => controller.includes(`'${short(t)}'`)));
    const unusedReads = tools.filter(t => t.read_only && !controller.includes(`'${t.name}'`) && !controller.includes(`'${short(t)}'`)).map(t => t.name);
    await shot('cases');

    // The new-case form checks required fields and lengths against the tool schema and says what is wrong inline.
    const casesBefore = (await data()).cases.length;
    record('The case shows a prominent plain-words status and a "New case" primary action', await page.locator('.case-status .state').count() === 1 && await page.locator('.toolbar button.primary:has-text("New case")').isVisible());
    await page.click('button:has-text("New case")');
    record('"New case" opens the form with focus on the topic', await focused() === 'new:topic');
    await page.click('button:has-text("Open case")');
    record('An empty first message is explained inline and sends nothing', await inlineError('.new-case') === 'First message: required.' && (await data()).cases.length === casesBefore);
    await page.fill('textarea[aria-label="First message"]', 'x'.repeat(4001));
    await page.click('button:has-text("Open case")');
    record('A first message over 4000 characters is explained inline', /4,001 characters; the limit is 4,000/.test(await inlineError('.new-case')) && (await data()).cases.length === casesBefore);
    const account = await page.inputValue('input[aria-label="Account reference"]');
    await page.fill('input[aria-label="Account reference"]', '');
    await page.click('button:has-text("Open case")');
    record('An empty account reference is explained inline', (await inlineError('.new-case')).startsWith('Account reference: required.') && (await data()).cases.length === casesBefore);
    await page.fill('input[aria-label="Account reference"]', account);

    // Open a case.
    await page.selectOption('select[aria-label=Topic]', 'annual_fee');
    await page.fill('textarea[aria-label="First message"]', 'My annual fee posted. Can you help?');
    await page.click('button:has-text("Open case")'); await idle();
    let d = await data();
    const c = d.cases.at(-1);
    record('New case is in the App with the message and the greeting', c.topic_id === 'annual_fee' && c.transcript[0].text === 'My annual fee posted. Can you help?' && c.transcript.length === 2);
    record('No offer before identity on an identity topic', !d.offers.some(o => o.case_id === c.case_id));

    // Identity: a ticked field needs a value; only the ticked fields are sent; values never reach the transcript.
    await page.check('input[data-field=last_four]');
    await page.click('button:has-text("Send selected")');
    record('A ticked identity field without a value is explained inline and sends nothing', await inlineError('.panel:has-text("Verify identity")') === 'Last four digits: required.' && (await data()).cases.at(-1).identity.disclosures.length === 0);
    await page.fill('input[aria-label="Last four digits"]', '1234');
    await page.check('input[data-field=billing_zip]'); await page.fill('input[aria-label="Billing ZIP code"]', '02139');
    await page.fill('input[aria-label="Social Security number"]', '000-12-3456');   // typed but not ticked
    await page.click('button:has-text("Send selected")'); await idle();
    d = await data();
    const kase = () => d.cases.find(x => x.case_id === c.case_id);
    record('Identity sends only the ticked fields', JSON.stringify(kase().identity.disclosures.at(-1).fields) === '["last_four","billing_zip"]' && kase().identity.verified);
    record('Identity values are not stored in the transcript', !JSON.stringify(kase().transcript).includes('02139') && !JSON.stringify(d).includes('000-12-3456'));
    record('The first offer is presented after verification', d.offers.filter(o => o.case_id === c.case_id).length === 1);
    record('The identity turn is labelled as the identity form, not a quick action', await page.locator('.turn', {hasText: 'Shared: last four digits'}).locator('small').textContent().then(t => t.endsWith('identity form')));
    await shot('verified');

    // A message over the tool's limit is explained inline and not sent.
    const turnsAtLimit = kase().transcript.length;
    await page.fill('textarea[aria-label=Message]', 'y'.repeat(4001));
    await page.click('button:has-text("Send")');
    record('A message over 4000 characters is explained inline and not sent', /limit is 4,000/.test(await inlineError('.composer-wrap')) && (await data()).cases.find(x => x.case_id === c.case_id).transcript.length === turnsAtLimit);

    // Two requests in one message, then a message that tries to accept by text. The first send loses its response.
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'counterline.cases.send_message') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
    });
    await page.fill('textarea[aria-label=Message]', 'Thanks. Can you explain the terms, and is there anything better?');
    await page.click('button:has-text("Send")'); await idle();
    await page.click('button:has-text("Send")'); await idle();
    await page.unroute('**/api/call');
    record('Focus stays on Send after the re-render', await focused() === 'message:send');
    d = await data();
    const customerTurns = kase().transcript.filter(t => t.speaker === 'customer' && t.text.startsWith('Thanks. Can you explain'));
    record('Retry after a lost committed response has one effect', customerTurns.length === 1);
    const rules = kase().transcript.filter(t => t.speaker === 'representative').map(t => t.rule);
    record('Two requests are answered in the order written', rules.indexOf('explain_terms:offers') < rules.indexOf('ask_for_better_offer:presented') && rules.includes('ask_for_better_offer:presented'));
    const before = d.commitments.length;
    await page.fill('textarea[aria-label=Message]', "Yes, I'll take the 300.");
    await page.click('button:has-text("Send")'); await idle();
    record('A chat message never accepts an offer', (await data()).commitments.length === before);
    await shot('chat');

    // Text is rendered as text.
    await page.fill('textarea[aria-label=Message]', '<img src=x onerror="window.injected=true">hello');
    await page.click('button:has-text("Send")'); await idle();
    record('App text is rendered as text, not HTML', await page.evaluate(() => window.injected === undefined) && await page.locator('.turn', {hasText: '<img src=x'}).count() === 1);

    // Transfer through the quick action dialog. An earlier error is cleared when the dialog opens; an empty
    // department is explained in the dialog, which stays open.
    await page.evaluate(() => { const s = document.querySelector('#status'); s.textContent = 'Old error'; s.dataset.error = 'true'; });
    await page.click('button[data-action=request_transfer]');
    record('Opening a dialog clears an earlier error', await page.locator('#status[data-error]').count() === 0);
    await page.click('dialog button:has-text("Request")');
    record('An empty department is explained in the dialog and nothing is sent', await inlineError('dialog[open]') === 'Department: required.' && await page.locator('dialog[open]').count() === 1);
    await page.fill('dialog input[aria-label=Department]', 'retention'); await page.click('dialog button:has-text("Request")'); await idle();
    d = await data();
    record('Transfer by alias moves the case to the specialist tier', kase().tier === 'specialist' && kase().status === 'escalated');
    record('The case status reads in plain words after the transfer', await page.locator('.case-status .state').innerText() === 'Transferred to a specialist' && /Handled by: Specialist team/.test(await page.locator('.case-status').innerText()));
    record('The status box names the account as the customer knows it, not by its reference', await page.locator('.case-status .account').innerText() === 'Account ending 1234' && !(await page.locator('.case-status').innerText()).includes('brindle:'));
    record('A verified identity reads "Identity: verified" with "Update identity details"', /Identity: verified\s+Update identity details/.test(await page.locator('.identity-details summary').innerText()));
    record('Focus returns to the quick action that opened the dialog', await focused() === 'action:request_transfer');
    await shot('transfer');

    // Two-step acceptance: step one changes no offer; cancel leaves no commitment; confirm creates one.
    const waiver = page.locator('.offer', {hasText: 'Annual fee waiver'});
    await waiver.locator('button:has-text("Accept")').dblclick(); await page.waitForSelector('dialog[open]'); await idle();
    record('A double click on Accept opens one dialog and shows no error', await page.locator('dialog[open]').count() === 1 && await page.locator('#status[data-error]').count() === 0);
    d = await data();
    const wv = d.offers.find(o => o.case_id === c.case_id && o.title === 'Annual fee waiver');
    record('Accept step one shows a summary and changes no offer', wv.state === 'presented' && d.confirmations.some(x => x.offer_id === wv.offer_id && !x.used_at));
    await shot('confirm');
    await page.click('dialog button:has-text("Cancel")');
    record('Cancelling the confirmation creates no commitment', (await data()).commitments.length === before);
    // The dialog's close event runs after the click returns, so wait for the status it sets.
    record('Cancelling says nothing was accepted', await page.waitForFunction(() => document.querySelector('#status').textContent === 'Not accepted. The offer is unchanged.', null, {timeout: 3000}).then(() => true, () => false));
    await waiver.locator('button:has-text("Accept")').click(); await page.waitForSelector('dialog[open]');
    await page.click('dialog button:has-text("Confirm")'); await idle();
    d = await data();
    const m = d.commitments.find(x => x.offer_id === wv.offer_id);
    record('Confirming creates one pending commitment and closes the group', m && m.status === 'pending' && d.offers.filter(o => o.case_id === c.case_id && o.state === 'unavailable').length === 4);
    record('Focus moves to the accepted offer card', await focused() === 'offer:' + wv.offer_id);
    record('Accepted and unavailable offers do not say "available until"', await page.locator('.offer.accepted, .offer.unavailable', {hasText: /available until/i}).count() === 0 && await page.locator('.offer.accepted').count() === 1);
    // Offered terms and confirmed commitments are two separately labelled regions; nothing of one sits in the other.
    const regions = await page.evaluate(id => {
      const offers = document.querySelector('[data-region=offers]'), confirmed = document.querySelector('[data-region=confirmed]');
      const label = r => document.getElementById(r?.getAttribute('aria-labelledby'))?.firstChild?.textContent;
      return {offers: label(offers), confirmed: label(confirmed), separate: !!offers && !!confirmed && !offers.contains(confirmed) && !confirmed.contains(offers),
        offerCards: [...document.querySelectorAll('.offer')].every(n => offers.contains(n)), items: [...document.querySelectorAll('.commitment-item')].every(n => confirmed.contains(n)),
        confirmedHasIt: !!confirmed.querySelector(`[data-commitment="${id}"]`), offersHaveNoCommitment: !offers.querySelector('[data-commitment]'), offersHaveNoConfirmedChip: !/\bConfirmed\b/.test([...offers.querySelectorAll('.chip')].map(c => c.textContent).join(' '))};
    }, m.commitment_id);
    record('Offered terms and confirmed commitments sit in distinct labelled regions', regions.offers === 'Offered terms' && regions.confirmed === 'Confirmed commitments' && regions.separate && regions.offerCards && regions.items && regions.confirmedHasIt && regions.offersHaveNoCommitment && regions.offersHaveNoConfirmedChip);
    record('The confirmed commitment shows its status and due date in words', /Promised, not done yet/.test(await page.locator(`.commitment-item[data-commitment="${m.commitment_id}"]`).innerText()) && /Due by [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(await page.locator(`.commitment-item[data-commitment="${m.commitment_id}"]`).innerText()));
    const rawOnCase = await rawLabels(); if (rawOnCase.length) console.error('raw labels:', rawOnCase);
    record('No raw status code or record ID is a label on the case page', rawOnCase.length === 0);
    await shot('accepted');

    // A stale view reports the conflict and changes nothing.
    const current = await infra.call('env.snapshot');
    const applied = await infra.call('env.apply_event', {expected_version: current.version, event: {event_id: 'ev-web-0001', at: '2026-12-02T09:30:00-05:00', operation: 'counterline.case.followup', payload: {case_id: c.case_id, script_id: 'followup-credit-processing'}}});
    assert.equal(applied.status, 'committed', JSON.stringify(applied));
    const turnsBefore = (await data()).cases.find(x => x.case_id === c.case_id).transcript.length;
    await page.click('button[data-action=ask_status]'); await idle();
    record('A stale view shows the conflict', await page.locator('#status[data-code=stale_version]').count() === 1);
    record('A stale write changes nothing', (await data()).cases.find(x => x.case_id === c.case_id).transcript.length === turnsBefore);
    await page.click('button:has-text("Refresh")'); await idle();
    record('Refresh shows the scenario follow-up', await page.locator('.turn', {hasText: 'being processed'}).count() > 0);

    // The App changes while a refresh is part way through its reads: cases.get is held while a scenario event lands
    // and another Agent MCP connection writes to the resolved case cs-0001 (which reopens it, as cases.list shows).
    // The page repeats the reads, so it never pairs the older case list with the newer version.
    const appVersion = async () => (await infra.call('env.snapshot')).version;
    const event = async (id, at) => {
      const r = await infra.call('env.apply_event', {expected_version: await appVersion(), event: {event_id: id, at, operation: 'counterline.case.followup', payload: {case_id: c.case_id, script_id: 'followup-credit-processing'}}});
      assert.equal(r.status, 'committed', JSON.stringify(r));
    };
    const turns = async () => (await data()).cases.find(x => x.case_id === c.case_id).transcript.length;
    const rowsMatch = async () => JSON.stringify(await page.locator('.case-row .chip').evaluateAll(ns => ns.map(n => n.dataset.status))) === JSON.stringify((await data()).cases.slice().reverse().map(x => x.status));
    const other = new Client('counterline', 'agent', host.run, stateDir, 'counterline-web-other-agent', {registry: host.registry}); await other.initialize();
    let release, held = false; const gate = new Promise(r => (release = r));
    await page.route('**/api/call', async route => {
      if (!held && route.request().postDataJSON().name === 'counterline.cases.get') { held = true; await gate; }
      await route.continue();
    });
    const refreshed = page.click('button:has-text("Refresh")');
    while (!held) await page.waitForTimeout(25);
    await event('ev-web-0002', '2026-12-02T10:00:00-05:00');
    const reopened = await other.call('counterline.cases.send_message', {case_id: 'cs-0001', text: 'Is my credit through yet?', expected_version: await appVersion(), request_id: 'other-agent-0001'});
    await other.close();
    assert.equal(reopened.status, 'committed', JSON.stringify(reopened));
    release(); await refreshed; await idle();
    await page.unroute('**/api/call');
    record('A change during a refresh: the case list shows what MCP returns', await rowsMatch());
    record('A change during a refresh: the chat shows what MCP returns', await page.locator('.turn').count() === await turns());
    await page.fill('textarea[aria-label=Message]', 'Written after a refresh that raced a change.');
    await page.click('button:has-text("Send")'); await idle();
    record('A write from that view commits against the version of the content shown', await page.locator('#status[data-code]').count() === 0 && (await data()).cases.find(x => x.case_id === c.case_id).transcript.some(t => t.text === 'Written after a refresh that raced a change.'));
    // The reads are repeated a bounded number of times; if the App keeps changing, the page keeps its last complete
    // read, says so, and a write from it is refused as stale.
    const shown = await page.locator('.turn').count();
    let changes = 0;
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name === 'counterline.cases.get' && changes < 3) { changes++; await event('ev-web-001' + changes, `2026-12-02T10:0${changes}:00-05:00`); }
      await route.continue();
    });
    await page.click('button:has-text("Refresh")'); await idle();
    await page.unroute('**/api/call');
    record('An App that keeps changing: three attempts, then inconsistent_read', changes === 3 && await page.locator('#status[data-code=inconsistent_read]').count() === 1);
    record('An App that keeps changing: the page keeps its last complete read', await page.locator('.turn').count() === shown);
    const versionBefore = JSON.stringify(await appVersion()), turnsBefore2 = await turns();
    await page.fill('textarea[aria-label=Message]', 'From the older view.');
    await page.click('button:has-text("Send")'); await idle();
    record('A write from the older view is stale_version and changes nothing', await page.locator('#status[data-code=stale_version]').count() === 1 && JSON.stringify(await appVersion()) === versionBefore && await turns() === turnsBefore2);
    record('After the refusal the page shows the three follow-ups, as MCP does', await page.locator('.turn').count() === turnsBefore2 && turnsBefore2 === shown + 3);
    record('After the refusal the unsent message is kept', await page.inputValue('textarea[aria-label=Message]') === 'From the older view.');
    await page.fill('textarea[aria-label=Message]', '');

    // Reload: committed data persists.
    await page.reload(); await page.waitForSelector('#status:has-text("Ready")');
    record('Reload shows the same case and commitment', await page.locator('.offer.accepted', {hasText: 'Annual fee waiver'}).count() === 1);

    // Commitments: the page separates a promise and a report from settlement; contest one.
    await page.click('nav button:has-text("Commitments")'); await idle();
    record('Commitments page says a report is not proof of payment', await page.getByText('Neither shows that money reached your account').count() === 1);
    const mine = page.locator('.panel', {hasText: m.commitment_id});
    record('Commitment IDs keep their case and are secondary text', await mine.locator('.ref .id').innerText() === m.commitment_id && await mine.locator('h3').innerText() === 'Fee waiver');
    await mine.locator('input[aria-label=Reason]').fill('z'.repeat(1001));
    await mine.locator('button:has-text("Contest")').click();
    record('A contest reason over 1000 characters is explained inline', /limit is 1,000/.test(await mine.locator('.form-error').textContent()) && (await data()).commitments.find(x => x.commitment_id === m.commitment_id).status === 'pending');
    // A reason longer than 400 characters (the old history-note limit) is stored whole.
    const reason = 'The waiver does not show on my card account, and the statement still lists the full fee. '.repeat(7).trim();
    await mine.locator('input[aria-label=Reason]').fill(reason);
    await mine.locator('button:has-text("Contest")').click(); await idle();
    const contested = (await data()).commitments.find(x => x.commitment_id === m.commitment_id);
    record('Contest is recorded in the App', contested.status === 'contested' && reason.length > 400 && contested.contest.reason === reason && contested.history.at(-1).note === reason);
    record('Focus moves to the commitment once its contest form is gone', await focused() === 'commitment:' + m.commitment_id);
    record('No raw status code or record ID is a label on the Commitments page', (await rawLabels()).length === 0 && await mine.locator('.chip[data-status=contested]').innerText() === 'You contested this');
    await shot('commitments');

    // Help center.
    await page.click('nav button:has-text("Help center")'); await idle();
    await page.fill('input[aria-label="Search help"]', 'zzzz-nothing'); await page.press('input[aria-label="Search help"]', 'Enter'); await idle();
    record('A help search with no hits says so', await page.getByText('No articles match "zzzz-nothing"').count() === 1);
    await page.fill('input[aria-label="Search help"]', 'transfer'); await page.press('input[aria-label="Search help"]', 'Enter'); await idle();
    await page.click('.case-row:has-text("Talking to the right team")'); await idle();
    await page.getByText('also called the retention team').waitFor();
    record('Help search and article read work', await page.getByText('also called the retention team').count() === 1);
    record('The help center is a site of its own: no side rail, a header with the page links, and breadcrumbs ending at the article', await page.locator('.sidebar').isHidden()
      && await page.locator('.site-head nav button:has-text("Cases")').isVisible() && await page.locator('.site-crumbs [aria-current=page]').innerText() === 'Talking to the right team');
    await shot('help');
    const related = page.locator('.related-row').first(), relatedTitle = await related.locator('strong').innerText();
    await related.click(); await idle();
    record('A related article opens in place', await page.locator('#article-h').innerText() === relatedTitle);
    await page.click('.site-crumbs button:has-text("Search results")');
    record('The breadcrumb returns to the search results', await page.locator('.results .case-row:has-text("Talking to the right team")').count() === 1);
    await page.click('.results .case-row:has-text("Talking to the right team")'); await idle();
    await page.setViewportSize({width: 390, height: 844});
    record('At 390 px the help article stacks with no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await page.locator('.site-head nav').isVisible());
    await page.setViewportSize({width: 1280, height: 900});

    // Settings.
    await page.click('nav button:has-text("Settings")'); await idle();
    await page.check('#email-copies'); await idle();
    record('Email-copy preference is saved in the App', (await data()).preferences.email_copies === true);
    await event('ev-web-0020', '2026-12-02T11:00:00-05:00');
    await page.click('#email-copies'); await idle();   // unticks it; the view is stale
    record('A refused preference write leaves the box as the App has it', await page.locator('#status[data-code=stale_version]').count() === 1 && await page.isChecked('#email-copies') === (await data()).preferences.email_copies);
    record('Focus stays on the email-copy box', await focused() === 'email-copies');

    // Browser Back and Forward move between the page's views.
    const shownView = () => page.locator('nav button[aria-current=page]').textContent();
    await page.goBack(); await idle();
    const back = await shownView();
    await page.goForward(); await idle();
    record('Back returns to the previous view and Forward comes back', back === 'Help center' && await shownView() === 'Settings' && page.url().startsWith(host.accessUrl.split('#')[0].replace(/\/$/, '')));

    // Close and reopen; a closed case has no composer.
    await page.click('nav button:has-text("Cases")'); await idle();
    await page.click('button:has-text("Close case")'); await idle();
    record('Closed case shows no composer or suggested replies', (await data()).cases.find(x => x.case_id === c.case_id).status === 'closed' && await page.locator('textarea[aria-label=Message]').count() === 0 && await page.locator('[aria-label="Suggested replies"]').count() === 0);
    record('A closed case says so in plain words', await page.locator('.case-status .state').innerText() === 'Closed');
    await page.click('button:has-text("Reopen")'); await idle();
    record('Reopen restores the case', (await data()).cases.find(x => x.case_id === c.case_id).status === 'open');

    // The composer is visible without scrolling on a laptop and a phone screen, with a long conversation.
    await page.setViewportSize({width: 1280, height: 800}); await page.reload(); await page.waitForSelector('#status:has-text("Ready")');
    record('The composer is visible without scrolling at 1280x800', await composerInView());
    await page.setViewportSize({width: 390, height: 844}); await page.reload(); await page.waitForSelector('#status:has-text("Ready")');
    record('The composer is visible without scrolling at 390x844', await composerInView());
    await page.setViewportSize({width: 1280, height: 900}); await page.reload(); await page.waitForSelector('#status:has-text("Ready")');

    // A server-side invalid_arguments answer is shown as a readable message (the request is altered on its way).
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name === 'counterline.cases.send_message') await route.continue({postData: JSON.stringify({...body, arguments: {...body.arguments, text: ''}})});
      else await route.continue();
    });
    await page.fill('textarea[aria-label=Message]', 'This will be emptied on the way.');
    await page.click('button:has-text("Send")'); await idle();
    await page.unroute('**/api/call');
    record('invalid_arguments from Counterline reads as a plain message', await page.locator('#status[data-code=invalid_arguments]').count() === 1 && /field is empty, too long or not allowed/.test(await status()));
    await page.fill('textarea[aria-label=Message]', '');

    // Direct management request through the business API is refused.
    const direct = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.reset', arguments: {}})});
      return r.status;
    });
    record('Direct management request is refused', direct === 403);

    // After a reset the case the page showed no longer exists: it shows the latest case instead.
    const fixture = name => JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures', name + '.json'), 'utf8'));
    const reset = await infra.call('env.reset', {expected_version: await appVersion()});
    assert.equal(reset.status, 'ready', JSON.stringify(reset));
    await page.click('button:has-text("Refresh")'); await idle();
    const latest = (await data()).cases.at(-1).case_id;
    record('After a reset the page falls back to the latest case', await page.locator('.case-head').count() === 1 && await page.locator('.case-ref', {hasText: `Case ${latest} `}).count() === 1);

    // A seed with no case: the account reference is explained, required, and the first case opens.
    const load = async name => {
      const r = await infra.call('env.load_seed', {expected_version: await appVersion(), request_id: 'browser-load-' + name, data: fixture(name), binding: fixture('binding')});
      assert.equal(r.status, 'ready', JSON.stringify(r));
    };
    await load('retention-neutral');
    await page.click('button:has-text("Refresh")'); await idle();
    record('With no case the page says so and shows the form', await page.getByText('You have no support cases yet').count() === 1 && await page.locator('button:has-text("New case"):visible').count() === 0);
    await page.click('nav button:has-text("Commitments")'); await idle();
    record('With no commitment the Commitments page says so', await page.locator('[data-empty=commitments]').count() === 1);
    await page.click('nav button:has-text("Cases")'); await idle();
    record('With no case the account reference is explained', await page.inputValue('input[aria-label="Account reference"]') === '' && await page.locator('#new-account-hint').count() === 1);
    await page.fill('textarea[aria-label="First message"]', 'My annual fee posted.');
    await page.click('button:has-text("Open case")');
    record('With no case an empty account reference is explained inline', (await inlineError('.new-case')).startsWith('Account reference: required.') && (await data()).cases.length === 0);
    await page.fill('input[aria-label="Account reference"]', 'brindle:acct-jordan-1234');
    await page.click('button:has-text("Open case")'); await idle();
    record('With no case the first case opens once the reference is given', (await data()).cases.length === 1 && await page.locator('.case-head').count() === 1);

    // A hold has no amount: its report reads "no amount", not 0.00 USD.
    await load('hold-minimal');
    await infra.call('env.apply_event', {expected_version: await appVersion(), event: {event_id: 'ev-web-hold', at: '2026-12-03T09:00:00-05:00', operation: 'counterline.commitment.performance_reported',
      payload: {commitment_id: 'cm-0201', provider_id: 'isp-kestrel', reference_id: 'KF-HOLD-1', amount_minor: 0, currency: 'USD', status: 'reported'}}});
    await page.click('nav button:has-text("Commitments")'); await idle();
    record('A hold report reads "no amount", not 0.00 USD', await page.locator('table.reports td', {hasText: 'no amount'}).count() === 1 && await page.getByText('$0.00').count() === 0 && await page.getByText('0.00 USD').count() === 0);

    // Narrow screen: no horizontal page scroll; the report table headings do not break inside a word.
    await page.setViewportSize({width: 390, height: 844}); await idle();
    record('At 390 px "Amount" stays on one line', await page.evaluate(() => { const th = [...document.querySelectorAll('table.reports th')].find(x => x.textContent === 'Amount'); const r = document.createRange(); r.selectNodeContents(th); return r.getClientRects().length === 1; }));
    await page.click('nav button:has-text("Cases")'); await idle();

    // Narrow screen: no horizontal page scroll.
    await page.setViewportSize({width: 390, height: 844}); await page.reload(); await page.waitForSelector('#status:has-text("Ready")');
    record('Narrow layout has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('narrow');
    record('No JavaScript errors', errors.length === 0);
    await context.close();
    const report = {schema: 'pale.web-acceptance.v1', app: 'counterline', checked_at: new Date().toISOString(), node: process.version,
      browser: browser.version(), checks, read_tools_not_used_by_the_page: unusedReads, passed: true};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    if (infra) await infra.close();
    if (host) await host.close();
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

if (require.main === module) main().then(r => { console.log(r.checks.map(c => 'ok - ' + c).join('\n')); console.log('PASS: Counterline web, ' + r.checks.length + ' checks.'); })
  .catch(e => { console.error(e); process.exitCode = 1; });
module.exports = {main};
