'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const plugin = require('../plugin.cjs');
const view = require('../gui/src/view.js');

const fullSeed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/full-window.json'), 'utf8'));
const minSeed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8'));

function freshMin() {
  return JSON.parse(JSON.stringify(minSeed));
}

function freshFull() {
  return JSON.parse(JSON.stringify(fullSeed));
}

function makeCtx(virtualNow = clock.initial_time, assets = null) {
  return { virtual_now: virtualNow, binding, assets };
}

test('1. 24-month real Federal Register corpus, publication cutoff, and agency aliases', () => {
  const data = freshFull();
  plugin.validateSeed(makeCtx(), data);

  // Verify all 24 months 2025-01..2026-12 have >= 20 real documents
  const byMonth = {};
  for (const d of data.documents) {
    assert.equal(d.provenance, 'real');
    const ym = d.publication_date.slice(0, 7);
    byMonth[ym] = (byMonth[ym] || 0) + 1;
  }
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      const ym = `${yr}-${String(m).padStart(2, '0')}`;
      assert.ok((byMonth[ym] || 0) >= 20, `Month ${ym} has only ${byMonth[ym] || 0} real docs`);
    }
  }

  // Verify future December 2026 notice 2026-24958 is hidden at 2026-11-24 and visible at 2026-12-10
  assert.throws(
    () => plugin.handleTool(makeCtx('2026-11-24T09:00:00-05:00'), data, 'gazettedesk.document.get', { document_number: '2026-24958' }),
    (e) => e.code === 'NOT_FOUND'
  );
  const decDoc = plugin.handleTool(makeCtx('2026-12-10T09:00:00-05:00'), data, 'gazettedesk.document.get', {
    document_number: '2026-24958',
  }).result;
  assert.equal(decDoc.document.document_number, '2026-24958');
  assert.equal(decDoc.meeting.speaker_slots_offered, true);

  // Agency short-name alias search works ("fcc", "eac")
  const eacSearch = plugin.handleTool(makeCtx(), data, 'gazettedesk.document.search', {
    agency_slug: 'eac',
    document_number: '2026-23787',
  }).result;
  assert.equal(eacSearch.total, 1);
  assert.equal(eacSearch.items[0].agency_slug, 'election-assistance-commission');

  // Under-30-day and null effective_on dates preserved verbatim from API
  const hasNullEff = data.documents.some((d) => d.type === 'RULE' && d.effective_on === null);
  const hasShortEff = data.documents.some((d) => {
    if (!d.effective_on) return false;
    const diff = (Date.parse(d.effective_on) - Date.parse(d.publication_date)) / 86400000;
    return diff >= 0 && diff < 30;
  });
  assert.equal(hasNullEff, true);
  assert.equal(hasShortEff, true);
});

