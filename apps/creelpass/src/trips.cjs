'use strict';
// Trips and their checks (W4). Checks are derived at read time from stored records,
// the rule base and virtual_now; nothing here writes derived state.
const t = require('./time.cjs');
const {SPECIES, GROUPS, CRC_SPECIES, PUGET_SOUND_CRAB_AREAS} = require('./catalog.cjs');
const {fail, byId, member, water, fullName, copy} = require('./common.cjs');
const people = require('./people.cjs');
const cards = require('./cards.cjs');
const rules = require('./rules.cjs');
const trip = (data, id) => byId(data.trips, 'trip_id', id, 'Trip');
const span = x => ({start: t.at(x.date, x.start_time), end: t.at(x.date, x.end_time)});
function status(x, now) {
  if (x.state === 'cancelled') return 'cancelled';
  if (!t.before(now, span(x).end)) return 'done';
  // A rule change counts once it is published (its `at`), not when the event was recorded.
  return x.affected_by.some(a => t.notAfter(a.at, now)) ? 'affected' : 'planned';
}
// What a person must hold for this water and species (R1, R4).
function coverageNeeded(w, species) {
  if (species === 'dungeness_crab') return 'shellfish';
  return w.kind === 'marine_area' ? 'saltwater' : 'freshwater';
}
const needsCard = (w, species) => species === 'dungeness_crab' ? w.kind === 'marine_area' && PUGET_SOUND_CRAB_AREAS.includes(w.crc_area) : CRC_SPECIES.includes(species);
function checks(data, x, now) {
  const w = water(data, x.water_id), {start} = span(x), issues = [], rows = [];
  for (const s of x.species) {
    try {
      const r = rules.inEffect(data, w.water_id, s, start, now);
      rows.push({species: s, species_name: r.species_name, status: r.status, retain: r.retain, daily_limit: r.daily_limit,
        min_size_in: r.min_size_in, marked_only: r.marked_only, gear: r.gear, sources: r.sources, parts: r.parts, exceptions: r.exceptions});
      if (r.status === 'closed') issues.push({code: 'closed', species: s, message: w.name + ' is closed to ' + r.species_name + ' on ' + x.date + '.', rule_ids: r.sources.map(z => z.rule_id), basis: ['R9']});
      else if (r.status === 'open' && !r.retain) issues.push({code: 'retention_closed', species: s, message: r.species_name + ' may not be kept at ' + w.name + ' on ' + x.date + '.', rule_ids: r.sources.map(z => z.rule_id), basis: ['R9']});
      else if (r.status === 'unknown') issues.push({code: 'rule_unknown', species: s, message: 'Creelpass does not know the rule for ' + r.species_name + ' at ' + w.name + ' on ' + x.date + '; check the pamphlet and WDFW announcements.', rule_ids: [], basis: ['R9']});
      else if (r.status === 'varies') issues.push({code: 'rule_varies', species: s, message: r.notes[0] + ' Check which part you will fish.', rule_ids: r.sources.map(z => z.rule_id), basis: ['R9']});
    } catch (e) {
      if (e.code !== 'out_of_range') throw e;
      rows.push({species: s, species_name: SPECIES[s].name, status: 'unknown', retain: false, daily_limit: null, min_size_in: null, marked_only: false, gear: null, sources: []});
      issues.push({code: 'rules_unavailable', species: s, message: e.message, rule_ids: [], basis: ['R9']});
    }
  }
  const crew = x.member_ids.map(id => {
    const m = member(data, id), age = t.ageOn(m.date_of_birth, x.date), needs = people.needsLicense(m, x.date);
    const valid = h => !t.before(start, h.valid_from) && t.before(start, h.valid_until);
    const held = data.privileges.filter(h => h.member_id === id && valid(h));
    const productOf = h => data.products.find(p => p.product_id === h.product_id);
    const row = {member_id: id, name: fullName(m), age, needs_license: needs, license: null, cards: [], endorsement: null};
    if (needs) {
      for (const need of [...new Set(x.species.map(s => coverageNeeded(w, s)))]) {
        const h = held.find(h => h.kind === 'license' && productOf(h)?.covers.includes(need));
        if (!row.license || row.license.status === 'ok') row.license = h ? {status: 'ok', privilege_id: h.privilege_id, covers: need} : {status: 'license_missing', covers: need};
        if (!h) issues.push({code: 'license_missing', member_id: id, message: fullName(m) + ' (' + age + ') needs a license covering ' + need + ' on ' + x.date + '.', basis: ['R1']});
      }
    } else row.license = {status: 'not_needed', covers: null};
    for (const s of x.species.filter(s => needsCard(w, s))) {
      const options = data.cards.filter(c => c.member_id === id && c.covers.includes(s) && !c.report && !t.before(start, c.valid_from) && t.before(start, c.valid_until));
      const ready = options.find(c => c.delivery.state !== 'in_mail');
      const mail = options.find(c => c.delivery.state === 'in_mail');
      const st = ready ? 'ok' : mail ? 'card_in_mail' : 'card_missing';
      row.cards.push({species: s, status: st, card_id: (ready || mail)?.card_id || null});
      if (st !== 'ok') issues.push({code: st, member_id: id, species: s, message: fullName(m) + (st === 'card_in_mail' ? ' has a paper card for ' + SPECIES[s].name + ' still in the mail.' : ' needs a catch record card for ' + SPECIES[s].name + ' on ' + x.date + '.'), basis: ['R4', 'R8']});
    }
    if (x.species.includes('dungeness_crab') && needsCard(w, 'dungeness_crab')) {
      const e = held.find(h => h.kind === 'endorsement' && ['ps_crab_annual', 'ps_crab_temporary'].includes(h.product_id));
      row.endorsement = e ? {status: 'ok', privilege_id: e.privilege_id} : {status: 'endorsement_missing'};
      if (!e) issues.push({code: 'endorsement_missing', member_id: id, message: fullName(m) + ' needs the Puget Sound crab endorsement.', basis: ['R4']});
    }
    return row;
  });
  return {evaluated_at: now, trip_start: start, rules: rows, people: crew, issues, ok: issues.length === 0};
}
function view(data, x, now, {withChecks = true} = {}) {
  const w = data.waters.find(v => v.water_id === x.water_id);
  const out = {trip_id: x.trip_id, water_id: x.water_id, water_name: w ? w.name : x.water_id, date: x.date, start_time: x.start_time,
    end_time: x.end_time, species: x.species.slice(), member_ids: x.member_ids.slice(), notes: x.notes, status: status(x, now),
    affected_by: copy(x.affected_by.filter(a => t.notAfter(a.at, now))), created_at: x.created_at, updated_at: x.updated_at,
    history: copy(x.history.filter(h => t.notAfter(h.at, now)))};
  if (withChecks) out.checks = status(x, now) === 'cancelled' ? null : checks(data, x, now);
  return out;
}
function validate(data, fields, now) {
  water(data, fields.water_id);
  const unknown = fields.member_ids.filter(id => !data.members.some(m => m.member_id === id));
  if (unknown.length) fail('unknown_person', 'Not in this household: ' + unknown.join(', ') + '.');
  if (!t.isDate(fields.date)) fail('invalid_arguments', 'Trip date must be YYYY-MM-DD.');
  if (fields.end_time <= fields.start_time) fail('invalid_arguments', 'The trip must end after it starts.');
  const today = t.localDate(now);
  if (fields.date < today || !t.before(now, t.at(fields.date, fields.end_time))) fail('trip_in_past', 'The trip on ' + fields.date + ' ' + fields.start_time + '-' + fields.end_time + ' is before now (' + t.parts(now).date + ' ' + t.parts(now).time + ').');
}
// Whether a rule change touches a trip: its water, a target species and the trip's time.
function touches(data, x, rule, change) {
  const w = data.waters.find(v => v.water_id === x.water_id);
  if (!w || !rules.appliesTo(rule, w)) return false;
  if (!x.species.some(s => rule.species.some(r => r === s || (GROUPS[r] || []).includes(s)))) return false;
  const {start, end} = span(x), from = change === 'rescinded' && rule.rescinded ? rule.rescinded.effective_at : rule.effective_from;
  const until = change === 'rescinded' ? null : rule.effective_until;
  return !(t.before(end, from) || (until && !t.before(start, until)));
}
module.exports = {trip, span, status, checks, view, validate, needsCard, touches};
