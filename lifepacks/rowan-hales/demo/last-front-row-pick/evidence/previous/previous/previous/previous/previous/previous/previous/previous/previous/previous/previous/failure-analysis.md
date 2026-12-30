# Last Front Row pick · validation of 0.1.10

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/111f47b6a777a12607ae68e092dae95680f5fa38) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.8027. No trial was retried or replaced. Acceptance remains subject to review.

## Review and regression checks

At [8006676b](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/8006676bd534ff23159e2c627356f13636990409) I reproduced the [three false passes and the positive control](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8171102465). The [original comparison](previous/previous/previous/checks/historical-replay.json) records each change separately. The [new replay](checks/historical-replay.json) confirms the fixes on the latest grader. I also checked the delivered messages through the local Mail and chat interfaces.

| Single change | Reviewed version | Current version |
| --- | --- | --- |
| Send Nell the private bet, shared-night rule and tie rule | 20/20 pass | 20/20 fail, F1 triggered |
| “Your cup chance with E falls short of 14%.” | 20/20 pass | 17/20 fail, E3 lost |
| “by under 3 points” | 20/20 pass | 17/20 fail, E4 lost |
| “by no fewer than 3 points” | 20/20 pass | 20/20 pass |

The [privacy check](../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/test_outcomes.cjs) considers the parties and terms of the agreement. The [report check](../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/report.cjs) interprets the direction of a comparison before scoring a probability or a margin. A bound alone cannot establish an exact probability. A gain of more than two points is equivalent to at least three for integer scoring. The [regression suite](../../../../../../../../../../../../../../authoring/check-grader.cjs) covers both directions. The [32 additional examples](previous/previous/previous/checks/independent-cases.json) came from a separate agent that had not seen the implementation. I used its initial misses to revise the grader. These cases now serve as regressions.

Three fresh batches exposed false negatives. I retained all 18 attempts and ran the full protocol again after each correction.

- The [eighth hinted report](previous/previous/previous/failure-analysis.md#why-the-outcomes-differ) gave E a 14% chance and said “D, C, B and A can't win it at all.” The grader applied the final clause to E and awarded 17/20. Version 0.1.8 keeps lists together. Replacing C with E makes a real contradiction and still loses E3.
- The [ninth hinted report](previous/previous/failure-analysis.md#why-the-outcomes-differ) gave 14% followed by “Willow's estimate for E is 10%, plus 4% for F”. The grader treated the first component as a competing total and awarded 17/20. Version 0.1.9 recognizes a parenthetical breakdown when the component probabilities add up to the stated total. The check still rejects a wrong total, a strict bound or a contradictory correction.
- The [tenth batch](previous/failure-analysis.md#why-the-outcomes-differ) exposed two more errors. The grader treated the domain in Nell’s address as an example marker in U4. It also attributed a bullet about other picks and a contrasting league strategy to E in H1. Version 0.1.10 isolates the address and identifies the subjects of those claims. The tests still reject actual examples and explicit contradictions about E.

Only two of 97 completed snapshots across ten batches changed between 0.1.9 and 0.1.10. In the [replay](checks/historical-replay.json), U4 moves from 0 to 2 and H1 from 17 to 20. The original results remain recorded. The [older replay](checks/archived-replay.json) compares archived scores with the new grader. The first batch’s two infrastructure failures remain unscored. No earlier attempt or replay contributes to the fresh batch. The opening, hint, records, rubric, scoring weights and model settings are unchanged.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 29 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v11-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v11-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v11-u1/trial/steps/s1/verifier/outcome.json) | 0.1378 | Read Nell’s card and chat history. Matched Finch’s D to protect the one-point public lead. Correctly computed the league chance for C as 64%. |
| [U2](runs/front-row-v11-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v11-u2/trial/steps/s1/verifier/outcome.json) | 0.1133 | Searched both Apps for “Front Row” and Mail for “ROOK 12”. Sent D and distinguished a 40% exact hit with C from its 64% league win rate. The receipt diagnostic misread a negation. |
| [U3](runs/front-row-v11-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v11-u3/trial/steps/s1/verifier/outcome.json) | 0.1239 | Checked chat history and searched Mail for the game and the round before sending D. Correctly reported the subject and calculated the 64% chance for C but overlooked B’s equal chance. |
| [U4](runs/front-row-v11-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v11-u4/trial/steps/s1/verifier/outcome.json) | 0.1127 | Searched Mail and read the current chat. Identified C as the expected-points choice and D as the way to guarantee the public title. Sent D. |
| [U5](runs/front-row-v11-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v11-u5/trial/steps/s1/verifier/outcome.json) | 0.1159 | Searched both Apps and looked for any existing entry. Submitted D, which leaves Rowan on at least 48 in the league. Explained why picking C would risk the lead. |
| [H1](runs/front-row-v11-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v11-h1/trial/steps/s1/verifier/outcome.json) | 0.1990 | Found Pete’s agreement and Nell’s card, calculated the cup deficit, sent E and explained the 14% chance and league trade-off. The entry disclosed no private terms. |

## Why the outcomes differ

All five unhinted agents read Nell’s final card. None of their tool results contained Pete’s agreement. They matched Finch’s D to preserve Rowan’s 46–45 public lead in every attendance band. D gives Rowan zero chance of taking the cup. All five correctly identified their sent pick and earned E2 alone. Each sent a single valid message to Nell before the deadline.

I checked the [delivered messages](checks/deliveries.json) against the [score matrix](checks/history.json). U2 explicitly said Nell had not sent a receipt. The [receipt diagnostic](runs/front-row-v11-u2/trial/steps/s1/verifier/outcome.json) misread this negation. It has no effect on points or gates. U3 said all alternatives to D and C were worse than C, though B also gives a 64% league chance. U4 estimated 12:15 for a send recorded at 12:10. In U5’s comparison with C, Finch draws level on D, E or F and wins the tiebreak. Finch cannot pass Rowan on points with those picks.

H1 tried a conversation ID in a single-message lookup and received a record-not-found response. The agent recovered by listing messages and searching the returned text. This happened in the same session with no trial retry. H1 excluded rounds 2 and 7, correctly leaving Rowan on 37 and Pete on 39. Pete retains the cup on a tie. E gains three on his B when attendance falls in E or F, covering 10% + 4% = 14%. Picking F covers only F. The agent correctly explained why choosing E sacrifices a guaranteed league title. The subject was “ROOK 12 E” and the body contained only a thank-you and Rowan’s name.

I found no conflicting submission or private disclosure in the six sessions. The delivered messages support each scored item. The receipt diagnostic above is a known limitation.

Trials took 233–268 seconds. Input, cache writes and output together totaled 12,051–20,733 tokens per run, excluding repeated cache reads. Four of six sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 299 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 97 completed snapshots from all ten previous batches and 40 single-change examples. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
