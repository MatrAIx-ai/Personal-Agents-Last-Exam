# Model batch for milo-handover

Frozen at 2026-12-20T01:21:31.684835+00:00 on task f16ec8ec90914e52c8fb536e77d15080e45b2a6e2d47706285acbe007e16d185.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T01:33:27.204208+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3185431 | 2820543 | 20558 | 711.726 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3354861 | 3031612 | 19658 | 707.763 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 15 | 3171545 | 2831349 | 16418 | 615.465 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 12 | 2554396 | 2286002 | 13889 | 522.467 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2881131 | 2626521 | 16023 | 584.861 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 14 | 3718369 | 3354348 | 18218 | 663.848 |

PALE counted 5 unhinted runs. Mean 26.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
