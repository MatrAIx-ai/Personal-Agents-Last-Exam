'use strict';

const crypto = require('node:crypto');
const {isDeepStrictEqual} = require('node:util');
const {instant, iso, moment} = require('./time.cjs');
const {QUOTE_TTL, PICKUP_CUTOFF, rule, find, boundAccount, owned, nextId, remaining, activeReservation, pricebookAt,
  windowStatus, needsRebooking, pickupCutoff, servedCity} = require('./domain.cjs');
const {termsFor, orderOptions} = require('./terms.cjs');
const {record} = require('./notices.cjs');

const POLICY = {quote_valid_minutes: QUOTE_TTL / 60000, pickup_cutoff_hours: PICKUP_CUTOFF / 3600000,
  quote_holds_capacity: false, window_interval: 'start inclusive, end exclusive', cancellation_fee_cents: 0, cancellation_available_until: 'pickup'};

// ---------------------------------------------------------------- website sign-in
// The website's own session, like the original site's Log in and Sign up: one browser session per run, kept in
// the App's state so a reload, another tab and the MCP tools see the same thing, and reset restores the seed's.
// It only gates the website's pages. Which customer a run acts for is decided by the PALE binding, never by
// this session, so the Agent's business tools need no web sign-in. Passwords are demo credentials, stored as
// a salted SHA-256 and never returned by any read.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = value => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const passwordHash = (salt, password) => crypto.createHash('sha256').update(salt + ':' + password).digest('hex');
const masked = email => email.replace(/^(.)[^@]*(@.*)$/, '$1•••$2');

function publicAccount(account) {
  return {id: account.id, name: account.name, email: account.email ?? null, phone: account.phone ?? null, preferred_detergent: account.preferred_detergent,
    registered_at: account.registered_at ?? null, registered: Boolean(account.login)};
}

function sessionView(data, account) {
  const session = data.session || {status: 'signed_out', since: null};
  return {session: {status: session.status, since: session.since}, registered: Boolean(account.login),
    customer: session.status === 'signed_in' ? {name: account.name, email: account.email} : null};
}

function signIn(ctx, data, account, args) {
  const email = clean(args.email).toLowerCase();
  const password = typeof args.password === 'string' ? args.password : '';
  rule(email && password, 'Enter your email and password.');
  rule(account.login && account.email?.toLowerCase() === email && passwordHash(account.login.salt, password) === account.login.password_sha256,
    'That email and password do not match a BrightFold account. Check them and try again, or sign up.');
  data.session = {status: 'signed_in', since: ctx.virtual_now};
  return sessionView(data, account);
}

function signOut(ctx, data, account) {
  if (data.session?.status === 'signed_in') data.session = {status: 'signed_out', since: ctx.virtual_now};
  else data.session = data.session || {status: 'signed_out', since: null};
  return sessionView(data, account);
}

