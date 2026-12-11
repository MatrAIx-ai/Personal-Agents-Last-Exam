'use strict';
// The time rules of src/time-rules.cjs across env.advance_time (proposal §3, §4 "effectiveState on a snapshot matches read views").
// Nothing fires on advance; reads compute the effective state (recordings, past meetings, expiries); the next write stores each due
// recording transition at the instant it became due.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const rules = require('../src/time-rules.cjs');

// The kickoff recording goes to trash at 2026-11-27 14:31 UTC and is purged at 2026-12-27 14:31 UTC; the Lumen recording,
// in trash since 2026-11-06, is purged at 2026-12-06 14:02 UTC. The first step is one minute before the first transition.
const STEPS = ['2026-11-27T14:30:00Z', '2026-11-27T14:31:00Z', '2026-12-06T14:02:00Z', '2026-12-27T14:31:00Z'];
const SCOPES = {mine:['processing', 'available', 'failed'], trash:['trash']};
const facts = r => [r.state, r.trash ? r.trash.trashed_at : null, r.trash ? r.trash.reason : null, r.deleted_at, r.deleted_reason];
const viewFacts = v => [v.state, v.auto_delete.trashed_at, v.auto_delete.trash_reason, v.auto_delete.deleted_at, v.auto_delete.deleted_reason];
const ids = list => list.map(r => r.recording_id).sort();
const shifted = (at, days) => new Date(Date.parse(at) + days * 864e5).toISOString();

test('across advance_time through the trash and purge instants, reads (recordings, meetings, received shares) match effectiveState; the next write stores the due transitions with acted_by rule', () => {
  const f = fixture(), snapshot = f.data;
  for (const at of STEPS) {
    f.advance(at);
    const eff = rules.effectiveState(f.data, f.now);
    for (const r of eff.recordings) assert.deepEqual(viewFacts(f.call('quorumble.recordings.get', {id:r.recording_id}).recording), facts(r), r.recording_id + ' at ' + at);
    for (const [scope, states] of Object.entries(SCOPES)) {
      const list = f.call('quorumble.recordings.list', {scope});
      assert.deepEqual([ids(list.recordings), list.storage], [ids(eff.recordings.filter(r => states.includes(r.state))), rules.storage(eff)], scope + ' at ' + at);
    }
    const byId = new Map(eff.meetings.map(m => [m.meeting_id, m]));
    for (const m of eff.meetings) {
      const v = f.call('quorumble.meetings.get', {id:m.meeting_id}).meeting;
      assert.deepEqual([v.time_status, v.occurrences.map(o => o.status)], [m.time_status, m.occurrences.map(o => o.status)], m.meeting_id + ' at ' + at);
    }
    const rows = f.call('quorumble.meetings.list', {from:shifted(at, -45), to:shifted(at, 45), include_cancelled:true}).meetings;
    assert.deepEqual(rows.map(r => r.status), rows.map(r => {const m = byId.get(r.meeting_id); return r.occurrence_id ? m.occurrences.find(o => o.occurrence_id === r.occurrence_id).status : m.status;}), 'list rows at ' + at);
    const shares = [...f.call('quorumble.recordings.list', {scope:'shared_with_me'}).received_shares, ...f.call('quorumble.summaries.list', {scope:'shared_with_me'}).received_shares];
    assert.deepEqual(shares.map(x => [x.share_id, x.availability]).sort(), eff.received_shares.map(x => [x.share_id, x.availability]).sort(), 'received shares at ' + at);
    assert.deepEqual(f.data, snapshot, 'advancing the clock and reading store nothing');
  }
  const eff = rules.effectiveState(f.data, f.now);
  f.call('quorumble.account.settings.update', {patch:{save_chat:false}});
  assert.deepEqual(f.data.recordings, eff.recordings.map(r => {const {link_expired, ...sharing} = r.sharing; return {...r, sharing};}));
  const tail = (id, n) => f.data.recordings.find(r => r.recording_id === id).history.slice(-n).map(h => [h.at, h.action, h.acted_by]);
  assert.deepEqual(tail('rec-halvorsen-kickoff', 2), [['2026-11-27T14:31:00Z', 'moved_to_trash', {via:'rule', rule:'auto_delete'}],
    ['2026-12-27T14:31:00Z', 'deleted', {via:'rule', rule:'trash_retention'}]]);
  assert.deepEqual(tail('rec-lumen-0708', 1), [['2026-12-06T14:02:00Z', 'deleted', {via:'rule', rule:'trash_retention'}]]);
});
