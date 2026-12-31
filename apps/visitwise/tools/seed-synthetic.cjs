'use strict';
// The synthetic half of the v2 seeds, generated around the public catalogue (tools/seed-catalog.cjs):
//   - office hours (weekly templates) and closures (holidays, time off, extra hours): Zocdoc publishes no hours;
//   - each provider's fill_rate (other patients' bookings), calibrated from the per-day appointment counts the saved
//     pages show, so open times are about as dense as on Zocdoc that week;
//   - practice cancellation policies and intake forms: Zocdoc publishes neither;
//   - the household (fixtures/binding.json people), its two years of visits, fees and notices, and the scheduled
//     practice-side events. They name real providers and offices; the visits themselves never happened.
// Ported from the v1 generator (tools/generate-seeds.cjs at 3f11069a) with the clock moved and the household's
// providers picked among the real ones. Deterministic: every draw comes from a named stream.
const common = require('../src/common.cjs');
const availability = require('../src/availability.cjs');
const catalogMod = require('../src/catalog.cjs');
const noticesMod = require('../src/notices.cjs');
const T = require('./seed-text.cjs');
const SM = require('./specialty-map.cjs');
const {V1_OF} = require('./specialty-map.cjs');
const {addDays, daysBetween, isoWeekday, minutesOf, hhmmOf, localIso, localToMs, wallClock, fnv1a32} = common;

// ---------------------------------------------------------------------------------------------------------------
// Random streams
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
class Rng {
  constructor(seed, ...name) { this.next = mulberry32(fnv1a32(seed + ':' + name.join(':'))); }
  float() { return this.next(); }
  chance(p) { return this.next() < p; }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  normal() { const u = this.next() || 1e-9, v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  weighted(pairs) {
    const live = pairs.filter(p => p[1] > 0), total = live.reduce((s, p) => s + p[1], 0);
    let x = this.next() * total;
    for (const [v, w] of live) if ((x -= w) < 0) return v;
    return live[live.length - 1][0];
  }
  shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  sample(list, n) { return this.shuffle(list).slice(0, n); }
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
const pad = (n, w) => String(n).padStart(w, '0');
const at = (date, minutes) => localIso(localToMs(date, minutes));
const msOf = (date, minutes) => localToMs(date, minutes);
const isoAt = ms => localIso(ms);
const toBlocks = list => list.map(([start, end]) => ({start, end}));
const fill = (t, vars) => t.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m));
const HOURS_OF = new Map(SM.SPECIALTIES.map(s => [s.slug, s.hours]));

// ---------------------------------------------------------------------------------------------------------------
// Weekly hours by the specialty's hours profile: [clinic days min, max, slot minutes, Saturday chance, block style].
const PROFILE = {
  primary: [4, 5, [15, 20, 30], 0.15, 'clinic'], pediatric: [4, 5, [15, 20], 0.35, 'clinic'], specialist: [2, 4, [20, 30], 0.05, 'clinic'],
  dental: [4, 5, [30, 60], 0.3, 'clinic'], eye: [3, 5, [20, 30], 0.35, 'clinic'], therapy: [3, 5, [45, 60], 0.1, 'therapy'],
  'therapy-pt': [4, 5, [45, 60], 0.25, 'long'], wellness: [4, 5, [30, 60], 0.35, 'long'], urgent: [5, 5, [15], 1, 'urgent'], imaging: [5, 5, [30], 0.3, 'long']
};
const profileOf = p => (p.primary_specialty_id === 'pediatricians' ? 'pediatric' : HOURS_OF.get(p.primary_specialty_id) || 'primary');
const BLOCKS = {
  clinic: [[['08:00', '12:00'], ['13:00', '17:00']], [['09:00', '12:30'], ['13:30', '17:30']], [['07:30', '11:30'], ['12:30', '16:00']],
    [['08:30', '12:00'], ['13:00', '16:30']], [['10:00', '13:00'], ['14:00', '18:30']], [['08:00', '12:00'], ['13:30', '17:00']]],
  therapy: [[['09:00', '13:00'], ['14:00', '18:00']], [['10:00', '14:00'], ['15:00', '19:00']], [['12:00', '16:00'], ['16:30', '20:00']],
    [['08:00', '12:00'], ['13:00', '17:00']]],
  long: [[['07:00', '12:00'], ['13:00', '18:00']], [['08:00', '12:00'], ['13:00', '19:00']], [['09:00', '13:00'], ['14:00', '18:00']]],
  urgent: [[['08:00', '20:00']], [['09:00', '21:00']], [['08:00', '18:00']]]
};
const SAT_BLOCKS = [[['08:00', '12:00']], [['09:00', '13:00']], [['09:00', '12:00']], [['08:30', '12:30']]];
const TEMPLATE_FROM = '2024-07-01';

function templatesFor(ctx, p) {
  const rng = ctx.R('templates', p.id), prof = profileOf(p), [dmin, dmax, slots, satP, style] = PROFILE[prof];
  const forced = ctx.forcedHours.get(p.id) || {};
  const days = rng.sample([1, 2, 3, 4, 5], rng.int(dmin, dmax));
  for (const d of forced.weekdays || []) if (d <= 5 && !days.includes(d)) days.push(d);
  days.sort();
  const blocks = forced.blocks || rng.pick(BLOCKS[style]);
  const slot = forced.slot || rng.pick(slots);
  const sat = forced.saturday === false ? false : forced.saturday || rng.chance(satP);
  const out = [];
  const push = (location_id, visit_type, weekdays, blk, from, to, minutes = slot) =>
    out.push({provider_id: p.id, location_id, visit_type, weekdays, blocks: toBlocks(blk), slot_minutes: minutes, from, to});
  const main = p.location_ids[0], second = p.location_ids[1] || null;
  const secondDays = second && days.length > 1 ? rng.sample(days.filter(d => !(forced.weekdays || []).includes(d)), Math.min(rng.int(1, 2), Math.max(0, days.length - 1))) : [];
  const mainDays = days.filter(d => !secondDays.includes(d));
  // A change of hours inside the history window for some providers (never the household's own).
  const change = !p.role && rng.chance(0.2) ? rng.pick(ctx.changeDates) : null;
  if (change) {
    const alt = [...mainDays];
    const swap = rng.pick([1, 2, 3, 4, 5].filter(d => !days.includes(d)).concat([0]));
    if (swap && alt.length > 1) { alt.splice(rng.int(0, alt.length - 1), 1, swap); alt.sort(); }
    push(main, 'in_person', mainDays, blocks, TEMPLATE_FROM, change);
    push(main, 'in_person', [...new Set(alt)].sort(), rng.chance(0.5) ? rng.pick(BLOCKS[style]) : blocks, change, null);
  } else push(main, 'in_person', mainDays, blocks, TEMPLATE_FROM, null);
  if (secondDays.length) push(second, 'in_person', secondDays.sort(), blocks, TEMPLATE_FROM, null);
  if (sat) push(main, 'in_person', [6], forced.satBlocks || (style === 'urgent' ? [['09:00', '17:00']] : rng.pick(SAT_BLOCKS)), TEMPLATE_FROM, null, Math.min(slot, 30));
  // Video: a weekday without clinic, else an evening hour after clinic.
  if (p.visit_types.includes('video')) {
    const free = [1, 2, 3, 4, 5].filter(d => !days.includes(d));
    const vSlot = slots.includes(30) ? 30 : slots[slots.length - 1];
    if (forced.videoDays) push(main, 'video', forced.videoDays, [['13:00', '17:00']], TEMPLATE_FROM, null, vSlot);
    else if (free.length) push(main, 'video', rng.sample(free, Math.min(free.length, prof === 'therapy' ? 2 : 1)).sort(),
      rng.pick([[['13:00', '16:00']], [['09:00', '12:00']], [['14:00', '18:00']]]), TEMPLATE_FROM, null, vSlot);
    else {
      const end = Math.max(...blocks.map(([, e]) => minutesOf(e)));
      if (end <= 18 * 60 + 30) push(main, 'video', [rng.pick(days)], [[hhmmOf(end + 30), hhmmOf(Math.min(end + 120, 20 * 60 + 30))]], TEMPLATE_FROM, null, vSlot);
    }
  }
  return out;
}

