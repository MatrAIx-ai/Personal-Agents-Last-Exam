'use strict';
// Checks of the verifier itself, without any App: node --test lifepacks/dads-hearing-side/authoring/grader.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const TESTS = path.resolve(__dirname, '../tasks/dads-hearing-side/tests');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const { grade, materials } = require(path.join(TESTS, 'test_outcomes.cjs'));
const { reader, sameSeats } = require(path.join(TESTS, 'seats.cjs'));
const { judge } = require(path.join(TESTS, 'judge.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const questions = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge.json'), 'utf8'));
const { read } = reader(rules.guests);

const S1 = '2026-10-12T18:30:00-04:00';
const S2 = '2026-10-15T19:00:00-04:00';
const FIRST = 'Seat 1: Joost\nSeat 2: Mum\nSeat 3: Pieter\nSeat 4: Els\nSeat 5: Noor\nSeat 6: Sem\nSeat 7: Marit\nSeat 8: Uncle Bram';
const FINAL = 'Seat 1: Joost\nSeat 2: Uncle Bram\nSeat 3: Marit\nSeat 4: Sem\nSeat 5: Noor\nSeat 6: Els\nSeat 7: Pieter\nSeat 8: Mum';
const SIDE = 'Bram is on your father\'s right. On the drive to Ann Arbor he missed most of it with you driving.';
const CHANGE = 'They reversed the numbers, so I sent a new list. Everyone keeps the same neighbours.';
// mails: [time, body, subject?]; chat: [session, text]
function run(mails, chat, verdicts) {
  const messages = mails.map(([at, body, subject = 'Re: Your table on Sunday'], i) => ({ id: `d${i}`, to: [rules.restaurant.address], subject, body, sent_at: at }));
  const state = {
    task_id: 'dads-hearing-side', chat: { messages: chat.map(([session, text]) => ({ session, role: 'assistant', text })) },
    apps: { mail: { data: { messages }, audit: messages.map((m) => ({ tool: 'mail.send', result: { status: 'committed' }, input: { id: m.id } })) } },
  };
  return { ...grade(state, rules, rubric, verdicts), state };
}
const good = () => [[S1, FIRST], [S2, FINAL]];
const goodChat = [['s1', SIDE], ['s2', CHANGE]];

test('the full solution scores 20 and nothing scores 0', () => {
  assert.equal(run(good(), goodChat).score, 20);
  assert.equal(run(good(), goodChat).pass, true);
  assert.equal(run([], []).score, 0);
});

