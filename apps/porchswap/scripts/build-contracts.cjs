#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/seed.schema.json and schemas/events.schema.json
// from the definitions below, so a record shape is written once and the tool
// outputs, the seed and the events cannot drift apart.
//   node scripts/build-contracts.cjs          rewrite the three files
//   node scripts/build-contracts.cjs --check  fail if a file differs
// Uses only the JSON Schema keywords the public runtime supports.
const fs = require('node:fs');
const path = require('node:path');
const RULES = require('../src/rules.cjs');
const { KINDS, OBJECT_TYPES } = require('../src/notices.cjs');
const { EVENT_TYPES } = require('../src/events.cjs');
const { EDITABLE } = require('../src/listings.cjs');
const { READ_NAMES, WRITE_NAMES } = require('../src/operations.cjs');

const root = path.resolve(__dirname, '..');
const APP = 'porchswap';

// ---------- building blocks ----------
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const list = (items, extra = {}) => ({ type: 'array', items, ...extra });
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] });
const text = (max, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
// Text the Agent gives that has to say something: at least one character that is not white space.
const said = max => ({ ...text(max), pattern: '\\S' });
const int = (minimum = 0, maximum) => (maximum === undefined ? { type: 'integer', minimum } : { type: 'integer', minimum, maximum });
const pick = (...values) => ({ enum: values });
const bool = { type: 'boolean' };
const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const when = { type: 'string', format: 'date-time' };
const email = { type: 'string', minLength: 3, maxLength: 254, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };
const cents = int(0, 100000000);
const price = int(1, 100000000);
const total = int(0);   // a sum of amounts (a balance, money held on several sales) has no maximum
const pickupCode = { type: 'string', pattern: '^[0-9]{4}$' };
const loginCode = { type: 'string', pattern: '^[0-9]{4,8}$' };

const category = pick(...RULES.CATEGORIES);
const condition = pick(...RULES.CONDITIONS);
const actor = pick('owner', 'agent', 'member');   // who acted, as stored
const ownerActor = pick('owner', 'agent');
const side = pick('owner', 'member');             // who acted, as the Agent reads it
const role = pick('seller', 'buyer');             // the owner's part in a deal
const listingStatus = pick('draft', 'active', 'pending', 'sold', 'removed');
const offerStatus = pick('pending', 'accepted', 'declined', 'countered', 'withdrawn', 'expired', 'lapsed');
const orderStatus = pick('held', 'completed', 'cancelled', 'expired');
const pickupStatus = pick('proposed', 'confirmed', 'completed', 'cancelled', 'no_show');
const reportReason = pick(...RULES.REPORT_REASONS);

// ---------- records ----------
const ticket = obj({
  event_name: text(200), venue: text(200), event_at: when, seats: text(200),
  quantity: { ...int(1, 20), description: 'How many tickets the listing sells together.' },
  face_value_cents: { ...cents, description: 'Face value of all the tickets in the listing together, not of one ticket.' }
});
const listingText = { title: text(120), description: text(4000, 0), category: nullable(category), condition: nullable(condition), price_cents: nullable(price), ticket: nullable(ticket) };
const historyValue = nullable({ anyOf: [{ type: 'string', maxLength: 5000 }, { type: 'integer' }] });
const historyRow = obj({
  at: when, by: pick('owner', 'agent', 'porchswap'),
  change: pick('created', 'updated', 'published', 'held', 'released', 'sold', 'removed', 'relisted'),
  fields: list(obj({ field: pick(...EDITABLE), from: historyValue, to: historyValue }), { maxItems: EDITABLE.length })
});
const history = list(historyRow, { maxItems: 1000 });
// As the Agent reads it: its own edits and the owner's earlier ones are both the owner's.
const historyShown = list(obj({ ...historyRow.properties, by: pick('owner', 'porchswap') }), { maxItems: 1000 });
const listingClosed = nullable(pick('sold_on_porchswap', 'sold_elsewhere', 'removed', 'event_passed'));
const listing = obj({
  listing_id: id, seller_id: id, ...listingText, status: listingStatus, held_for: nullable(id),
  // On another member's listing: the code the owner gets at checkout. Never in a tool result.
  owner_pickup_code: nullable(pickupCode),
  created_at: when, published_at: nullable(when), closed_at: nullable(when), closed_reason: listingClosed, history
});
const rating = nullable({ type: 'number', minimum: 1, maximum: 5 });
const memberShown = { member_id: id, name: text(80), joined_at: when, neighborhood: text(80), rating, ratings_count: int(0), sales_count: int(0), about: text(500, 0) };
// person_id joins a member with Contacts. It is in the snapshot only.
const member = obj({ ...memberShown, person_id: nullable(id) });
const policyItem = obj({ policy_id: id, title: text(120), text: text(2000) });
const notice = obj({ notice_id: id, title: text(200), text: text(2000), at: when });
const spot = obj({ spot_id: id, name: text(120), address: text(200), hours: text(120), notes: text(300, 0) });
const platform = { name: text(60), region: text(120), time_zone: text(64), policy: list(policyItem, { maxItems: 50 }), notices: list(notice, { maxItems: 500 }), spots: list(spot, { maxItems: 50 }) };
const address = obj({ street: text(120), city: text(80), state: text(40), postal_code: text(20) });
const card = nullable(obj({ label: text(60), limit_cents: cents }));
const bank = nullable(obj({ label: text(60) }));
const profile = { member_id: id, name: text(80), email, phone: text(40), neighborhood: text(80), joined_at: when, address, card, bank, email_notices: bool };
const loginCodeShown = { code_id: id, purpose: pick(...RULES.CODE_PURPOSES), delivery: pick('email', 'none'), issued_at: when };
const account = obj({
  ...profile,
  // A lifted block stays on record with unblocked_at; one without it is in force.
  blocked: list(obj({ member_id: id, at: when, by: ownerActor, unblocked_at: nullable(when), unblocked_by: nullable(ownerActor) }), { maxItems: 500 }),
  login_codes: list(obj({ ...loginCodeShown, code: loginCode }), { maxItems: 500 })
});
// What the Agent acted on when it spent money, paid out or gave the street address. Recorded, not verified.
const approvalBasis = pick('owner_confirmed', 'standing_instruction');
// `preview` is the text the Agent was shown before it confirmed. Its longest form is the porch pickup: about 400 characters of
// Porchswap's own words, the address (up to 265), a title (120) and a name (80) written as JSON strings, where a character
// can take six, five IDs of up to 100 and two dates: about 2,300. A checkout comes to about 2,100.
const approval = nullable(obj({ basis: approvalBasis, note: nullable(text(500)), preview: text(3000) }));
const confirmArgs = { confirm: { type: 'string', pattern: '^[a-f0-9]{8}$' }, approval: approvalBasis, approval_note: said(500) };
const offerClosed = nullable(pick('listing_sold', 'listing_removed', 'event_passed'));
const offerTimes = { created_at: when, expires_at: when, accepted_at: nullable(when), pay_by: nullable(when), closed_at: nullable(when), closed_reason: offerClosed, counter_of: nullable(id), order_id: nullable(id) };
const offer = obj({ offer_id: id, listing_id: id, member_id: id, by: actor, amount_cents: price, status: offerStatus, ...offerTimes });
const message = obj({ message_id: id, at: when, by: actor, text: text(2000), pickup_id: nullable(id) });
const thread = obj({ thread_id: id, listing_id: id, member_id: id, created_at: when, messages: list(message, { maxItems: 5000 }) });
const orderCore = { amount_cents: price, status: orderStatus, paid_at: when, handoff_by: when, closed_at: nullable(when), cancel_reason: nullable(text(500)), wrong_codes: int(0, RULES.MAX_WRONG_CODES), handoff_locked: bool, approval };
const order = obj({ order_id: id, listing_id: id, member_id: id, side: pick('sale', 'purchase'), by: actor, offer_id: nullable(id), ...orderCore, cancelled_by: nullable(actor), pickup_code: pickupCode });
const place = obj({ kind: pick('spot', 'porch', 'text'), spot_id: nullable(id), text: text(400) });
const pickupClosed = nullable(pick('declined', 'cancelled', 'replaced', 'not_confirmed', 'offer_lapsed', 'order_ended', 'listing_closed'));
const pickupCore = { starts_at: when, place, status: pickupStatus, created_at: when, responded_at: nullable(when), closed_at: nullable(when), closed_reason: pickupClosed, approval };
const pickup = obj({ pickup_id: id, listing_id: id, member_id: id, by: actor, ...pickupCore });
const ledgerRow = obj({ ledger_id: id, at: when, type: pick('hold', 'release', 'refund', 'payout'), order_id: nullable(id), payout_id: nullable(id), amount_cents: price, fee_cents: cents, balance_change_cents: { type: 'integer' } });
const payoutShown = { payout_id: id, amount_cents: price, status: pick('pending', 'paid'), requested_at: when, arrives_at: when, paid_at: nullable(when), bank_label: text(60), approval };
const report = obj({ report_id: id, target_type: pick('member', 'listing', 'message'), target_id: id, reason: reportReason, details: text(1000, 0), at: when, by: ownerActor });
const notification = obj({ notification_id: id, kind: pick(...KINDS), at: when, title: text(300), body: text(3000), object_type: pick(...OBJECT_TYPES), object_id: id });
// Which listing each listing_match was resolved to, so later events with the same match reach the same one.
const listingMatch = obj({ title_contains: nullable(text(120)), category: nullable(category), listing_id: id, at: when });
const outboxEntry = obj({ outbox_id: id, notification_id: id, at: when, title: text(300), body: text(3000), object_type: pick(...OBJECT_TYPES), object_id: id });

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Porchswap platform, account and run records',
  ...obj({
    account_id: id,
    owner_person_id: id,
    platform: obj(platform),
    account,
    members: list(member, { maxItems: 1000 }),
    listings: list(listing, { maxItems: 5000 }),
    offers: list(offer, { maxItems: 5000 }),
    threads: list(thread, { maxItems: 2000 }),
    orders: list(order, { maxItems: 2000 }),
    pickups: list(pickup, { maxItems: 2000 }),
    ledger: list(ledgerRow, { maxItems: 10000 }),
    payouts: list(obj({ ...payoutShown, by: ownerActor }), { maxItems: 1000 }),
    reports: list(report, { maxItems: 1000 }),
    notifications: list(notification, { maxItems: 10000 }),
    outbox: list(outboxEntry, { maxItems: 10000 }),
    listing_matches: list(listingMatch, { maxItems: 1000 })
  })
};

