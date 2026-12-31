'use strict';
// Fee records: a late cancellation or a missed visit, at the amount of the booked policy version. Records only: Visitwise
// collects nothing, and the policies are part of the simulation, not what an office publishes.
const catalog = require('./catalog.cjs');
const {tzLabel} = require('./common.cjs');

function list(ctx, data, args) {
  const ix = catalog.index(data);
  if (args.patient_id) catalog.patient(ix, args.patient_id);
  const rows = data.fees.map(f => ({f, a: ix.appointments.get(f.appointment_id)}))
    .filter(({f, a}) => (!args.patient_id || a.patient_id === args.patient_id) && (!args.status || f.status === args.status))
    .sort((x, y) => Date.parse(y.f.created_at) - Date.parse(x.f.created_at) || (x.f.id < y.f.id ? 1 : -1));
  const sum = status => rows.reduce((n, {f}) => n + (f.status === status ? f.amount_cents : 0), 0);
  return {fees: rows.map(({f, a}) => {
    const provider = ix.published.get(a.provider_id);
    return {id: f.id, kind: f.kind, amount_cents: f.amount_cents, status: f.status, policy_version: f.policy_version, created_at: f.created_at,
      appointment: {id: a.id, start: a.start, tz_label: tzLabel(ix.locations.get(a.location_id).tz), provider_name: provider.display_name,
        practice_name: catalog.practiceOf(ix, provider).name, patient_id: a.patient_id}};
  }), totals: {recorded_cents: sum('recorded'), waived_cents: sum('waived')}};
}
module.exports = {list};
