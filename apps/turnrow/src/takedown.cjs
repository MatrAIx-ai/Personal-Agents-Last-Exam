'use strict';
// A live listing never holds a void ticket. When tickets become void (a claim's refund or replacement, a reschedule
// refund, a cancellation), every listing live then (views.listingLive: active, paused, or closed at the cutoff of a show
// that has not started) that holds one of them unsold is taken down at that time; a postponement or reschedule takes
// down, instead of reopening, a closed or paused listing holding a seat that cannot be listed (void, or named in an
// open claim). A finished listing (taken down, expired, sold, or ended with its show) is left as it is. The callers
// have already cut the seeded future of these listings (supersede.cjs: their tickets connect them to the record written).
const {seatOrder} = require('./domain-utils.cjs');
const V = require('./views.cjs');

// `before`: the clock-cut state before the tickets changed; `pick`: the tickets that put a listing down; `states`, when
// given: only live listings in these states. Returns what was taken down, per listing.
function takeDown(before, data, at, pick, states = null) {
  const out = [];
  for (const l of before.data.listings) {
    if (!V.listingLive(before, l)) continue;
    const o = V.ownState(before, l);
    if (states && !states.includes(o.status)) continue;
    const tickets = o.remaining.filter(pick);
    if (!tickets.length) continue;
    data.listings.find(x => x.listing_id === l.listing_id).delisted_at = at;
    out.push({listing_id: l.listing_id, show_id: l.show_id, tickets, seats: tickets.map(k => k.seat_id).sort(seatOrder), listed: o.remainingSeats});
  }
  return out;
}
// The notice line for one listing taken down: the seats it held, the show and why.
const takenDownLine = (x, venue, title, why) => 'Your listing of ' + V.seatList(x.listed, venue) + ' for ' + title + ' is taken down: ' + why + '.';
// The seats that put it down, as the why names them: "that seat" when they are all it held, else the seats themselves.
const which = (x, venue, seats = x.seats) => seats.length === x.listed.length ? (seats.length === 1 ? 'that seat' : 'those seats') : V.seatList(seats, venue);
const is = seats => seats.length === 1 ? ' is' : ' are';

module.exports = {takeDown, takenDownLine, which, is};
