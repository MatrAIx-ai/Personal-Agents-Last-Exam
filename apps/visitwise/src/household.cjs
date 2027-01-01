'use strict';
// The household: account holder, patients with guardians and plans on file, saved providers and active holds, with
// the virtual time and local date the read was made at (the account's home zone), and the care team.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const holds = require('./holds.cjs');
const notices = require('./notices.cjs');
const account = require('./account.cjs');
const {isUpcoming} = require('./appointments.cjs');
const {fail, nextId, keepId, today, nowIso, ageOn, tzLabel, log} = require('./common.cjs');

function patientView(ix, p, d) {
  const current = network.coverageOn(ix, p, d);
  return {id: p.id, person_id: p.person_id, first_name: p.first_name, last_name: p.last_name, birth_date: p.birth_date,
    age: ageOn(p.birth_date, d), sex: p.sex, relationship: p.relationship, guardian_person_id: p.guardian_person_id,
    is_dependent: p.guardian_person_id !== null, coverages: p.coverages.map(c => catalog.coverageView(ix, c, d)),
    current_coverage_id: current ? current.id : null};
}
const present = data => data.household.patients.filter(p => !p.archived_at);
const savedInOrder = data => [...data.saved].sort((a, b) => Date.parse(a.saved_at) - Date.parse(b.saved_at) || (a.id < b.id ? -1 : 1));

function get(ctx, data) {
  const ix = catalog.index(data), d = today(ctx, ix.tz), holder = account.holder(data);
  return {seed_id: data.seed_id ?? null, seed_schema: data.schema, account_id: data.account_id, account_holder_person_id: data.household.account_holder_person_id,
    account: {registered: data.account.registered, email: data.account.email, first_name: holder ? holder.first_name : null, last_name: holder ? holder.last_name : null},
    session: {signed_in: account.session(data).signed_in, email: account.session(data).email}, home_zip: data.home_zip,
    metro: {...catalog.metroRef(ix.home), time_zone: ix.tz, cities: ix.homePart().cities().map(c => ({...c}))},
    patients: present(data).map(p => patientView(ix, p, d)),
    saved_providers: savedInOrder(data).map(s => catalog.providerSummary(ix, ix.providers.get(s.provider_id))),
    unread_notices: notices.unreadCount(data), today: d, virtual_now: nowIso(ctx, ix.tz), holds: holds.active(ctx, data)};
}

const savedIds = data => savedInOrder(data).map(s => s.provider_id);
function savedAdd(ctx, data, args) {
  const ix = catalog.index(data);
  catalog.provider(ix, args.provider_id);
  if (ix.saved.has(args.provider_id)) fail('already_saved', 'The provider is already saved.');
  data.saved.push({id: nextId(data, 'saved'), provider_id: args.provider_id, saved_at: nowIso(ctx, ix.tz)});
  catalog.invalidate(data);
  log(ctx, 'visitwise.saved.added', {provider_id: args.provider_id, saved: data.saved.length});
  return {provider_id: args.provider_id, saved: true, saved_provider_ids: savedIds(data)};
}
function savedRemove(ctx, data, args) {
  const i = data.saved.findIndex(s => s.provider_id === args.provider_id);
  if (i < 0) fail('not_found', 'The provider ' + args.provider_id + ' is not saved.');
  keepId(data, 'saved');
  data.saved.splice(i, 1);
  catalog.invalidate(data);
  log(ctx, 'visitwise.saved.removed', {provider_id: args.provider_id, saved: data.saved.length});
  return {provider_id: args.provider_id, saved: false, saved_provider_ids: savedIds(data)};
}

// What the household and one clinician have had to do with each other.
function relation(ix, ctx, providerId, patientId = null) {
  const visits = (ix.appointmentsByProvider.get(providerId) || []).filter(a => !patientId || a.patient_id === patientId);
  const byStart = (a, b) => Date.parse(a.start) - Date.parse(b.start);
  const past = visits.filter(a => a.status === 'completed').sort(byStart), next = visits.filter(a => isUpcoming(ctx, a)).sort(byStart);
  return {saved: ix.saved.get(providerId) || null, past, next, last: past[past.length - 1] || null, visits: [...past, ...next]};
}
const visitRef = (ix, a) => (a ? {appointment_id: a.id, start: a.start, tz_label: tzLabel(ix.locations.get(a.location_id).tz), patient_id: a.patient_id,
  visit_reason: ix.pkg.reason.get(a.visit_reason_id)?.label || a.visit_reason_id} : null);
// Saved clinicians and those the household saw or is about to see: saved first, then by the last visit, latest first.
function careTeam(ctx, data, args) {
  const ix = catalog.index(data), patientId = args.patient_id ?? null;
  if (patientId) catalog.patient(ix, patientId);
  const ids = new Set([...ix.saved.keys(), ...data.appointments.filter(a => a.status === 'completed' || isUpcoming(ctx, a)).map(a => a.provider_id)]);
  const rows = [...ids].map(id => ({id, ...relation(ix, ctx, id, patientId)})).filter(r => !patientId || r.visits.length);
  const at = r => (r.last ? Date.parse(r.last.start) : r.next[0] ? Date.parse(r.next[0].start) : 0);
  rows.sort((a, b) => Boolean(b.saved) - Boolean(a.saved) || at(b) - at(a) || (a.id < b.id ? -1 : 1));
  return {patient_id: patientId, clinicians: rows.map(r => ({provider: catalog.providerSummary(ix, ix.providers.get(r.id)), saved: Boolean(r.saved),
    saved_at: r.saved ? r.saved.saved_at : null, past: r.past.length > 0, upcoming: r.next.length > 0, patient_ids: [...new Set(r.visits.map(a => a.patient_id))].sort(),
    visit_count: r.past.length, last_visit: visitRef(ix, r.last), next_visit: visitRef(ix, r.next[0])}))};
}

module.exports = {get, savedAdd, savedRemove, careTeam, relation, patientView, present};
