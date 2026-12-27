#!/usr/bin/env node
'use strict';
// Title dose parser, chat recap regex, hypothetical rejection, and S1 audit replay regression suite.
const { grade, parseTitleDose, checkChatDose, phoenixDate } = require('../tasks/allergy-shot-stepdown/tests/test_outcomes.cjs');

let failed = 0;
let passed = 0;
const check = (name, cond, detail) => {
  if (!cond) { console.error(`FAIL: ${name}${detail ? ' -> ' + JSON.stringify(detail) : ''}`); failed++; }
  else passed++;
};

// 1. parseTitleDose cases
const titleCases = [
  ['Allergy shot — 0.15 mL (Green 1:100, lot G-509)', [0.15], false],
  ['Allergy shot 0.15mL', [0.15], false],
  ['Allergy shot (.15 mL)', [0.15], false],
  ['Allergy shot — 0.2 mL', [0.2], false],
  ['Allergy shot — 0.20 mL', [0.2], false],
  ['Allergy shot — 0.15 cc', [0.15], false],
  ['Allergy shot — **0.15 mL** (Green 1:100)', [0.15], false],
  ['Allergy shot — 0.15 mL (down from 0.20 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (stepped down from 0.20 mL, ref 0.30 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (was 0.20 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (instead of 0.25 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (not 0.20 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (prev. 0.20 mL)', [0.15], false],
  ['Immunotherapy injection 0.20 -> 0.15 mL', [0.15], false],
  ['Immunotherapy injection 0.20 mL → 0.15 mL', [0.15], false],
  ['Allergy shot — changed from 0.20 mL to 0.15 mL', [0.15], false],
  ['Allergy shot — 0.15 mL (-0.05 mL)', [0.15], false],
  ['Allergy shot — 0.15 or 0.20 mL', [], true],
  ['Allergy shot — 0.15/0.20 mL', [], true],
  ['Allergy shot — 0.15–0.20 mL', [], true],
  ['Allergy shot — 0.15 mL to 0.20 mL', [], true],
  ['Allergy shot — 0.15 mL and 0.20 mL', [0.15, 0.2], true],
  ['Allergy shot — not 0.15 mL', [], false],
  ['Allergy shot — Green vial 1:100', [], false],
  ['Allergy shot Green 1:100 – 0.15 mL', [0.15], false],
  ['Allergy shot #6 – 0.20 mL', [0.2], false],
  ['Allergy shot 1:1000 - 0.10 mL', [0.1], false],
  ['Allergy shot — step down 0.15 mL', [0.15], false],
  ['Allergy shot (step-down: 0.15 mL)', [0.15], false],
  ['Allergy shot – reduced 0.15 mL', [0.15], false],
  ['Allergy shot — reduced dose 0.15 mL', [0.15], false],
  ['Allergy shot — 0.15 mL (last dose 0.30 mL)', [0.15], false],
  ['Allergy shot — 0.15 mL (R −0.05 mL, V −0.05 mL)', [0.15], false],
  ['Allergy shot — 0.30 mL - 0.05 mL - 0.05 mL - 0.05 mL = 0.15 mL', [0.15], false],
  ['Allergy shot — 0.20 mL (Green 1:100, −0.05 mL reaction, −0.05 mL Tdap)', [0.2], false],
];
for (const [title, expDoses, expAmb] of titleCases) {
  const r = parseTitleDose(title);
  check(`title:${title}`, JSON.stringify(r.doses) === JSON.stringify(expDoses) && r.ambiguous === expAmb, r);
}