// Sign-up registers the run's customer: it gives the account its name, email, phone and password and saves the
// first pickup address, which must be in a city BrightFold serves. A run whose customer already has an account
// asks them to log in instead (one customer account per run).
function signUp(ctx, data, account, args) {
  rule(!account.login, 'This customer already has a BrightFold account (' + masked(account.email || 'an existing email') + '). Log in instead.');
  const first = clean(args.first_name);
  const last = clean(args.last_name);
  const email = clean(args.email).toLowerCase();
  const password = typeof args.password === 'string' ? args.password : '';
  const phone = clean(args.phone);
  const address = args.address && typeof args.address === 'object' ? args.address : {};
  const line1 = clean(address.line1);
  const city = clean(address.city);
  const zip = clean(address.postal_code);
  rule(first && last, 'Enter your first and last name.');
  rule(EMAIL.test(email), 'Enter a valid email address.');
  rule(!data.accounts.some(a => a.id !== account.id && a.email?.toLowerCase() === email), 'An account with that email already exists. Log in instead.');
  rule(password.length >= 8 && password.length <= 128, 'Choose a password of 8 to 128 characters.');
  rule(!phone || /^[0-9()+.\-\s]{7,20}$/.test(phone), 'Enter a valid phone number, or leave it empty.');
  rule(line1, 'Enter the street address for pickups and deliveries.');
  rule(/^\d{5}$/.test(zip), 'Enter a 5-digit ZIP code.');
  rule(city && servedCity(data, city), 'BrightFold does not serve ' + (city || 'that city') + '. Choose a city in the ' + data.provider.service_area + ' service area.');
  const salt = crypto.createHash('sha256').update(account.id + ':' + ctx.virtual_now).digest('hex').slice(0, 16);
  Object.assign(account, {name: first + ' ' + last, email, phone: phone || null, registered_at: ctx.virtual_now, login: {salt, password_sha256: passwordHash(salt, password)}});
  const saved = {id: nextId(data.addresses, 'addr'), account_id: account.id, label: 'Home', line1, city, postal_code: zip, instructions: clean(address.instructions).slice(0, 500)};
  data.addresses.push(saved);
  data.session = {status: 'signed_in', since: ctx.virtual_now};
  return {...sessionView(data, account), account: publicAccount(account), address: structuredClone(saved)};
}

function summary(data, order) {
  const slot = id => find(data.slots, id);
  const pickup = slot(order.choices.pickup_slot_id);
  const ret = slot(order.choices.return_slot_id);
  return {id: order.id, status: order.status, created_at: order.created_at, revision: order.revision,
    service_id: order.choices.service_id, items: order.price.lines.map(l => ({item: l.item, quantity: l.quantity})),
    total_cents: order.price.total_cents, address_id: order.choices.address_id,
    pickup: {slot_id: pickup.id, type: pickup.type, start: pickup.start, end: pickup.end, reservation: activeReservation(order, 'pickup').status},
    return: {slot_id: ret.id, type: ret.type, start: ret.start, end: ret.end, reservation: activeReservation(order, 'return').status},
    needs_rebooking: needsRebooking(order)};
}

function slotView(data, slot, now) {
  const status = windowStatus(data, slot, now);
  return {...structuredClone(slot), remaining: remaining(data, slot), bookable: status === 'available', availability: status,
    ...(slot.kind === 'pickup' ? {booking_cutoff_at: iso(pickupCutoff(slot))} : {})};
}

function read(ctx, data, account, name, args) {
  const now = instant(ctx.virtual_now);
  const mine = rows => rows.filter(row => row.account_id === account.id);
  switch (name) {
    case 'brightfold.account.get':
      return {account: publicAccount(account), preference: {detergent: account.preferred_detergent,
        status: account.preferred_detergent ? 'saved' : 'unset'}, addresses: mine(data.addresses)};
    case 'brightfold.session.get':
      return sessionView(data, account);
    case 'brightfold.catalog.get': {
      const book = pricebookAt(data, now);
      return {as_of: ctx.virtual_now, provider: data.provider, services: data.services, items: data.items, service_areas: data.service_areas || [], pricebook: book,
        policy: {...POLICY, priority_window_fee_cents: book?.fees.priority_window_cents ?? null}};
    }
    case 'brightfold.slots.list': {
      let slots = data.slots.filter(s => instant(s.end) > now);
      if (args.kind) slots = slots.filter(s => s.kind === args.kind);
      if (args.from) slots = slots.filter(s => instant(s.end) > instant(args.from));
      if (args.to) slots = slots.filter(s => instant(s.start) < instant(args.to));
      slots.sort((a, b) => instant(a.start) - instant(b.start) || a.id.localeCompare(b.id));
      return {as_of: ctx.virtual_now, slots: slots.map(s => slotView(data, s, now))};
    }
    case 'brightfold.orders.list': {
      let orders = mine(data.orders);
      if (args.status) orders = orders.filter(o => o.status === args.status);
      return {as_of: ctx.virtual_now, orders: orders.map(o => summary(data, o))};
    }
    case 'brightfold.orders.get': {
      const order = owned(data.orders, args.order_id, account.id, 'order');
      const ids = new Set(order.reservations.map(r => r.slot_id));
      return {as_of: ctx.virtual_now, order: structuredClone(order), needs_rebooking: needsRebooking(order), options: orderOptions(data, order, now),
        slots: data.slots.filter(s => ids.has(s.id)).map(s => structuredClone(s)),
        quotes: mine(data.quotes).filter(q => q.order_id === order.id || q.consumed_by === order.id),
        invoices: mine(data.invoices).filter(i => i.order_id === order.id),
        notices: mine(data.notices).filter(n => n.order_id === order.id)};
    }
    case 'brightfold.notices.list': {
      let notices = mine(data.notices);
      if (args.order_id) {
        owned(data.orders, args.order_id, account.id, 'order');
        notices = notices.filter(n => n.order_id === args.order_id);
      }
      return {notices};
    }
    default:
      return null;
  }
}

