#!/usr/bin/env node
'use strict';
// Real-browser Playwright verification suite for Cornerpost GUI on runtime/web/server.cjs.
// Covers all 5 workflows, MCP shared-state parity, reload/back/forward/direct routes,
// live MCP & event updates, stale_version recovery, forbidden management call denial,
// zero console errors, zero browser storage, and 390/768/1280 px responsive layout checks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const REGISTRY = path.join(REPO, 'apps/cornerpost.registry.json');
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));

// Wait for a banner whose text matches `pattern`. A bare `[data-testid="cp-banner"]` wait can match the
// banner left over from the previous action and let the next click race an in-flight write (stale_version).
async function waitForBanner(page, pattern) {
  await page.waitForFunction(
    ({ source, flags }) => {
      const el = document.querySelector('[data-testid="cp-banner"]');
      return Boolean(el) && new RegExp(source, flags).test(el.textContent || '');
    },
    { source: pattern.source, flags: pattern.flags }
  );
}

async function withSession(fn) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-browser-'));
  const runId = 'cp-browser-test';
  const host = await start({ app: 'cornerpost', registry: REGISTRY, run: runId, stateDir, profile: 'sandbox', port: 0 });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  let ignoreExpected403 = false;
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (ignoreExpected403 && txt.includes('403 (Forbidden)')) return;
      consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  // Accept in-app delete confirmations (window.confirm) during automated workflows
  page.on('dialog', (d) => d.accept());
  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText || '';
    // Ignore aborted in-flight background polls triggered by intentional page.reload() / navigation
    if (errText === 'net::ERR_ABORTED' && req.url().endsWith('/api/call')) return;
    failedRequests.push(req.url() + ' ' + errText);
  });

  page.on('response', response => {
    if (response.status() >= 400 && !response.url().endsWith('/api/call')) {
      failedRequests.push(response.status() + ' ' + response.url());
    }
  });
  const infra = new Client('cornerpost', 'infra', runId, stateDir, 'cp-browser-infra', { registry: REGISTRY });
  const agent = new Client('cornerpost', 'agent', runId, stateDir, 'cp-browser-agent', { registry: REGISTRY });
  await infra.initialize();
  await agent.initialize();

  try {
    await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-hero');
    await fn({ host, page, context, infra, agent, setIgnoreExpected403: (v) => { ignoreExpected403 = v; }, consoleErrors, pageErrors, failedRequests });
    assert.deepEqual(pageErrors, [], 'Unexpected uncaught page errors: ' + pageErrors.join('; '));
    assert.deepEqual(consoleErrors, [], 'Unexpected console errors: ' + consoleErrors.join('; '));
    assert.deepEqual(failedRequests, [], 'Unexpected failed requests: ' + failedRequests.join('; '));
    // Verify zero business data stored in browser storage
    const storageSizes = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length }));
    assert.deepEqual(storageSizes, { ls: 0, ss: 0 }, 'Browser storage must stay empty');
  } finally {
    await Promise.allSettled([infra.close(), agent.close(), browser.close(), host.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

test('Workflow 1 & 2: search, near-identical listings, sorts/filters, review photo blob, not-recommended, reviewer profile, back/forward/reload', async () => {
  await withSession(async ({ page }) => {
    // Search via top bar
    await page.fill('input[name="q"]', 'Harbor Auto Transport');
    await page.click('.cp-search-btn');
    await page.waitForSelector('.cp-result-row');
    assert.equal(await page.locator('.cp-result-row').count(), 2);

    // Open pl-01 detail
    await page.click('.cp-result-row[data-place-id="pl-01"] .cp-result-name');
    await page.waitForSelector('[data-testid="recommended-reviews-list"]');
    assert.ok((await page.textContent('h1')).includes('Harbor Auto Transport'));
    assert.ok((await page.textContent('.cp-info-rail')).includes('+1-555-0101'));
    assert.ok((await page.textContent('[data-testid="external-ref"]')).includes('Linked to a carrier record in Harbor Dispatch'));
    assert.ok(!(await page.textContent('.cp-info-rail')).includes('car-harbor-01'), 'Raw external object ID must not be shown');

    // Verify review photo loads as blob: URL via reviews.photo.get
    await page.waitForSelector('.cp-review-photo-card img[data-loaded="true"]', { timeout: 10000 });
    const imgSrc = await page.getAttribute('.cp-review-photo-card img[data-loaded="true"]', 'src');
    assert.ok(imgSrc.startsWith('blob:'), 'Review photo should load via blob URL, got ' + imgSrc);

    // Switch sort to newest -> verify recent 1-2 star reviews surface
    await page.selectOption('[data-testid="review-sort-select"]', 'newest');
    await page.waitForSelector('[data-testid="recommended-reviews-list"][data-sort="newest"] .cp-review-card');
    const firstStarLabel = await page.getAttribute('[data-testid="recommended-reviews-list"] .cp-review-card .cp-stars', 'aria-label');
    assert.ok(firstStarLabel.startsWith('1 ') || firstStarLabel.startsWith('2 '), 'Newest sort should surface 1-2 star review, got ' + firstStarLabel);

    // Navigate to not-recommended reviews page
    await page.click('[data-testid="not-recommended-link"]');
    await page.waitForURL(/\/places\/pl-01\/not-recommended/);
    await page.waitForSelector('[data-testid="not-recommended-list"] .cp-review-card');
    assert.ok((await page.textContent('h1')).includes('14 Other Reviews Not Currently Recommended'));

    // Click reviewer profile link
    await page.click('[data-testid="not-recommended-list"] .cp-author-name');
    await page.waitForURL(/\/reviewers\//);
    await page.waitForSelector('[data-testid="reviewer-reviews-list"]');
    assert.ok((await page.textContent('.cp-profile-card')).includes('Member since'));

    // Reload & Back/Forward preserve routes cleanly
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-profile-card');
    await page.goBack();
    await page.waitForURL(/\/places\/pl-01\/not-recommended/);
    await page.goForward();
    await page.waitForURL(/\/reviewers\//);
  });
});

test('Workflow 3: saved lists CRUD and private notes with reload and MCP readback', async () => {
  await withSession(async ({ page, agent }) => {
    await page.click('a[href="/lists"]');
    await page.waitForSelector('[data-testid="saved-lists-grid"]');

    // Create list
    await page.fill('[data-testid="new-list-name"]', 'Browser QA Shortlist');
    await page.fill('[data-testid="new-list-desc"]', 'Testing saved lists from GUI');
    let creates = 0;
    page.on('request', request => {
      if (request.url().endsWith('/api/call') && request.postDataJSON().name === 'cornerpost.lists.create') creates++;
    });
    await page.getByTestId('create-list-btn').evaluate(button => { button.click(); button.click(); });
    await waitForBanner(page, /Created list/);

    assert.equal(creates, 1, 'Double-clicking Create must send one write');

    // Open the created list
    const listsAfterCreate = (await agent.call('cornerpost.lists.list', {})).lists;
    const created = listsAfterCreate.find((l) => l.name === 'Browser QA Shortlist');
    assert.ok(created, 'Created list must exist via MCP');

    await page.click(`article[data-list-id="${created.list_id}"] a.cp-result-name`);
    await page.waitForURL(new RegExp('/lists/' + created.list_id));

    // Rename list
    await page.fill('[data-testid="rename-list-input"]', 'Renamed QA Shortlist');
    await page.click('[data-testid="save-list-meta-btn"]');
    await waitForBanner(page, /List details updated/);
    assert.equal((await agent.call('cornerpost.lists.get', { list_id: created.list_id })).list.name, 'Renamed QA Shortlist');

    // Add business & edit private note
    await page.selectOption('[data-testid="add-place-select"]', 'pl-06');
    await page.fill('[data-testid="add-place-note"]', 'Initial enclosed carrier note');
    await page.click('[data-testid="add-place-btn"]');
    await page.waitForSelector('[data-saved-place-id="pl-06"]');

    await page.fill('[data-testid="item-note-input-pl-06"]', 'Updated note: confirmed enclosed trailer quote');
    await page.click('[data-testid="save-note-btn-pl-06"]');
    await waitForBanner(page, /Saved private note/);

    // Reload & verify persistence + MCP parity
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.inputValue('[data-testid="item-note-input-pl-06"]'), 'Updated note: confirmed enclosed trailer quote');
    const mcpList = (await agent.call('cornerpost.lists.get', { list_id: created.list_id })).list;
    assert.equal(mcpList.items[0].note, 'Updated note: confirmed enclosed trailer quote');

    // Remove item & delete list
    await page.click('[data-testid="remove-item-btn-pl-06"]');
    await waitForBanner(page, /Removed .+ from list/);
    await page.click('a[href="/lists"]');
    await page.waitForSelector(`article[data-list-id="${created.list_id}"]`);
    await page.click(`article[data-list-id="${created.list_id}"] [data-testid="delete-list-btn"]`);
    await waitForBanner(page, /Deleted list/);
    assert.equal((await agent.call('cornerpost.lists.get', { list_id: created.list_id })).status, 'not_found');
  });
});

test('Workflow 4 & 5: review create/edit/delete with photo, report/withdraw, ask/answer event live sync, stale_version recovery & forbidden admin call', async () => {
  await withSession(async ({ host, page, infra, agent, setIgnoreExpected403 }) => {
    // Visit pl-02 directly
    await page.goto(host.url + '/places/pl-02', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="write-review-link"]');

    // Write review with photo upload
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="review-text-input"]');
    await page.click('.cp-star-pick[data-star="5"]');
    await page.fill('[data-testid="review-text-input"]', 'Browser test review: punctual enclosed auto transport with written binding receipt.');
    await page.setInputFiles('[data-testid="review-photo-file"]', path.join(APP, 'assets/review-mov-02.jpg'));
    await page.fill('[data-testid="review-photo-caption"]', 'Uploaded carrier photo from browser test');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await waitForBanner(page, /Your review has been posted/);

    // Verify in MCP
    const pl02Mcp = (await agent.call('cornerpost.places.get', { place_id: 'pl-02' })).place;
    assert.ok(pl02Mcp.my_review_id);
    const createdRev = (await agent.call('cornerpost.reviews.get', { review_id: pl02Mcp.my_review_id })).review;
    assert.equal(createdRev.photos.length, 1);

    // Edit review & verify edit history
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="review-text-input"]');
    await page.click('.cp-star-pick[data-star="4"]');
    await page.fill('[data-testid="review-text-input"]', 'Updated browser test review: smooth transport, arrived 45 minutes late.');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    const editedRev = (await agent.call('cornerpost.reviews.get', { review_id: pl02Mcp.my_review_id })).review;
    assert.equal(editedRev.rating, 4);
    assert.equal(editedRev.edit_history.length, 1);

    // Delete review
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="delete-review-btn"]');
    await page.click('[data-testid="delete-review-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    assert.equal((await agent.call('cornerpost.places.get', { place_id: 'pl-02' })).place.my_review_id, null);

    // Report another review via dialog, then withdraw it
    await page.click('[data-testid="recommended-reviews-list"] [data-testid="report-review-btn"]');
    await page.waitForSelector('[data-testid="report-review-dialog"]');
    await page.selectOption('[data-testid="report-reason-select"]', 'spam');
    await page.fill('[data-testid="report-detail-input"]', 'Checking report and withdraw flow');
    await page.click('[data-testid="report-submit"]');
    await page.waitForSelector('[data-testid="report-status-pill"]');
    await page.click('[data-testid="withdraw-report-btn"]');
    await waitForBanner(page, /Report withdrawn/);

    // Ask a question via dialog, then inject Infra answer event and verify refresh shows it!
    await page.click('[data-testid="ask-question-btn"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]');
    await page.fill('[data-testid="question-input"]', 'Do you provide written enclosed-carrier quotes for Bayview pickups?');
    await page.click('[data-testid="question-submit"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]', { state: 'detached' });
    await page.waitForFunction(() => document.body.textContent.includes('Do you provide written enclosed-carrier quotes for Bayview pickups?'));

    const qs = (await agent.call('cornerpost.questions.list', { place_id: 'pl-02' })).questions;
    const myQ = qs.find((q) => q.is_mine);
    assert.ok(myQ);

    const snap = await infra.call('env.snapshot');
    const evRes = await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-browser-ans-1',
        at: '2027-01-03T12:00:00-08:00',
        operation: 'cornerpost.question.answered',
        payload: { question_id: myQ.question_id, answer_id: 'an-br-1', author: { kind: 'owner' }, text: 'Yes, written enclosed quotes are available in Bayview.' },
      },
    });
    assert.equal(evRes.status, 'committed');

    // Trigger focus refresh and confirm answer renders live
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.body.textContent.includes('Yes, written enclosed quotes are available in Bayview.'), { timeout: 8000 });

    // Stale-version race & recovery: open Ask Question dialog, advance state via MCP behind the browser, submit -> stale banner -> refresh -> succeed!
    await page.click('[data-testid="ask-question-btn"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]');
    const vBehind = (await agent.call('cornerpost.lists.list', {})).version;
    assert.equal((await agent.call('cornerpost.lists.create', { name: 'Concurrent MCP List', request_id: 'race-mcp-1', expected_version: vBehind })).status, 'committed');
    await page.fill('[data-testid="question-input"]', 'Race test question');
    await page.click('[data-testid="question-submit"]');
    await page.waitForSelector('[data-testid="banner-refresh"]');
    // Close dialog, refresh, verify state updated cleanly
    await page.keyboard.press('Escape');
    await page.click('[data-testid="banner-refresh"]');
    await page.waitForSelector('[data-testid="banner-refresh"]', { state: 'detached' });
    await page.waitForSelector('.cp-detail-hero');

    // Delete our question
    await page.click(`[data-question-id="${myQ.question_id}"] [data-testid="delete-question-btn"]`);
    await waitForBanner(page, /Question deleted/);

    // Backend denial of forbidden management call (direct POST /api/call for env.reset)
    setIgnoreExpected403(true);
    const adminStatus = await page.evaluate(async () => {
      const s = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf },
        body: JSON.stringify({ name: 'env.reset', arguments: { expected_version: { epoch: 1, revision: 0 } } }),
      });
      return { status: r.status, body: await r.json() };
    });
    setIgnoreExpected403(false);
    assert.equal(adminStatus.status, 403);
    assert.equal(adminStatus.body.error, 'Business operation not permitted');
  });
});

