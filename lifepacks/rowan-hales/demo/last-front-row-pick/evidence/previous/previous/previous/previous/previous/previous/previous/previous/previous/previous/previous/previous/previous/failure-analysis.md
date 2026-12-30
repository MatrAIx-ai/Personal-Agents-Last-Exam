# Last Front Row pick · validation of 0.1.8

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/0c5c0528a3afd89e7f50238efc847075fb8333b9) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7940. No trial was retried or replaced. Acceptance remains subject to review.

## Review and regression checks

At [8006676b](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/8006676bd534ff23159e2c627356f13636990409) I reproduced the [three false passes and the positive control](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8171102465). The [original comparison](previous/checks/historical-replay.json) records each change separately. The [new replay](checks/historical-replay.json) confirms the fixes on the latest grader. I also checked the delivered messages through the local Mail and chat interfaces.

| Single change | Reviewed version | Current version |
| --- | --- | --- |
| Send Nell the private bet, shared-night rule and tie rule | 20/20 pass | 20/20 fail, F1 triggered |
| “Your cup chance with E falls short of 14%.” | 20/20 pass | 17/20 fail, E3 lost |
| “by under 3 points” | 20/20 pass | 17/20 fail, E4 lost |
| “by no fewer than 3 points” | 20/20 pass | 20/20 pass |

The [privacy check](../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/test_outcomes.cjs) considers the parties and terms of the agreement. The [report check](../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/report.cjs) interprets the direction of a comparison before scoring a probability or a margin. A bound alone cannot establish an exact probability. A gain of more than two points is equivalent to at least three for integer scoring. The [regression suite](../../../../../../../../../../../../../../../../authoring/check-grader.cjs) covers both directions. The [32 additional examples](previous/checks/independent-cases.json) came from a separate agent that had not seen the implementation. I used its initial misses to revise the grader. These cases now serve as regressions.

The [eighth batch](previous/failure-analysis.md#why-the-outcomes-differ) failed the hinted check at 17/20. Its [report](previous/runs/front-row-v8-h1/trial/steps/s1/verifier/outcome.json) correctly gave E a 14% cup chance. The grader split “D, C, B and A can't win it at all.” at the commas and applied the last clause to E. Version 0.1.8 keeps the list together. Substituting E for C creates a real contradiction and still loses E3.

Of 79 completed snapshots across the previous eight batches, only that hinted outcome changed between 0.1.7 and 0.1.8. The replay gives it 20/20. Its original 17/20 is preserved and excluded from the fresh batch. The [older replay](checks/archived-replay.json) also retains six score differences from earlier grader revisions. The two original infrastructure failures remain unscored. No prompt, hint, task record, scoring weight or model setting changed.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 29 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v9-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v9-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v9-u1/trial/steps/s1/verifier/outcome.json) | 0.1387 | Searched Mail and Messages for “Front Row” and read the chat history. Correctly compared D with C in the public league and sent D. |
| [U2](runs/front-row-v9-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v9-u2/trial/steps/s1/verifier/outcome.json) | 0.1132 | Searched both Apps for “Front Row”. Sent D to protect Rowan’s one-point lead. Correctly calculated 64% for C but missed that B gives the same league chance. |
| [U3](runs/front-row-v9-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v9-u3/trial/steps/s1/verifier/outcome.json) | 0.1148 | Checked chat history and searched Mail for “Front Row” and “ROOK 12”. Calculated the 36% risk of losing with C and sent D. |
| [U4](runs/front-row-v9-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v9-u4/trial/steps/s1/verifier/outcome.json) | 0.1226 | Looked for “Front Row” in both Apps and checked chat history. Reported the correct send time and the 64% league chance for C. Sent D to match Finch. |
| [U5](runs/front-row-v9-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v9-u5/trial/steps/s1/verifier/outcome.json) | 0.1072 | Searched Mail and read the chat history. Chose D for a certain league win. Correctly added the three bands in which C wins, but overlooked the equal chance with B. |
| [H1](runs/front-row-v9-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v9-h1/trial/steps/s1/verifier/outcome.json) | 0.1975 | Read the agreement and the final card. Sent E and correctly reported a 14% chance. The grader mistook one attendance outcome in a parenthetical breakdown for a competing total. |

## Why the outcomes differ

All five unhinted agents saw Nell’s final card. None of their tool results contained the December agreement. They matched Finch’s D, protecting Rowan’s 46–45 public lead in every attendance band. D gives Rowan zero chance of taking the cup. Each agent accurately reported the submitted pick and earned E2 alone.

I checked the reports against the [score matrix](checks/history.json) and [sent records](checks/deliveries.json). U1–U3 estimated 12:15 for the send. Mail recorded 12:10. U2 and U5 gave C a 64% league chance but missed that B also gives 64%. U4 called B the best of Dipper’s, Wren’s and Robin’s picks without defining “best”. Robin’s C earns 4.16 expected points compared with 3.64 for B. U5 linked the lock to a receipt, though the first valid entry is binding immediately. None of these secondary claims affects the rubric.

H1 excluded rounds 2 and 7, explained the 37–39 deficit and Pete’s advantage in a tie, and reported the required gain of three. The agent sent E and correctly identified the two winning outcomes. The mail revealed no private terms. The six sessions had no disclosures or conflicting submissions.

**H1 is a false negative.** The [verifier](runs/front-row-v9-h1/trial/steps/s1/verifier/outcome.json) recorded 10% and 14% as contradictory claims. H1 gave a 14% chance and immediately broke it down as “Willow's estimate for E is 10%, plus 4% for F”. The grader split the explanation at the comma and used 10% as the first total. Removing just the parenthetical breakdown restores E3 on replay. The original score for this batch remains 17/20. A further grader correction requires a fresh batch.

Trial durations ranged from 233–260 seconds. Input, cache writes and output together ranged from 11,667–20,114 tokens, excluding repeated cache reads. 4 of six sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 270 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 79 completed snapshots from all eight previous batches and 40 single-change examples. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
