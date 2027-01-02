'use strict';
// The clock rule for writes and events. A seed may run past the run clock (the evaluation dataset does), so the bound
// account can hold records dated after the clock that the Agent cannot see. A write or event at the clock replaces
// the seeded future of the records it touches and of every account record connected to them:
// - a listing is connected to its tickets and its sales; a ticket to the listings and sales that hold it and to the
//   purchase it came from; a purchase to its tickets and claims; a claim to its purchase; a show (for show.change) to
//   every account record for it, and its own later changes;
// - each connected record is rewound to the clock (catalog.rewind): one created later is removed, and later history
//   (edits, delisting, delivery, cancellation, payout, refunds, decisions, triggers, voids) is cut;
// - ledger rows and notices dated after the clock that name a connected record are removed.
// Callers add the records a write collides with by key (a later purchase from the same market listing, a later alert
// with the same show and filters). Nothing about what was removed reaches the Agent: checks and results use the
// clock-cut view, activity rows record the state as it was at the clock, and the counts go only to ctx.log
// (*_count keys) for Infra. Core's snapshot keeps the loaded seed in initial_data.
const {instant, newId} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');

const KEYS = {tickets: 'ticket_id', listings: 'listing_id', sales: 'sale_id', purchases: 'purchase_id', claims: 'claim_id', alerts: 'alert_id'};
const LISTS = {tickets: 'wallet', listings: 'listings', sales: 'sales', purchases: 'purchases', claims: 'claims', alerts: 'alerts'};
const REWIND = {tickets: c.rewind.ticket, listings: c.rewind.listing, sales: c.rewind.sale, purchases: c.rewind.purchase, claims: c.rewind.claim,
  alerts: c.rewind.alert};

// The connected records, as sets of IDs per kind. A show with seeded changes after the clock that any connected
// record belongs to (or that the write touches, `touch`) joins the scope as a whole: its later changes are cut with
// the account's future for it, because their effects (voids, cancellations, refunds, closures) are stored on the
// account's records for that show.
const showOf = (data, kind, r) => kind === 'claims' ? data.purchases.find(p => p.purchase_id === r.purchase_id)?.show_id : r.show_id;
function closure(data, scope, t) {
  const set = Object.fromEntries(Object.keys(KEYS).map(k => [k, new Set(scope[k] ?? [])]));
  const shows = new Set(scope.shows ?? []), laterChanges = id => data.shows.find(s => s.show_id === id)?.changes.some(ch => instant(ch.at) > t);
  for (const id of scope.touch ?? []) if (laterChanges(id)) shows.add(id);
  let grew = true;
  const add = (kind, id) => {if (id !== null && id !== undefined && !set[kind].has(id)) {set[kind].add(id); grew = true;}};
  while (grew) {
    grew = false;
    for (const [kind, list] of Object.entries(LISTS)) {
      for (const r of data[list]) {
        const show = showOf(data, kind, r);
        if (shows.has(show)) add(kind, r[KEYS[kind]]);
        else if (set[kind].has(r[KEYS[kind]]) && laterChanges(show)) {shows.add(show); grew = true;}
      }
    }
    for (const l of data.listings) {
      if (set.listings.has(l.listing_id) || l.ticket_ids.some(id => set.tickets.has(id))) {add('listings', l.listing_id); l.ticket_ids.forEach(id => add('tickets', id));}
    }
    for (const s of data.sales) {
      if (set.sales.has(s.sale_id) || set.listings.has(s.listing_id) || s.ticket_ids.some(id => set.tickets.has(id))) {
        add('sales', s.sale_id); add('listings', s.listing_id); s.ticket_ids.forEach(id => add('tickets', id));
      }
    }
    for (const k of data.wallet) {
      if (set.tickets.has(k.ticket_id)) add('purchases', k.purchase_id);
      if (k.purchase_id !== null && set.purchases.has(k.purchase_id)) add('tickets', k.ticket_id);
    }
    for (const cl of data.claims) {
      if (set.claims.has(cl.claim_id)) add('purchases', cl.purchase_id);
      if (set.purchases.has(cl.purchase_id)) add('claims', cl.claim_id);
    }
  }
  return {set, shows};
}

