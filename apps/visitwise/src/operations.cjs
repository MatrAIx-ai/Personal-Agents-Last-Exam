'use strict';
// handleTool dispatch. Core has already checked permissions, the input schema, request_id idempotency and
// expected_version; handlers receive a working copy and return {data, result}. Read handlers never mutate.
const search = require('./search.cjs');
const directory = require('./directory.cjs');
const providers = require('./providers.cjs');
const household = require('./household.cjs');
const account = require('./account.cjs');
const patients = require('./patients.cjs');
const appointments = require('./appointments.cjs');
const visits = require('./visits.cjs');
const fees = require('./fees.cjs');
const ics = require('./ics.cjs');
const reviews = require('./reviews.cjs');
const notices = require('./notices.cjs');
const holds = require('./holds.cjs');
const booking = require('./booking.cjs');
const {APP, fail} = require('./common.cjs');

const READS = {
  'search': search.search,
  'search.suggest': directory.suggest,
  'providers.get': providers.get,
  'providers.availability': providers.availability,
  'providers.list': directory.providersList,
  'practices.get': providers.practiceGet,
  'practices.list': directory.practicesList,
  'hospitals.list': directory.hospitalsList,
  'hospitals.get': directory.hospitalGet,
  'insurers.list': directory.insurersList,
  'insurers.get': directory.insurerGet,
  'plans.list': providers.plansList,
  'specialties.list': directory.specialtiesList,
  'specialties.get': directory.specialtyGet,
  'visit_reasons.list': directory.reasonsList,
  'visit_reasons.get': directory.reasonGet,
  'locations.list': directory.locationsList,
  'locations.get': directory.locationGet,
  'household.get': household.get,
  'care_team.get': household.careTeam,
  'insurance.cards': patients.cards,
  'account.get': account.get,
  'appointments.list': appointments.list,
  'appointments.get': appointments.get,
  'appointments.export_ics': ics.exportIcs,
  'fees.list': fees.list,
  'reviews.list': reviews.list,
  'reviews.mine': reviews.mine,
  'notices.list': notices.list,
  'notices.outbound': notices.outbound,
  'holds.get': holds.get
};
const WRITES = {
  'slots.hold': holds.hold,
  'slots.release': holds.release,
  'appointments.book': booking.book,
  'appointments.reschedule': visits.reschedule,
  'appointments.cancel': visits.cancel,
  'appointments.update': visits.update,
  'intake.update': visits.intakeUpdate,
  'insurance.set': patients.insuranceSet,
  'patients.add': patients.add,
  'patients.update': patients.update,
  'patients.remove': patients.remove,
  'saved.add': household.savedAdd,
  'saved.remove': household.savedRemove,
  'reviews.submit': reviews.submit,
  'reviews.update': reviews.update,
  'notices.mark_read': notices.markRead,
  'account.update': account.update,
  'preferences.update': account.preferencesUpdate,
  'session.sign_up': account.signUp,
  'session.sign_in': account.signIn,
  'session.sign_out': account.signOut,
  'session.request_password_reset': account.requestReset,
  'session.reset_password': account.resetPassword
};

function handleTool(ctx, data, name, args) {
  const action = typeof name === 'string' && name.startsWith(APP + '.') ? name.slice(APP.length + 1) : null;
  // request_id and expected_version belong to Core; business handlers never see them.
  const {request_id: _request, expected_version: _version, ...input} = args || {};
  if (action && Object.hasOwn(READS, action)) return {data, result: READS[action](ctx, data, input)};
  if (action && Object.hasOwn(WRITES, action)) return {data, result: WRITES[action](ctx, data, input)};
  fail('unknown_tool', 'Unknown business operation.');
}

module.exports = {handleTool, READS, WRITES};
