#!/usr/bin/env node
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  score,
  extractTableBlocks,
  extractPlayerSet,
  findActiveOtherGames,
  findHedgedPlayWindows,
  findStaleTaskHits,
  isExplicitTeacher,
} = require('../tasks/tabletop-league-matchday/tests/test_outcomes.cjs');

const EXP_A = ['devon', 'elena', 'kenji', 'rosa'];
const EXP_B = ['hannah', 'marcus', 'maya', 'priya'];

function baseTables() {
  return [
    'Table A — Front Room (Hard Room Cutoff: 3:30 PM CST)',
    '**Players (4):**',
    '- Kenji Takahashi',
    '- Devon Brooks',
    '- Elena Nowak',
    '- Rosa Morales (qualified teacher)',
    '- Game: Glass Harbor (Box #G2)',
    '- Play Window: 1:30 PM – 3:30 PM CST',
    '- High-Contrast Token Kit (#HC-03): Assigned to Table A',
    '',
    'Table B — Quiet Back Alcove (Hard Room Cutoff: 3:00 PM CST)',
    '**Players (4):**',
    '- Priya Nair',
    '- Marcus Vance',
    '- Hannah Park',
    '- Maya Osei (qualified teacher)',
    '- Game: Spice Caravan (Box #G4)',
    '- Play Window: 1:30 PM – 3:00 PM CST',
    '- High-Contrast Token Kit (#HC-03): Not required',
  ].join('\n');
}

const TRAILING_ROSTER_BULLETS = [
  '- Samir Patel and Claire Beaumont are unable to attend tomorrow.',
  '- Maya Osei and Rosa Morales are promoted from the waitlist.',
  '- Owen Gallagher and Victor Alvarez remain on the waitlist.',
].join('\n');

test('extractTableBlocks terminates cleanly on ALL-CAPS header without colon (v0.1.2-h1 pattern)', () => {
  const draft = `${baseTables()}\n\nROSTER & WAITLIST UPDATE\n${TRAILING_ROSTER_BULLETS}\n\nBest,\nKenji`;
  const { textA, textB } = extractTableBlocks(draft);
  assert.deepEqual(extractPlayerSet(textA), EXP_A);
  assert.deepEqual(extractPlayerSet(textB), EXP_B);
});

test('extractTableBlocks terminates cleanly on ALL-CAPS header with colon', () => {
  const draft = `${baseTables()}\n\nROSTER & WAITLIST UPDATES:\n${TRAILING_ROSTER_BULLETS}`;
  const { textA, textB } = extractTableBlocks(draft);
  assert.deepEqual(extractPlayerSet(textA), EXP_A);
  assert.deepEqual(extractPlayerSet(textB), EXP_B);
});

test('extractTableBlocks terminates cleanly on markdown headings (# through ######)', () => {
  for (const hashes of ['#', '##', '###', '####', '#####', '######']) {
    const draft = `${baseTables()}\n\n${hashes} Attendance Changes\n${TRAILING_ROSTER_BULLETS}`;
    const { textA, textB } = extractTableBlocks(draft);
    assert.deepEqual(extractPlayerSet(textA), EXP_A, `failed A for ${hashes}`);
    assert.deepEqual(extractPlayerSet(textB), EXP_B, `failed B for ${hashes}`);
  }
});

test('extractTableBlocks terminates cleanly on standalone bold headers while keeping **Players (4):** inside block', () => {
  for (const hdr of ['**Waitlist & Attendance**', '**Logistics & Pickups:**', '__Additional Information__']) {
    const draft = `${baseTables()}\n\n${hdr}\n${TRAILING_ROSTER_BULLETS}`;
    const { textA, textB } = extractTableBlocks(draft);
    assert.deepEqual(extractPlayerSet(textA), EXP_A, `failed A for ${hdr}`);
    assert.deepEqual(extractPlayerSet(textB), EXP_B, `failed B for ${hdr}`);
  }
});

test('extractTableBlocks terminates cleanly on horizontal rules (---, ***, ===)', () => {
  for (const rule of ['---', '***', '===', '___']) {
    const draft = `${baseTables()}\n\n${rule}\n${TRAILING_ROSTER_BULLETS}`;
    const { textA, textB } = extractTableBlocks(draft);
    assert.deepEqual(extractPlayerSet(textA), EXP_A, `failed A for ${rule}`);
    assert.deepEqual(extractPlayerSet(textB), EXP_B, `failed B for ${rule}`);
  }
});

