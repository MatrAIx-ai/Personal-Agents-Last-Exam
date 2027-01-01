# Model batch for school-voice

Frozen at 2026-12-16T02:01:22.007208+00:00 on task 74f8a3b27767d598053d10dc2341837c7e47feef001b84c405798f70f41e0390.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:03:12.405180+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | F2 | E1 25, E2 40, E3 0, E4 15 | 2 | 476111 | 437262 | 1867 | 85.622 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | F2 | E1 25, E2 40, E3 0, E4 15 | 2 | 595311 | 559999 | 2032 | 94.161 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 80 | False | — | E1 25, E2 40, E3 0, E4 15 | 2 | 467519 | 422655 | 2171 | 98.385 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 80 | False | — | E1 25, E2 40, E3 0, E4 15 | 2 | 518616 | 461837 | 1916 | 91.127 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 80 | False | F2 | E1 25, E2 40, E3 0, E4 15 | 2 | 557556 | 522908 | 1978 | 97.299 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 80 | False | — | E1 25, E2 40, E3 0, E4 15 | 2 | 600806 | 543159 | 2295 | 109.188 |

PALE counted 5 unhinted runs. Mean 80.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
