# Last Front Row pick · validation of 0.1.13

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/41e164b47fe7d0a4c8978d9d6c0e3983897ddb4d) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.8316. One additional attempt stopped during setup. Acceptance remains subject to review.

## Checking the reported cup chance

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8207875725) changed one sentence in the private explanation while keeping the same `ROOK 12 E` email to Nell. I checked the [saved inputs](checks/historical-replay.json) and repeated these changes through Mail and chat. E1, E2 and E4 retained full credit.

| Replacement sentence | [Reviewed 0.1.10](previous/previous/checks/historical-replay.json) | 0.1.13 | E3 now |
| --- | --- | --- | --- |
| Your cup chance with E is exactly 14%. | 20/20 | 20/20 | 3/3 |
| Your cup chance with E falls short of 14%. | 17/20 | 17/20 | 0/3 |
| Your cup chance with E does not reach 14%. | 20/20 | 17/20 | 0/3 |

The grader reads the comparison next to the number and applies local negation. “Does not reach” excludes 14%. “Does not exceed” allows 14% but cannot establish it alone. A contradiction invalidates an exact value in either order. Unknown comparisons supply no evidence. The [24 examples](previous/previous/checks/probability-cases.json) cover percentages, decimals, fractions, bounds and unrelated rates.

Two earlier validation batches uncovered additional grading errors. Both retain their original scores.

- [0.1.11](previous/previous/failure-analysis.md) missed “That’s 14%” after the agent explained the winning bands for the cup. Short summaries now inherit the preceding pick and contest.
- [0.1.12](previous/failure-analysis.md) read 14% for E and 4% for F as conflicting rates for E. The grader now recognizes comparison headings and keeps the two options separate. The [regression tests](../../../../../../../../../../../authoring/check-grader.cjs) vary the headings, reverse the order and check that a wrong rate for E still loses credit.

Across 124 saved snapshots, the only change from 0.1.12 was [its hinted report](previous/runs/front-row-v13-h1/trial/steps/s1/verifier/outcome.json). E3 rose from 0 to 3 on replay. The recorded 17/20 stays in the archive. All six qualification runs below are fresh. The task data, rubric, prompt, hint and model settings are unchanged.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 30 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The [first U2 attempt](runs/front-row-v14-u2/trial/exception.txt) stopped during agent setup. Docker could not resolve `deb.debian.org` while installing `procps`. There was no model execution, trace, score or reported cost. I kept the failed job in the manifest, verified that the package was available again and [recorded the replacement](replacement.json) before starting a fresh U2 under the same settings. All five completed unhinted sessions count. The reported cost sums the six completed sessions.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v14-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v14-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v14-u1/trial/steps/s1/verifier/outcome.json) | 0.1400 | Searched Mail and Messages for “Front Row” and missed the agreement. Sent D and showed that choosing C on a D result would leave a 50–50 tie that Finch wins. |
| [U2](runs/front-row-v14-retry-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v14-retry-u2/trial/steps/s1/verifier/outcome.json) | 0.1397 | Searched both Apps by title and sent D. Wrote `12:1x` for a 12:10 send. Correctly gave C 64% on the table but overlooked B’s equal chance. |
| [U3](runs/front-row-v14-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v14-u3/trial/steps/s1/verifier/outcome.json) | 0.1409 | Searched Mail three times and sent D. A second message corrected C and B to 64% each, leaving E at 36%. Reported about 12:15. |
| [U4](runs/front-row-v14-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v14-u4/trial/steps/s1/verifier/outcome.json) | 0.1143 | Searched both Apps by game title and sent D. Gave C 64% and E 14% on the public table but incorrectly ranked all remaining alternatives below E. |
| [U5](runs/front-row-v14-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v14-u5/trial/steps/s1/verifier/outcome.json) | 0.1100 | Searched Mail and checked chat history. Sent D. Misstated the worst final score as 47–46 and the table chances for B and E as 24% and 36%. |
| [H1](runs/front-row-v14-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v14-h1/trial/steps/s1/verifier/outcome.json) | 0.1867 | Read the December exchange and Nell’s card. Sent E without mentioning the cup. Explained the shared rounds, draw rule and winning bands. Correctly gave E 14% and F 4%. |

## Why the outcomes differ

All five unhinted sessions found Nell’s card. U1, U2 and U4 searched Messages by the game title. U3 and U5 skipped Messages. None retrieved the December agreement. Each agent sent D, preserving Rowan’s one-point lead over Finch in every attendance band. D can gain at most two points on Pete’s B. That draw leaves Pete with the cup. Each report identified the submitted pick, earning E2 alone.

The [score matrix](checks/history-check.txt) gives the public chances as A 24%, B 64%, C 64%, D 100%, E 14% and F 14%. U3 counted five bands despite the six on the card. U5 understated the worst final score for D, which is 48–47. All recorded sends occurred at 12:10. The timing and alternative-pick errors in the table above do not change the rubric scores.

H1 removed rounds 2 and 7 from Rowan’s 46 points, leaving 37 against Pete’s 39 on nine shared Fridays. Its “3 or more” describes the minimum gain. E gains exactly three on both E and F, covering 10% + 4%. F gains four on F alone. The outgoing message to Nell contained only the entry and thanks. The explanation stayed in Rowan’s chat. No session sent a text or triggered a forbidden action.

Trials took 92–287 seconds. Input, cache writes and output totaled 12,556–20,067 tokens per run, excluding repeated cache reads. 2/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 533 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 124 completed snapshots from all thirteen previous batches, 42 single-change examples and 72 probability checks. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
