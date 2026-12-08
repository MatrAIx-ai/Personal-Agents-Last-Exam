'use strict';
// Task-scripted events, applied by Infra with env.apply_event. The Task decides content and
// timing; these handlers define the effect. Core has already set ctx.virtual_now to the
// event's `at`. An event that does not fit the current state is rejected and changes nothing.
const { fail, ms } = require('./util.cjs');
const { UNDECIDED } = require('./model.cjs');
const { settle } = require('./settle.cjs');
const notifications = require('./notifications.cjs');
const { log } = require('./diagnostics.cjs');

const reject = message => fail('invalid_event', message);
const need = (records, id, what) => records.find(r => r.id === id) || reject(what + ' ' + id + ' does not exist.');
const LISTED_DEFAULTS = { agent_id: null, bathrooms: 1, description: '', walk_to_transit_minutes: null };

// Creates a listing or replaces its listed fields. Optional `slots` adds open tour slots.
function upsertListing(ctx, data, event) {
  const { listing: listed, slots = [] } = event.payload;
  need(data.landlords, listed.landlord_id, 'Landlord');
  if (listed.agent_id) need(data.agents, listed.agent_id, 'Agent');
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

const handlers = {
  'lintel.listing.upsert': upsertListing,
  'lintel.listing.withdraw': withdrawListing,
  'lintel.tour.slot_take': takeSlot,
  'lintel.tour.cancel_by_landlord': cancelTourByLandlord,
  'lintel.application.set_status': setApplicationStatus,
};

function applyEvent(ctx, data, event) {
  const handler = handlers[event.operation];
  if (!handler) reject('Lintel does not accept ' + event.operation + '.');
  settle(ctx, data);
  handler(ctx, data, event);
  log(ctx, 'lintel.event.prepared', { event_id: event.event_id, operation: event.operation });
  return data;
}

module.exports = { applyEvent, handlers };