function cut(data, now, scope) {
  const t = instant(now), {set, shows} = closure(data, scope, t);
  const counts = {later_records_count: 0, later_changes_count: 0, later_ledger_count: 0, later_notices_count: 0};
  for (const [kind, list] of Object.entries(LISTS)) {
    data[list] = data[list].flatMap(r => {
      if (!set[kind].has(r[KEYS[kind]])) return [r];
      const back = REWIND[kind](r, t);
      if (back === null) {counts.later_records_count++; return [];}
      if (JSON.stringify(back) !== JSON.stringify(r)) counts.later_changes_count++;
      return [back];
    });
  }
  for (const show of data.shows) {
    if (!shows.has(show.show_id)) continue;
    const kept = show.changes.filter(ch => instant(ch.at) <= t);
    counts.later_changes_count += show.changes.length - kept.length;
    show.changes = kept;
  }
  const named = e => set.sales.has(e.sale_id) || set.purchases.has(e.purchase_id) || set.claims.has(e.claim_id);
  const ledger = data.ledger.length, notices = data.notices.length;
  data.ledger = data.ledger.filter(e => !(instant(e.at) > t && named(e)));
  data.notices = data.notices.filter(n => !(instant(n.created_at) > t && (named(n) || set.listings.has(n.listing_id) || set.alerts.has(n.alert_id)
    || shows.has(n.show_id))));
  counts.later_ledger_count = ledger - data.ledger.length;
  counts.later_notices_count = notices - data.notices.length;
  restatus(data);
  return counts;
}

// The account's sales after the clock whose match_lowest price compared against this section of the show: a change
// to other fans' listings there (a purchase from one, a market.update) changes those prices, so they are replaced.
function laterSectionSales(data, now, showId, sectionId) {
  const t = instant(now), seat = id => data.wallet.find(k => k.ticket_id === id)?.seat_id ?? '';
  return data.sales.filter(s => s.show_id === showId && instant(s.sold_at) > t).filter(s => {
    const l = data.listings.find(x => x.listing_id === s.listing_id);
    const terms = l && l.price_history.filter(h => instant(h.at) <= instant(s.sold_at)).at(-1);
    return terms && terms.pricing === 'match_lowest' && seat(l.ticket_ids[0]).split('-')[0] === sectionId;
  }).map(s => s.sale_id);
}

// An ID for a record the write or event creates. It is derived from the request (or event) and made unique against
// the records that exist at the clock only, so a later seeded record can never change it; a later record that holds
// the same ID is replaced (callers pass the ID in their cut scope, and ledger rows are dropped here).
const ID_LISTS = {listings: ['listings', 'market_listings'], purchases: ['purchases'], claims: ['claims'], alerts: ['alerts'], ledger: ['ledger']};
const ID_KEYS = {listings: 'listing_id', market_listings: 'listing_id', purchases: 'purchase_id', claims: 'claim_id', alerts: 'alert_id', ledger: 'entry_id'};
function freshId(data, now, kind, prefix, key) {
  const view = c.visible(data, now);
  const taken = new Set(ID_LISTS[kind].flatMap(list => (list === 'market_listings' ? data : view)[list].map(r => r[ID_KEYS[list]])));
  const id = newId(prefix, data.account_id, key, taken);
  // In place, so a caller's data.ledger.push(...) that evaluates this ID keeps its array.
  if (kind === 'ledger') {const at = data.ledger.findIndex(e => e.entry_id === id); if (at >= 0) data.ledger.splice(at, 1);}
  return id;
}

// Stored statuses follow the stored history (catalog.*Status); recompute them after any change to it.
function restatus(data) {
  const shows = new Map(data.shows.map(s => [s.show_id, s]));
  for (const l of data.listings) l.status = c.listingStatus(l, data.sales.filter(s => s.listing_id === l.listing_id), shows.get(l.show_id));
  for (const s of data.sales) s.status = c.saleStatus(s);
  for (const p of data.purchases) p.status = c.purchaseStatus(p, data.claims);
  for (const cl of data.claims) cl.status = c.claimStatus(cl);
  for (const a of data.alerts) a.status = c.alertStatus(a);
}

module.exports = {cut, restatus, freshId, laterSectionSales};
