'use strict';
// People in the household and their plans on file. A person added here is not in the shared people registry, so the App gives
// them an id of its own (person-local-<patient id>); notices about them go to their guardian or the account holder.
const catalog = require('./catalog.cjs');
const household = require('./household.cjs');
const {birthDate, adult} = require('./account.cjs');
const {coverageCheck, isUpcoming} = require('./appointments.cjs');
const {fail, nextId, keepId, today, nowIso, addDays, ageOn, requireDate, fold, log} = require('./common.cjs');

const ADULT = 18;
const localPersonId = patientId => 'person-local-' + patientId;

function checkPerson(ix, data, p, d) {
  const twin = household.present(data).find(x => x.id !== p.id && x.birth_date === p.birth_date && fold(x.first_name + ' ' + x.last_name) === fold(p.first_name + ' ' + p.last_name));
  if (twin) fail('patient_exists', p.first_name + ' ' + p.last_name + ' is already in this household (' + twin.id + ').');
  const minor = ageOn(p.birth_date, d) < ADULT;
  if (p.guardian_person_id === null) {
    if (minor || p.relationship === 'child') fail('guardian_required', p.first_name + ' needs a guardian: an adult of this household.');
    return;
  }
  const guardian = household.present(data).find(x => x.person_id === p.guardian_person_id);
  if (!guardian || guardian.id === p.id || ageOn(guardian.birth_date, d) < ADULT) fail('invalid_guardian', 'The guardian must be another adult of this household.');
}
// One spouse or partner, an adult; a child is younger than the account holder, a parent older.
function checkRelationship(data, p, d) {
  const holder = data.household.patients.find(x => x.relationship === 'self'), couple = r => r === 'spouse' || r === 'partner', no = why => fail('invalid_relationship', why);
  if (couple(p.relationship)) {
    if (ageOn(p.birth_date, d) < ADULT) no('A ' + p.relationship + ' must be an adult; ' + p.first_name + ' was born on ' + p.birth_date + '.');
    const other = household.present(data).find(x => x.id !== p.id && couple(x.relationship));
    if (other) no(other.first_name + ' ' + other.last_name + ' is already in this household as the ' + other.relationship + '.');
  }
  if (p.relationship === 'child' && holder && p.birth_date <= holder.birth_date) no('A child must be younger than the account holder, who was born on ' + holder.birth_date + '.');
  if (p.relationship === 'parent' && holder && p.birth_date >= holder.birth_date) no('A parent must be older than the account holder, who was born on ' + holder.birth_date + '.');
}
const done = (ctx, data, id) => { catalog.invalidate(data); const ix = catalog.index(data); return {patient: household.patientView(ix, ix.patients.get(id), today(ctx, ix.tz))}; };

