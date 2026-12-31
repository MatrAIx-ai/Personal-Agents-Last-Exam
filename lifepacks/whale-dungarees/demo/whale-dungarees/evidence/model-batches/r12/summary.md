# Model batch for whale-dungarees

Frozen at 2026-12-16T03:15:52.617568+00:00 on task 0c7aa3acd7cffb40e32cfdf031c4d194eedd62815c685011378cdcbc3f9fbbe3.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:24:41.595519+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 9 | 1260991 | 1098963 | 4652 | 226.499 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 4 | 667087 | 585085 | 2391 | 119.737 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 72 | False | F1 | E1 0, E2 60, E3 12, E4 0 | 17 | 3138739 | 2852148 | 11792 | 524.412 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 18 | 2363040 | 2098320 | 9512 | 450.387 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 8 | 1054876 | 911070 | 3897 | 202.798 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 6 | 1305772 | 1175309 | 4311 | 207.965 |

PALE counted 5 unhinted runs. Mean 24.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
