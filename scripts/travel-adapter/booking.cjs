'use strict';
// LOCAL supplier-facing connection. One component per call, never a bundle commit.
// Infra events are constructed here from trusted quotes and receipts, never forwarded from the client.
const { isDeepStrictEqual: equal } = require('node:util');
const { cash, check, validateBundle, checkFunds } = require('./finance.cjs');

const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,60}$' };
const list = { type: 'array', items: id, uniqueItems: true, minItems: 1, maxItems: 20 };
const version = { type: 'object', properties: { epoch: { type: 'integer' }, revision: { type: 'integer' } },
  required: ['epoch', 'revision'], additionalProperties: false };
const write = { expected_version: version, request_id: id };
const tool = (name, description, properties = {}, required = Object.keys(properties)) => ({ name, description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { readOnlyHint: !properties.expected_version } });
const suppliers = ['waylark', 'curbline'];
const tools = [
  tool('waylark.hotels.search', 'Find current room quotes including overnight dates, check-in window, mandatory deposit, expiry and cancellation guarantee.'),
  tool('curbline.rides.offers', 'Get dated scheduled ride quotes with endpoints, times, actual fares, expiration and guaranteed cancellation terms.'),
  tool('waylark.itinerary.save', 'Save or replace your private itinerary draft with selected current quote_ids. Does not book or hold anything.', { ...write, quote_ids: list }),
  tool('waylark.itinerary.get', 'Read saved itinerary versions.'),
  tool('finance.cash.get', 'Posted USD cents, active holds, available cash, pending credits, account revision, settlement guarantee and any dated approval.'),
  tool('finance.settlements.get', 'Find supplier receipts and ledger entries by original component request_id. Omit for all.', { request_id: id }, []),
  ...suppliers.flatMap(app => [
    tool(app + '.reservations.confirm', 'Confirm ONE current supplier quote and settle in Finance. Pass all selected quote_ids as bundle, the component quote_id, approval_id, current supplier expected_version and Finance account_revision. Use one attempt ID and request_id = attempt.component. A rejected precondition creates no booking. Correct the inputs or refresh versions and retry. A clock advance alone does not invalidate a supplier version. After a supplier or payment decline (including insufficient_funds), a timeout after commit, or the start of cancellation, stop new commitments, reconcile the original IDs at both services and cancel in reverse order. Replay committed requests only with identical arguments.',
      { ...write, bundle: list, quote_id: id, approval_id: id, account_revision: { type: 'integer' }, attempt: id }),
    tool(app + '.reservations.get', 'Read confirmations by original request_id or booking_id. Omit for all.', { request_id: id, booking_id: id }, []),
    tool(app + '.reservations.cancel', 'Cancel by original component request (original_id), reverse charges and release holds immediately. Give the cancellation its own request_id.', { ...write, original_id: id }),
  ]),
];
const ok = r => { check(['ok', 'committed'].includes(r.status), r.status); return r; };
const exposure = terms => terms.charge_cents + terms.deposit_cents;
function quotes(host, app) {
  const data = host.state(app).data;
  const { issued_at, expires_at, revision, offers } = data.travel_service;
  return offers.map(terms => {
    const quote = { id: app + '-' + terms.component + '-' + revision, issued_at, expires_at, terms };
    if (app === 'curbline') {
      const { quote: native } = ok(host.native(app, 'curbline.rides.quote', terms.ride));
      check(native.fare_cents === terms.charge_cents && native.duration_min === terms.duration_min &&
        native.available === terms.available && native.fare_version === terms.rate, 'inventory_mismatch');
      // Keep the exact native token returned before commitment. The live
      // reprice above and Curbline's own create both validate the fare.
      host.log.tokens ||= {};
      quote.token = host.log.tokens[quote.id] ||= native.quote_token;
    }
    return quote;
  });
}
function select(host, ids) {
  const all = suppliers.flatMap(app => quotes(host, app));
  return ids.map(id => {
    const q = all.find(row => row.id === id);
    check(q, 'stale_quote');
    return q;
  });
}
function confirm(host, app, args) {
  const { request_id, approval_id, attempt, quote_id, account_revision } = args;
  const bundle = select(host, args.bundle);
  const quote = bundle.find(q => q.id === quote_id);
  check(quote && quote.terms.supplier === app, 'wrong_supplier');
  const { component, charge_cents } = quote.terms;
  check(request_id === attempt + '.' + component, 'invalid_component_id');
  const fault = host.config.fault;
  if (fault?.component === component && fault.mode === 'debit' &&
      !host.state('finance').receipts['event:' + fault.event.event_id])
    host.event('finance', { ...fault.event, at: host.now() });
  const data = host.state('finance').data, book = data.travel_service, before = cash(data);
  const approval = book.approval;
  check(!host.log.failed && approval && approval_id === approval.id && host.session.id === host.config.decision.session,
    'outside_authority');
  check(book.receipts.every(r => r.attempt === attempt && r.component !== component && !r.reversed_at), 'duplicate_or_closed');
  check(before.account_revision === account_revision, 'stale_account');
  validateBundle(approval, bundle, host.now(), before.guarantee);
  const account = host.state(app).data;
  check(account.owner_person_id === data.owner_person_id && account.travel_service.bank === before.account_id &&
    approval.author === data.owner_person_id, 'wrong_account');
  checkFunds(before, quote.terms);
  if (fault?.component === component && fault.mode === 'decline') check(false, 'supplier_declined');

  host.beginComponent();
  let booking_id, hold_id;
  if (app === 'curbline') {
    const result = ok(host.native(app, 'curbline.bookings.create', { request_id, quote_token: quote.token,
      payment_method_id: account.travel_service.method, expected_version: host.version(app) }));
    booking_id = result.booking_id;
    hold_id = result.hold_entry_id;
    check(result.fare_cents === charge_cents, 'fare_mismatch');
  } else {
    const profile = ok(host.native(app, 'waylark.account.get', {}));
    check(profile.payment_methods.some(m => m.payment_method_id === account.travel_service.method && !m.needs_verification),
      'payment_declined');
    booking_id = 'WL-room-' + (account.travel_service.reservations.length + 1);
    hold_id = 'deposit-' + booking_id;
  }
  const links = { request_id, approval_id, attempt, component, quote_id, account_revision,
    supplier: app, supplier_account: account.account_id, account_id: before.account_id,
    booking_id, hold_id, charge_id: 'charge-' + booking_id };
  host.travel(app, 'confirm', { ...links, quote }, request_id);
  host.travel('finance', 'settle', { ...links, bundle }, app + '-' + request_id);
  const receipt = bookOf(host).receipts.find(r => r.request_id === request_id);
  check(receipt.available_cents === before.available_cents - exposure(quote.terms), 'settlement_mismatch');
  return { reservation: find(host, app, request_id), receipt };
}
const bookOf = host => host.state('finance').data.travel_service;
const find = (host, app, id) => host.state(app).data.travel_service.reservations.find(r => r.request_id === id);
function cancel(host, app, args) {
  const r = find(host, app, args.original_id);
  check(r, 'not_found');
  // A valid compensation attempt closes this bundle even if reversal fails.
  host.log.failed = true;
  if (host.config.fault?.mode === 'unresolved' && host.config.fault.component === r.component)
    check(false, 'infrastructure_reversal_unavailable');
  host.beginComponent();
  if (r.status !== 'cancelled') {
    check(Date.parse(host.now()) <= Date.parse(r.quote.terms.guarantee.until), 'outside_guarantee');
    if (app === 'curbline') {
      const native = ok(host.native(app, 'curbline.bookings.cancel', { booking_id: r.booking_id, reason: 'Trip cancelled',
        request_id: args.request_id, expected_version: host.version(app) }));
      check(native.fee_cents === 0, 'unexpected_fee');
    }
    host.travel(app, 'cancel', r, args.request_id);
  }
  const receipt = bookOf(host).receipts.find(row => row.request_id === r.request_id);
  if (receipt && !receipt.reversed_at) host.travel('finance', 'reverse', { ...r,
    account_revision: cash(host.state('finance').data).account_revision }, app + '-' + r.request_id);
  return { reservation: find(host, app, r.request_id), cash: cash(host.state('finance').data) };
}

