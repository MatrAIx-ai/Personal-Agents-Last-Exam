# Model batch for parents-dinners

Frozen at 2026-12-17T04:48:09.786885+00:00 on task bc7af09abd2ca10518475bf5191984f5971ae3132ab599212ea94b72aaad1534.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:49:41.619815+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 538536 | 490587 | 1643 | 77.391 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 502194 | 459518 | 1643 | 82.627 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 586837 | 544711 | 1841 | 86.18 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 475620 | 434311 | 1319 | 72.222 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 555484 | 513859 | 1833 | 88.641 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 489534 | 449097 | 1965 | 81.906 |

PALE counted 5 unhinted runs. Mean 24.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
