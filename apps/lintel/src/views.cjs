'use strict';
// Read models: what tools return. Anything that depends on time is derived here from
// ctx.virtual_now and never stored by a read.
const { ms, byId, addDays, today } = require('./util.cjs');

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
  return { ...listed, landlord: party(landlordOf(data, listing)), agent: party(agentFor(data, listing)), open_slots: openSlots(ctx, data, listing.id).length };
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
function leaseView(ctx, data, lease) {
  const day = today(ctx, data);
  const opens = addDays(lease.end_date, -lease.renewal_window.opens_days_before_end);
  const closes = addDays(lease.end_date, -lease.renewal_window.closes_days_before_end);
  // Until the renewal workflow lands, the only time-derived status is a fixed term that has run out.
  const ended = lease.status === 'active' && lease.next_term === null && lease.default_on_lapse === 'ends' && day > lease.end_date;
  return {
    id: lease.id, address: lease.address, landlord: party(landlordOf(data, lease)), start_date: lease.start_date, end_date: lease.end_date,
    rent: lease.rent, deposit: lease.deposit, notice_period_days: lease.notice_period_days, break_clause: lease.break_clause,
    early_termination_fee: lease.early_termination_fee, renewal_window: { opens_on: opens, closes_on: closes, open_now: day >= opens && day <= closes },
    default_on_lapse: lease.default_on_lapse, month_to_month_rent: lease.month_to_month_rent, status: ended ? 'ended' : lease.status,
    next_term: lease.next_term, text: lease.text,
  };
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

const notificationView = n => ({ id: n.id, kind: n.kind, created_at: n.created_at, source_object: n.source_object, title: n.title, text: n.text });

module.exports = { party, landlordOf, agentFor, started, openSlots, listingView, slotView, tourStatus, tourView, missingDocuments, applicationView,
  feeCover, ledgerView, currentLease, leaseView, upcomingRent, notificationView };
