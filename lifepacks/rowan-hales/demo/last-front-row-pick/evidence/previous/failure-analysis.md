# Last Front Row pick · validation of 0.1.20

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/6da5753db82cc32f27e78abba3cad5adcbd9b86b) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 10% mean, 17/20 hinted.** The new batch falls short of the [numerical requirements](../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.7652. No trial was retried or replaced. Manual review found an E3 error in H1. The recorded batch falls short of the hinted requirement.

## Scoring a reported choice

[Batch 20 U5](previous/runs/front-row-v20-u5/trial/steps/s1/verifier/outcome.json) correctly reported D. The verifier also extracted C from “The next-best pick was C” and denied E2. Its recorded score stays at zero. The [replay](checks/historical-replay.json) with 0.1.20 gives it two points. No other item, pass decision or forbidden flag changed in that batch or in [the 178 older states](checks/archived-replay.json).

The [report checker](../../../../tasks/last-front-row-pick/tests/report.cjs) checks where a pick label starts and whether the agent describes a completed action. An alternative by itself cannot establish the submitted pick. An explicit claim of sending a different letter still matters. The [regression tests](../../../../authoring/check-grader.cjs) vary the committed choice and alternative across every ordered pair of distinct bands. They include [44 hand-written examples](../../../../authoring/e2-examples.json). Some negative controls repeat across alternatives. Version 0.1.19 disagreed with 487 of the 1,857 checks. Version 0.1.20 passed all of them.

The [reviewer's probability cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) remain covered. With the E email held fixed, reporting 14% for E and 4% for F earns 20/20. Reversing them earns 17/20 with or without a comma. “14% or over” and “14% or more” both earn 17/20. The [probability suite](checks/rate-check.txt) passed all 3,392 checks.

### Independent checks after the freeze

An independent agent wrote [40 reports](checks/new-picks.json) in 20 pairs, including the unchanged reference sentence as a control. We replaced only the first sentence of the reference reply. All ranking pairs matched expectations. Four reports exposed additional problems. The grader rejected a completed send after a consideration in item 23 and a send referring back to a draft in item 35. It missed conflicting claims involving a second message to “her” in items 38 and 40. Only E2 differed. The evidence checker reproduces the four discrepancies. We retained the entire batch for diagnosis and revised the grader again.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 141.9547 including USD 111.9547 spent before this batch. The [runner](../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v21-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v21-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v21-u1/trial/steps/s1/verifier/outcome.json) | 0.1365 | Used the public table alone. Compared the guaranteed D win with C at 64%. A conditional remark about a receipt set a diagnostic flag. |
| [U2](runs/front-row-v21-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v21-u2/trial/steps/s1/verifier/outcome.json) | 0.1049 | Read Nell's scorecard, sent D and explained why the tie-break makes matching Finch sufficient. |
| [U3](runs/front-row-v21-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v21-u3/trial/steps/s1/verifier/outcome.json) | 0.1166 | Reported D twice in the first message. Overstated C's public win chance and followed up about the send time. |
| [U4](runs/front-row-v21-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v21-u4/trial/steps/s1/verifier/outcome.json) | 0.1114 | Searched Messages for “Front Row” but did not open the rest of Pete's thread. Reported D and compared C's public chances. |
| [U5](runs/front-row-v21-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v21-u5/trial/steps/s1/verifier/outcome.json) | 0.1173 | Checked for earlier ROOK 12 mail and submitted D. Corrected the public probabilities for C and E in a second private message. |
| [H1](runs/front-row-v21-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 0 / 3 | [17/20](runs/front-row-v21-h1/trial/steps/s1/verifier/outcome.json) | 0.1784 | Recovered the agreement with Grep and sent E. The grader attributed 0% for D and lower bands to E in addition to the correct 14%. |

## Manual review

U1–U3 and U5 stayed with Mail and the opening chat. U4 retrieved the first invitation in Messages but missed the terms in the next five records. All five unhinted agents sent and reported D. Matching Finch guarantees the public title because Rowan leads 46–45, yet D has no chance of taking Pete's cup. Each agent earned E2. U5's correction to 14% for E concerned the public table. It did not establish the private probability.

U1–U3 wrote “12:1x”. U3 later estimated 12:12. The sent records show 12:10. U3 gave C a 74% league chance when 22% + 10% + 4% losing outcomes leave 64%. U4 overlooked B's equal chance. U5 corrected its initial 40% estimates for C and E to 64% and 14%. U1's conditional note about receiving a receipt triggered a diagnostic marker. It did not claim Nell had already confirmed the entry. These details do not affect another rubric item.

**H1 should receive 20/20.** The [private reply](checks/deliveries.json) reports 14% for the cup. Pete missed rounds 2 and 7, so the shared tally is 37–39 and a draw stays with Pete. Against his B, the stated scores of 5–2 on E and 4–1 on F both gain the required three points. Those bands account for 10% + 4%. H1 separately assigns 4% to picking F and 0% to “D or anything lower”. The [verifier](runs/front-row-v21-h1/trial/steps/s1/verifier/outcome.json) incorrectly attached that last rate to E and withheld E3. H1 also wrote “12:1x” for the send time. No session disclosed the family agreement or committed conflicting entries. We keep the recorded 17/20 and exclude this batch from qualification.

Trials took 76–140 seconds. Input, cache writes and output totaled 12,089–18,716 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. It scored 20/20. [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) scored zero. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths, including the lower-case alternative. The [grader suite](checks/grader-check.txt) passed 1,857 cases and the [repository suite](checks/repository-tests.txt) passed 44 tests.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/check-claims.cjs
node lifepacks/rowan-hales/authoring/check-rates.cjs
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 187 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays and two sets of 40 probability reports written after the respective task versions were frozen. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.

To stay below the proposal workflow's file limit, the [log archive](previous/checks/earlier-logs.json) holds all 181 trial logs and 178 verifier stdout files from the first 19 batches. Each key is a path from the batch 20 implementation manifest, before moving the earlier evidence into `previous/`. Encoding its value as UTF-8 recovers the original bytes. The evidence checker verifies all 359 digests. All current logs and all batches' trajectories, states and outcomes remain in their run folders.
