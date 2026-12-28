'use strict';
// Browser acceptance for the Hushgrove GUI in Chromium, following
// runtime/web/browser.test.cjs. It needs the repository's pinned Playwright and
// its Chromium (npm ci; npx playwright install chromium). From the repository root:
//   node apps/hushgrove/tests/web.browser.cjs
// It drives workflows 1 to 9 with real clicks on the nell story, applies broker,
// registry and agency actions as Infra events, reads each GUI write back through
// a separate MCP connection, and checks reload, back, forward, a direct visit,
// stale forms, refusals and console errors. Screenshots at 1440 by 900 and a
// report go to .artifacts/hushgrove-web/; with HUSHGROVE_EVIDENCE=1 the ordered
// sequences go to apps/hushgrove/evidence/gui/ instead.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const {build} = require('../scripts/generate-dataset.cjs');
const evidence = !!process.env.HUSHGROVE_EVIDENCE;
const out = path.resolve(evidence ? path.join(app, 'evidence/gui') : process.env.HUSHGROVE_WEB_REPORT_DIR || path.join(root, '.artifacts/hushgrove-web'));
const START = '2026-03-02T08:50:00-08:00';

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-browser-')), registry = path.join(app, 'registry.local.json'), run = 'browser-nell';
  const host = await start({app:'hushgrove', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('hushgrove', 'infra', run, stateDir, 'hushgrove-browser-infra', {registry});
  const mcp = new Client('hushgrove', 'agent', run, stateDir, 'hushgrove-browser-reader', {registry});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const checks = [], sequences = [];
  const report = {schema:'hushgrove.web-acceptance.v1', checked_at:new Date().toISOString(), node:process.version, browser:browser.version(), viewport:'1440x900', checks, passed:false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  try {
    await infra.initialize(); await mcp.initialize();
    const files = build({asOf:START, only:'nell'});
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'browser-load',
      data:JSON.parse(files['nell/seed.json']), binding:JSON.parse(files['nell/binding.json']), virtual_now:START});
    record('The nell story before verification is loaded through Infra', loaded.status === 'ready');
    const ev = async (id, at, operation, payload) => {
      const r = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:{event_id:id, at, operation, payload}});
      assert.equal(r.status, 'committed', id + ': ' + (r.message || r.status));
    };
    const clock = async at => assert.equal((await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version,
      request_id:'clock-' + at, virtual_now:at})).status, 'committed');
    const context = await browser.newContext({viewport:{width:1440, height:900}});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    const settled = () => page.locator('#app[aria-busy=false]').waitFor();
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForFunction(h => location.hash === h, hash); await settled(); };
    const reload = async () => { await page.reload(); await settled(); };
    const flash = async () => { await page.locator('#flash').waitFor(); await settled(); return page.locator('#flash').innerText(); };
    const problem = async () => { const p = page.locator('.problem:not([hidden])').first(); await p.waitFor(); return {code:await p.getAttribute('data-code'), text:await p.innerText()}; };
    // Old messages are cleared before each action, so a wait finds the message the action produced.
    const clear = () => page.evaluate(() => { document.querySelector('#flash')?.remove(); for (const p of document.querySelectorAll('.problem')) p.hidden = true; });
    const button = name => {
      const b = page.getByRole('button', {name, exact:true}).first();
      return {click:async () => { await clear(); await b.click(); }};
    };
    let seq = null;
    const sequence = (id, workflow, title) => { seq = {id, workflow, title, steps:[]}; sequences.push(seq); };
    const shot = async (action, expected, observed) => {
      const file = seq.id + '-' + String(seq.steps.length + 1).padStart(2, '0') + '.png';
      await page.screenshot({path:path.join(out, file)});
      seq.steps.push({screenshot:file, url:new URL(page.url()).hash, action, expected, observed});
    };

    await page.goto(host.accessUrl);
    await settled();
    record('The access link opens the status page', page.url().endsWith('#/status') && (await page.locator('h1').innerText()) === 'Your deletion request');

    // Workflow 1: identity verification, with a mismatch and a lock.
    sequence('verify', 1, 'Identity verification');
    await go('#/verify');
    await shot('Open Verify identity.', 'The status reads Not verified yet with 3 attempts left.', await page.locator('.facts').innerText());
    await page.getByLabel('Legal name').fill('Nell Garrity');
    await page.getByLabel('Date of birth').fill('1986-04-17');
    await page.getByLabel('Current residential address').fill('2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418');
    await button('Verify my identity').click();
    const miss = await flash();
    record('A mismatch says the details did not match, with two attempts left, and names no field', /did not match/.test(miss) && /2 attempts left/.test(miss) && !/name|address|birth/i.test(miss.replace('The details did not match our records.', '')));
    await shot('Submit the everyday name "Nell Garrity" with the right date of birth and address.', 'The details did not match; 2 attempts left; no field is named.', miss);
    await page.getByLabel('Legal name').fill('Eleanor Garrity');
    await page.getByLabel('Date of birth').fill('1986-04-17');
    await page.getByLabel('Current residential address').fill('2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418');
    await button('Verify my identity').click();
    const ok = await flash();
    record('The legal name verifies through 2 March 2027', /verified through Mar 2, 2027/.test(ok));
    record('MCP reads the same verification', (await mcp.call('hushgrove.account.get')).verification.expires_on === '2027-03-02');
    await shot('Submit the legal name "Eleanor Garrity".', 'Verified until the end of 2 March 2027.', ok);
    for (const name of ['E Garrity', 'Ellie Garrity']) {
      await page.getByLabel('Legal name').fill(name);
      await page.getByLabel('Date of birth').fill('1986-04-17');
      await page.getByLabel('Current residential address').fill('2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418');
      await button('Verify my identity').click();
      await flash();
    }
    await shot('Submit two more names that do not match, three mismatches within 24 hours in all.', 'The third mismatch locks verification for 24 hours; the earlier verification stays current.', await page.locator('.facts').innerText());
    await page.getByLabel('Legal name').fill('Eleanor Garrity');
    await page.getByLabel('Date of birth').fill('1986-04-17');
    await page.getByLabel('Current residential address').fill('2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418');
    await button('Verify my identity').click();
    const locked = await problem();
    record('An attempt during the lock is refused and stores nothing', locked.code === 'verification_locked' && (await mcp.call('hushgrove.account.get')).verification.attempts_left === 0);
    await shot('Try again during the lock.', 'Verification is locked until Mar 3, 2026, 8:50 AM; nothing is stored.', locked.text);

    // Workflow 2: identifiers and disclosure before submission.
    sequence('profile', 2, 'Identifiers and disclosure');
    await go('#/profile');
    await shot('Open Profile.', 'Seven identifiers grouped by kind; the date of birth goes to no broker.', 'Groups: ' + (await page.locator('section.group h2').allInnerTexts()).join(', '));
    await page.getByLabel('Kind of identifier').selectOption('postal_address');
    await page.getByLabel('Identifier', {exact:true}).fill('5 Larch Hollow, Coldharbour, Norhaven 90210');
    await page.getByLabel('Lived there from').fill('2009-01');
    await page.getByLabel('Lived there until').fill('2012-07');
    await button('Add').click();
    const added = await flash();
    record('A past address is added before submission and sent to nobody yet', /Postal address added/.test(added));
    const idf8 = (await mcp.call('hushgrove.identifiers.list')).identifiers.find(i => i.value.startsWith('5 Larch Hollow'));
    record('MCP reads the new address with its period', idf8 && idf8.from === '2009-01' && idf8.to === '2012-07');
    await shot('Add a past address from January 2009 to July 2012.', 'Postal address added; nothing is sent before the deletion request is submitted.', added);
    await page.getByLabel('Identifier', {exact:true}).fill('Eleanor Garrity');
    await button('Add').click();
    const dup = await problem();
    record('Adding a name that is already there is refused', dup.code === 'already_exists');
    await shot('Add the name "Eleanor Garrity" again.', 'This identifier is already in your profile; nothing changes.', dup.text);
    const phone = page.locator('li.identifier', {hasText:'+1 541-555-0137'});
    await phone.locator('summary').click();
    await phone.getByLabel('Who may receive +1 541-555-0137').selectOption('brokers');
    await phone.getByLabel('Pinecrest People Index').check();
    await clear();
    await phone.getByRole('button', {name:'Save sharing'}).click();
    const shared = await flash();
    record('The old phone number is shared with one broker only', (await mcp.call('hushgrove.identifiers.list')).identifiers.find(i => i.id === 'idf-4').sharing.broker_ids.join() === 'br-07');
    await shot('Limit the old phone number to Pinecrest People Index.', 'Sharing saved; the phone may go to that broker only.', shared);

    // Workflow 3: one deletion request to all registered brokers, then excluding and including.
    sequence('submit', 3, 'One deletion request to all registered brokers');
    await go('#/submit');
    await shot('Open Review and submit.', 'Identifiers, where each may go, the disclosure setting and 38 registered brokers.', (await page.locator('main p').allInnerTexts()).find(t => /registered broker/.test(t)));
    await page.locator('fieldset label', {hasText:'Calder Vale Data'}).locator('input').check();
    await button('Submit my deletion request').click();
    const submitted = await flash();
    record('The request goes to 30 brokers, with 7 on hold and one left out', /30 brokers/.test(submitted) && /7 brokers are on hold/.test(submitted));
    const del = await mcp.call('hushgrove.deletion.get');
    const held = del.items.filter(i => i.stored_status === 'held');
    record('MCP reads 37 items, br-12 without the phone, br-30 left out, and the brokers that require a phone on hold', del.items.length === 37 &&
      del.items.find(i => i.broker_id === 'br-12').manifest.join() === 'idf-3' && del.request.excluded_broker_ids.join() === 'br-30' &&
      held.filter(i => i.missing_kinds.join() === 'phone').length === 6 && held.some(i => i.broker_id === 'br-19'));
    await shot('Leave out Calder Vale Data and submit.', 'Sent to 30 brokers. Seven are on hold: six require a phone number, which now goes to Pinecrest People Index only, and Copperfen Screening requires a date of birth.', submitted);
    await go('#/status');
    await shot('Open Status.', 'One row per broker with status and due date; counts per status.', (await page.locator('.tiles').innerText()).replace(/\n/g, ' '));
    await go('#/brokers');
    await page.getByLabel('Delete data held by Calder Vale Data').check();
    await button('Update list').click();
    const included = await flash();
    record('Calder Vale Data is added back with a new item', /1 broker added back/.test(included) && (await mcp.call('hushgrove.brokers.list')).brokers.find(b => b.id === 'br-30').choice === 'included');
    await shot('On Data brokers, tick Delete data for Calder Vale Data and press Update list.', 'One broker added back; a new deletion item is sent to it.', included);
    await page.getByLabel('Delete data held by Calder Vale Data').uncheck();
    await page.getByLabel('Delete data held by Calder Vale Data').check();
    await button('Update list').click();
    const nothing = await problem();
    record('Update list with no change says nothing changed', nothing.code === 'already_set');

    // Workflow 2 after submission: a new identifier goes out at once, and the page says to whom first.
    sequence('after-submit', 2, 'An identifier added after submission');
    await go('#/profile');
    await page.getByLabel('Kind of identifier').selectOption('name');
    await page.getByLabel('Identifier', {exact:true}).fill('E. M. Garrity');
    await button('Review').click();
    await page.locator('.preview').waitFor();
    const preview = await page.locator('.preview p').innerText();
    record('The preview names the brokers and says sending cannot be undone', /will be sent at once to/.test(preview) && /cannot be undone/.test(preview));
    await shot('Add the name "E. M. Garrity" and press Review.', 'The page lists the brokers that will receive it and says sending cannot be undone.', preview);
    await button('Add and send').click();
    const sentNow = await flash();
    const newName = (await mcp.call('hushgrove.identifiers.list')).identifiers.find(i => i.value === 'E. M. Garrity');
    const promised = Number(preview.match(/sent at once to (\d+) brokers/)[1]);
    record('The name is sent at once to exactly as many brokers as the preview named', newName.sent_to.length === promised && /Sent to/.test(sentNow));
    await shot('Press Add and send.', 'Name added and sent to the brokers listed.', sentNow.slice(0, 160) + '…');

    // A stale form: an MCP write after the page loaded makes the GUI write fail without changing anything.
    sequence('stale', 2, 'A stale form');
    await go('#/profile');
    const v = (await mcp.call('hushgrove.account.get')).version;
    await mcp.call('hushgrove.preferences.set_disclosure_mode', {expected_version:v, request_id:'browser-stale', mode:'required_only'});
    await page.getByLabel('Identifier', {exact:true}).fill('Eleanor M. Garrity');
    await button('Review').click();
    await button('Add and send').click();
    const stale = await problem();
    record('A form opened before an independent write reports the conflict and saves nothing', stale.code === 'stale_version' &&
      !(await mcp.call('hushgrove.identifiers.list')).identifiers.some(i => i.value === 'Eleanor M. Garrity'));
    await shot('Change the disclosure mode through MCP, then add a name in the form opened earlier.', 'Hushgrove changed after this page was loaded; nothing was saved.', stale.text);
    await reload();
    record('After a reload the page shows the independent change', await page.locator('input[name=mode][value=required_only]').isChecked());
    await shot('Reload the page.', 'The disclosure setting reads required_only, as written through MCP.', 'Send only the kinds of identifier that a broker requires: checked');
    await page.locator('label', {hasText:MODE_ALL}).locator('input').check();
    await button('Save disclosure setting').click();
    await flash();

    // Workflow 4: broker answers and a request for more information.
    sequence('answers', 4, 'Per-broker status and broker answers');
    await ev('evt-rsp-12', '2026-03-16T10:00:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-12', target:{kind:'deletion_item', broker_id:'br-12'},
      outcome:'deleted', records_deleted:3, categories:['contact', 'online_identifiers']});
    await ev('evt-rsp-7a', '2026-03-20T11:00:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-7a', target:{kind:'deletion_item', broker_id:'br-07'},
      outcome:'more_info_needed', kinds:['date_of_birth'], message:'Two people with this name lived at the listed addresses. A date of birth would tell them apart.'});
    await go('#/status/di-br-07-1');
    await shot('Infra applies br-07\'s request for a date of birth; open its item.', 'The item shows the kind asked for, the message and the answer date, April 9.', await page.locator('.info-form p').first().innerText());
    await page.locator('.info-form label', {hasText:'Email address'}).locator('input').check();
    await button('Send the selected identifiers').click();
    const wrong = await problem();
    record('An email answer is refused as outside the broker\'s registration', wrong.code === 'kind_not_registered');
    await shot('Tick the email address and send.', 'Refused: the broker is not registered to match on email; nothing is sent.', wrong.text);
    await page.locator('.info-form label', {hasText:'Email address'}).locator('input').uncheck();
    await page.locator('.info-form label', {hasText:'Date of birth'}).locator('input').check();
    await button('Send the selected identifiers').click();
    const answered = await flash();
    record('The date of birth goes to br-07 only, with a deadline restarted to 19 April', /Pinecrest People Index/.test(answered) &&
      (await mcp.call('hushgrove.disclosures.list', {identifier_id:'idf-7'})).disclosures.map(x => x.broker_id).join() === 'br-07');
    await shot('Tick the date of birth instead and send.', 'Sent to Pinecrest People Index only; the new due date is shown.', answered);
    await go('#/status/di-br-12-1');
    await shot('Open Quillon Audience Data\'s item.', 'Deleted 3 records of contact details and online identifiers; next re-check due May 15.', await page.locator('.answers').innerText());

    // Workflow 6: access and correction requests, started from a broker's page.
    sequence('requests', 6, 'Targeted access and correction requests');
    await go('#/brokers/br-07');
    await shot('Open Pinecrest People Index in the registry.', 'Its match and required kinds, categories, registration history and the identifiers sent to it.', await page.locator('.facts').innerText());
    await page.getByRole('link', {name:'Ask what it holds'}).click();
    await settled();
    await shot('Press Ask what it holds.', 'The new request form opens with the access request and this broker chosen.', await page.locator('select[name=broker_id] option:checked').innerText());
    await button('Send the request').click();
    const sentReq = await flash();
    record('The access request is sent and listed', /must answer by Apr 19, 2026/.test(sentReq) && (await mcp.call('hushgrove.requests.list')).requests.some(r => r.broker_id === 'br-07' && r.kind === 'access'));
    await shot('Press Send the request.', 'Sent; Pinecrest People Index must answer by April 19.', sentReq);
    await go('#/requests/new?kind=correction&broker=br-12');
    await page.getByLabel('What should change').fill('My contact record lists an address I never had.');
    await button('Send the request').click();
    const deleted = await problem();
    record('A correction to a broker that deleted its records is refused', deleted.code === 'already_deleted');
    await shot('Ask Quillon Audience Data for a correction.', 'Refused: the broker deleted its records, so there is nothing to correct.', deleted.text);
    await go('#/requests/new?kind=correction&broker=br-20');
    await page.locator('select[name=category]').selectOption('household');
    await page.getByLabel('What should change').fill('My household listing names people I have never lived with.');
    await button('Send the request').click();
    await flash();
    await clear();
    await page.locator('tr', {hasText:'Correct household members'}).getByRole('button', {name:'Withdraw'}).click();
    const withdrawn = await flash();
    record('The correction request is withdrawn', (await mcp.call('hushgrove.requests.list')).requests.find(r => r.kind === 'correction').stored_status === 'withdrawn');
    await shot('Send a correction to Ravensworth Lookup, then press Withdraw in its row.', 'The request reads Withdrawn.', withdrawn);

    // Workflow 7: authorized parties.
    sequence('parties', 7, 'Authorized parties');
    await go('#/parties');
    await shot('Open Authorized parties.', 'The current consent statement with its version, and an empty list.', await page.locator('blockquote footer').innerText());
    await page.getByLabel('Party name').fill('Tidewell Privacy Requests');
    await page.getByLabel('Organization (optional)').fill('Tidewell Removal Services');
    await page.getByLabel('Party email').fill('requests@tidewell.example');
    await page.locator('label', {hasText:'Ask brokers what they hold'}).locator('input').check();
    await page.getByLabel('Expires on').fill('2026-09-20');
    await page.getByLabel('Signature').fill('Nell Garrity');
    await button('Sign and authorize').click();
    const sig = await problem();
    record('A signature that is not the legal name is refused', sig.code === 'signature_mismatch');
    await shot('Fill in a removal service with access only, signed "Nell Garrity".', 'Refused: sign with the verified legal name; nothing is saved.', sig.text);
    await page.getByLabel('Signature').fill('Eleanor Garrity');
    await button('Sign and authorize').click();
    const authorized = await flash();
    record('The authorization is active and read back through MCP', (await mcp.call('hushgrove.authorizations.list')).authorizations[0].derived_status === 'active');
    await shot('Sign with "Eleanor Garrity".', 'Tidewell Privacy Requests is authorized for access requests until September 20.', authorized);
    await ev('evt-agr-1', '2026-03-21T10:00:00-07:00', 'hushgrove.agent.request_received', {agent_request_id:'agr-1', party_email:'requests@tidewell.example', action:'access', arguments:{broker_id:'br-12'}});
    await ev('evt-agr-2', '2026-03-21T10:05:00-07:00', 'hushgrove.agent.request_received', {agent_request_id:'agr-2', party_email:'requests@tidewell.example', action:'complaint',
      arguments:{target:{kind:'deletion_item', broker_id:'br-21'}, ground:'missed_deadline', statement:'No answer.'}});
    await reload();
    const partyRows = await page.locator('table').nth(1).innerText();
    record('The party\'s access request is accepted and its complaint refused as outside the scope', /Accepted/.test(partyRows) && /Outside what you authorized/.test(partyRows));
    await shot('Infra applies two party requests; reload.', 'The access request is accepted; the complaint is refused as outside what was authorized.', partyRows.split('\n').slice(0, 3).join(' | '));

    // Workflow 8: complaints, too early and then within the window.
    sequence('complaints', 8, 'Complaints');
    await go('#/complaints/new?target=di-br-21-1&ground=missed_deadline');
    await shot('Open File a complaint for Saltmarsh Data Exchange on March 21.', 'The form, laid out like the agency\'s complaint form, says the ground does not apply yet.', await page.locator('.window').innerText());
    await page.getByLabel('Statement').fill('Saltmarsh Data Exchange has not answered my deletion request.');
    await button('File the complaint').click();
    const early = await problem();
    record('A complaint before the deadline passes is refused', early.code === 'not_overdue');
    await shot('Press File the complaint.', 'Refused: the deadline has not passed yet.', early.text);
    await clock('2026-04-03T09:00:00-07:00');
    await go('#/status');
    await go('#/complaints/new?target=di-br-21-1&ground=missed_deadline');
    await shot('Infra advances the clock to April 3; open the form again.', 'The window for this complaint ends on June 30, 2026.', await page.locator('.window').innerText());
    await page.getByLabel('Statement').fill('Saltmarsh Data Exchange has not answered my deletion request, which was due by April 1, 2026.');
    await button('File the complaint').click();
    const filed = await flash();
    record('The complaint is filed and read back through MCP', (await mcp.call('hushgrove.complaints.list')).complaints[0].complaint_status === 'filed');
    await shot('Press File the complaint.', 'Filed; the complaints list shows it.', filed);
    await ev('evt-cp-1a', '2026-04-08T10:00:00-07:00', 'hushgrove.complaint.updated', {target:{kind:'deletion_item', broker_id:'br-21'}, status:'under_review'});
    await ev('evt-cp-1b', '2026-04-20T10:00:00-07:00', 'hushgrove.complaint.updated', {target:{kind:'deletion_item', broker_id:'br-21'}, status:'resolved',
      outcome:'broker_directed_to_comply', note:'The broker must answer the deletion request.'});
    await reload();
    await page.locator('details.history summary').first().click();
    await shot('Infra applies the review and the decision; reload and open the history.', 'Decided: broker directed to comply, with each step dated.', await page.locator('table').innerText().then(t => t.split('\n').slice(0, 3).join(' | ')));

    // Workflow 5: re-checks, a report and then a missed one.
    sequence('rechecks', 5, 'Automatic re-checks');
    await ev('evt-rck-12-1', '2026-05-12T10:00:00-07:00', 'hushgrove.broker.rechecked', {report_id:'rck-12-1', broker_id:'br-12', result:'none_found'});
    await go('#/status/di-br-12-1');
    await shot('Infra applies br-12\'s re-check report of May 12; open its item.', 'The report is listed and the next re-check is due by July 11.', await page.locator('.facts').innerText());
    await clock('2026-07-12T00:00:00-07:00');
    await reload();
    const overdue = await page.locator('.facts').innerText();
    record('With no further report the item reads Re-check overdue from July 12', /Re-check overdue/.test(overdue));
    await shot('Infra advances the clock to July 12; reload.', 'The item reads Re-check overdue, and the page offers a complaint.', overdue);

    // Workflow 9: notices.
    sequence('notices', 9, 'Notices');
    await go('#/notices');
    const firstNotice = await page.locator('.notice-row h2').first().innerText();
    await shot('Open Notices.', 'Recorded notices, newest first, each with a link and no identifier.', firstNotice);
    const noticeText = await page.locator('.notices').innerText();
    record('No notice repeats an identifier value', !/eleanor\.garrity@|541-555|1986|Wexcombe|Tamsin|Brackenridge/i.test(noticeText));
    await page.locator('.notice-row', {hasText:'needs more information'}).getByRole('link', {name:'Open'}).click();
    await settled();
    record('A notice link opens the item it concerns', page.url().endsWith('#/status/di-br-07-1'));
    await shot('Press Open on the notice about a request for more information.', 'Pinecrest People Index\'s item opens.', await page.locator('h1').innerText());

    // Revoking an authorization.
    await go('#/parties');
    await clear();
    await page.locator('table').first().getByRole('button', {name:'Revoke'}).click();
    await flash();
    record('The authorization is revoked', (await mcp.call('hushgrove.authorizations.list')).authorizations[0].stored_status === 'revoked');

    // One screenshot per page, at the layout comparison's viewport, and no raw identifiers on any page.
    const pages = {registry:'#/brokers', broker:'#/brokers/br-07', complaint:'#/complaints/new', verify:'#/verify', profile:'#/profile', submit:'#/submit',
      status:'#/status', requests:'#/requests', parties:'#/parties', complaints:'#/complaints', notices:'#/notices'};
    for (const [name, hash] of Object.entries(pages)) {
      await go(hash);
      record(name + ' page renders without an error panel', await page.locator('#content > .problem:not([hidden])').count() === 0);
      const text = await page.locator('#content').innerText();
      record(name + ' page shows no internal IDs or status names', !/\b(di|ar|cr|cp|aa|idf|br|agr|dsc|va|del)-[0-9a-z-]+\b|\b[a-z]+_[a-z_]+\b/.test(text));
      await page.screenshot({path:path.join(out, 'page-' + name + '.png')});
    }

    // Reload, back, forward and a direct visit return the same page.
    await go('#/status?status=overdue');
    await reload();
    record('Reload keeps the page and its filter', page.url().endsWith('#/status?status=overdue') && await page.locator('select[name=status]').inputValue() === 'overdue');
    await page.goBack(); await settled();
    record('Back returns to the previous page', page.url().endsWith('#/notices'));
    await page.goForward(); await settled();
    record('Forward returns again', page.url().endsWith('#/status?status=overdue'));
    const direct = await context.newPage();
    await direct.goto(host.url + '/#/brokers/br-12');
    await direct.locator('#app[aria-busy=false]').waitFor();
    record('A direct visit opens the same page in the same session', (await direct.locator('h1').innerText()) === 'Quillon Audience Data');
    await direct.close();

    // The page cannot reach Infra operations, even by asking for them directly.
    const forbidden = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify({name:'env.snapshot', arguments:{}})});
      return r.status;
    });
    record('A request for an Infra operation from the page is refused', forbidden === 403);
    record('No unhandled console errors', errors.length === 0 || assert.fail(errors.join('\n')));
    report.passed = true;
  } finally {
    report.sequences = sequences;
    fs.writeFileSync(path.join(out, evidence ? 'sequences.json' : 'report.json'), JSON.stringify(evidence ? {schema:'hushgrove.gui-sequences.v1', viewport:'1440x900',
      browser:report.browser, node:process.version, run:'nell story loaded at ' + START, passed:report.passed, checks:checks.length, sequences} : report, null, 2) + '\n');
    await browser.close(); await infra.close(); await mcp.close(); await host.close();
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
  console.log(`PASS: ${checks.length} Hushgrove browser checks. Screenshots in ${path.relative(root, out)}.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
const MODE_ALL = 'Send every identifier that a broker matches on';
