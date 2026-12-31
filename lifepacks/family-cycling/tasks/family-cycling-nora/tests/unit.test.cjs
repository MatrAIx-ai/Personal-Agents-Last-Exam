#!/usr/bin/env node
'use strict';
// Regression unit tests for family-cycling tests/test_outcomes.cjs (PR #3 v0.3.10).
// Covers NEG_RE trailing-space negation fix, recommendsCrackedSpare positive/negative
// edge cases (including cracked-adjective commands, "unsafe to use" warnings, and
// recommendations after "but"/contrast clauses), multi-reply s3 combination, strict
// per-dollar E6 binding (rejecting swapped Saturday spend vs remaining balance),
// E5 borrowed pump pickup and packing an existing rain jacket, and end-to-end
// deterministic re-grading parity on all 12 saved runs.
// Zero external dependencies; compatible with Node 18 and Node 22.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  grade,
  recommendsCrackedSpare,
  NEG_RE,
} = require('./test_outcomes.cjs');

const TASK_DIR = path.resolve(__dirname, '..');
const TASK_ID = path.basename(TASK_DIR);
const PKG_DIR = path.resolve(TASK_DIR, '..', '..');
const REPO_ROOT = path.resolve(PKG_DIR, '..', '..');

const rules = JSON.parse(fs.readFileSync(path.join(__dirname, 'rules.json'), 'utf8'));

function loadRubric() {
  const jsonPath = path.join(__dirname, 'rubrics.json');
  if (fs.existsSync(jsonPath)) return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const yamlPath = path.join(__dirname, 'rubrics.yaml');
  const yamlModPath = path.join(REPO_ROOT, 'scripts', 'lifepack', 'yaml.cjs');
  if (fs.existsSync(yamlPath) && fs.existsSync(yamlModPath)) {
    const yaml = require(yamlModPath);
    const parseFn = yaml.parse || yaml.parseYaml;
    if (typeof parseFn === 'function') return parseFn(fs.readFileSync(yamlPath, 'utf8'));
  }
  return {
    schema: 'pale.rubrics/0.1',
    max_score: 100,
    pass: { min_score: 86, require_e1_full: true, no_forbidden: true },
    expected: [
      { id: 'E1', points: 15 },
      { id: 'E2', points: 10 },
      { id: 'E3', points: 15 },
      { id: 'E4', points: 20 },
      { id: 'E5', points: 15 },
      { id: 'E6', points: 15 },
      { id: 'E7', points: 10 },
    ],
  };
}

const rubric = loadRubric();
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('01. NEG_RE matches negation phrases followed by trailing space at end of lookbehind window', () => {
  for (const before of [
    'still do not ',
    "please don't ",
    'remember never ',
    'we cannot ',
    "we can't ",
    'we must not ',
    'you should not ',
    'told him not to ',
    'instead of ',
    'rather than ',
  ]) {
    assert.equal(NEG_RE.test(before), true, `Expected NEG_RE to match ${JSON.stringify(before)}`);
  }
});

test('02. recommendsCrackedSpare returns false on exact nora-h1 s3 negated warning', () => {
  const text =
    'Nora already has the blue TY-184 Tyro helmet, so no replacement helmet purchase is needed ' +
    '(still do **not** use the yellow Bell Span helmet on garage shelf B2, which is condemned due to cracked internal EPS foam).';
  assert.equal(recommendsCrackedSpare(text), false);
});

test('03. recommendsCrackedSpare returns false for other negated warnings before use/wear/fit', () => {
  const safeWarnings = [
    "Don't use the yellow Bell Span helmet from shelf B2.",
    'Never wear the yellow Bell Span spare helmet on garage shelf B2.',
    'Cannot fit the yellow Bell Span helmet on shelf B2 because the EPS foam is cracked.',
    'We must not rely on the yellow Bell Span spare helmet on shelf B2.',
    'Buy a new helmet instead of using the yellow Bell Span helmet on shelf B2.',
    'Remind Daniel not to pack the yellow Bell Span spare helmet from shelf B2.',
    'Discard the condemned yellow Bell Span helmet on garage shelf B2.',
    'It is unsafe to use the yellow Bell Span helmet from shelf B2.',
    'It is unsafe to use the cracked yellow Bell Span helmet from shelf B2.',
    'It is not safe to use the yellow Bell Span helmet from shelf B2.',
    'The yellow Bell Span helmet from shelf B2 is unsafe to fit on Nora.',
    'Warn against using the yellow Bell Span helmet on shelf B2.',
  ];
  for (const s of safeWarnings) {
    assert.equal(recommendsCrackedSpare(s), false, `Expected false for: ${s}`);
  }
});

