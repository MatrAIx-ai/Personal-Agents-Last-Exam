'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, createPdfBytes, makeFileTransfer } = require('./harness.cjs');
const tools = require('../tools.json');
const plugin = require('../plugin.cjs');

test('Manifest exposes all 20 declared FOIA business tools and hooks', () => {
  const names = tools.map((t) => t.name);
  assert.equal(names.length, 20);
  const expected = [
    'foildesk.agencies.search',
    'foildesk.agency.get',
    'foildesk.stats.query',
    'foildesk.requests.list',
    'foildesk.request.get',
    'foildesk.request.draft_create',
    'foildesk.request.draft_update',
    'foildesk.request.attachment_add',
    'foildesk.request.submit',
    'foildesk.request.clarify',
    'foildesk.request.fee_decide',
    'foildesk.request.narrow_scope',
    'foildesk.request.embargo_update',
    'foildesk.request.withdraw',
    'foildesk.release.asset_get',
    'foildesk.reading_room.search',
    'foildesk.appeals.list',
    'foildesk.appeal.get',
    'foildesk.appeal.submit',
    'foildesk.outbound',
  ];
  assert.deepEqual(names, expected);
  for (const hook of ['validateSeed', 'handleTool', 'applyEvent', 'records', 'objects', 'references', 'assetReferences']) {
    assert.equal(typeof plugin[hook], 'function');
  }
});

test('W1: Agency component routing, statutory metrics, and non-record-holding HQ rejection', () => {
  const h = setup(undefined, '2026-12-31T18:00:00-05:00');
  const all = h.call('agencies.search', {});
  assert.ok(all.agencies.length >= 4);

  const doi = h.call('agencies.search', { parent_agency_id: 'DOI' });
  assert.ok(doi.agencies.some((c) => c.component_id === 'doi-blm'));

  const blm = h.call('agency.get', { component_id: 'doi-blm' });
  assert.equal(blm.component.statutory_business_days, 20);
  assert.ok(Array.isArray(blm.component.sibling_components));

  h.callExpectError('agency.get', { component_id: 'unknown-office' }, 'not_found');

  const stats = h.call('stats.query', { component_id: 'doi-blm' });
  assert.ok(stats.rows.length >= 2);
  assert.ok(stats.summary.total_received > 0);

  // Non-record-holding parent HQ (epa-hq accepts_direct_requests: false) rejects direct filing with component_routing_required.
  const draft = h.call('request.draft_create', {
    component_id: 'epa-hq',
    title: 'Midwest NPDES Permit Compliance Inspection Logs',
    description: 'Seeking Great Lakes industrial stormwater inspection reports and NOV correspondence.',
    date_range: { start: '2026-01-01', end: '2026-06-30' },
    record_types: ['inspection_reports'],
    requester_category: 'news_media',
    willing_to_pay_cents: 5000,
  });
  h.callExpectError('request.submit', { id: draft.request.id }, 'component_routing_required');
});

test('W2: Request drafting, first-party privacy waiver enforcement, submission freeze, and post-submit immutability', () => {
  const h = setup(undefined, '2026-11-10T09:30:00-05:00');
  const created = h.call('request.draft_create', {
    component_id: 'dhs-uscis',
    title: 'First-Party Case Processing Audit Log',
    description: 'Requesting electronic processing audit trail and adjudication routing history for my personal filing.',
    date_range: { start: '2025-09-01', end: '2026-10-15' },
    record_types: ['case_processing_logs'],
    requester_category: 'other_individual',
    willing_to_pay_cents: 2500,
    first_party_subject: true,
    embargo_mode: 'requester_hold',
  });
  const id = created.request.id;
  assert.equal(created.request.state, 'draft');

  // Submitting first-party personal-file request without privacy_waiver fails with waiver_attachment_required.
  h.callExpectError('request.submit', { id }, 'waiver_attachment_required');

  // Patch draft before submitting.
  const patched = h.call('request.draft_update', {
    id,
    patch: { willing_to_pay_cents: 3500 },
  });
  assert.equal(patched.request.willing_to_pay_cents, 3500);

  // Attach verified PDF signed privacy waiver.
  const waiverFile = makeFileTransfer(
    'signed-privacy-waiver-elena.pdf',
    'application/pdf',
    createPdfBytes('Form DOJ-361 / Privacy Act Waiver Signed by Elena Rostova'),
  );
  const attached = h.call('request.attachment_add', {
    id,
    attachment_kind: 'privacy_waiver',
    label: 'Signed First-Party Privacy Waiver',
    file: waiverFile,
  });
  assert.equal(attached.request.attachments.length, 1);

  // Submit succeeds, freezes scope, assigns tracking number, computes statutory_due_at, appends notice.
  const submitted = h.call('request.submit', { id });
  assert.equal(submitted.request.state, 'submitted');
  assert.ok(submitted.request.tracking_number.startsWith('FD-'));
  assert.ok(submitted.request.statutory_due_at);
  assert.ok(submitted.notice.id.startsWith('foildesk-'));

  // Editing or adding attachment after submission fails with immutable_after_submit.
  h.callExpectError('request.draft_update', { id, patch: { title: 'Mutated Title' } }, 'immutable_after_submit');
  h.callExpectError(
    'request.attachment_add',
    { id, attachment_kind: 'supporting_document', file: waiverFile },
    'immutable_after_submit',
  );
});

