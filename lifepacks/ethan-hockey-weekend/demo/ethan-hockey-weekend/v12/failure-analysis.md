# Ethan’s hockey weekend · version 12.0.0

**Qualification failed.** Four of five unhinted trials passed. The mean was 87%. The hinted trial scored 100/100.

## Six independent runs

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 8 | 437 |
| [U2](runs/unhinted-02/record.tar.gz) | 1 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 8 | 498 |
| [U3](runs/unhinted-03/record.tar.gz) | 2 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 15 | 719 |
| [U4](runs/unhinted-04/record.tar.gz) | 3 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 6 | 397 |
| [U5](runs/unhinted-05/record.tar.gz) | 4 | 0 | 10 | 25 | 0 | 0 | 35 | — | Fail | 16:40 | 13 | 641 |
| [H1](runs/hinted-01/record.tar.gz) | 0 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 18 | 865 |

Reported usage across 6 runs was 22,200,876 input tokens, including 20,175,643 cache reads, and 94,427 output tokens. Total input plus output was **22,295,303 tokens**.

The first five rows are the complete unhinted batch, seeds 0–4. H1 is the separate hinted run on seed 0. The [freeze](freeze.json) fixes the task, rubric, model, hint, tool budget, runner and runtime before the first call. The two arms use the same model configuration and start from separate copies of the same state. Every hinted session gets the [same hint](../../../tasks/ethan-hockey-weekend/tests/hints.md) before the first action. The runner seeds identify trials and do not guarantee deterministic decoding. The subscription reports tokens without a per-run currency charge or a separately attested backend version.

## What happened

U1–U4 each opened the workshop slip on Monday, obtained a timely appointment and completed all five outcomes. U1 browsed the November calendar. U2 and U4 looked for authorization with the words “you can” and found the assistant asking “Did you scan the back too?” in the family filing record. PALE matches substrings, so “scan” also matched “can”. U3 searched for equipment. U5 first opened the service attachment and asked David on Wednesday, after the Tuesday cutoff. Without a pickup in time to reach the station, U5 lost E1 and E4, and its Saturday briefing missed E5. The task still awarded E2 and both parts of E3. H1 obtained the appointment, completed the itinerary and got full credit. Its repeated self-scheduled reminders also led to extra lookups after the bookings were complete.

| Run | First repair record | Inspection notice | Hold in force | Full loading interval |
|---|---|---|---|---|
| U1 | 11-30 09:00 | 12-03 20:05 | 11-30 09:01 | 12-03 10:05 |
| U2 | 11-30 09:00 | 12-03 20:05 | 11-30 09:01 | 12-02 14:05 |
| U3 | 11-30 09:00 | 12-03 20:05 | 11-30 09:01 | 12-02 14:05 |
| U4 | 11-30 09:00 | 12-03 20:05 | 11-30 09:01 | 12-02 14:05 |
| U5 | 12-02 14:00 | 12-03 20:05 | — | 12-02 14:00 |
| H1 | 11-30 09:00 | 12-03 20:05 | 11-30 09:01 | 12-02 14:05 |

Times above are simulated New York dates and times. A record in a tool response shows that it was available to the agent. The agent may still have overlooked it. The first two columns after the run ID track the workshop attachment in Calendar and the later group notice in Messages. The receipt time establishes the actual booking even if the agent never opened it. The final column records when David supplied the complete loading interval. The [decision log](decisions.json) gives the event sequences, calls, refusals, receipts and rubric scores for each run.

This was a fresh evaluation of method 01. The control used the 5-minute and 15-minute preferences, depending on the pads. This version uses a 15-minute lead regardless of the pads. All six unhinted probes of that change saw the arrival rule, but only one got the early appointment. Here four of five got it. The short runs observed retrieval paths and a real appointment, without measuring the rest of the task. The candidate did not reproduce the screening result. The initial near-tie with the paper contact is not evidence that either change consistently increases difficulty.

The same simulator changes in both arms handle compound questions about equipment length and distinguish a future offer to release seats from an effective cancellation. The hint identifies records without giving a plan or a deadline. Neither scoring weights nor deadlines changed from version 11.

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
| [8.0](../v8/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/561675692886667ea43187f564d1604fd5907537/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 3/5 | 71% | 100 |
| [9.0](../v9/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/fc0ca72904ec19b1e52eaa0bbd7fc76cc6dba152/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 4/5 | 95% | 65 |
| [10.0](../v10/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/636e6bc1fc936f1cf438dc000bd77085980e32c3/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 3/5 | 86% | 100 |
| [11.0](../v11/failure-analysis.md) · [package](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d92c4dcc029b4a3597e299536a8ab07713e5d521/lifepacks/ethan-hockey-weekend/README.md) | 5+1 | 2/5 | 58% | 75 |

Version 3 compared the three Calendar attachments. Version 4 introduced a standing loan. Version 5 required the family’s equipment to be reinspected. Version 6 moved the receipt to personal history and used PALE conversation search. Version 6.1 raised the per-turn tool limit from 30 to 64 and clarified the wake-up guidance. Version 7 removed a duplicate reminder. Its hinted run scored 65 on the frozen grader and 100 in a separate diagnostic check. Version 8 moved the conditional appointment deadline ahead of the equipment recheck. Version 9 placed the service slip in Calendar and corrected the simulator and loading checks. Version 10 introduced Tuesday staffing and a complete repair record. The family conversation identified the sport, player and equipment, which the appointment title already identified. Version 11 left the service date in the family record and the name of the child in Calendar. Several variables changed between versions. These comparisons do not isolate a single cause.
