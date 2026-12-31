'use strict';
// Serves the 2.1.0 pages from the public Web Host on the minimal fixture and checks
// them with Node's fetch only: the files the Host serves, the Agent bridge, the reads
// the pages make, a write sent the way the pages send it and read back through a
// separate MCP connection, a stale write, and the Host's refusals.
// Run from a public checkout: node --test tests/web.integration.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {MASTER} = require('./support.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/web/server.cjs'));
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const walk = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

test('the pages are served by the public Web Host and read and write only through the Agent bridge', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-web-')), registry = path.join(app, 'registry.local.json'), run = 'web-fixture';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const mcp = new Client('keyhollow', 'agent', run, stateDir, 'keyhollow-web-reader', {registry});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-web-loader', {registry});
  try {
    await mcp.initialize(); await infra.initialize();
    // The App's default seed is the family dataset; these checks run on the smoke fixture.
    assert.equal((await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'web-load-smoke',
      ...require('../dev/bundles.cjs').smokeSeed()})).status, 'ready');
    const origin = host.url, token = host.accessUrl.split('#access=')[1];
    assert.equal((await fetch(origin + '/api/tools', {headers:{Origin:origin}})).status, 401, 'data needs the access session');
    const session = await fetch(origin + '/session', {method:'POST', headers:{Origin:origin, 'Content-Type':'application/json'}, body:JSON.stringify({token})});
    const cookie = session.headers.get('set-cookie').split(';')[0], {csrf} = await session.json();
    const headers = {Origin:origin, Cookie:cookie};
    const post = (name, args = {}, extra = {}) => fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json', 'X-Pale-CSRF':csrf, ...extra},
      body:JSON.stringify({name, arguments:args})});
    const call = async (name, args) => { const r = await post(name, args); assert.equal(r.status, 200, name); return r.json(); };

    // The document, the controller, the styles, the logo, every page module and every site icon.
    const gui = read('contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
    for (const [url, file, type] of [['/', web.page, 'text/html'], ['/app.js', web.controller, 'text/javascript'], ['/style.css', web.style, 'text/css'],
      ['/favicon.svg', web.icon, 'image/svg+xml']]) {
      const r = await fetch(origin + url, {headers});
      assert.equal(r.status, 200, url);
      assert.ok(r.headers.get('content-type').startsWith(type), url);
      assert.match(r.headers.get('content-security-policy'), /script-src 'self'; style-src 'self'/, url);
      assert.equal(await r.text(), fs.readFileSync(path.join(app, file), 'utf8'), url);
    }
    const modules = walk(path.join(app, web.root, 'src')).filter(f => f.endsWith('.js'));
    let source = '';
    for (const file of modules) {
      const url = '/' + path.relative(path.join(app, web.root), file).split(path.sep).join('/');
      const r = await fetch(origin + url, {headers});
      assert.equal(r.status, 200, url);
      assert.ok(r.headers.get('content-type').startsWith('text/javascript'), url);
      source += await r.text();
    }
    assert.equal((await fetch(origin + '/shared/client.js', {headers})).status, 200);
    const manifest = await (await fetch(origin + '/public/site-icons/manifest.json', {headers})).json();
    assert.ok(manifest.icons.length >= 10);
    for (const icon of manifest.icons) {
      const bytes = Buffer.from(await (await fetch(origin + '/public/site-icons/' + icon.file, {headers})).arrayBuffer());
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), icon.sha256, icon.host);
      assert.match(icon.source, /^https:\/\/icons\.bitwarden\.net\//);
    }
    // Every breach of the fixture has its published logo, served from the page's own origin.
    const logos = new Map(manifest.breach_logos.map(l => [l.file, l]));
    for (const breach of require('../fixtures/minimal.json').reference.breaches) {
      const logo = logos.get(breach.logo_path.split('/').pop());
      assert.ok(logo, breach.id);
      const bytes = Buffer.from(await (await fetch(origin + '/public/breach-logos/' + logo.file, {headers})).arrayBuffer());
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), logo.sha256, logo.file);
      assert.equal(logo.source, breach.logo_path, logo.file);
    }
    // Keyhollow's drawings and the card brand logos: each folder holds exactly the files its manifest lists, served as recorded.
    for (const [folder, key] of [['drawings', 'drawings'], ['card-brands', 'logos']]) {
      const listed = (await (await fetch(origin + '/public/' + folder + '/manifest.json', {headers})).json())[key];
      assert.deepEqual(listed.map(p => p.file).sort(), fs.readdirSync(path.join(app, 'gui/public', folder)).filter(f => f !== 'manifest.json').sort(), folder);
      for (const picture of listed) {
        const r = await fetch(origin + '/public/' + folder + '/' + picture.file, {headers}), bytes = Buffer.from(await r.arrayBuffer());
        assert.ok(r.headers.get('content-type').startsWith(picture.content_type), picture.file);
        assert.equal(bytes.length, picture.bytes, picture.file);
        assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), picture.sha256, picture.file);
        assert.ok(!/<script|foreignObject|\son[a-z]+\s*=|href="(?!#|data:image\/)/i.test(bytes.toString('utf8')), picture.file + ' has no script, event attribute or outside reference');
      }
    }
    // No inline script or style, and no request to another origin.
    const page = fs.readFileSync(path.join(app, web.page), 'utf8');
    assert.ok(!/<script(?![^>]*\bsrc=)/.test(page) && !/\sstyle=/.test(page) && !/<style/.test(page), 'the document has no inline script or style');
    assert.ok(!/setAttribute\(['"]style|innerHTML\s*=|https?:\/\/(?!127\.0\.0\.1)[a-z]/i.test(source.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '').replace(/'http:\/\/' \+/g, '')),
      'the pages set no style attribute or HTML and name no outside address');

    // Every declared route is drawn by a route of the controller.
    const patterns = [...source.matchAll(/path:'([^']+)'/g)].map(m => m[1])
      .concat([...source.matchAll(/\['(\/[^']+)', '/g)].map(m => m[1]))
      .map(p => new RegExp('^' + p.replace(/:[a-zA-Z]+/g, '[^/]+') + '$'));
    for (const route of gui.routes) {
      const [document, fragment] = route.path.split('#');
      assert.equal(document, '/', route.route_id);
      const target = fragment.split('?')[0].replace(/<[^>]+>/g, 'x');
      assert.ok(patterns.some(p => p.test(target)), 'the controller routes ' + route.path);
    }

    // The page discovers only business tools, and every tool the pages call exists.
    const tools = (await (await fetch(origin + '/api/tools', {headers})).json()).tools.map(t => t.name);
    assert.ok(tools.length === read('tools.json').length && tools.every(n => n.startsWith('keyhollow.')));
    // The item dialog's footer names its tool from the action: keyhollow.item.archive and so on.
    const called = new Set([...source.matchAll(/'(keyhollow\.[a-z_.]*[a-z])'/g)].map(m => m[1])
      .concat(['archive', 'unarchive', 'delete', 'delete_permanently', 'restore'].map(a => 'keyhollow.item.' + a)));
    for (const name of called) assert.ok(tools.includes(name), 'the pages call ' + name);
    assert.ok(called.size >= 30, 'the pages use the vault, session and item tools');

    // The reads the shell and the vault pages make when they open.
    for (const [name, args] of [['keyhollow.session.get'], ['keyhollow.account.get'], ['keyhollow.preferences.get'], ['keyhollow.folders.list'],
      ['keyhollow.collections.list', {organization_id:'organization-1'}], ['keyhollow.items.list', {scope:'all', sort:'name', direction:'asc'}],
      ['keyhollow.items.list', {scope:'trash'}], ['keyhollow.items.list', {scope:'folder', folder_id:'folder-1', type:'card'}],
      ['keyhollow.items.list', {scope:'shared_folder', collection_id:'collection-1', vaults:['organization-1']}], ['keyhollow.item.get', {id:'item-1'}]]) {
      assert.equal((await call(name, args || {})).status, 'ok', name);
    }
    assert.equal((await call('keyhollow.session.get', {})).session.status, 'logged_out', 'the fixture opens on the log in page');

    // Writes as the pages send them: the latest version and a fresh request ID; read back through MCP.
    let version = (await call('keyhollow.session.get', {})).version;
    const write = async (name, args) => {
      const r = await call(name, {...args, expected_version:version, request_id:'web-' + crypto.randomUUID()});
      assert.equal(r.status, 'committed', name + ' ' + JSON.stringify(r));
      version = r.version;
      return r;
    };
    await write('keyhollow.session.login', {email:'rina.okafor@mail.example', master_password:MASTER, remember_email:true});
    assert.equal((await mcp.call('keyhollow.session.get')).session.status, 'unlocked');
    const saved = await write('keyhollow.item.update', {id:'item-3', name:'Amazon household', favorite:true});
    assert.equal(saved.message, 'Item saved');
    const amazon = (await mcp.call('keyhollow.item.get', {id:'item-3'})).item;
    assert.deepEqual([amazon.name, amazon.favorite], ['Amazon household', true]);
    const folder = (await write('keyhollow.folder.create', {name:'Travel'})).folder;
    await write('keyhollow.items.bulk', {action:'move', ids:['item-3', 'item-4'], folder_id:folder.id});
    assert.deepEqual((await mcp.call('keyhollow.items.list', {scope:'folder', folder_id:folder.id})).items.map(i => i.id).sort(), ['item-3', 'item-4']);

    // A write from a page that read an older state changes nothing and names the current version.
    const stale = await call('keyhollow.item.update', {id:'item-3', name:'Overwritten', expected_version:{...version, revision:version.revision - 1}, request_id:'web-stale'});
    assert.equal(stale.status, 'stale_version');
    assert.deepEqual(stale.current_version, version);
    assert.equal((await mcp.call('keyhollow.item.get', {id:'item-3'})).item.name, 'Amazon household');

    // The page reaches no Infra operation, and writes need the session token and the page's origin.
    for (const name of ['env.snapshot', 'env.load_seed', 'env.reset', 'env.apply_event', 'env.advance_time']) assert.equal((await post(name, {})).status, 403, name);
    assert.equal((await post('keyhollow.session.get', {}, {'X-Pale-CSRF':'wrong'})).status, 403);
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, Origin:'http://evil.example', 'Content-Type':'application/json', 'X-Pale-CSRF':csrf},
      body:JSON.stringify({name:'keyhollow.session.get', arguments:{}})})).status, 403);
    assert.equal((await fetch(origin + '/src/app.js?x=1', {headers})).status, 403, 'module files take no query');
  } finally {
    await mcp.close();
    await infra.close();
    await host.close();
  }
});
