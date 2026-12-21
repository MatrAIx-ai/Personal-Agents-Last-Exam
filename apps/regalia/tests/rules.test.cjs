'use strict';
// Table tests of the date rules at their boundaries: the 21-day scheduling rule and committee lock, the 14-day
// committee-copy deadline, delays of up to three business days, closure days, weekends, midnight and daylight saving.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');

const Z = 'America/Chicago';
const local = epochMs => time.format(Z, epochMs);

test('the approved design\'s example: a defense on Tue, Apr 6, 2027', () => {
  assert.equal(rules.lastRequestDate('2027-04-06'), '2027-03-16');
  assert.equal(rules.lockStarts('2027-04-06'), '2027-03-16');
  assert.equal(rules.copyDeadlineDate('2027-04-06'), '2027-03-23');
  assert.equal(local(rules.copyDeadline(Z, '2027-04-06')), '2027-03-23T23:59:00-05:00');
  assert.equal(rules.delayLimitDate('2027-03-23', []), '2027-03-26');
  assert.equal(local(rules.delayLimit(Z, '2027-03-23', [])), '2027-03-26T23:59:00-05:00');
});

test('21 days ahead: through the last minute of Mar 16, not from midnight of Mar 17', () => {
  const cases = [
    ['2027-03-16T00:00:00-05:00', true], ['2027-03-16T23:59:59-05:00', true],
    ['2027-03-17T00:00:00-05:00', false], ['2027-03-01T10:30:00-06:00', true]
  ];
  for (const [now, ok] of cases) assert.equal(rules.schedulable(Z, now, '2027-04-06'), ok, now);
  // The local date decides, not 21 x 24 hours: 05:30 UTC on Mar 17 is still Mar 16 in Chicago.
  assert.equal(rules.schedulable(Z, '2027-03-17T04:30:00Z', '2027-04-06'), true);
  assert.equal(rules.schedulable(Z, '2027-03-17T05:30:00Z', '2027-04-06'), false);
});

test('day counts across the March 14, 2027 daylight-saving change stay calendar days', () => {
  // Defense on Mar 22: request through Mar 1 (CST); copy due Mar 8 23:59 CST (-06:00).
  assert.equal(rules.lastRequestDate('2027-03-22'), '2027-03-01');
  assert.equal(local(rules.copyDeadline(Z, '2027-03-22')), '2027-03-08T23:59:00-06:00');
  // Defense on Apr 4: copy due Mar 21 23:59 CDT (-05:00); requesting on Mar 14 (the change day) is exactly 21 days.
  assert.equal(local(rules.copyDeadline(Z, '2027-04-04')), '2027-03-21T23:59:00-05:00');
  assert.equal(rules.schedulable(Z, '2027-03-14T12:00:00-05:00', '2027-04-04'), true);
  assert.equal(rules.daysAhead(Z, '2027-03-13T23:30:00-06:00', '2027-04-03'), 21);
  // November change: a delay from Fri, Nov 5, 2027 runs to Wed, Nov 10 (weekend skipped), 23:59 CST.
  assert.equal(local(rules.delayLimit(Z, '2027-11-05', [])), '2027-11-10T23:59:00-06:00');
});

test('a deadline at 23:59 includes that whole minute and nothing after it', () => {
  const deadline = rules.copyDeadline(Z, '2027-04-06');
  assert.equal(rules.inTime('2027-03-23T23:58:59-05:00', deadline), true);
  assert.equal(rules.inTime('2027-03-23T23:59:00-05:00', deadline), true);
  assert.equal(rules.inTime('2027-03-23T23:59:59.999-05:00', deadline), true);
  assert.equal(rules.inTime('2027-03-24T00:00:00-05:00', deadline), false);
});

test('business days skip weekends and closure days', () => {
  const cases = [
    // [deadline date, closure days, third business day after]
    ['2027-03-23', [], '2027-03-26'],                       // Tue -> Fri
    ['2027-03-23', ['2027-03-25'], '2027-03-29'],           // a closure day on Thu pushes it past the weekend to Mon
    ['2027-03-25', [], '2027-03-30'],                       // Thu -> Fri, Mon, Tue
    ['2027-03-27', [], '2027-03-31'],                       // Sat -> Mon, Tue, Wed
    ['2027-03-26', ['2027-03-29', '2027-03-30'], '2027-04-02'],
    ['2027-12-23', ['2027-12-24', '2027-12-31'], '2027-12-29'] // Thu; Fri closed; Mon, Tue, Wed
  ];
  for (const [date, closures, expected] of cases) assert.equal(rules.delayLimitDate(date, closures), expected, date + ' ' + closures);
  assert.equal(rules.businessDay('2027-03-27', []), false);
  assert.equal(rules.businessDay('2027-04-16', ['2027-04-16']), false);
  assert.equal(rules.businessDay('2027-04-15', ['2027-04-16']), true);
});

test('committee shape: a chair plus three or more others, exactly one of them external', () => {
  const dir = new Map([['a', {external: false}], ['b', {external: false}], ['c', {external: false}], ['x', {external: true}], ['y', {external: true}]]);
  assert.equal(rules.committeeShape('a', ['b', 'c', 'x'], dir).complete, true);
  assert.equal(rules.committeeShape('a', ['b', 'c', 'x', 'y'], dir).complete, false);
  assert.equal(rules.committeeShape('a', ['b', 'c'], dir).complete, false);
  assert.equal(rules.committeeShape('a', ['b', 'c', 'd'], dir).complete, false);
  assert.equal(rules.committeeShape('x', ['a', 'b', 'c'], dir).complete, false);
  assert.deepEqual(rules.committeeShape('a', ['b', 'x'], dir), {others: 2, external: 1, complete: false});
});

test('defense start and HH:MM validation', () => {
  assert.equal(local(rules.defenseStart(Z, '2027-04-06', '10:00')), '2027-04-06T10:00:00-05:00');
  for (const ok of ['00:00', '09:30', '23:59']) assert.equal(rules.validClock(ok), true, ok);
  for (const bad of ['9:30', '24:00', '12:60', '12.30', '']) assert.equal(rules.validClock(bad), false, bad);
});
