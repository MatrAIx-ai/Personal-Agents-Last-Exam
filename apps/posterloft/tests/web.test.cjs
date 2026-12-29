'use strict';
// The attendee pages on the public Web Host, checked without a browser: what the Host serves for
// this package, that the bridge is the pages' only data path and is the same state MCP reads, and
// the module the pages format times with. Controls and layout are exercised in tests/browser.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(pkg, 'registry.local.json');

async function open(t, profile = 'sandbox') {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'posterloft-web-'));
  const host = await start({app: 'posterloft', registry, run: 'web-test', stateDir, profile});
  const infra = new Client('posterloft', 'infra', host.run, stateDir, 'posterloft-web-test', {registry});
  await infra.initialize();
  t.after(async () => { await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); });
  const session = await fetch(host.url + '/session', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: host.url},
    body: JSON.stringify({token: host.accessUrl.split('#access=')[1]})});
  const cookie = session.headers.get('set-cookie').split(';')[0], {csrf} = await session.json();
  return {
    host, infra,
    get: (url, withCookie = true) => fetch(host.url + url, {headers: withCookie ? {Cookie: cookie} : {}}),
    call: async (tool, args = {}) => (await fetch(host.url + '/api/call', {method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: host.url, Cookie: cookie, 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'posterloft.' + tool, arguments: args})})).json(),
  };
}
const sources = () => {
  const out = [];
  const walk = dir => { for (const name of fs.readdirSync(dir)) { const f = path.join(dir, name); if (fs.statSync(f).isDirectory()) walk(f); else out.push(f); } };
  walk(path.join(pkg, 'gui'));
  return out;
};

test('the Host serves the page, its stylesheet, its icon, every module and the four routes', async t => {
  const web = await open(t);
  const index = fs.readFileSync(path.join(pkg, 'gui/index.html'), 'utf8');
  for (const route of ['/', '/program', '/program?day=2026-03-10&open=ps-2&tz=utc', '/paper?id=paper-1482', '/agenda?export=paper', '/author?paper=paper-1417']) {
    const r = await web.get(route, false);
    assert.equal(r.status, 200, route);
    assert.match(r.headers.get('content-type'), /^text\/html/);
    assert.equal(await r.text(), index, route + ' is the one document');
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'; style-src 'self'/);
  }
  // The Host allows scripts and styles from its own origin only, so the document must carry none inline.
  assert.doesNotMatch(index, /<style|\sstyle=|\son[a-z]+=|<script(?![^>]*\ssrc=)/i);
  for (const [url, type] of [['/style.css', 'text/css'], ['/favicon.svg', 'image/svg+xml'], ['/src/app.js', 'text/javascript']]) {
    const r = await web.get(url, false);
    assert.equal(r.status, 200, url);
    assert.ok(r.headers.get('content-type').startsWith(type), url);
  }
  // Every import in the modules resolves to a file the Host serves.
  const seen = new Set(), queue = ['/src/app.js'];
  while (queue.length) {
    const url = queue.pop();
    if (seen.has(url)) continue;
    seen.add(url);
    const r = await web.get(url, false);
    assert.equal(r.status, 200, url);
    for (const m of (await r.text()).matchAll(/from '(\.[^']+)'/g)) queue.push(new URL(m[1], 'http://x' + url).pathname);
  }
  assert.deepEqual([...seen].sort(), sources().filter(f => f.endsWith('.js')).map(f => '/' + path.relative(path.join(pkg, 'gui'), f).split(path.sep).join('/')).sort(), 'no module is orphaned or missing');
  for (const url of ['/src/nope.js', '/app.json', '/..%2fapp.json', '/tools.json', '/fixtures/minimal.json']) assert.equal((await web.get(url)).status, 404, url);
});

