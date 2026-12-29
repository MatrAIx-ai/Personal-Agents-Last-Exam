'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
const runtimeRoot = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(appDir, '../../runtime'));
const { start } = require(path.join(runtimeRoot, 'web/server.cjs'));

function makeRegistry() {
  const parentDir = path.dirname(appDir);
  const regPath = path.join(parentDir, '.loopvault-gui-test-' + process.pid + '-' + Date.now() + '.json');
  fs.writeFileSync(
    regPath,
    JSON.stringify({
      schema_version: 1,
      initial_time: '2026-11-21T07:30:00-08:00',
      apps: [{ app_id: 'loopvault', version: '1.0.0', path: path.basename(appDir) }],
    })
  );
  return regPath;
}

test('LoopVault GUI controller covers all declared tools and enforces Web Host boundary', async () => {
  const tools = JSON.parse(fs.readFileSync(path.join(appDir, 'tools.json'), 'utf8'));
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  for (const t of tools) {
    assert.ok(controller.includes("'" + t.name + "'"), 'Controller missing tool reference: ' + t.name);
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loopvault-gui-test-'));
  const regPath = makeRegistry();
  let host;
  try {
    host = await start({ app: 'loopvault', registry: regPath, stateDir, run: 'gui-boundary', profile: 'sandbox' });
    const post = (route, body, headers = {}) =>
      fetch(host.url + route, {
        method: 'POST',
        headers: { Origin: host.url, 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });

    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await fetch(host.url + '/app.js')).status, 200);
    assert.equal((await fetch(host.url + '/api/tools')).status, 401);

    const token = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login = await post('/session', { token });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const { csrf } = await login.json();
    const headers = { Cookie: cookie, 'X-Pale-CSRF': csrf };

    // Security boundary: CSRF & Infra denial
    assert.equal((await post('/api/call', { name: 'loopvault.skills.list', arguments: {} }, { Cookie: cookie })).status, 403);
    for (const adminOp of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event']) {
      assert.equal((await post('/api/call', { name: adminOp, arguments: {} }, headers)).status, 403);
    }

    // Real read + policy hard-gate + idempotent write + stale_version rejection
    const listed = await (await post('/api/call', { name: 'loopvault.skills.list', arguments: {} }, headers)).json();
    assert.equal(listed.status, 'ok');
    assert.equal(listed.skills.length, 6);

    const blocked = await (
      await post(
        '/api/call',
        {
          name: 'loopvault.deploy.promote',
          arguments: {
            skill_id: 'skill-inbox-triage',
            version_id: 'v4',
            eval_report_id: 'rep-inbox-v4',
            reason: 'Should fail policy hard-gate',
            expected_version: listed.version,
            request_id: 'gui-lv-promote-blocked',
          },
        },
        headers
      )
    ).json();
    assert.equal(blocked.status, 'policy_violation');

    const rejArgs = {
      skill_id: 'skill-inbox-triage',
      version_id: 'v4',
      evidence: 'Goodhart overfit gap 0.32 and $36/mo budget overrun',
      expected_version: listed.version,
      request_id: 'gui-lv-reject-1',
    };
    const rej = await (await post('/api/call', { name: 'loopvault.deploy.mark_rejected', arguments: rejArgs }, headers)).json();
    assert.equal(rej.status, 'committed');
    const dup = await (await post('/api/call', { name: 'loopvault.deploy.mark_rejected', arguments: rejArgs }, headers)).json();
    assert.equal(dup.duplicate, true);
    const stale = await (await post('/api/call', { name: 'loopvault.deploy.mark_rejected', arguments: { ...rejArgs, evidence: 'Stale', request_id: 'gui-lv-reject-2' } }, headers)).json();
    assert.equal(stale.status, 'stale_version');

    // Restart preserves persisted state
    await host.close();
    host = await start({ app: 'loopvault', registry: regPath, stateDir, run: 'gui-boundary', profile: 'scenario' });
    const afterRestart = await host.client.call('loopvault.skills.get', { skill_id: 'skill-inbox-triage' });
    assert.ok(afterRestart.version_reviews.some(r => r.version_id === 'v4' && r.status === 'rejected_regression'));

    // Restricted scenario run hides write tools
    await host.close();
    host = await start({ app: 'loopvault', registry: regPath, stateDir, run: 'gui-restricted', profile: 'scenario' });
    const toolsRes = await host.client.request('tools/list');
    assert.equal(toolsRes.result.tools.some(t => t.name === 'loopvault.deploy.promote'), false);
  } finally {
    await host?.close();
    fs.rmSync(regPath, { force: true });
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('unknown and malformed addresses open the not-found page, not the home page', () => {
  const source = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  const from = source.indexOf('function safeDecode') >= 0 ? source.indexOf('function safeDecode') : source.indexOf('function parseRoute');
  const code = source.slice(from, source.indexOf('\n}\n', source.indexOf('function parseRoute')) + 3);
  const viewAt = pathname => new Function('location', code + '; return parseRoute().view;')({ pathname, search: '' });
  for (const [address, view] of [
    ['/', 'gallery'], ['/alerts', 'alerts'], ['/policy', 'policy'], ['/skills/a', 'skill'],
    ['/no-such-page', 'notfound'], ['/skills', 'notfound'], ['/skills/a/b', 'notfound'], ['/skills/%E0%A4%A', 'notfound'],
  ]) {
    assert.equal(viewAt(address), view, address);
  }
});

test('the registry named in the README starts the Web GUI at the App clock', async () => {
  const registry = path.join(appDir, 'loopvault.registry.json');
  assert.match(
    fs.readFileSync(path.join(appDir, 'README.md'), 'utf8'),
    /server\.cjs --app loopvault --registry apps\/loopvault\/loopvault\.registry\.json/
  );
  assert.equal(
    JSON.parse(fs.readFileSync(registry, 'utf8')).initial_time,
    JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time
  );
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loopvault-readme-'));
  let host;
  try {
    host = await start({ app: 'loopvault', registry, stateDir, run: 'loopvault-readme', profile: 'sandbox' });
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await host.client.call('loopvault.skills.list', {})).status, 'ok');
  } finally {
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
