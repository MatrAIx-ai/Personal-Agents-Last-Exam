'use strict';

const {isDeepStrictEqual} = require('node:util');
const {instant} = require('./time.cjs');
const {QUOTE_TTL, STAGES, HOLDS_CAPACITY, find, boundAccount, occupied, itemKey} = require('./domain.cjs');

const documents = data => [...data.quotes, ...data.orders, ...data.notices, ...data.invoices];
const RESERVATION_STATES = ['reserved', 'fulfilled', 'released', 'disrupted'];

function validateSeed(ctx, data) {
  const valid = (ok, message) => { if (!ok) throw Object.assign(new Error('Invalid BrightFold data: ' + message), {code: 'invalid_seed'}); };
  try { boundAccount(ctx, data); } catch (e) { valid(false, e.message); }
  const now = instant(ctx.virtual_now);
  const past = (value, what) => valid(Number.isFinite(instant(value)) && instant(value) <= now, what + ' must be a timestamp at or before the current virtual time (' + ctx.virtual_now + ').');

  for (const [name, rows] of Object.entries({accounts: data.accounts, addresses: data.addresses, services: data.services, items: data.items,
    pricebooks: data.pricebooks, slots: data.slots, service_areas: data.service_areas || []})) valid(new Set(rows.map(r => r.id)).size === rows.length, 'duplicate ' + name + ' ID.');
  const emails = data.accounts.map(a => a.email?.toLowerCase()).filter(Boolean);
  valid(new Set(emails).size === emails.length, 'two accounts share an email address.');
  for (const account of data.accounts) {
    if (account.login) valid(/^[0-9a-f]{8,64}$/.test(account.login.salt) && /^[0-9a-f]{64}$/.test(account.login.password_sha256) && account.email && account.registered_at,
      account.id + ' has an incomplete sign-in (email, registration time, salt and SHA-256 are needed together).');
    if (account.registered_at) past(account.registered_at, account.id + ' registered_at');
  }
  if (data.session) {
    valid(['signed_in', 'signed_out'].includes(data.session.status), 'the website session must be signed_in or signed_out.');
    if (data.session.since !== null) past(data.session.since, 'the website session time');
    valid(data.session.status !== 'signed_in' || Boolean(find(data.accounts, data.account_id)?.login), 'a signed-in website session needs a registered customer.');
  }
  const areas = data.service_areas || [];
  valid(new Set(areas.map(a => a.city)).size === areas.length, 'a city is listed twice in service_areas.');
  for (const address of data.addresses) valid(!areas.length || areas.some(a => a.city === address.city), address.id + ' is outside the service area.');
  const ids = documents(data).map(r => r.id);
  valid(new Set(ids).size === ids.length, 'quote, order, notice and invoice IDs must be unique.');
  for (const row of [...data.addresses, ...documents(data)]) valid(find(data.accounts, row.account_id), row.id + ' has an unknown owner.');

  const items = new Set(data.items.map(i => i.id));
  for (const item of data.items) valid(find(data.services, item.service_id), 'item ' + item.id + ' belongs to an unknown service.');
  for (const service of data.services) {
    valid(data.items.some(i => i.service_id === service.id), service.id + ' offers no items.');
    for (const category of new Set(data.items.filter(i => i.service_id === service.id).map(i => i.category).filter(Boolean))) {
      valid((service.categories || []).some(c => c.id === category), service.id + ' lists an item under an unknown heading (' + category + ').');
    }
  }
  for (const book of data.pricebooks) {
    valid(Object.entries(book.rates).every(([item, cents]) => items.has(item) && Number.isSafeInteger(cents) && cents > 0), book.id + ' prices an unknown item or has an invalid rate.');
    for (const service of data.services) valid(data.items.some(i => i.service_id === service.id && i.id in book.rates), book.id + ' offers nothing for ' + service.id + '.');
    valid(['pickup_delivery_cents', 'service_cents', 'rush_cents', 'minimum_order_cents', 'priority_window_cents'].every(f => Number.isSafeInteger(book.fees?.[f]) && book.fees[f] >= 0), book.id + ' has invalid fees.');
  }
  valid(data.pricebooks.some(book => instant(book.effective_at) <= now), 'no pricebook is in effect at the current virtual time.');

  for (const slot of data.slots) {
    valid(instant(slot.start) < instant(slot.end), slot.id + ' must end after it starts.');
    valid(['standard', 'priority'].includes(slot.type), slot.id + ' must be a standard window or a Priority Window.');
    valid(Boolean(slot.closed) === Boolean(slot.closure), slot.id + ' closure details must match its closed flag.');
    if (slot.closure) { past(slot.closure.at, slot.id + ' closure'); valid(instant(slot.closure.at) < instant(slot.start), slot.id + ' closed after it started.'); }
    valid(occupied(data, slot.id) <= slot.capacity, slot.id + ' is overbooked.');
  }

  for (const quote of data.quotes) {
    past(quote.created_at, quote.id + ' created_at');
    valid(instant(quote.expires_at) === instant(quote.created_at) + QUOTE_TTL, quote.id + ' must expire 15 minutes after creation.');
    valid(quote.terms.account_id === quote.account_id && quote.terms.action === quote.action && quote.terms.order_id === quote.order_id, quote.id + ' terms disagree with the quote.');
    valid((quote.action === 'create') === (quote.order_id === null), quote.id + ' target does not match its action.');
    if (quote.order_id) valid(find(data.orders, quote.order_id)?.account_id === quote.account_id, quote.id + ' targets another customer\'s order.');
    if (quote.terms.address) valid(find(data.addresses, quote.terms.address.id)?.account_id === quote.account_id, quote.id + ' uses another customer\'s address.');
    valid(Boolean(quote.consumed_by) === Boolean(quote.consumed_at), quote.id + ' consumption fields disagree.');
    if (quote.consumed_by) {
      const order = find(data.orders, quote.consumed_by);
      valid(order?.account_id === quote.account_id && order.quote_ids.includes(quote.id), quote.id + ' was consumed by an unrelated order.');
      past(quote.consumed_at, quote.id + ' consumed_at');
      valid(instant(quote.consumed_at) >= instant(quote.created_at) && instant(quote.consumed_at) < instant(quote.expires_at), quote.id + ' was consumed outside its validity.');
    }
  }

  for (const order of data.orders) {
    const where = order.id + ': ';
    past(order.created_at, where + 'created_at');
    valid(order.history.length > 0 && order.revision === order.history.length, where + 'revision must equal the history length.');
    order.history.forEach((entry, i) => {
      valid(entry.id === order.id + '-h' + (i + 1), where + 'history IDs must be sequential.');
      past(entry.at, where + entry.id);
      valid(!i || instant(order.history[i - 1].at) <= instant(entry.at), where + 'history must be chronological.');
    });
    valid(order.history[0].type === 'booked' && instant(order.history[0].at) === instant(order.created_at), where + 'history must start with the booking.');
    const custody = order.history.map(h => h.type).filter(t => STAGES.includes(t) || t === 'cancelled');
    const expected = order.status === 'cancelled' ? ['cancelled'] : STAGES.slice(1, STAGES.indexOf(order.status) + 1);
    valid(isDeepStrictEqual(custody, expected), where + 'custody history does not match status ' + order.status + '.');

    const service = find(data.services, order.choices.service_id);
    valid(service, where + 'unknown service.');
    valid(order.choices.items.length && order.choices.items.every(l => find(data.items, l.item)?.service_id === service.id) &&
      new Set(order.choices.items.map(l => l.item)).size === order.choices.items.length, where + 'invalid items for ' + service.id + '.');
    valid(service.care_options.length ? service.care_options.includes(order.choices.care) : order.choices.care === null, where + 'invalid care option.');
    valid(find(data.addresses, order.choices.address_id)?.account_id === order.account_id, where + 'address belongs to another customer.');
    const sum = lines => lines.reduce((n, l) => n + l.amount_cents, 0);
    valid(itemKey(order.choices.items) === itemKey(order.price.lines) && [...order.price.lines, ...order.price.fees].every(l => l.amount_cents === l.quantity * l.unit_cents) &&
      order.price.subtotal_cents === sum(order.price.lines) && order.price.total_cents === sum(order.price.lines) + sum(order.price.fees), where + 'price lines do not match items or arithmetic.');
    valid(find(data.pricebooks, order.price.pricebook_id), where + 'price refers to an unknown price book.');

    order.reservations.forEach((r, i) => {
      valid(r.id === order.id + '-r' + (i + 1) && RESERVATION_STATES.includes(r.status), where + 'invalid reservation ' + r.id + '.');
      valid(find(data.slots, r.slot_id)?.kind === r.leg, where + r.id + ' references a missing ' + r.leg + ' window.');
      past(r.created_at, where + r.id + ' created_at');
      valid((r.status === 'reserved') === (r.ended_at === null) && (r.ended_at === null) === (r.end_reason === null), where + r.id + ' end fields disagree with status.');
      if (r.ended_at) past(r.ended_at, where + r.id + ' ended_at');
      if (r.status === 'reserved') valid(!find(data.slots, r.slot_id).closed, where + r.id + ' holds a closed window.');
    });
    const active = {};
    for (const leg of ['pickup', 'return']) {
      active[leg] = find(order.reservations, order[leg + '_reservation_id']);
      valid(active[leg]?.leg === leg && active[leg].slot_id === order.choices[leg + '_slot_id'], where + 'active ' + leg + ' reservation does not match the order choices.');
      valid(order.reservations.every(r => r === active[leg] || r.leg !== leg || !HOLDS_CAPACITY.includes(r.status)),
        where + 'a superseded ' + leg + ' reservation still holds capacity.');
    }
    const [p, rt] = [active.pickup.status, active.return.status];
    const legal = {scheduled: [['reserved', 'disrupted'], ['reserved', 'disrupted']], picked_up: [['fulfilled'], ['reserved', 'disrupted']],
      cleaning: [['fulfilled'], ['reserved', 'disrupted']], ready: [['fulfilled'], ['reserved', 'disrupted']], dispatched: [['fulfilled'], ['reserved']],
      delivered: [['fulfilled'], ['fulfilled']], cancelled: [['released', 'disrupted'], ['released', 'disrupted']]}[order.status];
    valid(legal && legal[0].includes(p) && legal[1].includes(rt), where + 'reservations ' + p + '/' + rt + ' are inconsistent with status ' + order.status + '.');

    valid(order.quote_ids[0] === order.accepted_quote_id && find(data.quotes, order.accepted_quote_id)?.action === 'create', where + 'missing booking quote.');
    for (const id of order.quote_ids) valid(find(data.quotes, id)?.consumed_by === order.id, where + 'quote ' + id + ' was not consumed by this order.');
    const agreement = order.history.filter(h => h.type === 'booked' || h.type === 'amended').at(-1);
    const terms = find(data.quotes, agreement.quote_id)?.terms;
    valid(terms && isDeepStrictEqual(terms.choices, order.choices) && isDeepStrictEqual(terms.price, order.price), where + 'order differs from its last accepted quote.');

    const invoices = data.invoices.filter(i => i.order_id === order.id);
    const kind = {delivered: 'service', cancelled: 'cancellation'}[order.status];
    valid(invoices.length === (kind ? 1 : 0) && (!kind || invoices[0].kind === kind), where + 'invoice lifecycle mismatch.');
    if (kind === 'service') valid(isDeepStrictEqual(invoices[0].lines, [...order.price.lines, ...order.price.fees]), where + 'service invoice differs from the accepted price.');
    if (order.provider_earliest_return_at !== null) valid(Number.isFinite(instant(order.provider_earliest_return_at)), where + 'invalid provider estimate.');
    const notices = data.notices.filter(n => n.order_id === order.id);
    valid(notices.length === order.history.length, where + 'each history entry needs exactly one customer notice.');
  }

  for (const notice of data.notices) {
    const order = find(data.orders, notice.order_id);
    const entry = order?.history.find(h => h.id === notice.history_id);
    valid(order?.account_id === notice.account_id && entry && entry.type === notice.type && entry.at === notice.at, notice.id + ' has no matching order history.');
  }
  for (const invoice of data.invoices) {
    const order = find(data.orders, invoice.order_id);
    valid(order?.account_id === invoice.account_id && invoice.simulated === true, invoice.id + ' must be a simulated invoice for its owner\'s order.');
    past(invoice.issued_at, invoice.id + ' issued_at');
    valid(invoice.lines.every(l => l.amount_cents === l.quantity * l.unit_cents) && invoice.total_cents === invoice.lines.reduce((n, l) => n + l.amount_cents, 0), invoice.id + ' arithmetic is wrong.');
    valid(order.history.some(h => h.id === invoice.history_id && h.invoice_id === invoice.id), invoice.id + ' is not linked from its order history.');
  }
}

module.exports = {validateSeed, records: documents, objects: data => documents(data).map(r => r.id), references: () => []};
