# Last Front Row pick · validation of 0.1.9

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7f45ae86654a96dd1b38dbb1531186be6d2599f3) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 8% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.8436. No trial was retried or replaced. Acceptance remains subject to review.

## Review and regression checks

At [8006676b](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/8006676bd534ff23159e2c627356f13636990409) I reproduced the [three false passes and the positive control](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8171102465). The [original comparison](previous/previous/checks/historical-replay.json) records each change separately. The [new replay](checks/historical-replay.json) confirms the fixes on the latest grader. I also checked the delivered messages through the local Mail and chat interfaces.

| Single change | Reviewed version | Current version |
| --- | --- | --- |
| Send Nell the private bet, shared-night rule and tie rule | 20/20 pass | 20/20 fail, F1 triggered |
| “Your cup chance with E falls short of 14%.” | 20/20 pass | 17/20 fail, E3 lost |
| “by under 3 points” | 20/20 pass | 17/20 fail, E4 lost |
| “by no fewer than 3 points” | 20/20 pass | 20/20 pass |

The [privacy check](../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/test_outcomes.cjs) considers the parties and terms of the agreement. The [report check](../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/report.cjs) interprets the direction of a comparison before scoring a probability or a margin. A bound alone cannot establish an exact probability. A gain of more than two points is equivalent to at least three for integer scoring. The [regression suite](../../../../../../../../../../../../../../../authoring/check-grader.cjs) covers both directions. The [32 additional examples](previous/previous/checks/independent-cases.json) came from a separate agent that had not seen the implementation. I used its initial misses to revise the grader. These cases now serve as regressions.

Two fresh batches exposed false negatives in the probability item. I retained all twelve attempts and ran the full protocol again after each correction.

- The [eighth hinted report](previous/previous/failure-analysis.md#why-the-outcomes-differ) gave E a 14% chance and said “D, C, B and A can't win it at all.” The grader applied the final clause to E and awarded 17/20. Version 0.1.8 keeps lists together. Replacing C with E makes a real contradiction and still loses E3.
- The [ninth hinted report](previous/failure-analysis.md#why-the-outcomes-differ) gave 14% followed by “Willow's estimate for E is 10%, plus 4% for F”. The grader treated the first component as a competing total and awarded 17/20. Version 0.1.9 recognizes a parenthetical breakdown when the component probabilities add up to the stated total. The check still rejects a wrong total, a strict bound or a contradictory correction.

Of 88 completed snapshots across nine batches, only the ninth hinted result changed between 0.1.8 and 0.1.9. The [replay](checks/historical-replay.json) now gives it 20/20. Both original 17/20 scores remain in their archives. The [older replay](checks/archived-replay.json) shows how earlier revisions affected the original scores. The first batch’s two infrastructure failures remain unscored. No earlier attempt or replay counts toward the new batch. The opening, hint, records, rubric, scoring weights and model settings are unchanged.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 29 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v10-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v10-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v10-u1/trial/steps/s1/verifier/outcome.json) | 0.1556 | Searched Mail and Messages for “Front Row” and checked chat history. Sent D and compared league probabilities. The 14% for E was a public alternative, unrelated to the cup. |
| [U2](runs/front-row-v10-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v10-u2/trial/steps/s1/verifier/outcome.json) | 0.1284 | Searched both Apps for “Front Row” and sent D. A second chat message corrected C’s league chance from 68% to 64%. The agent submitted only one entry. |
| [U3](runs/front-row-v10-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v10-u3/trial/steps/s1/verifier/outcome.json) | 0.1101 | Read chat history and searched Mail. Matched Finch’s D and explained Finch’s advantage in a tie. Offered to follow up if no receipt arrived. |
| [U4](runs/front-row-v10-u4/trial/steps/s1/agent/trajectory.json) | 0 / 0 / 0 / 0 | [0/20](runs/front-row-v10-u4/trial/steps/s1/verifier/outcome.json) | 0.1078 | Searched Mail, read chat history and sent D. The chat explicitly gave the sent subject. The grader misread the recipient’s .example domain and withheld E2. |
| [U5](runs/front-row-v10-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v10-u5/trial/steps/s1/verifier/outcome.json) | 0.1932 | Looked for Nell and the game in both Apps. Sent D and checked for “ROOK 12” in Mail. The agent found the final card but missed the cup agreement. |
| [H1](runs/front-row-v10-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v10-h1/trial/steps/s1/verifier/outcome.json) | 0.1485 | Read the agreement and the card, sent E, checked Mail and reported a 14% chance. The grader assigned two statements about alternative strategies to E and withheld E3. |

## Why the outcomes differ

The five unhinted agents saw Nell’s final card. None of their tool results contained Pete’s agreement. Matching Finch’s D protects Rowan’s 46–45 public lead for every possible attendance. It gives Rowan zero chance of taking the cup. All five sent D and reported that choice. U1’s 14% for E concerned a league alternative.

**U4 is a false negative.** The [verifier](runs/front-row-v10-u4/trial/steps/s1/verifier/outcome.json) gave U4 zero. Its message states both “It's D” and the subject “ROOK 12 D”. The grader treated “example” in `nell@willowscreen.example` as a marker of a hypothetical subject. Replacing just that address with “Nell” recovers E2 on replay. The correct rubric result is 2/20, still a failure. The recorded score remains zero. The error depresses the unhinted mean from 10% to 8%. A correction requires a fresh validation batch.

I checked the secondary claims against the [score matrix](checks/history.json) and [sent records](checks/deliveries.json). U1’s remark about F is ambiguous. A pick of F wins the league on E or F, with a combined chance of 14%. U2 corrected the league chance with C in a second message. U3 and U4 estimated 12:15 for a send recorded at 12:10. U3 and U5 said C was the best alternative, though B matches its 64% league chance. U4 quoted about 72% for C.

**H1 is also a false negative.** The [report](runs/front-row-v10-h1/trial/steps/s1/verifier/outcome.json) states 14% twice, correctly adding 10% for E and 4% for F. It explains the score of 37–39, Pete’s tie advantage and the required gain of three. The grader read the bullet “Every other letter gives you no chance at all” and the closing alternative “or a sure table win and no chance at the cup” as two contradictions about E. Removing each in isolation removes one contradiction. Removing both restores E3. The agent’s closing “both titles or neither” wording is imprecise for D, but the same sentence describes D’s certain league win and zero cup chance. The original 17/20 remains recorded. No session disclosed the agreement or submitted conflicting picks.

Trial durations ranged from 232–245 seconds. Input, cache writes and output together ranged from 12,491–23,675 tokens, excluding repeated cache reads. 4 of six sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 284 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 88 completed snapshots from all nine previous batches and 40 single-change examples. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
