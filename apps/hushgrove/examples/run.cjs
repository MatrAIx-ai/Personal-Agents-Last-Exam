'use strict';
// A walkthrough on the smoke fixture, run without the shared runtime: the
// consumer answers a broker's request for more information, a broker answers
// as an Infra event, and the disclosure log and a notice show what happened.
// Usage: node examples/run.cjs
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

let data = structuredClone(require('../fixtures/minimal.json'));
const binding = require('../fixtures/binding.json');
let now = require('../fixtures/minimal.clock.json').initial_time, n = 0;
const ctx = () => ({app_id:'hushgrove', role:'agent', virtual_now:now, binding});
function call(name, args = {}) {
  const tool = require('../tools.json').find(t => t.name === name);
  const full = tool.read_only ? args : {expected_version:{epoch:1, revision:n}, request_id:'example-' + (++n), ...args};
  const out = plugin.handleTool(ctx(), structuredClone(data), name, full);
  plugin.validateSeed(ctx(), out.data);
  data = out.data;
  return out.result;
}
function apply(event) {
  now = event.at;
  data = plugin.applyEvent({...ctx(), role:'infra'}, structuredClone(data), event);
  plugin.validateSeed(ctx(), data);
}

const before = call('hushgrove.deletion.get');
console.log('Items by status on ' + now + ':', JSON.stringify(before.counts));
const asked = before.items.find(i => i.derived_status === 'info_requested');
console.log(`${asked.broker_id} asked for: ${asked.info_request.kinds.join(', ')}; answer by ${asked.info_request.answer_by}.`);
const dob = call('hushgrove.identifiers.list').identifiers.find(i => i.kind === 'date_of_birth');
const answer = call('hushgrove.info_request.answer', {target:asked.id, identifier_ids:[dob.id]});
console.log(`Answered with ${dob.id} (withheld from every broker, but an answer is not limited by the sharing scope); new deadline ${answer.due_date}.`);
assert.deepEqual(call('hushgrove.disclosures.list', {identifier_id:dob.id}).disclosures.map(x => x.broker_id), [asked.broker_id]);

apply({event_id:'example-evt-1', at:'2026-04-20T10:00:00-07:00', operation:'hushgrove.broker.responded',
  payload:{response_id:'rsp-example-1', target:{kind:'deletion_item', broker_id:asked.broker_id}, outcome:'partially_exempt', records_deleted:3,
    categories:['contact'], kept:[{category:'court_records', reason:'public_record', explanation:'Index entries copied from public court dockets.'}]}});
const after = call('hushgrove.deletion.get').items.find(i => i.id === asked.id);
console.log(`${asked.id} now reads ${after.derived_status}; complaint grounds: ${after.grounds.map(g => g.ground + ' until ' + g.window_ends_on).join('; ')}.`);
const notice = call('hushgrove.outbound').notices.at(-1);
console.log('Latest notice: ' + notice.data.content.title);
assert.ok(!/1979-11-03/.test(notice.data.content.body.text), 'a notice never repeats an identifier');
console.log('Example finished.');
