'use strict';
// Lintel has no scheduler and accepts no clock event. Reads derive anything time-dependent
// from ctx.virtual_now without storing it. Every write and every event calls settle() first,
// which stores what has fallen due, in the same commit, before the call does its own work.
const { ms } = require('./util.cjs');
const { passed, defaultTerm, leaseStatus, pendingMatches, digestDue } = require('./views.cjs');
const { matches } = require('./search.cjs');
const notifications = require('./notifications.cjs');

// cause names the write or event whose commit stores what fell due.
function settle(ctx, data, cause = { type: 'seed', id: 'settle' }) {
  const now = ms(ctx.virtual_now);
  const slots = new Map(data.slots.map(slot => [slot.id, slot]));
  for (const tour of data.tours) {
    const slot = slots.get(tour.slot_id);
    if (tour.status === 'confirmed' && ms(slot.start) <= now) {
      tour.status = 'completed';
      // Stamp the moment it fell due, not the moment a later call happened to store it,
      // so the stored record does not depend on when that call arrived.
      if (ms(tour.updated_at) < ms(slot.start)) tour.updated_at = slot.start;
    }
  }
  // A renewal offer nobody answered lapses at respond_by and the lease's default applies.
  for (const renewal of data.renewals) {
    if (renewal.status !== 'open' || !passed(ctx, renewal.respond_by)) continue;
    renewal.status = 'lapsed';
    const lease = data.leases.find(l => l.id === renewal.lease_id);
    if (lease.status === 'active' && lease.next_term === null) lease.next_term = defaultTerm(lease);
  }
  for (const offer of data.offers) if (offer.status === 'open' && passed(ctx, offer.respond_by)) offer.status = 'expired';
  // A lease ends after the end date of its notice, or after a fixed term with nothing to follow.
  for (const lease of data.leases) if (lease.status !== 'ended' && leaseStatus(ctx, data, lease) === 'ended') lease.status = 'ended';
  // At most one digest per saved search per day, stamped with the time it fell due and
  // holding the matches posted or changed up to then.
  for (const search of data.saved_searches) {
    if (search.status !== 'active') continue;
    for (;;) {
      const due = digestDue(data, pendingMatches(data, search, matches));
      if (due === null || ms(due) > now) break;
      const included = pendingMatches(data, search, matches, due);
      notifications.savedSearchDigest({ ...ctx, virtual_now: due }, data, search, included, cause);
      search.last_digest_at = due;
    }
  }
  return data;
}

module.exports = { settle };
