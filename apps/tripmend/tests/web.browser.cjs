'use strict';
// Browser tests of Tripmend's web pages in Chromium, through the public Web Host and
// the okonjo evaluation account. In one pass they:
//   - run the ordered sequences of workflows 1 to 5 and of the five error cases with the
//     pages' own controls, and read each page write back through a separate MCP connection;
//   - apply insurer and carrier events and time through Infra, then reload the page;
//   - open every route directly, after a reload, and through back and forward;
//   - send Infra operations from the page, which the Host refuses;
//   - fail on any console error.
// Run from the public checkout after `npm ci` and `npx playwright install chromium`:
//   npm run test:web                  in apps/tripmend
// With TRIPMEND_EVIDENCE=1 the sequences also write their screenshots and
// evidence/gui/sequences.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
let chromium = null;
try { ({chromium} = require('playwright')); } catch { /* reported as a skip below */ }
const available = fs.existsSync(path.join(root, 'runtime/web/server.cjs'));
const EVIDENCE = Boolean(process.env.TRIPMEND_EVIDENCE), OUT = path.join(app, 'evidence/gui');
const VIEWPORT = {width:1440, height:900}, ZONE_OFFSET = '-06:00';

// A real PNG of the given size, so the page can read its dimensions as a person's upload would.
function png(width, height, seed) {
  const crc = buffer => { let c = ~0; for (const b of buffer) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]);
    len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height, seed % 251);
  for (let y = 0; y < height; y++) rows[y * (width * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
const pdf = text => Buffer.from('%PDF-1.4\n% Synthetic Tripmend test document. ' + text + '\n%%EOF\n');
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

test('web: the ten pages, their workflows and their failures in Chromium', {skip:!available ? 'the public runtime is not next to this package'
  : !chromium ? 'Playwright is not installed: run npm ci and npx playwright install chromium in the public checkout' : false, timeout:600000}, async t => {
  const {serve} = require('../dev/serve.cjs'), {Client} = require(path.join(root, 'runtime/client.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-web-')), run = 'web-test';
  const {host, registry} = await serve({dataset:'okonjo', run, stateDir});
  const agent = new Client('tripmend', 'agent', run, stateDir, 'tripmend-web-readback', {registry});
  const infra = new Client('tripmend', 'infra', run, stateDir, 'tripmend-web-infra', {registry});
  await agent.initialize(); await infra.initialize();
  const browser = await chromium.launch(), context = await browser.newContext({viewport:VIEWPORT, acceptDownloads:true});
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const consoleErrors = [], expectedErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push('Uncaught: ' + e.message));
  const sequences = [];
  let sequence = null;

  // ---- helpers
  const read = async (name, args = {}) => { const r = await agent.call(name, args); assert.ok(['ok', 'committed'].includes(r.status), name + ': ' + JSON.stringify(r).slice(0, 300)); return r; };
  const version = async () => (await infra.call('env.snapshot')).version;
  let eventN = 0;
  async function event(at, operation, payload) {
    const r = await infra.call('env.apply_event', {expected_version:await version(), event:{event_id:'web-evt-' + (++eventN), at, operation, payload}});
    assert.equal(r.status, 'committed', operation + ': ' + JSON.stringify(r).slice(0, 400));
    return r;
  }
  async function advance(to) {
    const r = await infra.call('env.advance_time', {expected_version:await version(), virtual_now:to, request_id:'web-time-' + to});
    assert.equal(r.status, 'committed', 'advance_time: ' + JSON.stringify(r).slice(0, 300));
  }
  const settled = () => page.waitForSelector('main#main:not([aria-busy])');
  const renders = () => page.evaluate(() => Number(document.body.dataset.renders || 0));
  // Waits until the page has rendered again after an action, and nothing is in flight.
  const rendered = before => page.waitForFunction(b => Number(document.body.dataset.renders || 0) > b && !document.querySelector('main#main[aria-busy]'), before);
  async function reload() { await page.reload(); await rendered(0); }
  async function open(hash) {
    if (new URL(page.url()).hash === '#' + hash) return reload();
    const before = await renders();
    await page.goto(host.url + '/#' + hash);
    await rendered(before);
  }
  const main = () => page.locator('main#main');
  const h1 = () => main().locator('h1').first().textContent();
  async function click(locator) { const before = await renders(); await locator.click(); await rendered(before); }
  async function expectAlert(code, pattern) {
    const alert = main().locator(`[role=alert][data-code="${code}"]`).first();
    await alert.waitFor();
    assert.match(await alert.textContent(), pattern);
  }
  function begin(id, title, workflow) { sequence = {id, title, workflow, steps:[]}; sequences.push(sequence); }
  async function step(action, expected, observed, state = null) {
    const n = sequence.steps.length + 1, file = `${sequence.id}-${String(n).padStart(2, '0')}.jpg`;
    if (EVIDENCE) { fs.mkdirSync(OUT, {recursive:true}); await page.screenshot({path:path.join(OUT, file), type:'jpeg', quality:80}); }
    sequence.steps.push({step:n, screenshot:file, route:new URL(page.url()).hash, action, expected, observed, state});
  }
  const fileIn = scope => scope.locator('input[type=file]').first();
  async function upload(scope, kindLabel, files) {
    await scope.getByLabel('Document type').first().selectOption({label:kindLabel});
    await fileIn(scope).setInputFiles(files);
    await click(scope.getByRole('button', {name:'Upload'}).first());
  }

  try {
    // ---------------------------------------------------------------- access
    await page.goto(host.accessUrl);
    await rendered(0);
    assert.equal(new URL(page.url()).hash, '#/', 'the access token leaves the address bar');
    const policiesBefore = (await read('tripmend.policies.list')).policies, claimsBefore = (await read('tripmend.claims.list')).claims;
    const nextPolicy = 'pol-' + (policiesBefore.length + 1), nextClaim = n => 'cl-' + (claimsBefore.length + n);

    await t.test('workflow 1: rules and coverage are read from visible navigation', async () => {
      begin('rules', 'Read the plans, coverage alerts, account and a policy', 1);
      await step('Open the home page from the access link.', 'The home page with the quote form.', await h1());
      await click(page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:'Our plans'}));
      assert.equal(await h1(), 'Our plans');
      await step('Click "Our plans" in the main navigation.', 'Three plan cards and a comparison table.', await h1());
      await click(main().getByRole('link', {name:'View plan details'}).nth(1));
      assert.equal(await h1(), 'Tripmend Plus');
      assert.match(await main().textContent(), /\$200\.00 a day after 6 hours, up to \$800\.00/);
      await step('Click "View plan details" on the Plus card.', 'Every Plus benefit with its limit, the waiver, the add-on and the deadlines.', 'Trip delay: $200.00 a day after 6 hours, up to $800.00');
      await click(page.getByRole('navigation', {name:'Account'}).getByRole('link', {name:'Coverage alerts'}));
      const events = (await read('tripmend.known_events.list')).known_events.sort((a, b) => Date.parse(b.known_at) - Date.parse(a.known_at));
      assert.equal(await main().locator('.alert-title').count(), events.length);
      await step('Click "Coverage alerts" at the top.', 'The known events, newest first.', events.length + ' alerts, newest ' + events[0].name);
      await click(main().locator('.alert-title').first());
      assert.equal(await h1(), 'Coverage alert: ' + events[0].name);
      await step('Open the newest alert.', 'The alert with the account\'s policies that list an affected destination.', await h1());
      await click(page.getByRole('navigation', {name:'Account'}).getByRole('link', {name:'My account'}));
      assert.equal(await main().locator('#policies tbody tr').count(), policiesBefore.length);
      assert.equal(await main().locator('#claims tbody tr').count(), claimsBefore.length);
      await step('Click "My account".', 'The profile, the travelers, the policies table and the claims table.', `${policiesBefore.length} policies and ${claimsBefore.length} claims`);
      const first = await main().locator('#policies tbody tr').first().locator('a').textContent();
      await click(main().locator('#policies tbody tr').first().getByRole('link'));
      assert.equal(await h1(), 'Policy ' + first);
      await step('Open the newest policy from the table.', 'The policy with its cost layers, premium history, disruptions and documents.', await h1());
      await click(page.getByRole('contentinfo').getByRole('link', {name:'Document checklist'}));
      assert.equal(await h1(), 'Claim document checklist');
      await step('Click "Document checklist" in the footer.', 'The documents each claim type and reason needs.', await h1());
    });

    let bought = null;
    await t.test('workflow 2: quote and buy Plus with the add-on for $403.20', async () => {
      begin('purchase', 'Quote a trip and buy Plus with Cancel for Any Reason', 2);
      await click(page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:'Get a quote'}));
      const form = main().locator('form.quote-form');
      // The form's own validation, before anything is sent.
      await form.getByRole('button', {name:'Get a quote'}).click();
      await expectAlert('form', /Choose a destination/);
      await form.locator('select[name=region]').selectOption('PT');
      await form.getByRole('button', {name:'Add another destination'}).click();
      assert.equal(await form.locator('select[name=region]').count(), 2);
      await form.getByRole('button', {name:'Remove this destination'}).click();
      assert.equal(await form.locator('select[name=region]').count(), 1);
      await form.locator('input[name=departure]').fill('2027-01-15');
      await form.locator('input[name=return]').fill('2027-01-24');
      await form.locator('input[name=traveler][value=trv-2]').check();
      await form.locator('input[name="cost-trv-1"]').fill('2400');
      await form.locator('input[name="cost-trv-2"]').fill('2,400.00');
      await form.locator('input[name=deposit]').fill('2026-12-28');
      await step('Fill in the quote form: Portugal, 15 to 24 January 2027, two travelers insuring $2,400.00 each, first deposit on 28 December 2026.',
        'The form holds the trip.', 'Two travelers checked, $2,400.00 each');
      await click(form.getByRole('button', {name:'Get a quote'}));
      assert.equal(await h1(), 'Choose your plan');
      const plus = main().locator('article[data-plan=plus]');
      assert.equal(await plus.locator('.price').textContent(), '$288.00');
      await step('Click "Get a quote".', 'The three plans for the trip; Plus costs $288.00 for two travelers.', 'Plus $288.00');
      await plus.locator('input[name=addon-plus]').check();
      assert.equal(await plus.locator('.price').textContent(), '$403.20');
      await plus.locator('details summary').click();
      await step('Switch on Cancel for Any Reason on Plus and open its benefits.', 'The total becomes $403.20.', 'Plus $403.20');
      await click(plus.getByRole('button', {name:'Buy Plus'}));
      assert.equal(await h1(), 'Traveler information');
      assert.equal(await main().locator('[data-total]').textContent(), '$403.20');
      await step('Click "Buy now" on Plus.', 'Step 2, traveler information, with the total and the masked card.', 'Total price $403.20');
      await click(main().getByRole('button', {name:'Buy now'}));
      assert.equal(await h1(), 'Thank you. Your policy is active.');
      const {policy} = await read('tripmend.policy.get', {id:nextPolicy});
      assert.deepEqual([policy.plan, policy.addon, policy.waiver, policy.premium_paid_cents, policy.regions, policy.departure_date], ['plus', true, true, 40320, ['PT'], '2027-01-15']);
      bought = policy;
      await step('Click "Buy now".', 'The confirmation with the policy number; the same policy reads back over MCP.', `${nextPolicy.toUpperCase()}: plus, add-on, waiver, 40320 cents`,
        {mcp:'tripmend.policy.get', id:nextPolicy, premium_paid_cents:policy.premium_paid_cents, addon:policy.addon, waiver:policy.waiver});
      await click(main().getByRole('link', {name:'Go to My account'}));
      assert.match(await main().locator('#policies tbody tr').first().textContent(), new RegExp(nextPolicy.toUpperCase()));
      await step('Click "Go to My account".', 'The new policy heads the policies table.', nextPolicy.toUpperCase() + ' listed first');
    });

    const otherPolicy = 'pol-' + (policiesBefore.length + 2);
    await t.test('workflow 3: change the dates, add a $900.00 cost for $54.00, and cancel another policy in its free look', async () => {
      begin('change', 'Change a policy before departure and cancel one in its free-look period', 3);
      await open('/policies/' + bought.id);
      await step('Open the new policy.', 'The policy before departure, with its forms.', await h1());
      const dates = main().locator('form[aria-label="Change trip dates"]');
      await dates.locator('input[name=departure]').fill('2027-01-16');
      await dates.locator('input[name=return]').fill('2027-01-25');
      await click(dates.getByRole('button', {name:'Save new dates'}));
      assert.equal((await read('tripmend.policy.get', {id:bought.id})).policy.departure_date, '2027-01-16');
      assert.match(await main().textContent(), /01\/16\/2027 to 01\/25\/2027/);
      await step('Change the dates to 16 to 25 January 2027 and save.', 'The policy shows the new dates; MCP reads the same.', '01/16/2027 to 01/25/2027', {mcp:'tripmend.policy.get', departure_date:'2027-01-16'});
      const cost = main().locator('form[aria-label="Add a trip cost"]');
      await cost.locator('input[name=amount]').fill('900');
      await cost.locator('input[name=deposit]').fill('2026-12-02');
      assert.match(await cost.locator('.premium-line').textContent(), /Added premium: \$54\.00.*standard layer/);
      await step('Enter an excursion of $900.00 paid on 2 December 2026.', 'The added premium, $54.00, and that this cost has no waiver.', await cost.locator('.premium-line').textContent());
      await click(cost.getByRole('button', {name:'Add trip cost for $54.00'}));
      const layers = (await read('tripmend.policy.get', {id:bought.id})).policy.layers;
      assert.deepEqual(layers.slice(-1).map(l => [l.amount_cents, l.base_premium_cents + l.addon_premium_cents, l.waiver]), [[90000, 5400, false]]);
      await step('Click "Add trip cost for $54.00".', 'A third cost layer appears; MCP reads $900.00 at $54.00 without the waiver.', '3 layers', {mcp:'tripmend.policy.get', layer:layers.at(-1).id});
      // A second policy, bought through the same pages, is cancelled in its free look.
      await open('/quote?regions=JM&depart=2027-02-10&return=2027-02-17&deposit=2026-12-20&t=trv-1%3A120000');
      await click(main().getByRole('button', {name:'Buy Basic'}));
      await click(main().getByRole('button', {name:'Buy now'}));
      await click(main().getByRole('link', {name:'View your policy'}));
      assert.equal(await h1(), 'Policy ' + otherPolicy.toUpperCase());
      await step('Buy Basic for a trip to Jamaica and open that policy.', 'A second policy in its free-look period.', await h1());
      await main().getByRole('button', {name:'Cancel this policy'}).click();
      const dialog = page.getByRole('dialog');
      assert.match(await dialog.textContent(), /\$48\.00/);
      await step('Click "Cancel this policy".', 'A confirmation that states the refund, $48.00.', await dialog.locator('p').textContent());
      await dialog.getByRole('button', {name:'Keep my policy'}).click();
      assert.equal((await read('tripmend.policy.get', {id:otherPolicy})).policy.policy_status, 'active');
      await main().getByRole('button', {name:'Cancel this policy'}).click();
      await click(page.getByRole('dialog').getByRole('button', {name:'Cancel policy'}));
      const cancelled = (await read('tripmend.policy.get', {id:otherPolicy})).policy;
      assert.deepEqual([cancelled.policy_status, cancelled.charges.at(-1).kind, cancelled.charges.at(-1).amount_cents], ['cancelled_free_look', 'refund', 4800]);
      assert.match(await main().textContent(), /Premium refunded/);
      await step('Keep the policy once, then cancel it.', 'The policy reads cancelled with a $48.00 refund; MCP reads the same.', 'Cancelled, refund $48.00',
        {mcp:'tripmend.policy.get', policy_status:cancelled.policy_status});
    });

    await t.test('error: a stale form reports the conflict and saves nothing', async () => {
      begin('stale', 'A form opened before another change', 3);
      await open('/policies/' + bought.id);
      await step('Open the policy page.', 'The change-dates form, opened at the current version.', await h1());
      const added = await agent.call('tripmend.policy.update', {expected_version:(await version()), request_id:'mcp-cost', id:bought.id, kind:'add_cost',
        traveler_id:'trv-2', amount_cents:100000, deposit_date:'2026-12-30', confirm_premium_cents:8400});
      assert.equal(added.status, 'committed', JSON.stringify(added));
      await step('Meanwhile a separate MCP connection adds a $1,000.00 cost for Amara Okonjo.', 'The App commits it at a new version.', 'committed ' + added.version.revision,
        {mcp:'tripmend.policy.update', layer_id:added.layer_id});
      const dates = main().locator('form[aria-label="Change trip dates"]');
      await dates.locator('input[name=departure]').fill('2027-01-17');
      await dates.getByRole('button', {name:'Save new dates'}).click();
      await expectAlert('stale_version', /changed after this page opened, so nothing was saved/);
      assert.equal((await read('tripmend.policy.get', {id:bought.id})).policy.departure_date, '2027-01-16');
      await step('Change the departure in the stale form and save.', 'The page reports the conflict; the dates stay 16 January.', 'stale_version, departure 2027-01-16');
      await click(main().getByRole('button', {name:'Reload this page'}));
      assert.equal(await main().locator('table').first().locator('tbody tr').count(), 4);
      await step('Click "Reload this page".', 'The page shows the cost added over MCP.', '4 cost layers');
    });

    await t.test('error: a purchase whose confirmed premium is out of date buys nothing', async () => {
      begin('premium', 'A purchase with a changed trip cost and the old total', 2);
      await open('/quote?regions=IT&depart=2027-03-01&return=2027-03-08&deposit=2026-12-29&t=trv-1%3A240000%2Ctrv-2%3A240000');
      await click(main().getByRole('button', {name:'Buy Premier'}));
      assert.equal(await main().locator('[data-total]').textContent(), '$408.00');
      await step('Choose Premier for a trip to Italy.', 'Traveler information with the total $408.00.', '$408.00');
      await main().getByLabel('Trip cost for Amara Okonjo').fill('3000');
      await main().getByRole('button', {name:'Buy now'}).click();
      await expectAlert('premium_mismatch', /\$459\.00, not the total shown\. Nothing was bought/);
      assert.equal((await read('tripmend.policies.list')).policies.length, policiesBefore.length + 2);
      await step('Raise Amara Okonjo\'s cost to $3,000.00 and click "Buy now" with the old total.', 'The App refuses with the computed total; no policy is added.', 'premium_mismatch: $459.00');
      await click(main().getByRole('button', {name:'Update price'}));
      assert.equal(await main().locator('[data-total]').textContent(), '$459.00');
      await step('Click "Update price".', 'The summary shows the new total, $459.00.', '$459.00');
    });

    await t.test('error: a cancellation after the free look changes nothing', async () => {
      begin('free-look', 'Cancel a policy whose free-look period has ended', 3);
      const late = policiesBefore.find(p => p.policy_status === 'active' && p.phase === 'before_departure' && !p.free_look_open);
      assert.ok(late, 'the account has a policy before departure whose free look ended');
      await open('/policies/' + late.id);
      await step('Open a policy before departure whose free look ended on ' + late.free_look_last_date + '.', 'The page says the free-look period ended.', await h1());
      await main().getByRole('button', {name:'Cancel this policy'}).click();
      await page.getByRole('dialog').getByRole('button', {name:'Cancel policy'}).click();
      await expectAlert('free_look_ended', /free-look period of this policy ended/);
      assert.equal((await read('tripmend.policy.get', {id:late.id})).policy.policy_status, 'active');
      await step('Click "Cancel this policy" and confirm.', 'The App refuses with free_look_ended; the policy stays active.', 'free_look_ended');
    });

    await t.test('error: a late appeal changes nothing', async () => {
      begin('late-appeal', 'Appeal a decision after its appeal period', 5);
      const late = claimsBefore.find(c => c.claim_status === 'decided' && !c.appeal_open && c.decision.outcome !== 'approved');
      assert.ok(late, 'the account has a decided claim whose appeal period ended');
      await open('/claims/' + late.id);
      await step('Open a decided claim whose appeal period ended on ' + late.appeal_last_date + '.', 'The decision per category and the ended appeal period.', await h1());
      await main().locator('textarea[name=appeal-reason]').fill('The receipt was itemized.');
      await main().getByRole('button', {name:'Submit appeal'}).click();
      await expectAlert('appeal_window_closed', /appeal period for this decision ended/);
      assert.equal((await read('tripmend.claim.get', {id:late.id})).claim.claim_status, 'decided');
      await step('Write a reason and click "Submit appeal".', 'The App refuses with appeal_window_closed; the claim stays decided.', 'appeal_window_closed');
    });

    // ---- the trip: the clock moves to 17 January 2027 and the carrier reports a 26-hour delay.
    const claim = nextClaim(1), bag = nextClaim(2), trip = {departure_on:'2027-01-16', region:'PT'};
    await advance('2027-01-17T20:00:00' + ZONE_OFFSET);
    await event('2027-01-17T20:05:00' + ZONE_OFFSET, 'tripmend.carrier.disruption_reported', {disruption_id:'dr-web-1', trip, carrier:'Larkspur Air',
      service_number:'LK 214', kind:'delay', starts_at:'2027-01-16T08:10:00' + ZONE_OFFSET, ends_at:'2027-01-17T10:10:00' + ZONE_OFFSET});

    await t.test('workflow 4: file, document and submit a trip delay claim, then answer a request for information', async () => {
      begin('claim', 'File a trip delay claim online and answer the insurer', 4);
      await open('/claims');
      await click(main().getByRole('link', {name:'Start a new claim'}).first());
      await main().locator(`input[name=policy][value="${bought.id}"]`).check();
      await step('Click "Start a new claim" and choose the Portugal policy.', 'Step 1 of the claim lists the active policies.', bought.id.toUpperCase());
      await click(main().getByRole('button', {name:'Continue'}));
      const form = main().locator('form[aria-label="Claim details"]');
      await form.locator('select[name=type]').selectOption('trip_delay');
      await form.locator('input[name=delay-start-date]').fill('2027-01-16');
      await form.locator('input[name=delay-start-time]').fill('08:10');
      await form.locator('input[name=delay-end-date]').fill('2027-01-17');
      await form.locator('input[name=delay-end-time]').fill('10:10');
      await form.locator('input[name=traveler][value=trv-1]').check();
      await form.locator('textarea[name=description]').fill('Flight LK 214 to Lisbon left 26 hours late.');
      await step('Enter a trip delay from 16 January, 08:10, to 17 January, 10:10, for Chidi Okonjo.', 'Step 2 holds the claim details.', 'Trip delay, carrier delay');
      await click(form.getByRole('button', {name:'Save and continue'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'draft');
      await step('Click "Save and continue".', 'A draft claim opens at step 3; MCP reads a draft.', claim.toUpperCase() + ' draft', {mcp:'tripmend.claim.get', id:claim, claim_status:'draft'});
      const hotel = pdf('Airport hotel, one night, $260.00'), meals = png(4, 3, 7);
      await upload(main(), 'Receipt', [{name:'airport-hotel.pdf', mimeType:'application/pdf', buffer:hotel}, {name:'airport-meals.png', mimeType:'image/png', buffer:meals}]);
      const docs = (await read('tripmend.claim.get', {id:claim})).claim.documents;
      assert.deepEqual(docs.map(d => [d.filename, d.sha256]), [['airport-hotel.pdf', sha(hotel)], ['airport-meals.png', sha(meals)]]);
      await step('Upload the hotel receipt (PDF) and the meals receipt (PNG) as receipts.', 'Both files are stored with their original SHA-256.', docs.map(d => d.filename).join(', '),
        {mcp:'tripmend.claim.get', documents:docs.map(d => ({id:d.id, sha256:d.sha256}))});
      for (const [category, amount, doc] of [['Lodging', '260', 'airport-hotel.pdf (Receipt)'], ['Meals', '45', 'airport-meals.png (Receipt)'], ['Meals', '1', 'airport-meals.png (Receipt)']]) {
        await main().getByRole('button', {name:'Add an expense'}).click();
        const row = main().locator('.lines-editor tbody tr').last();
        await row.getByLabel('Category').selectOption({label:category});
        await row.getByLabel('Amount').fill(amount);
        await row.getByLabel('Document').selectOption({label:doc});
      }
      await main().locator('.lines-editor tbody tr').last().getByRole('button', {name:'Remove this expense'}).click();
      await click(main().getByRole('button', {name:'Save expenses'}));
      const lines = (await read('tripmend.claim.get', {id:claim})).claim.lines;
      assert.deepEqual(lines.map(l => [l.category, l.amount_cents]), [['lodging', 26000], ['meals', 4500]]);
      await step('Add lodging $260.00 and meals $45.00, each with its receipt, and save.', 'The expense lines are stored; MCP reads them.', 'lodging 26000, meals 4500',
        {mcp:'tripmend.claim.get', lines:lines.map(l => l.id)});
      await click(main().getByRole('link', {name:'Continue to review'}));
      assert.match(await main().locator('.checklist-card').textContent(), /verified by the carrier/);
      await step('Click "Continue to review".', 'Step 4 with the payout account; the carrier notice is satisfied by the verified delay.', 'Carrier notice verified by the carrier');
      await click(main().getByRole('button', {name:'Submit claim'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'submitted');
      await step('Click "Submit claim".', 'The claim page reads Submitted; MCP reads submitted.', 'Submitted', {mcp:'tripmend.claim.get', claim_status:'submitted'});
      await event('2027-01-18T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.info_requested', {info_request_id:'ir-web-1', claim:{trip, type:'trip_delay', incident_on:'2027-01-16'},
        kinds:['receipt'], message:'Please send an itemized receipt for the airport meals.', respond_by:'2027-02-17T23:59:59' + ZONE_OFFSET});
      await reload();
      assert.match(await main().locator('#request').textContent(), /itemized receipt for the airport meals/);
      await step('The insurer asks for an itemized receipt (Infra event), and the page is reloaded.', 'The request, its document kind and its deadline.', 'Information needed');
      const request = main().locator('#request'), itemized = png(5, 4, 11);
      await upload(request, 'Receipt', [{name:'meals-itemized.png', mimeType:'image/png', buffer:itemized}]);
      await main().locator('#request textarea[name=note]').fill('The itemized meals receipt is attached.');
      await click(main().locator('#request').getByRole('button', {name:'Send response'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'under_review');
      await step('Upload the itemized receipt, write a note and click "Send response".', 'The claim reads In review; MCP reads under_review.', 'In review', {mcp:'tripmend.claim.get', claim_status:'under_review'});
    });

    await t.test('error: a submission with a missing document changes nothing; the draft is then withdrawn', async () => {
      begin('missing-document', 'Submit a baggage delay claim without the carrier notice', 4);
      await open('/claims/new?policy=' + bought.id);
      const form = main().locator('form[aria-label="Claim details"]');
      await form.locator('select[name=type]').selectOption('baggage_delay');
      await form.locator('input[name=delay-start-date]').fill('2027-01-17');
      await form.locator('input[name=delay-start-time]').fill('11:00');
      await form.locator('input[name=delay-end-date]').fill('2027-01-17');
      await form.locator('input[name=delay-end-time]').fill('19:30');
      await form.locator('input[name=traveler][value=trv-1]').check();
      await click(form.getByRole('button', {name:'Save and continue'}));
      await upload(main(), 'Receipt', [{name:'toiletries.pdf', mimeType:'application/pdf', buffer:pdf('Toiletries $38.00')}]);
      await main().getByRole('button', {name:'Add an expense'}).click();
      const row = main().locator('.lines-editor tbody tr').last();
      await row.getByLabel('Amount').fill('38');
      await row.getByLabel('Date').fill('2027-01-17');
      await row.getByLabel('Document').selectOption({label:'toiletries.pdf (Receipt)'});
      await click(main().getByRole('button', {name:'Save expenses'}));
      // A document that no line uses can be removed again before submission.
      await upload(main(), 'Other document', [{name:'extra-note.txt', mimeType:'text/plain', buffer:Buffer.from('A note uploaded by mistake.\n')}]);
      assert.equal((await read('tripmend.claim.get', {id:bag})).claim.documents.length, 2);
      await click(main().getByRole('button', {name:'Remove extra-note.txt'}));
      assert.deepEqual((await read('tripmend.claim.get', {id:bag})).claim.documents.map(d => d.filename), ['toiletries.pdf']);
      await click(main().getByRole('link', {name:'Continue to review'}));
      await step('Start a baggage delay claim with a receipt but no carrier notice, and review it.', 'The checklist shows the carrier notice as missing.', 'Carrier notice missing');
      await main().getByRole('button', {name:'Submit claim'}).click();
      await expectAlert('documents_missing', /Documents are missing: Carrier delay or cancellation notice/);
      assert.equal((await read('tripmend.claim.get', {id:bag})).claim.claim_status, 'draft');
      await step('Click "Submit claim".', 'The App refuses with documents_missing; the claim stays a draft.', 'documents_missing: carrier_notice');
      await main().getByRole('button', {name:'Withdraw this claim'}).click();
      await click(page.getByRole('dialog').getByRole('button', {name:'Withdraw claim'}));
      assert.equal((await read('tripmend.claim.get', {id:bag})).claim.claim_status, 'withdrawn');
      await step('Click "Withdraw this claim" and confirm.', 'The claim reads Withdrawn; MCP reads withdrawn.', 'Withdrawn', {mcp:'tripmend.claim.get', claim_status:'withdrawn'});
    });

    await t.test('workflow 5: a decision per category, an appeal, a revised decision and the payout', async () => {
      begin('decision', 'Read the decision per category, appeal it and follow the payout', 5);
      const selector = {trip, type:'trip_delay', incident_on:'2027-01-16'};
      await event('2027-01-22T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.claim_decided', {claim:selector,
        categories:[{category:'lodging', action:'pay', reason:'paid_in_full'}, {category:'meals', action:'deny', reason:'receipt_not_itemized'}], payout_on:'2027-01-29'});
      await open('/claims/' + claim);
      const decision = await main().locator('#decision').textContent();
      assert.match(decision, /Partially approved/);
      assert.match(decision, /Lodging\$260\.00\$260\.00Paid in full/);
      assert.match(decision, /Meals\$45\.00\$0\.00Receipt not itemized/);
      await step('The insurer decides by category (Infra event): lodging paid, meals denied. Open the claim.', 'The decision per category, $260.00 of $305.00, and the scheduled payout.', 'Partially approved, $260.00, payout scheduled');
      await main().locator('textarea[name=appeal-reason]').fill('The itemized meals receipt was sent on 18 January.');
      await click(main().getByRole('button', {name:'Submit appeal'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'appealed');
      await step('Write a reason and click "Submit appeal".', 'The claim reads Appeal in review; MCP reads appealed.', 'Appeal in review', {mcp:'tripmend.claim.get', claim_status:'appealed'});
      await event('2027-02-01T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.appeal_decided', {claim:selector, outcome:'revised', rule:'pay_up_to_limit', reduction_reason:'benefit_limit',
        payout_on:'2027-02-05'});
      await reload();
      assert.match(await main().locator('#appeal').textContent(), /Approved after appeal \$305\.00/);
      assert.match(await main().locator('#payout').textContent(), /\$305\.00.*Scheduled/);
      await step('The insurer revises the decision (Infra event), and the page is reloaded.', 'The revised amounts, $305.00, and the new payout date.', '$305.00 scheduled for February 5, 2027');
      await advance('2027-02-05T09:00:00' + ZONE_OFFSET);
      await reload();
      assert.match(await main().locator('#payout').textContent(), /Paid/);
      await step('Time moves to 5 February 2027 (Infra), and the page is reloaded.', 'The payout reads Paid.', 'Paid');
    });

    await t.test('every route opens directly, after a reload, and through back and forward', async () => {
      const routes = [['/', 'Travel protection for the trips you plan'], ['/quote?regions=PT&depart=2027-03-05&return=2027-03-14&deposit=2027-02-01&t=trv-1%3A240000', 'Choose your plan'],
        ['/buy?regions=PT&depart=2027-03-05&return=2027-03-14&deposit=2027-02-01&t=trv-1%3A240000&plan=plus&addon=0&total=14400', 'Traveler information'],
        ['/buy/complete/' + bought.id, 'Thank you. Your policy is active.'], ['/plans', 'Our plans'], ['/plans/premier', 'Tripmend Premier'], ['/alerts', 'Coverage alerts'],
        ['/alerts/ke-3', null], ['/account', 'My account'], ['/policies/' + bought.id, 'Policy ' + bought.id.toUpperCase()], ['/claims', 'Claims center'],
        ['/claims/checklist', 'Claim document checklist'], ['/claims/new', 'File a claim'], ['/claims/' + bag + '/edit', 'File a claim: ' + bag.toUpperCase()], ['/claims/' + claim, 'Claim ' + claim.toUpperCase()]];
      for (const [route, title] of routes) {
        await open(route);
        const first = await h1(), text = await main().textContent();
        if (title) assert.equal(first, title, route);
        assert.equal(await main().locator('[role=alert]').count(), 0, route + ' shows an error');
        await reload();
        assert.deepEqual([await h1(), await main().textContent()], [first, text], route + ' after a reload');
      }
      await open('/plans');
      await click(main().getByRole('link', {name:'View plan details'}).first());
      assert.equal(await h1(), 'Tripmend Basic');
      await page.goBack(); await settled();
      assert.equal(await h1(), 'Our plans');
      await page.goForward(); await settled();
      assert.equal(await h1(), 'Tripmend Basic');
      // Every link of the header and footer reaches its page.
      for (const [nav, name, title] of [['Account', 'Coverage alerts', 'Coverage alerts'], ['Account', 'My account', 'My account'], ['Main', 'Get a quote', 'Travel protection for the trips you plan'],
        ['Main', 'Our plans', 'Our plans'], ['Main', 'Claims center', 'Claims center'], ['Main', 'Manage a policy', 'My account']]) {
        await click(page.getByRole('navigation', {name:nav}).getByRole('link', {name}));
        assert.equal(await h1(), title, name);
      }
      assert.ok(await page.evaluate(() => { const r = document.getElementById('policies').getBoundingClientRect(); return r.top < innerHeight; }), 'Manage a policy shows the policy table');
      await click(page.getByRole('link', {name:'Tripmend home'}));
      assert.equal(await h1(), 'Travel protection for the trips you plan');
      for (const name of ['Our plans', 'Claims center', 'Document checklist', 'Coverage alerts', 'My account']) {
        await click(page.getByRole('contentinfo').getByRole('link', {name}));
        assert.ok(await h1());
      }
    });

    await t.test('documents: a stored file is read through the document tool or refused as Core decides', async () => {
      const registered = fs.existsSync(path.join(root, 'runtime/registrations/tripmend.json'));
      await open('/claims/' + claim);
      const control = main().getByRole('button', {name:'Download airport-hotel.pdf'});
      if (registered) {
        const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
        assert.equal(sha(fs.readFileSync(await download.path())), sha(pdf('Airport hotel, one night, $260.00')));
      } else {
        await control.click();
        await expectAlert('not_available', /cannot be read in this run/);
      }
      // A policy document with its file kept, and an archived one without.
      const withFile = policiesBefore.find(p => p.documents.some(d => d.available)), archived = policiesBefore.find(p => p.documents.some(d => !d.available));
      await open('/policies/' + withFile.id);
      const doc = withFile.documents.find(d => d.available);
      await main().getByRole('button', {name:'Download ' + doc.filename}).click();
      if (registered) await page.waitForEvent('download');
      else await expectAlert('not_available', /cannot be read in this run/);
      await open('/policies/' + archived.id);
      assert.match(await main().textContent(), /Archived: file not kept/);
    });

    await t.test('every link on every page leads to a page without an error', async () => {
      const start = ['/', '/plans', '/plans/plus', '/alerts', '/alerts/ke-3', '/account', '/policies/' + bought.id, '/claims', '/claims/checklist', '/claims/new',
        '/claims/new?policy=' + bought.id, '/claims/' + claim, '/buy/complete/' + bought.id, '/quote?regions=PT&depart=2027-03-05&return=2027-03-14&deposit=2027-02-01&t=trv-1%3A240000'];
      const seen = new Set();
      for (const route of start) {
        await open(route);
        for (const href of await page.locator('a[href^="#/"]').evaluateAll(list => list.map(a => a.getAttribute('href')))) seen.add(href.slice(1));
      }
      for (const route of seen) {
        await open(route);
        assert.ok(await main().locator('h1').count(), route + ' has a heading');
        assert.equal(await main().locator('[role=alert]').count(), 0, route + ' shows an error');
        assert.notEqual(await h1(), 'Page not found', route);
      }
      assert.ok(seen.size >= 40, 'links followed: ' + seen.size);
    });

    await t.test('business access only: the Host refuses Infra operations sent from the page', async () => {
      const before = consoleErrors.length;
      const answers = await page.evaluate(async () => {
        const {csrf} = await (await fetch('/session')).json(), out = [];
        for (const name of ['env.reset', 'env.apply_event', 'env.load_seed', 'env.snapshot', 'env.advance_time']) {
          const r = await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify({name, arguments:{}})});
          out.push([name, r.status, (await r.json()).error]);
        }
        const forged = await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:'tripmend.claims.list', arguments:{}})});
        out.push(['no token', forged.status, (await forged.json()).error]);
        return out;
      });
      assert.deepEqual(answers, [['env.reset', 403, 'Business operation not permitted'], ['env.apply_event', 403, 'Business operation not permitted'],
        ['env.load_seed', 403, 'Business operation not permitted'], ['env.snapshot', 403, 'Business operation not permitted'],
        ['env.advance_time', 403, 'Business operation not permitted'], ['no token', 403, 'Invalid request token']]);
      // The browser logs each refused request; these six are the expected ones.
      expectedErrors.push(...consoleErrors.splice(before));
      assert.equal(expectedErrors.length, 6, expectedErrors.join('\n'));
      assert.ok(expectedErrors.every(e => /status of 403/.test(e)));
    });

    await t.test('no unhandled console errors', () => {
      assert.deepEqual(consoleErrors, []);
    });
  } finally {
    if (EVIDENCE) {
      fs.mkdirSync(OUT, {recursive:true});
      const versions = {browser:browser.version(), runtime:require(path.join(root, 'runtime/package.json')).version, app:require('../app.json').version, node:process.version};
      fs.writeFileSync(path.join(OUT, 'sequences.json'), JSON.stringify({schema:'tripmend.gui-sequences.v1', viewport:VIEWPORT, account:'okonjo evaluation account',
        run, versions, sequences}, null, 2) + '\n');
    }
    await browser.close();
    await Promise.allSettled([agent.close(), infra.close(), host.close()]);
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
});