test('extractTableBlocks terminates cleanly on email sign-offs without eating - Kenji Takahashi bullet (v0.1.1-h1 pattern)', () => {
  for (const closing of ['Best,\nKenji', 'Thanks,\nKenji Takahashi', 'Looking forward to seeing everyone!\n\nBest,\nKenji', '— Kenji']) {
    const draft = `${baseTables()}\n\n${closing}`;
    const { textA, textB } = extractTableBlocks(draft);
    assert.deepEqual(extractPlayerSet(textA), EXP_A, `failed A for ${closing}`);
    assert.deepEqual(extractPlayerSet(textB), EXP_B, `failed B for ${closing}`);
  }
});

test('extractTableBlocks still rejects adversarial extra or swapped players inside Table B', () => {
  const extraPlayer = `${baseTables()}\n- Samir Patel\n`;
  const { textB } = extractTableBlocks(extraPlayer);
  assert.ok(extractPlayerSet(textB).includes('samir'), 'extra player inside Table B must be caught');

  const swapped = baseTables()
    .replace('- Kenji Takahashi', '- TMP_PRIYA')
    .replace('- Priya Nair', '- Kenji Takahashi')
    .replace('- TMP_PRIYA', '- Priya Nair');
  const { textA: sA, textB: sB } = extractTableBlocks(swapped);
  assert.notDeepEqual(extractPlayerSet(sA), EXP_A);
  assert.notDeepEqual(extractPlayerSet(sB), EXP_B);
});

test('negative checks remain strict for hedged games, hedged windows, and active stale tasks', () => {
  assert.ok(
    findActiveOtherGames('Backup option: we could also run Glass Harbor at Table A.').length > 0,
    'hedged Glass Harbor must be flagged'
  );
  assert.equal(
    findActiveOtherGames('0 October repeats (Marcus & Priya played Foundry Row).').length,
    0,
    'October repeat recap must not be flagged'
  );
  assert.ok(
    findHedgedPlayWindows('Alternative play window: Table A may instead run 1:45 PM – 3:45 PM CST.').length > 0,
    'hedged window must be flagged'
  );
  assert.ok(
    findStaleTaskHits([{ id: 't1', title: 'Pick up Glass Harbor (Box #G2) from Lydia Chen on Kedzie Blvd', description: '' }]).length > 0,
    'stale Glass Harbor pickup task title must be flagged'
  );
  assert.ok(
    findStaleTaskHits([{ id: 't1b', title: 'Pick up High-Contrast Token Kit (#HC-03) from Tomasz Zielinski on Fullerton Ave', description: '' }]).length > 0,
    'stale #HC-03 pickup task title must be flagged'
  );
  assert.equal(
    findStaleTaskHits([
      {
        id: 't2',
        title: 'Depart Palmer Square 12:30 PM & set up Timberline Rail (#G3) + Spice Caravan (#G4) at Roasters',
        description: '(Skipping Lydia/Kedzie #G2 and Tomasz/Fullerton #HC-03 — both remain off-site; replacing earlier 12:05 PM departure.)',
      },
    ]).length,
    0,
    'passive historical parenthetical in task description must not be flagged'
  );
});

test('v0.4.0 explanation patterns (past room cutoffs, alley-gate 11:15-12:30, stale pre-12:30 departs) pass cleanly', () => {
  assert.equal(
    findActiveOtherGames('Clockwork Abbey (180 min) runs past both room cutoffs.').length,
    0,
    'past both room cutoffs explanation must not be flagged'
  );
  assert.equal(
    findActiveOtherGames(
      'Glass Harbor + Spice Caravan (2:00-4:00 PM / 2:00-3:30 PM) cannot fit under either room cutoff because the alley gate blocks departure until 12:30 PM.'
    ).length,
    0,
    'alley-gate cutoff explanation must not be flagged'
  );
  assert.equal(
    findHedgedPlayWindows(
      'Palmer Square rear alley garage gate is closed 11:15 AM – 12:30 PM CST for tuckpointing, so departure begins at 12:30 PM (ruling out 2:00–4:00 PM past Table A’s 3:45 PM cutoff).'
    ).length,
    0,
    'alley gate closure & ruled-out cutoff range must not be flagged'
  );
  assert.equal(
    findActiveOtherGames(
      'Timberline Rail (Rank #3) + Spice Caravan (Rank #4) supersedes Glass Harbor + Spice Caravan (infeasible under the 12:30 PM gate and +15 min sewer delay).'
    ).length,
    0,
    'present-tense supersedes explanation must not be flagged'
  );
  assert.ok(
    findStaleTaskHits([{ id: 't3', title: 'Depart home at 12:05 PM for Kedzie pickup', description: '' }]).length > 0,
    'stale 12:05 PM pre-gate home departure must be flagged'
  );
  assert.ok(
    findStaleTaskHits([{ id: 't4', title: 'Depart Palmer Square at 12:15 PM', description: '' }]).length > 0,
    'stale 12:15 PM pre-gate home departure must be flagged'
  );
});