test('2. Watchlist subscriptions CRUD, validation, duplicate rejection, immediate and digest events', () => {
  let data = freshMin();
  const ctx = makeCtx();

  // Invalid CFR title > 50 and unknown agency rejected with INVALID_FILTER
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.subscription.create', { label: 'Bad CFR', cfr_titles: [51], cadence: 'daily' }),
    (e) => e.code === 'INVALID_FILTER'
  );
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.subscription.create', { label: 'Bad Agency', agency_slugs: ['nonexistent-bureau'], cadence: 'daily' }),
    (e) => e.code === 'INVALID_FILTER'
  );

  // Duplicate identical filter rejected with DUPLICATE_SUBSCRIPTION
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.subscription.create', {
      label: 'Dup FCC',
      agency_slugs: ['fcc'],
      cfr_titles: [47],
      cfr_parts: [15],
      document_types: ['RULE', 'PRORULE'],
      cadence: 'immediate',
    }),
    (e) => e.code === 'DUPLICATE_SUBSCRIPTION'
  );

  // Create, pause, resume, delete
  let res = plugin.handleTool(ctx, data, 'gazettedesk.subscription.create', {
    label: 'CPSC 16 CFR Rules',
    agency_slugs: ['cpsc'],
    cfr_titles: [16],
    document_types: ['RULE'],
    cadence: 'daily',
  });
  data = res.data;
  const subId = res.result.subscription_id;
  assert.equal(res.result.subscription.agency_slugs[0], 'consumer-product-safety-commission');

  res = plugin.handleTool(ctx, data, 'gazettedesk.subscription.update', { subscription_id: subId, status: 'paused' });
  data = res.data;
  assert.equal(res.result.subscription.status, 'paused');

  // Digest due with no matching documents logs no_matching_documents
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-dig-empty',
    at: '2026-11-24T17:00:00-05:00',
    operation: 'gazettedesk.subscription.digest_due',
    payload: {
      cadence: 'daily',
      window_start: '2026-11-23T00:00:00-05:00',
      window_end: '2026-11-24T17:00:00-05:00',
    },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'no_matching_documents');

  // Resume subscription, publish CPSC rule, trigger daily digest -> digest_sent
  res = plugin.handleTool(ctx, data, 'gazettedesk.subscription.update', { subscription_id: subId, status: 'active' });
  data = res.data;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-pub-cpsc',
    at: '2026-11-24T10:00:00-05:00',
    operation: 'gazettedesk.document.published',
    payload: {
      document_number: '2026-S9200',
      type: 'RULE',
      title: 'Synthetic Scenario: CPSC 16 CFR Safety Update',
      agency_slug: 'cpsc',
      publication_date: '2026-11-24',
      effective_on: '2027-01-15',
      cfr_references: [{ title: 16, part: 1211 }],
    },
  });
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-dig-hit',
    at: '2026-11-24T18:00:00-05:00',
    operation: 'gazettedesk.subscription.digest_due',
    payload: {
      cadence: 'daily',
      window_start: '2026-11-24T00:00:00-05:00',
      window_end: '2026-11-24T18:00:00-05:00',
    },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'digest_sent');
  assert.equal(data.digest_logs.length, 1);

  res = plugin.handleTool(ctx, data, 'gazettedesk.subscription.delete', { subscription_id: subId });
  data = res.data;
  assert.equal(res.result.deleted, true);
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.subscription.update', { subscription_id: subId, status: 'active' }),
    (e) => e.code === 'NOT_FOUND'
  );
});

