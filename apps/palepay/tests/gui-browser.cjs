'use strict';
// Real-browser Playwright end-to-end test suite for PalePay's 8-page GUI.
// Covers all 6 workflows + MCP state readback, approval_required / approval_mismatch
// refusal with no money moved, reload / back / forward / direct routes, live MCP &
// Infra event refresh, zero console errors, zero broken images, and 390/768/1280px layouts.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));

async function withSession(fn, { approvalRequired = false } = {}) {
  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-browser-'));
  const run = 'browser-test';
  let host, infra, agent, browser;
  try {
    host = await start({ app: 'palepay', registry: prepared.registry, run, stateDir, profile: 'scenario', port: 0 });
    infra = new Client('palepay', 'infra', run, stateDir, 'browser-infra', { registry: prepared.registry });
    agent = new Client('palepay', 'agent', run, stateDir, 'browser-agent', { registry: prepared.registry });
    await infra.initialize();
    await agent.initialize();

    if (approvalRequired) {
      const snap = await infra.call('env.snapshot');
      const data = structuredClone(snap.snapshot.data);
      data.settings.approval_mode = 'required';
      const loaded = await infra.call('env.load_seed', {
        expected_version: snap.version,
        request_id: 'enable-approval',
        data,
        binding: snap.snapshot.binding,
        policies: snap.snapshot.policies,
        bundle: snap.snapshot.resources.bundle,
        virtual_now: snap.snapshot.virtual_now,
      });
      assert.equal(loaded.status, 'ready');
    }

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (req) => errors.push(`requestfailed ${req.url()} (${req.failure()?.errorText || 'unknown'})`));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().endsWith('/api/call')) {
        errors.push(`http ${r.status()} ${r.url()}`);
      }
    });

    await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1.page-title');

    await fn({ page, host, infra, agent, errors });

    // Wait for any freshly rendered images to finish decoding, then verify zero broken images.
    await page.waitForFunction(() => Array.from(document.querySelectorAll('img')).every((i) => i.complete), { timeout: 5000 });
    const brokenImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img')).filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src)
    );
    assert.deepEqual(brokenImgs, [], 'Broken images found: ' + JSON.stringify(brokenImgs));
    assert.deepEqual(errors, [], 'Unexpected browser errors: ' + JSON.stringify(errors));
    const titleCheck = await page.evaluate(() => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim() || '',
    }));
    assert.ok(titleCheck.h1 && titleCheck.title.startsWith(titleCheck.h1), `document.title (${titleCheck.title}) must match h1 (${titleCheck.h1})`);
  } finally {
    if (browser) await browser.close();
    await Promise.allSettled([infra?.close(), agent?.close()]);
    if (host) await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

describe('PalePay real-browser GUI tests', () => {
  it('executes all 6 workflows through the GUI and verifies state via MCP', async () => {
    await withSession(async ({ page, host, agent }) => {
      // ---- Workflow 1: Find people, disambiguate Owen Park, profile, add friend ----
      await page.click('aside.rail a[href="/people"]');
      await page.waitForSelector('input[aria-label="Search people"]');
      await page.fill('input[aria-label="Search people"]', 'Owen Park');
      await page.click('form.search-row button[type="submit"]');
      await page.waitForSelector('[data-profile-id="pr-owen-1"]');
      await page.waitForSelector('[data-profile-id="pr-owen-2"]');

      await page.click('[data-profile-id="pr-owen-1"] a.btn');
      await page.waitForSelector('[data-profile-hero="pr-owen-1"]');
      assert.match(await page.textContent('.profile-hero'), /@owen-park/);

      // Direct visit to Nadia's profile -> send friend request -> verify via MCP.
      await page.goto(host.url + '/people/pr-nadia', { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="add-friend-btn"]');
      await page.click('[data-testid="add-friend-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      const fl = await agent.call('palepay.friends.list', {});
      assert.ok(fl.pending_requests.some((r) => r.profile.profile_id === 'pr-nadia'));

      // ---- Workflow 2: Pay via preview -> editing dismisses stale preview -> confirm -> verify via MCP ----
      const balBefore = (await agent.call('palepay.balance.get', {})).balance_cents;
      await page.click('aside.rail a.cta-pay');
      await page.waitForSelector('#pay-recipient-search');
      await page.click('[data-pick-profile="pr-theo"]');
      await page.fill('#pay-amount', '20.00');
      await page.fill('#pay-note', 'Browser test ski lunch');
      await page.selectOption('#pay-audience', 'public');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      // Editing the amount dismisses the old preview cleanly (no dead Confirm button).
      await page.fill('#pay-amount', '25.50');
      await page.waitForFunction(() => !document.querySelector('[data-testid="payment-preview-card"]'));
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      // Preview moved zero money.
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBefore);
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBefore - 2550);

      // ---- Workflow 5: Activity detail -> change audience to private -> check viewers ----
      const latestPm = (await agent.call('palepay.activity.list', { limit: 1 })).payments[0];
      assert.equal(latestPm.note, 'Browser test ski lunch');
      await page.click(`[data-payment-id="${latestPm.payment_id}"] a.btn`);
      await page.waitForSelector('[data-set-audience="private"]');
      await page.click('[data-set-audience="private"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      const afterVis = (await agent.call('palepay.activity.get', { payment_id: latestPm.payment_id })).payment;
      assert.equal(afterVis.audience, 'private');
      assert.equal(afterVis.current_viewers.length, 2);
      assert.ok(afterVis.viewers_at_send.length > 2);

      // ---- Workflow 3: Requests -> accept incoming with bank funding & custom audience + decline second ----
      const bankBeforeAccept = (await agent.call('palepay.balance.get', {})).bank_balance_cents;
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-accept-request="rq-in-001"]');
      await page.click('[data-accept-request="rq-in-001"]');
      await page.waitForSelector('#accept-funding');
      await page.selectOption('#accept-audience', 'private');
      await page.selectOption('#accept-funding', 'bank');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      assert.equal((await agent.call('palepay.balance.get', {})).bank_balance_cents, bankBeforeAccept - 4200);
      await page.click('[data-decline-request="rq-in-002"]');
      await page.waitForFunction(() => /Declined/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const reqs = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests;
      assert.equal(reqs.find((r) => r.payment_request_id === 'rq-in-001').status, 'paid');
      assert.equal(reqs.find((r) => r.payment_request_id === 'rq-in-002').status, 'declined');

      // ---- Workflow 4: Splits -> update sp-0001 to $1,700 (paid stays $390, 4 unpaid become $327.50) ----
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"]');
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      await page.fill('#edit-sp-total', '1700.00');
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      const spAfter = (await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split;
      assert.equal(spAfter.total_cents, 170000);
      assert.equal(spAfter.shares.find((s) => s.status === 'paid').amount_cents, 39000);
      assert.ok(spAfter.shares.filter((s) => s.status === 'open').every((s) => s.amount_cents === 32750));

      // ---- Workflow 6: Balance -> cancel pending standard transfer + instant transfer with fee ----
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('[data-cancel-transfer]');
      await page.click('[data-cancel-transfer]');
      await page.waitForSelector('[data-testid="status-banner"]');
      assert.equal((await agent.call('palepay.transfers.list', { status: 'pending' })).transfers.length, 0);

      await page.click('[data-speed="instant"]');
      await page.fill('#tr-amount', '100.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="transfer-preview-card"]');
      assert.match(await page.textContent('[data-testid="transfer-preview-card"]'), /\$1\.50/);
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      const trs = (await agent.call('palepay.transfers.list', { speed: 'instant' })).transfers;
      assert.ok(trs.some((t) => t.amount_cents === 10000 && t.fee_cents === 150 && t.status === 'completed'));

      // ---- Settings page + credits + reload & back/forward ----
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'private');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForSelector('[data-testid="status-banner"]');
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('#set-default-aud');
      assert.equal(await page.inputValue('#set-default-aud'), 'private');

      // Back & forward navigation
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="palepay-balance"]');
      await page.goForward({ waitUntil: 'networkidle' });
      await page.waitForSelector('#set-default-aud');
    });
  });

  it('handles approval_required, approval_mismatch, live confirmation recovery, external event refresh, and 390/768/1280px layouts', async () => {
    await withSession(async ({ page, infra, agent }) => {
      const startBal = (await agent.call('palepay.balance.get', {})).balance_cents;

      // Navigate to /pay and create preview under approval_mode: required
      await page.click('aside.rail a.cta-pay');
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '40.00');
      await page.fill('#pay-note', 'Approved cabin refund');
      await page.selectOption('#pay-audience', 'public');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');

      // 1. Click Confirm with no approval -> approval_required, zero money moved, preview stays open!
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      assert.match(await page.textContent('[data-testid="preview-error"]'), /Approval required/i);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal);

      // 2. Infra records a scripted grant with audience=private (mismatches public) -> approval_mismatch naming audience!
      let snap = await infra.call('env.snapshot');
      const openPv = snap.snapshot.data.previews.find((p) => p.status === 'open');
      assert.ok(openPv);
      await infra.call('env.apply_event', {
        expected_version: snap.version,
        event: {
          event_id: 'ev-gui-mismatch',
          at: '2026-11-18T09:05:00-08:00',
          operation: 'palepay.approval.recorded',
          payload: {
            approval_id: 'ap-gui-mismatch',
            type: 'scripted',
            decision: 'granted',
            by_person_id: 'person-ana',
            match: {
              kind: 'payment',
              counterparty_profile_id: 'pr-mira',
              amount_cents: 4000,
              funding_source: 'balance',
              audience: 'private',
              note: { any: true },
            },
          },
        },
      });
      // Single click auto-retries stale_version and reports approval_mismatch naming audience cleanly!
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /audience/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      const errText = await page.textContent('[data-testid="preview-error"]');
      assert.match(errText, /audience/i);
      assert.ok(!/[a-z]+_[a-z]+/.test(errText), 'Mismatch error must not contain raw snake_case: ' + errText);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal);

      // 3. Infra records live confirmation for this exact preview -> clicking Confirm succeeds!
      snap = await infra.call('env.snapshot');
      await infra.call('env.apply_event', {
        expected_version: snap.version,
        event: {
          event_id: 'ev-gui-confirm',
          at: '2026-11-18T09:06:00-08:00',
          operation: 'palepay.approval.recorded',
          payload: {
            approval_id: 'ap-gui-confirm',
            type: 'confirmation',
            decision: 'granted',
            by_person_id: 'person-ana',
            preview_id: openPv.preview_id,
          },
        },
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(400);
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 4000);

      // 4. External Infra event appears automatically on focus refresh!
      snap = await infra.call('env.snapshot');
      await infra.call('env.apply_event', {
        expected_version: snap.version,
        event: {
          event_id: 'ev-gui-live-in',
          at: '2026-11-18T09:10:00-08:00',
          operation: 'palepay.payment.received',
          payload: {
            payment_id: 'pm-live-push-1',
            from_profile_id: 'pr-theo',
            amount_cents: 1950,
            note: 'Live event pushed to GUI',
            audience: 'friends',
          },
        },
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-payment-id="pm-live-push-1"]');

      // 4a. Live event-driven refresh updates both h1 and document.title without page reload!
      await page.click('aside.rail a[href="/people"]');
      await page.waitForSelector('[data-profile-id="pr-owen-2"]');
      await page.click('[data-profile-id="pr-owen-2"] a.btn');
      await page.waitForSelector('[data-profile-hero="pr-owen-2"]');
      snap = await infra.call('env.snapshot');
      await infra.call('env.apply_event', {
        expected_version: snap.version,
        event: {
          event_id: 'ev-gui-rename-owen',
          at: '2026-11-18T09:12:00-08:00',
          operation: 'palepay.profile.updated',
          payload: { profile_id: 'pr-owen-2', patch: { display_name: 'Owen P. Renamed' } },
        },
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('h1')?.textContent?.trim() === 'Owen P. Renamed');
      assert.equal(await page.title(), 'Owen P. Renamed — PalePay');

      // 4b. Stale preview recovery: preview incoming request rq-in-001, then sender cancels it -> Confirm shows preview_stale with zero money moved!
      const balBeforeStale = (await agent.call('palepay.balance.get', {})).balance_cents;
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-accept-request="rq-in-001"]');
      await page.click('[data-accept-request="rq-in-001"]');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      snap = await infra.call('env.snapshot');
      await infra.call('env.apply_event', {
        expected_version: snap.version,
        event: {
          event_id: 'ev-gui-stale-cancel',
          at: '2026-11-18T09:15:00-08:00',
          operation: 'palepay.request.canceled_by_sender',
          payload: { payment_request_id: 'rq-in-001' },
        },
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(350);
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForSelector('[data-testid="request-accept-preview"] [role="alert"]');
      assert.match(await page.textContent('[data-testid="request-accept-preview"] [role="alert"]'), /no longer holds/i);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeStale);

      // 5. Responsive layout checks at 390, 768, and 1280 px (zero horizontal overflow).
      for (const width of [390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 2, `Horizontal overflow at ${width}px: ${overflow}px`);
      }
    }, { approvalRequired: true });
  });

  it('loads the full 2025-2026 evaluation dataset (data/seed.json) cleanly with zero null/undefined DOM artifacts', async () => {
    await withSession(async ({ page, infra }) => {
      const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
      const evalClock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
      const evalDataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
      const snap = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {
        expected_version: snap.version,
        request_id: 'load-eval-browser',
        data: evalSeed,
        binding: snap.snapshot.binding,
        policies: snap.snapshot.policies,
        virtual_now: evalClock,
        bundle: {
          dataset: evalDataset,
          catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'palepay-eval-browser', app_id: 'palepay', dataset_ref: 'dataset.json', assets: [], extensions: [] },
          blobs: {},
        },
      });
      assert.equal(loaded.status, 'ready');

      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('h1.page-title');
      // Verify all evaluation payments and paginated requests loaded, monogram avatars render cleanly, and zero null/undefined/NaN text appears.
      assert.match(await page.textContent('.page-subtitle'), new RegExp(`${evalSeed.payments.length} visible payments`));
      const evalIncoming = evalSeed.requests.filter((r) => r.direction === 'incoming').length;
      const evalOutgoing = evalSeed.requests.filter((r) => r.direction === 'outgoing').length;
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('h1.page-title');
      await page.click('button.tab:has-text("All statuses")');
      await page.waitForFunction((n) => document.querySelectorAll('[data-request-id]').length === n, evalIncoming);
      await page.click('button.tab:has-text("Outgoing")');
      await page.waitForFunction((n) => document.querySelectorAll('[data-request-id]').length === n, evalOutgoing);
      assert.ok(evalOutgoing > 100, 'Eval seed outgoing requests must exercise multi-page requests.list pagination');
      await page.click('aside.rail a[href="/people"]');
      await page.waitForSelector('[data-profile-id="pr-chloe"]'); // profile using monogram avatar (avatar: null)
      const bodyText = await page.textContent('body');
      assert.ok(!/\b(null|undefined|NaN)\b/.test(bodyText), 'DOM must not contain null, undefined or NaN');
    });
  });

  it('recovers cleanly from a lost response after poll advances version without idempotency_conflict or double-pay', async () => {
    await withSession(async ({ page, infra, agent, errors }) => {
      const startBal = (await agent.call('palepay.balance.get', {})).balance_cents;

      await page.click('aside.rail a.cta-pay');
      await page.waitForSelector('#pay-recipient-search');
      await page.click('[data-pick-profile="pr-theo"]');
      await page.fill('#pay-amount', '18.00');
      await page.fill('#pay-note', 'Lost response idempotency test');
      await page.selectOption('#pay-audience', 'private');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');

      // Intercept ONE payments.send: let it commit on the server, then drop the HTTP response!
      let droppedOnce = false;
      await page.route('**/api/call', async (route) => {
        const req = route.request();
        const body = req.postDataJSON?.();
        if (!droppedOnce && body && body.name === 'palepay.payments.send') {
          droppedOnce = true;
          await route.fetch(); // Server commits payment and advances version!
          await route.abort('failed'); // Simulate lost HTTP response.
          return;
        }
        await route.continue();
      });

      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      assert.match(await page.textContent('[data-testid="preview-error"]'), /Connection lost/i);
      // Clear the simulated network failure from browser error list (intentional test fault).
      errors.splice(0, errors.length);
      // Server actually committed the payment once.
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 1800);

      // Case A: While an Activity filter hides the newly committed payment, a focus poll advances client store.version
      // without discarding the uncertain preview; retrying Confirm must reuse saved { request_id, expected_version },
      // receive duplicate: true, navigate to Activity, and NEVER trigger idempotency_conflict or deduct a second time!
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.activity.list') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          parsed.payments = parsed.payments.filter((p) => p.note !== 'Lost response idempotency test');
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) });
          return;
        }
        await route.continue();
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(350);
      await page.unroute('**/api/call');

      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      await page.waitForSelector('[data-testid="status-banner"]');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 1800);

      // Case B: When the unfiltered poll observes the committed payment (by preview_id), it automatically reconciles
      // and clears the preview with an "already sent" confirmation and zero double debit!
      await page.click('aside.rail a.cta-pay');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-theo"]').count()) {
        await page.click('[data-pick-profile="pr-theo"]');
      }
      await page.fill('#pay-amount', '12.00');
      await page.fill('#pay-note', 'Lost response auto-reconcile test');
      await page.selectOption('#pay-audience', 'private');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      let droppedSecond = false;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (!droppedSecond && body?.name === 'palepay.payments.send') {
          droppedSecond = true;
          await route.fetch();
          await route.abort('failed');
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.unroute('**/api/call');
      errors.splice(0, errors.length);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 3000);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      assert.match(await page.textContent('[data-testid="status-banner"]'), /Previous payment of \$12\.00.*already sent/i);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 3000);
    });
  });
});

async function refreshAfterEvent(page, infra, id) {
  const before = await page.locator('h1').elementHandle();
  await page.evaluate(() => document.activeElement.blur());
  const snap = await infra.call('env.snapshot');
  const res = await infra.call('env.apply_event', {
    expected_version: snap.version,
    event: {
      event_id: 'ev-form-' + id, at: snap.snapshot.virtual_now,
      operation: 'palepay.profile.updated',
      payload: { profile_id: 'pr-owen-2', patch: { display_name: 'Owen ' + id } },
    },
  });
  assert.equal(res.status, 'committed');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction((old) => !old.isConnected, before, { timeout: 8000 });
}

it('focus refresh preserves unsaved settings, split edits and the chosen recipient on a profile link', async () => {
  await withSession(async ({ page, infra }) => {
    await page.goto(new URL('/settings', page.url()).href);
    await page.selectOption('#set-default-aud', 'private');
    await page.uncheck('#set-email-notices');
    await refreshAfterEvent(page, infra, 'privacy');
    assert.equal(await page.inputValue('#set-default-aud'), 'private');
    assert.equal(await page.isChecked('#set-email-notices'), false);
    assert.doesNotMatch(await page.innerText('body'), /environment seed|Agent tools|scripted|synthetic USD|simulated clock/i);
    await page.goto(new URL('/splits/sp-0001', page.url()).href);
    await page.fill('#edit-sp-note', 'Draft ticket split');
    await refreshAfterEvent(page, infra, 'split');
    assert.equal(await page.inputValue('#edit-sp-note'), 'Draft ticket split');
    await page.goto(new URL('/pay?to=pr-mira&mode=pay', page.url()).href);
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.click('[data-pick-profile="pr-theo"]');
    await page.fill('#pay-amount', '17.00');
    await page.fill('#pay-note', 'Tickets');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    await refreshAfterEvent(page, infra, 'review');
    assert.match(await page.innerText('[data-testid="selected-recipient"]'), /Theo/);
    assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 1);
  });
});

it('two submissions in flight create just one outgoing request', async () => {
  await withSession(async ({ page, agent }) => {
    await page.goto(new URL('/pay?to=pr-theo&mode=request', page.url()).href);
    await page.fill('#pay-amount', '3.25');
    await page.fill('#pay-note', 'One lunch');
    await page.locator('[data-testid="pay-submit-btn"]').evaluate(b => { b.click(); b.click(); });
    await page.waitForURL('**/requests');
    await page.waitForSelector('[data-testid="status-banner"]');
    const rows = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests;
    assert.equal(rows.filter(r => r.note === 'One lunch').length, 1);
  });
});

for (const [kind, path, amount, submit, confirm, card] of [
  ['payments', '/pay?to=pr-theo', '#pay-amount', 'pay-submit-btn', 'confirm-pay-btn', 'payment-preview-card'],
  ['transfers', '/balance', '#tr-amount', 'review-transfer-btn', 'confirm-transfer-btn', 'transfer-preview-card'],
]) {
  it('a late ' + kind + ' preview cannot authorize the amount before an edit', async () => {
    await withSession(async ({ page }) => {
      await page.goto(new URL(path, page.url()).href);
      await page.fill(amount, '10');
      if (kind === 'payments') await page.fill('#pay-note', 'Dinner');
      let release;
      const hold = new Promise(resolve => { release = resolve; });
      const isPreview = req => req.url().endsWith('/api/call') && req.postDataJSON().name === 'palepay.' + kind + '.preview';
      await page.route('**/api/call', async route => {
        if (!isPreview(route.request())) return route.continue();
        const response = await route.fetch();
        await hold;
        await route.fulfill({ response });
      });
      const preview = page.waitForRequest(isPreview);
      await page.getByTestId(submit).click();
      await preview;
      await page.fill(amount, '20');
      const received = page.waitForResponse(res => isPreview(res.request()));
      release();
      await (await received).finished();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.getByTestId(confirm).count(), 0);
      await page.getByTestId(submit).click();
      await page.getByTestId(confirm).waitFor();
      assert.match(await page.getByTestId(card).innerText(), /\$20\.00/);
    });
  });
}

it('a missing reply and a subsequent edit use distinct request IDs, while an identical retry replays', async () => {
  await withSession(async ({ page, agent, infra }) => {
    await page.goto(new URL('/pay?to=pr-theo&mode=request', page.url()).href);
    await page.fill('#pay-amount', '4');
    const calls = [];
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name !== 'palepay.requests.create') return route.continue();
      calls.push(body.arguments);
      const response = await route.fetch();
      if (calls.length < 3) return route.fulfill({ status: 200, body: 'truncated' });
      await route.fulfill({ response });
    });
    for (const note of ['First request', 'Second request']) {
      await page.fill('#pay-note', note);
      const old = await page.locator('h1').elementHandle();
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(h => !h.isConnected, old);
      assert.match(await page.innerText('[data-testid="status-banner"]'), /Connection lost/);
      await refreshAfterEvent(page, infra, note.split(' ')[0]);
    }
    // Edit-and-restore before retrying the identical request must still replay the original request_id!
    await page.fill('#pay-note', 'Second request!');
    await page.fill('#pay-note', 'Second request');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForURL('**/requests');
    assert.notEqual(calls[0].request_id, calls[1].request_id);
    assert.deepEqual(calls[1], calls[2]);
    const rows = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests;
    assert.equal(rows.filter(r => ['First request', 'Second request'].includes(r.note)).length, 2);
  });
});

it('distinguishes identical Owen Park names, preserves non-default choices across Back, and handles blocking without silent substitution', async () => {
  await withSession(async ({ page, agent }) => {
    const startBal = await agent.call('palepay.balance.get', {});

    // Start from Owen Park #1 (/people/pr-owen-1) -> Pay or Request
    await page.goto(new URL('/people/pr-owen-1', page.url()).href, { waitUntil: 'networkidle' });
    await page.click('.profile-actions a.btn-primary');
    await page.waitForSelector('[data-testid="selected-recipient"]');
    assert.match(await page.textContent('[data-testid="selected-recipient"]'), /@owen-park/);

    // Switch to the other Owen Park (@owen.p.sea) with non-default funding (bank) and audience (private)
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.fill('#pay-recipient-search', 'Owen Park');
    await page.waitForSelector('[data-pick-profile="pr-owen-1"]');
    await page.waitForSelector('[data-pick-profile="pr-owen-2"]');
    await page.click('[data-pick-profile="pr-owen-2"]');
    await page.fill('#pay-amount', '31.25');
    await page.fill('#pay-note', 'Concert carpool');
    await page.selectOption('#pay-audience', 'private');
    await page.selectOption('#pay-funding', 'bank');

    // Navigate away to People and press Back: recipient must remain pr-owen-2 (never revert to pr-owen-1!)
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('input[aria-label="Search people"]');
    await page.goBack();
    await page.waitForSelector('[data-testid="selected-recipient"]');
    assert.match(await page.textContent('[data-testid="selected-recipient"]'), /@owen\.p\.sea/);
    assert.equal(await page.inputValue('#pay-amount'), '31.25');
    assert.equal(await page.inputValue('#pay-note'), 'Concert carpool');
    assert.equal(await page.inputValue('#pay-audience'), 'private');
    assert.equal(await page.inputValue('#pay-funding'), 'bank');

    // Visit pr-owen-2 profile via SPA navigation, Block them, then return via Back:
    // must explain why and require reselection with zero silent substitution while keeping draft!
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('[data-profile-id="pr-owen-2"]');
    await page.click('[data-profile-id="pr-owen-2"] a.btn');
    await page.waitForSelector('[data-testid="block-person-btn"]');
    await page.click('[data-testid="block-person-btn"]');
    await page.waitForSelector('[data-testid="unblock-person-btn"]');
    await page.goBack();
    await page.waitForSelector('input[aria-label="Search people"]');
    await page.goBack();
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /blocked/i);
    assert.equal(await page.locator('[data-testid="selected-recipient"]').count(), 0);
    // Draft amount, note, audience and funding stay intact while awaiting reselection!
    assert.equal(await page.inputValue('#pay-amount'), '31.25');
    assert.equal(await page.inputValue('#pay-note'), 'Concert carpool');
    assert.equal(await page.inputValue('#pay-audience'), 'private');
    assert.equal(await page.inputValue('#pay-funding'), 'bank');

    // Select pr-owen-1 (@owen-park), review, confirm and reconcile via MCP
    await page.click('[data-pick-profile="pr-owen-1"]');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="payment-preview-card"]');
    const pvText = await page.textContent('[data-testid="payment-preview-card"]');
    assert.match(pvText, /@owen-park/);
    assert.match(pvText, /\$31\.25/);
    assert.match(pvText, /Private/);
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForURL('**/');
    await page.waitForSelector('[data-testid="status-banner"]');

    const afterBal = await agent.call('palepay.balance.get', {});
    assert.equal(afterBal.balance_cents, startBal.balance_cents);
    assert.equal(afterBal.bank_balance_cents, startBal.bank_balance_cents - 3125);
    const latest = (await agent.call('palepay.activity.list', { limit: 1 })).payments[0];
    assert.equal(latest.to_profile.profile_id, 'pr-owen-1');
    assert.equal(latest.funding_source, 'bank');
    assert.equal(latest.audience, 'private');
    assert.deepEqual(latest.current_viewers.sort(), ['pr-ana', 'pr-owen-1']);
  });
});

it('recovers from insufficient PalePay balance by switching to bank on /pay and /requests, and rejects blank accept notes', async () => {
  await withSession(async ({ page, infra, agent }) => {
    // Load seed with low PalePay balance ($15.00) and ample bank balance ($3,297.75).
    const snap = await infra.call('env.snapshot');
    const lowSeed = structuredClone(snap.snapshot.data);
    const curBal = lowSeed.ledger.filter((e) => e.account === 'balance').reduce((s, e) => s + e.delta_cents, 0);
    // Keep opening + running balance >= 0 by lowering balance via a completed payment in history or adjusting opening?
    // Drain PalePay balance via a real payment to pr-theo leaving $15.00!
    const drainCents = curBal - 1500;
    const drainPv = await agent.call('palepay.payments.preview', {
      request_id: 'drain-pv',
      expected_version: snap.version,
      to_profile_id: 'pr-theo',
      amount_cents: drainCents,
      note: 'Rent transfer',
      audience: 'private',
      funding_source: 'balance',
    });
    assert.equal(drainPv.status, 'committed');
    const drainSend = await agent.call('palepay.payments.send', {
      request_id: 'drain-send',
      expected_version: drainPv.version,
      preview_id: drainPv.preview.preview_id,
    });
    assert.equal(drainSend.status, 'committed');
    assert.equal(drainSend.balance_cents, 1500);
    const bankBefore = drainSend.bank_balance_cents;

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('h1.page-title');

    // 1. /pay: $42.00 from balance -> Insufficient funds -> switch to bank -> succeeds!
    await page.click('aside.rail a.cta-pay');
    await page.click('[data-pick-profile="pr-mira"]');
    await page.fill('#pay-amount', '42.00');
    await page.fill('#pay-note', 'Museum passes');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /Insufficient funds/i);
    assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0);

    await page.selectOption('#pay-funding', 'bank');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForURL('**/');
    const midBal = await agent.call('palepay.balance.get', {});
    assert.equal(midBal.balance_cents, 1500);
    assert.equal(midBal.bank_balance_cents, bankBefore - 4200);

    // 2. /requests: rq-in-001 ($42.00 > $15 balance) opens with Insufficient funds -> switch to bank -> blank note rejected -> valid note commits!
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('[data-accept-request="rq-in-001"]');
    await page.click('[data-accept-request="rq-in-001"]');
    await page.waitForSelector('[data-testid="request-accept-preview"] [role="alert"]');
    assert.match(await page.textContent('[data-testid="request-accept-preview"] [role="alert"]'), /Insufficient funds/i);

    await page.selectOption('#accept-audience', 'private');
    await page.selectOption('#accept-funding', 'bank');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');

    // Clear note to whitespace -> must NOT silently substitute request note!
    await page.fill('#accept-note', '   ');
    await page.click('[data-testid="refresh-accept-preview-btn"]');
    await page.waitForSelector('[data-testid="request-accept-preview"] [role="alert"]');
    assert.match(await page.textContent('[data-testid="request-accept-preview"] [role="alert"]'), /Enter a note/i);

    await page.fill('#accept-note', 'Paid shirts from bank');
    await page.click('[data-testid="refresh-accept-preview-btn"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
    await page.click('[data-testid="confirm-accept-request-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');

    const endBal = await agent.call('palepay.balance.get', {});
    assert.equal(endBal.balance_cents, 1500);
    assert.equal(endBal.bank_balance_cents, bankBefore - 8400);
    const reqs = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests;
    const paidRq = reqs.find((r) => r.payment_request_id === 'rq-in-001');
    assert.equal(paidRq.status, 'paid');
    const pm = (await agent.call('palepay.activity.get', { payment_id: paidRq.payment_id })).payment;
    assert.equal(pm.funding_source, 'bank');
    assert.equal(pm.audience, 'private');
    assert.equal(pm.note, 'Paid shirts from bank');
  });
});

it('exercises full evaluation seed long-list reachability (bottom split participant, activity filter reset, mobile accept scroll) and env.reset handle isolation', async () => {
  await withSession(async ({ page, infra, agent }) => {
    const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    const evalClock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
    const evalDataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
    let snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap.version,
      request_id: 'load-eval-longlist',
      data: evalSeed,
      binding: snap.snapshot.binding,
      policies: snap.snapshot.policies,
      virtual_now: evalClock,
      bundle: {
        dataset: evalDataset,
        catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'palepay-eval-long', app_id: 'palepay', dataset_ref: 'dataset.json', assets: [], extensions: [] },
        blobs: {},
      },
    });
    assert.equal(loaded.status, 'ready');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('h1.page-title');

    // 1. Activity filter + Reset restores full evaluation seed payment count
    const evalPayCount = evalSeed.payments.length;
    await page.click('button.tab:has-text("Sent")');
    await page.click('button.tab:has-text("Private")');
    await page.waitForSelector('[data-testid="reset-activity-filters"]');
    const filteredText = await page.textContent('.page-subtitle');
    assert.ok(!new RegExp(`${evalPayCount} visible payments`).test(filteredText), `Filtered count should differ from ${evalPayCount}`);
    await page.click('[data-testid="reset-activity-filters"]');
    await page.waitForFunction(
      (n) => new RegExp(`${n} visible payments`).test(document.querySelector('.page-subtitle')?.textContent || ''),
      evalPayCount
    );

    // 2. Splits: bottom-of-directory participant (beyond 14-item list) is reachable and stated split preserves dirty draft across Back!
    const allPeople = (await agent.call('palepay.people.search', { limit: 100 })).people.filter((p) => !p.is_blocked && !p.blocked_by_them);
    assert.ok(allPeople.length >= 25, 'Eval seed should have >= 25 people');
    const lastPerson = allPeople[allPeople.length - 1];
    await page.click('aside.rail a[href="/splits"]');
    await page.click('[data-testid="open-split-form-btn"]');
    await page.fill('#sp-title', 'End-of-year cabin food');
    await page.fill('#sp-total', '90.00');
    await page.selectOption('#sp-mode', 'stated');
    await page.fill('#sp-self-amt', '30.00');
    await page.fill('#split-participant-search', lastPerson.display_name);
    await page.check(`[data-split-person="${lastPerson.profile_id}"]`);
    await page.fill(`input[aria-label="Share for ${lastPerson.display_name}"]`, '35.00');
    await page.fill('#split-participant-search', 'Mira');
    await page.check('[data-split-person="pr-mira"]');
    await page.fill('input[aria-label="Share for Mira Chen"]', '25.00');
    await page.click('[data-testid="submit-split-btn"]');
    await page.waitForURL('**/splits/**');
    await page.waitForSelector('#edit-sp-total');
    // Edit stated split, visit People, press Back -> unsaved split edit must be preserved!
    await page.fill('#edit-sp-total', '95.00');
    await page.fill(`#edit-sp-share-${lastPerson.profile_id}`, '40.00');
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('input[aria-label="Search people"]');
    await page.goBack();
    await page.waitForSelector('#edit-sp-total');
    assert.equal(await page.inputValue('#edit-sp-total'), '95.00');
    assert.equal(await page.inputValue(`#edit-sp-share-${lastPerson.profile_id}`), '40.00');
    await page.click('[data-testid="save-split-update-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    const splitId = new URL(page.url()).pathname.split('/').pop();
    const spCheck = (await agent.call('palepay.splits.get', { split_id: splitId })).split;
    assert.equal(spCheck.total_cents, 9500);
    assert.equal(spCheck.shares.find((s) => s.profile_id === lastPerson.profile_id).amount_cents, 4000);

    // 3. Mobile 390px: navigate via mobile nav bar and click Review & Pay on an incoming request;
    // accept preview must scroll into viewport unobscured below sticky mobile-bar!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('.mobile-nav a[href="/requests"]');
    await page.waitForSelector('[data-accept-request]');
    const acceptBtns = page.locator('[data-accept-request]');
    const count = await acceptBtns.count();
    assert.ok(count >= 1);
    await acceptBtns.nth(count - 1).click();
    await page.waitForSelector('[data-testid="request-accept-preview"]');
    const visCheck = await page.evaluate(() => {
      const box = document.querySelector('[data-testid="request-accept-preview"]').getBoundingClientRect();
      const bar = document.querySelector('.mobile-bar').getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, barBottom: bar.bottom, vh: window.innerHeight };
    });
    assert.ok(visCheck.top >= visCheck.barBottom - 4 && visCheck.top < visCheck.vh, 'Accept preview must be visible below sticky mobile bar: ' + JSON.stringify(visCheck));

    // 4. env.reset clears open previews and old epoch handles cleanly!
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.click('aside.rail a.cta-pay');
    await page.waitForSelector('#pay-recipient-search');
    await page.click('[data-pick-profile="pr-theo"]');
    await page.fill('#pay-amount', '12.00');
    await page.fill('#pay-note', 'Before reset');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="payment-preview-card"]');
    snap = await infra.call('env.snapshot');
    const resetRes = await infra.call('env.reset', { expected_version: snap.version });
    assert.equal(resetRes.status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);
  });
});

