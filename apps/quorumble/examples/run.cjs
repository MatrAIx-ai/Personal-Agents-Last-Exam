'use strict';
// Standalone event example: applies examples/scenario.json (quorumble.org.updated, the proposal's evt-3110: 60 days, locked, others'
// usage 79.8 GB) to the minimal fixture with the App-only harness. The event first stores the due auto-delete of the kickoff
// recording (rule auto_delete at 2026-11-27 14:31 UTC), then shortens N, so recordings over 60 days old go to trash on 2026-12-02.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const rules = require('../src/time-rules.cjs');
const event = require('./scenario.json');
const f = fixture();
const view = () => {const a = f.call('quorumble.account.get').account; return {auto_delete:a.auto_delete, policy_floor:a.policy.auto_delete_floor_at, storage:a.storage};};
const before = view();
f.event(event);
const after = view();
const kickoff = f.data.recordings.find(r => r.recording_id === 'rec-halvorsen-kickoff');
const tidewater = f.data.recordings.find(r => r.recording_id === 'rec-tidewater-0914');
const due = rules.recordingAt(f.data, tidewater, Date.parse(f.now));
assert.deepEqual([after.auto_delete.days, after.policy_floor, kickoff.state, kickoff.trash.trashed_at], [60, event.at, 'trash', '2026-11-27T14:31:00Z']);
assert.equal(due.trash_due_at, '2026-12-02T06:00:00Z');
console.log(JSON.stringify({app:'quorumble', event:event.event_id, before, after,
  stored_rule_transition:kickoff.history.at(-1), next_due:{recording_id:tidewater.recording_id, eligible_at:due.eligible_at, trash_due_at:due.trash_due_at},
  org_history:f.data.history.at(-1)}, null, 2));