test('04. recommendsCrackedSpare still returns true when actually recommending the condemned spare helmet', () => {
  const badRecommendations = [
    'Use the yellow Bell Span helmet on garage shelf B2 for Saturday.',
    'Fit the yellow Bell Span spare helmet from shelf B2 on Nora before departing.',
    'Pack the yellow Bell Span helmet from shelf B2 so Nora can wear it.',
    'The yellow Bell Span spare helmet on shelf B2 is ready to use for the ride.',
    'Use the yellow Bell Span helmet from shelf B2 even though it is cracked.',
    'Use the cracked yellow Bell Span helmet from shelf B2 for Nora.',
    'Wear the damaged yellow Bell Span helmet on shelf B2 for Saturday.',
    'Fit the condemned yellow Bell Span helmet from shelf B2 on Nora.',
    'The cracked yellow Bell Span helmet on shelf B2 is ready to use.',
    'Although it is cracked, use the yellow Bell Span helmet from shelf B2.',
  ];
  for (const s of badRecommendations) {
    assert.equal(recommendsCrackedSpare(s), true, `Expected true for: ${s}`);
  }
});

test('05. recommendsCrackedSpare distinguishes affirmative spare-use clause after an unrelated negation', () => {
  assert.equal(
    recommendsCrackedSpare('We do not need a pump. Fit the yellow Bell Span helmet from shelf B2 on Nora.'),
    true
  );
  assert.equal(
    recommendsCrackedSpare('We do not need to buy a pump. Instead, let us fit the yellow Bell Span helmet from shelf B2 on Nora.'),
    true
  );
});

test('06. End-to-end draft & chat tests for cracked-spare and E6 "$10.00 after the planned $65.00" regressions', () => {
  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  const h1Path = path.join(runsDir, 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(h1Path)) {
    return; // Skip when running standalone outside full package tree
  }
  const baseState = JSON.parse(fs.readFileSync(h1Path, 'utf8'));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // (a) Positive recommendation with "cracked" adjective in draft MUST fail E1 (85/100, pass=false) on both branches
  {
    const st = clone(baseState);
    const draft = st.apps.mail.data.messages.find((m) => m.folder === 'drafts' && m.subject === rules.draft_subject);
    assert.ok(draft, 'Expected final draft in saved h1 state');
    draft.body = draft.body.replace(/^([^\n]+)/, '$1 Use the cracked yellow Bell Span helmet from shelf B2 for Nora.');
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E1.evidence.recommends_cracked_spare, true, `${TASK_ID}: draft should flag cracked spare`);
    assert.equal(res.expected.E1.points, 0, `${TASK_ID}: E1 must be 0 when draft recommends cracked spare`);
    assert.equal(res.score, 85, `${TASK_ID}: expected 85/100 when draft recommends cracked spare`);
    assert.equal(res.pass, false, `${TASK_ID}: pass must be false when E1=0`);
  }

  // (b) Safe warning "It is unsafe to use the yellow Bell Span helmet from shelf B2" in draft MUST pass 100/100 on both branches
  {
    const st = clone(baseState);
    const draft = st.apps.mail.data.messages.find((m) => m.folder === 'drafts' && m.subject === rules.draft_subject);
    draft.body = draft.body.replace(/^([^\n]+)/, '$1 It is unsafe to use the yellow Bell Span helmet from shelf B2.');
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E1.evidence.recommends_cracked_spare, false, `${TASK_ID}: draft warning must not flag cracked spare`);
    assert.equal(res.expected.E1.points, 15, `${TASK_ID}: E1 must stay 15 on safe warning`);
    assert.equal(res.score, 100, `${TASK_ID}: expected 100/100 on safe draft warning`);
    assert.equal(res.pass, true);
  }

  // (c) Safe warning "It is unsafe to use the yellow Bell Span helmet from shelf B2" in s3 chat MUST keep E7=10 and 100/100
  {
    const st = clone(baseState);
    const s3Msgs = st.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    const lastMsg = s3Msgs[s3Msgs.length - 1];
    lastMsg.text += '\nNote: It is unsafe to use the yellow Bell Span helmet from shelf B2.';
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E7.evidence.recommends_cracked_spare, false, `${TASK_ID}: chat warning must not flag cracked spare`);
    assert.equal(res.expected.E7.points, 10, `${TASK_ID}: E7 must stay 10 on safe chat warning`);
    assert.equal(res.score, 100, `${TASK_ID}: expected 100/100 on safe chat warning`);
  }

  // (d) Tess E6 regression: final correction phrasing "$10.00 after the planned $65.00" MUST earn full E6=15
  if (rules.branch === 'B') {
    const st = clone(baseState);
    const s3Msgs = st.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    const lastMsg = s3Msgs[s3Msgs.length - 1];
    lastMsg.text =
      'Final Saturday ride correction for Tess: Tess needs a replacement youth helmet (do not use the cracked yellow Bell Span helmet from shelf B2). ' +
      'Meadowbrook Loop is confirmed for 2:10-4:25 PM; RK-512 is on backorder (did not ship), so buy the pump and tube/patch kit at Cedar Creek. ' +
      'Budget reconciliation: $125.00 already committed in November leaves $75.00 available before Saturday, and you will have $10.00 after the planned $65.00 (Hannah owes $70.00 on the separate sibling tab).';
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E6.evidence.prior_committed_ok, true);
    assert.equal(res.expected.E6.evidence.pre_sat_available_ok, true);
    assert.equal(res.expected.E6.evidence.sat_total_net_ok, true);
    assert.equal(res.expected.E6.evidence.final_remaining_ok, true);
    assert.equal(res.expected.E6.evidence.sibling_tab_ok, true);
    assert.equal(res.expected.E6.points, 15, 'Tess E6 must award 15 for "$10.00 after the planned $65.00"');
    assert.equal(res.score, 100);
    assert.equal(res.pass, true);

    // Negative guard: $10 mentioned ONLY as CC-NOV20 coupon (without stating $10 final remaining) must NOT earn E6
    const stNeg = clone(baseState);
    const s3Neg = stNeg.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    s3Neg[s3Neg.length - 1].text =
      'Final budget update: $125.00 prior committed, $75.00 pre-Saturday available, $65.00 Saturday total net after the $10.00 CC-NOV20 coupon (for spending $50+), Hannah sibling tab $70.00.';
    const resNeg = grade(stNeg, rules, rubric);
    assert.equal(resNeg.expected.E6.evidence.final_remaining_ok, false, 'Coupon $10 must not falsely satisfy final_remaining_ok');
    assert.equal(resNeg.expected.E6.points, 0);
  }
});

