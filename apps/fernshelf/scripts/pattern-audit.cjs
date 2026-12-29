#!/usr/bin/env node
'use strict';
// Measures the regularities a procedurally built library tends to show, on the delivered reference fixture,
// and fails when one of them is above its threshold. Every measure is computed from the records
// alone, in the account's time zone:
//   - same-day gaps: for camera items taken on the same local day, the gaps (in seconds) between
//     adjacent capture times; bursts (gaps under 10 s) are counted apart, and among the other gaps
//     the share of the three most common values;
//   - trash times: every time an item went to the trash (current trash and earlier trash rows),
//     sorted; the longest run of consecutive equal steps (within 60 s) between distinct times;
//   - identical seconds: trash -> restore and trash -> purge-by-hand pairs of one item whose
//     difference is a whole number of minutes (a purge at the end of the retention is the rule, not
//     a pattern, and is left out);
//   - captions: captions of camera items used at more than one place;
//   - sizes: declared sizes of items and contributions that are a multiple of 10,000 bytes;
//   - orientation and resolution: portrait share and distinct pixel sizes of camera photos;
//   - edit hours: the local hour of every edit the account holder made (`updated` rows);
//   - whole minutes: hand-written times (albums, members, links, views, requests, answers,
//     notifications) whose seconds are zero; link expiry times are chosen by a person and left out;
//   - coordinates: share of distinct places that carry coordinates.
//   node scripts/pattern-audit.cjs [--json] [fixture]
const fs = require('node:fs'), path = require('node:path');
const {zoneOffset} = require('../src/common.cjs');

const LIMITS = {
  top3_gap_share: {max: 0.12, what: 'share of the three most common same-day gaps (10 s and longer)'},
  burst_share: {max: 0.3, what: 'share of same-day gaps under 10 s (bursts)'},
  trash_arithmetic_run: {max: 2, what: 'longest run of equal steps between trash times'},
  identical_second_pairs: {max: 1, what: 'trash/restore or trash/purge pairs a whole number of minutes apart'},
  captions_at_several_places: {max: 0, what: 'captions of camera items used at more than one place'},
  round_size_share: {max: 0.02, what: 'share of sizes that are a multiple of 10,000 bytes'},
  portrait_share: {min: 0.2, max: 0.6, what: 'share of camera photos in portrait orientation'},
  resolutions: {min: 4, what: 'distinct pixel sizes of camera photos'},
  top_resolution_share: {max: 0.6, what: 'share of the most common pixel size of camera photos'},
  top_edit_hour_share: {max: 0.18, what: 'share of edits in their most common local hour'},
  edits_outside_waking_hours: {max: 0, what: 'edits outside 07:00-23:00 local time'},
  whole_minute_share: {max: 0.1, what: 'share of hand-written times with zero seconds'},
  places_with_coordinates: {min: 0.6, what: 'share of places that carry coordinates'}
};

