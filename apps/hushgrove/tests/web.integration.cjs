'use strict';
// Serves the GUI from the public Web Host and checks it with Node's fetch only:
// every declared route and static file, the reads each page makes, one write
// per GUI write tool read back through a separate MCP connection, retries,
// stale versions and the Host's refusals. From a public checkout:
//   node --test apps/hushgrove/tests/web.integration.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/web/server.cjs'));
const {build} = require('../scripts/generate-dataset.cjs');

// The reads each page makes, as the controller makes them.
const PAGES = {
  status:[['hushgrove.deletion.get'], ['hushgrove.brokers.list']],
  verify:[['hushgrove.account.get']],
  profile:[['hushgrove.identifiers.list'], ['hushgrove.account.get'], ['hushgrove.brokers.list'], ['hushgrove.deletion.get']],
  brokers:[['hushgrove.brokers.list'], ['hushgrove.deletion.get'], ['hushgrove.disclosures.list', {broker_id:'br-07'}], ['hushgrove.identifiers.list', {include_removed:true}]],
  submit:[['hushgrove.identifiers.list'], ['hushgrove.account.get'], ['hushgrove.brokers.list'], ['hushgrove.deletion.get']],
  requests:[['hushgrove.requests.list'], ['hushgrove.brokers.list', {status:'registered'}], ['hushgrove.identifiers.list']],
  parties:[['hushgrove.authorizations.list'], ['hushgrove.policy.get'], ['hushgrove.account.get'], ['hushgrove.brokers.list']],
  complaints:[['hushgrove.complaints.list'], ['hushgrove.deletion.get'], ['hushgrove.requests.list'], ['hushgrove.brokers.list']],
  notices:[['hushgrove.outbound']]
};
const NELL = {legal_name:'Eleanor Garrity', date_of_birth:'1986-04-17', address:'2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418'};

