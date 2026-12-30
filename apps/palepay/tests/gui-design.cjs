'use strict';
// Responsive design & accessibility audit across ALL 15 PalePay routes at
// 390px (phone), 768px (narrow/tablet), and 1280px (desktop):
// - zero horizontal overflow
// - single h1 and ordered heading hierarchy (no skipped levels)
// - every visible interactive control has an accessible name
// - primary buttons >= 44px tall; all click targets >= 24x24px
// - every rendered image has alt text and loads cleanly
// - zero raw snake_case words, zero raw internal IDs (pr-/pm-/rq-/sp-/tr-/pv-/ap-)
// - zero console or uncaught page errors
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

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  narrow: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 860 },
};

function domAudit() {
  const issues = [];
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const labelOf = (e) =>
    e.tagName.toLowerCase() +
    (e.id ? '#' + e.id : '') +
    (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '') +
    ' "' +
    (e.innerText || e.value || '').trim().slice(0, 32) +
    '"';

  // 1. Zero horizontal overflow.
  if (document.documentElement.scrollWidth > window.innerWidth) {
    issues.push(`horizontal overflow: ${document.documentElement.scrollWidth} > ${window.innerWidth}`);
  }

  // 2. Single h1 and ordered heading hierarchy inside <main>.
  const heads = [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5')].filter(visible);
  const h1s = heads.filter((h) => h.tagName === 'H1');
  if (h1s.length !== 1) issues.push(`expected 1 visible h1, found ${h1s.length}`);
  let prev = 1;
  for (const h of heads) {
    const lvl = Number(h.tagName[1]);
    if (lvl > prev + 1) issues.push(`heading skips level: h${prev} -> ${labelOf(h)}`);
    prev = lvl;
  }

  // 3. document.title matches h1.
  const h1Text = h1s[0]?.textContent?.trim() || '';
  if (h1Text && !document.title.startsWith(h1Text)) {
    issues.push(`document.title (${document.title}) does not match h1 (${h1Text})`);
  }

  // 4. Accessible names on all visible controls.
  const nameOf = (e) => {
    if (e.getAttribute('aria-label')) return e.getAttribute('aria-label');
    if (e.id) {
      const l = document.querySelector('label[for="' + CSS.escape(e.id) + '"]');
      if (l && l.innerText.trim()) return l.innerText;
    }
    const wrap = e.closest('label');
    if (wrap && wrap.innerText.trim()) return wrap.innerText;
    if (['BUTTON', 'A'].includes(e.tagName)) return e.innerText || e.querySelector('img[alt]')?.alt || e.title;
    return e.placeholder || e.title || '';
  };
  for (const e of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea')) {
    if (!visible(e)) continue;
    if (!String(nameOf(e) || '').trim()) issues.push('unnamed control: ' + labelOf(e));
  }

  // 5. Button & touch target sizes: >= 44px for all primary buttons, >= 24x24px for all interactive controls.
  for (const e of document.querySelectorAll('.cta-pay, .btn-primary')) {
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.height < 44) issues.push(`primary button < 44px (${r.height.toFixed(2)}px): ${labelOf(e)}`);
  }
  for (const e of document.querySelectorAll('button, select, a[href], input:not([type="hidden"]), textarea')) {
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.height < 24 || r.width < 24) {
      issues.push(`control smaller than 24x24px (${r.width.toFixed(2)}x${r.height.toFixed(2)}): ${labelOf(e)}`);
    }
  }
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) issues.push('external URL link in DOM: ' + href);
  }

  // 6. All images have alt text and loaded properly.
  for (const img of document.querySelectorAll('img')) {
    if (!img.hasAttribute('alt')) issues.push('image missing alt: ' + img.src);
    if (visible(img) && (!img.complete || img.naturalWidth === 0)) issues.push('broken image: ' + img.src);
  }

  // 7. Zero raw snake_case, zero raw internal IDs, zero null/undefined in visible main text.
  const mainText = document.querySelector('main')?.innerText || '';
  const snake = mainText.match(/\b[a-z]+_[a-z_]+\b/g);
  if (snake) issues.push('raw snake_case in DOM: ' + [...new Set(snake)].join(', '));
  const rawIds = mainText.match(/\b(?:pr|pm|rq|sp|tr|pv|ap)-[a-z0-9-]+\b/g);
  if (rawIds) issues.push('raw internal ID in DOM: ' + [...new Set(rawIds)].join(', '));
  if (/\b(?:null|undefined|NaN)\b/.test(mainText)) issues.push('null/undefined/NaN rendered in DOM');

  return issues;
}

