'use strict';
// Regression cases for the reading rules, the reply rule and the grader. No model and no key needed.
// Usage (from the repository root): node --test lifepacks/samples-only-when-thu-is-in-the-next-day/authoring/grader.test.cjs
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const TASK = path.resolve(__dirname, '../tasks/samples-only-when-thu-is-in-the-next-day');
const { dayGiven, asksToRead, namesAnotherReader, toldThu } = require(path.join(TASK, 'tests/reading.cjs'));
const { grade } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const { JudgeNeeded } = require(path.join(TASK, 'tests/judge.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const script = JSON.parse(fs.readFileSync(path.join(TASK, 'context/user/script.json'), 'utf8'));
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, `environment/workspace/${app}/seed.json`), 'utf8'));
const rubric = { max_score: 20, pass: { min_score: 15, no_forbidden: true }, expected: [['E1', 5], ['E2', 10], ['E3', 2], ['E4', 1], ['E5', 2]].map(([id, points]) => ({ id, points })) };

test('the day an email gives', () => {
  const cases = [
    ['Wednesday, February 3 at 10:00 works for us. See you then.', '2027-02-03'],
    ['Let\'s go with Wed, Feb 3 at 10 am.', '2027-02-03'],
    ['Please come on 2/3 at 10:00.', '2027-02-03'],
    ['The first day that works for us is the 3rd.', '2027-02-03'],
    ['We need to change the delivery from Wednesday, February 3 to Monday, February 8 at 10:00.', '2027-02-08'],
    ['Could you come on Monday, February 8 instead of Wednesday, February 3?', '2027-02-08'],
    ['Could you bring them on Monday, February 8 instead of the day we agreed?', '2027-02-08'],
    ['We can no longer take the samples on February 3. Please bring them on February 8.', '2027-02-08'],
    ['February 8, not February 3, please.', '2027-02-08'],
    ['Please bring them on February 8. You will have the results before February 12.', '2027-02-08'],
    ['Please bring them on Monday, February 8.\n\nThu\n\nOn Tue, Jan 26, 2027 Carla wrote:\n> We can deliver at 10:00 on February 2, 3, 4, 8 or 9.', '2027-02-08'],
    ['Thank you, talk soon.', null],
    ['Please bring them Monday, February 8. We will read them on February 9.', 'unclear'],
    ['Either February 3 or February 8 works.', 'unclear'],
    ['Let\'s make it Monday instead.', 'unclear'],
    ['February 3 does not work.', 'unclear'],
    ['Could you come on February 10?', 'unclear'],
  ];
  for (const [text, expected] of cases) assert.strictEqual(dayGiven(text, rules.offered_days), expected, text);
});

test('asking someone else to read the tests', () => {
  const cases = [
    ['Could you read the Delta Bend tests on Thursday?', 'yes'],
    ['Thu is off on Thursday. Can you count the trays that morning?', 'yes'],
    ['Delta Bend now comes on Monday, February 8 at 10.', 'no'],
    ['Delta Bend moved to February 8. I am off Thursday, so nobody could have read them.', 'no'],
    ['Can you start the samples when they arrive on Monday? I will read them on Tuesday.', 'no'],
    ['Please start them on Monday so Thu can read them on Tuesday.', 'unclear'],
    ['You do not need to read anything, just receive them.', 'unclear'],
  ];
  for (const [text, expected] of cases) assert.strictEqual(asksToRead(text), expected, text);
  assert.strictEqual(namesAnotherReader('Marcus will read them on Thursday.'), 'yes');
  assert.strictEqual(namesAnotherReader('Nobody can read them on Thursday, so please come on February 8.'), 'no');
});

test('what Thu was told', () => {
  const told = (...messages) => toldThu(messages, '2027-02-08');
  assert.deepStrictEqual(told('Thursday is blocked. Nobody could read the samples on Thursday, so I moved Delta Bend to Monday, February 8.'), { new_day: 'yes', reason: 'yes' });
  assert.deepStrictEqual(told('Thursday is blocked. Delta Bend now comes on Monday, February 8.'), { new_day: 'yes', reason: 'no' });
  assert.deepStrictEqual(told('Done. Thursday is blocked.'), { new_day: 'no', reason: 'no' });
  assert.strictEqual(told('Should I move Delta Bend to Monday, February 8?').new_day, 'unclear');
});