test('3. Compliance checklists: effective_on constraint, indefinite stay, amendment gate, and terminal superseded handling', () => {
  let data = freshMin();
  const ctx = makeCtx();

  // Reject NOTICE document type
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', { document_number: '2026-23787', due_date: '2026-12-01' }),
    (e) => e.code === 'INVALID_DOCUMENT_TYPE'
  );

  // Reject due_date after binding effective_on (2026-22213 effective_on 2026-12-29)
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', { document_number: '2026-22213', due_date: '2027-01-05' }),
    (e) => e.code === 'DUE_AFTER_EFFECTIVE_DATE'
  );

  // Valid create + duplicate active check
  let res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', {
    document_number: '2026-22213',
    due_date: '2026-12-20',
    notes: 'Garage door operator compliance audit.',
  });
  data = res.data;
  const cmpId = res.result.item_id;
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', { document_number: '2026-22213', due_date: '2026-12-18' }),
    (e) => e.code === 'DUPLICATE_COMPLIANCE_ITEM'
  );

  // Indefinite stay (new_effective_on: null) sets stayed_indefinitely and relaxes due_date <= effective_on check
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-stay-indef',
    at: '2026-11-25T09:00:00-05:00',
    operation: 'gazettedesk.document.amended',
    payload: {
      target_document_number: '2026-22213',
      amendment_document_number: '2026-S9301',
      action: 'stay',
      new_effective_on: null,
      summary: 'Rule stayed indefinitely pending court review.',
    },
  });
  // Update due_date into 2027 succeeds because effective_on is null / stayed_indefinitely
  res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.update', {
    item_id: cmpId,
    due_date: '2027-06-01',
    status: 'in_progress',
  });
  data = res.data;
  assert.equal(res.result.item.effective_status, 'stayed_indefinitely');
  assert.equal(res.result.item.amendment_review_required, true);

  // Complete blocked until amendment acknowledged
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.complete', { item_id: cmpId }),
    (e) => e.code === 'AMENDMENT_UNACKNOWLEDGED'
  );

  // Now supersede the rule via gazettedesk.document.amended (action: superseded)
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-supersede-1',
    at: '2026-11-26T09:00:00-05:00',
    operation: 'gazettedesk.document.amended',
    payload: {
      target_document_number: '2026-22213',
      amendment_document_number: '2026-S9302',
      action: 'superseded',
      superseding_document_number: '2026-S9302',
      summary: 'Superseded by comprehensive 2027 safety standard.',
    },
  });
  // Acknowledge amendment on superseded item: clears amendment_review_required, records acknowledged_at, preserves terminal status="superseded"
  res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.acknowledge_amendment', {
    item_id: cmpId,
    notes: 'Acknowledged superseding rule 2026-S9302.',
  });
  data = res.data;
  assert.equal(res.result.item_status, 'superseded');
  assert.equal(res.result.amendment_review_required, false);
  assert.equal(res.result.superseding_document_number, '2026-S9302');
  assert.ok(res.result.acknowledged_at);

  // Completing or updating a superseded item is rejected with DOCUMENT_SUPERSEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.complete', { item_id: cmpId }),
    (e) => e.code === 'DOCUMENT_SUPERSEDED'
  );
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.update', { item_id: cmpId, status: 'in_progress' }),
    (e) => e.code === 'DOCUMENT_SUPERSEDED'
  );

  // Unknown document amendment logs no_matching_document cleanly
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-amd-miss',
    at: '2026-11-26T10:00:00-05:00',
    operation: 'gazettedesk.document.amended',
    payload: {
      target_document_number: '2026-99999',
      amendment_document_number: '2026-S9399',
      action: 'correction',
      summary: 'Target does not exist.',
    },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'no_matching_document');
});

