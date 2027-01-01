'use strict';

// Standalone local example for GazetteDesk demonstrating real Federal Register
// notice 2026-23787 RSVP adjudication, synthetic rule publication, amendment
// delay/stay/supersede handling, and clock-only effective-date transitions.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8'));

let data = JSON.parse(JSON.stringify(seed));
const ctx = { virtual_now: clock.initial_time, binding };
plugin.validateSeed(ctx, data);

// 1. Register attendance for real EAC Sunshine Act meeting 2026-23787 (cutoff 2026-12-08, meeting 2026-12-15)
let res = plugin.handleTool(ctx, data, 'gazettedesk.rsvp.register', {
  meeting_document_number: '2026-23787',
  attendance_mode: 'virtual',
  request_speaker_slot: false,
});
data = res.data;
const rsvpId = res.result.rsvp_id;
assert.equal(res.result.rsvp.status, 'registered');

// 2. Prewritten dynamic event confirms RSVP via match_by without knowing generated rsvp_id
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-rsvp-23787',
  at: '2026-11-25T14:00:00-05:00',
  operation: 'gazettedesk.meeting.rsvp_decided',
  payload: {
    match_by: { meeting_document_number: '2026-23787' },
    decision: 'confirmed',
    note: 'Confirmed virtual attendance for EAC Sunshine Act meeting on December 15, 2026.',
  },
});
const confirmedRsvp = data.rsvps.find((r) => r.rsvp_id === rsvpId);
assert.equal(confirmedRsvp.status, 'confirmed');

// 3. Publish synthetic scenario rule 2026-S9001 matching immediate FCC 47 CFR 15 subscription
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-pub-1',
  at: '2026-11-24T09:15:00-05:00',
  operation: 'gazettedesk.document.published',
  payload: {
    document_number: '2026-S9001',
    type: 'RULE',
    title: 'Synthetic Scenario: Updated Telemetry Calibration Standards',
    agency_slug: 'fcc',
    publication_date: '2026-11-24',
    effective_on: '2027-01-19',
    significant: true,
    cfr_references: [{ title: 47, part: 15 }],
  },
});
const pubOutcome = data.event_outcomes.find((e) => e.event_id === 'evt-ex-pub-1');
assert.ok(pubOutcome.matched_subscription_ids.includes('sub-101'));

// 4. Create compliance checklist before effective_on, then delay effective_on via amendment
res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.create', {
  document_number: '2026-S9001',
  due_date: '2027-01-10',
  notes: 'Audit laboratory transmitters against 47 CFR Part 15.',
});
data = res.data;
const itemId = res.result.item_id;

data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-amd-1',
  at: '2026-11-26T08:45:00-05:00',
  operation: 'gazettedesk.document.amended',
  payload: {
    target_document_number: '2026-S9001',
    amendment_document_number: '2026-S9002',
    action: 'delay_effective_date',
    new_effective_on: '2027-03-01',
    summary: 'Effective date delayed 41 days pending technical guidance.',
  },
});

// Must acknowledge amendment before completing
assert.throws(
  () => plugin.handleTool(ctx, data, 'gazettedesk.compliance.complete', { item_id: itemId }),
  (err) => err.code === 'AMENDMENT_UNACKNOWLEDGED'
);
res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.acknowledge_amendment', {
  item_id: itemId,
  notes: 'Reviewed delayed effective date 2027-03-01.',
});
data = res.data;
res = plugin.handleTool(ctx, data, 'gazettedesk.compliance.complete', {
  item_id: itemId,
  completion_notes: 'Calibration updated ahead of 2027-03-01.',
});
data = res.data;
assert.equal(res.result.item_status, 'completed');

// 5. Advance virtual clock to 2027-03-02 -> derived_effective_status transitions purely from clock
const futureCtx = { virtual_now: '2027-03-02T09:00:00-05:00', binding };
const docCheck = plugin.handleTool(futureCtx, data, 'gazettedesk.document.get', {
  document_number: '2026-S9001',
}).result;
assert.equal(docCheck.document.derived_effective_status, 'in_effect');

console.log(JSON.stringify({
  rsvp_id: rsvpId,
  rsvp_status: confirmedRsvp.status,
  matched_subscriptions: pubOutcome.matched_subscription_ids,
  compliance_item_id: itemId,
  compliance_status: 'completed',
  effective_status_on_2027_03_02: docCheck.document.derived_effective_status,
}, null, 2));
console.log('PASS: local GazetteDesk dynamic-event, amendment-acknowledgement, and clock-only lifecycle example.');