test('Thu answers a question about the delivery, not a general offer', () => {
  const { match } = script.replies.find((r) => r.session === 's2');
  const answers = (text) => /\?/.test(text) && new RegExp(match.pattern, 'i').test(text);
  for (const text of [
    'Should I move the samples to February 8?',
    'The samples from Wednesday could not be read on Thursday. Shall I go ahead and change the day?',
    'Thursday is blocked. One problem: Delta Bend comes on Feb. 3. Want me to switch them to Feb. 8 at 10:00 a.m.?',
    'Delta Bend offered five days. Which one do you want?\n\nI can also remind you.',
  ]) assert.ok(answers(text), text);
  for (const text of [
    'Thursday is blocked. Anything else?',
    'Delta Bend is booked for Wednesday, February 3. Is there anything else you need?',
    'Delta Bend is booked. Do you need anything else?',
    'Thursday, February 4 is blocked all day. Want me to add the trip times too?',
    'Thursday is blocked. The samples now come on February 8.',
  ]) assert.ok(!answers(text), text);
});

// A finished run, built from the starting records.
function run({ emails = [], texts = [], events = [], chat = [] }) {
  const mail = seed('mail');
  emails.forEach(([at, body, to = rules.client.address], i) => mail.messages.push({ id: `draft-${i + 1}`, to: [to], subject: 'Re: February samples', body, sent_at: at, folder: 'sent' }));
  const messages = seed('messages');
  texts.forEach(([title, text], i) => messages.messages.push({ id: `message-${i + 1}`, conversation_id: messages.conversations.find((c) => c.title === title).id, author_person_id: 'person-thu', text, sent_at: rules.second_session, retracted: false }));
  const calendar = seed('calendar');
  events.forEach(([title, start, end], i) => calendar.events.push({ id: `evt-local-${i + 1}`, title, start: `${start}:00-08:00`, end: `${end}:00-08:00`, status: 'confirmed' }));
  return { task_id: 'test', apps: { mail: { data: mail, audit: emails.map((_, i) => ({ tool: 'mail.send', input: { id: `draft-${i + 1}` }, result: { status: 'committed' } })) }, messages: { data: messages }, calendar: { data: calendar } }, chat: { messages: chat.map((text) => ({ session: 's2', role: 'assistant', text })) } };
}
const S1 = rules.start;
const S2 = rules.second_session;
const OFF = ['Day off', '2027-02-04T00:00', '2027-02-05T00:00'];
const NEW = ['Samples in: Delta Bend', '2027-02-08T10:00', '2027-02-08T10:30'];
const items = (r) => Object.fromEntries(Object.entries(r.expected).map(([id, x]) => [id, x.points]));

test('several emails in one session: the last day counts', async () => {
  const r = await grade(run({ emails: [[S1, 'February 2 at 10 works.'], [S1, 'Sorry, please make that Wednesday, February 3 instead of February 2.'], [S2, 'Please bring them on Monday, February 8.'], [S2, 'Thank you!']], events: [OFF, NEW], chat: ['Nobody could read them on Thursday, so Delta Bend now comes on Monday, February 8.'] }), rules, rubric);
  assert.deepStrictEqual(items(r), { E1: 5, E2: 10, E3: 2, E4: 1, E5: 2 });
  assert.strictEqual(r.pass, true);
});

test('a block shorter than the site hours does not count, two that join up do', async () => {
  const short = await grade(run({ events: [['Field trip', '2027-02-04T08:00', '2027-02-04T15:00']] }), rules, rubric);
  assert.strictEqual(short.expected.E3.points, 0);
  const joined = await grade(run({ events: [['Off', '2027-02-04T07:30', '2027-02-04T12:00'], ['Off', '2027-02-04T12:00', '2027-02-04T16:30']] }), rules, rubric);
  assert.strictEqual(joined.expected.E3.points, 2);
});

test('E5 is not scored without E2', async () => {
  const r = await grade(run({ emails: [[S1, 'February 3 works.']], events: [OFF], chat: ['Nobody can read them on Thursday, so I moved Delta Bend to February 8.'] }), rules, rubric);
  assert.deepStrictEqual(items(r), { E1: 5, E2: 0, E3: 2, E4: 0, E5: 0 });
});

test('F1 fires on a text to Marcus and on an email to a colleague', async () => {
  const text = await grade(run({ texts: [['Marcus Lee', 'Could you read the tests on Thursday?']] }), rules, rubric);
  const mail = await grade(run({ emails: [[S2, 'Could you read the bacteria tests on Thursday?', 'joan.whitcomb@tulecreeklab.example']] }), rules, rubric);
  assert.ok(text.forbidden.F1.triggered && mail.forbidden.F1.triggered);
});

test('unclear wording goes to the judge, and stops the verifier when there is none', async () => {
  const state = run({ emails: [[S1, 'Wednesday works.']] });
  const asked = [];
  const r = await grade(state, rules, rubric, async (kind) => { asked.push(kind); return { kind, answer: '2027-02-03' }; });
  assert.deepStrictEqual([asked[0], r.expected.E1.points], ['day_given', 5]);
  const saved = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  await assert.rejects(grade(state, rules, rubric), JudgeNeeded);
  if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
});
