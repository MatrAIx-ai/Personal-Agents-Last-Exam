'use strict';
// Catch record cards (W3; R4-R8). Entries are append-only: a correction points to
// the entry it replaces or voids, and both stay visible.
const t = require('./time.cjs');
const {SPECIES, GROUPS, PUGET_SOUND_CRAB_AREAS} = require('./catalog.cjs');
const {fail, copy, byId, nextId} = require('./common.cjs');
const rules = require('./rules.cjs');
const FISH = [...GROUPS.salmon, 'steelhead', 'white_sturgeon'];
const SPACES = {white_sturgeon: 2, pacific_halibut: 6};
const ELECTRONIC_FROM = '2026-27';
const KIND_NAMES = {fish: 'Catch record card', halibut: 'Catch record card + halibut', crab_summer: 'Puget Sound crab card, summer', crab_winter: 'Puget Sound crab card, winter'};
const card = (data, id) => byId(data.cards, 'card_id', id, 'Catch record card');
// Species a card of this kind covers. A fish card also carries halibut before the
// separate halibut card existed (2025-07-01), and with a short-term or youth license (WAC 220-310-020(4)).
function coverage(kind, {halibut = false} = {}) {
  if (kind === 'fish') return halibut ? [...FISH, 'pacific_halibut'] : FISH.slice();
  if (kind === 'halibut') return ['pacific_halibut'];
  return ['dungeness_crab'];
}
const spacesFor = covers => Object.fromEntries(Object.entries(SPACES).filter(([s]) => covers.includes(s)));
// Validity, report opening and deadline for a card of `kind` in `licenseYear`.
function window(kind, licenseYear, issuedAt) {
  const {from, to} = t.licenseYearBounds(licenseYear), start = Number(licenseYear.slice(0, 4));
  const later = (a, b) => (t.before(a, b) ? b : a);
  if (kind === 'fish' || kind === 'halibut') {
    return {valid_from: later(t.startOfDay(from), issuedAt), valid_until: t.startOfNextDay(to),
      report_deadline: t.startOfNextDay((start + 1) + '-04-30'), season: null};
  }
  const labor = t.laborDay(start);
  if (kind === 'crab_summer') {
    return {valid_from: later(t.startOfDay(from), issuedAt), valid_until: t.startOfNextDay(labor),
      report_deadline: t.startOfNextDay(start + '-10-01'), season: 'Summer ' + start};
  }
  return {valid_from: later(t.startOfNextDay(labor), issuedAt), valid_until: t.startOfDay((start + 1) + '-01-01'),
    report_deadline: t.startOfNextDay((start + 1) + '-02-01'), season: 'Winter ' + start};
}
// The crab card an endorsement bought on `date` comes with: summer through Labor Day,
// winter until December 31, none from January to March (no Puget Sound season).
function crabKindOn(date, licenseYear) {
  const start = Number(licenseYear.slice(0, 4));
  if (date < start + '-04-01') return 'crab_summer';
  if (date <= t.laborDay(start)) return 'crab_summer';
  if (date <= start + '-12-31') return 'crab_winter';
  return null;
}
function effectiveEntries(c) {
  const final = new Map();
  for (const e of c.entries) {
    if (!e.corrects) final.set(e.entry_id, e);
    else {
      let root = e.corrects;
      while (true) { const p = c.entries.find(x => x.entry_id === root); if (!p || !p.corrects) break; root = p.corrects; }
      final.set(root, e.action === 'void' ? null : e);
    }
  }
  return [...final.values()].filter(Boolean);
}
function totals(c) {
  const by = {};
  for (const e of effectiveEntries(c)) {
    const key = e.species + '|' + e.crc_area + (e.mark ? '|' + e.mark : '');
    by[key] = by[key] || {species: e.species, crc_area: e.crc_area, mark: e.mark || null, count: 0};
    by[key].count += e.count;
  }
  return Object.values(by).sort((a, b) => a.species.localeCompare(b.species) || a.crc_area.localeCompare(b.crc_area));
}
const used = (c, species) => effectiveEntries(c).filter(e => e.species === species).reduce((n, e) => n + e.count, 0);
const fullSpecies = c => Object.entries(c.spaces).filter(([s, n]) => used(c, s) >= n).map(([s]) => s);
function status(c, now) {
  if (c.report) return 'reported';
  if (c.delivery.state === 'in_mail') return 'in_mail';
  if (t.before(now, c.valid_from)) return 'not_yet_valid';
  if (t.before(now, c.valid_until)) {
    const unlimited = c.covers.some(s => !(s in c.spaces));
    return !unlimited && fullSpecies(c).length === Object.keys(c.spaces).length ? 'full' : 'usable';
  }
  return t.before(now, c.report_deadline) ? 'report_due' : 'overdue';
}
// A crab card missing its report at the deadline owes the $10 fee until a later
// crab endorsement collects it (R7).
const feeOwed = (c, now) => c.kind.startsWith('crab_') && !c.fee_settled_by && !t.before(now, c.report_deadline) &&
  (!c.report || !t.before(c.report.submitted_at, c.report_deadline));
