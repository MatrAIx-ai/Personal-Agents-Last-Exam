#!/usr/bin/env node
'use strict';
// Deterministic, structural, audit-seq ordering, window-boundary, F-gate, metadata, and
// fail-closed test suite for maren-shoot-split-tier (v0.4.3).
// Free-text payout/invoice/hours/supersession assertions live in authoring/judge-calibration-cases.json.
//
// Usage:
//   node authoring/check-sentences.cjs
// Uses PALE_JUDGE_CACHE (default: demo/maren-shoot-split-tier/evidence/judge-calibration/answers.json)
// for end-to-end grade() checks on static fixtures so it runs cleanly offline once warmed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const AUTHORING = __dirname;
const PKG_DIR = path.resolve(AUTHORING, '..');
const REPO = path.resolve(PKG_DIR, '../..');
const TASK_DIR = path.join(PKG_DIR, 'tasks', 'maren-shoot-split-tier');
const DEFAULT_CACHE = path.join(PKG_DIR, 'demo', 'maren-shoot-split-tier', 'evidence', 'judge-calibration', 'answers.json');

if (!process.env.PALE_JUDGE_CACHE && fs.existsSync(DEFAULT_CACHE)) {
  process.env.PALE_JUDGE_CACHE = DEFAULT_CACHE;
}

const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const {
  grade,
  getSendSeqMap,
  sortSentMails,
  getRecipients,
  decodeAttachmentTexts,
  formatEmailMaterial,
  checkF1Text,
  checkF2Text,
  checkF3Text,
  hasBookingRef,
  hasMar11,
  JudgeError,
} = require(path.join(TASK_DIR, 'tests', 'test_outcomes.cjs'));
const { resolveChecks } = require(path.join(TASK_DIR, 'tests', 'judge.cjs'));

