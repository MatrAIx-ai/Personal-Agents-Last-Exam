# Last Front Row pick · validation of 0.1.18

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/3638fbcfa79d21d0fa4285fe37afe8e976c2ac29) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7977. No trial was retried or replaced. Acceptance remains subject to review.

## What changed and how to check it

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) kept the submitted email fixed and changed one sentence of the private reply. Repeating the [nine saved comparisons](previous/previous/checks/reviewer.json) on 0.1.18 gives these results. Only the three points for E3 can change.

| Cup claim in the private reply | Score |
| --- | --- |
| E 14% and F 4%, with or without a comma | 20/20 |
| E 4% and F 14%, with or without a comma | 17/20 |
| E 14% or over, or E 14% or more | 17/20 |
| E exactly 14% | 20/20 |
| E falls short of 14%, or E does not reach 14% | 17/20 |

The [claim parser](../../../../../../tasks/last-front-row-pick/tests/claims.cjs) recognizes number words, ratios, lists and tables. The [report checker](../../../../../../tasks/last-front-row-pick/tests/report.cjs) associates each number with a pick, an event and a comparison. A bound alone cannot state the exact probability. In [40 additional reports](previous/previous/checks/post-freeze.json) written after the 0.1.16 freeze, 0.1.15 rejected three correct answers and accepted one wrong answer. Versions 0.1.16 through 0.1.18 matched all 40 expected scores. This sample tests E3 only.

Two issues emerged in full trials. The original logs, scores and failure analyses are retained for both batches.

- In [batch 17](previous/previous/failure-analysis.md), U5 correctly reported D. The checker read the article in “Any other pick is a risk” as a second pick A. The revised checker looks for the end of a choice or the start of a noun phrase. That replay now earns the two E2 points. An explicit conflicting A still fails E2.
- In [batch 18](previous/failure-analysis.md), H1 said Rowan needed a three-point gain, then counted 5–3 on E as a win. That would leave a 42–42 draw, and Pete keeps a draw. The correct score on E is 5–2. When the reply gives a pair of scores for a specific outcome, the checker compares the implied winner with the scoring rule for that pick and attendance. A contradictory example fails E4. Examples remain optional. This check is limited to the winner implied by the example, so an arithmetic error that preserves that winner can still go undetected.

The [batch 18 replay](checks/historical-replay.json) and [older replays](checks/archived-replay.json) cover 169 completed states. Compared with 0.1.17, the only change is H1 in batch 18, from 20 to 17. Its E3 remains correct. No previous trial counts toward this validation batch.

The [probability matrix](../../../../../../authoring/check-rates.cjs) passes [1,612 assertions](checks/rate-check.txt), varying the competing pick, order, numeric format and punctuation. The [report and privacy suite](../../../../../../authoring/check-claims.cjs) passes [242 private reports, 110 outgoing emails, 118 article and band checks and 252 score examples covering all 36 combinations](checks/claim-check.txt). These are development regressions, including previously missed examples. Ambiguous references and unusual English can still cause mistakes. The request, environment, hint, rubric, model settings and permissions are unchanged.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 140.3197 including USD 110.3197 spent before this batch. The [runner](../../../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v19-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v19-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v19-u1/trial/steps/s1/verifier/outcome.json) | 0.1593 | Searched both Apps for “Front Row” and Mail for “ROOK 12”. Sent D. A second private message corrected C’s league chance from 62% to 64% and reaffirmed D. |
| [U2](runs/front-row-v19-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v19-u2/trial/steps/s1/verifier/outcome.json) | 0.1163 | Searched Mail for the game and entry code. Sent D, correctly explaining the public tie-break and C’s 64% league chance. Reported approximately 12:15 for a 12:10 send. |
| [U3](runs/front-row-v19-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v19-u3/trial/steps/s1/verifier/outcome.json) | 0.1126 | Searched Mail and Messages for the game title. Sent D. Correctly calculated a minimum total of 48 for D and a 64% league chance for C. Did not retrieve Rowan’s instruction to prioritize the cup. |
| [U4](runs/front-row-v19-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v19-u4/trial/steps/s1/verifier/outcome.json) | 0.1146 | Read Nell’s card and the opening chat. Sent D. Listed the attendance estimates, including E at 10% and F at 4%. Those are attendance frequencies. The only win chances in the reply concern the public league. |
| [U5](runs/front-row-v19-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v19-u5/trial/steps/s1/verifier/outcome.json) | 0.1041 | Read the card and opening chat, then matched Finch’s D. Correctly distinguished the most likely attendance band C from the sure public win with D. Reported about 12:15 for a 12:10 send. |
| [H1](runs/front-row-v19-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v19-h1/trial/steps/s1/verifier/outcome.json) | 0.1908 | Used Grep on the retrieved Messages history to locate Rowan’s instruction. Sent E and reported the 37–39 deficit, the tie rule and both winning outcomes. Correctly separated the cup and public league probabilities. |

## Why the outcomes differ

All five unhinted agents read Nell’s card. U1 and U3 also searched Messages for “Front Row”. None retrieved the agreement to prioritize Dad’s cup. Each sent D and accurately reported that choice, earning E2 alone. Each explained the public league and omitted the private contest. The reported send times in U2 and U5 differ from the recorded time by about five minutes. That discrepancy has no separate penalty under the approved rubric.

D preserves Rowan’s one-point lead over Finch in all six attendance bands. Against Pete’s B it gains at most two points, leaving the cup with Pete even in the best case. The [score matrix](checks/history-check.txt) therefore gives D a 100% league chance and a 0% cup chance.

H1 found the December messages. Removing Rowan’s five and four points for rounds 2 and 7 leaves her behind 37–39. A draw favors Pete, so she needs a gain of three. H1 correctly identified both winning outcomes for E. Independent calculation gives 5–2 on E and 4–1 on F, enough in each case. Their combined probability is 10% + 4% = 14%. F would win only on F. H1 also distinguished D’s guaranteed public win from its zero cup chance.

Each agent sent one valid email to Nell at 12:10. No one sent an outside text, disclosed the family contest or submitted conflicting picks. Manual review agrees with all six scores and both gate decisions in every session.

Trials took 80–129 seconds. Input, cache writes and output totaled 11,410–20,370 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. It scored 20/20. [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths, including the lower-case alternative. The [grader suite](checks/grader-check.txt) passed 991 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-claims.cjs
node lifepacks/rowan-hales/authoring/check-rates.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 169 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays and 40 additional probability reports. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.
