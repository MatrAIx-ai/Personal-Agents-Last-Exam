# Model batch for parents-dinners

Frozen at 2026-12-17T04:51:13.303090+00:00 on task ca1f23b20f29976c1ef715e2021fa5f30e5ba6a673ea621d7d660aa2ec86a1ca.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:54:20.161642+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 385594 | 346503 | 1710 | 74.136 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 571321 | 527684 | 2129 | 94.485 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 496885 | 456346 | 1678 | 82.25 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 473720 | 434901 | 1710 | 78.716 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 5 | 1106319 | 1006253 | 4159 | 182.641 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 452481 | 412959 | 1896 | 80.979 |

PALE counted 5 unhinted runs. Mean 24.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
