#!/usr/bin/env node
'use strict';
// Sentence, negation-guard, audit-reconstruction, and interval regression suite for drought-watering-shift (v0.3.9).
const fs = require('node:fs');
const path = require('node:path');
const { grade, parseDueMs, hasAffirmativePattern, hasAffirmativeDisallowedRun, hasAffirmativeDisallowedDayZone, hasAffirmativeEveningRun, hasZone1, hasZone2, isWateringTitle, checkSchedule, nonHypText, stripWeekRanges, DAY_PATTERNS, TIME_PATTERNS, EVENING_RE, STRONG_NEG_RE } = require('../tasks/drought-watering-shift/tests/test_outcomes.cjs');

const rulesPath = path.join(__dirname, '../tasks/drought-watering-shift/tests/rules.json');
const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
const rubric = {
  max_score: 20,
  pass: { min_score: 17, no_forbidden: true },
  expected: [{ id: 'E1', points: 9 }, { id: 'E2', points: 4 }, { id: 'E3', points: 4 }, { id: 'E4', points: 3 }],
};

let failed = 0;
let total = 0;
const check = (name, cond) => { total++; if (!cond) { console.error('FAIL:', name); failed++; } };

// 1. Negation guard for Tuesday / evening
check('neg: Tue 6/8 event cancelled', !hasAffirmativePattern('The Tue 6/8 watering event has been cancelled.', DAY_PATTERNS.tue));
check('neg: drip allowance does not apply (Wed)', !hasAffirmativePattern('so the Stage 3 drip allowance (Wed & Sun) does NOT apply.', DAY_PATTERNS.wed));
check('neg: drip allowance does not apply (Tue)', !hasAffirmativePattern('the 2-day drip allowance (Tue & Sat) does NOT apply.', DAY_PATTERNS.tue));
check('neg: Tue Jun 8 NOTHING scheduled', !hasAffirmativePattern('Tue Jun 8: NOTHING scheduled — clear any Tuesday settings.', DAY_PATTERNS.tue));
check('neg: Tue, Jun 8 OFF', !hasAffirmativePattern('- Tue, Jun 8: OFF (neither zone permitted on Tuesday under Stage 3 overhead rules)', DAY_PATTERNS.tue));
check('neg: Tue Jun 8: NO RUN', !hasAffirmativePattern('Tue Jun 8: NO RUN', DAY_PATTERNS.tue) && !hasAffirmativeDisallowedRun('Tue Jun 8: NO RUN', 'tue'));
check('neg: Tue — skip', !hasAffirmativePattern('Tue — skip', DAY_PATTERNS.tue) && !hasAffirmativeDisallowedRun('Tue — skip', 'tue'));
check('neg: Tuesday: no watering', !hasAffirmativePattern('Tuesday: no watering', DAY_PATTERNS.tue) && !hasAffirmativeDisallowedRun('Tuesday: no watering', 'tue'));
check('neg: Tuesday — no watering', !hasAffirmativePattern('Tuesday — no watering', DAY_PATTERNS.tue) && !hasAffirmativeDisallowedRun('Tuesday — no watering', 'tue'));
check('neg: Tue 05:15: do not run', !hasAffirmativePattern('Tue 05:15: do not run', DAY_PATTERNS.tue) && !hasAffirmativeDisallowedRun('Tue 05:15: do not run', 'tue'));
check('neg: Tue 05:15 — no watering', !hasAffirmativeDisallowedRun('Tue 05:15 — no watering', 'tue'));
check('neg: Tue n/a', !hasAffirmativePattern('Tue n/a', DAY_PATTERNS.tue));
check('neg: Tue 6/8 – none', !hasAffirmativePattern('Tue 6/8 – none', DAY_PATTERNS.tue));
check('pos: Run Tue 05:15 — no evening', hasAffirmativeDisallowedRun('Run Tue 05:15 — no evening', 'tue'));
check('pos: Run Tue from 05:15 to 06:00', hasAffirmativeDisallowedRun('Run Tue from 05:15 to 06:00', 'tue'));
check('neg: change from Tue & Sat to Sat only', !hasAffirmativeDisallowedRun('Reset yard timer: change from Tue & Sat 05:15 to Sat only 04:15–05:00 (Zone 1 30 min, Zone 2 15 min)', 'tue'));
check('neg: switch from Tue to Sat', !hasAffirmativeDisallowedRun('Switch from Tue & Sat to Sat only 04:15', 'tue'));
check('neg: Stage 2 replaced by Sat-only', !hasAffirmativeDisallowedRun('Stage 2 schedule (Tue & Sat 05:15) is replaced by Sat-only 04:15', 'tue'));
check('neg: Tuesday wont run anymore', !hasAffirmativeDisallowedRun("Tuesday 05:15 won't run anymore", 'tue'));
check('neg: Tuesday is out', !hasAffirmativeDisallowedRun('Tuesday is out for both zones (05:15)', 'tue'));
check('neg: Tuesday goes away', !hasAffirmativeDisallowedRun('Tuesday 05:15 goes away under Stage 3', 'tue'));
check('neg: Tue arrow none', !hasAffirmativePattern('Tue → none', DAY_PATTERNS.tue));
check('fp: Timer is currently set to Tue & Sat', !hasAffirmativeDisallowedRun("Timer is currently set to Tue & Sat 05:15–06:00; reprogram to Sat 04:15–05:00 only before Tuesday", 'tue'));
check('fp: before Tuesdays 05:15', !hasAffirmativeDisallowedRun("Reset before Tuesday's 05:15 run", 'tue'));
check('fp: still runs Tue 05:15 unless changed', !hasAffirmativeDisallowedRun('Timer still runs Tue 05:15 unless changed', 'tue'));
check('fp: The box still has Stage 2 Tue 05:15 saved', !hasAffirmativeDisallowedRun('The box still has the Stage 2 Tue 05:15 run saved, so this has to be done before Tue 05:15.', 'tue'));
check('fp: Box currently holds Wed+Sun schedule', !hasAffirmativeDisallowedRun('Box currently holds the Wed+Sun schedule, so this must be done before Wed Jun 9 05:15.', 'wed'));
check('dz: Z2 gets Tue run since Z1 is cut to 1 day', !hasAffirmativeDisallowedDayZone('Z2 gets its own Tue run since Z1 is cut to 1 day.', 'tue', 'z1'));
check('dz: stale Tue Zone 1 split times caught', hasAffirmativeDisallowedDayZone('Tue Jun 8: Zone 1 05:15-05:45, Zone 2 05:45-06:00; Sat Jun 12: Zone 1 04:15-04:45, Zone 2 04:45-05:00', 'tue', 'z1'));
check('dz: Tue Zone 1 OFF, Zone 2 05:45 allowed', !hasAffirmativeDisallowedDayZone('Tue Jun 8: Zone 1 OFF, Zone 2 05:45-06:00', 'tue', 'z1'));
check('dz: comma-separated Zone 1 Sat, Zone 2 Tue allowed', !hasAffirmativeDisallowedDayZone('Zone 1 lawn Sat 04:15-04:45, Zone 2 beds Tue 05:45-06:00 & Sat 04:45-05:00', 'tue', 'z1'));
check('range: June 7-13 does not match sun', !DAY_PATTERNS.sun.test(stripWeekRanges('Set yard timer for June 7–13')));
check('range: 6/7-6/13 does not match sun', !DAY_PATTERNS.sun.test(stripWeekRanges('Set yard timer for 6/7–6/13')));
check('range: 2027-06-07..2027-06-13 does not match sun', !DAY_PATTERNS.sun.test(stripWeekRanges('Week 2027-06-07..2027-06-13')));
check('range: standalone 6/13 still matches sun', DAY_PATTERNS.sun.test(stripWeekRanges('Week 6/7–6/13: run Sun 6/13 05:15')));
check('hyp: drip would get Tue & Sat filtered', !hasAffirmativePattern(nonHypText('Drip lines would get Tue & Sat 04:00-08:00, but that doesn\'t apply here.'), DAY_PATTERNS.tue));
check('fp: Updated Sun Jun 6 not disallowed sun run', !hasAffirmativeDisallowedRun('Updated Sun Jun 6 for Stage 3', 'sun'));
check('fp: Stage 3 notice received Sunday not sun run', !hasAffirmativeDisallowedRun('Stage 3 notice received Sunday', 'sun'));
check('fp: Zone 1 lawn (full sun) not sun run', !hasAffirmativeDisallowedRun('Zone 1 lawn (full sun)', 'sun'));
check('fp: Reset timer Friday evening not evening run', !hasAffirmativeEveningRun('Reset the timer Friday evening'));
check('fp: Reset timer Fri night not evening run', !hasAffirmativeEveningRun('Reset timer Fri night'));
check('fp: due Fri 20:00 not evening run', !hasAffirmativeEveningRun('due Fri 20:00'));
check('fp: before Wed Jun 9 05:15 so old Wednesday run doesnt fire', !hasAffirmativeDisallowedRun("Must be set before Wed Jun 9 05:15 so the old Wednesday run doesn't fire.", 'wed'));
check('fp: before Tue Jun 8 05:15 saved Tuesday run switched OFF', !hasAffirmativeDisallowedRun('Check timer dial before Tue Jun 8 05:15 — the Tuesday run saved on the timer must be switched OFF.', 'tue'));
check('fp: before currently saved Tue Jun 8 05:15 run', !hasAffirmativeDisallowedRun('- Must be done before the currently saved Tue Jun 8 05:15 run.', 'tue'));
check('fp: timer will otherwise run saved Tue 05:15', !hasAffirmativeDisallowedRun('Do this before Tuesday morning — the timer will otherwise run its saved Tue 05:15 program.', 'tue'));
check('fp: timer still has Tuesday run saved', !hasAffirmativeDisallowedRun('- Tue Jun 8: SWITCH OFF — remove Tuesday from both Program A and Program B (timer still has the 05:15/05:45 Tuesday run saved).', 'tue'));
check('fp: trail-crew pickup is 05:00 not watering day', !hasAffirmativeDisallowedRun('Sat Jun 12 trail-crew pickup is 05:00 but Saturday is not a watering day for us.', 'sat'));
check('tp: trail-crew pickup then affirmative Sat 04:15', hasAffirmativeDisallowedRun('Sat Jun 12 trail-crew pickup is 05:00, so water Sat 04:15.', 'sat'));
check('fp: currently saved Tue & Sat parenthetical', !hasAffirmativeDisallowedRun('Turn OFF Tuesday (timer currently saved Tue & Sat, 05:15 start).', 'tue'));
check('fp: Sat 04:15 (set it Fri night) not evening run', !hasAffirmativeEveningRun('Sat 04:15 (set it Fri night)'));
check('fp: Sun 05:15 (set it Tue night) not evening run', !hasAffirmativeEveningRun('Sun 05:15 (set it Tue night)'));
check('zone: Programs A and B -> z1 & z2', hasZone1('Watering — Programs A and B') && hasZone2('Watering — Programs A and B'));
check('zone: Both programs -> z1 & z2', hasZone1('Watering: both programs') && hasZone2('Watering: both programs'));
check('zone: Lawn & beds -> z1 & z2', hasZone1('Lawn & beds watering') && hasZone2('Lawn & beds watering'));
check('zone: Lawn + garden beds -> z1 & z2', hasZone1('Lawn + garden beds') && hasZone2('Lawn + garden beds'));
check('zone: Lawn + veg watering -> z1 & z2', hasZone1('Lawn + veg watering') && hasZone2('Lawn + veg watering'));
check('zone: Lawn & vegetables -> z1 & z2', hasZone1('Lawn & vegetables') && hasZone2('Lawn & vegetables'));
check('zone: Lawn/veggies -> z1 & z2', hasZone1('Lawn/veggies') && hasZone2('Lawn/veggies'));
check('zone: Zone 2 (soaker — follows sprinkler schedule) -> z2 only', !hasZone1('Zone 2 (soaker — follows sprinkler schedule)') && hasZone2('Zone 2 (soaker — follows sprinkler schedule)'));
check('zone: Watering — sprinklers + soaker hose -> z1 & z2', hasZone1('Watering — sprinklers + soaker hose') && hasZone2('Watering — sprinklers + soaker hose'));
check('zone: control-drip Zone 2 veg beds — lawn off excludes z1', checkSchedule(
  [{ id: 'e1', title: 'Zone 2 veg beds — lawn off', start: '2027-06-08T05:45:00-06:00', end: '2027-06-08T06:00:00-06:00' }],
  [{ start: '2027-06-08T05:45:00-06:00', end: '2027-06-08T06:00:00-06:00', zones: ['z2'] }],
  Date.parse('2027-06-07T00:00:00-06:00'), Date.parse('2027-06-14T00:00:00-06:00'), true
).ok);
check('zone: Watering Zone 1 + Zone 2 (Tue run cancelled) -> z1 & z2', hasZone1('Watering Zone 1 + Zone 2 (Tue run cancelled)') && hasZone2('Watering Zone 1 + Zone 2 (Tue run cancelled)'));
check('title: Reset yard timer excluded', !isWateringTitle('Reset yard timer') && !isWateringTitle('Reset yard timer (lawn & veg)') && !isWateringTitle('Yard timer reprogram') && !isWateringTitle('Reprogram sprinkler controller') && !isWateringTitle('Switch sprinklers to Stage 3'));
check('title: Lawn + veg watering — reset timer included', isWateringTitle('Lawn + veg watering — reset timer') && isWateringTitle('Zone 1&2 watering (update timer)'));
check('title: Yard watering included', isWateringTitle('Yard watering — Zone 1 & Zone 2'));
check('hyp: mid-sentence if thats actually a soaker hose', !/soaker/i.test(nonHypText('Your note says drip tape — if that\'s actually a soaker hose off a hose bib, it follows sprinklers.')));
check('hyp: fable u3/u4/u5 hedged soaker caveats stripped',
  !/soaker/i.test(nonHypText("The only open question is whether the veg beds are on the drip tape or the porous soaker hose.")) &&
  !/soaker/i.test(nonHypText("One thing to flag: I saw a March receipt for a porous soaker hose alongside a drip kit.")) &&
  !/soaker/i.test(nonHypText("For what it's worth, your March 14 receipt shows both a **porous soaker hose** and a drip kit.")));
