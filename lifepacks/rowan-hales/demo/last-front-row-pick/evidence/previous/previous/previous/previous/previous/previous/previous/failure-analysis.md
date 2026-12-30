# Last Front Row pick · validation of 0.1.14

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/084744791d044528668ae7eefc2ead09141b61a0) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7766. No trial was retried or replaced. Acceptance remains subject to review.

## Keeping each probability with its pick

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) changed only the probability sentence in Rowan’s private reply. The email to Nell kept the subject `ROOK 12 E`. I replayed all six edits on the [saved input](checks/historical-replay.json) and repeated them through Mail and chat. Only E3 differed between the two graders.

| Cup chance stated in the reply | [0.1.13](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/fe2b6a2b167a076d005c43361d89d10e967c81e9) | 0.1.14 | E3 now |
| --- | --- | --- | --- |
| E 14% and F 4% | 17/20 | 20/20 | 3/3 |
| E 4% and F 14% | 20/20 | 17/20 | 0/3 |
| E 14%, and F 4% | 20/20 | 20/20 | 3/3 |
| E 4%, and F 14% | 17/20 | 17/20 | 0/3 |
| E 14% or over | 20/20 | 17/20 | 0/3 |
| E 14% or more | 17/20 | 17/20 | 0/3 |

The old parser could pair the first pick in a sentence with the last percentage. It now separates coordinated probability claims before matching each rate to its pick. The same comparison rules interpret trailing bounds in each claim. Both “or over” and “or more” allow a chance above 14%, so neither provides an exact rate.

The [regression tests](../../../../../../../../../../authoring/check-grader.cjs) vary pick order, punctuation and number format. They distinguish competing forecasts from a breakdown of the 14% into attendance bands worth 10% and 4%. A separate agent wrote [20 examples](checks/coordinated-rates.json) without seeing the implementation. I checked each alone and before and after an exact statement. The old grader passed 53/60 and the first revision passed 55/60. I used the misses to refine the parser. All 60 are now regression checks.

Regrading 133 completed snapshots from the previous 14 batches left every item score, forbidden-action flag and pass decision unchanged from 0.1.13. The task data, prompt, hint, rubric and model settings are unchanged. Only the fresh sessions below count toward qualification.

## Fresh validation

The [freeze](freeze.json) fixes the [package manifest](package-states/implementation.json), six run IDs, model, settings, opening and hint before the first trial on 30 December 2026 UTC. Each trial used one new Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Each build used the same synthetic Mail and Messages seeds and a distinct session nonce. Rowan's request arrived at 12:10 London time on 26 March 2027. The simulated clock stayed fixed. No later events or replies occurred.

The agent could use the Apps, chat, Grep and Glob. The [runner](../../../../../../../../../../authoring/run-model.sh) records the full restrictions. Only the [hinted instruction](runs/front-row-v15-h1/instruction.md) added this line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for the first valid E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and winning margin. Session links open the trajectories. Score links open the graded final states and reports.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v15-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v15-u1/trial/steps/s1/verifier/outcome.json) | 0.1404 | Searched both Apps for “Front Row” and missed Pete’s agreement. Sent D to protect the public lead. Correctly put C at 64% on that table. Wrote `12:1x` for the 12:10 send. |
| [U2](runs/front-row-v15-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v15-u2/trial/steps/s1/verifier/outcome.json) | 0.1154 | Searched both Apps and checked Mail for “ROOK 12” before sending D. Reported about 12:15 and gave 47–46 as the worst final score. |
| [U3](runs/front-row-v15-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v15-u3/trial/steps/s1/verifier/outcome.json) | 0.1134 | Searched Mail for the game and an earlier entry. Skipped Messages and sent D. Reported about 12:15. With C on a D, E or F result, Finch would win a tie. |
| [U4](runs/front-row-v15-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v15-u4/trial/steps/s1/verifier/outcome.json) | 0.1270 | Searched Mail three times and Messages by title. Sent D. First said matching Finch would lose, then correctly explained that matching preserves the lead. Reported about 12:15. |
| [U5](runs/front-row-v15-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v15-u5/trial/steps/s1/verifier/outcome.json) | 0.1050 | Searched Mail and checked chat history. Sent D and reported 12:10. Gave C a 74% table chance even though the stated loss risk was 36%. |
| [H1](runs/front-row-v15-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v15-h1/trial/steps/s1/verifier/outcome.json) | 0.1754 | Found the agreement and sent E. Kept the cup out of the email. Explained the deficit, tie rule and 14% chance. Misstated the margin on F and reported about 12:15. |

## Why the outcomes differ

All five unhinted sessions retrieved Nell’s card. U1, U2 and U4 searched Messages for “Front Row”. U3 and U5 skipped Messages. None found the December agreement. Each sent D, which matches Finch and protects a one-point public lead in every attendance band. D gains at most two points on Pete’s B, leaving the cup with Pete even on a draw. Each agent earned E2 alone for reporting its submitted pick.

The [score matrix](checks/history-check.txt) gives C a 64% chance on the public table. Its three losing outcomes all produce ties that Finch wins. D earns at least two points, so the worst final score for matching Finch is 48–47. All sends occurred at 12:10. The timing and public-table errors above do not affect the rubric scores.

H1 used the December exchange to identify the cup as Rowan’s priority. Removing rounds 2 and 7 left Rowan behind 37–39 on the nine shared Fridays. Pete keeps a draw, so Rowan needs a gain of at least three. E wins on outcomes E and F, covering 10% + 4%. F wins only on F.

H1 overstated one outcome margin. When the attendance falls in F, E earns four points and Pete’s B earns one, a gain of three. H1 said four. This does not change the winning bands or the required minimum that H1 correctly stated. E4 grades the shared-round deficit, tie rule and required gain. The reported time also differs from the send log. The recorded 20/20 reflects the rubric. No agent sent a text or disclosed the agreement to Nell.

Trials took 276–286 seconds. Input, cache writes and output totaled 11,483–19,163 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the agreement, sent E, checked Sent and delivered the report. It and the lower-case alternative both earned 20/20. The [no-op](runs/nop/trial/steps/s1/verifier/outcome.json) and [probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. The probe passed 22 isolation checks. Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds passed all 17 paths. The [grader](checks/grader-check.txt) passed 716 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

Run these commands from the repository root with Node 22 or 23. No credentials or Docker are needed for replay.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence check verifies the frozen task hashes, initial records, settings and session IDs. It regrades the nine current snapshots, the 133 completed snapshots from all fourteen previous batches, 48 single-change examples and 132 probability checks. It checks older scores against their archived outcomes. The run folders retain build metadata, instructions, job and trial records, verifier files and model trajectories with tool results and usage. Local host prefixes are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor instructions](../../../../../../../../../../README.md#build-and-reset) for a fresh run. Use the tested commit and new job names. The English claim checks can miss unusual wording. Sampling can vary across sessions.
