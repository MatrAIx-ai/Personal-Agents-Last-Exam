'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { options, WIDTHS } = require('./options.cjs');

const APP = 'larkfield-health';
const appDir = path.resolve(__dirname, '..', '..');
const FINAL = path.join(appDir, 'evidence', 'dataset');
const COMMAND = 'node apps/larkfield-health/evidence/tools/dataset.cjs';
const HELPER = 'apps/larkfield-health/dev/load-dataset.cjs';
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const TIMEZONE = 'Asia/Tokyo';
const SIZES = [WIDTHS[1280], WIDTHS[390]];
const MARKS = { PA: 'prior authorization required', QL: 'quantity limit' };
const lib = require(path.join(appDir, 'dataset', 'lib.cjs'));
const { asOf } = require(path.join(appDir, 'dataset', 'as-of.cjs'));
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const money = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const LOADS = [
  { id: 'full', at: null, says: 'The whole delivery dataset at its clock, 2027-01-01 00:00 in New York: the selection at the window’s end, equal to `dataset/full.json` apart from its seed ID', args: [] },
  { id: 'as-of-2026-11-18', at: '2026-11-18T12:00:00-05:00', says: 'The delivery dataset as of 2026-11-18 12:00 in New York, the instant the dataset’s documentation uses: only the steps dated before it', args: ['--at', '2026-11-18T12:00:00-05:00'] },
  { id: 'as-of-2026-05-15', at: '2026-05-15T12:00:00-04:00', pages: ['pa-drug'], says: 'The delivery dataset as of 2026-05-15 12:00 in New York, while Casey Hale’s act grant of April 27, 2026 lets Jordan see Casey’s records: only the steps dated before it, for the prior authorization of the drug', args: ['--at', '2026-05-15T12:00:00-04:00'] }
];
const MAIN = ['home', 'cards', 'claims', 'claim', 'pas', 'appeals', 'plan', 'family'];

function familyMet(at, year) {
  if (!at) return '';
  const data = asOf(at).data, terms = data.plan.years[year], limit = terms.deductible.family_cents, family = e => e.ledger_before[year] && e.ledger_before[year].family.deductible_cents;
  const posted = data.eobs.filter(e => e.ledger_before[year]).sort((a, b) => Number(a.posting_seq) - Number(b.posting_seq));
  const met = posted.find(e => family(e) < limit && family(e) + e.postings.filter(p => p.plan_year === year).reduce((n, p) => n + p.deductible_cents, 0) >= limit);
  if (!met) return '';
  const claim = data.claims.filter(c => c.status === 'processed').sort((a, b) => Date.parse(b.processed_at) - Date.parse(a.processed_at))[0], eob = posted.filter(e => e.claim_id === claim.claim_id).pop();
  const line = eob && eob.lines.find(l => data.services.find(s => s.service_id === claim.lines.find(x => x.line_id === l.line_id).service_id).category === 'lab');
  const own = eob && eob.ledger_before[year].member.deductible_cents, left = terms.deductible.individual_cents - own;
  if (!line || line.status !== 'paid' || line.deductible_cents !== 0 || line.coinsurance_cents <= 0 || line.copay_cents !== 0 || family(eob) !== limit || left <= 0 || Number(eob.posting_seq) <= Number(met.posting_seq)) throw Error('the newest processed claim at ' + at + ' does not show a met family deductible: ' + claim.claim_id);
  const member = data.members.find(m => m.member_id === claim.member_id);
  return '. The family deductible, ' + money(limit) + ', was met on ' + met.issued_at.slice(0, 10) + ' (' + met.eob_id + '), so the laboratory line of the newest processed claim (' + claim.claim_id + ', ' + eob.eob_id + ') carries ' + money(line.coinsurance_cents) + ' coinsurance and no deductible, although ' + money(left) + ' of ' + member.name + '\u2019s own deductible remained';
}

let OUT = null;
const records = [];
const loads = [];

