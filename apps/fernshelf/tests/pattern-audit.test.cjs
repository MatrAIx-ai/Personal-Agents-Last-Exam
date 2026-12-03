'use strict';
// The reference library shows none of the regularities scripts/pattern-audit.cjs measures above its
// limits, and the audit catches each of them when a copy of the library is given one.
const test = require('node:test');
const assert = require('node:assert/strict');
const {audit} = require('../scripts/pattern-audit.cjs');
const reference = require('../fixtures/reference.json');
const copy = () => JSON.parse(JSON.stringify(reference));

test('the reference library passes the pattern audit', () => {
  const r = audit(reference);
  assert.deepEqual(r.failures, [], JSON.stringify(r.values));
});

test('the pattern audit fails a library with each regularity', () => {
  const fails = (what, change) => { const d = copy(); change(d); assert.ok(audit(d).failures.includes(what), what); };
  const camera = d => d.items.filter(i => i.source === 'camera' && i.state !== 'purged');
  fails('top3_gap_share', d => { const byDay = new Map(); for (const i of camera(d)) { const k = i.taken_at.slice(0, 10); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(i); }
    for (const list of byDay.values()) list.sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at)).forEach((i, k) => { i.taken_at = new Date(Date.parse(list[0].taken_at) + k * 1650000).toISOString(); }); });
  fails('trash_arithmetic_run', d => { const t = Date.parse('2026-10-01T20:00:00Z'); d.items.filter(i => i.state === 'trashed').forEach((i, k) => { i.trashed_at = new Date(t + k * 86400000 + k * 600000).toISOString(); }); });
  fails('identical_second_pairs', d => { for (const i of d.items) for (const h of i.history) if (h.action === 'restored') { const t = i.history.find(x => x.action === 'trashed'); h.at = new Date(Date.parse(t.at) + 5 * 86400000).toISOString(); } });
  fails('captions_at_several_places', d => { for (const i of camera(d).filter(i => i.place).slice(0, 40)) i.caption = 'Too many tomatoes'; });
  fails('round_size_share', d => { for (const i of d.items.slice(0, 60)) i.declared_bytes = 3980000; });
  fails('portrait_share', d => { for (const i of camera(d)) if (i.height > i.width) [i.width, i.height] = [i.height, i.width]; });
  fails('resolutions', d => { for (const i of camera(d)) { i.width = 4032; i.height = 3024; } });
  fails('top_edit_hour_share', d => { for (const i of d.items) for (const h of i.history) if (h.action === 'updated') h.at = h.at.slice(0, 11) + '07' + h.at.slice(13); });
  fails('whole_minute_share', d => { for (const a of d.albums) a.created_at = a.created_at.slice(0, 17) + '00' + a.created_at.slice(19); for (const v of d.views) v.at = v.at.slice(0, 17) + '00' + v.at.slice(19); for (const n of d.notifications) n.at = n.at.slice(0, 17) + '00' + n.at.slice(19); });
  fails('places_with_coordinates', d => { for (const i of d.items) if (i.place) { i.place.lat = null; i.place.lon = null; } });
});
