# Model batch for milo-handover

Frozen at 2026-12-20T00:06:20.651928+00:00 on task b8dc7a9b8f8a5793c9b67fe5bdd3877564e38c8344c5de025281cf368036626c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T00:36:16.032355+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3511441 | 3176350 | 18599 | 1616.356 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3711047 | 3350929 | 19254 | 1791.392 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 15 | 3386275 | 3053640 | 17376 | 1308.966 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3620134 | 3279929 | 20047 | 1689.998 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3648991 | 3303543 | 18548 | 1498.437 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 4365658 | 3957475 | 23119 | 1500.029 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
