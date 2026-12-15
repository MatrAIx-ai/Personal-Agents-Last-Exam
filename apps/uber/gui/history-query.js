/* Shared pure history query for the browser and MCP. Dates use the selected city timezone. */
(function (root) {
  'use strict';
  const formatters = new Map();
  function monthOf(at, timeZone = 'America/Chicago') {
    if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, year: 'numeric', month: '2-digit'}));
    const p = Object.fromEntries(formatters.get(timeZone).formatToParts(new Date(at)).map(x => [x.type,x.value]));
    return p.year + '-' + p.month;
  }
  function queryHistory(data, args = {}) {
    const quotes = new Map(data.quotes.map(q => [q.id,q])), receipts = new Map(data.receipts.map(r => [r.id,r]));
    const places = new Map(data.locations.map(p => [p.id,p.name]));
    const search = (args.search || '').trim().toLowerCase();
    const filtered = data.trips.filter(t => {
      const q = quotes.get(t.quote_id);
      return (!args.month || monthOf(t.created_at, data.city?.timezone || 'America/Chicago') === args.month) && (!args.status || t.status === args.status) &&
        (!search || [t.id,t.receipt_id,t.rider?.name,places.get(q.origin_id),places.get(q.destination_id)].filter(Boolean).join(' ').toLowerCase().includes(search));
    });
    // Preserve the original no-argument MCP order; callers can request newest first.
    if (args.order) filtered.sort((a,b) => (args.order === 'newest' ? -1 : 1) * (Date.parse(a.created_at)-Date.parse(b.created_at) || a.id.localeCompare(b.id)));
    const offset = args.offset || 0, limit = args.limit || 10000;
    return {items: filtered.slice(offset,offset+limit), total: filtered.length, offset, has_more: offset+limit < filtered.length,
      charged_cents: filtered.reduce((sum,t) => sum+(receipts.get(t.receipt_id)?.amount_cents || 0),0), currency: 'USD'};
  }
  const api = {monthOf, queryHistory};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UberHistory = api;
})(globalThis);
