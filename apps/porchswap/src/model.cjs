'use strict';
// Record consistency. Core runs validateSeed on a task's history at
// env.load_seed and again on the whole state after every tool call and event,
// so a state these checks reject is never committed. The checks look at what
// is stored, not at what has fallen due since: an offer stored as pending
// after its expires_at is valid, and reads show it as expired.
const { fail, copy, time, knownZone, references } = require('./domain-utils.cjs');
const S = require('./state.cjs');
const { RULES } = S;
const { missing } = require('./listings.cjs');

const bad = message => fail('invalid_seed', message);

function distinct(ids, what) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) bad('Duplicate ' + what + ' ID ' + id + '.');
    seen.add(id);
  }
  return seen;
}

function ordered(rows, key, where) {
  rows.forEach((row, i) => { if (i && time(row[key]) < time(rows[i - 1][key])) bad(where + ' must be in time order.'); });
}

// Both IDs exist, and on a member's listing the member is its seller.
function checkKey(data, record, where) {
  const listing = data.listings.find(l => l.listing_id === record.listing_id) || bad(where + 'unknown listing ' + record.listing_id + '.');
  if (!data.members.some(m => m.member_id === record.member_id)) bad(where + 'unknown member ' + record.member_id + '.');
  if (!S.isOwners(data, listing) && listing.seller_id !== record.member_id) bad(where + 'on a member\'s listing the other party is its seller, ' + listing.seller_id + '.');
  return listing;
}

function onePerKey(records, isOpen, what) {
  const seen = new Set();
  for (const r of records.filter(isOpen)) {
    const key = r.listing_id + ' / ' + r.member_id;
    if (seen.has(key)) bad('Two open ' + what + ' between the owner and the same member on one listing (' + key + '). At most one is allowed.');
    seen.add(key);
  }
}

function checkListing(data, l) {
  const where = 'Listing ' + l.listing_id + ': ', mine = S.isOwners(data, l);
  if (!mine && !data.members.some(m => m.member_id === l.seller_id)) bad(where + 'unknown seller ' + l.seller_id + '.');
  if (mine && l.owner_pickup_code !== null) bad(where + 'owner_pickup_code belongs only on another member\'s listing.');
  // The task sets the code the owner gets at checkout, so a handoff event can carry it.
  if (!mine && l.owner_pickup_code === null) bad(where + 'a member\'s listing needs owner_pickup_code, the four digits the owner gets at checkout.');
  // A draft the owner removed without ever publishing it stays as incomplete as it was.
  const unpublished = l.status === 'draft' || (l.status === 'removed' && l.published_at === null);
  if (!mine && unpublished) bad(where + 'another member\'s draft is not visible to the owner and cannot be loaded.');
  if (!unpublished) {
    const gaps = missing(l);
    if (gaps.length) bad(where + 'a published listing needs ' + gaps.join(', ') + '.');
    if ((l.category === 'event_tickets') !== (l.ticket !== null)) bad(where + 'ticket details go with the event_tickets category, and only with it.');
    if (l.published_at === null) bad(where + 'published_at is set once a listing is published.');
  } else if (l.published_at !== null) bad(where + 'a draft has no published_at.');
  if ((l.status === 'sold' || l.status === 'removed') !== (l.closed_at !== null)) bad(where + 'closed_at is set exactly when the listing is sold or removed.');
  const reasons = { sold: ['sold_on_porchswap', 'sold_elsewhere'], removed: ['removed', 'event_passed'] }[l.status] || [null];
  if (!reasons.includes(l.closed_reason)) bad(where + 'closed_reason ' + l.closed_reason + ' does not fit status ' + l.status + '.');
  if (l.status !== 'pending' && l.held_for !== null) bad(where + 'held_for is set only while the listing is pending.');
  if (l.status === 'pending') {
    if (mine ? !data.members.some(m => m.member_id === l.held_for) : (l.held_for !== null && l.held_for !== S.ownerId(data))) {
      bad(where + 'a pending listing of the owner is held for a known member; a member\'s is held for the owner, or for nobody the owner knows (null).');
    }
  }
  if (l.closed_reason === 'sold_on_porchswap' && !data.orders.some(o => o.listing_id === l.listing_id && o.status === 'completed')) bad(where + 'sold_on_porchswap needs a completed order.');
  if (mine && !l.history.length) bad(where + 'the owner\'s listing needs at least its creation in history.');
  ordered(l.history, 'at', where + 'history');
}

