# Model batch for swim-handover

Frozen at 2026-12-21T04:06:27.819704+00:00 on task 35e79e0b351771878a40eb6e792a5ac37980598764444d3d829e3c551ab7ed10.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T04:13:50.783992+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2195194 | 1965460 | 9561 | 402.302 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2546185 | 2248333 | 11049 | 438.766 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2457214 | 2226159 | 9409 | 401.649 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 10 | 1867884 | 1686988 | 8282 | 330.625 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2091468 | 1867064 | 9254 | 369.541 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2057220 | 1864589 | 10126 | 391.686 |

PALE counted 5 unhinted runs. Mean 26.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