function audit(data) {
  const zone = data.account.time_zone, ms = Date.parse;
  const local = t => { const u = ms(t); return new Date(u + zoneOffset(u, zone)).toISOString(); };
  const camera = data.items.filter(i => i.source === 'camera' && i.state !== 'purged');
  // Same-day gaps between distinct capture times (versions of one shot share a time).
  const byDay = new Map();
  for (const i of camera) { const d = local(i.taken_at).slice(0, 10); if (!byDay.has(d)) byDay.set(d, new Set()); byDay.get(d).add(ms(i.taken_at)); }
  const gaps = [];
  for (const set of byDay.values()) { const t = [...set].sort((a, b) => a - b); for (let k = 1; k < t.length; k++) gaps.push(Math.round((t[k] - t[k - 1]) / 1000)); }
  const bursts = gaps.filter(g => g < 10), spaced = gaps.filter(g => g >= 10), counts = new Map();
  for (const g of spaced) counts.set(g, (counts.get(g) || 0) + 1);
  const common = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3);
  // Trash times.
  const trashTimes = new Set();
  for (const i of data.items) { if (i.trashed_at) trashTimes.add(ms(i.trashed_at)); for (const h of i.history) if (h.action === 'trashed') trashTimes.add(ms(h.at)); }
  const tt = [...trashTimes].sort((a, b) => a - b);
  let run = 0, longest = 0;
  for (let k = 2; k < tt.length; k++) {
    const a = tt[k - 1] - tt[k - 2], b = tt[k] - tt[k - 1];
    run = Math.abs(a - b) <= 60000 ? (run || 1) + 1 : 0;
    longest = Math.max(longest, run);
  }
  // Trash -> restore / purge-by-hand pairs.
  let pairs = 0, pairCount = 0;
  for (const i of data.items) {
    let trashed = null;
    for (const h of [...i.history].sort((a, b) => ms(a.at) - ms(b.at))) {
      if (h.action === 'trashed') trashed = ms(h.at);
      else if ((h.action === 'restored' || h.action === 'purged') && trashed !== null) { pairCount++; if ((ms(h.at) - trashed) % 60000 === 0) pairs++; trashed = null; }
    }
  }
  // Captions and places.
  const placesOf = new Map();
  for (const i of camera) if (i.caption && i.place) { if (!placesOf.has(i.caption)) placesOf.set(i.caption, new Set()); placesOf.get(i.caption).add(i.place.label); }
  const several = [...placesOf.entries()].filter(([, s]) => s.size > 1).map(([c, s]) => ({caption: c, places: [...s].sort()}));
  // Sizes.
  const sizes = [...data.items.filter(i => i.state !== 'purged' || i.declared_bytes).map(i => i.declared_bytes), ...data.albums.flatMap(a => a.contributions.map(k => k.declared_bytes))].filter(n => n != null);
  const round = sizes.filter(n => n % 10000 === 0).length;
  // Orientation and resolution.
  const photos = camera.filter(i => i.kind === 'photo' && i.width && i.height);
  const res = new Map();
  for (const p of photos) { const k = p.width + 'x' + p.height; res.set(k, (res.get(k) || 0) + 1); }
  const topRes = Math.max(...res.values());
  // Edit hours.
  const hours = Array(24).fill(0);
  for (const i of data.items) for (const h of i.history) if (h.action === 'updated') hours[Number(local(h.at).slice(11, 13))]++;
  const edits = hours.reduce((a, b) => a + b, 0);
  // Hand-written times.
  const written = [];
  for (const a of data.albums) { written.push(a.created_at); for (const m of a.members) written.push(m.invited_at, m.joined_at, m.ended_at); for (const k of a.contributions) written.push(k.added_at, k.removed_at); }
  for (const l of data.links) written.push(l.created_at, l.revoked_at);
  for (const v of data.views) written.push(v.at);
  for (const r of data.removals) { written.push(r.requested_at, r.withdrawn_at); for (const x of r.answers) written.push(x.at); }
  for (const n of data.notifications) written.push(n.at);
  const times = written.filter(Boolean), whole = times.filter(t => ms(t) % 60000 === 0).length;
  // Coordinates.
  const placeSet = new Map();
  for (const i of data.items) if (i.place) placeSet.set(i.place.label, i.place.lat !== null && i.place.lon !== null);
  const r3 = x => Math.round(x * 1000) / 1000;
  const values = {
    top3_gap_share: spaced.length ? r3(common.reduce((n, [, c]) => n + c, 0) / spaced.length) : 0,
    burst_share: gaps.length ? r3(bursts.length / gaps.length) : 0,
    trash_arithmetic_run: longest,
    identical_second_pairs: pairs,
    captions_at_several_places: several.length,
    round_size_share: r3(round / sizes.length),
    portrait_share: r3(photos.filter(p => p.height > p.width).length / photos.length),
    resolutions: res.size,
    top_resolution_share: r3(topRes / photos.length),
    top_edit_hour_share: edits ? r3(Math.max(...hours) / edits) : 0,
    edits_outside_waking_hours: hours.slice(0, 7).reduce((a, b) => a + b, 0) + hours[23],
    whole_minute_share: r3(whole / times.length),
    places_with_coordinates: r3([...placeSet.values()].filter(Boolean).length / placeSet.size)
  };
  const failures = Object.entries(LIMITS).filter(([k, l]) => (l.max !== undefined && values[k] > l.max) || (l.min !== undefined && values[k] < l.min)).map(([k]) => k);
  return {values, limits: LIMITS, failures,
    detail: {same_day_gaps: gaps.length, spaced_gaps: spaced.length, most_common_gaps: common.map(([g, c]) => ({seconds: g, count: c})), trash_times: tt.length,
      trash_restore_purge_pairs: pairCount, captions_at_several_places: several.slice(0, 10), sizes: sizes.length, round_sizes: round, camera_photos: photos.length,
      resolution_counts: Object.fromEntries([...res.entries()].sort((a, b) => b[1] - a[1])), edit_hours: hours, edits, hand_written_times: times.length, whole_minute_times: whole,
      places: placeSet.size}};
}
module.exports = {audit, LIMITS};
if (require.main === module) {
  const file = process.argv.slice(2).find(a => !a.startsWith('--')) || path.join(__dirname, '..', 'fixtures', 'reference.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')), result = audit(data);
  if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else {
    for (const [k, l] of Object.entries(LIMITS)) console.log((result.failures.includes(k) ? 'FAIL ' : 'ok   ') + k + ' = ' + result.values[k] + ' (' + [l.min !== undefined ? 'min ' + l.min : null, l.max !== undefined ? 'max ' + l.max : null].filter(Boolean).join(', ') + '): ' + l.what);
    console.log(result.failures.length ? result.failures.length + ' measure(s) above threshold.' : 'Pattern audit passed.');
  }
  if (result.failures.length) process.exitCode = 1;
}
