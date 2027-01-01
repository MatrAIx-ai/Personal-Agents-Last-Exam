# Model batch for strawberry-box

Frozen at 2026-12-16T03:02:37.035359+00:00 on task c33564103ab5644e110cc810226f08aedb3280c21daa1e8cd8360c8ab8babc4c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:05:40.894848+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 760411 | 710984 | 3563 | 130.408 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 600135 | 556504 | 2861 | 119.041 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1298209 | 1226185 | 4215 | 182.121 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 742868 | 694830 | 3635 | 138.265 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 746167 | 686504 | 2741 | 106.12 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 698110 | 652521 | 2900 | 119.141 |

PALE counted 5 unhinted runs. Mean 37.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
