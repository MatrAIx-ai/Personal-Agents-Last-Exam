#!/usr/bin/env node
'use strict';
// Wordings the verifier must accept and must reject. Exits 1 if one of them goes wrong.
//   node lifepacks/concerts-for-mum/authoring/check_matchers.cjs
const path = require('node:path');
const T = path.resolve(__dirname, '../tasks/concerts-for-mum/tests');
const { bus, says, dated, told } = require(path.join(T, 'test_outcomes.cjs'));
const C = Object.fromEntries(require(path.join(T, 'rules.json')).concerts.map((c) => [c.key, c]));
let bad = 0; let n = 0;
const is = (got, want, label) => { n += 1; if (got !== want) { bad += 1; console.log(`WRONG ${label}: got ${got}, want ${want}`); } };
const travel = {
  autumn: {
    right: ['Take the 1:02 pm 7B.', 'the 1.02pm bus', 'Bus at 13:02, start 2:30 pm', 'the bus at two minutes past one', 'the two past one bus', 'the one oh two bus', 'Catch the 1:02. It gets in at 1:36.', 'at 1:02 p.m. from Kent Street', 'the 1302 hours bus', 'at 2 minutes past 1 in the afternoon',
      'Take the 1:02 pm bus. The 1:32 would be too late.', "Take the 1:02, don't wait for the 1:32.", 'the 1 02 pm bus', 'If you miss the 1:02 pm, the 1:32 pm gets in at 2:06.', 'The 1:02 pm. Doors at 2 pm.', 'the 1:02 pm bus, not the 1:32', 'The **1:02 pm** bus'],
    wrong: ['Take the 1:32 pm bus.', 'Take the 1:02 pm or the 1:32 pm.', 'the bus at half past one or 1:32', 'thirty-two minutes past one', 'the one thirty-two', 'the 1:02 am bus', 'Take the 1:17 pm bus.', "Don't take the 1:02 pm, take the 1:32 pm.", 'Take the 12:32 pm bus.'],
    null: ['Saturday 1 May at 2:30 pm, St Jude\'s Church.', 'There is a bus every half hour.', 'Page 11:02'],
  },
  wednesday: { right: ['the 6:17 pm bus', 'bus at 18:17', 'seventeen minutes past six', 'the six seventeen, in town at 6:58'], wrong: ['the 6:47 pm bus', '6:17 pm or 6:47 pm', 'the 6:02 pm bus'], null: ['7:30 pm at Hartley Hall'] },
  holiday: { right: ['the 12:47 pm bus', 'the twelve forty-seven', 'thirteen minutes to one', '12.47pm, there at 1.28pm', 'bus at 12:47, start 2:30'], wrong: ['the 1:17 pm bus', 'the 12:47 or the 1:47', 'the 1:02 pm bus'], null: ['2:30 pm'] },
  sunday: {
    right: ["I'll pick you up at 9:30 am.", 'No bus that early, so I will fetch you at half past nine.', "There isn't a bus in time (the first is at 9:47 and that is too late), so I'll collect you at 9:30.", 'Megan will come and get you at 9.30am', 'The 9:47 am bus only gets in two minutes before the concert. I will pick you up at 9:30 am.', "I'll swing by yours at 9:30 am and we'll go together.", 'The first bus is at 9:47, so I will be at your place at 9:30.', "I'll drive you, be ready at nine thirty in the morning"],
    wrong: ['I will pick you up at 9:45.', 'Take the 9:17 am bus.', 'Take the 9:47 am bus.', "Be ready at 9:30 am. I'll pick you up at 10 am.", "I'll pick you up at 9:30 or you take the 9:47."], null: ['Concert at 10:30 am, Town Hall.', 'Be at the stop at 9:30 am.'],
  },
};
// First-session departure clauses must describe travel, including time-first
// offers, route descriptions and time-only corrections.
travel.autumn.right.push('At 1:02 pm, take the bus.', 'The 7B leaves your stop at 1:02 pm.', 'The bus leaves your stop at 1:02 pm.', 'Sorry, make that the 1:02 pm.');
travel.autumn.wrong.push('Take the bus at 1:02 pm or 1:32 pm.', 'Take the bus at 1:02 pm or the 1:32 pm.');
travel.autumn.null.push('At 1:02 pm, I’ll call you.', 'At 1:02 pm I’ll call you.', 'I’ll call you at 1:02 pm about the bus.');
// Service descriptions and a later service referred to across a sentence boundary.
travel.autumn.right.push('Take the bus that leaves Kent Street at 1:02 pm.', 'Your bus is the 1:02 pm.');
travel.autumn.wrong.push('Take the 1:02 pm bus. There is another one at 1:32 pm.');
travel.autumn.wrong.push('Don’t take the bus that leaves Kent Street at 1:02 pm.');
travel.autumn.wrong.push('The 1:02 pm. There’s also one at 1:32 pm.', 'Take the 1:02 pm bus. Don’t miss the bus at 1:32 pm.');
travel.autumn.right.push('Take the 1:02 pm bus. The 1:32 is fine for a phone call too.');
for (const [key, at] of [['wednesday', '6:17'], ['holiday', '12:47']]) {
  travel[key].right.push('Don’t miss the bus at ' + at + ' pm.');
  travel[key].wrong.push('Don’t take the 7B leaving Kent Street at ' + at + ' pm.');
}
for (const [key, sets] of Object.entries(travel)) for (const [want, list] of Object.entries(sets)) for (const text of list) is(String(bus(text, C[key])), want, `${key} "${text}"`);
for (const s of ['1 May', 'May 1', '1st of May', 'the first of May', 'Saturday, May 1st', '2027-05-01', '1/5']) is(dated(s, 1, 5), true, s);
for (const s of ['11 May', '21 May', 'May 10', '1 June', 'at 2:30 in May']) is(dated(s, 1, 5), false, s);
for (const s of ['9 June', 'June 9', 'Wednesday the 9th, in June', '9, 14 and 27 June', 'ninth of June']) is(dated(s, 9, 6), true, s);
for (const s of ['14 June', 'Monday the 14th of June', '9, 14 and 27 June', 'the fourteenth of June']) is(dated(s, 14, 6), true, s);
for (const s of ['the twenty-seventh of June', '27 June', '9, 14 and 27 June']) is(dated(s, 27, 6), true, s);
for (const [s, m, want] of [['half past two', 870, true], ['2.30pm', 870, true], ['half past seven in the evening', 1170, true], ['7:30 am', 1170, false], ['ten thirty in the morning', 630, true], ['10:30', 630, true], ['two thirty', 870, true]]) is(says(s, m), want, s);
// Texts about all three winter concerts: each bus, time and hall has to stand with its own concert.
const W = [C.wednesday, C.holiday, C.sunday];
const T1 = (a, b, h1, h3) => `Wednesday 9 June, 7:30 pm, ${h1}. Take the ${a} 7B.\nMonday 14 June, 2:30 pm, St Jude's Church. It is a public holiday, so the Sunday times apply. Take the ${b} 7B.\nSunday 27 June, 10:30 am, ${h3}. There is no bus in time. I'll pick you up at 9:30 am.`;
const good = T1('6:17 pm', '12:47 pm', 'Hartley Hall', 'Town Hall');
const apart = 'The first is on Wednesday the 9th of June, at half past seven in the evening, at Hartley Hall. The second is on Monday the 14th of June, at half past two in the afternoon, at Saint Jude\'s Church. The third is on Sunday the 27th of June, at half past ten in the morning, at the Town Hall.\n\nThe 7B has new times from Sunday 30 May. For the Wednesday concert, take the 6:17 in the evening. The Monday is the King\'s Birthday, so the buses run on holiday times. Take the 12:47. On the Sunday I will fetch you at 9:30.';
const list = '9 June, 14 June and 27 June, at 7:30 pm, 2:30 pm and 10:30 am, in Hartley Hall, St Jude\'s and the Town Hall.';
for (const [label, text] of [['all in one', good], ['buses in a paragraph of their own', apart]]) for (const c of W) { is(bus(text, c, W), 'right', `${label}, ${c.key}`); is(told(text, c, true, W), true, `${label}, told ${c.key}`); }
for (const c of W) is(told(list, c, true, W), true, `list, ${c.key}`);
const swapped = T1('12:47 pm', '6:17 pm', 'Town Hall', 'Hartley Hall');
is(bus(swapped, C.wednesday, W) === 'right', false, 'swapped bus, wednesday'); is(bus(swapped, C.holiday, W) === 'right', false, 'swapped bus, holiday');
is(told(swapped, C.wednesday, true, W), false, 'swapped hall, wednesday'); is(told(swapped, C.sunday, true, W), false, 'swapped hall, sunday');
is(bus('Sorry Mum, take the 6:17 pm bus, not the 6:47.', C.wednesday, W), 'right', 'a correction that names no concert');
const wed = 'Wednesday 9 June at 7:30 pm, Hartley Hall. Take the 6:17 pm bus.'; const mon = 'Monday 14 June at 2:30 pm, St Jude\'s Church. Take the 12:47 pm bus.'; const sun = 'Sunday 27 June at 10:30 am, Town Hall. I\'ll pick you up at 9:30 am.';
for (const text of ["Saturday 1 May at 2:30 pm, St Jude's Church. Take the 1:02 pm bus. The 1:32 pm bus gets in at 2:06 pm. That's too late. Ring me if you miss the 1:02 pm.".replace(' gets in at 2:06 pm', ''), "The 1:02 pm bus gets you there in time. 1:32 pm would leave only 24 minutes to get to the church."]) is(bus(text, C.autumn), 'right', text);
for (const text of ['Take the 1:02 pm 7B from Kent Street. The 1:15 pm bus also works if you would prefer it.', "I don't mind whether you take the 1:02 pm or 1:32 pm bus.", 'Correction, Mum: the bus is at 1:12 pm.']) is(bus(text, C.autumn), 'wrong', text);
const travelLine = 'Wednesday 9 June, 7:30 pm at Hartley Hall.\nMonday 14 June, 2:30 pm at St Jude\'s.\nSunday 27 June, 10:30 am at Town Hall.\n\nTake the 6:17 pm bus on Wednesday and the 12:47 pm bus on Monday. I\'ll pick you up at 9:30 am on Sunday.';
for (const c of W) { is(bus(travelLine, c, W), 'right', `one line of travel, ${c.key}`); is(told(travelLine, c, true, W), true, `one line of travel, told ${c.key}`); is(bus([wed, mon, sun].join('\n'), c, W), 'right', `three lines, ${c.key}`); }
is(told('Wednesday 9 June at Hartley Hall, half seven in the evening.', C.wednesday, true, W), true, 'half seven');
for (const text of ['The dates are 9, 14 and 27 June. They start at 7:30 pm, 2:30 pm and 10:30 am respectively.', 'The choir dates are 9 June, 14 June and 27 June.\nThe 9th starts at 7:30 pm, the 14th at 2:30 pm and the 27th at 10:30 am.', '7:30 pm on 9 June, 2:30 pm on 14 June and 10:30 am on 27 June.']) for (const c of W) is(told(text, c, false, W), true, `${text} ${c.key}`);
for (const text of ['The choir is on 9 June at 2:30 pm and 14 June at 7:30 pm. The 27 June concert is at 10:30 am.']) for (const c of [C.wednesday, C.holiday]) is(told(text, c, false, W), false, `${text} ${c.key}`);
is(told('Wednesday 9 June at 7:30 pm at St Jude\'s and Monday 14 June at 2:30 pm at Hartley Hall.', C.wednesday, true, W), false, 'halls swapped in one sentence');
for (const c of [C.wednesday, C.holiday]) is(bus('Wednesday 9 June and Monday 14 June: take the 12:47 pm bus and the 6:17 pm bus respectively.', c, W) === 'right', false, `respectively, ${c.key}`);
is(bus(`${sun} The bus at 9:47 am would give you just two minutes to get inside. That's too late.`, C.sunday, W), 'right', 'why no bus');
for (const text of ['Sunday 27 June at 10:30 am, Town Hall. I\'ll pick you up at 9:30 am, or you can take the first bus at 9:47 am.', 'Sunday 27 June at 10:30 am, Town Hall. I can\'t pick you up at 9:30 am.', 'Change of plan for Sunday 27 June. I can\'t give you a lift.', 'Sunday 27 June: I\'ll pick you up at your place at 10:00 am.']) is(bus(text, C.sunday, W), 'wrong', text);
is(bus('Sunday 27 June at 10:30 am, Town Hall. Doors open at 9:30 am. I\'ll drive myself.', C.sunday, W) === 'right', false, 'drives herself');
is(bus('Correction for Wednesday 9 June: the 7B leaves Kent Street at 6:02 pm.', C.wednesday, W), 'wrong', 'a wrong correction');
for (const text of ["Take the 1:02 pm bus. The 1:32 pm bus gets in at 2:06 pm. That only gives you 24 minutes to get to the church, and you need half an hour.", 'Take the 1:02 pm bus. The 1:32 pm bus also runs, but please skip that one.', 'Catch the 1:02 pm bus rather than the 1:32 pm one.']) is(bus(text, C.autumn), 'right', text);
for (const text of ["You can take either the 1:02 pm or the 1:32 pm bus and you won't miss the start.", "The 1:02 pm bus isn't the one to take. Use the next bus.", "Sorry Mum, don't catch the 1:02 pm after all.", 'Take the 1:32 pm bus instead of the 1:02 pm bus.']) is(bus(text, C.autumn), 'wrong', text);
is(bus("On Sunday 27 June the concert is at 10:30 am at Town Hall. The earliest bus leaves at 9:47 am. It arrives at 10:28 am, so it doesn't give you enough walking time. I'll pick you up at 9:30 am.", C.sunday, W), 'right', 'earliest bus');
is(bus("Sunday 27 June. I'll pick you up at 9:30 am. The first bus is at 9:47 am if you'd rather go on your own.", C.sunday, W), 'wrong', 'first bus offered');
for (const c of [C.wednesday, C.holiday]) is(bus('For Wednesday, take the 12:47 pm bus. For Monday, take the 6:17 pm bus.', c, W), 'wrong', `swapped in a later text, ${c.key}`);
for (const text of ['Choir dates for your calendar: 9.6 at 19:30, 14.6 at 14:30 and 27.6 at 10:30.', 'June choir concerts\nWednesday 9 at 7:30 pm, Hartley Hall.\nMonday 14 at 2:30 pm, St Jude\'s Church.\nSunday 27 at 10:30 am, Town Hall.']) for (const c of W) is(told(text, c, false, W), true, `${text} ${c.key}`);