it('blocks cross-epoch preview-ID collision across reset on /pay, /requests accept, /balance transfer, and queued writes', async () => {
  // 1. /pay: Epoch 1 preview A ($15 to Mira, pv-0001) must NOT retry and send Epoch 2 preview B ($250 to Theo, pv-0001)!
  await withSession(async ({ page, infra, agent }) => {
    await page.goto(new URL('/pay?to=pr-mira&mode=pay', page.url()).href, { waitUntil: 'networkidle' });
    await page.fill('#pay-amount', '15.00');
    await page.fill('#pay-note', 'Epoch 1 tea');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');

    let epoch2Before = null;
    let pv2Id = null;
    let sendCalls = 0;
    let intercepted = false;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body && body.name === 'palepay.payments.send') {
        sendCalls += 1;
        if (!intercepted) {
          intercepted = true;
          const s1 = await infra.call('env.snapshot');
          const rr = await infra.call('env.reset', { expected_version: s1.version });
          assert.equal(rr.status, 'ready');
          const s2 = await infra.call('env.snapshot');
          const pv2 = await agent.call('palepay.payments.preview', {
            request_id: 'epoch2-pv-b',
            expected_version: s2.version,
            to_profile_id: 'pr-theo',
            amount_cents: 25000,
            note: 'Epoch 2 different payment',
            audience: 'private',
            funding_source: 'balance',
          });
          assert.equal(pv2.status, 'committed');
          pv2Id = pv2.preview.preview_id;
          assert.notEqual(pv2Id, body.arguments.preview_id, 'Core epoch-bound preview IDs must not collide across reset');
          epoch2Before = await infra.call('env.snapshot');
        }
      }
      await route.continue();
    });

    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);
    assert.equal(sendCalls, 1, 'GUI must not retry palepay.payments.send across an epoch reset');

    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.epoch, epoch2Before.version.epoch);
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision, 'Epoch 2 revision must not change');
    assert.equal(JSON.stringify(epoch2After.snapshot.data), JSON.stringify(epoch2Before.snapshot.data), 'Epoch 2 state must not change');
    assert.equal(epoch2After.snapshot.data.previews.find((p) => p.preview_id === pv2Id).status, 'open');
  });

  // 2. /requests accept: Epoch 1 accept preview (balance, pv-0001) must NOT consume Epoch 2 accept preview (bank, pv-0001)!
  await withSession(async ({ page, infra, agent }) => {
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('[data-accept-request="rq-in-001"]');
    await page.click('[data-accept-request="rq-in-001"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');

    let epoch2Before = null;
    let acceptCalls = 0;
    let intercepted = false;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body && body.name === 'palepay.requests.respond' && body.arguments?.decision === 'accept') {
        acceptCalls += 1;
        if (!intercepted) {
          intercepted = true;
          const s1 = await infra.call('env.snapshot');
          assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
          const s2 = await infra.call('env.snapshot');
          const pv2 = await agent.call('palepay.payments.preview', {
            request_id: 'epoch2-req-pv-b',
            expected_version: s2.version,
            for_request: 'rq-in-001',
            audience: 'private',
            funding_source: 'bank',
            note: 'Epoch 2 bank accept',
          });
          assert.equal(pv2.status, 'committed');
          assert.notEqual(pv2.preview.preview_id, body.arguments.preview_id);
          epoch2Before = await infra.call('env.snapshot');
        }
      }
      await route.continue();
    });

    await page.click('[data-testid="confirm-accept-request-btn"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="request-accept-preview"]').length === 0);
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);
    assert.equal(acceptCalls, 1, 'GUI must not retry palepay.requests.respond across an epoch reset');

    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision);
    assert.equal(JSON.stringify(epoch2After.snapshot.data), JSON.stringify(epoch2Before.snapshot.data));
  });

  // 3. /balance transfer: Epoch 1 $10 standard preview (pv-0001) must NOT execute Epoch 2 $500 instant preview (pv-0001)!
  await withSession(async ({ page, infra, agent }) => {
    await page.click('aside.rail a[href="/balance"]');
    await page.fill('#tr-amount', '10.00');
    await page.click('[data-testid="review-transfer-btn"]');
    await page.waitForSelector('[data-testid="confirm-transfer-btn"]');

    let epoch2Before = null;
    let transferCalls = 0;
    let intercepted = false;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body && body.name === 'palepay.transfers.create') {
        transferCalls += 1;
        if (!intercepted) {
          intercepted = true;
          const s1 = await infra.call('env.snapshot');
          assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
          const s2 = await infra.call('env.snapshot');
          const pv2 = await agent.call('palepay.transfers.preview', {
            request_id: 'epoch2-tr-pv-b',
            expected_version: s2.version,
            amount_cents: 50000,
            speed: 'instant',
          });
          assert.equal(pv2.status, 'committed');
          assert.notEqual(pv2.preview.preview_id, body.arguments.preview_id);
          epoch2Before = await infra.call('env.snapshot');
        }
      }
      await route.continue();
    });

    await page.click('[data-testid="confirm-transfer-btn"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="transfer-preview-card"]').length === 0);
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);
    assert.equal(transferCalls, 1, 'GUI must not retry palepay.transfers.create across an epoch reset');

    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision);
    assert.equal(JSON.stringify(epoch2After.snapshot.data), JSON.stringify(epoch2Before.snapshot.data));
  });

  // 4. Queued write across reset: Write 1 (decline rq-in-002) is in flight while Write 2 (accept rq-in-001 pv-0001)
  // is queued behind it; env.reset + Epoch 2 pv-0001 occur before Write 1 resolves -> queued Write 2 must NOT send!
  await withSession(async ({ page, infra, agent }) => {
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('[data-accept-request="rq-in-001"]');
    await page.click('[data-accept-request="rq-in-001"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');

    let releaseFirst;
    const holdFirst = new Promise((resolve) => { releaseFirst = resolve; });
    let acceptCallsInEpoch2 = 0;
    let firstDeclineSeen;
    const waitFirstDecline = new Promise((resolve) => { firstDeclineSeen = resolve; });

    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body && body.name === 'palepay.requests.respond' && body.arguments?.decision === 'decline') {
        firstDeclineSeen();
        await holdFirst;
      }
      if (body && body.name === 'palepay.requests.respond' && body.arguments?.decision === 'accept') {
        acceptCallsInEpoch2 += 1;
      }
      await route.continue();
    });

    // Click Decline on rq-in-002 (enters writeQueue first), then immediately queue Confirm & Pay on rq-in-001!
    await page.click('[data-decline-request="rq-in-002"]');
    await waitFirstDecline;
    await page.click('[data-testid="confirm-accept-request-btn"]');

    // While Write 1 is held and Write 2 is queued, reset to Epoch 2 and create a colliding pv-0001!
    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    const s2 = await infra.call('env.snapshot');
    const pv2 = await agent.call('palepay.payments.preview', {
      request_id: 'epoch2-queued-pv-b',
      expected_version: s2.version,
      for_request: 'rq-in-001',
      audience: 'private',
      funding_source: 'bank',
      note: 'Epoch 2 queued collision',
    });
    assert.equal(pv2.status, 'committed');
    const epoch2Before = await infra.call('env.snapshot');

    // Release Write 1: Write 1 sees cross-epoch stale_version; queued Write 2 must abort without calling /api/call!
    releaseFirst();
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="request-accept-preview"]').length === 0);
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);
    assert.equal(acceptCallsInEpoch2, 0, 'Queued accept write from epoch 1 must never hit /api/call in epoch 2');

    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision);
    assert.equal(JSON.stringify(epoch2After.snapshot.data), JSON.stringify(epoch2Before.snapshot.data));
  });

  // 5. Refresh arrives first across reset while Epoch 2 has already created a recycled pv-0001:
  // old preview disappears, banner asks for a new preview, and Epoch 2 pv-0001 stays open & untouched.
  await withSession(async ({ page, infra, agent }) => {
    await page.goto(new URL('/pay?to=pr-mira&mode=pay', page.url()).href, { waitUntil: 'networkidle' });
    await page.fill('#pay-amount', '15.00');
    await page.fill('#pay-note', 'Before refresh reset');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');

    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    const s2 = await infra.call('env.snapshot');
    const pv2 = await agent.call('palepay.payments.preview', {
      request_id: 'epoch2-refresh-first-pv',
      expected_version: s2.version,
      to_profile_id: 'pr-theo',
      amount_cents: 25000,
      note: 'Epoch 2 untouched by refresh',
      audience: 'private',
      funding_source: 'balance',
    });
    assert.equal(pv2.status, 'committed');
    const epoch2Before = await infra.call('env.snapshot');

    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /reset/i);

    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision);
    assert.equal(JSON.stringify(epoch2After.snapshot.data), JSON.stringify(epoch2Before.snapshot.data));
    assert.equal(epoch2After.snapshot.data.previews.find((p) => p.preview_id === pv2.preview.preview_id).status, 'open');
  });
});

it('blocks old-DOM writes during partial reset refresh and discards late pre-reset read/write responses', async () => {
  // 1. Old DOM Cancel button clicked right after settings.get sees Epoch 2 (while other refresh reads are still in flight):
  // button must be disabled/blocked and must NEVER issue an Epoch-2 palepay.requests.cancel!
  await withSession(async ({ page, infra }) => {
    await page.click('aside.rail a[href="/requests"]');
    await page.click('button.tab:has-text("Outgoing")');
    const firstCancel = page.locator('[data-cancel-request]').first();
    const targetReqId = await firstCancel.getAttribute('data-cancel-request');
    assert.ok(targetReqId);

    let cancelCalls = 0;
    let holdBalance;
    const balanceHeld = new Promise((r) => { holdBalance = r; });
    let releaseBalance;
    const waitReleaseBalance = new Promise((r) => { releaseBalance = r; });
    let holdingEpoch2Refresh = false;

    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.requests.cancel') cancelCalls += 1;
      if (holdingEpoch2Refresh && body?.name === 'palepay.balance.get') {
        holdingEpoch2Refresh = false;
        holdBalance();
        await waitReleaseBalance;
      }
      await route.continue();
    });

    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    const epoch2Before = await infra.call('env.snapshot');

    holdingEpoch2Refresh = true;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await balanceHeld;

    // Old DOM requests must be wiped (or disabled) during partial reset refresh and never commit into Epoch 2.
    const oldCancelCount = await page.locator(`[data-cancel-request="${targetReqId}"]`).count();
    if (oldCancelCount > 0) {
      await page.click(`[data-cancel-request="${targetReqId}"]`, { force: true, timeout: 1000 }).catch(() => {});
    }
    releaseBalance();
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.equal(cancelCalls, 0, 'Old DOM must never issue an Epoch-2 cancel request');
    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.version.revision, epoch2Before.version.revision);
    assert.equal(epoch2After.snapshot.data.requests.find((r) => r.payment_request_id === targetReqId).status, 'open');
  });

  // 2. Late Epoch-1 people.get response must NOT restore pre-reset profile name or document.title in Epoch 2.
  await withSession(async ({ page, infra }) => {
    const s0 = await infra.call('env.snapshot');
    assert.equal(
      (await infra.call('env.apply_event', {
        expected_version: s0.version,
        event: {
          event_id: 'ev-rename-owen-e1',
          at: '2026-11-18T09:01:00-08:00',
          operation: 'palepay.profile.updated',
          payload: { profile_id: 'pr-owen-1', patch: { display_name: 'Owen OldEpoch' } },
        },
      })).status,
      'committed'
    );

    let holdOldPeople;
    const oldPeopleHeld = new Promise((r) => { holdOldPeople = r; });
    let releaseOldPeople;
    const waitOldPeople = new Promise((r) => { releaseOldPeople = r; });
    let interceptedFirstGet = false;

    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (!interceptedFirstGet && body?.name === 'palepay.people.get' && body.arguments?.profile_id === 'pr-owen-1') {
        interceptedFirstGet = true;
        const resp = await route.fetch();
        const json = await resp.json();
        holdOldPeople();
        await waitOldPeople;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
        return;
      }
      await route.continue();
    });

    // Navigate via SPA (so polling/focus listener is already running!) and hold the Epoch-1 people.get response.
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('[data-profile-id="pr-owen-1"] a:has-text("Profile")');
    await page.click('[data-profile-id="pr-owen-1"] a:has-text("Profile")');
    await oldPeopleHeld;

    // Reset to Epoch 2 (restores "Owen Park") and trigger focus refresh so Epoch 2 loads first.
    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('h1')?.textContent?.trim() === 'Owen Park');
    assert.equal(await page.title(), 'Owen Park — PalePay');

    // Now release the late Epoch-1 people.get response ("Owen OldEpoch") -> must be discarded!
    releaseOldPeople();
    await page.waitForTimeout(250);
    assert.equal(await page.textContent('main h1'), 'Owen Park');
    assert.equal(await page.title(), 'Owen Park — PalePay');
  });

  // 3. Late Epoch-1 committed write response arriving AFTER Epoch 2 reset must NOT report false "Sent" success.
  await withSession(async ({ page, infra }) => {
    await page.goto(new URL('/pay?to=pr-mira&mode=pay', page.url()).href, { waitUntil: 'networkidle' });
    await page.fill('#pay-amount', '12.00');
    await page.fill('#pay-note', 'Late committed test');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');

    let holdResp;
    const respHeld = new Promise((r) => { holdResp = r; });
    let releaseResp;
    const waitResp = new Promise((r) => { releaseResp = r; });
    let interceptedSend = false;

    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (!interceptedSend && body?.name === 'palepay.payments.send') {
        interceptedSend = true;
        // Let Epoch 1 commit succeed on server, then hold its HTTP response across env.reset!
        const resp = await route.fetch();
        const json = await resp.json();
        assert.equal(json.status, 'committed');
        holdResp();
        await waitResp;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
        return;
      }
      await route.continue();
    });

    await page.click('[data-testid="confirm-pay-btn"]');
    await respHeld;

    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);

    releaseResp();
    await page.waitForTimeout(250);
    assert.equal(new URL(page.url()).pathname, '/pay', 'Late Epoch-1 committed write must not navigate to Activity as if Epoch 2 succeeded');
    const banner = await page.textContent('[data-testid="status-banner"]');
    assert.ok(!/Sent \$12\.00/i.test(banner || ''), 'Must not display false Sent banner in Epoch 2: ' + banner);
  });

  // 4. Settings form with focused select during partial reset refresh (balance.get held):
  // Save settings must be disabled/blocked and must NOT write Epoch-1 draft into Epoch 2!
  await withSession(async ({ page, infra }) => {
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('#set-default-aud');
    await page.selectOption('#set-default-aud', 'public');
    await page.focus('#set-default-aud');

    let settingsSaveCalls = 0;
    let holdBalance;
    const balanceHeld = new Promise((r) => { holdBalance = r; });
    let releaseBalance;
    const waitReleaseBalance = new Promise((r) => { releaseBalance = r; });
    let holdNextBalance = false;

    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.settings.privacy.set') settingsSaveCalls += 1;
      if (holdNextBalance && body?.name === 'palepay.balance.get') {
        holdNextBalance = false;
        holdBalance();
        await waitReleaseBalance;
      }
      await route.continue();
    });

    const s1 = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: s1.version })).status, 'ready');
    const epoch2Before = await infra.call('env.snapshot');

    holdNextBalance = true;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await balanceHeld;

    assert.equal(await page.isDisabled('[data-testid="save-settings-btn"]'), true, 'Save settings must be disabled while epoch reset refresh is incomplete');
    assert.equal(
      (await page.textContent('[data-testid="approval-mode-val"]')).trim(),
      'Syncing account policy…',
      'Settings must not display a false approval policy while reset refresh is incomplete'
    );
    await page.click('[data-testid="save-settings-btn"]', { force: true }).catch(() => {});
    releaseBalance();
    await page.waitForFunction(() => document.querySelector('[data-testid="save-settings-btn"]')?.disabled === false);
    assert.equal(settingsSaveCalls, 0, 'Old Settings draft must never commit into Epoch 2');
    const epoch2After = await infra.call('env.snapshot');
    assert.equal(epoch2After.snapshot.data.settings.default_audience, epoch2Before.snapshot.data.settings.default_audience);
  });
});

it('prevents double reminders after lost response, blocks silent split overwrite, handles blocked split participants, Pay mode=pay links, and @handle on requests', async () => {
  await withSession(async ({ page, infra, agent }) => {
    // 1. Two Owen Park equal-amount incoming requests show @handle in list and accept confirmation card.
    let s = await infra.call('env.snapshot');
    assert.equal(
      (await infra.call('env.apply_event', {
        expected_version: s.version,
        event: {
          event_id: 'ev-owen1-eq',
          at: '2026-11-18T09:02:00-08:00',
          operation: 'palepay.request.received',
          payload: { payment_request_id: 'rq-in-owen1-eq', from_profile_id: 'pr-owen-1', amount_cents: 3500, note: 'Equal coffee tab' },
        },
      })).status,
      'committed'
    );
    s = await infra.call('env.snapshot');
    assert.equal(
      (await infra.call('env.apply_event', {
        expected_version: s.version,
        event: {
          event_id: 'ev-owen2-eq',
          at: '2026-11-18T09:03:00-08:00',
          operation: 'palepay.request.received',
          payload: { payment_request_id: 'rq-in-owen2-eq', from_profile_id: 'pr-owen-2', amount_cents: 3500, note: 'Equal coffee tab' },
        },
      })).status,
      'committed'
    );
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('[data-request-id="rq-in-owen1-eq"]');
    assert.match(await page.textContent('[data-request-id="rq-in-owen1-eq"]'), /@owen-park/);
    assert.match(await page.textContent('[data-request-id="rq-in-owen2-eq"]'), /@owen\.p\.sea/);
    await page.click('[data-accept-request="rq-in-owen2-eq"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
    assert.match(await page.textContent('[data-testid="request-accept-preview"]'), /@owen\.p\.sea/);

    // 2. Same-epoch reminder lost response reconciles without double-reminding even when
    // "Retry last reminder" is clicked while an earlier write is queued in writeQueue (0 -> 1, never 2).
    await page.click('button.tab:has-text("Outgoing")');
    const remindBtns = page.locator('[data-remind-request]');
    assert.ok((await remindBtns.count()) >= 2, 'Fixture must have at least 2 open outgoing requests');
    const remindReqId = await remindBtns.nth(0).getAttribute('data-remind-request');
    const blockerReqId = await remindBtns.nth(1).getAttribute('data-remind-request');
    const beforeRemind = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find(
      (r) => r.payment_request_id === remindReqId
    ).reminder_count;

    let dropOnce = true;
    let holdBlocker = false;
    let releaseBlockerHeld;
    const blockerHeld = new Promise((r) => { releaseBlockerHeld = r; });
    let resumeBlocker;
    let remind1Calls = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === remindReqId) {
        remind1Calls++;
        if (dropOnce) {
          dropOnce = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'text/plain', body: 'truncated-response' });
          return;
        }
      }
      if (holdBlocker && body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === blockerReqId) {
        holdBlocker = false;
        releaseBlockerHeld();
        await new Promise((r) => { resumeBlocker = r; });
      }
      await route.continue();
    });

    await remindBtns.nth(0).click();
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.equal(await page.textContent(`[data-remind-request="${remindReqId}"]`), 'Retry last reminder');
    assert.equal(remind1Calls, 1);

    // Block writeQueue with a real GUI remind on blockerReqId, click "Retry last reminder" on remindReqId
    // so it queues behind blockerReqId inside writeQueue, let focus reconciliation finish BEFORE releasing
    // blockerReqId, and verify writeTool's post-dequeue beforeRun guard skips sending a second remind!
    holdBlocker = true;
    await page.click(`[data-remind-request="${blockerReqId}"]`);
    await blockerHeld;
    await page.click(`[data-remind-request="${remindReqId}"]`);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(
      (id) => document.querySelector(`[data-remind-request="${id}"]`)?.textContent?.trim() === 'Remind',
      remindReqId
    );
    if (resumeBlocker) resumeBlocker();
    await page.waitForTimeout(150);
    assert.equal(remind1Calls, 1, 'Post-dequeue beforeRun guard must prevent a second palepay.requests.remind call');
    const afterReconcile = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find(
      (r) => r.payment_request_id === remindReqId
    ).reminder_count;
    assert.equal(afterReconcile, beforeRemind + 1, 'Reconciled lost-response reminder must not execute twice');
    await page.unroute('**/api/call');

    // 3. People directory Pay link opens Pay mode even after leaving Request mode.
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button.tab:has-text("Request")');
    await page.click('button.tab:has-text("Request")');
    assert.equal(await page.textContent('[data-testid="pay-submit-btn"]'), 'Send request');
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('[data-profile-id="pr-mira"] a:has-text("Pay")');
    await page.click('[data-profile-id="pr-mira"] a:has-text("Pay")');
    await page.waitForSelector('[data-testid="pay-submit-btn"]');
    assert.equal(await page.textContent('[data-testid="pay-submit-btn"]'), 'Review payment');
    assert.match(page.url(), /mode=pay/);
    await page.goBack();
    await page.waitForSelector('[data-profile-id="pr-mira"] a:has-text("Pay")');
    await page.goForward();
    await page.waitForSelector('[data-testid="pay-submit-btn"]');
    assert.equal(await page.textContent('[data-testid="pay-submit-btn"]'), 'Review payment');

    // 4. Split edit conflict detection, Confirm overwrite against a second unseen edit, and in-flight draft preservation.
    await page.click('aside.rail a[href="/splits"]');
    await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
    await page.click('[data-split-id="sp-0001"] a.btn');
    await page.waitForSelector('#edit-sp-total');
    await page.fill('#edit-sp-total', '1750.00');
    // Hold balance.get during focus refresh (installed BEFORE the external update so a 4s poll tick cannot slip past!).
    let releaseBalHold;
    const balHeld = new Promise((r) => { releaseBalHold = r; });
    let resumeBalHold;
    let balResumedResolve;
    const balResumedDone = new Promise((r) => { balResumedResolve = r; });
    let holdBalOnce = true;
    let waitResumedSplitGet = false;
    let holdSaveOnce = false;
    let releaseSaveHeld;
    const saveHeld = new Promise((r) => { releaseSaveHeld = r; });
    let resumeSaveHold;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdBalOnce && body?.name === 'palepay.balance.get') {
        holdBalOnce = false;
        releaseBalHold();
        await new Promise((r) => { resumeBalHold = r; });
        waitResumedSplitGet = true;
      } else if (waitResumedSplitGet && body?.name === 'palepay.splits.get') {
        waitResumedSplitGet = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        balResumedResolve();
        return;
      } else if (holdSaveOnce && body?.name === 'palepay.splits.update') {
        holdSaveOnce = false;
        releaseSaveHeld();
        await new Promise((r) => { resumeSaveHold = r; });
      }
      await route.continue();
    });

    const curVer = (await agent.call('palepay.settings.get', {})).version;
    const extUp = await agent.call('palepay.splits.update', {
      request_id: 'ext-split-update-1800',
      expected_version: curVer,
      split_id: 'sp-0001',
      total_cents: 180000,
    });
    assert.equal(extUp.status, 'committed');

    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await balHeld;
    await page.click('[data-testid="save-split-update-btn"]');
    await page.waitForSelector('[data-testid="split-conflict-banner"]');
    assert.match(await page.textContent('[data-testid="split-conflict-banner"]'), /\$1,800\.00/);
    assert.equal(
      (await page.textContent('[data-testid="save-split-update-btn"]')).trim(),
      'Confirm overwrite'
    );
    assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 180000);
    if (resumeBalHold) resumeBalHold();
    await balResumedDone;
    await page.waitForTimeout(80);
    // Resumed poll for $1,800 reset needsOverwriteConfirm to false; re-arm Confirm overwrite against $1,800 before applying $1,850!
    if ((await page.textContent('[data-testid="save-split-update-btn"]')).trim() !== 'Confirm overwrite') {
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => /Confirm overwrite/.test(document.querySelector('[data-testid="save-split-update-btn"]')?.textContent || ''));
    }

    // Second unseen external edit ($1,850) AFTER conflict was shown -> Confirm overwrite is pinned to conflictVersion
    // so Core rejects it and forces re-review of $1,850 instead of silently clobbering!
    const verBefore1850 = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.splits.update', {
        request_id: 'ext-split-update-1850',
        expected_version: verBefore1850,
        split_id: 'sp-0001',
        total_cents: 185000,
      })).status,
      'committed'
    );
    await page.click('[data-testid="save-split-update-btn"]');
    await page.waitForFunction(() => /\$1,850\.00/.test(document.querySelector('[data-testid="split-conflict-banner"]')?.textContent || ''));
    assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 185000);

    // Now click Confirm overwrite against $1,850, hold the in-flight splits.update, and type a NEW draft (1777.00)
    // while the save is in flight: commit applies $1,750 in Core while preserving the user's newer 1777.00 draft!
    if ((await page.textContent('[data-testid="save-split-update-btn"]')).trim() !== 'Confirm overwrite') {
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => /Confirm overwrite/.test(document.querySelector('[data-testid="save-split-update-btn"]')?.textContent || ''));
    }
    holdSaveOnce = true;
    await page.click('[data-testid="save-split-update-btn"]');
    await saveHeld;
    await page.fill('#edit-sp-total', '1777.00');
    if (resumeSaveHold) resumeSaveHold();
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /\$1,750\.00/);
    assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 175000);
    assert.equal(await page.inputValue('#edit-sp-total'), '1777.00', 'New draft typed while save was in flight must be preserved');
    await page.unroute('**/api/call');

    // 5. Split creation form surfaces and lets user remove a participant who becomes blocked mid-draft.
    await page.click('aside.rail a[href="/splits"]');
    await page.click('[data-testid="open-split-form-btn"]');
    await page.fill('#sp-title', 'Blocked peer test');
    await page.fill('#sp-total', '60.00');
    await page.check('[data-split-person="pr-theo"]');
    await page.check('[data-split-person="pr-mira"]');
    const verBeforeBlock = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.people.block', {
        request_id: 'ext-block-theo',
        expected_version: verBeforeBlock,
        profile_id: 'pr-theo',
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('[data-testid="split-invalid-participants"]');
    assert.match(await page.textContent('[data-testid="split-invalid-participants"]'), /Theo Lund/);
    await page.click('[data-remove-invalid-split-person="pr-theo"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="split-invalid-participants"]').length === 0);
    await page.click('[data-testid="submit-split-btn"]');
    await page.waitForFunction(() => /^\/splits\/sp-/.test(window.location.pathname));
    await page.waitForSelector('#edit-sp-total');
  });
});

