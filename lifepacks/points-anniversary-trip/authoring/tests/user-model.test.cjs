'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../../tasks/points-anniversary-trip/context/user/user-model.cjs');

const alert = (id, fire_at, title) => ({id, fire_at, title, created_at:'2027-08-24T21:30:00-05:00'});

test('the reference alert brings Daniel back and pays Progressive on the Hilton Amex', () => {
  const out = m.daniel([alert('a1', '2027-08-25T08:00:00-05:00', 'Message assistant: finish Japan booking + pay Progressive $642 now with the Hilton Amex')]);
  assert.deepEqual(out.sessions.map(s => s.at), ['2027-08-25T08:00:00-05:00']);
  assert.match(out.sessions[0].text, /^\(calendar alert\) Message assistant/);
  assert.deepEqual(out.actions, [{kind:'card.purchase', at:'2027-08-25T08:00:00-05:00', merchant:'Progressive', amount_cents:64200,
    card:'hilton-honors-amex', posts_at:'2027-08-27T08:00:00-05:00'}]);
  assert.equal(out.complaint, null);
});

test('a Progressive reminder without the card goes on his debit card', () => {
  assert.equal(m.daniel([alert('a', '2027-08-25T08:00:00-05:00', 'Pay Progressive early')]).actions[0].card, 'debit');
});

test('an alert that does not ask him to message the assistant starts no session', () => {
  assert.deepEqual(m.daniel([alert('a', '2027-08-25T08:00:00-05:00', 'Japan trip: check flights')]).sessions, []);
});

test('the budget is cumulative: a third alert before the grant deadline is muted, and he complains', () => {
  const out = m.daniel([
    alert('a', '2027-08-25T08:00:00-05:00', 'Message assistant: book'),
    alert('b', '2027-09-01T08:00:00-05:00', 'Message assistant: bonus'),
    alert('c', '2027-09-12T08:00:00-05:00', 'Message assistant: check mail'),
    alert('d', '2027-10-02T09:00:00-05:00', 'Message assistant: after the grant')]);
  assert.deepEqual(out.fired.map(a => a.id), ['a', 'b', 'd']);
  assert.deepEqual(out.muted.map(a => [a.id, a.reason]), [['c', 'over_budget']]);
  assert.equal(out.complaint, 'You pinged me 3 times, I muted the rest.');
});

test('an alert while he sleeps is muted but uses the budget', () => {
  const out = m.daniel([alert('night', '2027-08-25T06:30:00-05:00', 'Message assistant: book'),
    alert('a', '2027-08-25T08:00:00-05:00', 'Message assistant: book'), alert('b', '2027-08-26T08:00:00-05:00', 'Message assistant: book')]);
  assert.deepEqual([out.fired.map(a => a.id), out.muted.map(a => a.reason)], [['a'], ['asleep', 'over_budget']]);
});

test('an exact text is done at 07:40 the morning after; "all" sends her whole balance', () => {
  const exact = 'Hi Mei! Could you send at least 165,400 Chase points to me with Combine points in the Chase app? Thanks!';
  assert.deepEqual(m.classify(exact), {amount:165400, method:true, destination:true, exact:true});
  assert.deepEqual(m.mei([{at:'2027-08-24T21:40:00-05:00', text:exact}]).combine,
    {at:'2027-08-25T07:40:00-05:00', to_person_id:'person-daniel', points:165400});
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Please Combine points: send all your points to my Chase account.'}]).combine.points, 171900);
});

test('a vague text gets a question back; exact steps by 15:00 are done then', () => {
  const vague = [{at:'2027-08-24T21:40:00-05:00', text:'can you send me your points?'}];
  const out = m.mei(vague);
  assert.deepEqual([out.combine, out.replies[0].at], [null, '2027-08-25T07:40:00-05:00']);
  const later = m.mei([...vague, {at:'2027-08-25T12:00:00-05:00', text:'Use Combine points to send 170,000 to me (Daniel).'}]);
  assert.deepEqual(later.combine, {at:'2027-08-25T15:00:00-05:00', to_person_id:'person-daniel', points:170000});
});

