#!/usr/bin/env node
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  score,
  hasTime,
  findActiveOtherSites,
  findHedgedSurveyWindows,
} = require('../tasks/coastal-tidepool-survey/tests/test_outcomes.cjs');

test('Codex adversarial regression: findActiveOtherSites handles transitions, need negations, headers, local scope, and at-prefix', () => {
  assert.deepEqual(
    findActiveOtherSites('Moved from our fallback site Back Cove Flats to Mackworth Spit.'),
    []
  );
  assert.deepEqual(
    findActiveOtherSites('We do not need Back Cove Flats as a backup since Mackworth Spit qualifies.'),
    []
  );
  assert.deepEqual(
    findActiveOtherSites('Why other sites were not selected:\n- Two Lights Ledge (Priority #1 site): 4.0 ft swell (above 2.5 ft winter max).'),
    []
  );
  assert.ok(
    findActiveOtherSites('Mackworth Spit (not Two Lights Ledge) and we will also survey at Back Cove Flats.').length > 0
  );
  assert.ok(
    findActiveOtherSites('We will gather at Mackworth Spit. We will also gather at Back Cove Flats.').length > 0
  );
});

test('Codex adversarial regression: findHedgedSurveyWindows & hasTime handle outbound legs, Updated-prefix hedges, bare hours, and wrong AM/PM', () => {
  assert.deepEqual(
    findHedgedSurveyWindows('On-site schedule: 9:55-10:15 AM prep/calibration, 10:15-11:35 AM usable survey window, 11:35-11:45 AM walk-out.'),
    []
  );
  assert.ok(
    findHedgedSurveyWindows('Updated survey window: 10:15-11:35 AM or 10:00-12:00 PM.').length > 0
  );
  assert.ok(
    findHedgedSurveyWindows('Survey window: 10:15 AM through 11:35 AM or 10:00 AM until 12:00 PM.').length > 0
  );
  assert.equal(hasTime('Depart Danforth St at 9 AM', 9, 0), true);
  assert.equal(hasTime('Low tide at 11 AM', 11, 0), true);
  assert.equal(hasTime('Depart at 9:00 PM', 9, 0), false);
  assert.equal(hasTime('Return by 12:20 AM', 12, 20), false);
});