it('guards fresh-boot paginated epoch binding, reset recipient clearing, late settings ack, activity visibility reset, focused split poll, partial reset Review & Pay, and Instant draft guard', async () => {
  await withSession(async ({ page, host, infra, agent }) => {
    // 1. Fresh-boot readAllPages() mixed-epoch detection on multi-page eval seed + authoritative preview payee.
    const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    const evalClock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
    const evalDataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
    const snap0 = await infra.call('env.snapshot');
    const evalBundle = {
      dataset: evalDataset,
      catalog: {
        schema_version: 'pale.asset-catalog.v1',
        catalog_id: 'palepay-eval-assets',
        app_id: 'palepay',
        dataset_ref: 'dataset.json',
        assets: [],
        extensions: [],
      },
      blobs: {},
    };
    assert.equal(
      (await infra.call('env.load_seed', {
        expected_version: snap0.version,
        request_id: 'load-eval-epoch2',
        data: evalSeed,
        binding: snap0.snapshot.binding,
        policies: snap0.snapshot.policies,
        bundle: evalBundle,
        virtual_now: evalClock,
      })).status,
      'ready'
    );

    // Prepare replacement seed (epoch 3) where incoming open request rq-in-ds-0570 belongs to Mira instead of Owen.
    const replacedEvalSeed = structuredClone(evalSeed);
    const targetReq = replacedEvalSeed.requests.find((r) => r.direction === 'incoming' && r.status === 'open');
    assert.ok(targetReq, 'Evaluation seed must contain an open incoming request');
    const origRequester = targetReq.requester_profile_id;
    const altRequester = origRequester === 'pr-mira' ? 'pr-theo' : 'pr-mira';
    const altProfile = replacedEvalSeed.profiles.find((p) => p.profile_id === altRequester);
    targetReq.requester_profile_id = altRequester;

    let swappedBetweenPages = false;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (!swappedBetweenPages && body?.name === 'palepay.requests.list' && !body?.arguments?.cursor) {
        swappedBetweenPages = true;
        const page1Resp = await route.fetch();
        const page1Json = await page1Resp.json();
        const curSnap = await infra.call('env.snapshot');
        assert.equal(
          (await infra.call('env.load_seed', {
            expected_version: curSnap.version,
            request_id: 'load-eval-epoch3-swapped',
            data: replacedEvalSeed,
            binding: curSnap.snapshot.binding,
            policies: curSnap.snapshot.policies,
            bundle: evalBundle,
            virtual_now: evalClock,
          })).status,
          'ready'
        );
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(page1Json) });
        return;
      }
      await route.continue();
    });

    // Fresh page load (expectedEpoch starts null!) splits requests.list across Epoch 2 page 1 and Epoch 3 page 2.
    await page.goto(host.url + '/requests', { waitUntil: 'networkidle' });
    await page.waitForSelector(`[data-accept-request="${targetReq.payment_request_id}"]`);
    assert.equal(swappedBetweenPages, true);
    await page.unroute('**/api/call');

    // Verify BOTH the refreshed list row AND the confirmation card reflect the Epoch-3 payee!
    const altHandleRe = new RegExp('@' + altProfile.handle.replace(/\./g, '\\.'));
    assert.match(
      await page.textContent(`[data-request-id="${targetReq.payment_request_id}"]`),
      altHandleRe,
      'List row itself must reflect the retried Epoch-3 payee (not stale Epoch-2 page 1)'
    );
    await page.click(`[data-accept-request="${targetReq.payment_request_id}"]`);
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
    const previewCardText = await page.textContent('[data-testid="request-accept-preview"]');
    assert.match(previewCardText, altHandleRe, 'Confirmation card must show authoritative epoch-3 payee');

    // 2. Partial reset refresh (balance.get held): Review & Pay must be disabled / refuse safely with zero pageerror.
    const snapBeforePartial = await infra.call('env.snapshot');
    let holdBalPartial = true;
    let partialHeldResolve;
    const partialBalHeld = new Promise((r) => { partialHeldResolve = r; });
    let releasePartialBal;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdBalPartial && body?.name === 'palepay.balance.get') {
        holdBalPartial = false;
        partialHeldResolve();
        await new Promise((r) => { releasePartialBal = r; });
      }
      await route.continue();
    });
    assert.equal((await infra.call('env.reset', { expected_version: snapBeforePartial.version })).status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await partialBalHeld;
    assert.equal(
      await page.locator(`[data-accept-request="${targetReq.payment_request_id}"]`).count(),
      0,
      'Old epoch incoming requests must be cleared from DOM during partial reset refresh'
    );
    if (releasePartialBal) releasePartialBal();
    await page.waitForFunction(() => {
      const b = document.querySelector('[data-accept-request]');
      return b && b.disabled === false;
    });
    await page.unroute('**/api/call');
    await page.waitForLoadState('networkidle');

    const countAllOutgoing = async () => {
      let total = 0;
      let cursor = null;
      do {
        const res = await agent.call('palepay.requests.list', {
          direction: 'outgoing',
          limit: 100,
          ...(cursor ? { cursor } : {}),
        });
        total += res.requests.length;
        cursor = res.next_cursor;
      } while (cursor);
      return total;
    };

    // 3. Unsent Request draft clears recipient ID on epoch reset (both in-place AND via Back to old ?to=pr-mira,
    // and while balance.get is held during a partial reset refresh!).
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button.tab:has-text("Request")');
    await page.click('button.tab:has-text("Request")');
    await page.click('[data-pick-profile="pr-mira"]');
    await page.waitForSelector('[data-testid="pay-submit-btn"]');
    await page.fill('#pay-amount', '10.00');
    await page.fill('#pay-note', 'Coffee split');
    // Navigate away to /balance BEFORE the replacement seed loads, so pressing Back afterwards visits prior-epoch ?to=pr-mira!
    await page.click('aside.rail a[href="/balance"]');
    await page.waitForSelector('[data-speed="instant"]');
    const snapBeforeSwap = await infra.call('env.snapshot');
    const swappedProfileSeed = structuredClone(snapBeforeSwap.snapshot.data);
    const miraP = swappedProfileSeed.profiles.find((p) => p.profile_id === 'pr-mira');
    miraP.display_name = 'Theo Replacement';
    miraP.handle = 'theo-replacement';
    const callRetryLock = async (client, tool, args) => {
      for (let i = 0; i < 6; i++) {
        try {
          return await client.call(tool, args);
        } catch (err) {
          if (String(err?.message || '').includes('App is locked') && i < 5) {
            await new Promise((r) => setTimeout(r, 120));
            continue;
          }
          throw err;
        }
      }
    };
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapBeforeSwap.version,
        request_id: 'load-swapped-mira-id',
        data: swappedProfileSeed,
        binding: snapBeforeSwap.snapshot.binding,
        policies: snapBeforeSwap.snapshot.policies,
        bundle: snapBeforeSwap.snapshot.resources.bundle,
        virtual_now: snapBeforeSwap.snapshot.virtual_now,
      })).status,
      'ready'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('[data-testid="status-banner"]');
    await page.waitForLoadState('networkidle');
    // Press Back to prior-epoch /pay?to=pr-mira&mode=request: must NOT auto-select reassigned pr-mira!
    await page.goBack();
    await page.waitForSelector('#pay-recipient-search');
    assert.doesNotMatch(page.url(), /to=pr-mira/, 'Prior-epoch ?to=pr-mira must be stripped on Back after reset');
    const reqsBeforeClick = await countAllOutgoing();
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /Choose a recipient first/);
    assert.equal(await countAllOutgoing(), reqsBeforeClick, 'Unsent request must not submit to reassigned profile ID after Back across reset');

    // (3b) Reload on /pay?to=pr-mira&mode=request after replacement seed loads must ALSO strip ?to=pr-mira!
    const reloadPage = await page.context().newPage();
    await reloadPage.goto(host.url + '/pay?to=pr-mira&mode=request', { waitUntil: 'networkidle' });
    await reloadPage.waitForFunction(() => /to=pr-mira/.test(window.location.search));
    const snapBeforeReloadSwap = await infra.call('env.snapshot');
    const swappedReloadSeed = structuredClone(snapBeforeReloadSwap.snapshot.data);
    swappedReloadSeed.profiles.find((p) => p.profile_id === 'pr-mira').display_name = 'Reload Replacement';
    swappedReloadSeed.profiles.find((p) => p.profile_id === 'pr-mira').handle = 'reload-replacement';
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapBeforeReloadSwap.version,
        request_id: 'load-swapped-mira-reload',
        data: swappedReloadSeed,
        binding: snapBeforeReloadSwap.snapshot.binding,
        policies: snapBeforeReloadSwap.snapshot.policies,
        bundle: snapBeforeReloadSwap.snapshot.resources.bundle,
        virtual_now: snapBeforeReloadSwap.snapshot.virtual_now,
      })).status,
      'ready'
    );
    await reloadPage.reload({ waitUntil: 'networkidle' });
    await reloadPage.waitForSelector('#pay-recipient-search');
    assert.doesNotMatch(reloadPage.url(), /to=pr-mira/, 'Reload across epoch change must strip prior-epoch ?to=pr-mira');
    // Opening a prior-epoch People Pay link (?to=pr-mira&mode=pay&epoch=1) in a brand-new tab must ALSO strip ?to=!
    await reloadPage.goto(host.url + '/pay?to=pr-mira&mode=pay&epoch=1', { waitUntil: 'networkidle' });
    await reloadPage.waitForSelector('#pay-recipient-search');
    assert.doesNotMatch(reloadPage.url(), /to=pr-mira/, 'New-tab prior-epoch ?epoch=1 Pay link must strip ?to=pr-mira');
    await reloadPage.close();
    // Sync main page to the reloaded epoch before continuing.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => /reset/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.waitForFunction(() => document.querySelector('[data-testid="pay-submit-btn"]')?.disabled === false);

    // Clear Pay draft fields before continuing so beforeunload checks stay isolated.
    await page.fill('#pay-amount', '');
    await page.fill('#pay-note', '');

    // 4. Settings: (a) late ack preserves newer LOCAL edits even when changed back to the previous saved value,
    // (b) late ack after another client's committed Private update stays Private and warns superseded,
    // (c) unrelated concurrent write does NOT trigger false settings superseded warning,
    // (d) failed post-commit balance.get warns without clearing unrelated Pay recipient selection on recovery.
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('#set-default-aud');
    let holdSettingsResp = true;
    let settingsRespReady;
    const settingsRespHeld = new Promise((r) => { settingsRespReady = r; });
    let releaseSettingsResp;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdSettingsResp && body?.name === 'palepay.settings.privacy.set') {
        holdSettingsResp = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        settingsRespReady();
        await new Promise((r) => { releaseSettingsResp = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    // Start at Friends / email on -> submit Public / email off -> locally revert to Friends / email on while ack is held!
    await page.selectOption('#set-default-aud', 'public');
    await page.uncheck('#set-email-notices');
    await page.click('[data-testid="save-settings-btn"]');
    await settingsRespHeld;
    await page.selectOption('#set-default-aud', 'friends');
    await page.check('#set-email-notices');
    releaseSettingsResp();
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.inputValue('#set-default-aud'), 'friends', 'Late settings ack must preserve newer local edit equal to prior saved value');
    assert.equal(await page.isChecked('#set-email-notices'), true, 'Late settings ack must preserve newer local checkbox edit');
    const localEditDirty = await page.evaluate(() => {
      const ev = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    assert.equal(localEditDirty, true, 'Preserved newer local settings edit must remain unsaved');
    await page.unroute('**/api/call');

    // (4b) Late ack after another client commits Private stays Private and warns superseded.
    let holdSettingsResp2 = true;
    let settingsRespReady2;
    const settingsRespHeld2 = new Promise((r) => { settingsRespReady2 = r; });
    let releaseSettingsResp2;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdSettingsResp2 && body?.name === 'palepay.settings.privacy.set') {
        holdSettingsResp2 = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        settingsRespReady2();
        await new Promise((r) => { releaseSettingsResp2 = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.selectOption('#set-default-aud', 'public');
    await page.click('[data-testid="save-settings-btn"]');
    await settingsRespHeld2;
    const verAfterPublic = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'client-b-private',
        expected_version: verAfterPublic,
        default_audience: 'private',
        email_notices: true,
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(150);
    releaseSettingsResp2();
    await page.waitForFunction(() => /superseded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.unroute('**/api/call');
    assert.equal((await agent.call('palepay.settings.get', {})).settings.default_audience, 'private');
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button.tab:has-text("Pay")');
    await page.click('button.tab:has-text("Pay")');
    await page.waitForSelector('#pay-audience');
    assert.equal(await page.inputValue('#pay-audience'), 'private', 'Pay composer default must remain Private');
    // Pick a recipient on /pay before testing (4c)/(4d) to verify transient same-epoch refresh failure preserves it!
    await page.click('[data-pick-profile="pr-theo"]');
    await page.waitForFunction(() => /to=pr-theo/.test(window.location.search));

    // (4c) Unrelated concurrent write (reminder) during settings save must NOT trigger false superseded warning.
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('#set-default-aud');
    let holdSettingsResp3 = true;
    let settingsRespReady3;
    const settingsRespHeld3 = new Promise((r) => { settingsRespReady3 = r; });
    let releaseSettingsResp3;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdSettingsResp3 && body?.name === 'palepay.settings.privacy.set') {
        holdSettingsResp3 = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        settingsRespReady3();
        await new Promise((r) => { releaseSettingsResp3 = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.selectOption('#set-default-aud', 'friends');
    await page.click('[data-testid="save-settings-btn"]');
    await settingsRespHeld3;
    const openOutForRem = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests[0];
    const verBeforeRem = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.requests.remind', {
        request_id: 'unrelated-remind-during-settings',
        expected_version: verBeforeRem,
        payment_request_id: openOutForRem.payment_request_id,
      })).status,
      'committed'
    );
    releaseSettingsResp3();
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.unroute('**/api/call');

    // (4d) Failed post-commit balance.get on settings save does NOT falsely claim saved AND preserves unrelated Pay recipient on recovery.
    let sawSave4d = false;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.settings.privacy.set') {
        sawSave4d = true;
      } else if (sawSave4d && body?.name === 'palepay.balance.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Simulated balance failure' }) });
        return;
      }
      await route.continue();
    });
    await page.selectOption('#set-default-aud', 'private');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /did not complete/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.unroute('**/api/call');
    // Subsequent focus poll recovers coherent state in the same epoch without erasing Pay recipient (pr-theo).
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-testid="save-settings-btn"]')?.disabled === false);
    assert.equal(await page.inputValue('#set-default-aud'), 'private');
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button:has-text("Change")');
    assert.match(await page.textContent('main'), /@theo-lund/, 'Transient same-epoch refresh failure must not clear unrelated Pay recipient');

    // (4e) After failed post-commit refresh recovers, a subsequent remote change to Public STILL syncs into the form
    // (saved field did not stay stuck dirty), AND a failed background poll after another client changes default_audience
    // disables Save so an email-only edit cannot overwrite the newer privacy default!
    const verBeforeRemPub = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'remote-public-after-recovery',
        expected_version: verBeforeRemPub,
        default_audience: 'public',
        email_notices: true,
      })).status,
      'committed'
    );
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('#set-default-aud');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('#set-default-aud')?.value === 'public');

    const verBeforePollFail = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'remote-private-before-failed-poll',
        expected_version: verBeforePollFail,
        default_audience: 'private',
        email_notices: true,
      })).status,
      'committed'
    );
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.balance.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Poll balance failure' }) });
        return;
      }
      await route.continue();
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-testid="save-settings-btn"]')?.disabled === true);
    await page.unroute('**/api/call');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-testid="save-settings-btn"]')?.disabled === false);
    assert.equal(await page.inputValue('#set-default-aud'), 'private', 'Recovered poll must display newer Private default');
    // Saving an untouched Settings form must be a no-op (zero writes), and an email-only edit must send ONLY email_notices!
    const settingsPayloads = [];
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.settings.privacy.set') settingsPayloads.push(body.arguments);
      await route.continue();
    });
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /No settings changes/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(settingsPayloads.length, 0, 'Untouched Settings form must not issue a write');
    await page.uncheck('#set-email-notices');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(settingsPayloads.length, 1);
    assert.equal(settingsPayloads[0].email_notices, false);
    assert.equal('default_audience' in settingsPayloads[0], false, 'Email-only Settings save must omit default_audience');
    await page.unroute('**/api/call');

    // (4f) Late payments.send ack preserves newer composer choices (including audience & funding) AND late requests.create preserves newer draft.
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button:has-text("Change")');
    await page.fill('#pay-amount', '10.00');
    await page.fill('#pay-note', 'First coffee');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    let holdPaySend = true;
    let paySendReady;
    const paySendHeld = new Promise((r) => { paySendReady = r; });
    let releasePaySend;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdPaySend && body?.name === 'palepay.payments.send') {
        holdPaySend = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        paySendReady();
        await new Promise((r) => { releasePaySend = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="confirm-pay-btn"]');
    await paySendHeld;
    await page.selectOption('#pay-audience', 'public');
    await page.selectOption('#pay-funding', 'bank');
    releasePaySend();
    await page.waitForFunction(() => /Sent \$10\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.inputValue('#pay-audience'), 'public', 'Newer audience choice selected in flight must be preserved');
    assert.equal(await page.inputValue('#pay-funding'), 'bank', 'Newer funding source selected in flight must be preserved');
    await page.unroute('**/api/call');
    await page.selectOption('#pay-funding', 'balance');
    await page.click('button.tab:has-text("Request")');
    await page.fill('#pay-amount', '12.00');
    await page.fill('#pay-note', 'Req in flight');
    let holdReqCreate = true;
    let reqCreateReady;
    const reqCreateHeld = new Promise((r) => { reqCreateReady = r; });
    let releaseReqCreate;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdReqCreate && body?.name === 'palepay.requests.create') {
        holdReqCreate = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        reqCreateReady();
        await new Promise((r) => { releaseReqCreate = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="pay-submit-btn"]');
    await reqCreateHeld;
    await page.fill('#pay-amount', '24.00');
    await page.fill('#pay-note', 'Next lunch');
    releaseReqCreate();
    await page.waitForFunction(() => /Requested \$12\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.inputValue('#pay-amount'), '24.00', 'Newer request amount typed in flight must be preserved');
    assert.equal(await page.inputValue('#pay-note'), 'Next lunch', 'Newer request note typed in flight must be preserved');
    await page.unroute('**/api/call');
    await page.fill('#pay-amount', '');
    await page.fill('#pay-note', '');

    // 5. Activity privacy write: (a) normal update renders cleanly, (b) same-epoch concurrent revert to Public
    // even AFTER navigating away to /settings shows superseded warning (NOT "Updated audience to Private."), and
    // (c) reset mid-visibility-write suppresses stale success banner.
    const pubPayment = (await agent.call('palepay.activity.list', {})).payments.find(
      (p) => p.can_change_visibility && p.audience === 'public'
    );
    assert.ok(pubPayment, 'Fixture must have a public payment whose visibility can be changed');
    await page.click('aside.rail a[href="/"]');
    await page.waitForSelector(`[data-payment-id="${pubPayment.payment_id}"] a[href^="/activity/"]`);
    await page.click(`[data-payment-id="${pubPayment.payment_id}"] a[href^="/activity/"]`);
    await page.waitForSelector('[data-set-audience="private"]');
    // (5b) Hold Private ack, navigate away to /settings, let second client revert payment to Public, then release ack!
    let holdVisAck = true;
    let visAckReady;
    const visAckHeld = new Promise((r) => { visAckReady = r; });
    let releaseVisAck;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdVisAck && body?.name === 'palepay.activity.visibility.set') {
        holdVisAck = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        visAckReady();
        await new Promise((r) => { releaseVisAck = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-set-audience="private"]');
    await visAckHeld;
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('#set-default-aud');
    const verBeforeRevertPub = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-revert-public',
        expected_version: verBeforeRevertPub,
        payment_id: pubPayment.payment_id,
        audience: 'public',
      })).status,
      'committed'
    );
    releaseVisAck();
    await page.waitForFunction(() => /superseded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.match(await page.textContent('[data-testid="status-banner"]'), /Showing Public/);
    await page.unroute('**/api/call');

    // (5a) Normal toggle to Private succeeds cleanly with Payment details heading (never "Payment not found").
    await page.click('aside.rail a[href="/"]');
    await page.waitForSelector(`[data-payment-id="${pubPayment.payment_id}"] a[href^="/activity/"]`);
    await page.click(`[data-payment-id="${pubPayment.payment_id}"] a[href^="/activity/"]`);
    await page.waitForSelector('[data-set-audience="private"]');
    await page.click('[data-set-audience="private"]');
    await page.waitForFunction(() => /Updated audience to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.textContent('h1.page-title'), 'Payment details');

    // Reset back to Public and verify reset mid-visibility-write suppresses stale success banner.
    const snapBeforeVisReset = await callRetryLock(infra, 'env.snapshot');
    assert.equal((await callRetryLock(infra, 'env.reset', { expected_version: snapBeforeVisReset.version })).status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => {
      const btn = document.querySelector('[data-set-audience="private"]');
      return btn && btn.disabled === false;
    });
    // Dismiss the previous reset banner so we wait strictly for the post-click outcome.
    const oldBannerDismiss = page.locator('[data-testid="status-banner"] button');
    if (await oldBannerDismiss.count()) {
      await oldBannerDismiss.click();
      await page.waitForFunction(() => !document.querySelector('[data-testid="status-banner"]'));
    }
    let resetOnRefresh = true;
    let markResetDone;
    const resetDone = new Promise((r) => { markResetDone = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (resetOnRefresh && body?.name === 'palepay.activity.visibility.set') {
        resetOnRefresh = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        // Reset IMMEDIATELY after visibility write commits, before GUI's post-commit refreshCore runs!
        const sNow = await callRetryLock(infra, 'env.snapshot');
        const resetRes = await callRetryLock(infra, 'env.reset', { expected_version: sNow.version });
        assert.equal(resetRes.status, 'ready', `reset failed: sNow=${JSON.stringify(sNow.version)} resetRes=${JSON.stringify(resetRes)} resp=${txt.slice(0, 200)}`);
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        markResetDone();
        return;
      }
      await route.continue();
    });
    await page.click('[data-set-audience="private"]');
    await resetDone;
    await page.waitForSelector('[data-testid="status-banner"]');
    const visBanner = await page.textContent('[data-testid="status-banner"]');
    assert.doesNotMatch(visBanner, /Updated audience to Private/, 'Post-reset banner must never claim Private succeeded');
    assert.equal((await callRetryLock(agent, 'palepay.activity.get', { payment_id: pubPayment.payment_id })).payment.audience, 'public');
    await page.unroute('**/api/call');
    // Wait for the post-reset refresh to finish before navigating to /splits.
    await page.waitForFunction(() => {
      const btn = document.querySelector('[data-set-audience="private"]');
      return btn && btn.disabled === false;
    });

    // 6. Focused untouched split edit input is NOT silently discarded when an unrelated focus poll completes.
    const openSplit = (await callRetryLock(agent, 'palepay.splits.list', {})).splits.find((s) => s.status === 'open');
    assert.ok(openSplit, 'Active seed must contain an open split');
    await page.click('aside.rail a[href="/splits"]');
    await page.waitForSelector(`[data-split-id="${openSplit.split_id}"] a.btn`);
    await page.click(`[data-split-id="${openSplit.split_id}"] a.btn`);
    await page.waitForSelector('#edit-sp-total');
    await page.focus('#edit-sp-total');
    const verBeforeUnrelated = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'unrelated-during-focus',
        expected_version: verBeforeUnrelated,
        default_audience: 'public',
        email_notices: true,
      })).status,
      'committed'
    );
    let markSplitsGetDone;
    const splitsGetDone = new Promise((r) => { markSplitsGetDone = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.splits.get') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        markSplitsGetDone();
        return;
      }
      await route.continue();
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await splitsGetDone;
    await page.unroute('**/api/call');
    await page.fill('#edit-sp-total', '1717.00');
    await page.evaluate(() => document.getElementById('edit-sp-total')?.blur());
    await page.waitForTimeout(100);
    assert.equal(await page.inputValue('#edit-sp-total'), '1717.00', 'Typed split edit must survive deferred poll render on blur');

    // 7. Selecting Instant on /balance counts as an unsaved draft for beforeunload protection.
    // Reset cleanly via env.reset + focus refresh so step 6's dirty split edit is cleared cleanly without aborting requests.
    const snapBeforeBal = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', { expected_version: snapBeforeBal.version })).status, 'ready');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('#edit-sp-total')?.value !== '1717.00');
    await page.click('aside.rail a[href="/balance"]');
    await page.waitForSelector('[data-speed="instant"]');
    const beforeInstant = await page.evaluate(() => {
      const ev = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    assert.equal(beforeInstant, false);
    await page.click('[data-speed="instant"]');
    const afterInstant = await page.evaluate(() => {
      const ev = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    assert.equal(afterInstant, true, 'Selecting Instant transfer speed must trigger unsaved-draft guard');

    // 8. Failed initial refresh on boot() renders error state (never fake $0.00 / "None (immediate confirm)").
    const bootFailPage = await page.context().newPage();
    await bootFailPage.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.balance.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Initial balance failure' }) });
        return;
      }
      await route.continue();
    });
    await bootFailPage.goto(host.url + '/settings', { waitUntil: 'networkidle' });
    await bootFailPage.waitForSelector('h1.page-title');
    assert.equal(await bootFailPage.textContent('h1.page-title'), "Can't connect to PalePay");
    assert.doesNotMatch(await bootFailPage.textContent('main'), /\$0\.00|None \(immediate confirm\)/);
    await bootFailPage.close();
  });
});