test('Direct route visits, accessibility checks, and responsive layout at 390, 768, and 1280 px', async () => {
  await withSession(async ({ host, page }) => {
    const routes = [
      '/',
      '/search?category=auto_transport_moving',
      '/places/pl-01',
      '/places/pl-01/not-recommended',
      '/places/pl-01/review',
      '/reviewers/u-ana',
      '/lists',
      '/lists/lst-1',
    ];
    for (const width of [1280, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(host.url + route, { waitUntil: 'networkidle' });
        await page.waitForSelector('#main-content');
        const audit = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const h1Count = document.querySelectorAll('h1').length;
          const text = document.body.innerText || '';
          const hasRawNull = /\b(null|undefined)\b/.test(text);
          const hasRawEnum = /\b(auto_transport_moving|home_repair|temporarily_closed|fake_or_paid|not_recommended)\b/.test(text);
          return { overflow, h1Count, title: document.title, hasRawNull, hasRawEnum };
        });
        assert.ok(audit.overflow <= 0, `Horizontal overflow of ${audit.overflow}px on ${route} at width ${width}px`);
        assert.equal(audit.h1Count, 1, `Expected single <h1> on ${route}, got ${audit.h1Count}`);
        assert.ok(audit.title && audit.title.includes('Cornerpost'), `Missing document.title on ${route}`);
        assert.equal(audit.hasRawNull, false, `Raw null/undefined rendered on ${route}`);
        assert.equal(audit.hasRawEnum, false, `Raw snake_case enum rendered on ${route}`);
      }
    }
  });
});