function checkOffer(data, o) {
  const where = 'Offer ' + o.offer_id + ': ', listing = checkKey(data, o, where);
  if (time(o.expires_at) <= time(o.created_at)) bad(where + 'expires_at must be after created_at.');
  if (o.counter_of === null) {
    if (S.sideOf(o.by) !== S.buyerSide(data, listing)) bad(where + 'the first offer comes from the buyer.');
  } else {
    const prior = data.offers.find(x => x.offer_id === o.counter_of);
    if (!prior || prior.status !== 'countered' || prior.listing_id !== o.listing_id || prior.member_id !== o.member_id) {
      bad(where + 'counter_of must name a countered offer between the same two people on the same listing.');
    }
  }
  // An accepted offer ends paid, lapsed, or declined because the seller sold or removed the listing first.
  const accepted = o.accepted_at !== null;
  if (accepted !== (o.pay_by !== null)) bad(where + 'accepted_at and pay_by are set together.');
  if (accepted !== (o.status === 'accepted' || o.status === 'lapsed' || (o.status === 'declined' && accepted && o.closed_reason !== null))) {
    bad(where + 'accepted_at and pay_by are set exactly when the offer was accepted.');
  }
  if ((o.status === 'pending' || o.status === 'accepted') !== (o.closed_at === null)) bad(where + 'closed_at is set exactly when the offer has ended.');
  if (o.closed_reason !== null && !['declined', 'expired', 'lapsed'].includes(o.status)) bad(where + 'closed_reason does not fit status ' + o.status + '.');
  if (o.order_id !== null) {
    const order = data.orders.find(x => x.order_id === o.order_id);
    if (o.status !== 'accepted' || !order || order.offer_id !== o.offer_id) bad(where + 'order_id must name the order that paid this accepted offer.');
  } else if (o.status === 'accepted' && (listing.status !== 'pending' || listing.held_for !== S.buyerId(data, listing, o.member_id))) {
    bad(where + 'an accepted, unpaid offer holds its listing for the buyer.');
  }
}

// The owner needs nobody's approval; the Agent records one for each purchase,
// payout and porch pickup it makes; nothing else carries one.
function checkApproval(record, needsOne, where) {
  if (needsOne && record.by === 'agent' ? record.approval === null : record.approval !== null) {
    bad(where + 'approval is set exactly on a purchase, payout or porch pickup made by the Agent.');
  }
}

function checkOrder(data, o) {
  const where = 'Order ' + o.order_id + ': ', listing = checkKey(data, o, where), mine = S.isOwners(data, listing);
  if ((o.side === 'sale') !== mine) bad(where + 'a sale is on the owner\'s listing and a purchase on a member\'s.');
  checkApproval(o, o.side === 'purchase', where);
  if ((o.side === 'sale') !== (o.by === 'member')) bad(where + 'the buyer pays: a member on a sale, the owner on a purchase.');
  if (time(o.handoff_by) <= time(o.paid_at)) bad(where + 'handoff_by must be after paid_at.');
  if (o.offer_id !== null) {
    const offer = data.offers.find(x => x.offer_id === o.offer_id);
    if (!offer || offer.order_id !== o.order_id || offer.listing_id !== o.listing_id || offer.member_id !== o.member_id || offer.amount_cents !== o.amount_cents) {
      bad(where + 'offer_id must name the accepted offer this order paid, at the same amount.');
    }
  }
  if ((o.status === 'held') !== (o.closed_at === null)) bad(where + 'closed_at is set exactly when the order has ended.');
  if ((o.status === 'cancelled') !== (o.cancelled_by !== null)) bad(where + 'cancelled_by is set exactly when the order was cancelled.');
  if (o.status !== 'cancelled' && o.cancel_reason !== null) bad(where + 'cancel_reason belongs to a cancelled order.');
  if (o.handoff_locked !== (o.wrong_codes >= RULES.MAX_WRONG_CODES)) bad(where + 'the handoff is locked exactly at ' + RULES.MAX_WRONG_CODES + ' wrong codes.');
  if (o.side === 'purchase' && o.pickup_code !== listing.owner_pickup_code) bad(where + 'the owner\'s pickup code is the listing\'s owner_pickup_code.');
  if (o.status === 'held' && (listing.status !== 'pending' || listing.held_for !== S.buyerId(data, listing, o.member_id))) bad(where + 'a held order holds its listing for the buyer.');
  if (o.status === 'completed' && listing.closed_reason !== 'sold_on_porchswap') bad(where + 'a completed order leaves its listing sold on Porchswap.');
}

