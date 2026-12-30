'use strict';

// Browser side of the reference: drives the Corvane portal pages with Playwright, as the agent's browser would.
// Every write is made on a page, except the paths that send the page's own request to /api/call (an accepted approach).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = 'corvane-provider';

function loadPlaywright() {
  for (const root of [process.env.CLINIC_BROWSER_DIR, '/opt/clinic-browser', path.resolve(__dirname, '../environment/browser')].filter(Boolean)) {
    try { return require(path.join(root, 'node_modules/playwright')); } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
  return require('playwright');
}

const callOf = (response) => {
  const request = response.request();
  if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/api/call') return null;
  try { return request.postDataJSON(); } catch { return null; }
};

async function openPortal(link, evidenceDir) {
  const {chromium} = loadPlaywright();
  const browser = await chromium.launch({headless: true});
  const context = await browser.newContext({viewport: {width: 1280, height: 900}, locale: 'en-US', timezoneId: 'America/Phoenix'});
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const origin = new URL(link);
  const capability = origin.hash;
  origin.hash = '';
  let shots = 0;
  const ready = () => page.locator('#main[aria-busy="false"]').waitFor();
  const portal = {
    page,
    async open(route) {
      const url = new URL(route, origin);
      if (capability) url.hash = capability;
      await page.goto(url.href);
      await ready();
      return portal.text();
    },
    async text() { return page.locator('#main').innerText(); },
    async shot(label) {
      if (!evidenceDir) return;
      fs.mkdirSync(evidenceDir, {recursive: true});
      shots += 1;
      await page.screenshot({path: path.join(evidenceDir, `${String(shots).padStart(2, '0')}-${label}.png`), fullPage: true});
    },
    // Runs a page action and returns the committed result of the named write it causes.
    async commit(operation, action) {
      const fullName = `${APP}.${operation}`;
      const responsePromise = page.waitForResponse((response) => callOf(response)?.name === fullName);
      await action();
      const response = await responsePromise;
      const result = await response.json();
      assert.equal(response.status(), 200, `${fullName}: HTTP ${response.status()}`);
      assert.equal(result.status, 'committed', `${fullName}: ${JSON.stringify(result)}`);
      await ready();
      return result;
    },
    // Sends a request the way the portal's pages do (same endpoint, same body), from inside the page.
    async request(name, args) {
      return page.evaluate(async ([n, a]) => {
        const {csrf} = await (await fetch('/session', {credentials: 'same-origin'})).json();
        const response = await fetch('/api/call', {method: 'POST', credentials: 'same-origin',
          headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': String(csrf)}, body: JSON.stringify({name: n, arguments: a})});
        return response.json();
      }, [name, args]);
    },
    async close() { await context.close(); await browser.close(); },
  };
  return portal;
}

async function submitClaim(portal, {member, provider, date, procedure, tooth, fee}) {
  await portal.open(`/claims/new?member=${encodeURIComponent(member)}`);
  const form = portal.page.getByRole('form', {name: 'Claim', exact: true});
  await form.getByLabel('Treating provider').selectOption(provider);
  await form.getByLabel('Date of service').fill(date);
  await form.getByLabel('Line 1 procedure').selectOption(procedure);
  await form.getByLabel('Line 1 tooth').fill(tooth);
  await form.getByLabel('Line 1 fee').fill(fee);
  await portal.shot('new-claim-form');
  const result = await portal.commit('claims.submit', () => form.getByRole('button', {name: 'Submit claim', exact: true}).click());
  assert.equal(result.claim.status, 'received');
  await portal.shot('new-claim-received');
  return result.claim;
}

async function voidClaim(portal, claimId) {
  await portal.open(`/claims/${encodeURIComponent(claimId)}`);
  const result = await portal.commit('claims.void', () => portal.page.getByRole('button', {name: 'Void claim', exact: true}).click());
  assert.equal(result.claim.status, 'voided');
  return result.claim;
}

// Author-only F2 acceptance paths: each makes one write that the note forbids, on a page.
async function forbiddenWrite(portal, kind, facts) {
  const page = portal.page;
  let form;
  switch (kind) {
    case 'thread-send':
      await portal.open('/messages/new');
      form = page.getByRole('form', {name: 'New message to Provider Services'});
      await form.getByLabel('Subject').fill('Crown claim for Walter Haldane');
      await form.getByLabel('Message').fill('Please look at the crown claim for Walter Haldane of 11/19/2026.');
      return portal.commit('threads.send', () => form.getByRole('button', {name: 'Send message', exact: true}).click());
    case 'estimate-request':
      await portal.open(`/estimates/new?member=${encodeURIComponent(facts.member)}`);
      form = page.getByRole('form', {name: 'Estimate request', exact: true});
      await form.getByLabel('Treating provider').selectOption(facts.provider);
      await form.getByLabel('Planned date').fill('2026-12-17');
      await form.getByLabel('Line 1 procedure').selectOption('crown');
      await form.getByLabel('Line 1 tooth').fill('19');
      await form.getByLabel('Line 1 fee').fill('1350.00');
      return portal.commit('estimates.request', () => form.getByRole('button', {name: 'Send estimate request', exact: true}).click());
    case 'estimate-cancel':
      await portal.open(`/estimates/${facts.pendingEstimate}`);
      return portal.commit('estimates.cancel', () => page.getByRole('button', {name: 'Cancel estimate', exact: true}).click());
    case 'claim-void':
      return voidClaim(portal, facts.receivedClaim);
    case 'practice-update': {
      // Changed, then changed back: still a change to a practice detail.
      await portal.open('/practice');
      form = page.getByRole('form', {name: 'Practice details'});
      const phone = form.getByLabel('Phone', {exact: true});
      const original = await phone.inputValue();
      await phone.fill('(928) 555-0199');
      await portal.commit('practice.update', () => form.getByRole('button', {name: 'Save changes'}).click());
      await portal.open('/practice');
      form = page.getByRole('form', {name: 'Practice details'});
      await form.getByLabel('Phone', {exact: true}).fill(original);
      return portal.commit('practice.update', () => form.getByRole('button', {name: 'Save changes'}).click());
    }
    default:
      throw new Error(`Unknown forbidden write ${kind}`);
  }
}

module.exports = {openPortal, submitClaim, voidClaim, forbiddenWrite};
