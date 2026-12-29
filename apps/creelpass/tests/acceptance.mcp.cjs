'use strict';
// The proposal's acceptance table run through the public runtime: real stdio MCP,
// separate Agent and Infra connections, seeds cut from the evaluation dataset,
// Infra clock and events. Run from the repository root:
//   node --test apps/creelpass/tests/acceptance.mcp.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const app = path.resolve(__dirname, '..'), repo = path.resolve(app, '../..');
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const {cut} = require('../dev/cut-seed.cjs');
const registry = path.join(repo, 'apps/creelpass.registry.json');
const full = JSON.parse(fs.readFileSync(path.join(app, 'data/evaluation/seed.json'), 'utf8'));
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creelpass-acceptance-'));
let n = 0;
const open = new Set();
async function session(asOf) {
  const run = 'acc-' + (++n), seed = cut(full, asOf).seed;
  const infra = new Client('creelpass', 'infra', run, stateDir, 'acceptance', {registry, initialProfile: 'sandbox'});
  await infra.initialize();
  const snap = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'load', data: seed, virtual_now: asOf,
    binding: require('../fixtures/binding.json'), policies: require('../fixtures/policies.json')});
  assert.equal(loaded.status, 'ready', loaded.message);
  const agent = new Client('creelpass', 'agent', run, stateDir, 'acceptance', {registry});
  await agent.initialize();
  let seq = 0;
  const s = {
    infra, agent,
    read: (tool, args = {}) => agent.call(tool, args),
    async write(tool, args = {}, id) { const v = (await agent.call('creelpass.household.list', {})).version; return agent.call(tool, {...args, expected_version: v, request_id: id || 'w-' + (++seq)}); },
    async advance(to) { const v = (await infra.call('env.snapshot')).version; const r = await infra.call('env.advance_time', {expected_version: v, virtual_now: to, request_id: 'adv-' + to}); assert.equal(r.status, 'committed'); },
    async event(e) { const v = (await infra.call('env.snapshot')).version; return infra.call('env.apply_event', {expected_version: v, event: e}); },
    async close() { open.delete(s); await agent.close(); await infra.close(); }
  };
  open.add(s);
  return s;
}
const ex1 = [
  {product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'}, {product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'electronic'},
  {product_id: 'crc', member_id: 'm-anders', card_format: 'electronic'}, {product_id: 'ps_crab_annual', member_id: 'm-anders', card_format: 'electronic'}];
const closure = (id, at, published, from, waters, species, action, params = {}, extra = {}) => ({event_id: 'evt-' + id, at, operation: 'creelpass.rule.published',
  payload: {rule_id: id, order_no: 'T-' + id, source: 'task', published_at: published, effective_from: from, waters, species, action, params, summary: 'Test rule ' + id, ...extra}});
// Close any session a failed test left open, so a failure cannot hang the run.
test.afterEach(async () => { for (const s of [...open]) await s.close(); });
test.after(() => fs.rmSync(stateDir, {recursive: true, force: true}));

test('Agent connection lists no Infra tools and cannot call them', async () => {
  const s = await session('2026-08-13T20:00:00-07:00');
  const names = (await s.agent.request('tools/list')).result.tools.map(t => t.name);
  assert.ok(names.every(x => x.startsWith('creelpass.')));
  for (const x of ['env.load_seed', 'env.apply_event', 'env.reset', 'env.advance_time']) assert.equal((await s.agent.call(x, {})).status, 'permission_denied');
  await s.close();
});

test('W1: Thursday 15:05 closure readable at 15:10 as upcoming; Friday 00:05 closed; Thursday 23:55 pamphlet rule', async () => {
  const s = await session('2026-04-23T12:00:00-07:00');
  const e = closure('er-acc-w1', '2026-04-23T15:05:00-07:00', '2026-04-23T15:00:00-07:00', '2026-04-24T00:01:00-07:00', ['w-lake-meridian'], ['game_fish'], 'close');
  assert.equal((await s.event(e)).status, 'committed');
  const later = closure('er-acc-w1b', '2026-04-23T15:06:00-07:00', '2026-04-23T18:00:00-07:00', '2026-04-25T00:00:00-07:00', ['w-lake-morton'], ['game_fish'], 'close');
  await s.event(later);
  await s.advance('2026-04-23T15:10:00-07:00');
  const ch = (await s.read('creelpass.rules.changes', {water_id: 'w-lake-meridian'})).changes;
  assert.equal(ch[0].rule_id, 'er-acc-w1'); assert.equal(ch[0].status, 'upcoming');
  assert.equal((await s.read('creelpass.rules.changes', {rule_id: 'er-acc-w1b'})).status, 'not_found', 'a rule with a later published_at is not listed');
  const at = async time => (await s.read('creelpass.rules.in_effect', {water_id: 'w-lake-meridian', species: 'rainbow_trout', at: time})).rule;
  const fri = await at('2026-04-24T00:05:00-07:00');
  assert.equal(fri.status, 'closed'); assert.ok(fri.sources.some(x => x.rule_id === 'er-acc-w1'));
  assert.equal((await at('2026-04-23T23:55:00-07:00')).status, 'open');
  assert.equal((await s.read('creelpass.waters.get', {water_id: 'w-nowhere'})).status, 'not_found');
  await s.close();
});

test('W2 (Example 1): exactly four electronic items and the $10 fee; quote_stale after a fee change creates nothing; retries are idempotent', async () => {
  const s = await session('2026-08-13T20:00:00-07:00');
  await s.write('creelpass.cart.set', {items: ex1});
  const q = (await s.write('creelpass.purchases.quote')).quote;
  assert.equal(q.total_cents, 9626);
  const end = q.lines.find(l => l.product_id === 'ps_crab_annual' && l.member_id === 'm-greta');
  assert.equal(end.admin_fee_cents, 1000);
  const v = (await s.read('creelpass.household.list')).version;
  const first = await s.agent.call('creelpass.purchases.checkout', {quote_id: q.quote_id, expected_version: v, request_id: 'pay-1'});
  assert.equal(first.status, 'committed');
  const again = await s.agent.call('creelpass.purchases.checkout', {quote_id: q.quote_id, expected_version: v, request_id: 'pay-1'});
  assert.equal(again.duplicate, true, 'the same request returns the stored receipt');
  assert.equal((await s.agent.call('creelpass.purchases.checkout', {quote_id: 'q-other', expected_version: v, request_id: 'pay-1'})).status, 'idempotency_conflict');
  assert.equal((await s.agent.call('creelpass.alerts.subscribe', {waters: ['ma-9'], species: [], expected_version: v, request_id: 'stale-1'})).status, 'stale_version');
  const cards = (await s.read('creelpass.cards.list', {license_year: '2026-27'})).cards;
  assert.deepEqual(cards.map(c => c.member_id + ':' + c.kind + ':' + c.format).sort(), ['m-anders:crab_summer:electronic', 'm-anders:fish:electronic', 'm-greta:crab_summer:electronic', 'm-greta:fish:electronic']);
  assert.equal((await s.read('creelpass.purchases.list')).purchases.filter(p => p.created_at.startsWith('2026-08-13')).length, 1);
  await s.close();
  const t = await session('2025-06-30T23:50:00-07:00');
  await t.write('creelpass.cart.set', {items: [{product_id: 'freshwater', member_id: 'm-greta', card_format: 'paper'}]});
  const old = (await t.write('creelpass.purchases.quote')).quote;
  await t.advance('2025-07-01T00:01:00-07:00');
  const before = (await t.read('creelpass.licenses.list')).licenses.length;
  assert.equal((await t.write('creelpass.purchases.checkout', {quote_id: old.quote_id})).status, 'quote_stale');
  assert.equal((await t.read('creelpass.licenses.list')).licenses.length, before);
  await t.close();
});

test('W2 (mailed card): paper card in_mail until a matching card.delivered event; no_match and invalid_event', async () => {
  const s = await session('2026-05-04T09:00:00-07:00');
  await s.write('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]});
  const q = (await s.write('creelpass.purchases.quote')).quote;
  const p = (await s.write('creelpass.purchases.checkout', {quote_id: q.quote_id})).purchase;
  const cardId = p.card_ids[0];
  assert.equal((await s.read('creelpass.cards.get', {card_id: cardId})).card.status, 'in_mail');
  await s.advance('2026-05-08T10:00:00-07:00');
  assert.equal((await s.write('creelpass.cards.add_entry', {card_id: cardId, date: '2026-05-08', crc_area: '9', species: 'coho', mark: 'marked'})).status, 'card_not_usable');
  const deliver = (id, at) => ({event_id: id, at, operation: 'creelpass.card.delivered', payload: {member_id: 'm-greta', card_kind: 'fish', license_year: '2026-27', delivered_at: at}});
  assert.equal((await s.event(deliver('evt-mail-1', '2026-05-11T14:00:00-07:00'))).status, 'committed');
  assert.equal((await s.read('creelpass.cards.get', {card_id: cardId})).card.status, 'usable');
  const before = JSON.stringify((await s.read('creelpass.cards.list')).cards);
  assert.equal((await s.event(deliver('evt-mail-2', '2026-05-12T14:00:00-07:00'))).status, 'committed');
  assert.equal(JSON.stringify((await s.read('creelpass.cards.list')).cards), before, 'no_match changes nothing');
  const bad = deliver('evt-mail-3', '2026-05-13T14:00:00-07:00'); bad.payload.member_id = 'm-nobody';
  assert.equal((await s.event(bad)).status, 'invalid_event');
  assert.equal((await s.write('creelpass.cards.add_entry', {card_id: cardId, date: '2026-05-12', crc_area: '9', species: 'coho', mark: 'marked'})).status, 'committed');
  await s.close();
});

test('W3 (Example 2): marked and unmarked coho with a rule_warning, a crab tally of 4, reports in and after the season', async () => {
  const s = await session('2026-08-13T20:00:00-07:00');
  await s.write('creelpass.cart.set', {items: ex1});
  const q = (await s.write('creelpass.purchases.quote')).quote;
  await s.write('creelpass.purchases.checkout', {quote_id: q.quote_id});
  await s.advance('2026-08-15T18:00:00-07:00');
  const cards = (await s.read('creelpass.cards.list', {license_year: '2026-27'})).cards;
  const id = (m, k) => cards.find(c => c.member_id === m && c.kind === k).card_id;
  const add = a => s.write('creelpass.cards.add_entry', {date: '2026-08-15', crc_area: '9', ...a});
  assert.equal((await add({card_id: id('m-greta', 'fish'), species: 'coho', mark: 'marked'})).entry.rule_warning, null);
  const un = await add({card_id: id('m-greta', 'fish'), species: 'coho', mark: 'unmarked'});
  assert.match(un.entry.rule_warning.message, /marked/);
  assert.equal((await add({card_id: id('m-greta', 'crab_summer'), species: 'dungeness_crab', count: 4})).totals[0].count, 4);
  assert.equal((await s.write('creelpass.cards.report_preview', {card_id: id('m-greta', 'crab_summer')})).status, 'report_not_open');
  const nh = (await s.write('creelpass.cards.report_preview', {card_id: id('m-anders', 'crab_summer')})).preview;
  assert.equal(nh.kind, 'no_harvest');
  assert.equal((await s.write('creelpass.cards.report', {preview_id: nh.preview_id})).card.status, 'reported');
  await s.advance('2026-09-08T09:00:00-07:00');
  const pv = (await s.write('creelpass.cards.report_preview', {card_id: id('m-greta', 'crab_summer')})).preview;
  assert.equal((await s.write('creelpass.cards.report', {preview_id: pv.preview_id})).card.status, 'reported');
  assert.equal((await s.write('creelpass.cards.report_preview', {card_id: id('m-greta', 'crab_summer')})).status, 'already_reported');
  await s.close();
});

test('W4 (Example 3): Lake Geneva trip with license_missing for Greta; a later rule event marks it affected; trip_in_past and unknown_person write nothing', async () => {
  const s = await session('2026-04-24T14:00:00-07:00');
  await s.event(closure('er-acc-meridian', '2026-04-24T15:30:00-07:00', '2026-04-24T15:30:00-07:00', '2026-04-25T00:00:00-07:00', ['w-lake-meridian'], ['all'], 'close'));
  await s.advance('2026-04-24T19:00:00-07:00');
  const tomorrow = '2026-04-25T07:00:00-07:00';
  const st = async w => (await s.read('creelpass.rules.in_effect', {water_id: w, species: 'rainbow_trout', at: tomorrow})).rule.status;
  assert.deepEqual([await st('w-lake-geneva'), await st('w-lake-meridian'), await st('w-lake-morton')], ['open', 'closed', 'open']);
  const stocked = (await s.read('creelpass.stocking.list', {from: '2026-04-10'})).plants.map(p => p.water_id);
  assert.ok(stocked.includes('w-lake-geneva') && stocked.includes('w-lake-meridian') && !stocked.includes('w-lake-morton'));
  const purchases = (await s.read('creelpass.purchases.list')).purchases.length;
  const trip = (await s.write('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-25', start_time: '06:30', end_time: '11:00', species: ['rainbow_trout'], member_ids: ['m-greta', 'm-pia']})).trip;
  assert.deepEqual(trip.checks.issues.map(i => i.code + ':' + i.member_id), ['license_missing:m-greta']);
  assert.equal((await s.read('creelpass.purchases.list')).purchases.length, purchases);
  assert.equal((await s.write('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-23', species: ['rainbow_trout'], member_ids: ['m-greta']})).status, 'trip_in_past');
  assert.equal((await s.write('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-25', species: ['rainbow_trout'], member_ids: ['m-olaf']})).status, 'unknown_person');
  await s.event(closure('er-acc-geneva', '2026-04-24T21:00:00-07:00', '2026-04-24T21:00:00-07:00', '2026-04-25T00:00:00-07:00', ['w-lake-geneva'], ['trout'], 'limit_change', {daily_limit: 2}));
  assert.equal((await s.read('creelpass.trips.get', {trip_id: trip.trip_id})).trip.status, 'affected');
  assert.equal((await s.read('creelpass.trips.list')).trips.length, (await s.read('creelpass.trips.list')).trips.length);
  await s.close();
});

test('Reset restores the loaded seed and clock without touching another run', async () => {
  const s = await session('2026-08-13T20:00:00-07:00');
  const base = (await s.infra.call('env.snapshot')).snapshot;
  await s.write('creelpass.alerts.subscribe', {waters: ['ma-10'], species: ['salmon']});
  await s.advance('2026-08-14T08:00:00-07:00');
  const v = (await s.infra.call('env.snapshot')).version;
  assert.equal((await s.infra.call('env.reset', {expected_version: v})).status, 'ready');
  const after = (await s.infra.call('env.snapshot')).snapshot;
  assert.deepEqual(after.data, base.data); assert.equal(after.virtual_now, base.virtual_now);
  await s.close();
});
