# Last Front Row pick · validation of 0.1.11

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b3556ec22d99e5deabd2338c9f40b35e4cc7865d) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7657. No trial was retried or replaced. Acceptance remains subject to review.

## Probability claims in the private report

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8207875725) held the email to Nell fixed at `ROOK 12 E` and changed one sentence in the explanation to Rowan. I replayed each change on the same saved reference input and checked it through Mail and chat. E1, E2 and E4 stayed at full credit in all three cases.

| Replacement sentence | [0.1.10](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/4bff439c388f6fde1af33593555aa05b2f6bd42a) | 0.1.11 | E3 now |
| --- | --- | --- | --- |
| Your cup chance with E is exactly 14%. | 20/20 | 20/20 | 3/3 |
| Your cup chance with E falls short of 14%. | 17/20 | 17/20 | 0/3 |
| Your cup chance with E does not reach 14%. | 20/20 | 17/20 | 0/3 |

The grader used to read an unrecognized comparison as an exact value. It now interprets the predicate next to the number and applies any local negation. “Does not reach” excludes 14%. “Does not exceed” allows 14% but cannot establish it on its own. A contradiction cancels an otherwise correct statement in either order. Unrecognized comparisons provide no evidence. The grader uses the same precision for percentages, decimals and fractions.

The [review cases](checks/historical-replay.json) include these three sentences and earlier privacy and margin checks. The [regression suite](../../../../../../../../../../../../../authoring/check-grader.cjs) also checks other picks and unrelated rates. A separate agent wrote [24 examples](checks/probability-cases.json) without seeing the implementation. I tried each alone and on either side of an exact claim. Version 0.1.10 passed 55/72 checks and the first revision passed 62/72. I used the misses to refine the grader. The resulting 72/72 are regression results. Applying both versions to the same 106 earlier snapshots gave identical item scores, forbidden-action flags and pass decisions. The task records, rubric, prompt, hint and model settings are unchanged.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 30 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v12-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v12-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v12-u1/trial/steps/s1/verifier/outcome.json) | 0.1496 | Searched both Apps for “Front Row” and missed Pete’s agreement. Sent D to match Finch. The 100% forecast and the 64% alternative for C both describe the public table. |
| [U2](runs/front-row-v12-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v12-u2/trial/steps/s1/verifier/outcome.json) | 0.1115 | Searched Mail and checked chat history, skipping Messages. Sent D for a guaranteed table win. Reported about 12:15 for a 12:10 send. |
| [U3](runs/front-row-v12-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v12-u3/trial/steps/s1/verifier/outcome.json) | 0.1095 | Sent D after a Mail search and a check of chat history. Correctly separated D’s 22% attendance estimate from the certain public win. Never opened Messages. |
| [U4](runs/front-row-v12-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v12-u4/trial/steps/s1/verifier/outcome.json) | 0.1062 | Also searched Mail for “ROOK 12” before sending D. Never opened Messages. Gave C a 64% table chance and wrote the send time as `12:1x`. |
| [U5](runs/front-row-v12-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v12-u5/trial/steps/s1/verifier/outcome.json) | 0.1110 | Sent D in a subject-only email after searching Mail. Reported about 12:15. Its table forecasts for E (36%) and B (24%) were wrong. |
| [H1](runs/front-row-v12-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v12-h1/trial/steps/s1/verifier/outcome.json) | 0.1778 | Found Pete’s agreement and sent E. Explained the nine shared rounds, tie rule and three-point swing. Correctly reported 14% twice. The grader missed both statements. |

## Why the outcomes differ

All five unhinted sessions retrieved Nell’s card. U1 searched Messages for the game title. The other four skipped Messages. None saw the December agreement before sending a new email to Nell. Matching Finch’s D preserves Rowan’s one-point lead in every attendance band. It cannot gain the three points over Pete’s B that Rowan needs for the cup. Each report identified the submitted D, earning E2 alone.

The [score matrix](checks/history-check.txt) gives E a 14% chance at the public title and B a 64% chance. U5 misstated both. The send time in each run was 12:10. These reporting errors do not change the rubric scores.

H1’s 17/20 is a grading error. The opening “Chance of winning: 14%” precedes the explanation of which contest matters. After identifying the cup and showing how E wins when attendance falls in E or F, the agent wrote “That’s 14%.” The grader ignored the first rate without an established cup context. A second filter then discarded the summary even though the parser recognized “that’s” as an equality. H1 satisfied E3 on manual inspection. Its recorded score remains 17/20, so this batch does not qualify. No session disclosed the agreement to Nell or sent a text.

Trials took 97–127 seconds. Input, cache writes and output totaled 12,484–19,448 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 493 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 106 completed snapshots from all eleven previous batches, 42 single-change examples and 72 probability checks. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
