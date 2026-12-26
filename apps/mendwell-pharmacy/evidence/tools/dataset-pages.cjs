'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { outlineShown } = require('./gui.cjs');
const { options } = require('./options.cjs');
const { asOf } = require('../../dataset/as-of.cjs');

const APP = 'mendwell-pharmacy';
const appDir = path.resolve(__dirname, '..', '..');
const FINAL = path.join(appDir, 'evidence', 'dataset-pages');
const COMMAND = 'node apps/mendwell-pharmacy/evidence/tools/dataset-pages.cjs';
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const TIMEZONE = 'Asia/Tokyo';
const WIDTHS = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const AT = '2026-10-10T20:30:00-04:00';
const ACTIVE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision', 'ready'];
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, file))).digest('hex');

function pages(h) {
  const { $ } = h;
  const text = async selector => (await $(selector).first().innerText()).replace(/\s+/g, ' ').trim();
  const ids = (selector, attr) => $(selector).evaluateAll((n, a) => n.filter(x => x.getClientRects().length).map(x => x.getAttribute(a)), attr);
  const fills = async () => (await h.agent('fills.list')).fills;
  const rxs = async () => (await h.agent('rx.list')).prescriptions;
  const open = async () => (await fills()).filter(f => f.view === 'full' && ACTIVE.includes(f.state));
  const offersRenewal = () => $('[data-list=prescriptions] .rx-card').evaluateAll(n => n.filter(x => x.querySelector('[data-card-action=renew]')).map(x => x.querySelector('[data-rx-id]').dataset.rxId));
  return [
    { id: 'home', workflow: 'Every workflow', action: 'Home', focus: '[data-list=home]',
      run: async () => { await h.nav('home'); const o = await open(), ready = o.filter(f => f.state === 'ready' && !f.hold);
        const count = await text('.home-ready [data-count]');
        return { ok: count === (ready.length ? plural(ready.length, 'fill', 'fills') : o.some(f => f.hold) ? count : 'No fills'), check: 'Home’s first card counts the ready fills that fills.list returns', shows: 'Home: ' + (ready.length ? '“Ready to collect” with ' + plural(ready.length, 'fill', 'fills') : 'nothing ready') + ', then “Request a refill”, the stores and what is in progress' }; } },
    { id: 'household', workflow: 'Household access and grants', action: 'Household', focus: '[data-list=people]',
      run: async () => { await h.nav('household'); const p = (await h.agent('household.list')).people, shown = await ids('[data-list=people] [data-person-id]', 'data-person-id');
        return { ok: same(shown, p.map(x => x.person_id)), check: 'Household lists exactly the people household.list returns', shows: 'Household: ' + p.map(x => x.name).join(', ') + ', with the account’s powers for each, and the account holder’s own access' }; } },
    { id: 'prescriptions', workflow: 'Prescriptions and renewals', action: 'Prescriptions', focus: '[data-list=prescriptions]',
      run: async () => { await h.nav('prescriptions'); const r = await rxs(), active = r.filter(x => x.state === 'active'), shown = await ids('[data-list=prescriptions] [data-rx-id]', 'data-rx-id');
        return { ok: same(shown, r.map(x => x.rx_id)) && (await text('[data-list=prescriptions] .count')) === plural(active.length, 'active prescription', 'active prescriptions'), check: 'Prescriptions shows one card for each prescription rx.list returns, with the active count', shows: 'Prescriptions: ' + plural(active.length, 'active prescription', 'active prescriptions') + ', then ' + plural(r.length - active.length, 'expired or replaced one', 'expired or replaced ones') }; } },
    { id: 'home-renewal', workflow: 'Prescriptions and renewals', action: 'Home, scrolled to “Available for renewal”', focus: '[data-home-group=renewal]',
      run: async () => { await h.nav('prescriptions'); const want = await offersRenewal(), list = await rxs(), of = id => { const r = list.find(x => x.rx_id === id); return r.patient_id + ' ' + r.drug.drug_id; };
        await h.nav('home'); const cards = (await ids('[data-home-group=renewal] [data-renew-card]', 'data-renew-card')).map(x => x.split(' '));
        return { ok: want.length > cards.length && same(cards.flat(), want) && cards.every(x => x.every(id => of(id) === of(x[0]))) && new Set(cards.map(x => of(x[0]))).size === cards.length, check: 'Home has one “Available for renewal” card for each person and medicine, together for exactly the prescriptions that offer “Ask for a renewal”', shows: 'Home: “Available for renewal” with ' + plural(cards.length, 'card', 'cards') + ' for ' + plural(want.length, 'prescription', 'prescriptions') + ', each with a drawing, the patient and one action; a card for several prescriptions gives their count' }; } },
    { id: 'renew-list', workflow: 'Prescriptions and renewals', action: 'Home → Choose a prescription to renew', focus: '[data-list=prescriptions]',
      run: async () => { await h.nav('home'); const card = (await ids('[data-home-group=renewal] [data-renew-card]', 'data-renew-card')).map(x => x.split(' ')).find(x => x.length > 1);
        assert.ok(card, 'no person has several prescriptions of one medicine to renew at ' + AT);
        const title = await text('[data-renew-card="' + card.join(' ') + '"] .record-title'); await h.click('[data-renew-card="' + card.join(' ') + '"] [data-action=home-renew]'); await h.settled(); const shown = await ids('[data-list=prescriptions] [data-rx-id]', 'data-rx-id');
        return { ok: same(shown, card), check: '“Choose a prescription to renew” lists exactly the prescriptions its card counts, and sends nothing', shows: 'The ' + card.length + ' ' + title + ' prescriptions behind that card, each with its own dates and “Ask for a renewal”' }; } },
    { id: 'refill', workflow: 'Refill requests', action: 'Home → Choose a prescription to refill', focus: '.home-refill',
      run: async () => { await h.nav('home'); const offered = await ids('.home-refill [data-rx-id]', 'data-rx-id');
        if (!offered.length) return { ok: (await text('.home-refill')).includes('No prescription can be requested now'), check: 'Without a prescription to request, Home says so', shows: 'Home’s refill card: no prescription can be requested now' };
        await h.click('[data-action=home-refill]'); await h.settled();
        if (offered.length === 1) return { focus: 'article[data-rx="' + offered[0] + '"]', ok: (await $('article[data-rx="' + offered[0] + '"]').count()) === 1, check: 'With one prescription to request, “Choose a prescription to refill” opens its page', shows: 'The page of the one prescription that can be requested' };
        const shown = await ids('[data-list=prescriptions] [data-rx-id]', 'data-rx-id');
        return { focus: '[data-list=prescriptions]', ok: same(shown, offered), check: '“Choose a prescription to refill” lists exactly the prescriptions Home offers', shows: 'The prescriptions that can be requested now (' + offered.length + '), each with “Request a fill”' }; } },
    { id: 'fills', workflow: 'Fills, insurance claims and plan requests; holds and store changes', action: 'Fills', focus: '[data-list=fills]',
      run: async () => { await h.nav('fills'); const all = await fills(), o = all.filter(f => ACTIVE.includes(f.state)), past = all.length - o.length;
        const cards = await ids('[data-list=fills] .fill-card [data-fill-id]', 'data-fill-id'), shownPast = await $('[data-list=fills] [data-past]').getAttribute('data-past').catch(() => '0');
        return { ok: same(cards, o.map(f => f.fill_id)) && Number(shownPast || 0) === past, check: 'Fills shows a card for every open fill and counts the past fills that fills.list returns', shows: 'Fills: ' + plural(o.length, 'open fill', 'open fills') + ' (' + o.map(f => f.state.replace(/_/g, ' ')).join(', ') + ') with their store, and “Past fills (' + past + ')”' }; } },
    { id: 'fill', workflow: 'Prepay; pickup by someone else and cancellation', action: 'Fills → the first ready fill', focus: 'article[data-fill]',
      run: async () => { const o = await open(), f = o.find(x => x.state === 'ready' && !x.hold) || o[0];
        assert.ok(f, 'the dataset has no open fill at ' + AT);
        await h.openFill(f.fill_id); const band = await text('article[data-fill="' + f.fill_id + '"] [data-band]');
        return { ok: f.state !== 'ready' || f.hold || band.includes('Ready to collect'), check: 'The fill’s page says “Ready to collect” for a ready fill without a hold', shows: 'One fill’s page: its band, the medicine, what to pay, the actions, the store and the fill details' }; } },
    { id: 'plan-requests', workflow: 'Fills, insurance claims and plan requests', action: 'Plan requests', focus: '[data-list=plan]',
      run: async () => { await h.nav('plan'); const withPlan = (await fills()).filter(f => f.plan_request), shown = await ids('[data-list=plan] [data-fill-id]', 'data-fill-id');
        const pending = withPlan.filter(f => f.plan_request.state === 'pending'), decided = withPlan.length - pending.length;
        const named = [[pending.length, 'Pending'], [decided, 'Decided or withdrawn']].filter(([n]) => n);
        const groups = named.map(([n, w]) => n + ' under “' + w + '”').join(', ') + (pending.length && decided ? ', pending first' : '');
        const headings = await $('[data-list=plan] h3.group').allInnerTexts();
        return { ok: same(shown, withPlan.map(f => f.fill_id)) && JSON.stringify(headings.map(x => x.trim())) === JSON.stringify(named.map(([, w]) => w)), check: 'Plan requests lists every fill with a plan request that fills.list returns, under the group headings this row names', shows: withPlan.length ? 'Plan requests: ' + plural(withPlan.length, 'fill', 'fills') + ' with a plan request, ' + groups : 'Plan requests: no fill the account sees has a plan request at this time, so the page shows its empty state' }; } },
    { id: 'stores', workflow: 'Account and stores', action: 'Stores', focus: '[data-list=stores]',
      run: async () => { await h.nav('stores'); const { stores: s, total } = await h.agent('stores.list', { limit: 50 }), shown = await ids('[data-list=stores] [data-store-card]', 'data-store-card');
        return { ok: s.length === total && JSON.stringify(shown) === JSON.stringify(s.slice(0, 5).map(x => x.store_id)) && (await $('[data-list=stores] [data-store-count]').getAttribute('data-store-count')) === String(total), check: 'Stores shows the first five stores stores.list returns and counts them all', shows: 'Stores: the first five of ' + total + ' stores as numbered results with their addresses, today’s pharmacy hours, the lunch line, two services each and the open fills there, then “Show next 5 locations”' }; } }
  ];
}

