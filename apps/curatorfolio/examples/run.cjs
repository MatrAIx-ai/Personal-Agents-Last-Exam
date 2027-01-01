'use strict';

// Standalone local example for CuratorFolio demonstrating gallery closure flagging,
// itinerary stop replacement, Study Room 14-day request for off-view 335537/336228,
// dynamic match_by approval, and clock-only completion.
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

// 1. Gallery 822 closes -> flags itn-101 automatically
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-gal-822',
  at: '2026-11-09T08:30:00-05:00',
  operation: 'curatorfolio.gallery.status_changed',
  payload: { gallery_number: '822', status: 'closed', reason: 'Climate system maintenance', reopen_date: '2026-11-22' },
});
assert.ok(data.itineraries.find((i) => i.itinerary_id === 'itn-101').flagged_closures.length > 0);

// 2. Request Drawings & Prints Study Room for Tuesday 2026-11-24 (16 days ahead) with off-view 335537 and 336228
let res = plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
  visit_date: '2026-11-24',
  time_slot: '14:00-15:30',
  object_ids: [335537, 336228],
  research_purpose: 'Inspect reed pen ink and copperplate engraving detail.',
});
data = res.data;
const apptId = res.result.appointment_id;

// 3. Prewritten dynamic match_by event approves the Agent-created Study Room appointment
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-study-ok',
  at: '2026-11-10T15:00:00-05:00',
  operation: 'curatorfolio.study.decided',
  payload: {
    match_by: { visit_date: '2026-11-24', object_id: 335537 },
    decision: 'approved',
    room_assignment: 'Drawings and Prints Study Room',
    note: 'Approved for 14:00 viewing of 335537 and 336228.',
  },
});
assert.equal(data.study_appointments.find((s) => s.appointment_id === apptId).status, 'approved');

// 4. Advance virtual clock to 2026-11-25 -> appointment becomes completed purely from clock
const nextDay = plugin.handleTool({ virtual_now: '2026-11-25T10:00:00-05:00', binding }, data, 'curatorfolio.study.list', {}).result;
assert.equal(nextDay.items.find((s) => s.appointment_id === apptId).derived_status, 'completed');

console.log(JSON.stringify({
  gallery_822_closed: true,
  appointment_id: apptId,
  approved_status: 'approved',
  status_on_2026_11_25: 'completed',
}, null, 2));
console.log('PASS: local CuratorFolio gallery-closure, Study Room match_by, and clock-only lifecycle example.');
