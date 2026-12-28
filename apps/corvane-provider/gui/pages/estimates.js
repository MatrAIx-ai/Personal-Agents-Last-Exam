// Estimates: the practice's pre-treatment estimate requests, one estimate with its lines
// and, once Corvane answers, what it would pay; a pending request can be cancelled.
// New requests are sent from the form at /estimates/new?member=<ID>.
import * as ui from '../lib/ui.js';
import * as flow from './workflow.js';

const KIND = {
  rows: 'estimates', item: 'estimate', idKey: 'estimate_id',
  list: 'estimates.list', get: 'estimates.get', create: 'estimates.request', close: 'estimates.cancel',
  route: 'estimate', listRoute: 'estimates', newRoute: 'estimate-new',
  heading: 'Estimate', numberLabel: 'Estimate number', plural: 'estimate requests', none: 'The practice has not requested any estimates.',
  newLabel: 'New estimate request', backLabel: 'All estimates', filterLabel: 'Estimates by status',
  statuses: {
    pending: { label: 'Pending', tone: 'info' },
    answered: { label: 'Answered', tone: 'success' },
    expired: { label: 'Expired', tone: 'warning' },
    cancelled: { label: 'Cancelled', tone: 'neutral' },
  },
  amounts: [
    { key: 'corvane_would_pay_cents', label: 'Corvane would pay' },
    { key: 'patient_would_owe_cents', label: 'Patient would owe' },
  ],
  outcomes: { paid: { label: 'Payable', tone: 'success' }, denied: { label: 'Not payable', tone: 'danger' } },
  notes: {
    pending: 'Corvane has not answered this request yet. The amounts appear here once it does.',
    answered: 'An estimate is not a promise of payment. The amounts are what Corvane would pay on the planned date, priced under the network named above.',
    expired: 'This estimate is past its valid-until date. Request a new estimate for current amounts.',
    cancelled: 'This request was cancelled, so Corvane will not answer it.',
  },
  columns: [['planned_date', 'Planned date'], ['requested_at', 'Requested']],
  after: [['valid_until', 'Valid until']],
  facts: [['Planned date', 'planned_date', 'date'], ['Requested', 'requested_at', 'datetime'], ['Answered', 'decided_at', 'datetime'],
    ['Cancelled', 'cancelled_at', 'datetime'], ['Valid until', 'valid_until', 'date']],
  closable: 'pending',
  closeLabel: 'Cancel estimate',
  closed: (estimate) => ({
    kind: 'success',
    title: 'Estimate cancelled',
    text: `Estimate ${estimate.estimate_id} was cancelled on ${ui.formatDateTime(estimate.cancelled_at)}. Corvane will not answer it.`,
  }),
};

export const list = (ctx) => flow.recordList(ctx, KIND);
export const detail = (ctx) => flow.recordDetail(ctx, KIND);

export function create(ctx) {
  return flow.requestForm(ctx, {
    noun: 'estimate request',
    operation: 'estimates.request',
    dateKey: 'planned_date',
    dateLabel: 'Planned date',
    formLabel: 'Estimate request',
    submitLabel: 'Send estimate request',
    itemKey: 'estimate',
    idKey: 'estimate_id',
    detailRoute: 'estimate',
    receipt: (estimate) => ({
      kind: 'success',
      title: 'Estimate request sent',
      text: `Corvane received estimate request ${estimate.estimate_id} on ${ui.formatDateTime(estimate.requested_at)}. Its status is Pending until Corvane answers it.`,
    }),
  });
}
