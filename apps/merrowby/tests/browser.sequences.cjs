'use strict';
// Ordered browser sequences for the review evidence (docs/submission-evidence.md, section 1).
// Each frame is one step in Chromium at 1440 by 900: the address, the action, the expected
// result, what the page showed, and what a separate Agent MCP client and an Infra snapshot
// read back from the same run. Agency, carrier and office actions are the proposal's example
// events from tests/support.cjs, applied through an Infra client the page never sees.
// From apps/merrowby, with the repository's pinned Playwright and its Chromium:
//   node tests/browser.sequences.cjs
// It rewrites evidence/gui/<sequence>-NN.png, evidence/gui/sequences.json and one screenshot
// per layout pair in evidence/gui/pages/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const {EVENTS, AP2_TOTAL} = require('./support.cjs');
const media = require('../scripts/media.cjs');
const portraits = require('../scripts/portraits.cjs');
const manifest = require(path.join(app, 'app.json'));
const evidence = path.join(app, 'evidence/gui'), pages = path.join(evidence, 'pages');
const registry = path.join(app, 'registry.local.json');
const DESKTOP = {width:1440, height:900};
// The same test as tests/web.browser.cjs: no record identifiers, status names or ISO dates on the page.
const RAW = /\b(?:doc|ap|apt|sl|of|rp|pay|card|sh|cr)-e?\d+\b|\b[a-z]+_[a-z0-9_]+\b|\b\d{4}-\d{2}-\d{2}\b/;
const visibleText = text => text.replace(/\S+\.(?:jpe?g|pdf)\b/gi, '');
const pageErrors = [];

async function openRun(browser, id) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-sequence-')), run = 'gui-' + id;
  const host = await start({app:'merrowby', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('merrowby', 'infra', run, stateDir, 'sequence-infra', {registry});
  const agent = new Client('merrowby', 'agent', run, stateDir, 'sequence-reader', {registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport:DESKTOP});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => pageErrors.push(id + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(id + ': ' + m.text()); });
  const redraw = async action => {
    await page.evaluate(() => { const n = document.querySelector('#content')?.firstElementChild; if (n) n.dataset.stale = '1'; });
    await action();
    await page.waitForFunction(() => { const n = document.querySelector('#content')?.firstElementChild;
      return n && !n.dataset.stale && document.querySelector('#app').getAttribute('aria-busy') === 'false'; });
  };
  let n = 0;
  const r = {id, run, host, infra, agent, page, redraw, dialog:page.locator('dialog[open]'),
    go:hash => redraw(() => page.evaluate(h => { if (location.hash === h) location.reload(); else location.hash = h; }, hash)),
    button:(name, scope = page) => scope.getByRole('button', {name, exact:true}).first(),
    link:(name, scope = page) => scope.getByRole('link', {name, exact:true}).first(),
    get:(name, args = {}) => agent.call(name, args),
    app2:async () => (await agent.call('merrowby.application.get', {id:'ap-2'})).application,
    doc:async docId => (await agent.call('merrowby.documents.list')).documents.find(d => d.id === docId),
    event:async e => { const {version} = await infra.call('env.snapshot'); const x = await infra.call('env.apply_event', {expected_version:version, event:e}); assert.equal(x.status, 'committed', e.event_id); },
    // Setup steps that the sequence is not about go through the same Agent tools the page uses.
    write:async (name, args) => { const {version} = await agent.call('merrowby.account.get'); const x = await agent.call(name, {...args, expected_version:version, request_id:id + '-setup-' + (++n)}); assert.equal(x.status, 'committed', name + ' ' + JSON.stringify(x)); return x; },
    close:async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive:true, force:true}); }};
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy=false]').waitFor();
  return r;
}

