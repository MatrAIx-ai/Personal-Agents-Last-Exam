'use strict';
// Area D: recording lifecycle, account settings and quorumble.org.updated (one test per acceptance item).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');

const Q = name => 'quorumble.' + name;
const KICKOFF = 'rec-halvorsen-kickoff', STUDIO = 'rec-studio-1116', TIDEWATER = 'rec-tidewater-0914', RIVERSIDE = 'rec-riverside-20251006';
const stored = (f, id) => f.data.recordings.find(r => r.recording_id === id);
const read = (f, id) => f.call(Q('recordings.get'), {id}).recording;

test('W3 auto-delete (proposal §4): the kickoff recording is in trash at 2026-11-30, a restore makes it available, back in trash 24 h later unless exempt', () => {
  for (const exempt of [false, true]) {
    const f = fixture({clock:T('2026-11-30', '08:30')}), before = read(f, KICKOFF);
    assert.deepEqual([before.state, before.auto_delete.trashed_at, before.auto_delete.purge_at], ['trash', '2026-11-27T14:31:00Z', '2026-12-27T14:31:00Z']);
    const v = f.call(Q('recordings.restore'), {id:KICKOFF}).recording;
    assert.deepEqual([v.state, v.auto_delete.eligible_at, v.auto_delete.trash_due_at], ['available', '2026-11-30T14:30:00Z', '2026-12-01T14:30:00Z']);
    assert.deepEqual(stored(f, KICKOFF).history.slice(-2).map(h => [h.at, h.action, h.acted_by.via]), [['2026-11-27T14:31:00Z', 'moved_to_trash', 'rule'], [f.now, 'restored', 'tool']]);
    if (exempt) f.call(Q('recordings.auto_delete.set'), {id:KICKOFF, exempt:true});
    f.advance(T('2026-12-01', '08:30'));
    assert.equal(read(f, KICKOFF).state, exempt ? 'available' : 'trash');
  }
});

test('a restore at the purge instant (2026-12-27 14:31 UTC) is recovery_expired; a minute earlier it succeeds', () => {
  const f = fixture({clock:'2026-12-27T14:31:00Z'});
  refused(f, 'recovery_expired', () => f.call(Q('recordings.restore'), {id:KICKOFF}));
  assert.equal(fixture({clock:'2026-12-27T14:30:00Z'}).call(Q('recordings.restore'), {id:KICKOFF}).recording.state, 'available');
});

test('evt-3110 org.updated (60 days, locked): recordings over 60 days old go to trash on 2026-12-02 unless exempt; others\' usage sets the storage status', () => {
  const f = fixture({clock:T('2026-11-30', '08:30')}), storage = () => f.call(Q('account.get')).account.storage;
  f.event({event_id:'evt-3110', at:T('2026-12-01', '00:00'), operation:Q('org.updated'), payload:{auto_delete_days:60, auto_delete_locked:true, other_members_storage_bytes:79800000000}});
  assert.equal(f.data.org.policy.auto_delete_floor_at, '2026-12-01T00:00:00-06:00');
  const before = storage().my_usage_bytes;
  f.advance('2026-12-02T06:00:00Z');
  assert.deepEqual([TIDEWATER, RIVERSIDE, STUDIO].map(id => read(f, id).state), ['trash', 'available', 'available']);
  const s = storage();
  assert.deepEqual([s.my_usage_bytes, s.other_members_bytes, s.status], [before - stored(f, TIDEWATER).size_bytes, 79800000000, 'normal']);
  const others = (n, bytes) => f.event({event_id:'evt-d3-' + n, at:T('2026-12-02', '09:0' + n), operation:Q('org.updated'), payload:{other_members_storage_bytes:bytes}});
  others(1, 81000000000 - s.my_usage_bytes);
  assert.deepEqual([storage().used_percent, storage().status], [90, 'nearly_full']);
  others(2, 90000000000 - s.my_usage_bytes);
  assert.deepEqual([storage().used_percent, storage().status], [100, 'full']);
});

