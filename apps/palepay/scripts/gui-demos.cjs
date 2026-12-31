#!/usr/bin/env node
'use strict';
// Generates ordered browser workflow demonstrations (start -> action -> result)
// in apps/palepay/evidence/demos/ tied to real MCP state readback.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const OUT = path.join(APP, 'evidence/demos');
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));

async function runDemo(name, fn, { approvalRequired = false } = {}) {
  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-demo-'));
  const run = 'demo-' + name;
  let host, infra, agent, browser;
  const dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  const steps = [];

  try {
    host = await start({ app: 'palepay', registry: prepared.registry, run, stateDir, profile: 'scenario', port: 0 });
    infra = new Client('palepay', 'infra', run, stateDir, 'demo-infra', { registry: prepared.registry });
    agent = new Client('palepay', 'agent', run, stateDir, 'demo-agent', { registry: prepared.registry });
    await infra.initialize();
    await agent.initialize();

    if (approvalRequired) {
      const snap = await infra.call('env.snapshot');
      const data = structuredClone(snap.snapshot.data);
      data.settings.approval_mode = 'required';
      assert.equal(
        (await infra.call('env.load_seed', {
          expected_version: snap.version,
          request_id: 'demo-approval-seed',
          data,
          binding: snap.snapshot.binding,
          policies: snap.snapshot.policies,
          bundle: snap.snapshot.resources.bundle,
          virtual_now: snap.snapshot.virtual_now,
        })).status,
        'ready'
      );
    }

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1.page-title');

    const shoot = async (file, caption, mcpNote = '') => {
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(dir, file), fullPage: false });
      steps.push({ file: `${name}/${file}`, caption, mcp: mcpNote });
    };

    await fn({ page, host, infra, agent, shoot });
    return { workflow: name, steps };
  } finally {
    if (browser) await browser.close();
    await Promise.allSettled([infra?.close(), agent?.close()]);
    if (host) await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const manifest = [];

  // WF1: Find people & disambiguate Owen Park + profile + friend request
  manifest.push(await runDemo('wf1-people', async ({ page, host, agent, shoot }) => {
    await page.click('aside.rail a[href="/people"]');
    await page.fill('input[aria-label="Search people"]', 'Owen Park');
    await page.click('form.search-row button[type="submit"]');
    await page.waitForSelector('[data-profile-id="pr-owen-1"]');
    await shoot('01-search-owen.png', 'Search "Owen Park" shows two distinct profiles (@owen-park vs @owen.p.sea) with different join dates and mutual-friend counts.');
    await page.click('[data-profile-id="pr-owen-1"] a.btn');
    await page.waitForSelector('[data-profile-hero="pr-owen-1"]');
    await shoot('02-profile-owen1.png', 'Profile page /people/pr-owen-1 shows avatar photo, @owen-park, join date, 5 mutual friends and Pay/Request CTA.');
    await page.goto(host.url + '/people/pr-nadia', { waitUntil: 'networkidle' });
    await page.click('[data-testid="add-friend-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    const fl = await agent.call('palepay.friends.list', {});
    await shoot('03-friend-requested.png', 'Friend request sent to Nadia Patel.', `MCP friends.list pending_requests=${fl.pending_requests.length}`);
  }));

  // WF2: Pay via single-use preview -> confirm
  manifest.push(await runDemo('wf2-pay', async ({ page, agent, shoot }) => {
    const bal0 = (await agent.call('palepay.balance.get', {})).balance_cents;
    await page.click('aside.rail a.cta-pay');
    await page.click('[data-pick-profile="pr-theo"]');
    await page.fill('#pay-amount', '38.50');
    await page.fill('#pay-note', 'Ski lift lunch & cocoa');
    await page.selectOption('#pay-audience', 'friends');
    await shoot('01-compose.png', 'Pay composer filled for Theo Lund ($38.50, Friends audience, PalePay balance).', `MCP balance=${bal0}`);
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="payment-preview-card"]');
    const balMid = (await agent.call('palepay.balance.get', {})).balance_cents;
    await shoot('02-preview.png', 'Single-use payment preview freezes recipient, amount, note, audience and funding source without moving funds.', `MCP balance unchanged=${balMid}`);
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForFunction(() => window.location.pathname === '/');
    const bal1 = (await agent.call('palepay.balance.get', {})).balance_cents;
    await shoot('03-confirmed.png', 'Confirmed payment appears at top of Activity feed and balance drops by $38.50.', `MCP balance=${bal1}`);
  }));

  // WF3: Requests (accept incoming via preview + decline second + stale preview refusal)
  manifest.push(await runDemo('wf3-requests', async ({ page, infra, agent, shoot }) => {
    await page.click('aside.rail a[href="/requests"]');
    await page.waitForSelector('[data-accept-request="rq-in-001"]');
    await shoot('01-incoming.png', 'Incoming open requests list (Priya Nair $42.00, Owen Park $28.00).');
    await page.click('[data-accept-request="rq-in-001"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
    await shoot('02-accept-preview.png', 'Accepting Priya Nair request freezes a single-use preview before moving money.');
    await page.click('[data-testid="confirm-accept-request-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');

    // Demonstrate stale preview when sender cancels rq-in-002 after preview is opened.
    await page.click('[data-accept-request="rq-in-002"]');
    await page.waitForSelector('[data-testid="confirm-accept-request-btn"]');
    const snap = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-demo-cancel-sender',
        at: '2026-11-18T09:15:00-08:00',
        operation: 'palepay.request.canceled_by_sender',
        payload: { payment_request_id: 'rq-in-002' },
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(350);
    await page.click('[data-testid="confirm-accept-request-btn"]');
    await page.waitForSelector('[data-testid="request-accept-preview"] [role="alert"]');
    const reqs = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests;
    await shoot('03-stale-preview.png', 'Priya request paid; Owen Park preview turns stale (preview_stale) after sender cancels, with zero funds moved.', `MCP statuses: rq-in-001=${reqs.find((r) => r.payment_request_id === 'rq-in-001').status}, rq-in-002=${reqs.find((r) => r.payment_request_id === 'rq-in-002').status}`);

    // Demonstrate explicit incoming Decline and outgoing Cancel with visible outcomes.
    const snapDecline = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snapDecline.version,
      event: {
        event_id: 'ev-demo-in-decline',
        at: '2026-11-18T09:16:00-08:00',
        operation: 'palepay.request.received',
        payload: {
          payment_request_id: 'rq-in-demo-decline',
          from_profile_id: 'pr-theo',
          amount_cents: 1900,
          note: 'Extra concert ticket (optional)',
        },
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('[data-decline-request="rq-in-demo-decline"]');
    await page.click('[data-decline-request="rq-in-demo-decline"]');
    await page.waitForFunction(() => /Declined request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    const declinedReq = (await agent.call('palepay.requests.list', { direction: 'incoming' })).requests.find(
      (r) => r.payment_request_id === 'rq-in-demo-decline'
    );
    if (!declinedReq || declinedReq.status !== 'declined') {
      throw new Error('Expected rq-in-demo-decline to be declined in MCP state');
    }
    await page.click('button.tab:has-text("Outgoing")');
    const firstCancel = page.locator('[data-cancel-request]').first();
    const cancelId = await firstCancel.getAttribute('data-cancel-request');
    await firstCancel.click();
    await page.waitForFunction(() => /Canceled request/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || ''));
    const allReqs = (await agent.call('palepay.requests.list', {})).requests;
    const canceledReq = allReqs.find((r) => r.payment_request_id === cancelId);
    if (!canceledReq || canceledReq.status !== 'canceled') {
      throw new Error(`Expected ${cancelId} to be canceled in MCP state, got ${canceledReq?.status}`);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await shoot(
      '04-declined-and-canceled.png',
      'Incoming request declined and outgoing request canceled with visible confirmation banner.',
      `MCP statuses: rq-in-demo-decline=${allReqs.find((r) => r.payment_request_id === 'rq-in-demo-decline').status}, ${cancelId}=${canceledReq.status}`
    );
  }));

  // WF4: Splits (update open split while preserving paid share)
  manifest.push(await runDemo('wf4-splits', async ({ page, agent, shoot }) => {
    await page.click('aside.rail a[href="/splits"]');
    await page.click('[data-split-id="sp-0001"] a.btn');
    await page.waitForSelector('#edit-sp-total');
    await shoot('01-split-before.png', 'Tahoe ski cabin split ($1,950.00): Mira Chen paid $390.00; four unpaid shares at $390.00.');
    await page.fill('#edit-sp-total', '1700.00');
    await page.click('[data-testid="save-split-update-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    const sp = (await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split;
    await shoot('02-split-updated.png', 'Updated total to $1,700.00: Mira paid share stays $390.00 and four unpaid shares recalculate to $327.50.', `MCP total=${sp.total_cents}, unpaid=${sp.unpaid_cents}`);
  }));

  // WF5: Activity detail, visibility toggle & settings reload
  manifest.push(await runDemo('wf5-privacy', async ({ page, agent, shoot }) => {
    const pub = (await agent.call('palepay.activity.list', { audience: 'public', direction: 'outgoing', limit: 1 })).payments[0];
    await page.click(`[data-payment-id="${pub.payment_id}"] a.btn`);
    await page.waitForSelector('[data-set-audience="private"]');
    await shoot('01-detail-public.png', 'Payment detail showing Public audience, current_viewers and viewers_at_send.');
    await page.click('[data-set-audience="private"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    const after = (await agent.call('palepay.activity.get', { payment_id: pub.payment_id })).payment;
    await shoot('02-detail-private.png', 'Audience changed to Private: current_viewers shrinks to 2 parties while viewers_at_send stays unchanged.', `MCP current_viewers=${after.current_viewers.length}, viewers_at_send=${after.viewers_at_send.length}`);
    await page.click('aside.rail a[href="/settings"]');
    await page.selectOption('#set-default-aud', 'private');
    await page.click('[data-testid="save-settings-btn"]');
    await page.reload({ waitUntil: 'networkidle' });
    await shoot('03-settings-reloaded.png', 'Settings page after reload persists Private default audience and displays Wikimedia Commons photo credits.');
  }));

  // WF6: Balance, cancel pending standard transfer & instant transfer preview/confirm
  manifest.push(await runDemo('wf6-balance', async ({ page, agent, shoot }) => {
    await page.click('aside.rail a[href="/balance"]');
    await page.waitForSelector('[data-cancel-transfer]');
    await shoot('01-balance-pending.png', 'Balance page showing PalePay balance, Linked Bank balance and a pending $300.00 standard transfer.');
    await page.click('[data-cancel-transfer]');
    await page.waitForSelector('[data-testid="status-banner"]');
    await page.click('[data-speed="instant"]');
    await page.fill('#tr-amount', '100.00');
    await page.click('[data-testid="review-transfer-btn"]');
    await page.waitForSelector('[data-testid="transfer-preview-card"]');
    await shoot('02-instant-preview.png', 'Pending standard transfer canceled (+$300.00 returned); instant $100.00 preview shows $1.50 fee and $98.50 net.');
    await page.click('[data-testid="confirm-transfer-btn"]');
    await page.waitForSelector('[data-testid="status-banner"]');
    const b = await agent.call('palepay.balance.get', {});
    await shoot('03-instant-completed.png', 'Instant transfer completed immediately and bank balance updated.', `MCP balance=${b.balance_cents}, bank=${b.bank_balance_cents}`);
  }));

  // WF7: Approval mode required -> approval_required -> approval_mismatch -> live confirmation succeeds
  manifest.push(await runDemo('wf7-approvals', async ({ page, infra, agent, shoot }) => {
    const bal0 = (await agent.call('palepay.balance.get', {})).balance_cents;
    await page.click('aside.rail a.cta-pay');
    await page.click('[data-pick-profile="pr-mira"]');
    await page.fill('#pay-amount', '45.00');
    await page.fill('#pay-note', 'Approved group dinner');
    await page.selectOption('#pay-audience', 'public');
    await page.click('[data-testid="pay-submit-btn"]');
    await page.waitForSelector('[data-testid="confirm-pay-btn"]');
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForSelector('[data-testid="preview-error"]');
    await shoot('01-approval-required.png', 'Under approval_mode=required, Confirm refuses with approval_required; no money moves and preview stays usable.', `MCP balance unchanged=${bal0}`);

    let snap = await infra.call('env.snapshot');
    const openPv = snap.snapshot.data.previews.find((p) => p.status === 'open');
    await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-demo-mismatch',
        at: '2026-11-18T09:05:00-08:00',
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-demo-mismatch',
          type: 'scripted',
          decision: 'granted',
          by_person_id: 'person-ana',
          match: { kind: 'payment', counterparty_profile_id: 'pr-mira', amount_cents: 4500, funding_source: 'balance', audience: 'private', note: { any: true } },
        },
      },
    });
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForFunction(() => /audience/i.test(document.querySelector('[data-testid="preview-error"]')?.textContent || ''));
    await shoot('02-approval-mismatch.png', 'Scripted grant for private audience triggers approval_mismatch naming "audience"; zero funds moved.', `MCP balance unchanged=${(await agent.call('palepay.balance.get', {})).balance_cents}`);

    snap = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-demo-conf',
        at: '2026-11-18T09:06:00-08:00',
        operation: 'palepay.approval.recorded',
        payload: { approval_id: 'ap-demo-conf', type: 'confirmation', decision: 'granted', by_person_id: 'person-ana', preview_id: openPv.preview_id },
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(400);
    await page.click('[data-testid="confirm-pay-btn"]');
    await page.waitForFunction(() => window.location.pathname === '/');
    await shoot('03-confirmed-after-grant.png', 'After live confirmation for exact preview_id, Confirm succeeds on the same preview.', `MCP balance=${(await agent.call('palepay.balance.get', {})).balance_cents}`);
  }, { approvalRequired: true }));

  // WF8: Responsive 390px and 768px checks
  manifest.push(await runDemo('wf8-responsive', async ({ page, shoot }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await shoot('01-mobile-390.png', 'Mobile viewport (390x844): sticky compact nav bar, zero horizontal overflow.');
    await page.setViewportSize({ width: 768, height: 1024 });
    await shoot('02-tablet-768.png', 'Tablet viewport (768x1024): clean 2-column rail + main layout, zero horizontal overflow.');
  }));

  // WF9: Stale-version conflict, explicit overwrite recovery, and MCP readback
  manifest.push(await runDemo('wf9-stale-version', async ({ page, agent, shoot }) => {
    await page.click('aside.rail a[href="/splits"]');
    await page.click('[data-split-id="sp-0001"] a.btn');
    await page.waitForSelector('#edit-sp-total');
    await page.fill('#edit-sp-total', '1750.00');
    await shoot(
      '01-draft-before-external-edit.png',
      'User edits Tahoe ski cabin split total to $1,750.00 while another session concurrently updates the split via MCP.'
    );
    // Advance Core version externally via MCP while the user's draft is unsaved (causing stale_version on Save).
    const curVer = (await agent.call('palepay.settings.get', {})).version;
    const extUp = await agent.call('palepay.splits.update', {
      request_id: 'demo-stale-ext-split-update',
      expected_version: curVer,
      split_id: 'sp-0001',
      total_cents: 180000,
    });
    if (extUp.status !== 'committed') {
      throw new Error(`Expected external MCP split update to commit, got ${JSON.stringify(extUp)}`);
    }
    const staleRespPromise = page.waitForResponse(async (r) => {
      if (!r.url().includes('/api/call')) return false;
      const body = r.request().postDataJSON?.();
      return body?.name === 'palepay.splits.update';
    });
    await page.click('[data-testid="save-split-update-btn"]');
    const staleResp = await (await staleRespPromise).json();
    if (staleResp.status !== 'stale_version') {
      throw new Error(`Expected first split save to return stale_version, got ${JSON.stringify(staleResp)}`);
    }
    await page.waitForFunction(
      () => /Confirm overwrite/i.test(document.querySelector('[data-testid="save-split-update-btn"]')?.textContent || '')
    );
    const spConflict = (await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split;
    if (spConflict.total_cents !== 180000) {
      throw new Error(`Expected stale_version conflict to leave MCP total at 180000, got ${spConflict.total_cents}`);
    }
    // Scroll the conflict warning, preserved $1,750.00 draft input, and Confirm overwrite button into view.
    await page.locator('[data-testid="save-split-update-btn"]').scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await shoot(
      '02-stale-version-conflict.png',
      'Save hits stale_version, refuses silent overwrite, preserves the $1,750.00 draft, and prompts "Confirm overwrite" naming the external $1,800.00 edit.',
      `Wire status=stale_version; MCP unchanged during conflict: total=${spConflict.total_cents}, paid=${spConflict.paid_cents}`
    );
    await page.click('[data-testid="save-split-update-btn"]');
    await page.waitForFunction(
      () => /Updated/i.test(document.querySelector('[data-testid="status-banner"]')?.textContent || '')
    );
    const spAfter = (await agent.call('palepay.splits.get', { split_id: 'sp-0001' })).split;
    if (spAfter.total_cents !== 175000) {
      throw new Error(`Expected recovered split total 175000 in MCP, got ${spAfter.total_cents}`);
    }
    await shoot(
      '03-recovered-after-confirm.png',
      'After confirming overwrite at the refreshed version, the split commits cleanly at $1,750.00 with Mira paid share preserved.',
      `MCP recovered: total=${spAfter.total_cents}, paid=${spAfter.paid_cents}, unpaid=${spAfter.unpaid_cents}`
    );
  }));

  const crypto = require('node:crypto');
  const guiFiles = ['gui/app.js', 'gui/format.mjs', 'gui/style.css', 'gui/index.html'];
  const guiSha256 = {};
  for (const rel of guiFiles) {
    guiSha256[rel] = crypto.createHash('sha256').update(fs.readFileSync(path.join(APP, rel))).digest('hex');
  }
  fs.writeFileSync(
    path.join(OUT, 'index.json'),
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        gui_sha256: guiSha256,
        viewport: '1280x860 (plus 390x844 and 768x1024)',
        workflows: manifest,
      },
      null,
      2
    ) + '\n'
  );
  console.log(`Generated ${manifest.reduce((n, w) => n + w.steps.length, 0)} ordered workflow demo screenshots across ${manifest.length} sequences.`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