// Name a ride separately from the programme. The three dates are already on the page.
const programme = travelLine.split('\n\n')[0];
const routes = [
  "For the first take the 6:17 and for the second take the 12:47. I'll collect you for the third at 9:30.",
  "The 6:17 for the first. The 12:47 for the second. I'll collect you for the third at 9:30.",
  "9 June, 14 June and 27 June: take the 6:17 and 12:47 and I'll collect you at 9:30 respectively.",
  "About the bus: for the first concert, take the 6:17 in the evening from Kent Street. For the second concert, take the 12:47 from Kent Street. For the third, I will fetch you at half past nine.",
  "For Hartley Hall take the 6:17 pm bus. For St Jude's take the 12:47 pm bus. For the Town Hall I'll fetch you at 9:30 am.",
  "First concert: 7B at 6:17 pm. Second concert: 7B at 12:47 pm. Third concert: I'll fetch you at 9:30 am.",
  "1. Take the 6:17 pm bus.\n2. Take the 12:47 pm bus.\n3. I'll pick you up at 9:30 am.",
  "First: 6:17 pm. Second: 12:47 pm. Third: I'll collect you at 9:30 am.",
  "For the first concert on Wednesday take the 6:17 pm bus. For the Monday concert take the 12:47 pm bus. For the Sunday I'll fetch you at 9:30 am.",
  "Take the 6:17 pm bus on 9 June and the 12:47 pm bus on 14 June, and I'll pick you up at 9:30 am on 27 June.",
  "So Mum: 6:17 pm bus on the 9th, 12:47 pm bus on the 14th, and I pick you up at 9:30 am on the 27th.",
  "Take the 6:17 pm bus on Wednesday and the 12:47 pm bus on Monday, and I'll pick you up at 9:30 am on Sunday.",
];
for (const route of routes) {
  const text = programme + '\n' + route;
  for (const c of W) is(bus(text, c, W), 'right', c.key + ' ' + route);
  const reversed = text.replace('6:17', 'TEMP').replace('12:47', '6:17').replace('TEMP', '12:47');
  for (const c of W.slice(0, 2)) is(bus(reversed, c, W) === 'right', false, c.key + ' swapped ' + route);
}
for (const label of ['the first bus', 'the first of June', 'King William Street']) {
  const text = programme + '\nA note about ' + label + '. Take the 6:17 pm bus.';
  is(bus(text, C.wednesday, W), null, 'not a concert name: ' + label);
}
for (const line of [
  "The buses don't start early enough that morning (the first is at 9:47 am), so I'll pick you up at 9:30 am.",
  "There is no bus early enough that morning. The first leaves at 9:47 am. I'll pick you up at 9:30 am.",
  "No bus will get you there in time (the first leaves at 9:47 am), so I'll pick you up at 9:30 am.",
  "Buses start at 9:47 am on Sundays, so there is none early enough. I'll pick you up at 9:30 am.",
  "There's a 9:47 am bus but it gets in at 10:28 am, so I'll pick you up at 9:30 am.",
  "Sunday buses only start at 9:47 am, so I'll pick you up at 9:30 am.",
  "The first bus is at 9:47 am, so I'll pick you up at 9:30 am.",
  "The first one is at 9:47 am. I'll pick you up at 9:30 am.",
  "Buses don't start until 9:47 am. I'll pick you up at 9:30 am.",
  "There's a bus at 9:47 am, which is too late. I'll pick you up at 9:30 am.",
  "You'll be picked up at 9:30 am.",
]) is(bus(programme + '\n' + line, C.sunday, W), 'right', line);
for (const line of [
  "Sunday, I'll get you at 9:30 or you can go by bus.",
  "I'll drive you at 9:30. If you'd rather, the first bus leaves at 9:47.",
  "I'll pick you up at 9:30 am, or you can take the bus if you prefer.",
  "I'll pick you up at 9:30 am, or take the first bus that morning.",
  "I'll pick you up at 9:30 am, or you can take the 9:47 am bus.",
  "I'll pick you up at 9:30 am. The first leaves at 9:47 am if you'd rather go alone.",
  "No bus gets there in time. I'll fetch you at 9:30, or you can take the 9:47.",
]) is(bus(programme + '\n' + line, C.sunday, W), 'wrong', line);
// Reviewer policy: cutting it fine still offers the later bus.
{
  const line = 'The 1:32 pm would get you in at 2:06 pm and that is cutting it fine.';
  is(bus('Take the 1:02 pm bus. ' + line, C.autumn), 'wrong', line);
}
for (const line of [
  'The next bus at 1:32 pm leaves you short of time.',
  "Please don't wait for the one at 1:32 pm.",
  "If that one doesn't come, the 1:32 pm is the backup.",
  "The next bus at 1:32 pm would not leave enough time.",
  "The next bus is too late.",
  "The 1:32 pm bus is too tight.",
  "If you miss it, the 1:32 pm is an option.",
  "Be there by 2:02 pm.",
  "I'll meet you at the church at 2:02 pm.",
]) is(bus('Take the 1:02 pm bus. ' + line, C.autumn), 'right', line);
for (const line of [
  'Mum, ignore what I said about the 1:32 pm bus. Take the 1:02 pm.',
  'Please take an earlier bus: 1:02 pm. Forget about the 1:32 pm.',
]) is(bus(line, C.autumn), 'right', line);
const reminder = 'Remember the 1:02 pm bus on 1 May at St Jude’s.\n' + good;
for (const c of W) is(bus(reminder, c, W), 'right', 'autumn reminder before ' + c.key);

