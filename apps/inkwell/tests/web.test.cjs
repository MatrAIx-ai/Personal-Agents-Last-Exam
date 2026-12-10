'use strict';
// The Inkwell pages on the shared Web Host, without a browser: what the Host
// serves, what a page's session may call, and that filling, signing and saving
// a copy through it leave the record that MCP reads. They need the public
// checkout beside this package (or PALE_RUNTIME_ROOT) and no npm install.
// From apps/inkwell:  npm run test:web
// The run in a real browser is tests/web.browser.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = locateRuntime();
const skip = runtime ? false : 'the public runtime is not beside this package';
const registry = path.join(appDir, 'web.registry.json');
const tools = require('../tools.json');
const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');

// One Host on its own state directory, a signed-in session on it, and separate Infra and Agent connections to check against.
async function hosted(run, profile, body) {
  const { start } = require(path.join(runtime, 'web/server.cjs'));
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkwell-web-test-'));
  let host, infra, agent;
  try {
    host = await start({ app: 'inkwell', registry, stateDir, run, profile });
    infra = new Client('inkwell', 'infra', run, stateDir, 'inkwell-web-test-infra', { registry });
    agent = new Client('inkwell', 'agent', run, stateDir, 'inkwell-web-test-agent', { registry });
    await infra.initialize(); await agent.initialize();
    const post = (route, value, headers = {}) => fetch(host.url + route, { method: 'POST', headers: { Origin: host.url, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(value) });
    const login = await post('/session', { token: new URLSearchParams(host.accessUrl.split('#')[1]).get('access') });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0], { csrf } = await login.json();
    const signed = { Cookie: cookie, 'X-Pale-CSRF': csrf };
    let requests = 0;
    await body({
      host, infra, agent, post, cookie, signed,
      get: route => fetch(host.url + route, { headers: { Cookie: cookie } }),
      call: async (name, args = {}, headers = signed) => { const r = await post('/api/call', { name, arguments: args }, headers); return { http: r.status, ...(await r.json()) }; },
      // A write the way the page makes one: the version last read and a request ID of its own.
      async write(name, args) { const { version } = await this.call('inkwell.account.get'); return this.call(name, { ...args, expected_version: version, request_id: 'web-test-' + (++requests) }); },
      snapshot: async () => (await infra.call('env.snapshot')),
      data: async () => (await infra.call('env.snapshot')).snapshot.data
    });
  } finally {
    await infra?.close(); await agent?.close(); await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

test('the controller names every Agent tool and keeps to what the Host\'s content policy allows', () => {
  assert.equal(tools.length, 14);
  for (const tool of tools) assert.ok(controller.includes("'" + tool.name + "'"), tool.name + ' is not used by the page');
  // Text from Inkwell is only ever given to the DOM as text, and nothing is loaded from elsewhere.
  // The page draws its icons as SVG, and the SVG namespace is the one address the controller holds. It names an element type and is never fetched.
  const namespace = "const NS = 'http://www.w3.org/2000/svg';";
  assert.equal(controller.split(namespace).length, 2, 'the SVG namespace is declared once');
  const written = controller.replace(namespace, '');
  for (const banned of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', "setAttribute('style'", 'http://', 'https://', 'localStorage']) {
    assert.equal(written.includes(banned), false, 'the controller uses ' + banned);
  }
  assert.deepEqual([...controller.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ['/shared/client.js']);
  const gui = require('../contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  assert.equal(require('../contribution/contribution.json').gui_ref, 'gui.json');
  assert.deepEqual(gui.state_connection.app_ids, ['inkwell']);
  for (const file of [web.page, web.controller, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(appDir, file)), file);
  assert.equal(require('../gui/src/view.js').render([{ envelope_id: 'env-1', title: '<b>x</b>' }]).includes('<b>'), false);
  assert.equal(require('../web.registry.json').initial_time, require('../fixtures/clock.json').initial_time, 'a new web run starts at the package clock');
});

test('the page\'s own rules for amounts, numbers, entered times and field entries, run from the controller\'s source', () => {
  // The functions are taken out of gui/src/app.js as written.
  const one = name => (controller.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?\\n\\}\\n', 'm')) || controller.match(new RegExp('^const ' + name + ' = \\{\\n[\\s\\S]*?\\n\\};\\n', 'm')) || controller.match(new RegExp('^const ' + name + '\\b.*;\\n', 'm')))[0];
  const names = ['two', 'partsIn', 'instantIn', 'dayStart', 'dayEnd', 'money', 'dollars', 'cents', 'numberOf', 'dayFrom', 'typedDay', 'FIELD_HELP', 'typedOf', 'entryOf', 'changesIn'];
  const page = new Function(names.map(one).join('\n') + '\nreturn { ' + names.join(', ') + ' };')();
  const LA = 'America/Los_Angeles';

  // Dollars in, whole cents out; anything else is no amount.
  assert.deepEqual(['85', '85.5', '$1,250.00', '0.01', '0', '7420'].map(t => page.cents(t)), [8500, 8550, 125000, 1, 0, 742000]);
  assert.deepEqual(['12,50', '1,2,3', '0,500', '12.345', '', ' ', 'abc', '-5', '1e3', '1 000'].map(t => page.cents(t)), Array(10).fill(null));
  assert.equal(page.money(742000), '$7,420.00');
  assert.equal(page.money(1800), '$18.00');
  // A plain decimal number and nothing else.
  assert.deepEqual(['15', '-2.5', '0', '28'].map(t => page.numberOf(t)), [15, -2.5, 0, 28]);
  assert.deepEqual(['1e3', '1,000', '', '.5', '5.', 'fifteen', '0x10', 'Infinity'].map(t => page.numberOf(t)), Array(8).fill(null));

  // A date and a clock time are read in the account's zone, whatever zone this process is in.
  assert.deepEqual(page.instantIn('2026-11-21', '10:00', LA), { iso: '2026-11-21T10:00:00-08:00' });
  assert.deepEqual(page.instantIn('2026-07-04', '18:30', LA), { iso: '2026-07-04T18:30:00-07:00' });
  assert.deepEqual(page.instantIn('2026-07-04', '18:30', 'Asia/Kolkata'), { iso: '2026-07-04T18:30:00+05:30' });
  // The night the clocks go forward has no 02:30; the night they go back has 01:30 twice, and the first is meant.
  assert.match(page.instantIn('2027-03-14', '02:30', LA).error, /clocks change/);
  assert.deepEqual(page.instantIn('2026-11-01', '01:30', LA), { iso: '2026-11-01T01:30:00-07:00' });
  assert.equal(page.instantIn('2027-02-29', '10:00', LA).error, 'That date does not exist.');
  assert.equal(page.instantIn('', '10:00', LA).error, 'Choose a date and a time.');
  // The filters that take a day cover the whole day in the account's zone.
  assert.equal(page.dayStart('2026-11-23', LA), '2026-11-23T00:00:00-08:00');
  assert.equal(page.dayEnd('2026-11-23', LA), '2026-11-23T23:59:59-08:00');
  assert.equal(page.dayEnd('2027-03-14', LA), '2027-03-14T23:59:59-07:00');

  // What is typed, by field type. Text goes as typed; an empty entry clears the field.
  const f = (type, value = null, extra = {}) => ({ field_id: 'f-' + type, type, label: 'The ' + type, value, ...extra });
  assert.deepEqual(page.entryOf(f('currency'), '18.00'), { value: 1800 });
  assert.match(page.entryOf(f('currency'), '12,50').error, /an amount in dollars and cents/);
  assert.deepEqual(page.entryOf(f('number'), '15'), { value: 15 });
  assert.match(page.entryOf(f('number'), 'the 15th').error, /Enter a number/);
  // A date is typed as MM/DD/YYYY (or as Inkwell writes it) and sent as Inkwell's YYYY-MM-DD; a day that does not exist is no date.
  assert.deepEqual(['12/07/2026', '1/5/2027', '2026-12-07', ' 02/28/2027 '].map(t => page.entryOf(f('date'), t)), [{ value: '2026-12-07' }, { value: '2027-01-05' }, { value: '2026-12-07' }, { value: '2027-02-28' }]);
  for (const t of ['02/29/2027', '13/01/2026', '2026-02-30', '12-07-2026', '12/7/26', 'next week']) assert.match(page.entryOf(f('date'), t).error, /MM\/DD\/YYYY/, t);
  assert.equal(page.typedOf(f('date', '2026-11-18')), '11/18/2026');
  assert.deepEqual(page.entryOf(f('initials'), ' RE '), { value: ' RE ' });
  assert.deepEqual(page.entryOf(f('text', 'old'), '  '), { value: null });
  assert.deepEqual(page.entryOf(f('checkbox'), true), { value: true });
  assert.deepEqual(page.entryOf(f('checkbox'), false), { value: null }, 'a box nobody ticked is not sent as false');
  assert.deepEqual(page.entryOf(f('checkbox', true), false), { value: false });
  assert.deepEqual([page.typedOf(f('currency', 742000)), page.typedOf(f('number', 15)), page.typedOf(f('text')), page.typedOf(f('checkbox', true))], ['7420.00', '15', '', true]);

  // Only fields that were touched are compared, and one put back as it was is not sent.
  const fields = [f('full_name', 'Rowan Ellery'), f('phone'), f('currency', 1800), f('number')];
  assert.deepEqual(page.changesIn(fields, {}), { values: {}, errors: {} });
  assert.deepEqual(page.changesIn(fields, { 'f-full_name': 'Rowan Ellery', 'f-currency': '18.00' }), { values: {}, errors: {} });
  assert.deepEqual(page.changesIn(fields, { 'f-phone': '555 0100 222', 'f-currency': '', 'f-number': '12' }), { values: { 'f-phone': '555 0100 222', 'f-currency': null, 'f-number': 12 }, errors: {} });
  // An entry that cannot be sent is named by its field, with what that field needs.
  assert.deepEqual(page.changesIn(fields, { 'f-currency': 'a lot', 'f-phone': '555 0100 222' }), { values: { 'f-phone': '555 0100 222' }, errors: { 'f-currency': page.FIELD_HELP.currency } });
});

test('the Host serves the page and its controller, and nothing else of the package', { skip }, async () => {
  await hosted('web-files', 'sandbox', async w => {
    const page = await fetch(w.host.url + '/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'; style-src 'self'/);
    assert.equal(await page.text(), fs.readFileSync(path.join(appDir, 'gui/index.html'), 'utf8'));
    assert.equal(await (await fetch(w.host.url + '/app.js')).text(), controller);
    for (const route of ['/fixtures/minimal.json', '/src/operations.cjs', '/gui/src/view.js', '/contribution/gui.json', '/tools.json', '/api/infra/inkwell']) {
      assert.equal((await w.get(route)).status, 404, route);
    }
    assert.equal((await fetch(w.host.url + '/api/tools')).status, 401, 'a visitor without the access link reads nothing');
  });
});

test('a page session calls the Agent tools the policy allows, once per request, and no management operation', { skip }, async () => {
  await hosted('web-session', 'sandbox', async w => {
    const listed = (await (await w.get('/api/tools')).json()).tools.map(t => t.name);
    assert.deepEqual(listed.slice().sort(), tools.map(t => t.name).sort());
    const account = await w.call('inkwell.account.get');
    assert.equal(account.status, 'ok');
    assert.equal(account.account.name, 'Rowan Ellery');
    assert.equal(account.now, require('../fixtures/clock.json').initial_time);

    const args = { id: 'env-rr-roof', values: { 'f-02': '555 0100 222' }, expected_version: account.version, request_id: 'web-test-fill' };
    const filled = await w.call('inkwell.fields.fill', args);
    assert.equal(filled.status, 'committed');
    assert.equal((await w.call('inkwell.fields.fill', args)).duplicate, true, 'the same request again is answered from the first one');
    assert.equal((await w.call('inkwell.fields.fill', { ...args, values: { 'f-02': '555 0100 333' }, request_id: 'web-test-other' })).status, 'stale_version');
    const roof = (await w.data()).envelopes.find(e => e.envelope_id === 'env-rr-roof');
    assert.equal(roof.values['env-rr-roof-r1']['f-02'], '555 0100 222');
    assert.equal(roof.history.filter(h => h.action === 'fields_updated').length, 1);

    for (const name of ['env.snapshot', 'env.apply_event', 'env.advance_time', 'env.load_seed', 'env.reset', 'env.event_status']) assert.equal((await w.call(name)).http, 403, name);
    assert.equal((await w.post('/api/call', { name: 'inkwell.account.get', arguments: {}, role: 'infra' }, w.signed)).status, 400, 'a request cannot name its own role');
    assert.equal((await w.call('inkwell.account.get', {}, { Cookie: w.cookie })).http, 403, 'no request token');
    assert.equal((await w.call('inkwell.account.get', {}, { ...w.signed, Origin: 'https://elsewhere.invalid' })).http, 403, 'another origin');
  });
});

test('filling, signing and saving a copy through the Host leave the record that MCP reads', { skip }, async () => {
  await hosted('web-sign', 'sandbox', async w => {
    const id = 'env-rr-roof';
    const read = (await w.call('inkwell.document.read', { id })).document;
    assert.equal(read.version, 2);
    const fill = await w.write('inkwell.fields.fill', { id, values: { 'f-01': 'Rowan Ellery', 'f-02': '555 0100 222', 'f-03': 150000, 'f-04': 'RE' } });
    assert.deepEqual([fill.status, fill.missing_required], ['committed', []]);

    // A refusal comes back with its code and changes nothing.
    const before = JSON.stringify(await w.data());
    assert.equal((await w.write('inkwell.envelopes.sign', { id, version: 1 })).status, 'version_changed');
    assert.equal((await w.write('inkwell.fields.fill', { id, values: { 'f-04': 'XX' } })).status, 'invalid_value');
    assert.equal(JSON.stringify(await w.data()), before);

    const signed = await w.write('inkwell.envelopes.sign', { id, version: read.version });
    assert.deepEqual([signed.status, signed.document_version, signed.sha256, signed.envelope_status], ['committed', 2, read.sha256, 'in_progress']);
    const stored = (await w.data()).envelopes.find(e => e.envelope_id === id);
    assert.deepEqual(stored.signatures.map(s => [s.recipient_id, s.signed_by, s.version, s.sha256]), [['env-rr-roof-r1', 'agent', 2, read.sha256]]);
    assert.equal(stored.values['env-rr-roof-r1']['f-06'], '2026-11-18', 'Inkwell dates the signature in the account\'s zone');

    // The other signer signs through Infra; the page's session then reads the completion and the copy.
    const snapshot = await w.snapshot();
    const event = { event_id: 'ev-web-test-1', at: '2026-11-18T10:00:00-08:00', operation: 'inkwell.counterparty.sign', payload: { envelope_id: id, recipient_id: 'env-rr-roof-r2', version: 2, values: {} } };
    assert.equal((await w.infra.call('env.apply_event', { expected_version: snapshot.version, event })).status, 'committed');
    const completion = (await w.call('inkwell.completion.get', { id })).completion;
    assert.deepEqual([completion.version, completion.sha256, completion.signers.length], [2, read.sha256, 2]);
    const viaHost = (await w.call('inkwell.completion.export', { id })).file, viaMcp = (await w.agent.call('inkwell.completion.export', { id })).file;
    assert.deepEqual(viaHost, viaMcp);
    assert.equal(crypto.createHash('sha256').update(Buffer.from(viaHost.base64, 'base64')).digest('hex'), viaHost.sha256);
    assert.match(Buffer.from(viaHost.base64, 'base64').toString('utf8'), /^Inkwell completion record\n/);
  });
});

test('under the read-only policy the Host lists reads only and refuses a write the page does not offer', { skip }, async () => {
  await hosted('web-read-only', 'scenario', async w => {
    const listed = (await (await w.get('/api/tools')).json()).tools.map(t => t.name);
    assert.deepEqual(listed.slice().sort(), tools.filter(t => t.read_only).map(t => t.name).sort());
    assert.equal(listed.length, 8);
    const before = JSON.stringify(await w.data());
    const forced = await w.write('inkwell.envelopes.decline', { id: 'env-rr-roof', reason: 'Forced' });
    assert.equal(forced.http, 403);
    assert.equal(JSON.stringify(await w.data()), before);
  });
});