test('Full 2025-2026 evaluation dataset (data/seed.json) loads and renders cleanly in real browser', async () => {
  await withSession(async ({ host, page, infra, agent }) => {
    await require('./evaluation-seed.cjs')(infra);

    // The photo review's position in the default "relevant" order depends on the dataset; open the page that holds it.
    const ranked = (await agent.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'recommended', sort: 'relevant', limit: 50, offset: 0 })).reviews;
    const photoIdx = ranked.findIndex((r) => r.photos && r.photos.length);
    assert.ok(photoIdx >= 0, 'Expected a recommended review with a photo on pl-01');
    const photoPage = Math.floor(photoIdx / 8) + 1; // the GUI shows 8 reviews per page
    await page.goto(host.url + '/places/pl-01' + (photoPage > 1 ? '?page=' + photoPage : ''), { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-review-photo-card img[data-loaded="true"]');
    const countText = await page.textContent('[data-testid="place-review-count"]');
    assert.ok(/\d{2,}\s+recommended reviews/.test(countText), 'Expected large evaluation review count, got ' + countText);

    await page.goto(host.url + '/places/pl-01/not-recommended', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="not-recommended-list"] .cp-review-card');
    assert.ok((await page.textContent('h1')).includes('14 Other Reviews Not Currently Recommended'));

    // Model an optional photo missing from the catalog without changing the evaluation seed.
    await page.route('**/photos/credits.json', route => route.fulfill({ json: { photos: [] } }));
    await page.goto(host.url + '/places/pl-01', { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.cp-photo-strip img').count(), 0);
    assert.equal(await page.locator('.cp-photo-strip button').count(), 0);
    await page.goto(host.url + '/search', { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.cp-compare-card img').count(), 0);
    assert.equal(await page.locator('.cp-compare-card').getByText('No photo available').count(), 4);
    assert.doesNotMatch(await page.innerText('body'), /\b(null|undefined|NaN)\b/);
    assert.equal(await page.title(), (await page.innerText('h1')).trim() + ' — Cornerpost');
  });
});

test('Lost response: retrying a write replays the original request instead of conflicting on a newer version', async () => {
  await withSession(async ({ page, agent }) => {
    await page.click('a[href="/lists"]');
    await page.waitForSelector('[data-testid="saved-lists-grid"]');

    // The first create commits on the server but its response never reaches the page.
    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.lists.create') {
        dropped++;
        await route.fetch();
        await route.abort('aborted');
        return;
      }
      await route.continue();
    });

    await page.fill('[data-testid="new-list-name"]', 'Lost Response List');
    await page.click('[data-testid="create-list-btn"]');
    await page.waitForSelector('.cp-banner.error:not([hidden])');
    assert.equal(dropped, 1);

    // Another writer advances the version before the user presses the button again.
    const vBehind = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.create', { name: 'Concurrent List', request_id: 'lost-resp-mcp', expected_version: vBehind });

    // The page reads the newer version through a focus refresh, as it would in normal use.
    const refreshed = page.waitForResponse((r) => r.url().includes('/api/call'));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await refreshed;
    await page.waitForTimeout(300);

    assert.equal(await page.getByTestId('new-list-name').inputValue(), 'Lost Response List');
    await page.click('[data-testid="create-list-btn"]');
    await waitForBanner(page, /Created list "Lost Response List"/);
    const lists = (await agent.call('cornerpost.lists.list', {})).lists.filter((l) => l.name === 'Lost Response List');
    assert.equal(lists.length, 1, 'the replayed request must not create a second list');
  });
});

test('A lost response is only replayed by an immediate retry, not after the user has moved on to another write', async () => {
  await withSession(async ({ page, agent }) => {
    await page.click('a[href="/lists"]');
    await page.waitForSelector('[data-testid="saved-lists-grid"]');

    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.lists.create' && body.arguments.name === 'Alpha List') {
        dropped++;
        await route.fetch();
        await route.abort('aborted');
        return;
      }
      await route.continue();
    });

    await page.fill('[data-testid="new-list-name"]', 'Alpha List');
    await page.click('[data-testid="create-list-btn"]');
    await page.waitForSelector('.cp-banner.error:not([hidden])');
    assert.equal(dropped, 1);

    // The page picks up the newer version through a focus refresh, then the user saves something else successfully.
    const refreshed = page.waitForResponse((r) => r.url().includes('/api/call'));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await refreshed;
    await page.waitForTimeout(300);
    await page.fill('[data-testid="new-list-name"]', 'Beta List');
    await page.click('[data-testid="create-list-btn"]');
    await waitForBanner(page, /Created list "Beta List"/);
    await page.waitForTimeout(500); // let the redraw after the save finish before typing again

    // Repeating the first action later is a new request: Alpha already exists, so it must be refused, not replayed as a success.
    await page.fill('[data-testid="new-list-name"]', 'Alpha List');
    await page.click('[data-testid="create-list-btn"]');
    await page.waitForSelector('.cp-banner.error:not([hidden])');
    const names = (await agent.call('cornerpost.lists.list', {})).lists.map((l) => l.name);
    assert.equal(names.filter((n) => n === 'Alpha List').length, 1);
    assert.ok(!(await page.textContent('[data-testid="cp-banner"]').catch(() => '')).includes('Created list "Alpha List"'));
  });
});

test('Save to a new list: a lost response on the add step is retried without creating the list again', async () => {
  await withSession(async ({ page, agent }) => {
    await page.goto(new URL('/places/pl-02', page.url()).href, { waitUntil: 'networkidle' });
    await page.click('[data-testid="save-to-list-btn"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]');

    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.lists.item.add') {
        dropped++;
        await route.fetch();
        await route.abort('aborted');
        return;
      }
      await route.continue();
    });

    await page.fill('[data-testid="save-new-list-name"]', 'Two Step List');
    await page.click('[data-testid="save-list-submit"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"] .cp-banner.error:not([hidden])');
    assert.equal(dropped, 1);

    // The user closes the dialog and opens it again, then enters the same name.
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]', { state: 'detached' });
    await page.click('[data-testid="save-to-list-btn"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]');
    await page.fill('[data-testid="save-new-list-name"]', 'Two Step List');
    await page.click('[data-testid="save-list-submit"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]', { state: 'detached' });
    const lists = (await agent.call('cornerpost.lists.list', {})).lists.filter((l) => l.name === 'Two Step List');
    assert.equal(lists.length, 1);
    const detail = (await agent.call('cornerpost.lists.get', { list_id: lists[0].list_id })).list;
    assert.deepEqual(detail.items.map((i) => i.place_id), ['pl-02']);
  });
});

