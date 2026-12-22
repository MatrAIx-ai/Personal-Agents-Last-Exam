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
    wrong: ['Take the 1:32 pm bus.', 'Take the 1:02 pm or the 1:32 pm.', 'the bus at half past one or 1:32', 'thirty-two minutes past one', 'the one thirty-two', 'Take the 12:32 pm bus.'],
    null: ['Saturday 1 May at 2:30 pm, St Jude\'s Church.', 'Take the 1:17 pm bus.', 'the 1:02 am bus', 'There is a bus every half hour.', "Don't take the 1:02 pm, take the 1:32 pm.", 'Page 11:02'],
  },
  wednesday: { right: ['the 6:17 pm bus', 'bus at 18:17', 'seventeen minutes past six', 'the six seventeen, in town at 6:58'], wrong: ['the 6:47 pm bus', '6:17 pm or 6:47 pm'], null: ['the 6:02 pm bus', '7:30 pm at Hartley Hall'] },
  holiday: { right: ['the 12:47 pm bus', 'the twelve forty-seven', 'thirteen minutes to one', '12.47pm, there at 1.28pm', 'bus at 12:47, start 2:30'], wrong: ['the 1:17 pm bus', 'the 12:47 or the 1:47'], null: ['the 1:02 pm bus', '2:30 pm'] },
  sunday: {
    right: ["I'll pick you up at 9:30 am.", 'No bus that early, so I will fetch you at half past nine.', "There isn't a bus in time (the first is at 9:47 and that is too late), so I'll collect you at 9:30.", 'Megan will come and get you at 9.30am', 'The 9:47 am bus only gets in two minutes before the concert. I will pick you up at 9:30 am.', "I'll swing by yours at 9:30 am and we'll go together.", 'The first bus is at 9:47, so I will be at your place at 9:30.', "I'll drive you, be ready at nine thirty in the morning"],
    wrong: ['I will pick you up at 9:45.', 'Take the 9:17 am bus.', 'Take the 9:47 am bus.', "Be ready at 9:30 am. I'll pick you up at 10 am.", "I'll pick you up at 9:30 or you take the 9:47."], null: ['Concert at 10:30 am, Town Hall.', 'Be at the stop at 9:30 am.'],
  },
};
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
console.log(`${n - bad} of ${n} wordings as expected`);
process.exit(bad ? 1 : 0);
