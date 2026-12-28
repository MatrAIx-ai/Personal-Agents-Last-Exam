'use strict';
// Run overlay: events added by Infra events in this run (data.overlay.events, same shape as corpus events) and
// changes to existing events (data.overlay.changes: revise or cancel, each from its event time). The corpus file is
// never changed; reset returns the overlay to the seed.
const C = require('./corpus.cjs');

const all = d => [...C.corpus().events, ...d.overlay.events];
function views(d, now) {
  const out = [];
  for (const e of all(d)) { const v = C.eventView(e, now, d.overlay.changes); if (v) out.push(v); }
  return out;
}
function find(d, id) { return C.corpus().eventById.get(id) || d.overlay.events.find(e => e.event_id === id) || null; }
function view(d, id, now) { const e = find(d, id); return e ? C.eventView(e, now, d.overlay.changes) : null; }
// Times the run overlay changed what the status page shows (for "last updated").
const updateTimes = d => [...d.overlay.events.map(e => ({ at: e.visible_from, source: 'run event ' + e.provenance.run_event_id })), ...d.overlay.changes.map(c => ({ at: c.at, source: 'run event ' + c.run_event_id }))];
module.exports = { all, views, find, view, updateTimes };
