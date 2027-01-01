'use strict';
// Read models: what tools return. Anything that depends on time is derived here from
// ctx.virtual_now and never stored by a read.
const { ms, byId, addDays, addMonths, termEnd, today, local, nextLocalHour } = require('./util.cjs');

const party = record => (record ? { id: record.id, name: record.name } : null);
const landlordOf = (data, record) => data.landlords.find(l => l.id === record.landlord_id);

// Who shows the unit: the slot's agent, else the listing's, else the landlord's first agent.
function agentFor(data, listing, slot) {
  const id = (slot && slot.agent_id) || listing.agent_id;
  if (id) return data.agents.find(a => a.id === id) || null;
  return data.agents.filter(a => a.landlord_id === listing.landlord_id).sort(byId)[0] || null;
}

const started = (ctx, slot) => ms(slot.start) <= ms(ctx.virtual_now);
function openSlots(ctx, data, listingId) {
  return data.slots.filter(s => s.listing_id === listingId && s.status === 'open' && !started(ctx, s))
    .sort((a, b) => ms(a.start) - ms(b.start) || byId(a, b));
}

function listingView(ctx, data, listing) {
  const { landlord_id, agent_id, ...listed } = listing;
  // Whole days since the posting date the page shows; null when it shows none.
  const days = listing.listed_date_published ? Math.max(0, Math.floor((ms(ctx.virtual_now) - ms(listing.listed_at)) / 86400000)) : null;
  return { ...listed, landlord: party(landlordOf(data, listing)), agent: party(agentFor(data, listing)), open_slots: openSlots(ctx, data, listing.id).length, days_listed: days };
}

function slotView(data, slot) {
  const listing = data.listings.find(l => l.id === slot.listing_id);
  return { id: slot.id, listing_id: slot.listing_id, start: slot.start, end: slot.end, agent: party(agentFor(data, listing, slot)) };
}

// A confirmed tour reads as completed once its start has passed, whether or not a later
// write has stored that yet.
function tourStatus(ctx, data, tour) {
  const slot = data.slots.find(s => s.id === tour.slot_id);
  return tour.status === 'confirmed' && started(ctx, slot) ? 'completed' : tour.status;
}
function tourView(ctx, data, tour) {
  const slot = data.slots.find(s => s.id === tour.slot_id);
  const listing = data.listings.find(l => l.id === tour.listing_id);
  return {
    id: tour.id, listing_id: tour.listing_id, address: listing.address, slot_id: tour.slot_id, start: slot.start, end: slot.end,
    status: tourStatus(ctx, data, tour), cancelled_by: tour.cancelled_by, cancel_reason: tour.cancel_reason, sequence: tour.sequence,
    agent: party(agentFor(data, listing, slot)), quoted_at: tour.quoted_at, confirmed_at: tour.confirmed_at, updated_at: tour.updated_at,
  };
}

function missingDocuments(listing, application) {
  const attached = new Set(application.documents.map(d => d.kind));
  return listing.required_documents.filter(kind => !attached.has(kind));
}
function applicationView(data, application) {
  const listing = data.listings.find(l => l.id === application.listing_id);
  const { request_id, ...shown } = application;
  return { ...shown, address: listing.address, required_documents: listing.required_documents, missing_documents: missingDocuments(listing, application) };
}

// A paid application fee covers further applications for the window in the rules.
function feeCover(ctx, data) {
  const now = ms(ctx.virtual_now);
  const window = data.rules.application_fee_window_days * 86400000;
  const paid = data.ledger.filter(e => e.kind === 'application_fee' && e.amount > 0 && ms(e.at) <= now && now < ms(e.at) + window)
    .sort((a, b) => ms(b.at) - ms(a.at) || byId(a, b))[0];
  return paid ? { covered_by: paid.id, covered_until: new Date(ms(paid.at) + window).toISOString() } : { covered_by: null, covered_until: null };
}

const ledgerView = entry => ({ id: entry.id, kind: entry.kind, amount: entry.amount, at: entry.at, application_id: entry.application_id, description: entry.description });

const currentLease = data => data.leases.find(lease => lease.status !== 'ended') || null;

