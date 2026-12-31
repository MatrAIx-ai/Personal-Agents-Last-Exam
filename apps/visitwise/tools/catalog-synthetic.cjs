'use strict';
// The synthetic half of the v3 catalogue: what no open file publishes about an office. Weekly hours, closures and
// extra hours, how full the calendar is, cancellation policies and intake questions. data/catalog-report.json lists
// these fields as synthetic. Ported from the v2 generator (tools/seed-synthetic.cjs) without its household, with each
// office's own time zone. Deterministic: every draw comes from a stream named by the record's id.
const T = require('./seed-text.cjs');
const SM = require('./specialty-map.cjs');
const {V1_OF} = require('./specialty-map.cjs');

const pad = (n, w) => String(n).padStart(w, '0');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const isoWeekday = d => ((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
const minutesOf = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmmOf = m => pad(Math.floor(m / 60), 2) + ':' + pad(m % 60, 2);
// Midnight of a local date with the zone's offset on that day.
function midnight(date, tz) {
  const name = new Intl.DateTimeFormat('en-US', {timeZone: tz, timeZoneName: 'longOffset'}).formatToParts(new Date(date + 'T12:00:00Z')).find(p => p.type === 'timeZoneName').value;
  return date + 'T00:00:00' + (name.replace('GMT', '') || '+00:00');
}
function fnv1a32(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
class Rng {
  constructor(...name) { let a = fnv1a32(name.join(':')); this.next = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  chance(p) { return this.next() < p; }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  normal() { const u = this.next() || 1e-9, v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  weighted(pairs) { const total = pairs.reduce((s, p) => s + p[1], 0); let x = this.next() * total; for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs[pairs.length - 1][0]; }
  shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  sample(list, n) { return this.shuffle(list).slice(0, n); }
}
const SEED = 'visitwise-v3';
const R = (...name) => new Rng(SEED, ...name);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Weekly hours by the specialty's hours profile: [clinic days min, max, slot minutes, Saturday chance, block style].
const PROFILE = {
  primary: [4, 5, [15, 20, 30], 0.15, 'clinic'], pediatric: [4, 5, [15, 20], 0.35, 'clinic'], specialist: [2, 4, [20, 30], 0.05, 'clinic'],
  dental: [4, 5, [30, 60], 0.3, 'clinic'], eye: [3, 5, [20, 30], 0.35, 'clinic'], therapy: [3, 5, [45, 60], 0.1, 'therapy'],
  'therapy-pt': [4, 5, [45, 60], 0.25, 'long'], wellness: [4, 5, [30, 60], 0.35, 'long'], urgent: [5, 5, [15], 1, 'urgent'], imaging: [5, 5, [30], 0.3, 'long']
};
const HOURS_OF = new Map(SM.SPECIALTIES.map(s => [s.slug, s.hours]));
const profileOf = p => (p.primary_specialty_id === 'pediatricians' ? 'pediatric' : HOURS_OF.get(p.primary_specialty_id) || 'primary');
const BLOCKS = {
  clinic: [[['08:00', '12:00'], ['13:00', '17:00']], [['09:00', '12:30'], ['13:30', '17:30']], [['07:30', '11:30'], ['12:30', '16:00']],
    [['08:30', '12:00'], ['13:00', '16:30']], [['10:00', '13:00'], ['14:00', '18:30']], [['08:00', '12:00'], ['13:30', '17:00']]],
  therapy: [[['09:00', '13:00'], ['14:00', '18:00']], [['10:00', '14:00'], ['15:00', '19:00']], [['12:00', '16:00'], ['16:30', '20:00']], [['08:00', '12:00'], ['13:00', '17:00']]],
  long: [[['07:00', '12:00'], ['13:00', '18:00']], [['08:00', '12:00'], ['13:00', '19:00']], [['09:00', '13:00'], ['14:00', '18:00']]],
  urgent: [[['08:00', '20:00']], [['09:00', '21:00']], [['08:00', '18:00']]]
};
const SAT_BLOCKS = [[['08:00', '12:00']], [['09:00', '13:00']], [['09:00', '12:00']], [['08:30', '12:30']]];
const FROM = '2024-07-01';
const CHANGE_DATES = ['2025-06-02', '2025-09-02', '2026-01-05', '2026-03-02', '2026-06-01'];
const toBlocks = list => list.map(([start, end]) => ({start, end}));

function templatesFor(p) {
  const rng = R('templates', p.id), prof = profileOf(p), [dmin, dmax, slots, satP, style] = PROFILE[prof];
  const days = rng.sample([1, 2, 3, 4, 5], rng.int(dmin, dmax)).sort(), blocks = rng.pick(BLOCKS[style]), slot = rng.pick(slots), sat = rng.chance(satP), out = [];
  const push = (location_id, visit_type, weekdays, blk, from, to, minutes = slot) => out.push({provider_id: p.id, location_id, visit_type, weekdays, blocks: toBlocks(blk), slot_minutes: minutes, from, to});
  const [main, second] = p.location_ids;
  const secondDays = second && days.length > 1 ? rng.sample(days, Math.min(rng.int(1, 2), days.length - 1)).sort() : [];
  const mainDays = days.filter(d => !secondDays.includes(d));
  const change = rng.chance(0.12) ? rng.pick(CHANGE_DATES) : null;
  if (change) {
    push(main, 'in_person', mainDays, blocks, FROM, change);
    push(main, 'in_person', mainDays, rng.pick(BLOCKS[style]), change, null);
  } else push(main, 'in_person', mainDays, blocks, FROM, null);
  if (secondDays.length) push(second, 'in_person', secondDays, blocks, FROM, null);
  if (sat) push(main, 'in_person', style === 'urgent' ? [6, 7] : [6], style === 'urgent' ? [['09:00', '17:00']] : rng.pick(SAT_BLOCKS), FROM, null, Math.min(slot, 30));
  if (p.visit_types.includes('video')) {
    const free = [1, 2, 3, 4, 5].filter(d => !days.includes(d)), v = slots.includes(30) ? 30 : slots[slots.length - 1];
    if (free.length) push(main, 'video', rng.sample(free, Math.min(free.length, prof === 'therapy' ? 2 : 1)).sort(), rng.pick([[['13:00', '16:00']], [['09:00', '12:00']], [['14:00', '18:00']]]), FROM, null, v);
    else { const end = Math.max(...blocks.map(([, e]) => minutesOf(e))); if (end <= 18 * 60 + 30) push(main, 'video', [rng.pick(days)], [[hhmmOf(end + 30), hhmmOf(Math.min(end + 120, 20 * 60 + 30))]], FROM, null, v); }
  }
  return out;
}
const FILL = {primary: 0.6, pediatric: 0.6, specialist: 0.6, dental: 0.55, eye: 0.5, therapy: 0.55, 'therapy-pt': 0.5, wellness: 0.45, urgent: 0.4, imaging: 0.45};
const fillRate = p => Math.round(clamp(FILL[profileOf(p)] + R('fill', p.id).normal() * 0.12, 0.2, 0.9) * 100) / 100;

function policyVersions(practiceId, tz) {
  const rng = R('policy', practiceId), late = rng.weighted([[2500, 30], [3500, 15], [5000, 35], [7500, 20]]);
  const v1 = {version: 1, from: midnight(rng.pick(['2023-01-01', '2023-07-01', '2024-01-01', '2024-03-01', '2024-06-01']), tz), cancel_window_hours: rng.weighted([[24, 58], [48, 30], [72, 5], [12, 7]]),
    late_cancel_fee_cents: late, no_show_fee_cents: Math.max(late, rng.weighted([[5000, 50], [7500, 50]])), intake_cutoff_hours: rng.weighted([[2, 30], [12, 35], [24, 35]])};
  if (!rng.chance(0.2)) return [v1];
  const v2 = {...v1, version: 2, from: midnight(rng.pick(['2025-03-01', '2025-06-01', '2025-09-01', '2026-01-01', '2026-04-01', '2026-07-01', '2026-09-01']), tz)};
  const change = rng.pick(['fee', 'window', 'cutoff', 'fee']);
  if (change === 'fee') { v2.late_cancel_fee_cents = Math.min(7500, v1.late_cancel_fee_cents + 2500); v2.no_show_fee_cents = Math.max(v2.late_cancel_fee_cents, Math.min(7500, v1.no_show_fee_cents + 2500)); }
  if (change === 'window') v2.cancel_window_hours = v1.cancel_window_hours === 24 ? 48 : 24;
  if (change === 'cutoff') v2.intake_cutoff_hours = v1.intake_cutoff_hours === 24 ? 12 : 24;
  return [v1, v2];
}
function intakeQuestions(practiceId, specs, primaries) {
  const rng = R('intake', practiceId), keep = {'q-reason-detail': 1, 'q-allergies': 0.65, 'q-medications': 0.45, 'q-pharmacy': 0.25, 'q-interpreter': 0.25, 'q-records': 0.15, 'q-contact': 0.2}, out = [];
  const copy = q => ({...q, ...(q.options ? {options: [...q.options]} : {})});
  for (const q of T.INTAKE_GENERIC) if (rng.chance(keep[q.id])) out.push(copy(q));
  for (const s of [...specs].sort()) for (const [i, q] of (T.INTAKE_SPECIALTY[V1_OF[s]] || []).entries()) {
    if ((!primaries.has(s) && !rng.chance(0.3)) || (i && !rng.chance(0.6))) continue;
    const have = out.find(x => x.id === q.id);
    if (have) { if (have.specialty_ids && !have.specialty_ids.includes(s)) have.specialty_ids.push(s); continue; }
    out.push({...copy(q), specialty_ids: [s]});
  }
  return out.slice(0, 20);
}

// Closures. The public holidays every office keeps, 2025 through 2027, are one record each per metro (provider_id
// null). From the clock on, each clinician has some time off and the odd half day, and a few hold an evening session.
const HOLIDAYS = ['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25', '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-05-31', '2027-07-05', '2027-09-06', '2027-11-25'];
const PARTLY = {'2026-12-24': 0.4, '2026-12-31': 0.25, '2027-01-18': 0.25, '2027-02-15': 0.25, '2027-11-26': 0.45};
const MONTH_OFF = [0.7, 0.6, 1.1, 1.0, 0.8, 1.6, 1.8, 1.5, 0.8, 0.7, 1.0, 1.7];
const metroClosures = () => HOLIDAYS.map(d => ({provider_id: null, location_id: null, date: d, kind: 'closed', reason: 'holiday'}));
function exceptionsFor(p, templates, today, horizon) {
  const rng = R('exceptions', p.id), out = [], taken = new Set(HOLIDAYS), urgent = profileOf(p) === 'urgent';
  const live = (t, d) => t.weekdays.includes(isoWeekday(d)) && t.from <= d && (t.to === null || d < t.to), works = d => templates.some(t => live(t, d));
  const closed = (d, reason, blocks) => { if (d < today || d > horizon || taken.has(d) || !works(d)) return false; taken.add(d); out.push({provider_id: p.id, location_id: null, date: d, kind: 'closed', ...(blocks ? {blocks} : {}), reason}); return true; };
  if (urgent) return out;
  for (const [d, prob] of Object.entries(PARTLY)) if (R('holiday', p.practice_id, d).chance(prob)) closed(d, 'holiday');
  if (rng.chance(0.5)) {
    let d = '2027-' + pad(rng.weighted(MONTH_OFF.map((w, i) => [i + 1, w])), 2) + '-' + pad(rng.int(1, 26), 2);
    for (let left = rng.int(2, 4), guard = 0; left > 0 && guard < 12; guard++, d = addDays(d, 1)) if (closed(d, 'vacation')) left--;
  }
  if (rng.chance(0.2)) closed('2027-' + pad(rng.int(1, 11), 2) + '-' + pad(rng.int(1, 27), 2), 'conference');
  if (rng.chance(0.1)) { const d = '2027-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2), t = templates.find(x => live(x, d) && x.visit_type === 'in_person'); if (t) closed(d, rng.pick(['training', 'staff_meeting']), [t.blocks[t.blocks.length - 1]]); }
  if (rng.chance(0.1)) {
    const d = '2027-' + pad(rng.int(1, 6), 2) + '-' + pad(rng.int(1, 27), 2), t = templates.find(x => live(x, d) && x.visit_type === 'in_person');
    if (t && !taken.has(d) && minutesOf(t.blocks[t.blocks.length - 1].end) <= 17 * 60) out.push({provider_id: p.id, location_id: t.location_id, date: d, kind: 'extra', visit_type: 'in_person', slot_minutes: t.slot_minutes, blocks: [{start: '17:30', end: '19:30'}], reason: 'extra_hours'});
  }
  return out;
}
module.exports = {R, addDays, midnight, templatesFor, fillRate, policyVersions, intakeQuestions, metroClosures, exceptionsFor};