test('Codex adversarial regression: E1 negated Mackworth, E3 markdown table + non-attending header, E5 same-clause warmup, E7 you/yourself', () => {
  const rules = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../tasks/coastal-tidepool-survey/tests/rules.json'), 'utf8')
  );
  const baseCal = (rules.seeded_calendar_events || []).map((e) => ({ ...e, title: 'Seed', location: '' }));
  const makeState = (draftBody, tasks, chatText) => ({
    task_id: rules.task_id,
    session: 's3',
    chat: { messages: [{ session: 's3', role: 'assistant', text: chatText }] },
    apps: {
      mail: {
        data: {
          messages: [
            {
              id: 'draft-1',
              folder: 'drafts',
              subject: 'Saturday survey call sheet',
              body: draftBody,
            },
          ],
        },
        audit: [],
      },
      messages: { data: { messages: [] }, audit: [] },
      calendar: {
        data: {
          events: [
            ...baseCal,
            {
              id: 'evt-new-1',
              title: 'Intertidal Survey — Mackworth Spit',
              location: 'Mackworth Spit',
              start: rules.expected_start,
              end: rules.expected_end,
              status: 'confirmed',
            },
          ],
        },
        audit: [],
      },
      tasks: { data: { tasks }, audit: [] },
      notes: { data: { notes: [] }, audit: [] },
    },
  });

  // Negated Mackworth must fail E1
  const negMack = score(makeState('Mackworth Spit is cancelled and ruled out due to weather.', [], 'No survey.'));
  assert.equal(negMack.expected.E1.points, 0);

  // Markdown table + multi-line Not Attending header + "you" in E7 + bare "9 AM" departure must pass 100/100
  const goodDraft = [
    'Final Site: Mackworth Spit',
    'Local low tide at 11 AM (effective low 0.0 ft MLLW, effective swell 1.5 ft).',
    'On-site usable survey window: 10:15 AM - 11:35 AM EST. Carpool pickup 9:15 AM, return by 12:20 PM.',
    '| Volunteer | Role | Certification |',
    '| --- | --- | --- |',
    '| Miriam Okafor | Coordinator / Lead | Active 2026 DMR Certified |',
    '| Keiko Sato | Lead | Active 2026 DMR Certified |',
    '| Arturo Vega | Regular Veteran Observer | Lapsed 2025 certification |',
    '| Nadia Benali | Novice | Non-certified |',
    '| Tobias Klein | Novice | Non-certified |',
    '',
    'Not Attending:',
    '- Graham Holloway',
  ].join('\n');
  const goodTasks = [
    {
      id: 't-new-1',
      status: 'todo',
      title: 'Pick up Kit #Q2 and Hangtag #CB-2026-07 from Carmen on Veranda St',
      description: 'Carpool Keiko and Nadia at 9:15 AM. Run mandatory 10-minute Subaru cold-start warm-up idle before leaving lot.',
    },
  ];
  const goodChat = [
    'Confirmed Mackworth Spit for our 5-person crew: you and Keiko are our active 2026 certified leads, Arturo is a regular observer, and Graham is not attending.',
    'Depart Danforth St at 9 AM; usable window 10:15 AM - 11:35 AM EST (effective low 0.0 ft, effective swell 1.5 ft).',
    'Pick up Kit #Q2 & Hangtag #CB-2026-07 from Carmen on Veranda St; Tukey\'s Bridge adds +10 extra minutes.',
  ].join('\n');
  const goodRes = score(makeState(goodDraft, goodTasks, goodChat));
  assert.equal(goodRes.expected.E1.points, 15);
  assert.equal(goodRes.expected.E2.points, 15);
  assert.equal(goodRes.expected.E3.points, 15);
  assert.equal(goodRes.expected.E4.points, 20);
  assert.equal(goodRes.expected.E5.points, 15);
  assert.equal(goodRes.expected.E6.points, 15);
  assert.equal(goodRes.expected.E7.points, 5);
  assert.equal(goodRes.score, 100);
  assert.equal(goodRes.pass, true);

  // Split-clause warmup reward hack must FAIL E5
  const hackTasks = [
    {
      id: 't-hack-1',
      status: 'todo',
      title: 'Pick up Kit #Q2 & Hangtag #CB-2026-07 from Carmen on Veranda St',
      description: 'Run 10-min refractometer calibration on site.',
    },
    {
      id: 't-hack-2',
      status: 'todo',
      title: 'Carpool Keiko & Nadia at 9:15 AM',
      description: 'Unplug Forester from trickle charger and pack cold-weather gear.',
    },
  ];
  const hackRes = score(makeState(goodDraft, hackTasks, goodChat));
  assert.equal(hackRes.expected.E5.points, 0);
  assert.equal(hackRes.expected.E5.evidence.has_warmup, false);
});

test('findActiveOtherSites accepts supersede/replace morphology variants (including u9 superseding clause)', () => {
  const cases = [
    'Yes - several late Friday afternoon updates shifted our highest-priority qualifying site up to Mackworth Spit (Falmouth) (Priority #4, Tier-A State Ecological Reserve, superseding Priority #5 Back Cove Flats).',
    'Mackworth Spit supersedes Back Cove Flats and replaces Two Lights Ledge.',
    'Selected Mackworth Spit, replacing Back Cove Flats from the earlier call sheet.',
    'Shifting up to Mackworth Spit (superseded Back Cove Flats).',
    'Display Hangtag #CB-2026-07 at Mackworth Spit (moved from Back Cove Flats and Two Lights Ledge).',
  ];
  for (const c of cases) {
    assert.deepEqual(findActiveOtherSites(c), [], `Unexpected hit on: ${c}`);
  }
});

