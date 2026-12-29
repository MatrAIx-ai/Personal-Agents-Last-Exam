'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PALE_PLAYWRIGHT_MODULE || 'playwright');
const runtime = process.env.PALE_RUNTIME_ROOT || path.resolve(__dirname, '../../../runtime');
const app = process.env.PALE_APP || path.resolve(__dirname, '..');
const { prepare } = require(runtime + '/prepare.cjs');
const { start } = require(runtime + '/web/server.cjs');
const { Client } = require(runtime + '/client.cjs');
const beforeOnly = process.env.PALE_BEFORE_ONLY === '1';
const evidence = process.env.EVIDENCE_DIR;
const library_id = 'history-library', collectionName = 'Fieldwork protocols';
const title = 'A pilot protocol for research archive handoff';
const newCatalog = { id: 'catalog-followup', title, authors: ['Riley Example'], year: 2025 };
const pack = JSON.parse(fs.readFileSync(app + '/data/history-v1/generated/load-seed.json', 'utf8'));
// The shipped history is immutable. Add a single not-yet-imported, fictional
// catalog item only to this disposable run, so the confirmation has a real write.
pack.data.catalog.push(newCatalog);
const query = { library_id, query: 'Example', reading_status: 'read' };
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-workspace-followup-'));
const run = 'workspace-followup';
const width = Number(process.env.PALE_WIDTH || 1363), height = Number(process.env.PALE_HEIGHT || 936);

