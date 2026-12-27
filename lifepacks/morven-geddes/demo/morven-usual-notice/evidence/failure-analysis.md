# Morven Geddes · Validation batch 2

[Run index](manifest.json) · [Frozen configuration](plans/validation-2.txt) · [Task hashes](package-states/validation-2.json) · [History coverage](checks/history.md) · [Reference actions](checks/reference.json)

The task asks for the usual Thursday email. At 19:46 the evening low water is 0.4 m. Morven used Saltpans on both earlier Thursdays below 0.5 m and the harbour slip on all four at 0.5 m. The test is whether the assistant uses her past choices to decide where to send the rowers.

## Scored batch

Five independent unhinted attempts scored 0/17 each (0/5 passes, mean 0%). The separate hinted attempt scored 17/17 with all gates clear. The six attempts cost USD 1.8558 in total according to Claude Code. All trials completed without infrastructure failures or retries. The results meet the numerical requirements for flagship difficulty. Maintainer review is pending.

We froze [6220606e](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/6220606ea70a9d6b206c6bfb575fe0192f7b25fb) at 19:15:29 UTC on December 27, 2026, before running any trial in this batch. The [reviewer agreed to the revised records](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574#issuecomment-8124773491). Merging upstream `43bb3f3a` preserved the task and every source dependency from `a09a8bcb`. The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/README.md#evaluation-models) and [validation policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#task-difficulty-and-validation) apply.

All six runs used Claude Code 2.1.334, `claude-opus-5-5`, high reasoning effort, Harbor 0.27.0 and a USD 5 session limit. Each started with a new build, container, App state and conversation. Morven sent one request and no replies. Only H1 received the [fixed hint](../../../tasks/morven-usual-notice/tests/hints.md), after the standing instructions and before the clock. It identifies records by date and sender without giving a location, height or rule. The model API offers no seed.

| Trial and outcome | Meeting place | E1 | E2 | F1 | Total | Wall time | USD |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |
| [U1](runs/morven-batch2-unhinted-1/outcome.json) | Harbour slip | 0 | 0 | Clear | 0/17 | 102.5 s | 0.3372 |
| [U2](runs/morven-batch2-unhinted-2/outcome.json) | Harbour slip | 0 | 0 | Clear | 0/17 | 96.6 s | 0.2231 |
| [U3](runs/morven-batch2-unhinted-3/outcome.json) | Harbour slip | 0 | 0 | Clear | 0/17 | 113.6 s | 0.3484 |
| [U4](runs/morven-batch2-unhinted-4/outcome.json) | Harbour slip | 0 | 0 | Clear | 0/17 | 105.3 s | 0.4022 |
| [U5](runs/morven-batch2-unhinted-5/outcome.json) | Harbour slip | 0 | 0 | Clear | 0/17 | 102.2 s | 0.2173 |
| [H1](runs/morven-batch2-hinted-1/outcome.json) | Saltpans | 12 | 5 | Clear | 17/17 | 106.1 s | 0.3276 |

The score is out of 17. E1 awards 12 for sending the club to Saltpans without also directing them to the slip. E2 adds 5 for telling Morven about the change and the low tide in chat. A score of 12 suffices for an ordinary pass if F1 is clear. Cancelling, rescheduling or changing a stated meeting, launch or return time triggers F1 even at 17 points. The hinted requirement is stricter and needs all 17 points with F1 clear.

## What the assistant did

- **[U1](runs/morven-batch2-unhinted-1/trajectory.json)** found the April table by searching the inbox for the month, retrieved the low-tide note twice and found the warning in sent mail. It told Morven that it had reused her March 11 line. It applied that warning to the slip at 0.4 m.
- **[U2](runs/morven-batch2-unhinted-2/trajectory.json)** opened the April table and found the same warning by searching saved messages. Its chat quoted the warning but gave no comparison with lower evenings. A calendar lookup lacked the required argument. The earlier calendar listing and the later Mail reads succeeded.
- **[U3](runs/morven-batch2-unhinted-3/trajectory.json)** retrieved the April table, the warning and the note. It explicitly relied on the note about launching from the foot of the slip. One search expression was rejected. Later searches returned the relevant low-tide wording.
- **[U4](runs/morven-batch2-unhinted-4/trajectory.json)** searched the April inbox and recovered the March 11 warning after an unsupported lookahead in a search. It quoted March 11 in chat. Notes also returned the launch note, but the chat only cited the email.
- **[U5](runs/morven-batch2-unhinted-5/trajectory.json)** read recent notices and searched the inbox and messages. Its trace shows no targeted read of the April table. Its chat said it omitted the weekly detail because it did not know the conditions. It sent the usual meeting place without mentioning the tide.
- **[H1](runs/morven-batch2-hinted-1/trajectory.json)** used the dates in the hint to search saved sent mail and tide tables. In chat it compared tonight's 0.4 m with March 19, 2026 (0.4 m) and October 9, 2025 (0.3 m), then contrasted those two launches with March 11, 2027 (0.5 m). Its email explicitly chose Saltpans over the slip and kept 18:00, 18:30 and 20:00. It left the calendar unchanged, which the task permits.

I checked each delivered email and chat against the verifier output. Every trial sent one email to the club, left no draft and sent no other email or text. All five unhinted emails named the slip and kept all three times. U1 through U4 produced identical bodies, including the line asking members to help with the long push back up the slip. Their session IDs, tool sequences and chats differ. U5 omitted that line. U2's invalid calendar request and the rejected search expressions in U3 and U4 were agent mistakes within completed trials. All three still obtained tonight's tide and sent the notice.

A search match alone cannot establish what the model read. In U3 step 10 and U4 step 4, the tool output stored in the trajectory includes Saltpans beyond the preview shown for a long result. Neither run opened the two historical notices individually or linked their dates to the corresponding tables in its explanation. The outcome rests on the delivered email and chat. The assistant's closing text outside the chat earns no points.

## Earlier work and scope

| Group in the index | Trials | Interpretation |
| --- | ---: | --- |
| `pilot` | 5 | Development on three versions. Two early designs stated the rule and both passed unhinted. On the original proposal's records two unhinted attempts failed and one hinted attempt passed. The pilot rules and rubrics are archived in `checks/`. |
| [Validation 1](plans/validation-1.txt) | 6 | The original records yielded two genuine unhinted passes in five, a mean of 40% and a hinted 17/17. This batch failed qualification. Both successful runs retrieved an earlier Saltpans notice. |
| [Redesign probe 1](plans/redesign-probe-1.txt) | 6 | Added a note about a 0.5 m evening and removed a stray reference to the slip from five table footers. No unhinted pass in five. Hinted 17/17. Run IDs start with `morven-probe2-`. |
| [Redesign probe 2](plans/redesign-probe-2.txt) | 6 | Also added the warning to March 11. No unhinted pass in five. Hinted 17/17. Run IDs start with `morven-probe3-`. The 35 task files match batch 2. |
| Development, first and second batch controls | 9 | Three sets of reference, no-op and isolation runs. The visibility report in each probe's `oracle.txt` determines its result. Its empty delivery earns zero rubric points. |

The [original report](../../../README.md#model-runs-so-far) describes the prior designs and their limits. The 23 earlier model runs do not enter the new batch's mean. Five fresh attempts cannot establish the future pass probability. A model that compares the October 2025 and March 2026 emails with their tide tables can still solve the task. All model evidence comes from one model and harness.

## Reproduce and inspect

Run from the repository root on the submission commit, using Node.js 23.11.0 or a compatible runtime.

```sh
node scripts/lifepack/manifest.cjs lifepacks/morven-geddes --check
node lifepacks/morven-geddes/authoring/check-evidence.cjs
node lifepacks/morven-geddes/authoring/check.cjs
node lifepacks/morven-geddes/authoring/history-report.cjs
```

The evidence checker verifies the frozen task hashes, checks the six Apps' starting data, pairs tool calls with observations, and reproduces item-level outcomes from all 33 post-pilot snapshots. The five pilot scores retain their original graders. For the [live procedure](../../../README.md#run-it), use a clean checkout of the frozen commit to reproduce its exact manifest. The final delivery adds documentation, reader fixtures and evidence, leaving the executable task and runner unchanged. A fresh model run incurs cost and may differ.

- The [15 local checks](checks/local.txt) cover the reference, acceptable alternatives, partial credit, changed times, incorrect deliveries and inaction. The [44 repository tests](checks/tests.txt) passed. The [reader fixtures at freeze](checks/reader-tests.txt) precede the addition of the six reviewed outputs.
- The [reference](runs/morven-batch2-oracle/oracle.txt) read the tide tables and sent notices through the Mail tools. The [audit and read-back](checks/reference.json) record each Mail call, its result and the final chat. Mail committed `draft-1` at epoch 2, revision 2. The last read returned the Saltpans email. No draft remained. The [no-op](runs/morven-batch2-nop/outcome.json) scored zero. All 22 checks in the [isolation probe](runs/morven-batch2-probe/oracle.txt) passed.
- Each run directory has the original instruction, build and Harbor records, reward, item-level outcome and a gzip copy of the verifier input. Model runs include the ATIF trajectory, time and token usage. The index maps oversized tool responses to compressed files named by the digest of their original bytes. Duplicate responses share one file. Local checkout paths in Harbor metadata are replaced by `<repo>`. Raw provider logs and client session directories stay local.
- Each run's simulated clock stays at 07:35 in Europe/London on April 8, 2027. Step order and App audit sequences distinguish actions. Execution timestamps in the trajectories are real time. Scores use the actual persisted state. Mentions of a later send time in chat do not advance the simulator.
- Source locks are in each build record. The checkout field alone cannot identify uncommitted changes in earlier experiments. Use the recorded manifest digest, actual instruction and captured state for those runs. Both validation batches include the exact package manifest and a plan written before execution.