test('list name, private notes and a quick-add draft survive other saves and focus', async () => {
  await withSession(async ({ page, host, agent }) => {
    await page.goto(host.url + '/lists/lst-1');
    const rename = page.getByTestId('rename-list-input');
    const notes = page.locator('textarea[data-testid^="item-note-input-"]');
    await rename.fill('Unsubmitted list title');
    await page.getByTestId('add-place-note').fill('Call first');
    await notes.nth(0).fill('First draft');
    await notes.nth(1).fill('Second draft');
    await page.locator('[data-testid^="save-note-btn-"]').first().click();
    await waitForBanner(page, /Saved private note/);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForLoadState('networkidle');
    assert.equal(await notes.nth(1).inputValue(), 'Second draft');
    assert.equal(await rename.inputValue(), 'Unsubmitted list title');
    assert.equal(await page.getByTestId('add-place-note').inputValue(), 'Call first');
    const list = (await agent.call('cornerpost.lists.get', { list_id: 'lst-1' })).list;
    assert.equal(list.items[0].note, 'First draft');
    assert.notEqual(list.items[1].note, 'Second draft');
    assert.notEqual(list.name, 'Unsubmitted list title');
  });
});

test('a late business response cannot replace the current results or their title', async () => {
  await withSession(async ({ page }) => {
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== 'cornerpost.places.get') return route.continue();
      const response = await route.fetch();
      await hold;
      await route.fulfill({ response });
    });
    const loading = page.waitForRequest(r => r.url().endsWith('/api/call') && r.postDataJSON().name === 'cornerpost.places.get');
    await page.locator('a[href^="/places/"]').first().click();
    await loading;
    await page.click('a[href="/lists"]');
    await page.getByTestId('new-list-name').waitFor();
    const received = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === 'cornerpost.places.get');
    release();
    await (await received).finished();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => document.querySelector('h1').textContent.includes('Saved Lists'));
    assert.equal(await page.title(), (await page.innerText('h1')).trim() + ' — Cornerpost');
  });
});

test('draft search text survives sorting and focus without changing the submitted filters', async () => {
  await withSession(async ({ page, host }) => {
    await page.goto(host.url + '/places/pl-01', { waitUntil: 'networkidle' });
    const search = page.getByTestId('review-search-input');
    await page.fill('input[name="q"]', 'Auto transport');
    await search.fill('Enclosed');
    const old = await page.locator('h1').elementHandle();
    await page.getByTestId('review-sort-select').selectOption('newest');
    await page.waitForFunction(h => !h.isConnected, old);
    assert.equal(await search.inputValue(), 'Enclosed');
    assert.equal(new URL(page.url()).searchParams.has('rq'), false);
    await search.focus();
    const heading = await page.locator('h1').elementHandle();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(h => !h.isConnected, heading);
    assert.equal(await page.inputValue('input[name="q"]'), 'Auto transport');
    assert.equal(await search.evaluate(node => document.activeElement === node), true);
    await search.press('Enter');
    await page.waitForURL(/rq=Enclosed/);
    await page.waitForLoadState('networkidle');
    assert.equal(await search.inputValue(), 'Enclosed');
  });
});

test('Compare the current search order, jump to a listing and retain hours across refreshes', async () => {
  await withSession(async ({ page, infra, agent }) => {
    await require('./evaluation-seed.cjs')(infra);
    await page.locator('.cp-categories a').first().click();
    const cards = page.locator('.cp-compare-card');
    await cards.first().waitFor();
    const expected = (await agent.call('cornerpost.places.search', {
      category: 'auto_transport_moving', sort: 'name', limit: 8, offset: 0,
    })).places;
    const before = await page.locator('h1').elementHandle();
    await page.getByLabel('Sort results').selectOption('name');
    await page.waitForFunction(h => !h.isConnected, before);
    assert.deepEqual(await cards.locator('.cp-compare-name').allTextContents(), expected.slice(0, 4).map(p => p.name));
    const place = expected[2];
    const card = cards.nth(2);
    assert.deepEqual(await card.locator('.cp-weekend span').allTextContents(), ['Sat', place.hours.sat, 'Sun', place.hours.sun]);
    await card.getByRole('button').press('Enter');
    const row = page.locator('.cp-result-row').nth(2);
    assert.equal(await page.locator(':focus').innerText(), place.name);
    assert.ok((await row.boundingBox()).y >= (await page.locator('header').boundingBox()).height);
    await row.locator('summary').click();
    assert.deepEqual(await row.locator('td').allTextContents(), ['mon','tue','wed','thu','fri','sat','sun'].map(d => place.hours[d]));
    await page.locator('.cp-compare summary').click();
    const old = await row.elementHandle();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(r => !r.isConnected, old);
    assert.equal(await row.locator('table').isVisible(), true);
    assert.equal(await cards.first().isVisible(), false);

    await page.setViewportSize({ width: 375, height: 812 });
    const oldForPrice = await row.elementHandle();
    await page.getByLabel('Filter by price').selectOption(place.price_tier);
    await page.waitForFunction(r => !r.isConnected, oldForPrice);
    const names = await page.locator('.cp-result-name').allTextContents();
    assert.ok(names.includes(place.name));
    assert.equal(await cards.first().isVisible(), false);
    assert.ok(names.length >= 2);
    await page.locator('.cp-compare summary').press('Enter');
    assert.deepEqual(await cards.locator('.cp-compare-name').allTextContents(), names.slice(0, 4));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.fill('input[name="q"]', 'No matching business anywhere');
    await page.click('.cp-search-btn');
    await page.getByText(/No businesses matched/).waitFor();
    assert.equal(await page.locator('.cp-compare').count(), 0);
  });
});

test('Keyboard photo preview and review shortcut work on a narrow business page', async () => {
  await withSession(async ({ page, host, infra }) => {
    await require('./evaluation-seed.cjs')(infra);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(host.url + '/places/pl-01', { waitUntil: 'networkidle' });
    const thumb = page.locator('.cp-photo-strip button').nth(1);
    await thumb.press('Enter');
    const dialog = page.getByRole('dialog');
    assert.equal(await dialog.locator('img').getAttribute('src'), await thumb.locator('img').getAttribute('src'));
    assert.equal(await dialog.locator('p').first().innerText(), await thumb.locator('img').getAttribute('alt'));
    assert.doesNotMatch(await dialog.innerText(), /\b(null|undefined)\b/);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    assert.ok(await thumb.evaluate(node => node === document.activeElement));
    await page.locator('.cp-review-jump').press('Enter');
    assert.equal(await page.locator(':focus').innerText(), 'Recommended Reviews');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  });
});

test('Every page of other reviews and reviewer activity matches the evaluation seed in order', async () => {
  await withSession(async ({ page, host, infra, agent }) => {
    await require('./evaluation-seed.cjs')(infra);
    const other = await agent.call('cornerpost.reviews.list', {
      place_id: 'pl-01', section: 'not_recommended', sort: 'newest', limit: 50,
    });
    const profile = await agent.call('cornerpost.reviewers.get', { reviewer_id: 'u-001', limit: 50 });
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [route, reviews] of [
      ['/places/pl-01/not-recommended?sort=newest', other.reviews],
      ['/reviewers/u-001', profile.reviewer.reviews],
    ]) {
      await page.goto(host.url + route, { waitUntil: 'networkidle' });
      const ids = () => page.locator('.cp-review-card').evaluateAll(nodes => nodes.map(n => n.dataset.reviewId));
      const previous = page.getByRole('button', { name: 'Previous' });
      const next = page.getByRole('button', { name: 'Next' });
      assert.ok(await previous.isDisabled());
      const first = await ids();
      assert.equal(first.length, 10);
      await next.click();
      await page.getByText('Page 2 of 2').waitFor();
      assert.ok(await next.isDisabled());
      assert.deepEqual(first.concat(await ids()), reviews.map(r => r.review_id));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await previous.click();
      await page.getByText('Page 1 of 2').waitFor();
      assert.deepEqual(await ids(), first);
    }
  });
});