(async () => {
  let prepared, host, infra, agent, browser;
  try {
    prepared = prepare(app);
    host = await start({ app: 'library', registry: prepared.registry, run, stateDir, profile: 'scenario' });
    infra = new Client('library', 'infra', run, stateDir, 'workspace-infra', { registry: prepared.registry });
    agent = new Client('library', 'agent', run, stateDir, 'workspace-agent', { registry: prepared.registry });
    await infra.initialize();
    await agent.initialize();
    const seedVersion = (await infra.call('env.snapshot')).version;
    const loaded = await infra.call('env.load_seed', { ...pack, expected_version: seedVersion, request_id: 'load-workspace' });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    async function collection() {
      const r = await agent.call('library.list_collections', { library_id });
      assert.equal(r.status, 'ok');
      const c = r.collections.find(x => x.name === collectionName);
      assert(c);
      return c;
    }
    async function search(q) {
      const r = await agent.call('library.search', q);
      assert.equal(r.status, 'ok');
      return r.records;
    }
    const originalMembers = (await collection()).member_ids;
    const expected = (await search(query)).filter(r => originalMembers.includes(r.id));
    assert.equal(expected.length, 7);

    browser = await chromium.launch({ chromiumSandbox: process.env.CHROMIUM_SANDBOX !== '0',
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const button = name => page.getByRole('button', { name, exact: true });
    const rail = page.getByRole('navigation', { name: 'Library collections' });
    const results = page.getByRole('list', { name: 'Search results' });
    const selectedCollection = () => rail.getByRole('button', { name: collectionName, exact: true });
    const capture = async name => {
      if (evidence) await page.screenshot({ path: path.join(evidence, name + '.png'), animations: 'disabled', fullPage: width < 600 });
    };
    const tableContents = async () => results.getByRole('listitem').evaluateAll(items =>
      items.map(row => [row.querySelector('.record').textContent, row.querySelector('.result-authors').textContent, row.querySelector('.result-year').textContent]));
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const log = {
      hostRevision: process.env.PALE_RUNTIME_COMMIT || 'not supplied',
      testedAppRevision: process.env.PALE_APP_COMMIT || 'not supplied',
      chromium: browser.version(), node: process.version, viewport: { width, height },
      group: collectionName, filteredCount: expected.length, originalMembers
    };
    console.log('CHROMIUM', log.chromium, 'NODE', log.node, 'VIEWPORT', width, height);

    await page.goto(host.accessUrl);
    await results.getByRole('listitem').nth(71).waitFor();
    assert.equal(await results.getByRole('listitem').count(),72);
    await capture('00-fresh-full-history');
    await page.getByText('Switch library', { exact: true }).click();
    const addr=page.getByLabel('Authorized library',{exact:true});
    assert.equal(await addr.inputValue(),library_id);
    assert.deepEqual(await addr.locator('option').evaluateAll(xs=>xs.map(x=>x.value)),[library_id]);
    await selectedCollection().click();
    await page.getByText('Filters', { exact: true }).click();
    await page.getByLabel('Reading status', { exact: true }).selectOption('read');
    await page.getByLabel('Search by title or author', { exact: true }).fill('Example');
    await button('Search').click();
    await results.getByRole('button', { name: expected[0].title, exact: true }).waitFor();
    assert.deepEqual(await tableContents(), expected.map(r => [r.title, r.authors.join(', '), String(r.year)]));
    assert.equal(await selectedCollection().getAttribute('aria-pressed'), 'true');
    await page.getByText('Switch library', { exact: true }).click();
    assert(await noOverflow());
    if (!beforeOnly) {
      const filters = page.getByLabel('Active filters', { exact: true });
      assert(await filters.getByText('Reading status: Read', { exact: true }).isVisible());
      await filters.getByRole('button', { name: 'Clear filters', exact: true }).click();
      await results.getByRole('listitem').nth(10).waitFor();
      assert.equal(await filters.count(), 0);
      assert.equal(await page.getByLabel('Search by title or author', { exact: true }).inputValue(), 'Example');
      await page.getByText('Filters', { exact: true }).click();
      await page.getByLabel('Reading status', { exact: true }).selectOption('read');
      await button('Search').click();
      await results.getByRole('listitem').nth(6).waitFor();
      assert.deepEqual(await tableContents(), expected.map(r => [r.title, r.authors.join(', '), String(r.year)]));
    }
    log.resultGeometry = await results.getByRole('listitem').evaluateAll(rows => rows.map(row => {
      const b = row.getBoundingClientRect();
      return { top: b.top, height: b.height, width: b.width };
    }));
    if (!beforeOnly && width >= 900) assert(log.resultGeometry.every(r => r.height <= 32));
    const prefix = beforeOnly ? 'before-populated' : 'after-populated';
    await capture(prefix);
    if (evidence && process.env.PALE_FACTS_JS) {
      const facts = await page.evaluate('(' + fs.readFileSync(process.env.PALE_FACTS_JS, 'utf8') + ')()');
      Object.assign(facts, { url: 'PALE Web Host / Research Library / Fieldwork protocols', shot: '../' + prefix + '.png' });
      fs.writeFileSync(path.join(evidence, prefix + '-facts.json'), JSON.stringify({ 'populated-library-search': facts }, null, 2) + '\n');
    }
    if (!beforeOnly) {
      // Open the existing result without perturbing the active collection or its filters.
      const first = expected[0];
      await results.getByRole('button', { name: first.title, exact: true }).click();
      const inspector = page.getByRole('region', { name: 'Selected record' });
      await inspector.getByRole('heading', { name: first.title, exact: true }).waitFor();
      assert.equal((await agent.call('library.get', { library_id, id: first.id })).record.year, first.year);
      assert(await page.getByText('Reading status: Read', { exact: true }).isVisible());
      await capture('03-result-open');
      await button('Catalog').click();
      await page.getByLabel('Search by title or author', { exact: true }).fill(title);
      await button('Search').click();
      const importButton = button('Import ' + title);
      await importButton.click();
      const dialog = page.getByRole('dialog', { name: 'Library operation' });
      assert(await dialog.getByText('Riley Example · 2025', { exact: true }).isVisible());
      await capture('04-import-confirmation');
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      assert.deepEqual(await search({ library_id, query: title }), []);
      assert.deepEqual((await collection()).member_ids, originalMembers);
      await importButton.click();
      await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
      await inspector.getByRole('heading', { name: title, exact: true }).waitFor();
      const imported = await search({ library_id, query: title });
      assert.equal(imported.length, 1);
      assert.equal(imported[0].catalog_id, newCatalog.id);
      assert.deepEqual((await collection()).member_ids, originalMembers);
      // Import and adding an item to a collection are each authorized operations.
      await button('Collections').click();
      const block = page.locator('section.query-result').filter({ has: page.getByRole('heading', { name: collectionName, exact: true }) });
      await block.getByLabel('Choose an item').selectOption(imported[0].id);
      await block.getByRole('button', { name: 'Add to collection', exact: true }).click();
      await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
      await block.getByRole('button', { name: 'Remove from collection', exact: true }).waitFor();
      const wantMembers = [...originalMembers, imported[0].id];
      assert.deepEqual((await collection()).member_ids, wantMembers);
      await selectedCollection().click();
      await results.getByRole('button', { name: title, exact: true }).waitFor();
      await page.reload();
      await results.getByRole('button', { name: title, exact: true }).waitFor();
      assert.equal(await selectedCollection().getAttribute('aria-pressed'), 'true');
      const fromCore = await collection();
      assert.deepEqual(fromCore.member_ids, wantMembers);
      const fromAgent = (await search({ library_id })).filter(r => fromCore.member_ids.includes(r.id));
      assert.deepEqual(await tableContents(), fromAgent.map(r => [r.title, r.authors.join(', '), String(r.year)]));
      const snapshot = (await infra.call('env.snapshot')).snapshot.data;
      assert.deepEqual(snapshot.collections.find(c => c.id === fromCore.id).member_ids, wantMembers);
      assert.equal(snapshot.records.filter(r => r.library_id === library_id && r.catalog_id === newCatalog.id).length, 1);
      assert(await noOverflow());
      await capture('05-collection-reloaded');
      log.importedRecord = imported[0].id;
      log.reloadedMembers = fromCore.member_ids;
      log.agentInfraBrowserAgree = true;
    }
    assert.deepEqual(errors, []);
    if (evidence) fs.writeFileSync(path.join(evidence, prefix + '-run.json'), JSON.stringify(log, null, 2) + '\n');
    console.log('PASS:', beforeOnly ? 'seven registered-baseline rows and collection' : 'collection, seven visible title/author/year rows, selected record, import cancel and confirm, add, reload, independent Agent/Core readback');
  } finally {
    await browser?.close();
    await agent?.close();
    await infra?.close();
    await host?.close();
    prepared?.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