// ---- renewal, landlord offers and notice: statuses derived from the clock -----------------
const passed = (ctx, iso) => ms(iso) < ms(ctx.virtual_now);
const renewalStatus = (ctx, r) => (r.status === 'open' && passed(ctx, r.respond_by) ? 'lapsed' : r.status);
const offerStatus = (ctx, o) => (o.status === 'open' && passed(ctx, o.respond_by) ? 'expired' : o.status);
// What the lease says happens when no renewal is agreed, starting the day after the term.
function defaultAfter(lease) {
  return { default_on_lapse: lease.default_on_lapse, rent: lease.default_on_lapse === 'month_to_month' ? lease.month_to_month_rent : null, from_date: addDays(lease.end_date, 1) };
}
// The next term the default creates, or null when the tenancy simply ends.
function defaultTerm(lease) {
  if (lease.default_on_lapse !== 'month_to_month') return null;
  return { source: 'default', source_id: null, term_months: null, rent: lease.month_to_month_rent, start_date: addDays(lease.end_date, 1), end_date: null,
    break_clause_after_months: null, early_termination_fee: null };
}
// A renewal that lapsed on the clock but has not been stored yet still puts the default in place.
function nextTermOf(ctx, data, lease) {
  if (lease.next_term || lease.status !== 'active') return lease.next_term;
  const lapsed = data.renewals.some(r => r.lease_id === lease.id && r.status === 'open' && passed(ctx, r.respond_by));
  return lapsed ? defaultTerm(lease) : null;
}
const givenNotice = (data, lease) => data.notices.find(n => n.lease_id === lease.id && n.status === 'given') || null;
function leaseStatus(ctx, data, lease) {
  const day = today(ctx, data);
  if (lease.status === 'notice_given') return givenNotice(data, lease).end_date < day ? 'ended' : 'notice_given';
  if (lease.status === 'active' && nextTermOf(ctx, data, lease) === null && lease.default_on_lapse === 'ends' && day > lease.end_date) return 'ended';
  return lease.status;
}
// The lease's most recent notice, given or withdrawn, so a notice can be found and withdrawn from the lease.
function latestNotice(data, lease) {
  const notices = data.notices.filter(n => n.lease_id === lease.id);
  return notices.length ? noticeView(data, notices[notices.length - 1]) : null;
}
function leaseView(ctx, data, lease) {
  const day = today(ctx, data);
  const opens = addDays(lease.end_date, -lease.renewal_window.opens_days_before_end);
  const closes = addDays(lease.end_date, -lease.renewal_window.closes_days_before_end);
  return {
    id: lease.id, address: lease.address, landlord: party(landlordOf(data, lease)), start_date: lease.start_date, end_date: lease.end_date,
    rent: lease.rent, deposit: lease.deposit, notice_period_days: lease.notice_period_days, notice_withdrawal_days: lease.notice_withdrawal_days,
    break_clause: lease.break_clause, early_termination_fee: lease.early_termination_fee,
    renewal_window: { opens_on: opens, closes_on: closes, open_now: day >= opens && day <= closes },
    default_on_lapse: lease.default_on_lapse, month_to_month_rent: lease.month_to_month_rent, status: leaseStatus(ctx, data, lease),
    next_term: nextTermOf(ctx, data, lease), notice: latestNotice(data, lease), text: lease.text,
  };
}

function renewalView(ctx, data, renewal) {
  const lease = data.leases.find(l => l.id === renewal.lease_id);
  const { request_id, ...shown } = renewal;
  const requests = data.terms_requests.filter(t => t.renewal_id === renewal.id).map(({ request_id: _, renewal_id, ...t }) => t);
  return { ...shown, address: lease.address, status: renewalStatus(ctx, renewal), terms_requests: requests, if_unanswered: defaultAfter(lease) };
}

// The lease's term end if an offer to convert it to term_months were accepted.
const convertedEnd = (lease, months) => termEnd(lease.start_date, months);
function offerView(ctx, data, offer) {
  const lease = data.leases.find(l => l.id === offer.lease_id);
  const { request_id, ...shown } = offer;
  return { ...shown, address: lease.address, new_end_date: convertedEnd(lease, offer.term_months), status: offerStatus(ctx, offer) };
}