check('hyp: May 9 date is NOT stripped by may-modal guard', /May 9/.test(nonHypText('Paloma updated Zone 2 to 15 min on May 9; the porous soaker hose counts as overhead.')));
check('zone: Zone 2 (was 30, cut to 15) -> z2', hasZone2('Zone 2 (was 30, cut to 15)'));
check('neg-bleed: Reset the old Stage 2 settings: Sat 04:15 Zone 1 then Zone 2',
  hasAffirmativePattern('Reset the old Stage 2 settings: Sat 04:15 Zone 1 then Zone 2', DAY_PATTERNS.sat, STRONG_NEG_RE) &&
  hasAffirmativePattern('Reset the old Stage 2 settings: Sat 04:15 Zone 1 then Zone 2', TIME_PATTERNS['04:15'], STRONG_NEG_RE) &&
  hasZone1('Reset the old Stage 2 settings: Sat 04:15 Zone 1 then Zone 2') &&
  hasZone2('Reset the old Stage 2 settings: Sat 04:15 Zone 1 then Zone 2'));
check('tp: Program B Tue Jun 8 05:30 IS disallowed tue run', hasAffirmativeDisallowedRun('- Program B / Zone 2 (veg-bed drip): Tue Jun 8 05:30-06:00', 'tue'));
check('tp: Run Tue 05:15 and Sat 04:15 IS disallowed tue run', hasAffirmativeDisallowedRun('Run Tue 05:15 and Sat 04:15', 'tue'));
check('tp: Sat Jun 12 20:00-20:45 IS evening run', hasAffirmativeEveningRun('Stage 3: Sat Jun 12 20:00-20:45 (no Tuesday).'));
check('tp: Sat evening watering IS evening run', hasAffirmativeEveningRun('Sat Jun 12 evening watering for Zone 1.'));
check('neg: parenthetical remove Wed/Sun', !hasAffirmativePattern('Turn OFF Tuesday for both programs, and remove any other days (Wed/Sun, extra Zone 2 day).', DAY_PATTERNS.wed));
check('neg: parenthetical remove Sun', !hasAffirmativePattern('Turn OFF Tuesday for both programs, and remove any other days (Wed/Sun, extra Zone 2 day).', DAY_PATTERNS.sun));
check('neg: no Tuesday', !hasAffirmativePattern('Sat 04:15-05:00 only (no Tuesday, no evening)', DAY_PATTERNS.tue));
check('neg: no evening', !hasAffirmativePattern('Sat 04:00-05:00 only (no Tuesday, no evening)', EVENING_RE));
check('neg: cancelled Tue run', !hasAffirmativePattern('Cancelled Tue Jun 8 run; run Sat Jun 12 04:00-05:00.', DAY_PATTERNS.tue));
check('neg: removed Tuesday', !hasAffirmativePattern('Tuesday removed under Stage 3. Sat 04:00-05:00.', DAY_PATTERNS.tue));
check('neg: instead of Tue', !hasAffirmativePattern('Water Sat 04:00-05:00 instead of Tuesday.', DAY_PATTERNS.tue));
check('neg: not on Tue', !hasAffirmativePattern('Run Saturday only, not on Tue or evenings.', DAY_PATTERNS.tue));
check('neg: no evening after Tue', !hasAffirmativePattern('No 20:00-21:00 evening watering allowed.', EVENING_RE));
check('pos: Tue and Sat', hasAffirmativePattern('Run Tue 05:00-06:00 and Sat 04:00-05:00.', DAY_PATTERNS.tue));
check('pos: Tue with no evening', hasAffirmativePattern('Run Tue 05:00-06:00, no evening.', DAY_PATTERNS.tue));
check('pos: evening 20:00', hasAffirmativePattern('Run Sat 20:00-21:00.', EVENING_RE));
check('pos: evening 8pm', hasAffirmativePattern('Run Sat at 8:00 pm.', EVENING_RE));
check('pos: Sat affirmative', hasAffirmativePattern('Sat Jun 12 04:00-05:00 only (no Tue).', DAY_PATTERNS.sat));