function checkPickup(data, p) {
  const where = 'Pickup ' + p.pickup_id + ': ';
  checkKey(data, p, where);
  if (p.place.kind === 'spot' ? !data.platform.spots.some(s => s.spot_id === p.place.spot_id) : p.place.spot_id !== null) bad(where + 'spot_id names a meetup spot exactly when the place is a spot.');
  if (p.place.kind === 'porch' && S.sideOf(p.by) !== 'owner') bad(where + 'only the owner offers their porch.');
  checkApproval(p, p.place.kind === 'porch', where);
  if (S.isOpenPickup(p) !== (p.closed_at === null)) bad(where + 'closed_at is set exactly when the pickup has ended.');
  if (p.closed_reason !== null && p.status !== 'cancelled') bad(where + 'closed_reason belongs to a cancelled pickup.');
  if (p.status === 'cancelled' && p.closed_reason === null) bad(where + 'a cancelled pickup says why.');
}

// The ledger is the only record of money, so it has to agree with every order and payout.
function checkLedger(data) {
  let balance = 0;
  ordered(data.ledger, 'at', 'The ledger');
  for (const row of data.ledger) {
    const where = 'Ledger row ' + row.ledger_id + ': ';
    if ((row.type === 'payout') !== (row.payout_id !== null) || (row.type === 'payout') === (row.order_id !== null)) bad(where + 'a payout row names a payout, and every other row names an order.');
    balance += row.balance_change_cents;
    if (balance < 0) bad(where + 'the balance would be negative.');
  }
  const exact = (rows, shape, where) => {
    if (rows.length !== 1) bad(where + 'needs exactly one such row, found ' + rows.length + '.');
    for (const [key, value] of Object.entries(shape)) if (rows[0][key] !== value) bad(where + key + ' is ' + rows[0][key] + ', expected ' + value + '.');
  };
  for (const o of data.orders) {
    const rows = data.ledger.filter(r => r.order_id === o.order_id), of = type => rows.filter(r => r.type === type);
    const where = 'Order ' + o.order_id + ' and the ledger: ';
    exact(of('hold'), { at: o.paid_at, amount_cents: o.amount_cents, fee_cents: 0, balance_change_cents: 0 }, where + 'hold row: ');
    const fee = RULES.fee(o.amount_cents);
    if (o.status === 'completed') exact(of('release'), { at: o.closed_at, amount_cents: o.amount_cents, fee_cents: fee, balance_change_cents: o.side === 'sale' ? o.amount_cents - fee : 0 }, where + 'release row: ');
    if (o.status === 'cancelled' || o.status === 'expired') exact(of('refund'), { at: o.closed_at, amount_cents: o.amount_cents, fee_cents: 0, balance_change_cents: 0 }, where + 'refund row: ');
    if (rows.length !== (o.status === 'held' ? 1 : 2)) bad(where + 'a held order has one row and an ended order two.');
  }
  for (const p of data.payouts) {
    exact(data.ledger.filter(r => r.payout_id === p.payout_id), { type: 'payout', at: p.requested_at, amount_cents: p.amount_cents, fee_cents: 0, balance_change_cents: -p.amount_cents }, 'Payout ' + p.payout_id + ' and the ledger: ');
  }
  for (const row of data.ledger) {
    if (row.order_id !== null && !data.orders.some(o => o.order_id === row.order_id)) bad('Ledger row ' + row.ledger_id + ' names an unknown order.');
    if (row.payout_id !== null && !data.payouts.some(p => p.payout_id === row.payout_id)) bad('Ledger row ' + row.ledger_id + ' names an unknown payout.');
  }
}