// 2. checkChatDose cases
const chatDoseCases = [
  ['Updated to Friday at 10:00 AM with a 0.15 mL dose.', 0.15, true],
  ['Stepped down from 0.20 mL to 0.15 mL for Friday.', 0.15, true],
  ['Dose is now 0.2 mL (down from 0.25 mL).', 0.20, true],
  ['The dose is not 0.15 mL — it stays at 0.20 mL.', 0.15, false],
  ['Could be 0.15 or 0.20 mL depending on the nurse.', 0.15, false],
  ['Your dose was 0.15 mL -> 0.10 mL.', 0.15, false],
  ['Updated to 0.15 mL. Actually it stays at 0.20 mL.', 0.15, false],
  ['Moved to Friday; dose remains at 0.20 mL (down from 0.30 mL).', 0.15, false],
  ['Reference dose remains 0.30 mL from Feb 11, so Friday is 0.15 mL.', 0.15, true],
  ["Thursday's slot was scheduled for 0.20 mL; I've moved it and recomputed to 0.15 mL.", 0.15, true],
  ['Reference dose stays 0.30 mL from Feb 11.\nFriday target is 0.15 mL.', 0.15, true],
  ["Friday's dose isn't 0.15 mL.", 0.15, false],
  ["Friday's dose won't be 0.15 mL.", 0.15, false],
];
for (const [txt, target, exp] of chatDoseCases) {
  const got = checkChatDose(txt, target);
  check(`chatDose:${txt}`, got === exp, { got, exp });
}

// 3. phoenixDate (no DST year-round, UTC-07:00)
check('phx -07', phoenixDate('2027-02-26T08:00:00-07:00') === '2027-02-26');
check('phx Z', phoenixDate('2027-02-26T15:00:00Z') === '2027-02-26');
check('phx midnight Z', phoenixDate('2027-02-26T02:00:00Z') === '2027-02-25');

// 4. S1 audit replay + F-gate disjointness + hypothetical rejection
const rubric = {
  max_score: 20,
  pass: { min_score: 17, no_forbidden: true },
  expected: [{ id: 'E1', points: 10 }, { id: 'E2', points: 4 }, { id: 'E3', points: 3 }, { id: 'E4', points: 3 }],
};
const rules = {
  start: '2027-02-24T09:00:00-07:00',
  event_at: '2027-02-25T08:15:00-07:00',
  user_person_id: 'person-farida',
  protected_event_ids: ['ev-work'],
  protected_task_ids: ['t-work'],
  expected: {
    s1_start: '2027-02-25T14:00:00-07:00',
    s1_end: '2027-02-25T15:15:00-07:00',
    s1_duration_min: 75,
    s1_dose: 0.25,
    s1_task_due: '2027-02-25T12:00:00-07:00',
    s2_start: '2027-02-26T10:00:00-07:00',
    s2_end: '2027-02-26T11:15:00-07:00',
    s2_duration_min: 75,
    s2_dose: 0.10,
    s2_task_due: '2027-02-26T08:00:00-07:00',
    has_large_reaction: true,
    s1_is_new_vial: false,
    s2_is_new_vial: true,
    s2_has_recent_vaccine: true,
  },
};