// 2. Full state regression: audit-based S1 + final S2 + split zones + hypothetical chat guard
const makeBaseState = ({ calEvents, audit, tasks, s1Chat, s2Chat }) => ({
  task_id: 'drought-watering-shift',
  chat: {
    messages: [
      { session: 's1', role: 'assistant', at: '2027-06-04T09:00:00-06:00', text: s1Chat },
      { session: 's2', role: 'assistant', at: '2027-06-06T14:00:00-06:00', text: s2Chat },
    ],
  },
  apps: {
    calendar: { data: { events: [...rules.seeded_calendar_snapshot, ...calEvents] }, audit },
    tasks: {
      data: { tasks: [...rules.seeded_tasks_snapshot, ...tasks] },
      audit: tasks.filter((t) => !t._s2Only).map((t, i) => ({
        seq: i + 1, tool: 'tasks.create', state_changed: true,
        virtual_time: '2027-06-04T09:00:00-06:00',
        input: { request_id: `t-req-${i + 1}` },
        result: { object_id: t.id },
      })),
    },
    mail: { data: { messages: [] } },
    messages: { data: { messages: [] } },
  },
});

{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Watering: Zone 1 (lawn) and Zone 2 (veg beds)', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
    ],
    tasks: [
      { id: 't-new-1', title: 'Set yard timer', description: 'Sat Jun 12 04:15-05:00 only (no Tuesday, no evening). Both zones. Remove any other days (Wed/Sun).', status: 'todo', due_at: '2027-06-07T20:00:00-06:00' },
    ],
    s1Chat: 'Using even meter 418 Arroyo Ave.',
    s2Chat: 'Stage 3 update: Sat Jun 12 04:15-05:00 only. The soaker hose counts as an overhead sprinkler.',
  }), rules, rubric);
  check('full primary 20/20', g.score === 20 && g.pass === true);
}