test('trash then purge keeps metadata only; restoring a purged recording is recovery_expired, purge needs trash, a second trash is in_trash', () => {
  const f = fixture(), trash = id => f.call(Q('recordings.trash'), {id}).recording;
  const v = trash(STUDIO);
  assert.deepEqual([v.state, v.auto_delete.trash_reason, v.auto_delete.trashed_at, v.auto_delete.purge_at], ['trash', 'user', f.now, '2026-12-18T17:00:00Z']);
  refused(f, 'in_trash', () => trash(STUDIO));
  const p = f.call(Q('recordings.purge'), {id:STUDIO}).recording;
  assert.deepEqual([p.state, p.auto_delete.deleted_reason, p.files, p.transcript.cue_count], ['deleted', 'purged', [], 0]);
  const r = stored(f, STUDIO);
  assert.deepEqual([r.files, r.transcript.cues, r.sharing.audience, r.size_bytes, r.trash.reason, r.history.at(-1).action], [[], [], 'only_me', 394264576, 'user', 'purged']);
  refused(f, 'recovery_expired', () => f.call(Q('recordings.restore'), {id:STUDIO}));
  refused(f, 'not_in_trash', () => f.call(Q('recordings.purge'), {id:TIDEWATER}));
});

test('auto_delete.set: setting_locked when exemptions are not allowed, not_owner on a received share, ending an exemption gives a 24 h grace', () => {
  const locked = fixture({patch:d => {d.org.policy.exemptions_allowed = false;}});
  refused(locked, 'setting_locked', () => locked.call(Q('recordings.auto_delete.set'), {id:STUDIO, exempt:true}));
  assert.equal(locked.call(Q('recordings.auto_delete.set'), {id:RIVERSIDE, exempt:false}).recording.auto_delete.exempt, false, 'ending an exemption stays allowed');
  const f = fixture(), set = (id, exempt) => f.call(Q('recordings.auto_delete.set'), {id, exempt}).recording.auto_delete;
  refused(f, 'not_owner', () => set('rcv-eze-week10', true));
  const a = set(RIVERSIDE, false);
  assert.deepEqual([a.exempt, a.eligible_at, a.trash_due_at], [false, '2026-11-18T17:00:00Z', '2026-11-19T17:00:00Z']);
  f.advance('2026-11-19T16:59:00Z');
  assert.equal(set(RIVERSIDE, false).trash_due_at, '2026-11-19T17:00:00Z', 'a repeated false does not move the grace');
  f.advance('2026-11-19T17:00:00Z');
  refused(f, 'in_trash', () => set(RIVERSIDE, true));
});

test('account.settings.update stores her recording defaults once per request_id; locked settings and meeting-level keys are refused', () => {
  const f = fixture(), update = patch => f.call(Q('account.settings.update'), {patch});
  const args = {request_id:'defaults-1', expected_version:{epoch:1, revision:0}, patch:{auto_recording:'none', transcript:false, summary_recipients:'participants'}};
  f.call(Q('account.settings.update'), args);
  assert.deepEqual([f.data.settings.auto_recording, f.data.settings.transcript, f.data.settings.summary_recipients], ['none', false, 'participants']);
  assert.equal(f.call(Q('account.settings.update'), args).duplicate, true);
  assert.deepEqual(f.data.history.slice(1).map(h => [h.action, h.acted_by]), [['settings_updated', {via:'tool', request_id:'defaults-1'}]]);
  refused(f, 'setting_locked', () => update({auto_delete_days:30}));
  refused(f, 'setting_locked', () => update({join_before_host:true}));
  refused(f, 'meeting_level_setting', () => update({passcode:'123456'}));
  const g = fixture({patch:d => {d.org.policy.auto_delete_locked = false;}});
  const a = g.call(Q('account.settings.update'), {patch:{auto_delete_days:30}}).account;
  assert.deepEqual([a.auto_delete, g.data.settings.auto_delete_floor_at], [{days:30, source:'user'}, g.now], 'unlocked: her shorter days apply from now');
});

test('user.acted recordings.trash is her change (acted_by event, actor user); an invalid one is rejected with in_trash', () => {
  const f = fixture(), acted = n => ({event_id:'evt-d7-' + n, at:T('2026-11-18', '12:0' + n), operation:Q('user.acted'), payload:{operation:Q('recordings.trash'), args:{id:STUDIO}}});
  f.event(acted(1));
  const r = stored(f, STUDIO);
  assert.deepEqual([r.state, r.trash, r.history.at(-1).acted_by], ['trash', {trashed_at:T('2026-11-18', '12:01'), reason:'user'}, {via:'event', event_id:'evt-d7-1', actor:'user'}]);
  refused(f, 'in_trash', () => f.event(acted(2)));
});