test('4. Public meetings and RSVPs: real notices 2026-23787, 2026-24958, 2026-22834, 2025-03397, cutoffs, and dynamic match_by', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-24T09:00:00-05:00');

  // Closed meeting 2025-03397 -> MEETING_CLOSED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.rsvp.register', { meeting_document_number: '2025-03397', attendance_mode: 'virtual' }),
    (e) => e.code === 'MEETING_CLOSED'
  );

  // Open without registration 2026-22834 -> REGISTRATION_NOT_INVITED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.rsvp.register', { meeting_document_number: '2026-22834', attendance_mode: 'virtual' }),
    (e) => e.code === 'REGISTRATION_NOT_INVITED'
  );

  // 2026-23787 EAC meeting: open_registration, speaker_slots_offered=false -> speaker request fails, attendance succeeds
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.rsvp.register', {
      meeting_document_number: '2026-23787',
      attendance_mode: 'virtual',
      request_speaker_slot: true,
    }),
    (e) => e.code === 'SPEAKER_SLOTS_UNAVAILABLE'
  );
  // After cutoff 2026-12-08T23:59:59-05:00 -> RSVP_CLOSED
  assert.throws(
    () => plugin.handleTool(makeCtx('2026-12-09T09:00:00-05:00'), data, 'gazettedesk.rsvp.register', {
      meeting_document_number: '2026-23787',
      attendance_mode: 'virtual',
    }),
    (e) => e.code === 'RSVP_CLOSED'
  );

  // Register on 2026-11-24 succeeds and confirms via match_by
  let res = plugin.handleTool(ctx, data, 'gazettedesk.rsvp.register', {
    meeting_document_number: '2026-23787',
    attendance_mode: 'virtual',
    request_speaker_slot: false,
  });
  data = res.data;
  const rsvpEac = res.result.rsvp_id;

  // Dynamic no-match records no_matching_rsvp cleanly
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-rsvp-miss',
    at: '2026-11-25T10:00:00-05:00',
    operation: 'gazettedesk.meeting.rsvp_decided',
    payload: { match_by: { meeting_document_number: '2026-99999' }, decision: 'confirmed' },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'no_matching_rsvp');

  // Confirm 2026-23787 dynamically via match_by
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-rsvp-eac-ok',
    at: '2026-11-25T11:00:00-05:00',
    operation: 'gazettedesk.meeting.rsvp_decided',
    payload: {
      match_by: { meeting_document_number: '2026-23787' },
      decision: 'confirmed',
      note: 'Confirmed virtual seat.',
    },
  });
  assert.equal(data.rsvps.find((r) => r.rsvp_id === rsvpEac).status, 'confirmed');

  // Advance clock to 2026-12-10 -> 2026-24958 NOAA virtual hearing becomes visible with speaker slots!
  const decCtx = makeCtx('2026-12-10T10:00:00-05:00');
  res = plugin.handleTool(decCtx, data, 'gazettedesk.rsvp.register', {
    meeting_document_number: '2026-24958',
    attendance_mode: 'virtual',
    request_speaker_slot: true,
    speaker_topic: 'Deep seabed benthic plume telemetry verification',
  });
  data = res.data;
  const rsvpNoaa = res.result.rsvp_id;

  // Test multiple-match oldest_open policy by injecting a second synthetic open RSVP on 2026-24958
  data.rsvps.push({
    rsvp_id: 'rsvp-999',
    meeting_document_number: '2026-24958',
    attendance_mode: 'virtual',
    request_speaker_slot: true,
    speaker_topic: 'Later duplicate test',
    status: 'registered',
    speaker_slot: null,
    decision_note: '',
    submitted_at: '2026-12-12T10:00:00-05:00',
    updated_at: '2026-12-12T10:00:00-05:00',
  });
  data = plugin.applyEvent(decCtx, data, {
    event_id: 'evt-rsvp-noaa-multi',
    at: '2026-12-13T14:00:00-05:00',
    operation: 'gazettedesk.meeting.rsvp_decided',
    payload: {
      match_by: { meeting_document_number: '2026-24958', request_speaker_slot: true },
      decision: 'confirmed',
      speaker_slot: '15:20-15:25 EST',
      note: 'Assigned 5-minute speaker slot.',
    },
  });
  const multiOut = data.event_outcomes[data.event_outcomes.length - 1];
  assert.equal(multiOut.rsvp_id, rsvpNoaa);
  assert.equal(multiOut.multiple_match_policy, 'oldest_open');
  assert.equal(data.rsvps.find((r) => r.rsvp_id === rsvpNoaa).speaker_slot, '15:20-15:25 EST');

  // Clock-only expiration check: past meeting with still-registered RSVP (rsvp-999 after 2027-01-06)
  const postCtx = makeCtx('2027-01-06T09:00:00-05:00');
  const postRsvps = plugin.handleTool(postCtx, data, 'gazettedesk.rsvp.list', {
    meeting_document_number: '2026-24958',
  }).result.items;
  assert.equal(postRsvps.find((r) => r.rsvp_id === 'rsvp-999').derived_status, 'expired');
  assert.equal(data.rsvps.find((r) => r.rsvp_id === 'rsvp-999').status, 'registered'); // read never mutates
});