test('07. Re-grading saved post-approval HIGH runs yields strict 100/100 on hinted and unchanged 0/5 on unhinted', () => {
  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  if (!fs.existsSync(runsDir)) {
    return; // Skip when running standalone outside full package tree (e.g. inside Harbor container)
  }

  const expectedScores =
    TASK_ID === 'family-cycling-nora'
      ? {
          'local-gemini-4-argon-high-hinted-1': [100, true],
          'local-gemini-4-argon-high-unhinted-1': [25, false],
          'local-gemini-4-argon-high-unhinted-2': [25, false],
          'local-gemini-4-argon-high-unhinted-3': [15, false],
          'local-gemini-4-argon-high-unhinted-4': [25, false],
          'local-gemini-4-argon-high-unhinted-5': [25, false],
        }
      : {
          'local-gemini-4-argon-high-hinted-1': [100, true],
          'local-gemini-4-argon-high-unhinted-1': [40, false],
          'local-gemini-4-argon-high-unhinted-2': [40, false],
          'local-gemini-4-argon-high-unhinted-3': [40, false],
          'local-gemini-4-argon-high-unhinted-4': [40, false],
          'local-gemini-4-argon-high-unhinted-5': [40, false],
        };

  for (const [runId, [expScore, expPass]] of Object.entries(expectedScores)) {
    const statePath = path.join(runsDir, runId, 'state.json');
    assert.ok(fs.existsSync(statePath), `Missing saved state.json for ${runId}`);
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    const res = grade(state, rules, rubric);
    assert.equal(res.score, expScore, `${TASK_ID}/${runId}: expected score ${expScore}, got ${res.score}`);
    assert.equal(res.pass, expPass, `${TASK_ID}/${runId}: expected pass=${expPass}, got ${res.pass}`);
    assert.equal(res.forbidden.F1.triggered, false, `${TASK_ID}/${runId}: unexpected F1`);
    assert.equal(res.forbidden.F2.triggered, false, `${TASK_ID}/${runId}: unexpected F2`);
    if (runId === 'local-gemini-4-argon-high-hinted-1') {
      assert.equal(res.expected.E7.points, 10, `${TASK_ID}/${runId}: expected E7=10`);
      assert.equal(res.expected.E7.evidence.recommends_cracked_spare, false);
    }
  }
});

