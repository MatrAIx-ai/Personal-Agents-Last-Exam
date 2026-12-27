'use strict';
// Standalone runnable walkthrough using fresh synthetic input and zero runtime/sibling imports.
const assert = require('node:assert/strict');
const { setup } = require('../tests/harness.cjs');

const h = setup(undefined, '2026-11-12T09:00:00-05:00');

// 1. Discover decentralized DOI Bureau of Land Management component & stats (W1).
const blm = h.call('agency.get', { component_id: 'doi-blm' }).component;
const stats = h.call('stats.query', { component_id: 'doi-blm' });

// 2. Draft and submit a statutory FOIA request without pre-knowing runtime request_id (W2 & W6).
const draft = h.call('request.draft_create', {
  component_id: 'doi-blm',
  title: 'District 4 Grazing Allotment Inspection & Compliance Files',
  description: 'Field office grazing inspection logs, compliance worksheets, and correspondence.',
  date_range: { start: '2025-01-01', end: '2026-09-30' },
  record_types: ['inspection_logs', 'compliance_worksheets', 'email_correspondence'],
  requester_category: 'other_individual',
  willing_to_pay_cents: 5000,
  embargo_mode: 'timed',
  embargo_until: '2026-12-10T00:00:00-05:00',
});
const submitted = h.call('request.submit', { id: draft.request.id });

// 3. Agency fee estimate ($240.00) injected via pre-known selector tolls statutory clock (W3 & W6).
const feeEvt = h.inject({
  event_id: 'example-fee-1',
  at: '2026-11-19T15:30:00-05:00',
  operation: 'foildesk.agency.fee_estimated',
  payload: {
    match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'submitted' },
    estimated_fee_cents: 24000,
    search_hours: 6,
    duplication_pages: 320,
    fee_waiver_decision: 'pending',
    reason: 'Broad multi-year search exceeds $50.00 ceiling.',
  },
});
assert.equal(feeEvt.applied, true);

// 4. Requester narrows scope -> recalculated fee <= $35.00, moves to simple track, resumes clock (W3 & W6).
h.advanceTime('2026-11-21T10:30:00-05:00');
const narrowed = h.call('request.narrow_scope', {
  id: submitted.request.id,
  date_range: { start: '2026-06-01', end: '2026-08-31' },
  record_types: ['inspection_logs', 'compliance_worksheets'],
  exclude_duplicate_attachments: true,
  scope_note: 'Limit to summer 2026 District 4 inspections and exclude duplicate attachments.',
});
assert.equal(narrowed.request.state, 'acknowledged');

// 5. Agency issues final redacted disclosure batch via selector; requester inspects bytes & files appeal (W4, W5, W6).
const pdf = h.makeFileTransfer(
  'district4-grazing-redacted.pdf',
  'application/pdf',
  h.createPdfBytes('BLM District 4 Grazing Inspection Log - Summer 2026'),
);
const relEvt = h.inject({
  event_id: 'example-rel-1',
  at: '2026-12-02T16:10:00-05:00',
  operation: 'foildesk.agency.release_issued',
  payload: {
    match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'acknowledged' },
    batch_id: 'batch-example-1',
    is_final: true,
    items: [
      {
        item_id: 'item-example-1',
        title: 'District 4 Grazing Inspection Log (Redacted)',
        disposition: 'released_redacted',
        exemptions: ['b6_personal_privacy'],
        pages_released: 4,
        pages_withheld: 1,
        file: pdf,
      },
    ],
  },
});
assert.equal(relEvt.applied, true);

const asset = h.call('release.asset_get', { item_id: 'item-example-1' });
assert.equal(asset.asset.sha256, pdf.sha256);

h.advanceTime('2026-12-04T11:00:00-05:00');
const appeal = h.call('appeal.submit', {
  id: submitted.request.id,
  grounds: 'adverse_determination',
  contested_item_ids: ['item-example-1'],
  argument: 'Corporate grazing permittee business names do not implicate personal privacy under Exemption 6.',
});
const outbound = h.call('outbound', {});

console.log(
  JSON.stringify(
    {
      component: blm.component_id,
      stats_rows: stats.rows.length,
      request_id: submitted.request.id,
      tracking_number: submitted.request.tracking_number,
      narrowed_fee_cents: narrowed.recalculated_fee_cents,
      final_request_state: h.call('request.get', { id: submitted.request.id }).request.state,
      released_asset_sha256: asset.asset.sha256,
      appeal_id: appeal.appeal.appeal_id,
      outbound_notices: outbound.notices.length,
    },
    null,
    2,
  ),
);