test('the GUI is served by the public Web Host, and every page and action works through the Agent bridge', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-web-')), registry = path.join(app, 'registry.local.json'), run = 'web-nell';
  const host = await start({app:'hushgrove', registry, run, stateDir, profile:'sandbox'}), clients = [];
  const open = async role => { const c = new Client('hushgrove', role, run, stateDir, 'hushgrove-web-test', {registry}); clients.push(c); await c.initialize(); return c; };
  try {
    // The nell story before verification and submission, so every write tool has something to do.
    const at = '2026-03-02T08:50:00-08:00', files = build({asOf:at, only:'nell'}), infra = await open('infra');
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'web-load',
      data:JSON.parse(files['nell/seed.json']), binding:JSON.parse(files['nell/binding.json']), virtual_now:at});
    assert.equal(loaded.status, 'ready');
    const mcp = await open('agent'), origin = host.url, token = host.accessUrl.split('#access=')[1];
    assert.equal((await fetch(origin + '/api/tools', {headers:{Origin:origin}})).status, 401, 'data needs the access session');
    const session = await fetch(origin + '/session', {method:'POST', headers:{Origin:origin, 'Content-Type':'application/json'}, body:JSON.stringify({token})});
    const cookie = session.headers.get('set-cookie').split(';')[0], {csrf} = await session.json(), headers = {Origin:origin, Cookie:cookie};
    const post = (name, args = {}, extra = {}) => fetch(origin + '/api/call', {method:'POST', headers:{...headers, 'Content-Type':'application/json', 'X-Pale-CSRF':csrf, ...extra},
      body:JSON.stringify({name, arguments:args})});
    const call = async (name, args) => { const r = await post(name, args); assert.equal(r.status, 200, name); return r.json(); };

    // Every declared route is a fragment of the one page; the page and its static files load.
    const gui = JSON.parse(fs.readFileSync(path.join(app, 'contribution/gui.json'), 'utf8')), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
    const page = fs.readFileSync(path.join(app, web.page), 'utf8');
    for (const route of gui.routes) {
      const r = await fetch(origin + route.path.split('#')[0], {headers});
      assert.equal(r.status, 200, route.route_id);
      assert.equal(await r.text(), page);
    }
    for (const [file, type] of [['/app.js', 'javascript'], ['/style.css', 'css'], ['/favicon.svg', 'svg'], ['/logo.svg', 'svg'], ['/step-verify.svg', 'svg'],
      ['/step-profile.svg', 'svg'], ['/step-submit.svg', 'svg'], ['/shared/client.js', 'javascript']]) {
      const r = await fetch(origin + file, {headers});
      assert.equal(r.status, 200, file);
      assert.match(r.headers.get('content-type'), new RegExp(type));
    }
    const images = fs.readdirSync(path.join(app, web.root)).reduce((n, f) => n + fs.statSync(path.join(app, web.root, f)).size, 0);
    assert.ok(images < 20480, 'the logo and step icons are under 20 KB in all');
    for (const [name, reads] of Object.entries(PAGES)) for (const [tool, args] of reads) assert.equal((await call(tool, args || {})).status, 'ok', name + ': ' + tool);

    // One write per GUI write tool, each read back through the separate MCP connection.
    const version = async () => (await call('hushgrove.account.get')).version;
    const writes = [
      ['hushgrove.identity.verify', NELL, async r => (await mcp.call('hushgrove.account.get')).verification.status === 'verified' && r.result === 'verified'],
      ['hushgrove.identifier.add', {kind:'name', value:'E. Garrity'}, async r => (await mcp.call('hushgrove.identifiers.list')).identifiers.some(i => i.id === r.id)],
      ['hushgrove.identifier.set_sharing', {id:'idf-7', scope:'brokers', broker_ids:['br-19']}, async () => (await mcp.call('hushgrove.identifiers.list')).identifiers.find(i => i.id === 'idf-7').sharing.scope === 'brokers'],
      ['hushgrove.preferences.set_disclosure_mode', {mode:'required_only'}, async () => (await mcp.call('hushgrove.account.get')).account.disclosure_mode === 'required_only'],
      ['hushgrove.preferences.set_disclosure_mode', {mode:'all_matching'}, async () => (await mcp.call('hushgrove.account.get')).account.disclosure_mode === 'all_matching'],
      ['hushgrove.deletion.submit', {exclude_broker_ids:['br-30']}, async r => (await mcp.call('hushgrove.deletion.get')).items.length === r.item_count],
      ['hushgrove.deletion.set_broker', {action:'include', brokers:['br-30']}, async () => (await mcp.call('hushgrove.brokers.list')).brokers.find(b => b.id === 'br-30').choice === 'included'],
      ['hushgrove.identifier.remove', {id:'idf-8'}, async () => (await mcp.call('hushgrove.identifiers.list', {include_removed:true})).identifiers.find(i => i.id === 'idf-8').identifier_status === 'removed'],
      ['hushgrove.access.submit', {broker_id:'br-07'}, async r => (await mcp.call('hushgrove.requests.list')).requests.some(x => x.id === r.id)],
      ['hushgrove.correction.submit', {broker_id:'br-20', category:'household', requested_change:'Remove the people I never lived with.'}, async r => (await mcp.call('hushgrove.requests.list')).requests.some(x => x.id === r.id)],
      ['hushgrove.request.withdraw', {id:'cr-1'}, async () => (await mcp.call('hushgrove.requests.list')).requests.find(x => x.id === 'cr-1').stored_status === 'withdrawn'],
      ['hushgrove.agent.authorize', {party_name:'Tidewell Privacy Requests', organization:'Tidewell Removal Services', party_kind:'removal_service', party_email:'requests@tidewell.example',
        actions:['access'], brokers:'all', expires_on:'2026-10-10', consent_version:'2025.1', signature:'Eleanor Garrity'}, async r => (await mcp.call('hushgrove.authorizations.list')).authorizations.some(a => a.id === r.id)],
      ['hushgrove.agent.revoke', {id:'aa-1'}, async () => (await mcp.call('hushgrove.authorizations.list')).authorizations[0].stored_status === 'revoked']
    ];
    for (const [name, args, readBack] of writes) {
      const r = await call(name, {...args, expected_version:await version(), request_id:'web-' + name + '-' + JSON.stringify(args).length});
      assert.equal(r.status, 'committed', name + ': ' + (r.message || ''));
      assert.ok(await readBack(r), name + ' reads back the same through MCP');
    }
    // A broker asks for information and an item becomes overdue, through Infra and the clock.
    const ev = async (event) => infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event});
    assert.equal((await ev({event_id:'web-e1', at:'2026-03-20T11:00:00-07:00', operation:'hushgrove.broker.responded', payload:{response_id:'rsp-7a',
      target:{kind:'deletion_item', broker_id:'br-07'}, outcome:'more_info_needed', kinds:['date_of_birth'], message:'A date of birth would tell two people apart.'}})).status, 'committed');
    assert.equal((await call('hushgrove.info_request.answer', {target:'di-br-07-1', identifier_ids:['idf-3'], expected_version:await version(), request_id:'web-answer-bad'})).status, 'kind_not_registered');
    assert.equal((await call('hushgrove.info_request.answer', {target:'di-br-07-1', identifier_ids:['idf-7'], expected_version:await version(), request_id:'web-answer'})).status, 'committed');
    assert.equal((await ev({event_id:'web-e2', at:'2026-03-21T11:00:00-07:00', operation:'hushgrove.broker.responded', payload:{response_id:'rsp-12a',
      target:{kind:'deletion_item', broker_id:'br-12'}, outcome:'more_info_needed', kinds:['postal_address'], message:'Your home address, please.'}})).status, 'committed');
    assert.equal((await call('hushgrove.info_request.decline', {target:'di-br-12-1', expected_version:await version(), request_id:'web-decline'})).status, 'committed');
    const clock = await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, request_id:'web-clock', virtual_now:'2026-04-03T09:00:00-07:00'});
    assert.equal(clock.status, 'committed');
    const filed = await call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline', statement:'No answer since 2 March.', expected_version:await version(), request_id:'web-cp'});
    assert.equal(filed.status, 'committed');
    assert.equal((await call('hushgrove.complaint.withdraw', {id:filed.id, expected_version:await version(), request_id:'web-cp-w'})).status, 'committed');
    assert.equal((await mcp.call('hushgrove.complaints.list')).complaints[0].complaint_status, 'withdrawn');

    // An unchanged retry returns the first result; an old version is refused; the Host refuses Infra operations.
    const v = await version(), args = {kind:'name', value:'Retry Name', expected_version:v, request_id:'web-retry'};
    const first = await call('hushgrove.identifier.add', args), again = await call('hushgrove.identifier.add', args);
    assert.equal(again.duplicate, true);
    assert.equal(again.id, first.id);
    assert.equal((await call('hushgrove.identifier.add', {...args, request_id:'web-stale', value:'Stale Name'})).status, 'stale_version');
    assert.equal((await post('env.reset', {})).status, 403, 'the Host refuses an Infra operation');
    assert.equal((await post('hushgrove.account.get', {}, {'X-Pale-CSRF':'wrong'})).status, 403, 'a write needs the session token');
    assert.equal((await fetch(origin + '/api/call', {method:'POST', headers:{...headers, Origin:'http://evil.example', 'Content-Type':'application/json', 'X-Pale-CSRF':csrf},
      body:JSON.stringify({name:'hushgrove.account.get', arguments:{}})})).status, 403, 'another origin is refused');
    assert.equal((await fetch(origin + '/../data/evaluation/nell/seed.json', {headers})).status !== 200, true, 'no source or data file is served');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    await host.close();
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
});