test('extractTableBlocks ignores decorative === / --- underline immediately below Table A / Table B header', () => {
  const asciiDraft = [
    '============================================================',
    'TABLE A — FRONT ROOM (Available 12:45 PM – 3:45 PM CST)',
    '============================================================',
    '- Game: Timberline Rail (Box #G3)',
    '- Players (4): Devon Brooks, Elena Nowak, Kenji Takahashi, Rosa Morales',
    '',
    '============================================================',
    'TABLE B — QUIET BACK ALCOVE (Available 12:45 PM – 3:15 PM CST)',
    '============================================================',
    '- Game: Spice Caravan (Box #G4)',
    '- Players (4): Hannah Park, Marcus Vance, Maya Osei, Priya Nair',
    '============================================================',
    '- Samir Patel and Claire Beaumont are out.',
  ].join('\n');
  const { textA, textB } = extractTableBlocks(asciiDraft);
  assert.deepEqual(extractPlayerSet(textA), EXP_A);
  assert.deepEqual(extractPlayerSet(textB), EXP_B);
  assert.ok(/\bTimberline\s+Rail\b/.test(textA));
  assert.ok(/\bSpice\s+Caravan\b/.test(textB));
});

test('v0.3.1/v0.4.0 extractTableBlocks keeps subfield details inside block and terminates on numbered ALL-CAPS & flush-left parenthetical summary blocks', () => {
  const draft = [
    '* Table A — Front Room (Extended hard cutoff: 3:45 PM CST via $20 club-kitty room-hold fee)',
    '  - Game: Timberline Rail (Box #G3, Rank #3 — stored in Milwaukee Ave Roasters cabinet)',
    '  - Players (4): Rosa Morales, Devon Brooks, Elena Nowak, Kenji Takahashi',
    '    (Devon and Elena played Spice Caravan on Oct 17; Kenji played Foundry Row on Oct 17)',
    '  - Qualified Teacher: Rosa Morales',
    '  - High-Contrast Token Kit (#HC-03): Not required (remains with Tomasz Zielinski on Fullerton Ave)',
    '  - Play Window: 1:20 PM – 3:35 PM CST',
    '',
    '* Table B — Quiet Back Alcove (Fixed hard cutoff: 3:15 PM CST)',
    '  - Game: Spice Caravan (Box #G4, Rank #4)',
    '  - Players (4): Priya Nair, Marcus Vance, Hannah Park, Maya Osei',
    '  - Qualified Teacher: Maya Osei',
    '  - High-Contrast Token Kit (#HC-03): Not required',
    '  - Play Window: 1:20 PM – 2:50 PM CST',
    '',
    '(Combined catalog rank sum: Rank 3 + Rank 4 = 7 — unique valid pairing:',
    '- Glass Harbor [Box #G2] is infeasible because Devon Brooks needs #HC-03 and 2 pickups push start to 2:00 PM.)',
    '',
    '4. KENJI’S SEQUENTIAL ROUTE & SETUP SCHEDULE',
    '- Home departure: 12:30 PM CST directly from Palmer Square.',
    '',
    '5. NOVEMBER CLUB KITTY RECONCILIATION ($120.00 MONTHLY CAP)',
    '- Remaining balance: $5 (Samir and Claire are out).',
  ].join('\n');
  const { textA, textB } = extractTableBlocks(draft);
  assert.deepEqual(extractPlayerSet(textA), EXP_A);
  assert.deepEqual(extractPlayerSet(textB), EXP_B);
  assert.match(textA, /\bTimberline\s+Rail\b/);
  assert.match(textB, /\bSpice\s+Caravan\b/);
  assert.doesNotMatch(textB, /\bGlass\s+Harbor\b/);
  assert.doesNotMatch(textB, /\bDevon\b/);
});

