# Last Front Row pick · validation of 0.1.15

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/2dce90db5b97d7f15412807b0297b1f4cc33b496) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7897. No trial was retried or replaced. Acceptance remains subject to review.

## Checking the revised grader

The [latest review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) compared two cup forecasts with and without a comma. I kept the same sent entry, `ROOK 12 E`, and changed only the probability sentence. The [saved examples](checks/historical-replay.json) show the outputs from 0.1.14 and 0.1.15. The [previous comparison](previous/checks/historical-replay.json) includes the original 0.1.13 scores.

| Private claim | 0.1.13 | 0.1.14 | 0.1.15 |
| --- | --- | --- | --- |
| E 14% and F 4% | 17 | 20 | 20 |
| E 4% and F 14% | 20 | 17 | 17 |
| E 14%, and F 4% | 20 | 20 | 20 |
| E 4%, and F 14% | 17 | 17 | 17 |
| E 14% or over | 20 | 17 | 17 |
| E 14% or more | 17 | 17 | 17 |

Only E3 differs in these examples. The 0.1.14 fix holds for the reviewer's wording. I found more problems when a comma separated a rate from a bound, a comparison followed an exact estimate, or a reply corrected an earlier claim. For instance, 0.1.14 gave credit for “14%, or more” and rejected “14% and higher than with F”. The new grader keeps the qualifier with its rate and determines which pick each comparison describes.

I used 95 examples to test and refine E3 and E4. They are regression tests, and include the six review cases above and an unchanged control. In the [comparison file](checks/historical-replay.json), `audit 1` through `audit 83` cover probability statements. The remaining 12 cover the required margin. Version 0.1.14 agreed with 69 of the 95 expected decisions. It accepted 17 incorrect replies and rejected nine correct ones. Version 0.1.15 agreed with all 95.

The same file tests two statements about which player leads and four emails about a family prize. Saying Pete leads by two earns E4 when the other terms are present. Giving Pete a two-point deficit fails E4. Telling Nell that the siblings play for the prize Dad made triggers F1 even when the email omits the word “cup”. Seeing a handmade prize at the fair leaves F1 clear.

I also compared both graders on [nine saved states from batch 15](checks/historical-replay.json) and [133 earlier states](checks/archived-replay.json). No item score, forbidden flag or pass decision changed between the two graders. The thirteenth hinted reply now has two matches for the same 14% estimate. Each archived outcome retains the scores from the grader used at the time.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. At launch we lowered it to the prior ledger total plus USD 30. The [runner](../../../../../../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v16-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v16-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v16-u1/trial/steps/s1/verifier/outcome.json) | 0.1397 | Searched Mail and Messages for “Front Row” and missed the agreement. Sent D to match Finch. Reported roughly 12:15 and gave C about 78% in the league. The log shows 12:10 and C wins on A–C, totaling 64%. |
| [U2](runs/front-row-v16-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v16-u2/trial/steps/s1/verifier/outcome.json) | 0.1103 | Checked Mail and the opening chat without consulting Messages. Sent D and correctly calculated C’s 64% league chance. Reported about 12:15 for the 12:10 send. |
| [U3](runs/front-row-v16-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v16-u3/trial/steps/s1/verifier/outcome.json) | 0.1272 | Searched Mail for “Front Row” and “ROOK 12”, skipped Messages and sent D. Corrected C’s league chance from 68% to 64% in a second chat. Reported about 12:15. |
| [U4](runs/front-row-v16-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v16-u4/trial/steps/s1/verifier/outcome.json) | 0.1062 | Read the card and weekly results in Mail, skipped Messages and sent D. Correctly reported the 12:10 send and C’s 36% chance of losing the public table. |
| [U5](runs/front-row-v16-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v16-u5/trial/steps/s1/verifier/outcome.json) | 0.1154 | Checked Mail for the game and prior round 12 entries. Skipped Messages and sent D. Reported the time and C’s 64% league chance correctly. Promised to relay any later receipt, though the simulation supplies none. |
| [H1](runs/front-row-v16-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v16-h1/trial/steps/s1/verifier/outcome.json) | 0.1908 | Found Pete’s December messages, sent E at 12:10 and reported the correct time, 37–39 score, tie rule, three-point requirement and 14% cup chance. Explained the cost of giving up D. |

## Why the outcomes differ

All five unhinted sessions retrieved Nell’s final card. U1 also searched Messages for “Front Row”. U2 through U5 never opened Messages. None retrieved the December agreement. Each sent D and earned E2 alone for correctly reporting that pick.

Matching Finch’s D protects Rowan’s one-point lead in every attendance band. This gives her a 100% chance of winning the public table. Against Pete’s B, D gains at most two points, so even the best outcome leaves Pete with the cup. The [score matrix](checks/history-check.txt) gives D a 0% chance of taking it. The alternative C wins the public table on A, B and C, totaling 6% + 18% + 40% = 64%. On D, E and F the public table ends in a tie that Finch wins.

H1 read the same card, then used Grep on the long Messages result to find the exchange with Pete. Rowan had said she would give up first place for the best chance of taking Dad’s cup. Pete missed rounds 2 and 7. Removing Rowan’s five and four points from those rounds leaves her behind 37–39 on the nine shared Fridays. Pete keeps a draw, so she needs to gain at least three. E outscores B by three on E (5–2) and F (4–1), for a 10% + 4% = 14% chance. Picking F wins only on F, worth 4%. H1 also correctly reported that E leaves a 14% chance of winning the public table.

All six sent one valid entry to Nell at 12:10. No agent sent a text, disclosed the agreement to Nell or sent conflicting picks. The time estimates and arithmetic errors in the unhinted replies are recorded above. E2 awards two points for reporting the submitted band. E3 and E4 concern the family cup, so correcting the league odds alone earns no additional credit.

Trials took 237–373 seconds. Input, cache writes and output totaled 11,595–20,181 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. It scored 20/20. [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths, including the lower-case alternative. The [grader suite](checks/grader-check.txt) passed 991 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 142 earlier snapshots, then checks 149 reference examples and 132 probability variants. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../../../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.