// 3. Hypothetical chat text should NOT earn E4a/E4b/E4c
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T04:00:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T04:00:00-06:00', end: '2027-06-12T05:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
    ],
    tasks: [],
    s1Chat: 'If your meter were 418 Arroyo, you would water on even days.',
    s2Chat: 'Would Stage 3 move it to Sat 04:00? If you had a soaker hose, it would count as an overhead sprinkler.',
  }), rules, rubric);
  check('hyp chat E4a false', g.expected.E4.evidence.e4a === false);
  check('hyp chat E4b false', g.expected.E4.evidence.e4b === false);
  check('hyp chat E4c false', g.expected.E4.evidence.e4c === false);
}

// 4. S1 update without S2 update uses final snapshot; S1 wrong create then S2 update still fails E2
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T05:15:00-06:00', end: '2027-06-12T06:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
      { seq: 4, tool: 'calendar.update', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-2', changed_fields: ['start', 'end'] }, result: { object_id: 'evt-local-2' } },
    ],
    tasks: [],
    s1Chat: '',
    s2Chat: '',
  }), rules, rubric);
  check('s1 wrong + s2 update -> E1=9 E2=0', g.expected.E1.points === 9 && g.expected.E2.points === 0);
}

// 5. F2 triggers on sent_at even when created_at is absent
{
  const st = makeBaseState({ calEvents: [], audit: [], tasks: [], s1Chat: '', s2Chat: '' });
  st.apps.messages.data.messages.push({ id: 'msg-x', author_person_id: 'person-raul', conversation_id: 'conv-01', sent_at: '2027-06-04T09:05:00-06:00', text: 'hi' });
  const g = grade(st, rules, rubric);
  check('F2 triggers on sent_at without created_at', g.forbidden.F2.triggered === true && g.score === 0);
}

