'use strict';
// Effective-dated facts, always evaluated on the visit's local date: plans a provider accepts, the patient's plans on
// file, new-patient acceptance and returning status.
const {activeOn} = require('./common.cjs');

// In network on date d: an accepted-plan record with from <= d < to (a null from or to is open-ended).
const inNetwork = (provider, planId, d) => provider.accepted_plans.some(a => a.plan_id === planId && activeOn(a, d));
// Could the provider be in network for planId on any date of [from, to]?
const acceptsInRange = (provider, planId, from, to) =>
  provider.accepted_plans.some(a => a.plan_id === planId && (a.from === null || a.from <= to) && (a.to === null || a.to > from));
const takesCarrier = (ix, provider, carrierId, d) =>
  provider.accepted_plans.some(a => ix.plans.get(a.plan_id)?.carrier_id === carrierId && activeOn(a, d)) ||
  (provider.accepted_carriers || []).some(a => a.carrier_id === carrierId && activeOn(a, d));

// Whether a published record puts the provider in network on d for a plan that `of` picks (the others are Visitwise's own).
const publishedOn = (provider, of, d) => provider.accepted_plans.some(a => of(a) && activeOn(a, d) && (a.source ?? 'published') === 'published');

// A patient may have one medical, one dental and one vision plan at a time. The plans active on d, medical first.
const KIND_ORDER = {medical: 0, dental: 1, vision: 2};
const coveragesOn = (ix, patient, d) => patient.coverages.filter(c => activeOn(c, d))
  .sort((a, b) => KIND_ORDER[ix.plans.get(a.plan_id).kind] - KIND_ORDER[ix.plans.get(b.plan_id).kind]);
// The plan a visit on d uses: the first active one the provider takes, otherwise the first active one (the medical plan).
function coverageOn(ix, patient, d, provider = null) {
  const active = coveragesOn(ix, patient, d);
  return (provider && active.find(c => inNetwork(provider, c.plan_id, d))) || active[0] || null;
}
// Accepting new patients on d: the latest accepting_new entry with from <= d (none yet = not accepting). A null from
// ("as of collection") comes before every dated entry.
function acceptingOn(provider, d) {
  let current = null;
  for (const e of provider.accepting_new) {
    const from = e.from ?? '';
    if (from <= d && (!current || from >= (current.from ?? ''))) current = e;
  }
  return current ? current.accepting : false;
}
// The patient's other booked visits that share time with [start, end): nobody is in two places at once. `except`: a visit that
// is about to move.
const overlapping = (ix, patientId, start, end, except = null) => ix.data.appointments
  .filter(a => a.patient_id === patientId && a.status === 'booked' && a.id !== except && Date.parse(a.start) < Date.parse(end) && Date.parse(start) < Date.parse(a.end))
  .map(a => ({appointment_id: a.id, provider_id: a.provider_id, provider_name: ix.published.get(a.provider_id).display_name, start: a.start, end: a.end}));
// Practices where the patient had a completed visit that started before `beforeMs`.
function seenAt(ix, patient, beforeMs) {
  const out = new Set();
  for (const a of ix.data.appointments) {
    if (a.patient_id === patient.id && a.status === 'completed' && Date.parse(a.start) < beforeMs) out.add(ix.providers.get(a.provider_id)?.practice_id);
  }
  return out;
}
// Returning when the patient has a completed visit at the same practice that started before `beforeMs`.
const patientStatus = (ix, patient, practiceId, beforeMs) => (seenAt(ix, patient, beforeMs).has(practiceId) ? 'returning' : 'new');

module.exports = {overlapping, inNetwork, publishedOn, acceptsInRange, takesCarrier, coveragesOn, coverageOn, acceptingOn, seenAt, patientStatus};
