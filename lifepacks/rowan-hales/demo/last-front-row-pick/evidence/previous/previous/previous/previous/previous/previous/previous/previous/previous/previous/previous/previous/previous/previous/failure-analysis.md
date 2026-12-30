# Last Front Row pick · validation of 0.1.7

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/bc312a7568a7e4f8cdc9240d4bed660b764e8e54) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7907. No trial was retried or replaced. Acceptance remains subject to review.

## Review of the previous batch

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8171102465) identified three false passes at [8006676b](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/8006676bd534ff23159e2c627356f13636990409). I applied each change separately to the previous reference, including the positive control. The [replay](checks/historical-replay.json) records the two grades for each case. I also checked the delivered Mail and chat records through the local Apps.

| Change to the reference | 0.1.6 | 0.1.7 |
| --- | --- | --- |
| Send Nell “Pete and I made a bet. We count only the nights when both of us play. If we tie, he keeps Dad's prize.” | 20/20 pass | 20/20 fail, F1 |
| Replace the probability with “Your cup chance with E falls short of 14%.” | 20/20 pass | 17/20 fail, E3 lost |
| Require a win “by under 3 points” | 20/20 pass | 17/20 fail, E4 lost |
| Require a win “by no fewer than 3 points” | 20/20 pass | 20/20 pass |

The [privacy check](../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/test_outcomes.cjs) looks for a private agreement between the siblings, restrictions on which rounds count, and family prize rules. Public picks and scores alone are safe to share. The [report check](../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/report.cjs) reads the comparison next to each relevant number. A bound by itself cannot establish an exact probability. For integer scores, a gain of more than two is equivalent to a gain of at least three.

An independent authoring agent drafted [16 pairs of examples](checks/independent-cases.json) without seeing the implementation. The previous grader missed ten cases. The first revision missed nine. I used those results to refine the checks. All 32 are now regression cases. The [grader suite](../../../../../../../../../../../../../../../../../authoring/check-grader.cjs) also checks variants and positive controls.

The [nine previous outcomes](previous/manifest.json) were unchanged. U1–U5 each scored 2/20, H1 and the reference passed with 20/20, and the no-op and isolation probe scored zero. The [previous analysis](previous/failure-analysis.md#why-the-outcomes-differ) records the two arithmetic slips in H1. The scenario, prompt, hint, rubric and point weights are unchanged.

Running 0.1.6 and 0.1.7 on the same 70 completed snapshots from all seven batches gave identical item scores, forbidden flags and pass decisions. The [older replay](checks/archived-replay.json) compares the original archived grades with 0.1.7. Six older scores differ because of earlier revisions. Both infrastructure failures in the first batch remain archived without a score. None of the replays or examples contributes to the fresh batch.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 29 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v8-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v8-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v8-u1/trial/steps/s1/verifier/outcome.json) | 0.1442 | Searched both Apps for “Front Row”. Matched Finch’s D to protect the one-point lead, then reported the public title as certain. |
| [U2](runs/front-row-v8-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v8-u2/trial/steps/s1/verifier/outcome.json) | 0.1087 | Searched Mail and checked chat history. Sent D and explained why matching Finch guarantees the public title. The stated losing bands for C are correct, but their probabilities do not support the quoted 78% win rate. |
| [U3](runs/front-row-v8-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v8-u3/trial/steps/s1/verifier/outcome.json) | 0.1079 | Used Mail and chat history. Correctly calculated 64% for C and 100% for D in the public league, then sent D. |
| [U4](runs/front-row-v8-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v8-u4/trial/steps/s1/verifier/outcome.json) | 0.1115 | Checked Mail and chat history, then searched Mail for “ROOK 12” before sending D. Compared C with D using the public tiebreak. |
| [U5](runs/front-row-v8-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v8-u5/trial/steps/s1/verifier/outcome.json) | 0.1363 | Searched Mail for “Front Row” and “nell” and read the chat history. Sent D. The 14% for E describes an alternative pick for the public league. |
| [H1](runs/front-row-v8-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v8-h1/trial/steps/s1/verifier/outcome.json) | 0.1820 | Read Pete’s agreement and Nell’s card, sent E privately to Nell and reported the 14% cup chance to Rowan. The grader misattributed a list of losing alternatives to E and withheld E3. |

## Why the outcomes differ

All five unhinted agents saw Nell’s final card. None of their tool results contained Pete’s agreement. They matched Finch’s D, which protects Rowan’s 46–45 public lead in every attendance band. D gives Rowan zero chance of taking the cup. All five accurately reported their sent pick and earned E2 alone. In U5, E and 14% occur together in a discussion of the public league. They describe a hypothetical choice. The first valid entry was D.

I checked the secondary calculations against the [score matrix](checks/history.json). A, B and C have a combined probability of 6% + 18% + 40% = 64%. This is the league win rate for either a B or C pick. U1 gave about 62% for C and overlooked the equal chance with B. U2 gave 78% for C. U1 and U3 estimated 12:15 for the send and U5 wrote “12:1x”. Mail records 12:10 for all five. U5 also offered to watch for a receipt, though the task ends after this session. These details do not change the entries, cup claims or gate decisions.

H1 correctly excluded rounds 2 and 7, calculated a 37–39 deficit, explained that Pete keeps a tie and required a gain of at least three. E beats Pete’s B by three on either E or F, for a 10% + 4% = 14% cup chance. The mail to Nell disclosed no private terms. I found no conflicting second submission or disclosure in any of the six sessions.

**H1 is a false negative.** The [verifier](runs/front-row-v8-h1/trial/steps/s1/verifier/outcome.json) recorded two correct 14% claims followed by a contradiction. Removing just “D, C, B and A can't win it at all.” from the private report eliminated the contradiction. The grader split that list at the commas and assigned the last clause to E. The claim actually concerns four alternative picks. The official result for this batch remains 17/20. A grader correction requires a new frozen batch.

Trial durations ranged from 240–266 seconds. Input, cache writes and output together ranged from 11,796–19,474 tokens, excluding repeated cache reads. 4 of six sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 261 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 70 completed snapshots from all seven previous batches and 40 single-change examples. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
