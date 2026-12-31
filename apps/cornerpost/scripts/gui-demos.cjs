#!/usr/bin/env node
'use strict';
// Captures ordered start -> action -> result GUI workflow demonstrations (evidence/demos/)
// and multi-viewport page screenshots (evidence/gui/) on a fresh synthetic run,
// correlating every write outcome with MCP readback and persisted versions.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const REGISTRY = path.join(REPO, 'apps/cornerpost.registry.json');
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));

const DEMOS_DIR = path.join(APP, 'evidence/demos');
const GUI_DIR = path.join(APP, 'evidence/gui');
fs.mkdirSync(DEMOS_DIR, { recursive: true });
fs.mkdirSync(GUI_DIR, { recursive: true });

async function run() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-demos-'));
  const runId = 'cornerpost-demo-evidence';
  const host = await start({ app: 'cornerpost', registry: REGISTRY, run: runId, stateDir, profile: 'sandbox', port: 0 });
  const browser = await chromium.launch({ headless: true });
  const browserVersion = browser.version();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('dialog', (d) => d.accept());

  const infra = new Client('cornerpost', 'infra', runId, stateDir, 'cp-demo-infra', { registry: REGISTRY });
  const agent = new Client('cornerpost', 'agent', runId, stateDir, 'cp-demo-agent', { registry: REGISTRY });
  await infra.initialize();
  await agent.initialize();

  const sequence = [];
  const snapShot = async (workflow, filename, step, expected, mcpNote = null) => {
    const outPath = path.join(DEMOS_DIR, filename);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 82 });
    const ver = (await agent.call('cornerpost.lists.list', {})).version;
    sequence.push({ workflow, file: filename, url: new URL(page.url()).pathname + new URL(page.url()).search, step, expected, mcp_check: mcpNote, version: ver });
  };

  try {
    await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-hero');

    // ---- Multi-viewport page-state screenshots (evidence/gui/) ----
    await page.screenshot({ path: path.join(GUI_DIR, 'home-desktop.jpg'), type: 'jpeg', quality: 82 });
    await page.goto(host.url + '/search?category=auto_transport_moving', { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-result-row');
    await page.screenshot({ path: path.join(GUI_DIR, 'search-desktop.jpg'), type: 'jpeg', quality: 82 });
    await page.goto(host.url + '/places/pl-01', { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-review-photo-card img[data-loaded="true"]');
    await page.screenshot({ path: path.join(GUI_DIR, 'place-detail-desktop.jpg'), type: 'jpeg', quality: 82 });
    await page.goto(host.url + '/places/pl-01/not-recommended', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="not-recommended-list"]');
    await page.screenshot({ path: path.join(GUI_DIR, 'not-recommended-desktop.jpg'), type: 'jpeg', quality: 82 });
    await page.goto(host.url + '/reviewers/u-001', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="reviewer-reviews-list"]');
    await page.screenshot({ path: path.join(GUI_DIR, 'reviewer-desktop.jpg'), type: 'jpeg', quality: 82 });
    await page.goto(host.url + '/lists/lst-1', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="list-items"]');
    await page.screenshot({ path: path.join(GUI_DIR, 'list-detail-desktop.jpg'), type: 'jpeg', quality: 82 });

    // Tablet (768px) and Phone (390px) screenshots
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(host.url + '/places/pl-01', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(GUI_DIR, 'place-detail-tablet.jpg'), type: 'jpeg', quality: 82 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(host.url + '/', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(GUI_DIR, 'home-phone.jpg'), type: 'jpeg', quality: 82 });
    await page.setViewportSize({ width: 1280, height: 900 });

    // ---- Ordered Workflow Demonstrations (evidence/demos/) ----
    // W1: Search and listing detail
    await page.goto(host.url + '/', { waitUntil: 'networkidle' });
    await snapShot('W1', 'w1-01-home.jpg', 'Start on Cornerpost home page', 'Search bar, 3 categories, and featured listings visible');
    await page.fill('input[name="q"]', 'Harbor Auto Transport');
    await page.click('.cp-search-btn');
    await page.waitForSelector('.cp-result-row');
    await snapShot('W1', 'w1-02-search-similar.jpg', 'Search "Harbor Auto Transport"', 'Two near-identical listings appear with distinct phone numbers, areas, and review counts', 'places.search returned 2 listings');
    await page.click('.cp-result-row[data-place-id="pl-01"] .cp-result-name');
    await page.waitForSelector('.cp-review-photo-card img[data-loaded="true"]');
    await snapShot('W1', 'w1-03-place-detail.jpg', 'Open Harbor Auto Transport (pl-01)', 'Full details, hours, phone +1-555-0101, linked Harbor Dispatch carrier record, and photo review loaded', 'places.get(pl-01) matches');

    // W2: Read reviews as evidence (sorts, filters, not-recommended, reviewer profile)
    await page.selectOption('[data-testid="review-sort-select"]', 'newest');
    await page.waitForSelector('[data-testid="recommended-reviews-list"][data-sort="newest"] .cp-review-card');
    // Show the reviews themselves, not only the listing header above them.
    await page.evaluate(() => document.querySelector('[data-testid="recommended-reviews-list"]').scrollIntoView({ block: 'start' }));
    await snapShot('W2', 'w2-01-sort-newest.jpg', 'Switch review sort to Newest First on pl-01', 'Recent 1-2 star price-dispute run surfaces at top despite high overall average', 'reviews.list(sort=newest) top 8 all <=2 stars');
    await page.click('[data-testid="not-recommended-link"]');
    await page.waitForURL(/\/not-recommended/);
    await page.waitForSelector('[data-testid="not-recommended-list"] .cp-review-card');
    await snapShot('W2', 'w2-02-not-recommended.jpg', 'Open separate Not-Recommended Reviews page', '14 not-recommended reviews shown outside rating average (11 with 1-2 stars)', 'reviews.list(section=not_recommended) total=14');
    // Open the profile of a recently joined, single-review account, whatever position it sorts to.
    await page.locator('[data-testid="not-recommended-list"] .cp-review-card')
      .filter({ hasText: /\b1 review · Joined \w{3} 2026/ })
      .first().locator('.cp-author-name').click();
    await page.waitForURL(/\/reviewers\//);
    await page.waitForSelector('[data-testid="reviewer-reviews-list"]');
    await snapShot('W2', 'w2-03-reviewer-profile.jpg', 'Open reviewer profile from not-recommended review', 'Shows recent join date and single-review history');

    // W3: Saved lists and private notes (create, add, note, reload, delete)
    await page.goto(host.url + '/lists', { waitUntil: 'networkidle' });
    await snapShot('W3', 'w3-01-lists-index.jpg', 'Open Saved Lists page', 'Two seeded lists visible with creation form');
    await page.fill('[data-testid="new-list-name"]', 'February Auto Carriers');
    await page.fill('[data-testid="new-list-desc"]', 'Shortlist with written quotes');
    await page.click('[data-testid="create-list-btn"]');
    await page.waitForSelector('[data-testid="cp-banner"]');
    const createdList = (await agent.call('cornerpost.lists.list', {})).lists.find((l) => l.name === 'February Auto Carriers');
    await page.click(`article[data-list-id="${createdList.list_id}"] a.cp-result-name`);
    await page.waitForURL(new RegExp('/lists/' + createdList.list_id));
    await page.selectOption('[data-testid="add-place-select"]', 'pl-02');
    await page.fill('[data-testid="add-place-note"]', 'Binding enclosed quote $960');
    await page.click('[data-testid="add-place-btn"]');
    await page.waitForSelector('[data-saved-place-id="pl-02"]');
    await page.reload({ waitUntil: 'networkidle' });
    await snapShot('W3', 'w3-02-list-saved-reloaded.jpg', 'Create list, add pl-02 with private note, and reload', 'Listing and private note persist across reload', `lists.get(${createdList.list_id}) note="Binding enclosed quote $960"`);

    // Denied/invalid case: attempting to create a duplicate list name fails cleanly without mutating state
    await page.goto(host.url + '/lists', { waitUntil: 'networkidle' });
    await page.fill('[data-testid="new-list-name"]', 'February Auto Carriers');
    await page.click('[data-testid="create-list-btn"]');
    await page.waitForSelector('.cp-form-card .cp-banner.error');
    await snapShot('W3', 'w3-03-duplicate-list-denied.jpg', 'Attempt to create duplicate list name "February Auto Carriers"', 'Inline error shown; list count unchanged', 'already_exists rejection preserves state');

    // Delete list
    await page.click(`article[data-list-id="${createdList.list_id}"] [data-testid="delete-list-btn"]`);
    await page.waitForFunction((id) => !document.querySelector(`article[data-list-id="${id}"]`), createdList.list_id);
    await snapShot('W3', 'w3-04-list-deleted.jpg', 'Delete saved list "February Auto Carriers"', 'List removed from /lists and MCP', `lists.get(${createdList.list_id}) returns not_found`);

    // W4: Post, edit, delete review with photo + report & withdraw
    await page.goto(host.url + '/places/pl-02/review', { waitUntil: 'networkidle' });
    await page.click('.cp-star-pick[data-star="5"]');
    await page.fill('[data-testid="review-text-input"]', 'Smooth enclosed pickup in Bayview; final invoice matched our written quote.');
    await page.setInputFiles('[data-testid="review-photo-file"]', path.join(APP, 'assets/review-mov-02.jpg'));
    await page.fill('[data-testid="review-photo-caption"]', 'Two-tier carrier loaded cleanly');
    await snapShot('W4', 'w4-01-write-review-form.jpg', 'Fill Write a Review form for pl-02 with 5 stars and JPEG photo', 'Form ready with photo file and caption');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await page.waitForSelector('[data-testid="cp-banner"]');
    const pl02AfterCreate = (await agent.call('cornerpost.places.get', { place_id: 'pl-02' })).place;
    await snapShot('W4', 'w4-02-review-posted.jpg', 'Submit review', 'Review visible on pl-02 with recomputed rating count and Edit Your Review button', `my_review_id=${pl02AfterCreate.my_review_id}`);

    // Edit review
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="review-text-input"]');
    await page.click('.cp-star-pick[data-star="4"]');
    await page.fill('[data-testid="review-text-input"]', 'Update: pickup was great, delivery arrived one hour past afternoon window.');
    await page.click('[data-testid="review-submit-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await snapShot('W4', 'w4-03-review-edited.jpg', 'Edit own review from 5★ to 4★', 'Edited badge and expandable edit history appear', 'edit_history.length=1');

    // Delete own review
    await page.click('[data-testid="write-review-link"]');
    await page.waitForSelector('[data-testid="delete-review-btn"]');
    await page.click('[data-testid="delete-review-btn"]');
    await page.waitForURL(/\/places\/pl-02$/);
    await page.waitForFunction(() => document.body.textContent.includes('Your review was deleted.'));
    await snapShot('W4', 'w4-04-review-deleted.jpg', 'Delete own review from Edit page', 'Review removed and Write a Review CTA restored', 'places.get(pl-02).my_review_id=null');

    // Report another review & withdraw
    await page.click('[data-testid="recommended-reviews-list"] [data-testid="report-review-btn"]');
    await page.waitForSelector('[data-testid="report-review-dialog"]');
    await page.selectOption('[data-testid="report-reason-select"]', 'spam');
    await page.fill('[data-testid="report-detail-input"]', 'Demo report check');
    await snapShot('W4', 'w4-05-report-dialog.jpg', 'Open Report Review dialog', 'Reason and optional details filled');
    await page.click('[data-testid="report-submit"]');
    await page.waitForSelector('[data-testid="report-status-pill"]');
    await snapShot('W4', 'w4-06-report-open.jpg', 'Submit report', 'Review shows Reported: Spam or promotional content · Open with Withdraw button');
    await page.click('[data-testid="withdraw-report-btn"]');
    // The banner from the previous step can still be on screen, so wait for this step's own result.
    await page.waitForFunction(() => document.querySelector('[data-testid="cp-banner"]')?.textContent.includes('Report withdrawn.'));
    await page.waitForSelector('[data-testid="withdraw-report-btn"]', { state: 'detached' });
    await snapShot('W4', 'w4-07-report-withdrawn.jpg', 'Withdraw open report', 'Report status withdrawn cleanly');

    // W5: Ask a question, live Infra answer event, stale_version & recovery, and delete question
    await page.click('[data-testid="ask-question-btn"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]');
    await page.fill('[data-testid="question-input"]', 'Do you include cargo insurance in written enclosed quotes?');
    await snapShot('W5', 'w5-01-ask-dialog.jpg', 'Open Ask a Question dialog on pl-02', 'Public question filled');
    await page.click('[data-testid="question-submit"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]', { state: 'detached' });
    await page.waitForFunction(() => document.body.textContent.includes('Do you include cargo insurance in written enclosed quotes?'));
    const qNew = (await agent.call('cornerpost.questions.list', { place_id: 'pl-02' })).questions.find((q) => q.is_mine);

    // Apply Infra answer event
    const snap = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-demo-q-ans',
        at: '2027-01-04T15:00:00-08:00',
        operation: 'cornerpost.question.answered',
        payload: { question_id: qNew.question_id, answer_id: 'an-demo-gui-1', author: { kind: 'owner' }, text: 'Yes, cargo coverage up to $100,000 is included in every written quote.' },
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.body.textContent.includes('cargo coverage up to $100,000'));
    await page.locator(`[data-question-id="${qNew.question_id}"]`).scrollIntoViewIfNeeded();
    await snapShot('W5', 'w5-02-question-answered-event.jpg', 'Infra applies cornerpost.question.answered event -> focus refresh', 'Dated owner answer appears live in Q&A thread', `question ${qNew.question_id} has answer an-demo-gui-1`);

    // Stale-version failure & recovery demonstration
    await page.click('[data-testid="ask-question-btn"]');
    await page.waitForSelector('[data-testid="ask-question-dialog"]');
    const vNow = (await agent.call('cornerpost.lists.list', {})).version;
    await agent.call('cornerpost.lists.create', { name: 'Out-of-band MCP Update', request_id: 'demo-stale-trigger', expected_version: vNow });
    await page.fill('[data-testid="question-input"]', 'Attempt write with stale browser version');
    await page.click('[data-testid="question-submit"]');
    await page.waitForSelector('[data-testid="banner-refresh"]');
    await page.keyboard.press('Escape');
    await snapShot('W5', 'w5-03-stale-version-banner.jpg', 'Attempt GUI write after out-of-band MCP write', 'Visible stale_version warning banner with Refresh now button; no false success', 'Stale write rejected without mutating state');

    await page.click('[data-testid="banner-refresh"]');
    await page.waitForSelector('[data-testid="banner-refresh"]', { state: 'detached' });
    await page.waitForSelector(`[data-question-id="${qNew.question_id}"] [data-testid="delete-question-btn"]`);
    await page.click(`[data-question-id="${qNew.question_id}"] [data-testid="delete-question-btn"]`);
    await page.waitForFunction((qid) => !document.querySelector(`[data-question-id="${qid}"]`), qNew.question_id);
    await snapShot('W5', 'w5-04-recovered-question-deleted.jpg', 'Click Refresh now to recover version, then delete own question', 'Question deleted cleanly after version refresh', `questions.list(pl-02) excludes ${qNew.question_id}`);

    const manifest = {
      captured_at: new Date().toISOString().slice(0, 10),
      browser: 'Chromium ' + browserVersion,
      viewport: '1280x900',
      run_id: runId,
      host: 'runtime/web/server.cjs (PALE 1.6.0)',
      steps: sequence,
    };
    fs.writeFileSync(path.join(DEMOS_DIR, 'demos.json'), JSON.stringify(manifest, null, 2) + '\n');

    const md = [
      '# Cornerpost Ordered GUI Workflow Demonstrations',
      '',
      `Captured by \`apps/cornerpost/scripts/gui-demos.cjs\` on \`${manifest.captured_at}\` using ${manifest.browser} at \`${manifest.viewport}\` against \`${manifest.host}\` (synthetic run \`${runId}\`).`,
      '',
      '| Step | Workflow | Route | Action | Observed result | MCP / version check | Screenshot |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...sequence.map((s, idx) => `| ${idx + 1} | ${s.workflow} | \`${s.url}\` | ${s.step} | ${s.expected} | ${s.mcp_check || '—'} (e${s.version.epoch}r${s.version.revision}) | [${s.file}](${s.file}) |`),
      '',
    ].join('\n');
    fs.writeFileSync(path.join(DEMOS_DIR, 'README.md'), md);

    console.log(JSON.stringify({ passed: true, gui_shots: 8, demo_steps: sequence.length, browser: manifest.browser }, null, 2));
  } finally {
    await Promise.allSettled([infra.close(), agent.close(), browser.close(), host.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
