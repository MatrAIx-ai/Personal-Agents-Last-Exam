'use strict';
// Serves the GUI from the public Web Host on the smoke fixture and checks it with
// Node's fetch only: the access session and its CSRF token, every declared route
// and asset, a read and writes through /api/call read back by a separate Agent MCP
// client on the same run and state directory, retries, stale versions, and the
// Host's refusal of every Infra operation.
// Run from apps/merrowby in a public checkout: node --test tests/web.integration.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/web/server.cjs'));
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const INFRA = ['env.load_seed', 'env.apply_event', 'env.reset', 'env.snapshot', 'env.advance_time', 'env.event_status', 'env.validate_bundle'];
const ADDRESS = {line1:'77 Wrenfield Court', line2:'Apt 4', city:'Halberd', state:'IL', postal_code:'60921', country:'US'};

test('the Merrowby GUI is served by the public Web Host and works only through the Agent bridge', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-web-')), registry = path.join(app, 'registry.local.json'), run = 'web-fixture';
  const host = await start({app:'merrowby', registry, run, stateDir, profile:'sandbox'});
  const clients = [];
  const open = async role => { const c = new Client('merrowby', role, run, stateDir, 'merrowby-web-test', {registry}); clients.push(c); await c.initialize(); return c; };
  try {
    const mcp = await open('agent');
    const origin = host.url, token = host.accessUrl.split('#access=')[1];

    // The access link opens a session; data and writes need it, and writes also need its CSRF token.
    assert.equal((await fetch(origin + '/api/tools', {headers:{Origin:origin}})).status, 401, 'data needs the access session');
    assert.equal((await fetch(origin + '/session', {headers:{Origin:origin}})).status, 401, 'no session without the access link');
    const refused = await fetch(origin + '/session', {method:'POST', headers:{Origin:origin, 'Content-Type':'application/json'}, body:JSON.stringify({token:'wrong'})});
    assert.equal(refused.status, 403, 'a wrong access token is refused');
    const session = await fetch(origin + '/session', {method:'POST', headers:{Origin:origin, 'Content-Type':'application/json'}, body:JSON.stringify({token})});
    assert.equal(session.status, 200);
    const cookie = session.headers.get('set-cookie').split(';')[0], {csrf} = await session.json();
    assert.match(session.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    const headers = {Origin:origin, Cookie:cookie};
    assert.equal((await (await fetch(origin + '/session', {headers})).json()).csrf, csrf, 'a reload finds the same session');
    const post = (name, args = {}, extra = {}) => fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json', 'X-Pale-CSRF':csrf, ...extra},
      body:JSON.stringify({name, arguments:args})});
    const call = async (name, args) => { const r = await post(name, args); assert.equal(r.status, 200, name); return r.json(); };

    // Every declared route is a fragment of the one page; the controller routes each one.
    const gui = read('contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
    const page = fs.readFileSync(path.join(app, web.page), 'utf8'), controller = fs.readFileSync(path.join(app, web.controller), 'utf8');
    const patterns = [...controller.matchAll(/^\s*\[\/(\^\\\/.*?\$)\/, [a-zA-Z]+\]/gm)].map(m => new RegExp(m[1]));
    assert.equal(patterns.length, 17, 'the controller declares one pattern per route');
    for (const route of gui.routes) {
      const [document, fragment] = route.path.split('#');
      const r = await fetch(origin + document, {headers});
      assert.equal(r.status, 200, route.route_id);
      assert.equal(await r.text(), page, route.route_id);
      const sample = fragment.replace('<id>', route.route_id === 'office' ? 'of-2' : 'ap-2').replace('<step>', 'product');
      assert.ok(patterns.some(p => p.test(sample)), 'the controller routes ' + fragment);
    }
    for (const [url, type, file] of [['/app.js', 'text/javascript', web.controller], ['/style.css', 'text/css', web.style], ['/favicon.svg', 'image/svg+xml', web.icon]]) {
      const r = await fetch(origin + url, {headers});
      assert.equal(r.status, 200, url);
      assert.ok(r.headers.get('content-type').startsWith(type), url);
      assert.match(r.headers.get('content-security-policy'), /default-src 'self'/, url);
      assert.equal(await r.text(), fs.readFileSync(path.join(app, file), 'utf8'), url);
    }
    assert.equal((await fetch(origin + '/shared/client.js', {headers})).status, 200);
    assert.equal((await fetch(origin + '/tools.json', {headers})).status, 404, 'package files are not served');
    for (const file of [web.page, web.controller, web.style, web.icon]) {
      const text = fs.readFileSync(path.join(app, file), 'utf8');
      assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(text), file + ' requests no outside address');
      assert.ok(!/\sstyle=/.test(text), file + ' sets no inline style attribute');
    }
    assert.ok(!/innerHTML|insertAdjacentHTML|localStorage|sessionStorage|indexedDB/.test(controller), 'the controller writes no markup strings and keeps no browser storage');

    // The page discovers only business tools, and the controller uses every one of them.
    const tools = (await (await fetch(origin + '/api/tools', {headers})).json()).tools.map(t => t.name);
    assert.ok(tools.length === read('tools.json').length && tools.every(n => n.startsWith('merrowby.')));
    for (const t of read('tools.json')) assert.ok(controller.includes("'" + t.name + "'"), 'the GUI uses ' + t.name);

    // Reads through the bridge return what an Agent MCP client reads.
    for (const name of ['merrowby.account.get', 'merrowby.rules.get', 'merrowby.documents.list', 'merrowby.applications.list', 'merrowby.offices.list',
      'merrowby.appointments.list', 'merrowby.outbound']) {
      const viaHost = await call(name, {});
      assert.equal(viaHost.status, 'ok', name);
      assert.deepEqual(viaHost, await mcp.call(name, {}), name + ' reads the same through the Host and through MCP');
    }
    assert.equal((await call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-03', to:'2027-04-02'})).slots.length, 3);
    assert.equal((await call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-03', to:'2027-05-03'})).status, 'invalid_value', 'a range over 31 days is refused');
    const check = await call('merrowby.eligibility.check', {product:'both', service:'routine', return_delivery:'standard',
      declarations:{passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true}, departure_on:'2027-04-05', visa_needed:false});
    assert.deepEqual([check.eligible, check.failed.map(f => f.code), check.urgent_bookable_from], [false, ['travel_too_soon'], '2027-03-22']);

    // Writes through the Host read back the same through the separate MCP client.
    let version = (await call('merrowby.account.get')).version, n = 0;
    const write = async (name, args, expected = 'committed') => {
      const r = await call(name, {...args, expected_version:version, request_id:'web-test-' + (++n)});
      assert.equal(r.status, expected, name + ' ' + JSON.stringify(r));
      if (r.status === 'committed') version = r.version;
      return r;
    };
    await write('merrowby.profile.update', {patch:{mailing_address:ADDRESS, contact_email:'ada.linden@moved.example'}});
    const account = (await mcp.call('merrowby.account.get')).account;
    assert.deepEqual([account.mailing_address, account.contact_email], [ADDRESS, 'ada.linden@moved.example']);
    await write('merrowby.application.update', {id:'ap-2', patch:{service:'routine', return_delivery:'standard'}});
    const draft = (await mcp.call('merrowby.application.get', {id:'ap-2'})).application;
    assert.deepEqual([draft.service, draft.return_delivery, draft.mailing_address.line1], ['routine', 'standard', '418 Quillfeather Lane'], 'the draft keeps its own address');
    await write('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:16000, acknowledge_cancellation:false}, 'acknowledgement_required');
    await write('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:15000, acknowledge_cancellation:true}, 'fee_mismatch');
    assert.equal((await mcp.call('merrowby.documents.list')).documents.find(d => d.id === 'doc-1').validity, 'valid', 'a refused submission cancels nothing');
    await write('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:16000, acknowledge_cancellation:true});
    assert.equal((await mcp.call('merrowby.application.get', {id:'ap-2'})).application.application_status, 'submitted');
    assert.equal((await mcp.call('merrowby.documents.list')).documents.find(d => d.id === 'doc-1').document_status, 'cancelled_by_renewal');

    // An unchanged retry returns the first result; a stale version changes nothing.
    const retry = {id:'ap-2', mailing_address:ADDRESS, expected_version:version, request_id:'web-retry'};
    const first = await call('merrowby.application.update_address', retry);
    const again = await call('merrowby.application.update_address', retry);
    assert.equal(first.status, 'committed');
    assert.equal(again.duplicate, true);
    assert.deepEqual(again.version, first.version);
    const stale = await call('merrowby.profile.update', {patch:{contact_email:'stale@post.example'}, expected_version:version, request_id:'web-stale'});
    assert.equal(stale.status, 'stale_version');
    assert.equal((await mcp.call('merrowby.account.get')).account.contact_email, 'ada.linden@moved.example');

    // The page can reach no Infra operation, and writes need the session token and the page's origin.
    for (const name of INFRA) assert.equal((await post(name, name === 'env.reset' ? {expected_version:first.version} : {})).status, 403, name + ' is refused from the page');
    assert.equal((await post('merrowby.account.get', {}, {'X-Pale-CSRF':'wrong'})).status, 403, 'a wrong CSRF token is refused');
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json'},
      body:JSON.stringify({name:'merrowby.account.get', arguments:{}})})).status, 403, 'a call without the CSRF token is refused');
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, Origin:'http://evil.example', 'Content-Type':'application/json', 'X-Pale-CSRF':csrf},
      body:JSON.stringify({name:'merrowby.account.get', arguments:{}})})).status, 403, 'another origin is refused');
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json', 'X-Pale-CSRF':csrf},
      body:JSON.stringify({name:'merrowby.account.get', arguments:{}, role:'infra'})})).status, 400, 'the page cannot choose a role');
    for (const name of INFRA) assert.equal((await mcp.call(name, {})).status, 'permission_denied', 'the Agent MCP client cannot call ' + name);
  } finally {
    for (const c of clients) await c.close();
    await host.close();
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
});