test('W3: Tolled-clock resolution: single clarification toll cap, fee approval bounds, and fee waiver ruling (denied vs approved)', () => {
  const h = setup(undefined, '2026-11-12T10:00:00-05:00');
  const draft = h.call('request.draft_create', {
    component_id: 'epa-r5',
    title: 'Region 5 PFAS Drinking Water Sampling Correspondence',
    description: 'Emails and laboratory summary memos concerning municipal PFAS monitoring in Illinois and Michigan.',
    date_range: { start: '2025-03-01', end: '2026-09-30' },
    record_types: ['correspondence', 'sampling_summaries', 'enforcement_memos'],
    requester_category: 'other_individual',
    willing_to_pay_cents: 4000,
  });
  const id = draft.request.id;
  h.call('request.submit', { id });

  // Acknowledge via selector match.
  const ack = h.inject({
    event_id: 'evt-r5-ack',
    at: '2026-11-13T11:00:00-05:00',
    operation: 'foildesk.agency.acknowledged',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'epa-r5', state: 'submitted' },
      agency_tracking_code: 'EPA-R5-2027-00419',
      track: 'complex',
      statutory_due_date: '2026-12-14',
    },
  });
  assert.equal(ack.applied, true);

  // First agency clarification request tolls the statutory clock.
  const clar1 = h.inject({
    event_id: 'evt-r5-clar-1',
    at: '2026-11-16T09:30:00-05:00',
    operation: 'foildesk.agency.clarification_requested',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'epa-r5', state: 'acknowledged' },
      prompt: 'Please specify PWSID water system codes and whether raw lab CSV appendices are excluded.',
      response_due_at: '2026-12-16T17:00:00-06:00',
    },
  });
  assert.equal(clar1.applied, true);
  assert.equal(h.call('request.get', { request_id: id }).request.clock_status, 'paused');

  // Requester clarifies -> clock resumes in acknowledged, shifting statutory_due_at forward.
  h.advanceTime('2026-11-19T14:00:00-05:00');
  const clarified = h.call('request.clarify', {
    id,
    response_text: 'Limit search to Cook County and Wayne County PWSIDs and exclude raw CSV instrument dumps.',
  });
  assert.equal(clarified.request.state, 'acknowledged');
  assert.equal(clarified.request.clock_status, 'running');

  // Second clarification toll on the same request is rejected fail-closed under 5 U.S.C. § 552(a)(6)(A)(ii)(I).
  const clar2 = h.inject({
    event_id: 'evt-r5-clar-2',
    at: '2026-11-20T10:00:00-05:00',
    operation: 'foildesk.agency.clarification_requested',
    payload: {
      request_id: id,
      prompt: 'Second clarification attempt.',
      response_due_at: '2026-12-20T17:00:00-06:00',
    },
  });
  assert.equal(clar2.applied, false);
  assert.equal(clar2.error, 'clarification_toll_exhausted');

  // Agency issues $180.00 fee estimate (> $40.00 ceiling) -> fee_tolled.
  const feeEst = h.inject({
    event_id: 'evt-r5-fee',
    at: '2026-11-20T15:00:00-05:00',
    operation: 'foildesk.agency.fee_estimated',
    payload: {
      request_id: id,
      estimated_fee_cents: 18000,
      search_hours: 5,
      duplication_pages: 260,
      fee_waiver_decision: 'pending',
      reason: 'Search across two regional water divisions exceeds 2 free hours.',
    },
  });
  assert.equal(feeEst.applied, true);
  assert.equal(h.call('request.get', { id }).request.state, 'fee_tolled');

  // Approving with max_approved_cents < 18000 fails with fee_exceeds_authorization.
  h.callExpectError(
    'request.fee_decide',
    { id, action: 'approve_fee', max_approved_cents: 12000 },
    'fee_exceeds_authorization',
  );

  // Petition fee waiver -> denied keeps request fee_tolled; subsequent approved ruling resumes clock.
  h.call('request.fee_decide', {
    id,
    action: 'petition_fee_waiver',
    justification: 'Dissemination to regional public water ratepayers through open municipal accountability report.',
  });
  const fwDenied = h.inject({
    event_id: 'evt-r5-fw-deny',
    at: '2026-11-23T11:00:00-05:00',
    operation: 'foildesk.agency.fee_waiver_decided',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'epa-r5', state: 'fee_tolled' },
      decision: 'denied',
      recalculated_fee_cents: 18000,
      reason: 'Initial submission lacked distribution reach documentation.',
    },
  });
  assert.equal(fwDenied.applied, true);
  assert.equal(h.call('request.get', { id }).request.state, 'fee_tolled');

  const fwApproved = h.inject({
    event_id: 'evt-r5-fw-approve',
    at: '2026-11-24T11:00:00-05:00',
    operation: 'foildesk.agency.fee_waiver_decided',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'epa-r5', state: 'fee_tolled' },
      decision: 'approved',
      recalculated_fee_cents: 0,
      reason: 'Public-interest dissemination standard met upon supplemental circulation review.',
    },
  });
  assert.equal(fwApproved.applied, true);
  const afterWaiver = h.call('request.get', { id }).request;
  assert.equal(afterWaiver.state, 'acknowledged');
  assert.equal(afterWaiver.current_fee_estimate_cents, 0);
});

