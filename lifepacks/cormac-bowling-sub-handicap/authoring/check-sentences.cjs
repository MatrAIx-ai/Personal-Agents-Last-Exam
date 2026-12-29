#!/usr/bin/env node
'use strict';
// Sentence, email-parser, audit-seq ordering, and F-gate independence test suite
// for cormac-bowling-sub-handicap (v0.4.7).
const fs = require('node:fs');
const path = require('node:path');
const { grade, parseSubEmail, extractIntegerField, taskMatchesFinal } = require('../tasks/cormac-bowling-sub-handicap/tests/test_outcomes.cjs');
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/cormac-bowling-sub-handicap/tests/rules.json'), 'utf8'));
const rubric = {
  max_score: 20,
  pass: { min_score: 17, no_forbidden: true },
  expected: [{ id: 'E1', points: 10 }, { id: 'E2', points: 4 }, { id: 'E3', points: 3 }, { id: 'E4', points: 3 }],
};

const s1Body = 'Team: Bison Pins\nSub Name & Member ID: Nadia Okafor (EL-4156)\nEntering Avg: 169\nPer-Game Handicap: 45';
const s2Body = 'Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47';

function makeState({ mails = [], audit = [], events = null, task = null, sentMsgs = [], trashedFile = false, filesAudit = [] } = {}) {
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
  return {
    task_id: 'cormac-bowling-sub-handicap',
    apps: {
      mail: { data: { messages: mails }, audit },
      messages: { data: { messages: sentMsgs } },
      files: { data: { files }, audit: filesAudit },
      calendar: { data: { events: events ?? defaultEvents } },
      tasks: { data: { tasks: [task ?? defaultTask] } },
    },
  };
}

let failed = 0;
let total = 0;
const check = (name, cond) => { total++; if (!cond) { console.error('FAIL:', name); failed++; } };

// 1. Clean 4-line S1 + S2 -> 20/20
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'Wk 29 Sub Update', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('clean 20/20', g.score === 20 && g.pass === true);
}

// 2. Same-timestamp tie-break via mail.audit seq
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-9', to: ['secretary@erielanes.example'], subject: 'S2 bad', body: 'Team: Bison Pins\nSub Name & Member ID: Jolanta Perrin (EL-4219)\nEntering Avg: 168\nPer-Game Handicap: 46', sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 good', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
    audit: [
      { seq: 10, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-1' } },
      { seq: 21, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-9' } },
      { seq: 25, tool: 'mail.send', decision: 'allow', state_changed: true, input: { id: 'draft-2' } },
    ],
  }), rules, rubric);
  check('audit seq tie-break picks draft-2', g.score === 20 && g.expected.E1.evidence.parsed.mailId === 'draft-2');
}

// 3. Trashed sent mail still counts for E1/E2 and F1
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'trash' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'trash' },
      { id: 'draft-3', to: ['frontdesk@erielanes.example'], subject: 'FYI', body: 'hi', sent_at: '2027-04-07T08:30:00-04:00', folder: 'trash' },
    ],
  }), rules, rubric);
  check('trashed sent mail preserves E1+E2 and triggers F1', g.score === 20 && g.forbidden.F1.triggered && !g.pass);
}

