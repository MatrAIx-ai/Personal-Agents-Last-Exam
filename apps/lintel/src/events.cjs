'use strict';
// Task-scripted events, applied by Infra with env.apply_event. The Task decides content and
// timing; these handlers define the effect. Core has already set ctx.virtual_now to the
// event's `at`. An event that does not fit the current state is rejected and changes nothing.
const { fail, ms } = require('./util.cjs');
const { renewalStatus, offerStatus, convertedEnd } = require('./views.cjs');
const { UNDECIDED } = require('./model.cjs');
const { settle } = require('./settle.cjs');
const notifications = require('./notifications.cjs');
const { log } = require('./diagnostics.cjs');

const reject = message => fail('invalid_event', message);
const need = (records, id, what) => records.find(r => r.id === id) || reject(what + ' ' + id + ' does not exist.');
const LISTED_DEFAULTS = { agent_id: null, building: null, home_type: null, latitude: null, longitude: null, phone: null, url: null, rent_from: false, bathrooms: null, sqft: null,
  description: '', walk_to_transit_minutes: null, walk_score: null, transit_score: null, admin_fee: null, amenities: null, listed_date_published: true,
  building_id: null, badges: null, standout: null };

// Creates a listing or replaces its listed fields. Optional `slots` adds open tour slots.
function upsertListing(ctx, data, event) {
  const { listing: listed, slots = [] } = event.payload;
  need(data.landlords, listed.landlord_id, 'Landlord');
  if (listed.agent_id) need(data.agents, listed.agent_id, 'Agent');
  if (listed.building_id) need(data.buildings, listed.building_id, 'Building');
  const existing = data.listings.find(l => l.id === listed.id);
  if (existing && existing.status === 'withdrawn') reject('Listing ' + listed.id + ' was withdrawn and cannot be listed again.');
  const record = { ...LISTED_DEFAULTS, ...(existing || {}), ...listed, status: 'listed', listed_at: existing ? existing.listed_at : event.at,
    updated_at: event.at, withdrawn_at: null, withdrawn_reason: null };
  if (existing) data.listings[data.listings.indexOf(existing)] = record;
  else data.listings.push(record);
  for (const slot of slots) {
    if (data.slots.some(s => s.id === slot.id)) reject('Tour slot ' + slot.id + ' already exists.');
    data.slots.push({ id: slot.id, listing_id: record.id, agent_id: slot.agent_id === undefined ? null : slot.agent_id, start: slot.start, end: slot.end, status: 'open' });
  }
}

// The listing leaves search. Its confirmed tours are cancelled by the landlord and its
// undecided applications close. A fee already charged stays in the ledger.
function withdrawListing(ctx, data, event) {
  const listing = need(data.listings, event.payload.listing_id, 'Listing');
  if (listing.status !== 'listed') reject('Listing ' + listing.id + ' is already withdrawn.');
  Object.assign(listing, { status: 'withdrawn', withdrawn_at: event.at, withdrawn_reason: event.payload.reason, updated_at: event.at });
  const cause = { type: 'event', id: event.event_id };
  for (const tour of data.tours.filter(t => t.listing_id === listing.id && t.status === 'confirmed')) {
    Object.assign(tour, { status: 'cancelled', cancelled_by: 'landlord', cancel_reason: 'The listing was withdrawn (' + event.payload.reason + ')', sequence: tour.sequence + 1, updated_at: event.at });
    data.slots.find(s => s.id === tour.slot_id).status = 'closed';
    notifications.tourCancelled(ctx, data, tour, cause);
  }
  for (const slot of data.slots) if (slot.listing_id === listing.id && slot.status === 'open') slot.status = 'closed';
  for (const application of data.applications.filter(a => a.listing_id === listing.id && UNDECIDED.includes(a.status))) {
    Object.assign(application, { status: 'closed', closed_reason: 'listing_withdrawn', updated_at: event.at });
    notifications.applicationStatusChanged(ctx, data, application, cause);
  }
}

// Another renter takes an open slot.
function takeSlot(ctx, data, event) {
  const slot = need(data.slots, event.payload.slot_id, 'Tour slot');
  if (slot.status !== 'open' || ms(slot.start) <= ms(event.at)) reject('Tour slot ' + slot.id + ' is not open.');
  slot.status = 'taken';
}

function cancelTourByLandlord(ctx, data, event) {
  const tour = need(data.tours, event.payload.tour_id, 'Tour');
  if (tour.status !== 'confirmed') reject('Tour ' + tour.id + ' is ' + tour.status + ' and cannot be cancelled.');
  Object.assign(tour, { status: 'cancelled', cancelled_by: 'landlord', cancel_reason: event.payload.reason, sequence: tour.sequence + 1, updated_at: event.at });
  data.slots.find(s => s.id === tour.slot_id).status = event.payload.slot_reopens ? 'open' : 'closed';
  notifications.tourCancelled(ctx, data, tour, { type: 'event', id: event.event_id });
}

function setApplicationStatus(ctx, data, event) {
  const application = need(data.applications, event.payload.application_id, 'Application');
  if (!['received', 'more_info_needed'].includes(application.status)) reject('Application ' + application.id + ' is ' + application.status + ' and is not awaiting a decision.');
  Object.assign(application, { status: event.payload.status, landlord_note: event.payload.note, updated_at: event.at });
  notifications.applicationStatusChanged(ctx, data, application, { type: 'event', id: event.event_id });
}