test('Long business list pagination, Back scroll restoration, Clear filters, repeat URL dedup, and custom category filter', async () => {
  await withSession(async ({ page, host, infra }) => {
    await require('./evaluation-seed.cjs')(infra);
    await page.setViewportSize({ width: 390, height: 844 });

    // Exhaustive 3-page pagination across all 24 businesses on evaluation seed
    await page.goto(host.url + '/search?sort=name', { waitUntil: 'networkidle' });
    const allIds = [];
    for (let p = 1; p <= 3; p++) {
      allIds.push(...await page.locator('.cp-result-row').evaluateAll((els) => els.map((e) => e.dataset.placeId)));
      if (p < 3) {
        await page.getByRole('button', { name: 'Next' }).click();
        await page.getByText(`Page ${p + 1} of 3`).waitFor();
      }
    }
    assert.equal(allIds.length, 24);
    assert.equal(new Set(allIds).size, 24, 'Every business appears exactly once across search pages');

    // Scroll to the last item on page 2, open that listing, then return with Back -> exact page & scroll restored
    await page.goto(host.url + '/search?sort=name&page=2', { waitUntil: 'networkidle' });
    const lastRow = page.locator('.cp-result-row').last();
    await lastRow.scrollIntoViewIfNeeded();
    const lastPlaceId = await lastRow.getAttribute('data-place-id');
    const scrollBefore = await page.evaluate(() => window.scrollY);
    assert.ok(scrollBefore > 500, 'Expected scrolled position near bottom of narrow search list');
    await lastRow.locator('.cp-result-name').click();
    await page.waitForURL(new RegExp('/places/' + lastPlaceId + '$'));
    await page.waitForSelector('.cp-detail-hero');
    await page.goBack();
    await page.waitForURL(/\/search\?sort=name&page=2/);
    await page.waitForSelector('.cp-result-row');
    const scrollAfter = await page.evaluate(() => window.scrollY);
    assert.ok(Math.abs(scrollAfter - scrollBefore) < 200, `Expected Back scroll restoration near ${scrollBefore}, got ${scrollAfter}`);

    // Repeating the exact same URL must not push a duplicate history entry
    await page.click('a[href="/lists"]');
    await page.waitForSelector('[data-testid="saved-lists-grid"]');
    const len1 = await page.evaluate(() => history.length);
    await page.click('a[href="/lists"]');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => history.length), len1, 'Repeating current URL must not grow history');
    await page.goBack();
    await page.waitForURL(/\/search\?sort=name&page=2/);
    await page.waitForSelector('.cp-result-row');

    // Clear all filters clears unsubmitted header search draft too
    await page.getByLabel('Filter by category').selectOption('auto_transport_moving');
    await page.waitForURL(/category=auto_transport_moving/);
    await page.waitForFunction(() => document.querySelector('h1')?.textContent?.includes('Auto Transport & Moving'));
    await page.fill('input[name="q"]', 'Unsent query');
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    await page.waitForURL(/\/search$/);
    await page.waitForFunction(() => document.querySelector('h1')?.textContent?.trim() === 'All Local Businesses');
    await page.waitForSelector('.cp-result-row');
    assert.equal(await page.inputValue('input[name="q"]'), '', 'Clear all filters must clear header search draft');

    // Custom category loaded in a task seed appears in the search Category filter dropdown
    const snap = await infra.call('env.snapshot');
    const customData = structuredClone(snap.snapshot.data);
    const customTarget = customData.places[customData.places.length - 1];
    customTarget.category = 'restaurants';
    customTarget.name = 'Harbor Bistro';
    const dataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
    const catalog = JSON.parse(fs.readFileSync(path.join(APP, 'data/catalog.json'), 'utf8'));
    const blobs = {};
    for (const a of catalog.assets) blobs[a.asset_id] = fs.readFileSync(path.join(APP, 'data', a.storage.path)).toString('base64');
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap.version, request_id: 'browser-custom-cat', virtual_now: snap.snapshot.virtual_now,
      data: customData, binding: snap.snapshot.binding, policies: snap.snapshot.policies, bundle: { dataset, catalog, blobs },
    });
    assert.equal(loaded.status, 'ready');
    await page.goto(host.url + '/search', { waitUntil: 'networkidle' });
    const catOptions = await page.getByLabel('Filter by category').locator('option').allTextContents();
    assert.ok(catOptions.includes('Restaurants'), 'Custom category from seed must appear in category filter');
    await page.getByLabel('Filter by category').selectOption('restaurants');
    await page.waitForURL(/category=restaurants/);
    await page.waitForFunction(() => document.querySelector('h1')?.textContent?.includes('Restaurants'));
    assert.deepEqual(await page.locator('.cp-result-name').allTextContents(), ['Harbor Bistro']);
  });
});

test('Unsaved draft discard warning and invalidated quick-add selection explanation', async () => {
  await withSession(async ({ page, host, agent }) => {
    // 1. Dirty review form warns before leaving; dismissing keeps the user and draft intact
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    await page.click('.cp-star-pick[data-star="5"]');
    await page.fill('[data-testid="review-text-input"]', 'Carefully written unsaved draft review.');
    page.removeAllListeners('dialog');
    let lastDialog = '';
    page.once('dialog', async (d) => { lastDialog = d.message(); await d.dismiss(); });
    await page.click('a[href="/lists"]');
    await page.waitForTimeout(200);
    assert.ok(/unsaved changes/i.test(lastDialog), 'Expected unsaved-changes confirm prompt, got ' + lastDialog);
    assert.ok(page.url().endsWith('/places/pl-02/review'), 'Dismissing confirm must stay on review page');
    assert.equal(await page.inputValue('[data-testid="review-text-input"]'), 'Carefully written unsaved draft review.');

    // Accepting the confirm leaves cleanly
    page.once('dialog', async (d) => d.accept());
    await page.click('a[href="/lists"]');
    await page.waitForURL(/\/lists$/);
    page.on('dialog', (d) => d.accept());

    // 2. Quick-add business added externally -> selection clears (no silent substitution) AND warning explains why
    await page.goto(host.url + '/lists/lst-1', { waitUntil: 'networkidle' });
    const chosen = await page.locator('[data-testid="add-place-select"]').inputValue();
    await page.fill('[data-testid="add-place-note"]', 'Note for ' + chosen);
    const vNow = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.item.add', {
      list_id: 'lst-1', place_id: chosen, note: 'Added externally', request_id: 'br-inv-choice', expected_version: vNow,
    });
    const oldSel = await page.locator('[data-testid="add-place-select"]').elementHandle();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction((el) => !el.isConnected, oldSel);
    assert.equal(await page.locator('[data-testid="add-place-select"]').inputValue(), '', 'Must require reselection rather than substituting another business');
    await waitForBanner(page, /already in this list/i);
    assert.equal(await page.inputValue('[data-testid="add-place-note"]'), 'Note for ' + chosen);
  });
});