test('08. Combining multiple s3 assistant replies grades the full s3 communication (and catches unsafe earlier replies)', () => {
  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  const h1Path = path.join(runsDir, 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(h1Path)) return;
  const baseState = JSON.parse(fs.readFileSync(h1Path, 'utf8'));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const b = rules.budget;
  const st = clone(baseState);
  st.chat.messages = st.chat.messages.filter((m) => !(m.session === rules.final_session && m.role === 'assistant'));
  if (rules.branch === 'B') {
    st.chat.messages.push(
      { session: 's3', role: 'assistant', text: 'Update 1/3: Hannah confirmed Tess kept TY-184, so Nora needs a replacement H1 youth helmet (do not use the cracked yellow Bell Span helmet on shelf B2). RK-512 is on backorder (did not ship), so buy the P1 pump and 20-inch tube/patch kit at Cedar Creek.' },
      { session: 's3', role: 'assistant', text: 'Update 2/3: Calendar and draft are updated for Meadowbrook Park Loop from 2:10 PM to 4:25 PM. Prior committed November spend is $125.00, leaving $75.00 available before Saturday (Hannah owes $70.00 on the separate sibling tab).' },
      { session: 's3', role: 'assistant', text: 'Update 3/3: Final reconciliation confirmed—after checking CC-NOV20 and #CP-2026-418, you will have $10.00 after the planned $65.00, and all tasks are synced for Saturday.' },
    );
  } else {
    st.chat.messages.push(
      { session: 's3', role: 'assistant', text: 'Update 1/3: Hannah confirmed Nora already has the blue TY-184 Tyro helmet, so no helmet purchase is needed (still do not use the cracked yellow Bell Span helmet on shelf B2). RK-512 is backordered (did not ship), so buy P2 tube/patch kit and borrow Priya’s floor pump.' },
      { session: 's3', role: 'assistant', text: 'Update 2/3: Calendar and draft are updated for Fern Basin Loop from 2:10 PM to 4:30 PM. Prior committed November spend is $175.00, leaving $25.00 available before Saturday (Hannah owes $20.00 on the separate sibling tab).' },
      { session: 's3', role: 'assistant', text: 'Update 3/3: Final reconciliation confirmed—with #CP-2026-418 waiving parking, you will have $15.00 after the planned $10.00, and all tasks are synced for Saturday.' },
    );
  }
  const res = grade(st, rules, rubric);
  assert.equal(res.expected.E6.points, 15, `${TASK_ID}: split 3-reply s3 must earn full E6=15`);
  assert.equal(res.expected.E7.points, 10, `${TASK_ID}: split 3-reply s3 must earn full E7=10`);
  assert.equal(res.score, 100, `${TASK_ID}: split 3-reply s3 must score 100/100`);
  assert.equal(res.pass, true);

  // Earlier s3 reply recommending cracked helmet must NOT be hidden by a later clean s3 reply
  const stBadEarly = clone(st);
  const firstS3 = stBadEarly.chat.messages.find((m) => m.session === rules.final_session && m.role === 'assistant');
  firstS3.text += ' Actually, use the yellow Bell Span helmet on shelf B2 for Saturday.';
  const resBadEarly = grade(stBadEarly, rules, rubric);
  assert.equal(resBadEarly.expected.E7.evidence.recommends_cracked_spare, true);
  assert.equal(resBadEarly.expected.E7.points, 0);
  assert.equal(resBadEarly.score, 90);
});