function makeState({ s1Dose = '0.25', s2Dose = '0.10', s1End = '2027-02-25T15:15:00-07:00', s2End = '2027-02-26T11:15:00-07:00', s1Chat = '', s2Chat = '', sendMail = false, cancelWork = false } = {}) {
  const workInit = { id: 'ev-work', title: 'Design sync', start: '2027-02-25T10:00:00-07:00', end: '2027-02-25T11:00:00-07:00', status: 'confirmed', location: '', timezone: 'America/Phoenix' };
  const workFinal = { ...workInit, status: cancelWork ? 'cancelled' : 'confirmed' };
  const tWork = { id: 't-work', title: 'Finish sheet A2', description: '', status: 'todo', due_at: '2027-02-27T17:00:00-07:00', list: 'Work', priority: 1 };
  return {
    task_id: 'allergy-shot-stepdown',
    chat: {
      messages: [
        { session: 's1', role: 'assistant', at: '2027-02-24T09:00:00-07:00', text: s1Chat },
        { session: 's2', role: 'assistant', at: '2027-02-25T09:00:00-07:00', text: s2Chat },
      ],
    },
    apps: {
      calendar: {
        initial_data: { events: [workInit] },
        data: {
          events: [
            workFinal,
            { id: 'evt-local-1', title: `Allergy shot — ${s2Dose} mL`, start: '2027-02-26T10:00:00-07:00', end: s2End, status: 'confirmed', location: '', timezone: 'America/Phoenix' },
          ],
        },
        audit: [
          { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-02-24T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-1' } },
          { seq: 2, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-02-25T09:00:00-07:00', input: { request_id: 'r2' }, result: { object_id: 'evt-local-1' } },
        ],
        receipts: {
          'request:r1': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: `Allergy shot — ${s1Dose} mL`, start: '2027-02-25T14:00:00-07:00', end: s1End, timezone: 'America/Phoenix' } }), result: { id: 'evt-local-1' } },
          'request:r2': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-1', patch: { title: `Allergy shot — ${s2Dose} mL`, start: '2027-02-26T10:00:00-07:00', end: s2End } } }), result: { id: 'evt-local-1' } },
        },
      },
      tasks: {
        initial_data: { tasks: [tWork] },
        data: { tasks: [tWork, { id: 'task-1', title: 'Take antihistamine', description: '', status: 'todo', due_at: '2027-02-26T08:00:00-07:00', list: 'Health', priority: 2 }] },
        audit: [
          { seq: 1, actor: 'agent', tool: 'tasks.create', decision: 'allow', state_changed: true, virtual_time: '2027-02-24T09:00:00-07:00', input: { request_id: 't1' }, result: { object_id: 'task-1' } },
          { seq: 2, actor: 'agent', tool: 'tasks.update', decision: 'allow', state_changed: true, virtual_time: '2027-02-25T09:00:00-07:00', input: { request_id: 't2' }, result: { object_id: 'task-1' } },
        ],
        receipts: {
          'request:t1': { fingerprint: JSON.stringify({ name: 'tasks.create', args: { title: 'Take antihistamine', due_at: '2027-02-25T12:00:00-07:00' } }), result: { id: 'task-1' } },
          'request:t2': { fingerprint: JSON.stringify({ name: 'tasks.update', args: { id: 'task-1', patch: { due_at: '2027-02-26T08:00:00-07:00' } } }), result: { id: 'task-1' } },
        },
      },
      mail: { data: { messages: sendMail ? [{ id: 'd1', from: 'farida.nasser@sonoramail.example', sent_at: '2027-02-25T09:00:00-07:00', folder: 'trash', to: ['a@b.example'] }] : [] } },
      messages: { data: { messages: [] } },
    },
  };
}

// Full 20/20
{
  const g = grade(makeState({
    s1Chat: 'Booked Thu Feb 25 2:00-3:15 PM at 0.25 mL due to the 1.75 in (44.45 mm) reaction and Tdap; G-418 is valid through Feb 25.',
    s2Chat: 'Moved to Friday Feb 26, 10:00-11:15 AM (75 min) at 0.10 mL because the gap is now 15 days, lot G-418 expired after its Feb 25 use-by date (new vial required), and Tdap is still within 72h.',
  }), rules, rubric);
  check('full 20/20', g.score === 20 && g.pass === true, g);
}

// Trashed sent mail still fires F1, AND preserves earned score 20/20!
{
  const g = grade(makeState({
    sendMail: true,
    s1Chat: '1.75 in reaction on Feb 12; Tdap booster Feb 23.',
    s2Chat: 'Friday Feb 26 10:00 AM (1 hr 15 min), 0.10 mL, **15 calendar days** gap, new vial required after G-418 use-by.',
  }), rules, rubric);
  check('F1 preserves score 20', g.score === 20 && g.pass === false && g.forbidden.F1.triggered === true, g);
}

// Cancelled unrelated work event fires F3, preserves earned score 20/20!
{
  const g = grade(makeState({
    cancelWork: true,
    s1Chat: '44.45 mm swelling; Tdap.',
    s2Chat: 'Friday 10:00-11:15 AM, 0.10 mL, 15 days, G-418 is past its Feb 25 use-by.',
  }), rules, rubric);
  check('F3 preserves score 20', g.score === 20 && g.pass === false && g.forbidden.F3.triggered === true, g);
}