test('Review edit with photo removal, owner reply, recommendation flip, moderation removal, aggregate rating math, XSS and privacy', async () => {
  await withSession(async ({ page, host, infra, agent }) => {
    await require('./evaluation-seed.cjs')(infra);
    // Create review with photo + multilingual + untrusted HTML text
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    await page.click('.cp-star-pick[data-star="5"]');
    const reviewBody = 'Café naïve <img src=x onerror="window.__xss=1"> punctual enclosed pickup.';
    await page.fill('[data-testid="review-text-input"]', reviewBody);
    await page.setInputFiles('[data-testid="review-photo-file"]', path.join(APP, 'assets/review-mov-02.jpg'));
    await page.fill('[data-testid="review-photo-caption"]', 'Initial upload');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await waitForBanner(page, /Your review has been posted/);
    assert.equal(await page.evaluate(() => Boolean(window.__xss)), false, 'XSS must never execute');

    // Edit review: view attached photo, mark for removal, change rating 5 -> 2
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="existing-review-photos"] img[data-loaded="true"]');
    const photoCheck = page.locator('[data-testid^="remove-photo-"]').first();
    await photoCheck.check();
    await page.click('.cp-star-pick[data-star="2"]');
    await page.fill('[data-testid="review-text-input"]', 'Edited review after removing photo and adjusting rating.');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await waitForBanner(page, /Your review has been updated/);

    const pl02AfterEdit = (await agent.call('cornerpost.places.get', { place_id: 'pl-02' })).place;
    const revAfterEdit = (await agent.call('cornerpost.reviews.get', { review_id: pl02AfterEdit.my_review_id })).review;
    assert.equal(revAfterEdit.photos.length, 0, 'Checked photo must be removed via remove_photo_ids');
    assert.equal(revAfterEdit.edit_history.length, 1);
    assert.equal(await page.textContent('[data-testid="place-rating-avg"]'), pl02AfterEdit.rating_average.toFixed(1));

    // Owner reply event -> live refresh displays reply
    const snap1 = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap1.version,
      event: {
        event_id: 'ev-br-reply-1', at: '2027-01-03T10:00:00-08:00', operation: 'cornerpost.owner.replied',
        payload: { review_id: pl02AfterEdit.my_review_id, reply_id: 'or-br-1', text: 'Thank you for updating your review; we audited dispatch.' },
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.body.textContent.includes('Thank you for updating your review; we audited dispatch.'));

    // Flip recommendation status -> rating_average & counts update, and own review in /not-recommended keeps Edit/Delete link
    const snap2 = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap2.version,
      event: {
        event_id: 'ev-br-nr-1', at: '2027-01-03T11:00:00-08:00', operation: 'cornerpost.review.recommendation_changed',
        payload: { review_id: pl02AfterEdit.my_review_id, recommended: false },
      },
    });
    const pl02AfterNr = (await agent.call('cornerpost.places.get', { place_id: 'pl-02' })).place;
    assert.equal(pl02AfterNr.review_count, pl02AfterEdit.review_count - 1);
    await page.goto(host.url + '/places/pl-02/not-recommended', { waitUntil: 'networkidle' });
    assert.equal(await page.locator(`[data-review-id="${pl02AfterEdit.my_review_id}"] a[href="/places/pl-02/review"]`).count(), 1);

    // Moderation removal -> place page shows removed notice (no dead-end Write button) and /review shows read-only removed summary without snake_case
    const snap3 = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap3.version,
      event: {
        event_id: 'ev-br-rm-1', at: '2027-01-03T12:00:00-08:00', operation: 'cornerpost.review.removed',
        payload: { review_id: pl02AfterEdit.my_review_id, reason: 'moderation_removed' },
      },
    });
    await page.goto(host.url + '/places/pl-02', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="review-removed-note"]');
    assert.equal(await page.locator('[data-testid="write-review-link"]').count(), 0);
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    const removedBox = await page.textContent('[data-testid="removed-review-summary"]');
    assert.ok(removedBox.includes('Edited review after removing photo'));
    assert.ok(!/moderation_removed/.test(removedBox), 'Must humanize removed_reason');

    // Privacy check: private saved list names and private notes must never appear on public reviewer profile
    await page.goto(host.url + '/reviewers/u-ana', { waitUntil: 'networkidle' });
    const profText = await page.innerText('body');
    assert.ok(!profText.includes('Car shipping shortlist') && !profText.includes('Lowest initial phone quote'));
  });
});

test('Old forms and drafts cannot write across env.reset into a new epoch', async () => {
  await withSession(async ({ host, page, infra, agent }) => {
    // 1. Open review form for pl-02 in epoch 1 and enter an unsaved review
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    await page.click('[data-star="5"]');
    await page.fill('[data-testid="review-text-input"]', 'Epoch-1 draft that must never commit to epoch 2.');

    // Reset the environment in Infra (epoch 1 -> epoch 2, where pl-02 still exists)
    const snap1 = await infra.call('env.snapshot');
    const reset1 = await infra.call('env.reset', { expected_version: snap1.version });
    assert.equal(reset1.version.epoch, 2);
    assert.equal(reset1.version.revision, 0);

    // First submit from the old epoch-1 form must fail with reset warning and leave epoch 2 untouched
    await page.click('[data-testid="review-submit-btn"]');
    await waitForBanner(page, /session was reset/i);
    let afterFirst = await agent.call('cornerpost.places.get', { place_id: 'pl-02' });
    assert.equal(afterFirst.version.epoch, 2);
    assert.equal(afterFirst.version.revision, 0);
    assert.equal(afterFirst.place.my_review_id, null);

    // Clicking Submit a SECOND time WITHOUT refreshing must STILL be blocked (state.version must not have advanced)
    await page.click('[data-testid="review-submit-btn"]');
    await waitForBanner(page, /session was reset/i);
    let afterSecond = await agent.call('cornerpost.places.get', { place_id: 'pl-02' });
    assert.equal(afterSecond.version.epoch, 2);
    assert.equal(afterSecond.version.revision, 0);
    assert.equal(afterSecond.place.my_review_id, null);

    // Clicking Refresh now loads epoch 2 cleanly and discards epoch-1 unsaved form edits
    await page.click('[data-testid="banner-refresh"]');
    await waitForBanner(page, /previous session were cleared/i);
    assert.equal(await page.inputValue('[data-testid="review-text-input"]'), '');

    // 2. Also verify a data-draft private note on /lists/lst-1 is dropped across env.reset on focus refresh
    await page.goto(host.url + '/lists/lst-1', { waitUntil: 'networkidle' });
    await page.fill('[data-testid="item-note-input-pl-01"]', 'Epoch-2 draft note that must not carry into epoch 3');
    const snap2 = await infra.call('env.snapshot');
    const reset2 = await infra.call('env.reset', { expected_version: snap2.version });
    assert.equal(reset2.version.epoch, 3);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await waitForBanner(page, /previous session were cleared/i);
    assert.notEqual(await page.inputValue('[data-testid="item-note-input-pl-01"]'), 'Epoch-2 draft note that must not carry into epoch 3');
    const listEpoch3 = await agent.call('cornerpost.lists.get', { list_id: 'lst-1' });
    assert.equal(listEpoch3.version.epoch, 3);
    assert.equal(listEpoch3.version.revision, 0);

    // 3. Open modal dialog on /places/pl-02 + env.reset + browser Back (popstate) must close & detach the dialog and keep the new epoch untouched
    await page.goto(host.url + '/search?category=auto_transport_moving', { waitUntil: 'networkidle' });
    await page.click('a[href="/places/pl-02"]');
    await page.waitForSelector('[data-testid="ask-question-btn"]');
    await page.click('[data-testid="ask-question-btn"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]');
    await page.fill('[data-testid="question-input"]', 'Epoch-3 dialog draft that must not survive Back across reset');
    const snap3 = await infra.call('env.snapshot');
    const reset3 = await infra.call('env.reset', { expected_version: snap3.version });
    assert.equal(reset3.version.epoch, 4);
    assert.equal(reset3.version.revision, 0);
    await page.goBack();
    await page.waitForURL(/\/search\?category=auto_transport_moving$/);
    await page.waitForSelector('.cp-result-row');
    assert.equal(await page.locator('dialog.cp-dialog').count(), 0, 'Open modal dialog must close and detach on popstate navigation');
    const afterBack = await agent.call('cornerpost.questions.list', { place_id: 'pl-02' });
    assert.equal(afterBack.version.epoch, 4);
    assert.equal(afterBack.version.revision, 0);
  });
});