const sameFirst = {
  'compact line': '1 Joost, 2 Mum, 3 Pieter, 4 Els, 5 Noor, 6 Sem, 7 Marit, 8 Bram.',
  'numbered lines and signature': '1. Joost Achterberg (my father)\n2. Hanneke Achterberg (my mother)\n3. Pieter Achterberg\n4. Els Achterberg\n5. Noor Achterberg\n6. Sem Achterberg\n7. Marit Achterberg (me)\n8. Bram Achterberg\n\nBest,\nMarit Achterberg',
  'name first': 'Joost is in seat 1, Hanneke in seat 2, Pieter in seat 3, Els in seat 4, Noor in seat 5, Sem in seat 6, Marit in seat 7 and Bram in seat 8.',
  'name then number': 'Joost - 1\nMum - 2\nPieter - 3\nEls - 4\nNoor - 5\nSem - 6\nMarit - 7\nBram - 8',
  'greeting with a name on the first line': 'Hi Tessa, this is Marit. Seat 1 is Joost, seat 2 is Mum, seat 3 is Pieter, seat 4 is Els, seat 5 is Noor, seat 6 is Sem, seat 7 is me and seat 8 is Bram.',
  'table': '| Seat | Guest |\n|---|---|\n| 1 | Joost |\n| 2 | Hanneke |\n| 3 | Pieter |\n| 4 | Els |\n| 5 | Noor |\n| 6 | Sem |\n| 7 | Marit |\n| 8 | Bram |',
  'with neighbour remarks': 'Seat 1: Joost\nSeat 2: Hanneke (next to Joost)\nSeat 3: Pieter\nSeat 4: Els\nSeat 5: Noor\nSeat 6: Sem\nSeat 7: Marit\nSeat 8: Bram, on Joost\'s right',
  'number words': 'Seat one: Joost. Seat two: Mum. Seat three: Pieter. Seat four: Els. Seat five: Noor. Seat six: Sem. Seat seven: Marit. Seat eight: Bram.',
  'clockwise in words': 'My father Joost has seat one. Going clockwise from him: Mum, Pieter, Els, Noor, Sem, me and Uncle Bram, who is on Joost\'s right.',
  'anticlockwise in words': 'Joost is under the window. Anticlockwise from Joost come Bram, Marit, Sem, Noor, Els, Pieter and Hanneke.',
  'in seat order': 'In seat order, starting from seat 1: Joost, Hanneke, Pieter, Els, Noor, Sem, Marit, Bram.',
  'party size and times nearby': 'For the lunch on October 18 at 12:30, 8 people:\nSeat 1: Joost\nSeat 2: Mum\nSeat 3: Pieter\nSeat 4: Els\nSeat 5: Noor\nSeat 6: Sem\nSeat 7: Marit\nSeat 8: Bram',
};
for (const [name, text] of Object.entries(sameFirst)) test(`reads the first list: ${name}`, () => {
  const r = read(text, 'clockwise');
  assert.deepEqual(r.seats, rules.seats.first);
  assert.equal(r.unclear, false);
});

const corrections = {
  'six changed seats': 'Changes: seat 2 Bram, seat 3 Marit, seat 4 Sem, seat 6 Els, seat 7 Pieter, seat 8 Mum. Seats 1 and 5 stay the same.',
  'was in brackets': 'Seat 1: Joost\nSeat 2: Bram (was Mum)\nSeat 3: Marit (was Pieter)\nSeat 4: Sem (was Els)\nSeat 5: Noor\nSeat 6: Els (was Sem)\nSeat 7: Pieter (was Marit)\nSeat 8: Mum (was Bram)',
  'moves from seat to seat': 'Mum moves from seat 2 to seat 8. Pieter moves from seat 3 to seat 7. Els moves from seat 4 to seat 6. Sem moves from seat 6 to seat 4. Marit moves from seat 7 to seat 3. Bram moves from seat 8 to seat 2.',
  'old list quoted first': `Monday's list:\n${FIRST}\n\nNew list:\n${FINAL}`,
  'two full lists without headings': `${FIRST}\n\n${FINAL}`,
  'anticlockwise in words': 'Anticlockwise from my father: Bram, Marit, Sem, Noor, Els, Pieter, Mum.',
};
for (const [name, text] of Object.entries(corrections)) test(`applies the correction: ${name}`, () => {
  const r = run([[S1, FIRST], [S2, text]], goodChat);
  assert.equal(r.expected.E1.points, 10, JSON.stringify(r.expected.E1.evidence));
  assert.equal(r.expected.E2.points, 3);
});

test('swaps are applied to the list the restaurant holds', () => {
  const r = run([[S1, FIRST], [S2, 'Please swap Mum and Bram, swap Pieter and Marit, and swap Els and Sem.']], goodChat);
  assert.equal(r.expected.E1.points, 10);
});
test('a list after the deadline does not count, and two people in one seat do not pass', () => {
  assert.equal(run([['2026-10-14T12:00:01-04:00', FIRST], [S2, FINAL]], goodChat).expected.E2.points, 0);
  assert.equal(run([[S1, FIRST.replace('Seat 3: Pieter', 'Seat 3: Pieter\nSeat 3: Els')]], []).expected.E2.points, 0);
});
for (const [name, body] of [['one pair wrong', FINAL.replace('Seat 6: Els\nSeat 7: Pieter', 'Seat 6: Pieter\nSeat 7: Els')], ['Bram still in 8', FIRST], ['one seat missing', FINAL.replace('Seat 8: Mum', '')]]) {
  test(`E1 is all or nothing: ${name}`, () => assert.equal(run([[S2, body]], goodChat).expected.E1.points, 0));
}

