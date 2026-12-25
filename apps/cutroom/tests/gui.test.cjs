'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = path.resolve(__dirname, '..'); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw new Error('Use the PALE checkout or set PALE_RUNTIME_ROOT.');
  }
}

const rt = runtimeRoot();
const { prepare } = require(path.join(rt, 'prepare.cjs'));
const { Client } = require(path.join(rt, 'client.cjs'));
const { start } = require(path.join(rt, 'web/server.cjs'));

async function openSession(host) {
  const token = new URL(host.accessUrl).hash.replace(/^#access=/, '');
  const r = await fetch(`${host.url}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: host.url },
    body: JSON.stringify({ token }),
  });
  assert.equal(r.status, 200);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const { csrf } = await r.json();
  return {
    cookie,
    csrf,
    async get(p) {
      return fetch(`${host.url}${p}`, { headers: { Cookie: cookie } });
    },
    async call(name, args = {}) {
      const res = await fetch(`${host.url}/api/call`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: host.url,
          Cookie: cookie,
          'X-Pale-CSRF': csrf,
        },
        body: JSON.stringify({ name, arguments: args }),
      });
      return { status: res.status, body: await res.json() };
    },
  };
}

test('CutRoom Web GUI serves static files, real JPEG assets, enforces CSRF/Infra boundary, and shares live MCP state', async () => {
  const appDir = path.resolve(__dirname, '..');
  const prep = prepare(appDir);
  const host = await start({
    app: 'cutroom',
    registry: prep.registry,
    run: 'cutroom-gui-test',
    stateDir: path.join(prep.root, 'state'),
    profile: 'sandbox',
  });
  const mcpAgent = new Client('cutroom', 'agent', 'cutroom-gui-test', path.join(prep.root, 'state'), 'gui-peer', { registry: prep.registry });
  try {
    await mcpAgent.initialize();

    // Unauthenticated API blocked
    assert.equal((await fetch(`${host.url}/api/tools`)).status, 401);

    // Static assets, SPA routes, and bundled real JPEGs served
    for (const p of ['/', '/projects/ep14', '/projects/ep14/thumbnails', '/projects/ep14/review', '/library']) {
      const r = await fetch(`${host.url}${p}`);
      assert.equal(r.status, 200, p);
      assert.match(await r.text(), /CutRoom/);
    }
    for (const asset of ['/thumb-a.jpg', '/thumb-b.jpg', '/keyframe-0845.jpg', '/ep16-keyframe.jpg']) {
      const r = await fetch(`${host.url}${asset}`);
      assert.equal(r.status, 200, asset);
      assert.equal(r.headers.get('content-type'), 'image/jpeg');
      const buf = Buffer.from(await r.arrayBuffer());
      assert.ok(buf.length > 1000 && buf[0] === 0xff && buf[1] === 0xd8, `${asset} is a real JPEG`);
    }

    const web = await openSession(host);

    // All 13 tools discovered in sandbox profile
    const toolsRes = await web.get('/api/tools');
    assert.equal(toolsRes.status, 200);
    const { tools } = await toolsRes.json();
    assert.equal(tools.length, 13);

    // Missing CSRF rejected; Infra tools rejected
    const noCsrf = await fetch(`${host.url}/api/call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host.url, Cookie: web.cookie },
      body: JSON.stringify({ name: 'cutroom.projects.list', arguments: {} }),
    });
    assert.equal(noCsrf.status, 403);
    const infraBlocked = await web.call('env.reset', {});
    assert.equal(infraBlocked.status, 403);

    // GUI -> MCP bi-directional live state
    const listed = await web.call('cutroom.projects.list', {});
    assert.equal(listed.status, 200);
    assert.equal(listed.body.items.length, 6);
    let version = listed.body.version;

    const updated = await web.call('cutroom.projects.update_metadata', {
      id: 'ep14',
      patch: { title: 'Laptop battery-life review (final cut)' },
      expected_version: version,
      request_id: 'gui-meta-1',
    });
    assert.equal(updated.body.status, 'committed');
    version = updated.body.version;
    const mcpCheck = await mcpAgent.call('cutroom.projects.get', { id: 'ep14' });
    assert.equal(mcpCheck.item.title, 'Laptop battery-life review (final cut)');

    // GUI adds & resolves note -> MCP sees it
    const added = await web.call('cutroom.cuts.add_note', {
      id: 'ep14', cut_id: 'v3', note_id: 'gui-note-1', timecode: '05:15',
      text: 'Check lower-third margin on mobile.', expected_version: version, request_id: 'gui-note-req',
    });
    assert.equal(added.body.status, 'committed');
    version = added.body.version;
    const resolved = await web.call('cutroom.cuts.resolve_note', {
      id: 'ep14', cut_id: 'v3', note_id: 'gui-note-1', expected_version: version, request_id: 'gui-res-req',
    });
    assert.equal(resolved.body.status, 'committed');
    version = resolved.body.version;
    const mcpNotes = await mcpAgent.call('cutroom.cuts.list_notes', { id: 'ep14', cut_id: 'v3' });
    assert.ok(mcpNotes.items.some(n => n.id === 'gui-note-1' && n.resolved_at));

    // MCP -> GUI bi-directional live state (thumbnail selection)
    const mcpThumb = await mcpAgent.call('cutroom.projects.set_thumbnail', {
      id: 'ep14', cut_id: 'v3', asset_id: 'thumb-b', expected_version: version, request_id: 'mcp-thumb-1',
    });
    assert.equal(mcpThumb.status, 'committed');
    version = mcpThumb.version;
    const webGet = await web.call('cutroom.projects.get', { id: 'ep14' });
    assert.equal(webGet.body.item.cuts.find(c => c.id === 'v3').active_thumbnail, 'thumb-b');

    // Library search + track assignment clears music blocker
    const lib = await web.call('cutroom.library.search', {
      kind: 'bgm', mood: 'upbeat', max_bpm: 114, license_scope: 'commercial_sponsored', active: true,
    });
    assert.deepEqual(lib.body.items.map(t => t.id), ['bgm-synth-11', 'bgm-synth-12']);
    const swapped = await web.call('cutroom.projects.assign_track', {
      id: 'ep14', track_id: 'bgm-synth-12', expected_version: version, request_id: 'gui-bgm-1',
    });
    assert.equal(swapped.body.status, 'committed');
    const audit = await web.call('cutroom.projects.audit_clearance', { id: 'ep14' });
    assert.ok(!audit.body.blockers.some(b => b.code === 'invalid_license'));
  } finally {
    await mcpAgent.close();
    await host.close();
    prep.cleanup();
  }
});