test('the pages get nothing without the Host session', async t => {
  const web = await open(t);
  assert.equal((await web.get('/api/tools', false)).status, 401);
  const refused = await fetch(web.host.url + '/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: web.host.url}, body: JSON.stringify({name: 'posterloft.account.get', arguments: {}})});
  assert.equal(refused.status, 401);
  assert.equal((await fetch(web.host.url + '/session')).status, 401);
});

test('sandbox offers all 23 tools to the pages and scenario only the 15 reads', async t => {
  const names = async web => (await (await web.get('/api/tools')).json()).tools.map(x => x.name);
  const all = require('../tools.json');
  const sandbox = await names(await open(t, 'sandbox'));
  assert.deepEqual(sandbox.sort(), all.map(x => x.name).sort());
  const web = await open(t, 'scenario');
  const scenario = await names(web);
  assert.deepEqual(scenario.sort(), all.filter(x => x.read_only).map(x => x.name).sort());
  const before = await web.call('account.get');
  const denied = await web.call('agenda.star', {target_type: 'paper', target_id: 'paper-1410', expected_version: before.version, request_id: 'web-test-denied'});
  assert.notEqual(denied.status, 'committed');
  assert.deepEqual((await web.infra.call('env.snapshot')).snapshot.data, require('../fixtures/minimal.json'), 'a refused write leaves the data as seeded');
});

test('a change sent by the page is the change MCP reads; a stale version is refused; a repeated request is applied once', async t => {
  const web = await open(t);
  const before = await web.call('account.get');
  const args = {target_type: 'paper', target_id: 'paper-1410', expected_version: before.version, request_id: 'web-test-star'};
  const starred = await web.call('agenda.star', args);
  assert.equal(starred.status, 'committed');
  const data = (await web.infra.call('env.snapshot')).snapshot.data;
  assert.ok(data.stars.some(s => s.target_type === 'paper' && s.target_id === 'paper-1410'), 'the star is in the state Infra snapshots');
  const again = await web.call('agenda.star', args);
  assert.deepEqual([again.status, again.duplicate, again.receipt_id], ['committed', true, starred.receipt_id]);
  const stale = await web.call('agenda.star', {target_type: 'paper', target_id: 'paper-1411', expected_version: before.version, request_id: 'web-test-stale'});
  assert.deepEqual([stale.status, stale.applied], ['stale_version', false]);
  assert.deepEqual((await web.infra.call('env.snapshot')).snapshot.data, data, 'the refused write changed nothing');
  // An event the conference applies through Infra is what the next read through the bridge returns.
  const snap = await web.infra.call('env.snapshot');
  assert.equal((await web.infra.call('env.apply_event', {expected_version: snap.version, event: require('../examples/scenario.json')})).status, 'committed');
  const agenda = await web.call('agenda.get', {edition_id: 'lemma-2026'});
  assert.equal(agenda.revision, 3);
  assert.ok(agenda.changes.some(c => c.number === '1482' && c.changed_in_revision === 3));
});

test('the pages print the hub’s two clocks as given and never use this machine’s time zone', async () => {
  const T = await import('../gui/src/time.js');
  const slot = {start: '2026-07-06T14:30:00Z', end: '2026-07-06T16:30:00Z', start_local: '2026-07-06T15:30:00+01:00', end_local: '2026-07-06T17:30:00+01:00'};
  const lisbon = {mode: 'conference', tz: 'Europe/Lisbon'}, utc = {mode: 'utc', tz: 'Europe/Lisbon'};
  assert.equal(T.slotWhen(slot, lisbon), 'Mon 6 Jul, 3:30 PM – 5:30 PM');
  assert.equal(T.slotWhen(slot, utc), 'Mon 6 Jul, 2:30 PM – 4:30 PM');
  assert.equal(T.offsetOf(slot.start_local), '+01:00');
  assert.equal(T.offsetOf(slot.start), '+00:00');
  assert.equal(T.clock('2026-03-09T00:05:00+00:00'), '12:05 AM');
  assert.equal(T.clock('2026-03-09T12:00:00+00:00'), '12:00 PM');
  assert.equal(T.dayShort('2026-03-10'), 'Tue 10 Mar');
  assert.equal(T.dayLong('2026-03-10T15:30:00+00:00'), 'Tuesday 10 March 2026');
  assert.equal(T.dateRange('2026-03-09', '2026-03-13'), '9–13 March 2026');
  assert.equal(T.dateRange('2026-06-29', '2026-07-03'), '29 June – 3 July 2026');
  assert.deepEqual(T.days('2026-02-27', '2026-03-02'), ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  assert.equal(T.deadline('2026-03-05T23:59:00Z', '2026-03-05T23:59:00+00:00', lisbon), 'Thu 5 Mar 2026, 11:59 PM');
  // A single instant is converted with the edition's zone: Lisbon is UTC+1 in July and UTC+0 in February.
  assert.equal(T.instant('2026-07-06T23:30:00Z', lisbon), '7 Jul 2026, 12:30 AM');
  assert.equal(T.instant('2026-07-06T23:30:00Z', utc), '6 Jul 2026, 11:30 PM');
  assert.equal(T.instant('2026-02-10T10:05:00+00:00', lisbon), '10 Feb 2026, 10:05 AM');
  assert.equal(T.instant('2026-12-07T09:00:00-05:00', {mode: 'conference', tz: 'America/New_York'}), '7 Dec 2026, 9:00 AM');
  // A slot that ends on the next conference day says so.
  assert.equal(T.slotTimes({start_local: '2026-03-09T22:00:00+00:00', end_local: '2026-03-10T00:30:00+00:00'}, lisbon), '10:00 PM – Tue 10 Mar 12:30 AM');
});

test('the page sources have no HTML sink, no remote address and no browser storage', () => {
  for (const file of sources()) {
    const text = fs.readFileSync(file, 'utf8').replace('http://www.w3.org/2000/svg', '');
    const name = path.relative(pkg, file);
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, name + ': text from the hub is never parsed as HTML or code');
    assert.doesNotMatch(text, /https?:\/\/|\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, name + ': nothing is loaded from another origin');
    assert.doesNotMatch(text, /localStorage|sessionStorage|indexedDB|document\.cookie/, name + ': no business state is kept in the browser');
  }
});