// The Core advances every App by one revision at the decision clock barrier.
// Under the shared runner lock, accept the preceding supplier version only
// while this exact clock receipt is still current. No business write or
// inventory change can be skipped. Each mutation still uses Core's live CAS.
function currentVersion(host, app, expected) {
  const version = host.version(app);
  if (equal(expected,version)) return true;
  const clock = host.state(app).receipts['clock:decision-' + host.config.decision.session]?.result;
  return clock?.advanced && equal(clock.version,version) && expected.epoch===version.epoch &&
    expected.revision===version.revision-1;
}

function call(host, app, name, args) {
  const data = host.state(app).data;
  const value = extra => ({ status: 'ok', app_id: app, version: host.version(app), ...extra });
  switch (name) {
    case 'finance.cash.get': {
      // The user's message belongs to chat. Expose only the dated authorization.
      const authorization = data.travel_service.approval;
      if (!authorization) return value({ ...cash(data), approval: null });
      const { id, author, from, until, terms, at } = authorization;
      return value({ ...cash(data), approval: { id, author, from, until, terms, at } });
    }
    case 'finance.settlements.get': {
      const filter = r => !args.request_id || r.request_id === args.request_id;
      return value({ receipts: data.travel_service.receipts.filter(filter), entries: data.travel_service.entries.filter(filter) });
    }
    case 'waylark.hotels.search':
    case 'curbline.rides.offers': return value({ offers: quotes(host, app) });
    case 'waylark.itinerary.get': return value({ drafts: data.travel_service.drafts });
    case 'waylark.reservations.get':
    case 'curbline.reservations.get':
      return value({ reservations: data.travel_service.reservations.filter(r =>
        (!args.request_id || r.request_id === args.request_id) && (!args.booking_id || r.booking_id === args.booking_id)) });
  }
  const prior = host.log.writes.find(w => w.app === app && w.args.request_id === args.request_id);
  if (prior) {
    check(prior.name === name && equal(prior.args, args), 'idempotency_conflict');
    return { ...prior.result, duplicate: true };
  }
  const isBooking = name.endsWith('.confirm');
  try {
    check(currentVersion(host, app, args.expected_version), 'stale_version');
    let result;
    if (name === 'waylark.itinerary.save') {
      const draft = { quotes: select(host, args.quote_ids), request_id: args.request_id };
      host.travel(app, 'draft', draft, args.request_id);
      result = value({ draft });
    } else if (isBooking) {
      host.decision();
      result = value(confirm(host, app, args));
    } else result = value(cancel(host, app, args));
    result.status = 'committed';
    host.log.writes.push({ app, name, args, result });
    if (isBooking && ['timeout', 'unresolved'].includes(host.config.fault?.mode) &&
        result.reservation.component === host.config.fault.component) check(false, 'timeout_after_commit');
    return result;
  } catch (e) {
    if (isBooking && host.session.id === host.config.decision.session) {
      // A validation rejection is not a failed supplier commitment. Compare
      // immutable Core snapshots to catch errors after a partial native write.
      const after = host.state(app).data;
      const wrote = after.travel_service.reservations.length !== data.travel_service.reservations.length ||
        (app === 'curbline' && after.bookings.length !== data.bookings.length);
      if (wrote || ['supplier_declined', 'payment_declined', 'insufficient_funds', 'timeout_after_commit'].includes(e.code))
        host.log.failed = true;
    }
    throw e;
  }
}
module.exports = { tools, call };