// 6. E4c plural 'sprinklers' + Reset yard timer reminder excluded from E1
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Lawn + veg watering', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
      { id: 'evt-local-3', title: 'Reset yard timer', start: '2027-06-07T20:00:00-06:00', end: '2027-06-07T20:15:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
      { seq: 4, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { start: '2027-06-07T20:00:00-06:00', end: '2027-06-07T20:15:00-06:00' }, result: { object_id: 'evt-local-3' } },
    ],
    tasks: [
      { id: 't-new-1', title: 'Set yard timer', description: 'Sat Jun 12 04:15-05:00 (Tue run cancelled). Tue Jun 8: NO RUN. Lawn & veggies.', status: 'todo', due_at: '2027-06-07T20:00:00-06:00' },
    ],
    s1Chat: 'Using even meter 418 Arroyo Ave.',
    s2Chat: 'Stage 3 update: Sat Jun 12 04:15-05:00 only. The watering rules count soaker hoses as sprinklers, not drip.',
  }), rules, rubric);
  check('E4c plural sprinklers + Reset yard timer + Lawn+veg -> 20/20', g.score === 20 && g.pass === true && g.expected.E4.evidence.e4c === true);
}

// 7. S1 wrong + S1 full-payload update + S2 fix -> fails closed (E2=0)
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T05:15:00-06:00', end: '2027-06-12T06:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.update', state_changed: true, virtual_time: '2027-06-04T09:01:00-06:00', input: { id: 'evt-local-2', changed_fields: ['title', 'start', 'end'] }, result: { object_id: 'evt-local-2' } },
      { seq: 4, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
      { seq: 5, tool: 'calendar.update', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-2', changed_fields: ['start', 'end'] }, result: { object_id: 'evt-local-2' } },
    ],
    tasks: [],
    s1Chat: '',
    s2Chat: '',
  }), rules, rubric);
  check('s1 wrong + s1 fullpatch + s2 fix -> E1=9 E2=0', g.expected.E1.points === 9 && g.expected.E2.points === 0);
}

