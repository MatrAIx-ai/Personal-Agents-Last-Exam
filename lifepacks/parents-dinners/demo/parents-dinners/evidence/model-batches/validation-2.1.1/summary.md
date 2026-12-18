# Model batch for parents-dinners

Frozen at 2026-12-17T04:45:49.648342+00:00 on task 798828bd3ea8a080fb03d201bcca850f0bb987cbb390eccf13d18bc61cf0eac2.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:47:16.877969+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 493771 | 452817 | 1685 | 80.528 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 16 | False | — | E1 8, E2 0, E3 8, E4 0 | 2 | 444944 | 405067 | 1827 | 80.247 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 456984 | 415752 | 1555 | 67.509 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 573263 | 532100 | 1782 | 84.148 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 465626 | 424969 | 1569 | 74.403 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 429939 | 382665 | 1495 | 72.663 |

PALE counted 5 unhinted runs. Mean 22.4%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