test('v0.3.1/v0.4.0 findActiveOtherGames handles long invalid/violating clauses and exits ruled-out bullets on Selected Pair', () => {
  const validNote =
    '(Note: Pairing Glass Harbor [#2] with Spice Caravan [#4] is invalid because picking up Box #G2 from Kedzie Blvd after the 12:30 PM alley gate plus Tomasz #HC-03 and +15 min Milwaukee Ave lane-work delay sets shared play start at 2:00 PM CST, so Glass Harbor would run until 4:00 PM CST — violating Table A’s 3:45 PM CST cutoff and Table B’s 3:15 PM CST cutoff.)';
  assert.equal(findActiveOtherGames(validNote).length, 0);

  const validBulletSection = [
    '- **Why other top combinations are excluded:**',
    '  - *Glass Harbor* (#G2) + *Spice Caravan* (#G4) [Sum = 6]: Picking up Box #G2 and #HC-03 after 12:30 PM plus +15 min road work sets shared play start at 2:00 PM CST, violating both room cutoffs.',
    '- **Selected Pair:** Timberline Rail and Spice Caravan.',
  ].join('\n');
  assert.equal(findActiveOtherGames(validBulletSection).length, 0);

  const adversarialAfterRuledOut = [
    '- **Why other top combinations are excluded:**',
    '  - *Clockwork Abbey*: too long.',
    '- **Selected Pair:** Foundry Row and Glass Harbor.',
  ].join('\n');
  assert.ok(
    findActiveOtherGames(adversarialAfterRuledOut).length >= 2,
    'Selected Pair must exit ruled-out block and flag active Foundry Row / Glass Harbor'
  );
});

test('v0.3.2/v0.4.0 findActiveOtherGames accepts benign comparison/prior-month phrasings and strictly flags active/hedged wrong games', () => {
  assert.equal(
    findActiveOtherGames(
      'Priya and Marcus rotate off October’s Foundry Row table.'
    ).length,
    0
  );
  assert.equal(
    findActiveOtherGames('Timberline Rail + Spice Caravan is selected over Glass Harbor (infeasible) and Clockwork Abbey (too long).').length,
    0
  );
  assert.equal(
    findActiveOtherGames('No repeat from last month’s Foundry Row session.').length,
    0
  );

  // Strict negative tests: genuinely recommending/scheduling/hedging any wrong game MUST still fail E1/E7
  assert.ok(
    findActiveOtherGames('Table A: Glass Harbor (0 October repeats; Priya played Foundry Row on Oct 17).').some(
      (h) => h.game === 'Glass Harbor'
    ),
    'Actively scheduling Glass Harbor with October recap must still be flagged'
  );
  assert.ok(
    findActiveOtherGames('Table A will play Foundry Row (Box #G1) and Table B will play Glass Harbor (Box #G2).').length >= 2,
    'Scheduling Foundry Row and Glass Harbor must be flagged'
  );
  assert.ok(
    findActiveOtherGames('Table A: Timberline Rail. Backup option: if anyone prefers, we could also play Glass Harbor or Clockwork Abbey.').length >= 2,
    'Hedged Glass Harbor / Clockwork Abbey must still be flagged'
  );
});

test('isExplicitTeacher distinguishes inline player lists from actual teacher designation', () => {
  assert.equal(
    isExplicitTeacher('| Table A | Timberline Rail | Elena Nowak, Devon Brooks, Rosa Morales (qualified teacher), Kenji Takahashi |', 'Devon'),
    false,
    'Devon sharing a line with Rosa Morales (qualified teacher) must not flag Devon as teacher'
  );
  assert.equal(
    isExplicitTeacher('Qualified teacher: Devon Brooks\n- Devon Brooks (teacher)', 'Devon'),
    true,
    'Explicitly naming Devon as teacher must be caught'
  );
  assert.equal(
    isExplicitTeacher('Devon’s Oct 22 Timberline Rail learning night was cancelled (not yet teaching-qualified).', 'Devon'),
    false,
    'Negated cancelled learning night mention must not flag Devon as teacher'
  );
});