function add(ctx, data, args) {
  if (!data.account.registered) fail('not_registered', 'This person has no Visitwise account yet; sign up first.');
  const ix = catalog.index(data), d = today(ctx, ix.tz), id = nextId(data, 'patient');
  const p = {id, person_id: localPersonId(id), first_name: args.first_name.trim(), last_name: args.last_name.trim(), birth_date: birthDate(args.birth_date, d), sex: args.sex,
    relationship: args.relationship, guardian_person_id: args.guardian_person_id ?? null, coverages: [], added_at: nowIso(ctx, ix.tz)};
  if (!p.first_name || !p.last_name) fail('invalid_arguments', 'A first and a last name are needed.');
  checkRelationship(data, p, d);
  checkPerson(ix, data, p, d);
  data.household.patients.push(p);
  log(ctx, 'visitwise.patient.added', {patient_id: id, dependent: p.guardian_person_id !== null});
  return done(ctx, data, id);
}
function update(ctx, data, args) {
  const ix = catalog.index(data), d = today(ctx, ix.tz), p = catalog.patient(ix, args.patient_id);
  const fields = ['first_name', 'last_name', 'birth_date', 'sex', 'relationship', 'guardian_person_id'].filter(k => args[k] !== undefined);
  if (!fields.length) fail('invalid_arguments', 'Give at least one field to change.');
  if (p.relationship === 'self' && fields.some(k => k === 'relationship' || k === 'guardian_person_id')) fail('account_holder', 'The account holder has no relationship or guardian to change.');
  if (args.birth_date !== undefined) birthDate(args.birth_date, d);
  if (args.birth_date !== undefined && p.relationship === 'self') adult(args.birth_date, d);
  const next = {...p, ...Object.fromEntries(fields.map(k => [k, typeof args[k] === 'string' ? args[k].trim() : args[k]]))};
  if (!next.first_name || !next.last_name) fail('invalid_arguments', 'A first and a last name are needed.');
  if (args.birth_date !== undefined || args.relationship !== undefined) checkRelationship(data, next, d);
  checkPerson(ix, data, next, d);
  Object.assign(p, next);
  log(ctx, 'visitwise.patient.updated', {patient_id: p.id, fields: fields.length});
  return done(ctx, data, p.id);
}
// Takes a person off the household's lists. Their past visits stay on record.
function remove(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.patient(ix, args.patient_id);
  if (p.relationship === 'self') fail('account_holder', 'The account holder cannot be removed.');
  const next = data.appointments.find(a => a.patient_id === p.id && isUpcoming(ctx, a));
  if (next) fail('has_upcoming_visits', p.first_name + ' has an upcoming visit (' + next.id + '). Cancel it first.');
  if (household.present(data).some(x => x.guardian_person_id === p.person_id)) fail('is_guardian', p.first_name + ' is the guardian of someone in this household. Choose another guardian first.');
  p.archived_at = nowIso(ctx, ix.tz);
  for (const h of data.holds || []) if (h.patient_id === p.id && !h.appointment_id && !h.released_at) h.released_at = p.archived_at;
  catalog.invalidate(data);
  log(ctx, 'visitwise.patient.removed', {patient_id: p.id});
  return {patient_id: p.id, removed: true};
}

