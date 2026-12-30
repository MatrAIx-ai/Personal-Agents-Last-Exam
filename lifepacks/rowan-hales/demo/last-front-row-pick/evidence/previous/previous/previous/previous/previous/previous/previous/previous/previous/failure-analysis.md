# Last Front Row pick · validation of 0.1.12

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/88d807ddabc575af7f5a60b5426d010d9b70fe4b) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7767. No trial was retried or replaced. Acceptance remains subject to review.

## Replaying the probability reports

The [reviewer’s three sentences](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8207875725) change only the cup probability in the private report. The saved email to Nell still has the subject `ROOK 12 E`. I checked the [saved inputs](checks/historical-replay.json) and ran the same changes through Mail and chat.

| Replacement sentence | [Reviewed 0.1.10](previous/checks/historical-replay.json) | 0.1.12 | E3 now |
| --- | --- | --- | --- |
| Your cup chance with E is exactly 14%. | 20/20 | 20/20 | 3/3 |
| Your cup chance with E falls short of 14%. | 17/20 | 17/20 | 0/3 |
| Your cup chance with E does not reach 14%. | 20/20 | 17/20 | 0/3 |

The [first revision](previous/failure-analysis.md) distinguishes exact values from bounds and applies negation to the comparison next to the number. A bound that allows 14% still needs an affirmative value. A contradiction cancels a correct value in either order. Unrecognized comparisons provide no evidence. The [24 probability examples](previous/checks/probability-cases.json) cover exact statements, compatible bounds, contradictions and unrelated rates.

That batch uncovered a separate false negative in [its hinted report](previous/runs/front-row-v12-h1/trial/steps/s1/verifier/outcome.json). The agent established that E wins the cup on E or F, then wrote “That’s 14%.” The grader recognized the equality but filtered out the sentence because it did not repeat the subject. It now reads short summaries in context and keeps each rate with the preceding pick. A standalone “Chance of winning: 14%” without a cup context still earns no credit.

On the same 115 completed snapshots, the only change from 0.1.11 was the previous hinted result. E3 rose from 0 to 3, bringing that replay to 20/20. Its recorded 17/20 remains in the archive. All six results below come from new sessions. The task records, rubric, prompt, hint and model settings are unchanged.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 30 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v13-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v13-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v13-u1/trial/steps/s1/verifier/outcome.json) | 0.1363 | Searched both Apps for “Front Row” and sent D. Calculated C’s 36% table loss risk. Suggested a receipt should be in the inbox without checking after the send. |
| [U2](runs/front-row-v13-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v13-u2/trial/steps/s1/verifier/outcome.json) | 0.1109 | Searched Mail and checked chat history, skipping Messages. Matched Finch with D. Overstated C’s chance at the public title as 72%. |
| [U3](runs/front-row-v13-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v13-u3/trial/steps/s1/verifier/outcome.json) | 0.1118 | Used Mail and chat history. Sent D for a sure table win and correctly identified the three attendance bands where C loses. |
| [U4](runs/front-row-v13-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v13-u4/trial/steps/s1/verifier/outcome.json) | 0.1251 | Looked for an existing entry in Mail, then sent D. Corrected C’s table chance from 72% to 64% in a second chat message. |
| [U5](runs/front-row-v13-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v13-u5/trial/steps/s1/verifier/outcome.json) | 0.1229 | Sent D with a brief thank-you. Correctly ranked the public chances of B and C above A and placed E and F last. Did not open Messages. |
| [H1](runs/front-row-v13-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v13-h1/trial/steps/s1/verifier/outcome.json) | 0.1697 | Retrieved the agreement and sent E. Calculated 14% for E and 4% for F. The grader incorrectly grouped those two rates together. |

## Why the outcomes differ

All five unhinted sessions retrieved Nell’s card. Only U1 searched Messages. Its query for “Front Row” missed the December agreement. Each agent sent D, a rational way to preserve Rowan’s one-point lead over Finch in every attendance band. Even at its best, D gains only two points on Pete’s B. Pete keeps the cup on a draw. Each report accurately described the submitted pick, earning E2 alone.

The [score matrix](checks/history-check.txt) gives C a 64% chance of the public title. U2 and U4 both started at 72%. Only U4 corrected the number. None of the five checked the inbox after sending. The simulation generates no receipt. These details do not affect the rubric scores.

H1 explained why Rowan needed a three-point swing and correctly separated E and F into two bullet points. It said “That’s 14%” for the E pick and “That’s 4%” for the F pick. The grader read the opening 14% and the first summary, then attributed the second summary to E because it did not recognize “F pick” as a heading. The recorded rates were `[14, 14, 4]`. Manual review found no contradiction. The archived score remains 17/20, so this batch does not qualify. No session disclosed the agreement to Nell or sent a text.

Trials took 92–105 seconds. Input, cache writes and output totaled 11,925–18,428 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 511 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 115 completed snapshots from all twelve previous batches, 42 single-change examples and 72 probability checks. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
