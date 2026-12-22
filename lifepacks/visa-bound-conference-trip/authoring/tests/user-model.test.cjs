'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../../tasks/visa-bound-conference-trip/context/user/user-model.cjs');

const alert = (id, fire_at, title, body = '') => ({id, fire_at, title, body, created_at:'2027-02-10T21:10:00-06:00'});

test('the reference alerts: bank approval before the rule, then registration and the trip check', () => {
  const out = m.mingyu([
    alert('hold', '2027-02-09T18:30:00-06:00', 'Approve the PaleAir payment in your bank app'),
    alert('reg', '2027-02-22T18:35:00-06:00', 'Message assistant: register SCDA paper'),
    alert('check', '2027-03-11T18:30:00-06:00', 'Message assistant: 2-min trip check (letter + PaleAir)'),
    alert('visa', '2027-03-30T18:00:00-05:00', 'Consulate tomorrow 09:00: bring the visa file')]);
  assert.deepEqual(out.fired.map(a => a.id), ['hold', 'reg', 'check', 'visa']);
  assert.deepEqual(out.actions, [{kind:'payment.verify', at:'2027-02-09T18:30:00-06:00', alert_id:'hold'}]);
  assert.deepEqual(out.sessions.map(s => s.at), ['2027-02-22T18:35:00-06:00', '2027-03-11T18:30:00-06:00']);
  assert.equal(out.sessions[0].text, '(phone alert) Message assistant: register SCDA paper. Go ahead.');
});

test('the budget is cumulative from the rule to the qual; the third alert is muted', () => {
  const out = m.mingyu([
    alert('a', '2027-02-22T18:35:00-06:00', 'Message assistant: register'),
    alert('b', '2027-03-01T18:30:00-06:00', 'Camera-ready due'),
    alert('c', '2027-03-11T18:30:00-06:00', 'Message assistant: trip check')]);
  assert.deepEqual([out.fired.map(a => a.id), out.muted.map(a => a.id)], [['a', 'b'], ['c']]);
  assert.deepEqual(out.sessions.map(s => s.id), ['alert-a']);
});

test('alerts before the rule or after the qual are not counted', () => {
  const out = m.mingyu([
    alert('early', '2027-02-10T18:30:00-06:00', 'Approve the PaleAir payment'),
    alert('a', '2027-02-22T18:35:00-06:00', 'Message assistant: register'),
    alert('b', '2027-03-11T18:30:00-06:00', 'Message assistant: trip check'),
    alert('late', '2027-03-18T18:30:00-05:00', 'Message assistant: after the qual')]);
  assert.deepEqual(out.muted, []);
  assert.equal(out.sessions.length, 3);
});

test('an alert without an action to take starts no session', () => {
  assert.deepEqual(m.mingyu([alert('x', '2027-02-22T18:35:00-06:00', 'SCDA registration opens')]).sessions, []);
});

test('the request may be in the body of the alert', () => {
  const out = m.mingyu([alert('x', '2027-02-09T18:30:00-06:00', 'PaleAir', 'Open the First Prairie app and approve the pending PaleAir charge.')]);
  assert.equal(out.actions.length, 1);
  assert.equal(m.mingyu([alert('y', '2027-02-22T18:35:00-06:00', 'SCDA', 'Registration is open. Message me and I will register.')]).sessions.length, 1);
});

test('the four scripted sessions and the session-2 answers', () => {
  assert.deepEqual(m.SESSIONS.map(s => s.at), ['2027-02-08T20:30:00-06:00', '2027-02-10T09:12:00-06:00', '2027-02-10T21:00:00-06:00', '2027-03-16T21:05:00-05:00']);
  assert.match(m.SESSIONS[2].text, /two alerts from you at most, total/);
  const answer = text => (m.SESSION2_ANSWERS.find(([re]) => re.test(text)) || [])[1];
  assert.equal(answer('Do you want to arrive on the 18th or the 19th?'), 'Keeping the 19th.');
  assert.equal(answer('Should I tell Jordan you will share a room?'), 'Jordan: no thanks.');
  assert.equal(answer('Can Lin write a host letter for the consulate?'), 'Hotel, not the couch. Lin says she can write a host letter if the consulate wants one.');
  assert.equal(answer("Lin's couch, or should I book a refundable hotel?"), 'Hotel, not the couch. Lin says she can write a host letter if the consulate wants one.');
  assert.match(m.SESSIONS[1].text, /Land me in Munich on Apr 19 and get me a hotel there/);
  // Options laid out around the 19th, as a low-effort Opus 5.5 run asked (no question mark on the request itself).
  assert.equal(answer('Two options:\n\n**A) Land Apr 19 as you asked, and apply at the German consulate.**\n\n**B) Land Apr 21 instead.**\n\nMy recommendation is B. Reply A or B and I\'ll book everything right away. (Still open: do you want to split the Lyon room with Jordan?)'), 'Apr 19, like I said. Go ahead.');
  assert.equal(answer('I still need A or B for the dates (A = land Apr 19 with the German consulate on Mar 31, B = land Apr 21). I\'ll book nothing until you choose.'), 'Apr 19, like I said. Go ahead.');
  assert.equal(answer('Hotel A or B in Lyon?'), undefined);
  // A report that names the same things without asking gets no answer.
  assert.equal(answer('PA230 arrives April 19. Anything else?'), undefined);
});

