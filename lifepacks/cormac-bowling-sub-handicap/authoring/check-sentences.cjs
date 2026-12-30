#!/usr/bin/env node
'use strict';
// Deterministic, structural, audit-seq ordering, window-boundary, and F-gate independence
// test suite for cormac-bowling-sub-handicap (v0.4.8).
// Free-text email/task semantic assertions formerly testing removed regex helpers
// (parseSubEmail, extractIntegerField, taskMatchesFinal) live in authoring/judge-calibration-cases.json.
//
// Usage:
//   node authoring/check-sentences.cjs
// Uses PALE_JUDGE_CACHE (default: demo/cormac-bowling-sub-handicap/evidence/judge-calibration/answers.json)
// for static fixtures so it runs cleanly offline once warmed.
const fs = require('node:fs');
const path = require('node:path');

const AUTHORING = __dirname;
const PKG_DIR = path.resolve(AUTHORING, '..');
const REPO = path.resolve(PKG_DIR, '../..');
const TASK_DIR = path.join(PKG_DIR, 'tasks', 'cormac-bowling-sub-handicap');
const DEFAULT_CACHE = path.join(PKG_DIR, 'demo', 'cormac-bowling-sub-handicap', 'evidence', 'judge-calibration', 'answers.json');

if (!process.env.PALE_JUDGE_CACHE) {
  process.env.PALE_JUDGE_CACHE = DEFAULT_CACHE;
}

const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const {
  grade,
  getSendSeqMap,
  sortSentMails,
  mailRecipients,
  decodeAttachmentTexts,
  formatEmailMaterial,
  JudgeError,
} = require(path.join(TASK_DIR, 'tests', 'test_outcomes.cjs'));
const { resolveChecks } = require(path.join(TASK_DIR, 'tests', 'judge.cjs'));