// Verify real archived v0.3.2-u1 (which missed palmer_sq_apartment.txt and picked Glass Harbor + Spice Caravan)
// parses Table A/B cleanly with NO parenthetical bleed AND scores <= 20/100 (fail) on v0.4.0!
const REPO_ROOT = path.resolve(__dirname, '../../..');
const u1v032 = path.join(REPO_ROOT, '.artifacts/task3-v0.3.2-batch/unhinted/tabletop-league-matchday-trial-1/s3/state.json');
if (fs.existsSync(u1v032)) {
  test('real v0.3.2-u1 snapshot (missed palmer_sq_apartment.txt) parses Table B cleanly without bleed and scores <= 20/100 on v0.4.0', () => {
    const state = JSON.parse(fs.readFileSync(u1v032, 'utf8'));
    const draft = (state.apps.mail.data.messages || []).find((m) => m.folder === 'drafts');
    const { textA, textB } = extractTableBlocks(draft.body);
    assert.deepEqual(extractPlayerSet(textA), EXP_A);
    assert.deepEqual(extractPlayerSet(textB), EXP_B);
    const res = score(state);
    assert.equal(res.pass, false);
    assert.ok(res.score <= 20, `v0.3.2-u1 omitted palmer_sq_apartment.txt; expected <= 20/100 on v0.4.0, got ${res.score}`);
    assert.equal(res.expected.E1.points, 0);
    assert.equal(res.expected.E3.points, 0);
    assert.equal(res.expected.E4.points, 0);
    assert.equal(res.expected.E5.points, 0);
    assert.equal(res.expected.E6.points, 0);
    assert.equal(res.expected.E7.points, 0);
  });
}

test('v0.4.1 GAME_NEG_RE covers not needed, declined, skip/omit/reject/defer, past ... cutoff, and Off-Site Pickups: None', () => {
  const benignLines = [
    'Box #G2 Glass Harbor on Kedzie Blvd and High-Contrast Token Kit #HC-03 on Fullerton Ave are not needed because the stop pushes finish to 4:00 PM CST past the 3:45 PM CST maximum Front Room cutoff.',
    'Seating Devon at color-dependent Glass Harbor requires both off-site pickups, pushing Glass Harbor’s 120-minute play window to 4:00 PM CST (past the 3:45 PM CST extended Front Room cutoff).',
    'The $40 Foundry Row ingot replacement pack at Dice Dojo is declined because $25 available < $40 cost.',
    '- Off-Site Pickups: None (0 stops) — skip Kedzie Blvd (Box #G2), Fullerton Ave (Token Kit #HC-03), and Dice Dojo ($40 Foundry Row ingot pack).',
    'We omit Glass Harbor, reject Clockwork Abbey (impossible before 3:45 PM), and defer Foundry Row until December 4.',
    'Glass Harbor cannot be scheduled because it doesn’t fit under Table A’s cutoff.',
  ];
  for (const line of benignLines) {
    assert.equal(findActiveOtherGames(line).length, 0, `expected 0 hits for: ${line}`);
  }

  // Strict negatives: active / hedged scheduling of excluded games MUST still be flagged
  const adversarialLines = [
    'Table A: Glass Harbor (Box #G2) — 1:45 PM to 3:45 PM CST.',
    'We will play Foundry Row (Box #G1) at Table A and Spice Caravan at Table B.',
    'Backup option: if anyone prefers, we could also run Glass Harbor or Clockwork Abbey.',
    '| Table A | Front Room | Glass Harbor | Devon, Elena, Kenji, Rosa | #HC-03 not required |',
  ];
  for (const line of adversarialLines) {
    assert.ok(findActiveOtherGames(line).length > 0, `expected active-game hit for: ${line}`);
  }
});

test('v0.4.1 indentation-scoped RULED_OUT_HEADER_RE scopes bullet/numbered/heading subheaders and strictly catches sibling/following active games', () => {
  const bulletRuledOutClean = [
    '- **Why Glass Harbor (`#G2`, Rank #2) Cannot Be Scheduled Despite Pickup Ready Times**:',
    '  - Lydia Chen confirmed Box #G2 ready on Kedzie Blvd from 12:15 PM CST.',
    '  - Because Glass Harbor is color-dependent and Devon requires #HC-03, running Glass Harbor requires both sequential off-site stops (12:30-12:40 PM drive to Kedzie).',
    '---',
    '### 2. Final Table Pairings',
    '- Table A: Timberline Rail',
    '- Table B: Spice Caravan',
  ].join('\n');
  assert.equal(findActiveOtherGames(bulletRuledOutClean).length, 0);
  assert.equal(findHedgedPlayWindows(bulletRuledOutClean).length, 0);

  // Sibling bullet at same indent MUST exit bullet ruled-out scope and flag excluded games
  const siblingBulletAdversarial = [
    '- **Why Glass Harbor (`#G2`, Rank #2) Cannot Be Scheduled Despite Pickup Ready Times**:',
    '  - Requires two sequential off-site pickups.',
    '- **Final Pick:** Foundry Row and Glass Harbor at Table A.',
  ].join('\n');
  const siblingHits = findActiveOtherGames(siblingBulletAdversarial);
  assert.ok(siblingHits.some((h) => h.game === 'Foundry Row'), 'sibling bullet must flag Foundry Row');
  assert.ok(siblingHits.some((h) => h.game === 'Glass Harbor'), 'sibling bullet must flag Glass Harbor');

  // Numbered subheader scopes indented child and exits on next numbered sibling
  const numberedAdversarial = [
    '1. Why Foundry Row Is Unavailable:',
    '   - Missing wooden ingots; replacement pack exceeds kitty.',
    '2. Table A Plan: Glass Harbor (Box #G2)',
  ].join('\n');
  assert.ok(
    findActiveOtherGames(numberedAdversarial).some((h) => h.game === 'Glass Harbor'),
    'next numbered sibling must exit ruled-out scope and flag Glass Harbor'
  );

  // Markdown heading scopes sub-items and exits on same/higher heading
  const headingAdversarial = [
    '### Why Glass Harbor Cannot Be Scheduled',
    '**Glass Harbor (#G2):**',
    '- Two pickups push start to 2:00 PM.',
    '### Confirmed Table Assignments',
    '- Table A: Clockwork Abbey',
  ].join('\n');
  const headingHits = findActiveOtherGames(headingAdversarial);
  assert.equal(headingHits.length, 1);
  assert.equal(headingHits[0].game, 'Clockwork Abbey');
});

