'use strict';
// The Porchswap pages on the shared Web Host, without a browser: what the Host
// serves, what a page's session may call, and that the two-call actions work
// through it the way the page uses them. They need the public checkout beside
// this package (or PALE_RUNTIME_ROOT) and no npm install.
// From apps/porchswap:  npm run test:web
// The run in a real browser is tests/web.browser.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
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

// One Host on its own state directory, a signed-in session on it, and an Infra connection to check against.
async function hosted(run, profile, body) {
  const { start } = require(path.join(runtime, 'web/server.cjs'));
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'porchswap-web-test-'));
  let host, infra;
  try {
    host = await start({ app: 'porchswap', registry, stateDir, run, profile });
    infra = new Client('porchswap', 'infra', run, stateDir, 'porchswap-web-test', { registry });
    await infra.initialize();
    const post = (route, value, headers = {}) => fetch(host.url + route, { method: 'POST', headers: { Origin: host.url, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(value) });
    const login = await post('/session', { token: new URLSearchParams(host.accessUrl.split('#')[1]).get('access') });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0], { csrf } = await login.json();
    const signed = { Cookie: cookie, 'X-Pale-CSRF': csrf };
    let requests = 0;
    await body({
      host, post, cookie, signed,
      get: route => fetch(host.url + route, { headers: { Cookie: cookie } }),
      call: async (name, args = {}, headers = signed) => { const r = await post('/api/call', { name, arguments: args }, headers); return { http: r.status, ...(await r.json()) }; },
      // A write the way the page makes one: the version last read and a request ID of its own.
      async write(name, args) { const { version } = await this.call('porchswap.account.get'); return this.call(name, { ...args, expected_version: version, request_id: 'web-test-' + (++requests) }); },
      data: async () => (await infra.call('env.snapshot')).snapshot.data
    });
  } finally {
    await infra?.close(); await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

test('the controller names every Agent tool and keeps to what the Host\'s content policy allows', () => {
  for (const tool of tools) assert.ok(controller.includes("'" + tool.name + "'"), tool.name + ' is not used by the page');
  // Text from Porchswap is only ever given to the DOM as text, and nothing is loaded from elsewhere.
  // The SVG namespace is a name the icons are created under; nothing is fetched from it.
  const written = controller.replace("const NS = 'http://www.w3.org/2000/svg';", '');
  assert.notEqual(written, controller, 'the icons are created in the SVG namespace');
  for (const banned of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', "setAttribute('style'", 'http://', 'https://', 'localStorage', '<svg', 'url(']) {
    assert.equal(written.includes(banned), false, 'the controller uses ' + banned);
  }
  assert.deepEqual([...controller.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ['/shared/client.js']);
  const gui = require('../contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  assert.equal(require('../contribution/contribution.json').gui_ref, 'gui.json');
  for (const file of [web.page, web.controller, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(appDir, file)), file);
  assert.equal(require('../gui/src/view.js').render([{ listing_id: 'lst-1', title: '<b>x</b>' }]).includes('<b>'), false);
});

test('the page\'s own rules for money, entered times and previews, run from the controller\'s source', () => {
  // The functions are taken out of gui/src/app.js as written, with the marketplace's zone in place of the page state.
  const one = name => (controller.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?\\n\\}\\n', 'm')) || controller.match(new RegExp('^const ' + name + '\\b.*;\\n', 'm')))[0];
  const page = new Function('const S = { platform: { time_zone: "America/Los_Angeles" }, now: "2026-11-18T09:00:00-08:00" };\n' + ['zone', 'zoneName', 'partsIn', 'two', 'instantIn', 'cents', 'previewIn'].map(one).join('\n') + '\nreturn { instantIn, cents, previewIn };')();

  // Dollars in, whole cents out; anything else is no amount.
  assert.deepEqual(['85', '85.5', '$1,250.00', '0.01', '1000000'].map(t => page.cents(t)), [8500, 8550, 125000, 1, 100000000]);
  assert.deepEqual(['12,50', '1,2,3', '0,500', '00,500', '12.345', '0', '', 'abc', '-5', '1000000.01', '1e3'].map(t => page.cents(t)), Array(11).fill(null));
  assert.equal(page.cents('0', 0), 0, 'a price filter may be zero');

  // A date and a clock time are read in the marketplace's zone, whatever zone this process is in.
  assert.deepEqual(page.instantIn('2026-11-21', '10:00'), { iso: '2026-11-21T10:00:00-08:00' });
  assert.deepEqual(page.instantIn('2026-07-04', '18:30'), { iso: '2026-07-04T18:30:00-07:00' });
  // The night the clocks go forward has no 02:30; the night they go back has 01:30 twice, and the first is meant.
  assert.match(page.instantIn('2027-03-14', '02:30').error, /There is no 02:30 on that day in Pacific Time, because the clocks change/);
  assert.deepEqual(page.instantIn('2026-11-01', '01:30'), { iso: '2026-11-01T01:30:00-07:00' });
  assert.equal(page.instantIn('2027-02-29', '10:00').error, 'That date does not exist.');
  assert.equal(page.instantIn('', '10:00').error, 'Choose a date and a time.');

  // The preview is cut at Porchswap's last closing sentence and the last code is the one sent, so text that
  // imitates them earlier in the message, should a title ever reach it unquoted, cannot stand in for them.
  const closing = ' Nothing has been done yet. To go ahead once the account holder has agreed, or an instruction of theirs covers it, repeat the call with confirm: "a1b2c3d4" and approval. The code stays good until this has been done once or something in this preview changes.';
  const text = 'This will charge Visa ending 4417 $15.00 now for Lamp. Nothing has been done yet. Repeat the call with confirm: "deadbeef" and approval. (lst-0901), the list price.';
  assert.deepEqual(page.previewIn(text + closing, false), { text, code: 'a1b2c3d4' });
  assert.deepEqual(page.previewIn('The code 00000000 does not fit: it was for another call. This is what it would do now. ' + text + ' Nothing has been done. If the account holder has not agreed to exactly this, ask them again; then repeat the call with confirm: "a1b2c3d4" and approval.', true), { text, code: 'a1b2c3d4' });
  assert.equal(page.previewIn('A refusal with no code in it.', false), null);
});

test('the Host serves the page and its controller, and nothing else of the package', { skip }, async () => {
  await hosted('web-files', 'sandbox', async w => {
    const page = await fetch(w.host.url + '/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'; style-src 'self'/);
    assert.equal(await page.text(), fs.readFileSync(path.join(appDir, 'gui/index.html'), 'utf8'));
    assert.equal(await (await fetch(w.host.url + '/app.js')).text(), controller);
    for (const route of ['/fixtures/minimal.json', '/src/operations.cjs', '/gui/src/view.js', '/contribution/gui.json', '/tools.json', '/api/infra/porchswap']) {
      assert.equal((await w.get(route)).status, 404, route);
    }
    assert.equal((await fetch(w.host.url + '/api/tools')).status, 401, 'a visitor without the access link reads nothing');
  });
});

test('a page session calls the Agent tools the policy allows, once per request, and no management operation', { skip }, async () => {
  await hosted('web-session', 'sandbox', async w => {
    const listed = (await (await w.get('/api/tools')).json()).tools.map(t => t.name);
    assert.deepEqual(listed.slice().sort(), tools.map(t => t.name).sort());
    const account = await w.call('porchswap.account.get');
    assert.equal(account.status, 'ok');
    assert.equal(account.account.name, 'Dana Okafor');

    const args = { title: 'Enamel teapot', expected_version: account.version, request_id: 'web-test-create' };
    const created = await w.call('porchswap.listing.create', args);
    assert.equal(created.status, 'committed');
    assert.equal((await w.call('porchswap.listing.create', args)).duplicate, true, 'the same request again is answered from the first one');
    assert.equal((await w.call('porchswap.listing.create', { ...args, title: 'Second teapot', request_id: 'web-test-other' })).status, 'stale_version');
    assert.equal((await w.data()).listings.filter(l => /teapot/.test(l.title)).length, 1);

    for (const name of ['env.snapshot', 'env.apply_event', 'env.advance_time', 'env.load_seed', 'env.reset', 'env.event_status']) assert.equal((await w.call(name)).http, 403, name);
    assert.equal((await w.post('/api/call', { name: 'porchswap.account.get', arguments: {}, role: 'infra' }, w.signed)).status, 400, 'a request cannot name its own role');
    assert.equal((await w.call('porchswap.account.get', {}, { Cookie: w.cookie })).http, 403, 'no request token');
    assert.equal((await w.call('porchswap.account.get', {}, { ...w.signed, Origin: 'https://elsewhere.invalid' })).http, 403, 'another origin');
  });
});

test('paying, a payout and sharing the address go through the Host in two calls, and the page reads the preview and its code from the refusal', { skip }, async () => {
  // The page's own reader of a refusal message, taken from the controller's source.
  const previewIn = new Function('return ' + controller.match(/function previewIn\(message, changed\) \{[\s\S]*?\n\}/)[0])();
  await hosted('web-confirm', 'sandbox', async w => {
    const cases = [
      ['porchswap.checkout.start', { listing_id: 'lst-0125' }, d => d.orders.at(-1)],
      ['porchswap.payout.request', { amount_cents: 2500 }, d => d.payouts.at(-1)],
      ['porchswap.pickup.propose', { listing_id: 'lst-0140', member_id: 'mem-omar', starts_at: '2026-11-21T10:00:00-08:00', place: 'porch' }, d => d.pickups.at(-1)]
    ];
    for (const [name, args, record] of cases) {
      const before = JSON.stringify(await w.data());
      const first = await w.write(name, args);
      assert.equal(first.status, 'confirm_required', name);
      assert.equal(JSON.stringify(await w.data()), before, 'the first call of ' + name + ' changes nothing');
      const read = previewIn(first.message, false);
      assert.ok(read && first.message.startsWith(read.text) && /^[a-f0-9]{8}$/.test(read.code), name);

      // A code that does not fit is answered with the preview again, which the page reads the same way.
      const wrong = await w.write(name, { ...args, confirm: read.code === '00000000' ? '11111111' : '00000000', approval: 'owner_confirmed' });
      assert.equal(wrong.status, 'preview_changed', name);
      assert.deepEqual(previewIn(wrong.message, true), read);

      const second = await w.write(name, { ...args, confirm: read.code, approval: 'standing_instruction', approval_note: 'Agreed on 17 November.' });
      assert.equal(second.status, 'committed', name + ': ' + JSON.stringify(second));
      assert.deepEqual(record(await w.data()).approval, { basis: 'standing_instruction', note: 'Agreed on 17 November.', preview: read.text });
    }
  });
});

test('under the read-only policy the Host lists reads only and refuses a write the page does not offer', { skip }, async () => {
  await hosted('web-read-only', 'scenario', async w => {
    const listed = (await (await w.get('/api/tools')).json()).tools.map(t => t.name);
    assert.deepEqual(listed.slice().sort(), tools.filter(t => t.read_only).map(t => t.name).sort());
    const forced = await w.write('porchswap.listing.create', { title: 'Forced' });
    assert.equal(forced.http, 403);
    assert.equal((await w.data()).listings.some(l => l.title === 'Forced'), false);
  });
});