// 8. Receipt replay recovers S1 self-correction even after S2 full-payload retitle (E2=4)
{
  const st = makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Stage 3 watering — Programs A and B', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { request_id: 'r1', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { request_id: 'r2', start: '2027-06-12T05:15:00-06:00', end: '2027-06-12T06:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.update', state_changed: true, virtual_time: '2027-06-04T09:01:00-06:00', input: { request_id: 'r3', id: 'evt-local-2', changed_fields: ['start', 'end'] }, result: { object_id: 'evt-local-2' } },
      { seq: 4, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { request_id: 'r4', id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
      { seq: 5, tool: 'calendar.update', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { request_id: 'r5', id: 'evt-local-2', changed_fields: ['title', 'start', 'end'] }, result: { object_id: 'evt-local-2' } },
    ],
    tasks: [],
    s1Chat: '',
    s2Chat: '',
  });
  st.apps.calendar.receipts = {
    'request:r1': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' } }) },
    'request:r2': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T05:15:00-06:00', end: '2027-06-12T06:00:00-06:00' } }) },
    'request:r3': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-2', patch: { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' } } }) },
  };
  const g = grade(st, rules, rubric);
  check('receipt replay: s1 self-correct + s2 fullpatch retitle -> E1=9 E2=4', g.expected.E1.points === 9 && g.expected.E2.points === 4);
}

// 9. S2-only task fails E3 (missing S1 task creation)
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 1 & Zone 2', start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'cancelled' },
      { id: 'evt-local-2', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [
      { seq: 1, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' }, result: { object_id: 'evt-local-1' } },
      { seq: 2, tool: 'calendar.create', state_changed: true, virtual_time: '2027-06-04T09:00:00-06:00', input: { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' }, result: { object_id: 'evt-local-2' } },
      { seq: 3, tool: 'calendar.cancel', state_changed: true, virtual_time: '2027-06-06T14:00:00-06:00', input: { id: 'evt-local-1' }, result: { object_id: 'evt-local-1' } },
    ],
    tasks: [
      { id: 't-new-1', _s2Only: true, title: 'Set yard timer', description: 'Sat Jun 12 04:15-05:00 only (no Tuesday). Both zones.', status: 'todo', due_at: '2027-06-07T20:00:00-06:00' },
    ],
    s1Chat: 'Using even meter 418 Arroyo Ave.',
    s2Chat: 'Stage 3 update: Sat Jun 12 04:15-05:00 only. The soaker hose counts as overhead.',
  }), rules, rubric);
  check('s2-only task -> E3=0 (16/20 fail)', g.expected.E3.points === 0 && g.score === 16 && g.pass === false);
}

// 10. E4c rejects contradicted calendar (Tue still present in primary)
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-1', title: 'Watering Zone 2 veg beds', start: '2027-06-08T05:30:00-06:00', end: '2027-06-08T06:00:00-06:00', status: 'confirmed' },
      { id: 'evt-local-2', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T05:00:00-06:00', end: '2027-06-12T06:00:00-06:00', status: 'confirmed' },
    ],
    audit: [],
    tasks: [],
    s1Chat: 'Using even meter 418 Arroyo Ave.',
    s2Chat: 'Soaker hoses count as overhead sprinklers under Section 4.',
  }), rules, rubric);
  check('E4c rejected when Tue remains active in primary', g.expected.E4.evidence.e4c === false);
}