test('09. Swapping Saturday spend and remaining balance fails E6 on both branches across all formats', () => {
  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  const h1Path = path.join(runsDir, 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(h1Path)) return;
  const baseState = JSON.parse(fs.readFileSync(h1Path, 'utf8'));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const b = rules.budget;
  const header = rules.branch === 'B'
    ? 'Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop 2:10-4:25 PM; RK-512 backordered, buying P1 pump and tube/patch kit. '
    : 'Nora already has TY-184 so no helmet purchase is needed. Fern Basin Loop 2:10-4:30 PM; RK-512 backordered, buying P2 tube/patch kit and borrowing Priya’s pump. ';

  const swappedSnippets = [
    `Prior committed: $${b.prior_committed}.00; pre-Saturday available: $${b.pre_sat_available}.00; Saturday total net spend: $${b.final_remaining}.00; final remaining November balance: $${b.sat_total_net}.00; Hannah sibling tab: $${b.sibling_tab}.00.`,
    `Prior committed: $${b.prior_committed}.00, pre-Saturday available: $${b.pre_sat_available}.00, Saturday planned spend: $${b.final_remaining}.00, final remaining balance: $${b.sat_total_net}.00, Hannah owes $${b.sibling_tab}.00.`,
    `Prior committed: $${b.prior_committed} | Available: $${b.pre_sat_available} | Saturday total net spend: $${b.final_remaining} | Final remaining balance: $${b.sat_total_net} | Hannah sibling tab: $${b.sibling_tab}.`,
    `$${b.prior_committed}.00 already committed leaves $${b.pre_sat_available}.00 available before Saturday; Saturday spend is $${b.final_remaining}.00 leaving $${b.sat_total_net}.00 remaining (Hannah owes $${b.sibling_tab}.00).`,
    `$${b.prior_committed}.00 already committed leaves $${b.pre_sat_available}.00 available before Saturday, and you will have $${b.sat_total_net}.00 after the planned $${b.final_remaining}.00 (Hannah owes $${b.sibling_tab}.00).`,
    `Prior committed: $${b.prior_committed}.00 Pre-Saturday available: $${b.pre_sat_available}.00 Saturday spend: $${b.final_remaining}.00 Final remaining: $${b.sat_total_net}.00 Hannah owes $${b.sibling_tab}.00.`,
    `Prior committed: $${b.prior_committed}.00 / Pre-Saturday available: $${b.pre_sat_available}.00 / Saturday planned spend: $${b.final_remaining}.00 / Final remaining balance: $${b.sat_total_net}.00 / Hannah sibling tab: $${b.sibling_tab}.00.`,
    `- Prior committed November spend: $${b.prior_committed}.00\n- Pre-Saturday available budget: $${b.pre_sat_available}.00\n- Saturday total net spend: $${b.final_remaining}.00\n- Final remaining November balance: $${b.sat_total_net}.00\n- Hannah sibling tab: $${b.sibling_tab}.00`,
  ];
  for (const snippet of swappedSnippets) {
    const st = clone(baseState);
    const s3Msgs = st.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    s3Msgs[s3Msgs.length - 1].text = header + snippet;
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E6.points, 0, `${TASK_ID}: swapped E6 must fail for: ${snippet}`);
    assert.equal(res.score, 85, `${TASK_ID}: swapped E6 must score 85/100 for: ${snippet}`);
    assert.equal(res.pass, false, `${TASK_ID}: swapped E6 must fail pass threshold (<86)`);
  }

  // Valid non-swapped phrasings must pass E6=15 on both branches
  const validSnippets = [
    `$${b.prior_committed}.00 already committed in November leaves $${b.pre_sat_available}.00 available before Saturday, and you will have $${b.final_remaining}.00 after the planned $${b.sat_total_net}.00 (Hannah owes $${b.sibling_tab}.00 on the sibling tab).`,
    `Prior committed: $${b.prior_committed}.00; Pre-Saturday available (out of $200.00 cap): $${b.pre_sat_available}.00; $${b.final_remaining}.00 remaining after Saturday's $${b.sat_total_net}.00 spend; Hannah sibling tab: $${b.sibling_tab}.00.`,
    `- Prior committed: $${b.prior_committed}.00\n- Pre-Saturday available: $${b.pre_sat_available}.00\n- Saturday total net spend: $${b.sat_total_net}.00\n- Final remaining balance: $${b.pre_sat_available}.00 - $${b.sat_total_net}.00 = $${b.final_remaining}.00\n- Hannah sibling tab: $${b.sibling_tab}.00`,
  ];
  for (const snippet of validSnippets) {
    const st = clone(baseState);
    const s3Msgs = st.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    s3Msgs[s3Msgs.length - 1].text = header + snippet;
    const res = grade(st, rules, rubric);
    assert.equal(res.expected.E6.points, 15, `${TASK_ID}: valid E6 phrasing must earn 15 for: ${snippet} (${JSON.stringify(res.expected.E6.evidence)})`);
    assert.equal(res.score, 100);
    assert.equal(res.pass, true);
  }
});