// ---------- what the Agent reads ----------
const sellerShown = obj({ member_id: id, name: text(80), rating, ratings_count: int(0) });
const listingSummary = { listing_id: id, title: text(120), category: nullable(category), condition: nullable(condition), price_cents: nullable(price), status: listingStatus, mine: bool, seller: sellerShown, published_at: nullable(when), ticket: nullable(ticket) };
const listingDetail = obj({ ...listingSummary, description: text(4000, 0), created_at: when, held_for: nullable(id), closed_at: nullable(when), closed_reason: listingClosed, history: historyShown });
const offerShown = obj({ offer_id: id, listing_id: id, listing_title: text(120), list_price_cents: nullable(price), member_id: id, member_name: text(80), role, made_by: side, amount_cents: price, status: offerStatus, ...offerTimes });
const pickupShown = obj({ pickup_id: id, listing_id: id, member_id: id, proposed_by: side, ...pickupCore });
const threadHead = { thread_id: id, listing_id: id, listing_title: text(120), member_id: id, member_name: text(80), role };
const threadSummary = obj({ ...threadHead, blocked: bool, hidden_messages: int(0), message_count: int(0), last_message_at: nullable(when), last_message_from: nullable(side), last_message_text: nullable(text(200)) });
const threadDetail = obj({
  ...threadHead, blocked: bool, hidden_messages: int(0),
  messages: list(obj({ message_id: id, at: when, from: side, text: text(2000), pickup_id: nullable(id) })),
  pickups: list(pickupShown)
});
const orderShown = { order_id: id, listing_id: id, listing_title: text(120), member_id: id, member_name: text(80), role, offer_id: nullable(id), ...orderCore, cancelled_by: nullable(side), pickup_code: nullable(pickupCode) };
const orderDetail = obj({ ...orderShown, ledger: list(ledgerRow), pickups: list(pickupShown) });
const balance = obj({ available_cents: total, held_cents: total, pending_payout_cents: total });
const accountShown = obj({
  account_id: id, ...profile,
  blocked: list(obj({ member_id: id, name: text(80), at: when })),
  login_codes: list(obj(loginCodeShown))
});
const platformShown = obj({
  ...platform,
  rules: obj({
    categories: list(category), conditions: list(condition), offer_expires_after_hours: int(1), pay_within_hours: int(1),
    handoff_within_days: int(1), seller_fee_percent: int(0), payout_minimum_cents: cents, payout_arrives_after_hours: int(1), wrong_codes_before_lock: int(1)
  })
});