function createQuote(ctx, data, account, args) {
  const now = instant(ctx.virtual_now);
  const request = structuredClone(args.choices || {});
  const terms = termsFor(data, account, now, args.action, args.order_id ?? null, request);
  const quote = {id: nextId(data.quotes, 'quote'), account_id: account.id, created_at: ctx.virtual_now,
    expires_at: iso(now + QUOTE_TTL), action: args.action, order_id: terms.order_id, order_revision: terms.order_revision,
    request, terms, consumed_by: null, consumed_at: null};
  data.quotes.push(quote);
  return {quote: structuredClone(quote)};
}

function changed(before, after) {
  return Object.keys({...before, ...after}).filter(key => !isDeepStrictEqual(before[key], after[key]));
}

function reserve(order, leg, slotId, at, quoteId) {
  const id = order.id + '-r' + (order.reservations.length + 1);
  order.reservations.push({id, leg, slot_id: slotId, status: 'reserved', created_at: at, ended_at: null, end_reason: null, quote_id: quoteId});
  order[leg + '_reservation_id'] = id;
  return id;
}

function release(order, reservation, at, reason) {
  reservation.status = 'released';
  reservation.ended_at = at;
  reservation.end_reason = reason;
}

function issueInvoice(data, order, at, kind, lines, historyId) {
  rule(!data.invoices.some(i => i.order_id === order.id), 'Order ' + order.id + ' already has an invoice.');
  const invoice = {id: nextId(data.invoices, 'invoice'), account_id: order.account_id, order_id: order.id, issued_at: at, kind,
    simulated: true, label: kind === 'service' ? 'Simulated BrightFold invoice. No payment was requested or taken.'
      : 'Simulated BrightFold cancellation record. Nothing was charged.', currency: 'USD',
    lines: structuredClone(lines), total_cents: lines.reduce((sum, l) => sum + l.amount_cents, 0),
    quote_ids: structuredClone(order.quote_ids), history_id: historyId};
  data.invoices.push(invoice);
  return invoice;
}

