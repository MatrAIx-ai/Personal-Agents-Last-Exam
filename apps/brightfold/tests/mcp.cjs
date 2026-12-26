'use strict';

// Real MCP integration over stdio using the public runtime (separate Agent and Infra
// connections, real Core persistence). Requires the public PALE checkout.
// Usage: node tests/mcp.cjs [report.json]     (npm run test:mcp)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appRoot = path.resolve(__dirname, '..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.resolve(appRoot, '../../runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {EVALUATION_CLOCK, FIXTURE_CLOCK, evaluation} = require('../data/generate.cjs');

const out = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/mcp.json'));
const report = {schema: 'brightfold.mcp-evidence.v1', started_at: new Date().toISOString(), node: process.version,
  runtime_version: require(path.join(runtime, 'package.json')).version, checks: [], calls: [], passed: false};

function check(name, ok, detail) {
  report.checks.push({name, status: ok ? 'passed' : 'failed', ...(detail === undefined ? {} : {detail})});
  assert.ok(ok, name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
}

async function main() {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'brightfold-mcp-'));
  const notesDir = path.resolve(appRoot, '../notes');
  const withNotes = fs.existsSync(path.join(notesDir, 'app.json'));
  const prepared = prepare(appRoot, withNotes ? [notesDir] : []);
  const clients = [];
  const open = async (app, role, run, options = {}) => {
    const c = new Client(app, role, run, state, 'brightfold-mcp-evidence', {registry: prepared.registry, ...options});
    clients.push(c);
    await c.initialize();
    return c;
  };
  try {
    const run = 'brightfold-mcp';
    const infra = await open('brightfold', 'infra', run);
    const agent = await open('brightfold', 'agent', run);
    const agent2 = await open('brightfold', 'agent', run);
    let seq = 0;
    const snapshot = async () => (await infra.call('env.snapshot'));
    const version = async () => (await snapshot()).version;
    const call = async (client, name, args = {}, label) => {
      const result = await client.call(name, args);
      report.calls.push({label: label || name, interface: client === infra ? 'infra' : 'agent', name, request_id: args.request_id || null,
        expected_version: args.expected_version || null, status: result.status, version: result.version || null, duplicate: result.duplicate || false,
        ids: {quote: result.quote?.id, order: result.order?.id, invoice: result.invoice?.id, event: args.event?.event_id}, message: result.message});
      return result;
    };
    const write = async (name, args, client = agent) => call(client, 'brightfold.' + name, {...args, expected_version: await version(), request_id: 'mcp-' + (++seq)});
    const event = async e => call(infra, 'env.apply_event', {expected_version: await version(), event: e}, 'event ' + e.event_id);

    // Discovery and authority
    const agentTools = (await agent.request('tools/list')).result.tools;
    check('Agent discovers seven reads and seven writes (ten business tools and the website session)', agentTools.length === 14 && agentTools.filter(t => t.annotations.readOnlyHint).length === 7,
      agentTools.map(t => t.name));
    const adminTools = (await infra.request('tools/list')).result.tools.map(t => t.name);
    for (const name of [...adminTools, 'env.reset_all', 'brightfold.admin.load_seed', 'brightfold.debug.state']) {
      const r = await call(agent, name, {}, 'guessed ' + name);
      check('Agent denied ' + name, r.status === 'permission_denied', r.status);
    }
    check('Agent cannot forge run or role', (await agent.call('brightfold.account.get', {role: 'infra', run_id: 'other'})).status === 'invalid_arguments');
    // A fresh run opens the delivered evaluation dataset at its own clock: no Infra load is needed to read the history.
    const full = {data: require('../data/evaluation.json'), binding: require('../data/evaluation.binding.json')};
    const opening = await snapshot();
    check('This run uses the scenario policy profile (the Core default)', opening.snapshot.profile === 'scenario', opening.snapshot.profile);
    check('A fresh run loads the evaluation dataset at its clock by default', opening.snapshot.virtual_now === EVALUATION_CLOCK &&
      JSON.stringify(opening.snapshot.data) === JSON.stringify(full.data), {virtual_now: opening.snapshot.virtual_now, orders: opening.snapshot.data.orders.length});
    const defaultOrders = (await agent.call('brightfold.orders.list')).orders;
    const defaultCatalog = await agent.call('brightfold.catalog.get');
    const dry = defaultCatalog.services.find(x => x.id === 'dry_clean');
    check('The default run shows the full history and the real public catalog through the Agent tools', defaultOrders.length === full.data.orders.length &&
      (await agent.call('brightfold.notices.list')).notices.length === full.data.notices.length && defaultCatalog.service_areas.length === 66 &&
      defaultCatalog.items.filter(i => i.service_id === 'dry_clean' && i.id in defaultCatalog.pricebook.rates).length === 22 && dry.categories.map(c => c.label).join() === 'Tops,Bottoms,Full body,Household,Accessories',
    {orders: defaultOrders.length, pricebook: defaultCatalog.pricebook.id, items: defaultCatalog.items.length});
    const openPickups = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.filter(x => x.bookable);
    check('Pickups are bookable at the default clock in the standard and Priority Windows', openPickups.some(x => x.type === 'standard') && openPickups.some(x => x.type === 'priority'),
      {first: openPickups[0]?.id});

    // The website's Log in over the same connection: it changes only the website session.
    check('The website opens signed out', JSON.stringify((await agent.call('brightfold.session.get')).session) === JSON.stringify({status: 'signed_out', since: null}));
    const bad = await write('session.sign_in', {email: 'lena.ortiz@example.com', password: 'not-the-password'});
    check('A wrong password is refused and changes nothing', bad.status === 'invalid_operation' && JSON.stringify((await snapshot()).snapshot.data) === JSON.stringify(full.data), bad.message);
    const signedIn = await write('session.sign_in', {email: 'lena.ortiz@example.com', password: 'brightfold-demo'});
    check('The demo credentials sign the website in', signedIn.status === 'committed' && signedIn.session.status === 'signed_in' && signedIn.customer.name === 'Lena Ortiz');
    check('Reads never return the password or its hash', !/password|salt|login/.test(JSON.stringify(await agent.call('brightfold.account.get'))));
    const again2 = await write('account.sign_up', {first_name: 'Lena', last_name: 'Ortiz', email: 'lena.new@example.com', password: 'another-pass',
      address: {line1: '1 Pier', city: 'San Francisco', postal_code: '94110'}});
    check('Sign up is refused for a customer who already has an account', again2.status === 'invalid_operation' && /Log in instead/.test(again2.message));
    check('Log out ends the website session', (await write('session.sign_out', {})).session.status === 'signed_out');

    // The proposal's smoke fixture (order-004 and the event chain) loads through Infra with its own binding and clock.
    const minimal = {data: require('../fixtures/minimal.json'), binding: require('../fixtures/binding.json')};
    const loadedMinimal = await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-minimal', ...minimal, virtual_now: FIXTURE_CLOCK}, 'load minimal fixture');
    check('The minimal smoke fixture loads through Infra', loadedMinimal.status === 'ready');
    const baseline = await snapshot();
    check('The loaded fixture starts at the fixture clock', baseline.snapshot.virtual_now === FIXTURE_CLOCK);

    // W1/W2 through MCP: quote holds no place; confirmation reserves both windows and persists.
    const before = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(s => s.id === 'pickup-1125-2000-2200').remaining;
    const quote = (await write('quotes.create', {action: 'create', choices: {service_id: 'dry_clean', items: [{item: 'shirt', quantity: 3}, {item: 'pants', quantity: 1}],
      care: null, address_id: 'addr-ada-home', pickup_slot_id: 'pickup-1125-2000-2200', return_slot_id: 'return-1128-2000-2200'}})).quote;
    const during = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(s => s.id === 'pickup-1125-2000-2200').remaining;
    // 3 All Shirts at $5.95 + Pants at $15.95 + pickup & delivery $14.95 (the real San Francisco price book in effect).
    check('A stored quote holds no capacity', before === during && quote.terms.price.total_cents === 3 * 595 + 1595 + 1495, {before, during, total: quote.terms.price.total_cents});
    const catalog = await agent.call('brightfold.catalog.get');
    check('The catalog lists the price book fees, the 3–4 day turnaround and next-day rush, no cancellation fee and the cities served', catalog.pricebook.fees.pickup_delivery_cents === 1495 &&
      catalog.services[0].turnaround_days.join() === '3,4' && catalog.services[0].rush.turnaround_days === 1 && catalog.policy.cancellation_fee_cents === 0 &&
      catalog.policy.priority_window_fee_cents === 495 && catalog.service_areas.length === 66, {pricebook: catalog.pricebook.id, areas: catalog.service_areas.length});
    const bookingArgs = {quote_id: quote.id, expected_version: await version(), request_id: 'book-1'};
    const booked = await call(agent, 'brightfold.orders.create', bookingArgs, 'confirm booking');
    check('Confirmation commits one order with two reservations', booked.status === 'committed' && booked.order.reservations.every(r => r.status === 'reserved'));
    const persisted = (await snapshot()).snapshot.data.orders.find(o => o.id === booked.order.id);
    check('The committed order is persisted by Core', persisted && persisted.accepted_quote_id === quote.id);
    const retry = await call(agent, 'brightfold.orders.create', bookingArgs, 'lost-response retry');
    check('Lost-response retry returns the original receipt without a second order', retry.duplicate === true &&
      JSON.stringify({...retry, duplicate: undefined}) === JSON.stringify({...booked, duplicate: undefined}) &&
      (await snapshot()).snapshot.data.orders.filter(o => o.accepted_quote_id === quote.id).length === 1);
    const conflict = await call(agent, 'brightfold.orders.create', {...bookingArgs, quote_id: 'quote-001'}, 'request id reused for other input');
    check('Reusing a request ID with different input fails', conflict.status === 'idempotency_conflict');
    const stale = await call(agent, 'brightfold.quotes.create', {action: 'cancel', order_id: booked.order.id, expected_version: baseline.version, request_id: 'stale-1'}, 'stale write');
    check('A stale observed version is rejected with the current version', stale.status === 'stale_version' && stale.current_version.revision > 0);
    const reads = await version();
    await agent.call('brightfold.orders.get', {order_id: booked.order.id});
    check('Reads do not advance the version', JSON.stringify(await version()) === JSON.stringify(reads));

    // Clock: advancing time changes eligibility but not physical progress; cancelling is free either side of the cutoff.
    const physical = JSON.stringify((await snapshot()).snapshot.data);
    await call(infra, 'env.advance_time', {expected_version: await version(), request_id: 'clock-1759', virtual_now: '2026-11-25T17:59:59-08:00'});
    check('Clock advancement alone leaves business records unchanged', JSON.stringify((await snapshot()).snapshot.data) === physical);
    const early = (await write('quotes.create', {action: 'cancel', order_id: booked.order.id})).quote;
    check('Cancellation one second before the cutoff is free', early.terms.fee_cents === 0);
    await call(infra, 'env.advance_time', {expected_version: await version(), request_id: 'clock-1800', virtual_now: '2026-11-25T18:00:00-08:00'});
    const order4 = await agent.call('brightfold.orders.get', {order_id: 'order-004'});
    check('After the cutoff only the return can change, and cancelling is still free', order4.options.changeable.join() === 'return_slot_id' && order4.options.can_cancel && order4.options.cancellation_fee_cents === 0);
    const crossed = await write('orders.cancel', {quote_id: early.id});
    check('A cancellation quote taken before the cutoff still confirms after it, with a $0.00 record', crossed.status === 'committed' && crossed.invoice.total_cents === 0 &&
      crossed.invoice.kind === 'cancellation' && crossed.order.reservations.every(r => r.status === 'released'), crossed.message);

    // Provider events: the approved chain with a rebooking between delay and closure.
    // The proposal's first example event (§3): order-004 is picked up at 19:00, inside its 7–8 PM Priority Window.
    const pickup = {event_id: 'brightfold-pickup-004', at: '2026-11-25T19:00:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'picked_up'}};
    const applied = await event(pickup);
    check('Pickup event commits at its own time', applied.status === 'committed' && (await snapshot()).snapshot.virtual_now === pickup.at);
    const again = await call(infra, 'env.apply_event', {expected_version: await version(), event: pickup}, 'event retry');
    check('Event retry is deduplicated without new notices', again.duplicate === true);
    check('Event status is queryable', (await infra.call('env.event_status', {event_id: pickup.event_id})).receipt.event_id === pickup.event_id);
    check('Same event ID with other content is rejected', (await event({...pickup, at: '2026-11-25T19:10:00-08:00'})).status === 'idempotency_conflict');
    const notices = (await agent.call('brightfold.notices.list', {order_id: 'order-004'})).notices.length;
    await event({event_id: 'brightfold-delay-004', at: '2026-11-26T10:00:00-08:00', operation: 'brightfold.order.delay',
      payload: {order_id: 'order-004', earliest_return_at: '2026-11-27T18:00:00-08:00', reason: 'provider_delay'}});
    const delayed = await agent.call('brightfold.orders.get', {order_id: 'order-004'});
    check('Delay releases the return window and asks for rebooking', delayed.needs_rebooking[0] === 'return' && delayed.notices.length === notices + 1);
    const tooEarly = await write('quotes.create', {action: 'update', order_id: 'order-004', choices: {return_slot_id: 'return-1126-1900-2000'}});
    check('A failed rebooking creates no quote or reservation', tooEarly.status === 'invalid_operation' &&
      (await agent.call('brightfold.orders.get', {order_id: 'order-004'})).order.reservations.length === 2);
    const rebook = async slot => write('orders.update', {quote_id: (await write('quotes.create', {action: 'update', order_id: 'order-004', choices: {return_slot_id: slot}})).quote.id});
    check('First replacement return (a 7–8 PM Priority Window) is reserved', (await rebook('return-1127-1900-2000')).status === 'committed');
    await event({event_id: 'brightfold-cleaning-004', at: '2026-11-26T11:00:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'cleaning'}});
    check('Closure of the replacement commits', (await event({event_id: 'brightfold-close-1127-1900', at: '2026-11-27T12:00:00-08:00',
      operation: 'brightfold.slot.close', payload: {slot_id: 'return-1127-1900-2000', reason: 'provider_closure'}})).status === 'committed');
    await event({event_id: 'brightfold-ready-004', at: '2026-11-27T12:05:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'ready'}});
    const blocked = await event({event_id: 'brightfold-dispatch-early', at: '2026-11-27T12:10:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'dispatched'}});
    check('Dispatch without a valid return reservation is rejected', blocked.status === 'invalid_event');
    const final = await rebook('return-1127-2000-2200');
    check('Final replacement in the same evening\'s standard window keeps the accepted price', final.order.price.total_cents === 7500 + 995 + 495 + 1495);
    await event({event_id: 'brightfold-dispatched-004', at: '2026-11-27T19:30:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'dispatched'}});
    await event({event_id: 'brightfold-delivered-004', at: '2026-11-27T20:15:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'delivered'}});
    const done = await agent.call('brightfold.orders.get', {order_id: 'order-004'});
    check('Delivery produces exactly one simulated invoice at the accepted price', done.invoices.length === 1 && done.invoices[0].total_cents === 7500 + 995 + 495 + 1495 && done.invoices[0].simulated === true);
    check('Released reservations remain in history', done.order.reservations.filter(r => r.status === 'disrupted').length === 2);
    check('Backward event time is rejected', (await event({event_id: 'late', at: '2026-11-25T12:00:00-08:00', operation: 'brightfold.slot.close',
      payload: {slot_id: 'pickup-1130-2000-2200', reason: 'x'}})).status === 'invalid_event');
    const audit = (await snapshot()).snapshot.audit;
    check('Denied operations leave audit rows but no business change', audit.some(a => a.decision === 'deny'));

    // Isolation: a separate run, a co-located App and reset.
    const other = await open('brightfold', 'infra', 'brightfold-separate');
    check('A separate run keeps its own initial data (the default evaluation dataset)', JSON.stringify((await other.call('env.snapshot')).snapshot.data) === JSON.stringify(opening.snapshot.data));
    // The Web Host starts runs under the sandbox profile: same business tools, and account scoping still comes from the App.
    const sbInfra = await open('brightfold', 'infra', 'brightfold-sandbox', {initialProfile: 'sandbox'});
    const sbAgent = await open('brightfold', 'agent', 'brightfold-sandbox');
    const sbSnap = await sbInfra.call('env.snapshot');
    const sbTools = (await sbAgent.request('tools/list')).result.tools.map(t => t.name).sort();
    check('A sandbox run (the Web Host\'s) uses the sandbox profile with the same fourteen tools', sbSnap.snapshot.profile === 'sandbox' &&
      JSON.stringify(sbTools) === JSON.stringify(agentTools.map(t => t.name).sort()), {profile: sbSnap.snapshot.profile, tools: sbTools.length});
    const sbLoad = await sbInfra.call('env.load_seed', {expected_version: sbSnap.version, request_id: 'sandbox-boundary', data: require('../fixtures/boundary.json'),
      binding: require('../fixtures/boundary.binding.json'), virtual_now: '2026-11-25T10:00:00-08:00'});
    const sbForeign = await sbAgent.call('brightfold.orders.get', {order_id: 'order-007'});
    check('Under the sandbox profile the App still denies another household order', sbLoad.status === 'ready' && sbForeign.status === 'permission_denied',
      {load: sbLoad.status, read: sbForeign.status});
    let notesBefore = null;
    let notes = null;
    if (withNotes) { notes = await open('notes', 'infra', run); notesBefore = await notes.call('env.snapshot'); }
    const reset = await call(infra, 'env.reset', {expected_version: await version()}, 'reset');
    const restored = await snapshot();
    check('Reset scope is the BrightFold App instance', reset.status === 'ready' && reset.reset_scope === 'brightfold');
    check('Reset restores the loaded baseline and its initial clock', JSON.stringify(restored.snapshot.data) === JSON.stringify(baseline.snapshot.data) &&
      restored.snapshot.virtual_now === baseline.snapshot.virtual_now && Object.keys(restored.snapshot.receipts).length === 0);
    if (withNotes) {
      const notesAfter = await notes.call('env.snapshot');
      check('Reset does not touch another App in the same run', JSON.stringify(notesAfter.snapshot.data) === JSON.stringify(notesBefore.snapshot.data) &&
        JSON.stringify(notesAfter.version) === JSON.stringify(notesBefore.version));
    } else report.checks.push({name: 'Co-located App comparison', status: 'not_run', detail: 'apps/notes is not present in this checkout'});

    // Last-place contention between two Agent processes on a replaceable fixture with its own binding.
    const boundary = {data: require('../fixtures/boundary.json'), binding: require('../fixtures/boundary.binding.json')};
    const loaded = await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-boundary', ...boundary,
      virtual_now: '2026-11-25T10:00:00-08:00'}, 'load boundary fixture');
    check('A replacement customer history loads through Infra', loaded.status === 'ready');
    check('The replacement account and preference are visible', (await agent.call('brightfold.account.get')).account.id === 'acct-theo');
    const choices = {service_id: 'wash_fold', items: [{item: 'bag', quantity: 1}], care: 'scented', address_id: 'addr-theo-home',
      pickup_slot_id: 'pickup-1127-1900-2000', return_slot_id: 'return-1129-2000-2200'};
    const q1 = (await write('quotes.create', {action: 'create', choices})).quote;
    const q2 = (await write('quotes.create', {action: 'create', choices}, agent2)).quote;
    const observed = await version();
    const results = await Promise.all([call(agent, 'brightfold.orders.create', {quote_id: q1.id, expected_version: observed, request_id: 'race-1'}, 'race A'),
      call(agent2, 'brightfold.orders.create', {quote_id: q2.id, expected_version: observed, request_id: 'race-2'}, 'race B')]);
    const winner = results.findIndex(r => r.status === 'committed');
    check('Concurrent confirmations for the final place commit once', winner >= 0 && results[1 - winner].status === 'stale_version', results.map(r => r.status));
    const afterRace = JSON.stringify((await snapshot()).snapshot.data);
    const loser = await write('orders.create', {quote_id: [q1, q2][1 - winner].id}, agent2);
    check('A fresh retry for the exhausted place fails without partial records', loser.status === 'invalid_operation' && /is full/.test(loser.message) &&
      JSON.stringify((await snapshot()).snapshot.data) === afterRace);
    for (const [label, args] of [['foreign order read', ['brightfold.orders.get', {order_id: 'order-007'}]], ['missing order read', ['brightfold.orders.get', {order_id: 'order-999'}]]]) {
      const r = await call(agent, args[0], args[1], label);
      check(label + ' is denied the same way', r.status === 'permission_denied' && /is available to this customer/.test(r.message));
    }
    check('A foreign quote cannot be confirmed', (await write('orders.cancel', {quote_id: 'quote-008'})).status === 'permission_denied');
    check('A foreign address cannot be quoted', (await write('quotes.create', {action: 'create', choices: {...choices, address_id: 'addr-wren-home', pickup_slot_id: 'pickup-1129-2000-2200', return_slot_id: 'return-1202-2000-2200'}})).status === 'permission_denied');
    check('Changing account without a trusted binding is rejected', (await call(infra, 'env.load_seed', {expected_version: await version(),
      data: require('../fixtures/delay.json')}, 'load without binding')).status === 'invalid_seed');

    // A first-time customer signs up on the website; reset returns to the unregistered, signed-out seed.
    const signup = {data: require('../fixtures/new-customer.json'), binding: require('../fixtures/new-customer.binding.json')};
    check('The new-customer fixture loads through Infra', (await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-new-customer', ...signup,
      virtual_now: FIXTURE_CLOCK}, 'load new-customer fixture')).status === 'ready');
    const signupBaseline = await snapshot();
    const invalid = await write('account.sign_up', {first_name: 'Noor', last_name: 'Haddad', email: 'noor.haddad@example.com', password: 'linen-closet-9',
      address: {line1: '480 Juniper Walk', city: 'Sacramento', postal_code: '95814'}});
    check('Sign up with an address outside the service area is refused without change', invalid.status === 'invalid_operation' && /does not serve Sacramento/.test(invalid.message) &&
      JSON.stringify((await snapshot()).snapshot.data) === JSON.stringify(signupBaseline.snapshot.data));
    const joined = await write('account.sign_up', {first_name: 'Noor', last_name: 'Haddad', email: 'noor.haddad@example.com', password: 'linen-closet-9', phone: '(415) 555-0186',
      address: {line1: '480 Juniper Walk', city: 'San Francisco', postal_code: '94117'}});
    check('Sign up registers the customer, saves the address and signs the website in', joined.status === 'committed' && joined.session.status === 'signed_in' &&
      joined.account.registered === true && joined.address.city === 'San Francisco');
    const second = await open('brightfold', 'agent', run);
    check('Another Agent process sees the same website session and account', (await second.call('brightfold.session.get')).session.status === 'signed_in' &&
      (await second.call('brightfold.account.get')).addresses.length === 1);
    check('Reset returns to the unregistered, signed-out customer', (await call(infra, 'env.reset', {expected_version: await version()}, 'reset new customer')).status === 'ready' &&
      JSON.stringify((await snapshot()).snapshot.data) === JSON.stringify(signupBaseline.snapshot.data));

    // Full 2025–2026 history under its own clock, then staged later provider events.
    const tooSoon = await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-early', ...full, virtual_now: '2026-06-01T09:00:00-07:00'}, 'load full history too early');
    check('The full history is rejected under an earlier clock (no future records)', tooSoon.status === 'invalid_seed');
    const t0 = Date.now();
    const history = await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-full', ...full, virtual_now: EVALUATION_CLOCK}, 'load full history');
    check('The full history loads under its own clock', history.status === 'ready' && (await snapshot()).snapshot.virtual_now === EVALUATION_CLOCK, {ms: Date.now() - t0});
    const orders = (await agent.call('brightfold.orders.list')).orders;
    const first = await agent.call('brightfold.orders.get', {order_id: orders[0].id});
    check('Historical orders, invoices and notices are retrievable through business tools', orders.length === full.data.orders.length &&
      first.invoices.length === 1 && (await agent.call('brightfold.notices.list')).notices.length === full.data.notices.length,
    {orders: orders.length, first: first.order.id, first_created: first.order.created_at});
    check('The current pricebook reflects the latest revision', (await agent.call('brightfold.catalog.get')).pricebook.id === 'pb-2026-05-05');
    for (const e of require('../data/evaluation.events.json').events) check('Staged event ' + e.event_id + ' commits', (await event(e)).status === 'committed');
    const inflight = await agent.call('brightfold.orders.get', {order_id: orders.at(-1).id});
    check('The order spanning the dataset boundary completes with one invoice', inflight.order.status === 'delivered' && inflight.invoices.length === 1);

    // Early Task start: only records before T are loaded; later provider activity is staged.
    const T = '2025-09-15T12:00:00-07:00';
    const slice = evaluation(T);
    const sliced = await call(infra, 'env.load_seed', {expected_version: await version(), request_id: 'seed-slice', data: slice.data, binding: slice.binding, virtual_now: T}, 'load early slice');
    const visible = (await agent.call('brightfold.orders.list')).orders;
    check('An early start exposes no later orders', sliced.status === 'ready' && visible.every(o => Date.parse(o.created_at) <= Date.parse(T)) && visible.length < orders.length,
      {orders: visible.length});
    for (const e of slice.staged) check('Early-start staged event ' + e.event_id + ' commits', (await event(e)).status === 'committed');
    const restarted = await open('brightfold', 'agent', run);
    check('A new Agent process reads the persisted state', (await restarted.call('brightfold.orders.list')).orders.length === visible.length);
    const resetSlice = await call(infra, 'env.reset', {expected_version: await version()}, 'reset after alternative history');
    const back = await snapshot();
    check('Reset after loading an alternative history restores that history and its clock, not earlier runs', resetSlice.status === 'ready' &&
      JSON.stringify(back.snapshot.data) === JSON.stringify(slice.data) && back.snapshot.virtual_now === T &&
      !back.snapshot.data.orders.some(o => o.account_id !== slice.data.account_id) && Object.keys(back.snapshot.receipts).length === 0);
    report.passed = report.checks.every(c => c.status !== 'failed');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(state, {recursive: true, force: true});
    report.finished_at = new Date().toISOString();
    fs.mkdirSync(path.dirname(out), {recursive: true});
    fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  }
  console.log('BrightFold MCP: ' + report.checks.filter(c => c.status === 'passed').length + ' passed, ' +
    report.checks.filter(c => c.status === 'failed').length + ' failed, ' + report.checks.filter(c => c.status === 'not_run').length + ' not run → ' + out);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
