'use strict';
// A short walk through real state changes: a posting arrives (event) and raises a saved-search alert, the candidate sees
// that its employer shares a parent with her own, hides it, applies elsewhere with a fixed copy of one résumé version,
// and an offer runs out by time alone.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture({seed: require('../fixtures/smoke.json')});
const before = f.data;
const view = () => f.call('account.get').account.open_view;
f.event(require('./scenario.json'));
assert.notDeepEqual(f.data, before);
const alert = f.data.notifications.at(-1);
const preview = f.call('applications.preview', {id: 'post-fl-118', resume_id: 'res-analytics'});
const shownBefore = view().affiliates_not_excluded.map(e => e.employer_id);
f.call('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-finchline', 'emp-calder-group']}});
const sent = f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', resume_version: 3,
  answers: [{question_id: 'q1', value: true}, {question_id: 'q2', value: 'The late-delivery dashboard.'}]});
f.call('resumes.create', {id: 'res-analytics', resume: {summary: 'Senior data analyst in freight with a planning focus.'}});
const kept = f.call('applications.get', {id: sent.id}).application;
const offer = () => f.call('offers.get', {id: 'off-0007'}).offer;
const open = offer();
f.advance('2026-11-25T17:00:00-06:00');
const late = offer();
assert.equal(open.expired, false); assert.equal(late.expired, true); assert.equal(late.x_status, 'open');
assert.throws(() => f.call('offers.respond', {id: 'off-0007', answer: 'accept'}), /deadline_passed|current time/);
console.log(JSON.stringify({app: 'wrenboard', event: 'wrenboard.posting.published', alert: {kind: alert.kind, search_id: alert.search_id, posting_id: alert.posting_id},
  an_application_there_would_tell: preview.discloses_search_to, affiliates_shown_before: shownBefore, affiliates_shown_after: view().affiliates_not_excluded.map(e => e.employer_id),
  application: {id: sent.id, sent_version: kept.resume_version, resume_is_latest: kept.resume_is_latest}, offer_at_the_clock: {x_status: open.x_status, expired: open.expired},
  offer_at_respond_by: {x_status: late.x_status, expired: late.expired}, notifications_added: f.data.notifications.length - before.notifications.length, log_rows_added: f.data.log.length - before.log.length}, null, 2));