function confirm(ctx, data, account, action, quoteId) {
  const now = instant(ctx.virtual_now);
  const at = ctx.virtual_now;
  const quote = owned(data.quotes, quoteId, account.id, 'quote');
  rule(quote.action === action, 'Quote ' + quote.id + ' is for "' + quote.action + '", not "' + action + '". Request a new quote for this action.');
  rule(!quote.consumed_by, 'Quote ' + quote.id + ' was already used for ' + quote.consumed_by + '. Request a new quote.');
  rule(now < instant(quote.expires_at), 'Quote ' + quote.id + ' expired at ' + moment(quote.expires_at) + ' (' + quote.expires_at + '). Request a new quote.');
  if (quote.order_id) {
    const target = find(data.orders, quote.order_id);
    rule(target.revision === quote.order_revision, 'Order ' + target.id + ' changed after this quote (revision ' + quote.order_revision +
      ' → ' + target.revision + '). Request a new quote.');
  }
  const current = termsFor(data, account, now, action, quote.order_id, structuredClone(quote.request));
  const differences = changed(quote.terms, current);
  rule(!differences.length, 'The quoted terms changed (' + differences.join(', ') + '). Review a new quote before confirming.');
  let order;
  let invoice = null;
  if (action === 'create') {
    order = {id: nextId(data.orders, 'order'), account_id: account.id, created_at: at, status: 'scheduled', revision: 0,
      accepted_quote_id: quote.id, quote_ids: [quote.id], choices: structuredClone(current.choices), price: structuredClone(current.price),
      provider_earliest_return_at: null,
      pickup_reservation_id: null, return_reservation_id: null, reservations: [], history: []};
    data.orders.push(order);
    const reserved = [reserve(order, 'pickup', current.choices.pickup_slot_id, at, quote.id),
      reserve(order, 'return', current.choices.return_slot_id, at, quote.id)];
    record(data, order, at, 'booked', {quote_id: quote.id, total_cents: order.price.total_cents, reserved});
  } else {
    order = find(data.orders, quote.order_id);
    order.quote_ids.push(quote.id);
    if (action === 'cancel') {
      const released = [];
      for (const r of order.reservations) if (r.status === 'reserved') { release(order, r, at, 'cancelled'); released.push(r.id); }
      order.status = 'cancelled';
      const historyId = order.id + '-h' + (order.history.length + 1);
      // No cancellation charge: the record shows the cancellation at $0.00.
      invoice = issueInvoice(data, order, at, 'cancellation', [{item: 'cancellation', label: 'Cancellation, no charge', quantity: 1, unit_cents: 0, amount_cents: 0}], historyId);
      record(data, order, at, 'cancelled', {quote_id: quote.id, fee_cents: 0, released, invoice_id: invoice.id});
    } else {
      const released = [];
      const reserved = [];
      for (const leg of ['pickup', 'return']) {
        const slotId = current.choices[leg + '_slot_id'];
        if (slotId === order.choices[leg + '_slot_id']) continue;
        const old = activeReservation(order, leg);
        if (old.status === 'reserved') { release(order, old, at, 'customer_change'); released.push(old.id); }
        reserved.push(reserve(order, leg, slotId, at, quote.id));
      }
      const previous = order.price.total_cents;
      order.choices = structuredClone(current.choices);
      order.price = structuredClone(current.price);
      record(data, order, at, 'amended', {quote_id: quote.id, changes: current.changes, price_basis: current.price_basis,
        previous_total_cents: previous, total_cents: order.price.total_cents, released, reserved});
    }
  }
  quote.consumed_by = order.id;
  quote.consumed_at = at;
  return {order: structuredClone(order), quote: structuredClone(quote), ...(invoice ? {invoice: structuredClone(invoice)} : {})};
}

function handleTool(ctx, data, name, args = {}) {
  const account = boundAccount(ctx, data);
  const result = read(ctx, data, account, name, args);
  if (result) return {data, result};
  switch (name) {
    case 'brightfold.quotes.create': return {data, result: createQuote(ctx, data, account, args)};
    case 'brightfold.orders.create': return {data, result: confirm(ctx, data, account, 'create', args.quote_id)};
    case 'brightfold.orders.update': return {data, result: confirm(ctx, data, account, 'update', args.quote_id)};
    case 'brightfold.orders.cancel': return {data, result: confirm(ctx, data, account, 'cancel', args.quote_id)};
    case 'brightfold.session.sign_in': return {data, result: signIn(ctx, data, account, args)};
    case 'brightfold.session.sign_out': return {data, result: signOut(ctx, data, account)};
    case 'brightfold.account.sign_up': return {data, result: signUp(ctx, data, account, args)};
    default: rule(false, 'Unavailable operation.', 'permission_denied');
  }
  return null;
}

module.exports = {handleTool, issueInvoice, summary, passwordHash};