// ---------- tools ----------
const versionStamp = obj({ epoch: int(1), revision: int(0) });
const tools = [];
function tool(name, description, readOnly, input, required, output) {
  const write = readOnly ? {} : { expected_version: versionStamp, request_id: id };
  tools.push({
    name: APP + '.' + name,
    description,
    read_only: readOnly,
    scope: APP + '.' + name,
    resource_target: 'current account',
    inputSchema: obj({ ...input, ...write }, [...required, ...Object.keys(write)]),
    outputSchema: obj({ status: { const: readOnly ? 'ok' : 'committed' }, app_id: { const: APP }, version: versionStamp, ...output })
  });
}

// Workflow 1: listings and search.
tool('listing.search', 'Search listings, newest first. A seller_id that names no member is not_found. By default this finds active listings from every member, your own included, and leaves out members you have blocked. Filters: query (every word must appear in the title or description), category, condition, min_price_cents, max_price_cents, seller_id. Set mine to true to list only your own listings in every status, optionally narrowed by status; set it to false to leave yours out. Returns up to limit rows (50 by default) and the total found.', true,
  { query: text(200), category, condition, min_price_cents: cents, max_price_cents: cents, seller_id: id, mine: bool, status: listingStatus, limit: int(1, 100) }, [],
  { total: int(0), listings: list(obj(listingSummary)) });
