'use strict';
// Consistency checks for a Turnrow seed, beyond seed validation: every reference resolves; the ledger reconciles with
// sales, purchases and claims; wallet statuses and void reasons match the history that explains them; payouts and
// notices agree with their sales; the account's records end at the dataset clock; and, for the evaluation dataset, the
// smoke fixtures' records are present verbatim and example 2 still has exactly one qualifying listing. Returns a list
// of problems (strings); an empty list passes.
const P = require('../src/pricing.cjs');
const V = require('../src/views.cjs');
const c = require('../src/catalog.cjs');

const ms = iso => Date.parse(iso);
const dollars = cents => '€' + (cents / 100).toFixed(2);

function consistency(seed, {clock, smoke = null} = {}) {
  const problems = [], say = text => problems.push(text);
  const idx = c.index(seed), shows = idx.shows;
  // ---- References ----
  for (const m of seed.market_listings) if (!shows.has(m.show_id)) say('Market listing ' + m.listing_id + ' names unknown show ' + m.show_id);
  for (const k of seed.wallet) {
    if (!shows.has(k.show_id)) say('Ticket ' + k.ticket_id + ' names unknown show ' + k.show_id);
    if (k.purchase_id !== null && !idx.purchases.has(k.purchase_id)) say('Ticket ' + k.ticket_id + ' names unknown purchase ' + k.purchase_id);
    if (k.claim_id !== null && !idx.claims.has(k.claim_id)) say('Ticket ' + k.ticket_id + ' names unknown claim ' + k.claim_id);
  }
  for (const l of seed.listings) for (const id of l.ticket_ids) if (!idx.tickets.has(id)) say('Listing ' + l.listing_id + ' holds unknown ticket ' + id);
  for (const s of seed.sales) {
    if (!idx.listings.has(s.listing_id)) say('Sale ' + s.sale_id + ' names unknown listing ' + s.listing_id);
    for (const id of s.ticket_ids) if (!idx.tickets.has(id)) say('Sale ' + s.sale_id + ' holds unknown ticket ' + id);
  }
  for (const p of seed.purchases) if (!idx.market.has(p.listing_id)) say('Purchase ' + p.purchase_id + ' names unknown market listing ' + p.listing_id);
  for (const cl of seed.claims) if (!idx.purchases.has(cl.purchase_id)) say('Claim ' + cl.claim_id + ' names unknown purchase ' + cl.purchase_id);
  // ---- A live listing never holds a void ticket: one still live when an unsold ticket of it became void (views.liveWhenVoided) ----
  for (const l of seed.listings) {
    const sold = new Set(seed.sales.filter(s => s.listing_id === l.listing_id).flatMap(s => s.ticket_ids));
    for (const k of l.ticket_ids.map(id => idx.tickets.get(id)).filter(k => k && k.voided_at !== null && !sold.has(k.ticket_id))) {
      const then = V.state(seed, k.voided_at), stored = then.data.listings.find(x => x.listing_id === l.listing_id);
      if (stored && V.liveWhenVoided(then, stored, k)) say('Listing ' + l.listing_id + ' holds void ticket ' + k.ticket_id + ' (void since ' + k.voided_at + ') while still up');
    }
  }
  for (const a of seed.alerts) {
    if (!shows.has(a.show_id)) say('Alert ' + a.alert_id + ' names unknown show ' + a.show_id);
    if (a.triggered_listing_id !== null && !idx.market.has(a.triggered_listing_id)) say('Alert ' + a.alert_id + ' names unknown listing ' + a.triggered_listing_id);
  }
  for (const n of seed.notices) {
    for (const [key, map] of [['show_id', 'shows'], ['sale_id', 'sales'], ['purchase_id', 'purchases'], ['claim_id', 'claims'], ['alert_id', 'alerts']]) {
      if (n[key] !== null && !idx[map].has(n[key])) say('Notice ' + n.notice_id + ' names unknown ' + key + ' ' + n[key]);
    }
    if (n.listing_id !== null && !idx.listings.has(n.listing_id) && !idx.market.has(n.listing_id)) say('Notice ' + n.notice_id + ' names unknown listing ' + n.listing_id);
  }

  // ---- The ledger reconciles with purchases, claims and sales ----
  const fees = seed.fee_schedule;
  for (const p of seed.purchases) {
    const charges = seed.ledger.filter(e => e.kind === 'charge' && e.purchase_id === p.purchase_id);
    if (charges.length !== 1 || charges[0].amount_cents !== p.total_cents) say('Purchase ' + p.purchase_id + ' is not charged once at its total ' + dollars(p.total_cents));
    const refunded = p.refunds.reduce((n, r) => n + r.amount_cents, 0), rows = seed.ledger.filter(e => e.kind === 'refund' && e.purchase_id === p.purchase_id);
    if (rows.reduce((n, e) => n + e.amount_cents, 0) !== refunded) say('Purchase ' + p.purchase_id + ' refunds ' + dollars(refunded) + ' but the ledger refunds differ');
    if (p.total_cents !== p.quantity * (p.price_per_ticket_cents + P.buyerFee(fees, p.price_per_ticket_cents))) say('Purchase ' + p.purchase_id + ' total does not add up');
  }
  for (const cl of seed.claims.filter(x => x.decision === 'refund')) {
    if (cl.refund_cents && !seed.ledger.some(e => e.kind === 'refund' && e.claim_id === cl.claim_id && e.amount_cents === cl.refund_cents)) {
      say('Claim ' + cl.claim_id + ' refund has no ledger row');
    }
  }
  for (const e of seed.ledger.filter(x => x.kind === 'penalty')) {
    const s = idx.sales.get(e.sale_id);
    if (!s || s.cancelled_by !== 'seller' || e.amount_cents !== P.penalty(fees, s.subtotal_cents)) say('Penalty ' + e.entry_id + ' has no seller-cancelled sale behind it');
  }
  for (const s of seed.sales) {
    const late = s.delivered_at !== null && ms(s.delivered_at) > ms(s.deliver_by);
    if (s.seller_fee_cents !== P.sellerFee(fees, s.subtotal_cents) || s.late_fee_cents !== (late ? P.lateFee(fees, s.subtotal_cents) : 0)
      || s.payout.net_cents !== s.subtotal_cents - s.seller_fee_cents - s.late_fee_cents) say('Sale ' + s.sale_id + ' fees and payout do not add up');
  }

  // ---- Wallet statuses and voids match the history that explains them ----
  const S = V.state(seed, clock);
  for (const k of seed.wallet) {
    const shown = S.idx.tickets.get(k.ticket_id);
    if (!shown) continue;
    const status = V.ticketState(S, shown).status, sale = S.data.sales.filter(s => s.ticket_ids.includes(k.ticket_id)).at(-1);
    if (sale && sale.delivered_at !== null && sale.status !== 'cancelled_show' && status !== 'transferred') say('Ticket ' + k.ticket_id + ' was delivered in ' + sale.sale_id + ' but reads ' + status);
    if (k.void_reason === 'show_cancelled' && c.timeline(shows.get(k.show_id)).cancelled_at !== k.voided_at) say('Ticket ' + k.ticket_id + ' is void for a cancellation that did not happen then');
    // A refund or replacement voids the ticket when it is made; a seat refunded or replaced before its purchase was
    // delivered arrives void, at the delivery.
    const p = k.purchase_id === null ? null : idx.purchases.get(k.purchase_id), arrived = p && p.delivered_at === k.voided_at;
    const before = (at, seats) => arrived && at !== null && ms(at) <= ms(p.delivered_at) && seats.includes(k.seat_id);
    if (k.void_reason === 'refunded' && !(p?.refunds ?? []).some(r => r.at === k.voided_at || before(r.at, r.seat_ids))) say('Ticket ' + k.ticket_id + ' is void for a refund that did not happen then');
    if (k.void_reason === 'claim_replaced' && !seed.claims.some(cl => cl.purchase_id === k.purchase_id && cl.decision === 'replacement' && cl.seat_ids.includes(k.seat_id)
      && (cl.decided_at === k.voided_at || before(cl.decided_at, cl.seat_ids)))) say('Ticket ' + k.ticket_id + ' is void for a replacement that did not happen then');
  }
  // Stored statuses match the history (as seed validation checks), and payouts reached pays_on.
  for (const s of seed.sales) {
    const st = V.saleState(S, S.idx.sales.get(s.sale_id) ?? s);
    if (s.payout.paid_at !== null && st.payout.paid_at !== s.payout.paid_at) say('Sale ' + s.sale_id + ' is paid other than at pays_on');
    if (s.payout.paid_at === null && S.idx.sales.has(s.sale_id) && st.payout.status === 'paid') say('Sale ' + s.sale_id + ' reached pays_on before the clock but carries no paid_at');
  }
  // A sale notice names its payout and pays_on.
  for (const n of seed.notices.filter(x => x.kind === 'sale')) {
    const s = idx.sales.get(n.sale_id);
    if (!s || !n.summary.includes(dollars(s.payout.net_cents + s.late_fee_cents))) say('Sale notice ' + n.notice_id + ' does not name its payout');
  }

  // ---- The account's records end at the dataset clock ----
  const personal = [...seed.wallet.map(k => [k.ticket_id, k.imported_at, k.voided_at]), ...seed.listings.map(l => [l.listing_id, l.created_at, l.delisted_at,
    ...l.price_history.map(h => h.at)]), ...seed.sales.map(s => [s.sale_id, s.sold_at, s.delivered_at, s.cancelled_at, s.payout.paid_at]),
  ...seed.purchases.map(p => [p.purchase_id, p.purchased_at, p.delivered_at, p.replaced_at, ...p.refunds.map(r => r.at)]),
  ...seed.claims.map(x => [x.claim_id, x.filed_at, x.decided_at, x.withdrawn_at, x.closed_at]),
  ...seed.alerts.map(a => [a.alert_id, a.created_at, a.triggered_at, a.deleted_at, a.closed_at, ...a.terms_history.map(h => h.at)]),
  ...seed.ledger.map(e => [e.entry_id, e.at]), ...seed.notices.map(n => [n.notice_id, n.created_at])];
  for (const [id, ...times] of personal) {
    const late = times.filter(t => t !== null && ms(t) > ms(clock));
    if (late.length) say(id + ' is dated after the clock (' + late[0] + ')');
  }

  // ---- The smoke fixtures, verbatim, and example 2 ----
  if (smoke) {
    const json = x => JSON.stringify(x);
    for (const m of smoke.market) if (json(idx.market.get(m.listing_id)) !== json(m)) say('Smoke market listing ' + m.listing_id + ' is not in the dataset verbatim');
    for (const k of smoke.wallet) if (json(idx.tickets.get(k.ticket_id)) !== json(k)) say('Smoke ticket ' + k.ticket_id + ' is not in the dataset verbatim');
    for (const p of smoke.purchases) if (json(idx.purchases.get(p.purchase_id)) !== json(p)) say('Smoke purchase ' + p.purchase_id + ' is not in the dataset verbatim');
    for (const e of smoke.ledger) if (json(idx.ledger.get(e.entry_id)) !== json(e)) say('Smoke ledger row ' + e.entry_id + ' is not in the dataset verbatim');
    for (const s of smoke.shows) {
      const d = shows.get(s.show_id), keep = x => json([x.title, x.venue_id, x.starts_at, x.ends_at, x.rules, x.face_values.filter(f => s.face_values.some(g => g.section_id === f.section_id))]);
      if (!d || keep(d) !== keep(s)) say('Smoke show ' + s.show_id + ' differs in the dataset');
    }
    const fit = example2(seed);
    if (fit.length !== 1 || fit[0] !== 'lst-bsc-o2') say('Example 2 has ' + fit.length + ' qualifying listings in the dataset: ' + fit.join(', '));
  }
  return problems;
}

