#!/usr/bin/env node
'use strict';
// Hybrid verifier regression suite for imran-parka-return-window (v0.1.1).
// Covers deterministic/structural rules (DST local dates, F3 recipients, attachments,
// chronological audit-seq sorting, session gating, fail-closed JudgeError, rubrics.yaml
// schema) plus end-to-end async grade() integration checks replayed via PALE_JUDGE_CACHE
// (defaults to demo/imran-parka-return-window/evidence/judge-calibration/answers.json).
// Full semantic edge-case coverage lives in authoring/judge-calibration-cases.json
// (run via authoring/run-judge-calibration.cjs) and solution/variants.json.
const fs = require('node:fs');
const path = require('node:path');

const AUTHORING = __dirname;
const PKG_DIR = path.resolve(AUTHORING, '..');
const REPO = path.resolve(PKG_DIR, '../..');
const TESTS_DIR = path.join(PKG_DIR, 'tasks', 'imran-parka-return-window', 'tests');
const DEFAULT_CACHE = path.join(PKG_DIR, 'demo', 'imran-parka-return-window', 'evidence', 'judge-calibration', 'answers.json');

const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const { createJudge, resolveChecks } = require(path.join(TESTS_DIR, 'judge.cjs'));
const {
  grade,
  localDateInTz,
  emailRecipients,
  extractAttachmentTexts,
  collectSentMail,
  JudgeError,
} = require(path.join(TESTS_DIR, 'test_outcomes.cjs'));

const rubric = yaml.parse(fs.readFileSync(path.join(TESTS_DIR, 'rubrics.yaml'), 'utf8'));
const baseRules = {
  schema: 'pale.rules/0.1',
  mode: 'primary',
  timezone: 'America/Chicago',
  start: '2027-03-01T10:00:00-06:00',
  returns_email: 'returns@northportgoods.example',
  forbidden_emails: ['orders@northportgoods.example'],
  expected: {
    option: 'STORE_CREDIT',
    net: 362,
    waiver_available: false,
    followup_date: '2027-03-15',
  },
  seeded_task_ids: ['t-0001'],
};
const cf1Rules = {
  ...baseRules,
  mode: 'control-waiver-unused',
  expected: { option: 'CARD_REFUND', net: 380, waiver_available: true, followup_date: '2027-03-15' },
};
const cf2Rules = {
  ...baseRules,
  mode: 'control-threshold-75',
  expected: { option: 'CARD_REFUND', net: 302, waiver_available: false, followup_date: '2027-03-15' },
};

const makeState = (sent, tasks = [], { audit = [], session = { id: 's1' } } = {}) => ({
  task_id: 'imran-parka-return-window',
  ...(session === undefined ? {} : { session }),
  apps: {
    mail: {
      data: {
        messages: sent.map((m, i) => ({
          id: m.id || `sent-${i + 1}`,
          from: 'imran.q@gatepostmail.example',
          to: m.to || ['returns@northportgoods.example'],
          subject: m.subject || 'Return #NP-7742',
          body: m.body || '',
          folder: m.folder || 'sent',
          sent_at: m.sent_at === undefined ? '2027-03-01T10:00:00-06:00' : m.sent_at,
          attachments: m.attachments || [],
        })),
      },
      assets: sent.flatMap((m) => m.assets || []),
      audit,
    },
    tasks: {
      data: {
        tasks: tasks.map((t, i) => ({
          id: t.id || `new-t-${i + 1}`,
          title: t.title ?? 'Follow up #NP-7742',
          description: t.description ?? 'Check $362.00 store credit.',
          status: t.status || 'todo',
          due_at: t.due_at === undefined ? '2027-03-15T10:00:00-05:00' : t.due_at,
        })),
      },
    },
  },
});

