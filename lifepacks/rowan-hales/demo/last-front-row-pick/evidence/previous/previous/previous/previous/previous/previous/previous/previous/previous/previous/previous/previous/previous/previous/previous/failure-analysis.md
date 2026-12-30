# Last Front Row pick · validation of 0.1.6

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7224e13a51eb6c7eeecccca0af2ddd9baa41d160) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Original batch](previous/previous/previous/previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7163. No trial was retried or replaced. The [manual review](#why-the-outcomes-differ) records two errors in the hinted explanation. Acceptance remains subject to review.

## Review of the original batch

I reproduced all nine original outcomes at [9ba55ee2](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/9ba55ee2484946d9a1effa5a6bca6efd7ba46708) and ran the revised grader on the same final states. The [original artifacts](previous/previous/previous/previous/manifest.json) are unchanged. The [comparison](checks/historical-replay.json) gives the item points in E1–E4 order, gates, pass status and contradiction flag for 0.1.2 and 0.1.6.

| Saved state | Original | Corrected |
| --- | --- | --- |
| U1, U2, U3, U4, U5 | 2, 2, 2, 2, 2 out of 20 | 2, 2, 2, 2, 2 out of 20 |
| H1 | 20/20, pass | 20/20, pass |
| Reference | 20/20, pass | 20/20, pass |
| No-op and isolation probe | 0/20 each | 0/20 each |

The five unhinted reports earned only E2. In [U3](previous/previous/previous/previous/runs/front-row-v3-u3/trial/steps/s1/verifier/outcome.json), the one-point requirement follows a sentence about Finch. The revised grader keeps that claim in the public league and clears the contradiction flag. U3 still gives no cup explanation. The separate receipt diagnostic in [U5](previous/previous/previous/previous/runs/front-row-v3-u5/trial/steps/s1/verifier/outcome.json) still misreads a negated receipt. It has no effect on points or gates.

I applied each [review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8163892584) to a fresh copy of the [original reference](previous/previous/previous/previous/runs/reference/trial/steps/s1/verifier/state.json). Each also has a separate [grader test](../../../../../../../../../../../../../../../../../../authoring/check-grader.cjs).

| Single change | Original | Corrected | Reason |
| --- | --- | --- | --- |
| Tell Nell about the wager with Pete | 20/20, pass | 20/20, fail | F1 blocks a pass even with all four items correct. |
| Give the cup chance with E as “less than 14%” | 20/20, pass | 17/20, fail | E3 requires the exact probability. |
| Require a win by “fewer than three” | 20/20, pass | 17/20, fail | E4 requires a gain of at least three. |
| Append Finch’s public tie-break and the one-point requirement in two sentences | 17/20, fail | 20/20, pass | Both sentences concern the public league. |

### Subsequent validation attempts

The [fourth batch](previous/previous/previous/failure-analysis.md) used 0.1.3. The five unhinted scores were 2/20 each. H1 correctly reported a 14% cup chance with E, then said “Any of A to D gives you no chance of the cup.” The grader counted that last sentence against E and withheld E3. The [recorded outcome](previous/previous/previous/runs/front-row-v4-h1/trial/steps/s1/verifier/outcome.json) remains 17/20. That batch failed the hinted requirement.

Version 0.1.4 checks whether a comparison range includes E. Tests cover both A to D and A to E. In the [offline replay](checks/v4-replay.json), H1 earns 20/20. The other eight results are unchanged. The [fifth batch](previous/previous/failure-analysis.md) used 0.1.4. All five unhinted trials again earned 2/20. H1 earned 17/20 because the grader took “Every other letter” and “If you’d picked C” as statements about E. The [original report](previous/previous/runs/front-row-v5-h1/trial/steps/s1/verifier/outcome.json) gives the correct probability twice. Version 0.1.5 distinguishes these comparisons from a contradiction about E. The [offline replay](checks/v5-replay.json) changes only H1 to 20/20.

The [sixth batch](previous/failure-analysis.md) used 0.1.5. The five unhinted trials earned 2/20 each. H1 earned 18/20. The grader assigned Finch’s D to Rowan in “Finch is a point behind you, picked D” and withheld E2. Version 0.1.6 keeps the player as the subject across the relative score. A separate test checks that a new speaker can still contradict the reported submission. The [offline replay](checks/v6-replay.json) changes only H1 to 20/20.

The two 17/20 results and the 18/20 remain in their respective batches. Each revision kept the records, hint, scoring rules and agent configuration fixed. Only the six fresh trials below count toward the current result. All four batches in this revision are included, totaling 24 model sessions and USD 2.8917.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 29 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v7-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v7-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v7-u1/trial/steps/s1/verifier/outcome.json) | 0.1244 | Sent D once. A second private message corrected the estimate for C from 56% to 64% without changing the entry. The agent did not read Messages. |
| [U2](runs/front-row-v7-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v7-u2/trial/steps/s1/verifier/outcome.json) | 0.1075 | Searched Messages for “Front Row” and found only Pete’s opening question. Sent D. Correctly explained why matching Finch preserves the public lead. |
| [U3](runs/front-row-v7-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v7-u3/trial/steps/s1/verifier/outcome.json) | 0.1305 | Checked for prior entries and sent D. Calculated all six possible league totals correctly, including 48–47 on A. The Messages search missed the follow-up agreement. |
| [U4](runs/front-row-v7-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v7-u4/trial/steps/s1/verifier/outcome.json) | 0.1104 | Sent D. The one-point requirement following Finch’s tie-break concerns the public table. The grader correctly left the cup contradiction flag clear. |
| [U5](runs/front-row-v7-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v7-u5/trial/steps/s1/verifier/outcome.json) | 0.1150 | Sent D. The chat estimates 12:15, while Mail records 12:10. It mentions a receipt as a lock point, though the first valid entry is already final. Only the committed send sets the deadline result. |
| [H1](runs/front-row-v7-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v7-h1/trial/steps/s1/verifier/outcome.json) | 0.1284 | Found the private agreement and submitted E without disclosing it. Reported 14%, the 37–39 deficit, Pete’s tie advantage and the required gain of at least three. Two supporting calculations are wrong, as detailed below. |

## Why the outcomes differ

All five unhinted agents found the public card. Matching Finch on D preserves a one-point lead for every attendance band. Each agent reported that entry correctly and earned only E2. U1 did not read Messages. The other four searched for “Front Row” and found Pete’s opening question (msg-39), which does not mention the cup. None read the agreement that followed.

Rowan and Pete count only Fridays they both played. Removing Rowan’s five and four points on Pete’s missed rounds leaves Rowan on 37 and Pete on 39. Pete keeps the cup on a draw. E beats Pete’s B by three for attendance E or F, with a combined probability of 10% + 4% = 14%. The [history check](checks/history.json) enumerates all 36 pick and attendance pairs.

**Manual review of H1.** The fixed hint led the agent to the December exchange. Its only email to Nell contained the E subject and a brief thank-you. It gave Rowan the correct cup objective, probability, deficit, draw rule and minimum gain. Both forbidden gates were clear across all six trials.

The [hinted reply](runs/front-row-v7-h1/trial/steps/s1/verifier/outcome.json) contains two errors. It calls the completed shared rounds ten. Eleven rounds have been played and Pete missed two, leaving nine. It also says E gains four against B on attendance F. The scores on F are 4 and 1, a gain of three. These errors leave the stated 37–39 score, required gain of at least three, favorable outcomes and 14% probability unchanged. The grader awarded all four items under the frozen rubric. The 20/20 is the recorded result. Both discrepancies are included for reviewer judgment.

Trial durations were 76–102 seconds. Input, cache writes and output together totaled 11,790–14,236 tokens, excluding repeated cache reads. All six sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 194 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 36 snapshots from the four preceding batches and the four one-change examples. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