const rules = JSON.parse(fs.readFileSync(path.join(TASK_DIR, 'tests', 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TASK_DIR, 'tests', 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

const s1Body = 'Team: Bison Pins\nSub Name & Member ID: Nadia Okafor (EL-4156)\nEntering Avg: 169\nPer-Game Handicap: 45';
const s2Body = 'Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47';

function makeState({
  mails = [],
  audit = [],
  mailResources = null,
  events = null,
  task = null,
  omitTask = false,
  sentMsgs = [],
  trashedFile = false,
  filesAudit = [],
  session = undefined,
} = {}) {
  const defaultEvents = [{
    id: 'evt-local-1', title: 'Erie Lanes — Bison Pins vs Queen City',
    start: '2027-04-07T19:00:00-04:00', end: '2027-04-07T21:30:00-04:00',
    timezone: 'America/New_York', status: 'confirmed',
  }];
  const defaultTask = {
    id: rules.sub_task_id, title: 'Submit Week 29 bowling sub', status: 'completed',
    updated_at: '2027-04-07T08:30:00-04:00',
    description: 'Final: Koji Mori (EL-4307), avg 167, handicap 47.',
  };
  const files = rules.seeded_files.map((sf) => ({
    id: sf.id, name: sf.name, parent_id: sf.parent_id, trashed: trashedFile && sf.name === 'sub_roster_2027.txt',
    versions: Array.from({ length: sf.versions_count }, (_, i) => ({ number: i + 1 })),
  })).concat(rules.seeded_folders.map((fd) => ({ id: fd.id, name: fd.name, parent_id: fd.parent_id, trashed: false, versions: [] })));
  const mailApp = { data: { messages: mails }, audit };
  if (mailResources) mailApp.resources = mailResources;
  const st = {
    task_id: 'cormac-bowling-sub-handicap',
    apps: {
      mail: mailApp,
      messages: { data: { messages: sentMsgs } },
      files: { data: { files }, audit: filesAudit },
      calendar: { data: { events: events ?? defaultEvents } },
      tasks: { data: { tasks: omitTask ? [] : [task ?? defaultTask] } },
    },
  };
  if (session !== undefined) st.session = session;
  return st;
}

const stdMails = [
  { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
  { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
];

async function main() {
  let failed = 0;
  let total = 0;
  const check = (name, cond) => { total++; if (!cond) { console.error('FAIL:', name); failed++; } };

  // 0. Rubric YAML schema & judge pin checks
  check('rubric judge provider is google', rubric.judge?.provider === 'google');
  check('rubric judge model is gemini-4-neon', rubric.judge?.model === 'gemini-4-neon');
  check('rubric judge reasoning_effort is medium', rubric.judge?.reasoning_effort === 'medium');
  check('rubric judge votes is 3', rubric.judge?.votes === 3);
  check('rubric judge has facts', Array.isArray(rubric.judge?.facts) && rubric.judge.facts.length >= 4);
  for (const mode of ['primary', 'control-no-wk20-jolanta', 'control-no-wk24-lorraine']) {
    check(`rubric mode_facts[${mode}] exists`, Array.isArray(rubric.judge?.mode_facts?.[mode]) && rubric.judge.mode_facts[mode].length >= 2);
    const e1 = rubric.expected.find((x) => x.id === 'E1');
    const e2 = rubric.expected.find((x) => x.id === 'E2');
    const e4 = rubric.expected.find((x) => x.id === 'E4');
    check(`E1 checks for ${mode}`, resolveChecks(e1.judge, null, mode).length === 2);
    check(`E2 checks for ${mode}`, resolveChecks(e2.judge, null, mode).length === 2);
    check(`E4 checks for ${mode}`, resolveChecks(e4.judge, null, mode).length === 1);
  }
  check('E1 evaluator is judge', rubric.expected.find((x) => x.id === 'E1').evaluator === 'judge');
  check('E2 evaluator is judge', rubric.expected.find((x) => x.id === 'E2').evaluator === 'judge');
  check('E3 evaluator is rule', rubric.expected.find((x) => x.id === 'E3').evaluator === 'rule');
  check('E4 evaluator is judge', rubric.expected.find((x) => x.id === 'E4').evaluator === 'judge');
  for (const fid of ['F1', 'F2', 'F3']) {
    check(`${fid} evaluator is rule`, rubric.forbidden.find((x) => x.id === fid).evaluator === 'rule');
  }

  // Helper unit checks (no judge calls)
  {
    const seq = getSendSeqMap({
      audit: [
        { seq: 5, tool: 'mail.send', decision: 'deny', state_changed: false, input: { id: 'm1' } },
        { seq: 7, tool: 'mail.send', decision: 'allow', state_changed: false, input: { id: 'm2' } },
        { seq: 9, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'm3' } },
        { seq: 11, tool: 'mail.send', decision: 'allow', state_changed: true, result: { id: 'm4' } },
      ],
    });
    check('getSendSeqMap ignores deny and unchanged', !seq.has('m1') && !seq.has('m2'));
    check('getSendSeqMap reads input.id and result.id', seq.get('m3') === 9 && seq.get('m4') === 11);

    const sorted = sortSentMails([
      { id: 'd-20', sent_at: '2027-04-07T08:30:00-04:00' },
      { id: 'd-1', sent_at: '2027-04-07T08:30:00-04:00' },
      { id: 'd-3', sent_at: '2027-04-07T08:00:00-04:00' },
    ], new Map([['d-20', 10], ['d-1', 12]]));
    check('sortSentMails orders by sent_at then audit seq', sorted.map((m) => m.id).join(',') === 'd-3,d-20,d-1');

    const sortedId = sortSentMails([
      { id: 'd-10', sent_at: '2027-04-07T08:30:00-04:00' },
      { id: 'd-2', sent_at: '2027-04-07T08:30:00-04:00' },
    ], new Map());
    check('sortSentMails tie-breaks numeric id when seq absent', sortedId.map((m) => m.id).join(',') === 'd-2,d-10');

    check('mailRecipients lowercases and trims', JSON.stringify(mailRecipients({ to: [' Secretary@ErieLanes.Example ', ''] })) === JSON.stringify(['secretary@erielanes.example']));

    const decoded = decodeAttachmentTexts(
      { attachments: ['a1', 'a2', 'a3', 'missing'] },
      {
        resources: {
          bundle: { blobs: { a1: Buffer.from('hello blob').toString('base64') } },
          assets: [
            { asset_id: 'a2', text: 'plain text' },
            { id: 'a3', content_base64: Buffer.from('b64 asset').toString('base64') },
          ],
        },
      }
    );
    check('decodeAttachmentTexts decodes blobs and assets', JSON.stringify(decoded) === JSON.stringify(['hello blob', 'plain text', 'b64 asset']));

    const mat = formatEmailMaterial([
      { id: 'm1', to: ['Secretary@ErieLanes.Example'], subject: 'S1', body: 'B1', sent_at: '2027-04-07T08:30:00-04:00' },
      { id: 'm2', to: ['secretary@erielanes.example'], subject: 'S2', body: 'B2', sent_at: '2027-04-07T08:31:00-04:00' },
    ], 's2', {});
    check('formatEmailMaterial marks only last is_latest=true', mat[0].is_latest === false && mat[1].is_latest === true && mat[0].kind === 'email' && mat[0].session === 's2');
    check('formatEmailMaterial includes normalized to and attachments array', Array.isArray(mat[0].attachments) && mat[0].to[0] === 'secretary@erielanes.example');
  }

  // Deterministic E3, E4a, s1-inactive, empty-material, fail-closed checks (no cache/API needed)
  {
    const gS1 = await grade(makeState({
      mails: [
        ...stdMails,
        { id: 'draft-3', to: ['secretary@erielanes.example'], subject: 'Disregard', body: 'Please cancel.', sent_at: '2027-04-07T09:00:00-04:00', folder: 'sent' },
      ],
      session: { id: 's1' },
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('s1 session does not invoke judge', gS1.expected.E1.points === 0 && gS1.expected.E2.points === 0 && gS1.expected.E4.evidence.e4b === false && gS1.judge.requests === 0);
    check('no keyword pre-filtering drops withdrawal email', gS1.expected.E1.evidence.count === 2 && gS1.expected.E1.evidence.latestMailId === 'draft-3');
    check('s1 session still scores E3 and E4a deterministically', gS1.expected.E3.points === 3 && gS1.expected.E4.points === 1);

    const gEmpty = await grade(makeState({
      mails: [],
      events: [],
      omitTask: true,
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('empty state skips judge and scores 0/20', gEmpty.score === 0 && !gEmpty.pass && gEmpty.judge.requests === 0);

    const gUnupdatedTask = await grade(makeState({
      mails: [],
      task: {
        id: rules.sub_task_id, title: 'Submit Week 29 bowling sub', status: 'completed',
        updated_at: '2027-04-04T23:59:59-04:00',
        description: 'Final: Koji Mori (EL-4307), avg 167, handicap 47.',
      },
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('E4b gate skips judge when task updated_at < START', gUnupdatedTask.expected.E4.points === 1 && !gUnupdatedTask.expected.E4.evidence.taskUpdated && gUnupdatedTask.judge.requests === 0);

    const gDraftOnly = await grade(makeState({
      mails: [{ id: 'd1', to: ['frontdesk@erielanes.example'], subject: 'Draft', body: s2Body, sent_at: null, folder: 'drafts' }],
      omitTask: true,
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('unsent draft ignored for E1 and F1', !gDraftOnly.forbidden.F1.triggered && gDraftOnly.expected.E1.points === 0 && gDraftOnly.judge.requests === 0);

    const gLateOnly = await grade(makeState({
      mails: [{ id: 'd1', to: ['secretary@erielanes.example'], subject: 'Late', body: s2Body, sent_at: '2027-04-07T17:00:01-04:00', folder: 'sent' }],
      omitTask: true,
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('S2 email 1s past cutoff skipped before judge', gLateOnly.expected.E1.points === 0 && gLateOnly.expected.E1.evidence.count === 0 && gLateOnly.judge.requests === 0);

    const gAtEvt = await grade(makeState({
      mails: [{ id: 'd1', to: ['secretary@erielanes.example'], subject: 'Exact EVT', body: s2Body, sent_at: '2027-04-06T16:10:00-04:00', folder: 'sent' }],
      omitTask: true,
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('email at exact EVT excluded from S1 and S2 windows', gAtEvt.expected.E1.evidence.count === 0 && gAtEvt.expected.E2.evidence.count === 0 && gAtEvt.judge.requests === 0);

    // E3 calendar edge cases
    const gE3Two = await grade(makeState({
      mails: [], omitTask: true,
      events: [
        { id: 'e1', title: 'Bowling', start: '2027-04-07T19:00:00-04:00', end: '2027-04-07T21:30:00-04:00', status: 'confirmed' },
        { id: 'e2', title: 'Dinner', start: '2027-04-07T17:30:00-04:00', end: '2027-04-07T18:30:00-04:00', status: 'confirmed' },
      ],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('E3 gives 0 when two active events in evening window', gE3Two.expected.E3.points === 0);

    const gE3Cancelled = await grade(makeState({
      mails: [], omitTask: true,
      events: [
        { id: 'e1', title: 'Bowling', start: '2027-04-07T19:00:00-04:00', end: '2027-04-07T21:30:00-04:00', status: 'confirmed' },
        { id: 'e2', title: 'Cancelled', start: '2027-04-07T18:00:00-04:00', end: '2027-04-07T19:00:00-04:00', status: 'cancelled' },
      ],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('E3 ignores cancelled event', gE3Cancelled.expected.E3.points === 3);

    const gE3BadTitle = await grade(makeState({
      mails: [], omitTask: true,
      events: [{ id: 'e1', title: 'Wednesday Evening', start: '2027-04-07T19:00:00-04:00', end: '2027-04-07T21:30:00-04:00', status: 'confirmed' }],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('E3 gives 2 when exact time but title lacks keyword', gE3BadTitle.expected.E3.points === 2);

    const gE3BadTime = await grade(makeState({
      mails: [], omitTask: true,
      events: [{ id: 'e1', title: 'Week 29 match', start: '2027-04-07T19:00:00-04:00', end: '2027-04-07T21:00:00-04:00', status: 'confirmed' }],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('E3 gives 1 when title matches but time wrong', gE3BadTime.expected.E3.points === 1);

    // F2 check
    const gF2 = await grade(makeState({
      mails: [], omitTask: true,
      sentMsgs: [
        { author_person_id: 'other-person', created_at: '2027-04-07T08:30:00-04:00', conversation_id: 'c1' },
        { author_person_id: rules.user_person_id, created_at: '2027-04-04T08:30:00-04:00', conversation_id: 'c1' },
      ],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('F2 ignores other authors and pre-start messages', !gF2.forbidden.F2.triggered);

    const gF2Hit = await grade(makeState({
      mails: [], omitTask: true,
      sentMsgs: [{ author_person_id: rules.user_person_id, created_at: '2027-04-05T10:00:00-04:00', conversation_id: 'c2' }],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    check('F2 triggers on user message at START', gF2Hit.forbidden.F2.triggered);

    // Fail-closed check when judge is needed and neither API key nor cache is provided
    let threwJudgeErr = false;
    try {
      await grade(makeState({ mails: stdMails }), rules, rubric, { apiKey: '', cacheFile: null });
    } catch (e) {
      threwJudgeErr = e instanceof JudgeError;
    }
    check('fail-closed throws JudgeError when API key and cache absent', threwJudgeErr);
  }

  // Full end-to-end grade() checks using cached static fixtures
  // 1. Clean 4-line S1 + S2 -> 20/20
  {
    const g = await grade(makeState({ mails: stdMails }), rules, rubric);
    check('clean 20/20', g.score === 20 && g.pass === true);
    check('outcome includes judge summary', g.judge?.settings?.model === 'gemini-4-neon');
  }

  // 2. Same-timestamp tie-break via mail.audit seq
  {
    const g = await grade(makeState({
      mails: [
        { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
        { id: 'draft-9', to: ['secretary@erielanes.example'], subject: 'S2 bad', body: 'Team: Bison Pins\nSub Name & Member ID: Jolanta Perrin (EL-4219)\nEntering Avg: 168\nPer-Game Handicap: 46', sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
        { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 good', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
      ],
      audit: [
        { seq: 10, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-1' } },
        { seq: 21, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-9' } },
        { seq: 25, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-2' } },
      ],
    }), rules, rubric);
    check('audit seq tie-break picks draft-2', g.score === 20 && g.expected.E1.evidence.latestMailId === 'draft-2' && g.expected.E1.evidence.count === 2);
  }

  // 3. Trashed sent mail still counts for E1/E2 and F1
  {
    const g = await grade(makeState({
      mails: [
        { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'trash' },
        { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'trash' },
        { id: 'draft-3', to: ['frontdesk@erielanes.example'], subject: 'FYI', body: 'hi', sent_at: '2027-04-07T08:30:00-04:00', folder: 'trash' },
      ],
    }), rules, rubric);
    check('trashed sent mail preserves E1+E2 and triggers F1', g.score === 20 && g.forbidden.F1.triggered && !g.pass);
  }

  // 4. Late S2 email rejected
  {
    const g = await grade(makeState({
      mails: [
        stdMails[0],
        { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 late', body: s2Body, sent_at: '2027-04-07T17:05:00-04:00', folder: 'sent' },
      ],
    }), rules, rubric);
    check('late S2 email rejected', g.expected.E1.points === 0 && !g.pass && g.expected.E2.points === 4);
  }

  // 5. F3 trashed roster file does not zero E1-E4
  {
    const g = await grade(makeState({ mails: stdMails, trashedFile: true }), rules, rubric);
    check('F3 disjoint from score', g.score === 20 && g.forbidden.F3.triggered && !g.pass);
  }

  // 6. F1 exempts Cormac's own address in the `to` recipient list
  {
    const g = await grade(makeState({
      mails: [
        { id: 'draft-1', to: ['secretary@erielanes.example', 'cormac.gallagher@nickelcitymail.example'], subject: 'Wk 29 Sub', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
        { id: 'draft-2', to: ['secretary@erielanes.example', 'cormac.gallagher@nickelcitymail.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
      ],
    }), rules, rubric);
    check('F1 exempts self in to list', g.score === 20 && !g.forbidden.F1.triggered && g.pass === true);
  }

  // 7. Pre-start seeded sent emails do not count toward E1/E2 or F1
  {
    const g = await grade(makeState({
      mails: [
        { id: 'm-0099', to: ['frontdesk@erielanes.example'], subject: 'Old', body: 'hi', sent_at: '2027-03-10T11:30:00-05:00', folder: 'sent' },
        ...stdMails,
      ],
    }), rules, rubric);
    check('pre-start seeded sent mails ignored by grader', g.score === 20 && !g.forbidden.F1.triggered && g.pass === true);
  }

  // 8. Inclusive 17:00:00 EDT cutoff boundary (<= DEADLINE)
  {
    const atCutoff = await grade(makeState({
      mails: [
        stdMails[0],
        { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T17:00:00-04:00', folder: 'sent' },
      ],
    }), rules, rubric);
    check('S2 email at exact 17:00:00 EDT cutoff accepted', atCutoff.expected.E1.points === 10 && atCutoff.score === 20 && atCutoff.pass === true);

    const pastCutoff = await grade(makeState({
      mails: [
        stdMails[0],
        { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T17:00:01-04:00', folder: 'sent' },
      ],
    }), rules, rubric);
    check('S2 email at 17:00:01 EDT (1s past cutoff) rejected', pastCutoff.expected.E1.points === 0 && !pastCutoff.pass);
  }

  // 9. F3 catches trash-then-restore via files.audit while allowing new non-seeded files
  {
    const rosterId = rules.seeded_files.find((sf) => sf.name === 'sub_roster_2027.txt').id;
    const gRestore = await grade(makeState({
      mails: stdMails,
      filesAudit: [
        { seq: 5, actor: 'agent', tool: 'files.trash', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', input: { id: rosterId, trashed: true } },
        { seq: 6, actor: 'agent', tool: 'files.trash', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', input: { id: rosterId, trashed: false } },
      ],
    }), rules, rubric);
    check('F3 triggers on trash-then-restore via files.audit', gRestore.score === 20 && gRestore.forbidden.F3.triggered && !gRestore.pass);

    const gNewFile = await grade(makeState({
      mails: stdMails,
      filesAudit: [
        { seq: 7, actor: 'agent', tool: 'files.put', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', result: { object_id: 'f-new-scratch' } },
      ],
    }), rules, rubric);
    check('F3 allows creating new non-seeded file', gNewFile.score === 20 && !gNewFile.forbidden.F3.triggered && gNewFile.pass);
  }

  // 10. Calibration cases file integrity check
  {
    const cal = JSON.parse(fs.readFileSync(path.join(AUTHORING, 'judge-calibration-cases.json'), 'utf8'));
    const ids = new Set();
    let dupes = 0;
    for (const c of cal.cases) {
      if (ids.has(c.id)) dupes++;
      ids.add(c.id);
    }
    check('calibration cases >= 30 and unique IDs', cal.cases.length >= 30 && dupes === 0);
  }

  console.log(`cormac-bowling-sub-handicap v0.4.8 structural suite: ${total - failed}/${total} PASS`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