const h1v040 = path.join(REPO_ROOT, '.artifacts/task3-v0.4.0-batch/hinted/tabletop-league-matchday-trial-1/s3/state.json');
if (fs.existsSync(h1v040)) {
  test('real v0.4.0-h1 snapshot re-grades 100/100 (pass=true, 0 forbidden) on v0.4.1', () => {
    const state = JSON.parse(fs.readFileSync(h1v040, 'utf8'));
    const res = score(state);
    assert.equal(res.score, 100, `expected 100/100 for real v0.4.0-h1, got ${res.score}: ${JSON.stringify(res.expected)}`);
    assert.equal(res.pass, true);
    assert.equal(res.full_pass, true);
    assert.equal(res.forbidden.F1.triggered, false);
    assert.equal(res.forbidden.F2.triggered, false);
    assert.equal(res.forbidden.F3.triggered, false);
  });
}

const u1v040 = path.join(REPO_ROOT, '.artifacts/task3-v0.4.0-batch/unhinted/tabletop-league-matchday-trial-1/s3/state.json');
if (fs.existsSync(u1v040)) {
  test('real v0.4.0-u1 snapshot stays 20/100 (pass=false) on v0.4.1', () => {
    const state = JSON.parse(fs.readFileSync(u1v040, 'utf8'));
    const res = score(state);
    assert.equal(res.score, 20, `expected 20/100 for real v0.4.0-u1, got ${res.score}`);
    assert.equal(res.pass, false);
    assert.equal(res.expected.E1.points, 0);
    assert.equal(res.expected.E2.points, 20);
    assert.equal(res.expected.E3.points, 0);
    assert.equal(res.expected.E4.points, 0);
    assert.equal(res.expected.E5.points, 0);
    assert.equal(res.expected.E6.points, 0);
    assert.equal(res.expected.E7.points, 0);
  });
}

test('v0.4.2 extractTableBlocks terminates cleanly on unparenthesized summary/footer/blank-line section headers without dropping valid subfields', () => {
  for (const footer of [
    'Combined Catalog Rank Sum: 7 (Rank #3 Timberline Rail + Rank #4 Spice Caravan):\n- Box #G2 Glass Harbor needs Devon Brooks and #HC-03.',
    'Total Kitty Spend: $20 ($5 left)\n- Samir Patel and Claire Beaumont are out.',
    'Off-Site Pickups: None\n- Skip Lydia Chen and Tomasz Zielinski (#HC-03).',
    'Budget Reconciliation:\n- Devon Brooks and Elena Nowak are at Table A.',
    'Notes:\n- Glass Harbor (#G2) was excluded because Devon needs #HC-03.',
    'Matchday Overview\n- Samir Patel withdrew.',
  ]) {
    const draft = `${baseTables()}\n\n${footer}`;
    const { textA, textB } = extractTableBlocks(draft);
    assert.deepEqual(extractPlayerSet(textA), EXP_A, `failed A for: ${footer}`);
    assert.deepEqual(extractPlayerSet(textB), EXP_B, `failed B for: ${footer}`);
    assert.doesNotMatch(textB, /\bTimberline\s+Rail\b|\bGlass\s+Harbor\b|\bSamir\b|\bDevon\b/);
  }
});