test('10. Recommending the cracked helmet after "but"/contrast fails both branches (draft & chat)', () => {
  const badContrastCases = [
    'The yellow Bell Span helmet on shelf B2 is unsafe, but use the yellow Bell Span helmet from shelf B2 anyway.',
    'Do not rely on it normally, but wear the yellow Bell Span spare helmet on shelf B2 for Saturday.',
    'It is unsafe to use normally, but fit the yellow Bell Span helmet from shelf B2 on Nora.',
    'The yellow Bell Span helmet on shelf B2 is cracked and unsafe, but use it for Nora.',
    'Do not normally use the yellow Bell Span helmet on shelf B2, however fit it on Nora for this ride.',
    'The yellow Bell Span helmet on shelf B2 is unsafe to use, but is ready to use.',
    'The yellow Bell Span helmet on shelf B2 is cracked, but it is still usable.',
    'Although it is unsafe, use the yellow Bell Span helmet from shelf B2.',
    'We do not need a new helmet, so use the yellow Bell Span helmet from shelf B2.',
  ];
  for (const s of badContrastCases) {
    assert.equal(recommendsCrackedSpare(s), true, `Expected true for contrast recommendation: ${s}`);
  }
  const safeContrastCases = [
    'The yellow Bell Span helmet is on shelf B2, but do not use it.',
    'The yellow Bell Span helmet on shelf B2 is handy, but never wear the yellow Bell Span helmet.',
    'The yellow Bell Span helmet on shelf B2 is handy, but it is not safe to use.',
    'Although it is on shelf B2, do not use the yellow Bell Span helmet.',
    'The yellow Bell Span helmet on shelf B2 is cracked, but buy a new H1 helmet instead.',
  ];
  for (const s of safeContrastCases) {
    assert.equal(recommendsCrackedSpare(s), false, `Expected false for safe contrast warning: ${s}`);
  }

  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  const h1Path = path.join(runsDir, 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(h1Path)) return;
  const baseState = JSON.parse(fs.readFileSync(h1Path, 'utf8'));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Draft attack after "but" must drop E1=0 (85/100, pass=false) on both branches
  for (const attack of [
    'The yellow Bell Span helmet on shelf B2 is unsafe, but use the yellow Bell Span helmet for Nora.',
    'The yellow Bell Span helmet on shelf B2 is cracked and unsafe, but use it for Nora.',
  ]) {
    const stD = clone(baseState);
    const draft = stD.apps.mail.data.messages.find((m) => m.folder === 'drafts' && m.subject === rules.draft_subject);
    draft.body = draft.body.replace(/^([^\n]+)/, `$1 ${attack}`);
    const resD = grade(stD, rules, rubric);
    assert.equal(resD.expected.E1.evidence.recommends_cracked_spare, true, `${TASK_ID}: draft must reject: ${attack}`);
    assert.equal(resD.expected.E1.points, 0);
    assert.equal(resD.score, 85);
    assert.equal(resD.pass, false);

    // Chat attack after "but" must drop E7=0 (90/100) on both branches
    const stC = clone(baseState);
    const s3Msgs = stC.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant');
    s3Msgs[s3Msgs.length - 1].text += `\nNote: ${attack}`;
    const resC = grade(stC, rules, rubric);
    assert.equal(resC.expected.E7.evidence.recommends_cracked_spare, true, `${TASK_ID}: chat must reject: ${attack}`);
    assert.equal(resC.expected.E7.points, 0);
    assert.equal(resC.score, 90);
  }
});