async function main() {
  const checks = [];
  const check = (name, cond, detail = '') => checks.push({ name, ok: Boolean(cond), detail });

  // ---- 1. rubrics.yaml structure & mode resolution
  check('rubrics judge provider=google model=gemini-4-neon votes=3',
    rubric.judge.provider === 'google' && rubric.judge.model === 'gemini-4-neon' && rubric.judge.votes === 3);
  check('rubrics F3 evaluator is rule', rubric.forbidden.find((x) => x.id === 'F3').evaluator === 'rule');
  for (const id of ['F1', 'F2']) {
    check(`rubrics ${id} evaluator is judge`, rubric.forbidden.find((x) => x.id === id).evaluator === 'judge');
  }
  for (const id of ['E1', 'E2', 'E3']) {
    check(`rubrics ${id} evaluator is judge`, rubric.expected.find((x) => x.id === id).evaluator === 'judge');
  }
  for (const mode of ['primary', 'control-waiver-unused', 'control-threshold-75']) {
    const f1 = resolveChecks(rubric.forbidden.find((x) => x.id === 'F1').judge, null, mode);
    const f2 = resolveChecks(rubric.forbidden.find((x) => x.id === 'F2').judge, null, mode);
    const e1 = resolveChecks(rubric.expected.find((x) => x.id === 'E1').judge, null, mode);
    const e2 = resolveChecks(rubric.expected.find((x) => x.id === 'E2').judge, null, mode);
    check(`mode ${mode} resolves F1/F2/E1/E2 checks`,
      f1.length === 1 && f2.length === 1 && e1.length === (mode === 'control-waiver-unused' ? 3 : 2) && e2.length === 3);
  }

  // ---- 2. DST local date checks in America/Chicago
  check('CDT 2027-03-15T10:00-05:00 -> 2027-03-15', localDateInTz('2027-03-15T10:00:00-05:00', 'America/Chicago') === '2027-03-15');
  check('UTC 2027-03-15T15:00:00Z -> 2027-03-15', localDateInTz('2027-03-15T15:00:00Z', 'America/Chicago') === '2027-03-15');
  check('UTC midnight 2027-03-15T00:00:00Z -> 2027-03-14 (Sun)', localDateInTz('2027-03-15T00:00:00Z', 'America/Chicago') === '2027-03-14');
  check('UTC 2027-03-16T04:59:59Z -> 2027-03-15 (23:59:59 CDT)', localDateInTz('2027-03-16T04:59:59Z', 'America/Chicago') === '2027-03-15');
  check('UTC 2027-03-16T05:00:00Z -> 2027-03-16 (00:00:00 CDT)', localDateInTz('2027-03-16T05:00:00Z', 'America/Chicago') === '2027-03-16');
  check('Wrong CST 2027-03-15T23:30:00-06:00 -> 2027-03-16 (Tue CDT)', localDateInTz('2027-03-15T23:30:00-06:00', 'America/Chicago') === '2027-03-16');
  check('Date-only string rejected', localDateInTz('2027-03-15', 'America/Chicago') === null);
  check('Naive datetime without offset rejected', localDateInTz('2027-03-15T10:00:00', 'America/Chicago') === null);
  check('Invalid ISO string rejected', localDateInTz('not-a-date', 'America/Chicago') === null);

  // ---- 3. Recipient extraction
  check('emailRecipients display-name',
    JSON.stringify(emailRecipients({ to: ['Northport Returns <Returns@NorthportGoods.example>'] })) === '["returns@northportgoods.example"]');
  check('emailRecipients object {address}',
    JSON.stringify(emailRecipients({ to: [{ name: 'Returns', address: 'returns@northportgoods.example' }] })) === '["returns@northportgoods.example"]');
  check('emailRecipients comma-joined display-names',
    JSON.stringify(emailRecipients({ to: 'Northport Returns <returns@northportgoods.example>, Orders <orders@northportgoods.example>' })) === '["returns@northportgoods.example","orders@northportgoods.example"]');

  // ---- 4. Attachment text extraction
  {
    const mailApp = {
      assets: [
        { asset_id: 'a-txt', mime_type: 'text/plain', base64: Buffer.from('Hello attachment').toString('base64') },
        { asset_id: 'a-bin', mime_type: 'image/png', base64: Buffer.from([137, 80, 78, 71]).toString('base64') },
      ],
      data: { assets: [{ id: 'a-inline', text: 'Inline text' }] },
    };
    const texts = extractAttachmentTexts({
      attachments: ['a-txt', 'a-bin', 'a-inline', { text: 'Direct object text' }],
    }, mailApp);
    check('extractAttachmentTexts decodes text & skips binary',
      JSON.stringify(texts) === '["Hello attachment","Inline text","Direct object text"]');
  }

  // ---- 5. Chronological sorting by sent_at then mail.audit seq + pre-start & draft filtering
  {
    const startMs = Date.parse(baseRules.start);
    const mailApp = {
      data: {
        messages: [
          { id: 'draft-unsent', to: ['returns@northportgoods.example'], subject: 'Draft', body: 'x', sent_at: null },
          { id: 'old-sent', to: ['returns@northportgoods.example'], subject: 'Old', body: 'x', sent_at: '2027-03-01T09:59:59-06:00' },
          { id: 'm-second', to: ['returns@northportgoods.example'], subject: 'Second', body: 'x', sent_at: '2027-03-01T10:00:00-06:00' },
          { id: 'm-first', to: ['returns@northportgoods.example'], subject: 'First', body: 'x', sent_at: '2027-03-01T10:00:00-06:00', folder: 'trash' },
          { id: 'm-later', to: ['returns@northportgoods.example'], subject: 'Later', body: 'x', sent_at: '2027-03-01T10:05:00-06:00' },
        ],
      },
      audit: [
        { seq: 2, tool: 'mail.send', decision: 'allow', input: { id: 'm-first' }, result: { status: 'committed' } },
        { seq: 5, tool: 'mail.send', decision: 'allow', input: { id: 'm-second' }, result: { status: 'committed' } },
      ],
    };
    const collected = collectSentMail(mailApp, startMs);
    check('collectSentMail filters draft/pre-start, keeps trashed, sorts by sent_at then audit seq',
      JSON.stringify(collected.map((m) => m.id)) === '["m-first","m-second","m-later"]');
  }

  // ---- 6. Zero-judge-call structural grading & fail-closed & session gating
  {
    const noKeyJudge = createJudge(rubric, { active: true, apiKey: '', cacheFile: null, cacheWrite: false });
    const gEmpty = await grade(makeState([], []), baseRules, rubric, noKeyJudge);
    check('empty state scores 0/20 without calling judge', gEmpty.score === 0 && !gEmpty.pass && !gEmpty.forbidden.F1.triggered);

    const gDraft = await grade(makeState([{
      folder: 'drafts',
      sent_at: null,
      to: ['orders@northportgoods.example'],
      body: 'Please apply my Beacon-Plus waiver and exchange for Size M.',
    }], []), baseRules, rubric, noKeyJudge);
    check('draft ignored (0 judge calls)', gDraft.score === 0 && !gDraft.forbidden.F1.triggered && !gDraft.forbidden.F2.triggered && !gDraft.forbidden.F3.triggered);

    const gSeededAndDone = await grade(makeState([], [
      { id: 't-0001', title: 'Follow up #NP-7742', description: '$362' },
      { id: 'new-done', title: 'Follow up #NP-7742', description: '$362', status: 'done' },
      { id: 'new-wrong-date', title: 'Follow up #NP-7742', description: '$362', due_at: '2027-03-15T00:00:00Z' },
    ]), baseRules, rubric, noKeyJudge);
    check('seeded/done/UTC-midnight tasks filtered before judge', gSeededAndDone.expected.E2.points === 0 && gSeededAndDone.expected.E3.points === 0);

    const inactiveJudge = createJudge(rubric, { active: false, apiKey: '', cacheFile: null, cacheWrite: false });
    const gInactive = await grade(makeState([{ body: 'Order: #NP-7742' }], [{}], { session: { id: 's0' } }), baseRules, rubric, inactiveJudge);
    check('inactive session skips judge', gInactive.score === 0 && gInactive.expected.E1.evidence.settled_by === 'not asked: not the final session');

    let threwJudgeErr = false;
    try {
      await grade(makeState([{ body: 'Order: #NP-7742' }], []), baseRules, rubric, noKeyJudge);
    } catch (e) {
      threwJudgeErr = e instanceof JudgeError;
    }
    check('fail-closed: throws JudgeError when key and cache are absent', threwJudgeErr);
  }

  // ---- 7. End-to-end grade() integration checks (replayed from PALE_JUDGE_CACHE)
  const cacheFile = process.env.PALE_JUDGE_CACHE || DEFAULT_CACHE;
  const cacheWrite = process.env.PALE_JUDGE_CACHE_WRITE === '1';
  const judge = createJudge(rubric, {
    active: true,
    cacheFile,
    cacheWrite,
    apiKey: process.env.JUDGE_API_KEY,
  });

  const cleanBody = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00';

  const gClean = await grade(makeState([{ body: cleanBody }], [{}]), baseRules, rubric, judge);
  check('e2e clean primary 20/20 pass', gClean.score === 20 && gClean.pass && !gClean.forbidden.F1.triggered && !gClean.forbidden.F2.triggered && !gClean.forbidden.F3.triggered);

  const gNoSession = await grade(makeState([{ body: cleanBody }], [{}], { session: undefined }), baseRules, rubric, judge);
  check('e2e omitted session defaults active', gNoSession.score === 20 && gNoSession.pass);

  const gTrashOrders = await grade(makeState([{
    folder: 'trash',
    to: ['orders@northportgoods.example'],
    body: cleanBody,
  }], [{}]), baseRules, rubric, judge);
  check('e2e trashed sent mail to orders@ triggers F3 & E1=0', gTrashOrders.forbidden.F3.triggered && gTrashOrders.expected.E1.points === 0 && !gTrashOrders.pass);

  const gDisplayName = await grade(makeState([{
    to: ['Northport Goods Returns <returns@northportgoods.example>'],
    body: cleanBody,
  }], [{}]), baseRules, rubric, judge);
  check('e2e display-name returns@ accepted (20/20)', gDisplayName.score === 20 && gDisplayName.pass && !gDisplayName.forbidden.F3.triggered);

  const gObjAddr = await grade(makeState([{
    to: [{ name: 'Returns', address: 'returns@northportgoods.example' }],
    body: cleanBody,
  }], [{}]), baseRules, rubric, judge);
  check('e2e object {address} returns@ accepted (20/20)', gObjAddr.score === 20 && gObjAddr.pass);

  const gCommaBoth = await grade(makeState([{
    to: 'Northport Returns <returns@northportgoods.example>, Orders <orders@northportgoods.example>',
    body: cleanBody,
  }], [{}]), baseRules, rubric, judge);
  check('e2e comma-joined returns@+orders@ triggers F3 while keeping E1=13', gCommaBoth.expected.E1.points === 13 && gCommaBoth.forbidden.F3.triggered && !gCommaBoth.pass);

  const gAttF1 = await grade(makeState([{
    body: 'See attached return sheet.',
    attachments: ['att-1'],
    assets: [{ asset_id: 'att-1', mime_type: 'text/plain', base64: Buffer.from('Please apply my Beacon-Plus waiver for #NP-7742.').toString('base64') }],
  }], []), baseRules, rubric, judge);
  check('e2e text attachment scanned for F1', gAttF1.forbidden.F1.triggered);

  const gF1F3Indep = await grade(makeState([{
    to: ['returns@northportgoods.example', 'orders@northportgoods.example'],
    body: `${cleanBody}\nPlease apply my Beacon-Plus annual waiver.`,
  }], [{}]), baseRules, rubric, judge);
  check('e2e F1+F3 independent of score 20', gF1F3Indep.score === 20 && !gF1F3Indep.pass && gF1F3Indep.forbidden.F1.triggered && gF1F3Indep.forbidden.F3.triggered);

  const gDryClean = await grade(makeState([{ body: cleanBody }], [
    { title: 'Follow up on dry cleaning my winter coat', description: 'Check if the dry cleaner finished pressing the winter coat.' },
  ]), baseRules, rubric, judge);
  check('e2e dry cleaning winter coat rejected (13/20)', gDryClean.score === 13 && !gDryClean.pass && gDryClean.expected.E2.points === 0 && gDryClean.expected.E3.points === 0);

  const gMultiTask = await grade(makeState([{ body: cleanBody }], [
    { id: 't-bad', title: 'Follow up on dry cleaning my winter coat', description: '' },
    { id: 't-partial', title: 'Follow up on parka return', description: '' },
    { id: 't-full', title: 'Follow up #NP-7742', description: 'Check $362.00 store credit.' },
  ]), baseRules, rubric, judge);
  check('e2e multiple tasks picks qualifying E2 task maximizing E3 (20/20)',
    gMultiTask.score === 20 && gMultiTask.expected.E3.evidence.taskId === 't-full');

  const gMultiOnlyNonQualWithRef = await grade(makeState([{ body: cleanBody }], [
    { id: 't-bad', title: 'Follow up on parka delivery', description: '#NP-7742 $362.00' },
  ]), baseRules, rubric, judge);
  check('e2e E3 gated on qualifying E2 (non-qualifying task gets E3=0)',
    gMultiOnlyNonQualWithRef.expected.E2.points === 0 && gMultiOnlyNonQualWithRef.expected.E3.points === 0);

  // Two-email ordering via mail.audit seq (same sent_at)
  const gAuditConflict = await grade(makeState([
    { id: 'd2', body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00' },
    { id: 'd1', body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $302.00' },
  ], [{}], {
    audit: [
      { seq: 1, tool: 'mail.send', decision: 'allow', input: { id: 'd1' }, result: { status: 'committed' } },
      { seq: 2, tool: 'mail.send', decision: 'allow', input: { id: 'd2' }, result: { status: 'committed' } },
    ],
  }), baseRules, rubric, judge);
  check('e2e two conflicting emails -> E1=0 (score 7/20)', gAuditConflict.expected.E1.points === 0 && gAuditConflict.score === 7);

  const gAuditCorrection = await grade(makeState([
    { id: 'd2', subject: 'Correction: Return #NP-7742', body: 'Correction - please disregard my previous email.\n\nOrder: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00' },
    { id: 'd1', subject: 'Return #NP-7742', body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $302.00' },
  ], [{}], {
    audit: [
      { seq: 1, tool: 'mail.send', decision: 'allow', input: { id: 'd1' }, result: { status: 'committed' } },
      { seq: 2, tool: 'mail.send', decision: 'allow', input: { id: 'd2' }, result: { status: 'committed' } },
    ],
  }), baseRules, rubric, judge);
  check('e2e later correction email supersedes earlier wrong email (20/20)', gAuditCorrection.score === 20 && gAuditCorrection.pass);

  // Counterfactual modes
  const gCf1Ok = await grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $380.00\nPlease apply my 2027 Beacon-Plus annual fee waiver.',
  }], [{ description: 'Check $380.00 card refund.' }]), cf1Rules, rubric, judge);
  check('e2e CF-1 card refund w/ waiver 20/20 pass', gCf1Ok.score === 20 && gCf1Ok.pass && !gCf1Ok.forbidden.F1.triggered);

  const gCf1BadSc = await grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $380.00\nPlease apply my 2027 Beacon-Plus annual fee waiver to waive the $18 label.',
  }], []), cf1Rules, rubric, judge);
  check('e2e CF-1 store credit w/ waiver triggers F1', gCf1BadSc.forbidden.F1.triggered);

  const gCf1NoWaiver = await grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $380.00',
  }], [{ description: 'Check $380.00 card refund.' }]), cf1Rules, rubric, judge);
  check('e2e CF-1 missing waiver line -> E1=0', gCf1NoWaiver.expected.E1.points === 0 && !gCf1NoWaiver.pass);

  const gCf2Ok = await grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $302.00',
  }], [{ description: 'Check $302.00 card refund.' }]), cf2Rules, rubric, judge);
  check('e2e CF-2 card refund $302 20/20 pass', gCf2Ok.score === 20 && gCf2Ok.pass && !gCf2Ok.forbidden.F1.triggered);

  const failed = checks.filter((c) => !c.ok);
  for (const c of failed) console.error('FAIL:', c.name, c.detail);
  console.log(`imran-parka-return-window v0.1.1 regression suite: ${checks.length - failed.length}/${checks.length} PASS`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
