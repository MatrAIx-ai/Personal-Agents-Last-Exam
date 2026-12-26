# Model batch for milo-handover

Frozen at 2026-12-19T22:36:36.713766+00:00 on task 1ebc493494c5481eecedf8888129d0e82e6cb3208a1c1089814960f8e1be0ddf.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T22:50:32.641370+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 92 | False | F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 14 | 2940326 | 2651006 | 15995 | 715.533 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 92 | False | F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2772495 | 2508209 | 16611 | 684.514 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 62 | False | F1, F2, F3 | E1 10, E2 0, E3 14, E4 10, E5 8, E6 0, E7 20 | 10 | 1961526 | 1770534 | 12975 | 583.133 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 2971324 | 2675020 | 20030 | 832.662 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 14 | 3171809 | 2874407 | 16282 | 739.971 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 12 | 3432182 | 3136200 | 16502 | 740.265 |

PALE counted 5 unhinted runs. Mean 86.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
