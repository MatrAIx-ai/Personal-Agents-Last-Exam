# Model batch for strawberry-box

Frozen at 2026-12-16T03:30:02.418080+00:00 on task 0ff17b0145fc6b5bf08d971d4a1fae215c171a0d0e5c4fe203b5a5b6582eccd7.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:32:49.271760+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 3 | 989677 | 919095 | 4395 | 165.017 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 752417 | 699213 | 3057 | 110.641 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 828997 | 779613 | 3819 | 141.435 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 10 | False | F2 | E1 10, E2 0, E3 0 | 2 | 1005753 | 955575 | 3005 | 128.446 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 960004 | 892810 | 2808 | 114.634 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 736456 | 690616 | 3067 | 111.345 |

PALE counted 5 unhinted runs. Mean 49.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