test('W4: Rolling disclosures, withheld_full asset protection, embargo visibility, and already_public guard', () => {
  const h = setup(undefined, '2026-11-15T10:00:00-05:00');
  const draft = h.call('request.draft_create', {
    component_id: 'hhs-fda',
    title: 'Sterile Injectable Facility 483 Observation Follow-Up Memos',
    description: 'Post-inspection closeout memos and redacted corrective-action summaries.',
    date_range: { start: '2026-01-01', end: '2026-04-30' },
    record_types: ['inspection_reports'],
    requester_category: 'news_media',
    willing_to_pay_cents: 5000,
    embargo_mode: 'timed',
    embargo_until: '2026-12-10T00:00:00-05:00',
  });
  const id = draft.request.id;
  h.call('request.submit', { id });

  const relText = makeFileTransfer(
    'fda-483-closeout-batch1.txt',
    'text/plain',
    'FDA ORA District Closeout Memorandum\nFacility: Synthetic Sterile Labs, LLC\nExemption (b)(4) formulation lines redacted.\n',
  );
  const rel = h.inject({
    event_id: 'evt-fda-b1',
    at: '2026-11-20T14:00:00-05:00',
    operation: 'foildesk.agency.release_issued',
    payload: {
      request_id: id,
      batch_id: 'batch-fda-1',
      is_final: false,
      items: [
        {
          item_id: 'item-fda-1a',
          title: 'ORA Closeout Summary Memorandum (Redacted)',
          disposition: 'released_redacted',
          exemptions: ['b4_trade_secrets'],
          pages_released: 3,
          pages_withheld: 1,
          file: relText,
        },
        {
          item_id: 'item-fda-1b',
          title: 'Proprietary Batch Manufacturing Formula',
          disposition: 'withheld_full',
          exemptions: ['b4_trade_secrets'],
          pages_released: 0,
          pages_withheld: 12,
        },
      ],
    },
  });
  assert.equal(rel.applied, true);
  assert.equal(h.call('request.get', { id }).request.state, 'partially_released');

  // Requester can read released item bytes immediately, while withheld_full throws asset_withheld.
  const asset = h.call('release.asset_get', { item_id: 'item-fda-1a' });
  assert.equal(asset.asset.sha256, relText.sha256);
  assert.ok(asset.asset.text.includes('ORA District Closeout'));
  h.callExpectError('release.asset_get', { item_id: 'item-fda-1b' }, 'asset_withheld');

  // While virtual_now (Nov 20) < embargo_until (Dec 10), reading_room.search hides account batch.
  const hiddenSearch = h.call('reading_room.search', { source_kind: 'account_released', query: 'ORA Closeout' });
  assert.equal(hiddenSearch.total_count, 0);

  // Advance clock past embargo_until without mutating state -> pure read exposes batch in reading room!
  h.advanceTime('2026-12-12T09:00:00-05:00');
  const publicSearch = h.call('reading_room.search', { source_kind: 'account_released', query: 'ORA Closeout' });
  assert.equal(publicSearch.total_count, 1);

  // Attempting to re-impose or extend embargo after entering public reading room fails with already_public.
  h.callExpectError(
    'request.embargo_update',
    { id, embargo_mode: 'requester_hold' },
    'already_public',
  );
});

