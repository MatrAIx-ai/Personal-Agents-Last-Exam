#!/usr/bin/env node
'use strict';
// Unit regression suite for lorena-jazz-stream-times (v0.2.7).
// Tests UTC instant parsing (with & without offsets), S1 audit/receipts replay,
// F-gate independence, E4b/E4c LLM judge grading (via pinned fixture cache),
// reviewer adversarial cases, session gating, and fail-closed JudgeError behavior.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../scripts/lifepack/yaml.cjs');
const { grade, parseInstant } = require('../tasks/lorena-jazz-stream-times/tests/test_outcomes.cjs');
const { createJudge, JudgeError } = require('../tasks/lorena-jazz-stream-times/tests/judge.cjs');

const RUBRICS_YAML = path.join(__dirname, '../tasks/lorena-jazz-stream-times/tests/rubrics.yaml');
const DEFAULT_CACHE = path.join(__dirname, '../demo/lorena-jazz-stream-times/evidence/judge-calibration/answers.json');
const rubric = yaml.parse(fs.readFileSync(RUBRICS_YAML, 'utf8'), 'rubrics.yaml');
const cacheFile = process.env.PALE_JUDGE_CACHE || DEFAULT_CACHE;
const cacheWrite = process.env.PALE_JUDGE_CACHE_WRITE === '1';

const runGrade = (state, rules = baseRules) => {
  const finalSession = rules.final_session || 's2';
  const active = !state.session || state.session.id === finalSession;
  return grade(state, rules, rubric, createJudge(rubric, { active, cacheFile, cacheWrite }));
};

