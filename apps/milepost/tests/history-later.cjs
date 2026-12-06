'use strict';
// Changes that happen only after `cutoff` (2025-10-01 12:00 in New York): a later session, a later study block,
// a later change of study rules, a later move of the Prealgebra II final and a different later result. Used by
// tests/history.cjs and scripts/history-readback.cjs to show that the bundle and every Agent read at the cutoff
// are the same with or without them.
const {ms} = require('../src/time.cjs');
const {wall} = require('../scripts/build-history.cjs');

const CUTOFF = '2025-10-01T12:00:00-04:00';
const at = (day, time) => wall('America/New_York', day, time);
const CHANGES = [
  'a practice session on 2025-10-08',
  'a study block created on 2025-10-05',
  'new study rules from 2025-10-05 with a daily cap of 10 minutes',
  'the Prealgebra II final moved on 2025-11-01 to 2025-12-18',
  'the first result posted after the cutoff set to 0.01'
];

function laterChanges(timeline) {
  const t = structuredClone(timeline);
  t.practice.push({id: 'ses-2025-999', skill_id: 'pre-8-2', minutes: 30, ended_at: at('2025-10-08', '20:00'), source: 'platform', block_id: null, recorded_at: at('2025-10-08', '20:00')});
  t.plan.push({id: 'blk-2025-999', skill_id: 'pre-8-2', start: at('2025-10-09', '19:00'), minutes: 30, created_at: at('2025-10-05', '20:00'), updated_at: at('2025-10-05', '20:00'), done: false});
  t.rules.push({at: at('2025-10-05', '20:00'), why: 'later change', preferences: {...structuredClone(t.rules[t.rules.length - 1].preferences), daily_cap_minutes: 10}});
  t.assessments.find(a => a.id === 'pre2-final').versions.push({at: at('2025-11-01', '09:00'), date: at('2025-12-18', '10:00')});
  t.results.find(r => ms(r.posted_at) > ms(CUTOFF)).levels[0].level = 0.01;
  return t;
}

module.exports = {CUTOFF, CHANGES, laterChanges};