// What the page showed: its title, the message, the lines of the part the step is about,
// an error and an open dialog.
async function shown(r, focus, limit) {
  const raw = await r.page.evaluate(selector => {
    const text = node => node ? node.innerText : '';
    return {title:text(document.querySelector('h1')), message:text(document.querySelector('.status-area')).trim(), focus:text(document.querySelector(selector)),
      error:[...document.querySelectorAll('#content .form-error')].map(text).join(' ').trim(), content:text(document.querySelector('#content')),
      dialog:text(document.querySelector('dialog[open]'))};
  }, focus);
  const lines = s => s.split('\n').map(l => l.replace(/\t+/g, ' | ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = ['Page: ' + raw.title];
  if (raw.message) out.push('Message: ' + lines(raw.message).join(' '));
  if (raw.error) out.push('Error: ' + lines(raw.error).join(' '));
  out.push(...lines(raw.focus).slice(0, limit));
  if (raw.dialog) out.push('Dialog: ' + lines(raw.dialog).slice(0, 14).join(' / '));
  return {lines:out, visible:visibleText(raw.content + '\n' + raw.dialog)};
}
async function frame(r, seq, {action, expected, focus = '#content', limit = 8, scroll = null, mcp}) {
  await r.page.locator('#app[aria-busy=false]').waitFor();
  if (scroll) await r.page.locator(scroll).first().evaluate(n => n.scrollIntoView({block:'center'}));
  const name = seq.id + '-' + String(seq.frames.length + 1).padStart(2, '0');
  const page = await shown(r, focus, limit);
  const leaked = page.visible.match(RAW);
  assert.equal(leaked, null, name + ' shows the raw value ' + (leaked && leaked[0]));
  const snapshot = await r.infra.call('env.snapshot');
  const account = await r.get('merrowby.account.get');
  await r.page.screenshot({path:path.join(evidence, name + '.png')});
  seq.frames.push({frame:name, file:name + '.png', route:await r.page.evaluate(() => location.hash), action, expected, observed:page.lines,
    mcp:await mcp(snapshot.snapshot.data), version:'epoch ' + snapshot.version.epoch + ', revision ' + snapshot.version.revision, clock:account.now});
}
function sequence(id, title, workflow, about) {
  return {id, title, workflow, about, run:'gui-' + id, dataset:'fixtures/minimal.json', account:'Ada Linden (merrowby-ada), America/Chicago',
    clock_at_start:require('../fixtures/clock.json').initial_time, viewport:DESKTOP.width + 'x' + DESKTOP.height, frames:[]};
}
const money = cents => '$' + (cents / 100).toFixed(2);
const docLine = d => d.id + ' ' + d.kind + ' ending ' + d.number_last4 + ': ' + d.document_status + ', ' + d.validity + (d.in_hand ? ', in hand' : ', not in hand');
const appLine = a => a.id + ' ' + a.application_status + ', ' + a.product + ', ' + a.service + ', ' + a.return_delivery;
const DECLARED = {passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true};
const QUESTIONS = ['Is your most recent passport in your possession?', 'Is it undamaged, apart from normal wear?', 'Do you live in the United States?'];
const submitAp2 = r => r.write('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:AP2_TOTAL, acknowledge_cancellation:true});

// 1. Records and rules.
async function recordsSequence(browser) {
  const seq = sequence('records', 'Read the passports on file and the rules for books and cards', 1,
    'Home, My documents and Book or card pages: the applicant\'s passports with their validity, and the rules a card follows.');
  const r = await openRun(browser, seq.id);
  try {
    await frame(r, seq, {action:'Open the access link the Host printed.',
      expected:'The passport home page opens with the agency banner, the main navigation, the task cards, and the applicant\'s two books with their validity.',
      focus:'#section-passports', limit:6,
      mcp:async () => (await r.get('merrowby.documents.list')).documents.map(d => 'Agent merrowby.documents.list: ' + docLine(d))});
    await r.redraw(() => r.page.locator('.main-nav').getByRole('link', {name:'My passports'}).click());
    await frame(r, seq, {action:'Click "My passports" in the main navigation.',
      expected:'Each book shows the last four digits of its number, the printed name, its dates, status and validity, whether it is in hand and what travel it covers, with a link to report it.',
      focus:'#section-books', limit:14,
      mcp:async () => (await r.get('merrowby.documents.list')).documents.map(d => 'Agent merrowby.documents.list: ' + docLine(d) + ', valid for ' + d.valid_for.join(' ') +
        ', renewable online until ' + d.renewable_online_until)});
    await r.redraw(() => r.page.locator('.side-nav').getByRole('link', {name:'Book or card'}).click());
    await frame(r, seq, {action:'Click "Book or card" under "In this section".',
      expected:'The comparison table comes from the rules: a book is $130.00 and a card $30.00, and a card covers land and sea crossings to four regions and is never valid for international flights.',
      focus:'#section-compare', limit:12,
      mcp:async () => { const x = (await r.get('merrowby.rules.get')).rules;
        return ['Agent merrowby.rules.get: fees_cents book ' + x.fees_cents.book + ', card ' + x.fees_cents.card + '; card_regions ' + x.card_regions.join(', ') + '; validity_years ' + x.validity_years]; }});
  } finally { await r.close(); }
  return seq;
}

// 2. Eligibility and fees, with a departure too soon.
async function eligibilitySequence(browser) {
  const seq = sequence('eligibility', 'Check eligibility and the fee, then with a departure too soon', 2,
    'Fees and eligibility page. The calculator calls merrowby.eligibility.check with the answers, which stay in the address.');
  const r = await openRun(browser, seq.id);
  const args = departure => ({product:'both', service:'routine', return_delivery:'standard', declarations:DECLARED, departure_on:departure, visa_needed:false});
  try {
    await r.go('#/fees');
    await frame(r, seq, {action:'Open "Fees and eligibility" from the "Renew online" section.',
      expected:'The fee table, then the check with no answer chosen.', focus:'#section-fees', limit:8,
      mcp:async () => { const f = (await r.get('merrowby.rules.get')).rules.fees_cents; return ['Agent merrowby.rules.get: fees_cents ' + JSON.stringify(f)]; }});
    await r.page.getByLabel('Passport book and card').check();
    for (const q of QUESTIONS) await r.page.getByRole('group', {name:q}).getByLabel('Yes').check();
    await r.page.locator('#section-check .actions').scrollIntoViewIfNeeded();
    await frame(r, seq, {action:'Choose "Passport book and card", answer "Yes" to the three questions and keep "No" for travel.',
      expected:'The answers are chosen on the page; nothing is sent until the button is pressed.', focus:'#section-check', limit:4,
      mcp:async () => ['No call yet; the form holds the answers in the page only.']});
    await r.redraw(() => r.button('Check eligibility and fee').click());
    await frame(r, seq, {action:'Click "Check eligibility and fee".',
      expected:'Eligible. The fee lines total $160.00, the decision is estimated by April 14, 2027 and delivery by April 28, 2027, and submitting would cancel the book ending in 5310.',
      focus:'#section-result', limit:16,
      mcp:async () => { const c = await r.get('merrowby.eligibility.check', args(null));
        return ['Agent merrowby.eligibility.check: eligible ' + c.eligible + ', total_cents ' + c.total_cents + ', decision ' + c.estimated_decision_on + ', cancels ' + c.cancels_document_ids.join(', ')]; }});
    await r.page.getByRole('group', {name:'Do you have international travel planned?'}).getByLabel('Yes').check();
    await r.page.getByLabel('Date of your next international departure').fill('2027-04-05');
    await r.redraw(() => r.button('Check eligibility and fee').click());
    await frame(r, seq, {action:'Answer "Yes" to travel, enter a departure on April 5, 2027 and check again.',
      expected:'Not eligible: the trip is too soon, and a renewal submitted today needs a departure on or after April 14, 2027. An urgent appointment can be booked from March 22, 2027.',
      focus:'#section-result', limit:8,
      mcp:async () => { const c = await r.get('merrowby.eligibility.check', args('2027-04-05'));
        return ['Agent merrowby.eligibility.check: eligible ' + c.eligible + ', failed ' + c.failed.map(f => f.code).join(', ') + ', urgent_bookable_from ' + c.urgent_bookable_from]; }});
  } finally { await r.close(); }
  return seq;
}

// 3. Online renewal: continue the draft, change it, add a photo, submit.
async function renewalSequence(browser) {
  const seq = sequence('renewal', 'Continue the draft, change the service, add a photo and submit', 3,
    'Renew online and the six renewal steps for draft AP-2, ending with the submission and its payment.');
  const r = await openRun(browser, seq.id);
  const photo = portraits.forApplicant('fixture', true).bytes;
  try {
    await r.go('#/renew');
    await frame(r, seq, {action:'Open "Renew online".', expected:'The conditions for online renewal, the warning that submitting cancels the current passport, and the draft in progress with Continue and Discard.',
      focus:'#section-yours', limit:12, mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.redraw(() => r.link('Continue your renewal').click());
    await r.page.getByLabel('Routine service').check();
    await r.page.getByLabel('Standard return delivery').check();
    await frame(r, seq, {action:'Click "Continue your renewal", then choose routine service and standard return delivery.',
      expected:'Step 1 of 6 with the steps listed on the left. Nothing is saved until "Save and continue".', focus:'form', limit:12,
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.redraw(() => r.button('Save and continue').click());
    await frame(r, seq, {action:'Click "Save and continue".', expected:'The choices are saved to the draft and step 2, name and address, opens with the address on file.',
      focus:'form', limit:6, mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + appLine(a) + ', saved_at ' + a.saved_at]; }});
    await r.redraw(() => r.button('Save and continue').click());
    await r.redraw(() => r.button('Save and continue').click());
    await r.page.locator('input[type=file]').setInputFiles({name:'ada-renewal.jpg', mimeType:'image/jpeg', buffer:photo});
    await frame(r, seq, {action:'Keep the name, address and travel answers, then choose a new JPEG photo on step 4.',
      expected:'The photo on file is listed with its name, size and SHA-256, and the chosen picture is previewed from the browser\'s own copy.', focus:'#content .page-body', limit:12,
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: photo ' + a.photo.filename + ' (' + a.photo.size + ' bytes)']; }});
    await r.redraw(() => r.button('Upload photo').click());
    await frame(r, seq, {action:'Click "Upload photo".', expected:'The photo is stored and the page shows its file name, size and SHA-256, which no tool returns as bytes.',
      focus:'.summary', limit:8, mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: photo ' + a.photo.filename + ', ' + a.photo.size + ' bytes, sha256 ' + a.photo.sha256]; }});
    await r.redraw(() => r.link('Continue').click());
    await r.redraw(() => r.link('Continue').click());
    await frame(r, seq, {action:'Click "Continue" twice: step 5 needs no name change document, so step 6 opens.',
      expected:'The review lists every answer with a Change link, and the eligibility check passes.', focus:'#section-answers', limit:12,
      mcp:async () => { const c = await r.get('merrowby.eligibility.check', {product:'both', service:'routine', return_delivery:'standard', declarations:DECLARED, departure_on:null, visa_needed:false});
        return ['Agent merrowby.eligibility.check with the draft\'s answers: eligible ' + c.eligible + ', total_cents ' + c.total_cents]; }});
    await r.page.getByLabel('I understand that submitting this application cancels').check();
    await frame(r, seq, {action:'Scroll to "Confirm and pay" and check the box confirming that the book ending in 5310 will be cancelled.',
      expected:'The fee table totals $160.00, the warning names the passport that submitting cancels, the expired card is unavailable and the amount to authorize is the total shown.',
      focus:'#section-submit', limit:14, scroll:'#section-submit .ack',
      mcp:async () => [ 'Agent merrowby.application.get ap-2: ' + appLine(await r.app2()), 'Agent merrowby.documents.list: ' + docLine(await r.doc('doc-1'))]});
    await r.redraw(() => r.button('Submit and pay').click());
    await frame(r, seq, {action:'Click "Submit and pay".', expected:'The application is submitted and its status page opens with the charge and the cancellation in the message.',
      focus:'#section-status', limit:10,
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + appLine(a) + ', paid_cents ' + a.paid_cents + ' by ' + a.payments[0].card_id,
        'Agent merrowby.documents.list: ' + docLine(await r.doc('doc-1'))]; }});
  } finally { await r.close(); }
  return seq;
}

// 3. Online renewal: discard the draft and start a new one.
async function startSequence(browser) {
  const seq = sequence('start', 'Discard the draft and start a new renewal', 3, 'Renew online page: the draft is discarded after a confirmation, and a renewal of the book alone is started.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/renew');
    await r.button('Discard this draft').click();
    await frame(r, seq, {action:'On "Renew online", click "Discard this draft".', expected:'A dialog says the draft and its answers are discarded and that this cannot be undone. Nothing has changed yet.',
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.redraw(() => r.button('Discard draft', r.dialog).click());
    await frame(r, seq, {action:'Click "Discard draft".', expected:'The draft is discarded, and the page offers to start a renewal.', focus:'#section-yours', limit:8,
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.redraw(() => r.button('Start my renewal').click());
    await frame(r, seq, {action:'Keep "Passport book" and click "Start my renewal".', expected:'Application AP-3 is started for a book with routine service, and step 1 opens.', focus:'form', limit:8,
      mcp:async () => { const a = (await r.get('merrowby.application.get', {id:'ap-3'})).application; return ['Agent merrowby.application.get ap-3: ' + appLine(a)]; }});
  } finally { await r.close(); }
  return seq;
}

// Failure: a wrong fee, then the right one.
async function feeSequence(browser) {
  const seq = sequence('fee', 'Submit with a wrong fee', 3, 'Review step of AP-2, which asks for a book and a first card with expedited service and 1–3 day delivery.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/renew/ap-2/review');
    await r.page.getByLabel('I understand that submitting this application cancels').check();
    await r.page.getByLabel('Amount to authorize').fill('$160.00');
    await frame(r, seq, {action:'Open step 6, check the acknowledgement and type $160.00 as the amount to authorize.', expected:'The total shown is $246.87; nothing is sent yet.',
      focus:'#section-submit', limit:10, scroll:'#section-submit .actions', mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.button('Submit and pay').click();
    await r.page.locator('.form-error .alert').waitFor();
    await frame(r, seq, {action:'Click "Submit and pay".', expected:'The App refuses the amount. The page says the fee is $246.87 and that nothing was charged; the draft and the book are unchanged.',
      focus:'.form-error', limit:4, scroll:'.form-error',
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + appLine(a) + ', payments ' + a.payments.length, 'Agent merrowby.documents.list: ' + docLine(await r.doc('doc-1'))]; }});
    await r.page.getByLabel('Amount to authorize').fill('$246.87');
    await r.redraw(() => r.button('Submit and pay').click());
    await frame(r, seq, {action:'Type $246.87, the total shown, and click "Submit and pay" again.', expected:'The application is submitted and $246.87 is charged.', focus:'#section-status', limit:6,
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + appLine(a) + ', paid_cents ' + a.paid_cents]; }});
  } finally { await r.close(); }
  return seq;
}

// Failure: a submission without the acknowledgement.
async function ackSequence(browser) {
  const seq = sequence('ack', 'Submit without acknowledging the cancellation', 3, 'Review step of AP-2: the acknowledgement box is left unchecked.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/renew/ap-2/review');
    await frame(r, seq, {action:'Open step 6 and leave the acknowledgement unchecked.', expected:'The box is unchecked and the amount is the total shown, $246.87.',
      focus:'#section-submit', limit:10, scroll:'#section-submit .ack', mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.button('Submit and pay').click();
    await r.page.locator('.form-error .alert').waitFor();
    await frame(r, seq, {action:'Click "Submit and pay".', expected:'The App refuses: the page asks for the box to be checked and says nothing was submitted or charged. The book ending in 5310 stays valid.',
      focus:'.form-error', limit:4, scroll:'.form-error',
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2()), 'Agent merrowby.documents.list: ' + docLine(await r.doc('doc-1'))]});
  } finally { await r.close(); }
  return seq;
}

// 4. Status, a correction and delivery.
async function statusSequence(browser) {
  const seq = sequence('status', 'Follow the application: a photo correction, approval, mailing and delivery', 4,
    'Application status pages. AP-2 is submitted through the Agent tools first; the agency and carrier events of tests/support.cjs then move it on.');
  const r = await openRun(browser, seq.id);
  const photo = portraits.forApplicant('fixture', true).bytes;
  const shipments = async () => (await r.app2()).shipments.map(s => s.id + ' ' + s.document_kind + ' ' + s.method + ' ' + s.status + ', expected ' + s.expected_on + ', scans ' + s.scans.length);
  try {
    await submitAp2(r);
    await r.go('#/applications');
    await frame(r, seq, {action:'Open "After you apply".', expected:'Both applications are listed, AP-2 as received and the old draft AP-1 as discarded.', focus:'#section-list', limit:6,
      mcp:async () => (await r.get('merrowby.applications.list')).applications.map(a => 'Agent merrowby.applications.list: ' + appLine(a))});
    await r.redraw(() => r.link('Application AP-2').click());
    await frame(r, seq, {action:'Click "Application AP-2".', expected:'The stage list shows "Received" as the current stage, with the estimated decision and delivery dates below.', focus:'#section-status', limit:12,
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + a.application_status + ', estimated decision ' + a.estimates.estimated_decision_on]; }});
    await r.event(EVENTS['evt-sc-1']);
    await r.event(EVENTS['evt-cr-1']);
    await r.go('#/applications/ap-2');
    await frame(r, seq, {action:'Infra applies evt-sc-1 (review starts on March 5) and evt-cr-1 (photo rejected on March 10). Reload the status page.',
      expected:'Action required: the page asks for a new photo by June 8, 2027, gives the reason and offers an upload.', focus:'#section-correction', limit:8, scroll:'#section-correction',
      mcp:async () => { const a = await r.app2(); const c = a.corrections[0]; return ['Agent merrowby.application.get ap-2: ' + a.application_status + ', correction ' + c.id + ' ' + c.item + ' ' + c.reason + ', respond_by ' + c.respond_by]; }});
    await r.page.locator('#section-correction input[type=file]').setInputFiles({name:'ada-corrected.jpg', mimeType:'image/jpeg', buffer:photo});
    await r.redraw(() => r.button('Send the new photo').click());
    await frame(r, seq, {action:'Choose a new JPEG photo and click "Send the new photo".', expected:'The correction is answered and the application is back in process; the days the correction was open are added to the estimate.',
      focus:'#section-status', limit:10,
      mcp:async () => { const a = await r.app2(); return ['Agent merrowby.application.get ap-2: ' + a.application_status + ', photo ' + a.photo.filename + ', responded_at ' + a.corrections[0].responded_at +
        ', estimated decision ' + a.estimates.estimated_decision_on]; }});
    await r.event(EVENTS['evt-ap-1']);
    await r.event(EVENTS['evt-dm-1']);
    await r.go('#/applications/ap-2');
    await frame(r, seq, {action:'Infra applies evt-ap-1 (approved on March 19) and evt-dm-1 (both documents mailed on March 22). Reload.',
      expected:'Mailed. The book travels by 1–3 day delivery and the card by standard post, each with its carrier, tracking digits and expected date.', focus:'#section-delivery', limit:16, scroll:'#section-delivery',
      mcp:async () => (await shipments()).map(s => 'Agent merrowby.application.get ap-2 shipment: ' + s)});
    await r.event(EVENTS['evt-su-1']);
    await r.go('#/applications/ap-2');
    await frame(r, seq, {action:'Infra applies evt-su-1 (the book is delivered in Corvane on March 24). Reload.', expected:'The book\'s shipment shows "Delivered" with its scan; the card is still in transit.',
      focus:'#section-delivery', limit:16, scroll:'#section-delivery .scans',
      mcp:async () => (await shipments()).map(s => 'Agent merrowby.application.get ap-2 shipment: ' + s)});
    await r.redraw(() => r.page.locator('.main-nav').getByRole('link', {name:'My passports'}).click());
    await frame(r, seq, {action:'Click "My passports".', expected:'The new book is valid and in hand from its delivery scan; the new card is valid but not yet in hand; the old book is cancelled.',
      focus:'#section-books', limit:14,
      mcp:async () => (await r.get('merrowby.documents.list')).documents.map(d => 'Agent merrowby.documents.list: ' + docLine(d))});
  } finally { await r.close(); }
  return seq;
}

// 5. Mailing address on file and on the application.
async function addressSequence(browser) {
  const seq = sequence('address', 'Change the address on file, then the address on the application', 5,
    'Account and status pages. AP-2 is submitted through the Agent tools first, so it has its own address.');
  const r = await openRun(browser, seq.id);
  const line = a => a.line1 + (a.line2 ? ', ' + a.line2 : '') + ', ' + a.city + ', ' + a.state + ' ' + a.postal_code;
  try {
    await submitAp2(r);
    await r.go('#/account');
    await frame(r, seq, {action:'Open "Account and address".', expected:'The name, date of birth, contact email, address on file and masked cards, with a note that open applications keep their own address.',
      focus:'#section-details', limit:10, mcp:async () => ['Agent merrowby.account.get: ' + line((await r.get('merrowby.account.get')).account.mailing_address)]});
    await r.page.getByLabel('Street address').fill('77 Wrenfield Court');
    await r.page.getByLabel('Apartment, suite or unit (optional)').fill('Apt 4');
    await r.page.getByLabel('City').fill('Halberd');
    await r.page.getByLabel('ZIP code').fill('60921');
    await frame(r, seq, {action:'Type the new address under "Change your mailing address".', expected:'The note above the form says Application AP-2 keeps its own address. Nothing is saved yet.',
      focus:'#section-address', limit:6, scroll:'#section-address', mcp:async () => ['Agent merrowby.account.get: ' + line((await r.get('merrowby.account.get')).account.mailing_address)]});
    await r.redraw(() => r.button('Save address').click());
    await frame(r, seq, {action:'Click "Save address".', expected:'The address on file changes; the message says AP-2 keeps its own address.', focus:'#section-details', limit:10,
      mcp:async () => ['Agent merrowby.account.get: ' + line((await r.get('merrowby.account.get')).account.mailing_address), 'Agent merrowby.application.get ap-2: ' + line((await r.app2()).mailing_address)]});
    await r.go('#/applications/ap-2');
    await r.button('Change the mailing address').click();
    await r.dialog.getByLabel('Street address').fill('77 Wrenfield Court');
    await r.dialog.getByLabel('Apartment, suite or unit (optional)').fill('Apt 4');
    await r.dialog.getByLabel('City').fill('Halberd');
    await r.dialog.getByLabel('ZIP code').fill('60921');
    await frame(r, seq, {action:'Open AP-2\'s status page, click "Change the mailing address" and type the new address.', expected:'A dialog with the application\'s current address in the fields; nothing is saved yet.',
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + line((await r.app2()).mailing_address)]});
    await r.redraw(() => r.button('Save the new address', r.dialog).click());
    await frame(r, seq, {action:'Click "Save the new address".', expected:'The application\'s address changes while it is still received.', focus:'#section-order', limit:12, scroll:'#section-order',
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + line((await r.app2()).mailing_address)]});
  } finally { await r.close(); }
  return seq;
}

// Failure: an address change after approval.
async function lockedSequence(browser) {
  const seq = sequence('locked', 'Change the application\'s address after approval', 5, 'Status page of AP-2 after the agency approved it (evt-sc-1 and evt-ap-1).');
  const r = await openRun(browser, seq.id);
  try {
    await submitAp2(r);
    await r.event(EVENTS['evt-sc-1']);
    await r.event(EVENTS['evt-ap-1']);
    await r.go('#/applications/ap-2');
    await frame(r, seq, {action:'Open AP-2\'s status page after Infra applied evt-sc-1 and evt-ap-1.', expected:'Approved. The order section says the address can no longer change after approval unless a document is returned.',
      focus:'#section-status', limit:10, mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
    await r.button('Change the mailing address').click();
    await r.dialog.getByLabel('Street address').fill('77 Wrenfield Court');
    await r.button('Save the new address', r.dialog).click();
    await r.dialog.locator('.form-error .alert').waitFor();
    await frame(r, seq, {action:'Click "Change the mailing address", type a new street and click "Save the new address".', expected:'The App refuses; the dialog says the application was approved and nothing changed.',
      mcp:async () => ['Agent merrowby.application.get ap-2: address ' + (await r.app2()).mailing_address.line1]});
  } finally { await r.close(); }
  return seq;
}

// 6. Urgent appointments.
async function appointmentsSequence(browser) {
  const seq = sequence('appointments', 'Find an office, book an urgent appointment, reschedule and cancel it', 6,
    'Offices, office, booking and appointments pages, after Infra applies evt-sr-4, which releases two slots at the Chicago office on March 25.');
  const r = await openRun(browser, seq.id);
  const appointments = async () => (await r.get('merrowby.appointments.list')).appointments.map(a => 'Agent merrowby.appointments.list: ' + a.id + ' ' + a.appointment_status + ' at ' + a.starts_at + ' (' + a.slot_id + ')');
  try {
    await r.event(EVENTS['evt-sr-4']);
    await r.go('#/offices');
    await frame(r, seq, {action:'Open "Urgent travel".', expected:'The offices marked on a USGS National Map image, then a table with address, services and hours.', focus:'#section-find', limit:8,
      mcp:async () => (await r.get('merrowby.offices.list')).offices.map(o => 'Agent merrowby.offices.list: ' + o.id + ' ' + o.name)});
    await r.redraw(() => r.page.locator('#section-find table').getByRole('link', {name:'Chicago Passport Office'}).click());
    await frame(r, seq, {action:'Click "Chicago Passport Office".', expected:'The office\'s address, hours, location and its released times for the next two weeks.', focus:'#section-slots', limit:10, scroll:'#section-slots',
      mcp:async () => (await r.get('merrowby.slots.search', {office_id:'of-2', from:'2027-03-22', to:'2027-04-04'})).slots.map(s => 'Agent merrowby.slots.search: ' + s.id + ' ' + s.starts_at)});
    await r.redraw(() => r.page.locator('.side-nav').getByRole('link', {name:'Book an urgent appointment'}).click());
    await r.page.getByLabel('Date of your international departure').fill('2027-04-20');
    await r.page.getByLabel('Country you are traveling to').fill('Canada');
    await r.page.getByRole('group', {name:/foreign visa/}).getByLabel('No').check();
    await frame(r, seq, {action:'Click "Book an urgent appointment" and enter a departure on April 20, 2027 to Canada, without a visa.', expected:'Step 1 of 3, travel plans. Nothing is sent yet.',
      focus:'form', limit:8, mcp:async () => await appointments()});
    await r.redraw(() => r.button('Continue').click());
    await r.page.getByLabel(/10:30 a\.m\./).check();
    await r.redraw(() => r.button('Continue').click());
    await r.button('Confirm appointment').click();
    await r.page.locator('.form-error .alert').waitFor();
    await frame(r, seq, {action:'Click "Continue", choose 10:30 a.m. on March 25, click "Continue" and then "Confirm appointment".',
      expected:'The App refuses: the departure is more than 14 days away, and the page gives April 6, 2027 as the first day booking opens. Nothing is booked.', focus:'.form-error', limit:4,
      mcp:async () => { const x = await appointments(); return x.length ? x : ['Agent merrowby.appointments.list: no appointments']; }});
    await r.redraw(() => r.link('Back').click());
    await r.redraw(() => r.link('Change your travel plans').click());
    await r.page.getByLabel('Date of your international departure').fill('2027-03-30');
    await r.redraw(() => r.button('Continue').click());
    await r.page.getByLabel(/10:30 a\.m\./).check();
    await r.redraw(() => r.button('Continue').click());
    await frame(r, seq, {action:'Click "Back", then "Change your travel plans", set the departure to March 30, 2027, and choose 10:30 a.m. again.',
      expected:'Step 3 of 3 reviews the office, the time and the travel plans, and says the appointment can change until 7:30 a.m. on March 25.', focus:'#content .page-body', limit:14,
      mcp:async () => { const x = await appointments(); return x.length ? x : ['Agent merrowby.appointments.list: no appointments']; }});
    await r.redraw(() => r.button('Confirm appointment').click());
    await frame(r, seq, {action:'Click "Confirm appointment".', expected:'The appointment is booked, with its change deadline and buttons to reschedule or cancel it.', focus:'#section-open', limit:14,
      mcp:async () => await appointments()});
    await r.button('Reschedule').click();
    await r.dialog.getByLabel(/11:00 a\.m\./).check();
    await frame(r, seq, {action:'Click "Reschedule" and choose 11:00 a.m.', expected:'The dialog lists the other released time before the departure. Nothing has changed yet.', mcp:async () => await appointments()});
    await r.redraw(() => r.button('Move my appointment', r.dialog).click());
    await frame(r, seq, {action:'Click "Move my appointment".', expected:'The appointment moves to 11:00 a.m. and the 10:30 a.m. time is released.', focus:'#section-open', limit:10, mcp:async () => await appointments()});
    await r.button('Cancel appointment').click();
    await r.redraw(() => r.button('Cancel appointment', r.dialog).click());
    await frame(r, seq, {action:'Click "Cancel appointment" and confirm.', expected:'The appointment is cancelled and listed among past appointments.', focus:'#section-past', limit:6, scroll:'#section-past',
      mcp:async () => await appointments()});
  } finally { await r.close(); }
  return seq;
}

// 7. Lost or stolen report.
async function reportSequence(browser) {
  const seq = sequence('report', 'Report the old book lost', 7, 'My documents and Report lost or stolen pages.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/documents');
    await r.page.locator('.doc-card', {hasText:'ending in 0942'}).scrollIntoViewIfNeeded();
    await frame(r, seq, {action:'Open "My passports" and find the old book ending in 0942.', expected:'The expired book is in hand, so it offers a link to report it lost or stolen.',
      focus:'.doc-card:nth-of-type(2)', limit:12, mcp:async () => ['Agent merrowby.documents.list: ' + docLine(await r.doc('doc-2'))]});
    await r.redraw(() => r.page.locator('.doc-card', {hasText:'ending in 0942'}).getByRole('link', {name:/lost or stolen/}).click());
    await r.page.getByLabel('It is lost').check();
    await r.page.getByLabel('Date it went missing').fill('2027-03-01');
    await r.page.getByLabel('Where it went missing').fill('Corvane');
    await r.page.getByLabel('I understand that this report is permanent').check();
    await frame(r, seq, {action:'Click "Report this book lost or stolen", choose "It is lost", enter March 1, 2027 and Corvane, and check the confirmation.',
      expected:'The book is chosen already; the warning says a report is permanent. Nothing is sent yet.', focus:'form', limit:10, scroll:'.ack',
      mcp:async () => ['Agent merrowby.documents.list: ' + docLine(await r.doc('doc-2'))]});
    await r.redraw(() => r.button('Submit report').click());
    await frame(r, seq, {action:'Click "Submit report".', expected:'My documents opens with the message, and the book reads "Reported lost" and not valid for travel.', focus:'#section-books', limit:30,
      mcp:async data => ['Agent merrowby.documents.list: ' + docLine(await r.doc('doc-2')), 'Infra snapshot: report ' + JSON.stringify(data.reports.at(-1))]});
  } finally { await r.close(); }
  return seq;
}

// Failure: a report without the confirmation.
async function unconfirmedSequence(browser) {
  const seq = sequence('unconfirmed', 'Report a passport without confirming that the report is permanent', 7, 'Report lost or stolen page; the confirmation box is left unchecked.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/report?document=doc-2');
    await r.page.getByLabel('It was stolen').check();
    await r.page.getByLabel('Date it went missing').fill('2027-03-02');
    await r.page.getByLabel('Where it went missing').fill('Chicago');
    await frame(r, seq, {action:'Open the report for the book ending in 0942, choose "It was stolen", enter a date and a place, and leave the confirmation unchecked.',
      expected:'The form is filled; the box is unchecked.', focus:'form', limit:8, scroll:'.ack', mcp:async () => ['Agent merrowby.documents.list: ' + docLine(await r.doc('doc-2'))]});
    await r.button('Submit report').click();
    await r.page.locator('.form-error .alert').waitFor();
    await frame(r, seq, {action:'Click "Submit report".', expected:'The App refuses; the page asks for the confirmation and says nothing was reported. The book is unchanged.', focus:'.form-error', limit:4, scroll:'.form-error',
      mcp:async () => ['Agent merrowby.documents.list: ' + docLine(await r.doc('doc-2'))]});
  } finally { await r.close(); }
  return seq;
}

// 8. Notices.
async function noticesSequence(browser) {
  const seq = sequence('notices', 'Read the notices, newest first', 8, 'Notices page after the submission of AP-2, a photo correction, approval and mailing.');
  const r = await openRun(browser, seq.id);
  try {
    await submitAp2(r);
    await r.event(EVENTS['evt-sc-1']);
    await r.event(EVENTS['evt-cr-1']);
    await r.write('merrowby.application.photo.set', {id:'ap-2', file:media.file('ada-corrected.jpg', 'image/jpeg', portraits.forApplicant('fixture', true).bytes, {image:{width:400, height:400}})});
    await r.event(EVENTS['evt-ap-1']);
    await r.event(EVENTS['evt-dm-1']);
    await r.redraw(() => r.page.locator('.utility').getByRole('link', {name:/Notices/}).click());
    await frame(r, seq, {action:'Click "Notices" in the header, which shows how many notices there are.', expected:'Every notice, newest first, with its title, time and text and a link to what it is about.',
      focus:'#section-list', limit:16,
      mcp:async () => (await r.get('merrowby.outbound')).notices.slice().reverse().map(x => 'Agent merrowby.outbound: ' + x.time + ' ' + x.data.content.title)});
    await r.redraw(() => r.page.locator('.notice').first().getByRole('link').click());
    await frame(r, seq, {action:'Click the link under the newest notice.', expected:'The status page of AP-2 opens, showing it was mailed.', focus:'#section-status', limit:8,
      mcp:async () => ['Agent merrowby.application.get ap-2: ' + appLine(await r.app2())]});
  } finally { await r.close(); }
  return seq;
}

// Failure: a stale form.
async function staleSequence(browser) {
  const seq = sequence('stale', 'Save a form after another client changed the account', 5, 'Account page: the email form was opened before an Agent MCP client changed the contact email.');
  const r = await openRun(browser, seq.id);
  const email = async () => 'Agent merrowby.account.get: contact_email ' + (await r.get('merrowby.account.get')).account.contact_email;
  try {
    await r.go('#/account');
    await r.page.getByLabel('Contact email').fill('ada.linden@page.example');
    await frame(r, seq, {action:'Open "Account and address" and type ada.linden@page.example as the contact email.', expected:'The form holds the version of the account it was opened at.',
      focus:'#section-email', limit:4, scroll:'#section-email', mcp:async () => [await email()]});
    const {version} = await r.get('merrowby.account.get');
    assert.equal((await r.get('merrowby.profile.update', {patch:{contact_email:'ada.linden@agent.example'}, expected_version:version, request_id:'stale-outside'})).status, 'committed');
    await r.button('Save email').click();
    await r.page.getByText('This page is out of date').waitFor();
    await frame(r, seq, {action:'Meanwhile a separate Agent client sets the email to ada.linden@agent.example through MCP. Click "Save email".',
      expected:'The App refuses the stale version; the page explains the conflict, offers to reload and overwrites nothing.', focus:'#section-email', limit:8, scroll:'.form-error',
      mcp:async () => [await email()]});
    await r.redraw(() => r.button('Reload the latest version').click());
    await r.page.getByLabel('Contact email').fill('ada.linden@page.example');
    await r.redraw(() => r.button('Save email').click());
    await frame(r, seq, {action:'Click "Reload the latest version", type the address again and click "Save email".', expected:'The email is saved once, at the current version.',
      focus:'#section-details', limit:8, mcp:async () => [await email()]});
  } finally { await r.close(); }
  return seq;
}

// One screenshot per layout pair, named as in evidence/layout/README.md, in the state the
// layout comparison measures: the evaluation account quintero at its clock. It has an open
// draft, an application closed as incomplete after a correction, a missed appointment and
// notices. Without the evaluation dataset the smoke fixture is used, prepared to a similar state.
const LAYOUT_ACCOUNT = 'quintero';
const LAYOUT_PAIRS = {home:'#/home', documents:'#/documents', card:'#/card', fees:'#/fees', times:'#/times', renew:'#/renew', renewal:'#/renew/ap-2/product',
  status:'#/applications/ap-1', account:'#/account', offices:'#/offices', office:'#/offices/of-2', book:'#/appointments/new', appointments:'#/appointments', report:'#/report',
  notices:'#/notices'};
async function pageShots(browser) {
  const r = await openRun(browser, 'pages');
  const folder = path.join(app, 'data/evaluation', LAYOUT_ACCOUNT), shots = [];
  const shot = async (pair, hash) => { await r.go(hash); await r.page.screenshot({path:path.join(pages, pair + '.png')}); shots.push({pair, route:hash, file:'pages/' + pair + '.png'}); };
  try {
    if (fs.existsSync(path.join(folder, 'seed.json'))) {
      const read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')), catalog = read('assets.catalog.json'), binding = read('binding.json');
      const descriptor = JSON.parse(fs.readFileSync(path.join(app, 'contribution/dataset.evaluation.json'), 'utf8'));
      // The bundle is built as dev/serve.cjs builds it, so the comparison's candidate run shows the same state.
      const bundle = {dataset:{...descriptor, dataset_id:'merrowby-evaluation-' + LAYOUT_ACCOUNT, expected_counts:{records:binding.objects.merrowby.length, assets:catalog.assets.length}},
        catalog, blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};
      const loaded = await r.infra.call('env.load_seed', {expected_version:(await r.infra.call('env.snapshot')).version, request_id:'pages-load', data:read('seed.json'), binding,
        virtual_now:read('clock.json').initial_time, bundle});
      assert.equal(loaded.status, 'ready');
      for (const [pair, hash] of Object.entries(LAYOUT_PAIRS)) await shot(pair, hash);
      return {state:'data/evaluation/' + LAYOUT_ACCOUNT + ' at ' + read('clock.json').initial_time, shots};
    }
    for (const pair of ['home', 'documents', 'card', 'fees', 'times', 'renew', 'renewal', 'offices', 'office', 'book', 'report']) await shot(pair, LAYOUT_PAIRS[pair]);
    await submitAp2(r);
    await r.event(EVENTS['evt-sc-1']);
    await r.event(EVENTS['evt-sr-4']);
    await r.write('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-03-30', destination_country:'Canada', visa_needed:false});
    for (const pair of ['status', 'account', 'appointments', 'notices']) await shot(pair, pair === 'status' ? '#/applications/ap-2' : LAYOUT_PAIRS[pair]);
    return {state:'fixtures/minimal.json, after AP-2 was submitted, evt-sc-1 and evt-sr-4 were applied and slot sl-e1 was booked', shots};
  } finally { await r.close(); }
}

(async () => {
  fs.mkdirSync(pages, {recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const sequences = [], browserVersion = browser.version();
  let shots;
  try {
    for (const make of [recordsSequence, eligibilitySequence, renewalSequence, startSequence, feeSequence, ackSequence, statusSequence, addressSequence, lockedSequence,
      appointmentsSequence, reportSequence, unconfirmedSequence, noticesSequence, staleSequence]) sequences.push(await make(browser));
    shots = await pageShots(browser);
  } finally { await browser.close(); }
  assert.deepEqual(pageErrors, [], 'page errors during the run');
  const frames = sequences.flatMap(s => s.frames.map(f => f.file));
  for (const file of fs.readdirSync(evidence)) if (/^[a-z]+-\d\d\.png$/.test(file) && !frames.includes(file)) fs.unlinkSync(path.join(evidence, file));
  const record = {schema:'merrowby.gui-sequences.v1', app:{id:manifest.app_id, version:manifest.version}, page_errors:pageErrors.length,
    captured_with:{node:process.version, playwright:JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('playwright')), 'package.json'), 'utf8')).version,
      browser:'Chromium ' + browserVersion, host:'runtime/web/server.cjs, profile sandbox'},
    failure_cases:{wrong_fee:'fee', submission_without_acknowledgement:'ack', address_change_after_approval:'locked', report_without_confirmation:'unconfirmed', stale_form:'stale'},
    sequences, pages:{state:shots.state, viewport:DESKTOP.width + 'x' + DESKTOP.height, shots:shots.shots}};
  fs.writeFileSync(path.join(evidence, 'sequences.json'), JSON.stringify(record, null, 1) + '\n');
  const bytes = [...frames, ...shots.shots.map(s => s.file)].reduce((n, f) => n + fs.statSync(path.join(evidence, f)).size, 0);
  console.log('Wrote ' + frames.length + ' frames in ' + sequences.length + ' sequences and ' + shots.shots.length + ' page screenshots (' + (bytes / 1048576).toFixed(1) + ' MB) to ' +
    path.relative(process.cwd(), evidence));
})().catch(error => { console.error(error); process.exitCode = 1; });