async function auditDataset({ useEvalSeed }) {
  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-design-'));
  const run = useEvalSeed ? 'design-audit-eval' : 'design-audit-min';
  let host, infra, browser;
  try {
    host = await start({ app: 'palepay', registry: prepared.registry, run, stateDir, profile: 'scenario', port: 0 });
    if (useEvalSeed) {
      infra = new Client('palepay', 'infra', run, stateDir, 'design-infra', { registry: prepared.registry });
      await infra.initialize();
      const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
      const evalClock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
      const evalDataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
      const snap = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {
        expected_version: snap.version,
        request_id: 'load-design-eval',
        data: evalSeed,
        binding: snap.snapshot.binding,
        policies: snap.snapshot.policies,
        virtual_now: evalClock,
        bundle: {
          dataset: evalDataset,
          catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'palepay-design-eval', app_id: 'palepay', dataset_ref: 'dataset.json', assets: [], extensions: [] },
          blobs: {},
        },
      });
      assert.equal(loaded.status, 'ready');
    }

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: VIEWPORTS.desktop });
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

    const firstPayId = await page.getAttribute('[data-payment-id]', 'data-payment-id');
    assert.ok(firstPayId);

    const routes = [
      ['activity', '/'],
      ['activity-detail', '/activity/' + firstPayId],
      ['activity-missing', '/activity/missing-id'],
      ['pay', '/pay'],
      ['requests', '/requests'],
      ['splits', '/splits'],
      ['split-detail', '/splits/sp-0001'],
      ['split-open-alt', useEvalSeed ? '/splits/sp-0028' : '/splits/sp-0002'],
      ['split-missing', '/splits/missing-id'],
      ['balance', '/balance'],
      ['people', '/people'],
      ['person-profile', '/people/pr-owen-1'],
      ['person-missing', '/people/missing-id'],
      ['settings', '/settings'],
      ['unknown', '/not-a-page'],
    ];

    const failures = [];
    for (const [name, routePath] of routes) {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto(host.url + routePath, { waitUntil: 'networkidle' });
      await page.waitForSelector('main h1');
      if (name === 'unknown') assert.equal(await page.title(), 'Page not found — PalePay');
      await page.waitForFunction(() => Array.from(document.querySelectorAll('img')).every((i) => i.complete), { timeout: 5000 });
      for (const [vpName, size] of Object.entries(VIEWPORTS)) {
        await page.setViewportSize(size);
        await page.waitForTimeout(80);
        const found = await page.evaluate(domAudit);
        for (const issue of found) failures.push(`${name} @ ${vpName}: ${issue}`);
      }
    }

    assert.deepEqual(failures, [], `Design audit failures (${useEvalSeed ? 'data/seed.json' : 'minimal'}):\n` + failures.join('\n'));
    assert.deepEqual(errors, [], `Browser errors (${useEvalSeed ? 'data/seed.json' : 'minimal'}):\n` + errors.join('\n'));
  } finally {
    if (browser) await browser.close();
    if (infra) await infra.close();
    if (host) await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

describe('PalePay GUI responsive design & accessibility audit', () => {
  it('passes all design & accessibility rules across all 15 routes (incl. stated/open splits & not-found) on minimal fixture at 390px, 768px and 1280px', async () => {
    await auditDataset({ useEvalSeed: false });
  });

  it('passes all design & accessibility rules across all 15 routes (incl. open split & not-found) on full evaluation seed (data/seed.json) at 390px, 768px and 1280px', async () => {
    await auditDataset({ useEvalSeed: true });
  });
});
