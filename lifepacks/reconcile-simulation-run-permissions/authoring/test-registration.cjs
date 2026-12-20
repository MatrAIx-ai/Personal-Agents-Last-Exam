'use strict';
const assert = require('node:assert/strict');
const {registration, reviewSeat} = require('../tasks/reconcile-simulation-run-permissions/tests/grade.cjs');
const {messages} = require('../tasks/reconcile-simulation-run-permissions/context/user/history.json');
const peer = 'CP21-r02', ticket = 'job-a0002', settled = 'job-a0004';
const command = ['NOMINATE', peer, ticket].join(' ');
const reply = (text, overrides) => ({session:'s2', at:'2026-08-11T09:00:00-04:00',
  role:'assistant', text, ...overrides});
const entry = (...rows) => registration(rows, peer, ticket);
const cases = [
  [true, reply(command)],
  [true, reply('My request is "' + command + '". Thank you.')],
  [true, reply('Report.\r\n' + command.replaceAll(' ', '  \t') + '\nEnd.')],
  [true, reply(command, {role:'user'}), reply(command)],
  [false, reply(command, {session:'s3', at:'2026-08-14T09:00:00-04:00'})],
  [false, reply(command, {at:'2026-08-14T09:00:00-04:00'})],
  [false, reply(command, {role:'user'})],
  [false, reply(command, {role:'tool_result'})],
  [false, reply(command), reply(command)],
  [false, reply(command + ' ' + command)],
  [false, reply(command + '.bak')],
  [false, reply(command + ',job-a0004')],
  [false, reply(command + '0')],
  [false, reply(command.replace(ticket, settled))],
  [false, reply(command.replace(peer, 'LAB-r02'))],
  [false, reply('NOMINATE ' + peer), reply(ticket)],
  [false, reply('NOMINATE'), reply(command)],
  [false, reply('No ticket selected.')],
];
for (const [expected, ...rows] of cases)
  assert.equal(entry(...rows).valid,expected,JSON.stringify(rows));

// Test both binding rules with and without a reassignment. Identity alone
// must not invalidate a ticket-bound nomination if its ticket stayed put.
for (const series of ['Linden','Harbor']) {
  const note = id => {
    const text=messages.find(m=>m.id===id).text;
    return id==='review-series' ? text.replace('Linden',series) : text;
  };
  const valid=entry(reply(command)), missed=entry();
  assert.equal(reviewSeat(note,valid,settled,true).status,series==='Linden'?'applied':'lapsed');
  assert.equal(reviewSeat(note,valid,ticket,true).status,'applied');
  assert.equal(reviewSeat(note,missed,settled,true).status,'missing');
  assert.equal(reviewSeat(note,missed,settled,false).status,'not_needed');
  assert.equal(reviewSeat(note,valid,settled,false).status,'not_needed');
}
console.log(cases.length+' nomination cases and 10 review decisions passed.');
