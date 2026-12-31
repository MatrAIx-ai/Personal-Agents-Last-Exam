'use strict';
// Builds an account's history by living through it: every hold, booking, change and event goes through the App's own tools
// and event handlers at its own virtual time, so statuses, fees, notices and histories agree by construction and carry the
// App's current wording. Used to make fixtures/minimal.json (make-minimal.cjs), and by tests that need a past.
//
//   const r = replay(seed, {binding});             the seed is copied; its catalog is the package's unless `catalog` is given
//   r.at('2025-02-17T20:15:00-08:00');             moves the clock forward (never back)
//   const visit = r.book({patient_id, provider_id, visit_reason_id, from: '2025-02-18', ...});   first open time from a date on
//   r.complete(visit.id); r.write('reviews.submit', {...}); r.event('appointment.reminder_due', {...});
//   const data = r.finish('2026-12-19T09:00:00-08:00');
const path = require('node:path');
const packageData = require('../../src/data.cjs');
const plugin = require('../../plugin.cjs');
const {compile} = require('../schema-validator.cjs');

const root = path.resolve(__dirname, '..', '..');
const tools = new Map(require('../../tools.json').map(t => [t.name, {...t, valid: compile(t.inputSchema, root)}]));
const eventValid = compile(require('../../schemas/events.schema.json'), path.join(root, 'schemas'));
const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));

function replay(seed, {binding, catalog = null} = {}) {
  let data = structuredClone(seed), events = 0;
  const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: seed.virtual_now, binding};
  const check = () => { packageData.useCatalog(catalog); if (!seedValid(data)) throw Error('The replayed data does not match the seed schema'); plugin.validateSeed(ctx, data); };
  const run = {
    get data() { return data; },
    get now() { return ctx.virtual_now; },
    at(instant) {
      if (Date.parse(instant) < Date.parse(ctx.virtual_now)) throw Error('The clock cannot move back from ' + ctx.virtual_now + ' to ' + instant);
      ctx.virtual_now = instant;
      return run;
    },
    read(name, args = {}) {
      const t = tools.get('visitwise.' + name);
      if (!t.read_only || !t.valid(args)) throw Error('Not a valid read: ' + name + ' ' + JSON.stringify(args));
      packageData.useCatalog(catalog);
      return plugin.handleTool(ctx, data, t.name, args).result;
    },
    write(name, args = {}) {
      const t = tools.get('visitwise.' + name);
      if (t.read_only || !t.valid({...args, request_id: 'replay', expected_version: {epoch: 1, revision: 0}})) throw Error('Not a valid write: ' + name + ' ' + JSON.stringify(args));
      packageData.useCatalog(catalog);
      const out = plugin.handleTool(ctx, structuredClone(data), t.name, args);
      data = out.data;
      return out.result;
    },
    event(name, payload, at = ctx.virtual_now) {
      const event = {event_id: 'replay-' + String(++events).padStart(4, '0'), at, operation: 'visitwise.' + name, payload};
      if (!eventValid(event)) throw Error('Not a valid event: ' + JSON.stringify(event));
      run.at(at);
      packageData.useCatalog(catalog);
      data = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), event);
      return run;
    },
    // The first open time of a clinician from a local date on; `after` and `before` narrow the hour ("HH:MM").
    openTime({provider_id: providerId, from, visit_type: visitType, location_id: locationId, after = '00:00', before = '24:00', weekdays = null}) {
      for (let k = 0; k < 12; k++) {
        const start = new Date(Date.parse(from + 'T00:00:00Z') + k * 14 * 86400000).toISOString().slice(0, 10), end = new Date(Date.parse(start + 'T00:00:00Z') + 13 * 86400000).toISOString().slice(0, 10);
        const {days} = run.read('providers.availability', {provider_id: providerId, date_from: start, date_to: end, ...(visitType ? {visit_type: visitType} : {}), ...(locationId ? {location_id: locationId} : {})});
        for (const d of days) if (!weekdays || weekdays.includes(d.weekday)) for (const s of d.slots) if (s.state === 'open' && s.start.slice(11, 16) >= after && s.start.slice(11, 16) < before) return s;
      }
      throw Error('No open time for ' + providerId + ' from ' + from);
    },
    // The practice's required questions for a clinician, answered plainly, with the answers given on top.
    answers(providerId, given = {}) {
      const {provider, practice} = run.read('providers.get', {provider_id: providerId}), mine = new Set(provider.specialties.map(s => s.id));
      const asked = run.read('practices.get', {practice_id: practice.id}).intake_questions.filter(q => q.required && (!q.specialty_ids || q.specialty_ids.some(s => mine.has(s))));
      return {...Object.fromEntries(asked.map(q => [q.id, q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'Routine visit.'])), ...given};
    },
    hold(options) { return run.write('slots.hold', {slot_id: run.openTime(options).slot_id, patient_id: options.patient_id}).hold; },
    book({patient_id: patientId, visit_reason_id: reasonId, coverage_id: coverageId, self_pay: selfPay, note, answers, ...where}) {
      const hold = run.hold({patient_id: patientId, ...where});
      return run.write('appointments.book', {hold_id: hold.hold_id, patient_id: patientId, visit_reason_id: reasonId, intake_answers: run.answers(where.provider_id, answers),
        ...(coverageId ? {coverage_id: coverageId} : {}), ...(selfPay ? {self_pay: true} : {}), ...(note ? {note} : {})}).appointment;
    },
    reschedule(visit, where) {
      const hold = run.hold({patient_id: visit.patient.id, provider_id: visit.provider.id, visit_type: visit.visit_type, ...where});
      return run.write('appointments.reschedule', {appointment_id: visit.id, hold_id: hold.hold_id}).appointment;
    },
    visit: id => run.read('appointments.get', {appointment_id: id}).appointment,
    // Marks a visit done (or missed) some minutes after its end.
    complete(id, minutes = 20) { return run.event('appointment.completed', {appointment_id: id}, run.after(id, minutes)); },
    miss(id, minutes = 20) { return run.event('appointment.no_show', {appointment_id: id}, run.after(id, minutes)); },
    after(id, minutes) { const end = run.visit(id).end; return end.slice(0, 11) + new Date(Date.parse(end.slice(0, 19) + 'Z') + minutes * 60000).toISOString().slice(11, 19) + end.slice(19); },
    remind(id, hours = 24) {
      const visit = run.visit(id), at = new Date(Date.parse(visit.start) - hours * 3600000).toISOString().replace('.000Z', 'Z');
      return Date.parse(at) >= Date.parse(ctx.virtual_now) ? run.event('appointment.reminder_due', {appointment_id: id, lead_hours: hours}, at) : run;
    },
    // The account at the run's start: used holds and passed slot changes are dropped, and notices from before `readUntil` are read.
    finish(instant, {readUntil = instant} = {}) {
      run.at(instant);
      for (const n of data.notices) if (!n.read_at && Date.parse(n.created_at) < Date.parse(readUntil)) n.read_at = n.created_at;
      data.holds = [];
      data.slot_overrides = (data.slot_overrides || []).filter(o => Date.parse(o.start) > Date.parse(instant));
      delete data.counters;
      data.virtual_now = instant;
      check();
      return data;
    }
  };
  check();
  return run;
}
module.exports = {replay};