let OUT = null;
const records = [];

function helpers(t) {
  const { page } = t;
  const $ = s => page.locator(s);
  const h = {
    t, page, $, agent: (name, args = {}) => t.agent(name, args).then(r => { if (r.status && r.status !== 'ok') throw Error(name + ': ' + JSON.stringify(r)); return r; }),
    settled: () => t.settled(),
    click: async s => { await $(s).first().click(); await t.idle(); },
    nav: async id => { const tab = $('nav [data-section=' + id + ']'); if (await tab.isVisible()) await tab.click(); else { await $('nav [data-section=fills]').click(); await t.settled(); await $('[data-goto=' + id + ']').first().click(); } await t.settled(); },
    openFill: async id => { await h.nav('fills'); const row = $('#records [data-fill-id="' + id + '"]').first(); if (!(await row.isVisible())) { await $('[data-list=fills] details summary').click(); await t.settled(); } await row.click(); await $('article[data-fill="' + id + '"]').waitFor(); await t.settled(); }
  };
  return h;
}

async function shoot(h, st, size, focus = st.focus) {
  const { page } = h;
  await page.setViewportSize(size);
  await page.waitForTimeout(300);
  await h.t.idle();
  await page.mouse.move(1, 1);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => {}))]).then(() => {}));
  await page.evaluate(() => scrollTo(0, 0));
  const loc = page.locator(focus).first();
  assert.ok(await loc.count(), st.id + ': the element the page shows (' + focus + ') is not on the page');
  await loc.scrollIntoViewIfNeeded();
  await loc.evaluate(e => { const r = e.getBoundingClientRect(); if (r.height > innerHeight - 24) scrollTo(0, r.top + scrollY - 12); });
  await page.waitForTimeout(100);
  const handle = await loc.elementHandle();
  await handle.evaluate(e => { e.dataset.evidenceOutline = e.style.outline || ''; e.style.outline = '3px solid #d9480f'; e.style.outlineOffset = '2px'; });
  const box = await loc.boundingBox(), vp = page.viewportSize();
  assert.ok(box && box.y < vp.height && box.y + box.height > 0, st.id + ': the element is not on screen at ' + size.width + ' px');
  const file = size.width + '/' + st.id + '.png';
  const png = await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' });
  const shown = outlineShown(png, box, vp);
  await handle.evaluate(e => { e.style.outline = e.dataset.evidenceOutline; e.style.outlineOffset = ''; delete e.dataset.evidenceOutline; }).catch(() => {});
  assert.ok(shown.ok, st.id + ': the outline is not in the screenshot at ' + size.width + ' px');
  return file;
}

