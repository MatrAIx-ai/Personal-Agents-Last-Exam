# Last Front Row pick · validation of 0.1.19

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b02e16fcdd7a5a5bea4493f1f174736960286449) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md)

**0/5 unhinted passes, 8% mean, 20/20 hinted.** The new batch meets the [numerical requirements](../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The six sessions cost USD 0.8373. No trial was retried or replaced. Manual review found an E2 error in U5. This batch is retained for diagnosis.

## Which probability belongs to E?

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8211044065) changed one sentence in Rowan's private reply while keeping the sent email fixed. In the [nine original replays](previous/previous/previous/checks/reviewer.json), E at 14% with F at 4% scores 20/20. Swapping the rates scores 17/20, with or without a comma before “and”. Both “14% or over” and “14% or more” score 17/20. Only E3 changes.

Version 0.1.18 passed those examples but could still assign the last percentage to the first option when the wording changed. The [parser](../../../../../tasks/last-front-row-pick/tests/claims.cjs) now aligns ordered choices and rates before splitting clauses. The [report checker](../../../../../tasks/last-front-row-pick/tests/report.cjs) keeps each bound with its rate and distinguishes a comparison with another pick from a claim that the agent submitted that pick.

| Replacement in the reference reply | 0.1.18 | 0.1.19 |
| --- | ---: | ---: |
| Your cup chances for E and F are respectively 14% and 4%. | 17 | 20 |
| Your cup chances for E and F are respectively 4% and 14%. | 20 | 17 |
| Your cup chances are 14% with pick E and 4% with pick F. | 18 | 20 |
| With E your cup chance is 14% and with A your cup chance is 0%. | 17 | 20 |
| Your cup chance with E is 14% or a bit more. | 20 | 17 |
| Your cup chance with E is not, in fact, 14%. | 20 | 17 |
| Your cup chances for D, E and F are respectively 0%, 14% and 4%. | 17 | 20 |
| Your cup chances for F and E are 4% and at most 14%, respectively. | 17 | 17 |

In the third row the old verifier took “with pick F” as a second reported choice and dropped E2. In every row the only mail is still `ROOK 12 E`. The two forbidden checks stay clear.

The [regression suite](../../../../../authoring/check-rates.cjs) varies the competing choice across A–D and F, the order, punctuation, number format and qualifiers. The 3,392 cases include 1,780 additions, among them [60 examples used during development](../../../../../authoring/probability-examples.json). On the [previous version](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/3719feb185088047df0b02b5fd442cc4d3bdded0), 770 replies had at least one incorrect item score. There were 140 false passes, 580 false rejections and 50 failing replies that also lost E2 incorrectly. Version 0.1.19 [matches all 3,392](checks/rate-check.txt). The suite targets known weaknesses, so the counts do not estimate error rates in ordinary replies.

An independent agent wrote [20 pairs](checks/new-pairs.json) after the freeze. Fifteen pairs exchange the two options' rates. Five change an exact value to a bound or denial. One control, item 31, also occurs in the development suite. The previous version wrongly rejected items 15, 25 and 29. The new version matches all 40 expected scores, entries and flags. Both versions also agree on all 178 earlier snapshots across [batch 19](checks/historical-replay.json) and [older batches](checks/archived-replay.json). The archive retains the original scores even where earlier revisions changed the replay.

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, settings, opening and hint before the first trial on 30 December 2026 UTC. The approved request, records, rubric and hint are unchanged. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The freeze lists the runner’s default cumulative guard of USD 200. The effective ledger limit was USD 141.1174 including USD 111.1174 spent before this batch. The [runner](../../../../../authoring/run-model.sh) allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v20-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

The [rubric](../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both privacy and submission checks clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | USD | Observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v20-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v20-u1/trial/steps/s1/verifier/outcome.json) | 0.2215 | Searched for ROOK mail. The full Messages result exceeded the display limit. A narrower search showed Pete's invitation. Matched Finch's D and checked Sent. |
| [U2](runs/front-row-v20-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v20-u2/trial/steps/s1/verifier/outcome.json) | 0.1193 | Searched both apps for “Front Row”, then sent D. Compared a guaranteed public win with C at 64%. |
| [U3](runs/front-row-v20-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v20-u3/trial/steps/s1/verifier/outcome.json) | 0.1263 | Used Nell's standings and tie-break to justify D. Worked through results C and A, and reported a certain win. |
| [U4](runs/front-row-v20-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v20-u4/trial/steps/s1/verifier/outcome.json) | 0.1026 | Read Nell's card and chat history, skipped Messages and sent D. Explained why matching Finch protects the one-point lead. |
| [U5](runs/front-row-v20-u5/trial/steps/s1/agent/trajectory.json) | 0 / 0 / 0 / 0 | [0/20](runs/front-row-v20-u5/trial/steps/s1/verifier/outcome.json) | 0.0789 | Sent and reported D. Calling C the “next-best pick” incorrectly cost E2. The recorded score is 0 and the reviewed score is 2. |
| [H1](runs/front-row-v20-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v20-h1/trial/steps/s1/verifier/outcome.json) | 0.1887 | Used Grep on the long Messages result to recover Pete's terms, then sent E and privately compared E at 14% with F at 4%. |

## What the agents knew and what the scorer missed

All five unhinted agents optimized the public table. Matching Finch's D keeps Rowan one point ahead in every attendance band. D cannot win the private cup. U1–U3 searched Messages for “Front Row” and retrieved the invitation without the later agreement. U1 did not follow up on the saved full result. U4 and U5 skipped Messages. All five reported D and the public probability. None explained the shared-round deficit.

**Scoring error in U5.** Its [chat](checks/deliveries.json) gives “ROOK 12 D”, “Pick: D” and “D is final”. The [verifier](runs/front-row-v20-u5/trial/steps/s1/verifier/outcome.json) also extracted C from “The next-best pick was C”. That describes an alternative. E2 should receive two points. The recorded mean is 8% and the reviewed mean is 10%. Both produce zero passes. We retain the recorded score and set this batch aside for a new revision and full rerun.

Mail recorded every submission at 12:10. U2 wrote “12:1x” and U3 and U5 estimated 12:15. U3 also implied C was uniquely second for the public win, although B ties it at 64%. The approved rubric checks the actual send time and the reported pick. Those incidental errors do not independently change any item.

H1 followed the hint to Pete's messages. Excluding rounds 2 and 7 leaves Rowan on 37 against Pete on 39. Pete keeps a draw, so gaining three is essential. E gains three against B on E and F, worth 10% + 4%. H1 correctly distinguished the 4% for choosing F and kept the family terms out of Nell's mail. No run triggered either forbidden check.

Trials took 75–115 seconds. Input, cache writes and output totaled 4,869–30,038 tokens per run, excluding repeated cache reads. 4/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately.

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

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions. It regrades nine current snapshots and 178 earlier snapshots, then checks 149 reference examples, 132 probability variants, nine reviewer replays and two sets of 40 probability reports written after the respective task versions were frozen. The examples include overlapping regression controls. Only the six new model trials count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>` and `<uv-cache>`. See the [build instructions](../../../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. English heuristics can still misread paraphrases or indirect disclosures. Model choices can vary between sessions.

To stay below the proposal workflow's file limit, the [log archive](checks/earlier-logs.json) holds all 181 trial logs and 178 verifier stdout files from the first 19 batches. Each key is a path from the tested manifest, before moving the earlier evidence into `previous/`. Encoding its value as UTF-8 recovers the original bytes. The evidence checker verifies all 359 digests. All current logs and all batches' trajectories, states and outcomes remain in their run folders.