function pages(t, load) {
  const { page } = t;
  const $ = s => page.locator(s);
  const agent = (name, args = {}) => t.agent(name, args).then(r => { if (r.status && r.status !== 'ok') throw Error(name + ': ' + JSON.stringify(r)); return r; });
  const ids = (selector, attr) => $(selector).evaluateAll((n, a) => n.filter(x => x.getClientRects().length).map(x => x.getAttribute(a)), attr);
  const text = async selector => (await $(selector).first().innerText()).replace(/\s+/g, ' ').trim();
  const drugPa = async () => { const found = (await agent('pa.list')).pas.filter(x => x.service.drug_list && x.status === 'approved'), names = Object.fromEntries((await agent('members.list')).members.map(m => [m.member_id, m.name])); if (found.length !== 1) throw Error(found.length + ' approved requests for a drug'); return { ...found[0], member_name: names[found[0].member_id] }; };
  const newest = list => [...list].sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at));
  return [
    { id: 'home', page: 'Home', route: () => '#/home', ready: '[data-home]',
      run: async () => { const c = (await agent('claims.list')).claims, y = (await agent('plan.get', {})).plan.plan_year, waiting = c.filter(x => x.status === 'pending_info').length;
        const shown = Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/Plan year (\d{4})/)?.[1]);
        return { ok: (await text('[data-count=claims]')) === String(c.length) && (await text('[data-count=waiting]')) === String(waiting) && shown === y, check: 'Home counts the claims claims.list returns and those waiting for answers, and shows the plan year plan.get gives without a year', shows: 'Home: ' + plural(c.length, 'claim', 'claims') + ' that Jordan can see, ' + plural(waiting, 'claim', 'claims') + ' waiting for answers, and the amounts remaining in plan year ' + y }; } },
    { id: 'cards', page: 'Member cards', route: () => '#/member-cards', ready: '[data-cards]',
      run: async () => { const m = (await agent('members.list')).members;
        return { ok: same(await ids('[data-card]', 'data-card'), m.map(x => x.member_id)), check: 'One member card for each member members.list returns', shows: 'Member cards for ' + m.map(x => x.name).join(', ') }; } },
    { id: 'claims', page: 'Claims', route: () => '#/claims', ready: '[data-list=claims]',
      run: async () => { const c = (await agent('claims.list')).claims;
        return { ok: same(await ids('[data-list=claims] [data-claim-id]', 'data-claim-id'), c.map(x => x.claim_id)), check: 'Claims lists exactly the claims claims.list returns', shows: 'Claims, All: “Showing ' + c.length + ' of ' + c.length + ' claims”, ' + (g => g.length === 1 ? 'all under the heading “' + g[0] + '”, the latest received first' : 'under one heading per status (' + g.join(', then ') + '), the latest received first under each')([['pending_info', 'Waiting for answers'], ['received', 'In review'], ['processed', 'Processed']].filter(([k]) => c.some(x => x.status === k)).map(([, label]) => label)) }; } },
    { id: 'claim', page: 'One claim', route: async () => '#/claims/' + newest((await agent('claims.list')).claims).find(x => x.status === 'processed').claim_id, ready: '[data-claim]',
      run: async () => { const c = newest((await agent('claims.list')).claims).find(x => x.status === 'processed'), one = (await agent('claims.get', { claim_id: c.claim_id })).claim;
        return { ok: await $('[data-claim="' + c.claim_id + '"]').count() === 1 && same(await ids('[data-claim="' + c.claim_id + '"] [data-line]', 'data-line'), one.lines.map(l => l.line_id)), check: 'The newest processed claim shows every line claims.get returns', shows: 'One claim, the newest processed one: ' + one.provider.name + ', ' + plural(one.lines.length, 'line', 'lines') + ', ' + plural(one.eobs.length, 'explanation of benefits', 'explanations of benefits') }; } },
    { id: 'pas', page: 'Prior authorizations', route: () => '#/prior-authorizations', ready: '[data-list=pas]',
      run: async () => { const p = (await agent('pa.list')).pas;
        return { ok: same(await ids('[data-list=pas] [data-pa-id]', 'data-pa-id'), p.map(x => x.pa_id)), check: 'Prior authorizations lists exactly what pa.list returns', shows: 'Prior authorizations, All: ' + plural(p.length, 'request', 'requests') }; } },
    { id: 'appeals', page: 'Appeals', route: () => '#/appeals', ready: '[data-list=appeals]',
      run: async () => { const a = (await agent('appeals.list')).appeals;
        return { ok: same(await ids('[data-list=appeals] [data-appeal-id]', 'data-appeal-id'), a.map(x => x.appeal_id)), check: 'Appeals lists exactly what appeals.list returns', shows: 'Appeals, All: ' + plural(a.length, 'appeal', 'appeals') }; } },
    { id: 'plan', page: 'Plan & costs', route: () => '#/plan', ready: '[data-plan]',
      run: async () => { const r = await agent('plan.get', {}), y = r.plan.plan_year, names = Object.fromEntries((await agent('members.list')).members.map(m => [m.member_id, m.name]));
        const shown = await $('[data-plan="' + y + '"] [data-accumulator]').evaluateAll(n => n.map(e => [e.dataset.accumulator, e.querySelector('[data-deductible]').dataset.deductible, e.querySelector('[data-oop]').dataset.oop]));
        return { ok: await $('[data-plan-year="' + y + '"][aria-pressed=true]').count() === 1 && JSON.stringify(shown) === JSON.stringify(r.members.map(m => [m.member_id, String(m.deductible_cents), String(m.oop_cents)])), check: 'Plan & costs opens on the plan year plan.get gives without a year, with the amounts it returns', shows: 'Plan & costs, ' + y + ': deductible remaining ' + r.members.map(m => money(Math.max(0, r.plan.deductible.individual_cents - m.deductible_cents)) + ' (' + names[m.member_id] + ', ' + money(m.deductible_cents) + ' used)').join(', ') + familyMet(load.at, y) }; } },
    { id: 'pa-drug', page: 'One prior authorization, for the drug', show: '[data-drug-tier]', route: async () => '#/prior-authorizations/' + (await drugPa()).pa_id, ready: '[data-pa]',
      run: async () => { const p = await drugPa(), one = '[data-pa="' + p.pa_id + '"] ', row = await text(one + '[data-drug-tier]'), place = await text(one + '[data-provider]'), words = p.service.drug_list.marks.map(m => MARKS[m]).join(' · ');
        return { ok: await $(one).count() === 1 && row.includes('Tier ' + p.service.drug_list.tier) && row.toLowerCase().includes(words) && place.includes(p.provider.specialty.split(', ').at(-1)) && place.includes(p.provider.address.town + ', ' + p.provider.address.state), check: 'The drug’s request shows the tier and requirement marks, and the provider’s specialty and address, that pa.list returns', shows: 'One prior authorization, ' + p.status + ': ' + p.service.description + ' for ' + p.member_name + '; the plan’s drug list entry: tier ' + p.service.drug_list.tier + ', ' + words.replace(' · ', ', ') }; } },
    { id: 'family', page: 'Family access', route: () => '#/family-access', ready: '[data-list=members]',
      run: async () => { const m = (await agent('members.list')).members, g = (await agent('grants.list')).grants, ended = g.filter(x => x.state !== 'active').length;
        const heads = await $('[data-grant-id]').evaluateAll(n => n.map(l => [l.dataset.grantId, (l.querySelector(':scope > strong')?.textContent || '').replace(/\s+/g, ' ')]));
        const tense = heads.length === g.length && heads.every(([id, h]) => { const x = g.find(y => y.grant_id === id); return !!x && (x.state === 'active' ? / can /.test(h) && !/^This grant let /.test(h) : /^This grant let .+ until /.test(h) && !/ can /.test(h)); });
        return { ok: same(await ids('[data-member-row]', 'data-member-row'), m.map(x => x.member_id)) && same(await ids('[data-grant-id]', 'data-grant-id'), g.map(x => x.grant_id)) && tense, check: 'Family access lists the members members.list returns and the grants grants.list returns; a grant says “can” only while grants.list gives it as active, and “This grant let … until” its end once it has expired or was removed', shows: 'Family access: ' + plural(m.length, 'member', 'members') + ' and ' + plural(g.length, 'access grant', 'access grants') + (ended ? ' (' + plural(ended, 'grant that has ended, in the past tense', 'grants that have ended, in the past tense') + ')' : '') }; } }
  ];
}

