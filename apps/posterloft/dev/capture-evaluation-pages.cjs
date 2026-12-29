#!/usr/bin/env node
'use strict';
// Shows the evaluation data in the pages: loads evaluation accounts into a real Web Host and Core
// through env.load_seed and saves a picture of each page that displays them.
//
//   node apps/posterloft/dev/capture-evaluation-pages.cjs        (from the repository root)
//
// Needs the repository's pinned Playwright and its Chromium, as tests/browser.cjs does. Writes
// evidence/evaluation/: the pictures, report.json and README.md. Two loads:
//   - dara as she stood on the second morning of Hearthside 2026 (the history stopped at that
//     time, with the clock set to it), so the pages show a conference in progress;
//   - henrik as delivered, at the end of the window, looking back at LEMMA 2025.
// Nothing here is a test of the pages; tests/browser.cjs is. This is the loading evidence.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(pkg, 'registry.local.json');
const S = require('./evaluation-seed.cjs');
const G = require('./generate-evaluation.cjs');
const out = path.join(pkg, 'evidence', 'evaluation');
const VIEWPORT = {width: 1440, height: 900};

const own = (seed, type) => seed.papers.find(p => p.type === type && p.presenter_id === seed.owner_person_id && p.edition_id === seed.editions.at(-1).id);
const LOADS = [
  {account: 'dara', as_of: '2026-12-09T14:10:00Z', why: 'The history stopped on the second morning of Hearthside 2026, 09:10 in the conference\'s zone, with the clock set to that time.',
    pages: seed => [
      ['week', '/program?edition=hearthside-2026', 'The week of Hearthside 2026. The three middle days carry the poster and oral blocks of the program anchor.', ['Hearthside 2026', 'Poster Session 1']],
      ['day', '/program?edition=hearthside-2026&day=2026-12-09', 'Wednesday, December 9: the first poster session is still ahead, the opening remarks are over.', ['Poster Session 1', 'Oral Session 1']],
      ['agenda', '/agenda?edition=hearthside-2026', 'Her agenda: her own poster and consortium entry, and the sessions that hold what she starred.', ['My agenda']],
      ['author', `/author?edition=hearthside-2026&paper=${own(seed, 'main_poster').id}`, 'Author tasks for her poster: the presenter history (handed to a colleague and taken back), the files on file, the request a revision overtook.', [own(seed, 'main_poster').title, 'superseded']],
      ['paper', `/paper?edition=hearthside-2026&id=${own(seed, 'main_poster').id}`, 'The paper page of her poster, with a drafted title and abstract.', [own(seed, 'main_poster').title]],
      ['earlier-edition', '/program?edition=hearthside-2025&day=2025-12-02', 'The same account a year earlier: Hearthside 2025 in Sydney\'s zone, every session past.', ['Hearthside 2025', 'Poster Session 1A']],
    ]},
  {account: 'henrik', as_of: null, why: 'The delivered seed, at the end of the window (2026-12-31T23:59:59Z).',
    pages: () => [
      ['first-edition', '/program?edition=lemma-2025&day=2025-03-11', 'LEMMA 2025, the earliest edition of the data, in Auckland\'s zone.', ['LEMMA 2025', 'Poster Session 1A']],
      ['author', '/author?edition=lemma-2025', 'His three LEMMA 2025 papers after the conference: presenters, files and the declined request.', ['declined']],
    ]},
];