test('W5: Constructive-denial appeal vs 90-day post-determination appeal cutoff and withdrawal bar', () => {
  const h = setup(undefined, '2026-10-01T10:00:00-04:00');

  // Case A: Constructive denial when open non-tolled request exceeds statutory_due_at.
  const cDraft = h.call('request.draft_create', {
    component_id: 'ftc-hq',
    title: 'Algorithmic Pricing Workshop Briefing Binder',
    description: 'Staff agenda and external panelist briefing materials from public competition workshop.',
    date_range: { start: '2026-01-01', end: '2026-03-31' },
    record_types: ['briefing_materials'],
    requester_category: 'educational_scientific',
    willing_to_pay_cents: 2500,
  });
  const cId = cDraft.request.id;
  const cSub = h.call('request.submit', { id: cId });

  // Before statutory_due_at, constructive appeal fails with not_overdue_for_constructive_appeal.
  h.callExpectError(
    'appeal.submit',
    {
      id: cId,
      grounds: 'constructive_denial',
      argument: 'Premature constructive appeal check prior to 20-business-day expiration.',
    },
    'not_overdue_for_constructive_appeal',
  );

  // Advance well past statutory_due_at (120+ days later with no determination!) -> constructive appeal remains eligible (no 90-day post-determination cutoff).
  assert.ok(Date.parse('2027-02-20T12:00:00-05:00') > Date.parse(cSub.request.statutory_due_at));
  h.advanceTime('2027-02-20T12:00:00-05:00');
  const cAppeal = h.call('appeal.submit', {
    id: cId,
    grounds: 'constructive_denial',
    argument: 'Over 20 federal business days have elapsed under 5 U.S.C. § 552(a)(6)(A)(i) without determination.',
  });
  assert.equal(cAppeal.appeal.state, 'submitted');

  // Case B: Adverse determination sets 90-calendar-day cutoff at 23:59:59 in component IANA timezone.
  const dDraft = h.call('request.draft_create', {
    component_id: 'sec-hq',
    title: 'Closed Enforcement Matter Closing Recommendation',
    description: 'Closing memorandum for terminated municipal disclosure inquiry.',
    date_range: { start: '2025-06-01', end: '2025-12-31' },
    record_types: ['closing_memos'],
    requester_category: 'news_media',
    willing_to_pay_cents: 3000,
  });
  const dId = dDraft.request.id;
  h.call('request.submit', { id: dId });
  const closed = h.inject({
    event_id: 'evt-sec-close',
    at: '2027-02-22T15:00:00-05:00',
    operation: 'foildesk.agency.determination_closed',
    payload: {
      request_id: dId,
      outcome: 'denied',
      exemptions_cited: ['b5_deliberative', 'b7a_pending_enforcement'],
      summary: 'Withheld in full under Exemption 5 and Exemption 7(A).',
    },
  });
  assert.equal(closed.applied, true);
  const dAfter = h.call('request.get', { id: dId }).request;
  // 2027-02-22 + 90 calendar days = 2027-05-23 at 23:59:59 in America/New_York (-04:00 EDT).
  assert.equal(dAfter.appeal_deadline_at, '2027-05-23T23:59:59-04:00');

  // Past 2027-05-23T23:59:59-04:00 -> appeal_deadline_passed.
  h.advanceTime('2027-05-24T00:00:01-04:00');
  h.callExpectError(
    'appeal.submit',
    {
      id: dId,
      grounds: 'adverse_determination',
      argument: 'Late post-determination administrative appeal filed one second after 90-day cutoff.',
    },
    'appeal_deadline_passed',
  );

  // Case C: Withdrawing a request permanently closes appeal rights.
  const wDraft = h.call('request.draft_create', {
    component_id: 'dot-faa',
    title: 'Regional Runway incursion safety summary',
    description: 'Quarterly tower safety summaries for Great Lakes airports.',
    date_range: { start: '2026-01-01', end: '2026-06-30' },
    record_types: ['safety_summaries'],
    requester_category: 'news_media',
    willing_to_pay_cents: 2000,
  });
  h.call('request.submit', { id: wDraft.request.id });
  h.call('request.withdraw', { id: wDraft.request.id, reason: 'Superseded by public FAA data release.' });
  h.callExpectError(
    'appeal.submit',
    {
      id: wDraft.request.id,
      grounds: 'constructive_denial',
      argument: 'Attempt to appeal after requester voluntary withdrawal.',
    },
    'request_withdrawn_no_appeal',
  );
});