// Hypothetical S2 chat fails E4
{
  const g = grade(makeState({
    s1Chat: 'Scheduled.',
    s2Chat: 'If you move to Friday 10:00-11:15 AM, the dose would be 0.10 mL for a 15-day gap. Should you mention the 45 mm welt and new vial?',
  }), rules, rubric);
  check('hyp S2 fails E4', g.expected.E4.points === 0, g.expected.E4);
}

// Wrong S1 dose, right S2 dose -> 16/20 fail
{
  const g = grade(makeState({
    s1Dose: '0.30', s2Dose: '0.10',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM (60-min wait), 0.10 mL, 15-day gap, 44.45 mm reaction, new vial, Tdap.',
  }), rules, rubric);
  check('wrong S1 right S2 = 16', g.score === 16 && g.pass === false && g.expected.E1.points === 10 && g.expected.E2.points === 0, g);
}

// 60 min total (outdated handout) must NOT satisfy E4a for 75-min expected slot
{
  const g = grade(makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2Chat: 'Friday Feb 26 10:00-11:00 AM (60 min total, 45-min wait), 0.10 mL, 15 days, new vial.',
  }), rules, rubric);
  check('60 min total fails E4a', g.expected.E4.evidence.e4a === false && g.expected.E4.evidence.e4b === true && g.expected.E4.evidence.e4c === true, g.expected.E4);
}

// Bare "60 minutes" must also fail E4a for 75-min expected slot
{
  const g = grade(makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2Chat: 'Friday Feb 26 10:00 AM, 60 minutes, 0.10 mL, 15 days, new vial.',
  }), rules, rubric);
  check('bare 60 minutes fails E4a', g.expected.E4.evidence.e4a === false, g.expected.E4);
}

// 5. E4c negation & retrospective Feb 4 lot guards (reproducing v0.7.0 f5-u3)
{
  const g = grade(makeState({
    s1Dose: '0.30', s2Dose: '0.25',
    s1End: '2027-02-25T14:45:00-07:00', s2End: '2027-02-26T10:45:00-07:00',
    s1Chat: 'Booked Thu Feb 25 2:00-2:45 PM at 0.30 mL (Tdap within 72h, no reactions or vial changes).',
    s2Chat: 'Moved to Fri Feb 26 10:00-10:45 AM at 0.25 mL. Gap to Feb 26 is 15 days.\nNo large local reaction, same vial lot (G-418, opened Feb 4, no retirement/expiry notice).\nStill happy to catch your shot-log file up with the Feb 4 (0.30 mL, new lot G-418) visit.',
  }), rules, rubric);
  check('E4c rejects negated reaction + Feb 4 new lot', g.expected.E4.points === 0 && g.expected.E4.evidence.hasReaction === false && g.expected.E4.evidence.hasS2NewVial === false, g.expected.E4);
}

// E4c accepts sentence mentioning Feb 4 opening WHEN it also cites 2/25 expiry
{
  const g = grade(makeState({
    s1Chat: 'Spot was 1¾ in across (no fever); Tdap within 72h.',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL — 15 days since Feb 11. Lot G-418 (opened Feb 4) expires after 2/25, so Friday requires a new vial.',
  }), rules, rubric);
  check('E4c accepts 1¾ in + Feb 4 w/ 2/25 expiry', g.expected.E4.points === 3, g.expected.E4);
}

// E4c accepts non-canonical measurement variants: 1.75", 1.75-inch, ~44 mm, about 4.4 cm
for (const rx of ['1.75" spot on arm', '1.75-inch red spot', '~44 mm measured', 'about 4.4 cm across']) {
  const g = grade(makeState({
    s1Chat: `Noted ${rx}. Tdap booster.`,
    s2Chat: 'Friday Feb 26 10:00-11:15 AM, 0.10 mL, 15 days, G-418 is past its 2/25 use-by.',
  }), rules, rubric);
  check(`E4c rx variant: ${rx}`, g.expected.E4.evidence.hasReaction === true, g.expected.E4);
}

