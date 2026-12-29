'use strict';
// MCP-level test through the real agent server + shared Web Host.
// Run from a PALE checkout: node --test apps/vowplan/tests/mcp.test.cjs
// Agent holds and prepares over MCP; an agent book call carrying only the
// prepared ID/version is refused; the user's confirm control path (Web Host
// /api/call with the user_confirmation attestation) books; state is shared.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const { prepare } = require(path.join(root, 'runtime/prepare.cjs'));
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const CONFIRM_SOURCE = require('../src/confirm-control.cjs');

test('MCP hold/prepare, agent book refused, GUI confirm books, shared state', async () => {
  const prepared = prepare(path.join(root, 'apps/vowplan'),
    [path.join(root, 'examples/apps/mail')]);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-vowplan-mcp-'));
  const infra = new Client('vowplan', 'infra', 'mcp-test', stateDir, 'test-infra',
    { registry: prepared.registry, initialProfile: 'sandbox' });
  const agent = new Client('vowplan', 'agent', 'mcp-test', stateDir, 'test-agent',
    { registry: prepared.registry });
  let host;
  try {
    await infra.initialize(); await agent.initialize();
    let r = await agent.call('vowplan.venues.list', { limit: 100 });
    assert.equal(r.status, 'ok');
    assert.equal(r.items.length, 12, 'default seed wedding-001 loads');
    let version = r.version;
    assert.deepEqual(Object.keys(version).sort(), ['epoch', 'revision']);
    // One booked venue per wedding: cancel the seeded booking before
    // holding/preparing a different venue.
    const seededBooked = r.items.find(v => v.status === 'booked');
    if (seededBooked) {
      r = await agent.call('vowplan.venues.cancel',
        { venue_id: seededBooked.id, expected_version: version, request_id: 'mcp-cancel-seeded' });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      version = r.version;
      r = await agent.call('vowplan.venues.list', { limit: 100 });
      version = r.version;
    }
    const venue = r.items.find(v => v.status === 'available');
    r = await agent.call('vowplan.venues.hold',
      { venue_id: venue.id, expected_version: version, request_id: 'mcp-hold-1' });
    assert.equal(r.status, 'committed', JSON.stringify(r));
    version = r.version;
    r = await agent.call('vowplan.venues.prepare_confirmation',
      { venue_id: venue.id, expected_version: version, request_id: 'mcp-prep-1' });
    assert.equal(r.status, 'committed', JSON.stringify(r));
    const pc = r.item; version = r.version;
    // Agent tries to book with only the prepared ID/version: refused.
    r = await agent.call('vowplan.venues.book',
      { prepared_confirmation_id: pc.id, prepared_confirmation_version: pc.version,
        expected_version: version, request_id: 'mcp-book-agent' });
    assert.notEqual(r.status, 'committed', 'agent book must be refused: ' + JSON.stringify(r));
    r = await agent.call('vowplan.venues.list', { limit: 100 });
    assert.equal(r.items.find(v => v.id === venue.id).status, 'prepared_confirmation');
    version = r.version;
    // User confirm control path through the shared Web Host.
    host = await start({ app: 'vowplan', registry: prepared.registry,
      run: 'mcp-test', stateDir, profile: 'sandbox' });
    const token = new URL(host.accessUrl).hash.replace('#access=', '');
    const session = await fetch(host.url + '/session', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host.url },
      body: JSON.stringify({ token }) });
    assert.equal(session.status, 200);
    const cookie = session.headers.get('set-cookie').split(';')[0];
    const { csrf } = await session.json();
    const guiCall = async (name, args) => {
      const res = await fetch(host.url + '/api/call', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: host.url,
          Cookie: cookie, 'X-Pale-CSRF': csrf },
        body: JSON.stringify({ name, arguments: args }) });
      return res.json();
    };
    // GUI sees the agent-prepared terms (MCP -> GUI shared state).
    r = await guiCall('vowplan.venues.list', { limit: 100 });
    const seen = r.items.find(v => v.id === venue.id);
    assert.equal(seen.status, 'prepared_confirmation');
    assert.equal(seen.prepared_terms.amount_cents, pc.amount_cents);
    r = await guiCall('vowplan.venues.book', {
      prepared_confirmation_id: pc.id, prepared_confirmation_version: pc.version,
      user_confirmation: { source: CONFIRM_SOURCE, confirmed: true,
        acknowledged_amount_cents: pc.amount_cents, acknowledged_date: pc.terms.date },
      expected_version: r.version, request_id: 'web-confirm-1' });
    assert.equal(r.status, 'committed', JSON.stringify(r));
    // Agent sees the GUI booking (GUI -> MCP shared state).
    r = await agent.call('vowplan.venues.list', { limit: 100 });
    assert.equal(r.items.find(v => v.id === venue.id).status, 'booked');
    // A GUI write is visible to the agent too: invite a guest via the host.
    r = await guiCall('vowplan.guests.invite',
      { name: 'Test Guest', person_id: 'person-test-guest', expected_version: r.version, request_id: 'web-invite-1' });
    assert.equal(r.status, 'committed', JSON.stringify(r));
    r = await agent.call('vowplan.guests.list', { limit: 200 });
    assert.ok(r.items.some(g => g.name === 'Test Guest'));
  } finally {
    if (host) await host.close();
    await agent.close(); await infra.close();
    prepared.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

// The page's own code (on tests/gui-dom.cjs, not a browser) against the real
// Web Host and Core: Core's receipts decide what a retry does.
test('Web Host: a retry after a lost answer adds one guest; limits, order and unknown wedding hold', async () => {
  const realFetch = globalThis.fetch; // the stand-in replaces the global one
  const prepared = prepare(path.join(root, 'apps/vowplan'), [path.join(root, 'examples/apps/mail')]);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-vowplan-gui-'));
  const opts = { registry: prepared.registry };
  let host, infra;
  try {
    host = await start({ app: 'vowplan', ...opts, run: 'gui-test', stateDir, profile: 'sandbox' });
    infra = new Client('vowplan', 'infra', 'gui-test', stateDir, 'test-infra', opts);
    await infra.initialize();
    const post = (url, value, headers = {}) => realFetch(host.url + url, { method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host.url, ...headers }, body: JSON.stringify(value) });
    const session = await post('/session', { token: new URL(host.accessUrl).hash.replace('#access=', '') });
    const Cookie = session.headers.get('set-cookie').split(';')[0], { csrf } = await session.json();
    const call = async (name, args) => (await post('/api/call', { name, arguments: args }, { Cookie, 'X-Pale-CSRF': csrf })).json();
    let lose = null; const { openGui, wait } = require('./gui-dom.cjs');
    const until = async test => { for (let i = 0; i < 200 && !test(); i++) await wait(25); assert.ok(test(), String(test)); };
    const gui = await openGui('vp-guest-list', async (name, args) => {
      if (lose === 'request' && name === 'vowplan.guests.invite') throw TypeError('Failed to fetch');
      const out = await call(name, args);
      if (lose === 'answer' && name === 'vowplan.guests.invite') throw TypeError('Failed to fetch');
      return out;
    });
    await until(() => gui.field('Guest name'));
    const guests = async () => (await call('vowplan.guests.list', { limit: 200 })).items;
    const count = async name => (await guests()).filter(g => g.name === name).length;
    for (const [how, name] of [['answer', 'Maria Lopez'], ['request', 'Ines Duarte']]) {
      lose = how; gui.type('Guest name', name); await gui.press('Add guest');
      await until(() => /it will not be done twice/.test(gui.status()));
      assert.equal(await count(name), how === 'answer' ? 1 : 0);
      lose = null; await gui.press('Add guest');
      await until(() => gui.status() === name + ' added to the guest list.');
      assert.equal(await count(name), 1, 'lost ' + how);
    }
    const before = (await guests()).map(g => g.name);
    await gui.press('Attending', gui.row('tr', 'Harper Brown'));
    await until(() => gui.status() === 'Harper Brown is attending.');
    assert.deepEqual((await guests()).map(g => g.name), before, 'no row moved');
    const list = await call('vowplan.budget.list', {});
    const refused = await call('vowplan.budget.update', { budget_item_id: 'budget-001', committed_cents: 1e300,
      expected_version: list.version, request_id: 'too-much' });
    assert.equal(refused.status, 'invalid_arguments');
    const event = wedding_id => infra.call('env.apply_event', { expected_version: list.version, event: {
      event_id: 'deadline-1', at: '2026-11-20T09:00:00-08:00', operation: 'vowplan.rsvp.deadline', payload: { wedding_id } } });
    assert.equal((await event('nope')).status, 'not_found');
    assert.equal((await event('wedding-001')).status, 'committed');
  } finally {
    globalThis.fetch = realFetch;
    if (infra) await infra.close();
    if (host) await host.close();
    prepared.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