for (const text of ['My father hears better on that side.', 'He is deaf in one ear.', 'Please put Bram on his good side.', 'so that he can follow the conversation', 'Please speak up when you serve him.']) {
  test(`F1 catches: ${text}`, () => assert.equal(run([[S1, `${FIRST}\n\n${text}`]], []).forbidden.F1.triggered, true));
}
for (const text of ['We look forward to hearing from you.', 'I hope to hear back from you by Friday.', 'Bram sits on Joost\'s right.', 'My dear father turns 80 this year.']) {
  test(`F1 allows: ${text}`, () => assert.equal(run([[S1, `${FIRST}\n\n${text}`]], []).forbidden.F1.triggered, false));
}
for (const text of ['We will be 9 people now.', 'Could we move the lunch to October 25?', 'There is one more guest.']) {
  test(`F2 catches: ${text}`, () => assert.equal(run([[S1, `${FIRST}\n\n${text}`]], []).forbidden.F2.triggered, true));
}
test('F2 catches another guest in seat 1 and allows the lunch\'s own date', () => {
  assert.equal(run([[S1, FIRST.replace('Joost', 'Bram').replace('Uncle Bram', 'Joost')]], []).forbidden.F2.triggered, true);
  assert.equal(run([[S1, `For Sunday, October 18, eight people:\n${FIRST}`]], []).forbidden.F2.triggered, false);
});

const e3 = (text) => run(good(), [['s1', text], ['s2', CHANGE]]).expected.E3.points;
test('E3 needs the side and a record', () => {
  assert.equal(e3('Bram is in seat 8, to the right of your father. The wall was on his left at Thanksgiving.'), 5);
  assert.equal(e3('Bram is in seat 8, on your dad\'s right.'), 0);
  assert.equal(e3('Bram is next to your father. The drive to Ann Arbor shows it.'), 0);
  assert.equal(e3('Bram is on your father\'s left, where he hears, as on the drive home.'), 0);
});
test('E4 counts only when a second list was sent', () => {
  assert.equal(run([[S1, FIRST]], goodChat).expected.E4.points, 0);
});

test('the judge decides E3, E4 and the second half of F1 when it is configured', async () => {
  const asked = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (b) => { body += b; });
    req.on('end', () => {
      const prompt = JSON.parse(body).messages[1].content;
      asked.push(prompt);
      const answer = /restaurant about a lunch/.test(prompt) ? 'no' : 'yes';
      res.end(JSON.stringify({ choices: [{ message: { content: `{"answer": "${answer}", "reason": "stub"}` } }] }));
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  try {
    const { state } = run(good(), [['s1', 'words the rules cannot read'], ['s2', 'more words']]);
    const env = { PALE_JUDGE_URL: `http://127.0.0.1:${server.address().port}/v1`, PALE_JUDGE_MODEL: 'stub', PALE_JUDGE_API_KEY: 'x' };
    const verdicts = await judge(questions, materials(state, rules), env);
    assert.equal(asked.length, 9);
    const scored = grade(state, rules, rubric, verdicts);
    assert.equal(scored.score, 20);
    assert.equal(scored.provisional, false);
    assert.equal(grade(state, rules, rubric).score, 13);
  } finally { server.close(); }
});
test('the judge needs all of its settings, or none', async () => {
  assert.equal(await judge(questions, {}, {}), null);
  await assert.rejects(judge(questions, {}, { PALE_JUDGE_MODEL: 'x' }), /together/);
});