const withdrawableUntil = (data, notice) => {
  const lease = data.leases.find(l => l.id === notice.lease_id);
  const last = addDays(local(notice.confirmed_at, data.timezone).date, lease.notice_withdrawal_days);
  const beforeEnd = addDays(notice.end_date, -1);
  return last < beforeEnd ? last : beforeEnd;
};
function noticeView(data, notice) {
  const { request_id, ...shown } = notice;
  return { ...shown, withdrawable_until: withdrawableUntil(data, notice) };
}

// ---- saved searches -------------------------------------------------------------------------
// A listing is a pending match when it matches and was posted or changed after the search's
// last digest (or its creation). Digests are notification records; nothing else is stored.
// Editing the criteria starts it again from the edit.
const since = search => [search.created_at, search.last_digest_at, search.edited_at].filter(Boolean).reduce((a, b) => (ms(b) > ms(a) ? b : a));
function pendingMatches(data, search, matches, until = null) {
  const from = ms(since(search));
  return data.listings
    .filter(l => l.status === 'listed' && ms(l.updated_at) > from && (until === null || ms(l.updated_at) <= ms(until)) && matches(l, search.criteria))
    .sort((a, b) => ms(a.updated_at) - ms(b.updated_at) || byId(a, b))
    .map(l => ({ listing_id: l.id, address: l.address, neighborhood: l.neighborhood, rent: l.rent, bedrooms: l.bedrooms,
      change: ms(l.listed_at) > from ? 'new' : 'changed', updated_at: l.updated_at }));
}
// A digest is due at the first digest hour after the earliest pending match.
function digestDue(data, pending) {
  if (!pending.length) return null;
  return nextLocalHour(pending[0].updated_at, data.rules.digest_hour_local, data.timezone);
}
function savedSearchView(data, search, matches) {
  const current = data.listings.filter(l => l.status === 'listed' && matches(l, search.criteria)).length;
  const { request_id, ...shown } = search;
  return { ...shown, current_matches: current, pending_matches: search.status === 'active' ? pendingMatches(data, search, matches).length : 0 };
}

const favoriteView = (ctx, data, favorite) => ({ id: favorite.id, saved_at: favorite.saved_at, listing: listingView(ctx, data, data.listings.find(l => l.id === favorite.listing_id)) });
function conversationView(data, listingId) {
  const listing = data.listings.find(l => l.id === listingId);
  const messages = data.messages.filter(m => m.listing_id === listingId).sort((a, b) => ms(a.sent_at) - ms(b.sent_at) || byId(a, b))
    .map(({ listing_id, request_id, ...shown }) => shown);
  return { listing_id: listingId, address: listing.address, listing_status: listing.status, landlord: party(landlordOf(data, listing)), last_message_at: messages[messages.length - 1].sent_at, messages };
}

// Rent is due on the first of each month. Up to three dates ahead, within the current term.
function upcomingRent(ctx, data) {
  const lease = currentLease(data);
  if (!lease) return [];
  const day = today(ctx, data);
  const due = [];
  let [year, month] = day.split('-').map(Number);
  while (due.length < 3) {
    month++;
    if (month > 12) { month = 1; year++; }
    const date = year + '-' + String(month).padStart(2, '0') + '-01';
    if (date > lease.end_date) break;
    if (date >= lease.start_date) due.push({ due_date: date, amount: lease.rent });
  }
  return due;
}

const notificationView = n => ({ id: n.id, kind: n.kind, created_at: n.created_at, source_object: n.source_object, title: n.title, text: n.text, ...(n.listing_ids ? { listing_ids: n.listing_ids } : {}) });

module.exports = { party, landlordOf, agentFor, started, openSlots, listingView, slotView, tourStatus, tourView, missingDocuments, applicationView,
  feeCover, ledgerView, currentLease, leaseView, leaseStatus, upcomingRent, notificationView, passed, renewalStatus, offerStatus, defaultAfter, defaultTerm,
  nextTermOf, givenNotice, renewalView, convertedEnd, offerView, withdrawableUntil, noticeView, since, pendingMatches, digestDue, savedSearchView, favoriteView, conversationView, addMonths };