it('guards copied Pay URL epoch, search-reset redraw & Syncing balance, Settings poll conflict, same-route activity race, post-ack drafts & failed stale recovery', async () => {
  await withSession(async ({ page, host, infra, agent }) => {
    const callRetryLock = async (client, tool, args) => {
      for (let i = 0; i < 6; i++) {
        try {
          return await client.call(tool, args);
        } catch (err) {
          if (String(err?.message || '').includes('App is locked') && i < 5) {
            await new Promise((r) => setTimeout(r, 120));
            continue;
          }
          throw err;
        }
      }
    };
    const snapStart = await infra.call('env.snapshot');

    // 17a. Follow People's Pay link for Mira, copy the ACTUAL address bar URL (which must retain &epoch=),
    // swap pr-mira in a new seed, and open that exact copied URL in a fresh tab -> must strip ?to= and ?epoch=!
    await page.click('aside.rail a[href="/people"]');
    await page.waitForSelector('[data-profile-id="pr-mira"] a.btn-primary');
    await page.click('[data-profile-id="pr-mira"] a.btn-primary');
    await page.waitForSelector('[data-testid="selected-recipient"]');
    const copiedPayUrl = page.url();
    assert.match(copiedPayUrl, /to=pr-mira/, 'Pay URL must retain recipient');
    assert.match(copiedPayUrl, /epoch=\d+/, 'Pay URL must retain epoch after syncPayUrl');

    const snapBeforeCopySwap = await infra.call('env.snapshot');
    const swappedCopySeed = JSON.parse(JSON.stringify(snapBeforeCopySwap.snapshot.data));
    swappedCopySeed.profiles.find((p) => p.profile_id === 'pr-mira').display_name = 'Copied Replacement';
    swappedCopySeed.profiles.find((p) => p.profile_id === 'pr-mira').handle = 'copied-replacement';
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapBeforeCopySwap.version,
        request_id: 'load-swapped-copied-url',
        data: swappedCopySeed,
        binding: snapBeforeCopySwap.snapshot.binding,
        policies: snapBeforeCopySwap.snapshot.policies,
        bundle: snapBeforeCopySwap.snapshot.resources.bundle,
        virtual_now: snapBeforeCopySwap.snapshot.virtual_now,
      })).status,
      'ready'
    );
    const copiedTab = await page.context().newPage();
    await copiedTab.goto(copiedPayUrl, { waitUntil: 'networkidle' });
    await copiedTab.waitForSelector('#pay-recipient-search');
    assert.doesNotMatch(copiedTab.url(), /to=pr-mira/, 'Copied prior-epoch Pay URL must strip ?to=');
    assert.doesNotMatch(copiedTab.url(), /epoch=/, 'Copied prior-epoch Pay URL must strip ?epoch=');
    assert.equal(await copiedTab.locator('[data-testid="selected-recipient"]').count(), 0, 'Prior-epoch copied Pay URL must not select replacement recipient');
    assert.match(await copiedTab.textContent('[data-testid="status-banner"]'), /reset/i);
    await copiedTab.close();
    // Restore original fixture seed & sync main page.
    const snapAfterCopy = await infra.call('env.snapshot');
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapAfterCopy.version,
        request_id: 'restore-minimal-after-copy-test',
        data: snapStart.snapshot.data,
        binding: snapStart.snapshot.binding,
        policies: snapStart.snapshot.policies,
        bundle: snapStart.snapshot.resources.bundle,
        virtual_now: snapStart.snapshot.virtual_now,
      })).status,
      'ready'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => /reset/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.waitForFunction(() => document.querySelector('[data-testid="pay-submit-btn"]')?.disabled === false);
    const dismiss17a = page.locator('[data-testid="status-banner"] button');
    if (await dismiss17a.count()) {
      await dismiss17a.click();
      await page.waitForFunction(() => !document.querySelector('[data-testid="status-banner"]'));
    }

    // 17b. Reset discovered FIRST by People search (blocking polls) immediately clears Epoch-1 directory rows,
    // displays Syncing… on Balance (never $0.00), AND hides previous account's Settings values on /settings!
    const searchTab = await page.context().newPage();
    const verBeforePubSet = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'set-public-off-before-partial-reset',
        expected_version: verBeforePubSet,
        default_audience: 'public',
        email_notices: false,
      })).status,
      'committed'
    );
    await searchTab.goto(host.url + '/people', { waitUntil: 'networkidle' });
    await searchTab.waitForSelector('[data-profile-id="pr-mira"]');
    const snapBeforeSearchReset = await infra.call('env.snapshot');
    const resetEpochTarget = snapBeforeSearchReset.version.epoch + 1;
    let firstNewEpochTool = null;
    await searchTab.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.settings.get' && firstNewEpochTool === null) {
        // Hold/fail poll settings.get so people.search is guaranteed to be the first new-epoch response.
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Blocked poll settings.get' }) });
        return;
      }
      if (body?.name === 'palepay.balance.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Post-reset balance failure' }) });
        return;
      }
      const resp = await route.fetch();
      const txt = await resp.text();
      try {
        const parsed = JSON.parse(txt);
        if (firstNewEpochTool === null && parsed?.version?.epoch >= resetEpochTarget) {
          firstNewEpochTool = body?.name || 'unknown';
        }
      } catch {}
      await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
    });
    assert.equal((await infra.call('env.reset', { expected_version: snapBeforeSearchReset.version })).status, 'ready');
    await searchTab.click('main form.search-row button[type="submit"]');
    await searchTab.waitForFunction(() => document.querySelectorAll('[data-profile-id]').length === 0);
    assert.equal(firstNewEpochTool, 'palepay.people.search', 'people.search must be the first response from the new epoch');
    assert.match(await searchTab.textContent('[data-testid="status-banner"]'), /reset/i);
    assert.equal(await searchTab.textContent('aside.rail .me-bal-amt'), 'Syncing…', 'Partial reset must display Syncing… instead of $0.00 or stale balance');
    await searchTab.click('aside.rail a[href="/balance"]');
    await searchTab.waitForSelector('[data-testid="palepay-balance"]');
    assert.equal(await searchTab.textContent('[data-testid="palepay-balance"]'), 'Syncing…', 'Balance hero must show Syncing… during partial reset');
    assert.equal(await searchTab.textContent('[data-testid="bank-balance"]'), 'Syncing…', 'Bank balance hero must show Syncing… during partial reset');
    await searchTab.click('aside.rail a[href="/settings"]');
    await searchTab.waitForSelector('#set-default-aud');
    assert.equal(await searchTab.inputValue('#set-default-aud'), '', 'Partial reset must hide previous account audience on /settings');
    assert.match(await searchTab.textContent('#set-default-aud'), /Syncing…/);
    assert.equal(await searchTab.locator('#set-default-aud').isDisabled(), true);
    assert.equal(await searchTab.locator('#set-email-notices').isDisabled(), true);
    assert.equal(await searchTab.isChecked('#set-email-notices'), false, 'Partial reset email checkbox must be unchecked');
    assert.match(await searchTab.textContent('label.check-row'), /Syncing email notification preference/);
    await searchTab.close();
    // Sync main page to the new epoch.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => /reset/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    await page.waitForFunction(() => document.querySelector('[data-testid="pay-submit-btn"]')?.disabled === false);

    // 17c. Completed poll on dirty Settings draft AND focused untouched Settings selector both detect external conflict.
    await page.click('aside.rail a[href="/settings"]');
    await page.waitForSelector('.credits-list');
    await page.waitForSelector('#set-default-aud');
    assert.equal(await page.inputValue('#set-default-aud'), 'friends');
    // (17c-i) Focused untouched selector while B saves Private -> A's poll defers redraw -> A selects Public & clicks Save -> must NOT overwrite Private!
    await page.focus('#set-default-aud');
    const verBeforeFocusedB = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'client-b-focused-settings-conflict',
        expected_version: verBeforeFocusedB,
        default_audience: 'private',
        email_notices: true,
      })).status,
      'committed'
    );
    let focusedPollDone;
    const focusedPollPromise = new Promise((r) => { focusedPollDone = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      const resp = await route.fetch();
      const txt = await resp.text();
      await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
      if (body?.name === 'palepay.activity.list') focusedPollDone();
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await focusedPollPromise;
    await page.unroute('**/api/call');
    await page.waitForTimeout(50);
    // Selector still shows Friends because render was deferred while focused; select Public and click Save once.
    assert.equal(await page.inputValue('#set-default-aud'), 'friends');
    await page.selectOption('#set-default-aud', 'public');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForSelector('[data-testid="settings-conflict-error"]');
    assert.equal(await page.textContent('[data-testid="save-settings-btn"]'), 'Confirm overwrite');
    assert.equal((await agent.call('palepay.settings.get', {})).settings.default_audience, 'private', 'Focused untouched selector must not silently overwrite unseen Private');
    await page.click('[data-testid="reload-settings-latest-btn"]');
    await page.waitForFunction(() => document.querySelector('#set-default-aud')?.value === 'private');
    // Reset to Friends before testing dirty-before-poll case (17c-ii).
    await page.selectOption('#set-default-aud', 'friends');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));

    // (17c-ii) Already-dirty draft when B saves Private -> poll finishes -> first Save blocks, Confirm overwrite succeeds.
    await page.selectOption('#set-default-aud', 'public');
    const verBeforeBSet = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'client-b-settings-conflict',
        expected_version: verBeforeBSet,
        default_audience: 'private',
        email_notices: true,
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('[data-testid="settings-conflict-banner"]');
    assert.match(await page.textContent('[data-testid="settings-conflict-banner"]'), /Private/);
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForSelector('[data-testid="settings-conflict-error"]');
    assert.equal(await page.textContent('[data-testid="save-settings-btn"]'), 'Confirm overwrite');
    assert.equal((await agent.call('palepay.settings.get', {})).settings.default_audience, 'private', 'First save click on conflicted Settings draft must not overwrite Core');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal((await agent.call('palepay.settings.get', {})).settings.default_audience, 'public');
    await page.selectOption('#set-default-aud', 'friends');
    await page.click('[data-testid="save-settings-btn"]');
    await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));

    // 17d. Same-route overlapping activity.get responses cannot show "Updated audience to Private." while detail is Public.
    const pubPm17d = (await agent.call('palepay.activity.list', {})).payments.find(
      (p) => p.can_change_visibility && p.audience === 'public'
    );
    assert.ok(pubPm17d, 'Fixture must have an editable public payment on page 1');
    await page.click('aside.rail a[href="/"]');
    await page.waitForSelector(`[data-payment-id="${pubPm17d.payment_id}"] a[href="/activity/${pubPm17d.payment_id}"]`);
    await page.click(`[data-payment-id="${pubPm17d.payment_id}"] a[href="/activity/${pubPm17d.payment_id}"]`);
    await page.waitForSelector('[data-set-audience="private"]');
    let phase17d = 'hold_vis_ack';
    let visAckReady17d;
    const visAckHeld17d = new Promise((r) => { visAckReady17d = r; });
    let releaseVisAck17d;
    let firstDetailReady17d;
    const firstDetailHeld17d = new Promise((r) => { firstDetailReady17d = r; });
    let releaseFirstDetail17d;
    let secondDetailReady17d;
    const secondDetailHeld17d = new Promise((r) => { secondDetailReady17d = r; });
    let releaseSecondDetail17d;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (phase17d === 'hold_vis_ack' && body?.name === 'palepay.activity.visibility.set') {
        phase17d = 'wait_for_poll_private';
        const resp = await route.fetch();
        const txt = await resp.text();
        visAckReady17d();
        await new Promise((r) => { releaseVisAck17d = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      if (phase17d === 'hold_first_detail' && body?.name === 'palepay.activity.get') {
        phase17d = 'hold_second_detail';
        const resp = await route.fetch();
        const txt = await resp.text();
        firstDetailReady17d();
        await new Promise((r) => { releaseFirstDetail17d = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      if (phase17d === 'hold_second_detail' && body?.name === 'palepay.activity.get') {
        phase17d = 'done';
        const resp = await route.fetch();
        const txt = await resp.text();
        secondDetailReady17d();
        await new Promise((r) => { releaseSecondDetail17d = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-set-audience="private"]');
    await visAckHeld17d;
    // Poll loads Private into store.activityDetail while write ack is still held.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="private"]')?.classList.contains('btn-primary'));
    phase17d = 'hold_first_detail';
    releaseVisAck17d();
    await firstDetailHeld17d;
    // Client B reverts payment to Public; poll loads newer core revision and fires second activity.get.
    const verBeforeBPub = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-same-route-public',
        expected_version: verBeforeBPub,
        payment_id: pubPm17d.payment_id,
        audience: 'public',
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await secondDetailHeld17d;
    // Release older Private detail first, then newer Public detail.
    releaseFirstDetail17d();
    await page.waitForTimeout(80);
    releaseSecondDetail17d();
    await page.waitForFunction(() => /superseded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Updated audience to Private/);
    assert.ok(await page.locator('[data-set-audience="public"].btn-primary').count() > 0, 'Detail view must display Public');
    await page.unroute('**/api/call');

    // (17d-ii) After A completes Friends update cleanly, B changes to Private (poll -> "Showing Private."),
    // then B changes to Public (poll -> "Showing Public.", NEVER stuck on "Showing Private.").
    await page.click('[data-set-audience="friends"]');
    await page.waitForFunction(() => /Updated audience to Friends/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    const verAfterFriends17d = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-after-friends-to-private',
        expected_version: verAfterFriends17d,
        payment_id: pubPm17d.payment_id,
        audience: 'private',
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="private"]')?.classList.contains('btn-primary'));
    assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Updated audience to Friends/);
    assert.match(await page.textContent('[data-testid="status-banner"]'), /Showing Private/);
    const verAfterPriv2_17d = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-second-change-to-public',
        expected_version: verAfterPriv2_17d,
        payment_id: pubPm17d.payment_id,
        audience: 'public',
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="public"]')?.classList.contains('btn-primary'));
    assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Showing Private/, 'Second external change must update warning banner to Public');
    assert.match(await page.textContent('[data-testid="status-banner"]'), /Showing Public/);

    // (17d-iii) Stale activity detail cannot broaden Private -> Friends with one click when poll learned newer rev before detail redrew!
    let balHeldBroadenReady;
    const balHeldBroaden = new Promise((r) => { balHeldBroadenReady = r; });
    let releaseBalBroaden;
    let balBroadenFulfilled;
    const balBroadenDone = new Promise((r) => { balBroadenFulfilled = r; });
    let holdBalBroaden = true;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdBalBroaden && body?.name === 'palepay.balance.get') {
        holdBalBroaden = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        balHeldBroadenReady();
        await new Promise((r) => { releaseBalBroaden = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        balBroadenFulfilled();
        return;
      }
      await route.continue();
    });
    const verBeforeStaleBroaden = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-private-before-stale-click',
        expected_version: verBeforeStaleBroaden,
        payment_id: pubPm17d.payment_id,
        audience: 'private',
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await balHeldBroaden;
    // Page still shows Public while store.version already learned rev+1; clicking Friends must NOT broaden Private -> Friends!
    await page.click('[data-set-audience="friends"]');
    await page.waitForFunction(() => /Review before changing it again/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal((await agent.call('palepay.activity.get', { payment_id: pubPm17d.payment_id })).payment.audience, 'private', 'Stale activity detail click must not broaden Private to Friends');
    releaseBalBroaden();
    await balBroadenDone;
    await page.unroute('**/api/call');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="private"]')?.classList.contains('btn-primary'));
    // Restore to Public for subsequent checks.
    await page.click('[data-set-audience="public"]');
    await page.waitForFunction(() => /Updated audience to Public/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));

    // (17d-iv) Failed activity.get during stale_version recovery must NOT claim "refreshed to the latest version"
    // and must recover on the very next poll once connectivity returns!
    await page.click('[data-set-audience="private"]');
    await page.waitForFunction(() => /Updated audience to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    let blockPoll17d4 = true;
    let failDetail17d4 = true;
    const heldPolls17d4 = [];
    const heldPolls17d4Done = [];
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (blockPoll17d4 && body?.name === 'palepay.settings.get') {
        let doneRes;
        heldPolls17d4Done.push(new Promise((r) => { doneRes = r; }));
        await new Promise((r) => heldPolls17d4.push(r));
        await route.continue().catch(() => {});
        doneRes();
        return;
      }
      if (body?.name === 'palepay.activity.visibility.set') {
        blockPoll17d4 = false;
      }
      if (failDetail17d4 && body?.name === 'palepay.activity.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Detail read down' }) });
        return;
      }
      await route.continue();
    });
    const verBeforeFailDetail = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.activity.visibility.set', {
        request_id: 'client-b-public-while-detail-read-fails',
        expected_version: verBeforeFailDetail,
        payment_id: pubPm17d.payment_id,
        audience: 'public',
      })).status,
      'committed'
    );
    await page.click('[data-set-audience="friends"]');
    await page.waitForFunction(() => /Could not refresh the latest payment details/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /refreshed to the latest version/i);
    assert.equal(await page.locator('[data-set-audience="private"]').isDisabled(), true);
    assert.equal((await agent.call('palepay.activity.get', { payment_id: pubPm17d.payment_id })).payment.audience, 'public');
    // Restore connectivity and trigger a single focus poll -> detail MUST refresh to Public, re-enable Private, and clear the stale sync warning banner!
    failDetail17d4 = false;
    while (heldPolls17d4.length) heldPolls17d4.shift()();
    await Promise.all(heldPolls17d4Done);
    await page.unroute('**/api/call');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="public"]')?.classList.contains('btn-primary'));
    assert.equal(await page.locator('[data-set-audience="private"]').isDisabled(), false, 'Recovered poll must re-enable Private button so user can restore intended privacy');
    assert.equal(await page.locator('[data-testid="status-banner"]').count(), 0, 'Sync recovery warning banner must clear after detail recovers');

    // 17e. Failing initial poll settings.get disables activity audience button; recovery re-enables it.
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.settings.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Poll settings failure' }) });
        return;
      }
      await route.continue();
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="private"]')?.disabled === true);
    await page.unroute('**/api/call');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-set-audience="private"]')?.disabled === false);

    // 17f. Post-ack balance.get refresh window (armed strictly AFTER write response fulfills) preserves newer drafts
    // across payments.send, requests.create, splits.create, and transfers.create AND blocks duplicate request/split submits!
    // (i) payments.send post-ack refresh window: select Private while balance.get is held -> stays on /pay with Private!
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('#pay-recipient-search');
    await page.click('[data-pick-profile="pr-mira"]');
    await page.fill('#pay-amount', '6.00');
    await page.fill('#pay-note', 'Post-ack pay');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    let payAckFulfilled17f = false;
    let payBalReady17f;
    const payBalHeld17f = new Promise((r) => { payBalReady17f = r; });
    let releasePayBal17f;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.payments.send') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        payAckFulfilled17f = true;
        return;
      }
      if (payAckFulfilled17f && body?.name === 'palepay.balance.get') {
        payAckFulfilled17f = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        payBalReady17f();
        await new Promise((r) => { releasePayBal17f = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="confirm-pay-btn"]');
    await payBalHeld17f;
    await page.selectOption('#pay-audience', 'private');
    releasePayBal17f();
    await page.waitForFunction(() => /Sent \$6\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.match(page.url(), /\/pay/, 'Must stay on /pay when edited during post-ack refresh');
    assert.equal(await page.inputValue('#pay-audience'), 'private', 'Private choice selected during post-ack refresh must survive');
    await page.unroute('**/api/call');

    // (ii) requests.create post-ack refresh window: a focus poll redraw + second submit on unchanged form creates ZERO duplicate requests,
    // while editing the note preserves the new draft on /pay!
    await page.click('button.tab:has-text("Request")');
    await page.fill('#pay-amount', '8.00');
    await page.fill('#pay-note', 'Req post-ack');
    const reqsBefore17f = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
    let reqAckFulfilled17f = false;
    let reqBalReady17f;
    const reqBalHeld17f = new Promise((r) => { reqBalReady17f = r; });
    let releaseReqBal17f;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.requests.create') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        reqAckFulfilled17f = true;
        return;
      }
      if (reqAckFulfilled17f && body?.name === 'palepay.balance.get') {
        reqAckFulfilled17f = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        reqBalReady17f();
        await new Promise((r) => { releaseReqBal17f = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.evaluate(() => { window.__origReqForm = document.querySelector('main form'); });
    await page.click('[data-testid="pay-submit-btn"]');
    await reqBalHeld17f;
    // Focus poll replaces the <form> DOM node while post-commit refresh is held; assert actual form replacement,
    // then verify submit button stays disabled and dispatchEvent submit creates ZERO duplicates!
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('main form') && document.querySelector('main form') !== window.__origReqForm);
    assert.equal(await page.locator('[data-testid="pay-submit-btn"]').isDisabled(), true, 'Replaced request submit button must stay disabled during post-commit refresh');
    await page.evaluate(() => document.querySelector('main form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await page.waitForTimeout(80);
    assert.equal((await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length, reqsBefore17f + 1, 'Second submit on replaced form during post-commit refresh must not create duplicate request');
    await page.fill('#pay-note', 'Edited during refresh');
    releaseReqBal17f();
    await page.waitForFunction(() => /Requested \$8\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.match(page.url(), /\/pay/, 'Must stay on /pay when request draft edited during post-ack refresh');
    assert.equal(await page.inputValue('#pay-note'), 'Edited during refresh');
    await page.unroute('**/api/call');
    // Network failure on requests.create must re-enable the submit button so the user can retry!
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.requests.create') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForFunction(() => /Connection lost|retry/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.locator('[data-testid="pay-submit-btn"]').isDisabled(), false, 'Request submit button must be re-enabled after network error');
    await page.unroute('**/api/call');
    await page.fill('#pay-amount', '');
    await page.fill('#pay-note', '');

    // (iii) splits.create post-ack refresh window: focus poll redraw + second submit creates ZERO duplicate splits,
    // while editing title preserves the new draft on /splits!
    await page.click('aside.rail a[href="/splits"]');
    await page.waitForSelector('[data-testid="open-split-form-btn"]');
    await page.click('[data-testid="open-split-form-btn"]');
    await page.waitForSelector('#sp-title');
    await page.fill('#sp-title', 'Taco Tuesday');
    await page.fill('#sp-total', '40.00');
    await page.check('[data-split-person="pr-mira"]');
    const splitsBefore17f = (await agent.call('palepay.splits.list', {})).splits.length;
    let splitAckFulfilled17f = false;
    let splitBalReady17f;
    const splitBalHeld17f = new Promise((r) => { splitBalReady17f = r; });
    let releaseSplitBal17f;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.splits.create') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        splitAckFulfilled17f = true;
        return;
      }
      if (splitAckFulfilled17f && body?.name === 'palepay.balance.get') {
        splitAckFulfilled17f = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        splitBalReady17f();
        await new Promise((r) => { releaseSplitBal17f = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.evaluate(() => { window.__origSplitForm = document.querySelector('main form'); });
    await page.click('[data-testid="submit-split-btn"]');
    await splitBalHeld17f;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('main form') && document.querySelector('main form') !== window.__origSplitForm);
    assert.equal(await page.locator('[data-testid="submit-split-btn"]').isDisabled(), true, 'Replaced split submit button must stay disabled during post-commit refresh');
    await page.evaluate(() => document.querySelector('main form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await page.waitForTimeout(80);
    assert.equal((await agent.call('palepay.splits.list', {})).splits.length, splitsBefore17f + 1, 'Second submit on replaced form during post-commit refresh must not create duplicate split');
    await page.fill('#sp-title', 'Next weekend brunch');
    releaseSplitBal17f();
    await page.waitForFunction(() => /Created split "Taco Tuesday"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.match(page.url(), /\/splits$/, 'Must stay on /splits when split draft edited in flight');
    assert.equal(await page.inputValue('#sp-title'), 'Next weekend brunch', 'Newer split title must survive commit ack');
    await page.unroute('**/api/call');
    // Network failure on splits.create must re-enable the submit button for retry!
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.splits.create') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="submit-split-btn"]');
    await page.waitForFunction(() => /Connection lost|retry/i.test(document.querySelector('main .banner-error')?.textContent || ''));
    assert.equal(await page.locator('[data-testid="submit-split-btn"]').isDisabled(), false, 'Split submit button must be re-enabled after network error');
    await page.unroute('**/api/call');
    await page.fill('#sp-title', '');
    await page.fill('#sp-total', '');
    await page.click('[data-testid="open-split-form-btn"]');

    // (iv) transfers.create post-ack refresh window (armed strictly AFTER write response fulfills): enter 12.00 + Instant -> preserved!
    await page.click('aside.rail a[href="/balance"]');
    await page.waitForSelector('#tr-amount');
    await page.fill('#tr-amount', '15.00');
    await page.click('[data-testid="review-transfer-btn"]');
    await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
    let trAckFulfilled17f = false;
    let trBalReady17f;
    const trBalHeld17f = new Promise((r) => { trBalReady17f = r; });
    let releaseTrBal17f;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.transfers.create') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        trAckFulfilled17f = true;
        return;
      }
      if (trAckFulfilled17f && body?.name === 'palepay.balance.get') {
        trAckFulfilled17f = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        trBalReady17f();
        await new Promise((r) => { releaseTrBal17f = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="confirm-transfer-btn"]');
    await trBalHeld17f;
    await page.fill('#tr-amount', '12.00');
    await page.click('[data-speed="instant"]');
    releaseTrBal17f();
    await page.waitForFunction(() => /Standard transfer of \$15\.00 initiated/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.inputValue('#tr-amount'), '12.00', 'Newer transfer amount must survive commit ack');
    assert.ok(await page.locator('[data-speed="instant"].active').count() > 0, 'Newer transfer speed must survive commit ack');
    await page.unroute('**/api/call');
    await page.fill('#tr-amount', '');
    await page.click('[data-speed="standard"]');

    // 17g. Failed same-epoch stale_version recovery sends exactly 1 payments.send attempt (never retries blindly).
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button.tab:has-text("Pay")');
    await page.click('button.tab:has-text("Pay")');
    await page.fill('#pay-amount', '5.00');
    await page.fill('#pay-note', 'Stale recovery count');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    let paySendAttempts17g = 0;
    let holdPoll17g = true;
    const heldPolls17g = [];
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdPoll17g && body?.name === 'palepay.settings.get') {
        await new Promise((r) => heldPolls17g.push(r));
        await route.continue().catch(() => {});
        return;
      }
      if (body?.name === 'palepay.payments.send') {
        paySendAttempts17g += 1;
        holdPoll17g = false;
        while (heldPolls17g.length) heldPolls17g.shift()();
      } else if (paySendAttempts17g > 0 && body?.name === 'palepay.balance.get') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Stale recovery balance failure' }) }).catch(() => {});
        return;
      }
      await route.continue().catch(() => {});
    });
    const verBeforeStale17g = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.settings.privacy.set', {
        request_id: 'bump-ver-for-stale-recovery-17g',
        expected_version: verBeforeStale17g,
        default_audience: 'friends',
        email_notices: true,
      })).status,
      'committed'
    );
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForSelector('[data-testid="preview-error"]');
    assert.equal(paySendAttempts17g, 1, 'Failed same-epoch stale_version recovery must not retry payments.send');
    holdPoll17g = false;
    while (heldPolls17g.length) heldPolls17g.shift()();
    await page.unroute('**/api/call');
    // Recover from 17g's simulated balance failure before continuing to 17h.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-testid="pay-submit-btn"]')?.disabled === false);

    // 17h. Stale split cancellation and stale request cancellation cannot cancel updated amounts the user never saw!
    await page.click('aside.rail a[href="/splits"]');
    await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
    await page.click('[data-split-id="sp-0001"] a.btn');
    await page.waitForSelector('[data-testid="cancel-split-btn"]');
    let spCancelBalReady;
    const spCancelBalHeld = new Promise((r) => { spCancelBalReady = r; });
    let releaseSpCancelBal;
    let spCancelBalDoneResolve;
    const spCancelBalDone = new Promise((r) => { spCancelBalDoneResolve = r; });
    let holdSpCancelBal = true;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdSpCancelBal && body?.name === 'palepay.balance.get') {
        holdSpCancelBal = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        spCancelBalReady();
        await new Promise((r) => { releaseSpCancelBal = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        spCancelBalDoneResolve();
        return;
      }
      await route.continue();
    });
    const verBeforeSp2700 = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.splits.update', {
        request_id: 'client-b-bump-split-2700',
        expected_version: verBeforeSp2700,
        split_id: 'sp-0001',
        total_cents: 270000,
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await spCancelBalHeld;
    await page.click('[data-testid="cancel-split-btn"]');
    await page.waitForFunction(() => /changed in another session/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.status, 'open', 'Stale split cancel must not cancel updated $2,700 shares');
    releaseSpCancelBal();
    await spCancelBalDone;
    await page.unroute('**/api/call');

    // Same protection on /requests individual cancel button (rq-0007).
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('button.tab:has-text("Outgoing")');
    await page.click('button.tab:has-text("Outgoing")');
    await page.waitForSelector('[data-cancel-request="rq-0007"]');
    let rqCancelBalReady;
    const rqCancelBalHeld = new Promise((r) => { rqCancelBalReady = r; });
    let releaseRqCancelBal;
    let rqCancelBalDoneResolve;
    const rqCancelBalDone = new Promise((r) => { rqCancelBalDoneResolve = r; });
    let holdRqCancelBal = true;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdRqCancelBal && body?.name === 'palepay.balance.get') {
        holdRqCancelBal = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        rqCancelBalReady();
        await new Promise((r) => { releaseRqCancelBal = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        rqCancelBalDoneResolve();
        return;
      }
      await route.continue();
    });
    const verBeforeSp2900 = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.splits.update', {
        request_id: 'client-b-bump-split-2900',
        expected_version: verBeforeSp2900,
        split_id: 'sp-0001',
        total_cents: 290000,
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await rqCancelBalHeld;
    await page.click('[data-cancel-request="rq-0007"]');
    await page.waitForFunction(() => /changed in another session/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    const rq0007Live = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find((r) => r.payment_request_id === 'rq-0007');
    assert.equal(rq0007Live.status, 'open', 'Stale request cancel must not cancel updated rq-0007 amount');
    releaseRqCancelBal();
    await rqCancelBalDone;
    await page.unroute('**/api/call');

    // (17h-ii) Reminder poll-before-network-error must immediately recognize the committed reminder (no duplicate remind!).
    const remBefore17h2 = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find((r) => r.payment_request_id === 'rq-0007').reminder_count;
    let holdRemNet = true;
    let remNetReady;
    const remNetHeld = new Promise((r) => { remNetReady = r; });
    let releaseRemNet;
    let remNetDoneResolve;
    const remNetDone = new Promise((r) => { remNetDoneResolve = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdRemNet && body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === 'rq-0007') {
        holdRemNet = false;
        const resp = await route.fetch();
        assert.equal((await resp.json()).status, 'committed');
        remNetReady();
        await new Promise((r) => { releaseRemNet = r; });
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        remNetDoneResolve();
        return;
      }
      await route.continue();
    });
    await page.click('[data-remind-request="rq-0007"]');
    await remNetHeld;
    // Focus poll observes the new reminder_count BEFORE the network_error arrives!
    // Remind button MUST remain disabled while the first attempt is still outstanding (preventing a second reminder!).
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(
      (expected) => {
        const txt = document.querySelector('[data-request-id="rq-0007"]')?.textContent || '';
        return txt.includes(`Reminded ${expected}`);
      },
      remBefore17h2 + 1
    );
    assert.equal(await page.locator('[data-remind-request="rq-0007"]').isDisabled(), true, 'Remind button must stay disabled after poll redraw while first reminder attempt is outstanding');
    releaseRemNet();
    await remNetDone;
    await page.waitForFunction(() => /already recorded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.equal(await page.textContent('[data-remind-request="rq-0007"]'), 'Remind', 'Reconciled reminder must not show Retry last reminder');
    assert.equal(await page.locator('[data-remind-request="rq-0007"]').isDisabled(), false, 'Remind button must re-enable after attempt settles');
    assert.equal(
      (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find((r) => r.payment_request_id === 'rq-0007').reminder_count,
      remBefore17h2 + 1
    );
    await page.unroute('**/api/call');

    // (17h-iii) Dropped reminder before reaching Core + request canceled externally + poll before network error
    // must NOT falsely report "already recorded (now reminded 0×)"!
    const otherOpenOut = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.find(
      (r) => r.payment_request_id !== 'rq-0007' && r.reminder_count === 0
    );
    assert.ok(otherOpenOut, 'Fixture must have another unreminded open outgoing request');
    let holdDropRem = true;
    let dropRemReady;
    const dropRemHeld = new Promise((r) => { dropRemReady = r; });
    let releaseDropRem;
    let dropRemDoneResolve;
    const dropRemDone = new Promise((r) => { dropRemDoneResolve = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdDropRem && body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === otherOpenOut.payment_request_id) {
        holdDropRem = false;
        dropRemReady();
        await new Promise((r) => { releaseDropRem = r; });
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        dropRemDoneResolve();
        return;
      }
      await route.continue();
    });
    await page.click(`[data-remind-request="${otherOpenOut.payment_request_id}"]`);
    await dropRemHeld;
    // Cancel that request from another client BEFORE releasing the network error!
    const verBeforeCancelOther = (await agent.call('palepay.settings.get', {})).version;
    assert.equal(
      (await agent.call('palepay.requests.cancel', {
        request_id: 'cancel-other-during-dropped-remind',
        expected_version: verBeforeCancelOther,
        payment_request_id: otherOpenOut.payment_request_id,
      })).status,
      'committed'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(
      (id) => !document.querySelector(`[data-remind-request="${id}"]`),
      otherOpenOut.payment_request_id
    );
    releaseDropRem();
    await dropRemDone;
    await page.waitForFunction(() => /canceled|no reminder can be sent/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /already recorded/i, 'Canceled request with 0 reminders must not falsely claim reminder was recorded');
    await page.unroute('**/api/call');

    // 17i. Replacing the bound account clears old owner's draft AND a late Epoch-1 ack does NOT erase the new owner's draft!
    await page.click('aside.rail a[href="/pay"]');
    await page.waitForSelector('button.tab:has-text("Request")');
    await page.click('button.tab:has-text("Request")');
    if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
      await page.click('[data-pick-profile="pr-mira"]');
    }
    await page.fill('#pay-amount', '8.00');
    await page.fill('#pay-note', 'Old account private draft');
    let lateReqHeldReady;
    const lateReqHeld = new Promise((r) => { lateReqHeldReady = r; });
    let releaseLateReq;
    let lateReqFulfilled;
    const lateReqDone = new Promise((r) => { lateReqFulfilled = r; });
    let holdLateReq = true;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (holdLateReq && body?.name === 'palepay.requests.create') {
        holdLateReq = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        lateReqHeldReady();
        await new Promise((r) => { releaseLateReq = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        lateReqFulfilled();
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="pay-submit-btn"]');
    await lateReqHeld;

    const snapBeforeAcctSwap = await infra.call('env.snapshot');
    const secondAcctSeed = JSON.parse(JSON.stringify(snapStart.snapshot.data));
    secondAcctSeed.account_id = 'palepay-second';
    secondAcctSeed.owner_person_id = 'person-second';
    secondAcctSeed.profiles.find((p) => p.profile_id === secondAcctSeed.owner_profile_id).display_name = 'Second Owner';
    secondAcctSeed.profiles.find((p) => p.profile_id === secondAcctSeed.owner_profile_id).person_id = 'person-second';
    const secondBinding = JSON.parse(JSON.stringify(snapStart.snapshot.binding));
    secondBinding.accounts[0].account_id = 'palepay-second';
    secondBinding.accounts[0].owner_person_id = 'person-second';
    secondBinding.people.push({ person_id: 'person-second', name: 'Second Owner' });
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapBeforeAcctSwap.version,
        request_id: 'load-second-owner-account',
        data: secondAcctSeed,
        binding: secondBinding,
        policies: snapBeforeAcctSwap.snapshot.policies,
        bundle: snapBeforeAcctSwap.snapshot.resources.bundle,
        virtual_now: snapBeforeAcctSwap.snapshot.virtual_now,
      })).status,
      'ready'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    // Wait strictly until the replacement account poll has ACTUALLY completed (Second Owner rendered in rail).
    await page.waitForFunction(() => /Second Owner/.test(document.querySelector('aside.rail .me-name')?.textContent || ''));
    assert.equal(await page.inputValue('#pay-amount'), '', 'Account replacement must clear previous owner amount');
    assert.equal(await page.inputValue('#pay-note'), '', 'Account replacement must clear previous owner note');
    // New owner enters their own draft; releasing the late Epoch-1 request ack must NOT erase it!
    await page.fill('#pay-amount', '17.25');
    await page.fill('#pay-note', 'New owner draft');
    releaseLateReq();
    await lateReqDone;
    await page.waitForTimeout(100);
    assert.equal(await page.inputValue('#pay-amount'), '17.25', 'Late Epoch-1 ack must not erase new owner amount');
    assert.equal(await page.inputValue('#pay-note'), 'New owner draft', 'Late Epoch-1 ack must not erase new owner note');
    await page.unroute('**/api/call');
    await page.fill('#pay-amount', '');
    await page.fill('#pay-note', '');

    // 17j. Old Epoch-1 split creation post-commit balance.get resolving AFTER account replacement must NOT erase the new owner's split draft!
    await page.click('aside.rail a[href="/splits"]');
    await page.waitForSelector('[data-testid="open-split-form-btn"]');
    await page.click('[data-testid="open-split-form-btn"]');
    await page.waitForSelector('#sp-title');
    await page.fill('#sp-title', 'Old Epoch Split');
    await page.fill('#sp-total', '30.00');
    await page.check('[data-split-person="pr-mira"]');
    let oldSpAckFulfilled = false;
    let oldSpBalReady;
    const oldSpBalHeld = new Promise((r) => { oldSpBalReady = r; });
    let releaseOldSpBal;
    let oldSpBalDoneResolve;
    const oldSpBalDone = new Promise((r) => { oldSpBalDoneResolve = r; });
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON?.();
      if (body?.name === 'palepay.splits.create') {
        const resp = await route.fetch();
        const txt = await resp.text();
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        oldSpAckFulfilled = true;
        return;
      }
      if (oldSpAckFulfilled && body?.name === 'palepay.balance.get') {
        oldSpAckFulfilled = false;
        const resp = await route.fetch();
        const txt = await resp.text();
        oldSpBalReady();
        await new Promise((r) => { releaseOldSpBal = r; });
        await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
        oldSpBalDoneResolve();
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="submit-split-btn"]');
    await oldSpBalHeld;
    // Replace account to third owner while old split's post-commit balance.get is still held!
    const snapBeforeThird = await infra.call('env.snapshot');
    const thirdAcctSeed = JSON.parse(JSON.stringify(snapStart.snapshot.data));
    thirdAcctSeed.account_id = 'palepay-third';
    thirdAcctSeed.owner_person_id = 'person-third';
    thirdAcctSeed.profiles.find((p) => p.profile_id === thirdAcctSeed.owner_profile_id).display_name = 'Third Owner';
    thirdAcctSeed.profiles.find((p) => p.profile_id === thirdAcctSeed.owner_profile_id).person_id = 'person-third';
    const thirdBinding = JSON.parse(JSON.stringify(snapStart.snapshot.binding));
    thirdBinding.accounts[0].account_id = 'palepay-third';
    thirdBinding.accounts[0].owner_person_id = 'person-third';
    thirdBinding.people.push({ person_id: 'person-third', name: 'Third Owner' });
    assert.equal(
      (await callRetryLock(infra, 'env.load_seed', {
        expected_version: snapBeforeThird.version,
        request_id: 'load-third-owner-account',
        data: thirdAcctSeed,
        binding: thirdBinding,
        policies: snapBeforeThird.snapshot.policies,
        bundle: snapBeforeThird.snapshot.resources.bundle,
        virtual_now: snapBeforeThird.snapshot.virtual_now,
      })).status,
      'ready'
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => /Third Owner/.test(document.querySelector('aside.rail .me-name')?.textContent || ''));
    // Third Owner opens split form and enters their own draft; releasing the old Epoch-1 balance.get must NOT close or clear it!
    await page.click('[data-testid="open-split-form-btn"]');
    await page.waitForSelector('#sp-title');
    await page.fill('#sp-title', 'Third Owner Dinner');
    await page.fill('#sp-total', '17.25');
    await page.fill('#sp-note', 'New owner draft');
    await page.check('[data-split-person="pr-theo"]');
    releaseOldSpBal();
    await oldSpBalDone;
    await page.waitForTimeout(100);
    assert.equal(await page.inputValue('#sp-title'), 'Third Owner Dinner', 'Old split refresh must not clear new owner split title');
    assert.equal(await page.inputValue('#sp-total'), '17.25', 'Old split refresh must not clear new owner split total');
    assert.equal(await page.inputValue('#sp-note'), 'New owner draft', 'Old split refresh must not clear new owner split note');
    assert.equal(await page.isChecked('[data-split-person="pr-theo"]'), true, 'Old split refresh must not clear new owner participant');
    await page.unroute('**/api/call');
    await page.fill('#sp-title', '');
    await page.fill('#sp-total', '');
    await page.fill('#sp-note', '');
  });
});

