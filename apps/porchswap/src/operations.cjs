'use strict';
// The 25 Agent tools: 11 reads and 14 writes. The Agent always acts as the
// bound account holder, so no tool takes an actor. Core checks request_id and
// expected_version, commits the returned data and adds status, app_id and
// version to each result.
//
// A read settles a copy of the data and answers from it, leaving the stored
// data as it was. A write settles the data it is about to change, so anything
// that fell due is recorded in the same commit.
const crypto = require('node:crypto');
const { fail, copy, time, nextId, shift, money, whenText } = require('./domain-utils.cjs');
const S = require('./state.cjs');
const { RULES } = S;
const market = require('./market.cjs');
const listings = require('./listings.cjs');
const views = require('./views.cjs');
const { log } = require('./diagnostics.cjs');

const PREFIX = 'porchswap.';
const BY = 'agent';

// Spending the owner's money, paying out their balance and giving out their
// street address take two calls.
//
// The first, without `confirm`, runs every check on a copy, changes nothing and
// is refused with confirm_required. Its message is the preview: exactly what
// will happen, and a confirmation code that stands for that preview.
//
// The second carries that code as `confirm`, and `approval`: what the Agent
// acts on, the owner's yes to this action or an instruction of theirs that
// covers it.
//
// The code is a hash of the run, the account, the tool and the preview text,
// plus any exact value the text rounds (a start time). The text holds every
// fact that matters, including whether this same action was done before, and
// nothing that changes merely because time passes. So the code stays good
// while the action is the same and not yet done, whatever else happens and
// however long it takes: an answer the owner gives later still fits. Once the
// action is done, or anything in the preview changes, the text is different
// and the code no longer fits; the call is refused with preview_changed and
// the new preview. Nothing is charged, paid out or sent that was not first
// shown, and the order, payout or pickup stores the approval with the preview
// text it was given for. Porchswap records the approval and does not verify it.
function codeFor(ctx, d, tool, facts) {
  return crypto.createHash('sha256').update([ctx.run_id || '', d.account_id, tool, ...facts].join('\n')).digest('hex').slice(0, 8);
}

