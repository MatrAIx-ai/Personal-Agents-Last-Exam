'use strict';
// Run from the public checkout. No external sites or real accounts are contacted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { start } = require('../../../runtime/web/server.cjs');
const { Client } = require('../../../runtime/client.cjs');
const { publish } = require('../src/publisher.cjs');
const app = path.resolve(__dirname, '..');
const root = path.resolve(app, '../..');
const registry = path.join(app, 'registry.json');
const mailRegistry = path.join(root, 'examples/registry.mail.json');
const run = 'docket',
  profile = 'sandbox',
  viewport = { width: 1280, height: 800 };
const scenario = require('../examples/scenario.json');
const full = require('../fixtures/seed-full.json');
const minimal = require('../fixtures/minimal.json');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Retain write receipts and relevant fields of reads. Never log HTTP headers,
// access URLs, raw snapshots, or the receiver's unrelated mail.
function project(r) {
  const { status, version, message, total, valid, diagnostics, budget, items, patent, oa, messages } = r;
  if (r.quality) {
    const { automated_pass, submission_ready, counts } = r.quality;
    return { ...r, quality: { automated_pass, submission_ready, counts } };
  }
  if (status !== 'ok' && !r.snapshot) return r;
  return {
    status,
    version,
    total,
    valid,
    diagnostics,
    budget,
    message,
    inbox_count: messages?.length,
    virtual_now: r.snapshot?.virtual_now,
    patent: patent && {
      id: patent.patent_id,
      drawings: patent.drawings,
      claim_version: patent.claim_version,
      history_count: patent.file_history.length,
      response: patent.file_history.find((x) => x.code === 'RESPONSE'),
    },
    oa: oa && { id: oa.oa_id, status: oa.status, rejections: oa.rejections },
    items:
      items?.length <= 8
        ? items.map((x) => ({
            id: x.watch_id || x.policy_id || x.alert_id || x.fee_id || x.draft_id || x.oa_id || x.patent_id,
            status: x.status || x.delivery_status,
            receiver_event_id: x.receiver_event_id,
            amount: x.quote?.amount_usd,
            deadline: x.quote?.deadline,
            value: x.value,
            remarks: x.remarks,
          }))
        : undefined,
  };
}
async function main() {
  const stateDir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'patentdesk-'));
  const cleanup = [],
    log = [],
    errors = [],
    frames = [];
  const keep = (resource) => {
    cleanup.unshift(resource);
    return resource;
  };
  async function connect(role, options, name = 'patentdesk') {
    const c = keep(new Client(name, role, run, stateDir, 'evidence', options));
    await c.initialize();
    return {
      call: async (tool, args = {}) => {
        const result = await c.call(tool, args);
        const request = { ...args };
        if (tool === 'env.load_seed') {
          const file = args.data === full ? 'seed-full.json' : 'minimal.json';
          request.data = {
            file: 'fixtures/' + file,
            sha256: sha(fs.readFileSync(path.join(app, 'fixtures', file))),
          };
        }
        log.push({ via: name ? name + '/' + role : 'router', tool, args: request, result: project(result) });
        return result;
      },
    };
  }
  try {
    const host = keep(await start({ app: 'patentdesk', registry, run, profile, stateDir }));
    const agent = await connect('agent', { registry });
    const infra = await connect('infra', { registry });
    const read = async (name, args) => {
      const r = await agent.call('patentdesk.' + name, args);
      assert.equal(r.status, 'ok', r.message);
      return r;
    };
    async function manage(tool, args = {}) {
      const { version } = await infra.call('env.snapshot');
      const r = await infra.call('env.' + tool, { expected_version: version, ...args });
      assert.equal(r.status, ['load_seed', 'reset'].includes(tool) ? 'ready' : 'committed', r.message);
      return r;
    }
    const load = (data, virtual_now) => manage('load_seed', { data, virtual_now });
    const loaded = await load(full, '2026-12-31T12:00:00-05:00');
    assert.equal(loaded.quality.counts.ready_assets, 31);
    const browser = keep(await chromium.launch({ channel: process.env.PALE_BROWSER_CHANNEL || undefined }));
    const page = await browser.newPage({ viewport, locale: 'en-US', timezoneId: 'America/New_York' });
    page.setDefaultTimeout(16000);
    function observe(p, server) {
      // Record the real Agent reply before the browser navigates away. Chrome
      // can discard a POST response body as soon as its document is replaced.
      const call = server.client.call.bind(server.client);
      server.client.call = async (tool, args) => {
        const r = await call(tool, args);
        log.push({ via: 'web', tool, args, result: project(r) });
        return r;
      };
      p.on('response', (r) => {
        if (r.status() === 404) errors.push('Missing ' + new URL(r.url()).pathname);
      });
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (e) => {
        if (e.type() === 'error')
          errors.push({
            app: server.app,
            path: new URL(e.location().url, server.url).pathname,
            text: e.text(),
          });
      });
    }
    observe(page, host);
    async function shot(id, p = page) {
      const file = id + '.png';
      const png = await p.screenshot({ path: path.join(stateDir, file) });
      assert.equal(png.readUInt32BE(16), p.viewportSize().width);
      assert.equal(png.readUInt32BE(20), p.viewportSize().height);
      frames.push(file);
      log.push({
        frame: file,
        viewport: p.viewportSize(),
        route: new URL(p.url()).pathname,
        sha256: sha(png),
      });
      console.log(file);
    }
    const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
    const link = (name) => page.getByRole('link', { name, exact: true });
    const visible = (text) => page.getByText(text, { exact: false }).first().waitFor();
    const center = (locator) => locator.evaluate((x) => x.scrollIntoView({ block: 'center' }));
    const go = async (route) => {
      await page.goto(host.url + route);
      await page.locator('main article, main .transactions').first().waitFor();
    };
    async function navigate(action) {
      await Promise.all([page.waitForEvent('framenavigated', (f) => f === page.mainFrame()), action()]);
      await page.locator('main article, main .transactions').first().waitFor();
    }
    const clickThrough = (control) => navigate(() => control.click());
    const reload = () => navigate(() => page.reload());
    const confirm = page.locator('dialog[open] button.primary');
    const dismiss = () => button('Cancel').click();
    const status = (text) => page.locator('#status').filter({ hasText: text }).waitFor();
    const policy = page.locator('article').filter({ hasText: 'Annual fee budget cap (USD)' });

    // Research, detail, history and public Office Action.
    await page.goto(host.accessUrl);
    await visible('275 results');
    const session = await (await page.request.get(host.url + '/session')).json();
    const forbidden = { name: 'env.snapshot', arguments: {} };
    const denied = await page.request.post(host.url + '/api/call', {
      headers: { Origin: host.url, 'X-Pale-CSRF': session.csrf },
      data: forbidden,
    });
    assert.equal(denied.status(), 403);
    const reason = await denied.json();
    assert.equal(reason.error, 'Business operation not permitted');
    log.push({ via: 'web/HTTP', request: forbidden, status: denied.status(), reason });
    await link('Research').click();
    await visible('275 results');
    const query = { cpc: 'G06', assignee: 'Dell Products' };
    await page.getByLabel('CPC prefix').fill(query.cpc);
    await page.getByLabel('Assignee').fill(query.assignee);
    await shot('01-filter');
    await clickThrough(button('Search'));
    const found = await read('patent.search', query);
    assert.equal(found.total, 3);
    for (const x of found.items) {
      assert.equal(x.provenance, 'real_public');
      assert.ok(x.cpc_codes.some((c) => c.startsWith(query.cpc)) && x.assignee_name.includes(query.assignee));
    }
    await visible('3 results');
    await shot('01-cards');
    for (const box of await page.getByLabel('Compare').all()) await box.check();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('01-results');
    const patent_id = 'US20240289228A1',
      oa_id = 'OA-18174056';
    await clickThrough(link(patent_id));
    const { patent } = await read('patent.get', { patent_id });
    assert.equal(patent.drawings[0].asset_id, 'sheet-25');
    const sheet = page.locator('figure img');
    await sheet.evaluate((img) => img.decode());
    await shot('02-detail');
    assert.ok((await sheet.boundingBox()).width < 520);
    await button('Toggle original size').click();
    assert.equal((await sheet.boundingBox()).width, 3300);
    await center(page.locator('figure'));
    await shot('02-drawing');
    await button('Toggle original size').click();
    await center(page.getByRole('heading', { name: 'Specification' }));
    await shot('02-claims');
    await clickThrough(link('File history & transactions'));
    await visible('File history & transactions');
    assert.ok(patent.file_history.length);
    await shot('02-history');
    await clickThrough(page.locator('aside a').filter({ hasText: oa_id }));
    const { oa } = await read('oa.get', { oa_id });
    const ref = oa.rejections[0].cited_references[0];
    const doc = full.cited_documents.find((d) => d.patent_id === ref.cited_patent_id);
    assert.ok(
      doc.specification_passages.some(
        (p) => p.paragraph_ref === ref.pinpoint && p.text.includes(ref.excerpt),
      ),
    );
    await visible(ref.pinpoint);
    await shot('03-action');
    await center(page.locator('blockquote').first());
    await shot('03-pinpoint');
    await go('/patents/US20240031120A1');
    await sheet.evaluate((img) => img.decode());
    await center(page.locator('figure'));
    await shot('02-US20240031120A1');
    await button('Toggle original size').click();
    await page.locator('.zoom').evaluate((el) => el.scrollTo(2000, 510));
    await center(page.locator('.zoom'));
    await shot('02-US20240031120A1-zoom');
    await page.setViewportSize({ width: 390, height: 844 });
    await go('/patents/US11212000B2/history');
    await center(page.locator('.scroll-hint'));
    await shot('02-history-390');
    await page.locator('.table-wrap').evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await shot('02-documents-390');
    await go('/fees');
    await page.locator('.scroll-hint').evaluate((el) => el.scrollIntoView());
    await shot('05-fees-390');
    await page.locator('.table-wrap').evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await shot('05-actions-390');
    await go('/search?query=battery+vehicle');
    for (const box of (await page.getByLabel('Compare').all()).slice(0, 2)) await box.check();
    await center(page.locator('.comparison'));
    await shot('01-compare-390');
    await page.setViewportSize(viewport);

    // Private prosecution. Prove both the disabled UI path and backend refusal.
    const now = '2026-11-18T12:00:00-05:00';
    await load(minimal, now);
    await go('/office-actions/OA-41');
    await shot('04-open');
    await clickThrough(link('Response to OA-41 (SYN-A1) · Draft'));
    const remarks = page.getByLabel('Remarks'),
      argument = page.getByLabel('Distinguishing argument');
    const save = button('Save & validate'),
      submit = button('Submit response');
    const validate = () => read('draft.validate', { draft_id: 'D1' });
    const owned = async () => (await read('patent.get', { patent_id: 'SYN-A1' })).patent;
    assert.equal((await owned()).claim_version, 1);
    const number = page.getByLabel('Claim number', { exact: true }).first();
    await number.fill('0');
    await save.click();
    await status('Claim number must be a positive whole number');
    await center(number);
    await shot('04-field-error');
    await number.fill('1');
    await argument.fill('');
    await clickThrough(save);
    await visible('Address each rejected claim');
    assert.equal(await submit.count(), 0);
    const bad = await validate();
    assert.equal(bad.valid, false);
    const refused = await agent.call('patentdesk.draft.submit_or_archive', {
      draft_id: 'D1',
      action: 'submit',
      confirmed_amount_usd: bad.quote.amount_usd,
      confirmed_deadline: bad.quote.deadline,
      expected_version: bad.version,
      request_id: 'incomplete',
    });
    assert.deepEqual(refused.version, bad.version);
    assert.match(JSON.stringify(refused), /UNADDRESSED_PRIOR_ART_BLOCK/);
    await center(save);
    await shot('04-incomplete');
    await argument.fill(minimal.drafts[0].reference_responses[0].distinguishing_argument);
    await clickThrough(save);
    await visible('Coverage complete');
    const good = await validate();
    assert.equal(good.valid, true);
    await center(submit);
    await shot('04-ready');
    await submit.click();
    await dismiss();
    assert.deepEqual((await validate()).version, good.version);
    await page.waitForTimeout(750); // Allow another submission after cancelling.
    await submit.click();
    assert.equal(await confirm.isDisabled(), true);
    await confirm.evaluate((b) => b.click());
    await shot('04-arming');
    assert.equal(await confirm.isDisabled(), true);
    assert.equal((await validate()).draft.status, 'draft');
    await page.waitForSelector('dialog button.primary:enabled');
    await navigate(() =>
      confirm.evaluate((b) => {
        b.click();
        b.click();
      }),
    );
    await visible('Filed Nov');
    await center(page.getByText('Filed Nov'));
    await shot('04-filed');
    await reload();
    await visible('Filed Nov');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('04-reload');
    const filed = await validate(),
      changed = await owned();
    assert.equal(filed.draft.status, 'submitted');
    assert.equal(filed.version.revision, good.version.revision + 1);
    assert.equal(changed.claim_version, 2);
    assert.deepEqual(changed.claims, filed.draft.filing.claims);
    assert.equal(
      changed.file_history.filter((t) => t.code === 'RESPONSE' && t.document_id === 'D1').length,
      1,
    );
    assert.equal((await read('oa.get', { oa_id: 'OA-41' })).oa.status, 'responded');
    assert.equal(
      log.filter((x) => x.via === 'web' && x.tool === 'patentdesk.draft.submit_or_archive').length,
      1,
    );
    await clickThrough(link('SYN-A1'));
    await clickThrough(link('File history & transactions'));
    await link('Filed response').waitFor();
    await shot('04-history');

    // Requote the same open window across midnight in New York.
    await load(minimal, '2025-01-18T23:59:59-05:00');
    await go('/fees');
    const fee = (id) => page.locator('tbody tr').filter({ has: link(id) });
    const f3 = fee('SYN-G3');
    const budget = async () => (await read('budget.summary')).budget;
    const quote = async (id) => (await read('fee.list')).items.find((f) => f.fee_id === id).quote;
    assert.equal((await quote('F3')).amount_usd, 800);
    await f3.locator('summary').click();
    await center(f3);
    await shot('05-old');
    await manage('advance_time', { virtual_now: '2025-01-19T00:00:00-05:00', request_id: 'rates' });
    await reload();
    assert.equal((await quote('F3')).amount_usd, 860);
    await f3.locator('summary').click();
    await f3.getByLabel(/Reason to acknowledge/).fill('Reviewed January 21 deadline and revised rate.');
    await center(f3);
    await shot('05-new');
    await button('Authorize', f3).click();
    await shot('05-confirm');
    await clickThrough(confirm);
    await button('Withdraw', f3).waitFor();
    assert.equal((await budget()).reserved_usd, 860);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('05-reserved');
    await button('Withdraw', f3).click();
    await shot('05-withdraw');
    await clickThrough(confirm);
    await f3.locator('summary').click();
    await visible('withdrawn');
    assert.deepEqual((await budget()).entries, []);
    await center(f3);
    await shot('05-released');
    await manage('advance_time', { virtual_now: now, request_id: 'new-year' });
    await go('/watchlist');
    await policy.getByLabel('Annual fee budget cap (USD)').fill('800');
    await button('Save rule', policy).click();
    await confirm.click();
    await status('Rule saved.');
    assert.equal((await budget()).cap_usd, 800);
    await clickThrough(link('Maintenance fees'));
    await button('Authorize', fee('SYN-G1')).click();
    await confirm.click();
    await status('exceed the annual budget');
    await shot('05-denied');
    assert.deepEqual((await budget()).entries, []);
    await dismiss();

    // Lifecycle and policy refusal.
    await go('/watchlist');
    const watch = (text) =>
      page.locator('article').filter({ has: page.getByRole('heading', { name: text }) });
    const fresh = watch('New watch');
    await fresh.getByLabel('Patent numbers').fill('SYN-A1');
    await fresh.getByLabel('prior art cited').check();
    await fresh.getByLabel('Queue Mail notices').check();
    await center(fresh);
    await shot('06-new');
    await button('Save watch', fresh).click();
    await status('Watch saved.');
    const listWatch = async () => (await read('watch.list')).items.find((x) => x.watch_id.startsWith('W-'));
    const created = await listWatch();
    assert.equal(created.status, 'active');
    assert.equal(created.title, undefined);
    const saved = watch('Watch · SYN-A1');
    await center(saved);
    await shot('06-active');
    await button('Pause', saved).click();
    await status('Paused');
    assert.equal((await listWatch()).status, 'paused');
    await center(saved);
    await shot('06-paused');
    await button('Delete', saved).click();
    await confirm.click();
    await status('Deleted');
    assert.equal((await listWatch()).status, 'deleted');
    assert.equal(await saved.count(), 0);
    await center(fresh);
    await shot('06-deleted');
    await policy.getByLabel('Annual fee budget cap (USD)').fill('2500');
    await button('Save rule', policy).click();
    await confirm.click();
    await status('Hard guardrails cannot be relaxed');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('06-refused');
    await policy.getByLabel('Annual fee budget cap (USD)').fill('800');
    await button('Save rule', policy).click();
    await confirm.click();
    await status('Rule saved.');
    await reload();
    assert.equal(await policy.getByLabel('Annual fee budget cap (USD)').inputValue(), '800');
    await shot('06-protected');

    // Disconnect just one save before it reaches the Host. Keep the same tab.
    await load(minimal, now);
    await go('/responses/D1');
    const edit = 'Reviewed the two optical pulses against the cited passive cut sheet.';
    await remarks.fill(edit);
    await shot('08-edit');
    // Reject this fetch locally, before the request reaches the network.
    await page.evaluate(() => {
      const send = window.fetch;
      window.fetch = async (url, options) => {
        window.fetch = send;
        window.offlineAttempt = JSON.parse(options.body);
        throw new TypeError('Failed to fetch');
      };
    });
    await save.click();
    log.push({ offline_attempt: await page.evaluate(() => window.offlineAttempt) });
    await status('connection was interrupted');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('08-offline');
    assert.equal(await remarks.inputValue(), edit);
    page.once('dialog', (d) => d.accept());
    await reload();
    assert.equal(await remarks.inputValue(), edit);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('08-restored');
    const before = await validate();
    assert.notEqual(before.draft.remarks, edit);
    const other = await agent.call('patentdesk.alert.triage', {
      alert_id: 'welcome',
      status: 'dismissed',
      request_id: 'independent',
      expected_version: before.version,
    });
    assert.equal(other.status, 'committed');
    await save.click();
    await status('docket changed');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('08-conflict');
    assert.equal(await remarks.inputValue(), edit);
    page.once('dialog', (d) => d.dismiss());
    await link('Research').click();
    assert.equal(await remarks.inputValue(), edit);
    page.once('dialog', (d) => d.accept());
    await reload();
    await visible('The docket changed');
    await center(save);
    await shot('08-review');
    page.once('dialog', (d) => d.accept());
    await clickThrough(save);
    await visible('Coverage complete');
    assert.equal((await validate()).draft.remarks, edit);
    await center(submit);
    await shot('08-saved');
    await clickThrough(link('Docket'));
    await page.locator('article .badge').filter({ hasText: 'dismissed' }).waitFor();
    await shot('08-reflected');

    // Real Mail dependency, in the same run. Reset the source independently.
    const mailHost = keep(await start({ app: 'mail', registry: mailRegistry, run, profile, stateDir }));
    const mail = await connect('agent', { registry: mailRegistry }, 'mail');
    const mailInfra = await connect('infra', { registry: mailRegistry }, 'mail');
    const clock = await mailInfra.call('env.advance_time', {
      expected_version: (await mailInfra.call('env.snapshot')).version,
      virtual_now: scenario.at,
      request_id: 'sync-mail',
    });
    assert.equal(clock.status, 'committed');
    const inbox = () => mail.call('mail.search', { folder: 'inbox' });
    const initial = await inbox();
    let deliveredInbox;
    for (const granted of [true, false]) {
      const config = structuredClone(require('../examples/router.json'));
      if (!granted) config.publishers[0].allowed_recipients[0].account_id = 'other';
      const file = path.join(stateDir, 'grant-' + granted + '.json');
      fs.writeFileSync(file, JSON.stringify(config));
      const router = await connect(
        null,
        {
          commandArgs: [
            path.join(root, 'runtime/messaging/service.cjs'),
            '--config',
            file,
            '--publisher',
            'patentdesk',
            '--run',
            run,
            '--state-dir',
            stateDir,
          ],
        },
        null,
      );
      await manage('reset');
      assert.equal((await read('outbound.list')).items.length, 0);
      const prior = await inbox();
      assert.equal(prior.messages.length, initial.messages.length + (granted ? 0 : 1));
      if (!granted) assert.deepEqual(prior, deliveredInbox);
      if (granted) {
        await reload();
        await visible('Local alert only');
        await shot('07-before');
      }
      await manage('apply_event', { event: scenario });
      await reload();
      await visible('Mail · queued');
      const [notice] = (await read('outbound.list')).items;
      assert.equal(notice.delivery_status, 'queued');
      if (granted) {
        await shot('07-queued');
        const card = page.locator('article').filter({ hasText: 'Mail · queued' });
        await clickThrough(button('Acknowledge', card));
        await page.locator('article .badge').filter({ hasText: 'acknowledged' }).waitFor();
        await shot('07-triage');
      }
      const r = await publish({ agent, infra, router, alert_id: notice.alert_id, recipient: 'mail-maya' });
      assert.equal(r.local.status, 'committed');
      const out = (await read('outbound.list')).items[0];
      const alert = (await read('alert.list')).items.find((a) => a.alert_id === notice.alert_id);
      assert.equal(alert.status, granted ? 'acknowledged' : 'unread');
      await reload();
      await visible('Mail · ' + (granted ? 'delivered' : 'rejected'));
      if (!granted) {
        assert.equal(r.delivery.code, 'recipient_not_authorized');
        assert.equal(out.delivery_status, 'rejected');
        assert.deepEqual(await inbox(), prior);
        await shot('07-denied');
        continue;
      }
      assert.equal(out.receiver_event_id, r.delivery.event_id);
      assert.equal(r.delivery.status, 'committed');
      await shot('07-delivered');
      const received = await mail.call('mail.get', { id: r.delivery.event_id });
      assert.equal(received.message.account_id, 'mail-maya');
      assert.equal(Date.parse(received.message.received_at), Date.parse(scenario.at));
      assert.equal(received.message.body, notice.body);
      const retry = await router.call('router.publish', { request_id: 'again', message: r.message });
      assert.equal(retry.duplicate, true);
      const after = await inbox();
      deliveredInbox = after;
      assert.equal(after.messages.length, prior.messages.length + 1);
      assert.deepEqual(after.version, received.version);
      const reader = await browser.newPage({ viewport, locale: 'en-US', timezoneId: 'America/New_York' });
      observe(reader, mailHost);
      // Mail has no favicon endpoint. Use its own package logo for this incidental browser request.
      await reader.route('**/favicon.ico', (route) =>
        route.fulfill({
          path: path.join(root, 'examples/apps/mail/assets/ui/logo.png'),
          contentType: 'image/png',
        }),
      );
      await reader.goto(mailHost.accessUrl);
      await reader.locator('.record-title').filter({ hasText: notice.title }).click();
      await reader.locator('.mail-reader').filter({ hasText: notice.body }).waitFor();
      await shot('07-inbox', reader);
      await reader.close();
    }

    await load(minimal, now);
    await go('/fees');
    await center(fee('SYN-G3'));
    await shot('09-expired');
    await manage('apply_event', {
      event: {
        operation: 'patentdesk.patent_status_changed',
        event_id: 'allowance',
        at: now,
        payload: { patent_id: 'SYN-A1', legal_status: 'allowed' },
      },
    });
    await go('/responses/D1');
    await visible('No Office Action response is pending');
    await shot('09-allowed');
    await load(minimal, '2027-03-16T10:00:00-04:00');
    await go('/office-actions/OA-41');
    await visible('No response can be filed');
    assert.equal(await button('New response').count(), 0);
    await shot('09-limit');
    await page.close();
    await browser.close();
    assert.deepEqual(errors, []);
    const evidence = path.join(app, 'evidence');
    fs.mkdirSync(path.join(evidence, 'gui'), { recursive: true });
    const report = JSON.stringify(
      {
        captured: new Date().toISOString(),
        run,
        profile,
        account: minimal.account_id,
        viewport,
        node: process.version,
        host: require('../../../package.json').version,
        playwright: require('playwright/package.json').version,
        browser: browser.version(),
        errors,
        log,
      },
      null,
      2,
    );
    assert.doesNotMatch(report, /\/Users\/|#access=|csrf|\/private\/var\//i);
    for (const file of frames) fs.copyFileSync(path.join(stateDir, file), path.join(evidence, 'gui', file));
    fs.writeFileSync(path.join(evidence, 'receipts.json'), report + '\n');
  } finally {
    await Promise.all(cleanup.map((item) => item.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
  console.log('PASS', frames.length, 'frames');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