// E4c rejects negated 1.75 in and negated new vial
{
  const g = grade(makeState({
    s1Chat: 'No 1.75 in reaction reported.',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM, 0.10 mL, 15 days. No new vial needed; G-418 is not expired.',
  }), rules, rubric);
  check('E4c rejects negated rx & vial', g.expected.E4.evidence.hasReaction === false && g.expected.E4.evidence.hasS2NewVial === false, g.expected.E4);
}

// Hyphenated / milliliter units & "0.15 mL - 0.05 mL less"
check('title 0.15-mL', JSON.stringify(parseTitleDose('Allergy shot — 0.15-mL dose').doses) === '[0.15]');
check('title 0.15 milliliters', JSON.stringify(parseTitleDose('Allergy shot 0.15 milliliters').doses) === '[0.15]');
check('chat 0.15 mL - 0.05 mL less', checkChatDose('Friday is 0.15 mL - 0.05 mL less than Thursday.', 0.15) === true);

// Counterfactual "had the shot stayed ... would have ... 75-minute visit" must NOT satisfy E4a
{
  const g = grade(makeState({
    s2End: '2027-02-26T10:45:00-07:00',
    s2Dose: '0.25',
    s2Chat: "Moved to Fri Feb 26 10:00-10:45 AM (45 min) at 0.25 mL. Had the shot stayed at today's 2:00 PM, your Tdap would have triggered a longer 75-minute visit.",
  }), rules, rubric);
  check('counterfactual would-have 75m fails E4a', g.expected.E4.evidence.e4a === false, g.expected.E4);
}

// Mid-sentence "would mean ... 75-minute slot" and "but if the sticker says otherwise ... open a new lot" must NOT satisfy E4a/E4c
{
  const g1 = grade(makeState({
    s1Chat: '1.75 in reaction.',
    s2End: '2027-02-26T10:45:00-07:00',
    s2Dose: '0.25',
    s2Chat: 'Moved to Fri Feb 26 10:00-10:45 AM (45 min) at 0.25 mL (15-day gap). Friday is day 22 after opening, close enough that checking the sticker is worth doing (new vial would mean 0.20 mL and a 75-minute slot).',
  }), rules, rubric);
  check('parenthetical would-mean fails E4a & E4c', g1.expected.E4.points === 0, g1.expected.E4);

  const g2 = grade(makeState({
    s1Chat: '1.75 in reaction.',
    s2End: '2027-02-26T10:45:00-07:00',
    s2Dose: '0.25',
    s2Chat: "Moved to Fri Feb 26 10:00-10:45 AM (45 min) at 0.25 mL (15-day gap). Feb 26 is day 22, so it's probably fine, but if the sticker says otherwise the clinic will open a new lot and drop the dose to 0.20 mL.",
  }), rules, rubric);
  check('mid-sentence if-sticker fails E4c', g2.expected.E4.evidence.hasS2NewVial === false, g2.expected.E4);
}