async function shoot(page, file, show) {
  await page.evaluate(() => scrollTo(0, 0));
  if (show) await page.locator(show).first().evaluate(e => { const bar = document.querySelector('nav'), room = innerHeight - (bar && ['fixed', 'sticky'].includes(getComputedStyle(bar).position) ? bar.offsetHeight : 0), r = e.getBoundingClientRect(); if (r.bottom > room - 24) scrollTo(0, r.bottom - room + 24); });
  await page.mouse.move(1, 1);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' });
  return file;
}

function workflows(t) {
  const { page } = t;
  const steps = [];
  for (const load of LOADS) for (const p of pages(t, load).filter(x => (load.pages || MAIN).includes(x.id))) steps.push({ title: load.id + ': ' + p.id, action: (p.id === (load.pages || MAIN)[0] ? 'Load the selection ' + load.id + '; ' : '') + 'open ' + p.page, expected: '', focus: p.ready,
    run: async () => {
      if (p.id === (load.pages || MAIN)[0]) {
        const out = JSON.parse(execFileSync(process.execPath, [path.join(appDir, 'dev/load-dataset.cjs'), t.host.run, ...load.args, '--state-dir', t.stateDir, '--registry', t.host.registry], { encoding: 'utf8' }));
        t.check('Dataset, ' + load.id + ': ' + HELPER + ' loads the selection, and Core answers ready', out.status === 'ready');
        const snap = await t.snapshot();
        loads.push({ id: load.id, says: load.says, command: 'node ' + HELPER + ' <run>' + (load.args.length ? ' ' + load.args.join(' ') : ''), seed_id: out.seed_id, virtual_now: out.virtual_now, steps_applied: out.steps_applied, steps_withheld: out.steps_withheld, records: out.records, core_clock: snap.virtual_now });
        if (page.url() === 'about:blank') await t.open('[data-home]');
      }
      await page.setViewportSize(SIZES[0]);
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
      await page.reload();
      await page.locator('nav [data-section=home]').first().waitFor();
      await t.idle();
      await t.settled();
      const route = await p.route();
      await page.evaluate(r => { location.hash = r; }, route);
      await page.waitForTimeout(200);
      await t.idle();
      await t.settled();
      await page.locator(p.ready).first().waitFor();
      await t.settled();
      const result = await p.run();
      t.check('Dataset, ' + load.id + ', ' + p.id + ': ' + result.check, result.ok === true);
      const address = await page.evaluate(() => location.hash);
      const files = {};
      for (const size of SIZES) { await page.setViewportSize(size); await page.waitForTimeout(300); await t.idle(); files[size.width] = await shoot(page, size.width + '/' + load.id + '-' + p.id + '.png', p.show); }
      await page.setViewportSize(SIZES[0]);
      records.push({ load: load.id, id: p.id, page: p.page, opened: route, address, shows: result.shows, check: result.check, screenshots: files });
      return result.shows;
    } });
  return [{ id: 'dataset', title: 'Delivery dataset', steps }];
}