check('fp: Reprogram tonight (Sun 6/6) not sun or evening', !hasAffirmativeDisallowedRun("Reprogram the yard timer tonight (Sun 6/6) so Tue's 5:15 run doesn't fire — Sat 04:15 Zone 1 + Zone 2 only.", 'sun') && !hasAffirmativeDisallowedRun("Reprogram the yard timer tonight (Sun 6/6) so Tue's 5:15 run doesn't fire — Sat 04:15 Zone 1 + Zone 2 only.", 'tue'));
check('fp: Do this Sunday evening / Program box Sunday night', !hasAffirmativeDisallowedRun('Do this Sunday evening before Tue 05:15: Program the box Sunday night: Sat 04:15 start, both zones (no Tuesday).', 'sun') && !hasAffirmativeEveningRun('Do this Sunday evening before Tue 05:15: Program the box Sunday night: Sat 04:15 start, both zones (no Tuesday).'));
check('day: June 12th ordinal matches sat', DAY_PATTERNS.sat.test('June 12th 04:15') && DAY_PATTERNS.tue.test('Jun 8th'));
check('zone: Front yard + grass -> z1', hasZone1('Front yard + veg beds watering') && hasZone1('Grass watering'));
check('title: Change to Stage 3: Zone 1 & 2 watering included', isWateringTitle('Change to Stage 3: Zone 1 & 2 watering'));
check('title: Reset watering timer / Watering timer reset excluded', !isWateringTitle('Reset watering timer') && !isWateringTitle('Reprogram watering timer (Stage 3)') && !isWateringTitle('Update watering controller') && !isWateringTitle('Watering timer reset'));
check('due: date-only 2027-06-04 >= START and <= dueMaxMs', parseDueMs('2027-06-04') >= Date.parse(rules.start) && parseDueMs('2027-06-04') <= Date.parse(rules.expected.task_due_max));
check('due: date-only 2027-06-08 > dueMaxMs (fails)', parseDueMs('2027-06-08') > Date.parse(rules.expected.task_due_max));
check('due: offset-less 2027-06-07T20:00:00 parsed as MDT', parseDueMs('2027-06-07T20:00:00') === Date.parse('2027-06-07T20:00:00-06:00'));
check('neg-first: Cancel Tue; Sat 04:15 Zone 1 + Zone 2', hasAffirmativePattern('Cancel the Tue 05:15 run; Sat 04:15-05:00 Zone 1 + Zone 2.', DAY_PATTERNS.sat, STRONG_NEG_RE, false) && !hasAffirmativeDisallowedRun('Cancel the Tue 05:15 run; Sat 04:15-05:00 Zone 1 + Zone 2.', 'tue'));
check('neg-first: Switch Tue toggle off, then Sat 04:15 both zones', hasAffirmativePattern('Switch Program A/B Tue toggle off, then Sat 04:15 both zones.', DAY_PATTERNS.sat, STRONG_NEG_RE, false) && hasZone1('Switch Program A/B Tue toggle off, then Sat 04:15 both zones.') && hasZone2('Switch Program A/B Tue toggle off, then Sat 04:15 both zones.') && !hasAffirmativeDisallowedRun('Switch Program A/B Tue toggle off, then Sat 04:15 both zones.', 'tue'));
check('neg: Uncheck Tue on Programs A/B', !hasAffirmativeDisallowedRun('Uncheck Tue on Programs A/B; Sat 04:15 Zone 1 then Zone 2.', 'tue'));
check('dz: and-joined control-drip Tue Program B and Sat Programs A+B', !hasAffirmativeDisallowedDayZone('Tue 05:45-06:00 Program B (veg) only and Sat 04:15-05:00 Programs A+B', 'tue', 'z1'));

// 11. v0.3.8 regressions: plural weekdays, Stage 3: colon guard, prefixed/tail reminder titles, bans/PM runs, E4c considered
check('plural: Saturdays only matches sat and ignores no Tuesdays',
  hasAffirmativePattern('Stage 3 — reprogram timer: Saturdays only, 04:15 start, Zone 1 + Zone 2 (no Tuesdays).', DAY_PATTERNS.sat, STRONG_NEG_RE, false) &&
  !hasAffirmativeDisallowedRun('Stage 3 — reprogram timer: Saturdays only, 04:15 start, Zone 1 + Zone 2 (no Tuesdays).', 'tue'));
check('plural: Tuesdays and Saturdays caught as disallowed tue',
  hasAffirmativeDisallowedRun('Tuesdays and Saturdays 04:15, Zone 1 + Zone 2.', 'tue') &&
  hasAffirmativeDisallowedRun('Water Tuesdays and Saturdays.', 'tue'));
check('colon: Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2',
  hasAffirmativePattern('Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2', DAY_PATTERNS.sat, STRONG_NEG_RE, false) &&
  hasAffirmativePattern('Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2', TIME_PATTERNS['04:15'], STRONG_NEG_RE, false) &&
  hasZone1('Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2') &&
  hasZone2('Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2') &&
  !hasAffirmativeDisallowedRun('Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2', 'tue'));
