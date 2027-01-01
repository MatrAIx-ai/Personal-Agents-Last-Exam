'use strict';
// Notifications are Lintel records, created in the same commit as the change that causes
// them. Lintel never delivers them itself and keeps no delivery status: a trusted runner
// may publish them to Mail later, and they stay readable here either way.
const { nextId, local, money, termEnd } = require('./util.cjs');
const { landlordOf, agentFor } = require('./views.cjs');
const { log } = require('./diagnostics.cjs');

// cause: { type: 'request' | 'event', id } names the write or event that produced the record.
// Titles and text are what a person reads, so they carry no record IDs: source_object (and
// listing_ids on a digest) names the records for a program.
function notify(ctx, data, kind, objectType, objectId, title, text, cause, extra = {}) {
  const id = nextId(data.notifications, 'ntf');
  data.notifications.push({ id, kind, created_at: ctx.virtual_now, source_object: { object_type: objectType, object_id: objectId }, title, text, ...extra, cause });
  log(ctx, 'lintel.notification.prepared', { notification_id: id, kind, object_id: objectId });
  return id;
}

// A listing whose landlord is not named has the catalog's "The landlord" record.
const midSentence = landlord => (landlord.kind === 'unlisted' ? landlord.name[0].toLowerCase() + landlord.name.slice(1) : landlord.name);

function tourFacts(data, tour) {
  const slot = data.slots.find(s => s.id === tour.slot_id);
  const listing = data.listings.find(l => l.id === tour.listing_id);
  const start = local(slot.start, data.timezone);
  const end = local(slot.end, data.timezone);
  const landlord = landlordOf(data, listing);
  const agent = agentFor(data, listing, slot);
  return { listing, landlord, start, end, host: agent && agent.name !== landlord.name ? agent.name + ' of ' + midSentence(landlord) : midSentence(landlord) };
}
// Free text from a landlord or task becomes one sentence, whatever punctuation it came with.
const sentence = text => (/[.!?]$/.test(text.trim()) ? text.trim() : text.trim() + '.');
const when = f => f.start.longDate + ', ' + f.start.time + ' to ' + f.end.time + ' (UTC' + f.start.offset + ')';

function tourConfirmed(ctx, data, tour, cause) {
  const f = tourFacts(data, tour);
  return notify(ctx, data, 'tour.confirmed', 'tour', tour.id,
    'Tour confirmed: ' + f.listing.address + ' on ' + f.start.shortDate + ' at ' + f.start.time,
    'Your tour of ' + f.listing.address + ' (' + f.listing.neighborhood + ') is confirmed for ' + when(f) + ', with ' + f.host +
    '. You can reschedule or cancel in Lintel until the tour starts.', cause);
}
function tourRescheduled(ctx, data, tour, cause) {
  const f = tourFacts(data, tour);
  return notify(ctx, data, 'tour.rescheduled', 'tour', tour.id,
    'Tour moved: ' + f.listing.address + ' is now on ' + f.start.shortDate + ' at ' + f.start.time,
    'Your tour of ' + f.listing.address + ' (' + f.listing.neighborhood + ') has moved to ' + when(f) + ', with ' + f.host + '.', cause);
}
function tourCancelled(ctx, data, tour, cause) {
  const f = tourFacts(data, tour);
  const who = tour.cancelled_by === 'renter' ? 'You cancelled your tour' : f.landlord.name + ' cancelled your tour';
  const why = tour.cancel_reason ? ' Reason: ' + sentence(tour.cancel_reason) : '';
  return notify(ctx, data, 'tour.cancelled', 'tour', tour.id,
    'Tour cancelled: ' + f.listing.address + ' on ' + f.start.shortDate + ' at ' + f.start.time,
    who + ' of ' + f.listing.address + ' (' + f.listing.neighborhood + ') on ' + when(f) + '.' + why, cause);
}

function applicationReceived(ctx, data, application, cover, cause) {
  const listing = data.listings.find(l => l.id === application.listing_id);
  const fee = application.fee_charged > 0
    ? 'Fee charged: ' + application.fee_charged + '.'
    : cover.covered_until
      ? 'No fee was charged: an application fee you already paid covers new applications until ' + local(cover.covered_until, data.timezone).longDate + '.'
      : cover.published ? 'This listing has no application fee.' : 'No fee was charged: this listing does not publish an application fee.';
  return notify(ctx, data, 'application.received', 'application', application.id,
    'Application received: ' + listing.address,
    'Your application for ' + listing.address + ' (' + listing.neighborhood + ') was received on ' + local(ctx.virtual_now, data.timezone).longDate +
    '. ' + fee, cause);
}
const STATUS_WORDS = { more_info_needed: 'more information needed', approved: 'approved', rejected: 'rejected', closed: 'closed' };
function applicationStatusChanged(ctx, data, application, cause) {
  const listing = data.listings.find(l => l.id === application.listing_id);
  const landlord = landlordOf(data, listing);
  const body = application.status === 'closed'
    ? 'Your application for ' + listing.address + ' was closed because the listing was withdrawn. Any fee already charged still covers other applications for its window.'
    : landlord.name + ' updated your application for ' + listing.address + ': ' + STATUS_WORDS[application.status] + '.' +
      (application.landlord_note ? ' Note: ' + sentence(application.landlord_note) : '');
  return notify(ctx, data, 'application.status_changed', 'application', application.id,
    'Application update: ' + listing.address + ' is ' + STATUS_WORDS[application.status],
    body, cause);
}

// "12 months at 1,190 a month with a break clause after 6 months"
const optionWords = o => o.term_months + ' months at ' + money(o.rent) + ' a month' +
  (o.break_clause_after_months ? ' with a break clause after ' + o.break_clause_after_months + ' months' : '');
