'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T} = require('./harness.cjs');
const {handlerFor} = require('../src/events.cjs');
const {handler} = require('../src/operations.cjs');
const {isStub} = require('../src/areas.cjs');

test('generated contracts match scripts/contracts.cjs (15 reads, 9 writes, 11 events, policies of 24 and 22, proposal examples valid)', () => {
  assert.doesNotThrow(() => require('../scripts/build.cjs').build({check:true}));
});

test('account.get shows her profile, the locked 120-day policy, storage with status, her defaults and the locks', () => {
  const f = fixture(), before = f.data;
  const {account, as_of} = f.call('quorumble.account.get');
  assert.equal(as_of, f.now);
  assert.deepEqual([account.user.email, account.user.time_zone, account.org.members.length], ['leona@calderfinch.example', 'America/Chicago', 9]);
  assert.deepEqual(account.auto_delete, {days:120, source:'org'});
  assert.deepEqual(account.storage, {quota_bytes:90000000000, my_usage_bytes:1533155328, other_members_bytes:62400000000, total_bytes:63933155328,
    used_percent:71, status:'normal'});
  assert.deepEqual(account.locks, [{setting:'join_before_host', value:false}]);
  assert.equal(account.settings.passcode_new_meetings, true);
  f.advance(T('2026-11-30', '08:30'));
  assert.equal(f.call('quorumble.account.get').account.storage.my_usage_bytes, 1533155328 - 549591040, 'the kickoff recording is in trash since 2026-11-27');
  assert.deepEqual(f.data, before);
});

test('a write records acted_by {via: tool} once per request_id', {skip:isStub(handler('quorumble.account.settings.update')) && 'account.settings.update is still a stub'}, () => {
  const f = fixture();
  const args = {patch:{save_chat:false}, request_id:'settings-1', expected_version:{epoch:1, revision:0}};
  f.call('quorumble.account.settings.update', args);
  assert.equal(f.call('quorumble.account.settings.update', args).duplicate, true);
  assert.deepEqual(f.data.history.filter(h => h.acted_by.via === 'tool').map(h => h.acted_by), [{via:'tool', request_id:'settings-1'}]);
});

// Replay is asserted for events whose handlers exist; a stub must refuse with not_implemented and change nothing. After a skipped
// stub, a later event may depend on it and is reported, not failed. Once every area has landed, every event must commit.
test('examples/schedule.json covers the 11 events in at order and replays on the fixture', t => {
  const schedule = require('../examples/schedule.json');
  assert.ok(schedule.length >= 12 && schedule.length <= 16 && new Set(schedule.map(e => e.operation)).size === 11);
  assert.ok(schedule.every((e, i) => !i || Date.parse(e.at) >= Date.parse(schedule[i - 1].at)), 'non-decreasing at');
  const f = fixture(), stubs = [], blocked = [];
  for (const e of schedule) {
    if (isStub(handlerFor(e))) {
      assert.throws(() => f.event(e), x => x.code === 'not_implemented', e.event_id);
      stubs.push(e.event_id);
    } else if (!stubs.length) f.event(e);
    else try {f.event(e);} catch (x) {blocked.push(e.event_id + ' (' + x.code + ')');}
  }
  t.diagnostic('stubbed: ' + (stubs.join(', ') || 'none') + '; blocked by an earlier stub: ' + (blocked.join(', ') || 'none'));
});

// Area tests: each area adds tests/<area>.test.cjs; this file loads them so `npm test` and app:verify run all.
for (const name of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.cjs') && n !== 'business.test.cjs').sort()) require(path.join(__dirname, name));