function markdown(run) {
  const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = ['# Larkfield pages with the delivery dataset at 1280 and 390 px', '',
    'Generated by `' + COMMAND + '` (do not edit by hand). The tool starts the shared Web Host on a fresh run, then loads each selection of the delivery dataset ([`dataset/`](../../dataset/)) into that run with the command [`gui/README.md`](../../gui/README.md#the-delivery-dataset) gives, `' + HELPER + '`, through the Infra MCP interface (`env.load_seed` with the selection’s data, clock and provenance bundle). For each workflow’s main page it opens the page’s address after a reload at 1280 × 900, checks it against the App’s own Agent reads (bound as Jordan Hale, `m-1`, as on the page), takes a picture of the top of the page, narrows the window to 390 × 844 without reloading and takes a second picture. The third selection serves one page only, the prior authorization of the drug, opened at a date when Jordan may see Casey Hale’s records; at each width the page is scrolled only as far as its drug-list row needs. No outline is added for the pictures and nothing is covered, since no record is a real person\u2019s. Larkfield and its members are invented. The providers are named as in the public registry; their network status, claims and amounts are invented. The plan terms, the drug-list entry and two of the three authorization rules come from public records too, and the services and their fees are synthetic; the box around a page\u2019s title or a record\u2019s first heading is the page\u2019s own keyboard focus, which moves there when a page opens.', '',
    '| Item | Value |', '| --- | --- |',
    '| App | larkfield-health ' + run.app_version + '; App load digest `' + run.app_load_digest + '` |',
    '| Host | public runtime ' + run.host.runtime_version + ' (runtime tree `' + run.host.runtime_tree_sha256 + '`), Core API ' + run.core_api_version + ', runtime/web/server.cjs |',
    '| Browser | ' + run.browser + ' (Playwright ' + run.playwright + '), 1280 × 900, then 390 × 844, locale ' + run.browser_locale + ', browser time zone ' + run.browser_timezone + ' (the page shows America/New_York) |',
    '| Node | ' + run.node + ' |',
    '| Captured | ' + run.captured_on + ', ' + run.pages + ' pages, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks passed |', '',
    '## Selections', '',
    '| Selection | What is loaded | Command | Seed ID | Core clock after loading | Steps applied / withheld |', '| --- | --- | --- | --- | --- | --- |'];
  for (const l of run.loads) L.push('| `' + l.id + '` | ' + cell(l.says) + ' | `' + cell(l.command) + '` | `' + l.seed_id + '` | ' + l.core_clock + ' | ' + l.steps_applied + ' / ' + l.steps_withheld + ' |');
  L.push('', '## Pages', '', '| Selection | Page | Opened | Address shown | What the pictures show | Check passed | 1280 px | 390 px |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of run.records) L.push('| `' + r.load + '` | ' + r.page + ' | `' + r.opened + '` | `' + r.address + '` | ' + cell(r.shows) + ' | ' + cell(r.check) + ' | [1280](' + r.screenshots[1280] + ') | [390](' + r.screenshots[390] + ') |');
  return L.join('\n') + '\n';
}

async function main() {
  const opts = options(process.argv.slice(2));
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'larkfield-dataset-'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'larkfield-dataset-report-'));
  try {
    for (const size of SIZES) fs.mkdirSync(path.join(OUT, String(size.width)));
    process.env.PALE_WEB_REPORT_DIR = scratch;
    await runWebAcceptance({ app: APP, appDir, workflows, restricted: null, timezoneId: TIMEZONE, strictChecks: true, launchArgs: RASTER });
    const report = JSON.parse(fs.readFileSync(path.join(scratch, 'report.json'), 'utf8'));
    if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
    const digest = runtimeDigest(appDir);
    const run = { schema: 'larkfield.dataset-evidence.v1', captured_on: opts.capturedOn || report.checked_at.slice(0, 10), command: COMMAND, helper: HELPER, app: APP, app_version: report.app_version, app_load_digest: digest.sha256, host: hostRevision(root), core_api_version: report.core_api_version,
      node: report.node, playwright: report.playwright, browser: report.browser, browser_timezone: report.browser_timezone, browser_locale: report.browser_locale, run: APP + '-web', dataset_id: lib.load().replay.dataset_id, viewports: ['1280x900', '390x844'],
      checks_passed: report.checks.length, console_errors: report.console_errors, loads, pages: records.length, screenshots: records.length * SIZES.length, records };
    fs.writeFileSync(path.join(OUT, 'dataset.json'), JSON.stringify(run, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, 'README.md'), markdown(run));
    fs.mkdirSync(FINAL, { recursive: true });
    for (const e of fs.readdirSync(FINAL)) fs.rmSync(path.join(FINAL, e), { recursive: true, force: true });
    fs.cpSync(OUT, FINAL, { recursive: true });
    console.log('dataset: ' + records.length + ' pages, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks');
  } finally {
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