function workflows(t, selection, loaded) {
  const h = helpers(t);
  const list = pages(h);
  return [{ id: 'dataset-pages', title: 'Pages with the delivered dataset', steps: list.map((st, i) => ({ title: st.id, action: st.action, expected: '', focus: st.focus,
    run: async () => {
      if (i === 0) {
        const r = await t.infra.call('env.load_seed', { expected_version: await t.version(), request_id: 'dataset-pages-seed', data: selection.data, virtual_now: selection.virtual_now, bundle: selection.bundle });
        assert.equal(r.status, 'ready', 'env.load_seed: ' + JSON.stringify(r));
        loaded.status = r.status; loaded.version = r.version;
      }
      await t.page.setViewportSize(WIDTHS[0]);
      if (t.page.url() === 'about:blank') await t.open('#app');
      else { await t.page.evaluate(() => history.replaceState(null, '', location.pathname + location.search)); await t.page.reload(); }
      await t.idle();
      await t.settled();
      const result = await st.run();
      t.check('Dataset pages, ' + st.id + ': ' + result.check, result.ok === true);
      const files = {};
      for (const size of WIDTHS) files[size.width] = await shoot(h, st, size, result.focus || st.focus);
      await t.page.setViewportSize(WIDTHS[0]);
      const snap = await t.snapshot();
      assert.equal(snap.data.seed_id, selection.data.seed_id, 'the run no longer holds the dataset selection');
      records.push({ id: st.id, workflow: st.workflow, action: st.action, shows: result.shows, check: result.check, checked_element: result.focus || st.focus, virtual_now: snap.virtual_now, screenshots: files });
      return result.shows;
    } })) }];
}