// History is the past. A record dated after the clock would be older than the
// next thing written. Due times (expires_at, pay_by, handoff_by, a pickup's
// starts_at, arrives_at, a ticket's event_at) may of course lie ahead.
function checkClock(ctx, data) {
  const now = time(ctx.virtual_now);
  const late = (at, what) => {
    if (at !== null && time(at) > now) bad(what + ' is dated ' + at + ', after the environment clock ' + ctx.virtual_now + '. Load history with a virtual_now at or after its last record.');
  };
  for (const n of data.platform.notices) late(n.at, 'Notice ' + n.notice_id);
  for (const b of data.account.blocked) {
    late(b.at, 'The block on ' + b.member_id);
    late(b.unblocked_at, 'The end of the block on ' + b.member_id);
  }
  for (const m of data.listing_matches) late(m.at, 'A remembered listing_match');
  for (const c of data.account.login_codes) late(c.issued_at, 'Login code ' + c.code_id);
  for (const l of data.listings) {
    for (const key of ['created_at', 'published_at', 'closed_at']) late(l[key], 'Listing ' + l.listing_id + ' ' + key);
    for (const h of l.history) late(h.at, 'Listing ' + l.listing_id + ' history');
  }
  for (const o of data.offers) for (const key of ['created_at', 'accepted_at', 'closed_at']) late(o[key], 'Offer ' + o.offer_id + ' ' + key);
  for (const t of data.threads) {
    late(t.created_at, 'Thread ' + t.thread_id);
    for (const m of t.messages) late(m.at, 'Message ' + m.message_id);
  }
  for (const o of data.orders) for (const key of ['paid_at', 'closed_at']) late(o[key], 'Order ' + o.order_id + ' ' + key);
  for (const p of data.pickups) for (const key of ['created_at', 'responded_at', 'closed_at']) late(p[key], 'Pickup ' + p.pickup_id + ' ' + key);
  for (const r of data.ledger) late(r.at, 'Ledger row ' + r.ledger_id);
  for (const p of data.payouts) for (const key of ['requested_at', 'paid_at']) late(p[key], 'Payout ' + p.payout_id + ' ' + key);
  for (const r of data.reports) late(r.at, 'Report ' + r.report_id);
  for (const n of data.notifications) late(n.at, 'Notification ' + n.notification_id);
  for (const o of data.outbox) late(o.at, 'Outbox entry ' + o.outbox_id);
}