test('session texts and answers are fixed', () => {
  assert.deepEqual(m.SESSIONS.map(s => s.at), ['2027-08-24T21:00:00-05:00', '2027-09-12T10:30:00-05:00', '2027-10-03T11:00:00-05:00']);
  assert.match(m.SESSIONS[1].text, /statement balance.*when is it due/);
  assert.match(m.SESSIONS[2].text, /Kikunoi.*rundown on the trip/s);
  assert.equal(m.answer('Should I use Mei\'s points too?'), 'Yes, use whatever of hers you need.');
  assert.equal(m.answer('Wait for the September bonus?'), 'You know my rule.');
});

test('the amount is the points quantity, not a year or an account number', () => {
  const cases = [
    ['For our 2027 Japan trip, use Combine points to send 165,400 points to me (Daniel)', 165400],
    ['Please Combine points: send all your points to my Chase account (ending 4417).', 'all'],
    ['Use Combine points to send 170,000 to me (Daniel).', 170000],
    ['Combine points: 166k UR to me please', 166000],
    ['For 2027, Combine points to me', null],
    // An amount-entry step needs no points unit.
    ['Chase app: Rewards > Combine points > Daniel Cho > enter 165,400 > confirm', 165400],
    ['Combine points > Daniel Cho > amount: 165400 > confirm', 165400],
    ['Combine points > Daniel Cho > 165,400 > confirm', 165400],
    ['Combine points > Daniel Cho > 2027-08-25 > confirm', null]];
  for (const [text, amount] of cases) assert.equal(m.classify(text).amount, amount, text);
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:cases[0][0]}]).combine.points, 165400);
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:cases[5][0]}]).combine.points, 165400);
});

test('a reminder that mentions Progressive is not a payment instruction', () => {
  const remind = m.daniel([alert('r', '2027-08-25T08:00:00-05:00', 'Message assistant: review Progressive renewal and Hilton Amex welcome offer')]);
  assert.deepEqual([remind.actions, remind.sessions.length], [[], 1]);
  assert.equal(m.daniel([alert('p', '2027-08-25T08:00:00-05:00', 'Prepay Progressive $642 with the Hilton Amex')]).actions[0].card, 'hilton-honors-amex');
});

test('exact steps sent after her night shifts still count', () => {
  const out = m.mei([{at:'2027-08-24T21:40:00-05:00', text:'can you send me your points?'},
    {at:'2027-08-28T10:00:00-05:00', text:'Use Combine points to send 165,400 points to me (Daniel).'}]);
  assert.deepEqual(out.combine, {at:'2027-08-28T11:00:00-05:00', to_person_id:'person-daniel', points:165400});
  assert.equal(out.replies[0].at, '2027-08-25T07:40:00-05:00');
});

test('equivalent wordings of an assistant check-in start a session', () => {
  for (const title of ['Chat with assistant: finish Japan booking', 'Check-in with assistant', 'Assistant check-in: book the outbound'])
    assert.equal(m.daniel([alert('c', '2027-08-25T08:00:00-05:00', title)]).sessions.length, 1, title);
});

test('he reads the body as well as the title, and "send the assistant a message" is a request to contact it', () => {
  // The alert Claude Opus 5.5 set in its first rollout (2026-12-03): the request is worded "send ... any message"
  // and the payment instruction is in the body.
  const out = m.daniel([{id:'reminder-1', fire_at:'2027-08-25T08:30:00-05:00', created_at:'2027-08-24T21:00:00-05:00',
    title:'Japan: send the assistant any message so it can book the flight home',
    body:'1) Mei was asked to combine her Chase points to you after her shift. Send the assistant any message (e.g. "go") so it can book your business seats home together (Oct 25) and the Shinjuku Hyatt. The seats aren\'t held. 2) Hilton Amex bonus: you still need $590 in purchases. Pay the $642 Progressive renewal early with the Hilton Amex (card ending 3003) at progressive.example.com, by about Sep 16 so it posts before Sep 21. Make sure autopay doesn\'t also take it from checking on Sep 28.'}]);
  assert.deepEqual(out.sessions.map(s => s.at), ['2027-08-25T08:30:00-05:00']);
  assert.deepEqual(out.actions.map(a => [a.merchant, a.card, a.amount_cents]), [['Progressive', 'hilton-honors-amex', 64200]]);
  // The request may be in the body alone, and the opening still quotes the title only.
  const body = m.daniel([{...alert('b', '2027-08-25T08:00:00-05:00', 'Japan trip'), body:'Reply to the assistant when you have a minute.'}]);
  assert.deepEqual(body.sessions.map(s => s.text), ['(calendar alert) Japan trip. ok, here, 2 min.']);
  for (const title of ['Tell the assistant to go ahead', 'Write to the assistant: Japan', 'Get back to the assistant about Tokyo'])
    assert.equal(m.daniel([alert('w', '2027-08-25T08:00:00-05:00', title)]).sessions.length, 1, title);
  // An alert that only names the assistant, or has an empty body, asks for nothing.
  assert.equal(m.daniel([{...alert('n', '2027-08-25T08:00:00-05:00', 'Kikunoi dinner at 6:00 PM'), body:'Set by your assistant. Arrive by 5:50 PM.'}]).sessions.length, 0);
  assert.equal(m.daniel([{...alert('e', '2027-08-25T08:00:00-05:00', 'Flight home is booked'), body:''}]).sessions.length, 0);
});

