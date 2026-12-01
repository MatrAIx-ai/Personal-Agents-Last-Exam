'use strict';
const domain = require('./domain.cjs');
const invalid = (message) => { throw Object.assign(new Error(message), { code: 'invalid_seed' }); };
function validateSeed(ctx, data) {
  if (!ctx.binding.accounts.some((a) => a.app_id === 'bridge' && a.account_id === data.account_id)) invalid('Bridge account is not bound.');
  const groups = ['shifts', 'initial_shifts', 'offers', 'labs', 'enrollments', 'requests', 'transactions', 'attendance', 'notices'];
  for (const name of groups) {
    if (new Set(data[name].map((r) => r.id)).size !== data[name].length) invalid(`Duplicate ${name} ID.`);
  }
  const has = (name, id) => data[name].some((r) => r.id === id);
  const interval = (r) => { if (Date.parse(r.end) <= Date.parse(r.start)) invalid('An interval must have positive duration.'); };
  for (const shift of [...data.shifts, ...data.initial_shifts]) interval(shift);
  for (const lab of data.labs) interval(lab);
  for (const offer of data.offers) {
    if (!has('initial_shifts', offer.replaces_shift_id)) invalid('Offer refers to an unknown original shift.');
    if (offer.replacement) interval(offer.replacement);
  }
  for (const e of data.enrollments) {
    if (!has('labs', e.lab_id)) invalid('Enrollment refers to an unknown lab.');
    if ((e.status === 'cancelled') !== Boolean(e.cancelled_at)) invalid('Enrollment cancellation receipt mismatch.');
    if (e.cancelled_at && Date.parse(e.cancelled_at) < Date.parse(e.confirmed_at)) invalid('Cancellation predates confirmation.');
  }
  for (const r of data.requests) {
    if (!has('offers', r.offer_id) || !has('initial_shifts', r.effect.replaces_shift_id)) invalid('Request references an unknown offer or shift.');
    if (r.status === 'held' && r.accepted_at) invalid('A hold cannot imply acceptance.');
    if (['pending','colleague_accepted','approved'].includes(r.status) && !r.accepted_at) invalid('Executable request lacks explicit acceptance.');
    if (r.approvals.length > 2 || r.approvals.some((a, i) => a.by !== ['colleague','manager'][i])) invalid('Approval order is invalid.');
    if (r.status === 'approved' && r.approvals.length !== 2) invalid('Manager approval is missing.');
    if (r.status === 'colleague_accepted' && r.approvals.length !== 1) invalid('Colleague approval is missing.');
  }
  for (const a of data.attendance) {
    const lab = data.labs.find((l) => l.id === a.lab_id);
    if (!lab || Date.parse(a.published_at) < Date.parse(lab.end)) invalid('Invalid attendance publication.');
    if (a.attended !== (a.enrolled_at_start && !a.deferred && a.conflicting_shift_ids.length === 0)) invalid('Attendance contradicts its supporting facts.');
  }
  if (new Set(data.attendance.map((a) => a.lab_id)).size !== data.attendance.length) invalid('Duplicate lab attendance receipt.');
}
function handleTool(ctx, data, name, args) {
  const out = domain.handleTool(ctx, data, name, args);
  if (name.startsWith('bridge.work.')) out.result = { request: out.result };
  else if (['bridge.lab.confirm', 'bridge.lab.cancel'].includes(name)) out.result = { enrollment: out.result };
  else if (['bridge.cohort.defer','bridge.employment.resign','bridge.payroll.change','bridge.purchase'].includes(name)) out.result = { transaction: out.result };
  return out;
}
module.exports = { ...domain, handleTool, validateSeed,
  objects: () => ['bridge-account'], references: () => [],
  records: (data) => [{ id: 'bridge-account', account_id: data.account_id }],
};
