'use strict';
// Browser tests of Tripmend's web pages in Chromium, through the public Web Host and
// the okonjo evaluation account. In one pass they:
//   - run the ordered sequences of workflows 1 to 5 and of the five error cases with the
//     pages' own controls, and read each page write back through a separate MCP connection;
//   - apply insurer and carrier events and time through Infra, then reload the page;
//   - open every route directly, after a reload, and through back and forward;
//   - send Infra operations from the page, which the Host refuses;
//   - check the points of the implementation review of 28 December 2026: no purchase or
//     submission from a double click, typed values kept, place and focus kept, a lost
//     answer named, plain messages, outcome colours, region names, page widths and
//     photographs that load;
//   - check the two points of the re-review of 29 December 2026: a field nobody typed in
//     shows what is stored, and a time that ends a sentence has one full stop;
//   - check the three points of the re-review of 30 December 2026: a field changed here and
//     elsewhere keeps what was typed and says what changed, "Send response" saves both its
//     parts in one press, and the claim form's Back and "Continue this claim" keep typed text;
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
  const consoleErrors = [], expectedErrors = [], lostAnswerErrors = [];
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
  async function back() { const b = await renders(); await page.goBack(); await rendered(b); }
  async function forward() { const b = await renders(); await page.goForward(); await rendered(b); }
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
    if (EVIDENCE) {
      // Pictures load lazily and decode after the page renders; without this wait a screenshot shows empty frames.
      await page.evaluate(() => Promise.all([...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; })
        .map(i => i.decode().catch(() => null))));
      fs.mkdirSync(OUT, {recursive:true}); await page.screenshot({path:path.join(OUT, file), type:'jpeg', quality:80});
    }
    sequence.steps.push({step:n, screenshot:file, route:new URL(page.url()).hash, action, expected, observed, state});
  }
  const agree = () => main().locator('input[name=agree]').check();
  const attest = () => main().locator('input[name=attest]').check();
  const value = selector => main().locator(selector).first().inputValue();
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  // True when the element is inside the window: the place on the page was kept after a save.
  const inView = locator => locator.evaluate(x => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  // True when nothing on the page scrolls sideways: the page itself, a panel or a table frame.
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.panel, .table-wrap, .facts, .record-head')].every(x => x.scrollWidth <= x.clientWidth + 1));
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
      assert.doesNotMatch(await main().textContent(), /\(pre_existing\)/);
      assert.ok(await main().locator('.eyebrow-on-dark').count(), 'the tagline on the photograph has a solid label');
      assert.match(await page.getByRole('contentinfo').textContent(), /Tripmend is a fictional insurer/);
      assert.doesNotMatch(await page.getByRole('contentinfo').textContent(), /testing/);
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
      await form.locator('input[name="cost-trv-2"]').fill('30000');
      await form.getByRole('button', {name:'Get a quote'}).click();
      await expectAlert('form', /trip cost from \$0\.01 to \$25,000\.00/);
      await form.locator('input[name="cost-trv-2"]').fill('2,400.00');
      await step('Fill in the quote form: Portugal, 15 to 24 January 2027, two travelers insuring $2,400.00 each, first deposit on 28 December 2026.',
        'The form holds the trip.', 'Two travelers checked, $2,400.00 each');
      await click(form.getByRole('button', {name:'Get a quote'}));
      assert.equal(await h1(), 'Choose your plan');
      const plus = main().locator('article[data-plan=plus]');
      assert.equal(await plus.locator('.price').textContent(), '$288.00');
      await back();
      assert.deepEqual([await value('select[name=region]'), await value('input[name=departure]'), await value('input[name="cost-trv-2"]')], ['PT', '2027-01-15', '2,400.00'],
        'Back from the quote shows the form as it was filled in');
      await forward();
      assert.equal(await h1(), 'Choose your plan');
      await step('Click "Get a quote".', 'The three plans for the trip; Plus costs $288.00 for two travelers.', 'Plus $288.00');
      await plus.locator('input[name=addon-plus]').check();
      assert.equal(await plus.locator('.price').textContent(), '$403.20');
      await plus.locator('details summary').click();
      await step('Switch on Cancel for Any Reason on Plus and open its benefits.', 'The total becomes $403.20.', 'Plus $403.20');
      await click(plus.getByRole('button', {name:'Buy Plus'}));
      assert.equal(await h1(), 'Traveler information');
      assert.equal(await main().locator('[data-total]').textContent(), '$403.20');
      assert.ok(await main().getByRole('button', {name:'Buy now'}).isDisabled(), '"Buy now" waits for the confirmation box');
      await step('Click "Buy now" on Plus.', 'Step 2, traveler information, with the total and the masked card.', 'Total price $403.20');
      await agree();
      await click(main().getByRole('button', {name:'Buy now'}));
      assert.equal(await h1(), 'Thank you. Your policy is active.');
      const {policy} = await read('tripmend.policy.get', {id:nextPolicy});
      assert.deepEqual([policy.plan, policy.addon, policy.waiver, policy.premium_paid_cents, policy.regions, policy.departure_date], ['plus', true, true, 40320, ['PT'], '2027-01-15']);
      bought = policy;
      await step('Tick the confirmation box and click "Buy now".', 'The confirmation with the policy number; the same policy reads back over MCP.', `${nextPolicy.toUpperCase()}: plus, add-on, waiver, 40320 cents`,
        {mcp:'tripmend.policy.get', id:nextPolicy, premium_paid_cents:policy.premium_paid_cents, addon:policy.addon, waiver:policy.waiver});
      await click(main().getByRole('link', {name:'Go to My account'}));
      assert.match(await main().locator('#policies tbody tr').first().textContent(), new RegExp(nextPolicy.toUpperCase()));
      await step('Click "Go to My account".', 'The new policy heads the policies table.', nextPolicy.toUpperCase() + ' listed first');
    });

    await t.test('review 1 and 4: Back after a purchase asks before a second policy, and a double click on "Buy now" buys nothing', async () => {
      await back();
      await back();
      assert.equal(await h1(), 'Traveler information');
      assert.match(await main().locator('.summary-card').textContent(), new RegExp('You already have policy ' + bought.id.toUpperCase()));
      await agree();
      await main().getByRole('button', {name:'Buy now'}).click();
      const dialog = page.getByRole('dialog');
      assert.match(await dialog.textContent(), /Buying again creates a second policy/);
      // Re-review point 2: the "p.m." of the time is the sentence's only full stop.
      const once = /bought on \d\d\/\d\d\/\d{4} at \d{1,2}:\d\d [ap]\.m\. Buying again creates a second policy/;
      for (const text of [await main().locator('.summary-card').textContent(), await dialog.textContent()]) {
        assert.match(text, once);
        assert.doesNotMatch(text, /\.\./);
      }
      await dialog.getByRole('button', {name:'Go back'}).click();
      assert.equal((await read('tripmend.policies.list')).policies.length, policiesBefore.length + 1);
      // The reviewer's steps: 1280 by 900 pixels, scrolled by 164, and two clicks 300 ms apart on Premier's "Buy now".
      await page.setViewportSize({width:1280, height:900});
      await open('/quote?regions=PT&depart=2027-03-05&return=2027-03-14&deposit=2026-12-28&t=trv-1%3A240000%2Ctrv-2%3A240000');
      await page.evaluate(() => window.scrollTo(0, 164));
      const box = await main().getByRole('button', {name:'Buy Premier'}).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      const before = await renders();
      await page.mouse.click(x, y);
      await page.waitForTimeout(300);
      await page.mouse.click(x, y);
      await rendered(before);
      await page.waitForTimeout(300);
      await settled();
      assert.equal(await h1(), 'Traveler information');
      assert.equal((await read('tripmend.policies.list')).policies.length, policiesBefore.length + 1, 'the double click bought nothing');
      // Playwright's two separate clicks each count as a first click, so the second may tick the box;
      // a person's double click would not. Either way the button does nothing while the box is clear.
      await main().locator('input[name=agree]').uncheck();
      await main().getByRole('button', {name:'Buy now'}).click({force:true});
      await page.waitForTimeout(300);
      assert.equal((await read('tripmend.policies.list')).policies.length, policiesBefore.length + 1, 'no purchase without the box ticked');
      await page.setViewportSize(VIEWPORT);
    });

    const otherPolicy = 'pol-' + (policiesBefore.length + 2);
    await t.test('workflow 3: change the dates, add a $900.00 cost for $54.00, and cancel another policy in its free look', async () => {
      begin('change', 'Change a policy before departure and cancel one in its free-look period', 3);
      await open('/policies/' + bought.id);
      assert.ok(await fits(), 'the policy page and its manage panels fit at 1440 pixels');
      await page.setViewportSize({width:1024, height:900});
      assert.ok(await fits(), 'the policy page and its manage panels fit at 1024 pixels');
      await page.setViewportSize(VIEWPORT);
      await step('Open the new policy.', 'The policy before departure, with its forms.', await h1());
      const dates = main().locator('form[aria-label="Change trip dates"]'), cost = main().locator('form[aria-label="Add a trip cost"]');
      await cost.locator('input[name=amount]').fill('900');
      await cost.locator('input[name=deposit]').fill('2026-12-02');
      await dates.locator('input[name=departure]').fill('');
      await dates.getByRole('button', {name:'Save new dates'}).click();
      await expectAlert('form', /Enter the new departure date as month, day and year/);
      await dates.locator('input[name=departure]').fill('2027-01-16');
      await dates.locator('input[name=return]').fill('2027-01-25');
      await click(dates.getByRole('button', {name:'Save new dates'}));
      assert.equal((await read('tripmend.policy.get', {id:bought.id})).policy.departure_date, '2027-01-16');
      assert.match(await main().textContent(), /01\/16\/2027 to 01\/25\/2027/);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role') + ': ' + document.activeElement.textContent),
        'status: Your new dates are saved: 01/16/2027 to 01/25/2027.');
      assert.ok(await scrolled() > 0 && await inView(dates.getByRole('button', {name:'Save new dates'})) && await inView(dates.locator('[role=status]')),
        'saving keeps the place on the page and shows the confirmation');
      assert.equal(await cost.locator('input[name=amount]').inputValue(), '900', 'saving the dates keeps the trip cost typed in the other form');
      await step('Change the dates to 16 to 25 January 2027 and save.', 'The policy shows the new dates and a confirmation; MCP reads the same.', '01/16/2027 to 01/25/2027', {mcp:'tripmend.policy.get', departure_date:'2027-01-16'});
      assert.match(await cost.locator('.premium-line').textContent(), /Added premium: \$54\.00.*standard layer/);
      await step('Enter an excursion of $900.00 paid on 2 December 2026.', 'The added premium, $54.00, and that this cost has no waiver.', await cost.locator('.premium-line').textContent());
      await click(cost.getByRole('button', {name:'Add trip cost for $54.00'}));
      assert.match(await main().locator('[role=status]').textContent(), /Trip cost added: \$900\.00 for .+, for an added premium of \$54\.00/);
      const layers = (await read('tripmend.policy.get', {id:bought.id})).policy.layers;
      assert.deepEqual(layers.slice(-1).map(l => [l.amount_cents, l.base_premium_cents + l.addon_premium_cents, l.waiver]), [[90000, 5400, false]]);
      await step('Click "Add trip cost for $54.00".', 'A third cost layer appears; MCP reads $900.00 at $54.00 without the waiver.', '3 layers', {mcp:'tripmend.policy.get', layer:layers.at(-1).id});
      // A second policy, bought through the same pages, is cancelled in its free look.
      await open('/quote?regions=JM&depart=2027-02-10&return=2027-02-17&deposit=2026-12-20&t=trv-1%3A120000');
      await click(main().getByRole('button', {name:'Buy Basic'}));
      await agree();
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
      assert.equal(await dates.locator('input[name=departure]').inputValue(), '2027-01-17', 'the reload keeps the date typed');
      assert.match(await dates.locator('[role=status]').textContent(), /What you typed is still here/);
      await step('Click "Reload this page".', 'The page shows the cost added over MCP, and the typed departure stays in the form.', '4 cost layers, departure 2027-01-17 kept');
    });

    await t.test('re-review 1: a field nobody typed in shows what is stored after a reload, after Back and on an older page', async () => {
      const lines = async () => (await read('tripmend.claim.get', {id:'cl-7'})).claim.lines;
      // An agent changes the amount of one expense on claim CL-7 over MCP.
      async function agentSets(lineId, cents, n) {
        const patch = (await lines()).map(({id, category, traveler_id, amount_cents, date, document_id}) =>
          ({id, category, traveler_id, amount_cents:id === lineId ? cents : amount_cents, date, document_id}));
        const r = await agent.call('tripmend.claim.update', {id:'cl-7', patch:{lines:patch}, expected_version:await version(), request_id:'mcp-lines-' + n});
        assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      }
      const stored = async () => (await lines()).map(l => l.amount_cents);
      const shown = () => main().locator('.lines-editor tbody tr').evaluateAll(rows => rows.map(r => r.querySelector('[aria-label=Amount]').value));
      const claimsLink = page.locator('[data-nav=claims]');
      // a) A refused save, then "Reload this page": the agent's $63.00 shows, and saving again keeps it.
      await open('/claims/cl-7/edit');
      assert.deepEqual(await shown(), ['53.00', '76.00', '43.00']);
      await agentSets('ln-18', 6300, 1);
      await main().getByRole('button', {name:'Save expenses'}).click();
      await expectAlert('stale_version', /nothing was saved/);
      await click(main().getByRole('button', {name:'Reload this page'}));
      assert.deepEqual(await shown(), ['63.00', '76.00', '43.00'], 'the reload shows the stored amount');
      await click(main().getByRole('button', {name:'Save expenses'}));
      assert.deepEqual(await stored(), [6300, 7600, 4300], 'saving again keeps the agent\'s amount');
      // b) Claims, an agent's change, then Back: the agent's $73.00 shows, and "Continue to review" does not write $63.00 over it.
      await click(claimsLink);
      await agentSets('ln-18', 7300, 2);
      await back();
      assert.deepEqual(await shown(), ['73.00', '76.00', '43.00'], 'Back shows the stored amount');
      await click(main().getByRole('button', {name:'Continue to review'}));
      assert.deepEqual(await stored(), [7300, 7600, 4300], 'continuing writes nothing older');
      // A field the user changed is kept on its own row after a row is removed, while the others show what is stored.
      await open('/claims/cl-7/edit');
      const rows = main().locator('.lines-editor tbody tr');
      await rows.first().getByRole('button', {name:'Remove this expense'}).click();
      await rows.first().getByLabel('Amount').fill('80');
      await agentSets('ln-20', 4500, 3);
      await click(claimsLink);
      await back();
      assert.deepEqual(await shown(), ['80', '45.00'], 'the typed amount stays with its expense, and the other shows the stored amount');
      // c) Without an agent: POL-14 open twice in the history, new dates saved on the later page, then Back twice.
      await open('/policies/pol-14');
      const dates = main().locator('form[aria-label="Change trip dates"]'), cost = main().locator('form[aria-label="Add a trip cost"]');
      await cost.locator('input[name=amount]').fill('250');
      await click(claimsLink);
      await open('/policies/pol-14');
      await dates.locator('input[name=departure]').fill('2027-01-20');
      await dates.locator('input[name=return]').fill('2027-01-24');
      await click(dates.getByRole('button', {name:'Save new dates'}));
      await back();
      await back();
      assert.match(await main().textContent(), /01\/20\/2027 to 01\/24\/2027/);
      assert.deepEqual([await dates.locator('input[name=departure]').inputValue(), await dates.locator('input[name=return]').inputValue()], ['2027-01-20', '2027-01-24'],
        'the earlier page\'s form shows the new dates');
      assert.equal(await cost.locator('input[name=amount]').inputValue(), '250', 'the cost typed on the earlier page is kept');
      // The later sequences show POL-14 and CL-7, so both go back to the seed's values.
      await agentSets('ln-18', 5300, 4);
      await agentSets('ln-20', 4300, 5);
      const r = await agent.call('tripmend.policy.update', {id:'pol-14', kind:'dates', departure_date:'2027-01-09', return_date:'2027-01-13',
        expected_version:await version(), request_id:'mcp-dates-back'});
      assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      assert.deepEqual(await stored(), [5300, 7600, 4300]);
    });

    await t.test('re-review 2, point 1: a return date changed both here and over MCP keeps what was typed and names the stored date after "Reload this page"', async () => {
      // A reload empties the page's memory of typed values, so the earlier test leaves nothing here.
      await reload();
      await open('/policies/pol-14');
      const dates = main().locator('form[aria-label="Change trip dates"]'), shown = async () => [await dates.locator('input[name=departure]').inputValue(),
        await dates.locator('input[name=return]').inputValue()];
      await dates.locator('input[name=return]').fill('2027-01-25');
      const r = await agent.call('tripmend.policy.update', {id:'pol-14', kind:'dates', departure_date:'2027-01-10', return_date:'2027-01-20',
        expected_version:await version(), request_id:'mcp-dates-meanwhile'});
      assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      await dates.getByRole('button', {name:'Save new dates'}).click();
      await expectAlert('stale_version', /nothing was saved/);
      await click(main().getByRole('button', {name:'Reload this page'}));
      assert.deepEqual(await shown(), ['2027-01-10', '2027-01-25'], 'the departure nobody typed in shows the stored date, and the typed return date is kept');
      await expectAlert('changed_meanwhile', /What you typed is still shown: check it before you save\.The return date in Tripmend is now 01\/20\/2027\.$/);
      // The user has read what changed and saves the typed return date.
      await click(dates.getByRole('button', {name:'Save new dates'}));
      const {policy} = await read('tripmend.policy.get', {id:'pol-14'});
      assert.deepEqual([policy.departure_date, policy.return_date], ['2027-01-10', '2027-01-25']);
      // The later sequences show POL-14, so it goes back to the seed's dates.
      const restored = await agent.call('tripmend.policy.update', {id:'pol-14', kind:'dates', departure_date:'2027-01-09', return_date:'2027-01-13',
        expected_version:await version(), request_id:'mcp-dates-back-2'});
      assert.equal(restored.status, 'committed', JSON.stringify(restored).slice(0, 300));
      await reload();
    });

    await t.test('error: a purchase whose confirmed premium is out of date buys nothing', async () => {
      begin('premium', 'A purchase with a changed trip cost and the old total', 2);
      await open('/quote?regions=IT&depart=2027-03-01&return=2027-03-08&deposit=2026-12-29&t=trv-1%3A240000%2Ctrv-2%3A240000');
      await click(main().getByRole('button', {name:'Buy Premier'}));
      assert.equal(await main().locator('[data-total]').textContent(), '$408.00');
      await step('Choose Premier for a trip to Italy.', 'Traveler information with the total $408.00.', '$408.00');
      await main().getByLabel('Trip cost for Amara Okonjo').fill('3000');
      await agree();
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

    await t.test('review 19: a 400-character word in an appeal wraps on the page', async () => {
      const open_ = claimsBefore.find(c => c.claim_status === 'decided' && c.appeal_open);
      assert.ok(open_, 'the account has a decided claim whose appeal is open');
      const r = await agent.call('tripmend.claim.appeal', {expected_version:await version(), request_id:'mcp-long-word', id:open_.id, reason:'Reference ' + 'R'.repeat(400) + '.'});
      assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      await open('/claims/' + open_.id);
      assert.match(await main().locator('#appeal').textContent(), /R{400}/);
      assert.ok(await fits(), 'the claim page does not scroll sideways');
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
      await back();
      await forward();
      assert.equal(await value('textarea[name=description]'), 'Flight LK 214 to Lisbon left 26 hours late.', 'Back and Forward keep the description');
      assert.equal(await value('select[name=type]'), 'trip_delay');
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
      assert.ok(await fits(), 'the expenses table shows every control without scrolling');
      await click(main().getByRole('button', {name:'Save expenses'}));
      const lines = (await read('tripmend.claim.get', {id:claim})).claim.lines;
      assert.deepEqual(lines.map(l => [l.category, l.amount_cents]), [['lodging', 26000], ['meals', 4500]]);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role') + ': ' + document.activeElement.textContent), 'status: Your expenses are saved.');
      assert.ok(await scrolled() > 0 && await inView(main().getByRole('button', {name:'Save expenses'})) && await inView(main().locator('.lines-editor [role=status]')),
        'saving keeps the place on the page and shows the confirmation');
      await step('Add lodging $260.00 and meals $45.00, each with its receipt, and save.', 'The expense lines are stored; MCP reads them.', 'lodging 26000, meals 4500',
        {mcp:'tripmend.claim.get', lines:lines.map(l => l.id)});
      await click(main().getByRole('button', {name:'Continue to review'}));
      assert.match(await main().locator('.checklist-card').textContent(), /verified by the carrier/);
      assert.ok(await main().getByRole('button', {name:'Submit claim'}).isDisabled(), '"Submit claim" waits for the statement');
      await step('Click "Continue to review".', 'Step 4 with the payout account; the carrier notice is satisfied by the verified delay.', 'Carrier notice verified by the carrier');
      await attest();
      await click(main().getByRole('button', {name:'Submit claim'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'submitted');
      await step('Tick the statement and click "Submit claim".', 'The claim page reads Submitted; MCP reads submitted.', 'Submitted', {mcp:'tripmend.claim.get', claim_status:'submitted'});
      await event('2027-01-18T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.info_requested', {info_request_id:'ir-web-1', claim:{trip, type:'trip_delay', incident_on:'2027-01-16'},
        kinds:['receipt'], message:'Please send an itemized receipt for the airport meals.', respond_by:'2027-02-17T23:59:59' + ZONE_OFFSET});
      await reload();
      assert.match(await main().locator('#request').textContent(), /itemized receipt for the airport meals/);
      assert.match(await main().locator('#request').textContent(), /Respond by: February 17, 2027 at 11:59 p\.m\.(?!\.)/);
      await step('The insurer asks for an itemized receipt (Infra event), and the page is reloaded.', 'The request, its document kind and its deadline.', 'Information needed');
      const request = main().locator('#request'), itemized = png(5, 4, 11);
      await main().locator('#request textarea[name=note]').fill('The itemized meals receipt is attached.');
      await upload(request, 'Receipt', [{name:'meals-itemized.png', mimeType:'image/png', buffer:itemized}]);
      assert.equal(await value('#request textarea[name=note]'), 'The itemized meals receipt is attached.', 'an upload keeps the note typed');
      await click(main().locator('#request').getByRole('button', {name:'Send response'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'under_review');
      await step('Write a note, upload the itemized receipt and click "Send response".', 'The claim reads In review; MCP reads under_review.', 'In review', {mcp:'tripmend.claim.get', claim_status:'under_review'});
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
      await click(main().getByRole('button', {name:'Continue to review'}));
      await step('Start a baggage delay claim with a receipt but no carrier notice, and review it.', 'The checklist shows the carrier notice as missing.', 'Carrier notice missing');
      await attest();
      await main().getByRole('button', {name:'Submit claim'}).click();
      await expectAlert('documents_missing', /Documents are missing: Carrier delay or cancellation notice/);
      assert.equal((await read('tripmend.claim.get', {id:bag})).claim.claim_status, 'draft');
      await step('Tick the statement and click "Submit claim".', 'The App refuses with documents_missing; the claim stays a draft.', 'documents_missing: carrier_notice');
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
      await upload(main().locator('#appeal-form'), 'Receipt', [{name:'meals-itemized-copy.png', mimeType:'image/png', buffer:png(5, 4, 12)}]);
      assert.equal(await value('textarea[name=appeal-reason]'), 'The itemized meals receipt was sent on 18 January.', 'an upload keeps the appeal reason');
      await click(main().getByRole('button', {name:'Submit appeal'}));
      assert.equal((await read('tripmend.claim.get', {id:claim})).claim.claim_status, 'appealed');
      await step('Write a reason, add a copy of the receipt and click "Submit appeal".', 'The claim reads Appeal in review; MCP reads appealed.', 'Appeal in review', {mcp:'tripmend.claim.get', claim_status:'appealed'});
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

    await t.test('review 2, 11, 12, 14 and 16: the new-claim form, its messages, kept rows and expense dates', async () => {
      // A future date left in the hidden incident field does not block a trip delay claim.
      await open('/claims/new?policy=' + bought.id);
      const form = main().locator('form[aria-label="Claim details"]');
      await form.locator('select[name=type]').selectOption('cancellation');
      await form.locator('input[name=incident-date]').fill('2027-12-01');
      await form.locator('select[name=type]').selectOption('trip_delay');
      await form.locator('input[name=delay-start-date]').fill('2027-01-24');
      await form.locator('input[name=delay-start-time]').fill('09:00');
      await form.locator('input[name=delay-end-date]').fill('2027-01-24');
      await form.locator('input[name=delay-end-time]').fill('17:30');
      await form.locator('input[name=traveler][value=trv-2]').check();
      await click(form.getByRole('button', {name:'Save and continue'}));
      const draft = new URL(page.url()).hash.match(/claims\/([^/]+)\/edit/)[1];
      assert.equal((await read('tripmend.claim.get', {id:draft})).claim.claim_status, 'draft');
      // An upload without a file, or with a broken file, is named where the message can be seen.
      await main().getByRole('button', {name:'Upload'}).click();
      await expectAlert('form', /Choose a file to upload/);
      assert.ok(await page.evaluate(() => { const r = document.querySelector('.uploader [role=alert]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }),
        'the upload message is in view');
      await fileIn(main()).setInputFiles([{name:'broken.pdf', mimeType:'application/pdf', buffer:Buffer.from('This is not a PDF.')}]);
      await main().getByRole('button', {name:'Upload'}).click();
      await expectAlert('form', /broken\.pdf is not a readable PDF file/);
      // A row typed but not saved survives an upload and reaches the review.
      await main().getByRole('button', {name:'Add an expense'}).click();
      await main().locator('.lines-editor tbody tr').last().getByLabel('Category').selectOption({label:'Meals'});
      await main().locator('.lines-editor tbody tr').last().getByLabel('Amount').fill('12');
      await upload(main(), 'Receipt', [{name:'lunch.pdf', mimeType:'application/pdf', buffer:pdf('Lunch $12.00')}]);
      const row = main().locator('.lines-editor tbody tr').last();
      assert.equal(await main().locator('.lines-editor tbody tr').count(), 1);
      assert.equal(await row.getByLabel('Amount').inputValue(), '12', 'an upload keeps the expense typed');
      // Expense dates in the future or before the first deposit are named, and nothing is saved.
      await row.getByLabel('Document').selectOption({label:'lunch.pdf (Receipt)'});
      await row.getByLabel('Date').fill('2028-05-01');
      await main().getByRole('button', {name:'Save expenses'}).click();
      await expectAlert('form', /Expense 1: the date cannot be after today/);
      await row.getByLabel('Date').fill('1900-01-01');
      await main().getByRole('button', {name:'Save expenses'}).click();
      await expectAlert('form', /Expense 1: the date cannot be before the first trip deposit/);
      assert.deepEqual((await read('tripmend.claim.get', {id:draft})).claim.lines, []);
      await row.getByLabel('Date').fill('2027-01-24');
      await click(main().getByRole('button', {name:'Continue to review'}));
      assert.match(await main().locator('.total-line').textContent(), /\$12\.00/);
      assert.deepEqual((await read('tripmend.claim.get', {id:draft})).claim.lines.map(l => [l.category, l.amount_cents, l.date]), [['meals', 1200, '2027-01-24']]);
      // A reason covered only by the add-on, on a policy without it, is named in words.
      const plain = policiesBefore.find(p => p.policy_status === 'active' && !p.addon && p.plan === 'basic');
      await open('/claims/new?policy=' + plain.id);
      const other = main().locator('form[aria-label="Claim details"]');
      await other.locator('select[name=type]').selectOption('cancellation');
      await other.locator('select[name=reason]').selectOption('change_of_plans');
      await other.locator('input[name=incident-date]').fill('2027-01-05');
      await other.locator('input[name=traveler]').first().check();
      await other.getByRole('button', {name:'Save and continue'}).click();
      await expectAlert('addon_not_purchased', /Change of plans is covered only by Cancel for Any Reason, which this policy does not include/);
      // An insured cost above the limit, sent in the address, is refused in dollars.
      await open('/quote?regions=PT&depart=2027-04-05&return=2027-04-10&deposit=2027-02-01&t=trv-1%3A3000000');
      const refusal = await main().locator('[role=alert]').first().textContent();
      assert.match(refusal, /\$25,000\.00/);
      assert.doesNotMatch(refusal, /cents/);
    });

    await t.test('review 13 and 17: outcome colours and region names', async () => {
      await open('/claims');
      const now = (await read('tripmend.claims.list')).claims;
      const tone = async id => main().locator('tbody tr').filter({has:page.getByRole('link', {name:id.toUpperCase(), exact:true})}).locator('.badge').getAttribute('class');
      const denied = now.find(c => c.claim_status === 'decided' && c.decision.outcome === 'denied');
      const approved = now.find(c => c.claim_status === 'decided' && c.decision.outcome === 'approved');
      const partly = now.find(c => ['decided', 'appeal_decided'].includes(c.claim_status) && c.decision.outcome === 'partially_approved' && c.appeal?.outcome !== 'revised');
      assert.deepEqual([await tone(denied.id), await tone(approved.id), await tone(partly.id)], ['badge badge-danger', 'badge badge-success', 'badge badge-warning']);
      await event('2027-02-05T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.event_declared', {known_event_id:'ke-web-1', name:'Hurricane Wren', kind:'named_storm',
        regions:['BS', 'TC', 'US-LA'], known_at:'2027-02-05T10:00:00' + ZONE_OFFSET});
      await open('/alerts/ke-web-1');
      const text = await main().textContent();
      assert.match(text, /Bahamas, Turks & Caicos Islands, Louisiana/);
      assert.doesNotMatch(text, /\bTC\b|US-LA/);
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
      await open('/account');
      await page.evaluate(() => window.scrollTo(0, 1015));
      const at = await scrolled();
      assert.ok(at > 900, 'My account is long enough to scroll');
      await click(main().locator('#claims tbody tr').first().getByRole('link').first());
      await back();
      assert.ok(Math.abs(await scrolled() - at) < 5, 'Back returns to the place on My account');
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

    await t.test('review 4: a purchase whose answer is lost says it may have gone through, and is not bought again without a question', async () => {
      await open('/quote?regions=GR&depart=2027-05-10&return=2027-05-17&deposit=2027-02-01&t=trv-1%3A100000');
      await click(main().getByRole('button', {name:'Buy Basic'}));
      const count = (await read('tripmend.policies.list')).policies.length, before = consoleErrors.length;
      // The Host applies the purchase, but its answer never reaches the page.
      await page.route('**/api/call', async route => {
        if (JSON.parse(route.request().postData() || '{}').name !== 'tripmend.policy.purchase') return route.continue();
        await route.fetch();
        await route.abort('failed');
      });
      await agree();
      await main().getByRole('button', {name:'Buy now'}).click();
      await expectAlert('no_answer', /the purchase may have gone through\. Check My account before you buy again/);
      await page.unroute('**/api/call');
      lostAnswerErrors.push(...consoleErrors.splice(before));
      assert.equal((await read('tripmend.policies.list')).policies.length, count + 1, 'the purchase went through');
      assert.equal(await main().getByRole('link', {name:'Check My account'}).count(), 1);
      await click(main().getByRole('button', {name:'Reload this page'}));
      assert.match(await main().locator('.summary-card').textContent(), /You already have policy/);
      await agree();
      await main().getByRole('button', {name:'Buy now'}).click();
      await page.getByRole('dialog').getByRole('button', {name:'Go back'}).click();
      assert.equal((await read('tripmend.policies.list')).policies.length, count + 1, 'no second policy without the question');
      assert.ok(lostAnswerErrors.every(e => /ERR_FAILED/.test(e)), lostAnswerErrors.join('\n'));
    });

    await t.test('review 8: the six added destinations, the home band and the plans page show photographs', async () => {
      // A placeholder is a div and a missing file never decodes, so either fails here.
      const loaded = async picture => { await picture.scrollIntoViewIfNeeded();
        return picture.evaluate(async x => x.tagName === 'IMG' && x.alt !== '' && await x.decode().then(() => x.naturalWidth > 0, () => false)); };
      for (const [n, regions] of [['DE', 'NL'], ['US-CA', 'US-NY'], ['CH', 'AU']].entries()) {
        const trip = {plan:'basic', regions, departure_date:'2027-05-10', return_date:'2027-05-17', first_deposit_date:'2027-02-01',
          addon:false, travelers:[{traveler_id:'trv-1', insured_cents:100000}]};
        const {total_cents} = await read('tripmend.quote.price', trip);
        const r = await agent.call('tripmend.policy.purchase', {...trip, confirm_premium_cents:total_cents,
          expected_version:await version(), request_id:'mcp-pictures-' + n});
        assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
        await open('/policies/' + r.id);
        const pictures = await main().locator('.record-picture').all();
        assert.equal(pictures.length, 2, regions.join(' and '));
        for (const [i, picture] of pictures.entries()) assert.ok(await loaded(picture), regions[i] + ' shows its photograph');
      }
      await open('/');
      assert.ok(await loaded(main().locator('.why-band .why-picture')), 'the home band shows its photograph');
      await open('/plans');
      assert.ok(await loaded(main().locator('.hero .hero-picture')), 'the plans page shows its photograph');
    });

    // The tests of the expenses and of "Send response" below create expense lines and documents,
    // whose numbers would shift the ones recorded in the sequences, so they run after the last
    // sequence, together with the test of the claim form.
    await t.test('re-review 2, point 1: an expense changed here and over MCP, or removed over MCP, keeps what was typed and says what changed', async () => {
      await reload();
      const lines = async () => (await read('tripmend.claim.get', {id:'cl-7'})).claim.lines;
      const amounts = async () => (await lines()).map(l => l.amount_cents);
      const shown = () => main().locator('.lines-editor tbody tr').evaluateAll(rows => rows.map(r => r.querySelector('[aria-label=Amount]').value));
      const plain = list => list.map(({id, category, traveler_id, amount_cents, date, document_id}) => ({id, category, traveler_id, amount_cents, date, document_id}));
      let n = 0;
      async function agentSends(patch) {
        const r = await agent.call('tripmend.claim.update', {id:'cl-7', patch:{lines:patch}, expected_version:await version(), request_id:'mcp-meanwhile-' + (++n)});
        assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      }
      const claimsLink = page.locator('[data-nav=claims]'), first = main().locator('.lines-editor tbody tr').first();
      // $80.00 typed here; meanwhile an agent stores $90.00 for the same expense.
      await open('/claims/cl-7/edit');
      assert.deepEqual(await amounts(), [5300, 7600, 4300]);
      await first.getByLabel('Amount').fill('80');
      await click(claimsLink);
      await agentSends(plain(await lines()).map(l => l.id === 'ln-18' ? {...l, amount_cents:9000} : l));
      await back();
      assert.deepEqual(await shown(), ['80', '76.00', '43.00'], 'the typed amount is kept');
      await expectAlert('changed_meanwhile', /Expense 1: the amount in Tripmend is now \$90\.00\.$/);
      await click(main().getByRole('button', {name:'Save expenses'}));
      assert.deepEqual(await amounts(), [8000, 7600, 4300], 'the user saves after reading what changed');
      // $70.00 typed on the first expense; meanwhile an agent removes that expense.
      await first.getByLabel('Amount').fill('70');
      await click(claimsLink);
      await agentSends(plain(await lines()).filter(l => l.id !== 'ln-18'));
      await back();
      assert.deepEqual(await shown(), ['70', '76.00', '43.00'], 'the typed expense stays on the page');
      await expectAlert('changed_meanwhile', /Expense 1 was removed from this claim in Tripmend\. What you typed in it stays here as a new expense/);
      await click(main().getByRole('button', {name:'Save expenses'}));
      assert.equal(await main().locator('[role=alert]').count(), 0, 'the save is not refused');
      assert.deepEqual((await lines()).map(l => [l.amount_cents, l.id === 'ln-18']), [[7000, false], [7600, false], [4300, false]]);
      await reload();
    });

    await t.test('re-review 2, point 3: the claim form\'s Back and "Continue this claim" keep what was typed', async () => {
      await reload();
      // File a claim: date and description typed, Back in the form, then Continue with the same policy.
      await open('/claims/new');
      await main().locator(`input[name=policy][value="${bought.id}"]`).check();
      await click(main().getByRole('button', {name:'Continue'}));
      const form = main().locator('form[aria-label="Claim details"]');
      await form.locator('input[name=incident-date]').fill('2027-01-20');
      await form.locator('textarea[name=description]').fill('The return flight was cancelled.');
      await click(form.getByRole('link', {name:'Back', exact:true}));
      await main().locator(`input[name=policy][value="${bought.id}"]`).check();
      await click(main().getByRole('button', {name:'Continue'}));
      assert.deepEqual([await value('input[name=incident-date]'), await value('textarea[name=description]')], ['2027-01-20', 'The return flight was cancelled.']);
      // CL-7: an amount typed, then Claims center, CL-7 and "Continue this claim".
      await open('/claims/cl-7/edit');
      const amount = () => main().locator('.lines-editor tbody tr').first().getByLabel('Amount');
      await amount().fill('61');
      await click(page.locator('[data-nav=claims]'));
      await click(main().getByRole('link', {name:'CL-7', exact:true}));
      await click(main().getByRole('link', {name:'Continue this claim'}));
      assert.equal(await amount().inputValue(), '61');
      await reload();
    });

    await t.test('re-review 2, point 2: "Send response" saves the expenses and the response in one press, and never says nothing was saved', async () => {
      await reload();
      await event('2027-02-05T10:00:00' + ZONE_OFFSET, 'tripmend.insurer.info_requested', {info_request_id:'ir-web-2',
        claim:{trip:{departure_on:'2026-12-04', region:'US-FL'}, type:'interruption', incident_on:'2026-12-06'}, kinds:['receipt'],
        message:'Please send the receipt for the flight home.', respond_by:'2027-03-05T23:59:59' + ZONE_OFFSET});
      const stored = async () => { const {claim} = await read('tripmend.claim.get', {id:'cl-8'}); return [claim.claim_status, claim.lines.map(l => l.amount_cents)]; };
      await open('/claims/cl-8');
      const request = main().locator('#request'), rows = request.locator('.lines-editor tbody tr');
      assert.deepEqual(await stored(), ['info_requested', [149900, 54600]]);
      // Without the requested receipt the response is refused, but the changed amount is saved, and the page says so.
      await rows.first().getByLabel('Amount').fill('1450');
      await request.locator('textarea[name=note]').fill('The receipt for the flight home follows.');
      await click(request.getByRole('button', {name:'Send response'}));
      await expectAlert('documents_missing', /^Your expenses are saved, but your response was not sent\. Documents are missing: Receipt\. Add them, then try again\.$/);
      assert.doesNotMatch(await request.textContent(), /nothing was (saved|changed)/i);
      assert.deepEqual(await stored(), ['info_requested', [145000, 54600]]);
      assert.equal(await rows.first().getByLabel('Amount').inputValue(), '1450.00', 'the page shows the saved amount');
      assert.equal(await value('#request textarea[name=note]'), 'The receipt for the flight home follows.', 'the note is kept');
      // With the receipt, one press saves another changed amount and sends the response.
      await upload(request, 'Receipt', [{name:'flight-home.pdf', mimeType:'application/pdf', buffer:pdf('Flight home $520.00')}]);
      await rows.nth(1).getByLabel('Amount').fill('520');
      await click(request.getByRole('button', {name:'Send response'}));
      assert.deepEqual(await stored(), ['under_review', [145000, 52000]]);
      assert.match(await main().locator('[role=status]').first().textContent(), /Your response was sent/);
      await reload();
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
