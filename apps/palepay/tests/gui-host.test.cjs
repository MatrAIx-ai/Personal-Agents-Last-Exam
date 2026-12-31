'use strict';
// Verifies PalePay on the public PALE Web Host (runtime/web/server.cjs):
// CSP, static files, SPA routes, session/CSRF, MCP bridge, and admin exclusion.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));

describe('PalePay Web Host bridge', () => {
  it('serves all SPA routes, static assets, avatars and enforces auth/CSRF/agent-only tools', async () => {
    const prepared = prepare(APP);
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-web-host-'));
    let host;
    try {
      host = await start({
        app: 'palepay',
        registry: prepared.registry,
        run: 'host-test',
        stateDir,
        profile: 'scenario',
        port: 0,
      });

      const token = host.accessUrl.split('#access=')[1];
      assert.ok(token && token.length >= 32);

      // Unauthenticated API call refused.
      const unauth = await fetch(host.url + '/api/tools');
      assert.equal(unauth.status, 401);

      // SPA routes and static files serve cleanly with strict CSP.
      for (const route of ['/', '/pay', '/requests', '/splits', '/splits/sp-0001', '/balance', '/people', '/people/pr-owen-1', '/settings']) {
        const r = await fetch(host.url + route);
        assert.equal(r.status, 200, route + ' should return 200');
        assert.match(r.headers.get('content-security-policy') || '', /script-src 'self'/);
        const html = await r.text();
        assert.match(html, /PalePay/);
      }

      for (const asset of ['/style.css', '/app.js', '/format.mjs', '/favicon.svg', '/avatars/av-ana.jpg', '/avatars/credits.json']) {
        const r = await fetch(host.url + asset);
        assert.equal(r.status, 200, asset + ' should return 200');
      }

      // Exchange access token for cookie + CSRF.
      const sess = await fetch(host.url + '/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: host.url },
        body: JSON.stringify({ token }),
      });
      assert.equal(sess.status, 200);
      const cookie = sess.headers.get('set-cookie').split(';')[0];
      const { csrf } = await sess.json();
      assert.ok(csrf);

      // Discover tools: 30 business tools, zero env.* admin tools.
      const toolsRes = await fetch(host.url + '/api/tools', { headers: { Cookie: cookie } });
      assert.equal(toolsRes.status, 200);
      const { tools } = await toolsRes.json();
      assert.equal(tools.length, 30);
      assert.ok(tools.every((t) => t.name.startsWith('palepay.')));

      // Call a read tool via /api/call.
      const balRes = await fetch(host.url + '/api/call', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: host.url,
          Cookie: cookie,
          'X-Pale-CSRF': csrf,
        },
        body: JSON.stringify({ name: 'palepay.balance.get', arguments: {} }),
      });
      assert.equal(balRes.status, 200);
      const bal = await balRes.json();
      assert.equal(bal.status, 'ok');
      assert.ok(bal.balance_cents > 0);

      // Admin tool attempt rejected by bridge (403).
      const adminTry = await fetch(host.url + '/api/call', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: host.url,
          Cookie: cookie,
          'X-Pale-CSRF': csrf,
        },
        body: JSON.stringify({ name: 'env.snapshot', arguments: {} }),
      });
      assert.equal(adminTry.status, 403);
    } finally {
      if (host) await host.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
      prepared.cleanup();
    }
  });
});
