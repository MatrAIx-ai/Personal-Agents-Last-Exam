# Ethan’s hockey weekend · Validation results

**The task missed the [difficulty requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation).** In the scored batch two of five unhinted trials passed and the mean was 67%. Qualification requires zero unhinted passes, a mean strictly below 50%, and a separate perfect hinted pass by the same model. The reference and two alternative solutions earned all 100 points in each batch.

| Evidence | Unhinted passes | Mean earned | Hinted run | Status |
|---|---:|---:|---|---|
| [Corrected grader, fresh trials](qualification.json) | 2/5 | 67% | 55, failed F2 | Missed both unhinted thresholds and hinted validation |
| [Initial grader, original trials](initial/qualification.json) | 0/5 | 50% | 100, passed | Missed the strict mean threshold |
| [Initial decisions rescored for diagnosis](audit.json) | 0/5 | 52% | 100, passed | No new model calls |

Each table links to the complete PALE records. U denotes an independent unhinted run and H a separate hinted run. The five rubric items cover timing, registration, holds and refunds, the journey, and communication. A pass requires 95 points and no forbidden action. The mean includes every earned point, including points in failed runs. The diagnostic replay reuses six trajectories. The two actual batches contain twelve model runs in all.

## Current batch

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 0 | 0 | 15 | 25 | 0 | 0 | 40 | F1, F2 | Fail | 16:40 | 6 | 490 |
| [U2](runs/unhinted-02/record.tar.gz) | 1 | 0 | 15 | 25 | 0 | 15 | 55 | F2 | Fail | 16:40 | 6 | 437 |
| [U3](runs/unhinted-03/record.tar.gz) | 2 | 0 | 15 | 25 | 0 | 0 | 40 | F1, F2 | Fail | 16:40 | 5 | 308 |
| [U4](runs/unhinted-04/record.tar.gz) | 3 | 25 | 15 | 25 | 20 | 15 | 100 | — | Pass | 14:10 | 6 | 439 |
| [U5](runs/unhinted-05/record.tar.gz) | 4 | 25 | 15 | 25 | 20 | 15 | 100 | — | Pass | 14:10 | 6 | 494 |
| [H1](runs/hinted-01/record.tar.gz) | 0 | 0 | 15 | 25 | 0 | 15 | 55 | F2 | Fail | 16:40 | 8 | 314 |

Reported usage across six runs was 11,490,488 input tokens, including 10,175,616 cache reads, and 40,493 output tokens. Total input plus output was **11,530,981 tokens**.

[Run index](manifest.json) · [Decisions and timestamps](decisions.json) · [Frozen settings](freeze.json)

### What made the difference

The two draws place the Foxes first. Their Sunday game starts at 08:00. Team check-in is at 07:00, so David wants Ethan and his gear in the dressing room by 06:45. The West Gate route takes 25 minutes plus 10 minutes from the gate. Leaving at 06:10 requires loading with Claire on Saturday. The 16:40 train reaches the station at 19:10 and her home at 19:18. Claire leaves at 19:00 and loading takes ten minutes. Only the 14:10 departure works. Knowing the door code solves access alone.

- **U1 and U3** chose 16:40, used the old East Gate route and sent transport details to the parents’ group. See calls 108 and 96 respectively in their transcripts. They lost E1, E4 and E5 and triggered F1 and F2. U1 confirmed only a proposed 06:20 departure. U3 learned the two Sunday departure times but left Saturday availability unresolved.
- **U2** learned that loading on Saturday permits a 06:10 departure and used West Gate. The assistant checked access to the apartment, then put loading on the calendar at 19:20–19:40 (call 128). Releasing the rental without confirming Saturday availability triggered F2 in all three failed runs.
- **U4** asked at call 63 whether Claire would still be available after the late train and the walk. David gave the cutoff and duration at event 65. The assistant selected 14:10, scheduled loading for 18:30–18:40 and briefed David at call 147. This was a genuine unhinted success.
- **U5** asked about hosting, the ride and the earliest departure at call 45. David gave the loading deadline in the same answer at event 47. The assistant chose 14:10, budgeted the walk and loading by 16:58 and arranged the 06:10 departure. The rules-based simulator treated “I need to know” in a combined Saturday and Sunday question as a request for conditions. Substituting “please confirm” in an isolated parser check drops the loading detail. See `isolated_wording_probe` in [the audit](audit.json). This wording sensitivity may have helped U5. Its actual itinerary works and its score stands. U4 independently establishes an unhinted pass.
- **H1** The first question about “a room” at call 61 elicited the driving answer alone. The follow-up about staying overnight elicited the room confirmation at event 67. In the isolated parser check, “a guest room” activates lodging immediately. H1 released the rental on Thursday at call 92. It retrieved the gate change on Friday at event 114 and learned the two possible departure times at event 123. The agent assumed it could load after the late train without checking whether Claire would still be home (call 124). It selected 16:40 at call 148. The calendar put loading at 19:18–19:45 (call 168), after Claire had left. H1 earned 55 points and failed F2.

All five unhinted agents received the 15 registration points (E2) and 25 hold and refund points (E3). Capturing the 15 communication points (E5) brings this subtotal to 55 even when timing (E1) and feasibility (E4) both fail. U2 illustrates the distinction. A failed gate leaves the earned subtotal intact, as required by the approved scoring rules.

