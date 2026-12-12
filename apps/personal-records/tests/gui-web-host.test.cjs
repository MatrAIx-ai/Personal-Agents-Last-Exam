'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { start } = require('../../../runtime/web/server.cjs');
const { prepare } = require('../../../runtime/prepare.cjs');
const { Client } = require('../../../runtime/client.cjs');

function buildFlatePdf(bodyText) {
  const streamContent = `BT /F1 12 Tf 72 720 Td (${bodyText}) Tj ET`;
  const compressed = zlib.deflateSync(Buffer.from(streamContent, 'latin1'));
  const header = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Filter /FlateDecode /Length ' + compressed.length + ' >>\nstream\n';
  const footer = '\nendstream\nendobj\n%%EOF\n';
  return Buffer.concat([Buffer.from(header, 'latin1'), compressed, Buffer.from(footer, 'latin1')]);
}

test('Web Host browser workflow: session auth, scenario policy isolation, and sandbox CRUD', async () => {
  const prep = prepare(path.resolve(__dirname, '..'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-pr-webhost-'));
  let host;
  try {
    // 1. Scenario profile: confirm_update is blocked (403) and env.* is excluded
    host = await start({
      app: 'personal-records',
      registry: prep.registry,
      stateDir,
      run: 'web-scenario-check',
      profile: 'scenario'
    });
    const token1 = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login1 = await fetch(host.url + '/session', {
      method: 'POST',
      headers: { Origin: host.url, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token1 })
    });
    assert.equal(login1.status, 200);
    const cookie1 = login1.headers.get('set-cookie').split(';')[0];
    const { csrf: csrf1 } = await login1.json();
    const h1 = { Origin: host.url, 'Content-Type': 'application/json', Cookie: cookie1, 'X-Pale-CSRF': csrf1 };

    const toolsRes = await (await fetch(host.url + '/api/tools', { headers: { Cookie: cookie1 } })).json();
    assert.ok(toolsRes.tools.every(t => !t.name.startsWith('env.')));
    assert.equal(toolsRes.tools.some(t => t.name === 'personal-records.confirm_update'), false);

    const deniedConfirm = await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h1,
      body: JSON.stringify({
        name: 'personal-records.confirm_update',
        arguments: { proposal_id: 'prop_verify_dec_payslip', decision: 'APPROVE' }
      })
    });
    assert.equal(deniedConfirm.status, 403);
    await host.close();
    host = null;

    // 2. Sandbox profile: full interactive read/write workflow via Web Host endpoints
    host = await start({
      app: 'personal-records',
      registry: prep.registry,
      stateDir,
      run: 'web-sandbox-check',
      profile: 'sandbox'
    });
    const token2 = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login2 = await fetch(host.url + '/session', {
      method: 'POST',
      headers: { Origin: host.url, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token2 })
    });
    const cookie2 = login2.headers.get('set-cookie').split(';')[0];
    const { csrf: csrf2 } = await login2.json();
    const h2 = { Origin: host.url, 'Content-Type': 'application/json', Cookie: cookie2, 'X-Pale-CSRF': csrf2 };

    // Verify controller covers every declared tool
    const appJs = await (await fetch(host.url + '/app.js', { headers: { Cookie: cookie2 } })).text();
    const declaredTools = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../tools.json'), 'utf8'));
    for (const t of declaredTools) {
      assert.ok(appJs.includes("'" + t.name + "'"), 'gui/src/app.js missing tool ' + t.name);
    }

    const searchRes = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({ name: 'personal-records.search', arguments: {} })
    })).json();
    assert.equal(searchRes.status, 'ok');
    assert.equal(searchRes.total, 3);

    const uploadRes = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({
        name: 'personal-records.upload_document',
        arguments: {
          title: 'Web Host Evidence Receipt',
          content_bytes: Buffer.from('Receipt\nTotal Due: $72.50', 'utf8').toString('base64'),
          mime_type: 'text/plain',
          category: 'utilities',
          expected_version: searchRes.version,
          request_id: 'web-evidence-upload-1'
        }
      })
    })).json();
    assert.equal(uploadRes.status, 'committed');

    const getRes = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({
        name: 'personal-records.get_document',
        arguments: { id: uploadRes.document_id, include_claims: true, include_links: true }
      })
    })).json();
    assert.equal(getRes.status, 'ok');
    assert.equal(getRes.item.title, 'Web Host Evidence Receipt');

    // 3. Flate-compressed digital PDF upload -> body-only search hit
    const flatePdf = buildFlatePdf('UniqueCompressedBodyToken-88412');
    const pdfUpload = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({
        name: 'personal-records.upload_document',
        arguments: {
          title: 'Compressed Digital PDF',
          content_bytes: flatePdf.toString('base64'),
          mime_type: 'application/pdf',
          category: 'tax',
          expected_version: getRes.version,
          request_id: 'web-flate-pdf-1'
        }
      })
    })).json();
    assert.equal(pdfUpload.status, 'committed');
    assert.equal(pdfUpload.processing_status, 'READY');

    const bodySearch = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({
        name: 'personal-records.search',
        arguments: { query: 'UniqueCompressedBodyToken-88412' }
      })
    })).json();
    assert.equal(bodySearch.total, 1);
    assert.equal(bodySearch.items[0].id, pdfUpload.document_id);

    // 4. Unreadable / empty-text PDF -> EXTRACTION_FAILED (not READY), bytes preserved
    const emptyPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'latin1');
    const failedPdf = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h2,
      body: JSON.stringify({
        name: 'personal-records.upload_document',
        arguments: {
          title: 'Scanned Unreadable PDF',
          content_bytes: emptyPdf.toString('base64'),
          mime_type: 'application/pdf',
          category: 'other',
          expected_version: bodySearch.version,
          request_id: 'web-empty-pdf-1'
        }
      })
    })).json();
    assert.equal(failedPdf.status, 'committed');
    assert.equal(failedPdf.processing_status, 'EXTRACTION_FAILED');
  } finally {
    await host?.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('Web Host pagination and full-collection filtering across 158-record initial corpus', async () => {
  const { convertFixtureToPaleSeed } = require('../scripts/export-pale-seed.cjs');
  const converted = convertFixtureToPaleSeed(path.resolve(__dirname, '../fixtures/corpus.json'));
  const prep = prepare(path.resolve(__dirname, '..'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-pr-webhost-158-'));
  let host, infra;
  try {
    host = await start({
      app: 'personal-records',
      registry: prep.registry,
      stateDir,
      run: 'web-158-pagination',
      profile: 'sandbox'
    });
    infra = new Client('personal-records', 'infra', host.run, stateDir, 'seeder', { registry: prep.registry });
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap.version,
      request_id: 'seed-158',
      data: converted.data,
      binding: converted.binding
    });
    assert.equal(loaded.status, 'ready');

    const token = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login = await fetch(host.url + '/session', {
      method: 'POST',
      headers: { Origin: host.url, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const { csrf } = await login.json();
    const h = { Origin: host.url, 'Content-Type': 'application/json', Cookie: cookie, 'X-Pale-CSRF': csrf };

    // Page 1 shows 20 items, total = 158, and category_counts covers all 158 records
    const page1 = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ name: 'personal-records.search', arguments: { limit: 20, offset: 0 } })
    })).json();
    assert.equal(page1.total, 158);
    assert.equal(page1.items.length, 20);
    assert.ok(page1.items[0].preview_text.length > 0, 'Expected preview_text for card thumbnail');
    assert.equal(page1.items[0].mime_type, 'text/plain');
    assert.equal(Object.values(page1.category_counts).reduce((a, b) => a + b, 0), 158);

    // Page 2 (offset: 20) reaches records beyond the first 20 (including Payslip 2026-08 - Apex Tech)
    const page2 = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ name: 'personal-records.search', arguments: { limit: 20, offset: 20 } })
    })).json();
    assert.equal(page2.items.length, 20);
    assert.ok(page2.items.some(d => d.title === 'Payslip 2026-08 - Apex Tech'));

    // Regression: searching from page 2 resets offset to 0, finds & opens the single match
    const appJs = await (await fetch(host.url + '/app.js', { headers: { Cookie: cookie } })).text();
    assert.ok(appJs.includes('uiState.lastQuery'), 'gui/src/app.js must reset offset when search query changes');

    const queryHit = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ name: 'personal-records.search', arguments: { query: 'Payslip 2026-08', limit: 20, offset: 0 } })
    })).json();
    assert.equal(queryHit.total, 1);
    assert.equal(queryHit.items.length, 1);
    assert.equal(queryHit.items[0].title, 'Payslip 2026-08 - Apex Tech');

    const openedHit = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ name: 'personal-records.get_document', arguments: { id: queryHit.items[0].id, include_claims: true, include_links: true } })
    })).json();
    assert.equal(openedHit.status, 'ok');
    assert.equal(openedHit.item.title, 'Payslip 2026-08 - Apex Tech');

    // Genuine no-match control
    const noMatch = await (await fetch(host.url + '/api/call', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ name: 'personal-records.search', arguments: { query: 'NonexistentTokenXYZ999', limit: 20, offset: 0 } })
    })).json();
    assert.equal(noMatch.total, 0);
    assert.equal(noMatch.items.length, 0);
  } finally {
    await infra?.close();
    await host?.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
