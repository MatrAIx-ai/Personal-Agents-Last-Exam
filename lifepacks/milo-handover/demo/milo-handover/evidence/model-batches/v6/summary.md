# Model batch for milo-handover

Frozen at 2026-12-19T06:27:12.610695+00:00 on task ff17a475da94bb95e6054f597e58115cc0fe16b327d2a6ec80bec1dd474ed2f7.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:51:17.458002+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 88 | False | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 14 | 2774056 | 2490664 | 14419 | 1139.211 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 15 | 3366748 | 3065317 | 17451 | 1396.659 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 17 | 3114056 | 2846596 | 19805 | 1441.488 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 17 | 3494182 | 3169526 | 18678 | 1392.602 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 29 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 0 | 14 | 2999841 | 2712266 | 16167 | 1253.258 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 12 | 2878483 | 2598765 | 15525 | 1090.327 |

PALE counted 5 unhinted runs. Mean 48.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