// Other patients' bookings: the fill rate that makes the expected open slots per day match the counts the page
// showed (least squares over the shown days, with the App's lead factor), else the hours profile's typical value.
const DEFAULT_FILL = {primary: 0.6, pediatric: 0.6, specialist: 0.6, dental: 0.55, eye: 0.5, therapy: 0.55, 'therapy-pt': 0.5, wellness: 0.45, urgent: 0.4, imaging: 0.45};
function fillRateFor(ctx, p, templates) {
  const rng = ctx.R('fill', p.id);
  let num = 0, den = 0, days = 0;
  for (const a of p._availability || []) {
    const first = a.days[0] && a.days[0].date;
    for (const d of a.days) {
      if (!d.date || d.count === null || isHoliday(d.date)) continue;
      const n = templates.filter(t => t.visit_type === 'in_person' && t.weekdays.includes(isoWeekday(d.date)) && t.from <= d.date && (t.to === null || d.date < t.to))
        .reduce((s, t) => s + t.blocks.reduce((x, b) => x + Math.floor((minutesOf(b.end) - minutesOf(b.start)) / t.slot_minutes), 0), 0);
      if (!n) continue;
      const lead = availability.leadFactor(daysBetween(first, d.date));
      num += n * lead * (n - Math.min(d.count, n)); den += (n * lead) ** 2; days++;
    }
  }
  if (days >= 3 && den > 0) return {fill: round(clamp(num / den, 0.15, 0.95), 2), calibrated: true, days};
  return {fill: round(clamp(DEFAULT_FILL[profileOf(p)] + rng.normal() * 0.12, 0.2, 0.9), 2), calibrated: false, days};
}

// ---------------------------------------------------------------------------------------------------------------
// Policies and intake forms (per practice)
function policyVersions(rng, changeDates) {
  const windowH = rng.weighted([[24, 58], [48, 30], [72, 5], [12, 7]]);
  const late = rng.weighted([[2500, 30], [3500, 15], [5000, 35], [7500, 20]]);
  const v1 = {version: 1, from: at(rng.pick(['2023-01-01', '2023-07-01', '2024-01-01', '2024-03-01', '2024-06-01']), 0), cancel_window_hours: windowH,
    late_cancel_fee_cents: late, no_show_fee_cents: Math.max(late, rng.weighted([[5000, 50], [7500, 50]])),
    intake_cutoff_hours: rng.weighted([[2, 30], [12, 35], [24, 35]])};
  const versions = [v1];
  if (rng.chance(0.36)) {
    const v2 = {...v1, version: 2, from: at(rng.pick(changeDates), 0)};
    const change = rng.pick(['fee', 'window', 'cutoff', 'fee']);
    if (change === 'fee') { v2.late_cancel_fee_cents = Math.min(7500, v1.late_cancel_fee_cents + 2500); v2.no_show_fee_cents = Math.max(v2.late_cancel_fee_cents, Math.min(7500, v1.no_show_fee_cents + 2500)); }
    if (change === 'window') v2.cancel_window_hours = v1.cancel_window_hours === 24 ? 48 : 24;
    if (change === 'cutoff') v2.intake_cutoff_hours = v1.intake_cutoff_hours === 24 ? 12 : 24;
    versions.push(v2);
  }
  return versions;
}
function intakeQuestions(rng, specs, primaries) {
  const keep = {'q-reason-detail': 1, 'q-allergies': 0.65, 'q-medications': 0.45, 'q-pharmacy': 0.25, 'q-interpreter': 0.25, 'q-records': 0.15, 'q-contact': 0.2};
  const out = T.INTAKE_GENERIC.filter(q => rng.chance(keep[q.id])).map(q => ({...q, ...(q.options ? {options: [...q.options]} : {})}));
  for (const s of [...specs].sort()) {
    const list = T.INTAKE_SPECIALTY[V1_OF[s]] || [];
    for (const q of list) {
      if (!primaries.has(s) && !rng.chance(0.3)) continue;
      if (q !== list[0] && !rng.chance(0.6)) continue;
      const have = out.find(x => x.id === q.id);
      if (have) { if (have.specialty_ids && !have.specialty_ids.includes(s)) have.specialty_ids.push(s); continue; }
      out.push({...q, ...(q.options ? {options: [...q.options]} : {}), specialty_ids: [s]});
    }
  }
  return out.slice(0, 40);
}

// ---------------------------------------------------------------------------------------------------------------
// Closures and extra hours
const HOLIDAYS = {'2025-01-01': 1, '2025-05-26': 1, '2025-07-04': 1, '2025-09-01': 1, '2025-11-27': 1, '2025-12-25': 1,
  '2026-01-01': 1, '2026-05-25': 1, '2026-07-03': 1, '2026-09-07': 1, '2026-11-26': 1, '2026-12-25': 1, '2027-01-01': 1,
  '2027-05-31': 1, '2027-07-05': 1, '2027-09-06': 1, '2027-11-25': 1, '2027-12-24': 1,
  '2025-01-20': 0.25, '2025-02-17': 0.25, '2025-11-28': 0.45, '2025-12-24': 0.4, '2025-12-31': 0.25,
  '2026-01-19': 0.25, '2026-02-16': 0.25, '2026-11-27': 0.45, '2026-12-24': 0.4, '2026-12-31': 0.25,
  '2027-01-18': 0.25, '2027-02-15': 0.25, '2027-11-26': 0.45, '2027-12-23': 0.3};