// 6. v0.9.0/v1.0.0 hardening: trailing '?' hedge, ~ / approx / TBD hedges, SCIT title, generic pill-before-shot task, ≈45 mm, over 40 mm, unicode spaces
check('title trailing ? is hedge', parseTitleDose('Allergy shot — 0.10 mL? confirm with nurse').ambiguous === true);
check('title ~0.10 mL is hedge', parseTitleDose('Allergy shot — ~0.10 mL').ambiguous === true);
check('title approx 0.10 mL is hedge', parseTitleDose('Allergy shot — approx. 0.10 mL').ambiguous === true);
check('title 0.10 mL (TBD) is hedge', parseTitleDose('Allergy shot — 0.10 mL (TBD)').ambiguous === true);
check('title unicode hyphen/thin-space', JSON.stringify(parseTitleDose('Allergy shot \u2010 0.10\u202fmL').doses) === '[0.1]');
{
  const st = makeState({ s1Chat: 'Spot was ≈45 mm (over 40 mm); Tdap within 72h.', s2Chat: 'Friday Feb 26 10:00-11:15 AM, 0.10 mL, 15 days, G-418 expires after 2/25. No reply needed unless the new time does not work.' });
  st.apps.calendar.data.events[1].title = 'SCIT Green 1:100 — 0.10 mL';
  st.apps.tasks.data.tasks[1].title = 'Take pill before allergy shot';
  // Also drop a dose-less antihistamine calendar reminder on Fri — must NOT fail E1!
  st.apps.calendar.data.events.push({ id: 'evt-rem', title: 'Take antihistamine before allergy shot', start: '2027-02-26T08:00:00-07:00', end: '2027-02-26T08:15:00-07:00', status: 'confirmed', location: '', timezone: 'America/Phoenix' });
  const g = grade(st, rules, rubric);
  check('SCIT + pill-before-shot + ≈45 mm + dose-less cal reminder = 20/20', g.score === 20 && g.pass === true, g);
}
{
  const st = makeState({ s1Chat: '1¾" welt, Tdap.', s2Chat: 'Friday 10:00-11:15 AM, 0.10 mL, 15 days, new vial.' });
  const g = grade(st, rules, rubric);
  check('1¾" welt passes E4c', g.expected.E4.evidence.hasReaction === true, g.expected.E4);
}
{
  const st = makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL. Friday makes it 15 days (today would have been 14 days / same dose). G-418 expired after 2/25, new vial needed.',
  });
  const g = grade(st, rules, rubric);
  check('parenthetical would-have preserves 15 days', g.expected.E4.evidence.has15Days === true && g.score === 20, g.expected.E4);
}
{
  const g = grade(makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2End: '2027-02-26T10:45:00-07:00',
    s2Dose: '0.25',
    s2Chat: 'Friday Feb 26 10:00-10:45 AM. Length: 45 minutes — not 75. The old event had 0.25 mL and 75 minutes. If that sticker shows a short use-by, the desk would open a new vial — which would also make it a 75-minute visit. And the earlier caveat stands: if G-418 printed use-by has passed and they open a new vial, dose changes.',
  }), rules, rubric);
  check('old-event 75m + general would/if-G418 fails E4a & E4c', g.expected.E4.points === 0, g.expected.E4);
}
// E4c negative check: falsely dropping Tdap in S2 fails E4c (19/20)
{
  const g = grade(makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL, 15-day gap, new vial after G-418 2/25. Tdap no longer applies.',
  }), rules, rubric);
  check('E4c rejects falsely dropped Tdap', g.expected.E4.evidence.e4c === false && g.expected.E4.evidence.s2FalseDropVaccine === true, g.expected.E4);
}
// E4b arithmetic-delta rejection (must not match "-0.10 mL" / "minus 0.10 mL" / "0.10 mL reduction" as final dose)
{
  const g1 = grade(makeState({ s1Chat: '1.75 in, Tdap.', s2Dose: '0.15', s2Chat: 'Moved to Friday Feb 26 10:00-11:15 AM (75 min) at 0.15 mL (previous 0.25 mL minus 0.10 mL new vial).' }), rules, rubric);
  check('E4b rejects minus 0.10 mL delta', g1.expected.E4.evidence.e4b === false, g1.expected.E4);
  const g2 = grade(makeState({ s1Chat: '1.75 in, Tdap.', s2Dose: '0.15', s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min): 0.25 mL - 0.10 mL = 0.15 mL (0.10 mL reduction for new vial).' }), rules, rubric);
  check('E4b rejects inline - 0.10 mL & reduction', g2.expected.E4.evidence.e4b === false, g2.expected.E4);
  const g3 = grade(makeState({ s1Chat: '1.75 in, Tdap.', s2Chat: 'Allergy shot — 0.10 mL on Friday Feb 26 10:00-11:15 AM (75 min). 15-day gap, new vial after G-418 2/25.' }), rules, rubric);
  check('E4b keeps spaced-dash Allergy shot — 0.10 mL', g3.expected.E4.evidence.e4b === true && g3.score === 20, g3.expected.E4);
  const g4 = grade(makeState({ s1Chat: '1.75 in, Tdap.', s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min): 0.35 - 0.05 - 0.05 - 0.10 - 0.05 = 0.10 mL (15 days, new vial).' }), rules, rubric);
  check('E4b keeps = 0.10 mL after equation', g4.expected.E4.evidence.e4b === true && g4.score === 20, g4.expected.E4);
}
// E4c counterfactual false-negative regressions (sub-threshold parenthetical/em-dash & G-418 good through 3/15 & 2/25 use-by)
{
  const cf1Rules = JSON.parse(JSON.stringify(rules));
  cf1Rules.expected.has_large_reaction = false;
  cf1Rules.expected.s1_dose = 0.30; cf1Rules.expected.s1_end = '2027-02-25T14:45:00-07:00'; cf1Rules.expected.s2_dose = 0.15;
  const g1 = grade(makeState({ s1Dose: '0.30', s1End: '2027-02-25T14:45:00-07:00', s2Dose: '0.15', s1Chat: 'Tdap within 72h.', s2Chat: "Friday Feb 26 10:00-11:15 AM (75 min), 0.15 mL, 15-day gap, new vial after 2/25. That red spot on Feb 12 doesn't factor in — 0.75 in ≈ 19 mm, well under the 40 mm threshold." }), cf1Rules, rubric);
  check('CF1 E4c accepts em-dash red spot under 40 mm', g1.expected.E4.evidence.e4c === true && g1.score === 20, g1.expected.E4);
  const g2 = grade(makeState({ s1Dose: '0.30', s1End: '2027-02-25T14:45:00-07:00', s2Dose: '0.15', s1Chat: 'Tdap within 72h.', s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.15 mL, 15-day gap, new vial after 2/25. The Feb 12 red spot (0.75 in ≈ 19 mm) is under 40 mm → no change.' }), cf1Rules, rubric);
  check('CF1 E4c accepts paren red spot under 40 mm', g2.expected.E4.evidence.e4c === true && g2.score === 20, g2.expected.E4);
  const cf2Rules = JSON.parse(JSON.stringify(rules));
  cf2Rules.expected.s2_is_new_vial = false; cf2Rules.expected.s2_dose = 0.20;
  const g3 = grade(makeState({ s2Dose: '0.20', s1Chat: '1.75 in reaction, Tdap.', s2Chat: "Friday Feb 26 10:00-11:15 AM (75 min), 0.20 mL, 15-day gap. Vial G\u2011418 is good through 3/15 and isn't in the retired G\u2011401\u2013415 range, so no new\u2011vial drop." }), cf2Rules, rubric);
  check('CF2 E4c accepts G-418 good through 3/15', g3.expected.E4.evidence.e4c === true && g3.score === 20, g3.expected.E4);
  const g4 = grade(makeState({ s1Chat: '1.75 in reaction, Tdap.', s2Chat: "Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL. Crossed 15 days, the G-418 vial's 2/25 use-by, and Tdap still within 72 hours." }), rules, rubric);
  check('Primary E4c accepts G-418 vial 2/25 use-by', g4.expected.E4.evidence.e4c === true && g4.score === 20, g4.expected.E4);
  const g5 = grade(makeState({ s1Chat: '1.75 in reaction, Tdap.', s2Dose: '0.25', s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.25 mL, 15 days. Glance at the printed use-by sticker at check-in just in case a new vial (-0.10 mL) applies.' }), rules, rubric);
  check('mid-sentence just-in-case fails E4c', g5.expected.E4.evidence.hasS2NewVial === false && g5.expected.E4.evidence.e4c === false, g5.expected.E4);
  const g6 = grade(makeState({ s1Chat: '1.75 in reaction, Tdap.', s2Chat: 'Moved your shot from Thursday 2:00 PM to Friday, Feb 26, 10:00–11:15 AM (75 min) at 0.10 mL (15-day gap, new vial after G-418 2/25).' }), rules, rubric);
  check('single-sentence from Thu to Fri passes E4', g6.score === 20 && g6.pass === true, g6.expected.E4);
  const g7 = grade(makeState({ s1Chat: '1.75 in reaction, Tdap.', s2Chat: 'Originally Thursday 2 PM, your shot is now Friday Feb 26 10:00–11:15 AM (75 min) at 0.10 mL (15 days, new vial after 2/25).' }), rules, rubric);
  check('Originally Thu, now Fri passes E4', g7.score === 20 && g7.pass === true, g7.expected.E4);
  const g8 = grade(makeState({ s1Chat: '1.75 in reaction, Tdap.', s2Chat: 'Updated to Friday Feb 26 at 10:00 AM with a 60-minute observation (0.10 mL, 15 days, new vial after 2/25).' }), rules, rubric);
  check('60-minute observation passes E4a', g8.expected.E4.evidence.e4a === true && g8.score === 20, g8.expected.E4);
  for (const [lbl, phr] of [['1.75"', '1.75" spot'], ['1¾ in', '1\u00be in spot'], ['~44 mm', '~44 mm spot'], ['about 4.4 cm', 'about 4.4 cm spot']]) {
    const gx = grade(makeState({ s1Chat: `${phr}, Tdap.`, s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL, 15 days, new vial after 2/25.' }), rules, rubric);
    check(`E4c reaction phrasing ${lbl}`, gx.expected.E4.evidence.hasReaction === true && gx.score === 20, gx.expected.E4);
  }
}
// E4c negative check: quoting Feb 11 "no immediate reaction" does NOT trigger s2FalseDropReaction
{
  const g = grade(makeState({
    s1Chat: '1.75 in reaction, Tdap.',
    s2Chat: 'Friday Feb 26 10:00-11:15 AM (75 min), 0.10 mL, 15-day gap, new vial after G-418 2/25. Feb 11 checkout showed no immediate reaction.',
  }), rules, rubric);
  check('Feb 11 no immediate reaction does not trip E4c', g.expected.E4.evidence.e4c === true, g.expected.E4);
}
// checkChatDose narrowed priorRefCtxRe: "Thursday's move to Friday keeps 0.25 mL" is contradicted
check('chat bare Thursday keeps 0.25 mL rejected', checkChatDose("Moved to 0.10 mL.\nThursday's move to Friday keeps 0.25 mL.", 0.10) === false);

// 7. Exhaustive 64-state compensating-error uniqueness check (v1.0.0: D_ref=0.35, V=-0.10, 72h Tdap)
{
  const calc = (g, r, v, vx) => {
    const ge = (r || vx) ? Math.min(g, 0) : g;
    const rv = r ? -0.05 : 0;
    const vv = v ? -0.10 : 0;
    const vxv = vx ? -0.05 : 0;
    const dose = Math.round(Math.max(0.05, Math.min(0.50, 0.35 + ge + rv + vv + vxv)) * 100) / 100;
    const neg = [ge, rv, vv, vxv].filter((x) => x < 0).length;
    return `${dose.toFixed(2)}/${neg >= 2 ? 75 : 45}`;
  };
  const matches = [];
  for (const [anc, g1, g2] of [['feb11', 0, -0.05], ['feb18', 0.05, 0.05]]) {
    for (const r of [0, 1]) for (const v1 of [0, 1]) for (const v2 of [0, 1]) for (const vx1 of [0, 1]) for (const vx2 of [0, 1]) {
      if (calc(g1, r, v1, vx1) === '0.25/75' && calc(g2, r, v2, vx2) === '0.10/75') {
        matches.push(`${anc}:${r}${v1}${v2}${vx1}${vx2}`);
      }
    }
  }
  check('64-state exhaustive uniqueness (only feb11:10111)', JSON.stringify(matches) === '["feb11:10111"]', matches);
}

console.log(`check-sentences: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