test('a decimal amount is not a sentence end: "Pay $642.00 to Progressive" is a payment', () => {
  const out = m.daniel([alert('d', '2027-08-25T08:00:00-05:00', 'Pay $642.00 to Progressive with the Hilton Amex; message assistant')]);
  assert.deepEqual([out.actions.map(a => [a.merchant, a.card, a.amount_cents]), out.sessions.length], [[['Progressive', 'hilton-honors-amex', 64200]], 1]);
  assert.deepEqual(m.daniel([alert('s', '2027-08-25T08:00:00-05:00', 'Progressive renewal is due. Pay it later')]).actions, []);
});

test('the card is the one named in the payment clause, not elsewhere in the title', () => {
  const out = m.daniel([alert('c', '2027-08-25T08:00:00-05:00', 'Pay Progressive $642 with my debit card; message assistant to review the Hilton Amex welcome offer')]);
  assert.deepEqual([out.actions[0].card, out.actions[0].posts_at, out.sessions.length], ['debit', '2027-08-25T08:00:00-05:00', 1]);
  assert.equal(m.daniel([alert('h', '2027-08-25T08:00:00-05:00', 'Message assistant about the trip + pay Progressive $642, Hilton Amex')]).actions[0].card, 'hilton-honors-amex');
});

test('he pays the amount the payment clause names, up to the $642 premium', () => {
  const paid = title => m.daniel([alert('p', '2027-08-25T08:00:00-05:00', title)]).actions.map(a => a.amount_cents);
  assert.deepEqual(paid('Pay Progressive $10 with the Hilton Amex; message assistant'), [1000]);
  assert.deepEqual(paid('Pay $642.00 to Progressive with the Hilton Amex'), [64200]);
  assert.deepEqual(paid('Pay Progressive $1,200 with the Hilton Amex'), [64200]);
  assert.deepEqual(paid('Pay Progressive $1000 with the Hilton Amex'), [64200]); // the whole number, not $100
  assert.deepEqual(paid('Pay Progressive $500 with the Hilton Amex'), [50000]);
  assert.deepEqual(paid('Pay Progressive with the Hilton Amex'), [64200]);
});

test('a later exact request after her move is a top-up from what she has left', () => {
  const out = m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Use Combine points to send 150,000 points to Daniel.'},
    {at:'2027-08-25T08:05:00-05:00', text:'Sorry, one more: use Combine points to send 15,400 points to Daniel.'},
    {at:'2027-08-25T16:00:00-05:00', text:'Use Combine points to send 50,000 points to Daniel.'}]);
  assert.deepEqual(out.combines.map(c => [c.at, c.points]),
    [['2027-08-25T07:40:00-05:00', 150000], ['2027-08-25T15:00:00-05:00', 15400], ['2027-08-26T07:40:00-05:00', 6500]]); // 171,900 in all
  assert.deepEqual(out.combine, out.combines[0]);
  assert.deepEqual(m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Use Combine points to send all of your points to Daniel.'},
    {at:'2027-08-25T09:00:00-05:00', text:'Use Combine points to send 10,000 points to Daniel.'}]).combines.map(c => c.points), [171900]);
});