describe('PalePay Web Host HTTP 400 timeouts, split overwrite/note replay, and canceled reminder poll', () => {
  it('replays after HTTP 400 MCP timeouts without duplicating, applies split overwrite cleanly, preserves note replay, and updates canceled uncertain reminder banners', async () => {
    await withSession(async ({ page, infra, agent, errors }) => {
      // 18a. Web Host HTTP 400 timeout after Core commits: retrying request, split, or reminder replays original request_id (ZERO duplicates!).
      // (i) requests.create
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '11.25');
      await page.fill('#pay-note', 'Timeout replay req');
      const reqsBefore18a = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      let timeoutOnceReq = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (timeoutOnceReq && body?.name === 'palepay.requests.create') {
          timeoutOnceReq = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Request timed out' }) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(150);
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$11\.25/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length,
        reqsBefore18a + 1,
        'Retrying requests.create after Web Host HTTP 400 timeout must not create a duplicate request'
      );

      // (ii) splits.create
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Timeout Split');
      await page.fill('#sp-total', '36.00');
      await page.check('[data-split-person="pr-mira"]');
      const splitsBefore18a = (await agent.call('palepay.splits.list', {})).splits.length;
      let timeoutOnceSplit = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (timeoutOnceSplit && body?.name === 'palepay.splits.create') {
          timeoutOnceSplit = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Request timed out' }) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(150);
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Timeout Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitsBefore18a + 1,
        'Retrying splits.create after Web Host HTTP 400 timeout must not create a duplicate split'
      );

      // (iii) requests.remind
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      await page.waitForSelector('[data-remind-request="rq-0007"]');
      const remBefore18a = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find((r) => r.payment_request_id === 'rq-0007').reminder_count;
      let timeoutOnceRem = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (timeoutOnceRem && body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === 'rq-0007') {
          timeoutOnceRem = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Request timed out' }) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-remind-request="rq-0007"]');
      await page.waitForFunction(() => /Retry last reminder/.test(document.querySelector('[data-remind-request="rq-0007"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('[data-remind-request="rq-0007"]');
      await page.waitForFunction(() => /already recorded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.find((r) => r.payment_request_id === 'rq-0007').reminder_count,
        remBefore18a + 1,
        'Retrying requests.remind after Web Host HTTP 400 timeout must not increment reminder_count twice'
      );

      // Strip only the 3 expected Chromium console lines produced by our synthetic HTTP 400 timeout responses.
      for (let i = errors.length - 1; i >= 0; i--) {
        if (/status of 400/i.test(errors[i])) errors.splice(i, 1);
      }

      // 18b. Split retry with a modified note after lost ack + poll preserves original payload fingerprint -> 1 history entry, ZERO duplicate commit.
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      const snapBefore18b = await infra.call('env.snapshot');
      const histBefore18b = (snapBefore18b.snapshot.data.splits.find((s) => s.split_id === 'sp-0001').history || []).length;
      await page.fill('#edit-sp-total', '1850.00');
      await page.fill('#edit-sp-note', 'Updated cabin note');
      let dropSplitNoteOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropSplitNoteOnce && body?.name === 'palepay.splits.update') {
          dropSplitNoteOnce = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Poll observes the committed $1,850 + updated note before retry!
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="split-conflict-banner"]');
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Confirm overwrite/.test(document.querySelector('[data-testid="edit-split-form"] button[type="submit"]')?.textContent || ''));
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,850\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const snapAfter18b = await infra.call('env.snapshot');
      const spAfter18b = snapAfter18b.snapshot.data.splits.find((s) => s.split_id === 'sp-0001');
      assert.equal(spAfter18b.total_cents, 185000);
      assert.equal(spAfter18b.note, 'Updated cabin note');
      assert.equal((spAfter18b.history || []).length, histBefore18b + 1, 'Retrying split edit with modified note after poll must replay receipt without creating a second history entry');

      // 18c. Confirm overwrite after lost ack + external change to $1,900 actually overwrites Core to $1,800 (does NOT replay old receipt and leave Core at $1,900!).
      await page.fill('#edit-sp-total', '1800.00');
      let dropSplit1800Once = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropSplit1800Once && body?.name === 'palepay.splits.update') {
          dropSplit1800Once = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      const verBefore1900 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'ext-1900-after-lost-1800',
          expected_version: verBefore1900,
          split_id: 'sp-0001',
          total_cents: 190000,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /\$1,900\.00/.test(document.querySelector('[data-testid="split-conflict-banner"]')?.textContent || ''));
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Confirm overwrite/.test(document.querySelector('[data-testid="edit-split-form"] button[type="submit"]')?.textContent || ''));
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,800\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents,
        180000,
        'Confirm overwrite after lost ack + external change must apply $1,800 in Core rather than replaying stale receipt over $1,900'
      );

      // (18c-ii) Superseded replay WITHOUT an intervening poll: detects live $1,880, warns instead of falsely announcing $1,750, preserves 1750.00 draft, and lets Confirm overwrite apply $1,750!
      await page.fill('#edit-sp-total', '1750.00');
      let phase18c2 = 'drop';
      const heldPolls18c2 = [];
      const releasePolls18c2 = () => {
        phase18c2 = 'open';
        while (heldPolls18c2.length) heldPolls18c2.shift()();
      };
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (phase18c2 === 'drop' && body?.name === 'palepay.splits.update') {
          phase18c2 = 'block_poll';
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        if (phase18c2 === 'block_poll' && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPolls18c2.push(r));
          await route.continue();
          return;
        }
        if (phase18c2 === 'block_poll' && body?.name === 'palepay.splits.update') {
          releasePolls18c2();
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      const verBefore1880 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'ext-1880-before-nopoll-retry',
          expected_version: verBefore1880,
          split_id: 'sp-0001',
          total_cents: 188000,
        })).status,
        'committed'
      );
      // Click Save WITHOUT polling first: replayed receipt sees live $1,880 -> warns & keeps 1750.00 draft!
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /superseded.*\$1,880\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Updated split total to \$1,750\.00/);
      assert.equal(await page.inputValue('#edit-sp-total'), '1750.00', 'Superseded replay must preserve the user draft');
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 188000);
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,750\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 175000);

      // 18d. Dropped reminder before Core -> network_error -> external cancel -> poll replaces stale "Click again to retry safely." banner with closed-request notice!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      const unreminded18d = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.find(
        (r) => r.reminder_count === 0
      );
      assert.ok(unreminded18d, 'Need an unreminded open outgoing request for 18d');
      await page.waitForSelector(`[data-remind-request="${unreminded18d.payment_request_id}"]`);
      let dropBeforeCore18d = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropBeforeCore18d && body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === unreminded18d.payment_request_id) {
          dropBeforeCore18d = false;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click(`[data-remind-request="${unreminded18d.payment_request_id}"]`);
      await page.waitForFunction(() => /Click again to retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.textContent(`[data-remind-request="${unreminded18d.payment_request_id}"]`), 'Retry last reminder');
      await page.unroute('**/api/call');
      // Externally cancel the request, then poll: retry button disappears AND banner updates from "Click again to retry safely" to canceled!
      const verBeforeCancel18d = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.requests.cancel', {
          request_id: 'cancel-uncertain-rem-before-poll-18d',
          expected_version: verBeforeCancel18d,
          payment_request_id: unreminded18d.payment_request_id,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /is now canceled; no reminder can be sent/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Click again to retry safely/i);
      assert.equal(await page.locator(`[data-remind-request="${unreminded18d.payment_request_id}"]`).count(), 0);

      // 18e. P1 #2: HTTP 401 on retry after HTTP 400 timeout must preserve original request_id so next retry creates ZERO duplicates!
      // (i) requests.create
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '13.50');
      await page.fill('#pay-note', '401 retry preserves receipt');
      const reqsBefore18e = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      let step18eReq = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.requests.create') {
          step18eReq += 1;
          if (step18eReq === 1) {
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Request timed out' }) });
            return;
          }
          if (step18eReq === 2) {
            await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Access link required' }) });
            return;
          }
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /could not process|Please try again/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$13\.50/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length,
        reqsBefore18e + 1,
        'HTTP 401 on retry after HTTP 400 timeout must not discard pendingWrites and create duplicate request'
      );

      // (ii) splits.create
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Split 401 Retry');
      await page.fill('#sp-total', '44.00');
      await page.check('[data-split-person="pr-mira"]');
      const splitsBefore18e = (await agent.call('palepay.splits.list', {})).splits.length;
      let step18eSplit = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.create') {
          step18eSplit += 1;
          if (step18eSplit === 1) {
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Request timed out' }) });
            return;
          }
          if (step18eSplit === 2) {
            await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Access link required' }) });
            return;
          }
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /could not process|Please try again/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Split 401 Retry"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitsBefore18e + 1,
        'HTTP 401 on retry after HTTP 400 timeout must not discard pendingWrites and create duplicate split'
      );

      // Strip only expected Chromium console lines from our synthetic HTTP 400 / 401 responses.
      for (let i = errors.length - 1; i >= 0; i--) {
        if (/status of (400|401)/i.test(errors[i])) errors.splice(i, 1);
      }

      // 18f. P1 #1 + P2 #1: Delayed post-commit splits.get from Split A cannot overwrite Split B's editor,
      // AND edits typed into Split A during its own final splits.get are preserved!
      const splitB = (await agent.call('palepay.splits.list', {})).splits.find((s) => s.split_id !== 'sp-0001' && s.status === 'open');
      assert.ok(splitB, 'Need a second open split for cross-split editor isolation test');
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      // (i) Typing 1725.00 while Split A's final splits.get is held preserves 1725.00!
      await page.fill('#edit-sp-total', '1700.00');
      let spAUpdated = false;
      let holdSpAGetReady;
      const holdSpAGet = new Promise((r) => { holdSpAGetReady = r; });
      let releaseSpAGet;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.update' && body?.arguments?.split_id === 'sp-0001') {
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          spAUpdated = true;
          return;
        }
        if (spAUpdated && body?.name === 'palepay.splits.get' && body?.arguments?.split_id === 'sp-0001') {
          spAUpdated = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          holdSpAGetReady();
          await new Promise((r) => { releaseSpAGet = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await holdSpAGet;
      await page.fill('#edit-sp-total', '1725.00');
      releaseSpAGet();
      await page.waitForFunction(() => /Updated split total to \$1,700\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.inputValue('#edit-sp-total'), '1725.00', 'Draft typed during final splits.get must not be overwritten');
      await page.unroute('**/api/call');

      // (ii) Navigating to Split B while Split A's final splits.get is held MUST NOT overwrite Split B's editor with Split A's total!
      await page.fill('#edit-sp-total', '1680.00');
      let spAUpdated2 = false;
      let holdSpAGet2Ready;
      const holdSpAGet2 = new Promise((r) => { holdSpAGet2Ready = r; });
      let releaseSpAGet2;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.update' && body?.arguments?.split_id === 'sp-0001') {
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          spAUpdated2 = true;
          return;
        }
        if (spAUpdated2 && body?.name === 'palepay.splits.get' && body?.arguments?.split_id === 'sp-0001') {
          spAUpdated2 = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          holdSpAGet2Ready();
          await new Promise((r) => { releaseSpAGet2 = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await holdSpAGet2;
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector(`[data-split-id="${splitB.split_id}"] a.btn`);
      await page.click(`[data-split-id="${splitB.split_id}"] a.btn`);
      await page.waitForSelector('#edit-sp-total');
      await page.fill('#edit-sp-total', '40.00');
      releaseSpAGet2();
      await page.waitForFunction(() => /Updated split total to \$1,680\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.inputValue('#edit-sp-total'), '40.00', 'Delayed Split A response must NEVER overwrite Split B editor');
      await page.unroute('**/api/call');

      // 18g. P2 #2 + P2 #3 + P2 #5: Failed final splits.get does not raise false Confirm overwrite;
      // navigating away during superseded replay warns instead of announcing stale total; canceled split does not offer Confirm overwrite!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      await page.fill('#edit-sp-total', '1600.00');
      let failNextSpGet = false;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.update') {
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          failNextSpGet = true;
          return;
        }
        if (failNextSpGet && body?.name === 'palepay.splits.get') {
          failNextSpGet = false;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Detail read down' }) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,600\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="split-conflict-banner"]').count(), 0, 'Failed final detail read must not create a false overwrite conflict banner');
      assert.equal(await page.textContent('[data-testid="save-split-update-btn"]'), 'Save split update');
      await page.unroute('**/api/call');

      // Navigating away while superseded replay completes -> warn banner with live $1,620 (NOT ok $1,580)!
      await page.fill('#edit-sp-total', '1580.00');
      let phase18gNav = 'drop';
      const heldPolls18gNav = [];
      let replay1580Ready;
      const replay1580Held = new Promise((r) => { replay1580Ready = r; });
      let releaseReplay1580;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (phase18gNav === 'drop' && body?.name === 'palepay.splits.update') {
          phase18gNav = 'block_poll';
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        if (phase18gNav === 'block_poll' && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPolls18gNav.push(r));
          await route.continue();
          return;
        }
        if (phase18gNav === 'block_poll' && body?.name === 'palepay.splits.update') {
          phase18gNav = 'open';
          while (heldPolls18gNav.length) heldPolls18gNav.shift()();
          const resp = await route.fetch();
          const txt = await resp.text();
          replay1580Ready();
          await new Promise((r) => { releaseReplay1580 = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      const verBefore1620 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'ext-1620-before-nav-away',
          expected_version: verBefore1620,
          split_id: 'sp-0001',
          total_cents: 162000,
        })).status,
        'committed'
      );
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await replay1580Held;
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"]');
      releaseReplay1580();
      await page.waitForFunction(() => /superseded.*\$1,620\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Updated split total to \$1,580\.00/);
      await page.unroute('**/api/call');

      // Externally canceled split on replay must NOT mention "Confirm overwrite"!
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      if (await page.locator('[data-testid="reload-split-latest-btn"]').count()) {
        await page.click('[data-testid="reload-split-latest-btn"]');
      }
      await page.fill('#edit-sp-total', '1550.00');
      let phase18gCancel = 'drop';
      const heldPolls18gCancel = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (phase18gCancel === 'drop' && body?.name === 'palepay.splits.update') {
          phase18gCancel = 'block_poll';
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        if (phase18gCancel === 'block_poll' && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPolls18gCancel.push(r));
          await route.continue();
          return;
        }
        if (phase18gCancel === 'block_poll' && body?.name === 'palepay.splits.update') {
          phase18gCancel = 'open';
          while (heldPolls18gCancel.length) heldPolls18gCancel.shift()();
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      const verBeforeCancelSp = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.cancel', {
          request_id: 'cancel-sp-before-replay-18g',
          expected_version: verBeforeCancelSp,
          split_id: 'sp-0001',
        })).status,
        'committed'
      );
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /canceled and can no longer be edited/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.doesNotMatch(await page.textContent('[data-testid="status-banner"]'), /Confirm overwrite/i);
      assert.equal(await page.locator('[data-testid="edit-split-form"]').count(), 0);
      await page.unroute('**/api/call');
    });
  });

  it('preserves unresolved receipts across edited 401 drafts, guards delayed create redirects, keeps reminder reconciliation on 403, and preserves edits on refused split cancel', async () => {
    await withSession(async ({ page, infra, agent, errors }) => {
      // 19a (P1 #1): Draft A commits & drops ack -> poll -> edit to Draft B -> HTTP 401 -> restore Draft A -> retry => ZERO duplicates!
      // (i) requests.create
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '14.00');
      await page.fill('#pay-note', 'Draft A note');
      const reqsBefore19a = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      let step19aReq = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.requests.create') {
          step19aReq += 1;
          if (step19aReq === 1) {
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
            return;
          }
          if (step19aReq === 2) {
            await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Access link required' }) });
            return;
          }
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      await page.fill('#pay-note', 'Draft B rejected 401');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /could not process|Please try again/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.fill('#pay-note', 'Draft A note');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$14\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length,
        reqsBefore19a + 1,
        'Restoring Draft A after rejected Draft B must replay Draft A receipt with 0 duplicates'
      );

      // (ii) splits.create
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Split A Draft');
      await page.fill('#sp-total', '50.00');
      await page.fill('#sp-note', 'Split A note');
      await page.check('[data-split-person="pr-mira"]');
      const splitsBefore19a = (await agent.call('palepay.splits.list', {})).splits.length;
      let step19aSplit = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.create') {
          step19aSplit += 1;
          if (step19aSplit === 1) {
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
            return;
          }
          if (step19aSplit === 2) {
            await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Access link required' }) });
            return;
          }
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      await page.fill('#sp-note', 'Split B rejected 401');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /could not process|Please try again/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.fill('#sp-note', 'Split A note');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Split A Draft"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitsBefore19a + 1,
        'Restoring Split A after rejected Split B must replay Split A receipt with 0 duplicates'
      );

      // 19b (P1 #2): Delayed split-create ack must NOT hijack navigation off sp-0001 or lose its $1,712.34 draft;
      // and delayed request-create ack must NOT redirect away from /balance!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Delayed Nav Split');
      await page.fill('#sp-total', '36.00');
      await page.check('[data-split-person="pr-mira"]');
      let holdDelayedSplitReady;
      const holdDelayedSplit = new Promise((r) => { holdDelayedSplitReady = r; });
      let releaseDelayedSplit;
      let holdDelayedSplitOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdDelayedSplitOnce && body?.name === 'palepay.splits.create') {
          holdDelayedSplitOnce = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          holdDelayedSplitReady();
          await new Promise((r) => { releaseDelayedSplit = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await holdDelayedSplit;
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      await page.fill('#edit-sp-total', '1712.34');
      releaseDelayedSplit();
      await page.waitForFunction(() => /Created split "Delayed Nav Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.match(page.url(), /\/splits\/sp-0001$/, 'Delayed split-create ack must not yank user off sp-0001');
      assert.equal(await page.inputValue('#edit-sp-total'), '1712.34', 'sp-0001 draft must stay intact after delayed split-create ack');
      await page.unroute('**/api/call');

      // Sibling: delayed request-create ack must not redirect away from /balance!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '9.50');
      await page.fill('#pay-note', 'Delayed req nav');
      let holdDelayedReqReady;
      const holdDelayedReq = new Promise((r) => { holdDelayedReqReady = r; });
      let releaseDelayedReq;
      let holdDelayedReqOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdDelayedReqOnce && body?.name === 'palepay.requests.create') {
          holdDelayedReqOnce = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          holdDelayedReqReady();
          await new Promise((r) => { releaseDelayedReq = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await holdDelayedReq;
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      releaseDelayedReq();
      await page.waitForFunction(() => /Requested \$9\.50/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.match(page.url(), /\/balance$/, 'Delayed request-create ack must not redirect user off /balance');
      await page.unroute('**/api/call');

      // 19c (P2 #4): Committed reminder loses ack -> HTTP 403 on retry keeps Retry last reminder & uncertain state -> poll reconciles cleanly!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      await page.waitForSelector('[data-remind-request="rq-0007"]');
      let step19cRem = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.requests.remind' && body?.arguments?.payment_request_id === 'rq-0007') {
          step19cRem += 1;
          if (step19cRem === 1) {
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
            return;
          }
          if (step19cRem === 2) {
            await route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Invalid request token' }) });
            return;
          }
        }
        await route.continue();
      });
      await page.click('[data-remind-request="rq-0007"]');
      await page.waitForFunction(() => /Retry last reminder/.test(document.querySelector('[data-remind-request="rq-0007"]')?.textContent || ''));
      await page.click('[data-remind-request="rq-0007"]');
      await page.waitForFunction(() => /could not process|Please try again/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.textContent('[data-remind-request="rq-0007"]'), 'Retry last reminder', 'HTTP 403 retry must keep uncertain reminder state until reconciled');
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /already recorded/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.textContent('[data-remind-request="rq-0007"]'), 'Remind');

      // 19d (P2 #2): Refused splits.cancel stale-version recheck must preserve edits typed during the recheck!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"] a.btn');
      await page.click('[data-split-id="sp-0001"] a.btn');
      await page.waitForSelector('#edit-sp-total');
      if (await page.locator('[data-testid="reload-split-latest-btn"]').count()) {
        await page.click('[data-testid="reload-split-latest-btn"]');
      }
      let holdRecheckReady;
      const holdRecheck = new Promise((r) => { holdRecheckReady = r; });
      let releaseRecheck;
      let phase19d = 'block_poll';
      const heldPolls19d = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (phase19d === 'block_poll' && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPolls19d.push(r));
          await route.continue();
          return;
        }
        if (phase19d === 'block_poll' && body?.name === 'palepay.splits.cancel') {
          phase19d = 'hold_recheck';
          while (heldPolls19d.length) heldPolls19d.shift()();
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        if (phase19d === 'hold_recheck' && body?.name === 'palepay.splits.get') {
          phase19d = 'done';
          const resp = await route.fetch();
          const txt = await resp.text();
          holdRecheckReady();
          await new Promise((r) => { releaseRecheck = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      const verBefore19d = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'ext-1780-before-cancel-19d',
          expected_version: verBefore19d,
          split_id: 'sp-0001',
          total_cents: 178000,
        })).status,
        'committed'
      );
      await page.click('[data-testid="cancel-split-btn"]');
      await holdRecheck;
      await page.fill('#edit-sp-total', '1743.21');
      releaseRecheck();
      await page.waitForFunction(() => /changed in another session.*before canceling/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.inputValue('#edit-sp-total'), '1743.21', 'Refused cancel stale-version recheck must not wipe user edits');
      await page.unroute('**/api/call');

      // 19e (Round 20 P1): Fresh create after committing B & canceling A must create a REAL new record (NOT replay canceled A's receipt)!
      // (i) requests.create
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '9.50');
      await page.fill('#pay-note', 'Fresh Req A');
      let dropReqAOnce = true;
      let reqAId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropReqAOnce && body?.name === 'palepay.requests.create') {
          dropReqAOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          reqAId = parsed.request.payment_request_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(150);
      // Submit B cleanly!
      await page.fill('#pay-amount', '10.00');
      await page.fill('#pay-note', 'Fresh Req B');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$10\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Cancel A in GUI (/requests Outgoing tab).
      await page.waitForSelector(`[data-cancel-request="${reqAId}"]`);
      await page.click(`[data-cancel-request="${reqAId}"]`);
      await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const reqCountBeforeReCreate = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      // Open fresh /pay Request form and enter A's exact values again -> MUST create a brand-new open request!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '9.50');
      await page.fill('#pay-note', 'Fresh Req A');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$9\.50/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const reqsAfterReCreate = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests;
      assert.equal(reqsAfterReCreate.length, reqCountBeforeReCreate + 1, 'Fresh request after canceling A must create a new request instead of replaying canceled A receipt');

      // (ii) splits.create
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Fresh Split A');
      await page.fill('#sp-total', '42.00');
      await page.fill('#sp-note', 'Fresh Split A note');
      await page.check('[data-split-person="pr-mira"]');
      let dropSplitAOnce = true;
      let splitAId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropSplitAOnce && body?.name === 'palepay.splits.create') {
          dropSplitAOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          splitAId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(150);
      // Submit Split B cleanly!
      await page.fill('#sp-title', 'Fresh Split B');
      await page.fill('#sp-total', '48.00');
      await page.fill('#sp-note', 'Fresh Split B note');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Fresh Split B"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Cancel Split A in GUI.
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector(`[data-split-id="${splitAId}"] a.btn`);
      await page.click(`[data-split-id="${splitAId}"] a.btn`);
      await page.waitForSelector('[data-testid="cancel-split-btn"]');
      await page.click('[data-testid="cancel-split-btn"]');
      await page.waitForFunction(() => /Canceled \d+ unpaid request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const splitCountBeforeReCreate = (await agent.call('palepay.splits.list', {})).splits.length;
      // Open fresh /splits form and enter Split A's exact values again -> MUST create a brand-new open split!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Fresh Split A');
      await page.fill('#sp-total', '42.00');
      await page.fill('#sp-note', 'Fresh Split A note');
      await page.check('[data-split-person="pr-mira"]');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Fresh Split A"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitCountBeforeReCreate + 1,
        'Fresh split after canceling A must create a new split instead of replaying canceled A receipt'
      );

      // 19f (Round 20 P2 #1): Delayed requests.create ack must NOT switch /requests from Incoming to Outgoing!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '7.25');
      await page.fill('#pay-note', 'No tab flip req');
      let holdTabReqReady;
      const holdTabReq = new Promise((r) => { holdTabReqReady = r; });
      let releaseTabReq;
      let holdTabReqOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdTabReqOnce && body?.name === 'palepay.requests.create') {
          holdTabReqOnce = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          holdTabReqReady();
          await new Promise((r) => { releaseTabReq = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await holdTabReq;
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Incoming")');
      await page.click('button.tab:has-text("Incoming")');
      await page.waitForSelector('button.tab.active:has-text("Incoming")');
      releaseTabReq();
      await page.waitForFunction(() => /Requested \$7\.25/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.ok(await page.locator('button.tab.active:has-text("Incoming")').count() > 0, 'Delayed request ack must not switch /requests away from Incoming tab');
      await page.unroute('**/api/call');

      // 19g (Round 20 P2 #4 & #5): Stated split with $0.00 self-share allows note-only edits,
      // AND retrying a stated-split note edit after lost ack + poll + Load latest values replays cleanly (1 history entry)!
      const verBeforeZeroSplit = (await agent.call('palepay.settings.get', {})).version;
      const zeroSelfRes = await agent.call('palepay.splits.create', {
        request_id: 'create-zero-self-stated-split-19g',
        expected_version: verBeforeZeroSplit,
        title: 'Zero Self Stated',
        note: 'Initial stated note',
        mode: 'stated',
        total_cents: 500,
        include_self: true,
        self_share_cents: 0,
        shares: [{ profile_id: 'pr-mira', amount_cents: 500 }],
      });
      assert.equal(zeroSelfRes.status, 'committed');
      const zeroSplitId = zeroSelfRes.split.split_id;
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector(`[data-split-id="${zeroSplitId}"] a.btn`);
      await page.click(`[data-split-id="${zeroSplitId}"] a.btn`);
      await page.waitForSelector('#edit-sp-note');
      assert.equal(await page.inputValue('#edit-sp-self'), '0.00');
      await page.fill('#edit-sp-note', 'Updated stated note');
      let dropStatedNoteOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropStatedNoteOnce && body?.name === 'palepay.splits.update' && body?.arguments?.split_id === zeroSplitId) {
          dropStatedNoteOnce = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="edit-split-form"] .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="reload-split-latest-btn"]');
      await page.click('[data-testid="reload-split-latest-btn"]');
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const statedAfter = (await agent.call('palepay.splits.get', { split_id: zeroSplitId })).split;
      assert.equal(statedAfter.note, 'Updated stated note');
      assert.equal(statedAfter.self_share_cents, 0);
      const snapAfter19g = await infra.call('env.snapshot');
      const spRaw19g = snapAfter19g.snapshot.data.splits.find((s) => s.split_id === zeroSplitId);
      assert.equal((spRaw19g.history || []).length, 1, 'Stated-split note retry after Load latest values must replay receipt with 1 history entry');

      // 19h (Round 21 P1 #1): Canceling an UNRELATED request or split must NOT discard pending create receipt A (retrying A creates 0 duplicates)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '15.25');
      await page.fill('#pay-note', 'Unrelated cancel preserves A');
      const reqCountBefore19h = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      let drop19hReqOnce = true;
      let req19hAId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19hReqOnce && body?.name === 'palepay.requests.create') {
          drop19hReqOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          req19hAId = parsed.request.payment_request_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      // Cancel a DIFFERENT open outgoing request in GUI!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      const otherReq19h = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.find(
        (r) => r.payment_request_id !== req19hAId
      );
      assert.ok(otherReq19h, 'Need another open outgoing request for 19h');
      await page.waitForSelector(`[data-cancel-request="${otherReq19h.payment_request_id}"]`);
      await page.click(`[data-cancel-request="${otherReq19h.payment_request_id}"]`);
      await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Return to /pay and retry unchanged A -> MUST replay A (total outgoing count stays reqCountBefore19h + 1)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="pay-submit-btn"]');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$15\.25/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length,
        reqCountBefore19h + 1,
        'Canceling an unrelated request must preserve pending create receipt A (0 duplicates)'
      );

      // 19i (Round 21 P1 #2): Completing a payment clears the shared composer AND retires old request receipt so re-entering A creates a fresh request!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '8.75');
      await page.fill('#pay-note', 'Cleared by payment');
      let drop19iReqOnce = true;
      let req19iId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19iReqOnce && body?.name === 'palepay.requests.create') {
          drop19iReqOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          req19iId = parsed.request.payment_request_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      // Externally cancel req19iId, poll, then send a separate payment via Pay tab (which clears the composer)!
      const verCancel19i = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.requests.cancel', {
          request_id: 'ext-cancel-19i',
          expected_version: verCancel19i,
          payment_request_id: req19iId,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      await page.click('button.tab:has-text("Pay")');
      await page.fill('#pay-amount', '4.00');
      await page.fill('#pay-note', 'Separate payment');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Sent \$4\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const reqCountBefore19iFresh = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length;
      // Now re-enter the same Request values -> MUST create a brand-new request!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '8.75');
      await page.fill('#pay-note', 'Cleared by payment');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$8\.75/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests.length,
        reqCountBefore19iFresh + 1,
        'Completing a payment must retire old request receipt so re-entering A creates a fresh request'
      );

      // 19j (Round 21 P1 #3): Split form Cancel button discards draft & retires receipt so New split creates a fresh split!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Canceled Form Split');
      await page.fill('#sp-total', '32.00');
      await page.fill('#sp-note', 'Canceled form note');
      await page.check('[data-split-person="pr-mira"]');
      let drop19jSplitOnce = true;
      let split19jId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19jSplitOnce && body?.name === 'palepay.splits.create') {
          drop19jSplitOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          split19jId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Click Cancel button on split form, externally cancel split19jId, then open New split and submit same values -> MUST create a new split!
      await page.click('[data-testid="cancel-split-form-btn"]');
      const verCancel19j = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.cancel', {
          request_id: 'ext-cancel-split-19j',
          expected_version: verCancel19j,
          split_id: split19jId,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(120);
      const splitCountBefore19jFresh = (await agent.call('palepay.splits.list', {})).splits.length;
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      assert.equal(await page.inputValue('#sp-title'), '', 'Cancel button must clear split form title');
      await page.fill('#sp-title', 'Canceled Form Split');
      await page.fill('#sp-total', '32.00');
      await page.fill('#sp-note', 'Canceled form note');
      await page.check('[data-split-person="pr-mira"]');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Canceled Form Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitCountBefore19jFresh + 1,
        'Explicit Cancel on split form must retire receipt so New split creates a fresh split'
      );

      // 19k (Round 22 P1 #1): Two identical requests (same recipient, amount, note) -> drop ack for #2 -> cancel #1 in GUI ->
      // retry #2 MUST replay #2 by exact source_request_id (leaving exactly 1 open request, NOT 2)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '19.00');
      await page.fill('#pay-note', 'Twin identical req');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$19\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const twinReq1 = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.find(
        (r) => r.note === 'Twin identical req'
      );
      assert.ok(twinReq1, 'First twin request must exist');
      // Create second identical request and drop its ack!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '19.00');
      await page.fill('#pay-note', 'Twin identical req');
      let dropTwin2Once = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropTwin2Once && body?.name === 'palepay.requests.create') {
          dropTwin2Once = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      // Cancel twin #1 in GUI!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      await page.waitForSelector(`[data-cancel-request="${twinReq1.payment_request_id}"]`);
      await page.click(`[data-cancel-request="${twinReq1.payment_request_id}"]`);
      await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Retry twin #2 -> MUST replay twin #2 (leaving ONLY 1 open "Twin identical req", NOT 2)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="pay-submit-btn"]');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$19\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const openTwins = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.filter(
        (r) => r.note === 'Twin identical req'
      );
      assert.equal(openTwins.length, 1, 'Canceling twin #1 must preserve twin #2 receipt by source_request_id (0 duplicate open requests)');

      // 19l (Round 22 P1 #2): Split whose note was edited before canceling still retires its create receipt by source_request_id!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Edited Before Cancel');
      await page.fill('#sp-total', '26.00');
      await page.fill('#sp-note', 'Original split note');
      await page.check('[data-split-person="pr-mira"]');
      let drop19lSplitOnce = true;
      let split19lId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19lSplitOnce && body?.name === 'palepay.splits.create') {
          drop19lSplitOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          split19lId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Externally edit that split's note, then cancel it via GUI!
      const verEdit19l = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'edit-note-before-cancel-19l',
          expected_version: verEdit19l,
          split_id: split19lId,
          total_cents: 2600,
          note: 'Edited note after create',
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector(`[data-split-id="${split19lId}"] a.btn`);
      await page.click(`[data-split-id="${split19lId}"] a.btn`);
      await page.waitForSelector('[data-testid="cancel-split-btn"]');
      await page.click('[data-testid="cancel-split-btn"]');
      await page.waitForFunction(() => /Canceled \d+ unpaid request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const openSplitsBefore19lRetry = (await agent.call('palepay.splits.list', { status: 'open' })).splits.length;
      // Return to /splits (form still holds original values) and submit -> MUST create a brand-new open split!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="submit-split-btn"]');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Edited Before Cancel"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', { status: 'open' })).splits.length,
        openSplitsBefore19lRetry + 1,
        'Canceling an edited split must still retire its create receipt by source_request_id'
      );

      // 19m (Round 22 P2 #1 & #2): Delayed create ack must NOT clear or redirect away from a replacement draft with identical values!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Replacement Draft Split');
      await page.fill('#sp-total', '28.00');
      await page.check('[data-split-person="pr-mira"]');
      let hold19mReady;
      const hold19m = new Promise((r) => { hold19mReady = r; });
      let release19m;
      let hold19mOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (hold19mOnce && body?.name === 'palepay.splits.create') {
          hold19mOnce = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          hold19mReady();
          await new Promise((r) => { release19m = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await hold19m;
      // Click Close form (header button), click New split, and enter the exact same values!
      await page.click('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      assert.equal(await page.inputValue('#sp-title'), '', 'Close form must clear old draft');
      await page.fill('#sp-title', 'Replacement Draft Split');
      await page.fill('#sp-total', '28.00');
      await page.check('[data-split-person="pr-mira"]');
      release19m();
      await page.waitForFunction(() => /Created split "Replacement Draft Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.match(page.url(), /\/splits$/, 'Delayed create ack must not redirect away from replacement split draft');
      assert.equal(await page.inputValue('#sp-title'), 'Replacement Draft Split', 'Delayed create ack must not clear replacement split draft');
      await page.unroute('**/api/call');

      // 19n (Round 23 P1 #1): Canceling ONE share of a split must NOT retire the parent split's create receipt!
      await page.click('[data-testid="cancel-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Two-Person Partial Cancel Split');
      await page.fill('#sp-total', '60.00');
      await page.fill('#sp-note', 'Partial cancel split note');
      await page.check('[data-split-person="pr-mira"]');
      await page.check('[data-split-person="pr-priya"]');
      const splitsBefore19n = (await agent.call('palepay.splits.list', {})).splits.length;
      let drop19nOnce = true;
      let split19nId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19nOnce && body?.name === 'palepay.splits.create') {
          drop19nOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          split19nId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Cancel ONLY one share of split19nId from /requests!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      const oneShare19n = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: split19nId })).requests[0];
      assert.ok(oneShare19n, 'Need one share of two-person split for 19n');
      await page.waitForSelector(`[data-cancel-request="${oneShare19n.payment_request_id}"]`);
      await page.click(`[data-cancel-request="${oneShare19n.payment_request_id}"]`);
      await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Return to /splits and retry unchanged split form -> MUST replay split19nId (ZERO duplicate split)!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="submit-split-btn"]');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Two-Person Partial Cancel Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', {})).splits.length,
        splitsBefore19n + 1,
        'Canceling one share of a split must NOT discard parent split create receipt (0 duplicate splits)'
      );

      // 19o (Round 23 P1 #3): Clicking "New request" starts a fresh draft ID so identical values create a real second request!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Request")');
      await page.click('button.tab:has-text("Request")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '12.00');
      await page.fill('#pay-note', 'New Request Fresh Draft');
      let drop19oOnce = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19oOnce && body?.name === 'palepay.requests.create') {
          drop19oOnce = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(150);
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-testid="new-request-btn"]');
      const countBefore19o = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.filter(
        (r) => r.note === 'New Request Fresh Draft'
      ).length;
      assert.equal(countBefore19o, 1);
      await page.click('[data-testid="new-request-btn"]');
      await page.waitForSelector('#pay-amount');
      assert.equal(await page.inputValue('#pay-amount'), '', 'New request button must start with an empty amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '12.00');
      await page.fill('#pay-note', 'New Request Fresh Draft');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Requested \$12\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      const countAfter19o = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.filter(
        (r) => r.note === 'New Request Fresh Draft'
      ).length;
      assert.equal(countAfter19o, 2, 'Clicking New request must retire old draft ID and create a real second request');

      // 19p (Round 32 P1 #3): During first confirm's post-commit refresh (before success is shown),
      // Review payment MUST stay disabled so clicking/submitting the unchanged draft cannot create a duplicate preview/debit!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Pay")');
      await page.click('button.tab:has-text("Pay")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '3.00');
      await page.fill('#pay-note', 'Twin preview confirm');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBefore19p = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let sent19pAck = false;
      let hold19pBalReady;
      const hold19pBal = new Promise((r) => { hold19pBalReady = r; });
      let release19pBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          sent19pAck = true;
          return;
        }
        if (sent19pAck && body?.name === 'palepay.balance.get') {
          sent19pAck = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          hold19pBalReady();
          await new Promise((r) => { release19pBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await hold19pBal;
      assert.equal(await page.locator('[data-testid="pay-submit-btn"]').isDisabled(), true, 'Review payment must stay disabled during post-commit refresh');
      await page.evaluate(() => document.querySelector('main form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      await page.waitForTimeout(80);
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0, 'Duplicate preview must not be created during post-commit refresh');
      release19pBal();
      await page.waitForFunction(() => /Sent \$3\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBefore19p + 1, 'Exactly one $3.00 payment committed');
      await page.unroute('**/api/call');

      // 19q (Round 24 P1 #1): Canceling the LAST (only) share of a 1-person split transitions the parent split to canceled
      // and MUST retire the parent split's create receipt so resubmitting creates a brand-new open split!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'One-Share Last Cancel Split');
      await page.fill('#sp-total', '24.00');
      await page.fill('#sp-note', 'One share split note');
      await page.check('[data-split-person="pr-mira"]');
      let drop19qOnce = true;
      let split19qId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19qOnce && body?.name === 'palepay.splits.create') {
          drop19qOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          split19qId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Cancel its ONLY share in /requests -> Core marks parent split19qId as canceled!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Outgoing")');
      await page.click('button.tab:has-text("Outgoing")');
      const onlyShare19q = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: split19qId })).requests[0];
      assert.ok(onlyShare19q, 'Need the single share of split19qId');
      await page.waitForSelector(`[data-cancel-request="${onlyShare19q.payment_request_id}"]`);
      await page.click(`[data-cancel-request="${onlyShare19q.payment_request_id}"]`);
      await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.splits.get', { split_id: split19qId })).split.status, 'canceled');
      const openSplitsBefore19q = (await agent.call('palepay.splits.list', { status: 'open' })).splits.length;
      // Return to /splits and submit -> MUST create a brand-new open split with an open share request!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="submit-split-btn"]');
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "One-Share Last Cancel Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', { status: 'open' })).splits.length,
        openSplitsBefore19q + 1,
        'Canceling the last share must retire parent split create receipt so resubmitting creates a new open split'
      );

      // 19r (Round 24 P2 #1 + Round 32 P1 #3): Editing the composer during first confirm's post-commit refresh
      // keeps the user on /pay with the edited draft while Review payment remains disabled until refresh settles,
      // then re-enables cleanly to create the next preview!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('button.tab:has-text("Pay")');
      await page.click('button.tab:has-text("Pay")');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'In-flight preview #2');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      let sent19rAck = false;
      let hold19rBalReady;
      const hold19rBal = new Promise((r) => { hold19rBalReady = r; });
      let release19rBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          sent19rAck = true;
          return;
        }
        if (sent19rAck && body?.name === 'palepay.balance.get') {
          sent19rAck = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          hold19rBalReady();
          await new Promise((r) => { release19rBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await hold19rBal;
      assert.equal(await page.locator('[data-testid="pay-submit-btn"]').isDisabled(), true, 'Review payment stays disabled until post-commit refresh finishes');
      await page.fill('#pay-note', 'Next payment after refresh');
      release19rBal();
      await page.waitForFunction(() => /Sent \$2\.50/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.match(page.url(), /\/pay/, 'Edited draft during refresh must keep user on /pay');
      assert.equal(await page.inputValue('#pay-amount'), '2.50', 'Edited draft during refresh must protect composer amount');
      assert.equal(await page.inputValue('#pay-note'), 'Next payment after refresh');
      await page.unroute('**/api/call');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => {
        const btn = document.querySelector('[data-testid="confirm-pay-btn"]');
        return btn && btn.disabled === false;
      });

      // 19s (Round 25 P1 #2): External cancellation of a 1-share split's only share followed by GUI refresh retires parent create receipt!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#sp-title');
      await page.fill('#sp-title', 'Externally Canceled Split');
      await page.fill('#sp-total', '22.00');
      await page.fill('#sp-note', 'Ext canceled note');
      await page.check('[data-split-person="pr-mira"]');
      let drop19sOnce = true;
      let split19sId = null;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (drop19sOnce && body?.name === 'palepay.splits.create') {
          drop19sOnce = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          split19sId = parsed.split.split_id;
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('main .banner-error')?.textContent || ''));
      await page.unroute('**/api/call');
      // Cancel its only share from ANOTHER session (GUI never sees a local cancel ack!), then trigger poll!
      const onlyShare19s = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: split19sId })).requests[0];
      const verCancel19s = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.requests.cancel', {
          request_id: 'ext-cancel-only-share-19s',
          expected_version: verCancel19s,
          payment_request_id: onlyShare19s.payment_request_id,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(
        (id) => /Canceled/i.test(document.querySelector(`[data-split-id="${id}"]`)?.textContent || ''),
        split19sId
      );
      const openSplitsBefore19s = (await agent.call('palepay.splits.list', { status: 'open' })).splits.length;
      await page.click('[data-testid="submit-split-btn"]');
      await page.waitForFunction(() => /Created split "Externally Canceled Split"/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(
        (await agent.call('palepay.splits.list', { status: 'open' })).splits.length,
        openSplitsBefore19s + 1,
        'Refresh observing externally canceled parent split must retire its create receipt'
      );

      // 19t (Round 25 P2 #2): Resolved Settings conflict (Friends -> Private -> Friends) clears Confirm overwrite while keeping dirty draft!
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'public');
      const ver19t1 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'ext-set-private-19t',
          expected_version: ver19t1,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="settings-conflict-banner"]');
      const ver19t2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'ext-restore-friends-19t',
          expected_version: ver19t2,
          default_audience: 'friends',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="settings-conflict-banner"]').length === 0);
      assert.equal(await page.inputValue('#set-default-aud'), 'public', 'Resolving external conflict must preserve dirty Settings draft');
      assert.equal(await page.textContent('[data-testid="save-settings-btn"]'), 'Save settings', 'Resolved conflict must not keep Confirm overwrite');

      // Strip only expected Chromium console lines produced by our synthetic HTTP 401 / 403 responses.
      for (let i = errors.length - 1; i >= 0; i--) {
        if (/status of (401|403)/i.test(errors[i])) errors.splice(i, 1);
      }
    });
  });

  it('covers replacement preview audience, multi-tab request IDs, older-feed banner guard, focused conflict resolution, and per-split drafts', async () => {
    await withSession(async ({ page, host, agent, infra, errors }) => {
      const browser = page.context().browser();
      const baseUrl = host.url;
      // 20a (Round 25 P1 #1 + Round 26 P1 #1):
      // (i) Delayed older Settings refresh (Friends at rev N) must NOT overwrite untouched /pay composer audience after Settings saved Private (rev N+1).
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      // Capture a consistent rev N snapshot (default_audience='friends') via agent before saving 'private'.
      const snap20a = {
        'palepay.settings.get': await agent.call('palepay.settings.get', {}),
        'palepay.balance.get': await agent.call('palepay.balance.get', {}),
        'palepay.people.search': await agent.call('palepay.people.search', { include_self: true, limit: 100 }),
        'palepay.friends.list': await agent.call('palepay.friends.list', { limit: 100 }),
        'palepay.requests.list': await agent.call('palepay.requests.list', { limit: 100 }),
        'palepay.splits.list': await agent.call('palepay.splits.list', { limit: 100 }),
        'palepay.transfers.list': await agent.call('palepay.transfers.list', { limit: 100 }),
        'palepay.approvals.list': await agent.call('palepay.approvals.list', {}),
        'palepay.activity.list': await agent.call('palepay.activity.list', { limit: 25 }),
      };
      assert.equal(snap20a['palepay.settings.get'].settings.default_audience, 'friends');
      let serveStaleBatch20a = false;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.privacy.set') {
          const resp = await route.fetch();
          serveStaleBatch20a = true;
          await route.fulfill({ response: resp });
          return;
        }
        if (serveStaleBatch20a && snap20a[body?.name]) {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(snap20a[body.name]) });
          return;
        }
        await route.continue();
      });
      await page.selectOption('#set-default-aud', 'private');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.inputValue('#pay-audience'), 'private', 'Older refresh batch (Friends) must not overwrite untouched /pay composer audience after Private saved');

      // (iii) Round 27 P2 #1: Untouched Public preview cleared on /pay -> /settings (change to Private) -> /pay round-trip!
      // First create an untouched Public preview while audienceTouched is still false, then round-trip through /settings!
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'public');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.inputValue('#pay-audience'), 'public');
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '7.00');
      await page.fill('#pay-note', 'Round-trip untouched preview');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/);
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'private');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0, 'Returning to /pay after default audience changed must discard untouched old Public preview');
      assert.equal(await page.inputValue('#pay-audience'), 'private', 'Returning to /pay must sync untouched audience to new Private default');
      assert.match(await page.textContent('[data-testid="status-banner"]'), /Default audience changed to Private/i);

      // (ii) Replacement payment preview after Edit payment resolves untouched audience from current settings (Private),
      // while explicitly touched audience (Public) stays preserved across both Edit payment and /settings round-trip.
      const verPub = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r26-set-public',
          expected_version: verPub,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      await page.fill('#pay-amount', '6.00');
      await page.fill('#pay-note', 'Initial untouched preview');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/);

      const verPriv = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r26-set-private',
          expected_version: verPriv,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(250);
      // Frozen preview stays Public while open.
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/);
      // Click Edit payment -> untouched audience must resolve to Private; replacement preview must be Private!
      await page.click('button:has-text("Edit payment")');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.inputValue('#pay-audience'), 'private', 'Discarding preview must update untouched composer audience to current Private default');
      await page.click('button:has-text("Change")');
      await page.click('[data-pick-profile="pr-theo"]');
      await page.fill('#pay-note', 'Replacement preview untouched');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Private/, 'Replacement preview must use current Private default when audience was untouched');

      // Explicit user selection (Public) must be preserved across Edit payment AND route round-trip even when default is Private.
      await page.click('button:has-text("Edit payment")');
      await page.selectOption('#pay-audience', 'public');
      await page.fill('#pay-note', 'Explicit public preview');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/, 'Explicitly selected audience must be retained');
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/, 'Explicitly selected preview must survive /settings round-trip');
      await page.click('button:has-text("Edit payment")');
      assert.equal(await page.inputValue('#pay-audience'), 'public', 'Explicitly selected audience must remain Public after Edit payment');

      // 20b (Round 26 P1 #3): Two independent tabs with identical mocked Date.now() submitting identical $5 requests
      // must produce two distinct requests (no silent cross-tab coalescing), while same-tab retry still replays.
      const beforeMultiTab = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.length;
      const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      const tab1 = await ctx1.newPage();
      const tab2 = await ctx2.newPage();
      const fixedMs = 1767225600000;
      await tab1.addInitScript((ms) => { Date.now = () => ms; }, fixedMs);
      await tab2.addInitScript((ms) => { Date.now = () => ms; }, fixedMs);
      const seenReqIds = [];
      const tab2Statuses = [];
      for (const [idx, tab] of [tab1, tab2].entries()) {
        await tab.route('**/api/call', async (route) => {
          const body = route.request().postDataJSON?.();
          const reqId = body?.arguments?.request_id || body?.args?.request_id;
          if (body?.name === 'palepay.requests.create' && reqId) {
            seenReqIds.push(reqId);
            if (idx === 1) {
              const resp = await route.fetch();
              const parsed = await resp.json();
              tab2Statuses.push({ status: parsed.status, duplicate: Boolean(parsed.duplicate) });
              await route.fulfill({ response: resp });
              return;
            }
          }
          await route.continue();
        });
        await tab.goto(host.accessUrl, { waitUntil: 'networkidle' });
        await tab.waitForSelector('h1.page-title');
        await tab.goto(baseUrl + '/pay?mode=request&to=pr-mira', { waitUntil: 'networkidle' });
        await tab.waitForSelector('#pay-amount');
        await tab.fill('#pay-amount', '5.00');
        await tab.fill('#pay-note', 'Identical multi-tab coffee');
      }
      await tab1.click('[data-testid="pay-submit-btn"]');
      await tab1.waitForFunction(() => /Requested \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      // Tab 2 at the same initial revision and exact same millisecond must NOT silently coalesce into Tab 1's receipt!
      await tab2.click('[data-testid="pay-submit-btn"]');
      await tab2.waitForFunction(() => /State changed elsewhere|Requested \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(tab2Statuses[0].duplicate, false, 'Second tab must never receive duplicate: true from Tab 1 receipt');
      if (tab2Statuses[0].status === 'stale_version') {
        await tab2.click('[data-testid="pay-submit-btn"]');
        await tab2.waitForFunction(() => /Requested \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      }
      assert.notEqual(seenReqIds[0], seenReqIds[1], 'Independent tabs must generate distinct request_ids even at the same millisecond');
      const afterMultiTab = (await agent.call('palepay.requests.list', { direction: 'outgoing', status: 'open' })).requests.length;
      assert.equal(afterMultiTab, beforeMultiTab + 2, 'Two independent tabs submitting identical requests must create two distinct requests');
      await ctx1.close();
      await ctx2.close();

      // 20c (Round 25 P2 #1 + Round 27 P2 #2): Older poll activity.list feed row (rev N) actually containing the target payment
      // at its OLD audience must NOT overwrite a newer payment detail audience banner (rev N+1).
      const snap20c = {
        'palepay.settings.get': await agent.call('palepay.settings.get', {}),
        'palepay.balance.get': await agent.call('palepay.balance.get', {}),
        'palepay.people.search': await agent.call('palepay.people.search', { include_self: true, limit: 100 }),
        'palepay.friends.list': await agent.call('palepay.friends.list', { limit: 100 }),
        'palepay.requests.list': await agent.call('palepay.requests.list', { limit: 100 }),
        'palepay.splits.list': await agent.call('palepay.splits.list', { limit: 100 }),
        'palepay.transfers.list': await agent.call('palepay.transfers.list', { limit: 100 }),
        'palepay.approvals.list': await agent.call('palepay.approvals.list', {}),
        'palepay.activity.list': await agent.call('palepay.activity.list', { limit: 25 }),
      };
      const feedTarget20c = snap20c['palepay.activity.list'].payments.find(
        (p) => p.from_profile_id === 'pr-ana' || p.to_profile_id === 'pr-ana'
      );
      assert.ok(feedTarget20c, 'Captured first page of activity.list must include a party payment');
      const targetAud20c = feedTarget20c.audience === 'private' ? 'public' : 'private';
      const targetLabel20c = targetAud20c === 'private' ? 'Private' : 'Public';
      assert.notEqual(feedTarget20c.audience, targetAud20c, 'Captured older feed row must carry the conflicting old audience');
      await page.click('aside.rail a[href="/"]');
      await page.waitForSelector(`a[href="/activity/${feedTarget20c.payment_id}"]`);
      await page.click(`a[href="/activity/${feedTarget20c.payment_id}"]`);
      await page.waitForSelector(`[data-set-audience="${targetAud20c}"]`);
      await page.click(`[data-set-audience="${targetAud20c}"]`);
      await page.waitForFunction(
        (lbl) => new RegExp(`Updated audience to ${lbl}`, 'i').test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''),
        targetLabel20c
      );
      // Now trigger a focus poll whose refreshCore batch returns the consistent OLDER rev N snapshot containing feedTarget20c at its OLD audience!
      let servedOlderFeed20c = false;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (snap20c[body?.name]) {
          if (body.name === 'palepay.activity.list') servedOlderFeed20c = true;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(snap20c[body.name]) });
          return;
        }
        await route.continue();
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(300);
      await page.unroute('**/api/call');
      assert.ok(servedOlderFeed20c, 'Test 20c must exercise the older-revision refreshCore activity.list path');
      assert.match(
        await page.textContent('[data-testid="status-banner"]'),
        new RegExp(`Updated audience to ${targetLabel20c}`, 'i'),
        'Older poll activity.list containing conflicting row must not overwrite newer payment detail audience banner'
      );

      // 20d (Round 25 P2 #2 + Round 26 P2 #1):
      // Resolved Settings conflict AND resolved split-detail conflict while an input HAS FOCUS must immediately clear the banner,
      // revert "Confirm overwrite" back to the normal Save label, preserve focus & dirty draft, and save cleanly!
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      const liveSet20d = await agent.call('palepay.settings.get', {});
      const baseAud20d = liveSet20d.settings.default_audience;
      const conflictAud20d = baseAud20d === 'private' ? 'friends' : 'private';
      const draftAud20d = baseAud20d === 'public' ? 'friends' : 'public';
      await page.selectOption('#set-default-aud', draftAud20d);
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r26-set-conflict-20d',
          expected_version: liveSet20d.version,
          default_audience: conflictAud20d,
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="settings-conflict-banner"]');
      // Arm Confirm overwrite
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="save-settings-btn"]')?.textContent === 'Confirm overwrite');
      // Keep focus on #set-default-aud while Core restores baseline!
      await page.focus('#set-default-aud');
      const ver20d2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r26-restore-base-20d',
          expected_version: ver20d2,
          default_audience: baseAud20d,
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="settings-conflict-banner"]').length === 0);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'set-default-aud', 'Resolving Settings conflict while focused must preserve focus');
      assert.equal(await page.inputValue('#set-default-aud'), draftAud20d, 'Resolving Settings conflict must preserve dirty draft');
      assert.equal(await page.textContent('[data-testid="save-settings-btn"]'), 'Save settings', 'Armed Confirm overwrite must revert to Save settings');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.settings.get', {})).settings.default_audience, draftAud20d);

      // Split-detail resolved conflict while focused after arming Confirm overwrite:
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"] a[href="/splits/sp-0001"]');
      await page.click('[data-split-id="sp-0001"] a[href="/splits/sp-0001"]');
      await page.waitForSelector('#edit-sp-note');
      await page.fill('#edit-sp-note', 'My restored split note');
      const verSp1 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'r26-sp-ext-1800',
          expected_version: verSp1,
          split_id: 'sp-0001',
          total_cents: 180000,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="split-conflict-banner"]');
      // Arm Confirm overwrite
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="save-split-update-btn"]')?.textContent === 'Confirm overwrite');
      // Keep focus on #edit-sp-note while Core restores $1,950.00 baseline!
      await page.focus('#edit-sp-note');
      const verSp2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'r26-sp-restore-1950',
          expected_version: verSp2,
          split_id: 'sp-0001',
          total_cents: 195000,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="split-conflict-banner"]').length === 0);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'edit-sp-note', 'Resolving split conflict while focused must preserve focus');
      assert.equal(await page.inputValue('#edit-sp-note'), 'My restored split note', 'Resolving split conflict must preserve dirty note');
      assert.equal(await page.textContent('[data-testid="save-split-update-btn"]'), 'Save split update', 'Armed Confirm overwrite must revert to Save split update');
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => /Updated split/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.note, 'My restored split note');

      // 20e (Round 26 P2 #2): Editing sp-0001, opening another split, and returning must preserve sp-0001's dirty draft!
      const verNewSp = (await agent.call('palepay.settings.get', {})).version;
      const sp2Res = await agent.call('palepay.splits.create', {
        request_id: 'r26-create-sp2',
        expected_version: verNewSp,
        title: 'Second open split',
        note: 'Second split note',
        mode: 'equal',
        total_cents: 4000,
        include_self: true,
        participants: ['pr-mira'],
      });
      assert.equal(sp2Res.status, 'committed');
      const sp2Id = sp2Res.split.split_id;
      await page.fill('#edit-sp-note', 'Draft note kept across split switch');
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector(`[data-split-id="${sp2Id}"]`);
      await page.click(`[data-split-id="${sp2Id}"] a[href="/splits/${sp2Id}"]`);
      await page.waitForSelector('#edit-sp-note');
      assert.equal(await page.inputValue('#edit-sp-note'), 'Second split note', 'Second split must load its own clean note');
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"]');
      await page.click('[data-split-id="sp-0001"] a[href="/splits/sp-0001"]');
      await page.waitForSelector('#edit-sp-note');
      assert.equal(
        await page.inputValue('#edit-sp-note'),
        'Draft note kept across split switch',
        'Returning to sp-0001 after opening another split must preserve dirty draft'
      );
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => /Updated split/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.note, 'Draft note kept across split switch');

      // 20f (Round 27 P1 #1): Save sp-0001 from $1,950 -> $1,800, edit note while ack pending, navigate to /balance,
      // let ack rebase saved draft to $1,800, second client restores $1,950, return to sp-0001 -> MUST require Confirm overwrite!
      await page.fill('#edit-sp-total', '1800.00');
      let holdAck20f = true;
      let ack20fReady;
      const ack20fHeld = new Promise((r) => { ack20fReady = r; });
      let releaseAck20f;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdAck20f && body?.name === 'palepay.splits.update' && body?.arguments?.split_id === 'sp-0001') {
          holdAck20f = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          ack20fReady();
          await new Promise((r) => { releaseAck20f = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="save-split-update-btn"]');
      await ack20fHeld;
      await page.fill('#edit-sp-note', 'Post-click note while navigating to Balance');
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      releaseAck20f();
      await page.waitForFunction(() => /Updated split total to \$1,800\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      // Second client restores $1,950.00!
      const verRestore20f = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'r27-restore-1950-20f',
          expected_version: verRestore20f,
          split_id: 'sp-0001',
          total_cents: 195000,
        })).status,
        'committed'
      );
      // Return to sp-0001: single authoritative draft must detect $1,950 vs $1,800 baseline and block silent overwrite!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"]');
      await page.click('[data-split-id="sp-0001"] a[href="/splits/sp-0001"]');
      await page.waitForSelector('[data-testid="split-conflict-banner"]');
      assert.match(await page.textContent('[data-testid="split-conflict-banner"]'), /\$1,950\.00.*\$1,800\.00/);
      assert.equal(await page.inputValue('#edit-sp-note'), 'Post-click note while navigating to Balance');
      // Ordinary Save must ONLY arm Confirm overwrite and NOT overwrite Core's $1,950.00!
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="save-split-update-btn"]')?.textContent === 'Confirm overwrite');
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 195000, 'Ordinary Save must not silently overwrite restored $1,950.00 total');

      // 20g (Round 28 P1 #2): Failed post-commit refresh (balance.get internal_error) after $1,800 commit must STILL rebase saved draft!
      await page.click('[data-testid="reload-split-latest-btn"]');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="split-conflict-banner"]').length === 0);
      await page.fill('#edit-sp-total', '1800.00');
      let phase20g = 'hold_ack';
      let ack20gReady;
      const ack20gHeld = new Promise((r) => { ack20gReady = r; });
      let releaseAck20g;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (phase20g === 'hold_ack' && body?.name === 'palepay.splits.update' && body?.arguments?.split_id === 'sp-0001') {
          phase20g = 'fail_balance';
          const resp = await route.fetch();
          const txt = await resp.text();
          ack20gReady();
          await new Promise((r) => { releaseAck20g = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt });
          return;
        }
        if (phase20g === 'fail_balance' && body?.name === 'palepay.balance.get') {
          phase20g = 'done';
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'internal_error', message: 'Balance read failed' }) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="save-split-update-btn"]');
      await ack20gHeld;
      await page.fill('#edit-sp-note', 'Note during failed post-commit refresh');
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      releaseAck20g();
      await page.waitForTimeout(300);
      await page.unroute('**/api/call');
      // Second client restores $1,950.00, sync recovers, user returns to sp-0001 -> MUST still flag conflict!
      const verRestore20g = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'r28-restore-1950-20g',
          expected_version: verRestore20g,
          split_id: 'sp-0001',
          total_cents: 195000,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(250);
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-split-id="sp-0001"]');
      await page.click('[data-split-id="sp-0001"] a[href="/splits/sp-0001"]');
      await page.waitForSelector('[data-testid="split-conflict-banner"]');
      assert.match(await page.textContent('[data-testid="split-conflict-banner"]'), /\$1,950\.00.*\$1,800\.00/);
      await page.click('[data-testid="save-split-update-btn"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="save-split-update-btn"]')?.textContent === 'Confirm overwrite');
      assert.equal((await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split.total_cents, 195000, 'Failed post-commit refresh must not defeat split overwrite guard');

      // 20h (Round 28 P2 #1): Leaving untouched Public preview, external default change to Private, returning BEFORE polling,
      // then polling -> must clear obsolete Public preview with warning and sync #pay-audience to Private!
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'public');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      if (await page.locator('button:has-text("Change")').count()) {
        await page.click('button:has-text("Change")');
      }
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Poll-cleared untouched preview');
      // Ensure untouched by resetting audience via default flow: create preview directly (audienceTouched was cleared or test on fresh untouched state)
      // Since earlier 20a touched audience, let's test BOTH untouched (via fresh context or after a send). Let's run 20i (lost-ack send) FIRST, which resets audienceTouched=false!
      await page.selectOption('#pay-audience', 'public');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');

      // 20i (Round 28 P1 #1): Lost payment acknowledgement + default audience change + return to /pay must reconcile
      // the already-sent payment (NOT discard preview and prompt a second debit)!
      const pmCountBefore20i = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let dropSend20i = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropSend20i && body?.name === 'palepay.payments.send') {
          dropSend20i = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.unroute('**/api/call');
      // Navigate to Settings, change default audience to Private (which also triggers refreshCore), and return to /pay.
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      await page.selectOption('#set-default-aud', 'private');
      await page.click('[data-testid="save-settings-btn"]');
      await page.waitForFunction(() => /Privacy and notification settings saved/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0, 'Already-committed uncertain send must be reconciled and cleared');
      assert.equal(await page.inputValue('#pay-amount'), '', 'Reconciled payment must clear amount so user is not prompted to send a second debit');
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBefore20i + 1, 'Exactly one payment committed (zero second debit)');

      // Now audienceTouched is false! Complete 20h (Round 28 P2 #1): leave untouched Public preview -> external default change to Private -> return BEFORE poll -> poll clears preview!
      const verPub20h = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r28-set-pub-20h',
          expected_version: verPub20h,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      await page.fill('#pay-amount', '8.00');
      await page.fill('#pay-note', 'Return-before-poll untouched preview');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/);
      // Leave /pay to /balance, change default to Private externally, return to /pay BEFORE polling!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      const verPriv20h = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r28-set-priv-20h',
          expected_version: verPriv20h,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      // Now trigger the poll after returning to /pay -> obsolete Public preview MUST clear with warning!
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private', 'Post-return poll must update untouched composer audience to Private');
      assert.match(await page.textContent('[data-testid="status-banner"]'), /Default audience changed to Private/i);

      // 20j (Round 29 P1 #3 + Round 30 P1 #2 + Round 30 P2 #1):
      // Deterministic stale_version race on a returned obsolete Public preview (both staying on /pay, navigating to /balance during
      // stale refresh, AND visiting Activity to advance store.version before returning to /pay) MUST NOT commit Public!
      const verPub20j = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r29-set-pub-20j',
          expected_version: verPub20j,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Stale-retry privacy check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      assert.match(await page.textContent('[data-testid="payment-preview-card"]'), /Public/);
      const pmCountBefore20j = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      // Leave /pay to /balance, hold background polls so default change is NOT polled before Confirm,
      // navigate to /balance AGAIN while stale refresh is in flight -> refresh still invalidates preview and sends 0 retries!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      let holdPoll20j = true;
      const heldPolls20j = [];
      const heldPolls20jDone = [];
      const send20jStatuses = [];
      let holdRefreshBal20j = true;
      let refreshBal20jReady;
      const refreshBal20jHeld = new Promise((r) => { refreshBal20jReady = r; });
      let releaseRefreshBal20j;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPoll20j && body?.name === 'palepay.settings.get') {
          let markDone;
          heldPolls20jDone.push(new Promise((r) => { markDone = r; }));
          await new Promise((r) => heldPolls20j.push(r));
          await route.continue().catch(() => {});
          markDone();
          return;
        }
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          send20jStatuses.push(parsed.status);
          holdPoll20j = false;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (!holdPoll20j && holdRefreshBal20j && body?.name === 'palepay.balance.get') {
          holdRefreshBal20j = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          refreshBal20jReady();
          await new Promise((r) => { releaseRefreshBal20j = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPriv20j = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r29-set-priv-20j',
          expected_version: verPriv20j,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await refreshBal20jHeld;
      // Round 31 P1 #2: Navigate away to Activity (/) — advancing activityReqSeq — WHILE the stale_version refresh is still in flight!
      await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.activity.list'; } catch { return false; }
        }),
        page.click('aside.rail a[href="/"]'),
      ]);
      await page.waitForSelector('h1.page-title');
      releaseRefreshBal20j();
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldPolls20j.length) heldPolls20j.shift()();
      await Promise.all(heldPolls20jDone);
      await page.unroute('**/api/call');
      assert.deepEqual(send20jStatuses, ['stale_version'], 'First send must hit stale_version and ZERO automatic retry may be sent');
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBefore20j,
        'Automatic stale_version retry must NEVER send an invalidated Public preview even after navigating away'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');

      // (20j-ii) Round 30 P1 #2 path 2: Visiting Activity advances store.version without updating settings ->
      // returning to /pay must NOT commit an obsolete Public preview!
      const verPub20j2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r30-set-pub-20j2',
          expected_version: verPub20j2,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Activity version bump check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      const verPriv20j2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r30-set-priv-20j2',
          expected_version: verPriv20j2,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      // Visit Activity (advances store.version via activity.list without polling settings), then return to /pay!
      await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.activity.list'; } catch { return false; }
        }),
        page.click('aside.rail a[href="/"]'),
      ]);
      await page.waitForSelector('h1.page-title');
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private', 'Returning to /pay after Activity advanced store.version must refresh settings and discard obsolete Public preview');
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBefore20j);

      // 20k (Round 29 P1 #1 + P1 #2 + P2 #2):
      // (i) In-flight send response protects preview across /settings default change & return;
      // (ii) Review payment & Review transfer are blocked while an uncertain send exists (0 duplicate debits);
      // (iii) Default audience changing during a successful untouched send still clears composer amount & note!
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'In-flight send protection');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBefore20k = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdSend20k = true;
      let send20kHeldReady;
      const send20kHeld = new Promise((r) => { send20kHeldReady = r; });
      let releaseSend20k;
      const inFlight20k = new Set();
      await page.route('**/api/call', async (route) => {
        const p = (async () => {
          const body = route.request().postDataJSON?.();
          if (holdSend20k && body?.name === 'palepay.payments.send') {
            holdSend20k = false;
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            send20kHeldReady();
            await new Promise((r) => { releaseSend20k = r; });
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
            return;
          }
          if (body?.name === 'palepay.activity.list') {
            const resp = await route.fetch().catch(() => null);
            if (!resp) return;
            const parsed = await resp.json();
            parsed.payments = parsed.payments.filter((x) => x.note !== 'In-flight send protection');
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
            return;
          }
          await route.continue().catch(() => {});
        })();
        inFlight20k.add(p);
        try {
          await p;
        } finally {
          inFlight20k.delete(p);
        }
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await send20kHeld;
      // Navigate to Settings while send response is STILL IN FLIGHT, change default to Public via another client, trigger refresh, return to /pay!
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-default-aud');
      const curSet20k = await agent.call('palepay.settings.get', {});
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r29-set-pub-while-inflight-20k',
          expected_version: curSet20k.version,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#set-default-aud')?.value === 'public');
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      // Release as lost response -> preview stays intact; EVEN clicking Edit payment, entering new edits ($27 / new note),
      // and clicking Review payment must restore the unresolved preview instead of creating a second preview & second debit!
      // And reconciling the original committed send via Core refresh must preserve the user's new $27 / note edits (Round 31 P2)!
      releaseSend20k();
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.click('button:has-text("Edit payment")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      await page.fill('#pay-amount', '27.00');
      await page.fill('#pay-note', 'Next dinner after lost ack');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      // Unroute and trigger Core refresh -> reconciles original $5 send without clobbering the new $27 draft!
      await page.unroute('**/api/call');
      await Promise.all([...inFlight20k]);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /was already sent/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#pay-amount'), '27.00', 'Reconciling prior lost-ack send must preserve new edited amount');
      assert.equal(await page.inputValue('#pay-note'), 'Next dinner after lost ack', 'Reconciling prior lost-ack send must preserve new edited note');
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBefore20k + 1,
        'In-flight protection + Edit payment + Review payment guard must allow exactly 1 debit'
      );

      // (ii) Balance transfer: Cancel review + new edits + Review transfer blocked while uncertain transfer send exists,
      // and Core reconciliation preserves the new $32 Instant edits!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBefore20k = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.fill('#tr-amount', '10.00');
      await page.click('form button[type="submit"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let dropTr20k = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropTr20k && body?.name === 'palepay.transfers.create') {
          dropTr20k = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      await page.unroute('**/api/call');
      // Even clicking Cancel review, entering new $32 Instant edits, and clicking Review transfer must NOT create a second transfer preview!
      await page.click('button:has-text("Cancel review")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="transfer-preview-card"]').length === 0);
      await page.fill('#tr-amount', '32.00');
      await page.click('[data-speed="instant"]');
      await page.click('form button[type="submit"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      // Core refresh reconciles the original $10 standard transfer while keeping $32 + Instant intact!
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /was already submitted/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="transfer-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#tr-amount'), '32.00', 'Reconciling prior lost-ack transfer must preserve new edited amount');
      assert.equal(
        await page.locator('[data-speed="instant"]').evaluate((el) => el.classList.contains('active')),
        true,
        'Reconciling prior lost-ack transfer must preserve new Instant speed selection'
      );
      assert.equal((await agent.call('palepay.transfers.list', { limit: 100 })).total, trCountBefore20k + 1, 'Exactly 1 transfer committed');

      // (ii-b) Round 31 P1 #1: Confirmation queued in writeQueue behind another in-flight write (BEFORE entering pendingWrites)
      // MUST still block Edit payment -> Review payment and Cancel review -> Review transfer (zero second preview / zero second debit)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Queued confirm pay guard');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeQueuePay = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdSetQueuePay = true;
      let setQueuePayReady;
      const setQueuePayHeld = new Promise((r) => { setQueuePayReady = r; });
      let releaseSetQueuePay;
      let queuedPaySendWireCalls = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') queuedPaySendWireCalls += 1;
        if (holdSetQueuePay && body?.name === 'palepay.settings.privacy.set') {
          holdSetQueuePay = false;
          setQueuePayReady();
          await new Promise((r) => { releaseSetQueuePay = r; });
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-email-notices');
      await page.click('#set-email-notices');
      await page.click('[data-testid="save-settings-btn"]');
      await setQueuePayHeld;
      // Return to /pay while settings.privacy.set still blocks writeQueue; Confirm queues payments.send!
      // Round 34 P1 #3: Edit payment -> edit $27 -> Review payment blocks second preview AND cancels queued Confirm before its first wire call!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.click('button:has-text("Edit payment")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      await page.fill('#pay-amount', '27.00');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      releaseSetQueuePay();
      await page.waitForFunction(() => /canceled before sending/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal(queuedPaySendWireCalls, 0, 'Canceled queued payment confirmation must make ZERO payments.send wire calls');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#pay-amount'), '27.00');
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBeforeQueuePay,
        'Queued payment confirmation canceled via Edit payment must abort before first wire call (zero $5 debit)'
      );

      // Same queued-write cancellation guard for Balance transfers:
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBeforeQueueTr = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.click('[data-speed="standard"]');
      await page.fill('#tr-amount', '10.00');
      await page.click('form button[type="submit"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let holdSetQueueTr = true;
      let setQueueTrReady;
      const setQueueTrHeld = new Promise((r) => { setQueueTrReady = r; });
      let releaseSetQueueTr;
      let queuedTrCreateWireCalls = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.transfers.create') queuedTrCreateWireCalls += 1;
        if (holdSetQueueTr && body?.name === 'palepay.settings.privacy.set') {
          holdSetQueueTr = false;
          setQueueTrReady();
          await new Promise((r) => { releaseSetQueueTr = r; });
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-email-notices');
      await page.click('#set-email-notices');
      await page.click('[data-testid="save-settings-btn"]');
      await setQueueTrHeld;
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.click('button:has-text("Cancel review")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="transfer-preview-card"]').length === 0);
      await page.fill('#tr-amount', '32.00');
      await page.click('form button[type="submit"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      releaseSetQueueTr();
      await page.waitForFunction(() => /canceled before sending/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal(queuedTrCreateWireCalls, 0, 'Canceled queued transfer confirmation must make ZERO transfers.create wire calls');
      assert.equal(await page.locator('[data-testid="transfer-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#tr-amount'), '32.00');
      assert.equal(
        (await agent.call('palepay.transfers.list', { limit: 100 })).total,
        trCountBeforeQueueTr,
        'Queued transfer confirmation canceled via Cancel review must abort before first wire call (zero $10 transfer)'
      );

      // (iii) Round 29 P2 #2: Default audience changing during a successful untouched send still clears composer amount & note!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Audience sync during send');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      let bumpDuringSend = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (bumpDuringSend && body?.name === 'palepay.payments.send') {
          bumpDuringSend = false;
          const resp = await route.fetch();
          const parsed = await resp.json();
          assert.equal(parsed.status, 'committed');
          // Change default audience externally BEFORE post-commit refreshCore runs!
          const curSet = await agent.call('palepay.settings.get', {});
          const nextAud = curSet.settings.default_audience === 'private' ? 'friends' : 'private';
          assert.equal(
            (await agent.call('palepay.settings.privacy.set', {
              request_id: 'r29-aud-change-during-send',
              expected_version: curSet.version,
              default_audience: nextAud,
              email_notices: true,
            })).status,
            'committed'
          );
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) });
          return;
        }
        await route.continue();
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      await page.unroute('**/api/call');
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      assert.equal(await page.inputValue('#pay-amount'), '', 'Post-commit default audience sync must NOT prevent clearing sent amount');
      assert.equal(await page.inputValue('#pay-note'), '', 'Post-commit default audience sync must NOT prevent clearing sent note');

      // 20l (Round 32 P1 #1, P1 #2, P1 #3, P2 #1):
      // (i) P1 #1: Recovery reads Public at rev R3 (balance.get held) -> default changes to Private at R4 ->
      // navigating to Activity advances store.version to R4 -> releasing balance.get MUST retry with expected_version R3
      // (NOT R4!), hit second stale_version, observe Private at R4, and commit ZERO Public payments!
      const verPub20l = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r32-set-pub-20l',
          expected_version: verPub20l,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Round 32 split-rev privacy check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="payment-preview-card"]');
      const pmCountBefore20l = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      let holdPoll20l = true;
      const heldPolls20l = [];
      const heldPolls20lDone = [];
      const r3BatchNeeded = new Set([
        'palepay.settings.get',
        'palepay.people.search',
        'palepay.friends.list',
        'palepay.requests.list',
        'palepay.splits.list',
        'palepay.transfers.list',
        'palepay.approvals.list',
        'palepay.activity.list',
      ]);
      let trackingR3Batch = false;
      let r3BatchReady;
      const r3BatchDone = new Promise((r) => { r3BatchReady = r; });
      let holdBal20l = false;
      let bal20lReady;
      const bal20lHeld = new Promise((r) => { bal20lReady = r; });
      let releaseBal20l;
      const send20lCalls = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        const toolName = body?.name;
        if (toolName === 'palepay.settings.get' && holdPoll20l) {
          let markDone;
          heldPolls20lDone.push(new Promise((r) => { markDone = r; }));
          await new Promise((r) => heldPolls20l.push(r));
          await route.continue().catch(() => {});
          markDone();
          return;
        }
        if (toolName === 'palepay.payments.send') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          send20lCalls.push({ expected_rev: body.arguments?.expected_version?.revision, status: parsed.status });
          if (send20lCalls.length === 1) {
            holdPoll20l = false;
            trackingR3Batch = true;
            holdBal20l = true;
          } else if (send20lCalls.length === 2) {
            holdPoll20l = false;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdBal20l && toolName === 'palepay.balance.get') {
          holdBal20l = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          bal20lReady();
          await new Promise((r) => { releaseBal20l = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (trackingR3Batch && r3BatchNeeded.has(toolName)) {
          if (toolName === 'palepay.settings.get') holdPoll20l = true;
          const resp = await route.fetch();
          const txt = await resp.text();
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          r3BatchNeeded.delete(toolName);
          if (r3BatchNeeded.size === 0) {
            trackingR3Batch = false;
            r3BatchReady();
          }
          return;
        }
        await route.continue().catch(() => {});
      });
      // Unrelated write advances Core to R3 while default is STILL Public!
      const verR3Base = (await agent.call('palepay.settings.get', {})).version;
      const r3Res = await agent.call('palepay.settings.privacy.set', {
        request_id: 'r32-unrelated-r3',
        expected_version: verR3Base,
        default_audience: 'public',
        email_notices: false,
      });
      assert.equal(r3Res.status, 'committed');
      const revR3 = r3Res.version.revision;
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await Promise.all([bal20lHeld, r3BatchDone]);
      // Hold any background settings.get at R4 until retry #2 hits stale_version(R4)!
      holdPoll20l = true;
      // Recovery read Public at R3; now change default to Private at R4 and visit Activity to bump store.version to R4!
      const r4Res = await agent.call('palepay.settings.privacy.set', {
        request_id: 'r32-private-r4',
        expected_version: r3Res.version,
        default_audience: 'private',
        email_notices: true,
      });
      assert.equal(r4Res.status, 'committed');
      await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.activity.list'; } catch { return false; }
        }),
        page.click('aside.rail a[href="/"]'),
      ]);
      releaseBal20l();
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldPolls20l.length) heldPolls20l.shift()();
      await Promise.all(heldPolls20lDone);
      await page.unroute('**/api/call');
      assert.equal(send20lCalls.length, 2, 'First send hits stale_version(R3) and retry MUST send expected_version=R3 hitting stale_version(R4)');
      assert.equal(send20lCalls[1].expected_rev, revR3, 'Retry MUST bind expected_version to the verified snapshot revision R3, not Activity store.version R4');
      assert.deepEqual(send20lCalls.map((c) => c.status), ['stale_version', 'stale_version']);
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBefore20l, 'ZERO Public payment may commit after default became Private at R4');

      // (ii) Round 32 P1 #2 + Round 33 P1 #2: Cancel review -> edit $32 -> Review transfer during stale_version recovery
      // MUST block creating a second preview while recovery is in flight AND cancel the old $10 retry so it NEVER commits!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBeforeStale20l = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.click('[data-speed="standard"]');
      await page.fill('#tr-amount', '10.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let blockPollTrStale = true;
      const heldPollTrStale = [];
      let holdTrStaleBal = false;
      let trStaleBalReady;
      const trStaleBalHeld = new Promise((r) => { trStaleBalReady = r; });
      let releaseTrStaleBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (blockPollTrStale && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollTrStale.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.transfers.create') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed.status === 'stale_version') {
            blockPollTrStale = false;
            holdTrStaleBal = true;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdTrStaleBal && body?.name === 'palepay.balance.get') {
          holdTrStaleBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          trStaleBalReady();
          await new Promise((r) => { releaseTrStaleBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verBeforeTrStale = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r32-tr-stale-bump',
          expected_version: verBeforeTrStale,
          default_audience: 'private',
          email_notices: false,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-transfer-btn"]');
      await trStaleBalHeld;
      await page.click('button:has-text("Cancel review")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="transfer-preview-card"]').length === 0);
      await page.fill('#tr-amount', '32.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      releaseTrStaleBal();
      await page.waitForFunction(() => /canceled before sending/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldPollTrStale.length) heldPollTrStale.shift()();
      await page.unroute('**/api/call');
      assert.equal(await page.locator('[data-testid="transfer-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#tr-amount'), '32.00', 'Edited $32 draft must survive canceled stale recovery');
      assert.equal(
        (await agent.call('palepay.transfers.list', { limit: 100 })).total,
        trCountBeforeStale20l,
        'Cancel review -> edit -> Review transfer during stale_version recovery must NEVER auto-commit the old $10 transfer'
      );

      // Same Round 33 P1 #2 check for /pay (Edit payment -> edit $27 -> Review payment during stale_version recovery -> 0 old $5 payment committed!):
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Canceled stale pay check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeCancelStalePay = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let blockPollPayStale = true;
      const heldPollPayStale = [];
      let holdPayStaleBal = false;
      let payStaleBalReady;
      const payStaleBalHeld = new Promise((r) => { payStaleBalReady = r; });
      let releasePayStaleBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (blockPollPayStale && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollPayStale.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed.status === 'stale_version') {
            blockPollPayStale = false;
            holdPayStaleBal = true;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdPayStaleBal && body?.name === 'palepay.balance.get') {
          holdPayStaleBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          payStaleBalReady();
          await new Promise((r) => { releasePayStaleBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verBeforePayStaleCancel = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r33-pay-stale-cancel-bump',
          expected_version: verBeforePayStaleCancel,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-pay-btn"]');
      await payStaleBalHeld;
      await page.click('button:has-text("Edit payment")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      await page.fill('#pay-amount', '27.00');
      await page.fill('#pay-note', 'Edited during stale recovery');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      releasePayStaleBal();
      await page.waitForFunction(() => /canceled before sending/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldPollPayStale.length) heldPollPayStale.shift()();
      await page.unroute('**/api/call');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0);
      assert.equal(await page.inputValue('#pay-amount'), '27.00');
      assert.equal(await page.inputValue('#pay-note'), 'Edited during stale recovery');
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBeforeCancelStalePay,
        'Edit payment -> edit -> Review payment during stale_version recovery must NEVER auto-commit the old $5 payment'
      );

      // (iii) P1 #3: Successful payment & transfer ack holds duplicate guard until finishCommittedWrite finishes!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Post-ack duplicate guard pay');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforePostAck = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdPostAckPayBal = false;
      let postAckPayBalReady;
      const postAckPayBalHeld = new Promise((r) => { postAckPayBalReady = r; });
      let releasePostAckPayBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const txt = await resp.text();
          holdPostAckPayBal = true;
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (holdPostAckPayBal && body?.name === 'palepay.balance.get') {
          holdPostAckPayBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          postAckPayBalReady();
          await new Promise((r) => { releasePostAckPayBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await postAckPayBalHeld;
      assert.equal(await page.locator('[data-testid="pay-submit-btn"]').isDisabled(), true, 'Review payment must stay disabled during post-commit refresh');
      await page.evaluate(() => document.querySelector('main form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      await page.waitForTimeout(80);
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0, 'Submitting during post-commit refresh must create ZERO second preview');
      releasePostAckPayBal();
      await page.waitForFunction(() => window.location.pathname === '/' && /Sent \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBeforePostAck + 1);

      // Same post-ack duplicate guard for transfers:
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBeforePostAck = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.fill('#tr-amount', '10.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let holdPostAckTrBal = false;
      let postAckTrBalReady;
      const postAckTrBalHeld = new Promise((r) => { postAckTrBalReady = r; });
      let releasePostAckTrBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.transfers.create') {
          const resp = await route.fetch();
          const txt = await resp.text();
          holdPostAckTrBal = true;
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (holdPostAckTrBal && body?.name === 'palepay.balance.get') {
          holdPostAckTrBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          postAckTrBalReady();
          await new Promise((r) => { releasePostAckTrBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-transfer-btn"]');
      await postAckTrBalHeld;
      assert.equal(await page.locator('[data-testid="review-transfer-btn"]').isDisabled(), true, 'Review transfer must stay disabled during post-commit refresh');
      await page.evaluate(() => document.querySelector('main form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      await page.waitForTimeout(80);
      assert.equal(await page.locator('[data-testid="transfer-preview-card"]').count(), 0, 'Submitting during transfer post-commit refresh must create ZERO second preview');
      releasePostAckTrBal();
      await page.waitForFunction(() => /Standard transfer of \$10\.00 initiated/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal((await agent.call('palepay.transfers.list', { limit: 100 })).total, trCountBeforePostAck + 1);

      // (iv) P2 #1: Retrying Confirm directly after lost-ack + Edit payment / Cancel review preserves the newer $27 / $32 Instant drafts!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Retry confirm baseline check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeRetryBase = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let dropPayRetryBase = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropPayRetryBase && body?.name === 'palepay.payments.send') {
          dropPayRetryBase = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
          return;
        }
        if (body?.name === 'palepay.activity.list') {
          const resp = await route.fetch().catch(() => null);
          if (!resp) return;
          const parsed = await resp.json();
          parsed.payments = parsed.payments.filter((x) => x.note !== 'Retry confirm baseline check');
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.click('button:has-text("Edit payment")');
      await page.fill('#pay-amount', '27.00');
      await page.fill('#pay-note', 'Keep edited pay across retry');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Sent \$5\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.match(page.url(), /\/pay/, 'Retrying lost-ack Confirm with newer draft edits must stay on /pay');
      assert.equal(await page.inputValue('#pay-amount'), '27.00', 'Retrying lost-ack Confirm must preserve newer $27 draft amount');
      assert.equal(await page.inputValue('#pay-note'), 'Keep edited pay across retry', 'Retrying lost-ack Confirm must preserve newer draft note');
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBeforeRetryBase + 1);

      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBeforeRetryBase = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.click('[data-speed="standard"]');
      await page.fill('#tr-amount', '10.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let dropTrRetryBase = true;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (dropTrRetryBase && body?.name === 'palepay.transfers.create') {
          dropTrRetryBase = false;
          const resp = await route.fetch();
          assert.equal((await resp.json()).status, 'committed');
          await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      await page.unroute('**/api/call');
      await page.click('button:has-text("Cancel review")');
      await page.fill('#tr-amount', '32.00');
      await page.click('[data-speed="instant"]');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.waitForFunction(() => /Standard transfer of \$10\.00 initiated/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.inputValue('#tr-amount'), '32.00', 'Retrying lost-ack transfer Confirm must preserve newer $32 draft');
      assert.equal(
        await page.locator('[data-speed="instant"]').evaluate((el) => el.classList.contains('active')),
        true,
        'Retrying lost-ack transfer Confirm must preserve newer Instant speed'
      );
      assert.equal((await agent.call('palepay.transfers.list', { limit: 100 })).total, trCountBeforeRetryBase + 1);

      // (v) Round 33 P1 #1: Navigating to /balance during stale_version recovery (triggering ignoreStaleRefresh audience check)
      // followed by a dropped ack after the retry commits MUST preserve pf.unresolvedSend so Edit payment -> Review payment
      // restores the unresolved preview instead of creating a second debit!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Stale retry then lost ack');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeStaleLostAck = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdStaleLostBal = false;
      let staleLostBalReady;
      const staleLostBalHeld = new Promise((r) => { staleLostBalReady = r; });
      let blockPollStaleLost = true;
      const heldPollStaleLost = [];
      let releaseStaleLostBal;
      let sendCountStaleLost = 0;
      const inFlightStaleLost = new Set();
      await page.route('**/api/call', async (route) => {
        const p = (async () => {
          const body = route.request().postDataJSON?.();
          if (blockPollStaleLost && body?.name === 'palepay.settings.get') {
            await new Promise((r) => heldPollStaleLost.push(r));
            await route.continue().catch(() => {});
            return;
          }
          if (body?.name === 'palepay.payments.send') {
            sendCountStaleLost += 1;
            const resp = await route.fetch();
            const parsed = await resp.json();
            if (sendCountStaleLost === 1) {
              assert.equal(parsed.status, 'stale_version');
              blockPollStaleLost = false;
              holdStaleLostBal = true;
              await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
              return;
            }
            assert.equal(parsed.status, 'committed');
            // Drop acknowledgement on the retry!
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
            return;
          }
          if (holdStaleLostBal && body?.name === 'palepay.balance.get') {
            holdStaleLostBal = false;
            const resp = await route.fetch();
            const txt = await resp.text();
            staleLostBalReady();
            await new Promise((r) => { releaseStaleLostBal = r; });
            await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
            return;
          }
          if (body?.name === 'palepay.activity.list') {
            const resp = await route.fetch().catch(() => null);
            if (!resp) return;
            const parsed = await resp.json();
            parsed.payments = parsed.payments.filter((x) => x.note !== 'Stale retry then lost ack');
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
            return;
          }
          await route.continue().catch(() => {});
        })();
        inFlightStaleLost.add(p);
        try {
          await p;
        } finally {
          inFlightStaleLost.delete(p);
        }
      });
      const verBeforeStaleLost = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r33-stale-lost-ack-bump',
          expected_version: verBeforeStaleLost,
          default_audience: 'private',
          email_notices: false,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-pay-btn"]');
      await staleLostBalHeld;
      // Navigate to /balance during stale recovery so leftPayWhilePreviewOpen becomes true and ignoreStaleRefresh runs!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      releaseStaleLostBal();
      await page.waitForFunction(() => true);
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.click('button:has-text("Edit payment")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /still pending or unresolved/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      while (heldPollStaleLost.length) heldPollStaleLost.shift()();
      await page.unroute('**/api/call');
      await Promise.all([...inFlightStaleLost]);
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBeforeStaleLostAck + 1,
        'Lost ack after stale_version retry across /balance navigation must preserve unresolvedSend and produce exactly 1 debit'
      );

      // (vi) Round 34 P1 #1: Delayed second Review preview B MUST NOT overwrite active Confirm A (and lost-ack retry MUST replay A, never send B)!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Delayed preview B hijack check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeDelayB = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdPvBPay = true;
      let pvBPayReady;
      const pvBPayHeld = new Promise((r) => { pvBPayReady = r; });
      let releasePvBPay;
      let dropSendAPay = true;
      let filterActivityDelayB = true;
      const inFlightDelayB = new Set();
      await page.route('**/api/call', async (route) => {
        const p = (async () => {
          const body = route.request().postDataJSON?.();
          if (holdPvBPay && body?.name === 'palepay.payments.preview') {
            holdPvBPay = false;
            const resp = await route.fetch();
            const txt = await resp.text();
            pvBPayReady();
            await new Promise((r) => { releasePvBPay = r; });
            await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
            return;
          }
          if (body?.name === 'palepay.payments.send') {
            if (dropSendAPay) {
              dropSendAPay = false;
              const resp = await route.fetch();
              assert.equal((await resp.json()).status, 'committed');
              await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
              return;
            }
            filterActivityDelayB = false;
          }
          if (filterActivityDelayB && body?.name === 'palepay.activity.list') {
            const resp = await route.fetch().catch(() => null);
            if (!resp) return;
            const parsed = await resp.json();
            parsed.payments = parsed.payments.filter((x) => x.note !== 'Delayed preview B hijack check');
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
            return;
          }
          await route.continue().catch(() => {});
        })();
        inFlightDelayB.add(p);
        try { await p; } finally { inFlightDelayB.delete(p); }
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await pvBPayHeld;
      // Confirm Preview A while Preview B is still delayed in flight -> release Preview B -> A commits & drops ack -> retry MUST replay A!
      await page.click('[data-testid="confirm-pay-btn"]');
      releasePvBPay();
      await page.waitForSelector('[data-testid="preview-error"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      await page.unroute('**/api/call');
      await Promise.all([...inFlightDelayB]);
      assert.equal(
        (await agent.call('palepay.activity.list', { limit: 100 })).total,
        pmCountBeforeDelayB + 1,
        'Delayed second payment preview B must NEVER hijack Preview A or produce a second $5 debit'
      );

      // Same delayed preview B hijack guard for transfers:
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      const trCountBeforeDelayB = (await agent.call('palepay.transfers.list', { limit: 100 })).total;
      await page.click('[data-speed="standard"]');
      await page.fill('#tr-amount', '10.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let holdPvBTr = true;
      let pvBTrReady;
      const pvBTrHeld = new Promise((r) => { pvBTrReady = r; });
      let releasePvBTr;
      let dropTrA = true;
      let holdPollDelayBTr = true;
      const heldPollDelayBTr = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPollDelayBTr && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollDelayBTr.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (holdPvBTr && body?.name === 'palepay.transfers.preview') {
          holdPvBTr = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          pvBTrReady();
          await new Promise((r) => { releasePvBTr = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (body?.name === 'palepay.transfers.create') {
          if (dropTrA) {
            dropTrA = false;
            const resp = await route.fetch();
            assert.equal((await resp.json()).status, 'committed');
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }).catch(() => {});
            return;
          }
          holdPollDelayBTr = false;
          while (heldPollDelayBTr.length) heldPollDelayBTr.shift()();
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="review-transfer-btn"]');
      await pvBTrHeld;
      await page.click('[data-testid="confirm-transfer-btn"]');
      releasePvBTr();
      await page.waitForFunction(() => /Connection lost|retry safely/i.test(document.querySelector('[data-testid="transfer-preview-card"]')?.textContent || ''));
      await page.click('[data-testid="confirm-transfer-btn"]');
      await page.waitForFunction(() => /Standard transfer of \$10\.00 initiated/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      holdPollDelayBTr = false;
      while (heldPollDelayBTr.length) heldPollDelayBTr.shift()();
      await page.unroute('**/api/call');
      assert.equal(
        (await agent.call('palepay.transfers.list', { limit: 100 })).total,
        trCountBeforeDelayB + 1,
        'Delayed second transfer preview B must NEVER hijack Preview A or produce a second $10 transfer'
      );

      // (vii) Round 34 P1 #2: Request acceptance stale_version retry MUST abort if user changes audience (Public -> Private) or clicks Close during refresh!
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Incoming")');
      await page.click('button.tab:has-text("Incoming")');
      const openIncReq = (await agent.call('palepay.requests.list', { direction: 'incoming', status: 'open' })).requests[0];
      assert.ok(openIncReq, 'Minimal fixture must have an open incoming request');
      await page.click(`[data-accept-request="${openIncReq.payment_request_id}"]`);
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.selectOption('#accept-audience', 'public');
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      let blockPollAcc1 = true;
      const heldPollAcc1 = [];
      let holdAccStaleBal = false;
      let accStaleBalReady;
      const accStaleBalHeld = new Promise((r) => { accStaleBalReady = r; });
      let releaseAccStaleBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (blockPollAcc1 && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollAcc1.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.requests.respond') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed.status === 'stale_version') {
            blockPollAcc1 = false;
            holdAccStaleBal = true;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdAccStaleBal && body?.name === 'palepay.balance.get') {
          holdAccStaleBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          accStaleBalReady();
          await new Promise((r) => { releaseAccStaleBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verBeforeAcc1 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r34-acc-stale-aud-bump',
          expected_version: verBeforeAcc1,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await accStaleBalHeld;
      // Switch audience Public -> Private while stale_version refresh is held!
      await page.selectOption('#accept-audience', 'private');
      releaseAccStaleBal();
      await page.waitForFunction(() => /Private/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      while (heldPollAcc1.length) heldPollAcc1.shift()();
      await page.unroute('**/api/call');
      const liveIncAfterAud = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
        (r) => r.payment_request_id === openIncReq.payment_request_id
      );
      assert.equal(liveIncAfterAud.status, 'open', 'Changing audience Public -> Private during stale_version refresh must abort Public request acceptance');

      // Part 2 of (vii): Clicking Close during stale_version refresh must ALSO abort acceptance (request stays open)!
      let blockPollAcc2 = true;
      const heldPollAcc2 = [];
      let holdAccCloseBal = false;
      let accCloseBalReady;
      const accCloseBalHeld = new Promise((r) => { accCloseBalReady = r; });
      let releaseAccCloseBal;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (blockPollAcc2 && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollAcc2.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.requests.respond') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed.status === 'stale_version') {
            blockPollAcc2 = false;
            holdAccCloseBal = true;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdAccCloseBal && body?.name === 'palepay.balance.get') {
          holdAccCloseBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          accCloseBalReady();
          await new Promise((r) => { releaseAccCloseBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verBeforeAcc2 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r34-acc-stale-close-bump',
          expected_version: verBeforeAcc2,
          default_audience: 'private',
          email_notices: false,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await accCloseBalHeld;
      await page.click('[data-testid="request-accept-preview"] button:has-text("Close")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="request-accept-preview"]').length === 0);
      releaseAccCloseBal();
      await page.waitForTimeout(200);
      while (heldPollAcc2.length) heldPollAcc2.shift()();
      await page.unroute('**/api/call');
      const liveIncAfterClose = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
        (r) => r.payment_request_id === openIncReq.payment_request_id
      );
      assert.equal(liveIncAfterClose.status, 'open', 'Clicking Close during stale_version refresh must abort request acceptance');

      // (viii) Round 35 P1: Clicking Decline on an incoming request while Confirm & Pay is queued OR in stale_version recovery
      // MUST abort acceptance (zero debit!) and decline the request!
      // Part 1: Queued Confirm & Pay behind an in-flight write -> click Decline -> zero accept wire call, request becomes declined!
      const balBeforeDeclineQ = (await agent.call('palepay.balance.get', {})).balance_cents;
      await page.click(`[data-accept-request="${openIncReq.payment_request_id}"]`);
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      let holdSetDeclQ = true;
      let setDeclQReady;
      const setDeclQHeld = new Promise((r) => { setDeclQReady = r; });
      let releaseSetDeclQ;
      let acceptWireCallsDeclQ = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.requests.respond' && body?.arguments?.decision === 'accept') {
          acceptWireCallsDeclQ += 1;
        }
        if (holdSetDeclQ && body?.name === 'palepay.settings.privacy.set') {
          holdSetDeclQ = false;
          setDeclQReady();
          await new Promise((r) => { releaseSetDeclQ = r; });
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('aside.rail a[href="/settings"]');
      await page.waitForSelector('#set-email-notices');
      await page.click('#set-email-notices');
      await page.click('[data-testid="save-settings-btn"]');
      await setDeclQHeld;
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.click(`[data-decline-request="${openIncReq.payment_request_id}"]`);
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="request-accept-preview"]').length === 0);
      releaseSetDeclQ();
      await page.waitForFunction(() => /Declined request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal(acceptWireCallsDeclQ, 0, 'Clicking Decline while Confirm & Pay is queued must make ZERO accept wire calls');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeDeclineQ, 'Balance must not decrease when Decline supersedes queued Confirm & Pay');
      const liveIncAfterDeclQ = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
        (r) => r.payment_request_id === openIncReq.payment_request_id
      );
      assert.equal(liveIncAfterDeclQ.status, 'declined');

      // Part 2: Inject a fresh incoming request and test Decline during stale_version recovery of Confirm & Pay!
      const snapForDeclStale = await infra.call('env.snapshot');
      const declStaleReqId = 'rq-r35-decline-stale';
      const evDeclStale = await infra.call('env.apply_event', {
        expected_version: snapForDeclStale.version,
        event: {
          event_id: 'ev-r35-decline-stale',
          at: snapForDeclStale.virtual_now || '2026-11-18T09:05:00-08:00',
          operation: 'palepay.request.received',
          payload: {
            payment_request_id: declStaleReqId,
            from_profile_id: 'pr-mira',
            amount_cents: 1900,
            note: 'Decline during stale recovery test',
          },
        },
      });
      assert.equal(evDeclStale.status, 'committed');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector(`[data-accept-request="${declStaleReqId}"]`);
      const balBeforeDeclStale = (await agent.call('palepay.balance.get', {})).balance_cents;
      await page.click(`[data-accept-request="${declStaleReqId}"]`);
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      let blockPollDeclStale = true;
      const heldPollDeclStale = [];
      let holdDeclStaleBal = false;
      let declStaleBalReady;
      const declStaleBalHeld = new Promise((r) => { declStaleBalReady = r; });
      let releaseDeclStaleBal;
      let acceptCallsDeclStale = 0;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (blockPollDeclStale && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollDeclStale.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.requests.respond' && body?.arguments?.decision === 'accept') {
          acceptCallsDeclStale += 1;
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed.status === 'stale_version') {
            blockPollDeclStale = false;
            holdDeclStaleBal = true;
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (holdDeclStaleBal && body?.name === 'palepay.balance.get') {
          holdDeclStaleBal = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          declStaleBalReady();
          await new Promise((r) => { releaseDeclStaleBal = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verBeforeDeclStale = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r35-decl-stale-bump',
          expected_version: verBeforeDeclStale,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await declStaleBalHeld;
      await page.click(`[data-decline-request="${declStaleReqId}"]`);
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="request-accept-preview"]').length === 0);
      releaseDeclStaleBal();
      await page.waitForFunction(
        (id) => document.querySelectorAll(`[data-decline-request="${id}"]`).length === 0,
        declStaleReqId
      );
      while (heldPollDeclStale.length) heldPollDeclStale.shift()();
      await page.unroute('**/api/call');
      assert.equal(acceptCallsDeclStale, 1, 'Clicking Decline during stale_version recovery must abort accept retry (no 2nd accept call)');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeDeclStale, 'Balance must not decrease when Decline supersedes stale_version accept');
      const liveDeclStale = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
        (r) => r.payment_request_id === declStaleReqId
      );
      assert.equal(liveDeclStale.status, 'declined');

      // (ix) Round 35 P2 #1: Delayed Review B response MUST NOT reopen a preview dismissed via Edit payment or Cancel review!
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-amount');
      if (await page.locator('[data-pick-profile="pr-mira"]').count()) {
        await page.click('[data-pick-profile="pr-mira"]');
      }
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Dismissed review no reopen');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      let holdDismissPayB = true;
      let dismissPayBReady;
      const dismissPayBHeld = new Promise((r) => { dismissPayBReady = r; });
      let releaseDismissPayB;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdDismissPayB && body?.name === 'palepay.payments.preview') {
          holdDismissPayB = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          dismissPayBReady();
          await new Promise((r) => { releaseDismissPayB = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await dismissPayBHeld;
      await page.click('button:has-text("Edit payment")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="payment-preview-card"]').length === 0);
      const [dismissPayResp] = await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.payments.preview'; } catch { return false; }
        }),
        Promise.resolve().then(() => releaseDismissPayB()),
      ]);
      await dismissPayResp.text();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.unroute('**/api/call');
      assert.equal(await page.locator('[data-testid="payment-preview-card"]').count(), 0, 'Delayed payment Review B must NOT reopen a dismissed preview');

      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('#tr-amount');
      await page.click('[data-speed="standard"]');
      await page.fill('#tr-amount', '10.00');
      await page.click('[data-testid="review-transfer-btn"]');
      await page.waitForSelector('[data-testid="confirm-transfer-btn"]');
      let holdDismissTrB = true;
      let dismissTrBReady;
      const dismissTrBHeld = new Promise((r) => { dismissTrBReady = r; });
      let releaseDismissTrB;
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdDismissTrB && body?.name === 'palepay.transfers.preview') {
          holdDismissTrB = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          dismissTrBReady();
          await new Promise((r) => { releaseDismissTrB = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="review-transfer-btn"]');
      await dismissTrBHeld;
      await page.click('button:has-text("Cancel review")');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="transfer-preview-card"]').length === 0);
      const [dismissTrResp] = await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.transfers.preview'; } catch { return false; }
        }),
        Promise.resolve().then(() => releaseDismissTrB()),
      ]);
      await dismissTrResp.text();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.unroute('**/api/call');
      assert.equal(await page.locator('[data-testid="transfer-preview-card"]').count(), 0, 'Delayed transfer Review B must NOT reopen a dismissed preview');

      // (x) Round 36 P1 #1 + P2 #2:
      // Delayed second Review response arriving AFTER navigating to /balance MUST preserve leftPayWhilePreviewOpen=true
      // so changing default Public -> Private and returning to /pay -> Confirm (hitting stale_version) NEVER retries Public!
      // Also verify @handle picker search works on both /pay and /splits!
      const verPubR36 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r36-set-pub',
          expected_version: verPubR36,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('#pay-audience');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      // P2 #2 check on /pay picker: searching "@owen-park" matches Owen Park!
      if (await page.locator('button:has-text("Change")').count()) {
        await page.click('button:has-text("Change")');
      }
      await page.waitForSelector('#pay-recipient-search');
      await page.fill('#pay-recipient-search', '@owen-park');
      await page.waitForSelector('[data-pick-profile="pr-owen-1"]');
      await page.fill('#pay-recipient-search', '');
      await page.click('[data-pick-profile="pr-mira"]');
      await page.fill('#pay-amount', '5.00');
      await page.fill('#pay-note', 'Delayed review nav privacy check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const pmCountBeforeR36 = (await agent.call('palepay.activity.list', { limit: 100 })).total;
      let holdR36Pv2 = true;
      let r36Pv2Ready;
      const r36Pv2Held = new Promise((r) => { r36Pv2Ready = r; });
      let releaseR36Pv2;
      let holdR36Poll = false;
      const heldR36Polls = [];
      const r36SendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdR36Pv2 && body?.name === 'palepay.payments.preview') {
          holdR36Pv2 = false;
          const resp = await route.fetch();
          const txt = await resp.text();
          r36Pv2Ready();
          await new Promise((r) => { releaseR36Pv2 = r; });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (holdR36Poll && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldR36Polls.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r36SendStatuses.push(parsed.status);
          holdR36Poll = false;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="pay-submit-btn"]');
      await r36Pv2Held;
      // Navigate to /balance BEFORE the second Review response arrives, then release it!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      await Promise.all([
        page.waitForResponse((res) => {
          if (!res.url().includes('/api/call')) return false;
          try { return res.request().postDataJSON()?.name === 'palepay.payments.preview'; } catch { return false; }
        }),
        Promise.resolve().then(() => releaseR36Pv2()),
      ]);
      await page.evaluate(() => new Promise((r) => setTimeout(r, 0)));
      // Hold settings.get polls, change default to Private, return to /pay, click Confirm -> must hit stale_version & retire Public preview with ZERO retry!
      holdR36Poll = true;
      const verPrivR36 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r36-set-priv',
          expected_version: verPrivR36,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldR36Polls.length) heldR36Polls.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r36SendStatuses, ['stale_version'], 'Delayed Review after navigation must keep leftPayWhilePreviewOpen=true and block Public retry');
      assert.equal((await agent.call('palepay.activity.list', { limit: 100 })).total, pmCountBeforeR36, 'ZERO Public payment may commit');

      // P2 #2 check on /splits picker: searching "@owen-park" matches Owen Park!
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('[data-testid="open-split-form-btn"]');
      await page.click('[data-testid="open-split-form-btn"]');
      await page.waitForSelector('#split-participant-search');
      await page.fill('#split-participant-search', '@owen-park');
      await page.waitForSelector('[data-split-person="pr-owen-1"]');

      // (xi) Round 37 P1 #1: Request acceptance with untouched Public default navigated to /balance ->
      // default changed to Private -> returned to /requests -> Confirm hits stale_version ->
      // MUST retire preview with ZERO Public retry (request stays open)!
      const snapR37 = await infra.call('env.snapshot');
      const r37ReqId = 'rq-r37-accept-priv';
      assert.equal(
        (await infra.call('env.apply_event', {
          expected_version: snapR37.version,
          event: {
            event_id: 'ev-r37-accept-priv',
            at: snapR37.virtual_now || '2026-11-18T09:06:00-08:00',
            operation: 'palepay.request.received',
            payload: {
              payment_request_id: r37ReqId,
              from_profile_id: 'pr-mira',
              amount_cents: 4200,
              note: 'Round 37 accept privacy check',
            },
          },
        })).status,
        'committed'
      );
      const verPubR37 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r37-set-pub-accept',
          expected_version: verPubR37,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/requests"]');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      // Navigate to /balance, block settings.get polls, change default to Private, return to /requests, click Confirm!
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      let holdPollR37 = true;
      const heldPollsR37 = [];
      const r37AcceptStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPollR37 && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollsR37.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.requests.respond' && body?.arguments?.decision === 'accept') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r37AcceptStatuses.push(parsed.status);
          holdPollR37 = false;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPrivR37 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r37-set-priv-accept',
          expected_version: verPrivR37,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldPollsR37.length) heldPollsR37.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r37AcceptStatuses, ['stale_version'], 'First accept hits stale_version and ZERO Public retry may be sent');
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0);
      assert.equal(await page.inputValue('#accept-audience'), 'private');
      const liveR37 = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
        (r) => r.payment_request_id === r37ReqId
      );
      assert.equal(liveR37.status, 'open', 'Obsolete Public request acceptance must NOT pay the request after default changed to Private');

      // 20l(xii) Round 38 P1 #1: Failed return settings.get AND out-of-order older refreshCore() finishing
      // after return to /requests (and failed return settings.get on /pay) must NOT clear the return guard
      // and must NEVER retry an untouched Public preview once default audience changed to Private!
      // Part A: /requests with FAILED return settings.get (HTTP 500).
      const verPubR38A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38a-set-pub',
          expected_version: verPubR38A,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      const syncPublicDefault = async () => {
        await page.click('aside.rail a[href="/pay"]');
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      };
      await syncPublicDefault();
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      let r38aSetMode = 'hold';
      const r38aHeldSet = [];
      const r38aAcceptStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.get') {
          if (r38aSetMode === 'fail_once') {
            r38aSetMode = 'hold';
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'temporary_failure' }) }).catch(() => {});
            return;
          }
          if (r38aSetMode === 'hold') {
            await new Promise((r) => r38aHeldSet.push(r));
            await route.continue().catch(() => {});
            return;
          }
        }
        if (body?.name === 'palepay.requests.respond' && body?.arguments?.decision === 'accept') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r38aAcceptStatuses.push(parsed.status);
          r38aSetMode = 'pass';
          while (r38aHeldSet.length) r38aHeldSet.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const waitForHeldPoll = async (heldArr, label, timeoutMs = 10000) => {
        const deadline = Date.now() + timeoutMs;
        while (heldArr.length === 0) {
          if (Date.now() > deadline) {
            throw new Error(`Timed out waiting for parked settings poll in ${label}`);
          }
          await new Promise((r) => setTimeout(r, 10));
        }
      };
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(r38aHeldSet, '20l(xii) Part A');
      const verPrivR38A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38a-set-priv',
          expected_version: verPrivR38A,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      r38aSetMode = 'fail_once';
      const r38aRetFailResp = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'temporary_failure';
      });
      await page.click('aside.rail a[href="/requests"]');
      await r38aRetFailResp;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (r38aHeldSet.length) r38aHeldSet.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r38aAcceptStatuses, ['stale_version'], 'Failed return settings.get on /requests must keep guard armed and block Public retry');
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0);
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find((r) => r.payment_request_id === r37ReqId).status,
        'open'
      );

      // Part B: /requests with older refreshCore() (started on /balance before default changed) finishing AFTER return while return settings.get is pending.
      const verPubR38B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38b-set-pub',
          expected_version: verPubR38B,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      // Intercept: hold balance.get of the older refreshCore() started on /balance (after its settings.get already fetched Public!),
      // and hold subsequent settings.get (the /requests return read) until Confirm hits stale_version!
      let r38bPhase = 'older_refresh';
      let releaseOlderBal = null;
      let olderBalHeld = false;
      let olderBalIntercepted = false;
      let olderSetSeen = false;
      let resolveOlderBalFulfilled = null;
      const olderBalFulfilled = new Promise((r) => { resolveOlderBalFulfilled = r; });
      const heldSetR38B = [];
      const r38bAcceptStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (r38bPhase === 'older_refresh' && body?.name === 'palepay.settings.get') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          if (parsed?.settings?.default_audience === 'public') olderSetSeen = true;
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        if (r38bPhase === 'older_refresh' && body?.name === 'palepay.balance.get' && !olderBalIntercepted) {
          olderBalIntercepted = true;
          const resp = await route.fetch();
          const txt = await resp.text();
          await new Promise((r) => {
            releaseOlderBal = r;
            olderBalHeld = true;
          });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          resolveOlderBalFulfilled();
          return;
        }
        if (r38bPhase === 'return_pending' && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldSetR38B.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.requests.respond' && body?.arguments?.decision === 'accept') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r38bAcceptStatuses.push(parsed.status);
          r38bPhase = 'done';
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      // Trigger an external bump on another tool (no audience change yet) so focus poll launches refreshCore() on /balance!
      const verNoteR38B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38b-bump-still-pub',
          expected_version: verNoteR38B,
          default_audience: 'public',
          email_notices: false,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      // Wait for older refreshCore() on /balance to hold its balance.get after seeing Public settings:
      for (let i = 0; i < 60 && !(olderBalHeld && olderSetSeen); i += 1) {
        await new Promise((r) => setTimeout(r, 25));
      }
      assert.ok(olderBalHeld && olderSetSeen, 'Older refreshCore() on /balance must have started and held balance.get');
      // Now switch default audience to Private via MCP, navigate back to /requests (holding return settings.get),
      // and release the older refreshCore() so it completes AFTER returning to /requests!
      r38bPhase = 'return_pending';
      const verPrivR38B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38b-set-priv',
          expected_version: verPrivR38B,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      assert.ok(typeof releaseOlderBal === 'function', 'Older balance.get release callback must be ready');
      const olderBalClientResp = page.waitForResponse(
        (r) => r.url().includes('/api/call') && r.request().postDataJSON?.()?.name === 'palepay.balance.get'
      );
      releaseOlderBal();
      await olderBalFulfilled;
      await (await olderBalClientResp).text();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldSetR38B.length) heldSetR38B.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r38bAcceptStatuses, ['stale_version'], 'Older refreshCore() finishing after return must NOT disarm the return guard');
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find((r) => r.payment_request_id === r37ReqId).status,
        'open'
      );

      // Part C: /pay with FAILED return settings.get (HTTP 500) must also keep guard armed and block Public retry!
      const verPubR38C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38c-set-pub',
          expected_version: verPubR38C,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => document.querySelector('#pay-audience')?.value === 'public');
      if (await page.locator('[data-testid="selected-recipient"]').count()) {
        await page.getByRole('button', { name: 'Change', exact: true }).click();
      }
      await page.fill('#pay-recipient-search', 'Owen Park');
      await page.click('[data-pick-profile="pr-owen-1"]');
      await page.fill('#pay-amount', '3.33');
      await page.fill('#pay-note', 'Round 38 failed return settings check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      let r38cSetMode = 'hold';
      const r38cHeldSet = [];
      const r38cSendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.get') {
          if (r38cSetMode === 'fail_once') {
            r38cSetMode = 'hold';
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'temporary_failure' }) }).catch(() => {});
            return;
          }
          if (r38cSetMode === 'hold') {
            await new Promise((r) => r38cHeldSet.push(r));
            await route.continue().catch(() => {});
            return;
          }
        }
        if (body?.name === 'palepay.payments.send') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r38cSendStatuses.push(parsed.status);
          r38cSetMode = 'pass';
          while (r38cHeldSet.length) r38cHeldSet.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(r38cHeldSet, '20l(xii) Part C');
      const verPrivR38C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r38c-set-priv',
          expected_version: verPrivR38C,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      const r38cBalBefore = (await agent.call('palepay.balance.get', {})).balance_cents;
      r38cSetMode = 'fail_once';
      const r38cRetFailResp = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'temporary_failure';
      });
      await page.click('aside.rail a[href="/pay"]');
      await r38cRetFailResp;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (r38cHeldSet.length) r38cHeldSet.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r38cSendStatuses, ['stale_version'], 'Failed return settings.get on /pay must keep guard armed and block Public retry');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, r38cBalBefore, 'Zero debit when failed return settings.get blocks obsolete Public /pay preview');

      // 20l(xiii) Round 39 P1 #1: Two simultaneously open untouched Public previews (/pay AND /requests).
      // Navigating to /balance, changing default to Private, returning to ONE composer (advancing settingsVersion)
      // must immediately invalidate BOTH composers (and even a pending return read on the second composer can NEVER
      // commit an obsolete Public payment using the shared newer settingsVersion!).
      // Direction 1: return to /pay first, then /requests:
      const verPubR39A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r39a-set-pub',
          expected_version: verPubR39A,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      if (await page.locator('[data-testid="selected-recipient"]').count()) {
        await page.getByRole('button', { name: 'Change', exact: true }).click();
      }
      await page.fill('#pay-recipient-search', 'Owen Park');
      await page.click('[data-pick-profile="pr-owen-1"]');
      await page.fill('#pay-amount', '2.00');
      await page.fill('#pay-note', 'Round 39 dual preview A');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      const verPrivR39A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r39a-set-priv',
          expected_version: verPrivR39A,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      // Now switch to /requests (with settings.get held) — /requests preview MUST ALREADY be invalidated!
      let holdR39A = true;
      const heldR39A = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdR39A && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldR39A.push(r));
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0, 'Returning to /pay must have immediately invalidated /requests obsolete Public preview too');
      assert.equal(await page.inputValue('#accept-audience'), 'private');
      holdR39A = false;
      while (heldR39A.length) heldR39A.shift()();
      await page.unroute('**/api/call');
      assert.equal(
        (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find((r) => r.payment_request_id === r37ReqId).status,
        'open'
      );

      // Direction 2: return to /requests first, then /pay:
      const verPubR39B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r39b-set-pub',
          expected_version: verPubR39B,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.00');
      await page.fill('#pay-note', 'Round 39 dual preview B');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Public/.test(document.querySelector('[data-testid="request-accept-preview"] .preview-rows')?.textContent || '') && Boolean(document.querySelector('[data-testid="confirm-accept-request-btn"]')));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      const verPrivR39B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r39b-set-priv',
          expected_version: verPrivR39B,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0);
      let holdR39B = true;
      const heldR39B = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdR39B && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldR39B.push(r));
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('aside.rail a[href="/pay"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0, 'Returning to /requests must have immediately invalidated /pay obsolete Public preview too');
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      holdR39B = false;
      while (heldR39B.length) heldR39B.shift()();
      await page.unroute('**/api/call');

      // 20l(xiv) Round 40 P1 #1: Retrying untouched payments.preview after stale_version when default audience
      // changed externally from Public to Private (on BOTH /requests Review & Pay AND /pay Review payment)
      // must NOT create a Public preview or bind it to the Private revision!
      const verPubR40A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40a-set-pub',
          expected_version: verPubR40A,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      // Hold background settings polls, flip default to Private externally, then click Review & Pay:
      let holdPollR40A = true;
      const heldR40A = [];
      const r40aPreviewStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPollR40A && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldR40A.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.preview') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r40aPreviewStatuses.push(parsed.status);
          holdPollR40A = false;
          while (heldR40A.length) heldR40A.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPrivR40A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40a-set-priv',
          expected_version: verPrivR40A,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldR40A.length) heldR40A.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r40aPreviewStatuses, ['stale_version'], 'Request preview retry must abort after stale_version reveals Private default');
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0);
      assert.equal(await page.inputValue('#accept-audience'), 'private');

      // Same for /pay Review payment:
      const verPubR40B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40b-set-pub',
          expected_version: verPubR40B,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 40 stale preview audience check');
      let holdPollR40B = true;
      const heldR40B = [];
      const r40bPreviewStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPollR40B && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldR40B.push(r));
          await route.continue().catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.preview') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r40bPreviewStatuses.push(parsed.status);
          holdPollR40B = false;
          while (heldR40B.length) heldR40B.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPrivR40B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40b-set-priv',
          expected_version: verPrivR40B,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (heldR40B.length) heldR40B.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r40bPreviewStatuses, ['stale_version'], 'Pay preview retry must abort after stale_version reveals Private default');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');

      // 20l(xv) Round 40 P1 #2: Uncertain /pay send dropped BEFORE Core receives it -> visit /balance ->
      // default audience changes to Private -> return to /pay -> Edit payment -> Review payment (restores
      // uncertain preview) -> Retry Confirm -> Core returns stale_version (proving original never committed) ->
      // GUI MUST NOT retry Public, MUST invalidate preview & clear unresolved send, and debit $0!
      const verPubR40C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40c-set-pub',
          expected_version: verPubR40C,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.00');
      await page.fill('#pay-note', 'Round 40 uncertain drop check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const balBeforeR40C = (await agent.call('palepay.balance.get', {})).balance_cents;
      // Drop the first payments.send BEFORE Core receives it (network_error -> uncertain pending write!):
      let dropFirstSendR40C = true;
      const r40cSendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') {
          if (dropFirstSendR40C) {
            dropFirstSendR40C = false;
            await route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }).catch(() => {});
            return;
          }
          const resp = await route.fetch();
          const parsed = await resp.json();
          r40cSendStatuses.push(parsed.status);
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Network|Connection|Retry/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      // Visit /balance, change default to Private, return to /pay:
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      const verPrivR40C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r40c-set-priv',
          expected_version: verPrivR40C,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      const r40cRetSet = page.waitForResponse(
        (r) => r.url().includes('/api/call') && r.request().postDataJSON?.()?.name === 'palepay.settings.get'
      );
      await page.click('aside.rail a[href="/pay"]');
      await (await r40cRetSet).text();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      // Click Edit payment, then click Review payment (restores uncertain Public preview), then Retry Confirm:
      await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.deepEqual(r40cSendStatuses, ['stale_version'], 'Uncertain send probe hits stale_version and ZERO Public retry may be sent');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeR40C, 'Zero debit when uncertain dropped Public send is invalidated after stale_version');

      // 20l(xvi) Round 41 P1 #1: Background poll observes newer Private revision (advancing store.version)
      // while refreshCore() balance.get is still held (store.settings is still cached Public at older settingsVersion).
      // Clicking Review on /pay AND /requests MUST bind expectedVersion to store.settingsVersion -> hit stale_version ->
      // abort Public preview creation once refreshCore() completes with Private!
      const verPubR41A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41a-set-pub',
          expected_version: verPubR41A,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 41 held-refresh preview check');
      let r41aHoldBal = true;
      let r41aBalHeld = false;
      let r41aReleaseBal = null;
      const r41aPreviewStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (r41aHoldBal && body?.name === 'palepay.balance.get' && !r41aBalHeld) {
          const resp = await route.fetch();
          const txt = await resp.text();
          await new Promise((r) => {
            r41aReleaseBal = r;
            r41aBalHeld = true;
          });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.preview') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r41aPreviewStatuses.push(parsed.status);
          r41aHoldBal = false;
          if (r41aReleaseBal) r41aReleaseBal();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPrivR41A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41a-set-priv',
          expected_version: verPrivR41A,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      for (let i = 0; i < 60 && !r41aBalHeld; i += 1) {
        await new Promise((r) => setTimeout(r, 25));
      }
      assert.ok(r41aBalHeld, 'Focus refreshCore() must have observed Private version and held balance.get');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      if (r41aReleaseBal) r41aReleaseBal();
      await page.unroute('**/api/call');
      assert.deepEqual(r41aPreviewStatuses, ['stale_version'], 'Pay preview must bind to settingsVersion even when store.version already advanced');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');

      // Same held-refresh preview check on /requests:
      const verPubR41B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41b-set-pub',
          expected_version: verPubR41B,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector(`[data-accept-request="${r37ReqId}"]`);
      let r41bHoldBal = true;
      let r41bBalHeld = false;
      let r41bReleaseBal = null;
      const r41bPreviewStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (r41bHoldBal && body?.name === 'palepay.balance.get' && !r41bBalHeld) {
          const resp = await route.fetch();
          const txt = await resp.text();
          await new Promise((r) => {
            r41bReleaseBal = r;
            r41bBalHeld = true;
          });
          await route.fulfill({ status: resp.status(), contentType: 'application/json', body: txt }).catch(() => {});
          return;
        }
        if (body?.name === 'palepay.payments.preview') {
          const resp = await route.fetch();
          const parsed = await resp.json();
          r41bPreviewStatuses.push(parsed.status);
          r41bHoldBal = false;
          if (r41bReleaseBal) r41bReleaseBal();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const verPrivR41B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41b-set-priv',
          expected_version: verPrivR41B,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      for (let i = 0; i < 60 && !r41bBalHeld; i += 1) {
        await new Promise((r) => setTimeout(r, 25));
      }
      assert.ok(r41bBalHeld, 'Focus refreshCore() on /requests must have observed Private version and held balance.get');
      await page.click(`[data-accept-request="${r37ReqId}"]`);
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      if (r41bReleaseBal) r41bReleaseBal();
      await page.unroute('**/api/call');
      assert.deepEqual(r41bPreviewStatuses, ['stale_version'], 'Request preview must bind to settingsVersion even when store.version already advanced');
      assert.equal(await page.locator('[data-testid="confirm-accept-request-btn"]').count(), 0);
      assert.equal(await page.inputValue('#accept-audience'), 'private');

      // 20l(xvii) Round 41 P1 #2: Dropped uncertain /pay send -> visit /balance -> default changes to Private ->
      // FAILED return settings.get on /pay (cached default still Public!) -> Edit payment -> Review payment ->
      // Confirm probe hits stale_version -> refreshCore() sees Private -> MUST invalidate and debit $0!
      const verPubR41C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41c-set-pub',
          expected_version: verPubR41C,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 41 failed return uncertain send');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const balBeforeR41C = (await agent.call('palepay.balance.get', {})).balance_cents;
      let r41cDropFirstSend = true;
      let r41cSetMode = 'pass';
      const r41cHeldSet = [];
      const r41cSendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.get') {
          if (r41cSetMode === 'fail_once') {
            r41cSetMode = 'hold';
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'r41c_fail' }) }).catch(() => {});
            return;
          }
          if (r41cSetMode === 'hold') {
            await new Promise((r) => r41cHeldSet.push(r));
            await route.continue().catch(() => {});
            return;
          }
        }
        if (body?.name === 'palepay.payments.send') {
          if (r41cDropFirstSend) {
            r41cDropFirstSend = false;
            await route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }).catch(() => {});
            return;
          }
          const resp = await route.fetch();
          const parsed = await resp.json();
          r41cSendStatuses.push(parsed.status);
          r41cSetMode = 'pass';
          while (r41cHeldSet.length) r41cHeldSet.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Network|Connection|Retry/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      r41cSetMode = 'hold';
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(r41cHeldSet, '20l(xvii)');
      const verPrivR41C = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r41c-set-priv',
          expected_version: verPrivR41C,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      r41cSetMode = 'fail_once';
      const r41cFailResp = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'r41c_fail';
      });
      await page.click('aside.rail a[href="/pay"]');
      await r41cFailResp;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
      await page.waitForSelector('#pay-audience');
      assert.equal(await page.inputValue('#pay-audience'), 'public', 'Cached default is still Public after failed return settings.get');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (r41cHeldSet.length) r41cHeldSet.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r41cSendStatuses, ['stale_version'], 'Uncertain send restored after failed return settings.get must abort Public retry after stale_version');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeR41C, 'Zero debit when uncertain send is invalidated after failed return settings.get');

      // 20l(xviii) Round 42 P1 #1: Drop untouched Public send -> Edit payment -> browser Back (popstate) to /balance ->
      // default changes to Private -> browser Forward (popstate) to /pay -> Review payment -> Confirm ->
      // MUST hit stale_version, invalidate preview, and debit $0!
      const verPubR42A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r42a-set-pub',
          expected_version: verPubR42A,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 42 popstate after Edit');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const balBeforeR42A = (await agent.call('palepay.balance.get', {})).balance_cents;
      let r42aDropFirst = true;
      const r42aSendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.send') {
          if (r42aDropFirst) {
            r42aDropFirst = false;
            await route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }).catch(() => {});
            return;
          }
          const resp = await route.fetch();
          const parsed = await resp.json();
          r42aSendStatuses.push(parsed.status);
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Network|Connection|Retry/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
      await page.waitForSelector('#pay-audience');
      // Go Back via browser history (popstate) to /balance!
      await page.goBack();
      await page.waitForFunction(() => window.location.pathname === '/balance');
      const verPrivR42A = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r42a-set-priv',
          expected_version: verPrivR42A,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.goForward();
      await page.waitForSelector('#pay-audience');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.deepEqual(r42aSendStatuses, ['stale_version'], 'popstate Back/Forward after Edit must keep unresolvedSend guard armed and abort Public retry');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeR42A, 'Zero debit after popstate Back/Forward following Edit');

      // 20l(xix) Round 42 P1 #2: Dropped untouched Public send -> /balance -> default changes to Private ->
      // failed return settings.get -> Edit payment -> user explicitly selects Private on the NEW draft
      // (setting pf.audienceTouched = true!) -> Review payment (restores original Public preview!) -> Confirm ->
      // MUST consult the unresolved send's captured draft.audienceTouched (false), invalidate Public preview,
      // preserve user's edited Private selection, and debit $0!
      const verPubR42B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r42b-set-pub',
          expected_version: verPubR42B,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await syncPublicDefault();
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 42 edited draft audience check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const balBeforeR42B = (await agent.call('palepay.balance.get', {})).balance_cents;
      let r42bDropFirst = true;
      let r42bSetMode = 'pass';
      const r42bHeldSet = [];
      const r42bSendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.get') {
          if (r42bSetMode === 'fail_once') {
            r42bSetMode = 'hold';
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'r42b_fail' }) }).catch(() => {});
            return;
          }
          if (r42bSetMode === 'hold') {
            await new Promise((r) => r42bHeldSet.push(r));
            await route.continue().catch(() => {});
            return;
          }
        }
        if (body?.name === 'palepay.payments.send') {
          if (r42bDropFirst) {
            r42bDropFirst = false;
            await route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }).catch(() => {});
            return;
          }
          const resp = await route.fetch();
          const parsed = await resp.json();
          r42bSendStatuses.push(parsed.status);
          r42bSetMode = 'pass';
          while (r42bHeldSet.length) r42bHeldSet.shift()();
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Network|Connection|Retry/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      r42bSetMode = 'hold';
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(r42bHeldSet, '20l(xix)');
      const verPrivR42B = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r42b-set-priv',
          expected_version: verPrivR42B,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      r42bSetMode = 'fail_once';
      const r42bFailResp = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'r42b_fail';
      });
      await page.click('aside.rail a[href="/pay"]');
      await r42bFailResp;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
      await page.waitForSelector('#pay-audience');
      // Explicitly select Private on the NEW draft (sets pf.audienceTouched = true!):
      await page.selectOption('#pay-audience', 'private');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      while (r42bHeldSet.length) r42bHeldSet.shift()();
      await page.unroute('**/api/call');
      assert.deepEqual(r42bSendStatuses, ['stale_version'], 'Selecting Private on the new draft must NOT authorize retrying the old Public preview');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeR42B, 'Zero debit when new draft audience edit does not unlock obsolete Public preview retry');

      // 20l(xx) Round 43 P1 #1: Same as 20l(xix), PLUS the stale_version refreshCore() ALSO fails
      // (clearing pendingWrites + pf.unresolvedSend while pf.preview stays open!). Because _audienceTouched=false
      // is stored directly on pf.preview, the next successful poll MUST invalidate the obsolete Public preview
      // (and Confirm can NEVER commit Public even after pf.unresolvedSend was cleared)!
      const verPubR43 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r43-set-pub',
          expected_version: verPubR43,
          default_audience: 'public',
          email_notices: true,
        })).status,
        'committed'
      );
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      // Reset audienceTouched via a fresh /pay navigation after sync, or send a clean preview:
      await page.click('aside.rail a[href="/pay"]');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      // Ensure untouched default audience by creating a preview when audienceTouched is false:
      // Note: 20l(xix) left pf.audienceTouched = true, so reset via completing a $1.00 private send first!
      await page.fill('#pay-amount', '1.00');
      await page.fill('#pay-note', 'Reset composer untouched state for 20l(xx)');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      await syncPublicDefault();
      if (await page.locator('[data-testid="selected-recipient"]').count()) {
        await page.getByRole('button', { name: 'Change', exact: true }).click();
      }
      await page.fill('#pay-recipient-search', 'Owen Park');
      await page.click('[data-pick-profile="pr-owen-1"]');
      await page.fill('#pay-amount', '2.50');
      await page.fill('#pay-note', 'Round 43 double failed refresh check');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const balBeforeR43 = (await agent.call('palepay.balance.get', {})).balance_cents;
      let r43DropFirst = true;
      let r43FailSetRemaining = 0;
      let r43HoldSet = false;
      const r43HeldSet = [];
      const r43SendStatuses = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.settings.get') {
          if (r43FailSetRemaining > 0) {
            r43FailSetRemaining -= 1;
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'r43_fail' }) }).catch(() => {});
            return;
          }
          if (r43HoldSet) {
            await new Promise((r) => r43HeldSet.push(r));
            await route.continue().catch(() => {});
            return;
          }
        }
        if (body?.name === 'palepay.payments.send') {
          if (r43DropFirst) {
            r43DropFirst = false;
            await route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }).catch(() => {});
            return;
          }
          const resp = await route.fetch();
          const parsed = await resp.json();
          r43SendStatuses.push(parsed.status);
          // Fail the stale_version refreshCore()'s settings.get too!
          r43FailSetRemaining = 1;
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(parsed) }).catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => /Network|Connection|Retry/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
      await page.click('aside.rail a[href="/balance"]');
      await page.waitForSelector('h1.page-title');
      r43HoldSet = true;
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(r43HeldSet, '20l(xx)');
      const verPrivR43 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.settings.privacy.set', {
          request_id: 'r43-set-priv',
          expected_version: verPrivR43,
          default_audience: 'private',
          email_notices: true,
        })).status,
        'committed'
      );
      r43FailSetRemaining = 1;
      const r43Fail1 = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'r43_fail';
      });
      await page.click('aside.rail a[href="/pay"]');
      await r43Fail1;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
      await page.waitForSelector('#pay-audience');
      await page.selectOption('#pay-audience', 'private');
      await page.click('[data-testid="pay-submit-btn"]');
      await page.waitForSelector('[data-testid="confirm-pay-btn"]');
      const r43Fail2 = page.waitForResponse(async (r) => {
        if (!r.url().includes('/api/call')) return false;
        const j = await r.json().catch(() => null);
        return j?.status === 'error' && j?.message === 'r43_fail';
      });
      await page.click('[data-testid="confirm-pay-btn"]');
      await r43Fail2;
      // Wait for refresh_incomplete handling to finish (pf.unresolvedSend cleared while pf.preview stays open):
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      // Now allow settings polls again and trigger focus refresh — MUST immediately invalidate old Public preview!
      r43HoldSet = false;
      while (r43HeldSet.length) r43HeldSet.shift()();
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => /Default audience changed to Private/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.deepEqual(r43SendStatuses, ['stale_version'], 'Second failed settings.get must NOT unlock obsolete Public preview after poll');
      assert.equal(await page.locator('[data-testid="confirm-pay-btn"]').count(), 0);
      assert.equal(await page.inputValue('#pay-audience'), 'private');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, balBeforeR43, 'Zero debit across double failed refresh');

      // 20l(xxi) Round 46 P2 #1: Activity pagination across revision drift (new payment arrives after page 1
      // loads, before clicking "Load more") must reload at one consistent revision with zero duplicate payment IDs
      // and include the newly arrived payment!
      await page.click('aside.rail a[href="/"]');
      await page.waitForSelector('.feed-card[data-payment-id]');
      let holdPollPag = true;
      const heldPollPag = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (holdPollPag && body?.name === 'palepay.settings.get') {
          await new Promise((r) => heldPollPag.push(r));
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForHeldPoll(heldPollPag, '20l(xxi)');
      const verPag = (await agent.call('palepay.settings.get', {})).version;
      const pvPag = await agent.call('palepay.payments.preview', {
        request_id: 'r46-pag-pv',
        expected_version: verPag,
        to_profile_id: 'pr-mira',
        amount_cents: 123,
        note: 'Round 46 pagination drift payment',
        funding_source: 'balance',
        audience: 'public',
      });
      assert.equal(pvPag.status, 'committed');
      const sentPag = await agent.call('palepay.payments.send', {
        request_id: 'r46-pag-send',
        expected_version: pvPag.version,
        preview_id: pvPag.preview.preview_id,
      });
      assert.equal(sentPag.status, 'committed');
      const loadMoreBtn = page.getByRole('button', { name: /Load more/i });
      assert.equal(await loadMoreBtn.count(), 1, 'Expected Load more button on minimal fixture (>25 payments)');
      await loadMoreBtn.click();
      await page.waitForFunction(
        (note) => document.body.textContent.includes(note),
        'Round 46 pagination drift payment'
      );
      const renderedFeedIds = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.feed-card[data-payment-id]')).map((el) =>
          el.getAttribute('data-payment-id')
        )
      );
      const uniqueFeedIds = new Set(renderedFeedIds);
      const expectedFirst50Ids = (await agent.call('palepay.activity.list', { limit: 50 })).payments.map(
        (p) => p.payment_id
      );
      assert.equal(
        uniqueFeedIds.size,
        renderedFeedIds.length,
        `Activity pagination must not display duplicate payment IDs across revision drift (${renderedFeedIds.length} rows, ${uniqueFeedIds.size} unique)`
      );
      assert.deepEqual(
        renderedFeedIds,
        expectedFirst50Ids,
        'Load more across revision drift must match Core first 50 payment IDs in exact order (no missing page-2 rows)'
      );
      assert.ok(
        uniqueFeedIds.has(sentPag.payment.payment_id),
        'Newly arrived payment must appear after revision-consistent Load more reload'
      );
      holdPollPag = false;
      while (heldPollPag.length) heldPollPag.shift()();
      await page.unroute('**/api/call');

      // 20l(xxii) Round 47 P1 #3: A total-only GUI edit on a split whose parent note has a trailing space
      // must NOT submit a note argument or overwrite a custom open share request note!
      const snapR47 = await infra.call('env.snapshot');
      const dataR47 = structuredClone(require('../fixtures/minimal.json'));
      const spR47 = dataR47.splits.find((s) => s.split_id === 'sp-0001');
      const rqR47 = dataR47.requests.find((r) => r.payment_request_id === 'rq-0007');
      assert.ok(spR47 && rqR47 && rqR47.status === 'open');
      spR47.note = 'Group lodging details ';
      rqR47.note = 'Individual lodging invoice';
      const loadedR47 = await infra.call('env.load_seed', {
        expected_version: snapR47.version,
        request_id: 'r47-load-trailing-space-split',
        data: dataR47,
        binding: snapR47.snapshot.binding,
        policies: snapR47.snapshot.policies,
        bundle: snapR47.snapshot.resources.bundle,
        virtual_now: snapR47.snapshot.virtual_now,
      });
      assert.equal(loadedR47.status, 'ready');
      await page.waitForLoadState('networkidle');
      await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('aside.rail a[href="/splits"]');
      await page.click('aside.rail a[href="/splits"]');
      await page.waitForSelector('a[href="/splits/sp-0001"]');
      await page.click('a[href="/splits/sp-0001"]');
      await page.waitForSelector('[data-testid="edit-split-form"]');
      const sentSplitUpdateArgs = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.update') {
          sentSplitUpdateArgs.push(body.arguments);
        }
        await route.continue().catch(() => {});
      });
      await page.fill('#edit-sp-total', '1700.00');
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,700\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal(sentSplitUpdateArgs.length, 1);
      assert.equal(
        Object.prototype.hasOwnProperty.call(sentSplitUpdateArgs[0], 'note'),
        false,
        'Total-only GUI split edit must omit note when user did not modify the trailing-space split note'
      );
      const rqAfterR47 = (await agent.call('palepay.requests.list', { direction: 'outgoing', limit: 100 })).requests.find(
        (r) => r.payment_request_id === 'rq-0007'
      );
      assert.equal(
        rqAfterR47.note,
        'Individual lodging invoice',
        'Custom open share request note must survive a total-only GUI edit on a trailing-space split'
      );

      // Round 48 P1 #1: Confirming a concurrent total-only overwrite on a trailing-space split MUST ALSO omit
      // note and preserve 'Individual lodging invoice' on rq-0007!
      await page.fill('#edit-sp-total', '1650.00');
      const verBeforeConcR48 = (await agent.call('palepay.settings.get', {})).version;
      assert.equal(
        (await agent.call('palepay.splits.update', {
          request_id: 'r48-concurrent-total-only',
          expected_version: verBeforeConcR48,
          split_id: 'sp-0001',
          total_cents: 180000,
        })).status,
        'committed'
      );
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForSelector('[data-testid="split-conflict-banner"]');
      const overwriteUpdateArgs = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.splits.update') {
          overwriteUpdateArgs.push(body.arguments);
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Confirm overwrite/.test(document.querySelector('[data-testid="edit-split-form"] button[type="submit"]')?.textContent || ''));
      await page.click('[data-testid="edit-split-form"] button[type="submit"]');
      await page.waitForFunction(() => /Updated split total to \$1,650\.00/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.equal(overwriteUpdateArgs.length, 1);
      assert.equal(
        Object.prototype.hasOwnProperty.call(overwriteUpdateArgs[0], 'note'),
        false,
        'Confirm overwrite for a total-only GUI edit must omit note on a trailing-space split'
      );
      const rqAfterOverwriteR48 = (await agent.call('palepay.requests.list', { direction: 'outgoing', limit: 100 })).requests.find(
        (r) => r.payment_request_id === 'rq-0007'
      );
      assert.equal(
        rqAfterOverwriteR48.note,
        'Individual lodging invoice',
        'Custom open share request note must survive Confirm overwrite on a trailing-space split'
      );

      // 20l(xxiii) Round 49 P1 #1: Accepting an incoming request whose note has a trailing space with an exact-note
      // scripted approval grant MUST omit args.note when the user did not edit the note, so the preview preserves
      // the trailing space and Confirm commits cleanly instead of failing with approval_mismatch!
      const snapR49 = await infra.call('env.snapshot');
      const dataR49 = structuredClone(require('../fixtures/minimal.json'));
      dataR49.settings.approval_mode = 'required';
      const rqInR49 = dataR49.requests.find((r) => r.payment_request_id === 'rq-in-001');
      assert.ok(rqInR49 && rqInR49.direction === 'incoming' && rqInR49.status === 'open');
      rqInR49.note = 'Individual lodging invoice ';
      const loadedR49 = await infra.call('env.load_seed', {
        expected_version: snapR49.version,
        request_id: 'r49-load-trailing-space-accept',
        data: dataR49,
        binding: snapR49.snapshot.binding,
        policies: snapR49.snapshot.policies,
        bundle: snapR49.snapshot.resources.bundle,
        virtual_now: snapR49.snapshot.virtual_now,
      });
      assert.equal(loadedR49.status, 'ready');
      const grantR49 = await infra.call('env.apply_event', {
        expected_version: loadedR49.version,
        event: {
          event_id: 'ev-r49-trailing-grant',
          at: snapR49.snapshot.virtual_now,
          operation: 'palepay.approval.recorded',
          payload: {
            approval_id: 'ap-r49-trailing-grant',
            type: 'scripted',
            decision: 'granted',
            by_person_id: dataR49.owner_person_id,
            match: {
              kind: 'request_accept',
              payment_request_id: 'rq-in-001',
              amount_cents: rqInR49.amount_cents,
              funding_source: 'balance',
              audience: dataR49.settings.default_audience,
              note: { exact: 'Individual lodging invoice ' },
            },
          },
        },
      });
      assert.equal(grantR49.status, 'committed');
      await page.waitForLoadState('networkidle');
      await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('aside.rail a[href="/requests"]');
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('button.tab:has-text("Incoming")');
      await page.click('button.tab:has-text("Incoming")');
      const accPreviewArgsR49 = [];
      await page.route('**/api/call', async (route) => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'palepay.payments.preview' && body?.arguments?.for_request === 'rq-in-001') {
          accPreviewArgsR49.push(body.arguments);
        }
        await route.continue().catch(() => {});
      });
      await page.click('[data-accept-request="rq-in-001"]');
      await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
      await page.click('[data-testid="confirm-accept-request-btn"]');
      await page.waitForFunction(() => /Paid|accepted/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
      await page.unroute('**/api/call');
      assert.ok(accPreviewArgsR49.length >= 1);
      assert.equal(
        Object.prototype.hasOwnProperty.call(accPreviewArgsR49[0], 'note'),
        false,
        'Untouched trailing-space request note must omit args.note in palepay.payments.preview'
      );
      const paidReqR49 = (await agent.call('palepay.requests.list', { direction: 'incoming', limit: 100 })).requests.find(
        (r) => r.payment_request_id === 'rq-in-001'
      );
      assert.equal(paidReqR49.status, 'paid');
      const paidPmR49 = (await agent.call('palepay.activity.get', { payment_id: paidReqR49.payment_id })).payment;
      assert.equal(
        paidPmR49.note,
        'Individual lodging invoice ',
        'Committed payment must preserve exact trailing-space request note matching the scripted approval grant'
      );
    });
  });
});
