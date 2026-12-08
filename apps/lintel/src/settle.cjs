'use strict';
// Lintel has no scheduler and accepts no clock event. Reads derive anything time-dependent
// from ctx.virtual_now without storing it. Every write and every event calls settle() first,
// which stores what has fallen due, in the same commit, before the call does its own work.
const { ms } = require('./util.cjs');

function settle(ctx, data) {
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
  return data;
}

module.exports = { settle };