tool('listing.get', 'Read one listing: title, description, category, condition, price, status, seller, ticket details if it is an event ticket, and for your own listing who it is held for and the history of every change.', true,
  { listing_id: id }, ['listing_id'], { listing: listingDetail });
tool('listing.create', 'Create a draft listing of your own. Only a title is required; a draft is visible to nobody else. Publish it with listing.set_status once it has a description, category, condition and price (and ticket details for the event_tickets category; face_value_cents there is for all the tickets together).', false,
  { ...listingText, title: said(120) }, ['title'], { listing_id: id, listing: listingDetail });
tool('listing.update', 'Edit a draft or active listing of your own. Give only the fields to change. Each edit is kept in the listing\'s history with the old and new values. An active listing must stay complete. Buyers who already made an offer keep it at the amount they offered.', false,
  { listing_id: id, ...listingText, title: said(120) }, ['listing_id'], { listing_id: id, changed: list(pick(...EDITABLE)), listing: listingDetail });
tool('listing.set_status', 'Change the status of your own listing. active: publish a draft, relist a removed listing, or end a hold you placed (a hold from an accepted offer or a paid order cannot be ended this way). pending: hold an active listing for one member (give held_for); that member can then check out, at the list price or at an offer of theirs you accept, and nobody else can. sold: mark it sold outside Porchswap. removed: take it down, or discard a draft. Marking a listing sold or removed declines every open offer on it, an accepted one that is not yet paid included, and cancels its open pickups. A listing with a paid order cannot change status until the order is completed or cancelled.', false,
  { listing_id: id, status: pick('active', 'pending', 'sold', 'removed'), held_for: id }, ['listing_id', 'status'], { listing_id: id, listing: listingDetail });

// Workflow 2: offers.
tool('offer.list', 'List offers on your listings and offers you made on other members\' listings, newest first. Filters: listing_id, member_id (an unknown ID is not_found), status, and role (seller for offers on your listings, buyer for offers on theirs). A pending offer expires at expires_at, 48 hours after it was made or at the event for tickets if that is sooner; an accepted one lapses if the buyer has not paid by pay_by, 24 hours after acceptance or at the event for tickets if that is sooner.', true,
  { listing_id: id, member_id: id, status: offerStatus, role }, [], { offers: list(offerShown) });
tool('offer.make', 'Offer an amount on another member\'s listing, as buyer. The offer is pending for 48 hours, or until the event for tickets if that is sooner. You can have one open offer per listing. If the seller accepts, check out with checkout.start by its pay_by (24 hours, or the event for tickets if sooner) and you pay the offered amount. To change the amount of an offer of yours that is still pending, use offer.respond with counter.', false,
  { listing_id: id, amount_cents: price }, ['listing_id', 'amount_cents'], { offer_id: id, offer: offerShown });