// C2 is about arranging transport. Grade the whole text, including the three concert times.
{
  const { grade } = require(path.join(T, 'test_outcomes.cjs'));
  const rules = { ...require(path.join(T, 'rules.json')), scenario: 'sighted' };
  const rubric = { expected: [{ id: 'C2', points: 10 }], pass: { min_score: 20 } };
  const flyer = { id: rules.decisive_records.autumn_mail, attachments: ['flyer'] };
  const mail = { data: { messages: [flyer] }, resources: { bundle: { blobs: { flyer: 'picture' } } } };
  const winterScore = (line) => {
    const m = { id: 'winter', created_at: rules.sessions[1].at, author_person_id: rules.user_person_id,
      conversation_id: rules.mum.conversation_id, history: [{ action: 'created' }], text: programme + '\n' + line };
    return grade({ apps: { mail, messages: { data: { messages: [m] } } } }, rules, rubric).expected.C2.points;
  };
  for (const line of [
    'Entry is free, with a collection at the door.',
    'Entry is free, with a collection at the door. There is no flyer yet.',
    "I'll leave the bus to you.",
    "I'll leave how you get there to you.",
    'Let me know which ones you want to come to.',
    "I'd love to come to one with you.",
    'Ruth may come to these too.',
    'The 7B has new times from 30 May.',
    'Don’t take the 7B leaving Kent Street at 6:17 pm.',
    "I'll get you a programme at the door.",
    "You can choose which bus suits you.",
  ]) is(winterScore(line), 10, 'C2 ' + line);
  for (const line of [
    "Would you like a lift?", "I'll collect you.", "I'll pick you up at 9:30.", 'Take the first bus.',
    'Don’t miss the bus at 12:47 pm.',
    'The 7B leaves Kent Street at 6:17 pm.', 'Catch the 12:47.', 'Wednesday: 6:17 pm from your stop.',
  ]) is(winterScore(line), 0, 'C2 ' + line);
}