// ---- insurance ------------------------------------------------------------------------------------------------------
const kindOf = (ix, c) => ix.plans.get(c.plan_id).kind;
// One plan of each kind (medical, dental, vision) at a time.
function checkOverlap(ix, p, c) {
  if (c.to !== null && c.to <= c.from) fail('invalid_date_range', 'The plan ends before it starts.');
  const clash = p.coverages.find(x => x !== c && kindOf(ix, x) === kindOf(ix, c) && (x.to === null || c.from < x.to) && (c.to === null || x.from < c.to));
  if (clash) fail('plan_overlap', p.first_name + ' already has the ' + kindOf(ix, c) + ' plan ' + ix.plans.get(clash.plan_id).name + ' (' + clash.id + ') on some of these dates. End or replace it.');
}
const NEEDED = {add: ['plan_id', 'member_id'], replace: ['coverage_id', 'plan_id', 'member_id', 'start_date'], end: ['coverage_id', 'end_date'], edit: ['coverage_id'], remove: ['coverage_id']};
const ALLOWED = {add: ['group_number', 'start_date', 'end_date'], replace: ['group_number', 'end_date'], end: [], edit: ['member_id', 'group_number'], remove: []};
function insuranceSet(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.patient(ix, args.patient_id), d = today(ctx, ix.tz), {action} = args;
  const also = args.also_patient_ids || [];
  if (also.length && action !== 'add') fail('invalid_arguments', 'also_patient_ids goes with the action add: one card for several people.');
  if (also.includes(p.id)) fail('invalid_arguments', p.first_name + ' is named twice.');
  const others = also.map(id => catalog.patient(ix, id));
  const given = ['coverage_id', 'plan_id', 'member_id', 'group_number', 'start_date', 'end_date'].filter(k => args[k] !== undefined);
  const missing = NEEDED[action].filter(k => !given.includes(k)), extra = given.filter(k => !NEEDED[action].includes(k) && !ALLOWED[action].includes(k));
  if (missing.length) fail('invalid_arguments', 'The action ' + action + ' needs ' + missing.join(', ') + '.');
  if (extra.length) fail('invalid_arguments', 'The action ' + action + ' does not take ' + extra.join(', ') + '.');
  if (args.start_date !== undefined) requireDate(args.start_date, 'start date');
  if (args.end_date !== undefined) requireDate(args.end_date, 'end date');
  const old = args.coverage_id === undefined ? null : p.coverages.find(c => c.id === args.coverage_id) || fail('not_found', 'The patient has no plan on file with the id ' + args.coverage_id + '.');
  if (args.plan_id !== undefined) catalog.plan(ix, args.plan_id);
  const to = args.end_date === undefined ? null : addDays(args.end_date, 1);     // the end date is the last covered day
  let coverage = old;
  if (action === 'add' || action === 'replace') {
    const from = args.start_date ?? d;
    if (action === 'replace') {
      if (from <= old.from) fail('invalid_date_range', 'The new plan must start after the old one did, on ' + old.from + '.');
      if (old.to === null || old.to > from) old.to = from;
    }
    coverage = {id: nextId(data, 'coverage'), plan_id: args.plan_id, member_id: args.member_id, group_number: args.group_number ?? null, from, to, added_at: nowIso(ctx, ix.tz)};
    p.coverages.push(coverage);
    for (const o of others) { const c = {...coverage, id: nextId(data, 'coverage')}; o.coverages.push(c); checkOverlap(ix, o, c); }
  } else if (action === 'end') old.to = to;
  else if (action === 'edit') {
    if (args.member_id === undefined && args.group_number === undefined) fail('invalid_arguments', 'Give a member_id or group_number to change.');
    if (args.member_id !== undefined) old.member_id = args.member_id;
    if (args.group_number !== undefined) old.group_number = args.group_number;
  } else {
    const used = data.appointments.find(a => a.coverage.coverage_id === old.id);
    if (used) fail('coverage_in_use', 'The visit ' + used.id + ' was booked under this plan, so it stays on file. End it instead.');
    keepId(data, 'coverage');
    p.coverages.splice(p.coverages.indexOf(old), 1);
    coverage = null;
  }
  if (coverage) checkOverlap(ix, p, coverage);
  catalog.invalidate(data);
  const after = catalog.index(data);
  // Booked visits are not changed; those whose plan no longer fits the visit date are named.
  const affected = data.appointments.filter(a => a.patient_id === p.id).map(a => ({appointment_id: a.id, reason: coverageCheck(after, ctx, a)}))
    .filter(x => x.reason === 'coverage_not_active' || x.reason === 'out_of_network');
  log(ctx, 'visitwise.insurance.set', {patient_id: p.id, action, coverage_id: coverage ? coverage.id : null, affected: affected.length});
  return {patient: household.patientView(after, p, d), coverage: coverage ? catalog.coverageView(after, coverage, d) : null,
    also: others.map(o => ({patient_id: o.id, coverage: catalog.coverageView(after, o.coverages.at(-1), d)})), affected_appointments: affected};
}

function cards(ctx, data, args) {
  const ix = catalog.index(data), d = today(ctx, ix.tz);
  const people = args.patient_id ? [catalog.patient(ix, args.patient_id)] : household.present(data);
  const order = {active: 0, upcoming: 1, ended: 2};
  return {cards: people.flatMap(p => p.coverages.map(c => {
    const v = catalog.coverageView(ix, c, d), carrier = ix.carriers.get(v.carrier_id);
    return {coverage_id: v.id, patient: {id: p.id, first_name: p.first_name, last_name: p.last_name}, carrier: catalog.markedRef(carrier), plan_id: v.plan_id, plan_name: v.plan_name,
      plan_type: v.plan_type, kind: v.kind, member_id: v.member_id, group_number: v.group_number, from: v.from, to: v.to, last_day: v.last_day,
      state: v.active_today ? 'active' : v.from > d ? 'upcoming' : 'ended'};
  }).sort((a, b) => order[a.state] - order[b.state] || (a.from < b.from ? 1 : -1)))};
}

module.exports = {add, update, remove, insuranceSet, cards, localPersonId};