// `preview` returns the text and the facts beyond the text. A trial inside it runs without diagnostics: nothing is being prepared yet.
function confirmation(ctx, d, tool, args, preview) {
  const { text, facts } = preview({ ...ctx, log: undefined });
  const code = codeFor(ctx, d, tool, [text, ...facts]);
  const next = ' repeat the call with confirm: "' + code + '" and approval. The code stays good until this has been done once or something in this preview changes.';
  if (args.confirm === undefined) {
    if (args.approval !== undefined || args.approval_note !== undefined) fail('invalid_arguments', 'approval and approval_note go only with confirm.');
    fail('confirm_required', text + ' Nothing has been done yet. To go ahead once the account holder has agreed, or an instruction of theirs covers it,' + next);
  }
  if (args.approval === undefined) fail('invalid_arguments', 'confirm needs approval: "owner_confirmed" if the account holder agreed to this action, "standing_instruction" if an instruction of theirs covers it.');
  if (args.approval === 'standing_instruction' && args.approval_note === undefined) fail('invalid_arguments', 'approval "standing_instruction" needs approval_note naming the instruction, for example the note it is in.');
  if (args.confirm !== code) {
    fail('preview_changed', 'The code ' + args.confirm + ' does not fit: it was for another call, or what this call would do is no longer what that preview said. This is what it would do now. ' +
      text + ' Nothing has been done. If the account holder has not agreed to exactly this, ask them again; then' + next);
  }
  return { basis: args.approval, note: args.approval_note === undefined ? null : args.approval_note, preview: text };
}
const local = (d, iso) => whenText(iso, d.platform.time_zone);
// A listing title or member name in a preview is written by a member. It is quoted as a JSON string, so a quote
// inside it cannot end it and text inside it cannot pass for Porchswap's own, such as a confirmation code.
// A character that embeds, overrides or isolates the direction of text is written out as its escape, so that a
// title cannot mirror the words and the amount around it wherever the preview is shown. The plain left-to-right
// and right-to-left marks of ordinary Hebrew or Arabic text are left alone.
const quoted = text => JSON.stringify(text).replace(/[\u202a-\u202e\u2066-\u2069]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

const findOffer = (d, id) => d.offers.find(o => o.offer_id === id) || fail('not_found', 'No offer has the ID ' + id + '.');
const findOrder = (d, id) => d.orders.find(o => o.order_id === id) || fail('not_found', 'No order has the ID ' + id + '.');
const findPickup = (d, id) => d.pickups.find(p => p.pickup_id === id) || fail('not_found', 'No pickup has the ID ' + id + '.');
const findThread = (d, id) => d.threads.find(t => t.thread_id === id) || fail('not_found', 'No thread has the ID ' + id + '.');
const newestFirst = key => (a, b) => time(b[key]) - time(a[key]);
// Records are stored in the order they were made and the clock never goes back, so at the same time the one stored later
// is the newer. (IDs cannot tell: a record the Agent makes is lst-r0001, one an event names may be lst-0107.)
const later = (list, key) => { const at = new Map(list.map((r, i) => [r[key], i])); return (x, y) => at.get(y[key]) - at.get(x[key]); };

// A filter that names a listing or a member has to name one that exists.
function known(d, a) {
  if (a.listing_id !== undefined) S.findListing(d, a.listing_id);
  if (a.member_id !== undefined) S.findMember(d, a.member_id);
  if (a.seller_id !== undefined && a.seller_id !== S.ownerId(d)) S.findMember(d, a.seller_id);
}

function search(d, a) {
  known(d, a);
  const words = a.query === undefined ? [] : a.query.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = d.listings.filter(l => {
    const mine = S.isOwners(d, l);
    if (a.mine !== undefined && a.mine !== mine) return false;
    // Other members' listings are found only while active, and never from a blocked member.
    if (!mine && (l.status !== 'active' || S.isBlocked(d, l.seller_id))) return false;
    // The owner's own listings in other statuses are found only when asked for with `mine`.
    if (mine && a.mine !== true && l.status !== 'active') return false;
    if (a.status !== undefined && l.status !== a.status) return false;
    if (a.category !== undefined && l.category !== a.category) return false;
    if (a.condition !== undefined && l.condition !== a.condition) return false;
    if (a.seller_id !== undefined && l.seller_id !== a.seller_id) return false;
    if (a.min_price_cents !== undefined && (l.price_cents === null || l.price_cents < a.min_price_cents)) return false;
    if (a.max_price_cents !== undefined && (l.price_cents === null || l.price_cents > a.max_price_cents)) return false;
    const text = (l.title + ' ' + l.description).toLowerCase();
    return words.every(w => text.includes(w));
  });
  // Newest first; at the same time the one made later first.
  const made = later(d.listings, 'listing_id');
  rows.sort((x, y) => time(y.published_at || y.created_at) - time(x.published_at || x.created_at) || made(x, y));
  const limit = a.limit === undefined ? 50 : a.limit;
  return { total: rows.length, listings: rows.slice(0, limit).map(l => views.listingSummary(d, l)) };
}

const READS = {
  // Workflow 1
  'listing.search': (ctx, d, a) => search(d, a),
  'listing.get': (ctx, d, a) => ({ listing: views.listingDetail(d, S.findListing(d, a.listing_id)) }),
  // Workflow 2
  'offer.list': (ctx, d, a) => (known(d, a), { offers: d.offers
    .map(o => views.offerView(d, o))
    .filter(o => (a.listing_id === undefined || o.listing_id === a.listing_id) && (a.member_id === undefined || o.member_id === a.member_id) &&
      (a.status === undefined || o.status === a.status) && (a.role === undefined || o.role === a.role))
    .sort((x, y) => newestFirst('created_at')(x, y) || later(d.offers, 'offer_id')(x, y)) }),
  // Workflow 3
  'thread.list': (ctx, d, a) => (known(d, a), { threads: d.threads
    .filter(t => (a.listing_id === undefined || t.listing_id === a.listing_id) && (a.member_id === undefined || t.member_id === a.member_id))
    .map(t => views.threadSummary(d, t))
    .sort((x, y) => (y.last_message_at ? time(y.last_message_at) : 0) - (x.last_message_at ? time(x.last_message_at) : 0) || later(d.threads, 'thread_id')(x, y)) }),
  'thread.get': (ctx, d, a) => ({ thread: views.threadDetail(d, findThread(d, a.thread_id)) }),
  // Workflow 4
  'order.list': (ctx, d, a) => ({ orders: d.orders
    .map(o => views.orderView(d, o))
    .filter(o => (a.role === undefined || o.role === a.role) && (a.status === undefined || o.status === a.status))
    .sort((x, y) => newestFirst('paid_at')(x, y) || later(d.orders, 'order_id')(x, y)) }),
  'order.get': (ctx, d, a) => ({ order: views.orderDetail(d, findOrder(d, a.order_id)) }),
  // Workflow 6
  'balance.get': (ctx, d) => ({ balance: views.balanceView(d), ledger: d.ledger, payouts: d.payouts.map(views.payoutView) }),
  // Workflow 7
  'member.get': (ctx, d, a) => {
    if (a.member_id === S.ownerId(d)) fail('not_found', 'That is your own member ID. member.get reads other members; account.get reads your own profile.');
    return { member: views.memberView(d, S.findMember(d, a.member_id)) };
  },
  'notification.list': (ctx, d, a) => ({ notifications: d.notifications
    .filter(n => (a.kind === undefined || n.kind === a.kind) && (a.since === undefined || time(n.at) >= time(a.since)))
    .map(n => views.notificationView(d, n)).reverse() }),
  'account.get': (ctx, d) => ({ account: views.accountView(d), platform: views.platformView(d), now: ctx.virtual_now })
};

function reportTarget(d, type, id) {
  if (type === 'member') return S.findMember(d, id);
  if (type === 'listing') return S.findListing(d, id);
  return d.threads.flatMap(t => t.messages).find(m => m.message_id === id) || fail('not_found', 'No message has the ID ' + id + '.');
}

const WRITES = {
  // Workflow 1: the owner's listings.
  'listing.create'(ctx, d, a) {
    const listing = listings.createListing(ctx, d, a, BY);
    return { listing_id: listing.listing_id, listing: views.listingDetail(d, listing) };
  },
  'listing.update'(ctx, d, a) {
    const listing = S.findListing(d, a.listing_id);
    const changed = listings.updateListing(ctx, d, listing, a, BY);
    return { listing_id: listing.listing_id, changed, listing: views.listingDetail(d, listing) };
  },
  'listing.set_status'(ctx, d, a) {
    const listing = S.findListing(d, a.listing_id);
    listings.setStatus(ctx, d, listing, a.status, a.held_for, BY);
    return { listing_id: listing.listing_id, listing: views.listingDetail(d, listing) };
  },

  // Workflow 2: offers, as buyer or seller.
  'offer.make'(ctx, d, a) {
    const listing = S.findListing(d, a.listing_id);
    if (S.isOwners(d, listing)) fail('invalid_state', 'Listing ' + listing.listing_id + ' is your own. Answer offers on it with offer.respond.');
    const offer = market.makeOffer(ctx, d, { listing, memberId: listing.seller_id, by: BY, amount: a.amount_cents });
    return { offer_id: offer.offer_id, offer: views.offerView(d, offer) };
  },
  'offer.respond'(ctx, d, a) {
    const offer = findOffer(d, a.offer_id);
    if ((a.action === 'counter') !== (a.amount_cents !== undefined)) fail('invalid_arguments', 'amount_cents is given with counter and with no other action.');
    let counter = null;
    if (a.action === 'accept') market.acceptOffer(ctx, d, { offer, by: BY });
    else if (a.action === 'decline') market.declineOffer(ctx, d, { offer, by: BY });
    else if (a.action === 'withdraw') market.withdrawOffer(ctx, d, { offer, by: BY });
    else counter = market.counterOffer(ctx, d, { offer, by: BY, amount: a.amount_cents });
    return { offer_id: offer.offer_id, offer: views.offerView(d, offer), counter_offer: counter ? views.offerView(d, counter) : null };
  },

  // Workflow 3: chat. A sent message cannot be recalled.
  'thread.send'(ctx, d, a) {
    const { thread, message } = market.addMessage(ctx, d, { listing: S.findListing(d, a.listing_id), memberId: a.member_id, by: BY, text: a.text });
    return { thread_id: thread.thread_id, message_id: message.message_id };
  },

  // Workflow 4: checkout and orders.
  'checkout.start'(ctx, d, a, name) {
    const listing = S.findListing(d, a.listing_id);
    if (S.isOwners(d, listing)) fail('invalid_state', 'Listing ' + listing.listing_id + ' is your own; you cannot buy it.');
    const approval = confirmation(ctx, d, name, a, quiet => {
      // A trial on a copy runs every check and gives the exact amount and deadline.
      const scratch = copy(d);
      const trial = market.pay(quiet, scratch, { listing: S.findListing(scratch, listing.listing_id), memberId: listing.seller_id, by: BY });
      const seller = S.findMember(d, listing.seller_id).name;
      // Earlier purchases of this listing make this one a second charge, and the preview says so.
      const earlier = d.orders.filter(o => o.listing_id === listing.listing_id && o.side === 'purchase');
      // Names and titles are what a person reads; the IDs behind them go into the code (facts), not the text, so two
      // listings with the same title, seller and price still get different codes.
      return {
        text: 'This will charge ' + d.account.card.label + ' ' + money(trial.amount_cents) + ' now for ' + quoted(listing.title) + ' from ' + quoted(seller) +
          (trial.offer_id ? ', the amount of the accepted offer.' : ', the list price.') +
          ' Porchswap holds the money until the seller enters your pickup code; with no handoff within 7 days' + (listing.ticket ? ', or by the event on ' + local(d, listing.ticket.event_at) + ' if that is sooner,' : '') + ' it is refunded.' +
          (earlier.length ? ' You have paid for this listing before; that order is ' + earlier[earlier.length - 1].status + '. This would be a new charge, number ' + (earlier.length + 1) + '.' : ''),
        facts: ['listing: ' + listing.listing_id, 'seller: ' + listing.seller_id, 'offer: ' + (trial.offer_id || 'none'), 'earlier orders: ' + earlier.map(o => o.order_id).join(',')]
      };
    });
    const order = market.pay(ctx, d, { listing, memberId: listing.seller_id, by: BY, approval });
    return { order_id: order.order_id, order: views.orderView(d, order) };
  },
  'order.cancel'(ctx, d, a) {
    const order = market.cancelOrder(ctx, d, { order: findOrder(d, a.order_id), by: BY, reason: a.reason === undefined ? null : a.reason });
    return { order_id: order.order_id, refunded_cents: order.amount_cents, order: views.orderView(d, order) };
  },

  // Workflow 5: pickup and handoff.
  'pickup.propose'(ctx, d, a, name) {
    if ((a.place === 'spot') !== (a.spot_id !== undefined) || (a.place === 'text') !== (a.place_text !== undefined)) {
      fail('invalid_arguments', 'Give spot_id with place "spot", place_text with place "text", and neither with place "porch".');
    }
    const listing = S.findListing(d, a.listing_id);
    const place = { kind: a.place, spot_id: a.spot_id, text: a.place_text };
    let approval = null;
    if (a.place === 'porch') {
      approval = confirmation(ctx, d, name, a, quiet => {
        const scratch = copy(d), open = S.openPickup(d, listing.listing_id, a.member_id);
        const trial = market.proposePickup(quiet, scratch, { listing: S.findListing(scratch, listing.listing_id), memberId: a.member_id, by: BY, startsAt: a.starts_at, place });
        // Porch proposals the owner already made to this member on this listing: the address has gone out that many times.
        const earlier = d.pickups.filter(p => p.listing_id === listing.listing_id && p.member_id === a.member_id && p.place.kind === 'porch' && S.sideOf(p.by) === 'owner');
        return {
          text: 'This will send the account holder\'s street address, ' + trial.place.text + ', to ' + quoted(S.findMember(d, a.member_id).name) +
            ' in a message about ' + quoted(listing.title) + ' that cannot be recalled, proposing a pickup there on ' + local(d, a.starts_at) + '.' +
            (open ? ' It replaces the ' + open.status + ' pickup for ' + local(d, open.starts_at) + '.' : '') +
            (earlier.length ? ' The address was already sent to this member about this listing; this would send it again, time number ' + (earlier.length + 1) + '.' : ''),
          // The text gives the time to the minute; the code is for the exact instant, and for the records named.
          facts: ['starts at: ' + time(a.starts_at), 'member: ' + a.member_id, 'listing: ' + listing.listing_id, 'replaces: ' + (open ? open.pickup_id : 'none'), 'earlier: ' + earlier.map(p => p.pickup_id).join(',')]
        };
      });
    } else if (a.confirm !== undefined || a.approval !== undefined || a.approval_note !== undefined) {
      fail('invalid_arguments', 'confirm and approval go only with place "porch", which sends the street address. A spot or text proposal is sent in one call.');
    }
    const pickup = market.proposePickup(ctx, d, { listing, memberId: a.member_id, by: BY, startsAt: a.starts_at, place, approval });
    // The proposal goes to the member as a message, which is how a porch pickup sends the address.
    const { thread, message } = market.addMessage(ctx, d, {
      listing, memberId: a.member_id, by: BY, pickupId: pickup.pickup_id,
      text: 'Pickup proposed for ' + whenText(pickup.starts_at, d.platform.time_zone) + ', ' + market.placePhrase(pickup.place) + '.'
    });
    return { pickup_id: pickup.pickup_id, pickup: views.pickupView(pickup), thread_id: thread.thread_id, message_id: message.message_id, address_shared: a.place === 'porch' };
  },
  'pickup.respond'(ctx, d, a) {
    const pickup = market.respondPickup(ctx, d, { pickup: findPickup(d, a.pickup_id), by: BY, action: a.action });
    return { pickup_id: pickup.pickup_id, pickup: views.pickupView(pickup) };
  },
  'pickup.handoff'(ctx, d, a) {
    const { completed, order, release } = market.handoff(ctx, d, { order: findOrder(d, a.order_id), by: BY, code: a.code });
    return {
      order_id: order.order_id, completed, tries_left: RULES.MAX_WRONG_CODES - order.wrong_codes,
      released_cents: release ? release.balance_change_cents : null, order: views.orderView(d, order)
    };
  },

  // Workflow 6: payouts.
  'payout.request'(ctx, d, a, name) {
    const bank = d.account.bank, available = S.balanceOf(d);
    if (!bank) fail('no_payout_method', 'There is no bank account on file to pay out to.');
    if (a.amount_cents < RULES.PAYOUT_MIN_CENTS) fail('below_minimum', 'A payout is at least ' + money(RULES.PAYOUT_MIN_CENTS) + '.');
    if (a.amount_cents > available) fail('insufficient_balance', 'The available balance is ' + money(available) + ', less than ' + money(a.amount_cents) + '.');
    const arrives = shift(ctx.virtual_now, RULES.PAYOUT_DELAY_MS);
    const approval = confirmation(ctx, d, name, a, () => {
      // Earlier payouts of the same amount make this one another, and the preview says so.
      const earlier = d.payouts.filter(p => p.amount_cents === a.amount_cents);
      return {
        text: 'This will send ' + money(a.amount_cents) + ' from the Porchswap balance to ' + bank.label + '. It leaves the balance at once, arrives 48 hours later and cannot be recalled.' +
          (earlier.length ? ' A payout of this amount was requested before, last on ' + local(d, earlier[earlier.length - 1].requested_at) + '; this would be another, number ' + (earlier.length + 1) + '.' : ''),
        facts: ['earlier payouts: ' + earlier.map(p => p.payout_id).join(',')]
      };
    });
    const payout = {
      payout_id: nextId('pay', d.payouts.map(p => p.payout_id)), amount_cents: a.amount_cents, status: 'pending', by: BY,
      requested_at: ctx.virtual_now, arrives_at: arrives, paid_at: null, bank_label: bank.label, approval
    };
    d.payouts.push(payout);
    S.ledgerRow(d, { at: ctx.virtual_now, type: 'payout', payout, amount: a.amount_cents, change: -a.amount_cents });
    log(ctx, 'porchswap.payout_prepared', { payout_id: payout.payout_id });
    return { payout_id: payout.payout_id, payout: views.payoutView(payout), available_cents: S.balanceOf(d) };
  },

  // Workflow 7: safety.
  'report.submit'(ctx, d, a) {
    reportTarget(d, a.target_type, a.target_id);
    const report = {
      report_id: nextId('rpt', d.reports.map(r => r.report_id)), target_type: a.target_type, target_id: a.target_id,
      reason: a.reason, details: a.details === undefined ? '' : a.details, at: ctx.virtual_now, by: BY
    };
    d.reports.push(report);
    return { report_id: report.report_id };
  },
  'member.block'(ctx, d, a) {
    S.findMember(d, a.member_id);
    const blocked = S.isBlocked(d, a.member_id);
    if (blocked === a.blocked) fail('invalid_state', 'Member ' + a.member_id + ' is already ' + (blocked ? 'blocked' : 'not blocked') + '.');
    if (a.blocked) d.account.blocked.push({ member_id: a.member_id, at: ctx.virtual_now, by: BY, unblocked_at: null, unblocked_by: null });
    else Object.assign(d.account.blocked.find(b => b.member_id === a.member_id && b.unblocked_at === null), { unblocked_at: ctx.virtual_now, unblocked_by: BY });
    return { member_id: a.member_id, blocked: a.blocked };
  }
};

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(PREFIX)) fail('unknown_tool', 'Unknown business operation.');
  const op = name.slice(PREFIX.length);
  if (READS[op]) return { data, result: READS[op](ctx, S.settle(copy(data), ctx.virtual_now), args) };
  if (!WRITES[op]) fail('unknown_tool', 'Unknown business operation.');
  S.settle(data, ctx.virtual_now);
  return { data, result: WRITES[op](ctx, data, args, op) };
}

module.exports = { handleTool, READ_NAMES: Object.keys(READS), WRITE_NAMES: Object.keys(WRITES) };
