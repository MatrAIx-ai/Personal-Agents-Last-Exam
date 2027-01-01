'use strict';
// Shared helpers for the business tests (tests/fixtures/ at the clock in fixtures/clock.json).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {fixture, clock, TEST_CATALOG} = require('../harness.cjs');
const {readCatalog} = require('../catalog-check.cjs');

const T = name => 'visitwise.' + name;
// The household of tests/fixtures/household.json.
const HUI = 'pat-001', PARTNER = 'pat-002', MIA = 'pat-003', LEO = 'pat-004';
const HOLDER = 'person-patient-001';
// Intake answers that satisfy each practice's required questions.
const INTAKE = {
  cfm: {'q-cfm-allergies': false},                                 // Cedarline Family Medicine, adult visit
  cfmChild: {'q-cfm-allergies': false, 'q-cfm-school': true},      // Cedarline, a pediatric provider
  jk: {'q-jk-vaccines': true, 'q-jk-forms': 'No'},                 // Juniper Kids Pediatrics
  bd: {'q-bd-first': true}                                         // Brightwater Dermatology
};

// Asserts that fn fails with the coded error and leaves the account unchanged; returns the error.
function refuses(f, fn, code) {
  const before = f.data;
  let error;
  assert.throws(fn, e => {
    assert.equal(e.code, code, 'expected ' + code + ', got ' + e.code + ': ' + e.message);
    error = e;
    return true;
  });
  assert.deepEqual(f.data, before, 'a refused call leaves data unchanged');
  return error;
}
// Asserts that the harness input-schema check refuses the call (Core answers invalid_arguments).
function schemaRefuses(f, name, args) {
  const before = f.data;
  assert.throws(() => f.call(name, args), /Input schema/);
  assert.deepEqual(f.data, before);
}
// The alternatives carried in a slot_unavailable message ("... Alternatives: [ids]").
function alternativesOf(error) {
  const m = /Alternatives: (\[.*\])$/.exec(error.message);
  assert.ok(m, 'slot_unavailable message ends with the alternatives: ' + error.message);
  return JSON.parse(m[1]);
}
// Slots of one provider on one date (availability tool), optionally filtered by state.
function slots(f, providerId, date, {state = null, location_id, visit_type} = {}) {
  const day = f.call(T('providers.availability'), {provider_id: providerId, date_from: date, date_to: date,
    ...(location_id ? {location_id} : {}), ...(visit_type ? {visit_type} : {})}).days[0];
  return day.slots.filter(s => !state || s.state === state);
}
function openSlot(f, providerId, date, options = {}) {
  const found = slots(f, providerId, date, {...options, state: 'open'});
  assert.ok(found.length, 'an open slot for ' + providerId + ' on ' + date);
  return found[0];
}
function stateOf(f, slotId) {
  const [, provider, , , stamp] = slotId.split(':');
  const date = stamp.slice(0, 4) + '-' + stamp.slice(4, 6) + '-' + stamp.slice(6, 8);
  const found = slots(f, provider, date).find(s => s.slot_id === slotId);
  return found ? found.state : 'absent';
}
// Hold a slot and book it in one go (the common success path).
function holdAndBook(f, slotId, booking) {
  const hold = f.call(T('slots.hold'), {slot_id: slotId, patient_id: booking.patient_id}).hold;
  return {hold, booked: f.call(T('appointments.book'), {hold_id: hold.hold_id, ...booking})};
}

// The test catalog (index and city files) and household, as copies to change.
const catalogFiles = () => { const {index, metros} = readCatalog(TEST_CATALOG); return {index, ...metros}; };
const household = () => structuredClone(require('../fixtures/household.json'));
// A folder with a changed test catalog, for fixture({catalog}); removed when the process ends.
const folders = [];
process.once('exit', () => { for (const dir of folders) fs.rmSync(dir, {recursive: true, force: true}); });
function catalogWith(change) {
  const files = catalogFiles(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-test-catalog-'));
  folders.push(dir);
  change(files);
  const {index, ...metros} = files;
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index));
  for (const [id, file] of Object.entries(metros)) fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(file));
  for (const name of ['zcta.json', 'places.json']) fs.copyFileSync(path.join(TEST_CATALOG, name), path.join(dir, name));
  return dir;
}

module.exports = {catalogFiles, catalogWith, household, TEST_CATALOG, fixture, clock, T, HUI, PARTNER, MIA, LEO, HOLDER, INTAKE, refuses, schemaRefuses, alternativesOf, slots, openSlot,
  stateOf, holdAndBook};