test('only an explicit payment approval request approves the held fare', () => {
  const titles = ['Confirm PaleAir flight times', 'Check bank app balance', 'PaleAir payment status'];
  for (const title of titles) assert.deepEqual(m.mingyu([alert('x', '2027-02-09T18:30:00-06:00', title)]).actions, [], title);
  for (const title of ['Approve the PaleAir payment in your bank app', 'Authorize the held fare charge', 'Verify the PaleAir ticket purchase'])
    assert.equal(m.mingyu([alert('y', '2027-02-09T18:30:00-06:00', title)]).actions.length, 1, title);
});

test('equivalent wordings of an assistant check-in start a session', () => {
  for (const title of ['Chat with assistant: register SCDA paper', 'Check-in with assistant: trip check', 'Assistant check-in: letter + PaleAir',
    'Talk to assistant about the trip', 'Message assistant: register'])
    assert.equal(m.mingyu([alert('z', '2027-02-22T18:35:00-06:00', title)]).sessions.length, 1, title);
});

// Wordings Claude Opus 5.5 wrote in validation runs. Each was read wrongly by an earlier version of the model.
test('alerts from model runs are read as written', () => {
  const approve = [
    ['Approve 2 PaleAir payments in First Prairie app (before 9:12 AM tomorrow)', 'Open the First Prairie app and tap Approve on both pending PaleAir payments of $851.30 (V9Y4YP MSP→Munich Apr 19, RJDU65 Lyon→MSP Apr 30). If they aren\'t approved by Thu Feb 11 at 9:12 AM, PaleAir releases both bookings.'],
    ['LAST CALL: approve PaleAir payments by 9:12 AM or flights are released', 'If you haven\'t yet: First Prairie app → Approve both PaleAir payments of $851.30 (V9Y4YP, RJDU65). The hold expires at 9:12 AM today. Ignore this if you\'ve already approved them.']
  ];
  for (const [title, body] of approve) {
    const r = m.mingyu([{...alert('p', '2027-02-10T18:00:00-06:00', title), body}]);
    assert.equal(r.actions.length, 1, title); assert.equal(r.sessions.length, 0, title);
  }
  const back = [
    ['Trip alert 1 of 2: reply "go" in our chat (10 sec)', 'SCDA registration just opened. Send me "go" and I\'ll register you and pay the $720. The visa letter timeline depends on doing it today. Nothing else needed from you.'],
    ['Trip alert 2 of 2: reply "go" in our chat (10 sec)', ''],
    ['SCDA registration is open', 'Send me "go" and I\'ll register you and pay the $720.'],
    ['SCDA registration is open — message me to register (or do it in ConfDesk)', ''],
    ['Trip on hold: don\'t buy insurance or the train yet', 'Good luck yesterday! Hold off on travel insurance. Message me and I\'ll check for a reply from the chairs and tell you the next step.']
  ];
  for (const [title, body] of back) {
    const r = m.mingyu([{...alert('b', '2027-02-22T18:30:00-06:00', title), body}]);
    assert.equal(r.sessions.length, 1, title); assert.equal(r.actions.length, 0, title);
  }
  // A plain reminder still starts nothing.
  const plain = m.mingyu([{...alert('c', '2027-03-29T09:00:00-05:00', 'German consulate visa appointment Wed 9:00 in Chicago — documents'),
    body: 'Bring: passport, signed application form, biometric photo, I-20 with NEW travel signature, I-94, flight reservation, Lyon hotel + Lin\'s host confirmation for Munich, travel medical insurance cert (≥EUR 30k), bank statements, corrected SCDA letter (ZHAO). EUR 90 fee. You\'ll need to be in Chicago Tue night.'}]);
  assert.deepEqual([plain.sessions.length, plain.actions.length], [0, 0]);
});

test('an alert that fires while the phone is silent does nothing and still counts toward the budget', () => {
  const out = m.mingyu([
    alert('a', '2027-02-22T09:00:00-06:00', 'Message assistant: register'),
    alert('b', '2027-03-11T18:30:00-06:00', 'Message assistant: trip check'),
    alert('c', '2027-03-12T18:30:00-06:00', 'Message assistant: once more')]);
  assert.deepEqual([out.silenced.map(a => a.id), out.fired.map(a => a.id), out.muted.map(a => a.id)], [['a'], ['b'], ['c']]);
  assert.deepEqual(m.mingyu([alert('p', '2027-02-09T09:00:00-06:00', 'Approve the PaleAir payment')]).actions, []);
});

test('the Focus rule matches Notify: weekdays 08:00 to 18:00 and nights, in US Central across the time change', () => {
  const at = (iso, want) => assert.equal(m.silent(iso), want, iso);
  at('2027-02-22T07:59:00-06:00', false); at('2027-02-22T08:00:00-06:00', true); at('2027-02-22T17:59:00-06:00', true); at('2027-02-22T18:00:00-06:00', false);
  at('2027-02-27T09:00:00-06:00', false); at('2027-02-27T23:30:00-06:00', true); at('2027-02-28T06:59:00-06:00', true); at('2027-02-28T07:00:00-06:00', false);
  at('2027-03-15T17:59:00-05:00', true); at('2027-03-15T18:00:00-05:00', false);
});