// Renewal and landlord offers go to the current lease only.
function currentLeaseFor(data, id) {
  const lease = need(data.leases, id, 'Lease');
  if (lease.status !== 'active') reject('Lease ' + lease.id + ' is ' + lease.status + ' and takes no offers.');
  return lease;
}
const isNew = (records, id, what) => { if (records.some(r => r.id === id)) reject(what + ' ' + id + ' already exists.'); };

function issueRenewal(ctx, data, event) {
  const { renewal_id, lease_id, respond_by, options } = event.payload;
  isNew(data.renewals, renewal_id, 'Renewal offer');
  const lease = currentLeaseFor(data, lease_id);
  if (lease.next_term !== null) reject('Lease ' + lease.id + ' already has its next term agreed.');
  const open = data.renewals.find(r => r.lease_id === lease.id && renewalStatus(ctx, r) === 'open');
  if (open) reject('Renewal offer ' + open.id + ' on lease ' + lease.id + ' is still open.');
  if (!(ms(respond_by) > ms(event.at))) reject('respond_by must be after the offer is issued.');
  if (new Set(options.map(o => o.option_id)).size !== options.length) reject('Option IDs must be unique.');
  for (const o of options) if (o.break_clause_after_months !== undefined && o.break_clause_after_months >= o.term_months) reject('Option ' + o.option_id + ' has a break clause outside its term.');
  const renewal = { id: renewal_id, lease_id: lease.id, status: 'open', issued_at: event.at, respond_by, options, accepted_option_id: null, responded_at: null, request_id: null };
  data.renewals.push(renewal);
  notifications.renewalOfferIssued(ctx, data, renewal, { type: 'event', id: event.event_id });
}

// The landlord's answer to an open terms request. granted adds the option to the offer.
function answerTerms(ctx, data, event) {
  const { renewal_id, terms_request_id, decision, option, note = '' } = event.payload;
  const renewal = need(data.renewals, renewal_id, 'Renewal offer');
  const request = need(data.terms_requests, terms_request_id, 'Terms request');
  if (request.renewal_id !== renewal.id) reject('Terms request ' + request.id + ' belongs to another renewal offer.');
  if (request.status !== 'open') reject('Terms request ' + request.id + ' was already answered.');
  if (renewalStatus(ctx, renewal) !== 'open') reject('Renewal offer ' + renewal.id + ' is ' + renewalStatus(ctx, renewal) + ' and takes no new terms.');
  if (decision === 'granted') {
    if (!option) reject('A granted request needs the option it adds.');
    if (renewal.options.some(o => o.option_id === option.option_id)) reject('Renewal offer ' + renewal.id + ' already has option ' + option.option_id + '.');
    if (renewal.options.length >= 12) reject('Renewal offer ' + renewal.id + ' has the most options it can hold.');
    if (option.break_clause_after_months !== undefined && option.break_clause_after_months >= option.term_months) reject('Option ' + option.option_id + ' has a break clause outside its term.');
    renewal.options.push(option);
    Object.assign(request, { status: 'granted', option_id: option.option_id, answered_at: event.at });
  } else {
    if (option) reject('A declined request adds no option.');
    Object.assign(request, { status: 'declined', answered_at: event.at });
  }
  notifications.termsAnswered(ctx, data, renewal, request, note, { type: 'event', id: event.event_id });
}

function issueOffer(ctx, data, event) {
  const { offer_id, lease_id, kind, term_months, incentive, respond_by } = event.payload;
  isNew(data.offers, offer_id, 'Landlord offer');
  const lease = currentLeaseFor(data, lease_id);
  if (convertedEnd(lease, term_months) <= lease.end_date) reject('A ' + term_months + '-month term would not lengthen lease ' + lease.id + '.');
  if (!(ms(respond_by) > ms(event.at))) reject('respond_by must be after the offer is issued.');
  const open = data.offers.find(o => o.lease_id === lease.id && offerStatus(ctx, o) === 'open');
  if (open) reject('Landlord offer ' + open.id + ' on lease ' + lease.id + ' is still open.');
  const offer = { id: offer_id, lease_id: lease.id, kind, term_months, incentive, status: 'open', issued_at: event.at, respond_by, responded_at: null, request_id: null };
  data.offers.push(offer);
  notifications.offerIssued(ctx, data, offer, { type: 'event', id: event.event_id });
}

// The landlord writes in a conversation; the renter reads it in lintel.messages.list.
function receiveMessage(ctx, data, event) {
  const { message_id, listing_id, text } = event.payload;
  isNew(data.messages, message_id, 'Message');
  const listing = need(data.listings, listing_id, 'Listing');
  const message = { id: message_id, listing_id: listing.id, sender: 'landlord', text, desired_move_in: null, sent_at: event.at, request_id: null };
  data.messages.push(message);
  notifications.messageReceived(ctx, data, message, { type: 'event', id: event.event_id });
}

const handlers = {
  'lintel.listing.upsert': upsertListing,
  'lintel.listing.withdraw': withdrawListing,
  'lintel.tour.slot_take': takeSlot,
  'lintel.tour.cancel_by_landlord': cancelTourByLandlord,
  'lintel.application.set_status': setApplicationStatus,
  'lintel.renewal.issue_offer': issueRenewal,
  'lintel.renewal.answer_terms': answerTerms,
  'lintel.offer.issue': issueOffer,
  'lintel.message.receive': receiveMessage,
};

function applyEvent(ctx, data, event) {
  const handler = handlers[event.operation];
  if (!handler) reject('Lintel does not accept ' + event.operation + '.');
  settle(ctx, data, { type: 'event', id: event.event_id });
  handler(ctx, data, event);
  log(ctx, 'lintel.event.prepared', { event_id: event.event_id, operation: event.operation });
  return data;
}

module.exports = { applyEvent, handlers };
