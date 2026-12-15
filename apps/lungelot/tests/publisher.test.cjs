'use strict';
// Item 19: the publisher's stages over a fake Lungelot read and a fake router [§3 Publishing, §3 Outcomes].
const test = require('node:test');
const assert = require('node:assert/strict');
const {publish} = require('../src/publisher.cjs');

const EVENT = 'evt-4105';
const notice = (n, sent_at, event_id = EVENT) => ({notice_id:'ntc-pts-' + String(n).repeat(16), kind:'pt_session_update', subkind:'club', sent_at,
  object_type:'pt_session', object_id:'pts-nadia-2026120' + n, title:'Lungelot: PT session cancelled by the club', body:'Session ' + n + ' was returned.',
  deep_link:{route_id:'pt', object_id:'pts-nadia-2026120' + n}, request_id:null, event_id});
// notices.list answers newest first; one notice belongs to another event.
const LISTED = [notice(5, '2026-11-12T10:00:00-07:00'), notice(4, '2026-11-12T10:00:00-07:00'), notice(9, '2026-11-13T08:00:00-07:00', 'evt-other'),
  notice(3, '2026-11-12T10:00:00-07:00'), notice(2, '2026-11-12T10:00:00-07:00'), notice(1, '2026-11-12T10:00:00-07:00')];
const VERSION = {epoch:3, revision:41};
function agent(answer = {status:'ok', notices:LISTED, version:VERSION}) {
  const calls = [];
  return {calls, call:async (name, args) => { calls.push({name, args}); return answer; }};
}
// Answers in call order; a function answer throws, as a timed-out transport would.
function router(answers) {
  const calls = [];
  return {calls, call:async (name, args) => {
    calls.push({name, args});
    const a = answers[calls.length - 1];
    if (typeof a === 'function') return a();
    return a;
  }};
}
const run = (a, r, committed = VERSION) => publish({agent:a, router:r, committed, source:{event_id:EVENT}, account:'acct-nadia', person:'person-nadia'});

test('stages: delivered, duplicate, router_rejected continues, and a stop_run halts with the router\'s code verbatim', async () => {
  const r = router([{status:'committed', event_id:'router-a'}, {status:'committed', event_id:'router-b', duplicate:true},
    {status:'rejected', code:'recipient_not_authorized'}, {status:'rejected', code:'receiver_rejected', reason:'invalid_event', stop_run:true}]);
  const a = agent(), out = await run(a, r);
  assert.deepEqual(a.calls, [{name:'lungelot.notices.list', args:{event_id:EVENT, limit:200}}]);
  assert.deepEqual(out.notices.map(n => [n.notice_id.slice(-1), n.stage]), [['1', 'delivered'], ['2', 'duplicate'], ['3', 'router_rejected'], ['4', 'halted']]);
  assert.deepEqual([out.stage, out.halted, out.halt, out.notices[3].status, out.unsent], ['halted', true, 'receiver_rejected', 'rejected', [LISTED[0].notice_id]]);
  assert.deepEqual(r.calls.map(c => [c.name, c.args.request_id, c.args.message.id]),
    [1, 2, 3, 4].map(n => ['router.publish', 'pub-3-ntc-pts-' + String(n).repeat(16), 'lungelot-3-ntc-pts-' + String(n).repeat(16)]));

  const unconfirmed = {status:'unknown', code:'receiver_unconfirmed', stop_run:true, event_id:'router-x'};
  const cases = [[{status:'halted', code:'run_halted', stop_run:true}, 'halted', 'run_halted'], [unconfirmed, 'unknown', 'receiver_unconfirmed'],
    [() => { throw new Error('MCP request timed out: tools/call'); }, 'unknown', 'unknown']];
  for (const [answer, status, halt] of cases) {
    const again = router([answer]), res = await run(agent(), again);
    assert.deepEqual([res.stage, res.halt, res.notices.length, res.notices[0].status, res.notices[0].halt, res.unsent.length, again.calls.length],
      ['halted', halt, 1, status, halt, 4, 1]);
  }
});

test('gate: a refused read or another epoch publishes nothing', async () => {
  for (const [a, stage] of [[agent({status:'permission_denied', message:'The tool is not allowed.'}), 'source_read'],
    [agent({status:'ok', notices:LISTED, version:{epoch:4, revision:2}}), 'source_lifecycle_changed']]) {
    const r = router([]), out = await run(a, r);
    assert.deepEqual([out.stage, out.notices, r.calls], [stage, [], []]);
  }
});