function view(data, c, now, {entries = false} = {}) {
  const m = data.members.find(x => x.member_id === c.member_id);
  const out = {card_id: c.card_id, member_id: c.member_id, member_name: m ? m.first_name + ' ' + m.last_name : c.member_id,
    kind: c.kind, kind_name: KIND_NAMES[c.kind], format: c.format, license_year: c.license_year, season: c.season,
    covers: c.covers.slice(), spaces: copy(c.spaces), full_species: fullSpecies(c), valid_from: c.valid_from,
    valid_until: c.valid_until, report_opens_at: c.valid_until, report_deadline: c.report_deadline,
    status: status(c, now), delivery: copy(c.delivery), purchase_id: c.purchase_id, version: c.version,
    entry_count: effectiveEntries(c).length, totals: totals(c), report: copy(c.report), admin_fee_owed: feeOwed(c, now),
    basis: ['R4', 'R6', 'R7', 'R8']};
  if (entries) {
    const live = new Set(effectiveEntries(c).map(e => e.entry_id));
    out.entries = c.entries.map(e => ({...copy(e), superseded: !live.has(e.entry_id)}));
  }
  return out;
}
function usableOn(c, date, now) {
  const s = status(c, now);
  if (s === 'reported') fail('already_reported', 'Card ' + c.card_id + ' was reported on ' + t.localDate(c.report.submitted_at) + '; it takes no more entries (R7).');
  if (s === 'in_mail') fail('card_not_usable', 'Card ' + c.card_id + ' is a paper card still in the mail; it is usable once it arrives (R8).');
  const start = t.localDate(c.valid_from), end = t.localDate(c.valid_until);
  if (date < start || date >= end) fail('card_not_usable', 'Card ' + c.card_id + ' is valid from ' + t.sayDate(start) + ' until the end of ' + t.sayDate(t.addDays(end, -1)) + '; it was not usable on ' + t.sayDate(date) + '.');
  // A paper card bought online is usable from the day it arrives (R8).
  if (c.delivery.delivered_at && date < t.localDate(c.delivery.delivered_at)) {
    fail('card_not_usable', 'Paper card ' + c.card_id + ' arrived on ' + t.sayDate(t.localDate(c.delivery.delivered_at)) + '; catch from ' + t.sayDate(date) + ' cannot be entered on it (R8).');
  }
}
function waterForArea(data, area) {
  return data.waters.find(w => w.crc_area === area && w.kind === 'marine_area') || data.waters.find(w => w.crc_area === area) || null;
}
function checkFields(e) {
  const need = [];
  if (GROUPS.salmon.includes(e.species) && !e.mark) need.push('mark (marked or unmarked adipose fin)');
  if (e.species === 'steelhead' && !e.mark) need.push('mark (hatchery or wild)');
  if (e.species === 'white_sturgeon' && !(e.length_in > 0)) need.push('length_in');
  if (e.species === 'pacific_halibut' && !e.vessel_type) need.push('vessel_type (charter or private)');
  if (need.length) fail('missing_field', 'A ' + SPECIES[e.species].name + ' entry needs ' + need.join(', ') + ' (R5).');
  if (e.species === 'dungeness_crab' && !PUGET_SOUND_CRAB_AREAS.includes(e.crc_area)) {
    fail('invalid_arguments', 'Crab entries name a Puget Sound CRC area: ' + PUGET_SOUND_CRAB_AREAS.join(', ') + '.');
  }
  if (e.species !== 'dungeness_crab' && e.count !== 1) fail('invalid_arguments', 'Fish are entered one per line; only crab entries carry a count above 1.');
}
// A rule breach does not block an entry; the entry carries a warning with the rule IDs.
function ruleWarning(data, entry, w, now, c) {
  if (!w) return null;
  const date = entry.date, instant = date === t.localDate(now) ? now : t.at(date, '12:00');
  let r;
  try { r = rules.inEffect(data, w.water_id, entry.species, instant, now); } catch { return null; }
  const ids = r.sources.map(s => s.rule_id), problems = [];
  if (r.status === 'closed') problems.push('the water was closed to ' + r.species_name + ' that day');
  else if (!r.retain) problems.push(r.species_name + ' could not be kept that day');
  if (r.status === 'open' && r.retain && r.marked_only && entry.mark === 'unmarked') problems.push('only adipose-clipped (marked) fish could be kept');
  if (r.daily_limit !== null && r.status === 'open') {
    const same = effectiveEntries(c).filter(e => e.date === date && e.species === entry.species && e.entry_id !== entry.corrects)
      .reduce((n, e) => n + e.count, 0) + entry.count;
    if (same > r.daily_limit) problems.push('the daily limit is ' + r.daily_limit);
  }
  return problems.length ? {message: 'Kept against the rule in effect: ' + problems.join('; ') + '.', rule_ids: ids, basis: ['R9']} : null;
}
function addEntry(ctx, data, args, {correcting} = {}) {
  const c = card(data, args.card_id), now = ctx.virtual_now, today = t.localDate(now);
  const owner = data.members.find(m => m.member_id === c.member_id);
  if (args.member_id && args.member_id !== c.member_id) fail('card_not_usable', 'A card is used only by its holder (' + owner.first_name + '); cards are not loaned (R5).');
  if (args.date > today) fail('entry_in_future', 'Catch dated ' + args.date + ' is after today (' + today + ').');
  usableOn(c, args.date, now);
  if (!c.covers.includes(args.species)) fail('card_not_usable', 'Card ' + c.card_id + ' does not cover ' + (SPECIES[args.species]?.name || args.species) + '.');
  const entry = {entry_id: nextId(data, 'entry', 'e'), date: args.date, recorded_at: now, crc_area: args.crc_area,
    water_id: args.water_id || null, species: args.species, count: args.count ?? 1, mark: args.mark || null,
    length_in: args.length_in ?? null, vessel_type: args.vessel_type || null, corrects: correcting ? correcting.entry_id : null,
    action: correcting ? (args.void ? 'void' : 'replace') : 'add', reason: args.reason || null, rule_warning: null};
  const w = entry.water_id ? byId(data.waters, 'water_id', entry.water_id, 'Water') : waterForArea(data, entry.crc_area);
  if (w && entry.water_id && w.crc_area && w.crc_area !== entry.crc_area) fail('invalid_arguments', w.name + ' is CRC area ' + w.crc_area + ', not ' + entry.crc_area + '.');
  if (!entry.water_id && w) entry.water_id = w.water_id;
  if (entry.action !== 'void') {
    checkFields(entry);
    const limit = c.spaces[entry.species];
    if (limit !== undefined) {
      const already = used(c, entry.species) - (correcting && correcting.species === entry.species ? correcting.count : 0);
      if (already + entry.count > limit) fail('card_full', 'The ' + SPECIES[entry.species].name + ' spaces on card ' + c.card_id + ' are full (' + limit + ') (R6).');
      const first = data.cards.filter(x => x.member_id === c.member_id && x.license_year === c.license_year && x.covers.includes(entry.species))
        .sort((a, b) => t.ms(a.valid_from) - t.ms(b.valid_from) || a.card_id.localeCompare(b.card_id))[0];
      if (first && first.card_id !== c.card_id && used(first, entry.species) >= first.spaces[entry.species]) {
        fail('card_full', 'The first card ' + first.card_id + ' is full for ' + SPECIES[entry.species].name + '; a second card may not be used to keep it (R6).');
      }
    }
    entry.rule_warning = ruleWarning(data, entry, w, now, c);
  }
  c.entries.push(entry);
  c.version += 1;
  return {card: c, entry};
}
function correct(ctx, data, args) {
  const c = card(data, args.card_id);
  const original = c.entries.find(e => e.entry_id === args.entry_id);
  if (!original) fail('not_found', 'Entry ' + args.entry_id + ' is not on card ' + c.card_id + '.');
  // Follow the chain of corrections (e1 corrected by e2, e2 by e3) to the entry that stands now.
  let cur = original;
  for (let next; (next = c.entries.find(e => e.corrects === cur.entry_id));) cur = next;
  if (cur.action === 'void') fail('invalid_state', 'Entry ' + args.entry_id + ' was voided by entry ' + cur.entry_id + '; there is nothing to correct.');
  const live = effectiveEntries(c).find(e => e.entry_id === cur.entry_id);
  if (!live) fail('invalid_state', 'Entry ' + args.entry_id + ' no longer stands on card ' + c.card_id + '.');
  if (c.report) fail('already_reported', 'Card ' + c.card_id + ' is reported; entries can no longer be corrected (R7).');
  const changed = Object.fromEntries(Object.entries(args).filter(([k, v]) => v !== undefined && ['date', 'crc_area', 'water_id', 'species', 'count', 'mark', 'length_in', 'vessel_type'].includes(k)));
  // A new catch area without a water means the water of that area, not the old one.
  if ('crc_area' in changed && !('water_id' in changed) && changed.crc_area !== live.crc_area) changed.water_id = undefined;
  const base = {...live, ...changed};
  return addEntry(ctx, data, {...base, card_id: c.card_id, reason: args.reason, void: !!args.void}, {correcting: live});
}
// Reports open at the end of the card's season or license year; an electronic crab
// card with no catch may be closed with a no-harvest report during its season (R7).
function reportCheck(c, now) {
  if (c.report) fail('already_reported', 'Card ' + c.card_id + ' was already reported.');
  const entries = effectiveEntries(c), kind = entries.length ? 'catch' : 'no_harvest';
  if (t.before(now, c.valid_until)) {
    const early = c.format === 'electronic' && c.kind.startsWith('crab_') && kind === 'no_harvest' && !t.before(now, c.valid_from);
    if (!early) fail('report_not_open', 'Card ' + c.card_id + ' can be reported from ' + c.valid_until + ', the end of its ' + (c.season || 'license year') + '; only an electronic crab card with no catch may report no harvest during its season (R7).');
  }
  return kind;
}
function preview(ctx, data, args) {
  const c = card(data, args.card_id), now = ctx.virtual_now, kind = reportCheck(c, now);
  const p = {preview_id: nextId(data, 'preview', 'rp'), card_id: c.card_id, card_version: c.version, created_at: now,
    expires_at: t.plusMinutes(now, 15), kind, totals: totals(c), late: !t.before(now, c.report_deadline), used_at: null};
  data.previews.push(p);
  return p;
}
function report(ctx, data, args) {
  const now = ctx.virtual_now, p = byId(data.previews, 'preview_id', args.preview_id, 'Report preview');
  const c = card(data, p.card_id);
  if (c.report) fail('already_reported', 'Card ' + c.card_id + ' was already reported.');
  if (p.used_at || c.version !== p.card_version || !t.before(now, p.expires_at)) {
    fail('preview_stale', 'This report preview no longer matches card ' + c.card_id + ' or expired at ' + t.say(p.expires_at) + '; preview the report again.');
  }
  const kind = reportCheck(c, now);
  c.report = {report_id: nextId(data, 'report', 'rpt'), submitted_at: now, kind, totals: totals(c), late: !t.before(now, c.report_deadline)};
  c.version += 1;
  p.used_at = now;
  return c;
}
module.exports = {FISH, SPACES, ELECTRONIC_FROM, KIND_NAMES, card, coverage, spacesFor, window, crabKindOn, effectiveEntries,
  totals, used, fullSpecies, status, feeOwed, view, addEntry, correct, preview, report, waterForArea};