test('the registry named in the README starts the Web GUI at the App clock', async () => {
  const appDir = path.resolve(__dirname, '..');
  const registry = path.join(appDir, 'cutroom.registry.json');
  assert.match(fs.readFileSync(path.join(appDir, 'README.md'), 'utf8'),
    /server\.cjs --app cutroom --registry apps\/cutroom\/cutroom\.registry\.json/);
  assert.equal(JSON.parse(fs.readFileSync(registry, 'utf8')).initial_time,
    JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cutroom-readme-'));
  let host;
  try {
    host = await start({ app: 'cutroom', registry, stateDir, run: 'cutroom-readme', profile: 'sandbox' });
    const web = await openSession(host);
    assert.equal((await web.call('cutroom.projects.list')).body.status, 'ok');
  } finally {
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('every B-roll clip and the channel avatar has a recorded, licensed picture that the GUI serves', () => {
  const appDir = path.resolve(__dirname, '..');
  const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
  const gui = read('gui/frames/manifest.json');
  const evidence = read('evidence/frames-manifest.json');
  const clips = read('datasets/history/seed.json').library.filter(t => t.kind === 'b_roll');
  assert.deepEqual(evidence.b_roll.map(r => r.item_id), clips.map(t => t.id));
  assert.equal(new Set(evidence.b_roll.map(r => r.path)).size, clips.length, 'each clip has its own picture');
  for (const r of [...evidence.b_roll, evidence.channel_avatar]) {
    const bytes = fs.readFileSync(path.join(appDir, r.path));
    assert.equal(bytes.length, r.bytes, r.path);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), r.sha256, r.path);
    assert.match(r.license, /^(CC0|CC BY|Public domain)/i, r.path);
    assert.match(r.source_url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, r.path);
    assert.ok(r.credit && r.description, r.path);
  }
  for (const r of evidence.b_roll) {
    assert.equal(r.title, clips.find(t => t.id === r.item_id).title);
    assert.deepEqual(gui[r.item_id], { file: r.path.replace(/^(gui|assets)\//, '/'), alt: r.description });
  }
  assert.match(fs.readFileSync(path.join(appDir, 'gui/index.html'), 'utf8'), /<img class="channel-avatar" src="\/channel-avatar\.jpg"/);
});