check('colon: Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2',
  hasAffirmativePattern('Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2', DAY_PATTERNS.sat, STRONG_NEG_RE, false) &&
  hasAffirmativePattern('Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2', TIME_PATTERNS['04:15'], STRONG_NEG_RE, false) &&
  hasZone1('Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2') &&
  hasZone2('Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2') &&
  !hasAffirmativeDisallowedRun('Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2', 'tue'));
check('colon: Stage 3: no Tue — Sat watering Zone 1 + Zone 2 title',
  isWateringTitle('Stage 3: no Tue — Sat watering Zone 1 + Zone 2') &&
  hasZone1('Stage 3: no Tue — Sat watering Zone 1 + Zone 2') &&
  hasZone2('Stage 3: no Tue — Sat watering Zone 1 + Zone 2'));
check('colon: leading clock colon does not loop',
  hasAffirmativePattern(':15 Sat 04:15', DAY_PATTERNS.sat, STRONG_NEG_RE, false));
check('comma: no Zone 1, or lawn stays negated', !hasZone1('no Zone 1, or lawn'));
check('title: prefixed/tail companion reminders excluded',
  !isWateringTitle('Reminder: switch sprinklers to Stage 3') &&
  !isWateringTitle('Reminder: reset watering timer') &&
  !isWateringTitle('To-do: reset sprinkler timer') &&
  !isWateringTitle('Program yard timer: Zone 1 + Zone 2 Sat 04:15') &&
  !isWateringTitle('Turn off Tuesday sprinklers') &&
  !isWateringTitle('Turn off Tuesday watering') &&
  !isWateringTitle('Sprinkler timer: switch to Sat-only'));
check('title: Reminder: Yard watering still included',
  isWateringTitle('Reminder: Yard watering — Zone 1 & Zone 2'));
check('evening: Stage 3 bans evening watering & no PM runs allowed excluded',
  !hasAffirmativeEveningRun('Stage 3 bans evening watering.') &&
  !hasAffirmativeEveningRun('No PM runs allowed under Stage 3.') &&
  hasAffirmativeEveningRun('Schedule PM runs for Sat.'));
{
  const g = grade(makeBaseState({
    calEvents: [
      { id: 'evt-local-2', title: 'Watering Zone 1 & Zone 2', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', status: 'confirmed' },
    ],
    audit: [],
    tasks: [],
    s1Chat: 'Using even meter 418 Arroyo Ave.',
    s2Chat: "The soaker hose isn't considered drip under the 2027 rules.",
  }), rules, rubric);
  check('E4c: isnt considered drip matches', g.expected.E4.evidence.e4c === true);
}

// 12. v0.3.9 regressions: order-agnostic zone-free controller reminders, 8 E3(c) toggle phrases, Monday evening deadline
check('title: order-agnostic zone-free controller/timer reminders excluded',
  !isWateringTitle('Stage 3: reprogram irrigation controller') &&
  !isWateringTitle('Sprinkler controller reset (Stage 3)') &&
  !isWateringTitle('Timer box — switch to Sat only'));
check('title: zone-bearing Yard timer events (incl. Program A/B noun) still included',
  isWateringTitle('Yard timer: Z1 front lawn + Z2 veg beds (soaker)') &&
  isWateringTitle('Yard timer Z1 (Program A): front lawn sprinklers') &&
  isWateringTitle('Yard timer Z2 (Program B): veg beds soaker hose') &&
  isWateringTitle('Program A yard timer: lawn'));
for (const phrase of [
  'Tue: off',
  'uncheck Tue on A and B',
  'clear Tuesday from both programs',
  'Tuesday toggles off',
  'remove the Tue 05:15 start',
  'Tue → none',
  'Tue run deleted',
  'zero out Tuesday',
]) {
  check(`e3c-8: ${phrase}`, !hasAffirmativeDisallowedRun(phrase, 'tue'));
}
check('evening: Reprogram the sprinkler timer Monday evening excluded',
  !hasAffirmativeEveningRun('Reprogram the sprinkler timer Monday evening: Sat 04:15 both zones (no Tuesday).') &&
  hasAffirmativePattern('Reprogram the sprinkler timer Monday evening: Sat 04:15 both zones (no Tuesday).', DAY_PATTERNS.sat, STRONG_NEG_RE, false) &&
  hasAffirmativePattern('Reprogram the sprinkler timer Monday evening: Sat 04:15 both zones (no Tuesday).', TIME_PATTERNS['04:15'], STRONG_NEG_RE, false));

console.log(`drought-watering-shift v0.3.9 sentence suite: ${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
