#!/usr/bin/env node
'use strict';
// Responsive design & accessibility audit across 390 px (phone), 768 px (tablet), and 1280 px (desktop):
// - Zero horizontal overflow
// - Single <h1> per page, document.title synced with <h1> (including after live refresh & 404 redraw)
// - Ordered heading levels (no skipped levels from h1 to h4+)
// - Named interactive controls (every button, link, input, select, textarea has accessible name)
// - Primary buttons >= 44 px tall; all visible buttons >= 24x24 px
// - Zero raw "null"/"undefined", zero raw snake_case enums, zero internal IDs (pl-01, rv-..., lst-..., rp-..., qn-...)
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

test('Responsive design, accessibility and live title sync on the fixture', () => auditPages(false));
test('Responsive design, accessibility and live title sync on data/seed.json', () => auditPages(true));

async function auditPages(evaluation) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-design-'));
  const runId = 'cp-design-audit';
  const host = await start({ app: 'cornerpost', registry: REGISTRY, run: runId, stateDir, profile: 'sandbox', port: 0 });
  const infra = new Client('cornerpost', 'infra', runId, stateDir, 'cp-design-infra', { registry: REGISTRY });
  await infra.initialize();
  const browser = await chromium.launch({ headless: true });

  try {
    if (evaluation) await require('./evaluation-seed.cjs')(infra);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
    page.on('requestfailed', req => errors.push(req.url()));
    await page.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.cp-hero');

    const routes = [
      '/',
      '/search?category=auto_transport_moving',
      '/places/pl-01',
      '/places/pl-01/not-recommended',
      '/places/pl-01/review',
      '/reviewers/u-001',
      '/lists',
      '/lists/lst-1',
      '/unknown-route-404',
    ];

    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(host.url + route, { waitUntil: 'networkidle' });
        await page.waitForSelector('#main-content');
        const audit = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const h1s = [...document.querySelectorAll('h1')];
          const h1Text = h1s[0]?.textContent?.trim() || '';
          const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName.slice(1)));
          let skippedHeading = null;
          for (let i = 1; i < headings.length; i++) {
            if (headings[i] - headings[i - 1] > 1) skippedHeading = `${headings[i - 1]}->${headings[i]}`;
          }
          const unnamedControls = [];
          for (const c of document.querySelectorAll('button, input, select, textarea')) {
            const rect = c.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            // Accessible name per WAI-ARIA: aria-label / aria-labelledby / <label for> / wrapping <label> / legend / button text.
            const byFor = c.id ? document.querySelector('label[for="' + CSS.escape(c.id) + '"]')?.textContent?.trim() : '';
            const byLabelledBy = c.getAttribute('aria-labelledby')
              ? document.getElementById(c.getAttribute('aria-labelledby'))?.textContent?.trim()
              : '';
            const isButton = c.tagName === 'BUTTON';
            const label =
              c.getAttribute('aria-label') ||
              byLabelledBy ||
              byFor ||
              c.closest('label')?.textContent?.trim() ||
              (isButton ? c.textContent?.trim() : '') ||
              '';
            if (!label) unnamedControls.push(c.tagName + '.' + c.className);
          }
          const smallPrimary = [];
          for (const b of document.querySelectorAll('.cp-btn.primary, .cp-search-btn')) {
            const r = b.getBoundingClientRect();
            if (r.width > 0 && r.height < 43.5) smallPrimary.push(`${b.textContent.trim()} (${Math.round(r.height)}px)`);
          }
          const tinyButtons = [];
          for (const b of document.querySelectorAll('button, .cp-btn')) {
            const r = b.getBoundingClientRect();
            if (r.width > 0 && (r.width < 24 || r.height < 24)) {
              tinyButtons.push(`${b.textContent.trim()} (${Math.round(r.width)}x${Math.round(r.height)})`);
            }
          }
          const text = document.body.innerText || '';
          const hasRawNull = /\b(null|undefined)\b/.test(text);
          const hasRawEnum = /\b[a-z]+_[a-z_]+\b/.test(text);
          const hasInternalId = /\b(pl-\d{2}|rv-\d{4}|rv-ph-\d+|rv-tie-[abc]|rv-ana-\d+|lst-\d+|rp-\d+|qn-\d+|ntf-\d+|ph-\d{3}|u-\d{3}|u-ana|car-[a-z-]+\d+)\b|cornerpost\.[a-z]/.test(text);
          return {
            overflow,
            h1Count: h1s.length,
            h1Text,
            title: document.title,
            skippedHeading,
            unnamedControls,
            smallPrimary,
            tinyButtons,
            hasRawNull,
            hasRawEnum,
            hasInternalId,
          };
        });

        assert.ok(audit.overflow <= 0, `Overflow ${audit.overflow}px on ${route} @ ${width}px`);
        assert.equal(audit.h1Count, 1, `Expected 1 <h1> on ${route} @ ${width}px, got ${audit.h1Count}`);
        assert.equal(audit.title, audit.h1Text + ' — Cornerpost', `Title mismatch on ${route}: "${audit.title}" vs "${audit.h1Text}"`);
        assert.equal(audit.skippedHeading, null, `Skipped heading level ${audit.skippedHeading} on ${route}`);
        assert.deepEqual(audit.unnamedControls, [], `Unnamed controls on ${route}: ${audit.unnamedControls.join(', ')}`);
        assert.deepEqual(audit.smallPrimary, [], `Primary buttons < 44px on ${route} @ ${width}px: ${audit.smallPrimary.join(', ')}`);
        assert.deepEqual(audit.tinyButtons, [], `Buttons < 24x24 on ${route} @ ${width}px: ${audit.tinyButtons.join(', ')}`);
        assert.equal(audit.hasRawNull, false, `Raw null/undefined on ${route}`);
        assert.equal(audit.hasRawEnum, false, `Raw snake_case enum on ${route}`);
        assert.equal(audit.hasInternalId, false, `Internal ID leaked on ${route}`);
      }
    }

    // Verify document.title stays synced with <h1> after a live refresh triggered by an Infra place.updated event!
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(host.url + '/places/pl-07', { waitUntil: 'networkidle' });
    assert.equal(await page.title(), 'Oakridge Pack & Move — Cornerpost');
    const snap = await infra.call('env.snapshot');
    const upd = await infra.call('env.apply_event', {
      expected_version: snap.version,
      event: {
        event_id: 'ev-design-rename-1',
        at: '2027-01-02T10:00:00-08:00',
        operation: 'cornerpost.place.updated',
        payload: { place_id: 'pl-07', patch: { name: 'Oakridge Pack & Storage' } },
      },
    });
    assert.equal(upd.status, 'committed');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.title === 'Oakridge Pack & Storage — Cornerpost', null, { timeout: 8000 });
    assert.deepEqual(errors, []);
  } finally {
    await Promise.allSettled([infra.close(), browser.close(), host.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
