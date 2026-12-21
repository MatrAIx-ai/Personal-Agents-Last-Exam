'use strict';
// Read-time derivations. Time-based states are computed from the virtual clock, never stored.
const { copy, ms, effectiveReports } = require('./util.cjs');
function offerView(offer, now) {
  const view = copy(offer);
  if (view.state === 'presented' && view.expires_at && ms(now) > ms(view.expires_at)) view.state = 'expired';
  return view;
}
function commitmentView(commitment, now) {
  const view = copy(commitment);
  view.overdue = view.status === 'pending' && view.perform_by !== null && ms(now) > ms(view.perform_by);
  view.fulfillment = fulfillment(commitment);
  return view;
}
// Promised versus performed, from the provider's reports that still count (a reissue voids earlier ones):
// `promised` while nothing is reported, `performed` once the reports cover the whole commitment (any report for
// one without an amount), `partly_performed` in between, and `not_performed` when it was withdrawn or a
// condition was missed with nothing reported. `performed_at` is the time of the report that completed it, or of
// the latest report for a partial one; `null` while it is only promised.
function fulfillment(m) {
  const reports = effectiveReports(m);
  const done = reports.reduce((sum, r) => sum + r.amount_minor, 0);
  const complete = reports.length > 0 && (!m.value || done >= m.value.amount_minor);
  const state = complete ? 'performed' : reports.length ? 'partly_performed'
    : ['revoked', 'condition_missed'].includes(m.status) ? 'not_performed' : 'promised';
  return { state, performed_at: reports.length ? reports[reports.length - 1].at : null };
}
function caseSummary(c) {
  const { case_id, topic_id, account_ref, status, tier, opened_at, closed_at } = c;
  return { case_id, topic_id, account_ref, status, tier, opened_at, closed_at };
}
// A case with the quick actions its chat offers now (computed, never stored).
function caseView(data, c, now) {
  const view = copy(c);
  view.available_actions = require('./policy.cjs').availableActions(data, c, now);
  return view;
}
module.exports = { offerView, commitmentView, caseSummary, caseView };
