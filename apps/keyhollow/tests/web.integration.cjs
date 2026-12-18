'use strict';
// Serves the GUI from the public Web Host with the family dataset and checks it
// with Node's fetch only: every declared route and asset, the reads each page
// makes, one write per GUI write tool read back through a separate MCP
// connection, retries, stale versions and the Host's refusals.
// Run from a public checkout: node --test tests/web.integration.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/web/server.cjs'));
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));

// The reads each page makes, as the controller makes them.
const MONTH = {from:'2026-12-01T00:00:00-05:00', to:'2027-01-01T00:00:00-05:00'};
const PAGES = {
  vault:[['keyhollow.vaults.list'], ['keyhollow.items.list', {type:'login', favourite:true, query:'a'}]],
  item:[['keyhollow.vaults.list'], ['keyhollow.item.get', {id:'item-17'}], ['keyhollow.members.list'], ['keyhollow.policy.get'], ['keyhollow.report.get']],
  new:[['keyhollow.vaults.list'], ['keyhollow.policy.get']],
  edit:[['keyhollow.vaults.list'], ['keyhollow.policy.get'], ['keyhollow.item.get', {id:'item-17'}]],
  links:[['keyhollow.share_links.list'], ['keyhollow.members.list'], ['keyhollow.vaults.list'], ['keyhollow.items.list'], ['keyhollow.policy.get']],
  members:[['keyhollow.members.list'], ['keyhollow.vaults.list'], ['keyhollow.emergency.list']],
  access:[['keyhollow.vaults.list'], ['keyhollow.members.list'], ['keyhollow.items.list'], ['keyhollow.policy.get']],
  reports:[['keyhollow.report.get'], ['keyhollow.members.list'], ['keyhollow.items.list'], ['keyhollow.policy.get']],
  emergency:[['keyhollow.emergency.list'], ['keyhollow.vaults.list'], ['keyhollow.members.list'], ['keyhollow.policy.get']],
  trash:[['keyhollow.vaults.list'], ['keyhollow.items.list', {include_trashed:true}]],
  activity:[['keyhollow.vaults.list'], ['keyhollow.members.list'], ['keyhollow.activity.list', MONTH], ['keyhollow.items.list', {include_trashed:true}],
    ['keyhollow.share_links.list'], ['keyhollow.report.get'], ['keyhollow.emergency.list']]
};

