/* Shared pure history query for the browser and MCP. Dates use the selected city timezone. */
(function (root) {
  'use strict';
  const formatters = new Map();
  function monthOf(at, timeZone = 'America/Chicago') {
    if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, year: 'numeric', month: '2-digit'}));
    const p = Object.fromEntries(formatters.get(timeZone).formatToParts(new Date(at)).map(x => [x.type,x.value]));
    return p.year + '-' + p.month;
  }
  const rideTime = trip => trip.scheduled_pickup_at || trip.created_at;
  function queryHistory(data, args = {}) {
    const quotes = new Map(data.quotes.map(q => [q.id,q])), receipts = new Map(data.receipts.map(r => [r.id,r]));
    const places = new Map(data.locations.map(p => [p.id,p.name]));
    const search = (args.search || '').trim().toLowerCase();
    const exactId = /^(trip|receipt)-\d+$/.test(search);
    const filtered = data.trips.filter(t => {
      const q = quotes.get(t.quote_id);
      if (args.month && monthOf(rideTime(t), data.city?.timezone || 'America/Chicago') !== args.month) return false;
      if (args.status && t.status !== args.status) return false;
      if (exactId) return t.id === search || t.receipt_id === search;
      return !search || [t.id,t.receipt_id,t.rider?.name,places.get(q.origin_id),places.get(q.stop_id),places.get(t.changes?.at(-1).destination_id || q.destination_id)]
        .some(value => value?.toLowerCase().includes(search));
    });
    // Preserve the original no-argument MCP order; callers can request newest first.
    if (args.order) filtered.sort((a,b) => (args.order === 'newest' ? -1 : 1) * (Date.parse(rideTime(a))-Date.parse(rideTime(b)) || a.id.localeCompare(b.id)));
    const offset = args.offset || 0, limit = args.limit || 10000;
    return {items: filtered.slice(offset,offset+limit), total: filtered.length, offset, has_more: offset+limit < filtered.length,
      charged_cents: filtered.reduce((sum,t) => sum+(receipts.get(t.receipt_id)?.amount_cents || 0),0), currency: 'USD'};
  }
  const api = {monthOf, queryHistory};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LyftHistory = api;
})(globalThis);
