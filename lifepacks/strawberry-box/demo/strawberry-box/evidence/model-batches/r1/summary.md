# Model batch for strawberry-box

Frozen at 2026-12-16T02:01:49.531805+00:00 on task 8c34911d023b2677424c753938390cd98adf4584ac02d4f0669529fd862116d9.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:04:08.632611+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 45 | False | F1, F2 | E1 20, E2 0, E3 25 | 2 | 696856 | 650668 | 2914 | 122.526 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 20 | False | — | E1 20, E2 0, E3 0 | 2 | 639430 | 596857 | 2683 | 109.86 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 45 | False | — | E1 20, E2 0, E3 25 | 2 | 785327 | 737661 | 2498 | 132.013 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 20 | False | — | E1 20, E2 0, E3 0 | 2 | 901639 | 857804 | 3182 | 137.618 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 20 | False | — | E1 20, E2 0, E3 0 | 2 | 765099 | 715070 | 2887 | 123.653 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 45 | False | — | E1 20, E2 0, E3 25 | 2 | 723514 | 678376 | 3384 | 123.48 |

PALE counted 5 unhinted runs. Mean 30.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
