'use strict';
// Changes that happen only after `CUTOFF` (2025-10-01 12:00 in New York): a later booking, a later cancellation,
// a later settings change, a different later report and a later time for a follow-up done after the cutoff. Used
// by tests/history.cjs and scripts/history-readback.cjs to show that the bundle and every Agent read at the cutoff
// are the same with or without them.
const {ms} = require('../src/time.cjs');
const {at} = require('../scripts/build-fixtures.cjs');

const CUTOFF = '2025-10-01T12:00:00-04:00';
const TZ = 'America/New_York';
const CHANGES = [
  'an extra booking made on 2025-10-08 for Ana\'s slot on 2025-10-09',
  'the first appointment booked after the cutoff cancelled in time (with its report and follow-ups gone)',
  'new centre settings from 2025-10-10 with a weekly cap of 1',
  'the first report posted after the cutoff with another next focus',
  'the first follow-up done after the cutoff done a day later'
];

function laterChanges(timeline) {
  const t = structuredClone(timeline), T = ms(CUTOFF);
  const start = at('2025-10-09', '08:00', TZ);
  t.slots.push({id: 'ana-20251009-0800', tutor_id: 't-ana', start, minutes: 50, mode: 'in_person', withdrawn_at: null});
  t.appointments.push({id: 'apt-2025-999', slot_id: 'ana-20251009-0800', booked_at: at('2025-10-08', '07:00', TZ),
    intake: {skill_ids: ['pre-8-2'], questions: ['Later booking.'], item_refs: ['pa2-hw8'], work_type: 'practice', draft_ref: null, share_accommodations: false},
    status: 'booked', cancelled_at: null, outcome: null});
  const booked = t.appointments.find(a => ms(a.booked_at) > T && a.id !== 'apt-2025-999' && a.outcome?.outcome === 'completed');
  Object.assign(booked, {status: 'cancelled', outcome: null, cancelled_at: new Date(ms(booked.booked_at) + 3600000).toISOString()});
  const dropped = new Set(t.reports.filter(p => p.appointment_id === booked.id).map(p => p.id));
  t.reports = t.reports.filter(p => !dropped.has(p.id));
  t.followups = t.followups.filter(f => !dropped.has(f.report_id));
  t.settings.push({...t.settings[t.settings.length - 1], id: 'set-2025-9', at: at('2025-10-10', '08:00', TZ), weekly_cap: 1});
  const report = t.reports.find(p => ms(p.posted_at) > T);
  report.next_focus = report.covered_skill_ids[0];
  const done = t.followups.find(f => f.done_at !== null && ms(f.done_at) > T);
  done.done_at = new Date(ms(done.done_at) + 86400000).toISOString();
  return t;
}

module.exports = {CUTOFF, CHANGES, laterChanges};