(async () => {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'posterloft-evaluation-pages-'));
  const manifest = require(path.join(pkg, 'app.json'));
  const report = {schema: 'posterloft.evaluation-pages.v1', app: `${manifest.app_id} ${manifest.version}`, node: process.version, platform: `${os.type()} ${os.arch()}`, viewport: VIEWPORT, loads: []};
  const closers = [], errors = [];
  let browser;
  try {
    browser = await chromium.launch({headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    report.browser = `Chromium ${browser.version()}`;
    for (const load of LOADS) {
      const stopped = load.as_of ? G.build(Date.parse(load.as_of)) : null;
      const seed = stopped ? stopped.seeds[load.account] : S.seedOf(load.account), binding = stopped ? stopped.bindings[load.account] : S.bindingOf(load.account);
      const clock = load.as_of ? new Date(load.as_of).toISOString().slice(0, 19) + '+00:00' : '2026-12-31T23:59:59+00:00';
      const host = await start({app: manifest.app_id, registry, run: `evaluation-${load.account}`, stateDir, profile: 'scenario'});
      closers.push(() => host.close());
      const infra = new Client(manifest.app_id, 'infra', host.run, stateDir, 'posterloft-evaluation-infra', {registry});
      closers.push(() => infra.close());
      await infra.initialize();
      const before = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: `evaluation-${load.account}`, data: seed, binding, policies: before.snapshot.policies, virtual_now: clock});
      assert.equal(loaded.status, 'ready', `${load.account}: env.load_seed`);
      const state = (await infra.call('env.snapshot')).snapshot;
      assert.deepEqual(state.data, seed);
      assert.equal(Date.parse(state.virtual_now), Date.parse(clock));
      const entry = {account: load.account, account_id: seed.account_id, as_of: load.as_of, clock, why: load.why, load_status: loaded.status, request_bytes: Buffer.byteLength(JSON.stringify({data: seed, binding})),
        editions: seed.editions.map(e => e.id), papers: seed.papers.length, sessions: seed.sessions.length, receipts: seed.activity.length, pages: []};
      report.loads.push(entry);
      const context = await browser.newContext({viewport: VIEWPORT, timezoneId: 'Asia/Tokyo', locale: 'ja-JP'});
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      page.on('pageerror', e => errors.push(`${load.account}: ${e.message}`));
      page.on('console', m => { if (m.type() === 'error') errors.push(`${load.account}: ${m.text()}`); });
      page.on('response', r => { if (r.status() >= 400) errors.push(`${load.account}: ${r.status()} ${r.url().replace(host.url, '')}`); });
      await page.goto(host.accessUrl);
      for (const [name, address, shows, expected] of load.pages(seed)) {
        const started = Date.now();
        await page.goto(host.url + address);
        await page.locator('#app:not([aria-busy])').waitFor();
        await page.locator('#main > .page').waitFor();
        const text = await page.locator('body').innerText();
        for (const phrase of expected) assert.ok(text.toLowerCase().includes(phrase.toLowerCase()), `${load.account} ${name}: the page shows "${phrase}"\n${text.slice(0, 1500)}`);
        const file = `${load.account}-${name}.jpg`;
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({path: path.join(out, file), type: 'jpeg', quality: 80});
        entry.pages.push({file, address, shows, found: expected, ready_ms: Date.now() - started});
      }
      await context.close();
    }
    assert.deepEqual(errors, [], 'no page error, console error or failed request');
    report.passed = true;
  } finally {
    if (browser) await browser.close();
    for (const close of closers.reverse()) await Promise.resolve(close()).catch(() => {});
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  const row = cells => `| ${cells.join(' | ')} |`;
  fs.writeFileSync(path.join(out, 'README.md'), [
    '# The evaluation data in the pages', '',
    'Written by `node apps/posterloft/dev/capture-evaluation-pages.cjs` (do not edit by hand). Each account below was loaded into a real Web Host and Core through `env.load_seed`, and each picture is the page as the Host served it afterwards, '
      + `in ${report.browser} at ${VIEWPORT.width} × ${VIEWPORT.height} with the browser in another zone and language. The run asserted that Core held exactly the seed it was given, that every page showed the phrases listed, and that no page logged an error or had a failed request. `
      + 'This is loading evidence; the pages themselves are tested by `tests/browser.cjs`.', '',
    ...report.loads.flatMap(load => [
      `## \`${load.account}\`${load.as_of ? `, as of ${load.as_of}` : ', as delivered'}`, '',
      `${load.why} One request of ${load.request_bytes.toLocaleString('en-US')} bytes: ${load.editions.map(id => `\`${id}\``).join(', ')}, ${load.papers} papers, ${load.sessions} sessions, ${load.receipts} receipts. \`env.load_seed\` answered \`${load.load_status}\`.`, '',
      row(['Page', 'What it shows', 'Found on the page']), row([':---', ':---', ':---']),
      ...load.pages.map(p => row([`[\`${p.file}\`](${p.file})<br>\`${p.address}\``, p.shows, p.found.map(x => `"${x}"`).join(', ')])), '',
      ...load.pages.map(p => `![${p.shows}](${p.file})`), '',
    ]),
  ].join('\n'));
  console.log(`evaluation pages: ${report.loads.length} loads, ${report.loads.reduce((n, l) => n + l.pages.length, 0)} pictures in ${path.relative(root, out)}`);
})().catch(error => { console.error(error); process.exit(1); });
