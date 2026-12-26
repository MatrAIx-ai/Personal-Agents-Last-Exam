# Model batch for wedding-cue-card

Frozen at 2026-12-21T02:26:15.236734+00:00 on task 84e3ffc50c1289080367899d97654faf587b13102cc88830eef041f1b9dd4bc2.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:28:11.995778+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 0 | False | — | E1 0, E2 0, E3 0 | 4 | 1070593 | 986325 | 1854 | 114.309 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 927706 | 852133 | 1800 | 101.783 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 985813 | 908050 | 1775 | 102.176 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 646440 | 593455 | 1524 | 98.862 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 0 | False | — | E1 0, E2 0, E3 0 | 4 | 887365 | 812757 | 1750 | 104.567 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 558791 | 492760 | 1253 | 79.199 |

PALE counted 5 unhinted runs. Mean 25.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