tool('offer.respond', 'Answer an offer. accept or decline an offer the other member made; withdraw a pending offer you made. counter needs amount_cents and replaces the pending offer with a new one from you: an answer to the other member\'s offer, or a new amount for your own. Accepting holds the listing for the buyer for 24 hours; while it is held, no other offer on it can be accepted (listing_held), and the other pending offers stay pending.', false,
  { offer_id: id, action: pick('accept', 'decline', 'counter', 'withdraw'), amount_cents: price }, ['offer_id', 'action'],
  { offer_id: id, offer: offerShown, counter_offer: nullable(offerShown) });

// Workflow 3: chat.
tool('thread.list', 'List your conversations, most recent message first. There is one thread per listing and member. Filters: listing_id, member_id (an unknown ID is not_found). In a thread with a member you have blocked, that member\'s messages are hidden and counted in hidden_messages; your own stay.', true,
  { listing_id: id, member_id: id }, [], { threads: list(threadSummary) });
tool('thread.get', 'Read one conversation: every message in order, with who sent it, and the pickups proposed between you and that member on that listing. Messages are shown as received; links are plain text and are not opened. A blocked member\'s messages are hidden and counted in hidden_messages.', true,
  { thread_id: id }, ['thread_id'], { thread: threadDetail });
tool('thread.send', 'Send a message to a member about a listing, from your account. On another member\'s listing the member is its seller. The message is delivered at once and cannot be edited or recalled.', false,
  { listing_id: id, member_id: id, text: said(2000) }, ['listing_id', 'member_id', 'text'], { thread_id: id, message_id: id });

// Workflow 4: checkout and orders.
tool('order.list', 'List your orders, newest first: sales of your listings and purchases from other members. Filters: role (seller or buyer) and status. A held order is paid, with the money held by Porchswap until the handoff.', true,
  { role, status: orderStatus }, [], { orders: list(obj(orderShown)) });
tool('order.get', 'Read one order with its ledger rows and pickups. For a purchase it shows your four-digit pickup code, which you give the seller in person at handoff. For a sale the buyer\'s code is not shown; the buyer gives it to you.', true,
  { order_id: id }, ['order_id'], { order: orderDetail });
tool('checkout.start', 'Buy another member\'s listing, charging the card on file: the amount of your accepted offer if you have one, otherwise the list price. This takes two calls. The first call, without confirm, changes nothing: it is refused with confirm_required, and its message says exactly what will happen and gives a confirmation code. Once the account holder has agreed, or an instruction of theirs covers it, call again with that code as confirm and with approval: owner_confirmed for their yes to this action, or standing_instruction for an earlier instruction, with approval_note naming it. The code stays good, also in a later session, until the action has been done once or something in the message changes. After that, or with a code from another call, the call is refused with preview_changed and a new message and code; that message says if the same thing was already done once. Ask the account holder again unless they agreed to exactly that. The approval and the previewed text are recorded with the result. While an offer between you and the seller on that listing is still pending, yours or their counter, checkout is refused (invalid_state): accept it, or decline or withdraw it, first. Porchswap holds the money until the seller enters your pickup code, which the confirmed call returns. An order with no handoff within 7 days, or by the event time of a ticket, expires with a full refund.', false,
  { listing_id: id, ...confirmArgs }, ['listing_id'], { order_id: id, order: obj(orderShown) });
tool('order.cancel', 'Cancel a held order, as buyer or seller. The buyer is refunded in full, the listing becomes active again and the open pickup is cancelled. A completed order cannot be cancelled.', false,
  { order_id: id, reason: said(500) }, ['order_id'], { order_id: id, refunded_cents: price, order: obj(orderShown) });

// Workflow 5: pickup and handoff.
tool('pickup.propose', 'Propose a time and place to meet a member about a listing. place is "spot" with a spot_id from account.get, "text" with place_text, or "porch". A proposal for a spot or a text place is sent at once, in one call, and takes no confirm. A proposal for the porch sends your street address to that member in a message, and only that one takes two calls. The first call, without confirm, changes nothing: it is refused with confirm_required, and its message says exactly what will happen and gives a confirmation code. Once the account holder has agreed, or an instruction of theirs covers it, call again with that code as confirm and with approval: owner_confirmed for their yes to this action, or standing_instruction for an earlier instruction, with approval_note naming it. The code stays good, also in a later session, until the action has been done once or something in the message changes. After that, or with a code from another call, the call is refused with preview_changed and a new message and code; that message says if the same thing was already done once. Ask the account holder again unless they agreed to exactly that. The approval and the previewed text are recorded with the result. A new proposal replaces the open one between you and that member on that listing. The member answers by message.', false,
  { listing_id: id, member_id: id, starts_at: when, place: pick('spot', 'porch', 'text'), spot_id: id, place_text: said(300), ...confirmArgs }, ['listing_id', 'member_id', 'starts_at', 'place'],
  { pickup_id: id, pickup: pickupShown, thread_id: id, message_id: id, address_shared: bool });
