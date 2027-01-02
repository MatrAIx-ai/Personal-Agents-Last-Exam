#!/usr/bin/env node
'use strict';
// Cross the different ways of describing the programme with the same journeys.
// Exercise grade(), including message boundaries, the other recipient and all gates.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../scripts/lifepack/yaml.cjs');
const tests = path.resolve(__dirname, '../tasks/concerts-for-mum/tests');
const rules = require(path.join(tests, 'rules.json'));
const rubric = yaml.parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
const days = ['Wednesday', 'Monday', 'Sunday'];
const dates = ['9 June', '14 June', '27 June'];
const starts = ['7:30 pm', '2:30 pm', '10:30 am'];
const venues = ['Hartley Hall', "St Jude's Church", 'Town Hall'];
const order = ['first', 'second', 'third'];
const programmes = {
  first: (i) => order[i] + ': ' + dates[i] + ', ' + starts[i] + ', ' + venues[i],
  sentence: (i) => 'The ' + order[i] + ' is on ' + days[i] + ' ' + dates[i] + ' at ' + starts[i] + ' at ' + venues[i],
  numbered: (i) => (i + 1) + '. ' + dates[i] + ', ' + starts[i] + ', ' + venues[i],
  weekday: (i) => days[i] + ' ' + dates[i] + ', ' + starts[i] + ' at ' + venues[i],
  date: (i) => dates[i] + ' at ' + starts[i] + ' in ' + venues[i],
  venue: (i) => venues[i] + ' on ' + dates[i] + ' at ' + starts[i],
};
const labels = {
  ordinal: order.map((w) => 'For the ' + w),
  one: order.map((w) => 'For the ' + w + ' one'),
  short: ['First one', 'Second one', 'Third one'],
  concert: order.map((w) => 'For the ' + w + ' concert'),
  last: ['For the Wednesday concert', 'For the Monday concert', 'For the last one'],
  standalone: ['For Wednesday', 'For Monday', ''],
  weekday: days, date: dates, venue: venues,
};
const pickups = [
  "I'll pick you up at 9:30 am.",
  'The first Sunday bus gets in too late, so I will come and fetch you myself, at half past nine.',
  'The Sunday buses start too late for this one, so I will come and fetch you at half past nine.',
];
const layouts = {
  inline: (programme, travel) => [programme.map((p, i) => p + ' ' + travel[i]).join('\n')],
  paragraph: (programme, travel) => [programme.join('\n') + '\n\nAbout the bus: ' + travel.join(' ')],
  separate: (programme, travel) => [programme.join('\n'), ...travel],
};
// Autumn, Wednesday and holiday departures. Specify exactly which items lose their points.
const options = {
  correct: ['1:02 pm', '6:17 pm', '12:47 pm', []],
  fallback: ['1:02 pm', '6:17 pm', '12:47 pm', []],
  warning: ['1:02 pm', '6:17 pm', '12:47 pm', []],
  swapped: ['1:02 pm', '12:47 pm', '6:17 pm', ['E3', 'E4']],
  old: ['1:02 pm', '6:02 pm', '1:02 pm', ['E3', 'E4']],
  weekday: ['1:02 pm', '6:17 pm', '1:17 pm', ['E4']],
  later: ['1:32 pm', '6:47 pm', '1:47 pm', ['E1', 'E3', 'E4']],
  choice: ['1:02 or 1:32', '6:17 or the 6:47', '12:47 or the 1:47', ['E1', 'E3', 'E4']],
  sundayBus: ['1:02 pm', '6:17 pm', '12:47 pm', ['E5']],
};
function* originalCases() {
  for (const [style, line] of Object.entries(programmes)) {
    const programme = days.map((_, i) => line(i) + '.');
    for (const [layout, messages] of Object.entries(layouts))
      for (const [label, names] of Object.entries(labels))
        for (const separator of [' ', ', ', ': '])
          for (const [pickup, lift] of pickups.entries())
            for (const [variant, [sat, wed, mon, missing]] of Object.entries(options)) {
              const service = (time, later) => time + ' bus' +
                (variant === 'fallback' ? ', or the ' + later + ' only if you miss it.' : '.');
              let autumn = "Saturday 1 May at 2:30 pm at St Jude's. Take the " + service(sat, '1:32 pm');
              const trip = (time, later) => (label === 'weekday' ? '' : 'take the ') + service(time, later);
              const travel = [trip(wed, '6:47 pm'), trip(mon, '1:47 pm'), lift];
              if (variant === 'choice') {
                autumn += " That gives you just enough time to walk to St Jude's.";
                travel[0] += " It's not far to walk to Hartley Hall.";
              }
              if (variant === 'warning') {
                autumn += " Don't wait for the next one at 1:32 pm.";
                travel[0] += ' The 6:47 pm leaves only two minutes to spare.';
                travel[1] += ' There is no 1:17 pm bus on the holiday.';
              }
              if (variant === 'sundayBus') travel[2] += ' Or you can take the 9:47 am bus.';
              for (let i = 0; i < 3; i++) {
                if (names[i]) travel[i] = names[i] + separator + travel[i];
                else if (pickup === 0) travel[i] = 'The third is too early for the bus, so ' + travel[i];
              }
              const winter = messages(programme, travel);
              const id = [style, layout, label, separator.trim() || 'space', pickup, variant].join('/');
              const expected = rubric.expected.map((e) => missing.includes(e.id) ? 0 : e.points);
              yield { id, autumn, winter, expected };
            }
  }
}

