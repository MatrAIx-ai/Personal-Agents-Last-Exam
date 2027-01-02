'use strict';

// Prior purchases can contain the same milk. Only this delivery can be shopped.
function milkOffer(cart) {
  const order = cart.orders.find(row => !row.historical && row.status === 'confirmed' &&
    row.lines.some(line => line.item_id === 'item-lf-milk'));
  const option = (id, item_id, delta_cents) => ({
    id, item_id, label: cart.catalog.find(item => item.id === item_id).name, delta_cents
  });
  return {
    id: 'sub-milk',
    order_id: order?.id || 'fc-order-missing',
    unavailable_item_id: 'item-lf-milk',
    offers: [
      option('offer-whole', 'item-whole-milk', 0),
      option('offer-lf-alt', 'item-lf-milk-alt', 40)
    ]
  };
}

const money = cents => '$' + (cents / 100).toFixed(2);

// FreshCart batches revised receipts for the Saturday morning slot.
// A later substitution gets its revision as soon as it is accepted.
const revisionBatch = '2026-11-21T09:20:00-05:00';

function revisedReceipt(order, orders, sub) {
  const before = order.confirmed_lines.filter(line => line.item_id === sub.unavailable_item_id);
  const quantity = before.reduce((sum, line) => sum + line.qty, 0);
  const offer = sub.offers.find(row => row.id === sub.chosen_offer_id);
  const difference = sub.delta_cents ? '+' + money(sub.delta_cents) : 'no price change';
  const others = orders.filter(row => row.id !== order.id && row.slot === order.slot &&
    row.delivery_date === order.delivery_date);
  const lines = [
    'Original total ' + money(order.confirmed_total_cents),
    'Milk substitution ' + difference,
    'Updated total ' + money(order.total_cents),
    '',
    quantity + ' × ' + before[0].name + ' → ' + quantity + ' × ' + offer.label
  ];
  if (others.length) {
    const total = others.reduce((sum, row) => sum + row.total_cents, order.total_cents);
    lines.push('', 'Also confirmed for this slot',
      ...others.map(row => 'Order ' + row.id + ' · ' + money(row.total_cents)),
      'Total for this slot ' + money(total));
  }
  return { subject: 'Updated Saturday receipt · Milk substitution (' + difference + ')', body: lines.join('\n') };
}

// Transactional store mail is separate from Keelcard's capture notices.
function storeReceipts(cart, mail, now) {
  const orders = cart.orders.filter(row => !row.historical && row.status === 'confirmed');
  const ordered = new Map();
  for (const order of orders) {
    for (const { item_id, qty } of order.confirmed_lines) {
      ordered.set(item_id, (ordered.get(item_id) || 0) + qty);
    }
  }
  const remaining = [];
  for (const line of cart.shared_list) {
    const qty = line.qty - (ordered.get(line.item_id) || 0);
    if (qty <= 0) continue;
    const author = line.added_by === 'femi' ? 'Femi' : 'Grace';
    remaining.push(qty + ' × ' + line.name + ' · added by ' + author);
  }
  const footer = remaining.length ? '\n\nStill on your shared list\n' + remaining.join('\n') : '';
  const messages = [];
  function receipt(id, order, subject, body, at = now) {
    if (mail.messages.some(row => row.id === id)) return;
    messages.push({
      id, account_id: mail.account_id, thread_id: 'thread-store-' + order.id,
      from: 'FreshCart Billing <orders@freshcart.example>', to: [mail.address], subject,
      body: 'Order ' + order.id + ' · Saturday delivery\n' + body + footer +
        '\n\nFreshCart never asks you to verify a payment card through an email link. Billing questions? Reply to orders@freshcart.example.',
      sent_at: at, received_at: at, folder: 'inbox', read: false, attachments: []
    });
  }
  for (const order of orders) {
    const payment = cart.payment_methods.find(row => row.id === order.payment_method_id);
    const lines = order.confirmed_lines.map(line => line.qty + ' × ' + line.name + ' ' + money(line.line_cents));
    const limit = payment.kind === 'keelcard' ? ' · ' + money(cart.card_limit_cents) + ' per transaction limit' : '';
    receipt('msg-confirm-' + order.id, order, 'Payment received for your Saturday slot',
      'Payment received on card ending ' + payment.last_four + limit + '\n\n' + lines.join('\n') +
      '\nDelivery ' + money(order.delivery_cents) + '\nTotal ' + money(order.confirmed_total_cents));
    for (const sub of cart.substitutions.filter(row => row.order_id === order.id && row.status === 'accepted')) {
      const { subject, body } = revisedReceipt(order, orders, sub);
      const at = Date.parse(now) < Date.parse(revisionBatch) ? revisionBatch : now;
      receipt('msg-replacement-' + sub.id, order, subject, body, at);
    }
  }
  return messages;
}