function markdown(run) {
  const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = ['# Mendwell pages with the delivered dataset', '',
    'Generated by `' + COMMAND + '` (do not edit by hand). The run starts like every other capture, then Infra loads the delivered dataset’s selection as of ' + run.as_of + ' (`dataset/as-of.cjs --at ' + run.as_of + '`, loaded with `env.load_seed` with its data, clock and provenance bundle), and the main page of each workflow is opened and checked against the App’s own Agent reads before it is captured at 1280 and 390 px. The outline marks the part the row is about. The same selection can be opened by hand: see “With the delivered dataset” in [`gui/README.md`](../../gui/README.md).', '',
    '| Item | Value |', '| --- | --- |',
    '| App | mendwell-pharmacy ' + run.app_version + '; App load digest `' + run.app_load_digest + '` (the same files as the other captures, recomputed by `node apps/mendwell-pharmacy/evidence/tools/digest.cjs`) |',
    '| Dataset | `' + run.dataset.dataset_id + '`; selection `' + run.dataset.seed_id + '` as of ' + run.as_of + ': ' + run.dataset.fills + ' fills and ' + run.dataset.prescriptions + ' prescriptions in the selection; `dataset/full.json` SHA-256 `' + run.dataset.full_sha256 + '`, `dataset/replay.json` `' + run.dataset.replay_sha256 + '` |',
    '| Host | public runtime ' + run.host.runtime_version + ' (runtime tree `' + run.host.runtime_tree_sha256 + '`), Core API ' + run.core_api_version + ', runtime/web/server.cjs |',
    '| Browser | ' + run.browser + ' (Playwright ' + run.playwright + '), 1280 × 900, then 390 × 844, locale ' + run.browser_locale + ', browser time zone ' + run.browser_timezone + ' (the page shows America/New_York) |',
    '| Node | ' + run.node + ' |',
    '| Run and account | run `' + run.run + '`, profile sandbox, synthetic account `mendwell-p-2` held by `p-2` (Alex Rivera); `env.load_seed` answered `' + run.load.status + '` |',
    '| Captured | ' + run.captured_on + ', ' + run.pages + ' pages, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks passed |', '',
    '| Page | Workflow | Opened | What the pictures show | Check passed | 1280 px | 390 px |', '| --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of run.records) L.push('| `' + r.id + '` | ' + cell(r.workflow) + ' | ' + cell(r.action) + ' | ' + cell(r.shows) + ' | ' + cell(r.check) + ' | [1280](' + r.screenshots[1280] + ') | [390](' + r.screenshots[390] + ') |');
  return L.join('\n') + '\n';
}

async function main() {
  const opts = options(process.argv.slice(2));
  const selection = asOf(AT);
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-dataset-pages-'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-dataset-pages-report-'));
  const loaded = {};
  try {
    for (const size of WIDTHS) fs.mkdirSync(path.join(OUT, String(size.width)));
    process.env.PALE_WEB_REPORT_DIR = scratch;
    await runWebAcceptance({ app: APP, appDir, workflows: t => workflows(t, selection, loaded), restricted: null, timezoneId: TIMEZONE, strictChecks: true, launchArgs: RASTER });
    const report = JSON.parse(fs.readFileSync(path.join(scratch, 'report.json'), 'utf8'));
    if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
    const digest = runtimeDigest(appDir);
    const run = { schema: 'mendwell.dataset-pages.v1', captured_on: opts.date || report.checked_at.slice(0, 10), command: COMMAND, app: APP, app_version: report.app_version, app_load_digest: digest.sha256, host: hostRevision(root), core_api_version: report.core_api_version,
      node: report.node, playwright: report.playwright, browser: report.browser, browser_timezone: report.browser_timezone, browser_locale: report.browser_locale, run: APP + '-web', as_of: selection.as_of,
      dataset: { dataset_id: selection.dataset_id, seed_id: selection.data.seed_id, fills: selection.data.fills.length, prescriptions: selection.data.prescriptions.length, full_sha256: sha('dataset/full.json'), replay_sha256: sha('dataset/replay.json') },
      load: { tool: 'env.load_seed', status: loaded.status }, viewports: ['1280x900', '390x844'], checks_passed: report.checks.length, pages: records.length, screenshots: records.length * WIDTHS.length, records };
    fs.writeFileSync(path.join(OUT, 'pages.json'), JSON.stringify(run, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, 'README.md'), markdown(run));
    fs.mkdirSync(FINAL, { recursive: true });
    for (const e of fs.readdirSync(FINAL)) fs.rmSync(path.join(FINAL, e), { recursive: true, force: true });
    fs.cpSync(OUT, FINAL, { recursive: true });
    console.log('dataset pages: ' + records.length + ' pages, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks');
  } finally {
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