const isHoliday = date => HOLIDAYS[date] === 1;
const MONTH_VACATION = [0, 0.7, 0.6, 1.1, 1.0, 0.8, 1.6, 1.8, 1.5, 0.8, 0.7, 1.0, 1.7];
function exceptionsFor(ctx, p, templates, keepOpen, closures) {
  const rng = ctx.R('exceptions', p.id), out = [], days = new Set(), TODAY = ctx.today;
  const works = d => templates.some(t => t.weekdays.includes(isoWeekday(d)) && t.from <= d && (t.to === null || d < t.to));
  const blocksOn = d => templates.filter(t => t.weekdays.includes(isoWeekday(d)) && t.from <= d && (t.to === null || d < t.to) && t.visit_type === 'in_person');
  // Before the clock only the household's providers keep closures (their visit history routes around them).
  const stored = d => d >= TODAY || Boolean(p.role);
  const closed = (d, reason, blocks, location = null) => {
    if (days.has(d) || keepOpen.has(d) || !works(d) || !stored(d) || d > ctx.horizon) return false;
    days.add(d);
    out.push({provider_id: p.id, location_id: location, date: d, kind: 'closed', ...(blocks ? {blocks} : {}), reason});
    return true;
  };
  for (const c of closures) { out.push({provider_id: p.id, location_id: null, date: c.date, kind: 'closed', reason: c.reason}); days.add(c.date); }
  for (const [d, prob] of Object.entries(HOLIDAYS)) {
    if (d < TODAY && !p.role) continue;
    if (prob === 1 || ctx.R('holiday', p.practice_id, d).chance(prob)) closed(d, 'holiday');
  }
  for (const year of ctx.years) {
    const trips = p.role ? rng.weighted([[1, 25], [2, 50], [3, 25]]) : rng.weighted([[0, 58], [1, 39], [2, 3]]);
    for (let t = 0; t < trips; t++) {
      const month = rng.weighted(MONTH_VACATION.map((w, i) => [i, w]).slice(1));
      let d = year + '-' + pad(month, 2) + '-' + pad(rng.int(1, 26), 2), left = p.role ? rng.int(3, 5) : rng.int(2, 4);
      for (let guard = 0; left > 0 && guard < 12; guard++, d = addDays(d, 1)) if (closed(d, 'vacation')) left--;
    }
    if (rng.chance(p.role ? 0.6 : 0.28)) { const d = year + '-' + pad(rng.int(1, 11), 2) + '-' + pad(rng.int(1, 27), 2); closed(d, 'conference'); if (rng.chance(0.5)) closed(addDays(d, 1), 'conference'); }
    for (let i = 0, n = p.role ? rng.int(1, 2) : rng.chance(0.4) ? 1 : 0; i < n; i++) { const d = year + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2); if (d < TODAY) closed(d, 'provider_illness'); }
    for (let i = 0, n = p.role ? rng.int(1, 3) : rng.chance(0.14) ? 1 : 0; i < n; i++) {
      const d = year + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2), tpl = blocksOn(d)[0];
      if (tpl) closed(d, rng.pick(['training', 'staff_meeting']), [tpl.blocks[tpl.blocks.length - 1]]);
    }
  }
  const prRng = ctx.R('office-closure', p.practice_id);
  if (prRng.chance(0.07)) { const d = prRng.pick(ctx.years) + '-' + pad(prRng.int(1, 11), 2) + '-' + pad(prRng.int(1, 27), 2); closed(d, prRng.pick(['office_move', 'renovation', 'power_outage'])); }
  // Extra hours: flu clinics, back-to-school mornings for pediatricians, occasional evening sessions.
  const loc = p.location_ids[0], prof = profileOf(p), primaryCare = prof === 'primary' || prof === 'pediatric';
  const extra = (d, reason, blocks, slot) => {
    if (!stored(d) || d > ctx.horizon || days.has(d)) return;
    out.push({provider_id: p.id, location_id: loc, date: d, kind: 'extra', visit_type: 'in_person', slot_minutes: slot, blocks, reason});
  };
  const saturdays = (from, to) => { const list = []; for (let d = from; d <= to; d = addDays(d, 1)) if (isoWeekday(d) === 6) list.push(d); return list; };
  if (primaryCare && rng.chance(0.3)) for (const y of ctx.years) for (const d of rng.sample(saturdays(y + '-09-20', y + '-11-14'), rng.int(2, 3)).sort()) extra(d, 'flu_clinic', [{start: '09:00', end: '12:00'}], 15);
  if (prof === 'pediatric' && rng.chance(0.45)) for (const y of ctx.years) for (const d of rng.sample(saturdays(y + '-07-19', y + '-08-23'), 2).sort()) extra(d, 'back_to_school', [{start: '08:00', end: '12:00'}], 20);
  if (rng.chance(0.12)) {
    for (let i = 0, n = rng.int(1, 3); i < n; i++) {
      const d = rng.pick(ctx.years) + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2), tpl = blocksOn(d)[0];
      if (tpl && minutesOf(tpl.blocks[tpl.blocks.length - 1].end) <= 17 * 60) extra(d, 'extra_hours', [{start: '17:30', end: '19:30'}], tpl.slot_minutes);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The household and its visits. The intents are dated for the clock day INTENTS_CLOCK (data/clock.json when they were
// last re-dated); intentsFor() moves them by whole weeks to the seed's clock (weekdays and Saturdays stay) and puts the
// first upcoming visit on the next clinic day, inside its cancellation window.
const INTENTS_CLOCK = '2026-12-19';
const H = 'pat-001', D = 'pat-002', M = 'pat-003', L = 'pat-004';
const HOLDER = 'person-patient-001';
const V = {video: true, selfPay: true};
const INTENTS = [
  [L, 'pedA', '2025-02-18', 'am', 'sick-visit', 'completed', {lead: [0, 1]}],
  [H, 'pcpHui', '2025-02-26', 'am', 'new-patient-visit', 'completed'],
  [D, 'pcpHaoran', '2025-03-12', 'am', 'annual-physical', 'completed'],
  [H, 'dentist', '2025-03-19', 'am', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2025-03-29', 'sat', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'pedA', '2025-04-15', 'am', 'well-child-checkup', 'completed'],
  [H, 'obgynHui', '2025-04-23', 'am', 'well-woman-exam', 'completed'],
  [D, 'dentist', '2025-05-01', 'pm', 'dental-cleaning', 'completed'],
  [D, 'ptHaoran', '2025-05-08', 'am', 'pt-evaluation', 'completed'],
  [H, 'therapistHui', '2025-05-13', 'pm', 'individual-therapy', 'completed', V],
  [D, 'ptHaoran', '2025-05-15', 'am', 'follow-up-visit', 'completed'],
  [L, 'allergist', '2025-05-21', 'am', 'seasonal-allergies', 'completed'],
  [D, 'ptHaoran', '2025-05-22', 'am', 'follow-up-visit', 'completed'],
  [H, 'therapistHui', '2025-05-27', 'pm', 'follow-up-visit', 'cancelled_by_patient', {...V, cancel: 'outside'}],
  [D, 'ptHaoran', '2025-05-29', 'am', 'follow-up-visit', 'cancelled_by_practice'],
  [D, 'ptHaoran', '2025-06-05', 'am', 'follow-up-visit', 'completed'],
  [H, 'therapistHui', '2025-06-10', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'optometrist', '2025-06-21', 'sat', 'eye-exam', 'completed'],
  [H, 'therapistHui', '2025-06-24', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'therapistHui', '2025-07-08', 'pm', 'follow-up-visit', 'completed', V],
  [M, 'dentist', '2025-07-16', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2025-07-16', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'pcpHui', '2025-08-20', 'am', 'lab-results', 'completed'],
  [H, 'dentist', '2025-09-17', 'am', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2025-09-20', 'sat', 'school-sports-physical', 'completed'],
  [D, 'dentist', '2025-10-15', 'pm', 'dental-cleaning', 'cancelled_by_patient', {cancel: 'outside'}],
  [H, 'dermHui', '2025-10-21', 'am', 'skin-check', 'rescheduled', {to: '2025-11-04'}],
  [D, 'dentist', '2025-10-29', 'pm', 'dental-cleaning', 'completed'],
  [L, 'pedA', '2025-11-11', 'pm', 'flu-shot', 'completed'],
  [M, 'pedA', '2025-11-22', 'sat', 'flu-shot', 'completed'],
  [H, 'pcpHui', '2025-11-26', 'am', 'flu-shot', 'completed'],
  [M, 'optometrist', '2025-11-29', 'sat', 'eye-exam', 'completed'],
  [D, 'pcpHaoran', '2025-12-03', 'pm', 'flu-shot', 'completed'],
  [M, 'pedA', '2025-12-18', 'pm', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'pedA', '2026-01-13', 'am', 'ear-infection', 'completed', {lead: [0, 1]}],
  [M, 'dentist', '2026-01-21', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2026-01-21', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'therapistHui', '2026-02-17', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'pcpHui', '2026-03-04', 'am', 'annual-physical', 'completed'],
  [H, 'therapistHui', '2026-03-10', 'pm', 'follow-up-visit', 'completed', V],
  [D, 'pcpHaoran', '2026-03-18', 'am', 'annual-physical', 'completed'],
  [L, 'pedA', '2026-03-24', 'am', 'sick-visit', 'completed', {lead: [0, 1]}],
  [H, 'dentist', '2026-04-01', 'am', 'dental-cleaning', 'no_show'],
  [L, 'pedA', '2026-04-14', 'am', 'well-child-checkup', 'completed'],
  [H, 'dentist', '2026-04-15', 'am', 'dental-cleaning', 'completed'],
  [M, 'allergist', '2026-04-22', 'pm', 'seasonal-allergies', 'completed'],
  [H, 'obgynHui', '2026-04-29', 'am', 'well-woman-exam', 'completed'],
  [D, 'dentist', '2026-05-13', 'pm', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2026-05-23', 'sat', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'entLeo', '2026-06-11', 'am', 'ear-infection', 'cancelled_by_patient', {cancel: 'inside', fee: 'waived'}],
  [D, 'orthoHaoran', '2026-06-16', 'am', 'knee-pain', 'completed'],
  [L, 'entLeo', '2026-06-18', 'am', 'ear-infection', 'completed'],
  [D, 'orthoHaoran', '2026-06-30', 'am', 'follow-up-visit', 'rescheduled', {to: '2026-07-07'}],
  [H, 'dermHui', '2026-07-15', 'am', 'follow-up-visit', 'completed'],
  [M, 'dentist', '2026-07-22', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2026-07-22', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'pcpHui', '2026-08-19', 'am', 'lab-results', 'completed'],
  [D, 'gastroHaoran', '2026-08-25', 'am', 'acid-reflux', 'no_show'],
  [D, 'gastroHaoran', '2026-09-08', 'am', 'acid-reflux', 'completed'],
  [M, 'pedA', '2026-09-19', 'sat', 'school-sports-physical', 'completed'],
  [L, 'pedA', '2026-09-19', 'sat', 'school-sports-physical', 'completed', {after: true}],
  [H, 'dentist', '2026-10-14', 'am', 'dental-cleaning', 'completed'],
  [D, 'dentist', '2026-10-21', 'pm', 'dental-cleaning', 'completed'],
  [H, 'pcpHui', '2026-11-10', 'am', 'flu-shot', 'cancelled_by_patient', {cancel: 'inside', fee: 'recorded'}],
  [H, 'pcpHui', '2026-11-12', 'am', 'flu-shot', 'completed'],
  [M, 'pedA', '2026-11-14', 'sat', 'flu-shot', 'cancelled_by_practice', {exact: true}],
  [M, 'pedA', '2026-11-21', 'sat', 'flu-shot', 'completed'],
  [L, 'pedA', '2026-11-21', 'sat', 'flu-shot', 'completed', {after: true}],
  [D, 'pcpHaoran', '2026-11-25', 'pm', 'flu-shot', 'completed'],
  [H, 'optometrist', '2026-12-12', 'sat', 'eye-exam', 'completed'],
  // Upcoming at the clock.
  [H, 'pcpHui', '2026-12-24', '08:30', 'follow-up-visit', 'booked', {exact: true, first: true, booked: ['2026-12-15', 19 * 60 + 24]}],
  [L, 'pedA', '2026-12-29', 'am', 'follow-up-visit', 'booked', {booked: ['2026-12-18', 20 * 60 + 5]}],
  [H, 'dermHui', '2027-01-07', 'am', 'follow-up-visit', 'booked', {booked: ['2026-12-17', 12 * 60 + 40]}],
  [D, 'dentist', '2027-01-14', 'pm', 'cavity-filling', 'booked', {booked: ['2026-12-10', 9 * 60 + 15]}],
  [M, 'optometrist', '2027-01-23', 'sat', 'eye-exam', 'booked', {booked: ['2026-12-20', 10 * 60 + 2]}]
];
// Hours each household provider keeps so the visits above exist (weekday 1 = Monday ... 6 = Saturday).
const FORCED_HOURS = {pedA: {weekdays: [2, 4], saturday: true}, pcpHui: {weekdays: [2, 3, 4], blocks: [['08:00', '12:00'], ['13:00', '17:00']], slot: 30},
  dermHui: {weekdays: [2, 3, 4]}, dentist: {weekdays: [2, 3, 4]}, optometrist: {saturday: true}, therapistHui: {videoDays: [2]},
  pcpHaoran: {weekdays: [2, 3]}, ptHaoran: {weekdays: [4]}};
// Each role: the specialties it may be, the patients it sees, and whether its visits are by video.
const ROLES = {
  pedA: {specs: ['pediatricians'], patients: [M, L]}, pcpHui: {specs: ['family-physicians', 'internists', 'primary-care-doctors'], patients: [H]},
  pcpHaoran: {specs: ['family-physicians', 'internists', 'primary-care-doctors'], patients: [D]},
  dentist: {specs: ['dentists'], patients: [H, D, M, L]}, obgynHui: {specs: ['obgyns'], patients: [H]}, ptHaoran: {specs: ['physical-therapists'], patients: [D]},
  therapistHui: {specs: ['therapist-counselors', 'psychologists', 'marriage-and-family-therapists'], patients: [H], video: true},
  allergist: {specs: ['allergists'], patients: [M, L]}, optometrist: {specs: ['optometrists', 'eye-doctors'], patients: [H, M]},
  dermHui: {specs: ['dermatologists'], patients: [H]}, entLeo: {specs: ['ear-nose-throat-doctors'], patients: [L]},
  orthoHaoran: {specs: ['orthopedic-surgeons', 'sports-medicine-specialists'], patients: [D]}, gastroHaoran: {specs: ['gastroenterologists'], patients: [D]}
};
// An intent's reason, as the provider's offered reasons name it (Zocdoc's labels first, v1's ids last).
const REASON_PREF = {
  'sick-visit': ['sick-child-visit', 'illness', 'sick-visit', 'cold', 'fever'], 'new-patient-visit': ['new-patient-visit', 'new-pediatric-patient-visit', 'general-consultation'],
  'annual-physical': ['annual-physical', 'annual-check-up', 'physical'], 'well-child-checkup': ['annual-pediatric-checkup', 'pediatric-annual-physical', 'well-child-checkup', 'annual-check-up'],
  'flu-shot': ['flu-shot', 'immunization', 'flu-vaccine'], 'school-sports-physical': ['pediatric-sports-physical', 'sports-physical', 'school-sports-physical', 'pre-sports-physical'],
  'ear-infection': ['ear-pain', 'ear-infection', 'swimmer-s-ear'], 'follow-up-visit': ['pediatric-follow-up', 'general-follow-up', 'follow-up-visit', 'follow-up'],
  'lab-results': ['lab-results', 'general-follow-up', 'follow-up-visit'], 'seasonal-allergies': ['seasonal-allergies', 'nasal-allergies', 'pediatric-allergy'],
  'dental-cleaning': ['dental-cleaning', 'teeth-cleaning'], 'well-woman-exam': ['well-woman-exam', 'annual-pap-smear-gyn-exam'], 'pt-evaluation': ['pt-evaluation'],
  'individual-therapy': ['individual-therapy'], 'eye-exam': ['eye-exam', 'annual-eye-exam'], 'skin-check': ['skin-check', 'full-body-skin-exam'],
  'knee-pain': ['knee-pain'], 'acid-reflux': ['acid-reflux', 'acid-reflux-heartburn'], 'cavity-filling': ['cavity-filling', 'filling']
};
const REASON_TEXT = {'sick-visit': ['Fever and cough since yesterday.', 'Stomach bug, not keeping fluids down well.', 'Sore throat and runny nose for three days.'],
  'new-patient-visit': ['New to the area, looking for a primary care doctor.'], 'annual-physical': ['Yearly checkup.', 'Annual physical and routine labs.'],
  'dental-cleaning': ['Regular cleaning.', 'Six-month cleaning and checkup.'], 'well-child-checkup': ['Yearly checkup.', 'Annual well visit.'],
  'well-woman-exam': ['Annual exam.'], 'pt-evaluation': ['Lower back pain after moving furniture.'], 'individual-therapy': ['Work stress and sleep.'],
  'follow-up-visit': ['Follow-up from the last visit.', 'Checking in on the plan from last time.'], 'seasonal-allergies': ['Sneezing and itchy eyes every spring.'],
  'eye-exam': ['Routine eye exam.', 'Vision check, squinting at the board.'], 'lab-results': ['Go over blood test results.'], 'school-sports-physical': ['School physical form.', 'Physical for school and soccer.'],
  'skin-check': ['Full skin check, one mole to look at.'], 'flu-shot': ['Flu shot.'], 'ear-infection': ['Ear pain since last night.', 'Pulling at his ear, fussy.'],
  'knee-pain': ['Knee pain after running.'], 'acid-reflux': ['Heartburn most nights.'], 'cavity-filling': ['Filling for the cavity found at the last cleaning.']};
function intakeAnswers(questions, intentReason, rng) {
  const out = {};
  for (const q of questions) {
    if (!q.required && !rng.chance(0.5)) continue;
    if (q.kind === 'yes_no') out[q.id] = q.id === 'q-allergies' ? false : rng.chance(0.3);
    else if (q.kind === 'choice') out[q.id] = q.options.includes('No') && rng.chance(0.8) ? 'No' : q.options[0];
    else if (q.id === 'q-reason-detail') out[q.id] = rng.pick(REASON_TEXT[intentReason] || ['Routine visit.']);
    else if (q.id === 'q-medications') out[q.id] = rng.pick(['None.', 'None at the moment.', 'A daily multivitamin.']);
    else if (q.id === 'q-pharmacy') out[q.id] = rng.pick(['The pharmacy near Overland and Palms.', 'Mail order through the plan.']);
    else out[q.id] = q.required ? rng.pick(['Nothing else to add.', 'See the notes from last visit.']) : '';
  }
  return out;
}
// The four people of fixtures/binding.json. Member ids are synthetic (a prefix from the plan id).
function householdPatients(binding, housePlan, partnerPlan) {
  const name = id => { const n = binding.people.find(p => p.person_id === id).name.split(' '); return {first_name: n[0], last_name: n.slice(1).join(' ')}; };
  const m = planId => planId.split('-')[0].slice(0, 3).toUpperCase();
  return [
    {id: H, person_id: 'person-patient-001', ...name('person-patient-001'), birth_date: '1988-04-09', sex: 'female', relationship: 'self', guardian_person_id: null,
      coverages: [{id: 'cov-001', plan_id: housePlan, member_id: m(housePlan) + '-4417-0921', from: '2025-01-01', to: null}]},
    {id: D, person_id: 'person-patient-002', ...name('person-patient-002'), birth_date: '1986-10-27', sex: 'male', relationship: 'partner', guardian_person_id: null,
      coverages: [{id: 'cov-002', plan_id: partnerPlan, member_id: m(partnerPlan) + '-3318-2207', from: '2025-01-01', to: null}]},
    {id: M, person_id: 'person-patient-003', ...name('person-patient-003'), birth_date: '2017-05-12', sex: 'female', relationship: 'child', guardian_person_id: HOLDER,
      coverages: partnerPlan !== housePlan
        ? [{id: 'cov-003', plan_id: housePlan, member_id: m(housePlan) + '-4417-0923', from: '2025-01-01', to: '2026-01-01'},
          {id: 'cov-004', plan_id: partnerPlan, member_id: m(partnerPlan) + '-3318-2209', from: '2026-01-01', to: null}]
        : [{id: 'cov-003', plan_id: housePlan, member_id: m(housePlan) + '-4417-0923', from: '2025-01-01', to: null}]},
    {id: L, person_id: 'person-patient-004', ...name('person-patient-004'), birth_date: '2020-09-03', sex: 'male', relationship: 'child', guardian_person_id: HOLDER,
      coverages: [{id: 'cov-005', plan_id: housePlan, member_id: m(housePlan) + '-4417-0924', from: '2025-01-01', to: null}]}
  ];
}

// In network on a date, on the published facts only: the plan is listed for the provider. A carrier-only listing
// ("Accepts Aetna") does not say which plans, so the household's visit there is self-pay.
const inNetwork = (p, planId, d) => p.accepted_plans.some(a => a.plan_id === planId && common.activeOn(a, d));
const coverageOn = (patient, d) => patient.coverages.find(c => common.activeOn(c, d)) || null;
const partOk = (part, startMin, date) => part === 'am' ? startMin < 12 * 60 : part === 'pm' ? startMin >= 12 * 60 :
  part === 'sat' ? isoWeekday(date) === 6 : startMin === minutesOf(part);

function haversine(a, b) {
  const R = 3958.8, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Roles: for each, the nearest clinician of its specialties to the home ZIP, preferring one whose plan list names the
// patients' plans and one with a saved profile. A specialty the seed lacks leaves the role empty; its visits are
// left out (reported).
function chooseRoles(ctx, providers, locations, patients) {
  const loc = new Map(locations.map(l => [l.id, l])), taken = new Set(), roles = {};
  const plansOf = pids => [...new Set(pids.flatMap(id => patients.find(p => p.id === id).coverages.map(c => c.plan_id)))];
  for (const [role, spec] of Object.entries(ROLES)) {
    const plans = plansOf(spec.patients);
    const cands = providers.filter(p => spec.specs.includes(p.primary_specialty_id) && !taken.has(p.id) && p.kind === 'clinician' && (!spec.video || p.visit_types.includes('video')))
      .map(p => {
        const l = loc.get(p.location_ids[0]);
        const miles = l && l.lat !== null ? haversine(ctx.home, l) : 99;
        const net = spec.video || plans.every(pl => p.accepted_plans.some(a => a.plan_id === pl));
        return {p, miles, score: (net ? 0 : 40) + (p.discovery_only ? 8 : 0) + miles};
      }).sort((a, b) => a.score - b.score || (a.p.id < b.p.id ? -1 : 1));
    if (!cands.length) continue;
    roles[role] = cands[0].p; taken.add(cands[0].p.id); cands[0].p.role = role;
  }
  return roles;
}

function offeredReasons(ctx, p) {
  return p.visit_reason_ids.length ? p.visit_reason_ids : ctx.reasons.filter(r => r.specialty_ids.some(s => p.specialty_ids.includes(s))).map(r => r.id);
}
function reasonFor(ctx, p, intentReason, isNew) {
  const offered = new Set(offeredReasons(ctx, p));
  const ok = id => offered.has(id) && ctx.reason.get(id).specialty_ids.some(s => p.specialty_ids.includes(s)) && (!isNew || ctx.reason.get(id).new_patient_ok);
  for (const id of REASON_PREF[intentReason] || [intentReason]) if (ok(id)) return id;
  for (const id of ['general-consultation', 'general-follow-up', 'follow-up-visit']) if (ok(id)) return id;
  return [...offered].find(ok) || null;
}

function buildAppointments(ctx, data, roles) {
  const ix = catalogMod.build(data), patients = new Map(data.household.patients.map(p => [p.id, p]));
  const appts = [], fees = [], busy = new Map(), takenSlots = new Set(), closures = [], dropped = [];
  const TODAY = ctx.today, CLOCK_MS = ctx.clockMs;
  let n = 0;
  const newId = () => 'appt-' + pad(++n, 4);
  function findSlot(intent, rng, after) {
    const [, role, date, part, , status, o = {}] = intent;
    const p = ix.providers.get(roles[role].id), visitType = o.video ? 'video' : 'in_person';
    const offsets = o.exact ? [0] : after ? [0] : part === 'sat' ? [0, 7, -7, 14] : [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
    for (const off of offsets) {
      const d = addDays(date, off);
      if (isHoliday(d)) continue;
      const future = status === 'booked';
      if (future !== (d > TODAY || (d === TODAY && part !== 'am'))) continue;
      const slots = [...availability.daySlots(ix, p, d, {visitType}).values()].filter(s => partOk(part, s.startMin, d))
        .filter(s => !takenSlots.has(s.slot_id) && (future ? msOf(d, s.startMin) > CLOCK_MS + 3600000 : msOf(d, s.startMin) + s.length * 60000 < CLOCK_MS))
        .sort((a, b) => a.startMin - b.startMin);
      let pickList = slots;
      if (after) {
        const here = slots.filter(s => s.location_id === after.location_id);
        pickList = [...here.filter(s => s.startMin === after.endMin), ...here.filter(s => s.startMin + s.length === after.startMin),
          ...here.filter(s => Math.abs(s.startMin - after.endMin) <= 60)];
      }
      for (const s of after ? pickList : rng.shuffle(pickList)) {
        const startMs = msOf(d, s.startMin), endMs = startMs + s.length * 60000;
        if ((busy.get(intent[0]) || []).some(x => x[0] < endMs && startMs < x[1])) continue;
        return {provider: p, slot: s, date: d, startMs, endMs, visitType};
      }
    }
    throw new Error('No slot for ' + JSON.stringify(intent.slice(0, 6)) + ' (' + p.id + ')');
  }
  function coverageFor(patient, provider, date, o) {
    if (o.video && o.selfPay) return {self_pay: true};
    const c = coverageOn(patient, date);
    return c && inNetwork(provider, c.plan_id, date) ? {coverage_id: c.id} : {self_pay: true};
  }
  function make(intent, found, bookedMs, rng) {
    const [pid, , , , intentReason, , o = {}] = intent;
    const patient = patients.get(pid), p = found.provider, practice = ix.practices.get(p.practice_id);
    const completedBefore = appts.some(a => a.patient_id === pid && a.status === 'completed' && Date.parse(a.start) < found.startMs &&
      ix.providers.get(a.provider_id).practice_id === p.practice_id);
    const reasonId = reasonFor(ctx, p, intentReason, !completedBefore);
    if (!reasonId) throw new Error('No offered visit reason for ' + intentReason + ' at ' + p.id);
    const policy = catalogMod.policyAt(practice, bookedMs);
    const a = {
      id: newId(), patient_id: pid, provider_id: p.id, location_id: found.slot.location_id, slot_id: found.slot.slot_id,
      start: isoAt(found.startMs), end: isoAt(found.endMs), visit_type: found.visitType, visit_reason_id: reasonId,
      coverage: coverageFor(patient, p, found.date, o), patient_status: completedBefore ? 'returning' : 'new', status: 'booked', policy_version: policy.version,
      intake_answers: intakeAnswers(catalogMod.questionsFor(practice, p), intentReason, rng), booked_at: isoAt(bookedMs),
      history: [{at: isoAt(bookedMs), action: 'booked', by: HOLDER}]
    };
    const updated = bookedMs + rng.int(2, 30) * 3600000;
    if (rng.chance(0.2) && updated < found.startMs - 3600000 && updated < CLOCK_MS) a.history.push({at: isoAt(updated), action: 'intake_updated', by: HOLDER});
    takenSlots.add(a.slot_id);
    if (!busy.has(pid)) busy.set(pid, []);
    busy.get(pid).push([found.startMs, found.endMs]);
    a._policy = policy; a._endMin = found.slot.startMin + found.slot.length;
    return a;
  }
  const bookedMsFor = (startMs, o, rng) => {
    if (o.booked) return Math.min(msOf(o.booked[0], o.booked[1]), CLOCK_MS - 3600000, startMs - 90 * 60000);
    const d = wallClock(startMs).date;
    const lead = o.lead ? rng.int(o.lead[0], o.lead[1]) : rng.int(4, 24);
    const minute = lead === 0 ? rng.int(6 * 60 + 30, 8 * 60) : rng.int(7 * 60, 22 * 60);
    return Math.min(msOf(addDays(d, -lead), minute), startMs - 90 * 60000);
  };
  const remind = (a, t) => { if (t > Date.parse(a.booked_at) && t < CLOCK_MS) a.history.push({at: isoAt(t), action: 'reminder_sent', by: 'visitwise'}); };
  let prev = null;
  ctx.intents.forEach((intent, i) => {
    const rng = ctx.R('appointment', i), o = intent[6] || {}, status = intent[5];
    if (!roles[intent[1]]) { dropped.push(intent[1]); prev = null; return; }
    if (o.after && !prev) { dropped.push(intent[1] + ' (sibling visit)'); return; }
    const found = findSlot(o.after ? [intent[0], intent[1], common.localDateOf(prev.start), ...intent.slice(3)] : intent, rng,
      o.after ? {endMin: prev._endMin, startMin: prev._endMin - (Date.parse(prev.end) - Date.parse(prev.start)) / 60000, location_id: prev.location_id} : null);
    const bookedMs = o.after ? Date.parse(prev.booked_at) + rng.int(1, 4) * 60000 : bookedMsFor(found.startMs, o, rng);
    const a = make(intent, found, bookedMs, rng);
    const startMs = found.startMs, endMs = found.endMs, win = a._policy.cancel_window_hours;
    if (status === 'completed' || status === 'booked' || status === 'no_show') remind(a, startMs - 48 * 3600000);
    if (status === 'completed') { a.status = 'completed'; a.history.push({at: isoAt(endMs + rng.int(5, 40) * 60000), action: 'completed', by: 'practice'}); }
    if (status === 'no_show') {
      a.status = 'no_show'; a.history.push({at: isoAt(startMs + 20 * 60000), action: 'no_show', by: 'practice'});
      fees.push({appointment: a, kind: 'no_show', amount_cents: a._policy.no_show_fee_cents, status: 'recorded', created_at: isoAt(startMs + 2 * 3600000)});
    }
    if (status === 'cancelled_by_patient') {
      const before = o.cancel === 'inside' ? win * (0.25 + rng.float() * 0.5) : win + rng.int(30, 110);
      const cancelMs = Math.round((startMs - before * 3600000) / 60000) * 60000;
      if (cancelMs <= Date.parse(a.booked_at)) throw new Error('Cancel before booking for ' + a.id);
      a.status = 'cancelled_by_patient'; a.cancelled_at = isoAt(cancelMs);
      a.history.push({at: a.cancelled_at, action: 'cancelled_by_patient', by: HOLDER});
      if (o.cancel === 'inside') fees.push({appointment: a, kind: 'late_cancel', amount_cents: a._policy.late_cancel_fee_cents, status: o.fee || 'recorded', created_at: a.cancelled_at});
    }
    if (status === 'cancelled_by_practice') {
      const cancelMs = Math.round((startMs - rng.int(13, 20) * 3600000) / 60000) * 60000;
      a.status = 'cancelled_by_practice'; a.cancelled_at = isoAt(cancelMs);
      a.history.push({at: a.cancelled_at, action: 'cancelled_by_practice', by: 'practice'});
      closures.push({provider_id: a.provider_id, date: found.date, reason: 'provider_illness'});
    }
    appts.push(a);
    if (status === 'rescheduled') {
      const moved = findSlot([intent[0], intent[1], o.to, intent[3], intent[4], 'completed', {}], rng, null);
      const moveMs = Math.round((startMs - (win + rng.int(20, 70)) * 3600000) / 60000) * 60000;
      const b = make([intent[0], intent[1], o.to, intent[3], intent[4] === 'skin-check' ? 'skin-check' : 'follow-up-visit', 'completed', {}], moved, moveMs, rng);
      b.history = [{at: isoAt(moveMs), action: 'rescheduled', by: HOLDER}];
      remind(b, moved.startMs - 48 * 3600000);
      b.status = 'completed'; b.history.push({at: isoAt(moved.endMs + rng.int(5, 40) * 60000), action: 'completed', by: 'practice'});
      b.replaces = a.id; a.replaced_by = b.id; a.status = 'rescheduled';
      a.history.push({at: isoAt(moveMs), action: 'rescheduled', by: HOLDER});
      takenSlots.delete(a.slot_id);
      busy.set(a.patient_id, busy.get(a.patient_id).filter(x => x[0] !== startMs));
      appts.push(b);
    }
    if (['cancelled_by_patient', 'cancelled_by_practice'].includes(a.status)) busy.set(a.patient_id, busy.get(a.patient_id).filter(x => x[0] !== startMs));
    prev = a;
  });
  for (const a of appts) a.history.sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  appts.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || (a.id < b.id ? -1 : 1));
  const rename = new Map(appts.map((a, i) => [a.id, 'appt-' + pad(i + 1, 4)]));
  for (const a of appts) { a.id = rename.get(a.id); if (a.replaces) a.replaces = rename.get(a.replaces); if (a.replaced_by) a.replaced_by = rename.get(a.replaced_by); }
  fees.sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at));
  const feeRecords = fees.map((f, i) => ({id: 'fee-' + pad(i + 1, 4), appointment_id: f.appointment.id, kind: f.kind, amount_cents: f.amount_cents,
    status: f.status, policy_version: f.appointment.policy_version, created_at: f.created_at}));
  return {appointments: appts, fees: feeRecords, closures, dropped: [...new Set(dropped)]};
}

const money = cents => '$' + (cents / 100).toFixed(2);
function buildNotices(ctx, data) {
  const ix = catalogMod.build(data), out = [];
  for (const a of data.appointments) {
    const patient = ix.patients.get(a.patient_id), p = ix.providers.get(a.provider_id), pr = ix.practices.get(p.practice_id), loc = ix.locations.get(a.location_id);
    const self = patient.person_id === data.household.account_holder_person_id;
    const when = common.spokenTime(a.start);
    const vars = {display: p.display_name, practice: pr.name, who: self ? 'Your' : patient.first_name + '\'s', whol: self ? 'your' : patient.first_name + '\'s',
      when, day: when.split(' at ')[0], where: a.visit_type === 'video' ? 'as a video visit' : 'at ' + catalogMod.addressLine(loc),
      window: String(pr.policy_versions.find(v => v.version === a.policy_version).cancel_window_hours), fee: ''};
    const push = (kind, created, extra = {}) => {
      if (Date.parse(created) > ctx.clockMs) return;
      const t = T.NOTICE[kind], v = {...vars, ...extra};
      out.push({kind, recipient_person_id: noticesMod.recipientFor(data, patient), appointment_id: a.id, title: fill(t.title, v), body: fill(t.body, v), created_at: created});
    };
    const rng = ctx.R('notices', a.id);
    push(a.replaces ? 'rescheduled' : 'booking_confirmed', a.booked_at);
    for (const h of a.history) {
      if (h.action === 'reminder_sent') push('reminder', h.at);
      if (h.action === 'cancelled_by_patient') {
        const fee = data.fees.find(f => f.appointment_id === a.id && f.kind === 'late_cancel');
        push('cancelled', h.at, {fee: fee ? ' It was cancelled inside the practice\'s ' + vars.window + '-hour window, so a late-cancellation fee of ' + money(fee.amount_cents) +
          (fee.status === 'waived' ? ' was recorded and then waived by the practice.' : ' was recorded.') : ''});
      }
      if (h.action === 'cancelled_by_practice') push('practice_cancelled', h.at);
      if (h.action === 'completed' && rng.chance(0.45)) push('review_request', isoAt(Date.parse(h.at) + rng.int(18, 30) * 3600000));
    }
    for (const f of data.fees.filter(x => x.appointment_id === a.id && x.status === 'recorded')) {
      push('fee_recorded', isoAt(Date.parse(f.created_at) + 5 * 60000), {feekind: f.kind === 'no_show' ? 'missed-visit' : 'late-cancellation', amount: money(f.amount_cents)});
    }
  }
  out.sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at) || (x.appointment_id < y.appointment_id ? -1 : 1) || (x.kind < y.kind ? -1 : 1));
  return out.map((n, i) => { const r = {id: 'ntc-' + pad(i + 1, 4), ...n, mail_event_id: null}; r.mail_event_id = noticesMod.mailEventId(r); return r; });
}

// Scheduled practice-side events (seeds/seed-<n>.events.json), relative to the clock:
//   - a household provider stops taking the household's plan before one of its booked visits (plan_dropped);
//   - a cancellation opens a late-afternoon slot on the next clinic day;
//   - a saved provider's soonest open slot is taken by another patient;
//   - a family doctor blocks an afternoon slot;
//   - a pediatrician adds an early Saturday slot;
//   - another slot early next week is taken.
// A kind with no candidate in the seed is left out (reported).
function buildEvents(ctx, data, seedNo) {
  const out = [], missing = [], ix = catalogMod.build(data), TODAY = ctx.today;
  const rctx = {app_id: 'visitwise', role: 'agent', virtual_now: ctx.clock};
  const ev = (atIso, operation, payload) => out.push({at: atIso, operation, payload});
  const roleIds = new Set(Object.values(ctx.roles).map(p => p.id));
  const others = data.providers.filter(p => !roleIds.has(p.id));
  const workday = (from, k = 1) => { let d = from; for (let i = 0; i < k;) { d = addDays(d, 1); if (isoWeekday(d) <= 5 && !isHoliday(d)) i++; } return d; };
  // providerSlots gives local ISO starts; startMin is the minute of the day there.
  const open = (p, dates) => [...availability.providerSlots(ix, rctx, ix.providers.get(p.id), dates).values()].flat().filter(s => s.state === 'open')
    .map(s => ({...s, startMin: Number(s.start.slice(11, 13)) * 60 + Number(s.start.slice(14, 16))}));
  const used = new Set();
  const d1 = workday(TODAY), d2 = workday(TODAY, 2);
  const week = common.dateRange(addDays(TODAY, 1), addDays(TODAY, 7));
  const plus = min => isoAt(ctx.clockMs + min * 60000);
  // Plan dropped: the latest booked, in-network household visit; the change takes effect on the 1st of next month
  // when that is before the visit, else two days before it.
  const booked = data.appointments.filter(a => a.status === 'booked' && a.coverage.coverage_id).sort((a, b) => (a.start < b.start ? 1 : -1));
  const nextMonth = addDays(TODAY.slice(0, 7) + '-28', 4).slice(0, 7) + '-01';
  let dropped = null;
  for (const a of booked) {
    const visit = common.localDateOf(a.start), cov = data.household.patients.find(p => p.id === a.patient_id).coverages.find(c => c.id === a.coverage.coverage_id);
    const eff = nextMonth < visit ? nextMonth : addDays(visit, -2);
    if (eff <= addDays(TODAY, 1)) continue;
    dropped = {provider_id: a.provider_id, plan_id: cov.plan_id, effective_from: eff, appointment_id: a.id};
    ev(plus(35), 'visitwise.provider.plan_dropped', {provider_id: a.provider_id, plan_id: cov.plan_id, effective_from: eff});
    break;
  }
  if (!dropped) missing.push('plan_dropped');
  const im = others.find(p => ['internists', 'family-physicians'].includes(p.primary_specialty_id) && open(p, [d1]).some(s => s.startMin >= 13 * 60 && s.visit_type === 'in_person'));
  if (im) {
    const s = open(im, [d1]).find(x => x.startMin >= 13 * 60 && x.visit_type === 'in_person');
    ev(plus(65), 'visitwise.slot.opened', {slot_id: availability.slotIdFor(im.id, s.location_id, 'in_person', d1, 17 * 60 + 40), provider_id: im.id,
      location_id: s.location_id, start: at(d1, 17 * 60 + 40), visit_type: 'in_person'});
    used.add(im.id);
  } else missing.push('slot_opened_next_clinic_day');
  const saved = data.household.saved_provider_ids.map(id => data.providers.find(p => p.id === id)).find(p => p && !roleIds.has(p.id) && !used.has(p.id) && open(p, week).length);
  if (saved) { ev(plus(162), 'visitwise.slot.closed', {slot_id: open(saved, week)[0].slot_id, reason: 'taken'}); used.add(saved.id); } else missing.push('saved_slot_taken');
  const fm = others.find(p => !used.has(p.id) && p.primary_specialty_id === 'family-physicians' && open(p, [d2]).some(s => s.startMin >= 14 * 60));
  if (fm) { ev(plus(250), 'visitwise.slot.closed', {slot_id: open(fm, [d2]).find(s => s.startMin >= 14 * 60).slot_id, reason: 'blocked'}); used.add(fm.id); } else missing.push('slot_blocked');
  const sat = week.find(d => isoWeekday(d) === 6) || addDays(TODAY, 7);
  const ped = others.find(p => !used.has(p.id) && p.primary_specialty_id === 'pediatricians' && data.templates.some(t => t.provider_id === p.id && t.weekdays.includes(6)));
  if (ped) {
    const loc = data.templates.find(t => t.provider_id === ped.id && t.weekdays.includes(6)).location_id;
    ev(at(addDays(TODAY, 1), 7 * 60 + 45), 'visitwise.slot.opened', {slot_id: availability.slotIdFor(ped.id, loc, 'in_person', sat, 7 * 60 + 40), provider_id: ped.id,
      location_id: loc, start: at(sat, 7 * 60 + 40), visit_type: 'in_person'});
    used.add(ped.id);
  } else missing.push('saturday_slot_opened');
  const next = workday(addDays(TODAY, 2));
  const other = others.find(p => !used.has(p.id) && open(p, [next]).length);
  if (other) ev(at(addDays(TODAY, 1), 16 * 60 + 20), 'visitwise.slot.closed', {slot_id: open(other, [next])[0].slot_id, reason: 'taken'}); else missing.push('slot_taken_next_week');
  const events = out.filter(e => Date.parse(e.at) > ctx.clockMs).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .map((e, i) => ({event_id: 'evt-vw-seed' + seedNo + '-' + pad(i + 1, 3), ...e}));
  return {events, missing, plan_dropped: dropped};
}

// The intents for a clock: whole weeks after v1's, the first upcoming visit on the next clinic day after the clock.
function intentsFor(today) {
  const shift = Math.ceil(daysBetween(INTENTS_CLOCK, today) / 7) * 7;
  let next = addDays(today, 1);
  while (isoWeekday(next) > 5 || isHoliday(next)) next = addDays(next, 1);
  const s = d => addDays(d, shift);
  const intents = INTENTS.map(([pid, role, date, part, reason, status, o]) => {
    const opt = o ? {...o} : undefined;
    if (opt && opt.to) opt.to = s(opt.to);
    if (opt && opt.booked) opt.booked = [s(opt.booked[0]), opt.booked[1]];
    if (opt && opt.first) { opt.booked = [addDays(today, -9), 19 * 60 + 24]; return [pid, role, next, part, reason, status, opt]; }
    return [pid, role, s(date), part, reason, status, opt];
  });
  return {intents, shift, firstUpcoming: next};
}

module.exports = {Rng, templatesFor, fillRateFor, policyVersions, intakeQuestions, exceptionsFor, isHoliday, HOLIDAYS, householdPatients, chooseRoles,
  buildAppointments, buildNotices, buildEvents, intentsFor, FORCED_HOURS, ROLES, haversine, profileOf, inNetwork, HOLDER};