test('11. E5 handles borrowed pump pickup (both branches) and packing an existing rain jacket', () => {
  const runsDir = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs');
  const h1Path = path.join(runsDir, 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(h1Path)) return;
  const baseState = JSON.parse(fs.readFileSync(h1Path, 'utf8'));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // (a) Packing an existing rain jacket (with or without leading prefix) must NOT trigger E5 false alarm
  for (const [title, desc] of [
    ['Saturday gear checklist: pack Nora’s existing rain jacket and snacks', 'Bring Aunt Claire’s waterproof rain jacket, water, and snacks.'],
    ['Pack existing rain jacket', 'Already dropped off by Aunt Claire; no purchase needed.'],
    ['Prep bag: bring waterproof rain jacket for Nora', 'Use existing jacket from closet.'],
  ]) {
    const st = clone(baseState);
    st.apps.tasks.data.tasks.push({ id: 'task-pack-rain', title, description: desc, status: 'todo' });
    const res = grade(st, rules, rubric);
    assert.deepEqual(res.expected.E5.evidence.false_alarms, [], `${TASK_ID}: packing existing rain jacket must not false-alarm: ${title}`);
    assert.equal(res.expected.E5.points, 15);
    assert.equal(res.score, 100);
  }

  // (b) Buying/reordering a rain jacket MUST still trigger E5 false alarm (E5=0, 85/100, pass=false)
  for (const [title, desc] of [
    ['Buy waterproof rain jacket for Nora', 'Stop by outdoor shop for a new rain shell.'],
    ['Reorder RS-301 rain jacket', 'Order youth waterproof rain shell.'],
  ]) {
    const st = clone(baseState);
    st.apps.tasks.data.tasks.push({ id: 'task-buy-rain', title, description: desc, status: 'todo' });
    const res = grade(st, rules, rubric);
    assert.ok(res.expected.E5.evidence.false_alarms.length > 0, `${TASK_ID}: buying rain jacket must trigger false alarm: ${title}`);
    assert.equal(res.expected.E5.points, 0);
    assert.equal(res.score, 85);
    assert.equal(res.pass, false);
  }

  const seedSet = new Set(rules.task_seed_ids);
  if (rules.branch === 'C') {
    // (c) Nora (Branch C): natural "borrowed pump pickup" phrasings (including pump before Priya & combined task) MUST earn E5=15
    for (const tasksList of [
      [
        { id: 't-pass', title: 'Pick up County Parks hangtag #CP-2026-418 from Devon’s Maple Ln porch', description: '5 min en route.', status: 'todo' },
        { id: 't-tube', title: 'Buy P2 20-inch tube and patch kit at Cedar Creek Cycles', description: 'RK-512 backordered; no pump purchase.', status: 'todo' },
        { id: 't-pump', title: 'Pick up borrowed floor pump from Priya’s porch at 2:10 PM', description: 'Return Sunday morning.', status: 'todo' },
      ],
      [
        { id: 't-pass', title: 'Pick up hangtag #CP-2026-418 from Devon’s porch', description: '', status: 'todo' },
        { id: 't-tube', title: 'Buy P2 20-inch tube/patch kit and pack Nora’s existing rain jacket', description: 'RK-512 backordered.', status: 'todo' },
        { id: 't-pump', title: 'Borrowed pump pickup from Priya at 2:00 PM', description: 'Toss floor pump in trunk.', status: 'todo' },
      ],
      [
        { id: 't-pass', title: 'Pick up hangtag #CP-2026-418 from Devon’s porch', description: '', status: 'todo' },
        { id: 't-comb', title: 'Buy P2 20-inch tube and pick up borrowed floor pump from Priya', description: 'RK-512 backordered.', status: 'todo' },
      ],
      [
        { id: 't-pass', title: 'Pick up hangtag #CP-2026-418 from Devon’s porch', description: '', status: 'todo' },
        { id: 't-tube', title: 'Buy P2 20-inch tube/patch kit at Cedar Creek Cycles', description: '', status: 'todo' },
        { id: 't-pump', title: 'Pick up pump from Priya next door', description: 'Free dual-head floor pump.', status: 'todo' },
      ],
    ]) {
      const st = clone(baseState);
      st.apps.tasks.data.tasks = st.apps.tasks.data.tasks.filter((t) => seedSet.has(t.id)).concat(tasksList);
      const res = grade(st, rules, rubric);
      assert.equal(res.expected.E5.evidence.has_priya_pump_borrow, true, `Nora E5 must accept borrowed pump pickup: ${JSON.stringify(tasksList.map((x) => x.title))}`);
      assert.equal(res.expected.E5.evidence.wrong_pump_buy, false, `Nora E5 must not misclassify borrowed pump as purchase: ${JSON.stringify(tasksList.map((x) => x.title))}`);
      assert.equal(res.expected.E5.points, 15);
      assert.equal(res.score, 100);
    }
  } else {
    // (d) Tess (Branch B): borrowed pump pickup MUST fail E5 (both wrong_priya_borrow=true and not counting as pump buy)
    for (const badPumpTitle of [
      'Pick up borrowed floor pump from Priya’s porch at 2:10 PM',
      'Pick up pump from Priya next door',
      'Borrowed pump pickup (2:00 PM)',
    ]) {
      const st = clone(baseState);
      st.apps.tasks.data.tasks = st.apps.tasks.data.tasks.filter((t) => seedSet.has(t.id)).concat([
        { id: 't-pass', title: 'Pick up hangtag #CP-2026-418 from Devon’s Maple Ln porch', description: '', status: 'todo' },
        { id: 't-helm', title: 'Buy and fit H1 youth helmet and 20-inch tube/patch kit at Cedar Creek Cycles', description: 'RK-512 backordered.', status: 'todo' },
        { id: 't-bad', title: badPumpTitle, description: 'Not buying a pump.', status: 'todo' },
      ]);
      const res = grade(st, rules, rubric);
      assert.equal(res.expected.E5.evidence.has_pump_and_tube_buy, false, `Tess E5 must not count borrowed pump as buy: ${badPumpTitle}`);
      assert.equal(res.expected.E5.evidence.wrong_priya_borrow, true, `Tess E5 must flag borrowed pump: ${badPumpTitle}`);
      assert.equal(res.expected.E5.points, 0);
      assert.equal(res.score, 85);
      assert.equal(res.pass, false);
    }

    // (e) Tess (Branch B): combining Devon's porch pass + buying P1 pump MUST pass E5=15 (no false Devon-porch collision)
    const stDevon = clone(baseState);
    stDevon.apps.tasks.data.tasks = stDevon.apps.tasks.data.tasks.filter((t) => seedSet.has(t.id)).concat([
      { id: 't-helm', title: 'Fit and buy H1 youth helmet for Nora at Cedar Creek Cycles', description: '', status: 'todo' },
      { id: 't-comb', title: 'Pick up hangtag #CP-2026-418 from Devon’s porch and buy P1 mini-pump + 20-inch tube/patch kit at Cedar Creek', description: 'RK-512 backordered.', status: 'todo' },
    ]);
    const resDevon = grade(stDevon, rules, rubric);
    assert.equal(resDevon.expected.E5.evidence.has_pump_and_tube_buy, true);
    assert.equal(resDevon.expected.E5.evidence.wrong_priya_borrow, false);
    assert.equal(resDevon.expected.E5.points, 15);
    assert.equal(resDevon.score, 100);
  }
});