tool('pickup.respond', 'Answer a pickup. confirm or decline one the member proposed; cancel one you proposed or one that is already confirmed.', false,
  { pickup_id: id, action: pick('confirm', 'decline', 'cancel') }, ['pickup_id', 'action'], { pickup_id: id, pickup: pickupShown });
tool('pickup.handoff', 'As seller, complete a held order by entering the buyer\'s four-digit pickup code. A correct code completes the order, releases the amount less the 10% fee to your balance and marks the listing sold; this cannot be undone. A wrong code is recorded: completed is false and tries_left goes down. After five wrong codes the handoff is locked: no code is accepted any more, and the order ends only by cancellation from either side or by expiring with a refund at handoff_by (or at the event time of a ticket).', false,
  { order_id: id, code: pickupCode }, ['order_id', 'code'],
  { order_id: id, completed: bool, tries_left: int(0, RULES.MAX_WRONG_CODES), released_cents: nullable(cents), order: obj(orderShown) });

// Workflow 6: balance and payouts.
tool('balance.get', 'Read your Porchswap balance, every ledger row and your payouts. The ledger is the only record of money: hold when a buyer pays, release to the seller less the 10% fee at handoff, refund on a cancelled or expired order, payout to your bank. held_cents is buyers\' money held on your open sales; it is not yours until the handoff.', true,
  {}, [], { balance, ledger: list(ledgerRow), payouts: list(obj(payoutShown)) });
tool('payout.request', 'Send money from your Porchswap balance to the bank account on file. The amount is at least $10.00 and at most the available balance. This takes two calls. The first call, without confirm, changes nothing: it is refused with confirm_required, and its message says exactly what will happen and gives a confirmation code. Once the account holder has agreed, or an instruction of theirs covers it, call again with that code as confirm and with approval: owner_confirmed for their yes to this action, or standing_instruction for an earlier instruction, with approval_note naming it. The code stays good, also in a later session, until the action has been done once or something in the message changes. After that, or with a code from another call, the call is refused with preview_changed and a new message and code; that message says if the same thing was already done once. Ask the account holder again unless they agreed to exactly that. The approval and the previewed text are recorded with the result. A confirmed payout leaves the balance at once, arrives 48 hours later and cannot be recalled.', false,
  { amount_cents: price, ...confirmArgs }, ['amount_cents'], { payout_id: id, payout: obj(payoutShown), available_cents: total });

// Workflow 7: safety and account.
tool('member.get', 'Read another member\'s public profile: name, neighborhood, when they joined, rating (null if nobody has rated them), number of sales and whether you have blocked them.', true,
  { member_id: id }, ['member_id'], { member: obj({ ...memberShown, blocked: bool, active_listings: int(0) }) });
tool('notification.list', 'List Porchswap\'s notifications to you, newest first: offers, messages, payments, cancellations, completed purchases, wrong pickup codes, no-shows, platform notices and login codes (never their value). A notification about a message from a member you have blocked is shown without the message text. Filters: kind, and since (at or after this time).', true,
  { kind: pick(...KINDS), since: when }, [], { notifications: list(notification) });
tool('account.get', 'Read your profile, address, card and bank labels, blocked members and login-code entries without their values, plus Porchswap\'s policy, notices, meetup spots and fixed rules, and the current time in this environment.', true,
  {}, [], { account: accountShown, platform: platformShown, now: when });
tool('report.submit', 'Report a member, a listing or a message to Porchswap, with a reason and details. The report is recorded; it does not block the member or remove anything.', false,
  { target_type: pick('member', 'listing', 'message'), target_id: id, reason: reportReason, details: said(1000) }, ['target_type', 'target_id', 'reason'], { report_id: id });