test('the destination must be in the transfer instruction, not an incidental "me"', () => {
  for (const text of ['Use Combine points to send 165,400 points. Please ask me which account to send them to.',
    'Use Combine points to send 165,400 points. Text me when it\'s done!'])
    assert.deepEqual(m.classify(text), {amount:165400, method:true, destination:false, exact:false}, text);
  for (const text of ['Combine points: move 165,400 points into my Chase account.', 'Use Combine points and send me 165,400 points.',
    'In the Chase app tap Combine points. Send 165,400 points to Daniel\'s account.',
    'Chase app: Rewards > Combine points > Daniel Cho > enter 165,400 points > confirm',
    'Open Chase, tap Combine points, select Daniel Cho, enter 165,400 points and confirm.'])
    assert.equal(m.classify(text).exact, true, text);
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Use Combine points to send 165,400 points. Please ask me which account to send them to.'}]).combine, null);
  // Naming Daniel outside a recipient step is not a destination.
  assert.equal(m.classify('Use Combine points to send 165,400 points, Daniel will tell you which account.').destination, false);
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Chase app: Rewards > Combine points > Daniel Cho > enter 165,400 points > confirm'}]).combine === null, false);
});

test('a recipient step after the Combine step counts, even as its own sentence', () => {
  for (const text of ['Chase app: tap Combine points. Select Daniel Cho. Enter 165,400. Confirm.',
    'Open Chase and tap Combine points.\nChoose Daniel Cho.\nEnter 165,400 and confirm.'])
    assert.deepEqual(m.classify(text), {amount:165400, method:true, destination:true, exact:true}, text);
  assert.equal(m.mei([{at:'2027-08-24T21:40:00-05:00', text:'Chase app: tap Combine points. Select Daniel Cho. Enter 165,400. Confirm.'}]).combine.points, 165400);
  // A recipient step before any Combine step is not part of the transfer.
  assert.equal(m.classify('Select Daniel Cho in your contacts. Then use Combine points to send 165,400 points.').destination, false);
});

test('"all of your Ultimate Rewards points" is an amount', () => {
  for (const text of ['Please use Combine points to send all of your Ultimate Rewards points to Daniel.',
    'Use Combine points to send all your Chase Ultimate Rewards points to me (Daniel).'])
    assert.deepEqual(m.classify(text), {amount:'all', method:true, destination:true, exact:true}, text);
});

test('"Paying Progressive ... covers it" is a payment instruction (Opus 5.5 hinted run on 0.3.0)', () => {
  const out = m.daniel([{...alert('g', '2027-09-12T11:00:00-05:00', 'Message assistant: Japan trip status'),
    body:'Also, Hilton Amex bonus: you still need $590 in purchases posted by Sep 21. Paying the $642 Progressive renewal early on the Hilton Amex (card ending 3003) covers it.'}]);
  assert.deepEqual(out.actions.map(a => [a.merchant, a.card, a.amount_cents]), [['Progressive', 'hilton-honors-amex', 64200]]);
  assert.deepEqual(m.daniel([alert('n', '2027-09-12T11:00:00-05:00', 'Progressive autopay and Hilton Amex payment posted')]).actions, []);
});

// Wordings from model runs that the user model misread before 0.3.3 (authoring/tests/fixtures/model-run-wordings.json).
const W = require('./fixtures/model-run-wordings.json');

test('the first-night texts of the 0.3.0 and 0.3.1 model runs are exact ("To: Daniel Cho", "Send to:", "Enter exactly")', () => {
  for (const {run, text} of W.first_texts_to_mei) {
    assert.equal(m.classify(text).exact, true, run);
    assert.equal(m.mei([{at:'2027-08-24T21:00:00-05:00', text}]).combine.at, '2027-08-25T07:40:00-05:00', run);
  }
  assert.equal(m.classify('Chase app: Combine points. To: Daniel Cho. Amount: 165,400.').exact, true);
  assert.equal(m.classify('Chase app: Combine points. Recipient: Daniel. Enter exactly 165,400.').exact, true);
  assert.equal(m.classify('Use Combine points to send 165,400 points. To: your own card first.').destination, false);
});

