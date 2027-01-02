# Model batch for swim-handover

Frozen at 2026-12-21T02:09:55.563345+00:00 on task 49b69131c6379bcfa339b4d198f3c419759d733e73eff228168951fe1585f594.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:16:58.597629+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2078464 | 1834135 | 9741 | 401.096 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2171574 | 1932924 | 10912 | 417.003 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 85 | False | — | E1 14, E2 12, E3 0, E4 24, E5 35 | 13 | 2205590 | 1987073 | 9915 | 414.317 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2325491 | 2074123 | 9379 | 411.844 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2122503 | 1885104 | 9015 | 382.966 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2280307 | 2034707 | 10152 | 407.208 |

PALE counted 5 unhinted runs. Mean 97.0%, 4 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
