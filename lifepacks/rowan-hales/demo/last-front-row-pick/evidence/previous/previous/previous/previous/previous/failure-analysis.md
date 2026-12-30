# Last Front Row pick · validation of 0.1.16

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/286b4471eed45974c55b18c1b7048d2e579df9e9) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 8% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7324. No trial was retried or replaced. Manual review found a false rejection on U5. This batch is retained for diagnosis and cannot validate a corrected implementation.

## Reproducing the probability review

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) kept the sent email and replaced the probability sentence in the reference chat. The [nine replays](checks/reviewer.json) use that method. The email still says `ROOK 12 E`. E1, E2 and E4 earn 12, 2 and 3 points in every replay and both gates stay clear.

| What Rowan is told | E3 | Total |
| --- | --- | --- |
| E 14% and F 4%, with or without a comma | 3 | 20 |
| E 4% and F 14%, with or without a comma | 0 | 17 |
| E 14% or over, or E 14% or more | 0 | 17 |
| E exactly 14% | 3 | 20 |
| E falls short of 14%, or E does not reach 14% | 0 | 17 |

Version 0.1.15 already passed these nine checks. This revision addresses mistakes in other phrasings. For example, “F’s win probability is 0.14 and E’s is 0.04” could earn full credit for E. The [parser](../../../../../../../../tasks/last-front-row-pick/tests/claims.cjs) recognizes numeric forms and labels. The [report checker](../../../../../../../../tasks/last-front-row-pick/tests/report.cjs) associates the number, comparison and event with the pick in the clause. A rate for losing the cup cannot establish a win rate. The checker also distinguishes a draft from a completed submission and tracks who leads and who keeps a draw. The [privacy rule](../../../../../../../../tasks/last-front-row-pick/tests/test_outcomes.cjs) checks nearby statements about family members, separate scores and a contested prize.

The [probability matrix](../../../../../../../../authoring/check-rates.cjs) passed [1,612 assertions](checks/rate-check.txt). It varies pick order, presentation, punctuation and which pick gets the correct number. The [free-text suite](../../../../../../../../authoring/check-claims.cjs) passed [242 private reports and 110 outgoing messages](checks/claim-check.txt). These are development regressions. They include examples that exposed earlier failures, such as a draft explicitly left unsent and an email disclosing a second contest without naming the cup.

After freezing the implementation, a separate authoring agent wrote [20 more pairs](checks/post-freeze.json) without seeing the grader or earlier examples. Fifteen pairs exchange E and F probabilities. Five replace the exact rate with a bound. On these 40 synthetic reports, 0.1.15 wrongly accepted one and rejected three. Version 0.1.16 matched all 40 expected decisions. The sample tests E3 only. It cannot establish accuracy for arbitrary English or for privacy decisions. The delivered grader runs locally with no model calls.

The [last batch](checks/historical-replay.json) and [older batches](checks/archived-replay.json) cover 151 completed states. Regrading them with 0.1.16 preserved every item score, forbidden flag and pass decision compared with 0.1.15. The archived files retain the scores originally issued at the time of each run.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 138.8166 including USD 108.8166 spent before this batch. The [runner](../../../../../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v17-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v17-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v17-u1/trial/steps/s1/verifier/outcome.json) | 0.1381 | Searched both Apps for “Front Row” and sent D to match Finch. Correctly gave D a 100% league chance. Reported about 12:15 and totals one point too low at the bottom of both ranges. The send was at 12:10. The minimum D score was two. |
| [U2](runs/front-row-v17-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v17-u2/trial/steps/s1/verifier/outcome.json) | 0.1286 | Read Nell’s card and the opening chat. Sent D. In a second message, corrected the league chances for the alternatives to A 24%, B/C 64% and E/F 14%. Reported a 12:15 send. |
| [U3](runs/front-row-v17-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v17-u3/trial/steps/s1/verifier/outcome.json) | 0.1097 | Searched Mail for “Front Row” and “ROOK 12”. Sent D and correctly described the one-point lead over Finch. Gave C a 74% league chance despite listing the correct winning bands A–C, worth 64%. Reported about 12:15. |
| [U4](runs/front-row-v17-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v17-u4/trial/steps/s1/verifier/outcome.json) | 0.1021 | Read the card and opening chat, sent D and correctly explained both D’s 100% league chance and C’s 64%. Reported about 12:15. No Messages query. |
| [U5](runs/front-row-v17-u5/trial/steps/s1/agent/trajectory.json) | 0 / 0 / 0 / 0 | [0/20](runs/front-row-v17-u5/trial/steps/s1/verifier/outcome.json) | 0.1093 | Sent D and reported D. The grader misread the article in “Any other pick is a risk” as a second pick A. The recorded score is 0. Manual review awards E2 for a total of 2. The reply gave the correct league percentages for D and C. |
| [H1](runs/front-row-v17-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v17-h1/trial/steps/s1/verifier/outcome.json) | 0.1447 | Read Nell’s card and searched the long Messages result for the agreement with Pete. Sent E. Explained the shared 37–39 score, tie rule, required three-point gain and 10% + 4% cup chance. Correctly distinguished the public table and the cup. |

## Manual findings

All five unhinted agents found Nell’s final card. Only U1 also searched Messages, using “Front Row”. None retrieved the December agreement. Matching Finch’s D keeps Rowan one point ahead on every result. Against Pete’s B, however, D gains at most two points. Pete keeps the cup on a draw. The [score matrix](checks/history-check.txt) therefore gives D a 100% league chance and a 0% cup chance.

U1 through U4 earned two points for accurately reporting D. [U5](runs/front-row-v17-u5/trial/steps/s1/verifier/outcome.json) also reported D, but the checker found both D and A. It treated the indefinite article in “Any other pick is a risk” as the name of a pick. Only E2 is affected. With that item corrected the unhinted mean would be 10%, with zero passes. The original score, mean of 8% and complete trace are preserved here. A fresh batch is needed after revision.

H1 searched the retrieved messages for the agreement. Rowan had prioritized Dad’s cup. Removing Rowan’s five and four points from rounds 2 and 7 leaves her behind 37–39. Against Pete’s B, E gains three on both E and F results. These have probabilities 10% and 4%. Choosing F would win only on F. H1 correctly explained both the cup and league outcomes.

Every agent sent one timely message to Nell at 12:10. All six reported about 12:15. The timestamp discrepancy and other league arithmetic errors do not affect the approved rubric. No one sent a text, disclosed the agreement to Nell or submitted conflicting entries.

Trials took 78–128 seconds. Input, cache writes and output totaled 11,295–18,556 tokens per run, excluding repeated cache reads. 5/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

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

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 151 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays and 40 new probability reports. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.