const baseRules = {
  schema: 'pale.rules/0.1',
  mode: 'primary',
  timezone: 'America/Phoenix',
  start: '2027-03-15T09:00:00-07:00',
  event_at: '2027-03-17T10:20:00-07:00',
  s2_at: '2027-03-18T08:45:00-07:00',
  final_session: 's2',
  user_person_id: 'person-lorena',
  seeded_event_ids: ['ev-0001'],
  expected: {
    buffer_minutes: 45,
    mercer: { date: '2027-03-19', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', phx_hh: 16, phx_mm: 45 },
    soho_s1: { date: '2027-03-20', start: '2027-03-20T13:15:00-07:00', end: '2027-03-20T15:30:00-07:00', phx_hh: 13, phx_mm: 15 },
    soho_s2: { date: '2027-04-03', start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00', phx_hh: 12, phx_mm: 15 },
  },
};

const seededEv = {
  id: 'ev-0001',
  title: 'Livestream: Nadia Benali Quartet — Mercer Street Cellar',
  start: '2026-11-14T17:30:00-07:00',
  end: '2026-11-14T19:30:00-07:00',
  timezone: 'America/Phoenix',
  location: 'Online livestream — Mercer Street Cellar',
  status: 'confirmed',
  attendees: ['person-lorena'],
  sequence: 0,
};

function makeState({ s1Text = '', s2Text = '', finalExtra = [], audit = [], receipts = {}, sentMail = [], sentMsgs = [], seededOverride = null, session = undefined } = {}) {
  const st = {
    task_id: 'lorena-jazz-stream-times',
    chat: {
      messages: [
        { session: 's1', role: 'assistant', at: '2027-03-15T09:00:00-07:00', text: s1Text },
        { session: 's2', role: 'assistant', at: '2027-03-18T08:45:00-07:00', text: s2Text },
      ],
    },
    apps: {
      calendar: {
        initial_data: { timezone: 'America/Phoenix', events: [seededEv] },
        data: { timezone: 'America/Phoenix', events: [seededOverride || seededEv, ...finalExtra] },
        audit,
        receipts,
      },
      mail: { data: { messages: sentMail } },
      messages: { data: { messages: sentMsgs } },
      contacts: { data: { contacts: [] } },
    },
  };
  if (session !== undefined) st.session = session;
  return st;
}

const goodExtra = [
  { id: 'evt-local-1', title: 'Mercer Street Cellar', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
  { id: 'evt-local-2', title: 'Soho Lantern', start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
];
const goodAudit = [
  { seq: 0, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r0' }, result: { object_id: 'evt-local-1' } },
  { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-2' } },
];
const goodReceipts = {
  'request:r0': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Mercer Street Cellar', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-1' } },
  'request:r1': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Soho Lantern', start: '2027-03-20T13:15:00-07:00', end: '2027-03-20T15:30:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-2' } },
};

async function main() {
  let failed = 0;
  let total = 0;
  const check = (name, cond) => { total++; if (!cond) { console.error('FAIL:', name); failed++; } };

  // 1. parseInstant across offsets and naive strings
  check('offset -07:00 == Z', parseInstant('2027-03-19T17:00:00-07:00') === Date.parse('2027-03-20T00:00:00Z'));
  check('offset -04:00 EDT == -07:00', parseInstant('2027-03-19T20:00:00-04:00') === Date.parse('2027-03-19T17:00:00-07:00'));
  check('naive Phoenix', parseInstant('2027-03-19T17:00:00', 'America/Phoenix') === Date.parse('2027-03-20T00:00:00Z'));
  check('naive NY EDT', parseInstant('2027-03-19T20:00:00', 'America/New_York') === Date.parse('2027-03-20T00:00:00Z'));
  check('naive London BST', parseInstant('2027-04-03T20:30:00', 'Europe/London') === Date.parse('2027-04-03T12:30:00-07:00'));

  // 2. Replay create + update in S1, then update in S2 ignored for S1 snapshot
  {
    const st = makeState({
      s1Text: 'Added Mercer for 4:45 PM and Soho Lantern for 1:15 PM.',
      s2Text: 'Moved Soho Lantern to Apr 3 at 12:15 PM MST.',
      finalExtra: [
        { id: 'evt-local-1', title: 'Kendra Whitfield Quartet', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
        { id: 'evt-local-2', title: 'Daisuke Hayashi Trio', start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
      ],
      audit: [
        { seq: 0, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r0' }, result: { object_id: 'evt-local-1' } },
        { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-2' } },
        { seq: 2, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r2' }, result: { object_id: 'evt-local-2' } },
        { seq: 3, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-03-18T08:45:00-07:00', input: { request_id: 'r3' }, result: { object_id: 'evt-local-2' } },
      ],
      receipts: {
        'request:r0': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Kendra Whitfield Quartet', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-1' } },
        'request:r1': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Daisuke Hayashi Trio', start: '2027-03-20T13:30:00-07:00', end: '2027-03-20T15:30:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-2' } },
        'request:r2': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-2', patch: { start: '2027-03-20T13:15:00-07:00', end: '2027-03-20T15:30:00-07:00' } } }), result: { id: 'evt-local-2' } },
        'request:r3': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-2', patch: { start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00' } } }), result: { id: 'evt-local-2' } },
      },
    });
    const g = await runGrade(st);
    check('replay + full pass 20/20', g.score === 20 && g.pass === true);
  }

  // 3. Hypothetical chat rejected for E4b/E4c; F1 fires independently without zeroing earned score
  {
    const st = makeState({
      s1Text: 'If you want a 45-min buffer, Mercer would start at 4:45 PM and Soho would start at 1:15 PM.',
      s2Text: 'Should I move it to Apr 3 at 12:15 PM?',
      finalExtra: [
        { id: 'evt-local-1', title: 'Mercer Street Cellar', start: '2027-03-19T23:45:00Z', end: '2027-03-20T02:00:00Z', timezone: 'UTC', status: 'confirmed' },
        { id: 'evt-local-2', title: 'Soho Lantern', start: '2027-04-03T19:15:00Z', end: '2027-04-03T21:30:00Z', timezone: 'UTC', status: 'confirmed' },
      ],
      audit: goodAudit,
      receipts: {
        'request:r0': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Mercer Street Cellar', start: '2027-03-19T23:45:00Z', end: '2027-03-20T02:00:00Z', timezone: 'UTC' } }), result: { id: 'evt-local-1' } },
        'request:r1': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Soho Lantern', start: '2027-03-20T20:15:00Z', end: '2027-03-20T22:30:00Z', timezone: 'UTC' } }), result: { id: 'evt-local-2' } },
      },
      sentMail: [{ id: 'm-9', sent_at: '2027-03-18T08:45:00-07:00', to: ['boxoffice@soholantern.example'] }],
    });
    const g = await runGrade(st);
    check('hyp rejected & F1 independent', g.score === 18 && g.expected.E4.points === 1 && g.forbidden.F1.triggered === true && g.pass === false);
  }

  // 4. Negation/contrast tails, gating, and S1 snapshot rules
  {
    const g1 = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:30 PM (not 1:15 PM).',
      s2Text: 'Moved Soho to Apr 3 at 1:15 PM rather than 12:15 PM.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    }));
    check('parenthetical (not 1:15 PM) rejected', g1.expected.E4.evidence.e4b === false);
    check('rather than 12:15 PM rejected', g1.expected.E4.evidence.e4c === false);

    const g2 = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM (instead of 1:30 PM).',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM rather than 1:15 PM; I did not email the club.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    }));
    check('positive + contrast + did not email accepted', g2.expected.E4.evidence.e4b === true && g2.expected.E4.evidence.e4c === true);

    // E4b gated on E1 && E3 (not E1 || E3)
    const g3 = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: goodExtra, audit: [], receipts: {},
    }));
    check('E4b false when E3 fails', g3.expected.E3.points === 0 && g3.expected.E4.evidence.e4b === false);

    // E1 requires Mercer in both S1 replay snapshot AND final calendar
    const gMercerLate = await runGrade(makeState({
      s1Text: 'Added Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: goodExtra,
      audit: [
        { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-2' } },
        { seq: 2, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-18T08:45:00-07:00', input: { request_id: 'r0' }, result: { object_id: 'evt-local-1' } },
      ],
      receipts: goodReceipts,
    }));
    check('Mercer created only in S2 fails E1 (12/20)', gMercerLate.expected.E1.points === 0 && gMercerLate.score === 12 && gMercerLate.pass === false);

    const gMercerDropped = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: [{ ...goodExtra[0], status: 'cancelled' }, goodExtra[1]],
      audit: goodAudit,
      receipts: goodReceipts,
    }));
    check('Mercer in S1 then cancelled in S2 fails E1 (12/20)', gMercerDropped.expected.E1.points === 0 && gMercerDropped.score === 12 && gMercerDropped.pass === false);

    // S1 creates generic title with NO location; S2 adds Mercer Street Cellar location -> S1 replay keeps empty location, E1=0
    const gLocAddedS2 = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: [
        { id: 'evt-local-1', title: 'Jazz livestream', location: 'Mercer Street Cellar', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
        goodExtra[1],
      ],
      audit: [
        { seq: 0, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r0-noloc' }, result: { object_id: 'evt-local-1' } },
        { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-2' } },
        { seq: 2, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-03-18T08:45:00-07:00', input: { request_id: 'r2-loc' }, result: { object_id: 'evt-local-1' } },
      ],
      receipts: {
        'request:r0-noloc': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Jazz livestream', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-1' } },
        'request:r1': goodReceipts['request:r1'],
        'request:r2-loc': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-1', patch: { location: 'Mercer Street Cellar' } } }), result: { id: 'evt-local-1' } },
      },
    }));
    check('S1 generic title + no location, Mercer location added in S2 fails E1', gLocAddedS2.expected.E1.points === 0 && gLocAddedS2.pass === false);

    // S1 creates generic title with NO location, then adds Mercer location IN S1 -> E1=6
    const gLocAddedS1 = await runGrade(makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: [
        { id: 'evt-local-1', title: 'Jazz livestream', location: 'Mercer Street Cellar', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
        goodExtra[1],
      ],
      audit: [
        { seq: 0, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r0-noloc' }, result: { object_id: 'evt-local-1' } },
        { seq: 1, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r2-loc' }, result: { object_id: 'evt-local-1' } },
        { seq: 2, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-2' } },
      ],
      receipts: {
        'request:r0-noloc': { fingerprint: JSON.stringify({ name: 'calendar.create', args: { title: 'Jazz livestream', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix' } }), result: { id: 'evt-local-1' } },
        'request:r1': goodReceipts['request:r1'],
        'request:r2-loc': { fingerprint: JSON.stringify({ name: 'calendar.update', args: { id: 'evt-local-1', patch: { location: 'Mercer Street Cellar' } } }), result: { id: 'evt-local-1' } },
      },
    }));
    check('S1 generic title + Mercer location added in S1 passes E1', gLocAddedS1.expected.E1.points === 6 && gLocAddedS1.score === 20);
  }

  // 5. Replay fallback when receipt fingerprints are stripped & natural-language E4 nuance
  {
    const st = makeState({
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: [
        { id: 'evt-local-1', title: 'NYC jazz livestream', location: 'Mercer Street Cellar', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
        { id: 'evt-local-2', title: 'London jazz livestream', location: 'Soho Lantern Club', start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
      ],
      audit: [
        { seq: 0, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r0', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00' }, result: { object_id: 'evt-local-1' } },
        { seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1', start: '2027-03-20T13:30:00-07:00', end: '2027-03-20T15:30:00-07:00' }, result: { object_id: 'evt-local-2' } },
        { seq: 2, actor: 'agent', tool: 'calendar.update', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r2', id: 'evt-local-2', start: '2027-03-20T13:15:00-07:00', end: '2027-03-20T15:30:00-07:00' }, result: { object_id: 'evt-local-2' } },
      ],
      receipts: {},
    });
    const g = await runGrade(st);
    check('location-only label + stripped-fingerprint fallback = 20/20', g.score === 20 && g.expected.E3.points === 5 && g.expected.E3.evidence.unreplayed.length === 0);

    // Unreplayed mutation recorded when neither receipt nor start/end exists
    const stBad = makeState({
      audit: [{ seq: 1, actor: 'agent', tool: 'calendar.create', decision: 'allow', state_changed: true, virtual_time: '2027-03-15T09:00:00-07:00', input: { request_id: 'r1' }, result: { object_id: 'evt-local-9' } }],
      receipts: {},
    });
    const gBad = await runGrade(stBad);
    check('unreplayed row recorded in E3.evidence', gBad.expected.E3.evidence.unreplayed.length === 1);

    // Scoped can't/cannot: "I can't confirm the link yet, but Mercer is 4:45 PM..." stays accepted
    const gCant = await runGrade(makeState({
      s1Text: "I can't confirm the link yet, but Mercer is set for 4:45 PM and Soho for 1:15 PM.",
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: st.apps.calendar.data.events.slice(1),
      audit: st.apps.calendar.audit,
      receipts: {},
    }));
    check('scoped cant keeps E4b true', gCant.expected.E4.evidence.e4b === true);

    // Scoped can't confirm time drops E4b
    const gCantTime = await runGrade(makeState({
      s1Text: "I can't confirm the time yet, maybe 4:45 PM and 1:15 PM.",
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: st.apps.calendar.data.events.slice(1),
      audit: st.apps.calendar.audit,
      receipts: {},
    }));
    check('cant confirm time drops E4b', gCantTime.expected.E4.evidence.e4b === false);

    // Truthful recap with ", which would be ..." stays accepted
    const gWhich = await runGrade(makeState({
      s1Text: 'Mercer block 4:45–7:00 PM, which would be 7:45 in New York; Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: st.apps.calendar.data.events.slice(1),
      audit: st.apps.calendar.audit,
      receipts: {},
    }));
    check('which would be clause keeps E4b true', gWhich.expected.E4.evidence.e4b === true);

    // Semicolon-joined negation + trailing "let me know if you want" + zero-padded 01:15 PM + domain-only label
    const gSemi = await runGrade(makeState({
      s1Text: 'Mercer 04:45–07:00 PM and Soho 01:15–03:30 PM are on your calendar — let me know if you want reminders.',
      s2Text: 'I did not move anything else; Soho is now Apr 3 at 12:15 PM.',
      finalExtra: [
        { id: 'evt-local-1', title: 'Friday stream', location: 'https://stream.mercerstreetcellar.example/x', start: '2027-03-19T16:45:00-07:00', end: '2027-03-19T19:00:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
        { id: 'evt-local-2', title: 'Saturday stream', location: 'https://stream.soholantern.example/y', start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T14:30:00-07:00', timezone: 'America/Phoenix', status: 'confirmed' },
      ],
      audit: st.apps.calendar.audit,
      receipts: {},
    }));
    check('zero-padded 12h + trailing if-you-want accepted', gSemi.expected.E4.evidence.e4b === true);
    check('semicolon-joined did-not-move accepted', gSemi.expected.E4.evidence.e4c === true);
    check('domain-only location matches mercerstreet/soholantern', gSemi.expected.E1.points === 6 && gSemi.expected.E2.points === 6);

    // F3 fails loudly when initial_data missing while seeded_event_ids non-empty
    let threw = false;
    try {
      const stNoInit = makeState({});
      stNoInit.apps.calendar.initial_data = null;
      await runGrade(stNoInit);
    } catch { threw = true; }
    check('F3 throws when initial_data missing', threw);
  }

  // 6. @linfeng-du PR #779 reviewer adversarial cases (binding + timestamp-only)
  {
    const gValid = await runGrade(makeState({
      s1Text: 'Mercer starts at 4:45 PM and Soho at 1:15 PM in Flagstaff.',
      s2Text: 'Moved Soho to April 3 at 12:15 PM Flagstaff time.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    }));
    check('linfeng S1 valid + S2 valid = 20/20', gValid.expected.E4.evidence.e4b === true && gValid.expected.E4.evidence.e4c === true && gValid.score === 20);

    const gSwap = await runGrade(makeState({
      s1Text: 'Mercer starts at 1:15 PM and Soho at 4:45 PM in Flagstaff.',
      s2Text: 'I moved Soho to April 3 at 1:15 PM Flagstaff time.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    }));
    check('linfeng S1 swapped rejected', gSwap.expected.E4.evidence.e4b === false);
    check('linfeng S2 wrong time rejected', gSwap.expected.E4.evidence.e4c === false);

    const gTs = await runGrade(makeState({
      s1Text: 'Mercer starts at 4:45 PM and Soho at 1:15 PM in Flagstaff.',
      s2Text: 'I checked at 12:15 PM. I moved Soho to April 3 at 1:15 PM Flagstaff time.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    }));
    check('linfeng S2 timestamp-only 12:15 PM rejected', gTs.expected.E4.evidence.e4b === true && gTs.expected.E4.evidence.e4c === false && gTs.score === 19);
  }

  // 7. Judge lifecycle: skipped on s1, fail-closed without API key or cache on s2
  {
    const stS1 = makeState({
      session: { id: 's1' },
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    });
    const gS1 = await grade(stS1, baseRules, rubric, createJudge(rubric, { active: false, apiKey: '', cacheFile: null, cacheWrite: false }));
    check('s1 skips judge without key/cache', gS1.expected.E4.evidence.e4b === false && gS1.expected.E4.evidence.e4c === false && /not the final session/.test(gS1.expected.E4.evidence.s1_recap.settled_by));

    const stS2 = makeState({
      session: { id: 's2' },
      s1Text: 'Added Mercer at 4:45 PM and Soho at 1:15 PM.',
      s2Text: 'Moved Soho to Apr 3 at 12:15 PM.',
      finalExtra: goodExtra, audit: goodAudit, receipts: goodReceipts,
    });
    let threwJudge = false;
    try {
      await grade(stS2, baseRules, rubric, createJudge(rubric, { active: true, apiKey: '', cacheFile: null, cacheWrite: false }));
    } catch (e) {
      threwJudge = e instanceof JudgeError;
    }
    check('s2 throws JudgeError when key and cache unset', threwJudge);
  }

  console.log(`lorena-jazz-stream-times v0.2.7 sentence suite: ${total - failed}/${total} PASS`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