const either = items => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ', or ' + items[items.length - 1]);
const leaseOf = (data, record) => data.leases.find(l => l.id === record.lease_id);

function renewalOfferIssued(ctx, data, renewal, cause) {
  const lease = leaseOf(data, renewal);
  return notify(ctx, data, 'renewal.offer_issued', 'renewal', renewal.id, 'Renewal offer: ' + lease.address,
    landlordOf(data, lease).name + ' sent a renewal offer for ' + lease.address + '. Options: ' + either(renewal.options.map(optionWords)) +
    '. Reply by ' + local(renewal.respond_by, data.timezone).longDate + '.', cause);
}

function termsAnswered(ctx, data, renewal, request, note, cause) {
  const lease = leaseOf(data, renewal);
  const landlord = landlordOf(data, lease).name;
  const asked = [request.term_months ? aTerm(request.term_months) + ' term' : null,
    request.break_clause_after_months ? 'a break clause after ' + request.break_clause_after_months + ' months' : null].filter(Boolean).join(' with ');
  const body = request.status === 'granted'
    ? landlord + ' added the terms you asked for to your renewal offer: ' + optionWords(renewal.options.find(o => o.option_id === request.option_id)) +
      '. Reply by ' + local(renewal.respond_by, data.timezone).longDate + '.'
    : landlord + ' declined your request for ' + asked + '. The offer\'s other options still stand until ' +
      local(renewal.respond_by, data.timezone).longDate + '.';
  return notify(ctx, data, 'renewal.terms_answered', 'renewal', renewal.id,
    'Renewal terms ' + (request.status === 'granted' ? 'agreed' : 'declined') + ': ' + lease.address,
    body + (note ? ' Note: ' + sentence(note) : ''), cause);
}

// "a 24-month", "an 18-month"
const aTerm = n => (n === 11 || n === 18 || String(n)[0] === '8' ? 'an ' : 'a ') + n + '-month';
function offerIssued(ctx, data, offer, cause) {
  const lease = leaseOf(data, offer);
  return notify(ctx, data, 'offer.issued', 'offer', offer.id, 'Offer from ' + midSentence(landlordOf(data, lease)) + ': ' + aTerm(offer.term_months) + ' lease',
    landlordOf(data, lease).name + ' offers to convert your lease at ' + lease.address + ' to ' + aTerm(offer.term_months) + ' term ending ' +
    local(termEnd(lease.start_date, offer.term_months) + 'T12:00:00Z', data.timezone).longDate +
    (offer.incentive > 0 ? ', with a credit of ' + money(offer.incentive) + ' if you accept' : '') + '. Reply by ' +
    local(offer.respond_by, data.timezone).longDate + '.', cause);
}

// A saved search has no name of its own, so a person knows it by what it looks for:
// "2 bedrooms in Eastbank, up to 1,900 a month, cats allowed".
function criteriaWords(c) {
  const beds = n => (n === 0 ? 'studios' : n + (n === 1 ? ' bedroom' : ' bedrooms'));
  const size = c.bedrooms !== undefined ? beds(c.bedrooms) : c.min_bedrooms ? c.min_bedrooms + ' or more bedrooms' : 'rentals';
  const rent = c.min_rent !== undefined && c.max_rent !== undefined ? money(c.min_rent) + ' to ' + money(c.max_rent) + ' a month'
    : c.max_rent !== undefined ? 'up to ' + money(c.max_rent) + ' a month' : c.min_rent !== undefined ? 'from ' + money(c.min_rent) + ' a month' : null;
  return [size + (c.neighborhood ? ' in ' + c.neighborhood.trim() : ''), rent, c.min_bathrooms ? c.min_bathrooms + ' or more baths' : null, c.home_type ? c.home_type + 's only' : null, c.pets ? c.pets + ' allowed' : null,
    c.move_in_by ? 'move-in by ' + local(c.move_in_by + 'T12:00:00Z', 'UTC').longDate.replace(/^\w+ /, '') : null, c.lease_months ? c.lease_months + '-month lease' : null,
    c.amenities ? 'with ' + c.amenities.map(a => a.replace(/_/g, ' ')).join(' and ') : null].filter(Boolean).join(', ');
}

function savedSearchDigest(ctx, data, search, matches, cause) {
  const lines = matches.map(m => (m.change === 'new' ? 'New: ' : 'Changed: ') + m.address + ' (' + m.neighborhood + '), ' + money(m.rent) + ' a month, ' +
    (m.bedrooms === 0 ? 'studio' : m.bedrooms + ' bedroom' + (m.bedrooms === 1 ? '' : 's')) + '.');
  const describe = criteriaWords(search.criteria);
  const count = matches.length + ' listing' + (matches.length === 1 ? '' : 's');
  return notify(ctx, data, 'saved_search.digest', 'saved_search', search.id, 'Daily digest: ' + count + ' for ' + describe,
    'New and changed listings for your saved search (' + describe + ') since ' + local(search.last_digest_at || search.created_at, data.timezone).longDate + ':\n' +
    lines.join('\n'), cause, { listing_ids: matches.map(m => m.listing_id) });
}

function messageReceived(ctx, data, message, cause) {
  const listing = data.listings.find(l => l.id === message.listing_id);
  return notify(ctx, data, 'message.received', 'message', message.id, 'New message about ' + listing.address,
    landlordOf(data, listing).name + ' wrote about ' + listing.address + ': ' + message.text, cause);
}

module.exports = { messageReceived, notify, tourConfirmed, tourRescheduled, tourCancelled, applicationReceived, applicationStatusChanged, renewalOfferIssued, termsAnswered,
  offerIssued, savedSearchDigest, optionWords };