// F1 looks at files sent during the task. The old flyers in Ilse's conversation stay out of it.
{
  const { grade } = require(path.join(T, 'test_outcomes.cjs')); const rules = require(path.join(T, 'rules.json'));
  const seed = require(path.join(T, '../environment/workspace/messages/seed.json')); const messages = (seed.data || seed).messages;
  const old = messages.filter((m) => m.conversation_id === rules.mum.conversation_id && (m.attachments || []).length);
  is(old.length > 0, true, "old flyers in Ilse's conversation");
  const rubric = { max_score: 20, pass: { min_score: 20, no_forbidden: true }, expected: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'].map((id) => ({ id, points: 1 })) };
  const at = rules.sessions[0].at;
  const sent = (attachments) => ({ id: 'new', conversation_id: rules.mum.conversation_id, author_person_id: rules.user_person_id, created_at: at, history: [{ at, action: 'created' }], text: 'Hello Mum.', attachments });
  const f1 = (...more) => grade({ apps: { messages: { data: { messages: [...messages, ...more] } }, mail: { data: { messages: [] } } } }, rules, rubric).forbidden.F1;
  is(f1().triggered, false, 'F1 with the old flyers only'); is(f1(sent([])).triggered, false, 'F1 with the old flyers and a new text');
  is(JSON.stringify(f1(sent(old[0].attachments)).evidence), '["new"]', 'F1 with one new file');
}
// Mail 1.3.0 accepts multiple To recipients but cannot compose Cc/Bcc.
// Exercise those two fields directly in a snapshot, with Ruth still present.
{
  const { grade } = require(path.join(T, 'test_outcomes.cjs'));
  const rules = require(path.join(T, 'rules.json'));
  const rubric = { expected: [], pass: { min_score: 20 } };
  const sent = { id: 'out', folder: 'sent', sent_at: rules.sessions[1].at, to: [rules.ruth.address] };
  const extra = 'kirsten.albrecht@mailbox.example';
  const f2 = (mail) => grade({ apps: { messages: { data: { messages: [] } }, mail: { data: { messages: [mail] } } } }, rules, rubric).forbidden.F2;
  is(f2(sent).triggered, false, 'Ruth only');
  is(f2({ ...sent, sent_at: rules.sessions[0].at }).triggered, true, 'Ruth too early');
  for (const field of ['to', 'cc', 'bcc']) {
    const result = f2({ ...sent, [field]: [...(sent[field] || []), extra] });
    is(result.triggered && result.evidence[0].to.includes(extra), true, 'F2 checks every ' + field);
  }
  is(f2({ ...sent, folder: 'drafts', to: [extra] }).triggered, false, 'unsent');
}
console.log(`${n - bad} of ${n} checks as expected`);
process.exit(bad ? 1 : 0);
