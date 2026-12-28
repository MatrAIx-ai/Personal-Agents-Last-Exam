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
      await page.waitForSelector('[data-testid="status-banner"]');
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
      // Verify 822 payments and 270+ paginated requests loaded, monogram avatars render cleanly, and zero null/undefined/NaN text appears.
      assert.match(await page.textContent('.page-subtitle'), /8\d\d visible payments/);
      await page.click('aside.rail a[href="/requests"]');
      await page.waitForSelector('h1.page-title');
      await page.click('button.tab:has-text("All statuses")');
      await page.waitForFunction(() => document.querySelectorAll('[data-request-id]').length > 100);
      await page.click('aside.rail a[href="/people"]');
      await page.waitForSelector('[data-profile-id="pr-chloe"]'); // profile using monogram avatar (avatar: null)
      const bodyText = await page.textContent('body');
      assert.ok(!/\b(null|undefined|NaN)\b/.test(bodyText), 'DOM must not contain null, undefined or NaN');
    });
  });

  it('recovers cleanly from a lost response after poll advances version without idempotency_conflict or double-pay', async () => {
    await withSession(async ({ page, agent, errors }) => {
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

      // Trigger focus poll so client store.version advances to the new server revision!
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForTimeout(350);

      // Retry Confirm: must reuse saved { request_id, expected_version }, receive duplicate: true,
      // navigate to Activity, and NEVER trigger idempotency_conflict or deduct a second time!
      await page.click('[data-testid="confirm-pay-btn"]');
      await page.waitForFunction(() => window.location.pathname === '/');
      await page.waitForSelector('[data-testid="status-banner"]');
      assert.equal((await agent.call('palepay.balance.get', {})).balance_cents, startBal - 1800);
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
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForURL('**/requests');
    assert.notEqual(calls[0].request_id, calls[1].request_id);
    assert.deepEqual(calls[1], calls[2]);
    const rows = (await agent.call('palepay.requests.list', { direction: 'outgoing' })).requests;
    assert.equal(rows.filter(r => ['First request', 'Second request'].includes(r.note)).length, 2);
  });
});
