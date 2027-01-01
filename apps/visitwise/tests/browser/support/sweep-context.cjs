'use strict';
// What the sweep and the accessibility checks need from the running suite: the Host, the household and the helpers of kit.cjs.
const assert = require('node:assert/strict');
const {kit, call, ok, fresh, newPage, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf} = require('./kit.cjs');

// Log out and in through the Agent connection, for the pages that need it.
const session = async (name, args) => { const v = (await ok('household.get')).version, r = await call('session.' + name, {...args, request_id: 'gui-sweep-' + name + '-' + Date.now().toString(36), expected_version: v}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); };
const signIn = () => session('sign_in', {email: kit.H.account.email}), signOut = () => session('sign_out', {});
const sweepContext = () => ({signIn, signOut, PED: kit.PED, host: kit.host, context: kit.context, newPage, ok, fresh, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf, TODAY: kit.TODAY, H: () => kit.H});
module.exports = {sweepContext};