test('the GUI is served by the public Web Host and every page and action works through the Agent bridge', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-web-')), registry = path.join(app, 'registry.local.json'), run = 'web-family';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const clients = [];
  const open = async role => { const c = new Client('keyhollow', role, run, stateDir, 'keyhollow-web-test', {registry}); clients.push(c); await c.initialize(); return c; };
  try {
    const infra = await open('infra'), folder = 'data/evaluation/family/';
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'web-load',
      data:read(folder + 'seed.json'), binding:read(folder + 'binding.json'), virtual_now:read(folder + 'clock.json').initial_time});
    assert.equal(loaded.status, 'ready');
    const mcp = await open('agent');
    const origin = host.url, token = host.accessUrl.split('#access=')[1];
    const unauthenticated = await fetch(origin + '/api/tools', {headers:{Origin:origin}});
    assert.equal(unauthenticated.status, 401, 'data needs the access session');
    const session = await fetch(origin + '/session', {method:'POST', headers:{Origin:origin, 'Content-Type':'application/json'}, body:JSON.stringify({token})});
    const cookie = session.headers.get('set-cookie').split(';')[0], {csrf} = await session.json();
    const headers = {Origin:origin, Cookie:cookie};
    const post = (name, args = {}, extra = {}) => fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json', 'X-Pale-CSRF':csrf, ...extra},
      body:JSON.stringify({name, arguments:args})});
    const call = async (name, args) => { const r = await post(name, args); assert.equal(r.status, 200, name); return r.json(); };

    // Every declared route is a fragment of the one page, so each returns the document and its assets.
    const gui = read('contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
    const page = fs.readFileSync(path.join(app, web.page), 'utf8');
    for (const route of gui.routes) {
      const [document, fragment] = route.path.split('#');
      const r = await fetch(origin + document, {headers});
      assert.equal(r.status, 200, route.route_id);
      assert.equal(await r.text(), page, route.route_id);
      const controller = fs.readFileSync(path.join(app, web.controller), 'utf8'), pattern = fragment.split('/').filter(Boolean)[0];
      assert.ok(controller.includes('/^\\/' + pattern), 'the controller routes ' + fragment);
    }
    for (const [url, type, file] of [['/app.js', 'text/javascript', web.controller], ['/style.css', 'text/css', web.style], ['/favicon.svg', 'image/svg+xml', web.icon]]) {
      const r = await fetch(origin + url, {headers});
      assert.equal(r.status, 200, url);
      assert.ok(r.headers.get('content-type').startsWith(type), url);
      assert.equal(await r.text(), fs.readFileSync(path.join(app, file), 'utf8'), url);
    }
    assert.equal((await fetch(origin + '/shared/client.js', {headers})).status, 200);
    assert.ok(!/https?:\/\/(?!127\.0\.0\.1)/.test(fs.readFileSync(path.join(app, web.controller), 'utf8').replace(/https:\/\/[a-z.]*\.example\b/g, '')), 'the controller requests no outside address');

    // The page discovers only business tools, and the controller covers every one it shows.
    const tools = (await (await fetch(origin + '/api/tools', {headers})).json()).tools.map(t => t.name);
    assert.ok(tools.every(n => n.startsWith('keyhollow.')));
    const controller = fs.readFileSync(path.join(app, web.controller), 'utf8');
    for (const t of read('tools.json')) if (!['keyhollow.items.match', 'keyhollow.outbound'].includes(t.name)) assert.ok(controller.includes("'" + t.name + "'"), 'GUI uses ' + t.name);

    // The reads behind every page succeed through the bridge.
    for (const [name, reads] of Object.entries(PAGES)) {
      for (const [tool, args] of [['keyhollow.account.get'], ...reads]) assert.equal((await call(tool, args || {})).status, 'ok', name + ': ' + tool);
    }
    const denied = await call('keyhollow.item.get', {id:'item-1'});
    assert.equal(denied.status, 'vault_access_denied', 'another member\'s personal vault stays closed');

    // One write per GUI write tool, read back through a separate MCP connection.
    let version = (await call('keyhollow.account.get')).version, n = 0;
    const write = async (tool, args, expected = 'committed') => {
      const r = await call(tool, {...args, expected_version:version, request_id:'web-test-' + (++n)});
      assert.equal(r.status, expected, tool + ' ' + JSON.stringify(r));
      if (r.status === 'committed') version = r.version;
      return r;
    };
    const reveal = await write('keyhollow.item.reveal', {id:'item-17', field:'note', purpose:'Reading the note for the sitter'});
    assert.equal((await infra.call('env.snapshot')).snapshot.data.reveals.at(-1).purpose, 'Reading the note for the sitter');
    assert.equal(typeof reveal.value, 'string');
    const created = await write('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Harbor Credit Union', tags:['finance'], favourite:false,
      fields:{username:'nadia.b@mail.example', urls:['https://www.harborcu.example/login']}, generate:{length:24, classes:['lower', 'upper', 'digits', 'symbols']}});
    assert.equal((await mcp.call('keyhollow.item.get', {id:created.id})).item.title, 'Harbor Credit Union');
    await write('keyhollow.item.update', {id:created.id, patch:{title:'Harbor Credit Union (joint)'}});
    assert.equal((await mcp.call('keyhollow.item.get', {id:created.id})).item.revision, 2);
    const link = (await write('keyhollow.share_link.create', {item_id:created.id, expiry_days:3, max_views:2, recipient:'anyone_with_link'})).link;
    await write('keyhollow.share_link.revoke', {id:link.id});
    assert.equal((await mcp.call('keyhollow.share_links.list')).links.find(l => l.id === link.id).status, 'revoked');
    await write('keyhollow.item.move', {id:created.id, vault_id:'vault-4'});
    await write('keyhollow.item.restore', {id:created.id, revision:1});
    await write('keyhollow.item.trash', {id:created.id});
    await write('keyhollow.item.restore', {id:created.id});
    const item = (await mcp.call('keyhollow.item.get', {id:created.id})).item;
    assert.deepEqual([item.status, item.vault_id, item.title, item.revision], ['active', 'vault-4', 'Harbor Credit Union', 3]);
    const vault = await write('keyhollow.vault.create', {name:'Holiday house', access:[{member_id:'mem-3', level:'view'}]});
    await write('keyhollow.vault.access.set', {vault_id:vault.id, member_id:'mem-3', level:'edit'});
    await write('keyhollow.vault.access.set', {vault_id:vault.id, member_id:'mem-1', level:'none'}, 'last_manager');
    assert.equal((await mcp.call('keyhollow.vaults.list')).vaults.find(v => v.id === vault.id).members.find(e => e.member_id === 'mem-3').level, 'edit');
    const invited = await write('keyhollow.member.invite', {person_id:'person-ivy', access:[{vault_id:'vault-4', level:'view'}]});
    await write('keyhollow.member.remove', {id:invited.id});
    assert.equal((await mcp.call('keyhollow.members.list')).members.find(m => m.id === invited.id).status, 'removed');
    const pending = (await mcp.call('keyhollow.emergency.list')).arrangements.flatMap(a => a.requests).find(r => r.status === 'pending');
    await write('keyhollow.emergency.respond', {id:pending.id, answer:'decline'});
    const offered = await write('keyhollow.emergency.offer', {contact_person_id:'person-tomas', waiting_hours:24, shared_vault_ids:['vault-5']});
    await write('keyhollow.emergency.revoke', {id:offered.id});
    assert.equal((await mcp.call('keyhollow.emergency.list')).arrangements.find(a => a.id === offered.id).status, 'revoked');

    // An unchanged retry returns the first result; a stale version changes nothing.
    const retry = await call('keyhollow.item.update', {id:created.id, patch:{favourite:true}, expected_version:version, request_id:'web-retry'});
    const again = await call('keyhollow.item.update', {id:created.id, patch:{favourite:true}, expected_version:version, request_id:'web-retry'});
    assert.equal(again.duplicate, true);
    assert.equal(again.revision, retry.revision);
    const stale = await call('keyhollow.item.update', {id:created.id, patch:{title:'Overwritten'}, expected_version:version, request_id:'web-stale'});
    assert.equal(stale.status, 'stale_version');
    assert.equal((await mcp.call('keyhollow.item.get', {id:created.id})).item.title, 'Harbor Credit Union');

    // The page can reach no Infra operation, and writes need the session token and the page's origin.
    assert.equal((await post('env.snapshot')).status, 403);
    assert.equal((await post('env.reset', {expected_version:version})).status, 403);
    assert.equal((await post('keyhollow.account.get', {}, {'X-Pale-CSRF':'wrong'})).status, 403);
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, Origin:'http://evil.example', 'Content-Type':'application/json', 'X-Pale-CSRF':csrf},
      body:JSON.stringify({name:'keyhollow.account.get', arguments:{}})})).status, 403);
  } finally {
    for (const c of clients) await c.close();
    await host.close();
  }
});
