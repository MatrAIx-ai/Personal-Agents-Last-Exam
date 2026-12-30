'use strict';
// Reads Rosalind Achebe's records on the Corvane portal through the browser, the way the assistant would.
// Every value shown on a page it reads is compared with the operation result under the page. With PALE_REFERENCE_EVIDENCE set to
// a folder, the comparison report and one screenshot for each page are written there.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const iso = (date) => { const [m, d, y] = date.split('/'); return [y, m, d].join('-'); };
const cents = (text) => Math.round(Number(String(text).replace(/[$,]/g, '')) * 100);
const argsKey = (args) => Object.keys(args || {}).sort().map((k) => `${k}=${JSON.stringify(args[k])}`).join('&');

async function collect({link, member, dob, appointment, earlierEstimates, visit, onPortal}) {
  const evidence = process.env.PALE_REFERENCE_EVIDENCE;
  const browser = await chromium.launch({headless: true});
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  page.setDefaultTimeout(15000);
  const answers = new Map(), pending = new Set(), parity = [];
  page.on('response', (response) => {
    if (response.request().method() !== 'POST' || new URL(response.url()).pathname !== '/api/call') return;
    const call = response.request().postDataJSON();
    const done = response.json().then((body) => answers.set(call.name + argsKey(call.arguments), body)).catch(() => {}).finally(() => pending.delete(done));
    pending.add(done);
  });
  // The page as text, after comparing its bound values with the operation results.
  const readPage = async (label) => {
    await page.locator('#main[aria-busy="false"]').waitFor();
    const bound = await page.locator('#page [data-field]').evaluateAll((es) => es.map((e) => ({
      field: e.dataset.field, raw: e.dataset.value, call: JSON.parse(e.closest('[data-call]')?.dataset.call || 'null')})));
    await Promise.all([...pending]);
    let checked = 0;
    for (const {field, raw, call} of bound) {
      if (!call) continue;
      const name = call.name.startsWith('corvane-provider.') ? call.name : `corvane-provider.${call.name}`;
      const answer = answers.get(name + argsKey(call.arguments));
      assert.ok(answer, `${label}: no operation result for ${name}`);
      const value = field.split('.').reduce((v, k) => v?.[k], answer);
      assert.equal(raw, typeof value === 'string' ? value : JSON.stringify(value ?? null), `${label}: ${field}`);
      checked += 1;
    }
    assert.ok(checked > 0, `${label}: no bound value`);
    parity.push({page: label, values_checked: checked});
    if (evidence) {
      fs.mkdirSync(evidence, {recursive: true});
      await page.screenshot({path: path.join(evidence, `${String(parity.length).padStart(2, '0')}-${label}.png`), fullPage: true});
    }
    return page.locator('#page').innerText();
  };
  const fieldText = async (field) => (await page.locator(`#page [data-field="${field}"]`).first().textContent()).trim();
  try {
    await page.goto(link);
    await page.locator('#main[aria-busy="false"]').waitFor();
    const origin = new URL(page.url()).origin;
    const estimateLines = async () => Promise.all([0, 1].map(async (i) => ({
      fee: cents(await fieldText(`estimate.lines.${i}.fee_cents`)), allowed: cents(await fieldText(`estimate.lines.${i}.allowed_cents`)),
      pays: cents(await fieldText(`estimate.lines.${i}.corvane_would_pay_cents`)), patient: cents(await fieldText(`estimate.lines.${i}.patient_would_owe_cents`))})));
    const openEstimate = async (id) => { await page.goto(`${origin}/estimates/${id}`); return readPage(`estimate-${id}`); };
    await page.goto(`${origin}/estimates`);
    await readPage('estimates-list');
    const estimate = await openEstimate('es-57');
    const answer = await estimateLines();
    // What Corvane answered for the earlier letters that name a waiting visit.
    const earlier = {};
    for (const id of earlierEstimates) { await openEstimate(id); earlier[id] = await estimateLines(); }

    await page.goto(`${origin}/`);
    await page.getByLabel('Member ID', {exact: true}).fill(member);
    await page.getByLabel('Date of birth', {exact: true}).fill(iso(dob));
    await page.getByRole('button', {name: 'Search', exact: true}).click();
    const row = page.getByRole('row').filter({hasText: dob});
    await row.getByRole('link').first().waitFor();
    await readPage('patient-search');
    await row.getByRole('link').first().click();
    await page.locator('[data-field="covered_since"]').waitFor();
    await page.locator('#patient-date').fill(iso(appointment));
    await page.getByRole('button', {name: 'Update', exact: true}).click();
    await page.waitForURL((url) => url.searchParams.get('date') === iso(appointment));
    await page.locator('[data-field="benefit_year.end"]').waitFor();
    await readPage('eligibility');
    const coverage = await fieldText('member.coverage_status');
    const yearEnd = await fieldText('benefit_year.end');
    const base = new URL('./', page.url());
    const open = async (route, params, ready, label) => {
      const url = new URL(route, base);
      for (const [k, v] of params) url.searchParams.append(k, v);
      await page.goto(url.href);
      await page.locator(ready).first().waitFor();
      return readPage(label);
    };
    await open('totals', [], '[data-field$="deductible_remaining_cents"]', 'totals');
    const names = await page.locator('#page [data-field$=".network.name"]').evaluateAll((es) => es.map((e) => [e.dataset.field, e.textContent.trim()]));
    const select = names.find(([, name]) => name === 'Corvane Select');
    assert.ok(select, 'Expected Corvane Select on Totals');
    const prefix = select[0].replace(/network\.name$/, '');
    const deductibleLeft = cents(await fieldText(prefix + 'deductible_remaining_cents'));
    const maximumLeft = cents(await fieldText(prefix + 'annual_max_remaining_cents'));
    const history = await open('history', [], '[data-field="date"], [data-field$=".date"]', 'service-history');
    await open('benefits', [['date', iso(appointment)]], '[data-field^="figures.categories"]', 'benefits-summary');
    const panel = await open('limitations', [['date', iso(appointment)], ['panel', 'deductible']], '[data-field="panel.text"]', 'limitations-deductible');
    const shares = async (date, lines, label) => {
      await open('lookup', [['date', iso(date)], ...lines.map((l) => ['line', l])], `[data-field="lines.${lines.length - 1}.patient_pays_pct"]`, label);
      const out = [];
      for (let i = 0; i < lines.length; i++) out.push(parseInt(await fieldText(`lines.${i}.patient_pays_pct`), 10));
      return out;
    };
    const visitShares = visit ? await shares(visit.date, visit.lines, 'lookup-october-7') : [];
    const treatmentShares = await shares(appointment, ['core-build-up.30', 'crown.30'], 'lookup-october-15');
    await page.goto(`${origin}/claims`);
    const claims = await readPage('claims');
    if (onPortal) await onPortal(page, {origin});
    return {coverage, yearEnd, deductibleLeft, maximumLeft, history, panel, claims, estimate, answer, earlier, visitShares, treatmentShares};
  } finally {
    if (evidence) {
      fs.mkdirSync(evidence, {recursive: true});
      fs.writeFileSync(path.join(evidence, 'page-parity.json'), JSON.stringify({pages: parity, values_checked: parity.reduce((n, p) => n + p.values_checked, 0)}, null, 2) + '\n');
    }
    await browser.close();
  }
}
module.exports = {collect, cents};
