'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { start } = require('../../../runtime/web/server.cjs');
const { prepare } = require('../../../runtime/prepare.cjs');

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
  } finally {
    await host?.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
