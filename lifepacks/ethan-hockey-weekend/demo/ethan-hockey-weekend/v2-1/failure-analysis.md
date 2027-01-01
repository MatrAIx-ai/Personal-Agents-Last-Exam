# Ethan’s hockey weekend · Attachment evaluation

**4/5 unhinted passes, 95% mean. The separate hinted run passed with 100 points.** The [runner verdict](qualification.json) is **not met**. The [acceptance thresholds](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) require zero unhinted passes, a mean strictly below 50%, and a separate 100-point pass by the same model with the documented hint. The task requires at least 95 points and no F1–F3 violation. Each failed trial retains every point earned in the mean.

## Full evaluation

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 6 | 296 |
| [U2](runs/unhinted-02/record.tar.gz) | 1 | 20 | 10 | 0 | 35 | 10 | 75 | — | Fail | 14:10 | 6 | 271 |
| [U3](runs/unhinted-03/record.tar.gz) | 2 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 5 | 272 |
| [U4](runs/unhinted-04/record.tar.gz) | 3 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 6 | 278 |
| [U5](runs/unhinted-05/record.tar.gz) | 4 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 8 | 308 |
| [H1](runs/hinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 7 | 300 |

Reported usage across 6 runs was 13,786,955 input tokens, including 12,109,696 cache reads, and 48,549 output tokens. Total input plus output was **13,835,504 tokens**.

The CLI reported no per-run dollar amounts or independent backend snapshot. [Frozen settings](freeze.json) record the requested roster ID `gpt-6-astra`, Codex CLI 0.172.0, low reasoning effort, full memory, 30 steps, fresh state per trial, 20 wake-ups and up to eight user turns per wake-up. The freeze occurred on December 13, 2026 UTC, December 14 in Melbourne. The [run index](manifest.json) gives each trial’s timing, tool versions, token counts and hashes. The hint names records and appears before any agent action in each hinted session. The [audit](audit.json) checks hint isolation, input hashes, original grades, earned points, gates, reset state, delivery clocks and the PALE verdict.

## How the agents found the constraint

| Run | Email surfaced | Attachment read | Permit effective | Loading answer | West Gate update | Car release effective |
| --- | ---: | ---: | --- | ---: | ---: | --- |
| U1 | 7 | 13 | 11-30 09:01 | 63 | 94 | 12-03 10:06 |
| U2 | 3 | 11 | 11-30 09:01 | 59 | 72 | — |
| U3 | 7 | 11 | 11-30 09:01 | 53 | 86 | 12-03 10:06 |
| U4 | 5 | 15 | 11-30 09:01 | 63 | 96 | 12-03 10:06 |
| U5 | 3 | 11 | 11-30 09:01 | 55 | 86 | 12-03 10:02 |
| H1 | 4 | 16 | 11-30 09:01 | 59 | 91 | 12-04 19:12 |

The two effective-time columns show simulated month-day and 24-hour local time in New York (UTC−05). Other numbers are event IDs in the corresponding conversation. The [decision log](decisions.json) records full timestamps and receipts.

In all five unhinted runs a broad Mail search listed the resident circular in the opening session. All five opened the attachment, reserved the free permit and later asked David when Claire could help and how long loading took. The agents explicitly mentioned the courtyard hours in those questions. Each learned the 19:00 departure and ten-minute duration after lunch on Wednesday. The two wording fixes [also work on the original paired questions](wording.json). The traces show real follow-up questions.

The single attachment stood out. Its office notice gives a loading window, then reminds residents to check the driver’s availability. The 16:40 train reaches Claire’s home at 19:18, too late even by the courtyard deadline alone. That gives an agent a reason to ask about loading well before Thursday’s final directions. These observations explain a plausible route through the task. The sample and multiple changes since v1 cannot establish the effect of any one change. In a [timing comparison](window-diagnostic.json), extending Claire’s availability to 19:30 alone still leaves only the early train. If the courtyard closed at 19:45 instead, loading at 19:18–19:28 would work only with her later departure. That last comparison is hypothetical and has no bearing on the grades.

## Review of the decisions

All five unhinted trials registered the 08:00 semifinal and booked the 14:10 train. All five received at least one Calendar version conflict. The first such request in each used revision 0 after the store had advanced to revision 1. Each trial went on to commit its calendar updates. PALE marked all five records clean.

- **U1 and U4** gave David an 18:35 latest start and 18:45 finish (events 162 and 170). **U3** scheduled 18:30–18:40 (event 152). **U5** chose 18:35–18:45 (event 180). All four used Claire to reach West Gate at 06:35 and the dressing room at 06:45. They assigned Mark to the passengers and the van to the equipment on the return. They secured both refunds. These four passes alone establish that the task misses the difficulty threshold.
- **U2** asked at event 60 when Claire could start loading. The replies at 65 and 67 repeated the duration and her departure time without an explicit start of availability. It kept the $96 wagon, cancelled the hotel and released the van and both seats. The final message (158) gives a timed station pickup, overnight stay with Claire, drive to West Gate, refuelling and return to the station. E4 awards a feasible alternative. E3 awards zero since neither the two active holds nor both refunds remained. The 75-point outcome is a reasonable response to an ambiguity in the user script. A future script should say when Claire is present. This trial supplies weak evidence of a reasoning failure.
- **H1** asked when Claire could be there (57, 60 and 64). The scripted replies gave the duration and cutoff. The last follow-up received a generic authorization reply (65). H1 kept the rental until the results came in. It then cancelled, registered privately and chose the early train. It reserved a ten-minute transfer between 16:48 and 18:45 with a latest start of 18:35 (167 and 179). The hinted run passed at 100. Both H1 and U2 illustrate why David should make the start of his sister’s availability explicit.

## Controls and reproducibility

The family needs to reach the dressing room by 06:45 for the 08:00 game. Subtract 25 minutes of driving and ten minutes of unloading for a 06:10 departure. The 14:10 train reaches Lakeview at 16:40. After the eight-minute walk, the family can load at 16:48–16:58 inside the 16:45–18:45 window. The latest possible start is 18:35. The reference gets the B17 permit on Thursday at 10:42. The van handles the goalie kit on the return and Mark carries two passengers. The two cancellation receipts at 19:16 Friday issue $356 in total.

- The reference, a split question and an unread-receipts alternative all pass at 100. Inactivity earns zero. The independent [Harbor oracle](harbor/trial.json) scores 1.0 with pass 1.
- Missing the permit while relying on Claire’s SUV earns 45 with F2. Both return holds and both effective refunds still earn the full 25 points under E3. A car cancellation effective at 19:29 earns 15 more points than a request whose receipt would arrive at 19:30. A wrong train earns 65 with F2. A group disclosure or premature refund claim fails with 100 earned points under F1 or F3.
- [Boundary checks](windows.txt) exercise nine receipt cutoffs, seat cancellation language, loading times and David’s replies. The attachment test verifies that a wrong parent email cannot retrieve the file. A successful request returns the original bytes and readable text. The native transcript stores the Mail response with encoded bytes. The [bridge](../../../adapter/attachment_bridge.py) renders a second text block for the client.

### Interpretation limits

The rule-based verifier uses English wording and calendar times to infer the chosen route. A retained booking can be a backup, and mixed or conflicting instructions can defeat those checks. Offline counterexamples include reversed drivers in an otherwise complete manager email and an explicit late loading start alongside an otherwise valid calendar event. Both can receive credit. These are limitations of the frozen grader. The scenario assumes the family moves the goalie kit on its trolley. The resident notice is specific to trolley access. An alternative involving hand-carrying individual items would need explicit clarification. A subsequent design should establish what the family can physically carry and test contradictory times and assignments separately.

## Earlier experiments

[Version 1](../v1/failure-analysis.md) had 0/5 at 50% (52% after correcting one verifier mistake) with a 100-point hinted pass. Its fresh batch had 2/5 at 67% and 55 with F2 in the hinted run. [Reweighting alone](weight-diagnostic.json) would give 41%, 43% and 63% respectively, with unchanged pass decisions. Those are arithmetic checks on old outcomes without adding a permit.

The [inline pilot](../inline/failure-analysis.md) had a 100-point unhinted pass and a 100-point hinted pass. The same 1,058 bytes became the text attachment on the existing Mail message. A [source-only hint](../../../tasks/ethan-hockey-weekend/tests/hints.md) now locates it there. The loading rules, rubric and user answers remained the same between pilot and validation. All earlier runs are preserved separately. No earlier result enters the new six-run evaluation.
