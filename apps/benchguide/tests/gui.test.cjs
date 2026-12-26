'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
const runtimeRoot = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(appDir, '../../runtime'));
const { start } = require(path.join(runtimeRoot, 'web/server.cjs'));

function makeRegistry(tmpDir) {
  const rel = path.relative(tmpDir, appDir).split(path.sep).join('/');
  // registry.cjs enforces package paths stay inside the registry root, so place registry at parent of appDir
  const parentDir = path.dirname(appDir);
  const regPath = path.join(parentDir, '.benchguide-gui-test-' + process.pid + '-' + Date.now() + '.json');
  fs.writeFileSync(
    regPath,
    JSON.stringify({
      schema_version: 1,
      initial_time: '2026-11-18T09:00:00-08:00',
      apps: [{ app_id: 'benchguide', version: '1.0.0', path: path.basename(appDir) }],
    })
  );
  return regPath;
}

test('BenchGuide GUI controller covers all declared tools and enforces Web Host boundary', async () => {
  const tools = JSON.parse(fs.readFileSync(path.join(appDir, 'tools.json'), 'utf8'));
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  for (const t of tools) {
    assert.ok(controller.includes("'" + t.name + "'"), 'Controller missing tool reference: ' + t.name);
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchguide-gui-test-'));
  const regPath = makeRegistry(stateDir);
  let host;
  try {
    host = await start({ app: 'benchguide', registry: regPath, stateDir, run: 'gui-boundary', profile: 'sandbox' });
    const post = (route, body, headers = {}) =>
      fetch(host.url + route, {
        method: 'POST',
        headers: { Origin: host.url, 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });

    // Static assets served cleanly
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await fetch(host.url + '/app.js')).status, 200);
    assert.equal((await fetch(host.url + '/api/tools')).status, 401);

    // Session login
    const token = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login = await post('/session', { token });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const { csrf } = await login.json();
    const headers = { Cookie: cookie, 'X-Pale-CSRF': csrf };

    // Security boundary: CSRF & Infra denial
    assert.equal((await post('/api/call', { name: 'benchguide.catalog.search', arguments: {} }, { Cookie: cookie })).status, 403);
    for (const adminOp of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event']) {
      assert.equal((await post('/api/call', { name: adminOp, arguments: {} }, headers)).status, 403);
    }

    // Real read + idempotent write + stale_version rejection
    const listed = await (await post('/api/call', { name: 'benchguide.catalog.search', arguments: { sort_by: 'weighted' } }, headers)).json();
    assert.equal(listed.status, 'ok');
    assert.ok(listed.items.length >= 20);

    const saveArgs = {
      product_id: 'purifier-hushflow-p4',
      note: 'GUI host test note',
      expected_version: listed.version,
      request_id: 'gui-req-1',
    };
    const saved = await (await post('/api/call', { name: 'benchguide.shortlist.save', arguments: saveArgs }, headers)).json();
    assert.equal(saved.status, 'committed');
    const dup = await (await post('/api/call', { name: 'benchguide.shortlist.save', arguments: saveArgs }, headers)).json();
    assert.equal(dup.duplicate, true);
    const stale = await (await post('/api/call', { name: 'benchguide.shortlist.save', arguments: { ...saveArgs, note: 'Stale', request_id: 'gui-req-2' } }, headers)).json();
    assert.equal(stale.status, 'stale_version');

    // Restart preserves persisted state
    await host.close();
    host = await start({ app: 'benchguide', registry: regPath, stateDir, run: 'gui-boundary', profile: 'scenario' });
    const afterRestart = await host.client.call('benchguide.shortlist.list', {});
    assert.ok(afterRestart.shortlist.some(s => s.product_id === 'purifier-hushflow-p4' && s.note === 'GUI host test note'));

    // Restricted scenario run blocks writes
    await host.close();
    host = await start({ app: 'benchguide', registry: regPath, stateDir, run: 'gui-restricted', profile: 'scenario' });
    const toolsRes = await host.client.request('tools/list');
    assert.equal(toolsRes.result.tools.some(t => t.name === 'benchguide.shortlist.save'), false);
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
    ['/', 'catalog'], ['/shortlist', 'shortlist'], ['/compare', 'compare'], ['/compare/a-vs-b', 'compare'], ['/reviews/a', 'review'],
    ['/no-such-page', 'notfound'], ['/reviews', 'notfound'], ['/reviews/a/b', 'notfound'], ['/reviews/%E0%A4%A', 'notfound'], ['/compare/%E0%A4%A', 'notfound'],
  ]) {
    assert.equal(viewAt(address), view, address);
  }
});

test('the registry named in the README starts the Web GUI at the App clock', async () => {
  const registry = path.join(appDir, 'benchguide.registry.json');
  assert.match(
    fs.readFileSync(path.join(appDir, 'README.md'), 'utf8'),
    /server\.cjs --app benchguide --registry apps\/benchguide\/benchguide\.registry\.json/
  );
  assert.equal(
    JSON.parse(fs.readFileSync(registry, 'utf8')).initial_time,
    JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time
  );
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchguide-readme-'));
  let host;
  try {
    host = await start({ app: 'benchguide', registry, stateDir, run: 'benchguide-readme', profile: 'sandbox' });
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await host.client.call('benchguide.shortlist.list', {})).status, 'ok');
  } finally {
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