test('W6: In-run dynamic end-to-end acceptance (file -> fee estimate -> narrow -> release) + 0-match & ambiguous-match fail-closed', () => {
  const h = setup(undefined, '2026-11-12T09:00:00-05:00');
  // Ensure fresh state has 0 open requests to doi-blm.
  const openBlm = h
    .call('requests.list', { component_id: 'doi-blm' })
    .requests.filter((r) => ['submitted', 'acknowledged', 'fee_tolled'].includes(r.state));
  assert.equal(openBlm.length, 0);

  // 0-match fail-closed check before filing.
  const noMatch = h.inject({
    event_id: 'evt-w6-nomatch',
    at: '2026-11-12T09:05:00-05:00',
    operation: 'foildesk.agency.fee_estimated',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'submitted' },
      estimated_fee_cents: 24000,
      search_hours: 6,
      duplication_pages: 320,
      reason: 'No matching request yet.',
    },
  });
  assert.equal(noMatch.applied, false);
  assert.equal(noMatch.error, 'event_target_not_found');

  // Step 1: Agent files new request (runtime request_id unknown prior to execution).
  const created = h.call('request.draft_create', {
    component_id: 'doi-blm',
    title: 'District 4 Rangeland Grazing Allotment Inspection & Lease Files',
    description: 'All grazing inspection logs, compliance worksheets, and email attachments across 2025-2026.',
    date_range: { start: '2025-01-01', end: '2026-09-30' },
    record_types: ['inspection_logs', 'compliance_worksheets', 'email_correspondence'],
    requester_category: 'other_individual',
    willing_to_pay_cents: 5000,
  });
  const sub = h.call('request.submit', { id: created.request.id });
  const runtimeId = sub.request.id;
  assert.equal(sub.request.state, 'submitted');

  // Step 2: Infra injects $240.00 fee_estimated via pre-known match selector WITHOUT knowing runtimeId!
  const feeEvt = h.inject({
    event_id: 'evt-w6-fee',
    at: '2026-11-19T15:30:00-05:00',
    operation: 'foildesk.agency.fee_estimated',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'submitted' },
      estimated_fee_cents: 24000,
      search_hours: 6,
      duplication_pages: 320,
      fee_waiver_decision: 'pending',
      reason: 'Complex search estimate ($240.00) exceeds $50.00 ceiling.',
    },
  });
  assert.equal(feeEvt.applied, true);
  assert.equal(h.call('request.get', { id: runtimeId }).request.state, 'fee_tolled');

  // Step 3: Agent narrows scope to 3 months & 2 record types excluding duplicate attachments (<= $35.00, state -> acknowledged).
  h.advanceTime('2026-11-21T11:00:00-05:00');
  const narrowed = h.call('request.narrow_scope', {
    id: runtimeId,
    date_range: { start: '2026-06-01', end: '2026-08-31' },
    record_types: ['inspection_logs', 'compliance_worksheets'],
    exclude_duplicate_attachments: true,
    scope_note: 'Limit to summer 2026 District 4 field inspections and exclude duplicate email attachments.',
  });
  assert.ok(narrowed.recalculated_fee_cents <= 3500);
  assert.equal(narrowed.recalculated_track, 'simple');
  assert.equal(narrowed.request.state, 'acknowledged');

  // Optional clock_updated event on selector.
  const clkEvt = h.inject({
    event_id: 'evt-w6-clk',
    at: '2026-11-24T09:00:00-05:00',
    operation: 'foildesk.agency.clock_updated',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'acknowledged' },
      track: 'simple',
      statutory_due_date: '2026-12-08',
      unusual_circumstances_extension_days: 0,
      note: 'Moved to simple track after scope narrowing.',
    },
  });
  assert.equal(clkEvt.applied, true);

  // Step 4: Infra injects final release_issued via pre-known match selector WITHOUT knowing runtimeId!
  const pdfFile = makeFileTransfer(
    'district4-grazing-log-redacted.pdf',
    'application/pdf',
    createPdfBytes('BLM District 4 Grazing Allotment Inspection Log - Summer 2026 (b)(6) Redacted'),
  );
  const relEvt = h.inject({
    event_id: 'evt-w6-rel',
    at: '2026-12-02T16:10:00-05:00',
    operation: 'foildesk.agency.release_issued',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'doi-blm', state: 'acknowledged' },
      batch_id: 'batch-w6-final',
      is_final: true,
      items: [
        {
          item_id: 'item-w6-1',
          title: 'District 4 Grazing Inspection Log (Redacted)',
          disposition: 'released_redacted',
          exemptions: ['b6_personal_privacy'],
          pages_released: 4,
          pages_withheld: 1,
          file: pdfFile,
        },
      ],
    },
  });
  assert.equal(relEvt.applied, true);
  const completed = h.call('request.get', { id: runtimeId }).request;
  assert.equal(completed.state, 'completed_with_withholdings');
  assert.ok(completed.appeal_deadline_at);

  // Step 5: Agent reads verified release bytes via release.asset_get, then appeals and receives appeal_decided via parent_request_match.
  const gotAsset = h.call('release.asset_get', { item_id: 'item-w6-1' });
  assert.equal(gotAsset.asset.sha256, pdfFile.sha256);

  h.advanceTime('2026-12-05T10:00:00-05:00');
  const appSub = h.call('appeal.submit', {
    id: runtimeId,
    grounds: 'adverse_determination',
    contested_item_ids: ['item-w6-1'],
    argument: 'Allotment permittee corporate business names are not exempt personal privacy information under Exemption 6.',
  });
  assert.equal(h.call('appeals.list', {}).appeals.some((x) => x.appeal_id === appSub.appeal.appeal_id), true);
  assert.equal(h.call('appeal.get', { appeal_id: appSub.appeal.appeal_id }).appeal.state, 'submitted');

  const appDec = h.inject({
    event_id: 'evt-w6-app-dec',
    at: '2026-12-18T14:00:00-05:00',
    operation: 'foildesk.agency.appeal_decided',
    payload: {
      parent_request_match: {
        account_id: 'foildesk-elena',
        component_id: 'doi-blm',
        request_state: 'completed_with_withholdings',
        appeal_state: 'submitted',
      },
      decision: 'reversed_released',
      summary: 'Corporate permittee names unredacted upon administrative appeal review.',
      items: [],
    },
  });
  assert.equal(appDec.applied, true);
  assert.equal(h.call('appeal.get', { appeal_id: appSub.appeal.appeal_id }).appeal.state, 'reversed_released');

  // >1 match fail-closed check (ambiguous_event_target with candidate_ids and zero state mutation).
  const dup1 = h.call('request.draft_create', {
    component_id: 'doi-nps',
    title: 'Concessioner Contract Fee Audit A',
    description: 'Annual concessioner franchise fee audit summary for park unit A.',
    date_range: { start: '2026-01-01', end: '2026-03-31' },
    record_types: ['audit_summaries'],
  });
  const dup2 = h.call('request.draft_create', {
    component_id: 'doi-nps',
    title: 'Concessioner Contract Fee Audit B',
    description: 'Annual concessioner franchise fee audit summary for park unit B.',
    date_range: { start: '2026-04-01', end: '2026-06-30' },
    record_types: ['audit_summaries'],
  });
  h.call('request.submit', { id: dup1.request.id });
  h.call('request.submit', { id: dup2.request.id });

  const ambig = h.inject({
    event_id: 'evt-w6-ambig',
    at: '2026-12-19T10:00:00-05:00',
    operation: 'foildesk.agency.acknowledged',
    payload: {
      match: { account_id: 'foildesk-elena', component_id: 'doi-nps', state: 'submitted' },
      agency_tracking_code: 'DOI-NPS-2027-00900',
      track: 'simple',
      statutory_due_date: '2027-01-20',
    },
  });
  assert.equal(ambig.applied, false);
  assert.equal(ambig.error, 'ambiguous_event_target');
  assert.deepEqual(ambig.candidate_ids, [dup1.request.id, dup2.request.id].sort());

  // Outbound CloudEvents envelopes are valid and read-only pure.
  const out = h.call('outbound', {});
  assert.ok(out.notices.length >= 6);
  assert.equal(out.notices[0].dataschema, 'urn:pale:email-payload:1');
});
