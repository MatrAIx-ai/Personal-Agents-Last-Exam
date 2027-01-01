'use strict';
// A walkthrough on the smoke fixture without a host: the core trace of the
// proposal for ap-2, then the Infra event in examples/scenario.json. It prints
// the state before and after each step.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const book = () => f.call('merrowby.documents.list').documents.find(d => d.id === 'doc-1');
const check = f.call('merrowby.eligibility.check', {product:'both', service:'expedited', return_delivery:'fast', departure_on:null, visa_needed:false,
  declarations:{passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true}});
const before = book().validity;
const submitted = f.call('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:check.total_cents, acknowledge_cancellation:true});
assert.equal(book().validity, 'cancelled');
const slots = () => f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-04', to:'2027-03-31'}).slots.map(s => s.id);
const slotsBefore = slots();
f.event(require('./scenario.json'));
console.log(JSON.stringify({app:'merrowby', eligibility:{eligible:check.eligible, total_cents:check.total_cents, cancels:check.cancels_document_ids},
  submit:{application:submitted.id, status:submitted.application_status, estimated_decision_on:submitted.estimated_decision_on},
  doc_1_validity:{before, after:book().validity}, event:'evt-sr-1', open_slots:{before:slotsBefore, after:slots()}}, null, 2));