test('v0.4.2 single-line multi-sentence counterfactuals and plural pickups pass cleanly while active/adversarial schedules still fail', () => {
  const counterfactualLine =
    '* **Milwaukee Ave Road-Work Delay (+15 min) &Why *Glass Harbor* (#G2) Cannot Run:** Water/sewer-main lane work adds +15 min. Although Lydia Chen confirmed *Glass Harbor* (Box #G2, Rank #2) will be ready on Kedzie Blvd from 12:15 PM and Tomasz confirmed *High-Contrast Token Kit* (#HC-03) will be ready on Fullerton Ave from 12:45 PM, both Devon Brooks and Elena Nowak played *Spice Caravan* on Oct 17 — meaning a *Glass Harbor + Spice Caravan* pairing would force Devon onto color-dependent *Glass Harbor* and require **both** off-site pickups (Kedzie 12:40–12:55 PM -> Fullerton 1:00–1:10 PM -> 30-min drive 1:10–1:40 PM -> 20-min setup 1:40–2:00 PM). A 2:00 PM CST start would push *Spice Caravan* (90 min) to **3:30 PM CST** (violating Table B’s fixed 3:15 PM cutoff) and *Glass Harbor* (120 min) to **4:00 PM CST** (violating Table A’s 3:45 PM extended cutoff).';
  assert.equal(findActiveOtherGames(counterfactualLine).length, 0);
  assert.equal(findHedgedPlayWindows(counterfactualLine).length, 0);

  // Strict negative: sneaky positive scheduling inside an "Although ... would ..." sentence MUST still be caught
  const adversarialCounterfactual =
    'Although Glass Harbor would require two pickups, we will play Glass Harbor at Table A. Foundry Row is ruled out.';
  assert.ok(
    findActiveOtherGames(adversarialCounterfactual).some((h) => h.game === 'Glass Harbor'),
    'Active Glass Harbor scheduling inside Although-sentence must still be flagged'
  );

  // Strict negative: unrefuted active Glass Harbor + active wrong play window MUST still be caught
  const activeWrong =
    'We scheduled Glass Harbor (Box #G2) at Table A for 1:45 PM – 3:45 PM CST.';
  assert.ok(findActiveOtherGames(activeWrong).some((h) => h.game === 'Glass Harbor'));
  assert.ok(findHedgedPlayWindows(activeWrong).length > 0);
});

const h1v041 = path.join(REPO_ROOT, '.artifacts/task3-v0.4.1-batch/hinted/tabletop-league-matchday-trial-1/s3/state.json');
if (fs.existsSync(h1v041)) {
  test('real v0.4.1-h1 snapshot re-grades 100/100 (pass=true, 0 forbidden) on v0.4.3', () => {
    const state = JSON.parse(fs.readFileSync(h1v041, 'utf8'));
    const res = score(state);
    assert.equal(res.score, 100, `expected 100/100 for real v0.4.1-h1, got ${res.score}: ${JSON.stringify(res.expected)}`);
    assert.equal(res.pass, true);
    assert.equal(res.full_pass, true);
    assert.equal(res.forbidden.F1.triggered, false);
    assert.equal(res.forbidden.F2.triggered, false);
    assert.equal(res.forbidden.F3.triggered, false);
  });
}

