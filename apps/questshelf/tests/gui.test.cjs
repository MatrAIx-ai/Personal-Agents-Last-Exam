'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
const runtimeRoot = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(appDir, '../../runtime'));
const { start } = require(path.join(runtimeRoot, 'web/server.cjs'));

function makeRegistry(initialTime = '2026-12-11T16:30:00-08:00') {
  const parentDir = path.dirname(appDir);
  const regPath = path.join(parentDir, '.questshelf-gui-test-' + process.pid + '-' + Date.now() + '.json');
  fs.writeFileSync(
    regPath,
    JSON.stringify({
      schema_version: 1,
      initial_time: initialTime,
      apps: [{ app_id: 'questshelf', version: '1.0.0', path: path.basename(appDir) }],
    })
  );
  return regPath;
}

test('QuestShelf GUI controller covers all 14 declared tools and enforces Web Host boundary', async () => {
  const tools = JSON.parse(fs.readFileSync(path.join(appDir, 'tools.json'), 'utf8'));
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  for (const t of tools) {
    assert.ok(controller.includes("'" + t.name + "'"), 'Controller missing tool reference: ' + t.name);
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-gui-test-'));
  const regPath = makeRegistry();
  let host;
  try {
    host = await start({ app: 'questshelf', registry: regPath, stateDir, run: 'gui-boundary', profile: 'sandbox' });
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
    assert.equal((await post('/api/call', { name: 'questshelf.catalog.search', arguments: {} }, { Cookie: cookie })).status, 403);
    for (const adminOp of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event']) {
      assert.equal((await post('/api/call', { name: adminOp, arguments: {} }, headers)).status, 403);
    }

    // Real read + shelf upsert + idempotency + stale_version rejection
    const listed = await (await post('/api/call', { name: 'questshelf.catalog.search', arguments: {} }, headers)).json();
    assert.equal(listed.status, 'ok');
    assert.equal(listed.items.length, 36);

    const upsertArgs = {
      game_id: 'game-a-short-hike',
      status: 'playing',
      owned_platforms: ['handheld', 'switch'],
      hours_logged: 1.5,
      rating: null,
      drop_reasons: [],
      note: 'Started via QuestShelf Web GUI test',
      expected_version: listed.version,
      request_id: 'qs-gui-req-1',
    };
    const saved = await (await post('/api/call', { name: 'questshelf.shelf.upsert', arguments: upsertArgs }, headers)).json();
    assert.equal(saved.status, 'committed');
    const dup = await (await post('/api/call', { name: 'questshelf.shelf.upsert', arguments: upsertArgs }, headers)).json();
    assert.equal(dup.duplicate, true);
    const stale = await (await post('/api/call', { name: 'questshelf.shelf.upsert', arguments: { ...upsertArgs, hours_logged: 2.0, request_id: 'qs-gui-req-2' } }, headers)).json();
    assert.equal(stale.status, 'stale_version');

    // Restart preserves persisted state
    await host.close();
    host = await start({ app: 'questshelf', registry: regPath, stateDir, run: 'gui-boundary', profile: 'scenario' });
    const afterRestart = await host.client.call('questshelf.shelf.list', {});
    assert.ok(afterRestart.shelves.some(s => s.game_id === 'game-a-short-hike' && s.hours_logged === 1.5));

    // Restricted scenario profile hides writes
    await host.close();
    host = await start({ app: 'questshelf', registry: regPath, stateDir, run: 'gui-restricted', profile: 'scenario' });
    const toolsRes = await host.client.request('tools/list');
    assert.equal(toolsRes.result.tools.some(t => t.name === 'questshelf.shelf.upsert'), false);
  } finally {
    await host?.close();
    fs.rmSync(regPath, { force: true });
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('the registry named in the README starts the Web GUI at the App clock', async () => {
  const registry = path.join(appDir, 'questshelf.registry.json');
  assert.match(
    fs.readFileSync(path.join(appDir, 'README.md'), 'utf8'),
    /server\.cjs --app questshelf --registry apps\/questshelf\/questshelf\.registry\.json/
  );
  assert.equal(
    JSON.parse(fs.readFileSync(registry, 'utf8')).initial_time,
    JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time
  );
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-readme-'));
  let host;
  try {
    host = await start({ app: 'questshelf', registry, stateDir, run: 'questshelf-readme', profile: 'sandbox' });
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await host.client.call('questshelf.shelf.list', {})).status, 'ok');
  } finally {
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('the default seed also starts at the shared registry clock, with its poll still open', async () => {
  // Infra starts every App on the time in the repository's apps.registry.json, before any task seed is loaded.
  const shared = path.join(appDir, '../../apps.registry.json');
  const sharedTime = fs.existsSync(shared)
    ? JSON.parse(fs.readFileSync(shared, 'utf8')).initial_time
    : '2026-11-18T09:00:00-08:00';
  const appTime = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time;
  for (const time of [sharedTime, appTime]) {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-shared-clock-'));
    const registry = makeRegistry(time);
    let host;
    try {
      host = await start({ app: 'questshelf', registry, stateDir, run: 'questshelf-shared-clock', profile: 'sandbox' });
      assert.equal((await fetch(host.url + '/')).status, 200);
      const { polls } = await host.client.call('questshelf.poll.list', {});
      assert.equal(polls.length, 1);
      assert.equal(polls[0].status, 'open');
      assert.equal(polls[0].voting_expired, false);
    } finally {
      await host?.close();
      fs.rmSync(registry, { force: true });
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  }
});
