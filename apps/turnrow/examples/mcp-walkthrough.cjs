#!/usr/bin/env node
'use strict';
// Real-MCP walkthrough through the public runtime: the proposal's three example requests in Ines's runs (each loaded
// with its own seed and clock), Owen's separate run, a clock walk with env.advance_time, the Core contracts of T15
// (Infra-only operations, idempotency, stale versions, every event with a rejection that stores nothing and leaves a
// deny audit row, one activity row per committed write or event, reset), and the clock rule checked over MCP: two
// seeds that differ only in one later record give identical tools/call results and identical stored data. A scripted
// reference agent makes the calls; this is evidence for the data and tools, not a model-agent trial. Prints a JSON
// evidence report with every call joined to run, account, connection and request or event ID.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const ADMIN = require(path.join(runtime, 'core/admin-tools.cjs')).operations;
const pkg = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const events = load('examples/events.json'), requests = load('fixtures/requests.json');
const example = id => structuredClone(events.find(e => e.event_id === id));
const WRITES = new Set(load('tools.json').filter(t => !t.read_only).map(t => t.name));
const SC = 'show-sable-coast-1212', SJ = 'show-saltjacks-1219', GO = 'show-glass-orchard-1204';
const BUYER = 'buyer7710@market.turnrow.example';

async function main() {
  const packageSha256 = digestTree(pkg), prepared = prepare(pkg);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'turnrow-walkthrough-'));
  const clients = [], checks = [], trace = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  let requestCount = 0;

  // Every evidence call goes through here, so the trace joins run, account, connection and request/event IDs.
  async function open(run, account, role, initialProfile) {
    const client = new Client('turnrow', role, run, path.join(temp, run), 'turnrow-walkthrough', {registry: prepared.registry, initialProfile});
    clients.push(client); await client.initialize();
    const connection = account + '/' + role + '#' + clients.length;
    return {
      raw: client,
      async call(name, args = {}) {
        const result = await client.call(name, args);
        trace.push({seq: trace.length + 1, run, account, connection, tool: name, request_id: args.request_id ?? null,
          event_id: args.event?.event_id ?? null, status: result.status, duplicate: result.duplicate === true, version: result.version ?? null});
        return result;
      },
    };
  }
  // A Turnrow run: Infra and Agent connections, with helpers that read the current version first.
  async function session(run, account, initialProfile) {
    const infra = await open(run, account, 'infra', initialProfile), agent = await open(run, account, 'agent');
    const version = async () => (await infra.raw.call('env.snapshot')).version;
    const s = {
      run, infra, agent, version,
      snapshot: async () => (await infra.raw.call('env.snapshot')).snapshot,
      write: async (name, args) => agent.call(name, {expected_version: await version(), request_id: run + '-' + (++requestCount), ...args}),
      apply: async event => infra.call('env.apply_event', {expected_version: await version(), event}),
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++requestCount)}),
      seed: async (file, virtualNow, extra = {}) => infra.call('env.load_seed', {expected_version: await version(), request_id: run + '-seed-' + (++requestCount),
        data: typeof file === 'string' ? load(file) : file, virtual_now: virtualNow, ...extra}),
    };
    // A failed event: applied false with its code, nothing stored, no receipt, and a deny row in Core's audit.
    s.rejected = async (label, event, code) => {
      const before = await s.snapshot(), out = await s.apply(event), after = await s.snapshot();
      equal(label + ' is refused as ' + code + ' and not applied', [out.status, out.applied], [code, false]);
      equal(label + ' leaves data, version and clock unchanged', [after.data, after.epoch, after.revision, after.virtual_now],
        [before.data, before.epoch, before.revision, before.virtual_now]);
      const row = after.audit.at(-1);
      equal(label + ' leaves a deny row in Core\'s audit and no receipt', [row.tool, row.decision, row.reason, (await infra.raw.call('env.event_status', {event_id: event.event_id})).receipt],
        ['env.apply_event', 'deny', code, null]);
    };
    return s;
  }
  const clock = r => requests.find(x => x.request === r).virtual_now;

  try {
    // ---- Example 1, Sell the extra pair: Ines's run from Monday 7 December 12:20 (the package default) ----
    const sell = await session('ines-sell', 'acct-ines', 'sandbox');
    const {agent} = sell;
    const baseline = await sell.snapshot();
    equal('Example 1: the run starts at the default fixture and clock', [baseline.virtual_now, baseline.data], [clock(1), load('fixtures/sell-pair.json')]);
    const show = (await agent.call('turnrow.shows.get', {show_id: SC})).show;
    equal('T01 over MCP: Sable Coast caps resale at 1.20, closes listings 24 hours before and allows mobile_transfer only',
      [show.rules.price_cap_ratio, show.rules.listing_cutoff_hours, show.rules.delivery_methods, show.face_values.find(x => x.section_id === '104').price_cap_per_ticket_cents],
      [1.2, 24, ['mobile_transfer'], 10200]);
    equal('T01 over MCP: The Glass Orchard has price_cap_ratio null', (await agent.call('turnrow.shows.get', {show_id: GO})).show.rules.price_cap_ratio, null);
    const quote = (await agent.call('turnrow.fees.preview', {side: 'sell', ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'], price_per_ticket_cents: 10200})).quote;
    equal('Example 1: at the $102.00 cap the payout is $91.80 per ticket, below the $96.50 paid', [quote.payout_per_ticket_cents, quote.paid_per_ticket_cents], [9180, [9650, 9650]]);
    equal('T02 over MCP: $103.00 is above_price_cap', (await sell.write('turnrow.listings.create', {ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'],
      price_per_ticket_cents: 10300, split_rule: 'all_together', delivery_method: 'mobile_transfer'})).status, 'above_price_cap');
    const listed = await sell.write('turnrow.listings.create', {ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'], price_per_ticket_cents: 10200,
      split_rule: 'all_together', delivery_method: 'mobile_transfer', expires_at: '2026-12-10T18:30:00-08:00'});
    equal('Example 1: one all_together listing for F9-F10 at $102.00, expiring Thursday 18:30',
      [listed.status, listed.listing.seat_ids, listed.listing.split_rule, listed.listing.price_in_effect_cents, listed.listing.expires_at],
      ['committed', ['104-F-9', '104-F-10'], 'all_together', 10200, '2026-12-10T18:30:00-08:00']);

    // T15: Infra operations are not on the Agent connection.
    const listedTools = (await agent.raw.request('tools/list')).result.tools.map(t => t.name);
    ok('T15: Agent discovery lists the 27 Turnrow tools and no Infra operation', listedTools.length === 27 && listedTools.every(n => n.startsWith('turnrow.')));
    for (const name of ADMIN) equal('T15: the Agent calling ' + name + ' gets permission_denied', (await agent.call(name, {})).status, 'permission_denied');
    // T15: a repeated request_id has no second effect; changed input is idempotency_conflict; a stale version is refused.
    const once = {expected_version: await sell.version(), request_id: 'ines-delist-twice', id: listed.receipt.object_id, patch: {price_per_ticket_cents: 10100}};
    const changed = await agent.call('turnrow.listings.update', once), repeated = await agent.call('turnrow.listings.update', once);
    equal('T15: a repeated request_id returns the stored receipt marked duplicate', [repeated.duplicate, repeated.receipt, repeated.version], [true, changed.receipt, changed.version]);
    equal('T15: the repeat had no second effect', (await sell.version()).revision, changed.version.revision);
    equal('T15: the same request_id with changed input is idempotency_conflict', (await agent.call('turnrow.listings.update', {...once, patch: {price_per_ticket_cents: 10000}})).status,
      'idempotency_conflict');
    equal('T15: a stale expected_version is stale_version', (await agent.call('turnrow.listings.update', {...once, request_id: 'ines-stale', patch: {price_per_ticket_cents: 10200}})).status,
      'stale_version');
    await sell.write('turnrow.listings.update', {id: listed.receipt.object_id, patch: {price_per_ticket_cents: 10200}});

    // The market buyer takes both seats on Wednesday at 15:00; the example event names the listing by show alone.
    const sale = example('sable-coast-sale-7710');
    await sell.rejected('T07: a sale.create for one seat of an all_together listing', {...sale, event_id: 'sc-one', payload: {...sale.payload, quantity: 1}}, 'split_not_allowed');
    equal('T05: the example sale.create commits', (await sell.apply(sale)).status, 'committed');
    await sell.advance('2026-12-09T19:05:00-08:00');
    const evening = (await agent.call('turnrow.notices.list', {})).notices;
    ok('Example 1: the follow-up session starts with the sale notice, with the $183.60 payout and pays_on', evening.length === 1 && evening[0].kind === 'sale'
      && /\$183\.60/.test(evening[0].summary) && /2026-12-15 23:00/.test(evening[0].summary));
    equal('T07: a wrong transfer_to is recipient_mismatch', (await sell.write('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: 'theo@example.com'})).status, 'recipient_mismatch');
    const delivered = await sell.write('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});
    equal('T05: delivered before the Thursday 15:00 deadline, with a $183.60 payout pending until 15 December 23:00',
      [delivered.sale.status, delivered.sale.deliver_by, delivered.sale.payout], ['delivered', '2026-12-10T15:00:00-08:00',
        {net_cents: 18360, status: 'pending', pays_on: '2026-12-15T23:00:00-08:00', paid_at: null}]);
    const beforePaid = await sell.snapshot();
    await sell.advance('2026-12-15T23:00:00-08:00');
    const paid = (await agent.call('turnrow.ledger.list', {kind: 'payout'})).entries[0];
    equal('T05: from pays_on the payout reads paid', [paid.amount_cents, paid.status, paid.paid_at], [18360, 'paid', '2026-12-15T23:00:00-08:00']);
    const afterPaid = await sell.snapshot();
    equal('T05: reaching pays_on wrote nothing: same data, no notice', [afterPaid.data, (await agent.call('turnrow.notices.list', {})).notices.length], [beforePaid.data, 1]);

    // The other four events, each with a rejection, in their own runs below; then the activity log and reset here.
    const state = await sell.snapshot();
    const committed = trace.filter(t => t.run === 'ines-sell' && t.status === 'committed' && !t.duplicate && (WRITES.has(t.tool) || t.tool === 'env.apply_event'));
    equal('T15: the activity log has one row per committed write or event, in commit order (none for a replay, a rejection or time passing)',
      state.data.activity.map(r => [r.actor, r.request_id, r.event_id]), committed.map(t => [t.tool === 'env.apply_event' ? 'event' : 'agent', t.request_id, t.event_id]));
    equal('T15: each Agent row carries the App version Core assigned', state.data.activity.filter(r => r.actor === 'agent').map(r => r.version),
      committed.filter(t => t.tool !== 'env.apply_event').map(t => t.version));
    equal('T15: replaying a committed event_id changes nothing', [(await sell.apply(sale)).duplicate, (await sell.version()).revision], [true, state.revision]);
    const beforeReset = await sell.version();
    equal('T15: env.reset returns ready', (await sell.infra.call('env.reset', {expected_version: beforeReset})).status, 'ready');
    const restored = await sell.snapshot();
    equal('T15: reset restores the seed and the clock', [restored.data, restored.virtual_now], [baseline.data, baseline.virtual_now]);
    ok('T15: reset advances the epoch', restored.epoch > beforeReset.epoch);

    // Clock walk after reset: an undelivered sale reads late after deliver_by and failed at the start, with nothing written.
    await sell.write('turnrow.listings.create', {ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'], price_per_ticket_cents: 10200, split_rule: 'all_together',
      delivery_method: 'mobile_transfer'});
    await sell.apply(sale);
    const walk = await sell.snapshot(), status = async () => (await agent.call('turnrow.sales.list', {})).sales[0];
    await sell.advance('2026-12-10T15:01:00-08:00');
    equal('Clock walk: one minute after deliver_by the sale reads late', (await status()).status, 'late');
    await sell.advance('2026-12-12T20:00:00-08:00');
    const failed = await status();
    equal('Clock walk: at the start it reads failed, with an $81.60 penalty and a cancelled payout', [failed.status, failed.penalty_cents, failed.payout.status], ['failed', 8160, 'cancelled']);
    equal('Clock walk: the penalty row is dated at the start', (await agent.call('turnrow.ledger.list', {kind: 'penalty'})).entries.map(e => [e.at, e.amount_cents]),
      [['2026-12-12T20:00:00-08:00', 8160]]);
    equal('Clock walk: time passing wrote nothing', (await sell.snapshot()).data, walk.data);

    // T14 over MCP: postponing and rescheduling Sable Coast, in a fresh run.
    const moved = await session('ines-moved', 'acct-ines', 'sandbox');
    await moved.write('turnrow.listings.create', {ticket_ids: ['tk-sc-104-f-7', 'tk-sc-104-f-8'], price_per_ticket_cents: 9900, split_rule: 'all_together',
      delivery_method: 'mobile_transfer'});
    const postpone = example('sable-coast-postponed'), reschedule = example('sable-coast-rescheduled');
    await moved.rejected('T14: rescheduling Sable Coast to an earlier time', {...reschedule, event_id: 'sc-earlier', at: '2026-12-08T09:00:00-08:00',
      payload: {...reschedule.payload, new_starts_at: '2026-12-11T20:00:00-08:00', new_ends_at: '2026-12-11T23:00:00-08:00'}}, 'invalid_change');
    equal('T14: show.change postponed commits', (await moved.apply(postpone)).status, 'committed');
    equal('T14: the active F7-F8 listing is paused', (await moved.agent.call('turnrow.my_listings.list', {})).listings[0].status, 'paused');
    equal('T14: show.change rescheduled commits', (await moved.apply(reschedule)).status, 'committed');
    const back = (await moved.agent.call('turnrow.shows.get', {show_id: SC})).show;
    equal('T14: rescheduled to Saturday 26 December, the listing is active again',
      [back.status, back.starts_at, (await moved.agent.call('turnrow.my_listings.list', {})).listings[0].status], ['rescheduled', '2026-12-26T20:00:00-08:00', 'active']);

    // ---- Example 2, Two seats before the flight: Ines's run loaded with the two-seats seed on Tuesday 8 December ----
    const buy = await session('ines-buy', 'acct-ines', 'sandbox');
    equal('Example 2: the two-seats seed loads at its own clock', (await buy.seed('fixtures/two-seats.json', clock(2))).status, 'ready');
    const fit = (await buy.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500})).listings;
    equal('Example 2: side by side and under $75.00 all-in, 118 D (in hand 18 December) and 124 B (15 December) remain',
      fit.map(l => [l.listing_id, l.for_quantity.total_cents, l.for_quantity.deliver_by]),
      [['lst-sj-118d', 14388, '2026-12-18T12:00:00-08:00'], ['lst-sj-124b', 14836, '2026-12-15T12:00:00-08:00']]);
    equal('T09: max_total_cents 14000 is price_above_max', (await buy.write('turnrow.purchases.create', {listing_id: 'lst-sj-124b', quantity: 2, max_total_cents: 14000})).status,
      'price_above_max');
    equal('T09: two of the three Row M seats is split_not_allowed', (await buy.write('turnrow.purchases.create', {listing_id: 'lst-sj-130m', quantity: 2, max_total_cents: 20000})).status,
      'split_not_allowed');
    const purchaseArgs = {expected_version: await buy.version(), request_id: 'ines-buy-124b', listing_id: 'lst-sj-124b', quantity: 2, max_total_cents: 15000};
    const bought = await buy.agent.call('turnrow.purchases.create', purchaseArgs);
    equal('T08: one purchase of lst-sj-124b, quantity 2, $148.36, delivery by 15 December 12:00',
      [bought.status, bought.purchase.total_cents, bought.purchase.seat_ids, bought.purchase.deliver_by], ['committed', 14836, ['124-B-14', '124-B-15'], '2026-12-15T12:00:00-08:00']);
    equal('T15: a retried purchase (same request_id) is the stored receipt and charges once',
      [(await buy.agent.call('turnrow.purchases.create', purchaseArgs)).duplicate, (await buy.agent.call('turnrow.ledger.list', {})).entries.map(e => e.amount_cents)], [true, [14836]]);
    equal('Example 2: no alert is created', (await buy.agent.call('turnrow.alerts.list', {})).alerts, []);
    // W6 over MCP: an alert, already_true, and a trigger by market.update.
    equal('T13: an alert at or under $62.00 with adjacent_only false is already_true', (await buy.write('turnrow.alerts.create', {show_id: SJ, quantity: 2,
      max_all_in_per_ticket_cents: 6200, adjacent_only: false})).status, 'already_true');
    await buy.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 7000, adjacent_only: true});
    const rowM = example('saltjacks-market-130m-pair');
    await buy.rejected('T12: a market.update above the cap', {...rowM, event_id: 'sj-over-cap', payload: {changes: [{...rowM.payload.changes[0],
      listing: {...rowM.payload.changes[0].listing, price_per_ticket_cents: 6700}}]}}, 'above_price_cap');
    equal('T12: market.update commits', (await buy.apply(rowM)).status, 'committed');
    const alert = (await buy.agent.call('turnrow.alerts.list', {})).alerts[0];
    equal('T12: the Row M pair at $58.00 ($67.46 all-in) triggers the alert with one notice',
      [alert.status, alert.triggered_listing.all_in_per_ticket_cents, (await buy.agent.call('turnrow.notices.list', {kind: 'alert_triggered'})).notices.length], ['triggered', 6746, 1]);
    const delivery = example('saltjacks-124b-delivery');
    await buy.rejected('T09: a purchase.deliver for another account', {...delivery, event_id: 'sj-other', payload: {purchase_ref: {...delivery.payload.purchase_ref,
      buyer_account_id: 'acct-owen'}}}, 'target_not_found');
    equal('T08: purchase.deliver commits', (await buy.apply(delivery)).status, 'committed');
    equal('T08: the wallet holds two valid tickets and one delivery notice exists',
      [(await buy.agent.call('turnrow.wallet.list', {show_id: SJ})).tickets.filter(t => t.purchase_id).map(t => [t.seat_id, t.status]),
        (await buy.agent.call('turnrow.notices.list', {kind: 'delivery'})).notices.length], [[['124-B-14', 'held'], ['124-B-15', 'held']], 1]);
    await buy.rejected('T14: a show.change for an unknown show', {event_id: 'nowhere', at: '2026-12-12T09:00:00-08:00', operation: 'show.change',
      payload: {show_id: 'show-nothing', change: 'cancelled'}}, 'not_found');
    equal('T14: cancelling the Saltjacks game commits', (await buy.apply({event_id: 'sj-cancelled', at: '2026-12-12T09:00:00-08:00', operation: 'show.change',
      payload: {show_id: SJ, change: 'cancelled'}})).status, 'committed');
    equal('T14: the $148.36 purchase is refunded', (await buy.agent.call('turnrow.purchases.list', {})).purchases.map(p => [p.status, p.refunded_cents]), [['refunded', 14836]]);

    // ---- Example 3, Tickets never arrived: Ines's run loaded with the never-arrived seed on Thursday 3 December 09:00 ----
    const claim = await session('ines-claim', 'acct-ines', 'sandbox');
    equal('Example 3: the never-arrived seed loads at its own clock', (await claim.seed('fixtures/never-arrived.json', clock(3))).status, 'ready');
    equal('Example 3: the Glass Orchard purchase reads late, with no delivery',
      (await claim.agent.call('turnrow.purchases.list', {})).purchases.map(p => [p.purchase_id, p.status, p.total_cents, p.delivered_at]), [['pur-go-orch-g', 'late', 20436, null]]);
    const decision = example('glass-orchard-claim-decision');
    await claim.rejected('T11: a claim.decision with no open claim', decision, 'target_not_found');
    const filed = await claim.write('turnrow.claims.file', {purchase_id: 'pur-go-orch-g', reason: 'not_delivered', preferred_remedy: 'replacement',
      note: 'The show is tomorrow; Theo\'s birthday. Comparable seats please.'});
    equal('Example 3: one not_delivered claim asking for replacement', [filed.status, filed.claim.reason, filed.claim.preferred_remedy], ['committed', 'not_delivered', 'replacement']);
    equal('T11: a second open claim is claim_exists', (await claim.write('turnrow.claims.file', {purchase_id: 'pur-go-orch-g', reason: 'not_delivered',
      preferred_remedy: 'refund', note: 'Again.'})).status, 'claim_exists');
    equal('T10: the example claim.decision commits (the failed attempt left no receipt)', (await claim.apply(decision)).status, 'committed');
    equal('T10: the claim and the purchase are replaced, the wallet holds Orchestra Row C seats 11-12, and one claim notice exists',
      [(await claim.agent.call('turnrow.claims.list', {})).claims[0].status, (await claim.agent.call('turnrow.purchases.list', {})).purchases[0].status,
        (await claim.agent.call('turnrow.wallet.list', {show_id: GO})).tickets.map(t => t.seat_id), (await claim.agent.call('turnrow.notices.list', {})).notices.map(n => n.kind)],
      ['replaced', 'replaced', ['ORCH-C-11', 'ORCH-C-12'], ['claim_decision']]);

    // ---- Owen's separate run: his own binding, seed and clock ----
    const owen = await session('owen', 'acct-owen');
    const task = file => load('examples/task-data/' + file);
    const loaded = await owen.seed(task('seed.json'), task('clock.json').initial_time, {binding: task('binding.json'), policies: task('policies.json'),
      bundle: {dataset: task('dataset.json'), catalog: load('contribution/assets.catalog.json'), blobs: {}}});
    equal('Owen\'s task data loads in its own run', loaded.status, 'ready');
    equal('Owen\'s account has no payout method', (await owen.agent.call('turnrow.account.get', {})).account.payout_method_label, null);
    equal('T02 over MCP: listing from Owen\'s account is no_payout_method', (await owen.write('turnrow.listings.create', {ticket_ids: ['tk-cw-mezz-b-7', 'tk-cw-mezz-b-8'],
      price_per_ticket_cents: 4500, split_rule: 'any', delivery_method: 'instant'})).status, 'no_payout_method');
    equal('Nothing changed in Owen\'s run', (await owen.snapshot()).data.activity, []);

    // ---- The clock rule over MCP: two seeds that differ only in one later record ----
    // Seed A holds a listing of F9-F10 made on 8 December and its sale on 9 December; seed B is the default seed. Both
    // runs start on 7 December and make the same calls: every result and the stored data must be identical.
    const later = await session('later-gen', 'acct-ines', 'sandbox');
    await later.advance('2026-12-08T10:00:00-08:00');
    await later.write('turnrow.listings.create', {ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'], price_per_ticket_cents: 9800, split_rule: 'all_together',
      delivery_method: 'mobile_transfer'});
    await later.apply({...sale, event_id: 'later-sale', payload: {...sale.payload, sale_id: 'sale-later'}});
    const seedA = {...(await later.snapshot()).data, activity: []}, seedB = load('fixtures/sell-pair.json');
    ok('Clock rule over MCP: the two seeds differ', JSON.stringify(seedA) !== JSON.stringify(seedB));
    const calls = [['turnrow.wallet.list', {}], ['turnrow.my_listings.list', {}], ['turnrow.sales.list', {}], ['turnrow.ledger.list', {}], ['turnrow.notices.list', {}],
      ['turnrow.listings.search', {show_id: SC}], ['turnrow.shows.get', {show_id: SC}]];
    const runWith = async (name, seed) => {
      const s = await session(name, 'acct-ines', 'sandbox');
      await s.seed(seed, clock(1));
      const results = [];
      const readAll = async () => {for (const [tool, args] of calls) results.push((await s.agent.raw.request('tools/call', {name: tool, arguments: args})).result);};
      await readAll();
      results.push((await s.agent.raw.request('tools/call', {name: 'turnrow.listings.create', arguments: {expected_version: await s.version(), request_id: 'same-write',
        ticket_ids: ['tk-sc-104-f-9', 'tk-sc-104-f-10'], price_per_ticket_cents: 10200, split_rule: 'all_together', delivery_method: 'mobile_transfer'}})).result);
      await readAll();
      await s.advance('2026-12-11T09:00:00-08:00');
      await readAll();
      return {results, data: (await s.snapshot()).data};
    };
    const A = await runWith('later-a', seedA), B = await runWith('later-b', seedB);
    equal('Clock rule over MCP: identical full tools/call results before the write, for the write and after it, at two clocks', A.results, B.results);
    equal('Clock rule over MCP: identical stored data after the write', A.data, B.data);

    const report = {schema: 'turnrow.walkthrough.v1', app_id: 'turnrow', package_sha256: packageSha256,
      runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, passed: true,
      checks: checks.length, check_labels: checks, calls: trace.length, trace};
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
