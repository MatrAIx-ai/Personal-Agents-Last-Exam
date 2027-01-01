'use strict';
// What a valid Lintel account looks like beyond the JSON schema: references, dates and the
// invariants that every tool and event must preserve. Core runs validateSeed on history a
// Task loads and again on the data after every call, so a broken transition cannot commit.
const { fail, ms, isDate, validTimeZone } = require('./util.cjs');

// Every collection of ID-bearing records. One record, one object ID.
const COLLECTIONS = ['landlords', 'agents', 'buildings', 'listings', 'slots', 'tours', 'applications', 'ledger', 'lease_templates', 'leases',
  'renewals', 'terms_requests', 'offers', 'notices', 'saved_searches', 'favorites', 'messages', 'notifications'];
const UNDECIDED = ['draft', 'received', 'more_info_needed'];
const SUBMITTED = ['received', 'more_info_needed', 'approved', 'rejected'];
const SOURCE_COLLECTION = { tour: 'tours', application: 'applications', renewal: 'renewals', offer: 'offers', saved_search: 'saved_searches', message: 'messages' };

const records = data => COLLECTIONS.flatMap(name => data[name]);
const objects = data => records(data).map(record => record.id);
const invalid = message => fail('invalid_seed', message);

function validateSeed(ctx, data) {
  const owner = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!owner || !account) invalid('Account and owner must exist in the supplied binding.');
  if (!validTimeZone(data.timezone)) invalid('Unknown time zone ' + data.timezone + '.');

  const ids = new Map(COLLECTIONS.map(name => [name, new Set(data[name].map(r => r.id))]));
  const all = objects(data);
  if (new Set(all).size !== all.length) invalid('Record IDs must be unique across the account.');
  const has = (name, id) => ids.get(name).has(id);
  const need = (name, id, what) => { if (!has(name, id)) invalid(what + ' refers to missing ' + name.replace(/s$/, '').replace('_', ' ') + ' ' + id + '.'); };
  const optional = (name, id, what) => { if (id !== null) need(name, id, what); };
  const ordered = (...times) => times.every((t, i) => i === 0 || ms(times[i - 1]) <= ms(t));

  for (const agent of data.agents) need('landlords', agent.landlord_id, 'Agent ' + agent.id);

  const listings = new Map(data.listings.map(l => [l.id, l]));
  for (const l of data.listings) {
    need('landlords', l.landlord_id, 'Listing ' + l.id);
    optional('agents', l.agent_id, 'Listing ' + l.id);
    optional('buildings', l.building_id, 'Listing ' + l.id);
    if (l.available_from !== null && !isDate(l.available_from)) invalid('Listing ' + l.id + ' has an impossible available_from date.');
    if ((l.status === 'withdrawn') !== (l.withdrawn_at !== null)) invalid('Listing ' + l.id + ' must have withdrawn_at exactly when it is withdrawn.');
    if (!ordered(l.listed_at, l.updated_at)) invalid('Listing ' + l.id + ' was updated before it was listed.');
    if ((l.latitude === null) !== (l.longitude === null)) invalid('Listing ' + l.id + ' must have both coordinates or neither.');
  }

  const slots = new Map(data.slots.map(s => [s.id, s]));
  const slotTimes = new Set();
  for (const s of data.slots) {
    need('listings', s.listing_id, 'Tour slot ' + s.id);
    optional('agents', s.agent_id, 'Tour slot ' + s.id);
    if (!(ms(s.start) < ms(s.end))) invalid('Tour slot ' + s.id + ' must end after it starts.');
    const key = s.listing_id + '|' + ms(s.start);
    if (slotTimes.has(key)) invalid('Listing ' + s.listing_id + ' has two tour slots at the same time.');
    slotTimes.add(key);
  }

  // Slots are exclusive: a booked slot is held by exactly one tour that is confirmed or completed.
  const holders = new Map();
  for (const t of data.tours) {
    need('listings', t.listing_id, 'Tour ' + t.id);
    need('slots', t.slot_id, 'Tour ' + t.id);
    const slot = slots.get(t.slot_id);
    if (slot.listing_id !== t.listing_id) invalid('Tour ' + t.id + ' is on a slot of another listing.');
    if (!ordered(t.quoted_at, t.confirmed_at, t.updated_at)) invalid('Tour ' + t.id + ' has its times out of order.');
    if ((t.status === 'cancelled') !== (t.cancelled_by !== null)) invalid('Tour ' + t.id + ' must name who cancelled it exactly when it is cancelled.');
    if (t.status !== 'cancelled') {
      if (holders.has(t.slot_id)) invalid('Tour slot ' + t.slot_id + ' is held by two tours.');
      holders.set(t.slot_id, t.id);
      if (t.status === 'confirmed' && slot.status !== 'booked') invalid('Confirmed tour ' + t.id + ' must hold a booked slot.');
    }
  }
  for (const s of data.slots) if (s.status === 'booked' && !holders.has(s.id)) invalid('Booked tour slot ' + s.id + ' has no tour.');

  const undecided = new Set();
  for (const a of data.applications) {
    need('listings', a.listing_id, 'Application ' + a.id);
    optional('ledger', a.fee_covered_by, 'Application ' + a.id);
    if (a.desired_move_in !== null && !isDate(a.desired_move_in)) invalid('Application ' + a.id + ' has an impossible move-in date.');
    if (new Set(a.documents.map(d => d.kind + '|' + d.name)).size !== a.documents.length) invalid('Application ' + a.id + ' lists the same document twice.');
    if (!ordered(a.created_at, a.updated_at)) invalid('Application ' + a.id + ' was updated before it was created.');
    if (SUBMITTED.includes(a.status) && (a.submitted_at === null || a.fee_charged === null)) invalid('Submitted application ' + a.id + ' needs a submit time and the fee charged.');
    if (a.status === 'draft' && (a.submitted_at !== null || a.fee_charged !== null)) invalid('Draft application ' + a.id + ' cannot have been charged or submitted.');
    if ((a.status === 'closed') !== (a.closed_reason !== null)) invalid('Application ' + a.id + ' must give a reason exactly when it is closed.');
    if (UNDECIDED.includes(a.status)) {
      if (undecided.has(a.listing_id)) invalid('Listing ' + a.listing_id + ' has two open applications.');
      undecided.add(a.listing_id);
      if (listings.get(a.listing_id).status !== 'listed') invalid('Application ' + a.id + ' is still open on a withdrawn listing.');
    }
  }
  for (const entry of data.ledger) optional('applications', entry.application_id, 'Ledger entry ' + entry.id);

  let current = 0;
  for (const lease of data.leases) {
    need('landlords', lease.landlord_id, 'Lease ' + lease.id);
    need('lease_templates', lease.template_id, 'Lease ' + lease.id);
    if (!isDate(lease.start_date) || !isDate(lease.end_date) || lease.start_date >= lease.end_date) invalid('Lease ' + lease.id + ' has impossible term dates.');
    if (lease.renewal_window.opens_days_before_end < lease.renewal_window.closes_days_before_end) invalid('Lease ' + lease.id + ' has a renewal window that closes before it opens.');
    if (lease.default_on_lapse === 'month_to_month' && lease.month_to_month_rent === null) invalid('Lease ' + lease.id + ' needs a month-to-month rent for its default.');
    if (lease.next_term && (!isDate(lease.next_term.start_date) || (lease.next_term.end_date !== null && !isDate(lease.next_term.end_date)))) invalid('Lease ' + lease.id + ' has an impossible next term.');
    if (lease.status !== 'ended') current++;
  }
  if (current > 1) invalid('An account can have one current lease.');

  const renewals = new Map(data.renewals.map(r => [r.id, r]));
  for (const r of data.renewals) {
    need('leases', r.lease_id, 'Renewal offer ' + r.id);
    const options = r.options.map(o => o.option_id);
    if (new Set(options).size !== options.length) invalid('Renewal offer ' + r.id + ' repeats an option ID.');
    if (!(ms(r.issued_at) < ms(r.respond_by))) invalid('Renewal offer ' + r.id + ' must be answerable after it is issued.');
    if ((r.status === 'accepted') !== (r.accepted_option_id !== null)) invalid('Renewal offer ' + r.id + ' must name the accepted option exactly when it is accepted.');
    if (r.accepted_option_id !== null && !options.includes(r.accepted_option_id)) invalid('Renewal offer ' + r.id + ' accepted an option it does not have.');
  }
  for (const t of data.terms_requests) {
    need('renewals', t.renewal_id, 'Terms request ' + t.id);
    if (t.option_id !== null && !renewals.get(t.renewal_id).options.some(o => o.option_id === t.option_id)) invalid('Terms request ' + t.id + ' points at a missing option.');
    if ((t.status === 'granted') !== (t.option_id !== null)) invalid('Terms request ' + t.id + ' must name the option it added exactly when it is granted.');
    if ((t.status === 'open') !== (t.answered_at === null)) invalid('Terms request ' + t.id + ' must have an answer time exactly when it is answered.');
  }
  for (const lease of data.leases) {
    const next = lease.next_term;
    if (next && next.source === 'renewal') {
      const r = renewals.get(next.source_id);
      if (!r || r.lease_id !== lease.id || r.status !== 'accepted') invalid('Lease ' + lease.id + ' has a next term from a renewal offer it did not accept.');
    }
  }
  for (const o of data.offers) {
    need('leases', o.lease_id, 'Landlord offer ' + o.id);
    if (!(ms(o.issued_at) < ms(o.respond_by))) invalid('Landlord offer ' + o.id + ' must be answerable after it is issued.');
    if (['accepted', 'declined'].includes(o.status) !== (o.responded_at !== null)) invalid('Landlord offer ' + o.id + ' must have a response time exactly when it was answered.');
  }
  const given = new Map();
  for (const n of data.notices) {
    need('leases', n.lease_id, 'Notice ' + n.id);
    if (!isDate(n.end_date)) invalid('Notice ' + n.id + ' has an impossible end date.');
    if ((n.status === 'withdrawn') !== (n.withdrawn_at !== null)) invalid('Notice ' + n.id + ' must have withdrawn_at exactly when it is withdrawn.');
    if (n.status === 'given') {
      if (given.has(n.lease_id)) invalid('Lease ' + n.lease_id + ' has two notices to vacate in force.');
      given.set(n.lease_id, n.id);
    }
  }
  for (const lease of data.leases) {
    if (lease.status === 'notice_given' && !given.has(lease.id)) invalid('Lease ' + lease.id + ' reads notice_given without a notice in force.');
    if (lease.status === 'active' && given.has(lease.id)) invalid('Lease ' + lease.id + ' is active but notice ' + given.get(lease.id) + ' is in force.');
  }
  for (const s of data.saved_searches) {
    if (s.last_digest_at !== null && ms(s.last_digest_at) < ms(s.created_at)) invalid('Saved search ' + s.id + ' has a digest before it was created.');
    if (s.edited_at !== null && ms(s.edited_at) < ms(s.created_at)) invalid('Saved search ' + s.id + ' was edited before it was created.');
  }
  const saved = new Set();
  for (const f of data.favorites) {
    need('listings', f.listing_id, 'Favorite ' + f.id);
    if ((f.status === 'removed') !== (f.removed_at !== null)) invalid('Favorite ' + f.id + ' must have removed_at exactly when it is removed.');
    if (f.removed_at !== null && !ordered(f.saved_at, f.removed_at)) invalid('Favorite ' + f.id + ' was removed before it was saved.');
    if (f.status === 'saved') {
      if (saved.has(f.listing_id)) invalid('Listing ' + f.listing_id + ' is saved twice.');
      saved.add(f.listing_id);
    }
  }
  for (const m of data.messages) {
    need('listings', m.listing_id, 'Message ' + m.id);
    if (m.desired_move_in !== null && (m.sender !== 'renter' || !isDate(m.desired_move_in))) invalid('Message ' + m.id + ' has an impossible move-in date.');
  }
  for (const n of data.notifications) {
    need(SOURCE_COLLECTION[n.source_object.object_type], n.source_object.object_id, 'Notification ' + n.id);
    if (n.listing_ids && n.kind !== 'saved_search.digest') invalid('Notification ' + n.id + ' names matching listings but is not a digest.');
    for (const id of n.listing_ids || []) need('listings', id, 'Digest ' + n.id);
  }
}

// Lintel stores IDs of Contacts or Files records only as plain references a Task seeded;
// it declares no cross-App fixture references of its own.
const references = () => [];

module.exports = { COLLECTIONS, UNDECIDED, validateSeed, records, objects, references };
