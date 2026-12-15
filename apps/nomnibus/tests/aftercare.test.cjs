'use strict';
// W6: the late delivery (evt-7104), a wrong_item report asking credit, support's decision (evt-7107) and the credit paying Friday's
// personal charge; the report, rating and decision controls; the stored actor of each write.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const example = id => EVENT_EXAMPLES.find(e => e.event_id === id);
const LINE = 'ln-2026-12-02-1';
const report = (request, extra = {}) => ({id:'ord-2026-12-02', line_ids:[LINE], kind:'wrong_item', request, ...extra});

test('W6: evt-7104 delivers late; a 13:05 wrong_item report asking credit is credited $14.75 by evt-7107 and pays Friday\'s $2.25', () => {
  const f = fixture();
  f.event(example('evt-7104'));
  const order = f.call('nomnibus.orders.get', {id:'ord-2026-12-02'}).order;
  assert.deepEqual([order.status, order.late, order.total_cents], ['delivered', true, 1475]);
  f.advance(T('2026-12-02', '13:05'));
  refused(f, 'remake_too_late', () => f.call('nomnibus.orders.report', report('remake')));
  const out = f.call('nomnibus.orders.report', report('credit', {note:'Got a different noodle dish.', request_id:'req-report'}));
  assert.deepEqual([out.id, out.report.status, out.report.by, out.report.dishes], ['rpt-0013', 'submitted', 'you', ['Lemongrass chicken vermicelli']]);
  assert.deepEqual(f.data.reports.at(-1).by, {actor:'agent', id:'req-report'});
  refused(f, 'already_reported', () => f.call('nomnibus.orders.report', report('refund')));
  f.event(example('evt-7107'));
  const decided = f.call('nomnibus.reports.list').reports[0];
  assert.deepEqual([decided.report_id, decided.status, decided.amount_cents, decided.decision_note], ['rpt-0013', 'credited', 1475, 'Wrong dish delivered.']);
  const notice = f.call('nomnibus.notices.list', {kind:'report_decided'}).notices[0];
  assert.deepEqual([notice.notice_id, notice.title, notice.deep_link], ['ntc-0613', 'Your report was decided: credited $14.75',
    {app_id:'nomnibus', route_id:'orders', object_id:'ord-2026-12-02'}]);
  assert.equal(f.call('nomnibus.account.get').account.credit_cents, 1475);
  f.call('nomnibus.days.confirm', {id:'day-2026-12-04'});
  f.advance(T('2026-12-03', '15:00'));
  const fri = f.call('nomnibus.orders.get', {id:'ord-2026-12-04'}).order;
  assert.deepEqual([fri.subsidy_cents, fri.personal_cents, fri.credit_cents, fri.card_cents, fri.charge], [1325, 225, 225, 0, null]);
  assert.equal(f.call('nomnibus.account.get').account.credit_cents, 1250);
});

test('W6 controls: after Thursday 17:00 reports are report_window_closed; 6 stars is invalid_rating; a rating and its replacement keep their actors', () => {
  const f = fixture();
  f.event(example('evt-7104'));
  f.advance(T('2026-12-03', '17:00'));
  refused(f, 'report_window_closed', () => f.call('nomnibus.orders.report', report('credit')));
  refused(f, 'invalid_rating', () => f.call('nomnibus.ratings.set', {id:LINE, stars:6}));
  refused(f, 'rating_window_closed', () => f.call('nomnibus.ratings.set', {id:'ln-2026-11-17-1', stars:3}));
  const out = f.call('nomnibus.ratings.set', {id:LINE, stars:4, request_id:'req-rate'});
  assert.deepEqual([out.id, out.rating.stars, out.rating.by], ['rtg-0188', 4, 'you']);
  f.event({event_id:'evt-t-rate', at:T('2026-12-03', '18:00'), operation:'nomnibus.employee.acted', payload:{action:'set', args:{id:LINE, stars:2}}});
  assert.deepEqual(f.data.ratings.at(-1), {rating_id:'rtg-0188', line_id:LINE, stars:2, rated_at:T('2026-12-03', '18:00'), by:{actor:'employee', id:'evt-t-rate'},
    previous:[{stars:4, rated_at:T('2026-12-03', '17:00'), by:{actor:'agent', id:'req-rate'}}]});
});

test('report.decided controls: above the reported lines\' total is amount_too_high; an unknown report is not_pending', () => {
  const f = fixture();
  f.event(example('evt-7104'));
  f.advance(T('2026-12-02', '13:05'));
  f.call('nomnibus.orders.report', report('credit'));
  const decide = (id, payload) => () => f.event({...example('evt-7107'), event_id:id, payload:{...example('evt-7107').payload, ...payload}});
  refused(f, 'amount_too_high', decide('evt-t-high', {credit_cents:1476}));
  refused(f, 'not_pending', decide('evt-t-unknown', {report_id:'rpt-0099'}));
});