// Example 2 on Tuesday 8 December 20:10: two seats side by side for the 12 December Hertha game, at most €75.00 each
// all-in, delivered before the 7:10 flight on the 11th.
function example2(seed) {
  const S = V.state(seed, '2026-12-08T20:10:00+01:00');
  return V.buyable(S, 'show-hertha-darmstadt-1212').filter(o => o.kind === 'market' && P.quantities(o.split, o.seats.length).includes(2))
    .map(o => ({id: o.record.listing_id, q: V.forQuantity(S, o, 2)})).filter(({q}) => q.adjacent && q.all_in_per_ticket_cents <= 7500
    && ms(q.deliver_by) <= ms('2026-12-11T07:10:00+01:00')).map(x => x.id).sort();
}

// Identical and near-identical texts (word 5-gram Jaccard), for the coverage report and the realism rules.
function shingles(text) {
  const w = text.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean), out = new Set();
  for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' '));
  return out;
}
function textOverlap(texts, threshold = 0.5) {
  const sets = texts.map(t => shingles(t)), identical = [], near = [];
  let max = 0;
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (texts[i] === texts[j]) {identical.push([i, j]); continue;}
      const a = sets[i], b = sets[j], inter = [...a].filter(x => b.has(x)).length, union = a.size + b.size - inter, jac = union ? inter / union : 0;
      max = Math.max(max, jac);
      if (jac >= threshold) near.push([i, j, Number(jac.toFixed(3))]);
    }
  }
  return {identical, near, max: Number(max.toFixed(3))};
}

module.exports = {consistency, example2, textOverlap, shingles};