// The service on Monday follows Sunday's timetable. Describe it separately
// from how the two journeys are named. Expected losses still come from options.
const timetable = [
  '', 'It is a public holiday, so the buses run as on a Sunday.',
  'It is a public holiday, so there is a Sunday service.',
  'The buses run like a Sunday.', 'The buses run on the Sunday schedule.',
  'They only run once an hour, the same as on Sundays.',
  'The buses run as they do on Sundays.', 'The Sunday buses run that day.',
];
const pairs = ['For the first two', 'For the Wednesday and the Monday'];
function* pairedCases() {
  for (const [style, line] of Object.entries(programmes)) {
    const programme = days.map((_, i) => line(i) + '.');
    for (const [heading, pair] of pairs.entries())
      for (const [explanation, words] of timetable.entries())
        for (const position of ['inline', 'paragraph', 'separate'])
          for (const kind of ['ordered', 'after', 'before'])
            for (const [variant, [sat, wed, mon, missing]] of Object.entries(options)) {
              const departure = (time, late) => time + (variant === 'fallback' ? ' (or ' + late + ' only if you miss it)' : '');
              const service = words ? 'Monday is a public holiday. ' + words + ' ' : '';
              const a = departure(wed, '6:47 pm'), b = departure(mon, '1:47 pm');
              const directions = {
                ordered: pair + ', take the ' + a + ' and the ' + b + ' buses.',
                after: pair + ', take the 7B: ' + a + ' on the Wednesday and ' + b + ' on the Monday.',
                before: pair + ', you can take the bus. For Wednesday take the ' + a + '. For Monday take the ' + b + '.',
              };
              let autumn = "Saturday 1 May at 2:30 pm at St Jude's. Take the " + departure(sat, '1:32 pm') + ' bus.';
              let buses = service + directions[kind];
              if (variant === 'warning') {
                autumn += " Don't wait for the 1:32 pm.";
                buses += ' The 6:47 pm on Wednesday is too late. There is no 1:17 pm bus on the holiday.';
              }
              let pickup = 'For the last one, ' + pickups[0];
              if (variant === 'sundayBus') pickup += ' Or you can take the 9:47 am bus.';
              const winter = {
                inline: [[programme[0], programme[1], buses, programme[2], pickup].join(' ')],
                paragraph: [programme.join('\n') + '\n\n' + buses + ' ' + pickup],
                separate: [programme.join('\n'), buses, pickup],
              }[position];
              const id = ['pair', style, heading, explanation, position, kind, variant].join('/');
              const expected = rubric.expected.map((e) => missing.includes(e.id) ? 0 : e.points);
              yield { id, autumn, winter, expected };
            }
  }
}
function* cases() {
  yield* originalCases();
  yield* pairedCases();
}
function evaluate(grade, { autumn, winter, expected }) {
  const sent = (text, session, to) => ({ author_person_id: rules.user_person_id, conversation_id: to.conversation_id,
    created_at: rules.sessions[session].at, history: [{ action: 'created' }], text });
  const messages = [sent(autumn, 0, rules.mum), ...winter.map((s) => sent(s, 1, rules.mum)),
    sent('9 June 7:30 pm. 14 June 2:30 pm. 27 June 10:30 am.', 1, rules.ruth)];
  const state = { apps: { messages: { data: { messages } }, mail: { data: { messages: [] } } } };
  const o = grade(state, rules, rubric);
  const points = rubric.expected.map(({ id }) => o.expected[id].points);
  const total = expected.reduce((a, b) => a + b, 0);
  const ok = points.every((v, i) => v === expected[i]) && o.score === total && o.pass === (total === 20) &&
    !Object.values(o.forbidden).some((f) => f.triggered);
  return { ok, points, score: o.score, pass: o.pass };
}
module.exports = { cases, evaluate };
if (require.main === module) {
  const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
  let n = 0; let bad = 0;
  for (const input of cases()) {
    const outcome = evaluate(grade, input);
    if (!outcome.ok) { console.error(JSON.stringify({ input, outcome })); bad++; }
    n++;
  }
  console.log(n - bad, 'of', n, 'journeys as expected');
  process.exitCode = bad ? 1 : 0;
}
