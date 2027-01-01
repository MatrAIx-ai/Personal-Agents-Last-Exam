# Model batch for golf-pair

Frozen at 2026-12-17T04:39:00.241658+00:00 on task 44df70c4916905042dedbd4c78a21ef974bc4f85aafda13c9e2bf88822531f87.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:41:43.673661+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 1365713 | 1260874 | 3795 | 160.722 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 1139963 | 1061766 | 4252 | 158.757 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 862593 | 800386 | 2898 | 122.818 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 45 | False | — | E1 25, E2 0, E3 20 | 3 | 986074 | 917080 | 3405 | 143.03 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 1234387 | 1160875 | 3877 | 161.077 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 935243 | 860689 | 3507 | 137.598 |

PALE counted 5 unhinted runs. Mean 89.0%, 4 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