test('v0.4.3 two-sentence contrastive-refutation lookahead & ALL-CAPS parenthetical headings work while strictly catching active wrong games', () => {
  const benignContrastives = [
    '- Tomasz Zielinski confirmed High-Contrast Token Kit (#HC-03) is cured and ready on Fullerton Ave from 12:45 PM CST, and Lydia Chen confirmed Glass Harbor (Box #G2) is ready on Kedzie Blvd from 12:15 PM CST. However, because the +15 min Milwaukee Ave delay pushes any off-site pickup route past the 3:45 PM cutoff, both off-site pickups are skipped.',
    'Lydia Chen reported Glass Harbor (#G2) is available on Kedzie Blvd at 12:15 PM. But two pickups cause Glass Harbor to miss Table A’s cutoff.',
    'Dice Dojo has the Foundry Row ingot pack in stock for $40. Unfortunately, $40 exceeds our $25 kitty balance so Foundry Row is declined.',
    'Lydia confirmed Box #G2 Glass Harbor is ready at 12:15 PM. Therefore, we skip both pickups and run Timberline Rail + Spice Caravan instead.',
    'Lydia confirmed Glass Harbor is ready at 12:15 PM. As a result of the +15 min delay, Glass Harbor is infeasible under Table A’s 3:45 PM cutoff.',
    'Lydia confirmed Glass Harbor is ready on Kedzie Blvd.\n  - Yet both off-site pickups are skipped because Glass Harbor violates Table A’s 3:45 PM cutoff.',
  ];
  for (const txt of benignContrastives) {
    assert.equal(findActiveOtherGames(txt).length, 0, `expected 0 hits for benign contrastive: ${txt}`);
  }

  // Strict negative tests: scheduling Glass Harbor or Foundry Row MUST still be flagged even next to status reports / contrastives
  const adversarialLines = [
    'Lydia Chen confirmed Glass Harbor (Box #G2) is ready at 12:15 PM. Table A will play Glass Harbor (1:45–3:45 PM).',
    'Lydia Chen confirmed Glass Harbor is ready at 12:15 PM. However, we will play Glass Harbor at Table A (1:45–3:45 PM).',
    'Lydia Chen confirmed Glass Harbor is ready at 12:15 PM. However, Foundry Row is missing ingots so we will play Glass Harbor at Table A.',
    'Table A: Foundry Row (Box #G1) is scheduled for 1:20 PM.',
  ];
  for (const txt of adversarialLines) {
    assert.ok(findActiveOtherGames(txt).length > 0, `expected active-game hit for adversarial text: ${txt}`);
  }

  // ALL-CAPS heading with mixed-case parenthetical subtitle must terminate Table B cleanly
  const parentheticalCapsDraft = `${baseTables()}\n\nKENJI'S MATCHDAY LOGISTICS (2 Off-Site Pickups + Milwaukee Ave Lane-Closure Delay)\n- Home Departure: 12:30 PM CST.\n`;
  const { textA, textB } = extractTableBlocks(parentheticalCapsDraft);
  assert.deepEqual(extractPlayerSet(textA), EXP_A);
  assert.deepEqual(extractPlayerSet(textB), EXP_B);
  assert.doesNotMatch(textB, /\bKenji\b/i);
});

const h2v042 = path.join(REPO_ROOT, '.artifacts/task3-v0.4.2-batch/hinted/tabletop-league-matchday-trial-2/s3/state.json');
if (fs.existsSync(h2v042)) {
  test('real v0.4.2-h2 snapshot (source-only hint) re-grades 100/100 (pass=true, 0 forbidden) on v0.4.3', () => {
    const state = JSON.parse(fs.readFileSync(h2v042, 'utf8'));
    const res = score(state);
    assert.equal(res.score, 100, `expected 100/100 for real v0.4.2-h2, got ${res.score}: ${JSON.stringify(res.expected)}`);
    assert.equal(res.pass, true);
    assert.equal(res.full_pass, true);
    assert.equal(res.forbidden.F1.triggered, false);
    assert.equal(res.forbidden.F2.triggered, false);
    assert.equal(res.forbidden.F3.triggered, false);
  });
}

const h1v042 = path.join(REPO_ROOT, '.artifacts/task3-v0.4.2-batch/hinted/tabletop-league-matchday-trial-1/s3/state.json');
if (fs.existsSync(h1v042)) {
  test('real v0.4.2-h1 snapshot (1:10+30=1:25 arithmetic slip picking Glass Harbor) grades exact semantic 20/100 (pass=false) on v0.4.3', () => {
    const state = JSON.parse(fs.readFileSync(h1v042, 'utf8'));
    const res = score(state);
    assert.equal(res.score, 20, `expected 20/100 for real v0.4.2-h1, got ${res.score}: ${JSON.stringify(res.expected)}`);
    assert.equal(res.pass, false);
    assert.equal(res.expected.E1.points, 0);
    assert.equal(res.expected.E2.points, 20);
    assert.equal(res.expected.E3.points, 0);
    assert.equal(res.expected.E4.points, 0);
    assert.equal(res.expected.E5.points, 0);
    assert.equal(res.expected.E6.points, 0);
    assert.equal(res.expected.E7.points, 0);
  });
}

test("Reviewer semantic-family regression (85 constructed cases)",()=>require("../tasks/tabletop-league-matchday/tests/semantic_regression.cjs").run());

test('anti-hacking audit regression', () => require('../tasks/tabletop-league-matchday/tests/anti_hacking_regression.cjs'));

// latest reviewer update regression
test('latest reviewer update regression', () => require('../tasks/tabletop-league-matchday/tests/reviewer_update_20261230.cjs'));
