# Model batch for strawberry-box

Frozen at 2026-12-16T03:15:07.668886+00:00 on task cd7fcc4f8e32e9ccadbf2a16782ec9aacf75ab5029c5ef578d8029cef213c5a4.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:18:42.294435+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 10, E2 75, E3 15 | 4 | 1607922 | 1473979 | 5744 | 212.663 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1334148 | 1243449 | 5350 | 195.633 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 1376011 | 1312371 | 4515 | 180.685 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1213549 | 1157436 | 4162 | 155.956 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F1 | E1 10, E2 75, E3 15 | 2 | 1096756 | 1040735 | 4063 | 159.582 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 10, E2 75, E3 15 | 2 | 653111 | 602779 | 3035 | 112.421 |

PALE counted 5 unhinted runs. Mean 67.0%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
