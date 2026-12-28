'use strict';
// validateSeed: what the seed schema cannot express. Each case breaks one rule of
// the smoke fixture and must be rejected with invalid_seed and its reason.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, seedWith, submitAp2, EVENTS} = require('./support.cjs');
const binding = require('../fixtures/binding.json');
const ctx = (now = '2027-03-03T09:00:00-06:00') => ({app_id:'merrowby', binding, virtual_now:now});
const invalid = (edit, pattern, now) => assert.throws(() => plugin.validateSeed(ctx(now), seedWith(edit)),
  error => error.code === 'invalid_seed' && pattern.test(error.message) || assert.fail(error.code + ': ' + error.message));

test('seed: the smoke fixture and a seed with no applications, no card and no appointments are valid', () => {
  plugin.validateSeed(ctx(), seedWith(() => {}));
  plugin.validateSeed(ctx(), seedWith(s => { s.applications = []; s.slots = []; s.offices = []; s.notices = []; }));
});

test('seed: a seed that stores a derived value is rejected by the schema', () => {
  const {compile} = require('./schema-validator.cjs');
  const valid = compile(require('../schemas/seed.schema.json'), require('node:path').resolve(__dirname, '../schemas'));
  assert.ok(valid(seedWith(() => {})));
  assert.ok(!valid(seedWith(s => { s.applications[1].status = 'draft_expired'; })));
  assert.ok(!valid(seedWith(s => { s.documents[0].status = 'expired'; })));
  assert.ok(!valid(seedWith(s => { delete s.rules.fees_cents.fast_return; })));
});

test('seed: fees that differ from the rules and payments that do not add up are rejected', () => {
  const submitted = () => { const f = fixture(); submitAp2(f); return f.data; };
  const check = (edit, pattern) => {
    const data = submitted();
    edit(data);
    assert.throws(() => plugin.validateSeed(ctx(), data), e => pattern.test(e.message) || assert.fail(e.message));
  };
  plugin.validateSeed(ctx(), submitted());
  check(d => { d.applications[1].fee_lines[0].amount_cents = 11800; }, /fee lines that differ/);
  check(d => { d.applications[1].payments[0].amount_cents = 100; }, /payments that do not add up/);
  check(d => { d.documents[0].cancelled_at = '2027-03-03T08:00:00-06:00'; }, /no corresponding submission or visit/);
  check(d => { d.applications[1].photos = []; }, /without a photo/);
});

test('seed: dates out of order, in the future, or a wrong expiry are rejected', () => {
  invalid(s => { s.documents[0].expires_on = '2027-05-14'; }, /years less one day/);
  invalid(s => { s.applications[1].saved_at = '2027-02-20T08:00:00-06:00'; }, /out of order/);
  invalid(s => { s.applications[1].saved_at = '2027-03-04T08:00:00-06:00'; }, /after the current time/);
  invalid(s => { s.account.date_of_birth = '2030-01-01'; }, /date of birth/);
  invalid(s => { s.slots[0].starts_at = '2027-03-13T09:00:00-06:00'; }, /outside opening hours/);
});

test('seed: a cancelled document needs its submission, and a report needs its record', () => {
  invalid(s => { s.documents[0].status = 'cancelled_by_renewal'; }, /no corresponding submission or visit/);
  invalid(s => { s.documents[0].status = 'reported_lost'; }, /report without the reported status/);
  invalid(s => { s.documents[0].source = {kind:'shipment', application_id:'ap-2'}; }, /has no shipment/);
});

test('seed: more than one open online application, appointment or office application is rejected', () => {
  invalid(s => { s.applications[0].status = 'draft'; s.applications[0].status_history.pop(); s.applications[0].history.pop(); }, /at most one open online application/);
  const f = fixture({now:'2027-03-22T07:00:00-05:00'});
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  const data = f.data;
  data.appointments.push({...structuredClone(data.appointments[0]), id:'apt-2', slot_id:'sl-e2', starts_at:'2027-03-25T11:00:00-05:00'});
  data.counters.tool.apt = 2;
  assert.throws(() => plugin.validateSeed(ctx('2027-03-22T07:00:00-05:00'), data), /at most one open appointment/);
});

test('seed: a shipment for a product that was not ordered, an inconsistent status history and a lagging counter are rejected', () => {
  const f = fixture();
  submitAp2(f);
  f.event(EVENTS['evt-ap-1']);
  f.event(EVENTS['evt-dm-1']);
  const data = f.data;
  data.applications[1].product = 'book';
  data.applications[1].fee_lines = data.applications[1].fee_lines.filter(l => l.code !== 'card');
  data.applications[1].payments[0].lines = data.applications[1].fee_lines;
  data.applications[1].payments[0].amount_cents = 13000 + 6000 + 2687;
  assert.throws(() => plugin.validateSeed(ctx('2027-03-22T11:00:00-05:00'), data), /product that was not ordered/);
  invalid(s => { s.applications[1].status_history.push({status:'approved', at:'2027-03-02T08:00:00-06:00', cause:'seed'}); s.applications[1].status = 'approved'; }, /moves from draft to approved/);
  invalid(s => { s.counters.tool.ap = 1; }, /Counter ap is behind ID ap-2/);
  invalid(s => { s.notices.push({id:'merrowby-00000000', type:'renewal_submitted', at:'2027-03-01T08:00:00-06:00', object_type:'application',
    object_id:'ap-2', seq:1, title:'x', text:'y'}); }, /does not match its content/);
});

test('seed: the binding must hold the account and its owner', () => {
  assert.throws(() => plugin.validateSeed({...ctx(), binding:{people:[], accounts:[], objects:{}}}, seedWith(() => {})), /binding/);
});