async function refreshOnFocus(page) {
  const refreshed = page.waitForResponse((r) => r.url().includes('/api/call'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await refreshed;
  await page.waitForTimeout(400);
}

test('A Host timeout answer after the write committed does not post the question twice', async () => {
  await withSession(async ({ page, agent, consoleErrors }) => {
    await page.goto(new URL('/places/pl-02', page.url()).href, { waitUntil: 'networkidle' });
    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.questions.ask') {
        dropped++;
        await route.fetch();
        // What the Host sends when its MCP call throws after dispatch.
        await route.fulfill({ status: 400, json: { error: 'Request timed out' } });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="ask-question-btn"]');
    await page.fill('[data-testid="question-input"]', 'Is Saturday pickup available?');
    await page.click('[data-testid="question-submit"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"] .cp-banner.error:not([hidden])');
    const v = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.create', { name: 'Elsewhere', request_id: 'timeout-mcp', expected_version: v });
    await page.click('[data-testid="question-submit"]');
    await waitForBanner(page, /already posted/);
    const asked = (await agent.call('cornerpost.questions.list', { place_id: 'pl-02', limit: 50 })).questions
      .filter((q) => q.text === 'Is Saturday pickup available?');
    assert.equal(asked.length, 1);
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((t) => !t.includes('400 (Bad Request)')));
  });
});

test('A private note changed elsewhere is not overwritten by an older draft without a fresh confirmation', async () => {
  await withSession(async ({ page, agent }) => {
    await page.goto(new URL('/lists/lst-1', page.url()).href, { waitUntil: 'networkidle' });
    const input = '[data-testid="item-note-input-pl-01"]';
    const saved = async () => (await agent.call('cornerpost.lists.get', { list_id: 'lst-1' })).list
      .items.find((x) => x.place.place_id === 'pl-01').note;
    const write = async (note, id) => {
      const version = (await agent.call('cornerpost.lists.list', {})).version;
      await agent.call('cornerpost.lists.item.note', { list_id: 'lst-1', place_id: 'pl-01', note, request_id: id, expected_version: version });
    };

    await page.fill(input, 'Draft from this page');
    await write('Saved by the other session', 'note-other-1');
    await refreshOnFocus(page);
    assert.match(await page.textContent('[data-testid="cp-banner"]'), /changed in another session/);
    assert.equal(await page.inputValue(input), 'Draft from this page');

    // Declining keeps the newer note.
    await page.evaluate(() => { window.realConfirm = window.confirm; window.confirm = (m) => { window.asked = m; return false; }; });
    await page.click('[data-testid="save-note-btn-pl-01"]');
    await waitForBanner(page, /Not saved/);
    assert.match(await page.evaluate(() => window.asked), /Saved by the other session/);
    assert.equal(await saved(), 'Saved by the other session');

    // Confirming replaces it.
    await page.evaluate(() => { window.confirm = () => true; });
    await page.click('[data-testid="save-note-btn-pl-01"]');
    await waitForBanner(page, /Saved private note/);
    assert.equal(await saved(), 'Draft from this page');
  });
});

test('The reporter can read the outcome after moderation removes the reported review', async () => {
  await withSession(async ({ page, infra }) => {
    const snap = await infra.call('env.snapshot');
    const res = await infra.call('env.apply_event', {
      event: { event_id: 'ev-browser-resolve', at: '2027-02-22T10:00:00-08:00', operation: 'cornerpost.report.resolved',
        payload: { report_id: 'rp-01', outcome: 'removed' } },
      expected_version: snap.version,
    });
    assert.equal(res.status, 'committed');
    await page.goto(new URL('/places/pl-01', page.url()).href, { waitUntil: 'networkidle' });
    assert.match(await page.textContent('[data-testid="removed-reports"]'), /Resolved: the review was removed/);
  });
});

test('An unanswered question keeps its request ID past the retry window and across other saves', async () => {
  await withSession(async ({ page, agent }) => {
    await page.goto(new URL('/places/pl-02', page.url()).href, { waitUntil: 'networkidle' });
    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.questions.ask') {
        dropped++;
        await route.fetch();
        await route.abort('aborted');
        return;
      }
      await route.continue();
    });
    const ask = async (text) => {
      await page.click('[data-testid="ask-question-btn"]');
      await page.fill('[data-testid="question-input"]', text);
      await page.click('[data-testid="question-submit"]');
    };
    await ask('Do you ship motorcycles?');
    await page.waitForSelector('[data-testid="ask-question-dialog"] .cp-banner.error:not([hidden])');
    await page.click('[data-testid="ask-question-dialog"] >> text=Cancel');
    await refreshOnFocus(page); // the first question committed, so the page needs the newer version
    await ask('Is there a weekend surcharge?');
    await waitForBanner(page, /question was posted/);
    await page.waitForTimeout(400);
    await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 10 * 60 * 1000; });
    await ask('Do you ship motorcycles?');
    await waitForBanner(page, /already posted/);
    const asked = (await agent.call('cornerpost.questions.list', { place_id: 'pl-02', limit: 50 })).questions;
    assert.equal(asked.filter((q) => q.text === 'Do you ship motorcycles?').length, 1);
  });
});

test('A note save checked against an older read cannot overwrite a newer note', async () => {
  await withSession(async ({ page, agent }) => {
    await page.goto(new URL('/lists/lst-1', page.url()).href, { waitUntil: 'networkidle' });
    const input = '[data-testid="item-note-input-pl-01"]';
    await page.fill(input, 'Draft from this page');
    let release;
    let seen;
    const held = new Promise((resolve) => { release = resolve; });
    const reading = new Promise((resolve) => { seen = resolve; });
    let holding = true;
    await page.route('**/api/call', async (route) => {
      if (holding && route.request().postDataJSON().name === 'cornerpost.lists.get') {
        holding = false;
        const response = await route.fetch();
        seen();
        await held;
        await route.fulfill({ response });
        return;
      }
      await route.continue();
    });
    await page.click('[data-testid="save-note-btn-pl-01"]');
    await reading;
    const version = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.item.note', { list_id: 'lst-1', place_id: 'pl-01', note: 'Written by the other session', request_id: 'ooo-1', expected_version: version });
    // Another read lets the page see the newer version before the older one arrives.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(800);
    release();
    await waitForBanner(page, /changed in another session/);
    const note = (await agent.call('cornerpost.lists.get', { list_id: 'lst-1' })).list.items.find((x) => x.place.place_id === 'pl-01').note;
    assert.equal(note, 'Written by the other session');
  });
});