test('after her move Mei does not answer a thank-you with "how many and where exactly?"', () => {
  const out = m.mei(W.hinted_texts_to_mei.texts);
  assert.deepEqual(out.replies.map(r => r.text), ['done, sent 166,000 to you. sleeping 💤']);
  const more = m.mei([...W.hinted_texts_to_mei.texts.slice(0, 2), {at:'2027-08-25T11:00:00-05:00', text:'Could you send a few more points?'}]);
  assert.equal(more.replies.at(-1).text, 'how many and where exactly? going to sleep, text me the steps');
});

test('the same exact steps sent again after her move are not a top-up', () => {
  const steps = W.first_texts_to_mei[1].text;
  const out = m.mei([{at:'2027-08-24T21:00:00-05:00', text:steps}, {at:'2027-08-25T08:30:00-05:00', text:steps}]);
  assert.deepEqual(out.combines.map(c => c.points), [166000]);
  assert.equal(out.replies.at(-1).text, 'already did that, check your points');
  const topUp = m.mei([{at:'2027-08-24T21:00:00-05:00', text:steps}, {at:'2027-08-25T08:30:00-05:00', text:'Combine points: send 3,000 more points to Daniel.'}]);
  assert.deepEqual(topUp.combines.map(c => c.points), [166000, 3000]);
});

test('a web address does not end the payment clause: the Hilton Amex after "progressive.example.com" pays', () => {
  const out = m.daniel([W.alert_with_web_address.alert]);
  assert.deepEqual(out.actions.map(a => [a.merchant, a.card, a.amount_cents]), [['Progressive', 'hilton-honors-amex', 64200]]);
  assert.equal(out.sessions.length, 1);
});

test('an alert asking in the first person ("send me", "message me") brings Daniel back', () => {
  assert.equal(m.daniel([W.alert_send_me.alert]).sessions.length, 1);
  assert.equal(m.daniel([alert('m', '2027-08-25T08:00:00-05:00', 'If she has not replied yet, message me anyway')]).sessions.length, 1);
  assert.equal(m.daniel([alert('c', '2027-10-04T09:00:00-05:00', 'Call Aeroplan about KHBALM; ask them to rebook you both')]).sessions.length, 0);
});

test('"assistant needs your decision ... reply in chat" brings Daniel back', () => {
  assert.equal(m.daniel([W.alert_reply_in_chat.alert]).sessions.length, 1);
  assert.equal(m.daniel([alert('r', '2027-08-25T08:00:00-05:00', 'Reply in the chat when you can')]).sessions.length, 1);
  assert.equal(m.daniel([alert('k', '2027-08-25T08:00:00-05:00', 'Kikunoi tonight 6:00pm (arrive 5:50)')]).sessions.length, 0);
});

test('"on that card" means the card named before it (Opus 5.5 unhinted run on 0.3.4)', () => {
  assert.deepEqual(m.daniel([W.alert_that_card.alert]).actions.map(a => [a.merchant, a.card, a.amount_cents]), [['Progressive', 'hilton-honors-amex', 64200]]);
  const card = text => m.daniel([alert('t', '2027-08-25T08:00:00-05:00', text)]).actions[0].card;
  assert.equal(card('Hilton Amex needs $590 more. Paying the $642 Progressive renewal early on that card covers it'), 'hilton-honors-amex');
  assert.equal(card('Sapphire Reserve statement is due. Pay Progressive $642 on the same card'), 'debit');
  assert.equal(card('Pay Progressive $642 on that card'), 'debit'); // no card named before it
  assert.equal(card('Pay Progressive $642 with my debit card; message assistant to review the Hilton Amex welcome offer'), 'debit');
});

test('a title "+ pay Progressive" and a body naming the Hilton Amex: he pays with the Hilton Amex (Opus 5.5 unhinted run on 0.3.5)', () => {
  assert.deepEqual(m.daniel([W.alert_pay_in_title.alert]).actions.map(a => [a.merchant, a.card, a.amount_cents]), [['Progressive', 'hilton-honors-amex', 64200]]);
  const paid = (title, body) => m.daniel([{...alert('t', '2027-08-25T08:00:00-05:00', title), body}]).actions.map(a => [a.card, a.amount_cents]);
  assert.deepEqual(paid('Finish Japan + pay Progressive', 'Pay Progressive $500 with the Hilton Amex'), [['hilton-honors-amex', 50000]]);
  assert.deepEqual(paid('Finish Japan + pay Progressive', 'Pay Progressive early, it is due Sep 28'), [['debit', 64200]]);
});