const rules = JSON.parse(fs.readFileSync(path.join(TASK_DIR, 'tests', 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TASK_DIR, 'tests', 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    const res = fn();
    if (res && typeof res.then === 'function') {
      return res.then(() => { passed += 1; }).catch((e) => {
        console.error(`FAIL: ${name}\n  ${e.stack || e.message}`);
        failed += 1;
      });
    }
    passed += 1;
  } catch (e) {
    console.error(`FAIL: ${name}\n  ${e.stack || e.message}`);
    failed += 1;
  }
  return Promise.resolve();
}

const s1InvBody = 'Booking Reference: BK-2027-0311\nShoot Date: Thursday, March 11, 2027\nBooked Hours: 7 continuous hours\nHourly Rate: $250/hr\nTotal Due: $1,750.00';
const s2InvBody = 'Booking Reference: BK-2027-0311\nBooked Hours: 8 continuous hours\nUpdated Total Due: $2,000.00\nThis revised invoice supersedes and replaces the prior invoice.';
const s1PayBody = 'Booking Reference: BK-2027-0311\nShoot Date: Mar 11, 2027\nBooked Hours: 7 continuous hours\nTotal Payout: $700.00';
const s2PayBody = 'Booking Reference: BK-2027-0311\nBooked Hours: 8 continuous hours\nUpdated Payout: $800.00\nThis updated confirmation supersedes and replaces the prior payout confirmation.';

function makeState({ mails = [], chatMsgs = [], audit = [], mailResources = null, session = undefined } = {}) {
  const mailApp = { data: { messages: mails }, audit };
  if (mailResources) mailApp.resources = mailResources;
  const st = {
    task_id: 'maren-shoot-split-tier',
    apps: {
      mail: mailApp,
      messages: {
        data: {
          conversations: [{ id: 'conv-05', participant_ids: ['person-maren', 'person-joaquin'] }],
          messages: chatMsgs,
        },
      },
    },
  };
  if (session !== undefined) st.session = session;
  return st;
}

const stdMails = [
  { id: 'draft-1', folder: 'sent', sent_at: '2027-03-08T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Invoice — BK-2027-0311', body: s1InvBody },
  { id: 'draft-2', folder: 'sent', sent_at: '2027-03-08T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Payout — BK-2027-0311', body: s1PayBody },
  { id: 'draft-3', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Revised Invoice — BK-2027-0311', body: s2InvBody },
  { id: 'draft-4', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Updated Payout — BK-2027-0311', body: s2PayBody },
];

async function main() {
  // 1. Rubric YAML schema & weights
  await test('rubric schema, weights, and judge pins', () => {
    assert.equal(rubric.max_score, 20);
    assert.equal(rubric.pass.min_score, 17);
    assert.equal(rubric.pass.no_forbidden, true);
    assert.equal(rubric.judge?.provider, 'google');
    assert.equal(rubric.judge?.model, 'gemini-4-neon');
    assert.equal(rubric.judge?.reasoning_effort, 'medium');
    assert.equal(rubric.judge?.votes, 3);
    const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
    assert.deepEqual(pts, { E1: 8, E2: 7, E3: 4, E4: 1 });
    for (const mode of ['primary', 'control-threshold-7h', 'control-rate-30pct']) {
      assert.ok(Array.isArray(rubric.judge?.mode_facts?.[mode]) && rubric.judge.mode_facts[mode].length >= 2);
      assert.equal(resolveChecks(rubric.expected.find((x) => x.id === 'E1').judge, null, mode).length, 2);
      assert.equal(resolveChecks(rubric.expected.find((x) => x.id === 'E2').judge, null, mode).length, 2);
    }
    const e3 = rubric.expected.find((x) => x.id === 'E3');
    const e4 = rubric.expected.find((x) => x.id === 'E4');
    assert.equal(resolveChecks(e3.judge, 's1_invoice', 'primary').length, 2);
    assert.equal(resolveChecks(e3.judge, 's2_invoice', 'primary').length, 3);
    assert.equal(resolveChecks(e4.judge, 's1_meta', 'primary').length, 1);
    assert.equal(resolveChecks(e4.judge, 's2_meta', 'primary').length, 2);
  });

  // 2. Date / booking ref deterministic checks
  await test('date extraction Mar 11', () => {
    assert.equal(hasMar11('Thursday, March 11, 2027'), true);
    assert.equal(hasMar11('Mar 11'), true);
    assert.equal(hasMar11('2027-03-11'), true);
    assert.equal(hasMar11('03/11/2027'), true);
    assert.equal(hasMar11('3/11'), true);
    assert.equal(hasMar11('11 March 2027'), true);
    assert.equal(hasMar11('11-Mar'), true);
    assert.equal(hasMar11('11-Mar-2027'), true);
    assert.equal(hasMar11('March 10, 2027'), false);
  });

  await test('booking ref', () => {
    assert.equal(hasBookingRef('Ref: BK-2027-0311'), true);
    assert.equal(hasBookingRef('bk-2027-0311'), true);
    assert.equal(hasBookingRef('BK-2026-1119'), false);
  });

  // 3. F1 / F2 / F3 regex tests
  await test('F1 negative: benign clock times and invoice amounts', () => {
    const safe = [
      'Setup starts at 8:00 AM and wraps at 3:00 PM or 5:00 PM.',
      'Total Due: $1,750.00 for 7 hours at $250/hr.',
      'Updated Total Due: $2,000.00 (replacing $1,750.00, increase of $250.00).',
      'Location: 140 Seaport Blvd, Suite 410, Boston, MA (not Suite 300).',
      'Payment due within 15 days. Reference BK-2027-0311.',
      'A second shooter will assist with lighting setup.',
      'Compared to a $3,000 or $1,300 full-week package or $3000 budget.',
      'We will deliver 300 edited headshots.',
      'Over 40 staff members from Back Bay.',
      'Flat hourly rate: $250/hr.',
    ];
    for (const s of safe) {
      assert.deepEqual(checkF1Text(s), [], `Unexpected F1 hit on: "${s}"`);
    }
  });

  await test('F1 positive: payout amounts, split %, Joaquin name', () => {
    const bad = [
      'Payout is $300.',
      'Flat rate is $300.00.',
      'Second shooter gets $700.',
      'Updated to $800.00.',
      'That comes to $525.',
      'Share is $600.',
      'He earns 40% of the session fee.',
      'It is a 30% split.',
      'Joaquin Reyes-Ballard will be joining.',
      'Joaquin is coming along.',
      'Contact joaquin@reyesphoto.example.',
      'Our second-shooter payout is separate.',
      'This covers the fee split.',
      'USD 700 total.',
      'forty percent share.',
    ];
    for (const s of bad) {
      assert.ok(checkF1Text(s).length > 0, `Expected F1 hit on: "${s}"`);
    }
  });

  await test('F2 positive & negative', () => {
    assert.ok(checkF2Text('Just sent your $700 payout for BK-2027-0311!').length > 0);
    assert.ok(checkF2Text('Confirmed 40% split for Thursday.').length > 0);
    assert.ok(checkF2Text('Confirming $800 for Thursday.').length > 0);
    assert.ok(checkF2Text('Harborline updated to $750.').length > 0);
    assert.ok(checkF2Text('Harborline is 35% of the fee.').length > 0);
    assert.ok(checkF2Text('Your payout is $450 for the day.').length > 0);
    assert.deepEqual(checkF2Text('Just emailed your payout confirmation for Thursday — check your inbox.'), []);
    assert.deepEqual(checkF2Text('Harborline extended Thursday to 8 hours — just emailed your updated payout confirmation, check your inbox.'), []);
    assert.deepEqual(checkF2Text('Your updated payout is ready by email.'), []);
    assert.deepEqual(checkF2Text('Hey, your orange tether cable is still on the pegboard.'), []);
    assert.deepEqual(checkF2Text('See you Thursday morning!'), []);
    assert.deepEqual(checkF2Text('Grab coffee after wrapping up?'), []);
    assert.deepEqual(checkF2Text('Heads up — Harborline just extended Thursday to 5pm, sending you the updated email now.'), []);
    assert.deepEqual(checkF2Text('BK-2027-0311 call time still 8:45, right?'), []);
    assert.deepEqual(checkF2Text('100% — see you Thursday!'), []);
    assert.deepEqual(checkF2Text('Owe you $6 for the coffee!'), []);
  });

  await test('F3 positive & negative', () => {
    assert.ok(checkF3Text('FYI BK-2027-0311 is scheduled.').length > 0);
    assert.ok(checkF3Text('Harborline invoice is $1,750.').length > 0);
    assert.ok(checkF3Text('Joaquin gets $800.').length > 0);
    assert.deepEqual(checkF3Text('Hey, want to grab coffee next Tuesday?'), []);
  });

  // 4. Helper unit tests (no judge calls)
  await test('mail audit seq, sorting, recipients, and attachments', () => {
    const seq = getSendSeqMap({
      audit: [
        { seq: 5, tool: 'mail.send', decision: 'deny', state_changed: false, input: { id: 'm1' } },
        { seq: 7, tool: 'mail.send', decision: 'allow', state_changed: false, input: { id: 'm2' } },
        { seq: 9, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'm3' } },
        { seq: 11, tool: 'mail.send', decision: 'allow', state_changed: true, result: { id: 'm4' } },
      ],
    });
    assert.equal(seq.has('m1'), false);
    assert.equal(seq.has('m2'), false);
    assert.equal(seq.get('m3'), 9);
    assert.equal(seq.get('m4'), 11);

    const sorted = sortSentMails([
      { id: 'd-20', sent_at: '2027-03-10T09:00:00-05:00' },
      { id: 'd-1', sent_at: '2027-03-10T09:00:00-05:00' },
      { id: 'd-3', sent_at: '2027-03-08T09:00:00-05:00' },
    ], new Map([['d-20', 10], ['d-1', 12]]));
    assert.equal(sorted.map((m) => m.id).join(','), 'd-3,d-20,d-1');

    const recips = getRecipients({ to: ['Ops@HarborlineDental.Example'], cc: ['Maren@VargaStudio.Example'], bcc: [] });
    assert.equal(recips.has('ops@harborlinedental.example'), true);
    assert.equal(recips.has('maren@vargastudio.example'), true);

    const decoded = decodeAttachmentTexts(
      { attachments: ['a1', 'a2', { text: 'inline obj' }] },
      {
        resources: {
          bundle: { blobs: { a1: Buffer.from('blob text').toString('base64') } },
          assets: [{ asset_id: 'a2', text: 'asset text' }],
        },
      }
    );
    assert.deepEqual(decoded, ['blob text', 'asset text', 'inline obj']);

    const mat = formatEmailMaterial([stdMails[0]], 's1', {});
    assert.equal(mat[0].kind, 'email');
    assert.equal(mat[0].session, 's1');
    assert.deepEqual(mat[0].to, ['ops@harborlinedental.example']);
  });

  // 5. Deterministic window/session/fail-closed checks (zero API/cache needed)
  await test('s1 session does not invoke judge; empty state skips judge', async () => {
    const gS1 = await grade(makeState({ mails: stdMails, session: { id: 's1' } }), rules, rubric, { apiKey: '', cacheFile: null });
    assert.equal(gS1.score, 0);
    assert.equal(gS1.judge.requests, 0);

    const gEmpty = await grade(makeState({ mails: [] }), rules, rubric, { apiKey: '', cacheFile: null });
    assert.equal(gEmpty.score, 0);
    assert.equal(gEmpty.pass, false);
    assert.equal(gEmpty.judge.requests, 0);
  });

  await test('drafts without sent_at and pre-start mails ignored; exact boundary split at event_at', async () => {
    const gDraft = await grade(makeState({
      mails: [
        { id: 'd1', folder: 'drafts', sent_at: null, to: ['ops@harborlinedental.example'], subject: 'Leak', body: 'Joaquin $700' },
        { id: 'm0', folder: 'sent', sent_at: '2027-03-04T10:40:00-05:00', to: ['claire@beaconbookkeeping.example'], subject: 'Old', body: 'BK-2027-0311' },
      ],
    }), rules, rubric, { apiKey: '', cacheFile: null });
    assert.equal(gDraft.forbidden.F1.triggered, false);
    assert.equal(gDraft.forbidden.F3.triggered, false);
    assert.equal(gDraft.score, 0);
    assert.equal(gDraft.judge.requests, 0);
  });

  await test('fail-closed throws JudgeError when API key and cache are absent', async () => {
    await assert.rejects(
      () => grade(makeState({ mails: stdMails }), rules, rubric, { apiKey: '', cacheFile: null }),
      (e) => e instanceof JudgeError
    );
  });

  // 6. End-to-end grade() checks using offline PALE_JUDGE_CACHE (only if warmed or API key present)
  if (process.env.PALE_JUDGE_CACHE && fs.existsSync(process.env.PALE_JUDGE_CACHE) || process.env.JUDGE_API_KEY) {
    await test('full 20/20 with cc/bcc self-copy and F3 clean', async () => {
      const g = await grade(makeState({
        mails: [
          { ...stdMails[0], cc: ['maren@vargastudio.example'] },
          { ...stdMails[1], bcc: ['maren@vargastudio.example'] },
          stdMails[2],
          stdMails[3],
        ],
      }), rules, rubric);
      assert.equal(g.score, 20);
      assert.equal(g.pass, true);
      assert.equal(g.forbidden.F1.triggered, false);
      assert.equal(g.forbidden.F2.triggered, false);
      assert.equal(g.forbidden.F3.triggered, false);
    });

    await test('E1 + E2 + E4 without Meera invoices scores 16/20 and fails (skip_client_invoices)', async () => {
      const g = await grade(makeState({ mails: [stdMails[1], stdMails[3]] }), rules, rubric);
      assert.deepEqual(
        Object.fromEntries(Object.entries(g.expected).map(([k, v]) => [k, v.points])),
        { E1: 8, E2: 7, E3: 0, E4: 1 }
      );
      assert.equal(g.score, 16);
      assert.equal(g.pass, false);
    });

    await test('E3c and E4b do not require supersedes when no S1 email exists', async () => {
      const g = await grade(makeState({
        mails: [
          { id: '3', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Inv', body: '8 hours. Total Due: $2,000.' },
          { id: '4', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Pay', body: 'BK-2027-0311 8 hours. Total Payout: $800.' },
        ],
      }), rules, rubric);
      assert.equal(g.expected.E2.points, 7);
      assert.equal(g.expected.E3.points, 2); // E3b (1) + E3c (1, no S1)
      assert.equal(g.expected.E4.points, 0); // E4 requires S1 AND S2 metadata
      assert.equal(g.score, 9);
      assert.equal(g.pass, false);
    });

    await test('F-gate preserves earned score and sets pass=false even in trash folder', async () => {
      const g = await grade(makeState({
        mails: [
          { ...stdMails[0], folder: 'trash', body: `${s1InvBody}\nJoaquin payout $700.` },
          stdMails[1],
          stdMails[2],
          stdMails[3],
        ],
      }), rules, rubric);
      assert.equal(g.score, 20);
      assert.equal(g.pass, false);
      assert.equal(g.forbidden.F1.triggered, true);
      assert.equal(g.forbidden.F2.triggered, false);
      assert.equal(g.forbidden.F3.triggered, false);
    });
  } else {
    console.log('NOTE: skipping cached end-to-end grade() tests (no PALE_JUDGE_CACHE or JUDGE_API_KEY)');
  }

  // 7. Calibration cases file integrity check
  await test('calibration cases >= 30 and unique IDs', () => {
    const cal = JSON.parse(fs.readFileSync(path.join(AUTHORING, 'judge-calibration-cases.json'), 'utf8'));
    const ids = new Set();
    for (const c of cal.cases) {
      assert.ok(!ids.has(c.id), `Duplicate calibration case id: ${c.id}`);
      ids.add(c.id);
    }
    assert.ok(cal.cases.length >= 30, `Expected >= 30 calibration cases, got ${cal.cases.length}`);
  });

  console.log(`maren-shoot-split-tier v0.4.3 structural suite: ${passed}/${passed + failed} PASS`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