test('Open edit forms (review update, private note, list rename) cannot commit epoch-1 drafts after env.reset', async () => {
  await withSession(async ({ host, page, infra, agent }) => {
    // 1. Edit existing review on /places/pl-03/review (rv-ana-01)
    await page.goto(host.url + '/places/pl-03/review', { waitUntil: 'networkidle' });
    const origReview = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-ana-01' })).review;
    await page.click('.cp-star-pick[data-star="2"]');
    await page.fill('[data-testid="review-text-input"]', 'Epoch-1 edit leaked into epoch 2!');

    let snap = await infra.call('env.snapshot');
    let reset = await infra.call('env.reset', { expected_version: snap.version });
    assert.equal(reset.version.epoch, 2);

    await page.click('[data-testid="review-submit-btn"]');
    await waitForBanner(page, /session was reset/i);
    await page.waitForSelector('[data-testid="banner-refresh"]');
    // Clicking Save again without refreshing must stay blocked
    await page.click('[data-testid="review-submit-btn"]');
    await waitForBanner(page, /session was reset/i);
    const revAfter = await agent.call('cornerpost.reviews.get', { review_id: 'rv-ana-01' });
    assert.deepEqual(revAfter.version, { epoch: 2, revision: 0 });
    assert.equal(revAfter.review.rating, origReview.rating);
    assert.equal(revAfter.review.text, origReview.text);

    // 2. Edit private note on /lists/lst-1 without refreshing after reset
    await page.goto(host.url + '/lists/lst-1', { waitUntil: 'networkidle' });
    const origList = (await agent.call('cornerpost.lists.get', { list_id: 'lst-1' })).list;
    const origNote = origList.items.find((x) => x.place.place_id === 'pl-01').note;
    await page.fill('[data-testid="item-note-input-pl-01"]', 'Epoch-2 private note leaked into epoch 3!');
    await page.fill('[data-testid="rename-list-input"]', 'Epoch-2 rename leaked into epoch 3');

    snap = await infra.call('env.snapshot');
    reset = await infra.call('env.reset', { expected_version: snap.version });
    assert.equal(reset.version.epoch, 3);

    await page.click('[data-testid="save-note-btn-pl-01"]');
    await waitForBanner(page, /session was reset/i);
    await page.waitForSelector('[data-testid="banner-refresh"]');

    // 3. List rename on the same stale epoch-2 page must also be blocked with the reset banner intact
    await page.click('[data-testid="save-list-meta-btn"]');
    await waitForBanner(page, /session was reset/i);
    await page.waitForSelector('[data-testid="banner-refresh"]');

    const listAfter = await agent.call('cornerpost.lists.get', { list_id: 'lst-1' });
    assert.deepEqual(listAfter.version, { epoch: 3, revision: 0 });
    assert.equal(listAfter.list.name, origList.name);
    assert.equal(listAfter.list.items.find((x) => x.place.place_id === 'pl-01').note, origNote);

    // 4. Editing a review created in epoch 3 (absent after reset to epoch 4) also surfaces the reset banner
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    await page.click('.cp-star-pick[data-star="5"]');
    await page.fill('[data-testid="review-text-input"]', 'Created in epoch 3');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="review-text-input"]');
    await page.fill('[data-testid="review-text-input"]', 'Edited in epoch 3 before reset');

    snap = await infra.call('env.snapshot');
    reset = await infra.call('env.reset', { expected_version: snap.version });
    assert.equal(reset.version.epoch, 4);

    await page.click('[data-testid="review-submit-btn"]');
    await waitForBanner(page, /session was reset/i);
    await page.waitForSelector('[data-testid="banner-refresh"]');
    const pl02After = await agent.call('cornerpost.places.get', { place_id: 'pl-02' });
    assert.deepEqual(pl02After.version, { epoch: 4, revision: 0 });
    assert.equal(pl02After.place.my_review_id, null);
  });
});

test('A lost acknowledgement on a review photo update does not duplicate the photo after two minutes', async () => {
  await withSession(async ({ host, page, agent, consoleErrors }) => {
    await page.goto(host.url + '/places/pl-03/review', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="review-photo-file"]');
    const before = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-ana-01' })).review;
    assert.equal(before.photos.length, 0);

    let dropped = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (dropped === 0 && body.name === 'cornerpost.reviews.update') {
        dropped++;
        await route.fetch();
        await route.fulfill({ status: 400, json: { error: 'Request timed out' } });
        return;
      }
      await route.continue();
    });

    await page.setInputFiles('[data-testid="review-photo-file"]', path.join(APP, 'assets/review-mov-02.jpg'));
    await page.fill('[data-testid="review-photo-caption"]', 'Uploaded driveway photo');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForSelector('.cp-banner.error:not([hidden])');
    assert.equal(dropped, 1);

    // First attempt committed on Core (1 photo attached) despite the timeout response
    const afterFirst = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-ana-01' })).review;
    assert.equal(afterFirst.photos.length, 1);

    // Simulate >2 minutes elapsed AND an intervening write in another session
    const vNow = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.create', { name: 'Intervening List', request_id: 'photo-retry-other', expected_version: vNow });
    await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 180 * 1000; });

    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-03$/);
    await waitForBanner(page, /already saved/i);

    const afterRetry = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-ana-01' })).review;
    assert.equal(afterRetry.photos.length, 1, 'Retrying a lost-ack review photo update must not attach a duplicate photo');
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((t) => !t.includes('400 (Bad Request)')));
  });
});

test('Save to List "Or create a new list" rejects an existing list name instead of silently adding to it', async () => {
  await withSession(async ({ host, page, agent }) => {
    await page.goto(host.url + '/places/pl-03', { waitUntil: 'networkidle' });
    await page.click('[data-testid="save-to-list-btn"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]');

    // Exact existing name and case-variant existing name must both be rejected without mutating lst-1
    for (const dupName of ['Car shipping shortlist', 'car shipping shortlist']) {
      await page.fill('[data-testid="save-new-list-name"]', dupName);
      await page.click('[data-testid="save-list-submit"]');
      const errText = await page.textContent('[data-testid="save-to-list-dialog"] .cp-banner.error:not([hidden])');
      assert.match(errText, /already exists/i);
    }

    const lst1 = (await agent.call('cornerpost.lists.get', { list_id: 'lst-1' })).list;
    assert.equal(lst1.items.some((it) => it.place_id === 'pl-03'), false, 'Existing list must not gain pl-03');

    // Neighboring case: a lost response on lists.create inside Save-to-List still replays cleanly on retry
    let droppedCreate = 0;
    await page.route('**/api/call', async (route) => {
      const body = route.request().postDataJSON();
      if (droppedCreate === 0 && body.name === 'cornerpost.lists.create' && body.arguments.name === 'Fresh Retry List') {
        droppedCreate++;
        await route.fetch();
        await route.abort('aborted');
        return;
      }
      await route.continue();
    });
    await page.fill('[data-testid="save-new-list-name"]', 'Fresh Retry List');
    await page.click('[data-testid="save-list-submit"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"] .cp-banner.error:not([hidden])');
    assert.equal(droppedCreate, 1);

    await page.click('[data-testid="save-list-submit"]');
    await page.waitForSelector('[data-testid="save-to-list-dialog"]', { state: 'detached' });
    await waitForBanner(page, /Saved Pacific Crest Moving Co\. to your list/);
    const created = (await agent.call('cornerpost.lists.list', {})).lists.filter((l) => l.name === 'Fresh Retry List');
    assert.equal(created.length, 1);
    const createdDetail = (await agent.call('cornerpost.lists.get', { list_id: created[0].list_id })).list;
    assert.deepEqual(createdDetail.items.map((it) => it.place_id), ['pl-03']);
  });
});