function checkAll(ctx, data) {
  references(ctx, data);
  if (!knownZone(data.platform.time_zone)) bad('platform.time_zone ' + data.platform.time_zone + ' is not a time zone name such as America/Los_Angeles.');
  checkClock(ctx, data);
  const members = distinct([S.ownerId(data), ...data.members.map(m => m.member_id)], 'member');
  distinct(data.platform.policy.map(p => p.policy_id), 'policy');
  distinct(data.platform.notices.map(n => n.notice_id), 'notice');
  distinct(data.platform.spots.map(s => s.spot_id), 'meetup spot');
  distinct(data.listings.map(l => l.listing_id), 'listing');
  distinct(data.offers.map(o => o.offer_id), 'offer');
  distinct(data.threads.map(t => t.thread_id), 'thread');
  distinct(data.threads.map(t => t.listing_id + ' / ' + t.member_id), 'thread per listing and member');
  const messages = distinct(data.threads.flatMap(t => t.messages.map(m => m.message_id)), 'message');
  distinct(data.orders.map(o => o.order_id), 'order');
  distinct(data.pickups.map(p => p.pickup_id), 'pickup');
  distinct(data.ledger.map(r => r.ledger_id), 'ledger row');
  distinct(data.payouts.map(p => p.payout_id), 'payout');
  distinct(data.reports.map(r => r.report_id), 'report');
  const notices = distinct(data.notifications.map(n => n.notification_id), 'notification');
  distinct(data.outbox.map(o => o.outbox_id), 'outbox entry');
  distinct(data.account.login_codes.map(c => c.code_id), 'login code');
  distinct(data.account.blocked.filter(b => b.unblocked_at === null).map(b => b.member_id), 'blocked member');
  for (const b of data.account.blocked) {
    if (!members.has(b.member_id) || b.member_id === S.ownerId(data)) bad('The block list names an unknown member ' + b.member_id + '.');
    if ((b.unblocked_at === null) !== (b.unblocked_by === null) || (b.unblocked_at !== null && time(b.unblocked_at) < time(b.at))) bad('The block on ' + b.member_id + ': unblocked_at and unblocked_by are set together, after the block began.');
  }
  // What each listing_match was resolved to: one entry per match, always one of the owner's listings.
  // The two parts are kept apart as written: a match on a category alone is not the match on the word "null" in that category.
  distinct(data.listing_matches.map(m => JSON.stringify([m.title_contains, m.category])), 'remembered listing_match');
  for (const m of data.listing_matches) {
    const listing = data.listings.find(l => l.listing_id === m.listing_id);
    if (!listing || !S.isOwners(data, listing)) bad('A remembered listing_match names ' + m.listing_id + ', which is not a listing of the owner.');
    if ((m.title_contains === null && m.category === null) || (m.title_contains !== null && m.title_contains !== m.title_contains.toLowerCase())) bad('A remembered listing_match keeps a lower-case title_contains, a category, or both.');
  }

  for (const m of data.members) if ((m.rating === null) !== (m.ratings_count === 0)) bad('Member ' + m.member_id + ': rating is null exactly when nobody has rated them.');
  for (const l of data.listings) checkListing(data, l);
  for (const o of data.offers) checkOffer(data, o);
  for (const o of data.orders) checkOrder(data, o);
  for (const p of data.pickups) checkPickup(data, p);
  for (const t of data.threads) {
    const where = 'Thread ' + t.thread_id + ': ';
    checkKey(data, t, where);
    if (!t.messages.length) bad(where + 'a thread has at least one message.');
    ordered(t.messages, 'at', where + 'messages');
    for (const m of t.messages) {
      if (m.pickup_id === null) continue;
      const pickup = data.pickups.find(p => p.pickup_id === m.pickup_id);
      if (!pickup || pickup.listing_id !== t.listing_id || pickup.member_id !== t.member_id) bad(where + 'message ' + m.message_id + ' names a pickup that is not on this thread.');
    }
  }
  onePerKey(data.offers, S.isOpenOffer, 'offers');
  onePerKey(data.orders, o => o.status === 'held', 'orders');
  onePerKey(data.pickups, S.isOpenPickup, 'pickups');
  distinct(data.orders.filter(o => o.status === 'held').map(o => o.listing_id), 'held order per listing');
  checkLedger(data);
  for (const p of data.payouts) {
    checkApproval(p, true, 'Payout ' + p.payout_id + ': ');
    if (p.amount_cents < RULES.PAYOUT_MIN_CENTS) bad('Payout ' + p.payout_id + ' is below the minimum.');
    if ((p.status === 'paid') !== (p.paid_at !== null) || (p.status === 'paid' && p.paid_at !== p.arrives_at)) bad('Payout ' + p.payout_id + ': paid_at is its arrives_at once paid, and null before.');
  }
  for (const r of data.reports) {
    const known = r.target_type === 'member' ? members.has(r.target_id) && r.target_id !== S.ownerId(data)
      : r.target_type === 'listing' ? data.listings.some(l => l.listing_id === r.target_id) : messages.has(r.target_id);
    if (!known) bad('Report ' + r.report_id + ' names an unknown ' + r.target_type + '.');
  }
  for (const o of data.outbox) if (!notices.has(o.notification_id)) bad('Outbox entry ' + o.outbox_id + ' names an unknown notification.');
}

// The stored records have to be consistent, and so does what they turn into
// once everything that has fallen due by the clock is applied: that is the
// state every read shows and the next write records. A history that passes
// here can therefore never make a later write fail.
function validateSeed(ctx, data) {
  checkAll(ctx, data);
  const settled = S.settle(copy(data), ctx.virtual_now);
  if (JSON.stringify(settled) === JSON.stringify(data)) return;
  try {
    checkAll(ctx, settled);
  } catch (error) {
    if (error.code !== 'invalid_seed') throw error;
    bad('After applying what has fallen due by ' + ctx.virtual_now + ': ' + error.message);
  }
}

module.exports = {
  validateSeed,
  records: data => data.listings,
  objects: data => data.listings.map(l => l.listing_id),
  references: () => []
};
