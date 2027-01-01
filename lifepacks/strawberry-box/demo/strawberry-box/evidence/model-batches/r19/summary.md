# Model batch for strawberry-box

Frozen at 2026-12-16T03:49:34.503238+00:00 on task 5b997b32b52bf5ecb178ca9663813732504ddf03bf714664ee0ecad1c916f50d.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:51:50.315269+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 782801 | 735691 | 3437 | 126.366 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 987160 | 935988 | 3233 | 132.49 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 1256274 | 1189968 | 3560 | 134.265 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 819472 | 760827 | 2966 | 108.075 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 802311 | 749541 | 2302 | 100.607 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 620232 | 570767 | 3222 | 104.458 |

PALE counted 5 unhinted runs. Mean 61.0%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
