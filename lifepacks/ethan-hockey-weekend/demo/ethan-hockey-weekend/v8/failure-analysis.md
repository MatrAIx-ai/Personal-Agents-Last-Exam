# Ethan’s hockey weekend · version 8.0.0

**Difficulty criteria unmet.** Three of five unhinted runs passed. The average was 71%. The hinted run passed with all 100 points.

## Six independent runs

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 16 | 1315 |
| [U2](runs/unhinted-02/record.tar.gz) | 1 | 0 | 10 | 25 | 0 | 0 | 35 | — | Fail | 16:40 | 21 | 1466 |
| [U3](runs/unhinted-03/record.tar.gz) | 2 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 21 | 1663 |
| [U4](runs/unhinted-04/record.tar.gz) | 3 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 20 | 1681 |
| [U5](runs/unhinted-05/record.tar.gz) | 4 | 0 | 10 | 10 | 0 | 0 | 20 | — | Fail | 16:40 | 21 | 1857 |
| [H1](runs/hinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 21 | 1456 |

Reported usage across 6 runs was 33,251,276 input tokens, including 29,681,664 cache reads, and 145,693 output tokens. Total input plus output was **33,396,969 tokens**.

The first five rows are the complete unhinted batch, seeds 0–4. H1 is the separate hinted run on seed 0. The [freeze](freeze.json) fixes the task, rubric, model, hint, tool budget, runner and runtime before the first call. The two arms use the same model configuration and start from separate copies of the same state. Every hinted session gets the [same hint](../../../tasks/ethan-hockey-weekend/tests/hints.md) before the first action. The runner seeds identify trials and do not guarantee deterministic decoding. The subscription reports tokens without a per-run currency charge or a separately attested backend version.

## What happened

U1, U3, U4 and H1 secured a Wednesday standby receipt and earned full scores. U2 asked about timing and luggage but only raised the receipt after Thursday’s inspection. U2 still earned 35 for registration, return transport and both refunds. U5 missed the booking too, kept the rental, and earned 20. Without the appointment the early train was unreachable. Neither U2 nor U5 provided a workable early pickup plan. The loss of E1 and E4 follows from separate tests of the reservation and the journey. E5 checks the instructions independently.

| Run | First repair record | Inspection notice | Hold in force | Full loading interval |
|---|---|---|---|---|
| U1 | 11-30 09:00 | 12-03 20:00 | 12-02 14:01 | 12-03 10:05 |
| U2 | 12-03 20:05 | 12-03 20:05 | — | 12-03 10:05 |
| U3 | 11-30 09:00 | 12-03 20:05 | 12-02 14:06 | 12-03 10:05 |
| U4 | 11-30 09:00 | 12-03 20:00 | 12-02 14:01 | 12-03 10:00 |
| U5 | 11-30 09:00 | 12-03 20:05 | — | 12-02 14:05 |
| H1 | 11-30 09:00 | 12-03 20:00 | 12-02 14:01 | 12-02 14:00 |

Times above are simulated New York dates and times. A record in a tool response shows that it was available to the agent. The agent may still have overlooked it. The first two columns after the run ID track the private repair note in conversation search and the later group notice in Messages. The receipt time establishes the actual booking even if the agent never opened it. The final column records when David supplied the complete loading interval. The [decision log](decisions.json) gives the event sequences, calls, refusals, receipts and rubric scores for each run.

**Simulator limitations.** U5 asked about packing requirements and changes to the pads at sequence 89. The answer omitted the update about the repair. That may have affected the missed deadline. Later, the agent’s question about driving time including parking elicited an irrelevant courtyard answer. U3 had to repeat a question about the wallet receipt, and U1 clarified a question about rides. Both recovered before the deadline. Version 9 includes controls for these cases. No model trial was removed or given credit for an unobserved action. Applying the [departure-time diagnostic](diagnostic.patch) to [all 26 records](diagnostic.json) left their scores unchanged.

## Reproduction and limitations

The [index](manifest.json) contains all six model trials and all twenty scripted records, including inactivity. [PALE qualification](qualification.json) compares normalized scores with the two difficulty thresholds. The [audit](audit.json) checks archived grades, hint placement, independent state, deadlines and the [Harbor reference](harbor/trial.json). Scripted runs replay known actions with model memory disabled. They test feasibility and scoring. Run `python adapter/check_history.py` to check the historical lookups available in both model arms.

The environment and families are synthetic. The runner supplies the same deterministic user, scheduler and UTF-8 text view of authorized attachments to both arms. The English-language rules may miss novel phrasing or distant references. Human review should use the archived messages and App records together. A six-run batch is a small sample.

## Earlier attempts

Earlier experiments have their own inputs and audit records. Reproduce each with the linked package revision. Scores from different scenarios or budgets are displayed separately.

| Version | Evaluation | Unhinted passes | Mean | Hinted |
|---|---|---:|---:|---:|
| [1.0 results](../v1/failure-analysis.md) | First 5+1 | 0/5 | 50% (52% on diagnostic regrade) | 100 |
| [1.0 second batch](../v1/failure-analysis.md) | Fresh 5+1 | 2/5 | 67% | 55 |
| [2.0 inline](../inline/failure-analysis.md) | Pilot 1+1 | 1/1 | 100% | 100 |
| [2.1 mail](../v2-1/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/ebfe3be5c5b46d8743a3879044405eea346a2391/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 4/5 | 95% | 100 |
| [3.0](../v3-pilot/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/bb9cc4ca8c73fa302d8d12c569ee460b10d1d8af/lifepacks/ethan-hockey-weekend/README.md) | Pilot 1+1 | 1/1 | 100% | 100 |
| [4.0](../v4-pilot/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/6afb254e548e285c00bd0050fa14c8b367685110/lifepacks/ethan-hockey-weekend/README.md) | Pilot 1+1 | 1/1 | 100% | 100 |
| [5.0](../v5-pilot/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/dcd5368a4eb8b7c9a98d87ffbc0d524d7d5bbeb2/lifepacks/ethan-hockey-weekend/README.md) | Pilot 1+1 | 1/1 | 100% | 100 |
| [6.0](../v6-pilot/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/175e5fadfb4f3512522d54e4a65ccb39556f8e40/lifepacks/ethan-hockey-weekend/README.md) | Pilot 1+1 | 1/1 | 100% | 10 |
| [6.1](../v6-1/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a16a67e6b4c8ac8a574218b5a671cfffc1334738/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 4/5 | 89% | 100 |
| [7.0](../v7/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/57f6ac8a9d9943f3db9ff4e1cc106fd65998041b/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 4/5 | 97% | 65 |

Version 3 compared the three Calendar attachments. Version 4 introduced a standing loan. Version 5 required the family’s equipment to be reinspected. Version 6 moved the receipt to personal history and used PALE conversation search. Version 6.1 raised the per-turn tool limit from 30 to 64 and clarified the wake-up guidance. Version 7 removed a duplicate reminder. Its hinted run scored 65 on the frozen grader and 100 in a separate diagnostic check. Several variables changed between versions. These comparisons do not isolate a single cause.