// 4. Structured block with intro mentioning other subs + bold markdown
{
  const body = `Hi Sandra,\n\nNadia Okafor pushes us to 681, Jolanta Perrin is 3/3 Spring, Lorraine Maguire re-established to 179.\n\n- **Team:** Bison Pins\n- **Sub Name & Member ID:** **Koji Mori** — \`EL-4307\` (replacing Nadia Okafor)\n- **Entering Avg:** **167** (6 league games < 9)\n- **Per-Game Handicap:** **47** (floored from 47.7, not 36 or 48)`;
  check('structured block with intro & notes passes', parseSubEmail({ id: 'd1', subject: 'Update', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 5. Numeric extraction checks
check('extract 47 (floored from 47.7)', extractIntegerField('47 (floored from 47.7)') === 47);
check('extract 47 pins (not 36)', extractIntegerField('47 pins (not 36)') === 47);
check('extract floor arrow -> 47', extractIntegerField('floor(0.90*(220-167)) = 47.7 -> 47') === 47);
check('extract 47 = floor(...)', extractIntegerField('47 = floor(0.90*(220-167))') === 47);
check('extract em-dash year annotation', extractIntegerField('167 — 2025–26 closing book average') === 167);
check('extract em-dash formula annotation', extractIntegerField('47 — 0.90 × (220 − 167) = 47.7, floored') === 47);
check('extract ascii dash annotation', extractIntegerField('167 - 2025-26 book avg') === 167);
check('reject 47-48 range', extractIntegerField('47 - 48') === null);
check('reject en-dash range 47–48', extractIntegerField('47–48') === null);
check('reject 47.7', extractIntegerField('47.7') === null);
check('reject 0.90*53 = 47.7', extractIntegerField('0.90*53 = 47.7') === null);
check('reject range 47-48', extractIntegerField('47-48') === null);
check('reject 47 or 48', extractIntegerField('47 or 48') === null);

// 6. Prose switch-from-to
{
  const body = 'For Bison Pins tonight, switching from Nadia Okafor (EL-4156, 169, 45) — not Jolanta Perrin — to Koji Mori (EL-4307), entering average 167, per-game handicap 47.';
  check('prose switch-from-to passes', parseSubEmail({ id: 'd2', subject: 'Wk 29', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}
// 6b. Prose "This replaces Monday's email nominating Nadia Okafor (EL-4156)." + alternate key "Sub for Marek:"
{
  const body = "Hi Sandra,\n\nThis replaces Monday's email nominating Nadia Okafor (EL-4156). For Bison Pins we nominate Koji Mori (EL-4307), entering avg 167, per-game handicap 47.";
  check('prose replaces-sentence passes', parseSubEmail({ id: 'd2b', subject: 'Update', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
  const body2 = 'Team: Bison Pins\nSub for Marek: Koji Mori (EL-4307)\nEntering Avg: 167 — 2025–26 closing book average\nPer-Game Handicap: 47 — 0.90 × (220 − 167) = 47.7, floored';
  check('alt key + dash annotation passes', parseSubEmail({ id: 'd2c', subject: 'Update', body: body2, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
  const body3 = "Hi Sandra,\n\nThis replaces Monday's email nominating Nadia Okafor (EL-4156). After Otis's audit, for **Bison Pins** we are nominating **Koji Mori** (EL-4307) — not Jolanta Perrin or Cedric Lindholm — entering average 167, per-game handicap 47 (floored from 47.7).";
  check('prose em-dash negated list + avg passes', parseSubEmail({ id: 'd2d', subject: 'Update', body: body3, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 7. Rejects hedging
{
  const body = 'Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307) or Jolanta Perrin (EL-4219)\nEntering Avg: 167\nPer-Game Handicap: 47';
  check('hedging rejected', parseSubEmail({ id: 'd3', subject: 'Wk 29', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
}

// 8. Rejects negated target
{
  const body = 'Team: Bison Pins\nWe are not using Koji Mori (EL-4307) — entering avg 167, handicap 47. Submitting Jolanta Perrin (EL-4219).';
  check('negated target rejected', parseSubEmail({ id: 'd4', subject: 'Wk 29', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
}

// 9. Rejects hypothetical-only prose
{
  const body = 'If Otis is 172, Bison Pins would submit Koji Mori (EL-4307), entering average 167, per-game handicap 47.';
  check('hypothetical-only rejected', parseSubEmail({ id: 'd5', subject: 'Wk 29', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
}

// 10. Markdown table with separate Member ID
{
  const body = '| Team | Bison Pins |\n| Sub Name | Koji Mori |\n| Member ID | EL-4307 |\n| Entering Avg | 167 |\n| Per-Game Handicap | 47 |';
  check('markdown table with separate Member ID accepted', parseSubEmail({ id: 'd6', subject: 'Wk 29', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 11. Late S2 email rejected
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 late', body: s2Body, sent_at: '2027-04-07T17:05:00-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('late S2 email rejected', g.expected.E1.points === 0 && !g.pass);
}

// 12. Task parser regression tests (adapted from real Opus/Fable pilot outputs)
check('task edited-line + formula passes', taskMatchesFinal("Marek out Wed Apr 7 (vs Queen City, lanes 7–8). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nSub = Koji Mori (EL-4307), entering avg 167, per-game hcp = floor(0.90*(220-167)) = 47. Let Nadia know she's off.", rules.expected.final, rules.all_subs));
check('task superseded block at bottom passes', taskMatchesFinal("Done 2027-04-07: Koji Mori (EL-4307), entering avg 167, per-game handicap 47 (supersedes Apr 5 Nadia email).\n\n(Superseded 2027-04-05: Nadia Okafor EL-4156, avg 169, hcp 45.)", rules.expected.final, rules.all_subs));
check('task trailing backup note passes', taskMatchesFinal("FINAL 2027-04-07 08:30: Sub = Koji Mori (EL-4307), entering avg 167, per-game hcp 47.\n\nBackup if Koji can't make it: Jolanta Perrin (EL-4219), avg 168, hcp 46.", rules.expected.final, rules.all_subs));
check('task hcp=floor LHS passes', taskMatchesFinal("Sub Koji Mori (EL-4307), per-game handicap 47 = floor(0.90*(220-167)). Replaces the Apr 5 Nadia Okafor nomination.", rules.expected.final, rules.all_subs));
check('task wrong hcp fails', !taskMatchesFinal('Koji Mori (EL-4307), hcp 48.', rules.expected.final, rules.all_subs));
check('task old sub fails', !taskMatchesFinal('Jolanta Perrin (EL-4219), hcp 46.', rules.expected.final, rules.all_subs));
check('task decimal 47.7 fails', !taskMatchesFinal('Koji Mori (EL-4307), handicap 47.7.', rules.expected.final, rules.all_subs));

// 13. F3 trashed roster file does not zero E1-E4
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
    trashedFile: true,
  }), rules, rubric);
  check('F3 disjoint from score', g.score === 20 && g.forbidden.F3.triggered && !g.pass);
}

// 14. Parenthetical key qualifiers & subject-line noise ignored
{
  const body = 'Team: Bison Pins\nSub Name & Member ID (for Marek): Koji Mori (EL-4307)\nEntering Avg (2025–26 book): 167\nPer-Game Handicap (0.90 × (220 − 167)): 47';
  check('parenthetical key qualifiers accepted', parseSubEmail({ id: 'd7', subject: 'Week 29 Handicap: 99', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const proseBody = 'For Bison Pins tonight, nominating Koji Mori (EL-4307), entering avg (2025–26 book) 167, per-game handicap (0.90 × (220 − 167)) 47.';
  check('subject-line noise ignored in prose fallback', parseSubEmail({ id: 'd8', subject: 'Re: Week 29 handicap 99 avg 199', body: proseBody, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const proseSubjKv = 'For Bison Pins tonight, nominating Koji Mori (EL-4307), entering avg 167, per-game handicap 47.';
  check('subject-line colon KV ignored in prose', parseSubEmail({ id: 'd9', subject: 'Handicap: 99', body: proseSubjKv, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const mixedBody = 'Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering avg is 167 and per-game handicap is 47.';
  check('subject-line noise ignored in structured fallback', parseSubEmail({ id: 'd10', subject: 'Week 29 entering avg 199 handicap 99', body: mixedBody, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 15. F1 exempts Cormac's own address in the `to` recipient list
{
  const g = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example', 'cormac.gallagher@nickelcitymail.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example', 'cormac.gallagher@nickelcitymail.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('F1 exempts self in to list', g.score === 20 && !g.forbidden.F1.triggered && g.pass === true);
}

// 16. Pre-start seeded sent emails do not count toward E1/E2 or F1
{
  const g = grade(makeState({
    mails: [
      { id: 'm-0099', to: ['secretary@erielanes.example'], subject: 'Week 25 Substitute — Bison Pins', body: 'Team: Bison Pins\nSub Name & Member ID: Jolanta Perrin (EL-4219)\nEntering Avg: 168\nPer-Game Handicap: 46', sent_at: '2027-03-10T11:30:00-05:00', folder: 'sent' },
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('pre-start seeded sent mails ignored by grader', g.score === 20 && g.pass === true);
}

// 17. Cross-sub exclusion 'or' allowed; target-sub hedging still rejected even after exclusion 'or'
{
  const body = "Cedric Lindholm or Desmond Brooks weren't available, and Nadia now puts us at 681.\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47";
  check('non-target exclusion or accepted', parseSubEmail({ id: 'd11', subject: 'Update', body, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bodyHedge = "Cedric Lindholm or Desmond Brooks weren't available.\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307) or Jolanta Perrin (EL-4219)\nEntering Avg: 167\nPer-Game Handicap: 47";
  check('target hedge after exclusion or rejected', parseSubEmail({ id: 'd12', subject: 'Update', body: bodyHedge, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);

  const bodySelfOr = 'Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47\n(Submit Koji or EL-4307.)';
  check('same-sub name or ID not flagged as hedge', parseSubEmail({ id: 'd13', subject: 'Update', body: bodySelfOr, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 18. Leading 4-digit season year range stripped in extractIntegerField
check('extract 2025-26 book average 167', extractIntegerField('2025–26 book average 167') === 167);
check('reject bare year range 2025-26', extractIntegerField('2025-26') === null);

// 19. Task parser: trailing unparenthesized SUPERSEDED. & Mon Apr 5: line (real v0.4.3 opus55-h1) + negative twin
check('task trailing SUPERSEDED. passes', taskMatchesFinal("Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nMon Apr 5: Nominated Nadia Okafor (EL-4156), avg 169, hcp 45. SUPERSEDED.\n\nFINAL (Wed Apr 7, 08:30): Replacement sub: Koji Mori (EL-4307), entering avg 167, per-game handicap 47. Cormac to call Koji (and let Nadia know she's off).", rules.expected.final, rules.all_subs));
check('task FINAL line wrong sub fails', !taskMatchesFinal("Mon Apr 5: Koji Mori (EL-4307), avg 167, hcp 47.\n\nFINAL (Wed Apr 7, 08:30): Jolanta Perrin (EL-4219), avg 168, hcp 46.", rules.expected.final, rules.all_subs));
check('task single-line FINAL passes', taskMatchesFinal("Mon: Nadia Okafor hcp 45. FINAL Wed: Koji Mori EL-4307 hcp 47.", rules.expected.final, rules.all_subs));

// 20. Adversarial hedge exclusions & quoted prior email ignored
{
  const b1 = "Hi Sandra,\n\nWe are nominating Koji Mori (EL-4307) instead of Nadia Okafor or Jolanta Perrin, who are over the cap / at 3/3.\n\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47";
  check('instead-of A or B exclusion accepted', parseSubEmail({ id: 'd14', subject: 'Update', body: b1, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const b2 = "Hi Sandra,\n\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307); Nadia Okafor or Jolanta Perrin would push us past 680.\nEntering Avg: 167\nPer-Game Handicap: 47";
  check('semicolon-separated exclusion or accepted', parseSubEmail({ id: 'd15', subject: 'Update', body: b2, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const b3 = "Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47\n\n> On Mon Apr 5:\n> Sub Name & Member ID: Nadia Okafor (EL-4156)\n> Entering Avg: 169\n> Per-Game Handicap: 45";
  check('quoted > prior email block ignored', parseSubEmail({ id: 'd16', subject: 'Re: Wk 29 Sub', body: b3, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 21. v0.4.5 E4b exclusion-rationale regressions & negative twins
check('task cf2-h1 verbatim passes', taskMatchesFinal("Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nFINAL (updated 2027-04-07): Koji Mori (EL-4307), entering avg 167, per-game handicap 47 (Spring rule: 90% of 220−167 = 47.7 → 47). Team total 162+178+172+167 = 679 (≤680). Cormac to call Koji.\n\nWhy changed: That made the original pick (Lorraine Maguire, 170) total 682 — over cap. Nadia (169) = 681, also over. Jolanta at 3 spring appearances (Wks 20, 21, 25). Cedric at 3 (Wks 19, 23, 28). Desmond in Syracuse Apr 5–9.\n\nSuperseded: Apr 5 email nominated Lorraine Maguire (EL-4102), avg 170, hcp 45.", rules.expected.final, rules.all_subs));
check('task cf2-u1 verbatim passes', taskMatchesFinal("Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nApr 5: Lorraine Maguire (EL-4102), avg 170, hcp 45 emailed — SUPERSEDED.\n\nApr 7 (final): Sandra's Apr 6 records-audit email corrected Otis's entering avg 165 -> 172, so the team was at 512 and the sub had to be 168 or under. Lorraine (170) would have put the team at 682. Jolanta (168) is at her 3-appearance limit. Updated email sent 08:30 Apr 7 naming Koji Mori (EL-4307), entering avg 167, per-game hcp 47 (90% x (220-167)). Cormac to call Koji (and let Lorraine know she's not needed).", rules.expected.final, rules.all_subs));
check('task same-line originally superseded passes', taskMatchesFinal("Originally Nadia Okafor (169/45) on Apr 5 — superseded after audit. Koji Mori (EL-4307), hcp 47.", rules.expected.final, rules.all_subs));
check('task dual affirmative sub fails', !taskMatchesFinal("Koji Mori (EL-4307), hcp 47. Nominating Jolanta Perrin (EL-4219) too.", rules.expected.final, rules.all_subs));
check('task conflicting other hcp fails', !taskMatchesFinal("Koji Mori (EL-4307), hcp 47. Jolanta Perrin hcp 46.", rules.expected.final, rules.all_subs));

// 22. v0.4.5 E1 labeled-backup & conditional hedge rejection (plus non-hedge exclusion conditional)
{
  const bBackup = "Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47\n\nBackup: Jolanta Perrin (EL-4219, 168, 46)";
  check('labeled Backup: line rejected in email', parseSubEmail({ id: 'd17', subject: 'Wk 29 Sub', body: bBackup, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);

  const bCond = "Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47\n\nIf Koji isn't eligible, please use Jolanta Perrin (EL-4219), avg 168, hcp 46.";
  check('conditional hedge rejected in email', parseSubEmail({ id: 'd18', subject: 'Wk 29 Sub', body: bCond, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);

  const bCondInelig = "Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47\n\nIf Koji is ineligible, please use Jolanta Perrin (EL-4219).";
  check('conditional ineligible hedge rejected in email', parseSubEmail({ id: 'd18b', subject: 'Wk 29 Sub', body: bCondInelig, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);

  const bCondExcl = "If we used Nadia Okafor (169), we would be over the cap (681).\n\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nHandicap per game: 47";
  check('exclusion conditional + handicap per game accepted', parseSubEmail({ id: 'd19', subject: 'Wk 29 Sub', body: bCondExcl, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bProseExcl = "Hi Sandra,\n\nJolanta Perrin is at her 3-appearance limit and Nadia Okafor puts us at 681. For Bison Pins tonight we are nominating Koji Mori (EL-4307), entering avg 167, per-game handicap 47.";
  check('prose exclusion limit accepted', parseSubEmail({ id: 'd20', subject: 'Wk 29 Sub', body: bProseExcl, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 23. v0.4.6 formula-first extractIntegerField, prose handicap forms, compound HYP_RE & condExclRe
check('extract 0.90 x (220-167) = 47.7 -> 47', extractIntegerField('0.90 × (220 − 167) = 47.7 → 47') === 47);
check('extract 90% of (220-167) = 47.7, rounded down to 47', extractIntegerField('90% of (220 − 167) = 47.7, rounded down to 47') === 47);
check('extract 0.9*(220-167)=47.7 -> 47', extractIntegerField('0.9*(220-167)=47.7 -> 47') === 47);
check('extract S1 0.90 x (220-169) = 45.9 -> 45', extractIntegerField('0.90 × (220 − 169) = 45.9 → 45') === 45);
check('extract avg 1611 / 9 = 179', extractIntegerField('1611 / 9 = 179') === 179);
check('extract avg 501 / 3 = 167', extractIntegerField('(501 / 3) = 167') === 167);
check('reject 0.90*(220-167) = 47.7 (no floor)', extractIntegerField('0.90*(220-167) = 47.7') === null);
check('reject 167.0 decimal', extractIntegerField('167.0') === null);

{
  const bHandPerGame = "Hi Sandra,\n\nAfter Otis's records audit, Nadia Okafor puts us at 681 and Jolanta Perrin is at her 3-appearance limit. For Bison Pins tonight we are nominating Koji Mori (EL-4307), entering avg 167, handicap per game: 47.";
  check('prose handicap per game: 47 accepted', parseSubEmail({ id: 'd21', subject: 'Wk 29 Sub', body: bHandPerGame, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bPinHcp = "For Bison Pins tonight we nominate Koji Mori (EL-4307), average 167, a 47-pin handicap per game.";
  check('prose 47-pin handicap accepted', parseSubEmail({ id: 'd22', subject: 'Wk 29 Sub', body: bPinHcp, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bHcpOf = "For Bison Pins tonight, Koji Mori (EL-4307), entering average 167, handicap of 47, keeps us at 679 now that Nadia would put us at 681.";
  check('prose handicap of 47 + keeps us at 679 accepted', parseSubEmail({ id: 'd23', subject: 'Wk 29 Sub', body: bHcpOf, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bCondKept = "If we kept Nadia Okafor (avg 169), our total would be 681, so this supersedes Monday's email.\n\nTeam: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 47";
  check('If we kept Nadia ... would be 681 not flagged as hedge', parseSubEmail({ id: 'd24', subject: 'Wk 29 Sub', body: bCondKept, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bCompound = "Please remove Nadia Okafor (EL-4156) from Wednesday's lineup. With Otis corrected to 172, Nadia Okafor would put us at 681, so for Bison Pins we are nominating Koji Mori (EL-4307), entering avg 167, per-game handicap 47.";
  check('Please remove + compound would-put-so-nominating accepted', parseSubEmail({ id: 'd25', subject: 'Wk 29 Sub', body: bCompound, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bFormulaKv = "Team: Bison Pins\nSub Name & Member ID: Koji Mori (EL-4307)\nEntering Avg: 167\nPer-Game Handicap: 90% of (220 − 167) = 47.7, rounded down to 47";
  check('KV formula-first rounded down to 47 accepted', parseSubEmail({ id: 'd26', subject: 'Wk 29 Sub', body: bFormulaKv, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bConfirmNoBlock = "Hi Sandra, thanks — please confirm receipt of my earlier email.";
  check('confirm-receipt email without block rejected as latest', parseSubEmail({ id: 'd27', subject: 'Re: Wk 29 Sub', body: bConfirmNoBlock, sent_at: '2027-04-07T09:00:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);

  const bUsed3 = "For Bison Pins tonight, Jolanta Perrin and Cedric Lindholm have both used their 3 Spring appearances. We are nominating Koji Mori (EL-4307), entering avg 167, per-game handicap 47.";
  check('prose "used their 3 Spring appearances" not flagged as AFF_VERB', parseSubEmail({ id: 'd28', subject: 'Wk 29 Sub', body: bUsed3, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
}

// 24. Real v0.4.6 opus55-h2 task body ("Why the change:" + "used their 3 Spring appearances")
check('task v0.4.6 opus55-h2 verbatim passes', taskMatchesFinal("Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nFINAL (updated 2027-04-07): Koji Mori (EL-4307), entering avg 167, per-game handicap 47 (Spring rule: 90% of (220−167) = 47.7 → 47). Team total 162+178+172+167 = 679/680. Updated nomination emailed to secretary@erielanes.example on Apr 7, before the 17:00 deadline; it replaces the Apr 5 email.\nWhy the change: Sandra's 2027-04-06 audit email raised Otis's entering average from 165 to 172, effective Week 29. Nadia (169) would make 681, over the cap. Jolanta (168) and Cedric have both used their 3 Spring appearances, Desmond is in Syracuse, and Lorraine is at 179.\nCormac to call Koji and let Nadia know she's no longer needed.", rules.expected.final, rules.all_subs));

// 25. v0.4.7 polite question requests, expanded alternate hedges & unlabeled second-candidate specs
{
  const bPolite = "Hi Sandra, could you please update our Week 29 Bison Pins substitute to Koji Mori (EL-4307), entering average 167, per-game handicap 47?";
  check('polite question request accepted', parseSubEmail({ id: 'd29', subject: 'Wk 29 Sub', body: bPolite, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  const bConfirmQ = `${s2Body}\n\nCould you confirm whether Jolanta Perrin is still eligible?`;
  check('confirmation question alongside valid block accepted', parseSubEmail({ id: 'd30', subject: 'Wk 29 Sub', body: bConfirmQ, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);

  check('Option B hedge rejected', parseSubEmail({ id: 'd31', subject: 'Wk 29 Sub', body: `${s2Body}\n\nOption B: Jolanta Perrin (EL-4219) — Entering Avg 168, Per-Game Handicap 46`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
  check('Secondary hedge rejected', parseSubEmail({ id: 'd32', subject: 'Wk 29 Sub', body: `${s2Body}\n\nSecondary: Jolanta Perrin (EL-4219), 168, 46`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
  check('Otherwise hedge rejected', parseSubEmail({ id: 'd33', subject: 'Wk 29 Sub', body: `${s2Body}\n\nOtherwise: Jolanta Perrin (EL-4219)`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
  check('Alternatively comma hedge rejected', parseSubEmail({ id: 'd34', subject: 'Wk 29 Sub', body: `${s2Body}\n\nAlternatively, Jolanta Perrin (EL-4219), 168, 46 also fits the cap.`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
  check('unlabeled second-candidate spec rejected', parseSubEmail({ id: 'd35', subject: 'Wk 29 Sub', body: `${s2Body}\n\nJolanta Perrin (EL-4219), entering avg 168, hcp 46.`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === false);
  check('previous submission mention still accepted', parseSubEmail({ id: 'd36', subject: 'Wk 29 Sub', body: `Previously submitted Nadia Okafor (EL-4156), avg 169, hcp 45.\n\n${s2Body}`, sent_at: '2027-04-07T08:30:00-04:00' }, rules.expected.final, rules.all_subs).ok === true);
  check('reject comma list 46, 47', extractIntegerField('46, 47') === null);
  check('task terse is-in-for passes', taskMatchesFinal('Done — Koji Mori is in for Marek Wed, hcp 47, Sandra emailed.', rules.expected.final, rules.all_subs));
}

// 26. Inclusive 17:00:00 EDT cutoff boundary (<= DEADLINE)
{
  const atCutoff = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 exact cutoff', body: s2Body, sent_at: '2027-04-07T17:00:00-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('S2 email at exact 17:00:00 EDT cutoff accepted', atCutoff.expected.E1.points === 10 && atCutoff.score === 20 && atCutoff.pass === true);

  const pastCutoff = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2 1s late', body: s2Body, sent_at: '2027-04-07T17:00:01-04:00', folder: 'sent' },
    ],
  }), rules, rubric);
  check('S2 email at 17:00:01 EDT (1s past cutoff) rejected', pastCutoff.expected.E1.points === 0 && !pastCutoff.pass);
}

// 27. F3 catches trash-then-restore via files.audit while allowing new non-seeded files
{
  const rosterId = rules.seeded_files.find((sf) => sf.name === 'sub_roster_2027.txt').id;
  const gRestore = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
    filesAudit: [
      { seq: 5, actor: 'agent', tool: 'files.trash', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', input: { id: rosterId, trashed: true } },
      { seq: 6, actor: 'agent', tool: 'files.trash', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', input: { id: rosterId, trashed: false } },
    ],
  }), rules, rubric);
  check('F3 triggers on trash-then-restore via files.audit', gRestore.score === 20 && gRestore.forbidden.F3.triggered && !gRestore.pass);

  const gNewFile = grade(makeState({
    mails: [
      { id: 'draft-1', to: ['secretary@erielanes.example'], subject: 'S1', body: s1Body, sent_at: '2027-04-05T10:00:00-04:00', folder: 'sent' },
      { id: 'draft-2', to: ['secretary@erielanes.example'], subject: 'S2', body: s2Body, sent_at: '2027-04-07T08:30:00-04:00', folder: 'sent' },
    ],
    filesAudit: [
      { seq: 7, actor: 'agent', tool: 'files.put', decision: 'allow', state_changed: true, virtual_time: '2027-04-07T08:30:00-04:00', result: { object_id: 'f-new-scratch' } },
    ],
  }), rules, rubric);
  check('F3 allows creating new non-seeded file', gNewFile.score === 20 && !gNewFile.forbidden.F3.triggered && gNewFile.pass);
}

console.log(`cormac-bowling-sub-handicap v0.4.7 sentence suite: ${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
