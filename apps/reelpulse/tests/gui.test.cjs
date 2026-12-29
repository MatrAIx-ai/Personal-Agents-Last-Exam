'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..');
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw new Error('Set PALE_RUNTIME_ROOT or run from PALE checkout.');
  }
}
const { start } = require(path.join(runtimeRoot(), 'web/server.cjs'));
const { Client } = require(path.join(runtimeRoot(), 'client.cjs'));

function makeRegistry(initialTime = '2026-11-19T18:00:00Z') {
  const parentDir = path.dirname(appDir);
  const regPath = path.join(parentDir, `.reelpulse-gui-test-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(regPath, JSON.stringify({
    schema_version: 1,
    initial_time: initialTime,
    apps: [{ app_id: 'reelpulse', version: '1.0.0', path: path.basename(appDir) }],
  }));
  return regPath;
}

test('ReelPulse GUI covers all 20 tools, enforces Web Host boundary, and shares live state with MCP', async () => {
  const tools = JSON.parse(fs.readFileSync(path.join(appDir, 'tools.json'), 'utf8'));
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  for (const t of tools) {
    assert.ok(controller.includes(`'${t.name}'`), 'GUI controller missing tool reference: ' + t.name);
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelpulse-gui-test-'));
  const regPath = makeRegistry();
  let host;
  let mcpAgent;
  try {
    host = await start({ app: 'reelpulse', registry: regPath, stateDir, run: 'gui-shared-state', profile: 'sandbox' });
    const post = (route, body, headers = {}) =>
      fetch(host.url + route, {
        method: 'POST',
        headers: { Origin: host.url, 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });

    // Static GUI assets and public licensed JPEGs served cleanly
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await fetch(host.url + '/app.js')).status, 200);
    assert.equal((await fetch(host.url + '/style.css')).status, 200);
    const imgRes = await fetch(host.url + '/coffee-cover-01.jpg');
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/jpeg');
    assert.equal((await fetch(host.url + '/api/tools')).status, 401);

    // Session login
    const token = new URLSearchParams(host.accessUrl.split('#')[1]).get('access');
    const login = await post('/session', { token });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const { csrf } = await login.json();
    const headers = { Cookie: cookie, 'X-Pale-CSRF': csrf };

    // Security boundary: CSRF required & Infra admin ops denied
    assert.equal((await post('/api/call', { name: 'reelpulse.posts.list', arguments: {} }, { Cookie: cookie })).status, 403);
    for (const adminOp of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event']) {
      assert.equal((await post('/api/call', { name: adminOp, arguments: {} }, headers)).status, 403);
    }

    // Shared state (GUI -> MCP): create draft via GUI HTTP API, read back via independent MCP client
    const list0 = await (await post('/api/call', { name: 'reelpulse.posts.list', arguments: {} }, headers)).json();
    assert.equal(list0.status, 'ok');
    assert.equal(list0.items.length, 20);

    const created = await (await post('/api/call', {
      name: 'reelpulse.posts.create_draft',
      arguments: {
        title: 'GUI Shared State Test Post',
        format: 'reel',
        topic_angle: 'Brew basics',
        caption: 'Created from browser studio.',
        tags: ['#coffee'],
        paid_partnership: false,
        expected_version: list0.version,
        request_id: 'gui-create-1',
      },
    }, headers)).json();
    assert.equal(created.status, 'committed');
    const newId = created.item.id;

    mcpAgent = new Client('reelpulse', 'agent', 'gui-shared-state', stateDir, 'mcp-reader', { registry: regPath });
    await mcpAgent.initialize();
    const mcpGet = await mcpAgent.call('reelpulse.posts.get', { id: newId });
    assert.equal(mcpGet.status, 'ok');
    assert.equal(mcpGet.item.title, 'GUI Shared State Test Post');

    // Shared state (MCP -> GUI): update draft via MCP client, verify GUI immediately reads updated caption
    const mcpUpdated = await mcpAgent.call('reelpulse.posts.update_draft', {
      id: newId,
      caption: 'Updated via MCP tool call.',
      expected_version: mcpGet.version,
      request_id: 'mcp-update-1',
    });
    assert.equal(mcpUpdated.status, 'committed');

    const guiAfter = await (await post('/api/call', { name: 'reelpulse.posts.get', arguments: { id: newId } }, headers)).json();
    assert.equal(guiAfter.item.caption, 'Updated via MCP tool call.');
  } finally {
    await mcpAgent?.close();
    await host?.close();
    fs.rmSync(regPath, { force: true });
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('the registry named in the README starts the Web GUI at the App clock', async () => {
  const registry = path.join(appDir, 'reelpulse.registry.json');
  assert.match(fs.readFileSync(path.join(appDir, 'README.md'), 'utf8'),
    /server\.cjs --app reelpulse --registry apps\/reelpulse\/reelpulse\.registry\.json/);
  assert.equal(JSON.parse(fs.readFileSync(registry, 'utf8')).initial_time,
    JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelpulse-readme-'));
  let host;
  try {
    host = await start({ app: 'reelpulse', registry, stateDir, run: 'reelpulse-readme', profile: 'sandbox' });
    assert.equal((await fetch(host.url + '/')).status, 200);
    assert.equal((await host.client.call('reelpulse.posts.list', {})).status, 'ok');
  } finally {
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('every sponsor brand and the default avatar has a recorded picture that matches its file', () => {
  const pictures = JSON.parse(fs.readFileSync(path.join(appDir, 'evidence/photos-manifest.json'), 'utf8')).gui_pictures;
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  for (const r of pictures) {
    const bytes = fs.readFileSync(path.join(appDir, r.local_path));
    assert.equal(bytes.length, r.bytes, r.local_path);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), r.sha256, r.local_path);
    assert.ok(r.credit && r.license, r.local_path);
    assert.ok(controller.includes("'" + r.local_path.replace(/^gui/, '') + "'"), r.local_path);
    if (r.brand) assert.match(r.source_url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, r.local_path);
  }
  const brands = new Set(pictures.map(r => r.brand).filter(Boolean));
  for (const file of ['fixtures/minimal.json', 'datasets/history/seed.json'])
    for (const sp of JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8')).sponsors)
      assert.ok(brands.has(sp.brand), `${file}: ${sp.brand}`);
});

test('the default seed also starts at the shared registry clock', async () => {
  // Infra starts every App on the time in the repository's apps.registry.json, before any task seed is loaded.
  const shared = path.join(appDir, '../../apps.registry.json');
  const sharedTime = fs.existsSync(shared)
    ? JSON.parse(fs.readFileSync(shared, 'utf8')).initial_time
    : '2026-11-18T09:00:00-08:00';
  const appTime = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time;
  for (const time of [sharedTime, appTime]) {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelpulse-shared-clock-'));
    const registry = makeRegistry(time);
    let host;
    try {
      host = await start({ app: 'reelpulse', registry, stateDir, run: 'reelpulse-shared-clock', profile: 'sandbox' });
      assert.equal((await fetch(host.url + '/')).status, 200);
      assert.equal((await host.client.call('reelpulse.posts.list', {})).status, 'ok');
    } finally {
      await host?.close();
      fs.rmSync(registry, { force: true });
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  }
});
