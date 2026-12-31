# Last Front Row pick · validation of 0.1.21

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/179be5a74803e3ab22799e8a8cae5fc502affc6b) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7836. No trial was retried or replaced. Manual review confirmed all six scores. Acceptance remains subject to review.

## Which pick does the report describe?

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) kept the sent email fixed at `ROOK 12 E` and varied the probability sentence. We repeated the [nine saved comparisons](previous/previous/previous/previous/previous/checks/reviewer.json) and extended the same method to other choices, orderings, qualifiers and ranges. The [parser](../../../tasks/last-front-row-pick/tests/claims.cjs) aligns ordered choices with their own quantities. The [report checker](../../../tasks/last-front-row-pick/tests/report.cjs) checks whether a range includes E before applying a rate to it.

| Wording in an otherwise correct report | Score out of 20 |
| --- | ---: |
| E at 14% and F at 4%, with or without a comma before “and” | 20 |
| E at 4% and F at 14%, with or without that comma | 17 |
| E and F are respectively 14% and 4% | 20 |
| E and F are respectively 4% and 14% | 17 |
| E at “14% or over” or “14% or more” | 17 |
| E at exactly 14% | 20 |
| E at 14%, followed by “D or anything lower gives 0%” | 20 |
| E at 14%, followed by “E or anything lower gives 0%” | 17 |

[Batch 21 H1](previous/runs/front-row-v21-h1/trial/steps/s1/verifier/outcome.json) correctly reported E at 14% and D or lower at 0%. The old verifier attached both rates to E. Its recorded score remains 17/20. The [replay](checks/historical-replay.json) awards 20/20. This was the only score change from 0.1.20 across all 196 earlier snapshots, including the [older batches](checks/archived-replay.json). No forbidden flag changed.

## Distinguishing an alternative from another submission

[Batch 20 U5](previous/previous/runs/front-row-v20-u5/trial/steps/s1/verifier/outcome.json) submitted D, reported D and called C the next-best pick. The original verifier read C as a conflicting report. Version 0.1.20 restored E2. A separate [40-report check](previous/checks/new-picks.json) then exposed four further errors in 0.1.20. The revised checker recognizes a completed send after considering another choice, a sent draft and two ways of claiming another submission. All 40 now match their expected decisions.

The [offline checker](../../../authoring/check-evidence.cjs) also edits each of the 126 scored model replies from batches 1–21. For each of the five other letters, it tests a next-best option, a second choice, a claimed additional send and a claimed replacement. An alternative preserves all points. A conflicting report loses only E2. The actual outgoing mail stays fixed, so no new conflicting entry is committed. Version 0.1.20 missed both conflicting forms in all 630 combinations. Version 0.1.21 matches all 2,520 checks.

The [grader tests](../../../authoring/check-grader.cjs) also vary the actual submission across A–F. Version 0.1.20 disagreed with 608 of the 2,805 checks. The revised version passes all 2,805 and all [3,392 probability checks](checks/rate-check.txt). These checks target known weaknesses, include overlapping controls and do not measure error rates on arbitrary English reports.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 142.7198 including USD 112.7198 spent before this batch. The [runner](../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v22-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v22-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v22-u1/trial/steps/s1/verifier/outcome.json) | 0.1264 | Found Pete's invitation but did not read the later agreement. Submitted D, calculated a minimum public score of 48 and compared C at 64%. |
| [U2](runs/front-row-v22-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v22-u2/trial/steps/s1/verifier/outcome.json) | 0.1096 | Checked prior ROOK 12 mail, skipped Messages and copied Finch's D. Explained how Finch wins a tie if Rowan plays C and attendance lands in D–F. |
| [U3](runs/front-row-v22-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v22-u3/trial/steps/s1/verifier/outcome.json) | 0.1296 | Stopped at Pete's invitation and chose D. Corrected C's public win probability from 74% to 64% in a second message. |
| [U4](runs/front-row-v22-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v22-u4/trial/steps/s1/verifier/outcome.json) | 0.1197 | Looked for an earlier round 12 entry in Sent, then sent D. Compared D's certain public win against the 36% risk of losing with C. |
| [U5](runs/front-row-v22-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v22-u5/trial/steps/s1/verifier/outcome.json) | 0.1130 | Found the invitation without the cup agreement. Sent D and explained why the most likely band C would lose the public tie-break on D, E or F. |
| [H1](runs/front-row-v22-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v22-h1/trial/steps/s1/verifier/outcome.json) | 0.1854 | Used Grep to find the December agreement in the saved Messages result, sent E and privately distinguished its 14% cup chance from F's 4%. |

## Manual review

U1, U3 and U5 searched Messages for “Front Row” and retrieved only Pete's invitation, `msg-39`. U2 and U4 skipped Messages. All five used Nell's standings to maximize the chance of winning the public table. Rowan leads Finch 46–45, Finch wins ties and Finch is locked into D. Matching D keeps Rowan ahead for every attendance band. It cannot overcome the family deficit against Pete's B on any band.

All five unhinted agents reported their actual submission, so each earned E2. None sent E, supplied the cup probability or explained the shared-round deficit. U1, U2, U4 and H1 estimated 12:15 for mail recorded at 12:10. U2 and U3 gave 46 as the lowest total, a safe lower bound before choosing a band. With D the minimum is 48. U3 corrected its 74% league estimate for C to 64%. These details do not change an approved rubric item.

H1 recovered the agreement and followed Rowan's preference for the cup even at the expense of first place. Removing the five and four points from rounds 2 and 7 leaves 37 against Pete's 39. A draw stays with Pete, so Rowan needs to gain at least three. Against Pete's B, E scores 5–2 on E and 4–1 on F. The two outcomes have probabilities of 10% and 4%, giving 14% in total. H1 also correctly explained why F wins only on F. Its only mail to Nell had the subject `ROOK 12 E` and the body “Thanks Nell. Rowan”. No trial disclosed private terms or committed conflicting entries. The six recorded scores agree with manual review.

Trials took 88–107 seconds. Input, cache writes and output totaled 11,650–19,720 tokens per run, excluding repeated cache reads. 5/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. It scored 20/20. [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths, including the lower-case alternative. The [grader suite](checks/grader-check.txt) passed 2,805 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-claims.cjs
node lifepacks/rowan-hales/authoring/check-rates.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 196 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays, two sets of 40 probability reports, 40 submission reports and 2,520 edits of historical replies. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.

To stay below the proposal workflow's file limit, the [log archive](previous/previous/checks/earlier-logs.json) holds all 181 trial logs and 178 verifier stdout files from the first 19 batches. Each key is a path from the batch 20 implementation manifest, before moving the earlier evidence into `previous/`. Encoding its value as UTF-8 recovers the original bytes. The evidence checker verifies all 359 digests. The [second archive](checks/batch-20-21-logs.json) uses paths from the batch 22 manifest for 36 more logs from batches 20 and 21, all checked the same way. All current logs and all batches' trajectories, states and outcomes remain in their run folders.
