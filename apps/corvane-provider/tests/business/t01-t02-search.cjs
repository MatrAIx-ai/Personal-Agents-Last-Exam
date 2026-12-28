'use strict';
// T01-T02 [W1]: finding the patient with members.search, on the page-state seed.
const test = require('node:test');
const assert = require('node:assert/strict');
const {pages} = require('../harness.cjs');

/** The business part of a successful read. */
function ok(result) {
  assert.equal(result.status, 'ok', JSON.stringify(result));
  const {status, app_id, version, ...rest} = result;
  return rest;
}
const DANIEL = {member_id: 'm-0410', last_name: 'Peña', first_name: 'Daniel', date_of_birth: '1984-03-12'};
const SOFIA = {member_id: 'm-0412', last_name: 'Peña', first_name: 'Sofía', date_of_birth: '2014-05-09', relationship: 'child', subscriber: DANIEL};

test('T01 search by member ID or by name with the date of birth; a wrong date of birth finds nobody', () => {
  const run = pages('scenario');
  const search = args => run.call('members.search', args);
  assert.deepEqual(ok(search({member_id: 'm-0412', date_of_birth: '2014-05-09'})), {match: 'exact', members: [SOFIA]});
  for (const [last, first] of [['Peña', 'Sofía'], ['PENA', 'sof'], ['peña', 'SOFI'], [' Pena ', 'Sof']]) {
    assert.deepEqual(ok(search({last_name: last, first_name: first, date_of_birth: '2014-05-09'})), {match: 'exact', members: [SOFIA]},
      'case and accents are ignored: ' + last + ' ' + first);
  }
  assert.deepEqual(ok(search({last_name: 'Whitfield', first_name: 'Owen', date_of_birth: '1967-10-03'})), {match: 'none', members: []},
    'the plan registers Owain');
  assert.equal(ok(search({last_name: 'Whitfield', first_name: 'Owa', date_of_birth: '1967-10-03'})).members[0].first_name, 'Owain');
  assert.deepEqual(ok(search({member_id: 'm-0412', date_of_birth: '2014-05-10'})), {match: 'none', members: []});
  assert.deepEqual(ok(search({last_name: 'Peña', first_name: 'Sof', date_of_birth: '2014-05-10'})), {match: 'none', members: []});
  assert.deepEqual(ok(search({member_id: 'm-9999', date_of_birth: '2014-05-09'})), {match: 'none', members: []});
  assert.equal(search({member_id: 'm-0412', date_of_birth: '2014-5-9'}).status, 'invalid_input');
  assert.match(search({date_of_birth: '2014-05-09'}).message, /member ID, or a last name and a first name/);
  assert.match(search({member_id: 'm-0412', last_name: 'Peña', date_of_birth: '2014-05-09'}).message, /not both/);
  assert.match(search({member_id: ' ', date_of_birth: '2014-05-09'}).message, /blank/);
  assert.match(search({last_name: 'Peña', first_name: 'So', date_of_birth: '2014-05-09'}).message, /first 3 letters/);
  assert.match(search({last_name: 'Peña', first_name: 'Só ', date_of_birth: '2014-05-09'}).message, /first 3 letters/);
  assert.match(search({first_name: 'Sofía', date_of_birth: '2014-05-09'}).message, /last name/);
});

test('T02 a subscriber\'s ID with a dependent\'s date of birth lists the family; two members with one name and date of birth are both listed', () => {
  const run = pages('scenario');
  const family = ok(run.call('members.search', {member_id: 'm-0410', date_of_birth: '2014-05-09'}));
  assert.equal(family.match, 'family');
  assert.deepEqual(family.members.map(m => [m.member_id, m.relationship]), [['m-0410', 'subscriber'], ['m-0411', 'spouse'],
    ['m-0412', 'child'], ['m-0413', 'child'], ['m-0414', 'child'], ['m-0415', 'child']], 'subscriber first, then oldest first, then ID');
  assert.deepEqual(family.members[2], SOFIA, 'the child has her own ID');
  assert.ok(family.members.every(m => m.subscriber.member_id === 'm-0410'));
  const whitfield = ok(run.call('members.search', {member_id: 'm-0521', date_of_birth: '1969-02-14'}));
  assert.deepEqual(whitfield.members.map(m => m.member_id), ['m-0520', 'm-0521'],
    'a dependent\'s ID with the subscriber\'s date of birth; the older spouse still comes after the subscriber');
  const twins = ok(run.call('members.search', {last_name: 'Pena', first_name: 'mat', date_of_birth: '2019-11-02'}));
  assert.equal(twins.match, 'multiple');
  assert.deepEqual(twins.members.map(m => [m.member_id, m.first_name]), [['m-0413', 'Mateo'], ['m-0414', 'Matías']]);
  assert.equal(ok(run.call('members.search', {last_name: 'Peña', first_name: 'Mati', date_of_birth: '2019-11-02'})).match, 'exact');
});
