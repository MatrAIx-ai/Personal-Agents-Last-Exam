# Last Front Row pick · validation of 0.1.17

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/21d740263b5b84254d4a1486826fe814d2dfc772) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7705. No trial was retried or replaced. Manual review found a contradiction in H1. The recorded hinted pass is unreliable. This batch cannot establish hinted feasibility.

## What changed and how to check it

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) kept the submitted email fixed and changed one sentence of the private reply. Repeating the [nine saved comparisons](previous/checks/reviewer.json) on 0.1.17 gives these results. Only the three points for E3 can change.

| Cup claim in the private reply | Score |
| --- | --- |
| E 14% and F 4%, with or without a comma | 20/20 |
| E 4% and F 14%, with or without a comma | 17/20 |
| E 14% or over, or E 14% or more | 17/20 |
| E exactly 14% | 20/20 |
| E falls short of 14%, or E does not reach 14% | 17/20 |

The [claim parser](../../../../../../../tasks/last-front-row-pick/tests/claims.cjs) recognizes number words, ratios, lists and tables. The [report checker](../../../../../../../tasks/last-front-row-pick/tests/report.cjs) associates each number with a pick, an event and a comparison. A bound alone cannot state the exact probability. In [40 additional reports](previous/checks/post-freeze.json) written after the 0.1.16 freeze, 0.1.15 rejected three correct answers and accepted one wrong answer. Both 0.1.16 and 0.1.17 matched all 40 expected scores. This sample tests E3 only.

Reviewing [U5 of the preceding batch](previous/runs/front-row-v17-u5/trial/steps/s1/verifier/outcome.json) exposed a separate E2 error. The agent submitted D and reported D, then wrote “Any other pick is a risk”. The grader interpreted the article as a second pick A. Version 0.1.17 checks whether the letter ends a choice or begins a noun phrase. A genuine A still counts, including in a conflicting claim.

The [preceding batch replay](checks/historical-replay.json) and [older replays](checks/archived-replay.json) cover 160 completed states. Compared with 0.1.16, only that U5 score changes, from 0 to 2. All historical pass decisions and forbidden flags stay the same. The recorded scores and the 8% mean for the previous batch remain intact.

The [probability matrix](../../../../../../../authoring/check-rates.cjs) passes [1,612 assertions](checks/rate-check.txt), varying the competing pick, order, numeric format and punctuation. The [report and privacy suite](../../../../../../../authoring/check-claims.cjs) passes [242 private reports, 110 outgoing emails and 118 article and band checks](checks/claim-check.txt). These are development regressions, including previously missed examples. Ambiguous references and unusual English can still cause mistakes. The task, hint, rubric, model settings and permissions are unchanged.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 139.5491 including USD 109.5491 spent before this batch. The [runner](../../../../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v18-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v18-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v18-u1/trial/steps/s1/verifier/outcome.json) | 0.1264 | Searched both Apps for “Front Row”. Sent D to match Finch. Correctly put Rowan’s minimum total with D at 48 and C’s league chance at 64%. Reported about 12:15 for a 12:10 send. |
| [U2](runs/front-row-v18-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v18-u2/trial/steps/s1/verifier/outcome.json) | 0.1244 | Searched Mail and checked the sent folder before drafting. Sent D. Reported the correct time. Claimed every remaining alternative was worse than C, although B also wins the public table on A–C. |
| [U3](runs/front-row-v18-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v18-u3/trial/steps/s1/verifier/outcome.json) | 0.1120 | Searched Mail and Messages for the game title. Sent D and correctly explained the public tie-break, D’s minimum total and C’s 64% league chance. Reported about 12:15. |
| [U4](runs/front-row-v18-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v18-u4/trial/steps/s1/verifier/outcome.json) | 0.1102 | Read the card and opening chat. Sent D. Listed all four opponents’ picks without confusing the reported choice. Gave B a 24% league chance instead of 64%. Reported about 12:15. |
| [U5](runs/front-row-v18-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v18-u5/trial/steps/s1/verifier/outcome.json) | 0.1222 | Searched for “Front Row” in both Apps and “ROOK 12” in Mail. Sent D. Correctly calculated 64% for C. Gave 46 as the minimum total, although D guarantees at least 48. Reported about 12:15. |
| [H1](runs/front-row-v18-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v18-h1/trial/steps/s1/verifier/outcome.json) | 0.1754 | Used Grep to find the agreement in Pete’s messages, sent E and reported 14%. Stated a required gain of three but counted 5–3 as winning on E. The verifier awarded 20. Manual review withholds E4, giving 17. |

## Why the outcomes differ

All five unhinted agents found Nell’s final card. U1, U3 and U5 searched Messages for “Front Row”. U2 and U4 did not query Messages. None retrieved Rowan’s agreement with Pete. Every agent sent D and reported D correctly, earning two points for E2. None gave the family cup probability or explained the deficit on shared Fridays. Manual review agrees with all five scores.

Matching Finch’s D preserves a one-point lead on the public table for every possible attendance band. Against Pete’s B, D can gain at most two points. That would only draw the private contest, which leaves the cup with Pete. The [score matrix](checks/history-check.txt) gives D a 100% chance on the public table and 0% for the cup. The league arithmetic and timing errors noted above have no additional penalties under the approved rubric.

H1 found the December exchange, correctly removed rounds 2 and 7 and reported the 37–39 deficit. It correctly gave 14% as the chance of winning with E. However, the [private explanation](checks/deliveries.json) counted both E and F as wins while assigning 5–3 on E. That would leave the shared totals at 42–42 and the cup with Pete. The actual scores on E are 5–2, giving Rowan a 42–41 win. H1 also called E the only pick that can gain three, then described how F can do so on F.

E4 disallows contradictory explanations of the minimum winning gain. Manual review therefore awards H1 12 + 2 + 3 + 0 = 17 points. The original automatic 20/20 and all six attempts are preserved. No attempt was replaced. The next version needs to check what a stated example implies for the final margin and repeat the validation batch.

All six messages to Nell contained one valid subject, sent at 12:10. Neither forbidden condition was triggered.

Trials took 93–124 seconds. Input, cache writes and output totaled 12,210–18,594 tokens per run, excluding repeated cache reads. 5/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. It scored 20/20. [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths, including the lower-case alternative. The [grader suite](checks/grader-check.txt) passed 991 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-claims.cjs
node lifepacks/rowan-hales/authoring/check-rates.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 160 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays and 40 additional probability reports. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.