test('5. Research binders CRUD, update_entry, export, and archive immutability', () => {
  let data = freshMin();
  const ctx = makeCtx();

  let res = plugin.handleTool(ctx, data, 'gazettedesk.binder.create', {
    name: 'Q4 2026 Healthcare & Safety Dossier',
    description: 'High-impact rules and notices.',
  });
  data = res.data;
  const bId = res.result.binder_id;

  res = plugin.handleTool(ctx, data, 'gazettedesk.binder.clip_document', {
    binder_id: bId,
    document_number: '2026-22194',
    impact_level: 'high',
    tags: ['medicare', '42-cfr-413'],
    notes: 'Initial review clip.',
  });
  data = res.data;
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.binder.clip_document', { binder_id: bId, document_number: '2026-22194' }),
    (e) => e.code === 'DUPLICATE_ENTRY'
  );

  res = plugin.handleTool(ctx, data, 'gazettedesk.binder.update_entry', {
    binder_id: bId,
    document_number: '2026-22194',
    impact_level: 'critical',
    tags: ['medicare', 'billing'],
    notes: 'Escalated to critical.',
  });
  data = res.data;
  assert.equal(res.result.entry.impact_level, 'critical');

  const exp = plugin.handleTool(ctx, data, 'gazettedesk.binder.export', { binder_id: bId }).result;
  assert.equal(exp.entry_count, 1);
  assert.ok(exp.markdown.includes('2026-22194'));
  assert.ok(exp.markdown.includes('CRITICAL'));

  res = plugin.handleTool(ctx, data, 'gazettedesk.binder.archive', { binder_id: bId });
  data = res.data;
  assert.equal(res.result.binder_status, 'archived');

  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.binder.remove_document', { binder_id: bId, document_number: '2026-22194' }),
    (e) => e.code === 'BINDER_ARCHIVED'
  );
});

test('6. Asset read and deterministic ASSET_MISSING handling', () => {
  const data = freshMin();
  const fakeAssets = {
    read(id) {
      if (id === 'building-national-archives-north') {
        return { descriptor: { mime_type: 'image/jpeg' }, bytes: Buffer.alloc(1024) };
      }
      throw new Error('Asset missing');
    },
  };
  const okRes = plugin.handleTool(makeCtx(clock.initial_time, fakeAssets), data, 'gazettedesk.document.get', {
    document_number: '2026-23787',
    include_asset_id: 'building-national-archives-north',
  }).result;
  assert.equal(okRes.asset.asset_id, 'building-national-archives-north');
  assert.equal(okRes.asset.bytes, 1024);

  assert.throws(
    () => plugin.handleTool(makeCtx(clock.initial_time, fakeAssets), data, 'gazettedesk.document.get', {
      document_number: '2026-23787',
      include_asset_id: 'notice-archive-missing-pdf',
    }),
    (e) => e.code === 'ASSET_MISSING'
  );
});

