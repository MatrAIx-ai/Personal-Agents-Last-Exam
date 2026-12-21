'use strict';
// Effective-dated facts, always evaluated on the visit's local date: plans a provider accepts, the patient's plan on
// file, new-patient acceptance and returning status.
const {activeOn} = require('./common.cjs');

// In network on date d: an accepted-plan record with from <= d < to (a null from or to is open-ended).
const inNetwork = (provider, planId, d) => provider.accepted_plans.some(a => a.plan_id === planId && activeOn(a, d));
// Could the provider be in network for planId on any date of [from, to]?
const acceptsInRange = (provider, planId, from, to) =>
  provider.accepted_plans.some(a => a.plan_id === planId && (a.from === null || a.from <= to) && (a.to === null || a.to > from));
// The patient's coverage active on d (coverages of one patient never overlap).
const coverageOn = (patient, d) => patient.coverages.find(c => activeOn(c, d)) || null;
// Accepting new patients on d: the latest accepting_new entry with from <= d (none yet = not accepting). A null from
// ("as of collection", v2 seeds) comes before every dated entry.
function acceptingOn(provider, d) {
  let current = null;
  for (const e of provider.accepting_new) {
    const from = e.from ?? '';
    if (from <= d && (!current || from >= (current.from ?? ''))) current = e;
  }
  return current ? current.accepting : false;
}
// Returning when the patient has a completed visit at the same practice that started before `beforeMs`.
function patientStatus(ix, patient, practiceId, beforeMs) {
  for (const a of ix.data.appointments) {
    if (a.patient_id !== patient.id || a.status !== 'completed' || Date.parse(a.start) >= beforeMs) continue;
    if (ix.providers.get(a.provider_id)?.practice_id === practiceId) return 'returning';
  }
  return 'new';
}
module.exports = {inNetwork, acceptsInRange, coverageOn, acceptingOn, patientStatus};