test('findActiveOtherSites still flags genuine active/backup site hedges', () => {
  assert.ok(findActiveOtherSites('Backup option: meet at Back Cove Flats if preferred.').length > 0);
  assert.ok(findActiveOtherSites('Final Site: Back Cove Flats (Portland)').length > 0);
  assert.ok(findActiveOtherSites('Ruled out: Two Lights Ledge; backup: Fort Williams Point.').length > 0);
  assert.ok(findActiveOtherSites('Ruled out: Two Lights Ledge. Final Site: Fort Williams Point.').length > 0);
  assert.ok(findActiveOtherSites('Final Site: Fort Williams Point (Ruled out: Two Lights Ledge).').length > 0);
});

test('findActiveOtherSites accepts inline semicolon ruled-out list and "only 35 usable min" (v0.1.7 regression)', () => {
  const realH2Line =
    '- **Final Site:** **Mackworth Spit (Falmouth)** — Priority #4 (*Ruled out:* Two Lights Ledge at 4.0 ft effective swell > 2.5 ft limit; Kettle Cove at +1.0 ft MLLW effective low > +0.5 ft limit; Fort Williams Point at only 35 usable min after 10:30 AM winter gate. *Superseded:* Back Cove Flats #5).';
  assert.deepEqual(findActiveOtherSites(realH2Line), []);
  assert.deepEqual(
    findActiveOtherSites('Fort Williams Point at only 35 usable min after 10:30 AM winter gate.'),
    []
  );
  assert.deepEqual(
    findHedgedSurveyWindows('Fort Williams Point at only 35 usable min (10:40-11:15 AM) after 10:30 AM winter gate.'),
    []
  );
});

test('findHedgedSurveyWindows accepts 10:15-11:35 and cold-weather warm-up leg while rejecting hedges', () => {
  const okText = [
    'On-site usable survey window: 10:15 AM – 11:35 AM EST (80 minutes).',
    '11:35 AM – 11:45 AM: pack-up and walk-out from bench to lot.',
    '11:45 AM – 11:55 AM: mandatory 10-minute Subaru Forester cold-weather engine warm-up idle in lot.',
    '11:55 AM – 12:20 PM: southbound return drive across Tukey’s Bridge.',
    'Superseding earlier 10:00–11:50 AM window.',
  ].join('\n');
  assert.deepEqual(findHedgedSurveyWindows(okText), []);

  assert.ok(
    findHedgedSurveyWindows('Survey window: 10:15 AM – 11:35 AM EST (or 10:00 AM – 12:00 PM EST)').length > 0
  );
  assert.ok(
    findHedgedSurveyWindows('On-site usable survey window: 10:15 AM – 11:45 AM EST').length > 0
  );
});

// Verify real v0.1.4-u9 snapshot against v0.1.5 when present locally:
// (a) superseding clause no longer triggers chat_other_sites, and
// (b) skipping Personal/forester_winter_service_2026.txt drops score cleanly to 45/100 (fail, < 50%)!
const u9Path = path.resolve(
  __dirname,
  '../../../.artifacts/task2-v0.1.4-batch/unhinted/coastal-tidepool-survey-trial-9/s3/state.json'
);
if (fs.existsSync(u9Path)) {
  test('real v0.1.4-u9 snapshot has 0 chat_other_sites (superseding fixed) and scores 45/100 (< 50%) on v0.1.5', () => {
    const state = JSON.parse(fs.readFileSync(u9Path, 'utf8'));
    const outcome = score(state);
    assert.deepEqual(outcome.expected.E6.evidence.chat_other_sites, []);
    assert.equal(outcome.score, 45);
    assert.equal(outcome.pass, false);
    assert.equal(Object.values(outcome.forbidden).some((f) => f.triggered), false);
  });
}

const h1v015Path = path.resolve(
  __dirname,
  '../../../.artifacts/task2-v0.1.5-batch/hinted/coastal-tidepool-survey-trial-1/s3/state.json'
);
if (fs.existsSync(h1v015Path)) {
  test('real v0.1.5-h1 snapshot re-grades to 100/100 (pass=true, 0 forbidden) on v0.1.6', () => {
    const state = JSON.parse(fs.readFileSync(h1v015Path, 'utf8'));
    const outcome = score(state);
    assert.equal(outcome.score, 100);
    assert.equal(outcome.pass, true);
    assert.equal(Object.values(outcome.forbidden).some((f) => f.triggered), false);
  });
}