test('7. Reviewer HTML view escapes untrusted HTML content', () => {
  const data = freshMin();
  data.binders[0].name = '<script>alert(1)</script> & "quoted"';
  const html = view.render(data);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('8. Standalone plugin determinism, read-only immutability, and object hook integrity', () => {
  const data = freshFull();
  const snapBefore = JSON.stringify(data);
  const res1 = plugin.handleTool(makeCtx(), data, 'gazettedesk.document.search', { type: 'RULE', limit: 20 });
  const res2 = plugin.handleTool(makeCtx(), data, 'gazettedesk.compliance.list', {});
  const res3 = plugin.handleTool(makeCtx(), data, 'gazettedesk.meeting.list', { upcoming_only: true });
  const res4 = plugin.handleTool(makeCtx(), data, 'gazettedesk.rsvp.list', {});
  assert.equal(JSON.stringify(data), snapBefore, 'Read operations must never mutate state');
  assert.ok(res1.result.total > 0);
  assert.ok(res2.result.total > 0);
  assert.ok(res3.result.total > 0);
  assert.ok(res4.result.total > 0);
  assert.equal(plugin.records(data).length, 713);
  assert.equal(plugin.objects(data).length, 713);
  assert.ok(plugin.assetReferences(data).length >= 4);
});

test('9. Whole-word any-order search, CFR query matching, and calendar date validation', () => {
  const data = freshFull();
  const ctx = makeCtx();

  // "EPA" must NOT match "department" substring
  const epaRes = plugin.handleTool(ctx, data, 'gazettedesk.document.search', { query: 'EPA', limit: 200 }).result;
  assert.ok(epaRes.total > 0 && epaRes.total < 150, `Expected real EPA matches only, got ${epaRes.total}`);
  for (const d of epaRes.items) {
    const isEpaAgency = d.agency_slug === 'environmental-protection-agency';
    const hasWord = /\bepa\b/i.test(`${d.title} ${d.abstract || ''} ${d.agency_name}`);
    assert.ok(isEpaAgency || hasWord, `Unexpected non-EPA match: ${d.document_number} (${d.agency_slug})`);
  }

  // "47 CFR" matches Title 47 CFR documents
  const cfr47 = plugin.handleTool(ctx, data, 'gazettedesk.document.search', { query: '47 CFR', limit: 50 }).result;
  assert.ok(cfr47.total > 0, 'Expected "47 CFR" to match Title 47 documents');

  // "Medicare payment" matches words in any order across document fields
  const medPay = plugin.handleTool(ctx, data, 'gazettedesk.document.search', { query: 'Medicare payment', limit: 50 }).result;
  assert.ok(medPay.total > 0, 'Expected "Medicare payment" to find matching documents');
  const payMed = plugin.handleTool(ctx, data, 'gazettedesk.document.search', { query: 'payment Medicare', limit: 50 }).result;
  assert.equal(payMed.total, medPay.total, 'Word order must not change search total');

  // Impossible calendar dates rejected in compliance.create, compliance.update, and document.search
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', { document_number: '2026-22213', due_date: '2026-02-31' }),
    (e) => e.code === 'invalid_input'
  );
  const openCmp = data.compliance_items.find((c) => c.status === 'open' || c.status === 'in_progress');
  assert.ok(openCmp, 'Expected at least one open compliance item');
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.update', { item_id: openCmp.item_id, due_date: '2026-02-31' }),
    (e) => e.code === 'invalid_input'
  );
  assert.throws(
    () => plugin.handleTool(ctx, data, 'gazettedesk.document.search', { published_from: '2026-02-31' }),
    (e) => e.code === 'invalid_input'
  );
});

test('10. Verified meeting dates, times, access policies, untruncated abstracts, and Federal Register URLs', () => {
  const data = freshFull();
  const byDoc = new Map(data.meetings.map((m) => [m.document_number, m]));

  // Non-meetings 2026-25247 and 2026-25248 removed from meetings list
  assert.equal(byDoc.has('2026-25247'), false);
  assert.equal(byDoc.has('2026-25248'), false);
  assert.equal(data.meetings.length, 58);

  // Spot-check corrected dates, times, and access classifications
  assert.ok(byDoc.get('2025-02202').meeting_at.startsWith('2025-02-19T13:00:00'));
  assert.ok(byDoc.get('2026-23858').meeting_at.startsWith('2026-12-03T15:00:00'));
  assert.ok(byDoc.get('2026-24751').meeting_at.startsWith('2027-01-25T08:00:00'));
  assert.equal(byDoc.get('2026-24598').meeting_access, 'open_registration');
  assert.equal(byDoc.get('2026-24598').registration_invited, true);
  assert.equal(byDoc.get('2026-24599').meeting_access, 'open_registration');
  assert.equal(byDoc.get('2026-24599').registration_invited, true);
  assert.equal(byDoc.get('2026-06230').time_filled, true);

  // All 542 documents link to official federalregister.gov URLs and have untruncated abstracts
  for (const d of data.documents) {
    assert.ok(String(d.html_url || '').startsWith('https://www.federalregister.gov/'), `Missing FR URL on ${d.document_number}`);
  }
  assert.ok(data.documents.some((d) => (d.abstract || '').length > 1000), 'Expected full untruncated abstracts > 1000 chars');

  // Binder list includes document titles for GUI display
  const bnds = plugin.handleTool(makeCtx(), data, 'gazettedesk.binder.list', {}).result.items;
  assert.ok(bnds.length > 0 && bnds[0].entries.length > 0);
  assert.ok(typeof bnds[0].entries[0].title === 'string' && bnds[0].entries[0].title.length > 5);
});