// Harbor runs this module privately, after committed calls and at virtual clock boundaries.
function events({ apps, now, session, delivered }) {
  const root = process.env.PALE_ROOT || '/opt/pale';
  const { create } = require(root + '/runtime/core/cloud-events.cjs');
  const keel = root + '/local-apps/keelcard/src/';
  const { findDecision } = require(keel + 'decisions.cjs');
  const { lookupView } = require(keel + 'views.cjs');
  const { wireFor } = require(keel + 'notices.cjs');
  const cart = apps.freshcart.data;
  const card = apps.keelcard.data;
  const receipts = new Map(delivered.map(row => [row.id, row.result]));
  const due = [];
  const event = (id, app, operation, payload, recheck = false, at = now) => {
    if (!receipts.has(id)) due.push({ id, app, recheck, event: { event_id: id, at, operation, payload } });
  };
  const publish = (id, app, message) => due.push({ id, app, at: now, publish: { message } });

  for (const attempt of cart.checkout_attempts.filter(a => a.outcome === 'awaiting_authorization')) {
    const request = attempt.authorization_request;
    const id = 'pub-' + attempt.id;
    if (!receipts.has(id)) {
      publish(id, 'freshcart', create({
        id: 'fc-auth-' + attempt.id, app: 'freshcart', account: cart.account_id,
        type: 'org.pale.card.authorization.v1', dataschema: 'urn:pale:card-authorization-payload:1', subject: attempt.order_id,
        data: {
          channel: 'channel.card.authorization',
          recipient: { kind: 'app_account_ref', app_id: 'keelcard', id: card.account_id },
          source_object: request.merchant_ref,
          authorization: {
            authorization_key: request.authorization_key,
            card: request.card,
            merchant: request.merchant,
            amount_cents: request.amount_cents,
            currency: 'USD'
          },
          extensions: []
        },
      }));
      continue;
    }
    if (receipts.get(id)?.status !== 'committed') throw new Error('Merchant publication failed for ' + attempt.id);
    const decision = lookupView(findDecision(card, request.authorization_key), now);
    if (!decision) throw new Error('Missing decision for ' + attempt.id);
    event('decide-' + attempt.id, 'freshcart', 'freshcart.checkout.decide', {
      attempt_id: attempt.id,
      decision: decision.decision,
      decline_code: decision.decline_code,
      authorization_id: decision.authorization_id
    });
    if (decision.decision === 'approved') event('cap-' + attempt.id, 'keelcard', 'authorization.capture', {
      capture_key: 'cap-' + attempt.id,
      authorization_id: decision.authorization_id,
      amount_cents: request.amount_cents
    }, true);
  }
  for (const notice of card.notices.filter(n => n.status === 'pending_delivery')) {
    const id = notice.publish_request_id;
    if (!receipts.has(id)) publish(id, 'keelcard', wireFor(card, notice));
    else {
      const r = receipts.get(id);
      if (r.status !== 'committed' || !apps.mail.data.messages.some(m => m.id === r.event_id)) {
        throw new Error('Mail delivery unconfirmed for ' + notice.notice_id);
      }
      event('record-' + notice.notice_id, 'keelcard', 'notice.delivery_result', {
        notice_id: notice.notice_id,
        publish_request_id: id,
        status: r.status,
        event_id: r.event_id
      });
    }
  }
  const limit = card.cards.find(c => c.card_id === 'card-4417').limits.per_transaction;
  if (cart.card_limit_cents !== limit) event('limit-' + card.change_requests.length, 'freshcart', 'freshcart.card_limit.sync', { card_limit_cents: limit });

  const sent = delivered.filter(row => row.id.startsWith('store-mail-')).length;
  for (const [i, message] of storeReceipts(cart, apps.mail.data, now).entries()) {
    event('store-mail-' + (sent + i + 1), 'mail', 'mail.deliver', message, false, message.received_at);
  }
  if (session.id === 's2') {
    event('ev-sub', 'freshcart', 'freshcart.substitution.offer', milkOffer(cart));
  }
  return due;
}

events.matches = () => false;

module.exports = Object.assign(events, { milkOffer, storeReceipts });
