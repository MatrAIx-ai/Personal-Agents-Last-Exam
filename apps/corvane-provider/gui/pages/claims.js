// Claims: the practice's claims, one claim with its lines and, once Corvane processes it,
// what Corvane paid and what the patient owes; a received claim can be voided. New claims
// are sent from the form at /claims/new?member=<ID>.
import * as ui from '../lib/ui.js';
import * as flow from './workflow.js';

const KIND = {
  rows: 'claims', item: 'claim', idKey: 'claim_id',
  list: 'claims.list', get: 'claims.get', create: 'claims.submit', close: 'claims.void',
  route: 'claim', listRoute: 'claims', newRoute: 'claim-new',
  heading: 'Claim', numberLabel: 'Claim number', plural: 'claims', none: 'The practice has not submitted any claims.',
  newLabel: 'New claim', backLabel: 'All claims', filterLabel: 'Claims by status',
  statuses: {
    received: { label: 'Received', tone: 'info' },
    processed: { label: 'Processed', tone: 'success' },
    voided: { label: 'Voided', tone: 'neutral' },
  },
  amounts: [
    { key: 'corvane_paid_cents', label: 'Corvane paid' },
    { key: 'patient_owes_cents', label: 'Patient owes' },
  ],
  outcomes: { paid: { label: 'Paid', tone: 'success' }, denied: { label: 'Denied', tone: 'danger' } },
  notes: {
    received: 'Corvane has not processed this claim yet. The allowed amounts and payments appear here once it does.',
    voided: 'This claim was voided, so Corvane will not process it.',
  },
  columns: [['date_of_service', 'Date of service'], ['submitted_at', 'Submitted']],
  facts: [['Date of service', 'date_of_service', 'date'], ['Submitted', 'submitted_at', 'datetime'],
    ['Processed', 'processed_at', 'datetime'], ['Voided', 'voided_at', 'datetime']],
  closable: 'received',
  closeLabel: 'Void claim',
  closed: (claim) => ({
    kind: 'success',
    title: 'Claim voided',
    text: `Claim ${claim.claim_id} was voided on ${ui.formatDateTime(claim.voided_at)}. Corvane will not process it.`,
  }),
};

export const list = (ctx) => flow.recordList(ctx, KIND);
export const detail = (ctx) => flow.recordDetail(ctx, KIND);

export function create(ctx) {
  return flow.requestForm(ctx, {
    noun: 'claim',
    operation: 'claims.submit',
    dateKey: 'date_of_service',
    dateLabel: 'Date of service',
    formLabel: 'Claim',
    submitLabel: 'Submit claim',
    itemKey: 'claim',
    idKey: 'claim_id',
    detailRoute: 'claim',
    receipt: (claim) => ({
      kind: 'success',
      title: 'Claim submitted',
      text: `Corvane received claim ${claim.claim_id} on ${ui.formatDateTime(claim.submitted_at)}. Its status is Received until Corvane processes it.`,
    }),
  });
}