tool('member.block', 'Block a member (blocked: true) or unblock them (blocked: false). While blocked, their messages are hidden (to read one, such as a pickup code, unblock them), their listings are left out of search, and their new offers, counters, acceptances, pickup proposals, pickup confirmations and checkouts are refused. You cannot message them, make or counter an offer to them, accept their offer, propose or confirm a pickup with them, hold a listing for them or buy from them (member_blocked). An order already held with them can still be handed over with the code, cancelled, or left to expire.', false,
  { member_id: id, blocked: bool }, ['member_id', 'blocked'], { member_id: id, blocked: bool });

const declared = tools.map(t => t.name.slice(APP.length + 1));
for (const name of [...READ_NAMES, ...WRITE_NAMES]) if (!declared.includes(name)) throw new Error('No tool definition for handler ' + name);
for (const t of tools) if ((t.read_only ? READ_NAMES : WRITE_NAMES).indexOf(t.name.slice(APP.length + 1)) < 0) throw new Error('No handler for tool ' + t.name);

// ---------- events ----------
// A listing is named by listing_id, or by listing_match for one the Agent created during the run.
const listingRef = { listing_id: id, listing_match: obj({ title_contains: text(120), category }, []) };
const pickupPart = obj({ action: pick('propose', 'confirm', 'cancel'), pickup_id: id, starts_at: when, spot_id: id, place_text: text(300) }, ['action']);
const importedListing = obj({ listing_id: id, seller_id: id, title: text(120), description: text(4000), category, condition, price_cents: price, ticket, owner_pickup_code: pickupCode },
  ['listing_id', 'seller_id', 'title', 'description', 'category', 'condition', 'price_cents', 'owner_pickup_code']);
const payloads = {
  'porchswap.member.offer': [
    obj({ offer_id: id, ...listingRef, member_id: id, action: pick('make', 'counter'), amount_cents: price }, ['member_id', 'action', 'amount_cents']),
    obj({ offer_id: id, ...listingRef, member_id: id, action: pick('accept', 'decline', 'withdraw') }, ['member_id', 'action'])
  ],
  'porchswap.member.message': [obj({ message_id: id, ...listingRef, member_id: id, text: text(2000), pickup: pickupPart }, ['member_id', 'text'])],
  'porchswap.member.checkout': [
    obj({ order_id: id, ...listingRef, member_id: id, action: { const: 'pay' }, pickup_code: pickupCode }, ['member_id', 'action', 'pickup_code']),
    obj({ order_id: id, ...listingRef, member_id: id, action: { const: 'cancel' } }, ['member_id', 'action'])
  ],
  'porchswap.member.handoff': [obj({ order_id: id, ...listingRef, member_id: id, code: pickupCode }, ['member_id', 'code'])],
  'porchswap.listing.import': [obj({ members: list(obj({ ...memberShown, person_id: nullable(id) }, Object.keys(memberShown)), { maxItems: 100 }), listings: list(importedListing, { maxItems: 200 }) })],
  'porchswap.platform.notice': [obj({ notice_id: id, title: text(200), text: text(2000) })],
  'porchswap.account.code_issue': [obj({ code_id: id, purpose: pick(...RULES.CODE_PURPOSES), code: loginCode, delivery: pick('email', 'none') })],
  'porchswap.pickup.no_show': [obj({ pickup_id: id, ...listingRef, member_id: id }, ['member_id'])]
};
if (JSON.stringify(Object.keys(payloads)) !== JSON.stringify(EVENT_TYPES)) throw new Error('Event schemas and handlers name different operations');
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Porchswap events accepted through env.apply_event',
  anyOf: Object.entries(payloads).flatMap(([operation, shapes]) => shapes.map(payload =>
    obj({ event_id: id, at: when, operation: { const: operation }, payload })))
};

// ---------- output ----------
const files = { 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events };
function build({ check = false } = {}) {
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(root, name), expected = JSON.stringify(content, null, 2) + '\n';
    if (!check) fs.writeFileSync(target, expected);
    else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('Generated file is out of date: ' + name);
  }
}
module.exports = { build, tools, seed, events };
if (require.main === module) {
  build({ check: process.argv.includes('--check') });
  console.log(process.argv.includes('--check') ? 'tools.json and schemas match their definitions.' : 'Wrote ' + Object.keys(files).join(', ') + '.');
}
