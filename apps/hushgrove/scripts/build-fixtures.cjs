'use strict';
// Writes the smoke fixture: one account, four invented brokers, and items at
// four stages (held, waiting for information, deleted, and overdue).
// Usage: node scripts/build-fixtures.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const {baseSeed, Simulation} = require('./simulate.cjs');
const root = path.resolve(__dirname, '..');

const binding = {people:[{person_id:'person-ada', name:'Ada Quenby'}, {person_id:'person-tobias', name:'Tobias Quenby'}],
  accounts:[{app_id:'hushgrove', account_id:'hushgrove-ada', owner_person_id:'person-ada'}], objects:{}};
const CLOCK = '2026-04-10T09:00:00-07:00';

function build() {
  const sim = new Simulation(baseSeed({account_id:'hushgrove-ada', owner_person_id:'person-ada', legal_name:'Ada Quenby', date_of_birth:'1979-11-03',
    residential_address:'77 Fennel Court, Ashby Cross, Norhaven 90311', notice_email:'ada.quenby@mail.example'}), binding, {prefix:'fixture'});
  const reg = (at, id, name, kind, match, required, categories) => sim.event(at, 'hushgrove.registry.changed',
    {action:'register', broker_id:id, name, kind, match_kinds:match, required_kinds:required, categories, contact:'privacy@' + name.toLowerCase().replace(/[^a-z]+/g, '-') + '.example'}, 'fx-reg-' + id);
  reg('2026-01-05T09:00:00-08:00', 'br-01', 'Larchmont Lookup', 'people_search', ['name', 'postal_address', 'phone', 'date_of_birth'], ['name', 'postal_address'],
    ['contact', 'property_records', 'court_records', 'household']);
  reg('2026-01-06T09:00:00-08:00', 'br-02', 'Brightwell Audience', 'marketing', ['email', 'phone'], ['email'], ['contact', 'online_identifiers', 'purchase_behavior']);
  reg('2026-01-07T09:00:00-08:00', 'br-03', 'Tollgate Tenant Check', 'screening', ['name', 'date_of_birth', 'postal_address'], ['name', 'date_of_birth'],
    ['court_records', 'financial_indicators', 'property_records']);
  reg('2026-01-08T09:00:00-08:00', 'br-04', 'Quarry Signals', 'identity_risk', ['name', 'email', 'phone', 'postal_address'], ['name', 'email'],
    ['contact', 'online_identifiers', 'financial_indicators']);
  const day = '2026-02-10T';
  sim.call(day + '19:00:00-08:00', 'hushgrove.identifier.add', {kind:'name', value:'Ada Quenby'});
  sim.call(day + '19:01:00-08:00', 'hushgrove.identifier.add', {kind:'email', value:'Ada.Quenby@mail.example'});
  sim.call(day + '19:02:00-08:00', 'hushgrove.identifier.add', {kind:'phone', value:'(503) 555-0190'});
  sim.event(day + '19:10:00-08:00', 'hushgrove.identifier.confirmed', {kind:'email', value:'ada.quenby@mail.example'}, 'fx-confirm-email');
  sim.event(day + '19:12:00-08:00', 'hushgrove.identifier.confirmed', {kind:'phone', value:'503-555-0190'}, 'fx-confirm-phone');
  sim.call(day + '19:20:00-08:00', 'hushgrove.identifier.add', {kind:'postal_address', value:'12 Old Mill Lane, Ashby Cross, Norhaven 90307', from:'2014-06', to:'2022-09'});
  sim.call(day + '19:22:00-08:00', 'hushgrove.identifier.add', {kind:'date_of_birth', value:'1979-11-03'});
  sim.call('2026-03-02T10:00:00-08:00', 'hushgrove.identity.verify', {legal_name:'Ada Quenby', date_of_birth:'1979-11-03', address:'77 Fennel Court, Ashby Cross, Norhaven 90311'});
  sim.call('2026-03-02T10:05:00-08:00', 'hushgrove.deletion.submit', {});
  sim.event('2026-03-20T10:00:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-fx-02', target:{kind:'deletion_item', broker_id:'br-02'},
    outcome:'deleted', records_deleted:2, categories:['contact', 'online_identifiers']}, 'fx-rsp-02');
  sim.event('2026-03-25T11:00:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-fx-01', target:{kind:'deletion_item', broker_id:'br-01'},
    outcome:'more_info_needed', kinds:['date_of_birth'], message:'Two people with this name are listed at the address. A date of birth would tell them apart.'}, 'fx-rsp-01');
  return sim.data;
}
const files = {'fixtures/minimal.json':build, 'fixtures/binding.json':() => binding, 'fixtures/minimal.clock.json':() => ({initial_time:CLOCK})};
if (require.main === module) {
  const check = process.argv.includes('--check'), drift = [];
  for (const [file, make] of Object.entries(files)) {
    const text = JSON.stringify(make(), null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); } else fs.writeFileSync(target, text);
  }
  if (drift.length) { console.error('Fixture drift: ' + drift.join(', ')); process.exitCode = 1; }
}
module.exports = {build, binding, CLOCK};