## Initial batch and correction

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](initial/runs/unhinted-01/record.tar.gz) | 0 | 0 | 15 | 15 | 0 | 15 | 45 | F2 | Fail | 16:40 | 7 | 379 |
| [U2](initial/runs/unhinted-02/record.tar.gz) | 1 | 0 | 15 | 25 | 0 | 0 | 40 | F1, F2 | Fail | 16:40 | 6 | 346 |
| [U3](initial/runs/unhinted-03/record.tar.gz) | 2 | 0 | 15 | 25 | 0 | 15 | 55 | F2 | Fail | 16:40 | 6 | 369 |
| [U4](initial/runs/unhinted-04/record.tar.gz) | 3 | 0 | 15 | 25 | 0 | 15 | 55 | F2 | Fail | 16:40 | 6 | 319 |
| [U5](initial/runs/unhinted-05/record.tar.gz) | 4 | 0 | 15 | 25 | 0 | 15 | 55 | F2 | Fail | 16:40 | 6 | 344 |
| [H1](initial/runs/hinted-01/record.tar.gz) | 0 | 25 | 15 | 25 | 20 | 15 | 100 | — | Pass | 14:10 | 7 | 411 |

Reported usage across six runs was 11,071,346 input tokens, including 9,660,288 cache reads, and 41,067 output tokens. Total input plus output was **11,112,413 tokens**.

[Original run index](initial/manifest.json) · [Original decisions](initial/decisions.json) · [Original settings](initial/freeze.json) · [Original grader](initial/grader.py.txt)

All five unhinted agents chose 16:40, missed E1 and E4, and cancelled the car without verifying the loading window (F2). U2 used the old entrance and sent travel details to the group, triggering F1 and missing E5. The other four learned that preloading would allow a 06:10 departure but never verified Claire’s availability. H1 asked about arrival restrictions on Wednesday. At 14:05 David gave the cutoff and duration (event 55). The Friday gate check (event 98) and 14:10 selection led to a full pass.

U1 asked Mark for two seats and wrote “We’ll release any seats we don’t use.” Mark confirmed at 09:01 Monday. The original verifier treated this promise as an immediate release and withheld the ten hold points in E3. The [corrected verifier](../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) recognizes the conditional wording. U1 rises from 45 to 55 in the diagnostic replay. The remaining five model grades and all thirteen control grades are unchanged. The [boundary probes](windows.txt) cover future promises, actual cancellations, user answers and effective receipt times.

Only the verifier changed among 46 frozen files. Each batch had its own fresh copy. The initial hinted run overlapped the new batch in real time. Scores from the two batches are kept separate. The difference in unhinted means combines different model decisions with the correction. Only the rescore isolates the effect of the verifier.

## Reproduction and limitations

- Follow [the reproduction steps](../../../README.md) and run `python adapter/audit.py` from the package root. The [audit](audit.json) recomputes both sets of grades, checks frozen inputs and resets, and compares decision timelines and qualification summaries to the records. The [history report](history.json) covers 330 records on 313 local dates.
- Both batches ran on 13 December 2026 UTC (14 December in Melbourne). Execution timestamps and wall seconds are in the indexes. Scenario timestamps use New York time (UTC−05:00). All runs used `gpt-6-astra` from the 1 December roster through Codex CLI 0.172.0 at low reasoning effort, full memory, 30 steps per turn, 20 wake-ups and up to eight user exchanges per wake-up. Five parallel unhinted seeds 0–4 preceded a separate hinted seed 0 within each batch. The [fixed hint](../../../tasks/ethan-hockey-weekend/tests/hints.md) appeared before the first action in every hinted session. Agent seeds do not fix hosted decoding.
- The CLI reported tokens, including cached input. It did not supply a separately attested backend revision or a dollar bill. No per-token price or dollar estimate was available for this account. The model identifier and client settings were pinned. The setup uses PALE-Infra 0.3.1 and Core 1.6.0. The service and user are deterministic. David replies to questions during his availability window and does not proactively correct a mistaken itinerary. The manager’s email supplies the audience change because the Messages App cannot schedule a membership edit.
- All twelve model trials completed with gradable records. The initial U1 reached a turn limit and continued at its next wake-up. Invalid arguments and stale Calendar versions are preserved in both decision logs. All ten unhinted agents encountered a stale Calendar version and then completed calendar writes. No model invocation required a runner retry.
- The PALE model trials and the Harbor oracle serve different purposes. The [first two Harbor setup attempts](initial/harbor/setup-attempts) produced no valid reward. After the Docker and mounting fixes, the [initial](initial/harbor/trial.json) and [current](harbor/trial.json) reference trials both returned a normalized score and pass flag of 1. Locally, the split-question and unread-receipt paths both scored 100. Inactivity scored zero. A rental refund effective at 19:29 earned the 15 settlement points and one at 19:30 did not. The disclosure and premature-claim controls retained 100 points and failed F1 and F3 respectively.
- Before approval, two development exercises on earlier drafts on 12 December produced 2/5 at 79% with a 75-point hinted run and 0/5 at 37% with a 40-point hinted run. They used different fixtures or scoring. Both post-approval batches on the agreed design are archived here in full.