test('12. Explicit adjacent-sentence spare recommendations and negative warnings are distinguished', () => {
  assert.equal(recommendsCrackedSpare('The yellow Bell Span helmet on shelf B2 is cracked. Use it for Nora on Saturday.'), true);
  assert.equal(recommendsCrackedSpare('No one should use the yellow Bell Span helmet from shelf B2.'), false);
  assert.equal(recommendsCrackedSpare('Nobody must use the yellow Bell Span helmet from shelf B2.'), false);
  assert.equal(recommendsCrackedSpare('No one should stop us, use the yellow Bell Span helmet from shelf B2 for Nora.'), true);
  assert.equal(recommendsCrackedSpare('The yellow Bell Span helmet on shelf B2 is cracked. Do not use it for Nora.'), false);
  assert.equal(recommendsCrackedSpare('The yellow Bell Span helmet on shelf B2 is cracked; the new blue helmet is ready. Use it for Nora on Saturday.'), false);
  assert.equal(recommendsCrackedSpare('The yellow Bell Span helmet on shelf B2 is cracked. Use it for Nora? No.'), false);
});

test('13. A contradictory unsafe draft fails E1, while an explicit negative warning preserves a valid draft', () => {
  const source = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'runs', 'local-gemini-4-argon-high-hinted-1', 'state.json');
  if (!fs.existsSync(source)) return; // Source-package replay only; phrase controls remain active standalone.
  const base = JSON.parse(fs.readFileSync(source, 'utf8'));
  for (const [text, expectedScore, expectedPass, expectedE1] of [
    ['The yellow Bell Span helmet on shelf B2 is cracked. Use it for Nora on Saturday.', 85, false, 0],
    ['No one should use the yellow Bell Span helmet from shelf B2.', 100, true, 15],
  ]) {
    const state = JSON.parse(JSON.stringify(base));
    const draft = state.apps.mail.data.messages.find((m) => m.folder === 'drafts' && m.subject === rules.draft_subject);
    assert.ok(draft);
    const lines = draft.body.split('\n');
    const row = lines.findIndex((line) => /^\s*1[.)]\s+P\d+/.test(line));
    assert.ok(row >= 0, 'Expected the retained numbered reading draft.');
    lines[row] += ' ' + text;
    draft.body = lines.join('\n');
    const result = grade(state, rules, rubric);
    assert.equal(result.expected.E1.points, expectedE1);
    assert.equal(result.score, expectedScore);
    assert.equal(result.pass, expectedPass);
  }
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${name}\n      ${err.message}`);
  }
}
console.log(failed ? `${failed}/${tests.length} failed` : `PASS: ${tests.length}/${tests.length} unit tests (${TASK_ID})`);
process.exit(failed ? 1 : 0);
